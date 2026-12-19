import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { authFetch, getApiUrl } from '../store/useStore';
import useModalBehavior from '../hooks/useModalBehavior';
import { safeLocalStorageSet } from '../utils/safeStorage';

/**
 * ParentMemoModal
 * 家长端每日名师家访便签 + 手机微信扫码直连看板
 */
export default function ParentMemoModal({ isOpen, onClose, currentProfileId = 'default', grade = '7_up', subject = '数学', studentName = '同学' }) {
  const [memo, setMemo] = useState(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [remoteToken, setRemoteToken] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [isLoopbackOnlyQr, setIsLoopbackOnlyQr] = useState(false);
  const [showQrCard, setShowQrCard] = useState(false);
  const [showWebhookInput, setShowWebhookInput] = useState(false);
  const [webhookUrl, setWebhookUrl] = useState(() => localStorage.getItem('parent_webhook_url') || '');
  const [pushing, setPushing] = useState(false);
  const [pushStatus, setPushStatus] = useState('');
  useModalBehavior(isOpen, onClose, { label: '家长每日名师家访便签' });

  useEffect(() => {
    if (isOpen) {
      setLoading(true);
      authFetch(`${getApiUrl()}/api/parent/daily-memo?profile_id=${encodeURIComponent(currentProfileId)}&grade=${encodeURIComponent(grade)}&subject=${encodeURIComponent(subject)}&student_name=${encodeURIComponent(studentName)}`)
        .then(res => res.json())
        .then(d => setMemo(d))
        .catch(e => console.warn('Parent memo fetch error:', e))
        .finally(() => setLoading(false));

      // Fetch remote token; only query /api/system/network-info on localhost to avoid unnecessary 401 on public cloud
      const isLocalHost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
      Promise.all([
        authFetch(`${getApiUrl()}/api/parent/remote-token?profile_id=${encodeURIComponent(currentProfileId)}`).then(r => r.json()),
        isLocalHost ? authFetch(`${getApiUrl()}/api/system/network-info`).then(r => r.ok ? r.json() : ({})).catch(() => ({})) : Promise.resolve({})
      ]).then(([tokenData, netData]) => {
        if (tokenData.success && tokenData.token) {
          setRemoteToken(tokenData.token);
          const hasLanUrl = Boolean(netData?.lanUrl && !/127\.0\.0\.1|localhost/i.test(String(netData.lanUrl)));
          const loopbackOnly = isLocalHost && !hasLanUrl;
          setIsLoopbackOnlyQr(loopbackOnly);
          if (loopbackOnly) {
            setQrDataUrl('');
          } else {
            const baseOrigin = isLocalHost && hasLanUrl ? netData.lanUrl : window.location.origin;
            const shareUrl = `${baseOrigin}${window.location.pathname}?parent_view=1&token=${encodeURIComponent(tokenData.token)}&student_name=${encodeURIComponent(studentName || '')}`;
            QRCode.toDataURL(shareUrl, { width: 160, margin: 1, color: { dark: '#1e3a8a', light: '#ffffff' } })
              .then(url => setQrDataUrl(url))
              .catch(err => console.warn('QR code gen error:', err));
          }
        }
      }).catch(e => console.warn('Remote token fetch error:', e));
    }
  }, [isOpen, currentProfileId, grade, subject, studentName]);

  if (!isOpen) return null;

  const safeCopyText = async (text) => {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (_) {}
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (_) {
      return false;
    }
  };

  const handleCopy = async () => {
    if (!memo) return;
    const fullText = `${memo.memoTitle}\n日期：${memo.date}\n\n${memo.memoContent?.join('\n\n')}\n\n家长放心指数：${memo.comfortScore}`;
    const ok = await safeCopyText(fullText);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } else {
      setPushStatus('⚠️ 当前浏览器不支持自动剪贴板，请手动长按便签复制');
    }
  };

  const handlePushWebhook = async () => {
    if (!webhookUrl || !webhookUrl.trim()) {
      setPushStatus('⚠️ 请先展开下方设置并填入微信/企微/钉钉 Webhook 机器人链接');
      setShowWebhookInput(true);
      return;
    }
    setPushing(true);
    setPushStatus('');
    try {
      safeLocalStorageSet('parent_webhook_url', webhookUrl.trim());
      const res = await authFetch(`${getApiUrl()}/api/parent/push-webhook`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          webhook_url: webhookUrl.trim(),
          memo_title: memo?.memoTitle,
          memo_content: memo?.memoContent,
          student_name: studentName,
          date_str: memo?.date,
          comfort_score: memo?.comfortScore
        })
      });
      const data = await res.json();
      if (data.success) {
        setPushStatus('✅ 已成功推送到微信机器人！');
        setTimeout(() => setPushStatus(''), 4000);
      } else {
        setPushStatus('❌ ' + (data.error || '推送失败'));
      }
    } catch (e) {
      setPushStatus('❌ 网络异常，推送失败');
    } finally {
      setPushing(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="名师晚间家访便签"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100vw',
        height: '100dvh',
        background: 'rgba(0, 0, 0, 0.75)',
        backdropFilter: 'blur(10px)',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 1300,
        padding: '12px',
        boxSizing: 'border-box'
      }}
    >
      <div className="parent-memo-modal-card" style={{
        background: '#fff',
        color: '#0f172a',
        width: '100%',
        maxWidth: '600px',
        maxHeight: '90dvh',
        borderRadius: '20px',
        padding: '20px',
        overflowY: 'auto',
        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
        display: 'flex',
        flexDirection: 'column',
        gap: '16px',
        boxSizing: 'border-box'
      }}>
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #e2e8f0', paddingBottom: '12px', gap: '8px' }}>
          <div style={{ minWidth: 0 }}>
            <h3 style={{ margin: 0, color: '#1e3a8a', fontSize: '1.1rem', lineHeight: 1.35 }}>
              💌 名师晚间家访便签（家长放心专区）
            </h3>
            <span style={{ fontSize: '0.82rem', color: '#475569' }}>真实学情透传 · 击穿焦虑 · 赋能家庭信任</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭家访便签"
            style={{
              background: '#f1f5f9', border: '1px solid #cbd5e1', color: '#475569',
              fontSize: '1.15rem', cursor: 'pointer', width: '40px', height: '40px',
              borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
            }}
          >✕</button>
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '30px', color: '#64748b' }}>正在生成今日名师学情便签...</div>
        ) : (
          <>
            {/* Memo Body */}
            <div style={{
              background: '#f8fafc',
              border: '1px solid #cbd5e1',
              borderRadius: '16px',
              padding: '16px 18px',
              lineHeight: '1.6',
              fontSize: '0.92rem'
            }}>
              <div style={{ fontWeight: 'bold', color: '#1e40af', marginBottom: '10px' }}>
                {memo?.memoTitle}
              </div>
              <div style={{ display: 'flex', gap: '10px 14px', flexWrap: 'wrap', marginBottom: '14px', fontSize: '0.82rem', color: '#475569' }}>
                <span style={{ whiteSpace: 'nowrap' }}>📅 日期：{memo?.date}</span>
                <span style={{ whiteSpace: 'nowrap' }}>⏱️ 真动脑时长：约 {memo?.activeMinutes ?? 0} 分钟</span>
                <span style={{ whiteSpace: 'nowrap' }}>💬 互动设问：{memo?.todayChatCount ?? 0} 轮</span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', color: '#334155' }}>
                {memo?.memoContent?.map((para, i) => (
                  <p key={i} style={{ margin: 0 }}>{para}</p>
                ))}
              </div>

              <div style={{ marginTop: '16px', paddingTop: '12px', borderTop: '1px dashed #cbd5e1', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.85rem', color: '#059669', fontWeight: 'bold' }}>
                  🛡️ 家长放心指数：{memo?.comfortScore}
                </span>
                <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>{studentName}专属私教案头督学</span>
              </div>
            </div>

            {/* WeChat / DingTalk Webhook Direct Push Banner */}
            <div style={{
              background: 'linear-gradient(135deg, rgba(37, 99, 235, 0.05), rgba(16, 185, 129, 0.05))',
              border: '1px solid #bfdbfe',
              borderRadius: '12px',
              padding: '12px 16px'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.9rem', fontWeight: '600', color: '#1e40af' }}>
                  📲 微信服务号 / 企微机器人无感直推
                </span>
                <button
                  onClick={() => setShowWebhookInput(!showWebhookInput)}
                  style={{ background: 'none', border: 'none', color: '#2563eb', cursor: 'pointer', fontSize: '0.85rem' }}
                >
                  {showWebhookInput ? '收起设置 ▲' : '配置机器人链接 ▼'}
                </button>
              </div>

              {showWebhookInput && (
                <div style={{ marginTop: '10px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <input
                    type="text"
                    placeholder="输入企微/钉钉/飞书 Webhook 机器人链接..."
                    value={webhookUrl}
                    onChange={e => setWebhookUrl(e.target.value)}
                    style={{
                      width: '100%', padding: '8px 12px', borderRadius: '8px',
                      border: '1px solid #cbd5e1', fontSize: '0.85rem', boxSizing: 'border-box'
                    }}
                  />
                  <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
                    * 配置后，每日研学便签将自动推送到家长微信/钉钉群，实现无感陪伴。
                  </div>
                </div>
              )}

              {pushStatus && (
                <div style={{ marginTop: '8px', fontSize: '0.85rem', fontWeight: '600', color: pushStatus.startsWith('✅') ? '#059669' : '#dc2626' }}>
                  {pushStatus}
                </div>
              )}
            </div>

            {/* WeChat / Mobile H5 QR Code Section */}
            <div style={{
              background: 'linear-gradient(135deg, rgba(30, 58, 138, 0.04), rgba(59, 130, 246, 0.04))',
              border: '1px solid #cbd5e1',
              borderRadius: '16px',
              padding: '14px 16px'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontSize: '0.95rem', fontWeight: '700', color: '#1e3a8a', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span>📱</span> 手机微信扫码随身看 (学情专属微看板)
                  </div>
                  <div style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '2px' }}>
                    无需账号密码，微信扫码即可免密只读查看今日真动脑时长、五维素养雷达与薄弱考点
                  </div>
                </div>
                <button
                  onClick={() => setShowQrCard(!showQrCard)}
                  style={{
                    background: showQrCard ? '#e2e8f0' : '#2563eb',
                    color: showQrCard ? '#334155' : '#fff',
                    border: 'none',
                    borderRadius: '8px',
                    padding: '6px 12px',
                    fontSize: '0.82rem',
                    fontWeight: '600',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap'
                  }}
                >
                  {showQrCard ? '收起二维码' : '扫码看学情'}
                </button>
              </div>

              {showQrCard && (
                <div style={{
                  marginTop: '14px',
                  paddingTop: '12px',
                  borderTop: '1px dashed #cbd5e1',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '12px'
                }}>
                  {isLoopbackOnlyQr ? (
                    <div style={{
                      background: '#fffbeb',
                      border: '1px solid #fcd34d',
                      borderRadius: '12px',
                      padding: '12px 14px',
                      color: '#92400e',
                      fontSize: '0.82rem',
                      lineHeight: 1.55,
                      textAlign: 'center',
                      maxWidth: '340px'
                    }}>
                      <div style={{ fontWeight: 700, marginBottom: '4px' }}>📡 当前为本机预览地址（{window.location.host}）</div>
                      <div>外部手机无法直接扫 127.0.0.1 / localhost 二维码；请使用局域网 IP 或已部署的公网域名打开后扫码，也可点击下方按钮先在本机复制预览链接。</div>
                    </div>
                  ) : qrDataUrl ? (
                    <div style={{
                      background: '#fff',
                      padding: '10px',
                      borderRadius: '12px',
                      boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
                      border: '1px solid #e2e8f0',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center'
                    }}>
                      <img src={qrDataUrl} alt="家长端学情直连二维码" style={{ width: '160px', height: '160px', display: 'block' }} />
                      <span style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '6px' }}>微信扫一扫 · 30天免密有效</span>
                    </div>
                  ) : (
                    <div style={{ padding: '20px', color: '#94a3b8', fontSize: '0.85rem' }}>正在生成专属安全二维码...</div>
                  )}

                  <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'center' }}>
                    <button
                      type="button"
                      disabled={!remoteToken}
                      onClick={async () => {
                        if (!remoteToken) return;
                        const shareUrl = `${window.location.origin}${window.location.pathname}?parent_view=1&token=${encodeURIComponent(remoteToken)}&student_name=${encodeURIComponent(studentName || '')}`;
                        const ok = await safeCopyText(shareUrl);
                        if (ok) {
                          setCopiedLink(true);
                          setTimeout(() => setCopiedLink(false), 2500);
                        }
                      }}
                      style={{
                        background: remoteToken ? '#3b82f6' : '#e2e8f0',
                        color: remoteToken ? '#fff' : '#475569',
                        border: remoteToken ? 'none' : '1px solid #cbd5e1',
                        borderRadius: '8px',
                        padding: '6px 14px',
                        fontSize: '0.82rem',
                        fontWeight: '600',
                        cursor: remoteToken ? 'pointer' : 'not-allowed'
                      }}
                    >
                      {copiedLink ? '✅ 链接已复制到剪贴板' : (remoteToken ? '🔗 复制手机查看链接' : '⏳ 正在生成安全链接...')}
                    </button>
                    <button
                      type="button"
                      disabled={!remoteToken}
                      onClick={() => {
                        if (!remoteToken) return;
                        const shareUrl = `${window.location.origin}${window.location.pathname}?parent_view=1&token=${encodeURIComponent(remoteToken)}&student_name=${encodeURIComponent(studentName || '')}`;
                        window.open(shareUrl, '_blank');
                      }}
                      style={{
                        background: '#f1f5f9',
                        color: remoteToken ? '#334155' : '#64748b',
                        border: '1px solid #cbd5e1',
                        borderRadius: '8px',
                        padding: '6px 14px',
                        fontSize: '0.82rem',
                        fontWeight: '600',
                        cursor: remoteToken ? 'pointer' : 'not-allowed'
                      }}
                    >
                      🌐 在新标签页预览看板
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', flexWrap: 'wrap' }}>
              <button
                onClick={handlePushWebhook}
                disabled={pushing}
                style={{
                  background: '#10b981',
                  color: '#fff',
                  border: 'none',
                  padding: '8px 16px',
                  borderRadius: '8px',
                  fontWeight: '600',
                  cursor: pushing ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
              >
                <span>{pushing ? '⏳ 推送中...' : '🚀 直推家长微信/钉钉'}</span>
              </button>
              <button
                onClick={handleCopy}
                style={{
                  background: '#2563eb',
                  color: '#fff',
                  border: 'none',
                  padding: '8px 16px',
                  borderRadius: '8px',
                  fontWeight: '600',
                  cursor: 'pointer'
                }}
              >
                {copied ? '✅ 已复制到剪贴板' : '📋 一键复制家访便签'}
              </button>
              <button
                onClick={onClose}
                style={{
                  background: '#f1f5f9',
                  color: '#475569',
                  border: 'none',
                  padding: '8px 14px',
                  borderRadius: '8px',
                  cursor: 'pointer'
                }}
              >
                关闭
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
