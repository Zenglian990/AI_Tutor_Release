import React, { useState, useMemo, useRef, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import remarkGfm from 'remark-gfm';
import rehypeKatex from 'rehype-katex';
import html2canvas from 'html2canvas';
import { saveOrShareImage } from '../utils/nativeShare';
import { computeSafeHtml2CanvasScale } from '../utils/image';
import { preprocessLatex } from '../utils/math';
import { formatGrade, getApiUrl, authFetch } from '../store/useStore';
import { eraseHandwritingAndRestorePaper } from '../utils/documentEnhancer';
import ParentalGate from './ParentalGate';
import useModalBehavior from '../hooks/useModalBehavior';
import { safeLocalStorageSet } from '../utils/safeStorage';

/**
 * Component-level error boundary for mathematical expression rendering.
 * Falls back to plain text if KaTeX or Markdown parsing encounters an anomaly.
 */
class SafeMathBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(error) {
    console.warn('A4MathContent render error, falling back to raw text:', error);
  }
  render() {
    if (this.state.hasError) {
      return (
        <span style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', color: '#111827' }}>
          {this.props.fallbackText}
        </span>
      );
    }
    return this.props.children;
  }
}

/**
 * Safe LaTeX & Markdown renderer for A4 Paper
 */
function A4MathContent({ content }) {
  if (!content) return null;
  const rawText = String(content);
  return (
    <SafeMathBoundary fallbackText={rawText}>
      <div className="a4-math-content" style={{ lineHeight: '1.7', wordBreak: 'break-word', color: '#111827' }}>
        <ReactMarkdown
          remarkPlugins={[remarkMath, remarkGfm]}
          rehypePlugins={[[rehypeKatex, { throwOnError: false, strict: false }]]}
          components={{
            p: ({ children }) => <span style={{ display: 'inline' }}>{children}</span>
          }}
        >
          {preprocessLatex(rawText)}
        </ReactMarkdown>
      </div>
    </SafeMathBoundary>
  );
}

/**
 * Question Image renderer with optional automatic handwriting & teacher red mark eraser
 */
