import React, { useState, useEffect, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import remarkGfm from 'remark-gfm';
import rehypeKatex from 'rehype-katex';
import { preprocessLatex } from '../utils/math';
import { useAppStore } from '../store/useStore';
import DOMPurify from 'dompurify';
import { initMermaid, sanitizeMermaid, stringHash } from '../utils/mermaid_helper';
import ExamRoomModal from './ExamRoomModal';
import ScratchpadModal from './ScratchpadModal';
import { getLocalChapters } from '../utils/chapterData';
import html2canvas from 'html2canvas';
import { saveOrShareImage } from '../utils/nativeShare';
import { playTTS } from '../utils/tts';

initMermaid();

/**
 * Mermaid 图表渲染子组件
 */
function MermaidRenderer({ chart }) {
  const [svg, setSvg] = useState('');
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!chart) return;
    try {
      const id = `mermaid-test-${stringHash(chart)}`;
      const cleaned = sanitizeMermaid(chart);
        
      import('mermaid').then(mermaid => {
        mermaid.default.render(id, cleaned).then((result) => {
          const cleanSvg = DOMPurify.sanitize(result.svg, {
            USE_PROFILES: { svg: true },
            ADD_TAGS: ['foreignObject']
          });
          setSvg(cleanSvg);
        }).catch(err => {
        setError(err.message);
        const danglingSvg = document.getElementById(id);
        if (danglingSvg) danglingSvg.remove();
        const dDanglingSvg = document.getElementById('d' + id);
        if (dDanglingSvg) dDanglingSvg.remove();
        });
      }).catch(err => setError("Failed to load mermaid: " + err.message));
    } catch (err) {
      setError(err.message);
    }
  }, [chart]);

  if (error) {
    return <pre style={{ color: '#ef4444', fontSize: '11px', padding: '6px', background: 'rgba(239, 68, 68, 0.05)', borderRadius: '6px' }}>画图出错: {error}</pre>;
  }

  if (!svg) {
    return <div style={{ fontSize: '12px', color: '#9ca3af', padding: '10px', textAlign: 'center' }}>正在绘制几何拓扑图...</div>;
  }

  return (
    <div 
      className="mermaid-graph" 
      style={{ 
        background: 'rgba(255, 255, 255, 0.02)', 
        padding: '12px', 
        borderRadius: '10px', 
        overflowX: 'auto', 
        display: 'flex', 
        justifyContent: 'center', 
        margin: '12px 0',
        border: '1px solid rgba(255,255,255,0.04)' 
      }}
      dangerouslySetInnerHTML={{ __html: svg }} 
    />
  );
}

