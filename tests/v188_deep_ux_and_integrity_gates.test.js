const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const http = require('node:http');
const express = require('express');

const { attachSessionMiddleware } = require('../server/middleware/auth');
const { initSqlite, getSqliteDb } = require('../server/db/init');
const authRoutes = require('../server/routes/auth');
const mentorRoutes = require('../server/routes/mentor');
const testPaperRoutes = require('../server/routes/testPaper');
const { getCrossGradeRootCause } = require('../server/services/knowledgeGraph');
const { cleanTextForTTS } = require('../server/services/tts-service');

const ROOT = path.join(__dirname, '..');

test('v1.8.8 Gate-1: Cloud Run 生产环境密钥落盘 PERSIST_STATE_DIR 跨重启恒定 + 同步恢复正确读取 expire_at VIP 与最新册次', async () => {
  const tmpPersistDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-tutor-persist-secret-'));
  try {
    const readSecretsOnce = () => {
      const out = execFileSync(
        process.execPath,
        [
          '-e',
          `const cfg = require('./server/config'); console.log(JSON.stringify({ s: cfg.PARENT_SESSION_SECRET.length, d: cfg.DB_ENCRYPTION_KEY.length, h1: require('crypto').createHash('sha256').update(cfg.PARENT_SESSION_SECRET).digest('hex'), h2: require('crypto').createHash('sha256').update(cfg.DB_ENCRYPTION_KEY).digest('hex') }));`
        ],
        {
          cwd: ROOT,
          env: {
            ...process.env,
            NODE_ENV: 'production',
            PERSIST_STATE_DIR: tmpPersistDir,
            PARENT_SESSION_SECRET: '',
            DB_ENCRYPTION_KEY: '',
            API_TOKEN: ''
          },
          encoding: 'utf8'
        }
      );
      const line = out.trim().split('\n').pop();
      return JSON.parse(line);
    };
    const first = readSecretsOnce();
    const second = readSecretsOnce();
    assert.equal(first.s, 64);
    assert.equal(first.d, 32);
    assert.equal(first.h1, second.h1, 'PARENT_SESSION_SECRET must stay stable across Cloud Run cold restarts');
    assert.equal(first.h2, second.h2, 'DB_ENCRYPTION_KEY must stay stable across Cloud Run cold restarts');
  } finally {
    fs.rmSync(tmpPersistDir, { recursive: true, force: true });
  }

  // 验证 /api/auth/restore-session 正确查询 memberships.expire_at
  const db = await initSqlite();
  const app = express();
  app.use(express.json());
  app.use('/api', attachSessionMiddleware);
  app.use('/api', authRoutes);
  const server = await new Promise(resolve => {
    const s = http.createServer(app).listen(0, '127.0.0.1', () => resolve(s));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  let pid = '';
  try {
    const initRes = await fetch(`${baseUrl}/api/auth/session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({})
    });
    assert.equal(initRes.status, 200);
    const initData = await initRes.json();
    const token = initData.session_token;
    pid = initData.profile_id;
    const futureIso = new Date(Date.now() + 15 * 24 * 3600 * 1000).toISOString();
    await db.run(
      `INSERT OR REPLACE INTO memberships (profile_id, tier, expire_at) VALUES (?, 'vip', ?)`,
      [pid, futureIso]
    );

    const genRes = await fetch(`${baseUrl}/api/auth/recovery-code`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Student-Session-Token': token },
      body: JSON.stringify({ profile_id: pid, name: '小七', grade: '7_up', edition: '人教版' })
    });
    const genData = await genRes.json();
    assert.ok(genData.recovery_code && genData.recovery_code.startsWith('ZL1-'));

    const restoreRes = await fetch(`${baseUrl}/api/auth/restore-session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ recovery_code: genData.recovery_code })
    });
    const restoreData = await restoreRes.json();
    assert.equal(restoreRes.status, 200);
    assert.equal(restoreData.cloud_summary.is_vip, true, 'VIP recovery must read expire_at instead of broken expires_at');
    assert.ok(restoreData.cloud_summary.vip_days_remaining >= 14);
  } finally {
    if (pid) await db.run('DELETE FROM memberships WHERE profile_id = ?', [pid]);
    await new Promise(resolve => server.close(resolve));
  }
});

