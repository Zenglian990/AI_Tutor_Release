import React, { useRef, useState, useEffect } from 'react';
import html2canvas from 'html2canvas';
import { BRAND_NAME } from '../config/brand';
import { saveOrShareImage } from '../utils/nativeShare';
import { computeSafeHtml2CanvasScale } from '../utils/image';
import { authFetch } from '../store/useStore';
import useModalBehavior from '../hooks/useModalBehavior';

function getStageLabel(gradeCode) {
  const num = parseInt(String(gradeCode || '7').replace(/\D/g, ''), 10) || 7;
  if (num <= 6) return { stage: '小学', examTarget: '夯实基础' };
  if (num <= 9) return { stage: '初中', examTarget: '中考进阶' };
  return { stage: '高中', examTarget: '高考冲刺' };
}

/**
 * DailyAchievementCardModal
 * 微信级晚间学情成果日报卡（严格基于真实学习数据，杜绝硬编码假战报）
 */
export default function DailyAchievementCardModal({
  isOpen,
  onClose,
  profileId = '',
  studentName = '同学',
  currentGrade = '7_up',
  subject = '数学',
  studyMinutes = 0,
  masteredCount = 0,
  feynmanStars = 0,
  recentTopics = []
}) {
  const [copied, setCopied] = useState(false);
  const [exportingImg, setExportingImg] = useState(false);
  const [serverSummary, setServerSummary] = useState(null);
  const cardRef = useRef(null);
  useModalBehavior(isOpen, onClose, { label: '今日学情战报海报' });

  // 打开时从后端拉取今日真实全科汇总（与家长便签/统计看板保持单一事实源，切科不归零且不混入昨天历史）
  useEffect(() => {
    if (!isOpen || !profileId) return;
    let active = true;
    const controller = new AbortController();
    const qs = new URLSearchParams({
      profile_id: profileId,
      grade: currentGrade || '7_up',
      subject: subject || '数学',
      student_name: studentName || '同学'
    });
    authFetch(`/api/parent/daily-memo?${qs.toString()}`, { signal: controller.signal })
      .then(r => (r.ok ? r.json() : null))
      .then(json => {
        if (active && json && json.success) setServerSummary(json);
      })
      .catch(() => {});
    return () => {
      active = false;
      try { controller.abort(); } catch {}
    };
  }, [isOpen, profileId, currentGrade, subject, studentName]);

  if (!isOpen) return null;

  const effectiveMinutes = serverSummary ? (serverSummary.activeMinutes || 0) : studyMinutes;
  const effectiveTurns = serverSummary ? (serverSummary.todayChatCount || 0) : masteredCount;
  const effectiveReviewed = serverSummary ? (serverSummary.todayMistakesSolved || 0) : 0;
  const effectiveSubject = (serverSummary && serverSummary.activeSubject) ? serverSummary.activeSubject : subject;

  const cleanTopics = (Array.isArray(recentTopics) ? recentTopics : [])
    .map(t => String(t || '').replace(/\[ACTION_[A-Z0-9_]+\]\s*/g, '').trim())
    .filter(Boolean);

  const handleDownloadPoster = async () => {
    if (!cardRef.current || exportingImg) return;
    setExportingImg(true);
    try {
      const safeScale = computeSafeHtml2CanvasScale(cardRef.current, 2);
      const canvas = await html2canvas(cardRef.current, {
        scale: safeScale,
        backgroundColor: '#ffffff',
        useCORS: true
      });
      await saveOrShareImage({
        dataUrl: canvas.toDataURL('image/png'),
        filename: `${BRAND_NAME}战报_${studentName}_${new Date().toISOString().slice(0, 10)}.png`,
        title: `${studentName}的${BRAND_NAME}今日战报`,
        text: `${studentName}今日在${BRAND_NAME}的学习成果战报，请查收！`
      });
    } catch (err) {
      console.warn('[DailyCard] Export image failed:', err);
    } finally {
      setExportingImg(false);
    }
  };

  const todayStr = new Date().toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long'
  });

  const { stage, examTarget } = getStageLabel(currentGrade);
  const safeStars = Math.max(0, Math.min(5, Number(feynmanStars) || 0));
  const hasRealStudy = effectiveMinutes > 0 || effectiveTurns > 0 || effectiveReviewed > 0;

  const shareText = hasRealStudy
    ? `【${BRAND_NAME} · 今日真实学情日报】\n` +
      `📅 日期：${todayStr}\n` +
      `👤 学生：${studentName}（${stage} · ${effectiveSubject}）\n` +
      `⏱️ 今日真实专注：${effectiveMinutes} 分钟\n` +
      `🎯 互动攻克题目：${effectiveTurns} 轮${effectiveReviewed > 0 ? ` · 复盘错题 ${effectiveReviewed} 道` : ''}\n` +
      `🌟 费曼讲题认证：${safeStars > 0 ? '⭐'.repeat(safeStars) : '今日待挑战'}\n` +
      `👨‍🏫 伴学寄语：“保持每日稳步推导与错题复盘，${examTarget}，稳扎稳打！”`
    : `【${BRAND_NAME} · 今日学情日报】\n📅 日期：${todayStr}\n👤 学生：${studentName}（${stage}）\n今日暂未产生有效学习记录，完成 1 次名师答疑、速算或错题复盘后即可生成专属战报！`;

  const handleCopyText = () => {
    try {
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(shareText);
      } else if (typeof document.execCommand === 'function') {
        const ta = document.createElement('textarea');
        ta.value = shareText;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
    } catch {}
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="每日学情战报海报"
      onClick={(e) => { if (e.target === e.currentTarget && onClose) onClose(); }}
      style={{
        position: 'fixed', inset: 0, width: '100%', height: '100dvh',
        background: 'rgba(15, 23, 42, 0.88)', backdropFilter: 'blur(10px)',
        display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1300,
        padding: '12px', paddingBottom: 'max(12px, env(safe-area-inset-bottom))', boxSizing: 'border-box'
      }}
    >
      <div className="daily-achievement-modal-card" style={{
        background: '#ffffff', color: '#0f172a', borderRadius: '24px', width: '100%', maxWidth: '480px',
        maxHeight: '92dvh', overflowY: 'auto', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.4)',
        display: 'flex', flexDirection: 'column'
      }}>
        {/* Full Printable Poster Wrapper */}
        <div ref={cardRef} style={{ borderRadius: '24px 24px 0 0', overflow: 'hidden', background: '#ffffff' }}>
        {/* Card Header Poster */}
        <div style={{
          background: 'linear-gradient(135deg, #1e1b4b 0%, #312e81 50%, #4338ca 100%)',
          color: '#ffffff', padding: '24px 20px 18px', borderRadius: '24px 24px 0 0',
          position: 'relative', overflow: 'hidden'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '12px', flexWrap: 'wrap' }}>
            <span style={{
              background: 'rgba(255,255,255,0.15)',
              padding: '3px 10px', borderRadius: '20px', fontSize: '0.75rem', fontWeight: 700, color: '#fef08a'
            }}>
              🏅 {BRAND_NAME} · 每日真实战报 ({stage})
            </span>
            <span style={{ fontSize: '0.76rem', color: '#c7d2fe' }}>{todayStr}</span>
          </div>

          <h2 style={{ margin: '0 0 6px', fontSize: '1.35rem', fontWeight: 800, color: '#ffffff' }}>
            {studentName}的每日成长印记
          </h2>
          <div style={{ fontSize: '0.84rem', color: '#e0e7ff' }}>
            {hasRealStudy ? '真实记录每一次思考与突破，拒绝虚假打卡' : '今日尚未开启有效学习，完成首道练习后自动点亮'}
          </div>

          {/* 3 Core Stats Badges */}
          <div style={{
            display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px', marginTop: '18px',
            background: 'rgba(255,255,255,0.1)', padding: '12px', borderRadius: '16px'
          }}>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#fef08a' }}>{effectiveMinutes}</div>
              <div style={{ fontSize: '0.72rem', color: '#c7d2fe' }}>专注时长 (分)</div>
            </div>
            <div style={{ textAlign: 'center', borderLeft: '1px solid rgba(255,255,255,0.2)', borderRight: '1px solid rgba(255,255,255,0.2)' }}>
              <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#86efac' }}>{effectiveTurns}</div>
              <div style={{ fontSize: '0.72rem', color: '#c7d2fe' }}>有效研讨 (轮)</div>
            </div>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#f472b6' }}>
                {safeStars > 0 ? `${safeStars}★` : '待解锁'}
              </div>
              <div style={{ fontSize: '0.72rem', color: '#c7d2fe' }}>费曼讲题星级</div>
            </div>
          </div>
        </div>

        {/* Card Body Details */}
        <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {hasRealStudy ? (
            <>
              <div style={{ background: '#f8fafc', padding: '14px', borderRadius: '14px', border: '1px solid #e2e8f0' }}>
                <div style={{ fontSize: '0.82rem', fontWeight: 800, color: '#1e293b', marginBottom: '8px' }}>
                  🎯 今日真实研讨足迹（{effectiveSubject}）：
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.82rem', color: '#334155' }}>
                  {cleanTopics.length > 0 ? cleanTopics.slice(0, 3).map((topic, idx) => (
                    <div key={idx}>• {topic}</div>
                  )) : (
                    <div>• 今日已完成 {effectiveTurns} 轮启发式互动学习{effectiveReviewed > 0 ? `并复盘 ${effectiveReviewed} 道错题` : ''}，保持了独立思考节奏</div>
                  )}
                </div>
              </div>

              <div style={{ background: '#fdf4ff', padding: '14px', borderRadius: '14px', border: '1px solid #f5d0fe' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
                  <span style={{ fontSize: '1.1rem' }}>👨‍🏫</span>
                  <span style={{ fontSize: '0.82rem', fontWeight: 800, color: '#86198f' }}>伴学评语：</span>
                </div>
                <p style={{ margin: 0, fontSize: '0.82rem', color: '#701a75', lineHeight: '1.5' }}>
                  “{studentName}今天真实投入了 {effectiveMinutes} 分钟思考练习。建议睡前花 3 分钟翻看错题本巩固记忆，{examTarget}，稳步前行！”
                </p>
              </div>
            </>
          ) : (
            <div style={{
              background: '#f8fafc', padding: '18px 16px', borderRadius: '14px',
              border: '1px dashed #cbd5e1', textAlign: 'center', color: '#475569'
            }}>
              <div style={{ fontSize: '1.8rem', marginBottom: '8px' }}>📝</div>
              <div style={{ fontWeight: 700, fontSize: '0.92rem', color: '#1e293b', marginBottom: '6px' }}>
                今日尚无真实学习记录
              </div>
              <p style={{ margin: 0, fontSize: '0.82rem', lineHeight: 1.6 }}>
                为了保证每一份发给家长的战报都 100% 真实可信，系统不会生成虚构时长或假考点。去问老师一道题、刷一组口算或复盘一道错题，即可点亮今日战报！
              </p>
            </div>
          )}
        </div>
        </div>

        {/* Actions */}
        <div style={{ display: 'flex', gap: '8px', padding: '0 20px 20px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={handleDownloadPoster}
              disabled={exportingImg}
              style={{
                flex: 1, padding: '10px 12px', borderRadius: '12px',
                background: 'linear-gradient(135deg, #059669, #10b981)',
                color: '#ffffff', border: 'none', fontWeight: 700, fontSize: '0.85rem', cursor: exportingImg ? 'wait' : 'pointer',
                whiteSpace: 'nowrap'
              }}
            >
              {exportingImg ? '⏳ 生成中...' : '🖼️ 保存战报图片'}
            </button>
            <button
              type="button"
              onClick={handleCopyText}
              style={{
                flex: 1, padding: '10px 12px', borderRadius: '12px',
                background: copied ? '#10b981' : 'linear-gradient(135deg, #4338ca, #3730a3)',
                color: '#ffffff', border: 'none', fontWeight: 700, fontSize: '0.85rem', cursor: 'pointer',
                whiteSpace: 'nowrap'
              }}
            >
              {copied ? '✅ 已复制真实日报文案' : '📋 复制微信战报'}
            </button>
            <button
              type="button"
              onClick={onClose}
              style={{
                padding: '10px 16px', borderRadius: '12px',
                background: '#f1f5f9', color: '#334155', border: '1px solid #cbd5e1',
                fontWeight: 600, fontSize: '0.85rem', cursor: 'pointer'
              }}
            >
              关闭
            </button>
        </div>
      </div>
    </div>
  );
}
