const express = require('express');
const multer = require('multer');
const router = express.Router();
const { getSqliteDb } = require('../db/init');
const { fetchWithKeyRotation, buildChatURL, isOpenAiVisionModel } = require('../services/embedding');
const config = require('../config');
const { encryptField } = require('../utils/crypto');
const logger = require('../services/logger');
const { extractAndParseJson, extractLlmText } = require('../utils/jsonParser');
const { getCurriculumBoundaryRule } = require('../prompts/guidelines');
const { sanitizeAndArbitrateHomeworkResults } = require('../services/homeworkValidator');
const { createSafeUpload, withUploadGuard, detectImageFormat } = require('../utils/uploadMiddleware');
const { requireQuotaOrVip, resolveTieredModel } = require('../middleware/quota');
const { resolveAuthorizedProfileId } = require('../middleware/auth');
const dbQueue = require('../services/dbQueue');

const upload = createSafeUpload({ kind: 'image', maxSizeBytes: 10 * 1024 * 1024 });

function buildStageFewShotExample(grade = '7_up') {
  const gradeNum = parseInt(String(grade || '7').replace(/\D/g, ''), 10) || 7;
  if (gradeNum <= 6) {
    return `{
  "totalCount": 2,
  "correctCount": 1,
  "wrongCount": 1,
  "accuracyPct": 50,
  "summaryHeadline": "竖式与基础计算工整，拼接图形周长需画图标明长和宽",
  "teacherPraise": "基础口算和竖式对位很认真，习惯非常棒！",
  "teacherAdvice": "遇到多个图形拼在一起求周长时，先在草稿纸上标出拼成后大长方形的长和宽，再算周长。",
  "results": [
    {
      "questionNumber": 1,
      "type": "计算题",
      "questionSnippet": "24 × 3 = ?",
      "studentAnswer": "72",
      "standardAnswer": "72（先算 20×3=60，再算 4×3=12，合起来是 72）",
      "box_2d": [120, 45, 290, 955],
      "status": "correct",
      "score": 10,
      "maxScore": 10,
      "mistakeReason": "",
      "keyInsight": "两位数乘一位数进位准确无误"
    },
    {
      "questionNumber": 2,
      "type": "应用题",
      "questionSnippet": "3 个边长 2cm 的正方形排成一排拼成长方形，求周长",
      "studentAnswer": "学生写 24cm",
      "standardAnswer": "16cm（拼成后长=3×2=6cm，宽=2cm，周长=(6+2)×2=16cm）",
      "box_2d": [310, 45, 680, 955],
      "status": "wrong",
      "score": 4,
      "maxScore": 10,
      "mistakeReason": "直接把 3 个正方形周长相加，忘记减去拼接重合的 4 条边",
      "keyInsight": "拼图形求周长先确定新图形的长和宽，再用 (长+宽)×2",
      "stepByStepDeduction": "① 单个正方形边长 2cm 审题正确；② 误将 3 个正方形独立周长直接相加得到 24cm；③ 建议画出排成一排的示意图，标出长 6cm、宽 2cm，即可一眼算出周长 16cm。"
    }
  ]
}`;
  }
  if (gradeNum >= 10) {
    return `{
  "totalCount": 2,
  "correctCount": 1,
  "wrongCount": 1,
  "accuracyPct": 50,
  "summaryHeadline": "基础运算准确，含参函数单调性讨论需补全定义域与端点检验",
  "teacherPraise": "导数求导公式运用娴熟，书写层次分明！",
  "teacherAdvice": "讨论含参单调区间时，养成先写定义域、再分类比较极值点与区间端点的规范习惯。",
  "results": [
    {
      "questionNumber": 1,
      "type": "选择题",
      "questionSnippet": "求集合交集与不等式解集",
      "studentAnswer": "B",
      "standardAnswer": "B（先化简对数不等式，再结合定义域求交集）",
      "box_2d": [120, 45, 290, 955],
      "status": "correct",
      "score": 5,
      "maxScore": 5,
      "mistakeReason": "",
      "keyInsight": "准确把握真数大于零的隐含定义域"
    },
    {
      "questionNumber": 2,
      "type": "解答题",
      "questionSnippet": "讨论函数 f(x) 的单调区间",
      "studentAnswer": "仅讨论了 a > 0 的情形",
      "standardAnswer": "需按 a <= 0 与 a > 0 分类讨论导函数符号变化",
      "box_2d": [310, 45, 680, 955],
      "status": "wrong",
      "score": 6,
      "maxScore": 12,
      "mistakeReason": "未对参数 a <= 0 的临界情形进行分类讨论导致漏解",
      "keyInsight": "含参求导先看最高次项系数与零点是否在定义域内",
      "stepByStepDeduction": "① 求导与通分完全正确；② 直接默认 a > 0，漏掉 a <= 0 时导数恒正的单调递增情形；③ 建议先列参数分界点表再逐段作答。"
    }
  ]
}`;
  }
  return `{
  "totalCount": 3,
  "correctCount": 2,
  "wrongCount": 1,
  "accuracyPct": 67,
  "summaryHeadline": "总体书写工整，主要失分点在动点分类讨论",
  "teacherPraise": "解题步骤书写规范，一元一次方程运算扎实！",
  "teacherAdvice": "遇到动点射线问题时，先画草图标记两种极端位置，避免漏解。",
  "results": [
    {
      "questionNumber": 1,
      "type": "填空题",
      "questionSnippet": "题目简要题干与考点",
      "studentAnswer": "学生写在卷面上的答案或推导",
      "standardAnswer": "标准正确答案与解析",
      "box_2d": [120, 45, 290, 955],
      "status": "correct",
      "score": 10,
      "maxScore": 10,
      "mistakeReason": "",
      "keyInsight": "成功识别了等腰三角形三线合一定理"
    },
    {
      "questionNumber": 2,
      "type": "解答大题",
      "questionSnippet": "求动点P运动时间t的值",
      "studentAnswer": "学生写 t=5",
      "standardAnswer": "t=5 或 t=15（漏掉了射线反向延伸的第二种情况）",
      "box_2d": [310, 45, 680, 955],
      "status": "wrong",
      "score": 4,
      "maxScore": 10,
      "mistakeReason": "审题未注意‘射线’而非‘线段’，遗漏第二种分类讨论情况",
      "keyInsight": "题眼在‘射线’关键字，必须分点P在线段AB上与AB延长线上两类讨论",
      "stepByStepDeduction": "① 第一次列方程 t=5 推导正确；② 忽略了点P沿射线延伸反向运动的第二种可能；③ 步骤书写工整，但缺乏极端位置分类草图。"
    }
  ]
}`;
}

