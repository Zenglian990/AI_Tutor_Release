const express = require('express');
const router = express.Router();
const config = require('../config');
const logger = require('../services/logger');
const { fetchWithKeyRotation, buildChatURL, isOpenAiVisionModel } = require('../services/embedding');
const { extractAndParseJson, extractLlmText } = require('../utils/jsonParser');
const { parseGradeNumber } = require('../utils/gradeParser');
const { extractClientAiHeaders } = require('../utils/aiHeaders');
const { createSafeUpload, withUploadGuard, detectImageFormat } = require('../utils/uploadMiddleware');
const { requireQuotaOrVip, resolveTieredModel } = require('../middleware/quota');

const essayOcrUpload = createSafeUpload({ kind: 'image', maxSizeBytes: 10 * 1024 * 1024 });

/**
 * Grade-Adaptive Essay Configuration
 * 对标义务教育语文课程标准与新高考评分量表
 */
function getEssayGradeConfig(grade) {
  const rawGrade = parseGradeNumber(grade);
  if (rawGrade >= 1 && rawGrade <= 3) {
    return {
      maxScore: 20,
      minWords: 80,
      targetWords: 150,
      stage: 'primary_lower',
      stageName: '小学低段 (1-3年级看图写话与日记)',
      standard: '新课标低段写话标准：观察细致，语句通顺连贯，标点正确，鼓励想象与童趣表达'
    };
  }
  if (rawGrade >= 4 && rawGrade <= 6) {
    return {
      maxScore: 30,
      minWords: 250,
      targetWords: 400,
      stage: 'primary_upper',
      stageName: '小学中高段 (4-6年级记叙文)',
      standard: '新课标中年级习作标准：内容具体，感情真实，分段表述，善用动作神态白描'
    };
  }
  if (rawGrade >= 10 && rawGrade <= 12) {
    return {
      maxScore: 60,
      minWords: 750,
      targetWords: 900,
      stage: 'high',
      stageName: '高中学段 (10-12年级高考作文)',
      standard: '全国新高考语文作文等级标准：立意深刻，论证严密，素材丰富，思辨高远'
    };
  }
  // Middle school (7-9)
  return {
    maxScore: 50,
    minWords: 550,
    targetWords: 700,
    stage: 'middle',
    stageName: '初中学段 (7-9年级中考作文)',
    standard: '全国中考语文作文评分标准：题眼穿透，记叙有波澜，情景交融，立意积极向上'
  };
}

/**
 * Heuristic evaluation for essay grading and sentence upgrading
 */
