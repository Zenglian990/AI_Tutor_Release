import React, { useState, useMemo } from 'react';
import katex from 'katex';
import useModalBehavior from '../hooks/useModalBehavior';

/**
 * FormulaHandbookModal
 * 中考数理化必备公式与定理速查宝典 (离线秒开 · 0 Token 消耗 · 零网络延迟)
 * 专为中小学生尤其是 7-9 年级攻坚冲刺设计
 */

function FormulaDisplay({ formula }) {
  const normalizedPlain = useMemo(() => {
    if (!formula) return '';
    // 仅把独立转义换行符 \n（其后不跟英文字母）转为换行，绝不误伤 \ne、\nu、\nabla 等 LaTeX 指令！
    return String(formula)
      .replace(/(^|[^\\])\\n(?![a-zA-Z])/g, '$1\n')
      .replace(/^\\text\{([\s\S]*)\}$/, '$1')
      .replace(/\\text\{([^}]*)\}/g, '$1')
      .trim();
  }, [formula]);

  const renderedHtml = useMemo(() => {
    if (!formula) return null;
    if (formula.includes('\n') || /(^|[^\\])\\n(?![a-zA-Z])/.test(formula)) return null;
    const chineseChars = (formula.match(/[\u4e00-\u9fa5]/g) || []).length;
    if (chineseChars > 0 && chineseChars / formula.length > 0.35) {
      return null;
    }
    const hasMath = /\\[a-zA-Z]+|\^|_|=|<|>|\+|-|\/|\*/.test(formula);
    if (!hasMath) return null;
    try {
      return katex.renderToString(formula, {
        displayMode: true,
        throwOnError: false,
        strict: false
      });
    } catch {
      return null;
    }
  }, [formula]);

  if (renderedHtml) {
    return (
      <div
        className="formula-katex-box"
        dangerouslySetInnerHTML={{ __html: renderedHtml }}
        style={{
          fontSize: '1.05rem',
          color: 'var(--text-primary, #f8fafc)',
          background: 'rgba(15, 23, 42, 0.35)',
          padding: '8px 14px',
          borderRadius: '10px',
          margin: '4px 0',
          overflowX: 'auto',
          WebkitOverflowScrolling: 'touch',
          textAlign: 'center',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '44px'
        }}
      />
    );
  }

  return (
    <div
      className="formula-plain-box"
      style={{
        fontSize: '0.92rem',
        color: '#fde047',
        background: 'rgba(15, 23, 42, 0.35)',
        padding: '8px 12px',
        borderRadius: '10px',
        margin: '4px 0',
        whiteSpace: 'pre-wrap',
        lineHeight: 1.65,
        fontWeight: 600
      }}
    >
      {normalizedPlain}
    </div>
  );
}

