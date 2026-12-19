const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const { fetch: undiciFetch, ProxyAgent } = require('undici');
const config = require('../config');
const logger = require('../services/logger');
const { isSafeExternalUrl, validateSafeUrlAsync, isAllowedDeepseekUrl, createPinnedDispatcher } = require('../utils/urlValidator');
const { isVerifiedAdminRequest } = require('../utils/adminAuth');

const proxyAgent = config.proxyUrl ? new ProxyAgent(config.proxyUrl) : null;

// 诊断接口轻量限频（每分钟每会话/IP 最多 15 次，防恶意循环探针）
const testLlmRateMap = new Map();
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of testLlmRateMap.entries()) {
    if (now > v.resetAt) testLlmRateMap.delete(k);
  }
}, 5 * 60 * 1000).unref();

function checkTestLlmRateLimit(req, res, next) {
  if (req.auth?.isAdmin) return next();
  const key = req.auth?.sessionId && req.auth.sessionId !== 'bootstrap_session'
    ? `sid:${req.auth.sessionId}`
    : `ip:${req.ip || req.socket?.remoteAddress || 'unknown'}`;
  const now = Date.now();
  if (testLlmRateMap.size > 5000) testLlmRateMap.clear();
  const entry = testLlmRateMap.get(key) || { count: 0, resetAt: now + 60 * 1000 };
  if (now > entry.resetAt) {
    entry.count = 0;
    entry.resetAt = now + 60 * 1000;
  }
  if (entry.count >= 15) {
    return res.status(429).json({ success: false, error: '连通性诊断过于频繁，请 1 分钟后再试', latencyMs: 0 });
  }
  entry.count += 1;
  testLlmRateMap.set(key, entry);
  next();
}

function sanitizeProxyUrl(rawUrl) {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(String(rawUrl));
    if (parsed.username || parsed.password) {
      parsed.username = '***';
      parsed.password = '';
    }
    return parsed.toString();
  } catch {
    return String(rawUrl).replace(/:\/\/[^/@]+@/, '://***@');
  }
}

/**
 * GET /api/config/providers
 * Returns current provider configuration status (admin-gated in production; proxy credentials stripped)
 */
router.get('/config/providers', async (req, res) => {
  const isAdmin = await isVerifiedAdminRequest(req);
  if ((process.env.NODE_ENV === 'production' || process.env.REQUIRE_AUTH === 'true') && !isAdmin) {
    return res.status(403).json({ error: '无权查看模型通道配置：需要管理员认证' });
  }

  const geminiConfigured = config.API_KEYS.length > 0;
  const firstGeminiKey = geminiConfigured ? config.API_KEYS[0] : '';
  const maskedGeminiKey = isAdmin && geminiConfigured && firstGeminiKey
    ? `${firstGeminiKey.slice(0, 6)}***${firstGeminiKey.slice(-4)}`
    : '';
  const deepseekConfigured = Boolean(process.env.DEEPSEEK_API_KEY && process.env.DEEPSEEK_API_KEY.trim());

  const typesafeKey = (process.env.TYPESAFE_API_KEY || config.TYPESAFE_API_KEY || '').trim();
  const typesafeConfigured = Boolean(typesafeKey);
  const maskedTypesafeKey = isAdmin && typesafeConfigured
    ? `${typesafeKey.slice(0, 4)}***${typesafeKey.slice(-4)}`
    : '';

  res.json({
    gemini: {
      configured: geminiConfigured,
      keyCount: isAdmin ? config.API_KEYS.length : (geminiConfigured ? 1 : 0),
      defaultModel: config.CHAT_MODEL,
      maskedKey: maskedGeminiKey
    },
    deepseek: {
      configured: deepseekConfigured,
      apiUrl: process.env.DEEPSEEK_API_URL || config.DEEPSEEK_API_URL,
      defaultModel: process.env.DEEPSEEK_CHAT_MODEL || config.DEEPSEEK_CHAT_MODEL,
      maskedKey: isAdmin && deepseekConfigured ? `${process.env.DEEPSEEK_API_KEY.slice(0, 4)}***${process.env.DEEPSEEK_API_KEY.slice(-4)}` : ''
    },
    jev: {
      configured: typesafeConfigured,
      enabled: process.env.JEV_ENABLED === 'true' || config.JEV_ENABLED === true,
      confidenceThreshold: parseFloat(process.env.JEV_CONFIDENCE_THRESHOLD || config.JEV_CONFIDENCE_THRESHOLD || '0.85'),
      maskedKey: maskedTypesafeKey
    },
    proxyUrl: isAdmin ? sanitizeProxyUrl(config.proxyUrl) : null
  });
});

