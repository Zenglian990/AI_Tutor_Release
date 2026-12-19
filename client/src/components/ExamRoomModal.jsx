import React, { useState, useEffect, useRef, useCallback } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import remarkGfm from 'remark-gfm';
import rehypeKatex from 'rehype-katex';
import { preprocessLatex } from '../utils/math';
import SafeMermaidChart from './SafeMermaidChart';
import useModalBehavior from '../hooks/useModalBehavior';

const EXAM_MD_COMPONENTS = {
  code({ inline, className, children, ...props }) {
    const match = /language-([\w-]+)/.exec(className || '');
    if (!inline && match && match[1].toLowerCase() === 'mermaid') {
      return (
        <SafeMermaidChart
          chart={String(children || '').replace(/\n$/, '')}
          prefix="exam-mmd"
          loadingText="🎨 正在渲染考题示意图..."
          fallbackText="📐 几何示意图（请结合题干文字条件作图分析）"
          containerStyle={{ margin: '10px 0', border: '1px solid #475569' }}
        />
      );
    }
    return <code className={className} {...props}>{children}</code>;
  }
};

export default function ExamRoomModal({
  isOpen,
  onClose,
  paper,
  answers: initialAnswersProp,
  onAnswerChange,
  onSubmitExam,
  onSubmit,
  onOpenScratchpad,
  durationMinutes: propDurationMinutes,
  initialEndAt = 0,
  onEndAtChange = null
}) {
  const normalizeJudgmentAnswer = (val) => {
    const s = String(val || '').trim();
    if (s === '√' || s === '✓' || s === '对' || s === '正确') return '正确';
    if (s === '×' || s === '✗' || s === '错' || s === '错误') return '错误';
    return s;
  };
  const [answers, setAnswers] = useState(initialAnswersProp || {});
  const [markedQuestions, setMarkedQuestions] = useState({}); // { [qId]: true }
  const [currentIdx, setCurrentIdx] = useState(0);
  const [timeLeft, setTimeLeft] = useState(() => (Number(paper?.duration || propDurationMinutes) || 90) * 60);
  const [isTimeWarning, setIsTimeWarning] = useState(false);
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const timerRef = useRef(null);
  const endAtRef = useRef(0);
  const hasTimerStartedRef = useRef(false);
  const answersRef = useRef(answers);
  answersRef.current = answers;

  useModalBehavior(isOpen, onClose, {
    label: '全真模拟考场',
    beforeClose: () => {
      if (typeof window === 'undefined' || typeof window.confirm !== 'function') return true;
      return window.confirm('正在全真考场作答中，确定要退出考场返回吗？已作答内容仍保留在当前试卷中。');
    }
  });
  useModalBehavior(showSubmitConfirm, () => setShowSubmitConfirm(false), { label: '确认交卷' });

  const questions = paper?.questions || [];

  const parseGradeNumber = (g) => {
    if (!g) return 7;
    if (typeof g === 'number') return g;
    const s = String(g).trim();
    const startDigit = s.match(/^(\d+)/);
    if (startDigit) return parseInt(startDigit[1], 10);
    if (s.includes('高一') || s.includes('高1') || s.includes('高中一年级')) return 10;
    if (s.includes('高二') || s.includes('高2') || s.includes('高中二年级')) return 11;
    if (s.includes('高三') || s.includes('高3') || s.includes('高中三年级')) return 12;
    if (s.includes('七年级') || s.includes('初一') || s.includes('初中一年级')) return 7;
    if (s.includes('八年级') || s.includes('初二') || s.includes('初中二年级')) return 8;
    if (s.includes('九年级') || s.includes('初三') || s.includes('初中三年级')) return 9;
    const cnNums = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
    const cnMatch = s.match(/([一二三四五六七八九])年级/);
    if (cnMatch) {
      const idx = cnNums.indexOf(cnMatch[1]);
      if (idx !== -1) return idx;
    }
    const anyDigit = s.match(/(\d+)/);
    if (anyDigit) return parseInt(anyDigit[1], 10);
    return 7;
  };

  const getGradeDefaultDuration = (gradeStr) => {
    const raw = parseGradeNumber(gradeStr);
    if (raw >= 1 && raw <= 3) return 40;
    if (raw >= 4 && raw <= 6) return 60;
    if (raw >= 7 && raw <= 9) return 90;
    if (raw >= 10 && raw <= 12) return 120;
    return 90;
  };

  const durationMinutes = Number(paper?.duration) > 0
    ? Number(paper.duration)
    : (Number(propDurationMinutes) > 0 ? Number(propDurationMinutes) : getGradeDefaultDuration(paper?.grade));

  // 基于绝对时间戳 endAt + visibilitychange 精准校时，彻底消灭切后台节流导致的倒计时漂移
  useEffect(() => {
    let onVisChange = null;
    if (isOpen && paper) {
      const initialSeconds = Math.max(60, durationMinutes * 60);
      const validSavedEndAt = Number(initialEndAt) > (Date.now() + 15000) ? Number(initialEndAt) : 0;
      const targetEndAt = validSavedEndAt || (Date.now() + initialSeconds * 1000);
      endAtRef.current = targetEndAt;
      if (!validSavedEndAt && typeof onEndAtChange === 'function') {
        onEndAtChange(targetEndAt);
      }
      const startRemainSecs = Math.max(1, Math.ceil((targetEndAt - Date.now()) / 1000));
      hasTimerStartedRef.current = false;
      setTimeLeft(startRemainSecs);
      const normalizedInit = {};
      if (initialAnswersProp && typeof initialAnswersProp === 'object') {
        for (const [k, v] of Object.entries(initialAnswersProp)) {
          const qObj = (paper?.questions || []).find(item => String(item.id) === String(k));
          normalizedInit[k] = qObj?.type === 'judgment' ? normalizeJudgmentAnswer(v) : v;
        }
      }
      setAnswers(normalizedInit);
      setMarkedQuestions({});
      setCurrentIdx(0);
      setIsTimeWarning(false);
      setShowSubmitConfirm(false);
      setMobileSheetOpen(false);

      const syncClock = () => {
        const rem = Math.max(0, Math.ceil((endAtRef.current - Date.now()) / 1000));
        setTimeLeft(rem);
        if (rem <= 15 * 60 && rem > 0) setIsTimeWarning(true);
        if (rem <= 0 && timerRef.current) {
          clearInterval(timerRef.current);
          timerRef.current = null;
        }
      };

      if (timerRef.current) clearInterval(timerRef.current);
      hasTimerStartedRef.current = true;
      timerRef.current = setInterval(syncClock, 1000);
      onVisChange = () => {
        if (document.visibilityState === 'visible' && hasTimerStartedRef.current) {
          syncClock();
        }
      };
      document.addEventListener('visibilitychange', onVisChange);
    } else {
      hasTimerStartedRef.current = false;
      if (timerRef.current) clearInterval(timerRef.current);
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (onVisChange) document.removeEventListener('visibilitychange', onVisChange);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, paper, durationMinutes]);

  const handleFinalSubmit = useCallback(() => {
    setShowSubmitConfirm(false);
    hasTimerStartedRef.current = false;
    if (timerRef.current) clearInterval(timerRef.current);
    const submitCallback = onSubmitExam || onSubmit;
    if (submitCallback) {
      submitCallback({ ...answersRef.current });
    }
  }, [onSubmitExam, onSubmit]);

  // 仅当倒计时真实运行至 0 时触发自动交卷（根治首帧 timeLeft===0 秒交白卷）
  useEffect(() => {
    if (isOpen && paper && hasTimerStartedRef.current && timeLeft === 0) {
      handleFinalSubmit();
    }
  }, [timeLeft, isOpen, paper, handleFinalSubmit]);

  const formatTime = (secs) => {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    if (h > 0) {
      return `${h}:${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
    }
    return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const handleAnswerChange = (qId, val) => {
    setAnswers(prev => ({ ...prev, [qId]: val }));
    if (onAnswerChange) onAnswerChange(qId, val);
  };

  const toggleMarkQuestion = (qId) => {
    setMarkedQuestions(prev => ({ ...prev, [qId]: !prev[qId] }));
  };

  const answeredCount = Object.keys(answers).filter(k => String(answers[k]).trim() !== '').length;
  const unansweredCount = questions.length - answeredCount;

  if (!isOpen || !paper) return null;

  const sanitizeBrokenLatex = (raw) => String(raw || '')
    .replace(/\x08(?=[a-zA-Z])/g, '\\b')
    .replace(/\x0c(?=[a-zA-Z])/g, '\\f')
    .replace(/\x09(?=(?:text|tan|times|theta|triangle|to|tau|top)\b)/g, '\\t')
    .replace(/\r(?=(?:right|rho|rightarrow|rangle|rfloor|rceil)\b)/g, '\\r')
    .replace(/(^|[^\\])\\n(?![a-zA-Z])/g, '$1\n')
    .replace(/([^\n])(```mermaid)/gi, '$1\n$2')
    .replace(/(```mermaid)[ \t]*(?!\n)/gi, '$1\n')
    .replace(/([^\n])(```)(?=\s|$)/g, '$1\n$2');

  const currentQ = questions[currentIdx] || questions[0];

  return (
    <div className="exam-room-overlay" style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      background: '#0f172a', zIndex: 'var(--z-modal, 2000)', display: 'flex', flexDirection: 'column',
      color: '#f8fafc', overflow: 'hidden', maxWidth: '100vw', boxSizing: 'border-box'
    }}>
      <style>{`
        .exam-mobile-sheet-toggle { display: none; }
        .exam-question-body .katex { white-space: nowrap; }
        .exam-question-body p { margin: 0 0 10px 0; line-break: strict; }
        @media (max-width: 768px) {
          .exam-desktop-close-btn { display: none !important; }
          .exam-room-topbar { padding: 8px 10px !important; gap: 6px !important; }
          .exam-topbar-brand-row { width: 100% !important; justify-content: space-between !important; gap: 6px !important; }
          .exam-topbar-badge { display: none !important; }
          .exam-topbar-title { font-size: 0.9rem !important; white-space: nowrap !important; overflow: hidden !important; text-overflow: ellipsis !important; }
          .exam-topbar-meta { display: none !important; }
          .exam-topbar-actions { width: 100% !important; justify-content: space-between !important; gap: 6px !important; }
          .exam-topbar-actions button { white-space: nowrap !important; padding: 6px 10px !important; font-size: 0.8rem !important; }
          .exam-question-header { gap: 6px !important; flex-wrap: wrap !important; margin-bottom: 14px !important; }
          .exam-question-header-meta { gap: 6px !important; flex-wrap: nowrap !important; min-width: 0 !important; }
          .exam-question-num-badge { padding: 2px 8px !important; font-size: 0.78rem !important; white-space: nowrap !important; flex-shrink: 0 !important; }
          .exam-question-type-label { font-size: 0.76rem !important; white-space: nowrap !important; overflow: hidden !important; text-overflow: ellipsis !important; }
          .exam-mark-btn { padding: 3px 8px !important; font-size: 0.74rem !important; white-space: nowrap !important; flex-shrink: 0 !important; }
          .exam-room-body { flex-direction: column !important; }
          .exam-room-question-pane { padding: 12px 10px !important; }
          .exam-room-question-card { padding: 14px 12px !important; }
          .exam-mobile-sheet-toggle { display: flex !important; }
          .exam-room-sheet {
            width: 100% !important;
            border-left: none !important;
            border-top: 1px solid #334155 !important;
            padding: 8px 10px !important;
          }
          .exam-room-sheet.mobile-collapsed .exam-sheet-collapsible {
            display: none !important;
          }
          .exam-room-sheet.mobile-expanded {
            max-height: 46dvh !important;
          }
          .exam-room-sheet-grid {
            grid-template-columns: repeat(6, 1fr) !important;
          }
        }
      `}</style>
      {/* Top Exam Navigation Bar（360px 紧凑双行 <= 100px，按钮全部单行绝不竖排） */}
      <div className="exam-room-topbar" style={{
        background: '#1e293b', borderBottom: '1px solid #334155',
        padding: '10px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        flexWrap: 'wrap', gap: '10px', boxSizing: 'border-box', flexShrink: 0
      }}>
        <div className="exam-topbar-brand-row" style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0, flex: '1 1 260px' }}>
          <span className="exam-topbar-badge" style={{
            background: 'linear-gradient(135deg, #ef4444, #dc2626)', color: '#fff',
            padding: '4px 10px', borderRadius: '6px', fontSize: '0.78rem', fontWeight: 'bold', whiteSpace: 'nowrap', flexShrink: 0
          }}>
            {(() => {
              const raw = parseGradeNumber(paper?.grade);
              if (raw <= 6) return '🏫 小学全真模拟考场';
              if (raw >= 10) return '🎯 新高考全真模考封闭考场';
              return '🏛️ 中考全真模考封闭考场';
            })()}
          </span>
          <div style={{ minWidth: 0, flex: 1 }}>
            <h2 className="exam-topbar-title" style={{ margin: 0, fontSize: '1.05rem', fontWeight: 600, color: '#f8fafc', lineHeight: 1.3 }}>
              {paper.title || `${paper.region || '全国名校'} 全真模拟试卷`}
            </h2>
            <div className="exam-topbar-meta" style={{ fontSize: '0.76rem', color: '#94a3b8', marginTop: '2px' }}>
              满分: {paper.totalScore || 150}分 · 考试时长: {durationMinutes}分钟 · 题量: {questions.length}道
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="退出考场"
            className="exam-mobile-sheet-toggle"
            style={{
              background: 'rgba(148, 163, 184, 0.14)', color: '#cbd5e1', border: '1px solid #475569',
              fontSize: '1rem', cursor: 'pointer', width: '32px', height: '32px', borderRadius: '8px',
              alignItems: 'center', justifyContent: 'center', flexShrink: 0
            }}
            title="退出考场"
          >
            ✕
          </button>
        </div>

        {/* Countdown Timer & Actions */}
        <div className="exam-topbar-actions" style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0 }}>
          <div style={{
            display: 'flex', alignItems: 'center', gap: '6px',
            background: isTimeWarning ? 'rgba(239, 68, 68, 0.2)' : 'rgba(59, 130, 246, 0.15)',
            border: isTimeWarning ? '1px solid #ef4444' : '1px solid #3b82f6',
            padding: '5px 10px', borderRadius: '20px', whiteSpace: 'nowrap', flexShrink: 0
          }}>
            <span style={{ fontSize: '0.95rem' }}>⏱️</span>
            <span style={{
              fontSize: '1rem', fontWeight: 'bold', fontFamily: 'monospace',
              color: isTimeWarning ? '#ef4444' : '#60a5fa'
            }}>
              {formatTime(timeLeft)}
            </span>
          </div>

          <button
            type="button"
            onClick={() => onOpenScratchpad && onOpenScratchpad()}
            style={{
              background: '#334155', color: '#f8fafc', border: '1px solid #475569',
              padding: '7px 12px', borderRadius: '8px', fontSize: '0.84rem', cursor: 'pointer',
              display: 'inline-flex', alignItems: 'center', gap: '4px', whiteSpace: 'nowrap', flexShrink: 0
            }}
            title="打开草稿纸进行几何画图或竖式演算"
          >
            <span>📝 草稿纸</span>
          </button>

          <button
            type="button"
            onClick={() => setShowSubmitConfirm(true)}
            style={{
              background: 'linear-gradient(135deg, #10b981, #059669)',
              color: '#ffffff', border: 'none', padding: '7px 14px', borderRadius: '8px',
              fontSize: '0.86rem', fontWeight: 'bold', cursor: 'pointer', boxShadow: '0 4px 12px rgba(16, 185, 129, 0.3)',
              whiteSpace: 'nowrap', flexShrink: 0
            }}
          >
            🏁 交卷 ({answeredCount}/{questions.length})
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="关闭全真考场"
            className="exam-desktop-close-btn"
            style={{
              background: 'transparent', color: '#94a3b8', border: 'none',
              fontSize: '1.3rem', cursor: 'pointer', padding: '0 6px', flexShrink: 0
            }}
            title="退出考场"
          >
            ✕
          </button>
        </div>
      </div>

      {/* Main Examination Area */}
      <div className="exam-room-body" style={{ flex: 1, display: 'flex', overflow: 'hidden', minHeight: 0 }}>
        {/* Question Panel */}
        <div className="exam-room-question-pane" style={{ flex: 1, overflowY: 'auto', padding: '30px 40px', background: '#0b1120', minWidth: 0 }}>
          {currentQ ? (
            <div className="exam-room-question-card" style={{
              maxWidth: '840px', margin: '0 auto', background: '#1e293b', borderRadius: '16px',
              padding: '28px 32px', border: '1px solid #334155', boxShadow: '0 10px 25px rgba(0,0,0,0.3)',
              boxSizing: 'border-box'
            }}>
              {/* Question Header */}
              <div className="exam-question-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', gap: '8px' }}>
                <div className="exam-question-header-meta" style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                  <span className="exam-question-num-badge" style={{
                    background: '#3b82f6', color: '#ffffff', padding: '3px 10px',
                    borderRadius: '6px', fontSize: '0.85rem', fontWeight: 'bold', whiteSpace: 'nowrap', flexShrink: 0
                  }}>
                    第 {currentIdx + 1} 题
                  </span>
                  <span className="exam-question-type-label" style={{ fontSize: '0.85rem', color: '#94a3b8', whiteSpace: 'nowrap' }}>
                    {(() => {
                      const isMultiLabel = currentQ.type === 'multi_choice' ||
                        (currentQ.type === 'choice' && (
                          (currentQ.answer && /^[A-F]{2,}$/i.test(String(currentQ.answer).trim())) ||
                          /[（(]\s*多选\s*[）)]|多选[：:]|多项选择|多选题|有多项符合/.test(String(currentQ.question || ''))
                        ));
                      const typeLabel = isMultiLabel
                        ? '多项选择题（漏选得一半）'
                        : currentQ.type === 'choice'
                          ? '单项选择题'
                          : currentQ.type === 'judgment'
                            ? '判断题'
                            : currentQ.type === 'blank'
                              ? '填空题'
                              : '解答证明题';
                      const qScore = Number(String(currentQ.score ?? currentQ.points ?? '').replace(/[^\d.]/g, '')) || 10;
                      return `[${typeLabel}] · 满分 ${qScore} 分`;
                    })()}
                  </span>
                </div>
                <button
                  type="button"
                  className="exam-mark-btn"
                  onClick={() => toggleMarkQuestion(currentQ.id)}
                  style={{
                    background: markedQuestions[currentQ.id] ? '#f59e0b' : 'transparent',
                    color: markedQuestions[currentQ.id] ? '#000' : '#f59e0b',
                    border: '1px solid #f59e0b', padding: '4px 12px', borderRadius: '6px',
                    fontSize: '0.8rem', cursor: 'pointer', fontWeight: 500, whiteSpace: 'nowrap', flexShrink: 0
                  }}
                >
                  {markedQuestions[currentQ.id] ? '★ 已标记' : '☆ 标记复查'}
                </button>
              </div>

              {/* Question Body (支持 LaTeX 数学公式、表格与 Mermaid 几何图渲染) */}
              <div className="exam-question-body" style={{ fontSize: '1.05rem', lineHeight: '1.8', color: '#f1f5f9', marginBottom: '24px', overflowX: 'auto' }}>
                <ReactMarkdown
                  remarkPlugins={[remarkMath, remarkGfm]}
                  rehypePlugins={[[rehypeKatex, { strict: false, throwOnError: false }]]}
                  components={EXAM_MD_COMPONENTS}
                >
                  {preprocessLatex(sanitizeBrokenLatex(currentQ.question)).replace(/(\$)\s*([，。！？；：、])/g, '$1\u2060$2')}
                </ReactMarkdown>
              </div>

              {/* Options or Answer Input */}
              {(currentQ.type === 'choice' || currentQ.type === 'multi_choice') && currentQ.options && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '20px' }}>
                  {currentQ.options.map((opt, oIdx) => {
                    const optLetter = opt.trim().charAt(0).toUpperCase();
                    const isMulti = currentQ.type === 'multi_choice' ||
                      (currentQ.type === 'choice' && (
                        (currentQ.answer && /^[A-F]{2,}$/i.test(String(currentQ.answer).trim())) ||
                        /[（(]\s*多选\s*[）)]|多选[：:]|多项选择|多选题|有多项符合/.test(String(currentQ.question || ''))
                      ));
                    const curStr = String(answers[currentQ.id] || '').toUpperCase();
                    const isSelected = isMulti ? curStr.includes(optLetter) : curStr === optLetter;
                    const pickOption = () => {
                      if (!isMulti) {
                        handleAnswerChange(currentQ.id, optLetter);
                      } else {
                        const set = new Set(curStr.match(/[A-F]/g) || []);
                        if (set.has(optLetter)) set.delete(optLetter);
                        else set.add(optLetter);
                        handleAnswerChange(currentQ.id, Array.from(set).sort().join(''));
                      }
                    };
                    return (
                      <button
                        type="button"
                        key={oIdx}
                        aria-pressed={isSelected}
                        onClick={pickOption}
                        style={{
                          width: '100%', textAlign: 'left',
                          padding: '12px 18px', borderRadius: '10px',
                          border: isSelected ? '2px solid #3b82f6' : '1px solid #475569',
                          background: isSelected ? 'rgba(59, 130, 246, 0.15)' : '#0f172a',
                          color: isSelected ? '#60a5fa' : '#e2e8f0',
                          cursor: 'pointer', fontSize: '0.95rem', display: 'flex', alignItems: 'center', gap: '12px',
                          transition: 'all 0.15s ease'
                        }}
                      >
                        <span style={{
                          width: '28px', height: '28px', borderRadius: isMulti ? '6px' : '50%',
                          background: isSelected ? '#3b82f6' : '#334155',
                          color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center',
                          fontWeight: 'bold', fontSize: '0.85rem', flexShrink: 0
                        }}>
                          {optLetter}
                        </span>
                        <div style={{ flex: 1, minWidth: 0, overflowX: 'auto' }}>
                          <ReactMarkdown
                            remarkPlugins={[remarkMath, remarkGfm]}
                            rehypePlugins={[[rehypeKatex, { strict: false, throwOnError: false }]]}
                            components={{ p: ({ children }) => <span style={{ margin: 0 }}>{children}</span> }}
                          >
                            {preprocessLatex(sanitizeBrokenLatex(String(opt || '').replace(/^\s*[A-Da-d]\s*[.、．:：)\）]\s*/, '')))}
                          </ReactMarkdown>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {currentQ.type === 'blank' && (
                <div style={{ marginBottom: '20px' }}>
                  <label style={{ display: 'block', fontSize: '0.85rem', color: '#94a3b8', marginBottom: '8px' }}>
                    填空作答：
                  </label>
                  <input
                    type="text"
                    value={answers[currentQ.id] || ''}
                    onChange={e => handleAnswerChange(currentQ.id, e.target.value)}
                    placeholder="请输入你的最终化简结果/数值..."
                    style={{
                      width: '100%', padding: '12px 16px', background: '#0f172a',
                      border: '1px solid #475569', borderRadius: '8px', color: '#ffffff',
                      fontSize: '1rem', outline: 'none'
                    }}
                  />
                </div>
              )}

              {currentQ.type === 'judgment' && (
                <div style={{ display: 'flex', gap: '14px', marginBottom: '20px' }}>
                  {[
                    { value: '正确', label: '✓ 正确（对）', activeColor: '#10b981' },
                    { value: '错误', label: '✕ 错误（错）', activeColor: '#ef4444' }
                  ].map((opt) => {
                    const isSelected = normalizeJudgmentAnswer(answers[currentQ.id]) === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => handleAnswerChange(currentQ.id, opt.value)}
                        style={{
                          flex: 1,
                          padding: '14px 18px',
                          borderRadius: '10px',
                          border: isSelected ? `2px solid ${opt.activeColor}` : '1px solid #475569',
                          background: isSelected ? `${opt.activeColor}22` : '#0f172a',
                          color: isSelected ? '#ffffff' : '#cbd5e1',
                          fontSize: '1rem',
                          fontWeight: 700,
                          cursor: 'pointer'
                        }}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              )}

              {currentQ.type !== 'choice' && currentQ.type !== 'multi_choice' && currentQ.type !== 'judgment' && currentQ.type !== 'blank' && (
                <div style={{ marginBottom: '20px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                    <label style={{ fontSize: '0.85rem', color: '#94a3b8' }}>
                      分步推导演算作答（采分点批阅依据）：
                    </label>
                    <button
                      onClick={() => onOpenScratchpad && onOpenScratchpad()}
                      style={{
                        background: 'none', border: 'none', color: '#60a5fa', fontSize: '0.8rem',
                        cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px'
                      }}
                    >
                      <span>📝 在草稿纸演算画图</span>
                    </button>
                  </div>
                  <textarea
                    rows={6}
                    value={answers[currentQ.id] || ''}
                    onChange={e => handleAnswerChange(currentQ.id, e.target.value)}
                    placeholder="请书写规范的解题推导步骤，阅卷将按步骤采分点给分（如：解、设未知数/定理依据、核心推导、结论）..."
                    style={{
                      width: '100%', padding: '12px 16px', background: '#0f172a',
                      border: '1px solid #475569', borderRadius: '8px', color: '#ffffff',
                      fontSize: '0.95rem', lineHeight: '1.6', outline: 'none', resize: 'vertical'
                    }}
                  />
                </div>
              )}

              {/* Bottom Pagination */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '24px', paddingTop: '16px', borderTop: '1px solid #334155' }}>
                <button
                  disabled={currentIdx <= 0}
                  onClick={() => setCurrentIdx(prev => Math.max(0, prev - 1))}
                  style={{
                    padding: '8px 18px', borderRadius: '8px', border: '1px solid #475569',
                    background: currentIdx <= 0 ? '#1e293b' : '#334155',
                    color: currentIdx <= 0 ? '#64748b' : '#f8fafc',
                    cursor: currentIdx <= 0 ? 'not-allowed' : 'pointer', fontSize: '0.85rem'
                  }}
                >
                  ← 上一题
                </button>
                <span style={{ fontSize: '0.85rem', color: '#94a3b8' }}>
                  {currentIdx + 1} / {questions.length}
                </span>
                <button
                  disabled={currentIdx >= questions.length - 1}
                  onClick={() => setCurrentIdx(prev => Math.min(questions.length - 1, prev + 1))}
                  style={{
                    padding: '8px 18px', borderRadius: '8px', border: '1px solid #475569',
                    background: currentIdx >= questions.length - 1 ? '#1e293b' : '#334155',
                    color: currentIdx >= questions.length - 1 ? '#64748b' : '#f8fafc',
                    cursor: currentIdx >= questions.length - 1 ? 'not-allowed' : 'pointer', fontSize: '0.85rem'
                  }}
                >
                  下一题 →
                </button>
              </div>
            </div>
          ) : null}
        </div>

        {/* Right Floating Answer Sheet Navigation (答题卡：360px 移动端默认折叠为 40px 底部条释放 500px+ 答题视野) */}
        <div className={`exam-room-sheet ${mobileSheetOpen ? 'mobile-expanded' : 'mobile-collapsed'}`} style={{
          width: '260px', background: '#1e293b', borderLeft: '1px solid #334155',
          display: 'flex', flexDirection: 'column', padding: '16px', flexShrink: 0, boxSizing: 'border-box'
        }}>
          <button
            type="button"
            className="exam-mobile-sheet-toggle"
            onClick={() => setMobileSheetOpen(v => !v)}
            aria-expanded={mobileSheetOpen}
            style={{
              width: '100%', background: 'transparent', border: 'none', color: '#f8fafc',
              justifyContent: 'space-between', alignItems: 'center', padding: '4px 2px',
              fontSize: '0.86rem', fontWeight: 700, cursor: 'pointer'
            }}
          >
            <span>📋 答题卡（第 {currentIdx + 1}/{questions.length} 题 · 已答 {answeredCount}）</span>
            <span style={{ color: '#60a5fa' }}>{mobileSheetOpen ? '收起 ▼' : '展开选题 ▲'}</span>
          </button>

          <div className="exam-sheet-collapsible" style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
          <div style={{ fontWeight: 'bold', fontSize: '0.9rem', marginBottom: '10px', marginTop: '4px', color: '#f8fafc' }}>
            📋 模考全真答题卡
          </div>

          <div style={{ display: 'flex', gap: '8px', fontSize: '0.75rem', color: '#94a3b8', marginBottom: '12px' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <span style={{ width: '10px', height: '10px', borderRadius: '2px', background: '#10b981' }} /> 已做
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <span style={{ width: '10px', height: '10px', borderRadius: '2px', background: '#475569' }} /> 未做
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <span style={{ width: '10px', height: '10px', borderRadius: '2px', background: '#f59e0b' }} /> 标记
            </span>
          </div>

          {/* Grid of question buttons */}
          <div className="exam-room-sheet-grid" style={{
            flex: 1, overflowY: 'auto', display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)',
            gap: '8px', alignContent: 'start'
          }}>
            {questions.map((q, idx) => {
              const isAnswered = String(answers[q.id] || '').trim() !== '';
              const isMarked = markedQuestions[q.id];
              const isCurrent = idx === currentIdx;

              let bgColor = '#334155';
              let textColor = '#cbd5e1';

              if (isAnswered) {
                bgColor = '#059669';
                textColor = '#ffffff';
              }
              if (isMarked) {
                bgColor = '#d97706';
                textColor = '#ffffff';
              }

              return (
                <button
                  type="button"
                  key={q.id}
                  aria-pressed={isCurrent || isAnswered}
                  data-answered={isAnswered ? 'true' : 'false'}
                  data-marked={isMarked ? 'true' : 'false'}
                  className={isCurrent ? 'eink-active' : (isAnswered ? 'exam-q-answered' : '')}
                  onClick={() => {
                    setCurrentIdx(idx);
                    setMobileSheetOpen(false);
                  }}
                  style={{
                    height: '38px', borderRadius: '8px', border: isCurrent ? '2px solid #38bdf8' : 'none',
                    background: bgColor, color: textColor, fontWeight: 'bold',
                    fontSize: '0.85rem', cursor: 'pointer', transition: 'all 0.1s ease',
                    boxShadow: isCurrent ? '0 0 10px rgba(56, 189, 248, 0.4)' : 'none'
                  }}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>

          {/* Bottom stats & Submit */}
          <div style={{ borderTop: '1px solid #334155', paddingTop: '10px', marginTop: '10px' }}>
            <div style={{ fontSize: '0.8rem', color: '#94a3b8', marginBottom: '8px' }}>
              已作答: <span style={{ color: '#10b981', fontWeight: 'bold' }}>{answeredCount}</span> / {questions.length} 题
            </div>
            <button
              type="button"
              onClick={() => setShowSubmitConfirm(true)}
              style={{
                width: '100%', background: '#10b981', color: '#ffffff',
                border: 'none', padding: '9px 0', borderRadius: '8px', fontWeight: 'bold',
                fontSize: '0.88rem', cursor: 'pointer'
              }}
            >
              提前交卷
            </button>
          </div>
          </div>
        </div>
      </div>

      {/* Submit Confirmation Modal */}
      {showSubmitConfirm && (
        <div
          className="exam-submit-confirm-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="确定交卷并结束模考"
          style={{
            position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
            background: 'rgba(0, 0, 0, 0.7)', zIndex: 'var(--z-submodal, 3000)', display: 'flex',
            justifyContent: 'center', alignItems: 'center', padding: '16px', boxSizing: 'border-box'
          }}
        >
          <div className="exam-submit-confirm-card" style={{
            background: 'var(--card-bg, #1e293b)', border: '1px solid var(--border-color, #475569)', borderRadius: '16px',
            padding: '24px 28px', maxWidth: '420px', width: '90%', textAlign: 'center',
            color: 'var(--text-primary, #f8fafc)',
            boxShadow: '0 25px 50px -12px rgba(0,0,0,0.5)'
          }}>
            <div style={{ fontSize: '2rem', marginBottom: '10px' }}>🏁</div>
            <h3 style={{ margin: '0 0 8px 0', fontSize: '1.2rem', color: 'var(--text-primary, #f8fafc)' }}>
              确定交卷并结束模考？
            </h3>
            <p style={{ margin: '0 0 20px 0', fontSize: '0.9rem', color: 'var(--text-secondary, #94a3b8)', lineHeight: '1.5' }}>
              当前考试剩余时间：<b style={{ color: '#2563eb' }}>{formatTime(timeLeft)}</b><br />
              共 {questions.length} 道题，已完成 <b style={{ color: '#059669' }}>{answeredCount}</b> 道，
              还有 <b style={{ color: unansweredCount > 0 ? '#dc2626' : '#059669' }}>{unansweredCount}</b> 道未完成。
            </p>
            <div style={{ display: 'flex', gap: '12px' }}>
              <button
                type="button"
                onClick={() => setShowSubmitConfirm(false)}
                className="exam-submit-cancel-btn"
                style={{
                  flex: 1, padding: '10px 0', borderRadius: '8px', border: '1px solid var(--border-color, #475569)',
                  background: 'var(--bg-tertiary, #334155)', color: 'var(--text-primary, #f8fafc)', cursor: 'pointer', fontWeight: 500
                }}
              >
                继续检查答卷
              </button>
              <button
                type="button"
                onClick={handleFinalSubmit}
                className="exam-submit-confirm-btn"
                style={{
                  flex: 1, padding: '10px 0', borderRadius: '8px', border: 'none',
                  background: '#10b981', color: '#ffffff', cursor: 'pointer', fontWeight: 'bold'
                }}
              >
                立即交卷评分
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
