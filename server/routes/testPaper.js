const express = require('express');
const router = express.Router();
const { fetchWithKeyRotation, buildChatURL } = require('../services/embedding');
const { extractClientAiHeaders } = require('../utils/aiHeaders');
const { logApiUsage } = require('../services/usage');

function hasClientCustomAiKey(req) {
  const h = extractClientAiHeaders(req) || {};
  return Boolean(
    h['x-gemini-api-key'] || h['x-deepseek-api-key'] || h['x-siliconflow-api-key'] ||
    h['x-dashscope-api-key'] || h['x-zhipu-api-key'] || h['x-custom-api-key']
  );
}

function getClientAiHeaders(req) {
  return {
    'Content-Type': 'application/json',
    ...extractClientAiHeaders(req)
  };
}
const { getSqliteDb } = require('../db/init');
const logger = require('../services/logger');
const { NODE_ENV } = require('../config');
const fs = require('fs');
const path = require('path');
const { getChapters } = require('../utils/dataLoader');
const { GRADE_ALIASES, getCurriculumBoundaryRule } = require('../prompts/guidelines');
const { decryptField } = require('../utils/crypto');
const { diagnosePrerequisiteKnowledge, formatGraphRAGPromptSection } = require('../services/knowledgeGraph');
const {
  lookupCanonicalQuestion,
  buildCanonicalGradeSql,
  isCleanInScopeCanonicalQuestion
} = require('../services/canonicalQuestions');
const {
  getNonMathSemesterBank,
  getMathSemesterPools
} = require('../services/semesterFallbackBank');
const { extractAndParseJson, extractLlmText } = require('../utils/jsonParser');
const { sendToNetworkPrinter, formatExamForPrinter } = require('../services/printerService');
const { isVerifiedAdminRequest } = require('../utils/adminAuth');
const { resolveAuthorizedProfileId } = require('../middleware/auth');
const { parseGradeNumber } = require('../utils/gradeParser');
const { formatStudentSalutation } = require('../utils/studentName');



/**
 * 拼装出题的 System Prompt (三段式 150分制)
 */
