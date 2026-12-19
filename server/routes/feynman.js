const express = require('express');
const router = express.Router();
const logger = require('../services/logger');
const { fetchWithKeyRotation, buildChatURL } = require('../services/embedding');
const { extractClientAiHeaders } = require('../utils/aiHeaders');
const { extractAndParseJson, extractLlmText } = require('../utils/jsonParser');
const { requireQuotaOrVip } = require('../middleware/quota');
const { formatGradeName, getCurriculumBoundaryRule } = require('../prompts/guidelines');
const { formatStudentSalutation } = require('../utils/studentName');

/**
 * 费曼以教代学评估服务 (Feynman Technique Reverse Tutoring Engine)
 * 核心逻辑：
 * 1. 角色颠倒：学生当老师，虚拟同桌“小明”当好奇的学生
 * 2. 评估学生表达中包含的因果逻辑词、数学/科学核心术语与解题步骤完整度
 * 3. “小明”以童趣、好学、略带迷糊的语气提出高质量启发式追问 (装不懂检验真懂)
 * 4. 给出费曼掌握度星级与思维表达力战报
 */

const LOGIC_CONNECTORS = [
  '因为', '所以', '首先', '第一步', '接着', '然后', '接下来',
  '由于', '转化', '代入', '移项', '两边同时', '根据定理', '显然', '由此可得'
];

const DOMAIN_TERMS = {
  math: [
    '方程', '未知数', '去分母', '去括号', '移项', '合并同类项', '系数化为1',
    '判别式', '韦达定理', '配方', '因式分解', '公式法', '二次函数', '对称轴', '顶点',
    '中点', '垂线', '垂直', '角平分线', '全等', '相似', '平行', '轴对称', '勾股定理',
    '直角', '截长补短', '倍长中线', '面积', '底乘高', '割补法', '平均分', '余数',
    '进位', '退位', '借一当十', '分子', '分母', '通分', '约分',
    '定义域', '单调性', '奇偶性', '基本不等式', '对数', '指数函数', '三角函数', '诱导公式',
    '平面向量', '数量积', '空间向量', '法向量', '二面角', '等差数列', '等比数列', '裂项相消',
    '圆锥曲线', '离心率', '渐近线', '准线', '弦长公式', '导数', '极值点', '切线方程', '排列组合', '二项式'
  ],
  physics: [
    '重力', '浮力', '压力', '压强', '密度', '速度', '摩擦力', '二力平衡',
    '杠杆', '功', '功率', '机械效率', '电路', '串联', '并联', '电压', '电流',
    '电阻', '欧姆定律', '滑动变阻器', '凸透镜', '焦点', '焦距', '物距', '像距',
    '折射', '反射', '实像', '虚像',
    '匀变速', '加速度', '牛顿第二定律', '受力分析', '正交分解', '平抛运动', '向心力',
    '万有引力', '动能定理', '机械能守恒', '动量守恒', '库仑定律', '电场强度', '洛伦兹力',
    '安培力', '磁通量', '电磁感应', '楞次定律', '法拉第'
  ],
  chemistry: [
    '高锰酸钾', '氯酸钾', '二氧化锰', '过氧化氢', '氧气', '二氧化碳', '排水法', '向上排空气法',
    '试管口略向下倾斜', '冷凝水倒流', '质量守恒', '化学方程式', '催化剂', '分解反应', '化合反应',
    '置换反应', '复分解反应', '中和反应', '氧化还原', '摩尔质量', '物质的量',
    '分子', '原子', '离子', '元素', '化学式', '反应物', '生成物', '配平', '溶液', '溶质', '溶剂', '溶解度', '沉淀', '酸碱中和',
    '电子守恒', '离子方程式', '化学平衡', '勒夏特列', '平衡常数', '电离平衡', '水解平衡', '电荷守恒', '物料守恒', '溶度积', '原电池', '电解池', '盐桥', '官能团'
  ],
  chinese: [
    '中心思想', '主旨', '修辞手法', '比喻', '拟人', '排比', '夸张', '对比', '借景抒情',
    '托物言志', '承上启下', '首尾呼应', '人物描写', '环境描写', '心理描写', '细节描写',
    '伏笔', '铺垫', '表达效果', '文言实词', '通假字', '词类活用', '倒装句', '论点', '论据', '论证方法', '段落大意', '关键词'
  ],
  english: [
    '时态', '语态', '被动语态', '一般现在时', '一般过去时', '现在完成时', '从句', '定语从句',
    '宾语从句', '状语从句', '非谓语', '主谓一致', '虚拟语气', '词性', '固定搭配', '上下文',
    '语境', '同义替换', '主语', '谓语', '宾语', '介词', '冠词', '比较级', '最高级'
  ],
  history: [
    '背景', '原因', '经过', '结果', '历史意义', '深远影响', '局限性', '根本原因', '直接原因',
    '时间线索', '史料实证', '生产力', '生产关系', '制度变革', '经济基础', '思想解放', '统一多民族'
  ],
  geography: [
    '气候类型', '地形地势', '海陆位置', '纬度位置', '大气环流', '水循环', '洋流', '季风',
    '气压带', '风带', '区位因素', '因地制宜', '可持续发展', '等高线', '经纬度', '降水分布'
  ],
  morality: [
    '权利', '义务', '宪法', '依法治国', '公平正义', '社会主义核心价值观', '社会责任', '集体利益',
    '情绪调节', '规则意识', '科技创新', '绿色发展', '文化自信', '改革开放', '根本政治制度'
  ],
  biology: [
    '细胞', '细胞核', '线粒体', '叶绿体', '光合作用', '呼吸作用', '蒸腾作用', '生态系统',
    '食物链', '遗传', '变异', '基因', '染色体', '减数分裂', '有丝分裂', '反射弧', '激素调节', '免疫系统', '自然选择'
  ]
};

