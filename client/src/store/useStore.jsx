import { createContext, useContext, useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { getTranslation } from '../utils/i18n';
import { encryptData, decryptData } from '../utils/crypto_helper';
import { safeLocalStorageSet, safeLocalStorageRemove, safeSessionStorageSet } from '../utils/safeStorage';
import hmacSHA256 from 'crypto-js/hmac-sha256';
import Hex from 'crypto-js/enc-hex';

const AppContext = createContext(null);

const GRADE_MAP = {
  '1_up': '一年级上册', '1_down': '一年级下册',
  '2_up': '二年级上册', '2_down': '二年级下册',
  '3_up': '三年级上册', '3_down': '三年级下册',
  '4_up': '四年级上册', '4_down': '四年级下册',
  '5_up': '五年级上册', '5_down': '五年级下册',
  '6_up': '六年级上册', '6_down': '六年级下册',
  '7_up': '初一上册', '7_down': '初一下册',
  '8_up': '初二上册', '8_down': '初二下册',
  '9_up': '初三上册', '9_down': '初三下册',
  '10_up': '高一上册', '10_down': '高一下册',
  '11_up': '高二上册', '11_down': '高二下册',
  '12_up': '高三上册', '12_down': '高三下册',
  '1': '一年级', '2': '二年级', '3': '三年级', '4': '四年级', '5': '五年级', '6': '六年级',
  '7': '初一', '8': '初二', '9': '初三',
  '10': '高一', '11': '高二', '12': '高三'
};

export function formatGrade(grade) {
  if (!grade || grade === 'unknown') return '通用';
  return GRADE_MAP[String(grade)] || `${grade}年级`;
}

function isNativeMobilePlatform() {
  if (typeof window === 'undefined') return false;
  return Boolean(
    window.Capacitor?.isNativePlatform?.() ||
    window.location?.protocol === 'capacitor:' ||
    window.location?.protocol === 'ionic:'
  );
}

function getDefaultBackendUrl() {
  if (typeof window !== 'undefined') {
    // If running in a browser (localhost, LAN IP, or public domain), default to same-origin relative path
    if (!isNativeMobilePlatform() && window.location?.origin && (window.location.protocol === 'http:' || window.location.protocol === 'https:')) {
      return '';
    }
  }
  // For native mobile apps (Capacitor APK/IPA) or non-browser builds:
  return import.meta.env.VITE_API_URL || 'https://ai-tutor-79709693345.asia-east1.run.app';
}

export const DEFAULT_BACKEND_URL = getDefaultBackendUrl();

/**
 * Get the full API URL for a path or return base URL if no path provided.
 * Handles:
 * 1. Web browser on localhost/server -> relative '/api/chat' or origin
 * 2. Native mobile app -> 'https://ai-tutor-79709693345.asia-east1.run.app/api/chat'
 * 3. Custom backendUrl configured in localStorage (auto-migrating legacy Render URLs)
 */
function getApiUrl(path = '') {
  let backendUrl = localStorage.getItem('ai_tutor_backend_url') || '';
  if (backendUrl && (backendUrl.includes('onrender.com') || backendUrl.includes('render.com'))) {
    backendUrl = 'https://ai-tutor-79709693345.asia-east1.run.app';
    safeLocalStorageSet('ai_tutor_backend_url', backendUrl);
  }

  if (!backendUrl) {
    backendUrl = getDefaultBackendUrl();
  }

  const cleanBase = backendUrl ? backendUrl.replace(/\/+$/, '') : '';

  if (!path) {
    if (cleanBase) return cleanBase;
    if (typeof window !== 'undefined' && window.location?.origin && (window.location.protocol === 'http:' || window.location.protocol === 'https:')) {
      return window.location.origin;
    }
    return 'https://ai-tutor-79709693345.asia-east1.run.app';
  }

  if (typeof path === 'string' && (path.startsWith('http://') || path.startsWith('https://'))) {
    return path;
  }

  const cleanPath = path.startsWith('/') ? path : '/' + path;
  return cleanBase ? cleanBase + cleanPath : cleanPath;
}

export const DEFAULT_API_TOKEN = '';

const DEPRECATED_PUBLIC_TOKENS = new Set([
  'ait_ca1b54fffe5ac87ec1c65026ed0636aa7712941d053f3359f399e117200938a3',
  'ai-tutor-zenglian-2026-auth-token-prod-v1'
]);

/**
 * Get the stored custom API token (ignores deprecated hardcoded public tokens).
 */
function getApiToken() {
  const encrypted = localStorage.getItem('ai_tutor_api_token');
  const decrypted = decryptData(encrypted);
  if (decrypted && decrypted.trim()) {
    const trimmed = decrypted.trim();
    if (!DEPRECATED_PUBLIC_TOKENS.has(trimmed)) {
      return trimmed;
    }
  }
  const envToken = (import.meta.env.VITE_API_TOKEN || '').trim();
  if (envToken && !DEPRECATED_PUBLIC_TOKENS.has(envToken)) {
    return envToken;
  }
  return '';
}

async function generateSignature(token, path, method, body, timestamp, formFieldsStr = '', fileFieldsStr = '') {
  try {
    const msg = `${method}:${path}:${body || ''}:${timestamp}:${formFieldsStr}:${fileFieldsStr}`;
    
    // Use Web Crypto API if available (HTTPS or localhost)
    if (window.crypto && window.crypto.subtle) {
      const encoder = new TextEncoder();
      const keyData = encoder.encode(token);
      const cryptoKey = await window.crypto.subtle.importKey(
        'raw', keyData, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
      );
      const sigBuffer = await window.crypto.subtle.sign('HMAC', cryptoKey, encoder.encode(msg));
      return Array.from(new Uint8Array(sigBuffer))
        .map(b => b.toString(16).padStart(2, '0'))
        .join('');
    } else {
      // Fallback for insecure contexts (HTTP LAN IP like 192.168.x.x)
      return hmacSHA256(msg, token).toString(Hex);
    }
  } catch (err) {
    console.error('Failed to generate signature:', err);
    return '';
  }
}

/**
 * Authenticated fetch wrapper.
 * Automatically injects Authorization header for all API requests.
 * Falls back gracefully if no token is configured (dev mode).
 */
let pendingStudentSessionRefresh = null;

async function refreshStudentSessionOnce() {
  if (pendingStudentSessionRefresh) return pendingStudentSessionRefresh;
  pendingStudentSessionRefresh = (async () => {
    try {
      const existingToken = sessionStorage.getItem('student_session_token') || localStorage.getItem('ai_tutor_student_session_token') || '';
      const activePid = localStorage.getItem('ai_tutor_active_profile') || '';
      const res = await fetch(getApiUrl('/api/auth/session'), {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          existing_token: existingToken || undefined,
          prefer_default: false,
          profile_id: activePid && activePid !== 'default' ? activePid : undefined
        })
      });
      if (!res.ok) return null;
      const data = await res.json().catch(() => null);
      if (data?.session_token) {
        safeSessionStorageSet('student_session_token', data.session_token);
        safeLocalStorageSet('ai_tutor_student_session_token', data.session_token);
        return data.session_token;
      }
      return null;
    } catch {
      return null;
    } finally {
      pendingStudentSessionRefresh = null;
    }
  })();
  return pendingStudentSessionRefresh;
}

