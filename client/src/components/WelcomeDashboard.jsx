import React, { useState, useEffect, useContext } from 'react';
import { formatGrade, authFetch, getApiUrl, AppContext } from '../store/useStore';
import { isFeatureVisible, parseGradeLevel, getEssayFeatureConfig, getExamFeatureConfig } from '../utils/gradeFeatureGate';

export default function WelcomeDashboard({
  currentProfile,
  selectedGrade,
  selectedSubject,
  onGradeChange,
  onSubjectChange,
  onPersonaChange,
  onCameraClick,
  onReviewMistakes,
  onOpenMap,
  onOpenTest,
  onQuickPrompt,
  onOpenRoadmap,
  onOpenPrint,
  onOpenParentMemo,
  onOpenBatchGrade,
  onOpenGamification,
  onOpenManipulatives,
  onOpenGeometrySandbox,
  onOpenMentalMath,
  onOpenFormulaHandbook,
  onOpenStepScratchpad,
  onOpenPhysicsSimulator,
  onOpenEssay,
  onOpenChemistry,
  onOpenEnglishRolePlay,
  onOpenDailyCard,
  onOpenEyeCare,
  onOpenStats,
  onOpenWeeklyReport,
  onOpenMembership,
  onOpenPrerequisiteTrace,
  quotaRefreshKey = 0
}) {
  const appCtx = useContext(AppContext);
  const sessionReady = appCtx ? Boolean(appCtx.sessionReady) : true;
  const [briefing, setBriefing] = useState(null);
  const [loadingBriefing, setLoadingBriefing] = useState(false);
  const [briefingSettled, setBriefingSettled] = useState(false);
  const [quotaInfo, setQuotaInfo] = useState(null);

  useEffect(() => {
    if (!sessionReady) return;
    let active = true;
    const pid = encodeURIComponent(currentProfile?.id || 'default');
    authFetch(`${getApiUrl()}/api/quota/status?profile_id=${pid}`)
      .then(r => (r.ok ? r.json() : null))
      .then(data => {
        if (active && data?.success) setQuotaInfo(data);
      })
      .catch(() => {});
    return () => { active = false; };
  }, [currentProfile?.id, sessionReady, quotaRefreshKey]);

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return '早上好';
    if (hour < 18) return '下午好';
    return '晚上好';
  };

  const studentName = currentProfile?.name || '同学';
  const gradeLabel = formatGrade(selectedGrade);
  const gradeNum = parseGradeLevel(selectedGrade);
  const isHighGrade = gradeNum >= 10;
  const displaySubject = isHighGrade && ['道德与法治', '道法', '政治'].includes(selectedSubject)
    ? '思想政治'
    : (isHighGrade && selectedSubject === '生物' ? '生物学' : selectedSubject);
  const subjectLabel = displaySubject ? displaySubject : '全科综合伴学';
  const effectivePromptSubject = displaySubject || '数学';
  const editionLabel = currentProfile?.edition || '人教版';

  // Fetch daily proactive briefing（防抖 180ms + AbortController，加载前保留等高骨架防首屏 165px CLS 跳动）
  useEffect(() => {
    if (!sessionReady) return;
    let isMounted = true;
    const controller = new AbortController();
    setBriefing(null);
    setBriefingSettled(false);
    setLoadingBriefing(true);
    const debounceId = setTimeout(async () => {
      if (!isMounted) return;
      try {
        const url = `${getApiUrl()}/api/mentor/daily-briefing?profile_id=${encodeURIComponent(currentProfile?.id || 'default')}&grade=${encodeURIComponent(selectedGrade || '7_up')}&subject=${encodeURIComponent(displaySubject || '数学')}&student_name=${encodeURIComponent(studentName)}`;
        const res = await authFetch(url, { signal: controller.signal });
        if (res.ok && isMounted) {
          const data = await res.json();
          if (isMounted) setBriefing(data);
        }
      } catch (e) {
        if (e?.name !== 'AbortError') console.warn('Failed to load proactive briefing:', e);
      } finally {
        if (isMounted) {
          setLoadingBriefing(false);
          setBriefingSettled(true);
        }
      }
    }, 180);
    return () => {
      isMounted = false;
      clearTimeout(debounceId);
      try { controller.abort(); } catch {}
    };
  }, [currentProfile?.id, selectedGrade, selectedSubject, studentName, sessionReady]);

  // Determine stage category（全量统一使用 parseGradeLevel，杜绝中文年级/空值误入中考）
  const isHighStage = gradeNum >= 10;
  const isLowerPrimaryStage = gradeNum <= 3;
  const isUpperPrimaryStage = gradeNum >= 4 && gradeNum <= 6;
  let stageName = gradeNum === 7 ? '初中筑基阶段' : '初中攻坚阶段';
  let stageIcon = '📐';
  let stageDescription = gradeNum === 7
    ? '数形结合入门 · 规范解题步骤 · 夯实同步基础'
    : '四两拨千斤名师支架 · 题眼穿透 · 中考母题通关';

  if (isHighStage) {
    stageName = gradeNum === 10 ? '高一必修筑基阶段' : '高中冲刺与高考拔高';
    stageIcon = '🎓';
    const g10SubjectDesc = {
      '数学': '集合不等式、函数单调奇偶、指对幂与三角函数同步精讲，筑牢高中数学地基',
      '物理': '匀变速直线运动、受力分析与牛顿运动定律步步拆解，建立高中物理建模思维',
      '化学': '物质的量、离子反应与氧化还原守恒精析，轻松跨越初高中化学衔接门槛',
      '生物学': '分子与细胞代谢、光合呼吸与遗传基础精讲，规范长句生物学表达',
      '语文': '必修古诗文名篇鉴赏 · 现代文思辨阅读 · 高中议论文写作进阶',
      '英语': '高中核心定语从句与语篇精读 · 词汇升级 · 应用文与读后续写入门'
    };
    const highSchoolSubjectDesc = {
      '数学': '高考核心考点精讲 · 步骤采分点剖析 · 导数与圆锥曲线大题突破',
      '物理': '力学电磁复合场深度拆解 · 实验探究模型 · 高考物理压轴题破局',
      '化学': '电化学与反应原理精析 · 工艺流程推断 · 有机合成大题专项突破',
      '生物学': '遗传规律与代谢机理精讲 · 高考长句规范作答 · 实验设计突破',
      '生物': '遗传规律与代谢机理精讲 · 高考长句规范作答 · 实验设计突破',
      '语文': '现代文思辨阅读 · 文言文实词迁移 · 新高考高分思辨作文升格',
      '英语': '高考完形与七选五逻辑 · 读后续写高分句型 · 听说读写全面提分',
      '历史': '中外通史时空线索 · 材料解析采分点 · 开放论述题模板构建',
      '地理': '自然与人文地理原理 · 区域综合分析 · 等值线与图表精准判读',
      '思想政治': '新高考思想政治大题拆解 · 时政热点迁移 · 经济政治与哲学精讲',
      '道德与法治': '新高考思想政治大题拆解 · 时政热点迁移 · 经济政治与哲学精讲'
    };
    stageDescription = (gradeNum === 10 ? g10SubjectDesc[selectedSubject] : highSchoolSubjectDesc[selectedSubject])
      || (gradeNum === 10 ? '紧扣高一必修教材分册进度 · 同步筑基与思维跃迁' : '新高考核心考点精讲 · 步骤采分点剖析 · 全科压轴题突破');
  } else if (isLowerPrimaryStage) {
    stageName = '小学低段启蒙';
    stageIcon = '🎈';
    stageDescription = '情境化趣味探险 · 具象比喻 · 保护学习兴趣';
  } else if (isUpperPrimaryStage) {
    stageName = '小学高段探究';
    stageIcon = '📘';
    stageDescription = '思维习惯养成 · 规律自主总结 · 循序渐进';
  }

  return (
    <div className="welcome-dashboard" style={{ paddingBottom: 'calc(104px + env(safe-area-inset-bottom, 0px))' }}>
      {/* 1. Mentor Greeting & Proactive Briefing Hero Card */}
      <div className="welcome-hero-card">
        <div className="welcome-badge">
          <span className="live-dot"></span>
          <span>{briefing ? briefing.greetingHeadline : '专属名师已在案头备课完毕'}</span>
        </div>
        <h2 className="welcome-title">
          {studentName.endsWith('同学') ? studentName : `${studentName}同学`}，{getGreeting()}！🎓
        </h2>
        <p className="welcome-subtitle">
          当前辅导：<strong className="highlight-tag">{gradeLabel} · {subjectLabel}</strong>（{editionLabel}教材同步）
        </p>

        {/* Proactive Mentor Briefing Memo（首帧保留等高骨架防 165px 布局下跳误触） */}
        {briefing?.suggestedMission ? (() => {
          const isPrimaryLowerMission = isLowerPrimaryStage;
          const rawMissionTitle = String(briefing.suggestedMission.title || '');
          const normalizedMissionTitle = isHighStage
            ? rawMissionTitle.replace(/【(?:道德与法治|道法|政治)】/g, '【思想政治】').replace(/【生物】/g, '【生物学】')
            : rawMissionTitle;
          return (
          <div className="mentor-briefing-banner">
            <div className="mentor-briefing-header">
              <span className="mentor-briefing-title">
                {isPrimaryLowerMission
                  ? `🌟 今日趣味小任务：${normalizedMissionTitle.replace(/^(?:今日趣味小(?:探险|任务)|今日靶向狙击)[：:]\s*/, '')}`
                  : (briefing.suggestedMission.type === 'mistake_sniper'
                    ? `🎯 今日靶向狙击：${normalizedMissionTitle.replace(/^(?:今日靶向狙击|今日专属突破任务)[：:]\s*/, '')}`
                    : `📋 今日专属突破任务：${normalizedMissionTitle.replace(/^(?:今日专属突破任务|突破新高地|同步攻坚突破|高考攻坚突破)[：:]\s*/, '')}`)}
              </span>
              <span className="mentor-briefing-badge">
                {briefing.dueMistakeCount > 0 ? `待复盘 ${briefing.dueMistakeCount} 题` : (isPrimaryLowerMission ? '趣味新闯关' : '新知识攻坚')}
              </span>
            </div>
            <p className="mentor-briefing-reason">
              💡 {isPrimaryLowerMission ? '小老师指引：' : '名师指引：'}{briefing.suggestedMission.reason}
            </p>
            <button
              type="button"
              className="briefing-action-btn"
              onClick={() => onQuickPrompt(briefing.suggestedMission.query)}
              style={{
                background: '#2563eb',
                color: '#fff',
                border: 'none',
                padding: '6px 14px',
                borderRadius: '8px',
                cursor: 'pointer',
                fontWeight: '600',
                fontSize: '0.85rem'
              }}
            >
              🚀 {briefing.suggestedMission.actionLabel} →
            </button>
          </div>
          );
        })() : (!briefingSettled && (loadingBriefing || sessionReady) && (
          <div
            className="mentor-briefing-banner mentor-briefing-skeleton"
            aria-busy="true"
            aria-label="正在加载今日名师专属任务"
            style={{ minHeight: '112px', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '8px' }}
          >
            <div style={{ width: '56%', height: '14px', borderRadius: '6px', background: 'rgba(148, 163, 184, 0.22)' }} />
            <div style={{ width: '88%', height: '12px', borderRadius: '6px', background: 'rgba(148, 163, 184, 0.16)' }} />
            <div style={{ width: '124px', height: '28px', borderRadius: '8px', background: 'rgba(59, 130, 246, 0.22)', marginTop: '2px' }} />
          </div>
        ))}

        <div className="stage-feature-pill" style={{ marginTop: '12px' }}>
          <span>{stageIcon}</span>
          <span>{stageName}：{stageDescription}</span>
        </div>

        {/* Phase 3: 免费试用配额余量温和提醒 + VIP 权益一键转化 + 家长周末清零卷闭环快捷入口 */}
        <div className="quota-status-strip">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            {quotaInfo?.isVip ? (
              <span className="quota-status-text quota-status-vip">
                👑 尊享 VIP 会员（剩余 {quotaInfo.vipDaysRemaining} 天 · 全功能不限次）
              </span>
            ) : quotaInfo?.hasByok ? (
              <span className="quota-status-text quota-status-byok">
                🔑 已配置个人专属 AI 密钥（无每日额度限制）
              </span>
            ) : quotaInfo?.isAdmin ? (
              <span className="quota-status-text quota-status-admin">
                🛡️ 管理员尊享通道（全学段不限次）
              </span>
            ) : quotaInfo ? (
              <span className={`quota-status-text ${(quotaInfo.remaining ?? 30) <= 5 ? 'quota-status-low' : 'quota-status-free'}`}>
                ⚡ 今日免费 AI 伴学余量：<strong>{quotaInfo.remaining ?? 0}</strong> / {quotaInfo.dailyLimit ?? 30} 次
              </span>
            ) : (
              <span className="quota-status-text quota-status-ready">⚡ 1-12 年级全学段实时伴学就绪</span>
            )}
            {onOpenMembership && !quotaInfo?.isVip && !quotaInfo?.isAdmin && (
              <button
                type="button"
                onClick={onOpenMembership}
                className="quota-vip-btn"
              >
                👑 解锁不限次 VIP
              </button>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
            {onOpenPrint && (
              <button
                type="button"
                onClick={onOpenPrint}
                className="quota-print-btn"
              >
                🖨️ 周末错题清零 A4 卷
              </button>
            )}
            {onOpenWeeklyReport && (
              <button
                type="button"
                onClick={onOpenWeeklyReport}
                className="quota-weekly-btn"
              >
                📑 家长 10 秒伴读周报
              </button>
            )}
          </div>
        </div>
      </div>


      {/* 3. Primary Camera Action Card */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '14px', marginBottom: '20px' }}>
        <div className="primary-camera-card" onClick={onCameraClick} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && onCameraClick()} style={{ margin: 0 }}>
          <div className="camera-icon-wrapper">
            <div className="camera-pulse-ring"></div>
            <span className="camera-big-icon">📸</span>
          </div>
          <div className="camera-card-content">
            <div className="camera-card-title">
              <span>单题精讲 / 拍照问难题</span>
              <span className="rec-badge">名师启发</span>
            </div>
            <div className="camera-card-desc">
              卡在某一步推导？拍单题，私教一句话点破题眼套路，给草稿纸第一步动笔支架！
            </div>
          </div>
          <div className="camera-card-arrow">
            <span>拍照讲题</span>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12h14M12 5l7 7-7 7"/>
            </svg>
          </div>
        </div>

        {onOpenBatchGrade && (
          <div className="primary-camera-card" onClick={onOpenBatchGrade} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && onOpenBatchGrade()} style={{ margin: 0, borderColor: 'rgba(56, 189, 248, 0.5)', background: 'linear-gradient(135deg, rgba(2, 132, 199, 0.15), rgba(37, 99, 235, 0.08))' }}>
            <div className="camera-icon-wrapper" style={{ background: 'linear-gradient(135deg, #0284c7, #2563eb)' }}>
              <div className="camera-pulse-ring" style={{ borderColor: '#38bdf8' }}></div>
              <span className="camera-big-icon">📑</span>
            </div>
            <div className="camera-card-content">
              <div className="camera-card-title">
                <span style={{ color: '#38bdf8' }}>整页作业 · 试卷秒批</span>
                <span className="rec-badge rec-badge-blue" style={{ background: '#0284c7', color: '#ffffff' }}>黑科技</span>
              </div>
              <div className="camera-card-desc">
                晚上作业整页拍一张！自动识别卷面所有手写题、判断对错、错题一键归档错题本。
              </div>
            </div>
            <div className="camera-card-arrow" style={{ color: '#38bdf8' }}>
              <span>整页批改</span>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12h14M12 5l7 7-7 7"/>
              </svg>
            </div>
          </div>
        )}
      </div>

      {/* 4. Action Cards Grid */}
      <div className="welcome-action-grid">
        <div className="action-card mist-card" onClick={onReviewMistakes} role="button" tabIndex={0}>
          <div className="action-card-header">
            <span className="action-card-icon">🔔</span>
            <span className="action-card-name">错题靶向突围</span>
          </div>
          <p className="action-card-desc">调出易错知识点，针对性出变式题，当场拿下薄弱点</p>
          <div className="action-card-cta">开始复测 →</div>
        </div>

        <div className="action-card map-card" onClick={onOpenMap} role="button" tabIndex={0}>
          <div className="action-card-header">
            <span className="action-card-icon">🗺️</span>
            <span className="action-card-name">教材章节闯关</span>
          </div>
          <p className="action-card-desc">紧跟校内教材大纲，新知导读与核心概念层层通关</p>
          <div className="action-card-cta">查看地图 →</div>
        </div>

        {/* 动态年级母题卡片 */}
        {(() => {
          let motherPrompt = `老师，请针对当前【${gradeLabel} · ${effectivePromptSubject}】，为我精讲一个本学期高频必考母题模型，一句话点破核心题眼，并出一道同步变式题考考我！`;
          let motherTitle = gradeNum === 7 ? '同步母题精讲' : '经典母题点拨';
          let motherDesc = '精选必考母题模型，掌握解题钥匙，举一反三';
          let motherCta = '攻克母题 →';

          if (isHighStage) {
            motherPrompt = `老师，请针对当前【${gradeLabel} · ${effectivePromptSubject}】，严格围绕本册已学章节为我精析一个高频核心母题，点拨第一步动笔支架与步骤采分点，并出一道同册变式题考考我！`;
            motherTitle = gradeNum === 12 ? '高考母题精析' : '同步母题精析';
            motherDesc = gradeNum === 12 ? '高频必考题型精析，步骤采分点剖析，举一反三' : '紧扣本册必修高频核心母题，掌握步骤采分点';
            motherCta = gradeNum === 12 ? '突破高考母题 →' : '突破核心母题 →';
          } else if (isLowerPrimaryStage) {
            motherPrompt = `老师，请针对当前【${gradeLabel} · ${effectivePromptSubject}】，用生动有趣的比喻和日常生活小例子，为我讲透一个单元必会的基础核心题型，并出一道好玩的小闯关题考考我！`;
            motherTitle = '趣味题型点拨';
            motherDesc = '生动比喻通俗讲透，化身小侦探轻松闯关';
            motherCta = '趣味闯关 →';
          } else if (isUpperPrimaryStage) {
            motherPrompt = `老师，请针对当前【${gradeLabel} · ${effectivePromptSubject}】，为我精讲一个期末高频考查的经典母题模型，引导我总结解题规律与草稿验算方法，并出一道微测题考考我！`;
            motherTitle = '期末母题点拨';
            motherDesc = '精选期末必考母题，梳理规律，举一反三';
            motherCta = '掌握规律 →';
          }

          return (
            <div
              className="action-card exam-card"
              onClick={() => onQuickPrompt(motherPrompt)}
              role="button"
              tabIndex={0}
            >
              <div className="action-card-header">
                <span className="action-card-icon">💡</span>
                <span className="action-card-name">{motherTitle}</span>
              </div>
              <p className="action-card-desc">{motherDesc}</p>
              <div className="action-card-cta">{motherCta}</div>
            </div>
          );
        })()}

        {/* 1. 闯关与模考评测卡片 (分龄自适应: 单元闯关 / 中考真题 / 高考全真) */}
        {onOpenTest && (() => {
          const examCfg = getExamFeatureConfig(selectedGrade);
          return (
            <div className="action-card" onClick={onOpenTest} role="button" tabIndex={0} style={{ borderColor: 'rgba(236, 72, 153, 0.4)', background: 'linear-gradient(135deg, rgba(236, 72, 153, 0.12), rgba(219, 39, 119, 0.05))' }}>
              <div className="action-card-header">
                <span className="action-card-icon">🏛️</span>
                <span className="action-card-name" style={{ color: '#ec4899' }}>{examCfg.title}</span>
              </div>
              <p className="action-card-desc">{examCfg.desc}</p>
              <div className="action-card-cta" style={{ color: '#ec4899' }}>{examCfg.cta}</div>
            </div>
          );
        })()}

        {/* 2. 小学趣味实物教具 (严格仅限小学 1-6 年级数学) */}
        {onOpenManipulatives && isFeatureVisible('manipulatives', selectedGrade, selectedSubject) && (
          <div className="action-card" onClick={onOpenManipulatives} role="button" tabIndex={0} style={{ borderColor: 'rgba(245, 158, 11, 0.4)', background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.12), rgba(234, 88, 12, 0.05))' }}>
            <div className="action-card-header">
              <span className="action-card-icon">🎒</span>
              <span className="action-card-name" style={{ color: '#f59e0b' }}>小学趣味实物教具</span>
            </div>
            <p className="action-card-desc">
              {parseGradeLevel(selectedGrade) >= 5
                ? '十进制积木、苹果糖果均分与等式守恒天平动手启发'
                : (parseGradeLevel(selectedGrade) <= 1
                  ? '十进制积木与凑十破十加减直观动手启发'
                  : '十进制积木与分苹果乘除阵列直观动手启发')}
            </p>
            <div className="action-card-cta" style={{ color: '#f59e0b' }}>动手摆一摆 →</div>
          </div>
        )}

        {/* 3. 60秒口算/速算天天练（按小初高学段自适应名称，杜绝高一出现“小学趣味口算”及超前剧透） */}
        {onOpenMentalMath && isFeatureVisible('mentalMath', selectedGrade, selectedSubject) && (() => {
          const isHighMath = isHighStage;
          const isJuniorMath = gradeNum >= 7 && gradeNum <= 9;
          const cardTitle = isHighMath
            ? '60秒数理核心速算特训'
            : (isJuniorMath ? '60秒代数运算速算训练' : '60秒趣味口算天天练');
          const cardDesc = isHighMath
            ? (gradeNum === 10
              ? '指对数、特殊角三角函数与函数求值限时速算，打牢高一运算准确度'
              : '指对数、三角函数、向量与数列导数限时速算，提升高考运算速度')
            : (isJuniorMath ? '有理数、整式运算、平方与绝对值限时速算，消灭初中粗心算错' : '自适应速算冲刺，移动端九宫格大键盘，连对暴击获EXP');
          const cardCta = isHighMath ? '限时速算 →' : (isJuniorMath ? '运算特训 →' : '口算冲刺 →');
          return (
            <div className="action-card" onClick={onOpenMentalMath} role="button" tabIndex={0} style={{ borderColor: 'rgba(56, 189, 248, 0.4)', background: 'linear-gradient(135deg, rgba(56, 189, 248, 0.12), rgba(16, 185, 129, 0.05))' }}>
              <div className="action-card-header">
                <span className="action-card-icon">⚡</span>
                <span className="action-card-name" style={{ color: '#38bdf8' }}>{cardTitle}</span>
              </div>
              <p className="action-card-desc">{cardDesc}</p>
              <div className="action-card-cta" style={{ color: '#38bdf8' }}>{cardCta}</div>
            </div>
          );
        })()}

        {/* 4. 动点压轴几何沙盒 (初高中 7-12 年级数学) */}
        {onOpenGeometrySandbox && isFeatureVisible('geometrySandbox', selectedGrade, selectedSubject) && (
          <div className="action-card" onClick={onOpenGeometrySandbox} role="button" tabIndex={0} style={{ borderColor: 'rgba(37, 99, 235, 0.4)', background: 'linear-gradient(135deg, rgba(37, 99, 235, 0.12), rgba(29, 78, 216, 0.05))' }}>
            <div className="action-card-header">
              <span className="action-card-icon">📐</span>
              <span className="action-card-name" style={{ color: '#60a5fa' }}>动点压轴几何沙盒</span>
            </div>
            <p className="action-card-desc">
              {isHighStage
                ? (gradeNum === 10
                  ? '高中函数图像与参数动态推演，数形结合吃透单调性与最值难点'
                  : '高中函数图像与动点轨迹动态推演，数形结合直击圆锥曲线与极值难点')
                : (gradeNum === 7
                  ? '坐标平面动点与图形动态推演，直观建立初中数形结合思维'
                  : '中考动点轨迹动态推演，函数系数滑杆直观击穿难点')}
            </p>
            <div className="action-card-cta" style={{ color: '#60a5fa' }}>推演动点 →</div>
          </div>
        )}

        {/* 5. 实时代数演算纸 (初高中 7-12 年级数理 CAS) */}
        {onOpenStepScratchpad && isFeatureVisible('stepScratchpad', selectedGrade, selectedSubject) && (
          <div className="action-card" onClick={onOpenStepScratchpad} role="button" tabIndex={0} style={{ borderColor: 'rgba(16, 185, 129, 0.4)', background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.12), rgba(5, 150, 105, 0.05))' }}>
            <div className="action-card-header">
              <span className="action-card-icon">📐</span>
              <span className="action-card-name" style={{ color: '#10b981' }}>实时代数演算纸</span>
            </div>
            <p className="action-card-desc">写一步验一步，神经符号 CAS 实时防移项变号与漏项失误</p>
            <div className="action-card-cta" style={{ color: '#10b981' }}>演练防错 →</div>
          </div>
        )}

        {/* 6. 物理动态微实验台 (严格仅限初二8年级及以上物理/科学) */}
        {onOpenPhysicsSimulator && isFeatureVisible('physicsSimulator', selectedGrade, selectedSubject) && (
          <div className="action-card" onClick={onOpenPhysicsSimulator} role="button" tabIndex={0} style={{ borderColor: 'rgba(2, 132, 199, 0.4)', background: 'linear-gradient(135deg, rgba(2, 132, 199, 0.12), rgba(3, 105, 161, 0.05))' }}>
            <div className="action-card-header">
              <span className="action-card-icon">🔬</span>
              <span className="action-card-name" style={{ color: '#38bdf8' }}>物理动态微实验台</span>
            </div>
            <p className="action-card-desc">
              {isHighStage
                ? (gradeNum === 10
                  ? '高中匀变速运动、斜面受力与平抛圆周动态探究实验台'
                  : '高中电磁洛伦兹力磁场圆周运动、光学与电路动态探究实验台')
                : (gradeNum === 8
                  ? '初二凸透镜光路折射成像规律实时动态探究实验台'
                  : '凸透镜光路折射成像与滑动变阻器欧姆定律电路动态探究')}
            </p>
            <div className="action-card-cta" style={{ color: '#38bdf8' }}>动手探究 →</div>
          </div>
        )}

        {/* 7. 作文名师精批 / 看图写话 (语文学科特化，分龄自适应文案) */}
        {onOpenEssay && isFeatureVisible('essay', selectedGrade, selectedSubject) && (() => {
          const essayCfg = getEssayFeatureConfig(selectedGrade);
          return (
            <div className="action-card" onClick={onOpenEssay} role="button" tabIndex={0} style={{ borderColor: 'rgba(217, 119, 6, 0.4)', background: 'linear-gradient(135deg, rgba(217, 119, 6, 0.12), rgba(180, 83, 9, 0.05))' }}>
              <div className="action-card-header">
                <span className="action-card-icon">🖋️</span>
                <span className="action-card-name" style={{ color: '#f59e0b' }}>{essayCfg.title}</span>
              </div>
              <p className="action-card-desc">{essayCfg.desc}</p>
              <div className="action-card-cta" style={{ color: '#f59e0b' }}>{essayCfg.cta}</div>
            </div>
          );
        })()}

        {/* 8. 化学虚拟微实验台 (严格仅限初三9年级及以上化学/科学) */}
        {onOpenChemistry && isFeatureVisible('chemistryLab', selectedGrade, selectedSubject) && (
          <div className="action-card" onClick={onOpenChemistry} role="button" tabIndex={0} style={{ borderColor: 'rgba(13, 148, 136, 0.4)', background: 'linear-gradient(135deg, rgba(13, 148, 136, 0.12), rgba(5, 150, 105, 0.05))' }}>
            <div className="action-card-header">
              <span className="action-card-icon">⚗️</span>
              <span className="action-card-name" style={{ color: '#10b981' }}>化学虚拟微实验台</span>
            </div>
            <p className="action-card-desc">
              {isHighStage
                ? (gradeNum === 10
                  ? '高中物质的量配液、离子反应与气体制备实验动态探究'
                  : '高中铜锌双液原电池与盐桥电化学、气体制备及分子重组动态探究')
                : '中考氧气/二氧化碳气体制备大题装置拼装与水电解微观分子重组'}
            </p>
            <div className="action-card-cta" style={{ color: '#10b981' }}>拼装实验 →</div>
          </div>
        )}

        {/* 9. 英语听说情景对练 (严格仅限英语学科) */}
        {onOpenEnglishRolePlay && isFeatureVisible('englishRolePlay', selectedGrade, selectedSubject) && (
          <div className="action-card" onClick={onOpenEnglishRolePlay} role="button" tabIndex={0} style={{ borderColor: 'rgba(37, 99, 235, 0.4)', background: 'linear-gradient(135deg, rgba(37, 99, 235, 0.12), rgba(29, 78, 216, 0.05))' }}>
            <div className="action-card-header">
              <span className="action-card-icon">🗣️</span>
              <span className="action-card-name" style={{ color: '#60a5fa' }}>英语听说情景对练</span>
            </div>
            <p className="action-card-desc">情景角色扮演人机对练，语法时态与地道表达即时纠错</p>
            <div className="action-card-cta" style={{ color: '#60a5fa' }}>情景对练 →</div>
          </div>
        )}

        {onOpenDailyCard && (
          <div className="action-card" onClick={onOpenDailyCard} role="button" tabIndex={0} style={{ borderColor: 'rgba(79, 70, 229, 0.4)', background: 'linear-gradient(135deg, rgba(79, 70, 229, 0.12), rgba(67, 56, 202, 0.05))' }}>
            <div className="action-card-header">
              <span className="action-card-icon">🌟</span>
              <span className="action-card-name" style={{ color: '#818cf8' }}>每日学情战报海报</span>
            </div>
            <p className="action-card-desc">高颜值晚间学情成果卡，专注时长与攻克母题一键分享家庭群</p>
            <div className="action-card-cta" style={{ color: '#818cf8' }}>生成战报 →</div>
          </div>
        )}

        {onOpenEyeCare && (
          <div className="action-card" onClick={onOpenEyeCare} role="button" tabIndex={0} style={{ borderColor: 'rgba(16, 185, 129, 0.4)', background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.12), rgba(5, 150, 105, 0.05))' }}>
            <div className="action-card-header">
              <span className="action-card-icon">🌿</span>
              <span className="action-card-name" style={{ color: '#34d399' }}>20-20-20 视力番茄钟</span>
            </div>
            <p className="action-card-desc">国际眼科视力守护法则：满20分钟引导远眺20秒，无蓝光护眼</p>
            <div className="action-card-cta" style={{ color: '#34d399' }}>开启护眼 →</div>
          </div>
        )}

        {onOpenPrerequisiteTrace && gradeNum >= 3 && (
          <div className="action-card" onClick={onOpenPrerequisiteTrace} role="button" tabIndex={0} style={{ borderColor: 'rgba(139, 92, 246, 0.45)', background: 'linear-gradient(135deg, rgba(139, 92, 246, 0.16), rgba(99, 102, 241, 0.08))' }}>
            <div className="action-card-header">
              <span className="action-card-icon">🌌</span>
              <span className="action-card-name" style={{ color: '#c084fc' }}>跨年级考点星图与断层溯源</span>
            </div>
            <p className="action-card-desc">溯源跨学期认知断层，从高年级考点一键穿透回小学初中先修基石</p>
            <div className="action-card-cta" style={{ color: '#c084fc' }}>溯源考点断层 →</div>
          </div>
        )}

        {/* 10. 数理化必备公式定理速查宝典 (初高中 7-12 年级；初一仅展示数学公式，不提未开课的理化) */}
        {onOpenFormulaHandbook && isFeatureVisible('formulaHandbook', selectedGrade, selectedSubject) && (
          <div className="action-card" onClick={onOpenFormulaHandbook} role="button" tabIndex={0} style={{ borderColor: 'rgba(168, 85, 247, 0.4)', background: 'linear-gradient(135deg, rgba(168, 85, 247, 0.12), rgba(139, 92, 246, 0.05))' }}>
            <div className="action-card-header">
              <span className="action-card-icon">📖</span>
              <span className="action-card-name" style={{ color: '#c084fc' }}>{gradeNum === 7 ? '初中数学公式定理宝典' : '数理化公式定理宝典'}</span>
            </div>
            <p className="action-card-desc">
              {isHighStage
                ? (gradeNum === 10 ? '指对数、三角恒等变换、牛顿定律与物质的量离线秒查' : '导数圆锥曲线、万有引力动量电磁、平衡Kp与电化学离线速查')
                : (gradeNum === 7 ? '有理数运算、整式公式、平行线与方程定理离线秒查，一键复制' : '代数几何、物理力电浮力、化学口诀离线秒查，一键复制提问')}
            </p>
            <div className="action-card-cta" style={{ color: '#c084fc' }}>速查宝典 →</div>
          </div>
        )}

        {/* 11. 长周期战役沙盘 (初中与高中 7-12 年级) */}
        {onOpenRoadmap && isFeatureVisible('campaignRoadmap', selectedGrade, selectedSubject) && (
          <div className="action-card" onClick={onOpenRoadmap} role="button" tabIndex={0} style={{ borderColor: 'rgba(56, 189, 248, 0.4)' }}>
            <div className="action-card-header">
              <span className="action-card-icon">🏛️</span>
              <span className="action-card-name" style={{ color: '#38bdf8' }}>长周期战役沙盘</span>
            </div>
            <p className="action-card-desc">
              {isHighStage
                ? '全局把控新高考/月考提分节奏，锁定阶段里程碑核心分'
                : '全局把控中考/期末提分节奏，锁定阶段里程碑核心分'}
            </p>
            <div className="action-card-cta" style={{ color: '#38bdf8' }}>查看看板 →</div>
          </div>
        )}

        {/* 6. Macro Roadmap & Paper-Screen Loop Super Cards */}
        {onOpenGamification && (() => {
          const isPrimaryLowerBadge = isLowerPrimaryStage;
          return (
          <div className="action-card" onClick={onOpenGamification} role="button" tabIndex={0} style={{ borderColor: 'rgba(234, 179, 8, 0.4)', background: 'linear-gradient(135deg, rgba(234, 179, 8, 0.12), rgba(245, 158, 11, 0.05))' }}>
            <div className="action-card-header">
              <span className="action-card-icon">👑</span>
              <span className="action-card-name" style={{ color: '#facc15' }}>{isPrimaryLowerBadge ? '小星星勋章与荣耀墙' : '学霸段位与勋章墙'}</span>
            </div>
            <p className="action-card-desc">
              {isPrimaryLowerBadge
                ? '连续打卡赢小红花、小老师讲题勋章，每天进步一点点'
                : '正向习惯养成：连胜天数、费曼反讲勋章与学科进阶之路'}
            </p>
            <div className="action-card-cta" style={{ color: '#facc15' }}>{isPrimaryLowerBadge ? '看我的小勋章 →' : '查看段位勋章 →'}</div>
          </div>
          );
        })()}

        {onOpenPrint && (
          <div className="action-card" onClick={onOpenPrint} role="button" tabIndex={0} style={{ borderColor: 'rgba(16, 185, 129, 0.4)' }}>
            <div className="action-card-header">
              <span className="action-card-icon">🖨️</span>
              <span className="action-card-name" style={{ color: '#34d399' }}>A4 纸质试卷打印</span>
            </div>
            <p className="action-card-desc">脱离屏幕保护视力，一键排版高清错题卷，回传秒批</p>
            <div className="action-card-cta" style={{ color: '#34d399' }}>打印试卷 →</div>
          </div>
        )}

        {onOpenParentMemo && (
          <div className="action-card" onClick={onOpenParentMemo} role="button" tabIndex={0} style={{ borderColor: 'rgba(245, 158, 11, 0.4)' }}>
            <div className="action-card-header">
              <span className="action-card-icon">💌</span>
              <span className="action-card-name" style={{ color: '#fbbf24' }}>名师家访便签</span>
            </div>
            <p className="action-card-desc">真动脑时长与考点攻克一目了然，家长放心掌上掌控</p>
            <div className="action-card-cta" style={{ color: '#fbbf24' }}>查看便签 →</div>
          </div>
        )}

        {onOpenStats && (
          <div className="action-card" onClick={onOpenStats} role="button" tabIndex={0} style={{ borderColor: 'rgba(56, 189, 248, 0.4)' }}>
            <div className="action-card-header">
              <span className="action-card-icon">📊</span>
              <span className="action-card-name" style={{ color: '#38bdf8' }}>学情统计看板</span>
            </div>
            <p className="action-card-desc">错题学科分布与近7天成长趋势可视化一眼看清</p>
            <div className="action-card-cta" style={{ color: '#38bdf8' }}>查看统计 →</div>
          </div>
        )}

        {onOpenWeeklyReport && (
          <div className="action-card" onClick={onOpenWeeklyReport} role="button" tabIndex={0} style={{ borderColor: 'rgba(16, 185, 129, 0.4)' }}>
            <div className="action-card-header">
              <span className="action-card-icon">📑</span>
              <span className="action-card-name" style={{ color: '#34d399' }}>AI 专属学习周报</span>
            </div>
            <p className="action-card-desc">一键总结本周薄弱知识点与下周靶向提分计划</p>
            <div className="action-card-cta" style={{ color: '#34d399' }}>生成周报 →</div>
          </div>
        )}

        {onOpenMembership && (
          <div className="action-card" onClick={onOpenMembership} role="button" tabIndex={0} style={{ borderColor: 'rgba(168, 85, 247, 0.4)' }}>
            <div className="action-card-header">
              <span className="action-card-icon">💎</span>
              <span className="action-card-name" style={{ color: '#c084fc' }}>权益与特权激活</span>
            </div>
            <p className="action-card-desc">1-12年级每日免费额度、自带Key配置与特权码核销</p>
            <div className="action-card-cta" style={{ color: '#c084fc' }}>查看权益 →</div>
          </div>
        )}
      </div>

      {/* 5. Mastery & Encouragement Footer */}
      <div className="welcome-footer-banner">
        <div className="footer-tip-item">
          <span>🎯</span>
          <span><strong>苏格拉底分步启发</strong>：不直接甩全解，单步设问闯关，答对一步再解锁下一步。</span>
        </div>
        <div className="footer-tip-item">
          <span>🔄</span>
          <span><strong>费曼角色互换</strong>：攻克难题后，私教主动请你用一句话把解题玄机讲给老师听！</span>
        </div>
      </div>
    </div>
  );
}
