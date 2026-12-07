const test = require('node:test');
const assert = require('node:assert/strict');
const { initSqlite, getSqliteDb, closeDB } = require('../server/db/init');
const {
  seedCanonicalQuestionsIfEmpty,
  isCleanInScopeCanonicalQuestion
} = require('../server/services/canonicalQuestions');
const { searchCanonicalQuestions } = require('../server/services/search');
const testPaperRouter = require('../server/routes/testPaper');
const { getCurriculumBoundaryRule } = require('../server/prompts/guidelines');

const ALL_24_SEMESTERS = [];
for (let g = 1; g <= 12; g++) {
  ALL_24_SEMESTERS.push(`${g}_up`, `${g}_down`);
}

test('24-Semester Gate-1: 挂载真实 39,114 种子题库，遍历 1_up 至 12_down 全部 24 个学期分册数学试卷 100% 零超纲、零粘连、总分精确', async () => {
  await initSqlite();
  const db = getSqliteDb();
  assert.ok(db, 'SQLite DB must be initialized');
  await seedCanonicalQuestionsIfEmpty(db);

  for (const sem of ALL_24_SEMESTERS) {
    const gradeNum = parseInt(sem.split('_')[0], 10);
    const expectedScore = gradeNum <= 6 ? 100 : 150;
    const paper = await testPaperRouter.assembleReliableExamPaper(sem, '数学', 'real_exam', '全国名校统考');

    assert.ok(paper && Array.isArray(paper.questions) && paper.questions.length >= 12, `${sem} paper should have >=12 questions`);
    assert.equal(paper.totalScore, expectedScore, `${sem} math totalScore must be ${expectedScore}, got ${paper.totalScore}`);

    for (const q of paper.questions) {
      if (q.type === 'choice' || q.type === 'multi_choice') {
        assert.ok(
          Array.isArray(q.options) && q.options.length >= 3 && q.options.length <= 4,
          `${sem} Q${q.id} options count invalid: ${q.options?.length}`
        );
      }
      // 反向使用 24 分册严苛净化器逐题审计（包括题干、选项与解析）
      const rowLike = {
        question: q.question,
        options: Array.isArray(q.options) ? q.options.join(' ') : '',
        analysis: `${q.answer || ''} ${q.explanation || ''}`,
        chapter: '本册核心考点' // 静态母题已按分册编排，测试文本超纲词
      };
      // 对 7_up / 8_up 提供合法章节标签以聚焦检测内容超纲词
      if (sem === '7_up') rowLike.chapter = '有理数与整式一元一次方程几何图形';
      if (sem === '8_up') rowLike.chapter = '三角形全等轴对称整式因式分解分式';

      const ok = isCleanInScopeCanonicalQuestion(rowLike, sem, '数学');
      assert.equal(
        ok,
        true,
        `[${sem} 数学超纲泄露!] Q${q.id}: ${q.question} | Ans/Exp: ${q.answer} ${q.explanation}`
      );
    }
  }
});

test('24-Semester Gate-2: 实时 AI 组卷 Prompt 在高一/高二 (10_up-11_up) 与小学低段 (1_up-3_up) 绝无跨级超前命题指令', () => {
  // 高一上册数学 Prompt 绝不可命令出第19题导数、第18题圆锥曲线或第16题空间向量
  const g10UpMath = testPaperRouter.getGeneratePrompt('10_up', '数学', 'real_exam', '', '', '', '', '', '');
  assert.ok(!g10UpMath.includes('第19题导数极值点'), '10_up math prompt must NOT command derivative final question');
  assert.ok(!g10UpMath.includes('第18题解析几何圆锥曲线综合'), '10_up math prompt must NOT command conic section question');
  assert.ok(g10UpMath.includes('绝对严禁超前考查尚未学习的导数'), '10_up math prompt must explicitly forbid derivative');

  // 高一上册理化生 Prompt 绝不可命令出电磁感应双导轨、有机合成推断、基因工程与PCR
  const g10UpPhys = testPaperRouter.getGeneratePrompt('10_up', '物理', 'real_exam', '', '', '', '', '', '');
  assert.ok(!g10UpPhys.includes('第 15 题电磁感应双导轨'), '10_up physics prompt must NOT command electromagnetic induction');

  const g10UpChem = testPaperRouter.getGeneratePrompt('10_up', '化学', 'real_exam', '', '', '', '', '', '');
  assert.ok(!g10UpChem.includes('有机化学合成推断'), '10_up chemistry prompt must NOT command organic synthesis');

  const g10UpBio = testPaperRouter.getGeneratePrompt('10_up', '生物', 'real_exam', '', '', '', '', '', '');
  assert.ok(!g10UpBio.includes('第 15 题...基因工程与PCR') && g10UpBio.includes('高一上严禁出减数分裂'), '10_up biology prompt must forbid meiosis & PCR');

  // 一年级上册数学 Prompt 必须明确严禁乘除法
  const g1UpMath = testPaperRouter.getGeneratePrompt('1_up', '数学', 'real_exam', '', '', '', '', '', '');
  assert.ok(g1UpMath.includes('绝对严禁出现乘法(×)、除法(÷)'), '1_up math prompt must forbid multiplication and division');

  // 全部 24 个分册 × 9 大学科调用 getCurriculumBoundaryRule 均返回非空进度红线
  for (const sem of ALL_24_SEMESTERS) {
    for (const subj of ['语文', '数学', '英语', '物理', '化学', '生物', '历史', '地理', '道德与法治']) {
      const rule = getCurriculumBoundaryRule(sem, subj);
      assert.ok(rule && rule.includes('红线'), `Missing boundary rule for ${sem} ${subj}`);
    }
  }
});

