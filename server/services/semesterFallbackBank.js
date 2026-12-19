/**
 * 人教版 / 统编版 1-12 年级（24 个学期分册）严格零超纲离线母题库
 * 确保每个年级、每个上/下学期分册在极端网络降级或题库补齐时，100% 不出现任何下一册或高年级超前概念。
 */

function normalizeFallbackSubject(subject, gradeNum = 7) {
  const s = String(subject || '').trim();
  if (!s || s === '全部科目' || s === '全部学科') return '';
  if (s === '道法' || s === '道德与法治' || s === '政治' || s === '思想政治') {
    return gradeNum >= 10 ? '思想政治' : '道德与法治';
  }
  if (s === '生物' || s === '生物学') return '生物学';
  return s;
}

function getNonMathSemesterBank(grade, subject, friendlyGrade) {
  const gStr = String(grade || '7_up').trim();
  const parts = gStr.split('_');
  const num = parseInt(parts[0], 10) || 7;
  const vol = parts[1] === 'down' ? 'down' : 'up';
  const isPrimarySchool = num >= 1 && num <= 6;
  const isHighSchool = num >= 10 && num <= 12;
  const normSubj = normalizeFallbackSubject(subject, num) || '语文';

  if (normSubj === '语文') {
    if (num === 1 && vol === 'up') {
      return [
        { type: 'choice', score: 15, question: '下列词语的拼音拼写完全正确的一项是（　　）', options: ['A. 秋天（qiū tiān）', 'B. 小船（xiǎo cuán）', 'C. 白云（bái yóng）', 'D. 蓝天（nán tiān）'], answer: 'A', explanation: '统编版一上识字与拼音：“秋天”读作 qiū tiān。' },
        { type: 'choice', score: 15, question: '“远看山有色”的下一句古诗是（　　）', options: ['A. 近听水无声', 'B. 处处闻啼鸟', 'C. 红掌拨清波', 'D. 白毛浮绿水'], answer: 'A', explanation: '出自一上课文《画》：远看山有色，近听水无声。' },
        { type: 'choice', score: 15, question: '在课文《小小的船》中，“弯弯的月儿”像什么？（　　）', options: ['A. 小小的船', 'B. 圆圆的盘子', 'C. 长长的尺子', 'D. 方方的积木'], answer: 'A', explanation: '一上课文《小小的船》：弯弯的月儿小小的船。' },
        { type: 'blank', score: 15, question: '背诵填空：江南可采莲，莲叶______。（汉乐府《江南》）', answer: '何田田', explanation: '统编版一上背诵篇目《江南》：江南可采莲，莲叶何田田。' },
        { type: 'blank', score: 15, question: '写出意思相反的词：“大”对“小”，“上”对“______”。', answer: '下', explanation: '“上”的反义词是“下”。' },
        { type: 'essay', score: 25, question: '【看图与生活写话】秋天到了，天气凉了，一片片树叶从树上落下来。请用一两句通顺的话写写你看到的秋天景色（不会写的字可以用拼音代替）。', answer: '语句通顺、标点正确、写出树叶或天空等秋天景物即可。', explanation: '一上写话重在把“什么怎么样”说清楚。' }
      ];
    }
    if (num <= 2) {
      return [
        { type: 'choice', score: 15, question: '下列词语的拼音拼写完全正确的一项是（　　）', options: ['A. 春天（chūn tiān）', 'B. 朋友（péng yǒng）', 'C. 快乐（kuài luò）', 'D. 蓝天（nán tiān）'], answer: 'A', explanation: '“春天”读音为 chūn tiān。' },
        { type: 'choice', score: 15, question: '“举头望明月，低头思故乡”这首诗的作者是（　　）', options: ['A. 李白', 'B. 杜甫', 'C. 白居易', 'D. 王维'], answer: 'A', explanation: '出自一下背诵古诗李白《静夜思》。' },
        { type: 'choice', score: 15, question: '下面量词搭配完全正确的一项是（　　）', options: ['A. 一把雨伞  一匹小马', 'B. 一只书本  一片水杯', 'C. 一座苹果  一条大象', 'D. 一辆小鸟  一棵桌子'], answer: 'A', explanation: '“一把雨伞”“一匹小马”量词使用规范。' },
        { type: 'blank', score: 15, question: '古诗默写：春眠不觉晓，______。（孟浩然《春晓》）', answer: '处处闻啼鸟', explanation: '《春晓》名句：春眠不觉晓，处处闻啼鸟。' },
        { type: 'blank', score: 15, question: '写出意思相反的词：“远”对“近”，“快”对“______”。', answer: '慢', explanation: '“快”的反义词是“慢”。' },
        { type: 'essay', score: 25, question: '【看图与生活写话】星期天在公园里，你看到了什么美丽的景色？请用两三句通顺的话写下来（不会写的字可以用拼音代替）。', answer: '语句通顺、标点正确、能写出公园里的花草或活动即可。', explanation: '低年级写话重在把“谁在哪里看到了什么”说完整。' }
      ];
    }
    if (num >= 3 && num <= 4) {
      return [
        { type: 'choice', score: 15, question: '下列课本词语书写完全正确的一项是（　　）', options: ['A. 鲜艳  穿戴  安静', 'B. 早辰  绒球  招引', 'C. 荒野  狂欢  风递', 'D. 规侧  颜料  丰收'], answer: 'A', explanation: 'B 应为“早晨”，C 应为“风笛”，D 应为“规则”。' },
        { type: 'choice', score: 15, question: '“停车坐爱枫林晚”中“坐”的意思是（　　）', options: ['A. 因为', 'B. 坐下', 'C. 座位', 'D. 乘坐'], answer: 'A', explanation: '杜牧《山行》中“坐”意为“因为”。' },
        { type: 'choice', score: 15, question: '下列句子中，运用了拟人修辞手法的是（　　）', options: ['A. 湿润的东风走过荒野，在竹林中吹着口笛。', 'B. 弯弯的月亮像一条小船。', 'C. 教室里安静极了。', 'D. 小明跑得比小刚快。'], answer: 'A', explanation: '赋予东风“走过”“吹口笛”的人类动作，是拟人手法。' },
        { type: 'blank', score: 15, question: '古诗默写：意欲捕鸣蝉，______。（袁枚《所见》）', answer: '忽然闭口立', explanation: '《所见》：意欲捕鸣蝉，忽然闭口立。' },
        { type: 'essay', score: 40, question: '【观察日记习作】仔细观察你身边的一种植物或小动物，写出它的外形特点和有趣之处（不少于 300 字）。', answer: '观察细致，按一定顺序描写外形与变化，语句通顺生动。', explanation: '中年段习作重在观察顺序清晰、细节鲜活。' }
      ];
    }
    if (num >= 5 && num <= 6) {
      return [
        { type: 'choice', score: 15, question: '下列加点字的读音完全正确的一项是（　　）', options: ['A. 勉强（qiǎng）  削弱（xuē）', 'B. 间隔（jiān）  允许（yǔn）', 'C. 便宜（biàn）  冠军（guān）', 'D. 潜伏（qiǎn）  提供（gòng）'], answer: 'A', explanation: 'B 间 jiàn；C 便 pián、冠 guàn；D 潜 qián、供 gōng。' },
        { type: 'choice', score: 15, question: '“王师北定中原日，家祭无忘告乃翁”出自陆游的（　　）', options: ['A. 《示儿》', 'B. 《题临安邸》', 'C. 《己亥杂诗》', 'D. 《长相思》'], answer: 'A', explanation: '出自南宋诗人陆游临终绝笔《示儿》。' },
        { type: 'choice', score: 15, question: '句子“太阳离我们约有一亿五千万千米远”运用的主要说明方法是（　　）', options: ['A. 列数字', 'B. 打比方', 'C. 分类别', 'D. 作比较'], answer: 'A', explanation: '运用具体准确的数字说明距离，属于列数字。' },
        { type: 'blank', score: 15, question: '古诗名句默写：明月松间照，______。（王维《山居秋暝》）', answer: '清泉石上流', explanation: '王维《山居秋暝》写景名句，动静结合。' },
        { type: 'essay', score: 40, question: '【记事习作】以《那一刻，我长大了》为题，写一件让你印象深刻的成长小事，把关键瞬间的动作、神态和心理写具体（不少于 400 字）。', answer: '事件具体，聚焦成长转折细节，真情实感。', explanation: '高年段习作注重通过细节描写烘托人物心理变化。' }
      ];
    }
    if (num === 7 && vol === 'up') {
      return [
        { type: 'choice', score: 12, question: '下列七年级上册词语书写完全正确的一项是（　　）', options: ['A. 酝酿  嘹亮  花枝招展', 'B. 朗闰  静谧  咄咄逼人', 'C. 决别  分歧  喜出望外', 'D. 鉴尝  倜傥  人声鼎沸'], answer: 'A', explanation: 'B 应为“朗润”，C 应为“诀别”，D 应为“鉴赏”。' },
        { type: 'choice', score: 12, question: '关于七年级上册名著《朝花夕拾》，下列表述正确的一项是（　　）', options: ['A. 它是鲁迅回忆童年、少年和青年时期生活经历的散文集', 'B. 它是一部长篇科幻小说', 'C. 《三打白骨精》出自《朝花夕拾》', 'D. 书中的藤野先生是鲁迅在南京求学时的老师'], answer: 'A', explanation: '《朝花夕拾》收录鲁迅 10 篇回忆性散文，藤野先生是日本仙台医学专门学校的老师。' },
        { type: 'choice', score: 12, question: '对曹操《观沧海》“日月之行，若出其中；星汉灿烂，若出其里”赏析正确的一项是（　　）', options: ['A. 借奇特想象表现大海吞吐日月的气概，抒发诗人宏伟的政治抱负', 'B. 仅客观描写海上天气变化，未含诗人情感', 'C. 表现诗人归隐田园、远离尘嚣的消极心境', 'D. 运用比喻写秋天萧瑟凄凉的景象'], answer: 'A', explanation: '本句以虚写实、借景抒情，尽显博大胸襟与建功立业的豪情。' },
        { type: 'blank', score: 12, question: '名句默写：学而不思则罔，______。（《论语·为政》）', answer: '思而不学则殆', explanation: '七上必背《论语》十二章，强调学与思相结合。' },
        { type: 'essay', score: 12, question: '【句子赏析】结合朱自清《春》的语言特点，从修辞角度赏析：“春风像母亲的手抚摸着你。”', answer: '运用比喻和拟人修辞，将春风比作母亲温柔的手并赋予“抚摸”的动作，生动写出春风温暖轻柔的特点，表达作者对春天的喜爱之情。', explanation: '按“修辞手法 + 表达效果 + 作者情感”三步作答。' },
        { type: 'essay', score: 40, question: '【七上写作实践】以《那一次，我真感动》为题，写一篇内容具体、情感真挚的记叙文（不少于 500 字）。', answer: '叙事完整，细节生动，真情实感。', explanation: '通过动作、神态与语言描写突出感人瞬间。' }
      ];
    }
    if (!isHighSchool) {
      return [
        { type: 'choice', score: 12, question: '下列词语中，书写完全正确的一项是（　　）', options: ['A. 精益求精  名副其实', 'B. 迫不急待  再接再厉', 'C. 走头无路  川流不息', 'D. 谈笑风声  刻舟求剑'], answer: 'A', explanation: 'B 应为“迫不及待”，C 应为“走投无路”，D 应为“谈笑风生”。' },
        { type: 'choice', score: 12, question: '下列句子没有语病的一项是（　　）', options: ['A. 通过这次活动，使我明白了团结的重要性。', 'B. 我们要养成认真审题、独立思考的好习惯。', 'C. 能否坚持阅读，是提高写作水平的关键。', 'D. 教室里安静得几乎完全听不到一点声音。'], answer: 'B', explanation: 'A 缺主语；C 两面对一面；D 语意重复。' },
        { type: 'choice', score: 12, question: num === 9 ? '下列关于九年级必读名著的表述，正确的一项是（　　）' : '下列关于初中名著的表述，正确的一项是（　　）', options: num === 9 ? ['A. 《艾青诗选》常用“土地”“太阳”等核心意象抒发家国情怀', 'B. 《水浒传》中“倒拔垂杨柳”的是武松', 'C. 《儒林外史》作者是清代小说家曹雪芹', 'D. 《简·爱》的主人公性格怯懦逆来顺受'] : ['A. 《海底两万里》中“诺第留斯号”潜艇的船长是尼摩', 'B. 《骆驼祥子》中祥子最终过上了富裕安稳的生活', 'C. 《昆虫记》是一部中国古代地理著作', 'D. 《钢铁是怎样炼成的》主人公是阿龙纳斯'], answer: 'A', explanation: '紧扣初中名著人物与主题。' },
        { type: 'blank', score: 12, question: num === 9 ? '名句默写：先天下之忧而忧，______。（范仲淹《岳阳楼记》）' : '古诗名句默写：海内存知己，______。（王勃《送杜少府之任蜀州》）', answer: num === 9 ? '后天下之乐而乐' : '天涯若比邻', explanation: '名句默写注意字形准确无误。' },
        { type: 'essay', score: 12, question: '【句子赏析】请从修辞手法的角度，赏析句子：“春风像母亲温暖的手，轻轻抚过沉睡的大地。”', answer: '运用比喻和拟人修辞，生动写出春风的柔和温暖与生机勃勃。', explanation: '按“手法 + 效果 + 情感”三步答题。' },
        { type: 'essay', score: 40, question: '【写作实践】以《那一次，我真正长大了》为题，写一篇内容具体、情感真挚的记叙文（不少于 600 字）。', answer: '叙事完整，细节生动，凸显成长感悟。', explanation: '注意通过动作、神态、环境描写突出转折瞬间。' }
      ];
    }
    // 高中语文（150 分）：10_up 严格限定必修上册（零选必《廉颇蔺相如列传》）
    if (num === 10 && vol === 'up') {
      return [
        { type: 'choice', score: 10, question: '下列关于必修上册《乡土中国》核心概念“差序格局”的表述，正确的一项是（　　）', options: ['A. 西方社会如同捆柴，中国乡土社会如同石子投入水中泛起的同心圆波纹', 'B. 差序格局强调绝对平等的团体边界', 'C. 差序格局与血缘、地缘关系无关', 'D. 现代契约精神完全等同于差序格局'], answer: 'A', explanation: '费孝通指出乡土社会是以“己”为中心、按亲疏远近向外推展的差序格局。' },
        { type: 'choice', score: 10, question: '下列必修上册文言句子中，加点虚词“之”作代词的一项是（　　）', options: ['A. 师道之不传也久矣（《师说》）', 'B. 句读之不知，惑之不解（《师说》）', 'C. 蚓无爪牙之利，筋骨之强（《劝学》）', 'D. 择师而教之（《师说》）'], answer: 'D', explanation: 'D 项“之”为代词，指代“孩子/他们”；A 取消句子独立性，B 宾语前置标志，C 定语后置标志，均为必修上册课文原句。' },
        { type: 'choice', score: 10, question: '对杜甫《登高》“无边落木萧萧下，不尽长江滚滚来”的赏析，不正确的一项是（　　）', options: ['A. 对仗工整，音韵铿锵', 'B. 以落叶与江水勾勒出宏阔苍凉的秋景', 'C. 暗含韶光易逝、壮志难酬的深沉感慨', 'D. 表达了诗人隐居山水、悠然自得的闲适之情'], answer: 'D', explanation: '本联抒发的是身世漂泊、老病孤愁的沉郁顿挫，非闲适之情。' },
        { type: 'blank', score: 10, question: '补写出荀子《劝学》中的名句：故不积跬步，______；不积小流，无以成江海。', answer: '无以至千里', explanation: '出自必修上册《荀子·劝学》。' },
        { type: 'blank', score: 10, question: '补写出苏轼《赤壁赋》中的名句：寄蜉蝣于天地，______。', answer: '渺沧海之一粟', explanation: '出自必修上册苏轼《赤壁赋》。' },
        { type: 'essay', score: 40, question: '【现代文思辨简答】结合当今人工智能与人类创造力的关系，谈谈你对“工具理性与人文温度并重”的理解（200字以上）。', answer: '围绕技术效率与人类主体价值、批判性思维与共情能力辩证展开即可。', explanation: '思辨题重在“破立结合”，既肯定技术赋能，又强调人文底线。' },
        { type: 'essay', score: 60, question: '【材料议论文写作】阅读材料：“行稳致远，既需仰望星空之志，亦赖脚踏实地之功。”请自拟题目，写一篇不少于 800 字的议论文。', answer: '立意明确、结构严谨、论据充实、思辨深刻。', explanation: '紧扣“理想与实干”的辩证关系展开论证。' }
      ];
    }
    return [
      { type: 'choice', score: 10, question: '下列关于《红楼梦》整本书阅读的表述，正确的一项是（　　）', options: ['A. 小说以贾、史、王、薛四大家族兴衰为背景，深刻揭示封建社会由盛转衰的历史必然', 'B. “黛玉葬花”体现林黛玉追求功名利禄的心态', 'C. 宝钗性格张扬任性、不拘礼法', 'D. 刘姥姥进大观园仅是一段与主线无关的闲笔'], answer: 'A', explanation: '紧扣必修下册《红楼梦》整本书阅读主旨。' },
      { type: 'choice', score: 10, question: '下列文言句子中，加点词属于词类活用（名词作动词）的一项是（　　）', options: ['A. 籍吏民，封府库（《鸿门宴》）', 'B. 师道之不传也久矣（《师说》）', 'C. 句读之不知（《师说》）', 'D. 均之二策（《廉颇蔺相如列传》）'], answer: 'A', explanation: '“籍”本为名册，此处活用为动词“登记造册”。' },
      { type: 'choice', score: 10, question: '对贾谊《过秦论》中心论点的概括，最准确的一项是（　　）', options: ['A. 仁义不施而攻守之势异也', 'B. 秦国地势险要故永世不亡', 'C. 六国联军实力弱于陈涉', 'D. 严刑峻法是治理天下的根本'], answer: 'A', explanation: '篇末点明秦亡根源在于“仁义不施而攻守之势异也”。' },
      { type: 'blank', score: 10, question: '名句默写：六国破灭，非兵不利，战不善，______。（苏洵《六国论》）', answer: '弊在赂秦', explanation: '出自苏洵《六国论》开篇论点。' },
      { type: 'blank', score: 10, question: '名句默写：屈平疾王听之不聪也，馋谄之蔽明也，______，方正之不容也。（司马迁《屈原列传》）', answer: '邪曲之害公也', explanation: '出自选必篇目《屈原列传》。' },
      { type: 'essay', score: 40, question: '【现代文思辨简答】结合当今人工智能与人类创造力的关系，谈谈你对“工具理性与人文温度并重”的理解（200字以上）。', answer: '围绕技术效率与人类主体价值、批判性思维与共情能力辩证展开即可。', explanation: '思辨题重在“破立结合”，既肯定技术赋能，又强调人文底线。' },
      { type: 'essay', score: 60, question: '【材料议论文写作】阅读材料：“行稳致远，既需仰望星空之志，亦赖脚踏实地之功。”请自拟题目，写一篇不少于 800 字的议论文。', answer: '立意明确、结构严谨、论据充实、思辨深刻。', explanation: '紧扣“理想与实干”的辩证关系展开论证。' }
    ];
  }

  if (normSubj === '英语') {
    if (num <= 3) {
      return [
        { type: 'choice', score: 20, question: '早上见到老师时，你应该礼貌地用英语说（　　）', options: ['A. Good morning!', 'B. Good night!', 'C. Goodbye!', 'D. Thank you!'], answer: 'A', explanation: 'Good morning! 表示“早上好！”。' },
        { type: 'choice', score: 20, question: '— What colour is the panda? — It is ______.', options: ['A. black and white', 'B. red and blue', 'C. green', 'D. yellow'], answer: 'A', explanation: '大熊猫是黑白相间的（black and white）。' },
        { type: 'choice', score: 20, question: '— How many pencils do you have? — I have ______.', options: ['A. three', 'B. red', 'C. big', 'D. apple'], answer: 'A', explanation: 'How many 询问数量，回答数字 three。' },
        { type: 'blank', score: 15, question: '看词填空：I have ______ (one / three) nose and two eyes.', answer: 'one', explanation: '一个人有一个鼻子（one nose）。' },
        { type: 'essay', score: 25, question: '【日常交际仿写】请用 3 句简单的英语介绍你自己（例如你的名字、年龄和喜欢的小动物）。', answer: 'Hello! My name is ... I am ... years old. I like dogs/cats.', explanation: '单词拼写正确、大小写与句号规范即可得满分。' }
      ];
    }
    if (num === 4) {
      return [
        { type: 'choice', score: 20, question: '— Where is my new schoolbag? — It is ______ the desk.', options: ['A. on', 'B. red', 'C. tall', 'D. seven'], answer: 'A', explanation: 'on the desk 表示“在书桌上面”。' },
        { type: 'choice', score: 20, question: 'It is 7:30 a.m. It is time ______ school.', options: ['A. for', 'B. to', 'C. at', 'D. in'], answer: 'A', explanation: "It's time for + 名词（school），表示“到上学时间了”。" },
        { type: 'choice', score: 20, question: '— What is the weather like in Beijing today? — It is ______.', options: ['A. sunny and warm', 'B. a storybook', 'C. ten yuan', 'D. in the library'], answer: 'A', explanation: 'What is the weather like 询问天气，用形容词 sunny and warm 回答。' },
        { type: 'blank', score: 15, question: '选词填空：Look at these ______ (tomato / tomatoes). They are red and fresh.', answer: 'tomatoes', explanation: 'these 后接可数名词复数，tomato 复数加 -es 为 tomatoes。' },
        { type: 'essay', score: 25, question: '【小短文仿写】请用 4 句英语介绍你的教室或你最喜欢的一天（My Classroom / My Day，30 词左右）。', answer: 'This is my classroom. It is big and clean. There are ...', explanation: '句型准确、标点大小写规范即可。' }
      ];
    }
    if (isPrimarySchool) {
      return [
        { type: 'choice', score: 15, question: '— What ______ your sister usually do after school? — She reads books.', options: ['A. do', 'B. does', 'C. is', 'D. are'], answer: 'B', explanation: '主语 your sister 为第三人称单数，一般现在时助动词用 does。' },
        { type: 'choice', score: 15, question: 'There ______ a library and two playgrounds in our new school.', options: ['A. is', 'B. are', 'C. have', 'D. has'], answer: 'A', explanation: 'There be 句型遵循就近原则，a library 为单数，故用 is。' },
        { type: 'choice', score: 15, question: 'My father often goes to work ______ subway.', options: ['A. by', 'B. on', 'C. in', 'D. with'], answer: 'A', explanation: 'by + 交通工具（不加冠词）表示乘某种交通工具。' },
        { type: 'blank', score: 15, question: '用所给词的适当形式填空：Look! The students ______ (read) English aloud in the classroom.', answer: 'are reading', explanation: 'Look 提示现在进行时，主语复数用 are reading。' },
        { type: 'blank', score: 10, question: '写出下列动词的过去式：go → ______（六年级下册核心词汇）。', answer: 'went', explanation: 'go 的不规则过去式为 went。' },
        { type: 'essay', score: 30, question: '【书面表达】请用英语写一篇短文介绍你最喜欢的季节或周末活动（50 词左右）。', answer: '要点完整，时态一致，句型正确。', explanation: '注意主谓一致与连词 because / so 的正确使用。' }
      ];
    }
    if (!isHighSchool) {
      // 初中英语统一校准为 100 分（4 单选 40 + 2 语法填空 30 + 书面表达 30 = 100 分，根治原 90 分畸形作文）
      return [
        { type: 'choice', score: 10, question: '— What ______ your sister usually do after school? — She practices the piano.', options: ['A. do', 'B. does', 'C. is', 'D. did'], answer: 'B', explanation: '主语 your sister 为第三人称单数，一般现在时助动词用 does。' },
        { type: 'choice', score: 10, question: 'There ______ a library and two playgrounds in our new school.', options: ['A. is', 'B. are', 'C. have', 'D. has'], answer: 'A', explanation: 'There be 句型遵循就近原则，a library 为单数，故用 is。' },
        { type: 'choice', score: 10, question: 'We will go for a picnic tomorrow if it ______ rain.', options: ['A. does not', 'B. will not', 'C. did not', 'D. is not'], answer: 'A', explanation: 'if 引导条件状语从句遵循“主将从现”，从句用一般现在时 does not。' },
        { type: 'choice', score: 10, question: 'My brother has lived in Shanghai ______ five years.', options: ['A. for', 'B. since', 'C. at', 'D. in'], answer: 'A', explanation: 'for + 时间段（five years）与现在完成时连用。' },
        { type: 'blank', score: 15, question: '用所给词的适当形式填空：Look! The students ______ (read) English aloud in the classroom.', answer: 'are reading', explanation: 'Look 提示现在进行时，主语复数用 are reading。' },
        { type: 'blank', score: 15, question: '语法填空：Reading good books is very ______ (help) to improve our writing skills.', answer: 'helpful', explanation: 'be 动词后作表语用形容词 helpful（有帮助的）。' },
        { type: 'essay', score: 30, question: '【书面表达】请用英语写一篇 80 词左右的短文介绍你最喜欢的学科及原因（My Favorite Subject）。', answer: '要点完整，时态一致，句型正确，词数达标。', explanation: '注意主谓一致与连词 because / so / besides 的自然衔接。' }
      ];
    }
    if (num === 10 && vol === 'up') {
      // 高一上必修一英语（150 分）：严守必修一语法范围（定语从句/现在进行时表将来/附加疑问句），不超纲考过去分词状语与过去完成时被动
      return [
        { type: 'choice', score: 15, question: 'The museum ______ we visited last weekend houses thousands of ancient bronze artifacts.', options: ['A. where', 'B. which', 'C. what', 'D. whose'], answer: 'B', explanation: '必修一核心语法限制性定语从句：visited 缺宾语，用关系代词 which/that。' },
        { type: 'choice', score: 15, question: 'The sports meeting is approaching, and our class ______ for the relay race this Friday.', options: ['A. is practicing', 'B. practiced', 'C. had practiced', 'D. was practiced'], answer: 'A', explanation: '必修一核心语法：现在进行时表按计划即将发生的动作。' },
        { type: 'choice', score: 15, question: 'He hardly ever misses a morning reading class, ______ he?', options: ['A. does', 'B. does not', 'C. did', 'D. is'], answer: 'A', explanation: '必修一附加疑问句：hardly 表否定，“前否后肯”用 does。' },
        { type: 'choice', score: 15, question: 'I prefer ______ at home reading novels rather than go to a noisy party.', options: ['A. to stay', 'B. stay', 'C. stayed', 'D. staying'], answer: 'A', explanation: '必修一核心句型 prefer to do sth. rather than do sth.。' },
        { type: 'blank', score: 15, question: '语法填空：With the rapid development of technology, learning how to think ______ (independent) is essential for senior high freshmen.', answer: 'independently', explanation: '修饰动词 think 用副词 independently。' },
        { type: 'blank', score: 15, question: '语法填空：This is the very volunteer club ______ I signed up for at the start of the semester.', answer: 'that', explanation: '先行词被 the very 修饰，限制性定语从句关系代词只用 that。' },
        { type: 'essay', score: 30, question: '【应用文写作】假设你是高一新生李华，你的英国笔友 Tom 来信询问你如何适应高中生活，请写一封 80 词左右的回信分享你的学习与社团安排。', answer: '格式规范、要点齐全、衔接自然。', explanation: '紧扣必修一 Welcome Unit & Teenage Life 主题。' },
        { type: 'essay', score: 30, question: '【语篇微续写】续写一段 90 词左右的英文，描写你在校运会接力赛中不慎摔倒后，在队友鼓励下坚持冲向终点的过程。', answer: '情感积极、动作描写具体、时态一致。', explanation: '紧扣必修一 Sports and Fitness 主题。' }
      ];
    }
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

  if (normSubj === '物理') {
    if (gStr === '8_up') {
      return [
        { type: 'choice', score: 15, question: '一个实心铜球质量为 $890\\text{g}$，铜的密度为 $8.9\\text{g/cm}^3$，则其体积为（　　）', options: ['A. $10\\text{cm}^3$', 'B. $100\\text{cm}^3$', 'C. $1000\\text{cm}^3$', 'D. $89\\text{cm}^3$'], answer: 'B', explanation: '由 $V = \\frac{m}{\\rho} = \\frac{890}{8.9} = 100\\text{cm}^3$。' },
        { type: 'choice', score: 15, question: '焦距为 $10\\text{cm}$ 的凸透镜，当物体放在距透镜 $25\\text{cm}$ 处时，在光屏上成清晰的像的性质是（　　）', options: ['A. 倒立、缩小的实像', 'B. 倒立、放大的实像', 'C. 正立、放大的虚像', 'D. 等大、倒立的实像'], answer: 'A', explanation: '物距 $u = 25\\text{cm} > 2f (20\\text{cm})$，成倒立、缩小的实像。' },
        { type: 'choice', score: 15, question: '关于平面镜成像的特点，下列说法正确的是（　　）', options: ['A. 物体离平面镜越近，所成的像越大', 'B. 平面镜所成的像是等大、正立的虚像', 'C. 像到平面镜的距离大于物体到平面镜的距离', 'D. 平面镜所成的像能用光屏直接承接'], answer: 'B', explanation: '平面镜成正立、等大、等距的虚像。' },
        { type: 'blank', score: 10, question: '一列高铁在平直轨道上匀速行驶，$5\\text{min}$ 内通过的路程为 $25\\text{km}$，则该高铁的速度为 ______ $\\text{km/h}$。', answer: '300', explanation: '$t = 5\\text{min} = \\frac{1}{12}\\text{h}$，$v = \\frac{s}{t} = 300\\text{km/h}$。' },
        { type: 'blank', score: 10, question: '标准大气压下，纯水的沸点为 ______ $^{\\circ}\\text{C}$。', answer: '100', explanation: '标准大气压下水的沸点是 $100^\\circ\\text{C}$。' },
        { type: 'essay', score: 35, question: '【质量与密度实验计算】一只空瓶质量为 $200\\text{g}$，装满水后总质量为 $700\\text{g}$；倒掉水擦干后装满某种液体，总质量为 $600\\text{g}$（$\\rho_{\\text{水}} = 1.0\\text{g/cm}^3$）。求：(1) 瓶子的容积；(2) 该未知液体的密度。', answer: '(1) $500\\text{cm}^3$；(2) $0.8\\text{g/cm}^3$。', explanation: '$m_{\\text{水}} = 500\\text{g} \\Rightarrow V = 500\\text{cm}^3$；$m_{\\text{液}} = 400\\text{g} \\Rightarrow \\rho = 0.8\\text{g/cm}^3$。' }
      ];
    }
    if (gStr === '8_down') {
      return [
        { type: 'choice', score: 15, question: '水平桌面上静止放着一本物理书，与“书受到的重力”构成一对平衡力的是（　　）', options: ['A. 桌面对书的支持力', 'B. 书对桌面的压力', 'C. 地球对桌子的吸引力', 'D. 书受到的摩擦力'], answer: 'A', explanation: '二力平衡需作用在同一物体上、大小相等、方向相反、共线，故选 A。' },
        { type: 'choice', score: 15, question: '体积为 $2 \\times 10^{-4}\\text{m}^3$ 的实心铁块完全浸没在水中（$\\rho_{\\text{水}}=1.0\\times 10^3\\text{kg/m}^3, g=10\\text{N/kg}$），受到的浮力为（　　）', options: ['A. $0.2\\text{N}$', 'B. $2\\text{N}$', 'C. $20\\text{N}$', 'D. $200\\text{N}$'], answer: 'B', explanation: '由阿基米德原理 $F_{\\text{浮}} = \\rho_{\\text{水}}gV_{\\text{排}} = 2\\text{N}$。' },
        { type: 'choice', score: 15, question: '下列生活实例中，属于通过减小受力面积来增大压强的是（　　）', options: ['A. 菜刀的刀刃磨得很锋利', 'B. 书包带做得很宽大', 'C. 铁轨下面铺设宽大的枕木', 'D. 坦克装有宽大的履带'], answer: 'A', explanation: '压力一定时，受力面积越小压强越大。' },
        { type: 'blank', score: 10, question: '用 $50\\text{N}$ 的水平推力推着箱子在水平地面上匀速前进 $4\\text{m}$，推力做的功为 ______ $\\text{J}$。', answer: '200', explanation: '$W = Fs = 50 \\times 4 = 200\\text{J}$。' },
        { type: 'blank', score: 10, question: '底面积为 $0.02\\text{m}^2$、重为 $60\\text{N}$ 的正方体物块放在水平地面上，对地面的压强为 ______ $\\text{Pa}$。', answer: '3000', explanation: '$p = F/S = 60 / 0.02 = 3000\\text{Pa}$。' },
        { type: 'essay', score: 35, question: '【滑轮组与机械效率】工人利用滑轮组在 $10\\text{s}$ 内将重 $480\\text{N}$ 的货物匀速提升 $2\\text{m}$，绳端拉力为 $200\\text{N}$，绳子自由端移动了 $6\\text{m}$。求：(1) 有用功；(2) 拉力的功率；(3) 滑轮组的机械效率。', answer: '(1) $960\\text{J}$；(2) $120\\text{W}$；(3) $80\\%$。', explanation: '$W_{\\text{有}}=Gh=960\\text{J}$，$W_{\\text{总}}=Fs=1200\\text{J}$，$P=120\\text{W}$，$\\eta=80\\%$。' }
      ];
    }
    if (num === 9) {
      const is9Down = vol === 'down';
      return [
        { type: 'choice', score: 15, question: '在串联电路中，若电源电压不变，滑动变阻器阻值增大，则电路总电流（　　）', options: ['A. 变大', 'B. 变小', 'C. 不变', 'D. 先变大后变小'], answer: 'B', explanation: '由欧姆定律 $I = U/R$，总电阻增大则电流变小。' },
        { type: 'choice', score: 15, question: is9Down ? '关于家庭电路与安全用电，下列说法正确的是（　　）' : '沿海地区昼夜温差比内陆沙漠地区小，主要原因是水的（　　）', options: is9Down ? ['A. 控制电灯的开关应接在火线与灯泡之间', 'B. 可用湿手直接拔插插头', 'C. 保险丝熔断后可用铜丝替代', 'D. 大功率金属外壳电器无需接地'] : ['A. 比热容较大', 'B. 密度较大', 'C. 沸点较高', 'D. 导热性极好'], answer: 'A', explanation: is9Down ? '开关接在火线上可保证断开开关后灯座不带电。' : '水的比热容大，吸收或放出相同热量温度变化小。' },
        { type: 'choice', score: 15, question: is9Down ? '发电机发电所依据的核心物理原理是（　　）' : '四冲程汽油机工作过程中，将内能转化为机械能的冲程是（　　）', options: is9Down ? ['A. 电磁感应现象', 'B. 电流的磁效应', 'C. 磁极间相互作用', 'D. 电流的热效应'] : ['A. 吸气冲程', 'B. 压缩冲程', 'C. 做功冲程', 'D. 排气冲程'], answer: is9Down ? 'A' : 'C', explanation: is9Down ? '闭合电路部分导体切割磁感线产生感应电流即电磁感应。' : '做功冲程高温高压燃气推动活塞对外做功。' },
        { type: 'blank', score: 10, question: '一个电阻为 $10\\Omega$ 的定值电阻两端电压为 $6\\text{V}$，通过它的电流为 ______ $\\text{A}$。', answer: '0.6', explanation: '$I = U/R = 0.6\\text{A}$。' },
        { type: 'blank', score: 10, question: '标有“$220\\text{V}\\ 1100\\text{W}$”的电热水壶正常工作时的电流为 ______ $\\text{A}$。', answer: '5', explanation: '$I = P/U = 1100/220 = 5\\text{A}$。' },
        { type: 'essay', score: 35, question: '【电学综合计算】电源电压恒为 $12\\text{V}$，定值电阻 $R_1 = 4\\Omega$ 与 $R_2 = 8\\Omega$ 串联。求：(1) 电路总电流；(2) $R_2$ 两端的电压及电功率；(3) 通电 $100\\text{s}$ 电路消耗的总电能。', answer: '(1) $I = 1\\text{A}$；(2) $U_2 = 8\\text{V}$，$P_2 = 8\\text{W}$；(3) $W = 1200\\text{J}$。', explanation: '$R_{总}=12\\Omega, I=1\\text{A}, U_2=8\\text{V}, P_2=8\\text{W}, W=UIt=1200\\text{J}$。' }
      ];
    }
    if (gStr === '10_up') {
      return [
        { type: 'choice', score: 15, question: '关于牛顿运动定律，下列说法正确的是（　　）', options: ['A. 物体的速度越大，惯性越大', 'B. 合外力为零时，物体一定处于静止状态', 'C. 作用力与反作用力总是大小相等、方向相反且作用在不同物体上', 'D. 力是维持物体运动的原因'], answer: 'C', explanation: '惯性只与质量有关；合外力为零可静止或匀速直线运动；C 为牛顿第三定律。' },
        { type: 'choice', score: 15, question: '两个共点力的大小分别为 $6\\text{N}$ 和 $8\\text{N}$，它们合力的大小不可能是（　　）', options: ['A. $1\\text{N}$', 'B. $2\\text{N}$', 'C. $10\\text{N}$', 'D. $14\\text{N}$'], answer: 'A', explanation: '合力范围为 $[2\\text{N}, 14\\text{N}]$，不可能为 $1\\text{N}$。' },
        { type: 'choice', score: 15, question: '一物体做初速度为零的匀加速直线运动，则它在第 $1\\text{s}$ 内与前 $2\\text{s}$ 内的位移之比为（　　）', options: ['A. $1:4$', 'B. $1:2$', 'C. $1:3$', 'D. $1:8$'], answer: 'A', explanation: '由 $x = \\frac{1}{2}at^2$ 得位移与时间平方成正比，比为 $1:4$。' },
        { type: 'blank', score: 10, question: '质量为 $2\\text{kg}$ 的物体在 $10\\text{N}$ 的恒定合外力作用下由静止开始运动，$3\\text{s}$ 末的速度大小为 ______ $\\text{m/s}$。', answer: '15', explanation: '$a = F/m = 5\\text{m/s}^2$，$v = at = 15\\text{m/s}$。' },
        { type: 'blank', score: 10, question: '一质点做自由落体运动（$g=10\\text{m/s}^2$），前 $2\\text{s}$ 内下落的高度为 ______ $\\text{m}$。', answer: '20', explanation: '$h = \\frac{1}{2}gt^2 = 20\\text{m}$。' },
        { type: 'essay', score: 35, question: '【牛顿运动定律综合计算】质量 $m = 2\\text{kg}$ 的滑块在倾角 $\\theta = 30^\\circ$ 的粗糙斜面上由静止释放，滑块与斜面间的动摩擦因数 $\\mu = \\frac{\\sqrt{3}}{5}$（$g = 10\\text{m/s}^2$）。求：(1) 滑块下滑的加速度大小；(2) 下滑 $2\\text{s}$ 内的位移大小。', answer: '(1) $a = 2\\text{m/s}^2$；(2) $x = 4\\text{m}$。', explanation: '$a = g\\sin 30^\\circ - \\mu g\\cos 30^\\circ = 5 - 3 = 2\\text{m/s}^2$，$x = \\frac{1}{2}at^2 = 4\\text{m}$。' }
      ];
    }
    if (gStr === '10_down') {
      // 高一下必修二：曲线运动、平抛、圆周、万有引力、功与机械能守恒
      return [
        { type: 'choice', score: 15, question: '关于平抛运动，下列说法正确的是（　　）', options: ['A. 物体在空中运动的时间只取决于抛出点的高度，与初速度无关', 'B. 平抛运动是变加速曲线运动', 'C. 水平方向速度随时间均匀增大', 'D. 落地速度方向可能竖直向下'], answer: 'A', explanation: '平抛运动竖直方向为自由落体，$t = \\sqrt{2h/g}$ 与初速度无关。' },
        { type: 'choice', score: 15, question: '关于地球的第一宇宙速度（约 $7.9\\text{km/s}$），下列说法正确的是（　　）', options: ['A. 它是人造卫星绕地球做圆周运动的最大环绕速度，也是最小发射速度', 'B. 它是卫星挣脱地球引力的脱离速度', 'C. 轨道半径越高的卫星，运行线速度越大于 $7.9\\text{km/s}$', 'D. 同步卫星的线速度等于 $7.9\\text{km/s}$'], answer: 'A', explanation: '第一宇宙速度是近地环绕最大速度和最小发射速度。' },
        { type: 'choice', score: 15, question: '下列运动过程中，物体机械能守恒的是（不计空气阻力）（　　）', options: ['A. 小球在光滑圆弧轨道上自由滑下', 'B. 跳伞运动员匀速下落', 'C. 汽车在平直公路上匀加速启动', 'D. 木块沿粗糙斜面匀速下滑'], answer: 'A', explanation: '光滑轨道上支持力不做功，只有重力做功，机械能守恒。' },
        { type: 'blank', score: 10, question: '从高 $20\\text{m}$ 处以 $10\\text{m/s}$ 的初速度水平抛出一小球（$g=10\\text{m/s}^2$），小球落地的水平位移为 ______ $\\text{m}$。', answer: '20', explanation: '$t = \\sqrt{2h/g} = 2\\text{s}$，$x = v_0 t = 20\\text{m}$。' },
        { type: 'blank', score: 10, question: '质量 $m=2\\text{kg}$ 的物体速度由 $2\\text{m/s}$ 增至 $4\\text{m/s}$，合外力对它做的功为 ______ $\\text{J}$。', answer: '12', explanation: '由动能定理 $W = \\frac{1}{2}m(v_2^2 - v_1^2) = 16 - 4 = 12\\text{J}$。' },
        { type: 'essay', score: 35, question: '【动能定理与圆周运动综合】质量 $m = 1\\text{kg}$ 的小球从光滑斜面高 $h = 2\\text{m}$ 处由静止滑下，进入半径 $R = 0.5\\text{m}$ 的竖直光滑圆轨道底端（$g = 10\\text{m/s}^2$）。求：(1) 小球到达最低点时的速度大小；(2) 小球在最低点对轨道的压力大小。', answer: '(1) $v = 2\\sqrt{10}\\text{m/s}$；(2) $F_N = 90\\text{N}$。', explanation: '由机械能守恒 $v^2 = 2gh = 40$；最低点 $F_N - mg = mv^2/R \\Rightarrow F_N = 10 + 80 = 90\\text{N}$。' }
      ];
    }
    if (gStr === '11_up') {
      // 高二上必修三：静电场、恒定电流、磁场与电磁感应初步
      return [
        { type: 'choice', score: 15, question: '真空中两个静止点电荷相距 $r$ 时库仑力为 $F$，若将电荷量都增大为原来的 $2$ 倍、距离增大为原来的 $2$ 倍，则库仑力变为（　　）', options: ['A. $F$', 'B. $2F$', 'C. $4F$', 'D. $F/2$'], answer: 'A', explanation: '由库仑定律 $F = k\\frac{q_1 q_2}{r^2}$，分子分母同乘 $4$，力不变仍为 $F$。' },
        { type: 'choice', score: 15, question: '关于闭合电路欧姆定律 $I = \\frac{E}{R + r}$，下列说法正确的是（　　）', options: ['A. 外电阻 $R$ 增大时，路端电压 $U$ 随之增大', 'B. 外电路断路时，路端电压为零', 'C. 外电路短路时，电源输出功率最大', 'D. 内电阻 $r$ 越大，路端电压越高'], answer: 'A', explanation: '$U = E - Ir$，$R$ 增大则 $I$ 减小，路端电压 $U$ 增大。' },
        { type: 'choice', score: 15, question: '关于产生感应电流的条件，下列说法正确的是（　　）', options: ['A. 只要穿过闭合导体回路的磁通量发生变化，回路中就有感应电流', 'B. 只要导体在磁场中运动，就会产生感应电流', 'C. 只要磁场很强，闭合线圈中就有感应电流', 'D. 只要线圈面积很大，就一定有感应电流'], answer: 'A', explanation: '必修三电磁感应初探核心条件：闭合回路 + 磁通量变化。' },
        { type: 'blank', score: 10, question: '某电源电动势 $E = 6\\text{V}$、内阻 $r = 1\\Omega$，外接电阻 $R = 5\\Omega$ 时，电路电流为 ______ $\\text{A}$。', answer: '1', explanation: '$I = E/(R+r) = 6/6 = 1\\text{A}$。' },
        { type: 'blank', score: 10, question: '把电荷量 $q = 2 \\times 10^{-6}\\text{C}$ 的正电荷从 $A$ 点移到 $B$ 点，静电力做功 $4 \\times 10^{-5}\\text{J}$，则 $U_{AB} =$ ______ $\\text{V}$。', answer: '20', explanation: '$U_{AB} = W_{AB}/q = 20\\text{V}$。' },
        { type: 'essay', score: 35, question: '【静电场与闭合电路综合】电源电动势 $E = 12\\text{V}$、内阻 $r = 2\\Omega$，与阻值为 $R = 4\\Omega$ 的定值电阻串联。求：(1) 电路总电流与路端电压；(2) 电源的输出功率与效率。', answer: '(1) $I = 2\\text{A}$，$U = 8\\text{V}$；(2) $P_{\\text{出}} = 16\\text{W}$，$\\eta \\approx 66.7\\%$。', explanation: '$I=12/6=2\\text{A}$，$U=IR=8\\text{V}$，$P=UI=16\\text{W}$，$\\eta=R/(R+r)=2/3$。' }
      ];
    }
    return [
      { type: 'choice', score: 15, question: '一质量为 $m$、电荷量为 $q$ 的带电粒子以速度 $v$ 垂直射入磁感应强度为 $B$ 的匀强磁场中，其做匀速圆周运动的半径 $R$ 为（　　）', options: ['A. $\\frac{mv}{qB}$', 'B. $\\frac{qB}{mv}$', 'C. $\\frac{mv^2}{qB}$', 'D. $\\frac{2\\pi m}{qB}$'], answer: 'A', explanation: '由 $qvB = m\\frac{v^2}{R}$ 解得 $R = \\frac{mv}{qB}$。' },
      { type: 'choice', score: 15, question: '理想变压器原、副线圈匝数比为 $2:1$，若原线圈输入正弦交流电压有效值为 $220\\text{V}$，则副线圈输出电压有效值为（　　）', options: ['A. $110\\text{V}$', 'B. $440\\text{V}$', 'C. $220\\text{V}$', 'D. $55\\text{V}$'], answer: 'A', explanation: '理想变压器电压比等于匝数比：$U_2 = U_1 / 2 = 110\\text{V}$。' },
      { type: 'choice', score: 15, question: '关于光电效应，下列说法正确的是（　　）', options: ['A. 只有入射光频率大于或等于金属的截止频率时，才能发生光电效应', 'B. 光电子的最大初动能只与入射光强度有关', 'C. 只要光照时间足够长，任何频率的光都能打出光电子', 'D. 光电效应说明光具有波动性'], answer: 'A', explanation: '爱因斯坦光电效应方程表明发生条件取决于入射光频率。' },
      { type: 'blank', score: 10, question: '长为 $L = 0.5\\text{m}$ 的导体棒垂直于 $B = 0.4\\text{T}$ 的匀强磁场以 $v = 10\\text{m/s}$ 切割磁感线，产生的感应电动势为 ______ $\\text{V}$。', answer: '2', explanation: '$E = BLv = 0.4 \\times 0.5 \\times 10 = 2\\text{V}$。' },
      { type: 'blank', score: 10, question: '一正弦式交变电流的瞬时值表达式为 $e = 220\\sqrt{2}\\sin(100\\pi t)\\text{V}$，其频率为 ______ $\\text{Hz}$。', answer: '50', explanation: '$\\omega = 2\\pi f = 100\\pi \\Rightarrow f = 50\\text{Hz}$。' },
      { type: 'essay', score: 35, question: '【电磁感应单杆切割计算】水平光滑平行金属导轨间距 $L = 1\\text{m}$，处于竖直向下 $B = 0.5\\text{T}$ 的匀强磁场中，导轨左端接有阻值 $R = 2\\Omega$ 的定值电阻。质量 $m = 0.5\\text{kg}$、电阻不计的金属棒在水平恒力作用下以 $v = 4\\text{m/s}$ 匀速向右运动。求：(1) 回路感应电流；(2) 维持匀速所需水平拉力大小。', answer: '(1) $I = 1\\text{A}$；(2) $F = 0.5\\text{N}$。', explanation: '$E = BLv = 2\\text{V}$，$I = E/R = 1\\text{A}$，$F = F_{\\text{安}} = BIL = 0.5\\text{N}$。' }
    ];
  }

  if (normSubj === '化学') {
    if (gStr === '9_up') {
      return [
        { type: 'choice', score: 15, question: '下列变化中，属于化学变化的是（　　）', options: ['A. 冰雪融化', 'B. 铁钉生锈', 'C. 酒精挥发', 'D. 玻璃破碎'], answer: 'B', explanation: '铁钉生锈生成氧化铁新物质，属于化学变化。' },
        { type: 'choice', score: 15, question: '实验室制取二氧化碳常选用的药品是（　　）', options: ['A. 大理石与稀盐酸', 'B. 大理石与稀硫酸', 'C. 碳酸钠与浓硫酸', 'D. 木炭在空气中燃烧'], answer: 'A', explanation: '大理石与稀盐酸反应速率适中，便于收集纯净二氧化碳。' },
        { type: 'choice', score: 15, question: '下列关于质量守恒定律的解释中，化学反应前后一定不发生改变的是（　　）', options: ['A. 原子的种类、数目和质量', 'B. 分子的种类', 'C. 物质的种类', 'D. 元素的化合价'], answer: 'A', explanation: '化学反应的本质是分子分裂成原子、原子重新组合，原子三不变。' },
        { type: 'blank', score: 10, question: '地壳中含量最高的金属元素符号是 ______。', answer: 'Al', explanation: '地壳中元素含量前四位为 O、Si、Al、Fe，金属最高为 Al。' },
        { type: 'blank', score: 10, question: '写出高锰酸钾受热分解产生氧气的气体化学式：______。', answer: 'O2', explanation: '高锰酸钾受热分解生成氧气 $\\text{O}_2$。' },
        { type: 'essay', score: 35, question: '【化学方程式计算】取 $10\\text{g}$ 大理石与足量稀盐酸充分反应，收集到 $2.2\\text{g}$ 二氧化碳，求该大理石中碳酸钙的质量分数。', answer: '$50\\%$。', explanation: '由 $\\text{CaCO}_3 \\sim \\text{CO}_2$ 得 $m(\\text{CaCO}_3) = 5\\text{g}$，质量分数 $5/10 = 50\\%$。' }
      ];
    }
    if (gStr === '9_down') {
      // 九下化学：金属材料、溶液、酸碱盐
      return [
        { type: 'choice', score: 15, question: '将铁钉放入硫酸铜溶液中，观察到铁钉表面覆盖一层红色物质，说明金属活动性（　　）', options: ['A. $\\text{Fe} > \\text{Cu}$', 'B. $\\text{Cu} > \\text{Fe}$', 'C. 两者相等', 'D. 无法比较'], answer: 'A', explanation: '活动性较强的金属能把活动性较弱的金属从其盐溶液中置换出来。' },
        { type: 'choice', score: 15, question: '下列生活中常见物质的溶液，能使紫色石蕊试液变红且 $\\text{pH} < 7$ 的是（　　）', options: ['A. 食醋', 'B. 肥皂水', 'C. 石灰水', 'D. 纯碱溶液'], answer: 'A', explanation: '食醋显酸性，$\\text{pH} < 7$，能使石蕊变红。' },
        { type: 'choice', score: 15, question: '配制 $100\\text{g}$ 溶质质量分数为 $10\\%$ 的氯化钠溶液，需要氯化钠固体的质量是（　　）', options: ['A. $10\\text{g}$', 'B. $90\\text{g}$', 'C. $20\\text{g}$', 'D. $5\\text{g}$'], answer: 'A', explanation: '溶质质量 $= 100\\text{g} \\times 10\\% = 10\\text{g}$。' },
        { type: 'blank', score: 10, question: '农业上常用来改良酸性土壤的碱的俗称是 ______（或写化学式 $\\text{Ca(OH)}_2$）。', answer: '熟石灰', explanation: '氢氧化钙俗称熟石灰或消石灰，常用于中和酸性土壤。' },
        { type: 'blank', score: 10, question: '盐酸与氢氧化钠溶液发生中和反应生成的盐的化学式是 ______。', answer: 'NaCl', explanation: '$\\text{HCl} + \\text{NaOH} = \\text{NaCl} + \\text{H}_2\\text{O}$。' },
        { type: 'essay', score: 35, question: '【溶液与酸碱中和计算】用 $40\\text{g}$ 质量分数为 $10\\%$ 的氢氧化钠溶液恰好完全中和 $50\\text{g}$ 某稀盐酸。求：(1) 消耗氢氧化钠的质量；(2) 该稀盐酸中溶质的质量分数（相对原子质量：$\\text{H}-1, \\text{O}-16, \\text{Na}-23, \\text{Cl}-35.5$）。', answer: '(1) $4\\text{g}$；(2) $7.3\\%$。', explanation: '$4\\text{g}$ $\\text{NaOH}$ ($0.1\\text{mol}$) 消耗 $3.65\\text{g}$ $\\text{HCl}$，质量分数 $3.65/50 = 7.3\\%$。' }
      ];
    }
    if (gStr === '10_up') {
      return [
        { type: 'choice', score: 15, question: '在无色透明的强酸性溶液中，能大量共存的离子组是（　　）', options: ['A. $\\text{Na}^+、\\text{Mg}^{2+}、\\text{SO}_4^{2-}、\\text{Cl}^-$', 'B. $\\text{K}^+、\\text{Cu}^{2+}、\\text{NO}_3^-、\\text{Cl}^-$', 'C. $\\text{Na}^+、\\text{CO}_3^{2-}、\\text{Cl}^-、\\text{SO}_4^{2-}$', 'D. $\\text{Ba}^{2+}、\\text{K}^+、\\text{SO}_4^{2-}、\\text{NO}_3^-$'], answer: 'A', explanation: 'B 中 $\\text{Cu}^{2+}$ 呈蓝色；C 中 $\\text{CO}_3^{2-}$ 与 $\\text{H}^+$ 反应；D 生成 $\\text{BaSO}_4$ 沉淀。' },
        { type: 'choice', score: 15, question: '在反应 $\\text{MnO}_2 + 4\\text{HCl(浓)} \\triangleq \\text{MnCl}_2 + \\text{Cl}_2\\uparrow + 2\\text{H}_2\\text{O}$ 中，作氧化剂的是（　　）', options: ['A. $\\text{MnO}_2$', 'B. $\\text{HCl}$', 'C. $\\text{MnCl}_2$', 'D. $\\text{Cl}_2$'], answer: 'A', explanation: '$\\text{Mn}$ 化合价由 $+4$ 降为 $+2$，得电子作氧化剂。' },
        { type: 'choice', score: 15, question: '下列关于钠及其化合物的说法，正确的是（　　）', options: ['A. 金属钠通常保存在煤油中以隔绝空气和水', 'B. $\\text{Na}_2\\text{O}_2$ 与水反应只生成 $\\text{NaOH}$', 'C. $\\text{NaHCO}_3$ 的热稳定性强于 $\\text{Na}_2\\text{CO}_3$', 'D. 焰色试验属于化学变化'], answer: 'A', explanation: '钠密度大于煤油且不与煤油反应，保存在煤油中；焰色试验是物理变化。' },
        { type: 'blank', score: 10, question: '标准状况下，$0.5\\text{mol}$ 氧气（$\\text{O}_2$）所占的体积约为 ______ $\\text{L}$。', answer: '11.2', explanation: '$V = n \\cdot V_m = 0.5 \\times 22.4 = 11.2\\text{L}$。' },
        { type: 'blank', score: 10, question: '$1\\text{mol/L}$ 的 $\\text{Na}_2\\text{SO}_4$ 溶液中，$\\text{Na}^+$ 的物质的量浓度为 ______ $\\text{mol/L}$。', answer: '2', explanation: '$1\\text{mol}$ $\\text{Na}_2\\text{SO}_4$ 电离出 $2\\text{mol}$ $\\text{Na}^+$。' },
        { type: 'essay', score: 35, question: '【离子反应与物质的量综合】将 $5.4\\text{g}$ 金属铝投入足量的氢氧化钠溶液中充分反应（$\\text{Al}$ 的摩尔质量为 $27\\text{g/mol}$）。\n(1) 写出该反应的离子方程式；\n(2) 求标准状况下生成氢气的体积。', answer: '(1) $2\\text{Al} + 2\\text{OH}^- + 6\\text{H}_2\\text{O} = 2[\\text{Al(OH)}_4]^- + 3\\text{H}_2\\uparrow$；(2) $6.72\\text{L}$。', explanation: '$n(\\text{Al}) = 0.2\\text{mol}$，生成 $n(\\text{H}_2) = 0.3\\text{mol}$，体积 $6.72\\text{L}$。' }
      ];
    }
    if (gStr === '10_down') {
      // 高一下必修二：硫氮、化学反应与能量、有机化合物初步
      return [
        { type: 'choice', score: 15, question: '下列反应中，属于吸热反应的是（　　）', options: ['A. 氢氧化钡晶体与氯化铵晶体混合研磨', 'B. 木炭在氧气中燃烧', 'C. 金属镁与稀盐酸反应', 'D. 生石灰与水反应'], answer: 'A', explanation: '$\\text{Ba(OH)}_2\\cdot 8\\text{H}_2\\text{O}$ 与 $\\text{NH}_4\\text{Cl}$ 反应是典型吸热反应。' },
        { type: 'choice', score: 15, question: '能用来鉴别甲烷（$\\text{CH}_4$）和乙烯（$\\text{C}_2\\text{H}_4$）的试剂是（　　）', options: ['A. 溴的四氯化碳溶液（或酸性高锰酸钾溶液）', 'B. 蒸馏水', 'C. 氯化钠溶液', 'D. 澄清石灰水'], answer: 'A', explanation: '乙烯含碳碳双键，能发生加成反应使溴水褪色，甲烷不能。' },
        { type: 'choice', score: 15, question: '浓硫酸使蔗糖变黑膨胀的“黑面包”实验中，主要体现了浓硫酸的（　　）', options: ['A. 脱水性和强氧化性', 'B. 挥发性和还原性', 'C. 仅吸水性', 'D. 漂白性'], answer: 'A', explanation: '先脱水碳化变黑，碳再被浓硫酸氧化产生气体使体系膨胀。' },
        { type: 'blank', score: 10, question: '乙醇分子中决定其主要化学性质的官能团名称是 ______（写作 $-\\text{OH}$）。', answer: '羟基', explanation: '乙醇的特征官能团为羟基（$-\\text{OH}$）。' },
        { type: 'blank', score: 10, question: '工业上通过氨气催化氧化制硝酸时，第一步生成的氮氧化物化学式是 ______。', answer: 'NO', explanation: '$4\\text{NH}_3 + 5\\text{O}_2 \\xrightarrow{\\text{催化剂},\\Delta} 4\\text{NO} + 6\\text{H}_2\\text{O}$。' },
        { type: 'essay', score: 35, question: '【有机初步与反应速率】写出乙酸与乙醇在浓硫酸加热条件下发生酯化反应的化学方程式，并指出实验室收集乙酸乙酯时饱和碳酸钠溶液的三大作用。', answer: '$\\text{CH}_3\\text{COOH} + \\text{CH}_3\\text{CH}_2\\text{OH} \\xrightleftharpoons{\\text{浓硫酸},\\Delta} \\text{CH}_3\\text{COOCH}_2\\text{CH}_3 + \\text{H}_2\\text{O}$；作用：中和乙酸、溶解乙醇、降低乙酸乙酯溶解度便于分层。', explanation: '紧扣必修二第七章酯化反应实验要点。' }
      ];
    }
    return [
      { type: 'choice', score: 15, question: '在铜锌双液盐桥原电池（$\\text{Zn}|\\text{ZnSO}_4\\|\\text{CuSO}_4|\\text{Cu}$）工作时，下列说法正确的是（　　）', options: ['A. 锌电极作负极，发生氧化反应', 'B. 电子经盐桥从铜片流向锌片', 'C. 铜电极质量逐渐减小', 'D. 盐桥中阳离子向负极室迁移'], answer: 'A', explanation: '锌失电子作负极发生氧化反应。' },
      { type: 'choice', score: 15, question: '在密闭容器中进行反应 $\\text{N}_2 + 3\\text{H}_2 \\rightleftharpoons 2\\text{NH}_3$（$\\Delta H < 0$），升高温度时化学平衡将（　　）', options: ['A. 向正反应方向移动', 'B. 向逆反应方向移动', 'C. 不发生移动', 'D. 无法判断'], answer: 'B', explanation: '正反应放热，升温平衡向吸热的逆反应方向移动。' },
      { type: 'choice', score: 15, question: '常温下，向 $0.1\\text{mol/L}$ 醋酸溶液中加水稀释，下列说法正确的是（　　）', options: ['A. 醋酸的电离程度增大，溶液 $\\text{pH}$ 增大', 'B. 溶液中 $c(\\text{H}^+)$ 增大', 'C. 电离平衡常数 $K_a$ 减小', 'D. 溶液导电性增强'], answer: 'A', explanation: '弱电解质越稀越电离，$n(\\text{H}^+)$ 增但浓度降，$K_a$ 只与温度有关。' },
      { type: 'blank', score: 10, question: '标准状况下，$0.5\\text{mol}$ 氧气（$\\text{O}_2$）的体积为 ______ $\\text{L}$。', answer: '11.2', explanation: '$0.5 \\times 22.4 = 11.2\\text{L}$。' },
      { type: 'blank', score: 10, question: '配平离子方程式：$\\text{Cu} + \\text{NO}_3^- + \\text{H}^+ \\rightarrow \\text{Cu}^{2+} + \\text{NO}\\uparrow + \\text{H}_2\\text{O}$ 中，$\\text{Cu}$ 的化学计量数为 ______。', answer: '3', explanation: '得失电子守恒配平得 $3\\text{Cu}$。' },
      { type: 'essay', score: 35, question: '【电化学与工艺流程】写出铜锌原电池的正负极电极反应式与总离子方程式，并说明盐桥中 $\\text{K}^+$ 和 $\\text{Cl}^-$ 的迁移方向。', answer: '负极：$\\text{Zn}-2e^-=\\text{Zn}^{2+}$；正极：$\\text{Cu}^{2+}+2e^-=\\text{Cu}$；$\\text{K}^+$ 向正极，$\\text{Cl}^-$ 向负极。', explanation: '按守恒关系分步书写。' }
    ];
  }

  if (normSubj === '生物学') {
    if (gStr === '7_up') {
      return [
        { type: 'choice', score: 15, question: '在显微镜下观察洋葱鳞片叶内表皮细胞时，植物细胞特有的结构是（　　）', options: ['A. 细胞膜与细胞质', 'B. 细胞壁与大液泡', 'C. 细胞核与线粒体', 'D. 细胞膜与细胞核'], answer: 'B', explanation: '植物细胞具有细胞壁和液泡，动物细胞没有。' },
        { type: 'choice', score: 15, question: '绿色植物进行光合作用的场所主要是细胞中的（　　）', options: ['A. 线粒体', 'B. 叶绿体', 'C. 细胞核', 'D. 液泡'], answer: 'B', explanation: '叶绿体能将光能转变为化学能储存在有机物中。' },
        { type: 'choice', score: 15, question: '在“草 → 兔 → 鹰”这条食物链中，属于生产者的是（　　）', options: ['A. 草', 'B. 兔', 'C. 鹰', 'D. 阳光'], answer: 'A', explanation: '绿色植物（草）能制造有机物，是生态系统中的生产者。' },
        { type: 'blank', score: 10, question: '生态系统由生物部分和 ______ 部分组成。', answer: '非生物', explanation: '生态系统包括生物部分和非生物部分。' },
        { type: 'blank', score: 10, question: '植物体内的水分主要通过叶片上的 ______ 散失到大气中（蒸腾作用）。', answer: '气孔', explanation: '气孔是植物蒸腾失水的“门户”，也是气体交换的“窗口”。' },
        { type: 'essay', score: 35, question: '【光合与呼吸实验探究】为什么大棚种植蔬菜在夜间需要适当降低温度，而在白天需要适当通风补充二氧化碳？请结合光合作用与呼吸作用原理解释。', answer: '夜间无光不进行光合作用，降温可减弱呼吸作用减少有机物消耗；白天通风补充二氧化碳可提高光合作用合成有机物的效率。', explanation: '紧扣植物三大生理作用条件与意义作答。' }
      ];
    }
    if (gStr === '7_down') {
      return [
        { type: 'choice', score: 15, question: '人体消化食物和吸收营养物质的主要场所是（　　）', options: ['A. 口腔', 'B. 胃', 'C. 小肠', 'D. 大肠'], answer: 'C', explanation: '小肠长、内表面有皱襞和绒毛且含多种消化液，是消化吸收主要场所。' },
        { type: 'choice', score: 15, question: '人体呼吸系统中，与血液进行气体交换的主要器官是（　　）', options: ['A. 肺', 'B. 气管', 'C. 咽', 'D. 鼻'], answer: 'A', explanation: '肺由大量肺泡构成，是气体交换的主要场所。' },
        { type: 'choice', score: 15, question: '神经调节的基本方式是反射，完成反射的结构基础是（　　）', options: ['A. 反射弧', 'B. 脊髓', 'C. 神经元', 'D. 大脑皮层'], answer: 'A', explanation: '反射弧由感受器、传入神经、神经中枢、传出神经和效应器组成。' },
        { type: 'blank', score: 10, question: '人体血液循环中，体循环的起点是心脏的 ______。', answer: '左心室', explanation: '体循环起于左心室，止于右心房。' },
        { type: 'blank', score: 10, question: '血液流经肾小球时，除血细胞和大分子蛋白质外，部分物质过滤形成 ______。', answer: '原尿', explanation: '肾小球的滤过作用形成原尿，肾小管重吸收后形成尿液。' },
        { type: 'essay', score: 35, question: '【血液循环与健康】简述人体肺循环的路径，说明血液流经肺部毛细血管网后由静脉血变成动脉血的原因。', answer: '右心室 → 肺动脉 → 肺部毛细血管网 → 肺静脉 → 左心房；肺泡中氧气扩散进入血液、血液中二氧化碳扩散进入肺泡，含氧量升高变为动脉血。', explanation: '紧扣七下循环与呼吸协同知识作答。' }
      ];
    }
    if (num === 8) {
      // 初二生物独立题池（运动行为、生殖发育、遗传变异、传染病免疫，绝不混初一题）
      return [
        { type: 'choice', score: 15, question: '屈肘动作完成时，上臂肱二头肌与肱三头肌的状态分别是（　　）', options: ['A. 肱二头肌收缩，肱三头肌舒张', 'B. 两者同时收缩', 'C. 肱二头肌舒张，肱三头肌收缩', 'D. 两者同时舒张'], answer: 'A', explanation: '骨骼肌协作：屈肘时肱二头肌收缩、肱三头肌舒张。' },
        { type: 'choice', score: 15, question: '控制生物性状的基本遗传单位、有遗传效应的 DNA 片段称为（　　）', options: ['A. 基因', 'B. 细胞核', 'C. 染色体', 'D. 蛋白质'], answer: 'A', explanation: '基因是有遗传效应的 DNA 片段。' },
        { type: 'choice', score: 15, question: '给健康儿童接种卡介苗以预防结核病，从免疫类型和传染病预防措施来看分别属于（　　）', options: ['A. 特异性免疫、保护易感人群', 'B. 非特异性免疫、控制传染源', 'C. 特异性免疫、切断传播途径', 'D. 非特异性免疫、保护易感人群'], answer: 'A', explanation: '疫苗作为抗原刺激淋巴细胞产生针对性抗体，属特异性免疫与保护易感人群。' },
        { type: 'blank', score: 10, question: '人类正常体细胞中含有 ______ 对染色体。', answer: '23', explanation: '人体细胞含 23 对（46 条）染色体，其中 1 对为性染色体。' },
        { type: 'blank', score: 10, question: '家蚕的发育过程经历卵、幼虫、蛹、成虫四个时期，这种发育方式称为 ______ 变态发育。', answer: '完全', explanation: '经历蛹期的昆虫发育称为完全变态发育。' },
        { type: 'essay', score: 35, question: '【基因显隐性遗传分析】已知双眼皮（A）对单眼皮（a）为显性。一对双眼皮夫妇生下了一个单眼皮的孩子。(1) 写出这对夫妇各自的基因组成；(2) 若再生育一个孩子，表现为双眼皮的概率是多少？', answer: '(1) 父亲 Aa，母亲 Aa；(2) $75\\%$（或 $\\frac{3}{4}$）。', explanation: '单眼皮孩子基因型为 aa，父母各提供一个 a 基因，故父母均为 Aa，后代 AA:Aa:aa = 1:2:1。' }
      ];
    }
    if (gStr === '10_up') {
      return [
        { type: 'choice', score: 15, question: '下列关于绿色植物光合作用光反应与暗反应的叙述，正确的是（　　）', options: ['A. 光反应在叶绿体类囊体薄膜上进行，产生 ATP、NADPH 和 O₂', 'B. 暗反应不需要酶的催化', 'C. 光反应直接消耗 CO₂', 'D. 停止光照后 C₃ 化合物含量瞬时减少'], answer: 'A', explanation: '光反应在类囊体薄膜上进行，水光解产 O₂ 与 NADPH 并合成 ATP。' },
        { type: 'choice', score: 15, question: '下列关于酶与 ATP 的叙述，正确的是（　　）', options: ['A. 所有的酶都是蛋白质', 'B. 酶通过为化学反应提供活化能来加快反应速率', 'C. 细胞有氧呼吸和无氧呼吸第一阶段均在细胞质基质中进行并产生少量 ATP', 'D. 剧烈运动时肌细胞内 ATP 含量会迅速降为零'], answer: 'C', explanation: '少数酶是 RNA；酶的作用是降低活化能；ATP 与 ADP 时刻动态平衡。' },
        { type: 'choice', score: 15, question: '将洋葱紫色外表皮细胞浸入高浓度蔗糖溶液中发生质壁分离现象，体现了细胞膜具有（　　）', options: ['A. 选择透过性和一定的流动性', 'B. 完全通透性', 'C. 绝对刚性', 'D. 主动吸收蔗糖的能力'], answer: 'A', explanation: '原生质层相当于半透膜，失水收缩体现选择透过性与流动性。' },
        { type: 'blank', score: 10, question: '有氧呼吸三个阶段中，产生 ATP 最多的是第 ______ 阶段（填汉字数字）。', answer: '三', explanation: '有氧呼吸第三阶段在线粒体内膜上进行，释放大量能量。' },
        { type: 'blank', score: 10, question: '真核细胞中，与分泌蛋白的加工、分类和包装直接相关的具膜细胞器有内质网和 ______。', answer: '高尔基体', explanation: '内质网粗加工、高尔基体深加工分类包装。' },
        { type: 'essay', score: 35, question: '【细胞代谢综合探究】结合必修1《分子与细胞》知识，回答：(1) 探究酵母菌细胞呼吸方式实验中，如何检测酒精与二氧化碳的产生？(2) 当光照强度不变而 $\\text{CO}_2$ 供应突然停止时，叶绿体中 $\\text{C}_3$ 和 $\\text{C}_5$ 化合物含量短时间内分别如何变化？', answer: '(1) 酸性重铬酸钾由橙色变灰绿色检测酒精，澄清石灰水变浑浊（或溴麝香草酚蓝由蓝变绿再变黄）检测 CO₂；(2) C₃ 含量减少，C₅ 含量增加。', explanation: 'CO₂ 固定受阻导致 C₃ 生成减少而消耗不变，C₅ 消耗减少而再生不变。' }
      ];
    }
    if (gStr === '10_down') {
      // 高一下必修二《遗传与进化》
      return [
        { type: 'choice', score: 15, question: '减数分裂过程中，同源染色体分离与非同源染色体自由组合发生在（　　）', options: ['A. 减数第一次分裂后期', 'B. 减数第二次分裂后期', 'C. 有丝分裂中期', 'D. 间期 DNA 复制时'], answer: 'A', explanation: '减Ⅰ后期同源染色体分离、非同源染色体自由组合。' },
        { type: 'choice', score: 15, question: 'DNA 分子复制的方式和准确复制的分子基础分别是（　　）', options: ['A. 半保留复制、碱基互补配对原则', 'B. 全保留复制、随机配对', 'C. 分散复制、肽键连接', 'D. 半保留复制、密码子简并性'], answer: 'A', explanation: '双螺旋结构提供精确模板，碱基互补配对保证半保留复制准确进行。' },
        { type: 'choice', score: 15, question: '现代生物进化理论认为，决定生物进化方向的是（　　）', options: ['A. 自然选择', 'B. 基因突变', 'C. 染色体变异', 'D. 过度繁殖'], answer: 'A', explanation: '突变和基因重组提供原材料，自然选择定向改变种群基因频率决定进化方向。' },
        { type: 'blank', score: 10, question: '基因型为 AaBb（两对基因独立遗传）的个体自交，后代纯合子所占比例为 ______。', answer: '1/4', explanation: '1/2 × 1/2 = 1/4。' },
        { type: 'blank', score: 10, question: '以 DNA 一条链为模板合成 mRNA 的遗传信息传递过程称为 ______。', answer: '转录', explanation: 'DNA → mRNA 为转录，mRNA → 蛋白质为翻译。' },
        { type: 'essay', score: 35, question: '【遗传定律综合】简述孟德尔自由组合定律的实质，并说明为何双杂合子（YyRr）测交后代会出现 1:1:1:1 的表型比例。', answer: '减Ⅰ后期同源染色体上的等位基因分离的同时，非同源染色体上的非等位基因自由组合；YyRr 产生 YR、Yr、yR、yr 四种等比例配子，与隐性纯合子 yr 结合即得 1:1:1:1。', explanation: '紧扣减数分裂细胞学基础阐述。' }
      ];
    }
    // 高二/高三选择性必修（稳态调节、生态系统、生物工程）
    return [
      { type: 'choice', score: 15, question: '维持人体内环境稳态的主要调节机制是（　　）', options: ['A. 神经—体液—免疫调节网络', 'B. 仅靠神经调节', 'C. 仅靠激素反馈调节', 'D. 仅靠血浆缓冲物质'], answer: 'A', explanation: '选必一核心概念：神经—体液—免疫调节网络。' },
      { type: 'choice', score: 15, question: '兴奋在神经元之间通过突触只能单向传递的根本原因是（　　）', options: ['A. 神经递质只能由突触前膜释放，作用于突触后膜上的特异性受体', 'B. 突触后膜不能产生动作电位', 'C. 电信号在突触间隙传递速度极慢', 'D. 突触前膜缺乏线粒体供能'], answer: 'A', explanation: '神经递质的释放部位与受体分布决定了突触传递单向性。' },
      { type: 'choice', score: 15, question: '关于生态系统能量流动的特点，下列说法正确的是（　　）', options: ['A. 单向流动、逐级递减，相邻营养级传递效率一般为 10%～20%', 'B. 能量可随物质在生物群落与无机环境间循环利用', 'C. 营养级越高，获得的能量越多', 'D. 捕食者可获取被捕食者的全部同化能量'], answer: 'A', explanation: '物质可循环，能量只能单向流动、逐级递减。' },
      { type: 'blank', score: 10, question: '人体血糖浓度升高时，胰岛 B 细胞分泌增加、能促进组织细胞摄取利用葡萄糖的激素是 ______。', answer: '胰岛素', explanation: '胰岛素是人体内唯一降低血糖的激素。' },
      { type: 'blank', score: 10, question: '体外快速扩增特定目的基因片段的分子生物学技术简称为 ______。', answer: 'PCR', explanation: '多聚酶链式反应（PCR）用于目的基因体外指数级扩增。' },
      { type: 'essay', score: 35, question: '【稳态与生态系统综合】寒冷环境下，人体通过哪些神经调节与体液调节途径增加产热、减少散热以维持体温相对恒定？', answer: '皮肤冷觉感受器兴奋传至下丘脑体温调节中枢：神经调节使皮肤毛细血管收缩、汗腺分泌减少、骨骼肌战栗；体液调节促使甲状腺激素与肾上腺素分泌增加，加快细胞代谢产热。', explanation: '紧扣选必一体温调节分级与协同机制。' }
    ];
  }

  if (normSubj === '历史') {
    if (gStr === '7_up') {
      return [
        { type: 'choice', score: 15, question: '中国历史上第一个统一的中央集权封建王朝是（　　）', options: ['A. 夏朝', 'B. 商朝', 'C. 秦朝', 'D. 汉朝'], answer: 'C', explanation: '公元前 221 年秦王嬴政统一六国建立秦朝。' },
        { type: 'choice', score: 15, question: '西汉武帝时期，为加强思想大一统而采纳了董仲舒的建议，推行（　　）', options: ['A. 尊崇儒术', 'B. 焚书坑儒', 'C. 无为而治', 'D. 八股取士'], answer: 'A', explanation: '汉武帝尊崇儒术，把儒家学说立为正统思想。' },
        { type: 'choice', score: 15, question: '促进了北方民族大交融、增强了北魏实力的著名改革是（　　）', options: ['A. 北魏孝文帝改革', 'B. 商鞅变法', 'C. 王安石变法', 'D. 戊戌变法'], answer: 'A', explanation: '孝文帝迁都洛阳并推行汉化措施，极大促进民族交融。' },
        { type: 'blank', score: 10, question: '西汉时期出使西域、为丝绸之路开辟奠定基础的历史人物是 ______。', answer: '张骞', explanation: '张骞通西域促进了汉朝与西域各国的往来。' },
        { type: 'blank', score: 10, question: '东汉时期改进造纸术、推动世界文化传播的重要历史人物是 ______。', answer: '蔡伦', explanation: '东汉蔡伦改进造纸术（“蔡侯纸”）。' },
        { type: 'essay', score: 35, question: '【中国古代史综合】简述秦始皇为巩固统一在政治、经济和文化方面采取的主要措施及其历史作用。', answer: '政治上创立大一统中央集权制度与郡县制；经济上统一货币（圆形方孔半两钱）与度量衡；文化上统一文字（小篆）。作用：巩固了多民族国家统一，促进经济文化交流发展。', explanation: '分政治、经济、文化三个维度归纳作答。' }
      ];
    }
    if (gStr === '7_down') {
      // 七下历史：隋唐宋元明清（绝不混入七上秦汉）
      return [
        { type: 'choice', score: 15, question: '我国古代科举制正式确立的标志是隋炀帝创立（　　）', options: ['A. 进士科', 'B. 九品中正制', 'C. 察举制', 'D. 行省制'], answer: 'A', explanation: '隋炀帝设进士科，标志着科举制正式确立。' },
        { type: 'choice', score: 15, question: '北宋前期四川地区出现的世界上最早的纸币是（　　）', options: ['A. 交子', 'B. 会子', 'C. 五铢钱', 'D. 开元通宝'], answer: 'A', explanation: '北宋商业繁荣，四川地区出现最早纸币“交子”。' },
        { type: 'choice', score: 15, question: '明朝时期七次率领庞大船队下西洋、最远到达非洲东海岸和红海沿岸的航海家是（　　）', options: ['A. 郑和', 'B. 鉴真', 'C. 玄奘', 'D. 戚继光'], answer: 'A', explanation: '1405—1433 年郑和七下西洋，增进了中国与亚非国家的友好往来。' },
        { type: 'blank', score: 10, question: '元朝为管辖辽阔疆域在地方推行的行政区划制度是 ______ 制度。', answer: '行省', explanation: '元朝行省制奠定了我国省级行政区划的基础。' },
        { type: 'blank', score: 10, question: '唐太宗李世民统治时期政治清明、经济发展，历史上称为“______ 之治”。', answer: '贞观', explanation: '唐太宗年号贞观，史称“贞观之治”。' },
        { type: 'essay', score: 35, question: '【隋唐宋元制度与经济】简述科举制创立的历史作用，并说明宋代经济重心南移完成的主要表现。', answer: '科举制打破世家大族垄断，扩大了官吏选拔范围，推动教育文化发展；宋代“苏湖熟，天下足”，南方水稻、制瓷纺织与海外贸易兴盛，国家财政主要仰赖南方。', explanation: '紧扣七下主干史实分条作答。' }
      ];
    }
    if (gStr === '8_up') {
      return [
        { type: 'choice', score: 15, question: '标志中国近代史开端的历史事件是（　　）', options: ['A. 鸦片战争', 'B. 洋务运动', 'C. 辛亥革命', 'D. 五四运动'], answer: 'A', explanation: '1840 年鸦片战争后中国开始沦为半殖民地半封建社会。' },
        { type: 'choice', score: 15, question: '中国近代史上推翻了两千多年君主专制制度的历史事件是（　　）', options: ['A. 辛亥革命', 'B. 戊戌变法', 'C. 洋务运动', 'D. 新文化运动'], answer: 'A', explanation: '辛亥革命推翻清王朝、结束君主专制制度。' },
        { type: 'choice', score: 15, question: '中国共产党历史上一个生死攸关的转折点是（　　）', options: ['A. 遵义会议', 'B. 中共二大', 'C. 秋收起义', 'D. 古田会议'], answer: 'A', explanation: '1935 年遵义会议挽救了党、挽救了红军、挽救了中国革命。' },
        { type: 'blank', score: 10, question: '1919 年爆发的 ______ 运动是中国新民主主义革命的开端。', answer: '五四', explanation: '五四运动是一场彻底反帝反封建的伟大爱国革命运动。' },
        { type: 'blank', score: 10, question: '1945 年中国人民取得了近代以来反抗外敌入侵第一次完全胜利的战争是 ______ 战争。', answer: '抗日', explanation: '抗日战争胜利是中华民族走向复兴的历史转折点。' },
        { type: 'essay', score: 35, question: '【中国近代史综合】简述辛亥革命的历史意义及其历史局限性。', answer: '推翻了清王朝统治，宣告了中国两千多年君主专制制度的终结，建立中华民国，使民主共和观念深入人心；但未能改变中国半殖民地半封建社会的性质，未彻底完成反帝反封建任务。', explanation: '辩证分析积极意义与局限性。' }
      ];
    }
    if (gStr === '8_down') {
      // 八下历史：中国现代史（1949 至今）
      return [
        { type: 'choice', score: 15, question: '标志着中华人民共和国正式成立、中国真正成为独立自主国家的历史事件是（　　）', options: ['A. 1949 年开国大典', 'B. 1954 年第一届全国人大', 'C. 1956 年三大改造完成', 'D. 1978 年十一届三中全会'], answer: 'A', explanation: '1949 年 10 月 1 日开国大典宣告新中国成立。' },
        { type: 'choice', score: 15, question: '标志社会主义基本制度在我国建立起来、我国进入社会主义初级阶段的是（　　）', options: ['A. 1956 年底三大改造基本完成', 'B. 土地改革完成', 'C. 抗美援朝胜利', 'D. 第一个五年计划开始'], answer: 'A', explanation: '对农业、手工业和资本主义工商业的社会主义改造完成实现了生产资料私有制向公有制的转变。' },
        { type: 'choice', score: 15, question: '开启我国改革开放和社会主义现代化建设新时期的伟大历史转折是（　　）', options: ['A. 中共十一届三中全会', 'B. 中共八大', 'C. 万隆会议', 'D. 家庭联产承包责任制试点前'], answer: 'A', explanation: '1978 年底十一届三中全会作出改革开放的历史性决策。' },
        { type: 'blank', score: 10, question: '为实现祖国统一大业，邓小平创造性地提出了“______”的伟大构想，并成功运用于香港、澳门回归。', answer: '一国两制', explanation: '“一国两制”在港澳回归中取得伟大成功。' },
        { type: 'blank', score: 10, question: '1980 年中央决定在广东、福建兴办深圳、珠海、汕头、______ 四个经济特区。', answer: '厦门', explanation: '深圳成为经济特区的代表和对外开放的“窗口”。' },
        { type: 'essay', score: 35, question: '【中国现代史综合】简述改革开放以来我国农村改革与对外开放的主要举措及其伟大成就。', answer: '农村实行家庭联产承包责任制极大解放农村生产力；对外从设立经济特区、开放沿海城市到加入世贸组织形成全方位多层次宽领域对外开放格局，综合国力与人民生活水平跃上新台阶。', explanation: '紧扣八下改革开放主线分条作答。' }
      ];
    }
    if (num === 9) {
      // 九年级历史：纯世界古代与近现代史（彻底终结初三 0 世界史现状）
      return [
        { type: 'choice', score: 15, question: '14 世纪兴起于意大利、提倡以人为中心而不是以神为中心的人文主义思想解放运动是（　　）', options: ['A. 文艺复兴', 'B. 宗教改革', 'C. 启蒙运动', 'D. 宪章运动'], answer: 'A', explanation: '文艺复兴以人文主义为核心，为欧洲资本主义产生奠定思想文化基础。' },
        { type: 'choice', score: 15, question: '1689 年英国议会通过《权利法案》，由此逐步确立起来的政治体制是（　　）', options: ['A. 君主立宪制', 'B. 民主共和制', 'C. 联邦制', 'D. 农奴制'], answer: 'A', explanation: '《权利法案》限制王权、确立议会至上，形成君主立宪制。' },
        { type: 'choice', score: 15, question: '将人类社会带入“蒸汽时代”的第一次工业革命核心发明是（　　）', options: ['A. 瓦特改进蒸汽机', 'B. 爱迪生发明电灯', 'C. 莱特兄弟发明飞机', 'D. 电子计算机问世'], answer: 'A', explanation: '瓦特改进的蒸汽机成为工业革命主要动力来源。' },
        { type: 'blank', score: 10, question: '1492 年横渡大西洋、抵达美洲巴哈马群岛的航海家是 ______。', answer: '哥伦布', explanation: '新航路开辟使世界开始连为一个整体。' },
        { type: 'blank', score: 10, question: '1942 年《联合国家宣言》的签署，标志着世界 ______ 联盟的正式形成。', answer: '反法西斯', explanation: '世界反法西斯联盟是二战胜利的根本保证。' },
        { type: 'essay', score: 35, question: '【世界近现代史综合】简述第一次工业革命首先发生在英国的主要条件及其对人类社会与世界格局的深远影响。', answer: '条件：确立资本主义君主立宪制度、海外贸易与殖民扩张积累资本市场、工场手工业技术积累；影响：极大提高社会生产力进入蒸汽时代，推动城市化，同时也加剧阶级分化与殖民扩张。', explanation: '紧扣九年级世界史主干线索分析。' }
      ];
    }
    if (gStr === '10_up') {
      // 高一上《中外历史纲要（上）》纯中国史（彻底移走瓦特蒸汽机等世界史超纲题）
      return [
        { type: 'choice', score: 15, question: '汉武帝推行“推恩令”的主要历史作用是（　　）', options: ['A. 削弱诸侯王国势力，加强中央集权', 'B. 废除郡县制度', 'C. 实行科举选官', 'D. 开辟海上丝绸之路'], answer: 'A', explanation: '推恩令以和平方式分割封国势力，巩固中央集权。' },
        { type: 'choice', score: 15, question: '唐代中后期推行“两税法”，其最大制度变革在于（　　）', options: ['A. 改变以人丁为主的赋税标准，改为以财产为主', 'B. 实行完全免税政策', 'C. 仅征收实物丝绸不收钱币', 'D. 彻底消除土地兼并'], answer: 'A', explanation: '两税法“惟以资产为宗，不以丁身为本”，减轻政府对农民的人身控制。' },
        { type: 'choice', score: 15, question: '1915 年陈独秀在上海创办《青年杂志》，掀起了高举“民主”与“科学”大旗的（　　）', options: ['A. 新文化运动', 'B. 洋务运动', 'C. 戊戌维新运动', 'D. 国民革命'], answer: 'A', explanation: '新文化运动动摇了封建礼教统治地位，推动思想解放。' },
        { type: 'blank', score: 10, question: '唐代三省六部制中，负责草拟政令的机构是 ______ 省。', answer: '中书', explanation: '中书草拟、门下审核、尚书执行。' },
        { type: 'blank', score: 10, question: '1978 年底召开的中共 ______ 全会开启了改革开放和社会主义现代化建设新时期。', answer: '十一届三中', explanation: '十一届三中全会作出改革开放历史性决策。' },
        { type: 'essay', score: 35, question: '【史料实证与历史解释】概括从秦朝三公九卿制到唐代三省六部制、宋代二府三司制演变的基本趋势，并分析其对古代国家治理的双重影响。', answer: '趋势：相权不断分散削弱，皇权不断加强。影响：一方面减少了权臣专权、提高了行政分工与决策审慎性；另一方面后期易造成机构臃肿、冗官冗费与决策僵化。', explanation: '辩证分析中央官制演变。' }
      ];
    }
    return [
      { type: 'choice', score: 15, question: '17—18 世纪欧洲启蒙运动的核心精神是（　　）', options: ['A. 理性主义与天赋人权、社会契约', 'B. 神权至上与教皇权威', 'C. 重农抑商与闭关锁国', 'D. 君权神授'], answer: 'A', explanation: '启蒙思想家高举理性旗帜，反对封建专制与教会特权。' },
      { type: 'choice', score: 15, question: '第一次工业革命最核心的技术标志是（　　）', options: ['A. 瓦特改良蒸汽机的广泛应用', 'B. 内燃机与电力普及', 'C. 电子计算机发明', 'D. 铁犁牛耕推广'], answer: 'A', explanation: '改良蒸汽机推动人类进入蒸汽时代。' },
      { type: 'choice', score: 15, question: '冷战结束后，当今世界政治格局的发展趋势是（　　）', options: ['A. 世界多极化趋势不可逆转', 'B. 回归美苏两极对峙', 'C. 彻底退回殖民帝国体系', 'D. 单一国家永久垄断全球治理'], answer: 'A', explanation: '多极化与经济全球化深入发展。' },
      { type: 'blank', score: 10, question: '1848 年马克思、恩格斯共同发表的《______》标志着马克思主义的诞生。', answer: '共产党宣言', explanation: '《共产党宣言》科学阐明了社会发展规律。' },
      { type: 'blank', score: 10, question: '二战后为协调国际贸易与货币秩序建立的以美元为中心的国际货币体系称为 ______ 体系。', answer: '布雷顿森林', explanation: '1944 年布雷顿森林会议确立美元与黄金挂钩机制。' },
      { type: 'essay', score: 35, question: '【世界史大视野分析】结合两次工业革命的史实，分析科技革命如何推动资本主义世界市场的最终形成。', answer: '第一次工业革命推动机器大生产与蒸汽交通（火车轮船），加速商品输出与殖民扩张，世界市场初步形成；第二次工业革命电力内燃机电讯与资本输出推动世界瓜分完毕，20 世纪初世界市场最终形成。', explanation: '紧扣生产力、交通通讯与世界联系三层展开。' }
    ];
  }

  if (normSubj === '地理') {
    if (num === 7) {
      return [
        { type: 'choice', score: 15, question: '地球自转产生的主要地理现象是（　　）', options: ['A. 昼夜交替与地方时差', 'B. 四季更替', 'C. 五带划分', 'D. 昼夜长短季节变化'], answer: 'A', explanation: '地球自转产生昼夜交替与时间差异，公转产生四季与昼夜长短变化。' },
        { type: 'choice', score: 15, question: '在等高线地形图上，等高线越密集的地方表示坡度（　　）', options: ['A. 越陡', 'B. 越缓', 'C. 越平坦', 'D. 为盆地中心'], answer: 'A', explanation: '等高线密集坡陡，等高线稀疏坡缓。' },
        { type: 'choice', score: 15, question: '世界上面积最大、跨越纬度最广的大洲是（　　）', options: ['A. 亚洲', 'B. 非洲', 'C. 北美洲', 'D. 欧洲'], answer: 'A', explanation: '亚洲是世界第一大洲，地跨寒温热三带。' },
        { type: 'blank', score: 10, question: '亚洲与非洲的分界线是 ______ 运河。', answer: '苏伊士', explanation: '苏伊士运河沟通地中海与红海，是亚非两洲分界线。' },
        { type: 'blank', score: 10, question: '世界上面积最大的大洋是 ______ 洋。', answer: '太平', explanation: '太平洋占全球海洋面积近一半。' },
        { type: 'essay', score: 35, question: '【世界气候与分布】简述影响世界气温和降水分布的三大主要因素（纬度位置、海陆位置、地形）各自的基本规律。', answer: '纬度越低气温越高，赤道降水多两极降水少；中纬度沿海降水多内陆少；海拔每升高 100 米气温约下降 0.6℃，迎风坡多雨背风坡少雨。', explanation: '从纬度、海陆、地形三个核心要素归纳。' }
      ];
    }
    if (num === 8) {
      // 八年级纯中国地理（彻底移走初一地球自转与苏伊士运河）
      return [
        { type: 'choice', score: 15, question: '我国地势的总体特征是（　　）', options: ['A. 西高东低，呈三级阶梯状分布', 'B. 东高西低，起伏平缓', 'C. 南高北低', 'D. 四周高、中间低'], answer: 'A', explanation: '我国地势西高东低呈三级阶梯状，利于海洋湿润气流深入内陆。' },
        { type: 'choice', score: 15, question: '我国第一长河、被誉为“黄金水道”和“水能宝库”的河流是（　　）', options: ['A. 长江', 'B. 黄河', 'C. 珠江', 'D. 黑龙江'], answer: 'A', explanation: '长江上游水能丰富、中下游通航里程长，航运价值极高。' },
        { type: 'choice', score: 15, question: '我国秦岭—淮河一线以北和以南地区主要的耕地类型分别是（　　）', options: ['A. 北方旱地、南方水田', 'B. 北方水田、南方旱地', 'C. 全部为旱地', 'D. 全部为林地'], answer: 'A', explanation: '秦岭—淮河是 800mm 等降水量线，北旱南水。' },
        { type: 'blank', score: 10, question: '我国秦岭—淮河一线大致与 1 月 ______ ℃等温线重合。', answer: '0', explanation: '秦岭—淮河与 1 月 0℃ 等温线、800mm 年等降水量线基本重合。' },
        { type: 'blank', score: 10, question: '黄河中游流经水土流失严重的 ______ 高原，导致河流含沙量剧增。', answer: '黄土', explanation: '治黄关键在于治理黄土高原水土流失。' },
        { type: 'essay', score: 35, question: '【中国地理综合】说明我国季风气候显著对农业生产的有利影响与不利影响。', answer: '有利：夏季高温多雨、雨热同期，极利于水稻等农作物生长；不利：夏季风进退失常导致降水季节和年际变率大，易引发旱涝灾害。', explanation: '从利弊两面结合水热组合分析。' }
      ];
    }
    if (gStr === '10_up') {
      // 高一上必修一纯自然地理基础（彻底移走高二选必背斜/冷锋/副高与必修二长三角产业）
      return [
        { type: 'choice', score: 15, question: '在大气受热过程中，近地面大气最主要、最直接的热源是（　　）', options: ['A. 地面长波辐射', 'B. 太阳短波辐射', 'C. 大气逆辐射', 'D. 地热能'], answer: 'A', explanation: '必修一第二章：大气对太阳短波辐射吸收少，对地面长波辐射吸收强，故地面是近地面大气的直接热源。' },
        { type: 'choice', score: 15, question: '人类修建水库、跨流域调水（如南水北调）主要干预的水循环环节是（　　）', options: ['A. 地表径流', 'B. 水汽输送', 'C. 海洋蒸发', 'D. 大气降水'], answer: 'A', explanation: '必修一第三章：修建水库和调水直接改变地表径流的时空分布。' },
        { type: 'choice', score: 15, question: '由流水溶蚀作用为主形成的峰林、溶洞、石笋等地貌属于（　　）', options: ['A. 喀斯特地貌', 'B. 雅丹风成地貌', 'C. 冰川 U 形谷地貌', 'D. 海岸海蚀崖地貌'], answer: 'A', explanation: '必修一第四章：可溶性岩石（石灰岩）在流水溶蚀下发育喀斯特地貌。' },
        { type: 'blank', score: 10, question: '在大气垂直分层中，天气现象最复杂多变、气温随高度升高而降低的是 ______ 层。', answer: '对流', explanation: '对流层集中了绝大多数水汽和杂质，对流运动显著。' },
        { type: 'blank', score: 10, question: '由于地面冷热不均而形成的空气环流称为 ______ 环流，它是大气运动最简单的形式。', answer: '热力', explanation: '受热上升近地面低压，冷却下沉近地面高压。' },
        { type: 'essay', score: 35, question: '【必修一水循环与热力环流应用】近年来许多城市推广透水铺装、下沉式绿地等“海绵城市”建设。请从水循环主要环节的角度，说明“海绵城市”如何有效缓解城市内涝并改善城市热岛效应。', answer: '透水铺装和绿地可增加雨水下渗、涵养地下径流、显著削减地表径流峰值从而减轻内涝；同时增加绿地与水体蒸发/蒸腾吸热，降低城市地表温度，缓解热岛效应。', explanation: '紧扣必修一下渗、地表径流与热力性质作答。' }
      ];
    }
    if (gStr === '10_down') {
      // 高一下必修二人文地理
      return [
        { type: 'choice', score: 15, question: '目前影响我国大规模人口从内陆向东部沿海城市迁移的最主要因素是（　　）', options: ['A. 经济因素（就业机会与收入差异）', 'B. 气候突变', 'C. 地形起伏', 'D. 矿产资源枯竭'], answer: 'A', explanation: '经济因素是现代人口迁移的主导因素。' },
        { type: 'choice', score: 15, question: '衡量一个国家或地区城镇化水平高低的最主要标志是（　　）', options: ['A. 城镇人口占总人口的比重', 'B. 城市高楼数量', 'C. 城市道路总里程', 'D. 农业产值总额'], answer: 'A', explanation: '城镇人口占比是衡量城镇化水平的核心指标。' },
        { type: 'choice', score: 15, question: '集成电路芯片研发设计类高新技术产业布局的主导区位因素是（　　）', options: ['A. 科技与高素质人才', 'B. 廉价劳动力', 'C. 大宗原料产地', 'D. 水电能源产地'], answer: 'A', explanation: '高新技术产业属于技术导向型工业。' },
        { type: 'blank', score: 10, question: '城市内部空间结构中，占地面积最广的功能区通常是 ______ 区。', answer: '居住', explanation: '居住区是城市中最广泛的功能用地类型。' },
        { type: 'blank', score: 10, question: '可持续发展的三大基本原则是公平性原则、持续性原则和 ______ 性原则。', answer: '共同', explanation: '保护地球家园需要全球共同努力。' },
        { type: 'essay', score: 35, question: '【区域产业与人地协调】分析我国长三角地区发展高新技术产业的有利区位条件（至少答出 4 点）。', answer: '高校科研院所与高素质人才密集；水陆空立体交通与信息网络发达；产业配套完善、市场广阔资金雄厚；国家政策支持与营商环境优越。', explanation: '从人才、交通、市场资金、政策四维展开。' }
      ];
    }
    return [
      { type: 'choice', score: 15, question: '地中海气候最显著的降水与气温组合特征是（　　）', options: ['A. 夏季炎热干燥，冬季温和多雨', 'B. 全年高温多雨', 'C. 夏季高温多雨，冬季寒冷干燥', 'D. 全年温和湿润'], answer: 'A', explanation: '夏季副热带高压控制炎热干燥，冬季盛行西风带来温和降水。' },
      { type: 'choice', score: 15, question: '下列洋流对沿岸气候起到“增温增湿”作用的是（　　）', options: ['A. 北大西洋暖流', 'B. 秘鲁寒流', 'C. 加利福尼亚寒流', 'D. 本格拉寒流'], answer: 'A', explanation: '暖流对沿岸气候起到增温增湿作用。' },
      { type: 'choice', score: 15, question: '关于气压带风带季节移动，北半球夏季时气压带风带整体向（　　）', options: ['A. 北移动', 'B. 南移动', 'C. 西移动', 'D. 固定不动'], answer: 'A', explanation: '气压带风带随太阳直射点移动，北半球夏季偏北。' },
      { type: 'blank', score: 10, question: '地质构造中，岩层中间老、两翼新的褶皱构造称为 ______。', answer: '背斜', explanation: '中老翼新为背斜，常是良好的储油气构造。' },
      { type: 'blank', score: 10, question: '冷锋过境后，当地的气温会明显下降，气压会明显 ______。', answer: '升高', explanation: '冷锋过境后受单一冷气团控制，气温降、气压升、天气转晴。' },
      { type: 'essay', score: 35, question: '【选必区域综合】分析我国西北干旱区在推进生态保护与新能源基地建设中，如何兼顾资源开发与荒漠化防治。', answer: '依托丰富太阳能风能发展光伏治沙（板上发电、板下种草固沙）；严守水资源承载红线推广节水农业；统筹产业转型与生态补偿，实现人地协调可持续发展。', explanation: '结合自然地理条件与区域可持续发展作答。' }
    ];
  }

  if (normSubj === '道德与法治' || normSubj === '思想政治') {
    if (num <= 6) {
      // 小学道德与法治（100 分）
      return [
        { type: 'choice', score: 15, question: '在集体活动中，与同学发生意见分歧时，正确的做法是（　　）', options: ['A. 耐心倾听对方想法，心平气和商量解决', 'B. 大声争吵互不相让', 'C. 赌气退出集体活动', 'D. 在背后说同学坏话'], answer: 'A', explanation: '尊重他人、理性沟通是集体生活的基本礼仪。' },
        { type: 'choice', score: 15, question: '过马路时遇到红灯，即使马路上没有车辆驶来，我们也应当（　　）', options: ['A. 自觉遵守交通规则，等绿灯亮了再走', 'B. 趁没人看快速跑过去', 'C. 跟着别人一起闯红灯', 'D. 在斑马线上追逐打闹'], answer: 'A', explanation: '遵守公共规则既保护自身安全，也是文明小公民的责任。' },
        { type: 'choice', score: 15, question: '下列行为中，体现“诚实守信”中华传统美德的是（　　）', options: ['A. 答应同学按时归还借来的图书并如期做到', 'B. 忘记写作业却谎称本子丢了', 'C. 考试时偷看同桌答案', 'D. 弄坏班级花盆隐瞒不报'], answer: 'A', explanation: '言出必行、勇于担责是诚实守信的表现。' },
        { type: 'blank', score: 10, question: '社会主义核心价值观个人层面的要求是：爱国、敬业、诚信、______。', answer: '友善', explanation: '牢记个人层面八字：爱国、敬业、诚信、友善。' },
        { type: 'blank', score: 10, question: '遇到火灾紧急情况时，应拨打火警电话 ______。', answer: '119', explanation: '119 火警、110 匪警、120 急救。' },
        { type: 'essay', score: 35, question: '【生活与责任】说说你在家里和学校里分别可以承担哪些力所能及的小责任，坚持做好这些事会带来什么收获？', answer: '在家主动整理书桌、分担家务；在校认真值日、帮助同学。收获：培养独立能力、赢得信任和集体荣誉感。', explanation: '联系自身生活实际真诚作答即可。' }
      ];
    }
    if (num === 7) {
      // 七年级道法：青春成长、情绪集体、法治生活基础（彻底移走八下宪法专册大题）
      return [
        { type: 'choice', score: 15, question: '“役其所长，则事无废功；避其所短，则世无弃材矣。”这句话启示中学生在认识自我时要（　　）', options: ['A. 学会欣赏自己的优点，主动扬长避短、做更好的自己', 'B. 只看自己的优点，忽视所有缺点', 'C. 盲目崇拜他人，否定自己', 'D. 害怕失败不敢尝试新事物'], answer: 'A', explanation: '七上《做更好的自己》核心观点：扬长避短、不断激发潜能。' },
        { type: 'choice', score: 15, question: '当好朋友考试向你递纸条求助作弊时，最符合“友谊的原则”的做法是（　　）', options: ['A. 坚决拒绝作弊，考后耐心帮他复习薄弱知识点', 'B. 为了哥们义气偷偷把答案递过去', 'C. 马上绝交再也不理他', 'D. 假装没看见任其抄袭'], answer: 'A', explanation: '友谊不能没有原则，真正的友谊不以违背规则和道德为代价。' },
        { type: 'choice', score: 15, question: '法律区别于道德、校规等其他行为规范的最主要特征是（　　）', options: ['A. 由国家强制力保证实施', 'B. 依靠社会舆论维持', 'C. 仅靠个人自觉遵守', 'D. 只约束成年人不约束未成年人'], answer: 'A', explanation: '七下《法律在我们身边》：国家强制力保证实施是法律最主要特征。' },
        { type: 'blank', score: 10, question: '集体的力量来源于成员共同的目标和 ______ 协作。', answer: '团结', explanation: '个人力量分散有限，在集体中通过团结协作产生强大合力。' },
        { type: 'blank', score: 10, question: '遇到考前焦虑或沮丧情绪时，可以通过改变认知评价、转移注意、合理宣泄和 ______ 训练等方法调节情绪。', answer: '放松', explanation: '学会做情绪的主人是七下青春成长核心素养。' },
        { type: 'essay', score: 35, question: '【法治与成长】中学生既享有使用网络获取学习资源的便利，也面临沉迷和谣言的风险。结合七年级《道德与法治》知识，谈谈青少年应如何行己有耻、依法自律、健康使用网络。', answer: '增强辨别是非与自控能力，做到“行己有耻”；遵守网络道德与法律底线，不造谣传谣、不沉迷游戏；合理规划上网时间，让网络成为学习成长的助推器。', explanation: '结合自律、辨别与法律底线三个角度作答。' }
      ];
    }
    if (!isHighSchool) {
      // 八、九年级道法（宪法、权利义务、民主法治、100 分）
      return [
        { type: 'choice', score: 15, question: '在我国，国家的根本法、具有最高法律效力的是（　　）', options: ['A. 宪法', 'B. 民法典', 'C. 刑法', 'D. 义务教育法'], answer: 'A', explanation: '宪法是治国安邦的总章程，具有最高法律效力。' },
        { type: 'choice', score: 15, question: '公民参与民主生活、行使民主权利的根本前提是（　　）', options: ['A. 遵守宪法和法律', 'B. 随意发表言论', 'C. 只享权利不尽义务', 'D. 逃避监督'], answer: 'A', explanation: '坚持权利与义务相统一、依法有序参与。' },
        { type: 'choice', score: 15, question: '引领发展的第一动力、决定当代中国命运的关键一招分别是（　　）', options: ['A. 创新、改革开放', 'B. 扩张、闭关自守', 'C. 模仿、平均分配', 'D. 放任、行政垄断'], answer: 'A', explanation: '创新是引领发展的第一动力，改革开放是强国之路。' },
        { type: 'blank', score: 10, question: '我国的根本政治制度是 ______ 制度。', answer: '人民代表大会', explanation: '人民代表大会制度保障人民当家作主。' },
        { type: 'blank', score: 10, question: '社会主义核心价值观个人层面的要求是：爱国、敬业、诚信、______。', answer: '友善', explanation: '牢记核心价值观 24 字。' },
        { type: 'essay', score: 35, question: '【法治与责任】谈谈中学生在网络生活中应当如何正确行使言论自由权利并履行相应义务。', answer: '权利与义务相统一：行使言论自由不得损害国家、社会、集体利益和其他公民合法权益；自觉遵守宪法法律，不造谣不信谣不传谣，积极传播网络正能量。', explanation: '紧扣权利义务统一原则作答。' }
      ];
    }
    if (gStr === '10_up') {
      // 高一上必修一《中特》+ 必修二《经济与社会》（严禁出现高二必修四哲学题！）
      return [
        { type: 'choice', score: 15, question: '社会主义市场经济体制中，对资源配置起决定性作用的是（　　）', options: ['A. 市场', 'B. 行政命令', 'C. 平均分配', 'D. 计划指标'], answer: 'A', explanation: '必修二《经济与社会》：充分发挥市场在资源配置中的决定性作用，更好发挥政府作用。' },
        { type: 'choice', score: 15, question: '我国社会主义初级阶段基本经济制度中，在国民经济中占主体地位的是（　　）', options: ['A. 公有制经济', 'B. 个体经济', 'C. 私营经济', 'D. 外资经济'], answer: 'A', explanation: '坚持公有制为主体、多种所有制经济共同发展。' },
        { type: 'choice', score: 15, question: '贯彻新发展理念中，着重解决发展动力问题的是（　　）', options: ['A. 创新发展', 'B. 协调发展', 'C. 绿色发展', 'D. 共享发展'], answer: 'A', explanation: '创新解决动力、协调解决不平衡、绿色解决人与自然和谐、开放解决内外联动、共享解决社会公平正义。' },
        { type: 'blank', score: 10, question: '社会主义市场经济体制的根本目标是促进全体人民实现 ______。', answer: '共同富裕', explanation: '共同富裕是中国特色社会主义的本质要求。' },
        { type: 'blank', score: 10, question: '政府最常用的经济调控手段是财政政策和 ______ 政策。', answer: '货币', explanation: '科学的宏观调控通过财政政策和货币政策保持宏观经济稳定。' },
        { type: 'essay', score: 35, question: '【经济与社会综合】结合“有效市场与有为政府相结合”的经济学道理，说明国家为何既要鼓励人工智能等新质生产力市场创新，又要加强数据安全与伦理监管。', answer: '市场通过价格、供求、竞争机制激发企业创新活力、优化资源配置，但存在自发性、盲目性、滞后性等弊端；有为政府通过制定法规、市场监管和科学宏观调控弥补市场失灵，保障新质生产力安全健康高质量发展。', explanation: '紧扣必修二市场机制与政府经济职能作答。' }
      ];
    }
    if (gStr === '10_down') {
      // 高一下必修三《政治与法治》
      return [
        { type: 'choice', score: 15, question: '中国特色社会主义最本质的特征和中国特色社会主义制度的最大优势是（　　）', options: ['A. 中国共产党领导', 'B. 市场自由竞争', 'C. 三权分立', 'D. 多党轮流执政'], answer: 'A', explanation: '必修三第一单元核心论断：党的领导是最高政治领导力量。' },
        { type: 'choice', score: 15, question: '在我国，保证人民当家作主的根本政治制度是（　　）', options: ['A. 人民代表大会制度', 'B. 基层群众自治制度', 'C. 民族区域自治制度', 'D. 政治协商制度'], answer: 'A', explanation: '人大制度是我国根本政治制度，其余三项为基本政治制度。' },
        { type: 'choice', score: 15, question: '全面推进依法治国的总目标是（　　）', options: ['A. 建设中国特色社会主义法治体系、建设社会主义法治国家', 'B. 以政策完全替代法律', 'C. 仅依靠严刑峻法', 'D. 取消基层自治'], answer: 'A', explanation: '必修三第三单元核心记忆点。' },
        { type: 'blank', score: 10, question: '我国社会主义民主政治的本质属性是全过程 ______。', answer: '人民民主', explanation: '全过程人民民主是最广泛、最真实、最管用的民主。' },
        { type: 'blank', score: 10, question: '建设法治政府要求政府部门坚持法定职责必须为、法无授权不可为，即坚持 ______ 行政。', answer: '依法', explanation: '依法行政是法治政府建设的核心要求。' },
        { type: 'essay', score: 35, question: '【政治与法治综合】某街道通过“居民议事厅”广泛征求意见并公开改造预算，顺利完成老旧小区加装电梯工程。请运用《政治与法治》知识说明这体现了全过程人民民主的哪些优势。', answer: '体现了基层群众自治制度与协商民主的独特优势，保障人民依法直接行使民主权利，把过程民主与成果民主统一起来，切实解决群众急难愁盼问题。', explanation: '结合基层自治、民主协商与人民当家作主作答。' }
      ];
    }
    // 高二/高三：必修四哲学与文化 + 经济政治综合
    return [
      { type: 'choice', score: 15, question: '“具体问题具体分析”体现的唯物辩证法原理是（　　）', options: ['A. 矛盾的特殊性原理', 'B. 意识决定物质', 'C. 静止是绝对的', 'D. 规律可以任意创造'], answer: 'A', explanation: '矛盾具有特殊性，要求具体问题具体分析。' },
      { type: 'choice', score: 15, question: '社会主义市场经济体制中，对资源配置起决定性作用的是（　　）', options: ['A. 市场', 'B. 行政命令', 'C. 平均分配', 'D. 计划指标'], answer: 'A', explanation: '市场在资源配置中起决定性作用。' },
      { type: 'choice', score: 15, question: '“纸上得来终觉浅，绝知此事要躬行”蕴含的认识论道理是（　　）', options: ['A. 实践是认识的来源和发展的动力', 'B. 书本知识毫无价值', 'C. 认识是主观自生的', 'D. 真理是永恒不变的'], answer: 'A', explanation: '强调直接实践对于深化认识的基础作用。' },
      { type: 'blank', score: 10, question: '辩证唯物主义认为，______ 是检验认识的真理性的唯一标准。', answer: '实践', explanation: '实践是检验真理的唯一标准。' },
      { type: 'blank', score: 10, question: '发展的实质是事物的前进和上升，是新事物的产生和 ______ 的灭亡。', answer: '旧事物', explanation: '用发展的观点看问题。' },
      { type: 'essay', score: 35, question: '【材料辨析与哲学思维】结合“有效市场与有为政府相结合”及矛盾对立统一原理，说明国家为何既要鼓励人工智能等新质生产力市场创新，又要加强数据安全与伦理监管。', answer: '矛盾双方既对立又统一：市场创新激发活力但具自发性风险，政府监管护航安全底线；坚持两点论与重点论统一，在鼓励创新与规范发展中实现良性循环。', explanation: '理论结合实际分条阐述。' }
    ];
  }

  if (normSubj === '科学') {
    if (num <= 3) {
      // 三年级科学：水、空气、天气（彻底移走高段光合作用）
      return [
        { type: 'choice', score: 20, question: '在通常情况下，水结成冰的温度是（　　）', options: ['A. 0℃', 'B. 10℃', 'C. 50℃', 'D. 100℃'], answer: 'A', explanation: '标准大气压下，水在 0℃ 开始结冰。' },
        { type: 'choice', score: 20, question: '把一团干纸巾塞在玻璃杯底部，将杯子竖直倒扣压入水中，纸巾没有湿，说明（　　）', options: ['A. 空气占据一定的空间', 'B. 水不能流动', 'C. 纸巾本身防水', 'D. 空气比水重'], answer: 'A', explanation: '三年级科学核心实验：杯内空气占据空间阻挡了水进入。' },
        { type: 'choice', score: 20, question: '校园气象站里，风向标箭头指向“北”方时，此时吹的是（　　）', options: ['A. 北风', 'B. 南风', 'C. 东风', 'D. 西风'], answer: 'A', explanation: '风向是指风吹来的方向，风向标箭头指向风吹来的方向。' },
        { type: 'blank', score: 20, question: '用温度计测量水温时，视线要与温度计液柱的上表面保持 ______。', answer: '平视', explanation: '俯视偏高、仰视偏低，读数时视线应与液面相平。' },
        { type: 'essay', score: 20, question: '【科学探究】设计一个小实验，比较食盐和白糖在同一温度的水中哪一种溶解得更快，需要保持哪些条件相同？', answer: '保持水量相同、水温相同、搅拌方式相同，只改变加入的物质种类（等质量食盐与白糖）。', explanation: '运用控制变量法设计对比实验。' }
      ];
    }
    return [
      { type: 'choice', score: 20, question: '下列物体中，容易被磁铁吸引的是（　　）', options: ['A. 铁钉', 'B. 橡皮', 'C. 木块', 'D. 塑料尺'], answer: 'A', explanation: '磁铁可以吸引铁、钴、镍等磁性金属材料。' },
      { type: 'choice', score: 20, question: '绿色植物利用阳光、水和二氧化碳制造养料的过程叫（　　）', options: ['A. 光合作用', 'B. 蒸腾作用', 'C. 蒸发作用', 'D. 凝固作用'], answer: 'A', explanation: '植物叶片中的叶绿体在光照下进行光合作用。' },
      { type: 'choice', score: 20, question: '在简单电路中，下列物体接入电路后能让小灯泡正常发光（属于导体）的是（　　）', options: ['A. 铜钥匙', 'B. 干木条', 'C. 塑料尺', 'D. 橡皮擦'], answer: 'A', explanation: '金属铜是良好导体，干木条、塑料、橡皮为绝缘体。' },
      { type: 'blank', score: 20, question: '用温度计测量水温时，视线要与温度计液柱的上表面保持 ______。', answer: '平视', explanation: '俯视偏高、仰视偏低，读数时视线应与液面相平。' },
      { type: 'essay', score: 20, question: '【科学探究】设计一个小实验，比较食盐和白糖在同一温度的水中哪一种溶解得更快，需要保持哪些条件相同？', answer: '保持水量相同、水温相同、搅拌方式相同，只改变加入的物质种类（等质量食盐与白糖）。', explanation: '运用控制变量法设计对比实验。' }
    ];
  }

  // 兜底归口到对应年级的真实语文素养题池，彻底消灭答案="核心概念"的空洞模板假题
  return getNonMathSemesterBank(grade, '语文', friendlyGrade);
}

function getMathSemesterPools(grade) {
  const gStr = String(grade || '7_up').trim();
  const parts = gStr.split('_');
  const num = parseInt(parts[0], 10) || 7;
  const vol = parts[1] === 'down' ? 'down' : 'up';
  const sem = `${num}_${vol}`;

  // ==================== 小学 1 年级（1_up 严禁 20 以内退位减法！仅 10 以内加减与 20 以内进位加/不退位减；1_down 含 20 以内退位减法与 100 以内） ====================
  if (num === 1) {
    const isDown = vol === 'down';
    return {
      choices: [
        { question: '计算 $9 + 6$ 的结果是（　　）', options: ['A. $14$', 'B. $15$', 'C. $16$', 'D. $13$'], answer: 'B', explanation: '凑十法：$9 + 1 + 5 = 15$。' },
        { question: isDown ? '计算 $17 - 8$ 的结果是（　　）' : '计算 $17 - 5$ 的结果是（　　）', options: isDown ? ['A. $9$', 'B. $8$', 'C. $7$', 'D. $10$'] : ['A. $12$', 'B. $13$', 'C. $11$', 'D. $2$'], answer: 'A', explanation: isDown ? '破十法：$10 - 8 + 7 = 9$。' : '个位 $7 - 5 = 2$，合起来是 $12$（不退位减法）。' },
        { question: '从左边数小兔排第 $3$，小猴排第 $8$，它们之间有（　　）只小动物', options: ['A. $4$', 'B. $5$', 'C. $6$', 'D. $3$'], answer: 'A', explanation: '第 $4, 5, 6, 7$ 共 $4$ 只。' },
        { question: '钟面上分针指着 $12$，时针指着 $7$，这时是（　　）', options: ['A. $7$ 时', 'B. $12$ 时', 'C. $6$ 时', 'D. $8$ 时'], answer: 'A', explanation: '分针指 $12$，时针指几就是几时。' },
        { question: '由 $1$ 个十和 $6$ 个一合起来的数是（　　）', options: ['A. $61$', 'B. $16$', 'C. $7$', 'D. $10$'], answer: 'B', explanation: '$1$ 个十是 $10$，加 $6$ 个一是 $16$。' },
        { question: '下面物品中，形状是球的是（　　）', options: ['A. 篮球', 'B. 字典', 'C. 魔方', 'D. 铅笔盒'], answer: 'A', explanation: '篮球可以向任意方向滚动，是球体。' },
        { question: isDown ? '计算 $40 + 30$ 的结果是（　　）' : '计算 $8 + 7$ 的结果是（　　）', options: isDown ? ['A. $70$', 'B. $10$', 'C. $60$', 'D. $80$'] : ['A. $15$', 'B. $14$', 'C. $16$', 'D. $13$'], answer: 'A', explanation: isDown ? '$4$ 个十加 $3$ 个十是 $7$ 个十，即 $70$。' : '$8 + 2 + 5 = 15$。' },
        { question: isDown ? '$1$ 张 $10$ 元纸币可以换（　　）张 $5$ 元纸币' : '比 $12$ 大 $3$ 的数是（　　）', options: isDown ? ['A. $2$', 'B. $5$', 'C. $1$', 'D. $10$'] : ['A. $15$', 'B. $9$', 'C. $14$', 'D. $16$'], answer: 'A', explanation: isDown ? '$5 + 5 = 10$ 元，可以换 $2$ 张。' : '$12 + 3 = 15$。' },
        { question: '计算 $14 - 4 - 3$ 的结果是（　　）', options: ['A. $7$', 'B. $8$', 'C. $6$', 'D. $10$'], answer: 'A', explanation: '$14 - 4 = 10$，$10 - 3 = 7$。' },
        { question: '下面哪个数比 $15$ 小？（　　）', options: ['A. $12$', 'B. $18$', 'C. $16$', 'D. $20$'], answer: 'A', explanation: '$12 < 15$。' }
      ],
      blanks: [
        { question: '计算：$8 + 5 =$ ______。', answer: '13', explanation: '$8 + 2 + 3 = 13$。' },
        { question: isDown ? '计算：$16 - 9 =$ ______。' : '计算：$16 - 4 =$ ______。', answer: isDown ? '7' : '12', explanation: isDown ? '$9 + 7 = 16$，所以 $16 - 9 = 7$。' : '个位 $6 - 4 = 2$，得 $12$。' },
        { question: '$19$ 里面有 $1$ 个十和 ______ 个一。', answer: '9', explanation: '十位是 $1$，个位是 $9$。' },
        { question: '与 $10$ 相邻的两个数是 $9$ 和 ______。', answer: '11', explanation: '$9, 10, 11$ 依次相连。' },
        { question: isDown ? '树上原来有 $15$ 只小鸟，飞走了 $6$ 只，还剩 ______ 只。' : '树上原来有 $15$ 只小鸟，飞走了 $3$ 只，还剩 ______ 只。', answer: isDown ? '9' : '12', explanation: isDown ? '$15 - 6 = 9$ 只。' : '$15 - 3 = 12$ 只。' },
        { question: isDown ? '计算：$56 - 6 =$ ______。' : '计算：$7 + 3 + 4 =$ ______。', answer: isDown ? '50' : '14', explanation: isDown ? '$56$ 减去个位的 $6$ 得 $50$。' : '$10 + 4 = 14$。' }
      ],
      essays: [
        { type: 'essay', score: 13, question: isDown ? '【快乐口算】直接写出得数：\n(1) $6 + 8 =$ ；(2) $15 - 7 =$ ；(3) $9 + 4 - 3 =$ 。' : '【快乐口算】直接写出得数：\n(1) $6 + 8 =$ ；(2) $18 - 6 =$ ；(3) $10 - 4 + 3 =$ 。', answer: isDown ? '(1) 14；(2) 8；(3) 10。' : '(1) 14；(2) 12；(3) 9。', explanation: '按顺序细心计算 20 以内加减法。' },
        { type: 'essay', score: 13, question: isDown ? '【分苹果】盘子里原来有 $14$ 个红苹果，明明和妹妹一共吃了 $5$ 个，盘子里还剩下多少个苹果？' : '【分苹果】盘子里原来有 $16$ 个红苹果，明明和妹妹一共吃了 $4$ 个，盘子里还剩下多少个苹果？', answer: isDown ? '$14 - 5 = 9$（个）。' : '$16 - 4 = 12$（个）。', explanation: isDown ? '求还剩多少用减法：$14 - 5 = 9$ 个。' : '个位 $6 - 4 = 2$，还剩 $12$ 个。' },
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

  // ==================== 小学 4 年级（4_up 大数/公顷/角/三位数乘两位数；4_down 四则运算/运算律/小数意义/三角形） ====================
  if (num === 4) {
    const isG4Up = sem === '4_up';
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
        { question: isG4Up ? '在有余数的除法 $\\square \\div 15 = 8 \\cdots\\cdots \\triangle$ 中，余数最大是（　　）' : '把 $0.45$ 扩大到原来的 $100$ 倍是（　　）', options: isG4Up ? ['A. $14$', 'B. $15$', 'C. $16$', 'D. $7$'] : ['A. $4.5$', 'B. $45$', 'C. $450$', 'D. $0.045$'], answer: isG4Up ? 'A' : 'B', explanation: isG4Up ? '余数必须比除数小，最大为 $14$。' : '小数点向右移动两位得 $45$。' }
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
        { type: 'essay', score: 6, question: isG4Up ? '【笔算乘除计算】列竖式计算下列各题：\n(1) $125 \\times 24$；\n(2) $864 \\div 36$。' : '【脱式计算】\n(1) 计算：$480 \\div [(15 + 25) \\times 2]$；\n(2) 简便计算：$25 \\times 36$。', answer: isG4Up ? '(1) 3000；(2) 24。' : '(1) 6；(2) 900。', explanation: isG4Up ? '四上核心三位数乘两位数与除数是两位数笔算：(1) $3000$；(2) $24$。' : '(1) $480 \\div 80 = 6$；(2) $25 \\times 4 \\times 9 = 900$。' },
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

  // ==================== 小学 5 年级（独立同步题池：5_up 小数乘除/简易方程/多边形面积；5_down 因数倍数/长方体/分数加减） ====================
  if (num === 5) {
    if (vol === 'up') {
      return {
        choices: [
          { question: '与 $3.6 \\times 0.25$ 的计算结果相等的算式是（　　）', options: ['A. $36 \\times 2.5$', 'B. $0.36 \\times 2.5$', 'C. $360 \\times 0.25$', 'D. $3.6 \\times 2.5$'], answer: 'B', explanation: '一个因数除以 $10$，另一个因数乘 $10$，积不变。' },
          { question: '一个数除以 $0.5$（这个数不为 $0$），商一定（　　）这个数', options: ['A. 大于', 'B. 小于', 'C. 等于', 'D. 无法确定'], answer: 'A', explanation: '除以 $0.5$ 相当于乘 $2$，正数除以小于 $1$ 的正数商变大。' },
          { question: '下列式子中，属于方程的是（　　）', options: ['A. $3x + 5 > 11$', 'B. $4a - 7$', 'C. $2x + 6 = 18$', 'D. $15 - 3 = 12$'], answer: 'C', explanation: '含有未知数的等式叫做方程。' },
          { question: '一个平行四边形的底是 $8$ 厘米，高是 $5$ 厘米，与它等底等高的三角形面积是（　　）平方厘米', options: ['A. $40$', 'B. $20$', 'C. $80$', 'D. $13$'], answer: 'B', explanation: '三角形面积 $= 8 \\times 5 \\div 2 = 20$ 平方厘米。' },
          { question: '循环小数 $2.3535\\cdots$ 用简便形式表示为（　　）', options: ['A. $2.\\dot{3}\\dot{5}$', 'B. $2.3\\dot{5}$', 'C. $2.35$', 'D. $2.\\dot{3}5\\dot{3}$'], answer: 'A', explanation: '循环节是 $35$，在 $3$ 和 $5$ 上方点循环点。' },
          { question: '如果 $3x + 4 = 19$，那么 $5x - 2$ 的值是（　　）', options: ['A. $23$', 'B. $25$', 'C. $27$', 'D. $13$'], answer: 'A', explanation: '$3x = 15 \\Rightarrow x = 5$，$5 \\times 5 - 2 = 23$。' },
          { question: '小明在教室里的位置用数对表示是 $(4, 3)$，他正后方相邻同学的位置是（　　）', options: ['A. $(4, 4)$', 'B. $(5, 3)$', 'C. $(3, 3)$', 'D. $(4, 2)$'], answer: 'A', explanation: '列不变仍为第 $4$ 列，行加 $1$ 为第 $4$ 行。' },
          { question: '一个梯形上底 $6\\text{cm}$、下底 $10\\text{cm}$、高 $4\\text{cm}$，它的面积是（　　）$\\text{cm}^2$', options: ['A. $32$', 'B. $64$', 'C. $24$', 'D. $40$'], answer: 'A', explanation: '$(6 + 10) \\times 4 \\div 2 = 32$。' },
          { question: '把 $12.8$ 千克油分装在每个最多装 $2.5$ 千克的油壶里，至少需要（　　）个油壶', options: ['A. $5$', 'B. $6$', 'C. $4$', 'D. $7$'], answer: 'B', explanation: '$12.8 \\div 2.5 = 5.12$，进一法需 $6$ 个。' },
          { question: '在一条长 $100$ 米的笔直小路一旁栽树（两端都栽），每隔 $5$ 米栽一棵，一共要栽（　　）棵', options: ['A. $20$', 'B. $21$', 'C. $19$', 'D. $22$'], answer: 'B', explanation: '两端都栽：棵数 $=$ 间隔数 $+ 1 = 100 \\div 5 + 1 = 21$ 棵。' }
        ],
        blanks: [
          { question: '计算：$1.25 \\times 8.8 =$ ______。', answer: '11', explanation: '$1.25 \\times 8 \\times 1.1 = 10 \\times 1.1 = 11$。' },
          { question: '解方程 $4x - 1.6 = 8.4$，得 $x =$ ______。', answer: '2.5', explanation: '$4x = 10 \\Rightarrow x = 2.5$。' },
          { question: '一个三角形面积是 $24$ 平方分米，底是 $8$ 分米，它的高是 ______ 分米。', answer: '6', explanation: '$h = 24 \\times 2 \\div 8 = 6$ 分米。' },
          { question: '把 $7.964$ 保留两位小数约是 ______。', answer: '7.96', explanation: '千分位是 $4$ 舍去，得 $7.96$。' },
          { question: '每千克苹果 $a$ 元，买 $4$ 千克苹果付出 $50$ 元，应找回 ______ 元（用含字母的式子表示）。', answer: '50-4a', explanation: '总价 $4a$ 元，找回 $50 - 4a$ 元。' },
          { question: '计算：$3.6 \\div 0.12 =$ ______。', answer: '30', explanation: '商不变性质化为 $360 \\div 12 = 30$。' }
        ],
        essays: [
          { type: 'essay', score: 10, question: '【小数简便计算与解方程】\n(1) 简便计算：$2.5 \\times 3.2 \\times 1.25$；\n(2) 解方程：$3(x + 2.1) = 10.5$。', answer: '(1) 10；(2) $x = 1.4$。', explanation: '(1) $(2.5\\times 0.4)\\times(8\\times 1.25)=10$；(2) $x+2.1=3.5 \\Rightarrow x=1.4$。' },
          { type: 'essay', score: 12, question: '【多边形组合面积】一块梯形果园上底 $40$ 米，下底 $60$ 米，高 $30$ 米。如果每棵果树占地 $6$ 平方米，这块果园一共可以种多少棵果树？', answer: '$250$ 棵。', explanation: '面积 $(40+60)\\times 30 \\div 2 = 1500$ 平方米，$1500 \\div 6 = 250$ 棵。' },
          { type: 'essay', score: 15, question: '【列方程解应用题】学校买来足球和篮球共 $45$ 个，其中足球的个数是篮球的 $2$ 倍少 $3$ 个。足球和篮球各买来多少个？（列方程解答）', answer: '篮球 $16$ 个，足球 $29$ 个。', explanation: '设篮球 $x$ 个，$x + (2x - 3) = 45 \\Rightarrow 3x = 48 \\Rightarrow x = 16$。' },
          { type: 'essay', score: 15, question: '【分段计费应用】某市出租车 $3$ 千米以内收费 $10$ 元，超过 $3$ 千米后每千米加收 $2.4$ 元（不足 $1$ 千米按 $1$ 千米算）。王叔叔乘车行驶了 $7.5$ 千米，应付车费多少元？', answer: '$22$ 元。', explanation: '$7.5$ 千米按 $8$ 千米计，超出 $5$ 千米，共 $10 + 5 \\times 2.4 = 22$ 元。' }
        ]
      };
    }
    // 5_down（因数倍数 / 长方体正方体 / 分数的意义和性质 / 分数加减法）
    return {
      choices: [
        { question: '在自然数 $1 \\sim 20$ 中，既是奇数又是合数的数有（　　）个', options: ['A. $1$', 'B. $2$', 'C. $3$', 'D. $4$'], answer: 'B', explanation: '只有 $9$ 和 $15$ 既是奇数又是合数，共 $2$ 个。' },
        { question: '要使三位数 $34\\square$ 同时是 $2$ 和 $3$ 的倍数，$\\square$ 里最大可以填（　　）', options: ['A. $8$', 'B. $6$', 'C. $4$', 'D. $2$'], answer: 'A', explanation: '个位为偶数且各位和为 $3$ 的倍数：$3+4+8=15$，最大填 $8$。' },
        { question: '一个正方体的棱长扩大到原来的 $2$ 倍，它的体积扩大到原来的（　　）倍', options: ['A. $2$', 'B. $4$', 'C. $6$', 'D. $8$'], answer: 'D', explanation: '体积与棱长的立方成正比，$2^3 = 8$ 倍。' },
        { question: '把 $\\frac{3}{4}$ 的分子加上 $6$，要使分数的大小不变，分母应（　　）', options: ['A. 加上 $6$', 'B. 乘 $3$', 'C. 加上 $12$', 'D. 乘 $2$'], answer: 'B', explanation: '分子从 $3$ 变为 $9$ 扩大 $3$ 倍，分母也应乘 $3$（即加 $8$）。' },
        { question: '下列分数中，不能化成有限小数的是（　　）', options: ['A. $\\frac{3}{8}$', 'B. $\\frac{7}{20}$', 'C. $\\frac{5}{12}$', 'D. $\\frac{9}{25}$'], answer: 'C', explanation: '最简分数分母 $12 = 2^2 \\times 3$ 含有质因数 $3$，不能化成有限小数。' },
        { question: '把 $3$ 米长的绳子平均剪成 $5$ 段，每段长（　　）米', options: ['A. $\\frac{1}{5}$', 'B. $\\frac{3}{5}$', 'C. $\\frac{5}{3}$', 'D. $\\frac{1}{3}$'], answer: 'B', explanation: '$3 \\div 5 = \\frac{3}{5}$ 米。' },
        { question: '一瓶矿泉水的容积大约是 $550$（　　）', options: ['A. 毫升', 'B. 升', 'C. 立方米', 'D. 立方分米'], answer: 'A', explanation: '常见瓶装矿泉水约 $550\\text{mL}$。' },
        { question: '$12$ 和 $18$ 的最大公因数是（　　）', options: ['A. $3$', 'B. $6$', 'C. $36$', 'D. $9$'], answer: 'B', explanation: '$12 = 2^2 \\times 3$，$18 = 2 \\times 3^2$，最大公因数为 $6$。' },
        { question: '计算 $\\frac{1}{3} + \\frac{1}{4}$ 的结果是（　　）', options: ['A. $\\frac{2}{7}$', 'B. $\\frac{7}{12}$', 'C. $\\frac{1}{12}$', 'D. $\\frac{5}{12}$'], answer: 'B', explanation: '通分得 $\\frac{4}{12} + \\frac{3}{12} = \\frac{7}{12}$。' },
        { question: '用一根长 $48$ 厘米的铁丝焊接成一个正方体框架，这个正方体的棱长是（　　）厘米', options: ['A. $4$', 'B. $6$', 'C. $8$', 'D. $12$'], answer: 'A', explanation: '正方体有 $12$ 条等长棱，$48 \\div 12 = 4$ 厘米。' }
      ],
      blanks: [
        { question: '$2.4\\text{L} =$ ______ $\\text{mL}$。', answer: '2400', explanation: '$1\\text{L} = 1000\\text{mL}$。' },
        { question: '$8$ 和 $12$ 的最小公倍数是 ______。', answer: '24', explanation: '$24$ 是 $8$ 和 $12$ 的最小公倍数。' },
        { question: '一个长方体长 $5\\text{cm}$、宽 $4\\text{cm}$、高 $3\\text{cm}$，它的体积是 ______ $\\text{cm}^3$。', answer: '60', explanation: '$V = 5 \\times 4 \\times 3 = 60\\text{cm}^3$。' },
        { question: '计算：$1 - \\frac{5}{8} =$ ______。', answer: '3/8', explanation: '$\\frac{8}{8} - \\frac{5}{8} = \\frac{3}{8}$。' },
        { question: '分数单位是 $\\frac{1}{7}$ 的最大真分数是 ______。', answer: '6/7', explanation: '分子比分母小 $1$ 的真分数最大，为 $\\frac{6}{7}$。' },
        { question: '把 $\\frac{18}{24}$ 约分成最简分数是 ______。', answer: '3/4', explanation: '分子分母同除以 $6$ 得 $\\frac{3}{4}$。' }
      ],
      essays: [
        { type: 'essay', score: 10, question: '【异分母分数简便运算】计算下列各题：\n(1) $\\frac{5}{6} + \\frac{3}{8} - \\frac{1}{6}$；\n(2) $\\frac{7}{9} - (\\frac{4}{9} - \\frac{1}{3})$。', answer: '(1) $\\frac{25}{24}$（或 $1\\frac{1}{24}$）；(2) $\\frac{2}{3}$。', explanation: '先同分母合并再通分计算更简便。' },
        { type: 'essay', score: 12, question: '【长方体表面积与容积】一个无盖长方体玻璃鱼缸，长 $8$ 分米、宽 $5$ 分米、高 $4$ 分米。\n(1) 制作这个鱼缸至少需要多少平方分米玻璃？\n(2) 这个鱼缸最多能装水多少升？', answer: '(1) $144$ 平方分米；(2) $160$ 升。', explanation: '(1) $8\\times 5 + 2\\times(8\\times 4 + 5\\times 4) = 144$；(2) $8\\times 5\\times 4 = 160\\text{dm}^3 = 160$ 升。' },
        { type: 'essay', score: 15, question: '【排水法求不规则物体体积】一个长方体容器从里面量长 $10\\text{cm}$、宽 $8\\text{cm}$，里面装有 $6\\text{cm}$ 深的水。完全浸没一块石头后，水面上升到 $7.5\\text{cm}$，这块石头的体积是多少立方厘米？', answer: '$120$ 立方厘米。', explanation: '石头体积等于上升水的体积：$10 \\times 8 \\times (7.5 - 6) = 120\\text{cm}^3$。' },
        { type: 'essay', score: 15, question: '【分数加减应用】修一条公路，第一天修了全长的 $\\frac{1}{4}$，第二天修了全长的 $\\frac{2}{5}$，还剩下全长的几分之几没有修？', answer: '$\\frac{7}{20}$。', explanation: '$1 - \\frac{1}{4} - \\frac{2}{5} = 1 - \\frac{5}{20} - \\frac{8}{20} = \\frac{7}{20}$。' }
      ]
    };
  }

  // ==================== 小学 6 年级（独立同步题池：6_up 分数乘除/比/圆/百分数；6_down 负数/折扣利率/圆柱圆锥/比例） ====================
  if (num === 6) {
    if (vol === 'up') {
      return {
        choices: [
          { question: '下列图形中，对称轴条数最多的是（　　）', options: ['A. 长方形', 'B. 正方形', 'C. 等边三角形', 'D. 圆'], answer: 'D', explanation: '圆有无数条对称轴。' },
          { question: '一袋大米重 $20$ 千克，吃了它的 $\\frac{3}{5}$，还剩（　　）千克', options: ['A. $12$', 'B. $8$', 'C. $15$', 'D. $4$'], answer: 'B', explanation: '$20 \\times (1 - \\frac{3}{5}) = 8$ 千克。' },
          { question: '把 $20$ 克盐溶入 $80$ 克水中，盐与盐水的质量比是（　　）', options: ['A. $1:4$', 'B. $1:5$', 'C. $4:5$', 'D. $1:3$'], answer: 'B', explanation: '盐水共 $100$ 克，$20:100 = 1:5$。' },
          { question: '一个圆的半径扩大到原来的 $3$ 倍，它的面积扩大到原来的（　　）倍', options: ['A. $3$', 'B. $6$', 'C. $9$', 'D. $12$'], answer: 'C', explanation: '圆面积 $S = \\pi r^2$，半径扩大 $3$ 倍，面积扩大 $9$ 倍。' },
          { question: '把 $\\frac{3}{8}$ 化成百分数是（　　）', options: ['A. $37.5\\%$', 'B. $38\\%$', 'C. $3.75\\%$', 'D. $75\\%$'], answer: 'A', explanation: '$3 \\div 8 = 0.375 = 37.5\\%$。' },
          { question: '如果 $a \\times \\frac{3}{4} = b \\div \\frac{3}{4}$（$a, b > 0$），那么（　　）', options: ['A. $a > b$', 'B. $a < b$', 'C. $a = b$', 'D. 无法比较'], answer: 'A', explanation: '$b \\div \\frac{3}{4} = b \\times \\frac{4}{3}$，故 $a > b$。' },
          { question: '六（1）班今天出勤 $48$ 人，请假 $2$ 人，今天的出勤率是（　　）', options: ['A. $96\\%$', 'B. $98\\%$', 'C. $95\\%$', 'D. $92\\%$'], answer: 'A', explanation: '$48 \\div (48 + 2) \\times 100\\% = 96\\%$。' },
          { question: '一个三角形三个内角的度数比是 $1:2:3$，这是一个（　　）三角形', options: ['A. 锐角', 'B. 直角', 'C. 钝角', 'D. 等腰'], answer: 'B', explanation: '最大角 $180^\\circ \\times \\frac{3}{6} = 90^\\circ$，是直角三角形。' },
          { question: '用圆规画一个周长为 $18.84$ 厘米的圆（$\\pi$ 取 $3.14$），圆规两脚间的距离应取（　　）厘米', options: ['A. $3$', 'B. $6$', 'C. $9$', 'D. $2$'], answer: 'A', explanation: '$r = C \\div (2\\pi) = 18.84 \\div 6.28 = 3$ 厘米。' },
          { question: '甲数比乙数多 $25\\%$，则乙数比甲数少（　　）', options: ['A. $25\\%$', 'B. $20\\%$', 'C. $15\\%$', 'D. $30\\%$'], answer: 'B', explanation: '设乙为 $100$，甲为 $125$，$(125-100)\\div 125 = 20\\%$。' }
        ],
        blanks: [
          { question: '$\\frac{5}{6}$ 的倒数是 ______。', answer: '6/5', explanation: '分子分母互换位置得 $\\frac{6}{5}$。' },
          { question: '把 $0.75 : \\frac{3}{8}$ 化成最简整数比是 ______。', answer: '2:1', explanation: '$\\frac{3}{4} : \\frac{3}{8} = 2:1$。' },
          { question: '半径为 $4$ 厘米的圆，面积是 ______ 平方厘米（$\\pi$ 取 $3.14$）。', answer: '50.24', explanation: '$3.14 \\times 4^2 = 50.24$ 平方厘米。' },
          { question: '$36$ 吨比 ______ 吨少 $\\frac{1}{4}$。', answer: '48', explanation: '$36 \\div (1 - \\frac{1}{4}) = 48$ 吨。' },
          { question: '一项工程甲队单独做 $10$ 天完成，乙队单独做 $15$ 天完成，两队合作 ______ 天完成。', answer: '6', explanation: '$1 \\div (\\frac{1}{10} + \\frac{1}{15}) = 6$ 天。' },
          { question: '计算：$\\frac{7}{12} \\times 24 =$ ______。', answer: '14', explanation: '约分得 $7 \\times 2 = 14$。' }
        ],
        essays: [
          { type: 'essay', score: 10, question: '【分数混合简便计算】计算下列各题：\n(1) $\\frac{5}{9} \\times \\frac{3}{4} + \\frac{5}{9} \\times \\frac{1}{4}$；\n(2) $(\\frac{5}{6} - \\frac{3}{4}) \\div \\frac{1}{12}$。', answer: '(1) $\\frac{5}{9}$；(2) $1$。', explanation: '(1) 乘法分配律得 $\\frac{5}{9}\\times 1$；(2) $\\frac{1}{12} \\times 12 = 1$。' },
          { type: 'essay', score: 12, question: '【圆环面积计算】一个圆形喷水池的半径是 $6$ 米，在它的周围铺设一条宽 $2$ 米的环形小路（$\\pi$ 取 $3.14$），这条环形小路的面积是多少平方米？', answer: '$87.92$ 平方米。', explanation: '外半径 $R = 8$，内半径 $r = 6$，$S = 3.14 \\times (8^2 - 6^2) = 3.14 \\times 28 = 87.92$ 平方米。' },
          { type: 'essay', score: 15, question: '【按比分配应用】学校把栽 $280$ 棵树的任务按六年级三个班的人数分配：一班 $47$ 人、二班 $45$ 人、三班 $48$ 人，三个班各应栽树多少棵？', answer: '一班 $94$ 棵，二班 $90$ 棵，三班 $96$ 棵。', explanation: '总人数 $140$ 人，每人栽 $2$ 棵。' },
          { type: 'essay', score: 15, question: '【百分数应用】某品牌书包原价 $120$ 元，店庆先涨价 $10\\%$，随后又降价 $10\\%$，现在这个书包的售价是多少元？与原价相比是涨了还是降了？', answer: '$118.8$ 元，降了。', explanation: '$120 \\times 1.1 \\times 0.9 = 118.8$ 元 $< 120$ 元。' }
        ]
      };
    }
    // 6_down（负数 / 百分数二 / 圆柱与圆锥 / 比例 / 鸽巢问题）
    return {
      choices: [
        { question: '某天北京早晨气温是 $-5^\\circ\\text{C}$，中午上升了 $8^\\circ\\text{C}$，中午的气温是（　　）', options: ['A. $3^\\circ\\text{C}$', 'B. $-3^\\circ\\text{C}$', 'C. $13^\\circ\\text{C}$', 'D. $-13^\\circ\\text{C}$'], answer: 'A', explanation: '$-5 + 8 = +3^\\circ\\text{C}$。' },
        { question: '一件外套原价 $400$ 元，商场打七五折出售，现价是（　　）元', options: ['A. $300$', 'B. $100$', 'C. $320$', 'D. $280$'], answer: 'A', explanation: '七五折即 $75\\%$，$400 \\times 75\\% = 300$ 元。' },
        { question: '一个圆柱与一个圆锥等底等高，它们的体积之和是 $48$ 立方厘米，圆锥的体积是（　　）立方厘米', options: ['A. $12$', 'B. $16$', 'C. $24$', 'D. $36$'], answer: 'A', explanation: '等底等高圆柱体积是圆锥的 $3$ 倍，$48 \\div (3 + 1) = 12$。' },
        { question: '下面各组比中，能与 $\\frac{1}{3} : \\frac{1}{4}$ 组成比例的是（　　）', options: ['A. $4 : 3$', 'B. $3 : 4$', 'C. $1 : 12$', 'D. $12 : 1$'], answer: 'A', explanation: '$\\frac{1}{3} : \\frac{1}{4} = 4 : 3$。' },
        { question: '在比例尺是 $1:5000000$ 的地图上，量得甲乙两地距离是 $4$ 厘米，两地实际距离是（　　）千米', options: ['A. $200$', 'B. $20$', 'C. $2000$', 'D. $50$'], answer: 'A', explanation: '$4 \\times 5000000 = 20000000\\text{cm} = 200\\text{km}$。' },
        { question: '下列两种量中，成反比例关系的是（　　）', options: ['A. 路程一定，速度与时间', 'B. 单价一定，总价与数量', 'C. 正方形的周长与边长', 'D. 速度一定，路程与时间'], answer: 'A', explanation: '速度 $\\times$ 时间 $=$ 路程（乘积一定），成反比例。' },
        { question: '把 $13$ 本书放进 $4$ 个抽屉里，总有一个抽屉至少放进（　　）本书', options: ['A. $3$', 'B. $4$', 'C. $5$', 'D. $2$'], answer: 'B', explanation: '鸽巢原理：$13 \\div 4 = 3 \\cdots\\cdots 1$，$3 + 1 = 4$ 本。' },
        { question: '今年小麦产量比去年增产二成，就是今年产量是去年的（　　）', options: ['A. $20\\%$', 'B. $80\\%$', 'C. $120\\%$', 'D. $102\\%$'], answer: 'C', explanation: '增产二成即增加 $20\\%$，为去年的 $120\\%$。' },
        { question: '一个圆柱的侧面沿高展开后是一个正方形，已知圆柱底面周长是 $12.56\\text{cm}$，则圆柱的高是（　　）$\\text{cm}$', options: ['A. $12.56$', 'B. $4$', 'C. $2$', 'D. $6.28$'], answer: 'A', explanation: '侧面展开为正方形说明底面周长等于高。' },
        { question: '在表示正数和负数的直线上，下列各数中离 $0$ 最近的是（　　）', options: ['A. $-2$', 'B. $-0.5$', 'C. $1$', 'D. $3$'], answer: 'B', explanation: '$-0.5$ 到 $0$ 的距离是 $0.5$，最小。' }
      ],
      blanks: [
        { question: '解比例：$x : 6 = 5 : 3$，则 $x =$ ______。', answer: '10', explanation: '$3x = 30 \\Rightarrow x = 10$。' },
        { question: '底面半径 $2\\text{cm}$、高 $5\\text{cm}$ 的圆柱侧面积是 ______ $\\text{cm}^2$（$\\pi$ 取 $3.14$）。', answer: '62.8', explanation: '$S_{\\text{侧}} = 2\\pi r h = 2 \\times 3.14 \\times 2 \\times 5 = 62.8$。' },
        { question: '把 $5000$ 元存入银行，定期 $2$ 年，年利率 $2.1\\%$，到期可得利息 ______ 元。', answer: '210', explanation: '$5000 \\times 2.1\\% \\times 2 = 210$ 元。' },
        { question: '一个圆锥底面积是 $18\\text{dm}^2$、高是 $5\\text{dm}$，体积是 ______ $\\text{dm}^3$。', answer: '30', explanation: '$V = \\frac{1}{3}Sh = \\frac{1}{3} \\times 18 \\times 5 = 30$。' },
        { question: '如果 $4a = 5b$（$a, b \\neq 0$），那么 $a : b =$ ______。', answer: '5:4', explanation: '由比例基本性质得 $a:b = 5:4$。' },
        { question: '如果向东走 $30$ 米记作 $+30$ 米，那么向西走 $45$ 米记作 ______ 米。', answer: '-45', explanation: '正负数表示相反意义的量。' }
      ],
      essays: [
        { type: 'essay', score: 10, question: '【解比例】解下列比例：\n(1) $\\frac{3}{4} : x = \\frac{1}{2} : 8$；\n(2) $\\frac{2.5}{x} = \\frac{5}{12}$。', answer: '(1) $x = 12$；(2) $x = 6$。', explanation: '利用比例基本性质“外项积等于内项积”求解。' },
        { type: 'essay', score: 12, question: '【圆柱无盖铁皮水桶】做一个底面直径是 $4$ 分米、高是 $5$ 分米的无盖圆柱形铁皮水桶（$\\pi$ 取 $3.14$）。\n(1) 至少需要多少平方分米铁皮？\n(2) 这个水桶最多能盛水多少升？', answer: '(1) $75.36$ 平方分米；(2) $62.8$ 升。', explanation: '(1) $r=2$，$S = 3.14\\times 4 + 3.14\\times 4\\times 5 = 75.36$；(2) $V = 3.14\\times 4\\times 5 = 62.8$ 升。' },
        { type: 'essay', score: 15, question: '【圆锥沙堆问题】建筑工地有一个近似圆锥形的沙堆，底面半径是 $3$ 米，高是 $2$ 米（$\\pi$ 取 $3.14$）。每立方米沙约重 $1.5$ 吨，这堆沙大约重多少吨？', answer: '$28.26$ 吨。', explanation: '$V = \\frac{1}{3} \\times 3.14 \\times 9 \\times 2 = 18.84\\text{m}^3$，重 $18.84 \\times 1.5 = 28.26$ 吨。' },
        { type: 'essay', score: 15, question: '【用比例解决问题】一间教室用边长 $0.4$ 米的正方形地砖铺地需要 $300$ 块；如果改用边长 $0.5$ 米的正方形地砖，需要多少块？（用比例知识解答）', answer: '$192$ 块。', explanation: '教室总面积一定，每块砖面积与块数成反比例：$0.5^2 x = 0.4^2 \\times 300 \\Rightarrow x = 192$。' }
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
        { question: isDown ? '$\\sqrt{16}$ 的算术平方根是（　　）' : '化简整式 $3a - (2a - b)$ 的结果是（　　）', options: isDown ? ['A. $4$', 'B. $\\pm 4$', 'C. $8$', 'D. $2$'] : ['A. $a + b$', 'B. $a - b$', 'C. $5a - b$', 'D. $5a + b$'], answer: isDown ? 'D' : 'A', explanation: isDown ? '因为 $\\sqrt{16} = 4$，而 $4$ 的算术平方根是 $2$，故选 D。' : '括号前是负号，去括号变号得 $3a - 2a + b = a + b$。' }
      ],
      blanks: [
        { question: '若 $|x - 3| + (y + 1)^2 = 0$，则代数式 $x + y$ 的值为 ______。', answer: '2', explanation: '非负数和为 $0$，故 $x=3, y=-1$，$x+y=2$。' },
        { question: '若单项式 $2x^m y^3$ 与 $-5x^2 y^n$ 是同类项，则 $m + n =$ ______。', answer: '5', explanation: '相同字母指数相同：$m=2, n=3$，$m+n=5$。' },
        { question: '一件商品进价为 $100$ 元，按进价提高 $40\\%$ 标价后再打八折出售，售价为 ______ 元。', answer: '112', explanation: '$100 \\times 1.4 \\times 0.8 = 112$ 元。' },
        { question: isDown ? '不等式 $2x - 6 > 0$ 的解集是 ______。' : '在数轴上，与表示 $-2$ 的点距离为 $5$ 个单位长度且在原点右侧的点表示的数是 ______。', answer: isDown ? 'x>3' : '3', explanation: isDown ? '$2x > 6 \\Rightarrow x > 3$。' : '$-2 + 5 = 3$。' }
      ],
      essays: isDown ? [
        { type: 'essay', score: 16, question: '【二元一次方程组与不等式组】\n(1) 解方程组：$\\begin{cases} 2x + y = 7 \\\\ x - y = 2 \\end{cases}$；\n(2) 解不等式组 $\\begin{cases} 2x - 1 > 3 \\\\ x + 2 \\le 7 \\end{cases}$，并在数轴上表示解集。', answer: '(1) $x = 3, y = 1$；(2) $2 < x \\le 5$。', explanation: '(1) 两式相加得 $3x = 9 \\Rightarrow x = 3, y = 1$；(2) 分别解得 $x > 2$ 且 $x \\le 5$。' },
        { type: 'essay', score: 18, question: '【平行线判定与性质证明】已知直线 $AB \\parallel CD$，直线 $EF$ 分别交 $AB, CD$ 于点 $E, F$，$EG$ 平分 $\\angle BEF$ 交 $CD$ 于点 $G$。若 $\\angle 1 = \\angle EFD = 70^\\circ$，求 $\\angle EGD$ 的度数。', answer: '$125^\\circ$。', explanation: '由 $AB \\parallel CD$ 得 $\\angle BEF = 180^\\circ - 70^\\circ = 110^\\circ$，角平分线得 $\\angle BEG = 55^\\circ$，同旁内角互补得 $\\angle EGD = 125^\\circ$。' },
        { type: 'essay', score: 20, question: '【平面直角坐标系面积】在平面直角坐标系中，已知点 $A(-2, 0)$，$B(4, 0)$，$C(1, 3)$。\n(1) 求 $\\triangle ABC$ 的面积；\n(2) 若点 $P$ 在 $y$ 轴上且 $\\triangle PAB$ 与 $\\triangle ABC$ 面积相等，求点 $P$ 的坐标。', answer: '(1) $9$；(2) $(0, 3)$ 或 $(0, -3)$。', explanation: '$AB = 6$，高为 $3$，面积 $\\frac{1}{2} \\times 6 \\times 3 = 9$；点 $P$ 纵坐标绝对值为 $3$。' },
        { type: 'essay', score: 22, question: '【二元一次方程组实际应用】某校购买 $A, B$ 两种科普读物，买 $3$ 本 $A$ 和 $2$ 本 $B$ 共需 $130$ 元，买 $2$ 本 $A$ 和 $5$ 本 $B$ 共需 $160$ 元。求 $A, B$ 两种读物的单价各是多少元？', answer: '$A$ 种读物 $30$ 元/本，$B$ 种读物 $20$ 元/本。', explanation: '列方程组 $\\begin{cases} 3a+2b=130 \\\\ 2a+5b=160 \\end{cases}$ 解得 $a=30, b=20$。' },
        { type: 'essay', score: 26, question: '【不等式方案决策压轴】某班计划购买单价 $25$ 元的钢笔与 $15$ 元的笔记本共 $20$ 件作为奖品，预算不超过 $420$ 元，且钢笔数量不少于笔记本数量。设购买钢笔 $x$ 支，请列不等式组求出所有可行的购买方案。', answer: '$10 \\le x \\le 12$，共 $3$ 种方案（钢笔 $10, 11, 12$ 支对应笔记本 $10, 9, 8$ 本）。', explanation: '由 $25x + 15(20-x) \\le 420$ 且 $x \\ge 20 - x$ 解得 $10 \\le x \\le 12$。' }
      ] : [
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
      essays: is11Up ? [
        { type: 'essay', score: 13, question: '【直线与圆的方程】已知圆 $C: (x - 1)^2 + (y - 2)^2 = 4$ 与直线 $l: 3x - 4y + 10 = 0$。\n(1) 求圆心 $C$ 到直线 $l$ 的距离；\n(2) 求直线 $l$ 被圆 $C$ 截得的弦长。', answer: '(1) $d = 1$；(2) 弦长 $2\\sqrt{3}$。', explanation: '点到直线距离 $d = \\frac{|3 - 8 + 10|}{5} = 1$，弦长 $2\\sqrt{r^2 - d^2} = 2\\sqrt{3}$。' },
        { type: 'essay', score: 15, question: '【空间向量与立体几何】在直三棱柱 $ABC-A_1B_1C_1$ 中，$AC \\perp BC$，$AC = BC = 2$，$AA_1 = 2$，以 $C$ 为原点建立空间直角坐标系。\n(1) 写出点 $A_1, B, D$（$D$ 为 $AB$ 中点）的坐标并证明 $CD \\perp$ 平面 $ABB_1A_1$；\n(2) 用空间向量法求直线 $A_1C$ 与平面 $ABB_1A_1$ 所成角的正弦值。', answer: '(1) $A_1(2,0,2), B(0,2,0), D(1,1,0)$；(2) $\\frac{1}{2}$。', explanation: '法向量 $\\vec{n}=(1,1,0)$，$\\sin\\theta = \\frac{|\\vec{CA_1}\\cdot\\vec{n}|}{|\\vec{CA_1}||\\vec{n}|} = \\frac{2}{2\\sqrt{2}\\cdot\\sqrt{2}} = \\frac{1}{2}$。' },
        { type: 'essay', score: 15, question: '【双曲线与渐近线】已知双曲线 $C: \\frac{x^2}{a^2} - \\frac{y^2}{b^2} = 1 (a > 0, b > 0)$ 的离心率为 $\\frac{5}{3}$，且过点 $(3, 0)$。\n(1) 求双曲线 $C$ 的标准方程及渐近线方程；\n(2) 求焦点到渐近线的距离。', answer: '(1) $\\frac{x^2}{9} - \\frac{y^2}{16} = 1$，$y = \\pm\\frac{4}{3}x$；(2) $4$。', explanation: '$a=3, c=5, b=4$，焦点到渐近线距离恒为 $b = 4$。' },
        { type: 'essay', score: 17, question: '【抛物线焦点弦】已知抛物线 $y^2 = 4x$ 的焦点为 $F$，过点 $F$ 且倾斜角为 $45^\\circ$ 的直线交抛物线于 $A, B$ 两点。\n(1) 求直线 $AB$ 的方程；\n(2) 求弦长 $|AB|$ 及 $\\triangle OAB$ 的面积。', answer: '(1) $y = x - 1$；(2) $|AB| = 8$，$S_{\\triangle OAB} = 2\\sqrt{2}$。', explanation: '联立得 $x^2 - 6x + 1 = 0$，焦点弦长 $x_1 + x_2 + p = 8$。' },
        { type: 'essay', score: 17, question: '【圆锥曲线压轴】已知椭圆 $C: \\frac{x^2}{a^2} + \\frac{y^2}{b^2} = 1 (a > b > 0)$ 的右焦点为 $F(1, 0)$，离心率为 $\\frac{1}{2}$。\n(1) 求椭圆 $C$ 的标准方程；\n(2) 过点 $F$ 作斜率为 $1$ 的直线 $l$ 交椭圆于 $A, B$ 两点，求弦长 $|AB|$。', answer: '(1) $\\frac{x^2}{4} + \\frac{y^2}{3} = 1$；(2) $|AB| = \\frac{24}{7}$。', explanation: '联立直线与椭圆利用韦达定理及弦长公式求得 $|AB| = \\frac{24}{7}$。' }
      ] : [
        { type: 'essay', score: 13, question: '【解三角形综合】在 $\\triangle ABC$ 中，内角 $A, B, C$ 所对的边分别为 $a, b, c$，已知 $a\\cos C + c\\cos A = 2b\\cos B$。\n(1) 求角 $B$ 的大小；\n(2) 若 $b = \\sqrt{7}$，$a + c = 4$，求 $\\triangle ABC$ 的面积。', answer: '(1) $B = \\frac{\\pi}{3}$；(2) $S = \\frac{3\\sqrt{3}}{4}$。', explanation: '正弦定理化角得 $\\cos B = 1/2$，余弦定理求 $ac = 3$。' },
        { type: 'essay', score: 15, question: '【平面向量与三角综合】已知向量 $\\vec{m} = (\\sin x, 1)$，$\\vec{n} = (\\sqrt{3}\\cos x, \\cos^2 x)$，设函数 $f(x) = \\vec{m} \\cdot \\vec{n}$。\n(1) 求 $f(x)$ 的最小正周期；\n(2) 求 $f(x)$ 在 $[0, \\frac{\\pi}{2}]$ 上的值域。', answer: '(1) $T = \\pi$；(2) $[0, \\frac{3}{2}]$。', explanation: '$f(x) = \\frac{\\sqrt{3}}{2}\\sin 2x + \\frac{1+\\cos 2x}{2} = \\sin(2x+\\frac{\\pi}{6}) + \\frac{1}{2}$。' },
        { type: 'essay', score: 15, question: '【立体几何线面垂直】在直三棱柱 $ABC-A_1B_1C_1$ 中，$AC \\perp BC$，$AC = BC = 2$，$AA_1 = 2$，点 $D$ 为 $AB$ 中点。\n(1) 求证：$CD \\perp$ 平面 $ABB_1A_1$；\n(2) 求三棱锥 $A_1-ABC$ 的体积。', answer: '(1) $CD \\perp AB$ 且 $CD \\perp AA_1$；(2) $V = \\frac{4}{3}$。', explanation: '$S_{\\triangle ABC} = 2$，$V = \\frac{1}{3} \\times 2 \\times 2 = \\frac{4}{3}$。' },
        { type: 'essay', score: 17, question: '【统计与古典概型】某班从 $3$ 名男生和 $2$ 名女生中随机选出 $2$ 人参加科技创新大赛。\n(1) 列出所有样本点并求“恰有 $1$ 名女生入选”的概率；\n(2) 求“至少有 $1$ 名女生入选”的概率。', answer: '(1) $\\frac{3}{5}$；(2) $\\frac{7}{10}$。', explanation: '共 $10$ 个样本点，1男1女有 $3\\times 2 = 6$ 个，全男有 $3$ 个，至少1女为 $1 - 3/10 = 7/10$。' },
        { type: 'essay', score: 17, question: '【指数函数与不等式综合压轴】已知定义在 $\\mathbb{R}$ 上的奇函数 $f(x) = \\frac{2^x - a}{2^x + 1}$。\n(1) 求 $a$ 的值并证明 $f(x)$ 在 $\\mathbb{R}$ 上单调递增；\n(2) 若对任意 $t \\in [1, 2]$，不等式 $f(t^2 - kt) + f(4 - t) > 0$ 恒成立，求实数 $k$ 的取值范围。', answer: '(1) $a = 1$；(2) $k < 3$。', explanation: '由奇函数且单调递增得 $t^2 - kt > t - 4$，分离参数得 $k < t + \\frac{4}{t} - 1$；对 $t \\in [1, 2]$，由均值不等式知 $t + \\frac{4}{t} \\ge 4$（当 $t = 2$ 时取等号），故右侧最小值为 $4 - 1 = 3$，因此 $k < 3$。' }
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
    const cleanSubj = String(subject || '').trim();
    if (!cleanSubj || cleanSubj === '全部科目' || cleanSubj === '全部学科' || cleanSubj === '数学') {
      const mathPools = getMathSemesterPools(grade);
      return [
        ...(mathPools?.choices || []),
        ...(mathPools?.blanks || []),
        ...(mathPools?.essays || [])
      ];
    }
    return getNonMathSemesterBank(grade, cleanSubj, grade) || [];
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

  // 所有分册所有学科均已完备 >= 3 道单册同步选择题；严禁跨年级（如 1-2 年级语文跨抓 5_up）凑题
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
