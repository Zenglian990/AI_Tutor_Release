const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const http = require('node:http');

const ROOT = path.join(__dirname, '..');

test('v1.8.9 Gate-1: 根治 A4PrintModal 429 风暴、SettingsModal 测速崩溃、上传守卫前置与非法参数 400 防御', async () => {
  const a4Code = fs.readFileSync(path.join(ROOT, 'client/src/components/A4PrintModal.jsx'), 'utf8');
  assert.ok(a4Code.includes('EMPTY_QUESTIONS'), 'A4PrintModal 必须使用模块级常量 EMPTY_QUESTIONS 避免默认空数组引发死循环');
  assert.ok(a4Code.includes('AbortController'), 'A4PrintModal 必须使用 AbortController 取消过期错题拉取');

  const settingsCode = fs.readFileSync(path.join(ROOT, 'client/src/components/SettingsModal.jsx'), 'utf8');
  const adminCode = fs.readFileSync(path.join(ROOT, 'client/src/components/AdminConsoleModal.jsx'), 'utf8');
  assert.ok(!settingsCode.includes('DEFAULT_API_TOKEN'), 'SettingsModal 不得引用未导出的 DEFAULT_API_TOKEN');
  assert.ok(!adminCode.includes('DEFAULT_API_TOKEN'), 'AdminConsoleModal 不得引用未导出的 DEFAULT_API_TOKEN');
  assert.ok(settingsCode.includes('APP_VERSION'), 'SettingsModal 必须使用动态 APP_VERSION 单一事实源');

  // 确认上传守卫均位于 requireQuotaOrVip 之前（防超限/非法文件扣额度或漏过 413）
  const visionCode = fs.readFileSync(path.join(ROOT, 'server/routes/vision.js'), 'utf8');
  const hwCode = fs.readFileSync(path.join(ROOT, 'server/routes/homework.js'), 'utf8');
  const miscCode = fs.readFileSync(path.join(ROOT, 'server/routes/misc.js'), 'utf8');
  assert.match(visionCode, /router\.post\('\/chat-vision',\s*withUploadGuard\(.+\),\s*requireQuotaOrVip/);
  assert.match(hwCode, /router\.post\('\/homework\/batch-grade',\s*withUploadGuard\(.+\),\s*requireQuotaOrVip/);
  assert.match(miscCode, /router\.post\('\/transcribe',\s*withUploadGuard\(.+\),\s*requireQuotaOrVip/);

  // 章节测验配额门禁与缓存
  const chaptersCode = fs.readFileSync(path.join(ROOT, 'server/routes/chapters.js'), 'utf8');
  assert.match(chaptersCode, /router\.post\('\/chapters\/quiz',\s*requireQuotaOrVip/);
  assert.ok(chaptersCode.includes('CHAPTER_QUIZ_CACHE'), 'chapters/quiz 必须启用短时缓存防刷接口');
  assert.ok(!chaptersCode.includes('skipQuotaCount: true'), 'chapters/quiz 不得无条件 skipQuotaCount 绕过配额账单保护');

  // 实测 /api/chat 与 /api/tts 非字符串载荷返回 400（绝不 500 崩溃）
  const { createApp } = require('../server/app');
  const app = createApp();
  const server = await new Promise((resolve) => {
    const s = http.createServer(app).listen(0, '127.0.0.1', () => resolve(s));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  try {
    const chatRes = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: { bad: 123 } })
    });
    assert.equal(chatRes.status, 400, '/api/chat 收到非字符串 query 应返回 400');

    const ttsRes = await fetch(`${baseUrl}/api/tts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Origin': baseUrl },
      body: JSON.stringify({ text: ['not-a-string'] })
    });
    assert.equal(ttsRes.status, 400, '/api/tts 收到非字符串 text 应返回 400（且本地回环同源不被 CORS 403 拦截）');
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});

test('v1.8.9 Gate-2: 家庭 VIP 与每日免费 30 次额度单一事实源（二宝共享 VIP + 封堵 10 档案白嫖）', async () => {
  const { resolveEffectiveVipStatus, countTodayFreeUsage } = require('../server/middleware/quota');
  const futureIso = new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString();

  // 模拟数据库对象验证纯逻辑
  const mockDbVip = {
    async all(sql, params) {
      assert.ok(params.includes('stu_child_a') && params.includes('stu_child_b'));
      return [
        { profile_id: 'stu_child_a', tier: 'pro', expire_at: futureIso, activated_at: '2026-12-01T00:00:00Z' }
      ];
    }
  };
  const reqSecondChild = {
    auth: {
      activeProfileId: 'stu_child_b',
      allowedProfileIds: ['stu_child_a', 'stu_child_b']
    }
  };
  const vipStatus = await resolveEffectiveVipStatus(mockDbVip, reqSecondChild, 'stu_child_b');
  assert.equal(vipStatus.isVip, true, '大宝是 VIP 时，同家庭二宝必须共享有效 VIP');
  assert.equal(vipStatus.matchedProfileId, 'stu_child_a');
  assert.ok(vipStatus.days_remaining >= 14);

  // 免费多档案合计计数防白嫖
  let capturedSql = '';
  let capturedParams = [];
  const mockDbUsage = {
    async get(sql, params) {
      capturedSql = sql;
      capturedParams = params;
      return { cnt: 30 };
    }
  };
  const usage = await countTodayFreeUsage(mockDbUsage, reqSecondChild, 'stu_child_b');
  assert.match(capturedSql, /profile_id IN \(\?, \?\)/, '同会话家庭多档案必须合并计桶');
  assert.deepEqual(new Set(capturedParams), new Set(['stu_child_a', 'stu_child_b']));
  assert.equal(usage.todayUsed, 30);

  // 核验 membership.js 与 misc.js 均复用统一函数
  const memCode = fs.readFileSync(path.join(ROOT, 'server/routes/membership.js'), 'utf8');
  const miscCode = fs.readFileSync(path.join(ROOT, 'server/routes/misc.js'), 'utf8');
  assert.ok(memCode.includes('resolveEffectiveVipStatus'), 'membership/status 必须复用 resolveEffectiveVipStatus');
  assert.ok(miscCode.includes('resolveEffectiveVipStatus') && miscCode.includes('countTodayFreeUsage'), 'quota/status 必须复用单一事实源');
});

test('v1.8.9 Gate-3: 教学雷达与 RAG 去乱码、1-4 年级禁方程、费曼多学科词库与知识图谱 grade<=12 归一化', () => {
  const { isCleanReadableChunk } = require('../server/services/search');
  assert.equal(typeof isCleanReadableChunk, 'function');
  assert.equal(isCleanReadableChunk('!"#$%&\'()*+,-./0123456789:;<=>?@ !"#$%&\'()*+,-./0123456789'), false, '必须拦截 PDF 缺少 CMap 导出的符号乱码 chunk');
  assert.equal(isCleanReadableChunk('勾股定理：直角三角形两直角边的平方和等于斜边的平方，即 $a^2 + b^2 = c^2$。'), true, '必须放行正常中文与 LaTeX 教材 chunk');

  // 知识图谱 100% 合法年级（1..12），绝不再有 13..16 非法高年级编号
  const { KNOWLEDGE_GRAPH } = require('../server/services/knowledgeGraph');
  const invalidGradeNodes = [];
  for (const node of Object.values(KNOWLEDGE_GRAPH)) {
    const g = typeof node.grade === 'number'
      ? node.grade
      : parseInt(String(node.grade || '').split('_')[0], 10);
    if (!Number.isNaN(g) && g > 12) {
      invalidGradeNodes.push({ id: node.id, grade: node.grade });
    }
  }
  assert.equal(invalidGradeNodes.length, 0, `知识图谱不得存在 >12 年级节点，发现 ${invalidGradeNodes.length} 个`);

  // 费曼文科离线降级命中本学科词库且不串入数学移项/分糖果
  const { evaluateFeynmanExplanation } = require('../server/routes/feynman');
  const chineseEval = evaluateFeynmanExplanation({
    question: '分析这段话的修辞手法',
    explanation: '首先因为作者运用了比喻和拟人的修辞手法，所以生动表达了中心思想与思乡情感。',
    studentName: '小红',
    subject: '语文'
  });
  assert.ok(chineseEval.key_points_covered.includes('修辞手法') || chineseEval.key_points_covered.includes('中心思想'), '语文费曼必须命中语文核心术语');
  assert.ok(!/移项|分糖果|辅助线/.test(chineseEval.peer_reply + chineseEval.follow_up_question), '语文费曼严禁出现数学移项或分糖果话术');

  // 小学 1-4 年级离线苏格拉底鸡兔同笼严禁方程
  const offlineCode = fs.readFileSync(path.join(ROOT, 'client/src/utils/offlineSocraticEngine.js'), 'utf8');
  assert.ok(offlineCode.includes('假设法'), '1-4 年级鸡兔同笼必须使用假设法/抬脚法');
  assert.ok(offlineCode.includes('generic_math_primary'), '小学 1-4 年级离线兜底必须禁用列方程');

  // 作文 VIP 旗舰模型修复 + 真 SVG 五维雷达图
  const essayRouteCode = fs.readFileSync(path.join(ROOT, 'server/routes/essay.js'), 'utf8');
  assert.ok(!essayRouteCode.includes('resolveTieredModel({ headers:'), 'essay.js 必须传递完整 req 给 resolveTieredModel 防 VIP 被误降级');
  assert.ok(!essayRouteCode.includes('梧桐枝叶'), 'essay.js 离线兜底不得机械硬塞梧桐枝叶套话');
  const essayModalCode = fs.readFileSync(path.join(ROOT, 'client/src/components/EssayUpgraderModal.jsx'), 'utf8');
  assert.ok(essayModalCode.includes('function EssayRadarChart') && essayModalCode.includes('<polygon'), 'EssayUpgraderModal 必须渲染真 SVG 五维雷达图');
});

test('v1.8.9 Gate-4: 安全净化(DOMPurify)、弹窗层级栈、墨水屏去渐变、化学气泡几何、401 静默续签与死代码清理', () => {
  // 死代码已删除
  assert.equal(fs.existsSync(path.join(ROOT, 'client/src/components/ParentSharePosterModal.jsx')), false, '死代码 ParentSharePosterModal.jsx 必须已删除');

  // SafeMermaidChart 强制 DOMPurify 净化并接入 ExamRoomModal & MistakeNotebook
  const safeMmd = fs.readFileSync(path.join(ROOT, 'client/src/components/SafeMermaidChart.jsx'), 'utf8');
  const examCode = fs.readFileSync(path.join(ROOT, 'client/src/components/ExamRoomModal.jsx'), 'utf8');
  const mistakeCode = fs.readFileSync(path.join(ROOT, 'client/src/components/MistakeNotebook.jsx'), 'utf8');
  assert.ok(safeMmd.includes('DOMPurify.sanitize'), 'SafeMermaidChart 必须强制 DOMPurify 净化 SVG');
  assert.ok(examCode.includes('SafeMermaidChart') && !examCode.includes('dangerouslySetInnerHTML'), 'ExamRoomModal 不得裸用未净化 dangerouslySetInnerHTML');
  assert.ok(mistakeCode.includes('SafeMermaidChart') && !mistakeCode.includes('dangerouslySetInnerHTML'), 'MistakeNotebook 不得裸用未净化 dangerouslySetInnerHTML');

  // 层级栈与三态 CSS 修复
  const appCss = fs.readFileSync(path.join(ROOT, 'client/src/styles/App.css'), 'utf8');
  const compCss = fs.readFileSync(path.join(ROOT, 'client/src/styles/Components.css'), 'utf8');
  const scratchCode = fs.readFileSync(path.join(ROOT, 'client/src/components/ScratchpadModal.jsx'), 'utf8');
  assert.ok(!appCss.includes('z-index: 99999 !important'), 'App.css 不得用 z-index: 99999 !important 摧毁弹窗层级栈');
  assert.ok(appCss.includes('background-image: none !important'), '墨水屏按钮必须清除渐变 background-image 防黑字糊底');
  assert.ok(compCss.includes('--bg-tertiary: #f1f5f9'), 'light-mode 必须定义 --bg-tertiary 消除公式宝典灰块');
  assert.match(scratchCode, /zIndex:\s*1500/, 'ScratchpadModal zIndex(1500) 必须高于 ExamRoomModal(1300)');

  // 化学制氧气泡全部在集气瓶内 [460..530]
  const chemCode = fs.readFileSync(path.join(ROOT, 'client/src/components/ChemistryLabModal.jsx'), 'utf8');
  assert.ok(!chemCode.includes('cx="430"') && !chemCode.includes('cx="438"'), '化学制氧气泡不得漂浮在集气瓶外部');

  // 护眼钟外部 store 零整树重渲染 & authFetch 401 静默重建会话
  const storeCode = fs.readFileSync(path.join(ROOT, 'client/src/store/useStore.jsx'), 'utf8');
  const appCode = fs.readFileSync(path.join(ROOT, 'client/src/App.jsx'), 'utf8');
  assert.ok(storeCode.includes('refreshStudentSessionOnce') && storeCode.includes('_retried401'), 'authFetch 必须支持 401 静默重建会话并透明单次重试');
  assert.ok(appCode.includes('eyeCareTimerStore'), 'App.jsx 必须使用外部 eyeCareTimerStore 消除每秒整树重渲染');
});

test('v1.8.9 Gate-5: 主包极限瘦身门禁（index-*.js gzip < 200KB 且 heic2any/pinyin 独立分包）与 PWA 无强制 skipWaiting 冲突', () => {
  const assetsDir = path.join(ROOT, 'client/dist/assets');
  if (!fs.existsSync(assetsDir)) return; // 仅在 dist 存在时检查（build 后强制生效）

  const files = fs.readdirSync(assetsDir);
  const mainEntry = files.find(f => /^index-[^.]+\.js$/.test(f));
  assert.ok(mainEntry, '必须存在前端构建主入口 index-*.js');
  const rawBuf = fs.readFileSync(path.join(assetsDir, mainEntry));
  const gzBytes = zlib.gzipSync(rawBuf).length;
  assert.ok(gzBytes < 200 * 1024, `首屏主包 ${mainEntry} gzip 体积 (${(gzBytes / 1024).toFixed(1)}KB) 必须 < 200KB`);

  assert.ok(files.some(f => f.includes('heic2any')), 'heic2any 必须拆分为独立按需懒加载 chunk');
  assert.ok(files.some(f => f.includes('pinyin')), 'pinyin-pro 必须拆分为独立按需懒加载 chunk');

  const swPath = path.join(ROOT, 'client/dist/sw.js');
  if (fs.existsSync(swPath)) {
    const swCode = fs.readFileSync(swPath, 'utf8');
    assert.ok(!swCode.includes('clientsClaim()'), 'PWA prompt 模式 sw.js 不得包含无条件 clientsClaim() 避免热更新撕裂');
  }
});
