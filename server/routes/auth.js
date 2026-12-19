const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const config = require('../config');
const { getSqliteDb } = require('../db/init');
const {
  requireStudentSession,
  resolveAuthorizedProfileId,
  generateStudentSessionToken,
  verifyStudentSessionToken,
  buildCookieHeaderValue,
  appendSetCookie,
  STUDENT_SESSION_COOKIE,
  STUDENT_SESSION_TTL_SECONDS,
  MAX_PROFILES_PER_SESSION
} = require('../middleware/auth');
const { parseCookies, signCompactToken, verifyCompactToken } = require('../utils/sessionToken');

const RECOVERY_CODE_PREFIX = 'ZL1-';
const RECOVERY_TTL_SECONDS = 365 * 24 * 60 * 60; // 1 年长期有效同步恢复码
const restoreFailures = new Map();

function getRecoverySecret() {
  return crypto
    .createHmac('sha256', config.STUDENT_SESSION_SECRET)
    .update('profile_recovery_domain_v1')
    .digest('hex');
}

function recordRestoreFailure(ip) {
  const now = Date.now();
  const windowMs = 10 * 60 * 1000;
  const entry = restoreFailures.get(ip);
  if (!entry || now > entry.windowStart + windowMs) {
    if (restoreFailures.size > 2000) restoreFailures.clear();
    restoreFailures.set(ip, { count: 1, windowStart: now });
    return 1;
  }
  entry.count += 1;
  return entry.count;
}

function isRestoreRateLimited(ip) {
  const entry = restoreFailures.get(ip);
  if (!entry) return false;
  if (Date.now() > entry.windowStart + 10 * 60 * 1000) {
    restoreFailures.delete(ip);
    return false;
  }
  return entry.count >= 12;
}

const OFFLINE_PROFILE_ID_RE = /^p_[a-zA-Z0-9]{10,24}$/;

/**
 * 校验离线创建的子档案 ID 是否在全库尚无归属记录（防攻击者爆破 p_<timestamp> 横向接管他人学习档案）
 */
async function isUnclaimedOfflineProfile(sqliteDb, pid) {
  if (!pid || !OFFLINE_PROFILE_ID_RE.test(pid)) return false;
  if (!sqliteDb) return true;
  const tables = ['chat_history', 'mistakes', 'memberships', 'student_profiles', 'chapter_progress', 'gamification_stats'];
  for (const tbl of tables) {
    try {
      const row = await sqliteDb.get(`SELECT 1 AS hit FROM ${tbl} WHERE profile_id = ? LIMIT 1`, [pid]);
      if (row) return false;
    } catch {
      // 表在轻量初始化中可能不存在，忽略
    }
  }
  try {
    const pinRow = await sqliteDb.get('SELECT 1 AS hit FROM system_settings WHERE key = ? LIMIT 1', [`family_pin:${pid}`]);
    if (pinRow) return false;
  } catch {}
  return true;
}

/**
 * POST /api/auth/session
 * 公开端点：初始化或续期服务端隔离的学生设备会话。
 * 优先复用 Cookie / Authorization / body.existing_token 中的有效未过期令牌，否则签发新的随机 stu_<16hex> 档案。
 */