function resolveFeynmanDomainKey(subject = '数学') {
  const s = String(subject || '').trim();
  if (s.includes('物理')) return 'physics';
  if (s.includes('化学')) return 'chemistry';
  if (s.includes('语文')) return 'chinese';
  if (s.includes('英语')) return 'english';
  if (s.includes('历史')) return 'history';
  if (s.includes('地理')) return 'geography';
  if (s.includes('道法') || s.includes('道德') || s.includes('政治')) return 'morality';
  if (s.includes('生物') || s.includes('科学')) return 'biology';
  return 'math';
}

function evaluateFeynmanExplanation({ question = '', explanation = '', studentName = '同学', subject = '数学' }) {
  const text = (explanation || '').trim();
  const teacherCall = formatStudentSalutation(studentName, '老师');

  // 1. 长度过短或无意义敷衍/乱码防御（严禁 8 字乱码/重复字符骗取 70 分与盲目表扬）
  const uniqueChars = new Set(text.replace(/\s+/g, '').split('')).size;
  const isGibberishOrFiller =
    text.length < 8 ||
    uniqueChars <= 3 ||
    /^(?:[a-zA-Z0-9\s\W]{1,30}|测试+|哈哈+|呵呵+|不知道+|不会+|随便+|略+|1234+|aaaa+|asdf+)$/i.test(text);

  if (isGibberishOrFiller) {
    return {
      mastery_score: 38,
      stars: 1,
      peer_reply: `小明皱着眉头挠了挠头：“${teacherCall}，这段话太简略啦，我完全没听懂你的思路呀！你能从第一步开始，说说用到了哪个条件或方法吗？”`,
      follow_up_question: '试着用“因为……所以……”说清楚第一步应该怎么想，我再跟着你推！',
      key_points_covered: [],
      logic_words_count: 0,
      praise: '先别急着敷衍交差哦！试着说出至少一个核心步骤或原理解释，把同桌真正讲懂吧。',
      logic_rating: '内容不足'
    };
  }

  // 2. 检测逻辑关联词
  const detectedLogics = LOGIC_CONNECTORS.filter(c => text.includes(c));

  // 3. 检测学科术语（按词长降序优先匹配完整术语，严禁把“高锰酸钾”错误截断成单字“酸”，且文科绝不落入数学词库）
  const domainKey = resolveFeynmanDomainKey(subject);
  const termsList = [...(DOMAIN_TERMS[domainKey] || DOMAIN_TERMS.math)]
    .sort((a, b) => b.length - a.length);
  const detectedTerms = termsList.filter(t => t.length >= 2 && text.includes(t));

  // 检测是否包含具体算式/举例/解释性中文内容（防止无逻辑词且无学科词的纯废话拿高分）
  const hasConcreteReasoning = /[\d=+\-×÷*/]|比如|举例|先|再|最后|意思是|说明|表示|原因|结果/.test(text);
  if (detectedLogics.length === 0 && detectedTerms.length === 0 && !hasConcreteReasoning) {
    return {
      mastery_score: 45,
      stars: 2,
      peer_reply: `小明眨了眨眼：“${teacherCall}，我听完还是有点云里雾里，好像没听到和这道【${subject}】题相关的关键原理或步骤呀，能再具体点吗？”`,
      follow_up_question: `这道【${subject}】题最关键的概念或第一步突破口是什么呢？试着用“因为……所以……”讲给我听！`,
      key_points_covered: [],
      logic_words_count: 0,
      praise: '已经开口迈出第一步啦！接下来加上关键学科概念和因果步骤，就能把同桌讲透。',
      logic_rating: '缺少要点'
    };
  }

  // 4. 计算掌握度评分 (55 ~ 98，严禁零命中盲给高分)
  let score = (detectedLogics.length > 0 || detectedTerms.length > 0) ? 66 : 56;
  score += Math.min(16, detectedLogics.length * 4);
  score += Math.min(16, detectedTerms.length * 5);
  if (text.length > 50) score += 4;
  if (text.length > 100) score += 3;
  score = Math.min(98, Math.max(52, score));

  // 5. 换算星级
  let stars = 2;
  if (score >= 90) stars = 5;
  else if (score >= 80) stars = 4;
  else if (score >= 68) stars = 3;

  // 6. 生成小明的拟人化角色追问 (按学科语境分流，装不懂引导深化)
  let peerReply = '';
  let followUp = '';

  if (domainKey === 'math' && (text.includes('导数') || text.includes('极值') || text.includes('单调'))) {
    peerReply = `同桌学伴点头记笔记：“听你这么拆解，导数符号与单调区间的对应关系一下子明朗了！”`;
    followUp = '追问一个高频易错点：如果导函数在某点等于 0，就一定是极值点吗？还需要检验什么条件？';
  } else if (domainKey === 'math' && (text.includes('椭圆') || text.includes('双曲线') || text.includes('抛物线') || text.includes('圆锥曲线') || text.includes('弦长'))) {
    peerReply = `同桌学伴赞叹道：“联立韦达定理这一步转化太利落了，把解析几何算量压下来一大半！”`;
    followUp = '再确认个采分细节：设直线方程 $y = kx + m$ 时，需要单独讨论斜率不存在的情况吗？判别式 $\\Delta > 0$ 什么时候检验？';
  } else if (domainKey === 'math' && (text.includes('变号') || text.includes('移项'))) {
    peerReply = `小明恍然大悟：“哇！${teacherCall}，原来要把常数移到等号另一边！你讲得比黑板上清楚多了！”`;
    followUp = '但我有个小迷糊：为什么移过等号就要变号呢？如果不变号会发生什么可怕的事？';
  } else if (domainKey === 'math' && (text.includes('全等') || text.includes('中点') || text.includes('辅助线'))) {
    peerReply = `小明连连点头：“天哪！${teacherCall}，这条辅助线加得太神了！两边三角形一下子就一模一样了！”`;
    followUp = '那如果题目里的中点变成了角平分线，还能用这个倍长的方法吗？';
  } else if (domainKey === 'math' && (text.includes('平均') || text.includes('余数') || text.includes('乘') || text.includes('除'))) {
    peerReply = `小明拍手笑道：“我懂啦！就像分糖果一样，每人拿一样多才叫平均分！”`;
    followUp = '那如果最后剩下的糖果不够每人分一个，剩下的应该放在哪里呀？';
  } else if (detectedTerms.length > 0) {
    const term = detectedTerms[0];
    peerReply = `小明记笔记道：“原来这里的关键是【${term}】！${teacherCall}讲得条理太清晰了！”`;
    followUp = `你能再用一句最简单的话告诉我，为什么这里必须抓住【${term}】吗？`;
  } else if (['chinese', 'english', 'history', 'geography', 'morality'].includes(domainKey)) {
    peerReply = `小明听得很投入：“哇，听${teacherCall}这么一梳理，我对这道${subject}题的思路一下子通透了！”`;
    followUp = '如果换一道同类型的新材料或新语境，你觉得我最先要圈出哪个关键信息才不会跑偏？';
  } else {
    peerReply = `小明听得很投入：“哇，听${teacherCall}这么一梳理，我感觉自己摸到门道了！”`;
    followUp = '这道题如果让你出一道变式题考倒我，你会把哪个数字或者条件改掉？';
  }

  const praiseList = [
    '你能把解题逻辑清楚讲给别人听，说明你的大脑已经完成了高阶认知内化！',
    '表达极其自信，逻辑层层递进，很有特级教师的风范！',
    '恭喜你激活了费曼学习法最高层——“教是最好的学”！',
    '思路清晰，抓住了本题的核心突破口，继续保持这种表达力！'
  ];
  const praise = praiseList[Math.floor(Math.random() * praiseList.length)];

  return {
    mastery_score: score,
    stars,
    peer_reply: peerReply,
    follow_up_question: followUp,
    key_points_covered: detectedTerms.slice(0, 4),
    logic_words_count: detectedLogics.length,
    praise,
    logic_rating: detectedLogics.length >= 2 ? '逻辑严密' : '叙述自然'
  };
}

