/**
 * Homework Grading Multi-Tier Arbitration & Defense Validator
 * 多层确定性仲裁与批改防幻觉守门员
 */

const logger = require('./logger');
const { extractAndVerifyDeterministicMath } = require('./mathSolver');
const { lookupCanonicalQuestion } = require('./canonicalQuestions');

/**
 * 提取单选选项字母 (A-F)
 */
function extractOptionLetter(str) {
  if (typeof str !== 'string') return null;
  const trimmed = str.trim();
  // 若明显是多选组合（如 "AC" / "A、B" / "A, C"），不按单选返回单字母，避免多选题只对一个字母就被判满分
  if (extractOptionSet(trimmed).length > 1) return null;
  const match = trimmed.match(/(?:^|选\s*|答案\s*[:：]?\s*)([A-Fa-f])(?=[\s.、，:：\)]|$)/i);
  return match ? match[1].toUpperCase() : null;
}

/**
 * 提取多选/单选选项字母有序去重集合（如 "A、C" / "AC" / "选 B, D" -> ['A', 'C']）
 */
function extractOptionSet(str) {
  if (typeof str !== 'string') return [];
  const trimmed = str.trim();
  if (!trimmed) return [];
  // 场景1：纯连续选项串（如 "AC"、"ABD"）或带分隔符组合（如 "A、B、C" / "选 A, C" / "答案：BD"）
  const pureCombo = trimmed.match(/^(?:选\s*|答案\s*[:：]?\s*)?([A-Fa-f](?:[\s,，、和与及/]*[A-Fa-f])*)$/);
  if (pureCombo) {
    const letters = pureCombo[1].toUpperCase().match(/[A-F]/g) || [];
    return Array.from(new Set(letters)).sort();
  }
  // 场景2：以单个选项字母+标点开头（如 "B. 16"）
  const singleLead = trimmed.match(/^(?:选\s*|答案\s*[:：]?\s*)?([A-Fa-f])(?=\s*[\.、，:：\)]|\s*$)/i);
  if (singleLead) {
    return [singleLead[1].toUpperCase()];
  }
  return [];
}

function areOptionSetsEqual(setA, setB) {
  if (!Array.isArray(setA) || !Array.isArray(setB) || setA.length === 0 || setA.length !== setB.length) {
    return false;
  }
  return setA.every((v, idx) => v === setB[idx]);
}

/**
 * 提取纯数字或带单位的数值（包含正负号与小数，杜绝 -7 vs 7 误判）
 */
function extractNumbers(str) {
  if (typeof str !== 'string') return [];
  const matches = str.match(/(?:-|\+)?\d+(?:\.\d+)?/g);
  return matches ? matches.map(Number) : [];
}

/**
 * 仅从学生作答的最终结论区提取数值（防止中间计算过程偶然出现目标数，或写反结论被误判满分）
 */
function extractFinalAnswerNumbers(str) {
  if (typeof str !== 'string') return [];
  const text = str.trim();
  if (!text) return [];
  // 优先截取“答：/答案：/所以/因此/最终结果”后的结论子句
  const conclusionMatches = [...text.matchAll(/(?:答\s*[:：]?|答案\s*[:：]?|所以|因此|最终(?:结果|答案)?\s*[:：]?|周长(?:是|为|=)\s*)([^\n]+)/gi)];
  if (conclusionMatches.length > 0) {
    const lastConclusion = conclusionMatches[conclusionMatches.length - 1][1];
    const nums = extractNumbers(lastConclusion);
    if (nums.length > 0) return nums;
  }
  // 次优：若含算式链（如 "3×2=6，(6+2)×2=20"），仅取最后一个 "=" 右侧的最终值
  if (text.includes('=')) {
    const rhs = text.slice(text.lastIndexOf('=') + 1);
    const nums = extractNumbers(rhs);
    if (nums.length > 0) return nums;
  }
  return extractNumbers(text);
}

/**
 * 严格核对鸡兔同笼作答：若学生写明了“鸡X只、兔Y只”，必须精确对应，杜绝写反鸡兔数量被改判满分
 */
