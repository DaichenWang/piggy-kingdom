import {craft,group} from './craft.js?v=78';
import * as THREE from '../vendor/three.module.min.js';
import { instantiateBlenderAsset } from './modelLoader.js?v=78';

/**
 * Eggy Party (蛋仔派对) × Studio Ghibli 3D Fashion & Wardrobe System for《猪猪国》!
 * - Mix-and-match across 5 independent slots + 1-click Full Theme Sets:
 *     ✨ 套装 (Full Sets) | 🎩 头饰 (Headwear) | 👓 脸饰 (Facewear) |
 *     🧥 衣装 (Outfit Dye) | 🎒 背饰 (Back Accessories) | 🎨 肤色 (Plush Fur Palette)
 * - Every 3D hat, glasses & back accessory is sculpted in Blender 5.3.1 (`ghibli_fashion.glb`)
 * - Independently dresses BOTH 猪猪国王 (1) & 猪将军 (2), persisted automatically in localStorage!
 * - Includes an Eggy-Party style 3D starlight confetti burst on every outfit swap!
 */

const STORAGE_KEY = 'piggy_kingdom_fashion_v1';

export const RARITY_META = {
  supreme: { zh: '至臻', cls: 'rar-supreme' },
  legend: { zh: '典藏', cls: 'rar-legend' },
  rare: { zh: '稀有', cls: 'rar-rare' },
  classic: { zh: '经典', cls: 'rar-classic' },
};

