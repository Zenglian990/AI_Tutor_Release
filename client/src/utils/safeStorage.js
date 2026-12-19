/**
 * 安全本地存储工具：
 * 1. 全局防御 QuotaExceededError / SecurityError（无痕模式、存储满配绝不导致 React 顶层白屏崩溃）
 * 2. 满配时自动驱逐可重建的大体积离线快照（mistakes_cache / chapters_cache）后自动重试
 * 3. 缓存错题列表前剥离 >2KB Base64 图片字段，杜绝 10 道拍题撑爆 5MB localStorage 配额
 */

const EVICTABLE_CACHE_PREFIXES = [
  'ai_tutor_mistakes_cache_',
  'ai_tutor_chapters_cache_'
];

export function stripLargeBase64ForCache(list, maxInlineLen = 2048) {
  if (!Array.isArray(list)) return [];
  return list.map((item) => {
    if (!item || typeof item !== 'object') return item;
    const copy = { ...item };
    for (const field of ['image_url', 'imageUrl', 'thumbnail', 'image']) {
      const val = copy[field];
      if (typeof val === 'string' && val.length > maxInlineLen && /^data:image\//i.test(val)) {
        copy[field] = null;
        copy._imageOmittedInOfflineCache = true;
      }
    }
    return copy;
  });
}

export function evictRebuildableCaches(excludeKey = '') {
  if (typeof window === 'undefined' || !window.localStorage) return 0;
  let removed = 0;
  try {
    const keysToRemove = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (!k || k === excludeKey) continue;
      if (EVICTABLE_CACHE_PREFIXES.some((prefix) => k.startsWith(prefix))) {
        keysToRemove.push(k);
      }
    }
    for (const k of keysToRemove) {
      try {
        window.localStorage.removeItem(k);
        removed++;
      } catch {}
    }
  } catch {}
  return removed;
}

export function safeLocalStorageSet(key, value) {
  if (typeof window === 'undefined' || !window.localStorage) return false;
  const strVal = String(value);
  try {
    window.localStorage.setItem(key, strVal);
    return true;
  } catch (err) {
    const isQuota = err && (
      err.name === 'QuotaExceededError' ||
      err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
      err.code === 22 ||
      err.code === 1014
    );
    if (isQuota) {
      evictRebuildableCaches(key);
      try {
        window.localStorage.setItem(key, strVal);
        return true;
      } catch {
        return false;
      }
    }
    return false;
  }
}

export function safeLocalStorageGet(key, fallback = null) {
  if (typeof window === 'undefined' || !window.localStorage) return fallback;
  try {
    const val = window.localStorage.getItem(key);
    return val === null ? fallback : val;
  } catch {
    return fallback;
  }
}

export function safeLocalStorageRemove(key) {
  if (typeof window === 'undefined' || !window.localStorage) return false;
  try {
    window.localStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

export function safeSessionStorageSet(key, value) {
  if (typeof window === 'undefined' || !window.sessionStorage) return false;
  try {
    window.sessionStorage.setItem(key, String(value));
    return true;
  } catch {
    return false;
  }
}
