# 猪猪国 v77 开发交接

当前行为以 README 与本节为准。下方保留 v76 交接原文供追溯。v77 为本地版本，静态资源版本号为 77。没有修改远端发布配置。

- `src/main.js` 串联加载、角色、相机和交互。首屏通过分阶段让出主线程更新进度。菜单布局在 `index.html` 与 `journal.css`。关闭的相机和地图设为 inert，避免透明按钮截获点击。
- `src/soundscape.js` 通过已有混音总线生成脚步、草浪、近处雨滴、海浪和车辆声。步距与时间冷却需要同时满足。切换地面不清空冷却。主星与海岛各自调用 mix 和 walk。
- `src/paths.js` 生成路面、灯位、小地图和道路清障使用的中心线。机场线在数组末尾。北桥位置与 `worldObjects.js` 的实际过河轴对齐。
- `src/pacific.js` 管理检票、飞行、越野车与徒步。`tannaRoute.js` 和 `expedition.js` 共用道路与步道。`skyPassage.js` 为跨星飞行和 `atlas.js` 提供双星模型。M 快速航行复用抵达逻辑。
- `src/family.js` 与 `craft.js` 按骨骼合并静态部件。房屋沿用原有室内和碰撞系统。
- `src/courtSite.js` 对球场区域按相切平面整地。`tennis.js` 复用两位主角，临时换装时抑制写入本地存档，离场时恢复。球场玩法为定时回击练习，自动横向跑位，尚无完整比赛规则。
- 天气、时段和主星绘本光照沿用原方案。主星在持续低帧率时降低像素比。大场景仍有掉帧，首次进入新场景时可能有编译停顿。可在网址加 `?perf=1` 查看帧率。
- 本地用 Node.js 24 执行 `node tests/routes.mjs`。浏览器验证过主星、相机、菜单、奇迹弹窗、家人对话、换装恢复、手动和自动回球、乘车拖动、两种跨星方式、越野车及上山。未做手机真机、长时间稳定性和线上部署测试。

---

# 猪猪国 v76 交接文档（Agent Handoff）

本文档同步记录截至 **v76** 已完成的全部功能、架构改动、性能与美术基线，以及后续接手 Agent 的注意事项与待探索方向。

---

## 一、已完成清单（相对 v73 交接待办 100% 落地 + 额外完成性能与美术升级）

### 1. v73 交接的 6 项核心待办（全部已完成并实测通过）
- [x] **NPC 注视与转身**：新增 `src/npcGaze.js`（`createNpcGazeController`），实现进入/退出距离滞回、先转头后转身的角度滞回与角速度上限。已接入主星全部 NPC（鼠鼠大厨、奶娃、小火车售票员、4 只草原小猫、国际机场售票员）及塔那岛白草机场售票员。
- [x] **延长跑道**：`src/airfield.js` 与 `src/terminal.js` 跑道统一延至 `26` 单位（`z ∈ [-12, +14]`），新增联络滑行道、双端钢琴键入口线、`18`/`36` 编号、瞄准标、边灯及绿/红端灯，两端已验证无小火车高架或树林干涉。
- [x] **3A 连续验票与登机演出**：`src/terminal.js` 增设 3D 双人机票、木柄印章、印泥盒与星光粒子；`src/pacific.js` 与 `pacific.css` 改为停靠式登机牌 HUD，完整串联「领票展示 → 递票接票 → 核验扫视 → 蘸墨盖章 → 结伴穿过停机坪登机」，保留触屏、取消与跳过。
- [x] **扩建塔那岛 & White Grass Ocean Resort**：`src/tanna.js` 扩大岛屿半径至 `34`（`yasur.js` 火山中心移至 `z = -9.0`），拓宽东西沙滩，西侧海湾建成参考 White Grass Ocean Resort 的 4 座茅草顶 *Bures*、双层主亭、流动波光泳池、木栈道及可行走珊瑚礁栈桥与系泊独木舟；同步更新碰撞边界（`isWalkable`）、区域识别（`getTannaZone`）、全景视角与「海滨酒店」导航。
- [x] **火山平滑行走**：`src/tanna.js` 将视觉细沟/碎石（`terrain`）与平滑宏观可行走高度（`walkTerrain` / `smoothWalkHeight` 五点采样）分离；`src/pacific.js` 加入双猪平滑脚底高度与防穿地保底、平滑跟随转向，以及第三人称镜头独立垂直阻尼与中点防穿坡。
- [x] **飞机朝向与返程转场**：取消塔那岛落地末段原地 180° 掉头；去程机头始终朝向亚苏尔火山（`-Z`, `rotation.y = Math.PI`）停放；返程在登机动画尾声通过 `#fadeAir` 暖色转场自然切至跑道北端朝 `+Z` 起飞方向。

