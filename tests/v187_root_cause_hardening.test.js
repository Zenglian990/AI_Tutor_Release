const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const express = require('express');
const { attachSessionMiddleware } = require('../server/middleware/auth');
const { initSqlite, getSqliteDb } = require('../server/db/init');
const chaptersRoutes = require('../server/routes/chapters');
const miscRoutes = require('../server/routes/misc');
const mistakesRoutes = require('../server/routes/mistakes');
const { createApp } = require('../server/app');

const ROOT = path.join(__dirname, '..');

function walk(dir, exts) {
  let out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', 'dist', '.git', 'android', 'ios'].includes(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full, exts));
    else if (exts.some(e => entry.name.endsWith(e))) out.push(full);
  }
  return out;
}

test('v1.8.7 Gate-1: 品牌单一真相源、唯一 Manifest 且全仓零无空格旧品牌变体残留', () => {
  const brandJs = fs.readFileSync(path.join(ROOT, 'client/src/config/brand.js'), 'utf8');
  assert.match(brandJs, /BRAND_NAME\s*=\s*['"]曾练私教['"]/);
  assert.match(brandJs, /APP_VERSION\s*=\s*['"]1\.8\.7['"]/);

  const viteCfg = fs.readFileSync(path.join(ROOT, 'client/vite.config.js'), 'utf8');
  assert.ok(viteCfg.includes("short_name: '曾练私教'"), 'VitePWA short_name must be 曾练私教');
  assert.ok(!/AI\s*智慧私教|AI私教|智慧私教/.test(viteCfg), 'vite.config.js must not contain legacy brand names');

  const indexHtml = fs.readFileSync(path.join(ROOT, 'client/index.html'), 'utf8');
  assert.ok(!indexHtml.includes('href="/manifest.json"'), 'index.html must not hardcode duplicate manifest.json alongside VitePWA');

  const checkFiles = [
    ...walk(path.join(ROOT, 'client/src'), ['.js', '.jsx']).filter(f => !f.includes('.test.')),
    path.join(ROOT, 'client/public/manifest.json'),
    path.join(ROOT, 'server/services/printerService.js'),
    path.join(ROOT, 'server/index.js')
  ];
  const oldBrandHits = [];
  for (const f of checkFiles) {
    const content = fs.readFileSync(f, 'utf8');
    if (/AI\s*智慧私教|AI私教|智慧私教/.test(content)) {
      oldBrandHits.push(path.relative(ROOT, f));
    }
  }
  assert.deepEqual(oldBrandHits, [], `Found legacy brand variants: ${oldBrandHits.join(', ')}`);
});

test('v1.8.7 Gate-2: 单元通关测评上游异常时返回 3 道严格锁册零超纲题（杜绝空数组与跨册超纲）', async () => {
  const app = express();
  app.use(express.json());
  app.use('/api', attachSessionMiddleware);
  app.use('/api', chaptersRoutes);

  const server = await new Promise((resolve) => {
    const s = http.createServer(app).listen(0, '127.0.0.1', () => resolve(s));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    // 1. 一年级上册图形单元：绝不能出现“直角/轴对称/方程/乘法”
    const r1 = await fetch(`${baseUrl}/api/chapters/quiz`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-gemini-api-key': 'AIzaSyFakeInvalidKeyV187Test000' },
      body: JSON.stringify({ grade: '1_up', subject: '数学', chapter_title: '认识立体图形' })
    });
    assert.equal(r1.status, 200);
    const j1 = await r1.json();
    assert.equal(j1.success, true);
    assert.equal(j1.questions.length, 3, 'Fallback chapter quiz must return 3 questions instead of empty []');
    const text1 = j1.questions.map(q => `${q.question} ${q.options.join(' ')} ${q.explanation}`).join(' ');
    assert.ok(!/直角|轴对称|对称轴|方程|勾股定理|平方差/.test(text1), `1_up quiz leaked advanced concept: ${text1}`);

    // 2. 初一上册一元一次方程：绝不能出现八年级“平方差/分式增根/全等”或七下“不等式”
    const r7 = await fetch(`${baseUrl}/api/chapters/quiz`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-gemini-api-key': 'AIzaSyFakeInvalidKeyV187Test000' },
      body: JSON.stringify({ grade: '7_up', subject: '数学', chapter_title: '一元一次方程' })
    });
    assert.equal(r7.status, 200);
    const j7 = await r7.json();
    assert.equal(j7.success, true);
    assert.equal(j7.questions.length, 3);
    const text7 = j7.questions.map(q => `${q.question} ${q.options.join(' ')} ${q.explanation}`).join(' ');
    assert.ok(!/平方差|分式方程|增根|偶次根号|勾股定理|全等|相似/.test(text7), `7_up quiz leaked advanced concept: ${text7}`);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }

  // 前端离线兜底静态门禁：小学 1-2 年级严禁轴对称/直角，初一严禁平方差/增根/全等
  const stepperCode = fs.readFileSync(path.join(ROOT, 'client/src/components/ChapterStepper.jsx'), 'utf8');
  const primary12Block = stepperCode.match(/if \(gradeNum <= 2\)[\s\S]*?\/\/ 小学 3–6 年级/);
  assert.ok(primary12Block, 'ChapterStepper must isolate gradeNum <= 2');
  assert.ok(!/直角|轴对称|对称轴/.test(primary12Block[0]), 'gradeNum <= 2 fallback must not mention 直角 or 轴对称');

  const grade7Block = stepperCode.match(/if \(gradeNum === 7\)[\s\S]*?\/\/ 初二\/初三/);
  assert.ok(grade7Block, 'ChapterStepper must isolate gradeNum === 7');
  assert.ok(!/平方差|增根|偶次根号|全等|相似/.test(grade7Block[0]), 'gradeNum === 7 fallback must not mention 8th/9th grade concepts');
});

test('v1.8.7 Gate-3: 4 条错题变式/复测/批改旁路遭遇上游异常全部零 500 降级', async () => {
  await initSqlite();
  const db = getSqliteDb();

  const app = express();
  app.use(express.json());
  app.use('/api', attachSessionMiddleware);
  app.use('/api', miscRoutes);
  app.use('/api', mistakesRoutes);

  const server = await new Promise((resolve) => {
    const s = http.createServer(app).listen(0, '127.0.0.1', () => resolve(s));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const fakeKeyHeaders = {
    'Content-Type': 'application/json',
    'x-gemini-api-key': 'AIzaSyFakeInvalidKeyV187Test000'
  };

  let insertedMistakeId = null;
  try {
    // 1. POST /api/generate-variation
    const genRes = await fetch(`${baseUrl}/api/generate-variation`, {
      method: 'POST',
      headers: fakeKeyHeaders,
      body: JSON.stringify({ query: '求等腰三角形底角度数', grade: '8_up', subject: '数学' })
    });
    assert.equal(genRes.status, 200);
    const genJson = await genRes.json();
    assert.ok(genJson.variation && genJson.variation.length > 5);
    assert.ok(!/勾股定理|平行四边形|一次函数|二次根式/.test(genJson.variation));

    // 2. POST /api/grade-variation
    const gradeRes = await fetch(`${baseUrl}/api/grade-variation`, {
      method: 'POST',
      headers: fakeKeyHeaders,
      body: JSON.stringify({ question: '2x = 6 求 x', solution: 'x = 3', student_answer: 'x = 3', grade: '7_up' })
    });
    assert.equal(gradeRes.status, 200);
    const gradeJson = await gradeRes.json();
    assert.ok(gradeJson.feedback && gradeJson.feedback.includes('完全正确'));

    // 3. POST /api/mistakes/check-variant-answer
    const chkRes = await fetch(`${baseUrl}/api/mistakes/check-variant-answer`, {
      method: 'POST',
      headers: fakeKeyHeaders,
      body: JSON.stringify({ question: '3 + 5 = ?', standard_answer: '8', student_answer: '9', grade: '1_up' })
    });
    assert.equal(chkRes.status, 200);
    const chkJson = await chkRes.json();
    assert.equal(chkJson.success, true);
    assert.equal(chkJson.feedback.is_correct, false, 'Wrong answer must never be blindly marked correct on fallback');

    // 4. GET /api/mistakes/review-challenge
    const runRes = await db.run(
      `INSERT INTO mistakes (profile_id, grade, subject, query, answer, next_review_date) VALUES (?, ?, ?, ?, ?, datetime('now', '-2 days'))`,
      ['default', '8_up', '数学', '已知等腰三角形顶角40度求底角', '70度']
    );
    insertedMistakeId = runRes.lastID;

    const revRes = await fetch(`${baseUrl}/api/mistakes/review-challenge?profile_id=default&grade=8_up`, {
      headers: { 'x-gemini-api-key': 'AIzaSyFakeInvalidKeyV187Test000' }
    });
    assert.equal(revRes.status, 200);
    const revJson = await revRes.json();
    assert.ok(revJson.challenge && revJson.challenge.length > 10);
  } finally {
    if (insertedMistakeId) {
      await db.run('DELETE FROM mistakes WHERE id = ?', [insertedMistakeId]);
    }
    await new Promise(resolve => server.close(resolve));
  }
});

test('v1.8.7 Gate-4 & Gate-5: 小学天平 360px 响应式防裁切 & APK 安全 302 跳转 + 前端版本消费闭环', async () => {
  const manipCode = fs.readFileSync(path.join(ROOT, 'client/src/components/PrimaryVisualManipulatives.jsx'), 'utf8');
  assert.ok(!/width:\s*'320px'/.test(manipCode), 'PrimaryVisualManipulatives must not hardcode fixed width: 320px beam');
  assert.ok(!/left:\s*'-10px'|right:\s*'-10px'/.test(manipCode), 'PrimaryVisualManipulatives pans must not overflow with -10px');
  assert.ok(manipCode.includes("min(320px, calc(100% - 12px))"), 'Balance beam must be responsive for 360px screens');
  assert.ok(manipCode.includes("borderBottom: '118px solid #334155'"), 'Balance fulcrum must provide >=118px vertical clearance so full pans never clip');

  const appCode = fs.readFileSync(path.join(ROOT, 'client/src/App.jsx'), 'utf8');
  const settingsCode = fs.readFileSync(path.join(ROOT, 'client/src/components/SettingsModal.jsx'), 'utf8');
  assert.ok(appCode.includes('/api/system/version'), 'App.jsx must check /api/system/version');
  assert.ok(settingsCode.includes('/api/system/version'), 'SettingsModal.jsx must support manual version check');

  const app = createApp();
  const server = await new Promise((resolve) => {
    const s = http.createServer(app).listen(0, '127.0.0.1', () => resolve(s));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  try {
    const verRes = await fetch(`${baseUrl}/api/system/version`);
    assert.equal(verRes.status, 200);
    const verJson = await verRes.json();
    assert.equal(verJson.version, '1.8.7');
    assert.equal(verJson.apkDownloadUrl, 'https://github.com/Zenglian990/AI_Tutor_Release/releases/download/v1.8.7/AI_Tutor_v1.8.7.apk');

    // 合法白名单 APK 请求应 302 重定向到官方 GitHub Release
    const apkRes = await fetch(`${baseUrl}/AI_Tutor_v1.8.7.apk`, { redirect: 'manual' });
    assert.equal(apkRes.status, 302);
    assert.equal(
      apkRes.headers.get('location'),
      'https://github.com/Zenglian990/AI_Tutor_Release/releases/download/v1.8.7/AI_Tutor_v1.8.7.apk'
    );

    // 非白名单恶意文件名绝不允许开放重定向
    const evilRes = await fetch(`${baseUrl}/evil-redirect.apk`, { redirect: 'manual' });
    assert.equal(evilRes.status, 404);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});
