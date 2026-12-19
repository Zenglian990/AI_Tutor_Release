const express = require('express');
const router = express.Router();
const { getChapters } = require('../utils/dataLoader');
const { getSqliteDb } = require('../db/init');
const { NODE_ENV } = require('../config');
const { resolveAuthorizedProfileId } = require('../middleware/auth');
const logger = require('../services/logger');
const { fetchWithKeyRotation, buildChatURL } = require('../services/embedding');
const { extractClientAiHeaders } = require('../utils/aiHeaders');
const { extractAndParseJson, extractLlmText } = require('../utils/jsonParser');
const { formatGradeName, getCurriculumBoundaryRule } = require('../prompts/guidelines');
const { buildSemesterQuizFallback } = require('../services/semesterFallbackBank');
const { requireQuotaOrVip } = require('../middleware/quota');
const dbQueue = require('../services/dbQueue');

// 同教材章节 30 分钟短时测验缓存：命中免 LLM 计费且毫秒返回，同时封堵无限刷题盗刷漏洞
const CHAPTER_QUIZ_CACHE = new Map();
const CHAPTER_QUIZ_CACHE_TTL_MS = 30 * 60 * 1000;
const CHAPTER_QUIZ_CACHE_MAX = 200;

const SUBJECT_CHAPTER_ALIASES = {
  '思想政治': '道德与法治',
  '政治': '道德与法治',
  '道法': '道德与法治',
  '生物学': '生物'
};

function resolveChapterSubject(rawSubject) {
  const s = String(rawSubject || '').trim();
  if (!s) return '数学';
  return SUBJECT_CHAPTER_ALIASES[s] || s;
}

// GET /api/chapters
router.get('/chapters', async (req, res) => {
  try {
    const grade = req.query.grade;
    const rawSubject = req.query.subject || '数学';
    const subject = resolveChapterSubject(rawSubject);
    const authCheck = resolveAuthorizedProfileId(req, req.query.profile_id || 'default');
    if (!authCheck.ok) return res.status(authCheck.status || 403).json({ error: authCheck.error });
    const profile_id = authCheck.profileId;
    const edition = req.query.edition;

    // Do not apply a default grade — return empty list if grade is unspecified
    // to prevent showing wrong grade content to uninitialised profiles.
    if (!grade) {
      logger.info('No grade provided, returning empty chapters');
      return res.json({ chapters: [] });
    }

    const TEXTBOOK_CHAPTERS = await getChapters();
    const key = edition ? `${grade}_${edition}` : grade;
    const gradeChapters = TEXTBOOK_CHAPTERS[key] || TEXTBOOK_CHAPTERS[grade] || {};
    const list = gradeChapters[rawSubject] || gradeChapters[subject] || [];
    logger.info(`[DEBUG] grade=${grade}, subject=${rawSubject}->${subject}, edition=${edition}, key=${key}, list.length=${list.length}`);

    let progressMap = {};
    const sqliteDb = getSqliteDb();
    if (sqliteDb) {
      const subjectCandidates = Array.from(new Set([rawSubject, subject]));
      const placeholders = subjectCandidates.map(() => '?').join(', ');
      const rows = await sqliteDb.all(
        `SELECT chapter_id, status, progress_pct FROM profile_progress WHERE profile_id = ? AND grade = ? AND subject IN (${placeholders})`,
        [profile_id, grade, ...subjectCandidates]
      );
      for (const r of rows) {
        progressMap[r.chapter_id] = { status: r.status, progress_pct: r.progress_pct };
      }
    }

    const enrichedList = list.map(c => {
      const prog = progressMap[c.id] || { status: 'not_started', progress_pct: 0 };
      return { ...c, ...prog };
    });

    res.json({ chapters: enrichedList });
  } catch (e) {
    logger.error("Failed to fetch chapters with progress:", e);
    res.status(500).json({ error: "获取章节地图失败" });
  }
});

// POST /api/chapters/update-progress
router.post('/chapters/update-progress', async (req, res) => {
  try {
    const sqliteDb = getSqliteDb();
    if (!sqliteDb) return res.status(503).json({ error: "Database not ready" });
    const { profile_id, grade, subject, chapter_id, status, progress_pct } = req.body || {};
    if (!profile_id || !grade || !subject || !chapter_id || !status) {
      return res.status(400).json({ error: "Missing required fields" });
    }
    const allowedStatuses = new Set(['not_started', 'in_progress', 'completed']);
    const cleanStatus = String(status).trim();
    if (!allowedStatuses.has(cleanStatus)) {
      return res.status(400).json({ error: "Invalid status value" });
    }
    const cleanGrade = String(grade).trim().slice(0, 32);
    const cleanSubject = String(subject).trim().slice(0, 32);
    const cleanChapterId = String(chapter_id).trim().slice(0, 100);
    const parsedPct = Number(progress_pct);
    const safePct = Number.isFinite(parsedPct) ? Math.min(100, Math.max(0, Math.round(parsedPct))) : 0;

    const authCheck = resolveAuthorizedProfileId(req, profile_id);
    if (!authCheck.ok) return res.status(authCheck.status || 403).json({ error: authCheck.error });
    const targetPid = authCheck.profileId;

    await dbQueue.enqueue(() => sqliteDb.run(`
      INSERT INTO profile_progress (profile_id, grade, subject, chapter_id, status, progress_pct)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(profile_id, grade, subject, chapter_id)
      DO UPDATE SET status=excluded.status, progress_pct=excluded.progress_pct, updated_at=CURRENT_TIMESTAMP
    `, [targetPid, cleanGrade, cleanSubject, cleanChapterId, cleanStatus, safePct]));

    res.json({ success: true });
  } catch (e) {
    logger.error("Failed to update progress:", e);
    res.status(500).json({ error: "更新进度失败", details: NODE_ENV === 'development' ? e.message : undefined });
  }
});

