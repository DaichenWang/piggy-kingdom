import {setupHud,anchorPrompt} from './fieldHud.js?v=78';
import {family} from './family.js?v=78';
import {tennis} from './tennis.js?v=78';
import {courtDir,normal as courtNormal} from './courtSite.js?v=78';
import {atlas} from './atlas.js?v=78';
import {pacific} from './pacific.js?v=78';
import {hub, atHub} from './airfield.js?v=78';
import { updateWash, wash } from './lighting.js?v=78';
import * as THREE from '../vendor/three.module.min.js';
import { StyleManager, createStorybookEnvMap } from './textures.js?v=78';
import { createCameraOptics } from './cameraEffects.js?v=78';
import {
  ANCHORS,
  WATER_R,
  sampleTerrain,
  getTerrainRadius,
  getSignedRiverMetric,
  getBiomeAt,
  getTimePhaseInfo,
  getNightFactor,
  getDayLightingState,
  buildPlanet,
} from './planet.js?v=78';
import { HOUSE_SPOTS, getPathFactor, isAirportRoad } from './paths.js?v=78';
import { preloadBlenderAssets } from './modelLoader.js?v=78';
import { createPiggyQueen, createPiggyGeneral } from './characters.js?v=78';
import { buildWorldObjects } from './worldObjects.js?v=78';
import { buildSkyCapsuleTrain } from './train.js?v=78';
import { buildWorldCats } from './worldCats.js?v=78';
import { buildBrushlandGrass } from './grass.js?v=78';
import { buildSkyCatEvent } from './skyCat.js?v=78';
import { buildWhirlwindEvent } from './whirlwind.js?v=78';
import { buildFlightGadgetSystem } from './flightGadgets.js?v=78';
import { buildWeatherSystem } from './weather.js?v=78';
import { createMinimap, dirToDebugCoords } from './minimap.js?v=78';
import { CozyAudio, AUDIO_PRESETS } from './audio.js?v=78';
import { DailyDialogueManager, TRAVEL_MEMORIES } from './dialogues.js?v=78';
import { FashionManager, FASHION_CATALOG, RARITY_META } from './fashion.js?v=78';

/**
 * 猪猪国 · 绘本星球漫游 (PIGGY KINGDOM — A STORYBOOK PLANET)
 * - Enlarged planet (R = 33) with unbroken 360° creek
 * - Manual wading with bridge-aware scenic routes
 * - Soft yet eye-catching warm nighttime glow lighting driven by Day-Night Cycle
 * - Two switchable Action Modes: 🎮 自由操控 (Manual) | 🌱 放置漫游 (Idle Roam + Daily Dialogues)
 */

// --- IMMEDIATE EARLY START-BUTTON BOOTSTRAP (ZERO top-level await — 100% mobile & WeChat compatible!) ---
const earlyStartBtn = document.getElementById('start-btn');
const audio = new CozyAudio();
let bootReady = false;
let pendingEarlyStart = false;
let bootDoneCount = 0;
let bootTotalCount = 5;

function refreshEarlyStartBtn() {
  if (!earlyStartBtn || bootReady) return;
  document.documentElement.style.setProperty('--loaded',String(.05+.65*bootDoneCount/bootTotalCount));
  earlyStartBtn.classList.add('is-loading');
  earlyStartBtn.textContent = pendingEarlyStart
    ? `正在降落到猪猪国 (${bootDoneCount}/${bootTotalCount})...`
    : `正在准备星球模型 (${bootDoneCount}/${bootTotalCount})...`;
}

if (earlyStartBtn) {
  refreshEarlyStartBtn();
  const onEarlyTap = () => {
    audio.unlock();
    if (bootReady) return;
    pendingEarlyStart = true;
    refreshEarlyStartBtn();
  };
  earlyStartBtn.addEventListener('click', onEarlyTap);
  earlyStartBtn.addEventListener('touchend', onEarlyTap, { passive: true });
}

async function bootPiggyKingdom() {
// --- SCENE & RENDERER ---
const isCoarseMobile =
  typeof window !== 'undefined' &&
  window.matchMedia &&
  window.matchMedia('(pointer: coarse)').matches &&
  window.innerWidth < 960;
const canvas = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isCoarseMobile, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isCoarseMobile ? 1.2 : 1.5));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;

const scene = new THREE.Scene();
scene.environment = createStorybookEnvMap(renderer);
const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.15, 520);
const camOptics = createCameraOptics({
  renderer,
  audio,
  renderNow: () => renderer.render(scene, camera),
  getCaption: () => `猪猪国 · ${(document.getElementById('biome-zh')?.textContent || '晨光绿野').trim()}`,
});
const btnSeasonCam = document.getElementById('btn-season-cam');
if (btnSeasonCam) btnSeasonCam.addEventListener('click', () => camOptics.togglePhotoMode());

// --- LIGHTING ---
const hemiLight = new THREE.HemisphereLight(0xfffcf2, 0x85a68f, 1.02);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfff7e0, 1.7);
sunLight.position.set(52, 84, 42);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(isCoarseMobile ? 512 : 1024, isCoarseMobile ? 512 : 1024);
sunLight.shadow.camera.near = 8;
sunLight.shadow.camera.far = 140;
let curShadowHalf = 22;
sunLight.shadow.camera.left = -curShadowHalf;
sunLight.shadow.camera.right = curShadowHalf;
sunLight.shadow.camera.top = curShadowHalf;
sunLight.shadow.camera.bottom = -curShadowHalf;
sunLight.shadow.bias = -0.0004;
sunLight.shadow.normalBias = 0.08;
scene.add(sunLight);
scene.add(sunLight.target);
const _sunDirTmp = new THREE.Vector3();

const rimLight = new THREE.DirectionalLight(0x9fc4f5, 0.36);
rimLight.position.set(-55, -44, -46);
scene.add(rimLight);

// --- PRELOAD ALL BLENDER 5.3.1 STUDIO GLB ASSET PACKS WITH LIVE MOBILE PROGRESS & RETRY ---
await preloadBlenderAssets((done, total) => {
  bootDoneCount = done;
  bootTotalCount = total;
  refreshEarlyStartBtn();
});

// --- SKY TRAIN FIRST (so worldObjects trees strictly avoid the elevated viaduct!), THEN WORLD, CATS, GRASS ---
async function revealStage(progress,label) {
  document.documentElement.style.setProperty('--loaded',String(progress));
  earlyStartBtn.textContent=label;
  await new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));
}
await revealStage(.72,'铺开河流与草坡…');
const styleManager = new StyleManager();
const planet = buildPlanet(scene, styleManager, { sunLight, hemiLight });
const trainColliders = [];
const skyTrain = buildSkyCapsuleTrain(scene, styleManager, trainColliders);
await revealStage(.79,"为村庄点灯…");
const world = buildWorldObjects(scene, styleManager, skyTrain);
world.colliders.push(...trainColliders);
const relatives=family(scene,world);
const worldCats = buildWorldCats(scene, styleManager, world.colliders, world.riverBridges);
await revealStage(.86,"风吹过草地…");
const grass = buildBrushlandGrass(scene);
const skyCat = buildSkyCatEvent(scene);
const whirlwind = buildWhirlwindEvent(scene);
const flightGadgets = buildFlightGadgetSystem(scene);
const weather = buildWeatherSystem(scene);
const dialogueManager = new DailyDialogueManager();

// Shimmering mango-gold「奶娃的祝福」aura orbiting around the blessed piggy!
const naiwaBlessGroup = new THREE.Group();
naiwaBlessGroup.visible = false;
const blessOrbs = [];
for (let i = 0; i < 6; i++) {
  const orb = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.095, 0),
    new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xffe066 : 0xa6e8a8 })
  );
  naiwaBlessGroup.add(orb);
  blessOrbs.push({ mesh: orb, phase: (i / 6) * Math.PI * 2 });
}
scene.add(naiwaBlessGroup);
let naiwaBlessTimer = 0;

// Expose helpful debug/test hooks cleanly without polluting gameplay
window.__piggyApp = { renderer, scene, sunLight, camera, world, skyTrain, worldCats, skyCat, whirlwind, weather, grass, audio };

const queenModel = createPiggyQueen(styleManager);
const generalModel = createPiggyGeneral(styleManager);
scene.add(queenModel.root);
scene.add(generalModel.root);

const fashion = new FashionManager(scene, styleManager, queenModel, generalModel);
window.__piggyApp.fashion = fashion;

function makeCharacterState(model, startDir, startForward) {
  const dir = startDir.clone().normalize();
  const fwd = startForward.clone().sub(dir.clone().multiplyScalar(startForward.dot(dir))).normalize();
  return {
    model,
    dir,
    prevDir: dir.clone(),
    forward: fwd,
    vel: new THREE.Vector3(),
    jumpY: 0,
    velY: 0,
    speedRatio: 0,
    waterDepth: 0,
    inspectTimer: 0,
    stepAccum: 0,
    stepSide: 1,
    // Apex Legends Movement & Jump State (clean walk / sprint / jump / air-strafe / wall-bounce)
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    wasGrounded: true,
    wallBounceCd: 0,
    headBobPhase: 0,
  };
}

const queenState = makeCharacterState(
  queenModel,
  new THREE.Vector3(-0.02, 0.996, 0.08),
  new THREE.Vector3(0.2, 0, -0.98)
);
const generalState = makeCharacterState(
  generalModel,
  new THREE.Vector3(-0.10, 0.992, 0.06),
  new THREE.Vector3(0.2, 0, -0.98)
);

let activeChar = queenState;
let companionChar = generalState;

// --- ACTION MODE: 'manual' (自由操控) | 'idle_roam' (放置漫游) ---
let actionMode = 'manual';
let umbrellaMode = 'auto'; // 'auto' (雨雪自动打伞) | 'open' (手动常开) | 'closed' (手动收起)
let umbrellaPattern = 'auto'; // 'auto' (国王粉猪猪伞 / 猪将军奶油猫猫伞 / 古风油纸伞) | 'piggy' | 'cat' | 'ghibli' | 'guofeng'
let wasRainingLastFrame = false;

const initialRoute = (world.roamRoutes && world.roamRoutes[0]) || { stops: world.roamWaypoints };
const roamState = {
  routeIndex: 0,
  stopIndex: 0,
  targetDir: initialRoute.stops[0].dir.clone(),
  targetName: initialRoute.stops[0].name,
  pauseTimer: 0,
  chatCooldown: 4.0,
  autoTrainTimer: 0,
  stuckTimer: 0,
  bestDistArc: Infinity,
  noProgressTimer: 0,
  avoidSign: 1,
  avoidFlipTimer: 0,
};

function resetRoamProgress() {
  roamState.stuckTimer = 0;
  roamState.bestDistArc = Infinity;
  roamState.noProgressTimer = 0;
  roamState.avoidFlipTimer = 0;
}

// --- SNOW FOOTPRINTS ---
const decals = [];
const footprintGeo = new THREE.CircleGeometry(0.16, 10);

function spawnSnowFootprint(dir, sideVec, sideSign) {
  const fDir = dir.clone().addScaledVector(sideVec, sideSign * 0.005).normalize();
  const r = getTerrainRadius(fDir) + 0.04;
  const mat = new THREE.MeshBasicMaterial({
    color: 0x9ab4d4,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
  });
  const m = new THREE.Mesh(footprintGeo, mat);
  m.position.copy(fDir).multiplyScalar(r);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), fDir);
  scene.add(m);
  decals.push({ mesh: m, age: 0, maxAge: 7.5 });
}

function updateDecals(dt) {
  for (let i = decals.length - 1; i >= 0; i--) {
    const d = decals[i];
    d.age += dt;
    const t = d.age / d.maxAge;
    if (t >= 1) {
      scene.remove(d.mesh);
      d.mesh.material.dispose();
      decals.splice(i, 1);
      continue;
    }
    d.mesh.material.opacity = (1 - t) * 0.62;
  }
}

/**
 * Exact walkable surface elevation including the perpendicular arched bridges!
 */
function getWalkableRadius(dir) {
  const s = sampleTerrain(dir);
  let r = s.radius;
  let onBridge = false;

  for (const b of world.riverBridges) {
    if (dir.dot(b.dir) < 0.95) continue; // Exclude the opposite side of the sphere.
    const offset = dir.clone().sub(b.dir).multiplyScalar(WATER_R);
    const alongLen = offset.dot(b.acrossDir);
    // Generous smooth entry aprons so walking onto/off ALL arched bridges never catches or sticks!
    if (Math.abs(alongLen) <= b.halfLen * 1.16) {
      const alongRiverAxis = new THREE.Vector3().crossVectors(b.dir, b.acrossDir).normalize();
      const acrossWidth = Math.abs(offset.dot(alongRiverAxis));
      if (acrossWidth <= b.halfWidth * 1.22) {
        const u = THREE.MathUtils.clamp((alongLen / b.halfLen) * 0.5 + 0.5, 0, 1);
        const deckH = THREE.MathUtils.lerp(b.leftH ?? 0.2, b.rightH ?? 0.2, u) + Math.sin(u * Math.PI) * (b.archRise ?? 0.92) + 0.20;
        const apron = THREE.MathUtils.smoothstep(Math.abs(alongLen)/b.halfLen, .93, 1.16);
        const bridgeR = THREE.MathUtils.lerp(WATER_R + deckH, Math.max(s.radius, WATER_R), apron);
        if (bridgeR > r) {
          r = bridgeR;
          onBridge = true;
        }
      }
    }
  }
  // Walkable oak wooden floors inside our enlarged pig-scale cottages!
  let onWoodFloor = false;
  for (const h of world.walkableHouses) {
    const distW = dir.distanceTo(h.dir) * WATER_R;
    if (distW < 2.65) {
      if (h.floorR > r) {
        r = h.floorR;
        onWoodFloor = true;
      }
    }
  }
  // Walkable Busan Sky Capsule Station Wooden Staircase & Upper Sightseeing Platform!
  const sw = skyTrain && skyTrain.stationWalkable;
  if (sw && dir.dot(sw.dir) > 0.96) {
    _tmpLocal.copy(dir).multiplyScalar(sw.groundR).sub(sw.originPos).applyQuaternion(sw.invQuat);
    const lx = _tmpLocal.x;
    const lz = _tmpLocal.z;
    // 1. Sloped wooden staircase on the right (x = +1.55, z from stairTopZ to stairBotZ)
    if (Math.abs(lx - sw.stairX) <= sw.stairHalfW && lz >= sw.stairTopZ - 0.25 && lz <= sw.stairBotZ + 0.35) {
      const frac = THREE.MathUtils.clamp((lz - sw.stairTopZ) / (sw.stairBotZ - sw.stairTopZ), 0, 1);
      const stairH = THREE.MathUtils.lerp(sw.deckH + 0.14, 0.10, frac);
      const stairR = sw.groundR + stairH;
      if (stairR > r) {
        r = stairR;
        onWoodFloor = true;
      }
    } else if (Math.abs(lx) <= sw.platHalfW - 0.12 && Math.abs(lz) <= sw.platHalfD - 0.12) {
      // 2. Elevated wooden sightseeing platform deck!
      const deckR = sw.groundR + sw.deckH + 0.15;
      if (deckR > r) {
        r = deckR;
        onWoodFloor = true;
      }
    }
  }
  return { r, sample: s, onBridge, onWoodFloor, depth: Math.max(0, WATER_R - r) };
}

// Land-only destinations for teleport, flight landing and planned tours.
function isDryOrBridge(dir) {
  const info = getWalkableRadius(dir);
  return info.onBridge || info.onWoodFloor || info.r >= WATER_R + .06;
}

/**
 * Computes riverbank tangent vector so walking against the creek slides smoothly along the shore!
 */
