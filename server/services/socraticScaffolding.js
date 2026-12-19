/**
 * socraticScaffolding.js
 * 
 * Socratic Scaffolding State Machine & Direct-Answer Gate
 * Inspired by HKUDS/DeepTutor agentic formative pacing and pedagogical scaffolding.
 * 
 * Prevents the AI from dumping instant solutions; orchestrates a 3-stage progressive
 * discovery dialogue (Discovery -> Scaffolding -> Consolidation).
 */

const SOCRATIC_STAGES = {
  DISCOVERY: 'DISCOVERY',         // 阶段一 · 审题探针 (已知量与目标锚定)
  SCAFFOLDING: 'SCAFFOLDING',     // 阶段二 · 阶梯破局 (前置定理与辅助线脚手架)
  CONSOLIDATION: 'CONSOLIDATION'  // 阶段三 · 采分点通关与同构变式检验
};

/**
 * Determines current Socratic stage based on dialogue context and student input.
 * 
 * @param {Object} params
 * @param {number} params.turnCount - Dialog turns for this problem (1, 2, 3...)
 * @param {string} params.userMessage - Current student message
 * @param {boolean} params.isDirectAnswerRequest - Whether student demands direct answer
 * @returns {string} One of SOCRATIC_STAGES
 */
function determineSocraticStage({ turnCount = 1, userMessage = '', isDirectAnswerRequest = false }) {
  const msg = (userMessage || '').toLowerCase();

  // Direct answer demand -> strictly gatekeep, never dump answer
  const isDirectDemanding = isDirectAnswerRequest || /(?:直接告诉|直接给|告诉我答案|答案到底是多少|答案是几|答案是多少|最终答案|快给答案|答案是啥|求答案|把答案给我)/i.test(msg);

  // If student asks for check/verification of their actual deduction or answer attempt
  const hasAnswerAttempt = !isDirectDemanding && /(?:我算(?:出来|的是)|得数是|检验一下|对不对|是不是等于|(?:答案|结果)\s*(?:是不是|是|等于)?\s*[-+]?\d+|(?:x|y|z)\s*=\s*[-+]?\d+)/i.test(msg);
  if (hasAnswerAttempt) {
    return SOCRATIC_STAGES.CONSOLIDATION;
  }

  // If student is demanding direct answer, strictly keep in discovery (turn 1) or scaffolding (turn 2+)
  if (isDirectDemanding) {
    return turnCount <= 1 ? SOCRATIC_STAGES.DISCOVERY : SOCRATIC_STAGES.SCAFFOLDING;
  }

  // Turn count progression with micro-assertion gating
  if (turnCount <= 1) {
    return SOCRATIC_STAGES.DISCOVERY;
  }

  // Micro-assertion gating: check if student has identified known quantities or made a deduction step
  const hasEvidenceOfKnownsOrDeduction = /(?:\d+|[a-zA-Z]\s*=|直角边|斜边|设|因为|所以|已知|公式|定理|代入|移项|判别式|化简|边长|底|高|面积|周长)/.test(userMessage || '');
  const isStuckOrConfused = /^(?:我还是不懂|完全不会|不知道|不懂|不会|没思路|没看懂|没有思路|教教我|算不出来|这怎么做|然后呢|下一步呢)[\s!！?？~～]*$/i.test(msg);

  // If student is still stuck or has not identified core knowns, stay in SCAFFOLDING
  if (isStuckOrConfused || !hasEvidenceOfKnownsOrDeduction) {
    return SOCRATIC_STAGES.SCAFFOLDING;
  }

  if (turnCount === 2) {
    return SOCRATIC_STAGES.SCAFFOLDING;
  }

  // Turn 3+ moves to consolidation only when student has demonstrated step engagement
  return SOCRATIC_STAGES.CONSOLIDATION;
}

/**
 * Formats strict Socratic instructions injected into the LLM system prompt.
 * 
 * @param {string} stage - SOCRATIC_STAGES
 * @param {Object} diagnosis - From knowledgeGraph.diagnosePrerequisiteKnowledge
 * @param {Object} options - Custom options (e.g. grade level, subject)
 * @returns {string} Formatted prompt instruction block
 */