test('24-Semester Gate-3: 非数学全学科分册离线保底卷（小低语英 / 七上生史地 / 八上下物理 / 高一理化生）100% 零跨册超纲', async () => {
  const checks = [
    { grade: '1_up', subject: '语文', forbidden: /文言|议论文|600字|800字/ },
    { grade: '1_up', subject: '英语', forbidden: /had been|虚拟语气|定语从句|80 词/ },
    { grade: '7_up', subject: '生物', forbidden: /小肠|左心室|减数分裂|孟德尔|AaBb/ },
    { grade: '7_up', subject: '历史', forbidden: /鸦片战争|辛亥革命|工业革命|十一届三中/ },
    { grade: '7_up', subject: '地理', forbidden: /秦岭—淮河|我国地势|三级阶梯|长三角|背斜/ },
    { grade: '8_up', subject: '物理', forbidden: /串联电路|欧姆定律|滑动变阻器|浮力|阿基米德|机械效率|洛伦兹/ },
    { grade: '8_down', subject: '物理', forbidden: /串联电路|欧姆定律|滑动变阻器|电功率|洛伦兹/ },
    { grade: '9_up', subject: '化学', forbidden: /盐桥|原电池|化学平衡|mol/ },
    { grade: '10_up', subject: '物理', forbidden: /匀强磁场|洛伦兹|qvB|电磁感应/ },
    { grade: '10_up', subject: '化学', forbidden: /盐桥|双液|化学平衡|\\Delta H/ },
    { grade: '10_up', subject: '生物', forbidden: /减数分裂|同源染色体|孟德尔|自由组合|AaBb|测交/ }
  ];

  for (const c of checks) {
    const p = await testPaperRouter.assembleReliableExamPaper(c.grade, c.subject, 'real_exam');
    const fullTxt = p.questions.map(q => `${q.question} ${(q.options || []).join(' ')} ${q.answer} ${q.explanation}`).join(' ');
    assert.ok(
      !c.forbidden.test(fullTxt),
      `[${c.grade} ${c.subject}] leaked out-of-syllabus content matching ${c.forbidden}:\n${fullTxt}`
    );
  }
});

test('24-Semester Gate-4: 日常对话 RAG (searchCanonicalQuestions) 严防跨册串题与新高考已废止旧题（程序框图/三视图）', async () => {
  const r3Up = await searchCanonicalQuestions('长方形的周长是多少', '3_up', '数学', 5);
  for (const item of r3Up) {
    assert.ok(!/面积|平方厘米|平方米|方程/.test(item.text), `3_up RAG leaked area/equation: ${item.text}`);
  }

  const r8Up = await searchCanonicalQuestions('三角形的角度计算', '8_up', '数学', 5);
  for (const item of r8Up) {
    assert.ok(!/勾股|相似|锐角三角函数|平行四边形|平面向量|数列/.test(item.text), `8_up RAG leaked out-of-syllabus: ${item.text}`);
  }

  const r10Up = await searchCanonicalQuestions('函数的定义域与单调性', '10_up', '数学', 5);
  for (const item of r10Up) {
    assert.ok(!/导数|求导|程序框图|三视图|几何概型|椭圆|数列/.test(item.text), `10_up RAG leaked derivative/obsolete: ${item.text}`);
  }
  await closeDB();
});
