/**
 * Preprocess LaTeX delimiters in Markdown text to standard dollar-sign format.
 * Splits text by code blocks to avoid corrupting code snippet syntax.
 */
export const preprocessLatex = (text) => {
  if (typeof text !== 'string') return text;
  
  // Split by code blocks: ```lang ... ```
  const parts = text.split(/(```[\s\S]*?```)/g);
  
  return parts.map((part) => {
    if (part.startsWith('```')) {
      return part; // Skip replacements inside code blocks
    }
    
    let processed = part;

    // 0. Normalize full-width dollar signs outside prose and paired/hybrid full-width LaTeX brackets
    // Handles LLM mixed delimiters in Chinese prose such as "\(40^\circ\）", "$40^\circ\）", "$40^\circ\)", "\( 40^\circ \)"
    // 1. Convert display math \[ ... \] (including full-width 【/［ or hybrid $$ ... \]) to clean \n\n$$\n...\n$$\n\n
    processed = processed
      .replace(/(?:\\[\[\【\［]|\$\$)([\s\S]*?)\\[\]\】\］]/g, (_, formula) => `\n\n$$\n${formula.trim()}\n$$\n\n`)
      .replace(/\\[\[\【\［]([\s\S]*?)\$\$/g, (_, formula) => `\n\n$$\n${formula.trim()}\n$$\n\n`);

    // 2. Convert paired or hybrid inline math \( ... \), \( ... \）, $ ... \）, $ ... \), \( ... $ to tight $...$
    // Trimming inner leading/trailing spaces prevents remark-math Pandoc flanking rules from rejecting "$ 40^\circ $"
    processed = processed
      .replace(/\\[\(（]([^\n]*?)\\[\)）]/g, (_, formula) => `$${formula.trim()}$`)
      .replace(/(?<!\$)\$(?!\$)([^\n$]*?)\\[\)）]/g, (_, formula) => `$${formula.trim()}$`)
      .replace(/\\[\(（]([^\n$]*?)(?<!\$)\$(?!\$)/g, (_, formula) => `$${formula.trim()}$`);

    // 2.5 Fallback for any remaining stray inline/display delimiters (both ASCII and full-width Chinese brackets preceded by backslash)
    processed = processed
      .replace(/\\[\(（]/g, () => '$')
      .replace(/\\[\)）]/g, () => '$')
      .replace(/\\[\[\【\［]/g, () => '\n$$\n')
      .replace(/\\[\]\】\］]/g, () => '\n$$\n');

    // 2.8 Tighten spaces inside single-line $ formula $ when formula contains explicit math tokens (prevents remark-math flanking failure)
    processed = processed.replace(/(?<!\$)\$(?!\$)[ \t]*([^\n$]+?)[ \t]*\$(?!\$)/g, (full, inner) => {
      const trimmedInner = inner.trim();
      if (!trimmedInner) return full;
      if (inner !== trimmedInner && /[\\^_=+\-*/<>0-9]/.test(trimmedInner)) {
        return `$${trimmedInner}$`;
      }
      return full;
    });

    // 4. Detect standalone lines that look like raw LaTeX formulas but lack $ or $$
    // e.g. "a-2 = 0 \quad \text{且} \quad b+3 = 0" or "3\text{千克} \div 6 = 0.5\text{千克}"
    const rawFormulaLines = processed.split('\n');
    let insideDisplayMath = false;
    const enrichedLines = rawFormulaLines.map(line => {
      const trimmed = line.trim();
      if (trimmed === '$$') {
        insideDisplayMath = !insideDisplayMath;
        return line;
      }
      if (insideDisplayMath) {
        return line;
      }

      // If line contains Chinese characters OUTSIDE of \text{...}, it is prose with mixed formulas
      const nonMathText = trimmed.replace(/\\text\{[^}]*\}/g, '');
      if (/[\u4e00-\u9fa5]/.test(nonMathText)) {
        return line;
      }
      if (!trimmed.includes('$') && (
        trimmed.includes('\\quad') ||
        trimmed.includes('\\text{') ||
        trimmed.includes('\\frac{') ||
        trimmed.includes('\\sqrt{') ||
        trimmed.includes('\\pm') ||
        trimmed.includes('\\cdot') ||
        trimmed.includes('\\times') ||
        trimmed.includes('\\div') ||
        trimmed.includes('\\neq') ||
        trimmed.includes('\\le') ||
        trimmed.includes('\\ge') ||
        trimmed.includes('\\sim') ||
        trimmed.includes('\\approx') ||
        trimmed.includes('\\cong') ||
        trimmed.includes('\\triangle') ||
        trimmed.includes('\\Delta') ||
        trimmed.includes('\\angle') ||
        trimmed.includes('\\perp') ||
        trimmed.includes('\\parallel') ||
        trimmed.includes('\\circ') ||
        trimmed.includes('\\because') ||
        trimmed.includes('\\therefore') ||
        trimmed.includes('\\alpha') ||
        trimmed.includes('\\beta') ||
        trimmed.includes('\\theta')
      )) {
        return `\n$$\n${trimmed}\n$$\n`;
      }
      return line;
    });
    processed = enrichedLines.join('\n');

    // 5. Normalize any $$ ... $$ blocks so they are strictly clean display math:
    // \n\n$$\n<formula>\n$$\n\n
    // Note: NEVER use string replacement like '$$\n$1' because in JS '$$' is an escape for a single '$'!
    processed = processed.replace(/(?<!\$)\$\$(?!\$)([\s\S]*?)(?<!\$)\$\$(?!\$)/g, (_, formula) => {
      return `\n\n$$\n${formula.trim()}\n$$\n\n`;
    });

    // 6. Normalize educational card headers into standardized Markdown h3 cards
    processed = processed
      .replace(/^#{0,4}\s*(?:🎯\s*)?(?:\*\*|【)?(?:经典母题模型挑战|母题挑战|挑战题|母题模型挑战)(?:\*\*|】)?\s*[:：]?\s*$/gmi, '\n\n### 🎯【经典母题模型挑战】\n\n')
      .replace(/^#{0,4}\s*(?:✏️\s*)?(?:\*\*|【)?(?:第一步[：:]\s*动笔设问支架|动笔设问支架|动笔支架|设问支架|第一步动笔支架)(?:\*\*|】)?\s*[:：]?\s*$/gmi, '\n\n### ✏️【第一步：动笔设问支架】\n\n')
      .replace(/^#{0,4}\s*(?:🎯\s*)?(?:\*\*|【)?(?:题眼穿透|核心题眼)(?:\*\*|】)?\s*[:：]?\s*$/gmi, '\n\n### 🎯【题眼穿透】\n\n')
      .replace(/^#{0,4}\s*(?:💡\s*)?(?:\*\*|【)?(?:步骤拆解与锦囊|步骤拆解|解题锦囊)(?:\*\*|】)?\s*[:：]?\s*$/gmi, '\n\n### 💡【步骤拆解与锦囊】\n\n')
      .replace(/^#{0,4}\s*(?:🔥\s*)?(?:\*\*|【)?(?:母题举一反三|举一反三微练过关|举一反三|微练习题|微练习|同类微练)(?:\*\*|】)?\s*[:：]?\s*$/gmi, '\n\n### 🔥【举一反三微练过关】\n\n');

    // 8. Ensure list items have clean spacing so CommonMark parsers don't print raw asterisks
    const rawLines = processed.split('\n');
    const fixedLines = [];
    for (let i = 0; i < rawLines.length; i++) {
      const line = rawLines[i];
      const trimmed = line.trim();
      const isBullet = /^(?:[*+-]|\d+\.)\s+/.test(trimmed);
      if (isBullet && i > 0) {
        const prevTrimmed = rawLines[i - 1].trim();
        const prevIsBullet = /^(?:[*+-]|\d+\.)\s+/.test(prevTrimmed);
        if (prevTrimmed !== '' && !prevIsBullet && !prevTrimmed.startsWith('#')) {
          fixedLines.push(''); // insert blank line before new list block
        }
      }
      fixedLines.push(line);
    }
    processed = fixedLines.join('\n');

    // 9. Balance unclosed $$ or unclosed single-line inline $LaTeX during streaming / malformed output
    const countDouble = (processed.match(/\$\$/g) || []).length;
    if (countDouble % 2 !== 0) {
      processed += '\n$$';
    } else {
      const checkLines = processed.split('\n');
      let inDisplay = false;
      for (let li = 0; li < checkLines.length; li++) {
        const ln = checkLines[li];
        if (ln.trim() === '$$') {
          inDisplay = !inDisplay;
          continue;
        }
        if (inDisplay) continue;
        // Count unescaped single $ on this line (excluding $$)
        const singles = ln.replace(/\$\$/g, '').match(/(?<!\\)\$/g) || [];
        if (singles.length % 2 !== 0) {
          const lastDollarIdx = ln.lastIndexOf('$');
          const tail = ln.slice(lastDollarIdx + 1);
          if (/\\[a-zA-Z]+|[\^_]/.test(tail)) {
            // Auto-close right after the LaTeX token sequence before Chinese punctuation or at line end
            const repairedTail = tail.replace(/^([^\uff0c\u3002\uff1b\uff01\uff1f\u3001\uff09]+?)([\uff0c\u3002\uff1b\uff01\uff1f\u3001\uff09].*)?$/, (_, mathSeg, punctRest) => {
              return `${mathSeg.trimEnd()}$${punctRest || ''}`;
            });
            checkLines[li] = ln.slice(0, lastDollarIdx + 1) + repairedTail;
          }
        }
      }
      processed = checkLines.join('\n');
    }

    // 10. Collapse excessive newlines (\n\n\n+ -> \n\n)
    processed = processed.replace(/\n{3,}/g, '\n\n');

    return processed;
  }).join('');
};
