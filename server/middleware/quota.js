const { getSqliteDb } = require('../db/init');
const logger = require('../services/logger');
const { resolveAuthorizedProfileId } = require('./auth');

const FREE_DAILY_AI_QUOTA = parseInt(process.env.FREE_DAILY_AI_QUOTA || '30', 10);

const BYOK_HEADERS = [
  'x-gemini-api-key',
  'x-deepseek-api-key',
  'x-siliconflow-api-key',
  'x-dashscope-api-key',
  'x-zhipu-api-key',
  'x-openai-api-key'
];

// 各功能端点实际支持并会严格隔离使用的 BYOK 请求头白名单（防止塞无关垃圾头绕过配额盗刷服务端 Key）
const FEATURE_BYOK_ALLOWLIST = {
  tts: ['x-gemini-api-key'],
  transcribe: ['x-gemini-api-key'],
  vision: ['x-gemini-api-key', 'x-deepseek-api-key', 'x-siliconflow-api-key', 'x-dashscope-api-key', 'x-zhipu-api-key', 'x-openai-api-key'],
  homework: ['x-gemini-api-key', 'x-deepseek-api-key', 'x-siliconflow-api-key', 'x-dashscope-api-key', 'x-zhipu-api-key', 'x-openai-api-key']
};

/**
 * 检查请求是否携带当前功能实际支持的 BYOK 大模型密钥
 */
function hasByokKey(req, featureNameOrHeaders = null) {
  const headers = req.headers || {};
  let allowed = BYOK_HEADERS;
  if (Array.isArray(featureNameOrHeaders) && featureNameOrHeaders.length > 0) {
    allowed = featureNameOrHeaders;
  } else if (typeof featureNameOrHeaders === 'string' && FEATURE_BYOK_ALLOWLIST[featureNameOrHeaders]) {
    allowed = FEATURE_BYOK_ALLOWLIST[featureNameOrHeaders];
  }
  return allowed.some(h => typeof headers[h] === 'string' && headers[h].trim().length >= 8);
}

/**
 * 解析当前请求对应的家庭授权档案集合与主归属档案 ID（单一事实源）
 * - 付费 VIP：家庭会话内多孩共享（绝不混入公共 'default'，防止跨设备白嫖）
 * - 免费 30 次配额：同会话下所有已授权家庭档案合并计桶，封堵建 10 个档案白嫖 300 次漏洞
 */
function resolveQuotaScope(req, requestedProfileId) {
  const rawReqPid = requestedProfileId !== undefined
    ? requestedProfileId
    : (req.body?.profile_id || req.query?.profile_id || 'default');
  const resolvedPid = String(rawReqPid || req.auth?.activeProfileId || 'default').trim() || 'default';
  const sessionPrimaryPid = req.auth?.activeProfileId && req.auth.activeProfileId !== 'default'
    ? req.auth.activeProfileId
    : resolvedPid;
  const profileId = (resolvedPid === 'default' && sessionPrimaryPid !== 'default')
    ? sessionPrimaryPid
    : resolvedPid;

  const familyIsolatedPids = Array.isArray(req.auth?.allowedProfileIds)
    ? req.auth.allowedProfileIds.filter(p => p && p !== 'default')
    : [];

  const scopePids = Array.from(new Set(
    [profileId, ...familyIsolatedPids].filter(p => p && (p !== 'default' || profileId === 'default'))
  ));

  return {
    profileId,
    scopePids: scopePids.length > 0 ? scopePids : [profileId]
  };
}

/**
 * 统一解析有效 VIP 会员状态（供 requireQuotaOrVip / membership/status / quota/status 三端共用）
 */
async function resolveEffectiveVipStatus(sqliteDb, req, requestedProfileId) {
  const { profileId, scopePids } = resolveQuotaScope(req, requestedProfileId);
  if (!sqliteDb || scopePids.length === 0) {
    return {
      profileId,
      tier: 'free',
      isVip: false,
      expire_at: null,
      days_remaining: 0,
      activated_at: null,
      matchedProfileId: null,
      hasExpiredOwnPro: false
    };
  }

  const placeholders = scopePids.map(() => '?').join(', ');
  const rows = await sqliteDb.all(
    `SELECT profile_id, tier, expire_at, activated_at FROM memberships WHERE profile_id IN (${placeholders}) ORDER BY expire_at DESC`,
    scopePids
  );

  const nowMs = Date.now();
  let activeRow = null;
  let ownRow = null;
  for (const r of (rows || [])) {
    if (r.profile_id === profileId && !ownRow) ownRow = r;
    if (!activeRow && r.tier && r.tier !== 'free' && r.expire_at) {
      const expireMs = new Date(r.expire_at).getTime();
      if (!Number.isNaN(expireMs) && expireMs > nowMs) {
        activeRow = r;
      }
    }
  }

  if (activeRow) {
    const expireMs = new Date(activeRow.expire_at).getTime();
    const daysRemaining = Math.max(1, Math.ceil((expireMs - nowMs) / (1000 * 60 * 60 * 24)));
    return {
      profileId,
      tier: activeRow.tier || 'pro',
      isVip: true,
      expire_at: activeRow.expire_at,
      days_remaining: daysRemaining,
      activated_at: activeRow.activated_at || null,
      matchedProfileId: activeRow.profile_id,
      hasExpiredOwnPro: false
    };
  }

  const hasExpiredOwnPro = Boolean(
    ownRow && ownRow.tier && ownRow.tier !== 'free' &&
    (!ownRow.expire_at || Number.isNaN(new Date(ownRow.expire_at).getTime()) || new Date(ownRow.expire_at).getTime() <= nowMs)
  );

  return {
    profileId,
    tier: 'free',
    isVip: false,
    expire_at: ownRow?.expire_at || null,
    days_remaining: 0,
    activated_at: ownRow?.activated_at || null,
    matchedProfileId: null,
    hasExpiredOwnPro
  };
}