function QuestionImageWithEraser({ imageUrl, eraseHandwriting }) {
  const [cleanedSrc, setCleanedSrc] = useState(null);
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    if (!imageUrl) {
      setCleanedSrc(null);
      return;
    }
    if (!eraseHandwriting) {
      setCleanedSrc(null);
      return;
    }

    let isCancelled = false;
    setProcessing(true);

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (isCancelled) return;
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || img.width;
        canvas.height = img.naturalHeight || img.height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0);
        eraseHandwritingAndRestorePaper(canvas);
        const dataUrl = canvas.toDataURL('image/png');
        if (!isCancelled) {
          setCleanedSrc(dataUrl);
          setProcessing(false);
        }
      } catch (err) {
        console.warn('[A4PrintModal] Erase handwriting failed:', err);
        if (!isCancelled) {
          setCleanedSrc(null);
          setProcessing(false);
        }
      }
    };
    img.onerror = () => {
      if (!isCancelled) setProcessing(false);
    };
    img.src = imageUrl;

    return () => {
      isCancelled = true;
    };
  }, [imageUrl, eraseHandwriting]);

  if (!imageUrl) return null;

  return (
    <div style={{ margin: '10px 0', textAlign: 'center' }}>
      {processing ? (
        <div style={{ padding: '10px', fontSize: '0.82rem', color: '#64748b', background: '#f8fafc', borderRadius: '6px', border: '1px dashed #cbd5e1' }}>
          ⏳ 正在智能擦除手写字迹与批改红笔，还原空白真卷...
        </div>
      ) : (
        <div style={{ display: 'inline-block', position: 'relative', maxWidth: '100%' }}>
          <img
            src={cleanedSrc || imageUrl}
            alt="题目图示"
            style={{
              maxWidth: '100%',
              maxHeight: '380px',
              objectFit: 'contain',
              borderRadius: '6px',
              border: '1px solid #e2e8f0',
              display: 'block'
            }}
          />
          {cleanedSrc && (
            <span
              className="a4-no-print"
              style={{
                position: 'absolute',
                top: '6px',
                right: '6px',
                background: 'rgba(16, 185, 129, 0.9)',
                color: '#fff',
                fontSize: '0.72rem',
                fontWeight: 600,
                padding: '2px 8px',
                borderRadius: '4px',
                boxShadow: '0 2px 4px rgba(0,0,0,0.15)'
              }}
            >
              🧼 已擦除手写笔迹
            </span>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * A4PrintModal
 * 高清 A4 纸质周清微测试卷与空白重做卷排版预览组件
 * 核心特性：
 * 1. 【空白重测模式】：隐藏答案与解析，留出标准学生手写答题线与作图草稿区，防止眼高手低
 * 2. 【详析对照模式】：名师标准推导、题眼穿透、常见错因避坑指南，供家长教师秒级核对
 * 3. 【错题靶向筛选】：支持全卷打印与仅打印失分错题（薄弱点集中重练）
 * 4. 【标准考卷排版】：密封线、考生信息栏、赋分明细、公式级 LaTeX 排版、防反光纯白打印优化
 */
const EMPTY_QUESTIONS = [];

function A4PrintModalInner({
  isOpen,
  onClose,
  profileId = 'default',
  studentName = '同学',
  grade = '7_up',
  subject = '数学',
  questions = EMPTY_QUESTIONS,
  initialMode = 'blank_student',
  initialFilter = 'all'
}) {
  const [autoLoadedMistakes, setAutoLoadedMistakes] = useState([]);
  useModalBehavior(isOpen, onClose, { label: 'A4 纸质周清试卷打印预览' });
  const [loadingAutoMistakes, setLoadingAutoMistakes] = useState(false);
  const [variantProgressText, setVariantProgressText] = useState('');
  const [printMode, setPrintMode] = useState(initialMode); // 'blank_student' | 'with_answers'
  const [filterType, setFilterType] = useState(initialFilter); // 'all' | 'wrong_only'
  const [eraseHandwriting, setEraseHandwriting] = useState(false); // handwriting eraser
  const [twoColumn, setTwoColumn] = useState(false); // standard single column or dual column exam format
  const [exportingImage, setExportingImage] = useState(false);
  const [exportSuccessMsg, setExportSuccessMsg] = useState('');
  const [copySuccessMsg, setCopySuccessMsg] = useState('');
  const [actionErrorMsg, setActionErrorMsg] = useState('');
  const [previewModalImg, setPreviewModalImg] = useState(null);
  const [showGate, setShowGate] = useState(false);
  const [orgName, setOrgName] = useState('曾练私教中心');
  const [showOrgInput, setShowOrgInput] = useState(false);
  const [mobileToolsExpanded, setMobileToolsExpanded] = useState(() => (typeof window === 'undefined' ? true : window.innerWidth > 640));
  const [showNetworkPrinterModal, setShowNetworkPrinterModal] = useState(false);
  useModalBehavior(showNetworkPrinterModal, () => setShowNetworkPrinterModal(false), { label: '局域网网络打印机配置' });
  useModalBehavior(Boolean(previewModalImg), () => setPreviewModalImg(null), { label: '高清试卷长图预览' });
  const [printerIp, setPrinterIp] = useState(() => {
    try {
      return localStorage.getItem('printer_lan_ip') || '192.168.1.200';
    } catch {
      return '192.168.1.200';
    }
  });
  const [printerPort, setPrinterPort] = useState(() => {
    try {
      return localStorage.getItem('printer_lan_port') || '9100';
    } catch {
      return '9100';
    }
  });
  const [printerSending, setPrinterSending] = useState(false);
  const [printerMsg, setPrinterMsg] = useState('');
  const [fetchedVariants, setFetchedVariants] = useState({});
  const [fetchingVariants, setFetchingVariants] = useState(false);
  const sheetRef = useRef(null);

  const defaultQuestions = [
    {
      id: 1,
      title: '一元一次方程与几何辅助线综合演练',
      body: '如图，在 △ABC 中，∠B = 40°，∠C = 60°，AD 平分 ∠BAC 交 BC 于点 D。过点 D 作 DE ∥ AB 交 AC 于点 E。\n(1) 求 ∠ADE 的度数；\n(2) 证明 △ADE 是等腰三角形。',
      score: 10,
      standardAnswer: '【解】(1) ∵ ∠B = 40°，∠C = 60°，\n∴ 在 △ABC 中，∠BAC = 180° - 40° - 60° = 80°。\n∵ AD 平分 ∠BAC，\n∴ ∠BAD = ∠CAD = 40°。\n∵ DE ∥ AB，\n∴ ∠ADE = ∠BAD = 40°。\n\n(2) 证明：\n由(1)知 ∠ADE = 40°，且 ∠CAD = 40°，\n∴ ∠ADE = ∠DAE，\n∴ AE = DE，即 △ADE 是等腰三角形。',
      keyInsight: '平行线内错角相等 + 角平分线性质，是几何证明等腰三角形最经典的两大联动抓手。',
      status: 'wrong',
      variant: {
        question: '【同构变式母题】在 △ABC 中，∠B = 50°，∠C = 70°，AD 平分 ∠BAC 交 BC 于点 D，过点 D 作 DE ∥ AB 交 AC 于点 E。求 ∠ADE 的度数，并判定 △ADE 的形状。',
        answer: '∠ADE = 30°，△ADE 为等腰三角形'
      }
    },
    {
      id: 2,
      title: '代数式化简求值与因式分解',
      body: '已知 (x + y)^2 = 25，(x - y)^2 = 9，求代数式 x^2 + y^2 以及 xy 的具体数值。（请在草稿纸上规范书写提取与代入步骤）',
      score: 10,
      standardAnswer: '【解】由完全平方公式展开：\n(x + y)^2 = x^2 + 2xy + y^2 = 25 ①\n(x - y)^2 = x^2 - 2xy + y^2 = 9  ②\n① + ② 得：2(x^2 + y^2) = 34 ⇒ x^2 + y^2 = 17。\n① - ② 得：4xy = 16 ⇒ xy = 4。',
      keyInsight: '方程组思想整体相加相减消元，不需要具体求出 x 和 y 的具体值。',
      status: 'correct',
      variant: {
        question: '【同构变式母题】已知 (a + b)^2 = 16，(a - b)^2 = 4，求 a^2 + b^2 以及 ab 的具体数值。',
        answer: 'a^2 + b^2 = 10, ab = 3'
      }
    },
    {
      id: 3,
      title: '压轴动点与面积变式挑战',
      body: '某动点 P 从点 A 出发沿射线 AB 运动，速度为每秒 2 个单位。若 AB = 10，当点 P 运动 t 秒时，△PAC 的面积恰好等于 △ABC 面积的一半，求运动时间 t 的所有可能值。',
      score: 12,
      standardAnswer: '【解】点 P 在射线 AB 上运动，AP = 2t。\n因为 △PAC 与 △ABC 具有相同的底边方向且点 C 到 AB 所在直线的垂线高相同，\n所以 $S_{\\triangle PAC} = \\frac{1}{2} S_{\\triangle ABC}$ 等价于 $AP = \\frac{1}{2} AB$。\n∵ AB = 10，∴ AP = 5。\n即 2t = 5 ⇒ t = 2.5 秒。',
      keyInsight: '同高模型面积比等于底边比；注意射线运动是否存在分类讨论（点P越过B点后的面积关系）。',
      status: 'wrong',
      variant: {
        question: '【同构变式母题】某动点 P 从点 A 出发沿射线 AB 运动，速度为每秒 3 个单位。若 AB = 12，当点 P 运动 t 秒时，△PAC 的面积恰好等于 △ABC 面积的三分之一，求运动时间 t。',
        answer: 't = 4/3 秒'
      }
    }
  ];

  // 当从首页入口直接打开（未显式传入 questions）时，自动拉取当前孩子的真实错题本，彻底消除“有错题却空卷”与默认空数组无限 429 风暴
  const hasExplicitQuestions = Array.isArray(questions) && questions.length > 0;
  useEffect(() => {
    if (!isOpen || hasExplicitQuestions) return;
    let active = true;
    const controller = new AbortController();
    setLoadingAutoMistakes(true);
    authFetch(`/api/mistakes?profile_id=${encodeURIComponent(profileId || 'default')}`, { signal: controller.signal })
      .then(r => (r.ok ? r.json() : { mistakes: [] }))
      .then(data => {
        if (!active) return;
        const list = Array.isArray(data?.mistakes) ? data.mistakes : (Array.isArray(data) ? data : []);
        const getSubjFamily = (s) => {
          const t = String(s || '').trim();
          if (t === '生物' || t === '生物学') return 'bio';
          if (t === '道德与法治' || t === '道法' || t === '思想政治' || t === '政治') return 'politics';
          return t;
        };
        const targetSubjFamily = getSubjFamily(subject);
        const sameSubj = targetSubjFamily ? list.filter(m => !m.subject || getSubjFamily(m.subject) === targetSubjFamily) : list;
        const chosen = (sameSubj.length > 0 ? sameSubj : list).slice(0, 12);
        const mapped = chosen.map((m, idx) => ({
          id: m.id || idx + 1,
          questionNumber: idx + 1,
          title: `错题重练 #${idx + 1}（${m.subject || subject || '学科'}）`,
          body: m.query || '',
          score: 10,
          standardAnswer: m.answer || '',
          keyInsight: m.tags ? `易错标签：${m.tags}` : '',
          mistakeReason: m.reason || '',
          status: 'wrong',
          imageUrl: m.image_url || null
        }));
        setAutoLoadedMistakes(mapped);
      })
      .catch(() => {
        if (active) setAutoLoadedMistakes([]);
      })
      .finally(() => {
        if (active) setLoadingAutoMistakes(false);
      });
    return () => {
      active = false;
      try { controller.abort(); } catch {}
    };
  }, [isOpen, hasExplicitQuestions, profileId, subject]);

  const hasExternalQuestions = Array.isArray(questions) && questions.length > 0;
  const rawList = useMemo(
    () => (hasExternalQuestions ? questions : autoLoadedMistakes),
    [questions, hasExternalQuestions, autoLoadedMistakes]
  );

  // Normalized question objects (memoized to prevent infinite variant-fetch loop)
  const processedQuestions = useMemo(() => rawList.map((q, idx) => ({
    id: q?.id || idx + 1,
    questionNumber: q?.questionNumber || (idx + 1),
    title: q?.title || `第 ${q?.questionNumber || (idx + 1)} 题 (${q?.type || '试题'})`,
    body: q?.body || q?.questionSnippet || q?.originalText || q?.content || q?.text || `题目 #${idx + 1}`,
    score: q?.score || q?.maxScore || 10,
    standardAnswer: q?.standardAnswer || q?.standard_answer || q?.answer || '',
    keyInsight: q?.keyInsight || q?.analysis || q?.explanation || '',
    mistakeReason: q?.mistakeReason || '',
    studentAnswer: q?.studentAnswer || '',
    status: q?.status || 'unknown',
    imageUrl: q?.imageUrl || q?.image_url || null,
    variant: q?.variant || (Array.isArray(q?.variants) && q?.variants[0]) || null,
    variantQuestion: q?.variantQuestion || null
  })), [rawList]);

  const wrongCount = useMemo(
    () => processedQuestions.filter(q => q.status === 'wrong' || q.status === 'partial').length,
    [processedQuestions]
  );

  const displayQuestions = useMemo(() => {
    if (filterType === 'wrong_only' && wrongCount > 0) {
      return processedQuestions.filter(q => q.status === 'wrong' || q.status === 'partial');
    }
    return processedQuestions;
  }, [processedQuestions, filterType, wrongCount]);

  const attemptedVariantIdsRef = useRef(new Set());

  const totalScore = displayQuestions.reduce((acc, q) => acc + (q.score || 10), 0);
  const suggestedTime = Math.max(15, Math.min(60, displayQuestions.length * 8));

  // 公平计费护栏：切到衡水双栏模式不再自动后台连刷 6 次变式接口，改为由用户手动按需触发
  const missingDualVariantQuestions = useMemo(() => (
    displayQuestions.filter(q => !q.variant && !q.variantQuestion && !fetchedVariants[q.id])
  ), [displayQuestions, fetchedVariants]);

  const handleGenerateDualVariants = async () => {
    if (fetchingVariants || missingDualVariantQuestions.length === 0) return;
    setFetchingVariants(true);
    const targets = missingDualVariantQuestions.slice(0, 6);
    const updates = {};
    for (let idx = 0; idx < targets.length; idx++) {
      const q = targets[idx];
      setVariantProgressText(`正在智能生成衡水双栏同构变式题 (${idx + 1}/${targets.length})...`);
      attemptedVariantIdsRef.current.add(q.id);
      try {
        const res = await authFetch('/api/mistakes/generate-variants', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            question: q.body || q.title,
            answer: q.standardAnswer || '',
            grade,
            subject
          })
        });
        if (res.ok) {
          const data = await res.json();
          if (data.success && data.data?.variants?.length > 0) {
            updates[q.id] = data.data.variants[0];
          }
        }
      } catch {
        // Graceful fallback without retry storm
      }
    }
    if (Object.keys(updates).length > 0) {
      setFetchedVariants(prev => ({ ...prev, ...updates }));
    }
    setFetchingVariants(false);
    setVariantProgressText('');
  };

  if (!isOpen) return null;

  const handlePrint = () => {
    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) || window.innerWidth < 768;
    if (isMobile) {
      handleExportImage();
      return;
    }
    try {
      window.print();
    } catch (e) {
      console.warn('window.print failed, falling back to image export:', e);
      handleExportImage();
    }
  };

  const handleSwitchToAnswers = () => {
    let isAntiCheatLocked = false;
    try {
      isAntiCheatLocked = localStorage.getItem('parent_anti_cheat_locked') === 'true';
    } catch {
      isAntiCheatLocked = false;
    }
    if (isAntiCheatLocked && printMode === 'blank_student') {
      setShowGate(true);
    } else {
      setPrintMode('with_answers');
    }
  };

  const handleCopyAllText = () => {
    try {
      let fullText = `【${studentName}专属私教】${gradeDisplay} ${subject}周清微测试卷\n日期：${currentDateStr}\n\n`;
      displayQuestions.forEach((q, idx) => {
        fullText += `第 ${idx + 1} 题（${q.score || 10}分）：\n${q.body || q.title}\n`;
        if (printMode === 'hengshui_dual_column') {
          if (q.mistakeReason) fullText += `【易错陷阱与失分归因】：\n${q.mistakeReason}\n`;
          const variantStem = q.variant?.question || fetchedVariants[q.id]?.question || q.variantQuestion || `【同考点变式题 #${idx + 1}】（请根据核心考点重新推演解答）`;
          fullText += `【同构变式母题】：\n${variantStem}\n`;
        } else if (printMode === 'with_answers' && q.standardAnswer) {
          fullText += `【参考答案】：\n${q.standardAnswer}\n`;
          if (q.keyInsight) fullText += `【名师点睛】：${q.keyInsight}\n`;
        }
        fullText += '\n-------------------------\n\n';
      });
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(fullText);
      } else {
        const ta = document.createElement('textarea');
        ta.value = fullText;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setActionErrorMsg('');
      setCopySuccessMsg('📋 全卷题目已成功复制到剪贴板！可直接粘贴至微信、QQ或备忘录打印。');
      setTimeout(() => setCopySuccessMsg(''), 5000);
    } catch (e) {
      setActionErrorMsg('剪贴板受限，复制失败，请在下方预览区手动选中题目文本复制。');
    }
  };

  const handleExportImage = async () => {
    if (!sheetRef.current || exportingImage) return;
    setExportingImage(true);
    setExportSuccessMsg('');
    setActionErrorMsg('');
    try {
      const safeScale = computeSafeHtml2CanvasScale(sheetRef.current, 2);
      const canvas = await html2canvas(sheetRef.current, {
        scale: safeScale, // 动态限制最大画布总像素，杜绝超长多题 A4 卷在 iOS/Android 上爆上限导白图
        useCORS: true,
        backgroundColor: '#ffffff',
        logging: false
      });
      const dataUrl = canvas.toDataURL('image/png');
      const filename = `${studentName}专属私教_${subject}_${printMode === 'blank_student' ? '空白重练卷' : '答案详析卷'}_${new Date().toLocaleDateString('zh-CN').replace(/[\/\\]/g, '-')}.png`;

      // Native Android file saving / system share sheet (with web fallback)
      await saveOrShareImage({
        dataUrl,
        filename,
        title: `${studentName}专属私教试卷`,
        text: `这是为${studentName}定制的${subject}专属提分试卷，请查收`
      });

      setPreviewModalImg(dataUrl);
      setExportSuccessMsg('🎉 高清试卷长图已生成！可直接保存到手机相册或分享给微信打印。');
      setTimeout(() => setExportSuccessMsg(''), 7000);
    } catch (err) {
      console.error('Export image failed:', err);
      setActionErrorMsg('导出高清长图失败，建议使用“复制纯文本”或桌面端系统打印功能。');
    } finally {
      setExportingImage(false);
    }
  };

  const handleNetworkDirectPrint = async () => {
    if (!printerIp || !printerIp.trim()) {
      setPrinterMsg('❌ 请输入打印机局域网 IP 地址（例如 192.168.1.200）');
      return;
    }
    setPrinterSending(true);
    setPrinterMsg('');
    try {
      safeLocalStorageSet('printer_lan_ip', printerIp.trim());
      safeLocalStorageSet('printer_lan_port', printerPort.trim());
      const res = await authFetch(`${getApiUrl()}/api/printer/print-ipp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          host: printerIp.trim(),
          port: parseInt(printerPort, 10) || 9100,
          title: `${gradeDisplay} ${subject} 巩固周清试卷`,
          studentName,
          grade,
          subject,
          questions: displayQuestions,
          printMode
        })
      });
      const data = await res.json();
      if (data.success) {
        setPrinterMsg(`✅ ${data.message}`);
        setTimeout(() => {
          setShowNetworkPrinterModal(false);
          setPrinterMsg('');
        }, 4000);
      } else {
        setPrinterMsg(`❌ ${data.error || '发送失败'}`);
      }
    } catch (e) {
      setPrinterMsg(`❌ 无法连通打印机: ${e.message}`);
    } finally {
      setPrinterSending(false);
    }
  };

  const gradeDisplay = formatGrade(grade) || grade || '初一上册';
  const currentDateStr = new Date().toLocaleDateString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' });

  return (
    <div className="a4-print-overlay" style={{
      position: 'fixed',
      top: 0,
      left: 0,
      width: '100vw',
      height: '100vh',
      background: 'rgba(15, 23, 42, 0.85)',
      backdropFilter: 'blur(10px)',
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      zIndex: 'var(--z-modal, 2000)'
    }}>
      {/* Dynamic Print Stylesheet for true A4 physical output */}
      <style>{`
        .a4-mobile-singlecol-tip {
          display: none;
        }
        .a4-mobile-tools-toggle {
          display: none;
        }
        @media screen and (max-width: 640px) {
          .a4-print-toolbar {
            padding: 8px 10px !important;
            max-height: none !important;
            overflow: visible !important;
            gap: 6px !important;
          }
          .a4-print-toolbar p {
            display: none !important;
          }
          .a4-mobile-tools-toggle {
            display: inline-flex !important;
          }
          .a4-secondary-tools-drawer.a4-collapsed-mobile {
            display: none !important;
          }
          .a4-preview-scroll-area {
            padding: 10px 8px !important;
            overflow-x: hidden !important;
          }
          .printable-a4-sheet {
            padding: 16px 14px 28px 14px !important;
            min-height: auto !important;
            max-width: 100% !important;
            box-sizing: border-box !important;
          }
          .a4-sealing-line {
            display: none !important;
          }
          .a4-two-column-grid,
          .a4-hengshui-dual-grid {
            display: flex !important;
            flex-direction: column !important;
            grid-template-columns: 1fr !important;
            column-count: 1 !important;
            gap: 14px !important;
          }
          .a4-hengshui-left-col {
            border-right: none !important;
            padding-right: 0 !important;
            border-bottom: 1.5px dashed #94a3b8 !important;
            padding-bottom: 14px !important;
          }
          .a4-hengshui-right-col {
            padding-left: 0 !important;
          }
          .a4-mobile-singlecol-tip {
            display: flex !important;
          }
        }
        @media print {
          @page {
            size: A4 portrait;
            margin: 12mm 15mm 12mm 15mm;
          }
          body > #root > :not(.a4-print-overlay),
          .a4-no-print {
            display: none !important;
          }
          .a4-print-overlay {
            position: static !important;
            width: 100% !important;
            height: auto !important;
            background: #fff !important;
            display: block !important;
            overflow: visible !important;
            padding: 0 !important;
            margin: 0 !important;
            z-index: 999999 !important;
          }
          .a4-print-dialog {
            width: 100% !important;
            max-width: 100% !important;
            height: auto !important;
            box-shadow: none !important;
            border: none !important;
            background: #fff !important;
            display: block !important;
            overflow: visible !important;
          }
          .a4-preview-scroll-area {
            overflow: visible !important;
            padding: 0 !important;
            background: #fff !important;
          }
          .printable-a4-sheet {
            box-shadow: none !important;
            border: none !important;
            width: 100% !important;
            max-width: 100% !important;
            padding: 0 !important;
            margin: 0 !important;
            background: #fff !important;
            color: #000 !important;
            min-height: auto !important;
          }
          .a4-no-print {
            display: none !important;
          }
          .a4-question-card {
            break-inside: avoid !important;
            page-break-inside: avoid !important;
          }
        }
      `}</style>

      <div className="a4-print-dialog" role="dialog" aria-modal="true" aria-label="A4 纸质试卷打印" style={{
        background: '#fff',
        width: '95%',
        maxWidth: '960px',
        height: '94vh',
        borderRadius: '18px',
        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.4)',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden'
      }}>
        {/* Top Control Bar (Hidden during printing) */}
        <div className="a4-no-print a4-print-toolbar" style={{
          padding: '12px 24px',
          background: '#f8fafc',
          borderBottom: '1px solid #e2e8f0',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px',
          flexShrink: 0
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', gap: '8px' }}>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontSize: '1.25rem', flexShrink: 0 }}>📑</span>
                <h3 style={{ margin: 0, color: '#0f172a', fontSize: 'clamp(0.95rem, 3.6vw, 1.12rem)', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  A4 靶向周清试卷排版
                </h3>
              </div>
              <p className="a4-toolbar-subtitle" style={{ margin: '3px 0 0 0', fontSize: '0.82rem', color: '#64748b' }}>
                {loadingAutoMistakes ? '⏳ 正在同步当前孩子错题本...' : (variantProgressText || '保护孩子视力，脱离屏幕书写；做完后用手机拍一张即可一键秒批')}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="关闭A4试卷打印"
              style={{
                background: '#e2e8f0',
                color: '#0f172a',
                border: '1px solid #cbd5e1',
                padding: '6px 12px',
                borderRadius: '8px',
                cursor: 'pointer',
                fontWeight: 700,
                fontSize: '0.88rem',
                whiteSpace: 'nowrap',
                flexShrink: 0
              }}
            >
              ✕ 关闭
            </button>
          </div>

          {/* Mode & Filter Toggles */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', width: '100%' }}>
            {/* Mode Selector（移动端紧凑横向胶囊） */}
            <div style={{ display: 'flex', flexWrap: 'wrap', background: '#e2e8f0', padding: '4px', borderRadius: '8px', gap: '4px', width: '100%', boxSizing: 'border-box' }}>
              <button
                onClick={() => setPrintMode('blank_student')}
                style={{
                  background: printMode === 'blank_student' ? '#2563eb' : 'transparent',
                  color: printMode === 'blank_student' ? '#fff' : '#475569',
                  border: 'none',
                  padding: '5px 8px',
                  borderRadius: '6px',
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  flex: '1 1 auto',
                  textAlign: 'center'
                }}
              >
                📝 空白卷
              </button>
              <button
                onClick={() => setPrintMode('hengshui_dual_column')}
                style={{
                  background: printMode === 'hengshui_dual_column' ? '#7c3aed' : 'transparent',
                  color: printMode === 'hengshui_dual_column' ? '#fff' : '#475569',
                  border: 'none',
                  padding: '5px 8px',
                  borderRadius: '6px',
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  flex: '1 1 auto',
                  textAlign: 'center'
                }}
              >
                🏛️ 衡水双栏错题变式重做卷
              </button>
              <button
                onClick={handleSwitchToAnswers}
                style={{
                  background: printMode === 'with_answers' ? '#059669' : 'transparent',
                  color: printMode === 'with_answers' ? '#fff' : '#475569',
                  border: 'none',
                  padding: '5px 8px',
                  borderRadius: '6px',
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  flex: '1 1 auto',
                  textAlign: 'center'
                }}
              >
                📖 答案详析卷
              </button>
            </div>

            {/* 移动端默认收起的次要排版开关区，确保 360px 首屏直接露出试卷题目 */}
            <div className={`a4-secondary-tools-drawer${mobileToolsExpanded ? '' : ' a4-collapsed-mobile'}`} style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', width: '100%' }}>

            {printMode === 'hengshui_dual_column' && missingDualVariantQuestions.length > 0 && (
              <button
                type="button"
                onClick={handleGenerateDualVariants}
                disabled={fetchingVariants}
                style={{
                  background: fetchingVariants ? '#6d28d9' : 'linear-gradient(135deg, #7c3aed, #4f46e5)',
                  color: '#fff',
                  border: 'none',
                  padding: '6px 12px',
                  borderRadius: '6px',
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  cursor: fetchingVariants ? 'wait' : 'pointer',
                  whiteSpace: 'nowrap'
                }}
              >
                {fetchingVariants ? '⏳ 生成变式中...' : `✨ 生成双栏变式题 (${Math.min(6, missingDualVariantQuestions.length)}题)`}
              </button>
            )}

            {/* Handwriting Eraser Toggle (Cleans handwriting and teacher marks for fresh paper practice) */}
            <button
              onClick={() => setEraseHandwriting(prev => !prev)}
              style={{
                background: eraseHandwriting ? '#4338ca' : '#f1f5f9',
                color: eraseHandwriting ? '#fff' : '#475569',
                border: '1px solid ' + (eraseHandwriting ? '#4338ca' : '#cbd5e1'),
                padding: '6px 12px',
                borderRadius: '6px',
                fontSize: '0.83rem',
                fontWeight: 600,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '4px'
              }}
              title="自动擦除试卷拍照中的手写字迹与红笔批改，还原空白真题以供二刷重做"
            >
              <span>🧼</span>
              <span>{eraseHandwriting ? '手写笔迹擦除: 开' : '手写笔迹擦除: 关'}</span>
            </button>

            {/* Wrong Filter Selector */}
            {wrongCount > 0 && (
              <div style={{ display: 'flex', background: '#e2e8f0', padding: '3px', borderRadius: '8px' }}>
                <button
                  onClick={() => setFilterType('wrong_only')}
                  style={{
                    background: filterType === 'wrong_only' ? '#ef4444' : 'transparent',
                    color: filterType === 'wrong_only' ? '#fff' : '#475569',
                    border: 'none',
                    padding: '6px 10px',
                    borderRadius: '6px',
                    fontSize: '0.82rem',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  仅错题 ({wrongCount})
                </button>
                <button
                  onClick={() => setFilterType('all')}
                  style={{
                    background: filterType === 'all' ? '#475569' : 'transparent',
                    color: filterType === 'all' ? '#fff' : '#475569',
                    border: 'none',
                    padding: '6px 10px',
                    borderRadius: '6px',
                    fontSize: '0.82rem',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  全部 ({processedQuestions.length})
                </button>
              </div>
            )}

            {/* Column Layout Toggle */}
            <button
              onClick={() => setTwoColumn(!twoColumn)}
              title="切换单双栏排版"
              style={{
                background: twoColumn ? '#3b82f6' : '#fff',
                color: twoColumn ? '#fff' : '#475569',
                border: '1px solid #cbd5e1',
                padding: '6px 10px',
                borderRadius: '8px',
                fontSize: '0.82rem',
                cursor: 'pointer',
                fontWeight: 600
              }}
            >
              {twoColumn ? '📰 双栏考卷' : '📋 单栏宽版'}
            </button>

            {/* Organization Branding Button */}
            <div style={{ position: 'relative' }}>
              <button
                onClick={() => setShowOrgInput(!showOrgInput)}
                style={{
                  background: '#fff',
                  color: '#475569',
                  border: '1px solid #cbd5e1',
                  padding: '6px 10px',
                  borderRadius: '8px',
                  fontSize: '0.82rem',
                  cursor: 'pointer',
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px'
                }}
              >
                🏢 机构：{orgName.length > 7 ? orgName.substring(0, 7) + '..' : orgName}
              </button>
              {showOrgInput && (
                <div style={{
                  position: 'absolute',
                  top: '110%',
                  right: 0,
                  background: '#fff',
                  border: '1px solid #cbd5e1',
                  borderRadius: '8px',
                  padding: '12px',
                  boxShadow: '0 8px 24px rgba(0,0,0,0.18)',
                  zIndex: 60,
                  width: '250px'
                }}>
                  <div style={{ fontSize: '0.78rem', color: '#64748b', marginBottom: '6px', fontWeight: 600 }}>自定义机构/托辅班名称：</div>
                  <input
                    type="text"
                    value={orgName}
                    onChange={e => setOrgName(e.target.value)}
                    placeholder="如：卓越晚托托管中心"
                    style={{
                      width: '100%',
                      padding: '6px 8px',
                      borderRadius: '6px',
                      border: '1px solid #cbd5e1',
                      fontSize: '0.85rem',
                      boxSizing: 'border-box',
                      marginBottom: '8px'
                    }}
                  />
                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <button
                      onClick={() => setShowOrgInput(false)}
                      style={{ background: '#2563eb', color: '#fff', border: 'none', padding: '4px 12px', borderRadius: '4px', fontSize: '0.78rem', cursor: 'pointer', fontWeight: 600 }}
                    >
                      确定
                    </button>
                  </div>
                </div>
              )}
            </div>

            </div>

            {/* Primary Export & Print Action Row（移动端单行紧凑核心按钮 + 展开排版设置） */}
            <div className="a4-action-row" style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', width: '100%' }}>
              {/* Mobile Secondary Tools Drawer Toggle */}
              <button
                type="button"
                className="a4-mobile-tools-toggle"
                onClick={() => setMobileToolsExpanded(v => !v)}
                aria-expanded={mobileToolsExpanded}
                style={{
                  background: mobileToolsExpanded ? '#e2e8f0' : '#ffffff',
                  color: '#334155',
                  border: '1px solid #cbd5e1',
                  padding: '6px 10px',
                  borderRadius: '8px',
                  fontWeight: '700',
                  cursor: 'pointer',
                  alignItems: 'center',
                  gap: '4px',
                  fontSize: '0.78rem',
                  whiteSpace: 'nowrap'
                }}
              >
                {mobileToolsExpanded ? '▲ 收起设置' : '⚙️ 排版设置'}
              </button>

              {/* Print Trigger */}
              <button
                onClick={handlePrint}
                style={{
                  background: 'linear-gradient(135deg, #2563eb, #1d4ed8)',
                  color: '#fff',
                  border: 'none',
                  padding: '6px 12px',
                  borderRadius: '8px',
                  fontWeight: '700',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  fontSize: '0.8rem',
                  whiteSpace: 'nowrap',
                  boxShadow: '0 4px 12px rgba(37, 99, 235, 0.35)'
                }}
              >
                🖨️ 打印 / PDF
              </button>

              {/* Export High-Res Image for WeChat Printing */}
              <button
                onClick={handleExportImage}
                disabled={exportingImage}
                title="生成高清 300DPI 试卷长图，直接发微信或微信打印机小程序"
                style={{
                  background: exportingImage ? '#059669' : 'linear-gradient(135deg, #059669, #10b981)',
                  color: '#fff',
                  border: 'none',
                  padding: '6px 12px',
                  borderRadius: '8px',
                  fontWeight: '700',
                  cursor: exportingImage ? 'wait' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  fontSize: '0.8rem',
                  whiteSpace: 'nowrap',
                  boxShadow: '0 4px 12px rgba(16, 185, 129, 0.35)'
                }}
              >
                {exportingImage ? (
                  <>
                    <span className="dot">⏳</span>
                    <span>渲染长图中...</span>
                  </>
                ) : (
                  <>
                    <span>🖼️</span>
                    <span>导出高清长图</span>
                  </>
                )}
              </button>

              {/* Copy All Text for WeChat / Memo */}
              <button
                className={mobileToolsExpanded ? '' : 'a4-secondary-tools-drawer a4-collapsed-mobile'}
                onClick={handleCopyAllText}
                title="复制全卷题目为纯文本，可直接粘贴到微信或备忘录"
                style={{
                  background: '#fff',
                  color: '#0284c7',
                  border: '1px solid #7dd3fc',
                  padding: '6px 10px',
                  borderRadius: '8px',
                  fontWeight: '700',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  fontSize: '0.8rem',
                  whiteSpace: 'nowrap'
                }}
              >
                <span>📋</span>
                <span>复制纯文本</span>
              </button>

              {/* Direct LAN Network Printer (IPP/RAW 9100) */}
              <button
                className={mobileToolsExpanded ? '' : 'a4-secondary-tools-drawer a4-collapsed-mobile'}
                onClick={() => setShowNetworkPrinterModal(true)}
                title="通过局域网直接向爱普生、惠普、得力等网络打印机发送试卷任务"
                style={{
                  background: 'linear-gradient(135deg, #4f46e5, #4338ca)',
                  color: '#fff',
                  border: 'none',
                  padding: '6px 12px',
                  borderRadius: '8px',
                  fontWeight: '700',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  fontSize: '0.8rem',
                  whiteSpace: 'nowrap',
                  boxShadow: '0 4px 12px rgba(79, 70, 229, 0.35)'
                }}
              >
                <span>🖨️</span>
                <span>局域网打印</span>
              </button>
            </div>
          </div>
        </div>

        {/* Error Alert Banner for Image Export / Text Copy */}
        {actionErrorMsg && (
          <div role="alert" className="a4-no-print" style={{
            background: '#fef2f2',
            borderBottom: '1px solid #fecaca',
            color: '#991b1b',
            padding: '10px 24px',
            fontSize: '0.88rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontWeight: 600
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span>⚠️</span>
              <span>{actionErrorMsg}</span>
            </div>
            <button
              type="button"
              onClick={() => setActionErrorMsg('')}
              style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#b91c1c', fontWeight: 'bold' }}
              aria-label="关闭错误提示"
            >
              ✕
            </button>
          </div>
        )}

        {/* Success Alert Banner for Image Export / Text Copy */}
        {(exportSuccessMsg || copySuccessMsg) && (
          <div className="a4-no-print" style={{
            background: '#ecfdf5',
            borderBottom: '1px solid #a7f3d0',
            color: '#065f46',
            padding: '10px 24px',
            fontSize: '0.88rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontWeight: 500
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span>✅</span>
              <span>{exportSuccessMsg || copySuccessMsg}</span>
            </div>
            <button
              onClick={() => { setExportSuccessMsg(''); setCopySuccessMsg(''); }}
              style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#047857', fontWeight: 'bold' }}
            >
              ✕
            </button>
          </div>
        )}

        {/* Printable A4 Paper Preview Container */}
        <div className="a4-preview-scroll-area" style={{
          flex: 1,
          overflowY: 'auto',
          padding: '30px 20px',
          background: '#64748b',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'flex-start'
        }}>
          <div className="printable-a4-sheet" ref={sheetRef} style={{
            background: '#fff',
            width: '100%',
            maxWidth: '820px',
            minHeight: '1120px',
            padding: '45px 50px 36px 60px',
            boxSizing: 'border-box',
            boxShadow: '0 8px 30px rgba(0, 0, 0, 0.25)',
            color: '#000',
            fontFamily: '"Songti SC", "SimSun", "STSong", "FangSong", serif',
            position: 'relative',
            display: 'flex',
            flexDirection: 'column'
          }}>
            {/* Standard Exam Sealing Line on Left Margin */}
            <div className="a4-sealing-line" style={{
              position: 'absolute',
              left: '16px',
              top: '50px',
              bottom: '50px',
              width: '28px',
              borderRight: '1px dashed #94a3b8',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '0.78rem',
              color: '#64748b',
              letterSpacing: '8px',
              writingMode: 'vertical-rl',
              userSelect: 'none'
            }}>
              密 封 线 内 严 禁 答 题
            </div>

            {/* Main Sheet Header */}
            <div style={{ textAlign: 'center', borderBottom: '2.5px solid #000', paddingBottom: '14px', marginBottom: '16px' }}>
              <div style={{ fontSize: '0.88rem', color: '#4b5563', letterSpacing: '2px', marginBottom: '4px' }}>
                {orgName || '全国中小学名师诊断 · 纸屏融合实战微测系统'}
              </div>
              <h2 style={{ fontSize: 'clamp(1.06rem, 4.2vw, 1.55rem)', fontWeight: 800, margin: '0 0 6px 0', letterSpacing: '1px', lineHeight: 1.35, textWrap: 'balance', color: '#000' }}>
                【{studentName || '学员'}专属私教】{subject}靶向突破周清微测试卷
              </h2>
              <div style={{ fontSize: 'clamp(0.78rem, 3.1vw, 0.92rem)', color: '#374151', fontWeight: 600, marginBottom: '10px', lineHeight: 1.45, textWrap: 'balance' }}>
                （{printMode === 'blank_student' 
                    ? '📝 学生独立闭卷实操版 · 答题留白' 
                    : printMode === 'hengshui_dual_column'
                      ? '🏛️ 衡水校本双栏错题变式重做卷 · 左栏原题与避坑警示 · 右栏变式母题与草稿方格'
                      : '📖 名师详析与考点穿透版 · 家长核对'}）
              </div>

              {/* Student Metadata Table */}
              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: '0.92rem',
                color: '#1f2937',
                borderTop: '1px solid #e5e7eb',
                paddingTop: '8px',
                flexWrap: 'wrap',
                gap: '8px'
              }}>
                <span><strong>学科：</strong>{subject}</span>
                <span><strong>年级：</strong>{gradeDisplay}</span>
                <span><strong>考生姓名：</strong>{studentName}</span>
                <span><strong>试卷总分：</strong>{totalScore} 分</span>
                <span><strong>建议用时：</strong>{suggestedTime} 分钟</span>
                <span><strong>测试日期：</strong>{currentDateStr}</span>
              </div>
            </div>

            {/* Scoreboard Block (Traditional Chinese Exam Format, 360px 横向安全适配防裁剪) */}
            {displayQuestions.length > 0 && (
              <div style={{ width: '100%', maxWidth: '100%', overflowX: 'auto', marginBottom: '20px', boxSizing: 'border-box' }}>
                <div style={{
                  display: 'flex',
                  border: '1px solid #374151',
                  fontSize: '0.78rem',
                  minWidth: 0,
                  width: '100%',
                  boxSizing: 'border-box'
                }}>
                  <div style={{ width: '48px', flexShrink: 0, borderRight: '1px solid #374151', textAlign: 'center' }}>
                    <div style={{ borderBottom: '1px solid #374151', padding: '4px 2px', background: '#f3f4f6', fontWeight: 600, whiteSpace: 'nowrap' }}>题号</div>
                    <div style={{ padding: '6px 2px', fontWeight: 600, whiteSpace: 'nowrap' }}>得分</div>
                  </div>
                  <div style={{ flex: 1, minWidth: 0, display: 'flex' }}>
                    {displayQuestions.map((_, i) => (
                      <div key={`score-cell-${i}`} style={{ flex: 1, minWidth: '22px', borderRight: i < displayQuestions.length - 1 ? '1px solid #374151' : 'none', textAlign: 'center' }}>
                        <div style={{ borderBottom: '1px solid #374151', padding: '4px 2px', background: '#f9fafb' }}>{i + 1}</div>
                        <div style={{ padding: '6px 2px', color: '#9ca3af' }}>&nbsp;</div>
                      </div>
                    ))}
                  </div>
                  <div style={{ width: '64px', flexShrink: 0, borderLeft: '1px solid #374151', textAlign: 'center' }}>
                    <div style={{ borderBottom: '1px solid #374151', padding: '4px 2px', background: '#f3f4f6', fontWeight: 600, whiteSpace: 'nowrap' }}>总评</div>
                    <div style={{ padding: '6px 2px', color: '#9ca3af' }}>&nbsp;</div>
                  </div>
                </div>
              </div>
            )}

            {/* Empty State when current profile has no mistakes */}
            {displayQuestions.length === 0 && (
              <div style={{
                margin: '20px auto 24px',
                padding: '24px 18px',
                border: '2px dashed #cbd5e1',
                borderRadius: '14px',
                background: '#f8fafc',
                textAlign: 'center',
                color: '#334155',
                width: '100%',
                boxSizing: 'border-box'
              }}>
                <div style={{ fontSize: '2.4rem', marginBottom: '10px' }}>📭</div>
                <h3 style={{ margin: '0 0 8px 0', fontSize: '1.15rem', color: '#0f172a', fontWeight: 700 }}>
                  当前学生档案（{gradeDisplay} · {subject}）暂无待打印错题
                </h3>
                <p style={{ margin: '0 auto', maxWidth: '460px', fontSize: '0.92rem', lineHeight: 1.7, color: '#475569' }}>
                  系统已严格隔离不同学段与孩子的数据，不会混入其他年级的示例题。请先在对话答疑、拍照批改或「智能模拟考场」中收藏错题，再一键导出 A4 靶向突破卷。
                </p>
              </div>
            )}

            {/* Exam Guidelines Notice */}
            <div style={{
              fontSize: '0.82rem',
              color: '#4b5563',
              marginBottom: '22px',
              lineHeight: '1.6',
              background: '#f9fafb',
              padding: '8px 12px',
              borderRadius: '4px',
              border: '1px solid #e5e7eb'
            }}>
              <strong>考生答卷须知：</strong>
              1. 答卷前请务必使用 0.5mm 黑色签字笔规范书写姓名；
              2. 证明题与计算题须在指定答题留白区域内完整写出推导与依据步骤；
              3. 本试卷为真实考试排版，作答完毕后使用本系统【📸 拍照批改】对准纸面，AI 私教将进行智能秒级判卷与错因分析。
            </div>

            {/* 手机端双栏降级单列友好提示（仅 <=640px 屏幕预览展示，打印与桌面端自动隐藏） */}
            {(printMode === 'hengshui_dual_column' || twoColumn) && (
              <div className="a4-no-print a4-mobile-singlecol-tip" style={{
                alignItems: 'center',
                gap: '6px',
                background: '#eff6ff',
                border: '1px solid #bfdbfe',
                borderRadius: '8px',
                padding: '8px 10px',
                marginBottom: '14px',
                fontSize: '0.78rem',
                color: '#1e40af',
                lineHeight: 1.45
              }}>
                <span>📱 手机端已优化为单列易读视图，打印 / 导出 PDF 时自动恢复标准 A4 左右双栏</span>
              </div>
            )}

            {/* Questions Body */}
            <div className={twoColumn ? 'a4-questions-body a4-two-column-grid' : 'a4-questions-body'} style={{
              display: twoColumn ? 'grid' : 'flex',
              gridTemplateColumns: twoColumn ? '1fr 1fr' : 'none',
              flexDirection: twoColumn ? 'row' : 'column',
              gap: twoColumn ? '24px' : '26px'
            }}>
              {displayQuestions.map((q, idx) => (
                <div key={q.id} className="a4-question-card" style={{
                  paddingBottom: '16px',
                  borderBottom: idx < displayQuestions.length - 1 ? '1.5px dashed #d1d5db' : 'none'
                }}>
                  {printMode === 'hengshui_dual_column' ? (
                    <div className="a4-hengshui-dual-grid" style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      gap: '24px',
                      background: '#ffffff',
                      border: '1.5px solid #cbd5e1',
                      borderRadius: '10px',
                      padding: '16px',
                      position: 'relative'
                    }}>
                      {/* Left Column: Original Mistake with Trap Warning */}
                      <div className="a4-hengshui-left-col" style={{
                        borderRight: '1.5px dashed #94a3b8',
                        paddingRight: '18px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '10px'
                      }}>
                        <div style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          borderBottom: '1.5px solid #fee2e2',
                          paddingBottom: '6px'
                        }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 800, color: '#dc2626', fontSize: '0.95rem' }}>
                            <span>📌</span>
                            <span>第 {idx + 1} 题【原题错因诊断与避坑指南】</span>
                          </div>
                          <span style={{ fontSize: '0.82rem', color: '#64748b' }}>({q.score}分)</span>
                        </div>

                        <div style={{ fontSize: '0.96rem', lineHeight: '1.7', color: '#111827' }}>
                          <A4MathContent content={q.body} />
                          {q.imageUrl && (
                            <QuestionImageWithEraser imageUrl={q.imageUrl} eraseHandwriting={eraseHandwriting} />
                          )}
                        </div>

                        {/* Trap warning */}
                        <div style={{
                          background: '#fff1f2',
                          border: '1px solid #fecdd3',
                          borderRadius: '6px',
                          padding: '10px 12px'
                        }}>
                          <div style={{ fontSize: '0.84rem', fontWeight: 700, color: '#e11d48', marginBottom: '3px' }}>
                            ⚠️ 易错陷阱与失分归因：
                          </div>
                          <div style={{ fontSize: '0.86rem', color: '#9f1239', lineHeight: '1.5' }}>
                            <A4MathContent content={q.mistakeReason || q.keyInsight || '容易忽视题目隐藏约束或计算符号导致失误，重做时务必规范草稿步骤。'} />
                          </div>
                        </div>

                        {q.keyInsight && (
                          <div style={{
                            background: '#eff6ff',
                            border: '1px solid #bfdbfe',
                            borderRadius: '6px',
                            padding: '8px 12px'
                          }}>
                            <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#1d4ed8', marginBottom: '2px' }}>
                              💡 核心题眼破题心法：
                            </div>
                            <div style={{ fontSize: '0.84rem', color: '#1e40af' }}>
                              <A4MathContent content={q.keyInsight} />
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Right Column: Matched Variant Question with Blank Scratchpad / Grid */}
                      <div className="a4-hengshui-right-col" style={{
                        paddingLeft: '4px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '10px'
                      }}>
                        <div style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          borderBottom: '1.5px solid #ede9fe',
                          paddingBottom: '6px'
                        }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 800, color: '#7c3aed', fontSize: '0.95rem' }}>
                            <span>🔄</span>
                            <span>第 {idx + 1} 题【同构变式母题闭环训练】</span>
                          </div>
                          <span style={{ fontSize: '0.78rem', background: '#f5f3ff', color: '#7c3aed', padding: '1px 6px', borderRadius: '4px', fontWeight: 600 }}>
                            变式复测
                          </span>
                        </div>

                        <div style={{ fontSize: '0.96rem', lineHeight: '1.7', color: '#111827' }}>
                          <A4MathContent content={
                            q.variant?.question ||
                            fetchedVariants[q.id]?.question ||
                            q.variantQuestion ||
                            (fetchingVariants
                              ? '⏳ 正在从 39,114 权威母题库智能匹配该考点真题变式...'
                              : `【同考点变式题 #${idx + 1}】已知与原题相同的核心考点，请根据题干给出的约束关系在下方草稿区重新推演，求出变式结果。`)
                          } />
                        </div>

                        {/* Blank Scratchpad / Math Grid */}
                        <div style={{
                          flex: 1,
                          minHeight: '220px',
                          border: '1px solid #94a3b8',
                          borderRadius: '6px',
                          background: 'linear-gradient(#f1f5f9 1px, transparent 1px), linear-gradient(90deg, #f1f5f9 1px, transparent 1px)',
                          backgroundSize: '18px 18px',
                          backgroundColor: '#ffffff',
                          position: 'relative',
                          padding: '10px'
                        }}>
                          <span style={{
                            position: 'absolute',
                            right: '10px',
                            bottom: '8px',
                            fontSize: '0.78rem',
                            color: '#94a3b8',
                            userSelect: 'none'
                          }}>
                            【衡水体规范演算步骤与草稿方格】
                          </span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <>
                      {/* Question Stem Header */}
                      <div style={{
                        fontSize: '1.02rem',
                        fontWeight: 700,
                        color: '#000',
                        marginBottom: '8px',
                        display: 'flex',
                        alignItems: 'baseline',
                        gap: '6px'
                      }}>
                        <span>{idx + 1}.</span>
                        <span>({q.score}分)</span>
                        <span>{q.title}</span>
                        {q.status === 'wrong' && (
                          <span className="a4-no-print" style={{
                            fontSize: '0.75rem',
                            background: '#fee2e2',
                            color: '#dc2626',
                            padding: '1px 6px',
                            borderRadius: '4px',
                            fontWeight: 600
                          }}>
                            本次待订正
                          </span>
                        )}
                      </div>

                      {/* Question Body Text with LaTeX Formula & Image */}
                      <div style={{ fontSize: '0.98rem', lineHeight: '1.7', marginBottom: '14px', color: '#111827' }}>
                        <A4MathContent content={q.body} />
                        {q.imageUrl && (
                          <QuestionImageWithEraser imageUrl={q.imageUrl} eraseHandwriting={eraseHandwriting} />
                        )}
                      </div>

                      {/* Blank Student Writing Space (Student Mode) */}
                      {printMode === 'blank_student' ? (
                        <div style={{
                          minHeight: twoColumn ? '140px' : '170px',
                          border: '1px dashed #9ca3af',
                          borderRadius: '6px',
                          padding: '12px',
                          position: 'relative',
                          background: 'repeating-linear-gradient(transparent, transparent 27px, #f3f4f6 28px)'
                        }}>
                          <span style={{
                            position: 'absolute',
                            right: '10px',
                            bottom: '8px',
                            fontSize: '0.78rem',
                            color: '#9ca3af',
                            userSelect: 'none'
                          }}>
                            【解题与证明演算区域（规范书写）】
                          </span>
                        </div>
                      ) : (
                        /* Answer Key & Insight (Teacher/Parent Mode) */
                        <div style={{
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '8px',
                          background: '#f8fafc',
                          border: '1px solid #cbd5e1',
                          borderRadius: '6px',
                          padding: '12px 16px'
                        }}>
                          {/* Standard Answer */}
                          <div>
                            <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#059669', marginBottom: '4px' }}>
                              🎯 名师标准答案与推导步骤：
                            </div>
                            <div style={{ fontSize: '0.92rem', color: '#1f2937', lineHeight: '1.6' }}>
                              <A4MathContent content={q.standardAnswer || '（请参见教材标准参考答案）'} />
                            </div>
                          </div>

                          {/* Key Insight */}
                          {q.keyInsight && (
                            <div style={{ borderTop: '1px dashed #e2e8f0', paddingTop: '8px' }}>
                              <div style={{ fontSize: '0.83rem', fontWeight: 700, color: '#2563eb', marginBottom: '2px' }}>
                                💡 核心题眼与破题心法：
                              </div>
                              <div style={{ fontSize: '0.88rem', color: '#334155' }}>
                                <A4MathContent content={q.keyInsight} />
                              </div>
                            </div>
                          )}

                          {/* Mistake Pitfall Warning */}
                          {q.mistakeReason && (
                            <div style={{ borderTop: '1px dashed #e2e8f0', paddingTop: '8px' }}>
                              <div style={{ fontSize: '0.83rem', fontWeight: 700, color: '#dc2626', marginBottom: '2px' }}>
                                ⚠️ 易错点与避坑预警：
                              </div>
                              <div style={{ fontSize: '0.88rem', color: '#991b1b' }}>
                                <A4MathContent content={q.mistakeReason} />
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </div>
              ))}
            </div>

            {/* Sheet Footer（使用正常文档流 + marginTop: auto 彻底杜绝 360px 移动端与空状态/试题重叠） */}
            <div className="a4-sheet-footer" style={{
              marginTop: 'auto',
              paddingTop: '14px',
              marginBottom: '4px',
              borderTop: '1px solid #e5e7eb',
              display: 'flex',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '6px 12px',
              fontSize: '0.78rem',
              color: '#6b7280'
            }}>
              <span>{studentName}专属私教 · 知识图谱靶向实体卷</span>
              <span>打印日期：{currentDateStr}</span>
              <span>第 1 页 (共 {Math.max(1, Math.ceil((displayQuestions?.length || 1) / (printMode === 'blank_student' ? 3 : 2)))} 页)</span>
            </div>
          </div>
        </div>
      </div>

      {/* Network Printer Configuration Dialog */}
      {showNetworkPrinterModal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: '100vw',
          height: '100vh',
          background: 'rgba(0, 0, 0, 0.65)',
          backdropFilter: 'blur(5px)',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          zIndex: 'var(--z-submodal, 3000)'
        }} role="dialog" aria-modal="true" aria-label="局域网网络打印机配置">
          <div style={{
            background: '#fff',
            borderRadius: '16px',
            padding: '24px',
            width: '90%',
            maxWidth: '440px',
            color: '#0f172a',
            boxShadow: '0 20px 40px rgba(0, 0, 0, 0.25)',
            display: 'flex',
            flexDirection: 'column',
            gap: '14px'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #e2e8f0', paddingBottom: '10px' }}>
              <div style={{ fontWeight: '800', fontSize: '1.1rem', color: '#1e3a8a', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span>🖨️</span> 局域网网络打印机直连出纸
              </div>
              <button onClick={() => setShowNetworkPrinterModal(false)} style={{ background: 'transparent', border: 'none', fontSize: '1.2rem', cursor: 'pointer', color: '#94a3b8' }}>✕</button>
            </div>

            <div style={{ fontSize: '0.85rem', color: '#64748b', lineHeight: '1.5' }}>
              支持连接同一局域网内的惠普(HP)、爱普生(Epson)、佳能(Canon)、得力等主流 WiFi / 网线打印机（RAW 9100 / IPP 协议）。
            </div>

            {typeof window !== 'undefined' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1' && (
              <div style={{ padding: '10px 14px', background: '#eff6ff', borderRadius: '8px', border: '1px solid #bfdbfe', fontSize: '0.82rem', color: '#1e40af', lineHeight: '1.5' }}>
                💡 <strong>云端部署提示</strong>：您当前正在公网云端访问系统，云端容器受公网网络隔离限制，无法直接访问您家里的局域网私有 IP（如 192.168.x.x）。<br />
                建议您直接点击上方 <strong>【导出长图】</strong>，手机长按图片保存后，使用<strong>「爱普生云打印 / 小白智慧打印 / 惠普云打印」</strong>微信小程序直接无线出纸！
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <label style={{ fontSize: '0.82rem', fontWeight: '700', color: '#334155' }}>
                打印机局域网 IP 地址:
              </label>
              <input
                type="text"
                value={printerIp}
                onChange={e => setPrinterIp(e.target.value)}
                placeholder="例如: 192.168.1.200"
                style={{
                  padding: '8px 12px',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  fontSize: '0.9rem',
                  fontFamily: 'monospace'
                }}
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <label style={{ fontSize: '0.82rem', fontWeight: '700', color: '#334155' }}>
                打印协议端口 (默认 9100 为 RAW 直连，631 为 IPP):
              </label>
              <input
                type="number"
                value={printerPort}
                onChange={e => setPrinterPort(e.target.value)}
                placeholder="9100"
                style={{
                  padding: '8px 12px',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  fontSize: '0.9rem',
                  fontFamily: 'monospace'
                }}
              />
            </div>

            {printerMsg && (
              <div style={{
                padding: '8px 12px',
                borderRadius: '8px',
                fontSize: '0.85rem',
                fontWeight: '600',
                background: printerMsg.startsWith('✅') ? '#ecfdf5' : '#fef2f2',
                color: printerMsg.startsWith('✅') ? '#059669' : '#dc2626',
                border: `1px solid ${printerMsg.startsWith('✅') ? '#a7f3d0' : '#fecaca'}`
              }}>
                {printerMsg}
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
              <button
                onClick={() => setShowNetworkPrinterModal(false)}
                style={{
                  background: '#f1f5f9',
                  color: '#475569',
                  border: 'none',
                  padding: '8px 16px',
                  borderRadius: '8px',
                  fontSize: '0.85rem',
                  fontWeight: '600',
                  cursor: 'pointer'
                }}
              >
                取消
              </button>
              <button
                onClick={handleNetworkDirectPrint}
                disabled={printerSending}
                style={{
                  background: '#4f46e5',
                  color: '#fff',
                  border: 'none',
                  padding: '8px 18px',
                  borderRadius: '8px',
                  fontSize: '0.85rem',
                  fontWeight: '700',
                  cursor: printerSending ? 'wait' : 'pointer'
                }}
              >
                {printerSending ? '正在传输试卷任务...' : '🚀 发送试卷并出纸'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Parental Gate for Answer Key Anti-Cheat Lock */}
      <ParentalGate
        isOpen={showGate}
        scope="family"
        profileId={profileId || 'default'}
        reason="解锁查看标准答案与名师解析（防孩子偷看）"
        onVerify={() => {
          setShowGate(false);
          setPrintMode('with_answers');
        }}
        onClose={() => setShowGate(false)}
      />

      {/* Mobile / WeChat Image Preview Overlay Modal */}
      {previewModalImg && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: '100vw',
          height: '100vh',
          background: 'rgba(0, 0, 0, 0.88)',
          backdropFilter: 'blur(8px)',
          zIndex: 'var(--z-submodal, 3000)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '16px'
        }}>
          <div style={{
            width: '100%',
            maxWidth: '680px',
            background: '#1e293b',
            borderRadius: '16px',
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
            maxHeight: '92vh',
            boxShadow: '0 20px 40px rgba(0,0,0,0.6)',
            border: '1px solid #334155'
          }}>
            <div style={{
              padding: '12px 18px',
              background: '#0f172a',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              borderBottom: '1px solid #334155'
            }}>
              <div style={{ color: '#f8fafc', fontWeight: 700, fontSize: '0.98rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span>🎉 高清试卷长图已生成</span>
              </div>
              <button
                onClick={() => setPreviewModalImg(null)}
                style={{ background: 'none', border: 'none', color: '#94a3b8', fontSize: '1.4rem', cursor: 'pointer', lineHeight: 1 }}
              >
                ✕
              </button>
            </div>

            <div style={{ padding: '12px 18px', background: '#064e3b', color: '#6ee7b7', fontSize: '0.84rem', lineHeight: '1.5' }}>
              👉 <strong>手机出纸指南</strong>：请 <strong>长按下方试卷图片</strong> 存储到手机相册，随后打开微信，使用<strong>「文件传输助手」</strong>或<strong>「小白智慧打印 / 惠普云打印」</strong>小程序直接无线出纸！
            </div>

            <div style={{ flex: 1, overflowY: 'auto', padding: '14px', background: '#334155', display: 'flex', justifyContent: 'center' }}>
              <img
                src={previewModalImg}
                alt="高清试卷预览"
                style={{ maxWidth: '100%', height: 'auto', borderRadius: '8px', boxShadow: '0 4px 16px rgba(0,0,0,0.3)', background: '#fff' }}
              />
            </div>

            <div style={{ padding: '12px 18px', background: '#0f172a', display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                type="button"
                onClick={() => {
                  const filename = `${studentName}专属私教_${subject}_${printMode === 'blank_student' ? '空白重练卷' : '答案详析卷'}_${new Date().toLocaleDateString('zh-CN').replace(/[\/\\]/g, '-')}.png`;
                  saveOrShareImage({
                    dataUrl: previewModalImg,
                    filename,
                    title: `${studentName}专属私教试卷`,
                    text: `这是为${studentName}定制的${subject}专属提分试卷`
                  });
                }}
                style={{ padding: '8px 16px', borderRadius: '8px', background: '#10b981', color: '#fff', border: 'none', fontWeight: 600, fontSize: '0.88rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
              >
                📲 保存相册 / 分享
              </button>
              <button
                onClick={() => setPreviewModalImg(null)}
                style={{ padding: '8px 18px', borderRadius: '8px', background: '#3b82f6', color: '#fff', border: 'none', fontWeight: 600, fontSize: '0.88rem', cursor: 'pointer' }}
              >
                完成
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Modal-level Error Boundary to isolate any unexpected rendering crashes,
 * ensuring the main application never crashes into global ErrorBoundary.
 */
class A4ModalErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  componentDidCatch(error, errorInfo) {
    console.error('A4PrintModal boundary caught error:', error, errorInfo);
  }
  render() {
    if (this.state.hasError) {
      if (!this.props.isOpen) return null;
      return (
        <div className="a4-print-overlay" style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: '100vw',
          height: '100vh',
          background: 'rgba(15, 23, 42, 0.85)',
          backdropFilter: 'blur(10px)',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          zIndex: 'var(--z-submodal, 3000)'
        }}>
          <div style={{
            background: '#fff',
            borderRadius: '16px',
            padding: '28px 24px',
            maxWidth: '460px',
            width: '90%',
            textAlign: 'center',
            boxShadow: '0 20px 40px rgba(0,0,0,0.35)',
            color: '#0f172a'
          }}>
            <div style={{ fontSize: '2.5rem', marginBottom: '12px' }}>📑</div>
            <h3 style={{ margin: '0 0 10px 0', fontSize: '1.15rem', fontWeight: 700 }}>
              试卷打印排版加载提示
            </h3>
            <p style={{ color: '#64748b', fontSize: '0.88rem', lineHeight: '1.6', marginBottom: '20px' }}>
              试卷中部分特殊公式或样式在当前设备环境下解析异常，已为您安全隔离。您可以重新打开或使用系统快捷打印。
            </p>
            <div style={{ display: 'flex', justifyContent: 'center', gap: '12px' }}>
              <button
                onClick={() => {
                  this.setState({ hasError: false, error: null });
                  this.props.onClose?.();
                }}
                style={{
                  background: '#2563eb',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '9px 24px',
                  fontWeight: 600,
                  fontSize: '0.9rem',
                  cursor: 'pointer'
                }}
              >
                关闭窗口
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function A4PrintModal(props) {
  if (!props.isOpen) return null;
  return (
    <A4ModalErrorBoundary isOpen={props.isOpen} onClose={props.onClose}>
      <A4PrintModalInner {...props} />
    </A4ModalErrorBoundary>
  );
}
