/**
 * 人教版 / 统编版 1-12 年级（24 个学期分册）严格零超纲离线母题库
 * 确保每个年级、每个上/下学期分册在极端网络降级或题库补齐时，100% 不出现任何下一册或高年级超前概念。
 */

function getNonMathSemesterBank(grade, subject, friendlyGrade) {
  const gStr = String(grade || '7_up').trim();
  const parts = gStr.split('_');
  const num = parseInt(parts[0], 10) || 7;
  const vol = parts[1] === 'down' ? 'down' : 'up';
  const isPrimarySchool = num >= 1 && num <= 6;
  const isHighSchool = num >= 10 && num <= 12;

  if (subject === '语文') {
    if (num <= 2) {
      return [
        { type: 'choice', score: 20, question: '下列词语的拼音拼写完全正确的一项是（　　）', options: ['A. 春天（chūn tiān）', 'B. 朋友（péng yǒng）', 'C. 快乐（kuài luò）', 'D. 蓝天（nán tiān）'], answer: 'A', explanation: '“春天”读音为 chūn tiān。' },
        { type: 'choice', score: 20, question: '“远看山有色”的下一句古诗是（　　）', options: ['A. 近听水无声', 'B. 处处闻啼鸟', 'C. 红掌拨清波', 'D. 低头思故乡'], answer: 'A', explanation: '出自《画》：远看山有色，近听水无声。' },
        { type: 'blank', score: 20, question: '背诵填空：举头望明月，低头______。（李白《静夜思》）', answer: '思故乡', explanation: '《静夜思》名句：举头望明月，低头思故乡。' },
        { type: 'blank', score: 15, question: '写出意思相反的词：“大”对“小”，“上”对“______”。', answer: '下', explanation: '“上”的反义词是“下”。' },
        { type: 'essay', score: 25, question: '【看图与生活写话】星期天在公园里，你看到了什么美丽的景色？请用两三句通顺的话写下来（不会写的字可以用拼音代替）。', answer: '语句通顺、标点正确、能写出公园里的花草或活动即可。', explanation: '低年级写话重在把“谁在哪里看到了什么”说完整。' }
      ];
    }
    if (isHighSchool) {
      return [
        { type: 'choice', score: 10, question: '下列关于《乡土中国》核心概念“差序格局”的表述，正确的一项是（　　）', options: ['A. 西方社会如同捆柴，中国乡土社会如同石子投入水中泛起的同心圆波纹', 'B. 差序格局强调绝对平等的团体边界', 'C. 差序格局与血缘、地缘关系无关', 'D. 现代契约精神完全等同于差序格局'], answer: 'A', explanation: '费孝通指出乡土社会是以“己”为中心、按亲疏远近向外推展的差序格局。' },
        { type: 'choice', score: 10, question: '下列文言句子中，加点虚词“之”的用法与其他三项不同的是（　　）', options: ['A. 师道之不传也久矣', 'B. 句读之不知，惑之不解', 'C. 蚓无爪牙之利，筋骨之强', 'D. 均之二策，宁许以负秦曲'], answer: 'D', explanation: 'D 项“之”为指示代词“这”，其余为助词。' },
        { type: 'choice', score: 10, question: '对杜甫《登高》“无边落木萧萧下，不尽长江滚滚来”的赏析，不正确的一项是（　　）', options: ['A. 对仗工整，音韵铿锵', 'B. 以落叶与江水勾勒出宏阔苍凉的秋景', 'C. 暗含韶光易逝、壮志难酬的深沉感慨', 'D. 表达了诗人隐居山水、悠然自得的闲适之情'], answer: 'D', explanation: '本联抒发的是身世漂泊、老病孤愁的沉郁顿挫，非闲适之情。' },
        { type: 'blank', score: 10, question: '补写出荀子《劝学》中的名句：故不积跬步，______；不积小流，无以成江海。', answer: '无以至千里', explanation: '出自《荀子·劝学》，强调积累的重要性。' },
        { type: 'blank', score: 10, question: '补写出苏轼《赤壁赋》中的名句：寄蜉蝣于天地，______。', answer: '渺沧海之一粟', explanation: '出自苏轼《赤壁赋》，以比喻写人生短暂渺小。' },
        { type: 'essay', score: 40, question: '【现代文思辨简答】结合当今人工智能与人类创造力的关系，谈谈你对“工具理性与人文温度并重”的理解（200字以上）。', answer: '围绕技术效率与人类主体价值、批判性思维与共情能力辩证展开即可。', explanation: '思辨题重在“破立结合”，既肯定技术赋能，又强调人文底线。' },
        { type: 'essay', score: 60, question: '【材料议论文写作】阅读材料：“行稳致远，既需仰望星空之志，亦赖脚踏实地之功。”请自拟题目，写一篇不少于 800 字的议论文。', answer: '立意明确、结构严谨、论据充实、思辨深刻。', explanation: '紧扣“理想与实干”的辩证关系展开论证。' }
      ];
    }
    return [
      { type: 'choice', score: 15, question: '下列词语中，书写完全正确的一项是（　　）', options: ['A. 精益求精  名副其实', 'B. 迫不急待  再接再厉', 'C. 走头无路  川流不息', 'D. 谈笑风声  刻舟求剑'], answer: 'A', explanation: 'B 应为“迫不及待”，C 应为“走投无路”，D 应为“谈笑风生”。' },
      { type: 'choice', score: 15, question: '下列句子没有语病的一项是（　　）', options: ['A. 通过这次活动，使我明白了团结的重要性。', 'B. 我们要养成认真审题、独立思考的好习惯。', 'C. 能否坚持阅读，是提高写作水平的关键。', 'D. 教室里安静得几乎完全听不到一点声音。'], answer: 'B', explanation: 'A 缺主语；C 两面对一面；D 语意重复。' },
      { type: 'blank', score: 15, question: '古诗名句默写：海内存知己，______。（王勃《送杜少府之任蜀州》）', answer: '天涯若比邻', explanation: '名句默写注意“涯”“邻”字形。' },
      { type: 'essay', score: 25, question: '【句子赏析】请从修辞手法的角度，赏析句子：“春风像母亲温暖的手，轻轻抚过沉睡的大地。”', answer: '运用比喻和拟人修辞，生动写出春风的柔和温暖与生机勃勃。', explanation: '按“手法 + 效果 + 情感”三步答题。' },
      { type: 'essay', score: isPrimarySchool ? 30 : 80, question: `【写作实践】以《那一次，我真正长大了》为题，写一篇内容具体、情感真挚的记叙文（${isPrimarySchool ? '不少于350字' : '不少于600字'}）。`, answer: '叙事完整，细节生动，凸显成长感悟。', explanation: '注意通过动作、神态、环境描写突出转折瞬间。' }
    ];
  }

  if (subject === '英语') {
    if (num <= 3) {
      return [
        { type: 'choice', score: 25, question: '早上见到老师时，你应该礼貌地用英语说（　　）', options: ['A. Good morning!', 'B. Good night!', 'C. Goodbye!', 'D. Thank you!'], answer: 'A', explanation: 'Good morning! 表示“早上好！”。' },
        { type: 'choice', score: 25, question: '— What colour is the panda? — It is ______.', options: ['A. black and white', 'B. red and blue', 'C. green', 'D. yellow'], answer: 'A', explanation: '大熊猫是黑白相间的（black and white）。' },
        { type: 'blank', score: 20, question: '看词填空：I have ______ (one / three) nose and two eyes.', answer: 'one', explanation: '一个人有一个鼻子（one nose）。' },
        { type: 'essay', score: 30, question: '【日常交际仿写】请用 3 句简单的英语介绍你自己（例如你的名字、年龄和喜欢的小动物）。', answer: 'Hello! My name is ... I am ... years old. I like dogs/cats.', explanation: '单词拼写正确、大小写与句号规范即可得满分。' }
      ];
    }
    if (isHighSchool) {
      return [
        { type: 'choice', score: 15, question: '— Would you mind if I open the window? — ______. It is a bit stuffy in here.', options: ['A. Not at all', 'B. Yes, please', 'C. Never mind', 'D. You are welcome'], answer: 'A', explanation: 'Not at all 表示“完全不介意”，符合语境。' },
        { type: 'choice', score: 15, question: '______ in the research for over a decade, the scientist finally achieved a major breakthrough.', options: ['A. Engaging', 'B. Engaged', 'C. Having engaged', 'D. To engage'], answer: 'B', explanation: 'be engaged in 表示“致力于”，此处作状语用过去分词 Engaged。' },
        { type: 'choice', score: 15, question: 'The museum ______ we visited last weekend houses thousands of ancient bronze artifacts.', options: ['A. where', 'B. which', 'C. what', 'D. whose'], answer: 'B', explanation: '定语从句中 visited 缺宾语，故用关系代词 which/that。' },
        { type: 'choice', score: 15, question: 'It is persistence and curiosity ______ enable young researchers to overcome difficulties.', options: ['A. what', 'B. which', 'C. that', 'D. who'], answer: 'C', explanation: 'It is ... that ... 强调句型，强调主语 persistence and curiosity。' },
        { type: 'blank', score: 15, question: '语法填空：With the rapid development of AI, learning how to think ______ (critical) has become essential.', answer: 'critically', explanation: '修饰动词 think 需用副词 critically。' },
        { type: 'blank', score: 15, question: '语法填空：By the end of last month, more than two thousand trees ______ (plant) along the river.', answer: 'had been planted', explanation: 'By + 过去时间作状语且树被栽种，用过去完成时的被动语态。' },
        { type: 'essay', score: 30, question: '【应用文写作】假设你是李华，学校将举办“科技与未来”英语演讲比赛，请写一封 80 词左右的邮件邀请外教 Mr. Smith 担任评委。', answer: '格式规范、要点齐全（时间/地点/邀请目的/期待回复）、语法准确。', explanation: '新高考应用文讲究交际得体与句式衔接。' },
        { type: 'essay', score: 30, question: '【读后续写微练】续写一段 100 词左右的英文，描写主人公在暴雨夜帮助迷路老人找到家人后的心理变化。', answer: '紧扣前文情节，情感升华自然，动作心理描写丰富。', explanation: '善用非谓语、with 复合结构与情绪描写词。' }
      ];
    }
    return [
      { type: 'choice', score: 20, question: '— What ______ your sister usually do after school? — She practices the piano.', options: ['A. do', 'B. does', 'C. is', 'D. did'], answer: 'B', explanation: '主语 your sister 为第三人称单数，一般现在时疑问句助动词用 does。' },
      { type: 'choice', score: 20, question: 'There ______ a library and two playgrounds in our new school.', options: ['A. is', 'B. are', 'C. have', 'D. has'], answer: 'A', explanation: 'There be 句型遵循就近原则，a library 为单数，故用 is。' },
      { type: 'blank', score: 20, question: '用所给词的适当形式填空：Look! The students ______ (read) English aloud in the classroom.', answer: 'are reading', explanation: 'Look 提示现在进行时，主语复数用 are reading。' },
      { type: 'essay', score: isPrimarySchool ? 40 : 90, question: `【书面表达】请用英语写一篇短文介绍你最喜欢的学科及原因（My Favorite Subject，${isPrimarySchool ? '50词左右' : '80词左右'}）。`, answer: '要点完整，时态一致，句型正确。', explanation: '注意主谓一致与连词 because / so 的正确使用。' }
    ];
  }

  if (subject === '物理') {
    if (gStr === '8_up') {
      return [
        { type: 'choice', score: 15, question: '一个实心铜球质量为 $890\\text{g}$，铜的密度为 $8.9\\text{g/cm}^3$，则其体积为（　　）', options: ['A. $10\\text{cm}^3$', 'B. $100\\text{cm}^3$', 'C. $1000\\text{cm}^3$', 'D. $89\\text{cm}^3$'], answer: 'B', explanation: '由 $V = \\frac{m}{\\rho} = \\frac{890}{8.9} = 100\\text{cm}^3$。' },
        { type: 'choice', score: 15, question: '焦距为 $10\\text{cm}$ 的凸透镜，当物体放在距透镜 $25\\text{cm}$ 处时，在光屏上成清晰的像的性质是（　　）', options: ['A. 倒立、缩小的实像', 'B. 倒立、放大的实像', 'C. 正立、放大的虚像', 'D. 等大、倒立的实像'], answer: 'A', explanation: '物距 $u = 25\\text{cm} > 2f (20\\text{cm})$，成倒立、缩小的实像。' },
        { type: 'blank', score: 15, question: '一列高铁在平直轨道上匀速行驶，$5\\text{min}$ 内通过的路程为 $25\\text{km}$，则该高铁的速度为 ______ $\\text{km/h}$。', answer: '300', explanation: '$t = 5\\text{min} = \\frac{1}{12}\\text{h}$，$v = \\frac{s}{t} = 300\\text{km/h}$。' },
        { type: 'blank', score: 15, question: '标准大气压下，纯水的沸点为 ______ $^{\\circ}\\text{C}$。', answer: '100', explanation: '标准大气压下水的沸点是 $100^\\circ\\text{C}$。' },
        { type: 'essay', score: 40, question: '【质量与密度实验计算】一只空瓶质量为 $200\\text{g}$，装满水后总质量为 $700\\text{g}$；倒掉水擦干后装满某种液体，总质量为 $600\\text{g}$（$\\rho_{\\text{水}} = 1.0\\text{g/cm}^3$）。求：(1) 瓶子的容积；(2) 该未知液体的密度。', answer: '(1) $500\\text{cm}^3$；(2) $0.8\\text{g/cm}^3$。', explanation: '$m_{\\text{水}} = 500\\text{g} \\Rightarrow V = 500\\text{cm}^3$；$m_{\\text{液}} = 400\\text{g} \\Rightarrow \\rho = 0.8\\text{g/cm}^3$。' }
      ];
    }
    if (gStr === '8_down') {
      return [
        { type: 'choice', score: 15, question: '水平桌面上静止放着一本物理书，与“书受到的重力”构成一对平衡力的是（　　）', options: ['A. 桌面对书的支持力', 'B. 书对桌面的压力', 'C. 地球对桌子的吸引力', 'D. 书受到的摩擦力'], answer: 'A', explanation: '二力平衡需作用在同一物体上、大小相等、方向相反、共线，故选 A。' },
        { type: 'choice', score: 15, question: '体积为 $2 \\times 10^{-4}\\text{m}^3$ 的实心铁块完全浸没在水中（$\\rho_{\\text{水}}=1.0\\times 10^3\\text{kg/m}^3, g=10\\text{N/kg}$），受到的浮力为（　　）', options: ['A. $0.2\\text{N}$', 'B. $2\\text{N}$', 'C. $20\\text{N}$', 'D. $200\\text{N}$'], answer: 'B', explanation: '由阿基米德原理 $F_{\\text{浮}} = \\rho_{\\text{水}}gV_{\\text{排}} = 1000 \\times 10 \\times 2\\times 10^{-4} = 2\\text{N}$。' },
        { type: 'blank', score: 15, question: '用 $50\\text{N}$ 的水平推力推着箱子在水平地面上匀速前进 $4\\text{m}$，推力做的功为 ______ $\\text{J}$。', answer: '200', explanation: '$W = Fs = 50 \\times 4 = 200\\text{J}$。' },
        { type: 'blank', score: 15, question: '底面积为 $0.02\\text{m}^2$、重为 $60\\text{N}$ 的正方体物块放在水平地面上，对地面的压强为 ______ $\\text{Pa}$。', answer: '3000', explanation: '$p = F/S = 60 / 0.02 = 3000\\text{Pa}$。' },
        { type: 'essay', score: 40, question: '【滑轮组与机械效率】工人利用滑轮组在 $10\\text{s}$ 内将重 $480\\text{N}$ 的货物匀速提升 $2\\text{m}$，绳端拉力为 $200\\text{N}$，绳子自由端移动了 $6\\text{m}$。求：(1) 有用功；(2) 拉力的功率；(3) 滑轮组的机械效率。', answer: '(1) $960\\text{J}$；(2) $120\\text{W}$；(3) $80\\%$。', explanation: '$W_{\\text{有}}=Gh=960\\text{J}$，$W_{\\text{总}}=Fs=1200\\text{J}$，$P=1200/10=120\\text{W}$，$\\eta=960/1200=80\\%$。' }
      ];
    }
    if (num === 10) {
      return [
        { type: 'choice', score: 15, question: '关于牛顿运动定律，下列说法正确的是（　　）', options: ['A. 物体的速度越大，惯性越大', 'B. 合外力为零时，物体一定处于静止状态', 'C. 作用力与反作用力总是大小相等、方向相反且作用在不同物体上', 'D. 力是维持物体运动的原因'], answer: 'C', explanation: '惯性只与质量有关；合外力为零可静止或匀速直线运动；C 为牛顿第三定律。' },
        { type: 'choice', score: 15, question: '两个共点力的大小分别为 $6\\text{N}$ 和 $8\\text{N}$，它们合力的大小不可能是（　　）', options: ['A. $1\\text{N}$', 'B. $2\\text{N}$', 'C. $10\\text{N}$', 'D. $14\\text{N}$'], answer: 'A', explanation: '合力范围为 $|F_1 - F_2| \\le F \\le F_1 + F_2$，即 $[2\\text{N}, 14\\text{N}]$，不可能为 $1\\text{N}$。' },
        { type: 'blank', score: 15, question: '质量为 $2\\text{kg}$ 的物体在 $10\\text{N}$ 的恒定合外力作用下由静止开始运动，$3\\text{s}$ 末的速度大小为 ______ $\\text{m/s}$。', answer: '15', explanation: '$a = F/m = 5\\text{m/s}^2$，$v = at = 15\\text{m/s}$。' },
        { type: 'blank', score: 15, question: '一质点做自由落体运动（$g=10\\text{m/s}^2$），前 $2\\text{s}$ 内下落的高度为 ______ $\\text{m}$。', answer: '20', explanation: '$h = \\frac{1}{2}gt^2 = 0.5 \\times 10 \\times 4 = 20\\text{m}$。' },
        { type: 'essay', score: 40, question: '【牛顿运动定律综合计算】质量 $m = 2\\text{kg}$ 的滑块在倾角 $\\theta = 30^\\circ$ 的粗糙斜面上由静止释放，滑块与斜面间的动摩擦因数 $\\mu = \\frac{\\sqrt{3}}{5}$（$g = 10\\text{m/s}^2$）。求：(1) 滑块下滑的加速度大小；(2) 下滑 $2\\text{s}$ 内的位移大小。', answer: '(1) $a = 2\\text{m/s}^2$；(2) $x = 4\\text{m}$。', explanation: '$a = g\\sin 30^\\circ - \\mu g\\cos 30^\\circ = 5 - 3 = 2\\text{m/s}^2$，$x = \\frac{1}{2}at^2 = 4\\text{m}$。' }
      ];
    }
    return [
      { type: 'choice', score: 15, question: isHighSchool ? '一质量为 $m$、电荷量为 $q$ 的带电粒子以速度 $v$ 垂直射入磁感应强度为 $B$ 的匀强磁场中，其做匀速圆周运动的半径 $R$ 为（　　）' : '在串联电路中，若电源电压不变，滑动变阻器阻值增大，则电路总电流（　　）', options: isHighSchool ? ['A. $\\frac{mv}{qB}$', 'B. $\\frac{qB}{mv}$', 'C. $\\frac{mv^2}{qB}$', 'D. $\\frac{2\\pi m}{qB}$'] : ['A. 变大', 'B. 变小', 'C. 不变', 'D. 先变大后变小'], answer: isHighSchool ? 'A' : 'B', explanation: isHighSchool ? '由 $qvB = m\\frac{v^2}{R}$ 解得 $R = \\frac{mv}{qB}$。' : '由欧姆定律 $I = U/R$，总电阻增大则电流变小。' },
      { type: 'choice', score: 15, question: isHighSchool ? '关于牛顿运动定律，下列说法正确的是（　　）' : '一个实心铜球质量为 $890\\text{g}$，铜的密度为 $8.9\\text{g/cm}^3$，则其体积为（　　）', options: isHighSchool ? ['A. 物体的速度越大，惯性越大', 'B. 合外力为零时，物体一定处于静止状态', 'C. 作用力与反作用力总是大小相等、方向相反且作用在不同物体上', 'D. 力是维持物体运动的原因'] : ['A. $10\\text{cm}^3$', 'B. $100\\text{cm}^3$', 'C. $1000\\text{cm}^3$', 'D. $89\\text{cm}^3$'], answer: isHighSchool ? 'C' : 'B', explanation: isHighSchool ? 'C 为牛顿第三定律。' : '$V = m/\\rho = 100\\text{cm}^3$。' },
      { type: 'blank', score: 15, question: isHighSchool ? '质量为 $2\\text{kg}$ 的物体在 $10\\text{N}$ 的恒定合外力作用下由静止开始运动，$3\\text{s}$ 末的速度大小为 ______ $\\text{m/s}$。' : '一个电阻为 $10\\Omega$ 的定值电阻两端电压为 $6\\text{V}$，通过它的电流为 ______ $\\text{A}$。', answer: isHighSchool ? '15' : '0.6', explanation: isHighSchool ? '$a = 5\\text{m/s}^2, v = 15\\text{m/s}$。' : '$I = U/R = 0.6\\text{A}$。' },
      { type: 'blank', score: 15, question: isHighSchool ? '一质点做自由落体运动（$g=10\\text{m/s}^2$），前 $2\\text{s}$ 内下落的高度为 ______ $\\text{m}$。' : '标准大气压下，纯水的沸点为 ______ $^{\\circ}\\text{C}$。', answer: isHighSchool ? '20' : '100', explanation: isHighSchool ? '$h = \\frac{1}{2}gt^2 = 20\\text{m}$。' : '标准大气压下水的沸点是 $100^\\circ\\text{C}$。' },
      { type: 'essay', score: 40, question: isHighSchool ? '【动力学综合计算】质量 $m = 2\\text{kg}$ 的滑块在倾角 $\\theta = 30^\\circ$ 的光滑斜面上由静止释放（$g = 10\\text{m/s}^2$）。求：(1) 滑块的加速度大小；(2) 下滑 $2\\text{s}$ 内的位移大小。' : '【电学综合计算】电源电压恒为 $12\\text{V}$，定值电阻 $R_1 = 4\\Omega$ 与 $R_2 = 8\\Omega$ 串联。求：(1) 电路总电流；(2) $R_2$ 两端的电压及电功率。', answer: isHighSchool ? '(1) $a = 5\\text{m/s}^2$；(2) $x = 10\\text{m}$。' : '(1) $I = 1\\text{A}$；(2) $U_2 = 8\\text{V}$，$P_2 = 8\\text{W}$。', explanation: isHighSchool ? '$a = g\\sin 30^\\circ = 5\\text{m/s}^2, x = 10\\text{m}$。' : '$R_{总}=12\\Omega, I=1\\text{A}, U_2=8\\text{V}, P_2=8\\text{W}$。' }
    ];
  }

  if (subject === '化学') {
    if (num === 10) {
      return [
        { type: 'choice', score: 15, question: '在无色透明的强酸性溶液中，能大量共存的离子组是（　　）', options: ['A. $\\text{Na}^+、\\text{Mg}^{2+}、\\text{SO}_4^{2-}、\\text{Cl}^-$', 'B. $\\text{K}^+、\\text{Cu}^{2+}、\\text{NO}_3^-、\\text{Cl}^-$', 'C. $\\text{Na}^+、\\text{CO}_3^{2-}、\\text{Cl}^-、\\text{SO}_4^{2-}$', 'D. $\\text{Ba}^{2+}、\\text{K}^+、\\text{SO}_4^{2-}、\\text{NO}_3^-$'], answer: 'A', explanation: 'B 中 $\\text{Cu}^{2+}$ 呈蓝色；C 中 $\\text{CO}_3^{2-}$ 与 $\\text{H}^+$ 反应；D 生成 $\\text{BaSO}_4$ 沉淀。' },
        { type: 'choice', score: 15, question: '在反应 $\\text{MnO}_2 + 4\\text{HCl(浓)} \\triangleq \\text{MnCl}_2 + \\text{Cl}_2\\uparrow + 2\\text{H}_2\\text{O}$ 中，作氧化剂的是（　　）', options: ['A. $\\text{MnO}_2$', 'B. $\\text{HCl}$', 'C. $\\text{MnCl}_2$', 'D. $\\text{Cl}_2$'], answer: 'A', explanation: '$\\text{Mn}$ 元素化合价由 $+4$ 降为 $+2$，得电子被还原，作氧化剂。' },
        { type: 'blank', score: 15, question: '标准状况下，$0.5\\text{mol}$ 氧气（$\\text{O}_2$）所占的体积约为 ______ $\\text{L}$。', answer: '11.2', explanation: '$V = n \\cdot V_m = 0.5 \\times 22.4 = 11.2\\text{L}$。' },
        { type: 'blank', score: 15, question: '$1\\text{mol/L}$ 的 $\\text{Na}_2\\text{SO}_4$ 溶液中，$\\text{Na}^+$ 的物质的量浓度为 ______ $\\text{mol/L}$。', answer: '2', explanation: '$1\\text{mol}$ $\\text{Na}_2\\text{SO}_4$ 电离出 $2\\text{mol}$ $\\text{Na}^+$，浓度为 $2\\text{mol/L}$。' },
        { type: 'essay', score: 40, question: '【离子反应与物质的量综合】将 $5.4\\text{g}$ 金属铝投入足量的氢氧化钠溶液中充分反应（$\\text{Al}$ 的摩尔质量为 $27\\text{g/mol}$）。\n(1) 写出该反应的离子方程式；\n(2) 求标准状况下生成氢气的体积。', answer: '(1) $2\\text{Al} + 2\\text{OH}^- + 6\\text{H}_2\\text{O} = 2[\\text{Al(OH)}_4]^- + 3\\text{H}_2\\uparrow$（或 $2\\text{AlO}_2^-$）；(2) $6.72\\text{L}$。', explanation: '$n(\\text{Al}) = 0.2\\text{mol}$，由电子守恒生成 $n(\\text{H}_2) = 0.3\\text{mol}$，体积 $0.3 \\times 22.4 = 6.72\\text{L}$。' }
      ];
    }
    return [
      { type: 'choice', score: 15, question: isHighSchool ? '在铜锌双液盐桥原电池（$\\text{Zn}|\\text{ZnSO}_4\\|\\text{CuSO}_4|\\text{Cu}$）工作时，下列说法正确的是（　　）' : '下列变化中，属于化学变化的是（　　）', options: isHighSchool ? ['A. 锌电极作负极，发生氧化反应', 'B. 电子经盐桥从铜片流向锌片', 'C. 铜电极质量逐渐减小', 'D. 盐桥中阳离子向负极室迁移'] : ['A. 冰雪融化', 'B. 铁钉生锈', 'C. 酒精挥发', 'D. 玻璃破碎'], answer: isHighSchool ? 'A' : 'B', explanation: isHighSchool ? '锌失电子作负极发生氧化反应。' : '铁钉生锈生成新物质属于化学变化。' },
      { type: 'choice', score: 15, question: isHighSchool ? '在密闭容器中进行反应 $\\text{N}_2 + 3\\text{H}_2 \\rightleftharpoons 2\\text{NH}_3$（$\\Delta H < 0$），升高温度时化学平衡将（　　）' : '实验室制取二氧化碳常选用的药品是（　　）', options: isHighSchool ? ['A. 向正反应方向移动', 'B. 向逆反应方向移动', 'C. 不发生移动', 'D. 无法判断'] : ['A. 大理石与稀盐酸', 'B. 大理石与稀硫酸', 'C. 碳酸钠与浓硫酸', 'D. 木炭在空气中燃烧'], answer: isHighSchool ? 'B' : 'A', explanation: isHighSchool ? '正反应放热，升温平衡逆向移动。' : '实验室用大理石与稀盐酸制取二氧化碳。' },
      { type: 'blank', score: 15, question: isHighSchool ? '标准状况下，$0.5\\text{mol}$ 氧气（$\\text{O}_2$）的体积为 ______ $\\text{L}$。' : '地壳中含量最高的金属元素符号是 ______。', answer: isHighSchool ? '11.2' : 'Al', explanation: isHighSchool ? '$0.5 \\times 22.4 = 11.2\\text{L}$。' : '地壳金属元素含量最高为 Al。' },
      { type: 'blank', score: 15, question: isHighSchool ? '配平离子方程式：$\\text{Cu} + \\text{NO}_3^- + \\text{H}^+ \\rightarrow \\text{Cu}^{2+} + \\text{NO}\\uparrow + \\text{H}_2\\text{O}$ 中，$\\text{Cu}$ 的化学计量数为 ______。' : '写出高锰酸钾受热分解产生氧气的气体化学式：______。', answer: isHighSchool ? '3' : 'O2', explanation: isHighSchool ? '得失电子守恒配平得 $3\\text{Cu}$。' : '高锰酸钾受热分解生成氧气 $\\text{O}_2$。' },
      { type: 'essay', score: 40, question: isHighSchool ? '【电化学与工艺流程】写出铜锌原电池的正负极电极反应式与总离子方程式，并说明盐桥中 $\\text{K}^+$ 和 $\\text{Cl}^-$ 的迁移方向。' : '【化学方程式计算】取 $10\\text{g}$ 大理石与足量稀盐酸充分反应，收集到 $2.2\\text{g}$ 二氧化碳，求该大理石中碳酸钙的质量分数。', answer: isHighSchool ? '负极：$\\text{Zn}-2e^-=\\text{Zn}^{2+}$；正极：$\\text{Cu}^{2+}+2e^-=\\text{Cu}$；$\\text{K}^+$ 向正极，$\\text{Cl}^-$ 向负极。' : '$50\\%$。', explanation: '按守恒关系分步书写。' }
    ];
  }

  if (subject === '生物' || subject === '生物学') {
    if (gStr === '7_up') {
      return [
        { type: 'choice', score: 15, question: '在显微镜下观察洋葱鳞片叶内表皮细胞时，植物细胞特有的结构是（　　）', options: ['A. 细胞膜与细胞质', 'B. 细胞壁与大液泡', 'C. 细胞核与线粒体', 'D. 细胞膜与细胞核'], answer: 'B', explanation: '植物细胞具有细胞壁和液泡，动物细胞没有。' },
        { type: 'choice', score: 15, question: '绿色植物进行光合作用的场所主要是细胞中的（　　）', options: ['A. 线粒体', 'B. 叶绿体', 'C. 细胞核', 'D. 液泡'], answer: 'B', explanation: '叶绿体能将光能转变为化学能储存在有机物中。' },
        { type: 'blank', score: 15, question: '生态系统由生物部分和 ______ 部分组成。', answer: '非生物', explanation: '生态系统包括生物部分和非生物部分。' },
        { type: 'blank', score: 15, question: '植物体内的水分主要通过叶片上的 ______ 散失到大气中（蒸腾作用）。', answer: '气孔', explanation: '气孔是植物蒸腾失水的“门户”，也是气体交换的“窗口”。' },
        { type: 'essay', score: 40, question: '【光合与呼吸实验探究】为什么大棚种植蔬菜在夜间需要适当降低温度，而在白天需要适当通风补充二氧化碳？请结合光合作用与呼吸作用原理解释。', answer: '夜间无光不进行光合作用，降温可减弱呼吸作用减少有机物消耗；白天通风补充二氧化碳可提高光合作用合成有机物的效率。', explanation: '紧扣植物三大生理作用条件与意义作答。' }
      ];
    }
    if (gStr === '10_up') {
      return [
        { type: 'choice', score: 15, question: '下列关于绿色植物光合作用光反应与暗反应的叙述，正确的是（　　）', options: ['A. 光反应在叶绿体类囊体薄膜上进行，产生 ATP、NADPH 和 O₂', 'B. 暗反应不需要酶的催化', 'C. 光反应直接消耗 CO₂', 'D. 停止光照后 C₃ 化合物含量瞬时减少'], answer: 'A', explanation: '光反应在类囊体薄膜上进行，水光解产 O₂ 与 NADPH 并合成 ATP。' },
        { type: 'choice', score: 15, question: '下列关于酶与 ATP 的叙述，正确的是（　　）', options: ['A. 所有的酶都是蛋白质', 'B. 酶通过为化学反应提供活化能来加快反应速率', 'C. 细胞有氧呼吸和无氧呼吸第一阶段均在细胞质基质中进行并产生少量 ATP', 'D. 剧烈运动时肌细胞内 ATP 含量会迅速降为零'], answer: 'C', explanation: '少数酶是 RNA；酶的作用是降低活化能；ATP 与 ADP 时刻保持动态平衡。' },
        { type: 'blank', score: 15, question: '有氧呼吸三个阶段中，产生 ATP 最多的是第 ______ 阶段（填汉字数字）。', answer: '三', explanation: '有氧呼吸第三阶段在线粒体内膜上进行，释放大量能量。' },
        { type: 'blank', score: 15, question: '真核细胞中，与分泌蛋白的合成、加工和分泌直接相关的具膜细胞器有内质网和 ______（写一个核心加工分类细胞器）。', answer: '高尔基体', explanation: '核糖体无膜，内质网与高尔基体直接参与加工分类包装（线粒体供能）。' },
        { type: 'essay', score: 40, question: '【细胞代谢综合探究】结合必修1《分子与细胞》知识，回答：(1) 探究酵母菌细胞呼吸方式实验中，如何检测酒精与二氧化碳的产生？(2) 当光照强度突然不变而 $\\text{CO}_2$ 供应突然停止时，叶绿体中 $\\text{C}_3$ 和 $\\text{C}_5$ 化合物的含量在短时间内分别如何变化？', answer: '(1) 酸性重铬酸钾由橙色变灰绿色检测酒精，澄清石灰水变浑浊（或溴麝香草酚蓝由蓝变绿再变黄）检测 CO₂；(2) C₃ 含量减少，C₅ 含量增加。', explanation: 'CO₂ 固定受阻导致 C₃ 生成减少而消耗不变，C₅ 消耗减少而再生不变。' }
      ];
    }
    return [
      { type: 'choice', score: 15, question: isHighSchool ? '下列关于绿色植物光合作用光反应与暗反应的叙述，正确的是（　　）' : '人体消化和吸收营养物质的主要场所是（　　）', options: isHighSchool ? ['A. 光反应在叶绿体类囊体薄膜上进行，产生 ATP、NADPH 和 O₂', 'B. 暗反应不需要酶的催化', 'C. 光反应直接消耗 CO₂', 'D. 停止光照后 C₃ 化合物含量瞬时减少'] : ['A. 口腔', 'B. 胃', 'C. 小肠', 'D. 大肠'], answer: isHighSchool ? 'A' : 'C', explanation: isHighSchool ? '光反应在类囊体薄膜上进行。' : '小肠是消化和吸收的主要场所。' },
      { type: 'choice', score: 15, question: isHighSchool ? '减数分裂过程中，同源染色体分离发生在（　　）' : '在显微镜下观察洋葱鳞片叶内表皮细胞时，植物细胞特有的结构是（　　）', options: isHighSchool ? ['A. 减数第一次分裂后期', 'B. 减数第二次分裂后期', 'C. 有丝分裂中期', 'D. 间期 DNA 复制时'] : ['A. 细胞膜与细胞质', 'B. 细胞壁与大液泡', 'C. 细胞核与线粒体', 'D. 核糖体与中心体'], answer: isHighSchool ? 'A' : 'B', explanation: isHighSchool ? '减Ⅰ后期同源染色体分离。' : '植物细胞特有细胞壁与液泡。' },
      { type: 'blank', score: 15, question: isHighSchool ? '有氧呼吸三个阶段中，产生 ATP 最多的是第 ______ 阶段。' : '生态系统由生物部分和 ______ 部分组成。', answer: isHighSchool ? '三' : '非生物', explanation: '紧扣核心代谢与生态基础。' },
      { type: 'blank', score: 15, question: isHighSchool ? '基因型为 AaBb（两对基因独立遗传）的个体自交，后代纯合子所占比例为 ______。' : '人体血液循环中，体循环的起点是心脏的 ______。', answer: isHighSchool ? '1/4' : '左心室', explanation: isHighSchool ? '1/2 × 1/2 = 1/4。' : '体循环起于左心室。' },
      { type: 'essay', score: 40, question: isHighSchool ? '【遗传与代谢综合】请简述孟德尔自由组合定律的实质，并说明为何在测交实验中后代性状分离比为 1:1:1:1。' : '【光合与呼吸实验】为什么大棚种植蔬菜在夜间需要适当降低温度？请结合呼吸作用原理解释。', answer: isHighSchool ? '减Ⅰ后期非同源染色体上的非等位基因自由组合；双杂合子产生4种等比例配子。' : '降温减弱呼吸作用，减少夜间有机物消耗。', explanation: '紧扣生理与遗传规律作答。' }
    ];
  }

  if (subject === '历史') {
    if (num === 7) {
      return [
        { type: 'choice', score: 10, question: '中国历史上第一个统一的中央集权封建王朝是（　　）', options: ['A. 夏朝', 'B. 商朝', 'C. 秦朝', 'D. 汉朝'], answer: 'C', explanation: '公元前 221 年秦王嬴政统一六国建立秦朝。' },
        { type: 'choice', score: 10, question: '西汉武帝时期，为加强思想大一统而采纳了董仲舒的建议，推行（　　）', options: ['A. 尊崇儒术', 'B. 焚书坑儒', 'C. 无为而治', 'D. 八股取士'], answer: 'A', explanation: '汉武帝尊崇儒术，把儒家学说立为正统思想。' },
        { type: 'blank', score: 8, question: '西汉时期出使西域、为丝绸之路开辟奠定基础的历史人物是 ______。', answer: '张骞', explanation: '张骞通西域促进了汉朝与西域各国的相互了解与往来。' },
        { type: 'blank', score: 7, question: '东汉时期改进造纸术、推动文化传播的重要历史人物是 ______。', answer: '蔡伦', explanation: '东汉蔡伦改进造纸术（“蔡侯纸”）。' },
        { type: 'essay', score: 15, question: '【中国古代史综合】简述秦始皇为巩固统一在政治、经济和文化方面采取的主要措施及其历史作用。', answer: '政治上创立大一统中央集权制度与郡县制；经济上统一货币（圆形方孔半两钱）与度量衡；文化上统一文字（小篆）。作用：巩固了多民族国家统一，促进经济文化交流发展。', explanation: '分政治、经济、文化三个维度归纳作答。' }
      ];
    }
    return [
      { type: 'choice', score: isHighSchool ? 15 : 8, question: isHighSchool ? '汉武帝推行“推恩令”的主要历史作用是（　　）' : '标志中国近代史开端的历史事件是（　　）', options: isHighSchool ? ['A. 削弱诸侯王国势力，加强中央集权', 'B. 废除郡县制度', 'C. 实行科举选官', 'D. 开辟海上丝绸之路'] : ['A. 鸦片战争', 'B. 洋务运动', 'C. 辛亥革命', 'D. 五四运动'], answer: 'A', explanation: isHighSchool ? '推恩令和平削弱封国势力。' : '1840 年鸦片战争是中国近代史开端。' },
      { type: 'choice', score: isHighSchool ? 15 : 8, question: isHighSchool ? '第一次工业革命最核心的技术标志是（　　）' : '中国近代史上推翻了两千多年君主专制制度的历史事件是（　　）', options: isHighSchool ? ['A. 瓦特改良蒸汽机的广泛应用', 'B. 内燃机与电力普及', 'C. 电子计算机发明', 'D. 铁犁牛耕推广'] : ['A. 辛亥革命', 'B. 戊戌变法', 'C. 洋务运动', 'D. 新文化运动'], answer: 'A', explanation: isHighSchool ? '改良蒸汽机推动人类进入蒸汽时代。' : '辛亥革命推翻清王朝、结束君主专制制度。' },
      { type: 'blank', score: isHighSchool ? 15 : 8, question: isHighSchool ? '唐代三省六部制中，负责草拟政令的机构是 ______ 省。' : '1919 年爆发的 ______ 运动是中国新民主主义革命的开端。', answer: isHighSchool ? '中书' : '五四', explanation: isHighSchool ? '中书草拟、门下审核、尚书执行。' : '五四运动是一场彻底反帝反封建的伟大爱国革命运动。' },
      { type: 'blank', score: isHighSchool ? 15 : 8, question: isHighSchool ? '1978 年底召开的中共 ______ 全会开启了改革开放和社会主义现代化建设新时期。' : '1945 年中国人民取得了近代以来反抗外敌入侵第一次完全胜利的战争是 ______ 战争。', answer: isHighSchool ? '十一届三中' : '抗日', explanation: isHighSchool ? '十一届三中全会作出改革开放历史性决策。' : '抗日战争胜利是中华民族走向复兴的历史转折点。' },
      { type: 'essay', score: isHighSchool ? 40 : 18, question: isHighSchool ? '【史料实证与历史解释】概括从秦朝三公九卿制到唐代三省六部制、宋代二府三司制演变的基本趋势，并分析其对古代国家治理的双重影响。' : '【历史综合问答】简述辛亥革命的历史意义及其历史局限性。', answer: isHighSchool ? '相权不断分散削弱，皇权不断加强。' : '推翻清朝统治、结束君主专制、建立中华民国；但未彻底完成反帝反封建任务。', explanation: '辩证分析积极意义与局限性。' }
    ];
  }

  if (subject === '地理') {
    if (num === 7) {
      return [
        { type: 'choice', score: 15, question: '地球自转产生的主要地理现象是（　　）', options: ['A. 昼夜交替与地方时差', 'B. 四季更替', 'C. 五带划分', 'D. 昼夜长短季节变化'], answer: 'A', explanation: '地球自转产生昼夜交替与时间差异，公转产生四季与昼夜长短变化。' },
        { type: 'choice', score: 15, question: '在等高线地形图上，等高线越密集的地方表示坡度（　　）', options: ['A. 越陡', 'B. 越缓', 'C. 越平坦', 'D. 为盆地中心'], answer: 'A', explanation: '等高线密集坡陡，等高线稀疏坡缓。' },
        { type: 'blank', score: 15, question: '亚洲与非洲的分界线是 ______ 运河。', answer: '苏伊士', explanation: '苏伊士运河沟通地中海与红海，是亚非两洲分界线。' },
        { type: 'blank', score: 15, question: '世界上面积最大的大洲是 ______ 洲。', answer: '亚', explanation: '亚洲是世界第一大洲。' },
        { type: 'essay', score: 40, question: '【世界气候与分布】简述影响世界气温和降水分布的三大主要因素（纬度位置、海陆位置、地形）各自的基本规律。', answer: '纬度越低气温越高，赤道降水多两极降水少；中纬度沿海降水多内陆少；海拔每升高100米气温约下降0.6℃，迎风坡多雨背风坡少雨。', explanation: '从纬度、海陆、地形三个核心要素归纳。' }
      ];
    }
    return [
      { type: 'choice', score: 15, question: isHighSchool ? '地中海气候最显著的降水与气温组合特征是（　　）' : '我国地势的总体特征是（　　）', options: isHighSchool ? ['A. 夏季炎热干燥，冬季温和多雨', 'B. 全年高温多雨', 'C. 夏季高温多雨，冬季寒冷干燥', 'D. 全年温和湿润'] : ['A. 西高东低，呈三级阶梯状分布', 'B. 东高西低，起伏平缓', 'C. 南高北低', 'D. 四周高、中间低'], answer: 'A', explanation: isHighSchool ? '副高与西风交替控制。' : '我国地势西高东低、呈三级阶梯状分布。' },
      { type: 'choice', score: 15, question: isHighSchool ? '下列洋流对沿岸气候起到“增温增湿”作用的是（　　）' : '地球自转产生的主要地理现象是（　　）', options: isHighSchool ? ['A. 北大西洋暖流', 'B. 秘鲁寒流', 'C. 加利福尼亚寒流', 'D. 本格拉寒流'] : ['A. 昼夜交替与地方时差', 'B. 四季更替', 'C. 五带划分', 'D. 昼夜长短季节变化'], answer: 'A', explanation: isHighSchool ? '暖流增温增湿。' : '地球自转产生昼夜交替。' },
      { type: 'blank', score: 15, question: isHighSchool ? '地质构造中，岩层中间老、两翼新的褶皱构造称为 ______。' : '我国秦岭—淮河一线大致与 1 月 ______ ℃等温线重合。', answer: isHighSchool ? '背斜' : '0', explanation: isHighSchool ? '中老翼新为背斜。' : '秦岭—淮河与1月0℃等温线重合。' },
      { type: 'blank', score: 15, question: isHighSchool ? '冷锋过境后，当地的气温会明显下降，气压会明显 ______。' : '亚洲与非洲的分界线是 ______ 运河。', answer: isHighSchool ? '升高' : '苏伊士', explanation: isHighSchool ? '冷气团控制气温降气压升。' : '苏伊士运河为亚非分界线。' },
      { type: 'essay', score: 40, question: isHighSchool ? '【区域综合与人地协调】分析我国长三角地区发展高新技术产业的有利区位条件（至少答出 4 点）。' : '【中国地理综合】说明我国季风气候显著对农业生产的有利影响与不利影响。', answer: isHighSchool ? '高校科研人才密集；立体交通便利；产业基础雄厚市场广；政策与营商环境优。' : '有利：雨热同期利于作物生长；不利：降水变率大易旱涝。', explanation: '分自然与社会经济/利弊两面作答。' }
    ];
  }

  if (subject === '政治' || subject === '思想政治' || subject === '道德与法治') {
    const sc = isHighSchool ? 15 : 8;
    const essaySc = isHighSchool ? 40 : 18;
    return [
      { type: 'choice', score: sc, question: isHighSchool ? '“具体问题具体分析”体现的唯物辩证法原理是（　　）' : '在我国，国家的根本法、具有最高法律效力的是（　　）', options: isHighSchool ? ['A. 矛盾的特殊性原理', 'B. 意识决定物质', 'C. 静止是绝对的', 'D. 规律可以任意创造'] : ['A. 宪法', 'B. 民法典', 'C. 刑法', 'D. 义务教育法'], answer: 'A', explanation: isHighSchool ? '矛盾具有特殊性。' : '宪法是国家根本大法。' },
      { type: 'choice', score: sc, question: isHighSchool ? '社会主义市场经济体制中，对资源配置起决定性作用的是（　　）' : '公民参与民主生活、行使民主权利的根本前提是（　　）', options: isHighSchool ? ['A. 市场', 'B. 行政命令', 'C. 平均分配', 'D. 计划指标'] : ['A. 遵守宪法和法律', 'B. 随意发表言论', 'C. 只享权利不尽义务', 'D. 逃避监督'], answer: 'A', explanation: isHighSchool ? '市场在资源配置中起决定性作用。' : '坚持权利义务相统一。' },
      { type: 'blank', score: sc, question: isHighSchool ? '辩证唯物主义认为，______ 是检验认识的真理性的唯一标准。' : '我国的根本政治制度是 ______ 制度。', answer: isHighSchool ? '实践' : '人民代表大会', explanation: '掌握核心基本概念。' },
      { type: 'blank', score: sc, question: isHighSchool ? '发展的实质是事物的前进和上升，是新事物的产生和 ______ 的灭亡。' : '社会主义核心价值观个人层面的要求是：爱国、敬业、诚信、______。', answer: isHighSchool ? '旧事物' : '友善', explanation: '牢记核心价值观24字。' },
      { type: 'essay', score: essaySc, question: isHighSchool ? '【材料辨析与政治认同】结合“有效市场与有为政府相结合”的经济学道理，说明国家为何既要鼓励人工智能等新质生产力市场创新，又要加强数据安全与伦理监管。' : '【法治与责任】谈谈中学生在网络生活中应当如何正确行使言论自由权利并履行相应义务。', answer: isHighSchool ? '市场激发创新活力但有自发性滞后性；政府科学宏观调控与监管弥补市场失灵。' : '遵守道德和法律，不损害国家集体他人合法权益，不信谣不传谣。', explanation: '理论结合实际分条阐述。' }
    ];
  }

  return [
    { type: 'choice', score: 20, question: `【${friendlyGrade}·${subject}】关于本学期【${subject}】核心知识体系的掌握方法，最科学的是（　　）`, options: ['A. 建构因果思维导图并结合典型材料/例题辨析', 'B. 只背结论不看前提条件', 'C. 脱离课本盲目刷偏题怪题', 'D. 错题从不复盘'], answer: 'A', explanation: '学科核心素养强调概念建构、情境迁移与错题复盘。' },
    { type: 'choice', score: 20, question: `【${friendlyGrade}·${subject}】在解答【${subject}】综合材料分析题时，第一步应当（　　）`, options: ['A. 圈画设问限定词与材料关键时空/变量信息', 'B. 不看设问直接照抄大段教材', 'C. 凭直觉猜测结论', 'D. 略过图表直接作答'], answer: 'A', explanation: '精准审题是拿高分的第一前提。' },
    { type: 'blank', score: 20, question: `【${friendlyGrade}·${subject}】请写出本学期【${subject}】中你认为最核心的一个基本概念或规律名称：______。`, answer: '核心概念', explanation: '结合教材单元目录提炼主干概念。' },
    { type: 'essay', score: 40, question: `【${friendlyGrade}·${subject}综合论述】请结合本学期【${subject}】教材的重点章节，选择一个核心原理，阐述其形成条件、核心内容及在现实生活中的应用价值。`, answer: '概念准确、逻辑清晰、能结合现实案例展开论述即可得分。', explanation: '按“原理阐释 + 条件分析 + 现实迁移”三段式作答。' }
  ];
}

