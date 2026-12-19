import { useState, useRef, useEffect, useCallback, useMemo, lazy, Suspense } from 'react';
import { AppProvider, useAppStore, getApiUrl, authFetch, formatGrade } from './store/useStore';
import { safeLocalStorageSet, safeSessionStorageSet } from './utils/safeStorage';
import Header from './components/Header';
import ChatMessage from './components/ChatMessage';
import InputBar from './components/InputBar';
import ErrorBoundary, { ModalBoundary } from './components/ErrorBoundary';
import ChapterStepper from './components/ChapterStepper';
import WelcomeDashboard from './components/WelcomeDashboard';
import PrivacyConsentModal, { CURRENT_PRIVACY_VERSION } from './components/PrivacyConsentModal';
import OnboardingGuide from './components/OnboardingGuide';

// 发版防白屏安全懒加载：遇到新版部署导致旧 Chunk 404 时采用 60s TTL 防死循环刷新，并在应用恢复后清除标记
function lazyWithRetry(importer) {
  return lazy(() =>
    importer().catch((err) => {
      const msg = String(err?.message || err || '');
      const isChunkError = /Failed to fetch dynamically imported module|Importing a module script failed|Loading chunk/i.test(msg);
      if (isChunkError && typeof window !== 'undefined' && typeof sessionStorage !== 'undefined') {
        const reloadedKey = 'ai_tutor_chunk_reload_once';
        const lastReloadTs = parseInt(sessionStorage.getItem(reloadedKey) || '0', 10) || 0;
        if (!lastReloadTs || (Date.now() - lastReloadTs) > 60000) {
          safeSessionStorageSet(reloadedKey, String(Date.now()));
          window.location.reload();
          return new Promise(() => {});
        }
      }
      throw err;
    })
  );
}

// 按需懒加载 25+ 重型功能模态框，大幅压降首屏 JS 主包体积并消除 45ms 流式渲染冗余重绘
const LearningMap = lazyWithRetry(() => import('./components/LearningMap'));
const ParentalGate = lazyWithRetry(() => import('./components/ParentalGate'));
const StatsDashboard = lazyWithRetry(() => import('./components/StatsDashboard'));
const MistakeNotebook = lazyWithRetry(() => import('./components/MistakeNotebook'));
const AddProfileModal = lazyWithRetry(() => import('./components/AddProfileModal'));
const SettingsModal = lazyWithRetry(() => import('./components/SettingsModal'));
const WeeklyReportModal = lazyWithRetry(() => import('./components/WeeklyReportModal'));
const KnowledgeTest = lazyWithRetry(() => import('./components/KnowledgeTest'));
const ScratchpadModal = lazyWithRetry(() => import('./components/ScratchpadModal'));
const VoiceDialogueOverlay = lazyWithRetry(() => import('./components/VoiceDialogueOverlay'));
const A4PrintModal = lazyWithRetry(() => import('./components/A4PrintModal'));
const CampaignRoadmapModal = lazyWithRetry(() => import('./components/CampaignRoadmapModal'));
const ParentMemoModal = lazyWithRetry(() => import('./components/ParentMemoModal'));
const HomeworkBatchModal = lazyWithRetry(() => import('./components/HomeworkBatchModal'));
const GamificationBadgeModal = lazyWithRetry(() => import('./components/GamificationBadgeModal'));
const ParentRemoteDashboard = lazyWithRetry(() => import('./components/ParentRemoteDashboard'));
const PrimaryVisualManipulatives = lazyWithRetry(() => import('./components/PrimaryVisualManipulatives'));
const DynamicGeometrySandbox = lazyWithRetry(() => import('./components/DynamicGeometrySandbox'));
const AdminConsoleModal = lazyWithRetry(() => import('./components/AdminConsoleModal'));
const SmartPhotoCropperModal = lazyWithRetry(() => import('./components/SmartPhotoCropperModal'));
const FormulaHandbookModal = lazyWithRetry(() => import('./components/FormulaHandbookModal'));
const DailyMentalMathModal = lazyWithRetry(() => import('./components/DailyMentalMathModal'));
const StepByStepMathScratchpad = lazyWithRetry(() => import('./components/StepByStepMathScratchpad'));
const PhysicsSimulatorsModal = lazyWithRetry(() => import('./components/PhysicsSimulatorsModal'));
const EssayUpgraderModal = lazyWithRetry(() => import('./components/EssayUpgraderModal'));
const ChemistryLabModal = lazyWithRetry(() => import('./components/ChemistryLabModal'));
const EnglishRolePlayModal = lazyWithRetry(() => import('./components/EnglishRolePlayModal'));
const DailyAchievementCardModal = lazyWithRetry(() => import('./components/DailyAchievementCardModal'));
const EyeCareTimerModal = lazyWithRetry(() => import('./components/EyeCareTimerModal'));
const PrerequisiteTraceModal = lazyWithRetry(() => import('./components/PrerequisiteTraceModal'));
const StreakModal = lazyWithRetry(() => import('./components/StreakModal'));
const MembershipModal = lazyWithRetry(() => import('./components/MembershipModal'));
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SpeechRecognition as NativeSpeechRecognition } from '@capacitor-community/speech-recognition';
import { compressImage, compressImageDataUrlForArchive } from './utils/image';
import { compressAudio } from './utils/audio';
import { playTTS, stopTTS, interruptSpeech, subscribeSpeakingState, extractQuestionFocus } from './utils/tts';
import useModalBehavior, { closeTopModal } from './hooks/useModalBehavior';
import { useOfflineStatus, OFFLINE_FALLBACK_RESPONSE, OFFLINE_FALLBACK_RESPONSE_EN } from './utils/offline';
import { generateOfflineSocraticResponse } from './utils/offlineSocraticEngine';
import { triggerHaptic } from './utils/sensoryFeedback';
import { startEyeCare, subscribeEyeCareRestDue } from './utils/eyeCareTimerStore';
import { BRAND_NAME, APP_VERSION, compareSemver, getApkDownloadUrl } from './config/brand';

const genMsgId = () => `${Date.now()}_${Math.random().toString(36).substring(2, 9).padEnd(7, '0')}`;
let hasInitializedTTS = false;

