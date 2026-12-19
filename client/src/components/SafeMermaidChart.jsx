import React, { useState, useEffect } from 'react';
import DOMPurify from 'dompurify';
import { loadMermaid, sanitizeMermaid } from '../utils/mermaid_helper';

/**
 * SafeMermaidChart
 * 统一安全的 Mermaid 图表渲染器：
 * 1. 所有渲染出的 SVG 强制经过 DOMPurify SVG 白名单净化，彻底消除 dangerouslySetInnerHTML XSS 风险；
 * 2. 内置加载态、语法降级提示与白底高对比度画布，兼容深色/浅色/墨水屏三态。
 */
export default function SafeMermaidChart({
  chart,
  prefix = 'mmd',
  loadingText = '🎨 正在渲染示意图...',
  fallbackText = '📐 示意图（请结合文字条件分析）',
  className = 'mermaid-wrapper',
  containerStyle = {}
}) {
  const [svg, setSvg] = useState('');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setFailed(false);
    setSvg('');
    if (!chart || !String(chart).trim()) {
      setFailed(true);
      return () => { active = false; };
    }
    (async () => {
      try {
        const m = await loadMermaid();
        const id = `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
        const res = await m.render(id, sanitizeMermaid(chart));
        if (active && res?.svg) {
          const cleanSvg = DOMPurify.sanitize(res.svg, {
            USE_PROFILES: { svg: true, svgFilters: true },
            ADD_TAGS: ['foreignObject'],
            FORBID_TAGS: ['script', 'iframe', 'object', 'embed'],
            FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover', 'onfocus']
          });
          setSvg(cleanSvg);
          setFailed(false);
        } else if (active) {
          setFailed(true);
        }
      } catch {
        if (active) setFailed(true);
      }
    })();
    return () => { active = false; };
  }, [chart, prefix]);

  if (failed) {
    return (
      <div style={{
        padding: '10px 12px',
        borderRadius: '8px',
        background: 'rgba(148,163,184,0.14)',
        fontSize: '0.84rem',
        color: 'var(--text-secondary, #64748b)',
        margin: '8px 0'
      }}>
        {fallbackText}
      </div>
    );
  }
  if (!svg) {
    return (
      <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary, #94a3b8)', padding: '6px 0' }}>
        {loadingText}
      </div>
    );
  }
  return (
    <div
      className={className}
      style={{
        overflowX: 'auto',
        padding: '12px',
        borderRadius: '10px',
        background: '#ffffff',
        margin: '8px 0',
        border: '1px solid #cbd5e1',
        ...containerStyle
      }}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
