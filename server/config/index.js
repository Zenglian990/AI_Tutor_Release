require('dotenv').config({ override: true });

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const logger = require('../services/logger');

const PORT = process.env.PORT || 3001;
const isTestEnv = process.env.NODE_ENV === 'test' ||
  process.execArgv.some(arg => arg.includes('--test')) ||
  process.argv.some(arg => arg.includes('test'));
const NODE_ENV = process.env.NODE_ENV || (isTestEnv ? 'test' : 'production');
const EMBED_MODEL = process.env.EMBED_MODEL || 'gemini-embedding-001';
const CHAT_MODEL = process.env.CHAT_MODEL || 'gemini-3.8-flash';
const CHAT_LITE_MODEL = process.env.CHAT_LITE_MODEL || 'gemini-3.5-flash-lite';
const PREMIUM_GEMINI_MODEL = process.env.PREMIUM_GEMINI_MODEL || 'gemini-4-hydrogen';
const DEEPSEEK_API_KEY = (process.env.DEEPSEEK_API_KEY || '').trim();
const DEEPSEEK_API_URL = process.env.DEEPSEEK_API_URL || 'https://api.deepseek.com/v1';
const DEEPSEEK_CHAT_MODEL = process.env.DEEPSEEK_CHAT_MODEL || 'deepseek-flash';
const DEFAULT_PROVIDER = (process.env.DEFAULT_PROVIDER || (DEEPSEEK_API_KEY ? 'deepseek' : 'gemini')).trim().toLowerCase();
const DB_PATH = path.join(__dirname, '..', '..', 'data/lancedb');
const SQLITE_DB_PATH = process.env.SQLITE_DB_PATH || path.join(__dirname, '..', '..', 'data/mistakes.db');
const PERSIST_STATE_DIR = (process.env.PERSIST_STATE_DIR || '').trim();

// 已废除的公开静态万能令牌黑名单
const DEPRECATED_STATIC_TOKENS = new Set([
  'ait_ca1b54fffe5ac87ec1c65026ed0636aa7712941d053f3359f399e117200938a3',
  'ai-tutor-zenglian-2026-auth-token-prod-v1'
]);

const PLACEHOLDER_SECRETS = new Set([
  'change-me-to-a-random-string',
  'ai-tutor-default-token-change-me',
  'your_api_token_here',
  'your_gemini_api_key_here'
]);

function normalizeSecret(raw, minLength = 1) {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length < minLength) return null;
  if (DEPRECATED_STATIC_TOKENS.has(trimmed) || PLACEHOLDER_SECRETS.has(trimmed)) {
    return null;
  }
  return trimmed;
}

// API Key 池 —— 严格仅从环境变量读取，不再为测试环境自动注入假 Key
const API_KEYS = (() => {
  const keys = [];
  for (let i = 1; i <= 100; i++) {
    const keyName = i === 1 ? 'GEMINI_API_KEY' : `GEMINI_API_KEY_${i}`;
    const key = process.env[keyName];
    if (key && key.trim() && !PLACEHOLDER_SECRETS.has(key.trim())) {
      keys.push(key.trim());
    }
  }
  return keys;
})();

// Optional HTTP proxy for reaching Google APIs - dynamically check listening ports
const proxyUrl = (() => {
  const envProxy = process.env.HTTP_PROXY || process.env.PROXY_URL || '';

  const getPort = (urlStr) => {
    const match = urlStr.match(/:(\d+)/);
    return match ? parseInt(match[1], 10) : null;
  };

  const envPort = envProxy ? getPort(envProxy) : null;

  if (envPort) {
    const isLocalhost = !envProxy || envProxy.includes('127.0.0.1') || envProxy.includes('localhost') || envProxy.includes('::1');
    if (!isLocalhost) {
      return envProxy;
    }

    try {
      const execSync = require('child_process').execSync;
      const netstatOut = execSync('netstat -an', { encoding: 'utf8', timeout: 500 });
      const portRegex = new RegExp(`(?:127\\.0\\.0\\.1|0\\.0\\.0\\.0|::1|:::|\\*):${envPort}\\s+.*\\bLISTEN(?:ING)?\\b`, 'i');
      if (portRegex.test(netstatOut)) {
        return envProxy;
      } else {
        return null;
      }
    } catch (e) {
      return envProxy;
    }
  }

  return null;
})();

/**
 * 统一密钥持久化读写助手：
 * - 若配置了 PERSIST_STATE_DIR（如 Cloud Run 的 /mnt/ai-tutor-state），生产环境亦优先读写该目录，确保容器缩容/冷启动后会话令牌与同步恢复码持续有效；
 * - 未配置 PERSIST_STATE_DIR 且处于非生产环境时，回退至项目本地 data/ 目录；
 * - 严禁打印任何密钥明文。
 */
