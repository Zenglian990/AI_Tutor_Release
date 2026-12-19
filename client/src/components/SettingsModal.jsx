import React, { useState, useEffect } from 'react';
import { useAppStore, getApiUrl, authFetch, getApiToken } from '../store/useStore';
import { encryptData, decryptData } from '../utils/crypto_helper';
import { APP_VERSION, compareSemver, getApkDownloadUrl } from '../config/brand';
import { safeLocalStorageSet, safeLocalStorageRemove } from '../utils/safeStorage';
import { getTtsEngine } from '../utils/tts';
import useModalBehavior from '../hooks/useModalBehavior';

const EDITIONS = [
  { value: '人教版', label: '📖 人民教育出版社 (人教版 - 全国通用推荐)' },
  { value: '北师大版', label: '📖 北京师范大学出版社 (北师大版)' },
  { value: '苏教版', label: '📖 江苏凤凰教育出版社 (苏教版)' },
  { value: '苏科版', label: '📖 江苏科学技术出版社 (苏科版)' },
  { value: '外研版', label: '📖 外语教学与研究出版社 (外研版英语)' },
  { value: '译林版', label: '📖 译林出版社 (译林版英语)' },
  { value: '华东师大版', label: '📖 华东师范大学出版社 (华东师大版)' },
  { value: '沪教版', label: '📖 上海教育出版社 (沪教版)' },
  { value: '沪科版', label: '📖 上海科学技术出版社 (沪科版)' },
  { value: '浙教版', label: '📖 浙江教育出版社 (浙教版)' },
  { value: '湘教版', label: '📖 湖南教育出版社 (湘教版)' },
  { value: '鲁教版', label: '📖 山东教育出版社 (鲁教版)' },
  { value: '粤教版', label: '📖 广东教育出版社 (粤教版)' },
  { value: '教科版', label: '📖 教育科学出版社 (教科版)' },
  { value: '西南大学版', label: '📖 西南大学版 (西教版 2024新版)' },
  { value: '西师大版', label: '📖 西师大版 (川渝旧版)' },
  { value: '冀教版', label: '📖 河北教育出版社 (冀教版)' },
  { value: '仁爱版', label: '📖 仁爱教育版 (英语专版)' },
];

const PERSONAS = [
  {
    id: 'owl',
    name: '🦉 智多星老师',
    tag: '逻辑推导 · 独立思考',
    desc: '擅长苏格拉底式连续发问，步步拆解题目骨架，引导孩子自主得出答案，培养严密逻辑。'
  },
  {
    id: 'lion',
    name: '🦁 聪聪狮老师',
    tag: '生动趣味 · 耐心鼓励',
    desc: '语言风趣生动，擅长用生活实物做比喻，耐心肯定孩子的每一步尝试，推荐 1-4 低年级使用。'
  },
  {
    id: 'sister',
    name: '🌸 晓晴姐',
    tag: '温柔细腻 · 错题心理疏导',
    desc: '温柔亲切的大姐姐风格，像在草稿纸上并肩验算，善于帮孩子缓解做错题时的焦虑与沮丧。'
  }
];