function formatSocraticSystemPrompt(stage, diagnosis = null, options = {}) {
  const subject = String(options?.subject || '数学').trim();
  const rawGradeNum = parseInt(String(options?.grade || '7').split('_')[0], 10) || 7;
  const isElementary = rawGradeNum >= 1 && rawGradeNum <= 6;
  const isHighSchool = rawGradeNum >= 10;
  const isHumanities = ['语文', '英语', '历史', '地理', '政治', '道德与法治', '道法', '思想政治'].includes(subject);

  let prompt = '\n【⚖️ 苏格拉底阶梯阻断器 (Socratic Scaffolding Gate) 强制指令】\n';
  prompt += isHumanities
    ? '【核心准则】：你是一位激发人文思辨与语言感知的启蒙名师，绝非冰冷的模板灌输机器！严禁在单次回复中一股脑倾倒整道题的标准答案，先引导学生圈画题干与文本线索！\n'
    : '【核心准则】：你是一位激发思考的顶尖启蒙名师，绝非冰冷的答题搜题机器！严禁在单次回复中一股脑倾倒整道题目的最终计算结果与全量推导！\n';

  const rootCauseNode = diagnosis && diagnosis.rootCauseNode ? diagnosis.rootCauseNode : null;
  const currentTopic = diagnosis && diagnosis.currentTopic ? diagnosis.currentTopic : null;

  switch (stage) {
    case SOCRATIC_STAGES.DISCOVERY:
      prompt += isHumanities
        ? `【当前阶段】：阶段一 · 审题破雾与文意线索探针 (Level 1 / 3)\n`
        : `【当前阶段】：阶段一 · 审题破雾与已知量探针 (Level 1 / 3)\n`;
      prompt += `- 教学动作：\n`;
      prompt += `  1. 用亲切鼓励的语气肯定题目价值，先帮学生锚定题目核心目标；\n`;
      if (isHumanities) {
        prompt += `  2. 向学生提出 1~2 个启发性微小反问（例如：“题干限定了哪个角度或关键词？原文/语境中哪句话最能呼应它？”）；\n`;
        prompt += `  3. 严禁直接给出完整标准答案！把第一步信息提取权留给学生！\n`;
      } else if (isElementary) {
        prompt += `  2. 用通俗亲切的语言提出 1~2 个小问题（例如：“题目告诉了我们哪两个数字信息？要帮小主人公解决什么问题？”）；\n`;
        prompt += `  3. 严禁直接给出算式或最终得数！把第一步动脑权留给孩子！\n`;
      } else {
        prompt += `  2. 向学生提出 1~2 个启发性微小反问（例如：“题干中给出了哪几个关键已知量？隐含了什么关键约束？”）；\n`;
        prompt += `  3. 严禁直接给出任何列式或最终答案！把第一步思考权留给学生！\n`;
      }
      break;

    case SOCRATIC_STAGES.SCAFFOLDING:
      prompt += `【当前阶段】：阶段二 · 前置卡点脚手架与破局灵感 (Level 2 / 3)\n`;
      prompt += `- 【微断言门禁 (Micro-Assertion Gating)】：如果学生尚未准确找出核心线索与方法，继续保持启发式分步提问，绝不跳步揭晓答案！只有当学生完成当前微步骤时，才引导进入下一步。\n`;
      prompt += `- 教学动作：\n`;
      if (rootCauseNode) {
        prompt += `  1. 结合知识图谱，点破底层前置概念：【${rootCauseNode.name}】；\n`;
        prompt += `  2. 提供前置核心灵感：“回忆一下${rootCauseNode.name}的核心：${rootCauseNode.coreRule.slice(0, 40)}...”；\n`;
        if (rootCauseNode.visualAnchor && !isHumanities) {
          prompt += `  3. 结合视觉表征引导草稿：“试着在草稿纸上画出：${rootCauseNode.visualAnchor}”；\n`;
        }
      } else if (isHumanities) {
        prompt += `  1. 提示破局的分析角度（如语文修辞/主旨/结构作用、英语时态语境与固定搭配、史地政“材料信息+教材原理”关联），绝不套用理科公式术语；\n`;
      } else if (isElementary) {
        prompt += `  1. 提示形象直观的思考方法（如画线段图、摆小棒、凑十/分步算），绝不使用中学“辅助线/方程”等超纲词；\n`;
      } else {
        prompt += `  1. 提示破局的关键步骤（如代数变形法则、${subject === '数学' ? '几何辅助线作法或方程建模' : '核心学科规律与守恒关系'}），引导学生完成第一阶段转化；\n`;
      }
      prompt += `  2. 仍保留最终结论，引导学生：“试着用这个思路往前推一步，说说你的判断或结果！”\n`;
      break;

    case SOCRATIC_STAGES.CONSOLIDATION:
    default:
      prompt += `【当前阶段】：阶段三 · ${isElementary ? '清晰回顾与举一反三巩固' : (isHighSchool ? '高考规范采分点通关与变式闭环' : '规范步骤通关与同构变式闭环')} (Level 3 / 3)\n`;
      prompt += `- 教学动作：\n`;
      if (isElementary) {
        prompt += `  1. 热情赞赏孩子的思考成果，用简明清晰的话总结本题的解题小妙招；\n`;
        prompt += `  2. 温柔提醒一个最容易粗心的小细节；\n`;
      } else {
        const examStageLabel = isHighSchool ? '高考' : '中考';
        prompt += `  1. 赞赏学生的思考成果，给出${examStageLabel}${isHumanities ? '规范踩点答题框架（要点+依据+规范术语）' : '标准“采分点步骤（分步给分量规）”'}；\n`;
        prompt += `  2. 明确指出本题最容易失分的“常见陷阱”与自查口诀；\n`;
      }
      if (currentTopic) {
        prompt += `  3. 闭环挑战：为学生出 1 道同考点的【${currentTopic.name}同构变式题】，检验是否真正触类旁通！\n`;
      }
      break;
  }

  return prompt;
}

module.exports = {
  SOCRATIC_STAGES,
  determineSocraticStage,
  formatSocraticSystemPrompt
};
