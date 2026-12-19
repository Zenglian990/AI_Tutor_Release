import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { AppProvider } from './store/useStore';
import Header from './components/Header';
import { MessageContentBoundary } from './components/ErrorBoundary';
import KnowledgeTest from './components/KnowledgeTest';
import { compressImageDataUrlForArchive } from './utils/image';

describe('v1.9.3 Real-User Deep Audit Frontend Gates', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    global.fetch = vi.fn(() =>
      Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ success: true, chapters: [], history: [] })
      })
    );
  });

  it('Gate-1: Header 年级下拉绝不含空值「全部年级」，且档案名去掉冗余前置 Emoji 提升窄屏可读性', () => {
    render(
      <AppProvider>
        <Header
          profiles={[{ id: 'stu_1', name: '曾七七同学', grade: '8_up', edition: '人教版' }]}
          currentProfileId="stu_1"
          onProfileChange={vi.fn()}
          selectedGrade="8_up"
          onGradeChange={vi.fn()}
          selectedSubject="数学"
          onSubjectChange={vi.fn()}
          socraticLevel="guided"
          onSocraticCycle={vi.fn()}
          isLightMode={false}
          onThemeToggle={vi.fn()}
          onSettingsOpen={vi.fn()}
        />
      </AppProvider>
    );

    const gradeSelect = screen.getByLabelText('选择年级');
    const gradeValues = Array.from(gradeSelect.querySelectorAll('option')).map(o => o.value);
    expect(gradeValues).not.toContain('');
    expect(gradeValues).toContain('8_up');

    const profileSelect = screen.getByLabelText('选择学生档案');
    const firstOptText = profileSelect.querySelector('option')?.textContent || '';
    expect(firstOptText).toBe('曾七七同学');
  });

  it('Gate-2: MessageContentBoundary 捕获单条畸形消息渲染崩溃并优雅回退纯文本，不波及外部容器', () => {
    const spyErr = vi.spyOn(console, 'error').mockImplementation(() => {});
    const spyWarn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    function ExplodingChild() {
      throw new Error('Malformed AST node');
    }

    const { rerender } = render(
      <div>
        <span data-testid="safe-sibling">顶部导航正常</span>
        <MessageContentBoundary resetKey="bad-1" fallbackText="已知 2x + 4 = 10，求 x 的值">
          <ExplodingChild />
        </MessageContentBoundary>
      </div>
    );

    expect(screen.getByTestId('safe-sibling').textContent).toBe('顶部导航正常');
    expect(screen.getByText(/已知 2x \+ 4 = 10/)).toBeTruthy();
    expect(screen.getByText(/自动切换纯文本安全展示/)).toBeTruthy();

    // 当消息文本变化时边界自动复位恢复正常渲染
    rerender(
      <div>
        <span data-testid="safe-sibling">顶部导航正常</span>
        <MessageContentBoundary resetKey="good-2" fallbackText="恢复后的正常消息">
          <span data-testid="recovered">已恢复正常渲染</span>
        </MessageContentBoundary>
      </div>
    );
    expect(screen.getByTestId('recovered').textContent).toBe('已恢复正常渲染');
    spyErr.mockRestore();
    spyWarn.mockRestore();
  });

  it('Gate-3: KnowledgeTest 刷新后可检测到未交卷模拟试卷草稿并一键恢复作答进度', () => {
    const draftKey = 'ai_tutor_exam_draft_stu_exam_8_up_数学';
    sessionStorage.setItem(draftKey, JSON.stringify({
      paper: {
        title: '初二上册全真模拟测验卷',
        totalScore: 100,
        duration: 90,
        questions: [
          { id: 'q1', type: 'choice', question: '下列图形中是轴对称图形的是？', options: ['A. 等腰三角形', 'B. 一般三角形'], score: 50 },
          { id: 'q2', type: 'blank', question: '分解因式 $x^2 - 4 = $ ____', score: 50 }
        ]
      },
      answers: { q1: 'A', q2: '' },
      testType: 'real_exam',
      selectedRegion: '北京海淀名校密卷',
      examEndAt: Date.now() + 45 * 60 * 1000,
      savedAt: Date.now()
    }));

    render(
      <AppProvider>
        <KnowledgeTest
          onClose={vi.fn()}
          currentProfileId="stu_exam"
          currentGrade="8_up"
          selectedSubject="数学"
          currentEdition="人教版"
          authFetch={global.fetch}
        />
      </AppProvider>
    );

    expect(screen.getByText(/检测到未交卷模拟试卷/)).toBeTruthy();
    expect(screen.getByText(/1\/2/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: '继续作答' }));
    expect(screen.getByText(/已恢复上次未交卷的模拟试卷/)).toBeTruthy();
    expect(screen.getByText(/下列图形中是轴对称图形的是/)).toBeTruthy();
  });

  it('Gate-4: compressImageDataUrlForArchive 小图直通、非法协议安全拦截', async () => {
    const tinyPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    const res1 = await compressImageDataUrlForArchive(tinyPng, 240000);
    expect(res1).toBe(tinyPng);

    const badUrl = await compressImageDataUrlForArchive('javascript:alert(1)', 240000);
    expect(badUrl).toBe('');
  });
});