test('v1.8.8 Gate-2: 流式切科防覆写隔离、拍题标错题 imageUrl 保图、SQLite 队列保护与报错不扣额度', () => {
  const appCode = fs.readFileSync(path.join(ROOT, 'client/src/App.jsx'), 'utf8');
  assert.ok(appCode.includes('streamAbortRef'), 'App.jsx must bind streamAbortRef to abort stale streams on subject/profile switch');
  assert.ok(appCode.includes('isSameReqCtx'), 'App.jsx must verify immutable reqCtx before flushing/persisting stream results');
  assert.ok(appCode.includes('msgs[i].imageUrl || msgs[i].image'), 'handleMarkMistake must extract msgs[i].imageUrl so photo questions keep images');

  const mistakesCode = fs.readFileSync(path.join(ROOT, 'server/routes/mistakes.js'), 'utf8');
  assert.ok(mistakesCode.includes('450 * 1024'), 'mistakes.js must cap stored mistake image payload size');

  const retentionCode = fs.readFileSync(path.join(ROOT, 'server/services/data-retention.js'), 'utf8');
  assert.ok(retentionCode.includes('dbQueue.enqueue'), 'data-retention.js must serialize DELETE/VACUUM through dbQueue');

  const quotaCode = fs.readFileSync(path.join(ROOT, 'server/middleware/quota.js'), 'utf8');
  const miscCode = fs.readFileSync(path.join(ROOT, 'server/routes/misc.js'), 'utf8');
  assert.ok(quotaCode.includes("status = 'success'"), 'quota.js must not charge failed/error requests');
  assert.ok(
    miscCode.includes("status = 'success'") || miscCode.includes('countTodayFreeUsage'),
    'misc.js quota status must reuse countTodayFreeUsage SSOT or exclude failed/error requests'
  );
  assert.ok(!miscCode.includes("client_errors.log"), 'misc.js must not append unbounded client_errors.log on container tmpfs');

  const embedCode = fs.readFileSync(path.join(ROOT, 'server/services/embedding.js'), 'utf8');
  assert.ok(embedCode.includes('skipQuotaCount'), 'embedding.js must support skipQuotaCount for multi-call grading and free chapter quiz');

  const a4Code = fs.readFileSync(path.join(ROOT, 'client/src/components/A4PrintModal.jsx'), 'utf8');
  assert.ok(a4Code.includes('handleGenerateDualVariants'), 'A4PrintModal must use explicit manual button instead of auto-charging 6 variants on mode toggle');
});

test('v1.8.8 Gate-3: AI 出卷答案解析自洽校准器 + 小学/非数学测试中心精准适配 + 章节单一数据源同步', () => {
  const reconcile = testPaperRoutes.reconcileChoiceAnswerWithExplanation;
  assert.equal(typeof reconcile, 'function');

  const fixed1 = reconcile({
    id: 4,
    type: 'choice',
    question: '“天”字一共几笔？',
    options: ['A. 三笔', 'B. 四笔', 'C. 五笔', 'D. 六笔'],
    answer: 'A',
    explanation: '“天”字的笔顺是：横、横、撇、捺，？修正：选项B正确，天共四笔。'
  });
  assert.equal(fixed1.answer, 'B', 'Reconciler must auto-correct answer A -> B when explanation says 修正：选项B正确');
  assert.ok(!fixed1.explanation.includes('？修正：'), 'Reconciler must clean awkward draft self-correction phrasing');

  const fixed2 = reconcile({
    id: 2,
    type: 'choice',
    answer: 'D',
    explanation: '根据乘法口诀三四十二，故选 C。'
  });
  assert.equal(fixed2.answer, 'C');

  // 确认前后端 chapters.json 同步，初二物理不再是占位名称
  const clientChapters = JSON.parse(fs.readFileSync(path.join(ROOT, 'client/src/data/chapters.json'), 'utf8'));
  const phys8Up = clientChapters['8_up']?.['物理'] || [];
  assert.ok(phys8Up.length > 0 && phys8Up[0].name.includes('机械运动'), 'client chapters.json must stay synced with authentic physics chapters');

  const ktCode = fs.readFileSync(path.join(ROOT, 'client/src/components/KnowledgeTest.jsx'), 'utf8');
  assert.ok(ktCode.includes("isElementary ? 'unit' : 'real_exam'"), 'Elementary students must land on unit test instead of Zhongkao exam');
  assert.ok(!ktCode.includes('正在用 Mermaid 绘制严谨的几何拓扑辅助图形'), 'KnowledgeTest must not hardcode geometry mermaid text for Chinese/English exams');
});

