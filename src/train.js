import { installWash } from './lighting.js?v=75';
import * as THREE from '../vendor/three.module.min.js';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
import {
  WATER_R,
  PLANET_BASE_R,
  sampleTerrain,
  getTerrainRadius,
} from './planet.js?v=75';
import { createGlowSpriteTexture } from './textures.js?v=75';
import { registerClearing } from './paths.js?v=75';
import { createTicketPiggy } from './characters.js?v=75';
import { createNpcGazeController } from './npcGaze.js?v=75';
import { instantiateBlenderAsset, batchStaticGroup } from './modelLoader.js?v=75';

/**
 * 360° Elevated Busan Haeundae Sky Capsule Train (釜山海云台天空胶囊小火车)
 * - 3 iconic retro pastel capsule colors continuously circling 360° around the planet:
 *     薄荷绿 (Mint Green), 珊瑚红 (Coral Red), 奶油黄 (Butter Yellow)
 * - Scenic Outdoor Boarding Station relocated into a wide-open wildflower meadow (away from Piggy Home!)
 *   staffed by an adorable Ticket-Seller Piggy (售票员猪猪) inside a charming pastel ticket booth!
 * - Exposes `isNearTrack(dir, clearanceWorld)` so ZERO trees ever spawn clipping the elevated track!
 */

const POD_COLORS = [
  { name: '薄荷绿', hex: 0x73b88b, css: '#73b88b' },
  { name: '珊瑚红', hex: 0xe3665e, css: '#e3665e' },
  { name: '奶油黄', hex: 0xf4ca59, css: '#f4ca59' },
];

