import React, { useState, useRef } from 'react';
import { authFetch } from '../store/useStore';
import { compressImage, convertHeicFileIfNeeded } from '../utils/image';
import useModalBehavior from '../hooks/useModalBehavior';

/**
 * 纯 SVG 五维阅卷雷达图（自适应 360px 窄屏与深/浅/墨水屏三态，名副其实的“五维雷达诊断”）
 */
function EssayRadarChart({ dimensions = {} }) {
  const keys = ['depth', 'structure', 'rhetoric', 'emotion', 'standards'];
  const defaultLabels = { depth: '立意深度', structure: '结构脉络', rhetoric: '词句文采', emotion: '情感真实', standards: '书写规范' };
  const items = keys.map((k) => {
    const dim = dimensions?.[k] || {};
    const score = Math.max(0, Math.min(10, Number(dim.score) || 0));
    return { key: k, label: dim.label || defaultLabels[k], score };
  });
  const cx = 140;
  const cy = 122;
  const maxR = 78;
  const angleAt = (i) => (-Math.PI / 2) + (i * 2 * Math.PI) / 5;
  const pointAt = (i, r) => `${(cx + r * Math.cos(angleAt(i))).toFixed(1)},${(cy + r * Math.sin(angleAt(i))).toFixed(1)}`;
  const levels = [0.25, 0.5, 0.75, 1];
  const scorePolygon = items.map((it, i) => pointAt(i, (it.score / 10) * maxR)).join(' ');

  return (
    <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '12px' }}>
      <svg
        viewBox="0 0 280 246"
        role="img"
        aria-label="作文五维阅卷雷达图"
        style={{ width: '100%', maxWidth: '280px', height: 'auto', display: 'block' }}
      >
        {levels.map((lv) => (
          <polygon
            key={lv}
            points={items.map((_, i) => pointAt(i, maxR * lv)).join(' ')}
            fill="none"
            stroke="#cbd5e1"
            strokeWidth={lv === 1 ? '1.4' : '1'}
            strokeDasharray={lv === 1 ? undefined : '3 3'}
          />
        ))}
        {items.map((_, i) => {
          const [x2, y2] = pointAt(i, maxR).split(',');
          return <line key={`axis-${i}`} x1={cx} y1={cy} x2={x2} y2={y2} stroke="#cbd5e1" strokeWidth="1" />;
        })}
        <polygon
          points={scorePolygon}
          fill="rgba(217, 119, 6, 0.24)"
          stroke="#b45309"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        {items.map((it, i) => {
          const [px, py] = pointAt(i, (it.score / 10) * maxR).split(',');
          const lx = cx + (maxR + 28) * Math.cos(angleAt(i));
          const ly = cy + (maxR + 22) * Math.sin(angleAt(i));
          return (
            <g key={it.key}>
              <circle cx={px} cy={py} r="4" fill="#b45309" stroke="#ffffff" strokeWidth="1.5" />
              <text
                x={lx}
                y={ly}
                textAnchor="middle"
                dominantBaseline="middle"
                fill="#1e293b"
                fontSize="11.5"
                fontWeight="700"
              >
                {it.label}
              </text>
              <text
                x={lx}
                y={ly + 13}
                textAnchor="middle"
                dominantBaseline="middle"
                fill="#b45309"
                fontSize="11"
                fontWeight="800"
              >
                {it.score}/10
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
/**
 * EssayUpgraderModal
 * 中高考作文全维度名师精批与逐句升格台 (对标作业帮 / 豆包作文精批)
 * 
 * 核心特性：
 * 1. 中高考五维雷达专业阅卷标准（立意/结构/文采/情感/规范）
 * 2. 逐句原句 vs 名师润色升格句对比，拆解提分修辞技巧与白描手法
 * 3. 一键带入私教课堂向特级名师请教
 */
function parseGradeNumber(g) {
  if (!g) return 7;
  if (typeof g === 'number') return g;
  const s = String(g).trim();
  const startDigit = s.match(/^(\d+)/);
  if (startDigit) return parseInt(startDigit[1], 10);
  if (s.includes('高一') || s.includes('高1') || s.includes('高中一年级')) return 10;
  if (s.includes('高二') || s.includes('高2') || s.includes('高中二年级')) return 11;
  if (s.includes('高三') || s.includes('高3') || s.includes('高中三年级')) return 12;
  if (s.includes('七年级') || s.includes('初一') || s.includes('初中一年级')) return 7;
  if (s.includes('八年级') || s.includes('初二') || s.includes('初中二年级')) return 8;
  if (s.includes('九年级') || s.includes('初三') || s.includes('初中三年级')) return 9;
  const cnNums = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
  const cnMatch = s.match(/([一二三四五六七八九])年级/);
  if (cnMatch) {
    const idx = cnNums.indexOf(cnMatch[1]);
    if (idx !== -1) return idx;
  }
  const anyDigit = s.match(/(\d+)/);
  if (anyDigit) return parseInt(anyDigit[1], 10);
  return 7;
}

export default function EssayUpgraderModal({
  isOpen,
  onClose,
  currentGrade,
  onApplyToChat,
  onOpenSettings
}) {
  const [title, setTitle] = useState('');
  const [promptTheme, setPromptTheme] = useState('');
  const [pictureDataUrl, setPictureDataUrl] = useState('');
  const [content, setContent] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isOcrLoading, setIsOcrLoading] = useState(false);
  const [ocrStatusMsg, setOcrStatusMsg] = useState('');
  const [report, setReport] = useState(null);
  const [fallbackNotice, setFallbackNotice] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const ocrGalleryInputRef = useRef(null);
  const ocrCameraInputRef = useRef(null);
  useModalBehavior(isOpen, onClose, {
    label: 'AI 作文五维阅卷批改台',
    beforeClose: () => {
      if (isLoading || isOcrLoading) return false;
      if (!report && String(content || '').trim().length >= 50 && typeof window !== 'undefined' && typeof window.confirm === 'function') {
        return window.confirm('您已输入较长作文草稿尚未提交批改，确定要退出作文批改台吗？');
      }
      return true;
    }
  });

  // 切换年级时自动清空旧学段批改报告与示例，杜绝跨学段穿帮
  React.useEffect(() => {
    setReport(null);
    setFallbackNotice('');
    setErrorMsg('');
    setPictureDataUrl('');
  }, [currentGrade]);

  const hasExplicitGrade = currentGrade !== undefined && currentGrade !== null && String(currentGrade).trim() !== '';
  const rawGrade = parseGradeNumber(currentGrade || '7_up');
  const isPrimaryLower = hasExplicitGrade && rawGrade <= 3;
  const isPrimaryUpper = hasExplicitGrade && rawGrade >= 4 && rawGrade <= 6;
  const isHighSchool = hasExplicitGrade && rawGrade >= 10;

  if (!isOpen) return null;

  const handlePictureUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorMsg('请上传常见图片格式（JPG/PNG/WebP）');
      return;
    }
    try {
      // 自动压缩大图至 <=1400px 保障体积 <300KB，避免触发服务端 JSON 请求体大小限制（HTTP 413）
      const compressed = await compressImage(file, 1400, 1400, 0.82);
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setPictureDataUrl(reader.result);
          setErrorMsg('');
        }
      };
      reader.readAsDataURL(compressed || file);
    } catch {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setPictureDataUrl(reader.result);
          setErrorMsg('');
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleHandwritingOcrUpload = async (e) => {
    const rawFile = e.target.files?.[0];
    if (e.target) e.target.value = '';
    if (!rawFile || isOcrLoading) return;
    setErrorMsg('');
    setOcrStatusMsg('');
    setIsOcrLoading(true);
    try {
      const normalized = await convertHeicFileIfNeeded(rawFile, 0.88);
      const compressed = await compressImage(normalized, 1600, 1600, 0.86);
      const fd = new FormData();
      fd.append('image', compressed || normalized);
      const preferredModel = localStorage.getItem('ai_tutor_chat_model') || '';
      if (preferredModel.trim()) fd.append('model', preferredModel.trim());

      const res = await authFetch('/api/essay/ocr-handwriting', {
        method: 'POST',
        body: fd
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.success && json.data?.content) {
        const ocrTitle = String(json.data.title || '').trim();
        const ocrContent = String(json.data.content || '').trim();
        if (ocrTitle && !title.trim()) {
          setTitle(ocrTitle);
        }
        const hadExisting = Boolean(content.trim());
        setContent(prev => (prev.trim() ? `${prev.trim()}\n\n${ocrContent}` : ocrContent));
        setOcrStatusMsg(
          hadExisting
            ? `✅ 已追加第 2 页手写内容（+${ocrContent.length} 字），请核对无误后点击开始精批`
            : `✅ 已识别手写作文（${ocrContent.length} 字），若作文超过 1 页可继续点击追加下一页`
        );
      } else {
        setErrorMsg(json.error || `手写作文识字失败 (${res.status})，请光线充足正对重拍或手动粘贴正文`);
      }
    } catch (err) {
      setErrorMsg(err?.message || '手写作文识字网络波动，请稍后重试');
    } finally {
      setIsOcrLoading(false);
    }
  };

  const handleLoadSample = () => {
    if (isPrimaryLower) {
      setTitle('可爱的小花猫');
      setContent(`星期天上午，阳光暖洋洋地照进客厅，我家来了一只可爱的小花猫。它浑身雪白雪白的，头顶上竖着一对尖尖的小耳朵，圆溜溜的大眼睛像两颗亮晶晶的绿宝石。

它走起路来悄悄的，一点声音也没有。我轻轻拿来一盘香喷喷的小鱼干放在地上，小花猫先凑过来闻了闻，接着蹦蹦跳跳地低头大口吃起来，吃得津津有味。

吃完以后，它用软乎乎的小脑袋蹭了蹭我的裤脚，还朝我“喵喵”地叫了两声，好像在开心地说：“谢谢你，小主人！”看着它可爱的样子，我心里别提多欢喜了！`);
    } else if (isPrimaryUpper) {
      setTitle('一次难忘的劳动');
      setContent(`周五下午，微风拂面，暖阳洒在校园一角的“开心小农场”里。老师带领我们班开展了一次松土种菜实践课，大家都兴奋极了。

刚走进菜地，我就看到泥土又干又硬。我和同桌小明分好工：他挥舞着小铁锹卖力地翻土，额头上很快沁出细密的汗珠；我蹲下身，把大土块轻轻拍碎，再小心翼翼地捧起一棵棵嫩绿的青菜苗，放进挖好的小坑里，扶正根部、细心盖上松软的泥土。

接着，我拎起装满清水的洒水壶，沿着菜垄慢慢浇水。清凉的水珠顺着菜叶滚落，小菜苗仿佛喝饱了水，瞬间精神抖擞地挺直了腰板。虽然我的裤脚沾满了泥点，双手也酸酸的，但看着眼前一排排整齐鲜活的小绿苗，大家相视一笑，心里比吃了蜜还甜。

这次劳动让我真切体会到，每一份收获背后都离不开辛勤的汗水，也让我更加懂得珍惜盘中餐。`);
    } else if (isHighSchool) {
      setTitle('执实干之笔，答时代之问');
      setContent(`立于百年未有之大变局与新一轮科技革命的交汇点，时代的考卷正铺展在当代青年面前。面对日新月异的技术浪潮与纷繁复杂的现实挑战，青年一代既不可做凌空蹈虚的清谈客，也不能沦为随波逐流的旁观者，而应当以清醒的思辨立心，以脚踏实地的实干作答。

仰望星空赋予我们前行的航向，但唯有躬身实践才能把理想锻造成现实的丰碑。回望中国现代化进程，从敦煌戈壁深处“择一事终一生”守护莫高窟的樊锦诗，到天眼工程团队在贵州深山二十余载默默攻坚的科研工作者，再到今天无数奔走在芯片研发一线与乡村振兴田野的年轻面孔，他们无一不是把个人志趣融入国家发展坐标，在日复一日的枯燥钻研中破茧成蝶。正如古人所言：“道虽迩，不行不至；事虽小，不为不成。”脱离实干的宏图终究是空中楼阁，唯有将每一次微小的积累汇聚成江海，方能在风浪中行稳致远。

当然，我们所倡导的实干绝非盲目低头的机械重复，而是与独立思辨、创新求变深度融合的理性躬行。在人工智能加速迭代的今天，工具效率空前提升，但真正不可替代的，仍是人类提出真问题的敏锐洞察、守护公共善的人文温度以及敢于突破陈规的原创勇气。倘若只知埋头拉车而不抬头看路，便容易在陈旧范式中内耗；倘若只有宏大叙事而缺乏落地韧劲，再漂亮的蓝图也会在推诿与空谈中褪色。唯有既怀“板凳要坐十年冷”的定力，又具“苟日新，日日新”的革新意识，青年才能驾驭时代工具，而非被算法与浮躁裹挟。

更进一步看，实干精神的价值，还在于把小我的成长稳稳锚定在社会需求与民生福祉之中。当代青年面临多元选择与激烈竞争，偶尔的迷茫与内卷焦虑在所难免，但走出精神内耗最有效的钥匙，恰恰是停止无休止的自我消耗，投身于一件具体而微的创造之中——或是在实验室里反复校正一组误差，或是在社区调研中倾听一段真实民声，或是在基层岗位上解决一个棘手难题。当双手沾满泥土与粉笔灰，心底便会生出踏实笃定的力量，个体生命也在服务他人的过程中获得了超越功利的厚重质感。

风好正是扬帆时，奋楫逐浪天地宽。作为新时代高中生，我们不必等待惊天动地的舞台，把眼前每一道难题推演透彻、把每一次社会观察沉淀为独立思考、把每一份微小责任落到实处，便是最扎实的人生起笔。让我们执实干之笔、蘸思辨之墨，在服务家国与成就自我的双向奔赴中，写下无愧于时代的青春答卷。`);
    } else {
      setTitle('阳光总在风雨后');
      setContent(`那年深秋，阴云低垂，凉风卷着枯黄的梧桐叶在教学楼前打着旋儿。我独自坐在空荡荡的教室角落里，盯着期中数学卷面上刺眼的红叉，手里的草稿纸早已被揉得皱巴巴的，心里仿佛压着一块沉甸甸的石头。

这半个学期，我自以为每天刷了不少题，却总在压轴题的最后一步功亏一篑。望着窗外渐渐暗下来的天色，挫败感如潮水般涌上心头，眼眶也忍不住微微发烫。我把试卷折了又折，甚至开始怀疑自己是不是根本不适合学理科。

推门声轻轻打破了寂静。班主任王老师走了进来，没有严厉的责备，只是拉过一把椅子坐在我身旁，递来一杯温热的水，温和地笑道：“刚才看你盯着最后一道几何题看了快二十分钟，说说看，卡在哪一步了？”

听着老师平静的话语，我紧绷的肩膀松弛了下来，一五一十说出了自己的困惑。王老师没有直接写答案，而是拿起铅笔在图形的中点处轻轻画了一条辅助线：“你看，题目并没有变难，只是我们把旧知识点拆散了。先找清错因，把这一类母题吃透，比盲目刷十张卷子更管用。”

那天晚上回到家，我重新翻开错题本，一笔一画梳理每道错题的思维断层，把移项变号和辅助线构造规律重新推演了三遍。窗外不知何时雨过天晴，一缕清亮的月光洒在书桌上。

一个月后的阶段测验，我再次遇到了相似的动点综合题。这一次，我没有慌乱，深吸一口气顺着清晰的思路稳稳写下每一步推导。发卷那天，阳光透过梧桐树叶洒下温暖斑驳的光影，我看着右上角鲜红的进步分数，忽然明白：每一次跌倒都不是终点，而是校准方向、积蓄力量的起点。只要不轻言放弃，风雨过后，总会迎来属于自己的灿烂晴空。`);
    }
    setErrorMsg('');
  };

  const handleEvaluate = async () => {
    if (!content.trim() || content.trim().length < 20) {
      setErrorMsg('请至少输入 20 字以上的作文内容，以便名师深入批阅！');
      return;
    }
    setErrorMsg('');
    setIsLoading(true);

    try {
      const res = await authFetch('/api/essay/grade-and-upgrade', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim() || '未命题',
          prompt_theme: promptTheme.trim() || undefined,
          image_base64: isPrimaryLower && pictureDataUrl ? pictureDataUrl : undefined,
          content: content.trim(),
          grade: currentGrade
        })
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setReport(data.data);
        setFallbackNotice(data.isFallback ? (data.fallbackNotice || '当前为本地基础维度参考评估，配置有效 AI 密钥后可开启名师深度精批。') : '');
      } else if (res.status === 413) {
        setErrorMsg('图片体积过大，请换一张清晰的裁剪图或缩小图片后重试。');
      } else {
        setErrorMsg(data.error || `作文批阅失败 (${res.status})，请稍后重试`);
      }
    } catch (e) {
      setErrorMsg('网络请求超时，请检查服务连接');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendToChat = () => {
    if (!report) return;
    const stagePlatform = isPrimaryLower ? '小学写话精批台' : (isPrimaryUpper ? '小学习作精批台' : '作文精批台');
    let followUpQuestion = '请问老师，在考场高压下写记叙文时，我怎样才能快速抓住动词和环境细节，把平铺直叙的段落升华为能打动阅卷老师的高分金句？';
    if (isPrimaryLower) {
      followUpQuestion = '请问老师，我怎样才能把生活里的观察写得更生动、更有童趣呀？';
    } else if (isPrimaryUpper) {
      followUpQuestion = '请问老师，我在写记叙文时，怎样才能把人物的动作和心理细节写得像电影慢镜头一样生动？';
    } else if (isHighSchool) {
      followUpQuestion = '请问老师，在写高考思辨议论文时，如何强化驳论与破立结合，使文章立意更深邃宏阔？';
    }

    const text = `老师，我在${stagePlatform}上批改了我的作文《${title || '未命题'}》：\n` +
      `名师诊断总分：【${report.total_score} / ${report.max_score}分】（${report.grade_level_label}）。\n` +
      `其中五维诊断中我的【词句文采】评分为 ${report.dimensions?.rhetoric?.score || 8} 分。\n` +
      `名师给我的升格建议是：“${report.suggestions?.[0] || '强化细节白描'}”。\n` +
      followUpQuestion;
    onApplyToChat && onApplyToChat(text);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="作文五维精批升格台"
      onClick={(e) => { if (e.target === e.currentTarget && onClose) onClose(); }}
      style={{
        position: 'fixed', inset: 0, width: '100%', height: '100dvh',
        background: 'rgba(15, 23, 42, 0.88)', backdropFilter: 'blur(10px)',
        display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1300,
        padding: '12px', paddingBottom: 'max(12px, env(safe-area-inset-bottom))', boxSizing: 'border-box'
      }}
    >
      <div className="essay-modal-card" style={{
        background: '#ffffff', borderRadius: '22px', width: '100%', maxWidth: '780px',
        maxHeight: '94dvh', overflowY: 'auto', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.4)',
        display: 'flex', flexDirection: 'column', boxSizing: 'border-box'
      }}>
        {/* Header */}
        <div style={{
          background: 'linear-gradient(135deg, #b45309 0%, #d97706 100%)',
          color: '#ffffff', padding: '14px 18px', flexShrink: 0,
          display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
            <span style={{ fontSize: '1.5rem', flexShrink: 0 }}>🖋️</span>
            <div style={{ minWidth: 0 }}>
              <h3 style={{ margin: 0, fontSize: 'clamp(0.95rem, 3.5vw, 1.18rem)', fontWeight: 800, lineHeight: 1.35 }}>
                {!hasExplicitGrade ? '中高考作文五维精批与逐句升格台' : (isPrimaryLower ? '小学看图写话精批台' : (isPrimaryUpper ? '小学习作五维精批台' : (isHighSchool ? '新高考作文五维精批台' : '中考作文五维精批台')))}
              </h3>
              <div style={{ fontSize: '0.78rem', color: '#fef3c7', marginTop: '2px' }}>
                {isPrimaryLower ? '特级教师童趣指导 · 词句多感官润色 · 满分20分写话标准' : (isPrimaryUpper ? '特级教师细节诊断 · 动作与心理镜头化 · 满分30分习作标准' : (isHighSchool ? '全国新高考阅卷名师 · 思辨与家国情怀 · 满分60分高考标准' : '特级教师阅卷雷达 · 逐句润色提分 · 击穿中考50分大关'))}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭作文精批台"
            style={{
              background: 'rgba(255,255,255,0.14)', border: 'none', color: '#ffffff', borderRadius: '10px',
              fontSize: '1.15rem', cursor: 'pointer', minWidth: '40px', minHeight: '40px', flexShrink: 0,
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center'
            }}
          >
            ✕
          </button>
        </div>

        {/* Content Body */}
        <div style={{ padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {!report ? (
            /* Input View */
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                <span style={{ fontSize: '0.88rem', fontWeight: 700, color: '#334155', whiteSpace: 'nowrap' }}>
                  题目与正文草稿：
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    ref={ocrCameraInputRef}
                    onChange={handleHandwritingOcrUpload}
                    style={{ display: 'none' }}
                    disabled={isOcrLoading || isLoading}
                  />
                  <input
                    type="file"
                    accept="image/*"
                    ref={ocrGalleryInputRef}
                    onChange={handleHandwritingOcrUpload}
                    style={{ display: 'none' }}
                    disabled={isOcrLoading || isLoading}
                  />
                  <button
                    type="button"
                    disabled={isOcrLoading || isLoading}
                    onClick={() => ocrCameraInputRef.current?.click()}
                    style={{
                      background: '#eff6ff', color: '#1d4ed8', border: '1px solid #93c5fd', whiteSpace: 'nowrap',
                      padding: '5px 10px', borderRadius: '8px', fontSize: '0.76rem', fontWeight: 700,
                      cursor: isOcrLoading ? 'wait' : 'pointer'
                    }}
                  >
                    {isOcrLoading ? '⏳ 正在识别手写字...' : (content.trim() ? '➕ 拍下一页追加正文' : '📷 拍照识别手写作文')}
                  </button>
                  <button
                    type="button"
                    disabled={isOcrLoading || isLoading}
                    onClick={() => ocrGalleryInputRef.current?.click()}
                    style={{
                      background: '#f8fafc', color: '#334155', border: '1px solid #cbd5e1', whiteSpace: 'nowrap',
                      padding: '5px 10px', borderRadius: '8px', fontSize: '0.76rem', fontWeight: 700,
                      cursor: isOcrLoading ? 'wait' : 'pointer'
                    }}
                  >
                    🖼️ 相册选作文图
                  </button>
                  <button
                    type="button"
                    onClick={handleLoadSample}
                    style={{
                      background: '#fef3c7', color: '#b45309', border: '1px solid #fde68a', whiteSpace: 'nowrap',
                      padding: '5px 10px', borderRadius: '8px', fontSize: '0.76rem', fontWeight: 700, cursor: 'pointer'
                    }}
                  >
                    ⚡ {isPrimaryLower ? '载入小学写话范例' : (isPrimaryUpper ? '载入小学记叙文范例' : (isHighSchool ? '载入新高考范例' : '载入中考范例'))}
                  </button>
                </div>
              </div>
              {ocrStatusMsg && (
                <div style={{ fontSize: '0.78rem', color: '#166534', background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '8px', padding: '7px 10px', fontWeight: 600 }}>
                  {ocrStatusMsg}
                </div>
              )}

              <input
                type="text"
                placeholder={
                  isPrimaryLower
                    ? '写话题目（例如：《可爱的小花猫》《放风筝的一天》）'
                    : isPrimaryUpper
                      ? '习作题目（例如：《一次难忘的劳动》《我的课余生活》）'
                      : isHighSchool
                        ? '高考作文题目（例如：《于变局中开新局》《工具理性与人文温度》）'
                        : '作文题目（例如：《那一刻，我长大了》《阳光总在风雨后》）'
                }
                value={title}
                onChange={e => setTitle(e.target.value)}
                style={{
                  padding: '10px 14px', borderRadius: '10px', border: '1px solid #cbd5e1',
                  fontSize: '0.95rem', fontWeight: 600, color: '#1e293b'
                }}
              />

              <input
                type="text"
                placeholder={
                  isPrimaryLower
                    ? '写作要求 / 题目提示（选填，例如：观察图片里的动物在做什么，用上表示顺序的词）'
                    : isHighSchool
                      ? '命题材料 / 审题要求（选填，贴入真题材料要点以便名师精准判别是否跑题）'
                      : '命题要求 / 写作提示（选填，便于名师判断是否紧扣题意）'
                }
                value={promptTheme}
                onChange={e => setPromptTheme(e.target.value)}
                style={{
                  padding: '8px 14px', borderRadius: '10px', border: '1px solid #e2e8f0',
                  fontSize: '0.86rem', color: '#334155', background: '#f8fafc'
                }}
              />

              {isPrimaryLower && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', background: '#fffbeb', border: '1px dashed #f59e0b', borderRadius: '10px', padding: '8px 12px' }}>
                  <label style={{ fontSize: '0.82rem', fontWeight: 700, color: '#b45309', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span>🖼️ 上传看图写话原图（选填）</span>
                    <input type="file" accept="image/*" onChange={handlePictureUpload} style={{ display: 'none' }} />
                  </label>
                  {pictureDataUrl && (
                    <>
                      <img src={pictureDataUrl} alt="看图写话原图" style={{ height: '42px', borderRadius: '6px', border: '1px solid #fcd34d' }} />
                      <button type="button" onClick={() => setPictureDataUrl('')} style={{ background: 'transparent', border: 'none', color: '#dc2626', fontSize: '0.78rem', cursor: 'pointer' }}>移除图片</button>
                    </>
                  )}
                </div>
              )}

              <div style={{ position: 'relative' }}>
                <textarea
                  rows={9}
                  placeholder="在此粘贴或输入你的作文正文草稿（支持段落分行，名师将逐段逐句诊断并给出升级润色）..."
                  value={content}
                  onChange={e => setContent(e.target.value)}
                  style={{
                    width: '100%', padding: '12px 14px', borderRadius: '12px', border: '1px solid #cbd5e1',
                    fontSize: '0.92rem', lineHeight: '1.6', color: '#334155', resize: 'vertical',
                    boxSizing: 'border-box'
                  }}
                />
                <div style={{
                  position: 'absolute', bottom: '10px', right: '14px', fontSize: '0.75rem',
                  color: content.length >= 20 ? '#10b981' : '#94a3b8', fontWeight: 700
                }}>
                  {content.length} 字
                </div>
              </div>

              {errorMsg && (
                <div role="alert" style={{ color: '#b91c1c', fontSize: '0.85rem', background: '#fef2f2', border: '1px solid #fecaca', padding: '10px 12px', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                  <span>⚠️ {errorMsg}</span>
                  {onOpenSettings && /API Key|密钥|额度|401|403|429|受限/i.test(errorMsg) && (
                    <button
                      type="button"
                      onClick={() => { onClose && onClose(); onOpenSettings(); }}
                      style={{ padding: '5px 10px', borderRadius: '6px', border: 'none', background: '#2563eb', color: '#ffffff', fontSize: '0.78rem', fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' }}
                    >
                      ⚙️ 打开设置配置 API Key
                    </button>
                  )}
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={onClose}
                  style={{
                    background: '#f1f5f9', color: '#475569', border: '1px solid #cbd5e1', whiteSpace: 'nowrap', flexShrink: 0,
                    padding: '9px 18px', borderRadius: '10px', fontWeight: 600, cursor: 'pointer'
                  }}
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={handleEvaluate}
                  disabled={isLoading}
                  style={{
                    background: 'linear-gradient(135deg, #b45309, #d97706)', flex: '1 1 190px',
                    color: '#fff', border: 'none', padding: '10px 14px', borderRadius: '10px',
                    fontWeight: 700, fontSize: '0.86rem', whiteSpace: 'nowrap', cursor: isLoading ? 'wait' : 'pointer',
                    boxShadow: '0 4px 12px rgba(217, 119, 6, 0.3)'
                  }}
                >
                  {isLoading ? '⏳ 名师正在全维度阅卷中...' : '🚀 开始名师精批与逐句升格'}
                </button>
              </div>
            </div>
          ) : (
            /* Report View */
            <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
              {fallbackNotice && (
                <div style={{
                  background: '#fef3c7', border: '1px solid #f59e0b', borderRadius: '12px',
                  padding: '10px 14px', fontSize: '0.8rem', color: '#92400e', lineHeight: 1.5
                }}>
                  ⚠️ <b>离线规则降级提示：</b>{fallbackNotice}
                </div>
              )}

              {/* Score Banner */}
              <div style={{
                background: 'linear-gradient(135deg, #fef3c7 0%, #fde68a 100%)',
                border: '1px solid #fcd34d', borderRadius: '16px', padding: '16px 20px',
                display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px'
              }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '1.4rem' }}>🏆</span>
                    <span style={{ fontSize: '1.3rem', fontWeight: 800, color: '#78350f' }}>
                      {report.total_score} / {report.max_score} 分
                    </span>
                    <span style={{
                      background: '#78350f', color: '#fff', padding: '2px 8px', borderRadius: '6px',
                      fontSize: '0.75rem', fontWeight: 700
                    }}>
                      {report.grade_level_label}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.82rem', color: '#92400e', marginTop: '4px' }}>
                    字数：{report.char_count} 字 · 段落：{report.para_count} 段 · {isPrimaryLower ? '小学低段写话标准' : (isPrimaryUpper ? '小学中高段习作标准' : (isHighSchool ? '严格契合新高考阅卷标准' : '严格契合中考阅卷标准'))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleSendToChat}
                  style={{
                    background: 'linear-gradient(135deg, #b45309, #d97706)',
                    color: '#fff', border: 'none', padding: '8px 16px', borderRadius: '10px',
                    fontWeight: 700, fontSize: '0.85rem', cursor: 'pointer',
                    boxShadow: '0 2px 6px rgba(180, 83, 9, 0.3)'
                  }}
                >
                  💬 带入课堂请教名师
                </button>
              </div>

              {/* 5 Dimensions Radar + Grid */}
              <div>
                <div style={{ fontSize: '0.9rem', fontWeight: 800, color: '#1e293b', marginBottom: '10px' }}>
                  📊 {isPrimaryLower ? '小学低段写话五维能力诊断：' : (isPrimaryUpper ? '小学中高段习作五维雷达诊断：' : (isHighSchool ? '新高考作文五维阅卷雷达诊断：' : '中考作文五维阅卷雷达诊断：'))}
                </div>
                <EssayRadarChart dimensions={report.dimensions} />
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '10px' }}>
                  {Object.entries(report.dimensions || {}).map(([k, dim]) => (
                    <div key={k} style={{
                      background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px',
                      padding: '10px', textAlign: 'center'
                    }}>
                      <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#64748b' }}>{dim.label}</div>
                      <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#b45309', margin: '4px 0' }}>
                        {dim.score} <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>/ 10</span>
                      </div>
                      <div style={{ fontSize: '0.72rem', color: '#475569', lineHeight: '1.4' }}>{dim.comment}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Highlights & Suggestions (完整渲染后端返回的亮点与提分建议) */}
              {((report.highlights && report.highlights.length > 0) || (report.suggestions && report.suggestions.length > 0)) && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px' }}>
                  {report.highlights && report.highlights.length > 0 && (
                    <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '12px', padding: '12px 14px' }}>
                      <div style={{ fontSize: '0.85rem', fontWeight: 800, color: '#166534', marginBottom: '6px' }}>🌟 习作亮点肯定：</div>
                      {report.highlights.map((h, i) => (
                        <div key={i} style={{ fontSize: '0.8rem', color: '#14532d', lineHeight: 1.5, marginTop: '4px' }}>{h}</div>
                      ))}
                    </div>
                  )}
                  {report.suggestions && report.suggestions.length > 0 && (
                    <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '12px', padding: '12px 14px' }}>
                      <div style={{ fontSize: '0.85rem', fontWeight: 800, color: '#1e40af', marginBottom: '6px' }}>🎯 针对性提分建议：</div>
                      {report.suggestions.map((s, i) => (
                        <div key={i} style={{ fontSize: '0.8rem', color: '#1e3a8a', lineHeight: 1.5, marginTop: '4px' }}>{s}</div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Sentence-by-Sentence Upgrades (The Core Product Differentiation) */}
              {report.sentence_upgrades && report.sentence_upgrades.length > 0 && (
                <div>
                  <div style={{
                    fontSize: '0.95rem', fontWeight: 800, color: '#1e293b', marginBottom: '10px',
                    display: 'flex', alignItems: 'center', gap: '6px'
                  }}>
                    <span>✨ 特级名师【逐句升格润色对比】（点石成金）：</span>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {report.sentence_upgrades.map((item, idx) => (
                      <div key={idx} style={{
                        background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '14px',
                        padding: '14px', boxShadow: '0 2px 6px rgba(0,0,0,0.04)'
                      }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                          <span style={{
                            background: '#fee2e2', color: '#991b1b', fontSize: '0.75rem', fontWeight: 700,
                            padding: '2px 8px', borderRadius: '6px'
                          }}>
                            原句 (平铺直叙)
                          </span>
                          <span style={{
                            background: '#dcfce7', color: '#166534', fontSize: '0.75rem', fontWeight: 700,
                            padding: '2px 8px', borderRadius: '6px'
                          }}>
                            技巧：{item.technique}
                          </span>
                        </div>
                        <div style={{ fontSize: '0.88rem', color: '#64748b', textDecoration: 'line-through', marginBottom: '8px' }}>
                          “{item.original}”
                        </div>
                        <div style={{
                          fontSize: '0.92rem', color: '#047857', fontWeight: 600, background: '#f0fdf4',
                          padding: '8px 12px', borderRadius: '8px', borderLeft: '3px solid #10b981', marginBottom: '6px'
                        }}>
                          升格后：“{item.upgraded}”
                        </div>
                        <div style={{ fontSize: '0.78rem', color: '#4b5563' }}>
                          💡 <b>名师提分点拨：</b>{item.reason}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Action buttons */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '6px' }}>
                <button
                  type="button"
                  onClick={() => setReport(null)}
                  style={{
                    background: '#f1f5f9', color: '#475569', border: 'none',
                    padding: '8px 16px', borderRadius: '10px', fontWeight: 600, cursor: 'pointer'
                  }}
                >
                  ← 重新编辑原稿
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  style={{
                    background: '#0f172a', color: '#fff', border: 'none',
                    padding: '8px 22px', borderRadius: '10px', fontWeight: 600, cursor: 'pointer'
                  }}
                >
                  完成退出
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
