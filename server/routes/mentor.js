const express = require('express');
const router = express.Router();
const { getSqliteDb } = require('../db/init');
const { decryptField } = require('../utils/crypto');
const { getStudentCognitiveMemory } = require('../services/studentMemory');
const { diagnosePrerequisiteKnowledge } = require('../services/knowledgeGraph');
const { formatGradeName } = require('../prompts/guidelines');
const { resolveAuthorizedProfileId } = require('../middleware/auth');
const { NODE_ENV } = require('../config');
const logger = require('../services/logger');
const { formatStudentSalutation } = require('../utils/studentName');

/**
 * GET /api/mentor/daily-briefing
 * Computes an active daily briefing for the student (strictly scoped by grade + subject to prevent cross-grade pollution)
 */
router.get('/mentor/daily-briefing', async (req, res) => {
  try {
    const { profile_id = 'default', grade = '7_up', subject = '数学', student_name = '' } = req.query;
    const authCheck = resolveAuthorizedProfileId(req, profile_id);
    if (!authCheck.ok) return res.status(authCheck.status || 403).json({ error: authCheck.error });
    const targetPid = authCheck.profileId;
    const db = getSqliteDb();

    const memory = await getStudentCognitiveMemory(targetPid, grade, subject, student_name || '同学');
    const resolvedName = (student_name && student_name.trim()) || memory.studentName || '同学';

    let dueMistakes = [];
    let totalMistakeCount = 0;

    if (db) {
      try {
        let dueSql = `
          SELECT id, query, reason, tags, grade, easiness_factor, review_count, next_review_date
          FROM mistakes
          WHERE profile_id = ?
        `;
        const params = [targetPid];
        if (subject) {
          dueSql += ` AND (subject = ? OR subject IS NULL)`;
          params.push(subject);
        }
        // 修复跨年级错题污染：严格按当前年级过滤待复盘任务，杜绝把初一几何题推送给一年级小学生或高一高中生
        if (grade && grade !== 'unknown') {
          const gradePrefix = String(grade).split('_')[0];
          dueSql += ` AND (grade = ? OR grade LIKE ?)`;
          params.push(grade, `${gradePrefix}_%`);
        }
        dueSql += ` ORDER BY 
          CASE WHEN next_review_date <= datetime('now') THEN 0 ELSE 1 END,
          review_count ASC,
          timestamp DESC
          LIMIT 3`;
        
        const rawDueMistakes = await db.all(dueSql, params);
        dueMistakes = rawDueMistakes.map(m => ({
          ...m,
          query: decryptField(m.query),
          reason: decryptField(m.reason),
          tags: decryptField(m.tags || '')
        }));

        let countSql = `SELECT COUNT(*) as count FROM mistakes WHERE profile_id = ?`;
        const countParams = [targetPid];
        if (subject) {
          countSql += ` AND (subject = ? OR subject IS NULL)`;
          countParams.push(subject);
        }
        if (grade && grade !== 'unknown') {
          const gradePrefix = String(grade).split('_')[0];
          countSql += ` AND (grade = ? OR grade LIKE ?)`;
          countParams.push(grade, `${gradePrefix}_%`);
        }
        const countRow = await db.get(countSql, countParams);
        totalMistakeCount = countRow ? countRow.count : 0;
      } catch (dbErr) {
        logger.warn('[MentorBriefing] Failed querying due mistakes:', dbErr.message);
      }
    }

    const gradeLabel = formatGradeName(grade);
    const salutation = formatStudentSalutation(resolvedName, '同学');
    let greetingHeadline = `${salutation}，名师今日备课便签已就绪！`;
    let suggestedMission = null;

    if (dueMistakes.length > 0) {
      const topMistake = dueMistakes[0];
      const decTags = decryptField(topMistake.tags);
      const decReason = decryptField(topMistake.reason);
      const decQuery = decryptField(topMistake.query);
      // 净化内部枚举（如 8_up / 7_down / unknown）及重复学科名，杜绝“今日靶向狙击：数学,整页批改,8_up待复盘”
      const INTERNAL_GRADE_RE = /^(?:[1-9]|1[0-2])_(?:up|down)$/i;
      const cleanedTagList = String(decTags || '')
        .split(/[,，、]+/)
        .map(t => t.trim())
        .filter(t => t && !INTERNAL_GRADE_RE.test(t) && !/^\[object\s+[^\]]+\]$/i.test(t) && t.toLowerCase() !== 'unknown' && t !== subject);
      const displayTarget = cleanedTagList.slice(0, 2).join(' · ') || decReason || `${subject || '核心'}易错题`;
      const reasonGuidance = decReason && decReason.length <= 12
        ? `本题标记错因为「${decReason}」，建议花 3 分钟重做变式并复述关键步骤，彻底消除同类失分！`
        : (decReason || '曾在该题型存在思维卡点，今天花 3 分钟彻底攻克它！');
      suggestedMission = {
        type: 'mistake_sniper',
        title: `今日靶向狙击：${displayTarget}`,
        query: decQuery,
        reason: reasonGuidance,
        mistakeId: topMistake.id,
        actionLabel: '立即开启靶向微测'
      };
      greetingHeadline = `${salutation}，当前有 ${dueMistakes.length} 道错题已进入艾宾浩斯复习窗口！`;
    } else {
      const gradeNum = parseInt(String(grade || '7').split('_')[0], 10) || 7;
      const isPrimaryLower = gradeNum >= 1 && gradeNum <= 3;
      const isHighSchool = gradeNum >= 10;
      suggestedMission = isPrimaryLower ? {
        type: 'concept_breakthrough',
        title: `今日趣味小探险：${gradeLabel}【${subject}】闯关小练习`,
        query: `老师，请针对【${gradeLabel} · ${subject}】里最好玩的基础知识点，用生活小故事为我出一道趣味小闯关题吧！`,
        reason: '之前的错题全都消化掉啦，真棒！今天一起来玩一道新的趣味闯关题吧！',
        actionLabel: '开启今日趣味闯关'
      } : {
        type: 'concept_breakthrough',
        title: gradeNum >= 12
          ? `高考攻坚突破：${gradeLabel}【${subject}】高频母题演练`
          : (isHighSchool
            ? `同步攻坚突破：${gradeLabel}【${subject}】本册核心母题演练`
            : `突破新高地：${gradeLabel}【${subject}】核心母题演练`),
        query: `老师，请针对【${gradeLabel} · ${subject}】中最常考的母题模型，为我出一道经典挑战题，用苏格拉底分步启发考考我！`,
        reason: '当前复习库已全部清零，状态极佳！建议进入新知识点探究。',
        actionLabel: '挑战今日新母题'
      };
    }

    let graphDiagnosis = null;
    if (memory.recentWeakPoints && memory.recentWeakPoints.length > 0) {
      graphDiagnosis = diagnosePrerequisiteKnowledge(memory.recentWeakPoints[0], subject);
    }

    res.json({
      success: true,
      studentName: resolvedName,
      gradeLabel,
      subject,
      greetingHeadline,
      totalMistakeCount,
      dueMistakeCount: dueMistakes.length,
      dueMistakes,
      topWeakTags: memory.topWeakTags || [],
      recentWeakPoints: memory.recentWeakPoints || [],
      suggestedMission,
      graphDiagnosis
    });
  } catch (err) {
    logger.error('[MentorBriefing] Error generating briefing:', err);
    res.status(500).json({ error: '无法生成今日名师备课简报', details: NODE_ENV === 'development' ? err.message : undefined });
  }
});

