import React, { useState, useRef, useEffect } from 'react';
import { authFetch } from '../store/useStore';
import useModalBehavior from '../hooks/useModalBehavior';

/**
 * EnglishRolePlayModal
 * 1-12 年级全学段真实 AI 英语情景对练与语法精准诊断台
 * - 小学 (1-6)：启蒙交际场景与自然拼读表达
 * - 初中 (7-9)：中考英语听说情景应答与人机对练
 * - 高中 (10-12)：新高考英语思辨对话与学术交流
 * - 全程对接后端 /api/english/roleplay（无可用 AI Key 时明示使用本地基础语法核验，绝不对病句盲打高分，也绝不在麦克风失败时偷填标准答案）
 */
function parseGradeNum(grade) {
  if (!grade) return 7;
  const m = String(grade).match(/^(1[0-2]|[1-9])/);
  return m ? parseInt(m[1], 10) : 7;
}

function getStageScenarios(grade) {
  const num = parseGradeNum(grade);
  if (num >= 10) {
    return {
      stageTitle: '新高考英语思辨情景对练与精准语法诊断',
      stageSubtitle: '真实 AI 外教多轮交锋 · 逐句语法/时态/搭配纠错 · 冲击高考英语高分表达',
      stageExamName: '新高考英语听说与读后续写',
      scenarios: [
        {
          id: 'ai_ethics',
          title: '🤖 科技与 AI 伦理研讨 (AI Ethics Seminar)',
          roleSarah: 'Dr. Sarah (Seminar Chair)',
          roleStudent: 'High School Delegate (高中代表)',
          dialogues: [
            {
              partner: 'Welcome to our youth seminar on AI ethics. In your view, should high school students use generative AI for essay drafting?',
              partnerZh: '欢迎来到青少年 AI 伦理研讨会。在你看来，高中生应该使用生成式 AI 起草作文吗？',
              prompt: 'I believe AI can serve as a brainstorming tool, provided that students keep their own critical thinking.',
              promptZh: '我认为只要学生保持独立批判性思维，AI 可以作为头脑风暴的辅助工具。',
              keywords: ['believe', 'tool', 'critical', 'thinking']
            },
            {
              partner: 'That is a balanced view. How could schools design assignments to encourage originality rather than simple copying?',
              partnerZh: '这是一个很平衡的观点。学校该如何设计作业以鼓励原创而非简单照搬？',
              prompt: 'Teachers could require oral defenses or draft reflections so that we demonstrate genuine understanding.',
              promptZh: '老师可以要求口头答辩或草稿反思，以证明我们真正理解了内容。',
              keywords: ['require', 'oral', 'reflections', 'understanding']
            }
          ]
        },
        {
          id: 'library_research',
          title: '📚 学术图书馆课题查阅 (Academic Research)',
          roleSarah: 'Sarah (Academic Librarian)',
          roleStudent: 'Research Student (课题学生)',
          dialogues: [
            {
              partner: 'Good afternoon! Are you working on your term research paper? What topic are you investigating?',
              partnerZh: '下午好！你在准备学期研究论文吗？你在调研什么主题？',
              prompt: 'Yes, I am looking for peer-reviewed articles on renewable energy and urban sustainability.',
              promptZh: '是的，我正在寻找关于可再生能源与城市可持续发展的同行评审文献。',
              keywords: ['looking', 'articles', 'renewable', 'energy']
            },
            {
              partner: 'We have several recent journals in the digital archive. Would you like guidance on citation formats as well?',
              partnerZh: '数字档案库里有几份最新期刊。你还需要引用格式方面的指导吗？',
              prompt: 'That would be very helpful, especially regarding how to cite online academic sources accurately.',
              promptZh: '那会非常有帮助，尤其是如何准确引用在线学术资料。',
              keywords: ['helpful', 'cite', 'academic', 'sources']
            }
          ]
        }
      ]
    };
  }

  if (num <= 4) {
    const isGrade12 = num <= 2;
    return {
      stageTitle: isGrade12 ? '小学 1-2 年级英语听说启蒙台' : '小学 3-4 年级启蒙英语情景对话台',
      stageSubtitle: '真实外教慢速示范跟读 · 启蒙短句趣味互动 · 自信迈出开口第一步',
      stageExamName: isGrade12 ? '小学 1-2 年级英语听说启蒙' : '小学 3-4 年级启蒙英语口语',
      scenarios: [
        {
          id: 'greet_animals',
          title: '🐼 认识新朋友与动物 (Hello & Animals)',
          roleSarah: 'Miss Sarah (English Teacher)',
          roleStudent: 'Little Friend (小学生)',
          dialogues: [
            {
              partner: 'Hello! Nice to meet you! What is your name?',
              partnerZh: '你好！很高兴认识你！你叫什么名字？',
              prompt: 'Hello! My name is Lily. Nice to meet you too!',
              promptZh: '你好！我叫莉莉。我也很高兴认识你！',
              keywords: ['hello', 'name', 'nice', 'meet']
            },
            {
              partner: 'Look at the zoo! What animal do you like?',
              partnerZh: '看动物园！你喜欢什么小动物呀？',
              prompt: 'I like the cute panda. It is black and white.',
              promptZh: '我喜欢可爱的大熊猫。它是黑白相间的。',
              keywords: ['like', 'panda', 'black', 'white']
            }
          ]
        },
        {
          id: 'schoolbag',
          title: '🎒 我的小书包 (My Schoolbag)',
          roleSarah: 'Sarah (Classmate)',
          roleStudent: 'Primary Student (小学生)',
          dialogues: [
            {
              partner: 'Your schoolbag is so nice! What is in your schoolbag?',
              partnerZh: '你的书包真好看！你书包里有什么？',
              prompt: 'I have a pencil box, a ruler and two storybooks.',
              promptZh: '我有一个铅笔盒、一把尺子和两本故事书。',
              keywords: ['have', 'pencil', 'ruler', 'storybooks']
            }
          ]
        }
      ]
    };
  }

  if (num <= 6) {
    return {
      stageTitle: '小学 5-6 年级英语情景对话与诊断台',
      stageSubtitle: '趣味校园生活互动 · 真实句型拼写检查 · 轻松开口说英语',
      stageExamName: '小学高段英语日常交际口语',
      scenarios: [
        {
          id: 'classroom',
          title: '🏫 校园交朋友 (Making Friends)',
          roleSarah: 'Miss Sarah (English Teacher)',
          roleStudent: 'Primary Student (小学生)',
          dialogues: [
            {
              partner: 'Hello! Nice to meet you! What is your favourite subject at school?',
              partnerZh: '你好！很高兴认识你！你在学校最喜欢什么科目？',
              prompt: 'Nice to meet you too! My favourite subject is English.',
              promptZh: '我也很高兴认识你！我最喜欢的科目是英语。',
              keywords: ['nice', 'meet', 'favourite', 'english']
            },
            {
              partner: 'Wonderful! What do you usually do after school?',
              partnerZh: '太棒了！你放学后通常做什么呢？',
              prompt: 'I usually read storybooks and play football with my friends.',
              promptZh: '我通常读故事书并和朋友们踢足球。',
              keywords: ['usually', 'read', 'play', 'friends']
            }
          ]
        },
        {
          id: 'fruit_shop',
          title: '🍎 水果店购物 (At the Fruit Shop)',
          roleSarah: 'Sarah (Shopkeeper)',
          roleStudent: 'Little Customer (小顾客)',
          dialogues: [
            {
              partner: 'Welcome to my fruit shop! What would you like today?',
              partnerZh: '欢迎来到我的水果店！今天想买点什么？',
              prompt: 'I would like three red apples and two bananas, please.',
              promptZh: '请给我三个红苹果和两根香蕉。',
              keywords: ['would', 'like', 'apples', 'bananas']
            }
          ]
        }
      ]
    };
  }

  return {
    stageTitle: '中考英语听说情景对练与语法精准诊断',
    stageSubtitle: '真实 AI 情景应答 · 语法/时态/主谓一致核验 · 突破中考人机听说高分',
    stageExamName: '中考英语听说人机对话',
    scenarios: [
      {
        id: 'library',
        title: '📚 图书馆借书与查阅 (At the Library)',
        roleSarah: 'Librarian (图书管理员)',
        roleStudent: 'Student Reader (借阅学生)',
        dialogues: [
          {
            partner: 'Good afternoon! Welcome to the school library. How can I help you today?',
            partnerZh: '下午好！欢迎来到校图书馆，今天有什么我可以帮你的吗？',
            prompt: 'Excuse me, I am looking for a book about world history.',
            promptZh: '打扰一下，我正在找一本关于世界历史的书。',
            keywords: ['excuse', 'looking', 'world', 'history']
          },
          {
            partner: 'World history is on the second floor, Section B. How long would you like to borrow it?',
            partnerZh: '世界历史类书籍在二楼B区。你想借多长时间呢？',
            prompt: 'Can I keep it for two weeks? I need it for my project.',
            promptZh: '我可以借两周吗？我的课程课题需要它。',
            keywords: ['keep', 'weeks', 'need', 'project']
          }
        ]
      },
      {
        id: 'directions',
        title: '🗺️ 校园问路与指引 (Asking for Directions)',
        roleSarah: 'Sarah (School Guide)',
        roleStudent: 'New Student (新生)',
        dialogues: [
          {
            partner: 'Hi there! You look a bit lost. Are you looking for a specific classroom?',
            partnerZh: '嗨！你看上去有点迷路了，你在找具体的某间教室吗？',
            prompt: 'Pardon me, could you please tell me where the science lab is?',
            promptZh: '打扰一下，请问你能告诉我科学实验室在哪里吗？',
            keywords: ['pardon', 'please', 'where', 'science', 'lab']
          },
          {
            partner: 'Just walk straight past the playground and turn left at the art building. It is on the third floor!',
            partnerZh: '直走穿过操场，在艺术楼左拐，就在三楼！',
            prompt: 'Thank you so much for your kind help! Have a great day!',
            promptZh: '太感谢你的热心帮助了！祝你今天过得愉快！',
            keywords: ['thank', 'kind', 'help', 'great']
          }
        ]
      }
    ]
  };
}

