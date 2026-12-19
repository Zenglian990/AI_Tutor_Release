const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { initDB } = require('../server/db/init');
const { createApp } = require('../server/app');

const ROOT = path.join(__dirname, '..');

test('v1.9.5 Gate-1: 面对面实时语音防 isLoading 自锁、防取消/切档幽灵上传与 15s 聆听窗口守卫', () => {
  const appSrc = fs.readFileSync(path.join(ROOT, 'client/src/App.jsx'), 'utf8');
  const voiceOverlaySrc = fs.readFileSync(path.join(ROOT, 'client/src/components/VoiceDialogueOverlay.jsx'), 'utf8');

  // 1A. 云端 /api/transcribe 返回后移交对话流前先释放转写 loading 并以 handedOffToChat 防止 finally 误清状态
  assert.ok(appSrc.includes('let handedOffToChat = false;'), 'App.jsx must guard loading handoff with handedOffToChat');
  assert.ok(appSrc.includes('(!isVoiceMode && isLoading)'), 'handleSubmit must not self-block isVoiceMode handoff due to stale isLoading closure');
  assert.ok(appSrc.includes('isSameRecordingCtx()'), 'App.jsx must verify recording context matches active profile/grade/subject');

  // 1B. stopVoiceRecording 支持 discardAudio 显式递增 token 丢弃半截音频，且取消/切档强制丢弃
  assert.ok(appSrc.includes('const stopVoiceRecording = useCallback((isDialogueLoop = false, discardAudio = false)'), 'stopVoiceRecording must support discardAudio flag');
  assert.ok(appSrc.includes('stopVoiceRecording(false, true)'), 'Voice cancel / submit / timeout discard paths must pass discardAudio=true');

  // 1C. 聆听窗口提升至 15 秒并由 max_duration 正常收尾提交有效音频
  assert.ok(appSrc.includes('countdownSeconds={15}'), 'VoiceDialogueOverlay in App.jsx must use 15s listening countdown');
  assert.ok(voiceOverlaySrc.includes("onInterruptRef.current('max_duration')"), 'VoiceDialogueOverlay must emit max_duration when countdown finishes without live transcript');
});

test('v1.9.5 Gate-2: 7 大核心互动工坊「带入课堂向名师请教」全部接入 handleApplyWorkshopToChat 真闭环', () => {
  const appSrc = fs.readFileSync(path.join(ROOT, 'client/src/App.jsx'), 'utf8');
  assert.ok(appSrc.includes('const handleApplyWorkshopToChat = useCallback('), 'App.jsx must define handleApplyWorkshopToChat');
  assert.ok(!appSrc.includes('onApplyToChat={(text) => setInput(text)}'), 'App.jsx must NOT leave dead-end setInput-only onApplyToChat handlers on workshops');

  const matches = appSrc.match(/onApplyToChat=\{handleApplyWorkshopToChat\}/g) || [];
  assert.equal(matches.length, 7, `All 7 interactive workshops must bind handleApplyWorkshopToChat, found ${matches.length}`);
});

test('v1.9.5 Gate-3: 浅色/墨水屏视觉零死角、360px 窄屏防挤与设置文案勘误静态门禁', () => {
  const statsSrc = fs.readFileSync(path.join(ROOT, 'client/src/components/StatsDashboard.jsx'), 'utf8');
  const shareSrc = fs.readFileSync(path.join(ROOT, 'client/src/components/ShareCard.jsx'), 'utf8');
  const traceSrc = fs.readFileSync(path.join(ROOT, 'client/src/components/PrerequisiteTraceModal.jsx'), 'utf8');
  const settingsSrc = fs.readFileSync(path.join(ROOT, 'client/src/components/SettingsModal.jsx'), 'utf8');
  const mentalSrc = fs.readFileSync(path.join(ROOT, 'client/src/components/DailyMentalMathModal.jsx'), 'utf8');
  const storeSrc = fs.readFileSync(path.join(ROOT, 'client/src/store/useStore.jsx'), 'utf8');
  const appCss = fs.readFileSync(path.join(ROOT, 'client/src/styles/App.css'), 'utf8');

  assert.ok(statsSrc.includes('computeSafeHtml2CanvasScale'), 'StatsDashboard must use computeSafeHtml2CanvasScale');
  assert.ok(statsSrc.includes("clonedDoc.body?.classList?.remove('light-mode', 'eink-mode')"), 'StatsDashboard must strip light/eink classes in html2canvas onclone');
  assert.ok(statsSrc.includes('share-preview-modal'), 'StatsDashboard share preview must use theme-adaptive modal');
  assert.ok(!shareSrc.includes("WebkitTextFillColor: 'transparent'"), 'ShareCard must avoid html2canvas-fragile transparent text fill');
  assert.ok(traceSrc.includes('trace-diagnostic-actions') && traceSrc.includes("flexWrap: 'wrap'"), 'PrerequisiteTraceModal diagnostic buttons must wrap cleanly on 360px screens');
  assert.ok(!settingsSrc.includes('填入官方标准'), 'SettingsModal must replace confusing 填入官方标准 label');
  assert.ok(settingsSrc.includes('恢复免填直连'), 'SettingsModal must display clear 恢复免填直连 label');
  assert.ok(mentalSrc.includes('mental-math-finish-title') && mentalSrc.includes('mental-math-exit-btn'), 'DailyMentalMathModal must expose light-mode adaptive classes');
  assert.ok(appCss.includes('body.light-mode .mental-math-modal-card .mental-math-exit-btn'), 'App.css must style DailyMentalMathModal exit button in light mode');
  assert.ok(appCss.includes('body.light-mode .voice-dialogue-overlay .voice-overlay-footer'), 'App.css must style VoiceDialogueOverlay footer in light mode');
  assert.ok(storeSrc.includes('ai_tutor_chapters_cache_${profileId}_') && storeSrc.includes('sanitizeSubjectForGrade(nextActive.grade'), 'useStore handleDeleteProfile must clear prefixed caches and sanitize fallback subject');
});