// POST /api/feynman/evaluate — 真实 AI 费曼以教代学评估与苏格拉底同桌追问（极速轻量模式，异常时安全兜底）
router.post('/feynman/evaluate', requireQuotaOrVip('feynman'), async (req, res) => {
  try {
    const { question = '', student_explanation, student_name = '同学', subject = '数学', grade = '7_up' } = req.body || {};

    if (!student_explanation || typeof student_explanation !== 'string' || !student_explanation.trim()) {
      return res.status(400).json({
        success: false,
        error: '缺少学生口述讲解内容'
      });
    }

    const cleanExplanation = student_explanation.trim().slice(0, 1500);
    const cleanQuestion = String(question || '').trim().slice(0, 800);
    const gradeLabel = formatGradeName(grade);
    const profileId = req.auth?.activeProfileId || 'default';

    // 短于 6 字的敷衍回答直接快速反馈
    if (cleanExplanation.length < 6) {
      const quickEval = evaluateFeynmanExplanation({
        question: cleanQuestion,
        explanation: cleanExplanation,
        studentName: student_name,
        subject
      });
      return res.json({ success: true, engine: 'quick-check', data: quickEval });
    }

    const studentLabel = formatStudentSalutation(student_name, '同学');
    const curriculumBoundary = getCurriculumBoundaryRule(grade, subject);
    const prompt = `你是“费曼以教代学”模式里好奇又爱钻研的虚拟同桌“小明”。当前你的“小老师”是${gradeLabel}的${studentLabel}，学科：${subject}。
【原题/知识点】：${cleanQuestion || '学生自选知识点讲解'}
【小老师刚才的讲解】：${cleanExplanation}
${curriculumBoundary ? `\n【严守新课标学段红线】：\n${curriculumBoundary}\n` : ''}
请严格完成以下任务：
1. 真正检查小老师讲的科学/逻辑内容是否准确、是否遗漏关键条件或存在概念误区（绝不胡乱吹捧错误讲解，也不要机械抠字眼）。
2. 以同桌“小明”的自然口吻回应，并针对本次讲解中最关键的原理漏洞或容易混淆的细节，提出一个真正有启发性的深度追问；追问用语必须100%契合${gradeLabel}学段，严禁出现任何超纲概念或跨学科术语。
3. 给出客观掌握度评分（40~98）与 1~5 颗星。

严格输出纯 JSON（禁止 Markdown 代码块）：
{
  "mastery_score": 85,
  "stars": 4,
  "peer_reply": "小明以同桌口吻给出的具体、针对本次讲解内容的回应（60字以内）",
  "follow_up_question": "小明紧扣本题核心原理提出的一个高质量追问（40字以内）",
  "key_points_covered": ["学生实际讲到的核心概念词，最多4个，没讲到就留空数组"],
  "praise": "一句具体、有教学针对性的点评或纠偏建议（45字以内）",
  "logic_rating": "逻辑严密 | 清晰准确 | 需补关键步骤 | 存在概念偏差"
}`;

    try {
      const response = await fetchWithKeyRotation(buildChatURL, {
        method: 'POST',
        profileId,
        headers: {
          'Content-Type': 'application/json',
          ...extractClientAiHeaders(req)
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.4,
            maxOutputTokens: 600,
            responseMimeType: 'application/json',
            thinkingConfig: { thinkingBudget: 0 }
          }
        })
      }, 2, 16000);

      if (!response.ok) throw new Error(`Upstream status ${response.status}`);
      const rawJson = await response.json();
      const rawText = extractLlmText(rawJson);
      const parsed = extractAndParseJson(rawText);
      if (!parsed || typeof parsed.peer_reply !== 'string') {
        throw new Error('Malformed JSON from Feynman LLM');
      }

      const safeScore = Math.max(40, Math.min(98, Math.round(Number(parsed.mastery_score) || 75)));
      const safeStars = Math.max(1, Math.min(5, Math.round(Number(parsed.stars) || (safeScore >= 90 ? 5 : safeScore >= 80 ? 4 : safeScore >= 65 ? 3 : 2))));
      return res.json({
        success: true,
        engine: 'llm-feynman',
        data: {
          mastery_score: safeScore,
          stars: safeStars,
          peer_reply: parsed.peer_reply,
          follow_up_question: parsed.follow_up_question || '如果换一个条件，你觉得结论还会成立吗？',
          key_points_covered: Array.isArray(parsed.key_points_covered) ? parsed.key_points_covered.slice(0, 4) : [],
          praise: parsed.praise || '你能把知识讲给别人听，已经迈出了深度学习最关键的一步！',
          logic_rating: parsed.logic_rating || '清晰准确'
        }
      });
    } catch (llmErr) {
      logger.warn(`[Feynman] LLM unavailable (${llmErr.message}), falling back to local heuristic evaluator.`);
      const evaluation = evaluateFeynmanExplanation({
        question: cleanQuestion,
        explanation: cleanExplanation,
        studentName: student_name,
        subject
      });
      return res.json({
        success: true,
        engine: 'local-feynman-fallback',
        isFallback: true,
        data: evaluation
      });
    }
  } catch (err) {
    logger.error(`[Feynman API Error]: ${err.message}`);
    return res.status(500).json({
      success: false,
      error: '费曼评估计算服务暂时不可用'
    });
  }
});

module.exports = {
  router,
  evaluateFeynmanExplanation
};
