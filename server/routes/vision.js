const express = require('express');
const multer = require('multer');
const router = express.Router();
const { checkSafetyAndRedirect } = require('../trie');
const { streamChatToClient } = require('../services/stream');
const { getPromptGuidelines, getCurriculumBoundaryRule, formatGradeName, GRADE_ALIASES, correctPageOffset } = require('../prompts/guidelines');
const { performHybridSearch } = require('../services/search');
const { getStudentCognitiveMemory, formatStudentMemoryForPrompt } = require('../services/studentMemory');
const { isOpenAiVisionModel } = require('../services/embedding');
const config = require('../config');
const { NODE_ENV, RAG_TOP_K } = config;
const logger = require('../services/logger');
const { verifyMultipartIntegrity } = require('../middleware/signature');

// Allowed image MIME types (whitelist)
const ALLOWED_IMAGE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'image/bmp',
  'image/heic',
  'image/heif',
];

// Allowed image file extensions
const ALLOWED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp', '.heic', '.heif'];

function validateImageFile(file) {
  if (!file) return '没有提供图片文件';

  // Check MIME type
  if (!ALLOWED_IMAGE_TYPES.includes(file.mimetype)) {
    // Also check HEIC variants that browsers may report differently
    if (!file.mimetype.startsWith('image/')) {
      return `不支持的图片格式: ${file.mimetype}`;
    }
  }

  // Check file extension
  // If MIME is an image but extension is unknown, still allow it (the MIME check above is the primary validation)

  // Check file size (multer already limits to 10MB, but double-check)
  if (file.size > 10 * 1024 * 1024) {
    return '图片文件不能超过 10MB';
  }

  return null; // valid
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => {
    const error = validateImageFile(file);
    if (error) {
      cb(new Error(error), false);
    } else {
      cb(null, true);
    }
  }
});

function detectImageFormat(buffer) {
  if (!buffer || buffer.length < 4) return null;
  const b0 = buffer[0], b1 = buffer[1], b2 = buffer[2], b3 = buffer[3];
  
  if (b0 === 0xFF && b1 === 0xD8 && b2 === 0xFF) return 'image/jpeg';
  if (b0 === 0x89 && b1 === 0x50 && b2 === 0x4E && b3 === 0x47) return 'image/png';
  if (b0 === 0x47 && b1 === 0x49 && b2 === 0x46) return 'image/gif';
  if (b0 === 0x42 && b1 === 0x4D) return 'image/bmp';
  
  if (b0 === 0x52 && b1 === 0x49 && b2 === 0x46 && b3 === 0x46) {
    if (buffer.length >= 12) {
      if (buffer[8] === 0x57 && buffer[9] === 0x45 && buffer[10] === 0x42 && buffer[11] === 0x50) {
        return 'image/webp';
      }
    }
  }
  
  if (buffer.length >= 12) {
    if (buffer[4] === 0x66 && buffer[5] === 0x74 && buffer[6] === 0x79 && buffer[7] === 0x70) {
      const brand = buffer.slice(8, 12).toString('ascii').toLowerCase();
      if (['heic', 'heix', 'hevc', 'heim', 'heis', 'mif1', 'msf1'].includes(brand)) {
        return 'image/heic';
      }
    }
  }
  return null;
}

