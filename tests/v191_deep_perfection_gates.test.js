const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');

const ROOT = path.join(__dirname, '..');
const { createApp } = require('../server/app');
const { initDB, closeDB } = require('../server/db/init');
const {
  getSemesterFallbackPool,
  buildSemesterQuizFallback
} = require('../server/services/semesterFallbackBank');
const { heuristicEssayEvaluation } = require('../server/routes/essay');
const { diagnoseEnglishLocally } = require('../server/routes/englishRoleplay');

let server;
let baseUrl;
let sessionToken;
let profileId;

before(async () => {
  await initDB();
  const app = createApp();
  await new Promise((resolve) => {
    server = http.createServer(app).listen(0, '127.0.0.1', () => {
      baseUrl = `http://127.0.0.1:${server.address().port}`;
      resolve();
    });
  });

  const regRes = await fetch(`${baseUrl}/api/auth/session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: '铁门测试生', grade: '7_up', edition: '人教版' })
  });
  const regJson = await regRes.json();
  sessionToken = regJson.session_token;
  profileId = regJson.profile_id;
});

after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await closeDB();
});

test('v1.9.1 Gate-1: 错题本 tags 接收数组/对象数组/历史脏串全面归一化，彻底清零 #[object Object]', async () => {
  const cases = [
    { query: '测试题1：去括号变号', tags: ['审题不清', '计算错误'] },
    { query: '测试题2：符号易错', tags: [{ name: '符号错误' }, { tag: '移项漏变号' }] },
    { query: '测试题3：历史脏串清洗', tags: '[object Object], 粗心大意, [object Object]' }
  ];

  for (const c of cases) {
    const res = await fetch(`${baseUrl}/api/mistakes/mark`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-student-session-token': sessionToken
      },
      body: JSON.stringify({
        profile_id: profileId,
        grade: '7_up',
        subject: '数学',
        query: c.query,
        answer: '解：x = 3',
        tags: c.tags
      })
    });
    assert.equal(res.status, 200, `POST /api/mistakes/mark failed for ${c.query}`);
  }

  const listRes = await fetch(`${baseUrl}/api/mistakes?profile_id=${encodeURIComponent(profileId)}`, {
    headers: { 'x-student-session-token': sessionToken }
  });
  assert.equal(listRes.status, 200);
  const listJson = await listRes.json();
  const rows = Array.isArray(listJson) ? listJson : (Array.isArray(listJson.mistakes) ? listJson.mistakes : []);
  assert.ok(rows.length >= 3, 'Should store all 3 test mistakes');

  for (const r of rows) {
    const tStr = String(r.tags || '');
    assert.ok(!/\[object\s+Object\]/i.test(tStr), `Detected [object Object] in mistake tags: ${tStr}`);
  }
  const joinedTags = rows.map(r => r.tags).join(',');
  assert.ok(joinedTags.includes('审题不清'), 'Array tag should be preserved');
  assert.ok(joinedTags.includes('符号错误'), 'Object tag name should be extracted');
  assert.ok(joinedTags.includes('粗心大意'), 'Valid tag in dirty string should be preserved');
});

test('v1.9.1 Gate-2: 全学段24册全学科离线题库零假题零跨册超纲、别名打通与初中满百校准', () => {
  const allGrades = [];
  for (let g = 1; g <= 12; g++) {
    allGrades.push(`${g}_up`, `${g}_down`);
  }

  const getSubjectsForGrade = (gNum) => {
    if (gNum <= 2) return ['语文', '数学'];
    if (gNum <= 6) return ['语文', '数学', '英语', '科学', '道德与法治', '道法'];
    if (gNum === 7) return ['语文', '数学', '英语', '道德与法治', '道法', '历史', '地理', '生物', '生物学'];
    if (gNum === 8) return ['语文', '数学', '英语', '物理', '道德与法治', '道法', '历史', '地理', '生物', '生物学'];
    if (gNum === 9) return ['语文', '数学', '英语', '物理', '化学', '道德与法治', '道法', '历史'];
    return ['语文', '数学', '英语', '物理', '化学', '生物', '生物学', '思想政治', '政治', '道法', '历史', '地理'];
  };

  for (const grade of allGrades) {
    const gNum = parseInt(grade.split('_')[0], 10);
    const subjects = [...getSubjectsForGrade(gNum), '', '全部科目'];
    for (const subj of subjects) {
      const pool = getSemesterFallbackPool(grade, subj);
      assert.ok(Array.isArray(pool) && pool.length >= 3, `${grade} ${subj || '(空)'} pool must have >= 3 questions, got ${pool?.length}`);

      for (const q of pool) {
        assert.notEqual(String(q.answer || '').trim(), '核心概念', `Fake placeholder answer "核心概念" found in ${grade} ${subj}`);
        assert.ok(String(q.question || '').trim().length >= 8, `Question too short in ${grade} ${subj}`);
      }

      const quiz = buildSemesterQuizFallback(grade, subj, 3);
      assert.ok(Array.isArray(quiz) && quiz.length >= 3, `${grade} ${subj} quiz fallback must return >= 3 choices`);
      for (const q of quiz) {
        assert.ok(Array.isArray(q.options) && q.options.length >= 3, `${grade} ${subj} quiz item missing options`);
        assert.notEqual(String(q.answer || '').trim(), '核心概念');
      }
    }
  }

  // 专项课标防超纲与精准校准校验
  const g1UpChinese = getSemesterFallbackPool('1_up', '语文').map(q => q.question).join('\n');
  assert.ok(!/静夜思|草船借箭|将相和|田忌赛马/.test(g1UpChinese), '1_up Chinese must not contain 1_down/5th grade content');

  const g4UpMath = getSemesterFallbackPool('4_up', '数学').map(q => q.question).join('\n');
  assert.ok(!/中括号|\[.*\]|乘法结合律/.test(g4UpMath), '4_up Math must not contain 4_down brackets or associative law');

  const g7UpChinese = getSemesterFallbackPool('7_up', '语文').map(q => q.question).join('\n');
  assert.ok(!/骆驼祥子/.test(g7UpChinese), '7_up Chinese must not contain 7_down 骆驼祥子');

  const g10UpChinese = getSemesterFallbackPool('10_up', '语文').map(q => q.question).join('\n');
  assert.ok(!/廉颇蔺相如列传/.test(g10UpChinese), '10_up Chinese must not contain 廉颇蔺相如列传');

  const g3UpSci = getSemesterFallbackPool('3_up', '科学').map(q => q.question).join('\n');
  assert.ok(!/光合作用/.test(g3UpSci), '3_up Science must not contain photosynthesis');

  const g10UpGeo = getSemesterFallbackPool('10_up', '地理').map(q => q.question).join('\n');
  assert.ok(!/背斜|冷锋|长三角/.test(g10UpGeo), '10_up Geography must strictly stay in compulsory 1 physical geography');

  const g10UpPol = getSemesterFallbackPool('10_up', '思想政治').map(q => `${q.question} ${q.explanation || ''}`).join('\n');
  assert.ok(!/辩证法|唯物论|哲学/.test(g10UpPol), '10_up Politics must not leak Grade 11 philosophy');

  const g9Hist = [
    ...getSemesterFallbackPool('9_up', '历史'),
    ...getSemesterFallbackPool('9_down', '历史')
  ].map(q => q.question).join('\n');
  assert.ok(/文艺复兴|工业革命|十月革命|世界|新航路|独立宣言|第二次世界大战|冷战|罗斯福/.test(g9Hist), 'Grade 9 History must cover World History');

  // 初中英语 / 历史 / 道法模拟卷满分 100 分精准校准
  for (const grade of ['7_up', '7_down', '8_up', '8_down', '9_up', '9_down']) {
    for (const subj of ['英语', '历史', '道德与法治', '道法']) {
      const pool = getSemesterFallbackPool(grade, subj);
      const totalScore = pool.reduce((sum, q) => sum + Number(q.score || 0), 0);
      assert.equal(totalScore, 100, `${grade} ${subj} fallback paper total score must be 100, got ${totalScore}`);
      const maxSingle = Math.max(...pool.map(q => Number(q.score || 0)));
      assert.ok(maxSingle <= 50, `${grade} ${subj} single question score must not be absurdly large (got ${maxSingle})`);
    }
  }
});

test('v1.9.1 Gate-3: 高一/高二严守单册章节锁（仅高三开放全册高考押题）与静态红线守卫', () => {
  const testPaperSrc = fs.readFileSync(path.join(ROOT, 'server/routes/testPaper.js'), 'utf8');
  assert.ok(
    /const\s+isFullGaokaoScope\s*=\s*rawGrade\s*===\s*['"]12['"]/.test(testPaperSrc),
    'testPaper.js must restrict isFullGaokaoScope strictly to Grade 12'
  );
  assert.ok(
    !/isFullGaokaoScope\s*=\s*.*\['10',\s*'11',\s*'12'\]/.test(testPaperSrc),
    'testPaper.js must NOT lift chapter boundary lock for Grade 10/11'
  );

  // 静态核查：勋章弹窗去“上瘾”、草稿纸不写 localStorage 锁死手指、全端版本一致 1.9.1 / versionCode 46
  const badgeSrc = fs.readFileSync(path.join(ROOT, 'client/src/components/GamificationBadgeModal.jsx'), 'utf8');
  assert.ok(!badgeSrc.includes('上瘾'), 'GamificationBadgeModal must not contain inappropriate word 上瘾');

  const scratchSrc = fs.readFileSync(path.join(ROOT, 'client/src/components/ScratchpadModal.jsx'), 'utf8');
  assert.ok(!scratchSrc.includes("localStorage.setItem('scratchpad_palm_rejection'"), 'ScratchpadModal must never persist palmRejection to lock out finger touch');
  assert.ok(scratchSrc.includes('devicePixelRatio') && scratchSrc.includes('ResizeObserver'), 'ScratchpadModal must support HiDPI DPR and ResizeObserver');

  const geoSrc = fs.readFileSync(path.join(ROOT, 'client/src/components/DynamicGeometrySandbox.jsx'), 'utf8');
  assert.ok(geoSrc.includes('devicePixelRatio'), 'DynamicGeometrySandbox must render with HiDPI DPR');

  const rootPkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const gradle = fs.readFileSync(path.join(ROOT, 'client/android/app/build.gradle'), 'utf8');
  assert.equal(rootPkg.version, '1.9.5');
  assert.match(gradle, /versionCode\s+50/);
  assert.match(gradle, /versionName\s+"1\.9\.5"/);
});

test('v1.9.1 Gate-4: 四档作文自测真字数达标、英语小学去从句术语与文理科提示分流', async () => {
  const modalSrc = fs.readFileSync(path.join(ROOT, 'client/src/components/EssayUpgraderModal.jsx'), 'utf8');
  // 从新高考官方范例提取正文（要求 >= 780 字）并跑启发式评估
  const sampleMatch = modalSrc.match(/setTitle\('执实干之笔，答时代之问'\);\s*setContent\(`([\s\S]*?)`\)/);
  const sampleText = sampleMatch ? sampleMatch[1] : '';
  assert.ok(sampleText.length >= 780, `High-school built-in sample essay must be >= 780 chars, got ${sampleText.length}`);

  const hsEval = heuristicEssayEvaluation(
    '执实干之笔，答时代之问',
    sampleText,
    '12_up'
  );
  assert.equal(hsEval.max_score, 60);
  assert.ok(hsEval.total_score >= 48, `Built-in 800+ char Gaokao sample should score >= 48/60, got ${hsEval.total_score}`);

  // 小学1-2年级看图写话不能冒出中高考术语
  const g1Eval = heuristicEssayEvaluation(
    '快乐的星期天',
    '星期天早上，太阳公公笑眯眯地升起来了。我和妈妈一起去公园放风筝。草地绿油油的，小鸟在树上唱歌。风筝飞得真高呀，像一只快乐的小蝴蝶。今天我玩得真开心！',
    '1_up'
  );
  const g1Summary = JSON.stringify(g1Eval);
  assert.ok(!/高考|中考|分论点|议论文/.test(g1Summary), 'Grade 1 essay feedback must not contain high-school/middle-school terms');

  // 小学英语离线诊断绝不提“从句”
  const g3Eng = diagnoseEnglishLocally('I like red apples. I go to school.', 'My School', '3_up', []);
  assert.ok(!/从句/.test(JSON.stringify(g3Eng)), 'Grade 3 English feedback must not ask student to use clauses (从句)');

  // mentor/hint 语文文科 vs 数学理科精准分流
  const zhRes = await fetch(`${baseUrl}/api/mentor/hint`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-student-session-token': sessionToken
    },
    body: JSON.stringify({ subject: '语文', grade: '7_up', problemText: '赏析朱自清《春》中的比喻句表达效果' })
  });
  assert.equal(zhRes.status, 200);
  const zhJson = await zhRes.json();
  assert.ok(zhJson.hint && !/几何辅助线|受力分析|列方程/.test(zhJson.hint), `Chinese hint should not mention science steps: ${zhJson.hint}`);

  const mathRes = await fetch(`${baseUrl}/api/mentor/hint`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-student-session-token': sessionToken
    },
    body: JSON.stringify({ subject: '数学', grade: '8_up', problemText: '已知等腰三角形腰长求底边高' })
  });
  assert.equal(mathRes.status, 200);
  const mathJson = await mathRes.json();
  assert.ok(mathJson.hint && mathJson.hint.length > 10);
});