/**
 * Centralized authenticated & signed fetch wrapper
 */
async function authFetch(path, options = {}) {
  const { _retried401 = false, ...rawOptions } = options || {};
  const url = getApiUrl(path);
  const token = getApiToken();

  const fetchOptions = { credentials: 'include', ...rawOptions };
  const headers = { ...(fetchOptions.headers || {}) };

  // Normalize path to check if this is an API call
  let relativePath = '';
  if (typeof path === 'string') {
    if (path.startsWith('http://') || path.startsWith('https://')) {
      try {
        relativePath = new URL(path).pathname;
      } catch {
        relativePath = path;
      }
    } else {
      relativePath = path.split('?')[0];
    }
  }

  // Inject auth and custom headers for API calls
  if (relativePath.startsWith('/api/')) {
    if (!headers['Authorization'] && token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const studentSessionToken =
      sessionStorage.getItem('student_session_token') ||
      localStorage.getItem('ai_tutor_student_session_token');
    if (studentSessionToken && !headers['x-student-session-token']) {
      headers['x-student-session-token'] = studentSessionToken;
    }

    const activeProfileHeader = localStorage.getItem('ai_tutor_active_profile');
    if (activeProfileHeader && !headers['x-profile-id']) {
      headers['x-profile-id'] = activeProfileHeader;
    }

    const isSuperAdminRoute =
      relativePath.startsWith('/api/admin') ||
      relativePath.startsWith('/api/membership/admin') ||
      relativePath.startsWith('/api/export') ||
      relativePath.startsWith('/api/import') ||
      relativePath.startsWith('/api/system');

    const isFamilyOrParentRoute =
      relativePath.startsWith('/api/parent') ||
      relativePath.startsWith('/api/family') ||
      relativePath.startsWith('/api/config') ||
      relativePath.startsWith('/api/printer');

    if (isSuperAdminRoute) {
      // 双锁严格分家：超管路由只读取 admin_session_token（向后兼容旧缓存 parent_session_token），绝不拿家庭 PIN 令牌去撞超管接口
      const adminSessionToken =
        sessionStorage.getItem('admin_session_token') ||
        sessionStorage.getItem('parent_session_token');
      if (adminSessionToken) {
        headers['x-parent-session-token'] = adminSessionToken;
      }

      let parentPinHash = sessionStorage.getItem('parent_gate_verified_pin_hash');
      if (!parentPinHash) {
        const savedHash = localStorage.getItem('parent_gate_pin_hash_v2');
        if (savedHash) parentPinHash = decryptData(savedHash);
      }
      // Security hardening: Never inject weak default 888888 hash as a fallback header
      if (parentPinHash && parentPinHash !== '92925488b28ab12584ac8fcaa8a27a0f497b2c62940c8f4fbc8ef19ebc87c43e') {
        headers['x-parent-pin-hash'] = parentPinHash;
      }
    } else if (isFamilyOrParentRoute) {
      const familyOrAdminToken =
        sessionStorage.getItem('admin_session_token') ||
        sessionStorage.getItem('family_session_token') ||
        sessionStorage.getItem('parent_session_token');
      if (familyOrAdminToken) {
        headers['x-parent-session-token'] = familyOrAdminToken;
      }
    }

    const isLlmRoute = relativePath.startsWith('/api/chat') ||
                       relativePath.startsWith('/api/vision') ||
                       relativePath.startsWith('/api/detect-questions') ||
                       relativePath.startsWith('/api/test-paper') ||
                       relativePath.startsWith('/api/homework') ||
                       relativePath.startsWith('/api/mistakes') ||
                       relativePath.startsWith('/api/essay') ||
                       relativePath.startsWith('/api/english') ||
                       relativePath.startsWith('/api/generate-variation') ||
                       relativePath.startsWith('/api/grade-variation') ||
                       relativePath.startsWith('/api/report/weekly') ||
                       relativePath.startsWith('/api/active-plan') ||
                       relativePath.startsWith('/api/feynman') ||
                       relativePath.startsWith('/api/mentor') ||
                       relativePath.startsWith('/api/config') ||
                       relativePath.startsWith('/api/tts') ||
                       relativePath.startsWith('/api/transcribe');

    if (isLlmRoute) {
      const customGeminiKey = localStorage.getItem('ai_tutor_gemini_key');
      if (customGeminiKey && customGeminiKey.trim()) {
        headers['x-gemini-api-key'] = customGeminiKey.trim();
      }

      const customDeepseekKey = localStorage.getItem('ai_tutor_deepseek_key');
      if (customDeepseekKey && customDeepseekKey.trim()) {
        headers['x-deepseek-api-key'] = customDeepseekKey.trim();
        const customDeepseekUrl = localStorage.getItem('ai_tutor_deepseek_url');
        if (customDeepseekUrl && customDeepseekUrl.trim()) {
          headers['x-deepseek-api-url'] = customDeepseekUrl.trim();
        }
      }

      const customSiliconflowKey = localStorage.getItem('ai_tutor_siliconflow_key');
      if (customSiliconflowKey && customSiliconflowKey.trim()) {
        headers['x-siliconflow-api-key'] = customSiliconflowKey.trim();
      }

      const customDashscopeKey = localStorage.getItem('ai_tutor_dashscope_key');
      if (customDashscopeKey && customDashscopeKey.trim()) {
        headers['x-dashscope-api-key'] = customDashscopeKey.trim();
      }

      const customZhipuKey = localStorage.getItem('ai_tutor_zhipu_key');
      if (customZhipuKey && customZhipuKey.trim()) {
        headers['x-zhipu-api-key'] = customZhipuKey.trim();
      }

      const customOpenaiKey = localStorage.getItem('ai_tutor_openai_key');
      if (customOpenaiKey && customOpenaiKey.trim()) {
        headers['x-openai-api-key'] = customOpenaiKey.trim();
        const customApiUrl = localStorage.getItem('ai_tutor_custom_api_url');
        if (customApiUrl && customApiUrl.trim()) {
          headers['x-custom-api-url'] = customApiUrl.trim();
        }
      }

      // 全站模型偏好透传：确保 15 个二级弹窗（整页秒批/模考/错题变式/费曼/周报等）100% 遵循用户在设置里选择的引擎
      const preferredModel = localStorage.getItem('ai_tutor_chat_model');
      if (preferredModel && preferredModel.trim() && !headers['x-preferred-model']) {
        headers['x-preferred-model'] = preferredModel.trim();
      }
    }

    // Generate and inject request signature if token is available
    if (token) {
      const method = (fetchOptions.method || 'GET').toUpperCase();
      const cleanPath = relativePath.split('?')[0];
      const timestamp = Date.now().toString();
      const bodyStr = typeof fetchOptions.body === 'string' ? fetchOptions.body : '';

      let formFieldsStr = '';
      let fileFieldsStr = '';

      if (fetchOptions.body instanceof FormData) {
        const formFields = {};
        const fileFields = [];
        for (const [key, value] of fetchOptions.body.entries()) {
          if (typeof value === 'string') {
            formFields[key] = value;
          } else if (value instanceof File) {
            fileFields.push(`${key}:${value.name}:${value.size}`);
          } else if (value instanceof Blob) {
            let defaultName = value.name;
            if (!defaultName) {
              if (key === 'audio') {
                defaultName = value.type?.includes('mp4') ? 'voice.mp4' : (value.type?.includes('aac') ? 'voice.aac' : (value.type?.includes('webm') ? 'voice.webm' : 'voice.wav'));
              } else if (key === 'image') {
                defaultName = 'image.jpg';
              } else {
                defaultName = `${key}.bin`;
              }
            }
            fileFields.push(`${key}:${defaultName}:${value.size}`);
          }
        }
        formFieldsStr = JSON.stringify(formFields);
        fileFieldsStr = fileFields.join(',');
      }

      const encodedFormFields = encodeURIComponent(formFieldsStr);
      const encodedFileFields = encodeURIComponent(fileFieldsStr);

      const signature = await generateSignature(token, cleanPath, method, bodyStr, timestamp, encodedFormFields, encodedFileFields);
      if (signature) {
        headers['x-timestamp'] = timestamp;
        headers['x-signature'] = signature;
        if (fetchOptions.body instanceof FormData) {
          headers['x-form-fields'] = encodedFormFields;
          headers['x-file-fields'] = encodedFileFields;
        }
      }
    }
  }

  fetchOptions.headers = headers;
  const response = await fetch(url, fetchOptions);
  try {
    const issuedStudentToken = response?.headers?.get?.('x-student-session-token');
    if (issuedStudentToken) {
      safeSessionStorageSet('student_session_token', issuedStudentToken);
      safeLocalStorageSet('ai_tutor_student_session_token', issuedStudentToken);
    }
  } catch {}

  // 华为/安卓 APK 旧端冷启动或会话密钥轮换遇 401 时：自动静默重新 bootstrap 会话并单次透明重试
  const isRefreshableStudentApi =
    relativePath.startsWith('/api/') &&
    !relativePath.startsWith('/api/auth/session') &&
    !relativePath.startsWith('/api/admin') &&
    !relativePath.startsWith('/api/membership/admin') &&
    !relativePath.startsWith('/api/export') &&
    !relativePath.startsWith('/api/import');

  if (response?.status === 401 && !_retried401 && isRefreshableStudentApi) {
    const freshToken = await refreshStudentSessionOnce();
    if (freshToken) {
      return authFetch(path, {
        ...rawOptions,
        _retried401: true,
        headers: {
          ...(rawOptions.headers || {}),
          'x-student-session-token': freshToken
        }
      });
    }
  }

  return response;
}

const migrateGrade = (g) => {
  if (!g) return '';
  const sg = String(g);
  
  // Legacy exact matches
  const legacyMap = {
    '一年级上册': '1_up', '一年级下册': '1_down',
    '二年级上册': '2_up', '二年级下册': '2_down',
    '三年级上册': '3_up', '三年级下册': '3_down',
    '四年级上册': '4_up', '四年级下册': '4_down',
    '五年级上册': '5_up', '五年级下册': '5_down',
    '六年级上册': '6_up', '六年级下册': '6_down',
    '七年级上册': '7_up', '七年级下册': '7_down',
    '八年级上册': '8_up', '八年级下册': '8_down',
    '九年级上册': '9_up', '九年级下册': '9_down',
    '高一上册': '10_up', '高一下册': '10_down',
    '高二上册': '11_up', '高二下册': '11_down',
    '高三上册': '12_up', '高三下册': '12_down',
  };
  if (legacyMap[sg]) return legacyMap[sg];
  
  // If it's a raw number 1-12 without '_', append '_up'
  if (/^(?:[1-9]|1[0-2])$/.test(sg)) return sg + '_up';
  
  return sg;
};

function loadProfiles() {
  const saved = localStorage.getItem('ai_tutor_profiles');
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const seenIds = new Set();
        const cleaned = [];
        for (const p of parsed) {
          if (!p || typeof p !== 'object' || !p.id || seenIds.has(p.id)) continue;
          seenIds.add(p.id);
          cleaned.push({
            ...p,
            name: (!p.name || p.name === '默认用户' || (p.id === 'default' && p.name === '曾练')) ? '同学' : p.name,
            grade: (!p.grade || p.grade === 'unknown') ? '7_up' : (migrateGrade(p.grade) || '7_up'),
            edition: p.edition || '人教版'
          });
        }
        if (cleaned.length > 0) return cleaned;
      }
    } catch (e) { /* ignore */ }
  }
  const existingGrade = localStorage.getItem('ai_tutor_grade') || '';
  return [{ id: 'default', name: '同学', grade: migrateGrade(existingGrade) || '7_up', edition: '人教版' }];
}