function resolveSecretPersistDirs() {
  const dirs = [];
  if (PERSIST_STATE_DIR) dirs.push(PERSIST_STATE_DIR);
  const localDataDir = path.join(__dirname, '..', '..', 'data');
  if (NODE_ENV !== 'production' || !PERSIST_STATE_DIR) {
    dirs.push(localDataDir);
  }
  return dirs;
}

function loadPersistedSecret(fileName, validate) {
  for (const dir of resolveSecretPersistDirs()) {
    const fp = path.join(dir, fileName);
    try {
      if (fs.existsSync(fp)) {
        const raw = fs.readFileSync(fp, 'utf8').trim();
        const valid = validate(raw);
        if (valid) return valid;
      }
    } catch {
      // 忽略单目录读取失败，尝试下一候选路径
    }
  }
  return null;
}

function persistSecretFile(fileName, valueStr) {
  // 生产环境仅在显式配置了 PERSIST_STATE_DIR 时持久化；非生产环境持久化至 PERSIST_STATE_DIR 或 data/
  const targetDir = PERSIST_STATE_DIR || (NODE_ENV !== 'production' ? path.join(__dirname, '..', '..', 'data') : '');
  if (!targetDir) return false;
  try {
    if (!fs.existsSync(targetDir)) fs.mkdirSync(targetDir, { recursive: true });
    const fp = path.join(targetDir, fileName);
    try {
      fs.writeFileSync(fp, valueStr, { mode: 0o600 });
    } catch {
      // 兼容 GCS FUSE 等不支持 POSIX mode 变更的挂载卷
      fs.writeFileSync(fp, valueStr);
    }
    return true;
  } catch (err) {
    logger.warn(`[Config] Failed to persist ${fileName} to ${targetDir}: ${err.message}`);
    return false;
  }
}

// 主管理员 API_TOKEN —— 仅从高强度环境变量或非黑名单持久文件读取，绝不回退静态默认串
const API_TOKEN = (() => {
  const rawEnv = process.env.API_TOKEN;
  if (rawEnv && DEPRECATED_STATIC_TOKENS.has(rawEnv.trim())) {
    logger.error('[Security] 检测到已废除的公开静态 API_TOKEN，已强制忽略！请通过环境变量设置高强度随机密钥。');
  }
  const validEnv = normalizeSecret(rawEnv, 24);
  if (validEnv) return validEnv;

  const savedToken = loadPersistedSecret('api_token', raw => normalizeSecret(raw, 32));
  if (savedToken) return savedToken;

  const generatedToken = `ait_${crypto.randomBytes(32).toString('hex')}`;
  if (persistSecretFile('api_token', generatedToken)) {
    logger.info('   [SUCCESS] Persisted fresh random API_TOKEN to secret store');
  } else if (NODE_ENV === 'production') {
    logger.warn('[Config] 生产环境未配置有效 API_TOKEN 且无 PERSIST_STATE_DIR，已启用进程内存随机高强度 API_TOKEN。');
  }

  return generatedToken;
})();

// 首次初始化管理员 PIN 所需部署口令
const ADMIN_SETUP_SECRET = normalizeSecret(process.env.ADMIN_SETUP_SECRET, 8);

// 家长/学生会话与同步码主签名密钥：优先环境变量 -> 其次 PERSIST_STATE_DIR 持久化 -> 最后内存随机
const PARENT_SESSION_SECRET = (() => {
  const fromEnv = normalizeSecret(process.env.PARENT_SESSION_SECRET, 16);
  if (fromEnv) return fromEnv;
  const saved = loadPersistedSecret('parent_session_secret', raw => normalizeSecret(raw, 32));
  if (saved) return saved;
  const generated = crypto.randomBytes(32).toString('hex');
  if (persistSecretFile('parent_session_secret', generated)) {
    logger.info('   [SUCCESS] Persisted PARENT_SESSION_SECRET to secret store');
  } else if (NODE_ENV === 'production') {
    logger.warn('[Config] 未配置 PARENT_SESSION_SECRET 且无 PERSIST_STATE_DIR，已启用进程内存随机签名密钥（重启后会话将失效）。');
  }
  return generated;
})();

// 家长远程伴学视图令牌签名密钥：优先环境变量 -> 其次 PERSIST_STATE_DIR 持久化 -> 最后内存随机
const PARENT_VIEW_SECRET = (() => {
  const fromEnv = normalizeSecret(process.env.PARENT_VIEW_SECRET, 16);
  if (fromEnv) return fromEnv;
  const saved = loadPersistedSecret('parent_view_secret', raw => normalizeSecret(raw, 32));
  if (saved) return saved;
  const generated = crypto.randomBytes(32).toString('hex');
  if (persistSecretFile('parent_view_secret', generated)) {
    logger.info('   [SUCCESS] Persisted PARENT_VIEW_SECRET to secret store');
  } else if (NODE_ENV === 'production') {
    logger.warn('[Config] 未配置 PARENT_VIEW_SECRET 且无 PERSIST_STATE_DIR，已启用进程内存随机远程视图密钥。');
  }
  return generated;
})();

