const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');

function walk(dir, exts) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', 'dist', '.git', 'android', 'ios', 'coverage'].includes(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full, exts));
    else if (exts.some(e => entry.name.endsWith(e))) out.push(full);
  }
  return out;
}

test('v1.9.3 Gate-1: client/src 全部业务源码零裸 localStorage/sessionStorage.setItem 守卫', () => {
  const files = walk(path.join(ROOT, 'client/src'), ['.js', '.jsx'])
    .filter(f => !f.includes('.test.') && !f.endsWith(`${path.sep}safeStorage.js`));
  const offenders = [];
  for (const f of files) {
    const content = fs.readFileSync(f, 'utf8');
    if (/\b(?:localStorage|sessionStorage)\.setItem\s*\(/.test(content)) {
      offenders.push(path.relative(ROOT, f));
    }
  }
  assert.deepEqual(
    offenders,
    [],
    `Found raw localStorage/sessionStorage.setItem calls bypassing safeStorage:\n${offenders.join('\n')}`
  );
});

test('v1.9.3 Gate-2: 全断点顶栏防裁切、封杀顶栏空值「全部年级」与三态省墨 A4 打印静态铁门', () => {
  const indexCss = fs.readFileSync(path.join(ROOT, 'client/src/index.css'), 'utf8');
  const headerJsx = fs.readFileSync(path.join(ROOT, 'client/src/components/Header.jsx'), 'utf8');
  const storeJsx = fs.readFileSync(path.join(ROOT, 'client/src/store/useStore.jsx'), 'utf8');
  const printCss = fs.readFileSync(path.join(ROOT, 'client/src/styles/Print.css'), 'utf8');
  const appCss = fs.readFileSync(path.join(ROOT, 'client/src/styles/App.css'), 'utf8');

  assert.ok(
    indexCss.includes('@media (min-width: 769px) and (max-width: 1120px)'),
    'index.css must include 769px-1120px tablet/split-screen header anti-clipping media query'
  );
  assert.ok(
    indexCss.includes('@media (min-width: 769px) and (max-width: 980px)'),
    'index.css must compact pill labels between 769px and 980px'
  );
  assert.ok(
    headerJsx.includes("GRADES.filter(g => g.value !== '')"),
    'Header grade selector must filter out empty value "" (全部年级) so students cannot wipe profile grade'
  );
  assert.ok(
    /handleGradeChange\s*=\s*useCallback\(\(val\)\s*=>\s*\{\s*if\s*\(!val/.test(storeJsx),
    'useStore handleGradeChange must guard against empty grade value'
  );
  assert.ok(printCss.includes('@page'), 'Print.css must declare A4 @page layout');
  assert.ok(printCss.includes('body.eink-mode'), 'Print.css must reset e-ink mode overrides when printing');
  assert.ok(printCss.includes('.modal-overlay') && printCss.includes('.knowledge-test-modal'), 'Print.css must cover WeeklyReport and KnowledgeTest modals');
  assert.ok(appCss.includes('body.light-mode .onboarding-modal-card'), 'App.css must style OnboardingGuide for light mode');
});

test('v1.9.3 Gate-3: 返回栈防丢稿(草稿纸/作文/整页批改)、Capacitor 原生历史去竞态与单消息防崩边界', () => {
  const modalHook = fs.readFileSync(path.join(ROOT, 'client/src/hooks/useModalBehavior.js'), 'utf8');
  const voiceOverlay = fs.readFileSync(path.join(ROOT, 'client/src/components/VoiceDialogueOverlay.jsx'), 'utf8');
  const onboarding = fs.readFileSync(path.join(ROOT, 'client/src/components/OnboardingGuide.jsx'), 'utf8');
  const scratchpad = fs.readFileSync(path.join(ROOT, 'client/src/components/ScratchpadModal.jsx'), 'utf8');
  const essay = fs.readFileSync(path.join(ROOT, 'client/src/components/EssayUpgraderModal.jsx'), 'utf8');
  const homework = fs.readFileSync(path.join(ROOT, 'client/src/components/HomeworkBatchModal.jsx'), 'utf8');
  const chatMsg = fs.readFileSync(path.join(ROOT, 'client/src/components/ChatMessage.jsx'), 'utf8');
  const errBoundary = fs.readFileSync(path.join(ROOT, 'client/src/components/ErrorBoundary.jsx'), 'utf8');

  assert.ok(modalHook.includes('isNativeCap'), 'useModalBehavior must skip redundant Web history.pushState in native Capacitor');
  assert.ok(voiceOverlay.includes('useModalBehavior('), 'VoiceDialogueOverlay must attach useModalBehavior');
  assert.ok(onboarding.includes('useModalBehavior('), 'OnboardingGuide must attach useModalBehavior');
  assert.ok(scratchpad.includes('beforeClose:'), 'ScratchpadModal must protect strokes via beforeClose');
  assert.ok(essay.includes('beforeClose:'), 'EssayUpgraderModal must protect unsaved essay via beforeClose');
  assert.ok(homework.includes('beforeClose:'), 'HomeworkBatchModal must protect in-flight batch grading via beforeClose');
  assert.ok(errBoundary.includes('export class MessageContentBoundary'), 'ErrorBoundary.jsx must export MessageContentBoundary');
  assert.ok(chatMsg.includes('<MessageContentBoundary'), 'ChatMessage must isolate single-message render failures');
});

test('v1.9.3 Gate-4: SQLite 错题高频复合索引与变式/组卷档案严格隔离', () => {
  const dbInit = fs.readFileSync(path.join(ROOT, 'server/db/init.js'), 'utf8');
  const miscRoute = fs.readFileSync(path.join(ROOT, 'server/routes/misc.js'), 'utf8');
  const testPaperRoute = fs.readFileSync(path.join(ROOT, 'server/routes/testPaper.js'), 'utf8');

  assert.ok(dbInit.includes('idx_mistakes_profile_review'), 'init.js must create idx_mistakes_profile_review index');
  assert.ok(dbInit.includes('idx_mistakes_profile_ts'), 'init.js must create idx_mistakes_profile_ts index');

  const genVarSlice = miscRoute.slice(miscRoute.indexOf("router.post('/generate-variation'"), miscRoute.indexOf("router.post('/grade-variation'"));
  const gradeVarSlice = miscRoute.slice(miscRoute.indexOf("router.post('/grade-variation'"), miscRoute.indexOf("router.post('/grade-variation'") + 600);
  assert.ok(genVarSlice.includes('resolveAuthorizedProfileId'), '/generate-variation must authorize profile_id');
  assert.ok(gradeVarSlice.includes('resolveAuthorizedProfileId'), '/grade-variation must authorize profile_id');
  assert.ok(
    testPaperRoute.includes("resolveAuthorizedProfileId(req, req.body?.profile_id || req.query?.profile_id)"),
    'testPaper generate usage accounting must attribute to authorized profile_id'
  );
});

test('v1.9.3 Gate-5: 全仓版本号 1.9.3 (Android versionCode 48) 一致性守卫', () => {
  const rootPkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const clientPkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'client/package.json'), 'utf8'));
  const gradle = fs.readFileSync(path.join(ROOT, 'client/android/app/build.gradle'), 'utf8');
  const brand = fs.readFileSync(path.join(ROOT, 'client/src/config/brand.js'), 'utf8');
  const dockerfile = fs.readFileSync(path.join(ROOT, 'Dockerfile'), 'utf8');

  assert.equal(rootPkg.version, '1.9.5');
  assert.equal(clientPkg.version, '1.9.5');
  assert.match(gradle, /versionCode\s+50/);
  assert.match(gradle, /versionName\s+"1\.9\.5"/);
  assert.ok(brand.includes("APP_VERSION = '1.9.5'"));
  assert.ok(dockerfile.includes('v1.9.5'));
});
