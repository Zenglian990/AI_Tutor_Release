const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const undici = require('undici');
const { initDB } = require('../server/db/init');

const ROOT = path.join(__dirname, '..');

function walk(dir, exts) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', 'dist', '.git', 'android', 'ios', 'coverage'].includes(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full, exts));
    else if (exts.some(e => entry.name.endsWith(e))) out.push(full);
  }
  return out;
}

test('v1.9.4 Gate-1: 全仓 client/src 业务源码零原生阻塞 alert()，且 InputBar 解锁相册选图', () => {
  const files = walk(path.join(ROOT, 'client/src'), ['.js', '.jsx']).filter(f => !f.includes('.test.'));
  const alertOffenders = [];
  for (const f of files) {
    const content = fs.readFileSync(f, 'utf8');
    if (/\balert\s*\(/.test(content)) {
      alertOffenders.push(path.relative(ROOT, f));
    }
  }
  assert.deepEqual(
    alertOffenders,
    [],
    `Found blocking native alert() calls in production client code:\n${alertOffenders.join('\n')}`
  );

  const inputBar = fs.readFileSync(path.join(ROOT, 'client/src/components/InputBar.jsx'), 'utf8');
  assert.ok(!inputBar.includes('capture="environment"'), 'InputBar file input must NOT lock capture="environment" so mobile users can pick album screenshots');

  const hwModal = fs.readFileSync(path.join(ROOT, 'client/src/components/HomeworkBatchModal.jsx'), 'utf8');
  assert.ok(hwModal.includes('cameraInputRef') && hwModal.includes('相册选作业图'), 'HomeworkBatchModal must offer dual camera + gallery upload');
  assert.ok(hwModal.includes('convertHeicFileIfNeeded'), 'HomeworkBatchModal must support HEIC conversion');
  assert.ok(hwModal.includes('archive_thumb'), 'HomeworkBatchModal must send compact archive_thumb for high-res homework');
});

test('v1.9.4 Gate-2: 作文手写拍照 OCR 路由校验、整页批改 partial 归档与变式防崩静态门禁', () => {
  const essayRoute = fs.readFileSync(path.join(ROOT, 'server/routes/essay.js'), 'utf8');
  const essayModal = fs.readFileSync(path.join(ROOT, 'client/src/components/EssayUpgraderModal.jsx'), 'utf8');
  const hwRoute = fs.readFileSync(path.join(ROOT, 'server/routes/homework.js'), 'utf8');
  const variantModal = fs.readFileSync(path.join(ROOT, 'client/src/components/VariantPracticeModal.jsx'), 'utf8');
  const mistakeModal = fs.readFileSync(path.join(ROOT, 'client/src/components/MistakeNotebook.jsx'), 'utf8');

  assert.ok(essayRoute.includes("router.post('/essay/ocr-handwriting'"), 'essay.js must expose /essay/ocr-handwriting');
  assert.ok(essayRoute.includes('skipQuotaCount: true'), 'Essay OCR must set skipQuotaCount: true to avoid double quota charge');
  assert.ok(essayModal.includes('/api/essay/ocr-handwriting'), 'EssayUpgraderModal must call /api/essay/ocr-handwriting');
  assert.ok(essayModal.includes('拍下一页追加正文'), 'EssayUpgraderModal must support multi-page append');

  assert.ok(hwRoute.includes("item.status === 'partial' && !isFallbackPlaceholder"), 'homework.js must auto-archive partial-deduction questions');
  assert.ok(hwRoute.includes('archive_thumb'), 'homework.js must accept and validate compact archive_thumb');

  assert.ok(variantModal.includes('{hasValidRemedy && ('), 'VariantPracticeModal must guard root-cause tab with hasValidRemedy');
  assert.ok(variantModal.includes('{safeStep === -1 && hasValidRemedy && rootCause?.remedy && ('), 'VariantPracticeModal must guard root-cause card against null remedy crash');
  assert.ok(mistakeModal.includes('export function getSubjectFamilyKey'), 'MistakeNotebook must normalize bio/politics synonyms');
  assert.ok(mistakeModal.includes('if (m.next_review_date && new Date(m.next_review_date) > new Date()) return false;'), 'MistakeNotebook review-only filter must treat null next_review_date as due');
});

test('v1.9.4 Gate-3: 英语双速原声朗读、费曼云端转写兜底、深色周报防白图与防抄锁原地解锁门禁', () => {
  const engModal = fs.readFileSync(path.join(ROOT, 'client/src/components/EnglishRolePlayModal.jsx'), 'utf8');
  const feynmanModal = fs.readFileSync(path.join(ROOT, 'client/src/components/FeynmanReverseTutorModal.jsx'), 'utf8');
  const weeklyModal = fs.readFileSync(path.join(ROOT, 'client/src/components/WeeklyReportModal.jsx'), 'utf8');
  const chatMsg = fs.readFileSync(path.join(ROOT, 'client/src/components/ChatMessage.jsx'), 'utf8');
  const remoteDash = fs.readFileSync(path.join(ROOT, 'client/src/components/ParentRemoteDashboard.jsx'), 'utf8');
  const eyeCare = fs.readFileSync(path.join(ROOT, 'client/src/components/EyeCareTimerModal.jsx'), 'utf8');

  assert.ok(engModal.includes('speakEnglishText') && engModal.includes('🐢 慢速'), 'EnglishRolePlayModal must provide normal + slow speech playback');
  assert.ok(engModal.includes('小学 1-2 年级英语听说启蒙台'), 'EnglishRolePlayModal must adapt title for grades 1-2');
  assert.ok(feynmanModal.includes('/api/transcribe') && feynmanModal.includes('beforeClose:'), 'FeynmanReverseTutorModal must provide cloud transcription fallback and unsaved draft guard');
  assert.ok(feynmanModal.includes('费曼以教代学 · 同伴推演切磋台'), 'FeynmanReverseTutorModal must adapt copy for high school students');
  assert.ok(weeklyModal.includes('onclone:') && weeklyModal.includes('computeSafeHtml2CanvasScale'), 'WeeklyReportModal must override cloned styles to prevent white-on-white dark export');
  assert.ok(chatMsg.includes('showAnswerUnlockGate') && chatMsg.includes('<ParentalGate'), 'ChatMessage must trigger inline ParentalGate on anti-cheat unlock');
  assert.ok(remoteDash.includes('formatGrade(m.grade)'), 'ParentRemoteDashboard must format grade codes into Chinese');
  assert.ok(eyeCare.includes('flexDirection: \'column\''), 'EyeCareTimerModal footer must use balanced two-row mobile layout');
});

test('v1.9.4 Gate-4: 后端 /api/essay/ocr-handwriting 与 /api/homework/batch-grade partial 归档实跑验证', async () => {
  await initDB();
  const originalFetch = undici.fetch;
  let mockMode = 'ocr';
  undici.fetch = async (url, options) => {
    const urlStr = String(url);
    if (urlStr.includes('generativelanguage.googleapis.com') || urlStr.includes('deepseek') || urlStr.includes('siliconflow') || urlStr.includes('dashscope') || urlStr.includes('bigmodel')) {
      const payload = mockMode === 'ocr'
        ? {
            candidates: [{
              content: {
                parts: [{
                  text: JSON.stringify({
                    title: '难忘的一堂实验课',
                    content: '周五下午，我们在物理实验室里一起搭建了凸透镜成像光路。\n\n通过亲手调整物距和像距，我终于彻底理解了实像与虚像的分界规律。'
                  })
                }]
              }
            }]
          }
        : {
            candidates: [{
              content: {
                parts: [{
                  text: JSON.stringify({
                    totalCount: 2,
                    correctCount: 1,
                    wrongCount: 1,
                    accuracyPct: 50,
                    summaryHeadline: '解答题第2题丢失分类讨论步骤分',
                    teacherPraise: '计算准确',
                    teacherAdvice: '补全分类讨论',
                    results: [
                      { questionNumber: 1, type: '填空题', questionSnippet: '2+3=?', studentAnswer: '5', standardAnswer: '5', status: 'correct', score: 10, maxScore: 10 },
                      { questionNumber: 2, type: '解答题', questionSnippet: '等腰三角形分类求角', studentAnswer: '只写了一种情况', standardAnswer: '50°或80°', status: 'partial', score: 5, maxScore: 10, mistakeReason: '漏掉顶角为80°的情形' }
                    ]
                  })
                }]
              }
            }]
          };
      return {
        ok: true,
        status: 200,
        json: async () => payload,
        text: async () => JSON.stringify(payload),
        headers: new undici.Headers()
      };
    }
    return originalFetch(url, options);
  };

  const { createApp } = require('../server/app');
  const app = createApp();
  const server = await new Promise((resolve) => {
    const s = http.createServer(app).listen(0, '127.0.0.1', () => resolve(s));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const png1x1 = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082', 'hex');

  try {
    // 1. 测试手写作文 OCR 拒绝空上传
    const emptyRes = await fetch(`${baseUrl}/api/essay/ocr-handwriting`, { method: 'POST' });
    assert.equal(emptyRes.status, 400);

    // 2. 测试手写作文 OCR 正常解析标题和自然段
    mockMode = 'ocr';
    const b1 = '----WebKitFormBoundaryEssayOcrV194';
    const ocrPayload = Buffer.concat([
      Buffer.from(`--${b1}\r\nContent-Disposition: form-data; name="image"; filename="essay_page1.png"\r\nContent-Type: image/png\r\n\r\n`, 'utf8'),
      png1x1,
      Buffer.from(`\r\n--${b1}--\r\n`, 'utf8')
    ]);
    const ocrRes = await fetch(`${baseUrl}/api/essay/ocr-handwriting`, {
      method: 'POST',
      headers: { 'Content-Type': `multipart/form-data; boundary=${b1}` },
      body: ocrPayload
    });
    assert.equal(ocrRes.status, 200);
    const ocrJson = await ocrRes.json();
    assert.equal(ocrJson.success, true);
    assert.equal(ocrJson.data.title, '难忘的一堂实验课');
    assert.ok(ocrJson.data.content.includes('凸透镜成像光路'));

    // 3. 测试整页批改对 partial（步骤扣分大题）同样自动归档
    mockMode = 'homework_partial';
    const b2 = '----WebKitFormBoundaryHwPartialV194';
    const hwPayload = Buffer.concat([
      Buffer.from(`--${b2}\r\nContent-Disposition: form-data; name="student_name"\r\n\r\n曾七七\r\n--${b2}\r\nContent-Disposition: form-data; name="grade"\r\n\r\n8_up\r\n--${b2}\r\nContent-Disposition: form-data; name="subject"\r\n\r\n数学\r\n--${b2}\r\nContent-Disposition: form-data; name="image"; filename="hw_partial.png"\r\nContent-Type: image/png\r\n\r\n`, 'utf8'),
      png1x1,
      Buffer.from(`\r\n--${b2}--\r\n`, 'utf8')
    ]);
    const hwRes = await fetch(`${baseUrl}/api/homework/batch-grade`, {
      method: 'POST',
      headers: { 'Content-Type': `multipart/form-data; boundary=${b2}` },
      body: hwPayload
    });
    assert.equal(hwRes.status, 200);
    const hwJson = await hwRes.json();
    assert.equal(hwJson.success, true);
    assert.equal(hwJson.autoArchivedCount, 1, 'Partial-deduction question must be auto-archived into mistakes notebook');
  } finally {
    undici.fetch = originalFetch;
    await new Promise(resolve => server.close(resolve));
  }
});

test('v1.9.4 Gate-5: 全仓版本号 1.9.4 (Android versionCode 49) 一致性守卫', () => {
  const rootPkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const clientPkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'client/package.json'), 'utf8'));
  const gradle = fs.readFileSync(path.join(ROOT, 'client/android/app/build.gradle'), 'utf8');
  const brand = fs.readFileSync(path.join(ROOT, 'client/src/config/brand.js'), 'utf8');
  const dockerfile = fs.readFileSync(path.join(ROOT, 'Dockerfile'), 'utf8');

  assert.equal(rootPkg.version, '1.9.5');
  assert.equal(clientPkg.version, '1.9.5');
  assert.match(gradle, /versionCode\s+50/);
  assert.match(gradle, /versionName\s+"1\.9\.5"/);
  assert.ok(brand.includes("APP_VERSION = '1.9.5'"));
  assert.ok(dockerfile.includes('v1.9.5'));
});
