import DOMPurify from 'dompurify';
import React from 'react';

// 小学 1-3 年级人教版语数课标高频多音词组校准词典（防止拼音引擎按默认词频注错）
const PRIMARY_CURRICULUM_PINYIN_DICT = {
  // 数学高频多音词
  '数一数': 'shǔ yī shǔ',
  '数数': 'shǔ shù',
  '数出': 'shǔ chū',
  '从左边数': 'cóng zuǒ biān shǔ',
  '从右边数': 'cóng yòu biān shǔ',
  '从左数': 'cóng zuǒ shǔ',
  '从右数': 'cóng yòu shǔ',
  '接着数': 'jiē zhe shǔ',
  '倒着数': 'dào zhe shǔ',
  '数着': 'shǔ zhe',
  '还回': 'huán huí',
  '归还': 'guī huán',
  '还给': 'huán gěi',
  '偿还': 'cháng huán',
  '一一得一': 'yī yī dé yī',
  '一二得二': 'yī èr dé èr',
  '一三得三': 'yī sān dé sān',
  '一四得四': 'yī sì dé sì',
  '一五得五': 'yī wǔ dé wǔ',
  '一六得六': 'yī liù dé liù',
  '一七得七': 'yī qī dé qī',
  '一八得八': 'yī bā dé bā',
  '一九得九': 'yī jiǔ dé jiǔ',
  '一乘': 'yī chéng',
  '加一': 'jiā yī',
  '减一': 'jiǎn yī',
  '第一': 'dì yī',
  '长方形': 'cháng fāng xíng',
  '长度': 'cháng dù',
  '周长': 'zhōu cháng',
  '多长': 'duō cháng',
  '得数': 'dé shù',
  '重量': 'zhòng liàng',
  '多重': 'duō zhòng',
  '重新': 'chóng xīn',
  '重复': 'chóng fù',
  // 语文高频多音词
  '背书包': 'bēi shū bāo',
  '背着': 'bēi zhe',
  '背起': 'bēi qǐ',
  '背诵': 'bèi sòng',
  '背课文': 'bèi kè wén',
  '长大': 'zhǎng dà',
  '长高': 'zhǎng gāo',
  '生长': 'shēng zhǎng',
  '着急': 'zháo jí',
  '睡着': 'shuì zháo',
  '着火': 'zháo huǒ',
  '看着': 'kàn zhe',
  '听着': 'tīng zhe',
  '走着': 'zǒu zhe',
  '笑着': 'xiào zhe',
  '种子': 'zhǒng zi',
  '种花': 'zhòng huā',
  '种树': 'zhòng shù',
  '种地': 'zhòng dì',
  '几只': 'jǐ zhī',
  '一只': 'yī zhī',
  '两只': 'liǎng zhī',
  '三只': 'sān zhī',
  '小鸟': 'xiǎo niǎo',
  '只有': 'zhǐ yǒu',
  '只是': 'zhǐ shì',
  '头发': 'tóu fa',
  '发现': 'fā xiàn',
  '发明': 'fā míng',
  '跑得快': 'pǎo de kuài',
  '飞得高': 'fēi de gāo',
  '写得好': 'xiě de hǎo',
  '开心地': 'kāi xīn de',
  '慢慢地': 'màn màn de',
  '轻轻地': 'qīng qīng de',
  '草地': 'cǎo dì',
  '土地': 'tǔ dì',
  '地球': 'dì qiú',
  '音乐': 'yīn yuè',
  '快乐': 'kuài lè',
  '欢乐': 'huān lè',
  '好像': 'hǎo xiàng',
  '好奇': 'hào qí',
  '爱好': 'ài hào',
  '因为': 'yīn wèi',
  '为什么': 'wèi shén me',
  '作为': 'zuò wéi',
  '行为': 'xíng wéi',
  '一行': 'yī háng',
  '银行': 'yín háng'
};