// ── Main App ──
function AppInner() {
  const store = useAppStore();
  const {
    backendUrl, setBackendUrl, apiToken, setApiToken, sessionReady,
    profiles, currentProfileId, currentProfile,
    selectedSubject, setSelectedSubject, socraticLevel, setSocraticLevel,
    autoRead, setAutoRead, isLightMode, setIsLightMode,
    isEinkMode, toggleEinkMode,
    handleGradeChange, handleEditionChange, handleAddProfile, handleDeleteProfile, handleRenameProfile,
    setCurrentProfileId, handleProfileChange, getApiUrl: storeGetApiUrl,
    language, t, chatModel, tutorPersona, setTutorPersona,
    isFeynmanMode, toggleFeynmanMode
  } = store;

  const isOffline = useOfflineStatus();

  // Chat state
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [previewImage, setPreviewImage] = useState(null);
  const [imageFile, setImageFile] = useState(null);

  // UI state
  const [showMistakes, setShowMistakes] = useState(false);
  const [showStats, setShowStats] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [showAddProfile, setShowAddProfile] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [viewDashboard, setViewDashboard] = useState(false);
  const [quotaRefreshKey, setQuotaRefreshKey] = useState(0);
  const prevProfileSwitchRef = useRef(currentProfileId);
  useModalBehavior(showClearConfirm, () => setShowClearConfirm(false), { label: '清空对话历史确认' });
  const isSubmittingRef = useRef(false);
  const streamAbortRef = useRef(null);
  const inputDraftRef = useRef('');
  const recordingTokenRef = useRef(0);
  const activeAudioStreamRef = useRef(null);
  const chatContainerRef = useRef(null);
  const activeContextRef = useRef({ pid: '', grade: '7_up', subject: '数学' });
  const [showReportModal, setShowReportModal] = useState(false);
  const [showKnowledgeTest, setShowKnowledgeTest] = useState(false);
  const [showScratchpad, setShowScratchpad] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [reportData, setReportData] = useState('');
  const [reportError, setReportError] = useState('');
  const [reportLoading, setReportLoading] = useState(false);
  const [activeChapterData, setActiveChapterData] = useState(null);
  const [showOnboarding, setShowOnboarding] = useState(() =>
    localStorage.getItem('ai_tutor_onboarding_completed') !== 'true'
  );

  // Proactive Voice Dialogue States
  const [voiceDialogueOpen, setVoiceDialogueOpen] = useState(false);
  const [voiceDialogueMode, setVoiceDialogueMode] = useState('speaking'); // 'speaking' | 'listening' | 'processing'
  const [currentFocusQuestion, setCurrentFocusQuestion] = useState('');
  const [liveSpokenText, setLiveSpokenText] = useState('');

  // Macro Evolution States (Roadmap, A4 Exam, Parent Memo, Homework Batch Grade, Gamification Badges)
  const [showRoadmap, setShowRoadmap] = useState(false);
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [showParentMemo, setShowParentMemo] = useState(false);
  const [showBatchGrade, setShowBatchGrade] = useState(false);
  const [showGamification, setShowGamification] = useState(false);
  const [showStreakModal, setShowStreakModal] = useState(false);
  const [showManipulatives, setShowManipulatives] = useState(false);
  const [showGeometrySandbox, setShowGeometrySandbox] = useState(false);
  const [showAdminConsole, setShowAdminConsole] = useState(false);
  const [showCropper, setShowCropper] = useState(false);
  const [photoToCrop, setPhotoToCrop] = useState(null);
  const [showFormulaModal, setShowFormulaModal] = useState(false);
  const [showMentalMathModal, setShowMentalMathModal] = useState(false);
  const [showStepScratchpad, setShowStepScratchpad] = useState(false);
  const [stepScratchpadEq, setStepScratchpadEq] = useState('2x + 4 = 10');
  const [showPhysicsSimulator, setShowPhysicsSimulator] = useState(false);
  const [showEssayModal, setShowEssayModal] = useState(false);
  const [showChemistryModal, setShowChemistryModal] = useState(false);
  const [showEnglishRolePlay, setShowEnglishRolePlay] = useState(false);
  const [showDailyCard, setShowDailyCard] = useState(false);
  const [showEyeCare, setShowEyeCare] = useState(false);
  const [showMembership, setShowMembership] = useState(false);
  const [showPrerequisiteTrace, setShowPrerequisiteTrace] = useState(false);
  const [traceTargetTopic, setTraceTargetTopic] = useState(null);
  const [showPrivacyConsent, setShowPrivacyConsent] = useState(() => {
    return localStorage.getItem('ai_tutor_minor_privacy_consent_version') !== CURRENT_PRIVACY_VERSION;
  });

  // Modern Non-Blocking Toast Notification & Quick Reason Tagging
  const [toast, setToast] = useState(null); // { message, type: 'success' | 'error' | 'info', id }
  const [mistakeTagPrompt, setMistakeTagPrompt] = useState(null); // { id, query }
  const [swUpdateReady, setSwUpdateReady] = useState(() =>
    Boolean(typeof window !== 'undefined' && window.__AI_TUTOR_SW_NEED_REFRESH__)
  );
  const [remoteAppUpdate, setRemoteAppUpdate] = useState(null); // { version, apkDownloadUrl, releaseNotes }

  useEffect(() => {
    // 应用主壳成功挂载后清除 60s chunk 重试标记，避免长期驻留阻挡未来发版恢复
    try {
      sessionStorage.removeItem('ai_tutor_chunk_reload_once');
    } catch {}
    if (window.__AI_TUTOR_SW_NEED_REFRESH__) {
      setSwUpdateReady(true);
    }
    const onSwUpdate = () => setSwUpdateReady(true);
    window.addEventListener('ai-tutor-sw-update-available', onSwUpdate);
    return () => window.removeEventListener('ai-tutor-sw-update-available', onSwUpdate);
  }, []);

  // 启动静默检查云端最新版本（打通原生 APK / 离线 Web 端升级感知闭环）
  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      authFetch('/api/system/version')
        .then(r => (r.ok ? r.json() : null))
        .then(data => {
          if (cancelled || !data?.version) return;
          if (compareSemver(data.version, APP_VERSION) > 0) {
            setRemoteAppUpdate({
              version: data.version,
              apkDownloadUrl: data.apkDownloadUrl || getApkDownloadUrl(data.version),
              releaseNotes: data.releaseNotes || ''
            });
          }
        })
        .catch(() => {});
    }, 1800);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, []);

  const handleOpenPrerequisiteTrace = useCallback((targetTopicOrMistake) => {
    const cleanTraceKeyword = (raw) => {
      const text = String(raw || '')
        .replace(/\$\$[\s\S]*?\$\$|\$[^$]*\$/g, ' ')
        .replace(/\\[a-zA-Z]+/g, ' ')
        .replace(/^(?:第?\s*\d+\s*[题道.]|[\(（]\d+[\)）]|[一二三四五六七八九十]+[、.．])\s*/g, '')
        .replace(/[：:，,。！？!?\n\r\t（）()【】\[\]《》"'“”]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      return text.slice(0, 24).trim();
    };
    if (targetTopicOrMistake) {
      if (typeof targetTopicOrMistake === 'object') {
        const preferredTag = Array.isArray(targetTopicOrMistake.tags)
          ? targetTopicOrMistake.tags.find(t => t && !/^(计算粗心|审题不清|公式遗忘|概念盲区)$/.test(String(t).trim()))
          : '';
        const rawCandidate = targetTopicOrMistake.knowledge_point || targetTopicOrMistake.topic || preferredTag || targetTopicOrMistake.name || targetTopicOrMistake.query || '';
        const cleaned = cleanTraceKeyword(rawCandidate);
        setTraceTargetTopic(cleaned || rawCandidate);
      } else {
        setTraceTargetTopic(cleanTraceKeyword(targetTopicOrMistake) || String(targetTopicOrMistake));
      }
    } else {
      setTraceTargetTopic(null);
    }
    setShowPrerequisiteTrace(true);
  }, []);

  const showToast = useCallback((message, type = 'info', duration = 2800) => {
    setToast({ message, type, id: Date.now() });
    if (type === 'success') {
      triggerHaptic('success');
    }
    setTimeout(() => {
      setToast(curr => (curr?.message === message ? null : curr));
    }, duration);
  }, []);

  const handleInsertFormula = useCallback((formulaText) => {
    setInput(prev => (prev ? `${prev} ${formulaText}` : `请帮我深入剖析这个公式定理的考法与推导：${formulaText}`));
    showToast('📖 已将公式填入输入框', 'info');
  }, [showToast]);

  const handleAwardExp = useCallback(async (expAmount, reason) => {
    const safeExp = Math.min(50, Math.max(1, Number(expAmount) || 15));
    showToast(`⚡ ${reason || '口算天天练'} 结算获得 +${safeExp} EXP！`, 'success');
    try {
      await authFetch('/api/gamification/heartbeat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profile_id: currentProfileId || 'default',
          event_type: 'mental_math',
          xp_gain: safeExp
        })
      });
    } catch (e) {
      console.warn('[Gamification] Failed to sync mental math EXP:', e?.message || e);
    }
  }, [currentProfileId, showToast]);

  const handleSelectMistakeReason = useCallback(async (mistakeId, reasonTag, explicitProfileId = null) => {
    const targetPid = explicitProfileId || currentProfileId;
    try {
      const res = await authFetch(`/api/mistakes/${encodeURIComponent(mistakeId)}/reason`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: reasonTag, tags: reasonTag, profile_id: targetPid })
      });
      if (res.ok) {
        showToast(`🎯 已标记错因：${reasonTag}`, 'success');
        setMistakeTagPrompt(null);
      } else {
        const err = await res.json().catch(() => ({}));
        showToast(`标记错因失败：${err.error || '服务器响应异常'}`, 'error');
      }
    } catch {
      showToast('网络连接异常，标记错因未同步', 'error');
      setMistakeTagPrompt(null);
    }
  }, [currentProfileId, showToast]);

  // Subscribe to real-time TTS speaking state for Barge-in
  useEffect(() => {
    return subscribeSpeakingState(setIsSpeaking);
  }, []);

  const handleSendScratchpad = (blob, dataUrl) => {
    setImageFile(blob);
    setPreviewImage(dataUrl);
    setInput(prev => prev || '老师，这是我在草稿纸上的手写演算过程，请帮我看看做对了没有，哪一步需要调整？');
  };

  // Parental gate (双锁解耦：family = 家庭家长锁 / admin = 站长超管控制台锁)
  const [gateOpen, setGateOpen] = useState(false);
  const [gateReason, setGateReason] = useState('');
  const [gateScope, setGateScope] = useState('family');
  const [gateAction, setGateAction] = useState(null);

  // 订阅独立护眼番茄钟的 20 分钟休息到点通知（不再在 AppInner 存每秒倒计时，彻底消灭每秒整树重渲染）
  useEffect(() => {
    return subscribeEyeCareRestDue(() => setShowEyeCare(true));
  }, []);

  const handleOpenEyeCare = useCallback(() => {
    startEyeCare();
    setShowEyeCare(true);
  }, []);

  const getGradeDefaultEquation = useCallback((gradeVal) => {
    const gNum = parseInt(String(gradeVal || '7').replace(/\D/g, ''), 10) || 7;
    if (gNum <= 4) return '12 + 8 × 3';
    if (gNum <= 6) return '3x + 5 = 20';
    if (gNum === 7) return '2x + 4 = 10';
    if (gNum === 8) return '3(x - 1) = x + 5';
    if (gNum === 9) return 'x^2 - 5x + 6 = 0';
    if (gNum === 10) return '(x - 1)(x + 3) = 5';
    return 'f(x) = x^3 - 3x';
  }, []);

  const handleOpenWeeklyReport = useCallback(async () => {
    setShowReportModal(true);
    setReportLoading(true);
    setReportData('');
    setReportError('');
    try {
      const res = await authFetch('/api/report/weekly', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profile_id: currentProfileId || 'default',
          student_name: currentProfile?.name || '同学',
          parent_name: store?.settings?.parentName || '家长',
          grade: currentProfile?.grade || '7_up',
          subject: selectedSubject || '数学'
        })
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && (json.report || json.summary)) {
        setReportData(json.report || json.summary);
      } else {
        setReportError(json.error || (res.status === 401 || res.status === 403 || res.status === 429
          ? '当前 AI 周报通道密钥受限或额度已满，可前往【设置】配置个人 API Key 后重试。'
          : '本周学习记录较少，先完成几道学科对话或错题复盘后再生成专属学习周报吧！'));
      }
    } catch {
      setReportError('暂时无法连接云端周报服务，请检查网络后重试。');
    } finally {
      setReportLoading(false);
    }
  }, [currentProfileId, currentProfile, selectedSubject, store?.settings?.parentName]);

  const handleSocraticModeChange = useCallback((level) => {
    const isAntiCheatLocked = localStorage.getItem('parent_anti_cheat_locked') === 'true';
    const isFamilyUnlocked = Boolean(
      sessionStorage.getItem('admin_session_token') ||
      sessionStorage.getItem('family_session_token')
    );
    if (level === 'direct' && isAntiCheatLocked && !isFamilyUnlocked) {
      setGateScope('family');
      setGateAction(() => () => setSocraticLevel('direct'));
      setGateReason('切换至【直接解答】模式（家庭家长防抄题监督锁已生效）');
      setGateOpen(true);
    } else {
      setSocraticLevel(level);
    }
  }, [setSocraticLevel]);

  // Refs
  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);
  const isDirectPhotoSolveRef = useRef(false);
  const mediaRecorderRef = useRef(null);
  const recordingTimerRef = useRef(null);
  const audioChunksRef = useRef([]);
  const recognitionRef = useRef(null);
  const liveTranscriptRef = useRef('');
  const isListeningRef = useRef(false);
  const vadTimerRef = useRef(null);
  const vadAudioContextRef = useRef(null);
  const nativeSpeechListeningRef = useRef(false);
  const gradeRef = useRef(currentProfile?.grade || '7_up');
  const subjectRef = useRef(selectedSubject);
  const messagesRef = useRef(messages);
  const lastBackPressRef = useRef(0);
  const activeModalHandlerRef = useRef(null);

  // Keep modal closing priority updated on each render（优先消费 useModalBehavior 栈顶弹窗，防止嵌套二级弹窗返回键三层连关）
  activeModalHandlerRef.current = () => {
    if (showPrivacyConsent) {
      showToast('请先完成监护人知情同意后再使用应用', 'info', 2500);
      return true;
    }
    if (closeTopModal()) return true;
    if (showCropper) { setShowCropper(false); return true; }
    if (showClearConfirm) { setShowClearConfirm(false); return true; }
    if (gateOpen) { setGateOpen(false); setGateAction(null); return true; }
    if (voiceDialogueOpen) { interruptSpeech(); stopVoiceRecording(); setVoiceDialogueOpen(false); return true; }
    if (previewImage) { setPreviewImage(null); setImageFile(null); return true; }
    if (showMembership) { setShowMembership(false); return true; }
    if (showStreakModal) { setShowStreakModal(false); return true; }
    if (showSettings) { setShowSettings(false); return true; }
    if (showFormulaModal) { setShowFormulaModal(false); return true; }
    if (showMentalMathModal) { setShowMentalMathModal(false); return true; }
    if (showStepScratchpad) { setShowStepScratchpad(false); return true; }
    if (showPhysicsSimulator) { setShowPhysicsSimulator(false); return true; }
    if (showEssayModal) { setShowEssayModal(false); return true; }
    if (showChemistryModal) { setShowChemistryModal(false); return true; }
    if (showEnglishRolePlay) { setShowEnglishRolePlay(false); return true; }
    if (showDailyCard) { setShowDailyCard(false); return true; }
    if (showEyeCare) { setShowEyeCare(false); return true; }
    if (showPrerequisiteTrace) { setShowPrerequisiteTrace(false); return true; }
    if (showPrintModal) { setShowPrintModal(false); return true; }
    if (showMistakes) { setShowMistakes(false); return true; }
    if (showStats) { setShowStats(false); return true; }
    if (showMap) { setShowMap(false); return true; }
    if (showRoadmap) { setShowRoadmap(false); return true; }
    if (showKnowledgeTest) {
      if (window.confirm('确定要关闭真题测试中心吗？未提交的作答可能会丢失。')) {
        setShowKnowledgeTest(false);
      }
      return true;
    }
    if (showScratchpad) { setShowScratchpad(false); return true; }
    if (showParentMemo) { setShowParentMemo(false); return true; }
    if (showBatchGrade) { setShowBatchGrade(false); return true; }
    if (showGamification) { setShowGamification(false); return true; }
    if (showManipulatives) { setShowManipulatives(false); return true; }
    if (showGeometrySandbox) { setShowGeometrySandbox(false); return true; }
    if (showAdminConsole) { setShowAdminConsole(false); return true; }
    if (showReportModal) { setShowReportModal(false); return true; }
    if (showAddProfile) { setShowAddProfile(false); return true; }
    if (showOnboarding) { setShowOnboarding(false); return true; }
    return false;
  };

  // Android 原生状态栏随深色 / 浅色 / 墨水屏三态实时联动
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    try {
      const useLightBar = isLightMode || isEinkMode;
      StatusBar.setStyle({ style: useLightBar ? Style.Light : Style.Dark });
      StatusBar.setBackgroundColor({ color: useLightBar ? '#ffffff' : '#0f172a' });
    } catch (e) {
      console.warn('StatusBar theme sync notice:', e);
    }
  }, [isLightMode, isEinkMode]);

  // Android Native Hardware / Gesture Back Button & Immersion Handling
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    // 2. Android Hardware / Gesture Back Button Handling
    let backListenerHandle = null;
    CapApp.addListener('backButton', () => {
      // If any overlay or modal is active, dismiss it first
      const handled = activeModalHandlerRef.current && activeModalHandlerRef.current();
      if (handled) return;

      // When at root chat view, require double press within 2s to exit
      const now = Date.now();
      if (now - lastBackPressRef.current < 2000) {
        CapApp.exitApp();
      } else {
        lastBackPressRef.current = now;
        showToast('再按一次退出曾练私教', 'info', 2000);
      }
    }).then(handle => {
      backListenerHandle = handle;
    }).catch(err => {
      console.warn('Native backButton setup notice:', err);
    });

    return () => {
      if (backListenerHandle) {
        backListenerHandle.remove();
      }
    };
  }, [showToast]);
  const editionRef = useRef(currentProfile?.edition || '人教版');
  const handleSubmitRef = useRef(null);

  gradeRef.current = currentProfile?.grade || '7_up';
  subjectRef.current = selectedSubject;
  messagesRef.current = messages;
  editionRef.current = currentProfile?.edition || '人教版';

  // 年级-学科合法性校验统一由 useStore.jsx 的 sanitizeSubjectForGrade 单一事实源维护，此处不再重复覆写

  // Cleanup（卸载时彻底释放麦克风、计时器、VAD AudioContext 与 TTS 语音）
  useEffect(() => {
    return () => {
      if (recordingTimerRef.current) {
        clearTimeout(recordingTimerRef.current);
        recordingTimerRef.current = null;
      }
      if (vadAudioContextRef.current) {
        try { vadAudioContextRef.current.close(); } catch {}
        vadAudioContextRef.current = null;
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try { mediaRecorderRef.current.stop(); } catch {}
        mediaRecorderRef.current.stream?.getTracks().forEach(t => t.stop());
      }
      try { interruptSpeech(); } catch {}
    };
  }, []);

  // Scroll：仅在真实对话态（非看板且存在消息）滚动至底，绝不在首次进站或切换档案时把今日看板滚到最底端
  useEffect(() => {
    if (!viewDashboard && messages.length > 0 && !isLoading) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length, isLoading, viewDashboard]);

  // 实时同步当前活跃上下文（档案/年级/学科），供流式回调校验防跨科串档
  activeContextRef.current = {
    pid: currentProfileId,
    grade: currentProfile?.grade || '7_up',
    subject: selectedSubject
  };

  // 进入今日看板、首次打开或切换孩子档案时强制滚回顶部，防止问候卡和核心入口被顶出视口
  useEffect(() => {
    if ((viewDashboard || messages.length === 0) && chatContainerRef.current) {
      try {
        chatContainerRef.current.scrollTop = 0;
      } catch {}
    }
  }, [viewDashboard, currentProfileId, messages.length]);

  // 仅当本会话消息真正发生变更时才置脏，防止切档/切科浏览历史时发无意义的冗余保存请求
  const messagesDirtyRef = useRef(false);

  // Sync messages to server (exclude transient offline guidance & error notices)
  const syncMessages = useCallback(async (
    currentMessages,
    explicitGrade = currentProfile?.grade || '7_up',
    explicitSubject = selectedSubject,
    explicitProfileId = currentProfileId
  ) => {
    try {
      const persistableMessages = (currentMessages || []).filter(m => !m.isTransient && m.role !== 'system_notice');
      await authFetch('/api/chat-history', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profile_id: explicitProfileId || currentProfileId,
          messages: persistableMessages,
          grade: explicitGrade,
          subject: explicitSubject
        })
      });
      messagesDirtyRef.current = false;
    } catch (e) { console.error('Failed to sync messages:', e); }
  }, [currentProfileId, currentProfile?.grade, selectedSubject]);

  // 切换档案/年级/科目时，立即中止旧流式响应、彻底切断旧档案 TTS 与麦克风录音并关闭面对面语音层，杜绝跨档串音与自动递麦幽灵录音
  useEffect(() => {
    if (streamAbortRef.current) {
      try { streamAbortRef.current.abort(); } catch {}
      streamAbortRef.current = null;
      isSubmittingRef.current = false;
      setIsLoading(false);
    }
    try { interruptSpeech(); } catch {}
    try { stopTTS(); } catch {}
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      // 切档/切科立即作废旧录音令牌并丢弃半截音频，杜绝旧档案语音串发至新上下文
      recordingTokenRef.current += 1;
      audioChunksRef.current = [];
      liveTranscriptRef.current = '';
      isListeningRef.current = false;
      setIsListening(false);
      try { mediaRecorderRef.current.stop(); } catch {}
      try { mediaRecorderRef.current.stream?.getTracks().forEach(t => t.stop()); } catch {}
    }
    if (recordingTimerRef.current) {
      clearTimeout(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    setVoiceDialogueOpen(false);
    setLiveSpokenText('');
    setActiveChapterData(null);
    setMistakeTagPrompt(null);
    setImageFile(null);
    setPreviewImage(prev => {
      if (prev && typeof prev === 'string' && prev.startsWith('blob:')) {
        try { URL.revokeObjectURL(prev); } catch {}
      }
      return null;
    });
  }, [currentProfileId, currentProfile?.grade, selectedSubject]);

  // 二胎家庭切换孩子档案时，自动关闭旧档案绑定的业务模态框与旧周报缓存，杜绝跨孩串档错显
  useEffect(() => {
    if (prevProfileSwitchRef.current === currentProfileId) return;
    prevProfileSwitchRef.current = currentProfileId;
    setShowMistakes(false);
    setShowStats(false);
    setShowMap(false);
    setShowRoadmap(false);
    setShowKnowledgeTest(false);
    setShowReportModal(false);
    setShowPrintModal(false);
    setShowBatchGrade(false);
    setShowEssayModal(false);
    setShowDailyCard(false);
    setShowStreakModal(false);
    setShowGamification(false);
    setReportData('');
    setReportError('');
    setQuotaRefreshKey(k => k + 1);
  }, [currentProfileId]);

  // Sync server-side anti-cheat lock status once session is ready so all 4 UI entries stay consistent
  useEffect(() => {
    if (!sessionReady) return;
    authFetch('/api/admin/anti-cheat')
      .then(r => (r.ok ? r.json() : null))
      .then(data => {
        if (typeof data?.locked === 'boolean') {
          safeLocalStorageSet('parent_anti_cheat_locked', data.locked ? 'true' : 'false');
        }
      })
      .catch(() => {});
  }, [sessionReady]);

  // Load messages on profile/subject change with strict AbortController race-condition prevention
  useEffect(() => {
    if (!sessionReady) return;
    let isCancelled = false;
    const controller = new AbortController();
    const activeProfileId = currentProfileId;
    const activeGrade = currentProfile?.grade || '7_up';
    const activeSubject = selectedSubject;

    // 切换科目/档案瞬间先清空上一科消息，避免在网络返回前短暂展示旧学科对话
    messagesDirtyRef.current = false;
    setMessages([]);

    const loadMessages = async () => {
      try {
        const res = await authFetch(
          `/api/chat-history?profile_id=${encodeURIComponent(activeProfileId)}&grade=${encodeURIComponent(activeGrade)}&subject=${encodeURIComponent(activeSubject || '')}`,
          { signal: controller.signal }
        );
        if (res.ok) {
          const data = await res.json();
          if (!isCancelled) {
            const loaded = Array.isArray(data.history) ? data.history : [];
            // 为历史 AI 消息回填前序 user 题干，确保刷新页面后标记错题依然带有完整原题
            const enriched = loaded.map((m, i) => {
              if (m?.role === 'ai' && !m.originalQuestion && i > 0) {
                for (let j = i - 1; j >= 0; j--) {
                  if (loaded[j]?.role === 'user' && loaded[j]?.text) {
                    return { ...m, originalQuestion: loaded[j].text };
                  }
                }
              }
              return m;
            });
            setMessages(enriched);
            return;
          }
        }
      } catch (e) {
        if (e?.name === 'AbortError') return;
        console.error('Failed to load history:', e);
      }
      if (!isCancelled) {
        setMessages([]);
      }
    };
    loadMessages();
    return () => {
      isCancelled = true;
      controller.abort();
      if (messagesDirtyRef.current && messagesRef.current.length > 0) {
        syncMessages(messagesRef.current, activeGrade, activeSubject, activeProfileId);
      }
    };
  }, [currentProfileId, currentProfile?.grade, selectedSubject, syncMessages, sessionReady]);

  // Profile change handler (catches ADD_NEW)
  const onProfileChange = useCallback((profileId) => {
    const result = handleProfileChange(profileId);
    if (result === 'ADD_NEW') setShowAddProfile(true);
  }, [handleProfileChange]);

  // Admin console gate handler (管理员控制台安全锁 — 严格校验服务端签发的 admin_session_token，绝不与家庭锁/旧缓存混用)
  const handleOpenAdminConsole = useCallback(() => {
    const adminSessionToken = sessionStorage.getItem('admin_session_token');
    if (adminSessionToken) {
      setShowAdminConsole(true);
    } else {
      setGateScope('admin');
      setGateAction(() => () => setShowAdminConsole(true));
      setGateReason('进入【管理员控制台】');
      setGateOpen(true);
    }
  }, []);

  // Triple-Engine Ultra-Speed Voice input & STT:
  // 1. Android/iOS Native SpeechRecognizer (边说边出字，0ms 感知延迟)
  // 2. Web Speech API (桌面 Chrome / 浏览器回退，0.3s 流式出字)
  // 3. Web Audio VAD 智能静音检测 (说话停顿 850ms 自动截断提交，免除手动点击)
  // 4. 原生 Opus/WebM 0 耗时直传 + 服务端 Gemini 2.5 Flash 0-Thinking 兜底 (0.7s 极速响应)
  const startVoiceRecording = useCallback(async (isDialogueLoop = false) => {
    const myRecordingToken = ++recordingTokenRef.current;
    const recordingCtxSnapshot = { ...activeContextRef.current };
    const isSameRecordingCtx = () => {
      const cur = activeContextRef.current;
      return cur.pid === recordingCtxSnapshot.pid
        && cur.grade === recordingCtxSnapshot.grade
        && cur.subject === recordingCtxSnapshot.subject;
    };
    try {
      // 开麦前立即打断正在播放的 TTS 语音，杜绝扬声器回声自激录进麦克风
      interruptSpeech();
      audioChunksRef.current = [];
      liveTranscriptRef.current = '';
      setLiveSpokenText('');
      isListeningRef.current = true;
      nativeSpeechListeningRef.current = false;

      const sttLang = (selectedSubject === '英语' || subjectRef.current === '英语') ? 'en-US' : 'zh-CN';

      // 1. 尝试激活移动端原生 Android/iOS SpeechRecognizer (边说边动态吐字，0ms 等待)
      const isNative = typeof Capacitor !== 'undefined' && Capacitor.isNativePlatform();
      if (isNative) {
        try {
          const hasPerm = await NativeSpeechRecognition.hasAudioPermission();
          if (!hasPerm.permission) {
            await NativeSpeechRecognition.requestAudioPermission();
          }
          const isAvail = await NativeSpeechRecognition.available();
          if (isAvail.available) {
            NativeSpeechRecognition.removeAllListeners();
            NativeSpeechRecognition.addListener('partialResults', (data) => {
              if (data && data.matches && data.matches.length > 0) {
                const spoken = data.matches[0]?.trim();
                if (spoken) {
                  liveTranscriptRef.current = spoken;
                  setLiveSpokenText(spoken);
                  if (!isDialogueLoop) {
                    setInput(spoken);
                  }
                }
              }
            });

            await NativeSpeechRecognition.start({
              language: sttLang,
              maxResults: 1,
              prompt: sttLang === 'en-US' ? 'Listening...' : '正在倾听...',
              partialResults: true,
              popup: false
            });

            nativeSpeechListeningRef.current = true;
            setIsListening(true);
            if (isDialogueLoop) setVoiceDialogueMode('listening');

            // Set timeout protection for native speech
            if (recordingTimerRef.current) clearTimeout(recordingTimerRef.current);
            recordingTimerRef.current = setTimeout(() => {
              stopVoiceRecording(isDialogueLoop);
            }, 15000);
            return; // Exit early to avoid concurrent getUserMedia microphone conflict on Android
          }
        } catch (nativeErr) {
          console.warn('[STT] Native SpeechRecognizer notice:', nativeErr);
          nativeSpeechListeningRef.current = false;
        }
      }

      // 2. 浏览器环境回退：尝试激活端侧原生 Web Speech 实时流式出字引擎
      if (!nativeSpeechListeningRef.current) {
        const SpeechRecognition = typeof window !== 'undefined' ? (window.SpeechRecognition || window.webkitSpeechRecognition) : null;
        if (SpeechRecognition) {
          try {
            const rec = new SpeechRecognition();
            rec.lang = sttLang;
            rec.continuous = true;
            rec.interimResults = true;
            rec.maxAlternatives = 1;
            recognitionRef.current = rec;

            rec.onresult = (event) => {
              let interim = '';
              let final = '';
              for (let i = event.resultIndex; i < event.results.length; i++) {
                const transcript = event.results[i][0].transcript;
                if (event.results[i].isFinal) {
                  final += transcript;
                } else {
                  interim += transcript;
                }
              }
              const currentSpoken = (final || interim).trim();
              if (currentSpoken) {
                liveTranscriptRef.current = currentSpoken;
                setLiveSpokenText(currentSpoken);
                if (!isDialogueLoop) {
                  setInput(currentSpoken);
                }
              }
            };

            rec.onerror = (e) => {
              console.warn('[STT] Web SpeechRecognition notice:', e.error);
            };

            rec.start();
          } catch (recErr) {
            console.warn('[STT] Web SpeechRecognition initialization warning:', recErr);
          }
        }
      }

      // 3. 同时启动底层 MediaRecorder 录音流（作为服务端高鲁棒兜底双引擎）；无麦克风或非安全上下文优雅提示不卡死
      if (typeof navigator === 'undefined' || !navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
        const isInsecureHttp = typeof window !== 'undefined' && window.location?.protocol === 'http:' && !['localhost', '127.0.0.1'].includes(window.location?.hostname || '');
        showToast(
          isInsecureHttp
            ? '当前为局域网 HTTP 链接，浏览器出于安全限制禁止麦克风，请改用 HTTPS/localhost 或直接打字提问 🎙️'
            : '当前设备或浏览器暂不支持麦克风录音，请直接打字或拍照提问 🎙️',
          'info',
          4200
        );
        setIsListening(false);
        isListeningRef.current = false;
        if (isDialogueLoop) setVoiceDialogueOpen(false);
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (recordingTokenRef.current !== myRecordingToken || !isListeningRef.current) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      activeAudioStreamRef.current = stream;
      let options = {};
      if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) options = { mimeType: 'audio/webm;codecs=opus' };
      else if (MediaRecorder.isTypeSupported('audio/webm')) options = { mimeType: 'audio/webm' };
      else if (MediaRecorder.isTypeSupported('audio/mp4')) options = { mimeType: 'audio/mp4' };
      else if (MediaRecorder.isTypeSupported('audio/aac')) options = { mimeType: 'audio/aac' };
      else if (MediaRecorder.isTypeSupported('audio/ogg')) options = { mimeType: 'audio/ogg' };
      else if (MediaRecorder.isTypeSupported('audio/wav')) options = { mimeType: 'audio/wav' };

      const recorder = new MediaRecorder(stream, options);
      mediaRecorderRef.current = recorder;
      recorder.ondataavailable = (e) => { if (e.data && e.data.size > 0) audioChunksRef.current.push(e.data); };

      // 4. 智能静音断句检测 (Web Audio VAD)：说话后停顿 850ms 自动截断并提交，免去手动按键延迟
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        try {
          const vadCtx = new AudioCtx();
          const analyser = vadCtx.createAnalyser();
          analyser.fftSize = 256;
          const source = vadCtx.createMediaStreamSource(stream);
          source.connect(analyser);

          const dataArray = new Uint8Array(analyser.frequencyBinCount);
          let hasSpeechSpoken = false;
          let silenceStartTime = null;
          const ENERGY_THRESHOLD = 20; // 语音能量阈值
          const SILENCE_TIMEOUT_MS = 850; // 停顿 850ms 自动触发提交

          const vadInterval = setInterval(() => {
            if (!isListeningRef.current) {
              clearInterval(vadInterval);
              try { vadCtx.close(); } catch (e) {}
              return;
            }
            analyser.getByteFrequencyData(dataArray);
            let sum = 0;
            for (let i = 0; i < dataArray.length; i++) sum += dataArray[i];
            const energy = sum / dataArray.length;

            if (energy > ENERGY_THRESHOLD) {
              hasSpeechSpoken = true;
              silenceStartTime = null;
            } else if (hasSpeechSpoken) {
              if (!silenceStartTime) {
                silenceStartTime = Date.now();
              } else if (Date.now() - silenceStartTime > SILENCE_TIMEOUT_MS) {
                // 停顿超过 850ms，自动触发停止
                clearInterval(vadInterval);
                try { vadCtx.close(); } catch (e) {}
                vadTimerRef.current = null;
                vadAudioContextRef.current = null;
                stopVoiceRecording();
              }
            }
          }, 80);

          vadTimerRef.current = vadInterval;
          vadAudioContextRef.current = vadCtx;
        } catch (vadInitErr) {
          console.warn('[VAD] Audio energy detector notice:', vadInitErr);
        }
      }

      recorder.onstop = async () => {
        isListeningRef.current = false;
        if (recordingTimerRef.current) {
          clearTimeout(recordingTimerRef.current);
          recordingTimerRef.current = null;
        }
        if (vadTimerRef.current) {
          clearInterval(vadTimerRef.current);
          vadTimerRef.current = null;
        }
        if (vadAudioContextRef.current) {
          try { await vadAudioContextRef.current.close(); } catch (e) {}
          vadAudioContextRef.current = null;
        }
        if (recognitionRef.current) {
          try { recognitionRef.current.stop(); } catch (e) {}
          recognitionRef.current = null;
        }
        if (nativeSpeechListeningRef.current) {
          try {
            await NativeSpeechRecognition.stop();
            NativeSpeechRecognition.removeAllListeners();
          } catch (e) {}
          nativeSpeechListeningRef.current = false;
        }
        stream.getTracks().forEach(track => track.stop());
        if (activeAudioStreamRef.current === stream) {
          activeAudioStreamRef.current = null;
        }
        if (recordingTokenRef.current !== myRecordingToken || !isSameRecordingCtx()) {
          setIsListening(false);
          setIsLoading(false);
          return;
        }

        // 优先检查原生/Web实时流式文字是否已就位 (0ms 极致体验)
        const instantText = liveTranscriptRef.current?.trim();
        if (instantText && instantText.length > 0) {
          setIsListening(false);
          setIsLoading(false);
          if (isDialogueLoop) {
            setVoiceDialogueOpen(false);
            if (handleSubmitRef.current) handleSubmitRef.current(null, instantText, null, true);
          } else {
            setInput(instantText);
          }
          return;
        }

        const mime = options.mimeType || 'audio/webm';
        const audioBlob = new Blob(audioChunksRef.current, { type: mime });
        if (audioBlob.size < 300) {
          setIsListening(false);
          setIsLoading(false);
          if (isDialogueLoop) {
            setVoiceDialogueOpen(false);
            showToast('未检测到语音输入，已收起麦克风，随时可点击重新说话', 'info', 2500);
          }
          return;
        }
        let handedOffToChat = false;
        setIsLoading(true);
        if (isDialogueLoop) setVoiceDialogueMode('processing');
        setInput('⚡ 正在极速识别您的声音...');
        try {
          // 直通传输：无损轻量原生 Opus/WebM 或 AAC/MP4，跳过耗时 1.5s 的客户端重采样与 WAV 转换
          const fileName = mime.includes('mp4') ? 'voice.mp4' : (mime.includes('aac') ? 'voice.aac' : 'voice.webm');
          const audioFile = (typeof File !== 'undefined')
            ? new File([audioBlob], fileName, { type: mime })
            : audioBlob;
          const formData = new FormData();
          formData.append('audio', audioFile, fileName);
          const response = await authFetch('/api/transcribe', { method: 'POST', body: formData });
          if (recordingTokenRef.current !== myRecordingToken || !isSameRecordingCtx()) {
            return;
          }
          if (response.ok) {
            const data = await response.json();
            if (recordingTokenRef.current !== myRecordingToken || !isSameRecordingCtx()) {
              return;
            }
            if (data.text && data.text.trim()) {
              const spokenText = data.text.trim();
              if (isDialogueLoop) {
                // 先解除转写态 loading 再移交对话流，根治 handleSubmitRef 闭包内 isLoading=true 自锁吞消息
                setIsLoading(false);
                setVoiceDialogueOpen(false);
                handedOffToChat = true;
                if (handleSubmitRef.current) handleSubmitRef.current(null, spokenText, null, true);
              } else {
                setInput(prev => {
                  const base = prev.startsWith('⚡') || prev.startsWith('🎙️') ? '' : prev.trim();
                  return (base ? `${base} ` : '') + spokenText;
                });
              }
            } else {
              setInput('');
              if (isDialogueLoop) setVoiceDialogueOpen(false);
              showToast('没有听清您的说话，请靠近麦克风再试一次 🎤', 'info');
            }
          } else {
            setInput('');
            if (isDialogueLoop) setVoiceDialogueOpen(false);
            const errJson = await response.json().catch(() => ({}));
            if (response.status === 400 || response.status === 401 || errJson?.code === 'ERR_MISSING_API_KEY') {
              showToast(errJson?.error || '⚙️ 语音识别需配置可用 AI 密钥，请先在右上角设置中填写 API Key，或直接打字提问~', 'warning');
            } else if (response.status === 429) {
              showToast(errJson?.error || '⏳ 今日语音识别额度已满，请直接打字提问或在设置中配置自定义 Key~', 'warning');
            } else if (response.status === 503) {
              showToast('⏳ 伴学服务正在热身启动中，请稍候几秒再试~', 'info');
            } else {
              showToast(errJson?.error || '🎙️ 没听清您的说话，请靠近麦克风再说一遍，或直接打字哦~', 'info');
            }
          }
        } catch (err) {
          if (recordingTokenRef.current === myRecordingToken && isSameRecordingCtx()) {
            setInput('');
            if (isDialogueLoop) setVoiceDialogueOpen(false);
            showToast('🎙️ 录音网络稍有波动，请再试一次或直接打字~', 'info');
          }
        } finally {
          if (!handedOffToChat) {
            setIsLoading(false);
          }
        }
      };

      recorder.start();
      setIsListening(true);
      if (isDialogueLoop) setVoiceDialogueMode('listening');

      // Auto-stop after 15 seconds to prevent unbounded recording
      if (recordingTimerRef.current) clearTimeout(recordingTimerRef.current);
      recordingTimerRef.current = setTimeout(() => {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
          stopVoiceRecording();
        }
      }, 15000);

    } catch (err) {
      console.warn('Mic recording unavailable:', err?.name || err?.message || err);
      const isNative = typeof Capacitor !== 'undefined' && Capacitor.isNativePlatform();
      try { interruptSpeech(); } catch {}
      showToast(
        isNative
          ? '无法启动麦克风录音，请在手机系统设置中授予【麦克风】权限 🎙️'
          : '无法启动麦克风录音，请在浏览器地址栏左侧允许【麦克风】权限，或直接打字提问 🎙️',
        'error',
        4200
      );
      setIsListening(false);
      isListeningRef.current = false;
      setVoiceDialogueMode('mic_error');
      setVoiceDialogueOpen(false);
    }
  }, [showToast]);

  const stopVoiceRecording = useCallback((isDialogueLoop = false, discardAudio = false) => {
    isListeningRef.current = false;
    if (discardAudio) {
      // 用户主动取消/关闭或切档时立即作废录音令牌并清空缓存，严防异步 onstop 幽灵上传 /api/transcribe
      recordingTokenRef.current += 1;
      audioChunksRef.current = [];
      liveTranscriptRef.current = '';
      setLiveSpokenText('');
    }
    if (activeAudioStreamRef.current) {
      try { activeAudioStreamRef.current.getTracks().forEach(t => t.stop()); } catch {}
      activeAudioStreamRef.current = null;
    }
    if (recordingTimerRef.current) {
      clearTimeout(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    if (vadTimerRef.current) {
      clearInterval(vadTimerRef.current);
      vadTimerRef.current = null;
    }
    if (vadAudioContextRef.current) {
      try { vadAudioContextRef.current.close(); } catch (e) {}
      vadAudioContextRef.current = null;
    }
    const wasNative = nativeSpeechListeningRef.current;
    if (wasNative) {
      try {
        NativeSpeechRecognition.stop().catch(() => {});
        NativeSpeechRecognition.removeAllListeners();
      } catch (e) {}
      nativeSpeechListeningRef.current = false;
    }
    if (recognitionRef.current) {
      try { recognitionRef.current.stop(); } catch (e) {}
      recognitionRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try { mediaRecorderRef.current.stop(); } catch (e) {}
    } else if (wasNative && !discardAudio) {
      const instantText = liveTranscriptRef.current?.trim();
      setIsListening(false);
      setIsLoading(false);
      if (instantText) {
        if (isDialogueLoop) {
          setVoiceDialogueOpen(false);
          if (handleSubmitRef.current) handleSubmitRef.current(null, instantText, null, true);
        } else {
          setInput(instantText);
        }
      }
    }
    setIsListening(false);
    if (discardAudio) setIsLoading(false);
  }, []);

  // 组件卸载时彻底释放麦克风、录音器、VAD 与流式请求，防止内存与硬件占用泄漏
  useEffect(() => {
    return () => {
      recordingTokenRef.current += 1;
      isListeningRef.current = false;
      if (recordingTimerRef.current) clearTimeout(recordingTimerRef.current);
      if (vadTimerRef.current) clearInterval(vadTimerRef.current);
      if (vadAudioContextRef.current) { try { vadAudioContextRef.current.close(); } catch {} }
      if (recognitionRef.current) { try { recognitionRef.current.stop(); } catch {} }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try { mediaRecorderRef.current.stop(); } catch {}
      }
      if (activeAudioStreamRef.current) {
        try { activeAudioStreamRef.current.getTracks().forEach(t => t.stop()); } catch {}
        activeAudioStreamRef.current = null;
      }
      if (streamAbortRef.current) {
        try { streamAbortRef.current.abort(); } catch {}
        streamAbortRef.current = null;
      }
    };
  }, []);

  // 主动停止流式生成（自动闭合残缺代码块与 LaTeX 围栏防乱码，并即时落盘防刷新丢记录）
  const handleStopGenerating = useCallback(() => {
    if (streamAbortRef.current) {
      try { streamAbortRef.current.abort(); } catch {}
      streamAbortRef.current = null;
    }
    isSubmittingRef.current = false;
    setIsLoading(false);

    const closeUnfinishedMarkdownFences = (raw) => {
      let safe = String(raw || '').trim();
      if (!safe) return '';
      // 1. 闭合奇数个代码围栏 ```（若截断在 mermaid / interactive-math 半截块内，降级为普通代码块避免解析红错）
      const fenceMatches = safe.match(/```/g) || [];
      if (fenceMatches.length % 2 === 1) {
        const lastFenceIdx = safe.lastIndexOf('```');
        const headLineEnd = safe.indexOf('\n', lastFenceIdx);
        const langTag = headLineEnd > lastFenceIdx
          ? safe.slice(lastFenceIdx + 3, headLineEnd).trim().toLowerCase()
          : '';
        if (langTag === 'mermaid' || langTag === 'interactive-math' || langTag === 'interactive_math') {
          safe = safe.slice(0, lastFenceIdx) + '```text' + safe.slice(lastFenceIdx + 3 + langTag.length);
        }
        safe += '\n```';
      }
      // 2. 闭合奇数个块级公式 $$（先忽略代码块内）
      const strippedCode = safe.replace(/```[\s\S]*?```/g, '');
      const ddMatches = strippedCode.match(/\$\$/g) || [];
      if (ddMatches.length % 2 === 1) {
        safe += '\n$$';
      } else {
        // 3. 闭合末行残缺的单个行内公式 $
        const lines = safe.split('\n');
        const lastLine = lines[lines.length - 1] || '';
        const singleDollarCount = (lastLine.replace(/\$\$/g, '').match(/(?<!\\)\$/g) || []).length;
        if (singleDollarCount % 2 === 1) {
          safe += '$';
        }
      }
      return safe;
    };

    let updatedSnapshot = null;
    let shouldPersist = false;
    setMessages(prev => {
      const lastMsg = prev[prev.length - 1];
      if (lastMsg && lastMsg.role === 'ai') {
        const curText = String(lastMsg.text || '').trim();
        const isPlaceholder = !curText || curText === '思考中...' || curText.startsWith('🔍 正在') || curText.startsWith('📡 检测到');
        const safeBody = isPlaceholder ? '' : closeUnfinishedMarkdownFences(curText);
        const nextText = isPlaceholder
          ? '⏹️ 已停止本次生成，您可以修改问题或重新提问。'
          : `${safeBody}\n\n> ⏹️ 已手动停止生成（以上内容已保留）。`;
        updatedSnapshot = [...prev.slice(0, -1), { ...lastMsg, text: nextText, isTransient: isPlaceholder }];
        shouldPersist = !isPlaceholder;
        messagesDirtyRef.current = !isPlaceholder;
        return updatedSnapshot;
      }
      return prev;
    });
    if (shouldPersist && updatedSnapshot) {
      const ctx = activeContextRef.current;
      syncMessages(updatedSnapshot, ctx.grade || currentProfile?.grade || '7_up', ctx.subject ?? selectedSubject, ctx.pid || currentProfileId);
    }
  }, [syncMessages, currentProfile?.grade, selectedSubject, currentProfileId]);

  const toggleVoice = () => {
    if (isListening) {
      stopVoiceRecording();
    } else {
      startVoiceRecording(false);
    }
  };

  const handleOpenVoiceCompanion = useCallback(() => {
    if (voiceDialogueOpen) {
      interruptSpeech();
      stopVoiceRecording(false, true);
      setVoiceDialogueOpen(false);
      return;
    }

    let starterText = '';
    const msgs = messagesRef.current || [];
    for (let i = msgs.length - 1; i >= 0; i--) {
      if (msgs[i].role === 'ai' && msgs[i].text) {
        const focus = extractQuestionFocus(msgs[i].text);
        if (focus) {
          starterText = focus;
          break;
        }
      }
    }

    const studentName = currentProfile?.name || '同学';
    const subject = selectedSubject || '学习';
    const greeting = starterText || `${studentName}你好！我是你的面对面伴学导师。关于${subject}，你有什么想问或者卡壳的地方吗？直接说给我听吧！`;

    setCurrentFocusQuestion(greeting);
    setVoiceDialogueOpen(true);
    setVoiceDialogueMode('speaking');

    playTTS(
      greeting,
      gradeRef.current,
      () => {
        setVoiceDialogueMode('speaking');
      },
      () => {
        setVoiceDialogueMode('listening');
        startVoiceRecording(true);
      }
    );
  }, [voiceDialogueOpen, currentProfile?.name, selectedSubject, startVoiceRecording, stopVoiceRecording]);

  const handleStartSocraticTutoring = useCallback(({ file, snippet, questionNumber }) => {
    setShowBatchGrade(false);
    setSocraticLevel('guided');
    if (file) {
      if (previewImage) URL.revokeObjectURL(previewImage);
      setImageFile(file);
      setPreviewImage(URL.createObjectURL(file));
    }
    const cleanSnippet = snippet ? `【考点/题干】：${snippet}` : '';
    const tutorPrompt = `老师，请帮我启发辅导这道第 ${questionNumber} 题。${cleanSnippet} 请一步步引导我推导，先不要直接告诉我最终答案。`;
    setInput(tutorPrompt);
  }, [previewImage]);

  // Chat submit
  const handleSubmit = useCallback(async (e, customText, directFile = null, isVoiceMode = false) => {
    if (e && e.preventDefault) e.preventDefault();
    const activeFile = directFile || imageFile;
    const textToSubmit = (customText !== undefined && customText !== null) ? customText : input;
    // 语音转写交接（isVoiceMode=true）跳过旧闭包 isLoading 假阳性自锁，仍由 isSubmittingRef 严格防重入
    if ((!textToSubmit && !activeFile) || (!isVoiceMode && isLoading) || isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    setViewDashboard(false);

    const userQuery = textToSubmit || '请帮我解答这张图片里的题目。';
    const hasImage = !!activeFile;
    const historyContext = messagesRef.current
      .filter(m => !m.isTransient && m.role !== 'system_notice')
      .slice(-20)
      .map(m => ({ role: m.role, text: m.text }));

    let activePreview = previewImage;
    if (!activePreview && activeFile) {
      activePreview = await new Promise(resolve => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => resolve('');
        reader.readAsDataURL(activeFile);
      });
    }

    const newMsgs = [...messagesRef.current, { id: genMsgId(), role: 'user', text: userQuery, imageUrl: activePreview }];
    messagesDirtyRef.current = true;
    setMessages(newMsgs);
    setInput('');
    const currentImage = activeFile;
    setPreviewImage(null);
    setImageFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setIsLoading(true);

    if (window.speechSynthesis && !hasInitializedTTS) {
      hasInitializedTTS = true;
      const silentUtterance = new SpeechSynthesisUtterance('');
      silentUtterance.volume = 0;
      window.speechSynthesis.speak(silentUtterance);
    }

    setMessages(prev => [...prev, { id: genMsgId(), role: 'ai', text: '思考中...', sources: [] }]);

    const reqCtx = {
      pid: currentProfileId,
      grade: gradeRef.current || currentProfile?.grade || '7_up',
      subject: subjectRef.current || selectedSubject
    };
    const streamController = new AbortController();
    if (streamAbortRef.current) {
      try { streamAbortRef.current.abort(); } catch {}
    }
    streamAbortRef.current = streamController;
    const isSameReqCtx = () => {
      if (streamController.signal.aborted) return false;
      const cur = activeContextRef.current;
      return cur.pid === reqCtx.pid && cur.grade === reqCtx.grade && cur.subject === reqCtx.subject;
    };

    let response;
    let uploadedImageForRetry = currentImage;
    const isTransientFetchFailure = (err) => {
      const msg = String(err?.message || '');
      return msg.includes('Failed to fetch') ||
        msg.includes('NetworkError') ||
        msg.includes('Load failed') ||
        msg.includes('ERR_NETWORK') ||
        msg.includes('ECONNRESET');
    };
    try {
      if (hasImage) {
        const isAlreadyCropped = currentImage.name?.startsWith('crop_') || currentImage.name?.startsWith('warp_');
        // 即使已裁剪，体积 >900KB 仍做二次安全压缩，确保移动弱网/代理下极速上传不掉线
        const uploadImageFile = (isAlreadyCropped && (currentImage.size || 0) <= 900 * 1024)
          ? currentImage
          : await compressImage(currentImage, 1600, 1600, 0.85);
        uploadedImageForRetry = uploadImageFile;

        // Auto-switch to vision model if current chatModel lacks vision capability (e.g. DeepSeek-V3 / V4-Pro is text-only)
        const mLower = String(chatModel || '').toLowerCase();
        const isVisionCapable = Boolean(chatModel) && (
          mLower.includes('gemini') ||
          mLower.includes('vl') ||
          mLower.includes('vision') ||
          mLower.includes('deepseek-flash') ||
          mLower.includes('deepseek-v4.1-flash') ||
          mLower.includes('glm-4v') ||
          mLower.includes('glm-4.5v') ||
          mLower.includes('glm-4.6v') ||
          mLower.includes('glm-5') ||
          mLower.includes('qwen3.5')
        );

        let fallbackVisionModel = 'gemini-3.8-flash';
        let fallbackDesc = 'Gemini 3.8 Flash';
        const hasSfKey = !!(localStorage.getItem('ai_tutor_siliconflow_key') || '').trim();
        const hasDsKey = !!(localStorage.getItem('ai_tutor_dashscope_key') || '').trim();
        const hasZpKey = !!(localStorage.getItem('ai_tutor_zhipu_key') || '').trim();
        const hasDpKey = !!(localStorage.getItem('ai_tutor_deepseek_key') || '').trim();

        if (hasSfKey) {
          fallbackVisionModel = 'Qwen/Qwen3-VL-30B-A3B-Instruct';
          fallbackDesc = '通义千问 Qwen3-VL-30B (硅基流动)';
        } else if (hasDsKey) {
          fallbackVisionModel = 'qwen3-vl-plus';
          fallbackDesc = '通义千问 Qwen3-VL-Plus (阿里百炼)';
        } else if (hasZpKey) {
          fallbackVisionModel = 'glm-4.6v-flash';
          fallbackDesc = '智谱 GLM-4.6V-Flash';
        } else if (hasDpKey) {
          fallbackVisionModel = 'deepseek-flash';
          fallbackDesc = 'DeepSeek V4.1-Flash 原生视觉';
        }

        const visionModel = isVisionCapable ? chatModel : fallbackVisionModel;
        if (!isVisionCapable) {
          showToast(`📷 检测到拍照解题，自动切换为视觉多模态大模型 (${fallbackDesc})`, 'info', 2500);
        }

        const buildVisionFormData = () => {
          const fd = new FormData();
          fd.append('image', uploadImageFile);
          fd.append('query', userQuery);
          fd.append('history', JSON.stringify(historyContext));
          fd.append('profile_id', reqCtx.pid);
          fd.append('student_name', currentProfile?.name || '');
          if (reqCtx.grade) fd.append('grade', reqCtx.grade);
          if (reqCtx.subject) fd.append('subject', reqCtx.subject);
          if (editionRef.current) fd.append('edition', editionRef.current);
          fd.append('socratic', socraticLevel);
          fd.append('model', visionModel);
          return fd;
        };

        // 瞬时网络波动/Cloud Run冷启动自动退避重试 1 次，显著降低手机拍题偶发掉线
        for (let attempt = 0; attempt < 2; attempt++) {
          try {
            response = await authFetch('/api/chat-vision', { method: 'POST', body: buildVisionFormData(), signal: streamController.signal });
            break;
          } catch (visionFetchErr) {
            if (visionFetchErr?.name === 'AbortError' || !isSameReqCtx()) return;
            if (attempt === 0 && isTransientFetchFailure(visionFetchErr)) {
              setMessages(prev => {
                const lastMsg = prev[prev.length - 1];
                if (lastMsg && lastMsg.role === 'ai') {
                  return [...prev.slice(0, -1), { ...lastMsg, text: '📡 检测到云端连接波动，正在自动为您重新上传题目...' }];
                }
                return prev;
              });
              await new Promise(r => setTimeout(r, 1200));
              continue;
            }
            throw visionFetchErr;
          }
        }
      } else {
        const chatPayload = JSON.stringify({
          query: userQuery,
          grade: reqCtx.grade || undefined,
          subject: reqCtx.subject || undefined,
          history: historyContext,
          profile_id: reqCtx.pid,
          student_name: currentProfile?.name || '',
          socratic: socraticLevel,
          feynman_mode: isFeynmanMode,
          teaching_mode: isFeynmanMode ? 'feynman_roleplay' : undefined,
          edition: editionRef.current,
          model: chatModel,
          voice_mode: isVoiceMode
        });
        for (let attempt = 0; attempt < 2; attempt++) {
          try {
            response = await authFetch('/api/chat', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: chatPayload,
              signal: streamController.signal
            });
            break;
          } catch (chatFetchErr) {
            if (chatFetchErr?.name === 'AbortError' || !isSameReqCtx()) return;
            if (attempt === 0 && isTransientFetchFailure(chatFetchErr)) {
              await new Promise(r => setTimeout(r, 1000));
              continue;
            }
            throw chatFetchErr;
          }
        }
      }
      if (!isSameReqCtx()) return;
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(String(errorData.error || `服务器响应错误 (状态码: ${response.status})`));
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let done = false;
      let partialLine = '';
      let answerText = '';
      let sources = [];
      let isFirstChunk = true;

      let updatePending = false;
      let lastFlushTime = 0;

      const flushUpdate = () => {
        if (!isSameReqCtx()) return;
        setMessages(prev => {
          const lastMsg = prev[prev.length - 1];
          if (lastMsg && lastMsg.role === 'ai') return [...prev.slice(0, -1), { ...lastMsg, text: answerText, sources }];
          return prev;
        });
        lastFlushTime = performance.now();
        updatePending = false;
      };

      try {
        while (!done) {
          if (!isSameReqCtx()) {
            try { await reader.cancel(); } catch {}
            return;
          }
          const { value, done: doneReading } = await reader.read();
          done = doneReading;
          if (!isSameReqCtx()) return;
          if (value) {
            const chunk = decoder.decode(value, { stream: !done });
            const lines = (partialLine + chunk).split('\n');
            partialLine = lines.pop() || '';
            for (const line of lines) {
              if (line.startsWith('data: ')) {
                const dataStr = line.slice(6).trim();
                if (dataStr === '[DONE]') continue;
                let streamError = null;
                try {
                  const parsed = JSON.parse(dataStr);
                  if (parsed.sources) sources = parsed.sources;
                  if (parsed.text) {
                    if (isFirstChunk) {
                      answerText = '';
                      isFirstChunk = false;
                      answerText += parsed.text;
                      flushUpdate(); // Instant TTFT feedback: display first token immediately
                    } else {
                      answerText += parsed.text;
                      const now = performance.now();
                      if (now - lastFlushTime > 45) {
                        flushUpdate();
                      } else if (!updatePending) {
                        updatePending = true;
                        requestAnimationFrame(() => {
                          if (updatePending) flushUpdate();
                        });
                      }
                    }
                  }
                  if (parsed.error) streamError = parsed.error;
                } catch (e) { console.warn("Error parsing SSE line:", line, e); }
                if (streamError) throw new Error(streamError);
              }
            }
          }
        }
        if (partialLine && partialLine.trim().startsWith('data: ')) {
          const tailStr = partialLine.trim().slice(6).trim();
          if (tailStr && tailStr !== '[DONE]') {
            let tailErr = null;
            try {
              const parsed = JSON.parse(tailStr);
              if (parsed.sources) sources = parsed.sources;
              if (parsed.text) {
                if (isFirstChunk) {
                  answerText = parsed.text;
                  isFirstChunk = false;
                } else {
                  answerText += parsed.text;
                }
              }
              if (parsed.error) tailErr = parsed.error;
            } catch {}
            if (tailErr) throw new Error(tailErr);
          }
        }
      } finally {
        try { reader.releaseLock(); } catch {}
      }
      if (!isSameReqCtx()) return;
      flushUpdate(); // Ensure complete stream content is committed to state
      // 修复持久化竞态覆盖 Bug：使用最终完整回答及请求快照 reqCtx 落盘，严禁把旧学科流覆盖写入新学科历史
      const finalAiText = answerText || '抱歉，未能收到有效回复，请重试。';
      const isStreamErr = /未检测到可用大模型\s*API\s*Key|请点击右上角设置.*配置有效密钥|上游密钥限流|未扣减您的个人|引擎通道密钥受限|通道繁忙|连接已中断或响应超时/i.test(finalAiText);
      const finalMessages = [
        ...newMsgs,
        { id: genMsgId(), role: 'ai', text: finalAiText, sources, originalQuestion: userQuery, isError: isStreamErr, isTransient: isStreamErr }
      ];
      setMessages(finalMessages);
      messagesRef.current = finalMessages;
      if (!isStreamErr) {
        syncMessages(finalMessages, reqCtx.grade, reqCtx.subject, reqCtx.pid);
        setQuotaRefreshKey(k => k + 1);
      }

      // Proactive Spoken Question & Handover Trigger
      if (answerText && autoRead) {
        const questionFocus = extractQuestionFocus(answerText);
        if (questionFocus) {
          setCurrentFocusQuestion(questionFocus);
          setVoiceDialogueOpen(true);
          setVoiceDialogueMode('speaking');

          // Play TTS, and when finished speaking, automatically hand over microphone to student
          playTTS(answerText, reqCtx.grade, () => {
            setVoiceDialogueMode('speaking');
          }, () => {
            // Mentor finishes speaking -> immediately hand over mic to student
            setVoiceDialogueMode('listening');
            startVoiceRecording(true);
          });
        }
      }
    } catch (error) {
      if (error?.name === 'AbortError' || !isSameReqCtx()) return;
      console.error(error);
      const isNetError = isTransientFetchFailure(error);
      if (isNetError && hasImage) {
        // 拍照解题绝不用无图通用“离线辅导指南”糊弄用户，保留已裁剪图片支持一键重传！
        const retryNotice = '📡 **拍题上传连接暂时中断**\n\n已为您保留刚才裁剪好的题目图片，请确认网络或代理畅通后点击下方 **「🔄 重新上传这道题」**，无需重新拍照！';
        setMessages(prev => {
          const lastMsg = prev[prev.length - 1];
          const errPayload = {
            text: retryNotice,
            isTransient: true,
            isError: true,
            retryPayload: { query: userQuery, file: uploadedImageForRetry }
          };
          if (lastMsg && lastMsg.role === 'ai') return [...prev.slice(0, -1), { ...lastMsg, ...errPayload }];
          return [...prev, { id: genMsgId(), role: 'ai', ...errPayload }];
        });
      } else if (isNetError) {
        // 若流中途已收到部分有效回答，保留已输出 partialText 并在末尾温和追加断流续讲提示，绝不覆写清空！
        const existingPartial = String(messagesRef.current?.[messagesRef.current.length - 1]?.text || '').trim();
        const hasRealPartial = existingPartial.length > 20 && !existingPartial.startsWith('🔍 正在') && !existingPartial.startsWith('📡 检测到');
        if (hasRealPartial) {
          setMessages(prev => {
            const lastMsg = prev[prev.length - 1];
            if (lastMsg && lastMsg.role === 'ai') {
              return [...prev.slice(0, -1), {
                ...lastMsg,
                text: `${lastMsg.text}\n\n> ⚠️ 网络连接中断，以上已输出内容已为您保留，可点击下方「🔄 重试」或回复“请继续”接着讲解。`,
                retryPayload: { query: userQuery, file: null }
              }];
            }
            return prev;
          });
        } else {
          // Fallback to pure client-side offline Socratic engine for text-only questions
          const offlineSocraticText = generateOfflineSocraticResponse({
            query: userQuery,
            grade: reqCtx.grade || '7_up',
            subject: reqCtx.subject || '数学',
            persona: tutorPersona,
            studentName: currentProfile?.name || '同学'
          });
          setMessages(prev => {
            const lastMsg = prev[prev.length - 1];
            const offlinePayload = {
              text: offlineSocraticText,
              isTransient: true,
              retryPayload: { query: userQuery, file: null }
            };
            if (lastMsg && lastMsg.role === 'ai') return [...prev.slice(0, -1), { ...lastMsg, ...offlinePayload }];
            return [...prev, { id: genMsgId(), role: 'ai', ...offlinePayload }];
          });
        }
      } else {
        let errorMsg = error.message || '对不起，系统忙碌中，请稍后再试。';
        if (typeof errorMsg !== 'string') errorMsg = JSON.stringify(errorMsg);
        setMessages(prev => {
          const lastMsg = prev[prev.length - 1];
          const errPayload = {
            text: String(errorMsg),
            isTransient: true,
            isError: true,
            retryPayload: hasImage ? { query: userQuery, file: uploadedImageForRetry } : { query: userQuery, file: null }
          };
          if (lastMsg && lastMsg.role === 'ai') return [...prev.slice(0, -1), { ...lastMsg, ...errPayload }];
          return [...prev, { id: genMsgId(), role: 'ai', ...errPayload }];
        });
      }
    } finally {
      if (streamAbortRef.current === streamController) {
        streamAbortRef.current = null;
        isSubmittingRef.current = false;
        setIsLoading(false);
      }
    }
  }, [imageFile, isLoading, previewImage, currentProfileId, currentProfile, socraticLevel, syncMessages, isOffline, language, autoRead, startVoiceRecording, chatModel, tutorPersona, selectedSubject, isFeynmanMode]);

  handleSubmitRef.current = handleSubmit;

  // Image handling with Smart Cropper (对标作业帮/小猿取景搜题)
  const handleImageSelect = useCallback(e => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    setPhotoToCrop(file);
    setShowCropper(true);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }, []);

  const handleCropperConfirm = useCallback((croppedFile, croppedDataUrl, options = { sendNow: true }) => {
    setShowCropper(false);
    setPhotoToCrop(null);
    if (previewImage && typeof previewImage === 'string' && previewImage.startsWith('blob:')) {
      URL.revokeObjectURL(previewImage);
    }
    const shouldSendNow = options?.sendNow !== false || isDirectPhotoSolveRef.current;
    isDirectPhotoSolveRef.current = false;

    if (shouldSendNow) {
      setImageFile(null);
      setPreviewImage(null);
      const latestDraft = (inputDraftRef.current || input || '').trim();
      const customText = latestDraft
        ? latestDraft
        : '老师，请帮我详细讲讲这道题。先点破核心题眼套路，给出草稿纸第一步动笔支架！';
      if (latestDraft) {
        inputDraftRef.current = '';
        setInput('');
      }
      handleSubmit(null, customText, croppedFile);
    } else {
      setImageFile(croppedFile);
      setPreviewImage(croppedDataUrl);
      showToast('📎 题目图片已附在输入框，可补充您的追问后点击发送', 'info');
    }
  }, [previewImage, input, handleSubmit, showToast]);

  const clearImage = useCallback(() => {
    if (previewImage) URL.revokeObjectURL(previewImage);
    setPreviewImage(null);
    setImageFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }, [previewImage]);

  const clearChat = () => {
    setShowClearConfirm(true);
  };

  const handlePlayTTS = useCallback((text, onStart, onEnd) => {
    return playTTS(text, gradeRef.current, onStart, onEnd);
  }, []);

  const handleStopTTS = useCallback(() => {
    stopTTS();
  }, []);

  // 7 大互动工坊「带入课堂向名师请教」统一闭环：自动退出首页看板切入对话课堂并直接发起启发精讲
  const handleApplyWorkshopToChat = useCallback((promptText) => {
    const cleaned = String(promptText || '').trim();
    if (!cleaned) return;
    if (!isLoading && !isSubmittingRef.current) {
      inputDraftRef.current = '';
      setInput('');
      handleSubmit(null, cleaned);
    } else {
      setViewDashboard(false);
      inputDraftRef.current = cleaned;
      setInput(cleaned);
      showToast('已带入课堂输入框，当前回答结束后即可直接发送', 'info');
    }
  }, [isLoading, handleSubmit, showToast]);

  const handleMarkMistake = useCallback(async (msg, customReason = null) => {
    try {
      const msgs = messagesRef.current;
      const idx = msgs.findIndex(m => m.id === msg.id);
      let userQuery = msg.originalQuestion || '';
      let userImageUrl = '';
      if (idx !== -1) {
        for (let i = idx - 1; i >= 0; i--) {
          if (msgs[i].role === 'user') {
            if (!userQuery) userQuery = msgs[i].text || '';
            const rawImg = msgs[i].imageUrl || msgs[i].image || '';
            if (typeof rawImg === 'string' && (rawImg.startsWith('data:image/') || rawImg.startsWith('blob:'))) {
              try {
                userImageUrl = await compressImageDataUrlForArchive(rawImg, 240000);
              } catch {}
            }
            break;
          }
        }
      }
      // 拍题场景若用户仅发了通用话术，则优先从 AI 回复的【原题精确还原】模块提取真实题干
      const isGenericPhotoPrompt = !userQuery || /^(?:老师，?请帮我(?:详细)?讲讲这道题|请解答这道题|看看这道题|帮我看看这张图|\[题目图片\])/.test(userQuery.trim());
      if (isGenericPhotoPrompt && typeof msg.text === 'string') {
        const extractedMatch = msg.text.match(/(?:【[^】]*原题[^】]*】|原题(?:精确)?还原[：:]?)\s*\n+([\s\S]{6,420}?)(?:\n+#{2,3}\s|\n+【|\n+---|$)/);
        if (extractedMatch && extractedMatch[1]?.trim()) {
          userQuery = extractedMatch[1].replace(/\s+/g, ' ').trim();
        }
      }
      const res = await authFetch('/api/mistakes/mark', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: userQuery || '拍题收录（详见下方名师解析）',
          answer: msg.text,
          grade: gradeRef.current,
          subject: subjectRef.current,
          profile_id: currentProfileId,
          reason: customReason || '用户自主标记',
          image_url: userImageUrl || undefined
        })
      });
      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        showToast("✅ 已成功加入错题本！", "success");
        if (data && data.id) {
          setMistakeTagPrompt({ id: data.id, profileId: currentProfileId, query: (userQuery || '本题').substring(0, 36) });
        }
        return true;
      } else {
        showToast("❌ 加入错题本失败，请稍后重试", "error");
        return false;
      }
    } catch (e) {
      showToast("网络连接异常，加入错题本失败", "error");
      return false;
    }
  }, [currentProfileId, showToast]);

  // 稳定传给 ChatMessage 的回调与增强消息数组，避免流式输出期间击穿 React.memo
  const handleOpenSettingsStable = useCallback(() => setShowSettings(true), []);
  const handleRetryMessageStable = useCallback((retryPayload) => {
    if (!retryPayload) return;
    handleSubmit(null, retryPayload.query, retryPayload.file || null);
  }, [handleSubmit]);
  const handleQuickPromptStable = useCallback((prompt) => {
    handleSubmit(null, prompt);
  }, [handleSubmit]);
  const handleRewardExpStable = useCallback((exp) => {
    const safeExp = Math.min(50, Math.max(1, Number(exp) || 5));
    try {
      const expKey = `ai_tutor_user_exp_${currentProfileId || 'default'}`;
      const currentExp = parseInt(localStorage.getItem(expKey) || '0', 10);
      safeLocalStorageSet(expKey, String(currentExp + safeExp));
    } catch {}
    handleAwardExp(safeExp, '主动思考打卡');
  }, [currentProfileId, handleAwardExp]);

  const enrichedMessages = useMemo(() => {
    let lastUserText;
    return messages.map((msg) => {
      if (msg.role === 'user') {
        lastUserText = msg.text;
        return msg;
      }
      if (msg.role === 'ai' && lastUserText && !msg.originalQuestion) {
        return { ...msg, originalQuestion: lastUserText };
      }
      return msg;
    });
  }, [messages]);

  return (
    <div className="app-container">
      {isOffline && (
        <div className="offline-banner" style={{ background: '#ef4444', color: 'white', padding: '8px 24px', textAlign: 'center', fontWeight: 'bold', fontSize: '0.9rem', zIndex: 10 }}>
          ⚠️ {language === 'zh-CN' ? '离线模式：仅允许阅读本地缓存的错题本和进度。' : 'Offline Mode: Read-only access to local mistake history.'}
        </div>
      )}
      {swUpdateReady && (
        <div className="no-print" style={{ background: 'linear-gradient(90deg, #1d4ed8, #4f46e5)', color: '#ffffff', padding: '7px 16px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '12px', fontSize: '0.84rem', zIndex: 12 }}>
          <span>✨ 发现曾练私教新版本（为避免打断作答未自动刷新）</span>
          <button
            type="button"
            onClick={() => {
              if (typeof window.__AI_TUTOR_UPDATE_SW__ === 'function') {
                window.__AI_TUTOR_UPDATE_SW__();
              } else {
                window.location.reload();
              }
            }}
            style={{ background: '#ffffff', color: '#1d4ed8', border: 'none', borderRadius: '6px', padding: '3px 10px', fontWeight: 700, cursor: 'pointer', fontSize: '0.8rem' }}
          >
            立即更新
          </button>
          <button
            type="button"
            onClick={() => setSwUpdateReady(false)}
            aria-label="稍后更新"
            style={{ background: 'transparent', color: '#cbd5e1', border: 'none', cursor: 'pointer', fontSize: '0.9rem' }}
          >
            ✕
          </button>
        </div>
      )}
      {!swUpdateReady && remoteAppUpdate && (
        <div className="no-print" style={{ background: 'linear-gradient(90deg, #0369a1, #2563eb)', color: '#ffffff', padding: '7px 14px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', gap: '10px', fontSize: '0.82rem', zIndex: 12 }}>
          <span>🚀 发现{BRAND_NAME} v{remoteAppUpdate.version} 新版本</span>
          {Capacitor.isNativePlatform() ? (
            <a
              href={remoteAppUpdate.apkDownloadUrl}
              target="_blank"
              rel="noopener noreferrer"
              style={{ background: '#ffffff', color: '#1d4ed8', borderRadius: '6px', padding: '3px 10px', fontWeight: 700, textDecoration: 'none', fontSize: '0.78rem' }}
            >
              下载新版 APK
            </a>
          ) : (
            <button
              type="button"
              onClick={() => {
                if (typeof window.__AI_TUTOR_UPDATE_SW__ === 'function') {
                  window.__AI_TUTOR_UPDATE_SW__();
                } else {
                  window.location.reload();
                }
              }}
              style={{ background: '#ffffff', color: '#1d4ed8', border: 'none', borderRadius: '6px', padding: '3px 10px', fontWeight: 700, cursor: 'pointer', fontSize: '0.78rem' }}
            >
              立即刷新体验
            </button>
          )}
          <button
            type="button"
            onClick={() => setRemoteAppUpdate(null)}
            aria-label="关闭更新提示"
            style={{ background: 'transparent', color: '#e2e8f0', border: 'none', cursor: 'pointer', fontSize: '0.9rem' }}
          >
            ✕
          </button>
        </div>
      )}
      <Header
        profiles={profiles}
        currentProfileId={currentProfileId}
        onProfileChange={onProfileChange}
        onRenameProfile={handleRenameProfile}
        onDeleteProfile={() => {
          if (currentProfileId === 'default') { showToast('默认学生档案受保护，无法删除', 'info'); return; }
          setGateAction(() => () => {
            if (window.confirm(`确定要删除档案 "${currentProfile?.name || ''}" 及其所有记录吗？`)) {
              authFetch('/api/profile?profile_id=' + currentProfileId, { method: 'DELETE' })
                .then(res => { if (!res.ok) throw new Error('删除失败'); handleDeleteProfile(currentProfileId); showToast('已成功删除学生档案', 'success'); })
                .catch(() => showToast('删除档案失败，请稍后重试', 'error'));
            }
          });
          setGateScope('family');
          setGateReason(`删除学生档案 "${currentProfile?.name || ''}"`);
          setGateOpen(true);
        }}
        selectedGrade={currentProfile?.grade || '7_up'}
        onGradeChange={handleGradeChange}
        selectedSubject={selectedSubject}
        onSubjectChange={setSelectedSubject}
        onClearChat={clearChat}
        socraticLevel={socraticLevel}
        onSocraticCycle={handleSocraticModeChange}
        isLightMode={isLightMode}
        onThemeToggle={() => {
          if (isEinkMode) {
            toggleEinkMode();
            return;
          }
          setIsLightMode(!isLightMode);
        }}
        onSettingsOpen={() => setShowSettings(true)}
        onOpenAdminConsole={handleOpenAdminConsole}
        onOpenGamification={() => setShowGamification(true)}
        onOpenManipulatives={() => setShowManipulatives(true)}
        onOpenGeometrySandbox={() => setShowGeometrySandbox(true)}
        onOpenEyeCare={handleOpenEyeCare}
        onOpenDailyCard={() => setShowDailyCard(true)}
        onOpenVoiceCompanion={handleOpenVoiceCompanion}
        onOpenStats={() => setShowStats(true)}
      />

      {/* 仅在对话进行中时显示轻量级返回首页条（彻底解耦返回看板与清空历史） */}
      {messages.length > 0 && (
        <div className="chat-nav-bar no-print" style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '8px 16px',
          background: 'rgba(15, 23, 42, 0.85)',
          backdropFilter: 'blur(10px)',
          borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
          gap: '8px',
          flexShrink: 0,
          position: 'relative',
          zIndex: 15
        }}>
          <button
            type="button"
            className="chat-nav-back-btn"
            onClick={() => setViewDashboard(prev => !prev)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 14px',
              borderRadius: '16px',
              border: '1px solid rgba(59, 130, 246, 0.35)',
              background: 'rgba(59, 130, 246, 0.12)',
              color: '#93c5fd',
              fontSize: '0.85rem',
              cursor: 'pointer',
              fontWeight: 600
            }}
            title={viewDashboard ? '回到刚才的辅导对话（保留记录）' : '返回今日导学看板（不会清空对话记录）'}
          >
            <span>{viewDashboard ? '💬' : '🏠'}</span>
            <span>{viewDashboard ? '回到当前对话' : '返回今日看板'}</span>
          </button>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span className="chat-nav-status" style={{ fontSize: '0.8rem', color: 'var(--text-secondary, #64748b)', fontWeight: 500 }}>
              {viewDashboard ? '📋 正在浏览今日看板' : '💬 正在名师辅导中'}
            </span>
            <button
              type="button"
              className="chat-nav-clear-btn"
              onClick={() => setShowClearConfirm(true)}
              style={{
                padding: '4px 10px',
                borderRadius: '12px',
                border: '1px solid rgba(239, 68, 68, 0.3)',
                background: 'rgba(239, 68, 68, 0.08)',
                color: '#fca5a5',
                fontSize: '0.78rem',
                cursor: 'pointer',
                fontWeight: 500
              }}
              title="清空当前科目的历史对话记录"
            >
              🧹 清空历史
            </button>
          </div>
        </div>
      )}

      {/* Chapter Progress Stepper */}
      <ChapterStepper
        activeChapterData={activeChapterData}
        setActiveChapterData={setActiveChapterData}
        currentProfileId={currentProfileId}
        currentGrade={currentProfile?.grade || '7_up'}
        selectedSubject={selectedSubject}
        onSubmit={handleSubmit}
        authFetch={authFetch}
      />

      {/* Chat messages */}
      <div className="chat-container" ref={chatContainerRef}>
        {(messages.length === 0 || viewDashboard) ? (
          <WelcomeDashboard
            currentProfile={currentProfile}
            selectedGrade={currentProfile?.grade || '7_up'}
            selectedSubject={selectedSubject}
            onGradeChange={handleGradeChange}
            onSubjectChange={setSelectedSubject}
            onPersonaChange={setTutorPersona}
            onCameraClick={() => {
              isDirectPhotoSolveRef.current = true;
              fileInputRef.current?.click();
            }}
            onReviewMistakes={() => setShowMistakes(true)}
            onOpenMap={() => setShowMap(true)}
            onOpenTest={() => setShowKnowledgeTest(true)}
            onOpenRoadmap={() => setShowRoadmap(true)}
            onOpenPrint={() => setShowPrintModal(true)}
            onOpenParentMemo={() => setShowParentMemo(true)}
            onOpenBatchGrade={() => setShowBatchGrade(true)}
            onOpenGamification={() => setShowGamification(true)}
            onOpenManipulatives={() => setShowManipulatives(true)}
            onOpenGeometrySandbox={() => setShowGeometrySandbox(true)}
            onOpenMentalMath={() => setShowMentalMathModal(true)}
            onOpenFormulaHandbook={() => setShowFormulaModal(true)}
            onOpenStepScratchpad={() => {
              setStepScratchpadEq(getGradeDefaultEquation(currentProfile?.grade));
              setShowStepScratchpad(true);
            }}
            onOpenPhysicsSimulator={() => setShowPhysicsSimulator(true)}
            onOpenEssay={() => setShowEssayModal(true)}
            onOpenChemistry={() => setShowChemistryModal(true)}
            onOpenEnglishRolePlay={() => setShowEnglishRolePlay(true)}
            onOpenDailyCard={() => setShowDailyCard(true)}
            onOpenEyeCare={handleOpenEyeCare}
            onOpenStats={() => setShowStats(true)}
            onOpenWeeklyReport={handleOpenWeeklyReport}
            onOpenMembership={() => setShowMembership(true)}
            onOpenPrerequisiteTrace={() => handleOpenPrerequisiteTrace(null)}
            onQuickPrompt={(prompt) => handleSubmit(null, prompt)}
            quotaRefreshKey={quotaRefreshKey}
          />
        ) : (
          enrichedMessages.map((msg, idx) => (
            <ChatMessage
              key={msg.id || idx}
              msg={msg}
              autoRead={autoRead}
              isLatest={idx === enrichedMessages.length - 1}
              isStreaming={idx === enrichedMessages.length - 1 && isLoading}
              playTTS={handlePlayTTS}
              stopTTS={handleStopTTS}
              onMarkMistake={msg.role === 'ai' ? handleMarkMistake : undefined}
              onOpenSettings={handleOpenSettingsStable}
              onRetryMessage={handleRetryMessageStable}
              onQuickPrompt={handleQuickPromptStable}
              onRewardExp={handleRewardExpStable}
            />
          ))
        )}
        {!viewDashboard && isLoading && enrichedMessages[enrichedMessages.length - 1]?.role !== 'ai' && (
          <div className="typing-indicator"><div className="dot" /><div className="dot" /><div className="dot" /></div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Modals — 全部按需条件渲染 + React.lazy 懒加载 + 局部 ModalBoundary 防单模块崩全页 */}
      <ModalBoundary>
      <Suspense fallback={
        <div style={{ position: 'fixed', top: '76px', left: '50%', transform: 'translateX(-50%)', zIndex: 2000, background: 'rgba(15,23,42,0.92)', color: '#e2e8f0', padding: '8px 18px', borderRadius: '20px', fontSize: '0.84rem', border: '1px solid rgba(99,102,241,0.4)', boxShadow: '0 8px 24px rgba(0,0,0,0.4)' }}>
          ⏳ 正在加载学习模块...
        </div>
      }>
      {showMistakes && (
        <MistakeNotebook
          onClose={() => setShowMistakes(false)}
          currentProfileId={currentProfileId}
          defaultGrade={currentProfile?.grade || '7_up'}
          defaultSubject={selectedSubject}
          onOpenPrerequisiteTrace={handleOpenPrerequisiteTrace}
          onAskTutor={(prompt) => {
            setShowMistakes(false);
            handleSubmit(null, prompt);
          }}
          onGuardAction={(action, reason) => { setGateScope('family'); setGateAction(() => action); setGateReason(reason); setGateOpen(true); }}
          onOpenSettings={() => { setShowMistakes(false); setShowSettings(true); }}
        />
      )}
      {showStats && <StatsDashboard profiles={profiles} onClose={() => setShowStats(false)} currentProfileId={currentProfileId} />}
      {showMap && (
        <LearningMap
          currentProfileId={currentProfileId}
          currentGrade={currentProfile?.grade || '7_up'}
          currentSubject={selectedSubject || '数学'}
          currentEdition={currentProfile?.edition || '人教版'}
          currentProfileName={currentProfile?.name || '同学'}
          onClose={() => setShowMap(false)}
          authFetch={authFetch}
          onSelectChapter={(chapter) => {
            setShowMap(false);
            setActiveChapterData(chapter);
            if (chapter.status === 'not_started') {
              setActiveChapterData({ ...chapter, status: 'in_progress', progress_pct: 25 });
              authFetch('/api/chapters/update-progress', {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ profile_id: currentProfileId, grade: currentProfile?.grade || '7_up', subject: selectedSubject || '数学', chapter_id: chapter.id, status: 'in_progress', progress_pct: 25 })
              }).catch(err => console.error('Failed to sync progress:', err));
            }
            handleSubmit(null, `[ACTION_START_CHAPTER] 我选择了关卡《${chapter.name}》，请给我发放【25%：新知导读与热身】的主动导学指引吧！`);
          }}
        />
      )}
      {gateOpen && (
        <ParentalGate
          isOpen={gateOpen}
          scope={gateScope}
          profileId={currentProfileId}
          reason={gateReason}
          onVerify={async () => { if (gateAction) { try { await gateAction(); } catch (e) { console.error('Gate action failed:', e); } } }}
          onClose={() => { setGateOpen(false); setGateAction(null); }}
        />
      )}
      {showMembership && <MembershipModal isOpen={showMembership} onClose={() => { setShowMembership(false); setQuotaRefreshKey(k => k + 1); }} />}
      {showAddProfile && <AddProfileModal isOpen={showAddProfile} onClose={() => setShowAddProfile(false)} onConfirm={handleAddProfile} />}
      {showClearConfirm && (
        <div className="modal-overlay" onClick={() => setShowClearConfirm(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '400px', width: '90%', textAlign: 'center', padding: '24px', borderRadius: '20px', background: 'var(--bg-secondary, #1e293b)', border: '1px solid var(--border-color, rgba(255, 255, 255, 0.12))', color: 'var(--text-primary, #f8fafc)' }}>
            <div style={{ fontSize: '48px', marginBottom: '16px' }}>🧹</div>
            <h2 style={{ marginBottom: '12px', color: 'var(--text-primary, #f8fafc)' }}>清空对话历史</h2>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '24px' }}>
              确定要清空当前【{selectedSubject || '全部学科'}】的对话记录吗？此操作无法撤销。
            </p>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
              <button 
                className="secondary-btn" 
                onClick={() => setShowClearConfirm(false)}
                style={{ flex: 1, padding: '10px' }}
              >
                取消
              </button>
              <button 
                className="primary-btn" 
                style={{ flex: 1, padding: '10px', background: '#ef4444', borderColor: '#ef4444', color: '#fff' }}
                onClick={() => {
                  setMessages([]);
                  syncMessages([]);
                  setShowClearConfirm(false);
                }}
              >
                确定清空
              </button>
            </div>
          </div>
        </div>
      )}
      {showSettings && (
        <SettingsModal
          isOpen={showSettings}
          onClose={() => { setShowSettings(false); setQuotaRefreshKey(k => k + 1); }}
          socraticLevel={socraticLevel}
          onSocraticToggle={handleSocraticModeChange}
          autoRead={autoRead}
          onAutoReadToggle={() => setAutoRead(!autoRead)}
          currentProfileId={currentProfileId}
          currentProfileEdition={currentProfile?.edition || '人教版'}
          onEditionChange={handleEditionChange}
          backendUrl={backendUrl}
          onSaveBackendUrl={setBackendUrl}
          apiToken={apiToken}
          onSaveApiToken={setApiToken}
          onOpenAddProfile={() => {
            setShowSettings(false);
            setShowAddProfile(true);
          }}
          onOpenMembership={() => setShowMembership(true)}
          onOpenAdminConsole={handleOpenAdminConsole}
          onOpenStats={() => setShowStats(true)}
          onOpenWeeklyReport={handleOpenWeeklyReport}
        />
      )}
      {showAdminConsole && (
        <AdminConsoleModal
          isOpen={showAdminConsole}
          onClose={() => setShowAdminConsole(false)}
          backendUrl={backendUrl}
          onSaveBackendUrl={setBackendUrl}
          apiToken={apiToken}
          onSaveApiToken={setApiToken}
        />
      )}

      {/* Weekly Report Modal */}
      {showReportModal && (
        <WeeklyReportModal
          isOpen={showReportModal}
          onClose={() => setShowReportModal(false)}
          reportLoading={reportLoading}
          reportData={reportData}
          reportError={reportError}
          onRetry={handleOpenWeeklyReport}
          onOpenSettings={() => {
            setShowReportModal(false);
            setShowSettings(true);
          }}
        />
      )}

      {showKnowledgeTest && (
        <KnowledgeTest
          onClose={() => setShowKnowledgeTest(false)}
          currentProfileId={currentProfileId}
          currentGrade={currentProfile?.grade || '7_up'}
          selectedSubject={selectedSubject}
          currentEdition={currentProfile?.edition || '人教版'}
          authFetch={authFetch}
        />
      )}
      {/* 隐私协议同意后再展示新手引导，彻底杜绝首访双层弹窗叠放 */}
      {!showPrivacyConsent && showOnboarding && <OnboardingGuide language={language} onClose={() => setShowOnboarding(false)} />}

      {/* 沉浸式演练草稿纸与白板 */}
      {showScratchpad && (
        <ScratchpadModal
          isOpen={showScratchpad}
          onClose={() => setShowScratchpad(false)}
          onSendToTutor={handleSendScratchpad}
        />
      )}

      {/* 名师面对面主动语音设问与递麦光环 */}
      {voiceDialogueOpen && (
        <VoiceDialogueOverlay
          isOpen={voiceDialogueOpen}
          mode={voiceDialogueMode}
          studentName={currentProfile?.name || '同学'}
          currentQuestionText={currentFocusQuestion}
          liveSpokenText={liveSpokenText}
          countdownSeconds={15}
          onInterrupt={(reason) => {
            if (reason === 'max_duration' || reason === 'timeout') {
              const hasActiveRecording = Boolean(
                liveTranscriptRef.current?.trim() ||
                (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording')
              );
              if (hasActiveRecording) {
                // 连续口述满 15 秒时优雅截断并转写提交，绝不误杀无流式 STT 用户的整段发言
                stopVoiceRecording(true, false);
                return;
              }
              stopVoiceRecording(false, true);
              setVoiceDialogueOpen(false);
              showToast('未检测到语音输入，已收起麦克风，随时可点击重新说话', 'info', 2500);
              return;
            }
            if (voiceDialogueMode === 'speaking') {
              interruptSpeech();
              setVoiceDialogueMode('listening');
              startVoiceRecording(true);
            } else if (voiceDialogueMode === 'listening') {
              stopVoiceRecording(true, false);
            }
          }}
          onSubmitSpokenText={(spokenText) => {
            const cleaned = String(spokenText || '').trim();
            stopVoiceRecording(false, true);
            if (cleaned) {
              setVoiceDialogueMode('processing');
              handleSubmit(null, cleaned, null, true);
            } else {
              setVoiceDialogueOpen(false);
            }
          }}
          onCancel={() => {
            interruptSpeech();
            stopVoiceRecording(false, true);
            setVoiceDialogueOpen(false);
          }}
        />
      )}

      {/* 宏观高阶进阶模态框：全部采用条件按需挂载 + 懒加载 */}
      {showPrintModal && (
        <A4PrintModal
          isOpen={showPrintModal}
          onClose={() => setShowPrintModal(false)}
          profileId={currentProfileId || 'default'}
          studentName={currentProfile?.name || '同学'}
          grade={currentProfile?.grade || '8_up'}
          subject={selectedSubject || '数学'}
        />
      )}

      {showRoadmap && (
        <CampaignRoadmapModal
          isOpen={showRoadmap}
          onClose={() => setShowRoadmap(false)}
          currentProfileId={currentProfileId}
          grade={currentProfile?.grade || '7_up'}
          subject={selectedSubject || '数学'}
          studentName={currentProfile?.name || '同学'}
        />
      )}

      {showParentMemo && (
        <ParentMemoModal
          isOpen={showParentMemo}
          onClose={() => setShowParentMemo(false)}
          currentProfileId={currentProfileId}
          grade={currentProfile?.grade || '7_up'}
          subject={selectedSubject || '数学'}
          studentName={currentProfile?.name || '同学'}
        />
      )}

      {showBatchGrade && (
        <HomeworkBatchModal
          isOpen={showBatchGrade}
          onClose={() => setShowBatchGrade(false)}
          currentProfileId={currentProfileId}
          grade={currentProfile?.grade || '7_up'}
          subject={selectedSubject || '数学'}
          studentName={currentProfile?.name || '同学'}
          onReviewMistakes={() => setShowMistakes(true)}
          onStartSocraticTutoring={handleStartSocraticTutoring}
          onOpenSettings={() => { setShowBatchGrade(false); setShowSettings(true); }}
        />
      )}

      {showGamification && (
        <GamificationBadgeModal
          isOpen={showGamification}
          onClose={() => setShowGamification(false)}
          currentProfileId={currentProfileId}
          currentGrade={currentProfile?.grade || '7_up'}
          studentName={currentProfile?.name || '同学'}
          onOpenStreakCalendar={() => setShowStreakModal(true)}
        />
      )}

      {showStreakModal && (
        <StreakModal
          isOpen={showStreakModal}
          onClose={() => setShowStreakModal(false)}
        />
      )}

      {showManipulatives && (
        <PrimaryVisualManipulatives
          isOpen={showManipulatives}
          currentGrade={currentProfile?.grade || '2_up'}
          onClose={() => setShowManipulatives(false)}
          onApplyToChat={handleApplyWorkshopToChat}
        />
      )}

      {showGeometrySandbox && (
        <DynamicGeometrySandbox
          isOpen={showGeometrySandbox}
          onClose={() => setShowGeometrySandbox(false)}
          currentGrade={currentProfile?.grade || '7_up'}
          onApplyToChat={handleApplyWorkshopToChat}
        />
      )}

      {showCropper && (
        <SmartPhotoCropperModal
          isOpen={showCropper}
          imageFile={photoToCrop}
          onConfirm={handleCropperConfirm}
          onClose={() => {
            setShowCropper(false);
            setPhotoToCrop(null);
          }}
        />
      )}

      <PrivacyConsentModal
        isOpen={showPrivacyConsent}
        onAccept={() => setShowPrivacyConsent(false)}
      />

      {showFormulaModal && (
        <FormulaHandbookModal
          isOpen={showFormulaModal}
          onClose={() => setShowFormulaModal(false)}
          defaultSubject={selectedSubject || '数学'}
          currentGrade={currentProfile?.grade || '7_up'}
          onInsertFormula={handleInsertFormula}
        />
      )}

      {showMentalMathModal && (
        <DailyMentalMathModal
          isOpen={showMentalMathModal}
          onClose={() => setShowMentalMathModal(false)}
          currentGrade={currentProfile?.grade || '3_up'}
          onAwardExp={handleAwardExp}
        />
      )}

      {showStepScratchpad && (
        <StepByStepMathScratchpad
          isOpen={showStepScratchpad}
          initialEquation={stepScratchpadEq}
          grade={currentProfile?.grade || '7_up'}
          onClose={() => setShowStepScratchpad(false)}
          onApplyToChat={handleApplyWorkshopToChat}
        />
      )}

      {showPhysicsSimulator && (
        <PhysicsSimulatorsModal
          isOpen={showPhysicsSimulator}
          onClose={() => setShowPhysicsSimulator(false)}
          currentGrade={currentProfile?.grade || '8_up'}
          onApplyToChat={handleApplyWorkshopToChat}
        />
      )}

      {showEssayModal && (
        <EssayUpgraderModal
          isOpen={showEssayModal}
          onClose={() => setShowEssayModal(false)}
          currentGrade={currentProfile?.grade || '7_up'}
          onApplyToChat={handleApplyWorkshopToChat}
          onOpenSettings={() => { setShowEssayModal(false); setShowSettings(true); }}
        />
      )}

      {showChemistryModal && (
        <ChemistryLabModal
          isOpen={showChemistryModal}
          onClose={() => setShowChemistryModal(false)}
          currentGrade={currentProfile?.grade || '9_up'}
          onApplyToChat={handleApplyWorkshopToChat}
        />
      )}

      {showEnglishRolePlay && (
        <EnglishRolePlayModal
          isOpen={showEnglishRolePlay}
          onClose={() => setShowEnglishRolePlay(false)}
          currentGrade={currentProfile?.grade || '7_up'}
          onApplyToChat={handleApplyWorkshopToChat}
          onOpenSettings={() => { setShowEnglishRolePlay(false); setShowSettings(true); }}
        />
      )}

      {showDailyCard && (() => {
        // 仅汇总当日真实互动（timestamp 属于今天），且弹窗内自动拉取后端全科日汇总防止切科归零
        const todayDateStr = new Date().toLocaleDateString('zh-CN');
        const todayUserMsgs = messages.filter(m => {
          if (m.role !== 'user' || !m.text || !m.text.trim()) return false;
          if (!m.timestamp) return true;
          try {
            return new Date(m.timestamp).toLocaleDateString('zh-CN') === todayDateStr;
          } catch {
            return true;
          }
        });
        const userTurns = todayUserMsgs.length;
        const realMinutes = userTurns > 0 ? Math.max(userTurns * 3, 3) : 0;
        const recentTopics = todayUserMsgs
          .slice(-3)
          .map(m => m.text.replace(/\[ACTION_[A-Z0-9_]+\]\s*/g, '').trim().slice(0, 42))
          .filter(Boolean);
        const storedFeynmanStars = parseInt(localStorage.getItem(`ai_tutor_feynman_stars_${currentProfileId || 'default'}`) || '0', 10) || 0;
        return (
          <DailyAchievementCardModal
            isOpen={showDailyCard}
            onClose={() => setShowDailyCard(false)}
            profileId={currentProfileId || 'default'}
            studentName={currentProfile?.name || '同学'}
            currentGrade={currentProfile?.grade || '7_up'}
            subject={selectedSubject || '数学'}
            studyMinutes={realMinutes}
            masteredCount={userTurns}
            feynmanStars={storedFeynmanStars}
            recentTopics={recentTopics}
          />
        );
      })()}

      {showEyeCare && (
        <EyeCareTimerModal
          isOpen={showEyeCare}
          onClose={() => setShowEyeCare(false)}
          onToggleEink={toggleEinkMode}
          useGlobalStore
        />
      )}

      {showPrerequisiteTrace && (
        <PrerequisiteTraceModal
          isOpen={showPrerequisiteTrace}
          onClose={() => setShowPrerequisiteTrace(false)}
          initialTopic={traceTargetTopic}
          initialSubject={selectedSubject || '数学'}
          initialGrade={currentProfile?.grade || '7_up'}
          onAskTutor={(prompt) => {
            setShowPrerequisiteTrace(false);
            handleSubmit(null, prompt);
            showToast('🚀 已将先修基石攻坚问题直接发给 AI 名师，正在为您拆解...', 'info');
          }}
        />
      )}
      </Suspense>
      </ModalBoundary>

      <InputBar
        input={input} setInput={setInput} draftRef={inputDraftRef}
        isLoading={isLoading} onStopGenerating={handleStopGenerating} isListening={isListening}
        previewImage={previewImage} fileInputRef={fileInputRef}
        onSubmit={handleSubmit} onToggleVoice={toggleVoice}
        onImageSelect={handleImageSelect} onClearImage={clearImage}
        autoRead={autoRead} setAutoRead={setAutoRead}
        isSpeaking={isSpeaking}
        onInterruptSpeech={interruptSpeech}
        onOpenScratchpad={() => setShowScratchpad(true)}
        onOpenBatchGrade={() => setShowBatchGrade(true)}
        onOpenFormulaHandbook={() => setShowFormulaModal(true)}
        onOpenStepScratchpad={() => {
          setStepScratchpadEq(getGradeDefaultEquation(currentProfile?.grade));
          setShowStepScratchpad(true);
        }}
        onOpenPhysicsSimulator={() => setShowPhysicsSimulator(true)}
        onOpenEssay={() => setShowEssayModal(true)}
        onOpenChemistry={() => setShowChemistryModal(true)}
        onOpenEnglishRolePlay={() => setShowEnglishRolePlay(true)}
        onOpenDailyCard={() => setShowDailyCard(true)}
        onOpenEyeCare={handleOpenEyeCare}
        onOpenPrerequisiteTrace={() => handleOpenPrerequisiteTrace(null)}
        onOpenVoiceCompanion={handleOpenVoiceCompanion}
        isFeynmanMode={isFeynmanMode}
        onToggleFeynmanMode={toggleFeynmanMode}
        hasActiveChat={messages.length > 0 && !viewDashboard}
      />

      {/* 现代移动端渐隐 Toast 状态提示（置于顶部安全最上层，绝不遮挡「返回今日看板」条与悬浮语音窗） */}
      {toast && (
        <div role="status" aria-live="polite" style={{
          position: 'fixed',
          top: 'calc(env(safe-area-inset-top, 0px) + 12px)',
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 100000,
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          padding: '8px 16px',
          borderRadius: '24px',
          maxWidth: 'calc(100vw - 24px)',
          boxSizing: 'border-box',
          background: toast.type === 'error'
            ? 'linear-gradient(135deg, rgba(239, 68, 68, 0.96), rgba(185, 28, 28, 0.96))'
            : toast.type === 'success'
              ? 'linear-gradient(135deg, rgba(16, 185, 129, 0.96), rgba(5, 150, 105, 0.96))'
              : 'linear-gradient(135deg, rgba(30, 41, 59, 0.96), rgba(15, 23, 42, 0.96))',
          color: '#ffffff',
          boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.5), 0 0 15px rgba(255, 255, 255, 0.1)',
          backdropFilter: 'blur(12px)',
          border: '1px solid rgba(255, 255, 255, 0.2)',
          fontSize: '0.84rem',
          lineHeight: 1.35,
          fontWeight: 600,
          pointerEvents: 'none'
        }}>
          {!/^\s*[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(String(toast.message || '')) && (
            <span>{toast.type === 'error' ? '❌' : toast.type === 'success' ? '✅' : '💡'}</span>
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* 错题归档快速错因标签选择浮条（置于底栏与快捷条上方，绝不遮挡输入操作） */}
      {mistakeTagPrompt && (
        <div className="mistake-tag-prompt-bar" style={{
          position: 'fixed',
          bottom: 'calc(env(safe-area-inset-bottom, 0px) + 148px)',
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 1100,
          background: 'rgba(15, 23, 42, 0.95)',
          border: '1px solid rgba(59, 130, 246, 0.4)',
          borderRadius: '16px',
          padding: '10px 14px',
          boxShadow: '0 12px 30px rgba(0, 0, 0, 0.6)',
          backdropFilter: 'blur(12px)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '8px',
          maxWidth: '92%',
          width: 'min(380px, calc(100vw - 24px))'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
            <span style={{ fontSize: '0.8rem', color: '#93c5fd', fontWeight: 600 }}>
              🏷️ 请选择本题错因（自动分类错题本）：
            </span>
            <button
              type="button"
              onClick={() => setMistakeTagPrompt(null)}
              style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer', fontSize: '0.9rem' }}
            >
              ✕
            </button>
          </div>
          <div style={{ display: 'flex', gap: '6px', width: '100%', flexWrap: 'wrap' }}>
            {[
              { tag: '计算粗心', icon: '🟡', bg: 'rgba(245, 158, 11, 0.16)', border: 'rgba(245, 158, 11, 0.4)', color: '#fcd34d' },
              { tag: '审题不清', icon: '🔵', bg: 'rgba(59, 130, 246, 0.16)', border: 'rgba(59, 130, 246, 0.4)', color: '#93c5fd' },
              { tag: '公式遗忘', icon: '🟣', bg: 'rgba(139, 92, 246, 0.16)', border: 'rgba(139, 92, 246, 0.4)', color: '#c4b5fd' },
              { tag: '概念盲区', icon: '🔴', bg: 'rgba(239, 68, 68, 0.16)', border: 'rgba(239, 68, 68, 0.4)', color: '#fca5a5' }
            ].map((item) => (
              <button
                key={item.tag}
                type="button"
                onClick={() => handleSelectMistakeReason(mistakeTagPrompt.id, item.tag, mistakeTagPrompt.profileId)}
                style={{
                  flex: '1 1 44%',
                  padding: '6px 8px',
                  borderRadius: '8px',
                  background: item.bg,
                  border: `1px solid ${item.border}`,
                  color: item.color,
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                {item.icon} {item.tag}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  const urlParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const isParentRemoteView = urlParams && (urlParams.has('parent_view') || (urlParams.has('token') && !urlParams.has('admin')));

  if (isParentRemoteView) {
    return (
      <ErrorBoundary>
        <Suspense fallback={null}>
          <ParentRemoteDashboard token={urlParams.get('token')} />
        </Suspense>
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <AppProvider><AppInner /></AppProvider>
    </ErrorBoundary>
  );
}