test('v1.8.8 Gate-4: 全站跨学科隔离（禁回退七上数学、补传 subject、清除 8_up 泄露、纯概念物理不挂 CAS）', async () => {
  // 英语/语文未命中知识图谱时必须返回 null，严禁强塞七上数学《有理数四则运算》
  assert.equal(getCrossGradeRootCause('Good morning!', '3_up', '英语'), null);
  assert.equal(getCrossGradeRootCause('“天”字一共几笔？', '1_up', '语文'), null);

  const notebookCode = fs.readFileSync(path.join(ROOT, 'client/src/components/MistakeNotebook.jsx'), 'utf8');
  assert.ok(notebookCode.includes('subject: effectiveSubject'), 'MistakeNotebook handleGenerateVariation must pass subject');
  assert.ok(notebookCode.includes('isInternalRawTag'), 'MistakeNotebook must hide internal raw grade tags like 8_up');

  const mentorCode = fs.readFileSync(path.join(ROOT, 'server/routes/mentor.js'), 'utf8');
  assert.ok(mentorCode.includes('INTERNAL_GRADE_RE'), 'mentor.js must strip raw 8_up tags from suggestedMission title');

  const stepperCode = fs.readFileSync(path.join(ROOT, 'client/src/components/ChapterStepper.jsx'), 'utf8');
  assert.ok(stepperCode.includes('quizLoading ? ('), 'ChapterStepper must not render fallback quiz while dynamic quiz is loading');

  const chatMsgCode = fs.readFileSync(path.join(ROOT, 'client/src/components/ChatMessage.jsx'), 'utf8');
  assert.ok(chatMsgCode.includes('hasAlgebraicCalculationContext'), 'ChatMessage must not mount CAS scratchpad on pure conceptual physics Q&A');

  const inputBarCode = fs.readFileSync(path.join(ROOT, 'client/src/components/InputBar.jsx'), 'utf8');
  assert.ok(inputBarCode.includes('canShowMathSymbols'), 'InputBar must auto-close math symbols bar on humanities subjects');
});

