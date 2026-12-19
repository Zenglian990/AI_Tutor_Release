/**
 * 全学段（1-12年级）激励称号与勋章自适应映射：
 * - 小学 (1-6年级)：保留亲切童趣称呼（求知学童 / 费曼小导师 / 同桌小明羁绊 / 初识小同桌）
 * - 初中 (7-9年级)：青少年成长化过渡（新锐学子 / 费曼小讲师 / 学伴同桌默契度 / 初识学习搭档）
 * - 高中 (10-12年级)：学术研讨化表达（求真学子 / 费曼讲席学者 / AI 研讨学伴共创度 / 初识研讨学伴）
 * 说明：底层 SQLite 勋章键值仍保持兼容，确保历史已获勋章零丢失。
 */
export function getGradeStage(gradeStr) {
  const num = parseInt(String(gradeStr || '').split('_')[0], 10);
  if (!Number.isFinite(num)) return 'middle';
  if (num >= 10) return 'high';
  if (num >= 7) return 'middle';
  return 'primary';
}

export function adaptRankTierName(name, gradeStr) {
  const raw = String(name || '青铜·求知学童');
  const stage = getGradeStage(gradeStr);
  if (stage === 'primary') return raw;
  if (stage === 'high') {
    return raw.replace('求知学童', '求真学子');
  }
  return raw.replace('求知学童', '新锐学子');
}

export function adaptBadgeTitle(badgeName, gradeStr) {
  const raw = String(badgeName || '');
  const stage = getGradeStage(gradeStr);
  if (stage === 'primary') return raw;
  if (raw === '费曼小导师' || raw === '费曼讲席学者' || raw === '费曼小讲师') {
    return stage === 'high' ? '费曼讲席学者' : '费曼小讲师';
  }
  return raw;
}

export function isBadgeUnlocked(badgesList, canonicalName) {
  if (!Array.isArray(badgesList)) return false;
  if (badgesList.includes(canonicalName)) return true;
  if (canonicalName === '费曼小导师') {
    return badgesList.includes('费曼讲席学者') || badgesList.includes('费曼小讲师');
  }
  return false;
}

export function adaptPeerTitle(title, gradeStr) {
  const raw = String(title || '初识小同桌');
  const stage = getGradeStage(gradeStr);
  if (stage === 'primary') return raw;
  if (stage === 'high') {
    return raw
      .replace('初识小同桌', '初识研讨学伴')
      .replace('默契黄金同桌', '默契研讨搭档');
  }
  return raw
    .replace('初识小同桌', '初识学习搭档')
    .replace('默契黄金同桌', '默契黄金搭档');
}

export function getPeerBondSectionTitle(gradeStr) {
  const stage = getGradeStage(gradeStr);
  if (stage === 'high') return 'AI 研讨学伴共创度';
  if (stage === 'middle') return '学伴同桌默契度';
  return '同桌小明羁绊';
}