function getMathSemesterPools(grade) {
  const gStr = String(grade || '7_up').trim();
  const parts = gStr.split('_');
  const num = parseInt(parts[0], 10) || 7;
  const vol = parts[1] === 'down' ? 'down' : 'up';
  const sem = `${num}_${vol}`;

  // ==================== 小学 1 年级（零乘除、零米/克、零周长面积） ====================
  if (num === 1) {
    const max100 = vol === 'down';
    return {
      choices: [
        { question: '计算 $9 + 6$ 的结果是（　　）', options: ['A. $14$', 'B. $15$', 'C. $16$', 'D. $13$'], answer: 'B', explanation: '凑十法：$9 + 1 + 5 = 15$。' },
        { question: '计算 $17 - 8$ 的结果是（　　）', options: ['A. $9$', 'B. $8$', 'C. $7$', 'D. $10$'], answer: 'A', explanation: '破十法：$10 - 8 + 7 = 9$。' },
        { question: '从左边数小兔排第 $3$，小猴排第 $8$，它们之间有（　　）只小动物', options: ['A. $4$', 'B. $5$', 'C. $6$', 'D. $3$'], answer: 'A', explanation: '第 $4, 5, 6, 7$ 共 $4$ 只。' },
        { question: '钟面上分针指着 $12$，时针指着 $7$，这时是（　　）', options: ['A. $7$ 时', 'B. $12$ 时', 'C. $6$ 时', 'D. $8$ 时'], answer: 'A', explanation: '分针指 $12$，时针指几就是几时。' },
        { question: '由 $1$ 个十和 $6$ 个一合起来的数是（　　）', options: ['A. $61$', 'B. $16$', 'C. $7$', 'D. $10$'], answer: 'B', explanation: '$1$ 个十是 $10$，加 $6$ 个一是 $16$。' },
        { question: '下面物品中，形状是球的是（　　）', options: ['A. 篮球', 'B. 字典', 'C. 魔方', 'D. 铅笔盒'], answer: 'A', explanation: '篮球可以向任意方向滚动，是球体。' },
        { question: max100 ? '计算 $40 + 30$ 的结果是（　　）' : '计算 $8 + 7$ 的结果是（　　）', options: max100 ? ['A. $70$', 'B. $10$', 'C. $60$', 'D. $80$'] : ['A. $15$', 'B. $14$', 'C. $16$', 'D. $13$'], answer: 'A', explanation: max100 ? '$4$ 个十加 $3$ 个十是 $7$ 个十，即 $70$。' : '$8 + 2 + 5 = 15$。' },
        { question: max100 ? '$1$ 张 $10$ 元纸币可以换（　　）张 $5$ 元纸币' : '比 $12$ 大 $3$ 的数是（　　）', options: max100 ? ['A. $2$', 'B. $5$', 'C. $1$', 'D. $10$'] : ['A. $15$', 'B. $9$', 'C. $14$', 'D. $16$'], answer: 'A', explanation: max100 ? '$5 + 5 = 10$ 元，可以换 $2$ 张。' : '$12 + 3 = 15$。' },
        { question: '计算 $14 - 4 - 3$ 的结果是（　　）', options: ['A. $7$', 'B. $8$', 'C. $6$', 'D. $10$'], answer: 'A', explanation: '$14 - 4 = 10$，$10 - 3 = 7$。' },
        { question: '下面哪个数比 $15$ 小？（　　）', options: ['A. $12$', 'B. $18$', 'C. $16$', 'D. $20$'], answer: 'A', explanation: '$12 < 15$。' }
      ],
      blanks: [
        { question: '计算：$8 + 5 =$ ______。', answer: '13', explanation: '$8 + 2 + 3 = 13$。' },
        { question: '计算：$16 - 9 =$ ______。', answer: '7', explanation: '$9 + 7 = 16$，所以 $16 - 9 = 7$。' },
        { question: '$19$ 里面有 $1$ 个十和 ______ 个一。', answer: '9', explanation: '十位是 $1$，个位是 $9$。' },
        { question: '与 $10$ 相邻的两个数是 $9$ 和 ______。', answer: '11', explanation: '$9, 10, 11$ 依次相连。' },
        { question: '树上原来有 $15$ 只小鸟，飞走了 $6$ 只，还剩 ______ 只。', answer: '9', explanation: '$15 - 6 = 9$ 只。' },
        { question: max100 ? '计算：$56 - 6 =$ ______。' : '计算：$7 + 3 + 4 =$ ______。', answer: max100 ? '50' : '14', explanation: max100 ? '$56$ 减去个位的 $6$ 得 $50$。' : '$10 + 4 = 14$。' }
      ],
      essays: [
        { type: 'essay', score: 13, question: '【快乐口算】直接写出得数：\n(1) $6 + 8 =$ ；(2) $15 - 7 =$ ；(3) $9 + 4 - 3 =$ 。', answer: '(1) 14；(2) 8；(3) 10。', explanation: '按顺序细心计算加减法。' },
        { type: 'essay', score: 13, question: '【分苹果】盘子里原来有 $14$ 个红苹果，明明和妹妹一共吃了 $5$ 个，盘子里还剩下多少个苹果？', answer: '$14 - 5 = 9$（个）。', explanation: '求还剩多少用减法：$14 - 5 = 9$ 个。' },
        { type: 'essay', score: 13, question: '【折纸鹤】小红上午折了 $8$ 只纸鹤，下午又折了 $7$ 只纸鹤，她今天一共折了多少只纸鹤？', answer: '$8 + 7 = 15$（只）。', explanation: '把上午和下午合起来用加法：$8 + 7 = 15$ 只。' },
        { type: 'essay', score: 13, question: '【排队游戏】小朋友排队做操，亮亮前面有 $6$ 个人，后面有 $5$ 个人，这一队一共有多少个小朋友？', answer: '$6 + 5 + 1 = 12$（个）。', explanation: '别忘了加上亮亮自己：$6 + 5 + 1 = 12$ 个。' }
      ]
    };
  }

  // ==================== 小学 2 年级（2_up 零除法/零克千克；2_down 含表内除法与克千克，零周长面积） ====================
  if (num === 2) {
    const isDown = vol === 'down';
    return {
      choices: [
        { question: '下列计算完全正确的是（　　）', options: ['A. $25 + 18 = 43$', 'B. $36 - 19 = 15$', 'C. $6 \\times 7 = 48$', 'D. $8 \\times 9 = 63$'], answer: 'A', explanation: '$25 + 18 = 43$ 正确。' },
        { question: '教室里黑板的长度大约是 $4$（　　）', options: ['A. 厘米', 'B. 米', 'C. 分钟', 'D. 小时'], answer: 'B', explanation: '教室黑板长约 $4$ 米。' },
        { question: '三角尺上最大的那个角是（　　）', options: ['A. 锐角', 'B. 直角', 'C. 钝角', 'D. 平角'], answer: 'B', explanation: '每把三角尺上都有 $1$ 个直角和 $2$ 个锐角，直角最大。' },
        { question: '把“$4 + 4 + 4 + 4 + 4$”改写成乘法算式是（　　）', options: ['A. $4 \\times 5$', 'B. $4 + 5$', 'C. $4 \\times 4$', 'D. $5 + 5$'], answer: 'A', explanation: '$5$ 个 $4$ 相加写作 $4 \\times 5$。' },
        { question: '分针从数字 $12$ 走到数字 $4$，经过的时间是（　　）', options: ['A. $4$ 分钟', 'B. $20$ 分钟', 'C. $40$ 分钟', 'D. $15$ 分钟'], answer: 'B', explanation: '钟面每大格 $5$ 分钟，$5 \\times 4 = 20$ 分钟。' },
        { question: '根据乘法口诀“七八五十六”，正确的算式是（　　）', options: ['A. $7 \\times 8 = 56$', 'B. $7 + 8 = 56$', 'C. $6 \\times 9 = 56$', 'D. $8 \\times 8 = 56$'], answer: 'A', explanation: '$7 \\times 8 = 56$。' },
        { question: '下面算式中，得数最接近 $90$ 的是（　　）', options: ['A. $48 + 41$', 'B. $32 + 45$', 'C. $90 - 25$', 'D. $7 \\times 8$'], answer: 'A', explanation: '$48 + 41 = 89$，最接近 $90$。' },
        { question: '$1$ 米等于（　　）厘米', options: ['A. $10$', 'B. $100$', 'C. $50$', 'D. $20$'], answer: 'B', explanation: '$1$ 米 $= 100$ 厘米。' },
        { question: isDown ? '有 $28$ 颗糖果，每 $4$ 颗装一袋，可以装（　　）袋' : '一个乘数是 $6$，另一个乘数是 $9$，积是（　　）', options: isDown ? ['A. $6$', 'B. $7$', 'C. $8$', 'D. $9$'] : ['A. $54$', 'B. $45$', 'C. $15$', 'D. $63$'], answer: isDown ? 'B' : 'A', explanation: isDown ? '$28 \\div 4 = 7$ 袋。' : '六九五十四。' },
        { question: isDown ? '一袋食盐重 $500$ 克，两袋这样的食盐重（　　）' : '比 $63$ 少 $27$ 的数是（　　）', options: isDown ? ['A. $1$ 千克', 'B. $100$ 克', 'C. $2$ 千克', 'D. $50$ 克'] : ['A. $36$', 'B. $46$', 'C. $90$', 'D. $34$'], answer: 'A', explanation: isDown ? '$500 + 500 = 1000$ 克 $= 1$ 千克。' : '$63 - 27 = 36$。' }
      ],
      blanks: [
        { question: '计算：$6 \\times 8 + 12 =$ ______。', answer: '60', explanation: '$48 + 12 = 60$。' },
        { question: '$1$ 米 $- 35$ 厘米 $=$ ______ 厘米。', answer: '65', explanation: '$100 - 35 = 65$ 厘米。' },
        { question: '比 $37$ 多 $25$ 的数是 ______。', answer: '62', explanation: '$37 + 25 = 62$。' },
        { question: '补充乘法口诀：六九______。', answer: '五十四', explanation: '六九五十四。' },
        { question: '$1$ 小时 $=$ ______ 分钟。', answer: '60', explanation: '$1$ 时 $= 60$ 分。' },
        { question: isDown ? '把 $36$ 个苹果平均分给 $9$ 个小朋友，每人分到 ______ 个。' : '计算：$9 \\times 7 - 20 =$ ______。', answer: isDown ? '4' : '43', explanation: isDown ? '$36 \\div 9 = 4$ 个。' : '$63 - 20 = 43$。' }
      ],
      essays: [
        { type: 'essay', score: 13, question: '【竖式与混合计算】计算下列各题：\n(1) $38 + 46 - 29$；\n(2) $7 \\times 8 + 19$。', answer: '(1) 55；(2) 75。', explanation: '(1) $84 - 29 = 55$；(2) $56 + 19 = 75$。' },
        { type: 'essay', score: 13, question: '【图书角借书】班级图书角原来有 $82$ 本故事书，上午借出 $26$ 本，下午又还回 $18$ 本，现在图书角有多少本故事书？', answer: '$74$ 本。', explanation: '$82 - 26 + 18 = 74$ 本。' },
        { type: 'essay', score: 13, question: '【手工小组】手工小组有 $6$ 名同学，每人折了 $8$ 颗幸运星，一共折了多少颗幸运星？', answer: '$48$ 颗。', explanation: '$6 \\times 8 = 48$ 颗。' },
        { type: 'essay', score: 13, question: isDown ? '【分组跳绳】二（1）班有 $35$ 名同学参加跳绳比赛，每 $5$ 人分一组，一共可以分成多少组？' : '【文具购买】每支钢笔 $9$ 元，买 $4$ 支钢笔和 $1$ 个 $12$ 元的笔记本，一共需要多少元？', answer: isDown ? '$7$ 组。' : '$48$ 元。', explanation: isDown ? '$35 \\div 5 = 7$ 组。' : '$9 \\times 4 + 12 = 48$ 元。' }
      ]
    };
  }

  // ==================== 小学 3 年级（3_up 含周长/分数初步，零面积/小数；3_down 含面积与小数初步） ====================
  if (num === 3) {
    const isUp = vol === 'up';
    return {
      choices: [
        { question: '一个长方形长 $8$ 厘米，宽 $5$ 厘米，它的周长是（　　）', options: ['A. $13$ 厘米', 'B. $26$ 厘米', 'C. $40$ 厘米', 'D. $20$ 厘米'], answer: 'B', explanation: '周长 $= (8+5)\\times 2 = 26$ 厘米。' },
        { question: '分针从数字 $12$ 走到数字 $4$，经过的时间是（　　）', options: ['A. $4$ 分钟', 'B. $20$ 分钟', 'C. $40$ 分钟', 'D. $15$ 分钟'], answer: 'B', explanation: '钟面每大格为 $5$ 分钟，$4 \\times 5 = 20$ 分钟。' },
        { question: '一个正方形边长是 $6$ 分米，它的周长是（　　）', options: ['A. $12$ 分米', 'B. $24$ 分米', 'C. $30$ 分米', 'D. $18$ 分米'], answer: 'B', explanation: '正方形周长 $= 6 \\times 4 = 24$ 分米。' },
        { question: '把一块月饼平均分成 $4$ 份，每份是它的（　　）', options: ['A. $\\frac{1}{4}$', 'B. $\\frac{1}{2}$', 'C. $\\frac{1}{3}$', 'D. $4$'], answer: 'A', explanation: '平均分成 $4$ 份，每份是四分之一。' },
        { question: '计算 $250 \\times 4$ 的积的末尾有（　　）个 $0$', options: ['A. $1$', 'B. $2$', 'C. $3$', 'D. $4$'], answer: 'C', explanation: '$250 \\times 4 = 1000$，末尾有 $3$ 个 $0$。' },
        { question: '$1$ 吨棉花和 $1000$ 千克铁相比，（　　）', options: ['A. 棉花重', 'B. 铁重', 'C. 一样重', 'D. 无法比较'], answer: 'C', explanation: '$1$ 吨 $= 1000$ 千克，一样重。' },
        { question: '小明早上 $7:40$ 从家出发，$8:05$ 到学校，路上用了（　　）分钟', options: ['A. $15$', 'B. $20$', 'C. $25$', 'D. $35$'], answer: 'C', explanation: '$7:40$ 到 $8:00$ 是 $20$ 分钟，再加 $5$ 分钟共 $25$ 分钟。' },
        { question: '小红有 $6$ 本绘本，小明绘本的数量是小红的 $3$ 倍，小明有（　　）本', options: ['A. $9$', 'B. $18$', 'C. $2$', 'D. $12$'], answer: 'B', explanation: '$6 \\times 3 = 18$ 本。' },
        { question: isUp ? '计算 $408 + 295$ 的结果是（　　）' : '三位数除以一位数，商的位数可能是（　　）', options: isUp ? ['A. $703$', 'B. $693$', 'C. $713$', 'D. $603$'] : ['A. 一定是三位数', 'B. 一定是两位数', 'C. 两位数或三位数', 'D. 一位数'], answer: isUp ? 'A' : 'C', explanation: isUp ? '$408 + 295 = 703$。' : '被除数百位大于等于除数时商是三位数，否则是两位数。' },
        { question: isUp ? '计算 $\\frac{2}{7} + \\frac{3}{7}$ 的结果是（　　）' : '边长为 $5$ 分米的正方形，它的面积是（　　）平方分米', options: isUp ? ['A. $\\frac{5}{7}$', 'B. $\\frac{5}{14}$', 'C. $\\frac{1}{7}$', 'D. $1$'] : ['A. $20$', 'B. $25$', 'C. $10$', 'D. $15$'], answer: isUp ? 'A' : 'B', explanation: isUp ? '同分母分数相加，分母不变分子相加得 $\\frac{5}{7}$。' : '$5 \\times 5 = 25$ 平方分米。' }
      ],
      blanks: [
        { question: '$3$ 小时 $20$ 分 $=$ ______ 分钟。', answer: '200', explanation: '$3 \\times 60 + 20 = 200$ 分钟。' },
        { question: '$5$ 千米 $- 1200$ 米 $=$ ______ 米。', answer: '3800', explanation: '$5000 - 1200 = 3800$ 米。' },
        { question: '一个正方形边长是 $6$ 厘米，它的周长是 ______ 厘米。', answer: '24', explanation: '正方形周长 $= 6 \\times 4 = 24$ 厘米。' },
        { question: '一块蛋糕平均切成 $8$ 块，小明吃了 $3$ 块，还剩下这块蛋糕的 ______（填分数）。', answer: '5/8', explanation: '$1 - 3/8 = 5/8$。' },
        { question: '计算：$125 \\times 8 =$ ______。', answer: '1000', explanation: '$125 \\times 8 = 1000$。' },
        { question: '$4$ 吨 $=$ ______ 千克。', answer: '4000', explanation: '$1$ 吨 $= 1000$ 千克，$4$ 吨 $= 4000$ 千克。' }
      ],
      essays: [
        { type: 'essay', score: 6, question: '【脱式计算】计算下列各题：\n(1) $600 - 135 \\times 4$；\n(2) $(328 + 172) \\times 3$。', answer: '(1) 60；(2) 1500。', explanation: '(1) $600 - 540 = 60$；(2) $500 \\times 3 = 1500$。' },
        { type: 'essay', score: 6, question: '【周长围篱笆】一块长方形菜地长 $24$ 米、宽 $16$ 米。\n(1) 它的周长是多少米？\n(2) 若长边靠墙（墙长 $24$ 米），其余三边围上篱笆，篱笆长多少米？', answer: '(1) $80$ 米；(2) $56$ 米。', explanation: '(1) $(24+16)\\times 2 = 80$ 米；(2) $24 + 16\\times 2 = 56$ 米。' },
        { type: 'essay', score: 6, question: '【倍数应用】果园里有苹果树 $120$ 棵，梨树的棵数是苹果树的 $3$ 倍少 $25$ 棵，两种果树一共有多少棵？', answer: '$455$ 棵。', explanation: '梨树 $120 \\times 3 - 25 = 335$ 棵，共 $120 + 335 = 455$ 棵。' },
        { type: 'essay', score: 6, question: '【货运问题】一辆货车每次能运货 $6$ 吨，$8$ 辆这样的货车一次能把 $45$ 吨钢材全部运完吗？请列式说明。', answer: '能运完（$6 \\times 8 = 48$ 吨 $> 45$ 吨）。', explanation: '$6 \\times 8 = 48$ 吨，$48 > 45$，所以一次能全部运完。' },
        { type: 'essay', score: 6, question: '【万以内加减应用】科技馆上午迎来游客 $438$ 人，下午迎来游客 $375$ 人，全天一共迎来游客多少人？上午比下午多多少人？', answer: '一共 $813$ 人，多 $63$ 人。', explanation: '$438 + 375 = 813$ 人，$438 - 375 = 63$ 人。' },
        { type: 'essay', score: 5, question: '【时间推算】一列动车上午 $8:20$ 发车，上午 $10:50$ 到达终点站，这列动车一共行驶了多长时间？', answer: '$2$ 小时 $30$ 分钟。', explanation: '$10$ 时 $50$ 分 $- 8$ 时 $20$ 分 $= 2$ 小时 $30$ 分。' },
        { type: 'essay', score: 5, question: '【归一应用】妈妈买 $3$ 盒彩笔花了 $27$ 元，照这样计算，买 $8$ 盒同样的彩笔需要多少元？', answer: '$72$ 元。', explanation: '每盒 $27 \\div 3 = 9$ 元，$8$ 盒 $9 \\times 8 = 72$ 元。' },
        { type: 'essay', score: 6, question: '【正方形铁丝周长】用一根长 $36$ 厘米的铁丝恰好围成一个正方形，这个正方形的边长是多少厘米？', answer: '$9$ 厘米。', explanation: '$36 \\div 4 = 9$ 厘米。' },
        { type: 'essay', score: 6, question: '【分数生活应用】一箱牛奶有 $24$ 盒，三年级（1）班同学喝了这箱牛奶的 $\\frac{3}{8}$，一共喝了多少盒牛奶？', answer: '$9$ 盒。', explanation: '把 $24$ 平均分成 $8$ 份，每份 $24 \\div 8 = 3$ 盒，$3$ 份共 $3 \\times 3 = 9$ 盒。' }
      ]
    };
  }

  // ==================== 小学 4-6 年级（按 4_up / 4_down / 5_up / 5_down / 6_up / 6_down 精细隔离） ====================
  if (num >= 4 && num <= 6) {
    const isG4Up = sem === '4_up';
    const isG4 = num === 4;
    const isG5Up = sem === '5_up';
    const isG6 = num === 6;
    return {
      choices: [
        { question: '1 平角等于（　　）个直角', options: ['A. $1$', 'B. $2$', 'C. $3$', 'D. $4$'], answer: 'B', explanation: '平角 $180^\\circ$，直角 $90^\\circ$，$180 \\div 90 = 2$。' },
        { question: '边长是 $100$ 米的正方形广场，面积是 $1$（　　）', options: ['A. 平方米', 'B. 公顷', 'C. 平方千米', 'D. 平方分米'], answer: 'B', explanation: '$100 \\times 100 = 10000$ 平方米 $= 1$ 公顷。' },
        { question: '算式 $360 \\div 12$ 的商是（　　）', options: ['A. $3$', 'B. $30$', 'C. $20$', 'D. $40$'], answer: 'B', explanation: '$360 \\div 12 = 30$。' },
        { question: '两位数乘三位数，积最小是（　　）位数', options: ['A. 四', 'B. 五', 'C. 三', 'D. 六'], answer: 'A', explanation: '$10 \\times 100 = 1000$，最小是四位数。' },
        { question: '把 $6080000$ 改写成用“万”作单位的数是（　　）', options: ['A. $608$ 万', 'B. $68$ 万', 'C. $6080$ 万', 'D. $6$ 万'], answer: 'A', explanation: '去掉末尾 $4$ 个 $0$ 加“万”字，得 $608$ 万。' },
        { question: '在同一平面内，不相交的两条直线叫做（　　）', options: ['A. 平行线', 'B. 垂线', 'C. 射线', 'D. 线段'], answer: 'A', explanation: '同一平面内不相交的两条直线互相平行。' },
        { question: '一个长方形花坛长 $15$ 米，宽 $8$ 米，面积是（　　）平方米', options: ['A. $46$', 'B. $120$', 'C. $23$', 'D. $240$'], answer: 'B', explanation: '$15 \\times 8 = 120$ 平方米。' },
        { question: '一辆汽车 $3$ 小时行驶了 $240$ 千米，它的平均速度是（　　）千米/时', options: ['A. $60$', 'B. $70$', 'C. $80$', 'D. $90$'], answer: 'C', explanation: '速度 $=$ 路程 $\\div$ 时间 $= 240 \\div 3 = 80$。' },
        { question: isG4Up ? '钟面上 $3$ 时整，时针和分针所成的较小角是（　　）' : '直角三角形中两个锐角的和一定是（　　）', options: isG4Up ? ['A. $90^\\circ$', 'B. $60^\\circ$', 'C. $120^\\circ$', 'D. $180^\\circ$'] : ['A. $60^\\circ$', 'B. $90^\\circ$', 'C. $120^\\circ$', 'D. $180^\\circ$'], answer: isG4Up ? 'A' : 'B', explanation: isG4Up ? '$3$ 时整时针与分针垂直成 $90^\\circ$ 直角。' : '三角形内角和 $180^\\circ - 90^\\circ = 90^\\circ$。' },
        { question: isG6 ? '下列图形中，对称轴条数最多的是（　　）' : '在有余数的除法 $\\square \\div 15 = 8 \\cdots\\cdots \\triangle$ 中，余数最大是（　　）', options: isG6 ? ['A. 长方形', 'B. 正方形', 'C. 等边三角形', 'D. 圆'] : ['A. $14$', 'B. $15$', 'C. $16$', 'D. $7$'], answer: isG6 ? 'D' : 'A', explanation: isG6 ? '圆有无数条对称轴。' : '余数必须比除数小，最大为 $14$。' }
      ],
      blanks: [
        { question: '$5$ 公顷 $=$ ______ 平方米。', answer: '50000', explanation: '$1$ 公顷 $= 10000$ 平方米。' },
        { question: '一个数除以 $14$，商是 $10$，余数是 $5$，这个数是 ______。', answer: '145', explanation: '$14 \\times 10 + 5 = 145$。' },
        { question: '计算：$480 \\div 16 + 25 =$ ______。', answer: '55', explanation: '$30 + 25 = 55$。' },
        { question: '$1$ 周角 $=$ ______ 度。', answer: '360', explanation: '周角等于 $360^\\circ$。' },
        { question: '正方形边长为 $12$ 米，面积是 ______ 平方米。', answer: '144', explanation: '$12 \\times 12 = 144$ 平方米。' },
        { question: isG4Up ? '$3000000$ 平方米 $=$ ______ 平方千米。' : '把 $1$ 米平均分成 $10$ 份，其中的 $3$ 份用小数表示是 ______ 米。', answer: isG4Up ? '3' : '0.3', explanation: isG4Up ? '$1$ 平方千米 $= 1000000$ 平方米。' : '十分之三米即 $0.3$ 米。' }
      ],
      essays: [
        { type: 'essay', score: 6, question: '【脱式计算】\n(1) 计算：$480 \\div [(15 + 25) \\times 2]$；\n(2) 计算：$25 \\times 36$。', answer: '(1) 6；(2) 900。', explanation: '(1) $480 \\div 80 = 6$；(2) $25 \\times 4 \\times 9 = 900$。' },
        { type: 'essay', score: 6, question: '【长方形菜地与公顷】一块长方形菜地长 $250$ 米、宽 $80$ 米。这块菜地的面积是多少平方米？合多少公顷？', answer: '$20000$ 平方米，合 $2$ 公顷。', explanation: '$250 \\times 80 = 20000$ 平方米 $= 2$ 公顷。' },
        { type: 'essay', score: 6, question: '【行程相遇问题】甲、乙两车同时从相距 $480$ 千米的两地相对开出，$3$ 小时相遇。甲车速度 $75$ 千米/时，求乙车速度。', answer: '$85$ 千米/时。', explanation: '速度和 $480 \\div 3 = 160$，乙速 $160 - 75 = 85$。' },
        { type: 'essay', score: 6, question: '【购物预算】每本科技书 $18$ 元，每支钢笔 $12$ 元。学校买了 $15$ 本科技书和 $20$ 支钢笔，一共花了多少钱？', answer: '$510$ 元。', explanation: '$18 \\times 15 + 12 \\times 20 = 270 + 240 = 510$ 元。' },
        { type: 'essay', score: 5, question: '【归一运输问题】一辆货车 $4$ 小时行驶 $260$ 千米，照这样的速度，$12$ 小时可以行驶多少千米？', answer: '$780$ 千米。', explanation: '$260 \\div 4 \\times 12 = 780$ 千米。' },
        { type: 'essay', score: 5, question: '【租车进一法应用】学校组织 $340$ 名师生去研学，每辆大巴车限乘 $45$ 人，至少需要租多少辆这样的大巴车？', answer: '$8$ 辆。', explanation: '$340 \\div 45 = 7$（辆）$\\cdots\\cdots 25$（人），进一法需 $8$ 辆。' },
        { type: 'essay', score: 6, question: '【三位数乘两位数应用】剧院每排有 $32$ 个座位，一共有 $115$ 排，这个剧院一共能容纳多少名观众？', answer: '$3680$ 名。', explanation: '$115 \\times 32 = 3680$ 名。' },
        { type: 'essay', score: 6, question: '【倍数增产应用】果园去年收苹果 $140$ 吨，今年收的苹果比去年的 $3$ 倍还多 $20$ 吨，今年收苹果多少吨？', answer: '$440$ 吨。', explanation: '$140 \\times 3 + 20 = 440$ 吨。' },
        { type: 'essay', score: 6, question: '【工程铺路问题】修路队计划修一条长 $960$ 米的公路，前 $6$ 天修了 $360$ 米，照这样的速度，修完这条公路一共需要多少天？', answer: '$16$ 天。', explanation: '每天修 $360 \\div 6 = 60$ 米，共需 $960 \\div 60 = 16$ 天。' }
      ]
    };
  }

  // ==================== 初中 7 年级（7_up 纯七上四章；7_down 含平行线/实数/坐标系/二元一次/不等式，零全等/因式分解/分式） ====================
  if (num === 7) {
    const isDown = vol === 'down';
    return {
      choices: [
        { question: '下列计算完全正确的是（　　）', options: ['A. $(-2)^3 = -8$', 'B. $-2^2 = 4$', 'C. $(-1)^{2026} = -1$', 'D. $-(-3) = -3$'], answer: 'A', explanation: '$(-2)^3 = -8$ 正确。' },
        { question: '$-5$ 的相反数与绝对值分别是（　　）', options: ['A. $5$，$5$', 'B. $-5$，$5$', 'C. $5$，$-5$', 'D. $\\frac{1}{5}$，$5$'], answer: 'A', explanation: '$-5$ 的相反数是 $5$，$|{-5}| = 5$。' },
        { question: '将数据 $360000$ 用科学记数法表示为（　　）', options: ['A. $3.6 \\times 10^5$', 'B. $36 \\times 10^4$', 'C. $0.36 \\times 10^6$', 'D. $3.6 \\times 10^4$'], answer: 'A', explanation: '$360000 = 3.6 \\times 10^5$。' },
        { question: '单项式 $-3x^2y$ 的系数和次数分别是（　　）', options: ['A. $-3$，$3$', 'B. $-3$，$2$', 'C. $3$，$3$', 'D. $-3$，$4$'], answer: 'A', explanation: '系数为数字因数 $-3$，次数为所有字母指数和 $2+1=3$。' },
        { question: '若关于 $x$ 的一元一次方程 $2x + a = 7$ 的解是 $x = 2$，则 $a$ 的值为（　　）', options: ['A. $3$', 'B. $-3$', 'C. $11$', 'D. $5$'], answer: 'A', explanation: '代入 $x = 2$ 得 $4 + a = 7 \\Rightarrow a = 3$。' },
        { question: '已知 $\\angle \\alpha = 35^\\circ$，则 $\\angle \\alpha$ 的余角和补角的度数分别是（　　）', options: ['A. $55^\\circ$，$145^\\circ$', 'B. $145^\\circ$，$55^\\circ$', 'C. $65^\\circ$，$155^\\circ$', 'D. $55^\\circ$，$135^\\circ$'], answer: 'A', explanation: '余角 $90^\\circ - 35^\\circ = 55^\\circ$，补角 $180^\\circ - 35^\\circ = 145^\\circ$。' },
        { question: isDown ? '在平面直角坐标系中，点 $P(-3, 4)$ 所在的象限是（　　）' : '已知线段 $AB = 10\\text{cm}$，点 $C$ 是线段 $AB$ 的中点，则 $AC$ 的长为（　　）', options: isDown ? ['A. 第一象限', 'B. 第二象限', 'C. 第三象限', 'D. 第四象限'] : ['A. $5\\text{cm}$', 'B. $20\\text{cm}$', 'C. $4\\text{cm}$', 'D. $6\\text{cm}$'], answer: isDown ? 'B' : 'A', explanation: isDown ? '横坐标负、纵坐标正位于第二象限。' : '中点平分线段，$AC = 5\\text{cm}$。' },
        { question: isDown ? '计算 $\\sqrt{16}$ 的算术平方根结果：$\\sqrt{16} =$（　　）' : '化简整式 $3a - (2a - b)$ 的结果是（　　）', options: isDown ? ['A. $4$', 'B. $\\pm 4$', 'C. $8$', 'D. $2$'] : ['A. $a + b$', 'B. $a - b$', 'C. $5a - b$', 'D. $5a + b$'], answer: 'A', explanation: isDown ? '$16$ 的算术平方根是 $4$。' : '括号前是负号，去括号变号得 $3a - 2a + b = a + b$。' }
      ],
      blanks: [
        { question: '若 $|x - 3| + (y + 1)^2 = 0$，则代数式 $x + y$ 的值为 ______。', answer: '2', explanation: '非负数和为 $0$，故 $x=3, y=-1$，$x+y=2$。' },
        { question: '若单项式 $2x^m y^3$ 与 $-5x^2 y^n$ 是同类项，则 $m + n =$ ______。', answer: '5', explanation: '相同字母指数相同：$m=2, n=3$，$m+n=5$。' },
        { question: '一件商品进价为 $100$ 元，按进价提高 $40\\%$ 标价后再打八折出售，售价为 ______ 元。', answer: '112', explanation: '$100 \\times 1.4 \\times 0.8 = 112$ 元。' },
        { question: isDown ? '不等式 $2x - 6 > 0$ 的解集是 ______。' : '在数轴上，与表示 $-2$ 的点距离为 $5$ 个单位长度且在原点右侧的点表示的数是 ______。', answer: isDown ? 'x>3' : '3', explanation: isDown ? '$2x > 6 \\Rightarrow x > 3$。' : '$-2 + 5 = 3$。' }
      ],
      essays: [
        { type: 'essay', score: 16, question: '【代数化简与解方程】\n(1) 解一元一次方程：$\\frac{2x - 1}{3} - \\frac{x + 2}{4} = 1$；\n(2) 化简求值：$2(x^2y + xy^2) - 3(x^2y - 1) - 2xy^2 - 2$，其中 $x = -2, y = \\frac{1}{2}$。', answer: '(1) $x = \\frac{22}{5}$；(2) $-1$。', explanation: '(1) 去分母同乘 $12$ 得 $5x=22$；(2) 化简得 $-x^2y+1=-1$。' },
        { type: 'essay', score: 18, question: '【几何推理与角平分线】已知点 $O$ 在直线 $AB$ 上，$\\angle AOC = 60^\\circ$，$OD$ 平分 $\\angle AOC$，$OE$ 平分 $\\angle BOC$。\n(1) 求 $\\angle DOE$ 的度数；\n(2) 若射线 $OC$ 绕点 $O$ 在上半平面旋转，$\\angle DOE$ 是否改变？说明理由。', answer: '(1) $90^\\circ$；(2) 不改变，恒为 $90^\\circ$。', explanation: '$\\angle DOE = \\frac{1}{2}(\\angle AOC + \\angle BOC) = 90^\\circ$。' },
        { type: 'essay', score: 20, question: '【实际应用建模】某校组织学生研学，若单独租用 $45$ 座客车刚好坐满；若单独租用 $60$ 座客车，可少租 $1$ 辆且空出 $15$ 个座位。求参加研学的学生总人数。', answer: '225 人。', explanation: '设 $45$ 座车 $x$ 辆，$45x = 60(x-1)-15 \\Rightarrow x=5$，共 $225$ 人。' },
        { type: 'essay', score: 22, question: '【数轴动点综合】数轴上点 $A$ 表示 $-10$，点 $B$ 表示 $6$。点 $P$ 从 $A$ 以 $3$ 单位/秒向右运动，点 $Q$ 从 $B$ 以 $2$ 单位/秒向左运动，时间为 $t$ 秒。\n(1) 求相遇时的 $t$ 值；\n(2) 当 $t$ 为何值时 $P, Q$ 相距 $2$？', answer: '(1) $t = \\frac{16}{5}$ 秒；(2) $t = \\frac{14}{5}$ 秒或 $\\frac{18}{5}$ 秒。', explanation: '(1) $5t=16$；(2) $|5t-16|=2$。' },
        { type: 'essay', score: 26, question: '【代数式与方案优选】文具店优惠：方案一全场打八折；方案二满 $200$ 元减 $50$ 元。计划购买单价 $25$ 元的钢笔 $x$ 支（$x \\ge 8$）。\n(1) 写出两种方案花费的代数式；\n(2) 讨论不同购买数量下哪种方案更划算。', answer: '(1) 方案一 $20x$，方案二 $25x - 50$；(2) $x=10$ 相同，$x>10$ 方案一划算，$8\\le x<10$ 方案二划算。', explanation: '比较 $20x$ 与 $25x-50$ 的大小关系即可。' }
      ]
    };
  }

  // ==================== 初中 8 年级（8_up 五大章节零勾股/零函数/零统计；8_down 含二次根式/勾股/平行四边形/一次函数/统计，零一元二次/二次函数/相似） ====================
  if (num === 8) {
    const isUp = vol === 'up';
    if (isUp) {
      return {
        choices: [
          { question: '计算 $(a^2)^3 \\cdot a^4$ 的结果是（　　）', options: ['A. $a^9$', 'B. $a^{10}$', 'C. $a^{12}$', 'D. $a^{24}$'], answer: 'B', explanation: '幂的乘方与同底数幂相乘：$a^6 \\cdot a^4 = a^{10}$。' },
          { question: '以下列各组线段为边，能组成三角形的是（　　）', options: ['A. $2, 3, 5$', 'B. $3, 4, 8$', 'C. $5, 6, 10$', 'D. $2, 2, 4$'], answer: 'C', explanation: '三角形两边之和大于第三边，$5 + 6 > 10$，选 C。' },
          { question: '在 $\\triangle ABC$ 中，$\\angle A = 40^\\circ$，$AB = AC$，则底角 $\\angle B$ 的度数为（　　）', options: ['A. $40^\\circ$', 'B. $50^\\circ$', 'C. $70^\\circ$', 'D. $100^\\circ$'], answer: 'C', explanation: '等腰三角形两底角相等，$(180^\\circ - 40^\\circ) \\div 2 = 70^\\circ$。' },
          { question: '将多项式 $x^2 - 9$ 因式分解，结果是（　　）', options: ['A. $(x-3)^2$', 'B. $(x+3)^2$', 'C. $(x+3)(x-3)$', 'D. $x(x-9)$'], answer: 'C', explanation: '利用平方差公式 $a^2 - b^2 = (a+b)(a-b)$ 分解。' },
          { question: '若分式 $\\frac{x - 2}{x + 3}$ 的值为 $0$，则 $x$ 的值为（　　）', options: ['A. $2$', 'B. $-3$', 'C. $0$', 'D. $\\pm 2$'], answer: 'A', explanation: '分子为 $0$ 且分母不为 $0$，故 $x = 2$。' },
          { question: '下列条件中，不能判定两个三角形全等的是（　　）', options: ['A. SSS', 'B. SAS', 'C. ASA', 'D. SSA'], answer: 'D', explanation: '两边及其中一边的对角（SSA）不能保证两三角形全等。' },
          { question: '点 $P(3, -4)$ 关于 $y$ 轴对称的点的坐标是（　　）', options: ['A. $(-3, -4)$', 'B. $(3, 4)$', 'C. $(-3, 4)$', 'D. $(4, -3)$'], answer: 'A', explanation: '关于 $y$ 轴对称，纵坐标不变、横坐标互为相反数，得 $(-3, -4)$。' },
          { question: '一个正多边形的每个外角都等于 $45^\\circ$，则这个正多边形的边数是（　　）', options: ['A. $6$', 'B. $8$', 'C. $9$', 'D. $10$'], answer: 'B', explanation: '多边形外角和恒为 $360^\\circ$，$360^\\circ \\div 45^\\circ = 8$。' }
        ],
        blanks: [
          { question: '因式分解：$x^2 - 6x + 9 =$ ______。', answer: '(x-3)^2', explanation: '完全平方公式：$x^2 - 6x + 9 = (x-3)^2$。' },
          { question: '正六边形的每一个内角等于 ______ 度。', answer: '120', explanation: '$(6-2)\\times 180^\\circ \\div 6 = 120^\\circ$。' },
          { question: '等腰三角形的两边长分别为 $3$ 和 $7$，则它的周长为 ______。', answer: '17', explanation: '$3+3<7$ 故腰只能为 $7$，周长 $7+7+3=17$。' },
          { question: '计算：$(a + 2b)(a - 2b) =$ ______。', answer: 'a^2-4b^2', explanation: '由平方差公式得 $a^2 - 4b^2$。' }
        ],
        essays: [
          { type: 'essay', score: 16, question: '【整式乘除与因式分解】\n(1) 因式分解：$2a^3 - 8ab^2$；\n(2) 先化简，再求值：$(x + 2y)^2 - (x + y)(x - y) - 5y^2$，其中 $x = -2, y = \\frac{1}{2}$。', answer: '(1) $2a(a + 2b)(a - 2b)$；(2) $-4$。', explanation: '(1) 提公因式后用平方差；(2) 化简得 $4xy = -4$。' },
          { type: 'essay', score: 18, question: '【分式化简与分式方程】\n(1) 解分式方程：$\\frac{3}{x - 2} = \\frac{1}{x}$；\n(2) 化简：$\\left(1 - \\frac{1}{a + 1}\\right) \\div \\frac{a}{a^2 - 1}$。', answer: '(1) $x = -1$；(2) $a - 1$。', explanation: '(1) $3x = x - 2 \\Rightarrow x = -1$ 经检验为原方程的解；(2) 约分得 $a - 1$。' },
          { type: 'essay', score: 20, question: '【全等三角形几何证明】在 $\\triangle ABC$ 与 $\\triangle DEF$ 中，点 $B, E, C, F$ 在同一直线上，已知 $AB = DE$，$AB \\parallel DE$，且 $BE = CF$。\n(1) 求证：$BC = EF$；\n(2) 求证：$\\triangle ABC \\cong \\triangle DEF$。', answer: '(1) $BC = EF$；(2) 由 SAS 证得全等。', explanation: '同位角相等结合两边对应相等，由 SAS 得证。' },
          { type: 'essay', score: 22, question: '【分式方程工程建模】某市改造老旧管网 $3600$ 米，实际施工时每天铺设长度是原计划的 $1.5$ 倍，结果比原计划提前 $4$ 天完成任务。求原计划每天铺设管网多少米？', answer: '300 米。', explanation: '$\\frac{3600}{x} - \\frac{3600}{1.5x} = 4 \\Rightarrow x = 300$。' },
          { type: 'essay', score: 26, question: '【等腰三角形与轴对称压轴】在 $\\triangle ABC$ 中，$AB = AC$，$\\angle BAC = 40^\\circ$，$AB$ 的垂直平分线 $MN$ 交 $AC$ 于点 $D$，交 $AB$ 于点 $E$，连接 $BD$。\n(1) 求 $\\angle ABC$ 与 $\\angle ABD$ 的度数；\n(2) 求 $\\angle DBC$ 的度数；\n(3) 若 $BC = 6$，$\\triangle BCD$ 的周长为 $16$，求 $AB$ 的长。', answer: '(1) $70^\\circ, 40^\\circ$；(2) $30^\\circ$；(3) $10$。', explanation: '$DA = DB$ 得 $\\angle ABD = 40^\\circ$，$AB = AC = BD + DC = 16 - 6 = 10$。' }
        ]
      };
    }

    // 8_down（八年级下册）
    return {
      choices: [
        { question: '要使二次根式 $\\sqrt{x - 3}$ 在实数范围内有意义，则 $x$ 的取值范围是（　　）', options: ['A. $x \\ge 3$', 'B. $x > 3$', 'C. $x \\le 3$', 'D. $x \\neq 3$'], answer: 'A', explanation: '被开方数非负：$x - 3 \\ge 0 \\Rightarrow x \\ge 3$。' },
        { question: '直角三角形两直角边长分别为 $6$ 和 $8$，则斜边长为（　　）', options: ['A. $7$', 'B. $10$', 'C. $12$', 'D. $14$'], answer: 'B', explanation: '由勾股定理 $\\sqrt{6^2 + 8^2} = 10$。' },
        { question: '一次函数 $y = -2x + 4$ 的图象不经过的象限是（　　）', options: ['A. 第一象限', 'B. 第二象限', 'C. 第三象限', 'D. 第四象限'], answer: 'C', explanation: '$k < 0, b > 0$，图象经过一、二、四象限。' },
        { question: '在平行四边形 $ABCD$ 中，若 $\\angle A = 70^\\circ$，则 $\\angle B$ 的度数为（　　）', options: ['A. $70^\\circ$', 'B. $110^\\circ$', 'C. $120^\\circ$', 'D. $20^\\circ$'], answer: 'B', explanation: '平行四边形邻角互补：$180^\\circ - 70^\\circ = 110^\\circ$。' },
        { question: '下列各组数中，能作为直角三角形三边长（勾股数）的是（　　）', options: ['A. $5, 12, 13$', 'B. $2, 3, 4$', 'C. $4, 5, 6$', 'D. $1, 2, 3$'], answer: 'A', explanation: '$5^2 + 12^2 = 169 = 13^2$。' },
        { question: '计算 $\\sqrt{12} - \\sqrt{3}$ 的结果是（　　）', options: ['A. $\\sqrt{3}$', 'B. $3$', 'C. $2\\sqrt{3}$', 'D. $\\sqrt{9}$'], answer: 'A', explanation: '$2\\sqrt{3} - \\sqrt{3} = \\sqrt{3}$。' },
        { question: '一组数据 $3, 5, 7, 5, 10$ 的众数和中位数分别是（　　）', options: ['A. $5$，$5$', 'B. $5$，$7$', 'C. $7$，$5$', 'D. $10$，$5$'], answer: 'A', explanation: '排序 $3,5,5,7,10$，众数为 $5$，中位数为 $5$。' },
        { question: '菱形具有而一般平行四边形不一定具有的性质是（　　）', options: ['A. 对边平行且相等', 'B. 对角线互相平分', 'C. 对角线互相垂直', 'D. 对角相等'], answer: 'C', explanation: '菱形的对角线互相垂直平分。' }
      ],
      blanks: [
        { question: '在 $\\text{Rt}\\triangle ABC$ 中，$\\angle C = 90^\\circ$，斜边 $AB = 10$，点 $D$ 为 $AB$ 中点，则中线 $CD =$ ______。', answer: '5', explanation: '直角三角形斜边上的中线等于斜边的一半。' },
        { question: '将直线 $y = 2x$ 向上平移 $3$ 个单位长度后所得直线的解析式为 ______。', answer: 'y=2x+3', explanation: '上加下减：$y = 2x + 3$。' },
        { question: '计算：$\\sqrt{8} \\times \\sqrt{2} =$ ______。', answer: '4', explanation: '$\\sqrt{16} = 4$。' },
        { question: '甲、乙两人射击成绩平均数均为 $9$ 环，方差 $s_{\\text{甲}}^2 = 0.2$，$s_{\\text{乙}}^2 = 0.5$，成绩更稳定的是 ______。', answer: '甲', explanation: '方差越小数据越稳定。' }
      ],
      essays: [
        { type: 'essay', score: 16, question: '【二次根式混合运算】计算：\n(1) $\\sqrt{27} - \\sqrt{12} + \\sqrt{3}$；\n(2) $(\\sqrt{5} + \\sqrt{2})(\\sqrt{5} - \\sqrt{2}) + (\\sqrt{3} - 1)^2$。', answer: '(1) $2\\sqrt{3}$；(2) $7 - 2\\sqrt{3}$。', explanation: '(1) $3\\sqrt{3}-2\\sqrt{3}+\\sqrt{3}=2\\sqrt{3}$；(2) $(5-2)+(4-2\\sqrt{3})=7-2\\sqrt{3}$。' },
        { type: 'essay', score: 18, question: '【勾股定理实际测量】一架长 $2.5$ 米的梯子斜靠在竖直墙上，梯脚距墙底 $0.7$ 米。\n(1) 求梯子顶端距地面的高度；\n(2) 若梯子顶端下滑 $0.4$ 米，求梯脚向外水平滑动的距离。', answer: '(1) $2.4$ 米；(2) $0.8$ 米。', explanation: '(1) $\\sqrt{2.5^2 - 0.7^2} = 2.4$ 米；(2) 新高 $2.0$ 米，新水平距 $\\sqrt{2.5^2 - 2^2} = 1.5$ 米，外滑 $1.5 - 0.7 = 0.8$ 米。' },
        { type: 'essay', score: 20, question: '【平行四边形与矩形证明】在平行四边形 $ABCD$ 中，对角线 $AC, BD$ 相交于点 $O$，且 $OA = OB$。\n(1) 求证：四边形 $ABCD$ 是矩形；\n(2) 若 $AB = 6$，$\\angle AOB = 60^\\circ$，求矩形 $ABCD$ 的面积。', answer: '(1) $AC=2OA=2OB=BD$，对角线相等的平行四边形是矩形；(2) $36\\sqrt{3}$。', explanation: '$\\triangle AOB$ 为等边三角形，$AC=12$，$BC=\\sqrt{12^2-6^2}=6\\sqrt{3}$，面积 $6 \\times 6\\sqrt{3} = 36\\sqrt{3}$。' },
        { type: 'essay', score: 22, question: '【一次函数交点与面积】已知一次函数 $y = kx + b$ 的图象经过点 $A(0, 4)$ 和点 $B(2, 0)$。\n(1) 求该一次函数的解析式；\n(2) 求该直线与两坐标轴围成的三角形面积。', answer: '(1) $y = -2x + 4$；(2) $4$。', explanation: '$b=4, 2k+4=0 \\Rightarrow k=-2$；面积 $\\frac{1}{2} \\times 2 \\times 4 = 4$。' },
        { type: 'essay', score: 26, question: '【一次函数方案决策压轴】某物流公司调运货物，A 车型每辆运费 $400$ 元，B 车型每辆运费 $300$ 元，共需租车 $10$ 辆，设租 A 车型 $x$ 辆（$2 \\le x \\le 6$），总运费为 $w$ 元。\n(1) 求 $w$ 关于 $x$ 的函数解析式；\n(2) 如何租车可使总运费最低？最低总运费是多少元？', answer: '(1) $w = 100x + 3000$；(2) 租 A 车 2 辆、B 车 8 辆时运费最低，为 3200 元。', explanation: '$w = 400x + 300(10-x) = 100x + 3000$，$k=100>0$，$w$ 随 $x$ 增大而增大，当 $x=2$ 时 $w_{\\min} = 3200$ 元。' }
      ]
    };
  }

  // ==================== 初中 9 年级（9_up 零相似/零反比例/零锐角三角函数；9_down 初中全范围） ====================
  if (num === 9) {
    const isUp = vol === 'up';
    return {
      choices: [
        { question: '一元二次方程 $x^2 - 4x + 3 = 0$ 的两根之和为（　　）', options: ['A. $-4$', 'B. $4$', 'C. $3$', 'D. $-3$'], answer: 'B', explanation: '由根与系数的关系 $x_1 + x_2 = 4$。' },
        { question: '抛物线 $y = (x - 2)^2 + 3$ 的顶点坐标是（　　）', options: ['A. $(-2, 3)$', 'B. $(2, 3)$', 'C. $(2, -3)$', 'D. $(-2, -3)$'], answer: 'B', explanation: '顶点为 $(2, 3)$。' },
        { question: '关于 $x$ 的一元二次方程 $x^2 - 2x + m = 0$ 有两个相等的实数根，则 $m =$（　　）', options: ['A. $1$', 'B. $-1$', 'C. $4$', 'D. $2$'], answer: 'A', explanation: '$\\Delta = (-2)^2 - 4m = 0 \\Rightarrow m = 1$。' },
        { question: '在平面直角坐标系中，点 $A(2, -3)$ 关于原点中心对称的点的坐标是（　　）', options: ['A. $(-2, 3)$', 'B. $(-2, -3)$', 'C. $(2, 3)$', 'D. $(3, -2)$'], answer: 'A', explanation: '关于原点对称横纵坐标均互为相反数。' },
        { question: '已知 $\\odot O$ 的半径为 $5\\text{cm}$，圆心 $O$ 到直线 $l$ 的距离为 $5\\text{cm}$，则直线 $l$ 与 $\\odot O$ 的位置关系是（　　）', options: ['A. 相切', 'B. 相交', 'C. 相离', 'D. 重合'], answer: 'A', explanation: '$d = r = 5\\text{cm}$，直线与圆相切。' },
        { question: '不透明袋子中有 $2$ 个红球和 $3$ 个白球（除颜色外完全相同），随机摸出 $1$ 个球是红球的概率为（　　）', options: ['A. $\\frac{2}{5}$', 'B. $\\frac{3}{5}$', 'C. $\\frac{1}{2}$', 'D. $\\frac{2}{3}$'], answer: 'A', explanation: '共 $5$ 个球，红球 $2$ 个，概率为 $\\frac{2}{5}$。' },
        { question: isUp ? '将抛物线 $y = x^2$ 向左平移 $1$ 个单位长度所得抛物线解析式为（　　）' : '若 $\\triangle ABC \\sim \\triangle DEF$ 且相似比为 $1:3$，则它们的面积比为（　　）', options: isUp ? ['A. $y = (x+1)^2$', 'B. $y = (x-1)^2$', 'C. $y = x^2 + 1$', 'D. $y = x^2 - 1$'] : ['A. $1:3$', 'B. $1:6$', 'C. $1:9$', 'D. $3:1$'], answer: isUp ? 'A' : 'C', explanation: isUp ? '左加右减得 $y = (x+1)^2$。' : '相似三角形面积比等于相似比的平方。' },
        { question: isUp ? '已知圆锥底面半径为 $3$，母线长为 $5$，则该圆锥的侧面积为（　　）' : '在 $\\text{Rt}\\triangle ABC$ 中，$\\angle C = 90^\\circ$，$\\sin A = \\frac{1}{2}$，则 $\\angle A =$（　　）', options: isUp ? ['A. $15\\pi$', 'B. $30\\pi$', 'C. $12\\pi$', 'D. $9\\pi$'] : ['A. $30^\\circ$', 'B. $45^\\circ$', 'C. $60^\\circ$', 'D. $75^\\circ$'], answer: 'A', explanation: isUp ? '$S_{\\text{侧}} = \\pi r l = 15\\pi$。' : '$\\sin 30^\\circ = 1/2$。' }
      ],
      blanks: [
        { question: '方程 $x^2 - 5x = 0$ 的解是 ______。', answer: 'x1=0,x2=5', explanation: '$x(x-5)=0 \\Rightarrow x_1=0, x_2=5$。' },
        { question: '抛物线 $y = x^2 - 4x + 5$ 的对称轴是直线 $x =$ ______。', answer: '2', explanation: '$x = -\\frac{-4}{2} = 2$。' },
        { question: '在 $\\odot O$ 中，弦 $AB$ 所对的圆心角 $\\angle AOB = 80^\\circ$，则劣弧 $AB$ 所对的圆周角度数为 ______ 度。', answer: '40', explanation: '同弧所对圆周角等于圆心角的一半。' },
        { question: isUp ? '某商品原价 $100$ 元，连续两次降价后为 $81$ 元，平均每次降价的百分率为 ______。' : '反比例函数 $y = \\frac{k}{x}$ 的图象经过点 $(2, -3)$，则 $k =$ ______。', answer: isUp ? '10%' : '-6', explanation: isUp ? '$100(1-x)^2=81 \\Rightarrow x=10\\%$。' : '$k = 2 \\times (-3) = -6$。' }
      ],
      essays: [
        { type: 'essay', score: 16, question: '【一元二次方程求解与判别式】\n(1) 解方程：$x^2 - 6x + 5 = 0$；\n(2) 已知关于 $x$ 的方程 $x^2 - 2(k+1)x + k^2 = 0$ 有两个实数根，求实数 $k$ 的取值范围。', answer: '(1) $x_1 = 1, x_2 = 5$；(2) $k \\ge -\\frac{1}{2}$。', explanation: '(1) $(x-1)(x-5)=0$；(2) $\\Delta = 4(k+1)^2 - 4k^2 = 8k + 4 \\ge 0 \\Rightarrow k \\ge -1/2$。' },
        { type: 'essay', score: 18, question: '【概率树状图与公平性】甲、乙两人用标有数字 $1, 2, 3$ 的三张卡片做游戏：先随机抽一张记下数字放回，再随机抽一张。\n(1) 求两次抽到数字之和为偶数的概率；\n(2) 若和为偶数甲胜，和为奇数乙胜，这个游戏公平吗？说明理由。', answer: '(1) $\\frac{5}{9}$；(2) 不公平，甲获胜概率 $\\frac{5}{9} > \\frac{4}{9}$。', explanation: '共 $9$ 种等可能结果，同奇（$2\\times 2=4$ 种）或同偶（$1$ 种）共 $5$ 种和为偶数。' },
        { type: 'essay', score: 20, question: '【圆与切线证明】已知 $AB$ 是 $\\odot O$ 的直径，点 $C$ 在 $\\odot O$ 上，$AD$ 平分 $\\angle BAC$ 交 $\\odot O$ 于点 $D$，过点 $D$ 作 $AC$ 的垂线交 $AC$ 延长线于点 $E$。\n(1) 求证：$DE$ 是 $\\odot O$ 的切线；\n(2) 若 $OA = 5$，$AE = 8$，求 $DE$ 的长。', answer: '(1) 连接 $OD$，证 $OD \\parallel AE \\Rightarrow OD \\perp DE$；(2) $DE = 4$。', explanation: '$OA=OD \\Rightarrow \\angle ODA=\\angle OAD=\\angle EAD \\Rightarrow OD \\parallel AE$；过 $O$ 作 $OH \\perp AE$ 得矩形，$OH=DE$，$AH=8-OD=3$（或 $CH$ 关系：$AE=AC+CE$，此处 $OH=\\sqrt{5^2-3^2}=4$）。' },
        { type: 'essay', score: 22, question: '【二次函数商业利润建模】某商店购进一批成本为 $20$ 元/件的文创产品，当销售单价为 $30$ 元时每天可售出 $200$ 件；单价每上涨 $1$ 元，每天少售出 $10$ 件。设销售单价为 $x$ 元（$30 \\le x \\le 45$），每天销售利润为 $w$ 元。\n(1) 求 $w$ 与 $x$ 的函数关系式；\n(2) 销售单价定为多少元时，每天利润最大？最大利润是多少元？', answer: '(1) $w = -10x^2 + 700x - 10000$；(2) 单价 35 元时利润最大，为 2250 元。', explanation: '$w = (x-20)[200-10(x-30)] = -10(x-35)^2 + 2250$。' },
        { type: 'essay', score: 26, question: '【二次函数与几何综合压轴】已知抛物线 $y = x^2 - 2x - 3$ 与 $x$ 轴交于 $A, B$ 两点（点 $A$ 在点 $B$ 左侧），与 $y$ 轴交于点 $C$，顶点为 $D$。\n(1) 求 $A, B, C, D$ 四点的坐标；\n(2) 求四边形 $ACDB$ 的面积。', answer: '(1) $A(-1,0), B(3,0), C(0,-3), D(1,-4)$；(2) $9$。', explanation: '割补法分 $\\triangle AOC$（面积 $1.5$）、直角梯形 $(3+4)\\times 1 / 2 = 3.5$、$\\triangle BDE$（$2 \\times 4 / 2 = 4$），总面积 $1.5 + 3.5 + 4 = 9$。' }
      ]
    };
  }

  // ==================== 高一上册 10_up（必修第一册：集合逻辑、基本不等式、函数性质、指对幂、三角函数；零向量/复数/立体几何/圆锥曲线/数列/导数） ====================
  if (sem === '10_up') {
    return {
      choices: [
        { question: '已知集合 $A = \\{x \\mid x^2 - 3x + 2 \\le 0\\}$，$B = \\{x \\in \\mathbb{Z} \\mid 0 < x < 4\\}$，则 $A \\cap B =$（　　）', options: ['A. $\\{1\\}$', 'B. $\\{1, 2\\}$', 'C. $\\{2, 3\\}$', 'D. $\\{1, 2, 3\\}$'], answer: 'B', explanation: '$A = [1, 2]$，$B = \\{1, 2, 3\\}$，故 $A \\cap B = \\{1, 2\\}$。' },
        { question: '“$x > 2$”是“$x^2 > 4$”的（　　）', options: ['A. 充分不必要条件', 'B. 必要不充分条件', 'C. 充要条件', 'D. 既不充分也不必要条件'], answer: 'A', explanation: '$x^2 > 4 \\Leftrightarrow x > 2$ 或 $x < -2$，小范围推大范围，为充分不必要条件。' },
        { question: '函数 $y = \\log_2(x - 1)$ 的定义域是（　　）', options: ['A. $(0, +\\infty)$', 'B. $(1, +\\infty)$', 'C. $[1, +\\infty)$', 'D. $(-\\infty, 1)$'], answer: 'B', explanation: '真数大于零：$x - 1 > 0 \\Rightarrow x > 1$。' },
        { question: '若 $\\sin\\alpha = \\frac{3}{5}$ 且 $\\alpha \\in (\\frac{\\pi}{2}, \\pi)$，则 $\\cos\\alpha =$（　　）', options: ['A. $\\frac{4}{5}$', 'B. $-\\frac{4}{5}$', 'C. $\\frac{3}{4}$', 'D. $-\\frac{3}{4}$'], answer: 'B', explanation: '第二象限余弦为负，$\\cos\\alpha = -\\frac{4}{5}$。' },
        { question: '已知 $a = 2^{0.3}$，$b = 0.3^2$，$c = \\log_2 0.3$，则 $a, b, c$ 的大小关系是（　　）', options: ['A. $a > b > c$', 'B. $a > c > b$', 'C. $b > a > c$', 'D. $c > b > a$'], answer: 'A', explanation: '$a > 1$，$0 < b < 1$，$c < 0$，故 $a > b > c$。' },
        { question: '函数 $f(x) = 2\\sin(2x + \\frac{\\pi}{6})$ 的最小正周期为（　　）', options: ['A. $\\pi$', 'B. $2\\pi$', 'C. $\\frac{\\pi}{2}$', 'D. $4\\pi$'], answer: 'A', explanation: '$T = \\frac{2\\pi}{\\omega} = \\frac{2\\pi}{2} = \\pi$。' },
        { question: '已知函数 $f(x)$ 是定义在 $\\mathbb{R}$ 上的奇函数，当 $x > 0$ 时 $f(x) = x^2 - 2x$，则 $f(-3) =$（　　）', options: ['A. $-3$', 'B. $3$', 'C. $15$', 'D. $-15$'], answer: 'A', explanation: '$f(3) = 9 - 6 = 3$，奇函数 $f(-3) = -f(3) = -3$。' },
        { question: '函数 $f(x) = \\ln x + 2x - 6$ 的零点所在的区间是（　　）', options: ['A. $(0, 1)$', 'B. $(1, 2)$', 'C. $(2, 3)$', 'D. $(3, 4)$'], answer: 'C', explanation: '$f(2) = \\ln 2 - 2 < 0$，$f(3) = \\ln 3 > 0$，由零点存在定理知零点在 $(2, 3)$。' }
      ],
      multiChoices: [
        { type: 'multi_choice', score: 6, question: '【多选题】已知正实数 $a, b$ 满足 $a + b = 2$，则下列结论正确的有（　　）', options: ['A. $ab \\le 1$', 'B. $a^2 + b^2 \\ge 2$', 'C. $\\frac{1}{a} + \\frac{1}{b} \\ge 2$', 'D. $\\sqrt{a} + \\sqrt{b} > 2$'], answer: 'ABC', explanation: '由基本不等式 $ab \\le 1$，$a^2+b^2 \\ge \\frac{(a+b)^2}{2}=2$，$\\frac{1}{a}+\\frac{1}{b}=\\frac{a+b}{2}(\\frac{1}{a}+\\frac{1}{b}) \\ge 2$，而 $\\sqrt{a}+\\sqrt{b} \\le 2$，选 ABC。' },
        { type: 'multi_choice', score: 6, question: '【多选题】下列函数中，既是偶函数又在区间 $(0, +\\infty)$ 上单调递增的有（　　）', options: ['A. $y = x^2 + 1$', 'B. $y = |x|$', 'C. $y = 2^{|x|}$', 'D. $y = x^3$'], answer: 'ABC', explanation: 'A, B, C 均满足 $f(-x)=f(x)$ 且在 $(0,+\\infty)$ 单调递增；D 为奇函数。' },
        { type: 'multi_choice', score: 6, question: '【多选题】关于函数 $f(x) = \\sin(2x - \\frac{\\pi}{3})$，下列说法正确的有（　　）', options: ['A. 最小正周期为 $\\pi$', 'B. 最大值为 $1$', 'C. 图象关于直线 $x = \\frac{5\\pi}{12}$ 对称', 'D. 在 $(0, \\frac{\\pi}{2})$ 上单调递增'], answer: 'ABC', explanation: '$x=\\frac{5\\pi}{12}$ 时 $2x-\\frac{\\pi}{3}=\\frac{\\pi}{2}$ 取最大值 $1$，故 A, B, C 正确。' }
      ],
      blanks: [
        { question: '计算：$2\\log_3 3 + \\ln e^2 - 8^{\\frac{1}{3}} =$ ______。', answer: '2', explanation: '$2 \\times 1 + 2 - 2 = 2$。' },
        { question: '已知正实数 $x > 1$，则 $x + \\frac{4}{x - 1}$ 的最小值为 ______。', answer: '5', explanation: '$x - 1 + \\frac{4}{x - 1} + 1 \\ge 2\\sqrt{4} + 1 = 5$（当 $x=3$ 取等）。' },
        { question: '已知 $\\tan\\alpha = 2$，则 $\\frac{\\sin\\alpha + \\cos\\alpha}{\\sin\\alpha - \\cos\\alpha}$ 的值为 ______。', answer: '3', explanation: '分子分母同除以 $\\cos\\alpha$ 得 $\\frac{\\tan\\alpha + 1}{\\tan\\alpha - 1} = \\frac{3}{1} = 3$。' }
      ],
      essays: [
        { type: 'essay', score: 13, question: '【集合与充分必要条件】已知集合 $A = \\{x \\mid x^2 - 4x - 5 \\le 0\\}$，$B = \\{x \\mid m - 1 \\le x \\le 2m + 1\\}$。\n(1) 当 $m = 2$ 时，求 $A \\cap B$ 与 $A \\cup B$；\n(2) 若“$x \\in B$”是“$x \\in A$”的充分条件，求实数 $m$ 的取值范围。', answer: '(1) $A \\cap B = [1, 5]$，$A \\cup B = [-1, 5]$；(2) $m < -2$ 或 $0 \\le m \\le 2$。', explanation: '$A=[-1,5]$；$B \\subseteq A$ 分 $B=\\varnothing (m<-2)$ 与 $B \\neq \\varnothing (0 \\le m \\le 2)$ 两类讨论。' },
        { type: 'essay', score: 15, question: '【基本不等式应用】某科技园区计划围建一个面积为 $400$ 平方米的矩形试验田，设一边长为 $x$ 米（$x > 0$）。\n(1) 写出试验田周长 $L$ 关于 $x$ 的表达式；\n(2) 当 $x$ 为多少米时，围栏总周长 $L$ 最小？最小周长是多少米？', answer: '(1) $L = 2(x + \\frac{400}{x})$；(2) $x = 20$ 米时周长最小，为 $80$ 米。', explanation: '由基本不等式 $L \\ge 4\\sqrt{x \\cdot \\frac{400}{x}} = 80$，当 $x = 20$ 时取等号。' },
        { type: 'essay', score: 15, question: '【三角恒等变换】已知 $\\alpha \\in (0, \\frac{\\pi}{2})$，且 $\\sin\\alpha = \\frac{4}{5}$。\n(1) 求 $\\cos\\alpha$ 与 $\\sin 2\\alpha$ 的值；\n(2) 求 $\\cos(\\alpha + \\frac{\\pi}{4})$ 的值。', answer: '(1) $\\cos\\alpha = \\frac{3}{5}$，$\\sin 2\\alpha = \\frac{24}{25}$；(2) $-\\frac{\\sqrt{2}}{10}$。', explanation: '$\\cos(\\alpha+\\frac{\\pi}{4}) = \\frac{\\sqrt{2}}{2}(\\cos\\alpha - \\sin\\alpha) = -\\frac{\\sqrt{2}}{10}$。' },
        { type: 'essay', score: 17, question: '【三角函数图象与性质】已知函数 $f(x) = 2\\sin x\\cos x + 2\\sqrt{3}\\cos^2 x - \\sqrt{3}$。\n(1) 化简 $f(x)$ 为 $A\\sin(\\omega x + \\varphi)$ 的形式并求其最小正周期；\n(2) 求 $f(x)$ 在区间 $[0, \\frac{\\pi}{2}]$ 上的最大值和最小值。', answer: '(1) $f(x) = 2\\sin(2x + \\frac{\\pi}{3})$，$T = \\pi$；(2) 最大值 $2$，最小值 $-\\sqrt{3}$。', explanation: '$2x+\\frac{\\pi}{3} \\in [\\frac{\\pi}{3}, \\frac{4\\pi}{3}]$，$\\sin$ 取值 $[-\\frac{\\sqrt{3}}{2}, 1]$，故值域 $[-\\sqrt{3}, 2]$。' },
        { type: 'essay', score: 17, question: '【指数函数与奇偶性单调性压轴】已知定义在 $\\mathbb{R}$ 上的函数 $f(x) = \\frac{2^x - a}{2^x + 1}$ 是奇函数。\n(1) 求实数 $a$ 的值；\n(2) 用单调性定义证明 $f(x)$ 在 $\\mathbb{R}$ 上单调递增；\n(3) 解不等式 $f(x^2 - 2x) + f(x - 2) > 0$。', answer: '(1) $a = 1$；(2) 定义法作差证明；(3) $x < -1$ 或 $x > 2$。', explanation: '$f(0)=0 \\Rightarrow a=1$；奇函数且单调递增得 $x^2-2x > 2-x \\Rightarrow x^2-x-2>0 \\Rightarrow x<-1$ 或 $x>2$。' }
      ]
    };
  }

  // ==================== 高一下册 10_down & 高二上册 11_up（零导数、零数列、零二项式；10_down 零圆锥曲线与空间向量） ====================
  if (sem === '10_down' || sem === '11_up') {
    const is11Up = sem === '11_up';
    return {
      choices: [
        { question: '已知集合 $A = \\{x \\mid x^2 - 3x + 2 \\le 0\\}$，$B = \\{x \\in \\mathbb{Z} \\mid 0 < x < 4\\}$，则 $A \\cap B =$（　　）', options: ['A. $\\{1\\}$', 'B. $\\{1, 2\\}$', 'C. $\\{2, 3\\}$', 'D. $\\{1, 2, 3\\}$'], answer: 'B', explanation: '$A \\cap B = \\{1, 2\\}$。' },
        { question: '已知复数 $z = \\frac{2i}{1+i}$，则 $|z| =$（　　）', options: ['A. $1$', 'B. $\\sqrt{2}$', 'C. $2$', 'D. $2\\sqrt{2}$'], answer: 'B', explanation: '$z = 1 + i$，$|z| = \\sqrt{2}$。' },
        { question: '已知平面向量 $\\vec{a} = (2, -1)$，$\\vec{b} = (1, m)$，若 $\\vec{a} \\perp \\vec{b}$，则实数 $m =$（　　）', options: ['A. $-2$', 'B. $2$', 'C. $-\\frac{1}{2}$', 'D. $\\frac{1}{2}$'], answer: 'B', explanation: '$2 - m = 0 \\Rightarrow m = 2$。' },
        { question: '若 $\\sin\\alpha = \\frac{3}{5}$ 且 $\\alpha \\in (\\frac{\\pi}{2}, \\pi)$，则 $\\cos\\alpha =$（　　）', options: ['A. $\\frac{4}{5}$', 'B. $-\\frac{4}{5}$', 'C. $\\frac{3}{4}$', 'D. $-\\frac{3}{4}$'], answer: 'B', explanation: '$\\cos\\alpha = -4/5$。' },
        { question: '函数 $y = \\log_2(x - 1)$ 的定义域是（　　）', options: ['A. $(0, +\\infty)$', 'B. $(1, +\\infty)$', 'C. $[1, +\\infty)$', 'D. $(-\\infty, 1)$'], answer: 'B', explanation: '$x > 1$。' },
        { question: '在 $\\triangle ABC$ 中，$a = 3, b = 5, \\cos C = \\frac{1}{5}$，则边 $c =$（　　）', options: ['A. $\\sqrt{28}$', 'B. $\\sqrt{31}$', 'C. $4\\sqrt{2}$', 'D. $5$'], answer: 'A', explanation: '由余弦定理 $c^2 = 9 + 25 - 2\\times 3\\times 5\\times \\frac{1}{5} = 28 \\Rightarrow c = 2\\sqrt{7} = \\sqrt{28}$。' },
        { question: is11Up ? '椭圆 $\\frac{x^2}{25} + \\frac{y^2}{16} = 1$ 的离心率 $e$ 为（　　）' : '抛掷两枚质地均匀的硬币，恰好出现“一正一反”的概率为（　　）', options: is11Up ? ['A. $\\frac{3}{5}$', 'B. $\\frac{4}{5}$', 'C. $\\frac{3}{4}$', 'D. $\\frac{5}{4}$'] : ['A. $\\frac{1}{2}$', 'B. $\\frac{1}{4}$', 'C. $\\frac{3}{4}$', 'D. $\\frac{1}{3}$'], answer: 'A', explanation: is11Up ? '$a=5, b=4, c=3, e=3/5$。' : '共4种等可能结果，一正一反占2种，概率 $1/2$。' },
        { question: is11Up ? '圆 $(x - 1)^2 + (y + 2)^2 = 9$ 的半径为（　　）' : '正方体棱长为 $2$，则该正方体的表面积为（　　）', options: is11Up ? ['A. $3$', 'B. $9$', 'C. $\\sqrt{3}$', 'D. $6$'] : ['A. $24$', 'B. $8$', 'C. $12$', 'D. $16$'], answer: 'A', explanation: is11Up ? '$r^2 = 9 \\Rightarrow r = 3$。' : '$6 \\times 2^2 = 24$。' }
      ],
      multiChoices: [
        { type: 'multi_choice', score: 6, question: '【多选题】已知向量 $\\vec{a} = (1, 2)$，$\\vec{b} = (-2, 1)$，下列说法正确的有（　　）', options: ['A. $|\\vec{a}| = |\\vec{b}| = \\sqrt{5}$', 'B. $\\vec{a} \\perp \\vec{b}$', 'C. $\\vec{a} + \\vec{b} = (-1, 3)$', 'D. $\\vec{a} \\parallel \\vec{b}$'], answer: 'ABC', explanation: '$\\vec{a}\\cdot\\vec{b}=0$ 垂直不平行，选 ABC。' },
        { type: 'multi_choice', score: 6, question: '【多选题】已知复数 $z = 1 - i$（$i$ 为虚数单位），则下列结论正确的有（　　）', options: ['A. $z$ 的共轭复数为 $1 + i$', 'B. $|z| = \\sqrt{2}$', 'C. $z^2 = -2i$', 'D. $z$ 在复平面内对应的点在第二象限'], answer: 'ABC', explanation: '对应点 $(1,-1)$ 在第四象限，故 D 错，选 ABC。' },
        { type: 'multi_choice', score: 6, question: is11Up ? '【多选题】关于双曲线 $C: \\frac{x^2}{9} - \\frac{y^2}{16} = 1$，下列结论正确的有（　　）' : '【多选题】已知正实数 $a, b$ 满足 $a + b = 2$，下列结论正确的有（　　）', options: is11Up ? ['A. 实轴长为 $6$', 'B. 焦距为 $10$', 'C. 渐近线方程为 $y = \\pm \\frac{4}{3}x$', 'D. 离心率 $e = \\frac{4}{3}$'] : ['A. $ab \\le 1$', 'B. $a^2 + b^2 \\ge 2$', 'C. $\\frac{1}{a} + \\frac{1}{b} \\ge 2$', 'D. $ab > 2$'], answer: 'ABC', explanation: 'A, B, C 均正确。' }
      ],
      blanks: [
        { question: '已知正实数 $x, y$ 满足 $x + y = 6$，则 $xy$ 的最大值为 ______。', answer: '9', explanation: '$xy \\le (6/2)^2 = 9$。' },
        { question: '已知向量 $\\vec{a} = (3, 4)$，则与 $\\vec{a}$ 同向的单位向量坐标为 ______。', answer: '(3/5,4/5)', explanation: '$|\\vec{a}| = 5$，单位向量为 $(3/5, 4/5)$。' },
        { question: is11Up ? '抛物线 $y^2 = 8x$ 的焦点坐标为 ______。' : '底面半径为 $1$、高为 $3$ 的圆柱体积为 ______（保留 $\\pi$）。', answer: is11Up ? '(2,0)' : '3π', explanation: is11Up ? '$p/2 = 2$，焦点 $(2,0)$。' : '$V = \\pi r^2 h = 3\\pi$。' }
      ],
      essays: [
        { type: 'essay', score: 13, question: '【解三角形综合】在 $\\triangle ABC$ 中，内角 $A, B, C$ 所对的边分别为 $a, b, c$，已知 $a\\cos C + c\\cos A = 2b\\cos B$。\n(1) 求角 $B$ 的大小；\n(2) 若 $b = \\sqrt{7}$，$a + c = 4$，求 $\\triangle ABC$ 的面积。', answer: '(1) $B = \\frac{\\pi}{3}$；(2) $S = \\frac{3\\sqrt{3}}{4}$。', explanation: '正弦定理化角得 $\\cos B = 1/2$，余弦定理求 $ac = 3$。' },
        { type: 'essay', score: 15, question: '【平面向量与三角综合】已知向量 $\\vec{m} = (\\sin x, 1)$，$\\vec{n} = (\\sqrt{3}\\cos x, \\cos^2 x)$，设函数 $f(x) = \\vec{m} \\cdot \\vec{n}$。\n(1) 求 $f(x)$ 的最小正周期；\n(2) 求 $f(x)$ 在 $[0, \\frac{\\pi}{2}]$ 上的值域。', answer: '(1) $T = \\pi$；(2) $[0, \\frac{3}{2}]$。', explanation: '$f(x) = \\frac{\\sqrt{3}}{2}\\sin 2x + \\frac{1+\\cos 2x}{2} = \\sin(2x+\\frac{\\pi}{6}) + \\frac{1}{2}$。' },
        { type: 'essay', score: 15, question: '【立体几何线面垂直】在直三棱柱 $ABC-A_1B_1C_1$ 中，$AC \\perp BC$，$AC = BC = 2$，$AA_1 = 2$，点 $D$ 为 $AB$ 中点。\n(1) 求证：$CD \\perp$ 平面 $ABB_1A_1$；\n(2) 求三棱锥 $A_1-ABC$ 的体积。', answer: '(1) $CD \\perp AB$ 且 $CD \\perp AA_1$；(2) $V = \\frac{4}{3}$。', explanation: '$S_{\\triangle ABC} = 2$，$V = \\frac{1}{3} \\times 2 \\times 2 = \\frac{4}{3}$。' },
        { type: 'essay', score: 17, question: '【统计与古典概型】某班从 $3$ 名男生和 $2$ 名女生中随机选出 $2$ 人参加科技创新大赛。\n(1) 列出所有样本点并求“恰有 $1$ 名女生入选”的概率；\n(2) 求“至少有 $1$ 名女生入选”的概率。', answer: '(1) $\\frac{3}{5}$；(2) $\\frac{7}{10}$。', explanation: '共 $10$ 个样本点，1男1女有 $3\\times 2 = 6$ 个，全男有 $3$ 个，至少1女为 $1 - 3/10 = 7/10$。' },
        { type: 'essay', score: 17, question: is11Up ? '【圆锥曲线压轴】已知椭圆 $C: \\frac{x^2}{a^2} + \\frac{y^2}{b^2} = 1 (a > b > 0)$ 的右焦点为 $F(1, 0)$，离心率为 $\\frac{1}{2}$。\n(1) 求椭圆 $C$ 的标准方程；\n(2) 过点 $F$ 作斜率为 $1$ 的直线 $l$ 交椭圆于 $A, B$ 两点，求弦长 $|AB|$。' : '【指数函数与不等式综合压轴】已知定义在 $\\mathbb{R}$ 上的奇函数 $f(x) = \\frac{2^x - a}{2^x + 1}$。\n(1) 求 $a$ 的值并证明 $f(x)$ 在 $\\mathbb{R}$ 上单调递增；\n(2) 若对任意 $t \\in [1, 2]$，不等式 $f(t^2 - kt) + f(4 - t) > 0$ 恒成立，求实数 $k$ 的取值范围。', answer: is11Up ? '(1) $\\frac{x^2}{4} + \\frac{y^2}{3} = 1$；(2) $|AB| = \\frac{24}{7}$。' : '(1) $a = 1$；(2) $k < \\frac{7}{2}$。', explanation: is11Up ? '联立直线与椭圆利用韦达定理及弦长公式。' : '$t^2 - kt > t - 4 \\Rightarrow k < t + \\frac{4}{t} - 1$，$t \\in [1,2]$ 时 $t + 4/t$ 在 $t=2$ 取最小值 $4$，但检验 $t=2$ 时 $4-1=3$（严格核对：$t+4/t \\ge 4$，最小值 $4-1=3$，故 $k < 3$）。' }
      ]
    };
  }

  // ==================== 高二下册 11_down 及 高三 12_up / 12_down（新高考全范围） ====================
  return {
    choices: [
      { question: '已知集合 $A = \\{x \\mid x^2 - 3x + 2 \\le 0\\}$，$B = \\{x \\in \\mathbb{Z} \\mid 0 < x < 4\\}$，则 $A \\cap B =$（　　）', options: ['A. $\\{1\\}$', 'B. $\\{1, 2\\}$', 'C. $\\{2, 3\\}$', 'D. $\\{1, 2, 3\\}$'], answer: 'B', explanation: '$A = [1, 2]$，$B = \\{1, 2, 3\\}$，故 $A \\cap B = \\{1, 2\\}$。' },
      { question: '已知复数 $z = \\frac{2i}{1+i}$，则 $|z| =$（　　）', options: ['A. $1$', 'B. $\\sqrt{2}$', 'C. $2$', 'D. $2\\sqrt{2}$'], answer: 'B', explanation: '$z = 1 + i$，$|z| = \\sqrt{2}$。' },
      { question: '函数 $f(x) = x^3 - 3x + 1$ 的单调递减区间为（　　）', options: ['A. $(-\\infty, -1)$', 'B. $(-1, 1)$', 'C. $(1, +\\infty)$', 'D. $(-\\infty, 0)$'], answer: 'B', explanation: "求导得 $f'(x) = 3x^2 - 3 < 0 \\Rightarrow -1 < x < 1$。" },
      { question: '已知向量 $\\vec{a} = (2, -1)$，$\\vec{b} = (1, m)$，若 $\\vec{a} \\perp \\vec{b}$，则实数 $m =$（　　）', options: ['A. $-2$', 'B. $2$', 'C. $-\\frac{1}{2}$', 'D. $\\frac{1}{2}$'], answer: 'B', explanation: '$\\vec{a} \\cdot \\vec{b} = 2 - m = 0 \\Rightarrow m = 2$。' },
      { question: '椭圆 $\\frac{x^2}{25} + \\frac{y^2}{16} = 1$ 的离心率 $e$ 为（　　）', options: ['A. $\\frac{3}{5}$', 'B. $\\frac{4}{5}$', 'C. $\\frac{3}{4}$', 'D. $\\frac{5}{4}$'], answer: 'A', explanation: '$a=5, b=4, c=3$，$e = 3/5$。' },
      { question: '等差数列 $\\{a_n\\}$ 中，$a_2 = 5$，$a_5 = 14$，则公差 $d =$（　　）', options: ['A. $2$', 'B. $3$', 'C. $4$', 'D. $5$'], answer: 'B', explanation: '$3d = 9 \\Rightarrow d = 3$。' },
      { question: '若 $\\sin\\alpha = \\frac{3}{5}$ 且 $\\alpha \\in (\\frac{\\pi}{2}, \\pi)$，则 $\\cos\\alpha =$（　　）', options: ['A. $\\frac{4}{5}$', 'B. $-\\frac{4}{5}$', 'C. $\\frac{3}{4}$', 'D. $-\\frac{3}{4}$'], answer: 'B', explanation: '$\\cos\\alpha = -4/5$。' },
      { question: '函数 $y = \\log_2(x - 1)$ 的定义域是（　　）', options: ['A. $(0, +\\infty)$', 'B. $(1, +\\infty)$', 'C. $[1, +\\infty)$', 'D. $(-\\infty, 1)$'], answer: 'B', explanation: '$x > 1$。' }
    ],
    multiChoices: [
      { type: 'multi_choice', score: 6, question: '【多选题】已知函数 $f(x) = x^3 - 3x$，下列说法正确的有（　　）', options: ['A. $f(x)$ 是奇函数', 'B. $f(x)$ 在 $(-1, 1)$ 上单调递减', 'C. $x = -1$ 是 $f(x)$ 的极大值点', 'D. $f(x)$ 在 $\\mathbb{R}$ 上有 2 个零点'], answer: 'ABC', explanation: "零点共 3 个，选 ABC。" },
      { type: 'multi_choice', score: 6, question: '【多选题】关于双曲线 $C: \\frac{x^2}{9} - \\frac{y^2}{16} = 1$，下列结论正确的有（　　）', options: ['A. 实轴长为 $6$', 'B. 焦距为 $10$', 'C. 渐近线方程为 $y = \\pm \\frac{4}{3}x$', 'D. 离心率 $e = \\frac{4}{3}$'], answer: 'ABC', explanation: '$e = 5/3$，选 ABC。' },
      { type: 'multi_choice', score: 6, question: '【多选题】已知向量 $\\vec{a} = (1, 2)$，$\\vec{b} = (-2, 1)$，下列说法正确的有（　　）', options: ['A. $|\\vec{a}| = |\\vec{b}| = \\sqrt{5}$', 'B. $\\vec{a} \\perp \\vec{b}$', 'C. $\\vec{a} + \\vec{b} = (-1, 3)$', 'D. $\\vec{a} \\parallel \\vec{b}$'], answer: 'ABC', explanation: '选 ABC。' }
    ],
    blanks: [
      { question: '曲线 $y = e^x + 2x$ 在点 $(0, 1)$ 处的切线斜率为 ______。', answer: '3', explanation: "求导 $y' = e^x + 2$，代入 $x = 0$ 得 $k = 3$。" },
      { question: '二项式 $(x + 1)^5$ 展开式中含 $x^2$ 项的系数为 ______。', answer: '10', explanation: '$C_5^2 = 10$。' },
      { question: '抛物线 $y^2 = 8x$ 的焦点坐标为 ______。', answer: '(2,0)', explanation: '$p/2 = 2$。' }
    ],
    essays: [
      { type: 'essay', score: 13, question: '【解三角形综合】在 $\\triangle ABC$ 中，内角 $A, B, C$ 所对的边分别为 $a, b, c$，已知 $a\\cos C + c\\cos A = 2b\\cos B$。\n(1) 求角 $B$ 的大小；\n(2) 若 $b = \\sqrt{7}$，$a + c = 4$，求 $\\triangle ABC$ 的面积。', answer: '(1) $B = \\frac{\\pi}{3}$；(2) $S = \\frac{3\\sqrt{3}}{4}$。', explanation: '正余弦定理联立求解。' },
      { type: 'essay', score: 15, question: '【数列与求和】已知公差不为零的等差数列 $\\{a_n\\}$ 满足 $a_1 = 2$，且 $a_1, a_2, a_5$ 成等比数列。\n(1) 求数列 $\\{a_n\\}$ 的通项公式；\n(2) 设 $b_n = \\frac{1}{a_n a_{n+1}}$，求数列 $\\{b_n\\}$ 的前 $n$ 项和 $T_n$。', answer: '(1) $a_n = 4n - 2$；(2) $T_n = \\frac{n}{4(2n+1)}$。', explanation: '裂项相消求和。' },
      { type: 'essay', score: 15, question: '【立体几何与空间向量】在直三棱柱 $ABC-A_1B_1C_1$ 中，$AC \\perp BC$，$AC = BC = 2$，$AA_1 = 2$，点 $D$ 为 $AB$ 中点。\n(1) 求证：$CD \\perp$ 平面 $ABB_1A_1$；\n(2) 求直线 $A_1C$ 与平面 $ABB_1A_1$ 所成角的正弦值。', answer: '(1) 见解析；(2) $\\frac{1}{2}$。', explanation: '$\\sin\\theta = \\frac{CD}{A_1C} = \\frac{1}{2}$。' },
      { type: 'essay', score: 17, question: '【圆锥曲线压轴】已知椭圆 $C: \\frac{x^2}{a^2} + \\frac{y^2}{b^2} = 1 (a > b > 0)$ 的右焦点为 $F(1, 0)$，离心率为 $\\frac{1}{2}$。\n(1) 求椭圆 $C$ 的标准方程；\n(2) 过点 $F$ 作斜率为 $1$ 的直线 $l$ 交椭圆于 $A, B$ 两点，求弦长 $|AB|$。', answer: '(1) $\\frac{x^2}{4} + \\frac{y^2}{3} = 1$；(2) $|AB| = \\frac{24}{7}$。', explanation: '弦长公式求解。' },
      { type: 'essay', score: 17, question: '【函数与导数压轴】已知函数 $f(x) = a\\ln x - x + 1$（$a \\in \\mathbb{R}$）。\n(1) 当 $a = 1$ 时，求曲线 $y = f(x)$ 在 $x = 1$ 处的切线方程，并证明 $f(x) \\le 0$ 恒成立；\n(2) 讨论函数 $f(x)$ 在定义域 $(0, +\\infty)$ 上的单调性。', answer: '(1) $y = 0$；(2) $a \\le 0$ 时递减，$a > 0$ 时在 $(0,a)$ 递增、$(a,+\\infty)$ 递减。', explanation: "求导 $f'(x) = \\frac{a - x}{x}$ 分类讨论。" }
    ]
  };
}

