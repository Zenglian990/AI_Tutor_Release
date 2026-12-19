import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { safeLocalStorageSet, stripLargeBase64ForCache } from './utils/safeStorage';
import { verifyStepTransition } from './utils/stepVerifier';
import { spokenizeLatexForTTS } from './utils/tts';
import PrimaryVisualManipulatives from './components/PrimaryVisualManipulatives';
import PhysicsSimulatorsModal from './components/PhysicsSimulatorsModal';
import ChemistryLabModal from './components/ChemistryLabModal';
import DynamicGeometrySandbox from './components/DynamicGeometrySandbox';
import WelcomeDashboard from './components/WelcomeDashboard';
import InputBar from './components/InputBar';
import SettingsModal from './components/SettingsModal';
import { AppContext } from './store/useStore';

describe('v1.9.2 Zero-Blindspot Frontend Gates', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('safeLocalStorageSet catches QuotaExceededError, evicts rebuildable caches, and retries without crashing; stripLargeBase64ForCache strips >2KB data URIs', () => {
    localStorage.setItem('ai_tutor_mistakes_cache_default', 'x'.repeat(5000));
    localStorage.setItem('ai_tutor_chapters_cache_7_up', 'y'.repeat(3000));
    localStorage.setItem('ai_tutor_keep_me', 'keep');

    const origSetItem = Storage.prototype.setItem;
    let firstAttempt = true;
    const setSpy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (k, v) {
      if (firstAttempt && k === 'ai_tutor_theme') {
        firstAttempt = false;
        const err = new Error('QuotaExceededError');
        err.name = 'QuotaExceededError';
        throw err;
      }
      return origSetItem.call(this, k, v);
    });

    const ok = safeLocalStorageSet('ai_tutor_theme', 'light');
    expect(ok).toBe(true);
    expect(localStorage.getItem('ai_tutor_theme')).toBe('light');
    expect(localStorage.getItem('ai_tutor_mistakes_cache_default')).toBeNull();
    expect(localStorage.getItem('ai_tutor_chapters_cache_7_up')).toBeNull();
    expect(localStorage.getItem('ai_tutor_keep_me')).toBe('keep');
    setSpy.mockRestore();

    const bigImg = 'data:image/jpeg;base64,' + 'A'.repeat(3000);
    const cleaned = stripLargeBase64ForCache([
      { id: 1, query: '几何压轴', image_url: bigImg },
      { id: 2, query: '短图', image_url: 'https://example.com/a.png' }
    ]);
    expect(cleaned[0].image_url).toBeNull();
    expect(cleaned[0]._imageOmittedInOfflineCache).toBe(true);
    expect(cleaned[1].image_url).toBe('https://example.com/a.png');
  });

  it('stepVerifier handles fullwidth chars, uppercase variables, symmetric roots, and flags incomplete multi-root answers while accepting repeated roots', () => {
    // 全角算符与等号
    const fw = verifyStepTransition('２ｘ＋４＝１０', '２ｘ＝６');
    expect(fw.valid).toBe(true);

    // 大写变量对齐
    const upper = verifyStepTransition('2X + 4 = 10', 'X = 3');
    expect(upper.valid).toBe(true);

    // 左右对称分枝根
    const sym = verifyStepTransition('(x - 2)(x - 3) = 0', '2 = x 或 3 = x');
    expect(sym.valid).toBe(true);
    expect(sym.incompleteRoots).toBeFalsy();

    // 漏根保护：不报错兼容单测，但明确标注 incompleteRoots: true 提示补全
    const partial = verifyStepTransition('(x - 2)(x - 3) = 0', 'x = 2');
    expect(partial.valid).toBe(true);
    expect(partial.incompleteRoots).toBe(true);
    expect(partial.message).toMatch(/另一|补全|根/);

    // 重根方程 (x - 2)^2 = 0 -> x = 2 唯一实根不应误报漏根
    const doubleRoot = verifyStepTransition('(x - 2)^2 = 0', 'x = 2');
    expect(doubleRoot.valid).toBe(true);
    expect(doubleRoot.incompleteRoots).toBeFalsy();
  });

  it('spokenizeLatexForTTS converts LaTeX math symbols into natural Chinese speech', () => {
    const spoken = spokenizeLatexForTTS('解得 $\\frac{1}{2} + \\sqrt{3} + x^2 \\ge 0$ 且 $\\triangle ABC$');
    expect(spoken).toContain('2分之1');
    expect(spoken).toContain('根号下3');
    expect(spoken).toContain('x的平方');
    expect(spoken).toContain('大于等于');
    expect(spoken).toContain('三角形');
    expect(spoken).not.toContain('\\frac');
    expect(spoken).not.toContain('\\sqrt');
  });

  it('interactive STEM sandboxes strictly enforce semester/grade boundaries to prevent out-of-scope tabs', () => {
    // 1. 一年级实物教具隐藏“乘除阵列”
    const { unmount: u1 } = render(
      <PrimaryVisualManipulatives isOpen={true} onClose={() => {}} currentGrade="1_up" />
    );
    expect(screen.queryByText(/乘除阵列/)).toBeNull();
    u1();

    // 2. 初二物理仅展示光学，隐藏“欧姆定律”和“洛伦兹力”
    const { unmount: u2 } = render(
      <PhysicsSimulatorsModal isOpen={true} onClose={() => {}} currentGrade="8_up" />
    );
    expect(screen.getAllByText(/凸透镜成像/).length).toBeGreaterThan(0);
    expect(screen.queryByText(/欧姆定律/)).toBeNull();
    expect(screen.queryByText(/洛伦兹力/)).toBeNull();
    u2();

    // 3. 初三化学隐藏高中“原电池”
    const { unmount: u3 } = render(
      <ChemistryLabModal isOpen={true} onClose={() => {}} currentGrade="9_up" />
    );
    expect(screen.queryByText(/原电池/)).toBeNull();
    u3();

    // 4. 初一动态几何隐藏二次函数与圆锥曲线；高一隐藏圆锥曲线
    const { unmount: u4 } = render(
      <DynamicGeometrySandbox isOpen={true} onClose={() => {}} currentGrade="7_up" />
    );
    expect(screen.queryByText(/二次函数/)).toBeNull();
    expect(screen.queryByText(/圆锥曲线/)).toBeNull();
    u4();

    const { unmount: u5 } = render(
      <DynamicGeometrySandbox isOpen={true} onClose={() => {}} currentGrade="10_up" />
    );
    expect(screen.queryByText(/圆锥曲线/)).toBeNull();
    u5();
  });

  it('WelcomeDashboard eliminates double-colon mission title, InputBar adapts placeholder for humanities, and SettingsModal supports renaming default profile', async () => {
    // 1. WelcomeDashboard 消除双冒号
    globalThis.fetch = vi.fn(async (url) => {
      const u = String(url);
      if (u.includes('/api/mentor/daily-briefing')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            greetingHeadline: '名师今日备课便签已就绪！',
            dueMistakeCount: 0,
            suggestedMission: {
              type: 'new_concept',
              title: '突破新高地：初二上册【数学】核心母题演练',
              reason: '状态极佳！建议进入新知识点探究。',
              ctaText: '挑战今日新母题',
              prompt: '开始演练'
            }
          })
        };
      }
      return { ok: true, status: 200, json: async () => ({ success: true, remaining: 30, limit: 30 }) };
    });

    const { unmount: uDash } = render(
      <WelcomeDashboard
        currentProfile={{ id: 'default', name: '同学', grade: '8_up', edition: '人教版' }}
        selectedGrade="8_up"
        selectedSubject="数学"
      />
    );
    await waitFor(() => {
      expect(screen.getByText(/今日专属突破任务：初二上册【数学】核心母题演练/)).toBeDefined();
    });
    expect(screen.queryByText(/突破新高地：/)).toBeNull();
    uDash();

    // 2. InputBar 语文学科不提“公式”
    const mockStoreForChinese = {
      selectedGrade: '8_up',
      selectedSubject: '语文',
      currentProfile: { id: 'default', name: '同学', grade: '8_up', edition: '人教版' }
    };
    const { unmount: uInput } = render(
      <AppContext.Provider value={mockStoreForChinese}>
        <InputBar
          input=""
          setInput={() => {}}
          isLoading={false}
          isListening={false}
          onSubmit={(e) => e.preventDefault()}
        />
      </AppContext.Provider>
    );
    const textarea = screen.getByRole('textbox');
    expect(textarea.getAttribute('placeholder')).not.toContain('公式');
    uInput();

    // 3. SettingsModal 支持点击 ✏️ 内联重命名默认「同学」档案
    const renameSpy = vi.fn();
    const mockStoreForSettings = {
      profiles: [{ id: 'default', name: '同学', grade: '8_up', edition: '人教版' }],
      currentProfileId: 'default',
      currentProfile: { id: 'default', name: '同学', grade: '8_up', edition: '人教版' },
      handleProfileChange: vi.fn(),
      handleDeleteProfile: vi.fn(),
      handleRenameProfile: renameSpy,
      handleGenerateRecoveryCode: vi.fn(),
      handleRestoreRecoveryCode: vi.fn(),
      chatModel: 'gemini-3.8-flash',
      setChatModel: vi.fn(),
      membershipStatus: null,
      backendUrl: '',
      setBackendUrl: vi.fn(),
      apiToken: '',
      setApiToken: vi.fn()
    };

    const { unmount: uSet } = render(
      <AppContext.Provider value={mockStoreForSettings}>
        <SettingsModal
          isOpen={true}
          onClose={() => {}}
          currentProfileEdition="人教版"
          persona="warm_mentor"
          setPersona={() => {}}
          autoRead={false}
          setAutoRead={() => {}}
        />
      </AppContext.Provider>
    );
    const editBtn = screen.getByRole('button', { name: /重命名档案 同学/ });
    fireEvent.click(editBtn);
    const nameInput = screen.getByLabelText('修改学生姓名');
    fireEvent.change(nameInput, { target: { value: '小宇' } });
    fireEvent.click(screen.getByRole('button', { name: '保存' }));
    expect(renameSpy).toHaveBeenCalledWith('default', '小宇');
    uSet();
  });
});
