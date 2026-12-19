import React, { useState, useEffect, useCallback } from 'react';
import { getApiUrl, authFetch } from '../store/useStore';
import useModalBehavior from '../hooks/useModalBehavior';

const SUBJECT_LIST = ['全部学科', '数学', '物理', '化学', '生物', '英语', '语文', '历史', '地理', '政治', '科学', '道德与法治'];

const QUICK_TOPIC_PRESETS = [
  { name: '圆锥曲线与方程', grade: '11_up', minGrade: 11, subject: '数学', label: '🚀 圆锥曲线 (高二 数学)' },
  { name: '导数的概念与函数单调性、极值', grade: '11_down', minGrade: 11, subject: '数学', label: '📈 导数极值 (高二 数学)' },
  { name: '洛伦兹力与带电粒子在匀强磁场中的运动', grade: '11_up', minGrade: 11, subject: '物理', label: '🧲 洛伦兹力 (高二 物理)' },
  { name: '函数的概念与单调性', grade: '10_up', minGrade: 10, subject: '数学', label: '📊 函数单调性 (高一 数学)' },
  { name: '二次函数的概念', grade: '9', minGrade: 9, subject: '数学', label: '🎯 二次函数 (G9 数学)' },
  { name: '欧姆定律与动态电路分析', grade: '9', minGrade: 9, subject: '物理', label: '⚡ 欧姆定律 (G9 物理)' },
  { name: '勾股定理及其逆定理', grade: '8', minGrade: 8, subject: '数学', label: '📐 勾股定理 (G8 数学)' },
  { name: '浮力与阿基米德原理', grade: '8', minGrade: 8, subject: '物理', label: '🔬 浮力原理 (G8 物理)' },
  { name: '一元一次方程', grade: '7', minGrade: 7, subject: '数学', label: '⚖️ 一元一次方程 (G7 数学)' },
  { name: '分数的加法和减法', grade: '5', minGrade: 5, subject: '数学', label: '🧮 分数加减 (G5 数学)' },
  { name: '长方形和正方形的面积', grade: '4', minGrade: 3, subject: '数学', label: '📏 面积与周长 (小学 数学)' }
];