export const FASHION_CATALOG = {
  sets: [
    {
      id: 'set_original',
      name: '原初绘本礼装',
      icon: '👑',
      rarity: 'classic',
      desc: '最经典的星空披风与墨蓝羽织原初造型',
      loadout: { head: 'default', face: 'default', outfit: 'default', back: 'default', skin: 'default' },
    },
    {
      id:'set_tennis',name:'南半球的夏天',icon:'🎾',rarity:'legend',desc:'海蓝遮阳帽、白色球衣与薄荷绿滚边',
      loadout:{head:'sunvisor',face:'none',outfit:'tennis',back:'none',skin:'default'},
    },
    {
      id: 'set_techwear',
      name: '赛博夜行机能',
      icon: '⚡',
      rarity: 'supreme',
      desc: '猪将军帅气机能风！战术护目帽 + 霓虹面镜 + 暗夜黑衣 + 战术光刃包',
      loadout: { head: 'Hat_TechHood', face: 'Face_TechVisor', outfit: 'tech_obsidian', back: 'Back_TechPack', skin: 'default' },
    },
    {
      id: 'set_guofeng_wuxia',
      name: '烟雨侠客古风',
      icon: '🎋',
      rarity: 'supreme',
      desc: '江湖大侠气场！竹编斗笠 + 眉心朱砂 + 竹影青衫 + 青锋古剑卷轴',
      loadout: { head: 'Hat_BambooDouli', face: 'Face_WuxiaMark', outfit: 'guofeng_jade', back: 'Back_ScrollSword', skin: 'default' },
    },
    {
      id: 'set_guofeng_noble',
      name: '青云玉冠古风',
      icon: '🏮',
      rarity: 'legend',
      desc: '世家公子/名门雅韵！束发白玉冠 + 锦衣玄红 + 烟雨江南油纸伞',
      loadout: { head: 'Hat_JadeHairpin', face: 'Face_WuxiaMark', outfit: 'guofeng_crimson', back: 'Back_PaperUmbrella', skin: 'default' },
    },
    {
      id: 'set_eggy_duck',
      name: '蛋仔小黄鸭派对',
      icon: '🐥',
      rarity: 'supreme',
      desc: '蛋仔岛人气王！呆萌小黄鸭帽 + 奶油蛋黄 + 蜜蜂小翅膀',
      loadout: { head: 'Hat_DuckCap', face: 'Face_BandageStar', outfit: 'butter', back: 'Back_BeeWings', skin: 'egg_yellow' },
    },
    {
      id: 'set_totoro_forest',
      name: '龙猫森林雨露',
      icon: '🍀',
      rarity: 'legend',
      desc: '顶着露珠大荷叶帽，披上森林翡翠斗篷与天使小羽翼',
      loadout: { head: 'Hat_TotoroLeaf', face: 'Face_GoldRound', outfit: 'totoro_green', back: 'Back_AngelWings', skin: 'mint_milk' },
    },
    {
      id: 'set_sakura_fest',
      name: '樱花和风夏日祭',
      icon: '🌸',
      rarity: 'legend',
      desc: '樱花花环发箍 + 温柔粉绸衣装 + 星月魔法杖',
      loadout: { head: 'Hat_SakuraCrown', face: 'Face_BandageStar', outfit: 'berry_rose', back: 'Back_StarWand', skin: 'default' },
    },
    {
      id: 'set_golden_prince',
      name: '星月圣金骑士',
      icon: '⚔️',
      rarity: 'supreme',
      desc: '小王子绒线星帽 + 潮酷星镜 + 圣金骑士巨剑，帅气拉满',
      loadout: { head: 'Hat_StarBeanie', face: 'Face_CoolShades', outfit: 'lavender_night', back: 'Back_GoldenGreatsword', skin: 'caramel' },
    },
  ],

  head: [
    { id: 'default', name: '原初头饰', icon: '👑', rarity: 'classic', desc: '猪猪国王保留金冠，猪将军保持清爽' },
    {id:'sunvisor',name:'海蓝遮阳帽',icon:'🧢',rarity:'classic',desc:'薄荷色双条纹帽檐'},
    { id: 'Hat_TechHood', name: '机能战术护目帽', icon: '⚡', rarity: 'supreme', desc: '暗夜战术鸭舌帽 + 发光霓虹青护目镜' },
    { id: 'Hat_BambooDouli', name: '侠客竹编斗笠', icon: '🎋', rarity: 'supreme', desc: '古风宽檐竹斗笠配朱红丝带与金顶' },
    { id: 'Hat_JadeHairpin', name: '温润束发白玉冠', icon: '🏮', rarity: 'legend', desc: '古风金镶白玉束发冠 + 玉簪红穗' },
    { id: 'Hat_DuckCap', name: '蛋仔小黄鸭帽', icon: '🐥', rarity: 'supreme', desc: '蛋仔派对风软萌小黄鸭顶在头顶' },
    { id: 'Hat_TotoroLeaf', name: '龙猫大荷叶帽', icon: '🍀', rarity: 'legend', desc: '带露珠的森林大荷叶雨伞帽' },
    { id: 'Hat_StrawRibbon', name: '海边蝴蝶结草帽', icon: '👒', rarity: 'rare', desc: '釜山海风草帽配珊瑚红蝴蝶结' },
    { id: 'Hat_SakuraCrown', name: '樱花花环发箍', icon: '🌸', rarity: 'legend', desc: '六朵绽放的春日樱花藤环' },
    { id: 'Hat_Beret', name: '小画家贝雷帽', icon: '🎨', rarity: 'rare', desc: '莓果红斜戴法式绒面贝雷帽' },
    { id: 'Hat_StarBeanie', name: '小王子绒线星帽', icon: '🌟', rarity: 'supreme', desc: '垂坠星夜针织帽与发光金星毛球' },
    { id: 'none', name: '不戴头饰', icon: '✨', rarity: 'classic', desc: '露出圆润可爱的原初小猪耳朵' },
  ],

  face: [
    { id: 'default', name: '原初脸饰', icon: '🤓', rarity: 'classic', desc: '猪猪国王黑框圆镜，猪将军清爽原貌' },
    { id: 'Face_TechVisor', name: '赛博霓虹战术镜', icon: '🕶️', rarity: 'supreme', desc: '机能风一体式黑曜护目镜 + 霓虹青光条' },
    { id: 'Face_WuxiaMark', name: '眉心朱砂花钿', icon: '💮', rarity: 'legend', desc: '古风眉心描金朱砂莲纹印记' },
    { id: 'Face_CoolShades', name: '潮酷星星墨镜', icon: '⭐', rarity: 'legend', desc: '金边复古墨镜点缀发光小星星' },
    { id: 'Face_GoldRound', name: '学者金丝圆镜', icon: '👓', rarity: 'rare', desc: '精致细金丝复古圆框书卷眼镜' },
    { id: 'Face_BandageStar', name: '元气创可贴星贴', icon: '🩹', rarity: 'rare', desc: '右颊粉色交叉创可贴 + 左颊金星贴' },
    { id: 'none', name: '清爽无脸饰', icon: '🫧', rarity: 'classic', desc: '清晰展现亮晶晶的纽扣大眼睛' },
  ],

  outfit: [
    { id: 'default', name: '原初手绘织纹', icon: '🌌', rarity: 'classic', swatch: '#4f6d8a', hex: null, trimHex: null, desc: '恢复手绘星空蓝披风 / 深藏青羽织' },
    {id:'tennis',name:'夏日球衣',icon:'🎾',rarity:'classic',swatch:'#f5f8f1',hex:0xf5f8f1,trimHex:0x238ab0,desc:'白色球衣与薄荷绿滚边'},
    { id: 'tech_obsidian', name: '暗夜机能黑灰', icon: '⚡', rarity: 'supreme', swatch: '#232833', hex: 0x232833, trimHex: 0x151820, desc: '冷峻哑光黑曜石机能战术面料' },
    { id: 'guofeng_jade', name: '竹影青衫', icon: '🎋', rarity: 'supreme', swatch: '#47786e', hex: 0x47786e, trimHex: 0x294a44, desc: '清雅温润的古风竹林墨青长衫' },
    { id: 'guofeng_crimson', name: '锦衣玄红', icon: '🏮', rarity: 'legend', swatch: '#8f2d36', hex: 0x8f2d36, trimHex: 0x42151a, desc: '大气端庄的古风朱砂玄红锦缎' },
    { id: 'totoro_green', name: '龙猫森林翡翠', icon: '🌿', rarity: 'legend', swatch: '#589962', hex: 0x589962, trimHex: 0x3b6e45, desc: '治愈吉卜力森林绿水彩布料' },
    { id: 'sakura_pink', name: '樱花初雪粉', icon: '🌸', rarity: 'legend', swatch: '#f2a4b8', hex: 0xf2a4b8, trimHex: 0xd97c94, desc: '柔和浪漫的春日樱花粉礼装' },
    { id: 'butter', name: '蛋仔奶油黄', icon: '🍋', rarity: 'supreme', swatch: '#f5cb5c', hex: 0xf5cb5c, trimHex: 0xd9a536, desc: '活力满满的蛋仔岛招牌奶黄色' },
    { id: 'berry_rose', name: '莓果丝绒红', icon: '🍷', rarity: 'rare', swatch: '#d65664', hex: 0xd65664, trimHex: 0x9e3642, desc: '童话绘本风格的暖调莓果红' },
    { id: 'lavender_night', name: '星雾薰衣草', icon: '🔮', rarity: 'legend', swatch: '#8b7ec4', hex: 0x8b7ec4, trimHex: 0x5f5296, desc: '温柔梦幻的星雾秘湖薰衣草紫' },
    { id: 'sea_mint', name: '海云台薄荷蓝', icon: '🌊', rarity: 'rare', swatch: '#6cb8b4', hex: 0x6cb8b4, trimHex: 0x458c8a, desc: '清爽海滨微风薄荷天青色' },
    { id: 'caramel_coat', name: '焦糖暖咖', icon: '🧸', rarity: 'rare', swatch: '#b88258', hex: 0xb88258, trimHex: 0x855838, desc: '秋日红枫季的温暖泰迪焦糖色' },
  ],

  back: [
    { id: 'default', name: '原初背饰', icon: '🗡️', rarity: 'classic', desc: '猪将军背银刃巨剑，国王轻装' },
    { id: 'Back_TechPack', name: '机能战术光刃包', icon: '⚡', rarity: 'supreme', desc: '赛博装甲战术包 + 霓虹青光刃太刀' },
    { id: 'Back_ScrollSword', name: '青锋古剑与画卷', icon: '📜', rarity: 'supreme', desc: '朱漆古剑玉首红穗 + 锦缎诗画卷轴' },
    { id: 'Back_PaperUmbrella', name: '烟雨江南油纸伞', icon: '⛱️', rarity: 'legend', desc: '古风斜背红边象牙白竹骨油纸伞' },
    { id: 'Back_AngelWings', name: '天使小羽翼', icon: '🪽', rarity: 'supreme', desc: '蛋仔派对人气背饰！走路会轻轻扑棱' },
    { id: 'Back_BeeWings', name: '元气小蜜蜂翅膀', icon: '🐝', rarity: 'legend', desc: '半透虹彩双翅 + 可爱小蜂蜜罐' },
    { id: 'Back_StarWand', name: '星月魔法杖', icon: '🪄', rarity: 'legend', desc: '斜背发光弯月金星粉红魔法杖' },
    { id: 'Back_GoldenGreatsword', name: '圣金骑士巨剑', icon: '⚔️', rarity: 'supreme', desc: '象牙金刃镶嵌红宝石，国王也能背！' },
    { id: 'none', name: '轻装无背饰', icon: '🍃', rarity: 'classic', desc: '卸下背饰轻松散步' },
  ],

  skin: [
    { id: 'default', name: '原初奶油白', icon: '🐷', rarity: 'classic', swatch: '#faf2ea', hex: null, desc: '经典手绘软糯奶油白绒毛' },
    { id: 'strawberry', name: '草莓奶昔粉', icon: '🩷', rarity: 'legend', swatch: '#ffd6de', hex: 0xffd6de, desc: '蛋仔派对同款粉嫩草莓牛奶肤色' },
    { id: 'egg_yellow', name: '蛋仔奶酪黄', icon: '💛', rarity: 'supreme', swatch: '#ffe9a6', hex: 0xffe9a6, desc: '软萌元气蛋仔经典芝士奶黄' },
    { id: 'mint_milk', name: '薄荷奶绿', icon: '💚', rarity: 'rare', swatch: '#d6f5df', hex: 0xd6f5df, desc: '清新治愈的抹茶薄荷奶油色' },
    { id: 'caramel', name: '焦糖布丁', icon: '🤎', rarity: 'rare', swatch: '#f0cfa8', hex: 0xf0cfa8, desc: '暖呼呼的烤布蕾焦糖奶茶色' },
    { id: 'taro_lilac', name: '芋泥波波紫', icon: '💜', rarity: 'legend', swatch: '#e5d6fa', hex: 0xe5d6fa, desc: '梦幻马卡龙淡芋泥香芋色' },
  ],
};

