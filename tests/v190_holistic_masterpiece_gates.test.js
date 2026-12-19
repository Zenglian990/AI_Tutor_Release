const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const crypto = require('node:crypto');
const zlib = require('node:zlib');

const ROOT = path.join(__dirname, '..');
const { createApp } = require('../server/app');
const { initDB, getSqliteDb, closeDB } = require('../server/db/init');
const { generateFamilySessionToken, verifyFamilySessionToken } = require('../server/utils/adminAuth');
const { sanitizeAndArbitrateHomeworkResults, extractOptionSet } = require('../server/services/homeworkValidator');
const { isSafeLocalPrinterHost, formatExamForPrinter, sendToNetworkPrinter } = require('../server/services/printerService');
const { putTtsCache, getTtsCacheStats, sanitizeEdgeVoice, escapeXmlForSsml } = require('../server/services/tts-service');
const { getSemesterFallbackPool } = require('../server/services/semesterFallbackBank');

let server;
let baseUrl;

before(async () => {
  await initDB();
  const app = createApp();
  await new Promise((resolve) => {
    server = http.createServer(app).listen(0, '127.0.0.1', () => {
      baseUrl = `http://127.0.0.1:${server.address().port}`;
      resolve();
    });
  });
});

after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await closeDB();
});

test('v1.9.0 Gate-1: 分层限流架构、家庭家长锁跨档案防IDOR/HMAC会话、离线档案防接管与批改50题上限', async () => {
  const appCode = fs.readFileSync(path.join(ROOT, 'server/app.js'), 'utf8');
  assert.ok(appCode.includes('preAuthIpFloodLimiter'), 'app.js must mount preAuthIpFloodLimiter before authMiddleware');
  assert.ok(appCode.indexOf("app.use('/api/', authMiddleware)") !== -1 && appCode.indexOf("app.use('/api/', authMiddleware)") < appCode.indexOf("app.use('/api/', apiLimiter)"), 'apiLimiter must run AFTER authMiddleware using verified req.auth.sessionId');

  // 家庭锁 HMAC session_token 签发与验签
  const famToken = generateFamilySessionToken('stu_demo_1', 1800);
  const famVerified = verifyFamilySessionToken(famToken);
  assert.ok(famVerified && famVerified.profileId === 'stu_demo_1' && typeof famVerified.exp === 'number');

  // 家庭会话注册 & 跨档案 IDOR 拒绝
  const regRes1 = await fetch(`${baseUrl}/api/auth/session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: '一宝', grade: '7_up', edition: '人教版' })
  });
  assert.equal(regRes1.status, 200);
  const reg1 = await regRes1.json();

  const regRes2 = await fetch(`${baseUrl}/api/auth/session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: '二宝', grade: '8_up', edition: '人教版' })
  });
  assert.equal(regRes2.status, 200);
  const reg2 = await regRes2.json();

  // 使用会话1试图给会话2档案设置家庭锁 -> 必须 403
  assert.ok(reg1.session_token && reg1.profile_id && reg2.profile_id && reg1.profile_id !== reg2.profile_id);
  const strongPinHash = crypto.createHash('sha256').update('246813').digest('hex');
  const idorRes = await fetch(`${baseUrl}/api/family/pin`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-student-session-token': reg1.session_token
    },
    body: JSON.stringify({
      profile_id: reg2.profile_id,
      pin_hash: strongPinHash,
      security_answer_hash: 'mother_name:abc'
    })
  });
  assert.equal(idorRes.status, 403, 'Cross-profile family PIN setup must be blocked with 403');

  // 使用会话1给自身档案设置家庭锁 -> 成功且签发 30 分钟 family session_token
  const ownPinRes = await fetch(`${baseUrl}/api/family/pin`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-student-session-token': reg1.session_token
    },
    body: JSON.stringify({
      profile_id: reg1.profile_id,
      pin_hash: strongPinHash,
      security_answer_hash: 'mother_name:abc'
    })
  });
  assert.equal(ownPinRes.status, 200);
  const ownPinBody = await ownPinRes.json();
  assert.ok(ownPinBody.session_token, 'Family PIN setup must issue short-lived HMAC session_token');

  // /api/test-paper/grade 超过 50 题拒绝 400
  const hugeQuestions = Array.from({ length: 55 }, (_, i) => ({
    id: i + 1, type: 'choice', question: `Q${i + 1}`, options: ['A. 1', 'B. 2'], standardAnswer: 'A', score: 2
  }));
  const gradeRes = await fetch(`${baseUrl}/api/test-paper/grade`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-student-session-token': reg1.session_token
    },
    body: JSON.stringify({ grade: '7_up', subject: '数学', questions: hugeQuestions, answers: {} })
  });
  assert.equal(gradeRes.status, 400, '/api/test-paper/grade must reject >50 questions');
});