const FORMULA_DATABASE = {
  math: [
    {
      stage: 'primary',
      category: '📏 小学平面与立体图形周长·面积·体积',
      items: [
        { name: '长方形周长与面积', formula: 'C = 2(a + b), \\quad S = a \\times b', desc: 'a 为长，b 为宽；围一圈算周长，铺地面算面积' },
        { name: '正方形周长与面积', formula: 'C = 4a, \\quad S = a^2', desc: '四条边都相等，面积等于边长乘边长' },
        { name: '三角形面积公式', formula: 'S = \\frac{1}{2} a h', desc: '底乘高再除以 2，千万别漏掉除以 2！' },
        { name: '梯形面积公式', formula: 'S = \\frac{(a + b) h}{2}', desc: '（上底 + 下底）× 高 ÷ 2' },
        { name: '圆的周长与面积', formula: 'C = 2\\pi r = \\pi d, \\quad S = \\pi r^2', desc: '小学通常取 π ≈ 3.14' },
        { name: '长方体与正方体体积', formula: 'V_{\\text{长}} = a b h, \\quad V_{\\text{正}} = a^3', desc: '底面积 × 高' }
      ]
    },
    {
      stage: 'primary',
      category: '🚀 小学经典应用题数量关系',
      items: [
        { name: '行程问题核心公式', formula: 's = v \\times t', desc: '路程 = 速度 × 时间；相遇路程 = 速度和 × 相遇时间' },
        { name: '总价与单价关系', formula: '\\text{总价} = \\text{单价} \\times \\text{数量}', desc: '购物预算与比较方案最常用' },
        { name: '运算定律（结合律与分配律）', formula: '(a + b) \\times c = a \\times c + b \\times c', desc: '巧算神器：125×8=1000，25×4=100' },
        { name: '常用单位换算', formula: '1\\text{千米} = 1000\\text{米}, \\; 1\\text{小时} = 60\\text{分}, \\; 1\\text{千克} = 1000\\text{克}', desc: '大单位化小单位乘进率，小化大除以进率' }
      ]
    },
    {
      stage: 'middle',
      category: '🔢 初一/初二代数基础与乘法公式',
      items: [
        { name: '绝对值与相反数性质', formula: '|a| = \\begin{cases} a & (a \\ge 0) \\\\ -a & (a < 0) \\end{cases}, \\quad |a| \\ge 0', desc: '非负性：几个非负数之和为 0，则每一项均为 0' },
        { name: '幂的运算四大法则', formula: 'a^m \\cdot a^n = a^{m+n}, \\; (a^m)^n = a^{mn}, \\; (ab)^n = a^n b^n, \\; a^m \\div a^n = a^{m-n}', desc: '初一初二整式乘除计算最高频易错点' },
        { name: '平行线判定与性质', formula: '同位角相等 / 内错角相等 / 同旁内角互补 \\iff 两直线平行', desc: '七年级下册几何证明核心依据' },
        { name: '平方差公式', formula: '(a + b)(a - b) = a^2 - b^2', desc: '两数和与差之积等于平方差' },
        { name: '完全平方公式', formula: '(a \\pm b)^2 = a^2 \\pm 2ab + b^2', desc: '首平方尾平方，二倍乘积放中央' },
        { name: '一元二次方程求根公式', formula: 'x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a} \\quad (b^2 - 4ac \\ge 0)', desc: '标准式 ax^2 + bx + c = 0 的通用解' },
        { name: '韦达定理 (根与系数关系)', formula: 'x_1 + x_2 = -\\frac{b}{a}, \\quad x_1 x_2 = \\frac{c}{a}', desc: '两根之和与两根之积' },
        { name: '立方和与立方差公式', formula: 'a^3 \\pm b^3 = (a \\pm b)(a^2 \\mp ab + b^2)', desc: '因式分解与化简常用' }
      ]
    },
    {
      stage: 'middle',
      category: '📈 函数模型与图象',
      items: [
        { name: '一次函数斜截式', formula: 'y = kx + b \\quad (k \\ne 0)', desc: 'k决定方向，b为y轴截距' },
        { name: '反比例函数', formula: 'y = \\frac{k}{x} \\iff xy = k \\quad (k \\ne 0)', desc: '图象为双曲线，矩形面积为|k|' },
        { name: '二次函数一般式', formula: 'y = ax^2 + bx + c \\quad (a \\ne 0)', desc: '开口由a决定，与y轴交点为(0,c)' },
        { name: '二次函数顶点坐标', formula: '\\left(-\\frac{b}{2a}, \\; \\frac{4ac - b^2}{4a}\\right)', desc: '最值点坐标' },
        { name: '二次函数对称轴', formula: 'x = -\\frac{b}{2a}', desc: '抛物线对称轴方程' },
        { name: '二次函数顶点式', formula: 'y = a(x - h)^2 + k', desc: '顶点为(h, k)，对称轴为x=h' }
      ]
    },
    {
      stage: 'middle',
      category: '📐 几何定理与全等相似',
      items: [
        { name: '勾股定理', formula: 'a^2 + b^2 = c^2 \\quad (\\angle C = 90^\\circ)', desc: '常用勾股数: (3,4,5), (5,12,13), (7,24,25), (8,15,17)' },
        { name: '全等三角形5大判定', formula: 'SSS, \\; SAS, \\; ASA, \\; AAS, \\; HL \\text{(仅直角)}', desc: '注意：SSA和AAA不能判定全等' },
        { name: '相似三角形3大判定', formula: '两角对应相等 / 两边成比例且夹角相等 / 三边对应成比例', desc: '相似比的平方等于面积比' },
        { name: '角平分线性质', formula: '角平分线上的点到角两边的距离相等', desc: '到角两边距离相等的点在角平分线上' },
        { name: '线段垂直平分线', formula: '垂直平分线上的点到线段两端点距离相等', desc: '常用于倍长中线与对称轴构造' }
      ]
    },
    {
      stage: 'middle',
      category: '⭕ 圆的性质与面积公式',
      items: [
        { name: '垂径定理', formula: 'r^2 = d^2 + \\left(\\frac{l}{2}\\right)^2', desc: '垂直于弦的直径平分弦及所对弧，常构造Rt△: r² = d² + (l/2)²' },
        { name: '圆周角与圆心角', formula: '\\angle \\text{圆心角} = 2 \\angle \\text{圆周角}', desc: '同弧所对圆心角等于圆周角的2倍，直径所对圆周角是直角 (90°)' },
        { name: '弧长公式', formula: 'l = \\frac{n\\pi r}{180}', desc: 'n为圆心角度数，r为半径' },
        { name: '扇形面积公式', formula: 'S = \\frac{n\\pi r^2}{360} = \\frac{1}{2}lr', desc: '利用弧长l或圆心角n快速求扇形面积' }
      ]
    },
    {
      stage: 'middle',
      category: '📊 特殊角三角函数值速查',
      items: [
        { name: '30° 特殊角', formula: '\\sin 30^\\circ = \\frac{1}{2}, \\; \\cos 30^\\circ = \\frac{\\sqrt{3}}{2}, \\; \\tan 30^\\circ = \\frac{\\sqrt{3}}{3}', desc: '1:√3:2 直角三角形' },
        { name: '45° 特殊角', formula: '\\sin 45^\\circ = \\frac{\\sqrt{2}}{2}, \\; \\cos 45^\\circ = \\frac{\\sqrt{2}}{2}, \\; \\tan 45^\\circ = 1', desc: '等腰直角三角形 1:1:√2' },
        { name: '60° 特殊角', formula: '\\sin 60^\\circ = \\frac{\\sqrt{3}}{2}, \\; \\cos 60^\\circ = \\frac{1}{2}, \\; \\tan 60^\\circ = \\sqrt{3}', desc: '30°-60°-90° 对偶三角比' }
      ]
    },
    {
      stage: 'high',
      category: '🚀 高一必修核心：指对数、三角恒等与平面向量复数',
      items: [
        { name: '对数运算法则与换底公式', formula: '\\log_a(MN) = \\log_a M + \\log_a N, \\quad \\log_a b = \\frac{\\log_c b}{\\log_c a}', desc: '高一必修一高频：注意真数大于 0，底数 a > 0 且 a ≠ 1' },
        { name: '同角三角函数基本关系', formula: '\\sin^2\\alpha + \\cos^2\\alpha = 1, \\quad \\tan\\alpha = \\frac{\\sin\\alpha}{\\cos\\alpha}', desc: '知一求二必备，结合象限符号定正负' },
        { name: '两角和差与二倍角公式', formula: '\\sin(\\alpha\\pm\\beta)=\\sin\\alpha\\cos\\beta\\pm\\cos\\alpha\\sin\\beta, \\; \\sin 2\\alpha = 2\\sin\\alpha\\cos\\alpha, \\; \\cos 2\\alpha = \\cos^2\\alpha - \\sin^2\\alpha', desc: '辅助角公式 a·sinx + b·cosx = √(a²+b²)sin(x+φ)' },
        { name: '平面向量数量积与复数模', formula: '\\vec{a}\\cdot\\vec{b} = x_1 x_2 + y_1 y_2 = |\\vec{a}||\\vec{b}|\\cos\\theta, \\quad |a + bi| = \\sqrt{a^2 + b^2}', desc: '垂直充要条件：x1x2 + y1y2 = 0；平行：x1y2 - x2y1 = 0' }
      ]
    },
    {
      stage: 'high',
      category: '📐 高中立体几何与空间向量',
      items: [
        { name: '空间向量数量积与夹角', formula: '\\cos \\theta = \\frac{\\vec{a} \\cdot \\vec{b}}{|\\vec{a}||\\vec{b}|}', desc: '空间向量求解夹角与垂直的核心判定公式' },
        { name: '平面法向量求解方程组', formula: '\\vec{n} \\cdot \\overrightarrow{AB} = 0, \\quad \\vec{n} \\cdot \\overrightarrow{AC} = 0', desc: '设法向量坐标 (x,y,z)，联立两不共线基底向量解方程' },
        { name: '点到平面距离公式', formula: 'd = \\frac{|\\overrightarrow{AB} \\cdot \\vec{n}|}{|\\vec{n}|}', desc: 'AB为平面外一点到平面内任意点的向量，n为法向量' },
        { name: '二面角向量求解公式', formula: '|\\cos \\theta| = \\frac{|\\vec{n}_1 \\cdot \\vec{n}_2|}{|\\vec{n}_1||\\vec{n}_2|}', desc: '两半平面法向量夹角对应二面角大小（注意观察锐钝）' }
      ]
    },
    {
      stage: 'high',
      category: '📈 高中导数核心工具箱',
      items: [
        { name: '基本初等函数求导表', formula: "(x^n)' = nx^{n-1}, \\; (e^x)' = e^x, \\; (\\ln x)' = \\frac{1}{x}, \\; (\\sin x)' = \\cos x", desc: '高考导数大题计算化简基石' },
        { name: '乘积与除法求导法则', formula: "(uv)' = u'v + uv', \\quad \\left(\\frac{u}{v}\\right)' = \\frac{u'v - uv'}{v^2}", desc: '复合求导与分式商函数求导必背' },
        { name: '曲线切线点斜式方程', formula: "y - f(x_0) = f'(x_0)(x - x_0)", desc: "f'(x0) 为切线斜率 k，(x0, f(x0)) 为切点" },
        { name: '极值点偏移对称构造', formula: 'F(x) = f(x) - f(2x_0 - x) \\quad (x < x_0)', desc: '构造差函数求导判断单调性，证明 x1 + x2 > 2x0' }
      ]
    },
    {
      stage: 'high',
      category: '📐 高中解三角形与基本不等式',
      items: [
        { name: '正弦定理与外接圆半径', formula: '\\frac{a}{\\sin A} = \\frac{b}{\\sin B} = \\frac{c}{\\sin C} = 2R', desc: '边角互化利器，S = (1/2)ab·sinC' },
        { name: '余弦定理', formula: 'a^2 = b^2 + c^2 - 2bc\\cos A, \\quad \\cos A = \\frac{b^2 + c^2 - a^2}{2bc}', desc: '已知两边夹角求第三边，或三边求夹角' },
        { name: '基本不等式（均值不等式链）', formula: '\\frac{2}{\\frac{1}{a}+\\frac{1}{b}} \\le \\sqrt{ab} \\le \\frac{a+b}{2} \\le \\sqrt{\\frac{a^2+b^2}{2}} \\quad (a>0,b>0)', desc: '一正、二定、三相等（a=b 时取等号）' }
      ]
    },
    {
      stage: 'high',
      category: '⭕ 高中解析几何圆锥曲线',
      items: [
        { name: '椭圆标准方程与性质', formula: '\\frac{x^2}{a^2} + \\frac{y^2}{b^2} = 1 \\; (a > b > 0), \\quad c^2 = a^2 - b^2, \\quad e = \\frac{c}{a}', desc: '焦点在x轴，离心率 0 < e < 1，通径为 2b²/a' },
        { name: '双曲线标准方程与渐近线', formula: '\\frac{x^2}{a^2} - \\frac{y^2}{b^2} = 1 \\; (a > 0, b > 0), \\quad c^2 = a^2 + b^2, \\quad y = \\pm \\frac{b}{a}x', desc: '渐近线方程 y = ±(b/a)x，离心率 e > 1' },
        { name: '抛物线标准方程与准线', formula: 'y^2 = 2px \\quad (p > 0), \\quad \\text{准线 } x = -\\frac{p}{2}', desc: '焦点 (p/2, 0)，焦半径公式 |PF| = x + p/2' },
        { name: '弦长通用斜率公式', formula: 'L = \\sqrt{1 + k^2}|x_1 - x_2| = \\sqrt{1 + k^2}\\sqrt{(x_1+x_2)^2 - 4x_1x_2}', desc: '直线与圆锥曲线联立韦达定理直接代入' }
      ]
    },
    {
      stage: 'high',
      category: '🔢 高中数列与二项式定理',
      items: [
        { name: '等差数列通项与求和', formula: 'a_n = a_1 + (n - 1)d, \\quad S_n = \\frac{n(a_1 + a_n)}{2} = na_1 + \\frac{n(n - 1)}{2}d', desc: '等差中项 2an = an-1 + an+1' },
        { name: '等比数列通项与求和（分 q=1 与 q≠1）', formula: 'S_n = \\begin{cases} na_1 & (q = 1) \\\\ \\frac{a_1(1 - q^n)}{1 - q} & (q \\ne 1) \\end{cases}', desc: '讨论公比 q 千万不要漏掉 q = 1 的特殊情况！' },
        { name: '二项式展开通项公式', formula: 'T_{r+1} = C_n^r a^{n - r} b^r', desc: '(a+b)^n 的第 r+1 项，快速求特定幂次系数与常数项' }
      ]
    }
  ],
  physics: [
    {
      stage: 'middle',
      category: '🏎️ 力学运动与密度',
      items: [
        { name: '速度公式', formula: 'v = \\frac{s}{t} \\iff s = vt, \\; t = \\frac{s}{v}', desc: '1 m/s = 3.6 km/h' },
        { name: '密度公式', formula: '\\rho = \\frac{m}{V} \\iff m = \\rho V, \\; V = \\frac{m}{\\rho}', desc: '水的密度: 1.0 × 10³ kg/m³ = 1 g/cm³' },
        { name: '重力公式', formula: 'G = mg \\quad (g \\approx 9.8 \\text{ N/kg} \\text{ 或 } 10 \\text{ N/kg})', desc: '方向竖直向下，作用点在重心' },
        { name: '固体压强', formula: 'p = \\frac{F}{S}', desc: '单位: Pa (帕斯卡), 1 Pa = 1 N/m²' },
        { name: '液体压强', formula: 'p = \\rho g h', desc: 'h为深度(自由液面到该处的竖直距离)' },
        { name: '杠杆平衡条件', formula: 'F_1 l_1 = F_2 l_2', desc: '动力 × 动力臂 = 阻力 × 阻力臂' },
        { name: '机械功与功率', formula: 'W = Fs, \\quad P = \\frac{W}{t} = Fv', desc: '做功两要素：力和沿力的方向移动的距离' },
        { name: '机械效率', formula: '\\eta = \\frac{W_\\text{有}}{W_\\text{总}} \\times 100\\%', desc: 'W总 = W有 + W额' }
      ]
    },
    {
      stage: 'middle',
      category: '🌊 浮力四大计算核心法',
      items: [
        { name: '称重法', formula: 'F_\\text{浮} = G - F\'', desc: '物体重力减去在液体中弹簧测力计拉力' },
        { name: '阿基米德原理', formula: 'F_\\text{浮} = G_\\text{排} = \\rho_\\text{液} g V_\\text{排}', desc: '浮力大小等于物体排开液体受到的重力' },
        { name: '二力平衡法 (漂浮/悬浮)', formula: 'F_\\text{浮} = G_\\text{物}', desc: '物体静止在液面或悬浮在液体中' },
        { name: '压力差法', formula: 'F_\\text{浮} = F_\\text{向上} - F_\\text{向下}', desc: '上下表面受到的液体压力差' }
      ]
    },
    {
      stage: 'middle',
      category: '⚡ 电学三大定律与电功率',
      items: [
        { name: '欧姆定律', formula: 'I = \\frac{U}{R} \\iff U = IR, \\; R = \\frac{U}{I}', desc: '导体中的电流与导体两端电压成正比，与电阻成反比' },
        { name: '串联电路规律', formula: 'I = I_1 = I_2, \\; U = U_1 + U_2, \\; R = R_1 + R_2', desc: '串联分压: U1/U2 = R1/R2' },
        { name: '并联电路规律', formula: 'U = U_1 = U_2, \\; I = I_1 + I_2, \\; \\frac{1}{R} = \\frac{1}{R_1} + \\frac{1}{R_2}', desc: '并联总阻: R = (R1·R2)/(R1+R2)，并联分流: I1/I2 = R2/R1' },
        { name: '电功公式', formula: 'W = UIt = Pt = I^2 Rt = \\frac{U^2}{R}t', desc: '单位: 焦耳(J)，1度 = 1 kW·h = 3.6 × 10⁶ J' },
        { name: '电功率四件套', formula: 'P = \\frac{W}{t} = UI = I^2 R = \\frac{U^2}{R}', desc: '纯电阻电路中均可互相代换推导' },
        { name: '焦耳定律', formula: 'Q = I^2 Rt', desc: '电流通过导体产生的热量与电流平方成正比' }
      ]
    },
    {
      stage: 'high',
      category: '🚀 高一必修一/二：匀变速运动、牛顿定律与平抛圆周',
      items: [
        { name: '匀变速直线运动四大基本公式', formula: 'v = v_0 + at, \\; x = v_0 t + \\frac{1}{2}at^2, \\; v^2 - v_0^2 = 2ax, \\; \\bar{v} = \\frac{v_0 + v}{2}', desc: '逐差法推论：Δx = aT²（纸带测加速度必考）' },
        { name: '牛顿第二定律与摩擦力', formula: 'F_{\\text{合}} = ma, \\quad f = \\mu F_N', desc: '矢量性、瞬时性与独立性，先画受力图再正交分解' },
        { name: '平抛运动与匀速圆周运动', formula: 'x = v_0 t, \\; y = \\frac{1}{2}gt^2, \\quad a_n = \\frac{v^2}{r} = \\omega^2 r', desc: '平抛速度偏角正切等于位移偏角正切的 2 倍：tanθ = 2tanα' }
      ]
    },
    {
      stage: 'high',
      category: '🪐 高中万有引力与天体运动',
      items: [
        { name: '万有引力充当向心力', formula: 'G\\frac{Mm}{r^2} = m\\frac{v^2}{r} = m\\omega^2 r = m\\frac{4\\pi^2}{T^2}r', desc: '核心规律：高轨低速大周期，轨道半径r决定一切参量' },
        { name: '黄金代换公式', formula: 'GM = gR^2', desc: '天体表面重力近似等于万有引力，消去天体质量M的利器' },
        { name: '第一宇宙速度', formula: 'v_1 = \\sqrt{\\frac{GM}{R}} = \\sqrt{gR} \\approx 7.9 \\text{ km/s}', desc: '近地卫星最大环绕速度，也是发射卫星的最小发射速度' }
      ]
    },
    {
      stage: 'high',
      category: '⚡ 高中动量守恒与动能定理',
      items: [
        { name: '动量定理', formula: 'I = F\\Delta t = \\Delta p = mv_2 - mv_1', desc: '合外力的冲量等于系统动量的变化量（注意矢量性）' },
        { name: '动量守恒定律', formula: "m_1 v_1 + m_2 v_2 = m_1 v_1' + m_2 v_2'", desc: '系统不受外力或合外力为零时，系统总动量保持不变' },
        { name: '动能定理', formula: 'W_\\text{合} = \\Delta E_k = \\frac{1}{2}mv_2^2 - \\frac{1}{2}mv_1^2', desc: '所有外力做功的代数和等于物体动能的增量' }
      ]
    },
    {
      stage: 'high',
      category: '🧲 高中洛伦兹力、电场偏转与电磁感应',
      items: [
        { name: '洛伦兹力与带电粒子圆周运动', formula: 'f_{\\text{洛}} = qvB\\sin\\theta, \\quad R = \\frac{mv}{qB}, \\quad T = \\frac{2\\pi m}{qB}', desc: '左手定则判方向（四指指向正电荷运动方向）；洛伦兹力永不做功，周期 T 与速度无关' },
        { name: '安培力与磁场磁感应强度', formula: 'F_{\\text{安}} = BIL\\sin\\theta, \\quad B = \\frac{F}{IL}', desc: '通电导线在磁场中受力，垂直磁场时 F = BIL' },
        { name: '带电粒子在电场偏转位移', formula: 'y = \\frac{1}{2}at^2 = \\frac{qUL^2}{2mdv_0^2}', desc: '垂直电场匀速运动，沿电场做初速度为零的匀加速运动' },
        { name: '法拉第电磁感应定律', formula: 'E = n\\frac{\\Delta \\Phi}{\\Delta t}, \\quad E = BLv', desc: '穿过闭合回路磁通量变化产生感应电动势，导体棒切割磁感线' },
        { name: '安培力冲量与电量微元法', formula: 'I_A = B\\bar{I}L\\Delta t = BqL = \\Delta p', desc: '双导轨电磁感应综合大题求位移与电荷量的核心公式' },
        { name: '理想变压器变压变流比', formula: '\\frac{U_1}{U_2} = \\frac{n_1}{n_2}, \\quad \\frac{I_1}{I_2} = \\frac{n_2}{n_1}, \\quad P_1 = P_2', desc: '输入功率决定输出功率，副线圈负载决定原线圈电流' }
      ]
    }
  ],
  chemistry: [
    {
      stage: 'middle',
      category: '💎 化合价口诀顺口溜',
      items: [
        { name: '常见元素化合价顺口溜', formula: '一价氯氢钾钠银，二价氧钙钡镁锌；三铝四硅五价磷，二三铁二四碳；二四六硫都齐全，铜汞二价最常见；单质化合价为零。', desc: '化学式书写基础：正负化合价代数和为零' },
        { name: '常见原子团化合价', formula: '负一硝酸氢氧根 (NO₃⁻, OH⁻)，负二硫酸碳酸根 (SO₄²⁻, CO₃²⁻)，正一价的是铵根 (NH₄⁺)。', desc: '原子团参与反应时通常作为一个整体' }
      ]
    },
    {
      stage: 'middle',
      category: '🧲 金属活动性顺序表',
      items: [
        { name: '金属活动性由强到弱', formula: 'K \\; Ca \\; Na \\; Mg \\; Al \\quad Zn \\; Fe \\; Sn \\; Pb \\; (H) \\quad Cu \\; Hg \\; Ag \\; Pt \\; Au', desc: '谐音记忆：钾钙钠镁铝，锌铁锡铅氢，铜汞银铂金' },
        { name: '两大置换规律', formula: '1. 排在氢前面的金属能置换酸中的氢气\n2. 排在前面的金属能把后面的金属从其盐溶液中置换出来（K、Ca、Na 除外）', desc: '判断金属与酸、金属与盐溶液反应的唯一法则' }
      ]
    },
    {
      stage: 'middle',
      category: '🧪 初中常见沉淀与气体标志',
      items: [
        { name: '五大白色沉淀', formula: '\\text{BaSO}_4 \\downarrow, \\; \\text{AgCl} \\downarrow, \\; \\text{CaCO}_3 \\downarrow, \\; \\text{BaCO}_3 \\downarrow, \\; \\text{Mg(OH)}_2 \\downarrow', desc: '注：BaSO₄与AgCl不溶于稀硝酸！' },
        { name: '蓝色沉淀与红褐色沉淀', formula: '\\text{Cu(OH)}_2 \\downarrow \\;(\\text{蓝色}), \\quad \\text{Fe(OH)}_3 \\downarrow \\;(\\text{红褐色})', desc: '离子检验的核心特征沉淀' },
        { name: '常见气体生成标志', formula: '\\text{CO}_2 \\uparrow, \\quad \\text{H}_2 \\uparrow, \\quad \\text{O}_2 \\uparrow', desc: 'CO₂ 使澄清石灰水变浑浊；O₂ 使带火星木条复燃；反应物无气体时须标 ↑' }
      ]
    },
    {
      stage: 'high',
      category: '⚗️ 高一必修核心：物质的量、阿伏加德罗定律与氧化还原',
      items: [
        { name: '物质的量核心枢纽公式', formula: 'n = \\frac{m}{M} = \\frac{N}{N_A} = \\frac{V}{V_m}\\;(\\text{标况气体}) = c \\cdot V', desc: '标况 Vm ≈ 22.4 L/mol（仅限气体，水/乙醇/SO₃ 非气体不可套用）' },
        { name: '溶液稀释与阿伏加德罗定律', formula: 'c_1 V_1 = c_2 V_2, \\quad \\frac{p_1 V_1}{T_1 n_1} = \\frac{p_2 V_2}{T_2 n_2}', desc: '同温同压下，气体体积比等于物质的量比，密度比等于摩尔质量比' },
        { name: '氧化还原配平口诀', formula: '升失氧（还原剂）· 降得还（氧化剂），得失电子总数严格守恒', desc: '离子反应先守恒电子，再守恒电荷，最后守恒原子' }
      ]
    },
    {
      stage: 'high',
      category: '⚖️ 高中化学平衡常数 Kp',
      items: [
        { name: '物质的量核心枢纽公式', formula: 'n = \\frac{m}{M} = \\frac{N}{N_A} = \\frac{V}{V_m}\\;(\\text{标况气体}) = c \\cdot V', desc: '标况 Vm ≈ 22.4 L/mol（仅限气体，水/乙醇/SO₃ 非气体不可套用）' },
        { name: '平衡常数 K 与 Kp', formula: 'K = \\frac{c^c(\\text{C}) \\cdot c^d(\\text{D})}{c^a(\\text{A}) \\cdot c^b(\\text{B})}, \\quad K_p = \\frac{p^c(\\text{C}) \\cdot p^d(\\text{D})}{p^a(\\text{A}) \\cdot p^b(\\text{B})}', desc: 'K 只受温度影响；吸热反应升温 K 增大，放热反应升温 K 减小' },
        { name: '勒夏特列平衡移动原理', formula: '改变影响平衡的一个外界条件（浓度、压强、温度），化学平衡就向能够减弱这种改变的方向移动。', desc: '加压向气体分子数减小的方向移动，催化剂只加快反应速率、不改变平衡' }
      ]
    },
    {
      stage: 'high',
      category: '💧 高中溶液三大守恒与沉淀溶解 Ksp',
      items: [
        { name: '水的离子积常数', formula: 'K_w = c(\\text{H}^+) \\cdot c(\\text{OH}^-) = 1.0 \\times 10^{-14} \\; (25^\\circ\\text{C})', desc: '水是弱电解质，25℃纯水 c(H⁺)=c(OH⁻)=10⁻⁷ mol/L' },
        { name: '溶液三大守恒定律', formula: '1. 电荷守恒：阳离子正电荷总数 = 阴离子负电荷总数\n2. 物料守恒：某元素原始总量 = 溶液中各微粒形态之和\n3. 质子守恒：水电离出的 H⁺ 与 OH⁻ 在各微粒中得失平衡', desc: '比较溶液中微粒浓度大小与配平离子反应的王牌工具' },
        { name: '溶度积常数 Ksp 与沉淀转化', formula: 'K_{sp} = c^m(\\text{M}^{n+}) \\cdot c^n(\\text{A}^{m-})', desc: 'Q > Ksp 有沉淀析出；沉淀转化向更难溶（Ksp 更小）方向进行' }
      ]
    },
    {
      stage: 'high',
      category: '🔋 高中电化学原电池与电解池',
      items: [
        { name: '原电池与电解池电极规律', formula: '原电池：负极失电子氧化，正极得电子还原（电子外电路由负→正）\n电解池：阳极连电源正极失电子氧化，阴极连电源负极得电子还原', desc: '电解质溶液中仅靠阴阳离子定向迁移导电，电子绝不进入溶液' },
        { name: '离子交换膜应用', formula: '阳离子交换膜仅允许阳离子通过（移向正极/阴极）；\n阴离子交换膜仅允许阴离子通过（移向负极/阳极）。', desc: '工业氯碱制烧碱与浓缩回收酸碱的高频大题模型' }
      ]
    }
  ]
};

