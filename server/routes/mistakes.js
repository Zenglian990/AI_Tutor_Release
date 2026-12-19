const express = require('express');
const router = express.Router();
const { getSqliteDb } = require('../db/init');
const { NODE_ENV } = require('../config');
const logger = require('../services/logger');
const { encryptField, decryptField } = require('../utils/crypto');
const { fetchWithKeyRotation, buildChatURL } = require('../services/embedding');
const { extractClientAiHeaders } = require('../utils/aiHeaders');
const { extractLlmText } = require('../utils/jsonParser');
const { getCurriculumBoundaryRule } = require('../prompts/guidelines');
const { clampInt } = require('../utils/paramValidator');
const { resolveAuthorizedProfileId } = require('../middleware/auth');
const { requireQuotaOrVip } = require('../middleware/quota');
const dbQueue = require('../services/dbQueue');
const { pickSemesterVariantFallback, getSemesterFallbackPool } = require('../services/semesterFallbackBank');

const SYSTEM_ERROR_MISTAKE_PATTERNS = [
  /未检测到可用大模型\s*API\s*Key/i,
  /请点击右上角设置.*配置有效密钥/i,
  /系统报错|连接失败|ERR_UNAUTHORIZED|ERR_FORBIDDEN|ERR_DAILY_QUOTA_EXCEEDED/i
];

