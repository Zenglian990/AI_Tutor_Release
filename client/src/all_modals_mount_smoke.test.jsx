import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

vi.mock('./utils/image', () => ({
  compressImage: vi.fn(async (file) => file)
}));
vi.mock('./utils/documentEnhancer', () => ({
  enhanceDocumentFile: vi.fn(async (file) => file),
  sliceQuestionsLocally: vi.fn(() => []),
  eraseTeacherRedInkFile: vi.fn(async (file) => file)
}));
vi.mock('./utils/imageQualityInspector', () => ({
  inspectImageQuality: vi.fn(async () => ({ isGood: true, score: 95, warnings: [] }))
}));

import HomeworkBatchModal from './components/HomeworkBatchModal';
import SmartPhotoCropperModal from './components/SmartPhotoCropperModal';
import FormulaHandbookModal from './components/FormulaHandbookModal';
import ExamRoomModal from './components/ExamRoomModal';
import WelcomeDashboard from './components/WelcomeDashboard';
import FeynmanReverseTutorModal from './components/FeynmanReverseTutorModal';
import FSRSFlashcardSprintModal from './components/FSRSFlashcardSprintModal';
import VariantPracticeModal from './components/VariantPracticeModal';
import ParentMemoModal from './components/ParentMemoModal';
import EssayUpgraderModal from './components/EssayUpgraderModal';
import StepByStepMathScratchpad from './components/StepByStepMathScratchpad';
import EnglishRolePlayModal from './components/EnglishRolePlayModal';

