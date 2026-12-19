const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const config = require('../server/config');
const {
  adaptGeminiPayloadForModel,
  requiresThinkingLevelConfig,
  isOpenAiVisionModel,
  convertGeminiToDeepSeekPayload
} = require('../server/services/embedding');
const { resolveTieredModel, FEATURE_BYOK_ALLOWLIST } = require('../server/middleware/quota');

test('v1.8.0 Gate-1: 默认配置全面跃迁至 Gemini 3.8 Flash / 3.5 Flash-Lite / Gemini 4 Hydrogen 与 DeepSeek V4.1-Flash', () => {
  assert.equal(config.CHAT_MODEL, process.env.CHAT_MODEL || 'gemini-3.8-flash');
  assert.equal(config.CHAT_LITE_MODEL, process.env.CHAT_LITE_MODEL || 'gemini-3.5-flash-lite');
  assert.equal(config.PREMIUM_GEMINI_MODEL, process.env.PREMIUM_GEMINI_MODEL || 'gemini-4-hydrogen');
  assert.equal(config.DEEPSEEK_CHAT_MODEL, process.env.DEEPSEEK_CHAT_MODEL || 'deepseek-flash');
});

test('v1.8.0 Gate-2: adaptGeminiPayloadForModel 彻底消除 Gemini 3.5+/3.8/4.x 数字 thinkingBudget 400 错误', () => {
  assert.equal(requiresThinkingLevelConfig('gemini-3.8-flash'), true);
  assert.equal(requiresThinkingLevelConfig('gemini-3.5-flash-lite'), true);
  assert.equal(requiresThinkingLevelConfig('gemini-4-hydrogen'), true);
  assert.equal(requiresThinkingLevelConfig('gemini-4-carbon'), true);
  assert.equal(requiresThinkingLevelConfig('gemini-2.5-flash'), false);

  // 1) gemini-3.8-flash: thinkingBudget 0 -> LOW (绝不可为 MINIMAL 且绝不可残留 thinkingBudget)
  const flashZero = JSON.parse(adaptGeminiPayloadForModel({
    contents: [{ parts: [{ text: 'hello' }] }],
    generationConfig: { maxOutputTokens: 512, thinkingConfig: { thinkingBudget: 0 } }
  }, 'gemini-3.8-flash'));
  assert.deepEqual(flashZero.generationConfig.thinkingConfig, { thinkingLevel: 'LOW' });
  assert.equal('thinkingBudget' in flashZero.generationConfig.thinkingConfig, false);

  // 2) gemini-3.8-flash: 若误传 MINIMAL 自动提升为 LOW
  const flashMinimal = JSON.parse(adaptGeminiPayloadForModel({
    contents: [{ parts: [{ text: 'hello' }] }],
    generationConfig: { thinkingConfig: { thinkingLevel: 'MINIMAL' } }
  }, 'gemini-3.8-flash'));
  assert.deepEqual(flashMinimal.generationConfig.thinkingConfig, { thinkingLevel: 'LOW' });

  // 3) gemini-3.5-flash-lite: thinkingBudget 0 -> MINIMAL (极速零冗余思考)
  const liteZero = JSON.parse(adaptGeminiPayloadForModel({
    contents: [{ parts: [{ text: 'detect boxes' }] }],
    generationConfig: { thinkingConfig: { thinkingBudget: 0 } }
  }, 'gemini-3.5-flash-lite'));
  assert.deepEqual(liteZero.generationConfig.thinkingConfig, { thinkingLevel: 'MINIMAL' });

  // 4) 初高中理科深度推理: thinkingBudget 1536 -> MEDIUM, 2560 -> HIGH
  const stemMed = JSON.parse(adaptGeminiPayloadForModel({
    contents: [{ parts: [{ text: 'solve' }] }],
    generationConfig: { thinkingConfig: { thinkingBudget: 1536 } }
  }, 'gemini-3.8-flash'));
  assert.deepEqual(stemMed.generationConfig.thinkingConfig, { thinkingLevel: 'MEDIUM' });

  const hydrogenHigh = JSON.parse(adaptGeminiPayloadForModel({
    contents: [{ parts: [{ text: 'prove geometry' }] }],
    generationConfig: { thinkingConfig: { thinkingBudget: 2560 } }
  }, 'gemini-4-hydrogen'));
  assert.deepEqual(hydrogenHigh.generationConfig.thinkingConfig, { thinkingLevel: 'HIGH' });

  // 5) 旧版 2.5 模型保持数字 thinkingBudget 不变
  const legacy25 = JSON.parse(adaptGeminiPayloadForModel({
    contents: [{ parts: [{ text: 'legacy' }] }],
    generationConfig: { thinkingConfig: { thinkingBudget: 0 } }
  }, 'gemini-2.5-flash'));
  assert.deepEqual(legacy25.generationConfig.thinkingConfig, { thinkingBudget: 0 });
});

