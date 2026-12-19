import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { render, waitFor } from '@testing-library/react';
import A4PrintModal from './A4PrintModal';

describe('A4PrintModal Component', () => {
  it('renders closed modal without crashing', () => {
    const { container } = render(
      <A4PrintModal
        isOpen={false}
        onClose={() => {}}
      />
    );
    expect(container.firstChild).toBeNull();
  });

  const sampleQuestions = [
    {
      id: 1,
      title: '一元一次方程与几何辅助线综合演练',
      body: '解方程：$3(x - 2) = 2x + 5$，并求满足条件的整数解。',
      score: 15,
      standardAnswer: '【解】去括号得 $3x - 6 = 2x + 5$，移项合并得 $x = 11$。',
      keyInsight: '去括号注意分配律符号，移项必须变号。',
      mistakeReason: '容易忘记给常数项乘系数或移项漏变号。',
      variantQuestion: '【变式】解方程：$4(x - 1) = 3x + 7$。',
      status: 'wrong'
    }
  ];

  it('shows empty guidance state instead of fake 7th-grade questions when questions list is empty', () => {
    const { getByText, queryByText } = render(
      <A4PrintModal
        isOpen={true}
        onClose={() => {}}
        studentName="高三小明"
        grade="12_up"
        subject="数学"
        questions={[]}
        initialMode="blank_student"
      />
    );
    expect(getByText(/暂无待打印错题/i)).toBeDefined();
    expect(queryByText(/一元一次方程与几何辅助线综合演练/i)).toBeNull();
  });

  it('renders provided questions in blank_student mode without throwing', () => {
    const { getByText } = render(
      <A4PrintModal
        isOpen={true}
        onClose={() => {}}
        studentName="同学"
        grade="八年级"
        subject="数学"
        questions={sampleQuestions}
        initialMode="blank_student"
      />
    );
    expect(getByText(/A4 靶向周清试卷排版/i)).toBeDefined();
    expect(getByText(/一元一次方程与几何辅助线综合演练/i)).toBeDefined();
  });

  it('renders provided questions in with_answers mode without throwing', () => {
    const { getAllByText } = render(
      <A4PrintModal
        isOpen={true}
        onClose={() => {}}
        studentName="同学"
        grade="八年级"
        subject="数学"
        questions={sampleQuestions}
        initialMode="with_answers"
      />
    );
    const elements = getAllByText(/名师标准答案与推导步骤/i);
    expect(elements.length).toBeGreaterThan(0);
  });

  it('renders provided questions in hengshui_dual_column mode without throwing', () => {
    const { getAllByText } = render(
      <A4PrintModal
        isOpen={true}
        onClose={() => {}}
        studentName="同学"
        grade="八年级"
        subject="数学"
        questions={sampleQuestions}
        initialMode="hengshui_dual_column"
      />
    );
    const hengshuiHeaders = getAllByText(/衡水双栏错题变式重做卷/i);
    expect(hengshuiHeaders.length).toBeGreaterThan(0);
    const variantBadges = getAllByText(/同构变式母题闭环训练/i);
    expect(variantBadges.length).toBeGreaterThan(0);
    const scratchpadGrids = getAllByText(/衡水体规范演算步骤与草稿方格/i);
    expect(scratchpadGrids.length).toBeGreaterThan(0);
  });

  it('safely handles malformed latex and mixed Chinese prose without crashing', () => {
    const malformedQuestions = [
      {
        id: 99,
        title: '测试畸形公式容错题',
        body: '求解方程：$\\frac{1}{0} + \\sqrt{-1}$，其中包含未闭合公式 $x^2 + y^2 以及复杂汉字混合 \\frac{1}{2} ABC。',
        score: 10,
        standardAnswer: '【解】\\frac{x}{y 缺少大括号，且有特殊符号 △ 和 ∠B = 40°。\n$$ \\invalid_latex_cmd{test} $$',
        keyInsight: '极速容错机制验证。',
        status: 'wrong'
      }
    ];

    const { getByText } = render(
      <A4PrintModal
        isOpen={true}
        onClose={() => {}}
        studentName="曾练"
        grade="八年级"
        subject="数学"
        questions={malformedQuestions}
        initialMode="with_answers"
      />
    );

    expect(getByText(/测试畸形公式容错题/i)).toBeDefined();
  });

  it('toggles handwriting eraser button and renders questions with image URLs', () => {
    const questionsWithImage = [
      {
        id: 101,
        title: '几何全等三角形真题切片',
        body: '如图所示，已知 AB = AC，求证 ∠B = ∠C。',
        score: 10,
        standardAnswer: '【解】等边对等角。',
        keyInsight: '基础几何性质。',
        status: 'wrong',
        imageUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
      }
    ];

    const { getByText } = render(
      <A4PrintModal
        isOpen={true}
        onClose={() => {}}
        studentName="曾练"
        grade="八年级"
        subject="数学"
        questions={questionsWithImage}
        initialMode="blank_student"
      />
    );

    const eraserBtn = getByText(/手写笔迹擦除/i);
    expect(eraserBtn).toBeDefined();
    expect(getByText(/几何全等三角形真题切片/i)).toBeDefined();
  });

  it('v1.8.9 门禁：不传 questions prop 打开弹窗时仅拉取 1 次 /api/mistakes，绝不触发无限循环 429 请求风暴', async () => {
    const originalFetch = globalThis.fetch;
    const mockFetch = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ mistakes: [] })
    }));
    globalThis.fetch = mockFetch;

    try {
      const { rerender, unmount } = render(
        <A4PrintModal
          isOpen={false}
          onClose={() => {}}
          studentName="同学"
          grade="7_up"
          subject="数学"
        />
      );
      rerender(
        <A4PrintModal
          isOpen={true}
          onClose={() => {}}
          studentName="同学"
          grade="7_up"
          subject="数学"
        />
      );
      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledTimes(1);
      });
      // 等待 350ms 确认不会二次或无限触发
      await new Promise((r) => setTimeout(r, 350));
      const mistakeCalls = mockFetch.mock.calls.filter(([u]) => String(u || '').includes('/api/mistakes'));
      expect(mistakeCalls.length).toBe(1);
      unmount();
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
