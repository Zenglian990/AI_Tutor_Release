import React, { useState, useEffect } from 'react';
import { authFetch, useAppStore } from '../store/useStore';
import useModalBehavior from '../hooks/useModalBehavior';

export default function MembershipModal({ isOpen, onClose }) {
  const { currentProfile, membershipStatus, checkMembership } = useAppStore();
  const profileId = currentProfile?.id || 'default';

  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'redeem'

  // Redeem states
  const [keyCodeInput, setKeyCodeInput] = useState('');
  const [redeeming, setRedeeming] = useState(false);
  const [redeemMsg, setRedeemMsg] = useState({ type: '', text: '' });
  useModalBehavior(isOpen, onClose, { label: 'VIP 会员权益与激活中心' });

  useEffect(() => {
    if (isOpen) {
      checkMembership();
      setRedeemMsg({ type: '', text: '' });
    }
  }, [isOpen, checkMembership]);

  const handleRedeem = async () => {
    if (!keyCodeInput.trim()) {
      setRedeemMsg({ type: 'error', text: '请输入有效的 VIP 激活卡密' });
      return;
    }
    setRedeeming(true);
    setRedeemMsg({ type: '', text: '' });

    try {
      const res = await authFetch('/api/membership/redeem', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profile_id: profileId,
          key_code: keyCodeInput.trim().toUpperCase()
        })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setRedeemMsg({ type: 'success', text: data.message || 'VIP 激活成功！' });
        setKeyCodeInput('');
        checkMembership();
      } else {
        setRedeemMsg({ type: 'error', text: data.error || '激活失败，请检查卡密是否正确或已被使用' });
      }
    } catch (err) {
      setRedeemMsg({ type: 'error', text: '网络异常，请稍后重试' });
    } finally {
      setRedeeming(false);
    }
  };


  if (!isOpen) return null;

  const isVip = membershipStatus?.is_vip;
  const daysRemaining = membershipStatus?.days_remaining || 0;

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="曾练私教功能开放说明"
      onClick={onClose}
      style={{
        position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
        background: 'rgba(15, 23, 42, 0.85)', backdropFilter: 'blur(8px)',
        display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 'var(--z-modal, 2000)',
        padding: '12px', boxSizing: 'border-box'
      }}
    >
      <div
        className="membership-modal-card"
        onClick={e => e.stopPropagation()}
        style={{
          width: '100%', maxWidth: '680px', maxHeight: '90dvh', background: '#ffffff', color: '#0f172a',
          borderRadius: '20px', overflow: 'hidden', display: 'flex', flexDirection: 'column',
          boxShadow: '0 25px 50px -12px rgba(0,0,0,0.5)', border: '1px solid rgba(255,255,255,0.2)'
        }}
      >
        {/* Header */}
        <div style={{
          background: 'linear-gradient(135deg, #1e1b4b 0%, #312e81 60%, #3730a3 100%)',
          color: '#ffffff', padding: '18px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexShrink: 0
        }}>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '1.45rem', flexShrink: 0 }}>🎓</span>
              <h2 style={{ margin: 0, fontSize: 'clamp(1rem, 4vw, 1.25rem)', fontWeight: 700, letterSpacing: '0.02em', lineHeight: 1.3 }}>
                曾练私教 · 纯净全功能开放说明
              </h2>
            </div>
            <div style={{ fontSize: '0.8rem', color: '#c7d2fe', marginTop: '5px' }}>
              专注打磨教学品质 · 1-12年级全学科教材真题智慧辅导
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭功能开放说明"
            style={{
              background: 'rgba(255,255,255,0.14)', border: 'none', color: '#e0e7ff',
              width: '40px', height: '40px', borderRadius: '50%', fontSize: '1.15rem',
              cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
              flexShrink: 0, transition: 'background 0.2s'
            }}
          >
            ✕
          </button>
        </div>

        {/* Tab Navigation */}
        <div style={{ display: 'flex', borderBottom: '1px solid #e2e8f0', background: '#f8fafc', padding: '0 16px' }}>
          <button
            onClick={() => setActiveTab('overview')}
            style={{
              padding: '14px 20px', border: 'none', background: 'none',
              fontWeight: 600, fontSize: '0.92rem', cursor: 'pointer',
              color: activeTab === 'overview' ? '#4f46e5' : '#64748b',
              borderBottom: activeTab === 'overview' ? '2px solid #4f46e5' : '2px solid transparent',
              transition: 'all 0.2s'
            }}
          >
            🌱 教学功能开放说明
          </button>
          <button
            onClick={() => setActiveTab('redeem')}
            style={{
              padding: '14px 20px', border: 'none', background: 'none',
              fontWeight: 600, fontSize: '0.92rem', cursor: 'pointer',
              color: activeTab === 'redeem' ? '#4f46e5' : '#64748b',
              borderBottom: activeTab === 'redeem' ? '2px solid #4f46e5' : '2px solid transparent',
              transition: 'all 0.2s'
            }}
          >
            🔑 教师特权码激活
          </button>
        </div>

        {/* Body Content（预留充足底部安全区，杜绝手机端滚到底被页脚遮挡） */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '18px 20px 110px' }}>
          {activeTab === 'overview' ? (
            /* Pure Free Educational Mode */
            <div>
              {/* Current Status Banner */}
              <div style={{
                background: 'linear-gradient(135deg, #f0fdf4, #dcfce7)',
                border: '1px solid #86efac',
                borderRadius: '12px', padding: '14px 16px', marginBottom: '18px',
                display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px'
              }}>
                <div style={{ flex: '1 1 200px', minWidth: 0 }}>
                  <div style={{ fontSize: '0.82rem', color: '#15803d' }}>
                    当前学员档案：<b>{currentProfile?.name || '默认学员'}</b>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '4px' }}>
                    <span style={{
                      fontSize: '1rem', fontWeight: 'bold',
                      color: '#166534'
                    }}>
                      {isVip ? `👑 尊享全功能会员（剩余 ${daysRemaining} 天）` : '🌟 每日免费 30 次云端 AI 深度互动'}
                    </span>
                  </div>
                </div>
                <div style={{ fontSize: '0.78rem', color: '#166534', whiteSpace: 'nowrap', fontWeight: 600 }}>
                  {isVip ? '无限高速通道已开启' : '支持自带 Key 无限畅用'}
                </div>
              </div>

              {/* Educational Guarantee */}
              <div style={{
                background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px',
                padding: '16px 20px', marginBottom: '20px'
              }}>
                <div style={{ fontWeight: 700, color: '#1e293b', fontSize: '0.95rem', marginBottom: '6px' }}>
                  🎓 1–12 年级全学段纯净智慧辅导权益说明
                </div>
                <div style={{ fontSize: '0.84rem', color: '#475569', lineHeight: 1.6 }}>
                  覆盖小学、初中、高中 1–12 年级全学科！所有本地题库、动点几何、物理/化学实验沙盘、错题翻新打印均零门槛免费使用；每台设备每日免费赠送 30 次云端 AI 深度辅导额度，如需无限高频使用，可在“设置”中填入个人 API Key 或在右侧标签页核销特权激活码。
                </div>
              </div>

              {/* Feature Privilege List */}
              <div style={{ marginBottom: '22px' }}>
                <h4 style={{ margin: '0 0 10px 0', fontSize: '0.9rem', color: '#1e293b' }}>
                  ✨ 已开放核心教学功能一览
                </h4>
                <div style={{ border: '1px solid #e2e8f0', borderRadius: '10px', overflow: 'hidden', fontSize: '0.84rem' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', background: '#f1f5f9', padding: '10px 14px', fontWeight: 'bold', color: '#475569' }}>
                    <span>教学特权与工具</span>
                    <span style={{ textAlign: 'center', color: '#16a34a' }}>开放状态</span>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', padding: '10px 14px', borderTop: '1px solid #f1f5f9' }}>
                    <span>名师苏格拉底启发式辅导 (1–12年级)</span>
                    <span style={{ textAlign: 'center', color: '#10b981', fontWeight: 'bold' }}>✓ 每日免费30次 / 会员无限</span>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', padding: '10px 14px', borderTop: '1px solid #f1f5f9' }}>
                    <span>1–12 年级人教版教材同步与经典母题库</span>
                    <span style={{ textAlign: 'center', color: '#10b981', fontWeight: 'bold' }}>✓ 完整开放</span>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', padding: '10px 14px', borderTop: '1px solid #f1f5f9' }}>
                    <span>错题抹除红批 & 一键翻新空白卷重练</span>
                    <span style={{ textAlign: 'center', color: '#10b981', fontWeight: 'bold' }}>✓ 完整开放</span>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', padding: '10px 14px', borderTop: '1px solid #f1f5f9' }}>
                    <span>动点几何沙盘 & 动态物理化学实验室</span>
                    <span style={{ textAlign: 'center', color: '#10b981', fontWeight: 'bold' }}>✓ 完整开放</span>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', padding: '10px 14px', borderTop: '1px solid #f1f5f9' }}>
                    <span>A4 错题卷高清排版、导出长图与打印</span>
                    <span style={{ textAlign: 'center', color: '#10b981', fontWeight: 'bold' }}>✓ 完整开放</span>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* Redeem View */
            <div>
              <div style={{
                background: '#faf5ff', border: '1px solid #e9d5ff', borderRadius: '14px', padding: '24px 22px'
              }}>
                <div style={{ fontWeight: 'bold', color: '#6b21a8', fontSize: '1.05rem', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span>🔑</span> 输入教师特权码激活特权
                </div>
                <div style={{ fontSize: '0.82rem', color: '#7e22ce', marginBottom: '16px' }}>
                  特权码格式为 VIP-XXXX-XXXX-XXXX（不区分大小写，激活后特权时间自动累加）
                </div>

                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                  <input
                    type="text"
                    value={keyCodeInput}
                    onChange={e => setKeyCodeInput(e.target.value)}
                    placeholder="请输入您的特权激活码，如：VIP-A1B2-C3D4-E5F6"
                    style={{
                      flex: '1 1 200px', minWidth: 0, padding: '12px 14px', borderRadius: '10px', border: '1px solid #c084fc',
                      background: '#ffffff', color: '#0f172a',
                      fontSize: '0.95rem', fontFamily: 'monospace', textTransform: 'uppercase', outline: 'none', boxSizing: 'border-box'
                    }}
                  />
                  <button
                    disabled={redeeming}
                    onClick={handleRedeem}
                    style={{
                      background: 'linear-gradient(135deg, #7e22ce, #6b21a8)',
                      color: '#ffffff', border: 'none', padding: '11px 22px', borderRadius: '10px',
                      fontWeight: 'bold', fontSize: '0.92rem', cursor: redeeming ? 'wait' : 'pointer', whiteSpace: 'nowrap', flexShrink: 0
                    }}
                  >
                    {redeeming ? '核销中...' : '立即激活'}
                  </button>
                </div>

                {redeemMsg.text && (
                  <div style={{
                    marginTop: '12px', fontSize: '0.88rem',
                    color: redeemMsg.type === 'success' ? '#15803d' : '#b91c1c',
                    fontWeight: 600
                  }}>
                    {redeemMsg.text}
                  </div>
                )}
              </div>

              <div style={{ marginTop: '20px', padding: '16px 18px', background: '#f8fafc', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                <div style={{ fontWeight: 600, fontSize: '0.86rem', color: '#334155', marginBottom: '6px' }}>
                  📌 常见疑问：
                </div>
                <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '0.8rem', color: '#64748b', lineHeight: 1.7 }}>
                  <li>特权码在核销后即刻生效，若您已有特权，有效期将顺延增加。</li>
                  <li>每个特权码仅限核销一次，请妥善保管。</li>
                  <li>系统所有教学工具与题库已全面开放，无需特权码即可无限制学习使用。</li>
                </ul>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div style={{
          borderTop: '1px solid #f1f5f9', background: '#fafafa', padding: '12px 24px',
          display: 'flex', justifyContent: 'center', alignItems: 'center', fontSize: '0.78rem', color: '#94a3b8'
        }}>
          <span>曾练私教 · 权威教材题库与启发式伴学</span>
        </div>
      </div>
    </div>
  );
}