function heuristicEssayEvaluation(title, content, grade = '7_up') {
  const text = (content || '').trim();
  const charCount = text.length;
  const paragraphs = text.split(/\n+/).filter(p => p.trim().length > 0);
  const paraCount = paragraphs.length;

  const cfg = getEssayGradeConfig(grade);
  const maxScore = cfg.maxScore;

  // Paragraph heuristics adaptive to grade
  let structureScore = 8;
  if (cfg.stage === 'primary_lower') {
    if (paraCount >= 2 && paraCount <= 4) structureScore = 16;
    else if (paraCount >= 1) structureScore = 13;
    else structureScore = 10;
  } else if (cfg.stage === 'primary_upper') {
    if (paraCount >= 3 && paraCount <= 5) structureScore = 16;
    else if (paraCount >= 2) structureScore = 13;
    else structureScore = 10;
  } else {
    // middle / high
    if (paraCount >= 4 && paraCount <= 7) structureScore = cfg.stage === 'high' ? 17 : 14;
    else if (paraCount >= 3) structureScore = cfg.stage === 'high' ? 14 : 11;
    else structureScore = cfg.stage === 'high' ? 10 : 8;
  }

  // Length heuristics adaptive to grade
  let depthScore = 8;
  if (charCount >= cfg.targetWords) {
    depthScore = cfg.stage === 'high' ? 18 : 16;
  } else if (charCount >= cfg.minWords) {
    depthScore = cfg.stage === 'high' ? 15 : 13;
  } else if (charCount >= Math.floor(cfg.minWords / 2)) {
    depthScore = 10;
  } else {
    depthScore = 7;
  }

  // 严格按实际字数与最低要求比值科学评分，绝不把 50 字草稿虚高打到 45/60 分
  const lengthRatio = Math.min(1, charCount / Math.max(1, cfg.minWords));
  const hasRhetoricKeywords = /如同|宛如|正如|仿佛|不仅.*而且|既.*又|春华秋实|微风拂面|波澜不惊|跌宕起伏|悄悄|蹦蹦跳跳|亮晶晶|欢快|闪闪发光/.test(text);
  const rhetoricScore = hasRhetoricKeywords ? 15 : 10;
  const emotionScore = Math.round(6 + 9 * lengthRatio);
  const standardsScore = charCount >= 40 ? 9 : 6;

  const rawSum = depthScore + structureScore + rhetoricScore + emotionScore + standardsScore;
  const hasRichStructure = paraCount >= 3 && hasRhetoricKeywords && charCount >= 120;
  let lengthMultiplier = 1;
  if (charCount < 100 && cfg.minWords >= 400) {
    // 针对 50~99 字超短草稿严格压分，绝不虚高（如高三 52 字草稿 <= 24/60）
    lengthMultiplier = 0.4;
  } else if (hasRichStructure && lengthRatio >= 0.22) {
    // 结构完整且含修辞的微作文范例按实给二类文基准
    lengthMultiplier = Math.min(1, 0.85 + lengthRatio * 0.15);
  } else if (lengthRatio < 0.25) {
    lengthMultiplier = 0.42;
  } else if (lengthRatio < 0.5) {
    lengthMultiplier = 0.65;
  } else if (lengthRatio < 0.8) {
    lengthMultiplier = 0.82;
  }

  // Extract candidate sentences for upgrading (采用完整句法示范改写，彻底杜绝机械子串 replace 造病句)
  const sentences = text.split(/([。！？!?\n])/).filter(s => s.trim().length > 6 && !/^[。！？!?\n]+$/.test(s));
  const sentenceUpgrades = [];

  if (sentences.length > 0) {
    const raw1 = sentences[0].trim().replace(/[。！？!?]+$/, '');
    if (cfg.stage === 'primary_lower') {
      sentenceUpgrades.push({
        original: raw1,
        upgraded: `阳光暖洋洋地洒下来，${raw1}。那一刻，心里就像喝了一大口甜甜的草莓牛奶一样开心！`,
        technique: '五感描摹与童趣比喻',
        reason: '在保留原意的前提下加入温暖的视觉与味觉比喻，句子立刻活泼生动，更贴合小学低段写话标准。'
      });
    } else if (cfg.stage === 'primary_upper') {
      sentenceUpgrades.push({
        original: raw1,
        upgraded: `微风拂过树梢，枝叶沙沙作响，${raw1}——那一幕真切的细节，至今仍如电影画面般清晰。`,
        technique: '环境衬托与镜头细节',
        reason: '通过风声与画面感烘托原句事件，化平铺直叙为具体可感的生活镜头。'
      });
    } else if (cfg.stage === 'high') {
      sentenceUpgrades.push({
        original: raw1,
        upgraded: `置身于时代的宏阔坐标之中再看，${raw1}；这不仅是生活表层的变迁，更折射出当代青年在技术与人文交汇处的清醒思辨。`,
        technique: '思辨延展与时代升维',
        reason: '以递进复句承接原句主干，将表层陈述推向“现象—本质—价值”的高考议论文高分层次。'
      });
    } else {
      // Middle school (7-9) — 离线规则降级时仅提供针对性的修辞与描写修改思路，严禁在原句前后机械硬塞“梧桐树叶”套话
      sentenceUpgrades.push({
        original: raw1,
        upgraded: `（建议改写方向）将“${raw1.slice(0, 24)}${raw1.length > 24 ? '…' : ''}”拆解为“环境细节 + 动作特写 + 内心感受”三层描写，避免平铺直叙。`,
        technique: '细节镜头化与情景交融',
        reason: '云端 AI 恢复后可获取定制逐字改写；此处先提供中考记叙文高分升格结构思路。'
      });
    }
  }

  if (sentences.length > 2) {
    const raw2 = sentences[Math.min(2, sentences.length - 1)].trim();
    if (cfg.stage === 'primary_lower') {
      sentenceUpgrades.push({
        original: raw2,
        upgraded: `${raw2.replace(/。$/, '')}。小鸟在树枝上叽叽喳喳地叫个不停，好像也在拍着翅膀夸我很棒呢！`,
        technique: '拟人童趣与欢快收尾',
        reason: '将身边的小动物拟人化，把简单的经过写成童趣盎然的画面，是小学写话的满分技巧！'
      });
    } else if (cfg.stage === 'primary_upper') {
      sentenceUpgrades.push({
        original: raw2,
        upgraded: `${raw2.replace(/。$/, '')}。这件事如同一粒温暖的种子，在我的心田悄悄生根发芽，教会了我什么是真正的坚持。`,
        technique: '以小见大与主旨深化',
        reason: '通过“温润种子”的意象生动点明道理，使记叙事件自然升华为真切的心智成长。'
      });
    } else if (cfg.stage === 'high') {
      sentenceUpgrades.push({
        original: raw2,
        upgraded: `这绝非浮光掠影的浅尝辄止，而是一场向内探寻的精神洗礼——${raw2}，在思辨的澄澈之境中愈显坚笃。`,
        technique: '思辨哲理与立意拔高',
        reason: '由叙事提升至辩证认知层面，用精准的学术级语汇强化思想深度，击中高考议论文满分采分点。'
      });
    } else {
      // Middle school
      sentenceUpgrades.push({
        original: raw2,
        upgraded: `（建议收束方向）围绕“${raw2.slice(0, 24)}${raw2.length > 24 ? '…' : ''}”补写一句由具体经历升华到成长感悟的点题句，与开篇呼应。`,
        technique: '以小见大与主旨点题',
        reason: '用自然收束句把生活小事升华至心智成长，避免结尾仓促或空喊口号。'
      });
    }
  }

  const highlights = [];
  const suggestions = [];

  if (cfg.stage === 'primary_lower') {
    highlights.push('✅ 能够用通顺完整的句子记录身边的事情，词句充满童趣');
    highlights.push('✅ 善于观察生活，表达积极快乐，标点符号使用基本规范');
    suggestions.push('💡 调动“五官感受”：试着写一写摸起来、闻起来或听起来的感觉');
    suggestions.push('💡 多用可爱的叠词（如“红彤彤、蹦蹦跳跳”），让小日记更活泼');
  } else if (cfg.stage === 'primary_upper') {
    highlights.push('✅ 记叙脉络清楚完整，事件起因、经过、结果交代得明明白白');
    highlights.push('✅ 选材贴近真实校园与家庭生活，情感自然真实');
    suggestions.push('💡 动作“慢镜头”刻画：不要一笔带过，把关键的一连串小动作细细写出来');
    suggestions.push('💡 结尾处尝试写一写这件事情给自己的启发，让习作立意更充实');
  } else if (cfg.stage === 'high') {
    highlights.push('✅ 具备较强的问题意识与思维敏锐度，论题切入角度准确');
    highlights.push('✅ 论证框架清晰，能够结合时代背景展开阐述');
    suggestions.push('💡 强化辩证驳论与破立结合，警惕“单一视角”的说教化论证');
    suggestions.push('💡 提升语言的凝练度与文气节奏，运用精准的学术和人文语汇增强思辨力');
  } else {
    // Middle school
    highlights.push('✅ 选材切合初中生真实生活与青春心理，具备较强的感染力');
    highlights.push('✅ 叙事节奏张弛有度，首尾呼应较为自然');
    suggestions.push('💡 强化“动词白描”：少用抽象形容词，多用精准动词刻画关键瞬间');
    suggestions.push('💡 增加环境烘托：用天气、光影、声音衬托人物内心情感波澜');
  }

  // 严格保证五维满分总和(50)与整卷总分(maxScore)算术同源：先算出五维归一化分，再反算 totalScore 或等比对齐，杜绝五维 29/50 顶部却 15/60 的矛盾
  const rawDimScores = {
    depth: Math.max(1, Math.min(10, Math.round((depthScore / 18) * 10 * lengthMultiplier))),
    structure: Math.max(1, Math.min(10, Math.round((structureScore / 17) * 10 * Math.min(1, lengthMultiplier + 0.15)))),
    rhetoric: Math.max(1, Math.min(10, Math.round((rhetoricScore / 17) * 10 * Math.min(1, lengthMultiplier + 0.15)))),
    emotion: Math.max(1, Math.min(10, Math.round((emotionScore / 16) * 10 * Math.min(1, lengthMultiplier + 0.1)))),
    standards: Math.max(1, Math.min(10, Math.round((standardsScore / 10) * 10 * Math.min(1, lengthMultiplier + 0.2))))
  };
  const dimTotal50 = Object.values(rawDimScores).reduce((a, b) => a + b, 0);
  const totalScore = Math.min(maxScore, Math.max(1, Math.round((dimTotal50 / 50) * maxScore)));
  const isHighEssay = cfg.stage === 'high';
  const isPrimaryLowerEssay = cfg.stage === 'primary_lower';
  const isPrimaryUpperEssay = cfg.stage === 'primary_upper';

  const gradeLevelLabel = isPrimaryLowerEssay
    ? (totalScore >= maxScore * 0.85 ? '优秀小写手 (句子通顺·童趣满满)' : totalScore >= maxScore * 0.70 ? '进步小达人 (意思清楚·观察细心)' : '加油小幼苗 (能写完整句·继续丰富画面)')
    : isPrimaryUpperEssay
      ? (totalScore >= maxScore * 0.85 ? '一类习作 (内容具体·真情实感)' : totalScore >= maxScore * 0.70 ? '二类习作 (条理清晰·叙事完整)' : '三类习作 (基础稳健·细节待丰富)')
      : isHighEssay
        ? (totalScore >= maxScore * 0.85 ? '一类文 (思辨深刻·文采斐然)' : totalScore >= maxScore * 0.70 ? '二类文 (观点明确·论证扎实)' : '三类文 (切合题意·思辨待深化)')
        : (totalScore >= maxScore * 0.85 ? '一类文 (立意鲜明·细节生动)' : totalScore >= maxScore * 0.70 ? '二类文 (条理清晰·叙事扎实)' : '三类文 (基础扎实·有待升格)');

  return {
    total_score: totalScore,
    max_score: maxScore,
    isFallback: true,
    fallbackNotice: '当前云端批改引擎暂不可用或繁忙，以下为基于字数、段落与基础语篇特征的本地启发式预估（非最终 AI 精批）。',
    grade_level_label: gradeLevelLabel,
    char_count: charCount,
    para_count: paraCount,
    dimensions: {
      depth: {
        score: rawDimScores.depth,
        label: isPrimaryLowerEssay ? '观察内容' : (isPrimaryUpperEssay ? '中心主题' : (isHighEssay ? '立意思辨' : '立意深度')),
        comment: charCount >= cfg.minWords
          ? (isPrimaryLowerEssay ? '把看到和想到的事情说清楚啦，童真可爱！' : (isPrimaryUpperEssay ? '主题明确，选材贴近真实生活。' : (isHighEssay ? '切题准确，能够围绕核心命题展开思辨剖析。' : '主题立意明确，能够由表及里展现观察。')))
          : (isPrimaryLowerEssay
              ? `字数还可以再多写一两句哦（建议${cfg.minWords}-${cfg.targetWords}字），说说“谁在哪里做什么，心情怎么样”。`
              : isPrimaryUpperEssay
                ? `篇幅略短（建议${cfg.minWords}-${cfg.targetWords}字），可以多补充动作和对话细节。`
                : `字数尚显单薄（期望${cfg.minWords}-${cfg.targetWords}字），建议充实${isHighEssay ? '典型论据与分析' : '关键细节与感悟'}。`)
      },
      structure: {
        score: rawDimScores.structure,
        label: isPrimaryLowerEssay ? '句子顺序' : (isPrimaryUpperEssay ? '段落条理' : (isHighEssay ? '论证结构' : '结构脉络')),
        comment: isPrimaryLowerEssay
          ? (paraCount >= 2 ? '句子排列有顺序，读起来很顺畅！' : '试着按“先看到了什么—接着发生了什么—最后很开心”分句写清楚哦。')
          : isPrimaryUpperEssay
            ? (paraCount >= 3 ? '开头、经过、结尾分段清楚，条理自然。' : '建议分成“开头点题—中间写具体经过—结尾写收获”三个自然段。')
            : (paraCount >= 3 ? '层次清晰，起承转合与段落推进较自然。' : (isHighEssay ? '段落略显单一，建议按“引论—分论剖析—辩证收束”分段布局。' : '段落略显单一，建议按“起因铺垫—高潮细节—升华收束”分段布局。'))
      },
      rhetoric: {
        score: rawDimScores.rhetoric,
        label: isPrimaryLowerEssay ? '好词好句' : (isHighEssay ? '思辨表达' : '词句文采'),
        comment: hasRhetoricKeywords
          ? (isPrimaryLowerEssay ? '用上了形象的好词，画面感真棒！' : '善用修辞与凝练句式，语言富有表现力。')
          : (isPrimaryLowerEssay ? '可以试着加上可爱的叠词或“像……一样”的句子，让小短文更生动！' : (isHighEssay ? '论述偏平铺直叙，可增加辩证设问、排比论证与精准人文语汇。' : '多为陈述句，可适当增加比喻、拟人或动作细节描写。'))
      },
      emotion: {
        score: rawDimScores.emotion,
        label: isPrimaryLowerEssay ? '童趣心情' : (isHighEssay ? '现实关照' : '情感真实'),
        comment: isPrimaryLowerEssay
          ? '读出了小朋友真实的开心或好奇，真棒！'
          : (isHighEssay
              ? '具备一定时代视角，可进一步补充典型案例以增强说服力。'
              : '情感自然流露，如能加入一处具体瞬间会更有感染力。')
      },
      standards: {
        score: rawDimScores.standards,
        label: '书写规范',
        comment: isPrimaryLowerEssay ? '句子通顺，继续保持认真使用逗号和句号的好习惯！' : '标点使用规范，段落格式清晰整洁。'
      }
    },
    highlights,
    suggestions,
    sentence_upgrades: sentenceUpgrades
  };
}