let _pinyinHtmlFn = null;
let _pinyinDictRegistered = false;
let _pinyinLoadingPromise = null;
const _pinyinReadyListeners = new Set();

function registerPrimaryPinyinDict(mod) {
  if (_pinyinDictRegistered) return;
  const customPinyinFn = mod?.customPinyin || mod?.default?.customPinyin;
  if (typeof customPinyinFn === 'function') {
    try {
      customPinyinFn(PRIMARY_CURRICULUM_PINYIN_DICT);
      _pinyinDictRegistered = true;
    } catch {}
  }
}

export function isPinyinEngineReady() {
  return typeof _pinyinHtmlFn === 'function';
}

export function subscribePinyinReady(listener) {
  _pinyinReadyListeners.add(listener);
  return () => _pinyinReadyListeners.delete(listener);
}

export function ensurePinyinLoaded() {
  if (_pinyinHtmlFn) return Promise.resolve(_pinyinHtmlFn);
  if (!_pinyinLoadingPromise) {
    _pinyinLoadingPromise = import('pinyin-pro')
      .then((mod) => {
        registerPrimaryPinyinDict(mod);
        _pinyinHtmlFn = mod?.html || mod?.default?.html || null;
        if (_pinyinHtmlFn) {
          _pinyinReadyListeners.forEach((fn) => {
            try { fn(); } catch {}
          });
        }
        return _pinyinHtmlFn;
      })
      .catch(() => {
        _pinyinLoadingPromise = null;
        return null;
      });
  }
  return _pinyinLoadingPromise;
}

/**
 * 判断当前学生档案的年级是否属于 1-3 年级（低年级）
 */
export function isLowerGrade(grade) {
  if (!grade) return false;
  const raw = String(grade).toLowerCase();
  // 高中阶段（高一10、高二11、高三12）绝对不需要启蒙拼音
  if (['10', '11', '12'].some(num => raw.startsWith(num)) || raw.includes('高')) return false;
  return (
    raw.startsWith('1_') ||
    raw.startsWith('2_') ||
    raw.startsWith('3_') ||
    raw === '1' || raw === '2' || raw === '3' ||
    raw.includes('一年级') ||
    raw.includes('二年级') ||
    raw.includes('三年级')
  );
}

function cleanLeakedLatexForPlainText(text) {
  return String(text || '')
    .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '$1/$2')
    .replace(/\^\\circ/g, '°')
    .replace(/\\circ\b/g, '°')
    .replace(/\\cdot\b/g, '·')
    .replace(/\\text\{([^}]+)\}/g, '$1')
    .replace(/\\div\b/g, '÷')
    .replace(/\\times\b/g, '×')
    .replace(/\\pm\b/g, '±')
    .replace(/\\le\b/g, '≤')
    .replace(/\\ge\b/g, '≥')
    .replace(/\\neq\b/g, '≠')
    .replace(/\\approx\b/g, '≈');
}

