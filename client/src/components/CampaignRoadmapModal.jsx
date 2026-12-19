import React, { useEffect, useState } from 'react';
import { authFetch, getApiUrl } from '../store/useStore';
import useModalBehavior from '../hooks/useModalBehavior';

/**
 * CampaignRoadmapModal
 * 长周期宏观战役沙盘与中考/期末预测推演
 */
export default function CampaignRoadmapModal({ isOpen, onClose, currentProfileId = 'default', grade = '7_up', subject = '数学', studentName = '同学' }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');

  const [retrySeq, setRetrySeq] = useState(0);
  useModalBehavior(isOpen, onClose, { label: '学业战役推演沙盘' });

  const gradeNum = parseInt(String(grade || '7').replace(/\D/g, ''), 10) || 7;
  const stageExamLabel = gradeNum >= 10 ? '新高考/月考' : (gradeNum <= 6 ? '单元/期末' : '中考/期末');

  const fetchRoadmap = () => {
    setRetrySeq(s => s + 1);
  };

  useEffect(() => {
    if (!isOpen) return undefined;
    const controller = new AbortController();
    setLoading(true);
    setLoadError('');
    authFetch(`${getApiUrl()}/api/campaign/roadmap?profile_id=${encodeURIComponent(currentProfileId)}&grade=${encodeURIComponent(grade)}&subject=${encodeURIComponent(subject)}`, { signal: controller.signal })
      .then(async res => {
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.success) throw new Error(json.error || `请求失败 (${res.status})`);
        if (!controller.signal.aborted) setData(json);
      })
      .catch(e => {
        if (!controller.signal.aborted && e?.name !== 'AbortError') {
          console.warn('Roadmap fetch error:', e);
          setData(null);
          setLoadError(e.message || '无法拉取战役推演数据，请稍后重试');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => { controller.abort(); };
  }, [isOpen, currentProfileId, grade, subject, retrySeq]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="长周期宏观战役沙盘"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100vw',
        height: '100dvh',
        background: 'rgba(0, 0, 0, 0.8)',
        backdropFilter: 'blur(10px)',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 1300,
        padding: '12px',
        boxSizing: 'border-box'
      }}
    >
      <div className="roadmap-modal-card" style={{
        background: 'var(--bg-secondary, #0f172a)',
        border: '1px solid var(--border-color, rgba(255, 255, 255, 0.1))',
        color: 'var(--text-primary, #f8fafc)',
        width: '100%',
        maxWidth: '840px',
        maxHeight: '90dvh',
        borderRadius: '20px',
        padding: 'clamp(14px, 3vw, 24px)',
        overflowY: 'auto',
        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
        boxSizing: 'border-box'
      }}>
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '20px', gap: '10px' }}>
          <div style={{ minWidth: 0 }}>
            <h2 style={{ margin: 0, fontSize: 'clamp(1.1rem, 4vw, 1.4rem)', color: 'var(--accent-color, #0284c7)', lineHeight: 1.35 }}>
              🏛️ {studentName}专属：长周期宏观战役沙盘
            </h2>
            <p style={{ margin: '4px 0 0 0', color: 'var(--text-secondary, #64748b)', fontSize: '0.86rem', lineHeight: 1.45 }}>
              从{data?.examName || stageExamLabel}宏观全局把控，告别走马观花，步步为营锁定核心分
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭战役沙盘"
            style={{
              background: 'rgba(148, 163, 184, 0.16)', border: '1px solid rgba(148, 163, 184, 0.25)',
              color: 'var(--text-secondary, #94a3b8)', fontSize: '1.2rem', cursor: 'pointer',
              width: '40px', height: '40px', borderRadius: '10px',
              display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
            }}
          >✕</button>
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '40px', color: '#94a3b8' }}>正在推演宏观知识网格...</div>
        ) : loadError || !data ? (
          <div style={{ textAlign: 'center', padding: '36px 20px', background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.35)', borderRadius: '14px' }}>
            <div style={{ fontSize: '1.8rem', marginBottom: '8px' }}>⚠️</div>
            <div style={{ color: '#fca5a5', fontSize: '0.95rem', marginBottom: '12px' }}>
              {loadError || '暂未获取到真实的战役进度数据，系统拒绝展示虚拟估算分。'}
            </div>
            <button
              type="button"
              onClick={fetchRoadmap}
              style={{ padding: '8px 20px', borderRadius: '10px', border: 'none', background: '#2563eb', color: '#fff', fontWeight: 600, cursor: 'pointer' }}
            >
              🔄 重新拉取真实学情
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {/* Score & Tier Banner */}
            <div style={{
              background: 'linear-gradient(135deg, rgba(56, 189, 248, 0.15), rgba(99, 102, 241, 0.15))',
              border: '1px solid rgba(56, 189, 248, 0.3)',
              borderRadius: '16px',
              padding: '18px 24px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '12px'
            }}>
              <div>
                <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary, #64748b)' }}>当前战役阶段能力推演分（{data.examName || stageExamLabel}）</span>
                <div style={{ fontSize: '2rem', fontWeight: 'bold', color: 'var(--accent-color, #0284c7)', marginTop: '4px' }}>
                  {data.simulatedScore}
                </div>
                <span style={{ fontSize: '0.82rem', background: '#2563eb', color: '#fff', padding: '2px 8px', borderRadius: '12px' }}>
                  {data.scoreTier}
                </span>
              </div>
              <div style={{ textAlign: 'right' }}>
                <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary, #64748b)' }}>知识网格已点亮</span>
                <div style={{ fontSize: '1.6rem', fontWeight: 'bold', color: '#059669', marginTop: '4px' }}>
                  {data?.coveragePercentage ?? 0}%
                </div>
                <span style={{ fontSize: '0.82rem', color: 'var(--text-primary, #cbd5e1)' }}>
                  已通关 {data?.masteredCount || 0} / {data?.totalNodesCount || 10} 关键节点
                </span>
              </div>
            </div>

            {/* Strategic Advice */}
            <div style={{ background: 'var(--card-bg, rgba(255, 255, 255, 0.05))', borderRadius: '12px', padding: '14px 18px', border: '1px solid var(--border-color, rgba(255,255,255,0.08))', borderLeft: '4px solid #0284c7' }}>
              <strong style={{ color: 'var(--accent-color, #0284c7)' }}>🎯 名师战役指挥所建议：</strong>
              <p style={{ margin: '6px 0 0 0', fontSize: '0.92rem', color: 'var(--text-primary, #e2e8f0)', lineHeight: '1.5' }}>
                {data?.strategicAdvice}
              </p>
            </div>

            {/* 4 Campaign Milestones */}
            <div>
              <h4 style={{ margin: '0 0 12px 0', color: 'var(--text-primary, #f8fafc)', fontSize: '1.05rem' }}>🚩 四大战役冲刺里程碑：</h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {data?.milestones?.map(m => (
                  <div key={m.id} style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '8px',
                    padding: '12px 14px',
                    borderRadius: '12px',
                    background: m.achieved ? 'rgba(16, 185, 129, 0.1)' : 'var(--card-bg, rgba(255, 255, 255, 0.03))',
                    border: m.achieved ? '1px solid rgba(16, 185, 129, 0.4)' : '1px solid var(--border-color, rgba(255, 255, 255, 0.08))'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0, flex: '1 1 180px' }}>
                      <span style={{ fontSize: '1.2rem', flexShrink: 0 }}>{m.achieved ? '✅' : '⏳'}</span>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: '600', color: m.achieved ? '#059669' : 'var(--text-primary, #f1f5f9)' }}>{m.title}</div>
                        <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary, #64748b)' }}>冲刺目标覆盖率：{m.targetPct}%</span>
                      </div>
                    </div>
                    <span style={{ fontSize: '0.88rem', color: 'var(--accent-color, #0284c7)', fontWeight: 'bold', whiteSpace: 'nowrap' }}>
                      保底 {m.scoreRange}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
