# 猪猪国 · 南太平洋航线

本地 v73，基于 GitHub main 的 fe7316f。运行环境为支持 WebGL 2 的现代浏览器。游戏本身是静态站点。使用 HTTP 服务打开，直接双击 index.html 会受到浏览器模块加载限制。

## 运行

Windows 已安装 Node.js 时，双击「启动猪猪国.cmd」。也可以在本目录运行 node local.cjs，然后打开 http://127.0.0.1:18773/ 。关闭终端可停止本地服务。

## 往返旅程

1. 在左下角地图选择「猪猪国国际机场」，或从右上角导览前往机场。机场位于南半球，约东经 153°、南纬 24°。
2. 到柜台按 E 或点击检票提示，领取双人票，交给售票员检票，确认登机。美国、澳洲登机口尚未开放。
3. 起飞后可观看约 14 秒的飞行动画。Esc 或右下角按钮可跳过。
4. 塔那岛使用 WASD、方向键或屏幕摇杆移动，Shift 加速，拖动画面环视。M 或「全景」切换小星球视角。顶部按钮可前往火山口、灰原、黑沙海岸和白草机场。
5. 在火山口按 E 回忆旅行。在白草机场找售票员按 E 办理返程，回到猪猪国。当前航班状态不跨刷新保存。

## 工程

- src/airfield.js 提供主星跑道平面及周围地形过渡，供地形、草木、地图和角色共用。
- src/terminal.js 布置两座机场，加载 assets/models/pacific.glb 中的 Terminal、Outpost、Otter 和 Rotor。售票员沿用游戏人物系统。
- src/pacific.js 管理验票、航程、双人移动、镜头及返程。岛上使用独立场景，主星模拟暂停。岛上目前为固定暖色光照，不同步主星的天气、其他交通和换装菜单。
- src/tanna.js 负责地表、海洋和植被，src/yasur.js 负责喷口、烟气和火山弹。地形参考实景并为游戏压缩距离。飞行中途的星球为远景模型。
- Blender 展示文件单独提供，模型按视图排开。运行时 GLB 使用各部件的局部原点，请勿把展示文件直接覆盖为运行资产。

## 参考

- [瓦努阿图旅游局 · 塔那岛](https://www.vanuatu.travel/en/about-vanuatu/provinces/tafea/tanna/guide-to-tanna)
- [Smithsonian · Yasur](https://volcano.si.edu/volcano.cfm?vn=257100)
- [White Grass · 航班机型](https://www.whitegrasstanna.com/getting-to-tanna)
- [UNDP · 塔那岛自然环境](https://www.undp.org/sites/g/files/zskgke326/files/2025-08/undp-pacific-last-nautical-mile-paper-2025.pdf)

[下一轮开发交接与 Blender 源文件说明](HANDOFF.md)
