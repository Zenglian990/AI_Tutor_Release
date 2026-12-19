import { useRef, useEffect, useState, useMemo } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import remarkGfm from 'remark-gfm';
import rehypeKatex from 'rehype-katex';
import confetti from 'canvas-confetti';
import { playTTS } from '../utils/tts';
import { preprocessLatex } from '../utils/math';
import useModalBehavior from '../hooks/useModalBehavior';

const STEPPER_MD_INLINE = {
  p: ({ children }) => <span style={{ margin: 0 }}>{children}</span>
};

function renderQuizMath(text) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkMath, remarkGfm]}
      rehypePlugins={[[rehypeKatex, { throwOnError: false, strict: false }]]}
      components={STEPPER_MD_INLINE}
    >
      {preprocessLatex(String(text || ''))}
    </ReactMarkdown>
  );
}

function buildMasteryQuestions(chapterName, subject = '数学', grade = '7_up') {
  const cName = chapterName || '当前章节';
  const s = subject || '数学';
  const gradeStr = String(grade || '7_up').trim();
  const gradeNum = parseInt(gradeStr.replace(/\D/g, ''), 10) || 7;
  const isDownVol = gradeStr.includes('_down');
  const isPrimary = gradeNum <= 6;
  const isHigh = gradeNum >= 10;

  // 小学 1–2 年级低段专属童趣基础题（严禁出现三年级以上“周长/面积/轴对称/直角”等超纲术语）
  if (gradeNum <= 2) {
    if (s === '数学' && /图形|长方|正方|三角|圆|拼|立体/.test(cName)) {
      return [
        {
          id: 1,
          question: `在《${cName}》中，关于身边常见平面图形的样子，下面哪一项说法是正确的？`,
          options: [
            'A. 三角形有 3 条直直的边，长方形和正方形都有 4 条直直的边',
            'B. 三角形有 4 条边',
            'C. 圆形的边都是直直的线段',
            'D. 长方形只有 2 条边'
          ],
          correct: 0,
          explanation: '三角形有 3 条边，长方形和正方形有 4 条边，圆形是一条弯弯的封闭曲线。'
        },
        {
          id: 2,
          question: `学习《${cName}》时，如果把一个正方形小卡片换个方向摆正或转一转，它的形状和大小会怎么样？`,
          options: [
            'A. 会突然变成圆形',
            'B. 形状和大小都保持不变',
            'C. 边数会从 4 条变成 5 条',
            'D. 会越转越小'
          ],
          correct: 1,
          explanation: '移动或旋转图形的位置，不会改变图形原本的形状和大小。'
        },
        {
          id: 3,
          question: `在生活中辨认《${cName}》里的不同图形时，最靠谱的小妙招是：`,
          options: [
            'A. 用手指一指、数一数有几条边，看看边是直的还是弯的',
            'B. 只看图形涂了什么颜色来猜',
            'C. 随便说一个图形名字',
            'D. 不看图形直接闭眼蒙'
          ],
          correct: 0,
          explanation: '抓住“边是直的还是弯的、一共有几条边”就能一眼认准常见基础图形。'
        }
      ];
    }
  }

  // 小学 3–6 年级专属童趣基础题（严禁出现初中同位角/方程移项/中考几何等超纲内容）
  if (isPrimary) {
    if (gradeNum >= 3 && s === '数学' && /图形|长方|正方|三角|圆|角|周长|面积|对称/.test(cName)) {
      return [
        {
          id: 1,
          question: `在《${cName}》中，关于常见平面图形的特点，下面哪一项说法是正确的？`,
          options: [
            'A. 正方形的四条边都一样长，四个角都是直角',
            'B. 三角形有四条边和四个角',
            'C. 圆形的边都是直直的线段',
            'D. 长方形的四条边一定全都相等'
          ],
          correct: 0,
          explanation: '正方形四条边长度相等且四个角都是直角；三角形有 3 条边 3 个角；圆的边是曲线。'
        },
        {
          id: 2,
          question: `学习《${cName}》时，如果把一个长方形纸片沿一条直线对折后两边完全重合，这种图形叫做：`,
          options: [
            'A. 任意多边形',
            'B. 轴对称图形',
            'C. 立体图形',
            'D. 不规则图形'
          ],
          correct: 1,
          explanation: '对折后两侧能够完全重合的图形就是轴对称图形，折痕所在直线是对称轴。'
        },
        {
          id: 3,
          question: `在生活中辨认或拼接《${cName}》里的图形时，最科学的小妙招是：`,
          options: [
            'A. 动手数一数边数、比一比角的大小，再用尺子量一量',
            'B. 只看图形涂了什么颜色来判断',
            'C. 随便猜一个图形名字',
            'D. 图形旋转后就变成了另一种新图形'
          ],
          correct: 0,
          explanation: '辨认图形要抓住边和角的特征，图形旋转或移动位置不会改变它的形状和大小。'
        }
      ];
    }
    if (s !== '数学') {
      return [
        {
          id: 1,
          question: `学习小学${s}《${cName}》时，遇到新的字词、句子或课文片段，第一步最有效的方法是：`,
          options: [
            'A. 放慢速度朗读两遍，圈出重点字词并结合上下文理解意思',
            'B. 跳过生字生词，只看图片猜内容',
            'C. 一遍不读直接背诵结论',
            'D. 随便抄写两遍就结束'
          ],
          correct: 0,
          explanation: `小学${s}重在多读多悟，圈画关键词语并结合上下文语境理解最扎实。`
        },
        {
          id: 2,
          question: `在《${cName}》练习中遇到读不懂或记不牢的内容，下面哪种做法最能帮你真正学会？`,
          options: [
            'A. 结合生活情景大声读出来，试着用自己的话讲给爸爸妈妈听',
            'B. 直接看答案抄上去不再思考',
            'C. 跳过去假装已经学会',
            'D. 死记硬背不理解意思'
          ],
          correct: 0,
          explanation: '大声朗读并用自己的话复述，能帮小朋友把语文和英语知识记得又快又牢。'
        },
        {
          id: 3,
          question: `完成《${cName}》课后作业后，怎样检查才能减少漏字、错字或审题粗心？`,
          options: [
            'A. 把写好的答案小声通读一遍，检查有没有漏字、错别字和标点',
            'B. 写完马上合上作业本',
            'C. 只看第一题不管后面',
            'D. 随便改几个字交差'
          ],
          correct: 0,
          explanation: '出声复读检查错别字、漏字与标点，是小学语言学科零粗心拿满分的好习惯。'
        }
      ];
    }
    return [
      {
        id: 1,
        question: `学习小学数学《${cName}》这一单元时，遇到应用题或计算题，第一步应该先做什么？`,
        options: [
          'A. 认真读两遍题目，圈出已知数字和问题要求',
          'B. 不看题目条件，直接把所有数字加起来',
          'C. 随便写一个数交卷',
          'D. 只看最后一个字就下笔'
        ],
        correct: 0,
        explanation: '审清题目条件与问题，圈画关键词，是小学数学零粗心拿满分的黄金习惯。'
      },
      {
        id: 2,
        question: `在《${cName}》计算或理解数量关系遇到卡壳时，哪种办法最能帮你真正学会？`,
        options: [
          'A. 借助画图、小棒/计数器等实物模型把道理讲清楚',
          'B. 直接抄写答案不再思考',
          'C. 跳过不学',
          'D. 死记结果不问为什么'
        ],
        correct: 0,
        explanation: '小学数学通过画图和动手演示把抽象概念可视化，理解最牢固。'
      },
      {
        id: 3,
        question: `做完《${cName}》数学练习题之后，怎样检查才能避免“会做却算错”？`,
        options: [
          'A. 把答案代回题目条件验证一遍，并检查单位和作答',
          'B. 写完马上合上本子不看',
          'C. 只检查第一道题',
          'D. 不用管题目单位'
        ],
        correct: 0,
        explanation: '代入检验与核对单位答语是小学数学答题的满分收官步骤。'
      }
    ];
  }

  // 高中 10–12 年级专属高阶思维题（按文/理严格分流，杜绝高中语英政史弹出斜率/增根/向量量纲）
  if (isHigh) {
    const isHighHumanities = ['语文', '英语', '历史', '政治', '思想政治', '道德与法治', '地理'].includes(s);
    if (isHighHumanities) {
      return [
        {
          id: 1,
          question: `在高中${s}《${cName}》核心模块中，分析材料题或阅读主观题时，最容易忽略的前提条件是：`,
          options: [
            'A. 紧扣题干限定语、时代/语篇背景与材料主旨，分层次提取采分要点',
            'B. 脱离原文语境，只背一段万能模板直接照搬',
            'C. 忽略题干设问角度，把背过的知识点全部堆砌上去',
            'D. 只凭第一印象概括，不回溯原文关键句验证'
          ],
          correct: 0,
          explanation: `新高考${s}主观题高频失分点在于脱离语境套模板，精准审清设问限定与原文依据才是关键。`
        },
        {
          id: 2,
          question: `在构建高中${s}《${cName}》的知识体系时，实现稳步提分的核心方法是：`,
          options: [
            'A. 串联核心主线与常见设问模型，对比高频易混概念并总结规范答题术语',
            'B. 只机械刷选择题，从不复盘错因与文本逻辑',
            'C. 只记零散碎点，不梳理篇章结构或时代脉络',
            'D. 遇到陌生材料题直接放弃思考'
          ],
          correct: 0,
          explanation: '将零散考点串成脉络并积累规范学科术语，才能在陌生情境题中稳定拿高分。'
        },
        {
          id: 3,
          question: `面对高中${s}《${cName}》综合大题，规范作答以拿满采分点的最佳策略是：`,
          options: [
            'A. 分点编号作答，观点先行并结合文本/史实/语境具体阐释，逻辑闭环',
            'B. 写一大段不分点且无核心关键词的散漫感想',
            'C. 只写一句宽泛结论，不做任何结合材料的分析',
            'D. 照抄整段题干原文充字数'
          ],
          correct: 0,
          explanation: '高考人文学科阅卷采点给分，“观点明确 + 分点清晰 + 紧扣材料”是最稳妥的高分规范。'
        }
      ];
    }
    return [
      {
        id: 1,
        question: `在高中${s}《${cName}》核心模块中，分析关键性质或推导定理时，最容易忽略的前提条件是：`,
        options: [
          'A. 定义域边界、特例情况（如参数为 0 / 临界状态 / 约束条件）的分类讨论',
          'B. 只验证一个特殊数值即可推广到全部范围',
          'C. 忽略题目中的隐含约束直接套用二级结论',
          'D. 无需检验推导过程中的等价性与适用条件'
        ],
        correct: 0,
        explanation: '新高考理科压轴题高频失分点正是定义域限制与临界状态分类讨论。'
      },
      {
        id: 2,
        question: `在构建高中${s}《${cName}》的知识网络时，实现从“会做单题”到“通解通法”跃升的关键在于：`,
        options: [
          'A. 提炼核心科学模型，将数形结合、转化与守恒思想贯穿同类母题',
          'B. 机械刷题但不归纳题型结构与错因',
          'C. 只背最终结论，不理解公式推导来源',
          'D. 每次遇到新情境都重新从零试错'
        ],
        correct: 0,
        explanation: '高中理科强调模型抽象、数形结合与转化化归，掌握母题结构才能以不变应万变。'
      },
      {
        id: 3,
        question: `针对高中${s}《${cName}》的高考综合压轴题，规范书面表达以拿满步骤分的最佳策略是：`,
        options: [
          'A. 关键定理依据、核心方程与必要结论清晰呈现，逻辑链条严密无跳步',
          'B. 只写最终数值结果省略推导过程',
          'C. 把草稿纸上试探的错误思路全部抄到答题卡上',
          'D. 忽略方向符号、单位量纲或有效数字要求'
        ],
        correct: 0,
        explanation: '高考阅卷按采分点给分，核心公式、临界判断与严谨结论缺一不可。'
      }
    ];
  }

  if (s === '数学') {
    // 初一（7_up / 7_down）严格零超纲隔离：绝不出现八年级“全等/平方差/分式增根”或九年级“相似”；7_up 亦不出现七下“不等式/实数根号”
    if (gradeNum === 7) {
      if (/几何|角|线|图形|平行|垂直|相交/.test(cName)) {
        return [
          {
            id: 1,
            question: `在初一《${cName}》中，关于直线与线段的基本事实，下列说法正确的是：`,
            options: [
              'A. 两点确定一条直线，两点之间线段最短',
              'B. 一条直线可以量出具体的长度',
              'C. 两条射线拼在一起就一定是平角',
              'D. 两点之间的曲线一定比线段更短'
            ],
            correct: 0,
            explanation: '两点确定一条直线、两点之间线段最短是初一几何最核心的两条基本事实。'
          },
          {
            id: 2,
            question: `在《${cName}》涉及角度计算（余角、补角或角平分线）时，最严谨的解题规范是：`,
            options: [
              'A. 先在草稿纸上标出已知角与和差关系，再依据互余（和为 90°）或互补（和为 180°）列式求解',
              'B. 直接用量角器凭肉眼估测度数',
              'C. 默认所有没有标字母的角都等于 60°',
              'D. 不画图直接心算跳过步骤'
            ],
            correct: 0,
            explanation: '初一几何起步阶段，画出规范示意图并写清角的和差与互余互补依据是拿满步骤分的关键。'
          },
          {
            id: 3,
            question: `当《${cName}》题目没有给出图形，只用文字描述点或射线的位置关系时，最容易踩的坑是：`,
            options: [
              'A. 漏掉点在射线/线段不同位置上的分类讨论',
              'B. 把角的单位写成了度（°）',
              'C. 认真用直尺画出了示意图',
              'D. 写出了已知条件的推导依据'
            ],
            correct: 0,
            explanation: '无图几何题常存在“射线在角内部/外部”或“点在线段上/延长线上”两种情况，必须分类讨论。'
          }
        ];
      }
      if (/方程|代数|整式|有理数|不等式/.test(cName)) {
        return [
          {
            id: 1,
            question: `在初一《${cName}》的代数与方程变形中，下列操作完全正确的是：`,
            options: [
              'A. 由 2x + 4 = 10 移项得 2x = 10 + 4',
              'B. 去括号时，-(a - b) 变形为 -a + b',
              'C. 合并同类项：3a + 2b = 5ab',
              'D. 方程两边可以随意除以 0'
            ],
            correct: 1,
            explanation: '括号前面是负号，去掉括号和负号后括号内各项必须变号，故 -(a - b) = -a + b；移项需变号；不同类项不能合并。'
          },
          {
            id: 2,
            question: isDownVol
              ? `在七年级下册《${cName}》解方程组或不等式时，最容易出错的符号底线是：`
              : `在七年级上册《${cName}》解一元一次方程去分母时，最容易出错的底线是：`,
            options: isDownVol
              ? [
                  'A. 不等式两边同乘或同除以同一个负数时，不等号方向必须改变',
                  'B. 不等式两边同加一个负数时，不等号方向必须改变',
                  'C. 方程组消元时只需乘方程左边，右边不用乘',
                  'D. 检验解时只需代入其中一个方程即可'
                ]
              : [
                  'A. 等式两边每一项（含不含分母的常数项）都必须乘最小公倍数，且分子多项式要加括号',
                  'B. 只需要把带分母的项乘最小公倍数，常数项不用乘',
                  'C. 移项时把加号保留不变即可',
                  'D. 未知数系数化为 1 时把分子分母直接相加'
                ],
            correct: 0,
            explanation: isDownVol
              ? '不等式两边同乘/除以负数必须改变不等号方向；加减任何数都不变号。'
              : '去分母漏乘不含分母的整数项、以及分子未加括号是初一上册解方程的头号高频失分点。'
          },
          {
            id: 3,
            question: `解答《${cName}》的实际应用题时，规范拿满步骤分的标准闭环应当是：`,
            options: [
              'A. 直接心算写一个最终数字',
              'B. 审清题意、规范设未知数、找等量关系列式求解，并检验作答',
              'C. 随意代入几个数字试探答案',
              'D. 不写单位也不写答句'
            ],
            correct: 1,
            explanation: '审、设、列、解、验、答六步闭环是初中应用题稳定拿满分的标准框架。'
          }
        ];
      }
    }

    // 初二/初三（8–9 年级）几何与代数进阶题
    if (/几何|角|线|三角形|四边形|圆|平行|垂直|轴对称|全等|相似/.test(cName)) {
      const allowSimilar = gradeNum >= 9;
      return [
        {
          id: 1,
          question: `在《${cName}》中，关于几何基本概念与定理，下列说法正确的是：`,
          options: [
            'A. 两点确定一条直线，两点之间线段最短',
            'B. 任何两个角只要度数相等就互为对顶角',
            'C. 两条直线被第三条直线所截，同位角一定相等',
            'D. 三角形任意两边之和小于第三边'
          ],
          correct: 0,
          explanation: '两点确定一条直线、两点之间线段最短是基本公理；同位角相等需要平行前提；两边之和必须大于第三边。'
        },
        {
          id: 2,
          question: `在推导《${cName}》中的几何关系时，若已知两个三角形${allowSimilar ? '全等或相似' : '全等'}，关键突破口是：`,
          options: [
            'A. 随意测量图形长度直接得出结论',
            'B. 寻找对应边、对应角以及公共边/公共角的等量对应关系',
            'C. 只看肉眼直观感觉是否形状差不多',
            'D. 只需要验证任意一个角相等即可判断全等'
          ],
          correct: 1,
          explanation: '严谨的几何证明必须基于对应边与对应角的公理定理，不可凭视觉猜测。'
        },
        {
          id: 3,
          question: `在解决《${cName}》的辅助线与求值综合题时，为防范解题陷阱，下列注意事项最关键的是：`,
          options: [
            'A. 分类讨论时必须考虑点在不同位置或钝角/锐角的不同情形',
            'B. 辅助线可以直接连接任意不存在的交点而不加说明',
            'C. 计算出负数长度也可以作为最终边长答案',
            'D. 题目没有给图形时只需画一种特殊图形即可'
          ],
          correct: 0,
          explanation: '初中几何常见陷阱之一是漏掉未指明位置关系时的分类讨论（如高在三角形内部或外部）。'
        }
      ];
    }

    if (/方程|代数|函数|不等式|整式|因式分解|分式|二次/.test(cName)) {
      return [
        {
          id: 1,
          question: `在学习《${cName}》时，关于代数式的等价变形，下列推导正确的是：`,
          options: [
            'A. 由 2x + 4 = 10 移项得 2x = 10 + 4',
            'B. 由 (x + 2)(x - 2) 展开得 x² - 4',
            'C. (-3a)² 计算结果为 -9a²',
            'D. 分式两边同乘分母求解后无需检验增根'
          ],
          correct: 1,
          explanation: '平方差公式展开为 x² - 4；移项必须变号；(-3a)² = 9a²；解分式方程必须验根。'
        },
        {
          id: 2,
          question: `针对《${cName}》涉及的核心模型，判断等式或不等式成立时，必须严守的数学底线是：`,
          options: [
            'A. 分母与除数绝不能为零',
            'B. 不等式两边同乘负数时方向保持不变',
            'C. 偶次根号下可以为任意负数',
            'D. 方程两边可以随意乘以 0'
          ],
          correct: 0,
          explanation: '分母不为零是代数基本定义域红线；不等式两边同乘负数必须改变方向。'
        },
        {
          id: 3,
          question: `解答《${cName}》中的实际应用或建模大题时，第一步规范动笔支架应当是：`,
          options: [
            'A. 直接心算写出最终答案数字',
            'B. 审清已知量与待求量，规范设未知数并寻找等量关系列出方程/函数',
            'C. 随意代入几个数字试探答案',
            'D. 不写单位也不作答'
          ],
          correct: 1,
          explanation: '应用题标准踩分点必须具备“设未知数、列方程、解方程、检验、作答”五步完整闭环。'
        }
      ];
    }
  }

  // 初中通用学科
  return [
    {
      id: 1,
      question: `在章节《${cName}》的学习中，关于本章的核心概念与基本原理，下列叙述最准确的是：`,
      options: [
        `A. 深入理解《${cName}》的定义内涵，联系生活情境把握核心规律`,
        'B. 只需死记硬背字面结论，无需理解公式或定理推导过程',
        'C. 遇到不理解的名词可以直接跳过不理会',
        'D. 概念学习与做题实践没有任何关联'
      ],
      correct: 0,
      explanation: '高阶学习必须由表及里，理解概念本质并学会在具体真实情境中灵活迁移运用。'
    },
    {
      id: 2,
      question: `回顾《${cName}》的探究过程，建立系统知识体系的最佳方法是：`,
      options: [
        'A. 把零散知识点通过思维导图（Mindmap）整理成逻辑树状结构',
        'B. 做完题后立刻扔掉草稿纸，不复盘错题',
        'C. 只刷同一道题的同等数字练习',
        'D. 考前突击看一遍目录即可'
      ],
      correct: 0,
      explanation: '思维导图能将离散知识点结构化串联，强化长时记忆与知识提取迁移效率。'
    },
    {
      id: 3,
      question: `针对《${cName}》中的高频易错点与典型模型，怎样才能实现“做一题、通一类”？`,
      options: [
        'A. 盲目搞题海战术，做错也不总结原因',
        'B. 认清题眼陷阱，归纳母题模型，主动进行举一反三变式训练',
        'C. 看到难题直接看答案抄上即可',
        'D. 错题本只需抄下题目，不用分析思维卡点'
      ],
      correct: 1,
      explanation: '真正的学霸方法是穿透题眼模型，反思思维卡点，通过变式微练闭环彻底根治。'
    }
  ];
}