function isSafeMistakeImageUrl(url) {
  if (!url || typeof url !== 'string') return true;
  const trimmed = url.trim();
  if (!trimmed) return true;
  // 严控单图存储体积 <= 450KB，防止超大 Base64 撑爆容器 SQLite 内存库
  if (trimmed.length > 450 * 1024) return false;
  if (/^data:image\/(png|jpeg|jpg|webp|gif|bmp);base64,[A-Za-z0-9+/=\s]+$/i.test(trimmed)) return true;
  if (/^https:\/\/[^\s"'<>]+$/i.test(trimmed)) return true;
  return false;
}

function isSystemErrorContent(text) {
  if (!text || typeof text !== 'string') return false;
  return SYSTEM_ERROR_MISTAKE_PATTERNS.some(re => re.test(text));
}

/**
 * 将任意格式的错题 tags（字符串、字符串数组、对象数组或含脏串历史数据）双向规范化为干净的逗号分隔字符串，
 * 彻底杜绝非字符串透传至 SQLite 造成 #[object Object] 脏数据。
 */
function normalizeTagsToCsv(rawTags) {
  if (!rawTags) return '';
  const items = [];
  const pushOne = (val) => {
    if (val === null || val === undefined) return;
    if (Array.isArray(val)) {
      val.forEach(pushOne);
      return;
    }
    if (typeof val === 'object') {
      const candidate = val.label || val.name || val.tag || val.value || val.text || '';
      if (candidate && typeof candidate === 'string') pushOne(candidate);
      return;
    }
    const str = String(val).trim();
    if (!str) return;
    if ((str.startsWith('[') && str.endsWith(']')) || (str.startsWith('{') && str.endsWith('}'))) {
      try {
        const parsed = JSON.parse(str);
        pushOne(parsed);
        return;
      } catch {}
    }
    str.split(/[,，]/).forEach(part => {
      const cleaned = part.trim();
      if (!cleaned || /^\[object\s+[^\]]+\]$/i.test(cleaned)) return;
      if (!items.includes(cleaned)) items.push(cleaned);
    });
  };
  pushOne(rawTags);
  return items.join(',').slice(0, 200);
}

function getClientAiHeaders(req) {
  return {
    'Content-Type': 'application/json',
    ...extractClientAiHeaders(req)
  };
}

// GET /api/mistakes
router.get('/mistakes', async (req, res) => {
  try {
    const sqliteDb = getSqliteDb();
    if (!sqliteDb) return res.status(503).json({ error: "Database not ready" });
    const authCheck = resolveAuthorizedProfileId(req, req.query.profile_id || 'default');
    if (!authCheck.ok) return res.status(authCheck.status || 403).json({ error: authCheck.error });
    const profile_id = authCheck.profileId;
    // Pagination: default 200, clamped strictly to [1, 500]
    const limit = clampInt(req.query.limit, 200, 1, 500);
    const offset = clampInt(req.query.offset, 0, 0, 100000);
    const mistakes = await sqliteDb.all(
      'SELECT * FROM mistakes WHERE profile_id = ? ORDER BY timestamp DESC LIMIT ? OFFSET ?',
      [profile_id, limit, offset]
    );
    const decryptedMistakes = mistakes.map(m => ({
      ...m,
      query: decryptField(m.query),
      answer: decryptField(m.answer),
      reason: decryptField(m.reason),
      tags: normalizeTagsToCsv(decryptField(m.tags || ''))
    }));
    res.json(decryptedMistakes);
  } catch (e) {
    res.status(500).json({ error: "获取错题失败", details: NODE_ENV === 'development' ? e.message : undefined });
  }
});

// POST /api/mistakes/mark
router.post('/mistakes/mark', async (req, res) => {
  try {
    const sqliteDb = getSqliteDb();
    if (!sqliteDb) return res.status(503).json({ error: "Database not ready" });
    const { query, answer, grade, subject, profile_id, source_info, tags, reason, image_url, crop_data } = req.body;
    if (!query || !answer) return res.status(400).json({ error: "Missing query or answer" });

    // 防止系统报错提示被误收进错题本污染学情
    if (isSystemErrorContent(answer)) {
      return res.status(400).json({ error: "系统错误提示不可收录为错题，请先恢复 AI 服务并完成解题后再标记" });
    }

    // 防止存储型 XSS：严禁 javascript: / data:text/html / data:image/svg+xml
    if (image_url && !isSafeMistakeImageUrl(image_url)) {
      return res.status(400).json({ error: "非法的错题图片链接或不支持的图片格式" });
    }

    const authCheck = resolveAuthorizedProfileId(req, profile_id);
    if (!authCheck.ok) return res.status(authCheck.status || 403).json({ error: authCheck.error });
    const targetPid = authCheck.profileId;

    let sourceInfoStr = '[]';
    if (source_info) {
      if (typeof source_info === 'string') {
        sourceInfoStr = source_info;
      } else {
        sourceInfoStr = JSON.stringify(source_info);
      }
    }

    const mistakeReason = reason || '用户自主标记';
    const cleanTagsCsv = normalizeTagsToCsv(tags);
    const cropDataStr = crop_data ? (typeof crop_data === 'object' ? JSON.stringify(crop_data) : String(crop_data)) : '';
    const result = await dbQueue.enqueue(() => sqliteDb.run(
      'INSERT INTO mistakes (query, answer, grade, subject, source_info, reason, profile_id, tags, image_url, crop_data) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [
        encryptField(String(query)),
        encryptField(String(answer)),
        grade || 'unknown',
        subject || 'unknown',
        sourceInfoStr,
        encryptField(String(mistakeReason)),
        targetPid,
        encryptField(cleanTagsCsv),
        image_url ? String(image_url).trim() : '',
        cropDataStr
      ]
    ));
    res.json({ success: true, id: result.lastID });
  } catch (e) {
    logger.error("Mark mistake error:", e);
    res.status(500).json({ error: "Failed to mark mistake" });
  }
});

// PATCH /api/mistakes/:id/reason
router.patch('/mistakes/:id/reason', async (req, res) => {
  try {
    const sqliteDb = getSqliteDb();
    if (!sqliteDb) return res.status(503).json({ error: "Database not ready" });
    const { reason, tags, profile_id } = req.body;
    const { id } = req.params;
    const authCheck = resolveAuthorizedProfileId(req, profile_id || req.query.profile_id);
    if (!authCheck.ok) return res.status(authCheck.status || 403).json({ error: authCheck.error });
    const cleanTagsCsv = normalizeTagsToCsv(tags);
    const result = await dbQueue.enqueue(() => sqliteDb.run(
      'UPDATE mistakes SET reason = ?, tags = ? WHERE id = ? AND profile_id = ?',
      [encryptField(String(reason || '用户自主标记')), encryptField(cleanTagsCsv), id, authCheck.profileId]
    ));
    if (result.changes === 0) return res.status(404).json({ error: "错题未找到或无权修改" });
    res.json({ success: true });
  } catch (e) {
    logger.error("Update mistake reason error:", e);
    res.status(500).json({ error: "Failed to update reason" });
  }
});