### 2. 渲染与 CPU 性能优化（v75）
- 移除 `src/modelLoader.js`（玻璃）与 `src/skyCat.js` 的 `transmission` 属性，消除 Three.js 全场景双倍重绘通道。
- `src/modelLoader.js` 导出 `batchStaticGroup(rootGroup, targetParent, styleManager, splitOctants)`，已对主星静态植物、樱花/垂柳树干、小屋墙体与屋顶、4 座拱桥、43 块踏脚石、路灯长椅、24 朵云、地标、小火车桥墩/站台/胶囊车厢以及塔那岛白草度假酒店做静态合批；全星约 150 片樱花花瓣合并为 1 个 `InstancedMesh`。
- `src/grass.js` 拆分为 32 个带包围球的视锥剔除分区（4 纬带 × 8 经区）+ 顶点背面/远距剔除。
- `src/main.js` 实行角色跟随紧凑阴影视锥（正常 `±21`、`1024×1024 PCFShadowMap`；按 `M` 全景切回 `±42`）；`src/planet.js`（细分 `80`）与 `src/tanna.js`（`200×200`）关闭地形自投射阴影；`src/riverbank.js` 关闭河卵石/芦苇投射阴影；`src/worldObjects.js` 合并 5 个奇观点光源为 1 个 `sharedWonderLight` 并移除小屋冗余室内点光源。
- `style.css` / `pacific.css` 移除全屏 SVG `mix-blend-mode` 和常驻 HUD 实时 `backdrop-filter`；`src/minimap.js` 仅在移动时限频 ~22Hz 重绘地形底图；`src/characters.js` 静止时披风顶点上传降至 30Hz。
- 访问 `/?perf=1` 可随时显示实时 `FPS / Calls / Tris / DPR` 监控条（常规访问零开销）。

### 3. 对标《SEASON: A letter to the future》的绘本 PBR、冷暖光与胶片相机（v76）
- `src/textures.js`：`derivePBRMapsFromTexture()` 自动为 12 套手绘贴图派生像素对齐的 `normalMap` / `roughnessMap` / `metalnessMap`；`createStorybookEnvMap()` 生成暖杏金 + 薰衣草天光 PMREM 环境贴图（接入主星与塔那岛）。
- `src/lighting.js`：`updateWash()` 按角色实际球面天顶（`localUp`）动态计算当地上空主光与对向冷薰衣草辅光（解决南半球机场光源穿地问题），同步衰减 `scene.environmentIntensity`（解决夜晚航站楼过亮与人物死暗割裂），提升阴影通透度（`shadowBand`），并在 `src/terminal.js` 增加夜间机场广场暖灯。
- `src/cameraEffects.js`：新增动态 FOV 呼吸、暖杏金太阳晕光、电影遮幅黑边及 **`C` 键 / `📷 相机` 季节胶片相机模式**（`35mm/50mm/85mm` 变焦、5 套《SEASON》实时胶片滤镜、拍立得明信片合成与下载，主星与塔那岛均支持）。

---

## 二、关键约束与接手注意事项

1. **缓存版本号**：所有 `.js` 与 `.css` 引用目前统一为 `?v=76`（`.glb` 保持 `?v=68` / `?v=73` 避免重复下载大模型）。后续修改模块并推送 GitHub Pages 时，请同步递增对应 `?v=` 且确保同一模块在所有文件里的 import 路径完全一致，避免 ES Module 重复实例化。
2. **静态合批规则**：`batchStaticGroup` 会跳过任何祖先含 `userData.__noBatch = true`、材质名以 `Emissive_` 开头、或带 `outlineMesh` 的网格。若后续给建筑/树木新增动态旋转或可见性切换部件，请先标 `obj.userData.__noBatch = true`。
3. **球面坐标系与光照**：主星是半径 `33` 的球体，机场位于南半球 `hub = (0.40149, -0.5125, -0.75905)`。任何涉及方向光、阴影、镜头或 NPC 朝向的逻辑，切勿假设世界 `+Y` 恒为向上，务必以角色当地天顶或局部父节点坐标系为准。
4. **Blender 源文件**：`source-art/Pacific.blend` 为运行资产原点布局（部件重叠为预期）；`source-art/Piggy-Air.blend` 为分开展示编辑布局，切勿直接覆盖 `assets/models/pacific.glb`。
5. **未开通范围**：自由女神像位置未动；B 口（美国）与 C 口（澳洲）仍保持「筹备中」。

---

## 三、复测基线（已在 v76 实测 0 控制台/WebGL 报错）

- **主星晨光绿野**：`Calls ~718 | Tris ~706k`，昼/昏/夜/晨角色与建筑明暗统一。
- **主星国际机场（南半球）**：`Calls ~469 | Tris ~549k`，星夜（23:02）下暖广场灯与冷星空对比自然，三只小猪清晰柔和。
- **塔那岛（白草机场 / 白草海滨酒店 / 亚苏尔火山）**：`Calls ~154–251 | Tris ~244–299k`，浏览器实测稳定 70–90+ FPS。
- **相机模式（`C` 键）**：主星与塔那岛均验证过焦段切换、5 款滤镜、隐藏 HUD、生成并下载明信片及退出恢复。

---

## 四、后续可选扩展方向

- 若进一步降低主星 Draw Call，可对角色静态子部件（同一 pivot 下非布料/非换装切换的零件）做局部合并，或把远景树木改为 `InstancedMesh`。
- 可在「季节胶片相机」基础上扩展相册/旅行手账（把拍摄的明信片暂存到内存或 IndexedDB 供翻阅），进一步呼应《SEASON》的记忆收集体验。
- B 口（美国）与 C 口（澳洲）新航线扩展。
