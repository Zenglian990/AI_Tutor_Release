import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import remarkGfm from 'remark-gfm';
import rehypeKatex from 'rehype-katex';
import { authFetch } from '../store/useStore';
import { preprocessLatex } from '../utils/math';
import useModalBehavior from '../hooks/useModalBehavior';
import { safeLocalStorageSet } from '../utils/safeStorage';

const FEYNMAN_MD_COMPONENTS = {
  p: ({ children }) => <p style={{ margin: '0 0 6px 0' }}>{children}</p>
};

/**
 * FeynmanReverseTutorModal
 * 费曼以教代学反向伴学台
 * 核心心理机制：角色互换，学生当老师，虚拟同桌“小明”当好学求教的学生
 * 激活学习科学金字塔顶端 90% 知识留存率
 */
function getDefaultFeynmanQuestion(grade = '7_up', subject = '数学') {
  const gStr = String(grade || '7_up').trim();
  const gNum = parseInt(gStr.replace(/\D/g, ''), 10) || 7;
  const isUp = gStr.includes('_up') || gStr.includes('上');
  const s = String(subject || '数学');
  const peer = gNum >= 10 ? '同桌学伴' : '小明';
  if (s.includes('语文')) return `请你给${peer}讲讲：读一篇课文或古诗时，怎样抓住关键词句体会作者的思想情感与表达手法？`;
  if (s.includes('英语')) return `请你给${peer}讲讲：这道英语句子或语法题里，为什么这里要选择这个词形或时态？`;
  if (s.includes('物理')) {
    return gNum >= 10
      ? '请你给同桌学伴讲讲：分析高中力学/电磁综合题时，怎样选取研究对象、画受力图并判断守恒条件？'
      : '请你给小明讲讲：这道物理题的核心受力或规律是什么？第一步该怎么画图或列公式？';
  }
  if (s.includes('化学')) return `请你给${peer}讲讲：这个化学反应的实质、守恒关系或实验现象背后的原理是什么？`;
  if (s.includes('历史') || s.includes('地理') || s.includes('道法') || s.includes('道德') || s.includes('政治') || s.includes('生物')) {
    return `请你给${peer}讲讲：刚才学到的这个${s}知识点，它的核心因果逻辑是什么？`;
  }
  if (gNum === 1 && isUp) return '桌上有 8 个红苹果和 5 个青苹果，一共有几个苹果？请你给小明讲讲用“凑十法”怎么算最快！';
  if (gNum <= 2) return '有 15 颗糖，小明吃掉了 6 颗，还剩几颗？请你给小明讲讲怎么算最快不容易错！';
  if (gNum <= 4) return '长方形花坛长 8 米、宽 4 米，绕着它走一圈是多少米？请你给小明讲清楚每一步怎么想！';
  if (gNum <= 6) return '小明买了 3 本同样的笔记本花去 18 元，照这样计算买 5 本需要多少元？请讲讲你的解题步骤！';
  if (gNum <= 8) return '解方程 $2x + 4 = 10$，并说明移项和系数化为 1 时每一步的依据。';
  if (gNum === 9) return '用配方法或求根公式解一元二次方程 $x^2 - 5x + 6 = 0$，请讲讲判别式 $\\Delta$ 的作用。';
  if (gNum === 10) return '已知函数 $f(x) = x^2 - 2x + 3$，请给同桌学伴讲讲如何配方法求它在 $[0, 3]$ 上的单调区间与最值。';
  return '已知函数 $f(x) = x^3 - 3x$，请给同桌学伴讲讲如何利用导数判断单调区间与极值点，以及易错边界细节。';
}

