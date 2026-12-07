/**
 * 统一格式化学生/小老师称呼，彻底杜绝默认档案名“同学”拼出“同学同学”、“同学老师”、“同学小老师”等叠词缺陷。
 * @param {string|undefined|null} rawName 学生姓名
 * @param {'同学'|'老师'|'小老师'} [suffix='同学'] 称呼后缀
 * @returns {string}
 */
function formatStudentSalutation(rawName, suffix = '同学') {
  const clean = typeof rawName === 'string' ? rawName.trim() : '';
  const isGeneric = !clean || clean === '同学' || clean === '默认用户' || clean === '学习者';

  if (suffix === '老师' || suffix === '小老师') {
    if (isGeneric) return '小老师';
    if (clean.endsWith('小老师') || clean.endsWith('老师')) return clean;
    const stripped = clean.endsWith('同学') ? clean.slice(0, -2).trim() : clean;
    return stripped ? `${stripped}${suffix}` : '小老师';
  }

  if (isGeneric) return '同学';
  if (clean.endsWith(suffix)) return clean;
  return `${clean}${suffix}`;
}

module.exports = {
  formatStudentSalutation
};