function defaultLoadout() {
  return { head: 'default', face: 'default', outfit: 'default', back: 'default', skin: 'default' };
}

export class FashionManager {
  constructor(scene, styleManager, queenModel, generalModel) {
    this.scene = scene;
    this.styleManager = styleManager;
    this.models = { queen: queenModel, general: generalModel };
    this.state = {
      queen: defaultLoadout(),
      general: defaultLoadout(),
    };

    // 3D Starlight Confetti Burst pool for Eggy-Party style outfit change celebration!
    this.burstGroup = new THREE.Group();
    this.burstGroup.visible = false;
    this.burstParticles = [];
    const cols = [0xffe066, 0xff9ec2, 0x8ce8ff, 0xa8f0b8, 0xd8b8ff];
    const geo = new THREE.OctahedronGeometry(0.085, 0);
    for (let i = 0; i < 20; i++) {
      const m = new THREE.Mesh(
        geo,
        new THREE.MeshBasicMaterial({ color: cols[i % cols.length], transparent: true, opacity: 1 })
      );
      this.burstGroup.add(m);
      this.burstParticles.push({
        mesh: m,
        vel: new THREE.Vector3(),
        spin: (Math.random() - 0.5) * 10,
      });
    }
    this.burstAge = 99;
    this.burstOrigin = new THREE.Vector3();
    this.burstUp = new THREE.Vector3(0, 1, 0);
    this.scene.add(this.burstGroup);

    this.loadSaved();
    this.applyAll('queen');
    this.applyAll('general');
  }

