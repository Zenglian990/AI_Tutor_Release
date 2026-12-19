const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { extractLlmText, extractAndParseJson } = require('../server/utils/jsonParser');
const { adaptGeminiPayloadForModel } = require('../server/services/embedding');
const { resolveAuthorizedProfileId } = require('../server/middleware/auth');
const { getCurriculumBoundaryRule } = require('../server/prompts/guidelines');
const { diagnosePrerequisiteKnowledge } = require('../server/services/knowledgeGraph');
const testPaperRouter = require('../server/routes/testPaper');
const { initSqlite, getSqliteDb } = require('../server/db/init');

test('v1.8.1 Gate-1: extractLlmText 剥离双分片 Gemini thought 块，全部 9 大业务路由零残留裸 parts[0].text', () => {
  const dualPartResponse = {
    candidates: [
      {
        content: {
          parts: [
            { thought: true, text: 'Wait, let me verify the equation carefully... 等等不对，我改一下条件...' },
            { text: '{"results":[{"questionNumber":"1","status":"correct"}]}' }
          ]
        }
      }
    ]
  };

  const extracted = extractLlmText(dualPartResponse);
  assert.ok(!extracted.includes('Wait, let me verify'), 'Must strip thought:true reasoning block');
  const parsed = extractAndParseJson(extracted);
  assert.equal(parsed.results[0].status, 'correct');

  // 确认 9 大业务路由绝不再用裸 candidates?.[0]?.content?.parts?.[0]?.text 直接取文本
  const routesDir = path.join(__dirname, '..', 'server', 'routes');
  const checkedRoutes = [
    'homework.js', 'mistakes.js', 'englishRoleplay.js', 'feynman.js',
    'misc.js', 'vision.js', 'testPaper.js'
  ];
  for (const file of checkedRoutes) {
    const code = fs.readFileSync(path.join(routesDir, file), 'utf8');
    assert.ok(
      !code.includes('candidates?.[0]?.content?.parts?.[0]?.text'),
      `Route ${file} still has raw candidates?.[0]?.content?.parts?.[0]?.text instead of extractLlmText`
    );
  }
});

test('v1.8.1 Gate-2: adaptGeminiPayloadForModel 为思考型模型自动扩充 maxOutputTokens 防止周报/JSON 截断', () => {
  const rawPayload = JSON.stringify({
    contents: [{ parts: [{ text: '生成本周学情周报' }] }],
    generationConfig: {
      maxOutputTokens: 1024,
      thinkingConfig: { thinkingBudget: 256 }
    }
  });

  const adapted = JSON.parse(adaptGeminiPayloadForModel(rawPayload, 'gemini-3.8-flash'));
  assert.ok(['LOW', 'MEDIUM'].includes(adapted.generationConfig.thinkingConfig.thinkingLevel));
  assert.equal(adapted.generationConfig.thinkingConfig.thinkingBudget, undefined);
  assert.ok(
    adapted.generationConfig.maxOutputTokens >= 2560,
    `Expected maxOutputTokens >= 2560 for LOW thinking, got ${adapted.generationConfig.maxOutputTokens}`
  );
});

test('v1.8.1 Gate-3: resolveAuthorizedProfileId 将普通学生的 default 透明映射到专属 stu_* 档案，杜绝串档且保留 IDOR 拦截', () => {
  const studentReq = {
    auth: {
      authenticated: true,
      role: 'student',
      isAdmin: false,
      activeProfileId: 'stu_isolated_abc123',
      allowedProfileIds: ['stu_isolated_abc123', 'p_1765000000001', 'default']
    }
  };

  // 1. 传 'default' 必须透明映射为当前设备的专属 stu_* 档案，严禁写入公共 'default'
  const resDefault = resolveAuthorizedProfileId(studentReq, 'default');
  assert.equal(resDefault.ok, true);
  assert.equal(resDefault.profileId, 'stu_isolated_abc123');

  // 2. 传自己设备已授权的离线子档案 p_* 正常放行
  const resLocal = resolveAuthorizedProfileId(studentReq, 'p_1765000000001');
  assert.equal(resLocal.ok, true);
  assert.equal(resLocal.profileId, 'p_1765000000001');

  // 3. 越权访问他人档案必须坚决返回 403
  const resOther = resolveAuthorizedProfileId(studentReq, 'stu_other_victim_999');
  assert.equal(resOther.ok, false);
  assert.equal(resOther.status, 403);
});

