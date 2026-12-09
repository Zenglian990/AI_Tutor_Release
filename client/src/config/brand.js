/**
 * 全站品牌与版本单一真相源（Single Source of Truth）
 * 严禁在业务组件中散落硬编码旧品牌名或历史版本号。
 */
export const BRAND_NAME = '曾练私教';
export const BRAND_FULL_NAME = '曾练私教 (1-12年级)';
export const APP_VERSION = '1.8.8';
export const GITHUB_REPO = 'Zenglian990/AI_Tutor_Release';

/**
 * 严格比较 SemVer 版本号（a > b 返回 1，a < b 返回 -1，相等返回 0）
 */
export function compareSemver(a, b) {
  const pa = String(a || '0.0.0').replace(/^v/i, '').split('.').map(n => parseInt(n, 10) || 0);
  const pb = String(b || '0.0.0').replace(/^v/i, '').split('.').map(n => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    const diff = (pa[i] || 0) - (pb[i] || 0);
    if (diff > 0) return 1;
    if (diff < 0) return -1;
  }
  return 0;
}

/**
 * 构造官方 GitHub Release APK 下载直链
 */
export function getApkDownloadUrl(version = APP_VERSION) {
  const cleanVer = String(version || APP_VERSION).replace(/^v/i, '').trim() || APP_VERSION;
  return `https://github.com/${GITHUB_REPO}/releases/download/v${cleanVer}/AI_Tutor_v${cleanVer}.apk`;
}