const { requireQuotaOrVip, resolveTieredModel } = require('../middleware/quota');
const { resolveAuthorizedProfileId } = require('../middleware/auth');
const { withUploadGuard } = require('../utils/uploadMiddleware');
// 注意：withUploadGuard 必须前置在 requireQuotaOrVip 之前，确保 >10MB 或非法类型直接返回 413/400 且绝不误扣额度
router.post('/chat-vision', withUploadGuard(upload.single('image')), requireQuotaOrVip('vision'), verifyMultipartIntegrity, async (req, res) => {
  try {
    const query = req.body.query || '请帮我解答这张图片里的题目，并给出详细步骤。';

    const safetyRedirect = checkSafetyAndRedirect(query);
    if (safetyRedirect) {
      logger.info(`[Safety Check] Vision query blocked: "${query}"`);
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders();
      res.write(`data: ${JSON.stringify({ sources: [] })}\n\n`);
      res.write(`data: ${JSON.stringify({ text: safetyRedirect })}\n\n`);
      res.write('data: [DONE]\n\n');
      return res.end();
    }

    let history = [];
    try { const h = JSON.parse(req.body.history || '[]'); if (Array.isArray(h)) history = h; } catch { }
    const grade = req.body.grade;
    const subject = req.body.subject;
    const student_name = req.body.student_name;
    const authCheck = resolveAuthorizedProfileId(req, req.body.profile_id || 'default');
    if (!authCheck.ok) return res.status(authCheck.status || 403).json({ error: authCheck.error });
    const profile_id = authCheck.profileId;
    let socratic = req.body.socratic;
    if (socratic === 'true') socratic = true;
    if (socratic === 'false') socratic = false;
    const imageBuffer = req.file?.buffer;
    const mimeType = req.file?.mimetype || 'image/jpeg';
    const edition = req.body.edition;
    const model = req.body.model;

    if (!imageBuffer) return res.status(400).json({ error: 'No image provided' });

    // Double-check: validate the image hasn't been tampered post-upload (strict signature check)
    const detectedType = detectImageFormat(imageBuffer);
    if (!detectedType) {
      logger.warn(`[Security] Suspicious file upload: failed binary image validation, claimed MIME: ${mimeType}`);
      return res.status(400).json({ error: '无法识别的图片格式，请上传 JPG/PNG/GIF/WebP/HEIC 格式的图片。' });
    }

    // Security Audit Log (Medium Risk: Unmoderated image content)
    logger.warn(`[Security Audit] User ${profile_id} uploaded an image for vision processing. Note: Image content is currently NOT scanned by a content moderation API. Monitor for inappropriate content.`);

    const base64Image = imageBuffer.toString('base64');
    const getReqHeader = (name) => {
      const lower = name.toLowerCase();
      for (const [k, v] of Object.entries(req.headers || {})) {
        if (k.toLowerCase() === lower && v) return String(v).trim();
      }
      return '';
    };
    const clientHeaders = {
      'x-gemini-api-key': getReqHeader('x-gemini-api-key'),
      'x-deepseek-api-key': getReqHeader('x-deepseek-api-key'),
      'x-deepseek-api-url': getReqHeader('x-deepseek-api-url'),
      'x-siliconflow-api-key': getReqHeader('x-siliconflow-api-key'),
      'x-dashscope-api-key': getReqHeader('x-dashscope-api-key'),
      'x-zhipu-api-key': getReqHeader('x-zhipu-api-key'),
      'x-openai-api-key': getReqHeader('x-openai-api-key'),
      'x-custom-api-url': getReqHeader('x-custom-api-url')
    };

    let sources = [];
    let contextString = '';

    let results = [];
    let isQuotaExhausted = false;
    
    // Check if query is a generic boilerplate prompt (e.g. "老师请帮我讲讲这道题", "这道题怎么做")
    // When a student takes a picture, generic queries MUST NOT be used for vector similarity search,
    // otherwise LanceDB will match completely unrelated textbook chapters and poison the LLM context.
    const isGenericQuery = !query || 
      query.trim().length < 8 || 
      /^(请帮我(详细)?讲讲|老师(，| )?请帮我|这(道)?题怎么做|帮我做(一)?下|详细讲讲这道题)/.test(query.trim());

    if (!isGenericQuery) {
      try {
        results = await performHybridSearch(query, grade, subject, RAG_TOP_K, edition, clientHeaders, profile_id);

        // Apply page offset correction and filename cleanup
        const correctedResults = results.map(r => {
          const { source, page } = correctPageOffset(r.source, r.page);
          return {
            ...r,
            source,
            page
          };
        });

        sources = correctedResults.map(r => ({
          source: r.source,
          page: r.page || '未知',
          text_snippet: r.text ? (r.text.length > 100 ? r.text.substring(0, 100) + '...' : r.text) : "无文本"
        }));
        contextString = correctedResults.map((c, i) => `参考资料 ${i + 1}: [${c.source}] 第 ${c.page} 页\n${c.text ? c.text.substring(0, 800) : ''}`).join('\n\n');
      } catch (e) {
        logger.error('RAG hybrid search failed for vision:', e);
        if (e.message === 'EMBED_QUOTA_EXHAUSTED' || e.message === 'QUOTA_EXHAUSTED' || (e.message && e.message.includes('Quota exceeded'))) {
          isQuotaExhausted = true;
        }
      }

      if (isQuotaExhausted) {
        sources.push({
          source: "系统提示",
          page: 0,
          text_snippet: "⚠️ 警告：AI 教材关联服务（Embedding）额度已耗尽，当前回答将无法结合教材内容，仅使用 AI 本地知识库解答。"
        });
      }
    }

    // 拍照发新题时，若提问为通用默认句，严禁把前序无关旧题目的聊天历史拼入 Prompt，防止模型忽略新拍题图答错上一题！
    const slicedHistory = isGenericQuery ? [] : history.slice(-6);
    const historySection = slicedHistory.length > 0
      ? "\n当前题目追问历史:\n" + slicedHistory.map(h => `${h.role === 'user' ? '学生' : '老师'}: ${h.text}`).join('\n') + "\n"
      : "";

    const guidelines = getPromptGuidelines(grade, socratic, subject);
    const curriculumBoundary = getCurriculumBoundaryRule(grade, subject);
    const rawGradeNum = parseInt(String(grade || '').split('_')[0], 10) || 0;
    const gradeStr = grade ? formatGradeName(grade) : '未知年级';
    const subjectStr = subject || '未知学科';
    const isDirectMode = socratic === 'direct';

    const contextSection = contextString
      ? `参考资料库内容：\n${contextString}\n\n`
      : `【注意：课本资料库中暂未搜索到强相关内容。请基于你的专业通识知识库解答。】\n\n`;

    let studentMemoryStr = '';
    try {
      const memory = await getStudentCognitiveMemory(profile_id, grade, subject, student_name);
      studentMemoryStr = formatStudentMemoryForPrompt(memory);
    } catch (memErr) {
      logger.warn('[Vision] Could not load student memory:', memErr.message);
    }
    const memorySection = studentMemoryStr ? `\n${studentMemoryStr}\n` : '';

    const isPrimaryLower = ['1', '2', '3'].some(n => String(grade || '').startsWith(n));
    const isHighSchool = rawGradeNum >= 10;
    const answerStepInstruction = isDirectMode
      ? `【直接解答模式】：用户已开启「直答」，请直接清晰展开规范详尽的分步逻辑推导与明确的最终标准答案，严禁折叠遮挡，也严禁反问卡住学生！`
      : `【苏格拉底自律防护强制约束】：严禁在未折叠状态下一股脑直接倾倒整道题目的答案与推导，防止拍照搜题沦为无脑抄作业！必须使用标准 HTML 折叠标签：
     <details>
     <summary>👉 点击展开查看完整推导演算与最终标准答案（建议先在草稿纸独立动笔尝试）</summary>

     [此处给出规范详尽的解题步骤、逻辑推导和明确的最终标准答案]

     </details>
     将推导过程与最终答案完整包裹！`;

    let stageVisionGuideline = '';
    if (isPrimaryLower) {
      stageVisionGuideline = `
【小学低段（1-3年级）认知适格关键约束（极重要）】：
- 面对 7-9 岁低年级儿童：语言必须极度通俗、亲切活泼、篇幅简明，严禁长篇大论或高年级生涩术语（如“方程未知数、负数、拓扑要素”等）！
- 📝【第一步：原题精确还原】：用简练清晰的文字抄出原题与数字。
- 💡【第二步：生活趣味小故事】：把枯燥数字转化为孩子熟悉喜爱的生活故事（如分苹果、分糖果、魔法小积木、小动物排队）。
- ✍️【第三步：草稿纸第一步·动笔支架】：引导孩子在草稿纸上画圈圈、摆小木棍数一数。
- 📐【第四步：完整推导演算与标准答案】：${isDirectMode ? '清晰展示简洁准确的算式和最终答案。' : '使用 `<details><summary>👉 点击展开查看完整推导演算与最终标准答案</summary>\\n\\n...规范推导与答案...\\n\\n</details>` 折叠包裹！'}
- 🔄【第五步：举一反三·变式母题（微练过关）】：出一道同册大纲内趣味闯关小练习。
- 整体多用活泼 Emoji（🍎🎈🌟✏️），语气温柔鼓励。`;
    } else if (isHighSchool) {
      stageVisionGuideline = `
【高中新高考攻坚阶段准则】：
- 逻辑严谨规范，严格使用 LaTeX 格式书写所有推导，明确定义域、边界条件、模型建构与高考采分点。
- 严格遵守当前高中册次教学进度，绝不使用尚未学习的高册次定理（如高一上严禁直接用导数求最值）。`;
    } else {
      stageVisionGuideline = `
【中高年级/初中攻坚阶段准则】：
- 逻辑严谨规范，严格使用 LaTeX 格式书写所有推导，几何图形必须逐一核对顶点字母、已知边与夹角对应关系，严禁循环论证、严禁错把 SSA 当 SAS、严禁使用未学的高册次定理！
- 若题目属于初中平面几何或涉及添辅助线的综合难题，在【第三步：草稿纸第一步·动笔支架】末尾单列小节：
  #### 📐 【辅助线作法与灵感】
  （用当前册次已学几何模型一句话精准点拨辅助线怎么画，例如：角平分线向两边作垂线构造全等、截长补短、倍长中线构造全等三角形等，绝不可引用未学册次的超纲定理！）。`;
    }

    const isHumanitiesVision = ['语文', '英语', '历史', '地理', '政治', '道德与法治', '道法', '思想政治'].includes(subjectStr);
    const subjectVisionDisciplineRule = isHumanitiesVision
      ? `【📚 最高优先级 · 人文社科审题严谨性与防幻觉铁律】：
- 必须严格以图片中真实印刷/手写原文与设问为准，逐字核对阅读材料、英语语境、史料时间或地图图例，绝不脑补图中不存在的句子或条件！
- 严格遵循【${gradeStr}】【${subjectStr}】课标深度（绝不套用数学几何辅助线、物理公式或化学配平等无关理科框架）。

1. 📝【第一步：原题与关键材料精确还原（绝对必须首先输出）】：
   - 完整准确转录图片中的题干、设问编号及核心材料句/选项，绝不在未还原原题前直接给答案！
2. 💡【第二步：名师题眼与考点破局】：
   - 一句话点破考查维度（如语境理解、修辞主旨、语法时态、史料因果、区位要素或法治观点）。
3. ✍️【第三步：审题圈画第一步·思维支架】：
   - 引导学生在题干和材料中先圈出哪些关键限定词、过渡词或时空/语境线索。
4. 📖【第四步：规范解析与标准答案】：
   - ${answerStepInstruction}
5. 🔄【第五步：举一反三·同类微练】：
   - 结合本册【${subjectStr}】大纲出一道短小精悍的同类迁移小练习，附简明思路或折叠参考答案。`
      : `【🔬 最高优先级 · 理科严谨性与防幻觉铁律】：
- 必须严格以图片中真实印刷/手写条件为准，逐字逐字母核对图形顶点（如 A/B/C/D/E/H）、垂直关系、相等边角，绝不脑补图中不存在的条件！
- 每一步几何/代数推理必须在内部思考中检验：① 所用定理是否严格属于【${gradeStr}】及之前已学范围（超纲立刻推翻重做！）；② 全等/证明的边角对应是否完全吻合（SAS 必须是已知两边的严格夹角！）；③ 严禁循环论证！

1. 📝【第一步：原题精确还原（绝对必须首先输出）】：
   - 完整准确转录图片中的题目题干、已知条件与待求问题（包含全部小题编号）。
   - 所有数学公式、物理量、化学方程式、上下标必须严格使用标准 LaTeX 格式（行内公式用 \\(...\\)，独立公式用 \\[...\\]）。
   - 若画面包含几何图形、函数图象或实验装置，必须用文字精确注明图形要素与各点相对位置。
   - 【关键约束】：只有先完整准确地输出原题转录，才能消除视觉感知幻觉，严禁在未完整抄写原题前直接给答案！
2. 💡【第二步：名师题眼与考点破局】：
   - 一句话点破出题人的题眼套路、属于【${gradeStr}】课标范围内的核心考点与解题突破口。
3. ✍️【第三步：草稿纸第一步·动笔支架】：
   - 启发引导学生在草稿纸上如何动第一笔（如先画草图、标已知量或${rawGradeNum >= 7 && subjectStr === '数学' ? '寻找第一条辅助线灵感' : '列出第一步数量关系'}），降低动笔门槛。
   ${rawGradeNum >= 7 && subjectStr === '数学' ? '- 涉及几何辅助线的题目，请单列 `#### 📐 【辅助线作法与灵感】`。' : ''}
4. 📐【第四步：完整推导演算与标准答案】：
   - ${answerStepInstruction}
5. 🔄【第五步：举一反三·变式母题（微练过关）】：
   - 针对本题的核心模型，出一道严格在【${gradeStr}】已学大纲内、条件充分且逻辑严密的小变式题，附上简明思路或折叠答案供自我检验。`;

    const prompt = `你是一位富有智慧与温度的 AI 专属特级名师私教（对标作业帮/小猿搜题高精度拍题解析）。
当前辅导对象：【${gradeStr}】【${subjectStr}】学生（姓名：${student_name || '同学'}）。
${curriculumBoundary}
${memorySection}
【视觉拍照解析强制准则（极重要，严格执行）】：
${stageVisionGuideline}

${subjectVisionDisciplineRule}

回复教学指引准则：
${guidelines}

${historySection}
${contextSection}学生随附提问/诉求：${query}

请按照上述五步规范，为学生提供严密精准、零超纲、零胡编的特级教师图文精讲！`;

    const isSecondaryStemVision = rawGradeNum >= 7 && ['数学', '物理', '化学', '生物', '科学'].includes(subjectStr);
    const visionThinkingBudget = isSecondaryStemVision ? 2048 : 0;

    const contentsPayload = {
      contents: [{
        parts: [
          { inline_data: { mime_type: detectedType, data: base64Image } },
          { text: prompt }
        ]
      }],
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: 8192,
        thinkingConfig: { thinkingBudget: visionThinkingBudget }
      }
    };

    // Auto-switch to vision model if requested model lacks vision capability (e.g. DeepSeek-V3, DeepSeek-R1)
    const isVisionCapable = model && (
      model.toLowerCase().includes('gemini') || 
      isOpenAiVisionModel(model)
    );

    const sfKey = (clientHeaders['x-siliconflow-api-key'] || process.env.SILICONFLOW_API_KEY || '').trim();
    const dsKey = (clientHeaders['x-dashscope-api-key'] || process.env.DASHSCOPE_API_KEY || '').trim();
    const zpKey = (clientHeaders['x-zhipu-api-key'] || process.env.ZHIPU_API_KEY || '').trim();
    const dpKey = (clientHeaders['x-deepseek-api-key'] || process.env.DEEPSEEK_API_KEY || '').trim();

    let defaultVisionModel = config.CHAT_MODEL || 'gemini-3.8-flash';
    if (sfKey) {
      defaultVisionModel = 'Qwen/Qwen3-VL-30B-A3B-Instruct';
    } else if (dsKey) {
      defaultVisionModel = 'qwen3-vl-plus';
    } else if (zpKey) {
      defaultVisionModel = 'glm-4.6v-flash';
    } else if (dpKey && !config.API_KEYS?.length && !clientHeaders['x-gemini-api-key']) {
      defaultVisionModel = 'deepseek-flash';
    }

    const rawVisionModel = isVisionCapable ? model : defaultVisionModel;
    const visionModel = resolveTieredModel(req, rawVisionModel, config.CHAT_MODEL || 'gemini-3.8-flash');

    if (model && !isVisionCapable) {
      logger.info(`[Vision Route] Requested model '${model}' is text-only. Automatically routed to multimodal vision model '${visionModel}'.`);
    }

    // Stream response using shared SSE handler
    await streamChatToClient(contentsPayload, res, {
      query, grade, subject, sources,
      profile_id: profile_id || 'default',
      model: visionModel,
      clientHeaders
    });
  } catch (e) {
    logger.error('Vision Chat Error:', e);
    if (res.headersSent) return;
    if (e.message === 'QUOTA_EXHAUSTED' || e.message === 'EMBED_QUOTA_EXHAUSTED') {
      return res.status(429).json({ error: "今日额度已用完", details: "由于使用的是免费版 API，今日的 4000 次查询额度已耗尽。" });
    }
    res.status(500).json({ error: '服务器内部错误', details: NODE_ENV === 'development' ? e.message : undefined });
  }
});

// 独立轻频控：防止匿名或单账号循环调用 /detect-questions 消耗 Vision Token
const detectQuestionsLimiterMap = new Map();
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of detectQuestionsLimiterMap.entries()) {
    if (now > v.resetAt) detectQuestionsLimiterMap.delete(k);
  }
}, 5 * 60 * 1000).unref();

function checkDetectQuestionsRateLimit(req, res, next) {
  if (req.auth?.isAdmin) return next();
  const key = req.auth?.sessionId && req.auth.sessionId !== 'bootstrap_session'
    ? `sid:${req.auth.sessionId}`
    : `ip:${req.ip || req.socket?.remoteAddress || 'unknown'}`;
  const now = Date.now();
  if (detectQuestionsLimiterMap.size > 5000) detectQuestionsLimiterMap.clear();
  const entry = detectQuestionsLimiterMap.get(key) || { count: 0, resetAt: now + 60 * 1000 };
  if (now > entry.resetAt) {
    entry.count = 0;
    entry.resetAt = now + 60 * 1000;
  }
  if (entry.count >= 12) {
    const retryAfter = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
    res.set('Retry-After', String(retryAfter));
    return res.status(429).json({ error: `拍图分题过于频繁，请在 ${retryAfter} 秒后再试` });
  }
  entry.count += 1;
  detectQuestionsLimiterMap.set(key, entry);
  return next();
}

// POST /api/vision/detect-questions & /api/detect-questions
// 对标小猿搜题：整页拍图自动分题与多题目外接框快速检测（接入上传守卫 + 配额与频控门禁，下游 skipQuotaCount 防与正式讲题重复扣费）
router.post(
  ['/detect-questions', '/vision/detect-questions'],
  checkDetectQuestionsRateLimit,
  withUploadGuard(upload.single('image')),
  requireQuotaOrVip('vision'),
  async (req, res) => {
  try {
    const imageBuffer = req.file?.buffer;
    if (!imageBuffer) {
      return res.status(400).json({ error: '请上传需要分题检测的整页照片' });
    }
    const detectedMime = detectImageFormat(imageBuffer);
    if (!detectedMime) {
      return res.status(400).json({ error: '不支持或伪造的图片内容，请上传真实 JPEG/PNG/WebP 照片' });
    }
    const mimeType = detectedMime;

    const { fetchWithKeyRotation, buildChatURL } = require('../services/embedding');
    const { extractAndParseJson, extractLlmText } = require('../utils/jsonParser');

    const base64Image = imageBuffer.toString('base64');

    const prompt = `你是一位专业的教育视觉版面分析专家（对标小猿搜题/作业帮多题自动框选系统）。
请仔细观察这张试卷或作业整页图片，识别出画面中出现的所有独立题目（如第1题、第2题、第3题...或者各个大题、小题）。
针对每一道题目，估算其在整张图片中的归一化矩形包围框（Bounding Box），坐标范围均为 0.0 到 1.0 之间：
- x: 题目左上角横坐标 (0.0 表示最左侧，1.0 表示最右侧)
- y: 题目左上角纵坐标 (0.0 表示最顶部，1.0 表示最底部)
- width: 题目的宽度 (0.0 到 1.0)
- height: 题目的高度 (0.0 到 1.0)

【严格输出纯 JSON 格式，绝不允许带有任何额外开场白】：
{
  "total_questions": 2,
  "question_boxes": [
    {
      "id": 1,
      "title": "第 1 题",
      "snippet": "题目开头简述（15字以内）",
      "box": { "x": 0.05, "y": 0.06, "width": 0.90, "height": 0.22 }
    }
  ]
}`;

    const contentsPayload = {
      contents: [{
        parts: [
          { inline_data: { mime_type: mimeType, data: base64Image } },
          { text: prompt }
        ]
      }],
      generationConfig: {
        temperature: 0.1,
        maxOutputTokens: 1024,
        thinkingConfig: { thinkingBudget: 0 }
      }
    };

    const { extractClientAiHeaders } = require('../utils/aiHeaders');
    const detectModel = config.CHAT_LITE_MODEL || config.CHAT_MODEL || 'gemini-3.5-flash-lite';
    const response = await fetchWithKeyRotation(buildChatURL, {
      method: 'POST',
      profileId: req.auth?.activeProfileId || 'default',
      skipQuotaCount: true,
      headers: {
        'Content-Type': 'application/json',
        ...extractClientAiHeaders(req)
      },
      body: JSON.stringify(contentsPayload)
    }, 3, 20000, detectModel, false);

    const data = await response.json();
    const rawText = extractLlmText(data);
    const parsed = extractAndParseJson(rawText);

    if (parsed && Array.isArray(parsed.question_boxes) && parsed.question_boxes.length > 0) {
      // 坐标范围合法性消毒 (确保 0 <= val <= 1)
      const sanitizedBoxes = parsed.question_boxes.map((q, idx) => {
        const b = q.box || {};
        let x = Math.max(0, Math.min(1, Number(b.x) || 0.05));
        let y = Math.max(0, Math.min(1, Number(b.y) || 0.05));
        let w = Math.max(0.05, Math.min(1 - x, Number(b.width) || 0.9));
        let h = Math.max(0.05, Math.min(1 - y, Number(b.height) || 0.2));
        return {
          id: q.id || (idx + 1),
          title: q.title || `第 ${idx + 1} 题`,
          snippet: q.snippet || '题目内容',
          box: { x, y, width: w, height: h }
        };
      });

      return res.json({
        success: true,
        question_boxes: sanitizedBoxes
      });
    }

    // 默认兜底：若未识别出多题，返回一个居中的标准选框
    return res.json({
      success: true,
      question_boxes: [
        {
          id: 1,
          title: "整题选区",
          snippet: "单题聚焦",
          box: { x: 0.05, y: 0.08, width: 0.9, height: 0.84 }
        }
      ]
    });
  } catch (err) {
    logger.warn('Detect questions degraded gracefully to full-page box:', err?.message || err);
    return res.json({
      success: true,
      fallback: true,
      question_boxes: [
        {
          id: 1,
          title: '整题选区',
          snippet: '手动微调选框',
          box: { x: 0.05, y: 0.08, width: 0.9, height: 0.84 }
        }
      ]
    });
  }
});

module.exports = router;