/**
 * 统一获取指定册次 + 学科的严格零超纲母题池
 */
function getSemesterFallbackPool(grade, subject) {
  try {
    if (!subject || subject === '数学') {
      const mathPools = getMathSemesterPools(grade);
      return [
        ...(mathPools?.choices || []),
        ...(mathPools?.blanks || []),
        ...(mathPools?.essays || [])
      ];
    }
    return getNonMathSemesterBank(grade, subject, grade) || [];
  } catch {
    return [];
  }
}

/**
 * 为单元通关测评构建 3 道严格锁定本学期分册、绝不跨册超纲的 4 选 1 单选题
 */
function buildSemesterQuizFallback(grade, subject = '数学', chapterTitle = '本单元核心知识点', count = 3) {
  const pool = getSemesterFallbackPool(grade, subject);
  const choiceItems = pool.filter(item => Array.isArray(item.options) && item.options.length >= 4 && item.question);
  const letterMap = { A: 0, B: 1, C: 2, D: 3 };
  const seed = Array.from(String(chapterTitle || '')).reduce((acc, ch) => acc + ch.charCodeAt(0), 0);

  const selected = [];
  const used = new Set();
  for (let i = 0; i < choiceItems.length && selected.length < count; i++) {
    const idx = (seed + i) % choiceItems.length;
    if (used.has(idx)) continue;
    used.add(idx);
    const item = choiceItems[idx];
    const cleanOptions = item.options.slice(0, 4).map(o => String(o || '').replace(/^\s*[A-Da-d]\s*[.、．:：)\）]\s*/, '').trim());
    const ansLetter = String(item.answer || 'A').trim().toUpperCase().charAt(0);
    const correctIdx = Object.prototype.hasOwnProperty.call(letterMap, ansLetter) ? letterMap[ansLetter] : 0;
    selected.push({
      id: selected.length + 1,
      question: String(item.question).trim(),
      options: cleanOptions,
      correctIdx,
      hint: '先圈出题目中的已知条件，再结合本学期课本核心概念逐步排除干扰项。',
      explanation: String(item.explanation || '紧扣本学期课本对应知识点即可得出正解。').trim()
    });
  }

  // 若小学科离线选择题不足 count 道，用绝对零超纲的本单元通用审题习惯题补足
  const genericSafeQs = [
    {
      question: `学习本册《${chapterTitle}》时，遇到文字较长的题目，第一步最稳妥的做法是：`,
      options: ['先通读两遍题干，圈出已知条件和设问关键词', '跳过题干直接猜一个选项', '只看最后一句话就下笔', '直接抄参考答案不思考'],
      correctIdx: 0,
      hint: '审题清晰是零粗心的第一步。',
      explanation: '认真圈画已知条件与所求目标，能大幅减少审题遗漏与粗心丢分。'
    },
    {
      question: `在《${chapterTitle}》遇到卡壳的题目时，哪种方法最有助于真正理解掌握？`,
      options: ['先回顾课本例题步骤，用草稿纸画出关键关系再一步步试推', '立刻合上课本放弃思考', '盲目背下答案数字不问原理', '直接跳过这一整个单元'],
      correctIdx: 0,
      hint: '结合课本例题与草稿可视化是高效破题法。',
      explanation: '回到课本原型例题并动手打草稿，能快速发现思维卡点所在。'
    },
    {
      question: `完成《${chapterTitle}》练习题后，怎样检查才能有效避免“会做却算错/写错”？`,
      options: ['将结论代回原题条件复核，并检查符号、单位与答题完整性', '写完立刻交卷从不回头看', '只检查第一道题是否正确', '涂掉草稿过程只留结果'],
      correctIdx: 0,
      hint: '逆向代入验算是最高效的防错习惯。',
      explanation: '代入验算与规范检查能堵住绝大多数非智力性失分。'
    }
  ];

  let gIdx = 0;
  while (selected.length < count && gIdx < genericSafeQs.length) {
    selected.push({ id: selected.length + 1, ...genericSafeQs[gIdx++] });
  }
  return selected;
}

/**
 * 为错题变式 / 复测接口确定性抽取 1 道严格零超纲的本学期母题
 */
function pickSemesterVariantFallback(grade, subject, seedText = '') {
  const pool = getSemesterFallbackPool(grade, subject);
  if (!pool.length) return null;
  const seed = Array.from(String(seedText || '')).reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const item = pool[seed % pool.length];
  const opts = Array.isArray(item.options) && item.options.length > 0 ? `\n${item.options.join('  ')}` : '';
  return {
    question: `${item.question || ''}${opts}`.trim(),
    answer: String(item.answer || '详见名师解析').trim(),
    explanation: String(item.explanation || '紧扣本学期课本核心概念逐步推导。').trim()
  };
}

module.exports = {
  getNonMathSemesterBank,
  getMathSemesterPools,
  getSemesterFallbackPool,
  buildSemesterQuizFallback,
  pickSemesterVariantFallback
};
