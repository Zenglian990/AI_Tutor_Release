const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');

test('v1.8.5 Static Gate-1: 移动端顶栏必须双层全宽展示且首行永久保留 Logo 右侧「曾练私教」产品名，严禁隐藏品牌名或裁切学科框', () => {
  const indexCss = fs.readFileSync(path.join(ROOT, 'client/src/index.css'), 'utf8');
  const appCss = fs.readFileSync(path.join(ROOT, 'client/src/styles/App.css'), 'utf8');
  const headerJsx = fs.readFileSync(path.join(ROOT, 'client/src/components/Header.jsx'), 'utf8');
  const i18nJs = fs.readFileSync(path.join(ROOT, 'client/src/utils/i18n.js'), 'utf8');

  // 0. 产品名必须为「曾练私教」，且全站 CSS 严禁将 .header-brand 设为 display: none
  assert.match(i18nJs, /'app\.title':\s*'曾练私教'/, 'i18n app.title must be 曾练私教');
  assert.ok(!/\.header-brand\s*\{\s*display:\s*none/s.test(indexCss), 'index.css must NEVER hide .header-brand on mobile');
  assert.ok(!/\.header-brand\s*\{\s*display:\s*none/s.test(appCss), 'App.css must NEVER hide .header-brand on mobile');

  // 1. 提取移动端 @media (max-width: 768px), (max-width: 900px) and (pointer: coarse) 块
  const mobileMediaIdx = indexCss.indexOf('@media (max-width: 768px), (max-width: 900px) and (pointer: coarse)');
  assert.ok(mobileMediaIdx !== -1, 'index.css must contain mobile @media (max-width: 768px), (max-width: 900px) and (pointer: coarse)');
  const mobileBlock = indexCss.slice(mobileMediaIdx);

  // 顶栏允许折成双行，首行显示 .header-brand，次行学情胶囊通过 order: 3 与 flex: 1 0 100% 独占完整宽度
  assert.match(mobileBlock, /\.header\s*\{[^}]*flex-wrap:\s*wrap\s*!important;/s, 'Mobile .header must allow flex-wrap: wrap for 2-row ergonomic layout');
  assert.match(mobileBlock, /\.header-brand\s*\{[^}]*display:\s*flex\s*!important;/s, 'Mobile .header-brand must explicitly stay visible');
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

  // 3. 档案 select 不再写死浅色内联颜色
  assert.ok(!/aria-label="选择学生档案"[\s\S]{0,160}color:\s*['"]#60a5fa['"]/.test(headerJsx), 'Profile select must style color via CSS for light/dark/eink parity');
});

test('v1.8.5 Static Gate-2: 学科选择入口唯一收口至顶栏（首页看板严禁重复堆叠切换科目胶囊条），且明暗双态零低对比度', () => {
  const welcomeJsx = fs.readFileSync(path.join(ROOT, 'client/src/components/WelcomeDashboard.jsx'), 'utf8');
  const appCss = fs.readFileSync(path.join(ROOT, 'client/src/styles/App.css'), 'utf8');

  // 1. 严禁在 WelcomeDashboard 重复渲染切换科目胶囊堆，保持首屏清爽零冗余
  assert.ok(!welcomeJsx.includes('dashboard-subject-switcher'), 'WelcomeDashboard must NOT duplicate subject switcher pills below header');
  assert.ok(!welcomeJsx.includes('切换科目：'), 'WelcomeDashboard must NOT render redundant 切换科目 strip');
  assert.ok(!welcomeJsx.includes("color: '#475569'"), 'WelcomeDashboard must NOT hardcode #475569 text on dark cards');
  assert.ok(!welcomeJsx.includes('color: "#475569"'), 'WelcomeDashboard must NOT hardcode #475569 text on dark cards');

  // 2. App.css 浅色模式下 .more-tools-drawer 内部卡片与标题必须显式覆盖为高对比度深色字
  assert.ok(appCss.includes('body.light-mode .tool-card-name'), 'App.css must override .tool-card-name for light-mode white drawer');
  assert.ok(appCss.includes('body.light-mode .tool-card-desc'), 'App.css must override .tool-card-desc for light-mode white drawer');
  assert.ok(appCss.includes('body.light-mode .more-tool-card'), 'App.css must override .more-tool-card for light-mode white drawer');
  assert.ok(appCss.includes('body.light-mode .mentor-briefing-reason'), 'App.css must style mentor-briefing-reason for light-mode');
});

test('v1.8.5 Static Gate-3: 360px 窄屏下草稿纸浮动沙盘浮层强制带 maxWidth 与响应式 SVG viewBox 保护', () => {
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