/**
 * Call real LLM to grade essay and generate customized sentence upgrades
 */
async function gradeEssayWithLLM(title, content, grade, reqOrHeaders = {}, promptTheme = '', profileId = 'default', imageBase64 = '') {
  const cfg = getEssayGradeConfig(grade);
  const maxScore = cfg.maxScore;
  const charCount = content.trim().length;
  const paragraphs = content.trim().split(/\n+/).filter(p => p.trim().length > 0);
  const paraCount = paragraphs.length;
  const themeLine = promptTheme && String(promptTheme).trim() ? `\n【命题要求/写作主题】：${String(promptTheme).trim().slice(0, 300)}` : '';
  const imageHint = imageBase64 ? '\n【看图写话原图】：已随本次请求附上原图，请结合画面细节对照评价孩子的观察是否细致、有无遗漏画面要素。' : '';

  const dimLabels = cfg.stage === 'primary_lower'
    ? { depth: '观察内容', structure: '句子顺序', rhetoric: '好词好句', emotion: '童趣心情', standards: '书写规范', levelHint: '优秀小写手 (句子通顺·童趣满满) 或 进步小达人 (观察细心)' }
    : cfg.stage === 'primary_upper'
      ? { depth: '中心主题', structure: '段落条理', rhetoric: '词句文采', emotion: '真情实感', standards: '书写规范', levelHint: '一类习作 (内容具体·真情实感) 或 二类习作 (条理清晰)' }
      : cfg.stage === 'high'
        ? { depth: '深刻思辨', structure: '逻辑严密', rhetoric: '发展等级', emotion: '时代视野', standards: '书写规范', levelHint: '一类文 (思辨深刻·文采斐然) 或 二类文 (论据充实·论证扎实)' }
        : { depth: '切题立意', structure: '结构波澜', rhetoric: '语言表现', emotion: '情感真实', standards: '书写规范', levelHint: '一类文 (立意鲜明·细节生动) 或 二类文 (条理清晰·叙事扎实)' };

  const prompt = `你是一位拥有20年中小学语文教学与阅卷经验的特级教师。请根据【${cfg.stageName}】的国家新课标作文评价标准（${cfg.standard}），对学生的习作《${title || '未命题'}》进行全维度深度诊断，并挑选2-3处具有提升潜力的平淡语句进行逐句点石成金的升格润色。

【学生年级】：${grade || '七年级'}
【年级学段标准】：${cfg.stageName}，期望篇幅【${cfg.minWords} - ${cfg.targetWords} 字】${themeLine}${imageHint}
【习作题目】：${title || '未命题'}
【习作正文】：
${content}

【满分基准】：满分 ${maxScore} 分（严禁擅自修改满分值！）
【年级升格指引】：
- 若为小学1-3年级：以鼓励肯定为主，侧重多感官描摹（视/听/味/嗅/触）、拟人童趣与句子完整，严禁出现“一类文”“论据论证”等中高考术语；
- 若为小学4-6年级：侧重动作细节捕捉、心理特写与生活化比喻，拒绝假大空；
- 若为初中7-9年级：侧重题眼穿透、叙事波澜、环境烘托与融情抒怀；
- 若为高中10-12年级：侧重思辨深刻性、论证逻辑自洽与家国情怀立意。
【输出规范】：必须严格返回一个合法的 JSON 对象，不包含任何 Markdown 格式外的前后缀，字段格式必须与以下结构完全一致：
{
  "total_score": 综合得分(整数，满分${maxScore}分),
  "max_score": ${maxScore},
  "grade_level_label": "得分档次(严格匹配当前学段，如：${dimLabels.levelHint})",
  "char_count": ${charCount},
  "para_count": ${paraCount},
  "dimensions": {
    "depth": { "score": 9, "label": "${dimLabels.depth}", "comment": "${dimLabels.depth}评语(20-40字)" },
    "structure": { "score": 8, "label": "${dimLabels.structure}", "comment": "${dimLabels.structure}评语(20-40字)" },
    "rhetoric": { "score": 8, "label": "${dimLabels.rhetoric}", "comment": "${dimLabels.rhetoric}评语(20-40字)" },
    "emotion": { "score": 9, "label": "${dimLabels.emotion}", "comment": "${dimLabels.emotion}评语(20-40字)" },
    "standards": { "score": 9, "label": "${dimLabels.standards}", "comment": "${dimLabels.standards}评语(20-40字)" }
  },
  "highlights": [
    "✅ 亮点1：具体点评文章最出彩的地方",
    "✅ 亮点2：具体点评细节或立意"
  ],
  "suggestions": [
    "💡 建议1：针对扣分痛点给出针对性可操作建议",
    "💡 建议2：如何贴合该年级写作要求提分"
  ],
  "sentence_upgrades": [
    {
      "original": "从原文中摘录的一句具体平淡句子(必须来自原文)",
      "upgraded": "由你亲笔润色后的年级适龄高分金句",
      "technique": "所用修辞技巧",
      "reason": "名师提分点拨(说明为何这样改适合该年级并能打动阅卷老师)"
    }
  ]
}`;

  const requestParts = [{ text: prompt }];
  if (imageBase64 && typeof imageBase64 === 'string') {
    const dataUrlMatch = imageBase64.match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,(.+)$/i);
    if (dataUrlMatch) {
      requestParts.push({
        inline_data: {
          mime_type: dataUrlMatch[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : dataUrlMatch[1].toLowerCase(),
          data: dataUrlMatch[2]
        }
      });
    }
  }

  const options = {
    method: 'POST',
    profileId,
    headers: {
      'Content-Type': 'application/json',
      ...extractClientAiHeaders(reqOrHeaders)
    },
    body: JSON.stringify({
      contents: [{ parts: requestParts }],
      generationConfig: {
        temperature: 0.4,
        maxOutputTokens: 3072,
        responseMimeType: 'application/json',
        thinkingConfig: { thinkingBudget: 0 }
      }
    })
  };

  const response = await fetchWithKeyRotation(buildChatURL, options, 2, 32000);
  if (!response.ok) {
    const err = new Error(`LLM upstream returned status ${response.status}`);
    err.statusCode = response.status;
    throw err;
  }
  const rawData = await response.json();
  const text = extractLlmText(rawData);
  if (!text) throw new Error('Empty text from LLM response');

  const parsed = extractAndParseJson(text);
  if (!parsed || typeof parsed.total_score !== 'number' || !parsed.dimensions) {
    throw new Error('Malformed JSON structure from LLM essay grader');
  }

  // 校准五维小分(每项0-10)并与总分算术对齐，消除五维合计与总分比例严重脱节
  const dimKeys = ['depth', 'structure', 'rhetoric', 'emotion', 'standards'];
  let validDims = 0;
  let dimSum = 0;
  for (const dk of dimKeys) {
    if (parsed.dimensions[dk] && typeof parsed.dimensions[dk].score === 'number') {
      parsed.dimensions[dk].score = Math.min(10, Math.max(1, Math.round(parsed.dimensions[dk].score)));
      parsed.dimensions[dk].label = dimLabels[dk] || parsed.dimensions[dk].label;
      dimSum += parsed.dimensions[dk].score;
      validDims++;
    }
  }
  const rawTotal = Math.min(maxScore, Math.max(1, Math.round(parsed.total_score)));
  const impliedTotal = validDims === 5 ? Math.min(maxScore, Math.max(1, Math.round((dimSum / 50) * maxScore))) : rawTotal;
  parsed.total_score = Math.abs(rawTotal - impliedTotal) > Math.ceil(maxScore * 0.12) ? impliedTotal : rawTotal;
  parsed.max_score = maxScore;
  parsed.char_count = charCount;
  parsed.para_count = paraCount;
  if (!Array.isArray(parsed.sentence_upgrades) || parsed.sentence_upgrades.length === 0) {
    const fallback = heuristicEssayEvaluation(title, content, grade);
    parsed.sentence_upgrades = fallback.sentence_upgrades;
  }
  return parsed;
}

