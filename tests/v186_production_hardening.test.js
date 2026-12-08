const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const express = require('express');
const { attachSessionMiddleware } = require('../server/middleware/auth');
const authRoutes = require('../server/routes/auth');
const mistakesRoutes = require('../server/routes/mistakes');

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

test('v1.8.6 Gate-1: 跨设备档案与 VIP 安全同步恢复码具备 HMAC 域分离签名防伪造与防篡改能力', async () => {
  const app = express();
  app.use(express.json());
  app.use('/api', attachSessionMiddleware);
  app.use('/api', authRoutes);

  const server = await new Promise((resolve) => {
    const s = http.createServer(app).listen(0, '127.0.0.1', () => resolve(s));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    // 1. 设备 A 初始化隔离会话，获得独立 stu_* 档案
    const initRes = await fetch(`${baseUrl}/api/auth/session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({})
    });
    assert.equal(initRes.status, 200);
    const initData = await initRes.json();
    assert.ok(initData.session_token);
    assert.match(initData.profile_id, /^stu_/);

    // 2. 设备 A 签发同步恢复码 ZL1-...
    const recRes = await fetch(`${baseUrl}/api/auth/recovery-code`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Student-Session-Token': initData.session_token
      },
      body: JSON.stringify({
        profile_id: initData.profile_id,
        name: '曾七七',
        grade: '8_up',
        edition: '人教版'
      })
    });
    assert.equal(recRes.status, 200);
    const recData = await recRes.json();
    assert.equal(recData.success, true);
    assert.ok(recData.recovery_code.startsWith('ZL1-'));

    // 3. 安全测试：篡改恢复码末尾字符必须返回 403
    const tampered = recData.recovery_code.slice(0, -1) + (recData.recovery_code.endsWith('a') ? 'b' : 'a');
    const badRes1 = await fetch(`${baseUrl}/api/auth/restore-session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ recovery_code: tampered })
    });
    assert.equal(badRes1.status, 403);

    // 4. 安全测试：域分离防护 — 用普通 7 天 session_token 冒充恢复码必须返回 403
    const badRes2 = await fetch(`${baseUrl}/api/auth/restore-session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ recovery_code: `ZL1-${initData.session_token}` })
    });
    assert.equal(badRes2.status, 403);

    // 5. 设备 B（全新无 Cookie/无 Token）提交有效恢复码，1 秒找回原档案与新会话令牌
    const restoreRes = await fetch(`${baseUrl}/api/auth/restore-session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ recovery_code: recData.recovery_code })
    });
    assert.equal(restoreRes.status, 200);
    const restoreData = await restoreRes.json();
    assert.equal(restoreData.success, true);
    assert.equal(restoreData.profile_id, initData.profile_id);
    assert.equal(restoreData.profile.name, '曾七七');
    assert.equal(restoreData.profile.grade, '8_up');
    assert.ok(restoreData.session_token);
    assert.ok(restoreData.profiles.includes(initData.profile_id));
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});

test('v1.8.6 Gate-2: 变式题接口遇上游模型 503/异常时绝不返回 500，无缝降级为本学期零超纲母题库', async () => {
  const app = express();
  app.use(express.json());
  app.use('/api', attachSessionMiddleware);
  app.use('/api', mistakesRoutes);

  const server = await new Promise((resolve) => {
    const s = http.createServer(app).listen(0, '127.0.0.1', () => resolve(s));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    // 携带不可用的孤立自定义模型地址强制触发上游异常，验证绝不吐 500 且 8_up 严格零超纲
    const res = await fetch(`${baseUrl}/api/mistakes/generate-variants`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-gemini-api-key': 'AIzaSyFakeInvalidKeyForFallbackTest000'
      },
      body: JSON.stringify({
        question: '在等腰三角形 ABC 中，顶角为 40 度，求底角度数。',
        grade: '8_up',
        subject: '数学'
      })
    });
    assert.equal(res.status, 200, 'generate-variants must gracefully fall back with 200 instead of 500');
    const json = await res.json();
    assert.equal(json.success, true);
    assert.ok(Array.isArray(json.data?.variants) && json.data.variants.length >= 2);
    const combined = json.data.variants.map(v => `${v.question} ${v.analysis}`).join(' ');
    assert.ok(!/勾股定理|平行四边形|一次函数|二次根式|方差/.test(combined), '8_up fallback variants must stay strictly in-syllabus');
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});

test('v1.8.6 Gate-3: 错因标记闭包依赖完整、手机软键盘视野释放到位、全站 UI 100% 统一「曾练私教」零旧名残留', () => {
  const appJsx = fs.readFileSync(path.join(ROOT, 'client/src/App.jsx'), 'utf8');
  const inputBarJsx = fs.readFileSync(path.join(ROOT, 'client/src/components/InputBar.jsx'), 'utf8');
  const appCss = fs.readFileSync(path.join(ROOT, 'client/src/styles/App.css'), 'utf8');

  // 1. 封杀 handleSelectMistakeReason 漏写 currentProfileId 导致 404 的闭包回归
  assert.match(appJsx, /handleSelectMistakeReason\s*=\s*useCallback[\s\S]{0,900}\[currentProfileId,\s*showToast\]/, 'handleSelectMistakeReason must depend on currentProfileId');
  assert.ok(appJsx.includes('profileId: currentProfileId'), 'mistakeTagPrompt must capture originating profileId');

  // 2. 封杀手机聊天态启发条多行占高与软键盘遮挡视野回归
  assert.ok(inputBarJsx.includes("document.body.classList.add('keyboard-open')"), 'InputBar must activate keyboard-open class on mobile focus');
  assert.ok(appCss.includes('body.keyboard-open .quick-hints-bar'), 'App.css must collapse quick-hints-bar when mobile keyboard is open');
  assert.ok(appCss.includes('.chat-nav-bar .chat-nav-status'), 'App.css must hide decorative chat-nav-status on narrow screens');

  // 3. 全站 client/src 运行期源码（排除测试文件）彻底清零旧名「AI 智慧私教」
  const srcFiles = walk(path.join(ROOT, 'client/src'), ['.js', '.jsx']).filter(f => !f.includes('.test.'));
  const oldBrandHits = [];
  for (const f of srcFiles) {
    const content = fs.readFileSync(f, 'utf8');
    if (content.includes('AI 智慧私教')) {
      oldBrandHits.push(path.relative(ROOT, f));
    }
  }
  assert.deepEqual(oldBrandHits, [], `Found leftover legacy brand name "AI 智慧私教" in: ${oldBrandHits.join(', ')}`);
});