export default function PrerequisiteTraceModal({
  isOpen,
  onClose,
  initialTopic,
  initialSubject = '全部学科',
  initialGrade,
  onAskTutor
}) {
  const [keyword, setKeyword] = useState('');
  const [subject, setSubject] = useState(initialSubject || '全部学科');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [targetTopic, setTargetTopic] = useState(null);
  const [chain, setChain] = useState([]);
  const [revealedAnswers, setRevealedAnswers] = useState({});
  useModalBehavior(isOpen, onClose, { label: '知识图谱前置断层溯源' });

  const fetchTrace = useCallback(async (queryKeyword, queryTopicId, filterSubject, filterGrade) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (queryTopicId) params.append('topic_id', queryTopicId);
      if (queryKeyword) params.append('keyword', queryKeyword);
      if (filterSubject && filterSubject !== '全部学科') params.append('subject', filterSubject);
      if (filterGrade) params.append('grade', String(filterGrade));
      params.append('max_depth', '6');

      const url = `${getApiUrl()}/api/knowledge-graph/trace?${params.toString()}`;
      const res = await authFetch(url);
      const data = await res.json().catch(() => ({}));

      if (res.ok && data.success && Array.isArray(data.chain) && data.chain.length > 0) {
        setTargetTopic(data.target_topic || data.chain[0]);
        setChain(data.chain);
        setRevealedAnswers({});
        return;
      }

      // 若按限定学科未命中，自动放宽一次全学科检索（避免英语等暂无独立图谱节点的学科一打开就冷冰冰 404 红框）
      if (filterSubject && filterSubject !== '全部学科' && !queryTopicId) {
        const fallbackParams = new URLSearchParams();
        if (queryKeyword) fallbackParams.append('keyword', queryKeyword);
        fallbackParams.append('max_depth', '6');
        const retryRes = await authFetch(`${getApiUrl()}/api/knowledge-graph/trace?${fallbackParams.toString()}`);
        const retryData = await retryRes.json().catch(() => ({}));
        if (retryRes.ok && retryData.success && Array.isArray(retryData.chain) && retryData.chain.length > 0) {
          setTargetTopic(retryData.target_topic || retryData.chain[0]);
          setChain(retryData.chain);
          setRevealedAnswers({});
          return;
        }
      }

      setError(data.error || `当前「${filterSubject || '该学科'}」暂无此关键词的跨年级知识星图，请尝试切换学科或点击上方精选考点探索。`);
      setChain([]);
      setTargetTopic(null);
    } catch (err) {
      console.warn('[PrerequisiteTraceModal] Trace fetch error:', err);
      // Offline fallback only for default initial view when network is unreachable
      if (!queryKeyword || queryKeyword === '二次函数的概念') {
        const fallbackTarget = {
          id: 'cnm_229',
          name: queryKeyword || '二次函数的概念',
          grade: 9,
          gradeLabel: '初中3年级(9年级)上学期',
          chapter: '九年级上册 第22章 二次函数',
          domain: '函数',
          description: '理解二次函数的概念，形如 y = ax² + bx + c (a≠0)。',
          mastery_criteria: ['能识别二次函数表达式', '知道自变量取值范围', '理解a≠0的本质'],
          diagnostic_question: {
            question: '若函数 y = (m-1)x^2 + 2x 是关于 x 的二次函数，求 m 的取值范围？',
            answer: 'm ≠ 1',
            analysis: '二次项系数必须不等于0，即 m - 1 ≠ 0，解得 m ≠ 1。'
          },
          isTarget: true,
          isRoot: false,
          prerequisites: ['cnm_201']
        };
        const fallbackPrereq = {
          id: 'cnm_201',
          name: '一次函数的概念',
          grade: 8,
          gradeLabel: '初中2年级(8年级)下学期',
          chapter: '八年级下册 第19章 一次函数',
          domain: '函数',
          description: '理解一次函数的概念，形如 y = kx + b (k≠0)。',
          reason: '学习「二次函数」需要先掌握「一次函数」的函数模型与变化规律。',
          mastery_criteria: ['能识别一次函数解析式', '掌握常数k与b的意义'],
          diagnostic_question: {
            question: '在函数 y = 3x - 5 中，自变量 x 的一次项系数是多少？',
            answer: '3',
            analysis: '标准形式 y = kx + b 中，k 是系数，因此系数为 3。'
          },
          isTarget: false,
          isRoot: false,
          prerequisites: ['cnm_p213']
        };
        const fallbackRoot = {
          id: 'cnm_p213',
          name: '正比例与乘法模型',
          grade: 6,
          gradeLabel: '小学6年级下学期',
          chapter: '六年级下册 第4单元 比例',
          domain: '数与代数',
          description: '两种相关联的量，一种量变化，另一种量也随着变化，比值一定。',
          reason: '函数思想萌芽于小学的正反比例与乘法数量关系模型。',
          mastery_criteria: ['能判断两个量是否成正比例', '理解比值恒定的数学本质'],
          diagnostic_question: {
            question: '如果 y/x = 5 (x≠0)，那么 y 和 x 成什么比例？',
            answer: '成正比例',
            analysis: '比值恒定为常数5，符合正比例定义。'
          },
          isTarget: false,
          isRoot: true,
          prerequisites: []
        };

        setTargetTopic(fallbackTarget);
        setChain([fallbackTarget, fallbackPrereq, fallbackRoot]);
      } else {
        setError('网络连接异常或未找到相关考点，请检查网络后重试。');
        setChain([]);
        setTargetTopic(null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  // Initialize ONLY on open or initial props change (按学科与学段匹配默认考点，杜绝物理/语文跨科查数学导数)
  useEffect(() => {
    if (!isOpen) return;

    const rawGradeNum = parseInt(String(initialGrade || '').split('_')[0], 10) || 7;
    const isHigh = rawGradeNum >= 10;
    const subjDefaults = {
      '数学': rawGradeNum >= 11 ? '导数的概念与函数单调性、极值' : (rawGradeNum === 10 ? '函数的概念与单调性' : (rawGradeNum === 9 ? '二次函数的概念' : (rawGradeNum === 8 ? '勾股定理及其逆定理' : (rawGradeNum === 7 ? '一元一次方程' : (rawGradeNum >= 5 ? '分数的加法和减法' : '长方形和正方形的面积'))))),
      '物理': rawGradeNum >= 11 ? '洛伦兹力' : (rawGradeNum >= 9 ? '欧姆定律' : '浮力与阿基米德原理'),
      '化学': isHigh ? '化学平衡' : '化学方程式',
      '语文': isHigh ? '文言文' : '修辞',
      '英语': isHigh ? '定语从句' : (rawGradeNum <= 6 ? '一般现在时' : '时态'),
      '科学': '光的传播与反射',
      '生物': isHigh ? '光合作用' : '细胞',
      '生物学': isHigh ? '光合作用' : '细胞',
      '历史': isHigh ? '中央集权' : '秦朝',
      '地理': isHigh ? '大气环流' : '地球自转',
      '政治': isHigh ? '唯物辩证法' : '宪法',
      '思想政治': isHigh ? '唯物辩证法' : '宪法',
      '道德与法治': '宪法'
    };
    let initKw = subjDefaults[initialSubject] || subjDefaults['数学'];
    let initId = null;

    if (initialTopic) {
      if (typeof initialTopic === 'string') {
        initKw = initialTopic;
      } else if (typeof initialTopic === 'object') {
        initId = initialTopic.id || null;
        initKw = initialTopic.name || initialTopic.knowledge_point || initialTopic.query || initKw;
      }
    }

    const nextSubj = initialSubject || '全部学科';
    setSubject(nextSubj);
    setKeyword(initKw);
    fetchTrace(initKw, initId, nextSubj, initialGrade);
  }, [isOpen, initialTopic, initialSubject, initialGrade, fetchTrace]);

  const handleSearchSubmit = (e) => {
    e?.preventDefault();
    if (keyword.trim()) {
      fetchTrace(keyword.trim(), null, subject, initialGrade || null);
    }
  };

  const toggleAnswer = (nodeId) => {
    setRevealedAnswers(prev => ({
      ...prev,
      [nodeId]: !prev[nodeId]
    }));
  };

  const handleConsultAI = (node) => {
    if (onAskTutor) {
      const currentTargetName = targetTopic?.name || '当前考点';
      const prompt = `老师，我在攻坚【${currentTargetName}】时，发现自己在更早年级的前置概念【${node.name}】(${node.gradeLabel})存在断层漏洞！请用苏格拉底名师启发，针对性帮我打通这个先修基础！`;
      onAskTutor(prompt);
      onClose();
    }
  };

  if (!isOpen) return null;

  const rootNode = chain.length > 1 ? chain[chain.length - 1] : null;

  return (
    <div
      className="prereq-modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="跨年级考点星图与先修断层溯源"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(10, 15, 29, 0.82)',
        backdropFilter: 'blur(10px)',
        zIndex: 1300,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '12px',
        boxSizing: 'border-box'
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="prereq-modal-content trace-modal-card"
        style={{
          width: '100%',
          maxWidth: '920px',
          maxHeight: '92dvh',
          backgroundColor: '#0f172a',
          borderRadius: '20px',
          border: '1px solid rgba(139, 92, 246, 0.35)',
          boxShadow: '0 25px 60px -15px rgba(0, 0, 0, 0.7), 0 0 40px rgba(139, 92, 246, 0.2)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          color: '#f8fafc'
        }}
      >
        {/* Header */}
        <div
          className="trace-modal-header"
          style={{
            padding: '14px 16px',
            borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
            background: 'linear-gradient(135deg, rgba(139, 92, 246, 0.18), rgba(59, 130, 246, 0.1))',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
            flexShrink: 0
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
            <span style={{ fontSize: '1.55rem', flexShrink: 0, filter: 'drop-shadow(0 0 10px rgba(167, 139, 250, 0.5))' }}>🌌</span>
            <div style={{ minWidth: 0 }}>
              <h2 style={{ margin: 0, fontSize: 'clamp(1rem, 3.8vw, 1.22rem)', fontWeight: 'bold', color: '#f8fafc', display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '6px', lineHeight: 1.3 }}>
                <span>跨年级考点星图与先修断层溯源</span>
                <span style={{ fontSize: '0.7rem', background: 'rgba(167, 139, 250, 0.25)', border: '1px solid #8b5cf6', color: '#c084fc', padding: '2px 8px', borderRadius: '12px', fontWeight: 600, whiteSpace: 'nowrap' }}>
                  2,800+ K-12 图谱
                </span>
              </h2>
              <p style={{ margin: '4px 0 0', fontSize: '0.78rem', color: '#94a3b8' }}>
                从高年级考点逆向追溯前置知识链，一语道破底层认知断层
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭考点星图"
            style={{
              background: 'rgba(148, 163, 184, 0.16)',
              border: '1px solid rgba(148, 163, 184, 0.28)',
              borderRadius: '10px',
              width: '40px',
              height: '40px',
              color: '#94a3b8',
              fontSize: '1.15rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              transition: 'all 0.2s'
            }}
          >
            ✕
          </button>
        </div>

        {/* Search & Subject Bar */}
        <div style={{ padding: '12px 16px', borderBottom: '1px solid rgba(255, 255, 255, 0.08)', background: 'rgba(15, 23, 42, 0.6)', flexShrink: 0 }}>
          <form onSubmit={handleSearchSubmit} style={{ display: 'flex', gap: '8px', marginBottom: '10px' }}>
            <div style={{ position: 'relative', flex: 1, minWidth: 0 }}>
              <input
                type="text"
                placeholder="🔍 输入考点名称（如：二次函数、勾股定理、浮力...）"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  borderRadius: '12px',
                  border: '1px solid rgba(139, 92, 246, 0.3)',
                  background: 'rgba(30, 41, 59, 0.8)',
                  color: '#f8fafc',
                  fontSize: '0.9rem',
                  outline: 'none',
                  boxSizing: 'border-box'
                }}
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              style={{
                padding: '9px 14px',
                borderRadius: '12px',
                background: 'linear-gradient(135deg, #8b5cf6, #6366f1)',
                color: 'white',
                border: 'none',
                fontWeight: 'bold',
                cursor: loading ? 'not-allowed' : 'pointer',
                boxShadow: '0 4px 14px rgba(139, 92, 246, 0.4)',
                fontSize: '0.86rem',
                whiteSpace: 'nowrap',
                flexShrink: 0
              }}
            >
              {loading ? '⏳ 溯源中...' : '🚀 溯源'}
            </button>
          </form>

          {/* Subject Filter Selector Pills */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', marginBottom: '8px' }}>
            <span style={{ fontSize: '0.74rem', color: '#94a3b8', whiteSpace: 'nowrap' }}>📚 学科：</span>
            {SUBJECT_LIST.map(subj => {
              const isSelected = subject === subj;
              return (
                <button
                  key={subj}
                  type="button"
                  onClick={() => {
                    setSubject(subj);
                    if (keyword.trim()) {
                      fetchTrace(keyword.trim(), null, subj, initialGrade || null);
                    }
                  }}
                  style={{
                    padding: '4px 10px',
                    borderRadius: '12px',
                    background: isSelected ? 'linear-gradient(135deg, #8b5cf6, #6366f1)' : 'rgba(255, 255, 255, 0.06)',
                    border: isSelected ? '1px solid #a78bfa' : '1px solid rgba(255, 255, 255, 0.12)',
                    color: isSelected ? '#ffffff' : '#cbd5e1',
                    fontSize: '0.75rem',
                    fontWeight: isSelected ? '700' : 'normal',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    transition: 'all 0.2s'
                  }}
                >
                  {subj}
                </button>
              );
            })}
          </div>

          {/* Quick Hot Chips（严格按当前学段过滤，绝不向小学/初一学生展示高二圆锥曲线与导数芯片） */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', overflowX: 'auto', scrollbarWidth: 'none', paddingBottom: '2px' }}>
            <span style={{ fontSize: '0.74rem', color: '#64748b', whiteSpace: 'nowrap' }}>🔥 热门考点：</span>
            {(() => {
              const userGradeNum = parseInt(String(initialGrade || '12').split('_')[0], 10) || 12;
              const filteredPresets = QUICK_TOPIC_PRESETS.filter(p => (p.minGrade || 1) <= userGradeNum);
              return (filteredPresets.length > 0 ? filteredPresets : QUICK_TOPIC_PRESETS.slice(-2));
            })().map(preset => (
              <button
                key={preset.name}
                type="button"
                onClick={() => {
                  setKeyword(preset.name);
                  setSubject(preset.subject);
                  fetchTrace(preset.name, null, preset.subject, preset.grade);
                }}
                style={{
                  padding: '4px 10px',
                  borderRadius: '14px',
                  background: 'rgba(255, 255, 255, 0.06)',
                  border: '1px solid rgba(255, 255, 255, 0.12)',
                  color: '#cbd5e1',
                  fontSize: '0.75rem',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap'
                }}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {/* Modal Body: Knowledge Ladder */}
        <div style={{ flex: 1, overflowY: 'auto', padding: 'clamp(14px, 3.8vw, 24px)' }}>
          {loading && (
            <div style={{ textAlign: 'center', padding: '48px 0', color: '#a78bfa' }}>
              <div style={{ fontSize: '2.5rem', marginBottom: '12px', animation: 'spin 2s linear infinite' }}>🌌</div>
              <div style={{ fontSize: '1rem', fontWeight: 600 }}>正在穿透跨年级知识图谱拓扑依赖...</div>
              <div style={{ fontSize: '0.8rem', color: '#94a3b8', marginTop: '6px' }}>递归排查前置概念断层中</div>
            </div>
          )}

          {error && !loading && (
            <div style={{ padding: '20px', borderRadius: '14px', background: 'rgba(239, 68, 68, 0.12)', border: '1px solid rgba(239, 68, 68, 0.3)', color: '#fca5a5', marginBottom: '20px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 'bold', fontSize: '0.95rem', marginBottom: '6px' }}>
                <span>⚠️</span>
                <span>{error}</span>
              </div>
              <p style={{ margin: '6px 0 12px 0', fontSize: '0.82rem', color: '#e2e8f0', lineHeight: 1.5 }}>
                💡 建议：您可以尝试直接点击上方热门考点（如二次函数、勾股定理、浮力原理、欧姆定律等），或切换学科为「全部学科」重新递归排查。
              </p>
            </div>
          )}

          {!loading && chain.length > 0 && (
            <div>
              {/* Insight Summary Banner */}
              <div
                style={{
                  padding: '16px 20px',
                  borderRadius: '16px',
                  background: 'linear-gradient(135deg, rgba(30, 41, 59, 0.7), rgba(15, 23, 42, 0.8))',
                  border: '1px solid rgba(139, 92, 246, 0.3)',
                  marginBottom: '24px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '12px'
                }}
              >
                <div>
                  <div style={{ fontSize: '0.8rem', color: '#a78bfa', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span>🎯 认知链路透视：</span>
                    <span>共穿透 {chain.length - 1} 级先修概念阶梯</span>
                  </div>
                  <div style={{ fontSize: '1.05rem', fontWeight: 'bold', color: '#f8fafc', marginTop: '4px' }}>
                    从【{targetTopic?.name}】({targetTopic?.gradeLabel})
                    {rootNode && (
                      <span style={{ color: '#34d399' }}>
                        {' ➔ 逆向追溯至源头基石【' + rootNode.name + '】(' + rootNode.gradeLabel + ')'}
                      </span>
                    )}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <span style={{ fontSize: '0.75rem', background: 'rgba(52, 211, 153, 0.15)', border: '1px solid rgba(52, 211, 153, 0.3)', color: '#34d399', padding: '4px 10px', borderRadius: '10px' }}>
                    🌟 源头基石已定位
                  </span>
                </div>
              </div>

              {/* Ladder Stepper Timeline */}
              <div style={{ position: 'relative', paddingLeft: '28px' }}>
                {/* Connecting Line */}
                <div
                  style={{
                    position: 'absolute',
                    top: '20px',
                    bottom: '20px',
                    left: '11px',
                    width: '3px',
                    background: 'linear-gradient(to bottom, #8b5cf6, #3b82f6, #10b981)',
                    borderRadius: '2px',
                    zIndex: 0
                  }}
                />

                {chain.map((node, index) => {
                  const isTarget = node.isTarget;
                  const isRoot = node.isRoot;
                  const isAnswerOpen = revealedAnswers[node.id];
                  const diagnostic = node.diagnostic_question;

                  return (
                    <div
                      key={node.id}
                      style={{
                        position: 'relative',
                        marginBottom: index === chain.length - 1 ? '0' : '28px',
                        zIndex: 1
                      }}
                    >
                      {/* Step Indicator Dot */}
                      <div
                        style={{
                          position: 'absolute',
                          left: '-28px',
                          top: '16px',
                          width: '24px',
                          height: '24px',
                          borderRadius: '50%',
                          background: isTarget ? '#8b5cf6' : (isRoot ? '#10b981' : '#3b82f6'),
                          border: '3px solid #0f172a',
                          boxShadow: isTarget ? '0 0 12px #8b5cf6' : (isRoot ? '0 0 12px #10b981' : '0 0 8px #3b82f6'),
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: 'white',
                          fontSize: '0.7rem',
                          fontWeight: 'bold'
                        }}
                      >
                        {isTarget ? '🎯' : (isRoot ? '🌟' : index)}
                      </div>

                      {/* Step Card */}
                      <div
                        style={{
                          background: isTarget
                            ? 'linear-gradient(135deg, rgba(139, 92, 246, 0.12), rgba(30, 41, 59, 0.8))'
                            : (isRoot
                              ? 'linear-gradient(135deg, rgba(16, 185, 129, 0.12), rgba(30, 41, 59, 0.8))'
                              : 'rgba(30, 41, 59, 0.6)'),
                          border: isTarget
                            ? '1px solid rgba(139, 92, 246, 0.4)'
                            : (isRoot ? '1px solid rgba(16, 185, 129, 0.4)' : '1px solid rgba(255, 255, 255, 0.1)'),
                          borderRadius: '16px',
                          padding: 'clamp(14px, 3.8vw, 20px)',
                          boxShadow: '0 4px 20px rgba(0, 0, 0, 0.2)'
                        }}
                      >
                        {/* Tag Bar */}
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap', marginBottom: '8px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span
                              style={{
                                fontSize: '0.72rem',
                                padding: '2px 8px',
                                borderRadius: '8px',
                                fontWeight: 700,
                                background: isTarget ? '#8b5cf6' : (isRoot ? '#10b981' : '#3b82f6'),
                                color: 'white'
                              }}
                            >
                              {isTarget ? '🎯 当前目标考点' : (isRoot ? '🌟 底层源头基石' : `🪜 先修阶梯 第 ${index} 级`)}
                            </span>
                            <span
                              style={{
                                fontSize: '0.72rem',
                                padding: '2px 8px',
                                borderRadius: '8px',
                                background: 'rgba(255, 255, 255, 0.1)',
                                color: '#cbd5e1'
                              }}
                            >
                              {node.gradeLabel || `${node.grade}年级`}
                            </span>
                            {node.domain && (
                              <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>
                                领域: {node.domain}
                              </span>
                            )}
                          </div>
                          <span style={{ fontSize: '0.72rem', color: '#64748b' }}>
                            考点ID: {node.id}
                          </span>
                        </div>

                        {/* Title & Chapter */}
                        <h3 style={{ margin: '0 0 6px 0', fontSize: '1.15rem', color: isTarget ? '#c084fc' : (isRoot ? '#6ee7b7' : '#93c5fd'), fontWeight: 'bold' }}>
                          {node.name}
                        </h3>
                        {node.chapter && (
                          <div style={{ fontSize: '0.78rem', color: '#94a3b8', marginBottom: '10px' }}>
                            📖 {node.chapter}
                          </div>
                        )}

                        {/* Pedagogical Dependency Reason */}
                        {node.reason && (
                          <div
                            style={{
                              margin: '10px 0',
                              padding: '10px 14px',
                              borderRadius: '10px',
                              background: 'rgba(59, 130, 246, 0.1)',
                              borderLeft: '4px solid #3b82f6',
                              fontSize: '0.84rem',
                              color: '#bfdbfe',
                              lineHeight: 1.5
                            }}
                          >
                            💡 <strong>前置因果逻辑：</strong>{node.reason}
                          </div>
                        )}

                        {/* Description */}
                        <p style={{ margin: '8px 0', fontSize: '0.88rem', color: '#e2e8f0', lineHeight: 1.6 }}>
                          {node.description || node.coreRule}
                        </p>

                        {/* Mastery Criteria */}
                        {node.mastery_criteria && node.mastery_criteria.length > 0 && (
                          <div style={{ margin: '10px 0 14px 0' }}>
                            <div style={{ fontSize: '0.76rem', color: '#94a3b8', fontWeight: 600, marginBottom: '6px' }}>
                              ✅ 课标掌握标准与能力判定：
                            </div>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                              {node.mastery_criteria.map((item, mIdx) => (
                                <div key={mIdx} style={{ fontSize: '0.82rem', color: '#cbd5e1', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                  <span style={{ color: '#10b981' }}>✓</span>
                                  <span>{item}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Interactive Diagnostic Practice Box */}
                        {diagnostic && (
                          <div
                            style={{
                              marginTop: '16px',
                              padding: '14px 16px',
                              borderRadius: '12px',
                              background: 'rgba(0, 0, 0, 0.35)',
                              border: '1px solid rgba(255, 255, 255, 0.1)'
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginBottom: '8px', flexWrap: 'wrap' }}>
                              <span style={{ fontSize: '0.82rem', fontWeight: 'bold', color: '#fbbf24', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                ✍️ 【{node.name}】基石自测探针
                              </span>
                              <div className="trace-diagnostic-actions" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                                <button
                                  type="button"
                                  onClick={() => toggleAnswer(node.id)}
                                  style={{
                                    padding: '5px 10px',
                                    borderRadius: '8px',
                                    background: 'rgba(255, 255, 255, 0.08)',
                                    border: '1px solid rgba(255, 255, 255, 0.15)',
                                    color: '#cbd5e1',
                                    fontSize: '0.74rem',
                                    cursor: 'pointer',
                                    whiteSpace: 'nowrap'
                                  }}
                                >
                                  {isAnswerOpen ? '🙈 隐藏标准答案' : '👀 查看标准答案与解析'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleConsultAI(node)}
                                  style={{
                                    padding: '5px 10px',
                                    borderRadius: '8px',
                                    background: 'linear-gradient(135deg, #10b981, #059669)',
                                    color: 'white',
                                    border: 'none',
                                    fontSize: '0.74rem',
                                    fontWeight: 'bold',
                                    cursor: 'pointer',
                                    lineHeight: 1.35,
                                    textAlign: 'center'
                                  }}
                                >
                                  🤖 呼叫曾练私教针对此基石专项启发
                                </button>
                              </div>
                            </div>

                            <div style={{ fontSize: '0.86rem', color: '#f1f5f9', lineHeight: 1.5, background: 'rgba(255, 255, 255, 0.04)', padding: '10px 12px', borderRadius: '8px' }}>
                              <strong>自测题：</strong>{diagnostic.question}
                            </div>

                            {isAnswerOpen && (
                              <div
                                style={{
                                  marginTop: '10px',
                                  padding: '10px 12px',
                                  borderRadius: '8px',
                                  background: 'rgba(16, 185, 129, 0.12)',
                                  borderLeft: '4px solid #10b981',
                                  fontSize: '0.84rem',
                                  color: '#a7f3d0',
                                  lineHeight: 1.5
                                }}
                              >
                                <div><strong>标准答案：</strong>{diagnostic.answer}</div>
                                {diagnostic.analysis && (
                                  <div style={{ marginTop: '4px', color: '#cbd5e1', fontSize: '0.8rem' }}>
                                    <strong>思路解析：</strong>{diagnostic.analysis}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div
          style={{
            padding: '14px clamp(14px, 3.8vw, 24px)',
            borderTop: '1px solid rgba(255, 255, 255, 0.1)',
            background: 'rgba(15, 23, 42, 0.8)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '10px',
            fontSize: '0.8rem',
            color: '#94a3b8'
          }}
        >
          <div style={{ flex: '1 1 200px', minWidth: 0 }}>
            💡 遇到综合压轴难题卡壳时，80%原因并非当前考点本身，而是早期年级的先修基石断层。
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              padding: '8px 18px',
              borderRadius: '10px',
              background: 'rgba(255, 255, 255, 0.12)',
              border: '1px solid rgba(255, 255, 255, 0.18)',
              color: '#f8fafc',
              cursor: 'pointer',
              fontWeight: 600,
              whiteSpace: 'nowrap',
              flexShrink: 0
            }}
          >
            完成溯源关闭
          </button>
        </div>
      </div>
    </div>
  );
}