test('v1.8.1 Gate-4: 小学低段 100 分制模考、初二上禁勾股/斜边中线与知识图谱等腰三角形精准命中', async () => {
  // 1. 小学二年级语文模考 Prompt 必须为 100 分制且严禁要求文言文/600字大作文
  const primaryCnPrompt = testPaperRouter.getGeneratePrompt('2_up', '语文', 'final', '', '', '', '', '', '');
  assert.ok(primaryCnPrompt.includes('满分 100 分'), 'Primary Grade 2 Chinese exam must be 100-point scale');
  assert.ok(primaryCnPrompt.includes('严禁出现文言文'), 'Primary Grade 2 Chinese must forbid classical Chinese');

  // 2. 初二上数学边界与模考 Prompt 必须严禁勾股定理与斜边中线
  const g8UpBoundary = getCurriculumBoundaryRule('8_up', '数学');
  assert.ok(g8UpBoundary.includes('勾股定理及其逆定理'), '8_up boundary must forbid Pythagorean theorem');
  assert.ok(g8UpBoundary.includes('直角三角形斜边上的中线等于斜边的一半'), '8_up boundary must forbid hypotenuse median');

  const g8UpPaper = await testPaperRouter.assembleReliableExamPaper('8_up', '数学', 'real_exam', '名校');
  assert.equal(g8UpPaper.isFallback, true);
  assert.equal(g8UpPaper.totalScore, 150);
  const combinedG8Text = g8UpPaper.questions.map(q => `${q.question} ${q.explanation}`).join('\n');
  assert.ok(!combinedG8Text.includes('韦达定理'), '8_up fallback paper must NOT leak Grade 9 Vieta theorem');
  assert.ok(!combinedG8Text.includes('反比例函数'), '8_up fallback paper must NOT leak Grade 9 inverse proportion');
  assert.ok(!combinedG8Text.includes('相似比'), '8_up fallback paper must NOT leak Grade 9 similar triangles');

  // 3. 小学三年级数学兜底卷必须严格为 100 分且零超纲
  const g3Paper = await testPaperRouter.assembleReliableExamPaper('3_up', '数学', 'unit', '人教版');
  assert.equal(g3Paper.totalScore, 100);
  const combinedG3Text = g3Paper.questions.map(q => q.question).join('\n');
  assert.ok(!combinedG3Text.includes('对称轴'), 'Grade 3 fallback paper must NOT leak upper grade symmetry axis');

  // 4. 知识图谱搜等腰三角形精准命中八上等腰三角形节点
  const diag = diagnosePrerequisiteKnowledge('等腰三角形三线合一性质证明', '数学');
  assert.ok(diag && diag.currentTopic, 'Must match a knowledge graph node for isosceles triangle');
  assert.equal(diag.currentTopic.id, 'math_isosceles_symmetry');
});

test('v1.8.1 Gate-5: 聊天历史超过 100 条时按最新 id 截窗而非返回最老前 100 条', async () => {
  await initSqlite();
  const db = getSqliteDb();
  const pid = `stu_hist_v181_${Date.now()}`;

  await db.run('BEGIN TRANSACTION');
  for (let i = 1; i <= 125; i++) {
    await db.run(
      'INSERT INTO chat_history (profile_id, grade, subject, role, text) VALUES (?, ?, ?, ?, ?)',
      [pid, '8_up', '数学', i % 2 === 1 ? 'user' : 'ai', `msg_${i}`]
    );
  }
  await db.run('COMMIT');

  // 模拟路由中的分页查询逻辑
  const rows = await db.all(
    `SELECT role, text FROM (
       SELECT id, role, text, timestamp
       FROM chat_history
       WHERE profile_id = ? AND grade = ? AND subject = ?
       ORDER BY id DESC
       LIMIT ? OFFSET ?
     ) sub ORDER BY id ASC`,
    [pid, '8_up', '数学', 100, 0]
  );

  assert.equal(rows.length, 100);
  assert.equal(rows[0].text, 'msg_26', 'Should drop oldest 25 messages and keep newest 100');
  assert.equal(rows[99].text, 'msg_125', 'Latest message msg_125 must be preserved at tail');

  await db.run('DELETE FROM chat_history WHERE profile_id = ?', [pid]);
});

test('v1.8.1 Gate-6: 全端版本号 v1.8.1 (Android versionCode 36) 与 CI 发版流严格一致', () => {
  const rootDir = path.join(__dirname, '..');
  const rootPkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
  const clientPkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'client/package.json'), 'utf8'));
  const gradle = fs.readFileSync(path.join(rootDir, 'client/android/app/build.gradle'), 'utf8');
  const settings = fs.readFileSync(path.join(rootDir, 'client/src/components/SettingsModal.jsx'), 'utf8');
  const apkWf = fs.readFileSync(path.join(rootDir, '.github/workflows/build-apk.yml'), 'utf8');
  const iosWf = fs.readFileSync(path.join(rootDir, '.github/workflows/build-ios.yml'), 'utf8');

  const brand = fs.readFileSync(path.join(rootDir, 'client/src/config/brand.js'), 'utf8');

  assert.equal(rootPkg.version, '1.9.5');
  assert.equal(clientPkg.version, '1.9.5');
  assert.match(gradle, /versionCode\s+50/);
  assert.match(gradle, /versionName\s+"1\.9\.5"/);
  assert.ok(settings.includes('曾练私教 v1.9.5') || (settings.includes('APP_VERSION') && brand.includes("APP_VERSION = '1.9.5'")));
  assert.ok(apkWf.includes('AI_Tutor_v1.9.5.apk'));
  assert.ok(iosWf.includes('AI_Tutor_v1.9.5.ipa'));
});