function getRiverBankTangent(dir) {
  const n = dir.clone().normalize();
  const ref = Math.abs(n.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  const t1 = new THREE.Vector3().crossVectors(n, ref).normalize();
  const t2 = new THREE.Vector3().crossVectors(n, t1).normalize();
  const eps = 0.01;
  const g1 =
    getSignedRiverMetric(n.clone().addScaledVector(t1, eps).normalize()) -
    getSignedRiverMetric(n.clone().addScaledVector(t1, -eps).normalize());
  const g2 =
    getSignedRiverMetric(n.clone().addScaledVector(t2, eps).normalize()) -
    getSignedRiverMetric(n.clone().addScaledVector(t2, -eps).normalize());
  const grad = t1.clone().multiplyScalar(g1).addScaledVector(t2, g2);
  if (grad.lengthSq() < 1e-8) return t1;
  grad.normalize();
  return new THREE.Vector3().crossVectors(n, grad).normalize();
}

const _tmpLocal = new THREE.Vector3();

/**
 * Computes minimum penetration margin against ALL solid obstacles (house walls + interior furniture +
 * trees + wind turbines + towers + rose dome + benches + kitchen + companion piggy!).
 * Returns < 0 if colliding, >= 0 if clear!
 */
function getObstacleClearance(dir, otherCharDir = null) {
  const charR = 0.36;
  const localR = Math.max(WATER_R, getTerrainRadius(dir));
  let minClear = 99.0;

  // 1. Cylindrical world colliders (trunks, turbines, towers, rose dome, benches, kitchen, train pillars)
  for (let i = 0; i < world.colliders.length; i++) {
    const c = world.colliders[i];
    // Fast cosine pre-check (skip obstacles > ~5 units away)
    if (dir.dot(c.dir) < 0.985) continue;
    const dist = dir.distanceTo(c.dir) * localR;
    const clear = dist - (c.radius + charR);
    if (clear < minClear) minClear = clear;
  }

  // 2. Solid oriented House Walls (with wide open front doorway |lx| <= 0.78 on +Z!) & interior furniture
  for (let i = 0; i < world.walkableHouses.length; i++) {
    const h = world.walkableHouses[i];
    if (dir.dot(h.dir) < 0.988) continue;
    const distH = dir.distanceTo(h.dir) * WATER_R;
    if (distH > 3.6) continue;

    _tmpLocal.copy(dir).multiplyScalar(h.floorR).sub(h.originPos).applyQuaternion(h.invQuat);
    const lx = _tmpLocal.x;
    const lz = _tmpLocal.z;

    // Back wall (-Z), Left wall (-X), Right wall (+X)
    const inBoxX = Math.abs(lx) <= h.halfW + charR;
    const inBoxZ = Math.abs(lz) <= h.halfD + charR;
    if (inBoxX && lz >= -h.halfD - charR && lz <= -h.halfD + 0.48) {
      minClear = Math.min(minClear, -0.2);
    }
    if (inBoxZ && lx >= -h.halfW - charR && lx <= -h.halfW + 0.48) {
      minClear = Math.min(minClear, -0.2);
    }
    if (inBoxZ && lx >= h.halfW - 0.48 && lx <= h.halfW + charR) {
      minClear = Math.min(minClear, -0.2);
    }
    // Front wall wings (+Z) — leaving the wide open doorway (|lx| <= 0.78) 100% passable!
    if (inBoxX && lz >= h.halfD - 0.44 && lz <= h.halfD + charR && Math.abs(lx) > 0.78) {
      minClear = Math.min(minClear, -0.2);
    }
    // Interior tea table (-1.15, -0.35) & right-wall fireplace (1.74, -0.55)
    if (Math.hypot(lx + 1.15, lz + 0.35) < 0.88) {
      minClear = Math.min(minClear, -0.15);
    }
    if (lx > 1.25 && lz > -1.35 && lz < 0.25) {
      minClear = Math.min(minClear, -0.15);
    }
  }

  // 2b. Busan Sky Capsule Station safety railings (solid back/left/right balustrades + stair side rails,
  //     leaving the wide open stair entryway at x = +0.72..+2.38 100% passable!)
  const sw = skyTrain && skyTrain.stationWalkable;
  if (sw && dir.dot(sw.dir) > 0.97) {
    _tmpLocal.copy(dir).multiplyScalar(sw.groundR).sub(sw.originPos).applyQuaternion(sw.invQuat);
    const lx = _tmpLocal.x;
    const lz = _tmpLocal.z;
    // Block walking into the front balustrade left of the open stair gateway (x < 0.78)
    if (lz >= sw.platHalfD - 0.35 && lz <= sw.platHalfD + 0.42 && lx < 0.78 && lx > -sw.platHalfW - charR) {
      minClear = Math.min(minClear, -0.2);
    }
    // Block clipping through the solid staircase side walls when approaching from left/right sides
    if (lz > sw.platHalfD + 0.35 && lz < sw.stairBotZ - 0.15) {
      if (Math.abs(lx - (sw.stairX - sw.stairHalfW)) < 0.26 || Math.abs(lx - (sw.stairX + sw.stairHalfW)) < 0.26) {
        minClear = Math.min(minClear, -0.2);
      }
    }
    // Block stepping off the back/side drop-offs of the elevated deck onto the track
    if (Math.abs(lx) <= sw.platHalfW + charR && lz <= -sw.platHalfD + 0.28 && lz >= -sw.platHalfD - charR) {
      minClear = Math.min(minClear, -0.2);
    }
    if (Math.abs(lz) <= sw.platHalfD + charR && (lx <= -sw.platHalfW + 0.28 && lx >= -sw.platHalfW - charR)) {
      minClear = Math.min(minClear, -0.2);
    }
    if (Math.abs(lz) <= sw.platHalfD + charR && (lx >= sw.platHalfW - 0.28 && lx <= sw.platHalfW + charR)) {
      minClear = Math.min(minClear, -0.2);
    }
  }

  // 3. Soft character-to-character separation so Queen & General never clip into each other!
  if (otherCharDir) {
    const cd = dir.distanceTo(otherCharDir) * WATER_R;
    const cClear = cd - 1.05;
    if (cClear < minClear) minClear = cClear;
  }

  return minClear;
}

/**
 * Proactive Potential-Field Obstacle Avoidance for Auto-Roam:
 * Gently curves the piggy around buildings, houses, windmills, stones & trees from 2.6m away
 * BEFORE ever bumping into walls or getting pinched in corners!
 */
function computeRoamSafeMoveDir(up, desiredDir, isBridgeStop = false) {
  if (isBridgeStop || getWalkableRadius(up).onBridge) return desiredDir;

  const steer = desiredDir.clone();
  const avoidBuffer = 2.6;

  // 1. Keep generous curved standoff around every building, landmark, tree, bench & rock
  for (let i = 0; i < world.colliders.length; i++) {
    const c = world.colliders[i];
    const dist = up.distanceTo(c.dir) * WATER_R;
    const safeR = c.radius + avoidBuffer;
    if (dist < safeR && dist > 1e-4) {
      const away = up.clone().sub(c.dir);
      away.sub(up.clone().multiplyScalar(away.dot(up)));
      if (away.lengthSq() < 1e-6) continue;
      away.normalize();
      const weight = Math.pow((safeR - dist) / avoidBuffer, 1.35) * 1.85;
      // Add smooth tangential arc bias matching roamState.avoidSign so piggies glide gracefully around!
      const tang = new THREE.Vector3().crossVectors(up, away).normalize().multiplyScalar(roamState.avoidSign);
      steer.addScaledVector(away, weight);
      steer.addScaledVector(tang, weight * 0.72);
    }
  }

  // 2. Keep wide courteous clearance around Piggy Home walls during outdoor auto-roam
  for (let i = 0; i < world.walkableHouses.length; i++) {
    const h = world.walkableHouses[i];
    const dist = up.distanceTo(h.dir) * WATER_R;
    const safeR = Math.hypot(h.halfW, h.halfD) + 2.4;
    if (dist < safeR && dist > 1e-4) {
      const away = up.clone().sub(h.dir);
      away.sub(up.clone().multiplyScalar(away.dot(up)));
      if (away.lengthSq() < 1e-6) continue;
      away.normalize();
      const weight = Math.pow((safeR - dist) / 2.4, 1.3) * 2.2;
      const tang = new THREE.Vector3().crossVectors(up, away).normalize().multiplyScalar(roamState.avoidSign);
      steer.addScaledVector(away, weight);
      steer.addScaledVector(tang, weight * 0.8);
    }
  }

  steer.sub(up.clone().multiplyScalar(steer.dot(up)));
  if (steer.lengthSq() < 1e-6) return desiredDir;
  return steer.normalize();
}

function tryAdvance(charState, moveDir, speed, dt, otherCharDir = null, preferredSteerSign = 1) {
  const up = charState.dir;
  const curInfo = getWalkableRadius(up);
  const stepAngle = (speed * dt) / curInfo.r;
  const curClear = getObstacleClearance(up, otherCharDir);
  // A tour started midstream must be able to leave the flat channel floor.
  const allowWading = actionMode === 'manual' || curInfo.r < WATER_R + .06;
  const canStepTo = (cand) => {
    const next = getWalkableRadius(cand);
    if (!allowWading && !next.onBridge && !next.onWoodFloor && next.r < WATER_R + .06) return false;
    // Don't snap between the riverbed and the top of a bridge through its railings.
    if (next.onBridge !== curInfo.onBridge && Math.abs(next.r - curInfo.r) > .58) return false;
    const nextClear = getObstacleClearance(cand, otherCharDir);
    return nextClear >= 0 || nextClear > curClear + 0.002;
  };

  // 1. Direct desired step
  const candidate = up.clone().addScaledVector(moveDir, stepAngle).normalize();
  if (canStepTo(candidate)) {
    charState.dir.copy(candidate);
    charState.forward.lerp(moveDir, Math.min(1, dt * 9)).normalize();
    charState.forward.sub(charState.dir.clone().multiplyScalar(charState.forward.dot(charState.dir))).normalize();
    return true;
  }

  // 2. Multi-angle smooth steering around tree trunks, house walls & curved shorelines
  //    Tries the committed preferred side first to prevent left-right frame oscillation/twitching!
  const s = preferredSteerSign >= 0 ? 1 : -1;
  const testAngles = [0.48 * s, 0.96 * s, 1.42 * s, -0.48 * s, -0.96 * s, -1.42 * s];
  for (const ang of testAngles) {
    const qRot = new THREE.Quaternion().setFromAxisAngle(up, ang);
    const steered = moveDir.clone().applyQuaternion(qRot).normalize();
    const scale = Math.max(0.42, Math.cos(ang));
    const steeredCand = up.clone().addScaledVector(steered, stepAngle * scale).normalize();
    if (canStepTo(steeredCand)) {
      charState.dir.copy(steeredCand);
      charState.forward.lerp(steered, Math.min(1, dt * 8)).normalize();
      charState.forward.sub(charState.dir.clone().multiplyScalar(charState.forward.dot(charState.dir))).normalize();
      return true;
    }
  }

  // 3. Only the planned tour needs to slide along a shoreline.
  if (allowWading) return false;
  const shoreTangent = getRiverBankTangent(up);
  const slideAmt = moveDir.dot(shoreTangent);
  const slideSign = Math.abs(slideAmt) > 0.05 ? Math.sign(slideAmt) : 1;
  const slideDir = shoreTangent.clone().multiplyScalar(slideSign);
  const slideCand = up.clone().addScaledVector(slideDir, stepAngle * 0.55).normalize();
  if (canStepTo(slideCand)) {
    charState.dir.copy(slideCand);
    charState.forward.lerp(slideDir, Math.min(1, dt * 8)).normalize();
    charState.forward.sub(charState.dir.clone().multiplyScalar(charState.forward.dot(charState.dir))).normalize();
    return true;
  }

  charState.forward.lerp(moveDir, Math.min(1, dt * 7)).normalize();
  charState.forward.sub(charState.dir.clone().multiplyScalar(charState.forward.dot(charState.dir))).normalize();
  return false;
}

function isCharInsideAnyHouse(charState) {
  for (let i = 0; i < world.walkableHouses.length; i++) {
    const h = world.walkableHouses[i];
    if (charState.dir.distanceTo(h.dir) * WATER_R > 3.4) continue;
    _tmpLocal.copy(charState.dir).multiplyScalar(h.floorR).sub(h.originPos).applyQuaternion(h.invQuat);
    if (Math.abs(_tmpLocal.x) < h.halfW - 0.12 && Math.abs(_tmpLocal.z) < h.halfD - 0.08) return true;
  }
  return false;
}

function getPiggyUmbrellaState(state) {
  const charId = state === queenState ? 'queen' : 'general';
  const loadout = fashion.getLoadout(charId);
  const hasBackPaperUmb = loadout && loadout.back === 'Back_PaperUmbrella';
  let style;
  if (umbrellaPattern === 'auto') {
    style = hasBackPaperUmb ? 'guofeng' : charId === 'queen' ? 'piggy' : 'cat';
  } else {
    style = umbrellaPattern;
  }
  if (skyTrain.isRiding || isCharInsideAnyHouse(state)) {
    return { open: false, style };
  }
  // During the healing Whirlwind Umbrella-Glide wonder, automatically pop open the piggy's umbrella!
  if (whirlwind.forceUmbrella && state === activeChar) {
    return { open: true, style };
  }
  if (umbrellaMode === 'open') return { open: true, style };
  if (umbrellaMode === 'closed') return { open: false, style };
  const inSnow = sampleTerrain(state.dir).snowFactor > 0.34;
  return { open: weather.isRaining || inSnow, style };
}

function getSurfaceType(dir, walkInfo) {
  if (walkInfo.onBridge || walkInfo.onWoodFloor) return 'wood';
  if(isAirportRoad(dir))return 'gravel';
  if (walkInfo.sample.snowFactor > 0.28) return 'snow';
  if (getPathFactor(dir) > 0.26 || walkInfo.sample.radius < WATER_R + 0.36) return 'dirt';
  return 'grass';
}

function syncCharacterTransform(state, dt, elapsed) {
  const walkInfo = getWalkableRadius(state.dir);
  const { r } = walkInfo;
  if(state===activeChar && isStarted) {
    const surface=walkInfo.depth>0?'water':getSurfaceType(state.dir,walkInfo);
    // Same phase and world coordinates as the macroWave in grass.js.
    const pos=state.model.root.position;
    const wave=.5+.5*Math.sin(pos.x*.16+pos.z*.14-elapsed*1.35)*Math.cos(pos.y*.14-pos.z*.12+elapsed*.65);
    audio.field?.mix(surface,0,"",0,Math.max(walkInfo.sample.riverFactor,walkInfo.sample.lakeFactor),wave);
    if(!skyTrain.isRiding && !flightGadgets.isFlying && !whirlwind.isActive && state.jumpY<.02 && state.lastSoundDir){
      const distance=state.dir.distanceTo(state.lastSoundDir)*r;
      audio.field?.walk(surface,distance,distance/Math.max(.001,dt));
    }
    (state.lastSoundDir ??= state.dir.clone()).copy(state.dir);
  }
  const previousDepth = state.waterDepth;

  const isWhirlwindFlying = whirlwind.isActive && state === activeChar;
  const isGadgetFlying = flightGadgets.isFlying;
  const wasAir = state.jumpY > 0.02 || !state.wasGrounded;
  if (!isWhirlwindFlying && !isGadgetFlying && (state.jumpY > 0 || state.velY > 0)) {
    // Crisp Apex Legends non-floaty gravity (23.5 u/s^2)
    state.velY -= 23.5 * dt;
    state.jumpY += state.velY * dt;
    if (state.jumpY <= 0) {
      state.jumpY = 0;
      state.velY = 0;
      if (!walkInfo.depth && wasAir && state === activeChar && isStarted && !skyTrain.isRiding) {
        const surface = getSurfaceType(state.dir, walkInfo);
        audio.playLandingThud(surface);
      }
    }
  }
  state.wasGrounded = state.jumpY <= 0.01;

  const flying = isWhirlwindFlying || isGadgetFlying;
  const finalR = (flying ? Math.max(r, WATER_R) : r) + state.jumpY;
  state.waterDepth = flying ? 0 : Math.max(0, WATER_R - finalR);
  if (!previousDepth && state.waterDepth > 0) {
    planet.stepInWater(state.dir, new THREE.Vector3(), elapsed);
    state.stepAccum = 0;
  }
  state.model.root.position.copy(state.dir).multiplyScalar(finalR);

  const up = state.dir;
  const fwd = state.forward.clone().sub(up.clone().multiplyScalar(state.forward.dot(up)));
  if (fwd.lengthSq() < 1e-6) fwd.set(0, 0, 1);
  fwd.normalize();
  state.forward.copy(fwd);

  const right = new THREE.Vector3().crossVectors(up, fwd).normalize();
  const rotMat = new THREE.Matrix4().makeBasis(right, up, fwd);
  state.model.root.quaternion.setFromRotationMatrix(rotMat);

  if (state.inspectTimer > 0) state.inspectTimer = Math.max(0, state.inspectTimer - dt);
  const umb = getPiggyUmbrellaState(state);
  state.umbrellaOpen = umb.open;
  state.umbrellaStyle = umb.style;
  state.model.animate(
    elapsed,
    state.speedRatio,
    state.waterDepth > .04,
    state.inspectTimer > 0,
    state.jumpY,
    state.velY,
    umb.open,
    umb.style,
    flightGadgets.mode,
    flightGadgets.thrustIntensity
  );
}

// --- DECOUPLED PARALLEL-TRANSPORT SPHERICAL CAMERA + FIRST-PERSON (FPS) MODE ---
const keys = {};
let shiftHeld = false;
let isOverview = false;
let isStarted = false;
let isZenIdle = false;
let isDragging = false;
let lastPointer = { x: 0, y: 0 };

let viewMode = 'third_person'; // 'third_person' | 'first_person'
let fpPitch = 0.04;

const camHeading = queenState.forward.clone();
const prevCamUp = queenState.dir.clone();
let camPitch = 0.42;
let framedMemory = null;
let camDist = 12.6;

let overviewTheta = 0.45;
let overviewPhi = 1.05;
let overviewDist = 84.0;

const camPosSmooth = new THREE.Vector3(0, 56, 30);
const camUpSmooth = new THREE.Vector3(0, 1, 0);
const camLookSmooth = new THREE.Vector3(0, 34, 0);

// --- DAY-NIGHT CYCLE STATE ---
let dayCycleT = 0.42;
let dayAutoFlow = true;
const DAY_CYCLE_DURATION_SEC = 120;
const TIME_STOPS = [
  { t: 0.27, name: '晨曦' },
  { t: 0.46, name: '白昼' },
  { t: 0.73, name: '黄昏' },
  { t: 0.96, name: '星夜' },
];

// --- HUD ELEMENTS ---
const elHud = document.getElementById('hud');
const elWelcome = document.getElementById('welcome-overlay');
const elStartBtn = document.getElementById('start-btn');
const elWonderCount = document.getElementById('wonder-count');
const elToast = document.getElementById('wonder-toast');
const elToastTitle = document.getElementById('toast-title');
const elToastBody = document.getElementById('toast-body');
const bubbleEls = {
  queen: document.getElementById('bubble-queen'),
  general: document.getElementById('bubble-general'),
  mouse: document.getElementById('bubble-mouse'),
  ticket: document.getElementById('bubble-ticket'),
  cat: document.getElementById('bubble-cat'),
  naiwa: document.getElementById('bubble-naiwa'),
};
const bubbleTimers = { queen: null, general: null, mouse: null, ticket: null, cat: null, naiwa: null };
const bubbleActive = { queen: false, general: false, mouse: false, ticket: false, cat: false, naiwa: false };
let activeSpeakingCat = null;

const elBiomeCard = document.getElementById('biome-card');
const elWorldMapModal = document.getElementById('world-map-modal');
const elMapDestGrid = document.getElementById('map-dest-grid');
const btnCloseMap = document.getElementById('btn-close-map');
const elBiomeNum = document.getElementById('biome-num');
const elBiomeEn = document.getElementById('biome-en');
const elBiomeZh = document.getElementById('biome-zh');
const elBiomeCap = document.getElementById('biome-caption');
const elInteract = document.getElementById('interact-prompt');
const elInteractText = document.getElementById('interact-text');
const elPaperOverlay = document.getElementById('paper-overlay');
const elGuidePanel = document.getElementById('guide-panel');
const elGuideList = document.getElementById('guide-list');
const elAudioPanel = document.getElementById('audio-panel');
const elPresetList = document.getElementById('audio-preset-list');
const elZenExit = document.getElementById('zen-exit-pill');

const sliderMusic = document.getElementById('vol-music');
const sliderWater = document.getElementById('vol-water');
const sliderWind = document.getElementById('vol-wind');
const sliderSfx = document.getElementById('vol-sfx');
const btnMuteAll = document.getElementById('btn-mute-all');

const btnMode = document.getElementById('btn-mode');

const btnChar = document.getElementById('btn-char');
const btnFashion = document.getElementById('btn-fashion');
const btnTime = document.getElementById('btn-time');
const btnWeather = document.getElementById('btn-weather');
const btnUmbrella = document.getElementById('btn-umbrella');
const btnSfx = document.getElementById('btn-sfx');
const btnOverview = document.getElementById('btn-overview');
const btnTrain = document.getElementById('btn-train');
const btnCat = document.getElementById('btn-cat');
const btnAudio = document.getElementById('btn-audio');
const btnZen = document.getElementById('btn-zen');
const btnView = document.getElementById('btn-view');
const btnCopter = document.getElementById('btn-copter');
const btnJetpack = document.getElementById('btn-jetpack');
const btnCloud = document.getElementById('btn-cloud');
const btnBroom = document.getElementById('btn-broom');
const btnGuide = document.getElementById('btn-guide');
const btnToolbox = document.getElementById('btn-toolbox');
const elToolboxDrawer = document.getElementById('toolbox-drawer');
const elRoutePills = document.getElementById('tb-route-pills');
const elUmbPills = document.getElementById('tb-umb-pills');
const btnWhirlwind = document.getElementById('btn-whirlwind');
const btnHelp = document.getElementById('btn-help');
const btnCloseHelp = document.getElementById('btn-close-help');
const elHelpDrawer = document.getElementById('help-drawer');
const elFpsCrosshair = document.getElementById('fps-crosshair');
const minimapCanvas = document.getElementById('minimap-canvas');
const elCoordX = document.getElementById('coord-x');
const elCoordY = document.getElementById('coord-y');
const elCoordH = document.getElementById('coord-h');
const elZeldaBanner = document.getElementById('zelda-banner');
const elZbTitleZh = document.getElementById('zb-title-zh');
const elZbSubEn = document.getElementById('zb-sub-en');

function exitPointerLockSafe() {
  if (document.pointerLockElement && document.exitPointerLock) {
    try {
      document.exitPointerLock();
    } catch (_) {}
  }
}

function closeHelpDrawer() {
  if (!elHelpDrawer) return;
  elHelpDrawer.classList.remove('visible');
  elHelpDrawer.setAttribute('aria-hidden', 'true');
  if (btnHelp) btnHelp.classList.remove('active');
}

function toggleHelpDrawer() {
  if (!elHelpDrawer) return;
  audio.playSoftClick();
  const next = !elHelpDrawer.classList.contains('visible');
  if (next) {
    btnAudio.classList.remove("active");
    exitPointerLockSafe();
    closeToolbox();
    elGuidePanel.classList.remove('visible');
    elAudioPanel.classList.remove('visible');
    if (btnGuide) btnGuide.classList.remove('active');
  }
  elHelpDrawer.classList.toggle('visible', next);
  elHelpDrawer.setAttribute('aria-hidden', next ? 'false' : 'true');
  if (btnHelp) btnHelp.classList.toggle('active', next);
}

function updateViewModeUI() {
  const isFP = viewMode === 'first_person';
  if (btnView) {
    setBtnContent(btnView, isFP ? '🎯' : '👁️', isFP ? '第一人称' : '第三人称');
    btnView.classList.toggle('active', isFP);
    btnView.title = isFP ? '当前：第一人称 FPS 视角（点击切回第三人称 / Q）' : '当前：第三人称视角（点击切换第一人称 / Q）';
  }
}

function setViewMode(mode, announce = true) {
  if (viewMode === mode) return;
  viewMode = mode;
  updateViewModeUI();
  audio.playSoftClick();
  if (mode === 'first_person') {
    isOverview = false;
    btnOverview.classList.remove('active');
    fpPitch = 0.04;
    if (announce) {
      showToast(
        '🎯 已切换：第一人称视角 (FPS)',
        '支持 Apex 手感冲刺奔跑（Shift）、跳跃/蹬墙跳（Space）与空中变向！点击画面可自由转动视角，按 Q 切回第三人称。',
        4400
      );
    }
  } else {
    exitPointerLockSafe();
    if (announce) {
      showToast('👁️ 已切换：第三人称绘本视角', '按 Q 可随时切回第一人称视角，保留完整 Apex 跑跳手感。', 3000);
    }
  }
}

function toggleViewMode() {
  if (!isStarted) startExperience();
  setViewMode(viewMode === 'third_person' ? 'first_person' : 'third_person', true);
}

function setBtnContent(btn, icon, label) {
  if (!btn) return;
  const icoEl = btn.querySelector('.btn-ico');
  const lblEl = btn.querySelector('.btn-lbl');
  if (icoEl) icoEl.textContent = icon;
  else btn.textContent = icon;
  if (lblEl && label !== undefined) lblEl.textContent = label;
}

function closeToolbox() {
  if (!elToolboxDrawer) return;
  elToolboxDrawer.inert=true;
  btnToolbox.setAttribute('aria-expanded','false');
  elToolboxDrawer.classList.remove('visible');
  elToolboxDrawer.setAttribute('aria-hidden', 'true');
  if (btnToolbox) btnToolbox.classList.remove('active');
}

function toggleToolbox() {
  if (!elToolboxDrawer) return;
  audio.playSoftClick();
  const next = !elToolboxDrawer.classList.contains('visible');
  if (next) {
    btnAudio.classList.remove("active");
    exitPointerLockSafe();
    closeHelpDrawer();
    elGuidePanel.classList.remove('visible');
    elAudioPanel.classList.remove('visible');
    if (btnGuide) btnGuide.classList.remove('active');
    closeWardrobe();
    closeWorldMapModal();
  }
  elToolboxDrawer.inert=!next;
  btnToolbox.setAttribute('aria-expanded',String(next));
  elToolboxDrawer.classList.toggle('visible', next);
  elToolboxDrawer.setAttribute('aria-hidden', next ? 'false' : 'true');
  if (btnToolbox) btnToolbox.classList.toggle('active', next);
}

const elWardrobePanel = document.getElementById('wardrobe-panel');
const btnCloseWardrobe = document.getElementById('btn-close-wardrobe');
const btnWdQueen = document.getElementById('wd-char-queen');
const btnWdGeneral = document.getElementById('wd-char-general');
const elWdTabs = document.getElementById('wd-tabs');
const elWdGrid = document.getElementById('wd-grid');
const btnWdRandom = document.getElementById('btn-wd-random');
const btnWdReset = document.getElementById('btn-wd-reset');

let isWardrobeOpen = false;
let wardrobeTab = 'sets';
let wardrobeYaw = 0.24;

await revealStage(.92,"绘制旅行地图…");
const minimap = minimapCanvas
  ? createMinimap(minimapCanvas, {
      landmarks: [
        { kind:'home', dir:HOUSE_SPOTS[1].dir,accent:'#57baa8' },
        { kind:'court', dir:courtNormal,accent:'#4199ce' },
        { kind: 'home', dir: HOUSE_SPOTS[0].dir, accent: '#d97a54' },
        { kind: 'train', dir: skyTrain.stationDir, accent: '#e8b948' },
        { kind: 'stone', dir: world.piggyStoneDir, accent: '#9b96a8' },
        { kind: 'naiwa', dir: world.naiwaInfo.dir, accent: '#f2c14e' },
        { kind: 'mouse', dir: world.steamingEvent.kitchenDir, accent: '#e0895c' },
        { kind: 'wind', dir: ANCHORS.kelvinGrove, accent: '#6eb886' },
        { kind: 'snow', dir: ANCHORS.snowMountain, accent: '#79b8e6' },
        { kind: 'obs', dir: world.wonders[0].dir, accent: '#7b87d6' },
        { kind: 'tower', dir: ANCHORS.guardianPass, accent: '#e3905c' },
        { kind: 'lake', dir: ANCHORS.starlightLake, accent: '#58b7cc' },
        { kind: 'airport', dir: hub, accent: '#185662' },
        { kind: 'liberty', dir: world.liberty.dir, accent: '#378d80' },
        { kind: 'rose', dir: new THREE.Vector3(0.06, 0.992, 0.11).normalize(), accent: '#e87893' },
      ],
    })
  : null;

// Zelda: Breath of the Wild Style Location Discovery Banner System (Fade-in / Fade-out with per-place cooldown!)
const zeldaBannerCooldowns = new Map();
let zeldaBannerTimer = null;
let zeldaLastGlobalAt = 0;
let lastCoordStr = '';
let pendingBiomeId = '';
let pendingBiomeDwell = 0;

function showZeldaBanner(titleZh, subEn, key = titleZh, force = false) {
  if (!elZeldaBanner || !isStarted || isWardrobeOpen || isOverview) return;
  const now = performance.now();
  const lastAt = zeldaBannerCooldowns.get(key) || 0;
  // Calm Zelda-style pacing: 45s per macro region + 10s global spacing so titles NEVER spam!
  if (!force && (now - lastAt < 45000 || now - zeldaLastGlobalAt < 10000)) return;
  zeldaBannerCooldowns.set(key, now);
  zeldaLastGlobalAt = now;

  if (elZbTitleZh) elZbTitleZh.textContent = titleZh;
  if (elZbSubEn) elZbSubEn.textContent = subEn || 'PIGGY KINGDOM';
  // Restart subtle hairline animation cleanly
  elZeldaBanner.classList.remove('visible');
  void elZeldaBanner.offsetWidth;
  elZeldaBanner.classList.add('visible');
  elZeldaBanner.setAttribute('aria-hidden', 'false');

  clearTimeout(zeldaBannerTimer);
  zeldaBannerTimer = setTimeout(() => {
    elZeldaBanner.classList.remove('visible');
    elZeldaBanner.setAttribute('aria-hidden', 'true');
  }, 3600);
}

let toastTimer = null;
let dialogueQueueTimers = [];
let isDialoguePlaying = false;
// Local discovery cards leave the four regional dialogue pools unchanged.

let currentBiomeId = '';
let nearestWonder = null;
let nearCookedMeatDock = false;
let greeting=null;
let nearTrainStation = false;
let wasNearTrainStation = false;
let nearNaiwa = false;
let wasNearNaiwa = false;
let nearestMeadowCat = null;
let nearbyMemory = null;
let playingMemory = null;

function speakerNameToKey(speaker) {
  if (!speaker) return 'queen';
  if (speaker.includes('将军')) return 'general';
  if (speaker.includes('鼠')) return 'mouse';
  if (speaker.includes('售票')) return 'ticket';
  if (speaker.includes('猫')) return 'cat';
  if (speaker.includes('奶娃')) return 'naiwa';
  return 'queen';
}

function clearDialogueQueue() {
  playingMemory = null;
  for (const id of dialogueQueueTimers) clearTimeout(id);
  dialogueQueueTimers = [];
  for (const k of ['queen', 'general', 'mouse', 'ticket', 'cat', 'naiwa']) {
    clearTimeout(bubbleTimers[k]);
    bubbleActive[k] = false;
    if (bubbleEls[k]) bubbleEls[k].classList.remove('visible');
  }
  isDialoguePlaying = false;
}

function showToast(title, body, duration = 5600) {
  elToastTitle.textContent = title;
  elToastBody.textContent = body;
  elToast.classList.add('visible');
  document.body.classList.add('toast-open');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    elToast.classList.remove('visible');
    document.body.classList.remove('toast-open');
  }, duration);
}