function escapeHtmlBasic(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * 流式输出阶段保护：检测尾部未闭合的 $ / $$ / \( / \[ 数学定界符，
 * 将已闭合的前半段正常注音，未闭合尾部暂以干净文本直出，避免源码闪现。
 */
function splitUnclosedMathTail(text) {
  const s = String(text || '');
  // 奇数个非转义 $ 标志流式公式尚未闭合
  let dollarCount = 0;
  let lastDollarIdx = -1;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '$' && (i === 0 || s[i - 1] !== '\\')) {
      if (s[i + 1] === '$') {
        dollarCount += 1;
        lastDollarIdx = i;
        i += 1;
      } else {
        dollarCount += 1;
        lastDollarIdx = i;
      }
    }
  }
  if (dollarCount % 2 === 1 && lastDollarIdx >= 0) {
    return {
      safePart: s.slice(0, lastDollarIdx),
      unclosedTail: cleanLeakedLatexForPlainText(s.slice(lastDollarIdx).replace(/^\$+/, ''))
    };
  }
  const lastOpenParen = s.lastIndexOf('\\(');
  const lastCloseParen = s.lastIndexOf('\\)');
  if (lastOpenParen > lastCloseParen) {
    return {
      safePart: s.slice(0, lastOpenParen),
      unclosedTail: cleanLeakedLatexForPlainText(s.slice(lastOpenParen + 2))
    };
  }
  return { safePart: s, unclosedTail: '' };
}

/**
 * 将一段文本按“中文短语 vs 整词英文/连续算式数字 vs 其余符号”切分渲染：
 * 汉字由 pinyin-pro 整词注音，英文单词（如 apple）与连续算式（如 15+6=21）整词包裹在单个 span 中绝不拆碎！
 */
function buildWholeWordPinyinHtml(text) {
  const tokens = String(text).split(/([A-Za-z]+(?:'[A-Za-z]+)*|[0-9]+(?:[.,+\-×÷=/:%°][0-9]+)*)/g);
  return tokens.map((tok) => {
    if (!tok) return '';
    if (/^(?:[A-Za-z]+(?:'[A-Za-z]+)*|[0-9]+(?:[.,+\-×÷=/:%°][0-9]+)*)$/.test(tok)) {
      return `<span class="py-non-zh">${escapeHtmlBasic(tok)}</span>`;
    }
    if (!/[\u4e00-\u9fa5]/.test(tok)) {
      return escapeHtmlBasic(tok);
    }
    return _pinyinHtmlFn(tok, {
      resultClass: 'py-result-item',
      chineseClass: 'py-chinese-item',
      pinyinClass: 'py-pinyin-item',
      wrapNonChinese: false
    });
  }).join('');
}

/**
 * 递归为字符串或 React 子元素注入标准拼音 (<ruby>)
 * 保证公式（Katex）、代码块、链接、Mermaid、英文整词与算式不被破坏
 */
export function injectPinyinToChildren(children, isPinyinActive = false) {
  if (!isPinyinActive || !children) return children;

  const transformNode = (node, keyPrefix = 'py') => {
    if (typeof node === 'string') {
      const { safePart, unclosedTail } = splitUnclosedMathTail(node);
      const cleanSafe = cleanLeakedLatexForPlainText(safePart);
      const cleanFull = unclosedTail ? `${cleanSafe}${unclosedTail}` : cleanSafe;

      if (!/[\u4e00-\u9fa5]/.test(cleanSafe)) {
        return cleanFull;
      }
      if (!_pinyinHtmlFn) {
        ensurePinyinLoaded();
        return cleanFull;
      }
      try {
        const rawHtml = buildWholeWordPinyinHtml(cleanSafe) + (unclosedTail ? `<span class="py-non-zh">${escapeHtmlBasic(unclosedTail)}</span>` : '');
        const clean = DOMPurify.sanitize(rawHtml, {
          ADD_TAGS: ['ruby', 'rt', 'rp', 'span'],
          ADD_ATTR: ['class']
        });
        return (
          <span
            key={keyPrefix}
            className="pinyin-sentence"
            dangerouslySetInnerHTML={{ __html: clean }}
          />
        );
      } catch (e) {
        return cleanFull;
      }
    }

    if (Array.isArray(node)) {
      return node.map((child, idx) => transformNode(child, `${keyPrefix}-${idx}`));
    }

    if (React.isValidElement(node)) {
      // 避免修改具有自身渲染逻辑的组件（如数学公式、代码等）
      if (
        node.props?.className?.includes('katex') ||
        node.type === 'code' ||
        node.type === 'pre'
      ) {
        return node;
      }
      if (node.props?.children) {
        return React.cloneElement(node, {
          ...node.props,
          children: transformNode(node.props.children, `${keyPrefix}-c`)
        });
      }
    }

    return node;
  };

  return transformNode(children);
}