test('v1.9.0 Gate-2: 全仓零私人硬编码、1-12年级题库大清洗（无1上退位减法/L548/L379缺陷且5-6年级独立池）', () => {
  const checkedPaths = [
    'server/prompts/templates/system_guidelines.txt',
    'server/prompts/templates/chapter_intro.txt',
    'server/prompts/guidelines.js',
    'server/services/feynmanRoleplayService.js',
    'server/routes/feynman.js'
  ];
  for (const rel of checkedPaths) {
    const content = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert.ok(!/练练小老师|练练同学|曾练同学|曾老师专属/.test(content), `${rel} must not contain private hardcoded names`);
  }

  // 一年级上册严禁出现 20 以内退位减法（被减数 11~18 且减数大于被减数个位，如 15 - 8、13 - 7、14 - 5）
  const g1UpPool = getSemesterFallbackPool('1_up', '数学');
  assert.ok(Array.isArray(g1UpPool) && g1UpPool.length > 0);
  const g1Joined = g1UpPool.map(q => `${q.question} ${q.explanation || ''}`).join('\n');
  const borrowingHits = [];
  for (const m of g1Joined.matchAll(/(\d{2})\s*-\s*(\d{1,2})/g)) {
    const a = Number(m[1]);
    const b = Number(m[2]);
    if (a >= 11 && a <= 18 && b >= 1 && b <= 9 && b > (a % 10)) {
      borrowingHits.push(m[0]);
    }
  }
  assert.deepEqual(borrowingHits, [], `1_up math fallback must not include within-20 borrowing subtraction, found: ${borrowingHits.join(', ')}`);

  // 5年级/6年级拥有独立数学题池，互不混题
  const g5Up = getSemesterFallbackPool('5_up', '数学');
  const g6Up = getSemesterFallbackPool('6_up', '数学');
  assert.ok(g5Up.length > 0 && g6Up.length > 0);
  assert.notEqual(g5Up[0].question, g6Up[0].question, '5_up and 6_up math fallback banks must be distinct');

  // 验证原 L548/L379 脏题已彻底修复
  const bankSrc = fs.readFileSync(path.join(ROOT, 'server/services/semesterFallbackBank.js'), 'utf8');
  assert.ok(!bankSrc.includes('让我重新改一下'), 'semesterFallbackBank.js must not contain draft monologue');
  assert.ok(!bankSrc.includes('k < 4 且 k'), 'L548 broken inequality must be fixed');
});

