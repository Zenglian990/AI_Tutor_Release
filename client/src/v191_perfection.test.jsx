import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ensurePinyinLoaded, injectPinyinToChildren } from './utils/pinyinHelper';
import { isFeatureVisible, getExamFeatureConfig } from './utils/gradeFeatureGate';
import { AppProvider, sanitizeSubjectForGrade } from './store/useStore';
import FeynmanReverseTutorModal from './components/FeynmanReverseTutorModal';
import DailyMentalMathModal, { generateQuestion } from './components/DailyMentalMathModal';
import AddProfileModal from './components/AddProfileModal';
import ChatMessage from './components/ChatMessage';
import FormulaHandbookModal from './components/FormulaHandbookModal';

describe('v1.9.1 Deep Perfection Frontend Gates', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('pinyinHelper resolves Grade 1-3 polyphones, preserves whole English/math tokens, and hides unclosed streaming $ tail', async () => {
    await ensurePinyinLoaded();

    const rendered = injectPinyinToChildren(
      '数一数有几只小鸟，还回18本书，背书包，一一得一，apple和15+6=21',
      true
    );
    const { container } = render(<div>{rendered}</div>);
    const html = container.innerHTML;

    // 课标多音词典精准校音
    expect(html).toContain('shǔ');
    expect(html).toContain('jǐ');
    expect(html).toContain('zhī');
    expect(html).toContain('huán');
    expect(html).toContain('bēi');
    expect(html).toContain('yī');

    // 整词保护：英文单词与连续算式绝不被拆成单字母或单数字
    expect(html).toContain('<span class="py-non-zh">apple</span>');
    expect(html).toContain('<span class="py-non-zh">15+6=21</span>');

    // 流式未闭合数学公式 $x+1 不得泄漏原始 $ 符号
    const streaming = injectPinyinToChildren('我们来算一算 $x+1', true);
    const { container: streamBox } = render(<div>{streaming}</div>);
    expect(streamBox.textContent).not.toContain('$');
    expect(streamBox.textContent).toContain('x+1');
  });

  it('gradeFeatureGate & sanitizeSubjectForGrade strictly guard Grade 1-2 English roleplay and Grade 10-12 exam/subject scope', () => {
    expect(isFeatureVisible('englishRolePlay', '1_up', '')).toBe(false);
    expect(isFeatureVisible('englishRolePlay', '2_down', '')).toBe(false);
    expect(isFeatureVisible('englishRolePlay', '3_up', '')).toBe(true);

    const g10Exam = getExamFeatureConfig('10_up');
    const g12Exam = getExamFeatureConfig('12_up');
    expect(g10Exam.title).toContain('同步');
    expect(g10Exam.title).not.toContain('押题密卷');
    expect(g12Exam.title).toContain('押题密卷');

    expect(sanitizeSubjectForGrade('11_up', '科学')).toBe('数学');
    expect(sanitizeSubjectForGrade('10_up', '道法')).toBe('思想政治');
    expect(sanitizeSubjectForGrade('1_up', '英语')).toBe('数学');
  });

  it('FeynmanReverseTutorModal follow-up submission does not throw ReferenceError when server omits stars', async () => {
    let callCount = 0;
    globalThis.fetch = vi.fn(async () => {
      callCount += 1;
      if (callCount === 1) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: {
              mastery_score: 80,
              stars: 4,
              logic_rating: '条理清晰',
              peer_reply: '哇，第一步我听懂了！',
              follow_up_question: '那为什么移项要变号呢？',
              key_points_covered: ['等式性质']
            }
          })
        };
      }
      // 第二次追问刻意不返回 stars，验证不再抛出 prev is not defined ReferenceError
      return {
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          data: {
            mastery_score: 92,
            peer_reply: '原来两边同时加减同一个数就等价于移项变号，我彻底懂了！'
          }
        })
      };
    });

    render(
      <FeynmanReverseTutorModal
        isOpen={true}
        onClose={() => {}}
        grade="7_up"
        subject="数学"
        originalQuestion="解方程 2x - 4 = 6"
      />
    );

    const firstInput = screen.getAllByRole('textbox')[0];
    fireEvent.change(firstInput, { target: { value: '先把减4移到右边变成加4，得到2x等于10，再除以2得到x等于5。' } });
    fireEvent.click(screen.getByRole('button', { name: /讲完啦！看看小明听懂没/ }));

    await waitFor(() => {
      expect(screen.getByText(/那为什么移项要变号呢/)).toBeDefined();
    });

    const followUpInput = screen.getByPlaceholderText(/针对小明这个反问/);
    fireEvent.change(followUpInput, { target: { value: '根据等式基本性质1，两边同时加上4就相当于把减4移到右边变成加4。' } });
    fireEvent.click(screen.getByRole('button', { name: /讲给小明听/ }));

    await waitFor(() => {
      expect(screen.getByText(/彻底懂了/)).toBeDefined();
    });
  });

  it('DailyMentalMathModal enforces semester-accurate generator (1_up no borrowing, 10_up no calculus/vectors) and safe ± toggle', () => {
    // 1_up 严禁出现 20 以内退位减法
    for (let i = 0; i < 120; i++) {
      const q = generateQuestion(1, '1_up');
      const m = String(q.expr || '').match(/^(\d{2})\s*[-−]\s*(\d)$/);
      if (m) {
        const a = Number(m[1]);
        const b = Number(m[2]);
        if (a >= 11 && a <= 18) {
          expect(b).toBeLessThanOrEqual(a % 10);
        }
      }
    }

    // 10_up 高一严禁出现导数 / 排列组合 / 空间向量
    for (let i = 0; i < 120; i++) {
      const q = generateQuestion(10, '10_up');
      expect(String(q.expr || '')).not.toMatch(/导数|f'\(|C_|A_|向量|·\s*\(/);
    }

    // ± 键双向切换且仅单个 '-' 时禁止提交
    render(
      <DailyMentalMathModal
        isOpen={true}
        onClose={() => {}}
        currentGrade="7_up"
        studentName="测试生"
      />
    );

    const toggleSignBtn = screen.getByRole('button', { name: /±/ });
    const submitBtn = screen.getByRole('button', { name: /确认下一题/ });

    // 点一次 ± -> '-'，此时不能提交
    fireEvent.click(toggleSignBtn);
    expect(submitBtn.disabled).toBe(true);

    // 再点一次 ± -> 去掉负号恢复空
    fireEvent.click(toggleSignBtn);
    expect(submitBtn.disabled).toBe(true);

    // 输入 5 再点 ± -> -5，可以提交
    fireEvent.click(screen.getByRole('button', { name: '5' }));
    fireEvent.click(toggleSignBtn);
    expect(submitBtn.disabled).toBe(false);
  });

  it('AddProfileModal requires explicit grade selection, FormulaHandbook hides Physics/Chemistry for Grade 7, and ChatMessage portals nested modals to document.body', () => {
    const onConfirm = vi.fn();
    render(<AddProfileModal isOpen={true} onClose={() => {}} onConfirm={onConfirm} />);

    fireEvent.change(screen.getByLabelText('孩子姓名或昵称'), { target: { value: '测试娃' } });
    // 不选年级直接提交表单
    const form = screen.getByLabelText('孩子姓名或昵称').closest('form');
    fireEvent.submit(form);
    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.getByRole('alert').textContent).toContain('选择孩子所在年级');

    // 初一公式宝典不显示未开课的物理与化学 Tab
    const { queryByText: queryFormula, unmount: unmountFormula } = render(
      <FormulaHandbookModal isOpen={true} currentGrade="7_up" onClose={() => {}} />
    );
    expect(queryFormula(/物理公式/)).toBeNull();
    expect(queryFormula(/化学公式/)).toBeNull();
    unmountFormula();

    // ChatMessage 内嵌的费曼弹窗应挂载到 document.body Portal 逃离 transform 包含块
    globalThis.fetch = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ success: true, is_vip: false, daily_remaining: 30 })
    }));
    const { container } = render(
      <AppProvider>
        <ChatMessage
          msg={{
            id: 'm1',
            role: 'ai',
            text: '解方程 $2x = 6$ 得 $x = 3$。',
            originalQuestion: '解方程 2x = 6'
          }}
          grade="7_up"
          subject="数学"
          isPinyinActive={false}
        />
      </AppProvider>
    );

    const feynmanBtn = screen.getByRole('button', { name: /讲给同桌|教懂小同桌|费曼/ });
    fireEvent.click(feynmanBtn);
    const dialog = screen.getByRole('dialog');
    // 弹窗必须不在 ChatMessage 容器内，而是挂在 document.body 下
    expect(container.contains(dialog)).toBe(false);
    expect(document.body.contains(dialog)).toBe(true);
  });
});
