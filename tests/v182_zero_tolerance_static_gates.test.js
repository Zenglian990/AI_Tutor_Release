const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const zlib = require('node:zlib');
const sqlite3 = require('sqlite3');
const { formatStudentSalutation } = require('../server/utils/studentName');
const {
  buildCanonicalGradeSql,
  isCleanInScopeCanonicalQuestion
} = require('../server/services/canonicalQuestions');

const ROOT = path.join(__dirname, '..');

function walk(dir, exts) {
  let out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', 'dist', '.git', 'android', 'ios', 'coverage'].includes(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full, exts));
    else if (exts.some(e => entry.name.endsWith(e))) out.push(full);
  }
  return out;
}

test('v1.8.2 Static Gate-1: 全库零裸拼接“${...}同学 / 老师”（彻底封杀“同学同学”与“同学老师”叠词回归）', () => {
  assert.equal(formatStudentSalutation('同学', '同学'), '同学');
  assert.equal(formatStudentSalutation('', '同学'), '同学');
  assert.equal(formatStudentSalutation('小明', '同学'), '小明同学');
  assert.equal(formatStudentSalutation('小明同学', '同学'), '小明同学');
  assert.equal(formatStudentSalutation('同学', '老师'), '小老师');
  assert.equal(formatStudentSalutation('同学', '小老师'), '小老师');
  assert.equal(formatStudentSalutation('小明', '老师'), '小明老师');

  const files = [
    ...walk(path.join(ROOT, 'server'), ['.js']),
    ...walk(path.join(ROOT, 'client/src'), ['.js', '.jsx']).filter(f => !f.includes('.test.'))
  ];

  const violations = [];
  for (const f of files) {
    if (path.basename(f) === 'studentName.js') continue;
    const lines = fs.readFileSync(f, 'utf8').split('\n');
    lines.forEach((line, idx) => {
      // 允许三元保护写法（同一行已显式判断 endsWith('同学') 或 === '同学'）
      if (/\$\{[^}]+\}\s*(?:同学|小?老师)/.test(line)) {
        if (!/endsWith\(['"]同学['"]\)|===\s*['"]同学['"]/.test(line)) {
          violations.push(`${path.relative(ROOT, f)}:${idx + 1}: ${line.trim()}`);
        }
      }
    });
  }

  assert.deepEqual(
    violations,
    [],
    `Found unprotected salutation concatenations that cause "同学同学" / "同学老师":\n${violations.join('\n')}`
  );
});

test('v1.8.2 Static Gate-2: 浅色白底弹窗（App.css #ffffff !important）内部严禁残留无彩底保护的裸内联白字/浅灰字', () => {
  const appCss = fs.readFileSync(path.join(ROOT, 'client/src/styles/App.css'), 'utf8');

  // 严禁再将深色沉浸式太空舱工作台强刷成纯白外壳导致内部内联白字大面积隐形
  for (const forbiddenForcedWhite of [
    'body.light-mode .trace-modal-card',
    'body.light-mode .knowledge-test-modal',
    'body.light-mode .roadmap-modal-card',
    'body.light-mode .streak-modal-card',
    'body.light-mode .essay-modal-card',
    'body.light-mode .admin-modal-card'
  ]) {
    assert.ok(
      !appCss.includes(forbiddenForcedWhite),
      `App.css must NOT force-white dark immersive workspace selector: ${forbiddenForcedWhite}`
    );
  }

  // 对开启了浅色白底的 4 个主题自适应弹窗（含 v1.9.5 纳入的天天口算卡），逐行检查严禁裸内联白字（排除有实心彩色/渐变背景的按钮或徽章）
  const whiteModals = ['SettingsModal.jsx', 'FormulaHandbookModal.jsx', 'StatsDashboard.jsx', 'DailyMentalMathModal.jsx'];
  const violations = [];
  for (const fname of whiteModals) {
    const lines = fs.readFileSync(path.join(ROOT, 'client/src/components', fname), 'utf8').split('\n');
    lines.forEach((l, i) => {
      if (/color:\s*['"](?:#fff(?:fff)?|#f8fafc|#f1f5f9|#e2e8f0|#cbd5e1|white)['"]/i.test(l)) {
        // 检查上下 5 行是否有实心彩色按钮背景（gradient / accent / 蓝绿红紫实心色）
        const ctx = lines.slice(Math.max(0, i - 6), Math.min(lines.length, i + 4)).join(' ');
        const hasSolidColoredBg = /linear-gradient|opt\.accent|#(2563eb|3b82f6|1d4ed8|0284c7|0ea5e9|10b981|059669|ef4444|dc2626|7c3aed|8b5cf6|6366f1|4f46e5|d97706|f59e0b)/i.test(ctx);
        if (!hasSolidColoredBg) {
          violations.push(`${fname}:${i + 1}: ${l.trim()}`);
        }
      }
    });
  }

  assert.deepEqual(
    violations,
    [],
    `Found bare inline pale text inside light-mode white modals:\n${violations.join('\n')}`
  );
});

test('v1.8.2 Static Gate-3: 后端路由全部 fetchWithKeyRotation 总耗时预算严格受控（杜绝前后端超时倒挂 90s ERR_ABORTED）', () => {
  const routeFiles = walk(path.join(ROOT, 'server/routes'), ['.js']);
  const violations = [];

  for (const f of routeFiles) {
    const lines = fs.readFileSync(f, 'utf8').split('\n');
    lines.forEach((l, i) => {
      if (l.includes('fetchWithKeyRotation(')) {
        const block = lines.slice(i, Math.min(lines.length, i + 22)).join(' ');
        const m = block.match(/fetchWithKeyRotation\([\s\S]*?\}\s*,\s*(\d+)\s*,\s*(\d+)/) ||
                  block.match(/fetchWithKeyRotation\([^,]+,\s*[a-zA-Z0-9_]+\s*,\s*(\d+)\s*,\s*(\d+)/);
        if (m) {
          const retries = parseInt(m[1], 10);
          const timeoutMs = parseInt(m[2], 10);
          const hasLongGen = /allowLongGeneration\s*:\s*true/.test(block);
          const budgetMatch = block.match(/totalBudgetMs\s*:\s*(\d+)/);
          const explicitBudget = budgetMatch ? parseInt(budgetMatch[1], 10) : 0;
          const maxCap = hasLongGen ? 68000 : 40000;
          const effectivePerAttempt = Math.min(timeoutMs, maxCap);
          const worstTotalMs = explicitBudget > 0 ? explicitBudget : (retries * effectivePerAttempt);
          const maxAllowedTimeout = hasLongGen ? 68000 : 45000;
          if (retries > 4 || timeoutMs > maxAllowedTimeout || worstTotalMs > 85000) {
            violations.push(`${path.basename(f)}:${i + 1} retries=${retries}, timeoutMs=${timeoutMs}, worstTotalMs=${worstTotalMs}`);
          }
        }
      }
    });
  }

  assert.deepEqual(
    violations,
    [],
    `Backend LLM route timeout budget exceeds safe frontend Abort threshold:\n${violations.join('\n')}`
  );

  // 检查 KnowledgeTest.jsx 绝不再有“请重试。请重试”叠词与低于 95s 的组卷超时
  const ktCode = fs.readFileSync(path.join(ROOT, 'client/src/components/KnowledgeTest.jsx'), 'utf8');
  assert.ok(!/请重试[^'"]*\$\{msg\}[^'"]*请重试|\$\{msg\}。请重试/.test(ktCode), 'KnowledgeTest must not duplicate 请重试');
  assert.ok(ktCode.includes('105000'), 'KnowledgeTest frontend generate timeout must be >= 105000ms');
});

test('v1.8.2 Static Gate-4: Toast 自动去重前置 Emoji、考场选项剥离重复字母前缀且无孤儿 sessionStorage 键', () => {
  const appCode = fs.readFileSync(path.join(ROOT, 'client/src/App.jsx'), 'utf8');
  assert.ok(
    appCode.includes('String(toast.message || \'\')'),
    'App.jsx Toast renderer must check leading emoji to prevent "✅ ✅" duplication'
  );

  const examCode = fs.readFileSync(path.join(ROOT, 'client/src/components/ExamRoomModal.jsx'), 'utf8');
  assert.ok(
    examCode.includes('.replace(/^\\s*[A-Da-d]\\s*[.、．:：)\\）]\\s*/, \'\')'),
    'ExamRoomModal must strip leading "A. " option prefix next to circular letter badge'
  );

  const gateCode = fs.readFileSync(path.join(ROOT, 'client/src/components/ParentalGate.jsx'), 'utf8');
  assert.ok(
    !gateCode.includes('ai_tutor_parent_session'),
    'ParentalGate must NOT read non-existent orphan key ai_tutor_parent_session'
  );
});

test('v1.8.3 Static Gate-5: 真实 39,114 种子题库上下册严格隔离且 100% 拦截错标勾股定理/平行四边形及无图“如图”残题', async () => {
  const g8Up = buildCanonicalGradeSql('8_up');
  assert.ok(g8Up.sql.startsWith('grade = ?'), 'g8Up SQL must enforce exact grade = 8_up');
  assert.deepEqual(g8Up.params, ['8_up']);

  const g8Down = buildCanonicalGradeSql('8_down');
  assert.equal(g8Down.sql, '(grade = ? OR grade = ?)');
  assert.deepEqual(g8Down.params, ['8_down', '8_up']);

  // 显式回归：拦截外部题库标为 8_up 但实际属于八下/九年级的超纲题与无图“如图”残题
  assert.equal(
    isCleanInScopeCanonicalQuestion(
      { question: '在直角三角形ABC中，∠C=90°，AC=6，BC=8，则斜边AB的长是（ ）。', chapter: '勾股定理', analysis: '由勾股定理得10' },
      '8_up',
      '数学'
    ),
    false
  );
  assert.equal(
    isCleanInScopeCanonicalQuestion(
      { question: '如图，在▱ABCD中，∠BAD=60°，AB=4，求对角线长。', chapter: '四边形(特殊平行四边形)', analysis: '' },
      '8_up',
      '数学'
    ),
    false
  );
  assert.equal(
    isCleanInScopeCanonicalQuestion(
      { question: '测试新题：圆的半径为 2 cm，其面积是（ ）cm²。', chapter: '', analysis: '' },
      '6_up',
      '数学'
    ),
    false
  );
  // 拦截爬虫两题粘连 8 选项脏数据与八下“数据的分析（方差/众数/中位数）”串入八上
  assert.equal(
    isCleanInScopeCanonicalQuestion(
      {
        question: '一组数据 2, 4, 6, 8 的统计量分析正确的是（ ）',
        options: 'A. 2 B. 4 C. 6 D. 平均数是 -1 10 .一组数据 3、5、8、3、4 的众数与中位数分别是 ( ) A. 3,3 B. 3,4 C. 4,4 D. 8,5',
        chapter: '三角形',
        analysis: ''
      },
      '8_up',
      '数学'
    ),
    false
  );
  assert.equal(
    isCleanInScopeCanonicalQuestion(
      { question: '一组数据 3, 5, 7, 5, 10 的方差与中位数分别是（ ）', chapter: '数据的分析', analysis: '' },
      '8_up',
      '数学'
    ),
    false
  );

  // 对仓库真实 data/canonical_questions.db.gz 执行端到端 SQL + 过滤器实测验证
  const gzPath = path.join(ROOT, 'data/canonical_questions.db.gz');
  assert.ok(fs.existsSync(gzPath), 'canonical_questions.db.gz must exist');
  const tmpDbPath = path.join(os.tmpdir(), `gate5_cq_${process.pid}_${Date.now()}.db`);
  fs.writeFileSync(tmpDbPath, zlib.gunzipSync(fs.readFileSync(gzPath)));

  try {
    const rows = await new Promise((resolve, reject) => {
      const db = new sqlite3.Database(tmpDbPath);
      db.all(
        `SELECT * FROM canonical_questions WHERE subject = ? AND ${g8Up.sql} ORDER BY id ASC LIMIT 800`,
        ['数学', ...g8Up.params],
        (err, res) => {
          db.close(() => (err ? reject(err) : resolve(res)));
        }
      );
    });

    const clean8Up = rows.filter(r => isCleanInScopeCanonicalQuestion(r, '8_up', '数学'));
    assert.ok(clean8Up.length > 0, 'Should retain clean authentic 8_up questions from 39,114 seed DB');
    for (const q of clean8Up) {
      assert.equal(q.grade, '8_up');
      const allText = `${q.question} ${q.chapter || ''} ${q.analysis || ''}`;
      assert.ok(
        !/勾股|平行四边形|▱|一次函数|二次根式|(?<!平)方差|标准差|中位数|众数|实数根|一元二次|相似|锐角三角函数/.test(allText),
        `Leaked out-of-syllabus question into 8_up: id=${q.id} ${q.chapter} ${q.question}`
      );
      assert.match(
        String(q.chapter || ''),
        /三角形|全等|轴对称|等腰|等边|垂直平分|角平分|多边形|整式|幂|因式分解|平方差|完全平方|分式/,
        `Chapter must strictly belong to PEP Grade 8 Up syllabus: ${q.chapter}`
      );
      if (/如图|下图|图中/.test(q.question)) {
        assert.ok(q.question.includes('```mermaid'), `Leaked missing-figure question: id=${q.id}`);
      }
    }
  } finally {
    try { fs.unlinkSync(tmpDbPath); } catch (_) {}
  }
});

test('v1.8.3 Static Gate-6: 全站所有挂载 remarkMath 的 ReactMarkdown 组件 100% 强制经过 preprocessLatex 归一化', () => {
  const jsxFiles = walk(path.join(ROOT, 'client/src'), ['.jsx', '.js']).filter(f => !f.includes('.test.'));
  const missingPreprocess = [];
  for (const f of jsxFiles) {
    const code = fs.readFileSync(f, 'utf8');
    if (code.includes('<ReactMarkdown') && code.includes('remarkMath')) {
      if (!code.includes('preprocessLatex(')) {
        missingPreprocess.push(path.relative(ROOT, f));
      }
    }
  }
  assert.deepEqual(
    missingPreprocess,
    [],
    `Found ReactMarkdown+remarkMath components bypassing preprocessLatex:\n${missingPreprocess.join('\n')}`
  );
});
