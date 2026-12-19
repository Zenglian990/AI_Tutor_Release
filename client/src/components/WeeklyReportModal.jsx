import React, { useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import remarkGfm from 'remark-gfm';
import rehypeKatex from 'rehype-katex';
import html2canvas from 'html2canvas';
import { preprocessLatex } from '../utils/math';
import { computeSafeHtml2CanvasScale } from '../utils/image';
import { saveOrShareImage } from '../utils/nativeShare';
import useModalBehavior from '../hooks/useModalBehavior';

export default function WeeklyReportModal({ isOpen, onClose, reportLoading, reportData, reportError = '', onRetry, onOpenSettings }) {
  const reportContentRef = useRef(null);
  const [exportNotice, setExportNotice] = useState('');
  useModalBehavior(isOpen, onClose, { label: '本周深度学习报告' });
  if (!isOpen) return null;
  const hasError = Boolean(reportError) || (!reportLoading && !reportData);
  const isKeyOrQuotaError = /API Key|密钥|额度|401|403|429|受限/i.test(reportError || '');

  const handlePrintNote = async () => {
    setExportNotice('');
    const isMobileOrNative = /Android|webOS|iPhone|iPad|iPod|MicroMessenger/i.test(navigator.userAgent || '') ||
      Boolean(window.Capacitor?.isNativePlatform?.()) ||
      window.innerWidth < 768;
    if (isMobileOrNative && reportContentRef.current) {
      try {
        const safeScale = computeSafeHtml2CanvasScale(reportContentRef.current, 2);
        const canvas = await html2canvas(reportContentRef.current, {
          scale: safeScale,
          backgroundColor: '#ffffff',
          useCORS: true,
          onclone: (clonedDoc) => {
            // 根治深色/墨水屏模式下周报存图出现“白底白字纯白废图”：
            // 克隆离屏节点中强制展示纯白纯黑正式《学员专属家访学情便签》并重置文字填充色
            clonedDoc.documentElement?.classList?.remove('eink-mode');
            clonedDoc.body?.classList?.remove('eink-mode');
            clonedDoc.body?.classList?.add('light-mode');
            const rootEl = clonedDoc.querySelector('[data-weekly-export-root="1"]');
            if (rootEl) {
              rootEl.style.background = '#ffffff';
              rootEl.style.color = '#111827';
              rootEl.style.padding = '16px';
              rootEl.querySelectorAll('.only-print').forEach((el) => {
                el.style.display = 'block';
                el.style.background = '#ffffff';
                el.style.color = '#111827';
              });
              rootEl.querySelectorAll('.no-print').forEach((el) => {
                el.style.display = 'none';
              });
              rootEl.querySelectorAll('*').forEach((node) => {
                if (node && node.style) {
                  node.style.color = '#111827';
                  node.style.webkitTextFillColor = '#111827';
                }
              });
            }
          }
        });
        await saveOrShareImage({
          dataUrl: canvas.toDataURL('image/png'),
          filename: `曾练私教_本周深度学习报告_${new Date().toISOString().slice(0, 10)}.png`,
          title: '本周深度学习报告',
          text: '曾练私教 · 家长本周深度学习报告，请查收！'
        });
        setExportNotice('✅ 已生成高清白底纯黑字家访便签长图，可直接保存或发微信！');
        return;
      } catch (err) {
        console.warn('Mobile weekly report image export fallback failed:', err);
        setExportNotice('⚠️ 生成长图遇到限制，已为您切换系统打印/PDF 导出。');
      }
    }
    window.print();
  };

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="家长监工本周学习报告" style={{ position: 'fixed', inset: 0, height: '100dvh', background: 'rgba(15, 23, 42, 0.85)', backdropFilter: 'blur(8px)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1300, padding: '12px', paddingBottom: 'max(12px, env(safe-area-inset-bottom))', boxSizing: 'border-box' }}>
      <div className="glass-panel" style={{ width: '100%', maxWidth: '640px', maxHeight: '88dvh', overflowY: 'auto', padding: 'clamp(16px, 4vw, 28px)', borderRadius: '16px', border: '1px solid rgba(239, 68, 68, 0.4)', background: 'var(--card-bg)', color: 'var(--text-primary, var(--text-color))', boxShadow: '0 20px 25px -5px rgba(239, 68, 68, 0.2)', display: 'flex', flexDirection: 'column', gap: '16px', boxSizing: 'border-box' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <h2 style={{ margin: 0, color: '#ef4444', display: 'flex', alignItems: 'center', gap: '6px', fontSize: 'clamp(1rem, 3.8vw, 1.15rem)', flex: '1 1 180px', minWidth: 0, lineHeight: 1.35 }}>
            📈 家长监工：本周学习报告
          </h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0, marginLeft: 'auto' }}>
            {!reportLoading && !hasError && reportData && (
              <button
                type="button"
                onClick={handlePrintNote}
                className="no-print"
                style={{
                  padding: '6px 10px',
                  background: 'linear-gradient(135deg, #0284c7, #2563eb)',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  fontWeight: 600,
                  fontSize: '0.78rem',
                  whiteSpace: 'nowrap',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  boxShadow: '0 2px 6px rgba(2, 132, 199, 0.3)'
                }}
              >
                🖨️ 打印/存图
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="关闭周报"
              className="no-print"
              style={{
                background: 'rgba(148, 163, 184, 0.16)',
                border: '1px solid rgba(148, 163, 184, 0.3)',
                color: 'var(--text-primary, #94a3b8)',
                width: '40px',
                height: '40px',
                borderRadius: '10px',
                cursor: 'pointer',
                fontSize: '1.1rem',
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              ✕
            </button>
          </div>
        </div>

        {exportNotice && (
          <div className="no-print" style={{ padding: '8px 12px', borderRadius: '10px', background: 'rgba(16, 185, 129, 0.14)', border: '1px solid rgba(16, 185, 129, 0.35)', color: '#10b981', fontSize: '0.82rem', fontWeight: 600 }}>
            {exportNotice}
          </div>
        )}

        <div ref={reportContentRef} data-weekly-export-root="1" className="md-content" style={{ color: 'var(--text-primary, var(--text-color))', lineHeight: 1.65, paddingLeft: '4px' }}>
          {reportLoading ? (
            <div style={{ textAlign: 'center', padding: '40px 0', color: '#94a3b8' }}>
              ⏳ 正在分析过去7天的数据并为您起草报告，请稍候...
            </div>
          ) : hasError ? (
            <div role="alert" style={{
              padding: '22px 18px',
              borderRadius: '14px',
              background: 'rgba(239, 68, 68, 0.08)',
              border: '1px solid rgba(239, 68, 68, 0.35)',
              textAlign: 'center',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '12px'
            }}>
              <div style={{ fontSize: '2rem' }}>📋</div>
              <div style={{ fontWeight: 700, fontSize: '1rem', color: 'var(--text-primary, #f8fafc)' }}>
                暂未生成正式学习周报
              </div>
              <div style={{ fontSize: '0.88rem', color: 'var(--text-secondary, #94a3b8)', lineHeight: 1.6, maxWidth: '460px' }}>
                {reportError || '本周学习记录较少，先完成几道学科对话或错题复盘后再生成专属学习周报吧！'}
              </div>
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'center', marginTop: '4px' }}>
                {onRetry && (
                  <button
                    type="button"
                    onClick={onRetry}
                    style={{ padding: '8px 16px', borderRadius: '8px', border: 'none', background: '#2563eb', color: '#ffffff', fontWeight: 600, fontSize: '0.85rem', cursor: 'pointer' }}
                  >
                    🔄 重新生成周报
                  </button>
                )}
                {isKeyOrQuotaError && onOpenSettings && (
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    style={{ padding: '8px 16px', borderRadius: '8px', border: '1px solid rgba(59,130,246,0.5)', background: 'rgba(59,130,246,0.12)', color: 'var(--accent-color, #60a5fa)', fontWeight: 600, fontSize: '0.85rem', cursor: 'pointer' }}
                  >
                    ⚙️ 打开设置配置 API Key
                  </button>
                )}
              </div>
            </div>
          ) : (
            <>
              {/* Printable Parent Handout Note Slip */}
              <div className="only-print" style={{ display: 'none', background: '#fff', color: '#000', padding: '20px', border: '2px solid #000', marginBottom: '20px' }}>
                <div style={{ textAlign: 'center', borderBottom: '1.5px solid #000', paddingBottom: '8px', marginBottom: '10px' }}>
                  <h3 style={{ margin: 0, fontSize: '1.2rem' }}>【曾练私教 / 伴学中心】学员专属家访学情便签</h3>
                  <div style={{ fontSize: '0.8rem', color: '#666', marginTop: '4px' }}>每周学情同步 · 家校协同反馈卡</div>
                </div>
                <div style={{ fontSize: '0.9rem', lineHeight: '1.6' }}>
                  <ReactMarkdown remarkPlugins={[remarkMath, remarkGfm]} rehypePlugins={[[rehypeKatex, { throwOnError: false, strict: false }]]}>
                    {preprocessLatex(reportData)}
                  </ReactMarkdown>
                </div>
                <div style={{ marginTop: '20px', paddingTop: '12px', borderTop: '1px dashed #666', display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '0.84rem' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px 16px' }}>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px', minWidth: 0 }}>
                      <span style={{ whiteSpace: 'nowrap', flexShrink: 0 }}>辅导教师签名：</span>
                      <span style={{ flex: 1, borderBottom: '1px solid #334155', minWidth: '60px', height: '1em' }} />
                    </div>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px', minWidth: 0 }}>
                      <span style={{ whiteSpace: 'nowrap', flexShrink: 0 }}>家长查阅签字：</span>
                      <span style={{ flex: 1, borderBottom: '1px solid #334155', minWidth: '60px', height: '1em' }} />
                    </div>
                  </div>
                  <div style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    日期：____年____月____日
                  </div>
                </div>
              </div>

              {/* On-Screen Report (marked no-print to prevent printing duplicate copy) */}
              <div className="no-print">
                <ReactMarkdown remarkPlugins={[remarkMath, remarkGfm]} rehypePlugins={[[rehypeKatex, { throwOnError: false, strict: false }]]}>
                  {preprocessLatex(reportData)}
                </ReactMarkdown>
              </div>
            </>
          )}
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
          <button onClick={onClose} aria-label="关闭周报" style={{ padding: '8px 22px', background: 'linear-gradient(135deg, #ef4444, #b91c1c)', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }}>
            阅毕关闭
          </button>
        </div>
      </div>
    </div>
  );
}