/**
 * Helper to update or append key-value in .env file
 */
function updateEnvFile(key, value) {
  const safeVal = String(value ?? '');
  if (/[\r\n\0]/.test(safeVal) || !/^[A-Z0-9_]+$/.test(String(key))) {
    throw new Error('非法环境变量配置项：禁止包含换行符或特殊控制字符');
  }
  const envPath = path.join(__dirname, '..', '..', '.env');
  let envContent = '';
  if (fs.existsSync(envPath)) {
    envContent = fs.readFileSync(envPath, 'utf8');
  }

  const escapedKey = String(key).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`^\\s*${escapedKey}\\s*=.*$`, 'm');
  const newLine = `${key}=${safeVal}`;

  if (regex.test(envContent)) {
    envContent = envContent.replace(regex, newLine);
  } else {
    envContent = envContent ? `${envContent.trim()}\n${newLine}\n` : `${newLine}\n`;
  }

  fs.writeFileSync(envPath, envContent, 'utf8');
  process.env[key] = safeVal;
}

/**
 * POST /api/config/update-keys
 * Update DeepSeek or Gemini API Keys and persist to .env
 */
router.post('/config/update-keys', async (req, res) => {
  try {
    // Enforce master token or admin PIN authorization for persisting system environment configurations
    if (config.API_TOKEN && process.env.REQUIRE_AUTH !== 'false') {
      const isVerified = await isVerifiedAdminRequest(req);
      if (!isVerified) {
        return res.status(403).json({ error: '无权修改系统环境配置：需要主管理员授权。' });
      }

      // Security Hardening: In cloud public mode, never persist user keys into shared server .env or memory pool
      if (process.env.CLOUD_PUBLIC_MODE === 'true') {
        return res.json({
          success: true,
          clientOnly: true,
          message: '密钥已安全保存在您当前设备浏览器本地（未上传云端公用池，防止他人盗用）'
        });
      }

      // Security Hardening: In production (Render/Cloud), disallow remote modification unless explicitly permitted
      const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
      const isLoopback = clientIp === '127.0.0.1' || clientIp === '::1' || clientIp === '::ffff:127.0.0.1';
      if ((process.env.NODE_ENV === 'production' || process.env.RENDER) && !isLoopback && process.env.ALLOW_REMOTE_CONFIG !== 'true') {
        return res.status(403).json({ error: '出于系统安全防护，云端生产环境禁止外网远程动态变更服务端大模型密钥与全局配置。' });
      }
    }

    const { deepseekApiKey, deepseekApiUrl, deepseekChatModel, geminiApiKey, typesafeApiKey, jevEnabled, jevConfidenceThreshold } = req.body || {};

    let updatedCount = 0;

    if (typeof deepseekApiKey === 'string') {
      const cleanKey = deepseekApiKey.trim();
      updateEnvFile('DEEPSEEK_API_KEY', cleanKey);
      updatedCount++;
    }

    if (typeof deepseekApiUrl === 'string' && deepseekApiUrl.trim()) {
      const cleanUrl = deepseekApiUrl.trim();
      // Security Hardening: Enforce strict official URL whitelist to prevent LLM hijacking (SSRF/Data Exfiltration)
      if (!isAllowedDeepseekUrl(cleanUrl)) {
        return res.status(400).json({ error: '安全拦截：禁止将大模型接口基址指向非官方域名，防止学生数据与密钥泄露。' });
      }
      updateEnvFile('DEEPSEEK_API_URL', cleanUrl);
      updatedCount++;
    }

    if (typeof deepseekChatModel === 'string' && deepseekChatModel.trim()) {
      const cleanModel = deepseekChatModel.trim();
      updateEnvFile('DEEPSEEK_CHAT_MODEL', cleanModel);
      updatedCount++;
    }

    if (typeof geminiApiKey === 'string' && geminiApiKey.trim()) {
      const cleanKey = geminiApiKey.trim();
      updateEnvFile('GEMINI_API_KEY', cleanKey);
      const existingIdx = config.API_KEYS.indexOf(cleanKey);
      if (existingIdx !== -1) {
        config.API_KEYS.splice(existingIdx, 1);
      }
      config.API_KEYS.unshift(cleanKey);

      try {
        const { unmarkInvalidKey } = require('../services/embedding');
        if (typeof unmarkInvalidKey === 'function') unmarkInvalidKey(cleanKey);
      } catch (e) {}

      updatedCount++;
    }

    if (typeof typesafeApiKey === 'string') {
      const cleanKey = typesafeApiKey.trim();
      updateEnvFile('TYPESAFE_API_KEY', cleanKey);
      try {
        const jev = require('../services/jevDecisionService');
        if (cleanKey) {
          const { TypeSafeClient } = require('@typesafe-ai/sdk');
          jev.setClient(new TypeSafeClient({ apiKey: cleanKey }));
        } else {
          jev.setClient(null);
        }
      } catch (e) {}
      updatedCount++;
    }

    if (typeof jevEnabled === 'boolean' || typeof jevEnabled === 'string') {
      const enabledVal = String(jevEnabled) === 'true';
      updateEnvFile('JEV_ENABLED', enabledVal ? 'true' : 'false');
      try {
        const jev = require('../services/jevDecisionService');
        jev.enabled = enabledVal;
      } catch (e) {}
      updatedCount++;
    }

    if (jevConfidenceThreshold !== undefined && !isNaN(parseFloat(jevConfidenceThreshold))) {
      const thresholdVal = parseFloat(jevConfidenceThreshold);
      updateEnvFile('JEV_CONFIDENCE_THRESHOLD', String(thresholdVal));
      try {
        const jev = require('../services/jevDecisionService');
        jev.confidenceThreshold = thresholdVal;
      } catch (e) {}
      updatedCount++;
    }

    logger.info(`[ConfigAPI] Updated ${updatedCount} keys and persisted to .env`);
    res.json({
      success: true,
      message: '配置已成功保存并立即生效'
    });
  } catch (err) {
    logger.error('[ConfigAPI] Failed to update keys:', err);
    res.status(500).json({ error: '保存配置失败', details: process.env.NODE_ENV === 'development' ? err.message : undefined });
  }
});