describe('v1.8.1 全弹窗真实挂载与防逃逸回归测试套件', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    if (!URL.createObjectURL) {
      URL.createObjectURL = vi.fn(() => 'blob:mock-preview-url');
    }
    if (!URL.revokeObjectURL) {
      URL.revokeObjectURL = vi.fn();
    }
    global.fetch = vi.fn(async (url) => {
      const urlStr = String(url || '');
      if (urlStr.includes('/api/homework/batch-grade')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            overallSummary: '批改完成，共 2 题，对 1 题错 1 题',
            correctCount: 1,
            wrongCount: 1,
            results: [
              {
                questionNumber: '1',
                status: 'correct',
                originalQuestion: '计算：3 + 5 = ?',
                studentAnswer: '8',
                standardAnswer: '8',
                keyInsight: '口算正确',
                box_2d: [100, 100, 300, 800]
              },
              {
                questionNumber: '2',
                status: 'wrong',
                originalQuestion: '计算：12 - 7 = ?',
                studentAnswer: '6',
                standardAnswer: '5',
                keyInsight: '退位减法算错',
                box_2d: [350, 100, 550, 800]
              }
            ]
          })
        };
      }
      if (urlStr.includes('/api/parent/daily-memo')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            memoTitle: '名师晚间家访便签',
            date: '2026-12-07',
            memoContent: ['今日完成 2 道数学题'],
            comfortScore: '92分'
          })
        };
      }
      if (urlStr.includes('/api/parent/remote-token')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ success: true, token: 'mock_remote_token_123' })
        };
      }
      if (urlStr.includes('/api/mistakes/generate-variants')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: {
              variants: [
                { tag: '同构基础题', question: '解方程 $2x = 8$', answer: '4', hint: '两边除以 2' }
              ],
              prerequisite_root_cause: {
                hasCrossGradeGap: true,
                // 故意缺失 rootCauseNode 以验证前端判空保护绝不崩溃
                remedy: { tag: '基石巩固', question: '4 + 4 = ?', answer: '8', hint: '口算' }
              }
            }
          })
        };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({ success: true, question_boxes: [] })
      };
    });
  });

  afterEach(() => {
    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('HomeworkBatchModal 真实挂载不报 useEffect 未定义，且渲染带 box_2d 的批改结果不报 idx 未定义', async () => {
    const { container } = render(
      <HomeworkBatchModal
        isOpen={true}
        onClose={vi.fn()}
        currentProfileId="stu_smoke_1"
        grade="8_up"
        subject="数学"
        studentName="小明"
      />
    );

    expect(container.textContent).toContain('整页作业');

    // 选择图片文件，并点击开始整页智能批改，真实渲染含 box_2d 的标注框，锁定 idx 永不未定义
    const fileInput = container.querySelector('input[type="file"]');
    expect(fileInput).toBeTruthy();
    const fakeFile = new File(['fake-jpg-bytes'], 'hw.jpg', { type: 'image/jpeg' });
    fireEvent.change(fileInput, { target: { files: [fakeFile] } });
    expect(container.textContent).toContain('已选取图片');

    const startBtn = screen.getByRole('button', { name: /开始整页智能批改/ });
    fireEvent.click(startBtn);
    await waitFor(() => {
      expect(container.textContent).toContain('第1题');
      expect(container.textContent).toContain('第2题');
    });
  });

  it('SmartPhotoCropperModal 手动点击【AI 分题】绝不把 React SyntheticEvent 当文件传给 compressImage', async () => {
    const fakeFile = new File(['fake-image'], 'q1.jpg', { type: 'image/jpeg' });
    render(
      <SmartPhotoCropperModal
        isOpen={true}
        imageFile={fakeFile}
        onConfirm={vi.fn()}
        onClose={vi.fn()}
      />
    );

    const detectBtn = screen.getByRole('button', { name: /AI 分题|分题中/ });
    expect(detectBtn).toBeTruthy();
    // 触发点击，不应抛出任何同步 TypeError（如 URL.createObjectURL(SyntheticEvent)）
    expect(() => fireEvent.click(detectBtn)).not.toThrow();

    // 验证提供“确认并立即讲题”与“仅附图追问”双按钮
    expect(screen.getByText(/确认并立即讲题/)).toBeTruthy();
    expect(screen.getByText(/仅附图追问/)).toBeTruthy();
  });

  it('FormulaHandbookModal 正确渲染 \\ne 不等号，彻底消灭 k e 0 断行乱码，且支持小学公式库', () => {
    const { container } = render(
      <FormulaHandbookModal
        isOpen={true}
        onClose={vi.fn()}
        defaultSubject="数学"
        currentGrade="8_up"
      />
    );

    const html = container.innerHTML;
    const text = container.textContent || '';
    expect(text).toContain('一次函数斜截式');
    // 绝对禁止出现因 \\n 误切 \\ne 导致的 "k e 0" / "a e 0" 错乱
    expect(text).not.toMatch(/k\s+e\s+0/);
    expect(text).not.toMatch(/a\s+e\s+0/);
    expect(html).toContain('katex');

    // 小学年级打开时应有专属小学必备公式，绝不显示空白
    const primaryView = render(
      <FormulaHandbookModal
        isOpen={true}
        onClose={vi.fn()}
        defaultSubject="数学"
        currentGrade="4_up"
      />
    );
    expect(primaryView.container.textContent).toContain('长方形周长与面积');
  });

  it('ExamRoomModal 渲染含 Mermaid 与 LaTeX 考题不崩溃', () => {
    const paper = {
      title: '八年级上册数学全真模拟卷 (满分150分)',
      grade: '8_up',
      duration: 120,
      totalScore: 150,
      questions: [
        {
          id: 1,
          type: 'choice',
          question: '已知等腰三角形顶角为 $40^\\circ$，求底角：\n```mermaid\ngraph TD; A---B; B---C; C---A;\n```',
          options: ['A. $40^\\circ$', 'B. $70^\\circ$', 'C. $50^\\circ$', 'D. $80^\\circ$'],
          score: 4,
          answer: 'B'
        }
      ]
    };

    const { container } = render(
      <ExamRoomModal
        isOpen={true}
        onClose={vi.fn()}
        paper={paper}
        answers={{}}
        onAnswerChange={vi.fn()}
        onSubmitExam={vi.fn()}
      />
    );
    expect(container.textContent).toContain('第 1 题');
  });

  it('WelcomeDashboard 与 FeynmanReverseTutorModal 默认称呼绝不拼出“同学同学”或“同学老师”', () => {
    const w = render(
      <WelcomeDashboard
        currentProfile={{ id: 'stu_1', name: '同学', grade: '8_up', edition: '人教版' }}
        selectedGrade="8_up"
        selectedSubject="数学"
      />
    );
    expect(w.container.textContent).not.toContain('同学同学');

    const f = render(
      <FeynmanReverseTutorModal
        isOpen={true}
        studentName="同学"
        question="证明等腰三角形两底角相等"
        onClose={vi.fn()}
      />
    );
    expect(document.body.textContent).not.toContain('同学老师');
    expect(document.body.textContent).toContain('小老师');
    f.unmount();
  });

  it('FSRSFlashcardSprintModal、VariantPracticeModal、EssayUpgraderModal、ParentMemoModal 与 StepByStepMathScratchpad 均可干净挂载且不崩', async () => {
    const fsrs = render(
      <FSRSFlashcardSprintModal
        isOpen={true}
        mistakes={[{ id: 1, query: '等腰三角形两腰相等吗？', answer: '相等', subject: '数学', image_url: 'data:image/jpeg;base64,/9j/4AAQ' }]}
        currentProfileId="stu_1"
        onClose={vi.fn()}
      />
    );
    expect(fsrs.container.querySelector('img[alt="错题原图"]')).toBeTruthy();

    const vp = render(
      <VariantPracticeModal
        isOpen={true}
        onClose={vi.fn()}
        originalQuestion="2x = 8"
        originalAnswer="x = 4"
        grade="7_up"
        subject="数学"
        initialStep={-1}
      />
    );
    await waitFor(() => {
      expect(vp.container.textContent).toContain('基石溯源');
    });

    const essay = render(
      <EssayUpgraderModal isOpen={true} onClose={vi.fn()} currentGrade="2_up" />
    );
    expect(essay.container.textContent).toContain('看图写话');

    const pad = render(
      <StepByStepMathScratchpad isOpen={true} onClose={vi.fn()} initialEquation="2x + 4 = 10" grade="7_up" />
    );
    expect(pad.container.textContent).toContain('Step 1:');

    const pm = render(
      <ParentMemoModal isOpen={true} onClose={vi.fn()} currentProfileId="stu_1" studentName="乐乐" />
    );
    await waitFor(() => {
      expect(pm.container.textContent).toContain('名师晚间家访便签');
    });
  });

  it('v1.8.9 Rules of Hooks 门禁：FSRS/变式/英语情景弹窗经历 isOpen false -> true -> false 切换零崩溃', () => {
    // 1. FSRSFlashcardSprintModal
    const fsrs = render(
      <FSRSFlashcardSprintModal
        isOpen={false}
        mistakes={[{ id: 11, query: '三角形内角和是多少？', answer: '180°', subject: '数学' }]}
        currentProfileId="stu_hooks"
        onClose={vi.fn()}
      />
    );
    fsrs.rerender(
      <FSRSFlashcardSprintModal
        isOpen={true}
        mistakes={[{ id: 11, query: '三角形内角和是多少？', answer: '180°', subject: '数学' }]}
        currentProfileId="stu_hooks"
        onClose={vi.fn()}
      />
    );
    expect(fsrs.container.textContent).toContain('三角形内角和');
    fsrs.rerender(
      <FSRSFlashcardSprintModal
        isOpen={false}
        mistakes={[{ id: 11, query: '三角形内角和是多少？', answer: '180°', subject: '数学' }]}
        currentProfileId="stu_hooks"
        onClose={vi.fn()}
      />
    );
    fsrs.unmount();

    // 2. VariantPracticeModal
    const vp = render(
      <VariantPracticeModal
        isOpen={false}
        onClose={vi.fn()}
        originalQuestion="2x = 8"
        originalAnswer="x = 4"
        grade="7_up"
        subject="数学"
      />
    );
    vp.rerender(
      <VariantPracticeModal
        isOpen={true}
        onClose={vi.fn()}
        originalQuestion="2x = 8"
        originalAnswer="x = 4"
        grade="7_up"
        subject="数学"
      />
    );
    vp.rerender(
      <VariantPracticeModal
        isOpen={false}
        onClose={vi.fn()}
        originalQuestion="2x = 8"
        originalAnswer="x = 4"
        grade="7_up"
        subject="数学"
      />
    );
    vp.unmount();

    // 3. EnglishRolePlayModal
    const erp = render(
      <EnglishRolePlayModal
        isOpen={false}
        onClose={vi.fn()}
        grade="7_up"
        studentName="小明"
      />
    );
    erp.rerender(
      <EnglishRolePlayModal
        isOpen={true}
        onClose={vi.fn()}
        grade="7_up"
        studentName="小明"
      />
    );
    expect(erp.container.textContent).toContain('英语');
    erp.rerender(
      <EnglishRolePlayModal
        isOpen={false}
        onClose={vi.fn()}
        grade="7_up"
        studentName="小明"
      />
    );
    erp.unmount();
  });
});