/**
 * Displays a floating 3D-tracked speech bubble directly above the speaking character's head!
 */
function showDialogue(speaker, text, duration = 4800) {
  const key = speakerNameToKey(speaker);
  const el = bubbleEls[key];
  if (!el) return;
  const txtEl = el.querySelector('.ob-text');
  if (txtEl) txtEl.textContent = text;
  bubbleActive[key] = true;
  el.classList.add('visible');
  clearTimeout(bubbleTimers[key]);
  bubbleTimers[key] = setTimeout(() => {
    bubbleActive[key] = false;
    el.classList.remove('visible');
  }, duration);
}

// Wire Mouse Chef's「流水蒸肉」announcements + Non-Active Companion Reminder Bubble!
if (world.steamingEvent) {
  world.steamingEvent.onEventMessage = (_who, text) => {
    if (playingMemory) return;
    showDialogue('鼠鼠大厨', text, 5200);
    if (isStarted) {
      showToast('🍲 河畔随机事件 · 流水蒸肉', text.replace(/[“”]/g, ''), 4600);
    }
  };
  world.steamingEvent.onCompanionRemind = () => {
    if (!isStarted || playingMemory) return;
    const compName = companionChar.model.nameZh;
    const msg =
      companionChar === generalState
        ? '“陛下快看！鼠鼠大厨已经把鲜肉放到河面上开始做「流水蒸肉」啦，漂到下游就会慢慢蒸好哦！”'
        : '“快看溪水！鼠鼠大厨已经开始制作「流水蒸肉」啦，鲜肉正借着河底地热慢慢变熟呢！”';
    setTimeout(() => {
      if (!playingMemory) showDialogue(compName, msg, 5400);
    }, 650);
  };
}

// Wire「天上掉猫猫」Translucent Lucky Sky-Kitty Meteor Event & Sweet Couple Dialogues!
skyCat.onStartFalling = (targetChar) => {
  if (!isStarted) return;
  const compName = companionChar.model.nameZh;
  const spotLine =
    companionChar === generalState
      ? '“陛下快抬头！天上掉下一只亮晶晶的透明猫猫流星，正朝您飞过来呢！”'
      : '“快看天上！有一只半透明的星光小猫流星正软乎乎朝你飘下来啦！”';
  showDialogue(compName, spotLine, 2600);
};

skyCat.onLanding = (targetChar) => {
  audio.playWonderChime();
  targetChar.inspectTimer = 2.6;
  showToast(
    '🐱 幸运随机事件 · 天上掉猫猫！',
    '一只透明发光的小猫流星软乎乎地降落在猪猪脸上，留下满身金色星光，今天一定会有超级好运！',
    6200
  );
  const isQueenTarget = targetChar === queenState;
  playDailyScript({
    lines: isQueenTarget
      ? [
          { speaker: '猪猪国王', text: '“呀！透明发光的小猫流星软乎乎地落在我的鼻尖上啦，黑框眼镜都沾满金色星光了～”' },
          { speaker: '猪将军', text: '“哈哈，传说被天降透明猫猫贴过脸颊，猪猪国王一整天都会被好运紧紧包围呢！”' },
        ]
      : [
          { speaker: '猪将军', text: '“呜哇！一只暖呼呼的透明星光小猫直接落在我脸上啦，痒痒的又好温柔！”' },
          { speaker: '猪猪国王', text: '“快许个愿吧！天上掉猫猫可是猪猪国最浪漫、最带来好运的星光奇迹哦！”' },
        ],
  });
};