const getProfileDefaultPreferences = (grade) => {
  const rawGrade = grade ? parseInt(String(grade).replace(/\D/g, ''), 10) : 7;
  return {
    subject: rawGrade <= 3 ? '语文' : '数学',
    socraticLevel: 'guided',
    persona: rawGrade <= 3 ? 'lion' : (rawGrade <= 6 ? 'sister' : 'owl'),
    pinyinMode: rawGrade <= 3
  };
};

export const sanitizeSubjectForGrade = (grade, subject) => {
  const rawGrade = grade ? parseInt(String(grade).replace(/\D/g, ''), 10) : 7;
  const normalized = subject === '道法' ? (rawGrade >= 10 ? '思想政治' : '道德与法治') : (subject === '生物' ? '生物学' : subject);
  if (rawGrade <= 2) {
    const lowerPrimarySubjects = ['语文', '数学', ''];
    if (lowerPrimarySubjects.includes(normalized)) return normalized;
    return '数学';
  }
  if (rawGrade <= 6) {
    const primarySubjects = ['语文', '数学', '英语', '科学', ''];
    if (primarySubjects.includes(normalized)) return normalized;
    return rawGrade <= 3 ? '语文' : '数学';
  }
  if (rawGrade === 7) {
    const g7Subjects = ['语文', '数学', '英语', '道德与法治', '历史', '地理', '生物学', '生物', ''];
    if (g7Subjects.includes(subject)) return subject;
    if (g7Subjects.includes(normalized)) return normalized;
    return '数学';
  }
  if (rawGrade === 8) {
    const g8Subjects = ['语文', '数学', '英语', '道德与法治', '历史', '地理', '生物学', '生物', '物理', ''];
    if (g8Subjects.includes(subject)) return subject;
    if (g8Subjects.includes(normalized)) return normalized;
    return '数学';
  }
  if (rawGrade === 9) {
    const g9Subjects = ['语文', '数学', '英语', '道德与法治', '历史', '物理', '化学', ''];
    if (g9Subjects.includes(subject)) return subject;
    if (g9Subjects.includes(normalized)) return normalized;
    return '数学';
  }
  // 高中（10-12 年级）严格学科白名单：过滤小学专属「科学」，将初中「道德与法治/道法」映射为「思想政治」
  if (normalized === '道德与法治' || normalized === '政治') return '思想政治';
  const highSchoolSubjects = ['语文', '数学', '英语', '物理', '化学', '生物学', '生物', '历史', '地理', '思想政治', ''];
  if (highSchoolSubjects.includes(subject)) return subject;
  if (highSchoolSubjects.includes(normalized)) return normalized;
  return '数学';
};

