import React, { useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import remarkGfm from 'remark-gfm';
import rehypeKatex from 'rehype-katex';
import html2canvas from 'html2canvas';
import { preprocessLatex } from '../utils/math';
import { saveOrShareImage } from '../utils/nativeShare';

export default function WeeklyReportModal({ isOpen, onClose, reportLoading, reportData }) {
  const reportContentRef = useRef(null);
  if (!isOpen) return null;

  const handlePrintNote = async () => {
    const isMobileOrNative = /Android|webOS|iPhone|iPad|iPod|MicroMessenger/i.test(navigator.userAgent || '') ||
      Boolean(window.Capacitor?.isNativePlatform?.()) ||
      window.innerWidth < 768;
    if (isMobileOrNative && reportContentRef.current) {
      try {
        const canvas = await html2canvas(reportContentRef.current, { scale: 2, backgroundColor: '#ffffff', useCORS: true });
        await saveOrShareImage({
          dataUrl: canvas.toDataURL('image/png'),
          filename: `曾练私教_本周深度学习报告_${new Date().toISOString().slice(0, 10)}.png`,
          title: '本周深度学习报告',
          text: '曾练私教 · 家长本周深度学习报告，请查收！'
        });
        return;
      } catch (err) {
        console.warn('Mobile weekly report image export fallback failed:', err);
      }
    }
    window.print();
  };

  return (
    <div className="modal-overlay" style={{ position: 'fixed', inset: 0, height: '100dvh', background: 'rgba(15, 23, 42, 0.85)', backdropFilter: 'blur(8px)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000, padding: '12px', paddingBottom: 'max(12px, env(safe-area-inset-bottom))', boxSizing: 'border-box' }}>
      <div className="glass-panel" style={{ width: '100%', maxWidth: '640px', maxHeight: '88dvh', overflowY: 'auto', padding: 'clamp(16px, 4vw, 28px)', borderRadius: '16px', border: '1px solid rgba(239, 68, 68, 0.4)', background: 'var(--card-bg)', color: 'var(--text-primary, var(--text-color))', boxShadow: '0 20px 25px -5px rgba(239, 68, 68, 0.2)', display: 'flex', flexDirection: 'column', gap: '16px', boxSizing: 'border-box' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'nowrap' }}>
          <h2 style={{ margin: 0, color: '#ef4444', display: 'flex', alignItems: 'center', gap: '6px', fontSize: 'clamp(0.98rem, 3.6vw, 1.15rem)', flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            📈 家长监工：本周学习报告
          </h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
            {!reportLoading && reportData && (
              <button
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
                width: '32px',
                height: '32px',
                borderRadius: '8px',
                cursor: 'pointer',
                fontSize: '1rem',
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

        <div ref={reportContentRef} className="md-content" style={{ color: 'var(--text-primary, var(--text-color))', lineHeight: 1.65, paddingLeft: '4px' }}>
          {reportLoading ? (
            <div style={{ textAlign: 'center', padding: '40px 0', color: '#94a3b8' }}>
              ⏳ 正在分析过去7天的数据并为您起草报告，请稍候...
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
                <div style={{ marginTop: '20px', paddingTop: '10px', borderTop: '1px dashed #666', display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem' }}>
                  <span>辅导教师签名：_______________</span>
                  <span>家长查阅签字：_______________</span>
                  <span>日期：____年__月__日</span>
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