// DELETE /api/mistakes/:id
router.delete('/mistakes/:id', async (req, res) => {
  try {
    const sqliteDb = getSqliteDb();
    if (!sqliteDb) return res.status(503).json({ error: "Database not ready" });
    const { profile_id } = req.query;
    if (!profile_id) return res.status(400).json({ error: "Missing profile_id" });
    const authCheck = resolveAuthorizedProfileId(req, profile_id);
    if (!authCheck.ok) return res.status(authCheck.status || 403).json({ error: authCheck.error });
    const result = await dbQueue.enqueue(() => sqliteDb.run(
      'DELETE FROM mistakes WHERE id = ? AND profile_id = ?',
      [req.params.id, authCheck.profileId]
    ));
    if (result.changes === 0) return res.status(404).json({ error: "错题未找到或无权删除" });
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: "删除错题失败", details: NODE_ENV === 'development' ? e.message : undefined });
  }
});

// GET /api/mistakes/review-challenge — spaced repetition review
router.get('/mistakes/review-challenge', requireQuotaOrVip('mistake_review'), async (req, res) => {
  try {
    const sqliteDb = getSqliteDb();
    if (!sqliteDb) return res.status(503).json({ error: "Database not ready" });
    const { profile_id = 'default', grade = 'unknown', subject = '' } = req.query;
    const authCheck = resolveAuthorizedProfileId(req, profile_id);
    if (!authCheck.ok) return res.status(authCheck.status || 403).json({ error: authCheck.error });
    const targetPid = authCheck.profileId;

    let reviewSQL = `
      SELECT * FROM mistakes
      WHERE profile_id = ?
      AND datetime(COALESCE(next_review_date, '1970-01-01')) <= datetime('now')
    `;
    const reviewParams = [targetPid];
    if (grade && grade !== 'unknown') {
      reviewSQL += ` AND grade = ?`;
      reviewParams.push(grade);
    }
    const cleanReqSubject = String(subject || '').trim();
    if (cleanReqSubject && cleanReqSubject !== 'unknown' && cleanReqSubject !== '全部学科') {
      reviewSQL += ` AND (subject = ? OR subject IS NULL OR subject = '' OR subject = 'unknown')`;
      reviewParams.push(cleanReqSubject);
    }
    reviewSQL += ` ORDER BY next_review_date ASC LIMIT 1`;

    const row = await sqliteDb.get(reviewSQL, reviewParams);
    if (!row) return res.json({ challenge: null });

    const decryptedQuery = decryptField(row.query);
    const decryptedAnswer = decryptField(row.answer);


    const prompt = `你是一位专属私教。学生在之前的学习中遇到了一道错题：
【错题原题/问题】：${decryptedQuery}
【当时AI的解答】：${decryptedAnswer}

根据艾宾浩斯遗忘曲线，今天需要对该知识点进行复测。
请你以老师的口吻，出一道【变式题】（考察同样的知识点，但数字或情景不同），主动向学生发起挑战！
绝对不要直接给出变式题的答案！要循循善诱，鼓励学生在输入框里回答。语气要符合【${grade}】的特点。`;

    let challengeText = '';
    try {
      const response = await fetchWithKeyRotation(buildChatURL, {
        method: 'POST',
        profileId: targetPid,
        totalBudgetMs: 35000,
        headers: getClientAiHeaders(req),
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.7 }
        })
      }, 3, 22000);

      const data = await response.json();
      challengeText = extractLlmText(data);
    } catch (llmErr) {
      logger.warn(`[ReviewChallenge] 上游模型瞬时异常，无缝回退本学期母题复测: ${llmErr?.message || llmErr}`);
    }

    if (challengeText && challengeText.trim()) {
      return res.json({ challenge: challengeText, original_mistake_id: row.id });
    }

    const fallbackGrade = row.grade || (grade && grade !== 'unknown' ? grade : '7_up');
    const rowSubj = (row.subject && row.subject !== 'unknown') ? row.subject : '';
    const fallbackSubject = rowSubj || (cleanReqSubject && cleanReqSubject !== 'unknown' ? cleanReqSubject : '数学');
    const fb = pickSemesterVariantFallback(fallbackGrade, fallbackSubject, decryptedQuery);
    const fallbackChallenge = fb
      ? `🎯 **今日艾宾浩斯巩固挑战（同步母题保底）**\n\n之前我们在类似考点卡壳过，现在来试着独立拿下这道同册经典题吧：\n\n${fb.question}\n\n💡 先在草稿纸上圈出已知条件，把你的第一步思路发给老师！`
      : `🎯 **今日错题复测挑战**\n\n还记得上次这道错题吗？试着不看答案，用自己的话把第一步解题思路写出来：\n\n${decryptedQuery}`;
    res.json({ challenge: fallbackChallenge, original_mistake_id: row.id, engine: 'semester-fallback', is_fallback: true });
  } catch (e) {
    logger.error("Review challenge error:", e);
    res.status(500).json({ error: "获取复测挑战失败" });
  }
});