const getProfilePref = (profileId, key, fallback) => {
  if (typeof window === 'undefined' || !window.localStorage) return fallback;
  const scopedKey = `ai_tutor_${profileId}_${key}`;
  const val = localStorage.getItem(scopedKey);
  if (val !== null && val !== undefined && val !== '') return val;
  if (profileId === 'default') {
    const legacyVal = localStorage.getItem(`ai_tutor_${key}`);
    if (legacyVal !== null && legacyVal !== undefined && legacyVal !== '') {
      safeLocalStorageSet(scopedKey, legacyVal);
      return legacyVal;
    }
  }
  return fallback;
};

const setProfilePref = (profileId, key, val) => {
  if (typeof window === 'undefined' || !window.localStorage) return;
  const scopedKey = `ai_tutor_${profileId}_${key}`;
  safeLocalStorageSet(scopedKey, String(val));
};

export function AppProvider({ children }) {
  const [backendUrl, setBackendUrl] = useState(() => {
    const saved = localStorage.getItem('ai_tutor_backend_url');
    return saved || getDefaultBackendUrl();
  });
  const [apiToken, setApiToken] = useState(() => {
    const encrypted = localStorage.getItem('ai_tutor_api_token');
    return decryptData(encrypted) || '';
  });
  const [profiles, setProfiles] = useState(loadProfiles);
  const [currentProfileId, setCurrentProfileId] = useState(() =>
    localStorage.getItem('ai_tutor_active_profile') || 'default'
  );
  const currentProfileIdRef = useRef(currentProfileId);
  const profilesRef = useRef(profiles);
  profilesRef.current = profiles;
  const [sessionReady, setSessionReady] = useState(false);

  const [selectedSubject, setSelectedSubjectState] = useState(() => {
    const initialId = localStorage.getItem('ai_tutor_active_profile') || 'default';
    const initProfiles = loadProfiles();
    const p = initProfiles.find(x => x.id === initialId) || initProfiles[0];
    const def = getProfileDefaultPreferences(p?.grade);
    const sub = getProfilePref(initialId, 'subject', def.subject);
    return sanitizeSubjectForGrade(p?.grade, sub);
  });
  const [socraticLevel, setSocraticLevelState] = useState(() => {
    const initialId = localStorage.getItem('ai_tutor_active_profile') || 'default';
    const lvl = getProfilePref(initialId, 'socratic_level', 'guided');
    return lvl === 'socratic' ? 'guided' : lvl;
  });
  const [autoRead, setAutoRead] = useState(false);
  const [settings, setSettings] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('ai_tutor_settings') || '{"parentName":"家长"}');
    } catch {
      return { parentName: '家长' };
    }
  });
  const [language, setLanguage] = useState(() => localStorage.getItem('ai_tutor_language') || 'zh-CN');
  const [isLightMode, setIsLightMode] = useState(() =>
    localStorage.getItem('ai_tutor_theme') === 'light'
  );
  const [isEinkMode, setIsEinkMode] = useState(() =>
    localStorage.getItem('ai_tutor_eink_mode') === 'true'
  );
  const [chatModel, setChatModel] = useState(() => {
    const saved = (localStorage.getItem('ai_tutor_chat_model') || '').trim();
    const hasCustomDsKey = Boolean((localStorage.getItem('ai_tutor_deepseek_key') || '').trim());
    const legacyMigrationMap = {
      'default': 'gemini-3.8-flash',
      'gemini-2.5-flash': 'gemini-3.8-flash',
      'gemini-2.5-flash-lite': 'gemini-3.5-flash-lite',
      'gemini-3-flash-preview': 'gemini-3.8-flash',
      'gemini-3-flash': 'gemini-3.8-flash',
      'gemini-3.1-flash-lite': 'gemini-3.5-flash-lite',
      'Qwen/Qwen2.5-VL-72B-Instruct': 'Qwen/Qwen3-VL-235B-A22B-Instruct',
      'Qwen/Qwen2.5-VL-7B-Instruct': 'Qwen/Qwen3-VL-30B-A3B-Instruct',
      'qwen2.5-vl-72b-instruct': 'qwen3-vl-plus',
      'glm-4v-flash': 'glm-4.6v-flash'
    };
    if (!saved) return 'gemini-3.8-flash';
    const migrated = legacyMigrationMap[saved] || saved;
    if ((migrated === 'deepseek-chat' || migrated === 'deepseek-flash') && !hasCustomDsKey) {
      return 'gemini-3.8-flash';
    }
    return migrated;
  });
  const [tutorPersona, setTutorPersonaState] = useState(() => {
    const initialId = localStorage.getItem('ai_tutor_active_profile') || 'default';
    const initProfiles = loadProfiles();
    const p = initProfiles.find(x => x.id === initialId) || initProfiles[0];
    const def = getProfileDefaultPreferences(p?.grade);
    return getProfilePref(initialId, 'persona', def.persona);
  });

  const [pinyinMode, setPinyinModeState] = useState(() => {
    const initialId = localStorage.getItem('ai_tutor_active_profile') || 'default';
    const initProfiles = loadProfiles();
    const p = initProfiles.find(x => x.id === initialId) || initProfiles[0];
    const def = getProfileDefaultPreferences(p?.grade);
    const val = getProfilePref(initialId, 'pinyin_mode', String(def.pinyinMode));
    return val === 'true';
  });

  const setSelectedSubject = useCallback((sub) => {
    setSelectedSubjectState(sub);
    const pid = currentProfileIdRef.current;
    if (pid) {
      setProfilePref(pid, 'subject', sub);
      if (pid === 'default') safeLocalStorageSet('ai_tutor_subject', sub);
    }
  }, []);

  const setSocraticLevel = useCallback((lvl) => {
    const normalized = (lvl === 'socratic') ? 'guided' : lvl;
    setSocraticLevelState(normalized);
    const pid = currentProfileIdRef.current;
    if (pid) {
      setProfilePref(pid, 'socratic_level', normalized);
      if (pid === 'default') safeLocalStorageSet('ai_tutor_socratic_level', normalized);
    }
  }, []);

  const setTutorPersona = useCallback((persona) => {
    setTutorPersonaState(persona);
    const pid = currentProfileIdRef.current;
    if (pid) {
      setProfilePref(pid, 'persona', persona);
      if (pid === 'default') safeLocalStorageSet('ai_tutor_persona', persona);
    }
  }, []);

  const setPinyinMode = useCallback((mode) => {
    setPinyinModeState(mode);
    const pid = currentProfileIdRef.current;
    if (pid) {
      setProfilePref(pid, 'pinyin_mode', String(mode));
      if (pid === 'default') safeLocalStorageSet('ai_tutor_pinyin_mode', String(mode));
    }
  }, []);

  const [isFeynmanMode, setIsFeynmanMode] = useState(() => {
    const initialId = localStorage.getItem('ai_tutor_active_profile') || 'default';
    return getProfilePref(initialId, 'feynman_mode', 'false') === 'true';
  });

  const toggleFeynmanMode = useCallback(() => {
    setIsFeynmanMode(prev => {
      const next = !prev;
      const pid = currentProfileIdRef.current || 'default';
      setProfilePref(pid, 'feynman_mode', String(next));
      return next;
    });
  }, []);

  const [membershipStatus, setMembershipStatus] = useState({
    tier: 'free',
    is_vip: false,
    days_remaining: 0
  });

  const checkMembership = useCallback(async () => {
    try {
      const res = await authFetch(`/api/membership/status?profile_id=${encodeURIComponent(currentProfileId)}`);
      if (res.ok) {
        const data = await res.json();
        setMembershipStatus(data);
      }
    } catch (err) {
      console.warn('Failed to fetch membership status:', err);
    }
  }, [currentProfileId]);

  useEffect(() => {
    if (!sessionReady) return;
    checkMembership();
  }, [checkMembership, sessionReady]);

  const t = useCallback((key) => getTranslation(language, key), [language]);

  const currentProfile = profiles?.find(p => p.id === currentProfileId) || profiles?.[0] || { id: 'default', name: '同学', grade: '7_up', edition: '人教版' };

  // Persist to localStorage & sync profile-scoped preferences（全量使用安全存储封装，永不因 QuotaExceededError 崩站）
  useEffect(() => { safeLocalStorageSet('ai_tutor_profiles', JSON.stringify(profiles)); }, [profiles]);
  useEffect(() => {
    safeLocalStorageSet('ai_tutor_active_profile', currentProfileId);
    currentProfileIdRef.current = currentProfileId;
    const target = profiles?.find(p => p.id === currentProfileId) || profiles?.[0] || { id: 'default', name: '同学', grade: '7_up', edition: '人教版' };
    const def = getProfileDefaultPreferences(target?.grade);
    const prefSubject = sanitizeSubjectForGrade(target?.grade, getProfilePref(currentProfileId, 'subject', def.subject));
    const prefSocratic = getProfilePref(currentProfileId, 'socratic_level', def.socraticLevel);
    const prefPersona = getProfilePref(currentProfileId, 'persona', def.persona);
    const prefPinyin = getProfilePref(currentProfileId, 'pinyin_mode', String(def.pinyinMode)) === 'true';
    const prefFeynman = getProfilePref(currentProfileId, 'feynman_mode', 'false') === 'true';

    setSelectedSubjectState(prefSubject);
    setSocraticLevelState(prefSocratic === 'socratic' ? 'guided' : prefSocratic);
    setTutorPersonaState(prefPersona);
    setPinyinModeState(prefPinyin);
    setIsFeynmanMode(prefFeynman);
  }, [currentProfileId, profiles]);
  useEffect(() => {
    if (backendUrl && backendUrl !== getDefaultBackendUrl()) {
      safeLocalStorageSet('ai_tutor_backend_url', backendUrl);
    } else {
      safeLocalStorageRemove('ai_tutor_backend_url');
    }
  }, [backendUrl]);
  useEffect(() => { 
    if (apiToken) {
      safeLocalStorageSet('ai_tutor_api_token', encryptData(apiToken)); 
    } else {
      safeLocalStorageRemove('ai_tutor_api_token');
    }
  }, [apiToken]);
  useEffect(() => { safeLocalStorageSet('ai_tutor_language', language); }, [language]);
  useEffect(() => { safeLocalStorageSet('ai_tutor_chat_model', chatModel); }, [chatModel]);

  useEffect(() => {
    safeLocalStorageSet('ai_tutor_theme', isLightMode ? 'light' : 'dark');
    if (isLightMode) {
      document.body.classList.add('light-mode');
    } else {
      document.body.classList.remove('light-mode');
    }
  }, [isLightMode]);

  useEffect(() => {
    safeLocalStorageSet('ai_tutor_eink_mode', isEinkMode ? 'true' : 'false');
    if (isEinkMode) {
      document.documentElement.classList.add('eink-mode');
      document.body.classList.add('eink-mode');
    } else {
      document.documentElement.classList.remove('eink-mode');
      document.body.classList.remove('eink-mode');
    }
  }, [isEinkMode]);

  // 多标签页基础状态同步：防标签页 A 新建/切换档案或切主题被标签页 B 旧状态覆盖
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onStorageSync = (e) => {
      if (!e || !e.key || e.newValue === null) return;
      if (e.key === 'ai_tutor_profiles') {
        try {
          const parsed = JSON.parse(e.newValue);
          if (Array.isArray(parsed) && parsed.length > 0) setProfiles(parsed);
        } catch {}
      } else if (e.key === 'ai_tutor_active_profile' && e.newValue) {
        currentProfileIdRef.current = e.newValue;
        setCurrentProfileId(e.newValue);
      } else if (e.key === 'ai_tutor_theme') {
        setIsLightMode(e.newValue === 'light');
      } else if (e.key === 'ai_tutor_eink_mode') {
        setIsEinkMode(e.newValue === 'true');
      } else if (e.key === 'ai_tutor_chat_model' && e.newValue) {
        setChatModel(e.newValue);
      }
    };
    window.addEventListener('storage', onStorageSync);
    return () => window.removeEventListener('storage', onStorageSync);
  }, []);

  const toggleEinkMode = useCallback(() => {
    setIsEinkMode(prev => !prev);
  }, []);

  // 启动时主动向后端初始化/续期服务端签名的学生隔离会话（按设备持久化，彻底杜绝新访客共用 default 串档或首屏抢跑 403）
  useEffect(() => {
    let active = true;
    const initSession = async () => {
      try {
        const existingToken = sessionStorage.getItem('student_session_token') || localStorage.getItem('ai_tutor_student_session_token') || '';
        const localOfflinePids = (profilesRef.current || [])
          .map(p => p?.id)
          .filter(id => typeof id === 'string' && /^p_[a-zA-Z0-9]{10,24}$/.test(id));
        const res = await authFetch('/api/auth/session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            existing_token: existingToken || undefined,
            prefer_default: false,
            profile_id: currentProfileIdRef.current !== 'default' ? currentProfileIdRef.current : undefined,
            local_profiles: localOfflinePids.length > 0 ? localOfflinePids : undefined
          })
        });
        if (active && res.ok) {
          const data = await res.json();
          if (data?.session_token) {
            safeSessionStorageSet('student_session_token', data.session_token);
            safeLocalStorageSet('ai_tutor_student_session_token', data.session_token);
          }
          const serverPid = typeof data?.profile_id === 'string' ? data.profile_id.trim() : '';
          const allowedList = Array.isArray(data?.profiles) ? data.profiles : [];
          if (serverPid && serverPid !== 'default') {
            // 先于 setProfiles / setCurrentProfileId 同步完成偏好与离线缓存迁移，彻底消除首屏会话握手瞬间的学科重置竞态
            const prevSnapshot = profilesRef.current || [];
            const prevDefaultProfile = prevSnapshot.find(x => x && x.id === 'default');
            const prevActiveProfile = prevSnapshot.find(x => x && x.id === currentProfileIdRef.current) || prevDefaultProfile;
            ['subject', 'socratic_level', 'persona', 'pinyin_mode', 'feynman_mode'].forEach((k) => {
              const oldVal = localStorage.getItem(`ai_tutor_default_${k}`) || localStorage.getItem(`ai_tutor_${k}`);
              if (oldVal && !localStorage.getItem(`ai_tutor_${serverPid}_${k}`)) {
                safeLocalStorageSet(`ai_tutor_${serverPid}_${k}`, oldVal);
              }
            });
            ['mistakes_cache', 'chapters_cache', 'user_exp', 'feynman_stars'].forEach((cachePrefix) => {
              const oldCache = localStorage.getItem(`ai_tutor_${cachePrefix}_default`);
              if (oldCache && !localStorage.getItem(`ai_tutor_${cachePrefix}_${serverPid}`)) {
                safeLocalStorageSet(`ai_tutor_${cachePrefix}_${serverPid}`, oldCache);
              }
            });

            // 将本地 'default' 占位主档案升级绑定到服务端签发的独立 stu_* 档案，并清理无权访问的残留孤儿 stu_* 档案
            setProfiles(prev => {
              const migrated = [];
              const seen = new Set();
              let hasServerPid = false;
              for (const item of prev) {
                if (!item || !item.id) continue;
                if (item.id === 'default') {
                  if (!seen.has(serverPid)) {
                    seen.add(serverPid);
                    hasServerPid = true;
                    migrated.push({ ...item, id: serverPid });
                  }
                  continue;
                }
                // 丢弃不在当前服务端授权列表里的过期/他人 stu_* 孤儿缓存（防首访/切档无限 403）
                if (item.id.startsWith('stu_') && allowedList.length > 0 && !allowedList.includes(item.id)) {
                  continue;
                }
                if (!seen.has(item.id)) {
                  seen.add(item.id);
                  if (item.id === serverPid) hasServerPid = true;
                  migrated.push(item);
                }
              }
              if (!hasServerPid) {
                migrated.unshift({
                  id: serverPid,
                  name: prevActiveProfile?.name || '同学',
                  grade: prevActiveProfile?.grade || '7_up',
                  edition: prevActiveProfile?.edition || '人教版'
                });
              }
              return migrated;
            });

            const curId = currentProfileIdRef.current;
            if (!curId || curId === 'default' || (curId.startsWith('stu_') && allowedList.length > 0 && !allowedList.includes(curId))) {
              currentProfileIdRef.current = serverPid;
              safeLocalStorageSet('ai_tutor_active_profile', serverPid);
              setCurrentProfileId(serverPid);
            }
          }
        }
      } catch (e) {
        console.warn('[AuthSession] 后端会话初始化降级（可能处于离线状态）:', e?.message || e);
      } finally {
        if (active) setSessionReady(true);
      }
    };
    initSession();
    return () => { active = false; };
  }, [backendUrl]);

  const handleProfileChange = useCallback((profileId) => {
    if (profileId === 'ADD_NEW') {
      return 'ADD_NEW';
    }
    currentProfileIdRef.current = profileId;
    setCurrentProfileId(profileId);

    // 同步向后端切换当前会话活跃档案（仅对服务端签发的档案或 default 生效）
    authFetch('/api/auth/profiles', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'switch', profile_id: profileId })
    })
      .then(r => (r.ok ? r.json() : null))
      .then(data => {
        if (data?.session_token) {
          safeSessionStorageSet('student_session_token', data.session_token);
          safeLocalStorageSet('ai_tutor_student_session_token', data.session_token);
        }
      })
      .catch(() => {});

    const target = profiles?.find(p => p.id === profileId) || profiles?.[0] || { id: 'default', name: '同学', grade: '7_up', edition: '人教版' };
    const def = getProfileDefaultPreferences(target?.grade);
    const prefSubject = sanitizeSubjectForGrade(target?.grade, getProfilePref(profileId, 'subject', def.subject));
    const prefSocratic = getProfilePref(profileId, 'socratic_level', def.socraticLevel);
    const prefPersona = getProfilePref(profileId, 'persona', def.persona);
    const prefPinyin = getProfilePref(profileId, 'pinyin_mode', String(def.pinyinMode)) === 'true';
    const prefFeynman = getProfilePref(profileId, 'feynman_mode', 'false') === 'true';

    setSelectedSubjectState(prefSubject);
    setSocraticLevelState(prefSocratic === 'socratic' ? 'guided' : prefSocratic);
    setTutorPersonaState(prefPersona);
    setPinyinModeState(prefPinyin);
    setIsFeynmanMode(prefFeynman);
    return 'changed';
  }, [profiles]);

  const handleAddProfile = useCallback(async (name, grade, edition) => {
    const generateStrongOfflineProfileId = () => {
      try {
        if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
          return 'p_' + crypto.randomUUID().replace(/-/g, '').slice(0, 16);
        }
        if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
          const bytes = new Uint8Array(8);
          crypto.getRandomValues(bytes);
          return 'p_' + Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
        }
      } catch {}
      return 'p_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
    };
    let authoritativeId = generateStrongOfflineProfileId();
    try {
      // 确保学生隔离会话已初始化
      if (!sessionStorage.getItem('student_session_token')) {
        const sessRes = await authFetch('/api/auth/session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prefer_default: true })
        });
        if (sessRes.ok) {
          const sessData = await sessRes.json();
          if (sessData?.session_token) {
            safeSessionStorageSet('student_session_token', sessData.session_token);
          }
        }
      }
      const createRes = await authFetch('/api/auth/profiles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'create', name, grade, edition: edition || '人教版' })
      });
      if (createRes.ok) {
        const data = await createRes.json();
        if (data?.profile_id) {
          authoritativeId = data.profile_id;
        }
        if (data?.session_token) {
          safeSessionStorageSet('student_session_token', data.session_token);
          safeLocalStorageSet('ai_tutor_student_session_token', data.session_token);
        }
      }
    } catch (e) {
      console.warn('[Profiles] 创建后端子档案失败，回退本地档案ID:', e?.message || e);
    }

    const newProfile = { id: authoritativeId, name, grade: grade || '7_up', edition: edition || '人教版' };
    setProfiles(prev => [...prev, newProfile]);
    currentProfileIdRef.current = newProfile.id;
    setCurrentProfileId(newProfile.id);

    const rawGrade = newProfile.grade ? parseInt(String(newProfile.grade).split('_')[0], 10) : 7;
    const defaultSubject = rawGrade <= 3 ? '语文' : '数学';
    const defaultPersona = rawGrade <= 3 ? 'lion' : 'owl';
    const defaultPinyin = rawGrade <= 3;
    const defaultSocratic = 'guided';

    setProfilePref(newProfile.id, 'subject', defaultSubject);
    setProfilePref(newProfile.id, 'socratic_level', defaultSocratic);
    setProfilePref(newProfile.id, 'persona', defaultPersona);
    setProfilePref(newProfile.id, 'pinyin_mode', String(defaultPinyin));

    setSelectedSubjectState(defaultSubject);
    setSocraticLevelState(defaultSocratic);
    setTutorPersonaState(defaultPersona);
    setPinyinModeState(defaultPinyin);
    return newProfile;
  }, []);

  const handleDeleteProfile = useCallback((profileId) => {
    try {
      // 彻底清理该子档案精确键与带年级/学科后缀的派生前缀缓存，杜绝孤儿缓存泄漏
      const exactKeys = [
        `ai_tutor_${profileId}_subject`,
        `ai_tutor_${profileId}_socratic_level`,
        `ai_tutor_${profileId}_persona`,
        `ai_tutor_${profileId}_pinyin_mode`,
        `ai_tutor_${profileId}_feynman_mode`,
        `ai_tutor_mistakes_cache_${profileId}`,
        `ai_tutor_chapters_cache_${profileId}`,
        `ai_tutor_user_exp_${profileId}`,
        `ai_tutor_feynman_stars_${profileId}`
      ];
      exactKeys.forEach(k => localStorage.removeItem(k));
      const dynamicPrefixes = [
        `ai_tutor_chapters_cache_${profileId}_`,
        `ai_tutor_${profileId}_`,
        `family_gate_verified_until_${profileId}`,
        `ai_tutor_exam_draft_${profileId}_`
      ];
      const keysToDelete = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && dynamicPrefixes.some(prefix => k.startsWith(prefix))) {
          keysToDelete.push(k);
        }
      }
      keysToDelete.forEach(k => localStorage.removeItem(k));
    } catch {}
    if (profileId && profileId !== 'default') {
      authFetch('/api/auth/profiles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete', profile_id: profileId })
      })
        .then(r => (r.ok ? r.json() : null))
        .then(data => {
          if (data?.session_token) {
            safeSessionStorageSet('student_session_token', data.session_token);
            safeLocalStorageSet('ai_tutor_student_session_token', data.session_token);
          }
        })
        .catch(() => {});
    }
    const wasDeletingActive = currentProfileIdRef.current === profileId;
    setProfiles(prev => {
      const remaining = prev.filter(p => p.id !== profileId);
      const nextList = remaining.length > 0 ? remaining : [{ id: 'default', name: '同学', grade: '7_up', edition: '人教版' }];
      if (wasDeletingActive || !nextList.some(p => p.id === currentProfileIdRef.current)) {
        const nextActive = nextList[0];
        const nextId = nextActive.id;
        setCurrentProfileId(nextId);
        currentProfileIdRef.current = nextId;

        // 同步恢复新活跃档案的合法学科与心智偏好，杜绝删掉高二物理档案切回小学后顶栏滞留“物理”
        const def = getProfileDefaultPreferences(nextActive.grade);
        const safeSubject = sanitizeSubjectForGrade(nextActive.grade, getProfilePref(nextId, 'subject', def.subject));
        const prefSocratic = getProfilePref(nextId, 'socratic_level', def.socraticLevel);
        const prefPersona = getProfilePref(nextId, 'persona', def.persona);
        const prefPinyin = getProfilePref(nextId, 'pinyin_mode', String(def.pinyinMode)) === 'true';
        const prefFeynman = getProfilePref(nextId, 'feynman_mode', 'false') === 'true';

        setSelectedSubjectState(safeSubject);
        setSocraticLevelState(prefSocratic === 'socratic' ? 'guided' : prefSocratic);
        setTutorPersonaState(prefPersona);
        setPinyinModeState(prefPinyin);
        setIsFeynmanMode(prefFeynman);
      }
      return nextList;
    });
  }, []);

  const handleRenameProfile = useCallback((profileId, newName) => {
    if (!newName || !newName.trim()) return;
    setProfiles(prev => prev.map(p => p.id === profileId ? { ...p, name: newName.trim() } : p));
  }, []);

  const handleGradeChange = useCallback((val) => {
    if (!val || !String(val).trim()) return;
    setProfiles(prev => prev.map(p => p.id === currentProfileId ? { ...p, grade: val } : p));
    const validSubject = sanitizeSubjectForGrade(val, selectedSubject);
    if (validSubject !== selectedSubject) {
      setSelectedSubject(validSubject);
    }
  }, [currentProfileId, selectedSubject, setSelectedSubject]);

  const handleEditionChange = useCallback((val) => {
    setProfiles(prev => prev.map(p => p.id === currentProfileId ? { ...p, edition: val } : p));
  }, [currentProfileId]);

  // 生成当前学生档案的 HMAC 签名云端同步恢复码（换机/清缓存找回错题本与 VIP）
  const handleGenerateRecoveryCode = useCallback(async (profileObj = null) => {
    const target = profileObj || profilesRef.current?.find(p => p.id === currentProfileIdRef.current) || { id: currentProfileIdRef.current, name: '同学', grade: '7_up', edition: '人教版' };
    const res = await authFetch('/api/auth/recovery-code', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        profile_id: target.id,
        name: target.name || '同学',
        grade: target.grade || '7_up',
        edition: target.edition || '人教版'
      })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.recovery_code) {
      throw new Error(data?.error || '生成同步恢复码失败，请稍后重试');
    }
    return data;
  }, []);

  // 凭同步恢复码在新设备/清缓存后无缝恢复学生档案、云端错题本与 VIP 权益
  const handleRestoreRecoveryCode = useCallback(async (rawCode) => {
    const cleanCode = String(rawCode || '').trim();
    if (!cleanCode) {
      throw new Error('请先粘贴完整的同步恢复码');
    }
    const res = await authFetch('/api/auth/restore-session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ recovery_code: cleanCode })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.profile?.id) {
      throw new Error(data?.error || '同步恢复码无效或已过期');
    }
    if (data.session_token) {
      safeSessionStorageSet('student_session_token', data.session_token);
      safeLocalStorageSet('ai_tutor_student_session_token', data.session_token);
    }
    const restored = data.profile;
    setProfiles(prev => {
      const exists = prev.some(p => p.id === restored.id);
      if (exists) {
        return prev.map(p => p.id === restored.id ? { ...p, ...restored } : p);
      }
      return [restored, ...prev.filter(p => p.id !== 'default')];
    });
    currentProfileIdRef.current = restored.id;
    setCurrentProfileId(restored.id);
    safeLocalStorageSet('ai_tutor_active_profile', restored.id);
    try {
      const mRes = await authFetch(`/api/membership/status?profile_id=${encodeURIComponent(restored.id)}`);
      if (mRes.ok) {
        const mData = await mRes.json();
        setMembershipStatus(mData);
      }
    } catch {}
    return data;
  }, []);

  const selectedGrade = currentProfile?.grade || '7_up';

  const value = useMemo(() => ({
    backendUrl, setBackendUrl,
    apiToken, setApiToken,
    sessionReady,
    profiles, currentProfileId, currentProfile,
    selectedGrade,
    setCurrentProfileId, handleProfileChange,
    handleAddProfile, handleDeleteProfile, handleRenameProfile,
    handleGenerateRecoveryCode, handleRestoreRecoveryCode,
    selectedSubject, setSelectedSubject,
    socraticLevel, setSocraticLevel,
    autoRead, setAutoRead,
    settings, setSettings,
    isLightMode, setIsLightMode,
    isEinkMode, setIsEinkMode, toggleEinkMode,
    tutorPersona, setTutorPersona,
    membershipStatus, setMembershipStatus, checkMembership,
    handleGradeChange,
    handleEditionChange,
    getApiUrl,
    authFetch,
    language, setLanguage, t,
    chatModel, setChatModel,
    pinyinMode, setPinyinMode,
    isFeynmanMode, setIsFeynmanMode, toggleFeynmanMode
  }), [
    backendUrl, setBackendUrl, apiToken, setApiToken, sessionReady, profiles, currentProfileId, currentProfile, selectedGrade,
    setCurrentProfileId, handleProfileChange, handleAddProfile, handleDeleteProfile, handleRenameProfile,
    handleGenerateRecoveryCode, handleRestoreRecoveryCode,
    selectedSubject, setSelectedSubject, socraticLevel, setSocraticLevel, autoRead, setAutoRead,
    settings, setSettings, isLightMode, setIsLightMode, isEinkMode, setIsEinkMode, toggleEinkMode,
    tutorPersona, setTutorPersona, membershipStatus, setMembershipStatus, checkMembership,
    handleGradeChange, handleEditionChange, language, setLanguage, t,
    chatModel, setChatModel, pinyinMode, setPinyinMode, isFeynmanMode, setIsFeynmanMode, toggleFeynmanMode
  ]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useAppStore() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useAppStore must be used within AppProvider');
  return ctx;
}

export { getApiUrl, authFetch, getApiToken, GRADE_MAP, isNativeMobilePlatform, getDefaultBackendUrl, AppContext };
