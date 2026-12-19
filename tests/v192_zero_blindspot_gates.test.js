const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');

const ROOT = path.join(__dirname, '..');
const { createApp } = require('../server/app');
const { initDB, closeDB } = require('../server/db/init');
const { areAlgebraicallyEquivalent, evaluateExpressionAt } = require('../server/utils/mathCAS');
const { computeCampaignRoadmap } = require('../server/services/campaignRoadmap');
const testPaperRouter = require('../server/routes/testPaper');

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

test('v1.9.2 Gate-1: 后端 MathCAS 全角符号/大写变量/赋值与一般方程等价验证精确无误', () => {
  // 1. 全角数字、算符、括号、上标²与大写变量求值
  assert.equal(evaluateExpressionAt('２Ｘ＋４', { x: 3 }), 10);
  assert.equal(evaluateExpressionAt('（Ｘ－１）²', { x: 4 }), 9);

  // 2. 赋值答案与对称赋值比对（x = 2 与 2 = x 与 2 互认）
  assert.equal(areAlgebraicallyEquivalent('x = 2', '2 = x'), true);
  assert.equal(areAlgebraicallyEquivalent('Ｘ＝３', '3'), true);
  assert.equal(areAlgebraicallyEquivalent('x = 2', 'x = 5'), false);

  // 3. 一般方程等价变形（同解方程返回 true，不等价返回 false）
  assert.equal(areAlgebraicallyEquivalent('2x + 4 = 10', '2x = 6'), true);
  assert.equal(areAlgebraicallyEquivalent('2x + 4 = 10', 'x = 3'), true);
  assert.equal(areAlgebraicallyEquivalent('２ｘ＋４＝１０', '2X = 6'), true);
  assert.equal(areAlgebraicallyEquivalent('2x + 4 = 10', '2x = 8'), false);
});

test('v1.9.2 Gate-2: 小学 3-6 年级 8 册《科学》同步目录前后端双源全非空一致且 API 可查', async () => {
  const serverChapters = JSON.parse(fs.readFileSync(path.join(ROOT, 'server/prompts/chapters.json'), 'utf8'));
  const clientChapters = JSON.parse(fs.readFileSync(path.join(ROOT, 'client/src/data/chapters.json'), 'utf8'));
  const scienceSemesters = ['3_up', '3_down', '4_up', '4_down', '5_up', '5_down', '6_up', '6_down'];

  for (const sem of scienceSemesters) {
    const sList = serverChapters?.[sem]?.['科学'];
    const cList = clientChapters?.[sem]?.['科学'];
    assert.ok(Array.isArray(sList) && sList.length >= 3, `server chapters.json missing 科学 for ${sem}`);
    assert.ok(Array.isArray(cList) && cList.length >= 3, `client chapters.json missing 科学 for ${sem}`);
    assert.equal(sList.length, cList.length, `server/client 科学 chapter count mismatch for ${sem}`);
  }

  // 真实 HTTP 核验四年级上册科学目录
  const res = await fetch(`${baseUrl}/api/chapters?grade=4_up&subject=${encodeURIComponent('科学')}`);
  assert.equal(res.status, 200);
  const data = await res.json();
  const list = Array.isArray(data) ? data : (data.chapters || []);
  assert.ok(list.length >= 3, `GET /api/chapters?grade=4_up&subject=科学 should return >= 3 units, got ${list.length}`);
});

test('v1.9.2 Gate-3: 高中 思想政治/生物学 学科别名贯通 /api/chapters 与 computeCampaignRoadmap', async () => {
  for (const subj of ['思想政治', '生物学']) {
    const res = await fetch(`${baseUrl}/api/chapters?grade=10_up&subject=${encodeURIComponent(subj)}`);
    assert.equal(res.status, 200);
    const data = await res.json();
    const list = Array.isArray(data) ? data : (data.chapters || []);
    assert.ok(list.length >= 2, `GET /api/chapters?grade=10_up&subject=${subj} must return real units`);

    const roadmap = await computeCampaignRoadmap('default', '10_up', subj);
    assert.equal(roadmap.maxScore, 100, `High-school elective ${subj} maxScore must be 100`);
    assert.equal(roadmap.subject, subj);
  }
});