// 学生/设备隔离会话密钥（基于环境变量或由非公开密钥域分离派生）
const STUDENT_SESSION_SECRET = (() => {
  const fromEnv = normalizeSecret(process.env.SESSION_SECRET || process.env.STUDENT_SESSION_SECRET, 16);
  if (fromEnv) return fromEnv;
  return crypto.createHmac('sha256', PARENT_SESSION_SECRET).update('student_session_domain_v1').digest('hex');
})();

// 数据库字段加密主密钥（严格校验 64 位 Hex / 32 字节）
const HEX64_REGEX = /^[0-9a-fA-F]{64}$/;
const DB_ENCRYPTION_KEY = (() => {
  const rawEnv = process.env.DB_ENCRYPTION_KEY;
  if (rawEnv !== undefined && String(rawEnv).trim() !== '') {
    const trimmed = String(rawEnv).trim();
    if (!HEX64_REGEX.test(trimmed)) {
      throw new Error('[Config] DB_ENCRYPTION_KEY 格式非法：必须为 64 位十六进制字符串（32 字节）。');
    }
    const buf = Buffer.from(trimmed, 'hex');
    if (buf.length !== 32) {
      throw new Error('[Config] DB_ENCRYPTION_KEY 长度非法：必须为 32 字节。');
    }
    return buf;
  }

  // 检查持久化卷（PERSIST_STATE_DIR 或本地 data/）密钥文件
  const savedHex = loadPersistedSecret('db_key', raw => (HEX64_REGEX.test(raw) ? raw : null));
  if (savedHex) {
    const buf = Buffer.from(savedHex, 'hex');
    if (buf.length === 32) return buf;
  }

  const keyBuf = crypto.randomBytes(32);
  if (persistSecretFile('db_key', keyBuf.toString('hex'))) {
    logger.info('   [SUCCESS] Persisted DB_ENCRYPTION_KEY to secret store');
  } else if (NODE_ENV === 'production') {
    logger.warn('[Config] 生产环境未配置 DB_ENCRYPTION_KEY 且无持久化 db_key，已使用临时内存随机密钥（重启后无法解密旧数据）。');
  }

  return keyBuf;
})();

const DATA_RETENTION_DAYS = parseInt(process.env.DATA_RETENTION_DAYS || '365', 10);
const RAG_TOP_K = parseInt(process.env.RAG_TOP_K || '3', 10);

const TYPESAFE_API_KEY = (process.env.TYPESAFE_API_KEY || '').trim();
const JEV_ENABLED = process.env.JEV_ENABLED === 'true' && !!TYPESAFE_API_KEY;
const JEV_CONFIDENCE_THRESHOLD = parseFloat(process.env.JEV_CONFIDENCE_THRESHOLD || '0.85');

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 100;

const AUTH_RATE_LIMIT_WINDOW_MS = 5 * 60_000;
const AUTH_RATE_LIMIT_MAX = 20;

const MAX_BODY_SIZE = '1mb';

module.exports = {
  PORT,
  NODE_ENV,
  EMBED_MODEL,
  CHAT_MODEL,
  CHAT_LITE_MODEL,
  PREMIUM_GEMINI_MODEL,
  DEEPSEEK_API_KEY,
  DEEPSEEK_API_URL,
  DEEPSEEK_CHAT_MODEL,
  DEFAULT_PROVIDER,
  DB_PATH,
  SQLITE_DB_PATH,
  PERSIST_STATE_DIR,
  API_KEYS,
  proxyUrl,
  API_TOKEN,
  ADMIN_SETUP_SECRET,
  PARENT_SESSION_SECRET,
  PARENT_VIEW_SECRET,
  STUDENT_SESSION_SECRET,
  DEPRECATED_STATIC_TOKENS,
  DB_ENCRYPTION_KEY,
  DATA_RETENTION_DAYS,
  RAG_TOP_K,
  TYPESAFE_API_KEY,
  JEV_ENABLED,
  JEV_CONFIDENCE_THRESHOLD,
  RATE_LIMIT_WINDOW_MS,
  RATE_LIMIT_MAX,
  AUTH_RATE_LIMIT_WINDOW_MS,
  AUTH_RATE_LIMIT_MAX,
  MAX_BODY_SIZE,
};
