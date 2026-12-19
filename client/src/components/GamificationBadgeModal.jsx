import React, { useState, useEffect } from 'react';
import { authFetch } from '../store/useStore';
import useModalBehavior from '../hooks/useModalBehavior';
import {
  adaptRankTierName,
  adaptBadgeTitle,
  isBadgeUnlocked,
  adaptPeerTitle,
  getPeerBondSectionTitle
} from '../utils/gamificationLabels';

/**
 * GamificationBadgeModal
 * 学霸心智模型：段位勋章、连胜成长与多巴胺激励体系
 */
export default function GamificationBadgeModal({
  isOpen,
  onClose,
  currentProfileId,
  currentGrade = '7_up',
  studentName = '同学',
  onOpenStreakCalendar
}) {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [retrySeq, setRetrySeq] = useState(0);
  useModalBehavior(isOpen, onClose, { label: '学霸段位与勋章成长殿堂' });

  useEffect(() => {
    if (!isOpen) return undefined;
    const controller = new AbortController();
    async function fetchGamification() {
      setLoading(true);
      setLoadError('');
      try {
        const gradeParam = currentGrade ? `&grade=${encodeURIComponent(currentGrade)}` : '';
        const res = await authFetch(`/api/gamification/profile?profile_id=${encodeURIComponent(currentProfileId || 'default')}&student_name=${encodeURIComponent(studentName)}${gradeParam}`, { signal: controller.signal });
        if (!res.ok) throw new Error(`段位数据拉取失败 (${res.status})`);
        const json = await res.json();
        if (!controller.signal.aborted) setData(json);
      } catch (e) {
        if (!controller.signal.aborted && e?.name !== 'AbortError') {
          console.warn('Failed to load gamification profile:', e);
          setData(null);
          setLoadError(e.message || '无法加载学霸段位数据，请检查网络后重试');
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    fetchGamification();
    return () => { controller.abort(); };
  }, [isOpen, currentProfileId, currentGrade, studentName, retrySeq]);

  if (!isOpen) return null;

  const allBadgesCatalog = [
    { key: '初露锋芒', name: '初露锋芒', icon: '🌱', desc: '开启第一次 AI 名师伴学探索' },
    { key: '名师门徒', name: '名师门徒', icon: '📜', desc: '践行苏格拉底分步引导不抄答案' },
    { key: '草稿大师', name: '草稿大师', icon: '📝', desc: '在演练草稿纸上动手推导演算' },
    { key: '费曼小导师', name: adaptBadgeTitle('费曼小导师', currentGrade), icon: '🔄', desc: '成功向老师反向讲透一道题' },
    { key: '错题粉碎机', name: '错题粉碎机', icon: '🛡️', desc: '艾宾浩斯复盘消灭 5 道以上错题' },
    { key: '黄金学者', name: '黄金学者', icon: '🥇', desc: '学霸段位突破 600 分里程碑' }
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="学霸心智段位与成长荣耀"
      onClick={onClose}
      style={{
        position: 'fixed',
        top: 0, left: 0, width: '100vw', height: '100dvh',
        background: 'rgba(0, 0, 0, 0.75)',
        backdropFilter: 'blur(10px)',
        display: 'flex', justifyContent: 'center', alignItems: 'center',
        zIndex: 'var(--z-modal, 2000)',
        padding: '12px',
        boxSizing: 'border-box'
      }}
    >
      <div
        className="badge-modal-card"
        onClick={e => e.stopPropagation()}
        style={{
          background: '#1e293b',
          color: '#f8fafc',
          width: '100%',
          maxWidth: 'min(680px, calc(100vw - 16px))',
          maxHeight: '90dvh',
          borderRadius: '24px',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          border: '1px solid rgba(245, 158, 11, 0.3)'
        }}
      >
        {/* Header */}
        <div style={{
          padding: '16px 20px',
          background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.2), rgba(234, 88, 12, 0.1))',
          borderBottom: '1px solid rgba(245, 158, 11, 0.2)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '10px',
          flexShrink: 0
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
            <span style={{ fontSize: '1.8rem', flexShrink: 0 }}>👑</span>
            <div style={{ minWidth: 0 }}>
              <h3 style={{ margin: 0, fontSize: 'clamp(0.98rem, 4vw, 1.15rem)', fontWeight: 800, color: '#fbbf24', lineHeight: 1.3 }}>
                学霸心智段位与成长荣耀
              </h3>
              <p style={{ margin: '3px 0 0 0', fontSize: '0.8rem', color: '#94a3b8' }}>
                激发内在自驱力 · 拒绝死记硬背 · 养成每日专注好习惯
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭学霸段位"
            style={{
              background: 'rgba(148, 163, 184, 0.16)',
              border: '1px solid rgba(148, 163, 184, 0.28)',
              color: '#94a3b8',
              fontSize: '1.2rem',
              cursor: 'pointer',
              width: '40px',
              height: '40px',
              borderRadius: '10px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}
          >
            ✕
          </button>
        </div>

        {/* Content */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '20px' }}>
          {loading ? (
            <div style={{ textAlign: 'center', padding: '40px', color: '#94a3b8' }}>
              ⏳ 正在加载学霸段位数据...
            </div>
          ) : loadError || !data ? (
            <div style={{ textAlign: 'center', padding: '32px 16px', background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.35)', borderRadius: '14px' }}>
              <div style={{ fontSize: '2rem', marginBottom: '8px' }}>⚠️</div>
              <div style={{ color: '#f87171', fontSize: '0.92rem', marginBottom: '12px' }}>
                {loadError || '暂未获取到段位成就数据，请重试。'}
              </div>
              <button
                type="button"
                onClick={() => setRetrySeq(s => s + 1)}
                style={{ padding: '8px 18px', borderRadius: '10px', border: 'none', background: '#2563eb', color: '#ffffff', fontWeight: 700, cursor: 'pointer' }}
              >
                🔄 重新加载
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              {/* Rank Hero Banner */}
              <div style={{
                background: 'linear-gradient(135deg, #0f172a, #1e293b)',
                border: '1px solid rgba(245, 158, 11, 0.4)',
                borderRadius: '20px',
                padding: '24px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '16px',
                boxShadow: '0 10px 25px -5px rgba(0,0,0,0.3)'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                  <div style={{
                    width: '68px',
                    height: '68px',
                    borderRadius: '20px',
                    background: 'radial-gradient(circle, rgba(245, 158, 11, 0.3), rgba(0,0,0,0.4))',
                    border: '2px solid #fbbf24',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '2.5rem'
                  }}>
                    {data.rankTier?.icon || '🥉'}
                  </div>
                  <div>
                    <div style={{ fontSize: '0.85rem', color: '#94a3b8' }}>当前学霸头衔</div>
                    <div style={{ fontSize: '1.4rem', fontWeight: 800, color: data.rankTier?.color || '#fbbf24' }}>
                      {adaptRankTierName(data.rankTier?.name || '青铜·求知学童', currentGrade)}
                    </div>
                    <div style={{ fontSize: '0.82rem', color: '#38bdf8', marginTop: '4px', display: 'flex', flexWrap: 'wrap', gap: '4px 8px' }}>
                      <span style={{ whiteSpace: 'nowrap' }}>🎯 已复盘 <strong>{data.reviewedMistakesCount ?? 0}</strong> 题</span>
                      <span style={{ whiteSpace: 'nowrap' }}>· 已消灭 <strong>{data.masteredMistakesCount ?? 0}</strong> 题</span>
                    </div>
                  </div>
                </div>

                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '0.85rem', color: '#94a3b8' }}>总探索积分</div>
                  <div style={{ fontSize: '1.8rem', fontWeight: 900, color: '#f8fafc' }}>
                    {data.rankPoints ?? 0} <span style={{ fontSize: '1rem', color: '#fbbf24' }}>EXP</span>
                  </div>
                  <div style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
                    距离下一段位还需：{Math.max((data.rankTier?.nextGoal || 300) - (data.rankPoints ?? 0), 0)} EXP
                  </div>
                </div>
              </div>

              {/* Duolingo-style Streak & Freeze Shield */}
              <div style={{
                background: 'linear-gradient(135deg, rgba(249, 115, 22, 0.15) 0%, rgba(234, 88, 12, 0.05) 100%)',
                borderRadius: '16px',
                padding: '16px 20px',
                border: '1px solid rgba(251, 146, 60, 0.3)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '12px'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <span style={{ fontSize: '32px', filter: 'drop-shadow(0 0 8px rgba(249, 115, 22, 0.6))' }}>🔥</span>
                  <div>
                    <div style={{ fontSize: '1rem', fontWeight: 800, color: '#fed7aa' }}>
                      连续学习连胜：{data.streak?.currentStreak ?? data.streakDays ?? 0} 天
                    </div>
                    <div style={{ fontSize: '0.8rem', color: '#fdba74' }}>
                      {data.streak?.isTodayCompleted ? '✨ 今日已完成打卡，连胜守护中' : '⚡ 今天还没向名师提问，快来守护连胜！'}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                  <div style={{ fontSize: '0.82rem', color: '#93c5fd', background: 'rgba(59, 130, 246, 0.15)', padding: '6px 10px', borderRadius: '10px', border: '1px solid rgba(59, 130, 246, 0.3)' }}>
                    🛡️ 冰冻卡: <strong>{data.streak?.streakFreezeCount ?? 2}</strong> 张
                  </div>
                  {onOpenStreakCalendar && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenStreakCalendar();
                      }}
                      style={{
                        background: 'linear-gradient(135deg, #f97316, #ea580c)',
                        color: '#ffffff',
                        border: 'none',
                        padding: '6px 12px',
                        borderRadius: '10px',
                        fontSize: '0.8rem',
                        fontWeight: 700,
                        cursor: 'pointer'
                      }}
                    >
                      📅 连胜周历与补充冰冻卡
                    </button>
                  )}
                </div>
              </div>

              {/* Peer Student Intimacy (同桌小明羁绊) */}
              {data.streak?.peerIntimacy && (
                <div style={{
                  background: 'rgba(255, 255, 255, 0.03)',
                  borderRadius: '16px',
                  padding: '16px 20px',
                  border: '1px solid rgba(255, 255, 255, 0.08)'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ fontSize: '1.4rem' }}>🧑‍🤝‍🧑</span>
                      <span style={{ fontSize: '0.95rem', fontWeight: 700, color: '#f1f5f9' }}>
                        {getPeerBondSectionTitle(currentGrade)}：{adaptPeerTitle(data.streak.peerIntimacy.title, currentGrade)}
                      </span>
                    </div>
                    <span style={{
                      fontSize: '0.75rem',
                      padding: '2px 8px',
                      borderRadius: '10px',
                      background: 'rgba(234, 179, 8, 0.2)',
                      color: '#facc15',
                      fontWeight: 700
                    }}>
                      Lv.{data.streak.peerIntimacy.level}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.78rem', color: '#94a3b8', marginBottom: '8px' }}>
                    解锁特权：{data.streak.peerIntimacy.perk}
                  </div>
                  <div style={{ height: '6px', background: 'rgba(255, 255, 255, 0.1)', borderRadius: '3px', overflow: 'hidden' }}>
                    <div style={{
                      width: `${data.streak.peerIntimacy.progressPercent}%`,
                      height: '100%',
                      background: 'linear-gradient(90deg, #f59e0b 0%, #ef4444 100%)',
                      borderRadius: '3px'
                    }} />
                  </div>
                </div>
              )}

              {/* Badges Matrix */}
              <div>
                <h4 style={{ margin: '0 0 12px 0', fontSize: '0.96rem', color: '#cbd5e1' }}>
                  🏅 已解锁成就勋章（名师法则）：
                </h4>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
                  {allBadgesCatalog.map((b, idx) => {
                    const isUnlocked = isBadgeUnlocked(data.badges, b.key);
                    return (
                      <div
                        key={idx}
                        style={{
                          background: isUnlocked ? 'rgba(245, 158, 11, 0.1)' : 'rgba(15, 23, 42, 0.4)',
                          border: `1px solid ${isUnlocked ? 'rgba(245, 158, 11, 0.4)' : 'rgba(255, 255, 255, 0.05)'}`,
                          borderRadius: '14px',
                          padding: '14px',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '12px',
                          opacity: isUnlocked ? 1 : 0.45
                        }}
                      >
                        <span style={{ fontSize: '1.8rem' }}>{b.icon}</span>
                        <div>
                          <div style={{ fontWeight: 700, fontSize: '0.92rem', color: isUnlocked ? '#fbbf24' : '#94a3b8' }}>
                            {b.name}
                          </div>
                          <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '2px' }}>
                            {b.desc}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Growth Philosophy Footer */}
              <div style={{
                background: 'rgba(37, 99, 235, 0.1)',
                border: '1px solid rgba(59, 130, 246, 0.3)',
                borderRadius: '14px',
                padding: '14px 16px',
                fontSize: '0.88rem',
                color: '#93c5fd',
                lineHeight: '1.5'
              }}>
                🌟 <strong>名师心法提醒</strong>：真正的学霸不是做对了多少题，而是敢不敢在草稿纸上试错，能不能用自己的话把难题讲给别人听（费曼逆向挑战）！每一次动手推导都在为你积累段位能量！
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
