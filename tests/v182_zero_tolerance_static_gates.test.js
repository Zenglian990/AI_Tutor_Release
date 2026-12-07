const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { formatStudentSalutation } = require('../server/utils/studentName');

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

  // 对开启了浅色白底的 3 个主题自适应弹窗，逐行检查严禁裸内联白字（排除有实心彩色/渐变背景的按钮或徽章）
  const whiteModals = ['SettingsModal.jsx', 'FormulaHandbookModal.jsx', 'StatsDashboard.jsx'];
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
          const effectivePerAttempt = Math.min(timeoutMs, 40000);
          const worstTotalMs = retries * effectivePerAttempt;
          if (retries > 4 || timeoutMs > 45000 || worstTotalMs > 85000) {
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
