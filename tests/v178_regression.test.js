const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const { getCurriculumBoundaryRule, getPromptGuidelines, getChatPrompt } = require('../server/prompts/guidelines');
const { extractNonThoughtStreamText } = require('../server/services/stream');

test('v1.7.8 P0-1: 人教版分册进度红线精确禁止初二上册超纲使用勾股定理与九年级内容', () => {
  const g8UpMath = getCurriculumBoundaryRule('8_up', '数学');
  assert.match(g8UpMath, /初二上册/, '应标明初二上册');
  assert.match(g8UpMath, /全等三角形/, '八上允许范围应含全等三角形');
  assert.match(g8UpMath, /勾股定理及其逆定理（八年级下册才学！绝对禁止使用！）/, '八上必须明文封禁八下勾股定理');
  assert.match(g8UpMath, /一元二次方程/, '八上必须明文封禁九上一元二次方程');

  const g10UpMath = getCurriculumBoundaryRule('10_up', '数学');
  assert.match(g10UpMath, /导数求单调性或极值/, '高一上必须明文封禁导数求最值');

  const g8UpPhys = getCurriculumBoundaryRule('8_up', '物理');
  assert.match(g8UpPhys, /欧姆定律/, '八上物理必须封禁九年级电学');
});

test('v1.7.8 P0-2: Prompt 含理科防胡编/防循环论证铁律，且直答模式绝不卖关子', () => {
  const prompt = getChatPrompt('如果还没学HL，不用HL怎么证明全等？', [], [], '8_up', '数学', 'direct', '');
  assert.match(prompt, /严禁为了迎合学生编造错误定理/, '应包含严禁盲目迎合胡编铁律');
  assert.match(prompt, /严禁循环论证/, '应包含严禁循环论证红线');
  assert.match(prompt, /严格夹角/, '应强制校验 SAS 夹角而非 SSA');
  assert.match(prompt, /用户已明确开启直答/, '直答模式应注入明确一步到位指令');
  assert.match(prompt, /勾股定理及其逆定理/, 'getChatPrompt 应自动注入八上分册防超纲禁区');

  const chatCode = fs.readFileSync(path.join(__dirname, '../server/routes/chat.js'), 'utf8');
  assert.match(chatCode, /jevDecision\.route === 'direct_answer_demand' && socratic !== 'direct'/, 'Jev 防套答案护栏必须豁免直答模式');
});

test('v1.7.8 P0-3: 流式 SSE 严格跳过 Gemini 3 thought 思考草稿块并完整保留正文', () => {
  const thoughtOnly = {
    candidates: [{ content: { parts: [{ thought: true, text: 'internal chain of thought...' }] } }]
  };
  assert.equal(extractNonThoughtStreamText(thoughtOnly), '');

  const mixedParts = {
    candidates: [{
      content: {
        parts: [
          { thought: true, text: 'verify angle CAB vs DBA...' },
          { text: '证明：过点 D 作 DH ⊥ AC。' }
        ]
      }
    }]
  };
  assert.equal(extractNonThoughtStreamText(mixedParts), '证明：过点 D 作 DH ⊥ AC。');
});

test('v1.7.8 P0-4: 视觉拍题移除硬编码勾股定理超纲示例、初高中理科开启思考校验且分题不扣正式配额', () => {
  const visionCode = fs.readFileSync(path.join(__dirname, '../server/routes/vision.js'), 'utf8');
  assert.equal(visionCode.includes('利用勾股定理'), false, 'vision.js 不应硬编码初二下册勾股定理作为通用初中示例');
  assert.equal(visionCode.includes('一元二次方程根的判别式'), false, 'vision.js 不应硬编码九上一元二次方程作为通用示例');
  assert.match(visionCode, /getCurriculumBoundaryRule\(grade,\s*subject\)/, 'vision.js 必须注入分册红线');
  assert.match(visionCode, /const visionThinkingBudget = isSecondaryStemVision \? 2048 : 0/, '初高中理科拍照解题应开启 2048 思考自检预算');
  assert.equal(/detect-questions['"\], ]+requireQuotaOrVip/.test(visionCode), false, '自动分题预扫不应扣减用户正式讲题配额');
});

test('v1.7.8 P0-5: 移动端拍照压缩、并发分题取消、断网重试、保留原图一键重传与云端防锁库', () => {
  const cropperCode = fs.readFileSync(path.join(__dirname, '../client/src/components/SmartPhotoCropperModal.jsx'), 'utf8');
  const appCode = fs.readFileSync(path.join(__dirname, '../client/src/App.jsx'), 'utf8');
  const storeCode = fs.readFileSync(path.join(__dirname, '../client/src/store/useStore.jsx'), 'utf8');
  const backupCode = fs.readFileSync(path.join(__dirname, '../server/services/backup.js'), 'utf8');
  const streamCode = fs.readFileSync(path.join(__dirname, '../server/services/stream.js'), 'utf8');

  assert.match(cropperCode, /compressImage\(fileToUse,\s*1024,\s*1024,\s*0\.72\)/, '自动分题前必须先压缩原图避免 4-12MB 直传堵网');
  assert.match(cropperCode, /detectAbortRef\.current\.abort\(\)/, '确认裁剪或关闭时必须立刻取消后台分题请求');
  assert.match(cropperCode, /MAX_EXPORT_DIM\s*=\s*1600/, '裁剪导出图必须限制最长边 <=1600px');

  assert.match(appCode, /if \(isNetError && hasImage\)/, '拍照解题断网绝不可掉入无意义纯文字离线指南');
  assert.match(appCode, /重新上传这道题/, '拍照断网应保留原图并提示一键重新上传');
  assert.match(storeCode, /localStorage\.getItem\('ai_tutor_student_session_token'\)/, '安卓切后台重建后应回退读取持久化学生会话令牌');
  assert.match(backupCode, /process\.env\.PERSIST_STATE_DIR \|\| process\.env\.CLOUD_PUBLIC_MODE === 'true'/, '云端持久化模式应跳过本地 43MB VACUUM 防 60s 锁库');
  assert.match(streamCode, /isTransientOverload && fullAnswer\.length === 0 && !isLastAttempt/, '流内 503 过载应在未吐字前自动无缝切换轻量模型备援');
});
