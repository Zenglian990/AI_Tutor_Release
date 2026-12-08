import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, act, fireEvent } from '@testing-library/react';
import App from './App';
import { getValidSubjectsForGrade } from './components/Header';

describe('v1.8.4 Mobile Header & Dashboard Dual-Entry Subject Switching', () => {
  beforeEach(() => {
    localStorage.clear();
    document.body.className = '';
    vi.clearAllMocks();
  });

  it('maintains unique accessible subject selector in Header while syncing two-way with dashboard subject quick pills', async () => {
    const mockProfiles = [
      { id: 'zeng_qiqi', name: '曾七七', grade: '8_up', edition: '人教版' }
    ];
    localStorage.setItem('ai_tutor_profiles', JSON.stringify(mockProfiles));
    localStorage.setItem('ai_tutor_active_profile', 'zeng_qiqi');
    localStorage.setItem('ai_tutor_zeng_qiqi_subject', '数学');

    await act(async () => {
      render(<App />);
    });

    // 1. 顶栏唯一的原生学科选择器（不与看板芯片冲突）
    const subjectSelect = screen.getByLabelText('选择学科');
    expect(subjectSelect.value).toBe('数学');

    // 2. 首页看板应渲染与初二上册完全一致的具体科目快切胶囊
    const expectedSubjects = getValidSubjectsForGrade('8_up').filter(s => s.value !== '');
    for (const sub of expectedSubjects) {
      const pill = screen.getByLabelText(`切换辅导科目为${sub.label}`);
      expect(pill).not.toBeNull();
    }

    // 3. 点击首页看板「物理」胶囊，顶栏 <select> 与看板“当前辅导”实时联动切换为物理
    const physicsPill = screen.getByLabelText('切换辅导科目为物理');
    await act(async () => {
      fireEvent.click(physicsPill);
    });
    expect(subjectSelect.value).toBe('物理');
    expect(physicsPill.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText(/初二上册 · 物理/)).not.toBeNull();

    // 4. 通过顶栏 <select> 切回「英语」，首页看板选中态同步高亮「英语」
    await act(async () => {
      fireEvent.change(subjectSelect, { target: { value: '英语' } });
    });
    expect(subjectSelect.value).toBe('英语');
    const englishPill = screen.getByLabelText('切换辅导科目为英语');
    expect(englishPill.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText(/初二上册 · 英语/)).not.toBeNull();
  });

  it('safely resets subject and updates dashboard quick pills when switching from Grade 8 Physics to Grade 3 Primary', async () => {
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
    expect(screen.queryByLabelText('切换辅导科目为物理')).toBeNull();
    expect(screen.getByLabelText('切换辅导科目为数学')).not.toBeNull();
    expect(screen.getByLabelText('切换辅导科目为语文')).not.toBeNull();
    expect(screen.getByLabelText('切换辅导科目为英语')).not.toBeNull();
  });
});