test('v1.8.0 Gate-3: resolveTieredModel 严格保护 Gemini 4 高阶模型账单并放行 VIP / Admin / BYOK', () => {
  const prevEnforce = process.env.ENFORCE_QUOTA;
  try {
    process.env.ENFORCE_QUOTA = 'true';

    // 免费非 BYOK 用户请求 gemini-4-hydrogen / gemini-4-carbon -> 自动回落至 gemini-3.8-flash
    const freeReq = { headers: {}, hasPremiumModelAccess: false };
    assert.equal(resolveTieredModel(freeReq, 'gemini-4-hydrogen', 'gemini-3.8-flash'), 'gemini-3.8-flash');
    assert.equal(resolveTieredModel(freeReq, 'gemini-4-carbon', 'gemini-3.8-flash'), 'gemini-3.8-flash');
    // 免费用户使用主力模型或国产模型不受影响
    assert.equal(resolveTieredModel(freeReq, 'gemini-3.8-flash', 'gemini-3.8-flash'), 'gemini-3.8-flash');
    assert.equal(resolveTieredModel(freeReq, 'deepseek-flash', 'gemini-3.8-flash'), 'deepseek-flash');

    // VIP 用户原样放行
    const vipReq = { headers: {}, hasPremiumModelAccess: true };
    assert.equal(resolveTieredModel(vipReq, 'gemini-4-hydrogen', 'gemini-3.8-flash'), 'gemini-4-hydrogen');

    // 管理员原样放行
    const adminReq = { headers: {}, auth: { isAdmin: true } };
    assert.equal(resolveTieredModel(adminReq, 'gemini-4-neon', 'gemini-3.8-flash'), 'gemini-4-neon');

    // 自带有效个人 Gemini Key 的用户原样放行
    const byokReq = { headers: { 'x-gemini-api-key': 'AIzaSyUserPersonalKey123456' } };
    assert.equal(resolveTieredModel(byokReq, 'gemini-4-carbon', 'gemini-3.8-flash'), 'gemini-4-carbon');
  } finally {
    if (prevEnforce === undefined) delete process.env.ENFORCE_QUOTA;
    else process.env.ENFORCE_QUOTA = prevEnforce;
  }
});

test('v1.8.0 Gate-4: DeepSeek V4.1-Flash (deepseek-flash)、Qwen3-VL、GLM-4.6V/5.3 原生多模态路由与 BYOK 白名单', () => {
  assert.equal(isOpenAiVisionModel('deepseek-flash'), true);
  assert.equal(isOpenAiVisionModel('Qwen/Qwen3-VL-235B-A22B-Instruct'), true);
  assert.equal(isOpenAiVisionModel('Qwen/Qwen3-VL-30B-A3B-Instruct'), true);
  assert.equal(isOpenAiVisionModel('qwen3-vl-plus'), true);
  assert.equal(isOpenAiVisionModel('qwen3.5-plus'), true);
  assert.equal(isOpenAiVisionModel('glm-4.6v-flash'), true);
  assert.equal(isOpenAiVisionModel('glm-5.3-flash'), true);

  // 纯文本推理模型必须返回 false 以触发视觉自动切换兜底
  assert.equal(isOpenAiVisionModel('deepseek-chat'), false);
  assert.equal(isOpenAiVisionModel('deepseek-v4-pro'), false);
  assert.equal(isOpenAiVisionModel('gemini-3.8-flash'), false);

  // 确认拍题与作业批改 BYOK 门禁已放通 x-deepseek-api-key
  assert.equal(FEATURE_BYOK_ALLOWLIST.vision.includes('x-deepseek-api-key'), true);
  assert.equal(FEATURE_BYOK_ALLOWLIST.homework.includes('x-deepseek-api-key'), true);

  // 确认 deepseek-flash 带图请求被正确序列化为 OpenAI image_url 多模态格式
  const multimodalPayload = convertGeminiToDeepSeekPayload({
    contents: [{
      parts: [
        { inline_data: { mime_type: 'image/png', data: 'iVBORw0KGgo=' } },
        { text: '请解析这道几何题' }
      ]
    }],
    generationConfig: { temperature: 0.2 }
  }, true, 'deepseek-flash');

  assert.equal(multimodalPayload.model, 'deepseek-flash');
  assert.equal(Array.isArray(multimodalPayload.messages[0].content), true);
  assert.equal(multimodalPayload.messages[0].content[0].type, 'image_url');
});

