const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');

test('v1.8.4 Static Gate-1: 移动端顶栏必须采用双层全宽布局，严禁将学科选择器压缩至横滑裁切盲区', () => {
  const indexCss = fs.readFileSync(path.join(ROOT, 'client/src/index.css'), 'utf8');
  const appCss = fs.readFileSync(path.join(ROOT, 'client/src/styles/App.css'), 'utf8');
  const headerJsx = fs.readFileSync(path.join(ROOT, 'client/src/components/Header.jsx'), 'utf8');

  // 1. 提取移动端 @media (max-width: 768px), (pointer: coarse) 块
  const mobileMediaIdx = indexCss.indexOf('@media (max-width: 768px), (pointer: coarse)');
  assert.ok(mobileMediaIdx !== -1, 'index.css must contain mobile @media (max-width: 768px), (pointer: coarse)');
  const mobileBlock = indexCss.slice(mobileMediaIdx);

  // 顶栏允许折成双行，学情胶囊通过 order: 3 与 flex: 1 0 100% 独占第二行完整宽度
  assert.match(mobileBlock, /\.header\s*\{[^}]*flex-wrap:\s*wrap\s*!important;/s, 'Mobile .header must allow flex-wrap: wrap for 2-row ergonomic layout');
  assert.match(mobileBlock, /\.header-capsule\s*\{[^}]*order:\s*3\s*!important;/s, 'Mobile .header-capsule must occupy row 2 via order: 3');
  assert.match(mobileBlock, /\.header-capsule\s*\{[^}]*flex:\s*1\s+0\s+100%\s*!important;/s, 'Mobile .header-capsule must take full 100% width');
  assert.match(mobileBlock, /\.capsule-subject-item\s*\{[^}]*background:/s, 'Mobile subject selector must have distinct visual highlight pill');
  assert.match(mobileBlock, /\.capsule-select\s*\{[^}]*background-image:\s*url\("data:image\/svg\+xml/s, 'Mobile capsule select must render visible SVG dropdown chevron');

  // 2. 严禁 App.css 残留把 .header-capsule 变成隐藏横滑小孔或锁死 select max-width: 88px 的冲突补丁
  const media520Idx = appCss.indexOf('@media (max-width: 520px)');
  assert.ok(media520Idx !== -1, 'App.css should keep @media (max-width: 520px) for chat-nav-bar');
  const media520Block = appCss.slice(media520Idx, appCss.indexOf('@media (max-width: 600px)', media520Idx));
  assert.ok(!media520Block.includes('.header-capsule'), 'App.css @media (max-width: 520px) must NOT override .header-capsule into hidden horizontal scroll');
  assert.ok(!media520Block.includes('max-width: 88px'), 'App.css must NOT clamp header select max-width to 88px');

  // 3. Header.jsx 命名导出 getValidSubjectsForGrade 作为全站单一学科数据源，且档案 select 不再写死浅色内联颜色
  assert.ok(headerJsx.includes('export function getValidSubjectsForGrade'), 'Header.jsx must export getValidSubjectsForGrade');
  assert.ok(!/aria-label="选择学生档案"[\s\S]{0,160}color:\s*['"]#60a5fa['"]/.test(headerJsx), 'Profile select must style color via CSS for light/dark/eink parity');
});

test('v1.8.4 Static Gate-2: 首页看板深色模式零暗灰硬编码字、浅色工具箱抽屉零白底白字', () => {
  const welcomeJsx = fs.readFileSync(path.join(ROOT, 'client/src/components/WelcomeDashboard.jsx'), 'utf8');
  const appCss = fs.readFileSync(path.join(ROOT, 'client/src/styles/App.css'), 'utf8');

  // 1. WelcomeDashboard.jsx 必须集成一键快捷切科胶囊条，且禁止在深色卡片里写死 #475569 低对比度灰黑字
  assert.ok(welcomeJsx.includes('dashboard-subject-switcher'), 'WelcomeDashboard must render quick subject switcher pills');
  assert.ok(!welcomeJsx.includes("color: '#475569'"), 'WelcomeDashboard must NOT hardcode #475569 text on dark cards');
  assert.ok(!welcomeJsx.includes('color: "#475569"'), 'WelcomeDashboard must NOT hardcode #475569 text on dark cards');

  // 2. App.css 浅色模式下 .more-tools-drawer 内部卡片与标题必须显式覆盖为高对比度深色字
  assert.ok(appCss.includes('body.light-mode .tool-card-name'), 'App.css must override .tool-card-name for light-mode white drawer');
  assert.ok(appCss.includes('body.light-mode .tool-card-desc'), 'App.css must override .tool-card-desc for light-mode white drawer');
  assert.ok(appCss.includes('body.light-mode .more-tool-card'), 'App.css must override .more-tool-card for light-mode white drawer');
  assert.ok(appCss.includes('body.light-mode .mentor-briefing-reason'), 'App.css must style mentor-briefing-reason for light-mode');
  assert.ok(appCss.includes('body.light-mode .dashboard-subject-pill'), 'App.css must style dashboard-subject-pill for light-mode');
});

test('v1.8.4 Static Gate-3: 360px 窄屏下草稿纸浮动沙盘浮层强制带 maxWidth 与响应式 SVG viewBox 保护', () => {
  const scratchpadJsx = fs.readFileSync(path.join(ROOT, 'client/src/components/ScratchpadModal.jsx'), 'utf8');
  const width320Matches = scratchpadJsx.match(/width:\s*'320px'/g) || [];
  assert.ok(width320Matches.length >= 2, 'Expected dynamic sandbox overlay cards in ScratchpadModal');

  const lines = scratchpadJsx.split('\n');
  lines.forEach((line, idx) => {
    if (/width:\s*'320px'/.test(line)) {
      const ctx = lines.slice(Math.max(0, idx - 3), Math.min(lines.length, idx + 4)).join(' ');
      assert.ok(ctx.includes('maxWidth:'), `ScratchpadModal:${idx + 1} width: 320px overlay must define maxWidth for 360px phones`);
    }
  });

  assert.ok(!scratchpadJsx.includes('<svg width="290"'), 'ScratchpadModal sandbox SVGs must use responsive viewBox instead of fixed width="290"');
});