test('v1.9.2 Gate-4: 离线/题库组卷多次动态洗牌且单选 ABCD 答案映射零错位、总分精确', async () => {
  const baseline = await testPaperRouter.assembleReliableExamPaper('7_up', '数学', 'real_exam');
  assert.equal(baseline.totalScore, 150, 'Grade 7 math exam must total 150');
  assert.ok(Array.isArray(baseline.questions) && baseline.questions.length >= 10);

  // 记录基准每道单选题“题干 -> 正确选项纯文本”映射，校验多次洗牌后正确选项语义 100% 不偏移
  const extractOptionBody = (opt) => String(opt || '').replace(/^\s*[A-Da-d]\s*[.、．:：)）]\s*/, '').trim();
  const LETTERS = ['A', 'B', 'C', 'D'];
  const getCorrectText = (q) => {
    const idx = LETTERS.indexOf(String(q.answer || '').trim().toUpperCase());
    if (idx < 0 || !Array.isArray(q.options) || !q.options[idx]) return null;
    return extractOptionBody(q.options[idx]);
  };

  const baselineMap = new Map();
  for (const q of baseline.questions) {
    if (q.type === 'choice' && Array.isArray(q.options) && q.options.length === 4) {
      const correctTxt = getCorrectText(q);
      assert.ok(correctTxt, `Baseline choice question must have valid A-D answer: ${q.question}`);
      baselineMap.set(q.question, correctTxt);
    }
  }

  // 连续生成 10 份卷，验证发生真实洗牌（题干序列或选项序列出现变化）且正确选项文本零偏移
  const signatures = new Set();
  const answerLetters = new Set();
  for (let i = 0; i < 10; i++) {
    const paper = await testPaperRouter.assembleReliableExamPaper('7_up', '数学', 'real_exam');
    assert.equal(paper.totalScore, 150);
    const sig = paper.questions
      .filter(q => q.type === 'choice')
      .map(q => `${q.question.slice(0, 14)}:${q.answer}`)
      .join('|');
    signatures.add(sig);

    for (const q of paper.questions) {
      if (q.type === 'choice' && Array.isArray(q.options) && q.options.length === 4) {
        const ans = String(q.answer || '').trim().toUpperCase();
        assert.ok(LETTERS.includes(ans), `Choice answer must be A-D, got ${ans}`);
        answerLetters.add(ans);
        if (baselineMap.has(q.question)) {
          assert.equal(
            getCorrectText(q),
            baselineMap.get(q.question),
            `Shuffled option answer drifted for question: ${q.question}`
          );
        }
      }
    }
  }

  assert.ok(signatures.size >= 2, 'Repeated exam generation must shuffle questions/options dynamically');
  assert.ok(answerLetters.size >= 2, 'Shuffled single-choice answers must not collapse onto a single letter');
});

test('v1.9.2 Gate-5: 全仓版本 1.9.2 (versionCode 47) 一致性与零盲区静态红线守卫', () => {
  const rootPkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const clientPkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'client/package.json'), 'utf8'));
  const gradle = fs.readFileSync(path.join(ROOT, 'client/android/app/build.gradle'), 'utf8');
  const brand = fs.readFileSync(path.join(ROOT, 'client/src/config/brand.js'), 'utf8');

  assert.equal(rootPkg.version, '1.9.5');
  assert.equal(clientPkg.version, '1.9.5');
  assert.match(gradle, /versionCode\s+50/);
  assert.match(gradle, /versionName\s+"1\.9\.5"/);
  assert.ok(brand.includes("APP_VERSION = '1.9.5'"));

  // 安全存储接入与护眼层级、墨水屏 SVG 覆写、变式 FSRS 真回写静态守卫
  const storeSrc = fs.readFileSync(path.join(ROOT, 'client/src/store/useStore.jsx'), 'utf8');
  const settingsSrc = fs.readFileSync(path.join(ROOT, 'client/src/components/SettingsModal.jsx'), 'utf8');
  const eyeCareSrc = fs.readFileSync(path.join(ROOT, 'client/src/components/EyeCareTimerModal.jsx'), 'utf8');
  const variantSrc = fs.readFileSync(path.join(ROOT, 'client/src/components/VariantPracticeModal.jsx'), 'utf8');
  const appCss = fs.readFileSync(path.join(ROOT, 'client/src/styles/App.css'), 'utf8');

  assert.ok(storeSrc.includes('safeLocalStorageSet'), 'useStore.jsx must use safeLocalStorageSet');
  assert.ok(storeSrc.includes("addEventListener('storage'"), 'useStore.jsx must listen to cross-tab storage sync');
  assert.ok(!/localStorage\.setItem\s*\(/.test(storeSrc), 'useStore.jsx must not call raw localStorage.setItem');
  assert.ok(!/localStorage\.setItem\s*\(/.test(settingsSrc), 'SettingsModal.jsx must not call raw localStorage.setItem');
  assert.ok(eyeCareSrc.includes('var(--z-gate, 4000)'), 'EyeCareTimerModal must use --z-gate layer');
  assert.ok(variantSrc.includes('/api/mistakes/review-feedback'), 'VariantPracticeModal must sync FSRS review-feedback');
  assert.ok(variantSrc.includes('remarkGfm'), 'VariantPracticeModal must enable remarkGfm for markdown tables');
  assert.ok(appCss.includes('body.eink-mode .lab-svg-stage'), 'App.css must override lab SVG contrast in e-ink mode');
});
