/**
 * Original cozy slice-of-life daily dialogue scripts (日常对话剧本)
 * between 猪猪国王 (Female Scholar-Monarch: crown, cloak, black-rimmed glasses)
 * and 猪猪将军 (Male Guardian: navy uniform, crimson scarf, greatsword on back).
 */

export const DAILY_SCRIPTS = [
  // --- 翡翠王城山丘 (Royal Hills) ---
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
    id: 'hills_clouds',
    biomes: ['royalHills'],
    lines: [
      { speaker: '猪猪国王', text: '“将军你看，今天山丘上飘过的云，长得像不像刚出炉的舒芙蕾？”' },
      { speaker: '猪猪将军', text: '“报告陛下！我看那朵云更像一块烤得金黄的蜂蜜吐司……咳，巡逻确实容易饿。”' },
      { speaker: '猪猪国王', text: '“噗，那走完这片山坡，我们回书斋泡壶热红茶配松饼吧。”' },
    ],
  },
  {
    id: 'hills_glasses',
    biomes: ['royalHills', 'kelvinGrove'],
    lines: [
      { speaker: '猪猪国王', text: '“唔，风把我的黑框眼镜吹歪了一点，差点把远处的树看成两棵。”' },
      { speaker: '猪猪将军', text: '“陛下慢些走，我帮您把斗篷领口理一下。学者虽然爱看书，路还是要看清的。”' },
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

  // --- Kelvin Grove 丘陵 (Wind Power Turbines & Autumn Red Maples!) ---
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

  // --- 银带小溪 & 木桥 (Silver Ribbon Creek) ---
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
    id: 'river_bridge',
    biomes: ['royalHills', 'starlightLake'],
    lines: [
      { speaker: '猪猪国王', text: '“这条银带小溪绕着整颗星球流了一整圈呢，站在木桥正中央听水声最治愈了。”' },
      { speaker: '猪猪将军', text: '“咱们可不能直接踩进溪水里着凉，过河一定要乖乖走木桥哦，陛下！”' },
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

  // --- 霜冠雪山 (Frostcrown Snow Mountain) ---
  {
    id: 'snow_cloak',
    biomes: ['snowMountain'],
    lines: [
      { speaker: '猪猪将军', text: '“陛下，雪山风大，把学者斗篷裹紧些！要是冷了，我把红围巾也分您一半。”' },
      { speaker: '猪猪国王', text: '“放心吧将军，我的斗篷可是加厚绒布呢——倒是我的黑框眼镜起雾啦！”' },
      { speaker: '猪猪将军', text: '“哈哈，快停下来擦一擦，我先站在上风口帮您挡风。”' },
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

  // --- 将军守望岭 (Guardian Pass) ---
  {
    id: 'guard_sword',
    biomes: ['kelvinGrove'],
    lines: [
      { speaker: '猪猪国王', text: '“将军，你背上那把宝剑天天背着不会重吗？偶尔放回武器架歇歇也可以呀。”' },
      { speaker: '猪猪将军', text: '“习惯啦！它不光用来守护猪猪国，有时候还能帮陛下挑下高树枝上够不着的甜苹果呢。”' },
      { speaker: '猪猪国王', text: '“原来王国名剑还有采摘水果的隐藏用途，我要记进日记里！”' },
    ],
  },

  // --- 星雾秘湖 (Starlight Basin) ---
  {
    id: 'lake_mirror',
    biomes: ['starlightLake'],
    lines: [
      { speaker: '猪猪国王', text: '“星雾秘湖的水好静，连我的金色王冠和你的红围巾都倒映得清清楚楚。”' },
      { speaker: '猪猪将军', text: '“那就站在湖心亭里多看一会儿吧，难得今天没有公务催着我们赶路。”' },
    ],
  },

  // --- 古碑学者丘 (Ancient Ridge) ---
  {
    id: 'ancient_study',
    biomes: ['starlightLake'],
    lines: [
      { speaker: '猪猪国王', text: '“这块石碑上的古老花纹，讲的似乎是第一代猪猪旅人发现这颗星球的故事。”' },
      { speaker: '猪猪将军', text: '“虽然我看不懂古文，但每次看陛下推着眼镜认真研究时，都觉得猪猪国特别了不起。”' },
    ],
  },

  // --- 昼夜时段专属日常 ---
  {
    id: 'time_dawn',
    times: ['dawn'],
    lines: [
      { speaker: '猪猪国王', text: '“清晨的粉橘色天光真温柔呀，草叶上还挂着凉丝丝的露水。”' },
      { speaker: '猪猪将军', text: '“早安陛下！新的一天开始了，今天想去 Kelvin Grove 还是去雪山逛逛？”' },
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
    id: 'time_sunset',
    times: ['sunset'],
    lines: [
      { speaker: '猪猪将军', text: '“太阳快落到丘陵后面啦，桥头和小屋的暖灯已经一盏盏柔和地亮起来了。”' },
      { speaker: '猪猪国王', text: '“黄昏是一天里最像手绘插画的时刻呢，我们放慢脚步好好看完这片晚霞吧。”' },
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

  // --- 通用温馨日常 ---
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
    id: 'any_chronicle',
    lines: [
      { speaker: '猪猪国王', text: '“我的《猪猪国风物志》已经写满大半本啦，将军觉得下一章写什么好？”' },
      { speaker: '猪猪将军', text: '“不如写一章《如何与国王一起在星球上悠闲散步》吧，这可是猪猪国头等大事！”' },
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
      if (this.recentIds.includes(s.id)) weight *= 0.08;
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
    if (this.recentIds.length > 7) this.recentIds.shift();
    return chosen;
  }
}