export default function SettingsModal({
  isOpen,
  onClose,
  socraticLevel,
  onSocraticToggle,
  autoRead,
  onAutoReadToggle,
  currentProfileId,
  currentProfileEdition,
  onEditionChange,
  backendUrl: propBackendUrl,
  onSaveBackendUrl,
  apiToken: propApiToken,
  onSaveApiToken,
  onOpenAddProfile,
  onOpenMembership,
  onOpenAdminConsole,
  onOpenStats,
  onOpenWeeklyReport
}) {
  const {
    language,
    setLanguage,
    t,
    isEinkMode,
    toggleEinkMode,
    tutorPersona,
    setTutorPersona,
    profiles,
    currentProfile,
    handleProfileChange,
    handleDeleteProfile,
    handleRenameProfile,
    handleGenerateRecoveryCode,
    handleRestoreRecoveryCode,
    chatModel,
    setChatModel,
    membershipStatus,
    backendUrl: storeBackendUrl,
    setBackendUrl: storeSetBackendUrl,
    apiToken: storeApiToken,
    setApiToken: storeSetApiToken
  } = useAppStore();

  const [activeTab, setActiveTab] = useState('preferences'); // 'preferences' | 'ai_keys'
  useModalBehavior(true, onClose, { label: '基础偏好设置' });
  const [recoveryCode, setRecoveryCode] = useState('');
  const [recoveryInput, setRecoveryInput] = useState('');
  const [recoveryStatus, setRecoveryStatus] = useState(null);
  const [recoveryBusy, setRecoveryBusy] = useState(false);
  const [editingProfileId, setEditingProfileId] = useState(null);
  const [editingProfileName, setEditingProfileName] = useState('');
  const [ttsEngine, setTtsEngine] = useState(() => getTtsEngine());
  const [selectedEdition, setSelectedEdition] = useState(currentProfileEdition || '人教版');
  useEffect(() => {
    setSelectedEdition(currentProfileEdition || '人教版');
  }, [currentProfileEdition, currentProfileId]);
  const [saveToast, setSaveToast] = useState(false);

  // AI Keys & Tokens state
  const [geminiKey, setGeminiKey] = useState(() => localStorage.getItem('ai_tutor_gemini_key') || '');
  const [showGeminiKey, setShowGeminiKey] = useState(false);
  const [geminiTestStatus, setGeminiTestStatus] = useState(null);

  const [deepseekKey, setDeepseekKey] = useState(() => localStorage.getItem('ai_tutor_deepseek_key') || '');
  const [deepseekUrl, setDeepseekUrl] = useState(() => localStorage.getItem('ai_tutor_deepseek_url') || 'https://api.deepseek.com/v1');
  const [showDeepseekKey, setShowDeepseekKey] = useState(false);
  const [deepseekTestStatus, setDeepseekTestStatus] = useState(null);

  const [siliconflowKey, setSiliconflowKey] = useState(() => localStorage.getItem('ai_tutor_siliconflow_key') || '');
  const [showSiliconflowKey, setShowSiliconflowKey] = useState(false);
  const [siliconflowTestStatus, setSiliconflowTestStatus] = useState(null);

  const [dashscopeKey, setDashscopeKey] = useState(() => localStorage.getItem('ai_tutor_dashscope_key') || '');
  const [showDashscopeKey, setShowDashscopeKey] = useState(false);
  const [dashscopeTestStatus, setDashscopeTestStatus] = useState(null);

  const [zhipuKey, setZhipuKey] = useState(() => localStorage.getItem('ai_tutor_zhipu_key') || '');
  const [showZhipuKey, setShowZhipuKey] = useState(false);
  const [zhipuTestStatus, setZhipuTestStatus] = useState(null);

  const [localApiToken, setLocalApiToken] = useState(() => {
    return propApiToken || getApiToken() || '';
  });
  const [showApiToken, setShowApiToken] = useState(false);

  const [localBackendUrl, setLocalBackendUrl] = useState(() => {
    return propBackendUrl !== undefined ? propBackendUrl : (localStorage.getItem('ai_tutor_backend_url') || '');
  });
  const [serverHealthStatus, setServerHealthStatus] = useState(null);
  const [versionCheckState, setVersionCheckState] = useState(null);
  const [adminRevealClicks, setAdminRevealClicks] = useState(0);
  const showAdminEntry = Boolean(
    adminRevealClicks >= 5 ||
    (localApiToken && localApiToken.trim()) ||
    getApiToken() ||
    (typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('admin'))
  ); // { checking, latestVersion, hasUpdate, apkDownloadUrl, error }

  const handleCheckAppVersion = async () => {
    setVersionCheckState({ checking: true });
    try {
      const res = await authFetch('/api/system/version');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const latestVersion = data?.version || APP_VERSION;
      const hasUpdate = compareSemver(latestVersion, APP_VERSION) > 0;
      setVersionCheckState({
        checking: false,
        latestVersion,
        hasUpdate,
        apkDownloadUrl: data?.apkDownloadUrl || getApkDownloadUrl(latestVersion)
      });
    } catch {
      setVersionCheckState({ checking: false, error: '检查失败，请稍后重试' });
    }
  };

  // Sync state when modal opens
  useEffect(() => {
    if (isOpen) {
      setSelectedEdition(currentProfileEdition || '人教版');
      setTtsEngine(getTtsEngine());
      setEditingProfileId(null);
      setGeminiKey(localStorage.getItem('ai_tutor_gemini_key') || '');
      setDeepseekKey(localStorage.getItem('ai_tutor_deepseek_key') || '');
      setDeepseekUrl(localStorage.getItem('ai_tutor_deepseek_url') || 'https://api.deepseek.com/v1');
      setSiliconflowKey(localStorage.getItem('ai_tutor_siliconflow_key') || '');
      setDashscopeKey(localStorage.getItem('ai_tutor_dashscope_key') || '');
      setZhipuKey(localStorage.getItem('ai_tutor_zhipu_key') || '');
      setLocalApiToken(propApiToken || getApiToken() || '');
      setLocalBackendUrl(propBackendUrl !== undefined ? propBackendUrl : (localStorage.getItem('ai_tutor_backend_url') || ''));
      setGeminiTestStatus(null);
      setDeepseekTestStatus(null);
      setSiliconflowTestStatus(null);
      setDashscopeTestStatus(null);
      setZhipuTestStatus(null);
      setServerHealthStatus(null);
    }
  }, [isOpen, currentProfileEdition, propApiToken, propBackendUrl]);

  if (!isOpen) return null;

  // Diagnostic Test Handlers
  const handleTestGemini = async () => {
    setGeminiTestStatus({ testing: true });
    try {
      const tokenToUse = (localApiToken || getApiToken() || '').trim();
      const headers = { 'Content-Type': 'application/json' };
      if (tokenToUse) {
        headers['Authorization'] = `Bearer ${tokenToUse}`;
      }

      const res = await authFetch('/api/config/test-llm', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          provider: 'gemini',
          apiKey: geminiKey.trim() || undefined,
          model: 'gemini-3.8-flash'
        })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        if (geminiKey.trim()) safeLocalStorageSet('ai_tutor_gemini_key', geminiKey.trim());
        setGeminiTestStatus({ testing: false, success: true, message: `⚡ ${data.message || 'Gemini 连通正常！'} (响应: ${data.latencyMs}ms)` });
      } else if (!geminiKey.trim() && data.cloudManagedReady) {
        setGeminiTestStatus({
          testing: false,
          success: true,
          message: `✅ ${data.cloudManagedMessage || '已接入云端托管 Gemini 专线，留空即可直接使用！如需个人无限额度，请粘贴您的专属 Key。'}`
        });
      } else {
        const detailText = data.details ? ` (${data.details})` : '';
        setGeminiTestStatus({ testing: false, success: false, message: `❌ 失败: ${data.error || '连通失败'}${detailText}` });
      }
    } catch (e) {
      setGeminiTestStatus({ testing: false, success: false, message: '❌ 网络异常: ' + e.message });
    }
  };

  const handleTestDeepSeek = async () => {
    setDeepseekTestStatus({ testing: true });
    try {
      const tokenToUse = (localApiToken || getApiToken() || '').trim();
      const headers = { 'Content-Type': 'application/json' };
      if (tokenToUse) {
        headers['Authorization'] = `Bearer ${tokenToUse}`;
      }

      const res = await authFetch('/api/config/test-llm', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          provider: 'deepseek',
          apiKey: deepseekKey.trim() || undefined,
          apiUrl: deepseekUrl.trim() || undefined
        })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        if (deepseekKey.trim()) safeLocalStorageSet('ai_tutor_deepseek_key', deepseekKey.trim());
        if (deepseekUrl.trim()) safeLocalStorageSet('ai_tutor_deepseek_url', deepseekUrl.trim());
        setDeepseekTestStatus({ testing: false, success: true, message: `⚡ ${data.message || 'DeepSeek 连通正常！'} (响应: ${data.latencyMs}ms)` });
      } else if (!deepseekKey.trim() && data.cloudManagedReady) {
        setDeepseekTestStatus({
          testing: false,
          success: true,
          message: `✅ ${data.cloudManagedMessage || '云端已内置托管大模型专线，留空即可直接使用；如需启用 DeepSeek 专属通道，请粘贴您的个人 DeepSeek API Key。'}`
        });
      } else {
        const detailText = data.details ? ` (${data.details})` : '';
        setDeepseekTestStatus({ testing: false, success: false, message: `❌ 失败: ${data.error || '连通失败'}${detailText}` });
      }
    } catch (e) {
      setDeepseekTestStatus({ testing: false, success: false, message: '❌ 网络异常: ' + e.message });
    }
  };

  const handleTestSiliconFlow = async () => {
    setSiliconflowTestStatus({ testing: true });
    try {
      const tokenToUse = (localApiToken || getApiToken() || '').trim();
      const headers = { 'Content-Type': 'application/json' };
      if (tokenToUse) headers['Authorization'] = `Bearer ${tokenToUse}`;

      const res = await authFetch('/api/config/test-llm', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          provider: 'siliconflow',
          apiKey: siliconflowKey.trim() || undefined
        })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        if (siliconflowKey.trim()) safeLocalStorageSet('ai_tutor_siliconflow_key', siliconflowKey.trim());
        setSiliconflowTestStatus({ testing: false, success: true, message: `⚡ ${data.message || '硅基流动 (SiliconFlow) 连通正常！'} (响应: ${data.latencyMs}ms)` });
      } else {
        const detailText = data.details ? ` (${data.details})` : '';
        setSiliconflowTestStatus({ testing: false, success: false, message: `❌ 失败: ${data.error || '连通失败'}${detailText}` });
      }
    } catch (e) {
      setSiliconflowTestStatus({ testing: false, success: false, message: '❌ 网络异常: ' + e.message });
    }
  };

  const handleTestDashScope = async () => {
    setDashscopeTestStatus({ testing: true });
    try {
      const tokenToUse = (localApiToken || getApiToken() || '').trim();
      const headers = { 'Content-Type': 'application/json' };
      if (tokenToUse) headers['Authorization'] = `Bearer ${tokenToUse}`;

      const res = await authFetch('/api/config/test-llm', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          provider: 'dashscope',
          apiKey: dashscopeKey.trim() || undefined
        })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        if (dashscopeKey.trim()) safeLocalStorageSet('ai_tutor_dashscope_key', dashscopeKey.trim());
        setDashscopeTestStatus({ testing: false, success: true, message: `⚡ ${data.message || '阿里百炼 (DashScope) 连通正常！'} (响应: ${data.latencyMs}ms)` });
      } else {
        const detailText = data.details ? ` (${data.details})` : '';
        setDashscopeTestStatus({ testing: false, success: false, message: `❌ 失败: ${data.error || '连通失败'}${detailText}` });
      }
    } catch (e) {
      setDashscopeTestStatus({ testing: false, success: false, message: '❌ 网络异常: ' + e.message });
    }
  };

  const handleTestZhipu = async () => {
    setZhipuTestStatus({ testing: true });
    try {
      const tokenToUse = (localApiToken || getApiToken() || '').trim();
      const headers = { 'Content-Type': 'application/json' };
      if (tokenToUse) headers['Authorization'] = `Bearer ${tokenToUse}`;

      const res = await authFetch('/api/config/test-llm', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          provider: 'zhipu',
          apiKey: zhipuKey.trim() || undefined
        })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        if (zhipuKey.trim()) safeLocalStorageSet('ai_tutor_zhipu_key', zhipuKey.trim());
        setZhipuTestStatus({ testing: false, success: true, message: `⚡ ${data.message || '智谱 AI (BigModel) 连通正常！'} (响应: ${data.latencyMs}ms)` });
      } else {
        const detailText = data.details ? ` (${data.details})` : '';
        setZhipuTestStatus({ testing: false, success: false, message: `❌ 失败: ${data.error || '连通失败'}${detailText}` });
      }
    } catch (e) {
      setZhipuTestStatus({ testing: false, success: false, message: '❌ 网络异常: ' + e.message });
    }
  };

  const handleTestServer = async () => {
    setServerHealthStatus({ testing: true });
    try {
      const targetBase = (localBackendUrl.trim() || getApiUrl()).replace(/\/+$/, '');
      const healthRes = await fetch(`${targetBase}/api/health`);
      if (!healthRes.ok) {
        setServerHealthStatus({ testing: false, success: false, message: `🔴 后端无响应: HTTP ${healthRes.status}` });
        return;
      }

      const currentToken = (localApiToken || getApiToken() || '').trim();
      if (!currentToken) {
        setServerHealthStatus({ testing: false, success: true, message: `🟡 服务器在线，但未填写访问令牌` });
        return;
      }

      const authCheckRes = await fetch(`${targetBase}/api/mistakes?profile_id=default`, {
        headers: { 'Authorization': `Bearer ${currentToken}` }
      });

      if (authCheckRes.ok) {
        setServerHealthStatus({ testing: false, success: true, message: `🟢 后端服务在线，访问令牌校验通过！` });
      } else if (authCheckRes.status === 403 || authCheckRes.status === 401) {
        setServerHealthStatus({ testing: false, success: false, message: `🔴 服务器在线，但访问令牌无效 (403)` });
      } else {
        setServerHealthStatus({ testing: false, success: false, message: `🟡 鉴权接口响应状态: ${authCheckRes.status}` });
      }
    } catch (e) {
      setServerHealthStatus({ testing: false, success: false, message: '🔴 无法连接服务器: ' + e.message });
    }
  };

  const handleResetToken = () => {
    setLocalApiToken('');
    setServerHealthStatus({
      testing: false,
      success: true,
      message: '🟢 已恢复免填直连模式（留空即自动启用内置安全学生会话，点击底部保存生效）'
    });
  };

  const handleSave = () => {
    // 1. Textbook edition
    if (onEditionChange && selectedEdition !== currentProfileEdition) {
      onEditionChange(selectedEdition);
    }

    // 2. TTS engine
    safeLocalStorageSet('tts_engine', ttsEngine);

    // 3. Chat model
    safeLocalStorageSet('ai_tutor_chat_model', chatModel);
    if (setChatModel) setChatModel(chatModel);

    // 4. Gemini Key
    const trimmedGemini = geminiKey.trim();
    if (trimmedGemini) {
      safeLocalStorageSet('ai_tutor_gemini_key', trimmedGemini);
    } else {
      safeLocalStorageRemove('ai_tutor_gemini_key');
    }

    // 5. DeepSeek Key & URL
    const trimmedDeepseekKey = deepseekKey.trim();
    if (trimmedDeepseekKey) {
      safeLocalStorageSet('ai_tutor_deepseek_key', trimmedDeepseekKey);
    } else {
      safeLocalStorageRemove('ai_tutor_deepseek_key');
    }

    const trimmedDeepseekUrl = deepseekUrl.trim();
    if (trimmedDeepseekUrl) {
      safeLocalStorageSet('ai_tutor_deepseek_url', trimmedDeepseekUrl);
    }

    // 5.1 SiliconFlow Key
    const trimmedSf = siliconflowKey.trim();
    if (trimmedSf) {
      safeLocalStorageSet('ai_tutor_siliconflow_key', trimmedSf);
    } else {
      safeLocalStorageRemove('ai_tutor_siliconflow_key');
    }

    // 5.2 DashScope Key
    const trimmedDs = dashscopeKey.trim();
    if (trimmedDs) {
      safeLocalStorageSet('ai_tutor_dashscope_key', trimmedDs);
    } else {
      safeLocalStorageRemove('ai_tutor_dashscope_key');
    }

    // 5.3 Zhipu Key
    const trimmedZp = zhipuKey.trim();
    if (trimmedZp) {
      safeLocalStorageSet('ai_tutor_zhipu_key', trimmedZp);
    } else {
      safeLocalStorageRemove('ai_tutor_zhipu_key');
    }

    // 6. API Token
    const trimmedToken = localApiToken.trim();
    if (trimmedToken) {
      safeLocalStorageSet('ai_tutor_api_token', encryptData(trimmedToken));
      if (storeSetApiToken) storeSetApiToken(trimmedToken);
      if (onSaveApiToken) onSaveApiToken(trimmedToken);
    } else {
      safeLocalStorageRemove('ai_tutor_api_token');
      if (storeSetApiToken) storeSetApiToken('');
      if (onSaveApiToken) onSaveApiToken('');
    }

    // 7. Backend URL
    const trimmedBackendUrl = localBackendUrl.trim();
    if (trimmedBackendUrl) {
      safeLocalStorageSet('ai_tutor_backend_url', trimmedBackendUrl);
      if (storeSetBackendUrl) storeSetBackendUrl(trimmedBackendUrl);
      if (onSaveBackendUrl) onSaveBackendUrl(trimmedBackendUrl);
    } else {
      safeLocalStorageRemove('ai_tutor_backend_url');
      if (storeSetBackendUrl) storeSetBackendUrl('');
      if (onSaveBackendUrl) onSaveBackendUrl('');
    }

    setSaveToast(true);
    setTimeout(() => {
      setSaveToast(false);
      onClose();
    }, 600);
  };

  return (
    <div
      className="modal-overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        width: '100vw',
        height: '100dvh',
        background: 'rgba(15, 23, 42, 0.82)',
        backdropFilter: 'blur(10px)',
        WebkitBackdropFilter: 'blur(10px)',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 'var(--z-modal, 2000)',
        padding: '12px 14px',
        paddingBottom: 'max(env(safe-area-inset-bottom, 24px), 36px)',
        boxSizing: 'border-box'
      }}
    >
      <div
        className="modal-content settings-modal"
        style={{
          maxWidth: 'min(640px, calc(100vw - 16px))',
          width: '100%',
          maxHeight: 'calc(100dvh - max(env(safe-area-inset-bottom, 24px), 36px) - 40px)',
          display: 'flex',
          flexDirection: 'column',
          padding: '0',
          borderRadius: '20px',
          overflow: 'hidden',
          background: '#1e293b',
          color: 'var(--text-primary, #f8fafc)',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.65)',
          border: '1px solid rgba(255, 255, 255, 0.14)',
          boxSizing: 'border-box'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            padding: '16px 24px',
            borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: 'rgba(255, 255, 255, 0.03)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '24px' }}>⚙️</span>
            <div>
              <h2 style={{ fontSize: '1.2rem', margin: 0, fontWeight: 700 }}>系统与偏好设置</h2>
              <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: '#94a3b8' }}>
                学习大纲、AI 模型驱动与系统访问凭证
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭设置"
            style={{
              background: 'rgba(255, 255, 255, 0.08)',
              border: 'none',
              borderRadius: '50%',
              width: '32px',
              height: '32px',
              color: '#94a3b8',
              fontSize: '18px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'all 0.2s'
            }}
          >
            ✕
          </button>
        </div>

        {/* Tab Navigation */}
        <div
          className="settings-tab-bar"
          role="tablist"
          aria-label="设置分组切换"
          style={{
            display: 'flex',
            borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
            background: 'rgba(0, 0, 0, 0.25)',
            padding: '0 16px',
            gap: '6px'
          }}
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'preferences'}
            aria-pressed={activeTab === 'preferences'}
            className={`settings-tab-btn ${activeTab === 'preferences' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('preferences')}
            style={{
              padding: '12px 18px',
              border: 'none',
              background: 'none',
              fontWeight: activeTab === 'preferences' ? 700 : 500,
              fontSize: '0.9rem',
              cursor: 'pointer',
              color: activeTab === 'preferences' ? 'var(--accent-color, #0284c7)' : 'var(--text-secondary, #64748b)',
              borderBottom: activeTab === 'preferences' ? '2.5px solid #0284c7' : '2.5px solid transparent',
              transition: 'all 0.2s ease',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <span>📚 学习与偏好设置</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'ai_keys'}
            aria-pressed={activeTab === 'ai_keys'}
            className={`settings-tab-btn settings-tab-btn-keys ${activeTab === 'ai_keys' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('ai_keys')}
            style={{
              padding: '12px 18px',
              border: 'none',
              background: 'none',
              fontWeight: activeTab === 'ai_keys' ? 700 : 500,
              fontSize: '0.9rem',
              cursor: 'pointer',
              color: activeTab === 'ai_keys' ? '#9333ea' : 'var(--text-secondary, #64748b)',
              borderBottom: activeTab === 'ai_keys' ? '2.5px solid #a855f7' : '2.5px solid transparent',
              transition: 'all 0.2s ease',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <span>🤖 AI模型与系统密钥</span>
            <span
              className="settings-tab-badge"
              style={{
                fontSize: '0.7rem',
                background: 'rgba(168, 85, 247, 0.16)',
                color: '#9333ea',
                padding: '1px 6px',
                borderRadius: '8px',
                fontWeight: 600
              }}
            >
              核心配置
            </span>
          </button>
        </div>

        {/* Scrollable Content Body */}
        <div style={{ padding: '20px 24px', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '20px' }}>
          
          {/* ============================================================== */}
          {/* TAB 1: 学习与偏好设置 */}
          {/* ============================================================== */}
          {activeTab === 'preferences' && (
            <>
              {/* Section 0: 多孩家庭学生档案切换与新建（移动端/桌面端统一闭环） */}
              <div style={{ background: 'rgba(59, 130, 246, 0.08)', padding: '14px 16px', borderRadius: '14px', border: '1px solid rgba(59, 130, 246, 0.28)' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px', gap: '8px', flexWrap: 'wrap' }}>
                  <label style={{ fontWeight: 700, fontSize: '0.95rem', color: '#60a5fa' }}>
                    👨‍👩‍👧‍👦 学生档案管理（多孩隔离）
                  </label>
                  {onOpenAddProfile && (
                    <button
                      type="button"
                      onClick={() => onOpenAddProfile()}
                      style={{
                        background: 'linear-gradient(135deg, #2563eb, #3b82f6)',
                        color: '#ffffff',
                        border: 'none',
                        padding: '5px 12px',
                        borderRadius: '8px',
                        fontSize: '0.8rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px'
                      }}
                    >
                      <span style={{ color: 'inherit', fontWeight: 900 }}>＋</span>
                      <span>新建孩子档案</span>
                    </button>
                  )}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  {(profiles || []).map(p => {
                    const isActive = p.id === currentProfileId;
                    const isEditing = editingProfileId === p.id;
                    return (
                      <div
                        key={p.id}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          padding: '6px 10px',
                          borderRadius: '10px',
                          border: isActive ? '1.5px solid #0284c7' : '1px solid var(--border-color, rgba(255,255,255,0.14))',
                          background: isActive ? 'rgba(2, 132, 199, 0.16)' : 'var(--bg-tertiary, rgba(15, 23, 42, 0.45))',
                          color: isActive ? 'var(--accent-color, #38bdf8)' : 'var(--text-primary, #cbd5e1)',
                          fontSize: '0.84rem'
                        }}
                      >
                        {isEditing ? (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              const clean = editingProfileName.trim();
                              if (clean && handleRenameProfile) {
                                handleRenameProfile(p.id, clean);
                              }
                              setEditingProfileId(null);
                            }}
                            style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                          >
                            <input
                              type="text"
                              value={editingProfileName}
                              onChange={(e) => setEditingProfileName(e.target.value)}
                              maxLength={15}
                              autoFocus
                              aria-label="修改学生姓名"
                              placeholder="输入孩子昵称"
                              style={{
                                width: '92px',
                                padding: '2px 6px',
                                borderRadius: '6px',
                                border: '1px solid #0284c7',
                                background: 'var(--bg-secondary, rgba(15,23,42,0.85))',
                                color: 'var(--text-primary)',
                                fontSize: '0.8rem'
                              }}
                            />
                            <button
                              type="submit"
                              className="profile-rename-save-btn"
                              style={{ background: '#0284c7', color: '#ffffff', border: 'none', borderRadius: '6px', padding: '2px 7px', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer' }}
                            >
                              保存
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingProfileId(null)}
                              style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', fontSize: '0.75rem', cursor: 'pointer', padding: '0 2px' }}
                            >
                              取消
                            </button>
                          </form>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => handleProfileChange && handleProfileChange(p.id)}
                              style={{ background: 'none', border: 'none', color: 'inherit', fontWeight: isActive ? 700 : 500, cursor: 'pointer', padding: 0 }}
                            >
                              👤 {p.name}
                            </button>
                            {handleRenameProfile && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingProfileId(p.id);
                                  setEditingProfileName(p.name || '');
                                }}
                                title={`修改「${p.name}」的昵称`}
                                aria-label={`重命名档案 ${p.name}`}
                                style={{ background: 'none', border: 'none', color: 'var(--accent-color, #38bdf8)', cursor: 'pointer', fontSize: '0.76rem', padding: '0 2px' }}
                              >
                                ✏️
                              </button>
                            )}
                            {(profiles || []).length > 1 && p.id !== 'default' && (
                              <button
                                type="button"
                                onClick={() => {
                                  if (window.confirm(`确定要移除学习档案「${p.name}」吗？移除后该设备将不再展示此子档案。`)) {
                                    handleDeleteProfile && handleDeleteProfile(p.id);
                                  }
                                }}
                                title="删除此档案"
                                style={{ background: 'none', border: 'none', color: '#f87171', cursor: 'pointer', fontSize: '0.78rem', padding: '0 2px' }}
                              >
                                ✕
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* ☁️ 跨设备档案与 VIP 安全同步（换机/清缓存防丢） */}
                <div style={{
                  marginTop: '12px',
                  paddingTop: '12px',
                  borderTop: '1px dashed rgba(148, 163, 184, 0.28)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                    <span style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                      💾 换机 / 清缓存防丢（当前孩子档案同步，多孩请分别生成）
                    </span>
                    <button
                      type="button"
                      disabled={recoveryBusy || !handleGenerateRecoveryCode}
                      onClick={async () => {
                        setRecoveryBusy(true);
                        setRecoveryStatus(null);
                        try {
                          const data = await handleGenerateRecoveryCode(currentProfile);
                          setRecoveryCode(data.recovery_code);
                          try {
                            await navigator.clipboard.writeText(data.recovery_code);
                            setRecoveryStatus({ type: 'success', text: `✅ 已生成并复制「${currentProfile?.name || '当前孩子'}」专属同步码！多孩家庭请切换档案分别生成保存，1 年内可一键找回错题本与 VIP。` });
                          } catch {
                            setRecoveryStatus({ type: 'success', text: `✅ 已生成「${currentProfile?.name || '当前孩子'}」专属同步码，请长按下方输入框全选复制保存。` });
                          }
                        } catch (err) {
                          setRecoveryStatus({ type: 'error', text: `❌ ${err?.message || '生成同步码失败'}` });
                        } finally {
                          setRecoveryBusy(false);
                        }
                      }}
                      style={{
                        background: 'linear-gradient(135deg, #059669, #10b981)',
                        color: '#ffffff',
                        border: 'none',
                        padding: '5px 12px',
                        borderRadius: '8px',
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        cursor: recoveryBusy ? 'wait' : 'pointer',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      🔑 生成「{currentProfile?.name || '当前'}」同步码
                    </button>
                  </div>

                  {recoveryCode && (
                    <input
                      type="text"
                      readOnly
                      value={recoveryCode}
                      aria-label="当前档案云端同步恢复码"
                      onFocus={(e) => e.target.select()}
                      style={{
                        width: '100%',
                        padding: '8px 10px',
                        borderRadius: '8px',
                        border: '1px solid rgba(16, 185, 129, 0.45)',
                        background: 'var(--bg-secondary, rgba(15, 23, 42, 0.5))',
                        color: 'var(--text-primary)',
                        fontSize: '0.76rem',
                        fontFamily: 'monospace',
                        boxSizing: 'border-box'
                      }}
                    />
                  )}

                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    <input
                      type="text"
                      value={recoveryInput}
                      onChange={(e) => setRecoveryInput(e.target.value)}
                      placeholder="换新手机？粘贴 ZL1-... 同步码找回档案与 VIP"
                      aria-label="输入同步恢复码"
                      style={{
                        flex: '1 1 180px',
                        minWidth: 0,
                        padding: '7px 10px',
                        borderRadius: '8px',
                        border: '1px solid rgba(148, 163, 184, 0.35)',
                        background: 'var(--bg-secondary, rgba(15, 23, 42, 0.45))',
                        color: 'var(--text-primary)',
                        fontSize: '0.8rem',
                        boxSizing: 'border-box'
                      }}
                    />
                    <button
                      type="button"
                      disabled={recoveryBusy || !recoveryInput.trim() || !handleRestoreRecoveryCode}
                      onClick={async () => {
                        setRecoveryBusy(true);
                        setRecoveryStatus(null);
                        try {
                          const data = await handleRestoreRecoveryCode(recoveryInput);
                          const summary = data?.cloud_summary || {};
                          const vipHint = summary.is_vip ? `，VIP 剩余 ${summary.vip_days_remaining} 天` : '';
                          setRecoveryStatus({
                            type: 'success',
                            text: `🎉 已找回「${data.profile?.name || '同学'}」档案（云端同步 ${summary.mistake_count || 0} 道错题${vipHint}）！`
                          });
                          setRecoveryInput('');
                        } catch (err) {
                          setRecoveryStatus({ type: 'error', text: `❌ ${err?.message || '同步码无效或已过期'}` });
                        } finally {
                          setRecoveryBusy(false);
                        }
                      }}
                      style={{
                        background: 'linear-gradient(135deg, #2563eb, #3b82f6)',
                        color: '#ffffff',
                        border: 'none',
                        padding: '7px 12px',
                        borderRadius: '8px',
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        cursor: (recoveryBusy || !recoveryInput.trim()) ? 'not-allowed' : 'pointer',
                        opacity: (recoveryBusy || !recoveryInput.trim()) ? 0.55 : 1,
                        whiteSpace: 'nowrap'
                      }}
                    >
                      📥 立即找回档案
                    </button>
                  </div>

                  {recoveryStatus && (
                    <div style={{
                      fontSize: '0.78rem',
                      fontWeight: 600,
                      color: recoveryStatus.type === 'success' ? '#10b981' : '#ef4444',
                      lineHeight: 1.4
                    }}>
                      {recoveryStatus.text}
                    </div>
                  )}
                </div>
              </div>

              {/* Section 1: 教材版本 */}
              <div style={{ background: 'rgba(255, 255, 255, 0.03)', padding: '16px', borderRadius: '14px', border: '1px solid rgba(255, 255, 255, 0.06)' }}>
                <label style={{ display: 'block', fontWeight: 600, fontSize: '0.95rem', marginBottom: '8px', color: '#60a5fa' }}>
                  📚 当前教材版本 ({currentProfile?.name || '当前档案'})
                </label>
                <p style={{ fontSize: '0.82rem', color: '#94a3b8', margin: '0 0 10px' }}>
                  根据所在学校选择课本版本，智能问答将精准对齐该版本的单元章节与知识点大纲。
                </p>
                <select
                  value={selectedEdition}
                  onChange={(e) => setSelectedEdition(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '12px 14px',
                    borderRadius: '10px',
                    background: 'var(--bg-tertiary, rgba(0, 0, 0, 0.3))',
                    border: '1px solid var(--border-color, rgba(255, 255, 255, 0.15))',
                    color: 'var(--text-primary, #f8fafc)',
                    fontSize: '0.95rem',
                    outline: 'none'
                  }}
                >
                  {EDITIONS.map(ed => (
                    <option key={ed.value} value={ed.value} style={{ background: 'var(--bg-secondary, #1e293b)', color: 'var(--text-primary, #f8fafc)' }}>
                      {ed.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Section 2: AI 问答对话大模型引擎 (2026.12 新一代矩阵) */}
              <div style={{ background: 'var(--card-bg, rgba(255, 255, 255, 0.03))', padding: '16px', borderRadius: '14px', border: '1px solid var(--border-color, rgba(255, 255, 255, 0.08))' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px', flexWrap: 'wrap', gap: '6px' }}>
                  <label style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--accent-color, #0284c7)' }}>
                    🚀 AI 问答与多模态大模型引擎（2026 新一代矩阵）
                  </label>
                  <span style={{ fontSize: '0.72rem', background: 'rgba(2, 132, 199, 0.14)', color: 'var(--accent-color, #0284c7)', padding: '2px 8px', borderRadius: '6px', fontWeight: 600 }}>
                    三级智能路由 · 自主切换
                  </span>
                </div>
                <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary, #64748b)', margin: '0 0 12px' }}>
                  已全面升级至 2026 最新代际旗舰模型，支持原生多模态识图、1–12 年级分册防超纲校验与深度推理：
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {[
                    {
                      id: 'gemini-3.8-flash',
                      title: '🧠 Google Gemini 3.8 Flash（云端默认主力 · 全科多模态图文）',
                      badge: '2026官方主力',
                      accent: '#9333ea',
                      bgActive: 'rgba(147, 51, 234, 0.12)',
                      desc: 'Google 2026 新一代主力多模态引擎，原生支持几何图形精准识读、初高中数理深度思考校验与 1–12 年级全版本教材融合检索。'
                    },
                    {
                      id: 'gemini-4-hydrogen',
                      title: '👑 Google Gemini 4 Hydrogen（学霸四档深度推理旗舰）',
                      badge: (membershipStatus?.is_vip || Boolean(geminiKey.trim()) || Boolean(localApiToken.trim())) ? 'VIP 已解锁' : 'VIP / 自带Key尊享',
                      accent: '#d97706',
                      bgActive: 'rgba(245, 158, 11, 0.14)',
                      desc: 'Gemini 4 代际高阶推理引擎，专为中考压轴、新高考导数圆锥曲线与物理电磁综合大题打造（未开通 VIP 且未配个人 Key 时云端自动以 Gemini 3.8 Flash 护航）。'
                    },
                    {
                      id: 'deepseek-flash',
                      title: '🚀 DeepSeek V4.1-Flash（原生多模态看图 · 1M 超长上下文）',
                      badge: '国产多模态爆款',
                      accent: '#0284c7',
                      bgActive: 'rgba(2, 132, 199, 0.12)',
                      desc: 'DeepSeek V4.1-Flash-1017 重大升级！首次点亮原生拍照看图解题能力 + 百万字教材上下文，国内毫秒首字响应。'
                    },
                    {
                      id: 'deepseek-v4-pro',
                      title: '💎 DeepSeek V4-Pro（竞赛级思维链 · 纯文本深度推演）',
                      badge: '深度推理旗舰',
                      accent: '#4f46e5',
                      bgActive: 'rgba(79, 70, 229, 0.12)',
                      desc: 'DeepSeek V4 专业推理模型，适合高难度代数证明与竞赛级逻辑拆解（若拍题将自动无缝调用视觉多模态模型）。'
                    },
                    {
                      id: 'Qwen/Qwen3-VL-235B-A22B-Instruct',
                      title: '🎯 通义千问 Qwen3-VL-235B（硅基视觉旗舰 · 拍题顶级推荐）',
                      badge: '235B MoE旗舰',
                      accent: '#059669',
                      bgActive: 'rgba(16, 185, 129, 0.12)',
                      desc: '通义第三代 235B 视觉多模态旗舰（硅基流动直连），复杂平面几何图形、手写草稿步骤与试卷整页批改识别率极高。'
                    },
                    {
                      id: 'Qwen/Qwen3-VL-30B-A3B-Instruct',
                      title: '⚡ 通义千问 Qwen3-VL-30B（硅基视觉轻量 · 极速出字）',
                      badge: '毫秒响应',
                      accent: '#0891b2',
                      bgActive: 'rgba(6, 182, 212, 0.12)',
                      desc: '新一代 MoE 激活 3B 极速多模态模型，兼顾高准确率 OCR 与闪电级响应速度，适合日常作业快速辅导。'
                    },
                    {
                      id: 'qwen3-vl-plus',
                      title: '🏢 阿里百炼 Qwen3-VL-Plus（官方原厂通道 · 深度适配教材）',
                      badge: '百炼原厂',
                      accent: '#ea580c',
                      bgActive: 'rgba(234, 88, 12, 0.12)',
                      desc: '阿里云百炼官方 Qwen3 视觉大模型，针对国内中小学新课标教材与中高考真题语境深度调优。'
                    },
                    {
                      id: 'glm-4.6v-flash',
                      title: '🌸 智谱 GLM-4.6V-Flash（永久免费极速 · 中文原生多模态）',
                      badge: '官方免费',
                      accent: '#db2777',
                      bgActive: 'rgba(236, 72, 153, 0.12)',
                      desc: '智谱 BigModel 面向开发者开放的新一代免费视觉模型（较旧版 4V 大幅升级），另支持填写密钥调用 GLM-5.3-Flash。'
                    }
                  ].map((opt) => {
                    const isSelected = chatModel === opt.id || (opt.id === 'gemini-3.8-flash' && (chatModel === 'gemini-3-flash-preview' || chatModel === 'gemini-3.5-flash-lite'));
                    return (
                      <div
                        key={opt.id}
                        onClick={() => setChatModel(opt.id)}
                        style={{
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: '12px',
                          padding: '12px 14px',
                          borderRadius: '12px',
                          border: isSelected ? `1.5px solid ${opt.accent}` : '1px solid var(--border-color, rgba(255, 255, 255, 0.1))',
                          background: isSelected ? opt.bgActive : 'var(--bg-tertiary, rgba(255, 255, 255, 0.02))',
                          cursor: 'pointer',
                          transition: 'all 0.2s ease'
                        }}
                      >
                        <input
                          type="radio"
                          name="chatModelOption"
                          checked={isSelected}
                          onChange={() => setChatModel(opt.id)}
                          style={{ marginTop: '4px', accentColor: opt.accent }}
                        />
                        <div style={{ flex: 1 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px', flexWrap: 'wrap' }}>
                            <strong style={{ fontSize: '0.94rem', color: isSelected ? opt.accent : 'var(--text-primary, #f8fafc)' }}>
                              {opt.title}
                            </strong>
                            <span style={{ fontSize: '0.7rem', background: opt.accent, color: '#ffffff', padding: '1px 7px', borderRadius: '4px', fontWeight: 600 }}>
                              {opt.badge}
                            </span>
                          </div>
                          <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-secondary, #64748b)', lineHeight: 1.45 }}>
                            {opt.desc}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Section 3: AI 名师形象 */}
              <div style={{ background: 'rgba(255, 255, 255, 0.03)', padding: '16px', borderRadius: '14px', border: '1px solid rgba(255, 255, 255, 0.06)' }}>
                <label style={{ display: 'block', fontWeight: 600, fontSize: '0.95rem', marginBottom: '10px', color: '#a78bfa' }}>
                  🦉 专属伴学名师形象
                </label>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {PERSONAS.map(p => {
                    const isSelected = (tutorPersona || 'owl') === p.id;
                    return (
                      <div
                        key={p.id}
                        onClick={() => setTutorPersona(p.id)}
                        style={{
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: '12px',
                          padding: '12px 14px',
                          borderRadius: '12px',
                          border: isSelected ? '1.5px solid #a78bfa' : '1px solid rgba(255, 255, 255, 0.08)',
                          background: isSelected ? 'rgba(167, 139, 250, 0.12)' : 'rgba(255, 255, 255, 0.02)',
                          cursor: 'pointer',
                          transition: 'all 0.2s ease'
                        }}
                      >
                        <input
                          type="radio"
                          name="tutorPersona"
                          checked={isSelected}
                          onChange={() => setTutorPersona(p.id)}
                          style={{ marginTop: '4px', accentColor: '#a78bfa' }}
                        />
                        <div style={{ flex: 1 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                            <strong className="settings-persona-title" style={{ fontSize: '0.95rem', color: isSelected ? 'var(--accent-color, #7c3aed)' : 'var(--text-primary)' }}>{p.name}</strong>
                            <span style={{ fontSize: '0.72rem', background: 'var(--bg-tertiary, rgba(255, 255, 255, 0.08))', padding: '1px 6px', borderRadius: '6px', color: 'var(--text-secondary, #64748b)' }}>
                              {p.tag}
                            </span>
                          </div>
                          <p style={{ margin: 0, fontSize: '0.8rem', color: '#94a3b8', lineHeight: 1.4 }}>
                            {p.desc}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Section 4: 语音朗读与引擎 */}
              <div style={{ background: 'rgba(255, 255, 255, 0.03)', padding: '16px', borderRadius: '14px', border: '1px solid rgba(255, 255, 255, 0.06)' }}>
                <label style={{ display: 'block', fontWeight: 600, fontSize: '0.95rem', marginBottom: '12px', color: '#34d399' }}>
                  🔊 语音朗读偏好
                </label>
                
                {/* 自动语音朗读 */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>回答完成后自动语音朗读</div>
                    <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>名师解答生成完毕后，自动出声朗读解题思路</div>
                  </div>
                  <label className="switch" style={{ position: 'relative', display: 'inline-block', width: '44px', height: '24px' }}>
                    <input
                      type="checkbox"
                      checked={!!autoRead}
                      onChange={onAutoReadToggle}
                      style={{ opacity: 0, width: 0, height: 0 }}
                    />
                    <span
                      className="settings-toggle-track"
                      style={{
                        position: 'absolute', cursor: 'pointer', top: 0, left: 0, right: 0, bottom: 0,
                        background: autoRead ? '#10b981' : 'rgba(100, 116, 139, 0.42)',
                        border: '1px solid rgba(100, 116, 139, 0.35)',
                        borderRadius: '24px', transition: '.3s'
                      }}
                    >
                      <span
                        style={{
                          position: 'absolute', content: '""', height: '18px', width: '18px', left: autoRead ? '22px' : '3px',
                          bottom: '3px', background: 'white', borderRadius: '50%', transition: '.3s'
                        }}
                      />
                    </span>
                  </label>
                </div>

                {/* 朗读引擎选择 */}
                <div style={{ borderTop: '1px solid rgba(255, 255, 255, 0.06)', paddingTop: '12px' }}>
                  <div style={{ fontSize: '0.88rem', fontWeight: 600, marginBottom: '8px' }}>发音音色引擎</div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                    <button
                      type="button"
                      onClick={() => setTtsEngine('local')}
                      style={{
                        padding: '8px 12px',
                        borderRadius: '8px',
                        border: ttsEngine === 'local' ? '1.5px solid #10b981' : '1px solid rgba(255, 255, 255, 0.1)',
                        background: ttsEngine === 'local' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(255, 255, 255, 0.02)',
                        color: ttsEngine === 'local' ? '#34d399' : '#94a3b8',
                        cursor: 'pointer',
                        fontSize: '0.85rem',
                        fontWeight: ttsEngine === 'local' ? 600 : 400
                      }}
                    >
                      ⚡ 本地原声 (0秒即读)
                    </button>
                    <button
                      type="button"
                      onClick={() => setTtsEngine('cloud')}
                      style={{
                        padding: '8px 12px',
                        borderRadius: '8px',
                        border: ttsEngine === 'cloud' ? '1.5px solid #10b981' : '1px solid rgba(255, 255, 255, 0.1)',
                        background: ttsEngine === 'cloud' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(255, 255, 255, 0.02)',
                        color: ttsEngine === 'cloud' ? '#34d399' : '#94a3b8',
                        cursor: 'pointer',
                        fontSize: '0.85rem',
                        fontWeight: ttsEngine === 'cloud' ? 600 : 400
                      }}
                    >
                      🎙️ 云端高清名师原声
                    </button>
                  </div>
                </div>
              </div>

              {/* Section 5: 默认教学模式 */}
              <div style={{ background: 'rgba(255, 255, 255, 0.03)', padding: '16px', borderRadius: '14px', border: '1px solid rgba(255, 255, 255, 0.06)' }}>
                <label style={{ display: 'block', fontWeight: 600, fontSize: '0.95rem', marginBottom: '8px', color: '#fbbf24' }}>
                  💡 教学启发模式偏好
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
                  {[
                    { key: 'guided', label: '🤔 启发式', desc: '给思路不透题' },
                    { key: 'strict', label: '🦉 提问式', desc: '纯苏氏发问' },
                    { key: 'direct', label: '💡 直接解析', desc: '全步骤透析' },
                  ].map(m => {
                    const isSelected = (socraticLevel || 'guided') === m.key;
                    return (
                      <button
                        key={m.key}
                        type="button"
                        onClick={() => onSocraticToggle && onSocraticToggle(m.key)}
                        style={{
                          padding: '10px 8px',
                          borderRadius: '10px',
                          border: isSelected ? '1.5px solid #fbbf24' : '1px solid rgba(255, 255, 255, 0.08)',
                          background: isSelected ? 'rgba(251, 191, 36, 0.15)' : 'rgba(255, 255, 255, 0.02)',
                          color: isSelected ? '#fbbf24' : '#94a3b8',
                          cursor: 'pointer',
                          textAlign: 'center'
                        }}
                      >
                        <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{m.label}</div>
                        <div style={{ fontSize: '0.72rem', opacity: 0.8, marginTop: '2px' }}>{m.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Section 6: 界面语言与护眼模式 */}
              <div style={{ background: 'rgba(255, 255, 255, 0.03)', padding: '16px', borderRadius: '14px', border: '1px solid rgba(255, 255, 255, 0.06)' }}>
                <label style={{ display: 'block', fontWeight: 600, fontSize: '0.95rem', marginBottom: '12px', color: '#38bdf8' }}>
                  🌐 语言与视力健康
                </label>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>纸质墨水屏护眼模式</div>
                    <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>无频闪高对比度黑白纸质排版，保护中小学生视力</div>
                  </div>
                  <button
                    type="button"
                    onClick={toggleEinkMode}
                    style={{
                      padding: '6px 14px',
                      borderRadius: '12px',
                      border: isEinkMode ? '1.5px solid #38bdf8' : '1px solid rgba(255, 255, 255, 0.15)',
                      background: isEinkMode ? 'rgba(56, 189, 248, 0.15)' : 'rgba(255, 255, 255, 0.05)',
                      color: isEinkMode ? '#38bdf8' : '#cbd5e1',
                      cursor: 'pointer',
                      fontWeight: 600,
                      fontSize: '0.85rem'
                    }}
                  >
                    {isEinkMode ? '✅ 墨水屏生效中' : '点击开启护眼'}
                  </button>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid rgba(255, 255, 255, 0.06)', paddingTop: '10px' }}>
                  <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>界面语言</div>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button
                      type="button"
                      onClick={() => setLanguage('zh-CN')}
                      style={{
                        padding: '4px 10px',
                        borderRadius: '8px',
                        border: language === 'zh-CN' ? '1px solid #38bdf8' : '1px solid rgba(255,255,255,0.1)',
                        background: language === 'zh-CN' ? 'rgba(56, 189, 248, 0.15)' : 'transparent',
                        color: language === 'zh-CN' ? '#38bdf8' : '#94a3b8',
                        cursor: 'pointer',
                        fontSize: '0.82rem'
                      }}
                    >
                      中文
                    </button>
                    <button
                      type="button"
                      onClick={() => setLanguage('en')}
                      style={{
                        padding: '4px 10px',
                        borderRadius: '8px',
                        border: language === 'en' ? '1px solid #38bdf8' : '1px solid rgba(255,255,255,0.1)',
                        background: language === 'en' ? 'rgba(56, 189, 248, 0.15)' : 'transparent',
                        color: language === 'en' ? '#38bdf8' : '#94a3b8',
                        cursor: 'pointer',
                        fontSize: '0.82rem'
                      }}
                    >
                      English
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* ============================================================== */}
          {/* TAB 2: AI模型与系统密钥 */}
          {/* ============================================================== */}
          {activeTab === 'ai_keys' && (
            <>
              {/* Informative Banner */}
              <div
                style={{
                  background: 'rgba(168, 85, 247, 0.08)',
                  border: '1px solid rgba(168, 85, 247, 0.25)',
                  padding: '14px 16px',
                  borderRadius: '14px',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '12px'
                }}
              >
                <span style={{ fontSize: '1.4rem', marginTop: '-2px' }}>🔑</span>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-primary, #e2e8f0)', lineHeight: 1.5 }}>
                  <strong style={{ color: '#c084fc' }}>大模型密钥与系统通信令牌配置中心</strong>
                  <div style={{ color: '#94a3b8', marginTop: '2px' }}>
                    在此配置的模型密钥仅保存在您当前设备的浏览器本地，在智能问答、拍照解题和试卷分析中立即生效。若当前服务端已配置托管密钥，留空即可直接体验；若提示未检测到 API Key，请在此填入您的 Gemini 或 DeepSeek 个人密钥。
                  </div>
                </div>
              </div>

              {/* Active Engine Indicator & Quick Switcher */}
              <div
                style={{
                  background: 'rgba(56, 189, 248, 0.08)',
                  border: '1px solid rgba(56, 189, 248, 0.25)',
                  padding: '12px 16px',
                  borderRadius: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px'
                }}
              >
                <div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #94a3b8)' }}>当前主界面问答调用引擎：</div>
                  <div style={{ fontSize: '0.92rem', fontWeight: 700, color: '#38bdf8', marginTop: '2px' }}>
                    {chatModel.startsWith('gemini-4')
                      ? '👑 Google Gemini 4 Hydrogen (VIP学霸旗舰)'
                      : chatModel.includes('gemini')
                        ? '🔮 Google Gemini 3.8 Flash'
                        : chatModel === 'deepseek-flash'
                          ? '🚀 DeepSeek V4.1-Flash (原生多模态)'
                          : chatModel.includes('deepseek')
                            ? '💎 DeepSeek V4-Pro 深度推理'
                            : chatModel.toLowerCase().includes('qwen')
                              ? '🎯 通义千问 Qwen3-VL 多模态'
                              : chatModel.toLowerCase().includes('glm')
                                ? '🌸 智谱 GLM-4.6V / GLM-5'
                                : chatModel}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={() => {
                      setChatModel('gemini-3.8-flash');
                      safeLocalStorageSet('ai_tutor_chat_model', 'gemini-3.8-flash');
                    }}
                    style={{
                      padding: '6px 12px',
                      borderRadius: '8px',
                      border: chatModel.includes('gemini') ? '1.5px solid #8b5cf6' : '1px solid var(--border-color, rgba(255,255,255,0.15))',
                      background: chatModel.includes('gemini') ? 'linear-gradient(135deg, #7c3aed, #6366f1)' : 'var(--bg-tertiary, rgba(255,255,255,0.05))',
                      color: chatModel.includes('gemini') ? '#ffffff' : 'var(--text-secondary, #94a3b8)',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      cursor: 'pointer'
                    }}
                  >
                    切为 Gemini 3.8
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setChatModel('deepseek-flash');
                      safeLocalStorageSet('ai_tutor_chat_model', 'deepseek-flash');
                    }}
                    style={{
                      padding: '6px 12px',
                      borderRadius: '8px',
                      border: chatModel.includes('deepseek') ? '1.5px solid #0284c7' : '1px solid var(--border-color, rgba(255,255,255,0.15))',
                      background: chatModel.includes('deepseek') ? 'linear-gradient(135deg, #0284c7, #2563eb)' : 'var(--bg-tertiary, rgba(255,255,255,0.05))',
                      color: chatModel.includes('deepseek') ? '#ffffff' : 'var(--text-secondary, #94a3b8)',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      cursor: 'pointer'
                    }}
                  >
                    切为 DeepSeek V4.1
                  </button>
                </div>
              </div>

              {/* Card 0: 硅基流动 SiliconFlow API 密钥 (国产多模态首选) */}
              <div
                style={{
                  background: 'rgba(255, 255, 255, 0.03)',
                  padding: '16px',
                  borderRadius: '14px',
                  border: '1px solid rgba(16, 185, 129, 0.25)'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px', marginBottom: '6px' }}>
                  <label style={{ fontWeight: 600, fontSize: '0.95rem', color: '#34d399', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span>⚡ 硅基流动 (SiliconFlow) API 密钥【国内多模态推荐】</span>
                  </label>
                  <span style={{ fontSize: '0.72rem', background: 'rgba(16, 185, 129, 0.15)', color: '#34d399', padding: '2px 8px', borderRadius: '6px', fontWeight: 600 }}>
                    Qwen3-VL · 免翻墙直连
                  </span>
                </div>
                <p style={{ fontSize: '0.8rem', color: '#94a3b8', margin: '0 0 10px', lineHeight: 1.4 }}>
                  国内首推多模态引擎！支持通义千问 Qwen3-VL-235B / 30B 视觉大模型与 Qwen3.5，极速识别数学公式、几何图形与草稿纸动笔支架。
                </p>

                <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                  <input
                    type={showSiliconflowKey ? 'text' : 'password'}
                    value={siliconflowKey}
                    onChange={(e) => setSiliconflowKey(e.target.value)}
                    placeholder="输入硅基流动 API Key (如 sk-...)"
                    style={{
                      flex: '1 1 180px',
                      minWidth: '180px',
                      padding: '10px 12px',
                      borderRadius: '10px',
                      background: 'rgba(0, 0, 0, 0.35)',
                      border: '1px solid rgba(255, 255, 255, 0.15)',
                      color: 'var(--text-primary, #f8fafc)',
                      fontSize: '0.85rem',
                      fontFamily: 'monospace',
                      outline: 'none',
                      boxSizing: 'border-box'
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowSiliconflowKey(!showSiliconflowKey)}
                    style={{
                      padding: '8px 12px',
                      borderRadius: '8px',
                      border: '1px solid var(--border-color, rgba(255, 255, 255, 0.15))',
                      background: 'var(--bg-tertiary, rgba(255, 255, 255, 0.06))',
                      color: 'var(--text-primary, #cbd5e1)',
                      fontSize: '0.8rem',
                      cursor: 'pointer',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    {showSiliconflowKey ? '隐藏' : '显示'}
                  </button>
                  <button
                    type="button"
                    onClick={handleTestSiliconFlow}
                    disabled={siliconflowTestStatus?.testing}
                    style={{
                      padding: '8px 14px',
                      borderRadius: '8px',
                      border: 'none',
                      background: 'linear-gradient(135deg, #10b981, #059669)',
                      color: '#ffffff',
                      fontSize: '0.82rem',
                      fontWeight: 600,
                      cursor: siliconflowTestStatus?.testing ? 'wait' : 'pointer',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    {siliconflowTestStatus?.testing ? '测速中...' : '⚡ 诊断 SiliconFlow'}
                  </button>
                </div>

                {siliconflowTestStatus?.message && (
                  <div
                    style={{
                      marginTop: '10px',
                      padding: '8px 12px',
                      borderRadius: '8px',
                      fontSize: '0.82rem',
                      fontWeight: 600,
                      background: siliconflowTestStatus.success ? 'rgba(34, 197, 94, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                      color: siliconflowTestStatus.success ? '#4ade80' : '#f87171',
                      border: siliconflowTestStatus.success ? '1px solid rgba(34, 197, 94, 0.3)' : '1px solid rgba(239, 68, 68, 0.3)'
                    }}
                  >
                    {siliconflowTestStatus.message}
                  </div>
                )}
              </div>

              {/* Card 0.1: 阿里百炼 DashScope API 密钥 */}
              <div
                style={{
                  background: 'rgba(255, 255, 255, 0.03)',
                  padding: '16px',
                  borderRadius: '14px',
                  border: '1px solid rgba(245, 158, 11, 0.25)'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px', marginBottom: '6px' }}>
                  <label style={{ fontWeight: 600, fontSize: '0.95rem', color: '#fbbf24', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span>🏢 阿里百炼 (DashScope) API 密钥</span>
                  </label>
                  <span style={{ fontSize: '0.72rem', background: 'rgba(245, 158, 11, 0.15)', color: '#fbbf24', padding: '2px 8px', borderRadius: '6px', fontWeight: 600 }}>
                    通义千问官方 · 教材深度融合
                  </span>
                </div>
                <p style={{ fontSize: '0.8rem', color: '#94a3b8', margin: '0 0 10px', lineHeight: 1.4 }}>
                  用于直连阿里巴巴官方通义千问 Qwen3-VL-Plus 与 Qwen3.5-Plus 旗舰大模型。
                </p>

                <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                  <input
                    type={showDashscopeKey ? 'text' : 'password'}
                    value={dashscopeKey}
                    onChange={(e) => setDashscopeKey(e.target.value)}
                    placeholder="输入阿里百炼 API Key (如 sk-...)"
                    style={{
                      flex: '1 1 180px',
                      minWidth: '180px',
                      padding: '10px 12px',
                      borderRadius: '10px',
                      background: 'rgba(0, 0, 0, 0.35)',
                      border: '1px solid rgba(255, 255, 255, 0.15)',
                      color: 'var(--text-primary, #f8fafc)',
                      fontSize: '0.85rem',
                      fontFamily: 'monospace',
                      outline: 'none',
                      boxSizing: 'border-box'
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowDashscopeKey(!showDashscopeKey)}
                    style={{
                      padding: '8px 12px',
                      borderRadius: '8px',
                      border: '1px solid var(--border-color, rgba(255, 255, 255, 0.15))',
                      background: 'var(--bg-tertiary, rgba(255, 255, 255, 0.06))',
                      color: 'var(--text-primary, #cbd5e1)',
                      fontSize: '0.8rem',
                      cursor: 'pointer',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    {showDashscopeKey ? '隐藏' : '显示'}
                  </button>
                  <button
                    type="button"
                    onClick={handleTestDashScope}
                    disabled={dashscopeTestStatus?.testing}
                    style={{
                      padding: '8px 14px',
                      borderRadius: '8px',
                      border: 'none',
                      background: 'linear-gradient(135deg, #f59e0b, #d97706)',
                      color: '#ffffff',
                      fontSize: '0.82rem',
                      fontWeight: 600,
                      cursor: dashscopeTestStatus?.testing ? 'wait' : 'pointer',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    {dashscopeTestStatus?.testing ? '测速中...' : '⚡ 诊断 DashScope'}
                  </button>
                </div>

                {dashscopeTestStatus?.message && (
                  <div
                    style={{
                      marginTop: '10px',
                      padding: '8px 12px',
                      borderRadius: '8px',
                      fontSize: '0.82rem',
                      fontWeight: 600,
                      background: dashscopeTestStatus.success ? 'rgba(34, 197, 94, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                      color: dashscopeTestStatus.success ? '#4ade80' : '#f87171',
                      border: dashscopeTestStatus.success ? '1px solid rgba(34, 197, 94, 0.3)' : '1px solid rgba(239, 68, 68, 0.3)'
                    }}
                  >
                    {dashscopeTestStatus.message}
                  </div>
                )}
              </div>

              {/* Card 0.2: 智谱 AI (BigModel) API 密钥 */}
              <div
                style={{
                  background: 'rgba(255, 255, 255, 0.03)',
                  padding: '16px',
                  borderRadius: '14px',
                  border: '1px solid rgba(236, 72, 153, 0.25)'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px', marginBottom: '6px' }}>
                  <label style={{ fontWeight: 600, fontSize: '0.95rem', color: '#f472b6', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span>🌸 智谱 AI (BigModel) API 密钥</span>
                  </label>
                  <span style={{ fontSize: '0.72rem', background: 'rgba(236, 72, 153, 0.15)', color: '#f472b6', padding: '2px 8px', borderRadius: '6px', fontWeight: 600 }}>
                    免费 GLM-4.6V · GLM-5.3
                  </span>
                </div>
                <p style={{ fontSize: '0.8rem', color: '#94a3b8', margin: '0 0 10px', lineHeight: 1.4 }}>
                  用于调用智谱新一代 GLM-4.6V-Flash 免费多模态视觉模型及 GLM-5.3-Flash 旗舰对话。
                </p>

                <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                  <input
                    type={showZhipuKey ? 'text' : 'password'}
                    value={zhipuKey}
                    onChange={(e) => setZhipuKey(e.target.value)}
                    placeholder="输入智谱 API Key"
                    style={{
                      flex: '1 1 180px',
                      minWidth: '180px',
                      padding: '10px 12px',
                      borderRadius: '10px',
                      background: 'rgba(0, 0, 0, 0.35)',
                      border: '1px solid rgba(255, 255, 255, 0.15)',
                      color: 'var(--text-primary, #f8fafc)',
                      fontSize: '0.85rem',
                      fontFamily: 'monospace',
                      outline: 'none',
                      boxSizing: 'border-box'
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowZhipuKey(!showZhipuKey)}
                    style={{
                      padding: '8px 12px',
                      borderRadius: '8px',
                      border: '1px solid var(--border-color, rgba(255, 255, 255, 0.15))',
                      background: 'var(--bg-tertiary, rgba(255, 255, 255, 0.06))',
                      color: 'var(--text-primary, #cbd5e1)',
                      fontSize: '0.8rem',
                      cursor: 'pointer',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    {showZhipuKey ? '隐藏' : '显示'}
                  </button>
                  <button
                    type="button"
                    onClick={handleTestZhipu}
                    disabled={zhipuTestStatus?.testing}
                    style={{
                      padding: '8px 14px',
                      borderRadius: '8px',
                      border: 'none',
                      background: 'linear-gradient(135deg, #ec4899, #db2777)',
                      color: '#ffffff',
                      fontSize: '0.82rem',
                      fontWeight: 600,
                      cursor: zhipuTestStatus?.testing ? 'wait' : 'pointer',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    {zhipuTestStatus?.testing ? '测速中...' : '⚡ 诊断 智谱'}
                  </button>
                </div>

                {zhipuTestStatus?.message && (
                  <div
                    style={{
                      marginTop: '10px',
                      padding: '8px 12px',
                      borderRadius: '8px',
                      fontSize: '0.82rem',
                      fontWeight: 600,
                      background: zhipuTestStatus.success ? 'rgba(34, 197, 94, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                      color: zhipuTestStatus.success ? '#4ade80' : '#f87171',
                      border: zhipuTestStatus.success ? '1px solid rgba(34, 197, 94, 0.3)' : '1px solid rgba(239, 68, 68, 0.3)'
                    }}
                  >
                    {zhipuTestStatus.message}
                  </div>
                )}
              </div>

              {/* Card 1: Google Gemini API 密钥 */}
              <div
                style={{
                  background: 'rgba(255, 255, 255, 0.03)',
                  padding: '16px',
                  borderRadius: '14px',
                  border: '1px solid rgba(255, 255, 255, 0.08)'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px', marginBottom: '6px' }}>
                  <label style={{ fontWeight: 600, fontSize: '0.95rem', color: '#c084fc', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span>🤖 Google Gemini API 密钥</span>
                  </label>
                  <span style={{ fontSize: '0.72rem', background: 'rgba(192, 132, 252, 0.15)', color: '#c084fc', padding: '2px 8px', borderRadius: '6px', fontWeight: 600 }}>
                    多模态解题 · 语音转录
                  </span>
                </div>
                <p style={{ fontSize: '0.8rem', color: '#94a3b8', margin: '0 0 10px', lineHeight: 1.4 }}>
                  用于课本试卷拍照识别、麦克风语音转录与全科苏格拉底名师辅导。留空将使用云端已配置的官方 Key。
                </p>

                <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                  <input
                    type={showGeminiKey ? 'text' : 'password'}
                    value={geminiKey}
                    onChange={(e) => setGeminiKey(e.target.value)}
                    placeholder="输入 Google Gemini API Key (如 AIzaSy...)"
                    style={{
                      flex: '1 1 180px',
                      minWidth: '180px',
                      padding: '10px 12px',
                      borderRadius: '10px',
                      background: 'rgba(0, 0, 0, 0.35)',
                      border: '1px solid rgba(255, 255, 255, 0.15)',
                      color: 'var(--text-primary, #f8fafc)',
                      fontSize: '0.85rem',
                      fontFamily: 'monospace',
                      outline: 'none',
                      boxSizing: 'border-box'
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowGeminiKey(!showGeminiKey)}
                    style={{
                      padding: '8px 12px',
                      borderRadius: '8px',
                      border: '1px solid var(--border-color, rgba(255, 255, 255, 0.15))',
                      background: 'var(--bg-tertiary, rgba(255, 255, 255, 0.06))',
                      color: 'var(--text-primary, #cbd5e1)',
                      fontSize: '0.8rem',
                      cursor: 'pointer',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    {showGeminiKey ? '隐藏' : '显示'}
                  </button>
                  <button
                    type="button"
                    onClick={handleTestGemini}
                    disabled={geminiTestStatus?.testing}
                    style={{
                      padding: '8px 14px',
                      borderRadius: '8px',
                      border: 'none',
                      background: 'linear-gradient(135deg, #a855f7, #7c3aed)',
                      color: '#ffffff',
                      fontSize: '0.82rem',
                      fontWeight: 600,
                      cursor: geminiTestStatus?.testing ? 'wait' : 'pointer',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    {geminiTestStatus?.testing ? '测速中...' : '⚡ 诊断 Gemini'}
                  </button>
                </div>

                {geminiTestStatus?.message && (
                  <div
                    style={{
                      marginTop: '10px',
                      padding: '8px 12px',
                      borderRadius: '8px',
                      fontSize: '0.82rem',
                      fontWeight: 600,
                      background: geminiTestStatus.success ? 'rgba(34, 197, 94, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                      color: geminiTestStatus.success ? '#4ade80' : '#f87171',
                      border: geminiTestStatus.success ? '1px solid rgba(34, 197, 94, 0.3)' : '1px solid rgba(239, 68, 68, 0.3)'
                    }}
                  >
                    {geminiTestStatus.message}
                  </div>
                )}
              </div>

              {/* Card 2: DeepSeek API 密钥与端点 */}
              <div
                style={{
                  background: 'rgba(255, 255, 255, 0.03)',
                  padding: '16px',
                  borderRadius: '14px',
                  border: '1px solid rgba(255, 255, 255, 0.08)'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px', marginBottom: '6px' }}>
                  <label style={{ fontWeight: 600, fontSize: '0.95rem', color: '#38bdf8', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span>🧠 DeepSeek API 密钥与服务端点</span>
                  </label>
                  <span style={{ fontSize: '0.72rem', background: 'rgba(56, 189, 248, 0.15)', color: '#38bdf8', padding: '2px 8px', borderRadius: '6px', fontWeight: 600 }}>
                    国内免翻墙 · 毫秒级推理
                  </span>
                </div>
                <p style={{ fontSize: '0.8rem', color: '#94a3b8', margin: '0 0 10px', lineHeight: 1.4 }}>
                  支持新一代 DeepSeek V4.1-Flash (deepseek-flash，原生多模态看图 + 1M上下文) 及 DeepSeek V4-Pro 深度数理推导。
                </p>

                <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap', marginBottom: '8px' }}>
                  <input
                    type={showDeepseekKey ? 'text' : 'password'}
                    value={deepseekKey}
                    onChange={(e) => setDeepseekKey(e.target.value)}
                    placeholder="输入 DeepSeek API Key (如 sk-...)"
                    style={{
                      flex: '1 1 180px',
                      minWidth: '180px',
                      padding: '10px 12px',
                      borderRadius: '10px',
                      background: 'rgba(0, 0, 0, 0.35)',
                      border: '1px solid rgba(255, 255, 255, 0.15)',
                      color: 'var(--text-primary, #f8fafc)',
                      fontSize: '0.85rem',
                      fontFamily: 'monospace',
                      outline: 'none',
                      boxSizing: 'border-box'
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowDeepseekKey(!showDeepseekKey)}
                    style={{
                      padding: '8px 12px',
                      borderRadius: '8px',
                      border: '1px solid var(--border-color, rgba(255, 255, 255, 0.15))',
                      background: 'var(--bg-tertiary, rgba(255, 255, 255, 0.06))',
                      color: 'var(--text-primary, #cbd5e1)',
                      fontSize: '0.8rem',
                      cursor: 'pointer',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    {showDeepseekKey ? '隐藏' : '显示'}
                  </button>
                  <button
                    type="button"
                    onClick={handleTestDeepSeek}
                    disabled={deepseekTestStatus?.testing}
                    style={{
                      padding: '8px 14px',
                      borderRadius: '8px',
                      border: 'none',
                      background: 'linear-gradient(135deg, #0284c7, #0369a1)',
                      color: '#ffffff',
                      fontSize: '0.82rem',
                      fontWeight: 600,
                      cursor: deepseekTestStatus?.testing ? 'wait' : 'pointer',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    {deepseekTestStatus?.testing ? '测速中...' : '⚡ 诊断 DeepSeek'}
                  </button>
                </div>

                <input
                  type="text"
                  value={deepseekUrl}
                  onChange={(e) => setDeepseekUrl(e.target.value)}
                  placeholder="DeepSeek API 接口地址 (默认: https://api.deepseek.com/v1)"
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    borderRadius: '8px',
                    background: 'rgba(0, 0, 0, 0.25)',
                    border: '1px solid rgba(255, 255, 255, 0.1)',
                    color: '#94a3b8',
                    fontSize: '0.82rem',
                    outline: 'none',
                    boxSizing: 'border-box'
                  }}
                />

                {deepseekTestStatus?.message && (
                  <div
                    style={{
                      marginTop: '10px',
                      padding: '8px 12px',
                      borderRadius: '8px',
                      fontSize: '0.82rem',
                      fontWeight: 600,
                      background: deepseekTestStatus.success ? 'rgba(34, 197, 94, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                      color: deepseekTestStatus.success ? '#4ade80' : '#f87171',
                      border: deepseekTestStatus.success ? '1px solid rgba(34, 197, 94, 0.3)' : '1px solid rgba(239, 68, 68, 0.3)'
                    }}
                  >
                    {deepseekTestStatus.message}
                  </div>
                )}
              </div>

              {/* Card 3: 系统访问令牌 (API Token) */}
              <div
                style={{
                  background: 'rgba(255, 255, 255, 0.03)',
                  padding: '16px',
                  borderRadius: '14px',
                  border: '1px solid rgba(255, 255, 255, 0.08)'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                  <label style={{ fontWeight: 600, fontSize: '0.95rem', color: '#10b981', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span>🔑 系统通信访问令牌 (API Token)</span>
                  </label>
                  <span style={{ fontSize: '0.72rem', background: 'rgba(16, 185, 129, 0.15)', color: '#34d399', padding: '2px 8px', borderRadius: '6px', fontWeight: 600 }}>
                    安全通信鉴权
                  </span>
                </div>
                <p style={{ fontSize: '0.8rem', color: '#94a3b8', margin: '0 0 10px', lineHeight: 1.4 }}>
                  保障学生端与后端 API 安全通信的身份凭据。留空或点击右侧按钮可填入出厂官方标准令牌。
                </p>

                <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                  <input
                    type={showApiToken ? 'text' : 'password'}
                    value={localApiToken}
                    onChange={(e) => setLocalApiToken(e.target.value)}
                    placeholder="API Token (如: ait_...)"
                    style={{
                      flex: '1 1 200px',
                      minWidth: '180px',
                      padding: '10px 12px',
                      borderRadius: '10px',
                      background: 'rgba(0, 0, 0, 0.35)',
                      border: '1px solid rgba(255, 255, 255, 0.15)',
                      color: 'var(--text-primary, #f8fafc)',
                      fontSize: '0.85rem',
                      fontFamily: 'monospace',
                      outline: 'none',
                      boxSizing: 'border-box'
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowApiToken(!showApiToken)}
                    style={{
                      padding: '8px 12px',
                      borderRadius: '8px',
                      border: '1px solid var(--border-color, rgba(255, 255, 255, 0.15))',
                      background: 'var(--bg-tertiary, rgba(255, 255, 255, 0.06))',
                      color: 'var(--text-primary, #cbd5e1)',
                      fontSize: '0.8rem',
                      cursor: 'pointer',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    {showApiToken ? '隐藏' : '显示'}
                  </button>
                  <button
                    type="button"
                    onClick={handleResetToken}
                    style={{
                      padding: '8px 14px',
                      borderRadius: '8px',
                      border: 'none',
                      background: 'rgba(16, 185, 129, 0.2)',
                      color: '#34d399',
                      fontSize: '0.82rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      whiteSpace: 'nowrap'
                    }}
                    title="清空自定义令牌并恢复免填直连（留空即自动启用内置安全学生会话）"
                  >
                    🔄 恢复免填直连
                  </button>
                </div>
              </div>

              {/* Card 4: 后端服务连接地址 (Backend URL) */}
              <div
                style={{
                  background: 'rgba(255, 255, 255, 0.03)',
                  padding: '16px',
                  borderRadius: '14px',
                  border: '1px solid rgba(255, 255, 255, 0.08)'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                  <label style={{ fontWeight: 600, fontSize: '0.95rem', color: '#fbbf24', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span>🌐 后端服务地址 (Backend URL)</span>
                  </label>
                  <span style={{ fontSize: '0.72rem', background: 'rgba(251, 191, 36, 0.15)', color: '#fbbf24', padding: '2px 8px', borderRadius: '6px', fontWeight: 600 }}>
                    服务器与云端
                  </span>
                </div>
                <p style={{ fontSize: '0.8rem', color: '#94a3b8', margin: '0 0 10px', lineHeight: 1.4 }}>
                  留空默认为当前同源相对路径；打包为原生移动端 App 或跨域局域网时，可填写谷歌云或内网 IP 地址。
                </p>

                <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                  <input
                    type="text"
                    value={localBackendUrl}
                    onChange={(e) => setLocalBackendUrl(e.target.value)}
                    placeholder="如: https://ai-tutor-79709693345.asia-east1.run.app (留空为同源)"
                    style={{
                      flex: '1 1 200px',
                      minWidth: '180px',
                      padding: '10px 12px',
                      borderRadius: '10px',
                      background: 'rgba(0, 0, 0, 0.35)',
                      border: '1px solid rgba(255, 255, 255, 0.15)',
                      color: 'var(--text-primary, #f8fafc)',
                      fontSize: '0.85rem',
                      fontFamily: 'monospace',
                      outline: 'none',
                      boxSizing: 'border-box'
                    }}
                  />
                  <button
                    type="button"
                    onClick={handleTestServer}
                    disabled={serverHealthStatus?.testing}
                    style={{
                      padding: '8px 14px',
                      borderRadius: '8px',
                      border: 'none',
                      background: 'linear-gradient(135deg, #d97706, #b45309)',
                      color: '#ffffff',
                      fontSize: '0.82rem',
                      fontWeight: 600,
                      cursor: serverHealthStatus?.testing ? 'wait' : 'pointer',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    {serverHealthStatus?.testing ? '检测中...' : '🔍 诊断连接与鉴权'}
                  </button>
                </div>

                {serverHealthStatus?.message && (
                  <div
                    style={{
                      marginTop: '10px',
                      padding: '8px 12px',
                      borderRadius: '8px',
                      fontSize: '0.82rem',
                      fontWeight: 600,
                      background: serverHealthStatus.success ? 'rgba(34, 197, 94, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                      color: serverHealthStatus.success ? '#4ade80' : '#f87171',
                      border: serverHealthStatus.success ? '1px solid rgba(34, 197, 94, 0.3)' : '1px solid rgba(239, 68, 68, 0.3)'
                    }}
                  >
                    {serverHealthStatus.message}
                  </div>
                )}
              </div>
            </>
          )}

        </div>

        {/* Footer */}
        <div
          className="settings-modal-footer"
          style={{
            padding: '12px 18px',
            borderTop: '1px solid var(--border-color, rgba(255, 255, 255, 0.1))',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: 'var(--bg-secondary, rgba(15, 23, 42, 0.95))',
            flexShrink: 0,
            gap: '10px',
            flexWrap: 'wrap'
          }}
        >
          <div className="settings-footer-links" style={{ fontSize: '0.75rem', color: 'var(--text-secondary, #94a3b8)', display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', flex: '1 1 280px', minWidth: 0 }}>
            <span
              onClick={() => setAdminRevealClicks(c => c + 1)}
              style={{ cursor: 'default', userSelect: 'none', whiteSpace: 'nowrap' }}
              title="曾练私教当前版本"
            >
              曾练私教 v{APP_VERSION}
            </span>
            <span style={{ opacity: 0.75, whiteSpace: 'nowrap' }}>· 1-12年级全科全版本</span>
            <button
              type="button"
              onClick={handleCheckAppVersion}
              disabled={versionCheckState?.checking}
              style={{ background: 'rgba(37,99,235,0.12)', border: '1px solid rgba(37,99,235,0.34)', color: '#2563eb', borderRadius: '8px', padding: '4px 10px', fontSize: '0.74rem', cursor: versionCheckState?.checking ? 'wait' : 'pointer', fontWeight: 600, whiteSpace: 'nowrap' }}
            >
              {versionCheckState?.checking
                ? '检查中...'
                : versionCheckState?.hasUpdate
                  ? `✨ 发现 v${versionCheckState.latestVersion}`
                  : versionCheckState?.latestVersion
                    ? `✅ 已最新 v${versionCheckState.latestVersion}`
                    : '🔄 检查更新'}
            </button>
            {versionCheckState?.hasUpdate && versionCheckState?.apkDownloadUrl && (
              <a
                href={versionCheckState.apkDownloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{ background: '#2563eb', color: '#ffffff', borderRadius: '8px', padding: '4px 10px', fontSize: '0.74rem', fontWeight: 700, textDecoration: 'none' }}
              >
                📥 下载新版 APK
              </a>
            )}
            {onOpenMembership && (
              <button
                type="button"
                onClick={() => { onClose && onClose(); onOpenMembership(); }}
                style={{ background: 'rgba(139,92,246,0.14)', border: '1px solid rgba(139,92,246,0.38)', color: 'var(--accent-color, #a78bfa)', borderRadius: '8px', padding: '4px 10px', fontSize: '0.75rem', cursor: 'pointer', fontWeight: 600 }}
              >
                💎 权益与激活码
              </button>
            )}
            {onOpenStats && (
              <button
                type="button"
                onClick={() => { onClose && onClose(); onOpenStats(); }}
                style={{ background: 'rgba(14,165,233,0.14)', border: '1px solid rgba(14,165,233,0.38)', color: '#0284c7', borderRadius: '8px', padding: '4px 10px', fontSize: '0.75rem', cursor: 'pointer', fontWeight: 600 }}
              >
                📊 学情统计
              </button>
            )}
            {onOpenWeeklyReport && (
              <button
                type="button"
                onClick={() => { onClose && onClose(); onOpenWeeklyReport(); }}
                style={{ background: 'rgba(16,185,129,0.14)', border: '1px solid rgba(16,185,129,0.38)', color: '#059669', borderRadius: '8px', padding: '4px 10px', fontSize: '0.75rem', cursor: 'pointer', fontWeight: 600 }}
              >
                📑 学习周报
              </button>
            )}
            {onOpenAdminConsole && showAdminEntry && (
              <button
                type="button"
                onClick={() => { onClose && onClose(); onOpenAdminConsole(); }}
                style={{ background: 'rgba(245,158,11,0.14)', border: '1px solid rgba(245,158,11,0.38)', color: '#d97706', borderRadius: '8px', padding: '4px 10px', fontSize: '0.75rem', cursor: 'pointer', fontWeight: 600 }}
              >
                🛡️ 管理员控制台
              </button>
            )}
          </div>
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center', marginLeft: 'auto', flexShrink: 0, whiteSpace: 'nowrap' }}>
            <button
              type="button"
              onClick={onClose}
              className="settings-cancel-btn"
              style={{
                padding: '9px 18px',
                borderRadius: '10px',
                border: '1px solid var(--border-color, rgba(255, 255, 255, 0.22))',
                background: 'var(--bg-tertiary, rgba(255, 255, 255, 0.08))',
                color: 'var(--text-primary, #e2e8f0)',
                fontWeight: 600,
                fontSize: '0.88rem',
                cursor: 'pointer',
                touchAction: 'manipulation',
                minHeight: '42px',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              取消
            </button>
            <button
              type="button"
              onClick={handleSave}
              style={{
                padding: '9px 24px',
                borderRadius: '10px',
                border: 'none',
                background: saveToast ? '#10b981' : 'linear-gradient(135deg, #3b82f6, #2563eb)',
                color: 'white',
                fontWeight: 600,
                fontSize: '0.9rem',
                cursor: 'pointer',
                transition: 'all 0.2s',
                boxShadow: saveToast ? '0 0 15px rgba(16, 185, 129, 0.5)' : '0 4px 12px rgba(59, 130, 246, 0.3)',
                touchAction: 'manipulation',
                minHeight: '42px',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px'
              }}
            >
              {saveToast ? '✅ 已保存生效' : '💾 保存并应用设置'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