/**
 * 统一统计当日免费 AI 调用次数（北京时间 UTC+8，同家庭会话多档案合并计桶，严禁多档案白嫖）
 */
async function countTodayFreeUsage(sqliteDb, req, requestedProfileId) {
  const { profileId, scopePids } = resolveQuotaScope(req, requestedProfileId);
  if (!sqliteDb || scopePids.length === 0) return { profileId, todayUsed: 0 };

  const placeholders = scopePids.map(() => '?').join(', ');
  const usageRow = await sqliteDb.get(
    `SELECT COUNT(*) as cnt FROM api_usage WHERE profile_id IN (${placeholders}) AND (status IS NULL OR status = 'success') AND date(timestamp, '+8 hours') = date('now', '+8 hours')`,
    scopePids
  );
  return {
    profileId,
    todayUsed: usageRow?.cnt || 0
  };
}

/**
 * 服务端会员 VIP 与每日免费体验配额门禁中间件
 * - 自带本路由实际支持的有效 BYOK 密钥：标记隔离模式并放行（下游网关严禁回退服务端池）
 * - 管理员或有效 VIP 会员（家庭内任一已授权档案有效即共享放行）：直接放行
 * - 免费用户：按当前会话家庭已授权档案合并计桶每日 30 次上限，防建 10 档案白嫖
 */
function requireQuotaOrVip(featureName = 'ai', allowedByokHeaders = null) {
  return async (req, res, next) => {
    try {
      // 测试或本地开发未显式启用配额门禁时放行，避免阻断离线单测
      const env = process.env.NODE_ENV || 'development';
      if (process.env.ENFORCE_QUOTA === 'false' || (env !== 'production' && process.env.ENFORCE_QUOTA !== 'true')) {
        return next();
      }

      if (req.auth?.isAdmin) {
        req.hasPremiumModelAccess = true;
        return next();
      }

      if (hasByokKey(req, allowedByokHeaders || featureName)) {
        req.isByokIsolated = true;
        req.hasPremiumModelAccess = true;
        return next();
      }

      const sqliteDb = getSqliteDb();
      if (!sqliteDb) {
        return next();
      }

      const requestedPid = req.body?.profile_id || req.query?.profile_id;
      const authCheck = req.auth ? resolveAuthorizedProfileId(req, requestedPid) : null;
      if (authCheck && !authCheck.ok) {
        return res.status(authCheck.status || 403).json({ error: authCheck.error });
      }
      const authorizedPid = authCheck?.profileId || requestedPid;

      // 1. 校验有效 VIP 会员（单一事实源：家庭内共享）
      const vipStatus = await resolveEffectiveVipStatus(sqliteDb, req, authorizedPid);
      if (vipStatus.isVip) {
        req.hasPremiumModelAccess = true;
        return next();
      }

      req.hasPremiumModelAccess = false;

      // 2. 校验免费用户当日累计成功调用次数（同家庭会话合并计桶）
      const { profileId, todayUsed } = await countTodayFreeUsage(sqliteDb, req, authorizedPid);

      if (todayUsed >= FREE_DAILY_AI_QUOTA) {
        logger.warn(`[Quota] Daily free quota exceeded for profile=${profileId}, feature=${featureName}, used=${todayUsed}/${FREE_DAILY_AI_QUOTA}`);
        return res.status(429).json({
          error: `今日免费体验额度（${FREE_DAILY_AI_QUOTA} 次）已用完，请开通专属会员或在设置中配置您的个人 API Key 继续使用。`,
          code: 'ERR_DAILY_QUOTA_EXCEEDED',
          dailyLimit: FREE_DAILY_AI_QUOTA,
          todayUsed
        });
      }

      return next();
    } catch (err) {
      logger.error('[Quota] Middleware check error:', err);
      // 避免数据库瞬时抖动导致全站中断，仅记录告警后放行
      return next();
    }
  };
}

/**
 * 高阶旗舰模型（Gemini 4 系列）服务端账单护栏：
 * - 管理员、VIP 会员、自带有效 Gemini API Key（BYOK）用户：原样放行 gemini-4-* 旗舰推理模型；
 * - 生产环境免费体验用户请求 gemini-4-* 时：平滑回落至主力模型（gemini-3.8-flash），杜绝刷爆高阶账单。
 */
function resolveTieredModel(req, requestedModel, fallbackModel = 'gemini-3.8-flash') {
  const trimmed = typeof requestedModel === 'string' ? requestedModel.trim() : '';
  if (!trimmed) return fallbackModel;

  const isPremiumGemini = /^gemini-4(?:-|\b|\.)/i.test(trimmed);
  if (!isPremiumGemini) return trimmed;

  const env = process.env.NODE_ENV || 'development';
  const quotaEnforced = process.env.ENFORCE_QUOTA === 'true' || (env === 'production' && process.env.ENFORCE_QUOTA !== 'false');
  if (!quotaEnforced) return trimmed;

  const allowed = Boolean(
    req?.hasPremiumModelAccess ||
    req?.auth?.isAdmin ||
    hasByokKey(req, ['x-gemini-api-key'])
  );

  if (allowed) return trimmed;

  logger.info(`[TierGuard] Downgraded premium model '${trimmed}' to '${fallbackModel}' for free-tier request.`);
  return fallbackModel;
}

module.exports = {
  requireQuotaOrVip,
  hasByokKey,
  resolveTieredModel,
  resolveEffectiveVipStatus,
  countTodayFreeUsage,
  resolveQuotaScope,
  FREE_DAILY_AI_QUOTA,
  FEATURE_BYOK_ALLOWLIST
};