test('v1.8.8 Gate-5: 360px 全弹窗零溢出、单字竖排清零、三态主题对比度（VIP 白底黑字/墨水屏反色选中）与 APK/TTS 兼容', () => {
  const appCss = fs.readFileSync(path.join(ROOT, 'client/src/styles/App.css'), 'utf8');
  const compCss = fs.readFileSync(path.join(ROOT, 'client/src/styles/Components.css'), 'utf8');
  assert.ok(appCss.includes('body.eink-mode button[aria-pressed="true"]'), 'E-ink mode must highlight selected buttons in black-bg white-text');
  assert.ok(compCss.includes('body.light-mode .mistake-modal:not(.knowledge-test-modal) h2'), 'Light mode must not darken KnowledgeTest title on dark cockpit background');
  assert.ok(appCss.includes('body.light-mode .parent-gate-card'), 'Light mode must adapt ParentalGate with high-contrast PIN dots');
  assert.ok(appCss.includes('body.light-mode .message blockquote'), 'Light mode must provide high contrast for markdown blockquotes');
  assert.ok(compCss.includes('grid-template-columns: repeat(3, minmax(0, 1fr))'), 'MistakeNotebook actions must fit 3x2 grid within 360px viewport');

  const memberCode = fs.readFileSync(path.join(ROOT, 'client/src/components/MembershipModal.jsx'), 'utf8');
  assert.ok(memberCode.includes("background: '#ffffff', color: '#0f172a'"), 'MembershipModal white card must lock dark text color to prevent white-on-white in dark mode');

  const gateCode = fs.readFileSync(path.join(ROOT, 'client/src/components/ParentalGate.jsx'), 'utf8');
  assert.ok(!gateCode.includes('placeholder="请输入站长密钥 (ADMIN_SETUP_SECRET'), 'ParentalGate placeholder must not expose raw env constant name');

  const mainActivity = fs.readFileSync(path.join(ROOT, 'client/android/app/src/main/java/com/zentutor/app/MainActivity.java'), 'utf8');
  const manifestXml = fs.readFileSync(path.join(ROOT, 'client/android/app/src/main/AndroidManifest.xml'), 'utf8');
  assert.ok(mainActivity.includes('setDecorFitsSystemWindows(window, true)'), 'MainActivity must respect system window insets to prevent notch/keyboard overlap');
  assert.ok(manifestXml.includes('android:windowSoftInputMode="adjustResize"'), 'AndroidManifest must set adjustResize for keyboard');

  // TTS 必须先剥离 mermaid 代码块且清理国际音标，不把源码念出来
  const clientTts = fs.readFileSync(path.join(ROOT, 'client/src/utils/tts.js'), 'utf8');
  assert.ok(clientTts.includes(".replace(/```[\\s\\S]*?```/g, ' ')"), 'Client TTS must strip fenced code blocks before stripping single backticks');
  const cleanedSpeech = cleanTextForTTS('你好！```mermaid\ngraph TD\nA-->B\n``` 单词 think /ˈθɪŋk/ 的意思是思考。');
  assert.ok(!cleanedSpeech.includes('mermaid') && !cleanedSpeech.includes('graph TD'), 'TTS cleaned speech must not contain mermaid source');
  assert.ok(!cleanedSpeech.includes('ˈθɪŋk'), 'TTS cleaned speech must strip IPA phonetic symbols');

  // 线上二次像素验收补强门禁：设置 Tab 2 API Key 输入框防压扁、小学教具 Tab 栏防塌陷、A4 模式条换行、墨水屏公式禁 font-weight:600 FOIT、保留 -webkit-appearance 前缀
  const settingsCode = fs.readFileSync(path.join(ROOT, 'client/src/components/SettingsModal.jsx'), 'utf8');
  assert.ok((settingsCode.match(/minWidth:\s*'180px'/g) || []).length >= 5, 'SettingsModal Tab 2 API key inputs must enforce minWidth 180px with flexWrap');
  const pvmCode = fs.readFileSync(path.join(ROOT, 'client/src/components/PrimaryVisualManipulatives.jsx'), 'utf8');
  assert.ok(pvmCode.includes("flexWrap: 'wrap', flexShrink: 0"), 'PrimaryVisualManipulatives tab bar must set flexShrink:0 + flexWrap:wrap to prevent 17px collapse');
  const a4Code = fs.readFileSync(path.join(ROOT, 'client/src/components/A4PrintModal.jsx'), 'utf8');
  assert.ok(a4Code.includes("flexWrap: 'wrap', background: '#e2e8f0'"), 'A4PrintModal mode tabs must wrap cleanly on 360px');
  assert.ok(!appCss.includes('body.eink-mode .katex {\n  color: #000000 !important;\n  font-weight: 600 !important;'), 'E-ink mode must not force font-weight:600 on KaTeX (causes font-display:block FOIT)');
  const viteCfg = fs.readFileSync(path.join(ROOT, 'client/vite.config.js'), 'utf8');
  assert.ok(viteCfg.includes("cssTarget: 'chrome61'"), 'vite.config.js must keep cssTarget chrome61 to preserve -webkit-appearance prefix');
});
