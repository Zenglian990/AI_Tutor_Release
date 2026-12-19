import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { verifyStepTransition } from './utils/stepVerifier';
import StepByStepMathScratchpad from './components/StepByStepMathScratchpad';
import InputBar from './components/InputBar';
import { AppProvider } from './store/useStore';
import useModalBehavior from './hooks/useModalBehavior';

function DemoModal({ isOpen, onClose, beforeClose }) {
  const dialogProps = useModalBehavior(isOpen, onClose, { beforeClose, label: '测试弹窗' });
  if (!isOpen) return null;
  return <div {...dialogProps}>测试弹窗正文</div>;
}

describe('v1.9.0 Holistic Masterpiece Frontend Gates', () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
  });

  it('CAS stepVerifier strictly rejects wrong pure arithmetic and algebraic expressions', () => {
    const wrongArith = verifyStepTransition('12 + 8 × 3', '999');
    expect(wrongArith.valid).toBe(false);
    expect(wrongArith.status).toBe('invalid');

    const okArith1 = verifyStepTransition('12 + 8 × 3', '12 + 24');
    expect(okArith1.valid).toBe(true);

    const okArith2 = verifyStepTransition('12 + 24', '36');
    expect(okArith2.valid).toBe(true);

    const wrongAlg = verifyStepTransition('2x + 3x', '100x');
    expect(wrongAlg.valid).toBe(false);

    const okAlg = verifyStepTransition('2x + 3x', '5x');
    expect(okAlg.valid).toBe(true);
  });

  it('StepByStepMathScratchpad adapts default equation by grade (grades 1-4 use arithmetic, not equations)', () => {
    const { rerender } = render(
      <StepByStepMathScratchpad isOpen={true} grade="3_up" onClose={() => {}} />
    );
    expect(screen.getByDisplayValue('12 + 8 × 3')).toBeDefined();

    rerender(<StepByStepMathScratchpad isOpen={true} grade="11_up" onClose={() => {}} />);
    expect(screen.getByDisplayValue('f(x) = x^3 - 3x')).toBeDefined();
  });

  it('InputBar blocks IME Enter composition misfire and isolates drafts per profileId', () => {
    const onSubmit = vi.fn();
    const { rerender } = render(
      <AppProvider>
        <InputBar
          profileId="stu_a"
          input=""
          setInput={() => {}}
          onSubmit={onSubmit}
          isLoading={false}
        />
      </AppProvider>
    );
    const textarea = screen.getByRole('textbox');
    fireEvent.change(textarea, { target: { value: '大宝草稿' } });
    // 中文输入法组合态按 Enter 不得触发提交
    fireEvent.keyDown(textarea, { key: 'Enter', isComposing: true, keyCode: 229 });
    expect(onSubmit).not.toHaveBeenCalled();

    // 切换至二宝档案，草稿立即隔离清空，切回大宝自动恢复
    rerender(
      <AppProvider>
        <InputBar
          profileId="stu_b"
          input=""
          setInput={() => {}}
          onSubmit={onSubmit}
          isLoading={false}
        />
      </AppProvider>
    );
    expect(screen.getByRole('textbox').value).toBe('');

    rerender(
      <AppProvider>
        <InputBar
          profileId="stu_a"
          input=""
          setInput={() => {}}
          onSubmit={onSubmit}
          isLoading={false}
        />
      </AppProvider>
    );
    expect(screen.getByRole('textbox').value).toBe('大宝草稿');
  });

  it('useModalBehavior enforces top-of-stack Escape and supports beforeClose guard', () => {
    const onCloseBottom = vi.fn();
    const onCloseTop = vi.fn();
    const beforeCloseTop = vi.fn(() => false);

    const { rerender } = render(
      <>
        <DemoModal isOpen={true} onClose={onCloseBottom} />
        <DemoModal isOpen={true} onClose={onCloseTop} beforeClose={beforeCloseTop} />
      </>
    );

    // 栈顶拦截返回 false 时，上下层均不被关闭
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(beforeCloseTop).toHaveBeenCalledTimes(1);
    expect(onCloseTop).not.toHaveBeenCalled();
    expect(onCloseBottom).not.toHaveBeenCalled();

    // 允许关闭后，仅栈顶关闭，底层不受影响
    beforeCloseTop.mockReturnValue(true);
    rerender(
      <>
        <DemoModal isOpen={true} onClose={onCloseBottom} />
        <DemoModal isOpen={true} onClose={onCloseTop} beforeClose={beforeCloseTop} />
      </>
    );
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onCloseTop).toHaveBeenCalledTimes(1);
    expect(onCloseBottom).not.toHaveBeenCalled();
  });
});