// POST /api/mistakes/review-feedback — FSRS next-gen spaced repetition feedback (with SM-2 backward compatibility)
router.post('/mistakes/review-feedback', async (req, res) => {
  try {
    const sqliteDb = getSqliteDb();
    if (!sqliteDb) return res.status(503).json({ error: "Database not ready" });
    const { mistake_id, quality, rating } = req.body;

    if (!mistake_id || (quality === undefined && rating === undefined)) {
      return res.status(400).json({ error: "Missing parameters" });
    }

    if (quality !== undefined && (!Number.isInteger(quality) || quality < 0 || quality > 5)) {
      return res.status(400).json({ error: "quality must be an integer 0-5" });
    }
    if (rating !== undefined && (!Number.isInteger(rating) || rating < 1 || rating > 4)) {
      return res.status(400).json({ error: "rating must be an integer 1-4" });
    }

    const authCheck = resolveAuthorizedProfileId(req, req.body.profile_id || req.query.profile_id);
    if (!authCheck.ok) return res.status(authCheck.status || 403).json({ error: authCheck.error });

    const mistake = await sqliteDb.get(
      `SELECT review_count, easiness_factor, last_interval, stability, difficulty, fsrs_state, last_reviewed_at, timestamp FROM mistakes WHERE id = ? AND profile_id = ?`, 
      [mistake_id, authCheck.profileId]
    );
    if (!mistake) return res.status(404).json({ error: "Mistake not found" });

    const refTime = mistake.last_reviewed_at || mistake.timestamp;
    const elapsedDays = refTime ? Math.max(0, (Date.now() - new Date(refTime).getTime()) / (24 * 60 * 60 * 1000)) : 0;

    const { calculateFSRS } = require('../utils/fsrs');
    const fsrsResult = calculateFSRS(
      rating !== undefined ? rating : quality,
      {
        review_count: mistake.review_count || 0,
        stability: mistake.stability,
        difficulty: mistake.difficulty,
        last_interval: mistake.last_interval || 0,
        easiness_factor: mistake.easiness_factor || 2.5,
        days_elapsed: Number.isFinite(elapsedDays) ? elapsedDays : 0
      }
    );

    await dbQueue.enqueue(() => sqliteDb.run(
      `UPDATE mistakes SET 
         review_count = ?, 
         stability = ?, 
         difficulty = ?, 
         fsrs_state = ?, 
         next_review_date = datetime('now', '+' || ? || ' days'), 
         last_interval = ?,
         last_reviewed_at = datetime('now')
       WHERE id = ? AND profile_id = ?`,
      [
        fsrsResult.review_count, 
        fsrsResult.stability, 
        fsrsResult.difficulty, 
        fsrsResult.state, 
        fsrsResult.interval, 
        fsrsResult.interval, 
        mistake_id,
        authCheck.profileId
      ]
    ));

    res.json({ 
      success: true, 
      next_interval_days: fsrsResult.interval,
      stability: fsrsResult.stability,
      difficulty: fsrsResult.difficulty,
      retrievability: fsrsResult.retrievability,
      algorithm: 'FSRS-v4.5'
    });
  } catch (e) {
    logger.error("Review feedback error:", e);
    res.status(500).json({ error: "提交反馈失败" });
  }
});