function getFeynmanPlaceholder(grade = '7_up', subject = '数学') {
  const gNum = parseInt(String(grade || '7').replace(/\D/g, ''), 10) || 7;
  const s = String(subject || '数学');
  const peer = gNum >= 10 ? '同学' : '小明';
  if (s.includes('语文')) {
    return `你可以这样讲：“${peer}你看，我们先圈出这段话里的关键词……作者用了什么修辞/描写，表达了怎样的思想情感……”`;
  }
  if (s.includes('英语')) {
    return `你可以这样讲：“${peer}你看，先找句子里的主语和时间标志词……因为这里表示……所以动词要用……”`;
  }
  if (s.includes('历史') || s.includes('地理') || s.includes('道法') || s.includes('道德') || s.includes('政治') || s.includes('生物')) {
    return `你可以这样讲：“${peer}你看，这道${s}题先看材料里的关键信息……因为……所以会引起……”`;
  }
  if (gNum <= 4) {
    return "你可以这样讲：“小明你看，题目先告诉了我们……我们可以画个小图分一分，先算……再算……”";
  }
  if (gNum <= 6) {
    return "你可以这样讲：“小明你看，我们先找出题目里的数量关系……第一步先求一份是多少，第二步再算……”";
  }
  if (gNum >= 10) {
    return "你可以这样切磋：“这道题我们先明确定义域与已知条件，核心突破口在于……注意分类讨论边界情况，最终可得……”";
  }
  return "你可以这样讲：“小明你看，这道题首先我们要观察已知条件……因为……所以第一步可以这样化简/推导……”";
}