function getGeneratePrompt(grade, subject, type, chapterName, chapterDesc, syllabusStr, knowledgePoints, region, examYear) {
  const gradeNames = {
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
  const friendlyGrade = gradeNames[grade] || grade;
  const rawGrade = grade ? String(grade).split('_')[0] : '';
  const isLowerGrade = ['1', '2', '3'].includes(rawGrade); // 1-3年级为小学低段
  const isPrimaryUpper = ['4', '5', '6'].includes(rawGrade); // 4-6年级为小学高段
  const isPrimarySchool = isLowerGrade || isPrimaryUpper;
  const isHighSchool = ['10', '11', '12'].includes(rawGrade); // 10-12年级为高中阶段
  const boundaryRule = getCurriculumBoundaryRule(grade, subject);

  let scopeStr = '';
  if (type === 'custom' && knowledgePoints) {
    // Sanitize knowledge points to prevent prompt injection
    const sanitizedPoints = String(knowledgePoints)
      .slice(0, 100) // limit length
      .replace(/[^\w\u4e00-\u9fa5\s,，.。;；、-]/gi, '') // only allow alphanumeric, CJK, and basic punctuation
      .replace(/(ignore|prompt|system|instruction|bypass|forget)/gi, ''); // remove injection keywords

    scopeStr = `当前测试范围为用户主动要求的知识点：【${sanitizedPoints}】。请紧扣这些自定义知识点出题，确保全面覆盖用户的学习需求。`;
  } else if (type === 'gaokao_hit') {
    const reg = region || '新高考全国卷 (I卷/II卷/新课标)';
    const yr = examYear || '近十年高考真题与最新命题趋势';
    scopeStr = `当前测试范围为【🎯 高考高频押题与必考母题密卷（${reg}·${yr}）】。
【高考命题核心指导思想】
1. 聚焦历年全国高考卷高频命题模型与常考经典母题：
   - 数学：导数极值点偏移/双变量/构造函数不等式、圆锥曲线定点定值/斜率和积、立体几何空间向量建系、阿波罗尼斯圆、数列放缩与错位相减等。
   - 物理：双导轨电磁感应微元法/安培力做功、带电粒子在复合场/交变场偏转、天体运动变轨追及、动量与能量综合碰撞模型等。
   - 化学：工业工艺流程题（沉淀转化/离子除杂）、化学反应速率与Kp/Kc平衡图象分析、电化学双极反应式书写与膜反应、有机合成路线设计（官能团保护/碳链增长）。
   - 生物：遗传致死比例分析与系谱图推导、光合呼吸呼吸熵动态分析、PCR与基因工程载体构建、生态系统能量流动与平衡模型。
   - 语文：论述类文本论证逻辑剖析、文言文断句与官职实词、古诗词情景交融与手法辨析、高考任务驱动型大作文（思辨性与家国情怀）。
   - 英语：七选五篇章逻辑衔接、完形填空语境语义辨析、语法填空词性派生与非谓语、读后续写/应用文高分句型表达。
   - 历史/政治/地理：新情境材料解析、历史唯物主义与时空观念、哲学唯物辩证与时代热点分析、等高线/锋面气旋地理图表判读。
2. 试题严格对标全国高考卷的信度、效度、区分度与真实命题风格，坚决剔除陈旧偏怪题，突出考查思维进阶与模型提炼。`;
  } else if (type === 'real_exam') {
    const reg = region || (isHighSchool ? '新高考名校示范大卷' : '全国百强重点名校');
    const yr = examYear || '2025-2026';
    const examStageTitle = isHighSchool
      ? (rawGrade === '12' ? '高考/高三全真模拟示范大卷' : `${friendlyGrade}名校期末统考全真模拟示范大卷`)
      : (rawGrade === '9'
          ? '中考/九年级全真模拟示范大卷'
          : (isPrimarySchool
              ? `${friendlyGrade}重点小学期末统考全真模拟示范大卷`
              : `${friendlyGrade}重点中学期末统考全真模拟示范大卷`));
    scopeStr = `当前测试范围为【${reg}·${yr}学年${examStageTitle}】。请严格对标各省名校${friendlyGrade}统考试卷的命题结构与难度阶梯，严格限定在【${friendlyGrade}】及以前已学章节内（严禁超前引入尚未学习的下册或高年级超纲考点！），既包含基础巩固考点，又包含本册综合创新与压轴思维题。`;
  } else if (type === 'unit' && chapterName) {
    scopeStr = `当前测试范围为特定单元章节：《${chapterName}》（章节描述：${chapterDesc}）。
【重中之重】虽然这是单元测试，但你必须**严格保持下方规定的大考题量和总分（绝不允许删减题数！）**。如果本单元缺少某种题型的素材（例如本单元没有古诗文或文言文），请你引入相关的课外拓展素材，或者将其他考点的题量翻倍填补，务必凑齐规定的总题目数和总分值，保证试卷的体量足够庞大和严肃！`;
  } else if (type === 'midterm') {
    scopeStr = '当前测试范围为期中（半期）综合测试。请综合考查该学期前半段的核心考点。';
  } else {
    scopeStr = '当前测试范围为期末综合测试。请进行全册综合大考查，题目要有层次和综合性。';
  }

  let syllabusGuideline = '';
  if (syllabusStr) {
    let targetSyllabus = syllabusStr;
    if (type === 'midterm') {
      const lines = syllabusStr.split('\n');
      const halfLength = Math.ceil(lines.length / 2);
      targetSyllabus = lines.slice(0, halfLength).join('\n');
    }
    
    syllabusGuideline = `
【极重要：官方教学大纲与知识范围限制（严禁超纲出题）】
以下是该学期对应的课程单元目录：
${targetSyllabus}

【出题约束】
1. 所有题目考查的知识点，必须严格限制在上述列出的单元目录范围内，绝不能超出该范围。
2. 严禁出任何大纲之外的超前/超纲概念！例如，如果当前是三年级（3_up 或 3_down），绝对不能在题目中出现四年级或以上才学的内容（如“三角形内角和等于180度”、“平移与平行线交线角”、“二元一次方程组”等高年级考点）。
3. 题目设计需分布合理，重点突出。
`;
  }

  let cognitiveGuidelines = '';
  if (isLowerGrade) {
    cognitiveGuidelines = `学生处于低年级（${friendlyGrade}）阶段。
出题要求：
1. 语言表达要生动具体，多使用贴近学生生活或学习的具体场景（例如：“小明带了10元钱去文具店买铅笔...”、“池塘里有5只青蛙...”）。
2. 客观选择题选项干扰项描述不要过于晦涩或复杂，选项要直观。
3. 解答题主要考查基础的综合应用，要求步骤简单明了，配有亲切的指引语。`;
  } else if (isHighSchool) {
    cognitiveGuidelines = `学生处于高中/高考冲刺（${friendlyGrade}）阶段，试卷必须严格遵循教育部考试中心命题规范与新高考评价体系（一核四层四翼）。
出题要求：
1. 试题紧密围绕学科核心素养，注重创设真实情境（学术探索情境、生产生活情境），设问有层层递进的梯度。
2. 考查高频经典模型与变式推导，绝不出偏怪假题，严谨规范。
3. 客观题具有良好的区分度，多选题必须明确标注漏选得分规则；解答题设问清晰，步骤分明。`;
  } else {
    cognitiveGuidelines = `学生处于中高年级（${friendlyGrade}）阶段，题目必须科学、严密、严谨，符合正式考试的表达风格。
出题要求：
1. 概念表述必须绝对准确，题意清晰无歧义，符合人教版教学大纲要求。
2. 试卷设计必须严谨、细致。`;
  }

  let examStructure = '';
  // 严格遵守学段分册边界：仅高三（12年级）开放跨全册高考押题，高一/高二严禁解除已学章节边界！
  const isFullGaokaoScope = rawGrade === '12';
  if (isHighSchool) {
    if (subject === '数学') {
      examStructure = isFullGaokaoScope
        ? `【极其重要】整套试卷满分 150 分，时间 120 分钟。必须包含 19 道题，严格按照新高考数学真实结构：
一、单项选择题（共 8 道题，第 1-8 题，每小题 5 分，共 40 分，考查集合复数、平面向量、函数性质、圆锥曲线基础等）
二、多项选择题（共 3 道题，第 9-11 题，每小题 6 分，共 18 分。在每题给出的四个选项中，有多项符合题目要求，全部选对得 6 分，部分选对得部分分，有选错的得 0 分）
三、填空题（共 3 道题，第 12-14 题，每小题 5 分，共 15 分）
四、解答题（共 5 道题，第 15-19 题，共 77 分。包含：第15题解三角形/数列 13分；第16题立体几何空间向量建系 15分；第17题概率与统计分布列 15分；第18题解析几何圆锥曲线综合 17分；第19题导数极值点与不等式综合压轴 17分）。`
        : `【极其重要】整套试卷满分 150 分，时间 120 分钟。必须严格包含 19 道题，题型对标新高考，但【所有考点必须 100% 严格限定在 ${friendlyGrade} 及以前已学章节内，绝对严禁超前考查尚未学习的导数、数列、圆锥曲线或空间向量！】：
一、单项选择题（共 8 道题，第 1-8 题，每小题 5 分，共 40 分，紧扣 ${friendlyGrade} 已学核心概念）
二、多项选择题（共 3 道题，第 9-11 题，每小题 6 分，共 18 分）
三、填空题（共 3 道题，第 12-14 题，每小题 5 分，共 15 分）
四、解答题（共 5 道题，第 15-19 题，分值分别为 13分、15分、15分、17分、17分，共 77 分，全部围绕 ${friendlyGrade} 本册核心章节由浅入深命制，严禁超纲！）。`;
    } else if (subject === '物理') {
      examStructure = isFullGaokaoScope
        ? `【极其重要】整套试卷满分 100 分，时间 75 分钟。必须包含 15 道题，严格按照新高考物理结构：
一、单项选择题（共 7 道题，第 1-7 题，每小题 4 分，共 28 分）
二、多项选择题（共 3 道题，第 8-10 题，每小题 5 分，共 15 分）
三、非选择题（共 5 道大题，第 11-15 题，共 57 分。第 11 题力学实验 6 分；第 12 题电学实验 10 分；第 13 题力学/热学计算 10 分；第 14 题带电粒子在复合场运动 14 分；第 15 题电磁感应双导轨微元综合压轴 17 分）。`
        : `【极其重要】整套试卷满分 100 分，时间 75 分钟。必须严格包含 15 道题，考点 100% 严格限定在【${friendlyGrade}】已学章节内（严禁超前出高二尚未学习的电磁感应、复合场洛伦兹力或电学实验！）：
一、单项选择题（共 7 道题，第 1-7 题，每小题 4 分，共 28 分）
二、多项选择题（共 3 道题，第 8-10 题，每小题 5 分，共 15 分）
三、非选择题（共 5 道大题，第 11-15 题，分值分别为 6分、10分、10分、14分、17分，共 57 分：前两题为 ${friendlyGrade} 本册物理实验探究，后三题为本册核心物理过程综合计算）。`;
    } else if (subject === '化学') {
      examStructure = isFullGaokaoScope
        ? `【极其重要】整套试卷满分 100 分，时间 75 分钟。必须包含 15 道题，严格按照新高考化学结构：
一、单项选择题（共 11 道题，第 1-11 题，每小题 4 分，共 44 分）
二、非选择题大题（共 4 道大题，第 12-15 题，每题 14 分，共 56 分：工业化工流程、化学反应原理与平衡常数、综合实验定量分析、有机化学合成推断）。`
        : `【极其重要】整套试卷满分 100 分，时间 75 分钟。必须严格包含 15 道题，考点 100% 严格限定在【${friendlyGrade}】已学章节内（高一严禁超前出平衡常数 Kp、盐类水解 Ksp 滴定曲线或多步芳香族有机合成！）：
一、单项选择题（共 11 道题，第 1-11 题，每小题 4 分，共 44 分）
二、非选择题大题（共 4 道大题，第 12-15 题，每题 14 分，共 56 分，紧密围绕 ${friendlyGrade} 本册元素化合物、实验探究与化学计量/原理命制）。`;
    } else if (subject === '生物') {
      examStructure = isFullGaokaoScope
        ? `【极其重要】整套试卷满分 100 分，时间 75 分钟。必须包含 15 道题，严格按照新高考生物结构：
一、单项选择题（共 10 道题，第 1-10 题，每小题 4 分，共 40 分）
二、非选择题大题（共 5 道大题，第 11-15 题，每题 12 分，共 60 分：光合与细胞代谢、稳态调节、遗传规律、生态系统、基因工程与PCR）。`
        : `【极其重要】整套试卷满分 100 分，时间 75 分钟。必须严格包含 15 道题，考点 100% 严格限定在【${friendlyGrade}】已学章节内（高一上严禁出减数分裂/遗传定律/稳态/生态/PCR；高一下严禁出稳态/生态/PCR！）：
一、单项选择题（共 10 道题，第 1-10 题，每小题 4 分，共 40 分）
二、非选择题大题（共 5 道大题，第 11-15 题，每题 12 分，共 60 分，全部围绕 ${friendlyGrade} 本册核心生理过程与实验探究设问）。`;
    } else if (subject === '语文') {
      examStructure = `【极其重要】整套试卷满分 150 分，时间 120 分钟。必须包含 15 道精品题，严格按照新高考语文五大核心板块：
一、现代文阅读I（论述/信息类文本，第 1-3 题，第1题附精炼论述选段，共 20 分）
二、现代文阅读II（文学类文本，第 4-6 题，第4题附精炼文学选段，共 20 分）
三、古代诗文阅读（文言文阅读第 7-9 题共 20 分；古诗词赏析第 10-11 题共 10 分；名篇名句默写第 12 题 10 分，共 40 分）
四、语言文字运用（成语语境与病句逻辑，第 13-14 题，共 10 分）
五、写作（第 15 题高考任务驱动型思辨大作文，60 分）。`;
    } else if (subject === '英语') {
      examStructure = `【极其重要】整套试卷满分 150 分，时间 120 分钟。必须包含 16 道精品题，严格覆盖新高考英语全题型：
一、核心语法与完形语境单选（共 6 题，第 1-6 题，每题 5 分，共 30 分）
二、深度阅读理解（共 6 题，第 7-12 题，提供 2 篇不同体裁的高考地道英文语篇，每篇配 3 题，每题 10 分，共 60 分。在第7题和第10题题干中给出对应语篇）
三、语篇语法填空（共 2 题，第 13-14 题，每题 10 分，共 20 分）
四、应用文写作与读后续写（共 2 题，第 15 题应用文 15 分，第 16 题读后续写 25 分，共 40 分）。`;
    } else if (['历史', '思想政治', '政治', '道德与法治', '道法', '地理'].includes(subject)) {
      examStructure = `【极其重要】整套试卷满分 100 分，时间 75 分钟。必须包含 15 道精品题，严格按照新高考结构出题：
一、单项选择题（共 12 小题，第 1-12 题，每小题 4 分，共 48 分）
二、非选择综合材料大题（共 3 道综合大题，第 13-15 题：第13题 16 分、第14题 18 分、第15题 18 分，共 52 分。紧扣学术背景与核心素养情境展开设问）。`;
    } else {
      examStructure = `【极其重要】整套试卷满分 100 分。请提供 15 道精品题，包含选择、填空与解答大题。`;
    }
  } else if (isLowerGrade) {
    if (subject === '数学') {
      const lowerMathScopeHint = rawGrade === '1'
        ? '仅限 20/100 以内加减法、整时钟表与基础立体/平面图形辨认，绝对严禁出现乘法(×)、除法(÷)、厘米/米、克/千克或周长面积！'
        : (rawGrade === '2'
            ? (grade === '2_up'
                ? '仅限 100 以内加减法、米和厘米、角的初步认识与表内乘法(×)，严禁出现除法(÷)、余数、克和千克或周长面积！'
                : '仅限 100 以内加减法、表内乘除法、有余数除法、万以内数与克和千克，严禁出现周长面积、分数或小数！')
            : (grade === '3_up'
                ? '侧重时分秒、万以内加减、多位数乘一位数、倍的认识、长方形正方形周长与分数初步，严禁出现面积（平方厘米/平方米）或小数运算！'
                : '侧重除数是一位数除法、两位数乘两位数、长方形正方形面积、年月日与小数初步，严禁出现三角形内角和或方程！'));
      examStructure = `【极其重要】小学低段（${friendlyGrade}）整套试卷满分 100 分，时间 40 分钟。必须严格包含 14 道题（${lowerMathScopeHint}）：
一、选择题（共 5 道题，第 1-5 题，每小题 4 分，共 20 分）
二、填空题（共 5 道题，第 6-10 题，每小题 6 分，共 30 分）
三、看清题意算一算与生活应用题（共 4 道题，第 11-14 题：第11-12题每题 12 分，第13-14题每题 13 分，共 50 分。贴近购物、排队、分水果等趣味场景）。`;
    } else if (subject === '语文') {
      examStructure = `【极其重要】小学低段（${friendlyGrade}）整套试卷满分 100 分，时间 40 分钟。必须严格包含 12 道题（严禁出现文言文或 600 字长作文！）：
一、字词拼音与基础选择（共 5 道选择题，第 1-5 题，每题 6 分，共 30 分）
二、词语积累与古诗填空（共 4 道填空题，第 6-9 题，每题 5 分，共 20 分）
三、趣味短文阅读（共 2 道题，第 10-11 题，每题 15 分，共 30 分。第 10 题提供 150-250 字童话/生活短文）
四、看图/情境写话（第 12 题，20 分，要求写一段 80-150 字通顺生动的话）。`;
    } else if (subject === '英语') {
      examStructure = `【极其重要】小学低段（${friendlyGrade}）英语试卷满分 100 分，时间 40 分钟。必须严格包含 12 道题：
一、基础词汇与日常交际单选（共 6 题，每题 6 分，共 36 分）
二、单词拼写与句型填空（共 4 题，每题 8 分，共 32 分）
三、短对话理解与仿写句子（共 2 题，每题 16 分，共 32 分）。`;
    } else {
      examStructure = `【极其重要】小学低段整套试卷满分 100 分，共 12 道题，包含选择、填空与基础应用。`;
    }
  } else if (isPrimaryUpper) {
    if (subject === '数学') {
      examStructure = `【极其重要】小学高段（${friendlyGrade}）整套试卷满分 100 分，时间 60 分钟。必须严格包含 18 道题（严禁使用初中负数、一元二次方程或全等证明！）：
一、选择题（共 6 道题，第 1-6 题，每小题 3 分，共 18 分）
二、填空题（共 6 道题，第 7-12 题，每小题 4 分，共 24 分）
三、计算与综合应用解答题（共 6 道题，第 13-18 题：第13-14题每题 8 分，第15-16题每题 10 分，第17-18题每题 11 分，共 58 分。考查四则简便运算、平面/立体图形面积体积、分数/小数/比例与生活应用）。`;
    } else if (subject === '语文') {
      examStructure = `【极其重要】小学高段（${friendlyGrade}）整套试卷满分 100 分，时间 60 分钟。必须严格包含 14 道题（以小学古诗词与记叙文为主，作文 350-450 字）：
一、基础知识选择（共 5 道题，每题 4 分，共 20 分）
二、古诗词名句默写与词语填空（共 4 道题，每题 5 分，共 20 分）
三、现代文阅读理解（共 4 道题，第 10-13 题，第 10 题含 400 字左右短文，共 30 分）
四、习作表达（第 14 题，30 分，要求写一篇 350-450 字记叙文）。`;
    } else if (subject === '英语') {
      examStructure = `【极其重要】小学高段（${friendlyGrade}）英语试卷满分 100 分，时间 60 分钟。必须严格包含 15 道题：
一、单项选择（共 8 题，每题 4 分，共 32 分）
二、词汇变形与句型填空（共 4 题，每题 6 分，共 24 分）
三、短文阅读理解（共 2 题，每题 12 分，共 24 分）
四、小作文（第 15 题，20 分，50-70 词）。`;
    } else {
      examStructure = `【极其重要】小学高段整套试卷满分 100 分，共 15 道题，包含选择、填空与综合解答。`;
    }
  } else {
    if (subject === '数学') {
      examStructure = `【极其重要】整套试卷满分 150 分，时间 90 分钟。必须严格包含 16 道精品真题，按照标准期中期末统考结构：
一、单项选择题（共 8 道题，第 1-8 题，每小题 5 分，共 40 分）
  - 考查本册核心代数与几何概念，标准答案必须是 A、B、C、D。
二、填空题（共 4 道题，第 9-12 题，每小题 5 分，共 20 分）
  - 标准答案必须是一个确定的数值或最简数学表达式。
三、解答题（共 4 道精品大题，第 13-16 题，共 90 分）
  - 第 13 题（20 分）：基础计算或代数式化简求值；
  - 第 14 题（22 分）：方程/不等式或实际应用建模题；
  - 第 15 题（24 分）：本册核心几何推理与证明题；
  - 第 16 题（24 分）：本册综合压轴探究大题（绝不跨册超纲！）。`;
    } else if (subject === '语文') {
      examStructure = `【极其重要】整套试卷满分 150 分，时间 120 分钟。必须严格包含 15 道精品题，按照真实期中期末统考结构：
一、积累与运用（共 5 道选择题，第 1-5 题，每题 5 分，包含字音字形、成语、病句、文学文化常识，共 25 分）
二、古诗文名句默写（共 3 道填空题，第 6-8 题，每题 5 分，共 15 分）
三、文言文阅读（共 3 题，第 9-11 题，包含实词解释、句子翻译、文意理解，共 25 分，在第9题题干提供本册或课外短小文言选段）
四、现代文阅读（共 3 题，第 12-14 题，共 35 分，在第12题题干提供一篇精炼完整的文学/说明选文并设问）
五、作文（第 15 题，提供命题或材料要求写一篇 600 字以上文章，分值 50 分）。`;
    } else if (subject === '英语') {
      examStructure = `【极其重要】整套试卷满分 150 分，时间 90 分钟。必须严格包含 16 道精品题，覆盖真实统考全题型：
一、单项选择与完形语境（语法、词汇与交际，共 8 题，第 1-8 题，每题 5 分，共 40 分）
二、阅读理解（提供 2 篇不同体裁的地道英文短文，每篇配 2 道选择题，共 4 题，第 9-12 题，每题 10 分，共 40 分。在第9题与第11题题干给出对应短文）
三、词汇运用与句型转换填空（共 3 题，第 13-15 题，每题 10 分，共 30 分）
四、书面表达（第 16 题，提供具体情境要求写一篇 80-100 词英语短文，分值 40 分）。`;
    } else if (subject === '物理' || subject === '化学') {
      examStructure = `【极其重要】整套试卷满分 100 分，时间 90 分钟。必须严格包含 15 道精品题，按照真实期中期末结构：
一、单项选择题（共 8 题，第 1-8 题，每题 4 分，共 32 分）
二、填空题（共 4 题，第 9-12 题，每题 5 分，共 20 分，结合生活与实验场景）
三、实验探究题（第 13 题，22 分，围绕本册核心实验分小问考查原理与误差分析）
四、计算与综合应用题（共 2 大题，第 14-15 题，每题 13 分，共 26 分，要求公式与步骤清晰）。`;
    } else if (subject === '历史') {
      examStructure = `【极其重要】整套试卷满分 50 分。必须严格包含 13 道精品题：
一、单项选择题（共 10 小题，第 1-10 题，每小题 2 分，共 20 分）
二、材料解析非选择题（共 3 大题，第 11-13 题，每题 10 分，共 30 分，给出详实史料分问作答）。`;
    } else if (subject === '道德与法治' || subject === '道法' || subject === '政治') {
      examStructure = `【极其重要】整套试卷满分 50 分。必须严格包含 13 道精品题：
一、选择题（本大题共 10 小题，第 1-10 题，每小题 2 分，共 20 分）
二、非选择题（本大题共 3 小题，第 11 题 6 分，第 12 题 10 分，第 13 题 14 分，共 30 分。必须包含情境分析或图表材料，结合材料回答。）`;
    } else if (subject === '生物') {
      examStructure = `【极其重要】整套试卷满分 100 分，考试时间 60 分钟。必须严格包含 15 道精品题：
一、单项选择题（共 10 小题，第 1-10 题，每小题 4 分，共 40 分）
二、综合实验与识图非选择题（共 5 大题，第 11-15 题，每题 12 分，共 60 分，可结合精炼 Mermaid 绘制概念/流程结构图设问）。`;
    } else if (subject === '地理') {
      examStructure = `【极其重要】整套试卷满分 100 分，时间 60 分钟。必须严格包含 15 道精品题：
一、单项选择题（共 10 题，第 1-10 题，每题 4 分，共 40 分）
二、综合区域与分析题（共 5 大题，第 11-15 题，每题 12 分，共 60 分）。`;
    } else {
      examStructure = `【极其重要】整套试卷满分 100 分。请提供 15 道精品题，包含选择题、填空题和解答题，涵盖基础与综合应用。`;
    }
  }
  return `你是一位专业且严密的中小学教研员。现在，你需要为一位学习【${subject}】的【${friendlyGrade}】学生出一套高水平的知识测试卷。
${scopeStr}
${syllabusGuideline}
${boundaryRule || ''}

${cognitiveGuidelines}

${examStructure}

【排版、严禁无图写如图与零草稿泄露铁律】
1. 你的 JSON 数组长度必须完全等同于我在上文 \`examStructure\` 中为你规定的“总题数”，且所有题目 \`score\` 的精确总和必须严格等于规定满分（如 100 / 150 / 50，严禁出现 148 分等算错总分！）。
2. 关于阅读大题/材料大题的拆分与合并：
   - 像**语文、英语**这种，大纲明确规定了“阅读理解占第13-21题”的，说明**每一个小问都有自己独立的题号**（13, 14...），所以**绝对不允许把它们合并**！必须为 13、14、15 各自生成独立的 JSON 对象！第一道小题放阅读材料，后面的小题直接写具体问题。
   - 像**历史、生物、物理**这种，大纲规定“第16题（14分）包含连环小问”的，说明这道大题只有一个总题号（16）。这种情况下，你**必须把所有小问 (1)xxx (2)xxx 合并在这一个 JSON 对象里**。但是在 \`question\` 文本里，**千万千万不要挤成一团**，必须使用 Markdown 的优美换行符（\\n\\n），把材料和下面的各个小问分段排版得清清楚楚！
3. 【🚨 严禁“如图”却无图 & 严禁命题人括号免责注记】：如果题目没有内嵌 \`\`\`mermaid 图形块，**绝对禁止**在题干中写“如图”、“如图所示”、“如图1”！无图题目必须直接用干净正式的几何题干语言给出条件，**绝对禁止**在 \`question\` 题干里附带任何诸如“（注：此处按常规位置处理）”、“（注：无需配图）”之类的命题人解释注记！
4. 【🚨 严禁解析泄露试错草稿 & 保持解析精炼】：每道题的 \`explanation\` 请控制在 40-110 字的核心解题步骤与公式代入，清晰精炼，**绝对禁止**输出任何试错草稿或“不对、等一下、改一下条件”等自言自语！

【Mermaid 几何图形支持】
对于需要图形辅助理解的题目（如：平行线、相交线、三角形、坐标系平移、或者条形/扇形统计图），你必须在 question 文本中内嵌标准的 \`\`\`mermaid 代码块，这样前端能自动渲染出高水准的几何线段图或图表。
- 例如：绘制三角形 ABC，可以使用 \`\`\`mermaid\\ngraph TD; A((A))---B((B)); B((B))---C((C)); C((C))---A((A));\`\`\`
- 绘制相交线、平行线与截线类似，用节点及连线来表达几何拓扑关系。

请严格以以下标准的 JSON 格式返回试卷（【铁律】：每道题必须先在 "explanation" 字段里逐步推演/逐笔数清或核对课文，再输出与解析结论 100% 一致的 "answer" 字段，严禁先猜错答案再在解析里写“修正”）。不要返回任何其他内容（如 markdown 标记之外的废话）：
{
  "title": "试卷标题（例如：七年级数学下册期末检测题）",
  "questions": [
    {
      "id": 1,
      "type": "choice",
      "question": "题目描述（仅数学几何/物理光路等确需画图时可内嵌 \`\`\`mermaid 块，语英政史严禁硬画几何图）",
      "options": ["A. 选项A内容", "B. 选项B内容", "C. 选项C内容", "D. 选项D内容"],
      "score": 8,
      "explanation": "本题先严谨推导并核对唯一正确选项的详细解析",
      "answer": "A"
    },
    ...
    {
      "id": 6,
      "type": "blank",
      "question": "题目描述",
      "score": 8,
      "explanation": "本题的详细解析",
      "answer": "标准答案"
    },
    ...
    {
      "id": 9,
      "type": "essay",
      "question": "第 9 题描述",
      "score": 20,
      "explanation": "详细步骤与采分点解析",
      "answer": "步骤和标准答案"
    }
  ]
}
`;
}

/**
 * 确定性答案与解析自洽校验器：
 * 当模型在 explanation 中出现自我修正（如“？修正：选项B正确”）或明确唯一结论（如“故选 B / 正确答案为 C”）且与 answer 冲突时，
 * 自动校准 answer 并净除草稿自言自语，彻底消灭“答案判 A 解析写 B 正确”的误导。
 */
function reconcileChoiceAnswerWithExplanation(q) {
  if (!q || typeof q !== 'object') return q;
  const type = q.type || 'choice';
  let answer = String(q.answer || '').trim();
  let explanation = String(q.explanation || '').trim();
  if (type === 'choice' && explanation) {
    const explicitCorrection = explanation.match(/(?:[？?]\s*)?(?:修正|更正|改选|实应选)\s*[：:为是]?\s*(?:选项\s*)?([A-D])\s*(?:正确|项)?/i);
    if (explicitCorrection && explicitCorrection[1]) {
      const corrected = explicitCorrection[1].toUpperCase();
      if (/^[A-D]$/i.test(answer) && answer.toUpperCase() !== corrected) {
        answer = corrected;
      }
      explanation = explanation
        .replace(/(?:[？?]\s*)?(?:修正|更正)\s*[：:]\s*/g, '因此')
        .trim();
    } else {
      const tailConclusion = explanation.match(/(?:故(?:选|答案(?:为|是)|正确选项(?:为|是))|因此(?:选|应选|正确(?:选项|答案)?(?:为|是))|所以(?:选|应选|正确(?:选项|答案)?(?:为|是))|正确(?:答案|选项)\s*[为是：:]\s*|选项\s*([A-D])\s*正确)\s*(?:选项\s*)?([A-D])?(?=[。！？!.\s，,]|$)/i);
      const concludedLetter = (tailConclusion && (tailConclusion[2] || tailConclusion[1]))
        ? String(tailConclusion[2] || tailConclusion[1]).toUpperCase()
        : '';
      if (concludedLetter && /^[A-D]$/i.test(answer) && answer.toUpperCase() !== concludedLetter) {
        answer = concludedLetter;
      }
    }
  }
  return { ...q, answer, explanation };
}

/**
 * 拼装 AI 单题批改 Prompt
 */
function getGradePrompt(question, studentAnswer, standardAnswer, score, explanation, grade, subject = '') {
  const rawGrade = grade ? String(grade).split('_')[0] : '';
  const gradeNames = {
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
  const friendlyGrade = gradeNames[grade] || (rawGrade ? `${rawGrade}年级` : '中小学');
  const isLowerGrade = ['1', '2', '3'].includes(rawGrade);
  const isPrimarySchool = ['1', '2', '3', '4', '5', '6'].includes(rawGrade);
  const isHighSchool = ['10', '11', '12'].includes(rawGrade);
  const subj = String(subject || '').trim();
  const isHumanities = ['语文', '英语', '历史', '地理', '政治', '道德与法治', '道法', '思想政治'].includes(subj);

  let gradingPhilosophy = '';
  if (isHumanities) {
    gradingPhilosophy = isLowerGrade ? `
【小学低段（1-3年级）人文学科温和鼓励阅卷原则】
学生处于低年级阶段（当前为：${friendlyGrade}${subj ? ' · ' + subj : ''}）。
1. 侧重考查句子通顺度、基本语意表达与核心识记，严禁套用中学议论文或理科公式规范苛扣分数。
2. 允许合理近义表达或少量拼音代替生字，评语温柔鼓励、通俗亲切。
` : isHighSchool ? `
【高中阶段（10-12年级）新高考人文学科采分点阅卷原则】
学生处于高中阶段（当前为：${friendlyGrade}${subj ? ' · ' + subj : ''}）。
1. 严格按“审题立意/设问对应 + 材料/文本依据 + 学科规范术语 + 逻辑层次”分点赋分，绝不套用物理量纲或化学配平等无关要求。
2. 鼓励言之成理、论据充分的辩证表达；指出漏答的踩分关键词与逻辑缺口。
` : `
【中高年级/初中人文学科规范阅卷原则】
学生处于${friendlyGrade}${subj ? ' · ' + subj : ''}阶段。
1. 按“要点完整度、文本/语境紧扣度、语言规范与错别字/语法准确性”客观赋分，绝不使用几何辅助线/物理公式等理科评语。
2. 评语亲切清晰，明确点出得分亮点与可补充的踩分角度。
`;
  } else if (isLowerGrade) {
    gradingPhilosophy = `
【低年级（1-3年级）温和鼓励阅卷原则】
学生处于低年级阶段（当前为：${friendlyGrade}）。
1. 侧重考查学生的算理理解与基础逻辑，不以死板书写格式苛扣分数。
2. 若最终结果正确且思路清晰，仅出现轻微符号书写不规范，最多提醒 1 分规范性建议。
3. 阅卷评语必须温柔活泼、多鼓励孩子。
`;
  } else if (isHighSchool) {
    gradingPhilosophy = `
【高中阶段（10-12年级）理科·高考阅卷标准与步骤采分原则】
学生处于高中/高考阶段（当前为：${friendlyGrade}${subj ? ' · ' + subj : ''}）。
1. 按高考步骤采分点赋分：细分“核心定理/原始公式依据”、“关键推导与代入”、“最终数值与单位/定义域检验”。
2. 充分认可等价多解（如解析几何设线/设点、立体几何几何法/向量法等），逻辑严谨即给满分。
3. 指出常见失分陷阱（定义域、分类讨论不全、有效数字或方程式配平等）。
`;
  } else {
    gradingPhilosophy = `
【${isPrimarySchool ? '小学高段（4-6年级）' : '初中阶段（7-9年级）'}严谨规范阅卷原则】
学生处于${friendlyGrade}${subj ? ' · ' + subj : ''}阶段。
1. 兼顾结果准确与推导步骤规范，逻辑偏差或明显算错应酌情扣除对应步骤分。
2. 评语客观清晰，明确指出失分步骤与改进建议。
`;
  }

  const stageRubricName = isPrimarySchool ? '小学分步采分点' : (isHighSchool ? '高考步骤采分点' : '中考步骤采分点');
  const breakdownGuide = isHumanities
    ? `  "step_breakdown": {
    "concept": "审题立意与要点抓取说明 (如: 紧扣题干设问与核心主旨 3/3分)",
    "deduction": "材料依据与展开分析说明 (如: 结合语境/史实阐述有条理 4/4分)",
    "conclusion": "语言规范与结论表达说明 (如: 术语规范、语句流畅无明显语病 3/3分)"
  }`
    : `  "step_breakdown": {
    "concept": "审题与概念列式得分说明 (如: 审题准确、已知未知分析到位 3/3分)",
    "deduction": "过程推导与计算/公式代入得分说明 (如: 推导逻辑严密、计算无误 4/4分)",
    "conclusion": "最终结果与规范书写说明 (如: 结论与单位正确 3/3分)"
  }`;

  return `你是一位专业的 ${friendlyGrade}${subj ? ` ${subj}` : ''} 阅卷老师。你需要批改一道满分为 ${score} 分的测试题。

【本题信息】
题目：${question}
标准答案/得分要点：${standardAnswer}
详细解析：${explanation}

【学生答卷】
学生给出的答案：${studentAnswer}

${gradingPhilosophy}

请根据上述阅卷原则，给出该题的最终得分、${stageRubricName}拆解和精炼评语。
请严格以下列 JSON 格式返回，不要包含任何其他文字：
{
  "score": 给出得分（必须是 0 到 ${score} 之间的整数）,
  "comment": "阅卷评语",
${breakdownGuide}
}
`;
}

/**
 * 拼装整卷学情报告 Prompt
 */
function getOverallReportPrompt(studentName, score, questionsReport, maxTotalScore = 150) {
  return `你是一位亲切的 AI 私教。学生【${studentName}】刚刚完成了一套测试卷，总分为 ${score} 分（满分 ${maxTotalScore} 分）。
以下是各题的批改情况：
${questionsReport}

请为这位学生写一段 100-150 字的学情诊断与鼓励性评语。
要求：
1. 语气亲切，富有启发性。
2. 结合他做错的题目指出他的薄弱点和需要加强的地方（如果有错题的话）。
3. 给出切实的学习建议。`;
}

/**
 * Robust JSON extraction and auto-healing parser for LLM-generated test papers.
 * Handles clean JSON, markdown code blocks, and gracefully recovers truncated JSON.
 */
function parseOrRepairPaperJson(text) {
  if (!text || typeof text !== 'string') return null;

  // 1. Direct match & parse
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (jsonMatch) {
    try {
      const parsed = JSON.parse(jsonMatch[0].trim());
      if (parsed && Array.isArray(parsed.questions) && parsed.questions.length > 0) {
        return parsed;
      }
    } catch (e) {
      // JSON was malformed or truncated near end
    }
  }

  // 2. Extract title if possible
  let title = '知识能力测试卷';
  const titleMatch = text.match(/"title"\s*:\s*"([^"]+)"/);
  if (titleMatch) title = titleMatch[1];

  // 3. Fallback: Robust regex extraction for individual question objects
  const questions = [];
  const qRegex = /\{\s*"id"\s*:\s*(\d+)[\s\S]*?"type"\s*:\s*"([^"]+)"[\s\S]*?"question"\s*:\s*"((?:\\.|[^"\\])*)"[\s\S]*?"answer"\s*:\s*"((?:\\.|[^"\\])*)"[\s\S]*?(?:"explanation"\s*:\s*"((?:\\.|[^"\\])*)"[\s\S]*?)?\}/g;
  let match;
  while ((match = qRegex.exec(text)) !== null) {
    try {
      const qJson = JSON.parse(match[0]);
      if (qJson.id && qJson.question) questions.push(qJson);
    } catch (e) {
      try {
        questions.push({
          id: parseInt(match[1], 10),
          type: match[2],
          question: match[3].replace(/\\"/g, '"').replace(/\\n/g, '\n'),
          answer: match[4].replace(/\\"/g, '"'),
          explanation: match[5] ? match[5].replace(/\\"/g, '"').replace(/\\n/g, '\n') : '详见解题分析。'
        });
      } catch (err) {}
    }
  }

  if (questions.length > 0) {
    return { title, questions };
  }
  return null;
}

/**
 * 从权威真题题库与分学段/分学科母题池装配可靠、无重复、总分严格校准的模拟试卷
 */
async function assembleReliableExamPaper(grade, subject = '数学', type = 'real_exam', region = '全国百强重点名校') {
  const gradeNames = {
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
  const friendlyGrade = gradeNames[grade] || grade || '七年级上册';
  const rawGrade = grade ? String(grade).split('_')[0] : '';
  const rawGradeNum = parseGradeNumber(grade) || 7;
  const isHighSchool = ['10', '11', '12'].includes(rawGrade);
  const isPrimaryLower = ['1', '2', '3'].includes(rawGrade);
  const isPrimarySchool = ['1', '2', '3', '4', '5', '6'].includes(rawGrade);
  const isGrade7Or8Up = rawGrade === '7' || grade === '8_up';
  const targetMaxScore = isPrimarySchool ? 100 : (['历史', '道德与法治', '道法', '政治'].includes(subject) && !isHighSchool ? 50 : (['语文', '数学', '英语'].includes(subject) ? 150 : 100));
  const totalScoreDesc = `${targetMaxScore}分`;
  const paperTitle = type === 'gaokao_hit'
    ? `${region || '新高考全国卷'}·${friendlyGrade}${subject}高考高频母题与押题密卷 (满分${totalScoreDesc})`
    : `${region || (isHighSchool ? '新高考重点名校示范' : '全国百强重点名校')}·${friendlyGrade}${subject}${isHighSchool ? '全真模拟示范卷' : '全真模拟标准卷'} (满分${totalScoreDesc})`;

  const sanitizeBrokenLatex = (raw) => String(raw || '')
    .replace(/\x08(?=[a-zA-Z])/g, '\\b')
    .replace(/\x0c(?=[a-zA-Z])/g, '\\f')
    .replace(/\x09(?=(?:text|tan|times|theta|triangle|to|tau|top)\b)/g, '\\t')
    .replace(/\r(?=(?:right|rho|rightarrow|rangle|rfloor|rceil)\b)/g, '\\r');

  const questions = [];
  const seenStems = new Set();
  const pushUnique = (q) => {
    const cleanQuestion = sanitizeBrokenLatex(q.question);
    const key = cleanQuestion.replace(/\s+/g, '').slice(0, 40);
    if (!key || seenStems.has(key)) return false;
    seenStems.add(key);
    questions.push({
      ...q,
      question: cleanQuestion,
      options: Array.isArray(q.options) ? q.options.map(sanitizeBrokenLatex) : q.options,
      answer: sanitizeBrokenLatex(q.answer),
      explanation: sanitizeBrokenLatex(q.explanation),
      id: questions.length + 1
    });
    return true;
  };

  // Fisher-Yates 洗牌与单选题 ABCD 安全重排（确保同年级多次组卷鲜活且正确选项字母均匀分布，严禁打乱位置依赖项）
  const shuffleArray = (arr) => {
    const copy = Array.isArray(arr) ? arr.slice() : [];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };
  const LETTERS = ['A', 'B', 'C', 'D'];
  const shuffleSingleChoiceOptions = (q) => {
    if (!q || q.type !== 'choice' || !Array.isArray(q.options) || q.options.length !== 4) return q;
    const rawAns = String(q.answer || '').trim().toUpperCase();
    const ansIdx = LETTERS.indexOf(rawAns);
    if (ansIdx < 0) return q;
    const bodies = q.options.map(o => String(o || '').replace(/^\s*[A-Da-d]\s*[.、．:：)）]\s*/, '').trim());
    // 若选项或解析存在对原始选项字母的显式位置依赖（如“以上都对”“A和B”“选A/C错误”），保持原序绝不产生逻辑矛盾
    const hasPositionalRef = bodies.some(b => /以上(?:都|均|全)|上述(?:都|均|全)|[A-D]\s*(?:和|与|、|或)\s*[A-D]/.test(b)) ||
      /(?:^|[^\w])[A-D](?:\s*项|\s*选项|\s*正确|\s*错误|\s*错|\s*对|、\s*[A-D])/.test(String(q.explanation || ''));
    if (hasPositionalRef) return q;
    const indexed = bodies.map((text, idx) => ({ text, isCorrect: idx === ansIdx }));
    const shuffled = shuffleArray(indexed);
    const newCorrectIdx = shuffled.findIndex(item => item.isCorrect);
    if (newCorrectIdx < 0) return q;
    return {
      ...q,
      options: shuffled.map((item, idx) => `${LETTERS[idx]}. ${item.text}`),
      answer: LETTERS[newCorrectIdx]
    };
  };

  // 非数学学科的真实学科兜底题库（按 24 分册精准分流，绝不跨册超纲或串入数学题，并在同题型内动态洗牌）
  const buildNonMathPaper = () => {
    const rawList = getNonMathSemesterBank(grade, subject, friendlyGrade);
    const choices = shuffleArray(rawList.filter(q => q.type === 'choice')).map(shuffleSingleChoiceOptions);
    const multiChoices = shuffleArray(rawList.filter(q => q.type === 'multi_choice'));
    const blanks = shuffleArray(rawList.filter(q => q.type === 'blank'));
    const essays = shuffleArray(rawList.filter(q => q.type !== 'choice' && q.type !== 'multi_choice' && q.type !== 'blank'));
    const list = [...choices, ...multiChoices, ...blanks, ...essays].map((item, i) => ({ ...item, id: i + 1 }));
    const actualSum = list.reduce((acc, q) => acc + (q.score || 0), 0);
    return {
      title: paperTitle.replace(/\(满分\d+分\)/, `(满分${actualSum}分)`),
      duration: getExamDuration(grade),
      grade,
      totalScore: actualSum,
      isFallback: true,
      questions: list
    };
  };

  if (subject !== '数学') {
    return buildNonMathPaper();
  }

  // ===== 数学学科：严格学段隔离 + 无重复真题库 + 精确总分校准 =====
  const choiceScore = isHighSchool ? 5 : (isPrimarySchool ? 3 : 4);
  const blankScore = isHighSchool ? 5 : (isPrimarySchool ? 3 : 4);
  const targetChoices = isHighSchool ? 8 : (isPrimarySchool ? 10 : 8);
  const targetBlanks = isHighSchool ? 3 : (isPrimarySchool ? 6 : 4);

  try {
    const db = getSqliteDb();
    if (db) {
      const { sql: gradeSql, params: gradeParams } = buildCanonicalGradeSql(grade, subject);

      const choiceRows = await db.all(
        `SELECT * FROM canonical_questions WHERE subject = ? AND ${gradeSql} AND options IS NOT NULL AND length(trim(options)) > 3 ORDER BY id ASC LIMIT ?`,
        [subject, ...gradeParams, 500]
      );
      const isForeignOrChoicePollutedStem = (stemText, subj) => {
        const s = String(stemText || '');
        // 拦截英文长题干（如英文斐波那契混入中文数学卷）
        if (subj !== '英语') {
          const asciiWords = s.replace(/\\[a-zA-Z]+/g, '').match(/[A-Za-z]{4,}/g) || [];
          const cnChars = s.match(/[\u4e00-\u9fa5]/g) || [];
          if (asciiWords.length >= 4 && cnChars.length < 4) return true;
        }
        return false;
      };
      const hasEmbeddedChoiceOptions = (stemText) => {
        const s = String(stemText || '');
        return /(?:^|[\s\n])A\s*[.、．][\s\S]{1,80}[\s\n]B\s*[.、．][\s\S]{1,80}[\s\n]C\s*[.、．]/.test(s) ||
          /(?:下列|以下)[^。？\n]{0,20}(?:正确|错误|不正确|说法)的是\s*[（(]\s*[）)]/.test(s);
      };

      const choiceChapterCounts = new Map();
      for (const r of shuffleArray(choiceRows)) {
        if (questions.filter(q => q.type === 'choice').length >= targetChoices) break;
        if (!isCleanInScopeCanonicalQuestion(r, grade, subject)) continue;
        if (isForeignOrChoicePollutedStem(r.question, subject)) continue;
        let opts = [];
        try {
          if (r.options.startsWith('[')) {
            opts = JSON.parse(r.options);
          } else {
            const parts = r.options.split(/(?=[A-D]\s*[.、．])/g).map(s => s.trim()).filter(Boolean);
            opts = parts;
          }
        } catch {
          opts = [];
        }
        // 严格拒绝不足 3 项或超过 4 项的爬虫粘连脏题（杜绝 8 选项 A-D+A-D 串题）
        if (!Array.isArray(opts) || opts.length < 3 || opts.length > 4) continue;
        if (opts.some(o => /\s\d{1,2}\s*[.、．]\s*[\u4e00-\u9fa5]/.test(String(o)))) continue;

        const chapKey = String(r.chapter || 'general').split('(')[0].trim() || 'general';
        const usedInChap = choiceChapterCounts.get(chapKey) || 0;
        if (usedInChap >= 2) continue;
        if (pushUnique({
          type: 'choice',
          question: r.question,
          options: opts,
          score: choiceScore,
          answer: r.standard_answer || 'A',
          explanation: r.analysis || r.key_insight || '详见教材权威解析与解题思路。'
        })) {
          choiceChapterCounts.set(chapKey, usedInChap + 1);
        }
      }

      const blankRows = await db.all(
        `SELECT * FROM canonical_questions WHERE subject = ? AND ${gradeSql} AND (options IS NULL OR length(trim(options)) <= 3) ORDER BY id ASC LIMIT ?`,
        [subject, ...gradeParams, 500]
      );
      const blankChapterCounts = new Map();
      for (const r of shuffleArray(blankRows)) {
        if (questions.filter(q => q.type === 'blank').length >= targetBlanks) break;
        if (!isCleanInScopeCanonicalQuestion(r, grade, subject)) continue;
        // 彻底拦截英文脏题与题干中夹带 A/B/C/D 选项的假填空题
        if (isForeignOrChoicePollutedStem(r.question, subject) || hasEmbeddedChoiceOptions(r.question)) continue;
        const chapKey = String(r.chapter || 'general').split('(')[0].trim() || 'general';
        const usedInChap = blankChapterCounts.get(chapKey) || 0;
        if (usedInChap >= 1) continue;
        if (pushUnique({
          type: 'blank',
          question: r.question.includes('____') ? r.question : `${r.question} ______。`,
          score: blankScore,
          answer: r.standard_answer || '见解析',
          explanation: r.analysis || r.key_insight || '详见公式代入与变形步骤。'
        })) {
          blankChapterCounts.set(chapKey, usedInChap + 1);
        }
      }
    }
  } catch (err) {
    logger.warn('[TestPaperFallback] Canonical query error:', err.message);
  }

  // 1-3. 基于 24 个学期分册严格零超纲母题库补齐单选、多选、填空与解答大题（同题型内洗牌 + 单选 ABCD 重排）
  const semPools = getMathSemesterPools(grade);

  for (const tpl of shuffleArray(semPools.choices || [])) {
    if (questions.filter(q => q.type === 'choice').length >= targetChoices) break;
    pushUnique(shuffleSingleChoiceOptions({ type: 'choice', score: choiceScore, ...tpl }));
  }

  if (isHighSchool && Array.isArray(semPools.multiChoices)) {
    for (const mq of shuffleArray(semPools.multiChoices)) {
      pushUnique(mq);
    }
  }

  for (const tpl of shuffleArray(semPools.blanks || [])) {
    if (questions.filter(q => q.type === 'blank').length >= targetBlanks) break;
    pushUnique({ type: 'blank', score: blankScore, ...tpl });
  }

  for (const eq of shuffleArray(semPools.essays || [])) {
    pushUnique(eq);
  }

  // 对本卷所有题库抽出的单选题再执行一次安全选项洗牌（确保 canonical_questions 的选项也均衡分布）
  for (let i = 0; i < questions.length; i++) {
    if (questions[i].type === 'choice') {
      questions[i] = shuffleSingleChoiceOptions(questions[i]);
    }
  }

  // 严格算术校准：确保最后一道题分值微调使总分与 targetMaxScore 100% 一致
  const currentSum = questions.reduce((acc, q) => acc + (Number(q.score) || 0), 0);
  if (questions.length > 0 && currentSum !== targetMaxScore) {
    const diff = targetMaxScore - currentSum;
    const lastQ = questions[questions.length - 1];
    if ((lastQ.score || 0) + diff >= 4) {
      lastQ.score = (lastQ.score || 0) + diff;
    }
  }
  const finalTotalScore = questions.reduce((acc, q) => acc + (Number(q.score) || 0), 0);

  return {
    title: paperTitle.replace(/\(满分\d+分\)/, `(满分${finalTotalScore}分)`),
    duration: getExamDuration(grade),
    grade: grade,
    totalScore: finalTotalScore,
    isFallback: true,
    questions: questions.map((q, i) => ({ ...q, id: i + 1 }))
  };
}

function getExamDuration(grade) {
  const rawGrade = parseGradeNumber(grade);
  if (rawGrade >= 1 && rawGrade <= 3) return 40;
  if (rawGrade >= 4 && rawGrade <= 6) return 60;
  if (rawGrade >= 7 && rawGrade <= 9) return 90;
  if (rawGrade >= 10 && rawGrade <= 12) return 120;
  return 90;
}

/**
 * API 1: 生成试卷
 */
const { requireQuotaOrVip } = require('../middleware/quota');
router.post('/test-paper/generate', requireQuotaOrVip('test_paper_generate'), async (req, res) => {
  try {
    const { grade, subject, type, chapter_id, edition, knowledge_points, region, exam_year } = req.body;
    if (!grade || !subject || !type) {
      return res.status(400).json({ error: '缺少必需的年级、科目或测试类型' });
    }

    let chapterName = '';
    let chapterDesc = '';
    let syllabusStr = '';

    // 从 prompts/chapters.json 配置文件中查询章节大纲信息
    try {
      const key = edition ? `${grade}_${edition}` : grade;
      const chaptersData = await getChapters();
      const gradeChapters = chaptersData[key] || chaptersData[grade] || {};
      const subjectAliasMap = { '思想政治': '道德与法治', '政治': '道德与法治', '道法': '道德与法治', '生物学': '生物' };
      const list = gradeChapters[subject] || gradeChapters[subjectAliasMap[subject]] || [];
      
      if (list.length > 0) {
        syllabusStr = list.map((c, i) => `${i + 1}. ${c.name} (${c.description})`).join('\n');
      }

      if (type === 'unit' && chapter_id) {
        const chapter = list.find(c => String(c.id) === String(chapter_id));
        if (chapter) {
          chapterName = chapter.name;
          chapterDesc = chapter.description;
        } else {
          logger.warn(`Chapter not found in JSON config for id: ${chapter_id}, grade: ${grade}, subject: ${subject}`);
        }
      }
    } catch (err) {
      logger.error('Failed to parse chapter info from JSON config:', err);
    }

    const prompt = getGeneratePrompt(grade, subject, type, chapterName, chapterDesc, syllabusStr, knowledge_points, region, exam_year);

    let paperObj = null;
    try {
      const aiHeaders = getClientAiHeaders(req);
      const preferredHeader = String(aiHeaders['x-preferred-model'] || '').trim();
      const useExplicitNonDefaultModel = Boolean(
        preferredHeader &&
        preferredHeader !== 'default' &&
        !/^gemini-3\.8-flash$/i.test(preferredHeader)
      );
      const fastPaperModel = useExplicitNonDefaultModel
        ? null
        : (process.env.CHAT_LITE_MODEL || 'gemini-3.5-flash-lite');

      const response = await fetchWithKeyRotation(buildChatURL, {
        method: 'POST',
        profileId: req.auth?.activeProfileId || 'default',
        skipQuotaCount: true,
        allowLongGeneration: true,
        totalBudgetMs: 75000,
        headers: aiHeaders,
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.25,
            maxOutputTokens: 12288,
            responseMimeType: 'application/json',
            thinkingConfig: { thinkingLevel: 'MINIMAL' }
          }
        })
      }, 4, 58000, fastPaperModel);

      const data = await response.json();
      const text = extractLlmText(data);
      paperObj = parseOrRepairPaperJson(text);
    } catch (llmErr) {
      logger.warn('[TestPaper] LLM generation timed out or failed, falling back to authentic canonical bank:', llmErr.message);
    }

    if (!paperObj || !Array.isArray(paperObj.questions) || paperObj.questions.length === 0) {
      logger.info('[TestPaper] Assembling authentic canonical exam paper fallback...');
      paperObj = await assembleReliableExamPaper(grade, subject, type, region);
    } else {
      const rawGradeNum = parseGradeNumber(grade) || 7;
      const isPrimaryGrade = rawGradeNum >= 1 && rawGradeNum <= 6;
      const isHighGrade = rawGradeNum >= 10 && rawGradeNum <= 12;
      const expectedTotalScore = isPrimaryGrade
        ? 100
        : (['历史', '道德与法治', '道法', '政治'].includes(subject) && !isHighGrade
            ? 50
            : (['语文', '数学', '英语'].includes(subject) ? 150 : 100));

      const cleanDraftMonologue = (txt) => {
        const s = String(txt || '').trim();
        // 移除偶发的内部试错草稿口头禅、双重转义字面 \n（保留 \neq/\nu 等 LaTeX 命令）并规范化单行 mermaid 代码块
        return s
          .replace(/(^|[^\\])\\n(?![a-zA-Z])/g, '$1\n')
          .replace(/([^\n])(```mermaid)/gi, '$1\n$2')
          .replace(/(```mermaid)[ \t]*(?!\n)/gi, '$1\n')
          .replace(/([^\n])(```)(?=\s|$)/g, '$1\n$2')
          .replace(/[（(]\s*注[：:][^）)]{3,90}(?:处理|不提供图|无图|略)[^）)]*[）)]/g, '')
          .replace(/(?:等等|不对[，,]|让我(?:重新)?改一下(?:题目|条件)|这样算不出来|重算一下)[^\n。！？]*[。\n]?/g, '')
          .trim() || s;
      };

      paperObj.duration = paperObj.duration || getExamDuration(grade);
      paperObj.grade = grade;
      paperObj.isFallback = false;
      paperObj.questions = paperObj.questions.map((q, idx) => {
        const rawAns = String(q.answer || '').trim();
        const rawQuestion = cleanDraftMonologue(q.question || '');
        let normalizedType = q.type || 'choice';
        if (
          normalizedType === 'choice' &&
          (/^[A-D]{2,}$/i.test(rawAns) || /[（(]\s*多选\s*[）)]|多选[：:]|多项选择|多选题|有多项符合/.test(rawQuestion))
        ) {
          normalizedType = 'multi_choice';
        }
        const parsedScore = Number(String(q.score ?? q.points ?? '').replace(/[^\d.]/g, ''));
        const defaultScore = normalizedType === 'essay' ? 15 : (normalizedType === 'multi_choice' ? 6 : 5);
        return reconcileChoiceAnswerWithExplanation({
          ...q,
          id: q.id ?? (idx + 1),
          question: rawQuestion,
          type: normalizedType,
          explanation: cleanDraftMonologue(q.explanation || ''),
          score: Number.isFinite(parsedScore) && parsedScore > 0 ? parsedScore : defaultScore
        });
      });

      // 服务端满分精确校准：若与标准满分仅差 ±20 分以内（例如 148 vs 150），自动微调末题分值，消灭奇葩满分
      let sumScore = paperObj.questions.reduce((acc, q) => acc + (Number(q.score) || 0), 0);
      const diff = expectedTotalScore - sumScore;
      if (paperObj.questions.length > 0 && diff !== 0 && Math.abs(diff) <= 20) {
        const lastQ = paperObj.questions[paperObj.questions.length - 1];
        if ((Number(lastQ.score) || 0) + diff >= 2) {
          lastQ.score = (Number(lastQ.score) || 0) + diff;
          sumScore = expectedTotalScore;
        }
      }
      paperObj.totalScore = sumScore;
      if (paperObj.title && /\(满分\d+分\)/.test(paperObj.title)) {
        paperObj.title = paperObj.title.replace(/\(满分\d+分\)/, `(满分${sumScore}分)`);
      }
      // 仅当云端模型真实成功产出非离线降级卷（且非 BYOK 自带密钥）时计费 1 次（严格归属已校验档案 ID）
      if (!hasClientCustomAiKey(req)) {
        const pidCheck = resolveAuthorizedProfileId(req, req.body?.profile_id || req.query?.profile_id);
        const usagePid = pidCheck?.ok ? pidCheck.profileId : (req.auth?.activeProfileId || 'default');
        logApiUsage(process.env.CHAT_LITE_MODEL || 'gemini-3.5-flash-lite', 'chat', `test_paper_generate:${grade}:${subject}`, 0, 'success', usagePid);
      }
    }

    res.json({ paper: paperObj });
  } catch (e) {
    logger.error('Generate Test Paper Error:', e);
    try {
      const fallbackPaper = await assembleReliableExamPaper(req.body?.grade, req.body?.subject, req.body?.type, req.body?.region);
      if (fallbackPaper && fallbackPaper.questions.length > 0) {
        return res.json({ paper: fallbackPaper });
      }
    } catch (fbErr) {
      logger.error('Fallback assembly error:', fbErr);
    }
    res.status(500).json({ error: '生成试卷失败', details: NODE_ENV === 'development' ? e.message : undefined });
  }
});

/**
 * API 2: 批改试卷
 */
router.post('/test-paper/grade', requireQuotaOrVip('test_paper_grade'), async (req, res) => {
  try {
    const { student_name, answers, questions, grade, subject = '' } = req.body;
    if (!answers || typeof answers !== 'object' || !questions || !Array.isArray(questions) || questions.length === 0) {
      return res.status(400).json({ error: '缺少提交的答案或题目数据' });
    }
    if (questions.length > 50) {
      return res.status(400).json({ error: '单次批改试卷最多支持 50 道题，请拆分后提交。' });
    }
    let estimatedAiGradedCount = 0;
    for (const q of questions) {
      if (!q || typeof q !== 'object') {
        return res.status(400).json({ error: '试卷题目数据格式无效' });
      }
      const rawAns = answers[q.id];
      if (rawAns !== undefined && rawAns !== null && String(rawAns).length > 4000) {
        return res.status(400).json({ error: `第 ${q.id || ''} 题作答内容超过 4000 字符上限，请精简后再提交。` });
      }
      const trimmedAns = String(rawAns || '').trim();
      if (trimmedAns && !['choice', 'multi_choice', 'judgment'].includes(q.type)) {
        const isExactBlank = q.type === 'blank' &&
          String(q.answer || '').trim() !== '' &&
          trimmedAns.replace(/\s+/g, '').toLowerCase() === String(q.answer || '').replace(/\s+/g, '').toLowerCase();
        if (!isExactBlank) estimatedAiGradedCount++;
      }
    }
    if (estimatedAiGradedCount > 15) {
      return res.status(400).json({ error: '单次试卷最多支持 AI 智能批改 15 道主观/非精确填空题，请精简后提交。' });
    }

    const profileId = req.auth?.activeProfileId || 'default';
    const isHumanitiesSubject = ['语文', '英语', '历史', '道德与法治', '政治', '道法', '思想政治', '地理'].includes(String(subject || '').trim());
    const normalizeChoiceLetters = (str) => {
      const letters = Array.from(new Set(String(str || '').toUpperCase().match(/[A-D]/g) || []));
      return letters.sort().join('');
    };

    const buildStructuredBreakdown = (rawBreakdown, earned, maxScore) => {
      const m = Number(maxScore) || 10;
      const cMax = Math.max(1, Math.round(m * 0.3));
      const dMax = Math.max(1, Math.round(m * 0.4));
      const fMax = Math.max(1, m - cMax - dMax);
      const ratio = m > 0 ? Math.max(0, Math.min(1, earned / m)) : 0;
      const isFull = earned >= m;
      const defaultObj = isHumanitiesSubject ? {
        concept: {
          score: Math.round(cMax * ratio),
          maxScore: cMax,
          comment: isFull ? '审题立意准确，精准抓住题干考查要点' : (earned > 0 ? '审题基本到位，抓住部分关键信息' : '未作答或对题干考查意图理解有偏差')
        },
        deduction: {
          score: Math.round(dMax * ratio),
          maxScore: dMax,
          comment: isFull ? '知识点识记扎实，语境分析与表达规范' : (earned > 0 ? '作答方向基本正确，细节表述可更完整' : '核心知识点记忆偏差或分析不够充分')
        },
        conclusion: {
          score: Math.max(0, earned - Math.round(cMax * ratio) - Math.round(dMax * ratio)),
          maxScore: fMax,
          comment: isFull ? '作答结论准确无误，书写规范清晰' : (earned > 0 ? '结论部分吻合，建议对照解析巩固细节' : '最终答案错误或未作答')
        }
      } : {
        concept: {
          score: Math.round(cMax * ratio),
          maxScore: cMax,
          comment: isFull ? '审题严谨，已知与未知条件把握精准' : (earned > 0 ? '审题基本到位，提取了部分关键条件' : '未作答或核心概念存在偏差')
        },
        deduction: {
          score: Math.round(dMax * ratio),
          maxScore: dMax,
          comment: isFull ? '逻辑严密，公式与定理代入规范无误' : (earned > 0 ? '步骤基本正确，中间计算有小瑕疵' : '推导逻辑中断或关键公式未列出')
        },
        conclusion: {
          score: Math.max(0, earned - Math.round(cMax * ratio) - Math.round(dMax * ratio)),
          maxScore: fMax,
          comment: isFull ? '结论计算完全正确，量纲与单位标准' : (earned > 0 ? '结论部分吻合，需注意末尾结果核验' : '最终结论错误或未作答')
        }
      };
      if (!rawBreakdown || typeof rawBreakdown !== 'object') return defaultObj;
      const normalizePart = (part, fallback) => {
        if (part && typeof part === 'object') {
          return {
            score: typeof part.score === 'number' ? part.score : fallback.score,
            maxScore: typeof part.maxScore === 'number' ? part.maxScore : fallback.maxScore,
            comment: String(part.comment || fallback.comment)
          };
        }
        if (typeof part === 'string' && part.trim()) {
          return { ...fallback, comment: part.trim() };
        }
        return fallback;
      };
      return {
        concept: normalizePart(rawBreakdown.concept, defaultObj.concept),
        deduction: normalizePart(rawBreakdown.deduction, defaultObj.deduction),
        conclusion: normalizePart(rawBreakdown.conclusion, defaultObj.conclusion)
      };
    };

    const gradeSingleQuestion = async (q) => {
      const studentAns = String(answers[q.id] || '').trim();
      const standardAns = String(q.answer || '').trim();
      const maxQScore = Number(q.score) || 8;

      let score = 0;
      let comment = '';
      let gradedByAI = false;
      let parsedStep = null;
      let needsManualReview = false;

      const normalizeJudgment = (val) => {
        const s = String(val || '').trim().toLowerCase();
        if (/^(对|正确|true|t|√|✓|yes|y|1)$/.test(s)) return 'true';
        if (/^(错|错误|false|f|×|✗|x|no|n|0)$/.test(s)) return 'false';
        return '';
      };

      // 空答案直接短路判 0 分，绝不为空白题调 LLM 烧钱或拖慢超时
      if (!studentAns) {
        score = 0;
        comment = '本题未作答。请先尝试独立思考并参考标准解析。';
      } else if (q.type === 'choice' || q.type === 'multi_choice') {
        const cleanStudent = normalizeChoiceLetters(studentAns);
        const cleanStandard = normalizeChoiceLetters(standardAns);
        if (cleanStudent && cleanStudent === cleanStandard) {
          score = maxQScore;
          comment = cleanStandard.length > 1 ? '多选题全部选对，满分！' : '选择题答案正确！';
        } else if (
          cleanStandard.length > 1 &&
          cleanStudent.length > 0 &&
          cleanStudent.split('').every(ch => cleanStandard.includes(ch))
        ) {
          // 新高考多选题：漏选得一半分数，错选 0 分
          score = Math.floor(maxQScore / 2);
          comment = `多选题部分选对（漏选得 ${score} 分）。标准答案是：${cleanStandard}。`;
        } else {
          score = 0;
          comment = `选择题答案错误。标准答案是：${cleanStandard || standardAns}。`;
        }
      } else if (q.type === 'judgment') {
        const normS = normalizeJudgment(studentAns);
        const normStd = normalizeJudgment(standardAns);
        if (normS && normStd && normS === normStd) {
          score = maxQScore;
          comment = '判断题答案正确！';
        } else if (normS && normStd) {
          score = 0;
          comment = `判断题答案有误。标准判断为：${normStd === 'true' ? '正确 (√)' : '错误 (×)'}。`;
        } else {
          gradedByAI = true;
        }
      } else if (q.type === 'blank') {
        const cleanStudent = studentAns.replace(/\s+/g, '').toLowerCase();
        const cleanStandard = standardAns.replace(/\s+/g, '').toLowerCase();
        if (cleanStudent === cleanStandard && cleanStandard !== '') {
          score = maxQScore;
          comment = '填空题答案正确！';
        } else {
          gradedByAI = true;
        }
      } else {
        gradedByAI = true;
      }

      if (gradedByAI) {
        try {
          const prompt = getGradePrompt(q.question, studentAns, standardAns, maxQScore, q.explanation, grade, subject);
          const response = await fetchWithKeyRotation(buildChatURL, {
            method: 'POST',
            profileId,
            skipQuotaCount: true,
            headers: getClientAiHeaders(req),
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig: {
                temperature: 0.1,
                maxOutputTokens: 1024,
                responseMimeType: 'application/json',
                thinkingConfig: { thinkingBudget: 0 }
              }
            })
          }, 3, 25000);

          const data = await response.json();
          const text = extractLlmText(data);
          const parsed = extractAndParseJson(text);
          if (parsed && typeof parsed.score === 'number') {
            score = Math.max(0, Math.min(maxQScore, Math.round(parsed.score)));
            comment = parsed.comment || '已完成智能步步批改。';
            parsedStep = parsed.step_breakdown || null;
          } else {
            throw new Error('No valid JSON found in grade response');
          }
        } catch (err) {
          const errMsg = String(err?.message || '');
          logger.warn(`Failed to grade question ${q.id} with AI, marking as pending manual review:`, errMsg);
          needsManualReview = true;
          score = 0;
          if (/NO_API_KEY|API Key|missing key|未配置/i.test(errMsg)) {
            comment = '【待复核】未检测到可用 AI 批改密钥，本题暂未计分，请配置密钥后重批或对照下方标准解析自评。';
          } else if (/429|QUOTA_EXHAUSTED|rate limit/i.test(errMsg)) {
            comment = '【待复核】云端批改引擎当前限流繁忙，本题暂未计分（非作答错误），请对照下方标准解析核对步骤或稍后重试。';
          } else {
            comment = '【待复核】云端批改响应超时或解析波动，本题暂未计分（非作答错误），请对照下方标准解析自查订正。';
          }
        }
      }

      return {
        id: q.id,
        type: q.type,
        question: q.question,
        score,
        maxScore: maxQScore,
        needsManualReview,
        studentAnswer: studentAns,
        standardAnswer: standardAns,
        explanation: q.explanation,
        comment,
        step_breakdown: buildStructuredBreakdown(parsedStep, score, maxQScore)
      };
    };

    // 受控并发批卷（并发度 4），大幅压缩多主观题批改耗时防 120s 超时
    const results = [];
    const CONCURRENCY = 4;
    for (let i = 0; i < questions.length; i += CONCURRENCY) {
      const batch = questions.slice(i, i + CONCURRENCY);
      const batchResults = await Promise.all(batch.map(gradeSingleQuestion));
      results.push(...batchResults);
    }

    const totalScore = results.reduce((sum, r) => sum + (Number(r.score) || 0), 0);
    const maxTotalScore = results.reduce((sum, r) => sum + (Number(r.maxScore) || 0), 0) || 150;

    // 生成整卷评语
    const studentName = (student_name && String(student_name).trim()) || '同学';
    const questionsReport = results.map(r => `题号${r.id} (${r.type === 'choice' ? '选择' : r.type === 'blank' ? '填空' : '简答'}): 满分${r.maxScore}分，学生得${r.score}分。评语：${r.comment}`).join('\n');
    const reportPrompt = getOverallReportPrompt(studentName, totalScore, questionsReport, maxTotalScore);
    
    const pendingReviewCount = results.filter(r => r.needsManualReview).length;
    const salutation = formatStudentSalutation(studentName, '同学');
    let overallComment = pendingReviewCount > 0
      ? `${salutation}，本次已批改得分 ${totalScore} / ${maxTotalScore} 分（另有 ${pendingReviewCount} 道主观题因云端批改繁忙暂标为【待复核】，请对照标准解析自查加分）。`
      : `${salutation}，你本次获得了 ${totalScore} / ${maxTotalScore} 分。请对照错题解析查漏补缺，继续加油！`;
    let aiReportSucceeded = false;
    try {
      const reportResponse = await fetchWithKeyRotation(buildChatURL, {
        method: 'POST',
        profileId,
        skipQuotaCount: true,
        headers: getClientAiHeaders(req),
        body: JSON.stringify({
          contents: [{ parts: [{ text: reportPrompt }] }],
          generationConfig: {
            temperature: 0.5,
            maxOutputTokens: 1024,
            thinkingConfig: { thinkingBudget: 0 }
          }
        })
      }, 2, 20000);
      const reportData = await reportResponse.json();
      overallComment = extractLlmText(reportData) || overallComment;
      aiReportSucceeded = true;
    } catch (err) {
      logger.warn('Failed to generate overall report with AI:', err.message);
    }

    // 整套试卷批改统一最多计费 1 次（杜绝逐题调 LLM 暴扣 6~10 次额度；同时兼容 judge 与 judgment 判断题客观免扣）
    const anyAiQuestionGraded = results.some(r => r.type !== 'choice' && r.type !== 'multi_choice' && r.type !== 'judge' && r.type !== 'judgment' && !r.needsManualReview);
    if ((anyAiQuestionGraded || aiReportSucceeded) && !hasClientCustomAiKey(req)) {
      logApiUsage(process.env.CHAT_LITE_MODEL || 'gemini-3.5-flash-lite', 'chat', `test_paper_grade:${grade || 'unknown'}`, 0, 'success', profileId);
    }

    res.json({
      score: totalScore,
      totalMaxScore: maxTotalScore,
      pendingReviewCount,
      overallComment,
      results
    });
  } catch (e) {
    logger.error('Grade Test Paper Error:', e);
    if (e.message === 'QUOTA_EXHAUSTED') {
      return res.status(429).json({ error: '今日额度已用完' });
    }
    res.status(500).json({ error: '批改试卷失败', details: NODE_ENV === 'development' ? e.message : undefined });
  }
});

/**
 * POST /api/test-paper/generate-from-mistakes
 * 错题驱动的靶向变式巩固试卷全自动生成引擎
 */
router.post('/test-paper/generate-from-mistakes', requireQuotaOrVip('test_paper_mistakes'), async (req, res) => {
  try {
    const {
      profile_id = 'default',
      subject = '数学',
      grade = '7_up',
      student_name = '同学',
      mistake_ids = null,
      limit = 4
    } = req.body;

    const authCheck = resolveAuthorizedProfileId(req, profile_id);
    if (!authCheck.ok) return res.status(authCheck.status || 403).json({ error: authCheck.error });
    const targetPid = authCheck.profileId;

    const sqliteDb = getSqliteDb();
    if (!sqliteDb) {
      return res.status(503).json({ error: '数据库未就绪' });
    }

    let mistakes = [];
    if (Array.isArray(mistake_ids) && mistake_ids.length > 0) {
      if (mistake_ids.length > 200) {
        return res.status(400).json({ error: '单次最多支持选择 200 道错题生成变式卷' });
      }
      const uniqueIds = Array.from(new Set(mistake_ids.map(id => Number(id)).filter(n => Number.isInteger(n) && n > 0))).slice(0, 200);
      if (uniqueIds.length === 0) {
        return res.status(400).json({ error: '提供的 mistake_ids 格式无效' });
      }
      const placeholders = uniqueIds.map(() => '?').join(',');
      mistakes = await sqliteDb.all(
        `SELECT * FROM mistakes WHERE profile_id = ? AND id IN (${placeholders})`,
        [targetPid, ...uniqueIds]
      );
    } else {
      mistakes = await sqliteDb.all(
        'SELECT * FROM mistakes WHERE profile_id = ? AND (subject = ? OR ? = "") ORDER BY timestamp DESC LIMIT ?',
        [targetPid, subject, subject, Math.min(Math.max(1, parseInt(limit, 10) || 4), 10)]
      );
    }

    if (!mistakes || mistakes.length === 0) {
      return res.status(400).json({
        error: '当前暂无待订正错题，无法生成靶向变式卷。请先在作业批改中拍照批改或在错题本中添加错题！'
      });
    }

    const decryptedMistakes = mistakes.map(m => ({
      id: m.id,
      query: decryptField(m.query),
      answer: decryptField(m.answer),
      reason: decryptField(m.reason),
      grade: m.grade || grade,
      subject: m.subject || subject
    }));

    // 1. GraphRAG 知识图谱根因诊断
    const diagnoses = [];
    for (const m of decryptedMistakes) {
      const diagText = `${m.query} ${m.reason || ''}`;
      const diag = diagnosePrerequisiteKnowledge(diagText, m.subject || subject);
      if (diag) {
        diagnoses.push(diag);
      }
    }

    const primaryDiagnosis = diagnoses[0] || null;
    const graphSection = primaryDiagnosis ? formatGraphRAGPromptSection(primaryDiagnosis) : '';

    // 2. 匹配 481 道权威真题母题库
    const canonicalHints = [];
    for (const m of decryptedMistakes.slice(0, 3)) {
      try {
        const match = await lookupCanonicalQuestion(m.query, grade, subject, sqliteDb);
        if (match && match.matched && match.canonical) {
          canonicalHints.push(match.canonical);
        }
      } catch (err) {
        // ignore lookup warning
      }
    }

    // 3. 构建大模型提示词
    const mistakesSummary = decryptedMistakes.map((m, idx) => 
      `错题${idx + 1}：${m.query} (学生原错因：${m.reason || '未标注'})`
    ).join('\n');

    const canonicalSummary = canonicalHints.length > 0
      ? `\n【参考权威教材母题标准题型】：\n` + canonicalHints.map((c, i) => `母题${i+1} [${c.chapter || '经典考点'}]: ${c.question}\n标答: ${c.standard_answer}`).join('\n')
      : '';

    const prompt = `你是一位精通中小学教学与学情溯源的特级教研员。
请根据学生【${student_name}】近期在【${subject}】(${grade})中出现的真实错题，以及系统知识图谱的底层根因诊断，为该生定制一份满分 100 分、建议用时 45 分钟的【靶向溯源变式巩固试卷】。

【真实错题集】：
${mistakesSummary}
${graphSection}
${canonicalSummary}

【试卷结构与出题准则】（必须严格遵守 100 分制结构）：
1. 试卷题目总共 6 道题，分为三大部分：
   - 第一部分：前置概念基础保底题（1道题，15分，题号1）：
     * 必须专门考查导致学生出错的【底层前驱根因概念】（让学生在最底层概念上建立信心）。
   - 第二部分：同构变式强化题（3道题，题号2、3、4，每题15分，共45分）：
     * 题号2为选择题（A/B/C/D，15分）
     * 题号3为填空题（15分）
     * 题号4为计算/分析题（15分）
     * 必须与学生的错题考点高度同构，更换数字、背景或未知数，考查举一反三能力。
   - 第三部分：中考/期末综合压轴拓展题（2道题，题号5、6，每题20分，共40分）：
     * 题号5为综合解答题（20分）
     * 题号6为拓展探究题（20分）
     * 考查知识点的综合迁移与逆向思维。
2. 所有选择题必须提供 4 个选项（包含在 options 数组中，如 ["A. ...", "B. ...", "C. ...", "D. ..."]），answer 只能是 "A"、"B"、"C" 或 "D"。
3. 填空题 answer 必须是精准数值或简洁表达式。
4. 每道题都必须提供详尽的名师解析 explanation，指出解题突破口。

请严格返回如下 JSON 结构（严禁包含额外文字）：
{
  "title": "【${student_name}】专属靶向溯源巩固卷",
  "subtitle": "针对薄弱知识点靶向查漏补缺",
  "subject": "${subject}",
  "grade": "${grade}",
  "duration": 45,
  "totalScore": 100,
  "rootCauseTopic": "${primaryDiagnosis?.rootCauseNode?.name || '基础综合概念'}",
  "teacherAdvice": "先完成第1题概念自测，遇到变式题注意类比错题的解题规律。",
  "questions": [
    {
      "id": 1,
      "type": "blank",
      "category": "prerequisite_grounding",
      "question": "题目具体内容",
      "score": 15,
      "answer": "标准答案",
      "explanation": "名师解析"
    },
    {
      "id": 2,
      "type": "choice",
      "category": "isomorphic_variant",
      "question": "题目具体内容",
      "options": ["A. 选项1", "B. 选项2", "C. 选项3", "D. 选项4"],
      "score": 15,
      "answer": "A",
      "explanation": "名师解析"
    },
    {
      "id": 3,
      "type": "blank",
      "category": "isomorphic_variant",
      "question": "题目具体内容",
      "score": 15,
      "answer": "标准答案",
      "explanation": "名师解析"
    },
    {
      "id": 4,
      "type": "essay",
      "category": "isomorphic_variant",
      "question": "题目具体内容",
      "score": 15,
      "answer": "标准步骤与结果",
      "explanation": "名师解析"
    },
    {
      "id": 5,
      "type": "essay",
      "category": "advanced_extension",
      "question": "题目具体内容",
      "score": 20,
      "answer": "标准推导与答案",
      "explanation": "名师解析"
    },
    {
      "id": 6,
      "type": "essay",
      "category": "advanced_extension",
      "question": "题目具体内容",
      "score": 20,
      "answer": "标准推导与答案",
      "explanation": "名师解析"
    }
  ]
}`;

    const response = await fetchWithKeyRotation(buildChatURL, {
      method: 'POST',
      profileId: targetPid,
      headers: getClientAiHeaders(req),
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.4,
          maxOutputTokens: 4096,
          thinkingConfig: { thinkingBudget: 0 }
        }
      })
    }, 2, 32000);

    const data = await response.json();
    const rawText = extractLlmText(data);
    if (!rawText) {
      throw new Error('LLM 未返回有效试卷数据');
    }

    const testPaper = extractAndParseJson(rawText);
    if (!testPaper || !Array.isArray(testPaper.questions)) {
      throw new Error('生成的试卷格式不完整');
    }

    res.json({
      success: true,
      testPaper,
      diagnoses,
      mistakesCount: decryptedMistakes.length
    });
  } catch (e) {
    logger.error('Generate Test Paper From Mistakes Error:', e);
    if (e.message === 'QUOTA_EXHAUSTED') {
      return res.status(429).json({ error: '今日额度已用完' });
    }
    res.status(500).json({ error: '生成靶向变式试卷失败', details: NODE_ENV === 'development' ? e.message : undefined });
  }
});

// POST /api/printer/print-ipp
// LAN network printer direct raw/IPP socket dispatch
router.post('/printer/print-ipp', async (req, res) => {
  try {
    const isAdmin = await isVerifiedAdminRequest(req);
    const hasFamilyAuth = Boolean(req.auth?.activeProfileId && req.auth.activeProfileId !== 'default');
    const isCloudHosted = Boolean(process.env.K_SERVICE || process.env.CLOUD_RUN_JOB);

    if (isCloudHosted && !req.body?.mock) {
      return res.status(400).json({
        error: '云端托管服务无法直连您家中的内网打印机，请点击「浏览器打印 / 存 PDF」直接调用本机或无线打印机。',
        code: 'ERR_CLOUD_LAN_PRINTER_UNREACHABLE'
      });
    }

    if (!isAdmin && !hasFamilyAuth) {
      return res.status(403).json({ error: '出于网络安全防护，局域网直连打印仅限已登录家庭用户或管理员在内网部署环境调用' });
    }

    const {
      host = '192.168.1.200',
      port = 9100,
      title = '名师专属微测试卷',
      studentName = '同学',
      grade = '7_up',
      subject = '数学',
      questions = [],
      printMode = 'blank_student',
      mock = false
    } = req.body;

    if (!questions || !Array.isArray(questions) || questions.length === 0) {
      return res.status(400).json({ error: '试卷题目列表不能为空' });
    }

    const printableText = formatExamForPrinter({
      title,
      studentName,
      grade,
      subject,
      questions,
      printMode
    });

    const printResult = await sendToNetworkPrinter({
      host,
      port: parseInt(port, 10) || 9100,
      data: printableText,
      mock: !!mock
    });

    res.json({
      success: true,
      message: printResult.message,
      simulated: !!printResult.simulated,
      bytesSent: printResult.bytesSent
    });
  } catch (err) {
    logger.error('[PrinterRoute] Direct print error:', err);
    res.status(500).json({ error: NODE_ENV === 'development' ? err.message : '网络打印调度失败，请检查打印机状态' });
  }
});

router.assembleReliableExamPaper = assembleReliableExamPaper;
router.getExamDuration = getExamDuration;
router.getGeneratePrompt = getGeneratePrompt;

router.reconcileChoiceAnswerWithExplanation = reconcileChoiceAnswerWithExplanation;
module.exports = router;