// PUT /api/mistakes/:id/tags
router.put('/mistakes/:id/tags', async (req, res) => {
  try {
    const sqliteDb = getSqliteDb();
    if (!sqliteDb) return res.status(503).json({ error: "Database not ready" });
    const { tags } = req.body;
    const { profile_id } = req.query;
    if (!profile_id) return res.status(400).json({ error: "Missing profile_id" });
    const authCheck = resolveAuthorizedProfileId(req, profile_id);
    if (!authCheck.ok) return res.status(authCheck.status || 403).json({ error: authCheck.error });

    const tagsStr = normalizeTagsToCsv(tags);

    if (tagsStr.length > 200) {
      return res.status(400).json({ error: "标签内容过长，不能超过 200 个字符" });
    }

    await dbQueue.enqueue(() => sqliteDb.run(
      'UPDATE mistakes SET tags = ? WHERE id = ? AND profile_id = ?',
      [encryptField(tagsStr), req.params.id, authCheck.profileId]
    ));
    res.json({ success: true, tags: tagsStr });
  } catch (e) {
    logger.error("Update mistake tags error:", e);
    res.status(500).json({ error: "Failed to update tags" });
  }
});

// POST /api/mistakes/generate-variants
// 对标作业帮/小猿：针对一道题目的考点生成举一反三的“同类母题巩固”与“变式拔高”
router.post('/mistakes/generate-variants', requireQuotaOrVip('mistake_variants'), async (req, res) => {
  try {
    const { question, answer, grade = '7_up', subject = '数学' } = req.body;
    if (!question) {
      return res.status(400).json({ error: "Missing original question" });
    }

    const { extractAndParseJson } = require('../utils/jsonParser');
    const { getCrossGradeRootCause } = require('../services/knowledgeGraph');
    const {
      lookupCanonicalQuestion,
      buildCanonicalGradeSql,
      isCleanInScopeCanonicalQuestion
    } = require('../services/canonicalQuestions');
    const rootCauseDiagnosis = getCrossGradeRootCause(question, subject, grade);

    // ---- 0. 优先检索 39,114 权威真题与教材母题库 (0 幻觉确定性锚定 + 严格学段分册隔离) ----
    const sqliteDb = getSqliteDb();
    if (sqliteDb) {
      try {
        const matchedCanonical = await lookupCanonicalQuestion(question, grade, subject, sqliteDb);
        const excludeId = matchedCanonical?.canonical?.id || 0;
        const targetChapter = matchedCanonical?.canonical?.chapter || '';
        const conceptName = rootCauseDiagnosis?.currentNode?.name || '';
        const { sql: gradeSql, params: gradeParams } = buildCanonicalGradeSql(grade, subject);

        let candidates = [];
        if (targetChapter) {
          const byChapter = await sqliteDb.all(
            `SELECT * FROM canonical_questions 
             WHERE id != ? AND subject = ? AND ${gradeSql} AND chapter = ? 
             ORDER BY id ASC LIMIT 12`,
            [excludeId, subject, ...gradeParams, targetChapter]
          );
          candidates = byChapter.filter(c => isCleanInScopeCanonicalQuestion(c, grade, subject));
        }

        if (candidates.length < 2 && conceptName) {
          const cleanConcept = conceptName.replace(/[\(（].*?[\)）]/g, '').slice(0, 6);
          if (cleanConcept.length >= 2) {
            const moreByConcept = await sqliteDb.all(
              `SELECT * FROM canonical_questions 
               WHERE id != ? AND subject = ? AND ${gradeSql} AND (question LIKE ? OR chapter LIKE ? OR key_insight LIKE ?) 
               LIMIT 12`,
              [excludeId, subject, ...gradeParams, `%${cleanConcept}%`, `%${cleanConcept}%`, `%${cleanConcept}%`]
            );
            candidates = candidates.concat(
              moreByConcept.filter(c => isCleanInScopeCanonicalQuestion(c, grade, subject) && !candidates.some(existing => existing.id === c.id))
            );
          }
        }

        if (candidates.length < 2) {
          const keyTerms = (question.match(/(?:勾股定理|直角三角形|一元二次方程|判别式|顶点坐标|二次函数|相似三角形|长方形|正方形|周长|面积|鸡兔同笼|植树|压强|浮力|密度|欧姆定律|质量守恒|化学方程式|绝对值|因式分解|平行四边形|角平分线|等腰三角形)/g) || []);
          for (const term of keyTerms) {
            if (candidates.length >= 2) break;
            const moreByTerm = await sqliteDb.all(
              `SELECT * FROM canonical_questions 
               WHERE id != ? AND subject = ? AND ${gradeSql} AND question LIKE ? 
               LIMIT 12`,
              [excludeId, subject, ...gradeParams, `%${term}%`]
            );
            for (const m of moreByTerm) {
              if (!isCleanInScopeCanonicalQuestion(m, grade, subject)) continue;
              if (!candidates.some(c => c.id === m.id)) {
                candidates.push(m);
                if (candidates.length >= 2) break;
              }
            }
          }
        }

        if (candidates.length >= 2) {
          const q1 = candidates[0];
          const q2 = candidates[1];
          const formatVariant = (item, type, tag, defaultHint) => ({
            type,
            tag,
            question: item.question + (item.options && item.options.trim() ? `\n${item.options}` : ''),
            hint: item.key_insight || defaultHint,
            answer: item.standard_answer,
            analysis: item.analysis,
            source: item.source || '人教版核心教材与考点真题',
            is_canonical: true
          });

          logger.info(`[GenerateVariants] Grounded 2 authentic variants from canonical bank for "${question.slice(0, 20)}..." (IDs: ${q1.id}, ${q2.id})`);
          return res.json({
            success: true,
            data: {
              core_knowledge: rootCauseDiagnosis?.currentNode?.name || q1.chapter || "人教版核心真题变式",
              grounded_source: "canonical_questions_39114",
              prerequisite_root_cause: rootCauseDiagnosis,
              variants: [
                formatVariant(q1, 'consolidation', '同类巩固', '紧扣本题核心模型与公式，列出已知条件求解。'),
                formatVariant(q2, 'advanced', '避坑拔高', '注意隐藏条件与审题陷阱，严密书写推导步骤。')
              ]
            }
          });
        }
      } catch (dbErr) {
        logger.warn('[Variants] Error querying canonical questions bank:', dbErr.message);
      }
    }

    // ---- 1. 若题库无足量精准匹配题，优雅降级至特级名师 LLM 深度合成 ----
    const boundaryRule = getCurriculumBoundaryRule(grade, subject);
    const prompt = `你是一位专注于 K-12 教学体系的中国特级教师。学生刚刚学习或答错了一道题目：
【原题内容】：${question}
${answer ? `【原题解答/分析】：${answer.slice(0, 1000)}` : ''}
【学生年级】：${grade}，【学科】：${subject}
${boundaryRule}
${rootCauseDiagnosis && rootCauseDiagnosis.hasCrossGradeGap ? `【知识图谱深层根因洞察】：该题前置基石漏洞可能位于【${rootCauseDiagnosis.rootCauseNode.name}】(${rootCauseDiagnosis.rootCauseNode.grade})，请在思路点拨中融入对底层基石的启发。` : ''}

为了帮助学生彻底掌握该题背后的考点与解题思想，实现“做一题、通一类”，请你根据题眼与认知规律，为学生量身定制 2 道【举一反三·变式题】：
1. 变式题一（母题巩固题）：
   - 考查相同核心知识点/公式/定理。
   - 改变题目中的数值、物体、背景或图文表述，题型基本保持一致，帮助学生巩固最基础的解题模型。
2. 变式题二（避坑拔高题）：
   - 考点略作延展或设置学生最容易踩的典型陷阱（例如增加干扰条件、隐藏隐含条件、多解情况等）。
   - 激发深入思考，检验学生是否真正吃透解题本质而非死记硬背。

【必须严格输出纯 JSON 格式，不要包含任何 markdown 代码块外部文字】：
{
  "core_knowledge": "本题核心考点与题眼简述（如：一元一次方程的应用-追及问题）",
  "variants": [
    {
      "type": "consolidation",
      "tag": "同类巩固",
      "question": "完整的变式题一题目内容（支持 LaTeX 数学公式，使用 \\\\( ... \\\\) 行内公式）",
      "hint": "思路点拨（一两句话启发，不直接给答案）",
      "answer": "标准答案及最终数值或选项",
      "analysis": "标准名师分步解析与避坑提示"
    },
    {
      "type": "advanced",
      "tag": "避坑拔高",
      "question": "完整的变式题二题目内容（支持 LaTeX 数学公式）",
      "hint": "思路点拨（注意审题陷阱）",
      "answer": "标准答案及最终数值或选项",
      "analysis": "标准名师分步解析与思维升华"
    }
  ]
}`;

    let parsed = null;
    try {
      const response = await fetchWithKeyRotation(buildChatURL, {
        method: 'POST',
        profileId: req.auth?.activeProfileId || 'default',
        headers: getClientAiHeaders(req),
        totalBudgetMs: 38000,
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.4,
            maxOutputTokens: 4096,
            responseMimeType: 'application/json',
            thinkingConfig: { thinkingBudget: 0 }
          }
        })
      }, 4, 24000);

      const data = await response.json();
      const rawText = extractLlmText(data);
      parsed = extractAndParseJson(rawText);
    } catch (llmErr) {
      logger.warn(`[GenerateVariants] 上游模型瞬时拥塞/异常，切换本学期零超纲母题库无缝降级: ${llmErr?.message || llmErr}`);
    }

    if (parsed && Array.isArray(parsed.variants) && parsed.variants.length > 0) {
      parsed.prerequisite_root_cause = rootCauseDiagnosis;
      return res.json({ success: true, data: parsed });
    }

    // 优雅降级：直接复用 semesterFallbackBank.getSemesterFallbackPool 抽取本学期零超纲母题（杜绝重复代码与跨科串题）
    let semesterPool = [];
    try {
      semesterPool = getSemesterFallbackPool(grade, subject) || [];
    } catch {}

    const fallbackVariants = [];
    if (semesterPool.length > 0) {
      const pickItem = (item, type, tag, defaultHint) => {
        const opts = Array.isArray(item.options) && item.options.length > 0 ? `\n${item.options.join('  ')}` : '';
        return {
          type,
          tag,
          question: `${item.question || ''}${opts}`,
          hint: defaultHint,
          answer: item.answer || '详见名师解析',
          analysis: item.explanation || '紧扣本学期核心教材概念与公式逐步推导。',
          source: '人教版同步本学期离线母题库（高峰防抖护航）',
          is_fallback: true
        };
      };
      // 按原题文本做确定性哈希偏移，避免每次抽到同一道题
      const seedOffset = Array.from(String(question || '')).reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
      const idx1 = seedOffset % semesterPool.length;
      const idx2 = (idx1 + 1) % semesterPool.length;
      fallbackVariants.push(pickItem(semesterPool[idx1], 'consolidation', '同类巩固', '先圈出已知条件与对应公式，一步步规范列式。'));
      if (semesterPool.length > 1) {
        fallbackVariants.push(pickItem(semesterPool[idx2], 'advanced', '避坑拔高', '注意隐含条件与单位/符号变换，做完代回检验。'));
      }
    }

    if (fallbackVariants.length === 0) {
      fallbackVariants.push({
        type: "consolidation",
        tag: "同类巩固",
        question: `【针对原题知识点的强化练习】请根据原题原理计算：如果将关键条件稍作调整，原题的结论应如何变化？`,
        hint: "紧扣原题解题步骤第一步，列出关键对应关系。",
        answer: "请先独立推导",
        analysis: "同类题重在检验解题步骤与公式记忆的准确性。",
        is_fallback: true
      });
    }

    return res.json({
      success: true,
      data: {
        core_knowledge: rootCauseDiagnosis?.currentNode?.name || `${subject || '学科'}本学期核心母题巩固`,
        grounded_source: 'semester_fallback_bank',
        is_fallback: true,
        prerequisite_root_cause: rootCauseDiagnosis,
        variants: fallbackVariants
      }
    });
  } catch (e) {
    logger.error("Generate variants error:", e);
    res.status(500).json({ error: "生成变式题失败，请稍后重试" });
  }
});