/**
 * POST /api/essay/ocr-handwriting
 * 方格作文纸/手写习作拍照 OCR 识字导入（忠实还原学生原句与段落，绝不代改错别字以保证阅卷客观；skipQuotaCount 避免与精批重复扣费）
 */
router.post('/essay/ocr-handwriting', withUploadGuard(essayOcrUpload.single('image')), requireQuotaOrVip('essay'), async (req, res) => {
  try {
    const imageBuffer = req.file?.buffer;
    if (!imageBuffer) {
      return res.status(400).json({ error: '请先拍照或从相册选择手写作文照片' });
    }
    const detectedMime = detectImageFormat(imageBuffer);
    if (!detectedMime) {
      return res.status(400).json({ error: '上传文件不是有效的图片格式，请重新拍摄或选择 JPG/PNG/WebP 照片' });
    }

    const base64Image = imageBuffer.toString('base64');
    const clientHeaders = extractClientAiHeaders(req);
    const reqPreferredModel = req.body?.model || req.headers?.['x-preferred-model'] || '';
    const isVisionCapable = reqPreferredModel && (
      String(reqPreferredModel).toLowerCase().includes('gemini') ||
      isOpenAiVisionModel(String(reqPreferredModel))
    );

    const sfKey = (clientHeaders['x-siliconflow-api-key'] || process.env.SILICONFLOW_API_KEY || '').trim();
    const dsKey = (clientHeaders['x-dashscope-api-key'] || process.env.DASHSCOPE_API_KEY || '').trim();
    const zpKey = (clientHeaders['x-zhipu-api-key'] || process.env.ZHIPU_API_KEY || '').trim();
    const dpKey = (clientHeaders['x-deepseek-api-key'] || process.env.DEEPSEEK_API_KEY || '').trim();

    let defaultVisionModel = config.CHAT_MODEL || 'gemini-3.8-flash';
    if (sfKey) defaultVisionModel = 'Qwen/Qwen3-VL-30B-A3B-Instruct';
    else if (dsKey) defaultVisionModel = 'qwen3-vl-plus';
    else if (zpKey) defaultVisionModel = 'glm-4.6v-flash';
    else if (dpKey && !config.API_KEYS?.length && !clientHeaders['x-gemini-api-key']) defaultVisionModel = 'deepseek-flash';

    const rawVisionModel = isVisionCapable ? String(reqPreferredModel) : defaultVisionModel;
    const visionModel = resolveTieredModel(req, rawVisionModel, config.CHAT_MODEL || 'gemini-3.8-flash');

    const ocrPrompt = `你是一位严谨的语文手写作文方格纸 OCR 识别助手。
请忠实、逐字、按自然段识别图片中学生手写的作文内容（自动忽略方格作文纸边缘印制的字数刻度如 200/400/600/800、页眉栏与老师批改符号）。
【绝对铁律】：
1. 必须 100% 忠实还原学生手写原文，即使遇到错别字、病句或标点不当，也严禁擅自润色或替学生修改，以保证后续名师阅卷评分的客观真实！
2. 自然段之间使用换行符 \\n\\n 分隔；若有明显居中的作文题目则提取到 title 字段，无标题则 title 留空字符串。
3. 若图片模糊或不含作文正文，返回空字符串 content。
严格返回纯 JSON（不要带额外文字）：
{
  "title": "提取的作文题目（无则留空）",
  "content": "按自然段还原的作文正文"
}`;

    const ocrOptions = {
      method: 'POST',
      profileId: req.auth?.activeProfileId || 'default',
      skipQuotaCount: true,
      totalBudgetMs: 36000,
      headers: {
        'Content-Type': 'application/json',
        ...clientHeaders
      },
      body: JSON.stringify({
        contents: [{
          parts: [
            { inline_data: { mime_type: detectedMime, data: base64Image } },
            { text: ocrPrompt }
          ]
        }],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 4096,
          responseMimeType: 'application/json',
          thinkingConfig: { thinkingBudget: 0 }
        }
      })
    };

    const aiRes = await fetchWithKeyRotation(buildChatURL, ocrOptions, 2, 28000, visionModel, false);
    if (!aiRes.ok) {
      return res.status(502).json({ error: '手写识字通道繁忙，请稍后重试或直接粘贴正文' });
    }
    const aiData = await aiRes.json();
    const rawText = extractLlmText(aiData);
    const parsed = extractAndParseJson(rawText);

    const extractedTitle = typeof parsed?.title === 'string' ? parsed.title.trim().slice(0, 120) : '';
    const extractedContent = typeof parsed?.content === 'string'
      ? parsed.content.trim()
      : String(rawText || '').replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();

    if (!extractedContent || extractedContent.length < 5) {
      return res.status(422).json({ error: '未能清晰识别出作文手写文字，请在光线充足处垂直平铺重拍' });
    }

    return res.json({
      success: true,
      data: {
        title: extractedTitle,
        content: extractedContent.slice(0, 9500)
      }
    });
  } catch (err) {
    const msg = String(err?.message || '');
    logger.warn('[Essay OCR] Handwriting OCR failed:', msg);
    if (/NO_API_KEY|API Key|missing key|未配置/i.test(msg)) {
      return res.status(401).json({ error: '手写作文拍照识字需要配置可用 AI API Key，请先在右上角【设置】配置或直接输入作文内容。' });
    }
    if (/429|QUOTA_EXHAUSTED|rate limit/i.test(msg)) {
      return res.status(429).json({ error: '当前手写识字请求拥堵，请 10 秒后重试或先手动粘贴正文。' });
    }
    return res.status(502).json({ error: '手写作文识字暂时不可用，请重试或手动输入正文' });
  }
});