export default function FormulaHandbookModal({ isOpen, onClose, defaultSubject = '数学', currentGrade, onApplyFormula, onInsertFormula }) {
  const handleApply = onApplyFormula || onInsertFormula;
  const hasExplicitGrade = currentGrade !== undefined && currentGrade !== null && String(currentGrade).trim() !== '';
  const gNum = hasExplicitGrade ? (parseInt(String(currentGrade).replace(/\D/g, ''), 10) || 9) : 9;
  const isHighSchoolGrade = gNum >= 10;
  const isPrimaryGrade = gNum <= 6;
  const canShowPhysics = gNum >= 8;
  const canShowChemistry = gNum >= 9;
  const [stageFilter, setStageFilter] = useState(isHighSchoolGrade ? 'high' : (isPrimaryGrade ? 'primary' : 'middle'));
  const [activeTab, setActiveTab] = useState(() => {
    if (defaultSubject.includes('物') && canShowPhysics) return 'physics';
    if (defaultSubject.includes('化') && canShowChemistry) return 'chemistry';
    return 'math';
  });
  const [searchTerm, setSearchTerm] = useState('');
  const [copiedFormula, setCopiedFormula] = useState(null);

  React.useEffect(() => {
    if (isOpen) {
      setStageFilter(isHighSchoolGrade ? 'high' : (isPrimaryGrade ? 'primary' : 'middle'));
      if (defaultSubject.includes('物') && canShowPhysics) setActiveTab('physics');
      else if (defaultSubject.includes('化') && canShowChemistry) setActiveTab('chemistry');
      else setActiveTab('math');
    }
  }, [isOpen, isHighSchoolGrade, isPrimaryGrade, canShowPhysics, canShowChemistry, defaultSubject]);

  // 统一弹窗基建：引用计数 Body 滚动锁 + 栈顶 ESC + Web 历史返回拦截
  useModalBehavior(isOpen, onClose, { label: '中高考数理化必备公式与定理速查' });

  const currentCategories = useMemo(() => {
    const raw = FORMULA_DATABASE[activeTab] || FORMULA_DATABASE.math;
    if (stageFilter === 'all') return raw;
    return raw.filter(cat => cat.stage === stageFilter);
  }, [activeTab, stageFilter]);

  const filteredCategories = useMemo(() => {
    if (!searchTerm.trim()) return currentCategories;
    const term = searchTerm.toLowerCase().trim();
    return currentCategories.map(cat => {
      const matchedItems = cat.items.filter(item =>
        item.name.toLowerCase().includes(term) ||
        item.formula.toLowerCase().includes(term) ||
        item.desc.toLowerCase().includes(term)
      );
      return { ...cat, items: matchedItems };
    }).filter(cat => cat.items.length > 0);
  }, [currentCategories, searchTerm]);

  const handleCopy = (formulaText) => {
    try {
      navigator.clipboard.writeText(formulaText);
      setCopiedFormula(formulaText);
      setTimeout(() => setCopiedFormula(null), 2000);
    } catch {
      // ignore
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="中高考数理化必备公式与定理速查"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: 'rgba(10, 15, 29, 0.85)',
        backdropFilter: 'blur(12px)',
        zIndex: 1300,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '12px',
        paddingBottom: 'max(env(safe-area-inset-bottom, 24px), 36px)',
        color: 'var(--text-primary, #f8fafc)',
        boxSizing: 'border-box'
      }}
    >
      <div className="formula-modal-card" style={{
        background: 'linear-gradient(135deg, rgba(30, 41, 59, 0.98), rgba(15, 23, 42, 0.96))',
        border: '1px solid rgba(59, 130, 246, 0.35)',
        borderRadius: '20px',
        width: '100%',
        maxWidth: 'min(640px, calc(100vw - 24px))',
        maxHeight: '85dvh',
        display: 'flex',
        flexDirection: 'column',
        boxShadow: '0 25px 60px -15px rgba(0, 0, 0, 0.7)',
        overflow: 'hidden',
        boxSizing: 'border-box'
      }}>
        {/* Header */}
        <div style={{
          padding: '14px 18px',
          borderBottom: '1px solid var(--border-color, rgba(255, 255, 255, 0.1))',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          background: 'var(--bg-secondary, rgba(15, 23, 42, 0.6))',
          gap: '8px'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
            <span style={{ fontSize: '1.3rem', flexShrink: 0 }}>📖</span>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 'bold', fontSize: '1rem', color: 'var(--accent-color, #60a5fa)' }}>
                中高考数理化必备公式与定理速查（全学段分流）
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary, #94a3b8)' }}>
                按学段精准过滤，避免超纲干扰，点击公式一键复制
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭公式宝典"
            style={{
              background: 'var(--bg-tertiary, rgba(255, 255, 255, 0.08))',
              border: '1px solid var(--border-color, transparent)',
              color: 'var(--text-primary, #e2e8f0)',
              fontSize: '1.2rem',
              cursor: 'pointer',
              width: '40px',
              height: '40px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: '10px',
              flexShrink: 0
            }}
          >
            ✕
          </button>
        </div>

        {/* Search Bar, Stage Filter & Subject Tabs */}
        <div style={{ padding: '12px 16px', background: 'var(--bg-tertiary, rgba(0, 0, 0, 0.25))', borderBottom: '1px solid var(--border-color, rgba(255, 255, 255, 0.06))' }}>
          {/* 学段分流栏（小学自动显示小学段按钮，避免切小学失焦） */}
          <div style={{ display: 'flex', gap: '6px', marginBottom: '8px' }}>
            {[
              ...(isPrimaryGrade ? [{ id: 'primary', label: '🎈 小学 1-6 年级' }] : []),
              { id: 'middle', label: '🏫 初中 7-9 年级' },
              { id: 'high', label: '🎓 高中 10-12 年级' },
              { id: 'all', label: '📚 全部学段' }
            ].map(st => (
              <button
                key={st.id}
                type="button"
                aria-pressed={stageFilter === st.id}
                onClick={() => setStageFilter(st.id)}
                style={{
                  flex: 1,
                  padding: '5px 8px',
                  borderRadius: '8px',
                  border: stageFilter === st.id ? '1px solid #8b5cf6' : '1px solid var(--border-color, rgba(148,163,184,0.35))',
                  background: stageFilter === st.id ? 'linear-gradient(135deg, #7c3aed, #6366f1)' : 'var(--bg-secondary, rgba(255,255,255,0.06))',
                  color: stageFilter === st.id ? '#ffffff' : 'var(--text-primary, #cbd5e1)',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                {st.label}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', gap: '8px', marginBottom: '10px' }}>
            <button
              type="button"
              aria-pressed={activeTab === 'math'}
              onClick={() => setActiveTab('math')}
              style={{
                flex: 1,
                padding: '7px 0',
                borderRadius: '10px',
                background: activeTab === 'math' ? 'linear-gradient(135deg, #2563eb, #3b82f6)' : 'var(--bg-secondary, rgba(148, 163, 184, 0.14))',
                color: activeTab === 'math' ? '#ffffff' : 'var(--text-primary, #cbd5e1)',
                border: activeTab === 'math' ? '1px solid #60a5fa' : '1px solid var(--border-color, rgba(148, 163, 184, 0.35))',
                fontWeight: 600,
                fontSize: '0.86rem',
                cursor: 'pointer'
              }}
            >
              📐 数学公式
            </button>
            {canShowPhysics && (
              <button
                type="button"
                aria-pressed={activeTab === 'physics'}
                onClick={() => setActiveTab('physics')}
                style={{
                  flex: 1,
                  padding: '7px 0',
                  borderRadius: '10px',
                  background: activeTab === 'physics' ? 'linear-gradient(135deg, #0ea5e9, #0284c7)' : 'var(--bg-secondary, rgba(148, 163, 184, 0.14))',
                  color: activeTab === 'physics' ? '#ffffff' : 'var(--text-primary, #cbd5e1)',
                  border: activeTab === 'physics' ? '1px solid #38bdf8' : '1px solid var(--border-color, rgba(148, 163, 184, 0.35))',
                  fontWeight: 600,
                  fontSize: '0.86rem',
                  cursor: 'pointer'
                }}
              >
                ⚡ 物理公式
              </button>
            )}
            {canShowChemistry && (
              <button
                type="button"
                aria-pressed={activeTab === 'chemistry'}
                onClick={() => setActiveTab('chemistry')}
                style={{
                  flex: 1,
                  padding: '7px 0',
                  borderRadius: '10px',
                  background: activeTab === 'chemistry' ? 'linear-gradient(135deg, #10b981, #059669)' : 'var(--bg-secondary, rgba(148, 163, 184, 0.14))',
                  color: activeTab === 'chemistry' ? '#ffffff' : 'var(--text-primary, #cbd5e1)',
                  border: activeTab === 'chemistry' ? '1px solid #34d399' : '1px solid var(--border-color, rgba(148, 163, 184, 0.35))',
                  fontWeight: 600,
                  fontSize: '0.86rem',
                  cursor: 'pointer'
                }}
              >
                🧪 化学公式
              </button>
            )}
          </div>

          <div style={{ position: 'relative' }}>
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="🔍 搜索公式或定理（如：浮力、二次函数、完全平方、化合价）..."
              style={{
                width: '100%',
                padding: '8px 14px',
                borderRadius: '10px',
                border: '1px solid var(--border-color, rgba(255, 255, 255, 0.15))',
                background: 'var(--bg-secondary, rgba(15, 23, 42, 0.8))',
                color: 'var(--text-primary, #f8fafc)',
                fontSize: '0.84rem',
                outline: 'none',
                boxSizing: 'border-box'
              }}
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                style={{
                  position: 'absolute',
                  right: '10px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'transparent',
                  border: 'none',
                  color: '#94a3b8',
                  cursor: 'pointer',
                  fontSize: '0.9rem'
                }}
              >
                ✕
              </button>
            )}
          </div>
        </div>

        {/* Content list */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '14px 18px', scrollbarWidth: 'thin' }}>
          {filteredCategories.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px 0', color: '#94a3b8' }}>
              🔍 未搜索到相关公式，请更换关键词
            </div>
          ) : (
            filteredCategories.map((cat, catIdx) => (
              <div key={catIdx} style={{ marginBottom: '18px' }}>
                <div className="formula-category-title" style={{
                  fontSize: '0.88rem',
                  fontWeight: 700,
                  color: '#93c5fd',
                  marginBottom: '8px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px'
                }}>
                  <span>{cat.category}</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {cat.items.map((item, itemIdx) => (
                    <div
                      key={itemIdx}
                      className="formula-item-card"
                      style={{
                        padding: '10px 14px',
                        borderRadius: '12px',
                        background: 'rgba(255, 255, 255, 0.04)',
                        border: '1px solid rgba(255, 255, 255, 0.08)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '4px',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                        <span className="formula-item-name" style={{ fontWeight: 600, fontSize: '0.88rem', color: 'var(--text-primary, #f8fafc)', minWidth: 0, flex: '1 1 130px' }}>
                          {item.name}
                        </span>
                        <div style={{ display: 'flex', gap: '6px', flexShrink: 0, flexWrap: 'nowrap' }}>
                          <button
                            type="button"
                            onClick={() => handleCopy(item.formula)}
                            style={{
                              padding: '4px 9px',
                              borderRadius: '6px',
                              background: copiedFormula === item.formula ? 'rgba(16, 185, 129, 0.25)' : 'rgba(255, 255, 255, 0.08)',
                              color: copiedFormula === item.formula ? '#34d399' : '#94a3b8',
                              border: copiedFormula === item.formula ? '1px solid #10b981' : '1px solid rgba(255, 255, 255, 0.14)',
                              fontSize: '0.74rem',
                              whiteSpace: 'nowrap',
                              flexShrink: 0,
                              cursor: 'pointer'
                            }}
                          >
                            {copiedFormula === item.formula ? '✓ 已复制' : '复制公式'}
                          </button>
                          {handleApply && (
                            <button
                              type="button"
                              onClick={() => {
                                const isMathFormula = /[\\^_=<>]/.test(item.formula) && !item.formula.includes('\n');
                                handleApply(isMathFormula ? `$${item.formula}$` : item.formula);
                                onClose();
                              }}
                              style={{
                                padding: '4px 9px',
                                borderRadius: '6px',
                                background: 'rgba(59, 130, 246, 0.15)',
                                color: '#60a5fa',
                                border: '1px solid rgba(59, 130, 246, 0.35)',
                                fontSize: '0.74rem',
                                whiteSpace: 'nowrap',
                                flexShrink: 0,
                                cursor: 'pointer'
                              }}
                            >
                              插入提问
                            </button>
                          )}
                        </div>
                      </div>
                      <FormulaDisplay formula={item.formula} />
                      <div style={{ fontSize: '0.76rem', color: '#94a3b8' }}>
                        💡 {item.desc}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div style={{
          padding: '12px 18px',
          background: 'var(--bg-secondary, rgba(15, 23, 42, 0.8))',
          borderTop: '1px solid var(--border-color, rgba(255, 255, 255, 0.08))',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          fontSize: '0.78rem',
          color: 'var(--text-secondary, #64748b)',
          flexShrink: 0
        }}>
          <span>按 ESC 键或点击右上角可快速关闭</span>
          <button
            type="button"
            onClick={onClose}
            style={{
              padding: '6px 16px',
              minHeight: '40px',
              borderRadius: '8px',
              background: 'var(--bg-tertiary, rgba(255, 255, 255, 0.1))',
              color: 'var(--text-primary, #f8fafc)',
              border: '1px solid var(--border-color, rgba(255, 255, 255, 0.2))',
              cursor: 'pointer',
              fontWeight: 600,
              touchAction: 'manipulation'
            }}
          >
            关闭速查
          </button>
        </div>
      </div>
    </div>
  );
}
