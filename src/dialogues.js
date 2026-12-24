/**
 * Original cozy slice-of-life healing dialogue scripts (治愈系日常对话剧本)
 * between 猪猪国王 (Female Scholar-Monarch: pearl crown, thick starry cloak, black-rimmed glasses)
 * and 猪猪将军 (Male Guardian: tailored navy haori jacket, sculpted greatsword on back).
 * Rich Little Prince × Studio Ghibli fairytale pool (42 curated scripts, wide anti-repeat memory!).
 */

// These conversations belong to their landmarks, outside the random daily pool.
export const TRAVEL_MEMORIES = {
  liberty: {
    title: '纽约 · 你来找我的那天',
    lines: [
      { speaker: '猪猪将军', text: '“还记得你来纽约找我那次吗？我也想像她一样，举个火把让你一眼就能找到我。”' },
      { speaker: '猪猪国王', text: '“笨将军，哪用得着火把。你朝我挥挥手就好啦。”' },
      { speaker: '猪猪将军', text: '“那我只挥一下。剩下的时间，我想用两只手抱你。”' },
    ],
  },
  yasur: {
    title: '瓦努阿图 · 山里飞出的星星',
    lines: [
      { speaker: '猪猪国王', text: '“将军，还记得我们一起去瓦努阿图吗？”' },
      { speaker: '猪猪将军', text: '“记得呀。你看，别处的星星往下落，这里的星星从山里往上飞。”' },
      { speaker: '猪猪国王', text: '“那就再等一回。下一颗飞出来，我们一起许愿。”' },
    ],
  },
};