router.post('/auth/session', async (req, res) => {
  const cookies = parseCookies(req);
  const authHeader = req.headers?.authorization;
  const bearer = typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : '';
  const candidateToken = (
    req.body?.existing_token ||
    req.headers?.['x-student-session-token'] ||
    bearer ||
    cookies[STUDENT_SESSION_COOKIE] ||
    ''
  ).toString().trim();

  let existing = candidateToken ? verifyStudentSessionToken(candidateToken) : null;

  let sessionId;
  let profiles;
  let activeProfileId;

  const rawLocalProfiles = Array.isArray(req.body?.local_profiles)
    ? req.body.local_profiles
        .filter(p => typeof p === 'string' && OFFLINE_PROFILE_ID_RE.test(p.trim()))
        .map(p => p.trim())
        .slice(0, 4)
    : [];
  const sqliteDb = getSqliteDb();
  const existingPidSet = new Set(existing?.pids || []);
  const localProfiles = [];
  for (const lp of rawLocalProfiles) {
    if (existingPidSet.has(lp) || await isUnclaimedOfflineProfile(sqliteDb, lp)) {
      localProfiles.push(lp);
    }
  }

  if (existing) {
    sessionId = existing.sid || `sid_${crypto.randomBytes(8).toString('hex')}`;
    const existingHasIsolated = existing.pids.some(p => p && p !== 'default');
    const generatedFallbackPid = existingHasIsolated ? null : `stu_${crypto.randomBytes(8).toString('hex')}`;
    profiles = Array.from(new Set([
      ...(generatedFallbackPid ? [generatedFallbackPid] : []),
      ...existing.pids,
      ...localProfiles,
      'default'
    ])).slice(0, MAX_PROFILES_PER_SESSION);
    const requestedPid = typeof req.body?.profile_id === 'string' ? req.body.profile_id.trim() : '';
    if (requestedPid && requestedPid !== 'default' && profiles.includes(requestedPid)) {
      activeProfileId = requestedPid;
    } else if (existing.pid && existing.pid !== 'default') {
      activeProfileId = existing.pid;
    } else {
      activeProfileId = profiles.find(p => p !== 'default') || existing.pid;
    }
  } else {
    sessionId = `sid_${crypto.randomBytes(8).toString('hex')}`;
    const generatedPid = `stu_${crypto.randomBytes(8).toString('hex')}`;
    // 始终为每个新设备签发独立主档案 ID，彻底杜绝全站匿名访客挤爆共享 default 每日免费额度桶
    activeProfileId = generatedPid;
    profiles = Array.from(new Set([generatedPid, ...localProfiles, 'default'])).slice(0, MAX_PROFILES_PER_SESSION);
  }

  const sessionToken = generateStudentSessionToken({
    sessionId,
    activeProfileId,
    profiles
  }, STUDENT_SESSION_TTL_SECONDS);

  appendSetCookie(
    res,
    buildCookieHeaderValue(STUDENT_SESSION_COOKIE, sessionToken, STUDENT_SESSION_TTL_SECONDS, '/api', req)
  );

  return res.json({
    success: true,
    role: 'student',
    profile_id: activeProfileId,
    profiles,
    session_token: sessionToken,
    expires_in_seconds: STUDENT_SESSION_TTL_SECONDS
  });
});

/**
 * GET /api/auth/session
 * 检验当前会话是否有效及角色状态。
 */
router.get('/auth/session', requireStudentSession, (req, res) => {
  return res.json({
    authenticated: true,
    role: req.auth.role,
    profile_id: req.auth.activeProfileId,
    profiles: req.auth.allowedProfileIds,
    is_admin: req.auth.isAdmin,
    expires_at: req.auth.exp
  });
});

/**
 * POST /api/auth/profiles
 * 在当前学生会话内创建新的子学习档案（或切换已属于自己的子档案），并签发更新后的会话令牌。
 */