// Wire Healing「暴风雨小龙卷风 · 撑伞飘浮慢降落」Wonder Event!
function findSafeWhirlwindLanding(fromDir) {
  const up = fromDir.clone().normalize();
  const ref = Math.abs(up.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  const t1 = new THREE.Vector3().crossVectors(up, ref).normalize();
  const t2 = new THREE.Vector3().crossVectors(up, t1).normalize();
  for (let attempt = 0; attempt < 24; attempt++) {
    const a = (attempt / 24) * Math.PI * 2 + Math.random() * 0.4;
    const distArc = 0.16 + (attempt % 3) * 0.045; // ~5.5m - 8.5m gentle downwind drift!
    const cand = up
      .clone()
      .addScaledVector(t1, Math.cos(a) * distArc)
      .addScaledVector(t2, Math.sin(a) * distArc)
      .normalize();
    // Never land through a cottage roof, on a bridge deck, or inside/under the elevated train station!
    const nearHouse = world.walkableHouses.some((h) => cand.distanceTo(h.dir) * WATER_R < 4.4);
    const nearStation = skyTrain && cand.distanceTo(skyTrain.stationDir) * WATER_R < 5.4;
    const walkInfo = getWalkableRadius(cand);
    if (!nearHouse && !nearStation && !walkInfo.onBridge && isDryOrBridge(cand) && getObstacleClearance(cand, null) > 0.85) {
      return cand;
    }
  }
  return up.clone();
}

whirlwind.onApproach = (targetChar) => {
  if (!isStarted) return;
  audio.playWhirlwindBreeze();
  const compName = companionChar.model.nameZh;
  showToast(
    '🌪️ 治愈奇遇 · 调皮的软风小龙卷来啦！',
    '一阵带着花瓣和星光的微风旋涡卷过来啦——快撑开小伞，随风飘上半空慢慢降落吧！',
    5600
  );
  showDialogue(
    compName,
    companionChar === generalState
      ? '“陛下快抓紧小伞！一阵软绵绵的小龙卷风卷过来啦，别怕，撑伞就能慢慢飘下来！”'
      : '“快把小伞撑开！这阵调皮的童话旋风要把我们带上云端看风景啦！”',
    3600
  );
};

whirlwind.onLiftOff = (targetChar) => {
  audio.playUmbrellaToggle(true);
  showDialogue(
    targetChar.model.nameZh,
    '“哇——被微风托着飞起来啦！撑着小伞俯瞰整个猪猪国好治愈呀～”',
    4200
  );
};

whirlwind.onLanded = (targetChar) => {
  audio.playWonderChime();
  const info = getWalkableRadius(targetChar.dir);
  audio.playLandingThud(getSurfaceType(targetChar.dir, info));
  targetChar.inspectTimer = 2.0;
  playDailyScript({
    lines: [
      {
        speaker: targetChar.model.nameZh,
        text: '“软绵绵地落地啦！举着小伞像龙猫乘风一样慢慢飘下来，一点也不晕还超级好玩呢～”',
      },
      {
        speaker: companionChar.model.nameZh,
        text: '“嘿嘿，我一直追在下面接住你呢！下次刮起风来，咱们再一起打伞飘一程吧！”',
      },
    ],
  });
};

function triggerWhirlwindWonder() {
  audio.unlock();
  if (!isStarted) startExperience();
  if (flightGadgets.isFlying) {
    showToast('🚁 正在高空飞行中', '先按 3 / 4 降落回草地，就能体验龙卷风撑伞飘浮奇遇啦！', 3200);
    return;
  }
  if (skyTrain.isRiding) {
    showToast('🚂 正在乘坐小火车', '先按 Space / B 下车，就能在草坡上遇见调皮的龙卷风奇遇啦！', 3200);
    return;
  }
  if (isCharInsideAnyHouse(activeChar)) {
    showToast('🏠 正在温暖小屋内', '走出猪猪之家来到户外草地，就能体验龙卷风撑伞飘浮啦！', 3200);
    return;
  }
  whirlwind.trigger(activeChar, findSafeWhirlwindLanding, true);
}

// --- FLYING PLAY GADGETS: 🚁 竹蜻蜓 (3) & 🚀 绘本喷气背包 (4) ---
function findNearestSafeDryLand(fromDir) {
  const up = fromDir.clone().normalize();
  const isSpotSafe = (cand) => {
    const nearHouse = world.walkableHouses.some((h) => cand.distanceTo(h.dir) * WATER_R < 4.2);
    const nearStation = skyTrain && cand.distanceTo(skyTrain.stationDir) * WATER_R < 5.0;
    const walkInfo = getWalkableRadius(cand);
    return !nearHouse && !nearStation && !walkInfo.onBridge && isDryOrBridge(cand) && getObstacleClearance(cand, null) > 0.45;
  };
  if (isSpotSafe(up)) return up;
  const ref = Math.abs(up.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  const t1 = new THREE.Vector3().crossVectors(up, ref).normalize();
  const t2 = new THREE.Vector3().crossVectors(up, t1).normalize();
  for (let ring = 1; ring <= 8; ring++) {
    const rAng = ring * 0.035;
    const steps = 12;
    for (let k = 0; k < steps; k++) {
      const a = (k / steps) * Math.PI * 2;
      const cand = up.clone().addScaledVector(t1, Math.cos(a) * rAng).addScaledVector(t2, Math.sin(a) * rAng).normalize();
      if (isSpotSafe(cand)) return cand;
    }
  }
  return findSafeWhirlwindLanding(up);
}

function updateFlightGadgetUI() {
  const m = flightGadgets.mode;
  if (btnCopter) {
    btnCopter.classList.toggle('active', m === 'copter');
    setBtnContent(btnCopter, '🚁', m === 'copter' ? '降落蜻蜓' : '竹蜻蜓');
  }
  if (btnJetpack) {
    btnJetpack.classList.toggle('active', m === 'jetpack');
    setBtnContent(btnJetpack, '🚀', m === 'jetpack' ? '关闭喷气' : '喷气背包');
  }
  if (btnCloud) {
    btnCloud.classList.toggle('active', m === 'cloud');
    setBtnContent(btnCloud, '☁️', m === 'cloud' ? '降落浮云' : '筋斗云');
  }
  if (btnBroom) {
    btnBroom.classList.toggle('active', m === 'broom');
    setBtnContent(btnBroom, '🧹', m === 'broom' ? '收起扫帚' : '魔女扫帚');
  }
}

function stopFlightImmediatelyAndGround() {
  if (!flightGadgets.isFlying) return;
  const safe = findNearestSafeDryLand(activeChar.dir);
  flightGadgets.forceStopImmediate();
  activeChar.dir.copy(safe);
  activeChar.jumpY = 0;
  activeChar.velY = 0;
  companionChar.jumpY = 0;
  companionChar.velY = 0;
  updateFlightGadgetUI();
}

function toggleFlightGadget(mode) {
  audio.unlock();
  if (!isStarted) startExperience();
  if (skyTrain.isRiding) {
    showToast('🚂 正在乘坐小火车', '先按 Space / B 下车，就能戴上飞行道具飞上天空啦！', 3200);
    return;
  }
  if (whirlwind.isActive) {
    showToast('🌪️ 正在随风飘浮', '等小猪撑着小伞安全落地后，再起飞吧！', 3000);
    return;
  }
  if (isCharInsideAnyHouse(activeChar)) {
    showToast('🏠 正在温暖小屋内', '先走出猪猪之家来到户外草地，再起飞不会撞到屋顶哦！', 3200);
    return;
  }

  if (flightGadgets.mode === mode && !flightGadgets.isLanding) {
    flightGadgets.requestLanding(findNearestSafeDryLand(activeChar.dir));
    audio.playGadgetToggle(mode, false);
    const landTitles = {
      copter: '🚁 竹蜻蜓缓缓降落中',
      jetpack: '🚀 喷气背包轻柔着陆中',
      cloud: '☁️ 筋斗云轻轻飘落草地',
      broom: '🧹 魔女扫帚优雅降落中',
    };
    showToast(landTitles[mode] || '✨ 轻柔着陆中', '两只小猪正稳稳降落回柔软的草地上～', 2600);
    updateFlightGadgetUI();
    return;
  }

  flightGadgets.startFlight(mode, false);
  audio.playGadgetToggle(mode, true);
  updateFlightGadgetUI();

  if (mode === 'copter') {
    showToast(
      '🚁 竹蜻蜓起飞！',
      '两只小猪并肩飞上云端啦！WASD 可自由飞越河流与树冠，按住 Space 爬升，再按 3 轻柔降落。',
      4600
    );
    if (!isDialoguePlaying) {
      const copterLines = [
        '“带上竹蜻蜓飞上天空啦！从云朵旁边俯瞰猪猪国，风车和小溪都变得毛茸茸的～”',
        '“呼呼呼～竹叶转得真轻快！快跟上，我们一起飞去樱花树顶上吹晚风！”',
      ];
      showDialogue(activeChar.model.nameZh, copterLines[Math.floor(Math.random() * copterLines.length)], 4200);
    }
  } else if (mode === 'jetpack') {
    showToast(
      '🚀 绘本喷气背包点火起飞！',
      '双筒尾焰喷出软软的云朵与星光！WASD 飞驰、按住 Space 冲向高空，再按 4 稳稳着陆。',
      4600
    );
    if (!isDialoguePlaying) {
      const jetLines = [
        '“绘本喷气背包点火成功！身后拖着一串奶油云朵和金色星火，好酷又好治愈呀～”',
        '“呜呼——并肩飞过 Kelvin Grove 大风车顶上啦！高空的微风吹得星空斗篷猎猎作响！”',
      ];
      showDialogue(activeChar.model.nameZh, jetLines[Math.floor(Math.random() * jetLines.length)], 4200);
    }
  } else if (mode === 'cloud') {
    showToast(
      '☁️ 召唤奶油筋斗云！',
      '两只小猪稳稳踩上软绵绵的浮云啦！WASD 云海冲浪、按住 Space 升高，再按 5 轻柔落地。',
      4600
    );
    if (!isDialoguePlaying) {
      const cloudLines = [
        '“踩在软乎乎的筋斗云上飘起来啦！脚底像踩进温热的棉花糖里一样舒服～”',
        '“快看，我们的云朵尾巴还会掉金色小星星呢，一起去云海里散散步吧！”',
      ];
      showDialogue(activeChar.model.nameZh, cloudLines[Math.floor(Math.random() * cloudLines.length)], 4200);
    }
  } else if (mode === 'broom') {
    showToast(
      '🧹 魔女飞天扫帚起航！',
      '挂着小星灯的飞天扫帚洒满粉金星尘！WASD 自由穿梭、按住 Space 爬升，再按 6 收起降落。',
      4600
    );
    if (!isDialoguePlaying) {
      const broomLines = [
        '“骑上挂着小星灯的魔女扫帚啦！好像《魔女宅急便》一样乘着晚风去给云朵送信～”',
        '“红蝴蝶结在风里飘起来啦！从树梢顶上悄悄飞过猪猪之家好浪漫呀！”',
      ];
      showDialogue(activeChar.model.nameZh, broomLines[Math.floor(Math.random() * broomLines.length)], 4200);
    }
  }
}

flightGadgets.onAutoStart = (mode) => {
  updateFlightGadgetUI();
  audio.playGadgetToggle(mode, true);
  if (!isDialoguePlaying && isStarted) {
    const autoMap = {
      copter: [
        '“走累啦，戴上竹蜻蜓飞到半空慢慢兜一圈风吧～”',
        '“快戴好竹蜻蜓！我们飞过这条小溪去对面山坡晒晒太阳吧～”',
      ],
      jetpack: [
        '“偷偷掏出绘本喷气背包点火！一起拖着云朵小尾巴飞一程吧～”',
        '“喷气背包启动！从云端俯瞰风车、雪峰和银带小溪太治愈啦！”',
      ],
      cloud: [
        '“召唤两朵软软的筋斗云！踩着奶油云朵慢慢飘过山谷好惬意呀～”',
        '“站稳筋斗云啦！今天不想走路，就靠微风把我们吹去风景最好的地方吧～”',
      ],
      broom: [
        '“换上魔女飞天扫帚！点亮柄头小星灯，一起像童话魔女一样飞过屋顶吧～”',
        '“扫帚洒下一路金色星尘啦！去 Kelvin Grove 风车上面转一圈再下来吧！”',
      ],
    };
    const pool = autoMap[mode] || autoMap.copter;
    showDialogue(activeChar.model.nameZh, pool[Math.floor(Math.random() * pool.length)], 4400);
  }
};

flightGadgets.onAutoLanded = (mode) => {
  updateFlightGadgetUI();
  audio.playGadgetToggle(mode, false);
};

// Wire Ticket-Seller Piggy lively ambient chatter & Meadow Cat cute chatter bubbles!
if (skyTrain.ticketPiggyInfo) {
  skyTrain.ticketPiggyInfo.onChatter = (line) => {
    if (!isStarted) return;
    showDialogue('售票员猪猪', line, 4800);
  };
}
worldCats.setOnCatChatter((cat, line) => {
  if (!isStarted || skyTrain.isRiding || playingMemory) return;
  activeSpeakingCat = cat;
  const spEl = bubbleEls.cat && bubbleEls.cat.querySelector('.ob-speaker');
  if (spEl) spEl.textContent = `🐱 小猫「${cat.nameZh}」`;
  showDialogue('小猫', line, 4400);
});

// Wire Authentic Secret Memory Event: Shooting Star Landing on a Meadow Cat's Face!
worldCats.setOnStarLanded((cat) => {
  audio.playWonderChime();
  showToast(
    `✨ 星光小秘密 · 流星落在了小猫「${cat.nameZh}」的脸上`,
    '一颗金色流星轻轻落在了草地小猫的鼻尖上，泛起温柔的星尘微光。',
    6400
  );
  playDailyScript({
    lines: [
      {
        speaker: '猪将军',
        text: `“陛下快看那只小猫「${cat.nameZh}」——星星会落在人的脸上，也会落在猫猫的脸上。”`,
      },
      {
        speaker: '猪猪国王',
        text: '“哇……落满星光的小猫好温柔呀，这是只属于我们俩的小秘密呢！”',
      },
    ],
  });
});

function toggleTrainRide() {
  audio.unlock();
  audio.playSoftClick();
  if (!isStarted) startExperience();

  if (whirlwind.isActive) {
    showToast('🌪️ 正在随风飘浮', '等小猪撑着小伞软绵绵落地后，再乘坐海云台小火车吧！', 3000);
    return;
  }
  stopFlightImmediatelyAndGround();

  if (skyTrain.isRiding) {
    const landDir = skyTrain.exitTrain();
    const ref = Math.abs(landDir.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
    const side = new THREE.Vector3().crossVectors(landDir, ref).normalize();
    const back = new THREE.Vector3().crossVectors(side, landDir).normalize();
    queenState.dir.copy(landDir);

    // Find a strictly dry & obstacle-free landing spot right beside Queen for General!
    let bestComp = landDir.clone();
    for (const [sx, bx] of [[0.045, 0], [-0.045, 0], [0, 0.045], [0, -0.045]]) {
      const cand = landDir.clone().addScaledVector(side, sx).addScaledVector(back, bx).normalize();
      if (isDryOrBridge(cand) && getObstacleClearance(cand, null) >= 0) {
        bestComp = cand;
        break;
      }
    }
    generalState.dir.copy(bestComp);
    queenState.vel.set(0, 0, 0);
    generalState.vel.set(0, 0, 0);
    queenState.jumpY = 0;
    generalState.jumpY = 0;
    queenState.velY = 0;
    generalState.velY = 0;
    realignCamHeadingToActiveChar();
    if (btnTrain) btnTrain.classList.remove('active');
    const exitLines = [
      '“刚才坐在小火车窗边看猪猪国的感觉真像翻开了一本会动的童话书呀！”',
      '“小火车摇摇晃晃的好舒服，下车吹吹草坡上的微风也刚刚好呢～”',
      '“从高架轨道上看下面的小溪和风车好迷你呀，下次黄昏我们再来坐一圈吧！”',
      '“平安落地啦！牵好小手，继续去前面看看有没有散步的小猫吧～”',
    ];
    showToast('🚂 已安全下车', '猪猪国王与猪将军牵着手走下了天空胶囊小火车。', 3200);
    showDialogue('猪猪国王', exitLines[Math.floor(Math.random() * exitLines.length)], 4000);
  } else {
    const pod = skyTrain.boardTrain(activeChar.dir);
    isOverview = false;
    btnOverview.classList.remove('active');
    if (btnTrain) btnTrain.classList.add('active');
    showToast(
      `🚂 已登上釜山海云台天空胶囊（${pod.nameZh}号）`,
      '猪猪国王与猪将军并排坐在靠窗小桌旁环游星球！按 E / Space / B 可随时下车。',
      5400
    );
    const boardScripts = [
      [
        { speaker: '猪猪国王', text: `“哇，坐进${pod.nameZh}色的海云台天空胶囊小火车啦！靠窗看小溪和风车好治愈呀～”` },
        { speaker: '猪将军', text: '“陛下坐稳了！我们就这样并排坐在一起，慢慢绕着猪猪国看一整圈风景吧！”' },
      ],
      [
        { speaker: '猪将军', text: `“${pod.nameZh}号车厢的视野真棒，整片 Kelvin Grove 山丘和云海都在窗外慢慢滑过去呢！”` },
        { speaker: '猪猪国王', text: '“车厢轻轻摇晃着，像坐在漂浮在云端的移动小书房里一样安心～”' },
      ],
      [
        { speaker: '猪猪国王', text: '“咔嚓咔嚓……坐在靠窗双人座上，连时间都跟着铁轨慢下来了呢。”' },
        { speaker: '猪将军', text: '“只要能这样陪陛下一起看窗外风景，绕着星球转多少圈我都乐意！”' },
      ],
    ];
    playDailyScript({ lines: boardScripts[Math.floor(Math.random() * boardScripts.length)] });
  }
}

function playDailyScript(script) {
  clearDialogueQueue();
  isDialoguePlaying = true;
  audio.playSoftClick();

  const lineDuration = 4200;
  script.lines.forEach((line, idx) => {
    const tId = setTimeout(() => {
      showDialogue(line.speaker, line.text, lineDuration - 250);
    }, idx * lineDuration);
    dialogueQueueTimers.push(tId);
  });

  const endId = setTimeout(() => {
    isDialoguePlaying = false;
    playingMemory = null;
  }, script.lines.length * lineDuration + 600);
  dialogueQueueTimers.push(endId);
}

function triggerDailyConversation() {
  const biome = getBiomeAt(activeChar.dir);
  const tInfo = getTimePhaseInfo(dayCycleT);
  const script = dialogueManager.pickScript(biome.id, tInfo.id);
  playDailyScript(script);
}

let lastCount=0, badgeTimeout;
function updateWonderHUD() {
  const done = world.wonders.filter((w) => w.activated).length;
  elWonderCount.textContent = `${done} / ${world.wonders.length}`;
  const pill=elWonderCount.parentElement;
  if(done>lastCount){
    clearTimeout(badgeTimeout);
    pill.classList.add('earned');
    badgeTimeout=setTimeout(()=>pill.classList.remove('earned'),4400);
  }
  lastCount=done;
  renderGuideList();
}

function teleportToDir(targetDir, lookTargetDir, greetingText) {
  framedMemory = null;
  if (whirlwind.isActive) {
    showToast('🌪️ 正在随风飘浮', '等小猪撑着小伞安全落地后，再传送去下一个景点吧！', 3000);
    return;
  }
  stopFlightImmediatelyAndGround();
  if (skyTrain.isRiding) toggleTrainRide();
  clearDialogueQueue();
  const safeTarget = isDryOrBridge(targetDir) ? targetDir.clone() : activeChar.dir.clone();
  activeChar.dir.copy(safeTarget);
  activeChar.vel.set(0, 0, 0);
  activeChar.jumpY = 0;
  activeChar.velY = 0;
  if (lookTargetDir) {
    const lookDiff = lookTargetDir.clone().sub(activeChar.dir);
    if (lookDiff.lengthSq() > 1e-4) activeChar.forward.copy(lookDiff).normalize();
  }
  if (activeChar.forward.lengthSq() < 1e-4) activeChar.forward.set(0, 0, 1);
  const compCand = safeTarget.clone().addScaledVector(activeChar.forward, -0.055).normalize();
  companionChar.dir.copy(isDryOrBridge(compCand) && getObstacleClearance(compCand, null) >= 0 ? compCand : safeTarget);
  companionChar.vel.set(0, 0, 0);
  realignCamHeadingToActiveChar();
  isOverview = false;
  btnOverview.classList.remove('active');
  if (greetingText) showDialogue(activeChar.model.nameZh, greetingText, 4000);
}

function playMemory(id) {
  // A passing river event shouldn't obscure the reunion.
  clearTimeout(toastTimer);
  elToast.classList.remove('visible');
  document.body.classList.remove('toast-open');
  playDailyScript(TRAVEL_MEMORIES[id]);
  playingMemory = id;
}

function visitMemory(id) {
  if (id === 'airport') {
    if (!whirlwind.isActive) setActionMode('manual', false);
    teleportToDir(atHub(-2.3,3.3), atHub(-2.3,0), null);
    if (!whirlwind.isActive) {framedMemory='airport';
      companionChar.dir.copy(atHub(-.8,3.4));companionChar.forward.copy(activeChar.forward);}
    return;
  }
  const { view, dir } = world[id];
  teleportToDir(view, dir, null);
  if (whirlwind.isActive) return;
  // Leave a gap between the two silhouettes and keep the plinth visible.
  const side = new THREE.Vector3().crossVectors(view, dir).normalize();
  for (const sign of [1, -1]) {
    const spot = view.clone().addScaledVector(side, sign * 1.96 / WATER_R).normalize();
    if (isDryOrBridge(spot) && getObstacleClearance(spot, activeChar.dir) > .1) {
      companionChar.dir.copy(spot);
      companionChar.forward.copy(dir).sub(spot).normalize();
      break;
    }
  }
  elZeldaBanner?.classList.remove('visible');
  framedMemory = id;
  playMemory(id);
  if (actionMode === 'idle_roam') roamState.pauseTimer = 13.2;
}

function newDestinations(){
  return [
    {icon:'🎾',name:'蓝湾网球场',dir:courtNormal,desc:'澳网蓝色硬地 · 按 E 开球，落地时按空格回击。',go:()=>{
      setActionMode("manual",false);teleportToDir(courtDir(0,9.2),courtNormal,null);
      camDist=8;camPitch=.48;
    }},
    ...relatives.map((p,i)=>({name:['猪妈妈的小屋 · 猪将军的妈妈','小羊 · 猪大王的家人','龙虾妈妈 · 猪大王的妈妈'][i],
      dir:p.dir,icon:['🏡','🐑','🦞'][i],desc:'在屋前草地上散步，靠近后按 E 打招呼。',go:()=>{
        setActionMode("manual",false);teleportToDir(p.landing,p.dir,null);camDist=5.55;camPitch=.105;camHeading.applyAxisAngle(activeChar.dir,.27);
      }})),

  ];
}
function buildWorldMapDestinations() {
  if (!elMapDestGrid) return;
  elMapDestGrid.innerHTML = '';

  const houseSpot = HOUSE_SPOTS[0];
  const houseFront = houseSpot.dir.clone().add(new THREE.Vector3(0.06, 0.02, 0.08)).normalize();

  const items = [
    ...newDestinations(),
    {
      icon: '🏠',
      name: '猪猪之家（独立野外小屋）',
      dir: houseSpot.dir,
      desc: '安静坐落在野外草坡的小屋，可推门走入屋内喝茶烤火。',
      go: () => teleportToDir(houseFront, houseSpot.dir, '“回到我们安静又温馨的野外猪猪之家啦，快进屋歇歇脚吧！”'),
    },
    {
      icon: '🚂',
      name: '釜山天空胶囊车站 · 售票亭',
      dir: skyTrain.stationDir,
      desc: '开阔野外草甸车站，可走上木梯登上站台，找售票员猪猪检票乘车。',
      go: () => {
        teleportToDir(skyTrain.boardSpotDir, skyTrain.stationDir, null);
        showDialogue('售票员猪猪', skyTrain.ticketPiggyInfo.nextLine(), 5000);
      },
    },
    {
      icon: '🌟',
      name: '神秘彩蛋 · 寻找奶娃',
      dir: world.naiwaInfo.dir,
      desc: '在南坡开阔花草丘陵偶遇圆滚滚的「奶娃」，领取「奶娃的祝福」！',
      go: () => {
        const front = world.naiwaInfo.dir.clone().add(new THREE.Vector3(0.08, 0.04, 0.06)).normalize();
        teleportToDir(front, world.naiwaInfo.dir, null);
        showDialogue('奶娃', '“嘿嘿，被你们找到啦！摸摸我圆滚滚的小肚子，按 E 领取「奶娃的祝福」吧～”', 5200);
      },
    },
    {
      icon: '🗽',
      name: '猪猪自由女神像',
      dir: world.liberty.dir,
      desc: '沿银带主桥西岸的岔路，看七芒冠和金色火炬。',
      go: () => visitMemory('liberty'),
    },
    {
      icon: '✈️',
      name: '猪猪国国际机场',
      dir: hub,
      desc: '找售票员猪猪验票，乘双水獭小飞机去瓦努阿图 · 塔那岛。',
      go: () => visitMemory('airport'),
    },
    ...world.wonders.map((w) => ({
      icon:
        w.id === 'piggyStone'
          ? '🪨'
          : w.id === 'mouseKitchen'
            ? '🐭'
            : w.id === 'observatory'
              ? '🔭'
              : w.id === 'riverLanterns'
                ? '🌊'
                : w.id === 'snowAurora'
                  ? '🏔️'
                  : w.id === 'guardianBeacon'
                    ? '🏮'
                    : w.id === 'kelvinWindTurbine'
                      ? '💨'
                      : w.id === 'starlightBell'
                        ? '⭐'
                        : '📜',
      name: w.titleZh,
      dir: w.dir,
      desc: w.activated ? '✦ 已点亮 · 点击再次直达观赏' : '◇ 点击直达探索这处风景',
      go: () => {
        if (skyTrain.isRiding) toggleTrainRide();
        teleportNearWonder(w);
      },
    })),
  ];

  for (const it of items) {
    const c = it.dir ? dirToDebugCoords(it.dir) : null;
    const btn = document.createElement('button');
    btn.className = 'map-dest-btn';
    btn.innerHTML = `
      <div class="map-dest-top"><span>${it.icon}</span><span>${it.name}</span>${c ? `<span class="map-dest-coord">${c.x},${c.y}</span>` : ''}</div>
      <div class="map-dest-desc">${it.desc}</div>
    `;
    btn.addEventListener('click', () => {
      audio.playSoftClick();
      closeWorldMapModal();
      it.go();
    });
    elMapDestGrid.appendChild(btn);
  }
}

function isWorldMapOpen() {
  return !!(elWorldMapModal && elWorldMapModal.classList.contains('visible'));
}

function openWorldMapModal() {
  if (!elWorldMapModal) return;
  clearAllKeys();
  exitPointerLockSafe();
  closeWardrobe();
  closeHelpDrawer();
  audio.playSoftClick();
  elGuidePanel.classList.remove('visible');
  elAudioPanel.classList.remove('visible');
  closeToolbox();
  if (btnGuide) btnGuide.classList.remove('active');
  document.getElementById('atlas-location').textContent='当前位置　'+document.getElementById('biome-zh').textContent+'　·　'+document.getElementById('biome-caption').textContent;
  buildWorldMapDestinations();
  elWorldMapModal.inert=false;
  elWorldMapModal.classList.add('visible');
  elWorldMapModal.setAttribute('aria-hidden', 'false');
}

function closeWorldMapModal() {
  if (!elWorldMapModal) return;
  elWorldMapModal.inert=true;
  elWorldMapModal.classList.remove('visible');
  elWorldMapModal.setAttribute('aria-hidden', 'true');
}

function renderGuideList() {
  elGuideList.innerHTML = '';

  const homeItem = document.createElement('button');
  homeItem.className = 'guide-item';
  homeItem.innerHTML = `
    <span class="guide-dot">🏠</span>
    <span class="guide-name">猪猪之家 · 独立野外小屋</span>
    <span class="guide-go">前往</span>
  `;
  homeItem.addEventListener('click', () => {
    audio.playSoftClick();
    const hs = HOUSE_SPOTS[0];
    teleportToDir(hs.dir.clone().add(new THREE.Vector3(0.06, 0.02, 0.08)).normalize(), hs.dir, '“回到独立安静的野外猪猪之家啦！”');
    elGuidePanel.classList.remove('visible');
  });
  elGuideList.appendChild(homeItem);
  for(const stop of newDestinations()){
    const row=document.createElement('button');
    row.className='guide-item';
    row.innerHTML='<span class="guide-dot">'+stop.icon+'</span><span class="guide-name">'+stop.name+'</span><span class="guide-go">前往</span>';
    row.onclick=()=>{
      elGuidePanel.classList.remove('visible');
      btnGuide.classList.remove('active');audio.playSoftClick();stop.go();
    };
    elGuideList.append(row);
  }

  // Quick shortcut to the Outdoor Busan Sky Capsule Train Station & Ticket-Seller Piggy!
  const trainItem = document.createElement('button');
  trainItem.className = 'guide-item';
  trainItem.innerHTML = `
    <span class="guide-dot">🚂</span>
    <span class="guide-name">釜山天空胶囊车站 · 售票亭</span>
    <span class="guide-go">前往</span>
  `;
  trainItem.addEventListener('click', () => {
    audio.playSoftClick();
    teleportToDir(skyTrain.boardSpotDir, skyTrain.stationDir, null);
    elGuidePanel.classList.remove('visible');
    showDialogue('售票员猪猪', skyTrain.ticketPiggyInfo.nextLine(), 5200);
  });
  elGuideList.appendChild(trainItem);

  for (const [id, icon, name] of [
    ['liberty', '🗽', '猪猪自由女神像'],
    ['airport', '✈️', '猪猪国国际机场 · 塔那岛航线'],
  ]) {
    const item = document.createElement('button');
    item.className = 'guide-item';
    item.innerHTML = '<span class="guide-dot">' + icon + '</span>' +
      '<span class="guide-name">' + name + '</span><span class="guide-go">前往</span>';
    item.addEventListener('click', () => {
      elGuidePanel.classList.remove('visible');
      btnGuide.classList.remove('active');
      visitMemory(id);
    });
    elGuideList.appendChild(item);
  }

  for (const w of world.wonders) {
    const item = document.createElement('button');
    item.className = `guide-item ${w.activated ? 'done' : ''}`;
    item.innerHTML = `
      <span class="guide-dot">${w.activated ? '✦' : '◇'}</span>
      <span class="guide-name">${w.titleZh}</span>
      <span class="guide-go">前往</span>
    `;
    item.addEventListener('click', () => {
      audio.playSoftClick();
      if (skyTrain.isRiding) toggleTrainRide();
      teleportNearWonder(w);
      elGuidePanel.classList.remove('visible');
    });
    elGuideList.appendChild(item);
  }
}

function renderAudioPresets() {
  elPresetList.innerHTML = '';
  for (const p of Object.values(AUDIO_PRESETS)) {
    const btn = document.createElement('button');
    btn.className = `preset-btn ${audio.presetId === p.id ? 'active' : ''}`;
    btn.innerHTML = `<strong>${p.name}</strong><span>${p.desc}</span>`;
    btn.addEventListener('click', () => {
      audio.applyPreset(p.id);
      syncAudioSliders();
      renderAudioPresets();
      audio.playSoftClick();
    });
    elPresetList.appendChild(btn);
  }
}

function syncAudioSliders() {
  sliderMusic.value = Math.round(audio.levels.music * 100);
  sliderWater.value = Math.round(audio.levels.water * 100);
  sliderWind.value = Math.round(audio.levels.wind * 100);
  if (sliderSfx) sliderSfx.value = Math.round(audio.levels.sfx * 100);
}

function realignCamHeadingToActiveChar() {
  prevCamUp.copy(activeChar.dir);
  camHeading
    .copy(activeChar.forward)
    .sub(activeChar.dir.clone().multiplyScalar(activeChar.forward.dot(activeChar.dir)))
    .normalize();
}

function teleportNearWonder(wonder) {
  framedMemory = null;
  let targetSpot = wonder.dir.clone();
  let compSpot = wonder.dir.clone();

  if (wonder.id === 'riverLanterns') {
    // Land directly on the west end of the arched bridge facing across!
    const b = world.riverBridges[0];
    targetSpot = b.dir.clone().addScaledVector(b.acrossDir, -0.05).normalize();
    compSpot = b.dir.clone().addScaledVector(b.acrossDir, -0.11).normalize();
  } else if (wonder.id === 'starlightBell') {
    // Land directly on the island pavilion / connecting footbridge!
    targetSpot = wonder.dir.clone().add(new THREE.Vector3(-0.04, 0.01, -0.01)).normalize();
    compSpot = wonder.dir.clone().add(new THREE.Vector3(-0.09, 0.01, -0.02)).normalize();
  } else {
    const ref = Math.abs(wonder.dir.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
    const tang = new THREE.Vector3().crossVectors(wonder.dir, ref).normalize();
    // Pick a guaranteed dry & obstacle-clear land offset around the wonder
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      const t2 = new THREE.Vector3().crossVectors(wonder.dir, tang).normalize();
      const cand = wonder.dir
        .clone()
        .addScaledVector(tang, Math.cos(a) * 0.105)
        .addScaledVector(t2, Math.sin(a) * 0.105)
        .normalize();
      if (isDryOrBridge(cand) && getObstacleClearance(cand) >= 0.05) {
        targetSpot = cand;
        compSpot = wonder.dir
          .clone()
          .addScaledVector(tang, Math.cos(a + 0.36) * 0.125)
          .addScaledVector(t2, Math.sin(a + 0.36) * 0.125)
          .normalize();
        break;
      }
    }
  }

  activeChar.dir.copy(targetSpot);
  activeChar.forward.copy(wonder.dir).sub(activeChar.dir).normalize();
  if (activeChar.forward.lengthSq() < 1e-4) activeChar.forward.set(0, 0, 1);
  companionChar.dir.copy(isDryOrBridge(compSpot) ? compSpot : targetSpot);
  realignCamHeadingToActiveChar();
  isOverview = false;
  btnOverview.classList.remove('active');
  clearDialogueQueue();
  showDialogue(
    activeChar.model.nameZh,
    `“我们来到${wonder.titleZh.split(' · ')[0]}啦，快去看看吧！”`,
    3400
  );
}

function updateCharBadge() {
  const isQueen = activeChar === queenState;
  setBtnContent(btnChar, isQueen ? '👑' : '⚔️', isQueen ? '国王' : '猪将军');
  btnChar.title = isQueen ? '当前：猪猪国王（按 1/2 切角）' : '当前：猪将军（按 1/2 切角）';
}

function updateModeUI() {
  const isRoam = actionMode === 'idle_roam';
  setBtnContent(btnMode, isRoam ? '🌱' : '🎮', isRoam ? '放置漫游' : '自由操控');
  btnMode.classList.toggle('active', isRoam);
  btnMode.title = isRoam ? '当前：放置漫游（点击切回自由操控 / P）' : '当前：自由操控（点击开启放置漫游 / P）';
}

function updateUmbrellaUI() {
  if (!btnUmbrella) return;
  if (umbrellaMode === 'auto') {
    setBtnContent(btnUmbrella, '☂️', '自动打伞');
    btnUmbrella.classList.toggle('active', weather.isRaining);
    btnUmbrella.title = '当前：雨雪自动打伞（点击切换手动常开 / G）';
  } else if (umbrellaMode === 'open') {
    setBtnContent(btnUmbrella, '🌂', '手动撑伞');
    btnUmbrella.classList.add('active');
    btnUmbrella.title = '当前：手动撑伞中（点击收起伞 / G）';
  } else {
    setBtnContent(btnUmbrella, '⛱️', '已收起伞');
    btnUmbrella.classList.remove('active');
    btnUmbrella.title = '当前：手动收伞（点击切回雨雪自动打伞 / G）';
  }
}

function toggleUmbrella() {
  audio.unlock();
  if (umbrellaMode === 'auto') umbrellaMode = 'open';
  else if (umbrellaMode === 'open') umbrellaMode = 'closed';
  else umbrellaMode = 'auto';
  audio.playUmbrellaToggle(umbrellaMode !== 'closed');
  updateUmbrellaUI();

  const curStyle = getPiggyUmbrellaState(activeChar).style;
  if (umbrellaMode === 'open') {
    showToast(
      curStyle === 'guofeng' ? '🏮 已举起随身「江南油纸伞」' : '☂️ 猪猪们手动撑起小伞啦',
      curStyle === 'guofeng'
        ? '已自动从背后取下油纸伞举在头顶，进屋或乘小火车时会自动收好。按 G 随时切换。'
        : '吉卜力薄荷晴雨伞已撑开！换上古风油纸伞时装还会直接取下背后油纸伞来打哦。',
      3800
    );
  } else if (umbrellaMode === 'closed') {
    showToast('⛱️ 已收起小伞', '猪猪们把小伞收起来啦，再按一次 G 即可恢复「雨雪自动打伞」。', 2800);
  } else {
    showToast('☂️ 已恢复：雨雪自动打伞', '下雨（按 U）或走进霜冠雪山雪地时，猪猪们会自动撑起小伞，进屋自动收伞。', 3600);
  }
}

function updateSfxUI() {
  if (!btnSfx) return;
  const on = audio.sfxEnabled && !audio.muted;
  setBtnContent(btnSfx, on ? '👣' : '🔇', on ? '脚步音效' : '音效关闭');
  btnSfx.classList.toggle('active', on);
  btnSfx.title = on ? '8 种材质的脚步与互动音效已开启（点击关闭）' : '脚步音效已关闭（点击开启）';
}

function toggleSfxEnabled() {
  audio.unlock();
  const enabled = audio.toggleSfx();
  updateSfxUI();
  if (enabled) {
    audio.playFootstep('wood');
    showToast('👣 脚步与互动音效已开启', '草地、泥土、木桥木地板、雪地各有轻柔 ASMR 脚步声，可在「音效电台」单独调节音量。', 3600);
  } else {
    showToast('🔇 已关闭脚步音效', '点击百宝箱中的「音效关闭」可随时重新开启。', 2600);
  }
}

function updateRoamRouteUI() {
  if (!elRoutePills) return;
  elRoutePills.querySelectorAll('.tb-route-pill').forEach((pill) => {
    pill.classList.toggle('active', Number(pill.dataset.route) === roamState.routeIndex);
  });
}

function getActiveRoamRoute() {
  const routes = world.roamRoutes || [{ id: 'default', nameZh: '田园漫步', icon: '🌸', stops: world.roamWaypoints }];
  return routes[roamState.routeIndex % routes.length];
}

function pickNextRoamWaypoint() {
  const route = getActiveRoamRoute();
  roamState.stopIndex = (roamState.stopIndex + 1) % route.stops.length;
  const stop = route.stops[roamState.stopIndex];
  roamState.targetDir.copy(stop.dir);
  roamState.targetName = stop.name;
  resetRoamProgress();
}

function runRoamStopAction(action, stopName) {
  if (!action) return;
  activeChar.inspectTimer = 2.4;

  if (action === 'liberty') {
    framedMemory = 'liberty';
    playMemory('liberty');
    activeChar.forward.copy(world.liberty.dir).sub(activeChar.dir).normalize();
    realignCamHeadingToActiveChar();
    return;
  }

  // 1. Trigger matching World Wonder directly!
  const matchedWonder = world.wonders.find((w) => w.id === action);
  if (matchedWonder) {
    const firstTime = !matchedWonder.activated;
    matchedWonder.trigger();
    audio.playWonderChime();
    updateWonderHUD();
    showToast(
      `${firstTime ? '✦ 漫游打卡奇迹' : '✦ 漫游重温'}：${matchedWonder.titleZh}`,
      matchedWonder.toastZh,
      5400
    );
    if (matchedWonder.dialogue) {
      showDialogue(matchedWonder.dialogue.speaker, matchedWonder.dialogue.text, 4800);
    }
    return;
  }

  // 2. Special scenic route interactions!
  if (action === 'rose') {
    audio.playSoftClick();
    playDailyScript({
      lines: [
        { speaker: '猪猪国王', text: '“照计划来看看玻璃罩里的小玫瑰，今天的花瓣也开得软乎乎的呀～”' },
        { speaker: '猪将军', text: '“我顺手把玻璃罩外的露水擦干净啦，咱们下一站回小屋喝杯热茶吧！”' },
      ],
    });
  } else if (action === 'home') {
    audio.playSoftClick();
    showToast('🏠 漫游打卡 · 猪猪之家前庭', '两只小猪在温暖的野外木屋前庭晒着微风小歇喝茶。', 4400);
    playDailyScript({
      lines: [
        { speaker: '猪猪国王', text: '“溜达回猪猪之家门廊前啦，晒着微风喝杯热茶，歇一会儿再继续逛吧～”' },
        { speaker: '猪将军', text: '“我顺便在门口巡逻了一圈，屋檐花环开得真好！喝完热麦茶咱们再去河畔转转！”' },
      ],
    });
  } else if (action === 'trainRide') {
    if (!skyTrain.isRiding) {
      toggleTrainRide();
      roamState.autoTrainTimer = 14.0;
    }
  } else if (action === 'naiwa' && world.naiwaInfo) {
    world.naiwaInfo.triggerBlessing();
    naiwaBlessTimer = 24.0;
    audio.playNaiwaBlessingChime();
    showToast(
      '🌟 漫游偶遇「奶娃」· 获得祝福！',
      '两只猪猪按路线散步遇上了圆滚滚的奶娃，收获满满金色星光祝福！',
      5400
    );
    playDailyScript({
      lines: [
        { speaker: '奶娃', text: '“嘿嘿，又遇到散步路过的两只小猪啦！送你们今天的「奶娃的祝福」～”' },
        { speaker: '猪猪国王', text: '“谢谢奶娃！浑身暖呼呼的，继续开启下一段旅程啦！”' },
      ],
    });
  }
}

function selectRoamRoute(idx, announce = true) {
  const routes = world.roamRoutes || [];
  if (!routes.length) return;
  roamState.routeIndex = ((idx % routes.length) + routes.length) % routes.length;
  const route = routes[roamState.routeIndex];
  // Start at the nearest meaningful stop on this curated route
  let bestIdx = 0;
  let bestD = Infinity;
  route.stops.forEach((st, i) => {
    const d = st.dir.distanceTo(activeChar.dir);
    if (d < bestD) {
      bestD = d;
      bestIdx = i;
    }
  });
  roamState.stopIndex = bestIdx;
  roamState.targetDir.copy(route.stops[bestIdx].dir);
  roamState.targetName = route.stops[bestIdx].name;
  roamState.pauseTimer = 0.4;
  resetRoamProgress();
  updateRoamRouteUI();

  if (actionMode !== 'idle_roam') {
    setActionMode('idle_roam', false);
  }
  if (announce) {
    audio.playSoftClick();
    showToast(
      `${route.icon} 已开启计划路线：${route.nameZh}`,
      `${route.desc}（到达景点会自动打卡互动！）`,
      5200
    );
  }
}

function setActionMode(mode, announce = true) {
  if (actionMode === mode) return;
  actionMode = mode;
  updateModeUI();
  audio.playSoftClick();

  if (mode === 'idle_roam') {
    const route = getActiveRoamRoute();
    let bestIdx = 0;
    let bestD = Infinity;
    route.stops.forEach((wp, i) => {
      const d = wp.dir.distanceTo(activeChar.dir);
      if (d < bestD) {
        bestD = d;
        bestIdx = i;
      }
    });
    roamState.stopIndex = bestIdx;
    roamState.targetDir.copy(route.stops[bestIdx].dir);
    roamState.targetName = route.stops[bestIdx].name;
    roamState.pauseTimer = 0.4;
    roamState.chatCooldown = 2.4;
    resetRoamProgress();
    updateRoamRouteUI();
    if (announce) {
      showToast(
        `🌱 已开启放置漫游 · ${route.icon} ${route.nameZh}`,
        `${route.desc}（可在百宝箱随时切换 3 条计划路线，按 P 切回自由操控）`,
        4800
      );
    }
  } else {
    roamState.autoTrainTimer = 0;
    if (announce) {
      showToast(
        '🎮 已切换：自由操控模式',
        '用 WASD 探索猪猪国。可以走木桥，也可以直接蹚水过溪。按 P 切换放置漫游。',
        3200
      );
    }
  }
}

function toggleActionMode() {
  setActionMode(actionMode === 'manual' ? 'idle_roam' : 'manual', true);
}

function selectCharacter(targetId, announce = true) {
  const targetState = targetId === 'general' ? generalState : queenState;
  const otherState = targetId === 'general' ? queenState : generalState;
  const changed = activeChar !== targetState;
  if (changed) {
    activeChar.vel.set(0, 0, 0);
  }
  activeChar = targetState;
  companionChar = otherState;
  activeChar.prevDir.copy(activeChar.dir);
  prevCamUp.copy(activeChar.dir);
  camHeading.sub(activeChar.dir.clone().multiplyScalar(camHeading.dot(activeChar.dir)));
  if (camHeading.lengthSq() < 1e-4) {
    realignCamHeadingToActiveChar();
  } else {
    camHeading.normalize();
  }
  updateCharBadge();

  if (isWardrobeOpen) {
    renderWardrobePanel();
  }

  if (changed) {
    audio.playSoftClick();
    if (announce && !isWardrobeOpen) {
      clearDialogueQueue();
      const queenSwitchLines = [
        '“按 1 切换回来啦！让我翻开《猪猪国早餐选择之我见》看看下一处灵感在哪儿。”',
        '“推一推黑框眼镜，接下来由猪猪国王带路去发现温柔的小风景吧～”',
        '“星空斗篷迎风飘起来啦！走，去看看玫瑰花和小猫们在干嘛。”',
        '“交给我领路吧，边散步边给《猪猪国早餐选择之我见》收集修订素材～”',
      ];
      const generalSwitchLines = [
        '“按 2 交给我来开路，陛下请跟在我身后！”',
        '“我来啦！背好巨剑，前方的山坡和微风都由我先去探路～”',
        '“陛下歇歇脚慢慢跟着走就好，想去雪山还是风车丘陵尽管吩咐！”',
        '“领命！有我在前面护航，一路上连小石子都不会绊到陛下！”',
      ];
      const pool = activeChar === queenState ? queenSwitchLines : generalSwitchLines;
      showDialogue(
        activeChar.model.nameZh,
        pool[Math.floor(Math.random() * pool.length)],
        3400
      );
    }
  }
}

function switchCharacter() {
  selectCharacter(activeChar === queenState ? 'general' : 'queen', true);
}

function renderWardrobePanel() {
  if (!elWdGrid) return;
  const charId = activeChar === queenState ? 'queen' : 'general';
  if (btnWdQueen) btnWdQueen.classList.toggle('active', charId === 'queen');
  if (btnWdGeneral) btnWdGeneral.classList.toggle('active', charId === 'general');

  if (elWdTabs) {
    elWdTabs.querySelectorAll('.wd-tab').forEach((tabBtn) => {
      tabBtn.classList.toggle('active', tabBtn.dataset.tab === wardrobeTab);
    });
  }

  const loadout = fashion.getLoadout(charId);
  const items = FASHION_CATALOG[wardrobeTab] || [];
  elWdGrid.innerHTML = '';

  for (const item of items) {
    const isEquipped =
      wardrobeTab === 'sets'
        ? Object.entries(item.loadout).every(([k, v]) => loadout[k] === v)
        : loadout[wardrobeTab] === item.id;
    const rar = RARITY_META[item.rarity] || RARITY_META.classic;

    const card = document.createElement('button');
    card.type = 'button';
    card.className = `wd-card ${isEquipped ? 'equipped' : ''}`;
    const iconHtml = item.swatch
      ? `<span class="wd-swatch-dot" style="background:${item.swatch}"></span>`
      : item.icon;
    card.innerHTML = `
      <div class="wd-card-top">
        <div class="wd-icon-box">${iconHtml}</div>
        <span class="wd-rarity ${rar.cls}">${rar.zh}</span>
      </div>
      <div class="wd-card-name">${item.name}</div>
      <div class="wd-card-desc">${item.desc}</div>
      ${isEquipped ? '<div class="wd-equipped-tag">✦ 当前已穿戴</div>' : ''}
    `;
    card.addEventListener('click', () => {
      audio.unlock();
      audio.playWonderChime();
      if (wardrobeTab === 'sets') {
        fashion.applySet(charId, item.id);
      } else {
        fashion.applySlot(charId, wardrobeTab, item.id);
      }
      // Spin gently to back view when trying on Back Accessories so player immediately sees wings/backpack!
      if (wardrobeTab === 'back') {
        wardrobeYaw = Math.PI - 0.35;
      } else if (wardrobeTab === 'face' || wardrobeTab === 'head') {
        wardrobeYaw = 0.20;
      }
      fashion.triggerSparkleBurst(activeChar.model.root.position, activeChar.dir);
      renderWardrobePanel();
    });
    elWdGrid.appendChild(card);
  }
}

function openWardrobe() {
  if (!elWardrobePanel) return;
  if (!isStarted) startExperience();
  if (whirlwind.isActive) {
    showToast('🌪️ 正在随风飘浮', '等小猪落地后再打开时装衣橱换装吧！', 3000);
    return;
  }
  stopFlightImmediatelyAndGround();
  if (skyTrain.isRiding) toggleTrainRide();
  clearAllKeys();
  exitPointerLockSafe();
  closeHelpDrawer();
  clearDialogueQueue();
  isOverview = false;
  btnOverview.classList.remove('active');
  elGuidePanel.classList.remove('visible');
  elAudioPanel.classList.remove('visible');
  closeToolbox();
  if (btnGuide) btnGuide.classList.remove('active');
  closeWorldMapModal();

  isWardrobeOpen = true;
  wardrobeYaw = 0.24;
  if (btnFashion) btnFashion.classList.add('active');
  elWardrobePanel.classList.add('visible');
  elWardrobePanel.setAttribute('aria-hidden', 'false');
  audio.playSoftClick();
  renderWardrobePanel();
}

function closeWardrobe() {
  if (!elWardrobePanel || !isWardrobeOpen) return;
  isWardrobeOpen = false;
  if (btnFashion) btnFashion.classList.remove('active');
  elWardrobePanel.classList.remove('visible');
  elWardrobePanel.setAttribute('aria-hidden', 'true');
  realignCamHeadingToActiveChar();
  audio.playSoftClick();
}

function toggleWardrobe() {
  if (isWardrobeOpen) closeWardrobe();
  else openWardrobe();
}

function cycleTimeOfDay() {
  audio.playSoftClick();
  let nextStop = TIME_STOPS[0];
  for (const st of TIME_STOPS) {
    if (st.t > dayCycleT + 0.04) {
      nextStop = st;
      break;
    }
  }
  dayCycleT = nextStop.t;
  const info = getTimePhaseInfo(dayCycleT);
  showToast(`${info.icon} 已切换至：${info.label} (${info.timeStr})`, '夜晚时路灯、桥灯与小屋窗户会亮起柔和暖光。', 2800);
}

function toggleOverview() {
  audio.playSoftClick();
  isOverview = !isOverview;
  btnOverview.classList.toggle('active', isOverview);
  if (isOverview) {
    exitPointerLockSafe();
    const p = activeChar.dir;
    overviewPhi = Math.acos(THREE.MathUtils.clamp(p.y, -0.95, 0.95));
    overviewTheta = Math.atan2(p.x, p.z);
  }
}

let preZenActionMode = 'manual';
function toggleZenIdle() {
  audio.playSoftClick();
  isZenIdle = !isZenIdle;
  btnZen.classList.toggle('active', isZenIdle);
  elHud.classList.toggle('zen-hidden', isZenIdle);
  elZenExit.classList.toggle('visible', isZenIdle);
  if (isZenIdle) {
    preZenActionMode = actionMode;
    clearAllKeys();
    exitPointerLockSafe();
    closeWardrobe();
    closeToolbox();
    closeHelpDrawer();
    elGuidePanel.classList.remove('visible');
    elAudioPanel.classList.remove('visible');
    if (btnGuide) btnGuide.classList.remove('active');
    closeWorldMapModal();
    audio.unlock();
    if (actionMode !== 'idle_roam') {
      setActionMode('idle_roam', false);
    }
  } else if (preZenActionMode !== actionMode) {
    setActionMode(preZenActionMode, false);
  }
}

function selectUmbrellaPattern(pattern, announce = true) {
  umbrellaPattern = pattern;
  if (elUmbPills) {
    elUmbPills.querySelectorAll('.tb-route-pill').forEach((p) => {
      p.classList.toggle('active', p.dataset.umb === pattern);
    });
  }
  audio.unlock();
  if (umbrellaMode === 'closed') {
    umbrellaMode = 'open';
    updateUmbrellaUI();
  } else if (umbrellaMode === 'auto' && !weather.isRaining && announce) {
    // Smoothly pop open the chosen cute umbrella right away so player can admire it!
    umbrellaMode = 'open';
    updateUmbrellaUI();
  }
  audio.playUmbrellaToggle(true);
  if (announce) {
    const names = {
      auto: '🎀 专属搭配（国王粉猪猪伞 · 猪将军奶油猫猫伞）',
      piggy: '🐷 软萌粉猪猪耳朵伞',
      cat: '🐱 奶油猫猫耳朵伞',
      ghibli: '🌿 吉卜力薄荷叶晴雨伞',
      guofeng: '🏮 江南红边油纸伞',
    };
    showToast(`☂️ 已换上：${names[pattern] || names.auto}`, '按 G 可随时丝滑开合小伞，下雨或进雪山也会自动撑开哦！', 3600);
  }
}

function playRainUmbrellaDialogue() {
  if (!isStarted || skyTrain.isRiding) return;
  const scripts = [
    {
      lines: [
        { speaker: '猪猪国王', text: '“呀，下雨啦！快把可爱的小伞撑开，我们一起在雨里慢慢散步吧～”' },
        { speaker: '猪将军', text: '“好嘞陛下！我的小伞也撑好啦，听着细雨打在伞面上沙沙响真治愈呀！”' },
      ],
    },
    {
      lines: [
        { speaker: '猪将军', text: '“陛下，下小雨啦，快把您那把软萌的小伞撑起来，我们一起打伞走！”' },
        { speaker: '猪猪国王', text: '“嗯嗯，伞撑开啦！雨天的小溪、风车和绿草地看起来更像童话绘本了呢～”' },
      ],
    },
    {
      lines: [
        { speaker: '猪猪国王', text: '“雨滴轻轻敲在小伞上的声音像八音盒一样，空气里全是青草和泥土的清新味道。”' },
        { speaker: '猪将军', text: '“就像龙猫在公交站等车那样浪漫呢！陛下别淋湿，往我伞这边再靠一点吧。”' },
      ],
    },
    {
      lines: [
        { speaker: '猪将军', text: '“细雨把玻璃罩和路灯都洗得亮晶晶的，感觉整颗星球都在温柔地深呼吸。”' },
        { speaker: '猪猪国王', text: '“撑着小伞听雨声慢慢走，连下雨天都变成值得收藏的好日子啦～”' },
      ],
    },
    {
      lines: [
        { speaker: '猪猪国王', text: '“唔，幸好我的小伞撑得够快，黑框眼镜一片雨珠都没沾到！”' },
        { speaker: '猪将军', text: '“哈哈，等会儿雨停了说不定还能遇见把草地染得绿油油的晴天呢！”' },
      ],
    },
    {
      lines: [
        { speaker: '猪将军', text: '“下雨的时候走在木桥上，溪水声和雨声混在一起，听起来超级助眠呢。”' },
        { speaker: '猪猪国王', text: '“那我们就撑着伞慢慢散步，顺便看看有没有调皮的软风小龙卷路过吧～”' },
      ],
    },
  ];
  playDailyScript(scripts[Math.floor(Math.random() * scripts.length)]);
}

function toggleWeatherRain() {
  audio.unlock();
  audio.playSoftClick();
  const raining = weather.toggleRain();
  wasRainingLastFrame = raining;
  if (btnWeather) {
    setBtnContent(btnWeather, raining ? '🌧️' : '🌤️', raining ? '细雨 ASMR' : '晴朗微风');
    btnWeather.classList.toggle('active', raining);
    btnWeather.title = raining ? '当前：细雨 ASMR（点击切回晴天 / U）' : '当前：晴朗微风（点击开启细雨 / U）';
  }
  updateUmbrellaUI();
  if (umbrellaMode === 'auto') {
    audio.playUmbrellaToggle(raining);
  }
  if (raining) {
    playRainUmbrellaDialogue();
  }
  showToast(
    raining ? '🌧️ 猪猪国下起温柔细雨啦' : '🌤️ 云开雨霁 · 恢复晴朗',
    raining
      ? '细密的雨丝轻轻落下，猪猪们自动撑起了猪猪伞与猫猫伞！暴风雨里还可能偶遇治愈系「龙卷风撑伞飘浮」奇遇哦（按 L 体验）。'
      : '雨滴渐渐停歇，猪猪们丝滑收起小伞，阳光重新洒满草坡与溪水。',
    4500
  );
}

elInteract.addEventListener('click', () => {
  if (elInteract.classList.contains('visible') && !isOverview && !isZenIdle) triggerNearestWonder();
});

function atDesk() {
  return isStarted && !skyTrain.isRiding && !whirlwind.isActive && !flightGadgets.isFlying &&
    activeChar.dir.distanceTo(atHub(-2.3,1.1)) < .115;
}
function localActivity(){
  if(!isStarted||skyTrain.isRiding||whirlwind.isActive||flightGadgets.isFlying||isOverview||isZenIdle)return;
  if(court.near(activeChar.dir))return court;
  let near=null,d=.103;
  for(const r of relatives){
    const dist=r.dir.distanceTo(activeChar.dir);
    if(dist<d){near=r;d=dist;}
  }
  return near;
}
function triggerNearestWonder() {
  const here=localActivity();
  if(here===court){court.begin(activeChar.model);return;}
  if(here){clearDialogueQueue();elToast.classList.remove('visible');greeting={who:here,line:here.say(),end:performance.now()+4200};return;}
  if(atDesk()){air.checkIn();return;}
  // If currently riding the Busan Sky Capsule Train, E disembarks cleanly!
  if (skyTrain.isRiding) {
    toggleTrainRide();
    return;
  }

  // Boarding the Sky Capsule Train right at the station!
  if (nearTrainStation) {
    toggleTrainRide();
    return;
  }

  // Easter Egg「奶娃」-> Grant「奶娃的祝福」!
  if (nearNaiwa && world.naiwaInfo) {
    world.naiwaInfo.triggerBlessing();
    naiwaBlessTimer = 26.0;
    activeChar.inspectTimer = 2.4;
    audio.playNaiwaBlessingChime();
    showToast(
      '🌟 获得「奶娃的祝福」！',
      '圆滚滚的奶娃拍着小肚肚送出金芒与薄荷星光——愿两只猪猪吃饱睡好、烦恼全消、好运常伴！',
      6400
    );
    playDailyScript({
      lines: [
        { speaker: '奶娃', text: '“嘿嘿，摸摸我圆滚滚的小肚子～送给你们「奶娃的祝福」：吃饱睡好、烦恼全消、天天开心好运来！”' },
        { speaker: '猪猪国王', text: '“哇！浑身都泛起暖呼呼的金色星光啦，谢谢可爱的奶娃！”' },
        { speaker: '猪将军', text: '“有奶娃的祝福加持，以后不管去哪儿散步都元气满满啦！”' },
      ],
    });
    return;
  }

  if (nearbyMemory && !nearCookedMeatDock) {
    if (playingMemory !== nearbyMemory) playMemory(nearbyMemory);
    return;
  }

  // Trigger a shooting star landing on the nearby meadow cat's face!
  if (nearestMeadowCat) {
    activeChar.inspectTimer = 2.0;
    audio.playSoftClick();
    worldCats.triggerStarOnCat(nearestMeadowCat, activeChar.dir);
    return;
  }

  // Check downstream「流水蒸肉」pickup dock first when a steamed platter is ready!
  if (nearCookedMeatDock && world.steamingEvent && world.steamingEvent.tasteCookedMeat()) {
    activeChar.inspectTimer = 2.0;
    audio.playWonderChime();
    showToast(
      '🍖 品尝「流水蒸肉」成功！',
      '借着河底隐隐发红的岩浆地热，竹盘里的肉顺流飘到下游时刚好蒸得软糯多汁、香气扑鼻！',
      5800
    );
    playDailyScript({
      lines: [
        { speaker: '猪猪国王', text: '“哇！河水地热一路蒸熟的竹盘蒸肉太香软了，我要把这道奇菜写进国史！”' },
        { speaker: '猪将军', text: '“鼠鼠大厨的手艺真是猪猪国一绝，下次巡逻路过下游还要来蹭一盘！”' },
      ],
    });
    return;
  }

  if (!nearestWonder) return;
  const firstTime = !nearestWonder.activated;
  nearestWonder.trigger();
  activeChar.inspectTimer = 2.0;
  audio.playWonderChime();
  updateWonderHUD();
  showToast(
    firstTime ? `✦ 发现猪猪国奇迹：${nearestWonder.titleZh}` : `✦ 重温奇迹：${nearestWonder.titleZh}`,
    nearestWonder.toastZh,
    6500
  );
  if (nearestWonder.dialogue) {
    clearDialogueQueue();
    setTimeout(() => {
      showDialogue(nearestWonder.dialogue.speaker, nearestWonder.dialogue.text, 5200);
    }, 550);
  }
}

function startExperience() {
  if (isStarted) return;
  isStarted = true;
  elWelcome.inert=true;
  elWelcome.classList.add('hidden');
  audio.unlock();
  audio.playSoftClick();
  realignCamHeadingToActiveChar();
  const isTouchPhone =
    window.matchMedia &&
    window.matchMedia('(pointer: coarse)').matches &&
    window.innerWidth < 820;
  if (isTouchPhone && actionMode === 'manual') {
    setActionMode('idle_roam', false);
  }
  setTimeout(() => {
    if (framedMemory) return;
    const startBiome = getBiomeAt(activeChar.dir);
    showZeldaBanner(startBiome.zh, startBiome.en, 'biome_' + startBiome.id, true);
  }, 650);
  showDialogue(
    '猪猪国王',
    '“早安，猪猪国！前方有 Kelvin Grove 风电丘陵、贯穿星球的银带小溪与霜冠雪山，出发吧！”',
    5400
  );
}

// --- EVENT LISTENERS ---
elZenExit.addEventListener('click', toggleZenIdle);
if (elBiomeCard) {
  elBiomeCard.addEventListener('click', openWorldMapModal);
  elBiomeCard.addEventListener('keydown', (e) => {
    if (e.code === 'Enter' || e.code === 'Space') {
      e.preventDefault();
      openWorldMapModal();
    }
  });
}
if (btnCloseMap) btnCloseMap.addEventListener('click', closeWorldMapModal);
if (elWorldMapModal) {
  elWorldMapModal.addEventListener('click', (e) => {
    if (e.target === elWorldMapModal) closeWorldMapModal();
  });
}

btnMode.addEventListener('click', toggleActionMode);

btnChar.addEventListener('click', switchCharacter);
if (btnCopter) btnCopter.addEventListener('click', () => toggleFlightGadget('copter'));
if (btnJetpack) btnJetpack.addEventListener('click', () => toggleFlightGadget('jetpack'));
if (btnCloud) btnCloud.addEventListener('click', () => toggleFlightGadget('cloud'));
if (btnBroom) btnBroom.addEventListener('click', () => toggleFlightGadget('broom'));
if (btnFashion) btnFashion.addEventListener('click', toggleWardrobe);
if (btnCloseWardrobe) btnCloseWardrobe.addEventListener('click', closeWardrobe);
if (btnWdQueen) btnWdQueen.addEventListener('click', () => selectCharacter('queen', false));
if (btnWdGeneral) btnWdGeneral.addEventListener('click', () => selectCharacter('general', false));
if (elWdTabs) {
  elWdTabs.querySelectorAll('.wd-tab').forEach((tBtn) => {
    tBtn.addEventListener('click', () => {
      audio.playSoftClick();
      wardrobeTab = tBtn.dataset.tab;
      if (wardrobeTab === 'back') wardrobeYaw = Math.PI - 0.35;
      else if (wardrobeTab === 'head' || wardrobeTab === 'face') wardrobeYaw = 0.22;
      renderWardrobePanel();
    });
  });
}
if (btnWdRandom) {
  btnWdRandom.addEventListener('click', () => {
    audio.unlock();
    audio.playNaiwaBlessingChime();
    const charId = activeChar === queenState ? 'queen' : 'general';
    fashion.randomize(charId);
    fashion.triggerSparkleBurst(activeChar.model.root.position, activeChar.dir);
    renderWardrobePanel();
  });
}
if (btnWdReset) {
  btnWdReset.addEventListener('click', () => {
    audio.playSoftClick();
    const charId = activeChar === queenState ? 'queen' : 'general';
    fashion.reset(charId);
    fashion.triggerSparkleBurst(activeChar.model.root.position, activeChar.dir);
    renderWardrobePanel();
  });
}
btnTime.addEventListener('click', cycleTimeOfDay);
if (btnWeather) btnWeather.addEventListener('click', toggleWeatherRain);
if (btnUmbrella) btnUmbrella.addEventListener('click', toggleUmbrella);
if (btnSfx) btnSfx.addEventListener('click', toggleSfxEnabled);
if (elRoutePills) {
  elRoutePills.querySelectorAll('.tb-route-pill').forEach((pill) => {
    pill.addEventListener('click', () => {
      selectRoamRoute(Number(pill.dataset.route), true);
      closeToolbox();
    });
  });
}
if (elUmbPills) {
  elUmbPills.querySelectorAll('.tb-route-pill').forEach((pill) => {
    pill.addEventListener('click', () => {
      selectUmbrellaPattern(pill.dataset.umb || 'auto', true);
    });
  });
}
if (btnWhirlwind) {
  btnWhirlwind.addEventListener('click', () => {
    closeToolbox();
    triggerWhirlwindWonder();
  });
}
document.getElementById('vol-stride').oninput=e=>{
  audio.unlock();
  if(audio.field)audio.field.cadence=Number(e.target.value)/100;
};
document.querySelectorAll('.sfx-test-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    audio.unlock();
    if (!audio.sfxEnabled) {
      audio.toggleSfx();
      updateSfxUI();
    }
    audio.playFootstep(btn.dataset.surface || 'grass');
  });
});
btnOverview.addEventListener('click', toggleOverview);
if (btnTrain) btnTrain.addEventListener('click', toggleTrainRide);
btnCat.addEventListener('click', () => {
  audio.unlock();
  skyCat.trigger(activeChar, true);
});
btnZen.addEventListener('click', toggleZenIdle);
if (btnView) {
  btnView.addEventListener('click', () => {
    toggleViewMode();
    closeToolbox();
  });
}
if (btnHelp) btnHelp.addEventListener('click', toggleHelpDrawer);
if (btnCloseHelp) btnCloseHelp.addEventListener('click', closeHelpDrawer);

