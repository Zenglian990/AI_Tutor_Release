import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import {
  adaptRankTierName,
  adaptBadgeTitle,
  isBadgeUnlocked,
  adaptPeerTitle,
  getPeerBondSectionTitle
} from './utils/gamificationLabels';
import GamificationBadgeModal from './components/GamificationBadgeModal';
import StreakModal from './components/StreakModal';
import VoiceDialogueOverlay from './components/VoiceDialogueOverlay';
import DailyMentalMathModal from './components/DailyMentalMathModal';
import { AppProvider, useAppStore, AppContext } from './store/useStore';

describe('v1.9.5 Zero Dead-End Frontend Gates', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('gamificationLabels 按小初高三学段精准适配段位、勋章与学伴称呼且兼容旧存档键', () => {
    // 小学保留亲切童趣称呼
    expect(adaptRankTierName('青铜·求知学童', '3_up')).toBe('青铜·求知学童');
    expect(adaptBadgeTitle('费曼小导师', '3_up')).toBe('费曼小导师');
    expect(adaptPeerTitle('初识小同桌', '3_up')).toBe('初识小同桌');
    expect(getPeerBondSectionTitle('3_up')).toBe('同桌小明羁绊');

    // 初中过渡为青少年成长表达
    expect(adaptRankTierName('青铜·求知学童', '8_up')).toBe('青铜·新锐学子');
    expect(adaptBadgeTitle('费曼小导师', '8_up')).toBe('费曼小讲师');
    expect(adaptPeerTitle('初识小同桌', '8_up')).toBe('初识学习搭档');
    expect(getPeerBondSectionTitle('8_up')).toBe('学伴同桌默契度');

    // 高中全面学术研讨化，零低幼穿帮
    expect(adaptRankTierName('青铜·求知学童', '11_up')).toBe('青铜·求真学子');
    expect(adaptBadgeTitle('费曼小导师', '11_up')).toBe('费曼讲席学者');
    expect(adaptPeerTitle('初识小同桌', '11_up')).toBe('初识研讨学伴');
    expect(getPeerBondSectionTitle('11_up')).toBe('AI 研讨学伴共创度');

    // 历史 SQLite 存档兼容
    expect(isBadgeUnlocked(['初露锋芒', '费曼小导师'], '费曼小导师')).toBe(true);
    expect(isBadgeUnlocked(['初露锋芒', '费曼讲席学者'], '费曼小导师')).toBe(true);
  });

  it('GamificationBadgeModal 高中学段 (11_up) 彻底去“学童/小明/小导师”低幼穿帮', async () => {
    const origFetch = global.fetch;
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        success: true,
        rankPoints: 60,
        rankTier: { name: '青铜·求知学童', icon: '🥉', color: '#94a3b8', nextGoal: 150 },
        badges: ['初露锋芒', '费曼小导师'],
        streakDays: 2,
        reviewedMistakesCount: 1,
        masteredMistakesCount: 0,
        streak: {
          currentStreak: 2,
          isTodayCompleted: true,
          streakFreezeCount: 2,
          peerIntimacy: {
            level: 1,
            title: '初识小同桌',
            perk: '解锁好奇提问与基础草稿',
            currentXp: 40,
            nextLevelXp: 100,
            progressPercent: 40
          }
        }
      })
    });

    try {
      render(
        <GamificationBadgeModal
          isOpen={true}
          onClose={() => {}}
          currentProfileId="stu_hs"
          currentGrade="11_up"
          studentName="曾同学"
        />
      );

      await waitFor(() => {
        expect(screen.getByText('青铜·求真学子')).toBeTruthy();
      });
      expect(screen.getByText('费曼讲席学者')).toBeTruthy();
      expect(screen.getByText(/AI 研讨学伴共创度：初识研讨学伴/)).toBeTruthy();
      expect(screen.queryByText(/求知学童/)).toBeNull();
      expect(screen.queryByText(/小明/)).toBeNull();
    } finally {
      global.fetch = origFetch;
    }
  });

  it('StreakModal 高中学段 (11_up) 正确呈现研讨学伴共创度与求真学子段位', async () => {
    const mockAuthFetch = vi.fn((url) => {
      if (String(url).includes('/api/gamification/streak')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            success: true,
            streak: {
              currentStreak: 4,
              longestStreak: 7,
              isTodayCompleted: true,
              streakFreezeCount: 3,
              peerIntimacy: {
                level: 1,
                title: '初识小同桌',
                perk: '解锁好奇提问与基础草稿',
                currentXp: 55,
                nextLevelXp: 100,
                progressPercent: 55
              }
            }
          })
        });
      }
      return Promise.resolve({
        ok: true,
        json: async () => ({
          success: true,
          rankTier: { name: '青铜·求知学童', icon: '🥉' },
          reviewedMistakesCount: 2,
          masteredMistakesCount: 1,
          badges: ['初露锋芒', '费曼小导师']
        })
      });
    });

    render(
      <AppContext.Provider value={{
        currentProfile: { id: 'stu_hs', name: '曾同学', grade: '11_up' },
        authFetch: mockAuthFetch
      }}>
        <StreakModal isOpen={true} onClose={() => {}} />
      </AppContext.Provider>
    );

    await waitFor(() => {
      expect(screen.getByText(/AI 研讨学伴共创度：初识研讨学伴/)).toBeTruthy();
    });
    expect(screen.getByText(/青铜·求真学子/)).toBeTruthy();
    expect(screen.getByText(/费曼讲席学者/)).toBeTruthy();
    expect(screen.queryByText(/同桌小明/)).toBeNull();
  });

  it('VoiceDialogueOverlay 默认 15 秒聆听窗口归零时发出 max_duration（避免误杀连续口述学生）且具备浅色模式语义类', () => {
    vi.useFakeTimers();
    const onInterrupt = vi.fn();
    const { container } = render(
      <VoiceDialogueOverlay
        isOpen={true}
        mode="listening"
        studentName="曾同学"
        liveSpokenText=""
        onInterrupt={onInterrupt}
        onCancel={() => {}}
      />
    );

    expect(screen.getByText(/剩余 15 秒/)).toBeTruthy();
    expect(container.querySelector('.voice-overlay-close-btn')).toBeTruthy();
    expect(container.querySelector('.voice-overlay-footer')).toBeTruthy();

    act(() => {
      vi.advanceTimersByTime(15000);
    });
    act(() => {
      vi.advanceTimersByTime(50);
    });

    expect(onInterrupt).toHaveBeenCalledWith('max_duration');
  });

  it('DailyMentalMathModal 浅色适配类名完整挂载，避免白底白字隐形', () => {
    const { container } = render(
      <DailyMentalMathModal
        isOpen={true}
        onClose={() => {}}
        currentGrade="3_up"
      />
    );

    expect(container.querySelector('.mental-math-modal-card')).toBeTruthy();
    expect(container.querySelector('.mental-math-header')).toBeTruthy();
    expect(container.querySelector('.mental-math-toolbar')).toBeTruthy();
    expect(container.querySelector('.mental-math-stage-box')).toBeTruthy();
    expect(container.querySelector('.mental-math-progress-track')).toBeTruthy();
    expect(container.querySelectorAll('.mental-math-keypad-btn').length).toBe(10);
  });

  it('AppProvider 删除高二物理活跃档案切回一年级档案时，同步净化非法学科并彻底清空派生前缀缓存', async () => {
    const origFetch = global.fetch;
    global.fetch = vi.fn().mockImplementation(async (url) => {
      if (String(url).includes('/api/membership/status')) {
        return { ok: true, json: async () => ({ isVip: false, freeQuotaRemaining: 30, freeQuotaLimit: 30 }) };
      }
      return { ok: true, json: async () => ({ session_token: 'mock_tok' }) };
    });

    localStorage.setItem('ai_tutor_profiles', JSON.stringify([
      { id: 'p_g1', name: '弟弟', grade: '1_up', edition: '人教版' },
      { id: 'p_g11', name: '哥哥', grade: '11_up', edition: '人教版' }
    ]));
    localStorage.setItem('ai_tutor_active_profile', 'p_g11');
    localStorage.setItem('ai_tutor_p_g1_subject', '语文');
    localStorage.setItem('ai_tutor_p_g11_subject', '物理');
    localStorage.setItem('ai_tutor_chapters_cache_p_g11_11_up_物理_人教版', '{"chapters":[]}');
    localStorage.setItem('family_gate_verified_until_p_g11', '9999999999999');

    function DeleteProbe() {
      const { currentProfileId, selectedSubject, handleDeleteProfile } = useAppStore();
      return (
        <div>
          <span data-testid="pid">{currentProfileId}</span>
          <span data-testid="subj">{selectedSubject}</span>
          <button type="button" onClick={() => handleDeleteProfile('p_g11')}>删除哥哥档案</button>
        </div>
      );
    }

    try {
      render(
        <AppProvider>
          <DeleteProbe />
        </AppProvider>
      );

      expect(screen.getByTestId('pid').textContent).toBe('p_g11');
      expect(screen.getByTestId('subj').textContent).toBe('物理');

      fireEvent.click(screen.getByRole('button', { name: '删除哥哥档案' }));

      await waitFor(() => {
        expect(screen.getByTestId('pid').textContent).toBe('p_g1');
      });
      // 一年级绝不能滞留“物理”，必须自动回正为小学合法学科（语文）
      expect(screen.getByTestId('subj').textContent).toBe('语文');
      // 派生带后缀章节缓存与家长验证键必须全部清零
      expect(localStorage.getItem('ai_tutor_chapters_cache_p_g11_11_up_物理_人教版')).toBeNull();
      expect(localStorage.getItem('family_gate_verified_until_p_g11')).toBeNull();
    } finally {
      global.fetch = origFetch;
    }
  });
});