// POST /api/chapters/quiz — 按当前年级、学科与章节动态生成 3 道真实通关选择题（补挂配额门禁 + 短时缓存防盗刷）
router.post('/chapters/quiz', requireQuotaOrVip('chapter_quiz'), async (req, res) => {
  try {
    const { grade = '7_up', subject = '数学', chapter_title = '本单元核心知识点' } = req.body || {};
    const safeGrade = String(grade || '7_up').trim().slice(0, 32);
    const safeSubject = String(subject || '数学').trim().slice(0, 32);
    const safeChapterTitle = String(chapter_title || '本单元核心知识点').trim().slice(0, 120);
    const cacheKey = `${safeGrade}|${safeSubject}|${safeChapterTitle}`;
    const cached = CHAPTER_QUIZ_CACHE.get(cacheKey);
    if (cached && Date.now() - cached.ts < CHAPTER_QUIZ_CACHE_TTL_MS) {
      return res.json({ success: true, engine: 'llm-chapter-quiz-cache', cached: true, questions: cached.questions });
    }
    const gradeLabel = formatGradeName(safeGrade);
    const gradeNum = parseInt(String(safeGrade).replace(/\D/g, ''), 10) || 7;
    const stageDesc = gradeNum <= 6
      ? '小学阶段（严禁出现初中/高中超纲概念，语言童趣直观）'
      : (gradeNum >= 10 ? '高中阶段（贴合新高考/必修选修核心考点与逻辑深度）' : '初中阶段（贴合人教版初中课标与中考要求）');

    const boundaryRule = getCurriculumBoundaryRule(safeGrade, safeSubject);
    const prompt = `请为【${gradeLabel} · ${safeSubject}】章节《${safeChapterTitle}》出 3 道高质量、紧扣教材的 4 选 1 单选题用于单元通关测评。
学段要求：${stageDesc}。
${boundaryRule}
严禁输出跨学段或与章节无关的题目！每题必须含 4 个清晰选项（不带 A./B. 前缀），correctIdx 为 0~3 整数，hint 为审题提示，explanation 为简明解析。
严格返回纯 JSON 数组（禁止 Markdown 代码块）：
[
  {
    "question": "题干内容",
    "options": ["选项1", "选项2", "选项3", "选项4"],
    "correctIdx": 0,
    "hint": "审题小提示",
    "explanation": "解析说明"
  }
]`;

    try {
      const response = await fetchWithKeyRotation(buildChatURL, {
        method: 'POST',
        profileId: req.auth?.activeProfileId || 'default',
        totalBudgetMs: 36000,
        headers: {
          'Content-Type': 'application/json',
          ...extractClientAiHeaders(req)
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.3,
            maxOutputTokens: 1024,
            responseMimeType: 'application/json',
            thinkingConfig: { thinkingBudget: 0 }
          }
        })
      }, 3, 25000);

      if (!response.ok) throw new Error(`Upstream status ${response.status}`);
      const data = await response.json();
      const rawText = extractLlmText(data);
      const parsed = extractAndParseJson(rawText);
      const list = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.questions) ? parsed.questions : null);
      if (list && list.length >= 2) {
        const sanitized = list.slice(0, 3).map((q, idx) => ({
          id: idx + 1,
          question: String(q.question || '').trim(),
          options: Array.isArray(q.options) && q.options.length >= 2 ? q.options.slice(0, 4).map(String) : ['A', 'B', 'C', 'D'],
          correctIdx: Math.max(0, Math.min(3, parseInt(q.correctIdx, 10) || 0)),
          hint: String(q.hint || '仔细读题，抓住关键词。'),
          explanation: String(q.explanation || '回顾本节核心概念即可得出正确答案。')
        })).filter(q => q.question.length > 0);
        if (sanitized.length >= 2) {
          if (CHAPTER_QUIZ_CACHE.size >= CHAPTER_QUIZ_CACHE_MAX) {
            const oldestKey = CHAPTER_QUIZ_CACHE.keys().next().value;
            if (oldestKey) CHAPTER_QUIZ_CACHE.delete(oldestKey);
          }
          CHAPTER_QUIZ_CACHE.set(cacheKey, { questions: sanitized, ts: Date.now() });
          return res.json({ success: true, engine: 'llm-chapter-quiz', questions: sanitized });
        }
      }
    } catch (llmErr) {
      logger.warn(`[ChapterQuiz] Dynamic LLM generation failed (${llmErr.message}), returning semester-locked fallback quiz.`);
    }

    const fallbackQuiz = buildSemesterQuizFallback(grade, subject, chapter_title, 3);
    return res.json({ success: true, engine: 'semester-fallback', is_fallback: true, questions: fallbackQuiz });
  } catch (e) {
    logger.error('Failed to generate chapter quiz:', e);
    return res.status(500).json({ error: '生成单元通关测评题失败' });
  }
});

module.exports = router;