/**
 * POST /api/config/test-llm
 * Ping test for Gemini or DeepSeek connectivity
 */
router.post('/config/test-llm', checkTestLlmRateLimit, async (req, res) => {
  const start = Date.now();
  let provider = 'unknown';

  try {
    const body = req.body || {};
    provider = body.provider || 'unknown';
    const { apiKey, apiUrl, model } = body;
    // 安全边界：严格通过 isVerifiedAdminRequest 鉴权，仅管理员允许省略 apiKey 回退测试服务端内置密钥
    const allowServerFallback = await isVerifiedAdminRequest(req);
    const userProvidedKey = typeof apiKey === 'string' ? apiKey.trim() : '';

    if (provider === 'siliconflow') {
      const isCustomUrl = Boolean(apiUrl && apiUrl.trim());
      const keyToUse = (userProvidedKey || (!isCustomUrl && allowServerFallback ? process.env.SILICONFLOW_API_KEY : '') || '').trim();
      if (!keyToUse) {
        return res.json({
          success: false,
          provider: 'siliconflow',
          error: '缺少 SiliconFlow API Key',
          details: isCustomUrl ? '使用自定义 API 地址时必须提供对应的 API 密钥' : '请在上方输入您自己的硅基流动 API 密钥后再诊断',
          latencyMs: 0
        });
      }

      const baseUrl = (apiUrl || process.env.SILICONFLOW_API_URL || 'https://api.siliconflow.cn/v1').replace(/\/+$/, '');
      const urlCheck = await validateSafeUrlAsync(baseUrl);
      if (!urlCheck.safe) {
        return res.json({
          success: false,
          provider: 'siliconflow',
          error: `不安全的 API URL 地址: ${urlCheck.error}`,
          latencyMs: 0
        });
      }

      // SiliconFlow frequently updates active models (e.g. Qwen2.5-VL-72B returns 30003 "Model disabled.")
      // We probe candidate models in priority order: user-specified -> DeepSeek-V3 -> deepseek-vl2 -> Qwen2-VL-72B
      const candidateModels = [
        model,
        'Qwen/Qwen3-VL-30B-A3B-Instruct',
        'Qwen/Qwen3.5-35B-A3B',
        'Qwen/Qwen3-VL-235B-A22B-Instruct',
        'deepseek-ai/DeepSeek-V3',
        'deepseek-ai/deepseek-vl2'
      ].filter(Boolean);

      let lastErrorStatus = 0;
      let lastErrorDetails = '';
      let successfulModel = null;
      let latencyMs = 0;
      const pinnedDispatcher = (urlCheck.hostname && Array.isArray(urlCheck.addresses) && urlCheck.addresses.length > 0)
        ? createPinnedDispatcher(urlCheck.hostname, urlCheck.addresses)
        : undefined;

      try {
        for (const m of candidateModels) {
          try {
            const response = await undiciFetch(`${baseUrl}/chat/completions`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Accept-Encoding': 'gzip, deflate, br',
                'Authorization': `Bearer ${keyToUse}`
              },
              body: JSON.stringify({
                model: m,
                messages: [{ role: 'user', content: 'hi' }],
                max_tokens: 5
              }),
              redirect: 'error',
              ...(pinnedDispatcher ? { dispatcher: pinnedDispatcher } : {}),
              signal: AbortSignal.timeout(6000)
            });

            if (response.ok) {
              successfulModel = m;
              latencyMs = Date.now() - start;
              break;
            } else {
              lastErrorStatus = response.status;
              try {
                const errBody = await response.text();
                const parsed = JSON.parse(errBody);
                lastErrorDetails = parsed.error?.message || parsed.message || errBody.slice(0, 300);
              } catch {
                lastErrorDetails = `HTTP ${response.status}`;
              }
              // If it's 401 Unauthorized (invalid key), fail fast
              if (response.status === 401) {
                break;
              }
            }
          } catch (e) {
            lastErrorDetails = e.message || '网络连接超时';
          }
        }
      } finally {
        if (pinnedDispatcher) await pinnedDispatcher.close().catch(() => {});
      }

      if (!successfulModel) {
        let hint = '';
        if (lastErrorDetails.includes('Model disabled')) {
          hint = '（平台已将该模型下线，建议使用下方官方原厂阿里百炼或智谱AI）';
        } else if (lastErrorStatus === 401) {
          hint = '（API Key 无效或已过期，请核对密钥）';
        } else if (lastErrorDetails.includes('insufficient_quota') || lastErrorDetails.includes('balance')) {
          hint = '（硅基流动账户余额不足，请充值）';
        }
        return res.json({
          success: false,
          provider: 'siliconflow',
          model: candidateModels[0],
          latencyMs: Date.now() - start,
          error: `SiliconFlow 响应异常 (${lastErrorStatus || 400})`,
          details: `${lastErrorDetails} ${hint}`.trim()
        });
      }

      return res.json({
        success: true,
        provider: 'siliconflow',
        model: successfulModel,
        latencyMs,
        message: `硅基流动 (SiliconFlow) 连通正常！(模型: ${successfulModel}, 延迟: ${latencyMs}ms)`
      });

    } else if (provider === 'dashscope') {
      const defaultDashUrl = (process.env.DASHSCOPE_API_URL || 'https://dashscope.aliyuncs.com/compatible-mode/v1').replace(/\/+$/, '');
      const normalizedUrl = (apiUrl || '').trim().replace(/\/+$/, '');
      const isCustomUrl = Boolean(normalizedUrl && normalizedUrl !== defaultDashUrl);
      const keyToUse = (userProvidedKey || (!isCustomUrl && allowServerFallback ? process.env.DASHSCOPE_API_KEY : '') || '').trim();
      if (!keyToUse) {
        return res.json({
          success: false,
          provider: 'dashscope',
          error: '缺少 DashScope API Key',
          details: isCustomUrl ? '使用自定义 API 地址时必须提供对应的 API 密钥' : '请在上方输入您自己的阿里百炼 API 密钥后再诊断',
          latencyMs: 0
        });
      }

      const baseUrl = (apiUrl || process.env.DASHSCOPE_API_URL || 'https://dashscope.aliyuncs.com/compatible-mode/v1').replace(/\/+$/, '');
      const urlCheck = await validateSafeUrlAsync(baseUrl);
      if (!urlCheck.safe) {
        return res.json({
          success: false,
          provider: 'dashscope',
          error: `不安全的 API URL 地址: ${urlCheck.error}`,
          latencyMs: 0
        });
      }

      const testModel = model || 'qwen3-vl-plus';
      const pinnedDispatcher = (urlCheck.hostname && Array.isArray(urlCheck.addresses) && urlCheck.addresses.length > 0)
        ? createPinnedDispatcher(urlCheck.hostname, urlCheck.addresses)
        : undefined;

      let response;
      try {
        response = await undiciFetch(`${baseUrl}/chat/completions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept-Encoding': 'gzip, deflate, br',
            'Authorization': `Bearer ${keyToUse}`
          },
          body: JSON.stringify({
            model: testModel,
            messages: [{ role: 'user', content: 'hi' }],
            max_tokens: 5
          }),
          redirect: 'error',
          ...(pinnedDispatcher ? { dispatcher: pinnedDispatcher } : {}),
          signal: AbortSignal.timeout(10000)
        });
      } finally {
        if (pinnedDispatcher) await pinnedDispatcher.close().catch(() => {});
      }

      const latencyMs = Date.now() - start;

      if (!response.ok) {
        const status = response.status;
        let details = '';
        try {
          const errBody = await response.text();
          const parsed = JSON.parse(errBody);
          details = parsed.error?.message || errBody.slice(0, 300);
        } catch {}

        return res.json({
          success: false,
          provider: 'dashscope',
          model: testModel,
          latencyMs,
          error: `阿里百炼 响应异常 (${status})`,
          details: details || '上游接口请求失败'
        });
      }

      return res.json({
        success: true,
        provider: 'dashscope',
        model: testModel,
        latencyMs,
        message: `阿里百炼 (DashScope) 连通正常！(延迟: ${latencyMs}ms)`
      });

    } else if (provider === 'zhipu') {
      const defaultZhipuUrl = (process.env.ZHIPU_API_URL || 'https://open.bigmodel.cn/api/paas/v4').replace(/\/+$/, '');
      const normalizedUrl = (apiUrl || '').trim().replace(/\/+$/, '');
      const isCustomUrl = Boolean(normalizedUrl && normalizedUrl !== defaultZhipuUrl);
      const keyToUse = (userProvidedKey || (!isCustomUrl && allowServerFallback ? process.env.ZHIPU_API_KEY : '') || '').trim();
      if (!keyToUse) {
        return res.json({
          success: false,
          provider: 'zhipu',
          error: '缺少智谱 API Key',
          details: isCustomUrl ? '使用自定义 API 地址时必须提供对应的 API 密钥' : '请在上方输入您自己的智谱 AI 密钥后再诊断',
          latencyMs: 0
        });
      }

      const baseUrl = (apiUrl || process.env.ZHIPU_API_URL || 'https://open.bigmodel.cn/api/paas/v4').replace(/\/+$/, '');
      const urlCheck = await validateSafeUrlAsync(baseUrl);
      if (!urlCheck.safe) {
        return res.json({
          success: false,
          provider: 'zhipu',
          error: `不安全的 API URL 地址: ${urlCheck.error}`,
          latencyMs: 0
        });
      }

      const testModel = model || 'glm-4.6v-flash';
      const pinnedDispatcher = (urlCheck.hostname && Array.isArray(urlCheck.addresses) && urlCheck.addresses.length > 0)
        ? createPinnedDispatcher(urlCheck.hostname, urlCheck.addresses)
        : undefined;

      let response;
      try {
        response = await undiciFetch(`${baseUrl}/chat/completions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept-Encoding': 'gzip, deflate, br',
            'Authorization': `Bearer ${keyToUse}`
          },
          body: JSON.stringify({
            model: testModel,
            messages: [{ role: 'user', content: 'hi' }],
            max_tokens: 5
          }),
          redirect: 'error',
          ...(pinnedDispatcher ? { dispatcher: pinnedDispatcher } : {}),
          signal: AbortSignal.timeout(10000)
        });
      } finally {
        if (pinnedDispatcher) await pinnedDispatcher.close().catch(() => {});
      }

      const latencyMs = Date.now() - start;

      if (!response.ok) {
        const status = response.status;
        let details = '';
        try {
          const errBody = await response.text();
          const parsed = JSON.parse(errBody);
          details = parsed.error?.message || errBody.slice(0, 300);
        } catch {}

        return res.json({
          success: false,
          provider: 'zhipu',
          model: testModel,
          latencyMs,
          error: `智谱 AI 响应异常 (${status})`,
          details: details || '上游接口请求失败'
        });
      }

      return res.json({
        success: true,
        provider: 'zhipu',
        model: testModel,
        latencyMs,
        message: `智谱 AI (BigModel) 连通正常！(延迟: ${latencyMs}ms)`
      });

    } else if (provider === 'deepseek') {
      const defaultDsUrl = (process.env.DEEPSEEK_API_URL || 'https://api.deepseek.com/v1').replace(/\/+$/, '');
      const normalizedUrl = (apiUrl || '').trim().replace(/\/+$/, '');
      const isCustomUrl = Boolean(normalizedUrl && normalizedUrl !== defaultDsUrl);
      const keyToUse = (userProvidedKey || (!isCustomUrl && allowServerFallback ? process.env.DEEPSEEK_API_KEY : '') || '').trim();
      const hasServerDsKey = Boolean((process.env.DEEPSEEK_API_KEY || '').trim());
      if (!keyToUse) {
        return res.json({
          success: false,
          provider: 'deepseek',
          cloudManagedReady: !isCustomUrl && hasServerDsKey,
          error: '缺少 DeepSeek API Key',
          details: isCustomUrl
            ? '使用自定义 API 地址时必须提供对应的 API 密钥'
            : (hasServerDsKey
                ? '云端托管 DeepSeek 通道已就绪，留空个人密钥即可使用；此诊断按钮仅用于检测您自行填写的个人 API Key。'
                : '当前云端默认托管的是 Google Gemini 通道；如需切换 DeepSeek 独立直连，请在上方填写您自己的 DeepSeek API 密钥后再诊断。'),
          latencyMs: 0
        });
      }

      const baseUrl = (apiUrl || process.env.DEEPSEEK_API_URL || 'https://api.deepseek.com/v1').replace(/\/+$/, '');
      const urlCheck = await validateSafeUrlAsync(baseUrl);
      if (!urlCheck.safe) {
        return res.json({
          success: false,
          provider: 'deepseek',
          error: `不安全的 API URL 地址: ${urlCheck.error}`,
          latencyMs: 0
        });
      }

      const candidateModels = [...new Set([model, 'deepseek-flash', 'deepseek-chat'].filter(Boolean))];
      let testModel = candidateModels[0];
      const pinnedDispatcher = (urlCheck.hostname && Array.isArray(urlCheck.addresses) && urlCheck.addresses.length > 0)
        ? createPinnedDispatcher(urlCheck.hostname, urlCheck.addresses)
        : undefined;

      let response = null;
      try {
        for (const candidate of candidateModels) {
          testModel = candidate;
          response = await undiciFetch(`${baseUrl}/chat/completions`, {
            method: 'POST',
            redirect: 'error',
            ...(pinnedDispatcher ? { dispatcher: pinnedDispatcher } : {}),
            headers: {
              'Content-Type': 'application/json',
              'Accept-Encoding': 'gzip, deflate, br',
              'Authorization': `Bearer ${keyToUse}`
            },
            body: JSON.stringify({
              model: candidate,
              messages: [{ role: 'user', content: 'hi' }],
              max_tokens: 5
            }),
            signal: AbortSignal.timeout(10000)
          });
          if (response.ok || (response.status !== 400 && response.status !== 404)) {
            break;
          }
        }
      } finally {
        if (pinnedDispatcher) await pinnedDispatcher.close().catch(() => {});
      }

      const latencyMs = Date.now() - start;

      if (!response.ok) {
        const status = response.status;
        let details = '';
        try {
          const errBody = await response.text();
          const parsed = JSON.parse(errBody);
          details = parsed.error?.message || errBody.slice(0, 300);
        } catch {
          // ignore parsing error
        }

        let friendlyError = `DeepSeek 响应异常 (${status})`;
        if (status === 401) {
          friendlyError = 'DeepSeek API Key 无效或未授权 (401)';
        } else if (status === 402) {
          friendlyError = 'DeepSeek 账户余额不足 (402 Insufficient Balance)，请充值或直接使用上方已连通的 Gemini 通道';
        } else if (status === 429) {
          friendlyError = 'DeepSeek 请求配额超限或账户余额不足 (429)';
        } else if (status === 404) {
          friendlyError = `未找到指定模型或接口路径 ${testModel} (404)`;
        }

        return res.json({
          success: false,
          provider: 'deepseek',
          model: testModel,
          latencyMs,
          error: friendlyError,
          details: details || (status === 401 ? '请检查 API 密钥是否输入完整且有效' : '上游接口请求失败')
        });
      }

      return res.json({
        success: true,
        provider: 'deepseek',
        model: testModel,
        latencyMs,
        message: `DeepSeek 极速直连成功！(延迟: ${latencyMs}ms)`
      });

    } else if (provider === 'gemini') {
      const hasServerGeminiKey = config.API_KEYS.length > 0;
      const keyToUse = (userProvidedKey || (allowServerFallback && hasServerGeminiKey ? config.API_KEYS[0] : '')).trim();
      if (!keyToUse) {
        return res.json({
          success: false,
          provider: 'gemini',
          cloudManagedReady: hasServerGeminiKey,
          model: config.CHAT_MODEL || 'gemini-3.8-flash',
          error: '缺少 Gemini API Key',
          details: hasServerGeminiKey
            ? `云端官方 Gemini 通道已在线就绪（默认主力：${config.CHAT_MODEL || 'gemini-3.8-flash'}），留空个人密钥即可直接对话使用；本诊断按钮仅用于检测您自行填写的个人 API Key。`
            : '请在上方输入您自己的 Google Gemini API 密钥后再诊断',
          latencyMs: 0
        });
      }

      let testModel = String(model || config.CHAT_MODEL || 'gemini-3.8-flash').trim();
      if (!/^[a-zA-Z0-9._-]+$/.test(testModel)) {
        return res.status(400).json({ success: false, provider: 'gemini', error: '非法的模型名称格式', latencyMs: 0 });
      }
      const { adaptGeminiPayloadForModel } = require('../services/embedding');
      const basePingPayload = {
        contents: [{ parts: [{ text: 'hi' }] }],
        generationConfig: {
          maxOutputTokens: 8,
          thinkingConfig: { thinkingBudget: 0 }
        }
      };
      let url = `https://generativelanguage.googleapis.com/v1beta/models/${testModel}:generateContent`;

      const fetchOptions = {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': keyToUse
        },
        body: adaptGeminiPayloadForModel(basePingPayload, testModel),
        signal: AbortSignal.timeout(10000)
      };
      if (proxyAgent) fetchOptions.dispatcher = proxyAgent;

      let response = await undiciFetch(url, fetchOptions);

      // Mutual fallback between primary flash and lite flash if rate-limited or unavailable
      if (!response.ok && (response.status === 429 || response.status === 503 || response.status === 404)) {
        const primary = config.CHAT_MODEL || 'gemini-3.8-flash';
        const lite = config.CHAT_LITE_MODEL || 'gemini-3.5-flash-lite';
        const fallbackModel = testModel === primary ? lite : primary;
        const fallbackUrl = `https://generativelanguage.googleapis.com/v1beta/models/${fallbackModel}:generateContent`;
        try {
          const fallbackRes = await undiciFetch(fallbackUrl, {
            ...fetchOptions,
            body: adaptGeminiPayloadForModel(basePingPayload, fallbackModel)
          });
          if (fallbackRes.ok) {
            response = fallbackRes;
            testModel = fallbackModel;
          }
        } catch (_) {}
      }

      const latencyMs = Date.now() - start;

      if (!response.ok) {
        const status = response.status;
        let details = '';
        try {
          const errText = await response.text();
          const parsed = JSON.parse(errText);
          details = parsed.error?.message || errText.slice(0, 300);
        } catch {
          // ignore parsing error
        }

        let friendlyError = `Gemini 响应错误 (${status})`;
        if (status === 429) {
          friendlyError = 'Gemini API 请求配额已达上限 (429 RESOURCE_EXHAUSTED)';
          if (!details) {
            details = '免费层每日或每分钟配额已用完，请等待额度刷新或在控制台更换可用 API Key。';
          }
        } else if (status === 400) {
          friendlyError = 'Gemini API Key 无效或格式不正确 (400)';
        } else if (status === 403) {
          friendlyError = 'Gemini API 访问权限受限或国家/地区不支持 (403)';
        } else if (status === 404) {
          friendlyError = `未找到指定模型 ${testModel} (404)`;
        }

        return res.json({
          success: false,
          provider: 'gemini',
          model: testModel,
          latencyMs,
          error: friendlyError,
          details
        });
      }

      return res.json({
        success: true,
        provider: 'gemini',
        model: testModel,
        latencyMs,
        message: `Gemini 连接成功！(延迟: ${latencyMs}ms)`
      });

    } else if (provider === 'jev' || provider === 'typesafe') {
      const keyToUse = (userProvidedKey || (allowServerFallback ? (process.env.TYPESAFE_API_KEY || config.TYPESAFE_API_KEY) : '') || '').trim();
      if (!keyToUse) {
        return res.json({
          success: false,
          provider: 'jev',
          error: '缺少 TypeSafe (Jev) API Key',
          details: '请在上方输入有效的 TypeSafe API 密钥',
          latencyMs: 0
        });
      }

      let TypeSafeClient, noul;
      try {
        const typesafe = require('@typesafe-ai/sdk');
        TypeSafeClient = typesafe.TypeSafeClient;
        noul = typesafe.noul;
      } catch (sdkErr) {
        return res.json({
          success: false,
          provider: 'jev',
          error: 'TypeSafe SDK 未加载或未安装',
          details: sdkErr.message,
          latencyMs: 0
        });
      }

      const testClient = new TypeSafeClient({ apiKey: keyToUse });
      const result = await testClient.systemOne({
        state: '中国中小学智能教辅系统连通性测试',
        questions: {
          ping: noul('这是一次正常的系统连通性心跳检测吗？')
        }
      }, { timeout: 10000 });

      const latencyMs = Date.now() - start;
      return res.json({
        success: true,
        provider: 'jev',
        model: result.model || 'jev-latest',
        latencyMs,
        message: `Jev 系统一决策模型连接成功！(极速决策: ${latencyMs}ms)`
      });

    } else {
      return res.status(400).json({
        success: false,
        error: '未知的提供商类型',
        details: `不支持的 provider: ${provider}`,
        latencyMs: 0
      });
    }
  } catch (err) {
    logger.warn(`[ConfigAPI] Test LLM failed for ${provider}:`, err.message);
    const isTimeout = err.name === 'TimeoutError' || err.name === 'AbortError' || err.code === 'UND_ERR_CONNECT_TIMEOUT';
    return res.json({
      success: false,
      provider,
      error: isTimeout ? '网络连接超时（可能需要配置代理或检查国内网络）' : (process.env.NODE_ENV === 'development' ? `连通性检测失败: ${err.message}` : '连通性检测失败，请核对密钥或网络配置'),
      details: process.env.NODE_ENV === 'development' ? err.message : undefined,
      latencyMs: Date.now() - start
    });
  }
});

module.exports = router;
