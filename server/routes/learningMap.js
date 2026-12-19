const express = require('express');
const router = express.Router();
const {
  KNOWLEDGE_GRAPH,
  findTopicByKeyword,
  findTopicsByKeyword,
  tracePrerequisiteChain,
  getKnowledgeGraphStats
} = require('../services/knowledgeGraph');
const logger = require('../services/logger');

/**
 * GET /api/knowledge-graph/trace
 * Trace recursive ancestral prerequisite chain upstream across grades
 * Query:
 *  - topic_id: topic ID (optional if keyword is given)
 *  - keyword: fuzzy match keyword or name (optional if topic_id is given)
 *  - grade: optional grade filter (e.g. 9 or "9")
 *  - subject: optional subject filter (e.g. "数学" or "math")
 *  - max_depth: optional traversal depth, default 5
 */
router.get('/knowledge-graph/trace', (req, res) => {
  try {
    const { topic_id, keyword, grade, subject, max_depth } = req.query;

    if (!topic_id && !keyword) {
      return res.status(400).json({
        success: false,
        error: '参数错误: 请提供 topic_id 或 keyword 考点名称进行断层溯源'
      });
    }

    const parsedDepth = parseInt(max_depth, 10);
    const depth = Number.isFinite(parsedDepth) ? Math.min(10, Math.max(1, parsedDepth)) : 5;

    // Locate target topic
    let targetTopic = null;
    let fuzzyFallback = false;
    if (topic_id && KNOWLEDGE_GRAPH[topic_id]) {
      targetTopic = KNOWLEDGE_GRAPH[topic_id];
    } else {
      const rawQuery = String(keyword || topic_id || '').trim().slice(0, 200);
      targetTopic = findTopicByKeyword(rawQuery, grade, subject);

      // 容错增强 1：若整句错题题干（含 LaTeX / 题号 / 标点）未整串命中，剥离公式符号后按关键词词块逐一检索
      if (!targetTopic && rawQuery) {
        const cleaned = rawQuery
          .replace(/\$\$[\s\S]*?\$\$|\$[^$]*\$/g, ' ')
          .replace(/\\[a-zA-Z]+/g, ' ')
          .replace(/^(?:第?\s*\d+\s*[题道.]|[\(（]\d+[\)）]|[一二三四五六七八九十]+[、.．])\s*/g, '')
          .replace(/[：:，,。！？!?\n\r\t（）()【】\[\]《》"'“”]/g, ' ')
          .trim();

        if (cleaned && cleaned !== rawQuery) {
          targetTopic = findTopicByKeyword(cleaned, grade, subject);
        }
        if (!targetTopic && cleaned) {
          const tokens = cleaned
            .split(/\s+/)
            .filter(t => t.length >= 2)
            .sort((a, b) => b.length - a.length)
            .slice(0, 8);
          for (const tok of tokens) {
            const hit = findTopicByKeyword(tok, grade, subject);
            if (hit) {
              targetTopic = hit;
              fuzzyFallback = true;
              break;
            }
          }
        }
        // 容错增强 2：提取 2-4 字高频中文学科片段滑窗匹配，避免纯长句错题题干直接 404
        if (!targetTopic && cleaned) {
          const cnChunks = cleaned.match(/[\u4e00-\u9fa5]{2,8}/g) || [];
          for (const chunk of cnChunks.slice(0, 8)) {
            const hit = findTopicByKeyword(chunk, grade, subject);
            if (hit) {
              targetTopic = hit;
              fuzzyFallback = true;
              break;
            }
          }
        }
      }

      // 容错增强 3：学科/学段核心先修节点安全兜底（仅当传入了明确的学科或年级且前端是从错题本发起溯源时），彻底消灭点击必 404
      if (!targetTopic && (subject || grade)) {
        const subjectTopics = findTopicsByKeyword('', { grade, subject, limit: 1 });
        if (subjectTopics.length > 0) {
          targetTopic = subjectTopics[0];
          fuzzyFallback = true;
        }
      }
    }

    if (!targetTopic) {
      return res.status(404).json({
        success: false,
        error: `未找到相关考点: ${topic_id || keyword}`
      });
    }

    const chain = tracePrerequisiteChain(targetTopic.id, depth);

    return res.json({
      success: true,
      fuzzy_fallback: fuzzyFallback,
      target_topic: chain.length > 0 ? chain[0] : targetTopic,
      chain,
      total_nodes: chain.length
    });
  } catch (err) {
    logger.error('[KnowledgeGraph Route] Error tracing prerequisite chain:', err);
    return res.status(500).json({
      success: false,
      error: process.env.NODE_ENV === 'development' ? ('内部服务错误，无法完成考点溯源: ' + err.message) : '内部服务错误，无法完成考点溯源'
    });
  }
});

/**
 * GET /api/knowledge-graph/search
 * Search topics across grades and subjects
 */
router.get('/knowledge-graph/search', (req, res) => {
  try {
    const { keyword, grade, subject, limit } = req.query;
    const parsedLimit = parseInt(limit, 10);
    const maxResults = Number.isFinite(parsedLimit) ? Math.min(100, Math.max(1, parsedLimit)) : 15;
    const results = findTopicsByKeyword(String(keyword || '').slice(0, 200), {
      grade,
      subject,
      limit: maxResults
    });

    return res.json({
      success: true,
      count: results.length,
      topics: results
    });
  } catch (err) {
    logger.error('[KnowledgeGraph Route] Search error:', err);
    return res.status(500).json({
      success: false,
      error: process.env.NODE_ENV === 'development' ? ('考点检索失败: ' + err.message) : '考点检索失败'
    });
  }
});

/**
 * GET /api/knowledge-graph/stats
 * Return overall taxonomy statistics
 */
router.get('/knowledge-graph/stats', (req, res) => {
  try {
    const stats = getKnowledgeGraphStats();
    return res.json({
      success: true,
      ...stats
    });
  } catch (err) {
    logger.error('[KnowledgeGraph Route] Stats error:', err);
    return res.status(500).json({
      success: false,
      error: '获取知识图谱统计失败'
    });
  }
});

/**
 * GET /api/knowledge-graph/topic/:id
 * Retrieve single topic details with direct prerequisites
 */
router.get('/knowledge-graph/topic/:id', (req, res) => {
  try {
    const { id } = req.params;
    const topic = KNOWLEDGE_GRAPH[id];
    if (!topic) {
      return res.status(404).json({
        success: false,
        error: `未找到考点: ${id}`
      });
    }

    const directPrereqs = (topic.prerequisites || [])
      .map(pId => KNOWLEDGE_GRAPH[pId])
      .filter(Boolean);

    return res.json({
      success: true,
      topic,
      directPrerequisites: directPrereqs
    });
  } catch (err) {
    logger.error('[KnowledgeGraph Route] Get topic error:', err);
    return res.status(500).json({
      success: false,
      error: '获取考点失败'
    });
  }
});

module.exports = router;
