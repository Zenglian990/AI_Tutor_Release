import React, { useState, useEffect, useRef, useCallback } from 'react';
import { triggerHaptic } from '../utils/sensoryFeedback';
import useModalBehavior from '../hooks/useModalBehavior';

/**
 * DailyMentalMathModal
 * 【⚡ 60秒趣味口算天天练】(K-9 全学段自适应口算速算工坊)
 * 特性：
 * 1. 1-9 年级题库智能生成器（低年级20以内加减/九九乘法，中年级多位数与四则，高年级小数与有理数正负数）
 * 2. 移动端大字号专属九宫格数字键盘（防系统输入法遮挡，极速盲打）
 * 3. 毫秒级答题计时、连击暴击反馈、答错即时纠错、10题冲刺评星与EXP经验结算
 */

// 题目生成引擎（严格区分 1_up 零退位减法、2_up 零除法、3_up 零三位数除法、10_up 零导数/排列组合/向量）
export function generateQuestion(gradeLevel, rawGradeStr = '') {
  const rand = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
  const rawStr = String(rawGradeStr || '').trim();
  const isUpSemester = rawStr.endsWith('_up') || rawStr.includes('上');
  const exactGradeNum = parseInt(rawStr.replace(/\D/g, ''), 10) || Number(gradeLevel) || 3;

  if (gradeLevel === 1) {
    // 1年级上册：严禁 20 以内退位减法（仅 10 以内加减 + 20 以内进位加/不退位减）；1年级下册含 20 以内退位减法
    const isAdd = Math.random() > 0.5;
    if (isAdd) {
      if (isUpSemester) {
        // 严格 9加几 / 8加几 / 7加几 凑十进位加 或 10以内加，不出 12+8
        const a = rand(4, 9);
        const b = rand(2, 9);
        return { expr: `${a} + ${b}`, ans: a + b };
      }
      const a = rand(2, 12);
      const b = rand(2, 19 - a);
      return { expr: `${a} + ${b}`, ans: a + b };
    } else if (isUpSemester) {
      if (Math.random() > 0.5) {
        const a = rand(3, 10);
        const b = rand(1, a - 1);
        return { expr: `${a} - ${b}`, ans: a - b };
      }
      const onesA = rand(2, 9);
      const b = rand(1, onesA);
      const a = 10 + onesA;
      return { expr: `${a} - ${b}`, ans: a - b };
    } else {
      const a = rand(11, 18);
      const b = rand(Math.max(2, (a % 10) + 1), 9);
      return { expr: `${a} - ${b}`, ans: a - b };
    }
  }

  if (gradeLevel === 2) {
    // 2年级上册（2_up）：仅 100 以内加减法与表内乘法，严禁超前出表内除法；2年级下册（2_down）开启表内除法
    const type = isUpSemester ? rand(1, 2) : rand(1, 3);
    if (type === 1) {
      const a = rand(2, 9);
      const b = rand(2, 9);
      return { expr: `${a} × ${b}`, ans: a * b };
    } else if (!isUpSemester && type === 2) {
      const b = rand(2, 9);
      const ans = rand(2, 9);
      const a = b * ans;
      return { expr: `${a} ÷ ${b}`, ans };
    } else {
      if (Math.random() > 0.4) {
        const a = rand(15, 65);
        const b = rand(12, 34);
        return { expr: `${a} + ${b}`, ans: a + b };
      }
      const a = rand(38, 95);
      const b = rand(12, a - 10);
      return { expr: `${a} - ${b}`, ans: a - b };
    }
  }

  if (gradeLevel === 3) {
    // 3_up：万以内加减与多位数乘一位数（严禁出三下才学的三位数除以一位数如 259 ÷ 7）；3_down 开启整十整百及两三位数除以一位数
    const type = isUpSemester ? rand(1, 2) : rand(1, 3);
    if (type === 1) {
      const a = rand(12, 35);
      const b = rand(2, 6);
      return { expr: `${a} × ${b}`, ans: a * b };
    } else if (!isUpSemester && type === 2) {
      const b = rand(2, 8);
      const ans = rand(10, 35);
      const a = b * ans;
      return { expr: `${a} ÷ ${b}`, ans };
    } else {
      if (Math.random() > 0.5) {
        const a = rand(180, 480);
        const b = rand(110, 390);
        return { expr: `${a} + ${b}`, ans: a + b };
      }
      const a = rand(220, 600);
      const b = rand(60, 190);
      return { expr: `${a} - ${b}`, ans: a - b };
    }
  }

  if (gradeLevel === 4) {
    // 4年级: 简单四则混合 (乘加乘减) / 两位数乘法速算
    const type = rand(1, 3);
    if (type === 1) {
      const a = rand(3, 9);
      const b = rand(4, 9);
      const c = rand(10, 30);
      return { expr: `${a} × ${b} + ${c}`, ans: a * b + c };
    } else if (type === 2) {
      const a = rand(50, 99);
      const b = rand(3, 8);
      const c = rand(2, 6);
      return { expr: `${a} - ${b} × ${c}`, ans: a - (b * c) };
    } else {
      const mults = [[25, 4], [25, 8], [15, 6], [12, 5], [15, 12], [24, 5]];
      const pair = mults[rand(0, mults.length - 1)];
      return { expr: `${pair[0]} × ${pair[1]}`, ans: pair[0] * pair[1] };
    }
  }

  if (gradeLevel <= 6) {
    // 5-6年级: 两位小数加减、小数乘除速算、百分数与倍比心算
    const type = rand(1, 4);
    if (type === 1) {
      const a = (rand(12, 48) / 10 + rand(1, 9) / 100).toFixed(2);
      const b = (rand(5, 25) / 10 + rand(1, 9) / 100).toFixed(2);
      return { expr: `${a} + ${b}`, ans: Number((parseFloat(a) + parseFloat(b)).toFixed(2)) };
    } else if (type === 2) {
      const pairs = [
        { expr: '2.5 × 4', ans: 10 }, { expr: '1.25 × 8', ans: 10 },
        { expr: '0.25 × 12', ans: 3 }, { expr: '3.6 ÷ 0.9', ans: 4 },
        { expr: '4.8 ÷ 0.6', ans: 8 }, { expr: '7.2 ÷ 0.8', ans: 9 },
        { expr: '0.5 × 36', ans: 18 }, { expr: '1.5 × 6', ans: 9 }
      ];
      return pairs[rand(0, pairs.length - 1)];
    } else if (type === 3) {
      const pctPairs = [
        { expr: '80 × 25%', ans: 20 }, { expr: '60 × 50%', ans: 30 },
        { expr: '200 × 15%', ans: 30 }, { expr: '40 × 75%', ans: 30 },
        { expr: '120 × 20%', ans: 24 }, { expr: '50 × 40%', ans: 20 }
      ];
      return pctPairs[rand(0, pctPairs.length - 1)];
    } else {
      const a = rand(4, 12);
      const b = (rand(12, 35) / 10).toFixed(1);
      return { expr: `${a} - ${b}`, ans: Number((a - parseFloat(b)).toFixed(1)) };
    }
  }

  // 7-9年级: 初中有理数正负数四则 / 平方速算 / 绝对值
  if (gradeLevel <= 9) {
    const type = rand(1, 4);
    if (type === 1) {
      const a = rand(-9, -2);
      const b = rand(-9, 8);
      const bStr = b < 0 ? `(${b})` : `${b}`;
      return { expr: `(${a}) × ${bStr}`, ans: a * b };
    } else if (type === 2) {
      const a = rand(-25, 15);
      const b = rand(-20, 20);
      const bStr = b < 0 ? `(${b})` : `${b}`;
      return { expr: `${a} - ${bStr}`, ans: a - b };
    } else if (type === 3) {
      const bases = [11, 12, 13, 14, 15, 16, 17, 18, 19, 25];
      const base = bases[rand(0, bases.length - 1)];
      return { expr: `${base}²`, ans: base * base };
    } else {
      const a = rand(-15, -3);
      const b = rand(2, 10);
      return { expr: `|${a}| - ${b}`, ans: Math.abs(a) - b };
    }
  }

  // 10-12年级分册严格隔离：
  // 10_up 仅考指对幂/函数求值/基本不等式/三角特殊值（严禁超纲出导数、排列组合、向量！）
  // 10_down & 11_up 开放平面向量点积与复数模平方；11_down & 12 才开放导数与排列组合
  const is10Up = exactGradeNum === 10 && isUpSemester;
  const allowDerivativeAndCombo = exactGradeNum >= 12 || (exactGradeNum === 11 && !isUpSemester);

  if (is10Up) {
    const g10Type = rand(1, 3);
    if (g10Type === 1) {
      const logPairs = [
        { expr: 'log₂(8)', ans: 3 }, { expr: 'log₂(16)', ans: 4 }, { expr: 'log₂(32)', ans: 5 },
        { expr: 'log₃(27)', ans: 3 }, { expr: 'log₃(81)', ans: 4 }, { expr: 'lg(1000)', ans: 3 },
        { expr: '2⁶', ans: 64 }, { expr: '3⁴', ans: 81 }, { expr: 'log₅(25)', ans: 2 }
      ];
      return logPairs[rand(0, logPairs.length - 1)];
    } else if (g10Type === 2) {
      const trigPairs = [
        { expr: '2·sin(30°)', ans: 1 }, { expr: '2·cos(60°)', ans: 1 },
        { expr: 'tan(45°) + 2', ans: 3 }, { expr: '4·sin²(30°)', ans: 1 },
        { expr: 'sin(90°) + cos(0°)', ans: 2 }, { expr: 'cos(180°)', ans: -1 }
      ];
      return trigPairs[rand(0, trigPairs.length - 1)];
    } else {
      const a = rand(1, 4);
      const b = rand(-5, 5);
      const x = rand(-3, 4);
      return { expr: `f(x)=${a}x²${b >= 0 ? `+${b}` : b}，则 f(${x})`, ans: a * x * x + b };
    }
  }

  const maxHsType = allowDerivativeAndCombo ? 4 : 2;
  const hsType = rand(1, maxHsType);
  if (hsType === 1) {
    const pairs = [
      { expr: 'log₂(8)', ans: 3 }, { expr: 'log₂(16)', ans: 4 },
      { expr: 'log₂(32)', ans: 5 }, { expr: 'log₃(27)', ans: 3 },
      { expr: 'log₃(81)', ans: 4 }, { expr: 'lg(1000)', ans: 3 },
      { expr: '2⁶', ans: 64 }, { expr: '3⁴', ans: 81 }
    ];
    return pairs[rand(0, pairs.length - 1)];
  } else if (hsType === 2) {
    const a = rand(-5, 6), b = rand(-5, 6), c = rand(-4, 5), d = rand(-4, 5);
    return { expr: `(${a}, ${b}) · (${c}, ${d})`, ans: a * c + b * d };
  } else if (hsType === 3) {
    const combos = [
      { expr: 'C(5, 2)', ans: 10 }, { expr: 'C(6, 2)', ans: 15 },
      { expr: 'C(6, 3)', ans: 20 }, { expr: 'A(4, 2)', ans: 12 },
      { expr: 'A(5, 2)', ans: 20 }, { expr: '4!', ans: 24 }, { expr: '5!', ans: 120 }
    ];
    return combos[rand(0, combos.length - 1)];
  } else {
    const k = rand(2, 5);
    const x = rand(1, 4);
    return { expr: `f(x)=${k}x²，则 f'(${x})`, ans: 2 * k * x };
  }
}

