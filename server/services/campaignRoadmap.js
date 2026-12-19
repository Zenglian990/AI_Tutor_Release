const { getSqliteDb } = require('../db/init');
const { KNOWLEDGE_GRAPH } = require('./knowledgeGraph');
const logger = require('./logger');

/**
 * Computes long-term campaign roadmap & mastery simulation for a student.
 */
async function computeCampaignRoadmap(profileId = 'default', grade = '7_up', subject = '数学') {
  const db = getSqliteDb();
  const gradeNum = parseInt(String(grade || '7').replace(/\D/g, ''), 10) || 7;
  const isHighSchool = gradeNum >= 10;
  const isPrimary = gradeNum <= 6;
  const gradePrefix = String(grade || '').split('_')[0];

  const subjectAliasSet = new Set([subject]);
  if (['思想政治', '政治', '道法', '道德与法治'].includes(subject)) {
    ['思想政治', '政治', '道法', '道德与法治'].forEach(s => subjectAliasSet.add(s));
  }
  if (['生物', '生物学'].includes(subject)) {
    ['生物', '生物学'].forEach(s => subjectAliasSet.add(s));
  }
  const subjectCandidates = Array.from(subjectAliasSet);
  const subjPlaceholders = subjectCandidates.map(() => '?').join(', ');

  // 严格按学科（含规范别名）与当前学段筛选知识图谱节点，防止不同学段互相混算
  const subjectNodes = Object.values(KNOWLEDGE_GRAPH).filter(n => {
    if (subject && !subjectAliasSet.has(n.subject)) return false;
    const nodeGradeNum = parseInt(String(n.grade || '').replace(/\D/g, ''), 10);
    if (!nodeGradeNum) return true;
    if (isHighSchool) return nodeGradeNum >= 10;
    if (isPrimary) return nodeGradeNum <= 6;
    return nodeGradeNum >= 7 && nodeGradeNum <= 9;
  });
  const totalNodesCount = Math.max(subjectNodes.length, 6);

  let masteredCount = 0;
  let inProgressCount = 0;
  let totalMistakeCount = 0;

  if (db) {
    try {
      // 1. 仅统计当前学段/年级的章节进度，严禁把初中/小学进度混入高中
      const progressList = gradePrefix
        ? await db.all(
            `SELECT chapter_id, progress_pct, status FROM profile_progress WHERE profile_id = ? AND subject IN (${subjPlaceholders}) AND (grade = ? OR grade LIKE ?)`,
            [profileId, ...subjectCandidates, grade, `${gradePrefix}_%`]
          )
        : await db.all(
            `SELECT chapter_id, progress_pct, status FROM profile_progress WHERE profile_id = ? AND subject IN (${subjPlaceholders})`,
            [profileId, ...subjectCandidates]
          );
      masteredCount = progressList.filter(p => p.progress_pct >= 100 || p.status === 'completed').length;
      inProgressCount = progressList.filter(p => p.progress_pct > 0 && p.progress_pct < 100).length;

      // 2. 仅统计当前学段/年级的错题数
      const mistakeRow = gradePrefix
        ? await db.get(
            `SELECT COUNT(*) as cnt FROM mistakes WHERE profile_id = ? AND (subject IN (${subjPlaceholders}) OR subject IS NULL) AND (grade = ? OR grade LIKE ?)`,
            [profileId, ...subjectCandidates, grade, `${gradePrefix}_%`]
          )
        : await db.get(
            `SELECT COUNT(*) as cnt FROM mistakes WHERE profile_id = ? AND (subject IN (${subjPlaceholders}) OR subject IS NULL)`,
            [profileId, ...subjectCandidates]
          );
      totalMistakeCount = mistakeRow?.cnt || 0;
    } catch (e) {
      logger.warn('[CampaignRoadmap] DB query error:', e.message);
    }
  }

  // 与 testPaper.js 权威学科满分表严格对齐：高中语数英 150 / 选科 100；初中语数英 150 / 理化 100 / 史地生道法 50；小学 100
  const isMainSubject = ['语文', '数学', '英语'].includes(subject);
  const isMiddleFiftySubject = ['历史', '地理', '生物', '生物学', '道德与法治', '政治'].includes(subject);
  const maxScore = isHighSchool
    ? (isMainSubject ? 150 : 100)
    : (isPrimary ? 100 : (isMainSubject ? 150 : (isMiddleFiftySubject ? 50 : 100)));
  const examName = isHighSchool ? '新高考/月考' : (isPrimary ? '单元/期末' : '中考/期末');

  const hasLearningRecords = masteredCount > 0 || inProgressCount > 0 || totalMistakeCount > 0;
  // Calculate mastery index (0 - 100)
  const baseCoveragePct = Math.min(Math.round(((masteredCount * 1.0 + inProgressCount * 0.4) / Math.max(totalNodesCount, 8)) * 100), 100);
  const baseScore = Math.round(maxScore * 0.55);
  const simulatedScore = Math.min(maxScore, Math.round(baseScore + (baseCoveragePct * (maxScore - baseScore) / 100) - (totalMistakeCount > 5 ? 3 : 0)));

  const fmtRange = (lowRatio, highRatio) => `${Math.round(maxScore * lowRatio)}-${Math.round(maxScore * highRatio)}分`;

  // Milestones
  const milestones = [
    { id: 1, title: '阶段一：课本定理与核心概念筑基', targetPct: 30, achieved: baseCoveragePct >= 30, scoreRange: fmtRange(0.62, 0.72) },
    { id: 2, title: '阶段二：高频母题与常规解题模型', targetPct: 65, achieved: baseCoveragePct >= 65, scoreRange: fmtRange(0.74, 0.85) },
    { id: 3, title: '阶段三：易错陷阱穿透与草稿闭环', targetPct: 85, achieved: baseCoveragePct >= 85, scoreRange: fmtRange(0.86, 0.93) },
    { id: 4, title: `阶段四：${examName}压轴突破与拔尖`, targetPct: 100, achieved: baseCoveragePct >= 95, scoreRange: `${fmtRange(0.95, 1.0)}冲刺` }
  ];

  return {
    profileId,
    subject,
    grade,
    maxScore,
    examName,
    totalNodesCount,
    masteredCount,
    inProgressCount,
    coveragePercentage: baseCoveragePct,
    hasLearningRecords,
    simulatedScore: hasLearningRecords ? `${simulatedScore} / ${maxScore}` : `待首次诊断（满分 ${maxScore} 分）`,
    scoreTier: !hasLearningRecords
      ? '待诊断 · 完成首轮摸底解锁预测'
      : (simulatedScore >= maxScore * 0.9 ? '特优·学霸梯队' : (simulatedScore >= maxScore * 0.75 ? '良好·中坚梯队' : '筑基·潜力梯队')),
    milestones,
    strategicAdvice: !hasLearningRecords
      ? `尚未检测到本学段【${subject}】的章节进度与错题记录，建议先进行一次「单元阶段测试」或完成首节章节闯关，系统将基于真实作答生成精准冲刺路线。`
      : (baseCoveragePct < 50
        ? `当前阶段首要目标是夯实${isHighSchool ? '高中选修/必修' : '课本'}定理基础，跟紧教材章节闯关，每天拿下 1 个核心概念。`
        : `当前已进入${examName}进阶攻坚期，建议强化靶向错题与母题举一反三，重点突破压轴易错题。`)
  };
}

module.exports = { computeCampaignRoadmap };