function matchesChickenAndRabbitAnswer(studentAns, expectedChickens, expectedRabbits) {
  const text = String(studentAns || '').trim();
  if (!text) return false;
  const chickenMatch = text.match(/鸡(?:有|为|是|:|：|\s)*(-?\d+(?:\.\d+)?)/);
  const rabbitMatch = text.match(/兔(?:子)?(?:有|为|是|:|：|\s)*(-?\d+(?:\.\d+)?)/);
  if (chickenMatch || rabbitMatch) {
    if (!chickenMatch || !rabbitMatch) return false;
    return Number(chickenMatch[1]) === expectedChickens && Number(rabbitMatch[1]) === expectedRabbits;
  }
  // 若无“鸡/兔”字样，按结论区两个最终数字顺序核对
  const finalNums = extractFinalAnswerNumbers(text);
  if (finalNums.length === 2) {
    return finalNums[0] === expectedChickens && finalNums[1] === expectedRabbits;
  }
  return false;
}

/**
 * 校验并自动修复作业批改结果，杜绝幻觉
 */
async function sanitizeAndArbitrateHomeworkResults(parsedData, context = {}, db = null) {
  if (!parsedData || !Array.isArray(parsedData.results)) {
    return parsedData;
  }

  const { subject = '数学', grade = 'all' } = context;

  for (const item of parsedData.results) {
    const studentAns = String(item.studentAnswer || '').trim();
    let standardAns = String(item.standardAnswer || '').trim();
    const reason = String(item.mistakeReason || '').trim();
    const snippet = String(item.questionSnippet || '').trim();

    let canonicalMatched = false;

    // ---- 0. 权威真题题库硬锚定 (Grounding RAG / Canonical Bank) ----
    if (db) {
      try {
        const canonicalMatch = await lookupCanonicalQuestion(snippet, grade, subject, db);
        if (canonicalMatch && canonicalMatch.matched) {
          canonicalMatched = true;
          const canonical = canonicalMatch.canonical;
          logger.info(`[HomeworkValidator] Grounding hit canonical question ID ${canonical.id} (${canonicalMatch.matchType}) for Q${item.questionNumber}`);
          
          item.standardAnswer = `【权威教材标答】：${canonical.standard_answer}\n【名师解析】：${canonical.analysis}`;
          if (canonical.key_insight) item.keyInsight = canonical.key_insight;

          const studentOptSet = extractOptionSet(studentAns);
          const canonicalOptSet = extractOptionSet(canonical.standard_answer);
          const optMatches = areOptionSetsEqual(studentOptSet, canonicalOptSet);

          const canonicalNums = extractNumbers(canonical.standard_answer);
          const studentFinalNums = extractFinalAnswerNumbers(studentAns);
          const hasCanonicalNums = canonicalNums.length > 0;
          const hasStudentNums = studentFinalNums.length > 0;

          // Numeric comparison (only on student final answer region, and multi-number answers must match count & values):
          // Canonical number must be matched, AND opposing signs (e.g. -7 vs 7) must strictly NOT match
          const numMatches = Boolean(
            hasCanonicalNums &&
            hasStudentNums &&
            studentFinalNums.length === canonicalNums.length &&
            canonicalNums.every((n, i) => studentFinalNums[i] === n)
          );

          // Exact string match (ignoring whitespace and simple punctuation)
          const cleanStudent = studentAns.replace(/[\s.,;:()（）=]/g, '').toLowerCase();
          const cleanCanonical = canonical.standard_answer.replace(/[\s.,;:()（）=]/g, '').toLowerCase();
          const exactTextMatches = cleanStudent.length > 0 && cleanStudent === cleanCanonical;

          // Text substring match is ONLY allowed for non-numeric conceptual answers (e.g. "光合作用", "垂直平分线")
          // If either answer contains numbers, substring matching is STRICTLY FORBIDDEN to prevent "-7" matching "7" or "17" matching "7"
          const isPureTextConceptual = !hasCanonicalNums && !hasStudentNums && cleanCanonical.length >= 2;
          const textContains = Boolean(isPureTextConceptual && cleanStudent.includes(cleanCanonical));

          const studentMatchesCanonical = optMatches || numMatches || exactTextMatches || textContains;

          if (studentMatchesCanonical) {
            item.status = 'correct';
            item.score = item.maxScore || 10;
            item.mistakeReason = '';
            logger.info(`[HomeworkValidator] Q${item.questionNumber}: Student answer matched canonical answer, forced correct`);
          }
        }
      } catch (bankErr) {
        logger.warn('[HomeworkValidator] Canonical lookup warning:', bankErr.message);
      }
    }

    // ---- 1. 确定性理科/几何代数沙盒求解校验 (未命中权威真题库时启用动态参数求解) ----
    if (!canonicalMatched && (subject === '数学' || !subject)) {
      const mathVerification = extractAndVerifyDeterministicMath(snippet);
      if (mathVerification && mathVerification.matched) {
        logger.info(`[HomeworkValidator] Math deterministic rule matched for Q${item.questionNumber}: ${mathVerification.category}`);

        const expectedPerimeter = mathVerification.expectedPerimeter;
        const expectedChickens = mathVerification.expectedChickens;
        const expectedRabbits = mathVerification.expectedRabbits;

        // 如果包含周长检验（严格比对最终结论区数值，防止学生中间算错但凑巧出现过目标数字而被假阳性改判满分）
        if (expectedPerimeter !== undefined) {
          const studentFinalNums = extractFinalAnswerNumbers(studentAns);
          const studentHasCorrectPerimeter = studentFinalNums.length > 0 && studentFinalNums[studentFinalNums.length - 1] === expectedPerimeter;

          // 检查标准答案是否包含正确周长
          const standardNums = extractNumbers(standardAns);
          const standardHasCorrectPerimeter = standardNums.includes(expectedPerimeter);

          // 若大模型标准答案算错了（如把16算成20），纠正标准答案解析
          if (!standardHasCorrectPerimeter) {
            logger.warn(`[HomeworkValidator] Model standardAnswer hallucinated for Q${item.questionNumber}, auto-injecting verified math solution`);
            item.standardAnswer = `【确定性公式校验】正确答案应为：${expectedPerimeter}厘米。\n${mathVerification.verifiedText}`;
            standardAns = item.standardAnswer;
          }

          // 若学生最终结论回答了正确周长（如写了16或B. 16）
          if (studentHasCorrectPerimeter) {
            item.status = 'correct';
            item.score = item.maxScore || 10;
            item.mistakeReason = '';
            logger.info(`[HomeworkValidator] Q${item.questionNumber}: Student final answer matched verified perimeter ${expectedPerimeter}, forced correct`);
          }
        }

        // 鸡兔同笼检验（严格绑定“鸡/兔”角色与数值对应，杜绝写反鸡兔数量被改判满分）
        if (expectedChickens !== undefined && expectedRabbits !== undefined) {
          if (matchesChickenAndRabbitAnswer(studentAns, expectedChickens, expectedRabbits)) {
            item.status = 'correct';
            item.score = item.maxScore || 10;
            item.mistakeReason = '';
            logger.info(`[HomeworkValidator] Q${item.questionNumber}: Student answer matched chicken/rabbit solution, forced correct`);
          }
        }
      }
    }

    // ---- 2. 老师红笔批改标记与自洽性纠错 ----
    const textIndicatesCorrect = /修正为正确|判定为正确|实际上正确|实际是正确|实际正确|学生是对的|学生做对|打勾.*正确|红勾.*正确|无需订正|选[a-dA-D].*正确/i.test(reason);

    // ---- 3. 选择题（单选 + 多选严格集合相等）选项字母对齐 ----
    const studentOptSet = extractOptionSet(studentAns);
    const standardOptSet = extractOptionSet(standardAns);
    const optMatches = areOptionSetsEqual(studentOptSet, standardOptSet);

    // ---- 4. 字符串完全匹配 ----
    const exactMatch = Boolean(studentAns && standardAns && studentAns.toLowerCase() === standardAns.toLowerCase());

    // 综合触发拦截与状态校准
    if (item.status === 'wrong' && (textIndicatesCorrect || optMatches || exactMatch)) {
      logger.info(`[HomeworkValidator] Auto-correcting false wrong status for Q${item.questionNumber} to correct (reasonHint=${textIndicatesCorrect}, optMatches=${optMatches}, exactMatch=${exactMatch})`);
      item.status = 'correct';
      item.score = item.maxScore || 10;
      item.mistakeReason = '';
    }
  }

  // 重新精确统计总数与正确率
  const results = parsedData.results;
  parsedData.totalCount = results.length;
  parsedData.correctCount = results.filter(r => r.status === 'correct').length;
  parsedData.wrongCount = results.filter(r => r.status === 'wrong').length;
  parsedData.accuracyPct = Math.round((parsedData.correctCount / Math.max(1, results.length)) * 100);

  return parsedData;
}

module.exports = {
  sanitizeAndArbitrateHomeworkResults,
  extractOptionLetter,
  extractOptionSet,
  extractNumbers,
  extractFinalAnswerNumbers
};