function normalizeMentalGrade(rawGrade) {
  if (typeof rawGrade === 'number') {
    if (rawGrade >= 10) return 10;
    if (rawGrade >= 7) return 7;
    if (rawGrade >= 5) return 5;
    return Math.max(1, Math.min(4, rawGrade));
  }
  const s = String(rawGrade || '3').trim();
  let gNum = parseInt(s.replace(/\D/g, ''), 10);
  if (isNaN(gNum)) {
    if (s.includes('高三')) gNum = 12;
    else if (s.includes('高二')) gNum = 11;
    else if (s.includes('高一')) gNum = 10;
    else if (s.includes('初三') || s.includes('九年级')) gNum = 9;
    else if (s.includes('初二') || s.includes('八年级')) gNum = 8;
    else if (s.includes('初一') || s.includes('七年级')) gNum = 7;
    else if (s.includes('六')) gNum = 6;
    else if (s.includes('五')) gNum = 5;
    else if (s.includes('四')) gNum = 4;
    else if (s.includes('三')) gNum = 3;
    else if (s.includes('二')) gNum = 2;
    else if (s.includes('一')) gNum = 1;
    else gNum = 3;
  }
  if (gNum >= 10) return 10;
  if (gNum >= 7) return 7;
  if (gNum >= 5) return 5;
  return Math.max(1, Math.min(4, gNum));
}