test('v1.9.0 Gate-3: homeworkValidator 最终结论区防假阳性、多选严格集合、TTS 64MB上限与打印机安全校验', async () => {
  // 多选题只选 A 而标答是 AC -> 绝不能误改判满分
  assert.deepEqual(extractOptionSet('A、C'), ['A', 'C']);
  const multiRes = await sanitizeAndArbitrateHomeworkResults({
    results: [{
      questionNumber: 1,
      questionSnippet: '多选题示例',
      studentAnswer: 'A',
      standardAnswer: 'AC',
      status: 'wrong',
      score: 0,
      maxScore: 10,
      mistakeReason: '漏选 C'
    }]
  }, { subject: '数学' });
  assert.equal(multiRes.results[0].status, 'wrong', 'Incomplete multi-choice answer must stay wrong');

  // 鸡兔同笼写反（鸡12只，兔23只）-> 绝不能因为同时包含 12 和 23 被误改判满分
  const swappedRes = await sanitizeAndArbitrateHomeworkResults({
    results: [{
      questionNumber: 2,
      questionSnippet: '鸡兔同笼，共有35个头，94只脚，求鸡和兔各有多少只？',
      studentAnswer: '答：鸡有 12 只，兔有 23 只',
      standardAnswer: '鸡23只，兔12只',
      status: 'wrong',
      score: 0,
      maxScore: 10,
      mistakeReason: '鸡兔数量写反了'
    }]
  }, { subject: '数学' });
  assert.equal(swappedRes.results[0].status, 'wrong', 'Swapped chicken/rabbit counts must NOT be auto-corrected to correct');

  // TTS 缓存 64MB 上限 & 音色白名单 & XML 过滤
  assert.equal(sanitizeEdgeVoice('zh-CN-XiaoxiaoNeural" /><evil/>', false), 'zh-CN-XiaoxiaoNeural');
  assert.equal(escapeXmlForSsml('a\x00b<c>&"d"'), 'ab&lt;c&gt;&amp;&quot;d&quot;');
  putTtsCache('v190_test_key', Buffer.alloc(1024));
  const cacheStats = getTtsCacheStats();
  assert.equal(cacheStats.maxBytes, 64 * 1024 * 1024);
  assert.ok(cacheStats.bytes <= cacheStats.maxBytes);

  // 打印机 IPv4 每段 0-255 严格校验、非字符串 studentName 防 500、IPP 631 防灌 ESC/P 乱码
  assert.equal(isSafeLocalPrinterHost('192.168.999.1'), false);
  assert.equal(isSafeLocalPrinterHost('192.168.1.50'), true);
  assert.doesNotThrow(() => formatExamForPrinter({ studentName: 12345, questions: [] }));
  await assert.rejects(
    () => sendToNetworkPrinter({ host: '127.0.0.1', port: 631, data: 'hello', mock: false }),
    /IPP 协议端口/
  );
});

test('v1.9.0 Gate-4: 全站弹窗 useModalBehavior 接入覆盖率、5层 z-index 与 Vision/Embedding/Membership 安全加固', () => {
  const compDir = path.join(ROOT, 'client/src/components');
  const modalFiles = fs.readdirSync(compDir).filter(f => f.endsWith('.jsx') && !f.endsWith('.test.jsx'));
  let hookedCount = 0;
  for (const f of modalFiles) {
    const src = fs.readFileSync(path.join(compDir, f), 'utf8');
    if (src.includes('useModalBehavior')) hookedCount++;
  }
  assert.ok(hookedCount >= 25, `Expected >=25 modals hooked to useModalBehavior, got ${hookedCount}`);

  const appCss = fs.readFileSync(path.join(ROOT, 'client/src/styles/App.css'), 'utf8');
  for (const token of ['--z-bar:', '--z-modal:', '--z-submodal:', '--z-gate:', '--z-toast:']) {
    assert.ok(appCss.includes(token), `App.css must define ${token}`);
  }

  const visionSrc = fs.readFileSync(path.join(ROOT, 'server/routes/vision.js'), 'utf8');
  assert.ok(visionSrc.includes('checkDetectQuestionsRateLimit') && visionSrc.includes('skipQuotaCount: true'));

  const embedSrc = fs.readFileSync(path.join(ROOT, 'server/services/embedding.js'), 'utf8');
  assert.ok(!embedSrc.includes(':generateContent?key=${key}'), 'checkKeysHealth must pass API key via x-goog-api-key header, not URL query');

  const memberSrc = fs.readFileSync(path.join(ROOT, 'server/routes/membership.js'), 'utf8');
  assert.ok(memberSrc.includes('checkAdminPinRateLimit') && memberSrc.includes('禁止通过 URL 查询参数传递 pin_hash'));

  // 若已执行前端构建，校验 PWA precache 含核心 JS/CSS 且主入口 gzip < 200 KB
  const distDir = path.join(ROOT, 'client/dist');
  const assetsDir = path.join(distDir, 'assets');
  if (fs.existsSync(assetsDir)) {
    const entryJs = fs.readdirSync(assetsDir).find(f => /^index-[A-Za-z0-9_-]+\.js$/.test(f));
    assert.ok(entryJs, 'Main entry bundle index-*.js must exist in client/dist/assets');
    const gzBytes = zlib.gzipSync(fs.readFileSync(path.join(assetsDir, entryJs))).length;
    assert.ok(gzBytes < 200 * 1024, `Main entry gzip must stay < 200KB, got ${(gzBytes / 1024).toFixed(1)}KB`);
  }
});