export default function KnowledgeTest({ onClose, currentProfileId, currentGrade, selectedSubject, currentEdition, authFetch }) {
  const { language, profiles } = useAppStore();
  const currentProfile = profiles?.find(p => p.id === currentProfileId) || profiles?.[0] || { id: 'default', name: '同学', grade: '7_up', edition: '人教版' };
  
  const rawGrade = currentGrade ? String(currentGrade).split('_')[0] : '';
  const isElementary = ['1', '2', '3', '4', '5', '6'].includes(rawGrade);
  const isHighSchool = ['10', '11', '12'].includes(rawGrade);

  const getExamGuideAndButtonText = () => {
    const rawGrade = currentGrade ? String(currentGrade).split('_')[0] : '';
    const isElementary = ['1', '2', '3', '4', '5', '6'].includes(rawGrade);

    if (testType === 'gaokao_hit') {
      return {
        title: `🎯 【${selectedRegion}】高考高频母题与押题密卷指南：`,
        btnText: `🎯 依据【${selectedRegion}】生成高考高频押题密卷并开考`,
        desc: (
          <>
            • <b>高考高频命题母题：</b>深度提炼历年全国高考卷高频核心模型（导数极值点偏移、圆锥曲线定点定值、电磁感应微元、化工平衡常数、遗传致死规律等）。<br />
            • <b>新高考标准分值与时长：</b>数学/语文/英语 150分（120分钟），物理/化学/生物/政治/历史/地理 100分（75-90分钟）。<br />
            • <b>高考级步骤给分（采分点分步得分）：</b>AI 阅卷老师严格对照高考采分点赋分，一题多解等价认可，并深度剖析常见失分陷阱。
          </>
        )
      };
    }

    if (testType === 'real_exam') {
      if (isElementary) {
        return {
          title: `🏫 【${selectedRegion}】小学名校期末达标真卷指南：`,
          btnText: `🏫 依据【${selectedRegion}】生成小学达标测试卷并开考`,
          desc: (
            <>
              • <b>小学名校同步真卷：</b>严格依据人教版小学课标与【{selectedRegion}】期末真题难度梯次，绝不超纲。<br />
              • <b>温和专注小考场：</b>标准小学 40–60 分钟轻松计时，配备答题卡与草稿纸，帮助孩子养成审题好习惯。<br />
              • <b>鼓励式名师评阅：</b>交卷后逐题核对解析，用温和亲切的语言指出进步点与小粗心，保护学习信心。
            </>
          )
        };
      }
      return {
        title: isHighSchool ? `🏛️ 【${selectedRegion}】新高考全真模拟卷指南：` : `🏛️ 【${selectedRegion}】全真模考标准与作答指南：`,
        btnText: isHighSchool ? `🏛️ 依据【${selectedRegion}】生成新高考模拟卷并开考` : `🏛️ 依据【${selectedRegion}】出卷并进入全真模考`,
        desc: (
          <>
            • <b>名校教研真题规格：</b>严格比照【{selectedRegion}】近年{isHighSchool ? '新高考真题与九省联考大卷' : '中考真题及名校密卷'}题型结构、考点分布与梯度设问。<br />
            • <b>沉浸式全真考场：</b>提供全屏防干扰模拟考场、标准{isHighSchool ? '高考' : '中考'}倒计时、右侧交互答题卡与演算草稿纸。<br />
            • <b>{isHighSchool ? '高考' : '中考'}级步骤给分评阅：</b>交卷后 AI 阅卷老师按真实阅卷标准，细拆核心得分要点，诊断提分点到每一步。
          </>
        )
      };
    }
    
    let guide = {
      title: '📋 本卷信息与作答指南（依照中考题型格式出题）：',
      btnText: '🚀 依据中考格式出题',
      desc: (
        <>
          • <b>一、选择题（第1-5题，共40分）：</b>包含平方根、几何角度、平移象限等，每小题 8 分，只有一个正确选项。<br />
          • <b>二、填空题（第6-8题，共24分）：</b>包含有理数绝对值化简、不等式整数解等，每小题 8 分，直接输入最终结果。<br />
          • <b>三、解答题（第9-11题，共86分）：</b>第 9 题（20分）为计算题；第 10 题（26分）为几何证明填空，需要在证明步骤的横线上补齐结论或定理根据；第 11 题（40分）为直方图/折线图或学科综合应用题。
        </>
      )
    };

    
    if (selectedSubject === '语文') {
      if (isElementary) {
        guide.title = '📋 本卷信息与作答指南（完全依照真实小学语文考试格式）：';
        guide.btnText = '🚀 依据真题试卷格式出题';
        guide.desc = (
          <>
            • <b>一、字音与词语拼写：</b>看拼音写词语、形近字组词，考查基础字词。<br />
            • <b>二/三、词语与句子练习：</b>成语补充、句子仿写及改错，强化表达能力。<br />
            • <b>四、判断题：</b>对课文内容及寓意的理解判断（点击 √ 或 ×）。<br />
            • <b>五/六/七、默写与阅读：</b>古诗默写、课内外精美文章阅读理解分析。<br />
            • <b>八、习作表达：</b>看图写话或半命题小作文，考查综合书面表达能力。
          </>
        );
      } else {
        guide.title = '📋 本卷信息与作答指南（依照中考语文格式出题）：';
        guide.btnText = '🚀 依据中考语文格式出题';
        guide.desc = (
          <>
            • <b>基础与默写：</b>字音字形、病句辨析、名句默写等。<br />
            • <b>阅读与判断：</b>古诗文阅读、现代文大阅读，新增判断题型。<br />
            • <b>写作表达：</b>命题/材料作文大纲与片段练习。
          </>
        );
      }
    } else if (selectedSubject === '数学') {
      if (isElementary) {
        guide.title = '📋 本卷信息与作答指南（完全依照真实小学数学考试格式）：';
        guide.btnText = '🚀 依据真题试卷格式出题';
        guide.desc = (
          <>
            • <b>一、填空题：</b>核心概念的细节考查（倍数、规律、基础算术）。<br />
            • <b>二、判断题：</b>对数理概念和公式的明辨是非（点击 √ 或 ×）。<br />
            • <b>三/四、选择与计算：</b>估算及算式推演选择，口算与竖式计算综合大题。<br />
            • <b>五、操作题：</b>方位图或格纸操作作图题（使用自动几何绘图引擎渲染）。<br />
            • <b>六、解决问题：</b>购物、周长、行程等包含多问的经典实际应用题。
          </>
        );
      } else {
        guide.title = '📋 本卷信息与作答指南（依照中考数学格式出题）：';
        guide.btnText = '🚀 依据中考数学格式出题';
        guide.desc = (
          <>
            • <b>判断与选择：</b>新增判断题，考查代数几何性质、函数系数等。<br />
            • <b>填空与计算：</b>代数式化简求值、线段与角度计算。<br />
            • <b>解答与证明：</b>几何证明推理、函数与动点压轴综合应用题。
          </>
        );
      }
    } else {
       guide.title = '📋 本卷信息与作答指南（全真模拟试卷）：';
       guide.btnText = '🚀 依据真题试卷格式出题';
       guide.desc = (
         <>
           • <b>综合卷面结构：</b>包含判断、选择、填空与综合解答题，全面覆盖知识考点。<br />
           • <b>题型多样：</b>新增判断题型（点击 √ 或 ×），解答题字数充实。<br />
           • <b>严谨判卷：</b>AI 将依据详细的答题步骤给予得分，请认真作答。
         </>
       );
    }

    return guide;
  };
  
  // UI 阶段状态: 'setup' | 'generating' | 'testing' | 'grading' | 'report'
  const [stage, setStage] = useState('setup'); 
  // 小学 1-6 年级默认落地「📖 单元阶段测试」，杜绝一年级一进弹窗就看到中考模考
  const [testType, setTestType] = useState(() => (isElementary ? 'unit' : 'real_exam')); // 'custom' | 'unit' | 'midterm' | 'final' | 'real_exam'
  const [selectedRegion, setSelectedRegion] = useState(() => (
    isElementary ? '北京海淀小学期末名卷' : (isHighSchool ? '新高考全国一卷示范' : '北京海淀名校密卷')
  ));
  const generateAbortRef = useRef(null);
  const paperContentRef = useRef(null);

  const handlePrintOrExportPaper = async () => {
    const isMobileOrNative = /Android|webOS|iPhone|iPad|iPod|MicroMessenger/i.test(navigator.userAgent || '') ||
      Boolean(window.Capacitor?.isNativePlatform?.()) ||
      window.innerWidth < 768;
    if (isMobileOrNative && paperContentRef.current) {
      try {
        const canvas = await html2canvas(paperContentRef.current, { scale: 1.8, backgroundColor: '#ffffff', useCORS: true });
        await saveOrShareImage({
          dataUrl: canvas.toDataURL('image/png'),
          filename: `曾练私教_${selectedSubject || '学科'}_${stage === 'report' ? '成绩报告' : '测试卷'}.png`,
          title: paper?.title || '曾练私教测试卷',
          text: '曾练私教测试卷高清图片，可直接转发微信或打印'
        });
        return;
      } catch (err) {
        console.warn('Mobile test paper export fallback failed:', err);
      }
    }
    window.print();
  };

  useEffect(() => {
    setSelectedRegion(
      isElementary ? '北京海淀小学期末名卷' : (isHighSchool ? '新高考全国一卷示范' : '北京海淀名校密卷')
    );
    if (stage === 'setup' && isElementary && (testType === 'real_exam' || testType === 'gaokao_hit')) {
      setTestType('unit');
    }
  }, [isHighSchool, isElementary]);
  const [showExamRoom, setShowExamRoom] = useState(false);
  const [showExamScratchpad, setShowExamScratchpad] = useState(false);
  const [customKnowledgePoints, setCustomKnowledgePoints] = useState('');
  
  // 章节列表和选择
  const [chapters, setChapters] = useState([]);
  const [selectedChapterId, setSelectedChapterId] = useState('');
  const [chaptersLoading, setChaptersLoading] = useState(false);
  
  // 试卷数据和答题状态
  const [paper, setPaper] = useState(null);
  const [answers, setAnswers] = useState({}); // { [questionId]: 'studentAnswer' }
  const [generatingStatus, setGeneratingStatus] = useState('');
  
  // 批改报告
  const [report, setReport] = useState(null);
  const [gradingStatus, setGradingStatus] = useState('');
  const [markedMistakes, setMarkedMistakes] = useState({}); // { [questionId]: true }

  // 解析年级名称
  const getGradeName = (grade) => {
    const maps = {
      '1_up': '一年级上册', '1_down': '一年级下册',
      '2_up': '二年级上册', '2_down': '二年级下册',
      '3_up': '三年级上册', '3_down': '三年级下册',
      '4_up': '四年级上册', '4_down': '四年级下册',
      '5_up': '五年级上册', '5_down': '五年级下册',
      '6_up': '六年级上册', '6_down': '六年级下册',
      '7_up': '七年级上册', '7_down': '七年级下册',
      '8_up': '八年级上册', '8_down': '八年级下册',
      '9_up': '九年级上册', '9_down': '九年级下册',
      '10_up': '高一上册', '10_down': '高一下册',
      '11_up': '高二上册', '11_down': '高二下册',
      '12_up': '高三上册', '12_down': '高三下册',
    };
    return maps[grade] || '通用年级';
  };

  // 自动修复题库导入时因 JSON 单反斜杠转义受损的 LaTeX 控制字符（如 \b->\bar, \f->\frac, \t->\text/\theta）
  const sanitizeBrokenLatex = (raw) => String(raw || '')
    .replace(/\x08(?=[a-zA-Z])/g, '\\b')
    .replace(/\x0c(?=[a-zA-Z])/g, '\\f')
    .replace(/\x09(?=(?:text|tan|times|theta|triangle|to|tau|top)\b)/g, '\\t')
    .replace(/\r(?=(?:right|rho|rightarrow|rangle|rfloor|rceil)\b)/g, '\\r')
    .replace(/(^|[^\\])\\n(?![a-zA-Z])/g, '$1\n')
    .replace(/([^\n])(```mermaid)/gi, '$1\n$2')
    .replace(/(```mermaid)[ \t]*(?!\n)/gi, '$1\n')
    .replace(/([^\n])(```)(?=\s|$)/g, '$1\n$2');

  // 渲染题目中的 Markdown + LaTeX 数学公式与内嵌 Mermaid 图表（防止裸露 $...$ 源码与移动端撑宽）
  const renderMathSegment = (segment, key) => (
    <div
      key={key}
      className="test-math-block"
      style={{
        lineHeight: '1.75',
        overflowX: 'auto',
        maxWidth: '100%',
        overflowWrap: 'anywhere',
        wordBreak: 'break-word'
      }}
    >
      <ReactMarkdown
        remarkPlugins={[remarkMath, remarkGfm]}
        rehypePlugins={[[rehypeKatex, { strict: false, throwOnError: false }]]}
        components={{
          p: ({ children }) => <p style={{ margin: '4px 0', lineHeight: '1.75' }}>{children}</p>
        }}
      >
        {preprocessLatex(sanitizeBrokenLatex(segment))}
      </ReactMarkdown>
    </div>
  );

  const renderQuestionText = (text) => {
    if (!text) return null;
    const str = String(text);
    const parts = str.split(/```mermaid([\s\S]*?)```/g);
    if (parts.length === 1) return renderMathSegment(str, 'single');

    return (
      <div style={{ maxWidth: '100%', minWidth: 0 }}>
        {parts.map((part, index) => {
          if (index % 2 === 1) {
            return <MermaidRenderer key={index} chart={part.trim()} />;
          }
          return part.trim() ? renderMathSegment(part, index) : null;
        })}
      </div>
    );
  };

  // 单元测试时拉取章节目录
  useEffect(() => {
    if (testType === 'unit' && stage === 'setup') {
      const localList = getLocalChapters(currentGrade, selectedSubject, currentEdition);
      if (localList && localList.length > 0) {
        setChapters(localList);
        setSelectedChapterId(localList[0].id);
      }
      setChaptersLoading(!localList || localList.length === 0);
      authFetch(`/api/chapters?grade=${currentGrade}&subject=${encodeURIComponent(selectedSubject)}&edition=${encodeURIComponent(currentEdition || '')}`)
        .then(res => {
          if (!res.ok) throw new Error('网络异常或验证失败，无法加载章节');
          return res.json();
        })
        .then(data => {
          const list = (data.chapters && data.chapters.length > 0) ? data.chapters : (localList || []);
          setChapters(list);
          if (list.length > 0) {
            setSelectedChapterId(prev => (list.some(c => String(c.id) === String(prev)) ? prev : list[0].id));
          }
          setChaptersLoading(false);
        })
        .catch(err => {
          console.warn("Could not sync chapters from cloud, using local fallback:", err);
          if (localList && localList.length > 0) {
            setChapters(localList);
            setSelectedChapterId(prev => (localList.some(c => String(c.id) === String(prev)) ? prev : localList[0].id));
          } else {
            alert(err.message || '获取章节失败，请重新登录或重试');
          }
          setChaptersLoading(false);
        });
    }
  }, [testType, currentGrade, selectedSubject, currentEdition, stage]);

  // 动态加载出题文案（严格区分学段与文理学科，杜绝语文/英语出现几何拓扑与 150 分硬编码）
  useEffect(() => {
    if (stage === 'generating') {
      const expectedScore = isElementary
        ? 100
        : (['历史', '道德与法治', '政治', '道法'].includes(selectedSubject) && !isHighSchool
            ? 50
            : (['语文', '数学', '英语'].includes(selectedSubject) ? 150 : 100));
      const stageTag = isElementary ? '小学同步课标' : (isHighSchool ? '新高考教研大纲' : '初中课标与中考大纲');
      const isMathOrPhysics = ['数学', '物理'].includes(selectedSubject);
      const statuses = [
        `🔍 正在严格提取${getGradeName(currentGrade)}·${selectedSubject}同步教材知识点库...`,
        `🧠 AI 教研命题官正在依据${stageTag}精准构思题型...`,
        isMathOrPhysics
          ? `📐 正在严格校验${selectedSubject}概念条件与步骤推演严谨性...`
          : `📖 正在紧扣${selectedSubject}教材课文、语境与核心考点编写试题...`,
        `✍️ 正在按难度梯度配置基础题、巩固题与综合探究题...`,
        `✅ 正在逐题双重核对标准答案与详细解析的 100% 一致性...`,
        `⚖️ 正在校准 ${expectedScore} 分试卷总分配比与作答规范...`
      ];
      let i = 0;
      setGeneratingStatus(statuses[0]);
      const interval = setInterval(() => {
        i = (i + 1) % statuses.length;
        setGeneratingStatus(statuses[i]);
      }, 800);
      return () => clearInterval(interval);
    }
  }, [stage, currentGrade, selectedSubject, isElementary, isHighSchool]);

  // 动态加载阅卷文案（分学科精准提示）
  useEffect(() => {
    if (stage === 'grading') {
      const expectedScore = report?.totalMaxScore || paper?.totalScore || (isElementary ? 100 : (['历史', '道德与法治', '政治', '道法'].includes(selectedSubject) && !isHighSchool ? 50 : (['语文', '数学', '英语'].includes(selectedSubject) ? 150 : 100)));
      const isMathOrPhysics = ['数学', '物理'].includes(selectedSubject);
      const statuses = [
        '💯 正在自动比对客观选择题答案...',
        '🧐 正在逐项核对填空与基础题作答细节...',
        `👩‍🏫 AI 阅卷老师正在依据${selectedSubject}采分点细致批阅主观题...`,
        isMathOrPhysics
          ? '📐 正在对推导步骤与计算准确性进行分步评分...'
          : '📝 正在结合语境立意与表述完整性进行综合评阅...',
        `💡 正在汇总 ${expectedScore} 分制总成绩，生成专属学情诊断报告...`
      ];
      let i = 0;
      setGradingStatus(statuses[0]);
      const interval = setInterval(() => {
        i = (i + 1) % statuses.length;
        setGradingStatus(statuses[i]);
      }, 800);
      return () => clearInterval(interval);
    }
  }, [stage]);

  // 开始生成试卷（带 AbortController 取消与超时保护 + 重置错题收录态）
  const handleGenerate = async () => {
    setStage('generating');
    setMarkedMistakes({});
    setReport(null);
    const controller = new AbortController();
    generateAbortRef.current = controller;
    // 严格高于后端组卷最大预算 (2x36s=72s) + 保底装配余量，确保后端权威保底卷始终能送达而不被前端提前掐断
    const timer = setTimeout(() => controller.abort(), 105000);
    try {
      const res = await authFetch('/api/test-paper/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          grade: currentGrade,
          subject: selectedSubject,
          type: testType,
          chapter_id: testType === 'unit' ? selectedChapterId : undefined,
          edition: currentEdition,
          knowledge_points: testType === 'custom' ? customKnowledgePoints : undefined,
          region: (testType === 'real_exam' || testType === 'gaokao_hit') ? selectedRegion : undefined
        })
      });
      clearTimeout(timer);
      generateAbortRef.current = null;

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || '出卷失败');
      }

      const data = await res.json();
      if (!data.paper || !data.paper.questions) {
        throw new Error('试卷格式不正确');
      }

      setPaper(data.paper);
      const initialAnswers = {};
      data.paper.questions.forEach(q => {
        initialAnswers[q.id] = '';
      });
      setAnswers(initialAnswers);
      setStage('testing');
    } catch (e) {
      clearTimeout(timer);
      const wasUserCancel = generateAbortRef.current === null;
      generateAbortRef.current = null;
      if (!wasUserCancel) {
        const rawMsg = e.name === 'AbortError' ? '组卷请求超时' : String(e.message || '网络请求异常').replace(/[。！!]+$/, '');
        const suffix = rawMsg.includes('请重试') ? '' : '，请重试';
        alert(`❌ 出卷失败：${rawMsg}${suffix}。`);
      }
      setStage('setup');
    }
  };

  const handleCancelGenerate = () => {
    const ctrl = generateAbortRef.current;
    generateAbortRef.current = null;
    if (ctrl) ctrl.abort();
    setStage('setup');
  };

  // 交卷批改（严格防御误传 React SyntheticEvent 导致 Converting circular structure to JSON 崩溃）
  const handleSubmitTest = async (customAnswers) => {
    const isValidAnswersMap =
      customAnswers &&
      typeof customAnswers === 'object' &&
      !Array.isArray(customAnswers) &&
      !('nativeEvent' in customAnswers) &&
      !('currentTarget' in customAnswers);
    const activeAnswers = isValidAnswersMap ? customAnswers : answers;
    if (!isValidAnswersMap) {
      const uncompleted = (paper?.questions || []).filter(q => !String(activeAnswers[q.id] || '').trim());
      if (uncompleted.length > 0) {
        if (!window.confirm(`你还有 ${uncompleted.length} 道题目尚未作答，确定要提前交卷吗？`)) {
          return;
        }
      }
    }

    // 清洗出纯字符串答案映射，100% 杜绝循环引用对象
    const sanitizedAnswers = {};
    for (const q of (paper?.questions || [])) {
      const val = activeAnswers?.[q.id];
      sanitizedAnswers[q.id] = typeof val === 'string' || typeof val === 'number' ? String(val) : '';
    }

    setStage('grading');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 110000);
    try {
      const res = await authFetch('/api/test-paper/grade', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          student_name: currentProfile?.name || '同学',
          answers: sanitizedAnswers,
          questions: paper.questions,
          grade: currentGrade,
          subject: selectedSubject
        })
      });
      clearTimeout(timer);

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || '批改失败');
      }

      const data = await res.json();
      setReport(data);
      setStage('report');
    } catch (e) {
      clearTimeout(timer);
      const rawMsg = e.name === 'AbortError' ? '批改请求超时' : String(e.message || '网络请求异常').replace(/[。！!]+$/, '');
      const suffix = rawMsg.includes('请重试') ? '' : '，请重试';
      alert(`❌ 批改失败：${rawMsg}${suffix}。`);
      setStage('testing');
    }
  };

  // 一键收录错题
  const handleMarkMistake = async (qReport) => {
    if (markedMistakes[qReport.id]) return;
    
    try {
      const res = await authFetch('/api/mistakes/mark', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: qReport.question,
          answer: `【测试卷错题收录】\n我的解答：${qReport.studentAnswer || '未答'}\n标准答案：${qReport.standardAnswer}\n阅卷点评：${qReport.comment}\n详细解析：${qReport.explanation}`,
          grade: currentGrade,
          subject: selectedSubject,
          profile_id: currentProfileId
        })
      });

      if (res.ok) {
        setMarkedMistakes(prev => ({ ...prev, [qReport.id]: true }));
        alert("🚩 错题已成功收录至“我的错题本”！");
      } else {
        alert("收录失败，请重试。");
      }
    } catch (err) {
      console.error(err);
      alert("网络错误，收录失败。");
    }
  };

  // 动态分值评级(严格对齐实际试卷满分与全学段 100/150 分制，修复初中理化生政史地 100 分卷按 150 分误判不及格)
  const getScoreRating = (score, explicitMaxTotal = null) => {
    const rawG = String(currentGrade).split('_')[0];
    const isElementary = ['1', '2', '3', '4', '5', '6'].includes(rawG);
    const isCore150Subject = ['语文', '数学', '英语'].includes(selectedSubject);
    const actualMax = Number(explicitMaxTotal || report?.totalMaxScore || paperActualTotal) || (isElementary || !isCore150Subject ? 100 : 150);
    const ratio = actualMax > 0 ? (score / actualMax) : 0;

    if (ratio >= 0.85) return { label: '👑 优秀 (特等奖)', color: '#10b981', bg: 'rgba(16, 185, 129, 0.12)' };
    if (ratio >= 0.6) return { label: '⭐ 及格 (通过)', color: '#3b82f6', bg: 'rgba(59, 130, 246, 0.12)' };
    return { label: '🔥 需努力', color: '#ef4444', bg: 'rgba(239, 68, 68, 0.12)' };
  };

  // 按真题类型分类
  
  const parseQuestionScore = (q) => {
    const n = Number(String(q?.score ?? q?.points ?? '').replace(/[^\d.]/g, ''));
    return Number.isFinite(n) && n > 0 ? n : 0;
  };

  const isMultiChoiceQuestion = (q) => {
    if (!q) return false;
    if (q.type === 'multi_choice') return true;
    if (q.type === 'choice') {
      const ans = String(q.answer || '').trim();
      const qText = String(q.question || '');
      if (/^[A-D]{2,}$/i.test(ans)) return true;
      if (/[（(]\s*多选\s*[）)]|多选[：:]|多项选择|多选题|有多项符合/.test(qText)) return true;
    }
    return false;
  };

  const getQuestionBlocks = () => {
    if (!paper || !paper.questions) return [];
    let blocks = [];
    let currentBlock = null;

    paper.questions.forEach((q, idx) => {
      const effType = isMultiChoiceQuestion(q) ? 'multi_choice' : q.type;
      if (!currentBlock || currentBlock.type !== effType) {
        currentBlock = {
          type: effType,
          questions: [],
          score: 0,
          id: `block_${idx}`
        };
        blocks.push(currentBlock);
      }
      currentBlock.questions.push(q);
      currentBlock.score += parseQuestionScore(q);
    });

    return blocks;
  };

  const questionBlocks = getQuestionBlocks();


  const paperActualTotal = paper?.totalScore || (paper?.questions ? paper.questions.reduce((s, q) => s + (Number(q.score) || 0), 0) : null);

  return (
    <div className="mistake-overlay" style={{ zIndex: 1000, padding: '8px', boxSizing: 'border-box' }}>
      <div ref={paperContentRef} className="mistake-modal knowledge-test-modal" style={{
        width: '100%',
        maxWidth: 'min(850px, calc(100vw - 16px))',
        maxHeight: '92dvh',
        background: '#111827',
        color: '#f9fafb',
        padding: 'clamp(12px, 3vw, 24px)',
        borderRadius: '20px',
        border: '1px solid rgba(255, 255, 255, 0.12)',
        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.7)',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        boxSizing: 'border-box',
        backdropFilter: 'blur(20px)'
      }}>
        {/* Header（窄屏允许打印按钮与标题舒适换行，杜绝标题被挤成 5 行） */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '8px', marginBottom: '14px', borderBottom: '1px solid rgba(255, 255, 255, 0.08)', paddingBottom: '12px', minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', flex: '1 1 200px', minWidth: 0 }}>
            <span style={{ fontSize: '20px', flexShrink: 0 }}>📝</span>
            <div style={{ minWidth: 0, flex: 1 }}>
              <h2 className="kt-header-title" style={{ margin: 0, fontSize: 'clamp(0.98rem, 3.5vw, 1.22rem)', fontWeight: 'bold', color: '#fbbf24', overflowWrap: 'anywhere', lineHeight: 1.35 }}>
                {stage === 'testing' ? paper?.title : '真题测试中心'}
              </h2>
              {(() => {
                const rawGrade = currentGrade ? String(currentGrade).split('_')[0] : '';
                const isElementary = ['1', '2', '3', '4', '5', '6'].includes(rawGrade);
                const isHighSchool = ['10', '11', '12'].includes(rawGrade);
                const isJunior50 = !isElementary && !isHighSchool && ['历史', '道德与法治', '政治', '道法'].includes(selectedSubject);
                const isCore150 = !isElementary && ['语文', '数学', '英语'].includes(selectedSubject);
                const actualMax = paperActualTotal || (isElementary ? 100 : (isJunior50 ? 50 : (isCore150 ? 150 : 100)));
                const dur = paper?.duration || (isElementary ? (['1', '2', '3'].includes(rawGrade) ? 40 : 60) : (isHighSchool ? 120 : 90));
                const scoreText = `考试时间：${dur}分钟 · 满分：${actualMax}分`;
                return (
                  <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: '#9ca3af', overflowWrap: 'anywhere' }}>
                    {getGradeName(currentGrade)} · {selectedSubject} （{scoreText}）
                  </p>
                );
              })()}
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
            {(stage === 'testing' || stage === 'report') && (
              <button
                onClick={handlePrintOrExportPaper}
                className="mistake-btn no-print"
                style={{
                  padding: '5px 10px',
                  fontSize: '12px',
                  borderColor: '#60a5fa',
                  color: '#60a5fa',
                  background: 'rgba(59, 130, 246, 0.1)',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  fontWeight: 'bold',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  whiteSpace: 'nowrap'
                }}
              >
                🖨️ {stage === 'report' ? '打印成绩报告' : '打印空白卷'}
              </button>
            )}
            <button 
              onClick={onClose} 
              disabled={stage === 'generating' || stage === 'grading'}
              className="no-print"
              aria-label="关闭测试窗口"
              style={{ background: 'none', border: 'none', color: '#9ca3af', fontSize: '28px', cursor: 'pointer', lineHeight: 1 }}
            >
              ×
            </button>
          </div>
        </div>

        {/* 1. 准备配置阶段 */}
        {stage === 'setup' && (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '16px', overflowY: 'auto' }}>
            <div style={{ background: 'rgba(255, 255, 255, 0.02)', padding: '16px', borderRadius: '16px', border: '1px solid rgba(255, 255, 255, 0.05)' }}>
              <h3 style={{ margin: '0 0 12px 0', fontSize: '14px', color: '#fbbf24', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                🎯 第一步：选择测试范围
              </h3>
              <div style={{ display: 'flex', gap: '10px', marginBottom: '16px', flexWrap: 'wrap' }}>
                {(isHighSchool ? [
                  { id: 'gaokao_hit', label: '🎯 高考高频押题' },
                  { id: 'real_exam', label: '🏛️ 名校全真模考' },
                  { id: 'custom', label: '✨ 自定义知识点' },
                  { id: 'unit', label: '📖 单元阶段测试' },
                  { id: 'midterm', label: '📅 期中阶段大考' },
                  { id: 'final', label: '🎓 期末综合检测' }
                ] : isElementary ? [
                  { id: 'unit', label: '📖 单元阶段测试' },
                  { id: 'real_exam', label: '🏫 名校期末真卷' },
                  { id: 'custom', label: '✨ 自定义知识点' },
                  { id: 'midterm', label: '📅 期中达标检测' },
                  { id: 'final', label: '🎓 期末综合测评' }
                ] : [
                  { id: 'real_exam', label: '🏛️ 名校全真模考' },
                  { id: 'custom', label: '✨ 自定义知识点' },
                  { id: 'unit', label: '📖 单元阶段测试' },
                  { id: 'midterm', label: '📅 期中阶段大考' },
                  { id: 'final', label: '🎓 期末综合检测' }
                ]).map(type => (
                  <button
                    key={type.id}
                    onClick={() => setTestType(type.id)}
                    aria-label={`选择测试类型：${type.label}`}
                    aria-pressed={testType === type.id}
                    style={{
                      flex: '1 1 calc(20% - 10px)',
                      minWidth: '130px',
                      padding: '12px',
                      borderRadius: '12px',
                      border: '1px solid',
                      borderColor: testType === type.id ? (type.id === 'real_exam' ? '#f59e0b' : '#3b82f6') : 'rgba(255,255,255,0.08)',
                      background: testType === type.id ? (type.id === 'real_exam' ? 'rgba(245, 158, 11, 0.18)' : 'rgba(59, 130, 246, 0.15)') : 'rgba(255,255,255,0.02)',
                      color: testType === type.id ? (type.id === 'real_exam' ? '#fbbf24' : '#60a5fa') : '#9ca3af',
                      fontWeight: 'bold',
                      cursor: 'pointer',
                      fontSize: '13px',
                      transition: 'all 0.2s'
                    }}
                  >
                    {type.label}
                  </button>
                ))}
              </div>

              {testType === 'gaokao_hit' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '16px', background: 'rgba(239, 68, 68, 0.08)', padding: '14px', borderRadius: '12px', border: '1px solid rgba(239, 68, 68, 0.3)' }}>
                  <label style={{ fontSize: '13px', color: '#f87171', fontWeight: 'bold' }}>🎯 选择高考高频命题与经典母题题源：</label>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    {[
                      '新高考全国卷 (I卷/II卷)',
                      '北京高考真题教研',
                      '浙江高考综合模式',
                      '历年高考压轴必考母题',
                      '八省联考/九省联考教研'
                    ].map(region => (
                      <button
                        key={region}
                        type="button"
                        onClick={() => setSelectedRegion(region)}
                        style={{
                          padding: '8px 14px',
                          borderRadius: '10px',
                          border: '1px solid',
                          borderColor: selectedRegion === region ? '#ef4444' : 'rgba(255,255,255,0.08)',
                          background: selectedRegion === region ? 'rgba(239, 68, 68, 0.22)' : 'rgba(255,255,255,0.02)',
                          color: selectedRegion === region ? '#fca5a5' : '#9ca3af',
                          fontSize: '12px',
                          fontWeight: selectedRegion === region ? 'bold' : 'normal',
                          cursor: 'pointer'
                        }}
                      >
                        {region}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {testType === 'real_exam' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '16px', background: 'rgba(245, 158, 11, 0.05)', padding: '14px', borderRadius: '12px', border: '1px solid rgba(245, 158, 11, 0.2)' }}>
                  <label style={{ fontSize: '13px', color: '#fbbf24', fontWeight: 'bold' }}>
                    {isElementary ? '🏫 选择小学同步名校期末真卷题源：' : '🏛️ 选择名校教研真题密卷题源：'}
                  </label>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    {(isElementary ? [
                      '北京海淀小学期末名卷',
                      '上海徐汇实验小学真卷',
                      '杭州求是小学达标卷',
                      '南京琅琊路小学同步卷',
                      '全国百强小学期末联考'
                    ] : isHighSchool ? [
                      '新高考全国一卷示范',
                      '华师大附中压轴精选',
                      '江苏南通百校大联考',
                      '成都七中高三模拟卷',
                      '全国重点名校大联考'
                    ] : [
                      '北京海淀名校密卷',
                      '湖北黄冈中考模考',
                      '江苏启东实验真卷',
                      '四川成都七中示范',
                      '全国重点名校联考'
                    ]).map(region => (
                      <button
                        key={region}
                        type="button"
                        onClick={() => setSelectedRegion(region)}
                        style={{
                          padding: '8px 14px',
                          borderRadius: '10px',
                          border: '1px solid',
                          borderColor: selectedRegion === region ? '#f59e0b' : 'rgba(255,255,255,0.08)',
                          background: selectedRegion === region ? 'rgba(245, 158, 11, 0.2)' : 'rgba(255,255,255,0.02)',
                          color: selectedRegion === region ? '#fbbf24' : '#9ca3af',
                          fontSize: '12px',
                          fontWeight: selectedRegion === region ? 'bold' : 'normal',
                          cursor: 'pointer',
                          transition: 'all 0.15s'
                        }}
                      >
                        {region}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {testType === 'unit' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <label style={{ fontSize: '13px', color: '#9ca3af' }}>选择要测试的单元章节：</label>
                  {chaptersLoading ? (
                    <div style={{ padding: '12px', color: '#9ca3af', fontSize: '13px' }}>正在加载课本大纲...</div>
                  ) : chapters.length === 0 ? (
                    <div style={{ padding: '12px', color: '#ef4444', fontSize: '13px', background: 'rgba(239, 68, 68, 0.05)', borderRadius: '8px' }}>
                      ⚠️ 暂无章节，请先去【学习地图】探索课本章节吧！
                    </div>
                  ) : (
                    <select
                      aria-label="选择要测试的单元章节"
                      value={selectedChapterId}
                      onChange={e => setSelectedChapterId(e.target.value)}
                      style={{
                        padding: '12px',
                        background: '#1f2937',
                        border: '1px solid rgba(255,255,255,0.1)',
                        borderRadius: '8px',
                        color: 'white',
                        outline: 'none',
                        cursor: 'pointer'
                      }}
                    >
                      {chapters.map(ch => (
                        <option key={ch.id} value={ch.id}>{ch.name}{ch.difficulty ? ` (${ch.difficulty})` : ''}</option>
                      ))}
                    </select>
                  )}
                </div>
              )}

              {testType === 'custom' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <label style={{ fontSize: '13px', color: '#9ca3af' }}>请输入您想测试的具体知识点（可输入多个）：</label>
                  <textarea
                    aria-label="输入自定义知识点"
                    value={customKnowledgePoints}
                    onChange={e => setCustomKnowledgePoints(e.target.value)}
                    placeholder="例如：一元二次方程、勾股定理的应用..."
                    rows={3}
                    maxLength={500}
                    style={{
                      padding: '12px',
                      background: '#1f2937',
                      border: '1px solid rgba(255,255,255,0.1)',
                      borderRadius: '8px',
                      color: 'white',
                      outline: 'none',
                      resize: 'vertical',
                      fontSize: '13px'
                    }}
                  />
                </div>
              )}
            </div>

            {(() => {
              const guideInfo = getExamGuideAndButtonText();
              return (
                <>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', background: 'rgba(251, 191, 36, 0.04)', padding: '16px', borderRadius: '16px', border: '1px solid rgba(251, 191, 36, 0.1)' }}>
                    <h4 style={{ margin: 0, color: '#fbbf24', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      {guideInfo.title}
                    </h4>
                    <div style={{ margin: 0, fontSize: '12px', color: '#cbd5e1', lineHeight: '1.7' }}>
                      {guideInfo.desc}
                    </div>
                  </div>

                  <button
                    onClick={handleGenerate}
                    aria-label={guideInfo.btnText}
                    disabled={(testType === 'unit' && chapters.length === 0) || (testType === 'custom' && !customKnowledgePoints.trim())}
                    style={{
                      marginTop: 'auto',
                      width: '100%',
                      padding: '14px',
                      borderRadius: '12px',
                      background: 'linear-gradient(135deg, #3b82f6, #8b5cf6)',
                      color: 'white',
                      border: 'none',
                      fontWeight: 'bold',
                      fontSize: '15px',
                      cursor: 'pointer',
                      boxShadow: '0 4px 14px rgba(59, 130, 246, 0.4)',
                      transition: 'transform 0.2s',
                      opacity: ((testType === 'unit' && chapters.length === 0) || (testType === 'custom' && !customKnowledgePoints.trim())) ? 0.5 : 1
                    }}
                    onMouseEnter={e => e.currentTarget.style.transform = 'scale(1.02)'}
                    onMouseLeave={e => e.currentTarget.style.transform = 'scale(1)'}
                  >
                    {guideInfo.btnText}
                  </button>
                </>
              );
            })()}
          </div>
        )}

        {/* 2. 出题动画阶段 */}
        {stage === 'generating' && (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', gap: '16px' }}>
            <div className="spinner" style={{ width: '50px', height: '50px', border: '4px solid rgba(255,255,255,0.1)', borderTopColor: '#3b82f6', borderRadius: '50%' }}></div>
            <div style={{ fontSize: '15px', fontWeight: 'bold', color: '#fbbf24', textAlign: 'center', lineHeight: '1.4' }}>
              {generatingStatus}
            </div>
            <div style={{ fontSize: '12px', color: '#9ca3af' }}>AI 正在高速命制全真试卷与评分细则，通常需 10–30 秒...</div>
            <button
              type="button"
              onClick={handleCancelGenerate}
              style={{
                marginTop: '6px',
                padding: '7px 18px',
                borderRadius: '8px',
                border: '1px solid rgba(148,163,184,0.35)',
                background: 'rgba(148,163,184,0.12)',
                color: '#cbd5e1',
                fontSize: '13px',
                cursor: 'pointer'
              }}
            >
              取消并返回配置
            </button>
          </div>
        )}

        {/* 3. 在线答题阶段 */}
        {stage === 'testing' && paper && (
          <div className="test-content-outer" style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            {/* 全真考场快捷横幅 */}
            <div style={{
              background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.15), rgba(59, 130, 246, 0.15))',
              border: '1px solid rgba(245, 158, 11, 0.3)',
              borderRadius: '14px',
              padding: '12px 14px',
              marginBottom: '14px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '10px',
              boxShadow: '0 4px 12px rgba(0,0,0,0.2)'
            }}>
              <div style={{ minWidth: 0, flex: '1 1 180px' }}>
                <div style={{ fontSize: '13px', fontWeight: 'bold', color: '#fbbf24', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  {isHighSchool ? '🎯 新高考全真沉浸考场已就绪' : (isElementary ? '🏫 小学全真沉浸考场已就绪' : '🏛️ 中考/名校全真沉浸考场已就绪')}
                </div>
                <div style={{ fontSize: '11px', color: '#9ca3af', marginTop: '2px' }}>
                  支持全屏防干扰、规范倒计时提醒、浮动交互答题卡与演算草稿纸
                </div>
              </div>
              <button
                onClick={() => setShowExamRoom(true)}
                style={{
                  background: 'linear-gradient(135deg, #f59e0b, #d97706)',
                  color: 'white',
                  border: 'none',
                  borderRadius: '10px',
                  padding: '8px 16px',
                  fontSize: '12px',
                  fontWeight: 'bold',
                  cursor: 'pointer',
                  boxShadow: '0 2px 8px rgba(245, 158, 11, 0.4)',
                  whiteSpace: 'nowrap',
                  flexShrink: 0
                }}
              >
                🚀 进入全真考场
              </button>
            </div>

            <div className="test-content-inner" style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden', paddingRight: '4px', display: 'flex', flexDirection: 'column', gap: '20px', minWidth: 0 }}>
              {paper?.isFallback && (
                <div style={{
                  padding: '10px 14px',
                  borderRadius: '10px',
                  background: 'rgba(245, 158, 11, 0.14)',
                  border: '1px solid rgba(245, 158, 11, 0.45)',
                  color: '#fde68a',
                  fontSize: '12px',
                  lineHeight: 1.5
                }}>
                  ⚡ 当前云端实时组卷繁忙，已自动为您切换为本学段权威真题库保底组卷（题目与分值均已校准），可放心作答，稍后也可重新生成 AI 定制新卷。
                </div>
              )}

              {questionBlocks.map((block, bIdx) => {
                const getBlockTitle = (type) => {
                  switch(type) {
                    case 'choice': return '选择题';
                    case 'multi_choice': return '多项选择题';
                    case 'judgment': return '判断题';
                    case 'blank': return '填空题';
                    case 'essay': return '解答/作图/应用题';
                    default: return '解答题';
                  }
                };
                
                return (
                  <div key={block.id} style={{ minWidth: 0 }}>
                    <h3 style={{ margin: '0 0 12px 0', fontSize: '14px', color: '#fbbf24', borderLeft: '4px solid #3b82f6', paddingLeft: '8px', overflowWrap: 'anywhere' }}>
                      {getBlockTitle(block.type)}（共 {block.questions.length} 题，共 {block.score} 分）
                    </h3>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', minWidth: 0 }}>
                      {block.questions.map((q) => {
                        const isMulti = isMultiChoiceQuestion(q);
                        return (
                        <div key={q.id} style={{ background: 'rgba(255, 255, 255, 0.03)', padding: '14px', borderRadius: '16px', border: '1px solid rgba(255, 255, 255, 0.08)', minWidth: 0, overflow: 'hidden' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', gap: '8px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <span style={{ fontSize: '13px', color: '#f3f4f6', fontWeight: 'bold' }}>
                                第 {q.id} 题{isMulti ? '（多选）' : ''}
                              </span>
                              {['1', '2', '3'].includes(rawGrade) && (
                                <button
                                  type="button"
                                  onClick={() => playTTS(`${q.question}。${Array.isArray(q.options) ? q.options.join('。') : ''}`, currentGrade)}
                                  title="语音读题"
                                  style={{
                                    padding: '2px 8px',
                                    borderRadius: '10px',
                                    border: '1px solid rgba(96, 165, 250, 0.45)',
                                    background: 'rgba(59, 130, 246, 0.16)',
                                    color: '#60a5fa',
                                    fontSize: '11px',
                                    cursor: 'pointer',
                                    whiteSpace: 'nowrap'
                                  }}
                                >
                                  🔊 读题
                                </button>
                              )}
                            </div>
                            <span style={{ background: 'rgba(59, 130, 246, 0.15)', color: '#60a5fa', padding: '2px 8px', borderRadius: '8px', fontSize: '11px', fontWeight: 'bold', flexShrink: 0 }}>
                              {parseQuestionScore(q) || 5} 分
                            </span>
                          </div>
                          <div style={{ fontSize: '13px', color: '#f3f4f6', lineHeight: '1.6', marginBottom: '12px', minWidth: 0 }}>
                            {renderQuestionText(q.question)}
                          </div>
                          
                          {(block.type === 'choice' || block.type === 'multi_choice') && (
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '8px', minWidth: 0 }}>
                              {q.options && q.options.map(opt => {
                                const optLetter = opt.trim().charAt(0).toUpperCase();
                                const currentVal = String(answers[q.id] || '').toUpperCase();
                                const isSelected = isMulti ? currentVal.includes(optLetter) : currentVal === optLetter;
                                const handlePick = () => {
                                  setAnswers(prev => {
                                    if (!isMulti) return { ...prev, [q.id]: optLetter };
                                    const cur = new Set(String(prev[q.id] || '').toUpperCase().match(/[A-D]/g) || []);
                                    if (cur.has(optLetter)) cur.delete(optLetter);
                                    else cur.add(optLetter);
                                    return { ...prev, [q.id]: Array.from(cur).sort().join('') };
                                  });
                                };
                                return (
                                  <button
                                    key={opt}
                                    type="button"
                                    onClick={handlePick}
                                    aria-label={`选择 ${optLetter}`}
                                    aria-pressed={isSelected}
                                    style={{
                                      textAlign: 'left',
                                      padding: '10px 12px',
                                      borderRadius: '8px',
                                      border: '1px solid',
                                      borderColor: isSelected ? '#3b82f6' : 'rgba(255,255,255,0.1)',
                                      background: isSelected ? 'rgba(59, 130, 246, 0.16)' : 'rgba(255,255,255,0.02)',
                                      color: isSelected ? '#93c5fd' : '#e5e7eb',
                                      cursor: 'pointer',
                                      fontSize: '13px',
                                      transition: 'all 0.15s',
                                      maxWidth: '100%',
                                      overflowX: 'auto'
                                    }}
                                  >
                                    {renderQuestionText(opt)}
                                  </button>
                                );
                              })}
                            </div>
                          )}

                          {block.type === 'judgment' && (
                            <div style={{ display: 'flex', gap: '12px' }}>
                              {['√', '×'].map(opt => {
                                const isSelected = answers[q.id] === opt;
                                return (
                                  <button
                                    key={opt}
                                    type="button"
                                    aria-pressed={isSelected}
                                    onClick={() => setAnswers(prev => ({ ...prev, [q.id]: opt }))}
                                    style={{
                                      flex: 1,
                                      padding: '10px 14px',
                                      borderRadius: '8px',
                                      border: '1px solid',
                                      borderColor: isSelected ? '#3b82f6' : 'rgba(255,255,255,0.06)',
                                      background: isSelected ? 'rgba(59, 130, 246, 0.1)' : 'rgba(255,255,255,0.01)',
                                      color: isSelected ? (opt === '√' ? '#10b981' : '#ef4444') : '#d1d5db',
                                      cursor: 'pointer',
                                      fontSize: '16px',
                                      fontWeight: 'bold',
                                      transition: 'all 0.15s'
                                    }}
                                  >
                                    {opt}
                                  </button>
                                );
                              })}
                            </div>
                          )}

                          {block.type === 'blank' && (
                            <input
                              type="text"
                              aria-label={`填空题 ${q.id} 答案`}
                              placeholder="在此处填写填空题最终答案"
                              value={answers[q.id] || ''}
                              onChange={e => setAnswers(prev => ({ ...prev, [q.id]: e.target.value }))}
                              style={{
                                width: '100%',
                                padding: '12px 14px',
                                borderRadius: '8px',
                                border: '1px solid rgba(255,255,255,0.1)',
                                background: '#1f2937',
                                color: '#f9fafb',
                                fontSize: '13px',
                                boxSizing: 'border-box',
                                outline: 'none'
                              }}
                            />
                          )}

                          {block.type === 'essay' && (
                            <textarea
                              aria-label={`解答题 ${q.id} 答案`}
                              placeholder="在此处写下你的解答过程、分析思路或作文..."
                              value={answers[q.id] || ''}
                              onChange={e => setAnswers(prev => ({ ...prev, [q.id]: e.target.value }))}
                              rows={5}
                              style={{
                                width: '100%',
                                padding: '12px 14px',
                                borderRadius: '8px',
                                border: '1px solid rgba(255,255,255,0.1)',
                                background: '#1f2937',
                                color: '#f9fafb',
                                fontSize: '13px',
                                resize: 'vertical',
                                boxSizing: 'border-box',
                                outline: 'none'
                              }}
                            />
                          )}
                        </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => handleSubmitTest()}
              aria-label="提交测试卷"
              className="no-print"
              style={{
                marginTop: '16px',
                width: '100%',
                padding: '14px',
                borderRadius: '12px',
                background: 'linear-gradient(135deg, #10b981, #059669)',
                color: 'white',
                border: 'none',
                fontWeight: 'bold',
                fontSize: '15px',
                cursor: 'pointer',
                boxShadow: '0 4px 14px rgba(16, 185, 129, 0.4)',
                transition: 'transform 0.2s'
              }}
              onMouseEnter={e => e.currentTarget.style.transform = 'scale(1.02)'}
              onMouseLeave={e => e.currentTarget.style.transform = 'scale(1)'}
            >
              🎓 提交测试卷
            </button>
          </div>
        )}

        {/* 4. 批改动画阶段 */}
        {stage === 'grading' && (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', gap: '16px' }}>
            <div className="spinner" style={{ width: '50px', height: '50px', border: '4px solid rgba(255,255,255,0.1)', borderTopColor: '#10b981', borderRadius: '50%' }}></div>
            <div style={{ fontSize: '15px', fontWeight: 'bold', color: '#10b981', textAlign: 'center' }}>
              {gradingStatus}
            </div>
            <div style={{ fontSize: '12px', color: '#9ca3af' }}>AI 阅卷老师正在逐道题检查答案并分析扣分依据，需 15-20 秒。</div>
          </div>
        )}

        {/* 5. 测试报告阶段 */}
        {stage === 'report' && report && (
          <div className="test-content-outer" style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            <div className="test-content-inner" style={{ flex: 1, overflowY: 'auto', paddingRight: '6px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
              
              {/* 5.1 成绩卡片 */}
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '20px',
                background: getScoreRating(report.score).bg,
                padding: '20px',
                borderRadius: '20px',
                border: `1px solid ${getScoreRating(report.score).color}33`
              }}>
                <div style={{
                  width: '95px',
                  height: '95px',
                  borderRadius: '50%',
                  background: 'rgba(0,0,0,0.3)',
                  border: `3px solid ${getScoreRating(report.score).color}`,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'center',
                  alignItems: 'center',
                  boxShadow: `0 0 15px ${getScoreRating(report.score).color}22`
                }}>
                  <span style={{ fontSize: '28px', fontWeight: 'bold', color: getScoreRating(report.score).color, lineHeight: 1 }}>
                    {report.score}
                  </span>
                  <span style={{ fontSize: '11px', color: '#9ca3af', marginTop: '2px' }}>分</span>
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px', flexWrap: 'wrap' }}>
                    <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 'bold', color: '#f3f4f6' }}>
                      {currentProfile?.name || '同学'} 的 {report.totalMaxScore || paperActualTotal || (isElementary ? 100 : 150)}分制 测评报告
                    </h3>
                    <span style={{ background: getScoreRating(report.score).color, color: 'white', fontSize: '10px', padding: '1px 6px', borderRadius: '6px', fontWeight: 'bold' }}>
                      {getScoreRating(report.score).label}
                    </span>
                  </div>
                  <p style={{ margin: 0, fontSize: '13px', color: '#d1d5db', lineHeight: '1.6', fontStyle: 'italic' }}>
                    “ {report.overallComment} ”
                  </p>
                </div>
              </div>

              {/* 5.2 逐题对比明细 */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <h4 style={{ margin: '4px 0 0 0', fontSize: '14px', color: '#fbbf24', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  🔍 试卷逐题分析明细：
                </h4>
                
                {report.results.map((r, idx) => {
                  const isCorrect = r.score === r.maxScore;
                  const isZero = r.score === 0;
                  const isPartial = !isCorrect && !isZero;
                  
                  return (
                    <div key={r.id} style={{
                      background: '#1e293b',
                      padding: '16px',
                      borderRadius: '16px',
                      border: '1px solid #334155',
                      position: 'relative',
                      color: '#f1f5f9'
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                        <span style={{ fontSize: '12px', color: '#cbd5e1', fontWeight: 'bold' }}>
                          第 {idx + 1} 题 ({r.type === 'choice' ? '选择题' : r.type === 'multi_choice' ? '多选题' : r.type === 'blank' ? '填空题' : '解答题'})
                        </span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span style={{
                            color: isCorrect ? '#10b981' : isPartial ? '#3b82f6' : '#ef4444',
                            fontSize: '12px',
                            fontWeight: 'bold',
                            background: isCorrect ? 'rgba(16,185,129,0.1)' : isPartial ? 'rgba(59,130,246,0.1)' : 'rgba(239,68,68,0.1)',
                            padding: '2px 8px',
                            borderRadius: '8px'
                          }}>
                            {isCorrect ? '✅ 正确' : isPartial ? '⚠️ 部分给分' : '❌ 错误'} ({r.score}/{r.maxScore}分)
                          </span>
                          {!isCorrect && (
                            <button
                              onClick={() => handleMarkMistake(r)}
                              className="no-print"
                              aria-label={markedMistakes[r.id] ? '错题已入本' : '将该错题收入错题本'}
                              disabled={markedMistakes[r.id]}
                              style={{
                                border: 'none',
                                background: markedMistakes[r.id] ? 'rgba(255,255,255,0.05)' : 'rgba(239,68,68,0.15)',
                                color: markedMistakes[r.id] ? '#6b7280' : '#f87171',
                                fontSize: '11px',
                                padding: '2px 8px',
                                borderRadius: '8px',
                                cursor: markedMistakes[r.id] ? 'default' : 'pointer',
                                transition: 'all 0.15s'
                              }}
                            >
                              {markedMistakes[r.id] ? '已收录' : '🚩 错题入本'}
                            </button>
                          )}
                        </div>
                      </div>

                      {/* 题目文本 */}
                      <div style={{ margin: '0 0 10px 0', fontSize: '13px', color: '#f3f4f6', lineHeight: '1.5' }}>
                        {renderQuestionText(r.question)}
                      </div>

                      {/* 答题情况 */}
                      <div style={{ background: 'rgba(0,0,0,0.2)', padding: '10px', borderRadius: '8px', marginBottom: '10px', fontSize: '12px' }}>
                        <div style={{ marginBottom: '4px' }}>
                          <span style={{ color: '#9ca3af' }}>我的答卷：</span>
                          <span style={{ color: isCorrect ? '#10b981' : '#f87171', fontWeight: 'bold', whiteSpace: 'pre-wrap' }}>
                            {r.studentAnswer || '（空）'}
                          </span>
                        </div>
                        <div>
                          <span style={{ color: '#9ca3af' }}>标准解答：</span>
                          <div style={{ color: '#10b981', fontWeight: 'bold', marginTop: '4px' }}>
                            {renderQuestionText(r.standardAnswer)}
                          </div>
                        </div>
                      </div>

                      {/* 评语 */}
                      <div style={{ fontSize: '12px', color: '#60a5fa', marginBottom: '8px', background: 'rgba(59, 130, 246, 0.05)', padding: '8px 10px', borderRadius: '8px', borderLeft: '3px solid #3b82f6' }}>
                        💬 <b>阅卷简评：</b>{r.comment}
                      </div>

                      {/* 步骤采分点细拆 (兼容对象与字符串两种格式，按学段自适应标题) */}
                      {r.step_breakdown && (
                        <div style={{
                          margin: '8px 0',
                          padding: '10px 12px',
                          borderRadius: '10px',
                          background: 'rgba(245, 158, 11, 0.04)',
                          border: '1px solid rgba(245, 158, 11, 0.18)',
                          fontSize: '12px'
                        }}>
                          <div style={{ fontWeight: 'bold', color: '#fbbf24', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                            ⚖️ {isHighSchool ? '新高考级步骤采分诊断明细（步步把关）：' : (isElementary ? '小学规范步骤诊断明细：' : '中考级步骤采分诊断明细（步步把关）：')}
                          </div>
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '8px' }}>
                            {[
                              { key: 'concept', label: '📌 概念公式与立意', color: '#60a5fa' },
                              { key: 'deduction', label: '⚙️ 逻辑推理推导', color: '#a78bfa' },
                              { key: 'conclusion', label: '🎯 结果结论与表达', color: '#34d399' }
                            ].map(({ key, label, color }) => {
                              const item = r.step_breakdown[key];
                              if (!item) return null;
                              const isObj = typeof item === 'object';
                              const scoreText = isObj && typeof item.score === 'number' && typeof item.maxScore === 'number'
                                ? `${item.score}/${item.maxScore}分`
                                : '';
                              const commentText = isObj ? (item.comment || '') : String(item);
                              return (
                                <div key={key} style={{ background: 'rgba(0,0,0,0.25)', padding: '8px', borderRadius: '8px' }}>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', color, fontWeight: 'bold', marginBottom: '2px' }}>
                                    <span>{label}</span>
                                    {scoreText && <span>{scoreText}</span>}
                                  </div>
                                  <div style={{ fontSize: '11px', color: '#cbd5e1' }}>{commentText}</div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* 详细解析 */}
                      <div style={{ fontSize: '12px', color: '#e2e8f0', background: 'rgba(15, 23, 42, 0.72)', padding: '10px', borderRadius: '8px', border: '1px solid #334155' }}>
                        💡 <b>解题步骤及解析：</b>
                        <div style={{ marginTop: '4px', color: '#e2e8f0' }}>
                          {renderQuestionText(r.explanation)}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <button
               onClick={() => setStage('setup')}
               aria-label="重新测评"
               className="no-print"
              style={{
                marginTop: '16px',
                width: '100%',
                padding: '14px',
                borderRadius: '12px',
                background: 'rgba(255, 255, 255, 0.08)',
                color: 'white',
                border: '1px solid rgba(255,255,255,0.1)',
                fontWeight: 'bold',
                fontSize: '15px',
                cursor: 'pointer',
                transition: 'background 0.2s'
              }}
              onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.15)'}
              onMouseLeave={e => e.currentTarget.style.background = 'rgba(255,255,255,0.08)'}
            >
              🔄 重新开启测试
            </button>
          </div>
        )}
      </div>

      {/* 沉浸式中考模考全屏考场 */}
      {showExamRoom && paper && (
        <ExamRoomModal
          isOpen={showExamRoom}
          onClose={() => setShowExamRoom(false)}
          paper={paper}
          answers={answers}
          onAnswerChange={(qId, val) => setAnswers(prev => ({ ...prev, [qId]: val }))}
          onSubmitExam={(submittedAnswers) => {
            setShowExamRoom(false);
            if (submittedAnswers) setAnswers(submittedAnswers);
            handleSubmitTest(submittedAnswers);
          }}
          onSubmit={(submittedAnswers) => {
            setShowExamRoom(false);
            if (submittedAnswers) setAnswers(submittedAnswers);
            handleSubmitTest(submittedAnswers);
          }}
          onOpenScratchpad={() => setShowExamScratchpad(true)}
          durationMinutes={paper?.duration || (isElementary ? (['1', '2', '3'].includes(rawGrade) ? 40 : 60) : (isHighSchool ? 120 : 90))}
        />
      )}

      {/* 考场内嵌演练草稿纸（传入安全 onSendToTutor 防止未定义回调触发 TypeError 崩溃） */}
      <ScratchpadModal
        isOpen={showExamScratchpad}
        onClose={() => setShowExamScratchpad(false)}
        onSendToTutor={() => {
          alert('✅ 草稿演算已保存！考场模式请先在答卷框录入答案，交卷后可在错题本中请名师批改草稿。');
          setShowExamScratchpad(false);
        }}
      />
    </div>
  );
}