test('v1.9.5 Gate-4: 后端 /api/gamification/profile 与 /streak 按小初高三学段自适应去低幼化实跑验证', async () => {
  await initDB();
  const { getSqliteDb } = require('../server/db/init');
  const app = createApp();
  const server = await new Promise((resolve) => {
    const s = http.createServer(app).listen(0, '127.0.0.1', () => resolve(s));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  let createdProfileId = null;
  try {
    // 签发测试学生隔离会话并创建全新 0 分临时档案（避免受本地库 default 高分影响）
    const sessRes = await fetch(`${baseUrl}/api/auth/session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prefer_default: true })
    });
    assert.equal(sessRes.status, 200);
    const { session_token: baseToken } = await sessRes.json();

    const createRes = await fetch(`${baseUrl}/api/auth/profiles`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-student-session': baseToken },
      body: JSON.stringify({ action: 'create', name: 'v195测试生', grade: '11_up', edition: '人教版' })
    });
    assert.equal(createRes.status, 200);
    const createJson = await createRes.json();
    createdProfileId = createJson.profile_id;
    const token = createJson.session_token || baseToken;
    const headers = { 'x-student-session': token };

    // 1. 高二学段：彻底去“学童 / 小同桌”低幼称呼
    const hsRes = await fetch(`${baseUrl}/api/gamification/profile?profile_id=${encodeURIComponent(createdProfileId)}&grade=11_up`, { headers });
    assert.equal(hsRes.status, 200);
    const hsJson = await hsRes.json();
    assert.equal(hsJson.rankTier.name, '青铜·求真学子');
    assert.equal(hsJson.streak.peerIntimacy.title, '初识研讨学伴');

    // 2. 初二学段：青少年成长称呼
    const msRes = await fetch(`${baseUrl}/api/gamification/profile?profile_id=${encodeURIComponent(createdProfileId)}&grade=8_up`, { headers });
    assert.equal(msRes.status, 200);
    const msJson = await msRes.json();
    assert.equal(msJson.rankTier.name, '青铜·新锐学子');
    assert.equal(msJson.streak.peerIntimacy.title, '初识学习搭档');

    // 3. 小学三年级：保留亲切童趣称呼
    const psRes = await fetch(`${baseUrl}/api/gamification/streak?profile_id=${encodeURIComponent(createdProfileId)}&grade=3_up`, { headers });
    assert.equal(psRes.status, 200);
    const psJson = await psRes.json();
    assert.equal(psJson.streak.peerIntimacy.title, '初识小同桌');
  } finally {
    if (createdProfileId) {
      try {
        const db = getSqliteDb();
        await db.run('DELETE FROM user_gamification WHERE profile_id = ?', [createdProfileId]);
        await db.run('DELETE FROM student_streaks WHERE profile_id = ?', [createdProfileId]);
      } catch {}
    }
    await new Promise(resolve => server.close(resolve));
  }
});

test('v1.9.5 Gate-5: 全仓版本号 1.9.5 (Android versionCode 50) 一致性守卫', () => {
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