function makeSkyCapsulePod(styleManager, colorHex, glowTex) {
  const pod = new THREE.Group();
  const floorY = 0.34;

  // Sculpted Blender 5.3.1 Busan Haeundae Sky Capsule (hollow rounded cabin, 2 vintage tufted armchairs,
  // oak window café table with teacups & flower vase, chrome-ringed headlights & flanged wheels!)
  const model = instantiateBlenderAsset('trainClouds', 'Train_Capsule', styleManager, {
    colorOverrides: { Capsule_Body: colorHex },
  });
  if (model) pod.add(model);

  const headBulbs = [];
  let cabinBulb = null;
  pod.traverse((obj) => {
    if (!obj.isMesh) return;
    if (obj.name.startsWith('Cap_HeadBulb')) {
      obj.userData.__noBatch = true;
      headBulbs.push(obj);
    }
    if (obj.name === 'Cap_CabinLamp') {
      obj.userData.__noBatch = true;
      cabinBulb = obj;
    }
  });
  batchStaticGroup(pod, pod, styleManager, false);
  if (!cabinBulb) {
    cabinBulb = { material: { emissiveIntensity: 0.8 } };
  }

  const cabinHaloMat = new THREE.SpriteMaterial({
    map: glowTex,
    transparent: true,
    opacity: 0.10,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const cabinHalo = new THREE.Sprite(cabinHaloMat);
  // Positioned cleanly up at the ceiling pendant lamp (well above both piggies' faces so ZERO face blowout!)
  cabinHalo.position.set(0, 2.22, 0);
  cabinHalo.scale.setScalar(0.92);
  pod.add(cabinHalo);

  // Piggies sit cleanly ON TOP of the two individual plush armchair cushions (y = floorY + 0.36 = 0.70)!
  const seatQueen = new THREE.Object3D();
  seatQueen.position.set(-0.56, floorY + 0.36, -0.26);
  seatQueen.rotation.y = 0;
  pod.add(seatQueen);

  const seatGeneral = new THREE.Object3D();
  seatGeneral.position.set(0.56, floorY + 0.36, -0.26);
  seatGeneral.rotation.y = 0;
  pod.add(seatGeneral);

  return {
    group: pod,
    seatQueen,
    seatGeneral,
    headBulbs,
    cabinBulb,
    cabinHalo,
  };
}

/**
 * Outdoor Busan Sky Capsule Sightseeing Station + Charming Ticket Booth staffed by 售票员猪猪!
 */
function makeSkyStationWithTicketBooth(styleManager, glowTex, trackHeightAboveGround) {
  const g = new THREE.Group();
  const deckH = Math.max(2.6, trackHeightAboveGround - 0.15);

  const platD = 2.65;
  // Deeply anchored cobblestone-masonry platform piers reaching -2.4 below y=0 so ZERO piers ever hover on slopes!
  for (const sx of [-2.2, 0, 2.2]) {
    for (const sz of [-1.0, 1.0]) {
      const colH = deckH + 2.6;
      const col = styleManager.makeMesh(
        new THREE.CylinderGeometry(0.15, 0.20, colH, 10),
        { color: 0xe6dcc8, customMap: styleManager.stoneMasonryMap }
      );
      col.position.set(sx, deckH - colH * 0.5, sz);
      g.add(col);
    }
  }

  // Sculpted Blender 5.3.1 Seaside Station Deck, Sky-Blue Balustrade, Waiting Bench & Butter-Yellow Canopy!
  const canopyModel = instantiateBlenderAsset('trainClouds', 'Train_StationCanopy', styleManager);
  if (canopyModel) {
    canopyModel.position.y = deckH;
    g.add(canopyModel);
  }

  // Welcoming wooden staircase positioned cleanly on the RIGHT side (x = +1.55) with stepped solid under-stair
  // masonry/timber risers (ZERO protruding box, ZERO floating steps!) + twin pastel coastal handrails!
  const stepCount = 9;
  const stairLen = 3.2;
  const stairPad = styleManager.makeMesh(
    new THREE.BoxGeometry(1.78, 2.6, 3.68),
    { color: 0xb2ada4, customMap: styleManager.stoneMasonryMap }
  );
  stairPad.position.set(1.55, -1.24, platD * 0.5 + stairLen * 0.54);
  g.add(stairPad);

  for (let i = 0; i < stepCount; i++) {
    const frac = i / (stepCount - 1);
    const sy = THREE.MathUtils.lerp(deckH - 0.16, 0.18, frac);
    const sz = platD * 0.5 + 0.25 + frac * stairLen;
    // Solid hand-painted oak wooden step tread
    const step = styleManager.makeMesh(
      new THREE.BoxGeometry(1.58, 0.16, 0.44),
      { color: i % 2 === 0 ? 0xc69666 : 0xb68454, customMap: styleManager.woodPlankMap }
    );
    step.position.set(1.55, sy, sz);
    g.add(step);

    // Clean fitted timber riser column directly underneath each tread down to stone plinth (y = 0.0)
    const riserH = Math.max(0.18, sy - 0.04);
    const riser = styleManager.makeMesh(
      new THREE.BoxGeometry(1.42, riserH, 0.40),
      { color: 0x997350, customMap: styleManager.woodPlankMap }
    );
    riser.position.set(1.55, riserH * 0.5, sz);
    g.add(riser);
  }
  // Twin sloped coastal sky-blue stair handrails flanking the steps cleanly
  const topZ = platD * 0.5 + 0.25;
  const botZ = platD * 0.5 + 0.25 + stairLen;
  const railSpan = Math.hypot(stairLen, deckH - 0.34);
  const railPitch = Math.atan2(deckH - 0.34, stairLen);
  for (const sx of [1.55 - 0.74, 1.55 + 0.74]) {
    const railBar = styleManager.makeMesh(
      new THREE.BoxGeometry(0.08, 0.08, railSpan + 0.25),
      { color: 0x62a9d9, useGrain: false }
    );
    railBar.position.set(sx, (deckH - 0.16 + 0.18) * 0.5 + 0.76, (topZ + botZ) * 0.5);
    railBar.rotation.x = railPitch;
    g.add(railBar);
    for (const [pz, py] of [[topZ + 0.15, deckH - 0.26], [(topZ + botZ) * 0.5, deckH * 0.5], [botZ - 0.05, 0.22]]) {
      const post = styleManager.makeMesh(
        new THREE.CylinderGeometry(0.042, 0.045, 0.78, 6),
        { color: 0xfbf4e4, useGrain: false }
      );
      post.position.set(sx, py + 0.38, pz);
      g.add(post);
    }
  }

  // --- SCULPTED BLENDER 5.3.1 FAIRYTALE OUTDOOR TICKET BOOTH (售票亭) cleanly separated on the LEFT (x = -1.95) ---
  const booth = new THREE.Group();
  booth.position.set(-1.95, 0, platD * 0.5 + 1.75);

  const boothModel = instantiateBlenderAsset('trainClouds', 'Train_TicketBooth', styleManager);
  if (boothModel) booth.add(boothModel);

  // Place adorable Blender-sculpted Ticket-Seller Piggy cleanly behind the mint ticket counter facing arriving guests (+Z)!
  const ticketPiggy = createTicketPiggy(styleManager);
  ticketPiggy.root.position.set(0, 0.24, 0.05);
  ticketPiggy.root.rotation.y = 0;
  booth.add(ticketPiggy.root);
  const ticketGaze = createNpcGazeController({
    baseYaw: 0,
    engageDist: 7.4,
    disengageDist: 9.2,
    maxHeadYaw: 0.66,
    bodyStartYaw: 0.38,
    bodyStopYaw: 0.09,
    maxBodyOffset: 1.08,
    eyeHeight: 1.05,
  });

  const lampBulb = booth.getObjectByName('TB_Lantern') || { material: { emissiveIntensity: 0.7 } };
  if (lampBulb.userData) lampBulb.userData.__noBatch = true;
  ticketPiggy.root.userData.__noBatch = true;

  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  halo.position.set(0, 2.22, 0.92);
  halo.scale.setScalar(1.35);
  booth.add(halo);

  g.add(booth);
  batchStaticGroup(g, g, styleManager, false);

  return { group: g, lampBulb, halo, ticketPiggy, ticketGaze, deckH, platW: 5.5, platD };
}

export function buildSkyCapsuleTrain(scene, styleManager, colliders = []) {
  const glowTex = createGlowSpriteTexture('#fff9e0', '#ffd073', '#ff8c3a');

  // Wide-open scenic 360° great circle sweeping across outdoor meadows & creek valleys —
  // 10+ units clear of Piggy Home, 12.5+ units clear of Kelvin Grove turbines, 19+ units clear of Observatory!
  const planeNormal = new THREE.Vector3(-0.12, -0.52, 0.846).normalize();
  const seedOutdoorStation = new THREE.Vector3(-0.42, 0.76, 0.49).normalize();
  const basisU = seedOutdoorStation
    .clone()
    .addScaledVector(planeNormal, -seedOutdoorStation.dot(planeNormal))
    .normalize();
  const basisV = new THREE.Vector3().crossVectors(planeNormal, basisU).normalize();

  const SAMPLE_N = 128;
  const trackDirs = [];
  const rawRadii = new Float32Array(SAMPLE_N);

  for (let i = 0; i < SAMPLE_N; i++) {
    const theta = (i / SAMPLE_N) * Math.PI * 2;
    const d = basisU
      .clone()
      .multiplyScalar(Math.cos(theta))
      .addScaledVector(basisV, Math.sin(theta))
      .normalize();
    trackDirs.push(d);
    const groundR = Math.max(getTerrainRadius(d), WATER_R);
    rawRadii[i] = groundR + 4.2;
  }

  // Silky smooth viaduct elevation profile
  const smoothRadii = new Float32Array(rawRadii);
  const tmpRadii = new Float32Array(SAMPLE_N);
  for (let pass = 0; pass < 8; pass++) {
    for (let i = 0; i < SAMPLE_N; i++) {
      const prev = smoothRadii[(i - 1 + SAMPLE_N) % SAMPLE_N];
      const cur = smoothRadii[i];
      const next = smoothRadii[(i + 1) % SAMPLE_N];
      tmpRadii[i] = prev * 0.25 + cur * 0.5 + next * 0.25;
    }
    for (let i = 0; i < SAMPLE_N; i++) {
      const minClear = Math.max(getTerrainRadius(trackDirs[i]), WATER_R) + 3.2;
      smoothRadii[i] = Math.max(tmpRadii[i], minClear);
    }
  }

  function sampleTrack(theta) {
    const normT = (((theta % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2);
    const fIdx = normT * SAMPLE_N;
    const i0 = Math.floor(fIdx) % SAMPLE_N;
    const i1 = (i0 + 1) % SAMPLE_N;
    const frac = fIdx - Math.floor(fIdx);

    const dir = basisU
      .clone()
      .multiplyScalar(Math.cos(theta))
      .addScaledVector(basisV, Math.sin(theta))
      .normalize();
    const r = THREE.MathUtils.lerp(smoothRadii[i0], smoothRadii[i1], frac);
    const pos = dir.clone().multiplyScalar(r);

    const forward = basisU
      .clone()
      .multiplyScalar(-Math.sin(theta))
      .addScaledVector(basisV, Math.cos(theta))
      .normalize();
    const side = new THREE.Vector3().crossVectors(forward, dir).normalize();
    return { dir, r, pos, forward, up: dir, side };
  }

  const trackGroup = new THREE.Group();

  // 1. Continuous elevated pastel cream-stone viaduct girder + twin rails
  const beamPts = [];
  const leftRailPts = [];
  const rightRailPts = [];
  for (let i = 0; i < SAMPLE_N; i++) {
    const s = sampleTrack((i / SAMPLE_N) * Math.PI * 2);
    beamPts.push(s.pos.clone().addScaledVector(s.up, -0.30));
    leftRailPts.push(s.pos.clone().addScaledVector(s.side, -0.45));
    rightRailPts.push(s.pos.clone().addScaledVector(s.side, 0.45));
  }

  const beamMesh = styleManager.makeMesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(beamPts, true), SAMPLE_N * 2, 0.26, 8, true),
    { color: 0xeae1d2, customMap: styleManager.plasterStuccoMap }
  );
  trackGroup.add(beamMesh);

  for (const rPts of [leftRailPts, rightRailPts]) {
    const railMesh = styleManager.makeMesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rPts, true), SAMPLE_N * 2, 0.065, 6, true),
      { color: 0x6f6058, customMap: styleManager.brushedMetalMap, specStrength: 0.30 }
    );
    trackGroup.add(railMesh);
  }

  // Hand-painted oak wooden railway ties (single InstancedMesh draw call!)
  const tieCount = 128;
  const tieInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.18, 0.08, 1.22),
    installWash(new THREE.MeshToonMaterial({
      color: 0x946b4b,
      map: styleManager.woodPlankMap,
      gradientMap: styleManager.gradientMap,
    })),
    tieCount
  );
  const dummy = new THREE.Object3D();
  const basisMat = new THREE.Matrix4();
  for (let i = 0; i < tieCount; i++) {
    const s = sampleTrack((i / tieCount) * Math.PI * 2);
    dummy.position.copy(s.pos).addScaledVector(s.up, -0.05);
    basisMat.makeBasis(s.forward, s.up, s.side);
    dummy.quaternion.setFromRotationMatrix(basisMat);
    dummy.updateMatrix();
    tieInst.setMatrixAt(i, dummy.matrix);
  }
  tieInst.instanceMatrix.needsUpdate = true;
  trackGroup.add(tieInst);

  // 2. 30 Slender hand-dressed cream-stone viaduct support pillars (batched into 2 draw calls instead of 60!)
  const pillarCount = 30;
  const pillarGeos = [];
  const capGeos = [];
  const upVec = new THREE.Vector3(0, 1, 0);
  const pMat4 = new THREE.Matrix4();
  const pPos = new THREE.Vector3();
  const pQuat = new THREE.Quaternion();
  const pScale = new THREE.Vector3(1, 1, 1);

  for (let i = 0; i < pillarCount; i++) {
    const theta = (i / pillarCount) * Math.PI * 2;
    const s = sampleTrack(theta);
    const groundR = getTerrainRadius(s.dir);
    const topR = s.r - 0.34;
    const botR = groundR - 1.3;
    const h = Math.max(1.2, topR - botR);

    const pg = new THREE.CylinderGeometry(0.22, 0.30, h, 9).toNonIndexed();
    pPos.copy(s.dir).multiplyScalar(botR + h * 0.5);
    pQuat.setFromUnitVectors(upVec, s.dir);
    pMat4.compose(pPos, pQuat, pScale);
    pg.applyMatrix4(pMat4);
    pillarGeos.push(pg);

    const cg = new THREE.BoxGeometry(0.55, 0.24, 1.15).toNonIndexed();
    pPos.copy(s.dir).multiplyScalar(topR - 0.06);
    basisMat.makeBasis(s.forward, s.up, s.side);
    pQuat.setFromRotationMatrix(basisMat);
    pMat4.compose(pPos, pQuat, pScale);
    cg.applyMatrix4(pMat4);
    capGeos.push(cg);

    colliders.push({ dir: s.dir.clone(), radius: 0.34, label: 'train_pillar' });
    if (!sampleTerrain(s.dir).isWater) {
      registerClearing(s.dir, 0.022);
    }
  }

  const mergedPillars = mergeGeometries(pillarGeos, false);
  for (const g of pillarGeos) g.dispose();
  if (mergedPillars) {
    trackGroup.add(styleManager.makeMesh(mergedPillars, { color: 0xe6dcc8, customMap: styleManager.stoneMasonryMap }));
  }
  const mergedCaps = mergeGeometries(capGeos, false);
  for (const g of capGeos) g.dispose();
  if (mergedCaps) {
    trackGroup.add(styleManager.makeMesh(mergedCaps, { color: 0xd9ceba, customMap: styleManager.stoneMasonryMap }));
  }

  scene.add(trackGroup);

  // 3. Outdoor Busan Sky Capsule Sightseeing Station placed on an open gentle countryside ridge (theta = 0.34,
  //    27m from Piggy Home, 24m from Spawn, 16m clear of Kelvin Grove Windmills — ZERO overlap!)
  const stSample = sampleTrack(0.34);
  const stationDir = stSample.dir
    .clone()
    .addScaledVector(stSample.side, 2.55 / PLANET_BASE_R)
    .normalize();
  const stationGroundR = getTerrainRadius(stationDir);
  const trackHeightAboveStation = stSample.r - stationGroundR;
  const station = makeSkyStationWithTicketBooth(styleManager, glowTex, trackHeightAboveStation);

  const stUp = stationDir.clone();
  const stX = stSample.forward.clone().sub(stUp.clone().multiplyScalar(stSample.forward.dot(stUp))).normalize();
  const stZ = new THREE.Vector3().crossVectors(stX, stUp).normalize();
  if (stZ.dot(stSample.side) < 0) {
    stZ.negate();
    stX.negate();
  }
  const stMat = new THREE.Matrix4().makeBasis(stX, stUp, stZ);
  station.group.position.copy(stUp).multiplyScalar(stationGroundR - 0.04);
  station.group.quaternion.setFromRotationMatrix(stMat);
  scene.add(station.group);

  registerClearing(stationDir, 0.125);
  // Solid collider ONLY on the Ticket Booth (left) — staircase & upper deck are 100% walkable via stationWalkable!
  const boothColliderDir = stationDir
    .clone()
    .addScaledVector(stX, -1.95 / PLANET_BASE_R)
    .addScaledVector(stZ, 3.05 / PLANET_BASE_R)
    .normalize();
  colliders.push({ dir: boothColliderDir, radius: 1.25, label: 'ticket_booth' });

  const stationWalkable = {
    dir: stationDir.clone(),
    originPos: station.group.position.clone(),
    invQuat: station.group.quaternion.clone().invert(),
    groundR: stationGroundR - 0.04,
    deckH: station.deckH,
    platHalfW: station.platW * 0.5,
    platHalfD: station.platD * 0.5,
    stairX: 1.55,
    stairHalfW: 0.88,
    stairTopZ: station.platD * 0.5 + 0.12,
    stairBotZ: station.platD * 0.5 + 3.68,
  };

  // Boarding & ticket-buying spot right in front of the ticket booth & staircase!
  const boardSpotDir = stationDir
    .clone()
    .addScaledVector(stZ, 4.3 / PLANET_BASE_R)
    .normalize();
  registerClearing(boardSpotDir, 0.075);

  const TICKET_LINES = [
    '“呜——咔嚓咔嚓！薄荷绿、珊瑚红、奶油黄三色天空胶囊正在环游星球，随时可以检票上车哦！”',
    '“两位贵宾今天想坐哪一节呢？靠窗的独立小扶手椅和小茶桌我都擦得亮晶晶啦～”',
    '“售票员小贴士：黄昏时分坐小火车看晚霞，车厢顶灯亮起来最浪漫啦！”',
    '“欢迎光临野外天空胶囊车站！车窗外能看到 Kelvin Grove 风车、小溪和散步的小猫哦！”',
    '“叮咚～请各位乘客保管好随身王冠和巨剑，按 E 就能并排坐进小火车环游一圈！”',
    '“本次列车开往‘微风、云朵与所有温柔的地方’，全程免费，欢迎两位随时登车～”',
    '“刚才薄荷绿号经过樱花树时，车顶还落了好几片粉色花瓣呢，浪漫极啦！”',
    '“小火车摇摇晃晃的节奏最适合发呆啦，车厢小桌上还摆着温热的花果茶哦～”',
    '“听说海云台的风吹到猪猪国后变得更软啦，坐上胶囊列车就能把整片草坡尽收眼底！”',
    '“夜班星光专列也照常发车哦！从高架轨道上看满天繁星和地面暖灯，像在银河里航行呢。”',
    '“走累了别客气，上来歇歇小短腿吧～我们绕着星球慢慢晃一圈，想去哪站随时下车！”',
    '“叮咚！今日天气宜乘车、宜看云、宜和最喜欢的小猪并排靠窗数星星～”',
  ];
  let ticketLineIdx = 0;
  let ambientChatterTimer = 8.0;

  const ticketPiggyInfo = {
    model: station.ticketPiggy,
    dir: stationDir.clone(),
    isGreeting: false,
    onChatter: null,
    nextLine() {
      const line = TICKET_LINES[ticketLineIdx % TICKET_LINES.length];
      ticketLineIdx += 1;
      return line;
    },
    getHeadWorldPos(target = new THREE.Vector3()) {
      station.ticketPiggy.root.getWorldPosition(target);
      return target.addScaledVector(stationDir, 1.72);
    },
  };

  // 4. Spawn 3 Iconic Pastel Busan Sky Capsules (薄荷绿 / 珊瑚红 / 奶油黄), evenly spaced 120° apart!
  const pods = POD_COLORS.map((col, idx) => {
    const podObj = makeSkyCapsulePod(styleManager, col.hex, glowTex);
    scene.add(podObj.group);
    return {
      ...podObj,
      index: idx,
      nameZh: col.name,
      cssColor: col.css,
      theta: (idx / POD_COLORS.length) * Math.PI * 2,
      dir: new THREE.Vector3(),
      forward: new THREE.Vector3(),
      up: new THREE.Vector3(),
      side: new THREE.Vector3(),
    };
  });

  const podSpeed = 0.062; // Always smoothly circulating whether riding or watching from the ground!
  let isRiding = false;
  let activePodIndex = 0;

  function syncPodPose(pod, elapsed) {
    const s = sampleTrack(pod.theta);
    // Keep the beloved cozy rail sway!
    const sway = Math.sin(elapsed * 3.4 + pod.index * 2.1) * 0.018;
    pod.group.position.copy(s.pos).addScaledVector(s.up, 0.04);
    basisMat.makeBasis(s.forward, s.up, s.side);
    pod.group.quaternion.setFromRotationMatrix(basisMat);
    pod.group.rotateX(sway);

    pod.dir.copy(s.dir);
    pod.forward.copy(s.forward);
    pod.up.copy(s.up);
    pod.side.copy(s.side);
  }

  pods.forEach((p) => syncPodPose(p, 0));

  function findBestPodIndex(nearDir) {
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < pods.length; i++) {
      const d = pods[i].dir.distanceTo(nearDir);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  function findSafeDisembarkDir(pod) {
    const offsets = [
      [0, -4.2],
      [0, 4.2],
      [2.6, -4.6],
      [-2.6, 4.6],
      [4.5, -3.6],
    ];
    for (const [fx, sz] of offsets) {
      const candidate = pod.dir
        .clone()
        .addScaledVector(pod.forward, fx / PLANET_BASE_R)
        .addScaledVector(pod.side, sz / PLANET_BASE_R)
        .normalize();
      // Never disembark underneath the elevated wooden station platform deck!
      if (candidate.distanceTo(stationDir) * PLANET_BASE_R < 4.8) continue;
      const t = sampleTerrain(candidate);
      if (!t.isWater && t.radius > WATER_R + 0.18) {
        return candidate;
      }
    }
    return boardSpotDir.clone();
  }

  /**
   * Strict clearance test against the entire 360° elevated viaduct corridor & outdoor station!
   * Used by worldObjects.js so ZERO trees or canopies ever clip the elevated Sky Capsule track!
   */
  function isNearTrack(dir, clearanceWorld = 6.8) {
    // Wide scenic viaduct corridor clearance so ZERO tall tree canopies ever brush passing capsules!
    const bandAng = clearanceWorld / PLANET_BASE_R;
    if (Math.abs(dir.dot(planeNormal)) < bandAng) return true;
    // Also clear wide outdoor plaza around the station & ticket booth!
    if (dir.distanceTo(stationDir) < 8.5 / PLANET_BASE_R) return true;
    if (dir.distanceTo(boardSpotDir) < 6.0 / PLANET_BASE_R) return true;
    return false;
  }

  return {
    stationDir,
    boardSpotDir,
    stationWalkable,
    ticketPiggyInfo,
    pods,
    isNearTrack,
    get isRiding() {
      return isRiding;
    },
    get activePod() {
      return pods[activePodIndex];
    },
    boardTrain(nearDir) {
      activePodIndex = findBestPodIndex(nearDir || stationDir);
      isRiding = true;
      return pods[activePodIndex];
    },
    exitTrain() {
      const pod = pods[activePodIndex];
      isRiding = false;
      return findSafeDisembarkDir(pod);
    },
    getSeatedWorldPose(which) {
      const pod = pods[activePodIndex];
      pod.group.updateMatrixWorld(true);
      const seat = which === 'queen' ? pod.seatQueen : pod.seatGeneral;
      const pos = new THREE.Vector3();
      const quat = new THREE.Quaternion();
      seat.getWorldPosition(pos);
      seat.getWorldQuaternion(quat);
      return {
        pos,
        quat,
        up: pod.up.clone(),
        dir: pod.dir.clone(),
        side: pod.side.clone(),
        forward: pod.forward.clone(),
      };
    },
    getPodDirs() {
      return pods.map((p) => ({ dir: p.dir, color: p.cssColor }));
    },
    update(dt, elapsed, nightFactor = 0, playerDir = null, playerWorldPos = null) {
      const nf = Math.max(0, Math.min(1, nightFactor));
      const glow = nf * nf * (3 - 2 * nf);

      // Capsules ALWAYS cruise smoothly around the globe 24/7 even when nobody is riding!
      for (const pod of pods) {
        pod.theta = (pod.theta + dt * podSpeed) % (Math.PI * 2);
        syncPodPose(pod, elapsed);

        // Soft cozy ambient capsule lighting — gentle twilight warmth without blowing out either piggy's face!
        pod.cabinHalo.material.opacity = 0.06 + glow * 0.20;
        pod.cabinBulb.material.emissiveIntensity = 0.22 + glow * 0.52;
        for (const hb of pod.headBulbs) {
          hb.material.emissiveIntensity = 0.25 + glow * 0.72;
        }
      }

      station.lampBulb.material.emissiveIntensity = 0.22 + glow * 0.68;
      station.halo.material.opacity = 0.08 + glow * 0.24;

      // Animate Ticket-Seller Piggy waving cheerfully, turning head & body naturally toward nearby guests!
      const distToGuest = playerDir ? playerDir.distanceTo(boardSpotDir) * PLANET_BASE_R : 99;
      const nearGuest = distToGuest < 12.0;
      ticketPiggyInfo.isGreeting = nearGuest;
      const gaze = station.ticketGaze.update(dt, station.ticketPiggy.root, playerWorldPos, { enabled: !isRiding });
      station.ticketPiggy.root.rotation.y = gaze.bodyYaw;
      station.ticketPiggy.animate(elapsed, nearGuest && gaze.engaged, gaze);

      if (nearGuest && !isRiding && ticketPiggyInfo.onChatter) {
        ambientChatterTimer -= dt;
        if (ambientChatterTimer <= 0) {
          ambientChatterTimer = 11.5 + Math.random() * 5.0;
          ticketPiggyInfo.onChatter(ticketPiggyInfo.nextLine());
        }
      } else {
        ambientChatterTimer = Math.min(ambientChatterTimer, 2.5);
      }
    },
  };
}