export const DAILY_SCRIPTS = [
  // --- 晨光绿野 (Morning Meadow) ---
  {
    id: 'hills_sakura',
    biomes: ['royalHills', 'starlightLake'],
    lines: [
      { speaker: '猪猪国王', text: '“风一吹，樱花瓣就轻轻落在我的黑框眼镜和星空斗篷上了，真像一场粉色的细雪。”' },
      { speaker: '猪猪将军', text: '“陛下站在樱花树下看书的样子，比书里的童话插画还要好看呢！”' },
    ],
  },
  {
    id: 'hills_rose',
    biomes: ['royalHills'],
    lines: [
      { speaker: '猪猪国王', text: '“玻璃罩里的玫瑰花今天又飘落了一片花瓣，将军，你说它在想哪颗星星呀？”' },
      { speaker: '猪猪将军', text: '“也许它正骄傲地觉得，整个宇宙里只有猪猪国把晚风和星尘都留给了它。”' },
    ],
  },
  {
    id: 'hills_rose_tame',
    biomes: ['royalHills'],
    lines: [
      { speaker: '猪猪国王', text: '“书上说，正因为我们在玫瑰身上花了时间，它才变得如此独一无二呢。”' },
      { speaker: '猪猪将军', text: '“那这颗小小的猪猪星球，也因为我们每天一起散步，变成了宇宙里最温柔的地方呀。”' },
    ],
  },
  {
    id: 'hills_clouds',
    biomes: ['royalHills'],
    lines: [
      { speaker: '猪猪国王', text: '“将军你看，今天山丘上飘过的云，长得像不像刚出炉的舒芙蕾？”' },
      { speaker: '猪猪将军', text: '“报告陛下！我看那朵云更像一块烤得金黄的蜂蜜吐司……咳，巡逻确实容易饿。”' },
      { speaker: '猪猪国王', text: '“噗，那走完这片山坡，我们回小屋泡壶热红茶配松饼吧。”' },
    ],
  },
  {
    id: 'hills_cottage_hearth',
    biomes: ['royalHills'],
    lines: [
      { speaker: '猪猪国王', text: '“野外那间猪猪之家烟囱里飘着淡淡的松木香，屋里的炉火应该一直暖着呢。”' },
      { speaker: '猪猪将军', text: '“走累了随时推门进去歇歇脚，茶壶我都提前温在桌边啦。”' },
    ],
  },
  {
    id: 'hills_glasses',
    biomes: ['royalHills', 'kelvinGrove'],
    lines: [
      { speaker: '猪猪国王', text: '“唔，风把我的黑框眼镜吹歪了一点，差点把远处的树看成两棵。”' },
      { speaker: '猪猪将军', text: '“陛下慢些走，我帮您把星空斗篷的领口理一下。学者虽然爱看书，路还是要看清的。”' },
    ],
  },
  {
    id: 'hills_trees',
    biomes: ['royalHills'],
    lines: [
      { speaker: '猪猪国王', text: '“今年山丘上的树长高了好多呀，站在树荫底下抬头看，叶子像绿色的水彩画一样。”' },
      { speaker: '猪猪将军', text: '“树影越宽，午后乘凉看书的地方就越舒服，这也是猪猪国宁静太平的证明呢。”' },
    ],
  },
  {
    id: 'hills_mushrooms',
    biomes: ['royalHills'],
    lines: [
      { speaker: '猪猪国王', text: '“草丛边悄悄冒出了几朵红底白点的小蘑菇，圆滚滚的像童话里小精灵的遮阳伞。”' },
      { speaker: '猪猪将军', text: '“那我们绕着走，轻轻别踩到它们，让小蘑菇也能安安心心晒太阳。”' },
    ],
  },
  {
    id: 'hills_stepping_stones',
    biomes: ['royalHills'],
    lines: [
      { speaker: '猪猪国王', text: '“踩着小路上这些奶油色的圆石板一步一步跳着走，心情会突然变轻好多呢。”' },
      { speaker: '猪猪将军', text: '“陛下跳慢一点，我就在后面跟着踩您踩过的同一块石板！”' },
    ],
  },
  {
    id: 'hills_observatory',
    biomes: ['royalHills'],
    lines: [
      { speaker: '猪猪国王', text: '“天文书斋顶上的金星仪转起来的时候，好像能听见星星在云层后面轻轻唱歌。”' },
      { speaker: '猪猪将军', text: '“不管宇宙有多大，陛下书斋里的那盏暖灯，永远是我巡逻时最先望见的方向。”' },
    ],
  },

  // --- Kelvin Grove · 风车丘陵 ---
  {
    id: 'kelvin_maple',
    biomes: ['royalHills', 'kelvinGrove'],
    lines: [
      { speaker: '猪猪国王', text: '“Kelvin Grove 山坡上的红枫叶红得像晚霞一样，地上还铺了薄薄一层落叶呢。”' },
      { speaker: '猪猪将军', text: '“秋风吹过红枫林和大风车的声音特别让人安心，我捡了一片最完整的红枫叶给陛下当书签！”' },
    ],
  },
  {
    id: 'kelvin_turbines',
    biomes: ['kelvinGrove'],
    lines: [
      { speaker: '猪猪国王', text: '“站在 Kelvin Grove 的山坡上看白色风力风车缓缓转动，感觉连时间都慢了下来。”' },
      { speaker: '猪猪将军', text: '“风叶又高又修长，发出的电把全猪猪国的路灯和小屋窗户在夜里全点亮了！”' },
    ],
  },
  {
    id: 'kelvin_breeze',
    biomes: ['kelvinGrove'],
    lines: [
      { speaker: '猪猪将军', text: '“Kelvin Grove 的风总是这么舒服，既能吹动大风车，又不会把陛下的书页吹跑。”' },
      { speaker: '猪猪国王', text: '“嗯！等会儿我要在《猪猪国风物志》里给 Kelvin Grove 单独画一页水彩插图。”' },
    ],
  },
  {
    id: 'kelvin_dandelion',
    biomes: ['kelvinGrove'],
    lines: [
      { speaker: '猪猪国王', text: '“风车转起微风的时候，金色的蒲公英种子会顺着山坡飘很远很远呢。”' },
      { speaker: '猪猪将军', text: '“它们大概是去替猪猪国给远方的云朵送信了吧，写着‘今天这里也很温柔’。”' },
    ],
  },
  {
    id: 'kelvin_sunset_bench',
    biomes: ['kelvinGrove'],
    lines: [
      { speaker: '猪猪国王', text: '“山丘木长椅正对着风车和晚风，坐在这里什么都不做，发一会儿呆也好幸福呀。”' },
      { speaker: '猪猪将军', text: '“那我们就把今天所有的烦恼都交给 Kelvin Grove 的风，让它吹得干干净净！”' },
    ],
  },
  {
    id: 'guard_sword',
    biomes: ['kelvinGrove'],
    lines: [
      { speaker: '猪猪国王', text: '“将军，你背上那把巨剑天天背着不会重吗？偶尔放回武器架歇歇也可以呀。”' },
      { speaker: '猪猪将军', text: '“习惯啦！它不光用来守护猪猪国，有时候还能帮陛下挑下高树枝上够不着的甜苹果呢。”' },
      { speaker: '猪猪国王', text: '“原来王国名剑还有采摘水果的隐藏用途，我要记进日记里！”' },
    ],
  },
  {
    id: 'guard_lantern_tower',
    biomes: ['kelvinGrove'],
    lines: [
      { speaker: '猪猪将军', text: '“守望明灯石塔一到傍晚就亮起橘黄色的柔光，像给整片山谷点了一盏大大的纸灯笼。”' },
      { speaker: '猪猪国王', text: '“远远望见那一点光，就知道无论走多远，总有一条亮堂堂的路通向家里。”' },
    ],
  },

  // --- 银带小溪 & 流水蒸肉 ---
  {
    id: 'river_willow',
    biomes: ['royalHills', 'starlightLake'],
    lines: [
      { speaker: '猪猪国王', text: '“不知细叶谁裁出，二月春风似剪刀——小溪两岸的嫩绿垂柳在风里摆动得真温柔呀。”' },
      { speaker: '猪猪将军', text: '“柳丝轻轻拂过水面的样子太雅致了，连我这舞巨剑的粗人都忍不住想吟两句诗！”' },
    ],
  },
  {
    id: 'river_steaming_meat',
    biomes: ['royalHills', 'starlightLake'],
    lines: [
      { speaker: '猪猪国王', text: '“听说上游的鼠鼠大厨发明了「流水蒸肉」——河底地热微微发红时，鲜肉放在竹盘上顺流飘到下游就蒸熟了！”' },
      { speaker: '猪猪将军', text: '“真的吗陛下！那我们待会儿一定去下游木台守着，热腾腾的流水蒸肉可不能错过！”' },
    ],
  },
  {
    id: 'river_mouse_chef',
    biomes: ['royalHills', 'starlightLake'],
    lines: [
      { speaker: '猪猪将军', text: '“每次路过竹棚，都看见鼠鼠大厨顶着白厨师帽忙得团团转，认真端盘子的背影太可爱了。”' },
      { speaker: '猪猪国王', text: '“顺着温热溪水漂来一盘热气腾腾的美味，大概只有童话星球才想得出这么浪漫的做法吧。”' },
    ],
  },
  {
    id: 'river_bridge',
    biomes: ['royalHills', 'starlightLake'],
    lines: [
      { speaker: '猪猪国王', text: '“这条银带小溪绕着整颗星球流了一整圈呢，站在木桥正中央听水声最治愈了。”' },
      { speaker: '猪猪将军', text: '“陛下，今天走木桥，还是一起蹚水过去？我帮你提着斗篷！”' },
    ],
  },
  {
    id: 'river_waterwheel',
    biomes: ['royalHills', 'starlightLake'],
    lines: [
      { speaker: '猪猪将军', text: '“下游那座泡在溪水里的大水车转得吱呀呀的，听久了居然特别助眠。”' },
      { speaker: '猪猪国王', text: '“木轮借着流动的溪水一起一落激起水花，真是猪猪国最温柔的机关术。”' },
    ],
  },

  // --- 霜冠雪原 (Frostcrown Highlands) ---
  {
    id: 'snow_cloak',
    biomes: ['snowMountain'],
    lines: [
      { speaker: '猪猪将军', text: '“陛下，雪山风大，把厚绒星空斗篷裹紧些！要是冷了，我把藏青短褂也给您挡风。”' },
      { speaker: '猪猪国王', text: '“放心吧将军，我的斗篷可是加厚绒布呢——倒是我的黑框眼镜起雾啦！”' },
      { speaker: '猪猪将军', text: '“哈哈，快停下来擦一擦，我先站在上风口帮您挡着雪花。”' },
    ],
  },
  {
    id: 'snow_footprints',
    biomes: ['snowMountain'],
    lines: [
      { speaker: '猪猪国王', text: '“回头看我们的雪地脚印，一串大一点、一串小一点，像在雪山坡上写诗一样。”' },
      { speaker: '猪猪将军', text: '“只要陛下想去雪山看星镜，不管爬多少趟，我都背着宝剑陪您走。”' },
    ],
  },
  {
    id: 'snow_crunch_asmr',
    biomes: ['snowMountain'],
    lines: [
      { speaker: '猪猪国王', text: '“听，脚踩在松软白雪上嘎吱嘎吱的轻响，像踩进了一大块冰冰凉凉的棉花糖里。”' },
      { speaker: '猪猪将军', text: '“要是现在手里再捧一杯热呼呼的可可牛奶，那简直就是冬日满分幸福啦！”' },
    ],
  },
  {
    id: 'snow_aurora',
    biomes: ['snowMountain'],
    lines: [
      { speaker: '猪猪国王', text: '“霜冠雪山离云朵好近呀，抬头好像一伸爪子就能摸到淡紫和薄荷色的极光。”' },
      { speaker: '猪猪将军', text: '“陛下许个愿吧！听说在雪顶星镜下许的愿望，连风雪都会悄悄替我们保密。”' },
    ],
  },

  // --- 星湖古丘 (Starlight Basin) ---
  {
    id: 'lake_mirror',
    biomes: ['starlightLake'],
    lines: [
      { speaker: '猪猪国王', text: '“星湖的水面好静，连我的金色小王冠和你的藏青短褂都倒映得清清楚楚。”' },
      { speaker: '猪猪将军', text: '“那就站在湖心星铃亭里多看一会儿吧，难得今天没有公务催着我们赶路。”' },
    ],
  },
  {
    id: 'lake_star_bell',
    biomes: ['starlightLake'],
    lines: [
      { speaker: '猪猪国王', text: '“湖心亭的风铃被晚风轻轻碰响时，水面会漾开一圈圈淡金色的涟漪呢。”' },
      { speaker: '猪猪将军', text: '“这声音听得人心里软绵绵的，像一整天所有的疲惫都被湖水悄悄接住了。”' },
    ],
  },
  {
    id: 'ancient_study',
    biomes: ['starlightLake'],
    lines: [
      { speaker: '猪猪国王', text: '“这块古碑上的古老花纹，讲的似乎是第一代猪猪旅人发现这颗星球的故事。”' },
      { speaker: '猪猪将军', text: '“虽然我看不懂古文，但每次看陛下推着眼镜认真研究时，都觉得猪猪国特别了不起。”' },
    ],
  },
  {
    id: 'reunion_piggy_stone',
    biomes: ['starlightLake', 'royalHills'],
    lines: [
      { speaker: '猪猪国王', text: '“山坡上那块望着天空的「猪猪石」，据说是因为太想念另一只小猪才静静守在那里的呢。”' },
      { speaker: '猪猪将军', text: '“所以每次走过猪猪石，我都特别庆幸——因为我一转头，陛下就在我身边呀。”' },
    ],
  },

  // --- 昼夜时段专属治愈日常 ---
  {
    id: 'time_dawn',
    times: ['dawn'],
    lines: [
      { speaker: '猪猪国王', text: '“清晨的粉橘色天光真温柔呀，草叶上还挂着凉丝丝的露水。”' },
      { speaker: '猪猪将军', text: '“早安陛下！新的一天开始了，今天想去 Kelvin Grove 还是去雪山逛逛？”' },
    ],
  },
  {
    id: 'time_dawn_bread',
    times: ['dawn'],
    lines: [
      { speaker: '猪猪将军', text: '“早上的空气闻起来带着青草和烤松饼的味道，真适合慢慢走一圈醒醒神。”' },
      { speaker: '猪猪国王', text: '“早安将军，今天也不用急着完成什么大事，只要开开心心散步就够啦。”' },
    ],
  },
  {
    id: 'time_day',
    times: ['day'],
    lines: [
      { speaker: '猪猪国王', text: '“午后的阳光暖烘烘的，总让人想找块草坡铺开书本打个小盹。”' },
      { speaker: '猪猪将军', text: '“陛下尽管小憩，我就在旁边站岗，顺便替您把滑落的书页压好。”' },
    ],
  },
  {
    id: 'time_day_clouds',
    times: ['day'],
    lines: [
      { speaker: '猪猪国王', text: '“抬头看那些胖乎乎的积雨云慢慢飘过星球，像有一群白色的鲸鱼在天空里游泳。”' },
      { speaker: '猪猪将军', text: '“它们游得慢慢的，我们也走得慢慢的，这样就刚好和云朵步调一致啦！”' },
    ],
  },
  {
    id: 'time_sunset',
    times: ['sunset'],
    lines: [
      { speaker: '猪猪将军', text: '“太阳快落到丘陵后面啦，桥头和小屋的暖灯已经一盏盏柔和地亮起来了。”' },
      { speaker: '猪猪国王', text: '“黄昏是一天里最像手绘插画的时刻呢，我们放慢脚步好好看完这片晚霞吧。”' },
    ],
  },
  {
    id: 'time_sunset_amber',
    times: ['sunset'],
    lines: [
      { speaker: '猪猪国王', text: '“整片草坡都被夕阳涂成了蜂蜜橘子色，连风吹过来都觉得暖融融的。”' },
      { speaker: '猪猪将军', text: '“小王子一天可以看四十四次日落，而我们可以在猪猪国里一起看无数次日落呢。”' },
    ],
  },
  {
    id: 'time_night',
    times: ['night'],
    lines: [
      { speaker: '猪猪国王', text: '“星星全亮起来了，路灯和桥灯泛着暖暖的柔光，整颗星球像一盏会呼吸的小夜灯。”' },
      { speaker: '猪猪将军', text: '“夜里又安静又明亮，最适合伴着溪水声和轻音乐慢慢散步，或者发发呆。”' },
    ],
  },
  {
    id: 'time_night_lullaby',
    times: ['night'],
    lines: [
      { speaker: '猪猪国王', text: '“晚风吹着风车、溪水轻拍桥墩，这首星球摇篮曲听久了真的会让人眼皮变软呢。”' },
      { speaker: '猪猪将军', text: '“如果困了就靠在长椅上歇歇吧，今晚的流星和好梦，我都替陛下守着。”' },
    ],
  },

  // --- 通用温馨陪伴日常 ---
  {
    id: 'any_sky_train',
    lines: [
      { speaker: '猪猪国王', text: '“将军，抬头看高架桥上慢慢驶过的彩色天空胶囊小火车，好像从釜山海云台开过来的童话列车呢！”' },
      { speaker: '猪猪将军', text: '“待会儿我们一起去车站买两张车票，并排坐在靠窗小桌旁绕星球看一整圈风景吧！”' },
    ],
  },
  {
    id: 'any_meadow_cats',
    lines: [
      { speaker: '猪猪将军', text: '“陛下，草地上晒太阳的小猫们都乖乖的。你说星星会落在人的脸上，也会落在猫猫的脸上吗？”' },
      { speaker: '猪猪国王', text: '“会的呀！只要我们一起守着小猫等流星，温柔的星光一定会悄悄落下来呢。”' },
    ],
  },
  {
    id: 'any_sky_cat',
    lines: [
      { speaker: '猪猪国王', text: '“将军，听说在猪猪国如果仰望天空，偶尔会有半透明的小猫流星轻轻掉在脸上带来好运哦。”' },
      { speaker: '猪猪将军', text: '“真的吗？那我们可要多抬头看看天空，要是掉猫猫了，一定要把最好的运气分享给彼此！”' },
    ],
  },
  {
    id: 'any_naiwa_luck',
    lines: [
      { speaker: '猪猪国王', text: '“圆滚滚、暖黄色的奶娃总是笑眯眯地拍着小肚子，每次遇见他心情都会突然变晴朗呢。”' },
      { speaker: '猪猪将军', text: '“有了「奶娃的祝福」，今天不管走到哪座山坡，肯定都会踩到软软的好运气！”' },
    ],
  },
  {
    id: 'any_wardrobe_fun',
    lines: [
      { speaker: '猪猪国王', text: '“偶尔去衣橱里换上荷叶斗篷或者古风油纸伞散步，感觉自己像换了一本新的绘本故事！”' },
      { speaker: '猪猪将军', text: '“不管陛下换哪套衣服，我都负责搭配最帅气的那一身来当护卫！”' },
    ],
  },
  {
    id: 'any_quiet_company',
    lines: [
      { speaker: '猪猪国王', text: '“有时候就算什么话也不说，只是并肩走在这颗小小的草地星球上，也觉得好安心呀。”' },
      { speaker: '猪猪将军', text: '“嗯，风声、水声和并排的脚步声，就已经是最好的日常对话啦。”' },
    ],
  },
  {
    id: 'any_chronicle',
    lines: [
      { speaker: '猪猪国王', text: '“我的代表作《猪猪国早餐选择之我见》已经写到第四次修订啦，将军觉得下一节补什么好？”' },
      { speaker: '猪猪将军', text: '“务必把「清晨和国王一起慢慢喝热豆浆吃软包子」列为绪论第一条，我作为首席试吃评审员全票通过！”' },
    ],
  },
  {
    id: 'morning_breakfast_treatise',
    times: ['morning', 'day'],
    lines: [
      { speaker: '猪猪国王', text: '“根据《猪猪国早餐选择之我见》第二章论断：凡是带着晨光微风的早晨，早餐的幸福系数至少提升两倍。”' },
      { speaker: '猪猪将军', text: '“陛下写得太严谨了！那今天咱们就顺路去鼠鼠大厨那儿做个实地田野调查吧～”' },
    ],
  },
  {
    id: 'any_breakfast_peer_review',
    lines: [
      { speaker: '猪猪将军', text: '“昨晚我认真拜读了陛下的大作《猪猪国早餐选择之我见》，读到「烤吐司配蜂蜜」那一页差点饿醒了。”' },
      { speaker: '猪猪国王', text: '“嘻嘻，说明我的学术文字很有画面感呀！下次修订版在封底专门给将军留一行「特别鸣谢试吃官」！”' },
    ],
  },
  {
    id: 'any_breakfast_appendix',
    lines: [
      { speaker: '猪猪国王', text: '“我在《猪猪国早餐选择之我见》的附录里悄悄加了一条脚注：只要两只小猪坐在一起，吃什么都是全星球最棒的早餐。”' },
      { speaker: '猪猪将军', text: '“这句脚注我直接背下来了——比整本书的目录还要闪闪发光呢！”' },
    ],
  },
  {
    id: 'any_crown',
    lines: [
      { speaker: '猪猪将军', text: '“说起来，陛下戴着王冠爬 Kelvin Grove 山丘居然从来没掉过，真厉害啊。”' },
      { speaker: '猪猪国王', text: '“秘密在于内侧缝了软软的小发夹——学者兼国王的实用小发明哦！”' },
    ],
  },
];

export class DailyDialogueManager {
  constructor() {
    this.recentIds = [];
  }

  pickScript(biomeId, timeId) {
    const scored = DAILY_SCRIPTS.map((s) => {
      let weight = 1;
      if (s.biomes && s.biomes.includes(biomeId)) weight += 5;
      if (s.times && s.times.includes(timeId)) weight += 4;
      if (!s.biomes && !s.times) weight += 2;
      if (this.recentIds.includes(s.id)) weight *= 0.06;
      return { script: s, weight };
    });

    const total = scored.reduce((acc, x) => acc + x.weight, 0);
    let r = Math.random() * total;
    let chosen = scored[0].script;
    for (const item of scored) {
      r -= item.weight;
      if (r <= 0) {
        chosen = item.script;
        break;
      }
    }

    this.recentIds.push(chosen.id);
    if (this.recentIds.length > 16) this.recentIds.shift();
    return chosen;
  }
}