/**
 * POST /api/homework/batch-grade
 * 整页作业/试卷多题秒级识别与智能批改流水线
 * 注意：withUploadGuard 必须前置在 requireQuotaOrVip 之前，避免超限/非法文件误扣额度或漏过 413 守卫
 */
router.post('/homework/batch-grade', withUploadGuard(upload.single('image')), requireQuotaOrVip('homework'), async (req, res) => {
  try {
    const {
      profile_id = 'default',
      grade = '7_up',
      subject = '数学',
      student_name = '同学',
      model,
      chatModel,
      archive_thumb = ''
    } = req.body;

    const authCheck = resolveAuthorizedProfileId(req, profile_id);
    if (!authCheck.ok) {
      return res.status(authCheck.status || 403).json({ error: authCheck.error });
    }
    const targetPid = authCheck.profileId;

    const imageBuffer = req.file?.buffer;
    if (!imageBuffer) {
      return res.status(400).json({ error: '请上传整页作业或试卷照片' });
    }

    const detectedMime = detectImageFormat(imageBuffer);
    if (!detectedMime) {
      return res.status(400).json({ error: '上传文件不是有效的图片内容（二进制魔数校验失败），请重新拍摄或选择 JPEG/PNG/WebP 照片' });
    }
    const mimeType = detectedMime;

    const base64Image = imageBuffer.toString('base64');

    const boundaryRule = getCurriculumBoundaryRule(grade, subject);
    const stageFewShotJson = buildStageFewShotExample(grade);
    const prompt = `你是一位顶尖的中小学作业与试卷批阅特级教师。
请仔细识别并批改图片中包含的【所有作业/试卷题目】（支持手写演算、填空、选择、解答大题）。
学生姓名：【${student_name}】，学段年级：【${grade}】，学科：【${subject}】。
${boundaryRule}

【极其重要的核心批改准则】：
1. 【原卷红笔批阅标记最高优先级】：
   仔细观察卷面上是否有老师原批的红笔标记：
   - 凡是有老师打红勾（✓）、满分标记、或得分勾选的题目，说明在实际教学中已被老师判定为完全正确，必须输出 "status": "correct"，绝对严禁误判为错误！
   - 凡是有老师打红叉（✕）、扣分折线或圈出失分的题目，判定为 "wrong" 或 "partial"。
2. 【理科与几何数学严谨验算，杜绝幻觉】：
   - 对于几何图形拼接计算（如多个正方形拼成长方形）：必须严格先算出拼成后长方形的长与宽（如3个边长2cm的正方形排成一排，长=3×2=6cm，宽=2cm，周长=(6+2)×2=16cm），严禁凭直觉简单减边长导致计算错误！
3. 【选择题选项与数值必须一致】：
   - 选择题学生所选选项（如 "B" 或 "B. 16"）若对应正确答案数值，学生完全做对，必须判定为 "correct"，严禁把正确选项判定为 wrong！
4. 【status 与 mistakeReason 必须绝对自洽】：
   - 严禁在 mistakeReason 中写“学生选B实际正确/打勾表示正确/修正为正确”却在 status 中仍输出 "wrong"！只要判定学生做对了，status 必须且只能是 "correct"！

请逐题进行严格审阅批改，并必须严格输出如下 JSON 格式（不要有任何额外的开场白或解释代码块外的文字）：
${stageFewShotJson}

注意：
1. status 只能是 "correct"（正确）、"wrong"（错误）或 "partial"（部分对/步骤分）。
2. box_2d: 必须准确识别该题在原图中的外接矩形定位坐标 [ymin, xmin, ymax, xmax]，取值在 0 到 1000 整数之间，用于多题交互切片与画框。
3. stepByStepDeduction: 对有手写过程或错题，必须输出具体推导分步分析（第几步做对、第几步卡壳或符号遗漏、草稿演算建议），若完全正确且步骤简单可简述“步骤完整无误”。
4. 【逐题独立拆分】：必须将卷面上出现的每一道带题号的题目（如第10题、第11题、第12题等）独立拆分为 results 数组中的一个条目，严禁将多道不同题号的题目合并为一个，以便前端逐题画框切片与错题本精确归档！
5. 如果图片中没有找到题目或模糊无法看清，请在 summaryHeadline 中说明，并返回 results 为空数组。
6. 严格输出合法的 JSON 对象，便于机器解析。`;

    const contentsPayload = {
      contents: [{
        parts: [
          { inline_data: { mime_type: mimeType, data: base64Image } },
          { text: prompt }
        ]
      }],
      generationConfig: {
        temperature: 0.1,
        maxOutputTokens: 8192,
        responseMimeType: "application/json"
      }
    };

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

    const reqPreferredModel = model || chatModel || getReqHeader('x-preferred-model');
    // Auto-switch to vision model if requested model lacks vision capability (e.g. DeepSeek-V3, DeepSeek-V4-Pro)
    const isVisionCapable = reqPreferredModel && (
      reqPreferredModel.toLowerCase().includes('gemini') ||
      isOpenAiVisionModel(reqPreferredModel)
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

    const rawVisionModel = isVisionCapable ? reqPreferredModel : defaultVisionModel;
    const visionModel = resolveTieredModel(req, rawVisionModel, config.CHAT_MODEL || 'gemini-3.8-flash');

    const options = {
      method: 'POST',
      profileId: targetPid,
      headers: {
        'Content-Type': 'application/json',
        ...(clientHeaders['x-gemini-api-key'] ? { 'x-gemini-api-key': clientHeaders['x-gemini-api-key'] } : {}),
        ...(clientHeaders['x-deepseek-api-key'] ? { 'x-deepseek-api-key': clientHeaders['x-deepseek-api-key'] } : {}),
        ...(clientHeaders['x-deepseek-api-url'] ? { 'x-deepseek-api-url': clientHeaders['x-deepseek-api-url'] } : {}),
        ...(clientHeaders['x-siliconflow-api-key'] ? { 'x-siliconflow-api-key': clientHeaders['x-siliconflow-api-key'] } : {}),
        ...(clientHeaders['x-dashscope-api-key'] ? { 'x-dashscope-api-key': clientHeaders['x-dashscope-api-key'] } : {}),
        ...(clientHeaders['x-zhipu-api-key'] ? { 'x-zhipu-api-key': clientHeaders['x-zhipu-api-key'] } : {}),
        ...(clientHeaders['x-openai-api-key'] ? { 'x-openai-api-key': clientHeaders['x-openai-api-key'] } : {}),
        ...(clientHeaders['x-custom-api-url'] ? { 'x-custom-api-url': clientHeaders['x-custom-api-url'] } : {})
      },
      body: JSON.stringify(contentsPayload)
    };

    logger.info(`[HomeworkBatch] Calling vision model '${visionModel}' for student ${student_name}, profile ${targetPid}...`);
    const aiRes = await fetchWithKeyRotation(buildChatURL, options, 2, 35000, visionModel, false);
    
    if (!aiRes.ok) {
      const errText = await aiRes.text();
      logger.error('[HomeworkBatch] Model returned error:', errText);
      return res.status(502).json({ error: '批改模型响应失败，请稍后重试', details: process.env.NODE_ENV === 'development' ? errText : undefined });
    }

    const aiData = await aiRes.json();
    const replyText = extractLlmText(aiData);

    // Extract JSON block with resilient multi-tier parser
    let parsedData = extractAndParseJson(replyText);

    // If the model legitimately reported that no readable questions were identified on the image
    if (parsedData && Array.isArray(parsedData.results) && parsedData.results.length === 0) {
      logger.info(`[HomeworkBatch] Model legitimately reported 0 readable questions: ${parsedData.summaryHeadline}`);
      return res.json({
        success: true,
        studentName: student_name,
        totalCount: 0,
        correctCount: 0,
        wrongCount: 0,
        accuracyPct: 0,
        summaryHeadline: parsedData.summaryHeadline || '未识别到清晰卷面题目',
        teacherPraise: parsedData.teacherPraise || '',
        teacherAdvice: parsedData.teacherAdvice || '请重新正对试卷平铺拍摄，确保字迹清晰、光线均匀，以便进行精准的智能批改。',
        results: [],
        autoArchivedCount: 0
      });
    }

    let isFallbackPlaceholder = false;
    if (!parsedData || !Array.isArray(parsedData.results)) {
      isFallbackPlaceholder = true;
      logger.warn('[HomeworkBatch] JSON parser returned empty or invalid structure, raw reply sample:', replyText.substring(0, 300));
      // Fallback clean structured data (clean raw markdown fences from standardAnswer)
      const cleanReply = replyText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
      parsedData = {
        totalCount: 1,
        correctCount: 0,
        wrongCount: 1,
        accuracyPct: 0,
        summaryHeadline: '整卷作业已识别完成，请核对批注解析',
        teacherPraise: '完成作业态度认真！',
        teacherAdvice: '请对照答案认真订正推导步骤。',
        results: [{
          questionNumber: 1,
          type: '综合题',
          questionSnippet: '整页作业识别与解析',
          studentAnswer: '见卷面作答',
          standardAnswer: cleanReply || '请参考教师解析',
          status: 'partial',
          score: 5,
          maxScore: 10,
          mistakeReason: '需要核对具体计算与书写细节',
          keyInsight: '规范演算步骤，注意符号法则与代数恒等变形'
        }]
      };
    } else {
      const db = getSqliteDb();
      // Delegate to multi-tier deterministic arbitrator and anti-hallucination validator
      parsedData = await sanitizeAndArbitrateHomeworkResults(parsedData, { subject, grade, student_name }, db);
    }

    // Auto-archive wrong & partial-deduction questions to mistakes table if SQLite available
    const isSafeArchiveImg = (u) => (
      typeof u === 'string' &&
      u.length > 0 &&
      u.length <= 400 * 1024 &&
      /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=\s]+$/i.test(u.trim())
    );
    const safeArchiveThumb = isSafeArchiveImg(archive_thumb) ? archive_thumb.trim() : '';
    const db = getSqliteDb();
    let autoArchivedCount = 0;
    if (db && Array.isArray(parsedData.results)) {
      for (const item of parsedData.results) {
        const shouldArchive = item.status === 'wrong' || (item.status === 'partial' && !isFallbackPlaceholder);
        if (shouldArchive) {
          try {
            const queryText = `【整卷批改第${item.questionNumber}题】${item.questionSnippet || ''}`;
            const answerText = `【学生作答】：${item.studentAnswer || ''}\n【名师解析】：${item.standardAnswer || ''}\n【题眼破局】：${item.keyInsight || ''}`;
            const reasonText = item.mistakeReason || (item.status === 'partial' ? '解答步骤不完整/部分扣分' : '整页作业批改识别错误');
            const tagsText = `${subject},整页批改,${grade}`;
            // 优先保存单题图/前端四级压缩归档缩略图（<= 400KB），杜绝高清大图整卷归档丢失原图
            const rawItemImg = item.imageUrl || item.image_url || '';
            const safeItemImg = isSafeArchiveImg(rawItemImg)
              ? rawItemImg.trim()
              : (safeArchiveThumb || (base64Image && base64Image.length <= 400 * 1024 ? `data:${mimeType};base64,${base64Image}` : ''));
            const itemCropData = item.box_2d ? (typeof item.box_2d === 'object' ? JSON.stringify(item.box_2d) : String(item.box_2d)) : (item.cropData ? JSON.stringify(item.cropData) : '');

            await dbQueue.enqueue(() => db.run(
              'INSERT INTO mistakes (query, answer, grade, subject, source_info, reason, profile_id, tags, image_url, crop_data) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
              [
                encryptField(queryText),
                encryptField(answerText),
                grade,
                subject,
                JSON.stringify({ source: '整页作业秒批改', questionNumber: item.questionNumber }),
                encryptField(reasonText),
                targetPid,
                encryptField(tagsText),
                safeItemImg,
                itemCropData
              ]
            ));
            autoArchivedCount++;
          } catch (insertErr) {
            logger.warn('[HomeworkBatch] Insert mistake error:', insertErr.message);
          }
        }
      }
    }

    res.json({
      success: true,
      studentName: student_name,
      grade,
      subject,
      totalCount: parsedData.totalCount || parsedData.results?.length || 0,
      correctCount: parsedData.correctCount ?? 0,
      wrongCount: parsedData.wrongCount ?? 0,
      accuracyPct: parsedData.accuracyPct ?? 0,
      summaryHeadline: parsedData.summaryHeadline || '整卷批改完成',
      teacherPraise: parsedData.teacherPraise || '书写工整，态度积极！',
      teacherAdvice: parsedData.teacherAdvice || '复盘错题，攻克核心薄弱点。',
      autoArchivedCount,
      results: parsedData.results || []
    });
  } catch (err) {
    logger.error('[HomeworkBatch] Unexpected error:', err);
    res.status(500).json({ error: '批改处理异常', details: process.env.NODE_ENV === 'development' ? err.message : undefined });
  }
});

module.exports = router;