export default function FeynmanReverseTutorModal({
  isOpen,
  question,
  studentName = '同学',
  subject = '数学',
  grade = '7_up',
  onClose,
  onApplyFollowUpToChat
}) {
  const resolvedQuestion = (question && String(question).trim()) ? question : getDefaultFeynmanQuestion(grade, subject);
  const dynamicPlaceholder = getFeynmanPlaceholder(grade, subject);
  const [explanation, setExplanation] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [evaluationResult, setEvaluationResult] = useState(null);
  const [evalError, setEvalError] = useState('');
  const [evalFallbackNotice, setEvalFallbackNotice] = useState('');
  const [speechError, setSpeechError] = useState('');
  const [followUpAnswer, setFollowUpAnswer] = useState('');
  const [submittingFollowUp, setSubmittingFollowUp] = useState(false);

  const recognitionRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const recordAutoStopRef = useRef(null);
  const isMountedRef = useRef(true);
  const voiceBaseTextRef = useRef('');
  const [isTranscribingAudio, setIsTranscribingAudio] = useState(false);
  const gradeNum = parseInt(String(grade || '7').replace(/\D/g, ''), 10) || 7;
  const isHighSchool = gradeNum >= 10;
  const peerLabel = isHighSchool ? '同班学伴' : '同桌小明';
  const peerShortName = isHighSchool ? '同班学伴' : '小明';
  useModalBehavior(isOpen, onClose, {
    label: isHighSchool ? '费曼以教代学 · 同伴切磋台' : '费曼以教代学小老师讲题台',
    beforeClose: () => {
      if (evaluating || submittingFollowUp || isTranscribingAudio) return false;
      if (!evaluationResult && String(explanation || '').trim().length >= 30 && typeof window !== 'undefined' && typeof window.confirm === 'function') {
        return window.confirm('您已输入较长解题讲解尚未提交评估，确定要退出费曼讲题台吗？');
      }
      return true;
    }
  });

  const stopMediaRecorderFallback = () => {
    if (recordAutoStopRef.current) {
      clearTimeout(recordAutoStopRef.current);
      recordAutoStopRef.current = null;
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
    if (!isOpen) {
      setExplanation('');
      setEvaluationResult(null);
      setFollowUpAnswer('');
      setIsRecording(false);
      setIsTranscribingAudio(false);
      setSpeechError('');
      setEvalError('');
      setEvalFallbackNotice('');
      if (recognitionRef.current) {
        try { recognitionRef.current.stop(); } catch (e) {}
      }
      stopMediaRecorderFallback();
    }
  }, [isOpen]);

  // 组件卸载时彻底释放语音识别与 MediaRecorder 麦克风资源，防止内存泄漏与后台误录
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (recognitionRef.current) {
        try { recognitionRef.current.stop(); } catch (e) {}
        recognitionRef.current = null;
      }
      stopMediaRecorderFallback();
    };
  }, []);

  // 国内浏览器 / 原生 Android APK 云端语音转写无缝兜底（MediaRecorder -> /api/transcribe）
  const startServerTranscribeFallback = async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setSpeechError('当前环境不支持麦克风录音，请直接在下方打字输入讲解哦~');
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
      voiceBaseTextRef.current = explanation ? explanation.trimEnd() : '';
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };
      recorder.onstop = async () => {
        if (recordAutoStopRef.current) {
          clearTimeout(recordAutoStopRef.current);
          recordAutoStopRef.current = null;
        }
        try { stream.getTracks().forEach(t => t.stop()); } catch {}
        mediaStreamRef.current = null;
        if (!isMountedRef.current) return;
        setIsRecording(false);
        if (chunks.length === 0) return;
        setIsTranscribingAudio(true);
        try {
          const audioBlob = new Blob(chunks, { type: mimeType || 'audio/webm' });
          const fd = new FormData();
          fd.append('audio', audioBlob, 'feynman_voice.webm');
          fd.append('lang', 'zh-CN');
          const res = await authFetch('/api/transcribe', { method: 'POST', body: fd });
          const data = await res.json().catch(() => ({}));
          if (!isMountedRef.current) return;
          const spoken = String(data?.text || data?.transcript || '').trim();
          if (res.ok && spoken) {
            const base = voiceBaseTextRef.current;
            const needsSep = base && !/[，。！？、；：,.!?\s]$/.test(base);
            setExplanation(base ? `${base}${needsSep ? '，' : ''}${spoken}` : spoken);
            setSpeechError('');
          } else {
            setSpeechError(data?.error || '未能清晰识别您的讲解语音，请靠近麦克风重试或直接打字输入。');
          }
        } catch {
          if (isMountedRef.current) setSpeechError('云端语音转写网络波动，请重试或直接打字输入讲解。');
        } finally {
          if (isMountedRef.current) setIsTranscribingAudio(false);
        }
      };
      mediaRecorderRef.current = recorder;
      setIsRecording(true);
      setSpeechError('');
      recorder.start();
      if (recordAutoStopRef.current) clearTimeout(recordAutoStopRef.current);
      recordAutoStopRef.current = setTimeout(() => {
        if (mediaRecorderRef.current === recorder && recorder.state === 'recording') {
          try { recorder.stop(); } catch {}
        }
      }, 15000);
    } catch {
      if (isMountedRef.current) {
        setIsRecording(false);
        setSpeechError('无法获取麦克风权限，请授予录音权限或直接打字输入讲解。');
      }
    }
  };

  // Speech Recognition support (优先端侧识别，原生 APK 或国内无 Google 语音服务时自动无缝切换云端转写)
  const handleToggleRecord = () => {
    if (isRecording) {
      if (recognitionRef.current) {
        try { recognitionRef.current.stop(); } catch (e) {}
      }
      stopMediaRecorderFallback();
      setIsRecording(false);
      return;
    }

    const isNativeCap = Boolean(typeof window !== 'undefined' && window.Capacitor?.isNativePlatform?.());
    const SpeechClass = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (isNativeCap || !SpeechClass) {
      startServerTranscribeFallback();
      return;
    }

    try {
      const recognizer = new SpeechClass();
      recognizer.lang = 'zh-CN';
      recognizer.continuous = true;
      recognizer.interimResults = true;

      voiceBaseTextRef.current = explanation ? explanation.trimEnd() : '';
      recognizer.onresult = (event) => {
        let transcript = '';
        for (let i = 0; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        const spoken = transcript.trim();
        if (!spoken) return;
        const base = voiceBaseTextRef.current;
        if (!base) {
          setExplanation(spoken);
        } else {
          const needsSep = !/[，。！？、；：,.!?\s]$/.test(base);
          setExplanation(`${base}${needsSep ? '，' : ''}${spoken}`);
        }
      };

      recognizer.onerror = (event) => {
        console.warn('[Feynman STT Error]:', event.error);
        setIsRecording(false);
        // 国内浏览器遇 network / service-not-allowed 时自动无缝接力云端录音转写
        if (['network', 'service-not-allowed', 'audio-capture', 'no-speech'].includes(event?.error)) {
          startServerTranscribeFallback();
        }
      };

      recognizer.onend = () => {
        setIsRecording(false);
      };

      recognizer.start();
      recognitionRef.current = recognizer;
      setIsRecording(true);
      setSpeechError('');
    } catch (err) {
      console.warn('[Feynman STT Init Failed]:', err);
      setIsRecording(false);
      startServerTranscribeFallback();
    }
  };

  const handleEvaluate = async () => {
    if (!explanation.trim()) return;
    setEvaluating(true);
    setEvalError('');
    setEvalFallbackNotice('');

    try {
      const res = await authFetch('/api/feynman/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: resolvedQuestion,
          student_explanation: explanation,
          student_name: studentName,
          subject,
          grade
        })
      });

      const json = await res.json().catch(() => ({}));
      if (res.ok && json.success && json.data) {
        setEvaluationResult(json.data);
        if (json.isFallback || json.data.isFallback) {
          setEvalFallbackNotice('当前云端大模型繁忙，已使用本地基础评分反馈，稍后可重新讲解获取深度点评。');
        }
        // 同步写入本地费曼星级记录（使用与 useStore 一致的 ai_tutor_active_profile 键）
        try {
          const starsNum = Number(json.data.stars) || 0;
          if (starsNum > 0) {
            const activePid = localStorage.getItem('ai_tutor_active_profile') || 'default';
            const prev = parseInt(localStorage.getItem(`ai_tutor_feynman_stars_${activePid}`) || '0', 10) || 0;
            safeLocalStorageSet(`ai_tutor_feynman_stars_${activePid}`, String(Math.max(prev, starsNum)));
          }
        } catch {}
      } else {
        setEvalError(json.error || `评估服务暂时不可用 (${res.status})，请稍后重试`);
      }
    } catch (err) {
      console.error('[Feynman Eval Error]:', err);
      setEvalError(`网络连接异常，未能获取${peerShortName}的听讲反馈，请检查网络后重试。`);
    } finally {
      setEvaluating(false);
    }
  };

  const handleSendToChat = () => {
    if (evaluationResult && evaluationResult.follow_up_question) {
      const prompt = `老师，我在费曼以教代学中向${peerLabel}讲解了这道题：\n- 我的讲解思路：“${explanation}”\n- ${peerLabel}向我追问：【${evaluationResult.follow_up_question}】\n请教名师：对于这个深层卡点，我应该如何用最严谨且清晰的逻辑讲透？`;
      onApplyFollowUpToChat && onApplyFollowUpToChat(prompt);
      onClose();
    }
  };

  if (!isOpen) return null;

  const clampedStars = evaluationResult
    ? Math.max(0, Math.min(5, Math.round(Number(evaluationResult.stars) || 0)))
    : 0;
  const coveredKeyPoints = Array.isArray(evaluationResult?.key_points_covered)
    ? evaluationResult.key_points_covered
    : [];

  const modalNode = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="费曼以教代学小老师讲题台"
      style={{
        position: 'fixed', inset: 0, width: '100vw', height: '100dvh',
        background: 'rgba(15, 23, 42, 0.85)', backdropFilter: 'blur(8px)',
        display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 'var(--z-submodal, 3000)',
        padding: '16px', boxSizing: 'border-box'
      }}
    >
      <div className="feynman-modal-card" style={{
        background: '#ffffff', color: '#0f172a', borderRadius: '24px', width: '100%', maxWidth: '720px',
        maxHeight: '90dvh', overflowY: 'auto', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.35)',
        display: 'flex', flexDirection: 'column', boxSizing: 'border-box'
      }}>
        {/* Header */}
        <div style={{
          background: 'linear-gradient(135deg, #0284c7 0%, #2563eb 100%)',
          color: '#fff', padding: '16px 20px', flexShrink: 0,
          display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
            <span style={{ fontSize: '1.7rem', flexShrink: 0 }}>🎓</span>
            <div style={{ minWidth: 0 }}>
              <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: '800', lineHeight: 1.3 }}>
                {isHighSchool ? '费曼以教代学 · 同伴推演切磋台' : '费曼以教代学 · 小老师讲题台'}
              </h3>
              <div style={{ fontSize: '0.8rem', color: '#e0f2fe', marginTop: '2px' }}>
                {isHighSchool ? '向同班学伴清晰推演 · 能讲透边界条件才是真正的稳拿高分！' : '讲给虚拟同桌小明听 · 能讲透才是真正的顶尖掌握！'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭费曼讲题台"
            style={{
              background: 'rgba(255,255,255,0.16)', border: 'none', color: '#fff',
              fontSize: '1.25rem', cursor: 'pointer', width: '40px', height: '40px',
              borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
            }}
          >✕</button>
        </div>

        {/* Body */}
        <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Question Display Banner */}
          <div style={{ background: '#f8fafc', padding: '14px 18px', borderRadius: '14px', border: '1px solid #e2e8f0' }}>
            <div style={{ fontSize: '0.82rem', fontWeight: '800', color: '#475569', marginBottom: '4px' }}>
              🎯 当前要讲的题目：
            </div>
            <div style={{ fontSize: '0.95rem', color: '#0f172a', fontWeight: '600', lineHeight: '1.6', wordBreak: 'break-word' }} className="md-content">
              <ReactMarkdown
                remarkPlugins={[remarkMath, remarkGfm]}
                rehypePlugins={[[rehypeKatex, { throwOnError: false, strict: false }]]}
                components={FEYNMAN_MD_COMPONENTS}
              >
                {preprocessLatex(String(resolvedQuestion || ''))}
              </ReactMarkdown>
            </div>
          </div>

          {/* Xiao Ming's initial invitation */}
          <div style={{
            background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '16px',
            padding: '12px 16px', display: 'flex', alignItems: 'center', gap: '12px'
          }}>
            <span style={{ fontSize: '2rem', flexShrink: 0 }}>👦</span>
            <div style={{ fontSize: '0.88rem', color: '#1e3a8a', lineHeight: '1.5' }}>
              <strong>{peerLabel}：</strong>
              {isHighSchool
                ? `“${(!studentName || studentName === '同学') ? '同学' : studentName}，这道题的关键推导我有点卡壳，咱们像同桌在草稿纸旁交流一样，你用自己的逻辑从第一步给我推演一遍吧！”`
                : `“${(!studentName || studentName === '同学') ? '小老师' : `${studentName}小老师`}！这道题我看了半天没想通，你能不能用自己的话，从第一步开始讲给我听听呀？我会认真听的！”`}
              {evalError && (
                <div style={{ marginTop: '8px', padding: '8px 10px', borderRadius: '8px', background: '#fef2f2', border: '1px solid #fca5a5', color: '#b91c1c', fontSize: '0.82rem', fontWeight: 600 }}>
                  ⚠️ {evalError}
                </div>
              )}
              {evalFallbackNotice && (
                <div style={{ marginTop: '8px', padding: '8px 10px', borderRadius: '8px', background: '#fffbeb', border: '1px solid #fcd34d', color: '#92400e', fontSize: '0.82rem', fontWeight: 600 }}>
                  ⚡ {evalFallbackNotice}
                </div>
              )}
            </div>
          </div>

          {/* Explanation Textarea & Voice input */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <label style={{ fontSize: '0.85rem', fontWeight: '700', color: '#334155' }}>
                🎙️ 你的解题讲解（说话自动转文字，也可直接打字）：
              </label>
              <button
                type="button"
                onClick={handleToggleRecord}
                disabled={isTranscribingAudio}
                style={{
                  background: isRecording ? '#ef4444' : '#0284c7',
                  color: '#fff', border: 'none', borderRadius: '20px',
                  padding: '5px 12px', fontSize: '0.8rem', fontWeight: '700',
                  whiteSpace: 'nowrap', flexShrink: 0,
                  cursor: isTranscribingAudio ? 'wait' : 'pointer', display: 'flex', alignItems: 'center', gap: '6px'
                }}
              >
                <span>{isTranscribingAudio ? '⏳ 正在转写语音...' : (isRecording ? '⏹️ 停止录音' : '🎤 开始语音讲题')}</span>
              </button>
            </div>

            {speechError && (
              <div style={{ fontSize: '0.78rem', color: '#e11d48' }}>{speechError}</div>
            )}

            <textarea
              rows={4}
              value={explanation}
              onChange={e => setExplanation(e.target.value)}
              placeholder={dynamicPlaceholder}
              style={{
                width: '100%', padding: '12px 14px', borderRadius: '12px',
                border: isRecording ? '2px solid #0284c7' : '1px solid #cbd5e1',
                background: '#ffffff', color: '#0f172a', boxSizing: 'border-box',
                fontSize: '0.92rem', lineHeight: '1.5', outline: 'none',
                boxShadow: isRecording ? '0 0 10px rgba(2, 132, 199, 0.25)' : 'none'
              }}
            />
          </div>

          {/* Submit button */}
          {!evaluationResult && (
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                type="button"
                onClick={handleEvaluate}
                disabled={evaluating || !explanation.trim()}
                style={{
                  background: explanation.trim() ? 'linear-gradient(135deg, #0284c7, #2563eb)' : '#e2e8f0',
                  color: explanation.trim() ? '#ffffff' : '#475569',
                  border: explanation.trim() ? 'none' : '1px solid #cbd5e1',
                  padding: '10px 24px', borderRadius: '12px',
                  fontWeight: '700', fontSize: '0.95rem', cursor: explanation.trim() ? 'pointer' : 'not-allowed',
                  display: 'flex', alignItems: 'center', gap: '6px'
                }}
              >
                <span>
                  {evaluating
                    ? `⚡ ${peerShortName}正在认真思考...`
                    : (isHighSchool ? '🎓 提交推演，听听学伴反馈' : '👦 讲完啦！看看小明听懂没')}
                </span>
              </button>
            </div>
          )}

          {/* Evaluation Result View */}
          {evaluationResult && (
            <div style={{
              background: '#f8fafc', border: '2px solid #38bdf8', borderRadius: '18px',
              padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '14px'
            }}>
              {/* Score & Stars Header */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '1.8rem' }}>⭐</span>
                  <div>
                    <div style={{ fontSize: '1.15rem', fontWeight: '800', color: '#0369a1' }}>
                      费曼掌握度：{evaluationResult.mastery_score} 分
                    </div>
                    <div style={{ color: '#d97706', fontSize: '0.9rem' }}>
                      {'★'.repeat(clampedStars) + '☆'.repeat(5 - clampedStars)}
                      <span style={{ color: '#475569', fontSize: '0.78rem', marginLeft: '6px' }}>
                        ({evaluationResult.logic_rating || '清晰准确'})
                      </span>
                    </div>
                  </div>
                </div>

                {coveredKeyPoints.length > 0 && (
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    {coveredKeyPoints.map((k, i) => (
                      <span key={i} style={{ background: '#dbeafe', color: '#1e40af', padding: '3px 8px', borderRadius: '8px', fontSize: '0.75rem', fontWeight: '700' }}>
                        ✓ {k}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Xiao Ming's Feedback */}
              <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '14px 16px' }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                  <span style={{ fontSize: '2rem' }}>👦</span>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <div style={{ fontSize: '0.92rem', color: '#1e293b', fontWeight: '600', lineHeight: '1.5' }}>
                      {evaluationResult.peer_reply}
                    </div>
                    {evaluationResult.follow_up_question && (
                      <div style={{
                        background: '#fef3c7', border: '1px solid #fde047', borderRadius: '12px',
                        padding: '12px 14px', fontSize: '0.88rem', color: '#854d0e', marginTop: '8px'
                      }}>
                        <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <span>❓</span>
                          <span>{isHighSchool ? '同班学伴深度追问（逻辑边界切磋）：' : '小明好奇反问（装不懂求教）：'}</span>
                        </div>
                        <div style={{ marginTop: '4px', fontSize: '0.92rem', color: '#78350f', fontWeight: 600 }}>
                          {evaluationResult.follow_up_question}
                        </div>

                        {/* 二级模态框内交互：学生可直接继续深入解答 */}
                        <div style={{ marginTop: '10px' }}>
                          <textarea
                            rows={2}
                            value={followUpAnswer}
                            onChange={e => setFollowUpAnswer(e.target.value)}
                            placeholder={isHighSchool ? '针对学伴提出的边界或推导疑问，用严谨简明的逻辑继续回应…' : '小老师，针对小明这个反问，继续用通俗的话点透他吧…'}
                            style={{
                              width: '100%', padding: '8px 10px', borderRadius: '8px',
                              border: '1px solid #f59e0b', fontSize: '0.86rem', outline: 'none',
                              boxSizing: 'border-box'
                            }}
                          />
                          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '6px' }}>
                            <button
                              type="button"
                              disabled={!followUpAnswer.trim() || submittingFollowUp}
                              onClick={async () => {
                                if (!followUpAnswer.trim()) return;
                                setSubmittingFollowUp(true);
                                try {
                                  const res = await authFetch('/api/feynman/evaluate', {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({
                                      question: `【针对追问】：${evaluationResult.follow_up_question}`,
                                      student_explanation: followUpAnswer,
                                      student_name: studentName,
                                      subject,
                                      grade
                                    })
                                  });
                                  const json = await res.json();
                                  if (res.ok && json.success && json.data) {
                                    setEvaluationResult(prev => {
                                      const nextStars = Math.max(1, Math.min(5, Math.round(Number(json.data.stars ?? prev?.stars ?? 3) || 3)));
                                      return {
                                        ...json.data,
                                        mastery_score: json.data.mastery_score ?? prev?.mastery_score ?? 75,
                                        stars: nextStars,
                                        key_points_covered: Array.isArray(json.data.key_points_covered) ? json.data.key_points_covered : [],
                                        peer_reply: `👦 ${peerLabel}听了说：“${json.data.peer_reply}”`,
                                        follow_up_question: json.data.mastery_score >= 85 ? null : (json.data.follow_up_question || null),
                                        praise: json.data.praise || '继续保持清晰的表述与举例说明！'
                                      };
                                    });
                                    setFollowUpAnswer('');
                                  } else {
                                    setEvalError(json.error || '追问评估失败，请稍后重试');
                                  }
                                } catch (err) {
                                  console.warn('[Feynman Follow-up Error]:', err);
                                  setEvalError('追问提交网络异常，请重试');
                                } finally {
                                  setSubmittingFollowUp(false);
                                }
                              }}
                              style={{
                                background: followUpAnswer.trim() ? '#d97706' : '#e2e8f0',
                                color: followUpAnswer.trim() ? '#ffffff' : '#475569',
                                border: followUpAnswer.trim() ? 'none' : '1px solid #cbd5e1',
                                padding: '6px 14px', borderRadius: '8px',
                                fontWeight: 700, fontSize: '0.82rem', cursor: followUpAnswer.trim() ? 'pointer' : 'not-allowed'
                              }}
                            >
                              {submittingFollowUp ? `⚡ ${peerShortName}消化中...` : (isHighSchool ? '💡 回应学伴追问' : '💡 讲给小明听 (解答追问)')}
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Mentor Praise Banner */}
              <div style={{ fontSize: '0.82rem', color: '#047857', fontWeight: '600' }}>
                🏆 <strong>名师点评：</strong>{evaluationResult.praise}
              </div>

              {/* Action Buttons */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => setEvaluationResult(null)}
                  style={{
                    background: '#f1f5f9', color: '#334155', border: '1px solid #cbd5e1',
                    padding: '8px 16px', borderRadius: '10px', fontWeight: '600', cursor: 'pointer', whiteSpace: 'nowrap', flexShrink: 0
                  }}
                >
                  🔄 再讲一遍
                </button>
                {evaluationResult.follow_up_question && (
                  <button
                    type="button"
                    onClick={handleSendToChat}
                    style={{
                      background: 'linear-gradient(135deg, #0284c7, #2563eb)',
                      color: '#fff', border: 'none', padding: '8px 18px', borderRadius: '10px',
                      fontWeight: '700', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', whiteSpace: 'nowrap', flexShrink: 0
                    }}
                  >
                    <span>💬</span>
                    <span>带入课堂向名师请教</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : modalNode;
}