test('v1.8.0 Gate-5: 前端模型矩阵、旧缓存无感迁移与 v1.8.0 (versionCode 35) 全端一致性校验', () => {
  const rootDir = path.join(__dirname, '..');
  const rootPkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
  const clientPkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'client/package.json'), 'utf8'));
  const gradleText = fs.readFileSync(path.join(rootDir, 'client/android/app/build.gradle'), 'utf8');
  const storeText = fs.readFileSync(path.join(rootDir, 'client/src/store/useStore.jsx'), 'utf8');
  const settingsText = fs.readFileSync(path.join(rootDir, 'client/src/components/SettingsModal.jsx'), 'utf8');

  assert.equal(rootPkg.version, clientPkg.version);
  assert.match(rootPkg.version, /^1\.(8|9)\.\d+$/);
  const vcMatch = gradleText.match(/versionCode\s+(\d+)/);
  assert.ok(vcMatch && parseInt(vcMatch[1], 10) >= 35, 'Android versionCode must be >= 35');
  assert.ok(gradleText.includes(`versionName "${rootPkg.version}"`), `Gradle versionName must match ${rootPkg.version}`);

  // 本地旧缓存自动跃迁映射完整
  assert.match(storeText, /'gemini-3-flash-preview':\s*'gemini-3\.8-flash'/);
  assert.match(storeText, /'Qwen\/Qwen2\.5-VL-72B-Instruct':\s*'Qwen\/Qwen3-VL-235B-A22B-Instruct'/);
  assert.match(storeText, /'glm-4v-flash':\s*'glm-4\.6v-flash'/);

  // 设置面板包含全套 2026 新一代模型矩阵与最新版本号标识
  assert.match(settingsText, /gemini-3\.8-flash/);
  assert.match(settingsText, /gemini-4-hydrogen/);
  assert.match(settingsText, /deepseek-flash/);
  assert.match(settingsText, /deepseek-v4-pro/);
  assert.match(settingsText, /Qwen\/Qwen3-VL-235B-A22B-Instruct/);
  assert.match(settingsText, /glm-4\.6v-flash/);
  const brandText = fs.readFileSync(path.join(rootDir, 'client/src/config/brand.js'), 'utf8');
  assert.ok(
    settingsText.includes(`曾练私教 v${rootPkg.version}`) ||
    (settingsText.includes('APP_VERSION') && brandText.includes(`APP_VERSION = '${rootPkg.version}'`)),
    `SettingsModal must display v${rootPkg.version} (via APP_VERSION SSOT or literal)`
  );
});

test('v1.8.0 Gate-6: 14s 流式首包快速熔断与 gemini-4 -> 3.8-flash -> 3.5-flash-lite 直连切模容灾（剔除挂死中间层）', () => {
  const rootDir = path.join(__dirname, '..');
  const embCode = fs.readFileSync(path.join(rootDir, 'server/services/embedding.js'), 'utf8');
  const streamCode = fs.readFileSync(path.join(rootDir, 'server/services/stream.js'), 'utf8');

  assert.match(embCode, /chain\.push\(primaryGeminiModel,\s*liteGeminiModel\)/);
  assert.ok(!embCode.includes("stableGeminiModel = 'gemini-3.6-flash'"));
  assert.match(embCode, /Math\.min\(timeoutMs,\s*14000\)/);
  assert.match(embCode, /model=\$\{prevFailedModel\} -> next=\$\{currentModel\}/);
  assert.ok(!streamCode.includes("stableFallbackModel = 'gemini-3.6-flash'"));
  assert.match(streamCode, /8,\s*14000,\s*targetModel/);
});
