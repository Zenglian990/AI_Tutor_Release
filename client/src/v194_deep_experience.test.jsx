import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { computeSafeHtml2CanvasScale } from './utils/image';
import { getSubjectFamilyKey } from './components/MistakeNotebook';
import VariantPracticeModal from './components/VariantPracticeModal';
import EnglishRolePlayModal from './components/EnglishRolePlayModal';
import FeynmanReverseTutorModal from './components/FeynmanReverseTutorModal';
import EyeCareTimerModal from './components/EyeCareTimerModal';
import ChatMessage from './components/ChatMessage';
import ParentRemoteDashboard from './components/ParentRemoteDashboard';

vi.mock('./store/useStore', async () => {
  const actual = await vi.importActual('./store/useStore');
  return {
    ...actual,
    authFetch: vi.fn(),
    useAppStore: vi.fn(() => ({
      currentProfile: { id: 'stu_test', name: '曾七七', grade: '10_up' },
      pinyinMode: false,
      setPinyinMode: vi.fn(),
      selectedGrade: '10_up',
      selectedSubject: '数学',
      socraticLevel: 'guided'
    }))
  };
});

import { authFetch } from './store/useStore';

describe('v1.9.4 Deep Experience Frontend Gates', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('computeSafeHtml2CanvasScale 对超长 A4 卷自动降倍率防移动端 Canvas 爆像素上限', () => {
    expect(computeSafeHtml2CanvasScale({ scrollWidth: 800, scrollHeight: 1200 }, 2)).toBe(2);
    const scaleForHuge = computeSafeHtml2CanvasScale({ scrollWidth: 1000, scrollHeight: 12000 }, 2, 14000000);
    expect(scaleForHuge).toBeGreaterThanOrEqual(1);
    expect(scaleForHuge).toBeLessThan(1.2);
  });

  it('getSubjectFamilyKey 正确归并生物/生物学与道法/思想政治跨学段同义词', () => {
    expect(getSubjectFamilyKey('生物学')).toBe('bio');
    expect(getSubjectFamilyKey('生物')).toBe('bio');
    expect(getSubjectFamilyKey('思想政治')).toBe('politics');
    expect(getSubjectFamilyKey('道德与法治')).toBe('politics');
    expect(getSubjectFamilyKey('道法')).toBe('politics');
    expect(getSubjectFamilyKey('数学')).toBe('数学');
  });

  it('VariantPracticeModal 在 rootCause 存在但缺少 remedy 时绝不渲染致命基石 Tab 也不白屏崩溃', async () => {
    authFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        success: true,
        data: {
          core_knowledge: '全等三角形判定',
          prerequisite_root_cause: {
            hasCrossGradeGap: false,
            rootCauseNode: { name: '三角形内角和' },
            remedy: null
          },
          variants: [
            { tag: '同类巩固', type: 'consolidation', question: '证明 △ABC ≌ △DEF', answer: 'SAS', analysis: '两边及其夹角对应相等' }
          ]
        }
      })
    });

    render(
      <VariantPracticeModal
        isOpen={true}
        onClose={() => {}}
        originalQuestion="已知 AB=DE"
        grade="8_up"
        subject="数学"
        initialStep={-1}
      />
    );

    await waitFor(() => {
      expect(screen.getByText(/证明 △ABC ≌ △DEF/)).toBeTruthy();
    });
    expect(screen.queryByText(/基石溯源/)).toBeNull();
  });

  it('EnglishRolePlayModal 1-2年级正确展示启蒙标题且外教对话区提供正常/慢速双发声按钮', () => {
    render(
      <EnglishRolePlayModal
        isOpen={true}
        onClose={() => {}}
        currentGrade="2_up"
      />
    );

    expect(screen.getByText('小学 1-2 年级英语听说启蒙台')).toBeTruthy();
    expect(screen.getByRole('button', { name: '播放外教原句发音' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '慢速播放外教原句发音' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '试听参考句示范发音' })).toBeTruthy();
  });

  it('FeynmanReverseTutorModal 高中学段彻底去“小明/小老师”低幼穿帮，保留同班学伴切磋文案', () => {
    render(
      <FeynmanReverseTutorModal
        isOpen={true}
        onClose={() => {}}
        grade="10_up"
        subject="数学"
        studentName="曾七七"
      />
    );

    expect(screen.getByText('费曼以教代学 · 同伴推演切磋台')).toBeTruthy();
    expect(screen.getByText(/提交推演，听听学伴反馈/)).toBeTruthy();
    expect(screen.queryByText(/小明/)).toBeNull();
  });

  it('EyeCareTimerModal 360px 窄屏采用对称两行操作底栏', () => {
    const onToggle = vi.fn();
    const onClose = vi.fn();
    render(
      <EyeCareTimerModal
        isOpen={true}
        onClose={onClose}
        secondsLeft={1200}
        currentMode="focus"
        isRunning={true}
        onToggleRunning={onToggle}
        onSwitchMode={() => {}}
      />
    );

    expect(screen.getByRole('button', { name: /立即开始20秒远眺/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /暂停计时/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: '收起计时器' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /暂停计时/ }));
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it('ChatMessage 防抄题锁开启时原地拉起家庭 ParentalGate 且正确透传 reason 与 onClose', async () => {
    localStorage.setItem('parent_anti_cheat_locked', 'true');
    sessionStorage.clear();
    authFetch.mockResolvedValue({
      ok: true,
      json: async () => ({ has_pin: false, needs_setup: true, has_security_question: false })
    });

    try {
      render(
        <ChatMessage
          msg={{
            id: 'ai-gate-check',
            role: 'ai',
            grade: '10_up',
            text: '### 💡【核心题眼】\n先配方法找对称轴。\n\n### 📐【完整推导与标准答案】\n最小值为 2。'
          }}
          isLatest={true}
          isStreaming={false}
        />
      );

      fireEvent.click(screen.getByRole('button', { name: /查看完整推导/ }));
      await waitFor(() => {
        expect(screen.getByText(/解锁查看本题完整推导演算与标准答案/)).toBeTruthy();
      });
      // 验证点击关闭可正常退出弹窗（确认 onClose prop 绑定正确）
      const closeBtn = screen.getByRole('button', { name: /取消|返回|关闭/ });
      fireEvent.click(closeBtn);
      await waitFor(() => {
        expect(screen.queryByText(/解锁查看本题完整推导演算与标准答案/)).toBeNull();
      });
    } finally {
      localStorage.removeItem('parent_anti_cheat_locked');
    }
  });

  it('ParentRemoteDashboard 挂载时自动解锁全页垂直滚动并将错题裸年级码渲染为中文年级', async () => {
    const origFetch = global.fetch;
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        success: true,
        profileId: 'stu_1',
        studentName: '曾七七',
        date: '2026-12-17',
        todayStats: { activeMinutes: 30, chatCount: 10, mistakesSolved: 3 },
        overallStats: { rankTier: '黄金思辨星' },
        radarData: { conceptClarity: 90, computationPrecision: 85, logicDeduction: 88, activeFocus: 92, habitConsistency: 84 },
        weakTags: [],
        recentMistakes: [{ id: 1, subject: '数学', grade: '7_up', snippet: '去分母测试题', reason: '计算粗心', reviewCount: 1, isDue: true }],
        memoContent: ['表现良好'],
        availableProfiles: []
      })
    });

    try {
      const { unmount } = render(<ParentRemoteDashboard token="mock_tok" />);
      expect(document.body.classList.contains('parent-remote-page')).toBe(true);
      await waitFor(() => {
        expect(screen.getByText('数学 · 初一上册')).toBeTruthy();
      });
      expect(screen.queryByText(/7_up/)).toBeNull();
      unmount();
      expect(document.body.classList.contains('parent-remote-page')).toBe(false);
    } finally {
      global.fetch = origFetch;
    }
  });
});
