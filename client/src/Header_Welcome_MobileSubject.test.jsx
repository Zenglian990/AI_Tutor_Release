import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, act, fireEvent } from '@testing-library/react';
import App from './App';

describe('v1.8.5 Brand Title "曾练私教" & Single Clean Header Subject Selector', () => {
  beforeEach(() => {
    localStorage.clear();
    document.body.className = '';
    vi.clearAllMocks();
  });

  it('displays brand title "曾练私教" next to Logo and keeps single non-duplicated subject selector in Header', async () => {
    const mockProfiles = [
      { id: 'zeng_qiqi', name: '曾七七', grade: '8_up', edition: '人教版' }
    ];
    localStorage.setItem('ai_tutor_profiles', JSON.stringify(mockProfiles));
    localStorage.setItem('ai_tutor_active_profile', 'zeng_qiqi');
    localStorage.setItem('ai_tutor_zeng_qiqi_subject', '数学');

    await act(async () => {
      render(<App />);
    });

    // 1. Logo 右侧必须清晰渲染产品名「曾练私教」
    const brandHeading = screen.getByRole('heading', { level: 1, name: '曾练私教' });
    expect(brandHeading).not.toBeNull();

    // 2. 顶栏唯一的学科选择器，且首页看板内绝不重复渲染「切换科目：」胶囊排
    const subjectSelect = screen.getByLabelText('选择学科');
    expect(subjectSelect.value).toBe('数学');
    expect(screen.queryByText(/切换科目：/)).toBeNull();

    // 3. 通过顶栏 <select> 切换为「物理」与「英语」，首页看板文案实时联动
    await act(async () => {
      fireEvent.change(subjectSelect, { target: { value: '物理' } });
    });
    expect(subjectSelect.value).toBe('物理');
    expect(screen.getByText(/初二上册 · 物理/)).not.toBeNull();

    await act(async () => {
      fireEvent.change(subjectSelect, { target: { value: '英语' } });
    });
    expect(subjectSelect.value).toBe('英语');
    expect(screen.getByText(/初二上册 · 英语/)).not.toBeNull();
  });

  it('safely resets subject when switching from Grade 8 Physics to Grade 3 Primary', async () => {
    const mockProfiles = [
      { id: 'student_switch', name: '小明', grade: '8_up', edition: '人教版' }
    ];
    localStorage.setItem('ai_tutor_profiles', JSON.stringify(mockProfiles));
    localStorage.setItem('ai_tutor_active_profile', 'student_switch');
    localStorage.setItem('ai_tutor_student_switch_subject', '物理');

    await act(async () => {
      render(<App />);
    });

    const gradeSelect = screen.getByLabelText('选择年级');
    const subjectSelect = screen.getByLabelText('选择学科');
    expect(subjectSelect.value).toBe('物理');

    // 切换至三年级上册（小学无物理）
    await act(async () => {
      fireEvent.change(gradeSelect, { target: { value: '3_up' } });
    });

    expect(['语文', '数学', '英语']).toContain(subjectSelect.value);
    expect(screen.queryByText(/切换科目：/)).toBeNull();
  });
});