// POST /api/mistakes/check-variant-answer
// 评判学生的变式题答案，提供即时名师反馈与得分奖励
router.post('/mistakes/check-variant-answer', requireQuotaOrVip('check_variant'), async (req, res) => {
  try {
    const { question, standard_answer, student_answer, grade = '7_up', is_foundation = false } = req.body;
    if (!question || !student_answer) {
      return res.status(400).json({ error: "Missing question or student answer" });
    }

    const { extractAndParseJson } = require('../utils/jsonParser');
    const { areAlgebraicallyEquivalent } = require('../utils/mathCAS');

    // Neuro-Symbolic CAS Fast-Path: If algebraically equivalent, guarantee 100% correct
    if (standard_answer && areAlgebraicallyEquivalent(student_answer, standard_answer)) {
      return res.json({
        success: true,
        feedback: {
          is_correct: true,
          rating: 'excellent',
          score_earned: is_foundation ? 25 : 20,
          cas_verified: true,
          is_foundation_cleared: !!is_foundation,
          comment: is_foundation
            ? '🎉 太棒了！经神经符号 CAS 精确验算，底层基石漏洞已打通！现在回到主考点，势如破竹！'
            : '🎉 太棒了！经神经符号 CAS 引擎精确验算，你的推导与标准答案完全代数等价！',
          detailed_step: `你的表达式【${student_answer}】与参考答案【${standard_answer}】在代数恒等性上完全一致。`
        }
      });
    }

    const prompt = `你是一位耐心的名师，正在为学生实时批改${is_foundation ? '底层知识点基石自测题' : '变式巩固题'}：
【题目】：${question}
【标准参考答案】：${standard_answer || '依据常规解题推导'}
【学生的作答内容】：${student_answer}
【学生年级】：${grade}

请快速判断学生作答是否正确，并给出鼓舞人心的评价：
【必须严格输出纯 JSON 格式】：
{
  "is_correct": true, // 布尔值：true为完全正确，false为错误或不完整
  "rating": "excellent", // "excellent" (满分/全对) | "good" (思路对但有小瑕疵) | "need_retry" (错误/未做对)
  "score_earned": 20, // 奖励经验积分 0-25
  "comment": "简短的名师评语（50字以内，热情鼓励、指明亮点或指出卡点）",
  "detailed_step": "简要的分步核对过程"
}`;

    let parsed = null;
    try {
      const response = await fetchWithKeyRotation(buildChatURL, {
        method: 'POST',
        profileId: req.auth?.activeProfileId || 'default',
        totalBudgetMs: 32000,
        headers: getClientAiHeaders(req),
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.2,
            maxOutputTokens: 512,
            responseMimeType: 'application/json',
            thinkingConfig: { thinkingBudget: 0 }
          }
        })
      }, 3, 20000);

      const data = await response.json();
      const rawText = extractLlmText(data);
      parsed = extractAndParseJson(rawText);
    } catch (llmErr) {
      logger.warn(`[CheckVariantAnswer] 上游模型瞬时异常，启用保守归一化核对降级: ${llmErr?.message || llmErr}`);
    }

    if (parsed && typeof parsed.is_correct === 'boolean') {
      if (is_foundation && parsed.is_correct) {
        parsed.is_foundation_cleared = true;
      }
      return res.json({ success: true, feedback: parsed });
    }

    // 严禁在 AI 批改输出解析失败时盲判“全对”：做保守文本归一化核对，未精确匹配则诚实要求复查
    const norm = (s) => String(s || '').replace(/[\s，。、；;：:（）()【】\[\]$]/g, '').toLowerCase();
    const exactMatched = Boolean(standard_answer && norm(student_answer) && norm(student_answer) === norm(standard_answer));
    return res.json({
      success: true,
      feedback: {
        is_correct: exactMatched,
        rating: exactMatched ? 'excellent' : 'need_retry',
        score_earned: exactMatched ? (is_foundation ? 25 : 20) : 0,
        is_foundation_cleared: exactMatched && !!is_foundation,
        parse_fallback: !exactMatched,
        comment: exactMatched
          ? '你的作答与参考答案核心结果完全一致！'
          : 'AI 批改未能自动确认你的推导过程，请对照下方参考解析自查关键步骤，或补充完整步骤后重试。',
        detailed_step: standard_answer ? `参考标准答案：${standard_answer}` : '请核对关键公式与计算步骤。'
      }
    });
  } catch (e) {
    logger.error("Check variant answer error:", e);
    res.status(500).json({ error: "批改变式题失败" });
  }
});

// POST /api/mistakes/diagnose-prerequisite
// 单独针对错题或考点进行跨学期知识漏洞根因穿透诊断
router.post('/mistakes/diagnose-prerequisite', (req, res) => {
  try {
    const { question, grade = '7_up', subject = '数学', tags = [] } = req.body;
    if (!question) {
      return res.status(400).json({ error: "Missing question" });
    }
    const { getCrossGradeRootCause } = require('../services/knowledgeGraph');
    const diagnosis = getCrossGradeRootCause(question, subject, grade, tags);
    res.json({ success: true, data: diagnosis });
  } catch (e) {
    logger.error("Diagnose prerequisite error:", e);
    res.status(500).json({ error: "根因溯源诊断失败" });
  }
});

module.exports = router;