setupHud();
document.querySelector('#map-launch').onclick=()=>isWorldMapOpen()?closeWorldMapModal():openWorldMapModal();
elToolboxDrawer.addEventListener('click',e=>{
  const item=e.target.closest('[data-page]');
  if(item){
    elToolboxDrawer.querySelectorAll('[data-page]').forEach(b=>b.setAttribute('aria-pressed',String(b===item)));
    elToolboxDrawer.querySelectorAll('[data-tab]').forEach(page=>page.hidden=page.dataset.tab!==item.dataset.page);
  }else if(e.target.closest('.menu-item'))closeToolbox();
});
if (btnToolbox) btnToolbox.addEventListener('click', toggleToolbox);
btnAudio.addEventListener('click', () => {
  audio.unlock();
  closeToolbox();
  elGuidePanel.classList.remove('visible');
  if (btnGuide) btnGuide.classList.remove('active');
  closeWardrobe();
  elAudioPanel.classList.toggle('visible');
  btnAudio.classList.toggle('active', elAudioPanel.classList.contains('visible'));
});

btnGuide.addEventListener('click', () => {
  audio.playSoftClick();
  closeToolbox();
  elAudioPanel.classList.remove('visible');
  btnAudio.classList.remove('active');
  closeWardrobe();
  elGuidePanel.classList.toggle('visible');
  btnGuide.classList.toggle('active', elGuidePanel.classList.contains('visible'));
});