  loadSaved() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      const validIds = {
        head: new Set(FASHION_CATALOG.head.map((x) => x.id)),
        face: new Set(FASHION_CATALOG.face.map((x) => x.id)),
        outfit: new Set(FASHION_CATALOG.outfit.map((x) => x.id)),
        back: new Set(FASHION_CATALOG.back.map((x) => x.id)),
        skin: new Set(FASHION_CATALOG.skin.map((x) => x.id)),
      };
      for (const cid of ['queen', 'general']) {
        if (parsed && parsed[cid]) {
          const merged = { ...defaultLoadout(), ...parsed[cid] };
          for (const slot of Object.keys(validIds)) {
            if (!validIds[slot].has(merged[slot])) {
              merged[slot] = 'default';
            }
          }
          this.state[cid] = merged;
        }
      }
    } catch {
      // ignore storage errors
    }
  }

  save() {
    if(this.preview)return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // ignore storage errors
    }
  }

  getLoadout(charId) {
    return this.state[charId] || defaultLoadout();
  }

  _clearSocket(socket) {
    while (socket.children.length > 0) {
      const ch = socket.children[0];
      this.styleManager.unregisterSubtree(ch);
      if(ch.userData.tailored){ch.geometry.dispose();ch.material.dispose();}
      socket.remove(ch);
    }
  }

  applySlot(charId, slot, itemId) {
    const model = this.models[charId];
    if (!model || !model.fashionRig) return;
    const { sockets, defaultParts } = model.fashionRig;
    const loadout = this.state[charId];
    loadout[slot] = itemId;

    if (slot === 'head') {
      this._clearSocket(sockets.head);
      if (defaultParts.crown) defaultParts.crown.visible = itemId === 'default';
      if(itemId==='sunvisor'){
        const hat=craft(sockets.head);
        hat.oval(0x126c9e,0,-.163,0,.484,.112,.417);
        hat.oval(0x59dece,0,-.175,.015,.49,.037,.421);
        hat.oval(0x126c9e,0,-.172,.392,.41,.031,.25);
        hat.oval(0xf7f4da,0,-.183,.401,.414,.024,.25);
        hat.oval(0xf7f4da,0,-.111,.383,.041);
        hat.finish().userData.tailored=true;
      } else if (itemId !== 'default' && itemId !== 'none') {
        const mesh = instantiateBlenderAsset('fashion', itemId, this.styleManager, {
          keepOutline: true,
          outlineColor: 0x5c4a45,
          outlineThickness: 0.024,
        });
        if (mesh) sockets.head.add(mesh);
      }
    } else if (slot === 'face') {
      this._clearSocket(sockets.face);
      if (defaultParts.glasses) defaultParts.glasses.visible = itemId === 'default';
      if (itemId !== 'default' && itemId !== 'none') {
        const mesh = instantiateBlenderAsset('fashion', itemId, this.styleManager, {
          keepOutline: false,
        });
        if (mesh) sockets.face.add(mesh);
      }
    } else if (slot === 'back') {
      this._clearSocket(sockets.back);
      if (defaultParts.sword) defaultParts.sword.visible = itemId === 'default';
      if (itemId !== 'default' && itemId !== 'none') {
        const mesh = instantiateBlenderAsset('fashion', itemId, this.styleManager, {
          keepOutline: true,
          outlineColor: 0x5c4a45,
          outlineThickness: 0.022,
        });
        if (mesh) sockets.back.add(mesh);
      }
    } else if (slot === 'outfit') {
      const item = FASHION_CATALOG.outfit.find((x) => x.id === itemId) || FASHION_CATALOG.outfit[0];
      const strip = item.hex !== null;
      const onCourt=item.id==='tennis';
      const cape=model.root.getObjectByName('Queen_CapePivot');
      if(cape)cape.visible=!onCourt;
      if(!model.polo&&onCourt){
        model.polo=group(model.rig.bodyPivot);
        const shirt=craft(model.polo);
        shirt.skirt(0xf5f8f1,.57,.337,.41,.432);
        shirt.skirt(0x217ca6,.394,.403,.414,.043);
        shirt.skirt(0x58dbce,.426,.407,.41,.019);
        for(const s of [-1,1])shirt.box(0x217ca6,s*.085,.733,.347,.17,.06,.03,s*.56);
        shirt.finish();
      }
      if(model.polo)model.polo.visible=onCourt;
      for (const m of defaultParts.outfitMeshes) {
        this.styleManager.tintMesh(m, item.hex, strip);
      }
      for (const m of defaultParts.outfitTrimMeshes) {
        this.styleManager.tintMesh(m, item.trimHex, false);
      }
    } else if (slot === 'skin') {
      const item = FASHION_CATALOG.skin.find((x) => x.id === itemId) || FASHION_CATALOG.skin[0];
      for (const m of defaultParts.furMeshes) {
        this.styleManager.tintMesh(m, item.hex, false);
      }
    }

    this.save();
  }

  applyAll(charId) {
    const ld = this.getLoadout(charId);
    for (const slot of ['head', 'face', 'outfit', 'back', 'skin']) {
      this.applySlot(charId, slot, ld[slot]);
    }
  }

  applySet(charId, setId) {
    const setObj = FASHION_CATALOG.sets.find((s) => s.id === setId);
    if (!setObj) return;
    for (const [slot, val] of Object.entries(setObj.loadout)) {
      this.applySlot(charId, slot, val);
    }
  }

  randomize(charId) {
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)].id;
    this.applySlot(charId, 'head', pick(FASHION_CATALOG.head.filter((x) => x.id !== 'none')));
    this.applySlot(charId, 'face', pick(FASHION_CATALOG.face));
    this.applySlot(charId, 'outfit', pick(FASHION_CATALOG.outfit));
    this.applySlot(charId, 'back', pick(FASHION_CATALOG.back.filter((x) => x.id !== 'none')));
    this.applySlot(charId, 'skin', pick(FASHION_CATALOG.skin));
  }

  reset(charId) {
    this.applySet(charId, 'set_original');
  }

  triggerSparkleBurst(worldPos, upDir) {
    this.burstOrigin.copy(worldPos).addScaledVector(upDir, 0.95);
    this.burstUp.copy(upDir).normalize();
    this.burstAge = 0;
    this.burstGroup.visible = true;

    const ref = Math.abs(this.burstUp.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
    const t1 = new THREE.Vector3().crossVectors(this.burstUp, ref).normalize();
    const t2 = new THREE.Vector3().crossVectors(this.burstUp, t1).normalize();

    for (let i = 0; i < this.burstParticles.length; i++) {
      const p = this.burstParticles[i];
      const a = (i / this.burstParticles.length) * Math.PI * 2 + (Math.random() - 0.5) * 0.3;
      const spd = 1.6 + Math.random() * 1.4;
      const upSpd = 0.8 + Math.random() * 1.5;
      p.vel
        .copy(t1)
        .multiplyScalar(Math.cos(a) * spd)
        .addScaledVector(t2, Math.sin(a) * spd)
        .addScaledVector(this.burstUp, upSpd);
      p.mesh.position.copy(this.burstOrigin);
      p.mesh.scale.setScalar(0.85 + Math.random() * 0.55);
      p.mesh.material.opacity = 1;
    }
  }

  update(dt) {
    if (this.burstAge >= 0.95) {
      this.burstGroup.visible = false;
      return;
    }
    this.burstAge += dt;
    const t = Math.min(1, this.burstAge / 0.95);
    for (const p of this.burstParticles) {
      p.mesh.position.addScaledVector(p.vel, dt);
      p.vel.addScaledVector(this.burstUp, -3.2 * dt); // gentle sparkle gravity
      p.mesh.rotation.x += p.spin * dt;
      p.mesh.rotation.y += p.spin * 0.8 * dt;
      p.mesh.scale.setScalar((1 - t * 0.85) * 1.0);
      p.mesh.material.opacity = 1 - t;
    }
  }
}
