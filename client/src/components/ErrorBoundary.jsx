import { Component } from 'react'
import { authFetch } from '../store/useStore'

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  componentDidCatch(error, errorInfo) {
    console.error('ErrorBoundary caught:', error, errorInfo)
    try {
      const activeProfileId = localStorage.getItem('ai_tutor_active_profile') || 'unknown';
      authFetch('/api/admin/errors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: error?.message || String(error),
          stack: error?.stack || errorInfo?.componentStack || '',
          url: window.location.origin + window.location.pathname,
          profile_id: activeProfileId
        })
      }).catch(err => console.warn('Failed to send error log to APM:', err));
    } catch (err) {
      console.warn('Failed to report error to APM:', err);
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          height: '100vh',
          background: '#0f172a',
          color: '#f8fafc',
          padding: 24,
          textAlign: 'center'
        }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>⚠</div>
          <h2 style={{ marginBottom: 8 }}>页面遇到了问题</h2>
          <p style={{ color: '#94a3b8', marginBottom: 20 }}>请尝试刷新页面，系统将自动清除历史旧缓存以恢复最新版本。</p>
          <div style={{ display: 'flex', gap: 12 }}>
            <button
              onClick={async () => {
                // 先清 SW 与缓存后直接 replace 刷新，严禁提前 setState({ hasError: false }) 导致短暂二次崩溃闪屏
                try {
                  if ('serviceWorker' in navigator) {
                    const registrations = await navigator.serviceWorker.getRegistrations();
                    for (const r of registrations) {
                      await r.unregister();
                    }
                  }
                  if ('caches' in window) {
                    const keys = await caches.keys();
                    for (const k of keys) {
                      await caches.delete(k);
                    }
                  }
                } catch (err) {
                  console.warn('Cache clear error:', err);
                }
                window.location.replace(window.location.origin + window.location.pathname + '?_t=' + Date.now());
              }}
              style={{
                background: '#3b82f6',
                color: 'white',
                border: 'none',
                borderRadius: 8,
                padding: '10px 24px',
                fontSize: '1rem',
                cursor: 'pointer',
                fontWeight: 600
              }}
            >
              清除旧缓存并刷新
            </button>
          </div>
          {this.state.error && (
            <details style={{ marginTop: 24, textAlign: 'left', maxWidth: 600, color: '#64748b', fontSize: '0.8rem', background: '#1e293b', padding: 12, borderRadius: 6 }}>
              <summary style={{ cursor: 'pointer', color: '#94a3b8' }}>查看技术诊断详情</summary>
              <pre style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-all', marginTop: 8 }}>
                {this.state.error.message || String(this.state.error)}
              </pre>
            </details>
          )}
        </div>
      )
    }
    return this.props.children
  }
}

/**
 * 局部弹窗/实验室容错边界（ModalBoundary）
 * 隔离单个懒加载功能模块或离线 Chunk 加载异常，绝不拖垮主对话区与作答进度
 */
export class ModalBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('[ModalBoundary] Caught isolated module error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="模块加载受限提示"
          className="modal-overlay"
          style={{ zIndex: 'var(--z-gate, 4000)' }}
          onClick={() => {
            this.setState({ hasError: false, error: null });
            if (typeof this.props.onReset === 'function') this.props.onReset();
          }}
        >
          <div
            className="modal-content"
            onClick={(e) => e.stopPropagation()}
            style={{
              maxWidth: '400px',
              width: '92%',
              padding: '22px',
              borderRadius: '18px',
              textAlign: 'center',
              background: 'var(--bg-secondary, #1e293b)',
              color: 'var(--text-primary, #f8fafc)',
              border: '1px solid var(--border-color, rgba(148, 163, 184, 0.28))'
            }}
          >
            <div style={{ fontSize: '36px', marginBottom: '10px' }}>🧩</div>
            <h3 style={{ margin: '0 0 8px 0', fontSize: '1.02rem' }}>该功能模块暂时加载受限</h3>
            <p style={{ margin: '0 0 18px 0', fontSize: '0.84rem', color: 'var(--text-secondary, #94a3b8)', lineHeight: 1.55 }}>
              可能是当前离线或刚发布新版资源。您的主对话与答题记录完全保留，可点击重试或先返回主界面。
            </p>
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
              <button
                type="button"
                className="secondary-btn"
                onClick={() => {
                  this.setState({ hasError: false, error: null });
                  if (typeof this.props.onReset === 'function') this.props.onReset();
                }}
                style={{ flex: 1, padding: '9px 12px', cursor: 'pointer' }}
              >
                关闭此窗口
              </button>
              <button
                type="button"
                className="primary-btn"
                onClick={() => this.setState({ hasError: false, error: null })}
                style={{ flex: 1, padding: '9px 12px', cursor: 'pointer' }}
              >
                🔄 重试加载
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

/**
 * 单条消息级渲染容错边界（MessageContentBoundary）
 * 隔离极端畸形 Markdown/LaTeX/图表引发的渲染异常，仅将该条气泡平滑回退为纯文本，绝不击穿整屏课堂
 */
export class MessageContentBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, prevResetKey: props.resetKey };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  static getDerivedStateFromProps(nextProps, prevState) {
    if (nextProps.resetKey !== prevState.prevResetKey) {
      return { hasError: false, prevResetKey: nextProps.resetKey };
    }
    return null;
  }

  componentDidCatch(error) {
    console.warn('[MessageContentBoundary] Isolated message render fallback:', error?.message || error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          className="message-fallback-plain"
          role="note"
          style={{
            whiteSpace: 'pre-wrap',
            wordBreak: 'break-word',
            lineHeight: 1.65,
            padding: '8px 10px',
            borderRadius: '8px',
            background: 'rgba(245, 158, 11, 0.08)',
            border: '1px dashed rgba(245, 158, 11, 0.4)'
          }}
        >
          <div style={{ fontSize: '0.76rem', color: '#f59e0b', marginBottom: '4px', fontWeight: 600 }}>
            ⚠️ 本条富文本排版已自动切换纯文本安全展示（不影响其他记录）
          </div>
          {String(this.props.fallbackText || '')}
        </div>
      );
    }
    return this.props.children;
  }
}