/**
 * POST /api/mentor/hint
 * Proactively generate a tiny, non-spoiling cognitive hint when student is stuck
 */
router.post('/mentor/hint', async (req, res) => {
  try {
    const { problemText, currentStepText = '', subject = '数学', student_name = '同学' } = req.body;
    if (!problemText) {
      return res.status(400).json({ error: 'problemText is required' });
    }

    const subjStr = String(subject || '数学').trim();
    const isHumanities = /语文|英语|历史|地理|道法|道德|政治/.test(subjStr);
    const hintMessages = isHumanities
      ? [
          `💡 【审题微提示】：先圈出设问里的限定词（时间范围、主体对象或“原因/影响/手法”），再回到材料找对应关键句！`,
          `✏️ 【答题支架】：把你的观点拆成“核心结论 + 材料依据/文本细节 + 意义升华”三小步，先写出第一句关键词。`,
          `🔍 【防漏点核查】：看看材料里有没有转折词（但是、然而、由此可见）或时间节点，答案采分点往往藏在后面！`
        ]
      : [
          `💡 【微提示】：先把已知条件和隐含约束在草稿纸上列出来，看看哪个核心公式或定理能直接串联起已知与未知？`,
          `✏️ 【破题支架】：尝试从结论倒推一步：要求出最终目标，前一步必须先求出哪一个中间量？`,
          `🔍 【审题防坑】：留意单位换算、定义域/正负号以及几何或受力边界条件，画个草图能一眼看穿隐含关系！`
        ];

    const randomHint = hintMessages[Math.floor(Math.random() * hintMessages.length)];

    res.json({
      success: true,
      hint: `${formatStudentSalutation(student_name, '同学')}别着急，老师给你一个破题支架：\n${randomHint}\n${isHumanities ? '试着先写下你的核心关键词或第一句思路发给老师！' : '拿起笔在草稿纸上画出第一笔试一试！'}`
    });
  } catch (err) {
    logger.error('[MentorHint] Error providing hint:', err);
    res.status(500).json({ error: '无法生成提示', details: NODE_ENV === 'development' ? err.message : undefined });
  }
});

module.exports = router;