sliderMusic.addEventListener('input', (e) => audio.setChannelVolume('music', Number(e.target.value) / 100));
sliderWater.addEventListener('input', (e) => audio.setChannelVolume('water', Number(e.target.value) / 100));
sliderWind.addEventListener('input', (e) => audio.setChannelVolume('wind', Number(e.target.value) / 100));
if (sliderSfx) {
  sliderSfx.addEventListener('input', (e) => {
    audio.unlock();
    const val = Number(e.target.value) / 100;
    audio.setChannelVolume('sfx', val);
    if (val > 0 && !audio.sfxEnabled) {
      audio.toggleSfx();
      updateSfxUI();
    }
  });
}
btnMuteAll.addEventListener('click', () => {
  const muted = audio.toggleMute();
  btnMuteAll.textContent = muted ? '🔇 已静音（点击恢复）' : '🔊 声音已开启（点击静音）';
  setBtnContent(btnAudio, muted ? '🔇' : '🎧', muted ? '已静音' : '音效电台');
  updateSfxUI();
});

// IME-safe key state management:
// - Normal multi-key chords (W + Shift sprint, W + A/D diagonal, W + Shift + Space jump) NEVER time out
//   when another key takes over OS key-repeat!
// - Only Chinese IME-intercepted key events (keyCode 229 / 'Process' / isComposing) arm an expiry fallback
//   so IME can never leave W stuck.
// - Hardware e.shiftKey is synced on every keyboard & pointer event so Shift sprint is 100% reliable!
const imeKeyExpiry = {};
function clearAllKeys() {
  for (const k of Object.keys(keys)) keys[k] = false;
  for (const k of Object.keys(imeKeyExpiry)) delete imeKeyExpiry[k];
  shiftHeld = false;
}
window.addEventListener('blur', clearAllKeys);
window.addEventListener('contextmenu', clearAllKeys);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) clearAllKeys();
});
window.addEventListener('compositionstart', clearAllKeys);
window.addEventListener('compositionend', clearAllKeys);

// Blur HUD icon buttons on click so pressing Space never accidentally re-triggers the last clicked button!
document.querySelectorAll('.icon-btn, .dock-pill, .tb-tile, .tb-route-pill, .sfx-test-btn, .help-pill').forEach((b) => {
  b.addEventListener('click', () => b.blur());
});

const MOVE_CODES = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
const KEY_CHAR_MAP = { w: 'KeyW', a: 'KeyA', s: 'KeyS', d: 'KeyD' };

window.addEventListener('keydown', (e) => {
  if (typeof e.shiftKey === 'boolean') shiftHeld = e.shiftKey;
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.key === 'Shift') {
    shiftHeld = true;
    keys[e.code] = true;
  }
  if (e.code === 'Escape') {
    clearAllKeys();
    exitPointerLockSafe();
    closeWorldMapModal();
    closeWardrobe();
    closeToolbox();
    closeHelpDrawer();
    elGuidePanel.classList.remove('visible');
    elAudioPanel.classList.remove('visible');
    if (btnGuide) btnGuide.classList.remove('active');
    return;
  }
  // Never fire in-world shortcuts behind the Welcome Overlay or World Map Modal!
  if (!isStarted) {
    if (e.code === 'Enter' || e.code === 'Space') {
      e.preventDefault();
      startExperience();
    }
    return;
  }
  if (isWorldMapOpen()) return;
  if (e.code === 'Digit1' || e.key === '1') {
    selectCharacter('queen', true);
    return;
  }
  if (e.code === 'Digit2' || e.key === '2') {
    selectCharacter('general', true);
    return;
  }
  if ((e.code === 'Digit3' || e.key === '3') && !e.repeat) {
    toggleFlightGadget('copter');
    return;
  }
  if ((e.code === 'Digit4' || e.key === '4') && !e.repeat) {
    toggleFlightGadget('jetpack');
    return;
  }
  if ((e.code === 'Digit5' || e.key === '5') && !e.repeat) {
    toggleFlightGadget('cloud');
    return;
  }
  if ((e.code === 'Digit6' || e.key === '6') && !e.repeat) {
    toggleFlightGadget('broom');
    return;
  }
  if (e.code === 'KeyF') {
    exitPointerLockSafe();
    toggleWardrobe();
    return;
  }
  if (e.code === 'KeyH') {
    toggleHelpDrawer();
    return;
  }
  if (isWardrobeOpen) return;
  if (MOVE_CODES.has(e.code)) {
    e.preventDefault();
    audio.unlock();
    keys[e.code] = true;
    // ONLY arm auto-expiry when Chinese IME intercepts the key (never break normal W+Shift or W+D holds!)
    if (e.isComposing || e.key === 'Process' || e.key === 'Unidentified' || e.keyCode === 229) {
      imeKeyExpiry[e.code] = performance.now() + 380;
    } else {
      delete imeKeyExpiry[e.code];
    }
    if (actionMode === 'idle_roam' && !isZenIdle) {
      setActionMode('manual', false);
    }
  } else {
    keys[e.code] = true;
  }

  if (e.code === 'Space') {
    e.preventDefault();
    if (skyTrain.isRiding) {
      toggleTrainRide();
    } else if (flightGadgets.isFlying) {
      // Holding Space climbs smoothly while flying Bamboo Copter or Jetpack!
      keys['Space'] = true;
    } else if (!isOverview && !isZenIdle && actionMode === 'manual' && !e.repeat) {
      // Apex Jump Buffer (130ms) + instant mid-air Wall-Bounce!
      activeChar.jumpBufferTimer = 0.13;
      if (activeChar.jumpY > 0.10 && activeChar.wallBounceCd <= 0) {
        tryApexWallBounce(activeChar);
      }
    }
  } else if (e.code === 'KeyQ' && !e.repeat) {
    toggleViewMode();
  } else if (e.code === 'KeyE' && !isOverview && !isZenIdle) {
    triggerNearestWonder();
  } else if (e.code === 'KeyB') {
    toggleTrainRide();
  } else if (e.code === 'KeyG') {
    toggleUmbrella();
  } else if (e.code === 'KeyP') {
    toggleActionMode();
  } else if (e.code === 'KeyM') {
    exitPointerLockSafe();
    toggleOverview();
  } else if (e.code === 'KeyR') {
    realignCamHeadingToActiveChar();
    framedMemory = null;
    camPitch = 0.42;
    fpPitch = 0.04;
    camDist = 12.6;
    audio.playSoftClick();

  } else if (e.code === 'KeyT') {
    cycleTimeOfDay();
  } else if (e.code === 'KeyU') {
    toggleWeatherRain();
  } else if (e.code === 'KeyZ') {
    toggleZenIdle();
  } else if (e.code === 'KeyK') {
    audio.unlock();
    skyCat.trigger(activeChar, true);
  } else if (e.code === 'KeyL' && !e.repeat) {
    triggerWhirlwindWonder();
  }
});

window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
  delete imeKeyExpiry[e.code];
  if (typeof e.shiftKey === 'boolean') shiftHeld = e.shiftKey;
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.key === 'Shift') {
    keys['ShiftLeft'] = false;
    keys['ShiftRight'] = false;
    shiftHeld = false;
  }
  const mapped = e.key && KEY_CHAR_MAP[e.key.toLowerCase()];
  if (mapped) {
    keys[mapped] = false;
    delete imeKeyExpiry[mapped];
  }
  if (e.key === 'Process' || e.key === 'Unidentified' || e.keyCode === 229) {
    clearAllKeys();
  }
});

canvas.addEventListener('pointerdown', (e) => {
  if (typeof e.shiftKey === 'boolean') shiftHeld = e.shiftKey;
  if (
    viewMode === 'first_person' &&
    isStarted &&
    !isOverview &&
    !isWardrobeOpen &&
    !isWorldMapOpen() &&
    !isZenIdle &&
    e.button === 0 &&
    document.pointerLockElement !== canvas &&
    canvas.requestPointerLock
  ) {
    try {
      const lockPromise = canvas.requestPointerLock();
      if (lockPromise && typeof lockPromise.catch === 'function') {
        lockPromise.catch(() => {});
      }
    } catch (_) {}
  }
  isDragging = true;
  lastPointer.x = e.clientX;
  lastPointer.y = e.clientY;
});

window.addEventListener('pointerup', () => {
  isDragging = false;
});
window.addEventListener('pointercancel', () => {
  isDragging = false;
});

let podYaw=0,podPitch=.32,podZoom=6.87;
function applyCameraLookDelta(dx, dy, sens) {
  if(skyTrain.isRiding && !isOverview){
    podYaw-=dx*sens;
    podPitch=THREE.MathUtils.clamp(podPitch+dy*sens,-.32,1.29);
    fpPitch=THREE.MathUtils.clamp(fpPitch-dy*sens,-1.18,1.24);
    return;
  }
  if (viewMode === 'first_person' && !isOverview && !isWardrobeOpen) {
    const qYaw = new THREE.Quaternion().setFromAxisAngle(activeChar.dir, -dx * sens);
    camHeading.applyQuaternion(qYaw);
    camHeading.sub(activeChar.dir.clone().multiplyScalar(camHeading.dot(activeChar.dir))).normalize();
    fpPitch = THREE.MathUtils.clamp(fpPitch - dy * sens * 0.88, -1.18, 1.24);
  } else {
    const qYaw = new THREE.Quaternion().setFromAxisAngle(activeChar.dir, -dx * sens);
    camHeading.applyQuaternion(qYaw);
    camHeading.sub(activeChar.dir.clone().multiplyScalar(camHeading.dot(activeChar.dir))).normalize();
    camPitch = THREE.MathUtils.clamp(camPitch + dy * sens * 0.78, 0.08, 1.18);
  }
}

window.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement === canvas && isStarted && !isWardrobeOpen && !isOverview) {
    applyCameraLookDelta(e.movementX || 0, e.movementY || 0, 0.0025);
  }
});

window.addEventListener('pointermove', (e) => {
  if (document.pointerLockElement === canvas) return;
  if (!isDragging) return;
  const dx = e.clientX - lastPointer.x;
  const dy = e.clientY - lastPointer.y;
  lastPointer.x = e.clientX;
  lastPointer.y = e.clientY;

  if (isWardrobeOpen) {
    wardrobeYaw -= dx * 0.0105;
  } else if (isOverview) {
    overviewTheta -= dx * 0.007;
    overviewPhi = THREE.MathUtils.clamp(overviewPhi - dy * 0.007, 0.12, Math.PI - 0.12);
  } else {
    applyCameraLookDelta(dx, dy, 0.0066);
  }
});

canvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    if (isOverview) {
      overviewDist = THREE.MathUtils.clamp(overviewDist + e.deltaY * 0.04, 52, 120);
    } else if(skyTrain.isRiding){
      podZoom=THREE.MathUtils.clamp(podZoom+e.deltaY*.009,4.2,14);
    } else if (viewMode === 'first_person' && activeChar.jumpY > 0.04 && e.deltaY < 0) {
      // Subtle Apex Scroll-Up Tap-Strafe air lurch toward look direction!
      const up = activeChar.dir;
      const fwd = camHeading.clone().sub(up.clone().multiplyScalar(camHeading.dot(up))).normalize();
      const spd = activeChar.vel.length();
      if (spd > 2.2) {
        activeChar.vel.lerp(fwd.multiplyScalar(spd), 0.32);
      }
    } else {
      framedMemory = null;
      camDist = THREE.MathUtils.clamp(camDist + e.deltaY * 0.012, 5.2, 26.0);
    }
  },
  { passive: false }
);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight, false);
});

updateCharBadge();
updateModeUI();
updateUmbrellaUI();
updateSfxUI();
updateRoamRouteUI();
updateViewModeUI();
updateWonderHUD();
renderAudioPresets();
syncAudioSliders();


// Helpful runtime inspection helpers for automated verification
Object.assign(window.__piggyApp, {
  relatives,
  getActiveChar: () => activeChar,
  getQueenState: () => queenState,
  getGeneralState: () => generalState,
  getUmbrellaMode: () => umbrellaMode,
  getViewMode: () => viewMode,
  getRoamState: () => roamState,
  selectRoamRoute,
  toggleUmbrella,
  toggleWeatherRain,
  toggleViewMode,
  toggleHelpDrawer,
});

// --- APEX LEGENDS 1:1 WALK / SPRINT / JUMP / AIR-STRAFE / WALL-BOUNCE CONSTANTS ---
const APEX = {
  WALK_SPEED: 4.45,
  SPRINT_SPEED: 7.25,
  GROUND_ACCEL: 78.0,
  MOVE_FRICTION: 5.5,
  STOP_FRICTION: 18.0,
  AIR_ACCEL: 24.0,
  AIR_WISH_CAP: 1.75,
  JUMP_VEL: 9.25,
  WALL_BOUNCE_VEL_Y: 8.85,
  WALL_BOUNCE_KICK: 4.6,
};

function tryApexWallBounce(state) {
  const up = state.dir;
  const fwd = camHeading.clone().sub(up.clone().multiplyScalar(camHeading.dot(up))).normalize();
  const right = new THREE.Vector3().crossVectors(fwd, up).normalize();
  const probes = [fwd, fwd.clone().negate(), right, right.clone().negate()];
  const stepA = 0.52 / WATER_R;
  for (const p of probes) {
    const probeDir = up.clone().addScaledVector(p, stepA).normalize();
    if (getObstacleClearance(probeDir, null) < 0.02) {
      const away = p.clone().negate();
      const keepSpd = Math.max(APEX.WALK_SPEED, state.vel.length() * 0.92);
      state.vel.copy(away).multiplyScalar(APEX.WALL_BOUNCE_KICK).addScaledVector(fwd, keepSpd * 0.45);
      state.vel.sub(up.clone().multiplyScalar(state.vel.dot(up)));
      state.velY = APEX.WALL_BOUNCE_VEL_Y;
      state.wallBounceCd = 0.65;
      state.jumpBufferTimer = 0;
      audio.playWallBounce();
      return true;
    }
  }
  return false;
}

// --- MAIN LOOP ---
const clock = new THREE.Clock();

function advanceCharacterSteps(charState, moveSpeed, dt) {
  charState.stepAccum += moveSpeed * dt;
  if (charState.stepAccum > (charState.waterDepth > 0 ? .73 : 1.02)) {
    charState.stepAccum = 0;
    const info = getWalkableRadius(charState.dir);
    if (charState.jumpY < 0.05) {
      if (info.depth > 0) {
        charState.stepSide *= -1;
        const offset = new THREE.Vector3().crossVectors(charState.dir, charState.forward)
          .normalize().multiplyScalar(charState.stepSide * .18);
        planet.stepInWater(charState.dir, offset, clock.elapsedTime);
        return;
      }
      if (info.sample.snowFactor > 0.30) {
        const right = new THREE.Vector3().crossVectors(charState.dir, charState.forward).normalize();
        charState.stepSide *= -1;
        spawnSnowFootprint(charState.dir, right, charState.stepSide);
      }
    }
  }
}

function updateActiveMovement(dt) {
  // Handle automatic Sky Capsule Train ride timer during Planned Idle Roam!
  if (skyTrain.isRiding) {
    activeChar.speedRatio = THREE.MathUtils.lerp(activeChar.speedRatio, 0, Math.min(1, dt * 8));
    if (actionMode === 'idle_roam' && roamState.autoTrainTimer > 0) {
      roamState.autoTrainTimer -= dt;
      if (roamState.autoTrainTimer <= 0) {
        toggleTrainRide();
        roamState.pauseTimer = 1.6;
        pickNextRoamWaypoint();
      }
    }
    return;
  }

  if (isOverview || !isStarted || whirlwind.isActive) {
    activeChar.speedRatio = THREE.MathUtils.lerp(activeChar.speedRatio, 0, Math.min(1, dt * 8));
    return;
  }

  // --- MODE 2: 🌱 放置漫游 (Planned Scenic Tour Routes + Real Landmark Interactions!) ---
  if (actionMode === 'idle_roam') {
    if (!isDialoguePlaying) {
      roamState.chatCooldown -= dt;
      if (roamState.chatCooldown <= 0) {
        triggerDailyConversation();
        roamState.chatCooldown = 14 + Math.random() * 7;
      }
    }

    if (roamState.pauseTimer > 0) {
      roamState.pauseTimer -= dt;
      activeChar.speedRatio = THREE.MathUtils.lerp(activeChar.speedRatio, 0, Math.min(1, dt * 6));
      return;
    }

    const route = getActiveRoamRoute();
    const curStop = route.stops[roamState.stopIndex % route.stops.length];
    const up = activeChar.dir;
    const diff = roamState.targetDir.clone().sub(up);
    const tangent = diff.sub(up.clone().multiplyScalar(diff.dot(up)));
    const distArc = up.distanceTo(roamState.targetDir);

    const arrivalArc = curStop.action === 'liberty' ? .044 : curStop.isBridge ? 0.062 : 0.095;
    if (distArc < arrivalArc || tangent.lengthSq() < 1e-6) {
      resetRoamProgress();
      roamState.pauseTimer = curStop.pauseSec ?? 3.2;
      if (curStop.action) {
        runRoamStopAction(curStop.action, curStop.name);
        roamState.chatCooldown = Math.max(roamState.chatCooldown, 11.0);
      } else {
        activeChar.inspectTimer = 0.6;
      }
      // If trainRide just boarded, wait until autoTrainTimer disembarks before advancing!
      if (!skyTrain.isRiding) {
        pickNextRoamWaypoint();
      }
      return;
    }

    const rawMoveDir = tangent.normalize();
    if (flightGadgets.isFlying) {
      if (!flightGadgets.isLanding) {
        const flySpeed =
          flightGadgets.mode === 'jetpack'
            ? 5.6
            : flightGadgets.mode === 'broom'
              ? 5.2
              : flightGadgets.mode === 'cloud'
                ? 4.7
                : 4.5;
        const stepAng = (flySpeed * dt) / WATER_R;
        activeChar.dir.addScaledVector(rawMoveDir, stepAng).normalize();
        activeChar.forward.lerp(rawMoveDir, Math.min(1, dt * 6)).normalize();
        activeChar.forward.sub(activeChar.dir.clone().multiplyScalar(activeChar.forward.dot(activeChar.dir))).normalize();
        activeChar.speedRatio = THREE.MathUtils.lerp(activeChar.speedRatio, 0.95, Math.min(1, dt * 6));
      }
      return;
    }

    // Proactively arc smoothly around buildings, houses, windmills & trees BEFORE ever touching them!
    const moveDir = computeRoamSafeMoveDir(up, rawMoveDir, Boolean(curStop.isBridge));

    // Track true net progress toward the waypoint so tiny edge-slides can NEVER trap the piggy in a jitter loop!
    if (distArc < roamState.bestDistArc - 0.005) {
      roamState.bestDistArc = distArc;
      roamState.noProgressTimer = 0;
    } else {
      roamState.noProgressTimer += dt;
    }

    const strollSpeed = 2.95;
    const moved = tryAdvance(
      activeChar,
      moveDir,
      strollSpeed,
      dt,
      companionChar.dir,
      roamState.avoidSign
    );
    if (!moved) {
      roamState.stuckTimer += dt;
      roamState.avoidFlipTimer += dt;
      if (roamState.avoidFlipTimer > 1.1) {
        roamState.avoidSign *= -1;
        roamState.avoidFlipTimer = 0;
      }
      // Smoothly sidestep on the committed side (never rapid left-right twitching!)
      const sideRot = new THREE.Quaternion().setFromAxisAngle(up, 1.15 * roamState.avoidSign);
      tryAdvance(
        activeChar,
        moveDir.clone().applyQuaternion(sideRot),
        strollSpeed * 0.78,
        dt,
        companionChar.dir,
        roamState.avoidSign
      );
    } else {
      roamState.stuckTimer = Math.max(0, roamState.stuckTimer - dt * 1.5);
    }

    // Graceful anti-oscillation escape: if close enough to the scenic landmark, trigger it peacefully from standoff;
    // otherwise if blocked without net progress for >2.1s, skip cleanly to the next open stop!
    if (roamState.noProgressTimer > 1.15 && distArc < 0.16 && !curStop.isBridge) {
      resetRoamProgress();
      roamState.pauseTimer = curStop.pauseSec ?? 3.2;
      if (curStop.action) {
        runRoamStopAction(curStop.action, curStop.name);
        roamState.chatCooldown = Math.max(roamState.chatCooldown, 11.0);
      }
      if (!skyTrain.isRiding) pickNextRoamWaypoint();
      return;
    }
    if (roamState.stuckTimer > 1.6 || roamState.noProgressTimer > 2.2) {
      roamState.avoidSign *= -1;
      pickNextRoamWaypoint();
      return;
    }

    activeChar.speedRatio = THREE.MathUtils.lerp(activeChar.speedRatio, moved ? 0.68 : 0.25, Math.min(1, dt * 6));
    if (moved) advanceCharacterSteps(activeChar, strollSpeed, dt);
    return;
  }

  // --- MODE 1: 🎮 自由操控 (Apex Legends Walk / Sprint / Jump / Air-Strafe / Wall-Bounce!) ---
  const nowMs = performance.now();
  for (const code of Object.keys(imeKeyExpiry)) {
    if (nowMs > imeKeyExpiry[code]) {
      keys[code] = false;
      delete imeKeyExpiry[code];
    }
  }

  const up = activeChar.dir;
  // Parallel-transport horizontal velocity onto the current spherical tangent plane!
  if (activeChar.prevDir.distanceToSquared(up) > 1e-10) {
    const qVel = new THREE.Quaternion().setFromUnitVectors(activeChar.prevDir, up);
    activeChar.vel.applyQuaternion(qVel);
    activeChar.prevDir.copy(up);
  }
  activeChar.vel.sub(up.clone().multiplyScalar(activeChar.vel.dot(up)));

  // Tick Apex jump timers
  if (activeChar.wallBounceCd > 0) activeChar.wallBounceCd = Math.max(0, activeChar.wallBounceCd - dt);
  if (activeChar.jumpBufferTimer > 0) activeChar.jumpBufferTimer = Math.max(0, activeChar.jumpBufferTimer - dt);

  const isGrounded = activeChar.jumpY <= 0.01;
  if (isGrounded) activeChar.coyoteTimer = 0.11;
  else activeChar.coyoteTimer = Math.max(0, activeChar.coyoteTimer - dt);

  let inputZ = 0;
  let inputX = 0;
  if (keys['KeyW'] || keys['ArrowUp']) inputZ += 1;
  if (keys['KeyS'] || keys['ArrowDown']) inputZ -= 1;
  if (keys['KeyD'] || keys['ArrowRight']) inputX += 1;
  if (keys['KeyA'] || keys['ArrowLeft']) inputX -= 1;

  const fwdBasis = camHeading.clone().sub(up.clone().multiplyScalar(camHeading.dot(up))).normalize();
  const rightBasis = new THREE.Vector3().crossVectors(fwdBasis, up).normalize();
  const hasInput = inputX !== 0 || inputZ !== 0;
  const wishDir = hasInput
    ? new THREE.Vector3().addScaledVector(fwdBasis, inputZ).addScaledVector(rightBasis, inputX).normalize()
    : new THREE.Vector3();

  // Smooth Free-Sky Flight Physics while riding Bamboo Copter or Jetpack (fly freely over rivers, trees & rooftops!)
  if (flightGadgets.isFlying) {
    if (!flightGadgets.isLanding) {
      const isShiftBoost = !!(shiftHeld || keys['ShiftLeft'] || keys['ShiftRight']);
      const baseFlySpd =
        flightGadgets.mode === 'jetpack'
          ? isShiftBoost
            ? 9.6
            : 7.0
          : flightGadgets.mode === 'broom'
            ? isShiftBoost
              ? 8.8
              : 6.4
            : flightGadgets.mode === 'cloud'
              ? isShiftBoost
                ? 8.0
                : 5.9
              : isShiftBoost
                ? 7.6
                : 5.6;
      const targetVel = hasInput ? wishDir.clone().multiplyScalar(baseFlySpd) : new THREE.Vector3();
      activeChar.vel.lerp(targetVel, Math.min(1, dt * 6.5));
      const flySpd = activeChar.vel.length();
      if (flySpd > 0.05) {
        const flyDir = activeChar.vel.clone().divideScalar(flySpd);
        const stepAng = (flySpd * dt) / (WATER_R + flightGadgets.altitude);
        activeChar.dir.addScaledVector(flyDir, stepAng).normalize();
        activeChar.forward.lerp(viewMode === 'first_person' ? fwdBasis : flyDir, Math.min(1, dt * 8)).normalize();
        activeChar.forward.sub(activeChar.dir.clone().multiplyScalar(activeChar.forward.dot(activeChar.dir))).normalize();
        activeChar.speedRatio = THREE.MathUtils.lerp(activeChar.speedRatio, Math.min(1.25, flySpd / 5.5), Math.min(1, dt * 8));
      } else {
        activeChar.speedRatio = THREE.MathUtils.lerp(activeChar.speedRatio, 0.25, Math.min(1, dt * 6));
      }
    }
    return;
  }

  // Reliable Sprint: holding Shift (left/right or hardware shiftKey) + moving forward (W / W+A / W+D)
  const isShiftDown = !!(shiftHeld || keys['ShiftLeft'] || keys['ShiftRight']);
  const wantSprint = isShiftDown && inputZ > 0;

  // Execute Buffered Jump / Coyote Jump!
  if (activeChar.jumpBufferTimer > 0 && activeChar.coyoteTimer > 0) {
    activeChar.velY = APEX.JUMP_VEL;
    activeChar.jumpY = 0.02;
    activeChar.coyoteTimer = 0;
    activeChar.jumpBufferTimer = 0;
    audio.playJump();
  }

  const nowGrounded = activeChar.jumpY <= 0.01;
  if (nowGrounded) {
    // Framerate-independent Apex ground velocity:
    // - Crisp stop when keys are released (STOP_FRICTION)
    // - Smooth full-speed Walk / Sprint acceleration when keys are held (never starved by friction!)
    const spd = activeChar.vel.length();
    if (!hasInput) {
      if (spd > 0.001) {
        const drop = Math.max(spd, 2.2) * APEX.STOP_FRICTION * dt;
        const newSpd = Math.max(0, spd - drop);
        activeChar.vel.multiplyScalar(newSpd / spd);
      } else {
        activeChar.vel.set(0, 0, 0);
      }
    } else {
      const drag = THREE.MathUtils.smoothstep(activeChar.waterDepth, 0, .64);
      const targetSpeed = (wantSprint ? APEX.SPRINT_SPEED : APEX.WALK_SPEED) * (1 - .38 * drag);
      if (spd > 0.001) {
        const drop = spd * APEX.MOVE_FRICTION * dt;
        const newSpd = Math.max(0, spd - drop);
        activeChar.vel.multiplyScalar(newSpd / spd);
      }
      const curAlongWish = activeChar.vel.dot(wishDir);
      const addSpd = targetSpeed - curAlongWish;
      if (addSpd > 0) {
        const accelStep = Math.min(addSpd, APEX.GROUND_ACCEL * dt);
        activeChar.vel.addScaledVector(wishDir, accelStep);
      }
      const postSpd = activeChar.vel.length();
      if (postSpd > targetSpeed) {
        activeChar.vel.multiplyScalar(THREE.MathUtils.lerp(postSpd, targetSpeed, Math.min(1, dt * 12)) / postSpd);
      }
    }
  } else if (hasInput) {
    // Authentic Respawn/Source-Engine Air-Strafe Acceleration (curves trajectory while preserving jump momentum!)
    const curAirAlong = activeChar.vel.dot(wishDir);
    const addAir = APEX.AIR_WISH_CAP - curAirAlong;
    if (addAir > 0) {
      const airStep = Math.min(addAir, APEX.AIR_ACCEL * dt);
      activeChar.vel.addScaledVector(wishDir, airStep);
    }
  }

  // Integrate horizontal velocity across the curved planet with full anti-clipping & riverbank safety!
  const moveSpd = activeChar.vel.length();
  if (moveSpd > 0.04) {
    const moveDir = activeChar.vel.clone().divideScalar(moveSpd);
    const moved = tryAdvance(activeChar, moveDir, moveSpd, dt, companionChar.dir);
    if (!moved) {
      activeChar.vel.multiplyScalar(0.5);
    }
    if (viewMode === 'first_person') {
      activeChar.forward.copy(fwdBasis);
    }
    const targetRatio = moved ? Math.min(1.28, (moveSpd / APEX.WALK_SPEED) * 0.78) : 0.08;
    activeChar.speedRatio = THREE.MathUtils.lerp(activeChar.speedRatio, targetRatio, Math.min(1, dt * 14));
    if (moved && nowGrounded) {
      advanceCharacterSteps(activeChar, moveSpd, dt);
      activeChar.headBobPhase += dt * (moveSpd * 2.1);
    }
  } else {
    activeChar.vel.set(0, 0, 0);
    activeChar.speedRatio = THREE.MathUtils.lerp(activeChar.speedRatio, 0, Math.min(1, dt * 22));
    if (activeChar.speedRatio < 0.02) activeChar.speedRatio = 0;
    if (viewMode === 'first_person') {
      activeChar.forward.copy(fwdBasis);
    }
  }
}