router.post('/auth/profiles', requireStudentSession, async (req, res) => {
  const action = req.body?.action || 'create';

  if (action === 'switch') {
    const targetPid = typeof req.body?.profile_id === 'string' ? req.body.profile_id.trim() : '';
    let nextProfiles = req.auth.allowedProfileIds;
    const isOfflineLocalProfile = OFFLINE_PROFILE_ID_RE.test(targetPid);
    if (targetPid && !nextProfiles.includes(targetPid) && isOfflineLocalProfile && nextProfiles.length < MAX_PROFILES_PER_SESSION) {
      // 仅允许认领全库尚无历史记录的新离线档案，彻底封堵猜测 p_<timestamp> 横向接管他人数据
      const sqliteDb = getSqliteDb();
      const unclaimed = await isUnclaimedOfflineProfile(sqliteDb, targetPid);
      if (unclaimed) {
        nextProfiles = Array.from(new Set([...nextProfiles, targetPid]));
      }
    }
    if (!targetPid || !nextProfiles.includes(targetPid)) {
      return res.status(403).json({ error: '无权切换到未授权的学习档案', code: 'ERR_FORBIDDEN' });
    }
    const effectiveActive = (targetPid === 'default' && req.auth.activeProfileId && req.auth.activeProfileId !== 'default')
      ? req.auth.activeProfileId
      : targetPid;
    const updatedToken = generateStudentSessionToken({
      sessionId: req.auth.sessionId,
      activeProfileId: effectiveActive,
      profiles: nextProfiles
    }, STUDENT_SESSION_TTL_SECONDS);

    appendSetCookie(
      res,
      buildCookieHeaderValue(STUDENT_SESSION_COOKIE, updatedToken, STUDENT_SESSION_TTL_SECONDS, '/api', req)
    );

    return res.json({
      success: true,
      profile_id: effectiveActive,
      profiles: nextProfiles,
      session_token: updatedToken,
      expires_in_seconds: STUDENT_SESSION_TTL_SECONDS
    });
  }

  if (action === 'delete') {
    const targetPid = typeof req.body?.profile_id === 'string' ? req.body.profile_id.trim() : '';
    if (!targetPid || targetPid === 'default' || !req.auth.allowedProfileIds.includes(targetPid)) {
      return res.status(400).json({ error: '无法删除默认或未授权的学习档案' });
    }
    const remainingIsolated = req.auth.allowedProfileIds.filter(p => p !== targetPid && p !== 'default');
    const nextProfiles = remainingIsolated.length > 0
      ? Array.from(new Set([...remainingIsolated, 'default']))
      : Array.from(new Set([`stu_${crypto.randomBytes(8).toString('hex')}`, 'default']));
    const nextActive = nextProfiles.find(p => p !== 'default') || nextProfiles[0];
    const updatedToken = generateStudentSessionToken({
      sessionId: req.auth.sessionId,
      activeProfileId: nextActive,
      profiles: nextProfiles
    }, STUDENT_SESSION_TTL_SECONDS);

    appendSetCookie(
      res,
      buildCookieHeaderValue(STUDENT_SESSION_COOKIE, updatedToken, STUDENT_SESSION_TTL_SECONDS, '/api', req)
    );

    return res.json({
      success: true,
      profile_id: nextActive,
      profiles: nextProfiles,
      session_token: updatedToken,
      expires_in_seconds: STUDENT_SESSION_TTL_SECONDS
    });
  }

  if (req.auth.allowedProfileIds.length >= MAX_PROFILES_PER_SESSION) {
    return res.status(400).json({ error: `单设备最多创建 ${MAX_PROFILES_PER_SESSION} 个子档案` });
  }

  const sidPrefix = (req.auth.sessionId || '').replace(/^sid_/, '').slice(0, 6) || crypto.randomBytes(3).toString('hex');
  const newProfileId = `stu_${sidPrefix}_${crypto.randomBytes(4).toString('hex')}`;
  const updatedProfiles = Array.from(new Set([...req.auth.allowedProfileIds, newProfileId]));

  const updatedToken = generateStudentSessionToken({
    sessionId: req.auth.sessionId,
    activeProfileId: newProfileId,
    profiles: updatedProfiles
  }, STUDENT_SESSION_TTL_SECONDS);

  appendSetCookie(
    res,
    buildCookieHeaderValue(STUDENT_SESSION_COOKIE, updatedToken, STUDENT_SESSION_TTL_SECONDS, '/api', req)
  );

  return res.json({
    success: true,
    profile_id: newProfileId,
    profiles: updatedProfiles,
    session_token: updatedToken,
    expires_in_seconds: STUDENT_SESSION_TTL_SECONDS
  });
});

/**
 * POST /api/auth/recovery-code
 * 为当前已认证学生档案签发带 HMAC-SHA256 域分离防篡改签名的长期同步恢复码（ZL1-...）。
 * 换手机/平板或清缓存后，凭此码可在新设备 1 秒找回云端错题本、历史记录与 VIP 权益。
 */
router.post('/auth/recovery-code', requireStudentSession, (req, res) => {
  const authCheck = resolveAuthorizedProfileId(req, req.body?.profile_id);
  if (!authCheck.ok) {
    return res.status(authCheck.status || 403).json({ error: authCheck.error });
  }
  const targetPid = authCheck.profileId;
  if (!targetPid || targetPid === 'default') {
    return res.status(400).json({ error: '当前处于默认占位档案，请刷新页面初始化独立档案后再生成同步码' });
  }

  const cleanName = String(req.body?.name || '同学').trim().slice(0, 24) || '同学';
  const cleanGrade = String(req.body?.grade || '7_up').trim().slice(0, 16) || '7_up';
  const cleanEdition = String(req.body?.edition || '人教版').trim().slice(0, 20) || '人教版';
  const now = Date.now();
  const token = signCompactToken(
    {
      typ: 'recovery',
      pid: targetPid,
      name: cleanName,
      grade: cleanGrade,
      edition: cleanEdition,
      iat: now,
      exp: now + RECOVERY_TTL_SECONDS * 1000
    },
    getRecoverySecret()
  );

  return res.json({
    success: true,
    recovery_code: `${RECOVERY_CODE_PREFIX}${token}`,
    profile_id: targetPid,
    expires_in_days: 365
  });
});

/**
 * POST /api/auth/restore-session
 * 公开端点（受 IP 防爆破限流 + HMAC 恒定时间验签保护）：
 * 凭有效同步恢复码在新设备/清缓存后恢复专属学生档案会话、云端错题本与 VIP 权益。
 */
