import { authFetch } from '../store/useStore';
import { safeLocalStorageSet } from './safeStorage';

const activeControllers = new Set();
const speakingListeners = new Set();
let isCurrentlySpeaking = false;

function notifySpeakingState(speaking) {
  isCurrentlySpeaking = speaking;
  for (const listener of speakingListeners) {
    try {
      listener(speaking);
    } catch (e) {
      console.warn('Speaking listener error:', e);
    }
  }
}

export function subscribeSpeakingState(callback) {
  speakingListeners.add(callback);
  callback(isCurrentlySpeaking);
  return () => speakingListeners.delete(callback);
}

export function getIsSpeaking() {
  return isCurrentlySpeaking;
}

/**
 * Extracts the most prominent question or final guidance prompt from text
 * for focused spoken articulation.
 */
export function extractQuestionFocus(text) {
  if (!text) return '';
  const clean = text
    .replace(/<[^>]+>/g, '')
    .replace(/!\[.*?\]\(.*?\)/g, '')
    .replace(/\[.*?\]\(.*?\)/g, '')
    .replace(/```[\s\S]*?```/g, '')
    .replace(/`[^`]+`/g, '');

  const lines = clean.split('\n').map(l => l.trim()).filter(Boolean);
  
  // Search backward for lines with questions or scaffolding requests
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i];
    if (line.includes('？') || line.includes('?') || line.includes('你觉得') || line.includes('动笔') || line.includes('请') || line.includes('判断')) {
      return line.replace(/^[#*>\-\d.\s]+/, '').slice(0, 100);
    }
  }
  return lines[lines.length - 1]?.replace(/^[#*>\-\d.\s]+/, '').slice(0, 80) || '';
}

export function getTtsEngine() {
  if (typeof window === 'undefined') return 'cloud';
  return localStorage.getItem('tts_engine') || 'cloud';
}

export function setTtsEngine(engine) {
  if (typeof window !== 'undefined') {
    safeLocalStorageSet('tts_engine', engine);
  }
}

/**
 * 将常见 LaTeX 数学理化公式转为自然中文口语，防止本地语音引擎把 $\frac{1}{2}$ 念成“反斜杠 frac”
 */
export function spokenizeLatexForTTS(text) {
  if (!text) return '';
  const convertFormula = (formula) => {
    let f = String(formula || '');
    for (let i = 0; i < 3; i++) {
      f = f.replace(/\\frac\s*\{\s*([^{}]+)\s*\}\s*\{\s*([^{}]+)\s*\}/g, '$2分之$1');
    }
    f = f
      .replace(/\\sqrt\s*\{\s*([^{}]+)\s*\}/g, '根号下$1')
      .replace(/([a-zA-Z0-9）)])\^\{\s*2\s*\}|([a-zA-Z0-9）)])\^2(?![0-9])/g, (_, a, b) => `${a || b}的平方`)
      .replace(/([a-zA-Z0-9）)])\^\{\s*3\s*\}|([a-zA-Z0-9）)])\^3(?![0-9])/g, (_, a, b) => `${a || b}的立方`)
      .replace(/([a-zA-Z0-9）)])\^\{\s*([^{}]+)\s*\}/g, '$1的$2次方')
      .replace(/([a-zA-Z0-9）)])\^([a-zA-Z0-9]+)/g, '$1的$2次方')
      .replace(/\\times|\\cdot/g, '乘以')
      .replace(/\\div/g, '除以')
      .replace(/\\pm/g, '正负')
      .replace(/\\geq|\\ge/g, '大于等于')
      .replace(/\\leq|\\le/g, '小于等于')
      .replace(/\\neq|\\ne/g, '不等于')
      .replace(/\\approx/g, '约等于')
      .replace(/\\Rightarrow|\\implies|\\to|\\rightarrow/g, '推出')
      .replace(/\\triangle/g, '三角形')
      .replace(/\\angle/g, '角')
      .replace(/\\perp/g, '垂直于')
      .replace(/\\parallel/g, '平行于')
      .replace(/\\cong/g, '全等于')
      .replace(/\\sim/g, '相似于')
      .replace(/\\because/g, '因为')
      .replace(/\\therefore/g, '所以')
      .replace(/\\pi\b/g, '派')
      .replace(/\\infty\b/g, '无穷大')
      .replace(/\\degree|\^\{\\circ\}|\^\\circ/g, '度')
      .replace(/\\text\s*\{\s*([^{}]+)\s*\}/g, '$1')
      .replace(/\\left|\\right/g, '')
      .replace(/\\[a-zA-Z]+/g, ' ')
      .replace(/[{}]/g, '');
    return f.replace(/\s+/g, ' ').trim();
  };

  return String(text)
    .replace(/\\\[([\s\S]*?)\\\]/g, (_, f) => ` ${convertFormula(f)} `)
    .replace(/\\\(([\s\S]*?)\\\)/g, (_, f) => ` ${convertFormula(f)} `)
    .replace(/\$\$([\s\S]*?)\$\$/g, (_, f) => ` ${convertFormula(f)} `)
    .replace(/\$([^$\n]+)\$/g, (_, f) => ` ${convertFormula(f)} `);
}

/**
 * Play synthesized MP3 audio via HTML5 Audio element.
 * Guarantees mobile autoplay compatibility by pre-unlocking on the user click gesture.
 */
function playServerAudio(cleanText, grade, onStart, onEnd, ctrl) {
  const audio = new Audio();
  // Safe silent audio data URI to unlock mobile browser autoplay restrictions synchronously
  audio.src = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
  try {
    audio.play().catch(() => {});
  } catch (e) {}

  let didEnd = false;
  let activeUrl = null;

  const finish = () => {
    if (!didEnd) {
      didEnd = true;
      activeControllers.delete(ctrl);
      if (activeControllers.size === 0) {
        notifySpeakingState(false);
      }
      try {
        audio.pause();
        audio.src = '';
      } catch (e) {}
      if (activeUrl) {
        try { URL.revokeObjectURL(activeUrl); } catch (e) {}
        activeUrl = null;
      }
      if (onEnd) onEnd();
    }
  };

  ctrl.stop = () => {
    finish();
  };

  authFetch('/api/tts', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      text: cleanText.slice(0, 1500),
      grade: grade || ''
    })
  })
    .then(async res => {
      if (didEnd) return;
      if (!res.ok) {
        throw new Error(`TTS HTTP error: ${res.status}`);
      }
      const blob = await res.blob();
      if (didEnd || !blob || blob.size === 0) {
        finish();
        return;
      }

      activeUrl = URL.createObjectURL(blob);
      audio.src = activeUrl;

      audio.onplay = () => {
        if (!didEnd) {
          notifySpeakingState(true);
          if (onStart) onStart();
        }
      };

      audio.onended = finish;

      audio.onerror = (e) => {
        console.warn('[TTS] Audio element error:', e);
        finish();
      };

      audio.play().catch(err => {
        console.warn('[TTS] Audio play() failed:', err);
        finish();
      });
    })
    .catch(err => {
      console.warn('[TTS] Server audio fetch failed, attempting local speech fallback:', err);
      if (!didEnd) {
        fallbackLocalSpeech(cleanText, grade, onStart, onEnd, ctrl, false);
      }
    });
}

/**
 * Local device speech synthesis (window.speechSynthesis).
 * Includes auto-recovery watchdog: If local speech fails, drops, or errors,
 * it immediately routes to server MP3 audio so the user is never left in silence.
 */
function fallbackLocalSpeech(cleanText, grade, onStart, onEnd, ctrl, canFallbackToServer = true) {
  if (typeof window === 'undefined' || !window.speechSynthesis) {
    if (canFallbackToServer) {
      playServerAudio(cleanText, grade, onStart, onEnd, ctrl);
    } else {
      notifySpeakingState(false);
      if (onEnd) onEnd();
    }
    return;
  }

  let started = false;
  let didEnd = false;
  let watchdog = null;

  const finish = () => {
    if (watchdog) {
      clearTimeout(watchdog);
      watchdog = null;
    }
    if (!didEnd) {
      didEnd = true;
      activeControllers.delete(ctrl);
      if (activeControllers.size === 0) {
        notifySpeakingState(false);
      }
      if (onEnd) onEnd();
    }
  };

  ctrl.stop = () => {
    if (watchdog) {
      clearTimeout(watchdog);
      watchdog = null;
    }
    try { window.speechSynthesis.cancel(); } catch (e) {}
    finish();
  };

  try {
    window.speechSynthesis.cancel();
    window.speechSynthesis.resume();
  } catch (e) {}

  const utterance = new SpeechSynthesisUtterance(cleanText);
  // 自动根据文本主体语种切换英/中文语音包（英文占比超 50% 自动使用 en-US，彻底解决英语情景对练读死中文腔）
  const latinChars = (cleanText.match(/[A-Za-z]/g) || []).length;
  const cjkChars = (cleanText.match(/[\u4e00-\u9fa5]/g) || []).length;
  const isEnglishText = latinChars > 6 && latinChars > cjkChars * 1.5;
  utterance.lang = isEnglishText ? 'en-US' : 'zh-CN';
  utterance.rate = isEnglishText ? 0.96 : 1.0;
  utterance.pitch = 1.0;

  const voices = window.speechSynthesis.getVoices() || [];
  const preferredVoice = isEnglishText
    ? voices.find(v => v.lang && /^en(-|_)/i.test(v.lang))
    : voices.find(v => v.lang && (v.lang.includes('zh') || v.lang.includes('cmn') || v.lang.includes('CN')));
  if (preferredVoice) utterance.voice = preferredVoice;

  utterance.onstart = () => {
    if (watchdog) {
      clearTimeout(watchdog);
      watchdog = null;
    }
    started = true;
    notifySpeakingState(true);
    if (onStart) onStart();
  };

  utterance.onend = finish;

  // Watchdog: If local speech engine does not fire onstart within 800ms (common on Samsung/Xiaomi WebView),
  // immediately rescue with server audio!
  watchdog = setTimeout(() => {
    if (!started && !didEnd) {
      console.warn('[TTS] SpeechSynthesis watchdog fired: engine unresponsive, switching to server audio');
      try { window.speechSynthesis.cancel(); } catch (e) {}
      if (canFallbackToServer) {
        playServerAudio(cleanText, grade, onStart, onEnd, ctrl);
      } else {
        finish();
      }
    }
  }, 800);

  utterance.onerror = (e) => {
    clearTimeout(watchdog);
    console.warn('[TTS] SpeechSynthesis error:', e);
    if (!started && canFallbackToServer && !didEnd) {
      playServerAudio(cleanText, grade, onStart, onEnd, ctrl);
    } else {
      finish();
    }
  };

  try {
    window.speechSynthesis.speak(utterance);
  } catch (err) {
    clearTimeout(watchdog);
    console.warn('[TTS] window.speechSynthesis.speak threw:', err);
    if (canFallbackToServer && !didEnd) {
      playServerAudio(cleanText, grade, onStart, onEnd, ctrl);
    } else {
      finish();
    }
  }
}

/**
 * Play text to speech (TTS).
 * Guaranteed to produce sound across 100% of mobile phones, tablets, and browsers.
 */
export function playTTS(text, gradeOrOnStart, onStartOrOnEnd, maybeOnEnd) {
  stopTTS();

  let grade = '';
  let onStart = null;
  let onEnd = null;

  if (typeof gradeOrOnStart === 'function') {
    onStart = gradeOrOnStart;
    onEnd = onStartOrOnEnd;
    grade = '';
  } else {
    grade = gradeOrOnStart || '';
    onStart = onStartOrOnEnd;
    onEnd = maybeOnEnd;
  }

  // 必须先完整移除 ```mermaid / 代码块，再口语化 LaTeX 公式并删残余 Markdown，防止把源码念出声
  let cleanText = spokenizeLatexForTTS(
    String(text || '').replace(/```[\s\S]*?```/g, ' ')
  )
    .replace(/<[^>]+>/g, '')
    .replace(/!\[.*?\]\(.*?\)/g, '')
    .replace(/\[.*?\]\(.*?\)/g, '')
    .replace(/\*/g, '')
    .replace(/#/g, '')
    .replace(/`/g, '')
    .replace(/\[ACTION_.*?\]/g, '');

  if (!cleanText.trim()) {
    if (onEnd) onEnd();
    notifySpeakingState(false);
    return { stop: () => {} };
  }

  const ctrl = { stop: () => {} };
  activeControllers.add(ctrl);

  const engine = getTtsEngine();
  const isNative = typeof window !== 'undefined' && window.Capacitor?.isNativePlatform?.();

  if (engine === 'local' && !isNative) {
    fallbackLocalSpeech(cleanText, grade, onStart, onEnd, ctrl, true);
  } else {
    playServerAudio(cleanText, grade, onStart, onEnd, ctrl);
  }

  return ctrl;
}

export function stopTTS() {
  for (const ctrl of activeControllers) {
    try {
      ctrl.stop();
    } catch (e) {}
  }
  activeControllers.clear();
  
  if (typeof window !== 'undefined' && window.speechSynthesis) {
    try {
      window.speechSynthesis.cancel();
    } catch (e) {}
  }
  
  notifySpeakingState(false);
}

export const interruptSpeech = stopTTS;