export default function ChapterStepper({
  activeChapterData,
  setActiveChapterData,
  currentProfileId,
  currentGrade,
  selectedSubject,
  onSubmit,
  authFetch
}) {
  const confettiTimersRef = useRef([]);
  const masteryCompleteTimerRef = useRef(null);
  const [isAnimating, setIsAnimating] = useState(false);

  // 🏆 通关测验门禁状态（支持后端按当前年级/章节动态出题）
  const [showMasteryModal, setShowMasteryModal] = useState(false);
  useModalBehavior(showMasteryModal, () => setShowMasteryModal(false), { label: '单元通关测评' });
  const [selectedAnswers, setSelectedAnswers] = useState({});
  const [masterySubmitted, setMasterySubmitted] = useState(false);
  const [masteryScore, setMasteryScore] = useState(0);
  const [dynamicQuestions, setDynamicQuestions] = useState(null);
  const [quizLoading, setQuizLoading] = useState(false);

  useEffect(() => {
    setDynamicQuestions(null);
    if (masteryCompleteTimerRef.current) {
      clearTimeout(masteryCompleteTimerRef.current);
      masteryCompleteTimerRef.current = null;
    }
  }, [activeChapterData?.id, selectedSubject, currentGrade, currentProfileId]);

  useEffect(() => {
    return () => {
      if (masteryCompleteTimerRef.current) {
        clearTimeout(masteryCompleteTimerRef.current);
        masteryCompleteTimerRef.current = null;
      }
      confettiTimersRef.current.forEach(id => clearTimeout(id));
      confettiTimersRef.current = [];
      document.querySelectorAll('.confetti-particle').forEach(el => el.remove());
      try { confetti.reset(); } catch (e) { console.debug('confetti.reset() unsupported in this version', e); }
    };
  }, []);

  const fallbackQuestions = useMemo(() => {
    if (!activeChapterData) return [];
    return buildMasteryQuestions(activeChapterData.name, selectedSubject, currentGrade);
  }, [activeChapterData, selectedSubject, currentGrade]);

  const questions = (dynamicQuestions && dynamicQuestions.length >= 2) ? dynamicQuestions : fallbackQuestions;

  if (!activeChapterData) return null;

  const triggerCompletion = async () => {
    const newStatus = 'completed';
    setActiveChapterData(prev => ({ ...prev, progress_pct: 100, status: newStatus }));
    try {
      await authFetch('/api/chapters/update-progress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profile_id: currentProfileId,
          grade: currentGrade,
          subject: selectedSubject || '数学',
          chapter_id: activeChapterData.id,
          status: newStatus,
          progress_pct: 100
        })
      });
      window.dispatchEvent(new Event('refreshChapters'));
    } catch (err) {
      console.error('Failed to sync progress:', err);
    }

    if (!isAnimating) {
      setIsAnimating(true);
      confetti({
        particleCount: 160,
        spread: 80,
        origin: { y: 0.6 },
        zIndex: 9999
      });
      const tid = setTimeout(() => {
        setIsAnimating(false);
      }, 3000);
      confettiTimersRef.current.push(tid);
    }

    const chapterName = activeChapterData ? activeChapterData.name : '该章节';
    const text = `🏆 我已成功通过《${chapterName}》的3道核心通关检测题，正式达成 100% 单元通关！请名师为我颁发单元通关星章并给予鼓励评价！`;
    onSubmit(null, text);
  };

  const handleStepClick = async (step) => {
    if (step.pct === 100) {
      // 🏆 门禁检查：如果已经通关，直接展示庆祝或提示；若未通关，必须先过关测评
      if (activeChapterData.progress_pct === 100 && activeChapterData.status === 'completed') {
        triggerCompletion();
        return;
      }
      // 弹出 3 题通关测评门禁，并向后端按当前年级/章节请求动态真题
      setSelectedAnswers({});
      setMasterySubmitted(false);
      setMasteryScore(0);
      setShowMasteryModal(true);
      if (authFetch && !dynamicQuestions) {
        setQuizLoading(true);
        authFetch('/api/chapters/quiz', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            grade: currentGrade,
            subject: selectedSubject || '数学',
            chapter_title: activeChapterData.name
          })
        })
          .then(r => (r.ok ? r.json() : null))
          .then(d => {
            if (d?.success && Array.isArray(d.questions) && d.questions.length >= 2) {
              const letters = ['A', 'B', 'C', 'D'];
              setSelectedAnswers({});
              setDynamicQuestions(d.questions.map((q, i) => ({
                id: q.id || (i + 1),
                question: q.question,
                options: q.options.map((o, oi) => /^[A-D][.、\s]/.test(o) ? o : `${letters[oi] || ''}. ${o}`),
                correct: typeof q.correctIdx === 'number' ? q.correctIdx : 0,
                explanation: q.explanation || q.hint || '紧扣本单元核心概念即可得出正解。'
              })));
            }
          })
          .catch(() => {})
          .finally(() => setQuizLoading(false));
      }
      return;
    }

    const newStatus = 'in_progress';
    setActiveChapterData(prev => ({ ...prev, progress_pct: step.pct, status: newStatus }));
    authFetch('/api/chapters/update-progress', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        profile_id: currentProfileId,
        grade: currentGrade,
        subject: selectedSubject || '数学',
        chapter_id: activeChapterData.id,
        status: newStatus,
        progress_pct: step.pct
      })
    }).then(() => {
      window.dispatchEvent(new Event('refreshChapters'));
    }).catch(err => console.error('Failed to sync progress:', err));

    let text = '';
    const chapterName = activeChapterData ? activeChapterData.name : '该章节';
    if (step.pct === 25) text = `针对章节《${chapterName}》，我准备好开始第一关【${step.pct}% 新知导读与热身】了！`;
    if (step.pct === 50) text = `进入第二关【${step.pct}% 概念挑战】！请给我出道关于《${chapterName}》的互动练习题吧。`;
    if (step.pct === 75) text = `进入第三关【${step.pct}% 脑图巩固】！请用Markdown代码块给我画个《${chapterName}》的核心思维导图。`;
    onSubmit(null, text);
  };

  const handleOptionSelect = (qId, optIdx) => {
    if (masterySubmitted) return;
    setSelectedAnswers(prev => ({ ...prev, [qId]: optIdx }));
  };

  const handleSubmitMasteryTest = () => {
    let score = 0;
    questions.forEach(q => {
      if (selectedAnswers[q.id] === q.correct) {
        score += 1;
      }
    });
    setMasteryScore(score);
    setMasterySubmitted(true);

    if (score >= 2) {
      // 达到合格门槛（2/3），通过通关门禁！
      if (masteryCompleteTimerRef.current) clearTimeout(masteryCompleteTimerRef.current);
      masteryCompleteTimerRef.current = setTimeout(() => {
        masteryCompleteTimerRef.current = null;
        setShowMasteryModal(false);
        triggerCompletion();
      }, 1500);
    }
  };

  return (
    <>
      <div className="chapter-stepper-bar glass-panel animate-fade-in" style={{
        position: 'relative',
        flexShrink: 0,
        width: 'calc(100% - 24px)',
        maxWidth: '860px',
        margin: '6px auto',
        zIndex: 12,
        padding: '8px 12px',
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: '8px',
        background: 'rgba(15, 23, 42, 0.88)',
        backdropFilter: 'blur(12px)',
        border: '1px solid rgba(139, 92, 246, 0.35)',
        borderRadius: '12px',
        boxShadow: '0 4px 16px rgba(0,0,0,0.35)',
        boxSizing: 'border-box'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', minWidth: 0, flex: '1 1 200px' }}>
          <div style={{ color: '#e2e8f0', fontSize: '13px', fontWeight: 'bold', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            📍 当前探索: 《{activeChapterData.name}》
          </div>
          <button
            type="button"
            onClick={() => setActiveChapterData(null)}
            aria-label="关闭当前探索条"
            title="退出当前章节探索"
            style={{ background: 'rgba(148,163,184,0.16)', border: 'none', borderRadius: '8px', width: '32px', height: '32px', color: '#cbd5e1', cursor: 'pointer', flexShrink: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
          >
            ✕
          </button>
        </div>
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
          {[{ pct: 25, label: '⛳ 导学' }, { pct: 50, label: '⚔️ 挑战' }, { pct: 75, label: '📝 脑图' }, { pct: 100, label: '🏆 通关' }].map(step => {
            const isActive = (activeChapterData.progress_pct || 0) >= step.pct;
            return (
              <button
                key={step.pct}
                type="button"
                onClick={() => handleStepClick(step)}
                disabled={isAnimating}
                style={{
                  padding: '5px 10px', borderRadius: '16px', fontSize: '12px', whiteSpace: 'nowrap',
                  background: isActive ? 'linear-gradient(135deg, #3b82f6, #8b5cf6)' : 'rgba(255,255,255,0.1)',
                  color: isActive ? '#fff' : '#94a3b8', border: 'none', cursor: isAnimating ? 'not-allowed' : 'pointer',
                  boxShadow: isActive ? '0 0 10px rgba(139, 92, 246, 0.45)' : 'none',
                  opacity: isAnimating ? 0.6 : 1
                }}
              >
                {step.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 🏆 通关核心门禁检测弹窗 */}
      {showMasteryModal && (
        <div role="dialog" aria-modal="true" aria-label="章节通关测评" style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(15, 23, 42, 0.88)', backdropFilter: 'blur(10px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          zIndex: 'var(--z-modal, 2000)', padding: '12px', boxSizing: 'border-box'
        }}>
          <div className="mastery-quiz-modal-card" style={{
            background: '#1e293b', border: '1px solid rgba(139, 92, 246, 0.4)',
            borderRadius: '20px', width: '100%', maxWidth: '640px', maxHeight: '90dvh',
            display: 'flex', flexDirection: 'column', overflow: 'hidden',
            boxShadow: '0 20px 50px rgba(0,0,0,0.6)'
          }}>
            {/* Header */}
            <div style={{
              padding: '16px 20px', background: 'linear-gradient(135deg, rgba(59, 130, 246, 0.2), rgba(139, 92, 246, 0.25))',
              borderBottom: '1px solid rgba(139, 92, 246, 0.3)', display: 'flex', justifyContent: 'space-between', alignItems: 'center'
            }}>
              <div>
                <h3 style={{ margin: 0, color: '#f8fafc', fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span>🏆 单元通关测评</span>
                  <span style={{ fontSize: '0.85rem', color: '#a78bfa' }}>《{activeChapterData.name}》</span>
                </h3>
                <p style={{ margin: '4px 0 0', color: '#94a3b8', fontSize: '0.78rem' }}>
                  {(parseInt(String(currentGrade || '7').replace(/\D/g, ''), 10) || 7) <= 3
                    ? '答对 2 道小闯关题，就能点亮本单元通关小金星啦 🌟'
                    : '答对 2 题及以上即可点亮本单元通关金星，扎实检验掌握度！'}
                </p>
              </div>
              <button
                onClick={() => setShowMasteryModal(false)}
                style={{ background: 'transparent', border: 'none', color: '#94a3b8', fontSize: '1.2rem', cursor: 'pointer', flexShrink: 0 }}
              >
                ✕
              </button>
            </div>

            {/* Questions Body */}
            <div style={{ padding: '20px', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '18px' }}>
              {quizLoading ? (
                <div style={{ textAlign: 'center', padding: '28px 16px', fontSize: '0.88rem', color: '#93c5fd', background: 'rgba(59,130,246,0.1)', borderRadius: '12px', lineHeight: 1.7 }}>
                  ⏳ 正在结合当前年级与章节《{activeChapterData.name}》动态生成专属通关测评题，请稍候...
                </div>
              ) : questions.map((q, idx) => {
                const userChoice = selectedAnswers[q.id];
                const isCorrect = userChoice === q.correct;
                const isLowerPrimaryGrade = (parseInt(String(currentGrade || '7').replace(/\D/g, ''), 10) || 7) <= 3;
                return (
                  <div key={q.id} style={{
                    background: 'rgba(255, 255, 255, 0.03)', borderRadius: '12px',
                    border: '1px solid rgba(255, 255, 255, 0.08)', padding: '14px'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '8px', color: '#e2e8f0', fontSize: '0.92rem', fontWeight: 600, marginBottom: '10px' }}>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <span style={{ color: '#818cf8', marginRight: '6px' }}>第 {idx + 1} 题:</span>
                        {renderQuizMath(q.question)}
                      </div>
                      {isLowerPrimaryGrade && (
                        <button
                          type="button"
                          onClick={() => playTTS(`${q.question}。${(q.options || []).join('。')}`, currentGrade)}
                          title="点击语音读题"
                          style={{
                            flexShrink: 0,
                            padding: '3px 8px',
                            borderRadius: '10px',
                            border: '1px solid rgba(96, 165, 250, 0.45)',
                            background: 'rgba(59, 130, 246, 0.16)',
                            color: '#93c5fd',
                            fontSize: '0.74rem',
                            cursor: 'pointer',
                            whiteSpace: 'nowrap'
                          }}
                        >
                          🔊 读题
                        </button>
                      )}
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {q.options.map((opt, optIdx) => {
                        const isSelected = userChoice === optIdx;
                        let optBg = 'rgba(255, 255, 255, 0.05)';
                        let optBorder = 'rgba(255, 255, 255, 0.1)';
                        let optColor = '#cbd5e1';

                        if (isSelected) {
                          optBg = 'rgba(99, 102, 241, 0.25)';
                          optBorder = '#6366f1';
                          optColor = '#fff';
                        }
                        if (masterySubmitted) {
                          if (optIdx === q.correct) {
                            optBg = 'rgba(16, 185, 129, 0.25)';
                            optBorder = '#10b981';
                            optColor = '#34d399';
                          } else if (isSelected && !isCorrect) {
                            optBg = 'rgba(239, 68, 68, 0.25)';
                            optBorder = '#ef4444';
                            optColor = '#f87171';
                          }
                        }

                        return (
                          <div
                            key={optIdx}
                            role="button"
                            tabIndex={masterySubmitted ? -1 : 0}
                            aria-pressed={isSelected}
                            className={isSelected ? 'eink-active' : ''}
                            onClick={() => handleOptionSelect(q.id, optIdx)}
                            onKeyDown={(e) => {
                              if (e.nativeEvent?.isComposing || e.keyCode === 229) return;
                              if ((e.key === 'Enter' || e.key === ' ') && !masterySubmitted) {
                                e.preventDefault();
                                handleOptionSelect(q.id, optIdx);
                              }
                            }}
                            style={{
                              padding: '10px 14px', borderRadius: '8px', cursor: masterySubmitted ? 'default' : 'pointer',
                              background: optBg, border: `1px solid ${optBorder}`, color: optColor,
                              fontSize: '0.85rem', transition: 'all 0.15s ease'
                            }}
                          >
                            {renderQuizMath(opt)}
                          </div>
                        );
                      })}
                    </div>
                    {masterySubmitted && (
                      <div style={{
                        marginTop: '10px', padding: '8px 12px', borderRadius: '8px',
                        background: isCorrect ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                        fontSize: '0.78rem', color: isCorrect ? '#34d399' : '#fca5a5', lineHeight: 1.5
                      }}>
                        {isCorrect ? '✅ 回答正确！' : '❌ 答案不正确。'}
                        <div style={{ color: '#94a3b8', marginTop: '2px' }}>💡 题眼解析：{renderQuizMath(q.explanation)}</div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Footer */}
            <div style={{
              padding: '14px 20px', background: 'rgba(15, 23, 42, 0.6)',
              borderTop: '1px solid rgba(255, 255, 255, 0.08)', display: 'flex',
              justifyContent: 'space-between', alignItems: 'center'
            }}>
              <div>
                {masterySubmitted && (
                  <span style={{
                    fontSize: '0.9rem', fontWeight: 'bold',
                    color: masteryScore >= 2 ? '#34d399' : '#f87171'
                  }}>
                    {masteryScore >= 2 ? `🎉 答对 ${masteryScore}/3 题，通关成功！正在颁发奖章...` : `⚠️ 答对 ${masteryScore}/3 题，未达通关标准 (需至少2题正确)`}
                  </span>
                )}
                {!masterySubmitted && (
                  <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
                    已完成 {Object.keys(selectedAnswers).length} / 3 题
                  </span>
                )}
              </div>
              <div style={{ display: 'flex', gap: '10px' }}>
                {!masterySubmitted ? (
                  <button
                    onClick={handleSubmitMasteryTest}
                    disabled={Object.keys(selectedAnswers).length < 3}
                    style={{
                      padding: '8px 20px', borderRadius: '8px',
                      background: Object.keys(selectedAnswers).length === 3 ? 'linear-gradient(135deg, #10b981, #059669)' : '#334155',
                      color: '#ffffff', border: 'none', fontWeight: 'bold', fontSize: '0.88rem',
                      cursor: Object.keys(selectedAnswers).length === 3 ? 'pointer' : 'not-allowed',
                      opacity: Object.keys(selectedAnswers).length === 3 ? 1 : 0.6
                    }}
                  >
                    提交通关检测
                  </button>
                ) : masteryScore < 2 ? (
                  <button
                    onClick={() => {
                      setSelectedAnswers({});
                      setMasterySubmitted(false);
                      setMasteryScore(0);
                    }}
                    style={{
                      padding: '8px 20px', borderRadius: '8px',
                      background: 'linear-gradient(135deg, #3b82f6, #2563eb)',
                      color: '#ffffff', border: 'none', fontWeight: 'bold', fontSize: '0.88rem',
                      cursor: 'pointer'
                    }}
                  >
                    🔄 重新挑战
                  </button>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