function updateCompanionAI(dt) {
  if (skyTrain.isRiding) {
    companionChar.speedRatio = 0;
    return;
  }
  const diff = activeChar.dir.clone().sub(companionChar.dir);
  const up = companionChar.dir;
  const tangentDiff = diff.sub(up.clone().multiplyScalar(diff.dot(up)));
  const distOnSphere = activeChar.dir.distanceTo(companionChar.dir) * WATER_R;

  if (distOnSphere > 2.35) {
    const moveDir = tangentDiff.normalize();
    if (flightGadgets.isFlying) {
      const followFlySpeed = Math.min(8.5, Math.max(4.0, (distOnSphere - 1.8) * 2.8));
      companionChar.dir.addScaledVector(moveDir, (followFlySpeed * dt) / (WATER_R + flightGadgets.altitude)).normalize();
      companionChar.forward.lerp(moveDir, Math.min(1, dt * 7)).normalize();
      companionChar.forward.sub(companionChar.dir.clone().multiplyScalar(companionChar.forward.dot(companionChar.dir))).normalize();
      companionChar.speedRatio = THREE.MathUtils.lerp(companionChar.speedRatio, 0.9, Math.min(1, dt * 8));
      return;
    }
    const drag = THREE.MathUtils.smoothstep(companionChar.waterDepth, 0, .64);
    const followSpeed = distOnSphere > 7.5 ? 6.6 : Math.min(4.2 - drag, (distOnSphere - 2.0) * 2.2);
    const moved = tryAdvance(companionChar, moveDir, followSpeed, dt, activeChar.dir);
    if (!moved && distOnSphere > 11.0) {
      const behind = activeChar.dir.clone().addScaledVector(activeChar.forward, -0.065).normalize();
      if (isDryOrBridge(behind)) companionChar.dir.copy(behind);
    }
    companionChar.speedRatio = THREE.MathUtils.lerp(
      companionChar.speedRatio,
      moved ? Math.min(1.05, followSpeed / 4.2) : 0,
      Math.min(1, dt * 8)
    );
    if (moved) advanceCharacterSteps(companionChar, followSpeed, dt);
  } else {
    companionChar.speedRatio = THREE.MathUtils.lerp(companionChar.speedRatio, 0, Math.min(1, dt * 8));
    if (tangentDiff.lengthSq() > 1e-4) {
      companionChar.forward.lerp(tangentDiff.normalize(), Math.min(1, dt * 3.5)).normalize();
    }
  }
}

function updateCamera(dt, elapsed) {
  if (isDragging || isOverview || isWardrobeOpen || flightGadgets.isFlying || skyTrain.isRiding ||
      (actionMode === 'manual' ? activeChar.vel.lengthSq() > .01 : roamState.pauseTimer <= 0)) {
    framedMemory = null;
  }
  const up = activeChar.dir;
  if (prevCamUp.distanceToSquared(up) > 1e-10) {
    const qTransport = new THREE.Quaternion().setFromUnitVectors(prevCamUp, up);
    camHeading.applyQuaternion(qTransport);
    camHeading.sub(up.clone().multiplyScalar(camHeading.dot(up))).normalize();
    prevCamUp.copy(up);
  }

  if (!isStarted) {
    const a = elapsed * 0.12 + 0.35;
    const desiredPos = new THREE.Vector3(Math.sin(a) * 72, 42 + Math.sin(elapsed * 0.25) * 4, Math.cos(a) * 72);
    camera.position.lerp(desiredPos, Math.min(1, dt * 3));
    camera.up.set(0, 1, 0);
    camera.lookAt(0, 2, 0);
    return;
  }

  if (isOverview) {
    const desiredPos = new THREE.Vector3(
      overviewDist * Math.sin(overviewPhi) * Math.sin(overviewTheta),
      overviewDist * Math.cos(overviewPhi),
      overviewDist * Math.sin(overviewPhi) * Math.cos(overviewTheta)
    );
    camPosSmooth.lerp(desiredPos, Math.min(1, dt * 5.2));
    camLookSmooth.lerp(new THREE.Vector3(0, 0, 0), Math.min(1, dt * 5.2));
    camUpSmooth.lerp(new THREE.Vector3(0, 1, 0), Math.min(1, dt * 5.2)).normalize();

    camera.position.copy(camPosSmooth);
    camera.up.copy(camUpSmooth);
    camera.lookAt(camLookSmooth);
    return;
  }

  if (isWardrobeOpen) {
    // Live 3D Eggy-Party Dressing Room Turntable Camera!
    // Frames active piggy cleanly in the open left 52% of the viewport with smooth 360° orbit!
    const charPos = activeChar.model.root.position;
    const baseFwd = activeChar.forward
      .clone()
      .sub(up.clone().multiplyScalar(activeChar.forward.dot(up)))
      .normalize();
    const viewDir = baseFwd.clone().applyAxisAngle(up, wardrobeYaw).normalize();
    const camRight = new THREE.Vector3().crossVectors(up, viewDir).normalize();

    const desiredPos = charPos
      .clone()
      .addScaledVector(viewDir, 4.35)
      .addScaledVector(up, 1.38)
      .addScaledVector(camRight, 0.95);
    const desiredLook = charPos
      .clone()
      .addScaledVector(up, 0.96)
      .addScaledVector(camRight, 0.95);

    const smooth = Math.min(1, dt * 8.5);
    camPosSmooth.lerp(desiredPos, smooth);
    camLookSmooth.lerp(desiredLook, smooth);
    camUpSmooth.lerp(up, Math.min(1, dt * 7.5)).normalize();
    camera.position.copy(camPosSmooth);
    camera.up.copy(camUpSmooth);
    camera.lookAt(camLookSmooth);
    return;
  }

  // Dynamic Apex FOV kick for Sprint & First-Person Immersion!
  const isFP = viewMode === 'first_person' && isStarted && !isOverview && !isWardrobeOpen && !isZenIdle;
  const horizSpeed = activeChar.vel ? activeChar.vel.length() : 0;
  const targetFov = isFP
    ? horizSpeed > 5.5
      ? 72
      : 66
    : horizSpeed > 5.5
      ? 50
      : 46;
  if (Math.abs(camera.fov - targetFov) > 0.04) {
    camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, Math.min(1, dt * 8.5));
    camera.updateProjectionMatrix();
  }
  if (elFpsCrosshair) {
    elFpsCrosshair.classList.toggle('visible', isFP && !skyTrain.isRiding);
  }

  if (skyTrain.isRiding) {
    const pod = skyTrain.activePod;
    const podCenter = pod.group.position.clone().addScaledVector(pod.up, 1.32);
    if (isFP) {
      // First-Person cozy window seat inside the Busan Sky Capsule Train!
      const seatPose = skyTrain.getSeatedWorldPose(activeChar === queenState ? 'queen' : 'general');
      const eyePos = seatPose.pos.clone().addScaledVector(pod.up, 0.92);
      const lookDir = pod.forward
        .clone().applyAxisAngle(pod.up,podYaw)
        .multiplyScalar(Math.cos(fpPitch))
        .addScaledVector(pod.up, Math.sin(fpPitch))
        .normalize();
      camera.position.copy(eyePos);
      camera.up.copy(pod.up);
      camera.lookAt(eyePos.clone().addScaledVector(lookDir, 6.0));
      return;
    }
    // Cozy scenic side-window camera framing BOTH seated piggies AND the passing planet panorama!
    const desiredPos = podCenter
      .clone()
      .addScaledVector(pod.side, podZoom*Math.cos(podPitch)*Math.cos(podYaw-.36))
      .addScaledVector(pod.up, podZoom*Math.sin(podPitch))
      .addScaledVector(pod.forward, podZoom*Math.cos(podPitch)*Math.sin(podYaw-.36));
    const desiredLook = podCenter.clone().addScaledVector(pod.forward, 0.8);
    const smooth = Math.min(1, dt * 6.5);
    camPosSmooth.lerp(desiredPos, smooth);
    camLookSmooth.lerp(desiredLook, smooth);
    camUpSmooth.lerp(pod.up, Math.min(1, dt * 5.5)).normalize();
    camera.position.copy(camPosSmooth);
    camera.up.copy(camUpSmooth);
    camera.lookAt(camLookSmooth);
    return;
  }

  // --- FIRST-PERSON PERSPECTIVE (FPS) WITH APEX EYE-HEIGHT & SUBTLE HEAD-BOB ---
  if (isFP) {
    if (actionMode === 'idle_roam' && !isDragging && document.pointerLockElement !== canvas) {
      camHeading.lerp(activeChar.forward, Math.min(1, dt * 1.4)).normalize();
      camHeading.sub(up.clone().multiplyScalar(camHeading.dot(up))).normalize();
    }
    const charPos = activeChar.model.root.position;
    const fwdBasis = camHeading.clone().sub(up.clone().multiplyScalar(camHeading.dot(up))).normalize();
    const rightBasis = new THREE.Vector3().crossVectors(fwdBasis, up).normalize();

    const baseEyeH = 1.18;
    const bobAmp = activeChar.jumpY <= 0.02 ? Math.min(1, activeChar.speedRatio) * 0.036 : 0;
    const bobY = Math.sin(activeChar.headBobPhase) * bobAmp;
    const bobX = Math.cos(activeChar.headBobPhase * 0.5) * bobAmp * 0.45;

    const eyePos = charPos
      .clone()
      .addScaledVector(up, baseEyeH + bobY)
      .addScaledVector(rightBasis, bobX);

    const lookDir = fwdBasis
      .clone()
      .multiplyScalar(Math.cos(fpPitch))
      .addScaledVector(up, Math.sin(fpPitch))
      .normalize();

    camPosSmooth.copy(eyePos);
    camUpSmooth.copy(up);
    camLookSmooth.copy(eyePos).addScaledVector(lookDir, 6.0);

    camera.position.copy(eyePos);
    camera.up.copy(up);
    camera.lookAt(camLookSmooth);
    return;
  }

  if (isZenIdle && !isDragging && !framedMemory) {
    const qZen = new THREE.Quaternion().setFromAxisAngle(up, dt * 0.09);
    camHeading.applyQuaternion(qZen);
    camHeading.sub(up.clone().multiplyScalar(camHeading.dot(up))).normalize();
  } else if (actionMode === 'idle_roam' && !isDragging) {
    camHeading.lerp(activeChar.forward, Math.min(1, dt * 0.7)).normalize();
    camHeading.sub(up.clone().multiplyScalar(camHeading.dot(up))).normalize();
  }

  const charPos = activeChar.model.root.position;
  const steadyBack = camHeading.clone().negate();
  const portrait = camera.aspect < .85;
  const targetDist = framedMemory === 'liberty' ? (portrait ? 17.8 : 13.5) : isZenIdle ? 14.5 : camDist;
  const targetPitch = framedMemory === 'liberty' ? .31 : isZenIdle ? 0.36 : camPitch;

  const horiz = Math.cos(targetPitch) * targetDist;
  const vert = Math.sin(targetPitch) * targetDist + 1.85;

  const desiredPos = charPos
    .clone()
    .addScaledVector(steadyBack, horiz)
    .addScaledVector(up, vert);

  const desiredDir = desiredPos.clone().normalize();
  const minDesiredR = Math.max(getTerrainRadius(desiredDir), WATER_R) + 1.65;
  if (desiredPos.length() < minDesiredR) {
    desiredPos.copy(desiredDir).multiplyScalar(minDesiredR);
  }

  const desiredLook = charPos.clone().addScaledVector(up, framedMemory === 'liberty' ? 3.1 : 1.45);
  if (framedMemory === 'airport') {
    desiredPos.copy(air.point(portrait?3:6.9,portrait?11:7.2,portrait?40:16.1));
    desiredLook.copy(air.point(.06,2.19,.5));
  }


  const smooth = Math.min(1, dt * 7.2);
  camPosSmooth.lerp(desiredPos, smooth);
  const smoothDir = camPosSmooth.clone().normalize();
  const minSmoothR = Math.max(getTerrainRadius(smoothDir), WATER_R) + 1.35;
  if (camPosSmooth.length() < minSmoothR) {
    camPosSmooth.copy(smoothDir).multiplyScalar(minSmoothR);
  }
  camLookSmooth.lerp(desiredLook, smooth);
  camUpSmooth.lerp(up, Math.min(1, dt * 6.5)).normalize();

  camera.position.copy(camPosSmooth);
  camera.up.copy(camUpSmooth);
  camera.lookAt(camLookSmooth);
}

let lastTimeLabel = '';
function updateDayNightAndBiome(dt) {
  if (dayAutoFlow) {
    dayCycleT = (dayCycleT + dt / DAY_CYCLE_DURATION_SEC) % 1;
  }
  const tInfo = getTimePhaseInfo(dayCycleT);
  const label = `${tInfo.icon} ${tInfo.label} ${tInfo.timeStr}`;
  if (label !== lastTimeLabel) {
    lastTimeLabel = label;
    setBtnContent(btnTime, tInfo.icon, tInfo.label);
    btnTime.title = `当前：${tInfo.label} ${tInfo.timeStr}（点击切换昼夜时段 / T）`;
  }

  const biome = activeChar.dir.distanceTo(hub)<.29 ? {id:'airport',num:'✈',zh:'猪猪国国际机场',en:'PIGGY INTERNATIONAL',caption:'从南半球的草坡起飞，越过云海，去塔那岛看火山。'} : getBiomeAt(activeChar.dir);
  if (biome.id !== currentBiomeId) {
    if (currentBiomeId === '') {
      currentBiomeId = biome.id;
      elBiomeNum.textContent = biome.num;
      elBiomeEn.textContent = biome.en;
      elBiomeZh.textContent = biome.zh;
      elBiomeCap.textContent = biome.caption;
    } else {
      if (pendingBiomeId !== biome.id) {
        pendingBiomeId = biome.id;
        pendingBiomeDwell = 0;
      } else {
        pendingBiomeDwell += dt;
        if (pendingBiomeDwell >= 0.55) {
          currentBiomeId = biome.id;
          pendingBiomeId = '';
          pendingBiomeDwell = 0;
          elBiomeNum.textContent = biome.num;
          elBiomeEn.textContent = biome.en;
          elBiomeZh.textContent = biome.zh;
          elBiomeCap.textContent = biome.caption;
          if (isStarted && !framedMemory) {
            showZeldaBanner(biome.zh, biome.en, `biome_${biome.id}`);
          }
        }
      }
    }
  } else {
    pendingBiomeId = '';
    pendingBiomeDwell = 0;
  }

  // Update live Debug Geographic Coordinates (X / Y / H) cleanly beneath minimap!
  if (elCoordX && elCoordY && elCoordH) {
    const dc = dirToDebugCoords(activeChar.dir);
    const hVal = activeChar.model.root.position.length().toFixed(1);
    const keyStr = `${dc.x},${dc.y},${hVal}`;
    if (keyStr !== lastCoordStr) {
      lastCoordStr = keyStr;
      elCoordX.textContent = `${dc.x >= 0 ? '+' : ''}${dc.x.toFixed(1)}`;
      elCoordY.textContent = `${dc.y >= 0 ? '+' : ''}${dc.y.toFixed(1)}`;
      elCoordH.textContent = hVal;
    }
  }

  const playerPos = activeChar.model.root.position;
  let best = null;
  let bestDist = 5.0;
  for (const w of world.wonders) {
    const d = playerPos.distanceTo(w.pos);
    if (d < bestDist) {
      bestDist = d;
      best = w;
    }
  }
  nearestWonder = best;

  // Check if a cooked「流水蒸肉」platter is waiting at the downstream bamboo pickup dock!
  nearCookedMeatDock = false;
  if (world.steamingEvent && world.steamingEvent.phase === 'ready') {
    const dockPos = world.steamingEvent.pickupDir.clone().multiplyScalar(WATER_R + 0.6);
    if (playerPos.distanceTo(dockPos) < 5.2) {
      nearCookedMeatDock = true;
    }
  }

  // Check proximity to Outdoor Sky Capsule Station & Ticket-Seller Piggy & Meadow Cats!
  const stDist = activeChar.dir.distanceTo(skyTrain.boardSpotDir) * WATER_R;
  const stPlatDist = activeChar.dir.distanceTo(skyTrain.stationDir) * WATER_R;
  nearTrainStation = !skyTrain.isRiding && (stDist < 5.2 || stPlatDist < 5.6);
  if (nearTrainStation && !wasNearTrainStation && isStarted) {
    showDialogue('售票员猪猪', '“欢迎乘坐海云台天空胶囊小火车！靠窗双人票已经备好啦，按 E 检票上车哦～”', 4600);
  }
  wasNearTrainStation = nearTrainStation;
  // Check proximity to Easter Egg「奶娃」
  nearNaiwa =
    !skyTrain.isRiding &&
    world.naiwaInfo &&
    activeChar.dir.distanceTo(world.naiwaInfo.dir) * WATER_R < 5.2;
  if (nearNaiwa && !wasNearNaiwa && isStarted) {
    showDialogue('奶娃', '“嘿嘿～被你们偶遇啦！摸摸圆滚滚的小肚子，按 E 领取「奶娃的祝福」吧！”', 4800);
  }
  wasNearNaiwa = nearNaiwa;

  nearbyMemory = null;
  if (!skyTrain.isRiding && !flightGadgets.isFlying && !whirlwind.isActive) {

    if (activeChar.dir.distanceTo(world.liberty.dir) < .194) nearbyMemory = 'liberty';
  }
  nearestMeadowCat = !skyTrain.isRiding ? worldCats.getNearestCat(activeChar.dir, 0.13) : null;

  // Walking right up to the cat still offers its own interaction.
  if (!framedMemory && nearestMeadowCat && activeChar.dir.distanceTo(nearestMeadowCat.dir) < .05) nearbyMemory = null;

  elInteract.classList.toggle('air-prompt',atDesk());
  if(!localActivity())elInteract.classList.remove('greeting');
  const here=localActivity();
  if(here){
    const speaking=greeting?.who===here && performance.now()<greeting.end;
    elInteract.classList.toggle('greeting',speaking);
    elInteractText.textContent=speaking?greeting.line:here===court?'蓝湾网球场 · 换上球衣开球':'打招呼 · '+here.name;
    elInteract.classList.add('visible');
  } else if(atDesk() && !isOverview && !isZenIdle) {
    elInteractText.textContent='售票员猪猪 · 飞往瓦努阿图';
    elInteract.classList.add('visible');
  } else if (skyTrain.isRiding && !isOverview && isStarted && !isZenIdle) {
    elInteractText.textContent = '下车离开天空胶囊小火车（也可按 Space / B）';
    elInteract.classList.add('visible');
  } else if (nearTrainStation && !isOverview && isStarted && !isZenIdle && actionMode === 'manual') {
    elInteractText.textContent = '找售票员猪猪检票 · 乘坐天空胶囊小火车';
    elInteract.classList.add('visible');
  } else if (nearNaiwa && !isOverview && isStarted && !isZenIdle && actionMode === 'manual') {
    elInteractText.textContent = '遇见奶娃 · 领取「奶娃的祝福」';
    elInteract.classList.add('visible');
  } else if (nearCookedMeatDock && !isOverview && isStarted && !isZenIdle && actionMode === 'manual') {
    elInteractText.textContent = '品尝刚蒸熟的「流水蒸肉」';
    elInteract.classList.add('visible');
  } else if (nearbyMemory && !isOverview && isStarted && !isZenIdle && actionMode === 'manual') {
    elInteractText.textContent = window.innerWidth <= 600
      ? '纽约回忆'
      : '回忆「' + TRAVEL_MEMORIES[nearbyMemory].title + '」';
    elInteract.classList.add('visible');
  } else if (nearestMeadowCat && !isOverview && isStarted && !isZenIdle && actionMode === 'manual') {
    elInteractText.textContent = `陪小猫「${nearestMeadowCat.nameZh}」看一颗流星落在脸上`;
    elInteract.classList.add('visible');
  } else if (nearestWonder && !isOverview && isStarted && !isZenIdle && actionMode === 'manual') {
    elInteractText.textContent = nearestWonder.activated
      ? `${nearestWonder.promptZh} · 再一次`
      : nearestWonder.promptZh;
    elInteract.classList.add('visible');
  } else {
    elInteract.classList.remove('visible');
  }
}

