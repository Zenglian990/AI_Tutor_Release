import React, { useState, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import remarkGfm from 'remark-gfm';
import rehypeKatex from 'rehype-katex';
import { authFetch } from '../store/useStore';
import { preprocessLatex } from '../utils/math';
import { triggerHaptic } from '../utils/sensoryFeedback';
import useModalBehavior from '../hooks/useModalBehavior';
import { MessageContentBoundary } from './ErrorBoundary';

/**
 * FSRSFlashcardSprintModal
 * 3分钟 FSRS 沉浸式闪卡冲刺消灭错题流 (对标 Anki / Quizlet / 记忆面包)
 * 
 * 核心特性：
 * 1. 极简卡片翻转交互：正面题目·考点盲盒，背面标准解法·考点题眼·避坑口诀
 * 2. 严格遵循 FSRS-v4.5 4级认知负荷评级：
 *    - 1: 忘记 (Again) -> 立即重排
 *    - 2: 困难 (Hard) -> 缩短复习间隔
 *    - 3: 掌握 (Good) -> 巩固记忆曲线
 *    - 4: 熟练 (Easy) -> 跃升记忆稳定性 (Stability)
 * 3. 实时同步更新后端的 FSRS 记忆矩阵与下次艾宾浩斯复习时间
 */
export default function FSRSFlashcardSprintModal({
  isOpen,
  mistakes = [],
  currentProfileId = 'default',
  onClose,
  onMistakeUpdated
}) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [stats, setStats] = useState({ again: 0, hard: 0, good: 0, easy: 0 });
  const [isFinished, setIsFinished] = useState(false);
  const [cards, setCards] = useState([]);
  const [submitError, setSubmitError] = useState('');
  const [showFullAnswer, setShowFullAnswer] = useState(false);

  useModalBehavior(isOpen, onClose, { label: 'FSRS 记忆闪卡冲刺' });

  // 仅在弹窗打开瞬间抓取一次错题队列快照，严禁因评分后父组件 mistakes 引用更新导致重置 currentIndex=0 死循环！
  useEffect(() => {
    if (isOpen) {
      const activeCards = (mistakes && mistakes.length > 0) ? mistakes.map(m => ({ ...m, _retried: false })) : [];
      setCards(activeCards);
      setCurrentIndex(0);
      setIsFlipped(false);
      setIsFinished(false);
      setSubmitError('');
      setShowFullAnswer(false);
      setStats({ again: 0, hard: 0, good: 0, easy: 0 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  if (!isOpen) return null;

  const currentCard = cards[currentIndex];
  const rawAnswerText = String(currentCard?.answer || '暂无详细标准答案');
  const conciseAnswerText = (() => {
    const cleaned = rawAnswerText.replace(/\[ACTION_[A-Z0-9_]+\]/g, '').trim();
    if (cleaned.length <= 240) return cleaned;
    // 提取结论/核心要点前 240 字，避免整段苏格拉底追问把评分按钮顶出屏幕
    const lines = cleaned.split(/\n+/).map(l => l.trim()).filter(Boolean);
    const keyLines = lines.filter(l => /结论|答案|解：|答：|核心|关键|口诀|总结|步骤|所以|因此|∴|⇒|=/.test(l));
    const candidate = (keyLines.length > 0 ? keyLines.slice(0, 3) : lines.slice(0, 3)).join('\n');
    return candidate.length > 260 ? `${candidate.slice(0, 260)}...` : candidate;
  })();
  const hasLongAnswer = rawAnswerText.trim().length > conciseAnswerText.length + 20;

  const handleRate = async (rating) => {
    if (!currentCard || isSubmitting) return;
    setIsSubmitting(true);
    setSubmitError('');
    triggerHaptic(rating >= 3 ? 'success' : 'light');

    try {
      const res = await authFetch('/api/mistakes/review-feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mistake_id: currentCard.id,
          profile_id: currentProfileId || 'default',
          rating: rating // 1: Again, 2: Hard, 3: Good, 4: Easy
        })
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setSubmitError(data.error || `复习进度保存失败 (${res.status})，请重试`);
        setIsSubmitting(false);
        return;
      }
      onMistakeUpdated && onMistakeUpdated(currentCard.id, data);

      // 仅在后端真实落库后推进统计与卡片，避免接口报错却展示虚假通关
      setStats(prev => {
        const key = rating === 1 ? 'again' : rating === 2 ? 'hard' : rating === 3 ? 'good' : 'easy';
        return { ...prev, [key]: prev[key] + 1 };
      });

      // 遵循 FSRS 遗忘即时重排：评 1 (Again) 且尚未重排过的卡片插回队尾，本轮再巩固 1 次
      let totalAfter = cards.length;
      if (rating === 1 && !currentCard._retried) {
        totalAfter = cards.length + 1;
        setCards(prev => [...prev, { ...currentCard, _retried: true }]);
      }

      setIsSubmitting(false);
      setIsFlipped(false);
      setShowFullAnswer(false);

      if (currentIndex + 1 < totalAfter) {
        setCurrentIndex(prev => prev + 1);
      } else {
        setIsFinished(true);
      }
    } catch (e) {
      console.error('Failed to submit FSRS rating:', e);
      setSubmitError('网络异常，未能保存本次 FSRS 记忆评估，请检查网络后重试。');
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="FSRS 3分钟闪卡冲刺"
      onClick={(e) => { if (e.target === e.currentTarget && onClose) onClose(); }}
      style={{
        position: 'fixed', inset: 0, width: '100%', height: '100dvh',
        background: 'rgba(15, 23, 42, 0.88)', backdropFilter: 'blur(10px)',
        display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 'var(--z-modal, 2000)',
        padding: '12px', paddingBottom: 'max(12px, env(safe-area-inset-bottom))', boxSizing: 'border-box'
      }}
    >
      <div className="fsrs-sprint-modal-card" style={{
        background: '#ffffff', borderRadius: '22px', width: '100%', maxWidth: '680px',
        maxHeight: '92dvh', overflow: 'hidden', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.4)',
        display: 'flex', flexDirection: 'column'
      }}>
        {/* Header */}
        <div style={{
          background: 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)',
          color: '#ffffff', padding: '14px 16px', flexShrink: 0,
          display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
            <span style={{ fontSize: '1.4rem', flexShrink: 0 }}>⚡</span>
            <div style={{ minWidth: 0 }}>
              <h3 style={{ margin: 0, fontSize: 'clamp(1rem, 3.6vw, 1.18rem)', fontWeight: 800, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                FSRS 3分钟闪卡冲刺
              </h3>
              <div style={{ fontSize: '0.76rem', color: '#e0e7ff', marginTop: '2px' }}>
                科学间隔重复 · 消除遗忘临界点
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭闪卡冲刺"
            style={{
              background: 'rgba(255,255,255,0.14)', border: 'none', color: '#ffffff', borderRadius: '10px',
              fontSize: '1.15rem', cursor: 'pointer', minWidth: '40px', minHeight: '40px', flexShrink: 0,
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center'
            }}
          >
            ✕
          </button>
        </div>

        {/* Content Area */}
        {cards.length === 0 ? (
          <div style={{ padding: '48px 24px', textAlign: 'center', color: '#64748b' }}>
            <div style={{ fontSize: '3rem', marginBottom: '12px' }}>🎉</div>
            <h4 style={{ margin: '0 0 8px', color: '#1e293b', fontSize: '1.1rem' }}>
              当前没有待冲刺的错题！
            </h4>
            <p style={{ margin: 0, fontSize: '0.9rem' }}>
              所有错题均已被 FSRS 调度在未来记忆复习周期中，你太棒了！
            </p>
            <button
              onClick={onClose}
              style={{
                marginTop: '20px', padding: '8px 24px', borderRadius: '10px',
                background: '#4f46e5', color: '#fff', border: 'none', fontWeight: 600, cursor: 'pointer'
              }}
            >
              返回错题本
            </button>
          </div>
        ) : isFinished ? (
          /* Finished Report */
          <div style={{ padding: '36px 24px', textAlign: 'center' }}>
            <div style={{ fontSize: '3.5rem', marginBottom: '8px' }}>🏆</div>
            <h3 style={{ margin: '0 0 8px', color: '#1e293b', fontSize: '1.35rem', fontWeight: 800 }}>
              本次闪卡冲刺全部通关！
            </h3>
            <p style={{ margin: '0 0 24px', color: '#64748b', fontSize: '0.92rem' }}>
              FSRS 记忆内核已重塑完成，下次艾宾浩斯复习节点已动态排期。
            </p>

            <div style={{
              display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))', gap: '10px',
              maxWidth: '460px', margin: '0 auto 28px'
            }}>
              <div style={{ background: '#fef2f2', padding: '12px', borderRadius: '12px', border: '1px solid #fee2e2' }}>
                <div style={{ color: '#ef4444', fontWeight: 800, fontSize: '1.3rem' }}>{stats.again}</div>
                <div style={{ color: '#991b1b', fontSize: '0.78rem' }}>忘记 (重学)</div>
              </div>
              <div style={{ background: '#fffbeb', padding: '12px', borderRadius: '12px', border: '1px solid #fef3c7' }}>
                <div style={{ color: '#f59e0b', fontWeight: 800, fontSize: '1.3rem' }}>{stats.hard}</div>
                <div style={{ color: '#92400e', fontSize: '0.78rem' }}>困难 (加练)</div>
              </div>
              <div style={{ background: '#ecfdf5', padding: '12px', borderRadius: '12px', border: '1px solid #d1fae5' }}>
                <div style={{ color: '#10b981', fontWeight: 800, fontSize: '1.3rem' }}>{stats.good}</div>
                <div style={{ color: '#065f46', fontSize: '0.78rem' }}>掌握 (良好)</div>
              </div>
              <div style={{ background: '#eff6ff', padding: '12px', borderRadius: '12px', border: '1px solid #dbeafe' }}>
                <div style={{ color: '#3b82f6', fontWeight: 800, fontSize: '1.3rem' }}>{stats.easy}</div>
                <div style={{ color: '#1e40af', fontSize: '0.78rem' }}>熟练 (轻松)</div>
              </div>
            </div>

            <button
              onClick={onClose}
              style={{
                padding: '10px 32px', borderRadius: '12px',
                background: 'linear-gradient(135deg, #4f46e5, #7c3aed)',
                color: '#fff', border: 'none', fontWeight: 700, fontSize: '1rem',
                cursor: 'pointer', boxShadow: '0 4px 12px rgba(79, 70, 229, 0.3)'
              }}
            >
              完成并收起闪卡
            </button>
          </div>
        ) : (
          /* Card View */
          <div style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* Progress Bar */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#64748b' }}>
                卡片 {currentIndex + 1} / {cards.length}
              </span>
              <div style={{
                background: '#e2e8f0', width: '60%', height: '8px', borderRadius: '4px', overflow: 'hidden'
              }}>
                <div style={{
                  background: 'linear-gradient(90deg, #4f46e5, #7c3aed)',
                  height: '100%',
                  width: `${((currentIndex + 1) / cards.length) * 100}%`,
                  transition: 'width 0.3s ease'
                }} />
              </div>
              <span style={{
                fontSize: '0.75rem', fontWeight: 700, color: '#4f46e5',
                background: '#e0e7ff', padding: '2px 8px', borderRadius: '6px'
              }}>
                {currentCard.subject || '错题'}
              </span>
            </div>

            {/* Flashcard Body（独立可滚区，确保底部 4 项 FSRS 评分按钮始终可见可点、不被长答案顶出视口） */}
            <div
              onClick={() => {
                setIsFlipped(prev => !prev);
                triggerHaptic('light');
              }}
              style={{
                minHeight: '190px',
                maxHeight: '42dvh',
                overflowY: 'auto',
                background: isFlipped ? '#f8fafc' : '#ffffff',
                border: isFlipped ? '2px solid #818cf8' : '2px dashed #cbd5e1',
                borderRadius: '16px',
                padding: '16px',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                transition: 'all 0.25s ease',
                boxShadow: isFlipped ? '0 10px 25px -5px rgba(99, 102, 241, 0.15)' : 'none'
              }}
            >
              <div>
                <div style={{
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px', marginBottom: '10px'
                }}>
                  <span style={{
                    fontSize: '0.76rem', fontWeight: 800, whiteSpace: 'nowrap',
                    color: isFlipped ? '#4f46e5' : '#059669',
                    background: isFlipped ? '#e0e7ff' : '#dcfce7',
                    padding: '3px 9px', borderRadius: '12px'
                  }}>
                    {isFlipped ? '💡 背面：核心要点与解析' : '❓ 正面：先在脑海中回忆'}
                  </span>
                  <span style={{ fontSize: '0.76rem', color: '#64748b', whiteSpace: 'nowrap' }}>
                    {isFlipped ? '点击翻回正面' : '点击翻转看答案'}
                  </span>
                </div>

                {/* Card Content（约束公式与长文本水平溢出，防止 360px 卡片撑破） */}
                {!isFlipped ? (
                  <div style={{ fontSize: '1rem', color: '#1e293b', lineHeight: '1.6', fontWeight: 500, maxWidth: '100%', overflowX: 'auto', overflowWrap: 'anywhere', wordBreak: 'break-word' }}>
                    <MessageContentBoundary resetKey={currentCard.query} fallbackText={currentCard.query || ''}>
                      <ReactMarkdown
                        remarkPlugins={[remarkMath, remarkGfm]}
                        rehypePlugins={[[rehypeKatex, { throwOnError: false, strict: false }]]}
                      >
                        {preprocessLatex(currentCard.query || '')}
                      </ReactMarkdown>
                    </MessageContentBoundary>
                    {currentCard.image_url && /^(?:data:image\/(png|jpeg|jpg|webp|gif|bmp);base64,|https:\/\/)/i.test(String(currentCard.image_url).trim()) && (
                      <div style={{ marginTop: '12px' }}>
                        <img
                          src={currentCard.image_url}
                          alt="错题原图"
                          style={{ maxWidth: '100%', maxHeight: '160px', borderRadius: '10px', border: '1px solid #e2e8f0', objectFit: 'contain' }}
                        />
                      </div>
                    )}
                    {currentCard.reason && (
                      <div style={{ marginTop: '12px', fontSize: '0.84rem', color: '#b45309', background: '#fef3c7', padding: '6px 10px', borderRadius: '8px' }}>
                        ⚠️ 曾犯错因：{currentCard.reason}
                      </div>
                    )}
                  </div>
                ) : (
                  <div style={{ fontSize: '0.92rem', color: '#334155', lineHeight: '1.6', maxWidth: '100%', overflowX: 'auto', overflowWrap: 'anywhere', wordBreak: 'break-word' }}>
                    <div style={{ fontWeight: 700, color: '#1e293b', marginBottom: '6px' }}>核心思路与答案要点：</div>
                    <MessageContentBoundary resetKey={showFullAnswer ? rawAnswerText : conciseAnswerText} fallbackText={showFullAnswer ? rawAnswerText : conciseAnswerText}>
                      <ReactMarkdown
                        remarkPlugins={[remarkMath, remarkGfm]}
                        rehypePlugins={[[rehypeKatex, { throwOnError: false, strict: false }]]}
                      >
                        {preprocessLatex(showFullAnswer ? rawAnswerText : conciseAnswerText)}
                      </ReactMarkdown>
                    </MessageContentBoundary>
                    {hasLongAnswer && (
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); setShowFullAnswer(v => !v); }}
                        style={{
                          marginTop: '6px', background: '#eef2ff', color: '#4338ca', border: '1px solid #c7d2fe',
                          borderRadius: '8px', padding: '4px 10px', fontSize: '0.78rem', fontWeight: 600, cursor: 'pointer'
                        }}
                      >
                        {showFullAnswer ? '收起完整对话详情 ▲' : '展开完整名师引导记录 ▼'}
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Tap to flip prompt */}
              {!isFlipped && (
                <div style={{ textAlign: 'center', color: '#94a3b8', fontSize: '0.82rem', marginTop: '16px' }}>
                  👇 想好思路后，点击卡片翻转对答案
                </div>
              )}
            </div>

            {/* FSRS Rating Buttons (Active only when flipped) */}
            {submitError && (
              <div style={{ padding: '8px 12px', borderRadius: '10px', background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', fontSize: '0.84rem', textAlign: 'center', fontWeight: 600 }}>
                ⚠️ {submitError}
              </div>
            )}
            {isFlipped ? (
              <div>
                <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#475569', marginBottom: '8px', textAlign: 'center' }}>
                  评估你的回忆准确度与流畅度 (FSRS-v4.5)：
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); handleRate(1); }}
                    disabled={isSubmitting}
                    style={{
                      background: '#fee2e2', color: '#991b1b', border: '1px solid #f87171',
                      padding: '10px 8px', borderRadius: '12px', fontWeight: 700, fontSize: '0.85rem',
                      cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px'
                    }}
                  >
                    <span>🔴 忘记</span>
                    <span style={{ fontSize: '0.7rem', fontWeight: 'normal', color: '#b91c1c' }}>完全没思路</span>
                  </button>

                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); handleRate(2); }}
                    disabled={isSubmitting}
                    style={{
                      background: '#fef3c7', color: '#92400e', border: '1px solid #fbbf24',
                      padding: '10px 8px', borderRadius: '12px', fontWeight: 700, fontSize: '0.85rem',
                      cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px'
                    }}
                  >
                    <span>🟠 困难</span>
                    <span style={{ fontSize: '0.7rem', fontWeight: 'normal', color: '#b45309' }}>想得很费劲</span>
                  </button>

                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); handleRate(3); }}
                    disabled={isSubmitting}
                    style={{
                      background: '#dcfce7', color: '#166534', border: '1px solid #4ade80',
                      padding: '10px 8px', borderRadius: '12px', fontWeight: 700, fontSize: '0.85rem',
                      cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px'
                    }}
                  >
                    <span>🟢 掌握</span>
                    <span style={{ fontSize: '0.7rem', fontWeight: 'normal', color: '#15803d' }}>能正确解答</span>
                  </button>

                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); handleRate(4); }}
                    disabled={isSubmitting}
                    style={{
                      background: '#dbeafe', color: '#1e40af', border: '1px solid #60a5fa',
                      padding: '10px 8px', borderRadius: '12px', fontWeight: 700, fontSize: '0.85rem',
                      cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px'
                    }}
                  >
                    <span>🔵 熟练</span>
                    <span style={{ fontSize: '0.7rem', fontWeight: 'normal', color: '#1d4ed8' }}>秒出答案</span>
                  </button>
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', justifyContent: 'center' }}>
                <button
                  type="button"
                  onClick={() => setIsFlipped(true)}
                  style={{
                    background: 'linear-gradient(135deg, #4f46e5, #7c3aed)',
                    color: '#ffffff', border: 'none', padding: '10px 24px', borderRadius: '12px',
                    fontWeight: 700, fontSize: '0.94rem', cursor: 'pointer',
                    boxShadow: '0 4px 12px rgba(79, 70, 229, 0.25)'
                  }}
                >
                  查看答案与自测评分 ↻
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