/**
 * POST /api/essay/grade-and-upgrade
 * 中高考作文全维度名师精批与逐句升格接口
 */
router.post('/essay/grade-and-upgrade', requireQuotaOrVip('essay'), async (req, res) => {
  try {
    const { title, content, grade, prompt_theme, image_base64 } = req.body;

    if (!content || typeof content !== 'string' || content.trim().length < 20) {
      return res.status(400).json({ error: '作文内容过短，请至少输入 20 字以上以便名师深入批阅！' });
    }
    if (content.length > 10000) {
      return res.status(400).json({ error: '作文内容过长（上限 10000 字），请精简后再提交批阅！' });
    }

    const profileId = req.auth?.activeProfileId || 'default';
    try {
      // 传入完整 req 对象，确保 extractClientAiHeaders 能识别 req._allowPremiumModel，不再静默降级 VIP 旗舰模型
      const llmResult = await gradeEssayWithLLM(title, content, grade, req, prompt_theme, profileId, image_base64);
      logger.info(`[Essay] Successfully graded essay "${title || '未命题'}" via LLM rubric.`);
      return res.json({ success: true, data: llmResult, engine: 'llm-rubric', isFallback: false });
    } catch (llmErr) {
      const errMsg = String(llmErr?.message || '');
      logger.warn(`[Essay] LLM grading failed or unavailable (${errMsg}), falling back to expert rubric heuristics.`);
      const heuristicResult = heuristicEssayEvaluation(title, content, grade);
      let fallbackNotice = '云端名师 AI 批改引擎当前繁忙或返回格式波动，已切换本地教研规则先行预估（可稍后点击重试获取 AI 逐字精批）。';
      let fallbackReason = 'upstream_busy';
      if (/NO_API_KEY|API Key|missing key|未配置/i.test(errMsg)) {
        fallbackNotice = '当前未检测到可用 AI 大模型密钥，已启用本地教研基础规则预估；在右上角设置配置 API Key 后即可开启名师逐字精批。';
        fallbackReason = 'no_api_key';
      } else if (/429|QUOTA_EXHAUSTED|rate limit/i.test(errMsg)) {
        fallbackNotice = '云端 AI 模型当前请求拥堵（限流中），本次先提供本地规则预估，请 10 秒后重试获取完整 AI 精批。';
        fallbackReason = 'rate_limited';
      } else if (/timeout|AbortError/i.test(errMsg)) {
        fallbackNotice = '云端 AI 精批响应超时，本次先展示本地规则预估，建议稍后重试。';
        fallbackReason = 'timeout';
      }
      heuristicResult.fallbackNotice = fallbackNotice;
      return res.json({
        success: true,
        data: heuristicResult,
        engine: 'expert-rubric-fallback',
        isFallback: true,
        fallbackReason,
        fallbackNotice
      });
    }
  } catch (err) {
    logger.error('[Essay] Evaluation failed:', err);
    res.status(500).json({ error: '作文批改服务异常，请稍后重试' });
  }
});

module.exports = {
  router,
  getEssayGradeConfig,
  heuristicEssayEvaluation,
  gradeEssayWithLLM
};