router.post('/auth/restore-session', async (req, res) => {
  const clientIp = req.ip || req.socket?.remoteAddress || 'unknown';
  if (isRestoreRateLimited(clientIp)) {
    return res.status(429).json({ error: '验证失败次数过多，请 10 分钟后再试' });
  }

  const rawCode = typeof req.body?.recovery_code === 'string' ? req.body.recovery_code.trim() : '';
  const stripped = rawCode.startsWith(RECOVERY_CODE_PREFIX)
    ? rawCode.slice(RECOVERY_CODE_PREFIX.length).trim()
    : rawCode;

  const decoded = stripped ? verifyCompactToken(stripped, getRecoverySecret(), 'recovery') : null;
  if (!decoded || typeof decoded.pid !== 'string' || !decoded.pid.trim() || decoded.pid === 'default') {
    recordRestoreFailure(clientIp);
    return res.status(403).json({ error: '同步恢复码无效、格式有误或已过期，请核对完整恢复码后重试' });
  }

  restoreFailures.delete(clientIp);
  const restoredPid = decoded.pid.trim();

  // 若当前设备已有合法会话，将恢复的档案合并进允许列表，避免覆盖本机其他孩子档案
  const cookies = parseCookies(req);
  const authHeader = req.headers?.authorization;
  const bearer = typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : '';
  const candidateToken = (
    req.headers?.['x-student-session-token'] ||
    bearer ||
    cookies[STUDENT_SESSION_COOKIE] ||
    ''
  ).toString().trim();
  const existing = candidateToken ? verifyStudentSessionToken(candidateToken) : null;

  const sessionId = existing?.sid || `sid_${crypto.randomBytes(8).toString('hex')}`;
  const profiles = Array.from(new Set([
    restoredPid,
    ...(existing?.pids || []),
    'default'
  ])).slice(0, MAX_PROFILES_PER_SESSION);

  const sessionToken = generateStudentSessionToken({
    sessionId,
    activeProfileId: restoredPid,
    profiles
  }, STUDENT_SESSION_TTL_SECONDS);

  appendSetCookie(
    res,
    buildCookieHeaderValue(STUDENT_SESSION_COOKIE, sessionToken, STUDENT_SESSION_TTL_SECONDS, '/api', req)
  );

  // 附带查询云端错题数、VIP 剩余天数及最新活跃学期册次，给家长/学生即时可视化确认且不倒退升学年级
  let mistakeCount = 0;
  let isVip = false;
  let vipDaysRemaining = 0;
  let resolvedGrade = String(decoded.grade || '7_up').slice(0, 16);
  const VALID_SEMESTER_RE = /^(?:[1-9]|1[0-2])_(?:up|down)$/;
  try {
    const sqliteDb = getSqliteDb();
    if (sqliteDb) {
      const mRow = await sqliteDb.get('SELECT COUNT(*) AS cnt FROM mistakes WHERE profile_id = ?', [restoredPid]);
      mistakeCount = Number(mRow?.cnt || 0);
      const vipRow = await sqliteDb.get('SELECT tier, expire_at FROM memberships WHERE profile_id = ?', [restoredPid]);
      if (vipRow && vipRow.expire_at) {
        const msLeft = new Date(vipRow.expire_at).getTime() - Date.now();
        if (msLeft > 0) {
          isVip = true;
          vipDaysRemaining = Math.ceil(msLeft / (24 * 60 * 60 * 1000));
        }
      }
      // 优先采用云端最近活跃的有效学期册次（避免半年前旧同步码覆盖升学后的新年级）
      const latestChat = await sqliteDb.get(
        `SELECT grade FROM chat_history WHERE profile_id = ? AND grade IS NOT NULL AND grade != '' AND grade != 'unknown' ORDER BY id DESC LIMIT 1`,
        [restoredPid]
      );
      const latestMistake = (!latestChat || !VALID_SEMESTER_RE.test(String(latestChat.grade)))
        ? await sqliteDb.get(
            `SELECT grade FROM mistakes WHERE profile_id = ? AND grade IS NOT NULL AND grade != '' AND grade != 'unknown' ORDER BY id DESC LIMIT 1`,
            [restoredPid]
          )
        : null;
      const candidateGrade = String(latestChat?.grade || latestMistake?.grade || '').trim();
      if (VALID_SEMESTER_RE.test(candidateGrade)) {
        resolvedGrade = candidateGrade;
      }
    }
  } catch {}

  return res.json({
    success: true,
    profile: {
      id: restoredPid,
      name: String(decoded.name || '同学').slice(0, 24),
      grade: resolvedGrade,
      edition: String(decoded.edition || '人教版').slice(0, 20)
    },
    profile_id: restoredPid,
    profiles,
    session_token: sessionToken,
    expires_in_seconds: STUDENT_SESSION_TTL_SECONDS,
    cloud_summary: {
      mistake_count: mistakeCount,
      is_vip: isVip,
      vip_days_remaining: vipDaysRemaining
    }
  });
});

module.exports = router;
