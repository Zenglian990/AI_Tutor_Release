const { getEmbedding } = require('./embedding');
const { getTable, getSqliteDb } = require('../db/init');
const { buildLanceDBWhereClause } = require('../prompts/guidelines');
const logger = require('./logger');

/**
 * Reciprocal Rank Fusion (RRF) to merge and rank vector and FTS results.
 * 
 * @param {Array} vectorResults 
 * @param {Array} ftsResults 
 * @param {number} k - Constant to tune the importance of ranks (default 60)
 * @returns {Array}
 */
function reciprocalRankFusion(vectorResults, ftsResults, k = 60) {
  const scoreMap = new Map();
  const docMap = new Map();

  const applyRRF = (results) => {
    results.forEach((doc, rank) => {
      // Use first 50 chars of text to avoid huge Map keys while still preventing false collisions
      const key = `${doc.source}_${doc.page}_${(doc.text || '').substring(0, 50)}`;
      docMap.set(key, doc);
      const score = scoreMap.get(key) || 0;
      scoreMap.set(key, score + (1 / (k + rank + 1)));
    });
  };

  applyRRF(vectorResults);
  applyRRF(ftsResults);

  // Sort by combined score descending
  const sortedKeys = [...scoreMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(entry => entry[0]);

  return sortedKeys.map(key => docMap.get(key));
}
/**
 * Basic Chinese/English query preprocessor for FTS.
 * Strips punctuation and common stop words to prevent low-recall FTS matches.
 */
function cleanQueryForFTS(query) {
  if (!query) return '';
  let cleaned = String(query).trim();
  
  // Remove punctuation (keeping alphanumeric, Chinese characters, and basic spaces)
  cleaned = cleaned.replace(/[\p{P}\p{S}]/gu, ' ');

  // Remove common stop words that interfere with character-level matching
  const stopWords = [
    '的', '了', '在', '是', '我', '你', '他', '它', '们', '这', '那',
    '之', '与', '和', '个', '并且', '可以', '如何', '怎么', '请问',
    '什么', '为什么', '怎么做', '解释下', '请问一下', '是什么', '解释一下'
  ];
  
  for (const word of stopWords) {
    const isEnglish = /^[a-zA-Z0-9_-]+$/.test(word);
    // Use word-boundary regex for both English and Chinese to avoid substring mis-match
    // e.g. "可以" should not remove characters from within "不可思议"
    const regex = isEnglish ? new RegExp(`\\b${word}\\b`, 'gi') : new RegExp(`(?:^|\\s)${word}(?:\\s|$)`, 'g');
    cleaned = cleaned.replace(regex, ' ');
  }

  // Flatten spaces
  cleaned = cleaned.replace(/\s+/g, ' ').trim();

  // LanceDB FTS (Tantivy) has a built-in CJK tokenizer \u2014 no need to manually space out characters
  return cleaned || query;
}

/**
 * Query Canonical Questions (39,114 verified benchmark questions) from SQLite
 */
async function searchCanonicalQuestions(query, grade, subject, limit = 2) {
  const db = getSqliteDb();
  if (!db) return [];
  try {
    const {
      buildCanonicalGradeSql,
      isCleanInScopeCanonicalQuestion
    } = require('./canonicalQuestions');
    const cleanSubj = subject ? subject.replace(/[\s\-_]/g, '') : '数学';

    let normalizedGrade = String(grade || '').trim();
    if (normalizedGrade) {
      if (normalizedGrade.includes('高一')) normalizedGrade = normalizedGrade.includes('下') ? '10_down' : '10_up';
      else if (normalizedGrade.includes('高二')) normalizedGrade = normalizedGrade.includes('下') ? '11_down' : '11_up';
      else if (normalizedGrade.includes('高三') || normalizedGrade.includes('高考') || normalizedGrade === 'senior') normalizedGrade = '12_up';
      else if (normalizedGrade.includes('初一') || normalizedGrade.includes('七年级')) normalizedGrade = normalizedGrade.includes('下') ? '7_down' : '7_up';
      else if (normalizedGrade.includes('初二') || normalizedGrade.includes('八年级')) normalizedGrade = normalizedGrade.includes('下') ? '8_down' : '8_up';
      else if (normalizedGrade.includes('初三') || normalizedGrade.includes('九年级')) normalizedGrade = normalizedGrade.includes('下') ? '9_down' : '9_up';
    }

    const { sql: gradeCondition, params: gradeParams } = normalizedGrade
      ? buildCanonicalGradeSql(normalizedGrade, cleanSubj)
      : { sql: '1=1', params: [] };

    // 高优先级提取核心学科概念词，避免“函数/区间/求”这种泛词落空或用单字“函数”拉出无关的逻辑命题/集合题
    const coreConceptMatches = (query || '').match(/导数|导函数|极值|最值|最大值|最小值|单调递增|单调递减|单调|切线|零点|对称轴|周期性|椭圆|双曲线|抛物线|圆锥曲线|离心率|数列|等差|等比|向量|三角|正弦|余弦|概率|二项式|排列组合|立体几何|空间向量|不等式|对数|指数|复数|集合|一元二次|因式分解|勾股|相似|全等|一次函数|反比例|鸡兔同笼|周长|面积|分数|小数|牛顿|欧姆|洛伦兹|电场|磁场|功和能|原电池|电解池|化学平衡|勒夏特列|守恒|物质的量|光合作用|呼吸作用|减数分裂|基因|文言|古诗|修辞|议论文/g) || [];
    const genericTerms = new Set(['函数', '区间', '方程', '题目', '问题', '计算', '图形', '已知', '解答']);
    const fallbackKeywords = (query || '')
      .replace(/老师|请问|帮我|针对|考考我|分步|启发|出题|一道|经典|最新|关于|我想|挑战|母题|模型|题眼|难题|在区间|上的|和|求|怎么|为什么/g, ' ')
      .match(/[\u4e00-\u9fa5]{2,}|[a-zA-Z0-9]{2,}/g) || [];
    const specificFallback = fallbackKeywords.filter(w => !genericTerms.has(w));
    const keywords = Array.from(new Set(
      coreConceptMatches.length > 0
        ? [...coreConceptMatches, ...specificFallback]
        : (specificFallback.length > 0 ? specificFallback : fallbackKeywords)
    ));

    let rows = [];
    if (keywords.length > 0) {
      const topKw = keywords.slice(0, 4);
      const scoreExprs = topKw.map(() => '(CASE WHEN question LIKE ? OR chapter LIKE ? OR key_insight LIKE ? THEN 1 ELSE 0 END)');
      let sql = `SELECT id, question, analysis, key_insight, chapter, source, standard_answer, (${scoreExprs.join(' + ')}) AS match_score FROM canonical_questions WHERE ${gradeCondition} AND subject LIKE ?`;
      const params = [];
      topKw.forEach(k => params.push(`%${k}%`, `%${k}%`, `%${k}%`));
      params.push(...gradeParams, `%${cleanSubj}%`);

      const likeClauses = topKw.map(() => '(question LIKE ? OR chapter LIKE ? OR key_insight LIKE ?)').join(' OR ');
      if (likeClauses) {
        sql += ` AND (${likeClauses})`;
        topKw.forEach(k => params.push(`%${k}%`, `%${k}%`, `%${k}%`));
      }
      sql += ' ORDER BY match_score DESC, id ASC LIMIT ?';
      params.push(Math.max(limit * 10, 30));
      const rawRows = await db.all(sql, params);
      rows = rawRows.filter(r => isCleanInScopeCanonicalQuestion(r, normalizedGrade, cleanSubj)).slice(0, limit);
    }

    // 仅在无具体关键词的泛问场景才回落精选典例；有明确知识点关键词却未命中时绝不硬塞不相关的集合题张冠李戴
    if (rows.length === 0 && keywords.length === 0) {
      const rawFallback = await db.all(
        `SELECT id, question, analysis, key_insight, chapter, source, standard_answer FROM canonical_questions WHERE ${gradeCondition} AND subject LIKE ? ORDER BY id ASC LIMIT ?`,
        [...gradeParams, `%${cleanSubj}%`, Math.max(limit * 10, 30)]
      );
      rows = rawFallback.filter(r => isCleanInScopeCanonicalQuestion(r, normalizedGrade, cleanSubj)).slice(0, limit);
    }

    return rows.map(r => ({
      source: r.source || `人教版_${cleanSubj}_${grade || '全册'}_真题母题库`,
      page: r.chapter || '典型母题考点',
      text: `【考点归属】${r.chapter || '经典母题模型'}\n【典例原题】${r.question}\n【解题关键与题眼突破】${r.key_insight || r.analysis || ''}\n【标准答案】${r.standard_answer || ''}`,
      score: 0.95
    }));
  } catch (err) {
    logger.warn('[SearchService] Canonical questions lookup error:', err.message);
    return [];
  }
}

const SUBJECT_MATCH_KEYWORDS = {
  '语文': ['语文', 'Chinese'],
  '数学': ['数学', 'Math'],
  '英语': ['英语', 'English'],
  '物理': ['物理', 'Physics'],
  '化学': ['化学', 'Chemistry'],
  '生物': ['生物', 'Biology'],
  '生物学': ['生物', 'Biology'],
  '历史': ['历史', 'History'],
  '地理': ['地理', 'Geography'],
  '政治': ['思想政治', '政治', '道德与法治', '思想品德', 'Politics'],
  '思想政治': ['思想政治', '政治', '道德与法治', 'Politics'],
  '道德与法治': ['道德与法治', '思想政治', '政治', 'Politics'],
  '科学': ['科学', 'Science']
};

/**
 * 过滤 PDF 缺 ToUnicode CMap 提取出的乱码片段（如 `!"#$%&'()*+,-./` 等高密度非可读符号块），
 * 防止在教材参考引用弹窗中向学生展示乱码原文。
 */
function isCleanReadableChunk(text) {
  const s = String(text || '').trim();
  if (s.length < 10) return false;
  // 检测连续 6 个以上 PDF 字体编码偏移乱码特征符号串
  if (/[!"#$%&'*+/<=>?@\\^_`{|}~]{6,}/.test(s)) return false;
  const nonWs = s.replace(/\s+/g, '');
  if (nonWs.length === 0) return false;
  const readableMatches = nonWs.match(/[\u4e00-\u9fa5a-zA-Z0-9，。！？；：、“”‘’（）《》·\-+=÷×]/g) || [];
  const readableRatio = readableMatches.length / nonWs.length;
  return readableRatio >= 0.55;
}

function filterResultsBySubjectAndStage(results, subject, grade) {
  if (!Array.isArray(results) || results.length === 0) return [];
  const subjTokens = subject && SUBJECT_MATCH_KEYWORDS[subject] ? SUBJECT_MATCH_KEYWORDS[subject] : null;
  const gradeNum = grade ? parseInt(String(grade).replace(/\D/g, ''), 10) : null;
  return results.filter(r => {
    if (!r || r.source === 'mock.txt') return false;
    if (!isCleanReadableChunk(r.text)) return false;
    const src = String(r.source || '');
    // 1. 严格锁定同科目，绝不允许高三数学串出七年级道法/九年级英语
    if (subjTokens && !subjTokens.some(tok => src.includes(tok))) {
      return false;
    }
    // 2. 严格阻止跨大阶段串台（如高中生不返回小学一~六年级教材，小学生不返回高中选修）
    if (gradeNum >= 10) {
      if (/(一年级|二年级|三年级|四年级|五年级|六年级|七年级|八年级|九年级|初一|初二|初三|小学|初中)/.test(src)) {
        return false;
      }
    } else if (gradeNum >= 1 && gradeNum <= 6) {
      if (/(高一|高二|高三|高中|必修|选择性必修|七年级|八年级|九年级|初一|初二|初三|初中)/.test(src)) {
        return false;
      }
    } else if (gradeNum >= 7 && gradeNum <= 9) {
      if (/(一年级|二年级|三年级|四年级|五年级|六年级|小学|高一|高二|高三|高中|选择性必修)/.test(src)) {
        return false;
      }
    }
    return true;
  });
}

/**
 * Execute Hybrid Search (Dense Vector Search + Sparse Text Search) with automatic fallback.
 * 
 * @param {string} query - Raw query text
 * @param {string} grade - Student grade identifier
 * @param {string} subject - Subject name
 * @param {number} limit - Max number of RAG chunks to return
 * @returns {Promise<Array>}
 */
async function performHybridSearch(query, grade, subject, limit = 3, edition, clientHeaders = {}) {
  const table = getTable();
  if (!table) {
    logger.warn('[SearchService] LanceDB table not ready. Falling back to canonical questions.');
    return await searchCanonicalQuestions(query, grade, subject, limit);
  }

  try {
    let queryVector = null;
    let isQuotaExhausted = false;
    try {
      queryVector = await getEmbedding(query, clientHeaders);
    } catch (embedErr) {
      if (embedErr.code === 'EMBED_QUOTA_EXHAUSTED' || embedErr.message === 'EMBED_QUOTA_EXHAUSTED') {
        isQuotaExhausted = true;
        logger.warn('[SearchService] Embedding quota exhausted (429), attempting FTS text fallback.');
      } else {
        logger.warn('[SearchService] Failed to generate query embedding:', embedErr.message);
      }
    }

    const whereClause = buildLanceDBWhereClause(grade, subject, edition);
    // 二级学科锁定子句：当精准年级+版本无命中时，只允许在同科目内放宽，绝不全局跨学科裸搜
    const subjectOnlyWhere = subject ? buildLanceDBWhereClause(null, subject, null) : '';
    const ftsQuery = cleanQueryForFTS(query);

    // Fallback: If no queryVector available (quota exhausted or offline), execute FTS text search only
    if (!queryVector) {
      let ftsResults = [];
      try {
        let builder = table.search(ftsQuery, "fts");
        if (whereClause) builder = builder.where(whereClause);
        ftsResults = await builder.limit(limit * 2).toArray();
        if (ftsResults.length === 0 && subjectOnlyWhere && subjectOnlyWhere !== whereClause) {
          ftsResults = await table.search(ftsQuery, "fts").where(subjectOnlyWhere).limit(limit * 2).toArray();
        }
      } catch (ftsErr) {
        logger.warn('[SearchService] FTS text search failed in fallback:', ftsErr.message);
      }
      ftsResults = filterResultsBySubjectAndStage(ftsResults, subject, grade);

      if (ftsResults.length < limit) {
        const canonicalMatches = await searchCanonicalQuestions(query, grade, subject, limit - ftsResults.length);
        ftsResults = [...ftsResults, ...canonicalMatches];
      }

      if (isQuotaExhausted) {
        const quotaExhaustedErr = new Error('EMBED_QUOTA_EXHAUSTED');
        quotaExhaustedErr.partialResults = ftsResults.slice(0, limit);
        throw quotaExhaustedErr;
      }
      return ftsResults.slice(0, limit);
    }
    
    // Execute searches in parallel
    const [vectorRes, ftsRes] = await Promise.all([
      // 1. Dense Vector Search
      (async () => {
        try {
          let builder = table.search(queryVector);
          if (whereClause) builder = builder.where(whereClause);
          return await builder.limit(limit * 2).toArray();
        } catch (e) {
          logger.error('[SearchService] Vector search error:', e);
          return [];
        }
      })(),
      // 2. Sparse Text Search (FTS) — pass "fts" as second arg to avoid auto-vector path
      (async () => {
        try {
          const builder = table.search(ftsQuery, "fts");
          return await (whereClause ? builder.where(whereClause) : builder).limit(limit * 2).toArray();
        } catch (e) {
          logger.warn('[SearchService] FTS text search warning (FTS index might not be created):', e.message);
          return [];
        }
      })()
    ]);

    let results = filterResultsBySubjectAndStage(reciprocalRankFusion(vectorRes, ftsRes), subject, grade);

    // Fallback: 精准过滤无命中时，严格锁定同科目放宽版本/具体册别，绝不做无条件全库跨学科裸搜
    if (results.length === 0 && subjectOnlyWhere && subjectOnlyWhere !== whereClause) {
      logger.warn(`[SearchService] No results matched strict filter: "${whereClause}". Retrying within same subject "${subjectOnlyWhere}".`);
      
      const [fallbackVectorRes, fallbackFtsRes] = await Promise.all([
        (async () => {
          try {
            return await table.search(queryVector).where(subjectOnlyWhere).limit(limit * 2).toArray();
          } catch (e) { return []; }
        })(),
        (async () => {
          try {
            return await table.search(ftsQuery, "fts").where(subjectOnlyWhere).limit(limit * 2).toArray();
          } catch (e) { return []; }
        })()
      ]);
      results = filterResultsBySubjectAndStage(reciprocalRankFusion(fallbackVectorRes, fallbackFtsRes), subject, grade);
    }

    // Ground with verified Canonical Questions from SQLite if needed
    if (results.length < limit) {
      const canonicalMatches = await searchCanonicalQuestions(query, grade, subject, limit - results.length);
      results = [...results, ...canonicalMatches];
    }

    return results.slice(0, limit);
  } catch (err) {
    if (err.message === 'EMBED_QUOTA_EXHAUSTED') throw err;
    logger.error('[SearchService] Hybrid search failed, attempting canonical questions:', err);
    try {
      return await searchCanonicalQuestions(query, grade, subject, limit);
    } catch (e) {
      return [];
    }
  }
}

module.exports = { performHybridSearch, reciprocalRankFusion, searchCanonicalQuestions, isCleanReadableChunk };