export default function DailyMentalMathModal({
  isOpen,
  onClose,
  currentGrade = 3,
  onAwardExp
}) {
  const [grade, setGrade] = useState(() => normalizeMentalGrade(currentGrade));
  const [totalQuestions, setTotalQuestions] = useState(10);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [questions, setQuestions] = useState([]);
  const [userInputs, setUserInputs] = useState([]);
  const [inputVal, setInputVal] = useState('');
  const [startTime, setStartTime] = useState(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [remainingSeconds, setRemainingSeconds] = useState(60);
  const [isFinished, setIsFinished] = useState(false);
  const [feedbackState, setFeedbackState] = useState(null); // 'correct' | 'wrong' | null
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);

  const timerRef = useRef(null);
  const nextTimerRef = useRef(null);
  useModalBehavior(isOpen, onClose, { label: '60秒趣味口算天天练' });
  const submittingLockRef = useRef(false);
  const awardedRef = useRef(false);
  const userInputsRef = useRef([]);
  const questionsRef = useRef([]);
  userInputsRef.current = userInputs;
  questionsRef.current = questions;

  // 初始化本轮题库（默认待开始态，切换学段不烧秒；点「开始计时」或按下首位答案自动启动真实 60s 倒计时）
  const startNewSession = useCallback((targetGrade = grade, qCount = totalQuestions, autoStartTimer = false) => {
    if (nextTimerRef.current) {
      clearTimeout(nextTimerRef.current);
      nextTimerRef.current = null;
    }
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    const list = [];
    const curRawStr = String(currentGrade || '');
    const effectiveRawGrade = targetGrade === normalizeMentalGrade(currentGrade)
      ? curRawStr
      : `${targetGrade}_up`;
    for (let i = 0; i < qCount; i++) {
      list.push(generateQuestion(targetGrade, effectiveRawGrade));
    }
    submittingLockRef.current = false;
    awardedRef.current = false;
    setQuestions(list);
    setUserInputs([]);
    setCurrentIndex(0);
    setInputVal('');
    setIsFinished(false);
    setFeedbackState(null);
    setStreak(0);
    setMaxStreak(0);
    setElapsedSeconds(0);
    setRemainingSeconds(60);
    setStartTime(autoStartTimer ? Date.now() : null);
  }, [grade, totalQuestions]);

  useEffect(() => {
    if (isOpen) {
      const g = normalizeMentalGrade(currentGrade);
      setGrade(g);
      startNewSession(g, 10, false);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
      if (nextTimerRef.current) clearTimeout(nextTimerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (nextTimerRef.current) clearTimeout(nextTimerRef.current);
    };
  }, [isOpen, currentGrade]);

  // 真实 60 秒倒计时器（归零自动截止结算，并按已答对题数发放经验值）
  useEffect(() => {
    if (isOpen && !isFinished && startTime) {
      timerRef.current = setInterval(() => {
        const elapsed = Math.floor((Date.now() - startTime) / 1000);
        const rem = Math.max(0, 60 - elapsed);
        setElapsedSeconds(Math.min(60, elapsed));
        setRemainingSeconds(rem);
        if (rem <= 0) {
          clearInterval(timerRef.current);
          setIsFinished(true);
          if (!awardedRef.current) {
            awardedRef.current = true;
            const answered = userInputsRef.current || [];
            const totalQ = (questionsRef.current || []).length || 10;
            const correctCount = answered.filter((i) => i.isCorrect).length;
            if (correctCount > 0 && onAwardExp && typeof onAwardExp === 'function') {
              const awardedExp = correctCount * 3 + (correctCount === totalQ ? 15 : 5);
              onAwardExp(awardedExp, `口算限时冲刺 (${correctCount}/${totalQ}正确)`);
            }
          }
        }
      }, 250);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isOpen, isFinished, startTime, onAwardExp]);

  // 物理键盘支持（同时兼容主键盘与小键盘 Numpad，并防连按跳题）
  useEffect(() => {
    if (!isOpen || isFinished) return;

    const handleKeyDown = (e) => {
      if (submittingLockRef.current) return;
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        if (!startTime) setStartTime(Date.now());
        setInputVal((prev) => (prev.length < 6 ? prev + e.key : prev));
      } else if (e.key === '-') {
        e.preventDefault();
        setInputVal((prev) => (prev.startsWith('-') ? prev.slice(1) : '-' + prev));
      } else if (e.key === '.' && !inputVal.includes('.')) {
        e.preventDefault();
        setInputVal((prev) => (prev === '' ? '0.' : prev + '.'));
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        setInputVal((prev) => prev.slice(0, -1));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        handleConfirmAnswer();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isFinished, inputVal, questions, currentIndex]);

  const currentQ = questions[currentIndex];

  const handleKeypadPress = (val) => {
    if (!startTime && val !== 'backspace' && val !== 'clear') {
      setStartTime(Date.now());
    }
    if (val === 'backspace') {
      setInputVal((prev) => prev.slice(0, -1));
    } else if (val === 'clear') {
      setInputVal('');
    } else if (val === '-') {
      setInputVal((prev) => (prev.startsWith('-') ? prev.slice(1) : '-' + prev));
    } else if (val === '.') {
      if (!inputVal.includes('.')) {
        setInputVal((prev) => (prev === '' ? '0.' : prev + '.'));
      }
    } else {
      if (inputVal.length < 6) {
        setInputVal((prev) => prev + val);
      }
    }
  };

  const isInputInvalid = inputVal === '' || inputVal === '-' || inputVal === '.' || inputVal === '-.' || isNaN(Number(inputVal));

  const handleConfirmAnswer = () => {
    if (submittingLockRef.current || isInputInvalid || !currentQ) return;
    submittingLockRef.current = true;

    const parsedUserAns = Number(inputVal);
    const isCorrect = Math.abs(parsedUserAns - currentQ.ans) < 0.001;

    const updatedUserInputs = [
      ...userInputs,
      {
        question: currentQ.expr,
        expected: currentQ.ans,
        given: parsedUserAns,
        isCorrect
      }
    ];
    setUserInputs(updatedUserInputs);

    if (isCorrect) {
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      if (nextStreak > maxStreak) setMaxStreak(nextStreak);
      setFeedbackState('correct');
      triggerHaptic('success');
    } else {
      setStreak(0);
      setFeedbackState('wrong');
      triggerHaptic('light');
    }

    nextTimerRef.current = setTimeout(() => {
      nextTimerRef.current = null;
      submittingLockRef.current = false;
      setFeedbackState(null);
      setInputVal('');

      if (currentIndex + 1 < questions.length) {
        setCurrentIndex((prev) => prev + 1);
      } else {
        // 完成全部题目
        setIsFinished(true);
        triggerHaptic('success');
        if (timerRef.current) clearInterval(timerRef.current);

        // 奖励结算
        if (!awardedRef.current) {
          awardedRef.current = true;
          const correctCount = updatedUserInputs.filter((i) => i.isCorrect).length;
          const awardedExp = correctCount * 3 + (correctCount === questions.length ? 15 : 5);
          if (onAwardExp && typeof onAwardExp === 'function') {
            onAwardExp(awardedExp, `口算速算挑战 (${correctCount}/${questions.length}正确)`);
          }
        }
      }
    }, 400);
  };

  if (!isOpen) return null;

  const correctTotal = userInputs.filter((x) => x.isCorrect).length;
  const accuracyRate = userInputs.length > 0 ? Math.round((correctTotal / userInputs.length) * 100) : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="60秒趣味口算天天练"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1300,
        background: 'rgba(5, 10, 24, 0.85)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '12px'
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="mental-math-modal-card"
        style={{
          width: '100%',
          maxWidth: '480px',
          maxHeight: '92dvh',
          overflowY: 'auto',
          background: 'linear-gradient(145deg, #0f172a, #1e293b)',
          borderRadius: '24px',
          border: '1px solid rgba(56, 189, 248, 0.3)',
          boxShadow: '0 25px 60px -15px rgba(0, 0, 0, 0.7), 0 0 35px rgba(56, 189, 248, 0.2)',
          display: 'flex',
          flexDirection: 'column',
          animation: 'fadeInScale 0.25s ease-out'
        }}
      >
        {/* Header */}
        <div
          className="mental-math-header"
          style={{
            padding: '14px 20px',
            borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: 'rgba(15, 23, 42, 0.6)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '1.4rem' }}>⚡</span>
            <div>
              <div style={{ fontSize: 'clamp(0.9rem, 3.6vw, 1rem)', fontWeight: 700, color: 'var(--text-primary, #f8fafc)', display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                <span style={{ whiteSpace: 'nowrap' }}>{grade >= 10 ? '60秒数理核心速算特训' : (grade >= 7 ? '60秒代数运算速算训练' : '60秒趣味口算天天练')}</span>
                <span
                  style={{
                    fontSize: '0.72rem',
                    background: 'rgba(56, 189, 248, 0.2)',
                    color: '#0284c7',
                    padding: '1px 6px',
                    borderRadius: '6px',
                    border: '1px solid rgba(56, 189, 248, 0.45)',
                    whiteSpace: 'nowrap',
                    flexShrink: 0
                  }}
                >
                  {grade >= 10 ? '高中10-12年级' : (grade >= 7 ? '初中7-9年级' : (grade >= 5 ? '5-6年级' : `${grade}年级`))}
                </span>
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary, #94a3b8)' }}>
                限时速算冲刺 · 培养数感与专注力
              </div>
            </div>
          </div>
          <button
            type="button"
            className="mental-math-close-btn"
            onClick={onClose}
            aria-label="关闭口算练习"
            style={{
              background: 'rgba(148, 163, 184, 0.14)',
              border: '1px solid rgba(148, 163, 184, 0.26)',
              color: 'var(--text-secondary, #94a3b8)',
              fontSize: '1.2rem',
              cursor: 'pointer',
              width: '40px',
              height: '40px',
              borderRadius: '10px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}
          >
            ✕
          </button>
        </div>

        {/* Grade Selector & Stats Bar */}
        <div
          className="mental-math-toolbar"
          style={{
            padding: '10px 16px',
            background: 'rgba(30, 41, 59, 0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '8px',
            borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
            fontSize: '0.8rem'
          }}
        >
          {/* 年级切换下拉 */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ color: 'var(--text-secondary, #94a3b8)', whiteSpace: 'nowrap' }}>学段:</span>
            <select
              className="mental-math-grade-select"
              value={grade}
              onChange={(e) => {
                const g = Number(e.target.value);
                setGrade(g);
                startNewSession(g, totalQuestions, false);
              }}
              style={{
                background: 'var(--bg-tertiary, #0f172a)',
                color: 'var(--accent-color, #38bdf8)',
                border: '1px solid rgba(56, 189, 248, 0.45)',
                borderRadius: '8px',
                padding: '4px 8px',
                fontSize: '0.78rem',
                outline: 'none',
                cursor: 'pointer'
              }}
            >
              <option value={1}>1年级 (20以内加减)</option>
              <option value={2}>2年级 (乘除与百内)</option>
              <option value={3}>3年级 (两位数与多位)</option>
              <option value={4}>4年级 (混合运算与速算)</option>
              <option value={5}>5-6年级 (小数与简算)</option>
              <option value={7}>初中7-9 (有理数与平方)</option>
              <option value={10}>高中10-12 (指对数/向量/组合)</option>
            </select>
          </div>

          {/* 实时状态 */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            {!startTime && !isFinished ? (
              <button
                type="button"
                onClick={() => setStartTime(Date.now())}
                style={{
                  padding: '4px 10px',
                  borderRadius: '8px',
                  border: '1px solid #38bdf8',
                  background: 'rgba(56, 189, 248, 0.2)',
                  color: '#38bdf8',
                  fontWeight: 700,
                  fontSize: '0.76rem',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap'
                }}
              >
                ▶ 开始 60s 计时
              </button>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', gap: '4px', color: remainingSeconds <= 10 ? '#ef4444' : '#f59e0b', whiteSpace: 'nowrap' }}>
                <span>⏱️</span>
                <span style={{ fontWeight: 700, fontFamily: 'monospace' }}>剩余 {remainingSeconds}s</span>
              </div>
            )}
            {streak >= 2 && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '2px',
                  color: '#ef4444',
                  fontWeight: 700,
                  fontSize: '0.76rem',
                  animation: 'pulse 1s infinite',
                  whiteSpace: 'nowrap'
                }}
              >
                🔥 连对 x{streak}
              </div>
            )}
          </div>
        </div>

        {/* Content Body */}
        {!isFinished ? (
          <div style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {/* 进度条 */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.74rem', color: 'var(--text-secondary, #94a3b8)', marginBottom: '4px' }}>
                <span>题号: {currentIndex + 1} / {questions.length}</span>
                <span>正确率: {accuracyRate !== null ? `${accuracyRate}%` : '—'}</span>
              </div>
              <div className="mental-math-progress-track" style={{ height: '6px', width: '100%', background: 'rgba(255, 255, 255, 0.1)', borderRadius: '3px', overflow: 'hidden' }}>
                <div
                  style={{
                    height: '100%',
                    width: `${((currentIndex) / questions.length) * 100}%`,
                    background: 'linear-gradient(90deg, #38bdf8, #10b981)',
                    transition: 'width 0.3s ease'
                  }}
                />
              </div>
            </div>

            {/* 算式卡片展示 */}
            <div
              className="mental-math-stage-box"
              style={{
                background: feedbackState === 'correct'
                  ? 'rgba(16, 185, 129, 0.2)'
                  : feedbackState === 'wrong'
                  ? 'rgba(239, 68, 68, 0.2)'
                  : 'rgba(15, 23, 42, 0.7)',
                border: feedbackState === 'correct'
                  ? '2px solid #10b981'
                  : feedbackState === 'wrong'
                  ? '2px solid #ef4444'
                  : '1px solid rgba(56, 189, 248, 0.25)',
                borderRadius: '16px',
                padding: '24px 16px',
                textAlign: 'center',
                transition: 'all 0.2s ease',
                position: 'relative',
                boxShadow: 'inset 0 2px 8px rgba(0, 0, 0, 0.18)'
              }}
            >
              {feedbackState === 'correct' && (
                <div style={{ position: 'absolute', top: '8px', right: '12px', color: '#10b981', fontWeight: 800, fontSize: '0.9rem' }}>
                  ✓ 答对 +3 EXP
                </div>
              )}
              {feedbackState === 'wrong' && (
                <div style={{ position: 'absolute', top: '8px', right: '12px', color: '#ef4444', fontWeight: 800, fontSize: '0.9rem' }}>
                  ✕ 答案是: {currentQ?.ans}
                </div>
              )}

              <div className="mental-math-expr" style={{ fontSize: '2.2rem', fontWeight: 800, color: 'var(--text-primary, #f8fafc)', letterSpacing: '1px', fontFamily: 'system-ui, -apple-system, sans-serif' }}>
                {currentQ?.expr} = ?
              </div>

              {/* 用户输入预览 */}
              <div
                className="mental-math-input-preview"
                style={{
                  marginTop: '12px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  minWidth: '140px',
                  height: '46px',
                  padding: '0 16px',
                  background: 'rgba(0, 0, 0, 0.4)',
                  borderRadius: '12px',
                  border: '1.5px dashed rgba(56, 189, 248, 0.6)',
                  fontSize: '1.6rem',
                  fontWeight: 700,
                  color: 'var(--accent-color, #38bdf8)',
                  fontFamily: 'monospace'
                }}
              >
                {inputVal !== '' ? inputVal : <span style={{ color: 'var(--text-secondary, #64748b)', fontSize: '1rem' }}>输入你的答案</span>}
              </div>
            </div>

            {/* 移动端专属超大九宫格键盘 */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, 1fr)',
                gap: '8px',
                marginTop: '4px'
              }}
            >
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
                <button
                  key={num}
                  type="button"
                  className="mental-math-keypad-btn"
                  onClick={() => handleKeypadPress(String(num))}
                  style={{
                    height: '52px',
                    borderRadius: '12px',
                    border: '1px solid rgba(255, 255, 255, 0.1)',
                    background: 'rgba(30, 41, 59, 0.7)',
                    color: 'var(--text-primary, #f8fafc)',
                    fontSize: '1.4rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.15)',
                    transition: 'all 0.1s active',
                    userSelect: 'none'
                  }}
                  onMouseDown={(e) => (e.currentTarget.style.transform = 'scale(0.96)')}
                  onMouseUp={(e) => (e.currentTarget.style.transform = 'scale(1)')}
                  onTouchStart={(e) => (e.currentTarget.style.transform = 'scale(0.96)')}
                  onTouchEnd={(e) => (e.currentTarget.style.transform = 'scale(1)')}
                >
                  {num}
                </button>
              ))}

              {/* 负号/小数点/清空（1-4年级全整数用清空，5-6年级小数用小数点，初高中用双向 ± 负数） */}
              <button
                type="button"
                className="mental-math-keypad-fn"
                onClick={() => {
                  if (grade >= 7) handleKeypadPress('-');
                  else if (grade >= 5) handleKeypadPress('.');
                  else setInputVal('');
                }}
                style={{
                  height: '52px',
                  borderRadius: '12px',
                  border: '1px solid rgba(255, 255, 255, 0.08)',
                  background: 'rgba(15, 23, 42, 0.8)',
                  color: 'var(--text-secondary, #94a3b8)',
                  fontSize: '1.1rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  userSelect: 'none'
                }}
              >
                {grade >= 7 ? '± 负数' : (grade >= 5 ? '• 小数点' : '🧹 清空')}
              </button>

              <button
                type="button"
                className="mental-math-keypad-btn"
                onClick={() => handleKeypadPress('0')}
                style={{
                  height: '52px',
                  borderRadius: '12px',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  background: 'rgba(30, 41, 59, 0.7)',
                  color: 'var(--text-primary, #f8fafc)',
                  fontSize: '1.4rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  userSelect: 'none'
                }}
              >
                0
              </button>

              <button
                type="button"
                className="mental-math-keypad-fn mental-math-keypad-del"
                onClick={() => handleKeypadPress('backspace')}
                style={{
                  height: '52px',
                  borderRadius: '12px',
                  border: '1px solid rgba(255, 255, 255, 0.08)',
                  background: 'rgba(15, 23, 42, 0.8)',
                  color: '#ef4444',
                  fontSize: '1.1rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  userSelect: 'none'
                }}
              >
                ⌫ 退格
              </button>
            </div>

            {/* 确认提交按钮 */}
            <button
              type="button"
              onClick={handleConfirmAnswer}
              disabled={isInputInvalid}
              style={{
                width: '100%',
                height: '48px',
                borderRadius: '14px',
                border: 'none',
                background: isInputInvalid
                  ? 'rgba(56, 189, 248, 0.2)'
                  : 'linear-gradient(135deg, #0284c7, #2563eb)',
                color: isInputInvalid ? '#64748b' : '#ffffff',
                fontSize: '1.1rem',
                fontWeight: 700,
                cursor: isInputInvalid ? 'not-allowed' : 'pointer',
                boxShadow: !isInputInvalid ? '0 10px 20px -5px rgba(2, 132, 199, 0.5)' : 'none',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                transition: 'all 0.2s'
              }}
            >
              <span>确认下一题 ➔</span>
            </button>
          </div>
        ) : (
          /* 完成结算面板 */
          <div style={{ padding: '24px 20px', textAlign: 'center', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ fontSize: '3rem', animation: 'bounce 1s ease' }}>
              {correctTotal >= 9 ? '🏆' : correctTotal >= 7 ? '🌟' : '💪'}
            </div>

            <div>
              <div className="mental-math-finish-title" style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--text-primary, #f8fafc)' }}>
                {correctTotal === questions.length
                  ? '满分神算手！全部答对！'
                  : correctTotal >= 8
                  ? '太棒了！计算反应神速！'
                  : '完成练习！熟能生巧，再接再厉！'}
              </div>
              <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary, #94a3b8)', marginTop: '4px' }}>
                总耗时 {elapsedSeconds} 秒 · 平均 {(elapsedSeconds / questions.length).toFixed(1)} 秒/题 · 最高连对 {maxStreak}
              </div>
            </div>

            {/* 成绩卡片 */}
            <div
              className="mental-math-summary-grid"
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, 1fr)',
                gap: '10px',
                background: 'rgba(15, 23, 42, 0.6)',
                padding: '14px',
                borderRadius: '16px',
                border: '1px solid rgba(255, 255, 255, 0.08)'
              }}
            >
              <div>
                <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary, #94a3b8)' }}>正确数</div>
                <div style={{ fontSize: '1.3rem', fontWeight: 800, color: '#10b981' }}>
                  {correctTotal} / {questions.length}
                </div>
              </div>
              <div>
                <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary, #94a3b8)' }}>正确率</div>
                <div style={{ fontSize: '1.3rem', fontWeight: 800, color: '#0284c7' }}>
                  {userInputs.length > 0 ? `${Math.round((correctTotal / userInputs.length) * 100)}%` : '—'}
                </div>
              </div>
              <div>
                <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary, #94a3b8)' }}>获得经验</div>
                <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#d97706', whiteSpace: 'nowrap' }}>
                  +{correctTotal > 0 ? (correctTotal * 3 + (correctTotal === questions.length ? 15 : 5)) : 0}
                  <span style={{ fontSize: '0.76rem', marginLeft: '2px' }}>EXP</span>
                </div>
              </div>
            </div>

            {/* 错题回顾 */}
            {userInputs.filter((i) => !i.isCorrect).length > 0 && (
              <div
                style={{
                  textAlign: 'left',
                  background: 'rgba(239, 68, 68, 0.08)',
                  border: '1px solid rgba(239, 68, 68, 0.25)',
                  borderRadius: '12px',
                  padding: '12px 14px',
                  maxHeight: '130px',
                  overflowY: 'auto'
                }}
              >
                <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#dc2626', marginBottom: '6px' }}>
                  ⚠️ 需留意的错题：
                </div>
                {userInputs
                  .filter((i) => !i.isCorrect)
                  .map((item, idx) => (
                    <div key={idx} style={{ fontSize: '0.82rem', color: 'var(--text-primary, #e2e8f0)', margin: '4px 0' }}>
                      {item.question} = <span style={{ color: '#10b981', fontWeight: 700 }}>{item.expected}</span>
                      <span style={{ color: '#ef4444', marginLeft: '6px', fontSize: '0.74rem' }}>
                        (你写成了: {item.given})
                      </span>
                    </div>
                  ))}
              </div>
            )}

            {/* 操作按钮 */}
            <div style={{ display: 'flex', gap: '10px', marginTop: '6px' }}>
              <button
                type="button"
                onClick={() => startNewSession(grade, totalQuestions)}
                style={{
                  flex: 1,
                  padding: '12px',
                  borderRadius: '12px',
                  border: 'none',
                  background: 'linear-gradient(135deg, #0284c7, #2563eb)',
                  color: '#ffffff',
                  fontWeight: 700,
                  fontSize: '0.95rem',
                  cursor: 'pointer',
                  boxShadow: '0 8px 15px -3px rgba(2, 132, 199, 0.4)'
                }}
              >
                ↻ 再来一轮速算
              </button>
              <button
                type="button"
                className="mental-math-exit-btn"
                onClick={onClose}
                style={{
                  padding: '12px 20px',
                  borderRadius: '12px',
                  border: '1px solid var(--border-color, rgba(255, 255, 255, 0.18))',
                  background: 'var(--bg-tertiary, rgba(255, 255, 255, 0.06))',
                  color: 'var(--text-primary, #cbd5e1)',
                  fontWeight: 600,
                  fontSize: '0.95rem',
                  cursor: 'pointer'
                }}
              >
                完成退出
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
