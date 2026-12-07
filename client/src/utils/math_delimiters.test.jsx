import React from 'react';
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import remarkGfm from 'remark-gfm';
import rehypeKatex from 'rehype-katex';
import { preprocessLatex } from './math';

function renderMathMd(raw) {
  return renderToStaticMarkup(
    <ReactMarkdown
      remarkPlugins={[remarkMath, remarkGfm]}
      rehypePlugins={[[rehypeKatex, { throwOnError: false, strict: false }]]}
    >
      {preprocessLatex(raw)}
    </ReactMarkdown>
  );
}

describe('preprocessLatex hybrid & full-width Chinese delimiter resilience', () => {
  it('renders hybrid $40^\\circ\\） and \\(40^\\circ\\） (full-width Chinese closing paren) cleanly via KaTeX without leaking raw source', () => {
    const cases = [
      '1. 画一个简易的等腰三角形，在顶角处标上 $40^\\circ\\），并在两个底角处标上相等记号。',
      '1. 画一个简易的等腰三角形，在顶角处标上 \\(40^\\circ\\），并在两个底角处标上相等记号。',
      '1. 画一个简易的等腰三角形，在顶角处标上 $40^\\circ\\)，并在两个底角处标上相等记号。',
      '顶角为 \\( 40^\\circ \\)，底角为 $ 70^\\circ $。',
      '未闭合流式行内公式：顶角标上 $40^\\circ，继续作图',
      'Let \\( a^2 + b^2 = c^2 \\) be the equation.'
    ];

    for (const input of cases) {
      const html = renderMathMd(input);
      // Strip hidden MathML <annotation> tag to inspect actual visible HTML output
      const visibleHtml = html.replace(/<annotation[^>]*>[\s\S]*?<\/annotation>/g, '');
      expect(visibleHtml).toContain('class="katex"');
      expect(visibleHtml).not.toContain('$40');
      expect(visibleHtml).not.toContain('\\circ');
      expect(visibleHtml).not.toContain('\\)');
      expect(visibleHtml).not.toContain('\\）');
    }
  });
});