export default function EnglishRolePlayModal({
  isOpen,
  onClose,
  onApplyToChat,
  onOpenSettings,
  currentGrade = '7_up'
}) {
  const stageConfig = getStageScenarios(currentGrade);
  const scenarios = stageConfig.scenarios;

  const [selectedScenarioIdx, setSelectedScenarioIdx] = useState(0);
  const [currentTurn, setCurrentTurn] = useState(0);
  const [studentInput, setStudentInput] = useState('');
  const [evaluation, setEvaluation] = useState(null);
  const [isRecording, setIsRecording] = useState(false);
  const [micError, setMicError] = useState('');
  const [isGenerativeMode, setIsGenerativeMode] = useState(true);
  const [dynamicTurns, setDynamicTurns] = useState([]);
  const [isGeneratingTurn, setIsGeneratingTurn] = useState(false);
  const [speakingKey, setSpeakingKey] = useState('');
  const mediaRecorderRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const autoStopTimerRef = useRef(null);
  const ttsAudioRef = useRef(null);
  const isMountedRef = useRef(true);
  useModalBehavior(isOpen, onClose, { label: 'AI 英语情景口语对练台' });

  const stopEnglishAudio = () => {
    try {
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    } catch {}
    try {
      if (ttsAudioRef.current) {
        ttsAudioRef.current.pause();
        if (ttsAudioRef.current.src && ttsAudioRef.current.src.startsWith('blob:')) {
          URL.revokeObjectURL(ttsAudioRef.current.src);
        }
        ttsAudioRef.current = null;
      }
    } catch {}
    if (isMountedRef.current) setSpeakingKey('');
  };

  /**
   * 播放英语外教示范原声（优先端侧 Web Speech en-US，不可用时无缝回退云端 /api/tts）
   * @param {string} text - 待朗读英文原句
   * @param {string} keyId - 按钮唯一标识（用于切换播放/停止态）
   * @param {number} rate - 语速（1.0 正常 / 0.72 慢速跟读）
   */
  const speakEnglishText = async (text, keyId, rate = 0.96) => {
    const clean = String(text || '').trim();
    if (!clean) return;
    if (speakingKey === keyId) {
      stopEnglishAudio();
      return;
    }
    stopEnglishAudio();
    setSpeakingKey(keyId);

    const isNativeCap = Boolean(typeof window !== 'undefined' && window.Capacitor?.isNativePlatform?.());
    const hasWebSpeech = !isNativeCap && typeof window !== 'undefined' && 'speechSynthesis' in window && typeof window.SpeechSynthesisUtterance === 'function';
    if (hasWebSpeech) {
      try {
        const utter = new window.SpeechSynthesisUtterance(clean);
        utter.lang = 'en-US';
        utter.rate = rate;
        const voices = window.speechSynthesis.getVoices?.() || [];
        const enVoice = voices.find(v => /^en[-_](US|GB)/i.test(v.lang)) || voices.find(v => /^en/i.test(v.lang));
        if (enVoice) utter.voice = enVoice;
        utter.onend = () => { if (isMountedRef.current) setSpeakingKey(''); };
        utter.onerror = () => { if (isMountedRef.current) setSpeakingKey(''); };
        window.speechSynthesis.speak(utter);
        return;
      } catch {}
    }

    // 原生 APK 或无 Web Speech 语音包时回退后端 /api/tts
    try {
      const res = await authFetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: clean,
          voice: 'en-US-JennyNeural',
          rate: rate < 0.85 ? '-25%' : '+0%'
        })
      });
      if (!res.ok) throw new Error('TTS unavailable');
      const blob = await res.blob();
      if (!isMountedRef.current) return;
      const audioUrl = URL.createObjectURL(blob);
      const audio = new Audio(audioUrl);
      audio.playbackRate = rate;
      ttsAudioRef.current = audio;
      audio.onended = () => stopEnglishAudio();
      audio.onerror = () => stopEnglishAudio();
      await audio.play();
    } catch {
      if (isMountedRef.current) {
        setSpeakingKey('');
        setMicError('当前设备未检测到英文朗读语音包，可稍后重试或跟随参考译文跟读。');
      }
    }
  };

  const stopMediaFallback = () => {
    if (autoStopTimerRef.current) {
      clearTimeout(autoStopTimerRef.current);
      autoStopTimerRef.current = null;
    }
    try {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
    } catch {}
    try {
      mediaStreamRef.current?.getTracks?.().forEach(t => t.stop());
    } catch {}
    mediaStreamRef.current = null;
  };

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      stopMediaFallback();
      stopEnglishAudio();
    };
  }, []);

  useEffect(() => {
    if (!isOpen) {
      stopMediaFallback();
      stopEnglishAudio();
      setIsRecording(false);
    }
  }, [isOpen]);

  // 切换年级/档案时自动重置对话进度，防止旧学段题目与点评滞留
  useEffect(() => {
    stopEnglishAudio();
    setSelectedScenarioIdx(0);
    setCurrentTurn(0);
    setDynamicTurns([]);
    setEvaluation(null);
    setStudentInput('');
    setMicError('');
  }, [currentGrade]);

  if (!isOpen) return null;

  const safeIdx = selectedScenarioIdx < scenarios.length ? selectedScenarioIdx : 0;
  const currentScenario = scenarios[safeIdx];
  const activeDialogue = (isGenerativeMode && dynamicTurns.length > 0)
    ? dynamicTurns[dynamicTurns.length - 1]
    : (currentScenario.dialogues[currentTurn] || currentScenario.dialogues[0]);

  const evaluateViaServer = async (rawText, inputMode = 'typed') => {
    const clean = String(rawText || '').trim();
    if (!clean) return;
    setIsGeneratingTurn(true);
    setMicError('');

    try {
      const historyPayload = dynamicTurns.slice(-4).flatMap(t => ([
        ...(t.studentSaid ? [{ role: 'user', text: t.studentSaid }] : []),
        { role: 'partner', text: t.partner }
      ]));

      const res = await authFetch('/api/english/roleplay', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_text: clean,
          scenario_title: currentScenario.title,
          scenario_role: currentScenario.roleSarah,
          grade: currentGrade,
          history: historyPayload
        })
      });

      const payload = await res.json().catch(() => ({}));
      if (!res.ok || !payload.success || !payload.data) {
        throw new Error(payload.error || '英语评估服务暂不可用');
      }

      const d = payload.data;
      const spokenWords = clean.replace(/[^a-zA-Z'\s]/g, '').split(/\s+/).filter(Boolean);
      const hasIssues = Array.isArray(d.grammarIssues) && d.grammarIssues.length > 0;
      const scoredWords = spokenWords.map(w => ({
        word: w,
        status: hasIssues && d.score < 70 ? 'warn' : 'good',
        score: d.score
      }));

      setEvaluation({
        accuracy: d.score,
        modeLabel: inputMode === 'speech' ? '语音识别评估' : '文本语法评估（未录音不虚报发音流畅度）',
        grammarIssues: d.grammarIssues || [],
        correctedText: d.correctedText || '',
        words: scoredWords,
        tip: d.feedback,
        isFallback: Boolean(payload.isFallback || d.isFallback),
        fallbackNotice: payload.fallbackNotice || d.fallbackNotice || ''
      });

      if (isGenerativeMode) {
        setDynamicTurns(prev => [...prev, {
          studentSaid: clean,
          partner: d.reply,
          partnerZh: d.replyCn || '',
          prompt: d.correctedText || 'Continue the dialogue naturally in your own words.',
          promptZh: d.correctedText ? '参考地道改写句' : '请结合对方回应继续用英文自然表达',
          grammarTip: hasIssues ? d.grammarIssues.join(' ') : d.feedback
        }]);
        setCurrentTurn(prev => prev + 1);
        setStudentInput('');
      }
    } catch (err) {
      setMicError(err.message || '网络异常，无法完成英语语法评估，请稍后重试。');
    } finally {
      setIsGeneratingTurn(false);
    }
  };

  const startServerTranscribeFallback = async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setMicError('当前环境不支持麦克风录音，请直接在输入框中键入英文句子提交评估。');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!isMountedRef.current) {
        try { stream.getTracks().forEach(t => t.stop()); } catch {}
        return;
      }
      mediaStreamRef.current = stream;
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '';
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      const chunks = [];
      recorder.ondataavailable = (ev) => { if (ev.data && ev.data.size > 0) chunks.push(ev.data); };
      recorder.onstop = async () => {
        if (autoStopTimerRef.current) {
          clearTimeout(autoStopTimerRef.current);
          autoStopTimerRef.current = null;
        }
        try { stream.getTracks().forEach(t => t.stop()); } catch {}
        mediaStreamRef.current = null;
        if (!isMountedRef.current) return;
        setIsRecording(false);
        if (chunks.length === 0) return;
        const audioBlob = new Blob(chunks, { type: mimeType || 'audio/webm' });
        const fd = new FormData();
        fd.append('audio', audioBlob, 'english_roleplay.webm');
        fd.append('lang', 'en-US');
        try {
          const res = await authFetch('/api/transcribe', { method: 'POST', body: fd });
          const data = await res.json().catch(() => ({}));
          if (!isMountedRef.current) return;
          const text = String(data?.text || data?.transcript || '').trim();
          if (res.ok && text) {
            setStudentInput(text);
            evaluateViaServer(text, 'speech');
          } else {
            setMicError(data?.error || '未能清晰识别英文语音，请靠近麦克风重说或直接输入英文。');
          }
        } catch {
          if (isMountedRef.current) setMicError('语音转写连接波动，请重试或直接输入英文句子提交。');
        }
      };
      mediaRecorderRef.current = recorder;
      setIsRecording(true);
      recorder.start();
      // 最多自动录制 8 秒，避免忘记停止
      if (autoStopTimerRef.current) clearTimeout(autoStopTimerRef.current);
      autoStopTimerRef.current = setTimeout(() => {
        if (mediaRecorderRef.current === recorder && recorder.state === 'recording') {
          try { recorder.stop(); } catch {}
        }
      }, 8000);
    } catch {
      if (isMountedRef.current) {
        setIsRecording(false);
        setMicError('请授予麦克风录音权限，或直接输入英文句子提交评估。');
      }
    }
  };

  const handleSpeechRecognition = () => {
    setMicError('');
    if (isRecording) {
      stopMediaFallback();
      setIsRecording(false);
      return;
    }
    const isNativeAndroid = Boolean(window.Capacitor?.isNativePlatform?.());
    if (isNativeAndroid || !('webkitSpeechRecognition' in window || 'SpeechRecognition' in window)) {
      startServerTranscribeFallback();
      return;
    }

    try {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      const recognition = new SpeechRecognition();
      recognition.lang = 'en-US';
      recognition.continuous = false;
      recognition.interimResults = false;

      setIsRecording(true);
      recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript || '';
        setIsRecording(false);
        if (transcript.trim()) {
          setStudentInput(transcript);
          evaluateViaServer(transcript, 'speech');
        }
      };
      recognition.onerror = () => {
        setIsRecording(false);
        // 浏览器内置识别失败（如国内无 Google 语音服务）时无缝回退云端录音转写
        startServerTranscribeFallback();
      };
      recognition.onend = () => setIsRecording(false);
      recognition.start();
    } catch {
      setIsRecording(false);
      startServerTranscribeFallback();
    }
  };

  const handleNextTurn = () => {
    if (currentTurn + 1 < currentScenario.dialogues.length) {
      setCurrentTurn(prev => prev + 1);
      setStudentInput('');
      setEvaluation(null);
    } else {
      setCurrentTurn(0);
      setStudentInput('');
      setEvaluation(null);
    }
  };

  const handleSendToChat = () => {
    const text = `老师，我在英语情景口语台上演练了【${currentScenario.title}】：\n` +
      `对话上文：${activeDialogue.partner}\n` +
      `我的英文作答："${studentInput || activeDialogue.studentSaid || activeDialogue.prompt}"\n` +
      (evaluation ? `系统评估得分：${evaluation.accuracy} 分（${evaluation.tip}）。\n` : '') +
      `请问老师，针对【${stageConfig.stageExamName}】，如何避免中式英语语法失误，有哪些地道的高分表达替换？`;
    onApplyToChat && onApplyToChat(text);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={stageConfig.stageTitle}
      onClick={(e) => { if (e.target === e.currentTarget && onClose) onClose(); }}
      style={{
        position: 'fixed', inset: 0, width: '100%', height: '100dvh',
        background: 'rgba(15, 23, 42, 0.88)', backdropFilter: 'blur(10px)',
        display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1300,
        padding: '10px', paddingBottom: 'max(10px, env(safe-area-inset-bottom))', boxSizing: 'border-box'
      }}
    >
      <div className="english-roleplay-modal-card" style={{
        background: '#ffffff', borderRadius: '20px', width: '100%', maxWidth: 'min(740px, calc(100vw - 20px))',
        maxHeight: '92dvh', overflow: 'hidden', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.4)',
        display: 'flex', flexDirection: 'column', boxSizing: 'border-box', color: '#1e293b'
      }}>
        {/* Header（flexShrink: 0 锁定在视口顶部，绝不随对话滚动消失） */}
        <div style={{
          background: 'linear-gradient(135deg, #1d4ed8 0%, #1e40af 100%)',
          color: '#ffffff', padding: '14px 18px', flexShrink: 0,
          display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
            <span style={{ fontSize: '1.5rem', flexShrink: 0 }}>🗣️</span>
            <div style={{ minWidth: 0 }}>
              <h3 style={{ margin: 0, fontSize: 'clamp(0.96rem, 3.5vw, 1.18rem)', fontWeight: 800, color: '#ffffff' }}>
                {stageConfig.stageTitle}
              </h3>
              <div style={{ fontSize: '0.78rem', color: '#e0f2fe', marginTop: '2px' }}>
                {stageConfig.stageSubtitle}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭英语情景对练"
            style={{
              background: 'rgba(255,255,255,0.22)', border: '1px solid rgba(255,255,255,0.35)', color: '#ffffff', borderRadius: '10px',
              fontSize: '1.15rem', cursor: 'pointer', minWidth: '40px', minHeight: '40px', flexShrink: 0,
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center'
            }}
          >
            ✕
          </button>
        </div>

        {/* Content Body（独立可滚区，确保顶部关闭按钮始终可见） */}
        <div style={{ padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: '14px', flex: 1, minHeight: 0, overflowY: 'auto' }}>
          {/* Mode Switch & Scenario Selector */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {scenarios.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => { stopEnglishAudio(); setSelectedScenarioIdx(idx); setCurrentTurn(0); setDynamicTurns([]); setEvaluation(null); setStudentInput(''); setMicError(''); }}
                  style={{
                    padding: '7px 12px', borderRadius: '10px', fontSize: '0.82rem', fontWeight: 700, cursor: 'pointer',
                    border: safeIdx === idx ? '2px solid #2563eb' : '1px solid #cbd5e1',
                    background: safeIdx === idx ? '#eff6ff' : '#f8fafc',
                    color: safeIdx === idx ? '#1e40af' : '#475569'
                  }}
                >
                  {s.title}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', background: '#f1f5f9', padding: '3px', borderRadius: '10px' }}>
              <button
                type="button"
                onClick={() => setIsGenerativeMode(false)}
                style={{
                  padding: '5px 10px', borderRadius: '8px', border: 'none', cursor: 'pointer',
                  fontSize: '0.78rem', fontWeight: 700,
                  background: !isGenerativeMode ? '#2563eb' : 'transparent',
                  color: !isGenerativeMode ? '#ffffff' : '#475569'
                }}
              >
                📖 经典剧本跟练
              </button>
              <button
                type="button"
                onClick={() => setIsGenerativeMode(true)}
                style={{
                  padding: '5px 10px', borderRadius: '8px', border: 'none', cursor: 'pointer',
                  fontSize: '0.78rem', fontWeight: 700,
                  background: isGenerativeMode ? '#7c3aed' : 'transparent',
                  color: isGenerativeMode ? '#ffffff' : '#475569'
                }}
              >
                🤖 自由开放对话
              </button>
            </div>
          </div>

          {/* 自由开放对话历史上下文回顾（保留前序交锋，连贯练习不断片） */}
          {isGenerativeMode && dynamicTurns.length > 0 && (
            <div style={{
              background: '#f1f5f9', border: '1px solid #e2e8f0', borderRadius: '12px',
              padding: '10px 12px', maxHeight: '132px', overflowY: 'auto',
              display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.78rem'
            }}>
              <div style={{ fontWeight: 700, color: '#475569', fontSize: '0.74rem' }}>
                📜 本场对话上文记录（已完成 {dynamicTurns.length} 轮）：
              </div>
              <div style={{ color: '#334155' }}>
                <b>{currentScenario.roleSarah}:</b> "{currentScenario.dialogues[0]?.partner}"
              </div>
              {dynamicTurns.slice(0, -1).map((turn, tIdx) => (
                <React.Fragment key={tIdx}>
                  {turn.studentSaid && (
                    <div style={{ color: '#1d4ed8', paddingLeft: '8px' }}>
                      <b>You:</b> "{turn.studentSaid}"
                    </div>
                  )}
                  <div style={{ color: '#334155' }}>
                    <b>{currentScenario.roleSarah}:</b> "{turn.partner}"
                  </div>
                </React.Fragment>
              ))}
              {dynamicTurns[dynamicTurns.length - 1]?.studentSaid && (
                <div style={{ color: '#1d4ed8', paddingLeft: '8px' }}>
                  <b>You (上一句):</b> "{dynamicTurns[dynamicTurns.length - 1].studentSaid}"
                </div>
              )}
            </div>
          )}

          {/* Partner Dialogue Bubble */}
          <div style={{
            background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '14px',
            display: 'flex', gap: '12px', alignItems: 'flex-start'
          }}>
            <div style={{
              width: '40px', height: '40px', borderRadius: '50%', background: '#dbeafe',
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.2rem', flexShrink: 0
            }}>
              👩‍🏫
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px', flexWrap: 'wrap', gap: '6px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <span style={{ fontWeight: 800, color: '#1e3a8a', fontSize: '0.88rem' }}>{currentScenario.roleSarah}</span>
                  <span style={{ fontSize: '0.74rem', color: '#64748b' }}>
                    {isGenerativeMode ? `开放对话 第 ${currentTurn + 1} 轮` : `第 ${currentTurn + 1} / ${currentScenario.dialogues.length} 轮`}
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <button
                    type="button"
                    onClick={() => speakEnglishText(activeDialogue.partner, 'partner_normal', 0.96)}
                    aria-label="播放外教原句发音"
                    style={{
                      background: speakingKey === 'partner_normal' ? '#2563eb' : '#eff6ff',
                      color: speakingKey === 'partner_normal' ? '#ffffff' : '#1d4ed8',
                      border: '1px solid #93c5fd', borderRadius: '8px', padding: '3px 9px',
                      fontSize: '0.74rem', fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap'
                    }}
                  >
                    {speakingKey === 'partner_normal' ? '⏹️ 停止' : '🔊 听发音'}
                  </button>
                  <button
                    type="button"
                    onClick={() => speakEnglishText(activeDialogue.partner, 'partner_slow', 0.72)}
                    aria-label="慢速播放外教原句发音"
                    style={{
                      background: speakingKey === 'partner_slow' ? '#0f766e' : '#f0fdfa',
                      color: speakingKey === 'partner_slow' ? '#ffffff' : '#0f766e',
                      border: '1px solid #99f6e4', borderRadius: '8px', padding: '3px 9px',
                      fontSize: '0.74rem', fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap'
                    }}
                  >
                    {speakingKey === 'partner_slow' ? '⏹️ 停止' : '🐢 慢速'}
                  </button>
                </div>
              </div>
              <div style={{ fontSize: '1rem', color: '#0f172a', fontWeight: 600, lineHeight: '1.5' }}>
                "{activeDialogue.partner}"
              </div>
              {activeDialogue.partnerZh && (
                <div style={{ fontSize: '0.82rem', color: '#475569', marginTop: '4px' }}>
                  💡 译文：{activeDialogue.partnerZh}
                </div>
              )}
            </div>
          </div>

          {/* Student Response Card */}
          <div style={{
            background: '#ffffff', border: '2px dashed #93c5fd', borderRadius: '14px', padding: '14px',
            display: 'flex', flexDirection: 'column', gap: '10px'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
              <span style={{ fontSize: '0.82rem', fontWeight: 800, color: '#1d4ed8' }}>
                🎯 参考表达思路（可先听示范再跟读或自由改写）：
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => speakEnglishText(activeDialogue.prompt, 'prompt_sample', 0.92)}
                  aria-label="试听参考句示范发音"
                  style={{
                    background: speakingKey === 'prompt_sample' ? '#1d4ed8' : '#f8fafc',
                    color: speakingKey === 'prompt_sample' ? '#ffffff' : '#1e40af',
                    border: '1px solid #bfdbfe', padding: '3px 9px', borderRadius: '6px',
                    fontSize: '0.74rem', fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap'
                  }}
                >
                  {speakingKey === 'prompt_sample' ? '⏹️ 停止示范' : '🔊 听参考示范'}
                </button>
                {!isGenerativeMode && (
                  <button
                    type="button"
                    onClick={() => setStudentInput(activeDialogue.prompt)}
                    style={{
                      background: '#eff6ff', color: '#2563eb', border: '1px solid #bfdbfe',
                      padding: '3px 10px', borderRadius: '6px', fontSize: '0.74rem', fontWeight: 700, cursor: 'pointer'
                    }}
                  >
                    📋 填入参考句练习
                  </button>
                )}
              </div>
            </div>

            <div style={{ fontSize: '0.96rem', fontWeight: 700, color: '#0f172a' }}>
              "{activeDialogue.prompt}"
            </div>
            {activeDialogue.promptZh && (
              <div style={{ fontSize: '0.8rem', color: '#475569' }}>
                💡 释义：{activeDialogue.promptZh}
              </div>
            )}

            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap', marginTop: '4px' }}>
              <input
                type="text"
                placeholder="输入你的英文回答（系统将严格诊断语法、时态与冠词搭配）..."
                value={studentInput}
                onChange={e => setStudentInput(e.target.value)}
                onKeyDown={e => {
                  if (e.nativeEvent?.isComposing || e.isComposing || e.keyCode === 229) return;
                  if (e.key === 'Enter' && studentInput.trim() && !isGeneratingTurn) {
                    evaluateViaServer(studentInput, 'typed');
                  }
                }}
                style={{
                  flex: '1 1 220px', minWidth: 0, padding: '10px 12px', borderRadius: '10px', border: '1px solid #cbd5e1',
                  fontSize: '0.9rem', color: '#0f172a', background: '#ffffff'
                }}
              />
              <button
                type="button"
                onClick={handleSpeechRecognition}
                disabled={isGeneratingTurn}
                style={{
                  background: isRecording ? '#ef4444' : 'linear-gradient(135deg, #2563eb, #1d4ed8)',
                  color: '#fff', border: 'none', padding: '10px 14px', borderRadius: '10px',
                  fontWeight: 700, fontSize: '0.84rem', cursor: 'pointer', flexShrink: 0
                }}
              >
                {isRecording ? '⏹️ 录音中...' : '🎙️ 语音输入'}
              </button>
              <button
                type="button"
                onClick={() => evaluateViaServer(studentInput, 'typed')}
                disabled={isGeneratingTurn || !studentInput.trim()}
                style={{
                  background: 'linear-gradient(135deg, #7c3aed, #6d28d9)',
                  color: '#fff', border: 'none', padding: '10px 14px', borderRadius: '10px',
                  fontWeight: 700, fontSize: '0.84rem', cursor: (!studentInput.trim() || isGeneratingTurn) ? 'not-allowed' : 'pointer',
                  opacity: (!studentInput.trim() || isGeneratingTurn) ? 0.6 : 1, flexShrink: 0
                }}
              >
                {isGeneratingTurn ? '⏳ 诊断中...' : '🤖 AI 应答 & 语法诊断'}
              </button>
            </div>

            {micError && (
              <div role="alert" style={{ fontSize: '0.8rem', color: '#b91c1c', background: '#fef2f2', border: '1px solid #fecaca', padding: '8px 12px', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                <span>⚠️ {micError}</span>
                {onOpenSettings && /API Key|密钥|额度|401|403|429|受限/i.test(micError) && (
                  <button
                    type="button"
                    onClick={() => { onClose && onClose(); onOpenSettings(); }}
                    style={{ padding: '4px 10px', borderRadius: '6px', border: 'none', background: '#2563eb', color: '#ffffff', fontSize: '0.76rem', fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' }}
                  >
                    ⚙️ 打开设置配置 API Key
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Evaluation Result */}
          {evaluation && (
            <div style={{
              background: evaluation.accuracy >= 80 ? '#f0fdf4' : '#fffbeb',
              border: `1px solid ${evaluation.accuracy >= 80 ? '#86efac' : '#fcd34d'}`,
              borderRadius: '14px', padding: '14px',
              display: 'flex', flexDirection: 'column', gap: '10px'
            }}>
              {evaluation.isFallback && evaluation.fallbackNotice && (
                <div style={{ fontSize: '0.76rem', color: '#92400e', background: '#fef3c7', border: '1px solid #fde68a', padding: '6px 10px', borderRadius: '8px' }}>
                  ℹ️ {evaluation.fallbackNotice}
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '1.3rem' }}>{evaluation.accuracy >= 80 ? '🌟' : '📝'}</span>
                  <span style={{ fontSize: '1.15rem', fontWeight: 800, color: evaluation.accuracy >= 80 ? '#166534' : '#92400e' }}>
                    综合评分：{evaluation.accuracy} / 100 分
                  </span>
                  <span style={{ background: '#e2e8f0', color: '#334155', padding: '2px 8px', borderRadius: '6px', fontSize: '0.74rem', fontWeight: 600 }}>
                    {evaluation.modeLabel}
                  </span>
                </div>
                {!isGenerativeMode && (
                  <button
                    type="button"
                    onClick={handleNextTurn}
                    style={{
                      background: '#166534', color: '#fff', border: 'none', padding: '6px 12px',
                      borderRadius: '8px', fontSize: '0.78rem', fontWeight: 700, cursor: 'pointer'
                    }}
                  >
                    下一轮 →
                  </button>
                )}
              </div>

              {evaluation.grammarIssues && evaluation.grammarIssues.length > 0 && (
                <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '8px', padding: '10px 12px', fontSize: '0.82rem', color: '#991b1b' }}>
                  <div style={{ fontWeight: 800, marginBottom: '4px' }}>🔍 检出的语法与搭配问题：</div>
                  {evaluation.grammarIssues.map((issue, i) => (
                    <div key={i} style={{ marginTop: '2px' }}>• {issue}</div>
                  ))}
                  {evaluation.correctedText && (
                    <div style={{ marginTop: '6px', color: '#166534', fontWeight: 700 }}>
                      ✅ 建议改写："{evaluation.correctedText}"
                    </div>
                  )}
                </div>
              )}

              <div style={{ fontSize: '0.82rem', color: '#1e293b', background: 'rgba(255,255,255,0.75)', padding: '8px 12px', borderRadius: '8px' }}>
                💡 <b>名师点评：</b>{evaluation.tip}
              </div>
            </div>
          )}

          {/* Action buttons */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
            <button
              type="button"
              onClick={handleSendToChat}
              style={{
                background: 'linear-gradient(135deg, #2563eb, #1d4ed8)', color: '#fff', border: 'none',
                padding: '8px 16px', borderRadius: '10px', fontWeight: 700, fontSize: '0.84rem', cursor: 'pointer'
              }}
            >
              💬 带入课堂请教名师
            </button>
            <button
              type="button"
              onClick={onClose}
              style={{
                background: '#f1f5f9', color: '#475569', border: 'none',
                padding: '8px 18px', borderRadius: '10px', fontWeight: 600, cursor: 'pointer'
              }}
            >
              关闭
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