/**
 * Automatically hides a house's roof ONLY when Piggy Queen or Piggy General actually steps
 * inside the interior walls (checked in exact house local coordinates — never outside side walls!).
 */
function updateWalkableHouses() {
  const isInside = (charState, h) => {
    if (charState.dir.distanceTo(h.dir) * WATER_R > 3.4) return false;
    _tmpLocal.copy(charState.dir).multiplyScalar(h.floorR).sub(h.originPos).applyQuaternion(h.invQuat);
    return Math.abs(_tmpLocal.x) < h.halfW - 0.12 && Math.abs(_tmpLocal.z) < h.halfD - 0.08;
  };
  for (const h of world.walkableHouses) {
    h.roofGroup.visible = !(isInside(queenState, h) || isInside(generalState, h));
  }
}

const _projPos = new THREE.Vector3();
function updateOverheadBubbles() {
  const chatting=greeting && greeting.end>performance.now() && greeting.who===localActivity();
  document.body.classList.toggle('family-chat',!!chatting);
  const w = window.innerWidth;
  const h = window.innerHeight;
  const entries = [
    {
      key: 'queen',
      getPos: () => _projPos.copy(queenState.model.root.position).addScaledVector(queenState.dir, 1.98),
    },
    {
      key: 'general',
      getPos: () => _projPos.copy(generalState.model.root.position).addScaledVector(generalState.dir, 2.02),
    },
    {
      key: 'mouse',
      getPos: () => (world.mouseChefInfo ? world.mouseChefInfo.getHeadWorldPos(_projPos) : _projPos.set(0, -999, 0)),
    },
    {
      key: 'ticket',
      getPos: () =>
        skyTrain.ticketPiggyInfo ? skyTrain.ticketPiggyInfo.getHeadWorldPos(_projPos) : _projPos.set(0, -999, 0),
    },
    {
      key: 'cat',
      getPos: () => (activeSpeakingCat ? activeSpeakingCat.getHeadBubblePos(_projPos) : _projPos.set(0, -999, 0)),
    },
    {
      key: 'naiwa',
      getPos: () => (world.naiwaInfo ? world.naiwaInfo.getHeadWorldPos(_projPos) : _projPos.set(0, -999, 0)),
    },
  ];

  const isFPView = viewMode === 'first_person' && isStarted && !isOverview && !isWardrobeOpen && !isZenIdle;
  const activeKey = activeChar === queenState ? 'queen' : 'general';
  const marginX = playingMemory ? Math.min(155, w * .5) : Math.min(155, Math.max(88, w * 0.28));

  for (const e of entries) {
    const el = bubbleEls[e.key];
    if (!el || !bubbleActive[e.key]) continue;

    // In First-Person mode, dock the active piggy's own speech neatly at bottom-center so lines are never clipped above the camera!
    if (isFPView && (e.key === activeKey || (playingMemory && ['queen', 'general'].includes(e.key)))) {
      el.style.visibility = 'visible';
      el.style.left = `${(w * 0.5).toFixed(1)}px`;
      el.style.top = `${Math.max(120, h - 118).toFixed(1)}px`;
      continue;
    }

    e.getPos();
    const distToCam = camera.position.distanceTo(_projPos);
    _projPos.project(camera);

    // Only show overhead bubble when the speaker is actually visible on-screen (never clamp off-screen NPCs onto HUD cards!)
    const maxDist = e.key === 'mouse' ? 28 : 48;
    const onScreen = Math.abs(_projPos.x) <= 0.88 && Math.abs(_projPos.y) <= 0.84;
    const inFront = _projPos.z > -1 && _projPos.z < 1 && distToCam < maxDist && onScreen;
    if (!inFront) {
      el.style.visibility = 'hidden';
      continue;
    }
    el.style.visibility = 'visible';
    const sx = THREE.MathUtils.clamp((_projPos.x * 0.5 + 0.5) * w, marginX, Math.max(marginX, w - marginX));
    const sy = THREE.MathUtils.clamp((-_projPos.y * 0.5 + 0.5) * h - 14, 96, Math.max(110, h - 85));
    el.style.left = `${sx.toFixed(1)}px`;
    el.style.top = `${sy.toFixed(1)}px`;
  }
}

const court=tennis(scene,renderer,[queenModel,generalModel],fashion,audio,world,()=>{
  clearAllKeys();exitPointerLockSafe();clearDialogueQueue();closeToolbox();audio.field?.mix('dirt');
});
const travel=atlas(renderer,{get mode(){return air.mode},transfer(home){air.transfer(home)}},
  ()=>isStarted&&!camOptics.isPhotoMode&&((air.mode==='home'&&isOverview)||air.overview)&&!whirlwind.isActive,
  ()=>{if(isOverview)toggleOverview();if(air.overview)air.globe(false);},
  ()=>{clearAllKeys();closeToolbox();if(skyTrain.isRiding)toggleTrainRide();stopFlightImmediatelyAndGround();});
await revealStage(.97,"准备南太平洋航线…");
const air = await pacific({scene,renderer,camera,styleManager,world,queenModel,generalModel,camOptics,
  leave:()=>{exitPointerLockSafe();clearAllKeys();clearDialogueQueue();audio.setRainWeather(0);},
  home:()=>{clearAllKeys();visitMemory('airport');},audio});
window.__piggyApp.air=air;
elStartBtn.addEventListener('click', startExperience);
elStartBtn.addEventListener('touchend', (e) => {
  e.preventDefault();
  startExperience();
});
document.documentElement.style.setProperty('--loaded','1');
bootReady = true;
if (elStartBtn) {
  elStartBtn.classList.remove('is-loading');
  elStartBtn.textContent = '踏入猪猪国';
}
if (pendingEarlyStart) {
  startExperience();
}
const showPerfBadge = new URLSearchParams(window.location.search).has('perf');
let perfEl = null, perfFrames = 0, perfAccum = 0, perfLast = performance.now();
if (showPerfBadge) {
  perfEl = document.createElement('div');
  perfEl.id = 'perf-badge';
  document.body.appendChild(perfEl);
}
function tickPerfBadge() {
  if (!perfEl) return;
  perfFrames++;
  const now = performance.now();
  perfAccum = now - perfLast;
  if (perfAccum >= 500) {
    const fps = (perfFrames * 1000) / perfAccum;
    const ms = perfAccum / perfFrames;
    const info = renderer.info.render;
    perfEl.textContent = `FPS: ${fps.toFixed(1)} (${ms.toFixed(1)}ms) | Calls: ${info.calls} | Tris: ${(info.triangles / 1000).toFixed(0)}k | DPR: ${renderer.getPixelRatio().toFixed(2)}`;
    perfFrames = 0;
    perfLast = now;
  }
}

// Re-evaluate resolution over full visible windows, never on individual slow frames.
let windowStart=performance.now(),frameCount=0;
const maxDpr=renderer.getPixelRatio();
function adaptResolution(){
  const now=performance.now();
  if(document.hidden||camOptics.isPhotoMode||!isStarted){
    frameCount=0;windowStart=now;return;
  }
  frameCount++;
  if(now-windowStart<3400)return;
  const fps=frameCount*1000/(now-windowStart);
  const d=renderer.getPixelRatio();
  const goal=fps<26?Math.max(Math.min(.85,maxDpr),d-.16):fps>53?Math.min(maxDpr,d+.08):d;
  if(Math.abs(goal-d)>.01)renderer.setPixelRatio(goal);
  windowStart=now;frameCount=0;
}
function animate() {
  adaptResolution();
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;

  // The opaque welcome page has its own animation. Avoid rendering an invisible planet behind it.
  if(!isStarted)return;
  const playerWorldPos = isStarted ? activeChar.model.root.position : null;
  const dayLightEarly = getDayLightingState(dayCycleT);
  const airportDark = Math.max(dayLightEarly.nightFactor, THREE.MathUtils.smoothstep(0.18 - dayLightEarly.lightDir.dot(hub), 0, 0.55));
  if(court.frame(dt,elapsed)||travel(dt)){tickPerfBadge();return;}
  for(const r of relatives)r.tick(elapsed,dt,activeChar,companionChar);
  if(air.frame(dt,elapsed,playerWorldPos,airportDark)) { tickPerfBadge(); return; }
  updateActiveMovement(dt);
  updateCompanionAI(dt);

  const dayLight = getDayLightingState(dayCycleT);
  if(skyTrain.isRiding) audio.field?.mix("wood");
  skyTrain.update(dt, elapsed, dayLight.nightFactor, isStarted ? activeChar.dir : null, playerWorldPos);

  // Update Bamboo Copter & Jetpack flight altitude, trails, safe landing & Idle Roam spontaneous flying!

  const canAutoFly =
    isStarted && !playingMemory &&
    !skyTrain.isRiding &&
    !isOverview &&
    !isWardrobeOpen &&
    !whirlwind.isActive &&
    !isCharInsideAnyHouse(activeChar);
  flightGadgets.update(dt, elapsed, {
    activeChar,
    companionChar,
    queenModel,
    generalModel,
    isIdleRoam: actionMode === 'idle_roam',
    canAutoFly,
    ascendHeld: !!keys['Space'],
    findSafeDryLandFn: findNearestSafeDryLand,
  });


  if (skyTrain.isRiding) {
    queenState.waterDepth = generalState.waterDepth = 0;
    // Seat BOTH Piggy Queen & Piggy General side-by-side inside the Busan Sky Capsule!
    const qPose = skyTrain.getSeatedWorldPose('queen');
    const gPose = skyTrain.getSeatedWorldPose('general');
    queenModel.root.position.copy(qPose.pos);
    queenModel.root.quaternion.copy(qPose.quat);
    queenState.dir.copy(qPose.dir);
    queenState.forward.copy(qPose.forward);
    queenModel.animate(elapsed, 0, false, false, 0, 0, false, 'ghibli');

    generalModel.root.position.copy(gPose.pos);
    generalModel.root.quaternion.copy(gPose.quat);
    generalState.dir.copy(gPose.dir);
    generalState.forward.copy(gPose.forward);
    generalModel.animate(elapsed, 0, false, false, 0, 0, false, 'ghibli');
  } else {
    syncCharacterTransform(queenState, dt, elapsed);
    syncCharacterTransform(generalState, dt, elapsed);
  }

  // Hide active piggy mesh cleanly in First-Person so zero head/glasses clip the camera!
  const hideActiveInFP = viewMode === 'first_person' && isStarted && !isOverview && !isWardrobeOpen && !isZenIdle;
  queenModel.root.visible = !(hideActiveInFP && activeChar === queenState);
  generalModel.root.visible = !(hideActiveInFP && activeChar === generalState);

  updateDayNightAndBiome(dt);
  if (world.steamingEvent) {
    planet.setMagmaGlow(world.steamingEvent.magmaGlow, world.steamingEvent.midCreekDir);
  }
  planet.update(dt, elapsed, dayCycleT, null, weather.intensity);
  grass.update(elapsed, dayLight.lightDir, dayLight.grassSun, dayLight.grassShadow, dayLight.nightFactor);
  world.update(dt, elapsed, dayLight.nightFactor, playerWorldPos);
  fashion.update(dt);
  worldCats.update(dt, elapsed, isStarted ? activeChar.dir : null, playerWorldPos);
  skyCat.update(dt, elapsed, activeChar, isStarted && !skyTrain.isRiding && !playingMemory);
  const canWhirlwindAuto =
    isStarted && !playingMemory && !skyTrain.isRiding && !flightGadgets.isFlying && !isOverview && !isWardrobeOpen && !isCharInsideAnyHouse(activeChar);
  whirlwind.update(dt, elapsed, activeChar, weather.isRaining, canWhirlwindAuto, findSafeWhirlwindLanding);

  // Update Cozy Rainy Weather + ASMR Rain Audio + automatic Rain Umbrella Couple Dialogue!
  weather.update(dt, elapsed, activeChar.dir, activeChar.model.root.position.length());
  if (weather.isRaining && !wasRainingLastFrame && isStarted && !playingMemory) {
    updateUmbrellaUI();
    if (umbrellaMode === 'auto') audio.playUmbrellaToggle(true);
    playRainUmbrellaDialogue();
  }
  wasRainingLastFrame = weather.isRaining;
  audio.setRainWeather(weather.intensity);
  renderer.toneMappingExposure = THREE.MathUtils.lerp(styleManager.mode === 'paint' ? 1.0 : 1.06, 0.94, weather.intensity);
  if (btnWeather) {
    const isR = weather.isRaining;
    const wIco = btnWeather.querySelector('.btn-ico');
    const curIco = wIco ? wIco.textContent : btnWeather.textContent;
    if ((isR && curIco !== '🌧️') || (!isR && curIco !== '🌤️')) {
      setBtnContent(btnWeather, isR ? '🌧️' : '🌤️', isR ? '细雨 ASMR' : '晴朗微风');
      btnWeather.classList.toggle('active', isR);
    }
  }

  // Update「奶娃的祝福」shimmering golden-mint lucky aura around the active piggy!
  if (naiwaBlessTimer > 0) {
    naiwaBlessTimer = Math.max(0, naiwaBlessTimer - dt);
    naiwaBlessGroup.visible = true;
    const up = activeChar.dir;
    const basePos = activeChar.model.root.position;
    const ref = Math.abs(up.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
    const t1 = new THREE.Vector3().crossVectors(up, ref).normalize();
    const t2 = new THREE.Vector3().crossVectors(up, t1).normalize();
    const fade = Math.min(1, naiwaBlessTimer / 2.0);
    for (const bo of blessOrbs) {
      const a = elapsed * 2.4 + bo.phase;
      const rad = 0.92;
      const h = 0.78 + Math.sin(elapsed * 3.1 + bo.phase) * 0.36;
      bo.mesh.position
        .copy(basePos)
        .addScaledVector(up, h)
        .addScaledVector(t1, Math.cos(a) * rad)
        .addScaledVector(t2, Math.sin(a) * rad);
      bo.mesh.rotation.y = elapsed * 3.0;
      bo.mesh.scale.setScalar(fade);
    }
  } else {
    naiwaBlessGroup.visible = false;
  }
  updateWalkableHouses();
  updateDecals(dt);
  updateCamera(dt, elapsed);
  updateOverheadBubbles();
  let target=null;
  if(elInteract.classList.contains('visible')&&!skyTrain.isRiding){
    const activity=localActivity(),p=new THREE.Vector3();
    if(activity&&activity!==court)target=activity.dir.clone().multiplyScalar(getTerrainRadius(activity.dir)+2.05);
    else if(!activity){
      if(atDesk())target=air.point(-2.3,2.14,.28);
      else if(nearTrainStation)target=skyTrain.ticketPiggyInfo?.getHeadWorldPos(p);
      else if(nearNaiwa)target=world.naiwaInfo.getHeadWorldPos(p);
      else if(!nearCookedMeatDock&&!nearbyMemory){
        if(nearestMeadowCat)target=nearestMeadowCat.getHeadBubblePos(p);
        else if(nearestWonder?.id==='mouseKitchen')target=world.mouseChefInfo.getHeadWorldPos(p);
      }
    }
  }
  anchorPrompt(elInteract,target,camera);

  if (minimap) {
    minimap.update(
      activeChar.dir,
      skyTrain.isRiding ? skyTrain.activePod.forward : activeChar.forward,
      companionChar.dir,
      skyTrain.getPodDirs(),
      worldCats.cats,
      skyTrain.isRiding
    );
  }

  const painted = styleManager.mode === 'paint';
  updateWash(painted, elapsed, weather.intensity, sunLight, hemiLight, rimLight, camera,
    queenModel.root, generalModel.root, skyTrain.isRiding || flightGadgets.isFlying || whirlwind.isActive,
    dayLight.nightFactor, scene);

  // Tight player-following shadow frustum locked 100% to wash.uKey so MeshToonMaterial & MeshStandardMaterial match!
  _sunDirTmp.copy(isOverview ? sunLight.position : wash.uKey.value).normalize();
  const wantHalf = isOverview ? 42 : 21;
  if (wantHalf !== curShadowHalf) {
    curShadowHalf = wantHalf;
    sunLight.shadow.camera.left = -wantHalf;
    sunLight.shadow.camera.right = wantHalf;
    sunLight.shadow.camera.top = wantHalf;
    sunLight.shadow.camera.bottom = -wantHalf;
    sunLight.shadow.camera.far = isOverview ? 190 : 120;
    sunLight.shadow.camera.updateProjectionMatrix();
  }
  if (isOverview) {
    sunLight.target.position.set(0, 0, 0);
    sunLight.position.copy(_sunDirTmp).multiplyScalar(96);
  } else {
    sunLight.target.position.copy(activeChar.model.root.position);
    sunLight.position.copy(sunLight.target.position).addScaledVector(_sunDirTmp, 64);
  }
  sunLight.target.updateMatrixWorld();

  sunLight.shadow.normalBias = painted && !isCoarseMobile ? 0.036 : 0.07;
  sunLight.shadow.bias = painted && !isCoarseMobile ? -0.00018 : -0.0004;

  // Virtual camera optics: dynamic sprint/flight FOV breathing, subtle walking cadence & directional sun lens flare!
  const charSpeed = activeChar.vel ? activeChar.vel.length() : 0;
  const isSprinting = (keys['ShiftLeft'] || keys['ShiftRight']) && charSpeed > 1.2;
  const wantFov = isOverview
    ? 44
    : flightGadgets.isFlying || whirlwind.isActive
      ? 51.5
      : isSprinting
        ? 50.0
        : activeChar.jumpY > 0.2
          ? 48.2
          : 46.0;
  camOptics.setContext(
    () => renderer.render(scene, camera),
    () => `猪猪国 · ${(document.getElementById('biome-zh')?.textContent || '晨光绿野').trim()}`
  );
  camOptics.setLetterbox(false);
  camOptics.update(camera, dt, {
    targetFov: wantFov,
    sunDir: _sunDirTmp,
    sunStrength: (1 - dayLight.nightFactor * 0.85) * (1 - weather.intensity * 0.85),
    moveSpeed: isOverview || skyTrain.isRiding ? 0 : Math.min(1, charSpeed / 5.5),
    time: elapsed,
    enableBob: !isOverview && !skyTrain.isRiding && !isWardrobeOpen && viewMode !== 'first_person',
  });

  renderer.render(scene, camera);
  tickPerfBadge();
}

window.__piggyDebug = {
  probeAt(lonDeg, latDeg, maxDist = 5.5) {
    const lon = (lonDeg * Math.PI) / 180;
    const lat = (latDeg * Math.PI) / 180;
    const d = new THREE.Vector3(Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon)).normalize();
    const s = sampleTerrain(d);
    const localR = Math.max(WATER_R, s.radius);
    const near = [];
    for (const c of world.colliders) {
      const dist = d.distanceTo(c.dir) * localR;
      if (dist <= maxDist) {
        const dc = dirToDebugCoords(c.dir);
        near.push({ label: c.label || 'unknown', radius: c.radius, dist: Number(dist.toFixed(2)), x: dc.x, y: dc.y });
      }
    }
    near.sort((a, b) => a.dist - b.dist);
    return {
      biome: getBiomeAt(d),
      dry: isDryOrBridge(d),
      waterDepth: getWalkableRadius(d).depth,
      elev: Number(s.elev.toFixed(2)),
      clearance: Number(getObstacleClearance(d, null).toFixed(2)),
      nearColliders: near,
    };
  },
  teleportToCoords(lonDeg, latDeg) {
    const lon = (lonDeg * Math.PI) / 180;
    const lat = (latDeg * Math.PI) / 180;
    const d = new THREE.Vector3(Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon)).normalize();
    teleportToDir(d, null, '');
  },
};

syncCharacterTransform(queenState, 0.016, 0);
syncCharacterTransform(generalState, 0.016, 0);
camPosSmooth.set(0, 56, 30);
animate();
}

bootPiggyKingdom().catch((err) => {
  console.error('[PiggyKingdom] Boot failed:', err);
  if (earlyStartBtn) {
    earlyStartBtn.textContent = '加载遇到网络波动，请点此刷新重试';
    earlyStartBtn.onclick = () => window.location.reload();
  }
});
