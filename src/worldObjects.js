
import { makeLiberty } from './liberty.js?v=77';
import * as THREE from '../vendor/three.module.min.js';
import { createGlowSpriteTexture } from './textures.js?v=77';
import {
  ANCHORS,
  WATER_R,
  PLANET_BASE_R,
  sampleTerrain,
  getTerrainRadius,
  getSignedRiverMetric,
  placeOnSphere,
} from './planet.js?v=77';
import { routes, HOUSE_SPOTS, registerClearing, getPathFactor } from './paths.js?v=77';
import { createMouseChef, createNaiwa } from './characters.js?v=77';
import { createNpcGazeController } from './npcGaze.js?v=77';
import { instantiateBlenderAsset, batchStaticGroup } from './modelLoader.js?v=77';

/**
 * Upgraded world objects for the enlarged (R = 33) 猪猪国 (Piggy Kingdom):
 * - ZERO flags anywhere (watchtower now topped with a warm glowing stone lantern cupola!)
 * - Tall sleek Wind Power Turbines (风力发电风车) on Kelvin Grove rolling hills
 * - Large riverside Waterwheel (水车) genuinely dipping into the flowing creek water with splash foam!
 * - 4 exact perpendicular arched bridges spanning the unbroken 360° creek
 * - Soft yet eye-catching warm nighttime glow system (halos + emissive windows + warm point lights + streetlamps)
 */

function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// --- NIGHTTIME SOFT LUMINOUS GLOW HELPER ---
function makeGlowManager() {
  const warmTex = createGlowSpriteTexture('#fff9e0', '#ffd073', '#ff8c3a');
  const coolTex = createGlowSpriteTexture('#f0fbff', '#9ee8ff', '#4da8e8');
  const redWarmTex = createGlowSpriteTexture('#fff0e8', '#ff9675', '#ff5242');

  const sprites = [];    // { sprite, baseScale, maxOpacity, phase, alwaysOn }
  const emissives = [];  // { mat, dayEmissive, nightEmissive }
  const lights = [];     // { light, maxIntensity }

  return {
    addHalo(parent, pos, scale = 1.8, opts = {}) {
      const tex = opts.tone === 'cool' ? coolTex : opts.tone === 'beacon' ? redWarmTex : warmTex;
      const softScale = scale * 0.50;
      const softMaxOp = Math.min(0.36, (opts.maxOpacity ?? 0.72) * 0.42);
      const mat = new THREE.SpriteMaterial({
        map: tex,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(mat);
      sp.position.copy(pos);
      sp.scale.setScalar(softScale);
      parent.add(sp);
      sprites.push({
        sprite: sp,
        baseScale: softScale,
        maxOpacity: softMaxOp,
        phase: Math.random() * Math.PI * 2,
        alwaysOn: opts.alwaysOn || false,
      });
      return sp;
    },
    addEmissive(mesh, dayEmissive = 0.18, nightEmissive = 0.88) {
      emissives.push({
        mesh,
        dayEmissive: Math.min(dayEmissive, 0.26),
        nightEmissive: Math.min(nightEmissive, 0.92),
      });
    },
    addNightLight(parent, pos, color = 0xffbe66, maxIntensity = 1.2, distance = 12) {
      // Cap dynamic PointLights to 2 soft cozy lights for atmosphere without harsh spotlight wash!
      if (lights.length >= 2) return null;
      const light = new THREE.PointLight(color, 0, distance, 1.8);
      light.position.copy(pos);
      parent.add(light);
      lights.push({ light, maxIntensity: Math.min(1.15, maxIntensity * 0.40) });
      return light;
    },
    update(elapsed, nightFactor) {
      const nf = Math.max(0, Math.min(1, nightFactor));
      // Gentle atmospheric twilight bloom — cozy lantern warmth, never sun-bright glare!
      const glowCurve = nf * nf * (3 - 2 * nf);
      for (const s of sprites) {
        const pulse = 0.95 + Math.sin(elapsed * 2.0 + s.phase) * 0.05;
        const vis = s.alwaysOn ? Math.max(0.28, glowCurve) : glowCurve;
        s.sprite.material.opacity = vis * s.maxOpacity * pulse;
        s.sprite.scale.setScalar(s.baseScale * (0.84 + vis * 0.24) * pulse);
        s.sprite.visible = s.sprite.material.opacity > 0.015;
      }
      for (const e of emissives) {
        if (e.mesh.material && 'emissiveIntensity' in e.mesh.material) {
          e.mesh.material.emissiveIntensity = THREE.MathUtils.lerp(e.dayEmissive, e.nightEmissive, glowCurve);
        }
      }
      for (const l of lights) {
        l.light.intensity = l.maxIntensity * glowCurve;
      }
    },
  };
}

// --- BLENDER 5.3.1 STUDIO SCENERY & ARCHITECTURE PREFABS ---

function makeTallBroadleafTree(styleManager, baseColorHex, scale = 1.0) {
  const baseCol = new THREE.Color(baseColorHex);
  const lightCol = baseCol.clone().offsetHSL(0.015, 0.04, 0.09).getHex();
  const deepCol = baseCol.clone().offsetHSL(-0.015, 0.02, -0.07).getHex();
  const model = instantiateBlenderAsset('flora', 'Tree_Broadleaf', styleManager, {
    scale,
    colorOverrides: {
      Foliage_BroadMid: baseColorHex,
      Foliage_BroadSun: lightCol,
      Foliage_BroadDeep: deepCol,
    },
  });
  return model || new THREE.Group();
}

function makeTallAlpinePine(styleManager, snowy = false, scale = 1.0) {
  const model = instantiateBlenderAsset('flora', snowy ? 'Tree_SnowPine' : 'Tree_Pine', styleManager, {
    scale,
  });
  return model || new THREE.Group();
}

function makeGlassDomeRose(styleManager, glowMgr, animatedList) {
  const g = instantiateBlenderAsset('architecture', 'Landmark_RoseDome', styleManager, { glowMgr }) || new THREE.Group();
  const roseHead = g.getObjectByName('Rose_Head');

  glowMgr.addHalo(g, new THREE.Vector3(0, 1.25, 0), 3.2, { tone: 'beacon', maxOpacity: 0.82, alwaysOn: true });
  glowMgr.addNightLight(g, new THREE.Vector3(0, 1.3, 0), 0xff8fa3, 2.2, 10);

  const petals = [];
  for (let i = 0; i < 6; i++) {
    const pt = new THREE.Mesh(
      new THREE.CircleGeometry(0.055, 6),
      new THREE.MeshBasicMaterial({ color: 0xff9eb2, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    g.add(pt);
    petals.push({ mesh: pt, phase: (i / 6) * Math.PI * 2 });
  }
  animatedList.push((_dt, t) => {
    if (roseHead) roseHead.rotation.y = Math.sin(t * 0.9) * 0.14;
    for (const p of petals) {
      const a = t * 0.65 + p.phase;
      p.mesh.position.set(Math.cos(a) * 0.82, 0.85 + Math.sin(t * 1.4 + p.phase) * 0.45, Math.sin(a) * 0.82);
      p.mesh.rotation.set(t + p.phase, a, t * 0.7);
    }
  });
  return g;
}

function makeFairytaleMushrooms(styleManager, scale = 1.0) {
  return instantiateBlenderAsset('flora', 'Prop_Mushrooms', styleManager, { scale }) || new THREE.Group();
}

function makeStorybookBench(styleManager) {
  return instantiateBlenderAsset('architecture', 'Prop_Bench', styleManager) || new THREE.Group();
}

function makeRiverWillow(styleManager, scale = 1.0, animatedList = null) {
  const g = instantiateBlenderAsset('flora', 'Tree_Willow', styleManager, { scale }) || new THREE.Group();
  const frondsPivot = g.getObjectByName('Tree_Willow_Curtains');
  if (animatedList && frondsPivot) {
    frondsPivot.userData.__noBatch = true;
    const phase = Math.random() * Math.PI * 2;
    animatedList.push((_dt, t) => {
      frondsPivot.rotation.z = Math.sin(t * 1.45 + phase) * 0.068;
      frondsPivot.rotation.x = Math.cos(t * 1.15 + phase) * 0.052;
    });
  }
  return g;
}

function makeJapaneseSakuraTree(styleManager, scale = 1.0, sakuraPetalAnchors = null) {
  const g = instantiateBlenderAsset('flora', 'Tree_Sakura', styleManager, { scale }) || new THREE.Group();
  if (sakuraPetalAnchors) {
    sakuraPetalAnchors.push(g);
  }
  return g;
}

function makeAutumnRedMapleTree(styleManager, scale = 1.0) {
  return instantiateBlenderAsset('flora', 'Tree_Maple', styleManager, { scale }) || new THREE.Group();
}

function makeTallFloweringShrub(styleManager, scale = 1.0, blossomCol = 0xffc7d4) {
  return (
    instantiateBlenderAsset('flora', 'Shrub_Flower', styleManager, {
      scale: scale * 0.82,
      colorOverrides: { Flower_ShrubPrimary: blossomCol },
    }) || new THREE.Group()
  );
}

function makeStorybookLampPost(styleManager, glowMgr, withLight = false) {
  const g = instantiateBlenderAsset('architecture', 'Prop_LampPost', styleManager, { glowMgr }) || new THREE.Group();
  glowMgr.addHalo(g, new THREE.Vector3(0.46, 2.12, 0), 2.8, { maxOpacity: 0.82 });
  if (withLight) {
    glowMgr.addNightLight(g, new THREE.Vector3(0.46, 2.12, 0), 0xffbd61, 2.4, 12);
  }
  return g;
}

function makeWindPowerTurbine(styleManager, glowMgr, scale = 1.0) {
  const g = instantiateBlenderAsset('architecture', 'Landmark_WindTurbine', styleManager, { scale, glowMgr }) || new THREE.Group();
  const rotorPivot = g.getObjectByName('Turbine_Rotor') || new THREE.Group();
  rotorPivot.userData.__noBatch = true;
  batchStaticGroup(g, g, styleManager, false);
  glowMgr.addHalo(g, new THREE.Vector3(0, 11.49, -0.75), 2.8, { tone: 'beacon', maxOpacity: 0.78 });
  return { group: g, rotorPivot };
}

function makeWalkableHouse(styleManager, glowMgr, roofColor = 0xb86a5e, animatedList = null, withNightLight = true) {
  const W = 4.6;
  const D = 4.4;
  const H = 2.9;
  const doorW = 1.82;
  const g =
    instantiateBlenderAsset('architecture', 'House_PiggyHome', styleManager, {
      glowMgr,
      colorOverrides: { Roof_Primary: roofColor },
    }) || new THREE.Group();

  const roofGroup = g.getObjectByName('House_Roof') || new THREE.Group();

  // Warm window & porch glow halos (no per-house PointLight — saves fragment light loops across the entire planet!)
  for (const sx of [-1, 1]) {
    glowMgr.addHalo(g, new THREE.Vector3(sx * (W * 0.5 + 0.25), 1.78, 0.15), 2.8, { maxOpacity: 0.65 });
    const fWinX = sx * (doorW * 0.5 + (W - doorW) * 0.25);
    glowMgr.addHalo(g, new THREE.Vector3(fWinX, 1.78, D * 0.5 + 0.22), 2.6, { maxOpacity: 0.68 });
  }

  glowMgr.addHalo(g, new THREE.Vector3(0, 2.65, D * 0.5 + 0.28), 2.4, { maxOpacity: 0.72 });
  if (withNightLight) {
    glowMgr.addNightLight(g, new THREE.Vector3(0, 2.5, D * 0.5 + 0.8), 0xffbe66, 2.4, 14);
  }

  if (animatedList) {
    const puffs = [];
    for (let i = 0; i < 3; i++) {
      const puff = new THREE.Mesh(
        new THREE.SphereGeometry(0.26, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xfffaf2, transparent: true, opacity: 0.5 })
      );
      roofGroup.add(puff);
      puffs.push({ mesh: puff, phase: i / 3 });
    }
    animatedList.push((_dt, t) => {
      for (const p of puffs) {
        const cyc = (t * 0.26 + p.phase) % 1;
        p.mesh.position.set(
          1.25 + Math.sin(t * 1.4 + p.phase * 6) * 0.22,
          0.26 + H + 2.6 + cyc * 2.1,
          -0.55 + cyc * 0.35
        );
        p.mesh.scale.setScalar(0.6 + cyc * 1.3);
        p.mesh.material.opacity = (1 - cyc) * 0.5;
      }
    });
  }

  return { group: g, roofGroup, halfW: W * 0.5, halfD: D * 0.5, doorHalfW: doorW * 0.5 };
}

/**
 * Terrain-adaptive stone-and-timber arched bridge!
 * Samples exact west/east bank heights (leftH, rightH above WATER_R) so BOTH bridge landings
 * rest cleanly ON TOP of the grassy banks with ZERO terrain clipping, arching gracefully over the creek!
 */
function makeAdaptiveArchedBridge(styleManager, glowMgr, length, width, leftH, rightH, archRise = 0.95, withPointLight = false) {
  const g = new THREE.Group();

  // Exact bridge deck profile above WATER_R for u in [0, 1] (x from -length/2 to +length/2)
  const evalY = (u) => THREE.MathUtils.lerp(leftH, rightH, u) + Math.sin(u * Math.PI) * archRise + 0.12;
  const evalSlope = (u) => {
    const dyDu = (rightH - leftH) + Math.cos(u * Math.PI) * Math.PI * archRise;
    return Math.atan2(dyDu, length);
  };

  // Tall cobblestone bank abutments with stepped coping caps reaching cleanly from below water up to each bank landing
  for (const [side, bankH] of [[-1, leftH], [1, rightH]]) {
    const abutH = Math.max(1.2, bankH + 1.1);
    const abutment = styleManager.makeMesh(
      new THREE.BoxGeometry(1.20, abutH, width + 0.42),
      { color: 0xb5b0a6, customMap: styleManager.stoneMasonryMap },
      { thickness: 0.03 }
    );
    abutment.position.set(side * (length * 0.48), bankH + 0.06 - abutH * 0.5, 0);
    g.add(abutment);

    const coping = styleManager.makeMesh(
      new THREE.BoxGeometry(1.32, 0.16, width + 0.56),
      { color: 0xc9c3b8, customMap: styleManager.stoneMasonryMap }
    );
    coping.position.set(side * (length * 0.48), bankH + 0.09, 0);
    g.add(coping);
  }

  // Timber support pilings reaching down from the bridge underside into the creek banks
  for (const uP of [0.22, 0.78]) {
    const px = (uP - 0.5) * length;
    const py = evalY(uP);
    const pileH = Math.max(1.4, py + 1.0);
    for (const sz of [-width * 0.38, width * 0.38]) {
      const pile = styleManager.makeMesh(
        new THREE.CylinderGeometry(0.11, 0.135, pileH, 10),
        { color: 0x6b4530, customMap: styleManager.treeBarkMap }
      );
      pile.position.set(px, py - pileH * 0.5 - 0.12, sz);
      g.add(pile);
    }
  }

  const segments = 17;
  for (let i = 0; i < segments; i++) {
    const u = i / (segments - 1);
    const x = (u - 0.5) * length;
    const archY = evalY(u);
    const slope = evalSlope(u);

    const plank = styleManager.makeMesh(
      new THREE.BoxGeometry((length / segments) * 0.94, 0.17, width),
      { color: i % 2 === 0 ? 0xc68e62 : 0xb57f54, customMap: styleManager.woodPlankMap },
      { thickness: 0.035 }
    );
    plank.position.set(x, archY, 0);
    plank.rotation.z = slope;
    g.add(plank);

    if (i % 2 === 0) {
      for (const sz of [-width * 0.46, width * 0.46]) {
        const isEnd = i === 0 || i === segments - 1;
        const postH = isEnd ? 1.28 : 0.84;
        const post = styleManager.makeMesh(
          new THREE.CylinderGeometry(isEnd ? 0.092 : 0.06, isEnd ? 0.108 : 0.072, postH, 9),
          { color: 0x7a4f36, customMap: styleManager.woodPlankMap }
        );
        post.position.set(x, archY + postH * 0.5, sz);
        g.add(post);

        if (!isEnd) {
          const knob = styleManager.makeMesh(
            new THREE.SphereGeometry(0.078, 8, 6),
            { color: 0xd9a756, customMap: styleManager.brushedMetalMap, specStrength: 0.28 }
          );
          knob.position.set(x, archY + postH + 0.05, sz);
          g.add(knob);
        } else {
          const collar = styleManager.makeMesh(
            new THREE.CylinderGeometry(0.115, 0.115, 0.08, 10),
            { color: 0xd9a756, customMap: styleManager.brushedMetalMap, specStrength: 0.30 }
          );
          collar.position.set(x, archY + postH, sz);
          g.add(collar);

          const cap = styleManager.makeMesh(
            new THREE.ConeGeometry(0.20, 0.16, 6),
            { color: 0x4f3e38, customMap: styleManager.brushedMetalMap, specStrength: 0.25 }
          );
          cap.position.set(x, archY + postH + 0.27, sz);
          g.add(cap);

          const finial = styleManager.makeMesh(
            new THREE.SphereGeometry(0.048, 8, 6),
            { color: 0xf0c254, customMap: styleManager.brushedMetalMap, specStrength: 0.34 }
          );
          finial.position.set(x, archY + postH + 0.37, sz);
          g.add(finial);

          const lamp = styleManager.makeMesh(
            new THREE.CylinderGeometry(0.11, 0.09, 0.22, 6),
            { color: 0xfff0be, emissive: 0xffb347, emissiveIntensity: 0.35, useGrain: false }
          );
          lamp.position.set(x, archY + postH + 0.12, sz);
          g.add(lamp);

          glowMgr.addEmissive(lamp, 0.16, 0.82);
          glowMgr.addHalo(g, new THREE.Vector3(x, archY + postH + 0.13, sz), 2.1, { maxOpacity: 0.65 });
        }
      }
    }
  }

  for (const sz of [-width * 0.46, width * 0.46]) {
    const railPts = [];
    const midRailPts = [];
    const ribPts = [];
    for (let i = 0; i <= 16; i++) {
      const u = i / 16;
      const x = (u - 0.5) * length;
      const archY = evalY(u);
      railPts.push(new THREE.Vector3(x, archY + 0.82, sz));
      midRailPts.push(new THREE.Vector3(x, archY + 0.44, sz));
      ribPts.push(new THREE.Vector3(x, archY - 0.16, sz * 0.92));
    }
    const rail = styleManager.makeMesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railPts), 22, 0.058, 7, false),
      { color: 0x8f5d3f, customMap: styleManager.woodPlankMap }
    );
    const midRail = styleManager.makeMesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(midRailPts), 20, 0.032, 6, false),
      { color: 0x7d5036, customMap: styleManager.woodPlankMap }
    );
    const rib = styleManager.makeMesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ribPts), 22, 0.105, 7, false),
      { color: 0x6e4730, customMap: styleManager.woodPlankMap }
    );
    g.add(rail, midRail, rib);
  }

  if (withPointLight) {
    glowMgr.addNightLight(g, new THREE.Vector3(0, evalY(0.5) + 1.4, 0), 0xffbd66, 2.8, 16);
  }
  batchStaticGroup(g, g, styleManager, false);
  return g;
}

/**
 * Helper: measures exact west & east bank heights above WATER_R at a bridge crossing
 * (accounting for spherical drop-off so bridge ends ALWAYS sit cleanly on top of the turf!).
 */
function measureBridgeBanks(centerDir, acrossDir, length) {
  const halfAng = (length * 0.5) / WATER_R;
  const n = centerDir.clone().normalize();
  const xAxis = acrossDir.clone().sub(n.clone().multiplyScalar(acrossDir.dot(n))).normalize();

  // Sample both ends + slight inward edge so we never clip a steep inner bank lip!
  const sampleBankH = (sign) => {
    let maxH = 0.25;
    for (const frac of [0.72, 0.88, 1.0, 1.08]) {
      const d = n.clone().addScaledVector(xAxis, sign * halfAng * frac).normalize();
      const r = getTerrainRadius(d);
      // Account for spherical chord drop (r * cos(ang) - WATER_R)
      const chordLift = r / Math.cos(halfAng * frac) - WATER_R;
      if (chordLift > maxH) maxH = chordLift;
    }
    return maxH;
  };

  return { leftH: sampleBankH(-1), rightH: sampleBankH(1) };
}


/**
 * Exact signed-contour river crossing finder.
 */
export function findExactRiverCrossing(approxDir) {
  let cur = approxDir.clone().normalize();
  for (let iter = 0; iter < 16; iter++) {
    const val = getSignedRiverMetric(cur);
    const ref = Math.abs(cur.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
    const t1 = new THREE.Vector3().crossVectors(cur, ref).normalize();
    const t2 = new THREE.Vector3().crossVectors(cur, t1).normalize();
    const eps = 0.008;
    const g1 =
      (getSignedRiverMetric(cur.clone().addScaledVector(t1, eps).normalize()) -
        getSignedRiverMetric(cur.clone().addScaledVector(t1, -eps).normalize())) /
      (2 * eps);
    const g2 =
      (getSignedRiverMetric(cur.clone().addScaledVector(t2, eps).normalize()) -
        getSignedRiverMetric(cur.clone().addScaledVector(t2, -eps).normalize())) /
      (2 * eps);
    const grad = t1.clone().multiplyScalar(g1).addScaledVector(t2, g2);
    const gLenSq = grad.lengthSq();
    if (gLenSq < 1e-8) break;
    cur.addScaledVector(grad, -val / gLenSq).normalize();
  }

  const ref = Math.abs(cur.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  const t1 = new THREE.Vector3().crossVectors(cur, ref).normalize();
  const t2 = new THREE.Vector3().crossVectors(cur, t1).normalize();
  const eps = 0.01;
  const g1 =
    getSignedRiverMetric(cur.clone().addScaledVector(t1, eps).normalize()) -
    getSignedRiverMetric(cur.clone().addScaledVector(t1, -eps).normalize());
  const g2 =
    getSignedRiverMetric(cur.clone().addScaledVector(t2, eps).normalize()) -
    getSignedRiverMetric(cur.clone().addScaledVector(t2, -eps).normalize());

  const acrossDir = t1.clone().multiplyScalar(g1).addScaledVector(t2, g2).normalize();
  const alongDir = new THREE.Vector3().crossVectors(cur, acrossDir).normalize();
  return { dir: cur, acrossDir, alongDir };
}

/**
 * Heartfelt Landmark: 「猪猪石」(Piggy Reunion Stone)
 * A touching mossy limestone sculpture of a plump little piggy gazing tenderly up at the sky,
 * forever wishing for reunion with the other piggy!
 */
function makePiggyReunionStone(styleManager, glowMgr, animatedList) {
  const g = instantiateBlenderAsset('architecture', 'Landmark_PiggyStone', styleManager, { glowMgr }) || new THREE.Group();
  batchStaticGroup(g, g, styleManager, false);
  glowMgr.addHalo(g, new THREE.Vector3(1.55, 1.28, 0.95), 3.4, { maxOpacity: 0.86 });

  const wishGroup = new THREE.Group();
  wishGroup.visible = false;
  const wisps = [];
  for (let i = 0; i < 10; i++) {
    const w = styleManager.makeMesh(
      new THREE.OctahedronGeometry(0.13, 0),
      { color: i % 2 === 0 ? 0xffe48c : 0xffb3c8, emissive: i % 2 === 0 ? 0xffb84d : 0xff7597, emissiveIntensity: 1.2, useGrain: false }
    );
    wishGroup.add(w);
    wisps.push({ mesh: w, phase: i / 10 });
  }
  g.add(wishGroup);

  let wished = false;
  animatedList.push((_dt, t) => {
    if (!wished) return;
    for (const wp of wisps) {
      const cyc = (t * 0.28 + wp.phase) % 1;
      const a = t * 1.4 + wp.phase * Math.PI * 2;
      const rad = 0.65 + Math.sin(cyc * Math.PI) * 0.75;
      wp.mesh.position.set(Math.cos(a) * rad, 1.8 + cyc * 4.4, Math.sin(a) * rad);
      wp.mesh.rotation.y = t * 2.2;
      wp.mesh.scale.setScalar(Math.sin(cyc * Math.PI) * 1.15);
    }
  });

  return {
    group: g,
    activate() {
      wished = true;
      wishGroup.visible = true;
    },
  };
}

export function buildWorldObjects(scene, styleManager, skyTrain = null) {
  const rng = seededRandom(20261222);
  const animated = [];
  const wonders = [];
  const riverBridges = [];
  const walkableHouses = [];
  const colliders = []; // { dir, radius } solid obstacle cylinders in world units!
  const bridgeExclusionDirs = [];
  const glowMgr = makeGlowManager();
  let mouseChefInfo = null;
  let steamingEvent = null;

  function addCollider(dir, radiusWorld, label = 'prop') {
    colliders.push({ dir: dir.clone().normalize(), radius: radiusWorld, label });
  }

  function placeBridgeOriented(obj, dir, acrossDir, radiusOffset = 0) {
    const n = dir.clone().normalize();
    const xAxis = acrossDir.clone().sub(n.clone().multiplyScalar(acrossDir.dot(n))).normalize();
    const zAxis = new THREE.Vector3().crossVectors(xAxis, n).normalize();
    const m = new THREE.Matrix4().makeBasis(xAxis, n, zAxis);
    obj.position.copy(n).multiplyScalar(WATER_R + radiusOffset);
    obj.quaternion.setFromRotationMatrix(m);
  }

  // Single shared PointLight reused across all 5 wonder activations (cuts 4 dormant PointLight loops per pixel!)
  const sharedWonderLight = new THREE.PointLight(0xffd278, 0, 18);
  scene.add(sharedWonderLight);
  function activateSharedWonderLight(worldPos, colorHex, intensity = 2.6, distance = 16) {
    sharedWonderLight.position.copy(worldPos);
    sharedWonderLight.color.setHex(colorHex);
    sharedWonderLight.intensity = intensity;
    sharedWonderLight.distance = distance;
  }
  const sakuraPetalAnchors = [];

  // =========================================================================
  // WONDER 1: 翡翠王城山丘 — 学者天文书斋 (Blender 5.3.1 Sculpted Observatory!)
  // =========================================================================
  {
    const dir = new THREE.Vector3(-0.10, 0.990, -0.09).normalize();
    const group =
      instantiateBlenderAsset('architecture', 'Landmark_Observatory', styleManager, { glowMgr }) ||
      new THREE.Group();

    const ring1 = group.getObjectByName('Astrolabe_Ring1') || new THREE.Group();
    const ring2 = group.getObjectByName('Astrolabe_Ring2') || new THREE.Group();
    const coreStar = group.getObjectByName('Astrolabe_Core') || { scale: new THREE.Vector3(1, 1, 1), material: {} };
    ring1.userData.__noBatch = true;
    ring2.userData.__noBatch = true;
    if (coreStar.userData) coreStar.userData.__noBatch = true;
    batchStaticGroup(group, group, styleManager, false);

    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      glowMgr.addHalo(group, new THREE.Vector3(Math.sin(a) * 1.72, 1.86, Math.cos(a) * 1.72), 2.4, { maxOpacity: 0.72 });
    }
    glowMgr.addHalo(group, new THREE.Vector3(0, 4.84, 0), 3.4, { maxOpacity: 0.85 });
    glowMgr.addNightLight(group, new THREE.Vector3(0, 4.4, 0), 0xffcb70, 3.0, 16);

    const pagesGroup = new THREE.Group();
    pagesGroup.position.y = 3.2;
    pagesGroup.visible = false;
    const pageMeshes = [];
    for (let i = 0; i < 8; i++) {
      const p = styleManager.makeMesh(
        new THREE.BoxGeometry(0.28, 0.02, 0.36),
        { color: 0xfff8e2, emissive: 0xffd27d, emissiveIntensity: 0.65, useGrain: false }
      );
      pagesGroup.add(p);
      pageMeshes.push({ mesh: p, phase: (i / 8) * Math.PI * 2 });
    }
    group.add(pagesGroup);

    placeOnSphere(group, dir, -0.18, 0.25);
    scene.add(group);
    addCollider(dir, 2.05);

    let activated = false;
    animated.push((dt, t) => {
      const sp = activated ? 2.1 : 0.45;
      ring1.rotation.y += dt * sp;
      ring1.rotation.x = Math.sin(t * 0.8) * 0.35;
      ring2.rotation.z += dt * sp * 1.3;
      coreStar.scale.setScalar(activated ? 1.25 + Math.sin(t * 4) * 0.14 : 1.0);
      if (activated) {
        for (const pm of pageMeshes) {
          const a = t * 1.15 + pm.phase;
          pm.mesh.position.set(Math.cos(a) * 2.1, Math.sin(t * 2 + pm.phase) * 0.55 + 0.6, Math.sin(a) * 2.1);
          pm.mesh.rotation.set(Math.sin(a) * 0.4, -a, Math.cos(a) * 0.3);
        }
      }
    });

    wonders.push({
      id: 'observatory',
      dir,
      pos: dir.clone().multiplyScalar(getTerrainRadius(dir) + 0.8),
      promptZh: '点亮学者书斋星仪',
      titleZh: '学者书斋 · 黄金星仪',
      toastZh: '黄金星仪缓缓旋转，泛黄的手稿飞上天空。猪猪国王推了推黑框眼镜，在代表著作《猪猪国早餐选择之我见》的扉页旁记下新的晨光灵感。',
      dialogue: { speaker: '猪猪国王', text: '“记录完成了！今晚的风向与晨露规律，正好印证了拙作《猪猪国早餐选择之我见》第三章的推论！”' },
      activated: false,
      trigger() {
        activated = true;
        this.activated = true;
        pagesGroup.visible = true;
        activateSharedWonderLight(dir.clone().multiplyScalar(getTerrainRadius(dir) + 4.5), 0xffd278, 2.6, 14);
        if (coreStar.material && 'emissiveIntensity' in coreStar.material) {
          coreStar.material.emissiveIntensity = 1.6;
        }
      },
    });
  }

  // =========================================================================
  // WONDER 2: 银带小溪 — 4 座精准跨溪木桥 & 与溪水直接接触的大水车小屋
  // =========================================================================
  {
    const crossing = findExactRiverCrossing(ANCHORS.riverBridgeMain);
    const bridgeLength = 9.6;
    const archRise = 0.92;
    const { leftH, rightH } = measureBridgeBanks(crossing.dir, crossing.acrossDir, bridgeLength);
    const bridge = makeAdaptiveArchedBridge(styleManager, glowMgr, bridgeLength, 2.25, leftH, rightH, archRise, true);
    placeBridgeOriented(bridge, crossing.dir, crossing.acrossDir, 0.0);
    scene.add(bridge);

    const mainAcross = crossing.acrossDir
      .clone()
      .sub(crossing.dir.clone().multiplyScalar(crossing.acrossDir.dot(crossing.dir)))
      .normalize();
    riverBridges.push({
      dir: crossing.dir,
      acrossDir: mainAcross,
      halfLen: bridgeLength * 0.54,
      halfWidth: 1.42,
      leftH,
      rightH,
      archRise,
    });
    bridgeExclusionDirs.push(
      crossing.dir.clone(),
      crossing.dir.clone().addScaledVector(crossing.acrossDir, 0.14).normalize(),
      crossing.dir.clone().addScaledVector(crossing.acrossDir, -0.14).normalize()
    );

    // ENLARGED Rustic River Waterwheel relocated cleanly to South Creek Rapids (near riverBridgeSouth),
    // FAR away from Mouse Chef's「流水蒸肉」drifting stretch while still genuinely powered by flowing river water!
    const southCrossing = findExactRiverCrossing(ANCHORS.riverBridgeSouth);
    const millCenterOnWater = findExactRiverCrossing(
      southCrossing.dir.clone().addScaledVector(southCrossing.alongDir, 0.16).normalize()
    );

    const millGroup =
      instantiateBlenderAsset('architecture', 'Landmark_Waterwheel', styleManager, { glowMgr }) ||
      new THREE.Group();
    const wheelPivot = millGroup.getObjectByName('Waterwheel_Rotor') || new THREE.Group();
    wheelPivot.userData.__noBatch = true;
    batchStaticGroup(millGroup, millGroup, styleManager, false);
    glowMgr.addHalo(millGroup, new THREE.Vector3(1.05, 2.32, 0.92), 2.4, { maxOpacity: 0.78 });

    // Animated white water-splash foam rings right where the giant paddles dip into the river!
    const splashRings = [];
    for (let i = 0; i < 3; i++) {
      const sr = new THREE.Mesh(
        new THREE.RingGeometry(0.36, 0.56, 18),
        new THREE.MeshBasicMaterial({
          color: 0xf0fcff,
          transparent: true,
          opacity: 0.65,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      sr.rotation.x = -Math.PI / 2;
      sr.position.set(-0.08, 0.05, 0);
      millGroup.add(sr);
      splashRings.push({ mesh: sr, phase: i / 3 });
    }

    placeBridgeOriented(millGroup, millCenterOnWater.dir, millCenterOnWater.acrossDir, 0.0);
    scene.add(millGroup);
    addCollider(millCenterOnWater.dir, 1.85);
    bridgeExclusionDirs.push(millCenterOnWater.dir);

    // Floating glowing river lanterns
    const lanternsGroup = new THREE.Group();
    lanternsGroup.visible = false;
    const lanterns = [];
    for (let i = 0; i < 12; i++) {
      const lg = new THREE.Group();
      const lBase = styleManager.makeMesh(
        new THREE.CylinderGeometry(0.22, 0.18, 0.06, 8),
        { color: 0x7c553b, useGrain: false }
      );
      const lBody = styleManager.makeMesh(
        new THREE.CylinderGeometry(0.16, 0.14, 0.30, 8),
        { color: 0xfff0be, emissive: 0xffa63d, emissiveIntensity: 1.5, useGrain: false }
      );
      lBody.position.y = 0.18;
      lg.add(lBase, lBody);
      glowMgr.addHalo(lg, new THREE.Vector3(0, 0.22, 0), 2.2, { maxOpacity: 0.85, alwaysOn: true });
      lanternsGroup.add(lg);
      lanterns.push({ group: lg, offset: (i - 5.5) * 0.048, wobble: i * 1.1 });
    }
    scene.add(lanternsGroup);

    let activated = false;
    animated.push((dt, t) => {
      wheelPivot.rotation.x += dt * (activated ? 1.55 : 0.78);
      for (const sr of splashRings) {
        const cyc = (t * 0.9 + sr.phase) % 1;
        sr.mesh.scale.setScalar(0.8 + cyc * 2.4);
        sr.mesh.material.opacity = (1 - cyc) * 0.65;
      }
      if (activated) {
        for (const l of lanterns) {
          const drift = ((t * 0.022 + l.offset + 0.4) % 0.56) - 0.28;
          const ld = crossing.dir
            .clone()
            .addScaledVector(crossing.alongDir, drift)
            .addScaledVector(crossing.acrossDir, Math.sin(t * 1.2 + l.wobble) * 0.02)
            .normalize();
          placeOnSphere(l.group, ld, 0.04 + Math.sin(t * 2.5 + l.wobble) * 0.03, t * 0.4, true);
        }
      }
    });

    wonders.push({
      id: 'riverLanterns',
      dir: crossing.dir,
      pos: crossing.dir.clone().multiplyScalar(WATER_R + 1.0),
      promptZh: '在银带木桥放飞河灯',
      titleZh: '银带小溪 · 水车与河灯',
      toastZh: '暖黄的河灯顺着贯穿星球的银带小溪漂远，岸边浸在溪水里的大水车激起晶莹的白色水花。',
      dialogue: { speaker: '猪猪将军', text: '“水车叶片正贴着溪水缓缓转动呢！陛下，我们站在桥上看河灯最安全也最清楚。”' },
      activated: false,
      trigger() {
        activated = true;
        this.activated = true;
        lanternsGroup.visible = true;
        activateSharedWonderLight(crossing.dir.clone().multiplyScalar(WATER_R + 2.2), 0xffb85c, 2.6, 16);
      },
    });

    // =========================================================================
    // MOUSE CHEF UPSTREAM BAMBOO KITCHEN +「流水蒸肉」GEOTHERMAL RANDOM EVENT!
    // =========================================================================
    {
      // Sample exact meandering creek centerline from Upstream Kitchen (-0.21) -> Main Bridge (0) -> Downstream Dock (+0.17)
      const streamSamples = [];
      const sampleCount = 19;
      for (let i = 0; i < sampleCount; i++) {
        const s = THREE.MathUtils.lerp(-0.21, 0.17, i / (sampleCount - 1));
        const approx = crossing.dir.clone().addScaledVector(crossing.alongDir, s).normalize();
        streamSamples.push(findExactRiverCrossing(approx));
      }

      const upstreamCross = streamSamples[0];
      const downstreamCross = streamSamples[sampleCount - 1];

      // 1. Upstream Mouse Chef Bamboo Kitchen Stall on the dry west bank with WIDE OPEN SIDE AISLE!
      const kitchenDir = upstreamCross.dir
        .clone()
        .addScaledVector(upstreamCross.acrossDir, -0.155)
        .normalize();
      registerClearing(kitchenDir, 0.095);
      bridgeExclusionDirs.push(kitchenDir);

      const stall =
        instantiateBlenderAsset('architecture', 'Landmark_MouseStall', styleManager, { glowMgr }) ||
        new THREE.Group();
      glowMgr.addHalo(stall, new THREE.Vector3(1.48, 2.20, -1.12), 3.0, { tone: 'beacon', maxOpacity: 0.85 });
      glowMgr.addNightLight(stall, new THREE.Vector3(0.9, 2.1, 0.2), 0xffad66, 2.4, 12);

      // Multi-waypoint NON-CLIPPING path: Mouse Chef walks AROUND the counter via the open aisle (z = +0.78)!
      const mouseHomePos = new THREE.Vector3(-0.38, 0.24, -0.42);
      const mouseAisleBack = new THREE.Vector3(-0.38, 0.24, 0.78);
      const mouseAisleFront = new THREE.Vector3(1.72, 0.20, 0.78);
      const mousePierPos = new THREE.Vector3(2.82, 0.16, 0.28);
      const walkOutPts = [mouseHomePos, mouseAisleBack, mouseAisleFront, mousePierPos];
      const walkBackPts = [mousePierPos, mouseAisleFront, mouseAisleBack, mouseHomePos];

      const evalPolyline = (pts, u) => {
        const segLens = [];
        let totalLen = 0;
        for (let i = 0; i < pts.length - 1; i++) {
          const d = pts[i].distanceTo(pts[i + 1]);
          segLens.push(d);
          totalLen += d;
        }
        const targetDist = Math.max(0, Math.min(1, u)) * totalLen;
        let acc = 0;
        for (let i = 0; i < segLens.length; i++) {
          const len = segLens[i];
          if (acc + len >= targetDist || i === segLens.length - 1) {
            const localT = len > 1e-5 ? (targetDist - acc) / len : 1;
            const pos = pts[i].clone().lerp(pts[i + 1], Math.max(0, Math.min(1, localT)));
            const dx = pts[i + 1].x - pts[i].x;
            const dz = pts[i + 1].z - pts[i].z;
            const yaw = Math.atan2(dx, dz);
            return { pos, yaw };
          }
          acc += len;
        }
        return { pos: pts[pts.length - 1].clone(), yaw: Math.PI * 0.5 };
      };

      const mouseModel = createMouseChef(styleManager);
      mouseModel.root.position.copy(mouseHomePos);
      mouseModel.root.rotation.y = Math.PI * 0.5;
      stall.add(mouseModel.root);
      const mouseGaze = createNpcGazeController({
        baseYaw: Math.PI * 0.5,
        engageDist: 6.4,
        disengageDist: 8.0,
        maxHeadYaw: 0.64,
        bodyStartYaw: 0.40,
        bodyStopYaw: 0.10,
        maxBodyOffset: 1.38,
        eyeHeight: 0.92,
      });

      // Sculpted Blender bamboo platter held in Mouse Chef's paws while walking around the counter to the creek!
      const heldPlatter =
        instantiateBlenderAsset('architecture', 'Prop_MeatPlatter', styleManager, { scale: 0.84 }) ||
        new THREE.Group();
      heldPlatter.visible = false;
      mouseModel.carryPivot.add(heldPlatter);

      // Water ripple ring triggered the instant Mouse Chef sets the bamboo platter onto the creek!
      const launchRipple = new THREE.Mesh(
        new THREE.RingGeometry(0.35, 0.52, 24),
        new THREE.MeshBasicMaterial({
          color: 0xf4fdff,
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      launchRipple.rotation.x = -Math.PI / 2;
      scene.add(launchRipple);
      let launchRippleAge = 99;

      placeBridgeOriented(stall, kitchenDir, upstreamCross.acrossDir, getTerrainRadius(kitchenDir) - WATER_R - 0.08);
      mouseModel.root.userData.__noBatch = true;
      batchStaticGroup(stall, stall, styleManager, false);
      scene.add(stall);
      addCollider(kitchenDir, 1.55);

      // 2. Downstream Blender Bamboo Pickup Dock on the dry west bank (right after the Main Bridge!)
      const pickupDir = downstreamCross.dir
        .clone()
        .addScaledVector(downstreamCross.acrossDir, -0.135)
        .normalize();
      registerClearing(pickupDir, 0.072);
      bridgeExclusionDirs.push(pickupDir);

      const dock =
        instantiateBlenderAsset('architecture', 'Prop_PickupDock', styleManager, { glowMgr }) ||
        new THREE.Group();
      batchStaticGroup(dock, dock, styleManager, false);
      glowMgr.addHalo(dock, new THREE.Vector3(-0.75, 2.02, 0.65), 2.8, { maxOpacity: 0.82 });

      placeBridgeOriented(dock, pickupDir, downstreamCross.acrossDir, getTerrainRadius(pickupDir) - WATER_R - 0.08);
      scene.add(dock);

      // 3. Sculpted Blender Woven Bamboo Platter + Meat Cut (cooks in real time from rosy-raw -> golden braised!)
      const platterGroup =
        instantiateBlenderAsset('architecture', 'Prop_MeatPlatter', styleManager) ||
        new THREE.Group();
      platterGroup.visible = false;

      const meatMesh = platterGroup.getObjectByName('Meat_Roast');
      const fatLayer = platterGroup.getObjectByName('Meat_Fat') || { material: { color: new THREE.Color() } };
      const meatMat = (meatMesh && meatMesh.material) || { color: new THREE.Color(), roughness: 0.55, emissiveIntensity: 0.05 };

      // Rising white steam puffs directly above the drifting bamboo platter!
      const platterSteams = [];
      for (let i = 0; i < 4; i++) {
        const sp = new THREE.Mesh(
          new THREE.SphereGeometry(0.16, 8, 8),
          new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false })
        );
        platterGroup.add(sp);
        platterSteams.push({ mesh: sp, phase: i / 4 });
      }
      scene.add(platterGroup);

      // 4. River-wide Soft Geothermal Steam Clouds rising along the warmed creek during the event!
      const creekSteams = [];
      for (let i = 0; i < 14; i++) {
        const sample = streamSamples[Math.min(sampleCount - 1, Math.floor((i / 14) * sampleCount))];
        const sp = new THREE.Mesh(
          new THREE.SphereGeometry(0.42 + (i % 3) * 0.14, 8, 8),
          new THREE.MeshBasicMaterial({ color: 0xfff8f2, transparent: true, opacity: 0, depthWrite: false })
        );
        scene.add(sp);
        creekSteams.push({ mesh: sp, dir: sample.dir.clone(), phase: i / 14 });
      }

      const rawMeatCol = new THREE.Color('#eb9494');
      const cookedMeatCol = new THREE.Color('#a64920');
      const rawFatCol = new THREE.Color('#fff2e6');
      const cookedFatCol = new THREE.Color('#e8a458');

      // Full 6-stage physical animation state machine:
      // 'idle' -> 'prep' (picks up platter) -> 'carry_to_water' (walks down pier) ->
      // 'place_on_water' (bends & sets platter on creek with ripple!) ->
      // 'drifting' (Mouse Chef trots back while platter drifts & cooks!) -> 'ready'
      const evState = {
        phase: 'idle',
        timer: 10.0,
        stageT: 0,
        progress: 0,
        magmaGlow: 0,
        returnT: 1,
        onEventMessage: null,     // Mouse Chef overhead bubble
        onCompanionRemind: null,  // Non-active companion reminds the active piggy!
        kitchenDir: kitchenDir.clone(),
        pickupDir: pickupDir.clone(),
        midCreekDir: crossing.dir.clone(),
        startEvent(manualTrigger = false) {
          if (this.phase !== 'idle') {
            if (manualTrigger && this.onEventMessage) {
              this.onEventMessage(
                'mouse',
                this.phase === 'ready'
                  ? '“香喷喷的「流水蒸肉」已经在下游竹栈道蒸好等着啦，快去尝鲜吧～”'
                  : '“别急呀！上一盘「流水蒸肉」正在河里慢慢蒸着呢，快去下游竹栈道等着尝鲜吧～”'
              );
            }
            return;
          }
          this.phase = 'prep';
          this.timer = 2.0;
          this.stageT = 0;
          this.progress = 0;
          this.returnT = 1;
          platterGroup.visible = false;
          heldPlatter.visible = true;
          mouseModel.root.position.copy(mouseHomePos);
          mouseModel.root.rotation.y = Math.PI * 0.5;
          if (this.onEventMessage) {
            this.onEventMessage(
              'mouse',
              '“河底地热微微发红啦！我把鲜肉装上竹盘，亲自端到河边放下去～”'
            );
          }
          if (this.onCompanionRemind) {
            this.onCompanionRemind();
          }
        },
        tasteCookedMeat() {
          if (this.phase !== 'ready') return false;
          this.phase = 'idle';
          this.timer = 32 + Math.random() * 14;
          platterGroup.visible = false;
          return true;
        },
      };

      steamingEvent = evState;
      mouseChefInfo = {
        model: mouseModel,
        dir: kitchenDir.clone(),
        getHeadWorldPos(target = new THREE.Vector3()) {
          mouseModel.root.getWorldPosition(target);
          return target.addScaledVector(kitchenDir, 1.55);
        },
      };

      wonders.push({
        id: 'mouseKitchen',
        dir: kitchenDir,
        pos: kitchenDir.clone().multiplyScalar(getTerrainRadius(kitchenDir) + 1.0),
        promptZh: '请鼠鼠大厨做一份「流水蒸肉」',
        titleZh: '鼠鼠大厨 · 流水蒸肉',
        toastZh: '河底隐隐泛起岩浆红光，鼠鼠大厨端着鲜肉竹盘走到河边轻轻放入水中，顺流蒸熟！',
        dialogue: { speaker: '鼠鼠大厨', text: '“看好啦！我这就把竹盘端到河边轻轻放进温热的溪水里～”' },
        activated: false,
        trigger() {
          this.activated = true;
          evState.startEvent(true);
        },
      });

      // Animate Mouse Chef walking to pier, bending to place platter on water, ripple, trot back & real-time cooking!
      animated.push((dt, t, playerWorldPos) => {
        if (launchRippleAge < 1.6) {
          launchRippleAge += dt;
          const rt = launchRippleAge / 1.6;
          launchRipple.visible = rt < 1;
          launchRipple.scale.setScalar(1 + rt * 4.5);
          launchRipple.material.opacity = (1 - rt) * 0.78;
        } else {
          launchRipple.visible = false;
        }

        if (evState.phase === 'idle') {
          evState.magmaGlow = THREE.MathUtils.lerp(evState.magmaGlow, 0, Math.min(1, dt * 1.4));
          platterGroup.visible = false;
          heldPlatter.visible = false;
          mouseModel.root.position.lerp(mouseHomePos, Math.min(1, dt * 4));
          const g = mouseGaze.update(dt, mouseModel.root, playerWorldPos, { enabled: true, baseYaw: Math.PI * 0.5 });
          mouseModel.root.rotation.y = g.bodyYaw;
          mouseModel.animate(t, 'idle', 0, g);
          evState.timer -= dt;
          if (evState.timer <= 0) {
            evState.startEvent(false);
          }
        } else if (evState.phase === 'prep') {
          evState.magmaGlow = THREE.MathUtils.lerp(evState.magmaGlow, 0.7, Math.min(1, dt * 1.5));
          heldPlatter.visible = true;
          mouseModel.root.position.copy(mouseHomePos);
          const g = mouseGaze.update(dt, mouseModel.root, playerWorldPos, { enabled: true, baseYaw: Math.PI * 0.5 });
          mouseModel.root.rotation.y = g.bodyYaw;
          mouseModel.animate(t, 'placing', 0.15, g);
          evState.timer -= dt;
          if (evState.timer <= 0) {
            evState.phase = 'carry_to_water';
            evState.stageT = 0;
          }
        } else if (evState.phase === 'carry_to_water') {
          evState.magmaGlow = THREE.MathUtils.lerp(evState.magmaGlow, 1.0, Math.min(1, dt * 1.8));
          evState.stageT += dt / 3.2;
          const u = Math.min(1, evState.stageT);
          const ease = u * u * (3 - 2 * u);
          const step = evalPolyline(walkOutPts, ease);
          mouseModel.root.position.copy(step.pos);
          // Smoothly rotate Mouse Chef to face its actual walking direction around the counter!
          let dy = step.yaw - mouseModel.root.rotation.y;
          while (dy > Math.PI) dy -= Math.PI * 2;
          while (dy < -Math.PI) dy += Math.PI * 2;
          mouseModel.root.rotation.y += dy * Math.min(1, dt * 10);
          mouseGaze.syncBodyYaw(mouseModel.root.rotation.y);
          heldPlatter.visible = true;
          mouseModel.animate(t, 'walking_carry', 0.1);
          if (u >= 1) {
            evState.phase = 'place_on_water';
            evState.stageT = 0;
          }
        } else if (evState.phase === 'place_on_water') {
          evState.magmaGlow = THREE.MathUtils.lerp(evState.magmaGlow, 1.0, Math.min(1, dt * 2.0));
          evState.stageT += dt / 1.5;
          const u = Math.min(1, evState.stageT);
          mouseModel.root.position.copy(mousePierPos);
          let dy = Math.PI * 0.5 - mouseModel.root.rotation.y;
          while (dy > Math.PI) dy -= Math.PI * 2;
          while (dy < -Math.PI) dy += Math.PI * 2;
          mouseModel.root.rotation.y += dy * Math.min(1, dt * 10);
          mouseGaze.syncBodyYaw(mouseModel.root.rotation.y);
          // Bend smoothly forward and lower bamboo platter down to the water surface!
          const lean = Math.sin(u * Math.PI * 0.5);
          heldPlatter.visible = u < 0.85;
          heldPlatter.position.y = -lean * 0.34;
          mouseModel.animate(t, 'placing', lean);

          if (u >= 0.85 && !platterGroup.visible) {
            // Handoff to the creek water with a visible splash ripple!
            platterGroup.visible = true;
            evState.progress = 0;
            placeOnSphere(launchRipple, streamSamples[0].dir, 0.06, 0, true);
            launchRippleAge = 0;
          }
          if (u >= 1) {
            heldPlatter.visible = false;
            heldPlatter.position.y = 0;
            evState.phase = 'drifting';
            evState.returnT = 0;
            if (evState.onEventMessage) {
              evState.onEventMessage('mouse', '“竹盘稳稳放进温热河水里啦！顺着溪水漂到下游就会慢慢蒸熟哦～”');
            }
          }
        } else if (evState.phase === 'drifting') {
          evState.magmaGlow = THREE.MathUtils.lerp(evState.magmaGlow, 1.0, Math.min(1, dt * 2.0));
          // Mouse Chef trots happily back AROUND the counter via the open aisle to its prep spot!
          if (evState.returnT < 1) {
            evState.returnT = Math.min(1, evState.returnT + dt / 3.0);
            const ease = evState.returnT * evState.returnT * (3 - 2 * evState.returnT);
            const step = evalPolyline(walkBackPts, ease);
            mouseModel.root.position.copy(step.pos);
            let dy = step.yaw - mouseModel.root.rotation.y;
            while (dy > Math.PI) dy -= Math.PI * 2;
            while (dy < -Math.PI) dy += Math.PI * 2;
            mouseModel.root.rotation.y += dy * Math.min(1, dt * 10);
            mouseGaze.syncBodyYaw(mouseModel.root.rotation.y);
            mouseModel.animate(t, 'walking_back', 0);
          } else {
            mouseModel.root.position.copy(mouseHomePos);
            const g = mouseGaze.update(dt, mouseModel.root, playerWorldPos, { enabled: true, baseYaw: Math.PI * 0.5 });
            mouseModel.root.rotation.y = g.bodyYaw;
            mouseModel.animate(t, 'cooking', 0, g);
          }

          evState.progress += dt / 14.0;
          if (evState.progress >= 1.0) {
            evState.progress = 1.0;
            evState.phase = 'ready';
            evState.timer = 13.0;
            if (evState.onEventMessage) {
              evState.onEventMessage('mouse', '“叮咚！下游的「流水蒸肉」已经完全蒸熟、香喷喷啦！”');
            }
          }
        } else if (evState.phase === 'ready') {
          evState.magmaGlow = THREE.MathUtils.lerp(evState.magmaGlow, 0.72, Math.min(1, dt * 1.2));
          mouseModel.root.position.copy(mouseHomePos);
          const g = mouseGaze.update(dt, mouseModel.root, playerWorldPos, { enabled: true, baseYaw: Math.PI * 0.5 });
          mouseModel.root.rotation.y = g.bodyYaw;
          mouseModel.animate(t, 'idle', 0, g);
          evState.timer -= dt;
          if (evState.timer <= 0) {
            evState.phase = 'idle';
            evState.timer = 28 + Math.random() * 14;
            platterGroup.visible = false;
          }
        }

        // Update drifting bamboo platter position, real-time meat color cooking & steam wisps!
        if (platterGroup.visible) {
          const fIdx = evState.progress * (sampleCount - 1);
          const i0 = Math.min(sampleCount - 2, Math.floor(fIdx));
          const frac = fIdx - i0;
          const pDir = streamSamples[i0].dir.clone().lerp(streamSamples[i0 + 1].dir, frac).normalize();
          placeOnSphere(platterGroup, pDir, 0.03 + Math.sin(t * 3.0) * 0.025, t * 0.35, true);

          // Real-time meat cooking color transition (raw pink -> glossy caramelized golden-brown!)
          const cookT = THREE.MathUtils.smoothstep(evState.progress, 0.12, 0.92);
          meatMat.color.copy(rawMeatCol).lerp(cookedMeatCol, cookT);
          meatMat.roughness = THREE.MathUtils.lerp(0.62, 0.28, cookT); // Gets appetizingly glossy!
          meatMat.emissiveIntensity = 0.04 + cookT * 0.22;
          fatLayer.material.color.copy(rawFatCol).lerp(cookedFatCol, cookT);

          for (const ps of platterSteams) {
            const cyc = (t * 0.75 + ps.phase) % 1;
            ps.mesh.position.set(Math.sin(t * 2 + ps.phase * 6) * 0.14, 0.35 + cyc * 1.25, Math.cos(t * 2 + ps.phase * 5) * 0.14);
            ps.mesh.scale.setScalar(0.55 + cyc * 1.4);
            ps.mesh.material.opacity = (1 - cyc) * (0.25 + cookT * 0.45);
          }
        }

        // Update rising geothermal steam along the glowing creek stretch!
        for (const cs of creekSteams) {
          if (evState.magmaGlow < 0.05) {
            cs.mesh.visible = false;
            continue;
          }
          cs.mesh.visible = true;
          const cyc = (t * 0.38 + cs.phase) % 1;
          cs.mesh.position.copy(cs.dir).multiplyScalar(WATER_R + 0.18 + cyc * 2.4);
          cs.mesh.scale.setScalar(0.7 + cyc * 1.6);
          cs.mesh.material.opacity = (1 - cyc) * evState.magmaGlow * 0.42;
        }
      });
    }
  }

  // 3 more exact terrain-adaptive arched bridges evenly around the unbroken 360° creek
  // Generous 9.6m span guarantees BOTH wooden ends plant firmly onto dry bank turf (ZERO water gap!)
  for (const approx of [ANCHORS.riverBridgeNorth, ANCHORS.riverBridgeSouth, ANCHORS.riverBridgeFar]) {
    const crossing = findExactRiverCrossing(approx);
    const len = 9.6;
    const archRise = 0.90;
    const { leftH, rightH } = measureBridgeBanks(crossing.dir, crossing.acrossDir, len);
    const b = makeAdaptiveArchedBridge(styleManager, glowMgr, len, 2.15, leftH, rightH, archRise, false);
    placeBridgeOriented(b, crossing.dir, crossing.acrossDir, 0.0);
    scene.add(b);
    const bAcross = crossing.acrossDir
      .clone()
      .sub(crossing.dir.clone().multiplyScalar(crossing.acrossDir.dot(crossing.dir)))
      .normalize();
    riverBridges.push({
      dir: crossing.dir,
      acrossDir: bAcross,
      halfLen: len * 0.54,
      halfWidth: 1.38,
      leftH,
      rightH,
      archRise,
    });
    bridgeExclusionDirs.push(
      crossing.dir.clone(),
      crossing.dir.clone().addScaledVector(crossing.acrossDir, 0.14).normalize(),
      crossing.dir.clone().addScaledVector(crossing.acrossDir, -0.14).normalize()
    );
  }

  // =========================================================================
  // WONDER 3: 霜冠雪山 — 雪顶星镜与绘本极光 (Blender 5.3.1 Snow Telescope & Crystals!)
  // =========================================================================
  {
    const dir = ANCHORS.snowMountain.clone();
    const summitGroup =
      instantiateBlenderAsset('architecture', 'Landmark_SnowTelescope', styleManager, { glowMgr }) ||
      new THREE.Group();
    const scope = summitGroup.getObjectByName('Snow_ScopePivot') || new THREE.Group();
    scope.userData.__noBatch = true;
    batchStaticGroup(summitGroup, summitGroup, styleManager, false);
    glowMgr.addHalo(summitGroup, new THREE.Vector3(0, 1.7, 0), 3.4, { tone: 'cool', maxOpacity: 0.68 });

    const auroraGroup = new THREE.Group();
    auroraGroup.position.y = 5.2;
    auroraGroup.visible = false;
    const auroraRibbons = [];
    const ribbonCols = [0x6ef5c8, 0x8ce0ff, 0xcba6ff];
    for (let i = 0; i < 3; i++) {
      const rGeo = new THREE.CylinderGeometry(3.8 + i * 0.95, 4.2 + i * 0.95, 2.2, 28, 4, true, i * 1.2, Math.PI * 1.35);
      const rMat = new THREE.MeshBasicMaterial({
        color: ribbonCols[i],
        transparent: true,
        opacity: 0.38,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const rib = new THREE.Mesh(rGeo, rMat);
      rib.position.y = i * 0.48;
      auroraGroup.add(rib);
      auroraRibbons.push(rib);
    }
    summitGroup.add(auroraGroup);

    placeOnSphere(summitGroup, dir, -0.22, 0);
    scene.add(summitGroup);
    addCollider(dir, 1.55);

    for (const peakDir of [ANCHORS.snowWestPeak, ANCHORS.snowEastRidge]) {
      const cragGroup = new THREE.Group();
      for (let k = 0; k < 4; k++) {
        const spire = styleManager.makeMesh(
          new THREE.ConeGeometry(0.75 + k * 0.16, 2.0 + (k % 2) * 0.9, 5),
          { color: k % 2 === 0 ? 0xedf5fc : 0x8b95a8, useGrain: true, flatShading: true },
          { thickness: 0.035 }
        );
        const a = (k / 4) * Math.PI * 2;
        spire.position.set(Math.cos(a) * 0.92, 0.78, Math.sin(a) * 0.92);
        spire.rotation.z = Math.cos(a) * 0.18;
        cragGroup.add(spire);
      }
      placeOnSphere(cragGroup, peakDir, -0.35, 0.4);
      scene.add(cragGroup);
      addCollider(peakDir, 1.45);
    }

    let activated = false;
    animated.push((dt, t) => {
      scope.rotation.y = Math.sin(t * 0.4) * 0.25;
      if (activated) {
        auroraGroup.rotation.y += dt * 0.28;
        auroraRibbons.forEach((rib, idx) => {
          rib.scale.y = 0.85 + Math.sin(t * 1.7 + idx * 1.3) * 0.25;
          rib.material.opacity = 0.30 + Math.sin(t * 2.1 + idx) * 0.12;
        });
      }
    });

    wonders.push({
      id: 'snowAurora',
      dir,
      pos: dir.clone().multiplyScalar(getTerrainRadius(dir) + 0.9),
      promptZh: '擦亮雪顶星镜 · 唤醒极光',
      titleZh: '霜冠雪山 · 绘本极光',
      toastZh: '翡翠与淡紫的极光在霜冠雪山之巅舒展开来，连脚下的白雪都映出了星辰的色彩。',
      dialogue: { speaker: '猪猪国王', text: '“站在雪山最高处看我们的猪猪国，原来山丘、小溪与星空是连在一起的。”' },
      activated: false,
      trigger() {
        activated = true;
        this.activated = true;
        auroraGroup.visible = true;
        activateSharedWonderLight(dir.clone().multiplyScalar(getTerrainRadius(dir) + 4.4), 0x7ef7d4, 2.8, 20);
      },
    });
  }

  // =========================================================================
  // WONDER 4: 将军守望岭 — 守望明灯石塔 (Blender 5.3.1 Watchtower — ZERO FLAGS!)
  // =========================================================================
  {
    const dir = ANCHORS.guardianPass.clone();
    const g =
      instantiateBlenderAsset('architecture', 'Landmark_Watchtower', styleManager, { glowMgr }) ||
      new THREE.Group();
    batchStaticGroup(g, g, styleManager, false);

    glowMgr.addHalo(g, new THREE.Vector3(0, 3.88, 0), 4.6, { maxOpacity: 0.90 });
    glowMgr.addNightLight(g, new THREE.Vector3(0, 3.88, 0), 0xffbd66, 3.4, 18);

    const flame = styleManager.makeMesh(
      new THREE.ConeGeometry(0.30, 0.72, 7),
      { color: 0xffa842, emissive: 0xff6b22, emissiveIntensity: 1.4, useGrain: false }
    );
    flame.position.set(0, 0.72, 1.72);
    flame.visible = false;
    g.add(flame);

    placeOnSphere(g, dir, -0.20, 0.4);
    scene.add(g);
    addCollider(dir, 1.65);

    let activated = false;
    animated.push((dt, t) => {
      if (activated) {
        flame.scale.set(1 + Math.sin(t * 14) * 0.12, 1 + Math.cos(t * 12) * 0.18, 1);
      }
    });

    wonders.push({
      id: 'guardianBeacon',
      dir,
      pos: dir.clone().multiplyScalar(getTerrainRadius(dir) + 0.9),
      promptZh: '点燃守望烽火 · 唤醒塔顶明灯',
      titleZh: '将军守望岭 · 守望明灯塔',
      toastZh: '暖橘色的守望烽火在石塔下燃起，塔顶明灯散发出温柔又醒目的金光，照亮整片山谷。',
      dialogue: { speaker: '猪猪将军', text: '“有我背上的宝剑与这座明灯塔在，夜里回家的路永远亮堂堂的！”' },
      activated: false,
      trigger() {
        activated = true;
        this.activated = true;
        flame.visible = true;
        activateSharedWonderLight(dir.clone().multiplyScalar(getTerrainRadius(dir) + 1.2), 0xff9c45, 2.8, 15);
      },
    });
  }

  // =========================================================================
  // WONDER 5: Kelvin Grove 丘陵 — 巨型风力发电风车群 (Tall Wind Power Turbines!)
  // =========================================================================
  {
    const dir = ANCHORS.kelvinGrove.clone();
    const mainTurbine = makeWindPowerTurbine(styleManager, glowMgr, 1.08);
    placeOnSphere(mainTurbine.group, dir, -0.25, 0.55);
    scene.add(mainTurbine.group);
    registerClearing(dir, 0.052);
    addCollider(dir, 1.65);

    // Companion wind power turbine standing gracefully on the neighboring Kelvin Grove hill crest!
    const dir2 = ANCHORS.kelvinGrove
      .clone()
      .add(new THREE.Vector3(0.08, 0.22, -0.16))
      .normalize();
    const secondTurbine = makeWindPowerTurbine(styleManager, glowMgr, 0.88);
    placeOnSphere(secondTurbine.group, dir2, -0.22, 0.45);
    scene.add(secondTurbine.group);
    registerClearing(dir2, 0.046);
    addCollider(dir2, 1.45);
    bridgeExclusionDirs.push(dir2);

    // Floating golden dandelion breeze seeds around Kelvin Grove
    const seedsGroup = new THREE.Group();
    seedsGroup.visible = false;
    const seeds = [];
    for (let i = 0; i < 24; i++) {
      const seed = styleManager.makeMesh(
        new THREE.SphereGeometry(0.11, 6, 6),
        { color: 0xfff7c7, emissive: 0xffdf75, emissiveIntensity: 0.9, useGrain: false }
      );
      seedsGroup.add(seed);
      seeds.push({
        mesh: seed,
        angle: (i / 24) * Math.PI * 2,
        rad: 2.2 + (i % 4) * 1.0,
        h: 1.8 + (i % 5) * 1.1,
      });
    }
    mainTurbine.group.add(seedsGroup);

    let activated = false;
    animated.push((dt, t) => {
      const speed = activated ? 2.2 : 0.72;
      mainTurbine.rotorPivot.rotation.z -= dt * speed;
      secondTurbine.rotorPivot.rotation.z -= dt * speed * 0.86;
      if (activated) {
        for (const s of seeds) {
          const a = s.angle + t * 0.75;
          s.mesh.position.set(
            Math.cos(a) * s.rad,
            s.h + Math.sin(t * 2.1 + s.angle) * 0.65,
            Math.sin(a) * s.rad
          );
        }
      }
    });

    wonders.push({
      id: 'kelvinWindTurbine',
      dir,
      pos: dir.clone().multiplyScalar(getTerrainRadius(dir) + 0.9),
      promptZh: '唤醒 Kelvin Grove 风电风车',
      titleZh: 'Kelvin Grove · 风力发电风车',
      toastZh: 'Kelvin Grove 丘陵上高耸的风力发电风车乘风加速旋转，柔和的蒲公英暖风吹遍整片山坡。',
      dialogue: { speaker: '猪猪国王', text: '“Kelvin Grove 的风力风车为整座猪猪国的夜晚送去柔和灯光，真是最棒的清洁能源呀！”' },
      activated: false,
      trigger() {
        activated = true;
        this.activated = true;
        seedsGroup.visible = true;
      },
    });
  }

  // =========================================================================
  // WONDER 6: 星雾秘湖 — 湖心星铃亭 (Blender 5.3.1 Double-Tiered Ghibli Pagoda!)
  // =========================================================================
  {
    const dir = ANCHORS.starlightLake.clone();
    const g =
      instantiateBlenderAsset('architecture', 'Landmark_Pavilion', styleManager, { glowMgr }) ||
      new THREE.Group();
    const bell = g.getObjectByName('Pavilion_Bell') || new THREE.Group();
    bell.userData.__noBatch = true;
    batchStaticGroup(g, g, styleManager, false);

    glowMgr.addHalo(g, new THREE.Vector3(0, 3.12, 0), 4.6, { maxOpacity: 0.88 });
    glowMgr.addNightLight(g, new THREE.Vector3(0, 3.3, 0), 0xffcf78, 3.4, 18);

    const rings = [];
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.9, 1.08, 32),
        new THREE.MeshBasicMaterial({
          color: 0xb8f0ff,
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.08;
      g.add(ring);
      rings.push({ mesh: ring, phase: i / 3 });
    }

    // Connect Starlight Lake island to the west lakeside shore with a WIDE, 100% walkable arched footbridge
    // meeting the front stone apron of the renovated lofty hexagonal pavilion (ZERO piercing into pavilion center!).
    const shoreStepDir = dir.clone().add(new THREE.Vector3(-0.225, 0.02, -0.06)).normalize();
    const rawToShore = shoreStepDir.clone().sub(dir).normalize();
    const toShoreAtIsland = rawToShore
      .clone()
      .sub(dir.clone().multiplyScalar(rawToShore.dot(dir)))
      .normalize();

    // Orient pavilion so its open front entrance (+Z in Three.js) faces directly toward the incoming lake footbridge!
    placeOnSphere(g, dir, 0.02, 0, true);
    const localUp = dir.clone().normalize();
    const localFwd = toShoreAtIsland.clone().normalize();
    const localRight = new THREE.Vector3().crossVectors(localUp, localFwd).normalize();
    const pavBasis = new THREE.Matrix4().makeBasis(localRight, localUp, localFwd);
    g.quaternion.setFromRotationMatrix(pavBasis);
    scene.add(g);

    const lakeBridgeDir = dir.clone().lerp(shoreStepDir, 0.65).normalize();
    const toShore = rawToShore
      .clone()
      .sub(lakeBridgeDir.clone().multiplyScalar(rawToShore.dot(lakeBridgeDir)))
      .normalize();
    const lakeLen = 5.9;
    const lakeArch = 0.62;
    const lakeBanks = measureBridgeBanks(lakeBridgeDir, toShore, lakeLen);
    const lakeBridge = makeAdaptiveArchedBridge(
      styleManager,
      glowMgr,
      lakeLen,
      1.85,
      lakeBanks.leftH,
      lakeBanks.rightH,
      lakeArch,
      false
    );
    placeBridgeOriented(lakeBridge, lakeBridgeDir, toShore, 0.0);
    scene.add(lakeBridge);
    riverBridges.push({
      dir: lakeBridgeDir,
      acrossDir: toShore,
      halfLen: lakeLen * 0.58,
      halfWidth: 1.32,
      leftH: lakeBanks.leftH,
      rightH: lakeBanks.rightH,
      archRise: lakeArch,
    });
    // Add 6 snug hexagonal pillar colliders at r = 1.78m so piggies can stroll freely inside the spacious pavilion!
    for (let pi = 0; pi < 6; pi++) {
      const pa = (pi / 6) * Math.PI * 2 + Math.PI / 6;
      const pDir = dir
        .clone()
        .addScaledVector(localRight, (Math.cos(pa) * 1.78) / WATER_R)
        .addScaledVector(localFwd, (-Math.sin(pa) * 1.78) / WATER_R)
        .normalize();
      addCollider(pDir, 0.22);
    }

    let activated = false;
    animated.push((dt, t) => {
      bell.rotation.z = Math.sin(t * (activated ? 5.5 : 1.6)) * (activated ? 0.32 : 0.08);
      if (activated) {
        for (const r of rings) {
          const cycle = (t * 0.45 + r.phase) % 1;
          const sc = 1.0 + cycle * 4.8;
          r.mesh.scale.setScalar(sc);
          r.mesh.material.opacity = (1 - cycle) * 0.55;
        }
      }
    });

    wonders.push({
      id: 'starlightBell',
      dir,
      pos: dir.clone().multiplyScalar(WATER_R + 0.9),
      promptZh: '摇响湖心星铃',
      titleZh: '星雾秘湖 · 湖心星铃',
      toastZh: '清越的铃声荡开层层星光涟漪，整片星雾秘湖在夜色里像一面温柔发亮的星空镜子。',
      dialogue: { speaker: '猪猪将军', text: '“沿着小木桥走到湖心亭听水声，真是让人安心啊，陛下。”' },
      activated: false,
      trigger() {
        activated = true;
        this.activated = true;
      },
    });
  }

  // =========================================================================
  // WONDER 7: 古碑学者丘 — 建国古碑石阵 (Blender 5.3.1 Carved Monolith Circle!)
  // =========================================================================
  {
    const dir = ANCHORS.ancientRidge.clone();
    const g =
      instantiateBlenderAsset('architecture', 'Landmark_RuneCircle', styleManager, { glowMgr }) ||
      new THREE.Group();

    const runeStones = [];
    g.traverse((obj) => {
      if (obj.isMesh && obj.name.startsWith('Rune_Glyph')) {
        obj.userData.__noBatch = true;
        runeStones.push(obj);
      }
    });
    const prism = g.getObjectByName('Rune_Prism') || new THREE.Group();
    prism.userData.__noBatch = true;
    batchStaticGroup(g, g, styleManager, false);

    glowMgr.addHalo(g, new THREE.Vector3(0, 1.65, 0), 3.6, { tone: 'cool', maxOpacity: 0.78 });
    glowMgr.addNightLight(g, new THREE.Vector3(0, 1.9, 0), 0xffdc88, 2.4, 15);

    placeOnSphere(g, dir, -0.15, 0);
    scene.add(g);
    addCollider(dir, 1.02);
    // Solid colliders for the 5 carved standing monolith stones circling the altar!
    const rRef = Math.abs(dir.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
    const rT1 = new THREE.Vector3().crossVectors(dir, rRef).normalize();
    const rT2 = new THREE.Vector3().crossVectors(dir, rT1).normalize();
    for (let m = 0; m < 5; m++) {
      const a = (m / 5) * Math.PI * 2;
      const mDir = dir
        .clone()
        .addScaledVector(rT1, (Math.cos(a) * 2.35) / WATER_R)
        .addScaledVector(rT2, (Math.sin(a) * 2.35) / WATER_R)
        .normalize();
      addCollider(mDir, 0.45);
    }

    let activated = false;
    animated.push((dt, t) => {
      prism.rotation.y += dt * (activated ? 1.8 : 0.5);
      prism.position.y = 1.65 + Math.sin(t * 2.2) * (activated ? 0.25 : 0.08);
    });

    wonders.push({
      id: 'ancientRunes',
      dir,
      pos: dir.clone().multiplyScalar(getTerrainRadius(dir) + 0.9),
      promptZh: '解读建国古碑铭文',
      titleZh: '古碑学者丘 · 建国诗篇',
      toastZh: '古老石碑逐一亮起暖金色的猪猪古文：“愿智慧作冠，勇气作剑，山水长存。”',
      dialogue: { speaker: '猪猪国王', text: '“‘愿智慧作冠，勇气作剑’——原来先祖早就写下了我们俩的故事呢。”' },
      activated: false,
      trigger() {
        activated = true;
        this.activated = true;
        activateSharedWonderLight(dir.clone().multiplyScalar(getTerrainRadius(dir) + 1.8), 0xffdc88, 2.6, 15);
        runeStones.forEach((gl) => {
          gl.material.emissiveIntensity = 1.6;
        });
      },
    });
  }

  // =========================================================================
  // WONDER 8: 猪猪石 — 眺望天空、盼望早日团圆的猪猪石 (Spacious Open Eastern Hilltop, 100% clear of river!)
  // =========================================================================
  const piggyStoneDir = new THREE.Vector3(0.59, 0.70, -0.40).normalize();
  {
    const piggyStone = makePiggyReunionStone(styleManager, glowMgr, animated);
    placeOnSphere(piggyStone.group, piggyStoneDir, -0.06, 0.35);
    scene.add(piggyStone.group);
    registerClearing(piggyStoneDir, 0.095);
    addCollider(piggyStoneDir, 1.88);
    bridgeExclusionDirs.push(piggyStoneDir);

    wonders.push({
      id: 'piggyStone',
      dir: piggyStoneDir,
      pos: piggyStoneDir.clone().multiplyScalar(getTerrainRadius(piggyStoneDir) + 1.0),
      promptZh: '在猪猪石前许下团圆心愿',
      titleZh: '猪猪石 · 盼团圆的守望',
      toastZh: '两道暖金与柔粉的星光从猪猪石轻轻升向天际——思念化作温柔的守望，只为盼着两只猪猪早日团圆。',
      dialogue: {
        speaker: '猪猪国王',
        text: '“传说有只小猪日夜眺望天空盼着另一只小猪归来，思念化成了「猪猪石」……所以我们现在一定要好好珍惜并肩在一起的每一天呀！”',
      },
      activated: false,
      trigger() {
        this.activated = true;
        piggyStone.activate();
      },
    });
  }

  // =========================================================================
  // EASTER EGG NPC: 「奶娃」(Naiwa — Patting his belly on a sunny wildflower knoll!)
  // =========================================================================
  const naiwaDir = new THREE.Vector3(-0.32, 0.42, 0.85).normalize();
  let naiwaInfo = null;
  {
    const naiwaModel = createNaiwa(styleManager);
    const naiwaGroup = new THREE.Group();
    naiwaGroup.add(naiwaModel.root);

    // Subtle soft warm golden lucky glow & swirling mango-gold sparkles around Naiwa!
    const naiwaHalo = glowMgr.addHalo(naiwaGroup, new THREE.Vector3(0, 1.1, 0), 3.4, {
      maxOpacity: 0.68,
      alwaysOn: true,
    });
    const blessStars = [];
    for (let i = 0; i < 6; i++) {
      const st = styleManager.makeMesh(
        new THREE.OctahedronGeometry(0.10, 0),
        { color: i % 2 === 0 ? 0xffe478 : 0xa3e3a8, emissive: 0xffb845, emissiveIntensity: 0.9, useGrain: false }
      );
      naiwaGroup.add(st);
      blessStars.push({ mesh: st, phase: (i / 6) * Math.PI * 2 });
    }

    placeOnSphere(naiwaGroup, naiwaDir, -0.02, 0.6);
    scene.add(naiwaGroup);
    registerClearing(naiwaDir, 0.068);
    addCollider(naiwaDir, 0.92);
    bridgeExclusionDirs.push(naiwaDir);

    const naiwaGaze = createNpcGazeController({
      baseYaw: 0,
      engageDist: 6.8,
      disengageDist: 8.6,
      maxHeadYaw: 0.55,
      bodyStartYaw: 0.30,
      bodyStopYaw: 0.08,
      maxBodyOffset: Math.PI,
      bodySpeed: 3.4,
      eyeHeight: 1.08,
    });
    let blessAnimTimer = 0;
    animated.push((dt, t, playerWorldPos) => {
      if (blessAnimTimer > 0) blessAnimTimer = Math.max(0, blessAnimTimer - dt);
      const g = naiwaGaze.update(dt, naiwaModel.root, playerWorldPos, { forceEngage: blessAnimTimer > 0 });
      naiwaModel.root.rotation.y = g.bodyYaw;
      naiwaModel.animate(t, blessAnimTimer > 0, g);
      for (const bs of blessStars) {
        const a = t * (blessAnimTimer > 0 ? 2.8 : 0.9) + bs.phase;
        const rad = blessAnimTimer > 0 ? 1.45 : 0.95;
        bs.mesh.position.set(Math.cos(a) * rad, 0.85 + Math.sin(t * 2.2 + bs.phase) * 0.48, Math.sin(a) * rad);
        bs.mesh.rotation.y = t * 2.5;
      }
      if (naiwaHalo) {
        naiwaHalo.scale.setScalar(blessAnimTimer > 0 ? 4.8 : 3.0);
      }
    });

    naiwaInfo = {
      model: naiwaModel,
      dir: naiwaDir.clone(),
      blessed: false,
      triggerBlessing() {
        this.blessed = true;
        blessAnimTimer = 6.5;
      },
      getHeadWorldPos(target = new THREE.Vector3()) {
        naiwaModel.root.getWorldPosition(target);
        return target.addScaledVector(naiwaDir, 2.08);
      },
    };
  }

  // =========================================================================
  // ENLARGED WALKABLE PIG-SCALE HOUSES (Piggies can walk right inside!)
  // =========================================================================
  const staticFloraGroup = new THREE.Group();
  for (const hs of HOUSE_SPOTS) {
    const d = hs.dir.clone().normalize();
    if (sampleTerrain(d).isWater) continue;
    const house = makeWalkableHouse(styleManager, glowMgr, hs.roof, animated, true);
    placeOnSphere(house.group, d, -0.02, hs.yaw);
    if (house.roofGroup) {
      house.roofGroup.userData.__noBatch = true;
      batchStaticGroup(house.roofGroup, house.roofGroup, styleManager, false);
    }
    staticFloraGroup.add(house.group);
    walkableHouses.push({
      id: hs.id,
      nameZh: hs.nameZh,
      dir: d.clone(),
      invQuat: house.group.quaternion.clone().invert(),
      originPos: house.group.position.clone(),
      floorR: getTerrainRadius(d) + 0.28,
      ...house,
    });
  }

  // =========================================================================
  // *THE LITTLE PRINCE* FAIRYTALE TOUCHES: GLASS-DOME ROSE, STEPPING STONES,
  // SUNSET BENCHES, FAIRYTALE MUSHROOMS & DAYTIME BUTTERFLIES!
  // =========================================================================
  {
    // Iconic Glowing Rose in a Glass Bell Jar perched right near the Royal Hills overlook!
    const roseDir = new THREE.Vector3(0.06, 0.992, 0.11).normalize();
    const rose = makeGlassDomeRose(styleManager, glowMgr, animated);
    placeOnSphere(rose, roseDir, -0.04, 0.2);
    scene.add(rose);
    registerClearing(roseDir, 0.036);
    addCollider(roseDir, 0.82, 'rose_dome');
    bridgeExclusionDirs.push(roseDir);

    // Cozy sunset viewing bench near Royal Hills & Kelvin Grove
    for (const [bDir, yaw] of [
      [new THREE.Vector3(-0.02, 0.993, -0.11).normalize(), 0.3],
      [ANCHORS.kelvinGrove.clone().lerp(ANCHORS.royalHills, 0.14).normalize(), 1.1],
    ]) {
      if (!sampleTerrain(bDir).isWater) {
        const bench = makeStorybookBench(styleManager);
        placeOnSphere(bench, bDir, -0.02, yaw);
        staticFloraGroup.add(bench);
        addCollider(bDir, 0.62, 'bench');
      }
    }

    // Low, irregular river stones. One instanced draw for the entire network.
    const stones=[];
    const lampSites=[];
    const up=new THREE.Vector3(0,1,0);
    routes.forEach((line,route)=>{
      const airport=route===routes.length-1;
      let distance=0, nextLamp=route===0?4:7;
      for(let i=1;i<line.length;i++){
        const d=line[i],tangent=d.clone().sub(line[i-1]).normalize();
        distance+=d.distanceTo(line[i-1])*34;
        const side=d.clone().cross(tangent).normalize();
        const nearBridge=riverBridges.some(b=>d.distanceTo(b.dir)*WATER_R<5.34);
        if(nearBridge||sampleTerrain(d).isWater)continue;
        const yaw=Math.atan2(tangent.dot(new THREE.Vector3(1,0,0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up,d))),tangent.dot(new THREE.Vector3(0,0,1).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up,d))));
        for(let j=airport?-2:-1;j<=(airport?2:1);j++){
          const dv=d.clone().addScaledVector(side,(j*.39+.05*Math.sin(i*61+j))/34).normalize();
          const sample=sampleTerrain(dv);
          if(sample.isWater)continue;
          const obj=new THREE.Object3D();
          placeOnSphere(obj,dv,.021,yaw+.26*Math.sin(21*i+13*j));
          obj.scale.set(.205+.034*Math.cos(i*17+j),.048,.305+.06*Math.sin(i+j*2));
          obj.updateMatrix();stones.push([obj.matrix,airport?0xeac992:0xd9bd95]);
        }
        if(distance<nextLamp || sampleTerrain(d).airfield?.mask>.8)continue;
        for(const sign of [1,-1]){
          const ld=d.clone().addScaledVector(side,sign*.053).normalize();
          if(sampleTerrain(ld).isWater || lampSites.some(q=>ld.distanceTo(q)*34<5.6) ||
            colliders.some(c=>c.dir.distanceTo(ld)*34<c.radius+.94) || getPathFactor(ld)>.38)continue;
          const lamp=makeStorybookLampPost(styleManager,glowMgr,lampSites.length<3);
          // Airport lamps carry a petrol-blue enamel pennant and a brass directional chevron.
          if(airport){
            const enamel=styleManager.makeMesh(new THREE.BoxGeometry(.52,.33,.065),{color:0x255d67});
            enamel.position.set(.23,1.51,0);
            lamp.add(enamel);
            for(const flip of [-1,1]){
              const stripe=styleManager.makeMesh(new THREE.BoxGeometry(.15,.038,.077),{color:0xffd38a});
              stripe.position.set(.236,1.51+flip*.045,0);stripe.rotation.z=-flip*.68;
              lamp.add(stripe);
            }
          }
          placeOnSphere(lamp,ld,-.045,yaw+(sign>0?Math.PI:0));
          staticFloraGroup.add(lamp);
          lampSites.push(ld); addCollider(ld,.22,'lamp'); bridgeExclusionDirs.push(ld);
          nextLamp=distance+(airport?7:9);
          break;
        }
      }
    });
    const paving=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,0),
      new THREE.MeshStandardMaterial({roughness:.96}),stones.length);
    stones.forEach(([m,c],i)=>{
      paving.setMatrixAt(i,m);
      paving.setColorAt(i,new THREE.Color(c).multiplyScalar(.79+.18*Math.cos(i*19)));
    });
    paving.receiveShadow=true; scene.add(paving);
  }

  // =========================================================================
  // REGIONAL FOUR-SEASON FLORA (樱花树、秋日红枫、春日垂柳、高灌木丛、高大松林)
  // Strictly avoids dirt paths, walkable houses, bridges & kitchen stalls!
  // =========================================================================
  const exclusionDirs = [
    ...wonders.map((w) => ({ dir: w.dir, minDist: 0.14 })),
    ...bridgeExclusionDirs.map((d) => ({ dir: d, minDist: 0.14 })),
    ...walkableHouses.map((h) => ({ dir: h.dir, minDist: 0.175 })),
    { dir: new THREE.Vector3(-0.04, 0.994, 0.08).normalize(), minDist: 0.12 },
  ];

  // Curated Signature Seasonal Groves so every region has an unmistakable fairy-tale vista!
  const signatureTrees = [
    // Japanese Sakura Grove on Emerald Royal Hills & Starlight Lake Shore!
    { type: 'sakura', dir: new THREE.Vector3(0.08, 0.98, -0.17), scale: 1.15 },
    { type: 'sakura', dir: new THREE.Vector3(-0.20, 0.97, -0.14), scale: 1.05 },
    { type: 'sakura', dir: new THREE.Vector3(0.28, 0.94, 0.14), scale: 1.10 },
    { type: 'sakura', dir: new THREE.Vector3(0.46, 0.05, 0.88), scale: 1.12 },
    // Autumn Red Maple Grove on Kelvin Grove & Guardian Ridge!
    { type: 'maple', dir: new THREE.Vector3(-0.76, 0.48, 0.44), scale: 1.18 },
    { type: 'maple', dir: new THREE.Vector3(-0.90, 0.12, 0.42), scale: 1.12 },
    { type: 'maple', dir: new THREE.Vector3(-0.62, 0.56, -0.54), scale: 1.15 },
    { type: 'maple', dir: new THREE.Vector3(-0.48, 0.72, -0.50), scale: 1.05 },
    // Signature Spring Weeping Willows ("二月春风似剪刀") right beside the Main Creek & Bridge banks!
    {
      type: 'willow',
      dir: riverBridges[0].dir
        .clone()
        .addScaledVector(new THREE.Vector3().crossVectors(riverBridges[0].dir, riverBridges[0].acrossDir).normalize(), -0.10)
        .addScaledVector(riverBridges[0].acrossDir, 0.145),
      scale: 1.15,
    },
    {
      type: 'willow',
      dir: riverBridges[0].dir
        .clone()
        .addScaledVector(new THREE.Vector3().crossVectors(riverBridges[0].dir, riverBridges[0].acrossDir).normalize(), 0.10)
        .addScaledVector(riverBridges[0].acrossDir, -0.155),
      scale: 1.12,
    },
  ];
  for (const st of signatureTrees) {
    const d = st.dir.clone().normalize();
    if (sampleTerrain(d).isWater || getPathFactor(d) > 0.16) continue;
    if (skyTrain && skyTrain.isNearTrack(d, 6.8)) continue;
    const obj =
      st.type === 'sakura'
        ? makeJapaneseSakuraTree(styleManager, st.scale, sakuraPetalAnchors)
        : st.type === 'willow'
          ? makeRiverWillow(styleManager, st.scale, animated)
          : makeAutumnRedMapleTree(styleManager, st.scale);
    // Offset 0.0 (trunks now extend -0.65 below y=0!) so trunks are ALWAYS clearly visible on slopes!
    placeOnSphere(obj, d, 0.0, rng() * Math.PI * 2);
    staticFloraGroup.add(obj);
    addCollider(d, 0.34, `sig_${st.type}`);
    exclusionDirs.push({ dir: d, minDist: 0.09 });
  }

  const totalSamples = 320;
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < totalSamples; i++) {
    const y = 1 - (i / (totalSamples - 1)) * 2;
    const radAtY = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = goldenAngle * i + (rng() - 0.5) * 0.20;
    const dir = new THREE.Vector3(Math.cos(theta) * radAtY, y, Math.sin(theta) * radAtY).normalize();

    const s = sampleTerrain(dir);
    if (s.airfield?.mask > .12) continue;
    if (s.radius < WATER_R + 0.30) continue;
    // Never place trees or shrubs on dirt roads, house courtyards, OR near the 360° Sky Capsule viaduct!
    if (getPathFactor(dir) > 0.14) continue;
    if (skyTrain && skyTrain.isNearTrack(dir, 6.8)) continue;

    let tooClose = false;
    for (const ex of exclusionDirs) {
      if (dir.distanceTo(ex.dir) < ex.minDist) {
        tooClose = true;
        break;
      }
    }
    if (tooClose) continue;

    const roll = rng();
    const nearBank = s.radius < WATER_R + 0.92;

    if (nearBank && s.snowFactor < 0.2 && roll < 0.56) {
      const willow = makeRiverWillow(styleManager, 0.92 + rng() * 0.38, animated);
      placeOnSphere(willow, dir, 0.0, rng() * Math.PI * 2);
      staticFloraGroup.add(willow);
      addCollider(dir, 0.30, 'willow');
    } else if (s.snowFactor > 0.30) {
      if (s.elev < 5.0 && roll < 0.72) {
        const pine = makeTallAlpinePine(styleManager, true, 0.95 + rng() * 0.45);
        placeOnSphere(pine, dir, 0.0, rng() * Math.PI * 2);
        staticFloraGroup.add(pine);
        addCollider(dir, 0.30, 'snow_pine');
      } else if (roll < 0.88) {
        const crag = styleManager.makeMesh(
          new THREE.DodecahedronGeometry(0.48 + rng() * 0.36, 0),
          { color: 0xb6c4d4, useGrain: true, flatShading: true, castShadow: false }
        );
        placeOnSphere(crag, dir, 0.05, rng() * Math.PI * 2);
        staticFloraGroup.add(crag);
        addCollider(dir, 0.46, 'snow_crag');
      }
    } else if (s.kelvinFactor > 0.30 || s.guardFactor > 0.30) {
      if (roll < 0.34) {
        const maple = makeAutumnRedMapleTree(styleManager, 0.88 + rng() * 0.42);
        placeOnSphere(maple, dir, 0.0, rng() * Math.PI * 2);
        staticFloraGroup.add(maple);
        addCollider(dir, 0.30, 'maple');
      } else if (roll < 0.52) {
        const tree = makeTallBroadleafTree(styleManager, roll < 0.43 ? 0xd9ae62 : 0x83ab6e, 0.85 + rng() * 0.44);
        placeOnSphere(tree, dir, 0.0, rng() * Math.PI * 2);
        staticFloraGroup.add(tree);
        addCollider(dir, 0.30, 'broadleaf');
      } else if (roll < 0.74) {
        // Soft low flowering hydrangea bush — passable through grass (NO invisible 2.5m air wall!)
        const shrub = makeTallFloweringShrub(styleManager, 0.9 + rng() * 0.55, 0xffd28a);
        shrub.traverse((c) => { if (c.isMesh) c.castShadow = false; });
        placeOnSphere(shrub, dir, -0.04, rng() * Math.PI * 2);
        staticFloraGroup.add(shrub);
      } else if (roll < 0.84) {
        const bale = styleManager.makeMesh(
          new THREE.CylinderGeometry(0.36, 0.36, 0.52, 10),
          { color: 0xe2c06b, useGrain: true, castShadow: false }
        );
        bale.rotation.z = Math.PI / 2;
        const holder = new THREE.Group();
        bale.position.y = 0.30;
        holder.add(bale);
        placeOnSphere(holder, dir, -0.02, rng() * Math.PI * 2);
        staticFloraGroup.add(holder);
        addCollider(dir, 0.40, 'hay_bale');
      }
    } else if (s.pineSlopeFactor > 0.30) {
      if (roll < 0.62) {
        const pine = makeTallAlpinePine(styleManager, false, 1.0 + rng() * 0.44);
        placeOnSphere(pine, dir, 0.0, rng() * Math.PI * 2);
        staticFloraGroup.add(pine);
        addCollider(dir, 0.30, 'pine');
      } else if (roll < 0.85) {
        // Soft low flowering hydrangea bush — passable cleanly without phantom wall!
        const shrub = makeTallFloweringShrub(styleManager, 0.95 + rng() * 0.55, 0xd8c7ff);
        shrub.traverse((c) => { if (c.isMesh) c.castShadow = false; });
        placeOnSphere(shrub, dir, -0.04, rng() * Math.PI * 2);
        staticFloraGroup.add(shrub);
      }
    } else {
      if (roll < 0.24) {
        const sakura = makeJapaneseSakuraTree(styleManager, 0.88 + rng() * 0.42, sakuraPetalAnchors);
        placeOnSphere(sakura, dir, 0.0, rng() * Math.PI * 2);
        staticFloraGroup.add(sakura);
        addCollider(dir, 0.30, 'sakura');
      } else if (roll < 0.44) {
        const col = [0x76ab76, 0x64996e, 0x8eb87a, 0xd8b16a][Math.floor(rng() * 4)];
        const tree = makeTallBroadleafTree(styleManager, col, 0.88 + rng() * 0.46);
        placeOnSphere(tree, dir, 0.0, rng() * Math.PI * 2);
        staticFloraGroup.add(tree);
        addCollider(dir, 0.30, 'broadleaf');
      } else if (roll < 0.58) {
        const pine = makeTallAlpinePine(styleManager, false, 0.92 + rng() * 0.42);
        placeOnSphere(pine, dir, 0.0, rng() * Math.PI * 2);
        staticFloraGroup.add(pine);
        addCollider(dir, 0.30, 'pine');
      } else if (roll < 0.76) {
        // Soft low flowering hydrangea bush — passable cleanly without phantom wall!
        const shrub = makeTallFloweringShrub(
          styleManager,
          0.9 + rng() * 0.58,
          [0xffc7d4, 0xfff0a6, 0xd8c7ff][Math.floor(rng() * 3)]
        );
        shrub.traverse((c) => { if (c.isMesh) c.castShadow = false; });
        placeOnSphere(shrub, dir, -0.06, rng() * Math.PI * 2);
        staticFloraGroup.add(shrub);
      } else if (roll < 0.85) {
        const fl = new THREE.Group();
        const fCol = [0xfff08a, 0xffa6c1, 0xffffff, 0xd8c7ff, 0xffd099][Math.floor(rng() * 5)];
        for (let k = 0; k < 5; k++) {
          const fx = (rng() - 0.5) * 0.78;
          const fz = (rng() - 0.5) * 0.78;
          const stem = styleManager.makeMesh(
            new THREE.CylinderGeometry(0.018, 0.022, 0.22, 5),
            { color: 0x5da363, useGrain: false, castShadow: false }
          );
          stem.position.set(fx, 0.11, fz);
          const dot = styleManager.makeMesh(
            new THREE.SphereGeometry(0.095, 8, 8),
            { color: fCol, useGrain: false, castShadow: false }
          );
          dot.position.set(fx, 0.23, fz);
          fl.add(stem, dot);
        }
        placeOnSphere(fl, dir, 0, rng() * Math.PI * 2);
        staticFloraGroup.add(fl);
      } else if (roll < 0.92) {
        const mush = makeFairytaleMushrooms(styleManager, 0.85 + rng() * 0.45);
        mush.traverse((c) => { if (c.isMesh) c.castShadow = false; });
        placeOnSphere(mush, dir, -0.02, rng() * Math.PI * 2);
        staticFloraGroup.add(mush);
      } else {
        const rock =
          instantiateBlenderAsset('flora', 'Prop_Rock', styleManager, {
            scale: 0.78 + rng() * 0.55,
            castShadow: false,
          }) || new THREE.Group();
        placeOnSphere(rock, dir, -0.02, rng() * Math.PI * 2);
        staticFloraGroup.add(rock);
      }
    }
  }
  // Batch all scattered static flora (including sakura/willow trunks, leaving animated curtains intact!)
  scene.add(staticFloraGroup);
  batchStaticGroup(staticFloraGroup, scene, styleManager, true);

  // Single GPU InstancedMesh for ALL falling sakura petals across every sakura tree (~150 draw calls -> 1!)
  if (sakuraPetalAnchors.length > 0) {
    const perTree = 5;
    const petalCount = sakuraPetalAnchors.length * perTree;
    const petalInst = new THREE.InstancedMesh(
      new THREE.CircleGeometry(0.075, 5),
      new THREE.MeshBasicMaterial({ color: 0xffd2e0, side: THREE.DoubleSide, transparent: true, opacity: 0.86 }),
      petalCount
    );
    petalInst.castShadow = false;
    petalInst.receiveShadow = false;
    petalInst.frustumCulled = false;
    scene.add(petalInst);

    const petalSeeds = [];
    for (const anchor of sakuraPetalAnchors) {
      anchor.updateMatrixWorld(true);
      const baseM = anchor.matrixWorld.clone();
      for (let k = 0; k < perTree; k++) {
        petalSeeds.push({ baseM, phase: k / perTree + Math.random() * 0.15, rad: 0.68 + (k % 3) * 0.42 });
      }
    }
    const pDummy = new THREE.Object3D();
    const pLocalMat = new THREE.Matrix4();
    const pWorldMat = new THREE.Matrix4();
    animated.push((_dt, t) => {
      for (let i = 0; i < petalSeeds.length; i++) {
        const p = petalSeeds[i];
        const fall = (t * 0.26 + p.phase) % 1;
        const a = t * 0.8 + p.phase * 6.28;
        const s = Math.sin(fall * Math.PI);
        pDummy.position.set(Math.cos(a) * p.rad, 3.0 - fall * 2.7, Math.sin(a) * p.rad);
        pDummy.rotation.set(t * 2 + p.phase, a, t * 1.5);
        pDummy.scale.setScalar(0.35 + s * 0.75);
        pDummy.updateMatrix();
        pLocalMat.copy(pDummy.matrix);
        pWorldMat.multiplyMatrices(p.baseM, pLocalMat);
        petalInst.setMatrixAt(i, pWorldMat);
      }
      petalInst.instanceMatrix.needsUpdate = true;
    });
  }

  // =========================================================================
  // VOLUMETRIC BLENDER 5.3.1 MIYAZAKI / STUDIO GHIBLI CLOUDS
  // (雄伟积雨云 Cumulonimbus / 蓬松层积云 Cumulus / 轻盈高空卷云 Cirrus)
  // =========================================================================
  const cloudOrbitGroup = new THREE.Group();
  const cloudTempGroup = new THREE.Group();
  const cloudCount = 24;
  for (let i = 0; i < cloudCount; i++) {
    const kind = i % 5; // 0: towering cumulonimbus, 1-2 & 4: cumulus, 3: wispy cirrus
    const nodeName =
      kind === 0
        ? 'Cloud_Cumulonimbus'
        : kind === 3
          ? 'Cloud_Cirrus'
          : 'Cloud_Cumulus';
    const orbitH =
      kind === 0
        ? 10.8
        : kind === 3
          ? 12.6 + (i % 2) * 1.2
          : 9.0 + (i % 3) * 1.1;
    const cScale = (kind === 4 ? 0.66 : 0.92) + (i % 3) * 0.14;

    const cg =
      instantiateBlenderAsset('trainClouds', nodeName, styleManager, {
        scale: cScale,
        castShadow: false,
        receiveShadow: false,
      }) || new THREE.Group();

    const theta = (i / cloudCount) * Math.PI * 2;
    const phi = Math.acos(2 * ((i * 0.618) % 1) - 1);
    const cDir = new THREE.Vector3(
      Math.sin(phi) * Math.cos(theta),
      Math.cos(phi),
      Math.sin(phi) * Math.sin(theta)
    ).normalize();
    cg.position.copy(cDir).multiplyScalar(PLANET_BASE_R + orbitH);
    cg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), cDir);
    cg.rotateY((i * 1.7) % (Math.PI * 2));
    cloudTempGroup.add(cg);
  }
  cloudOrbitGroup.add(cloudTempGroup);
  scene.add(cloudOrbitGroup);
  batchStaticGroup(cloudTempGroup, cloudOrbitGroup, styleManager, true);
  animated.push((dt) => {
    cloudOrbitGroup.rotation.y += dt * 0.015;
    cloudOrbitGroup.rotation.z += dt * 0.005;
  });

  // =========================================================================
  // FALLING SNOWFLAKES OVER FROSTCROWN SNOW MOUNTAIN RANGE (Precomputed terrain radii for 60fps!)
  // =========================================================================
  const snowFlakeCount = 120;
  const snowPositions = new Float32Array(snowFlakeCount * 3);
  const snowSeeds = [];
  const snowCenter = ANCHORS.snowMountain.clone();
  const sRef = new THREE.Vector3(1, 0, 0);
  const sT1 = new THREE.Vector3().crossVectors(snowCenter, sRef).normalize();
  const sT2 = new THREE.Vector3().crossVectors(snowCenter, sT1).normalize();
  for (let i = 0; i < snowFlakeCount; i++) {
    const u = (rng() - 0.5) * 0.65;
    const v = (rng() - 0.5) * 0.65;
    const d0 = snowCenter.clone().addScaledVector(sT1, u).addScaledVector(sT2, v).normalize();
    snowSeeds.push({
      u,
      v,
      baseR: getTerrainRadius(d0),
      phase: rng(),
      speed: 0.14 + rng() * 0.14,
    });
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
  const snowPoints = new THREE.Points(
    snowGeo,
    new THREE.PointsMaterial({ color: 0xffffff, size: 0.25, transparent: true, opacity: 0.85 })
  );
  scene.add(snowPoints);

  const _snowTmp = new THREE.Vector3();
  animated.push((dt, t) => {
    const posAttr = snowGeo.attributes.position;
    for (let i = 0; i < snowFlakeCount; i++) {
      const sd = snowSeeds[i];
      const fall = 1 - ((t * sd.speed + sd.phase) % 1);
      _snowTmp
        .copy(snowCenter)
        .addScaledVector(sT1, sd.u + Math.sin(t + i) * 0.02)
        .addScaledVector(sT2, sd.v + Math.cos(t * 0.8 + i) * 0.02)
        .normalize();
      const r = sd.baseR + 0.3 + fall * 7.6;
      posAttr.setXYZ(i, _snowTmp.x * r, _snowTmp.y * r, _snowTmp.z * r);
    }
    posAttr.needsUpdate = true;
  });

  // =========================================================================
  // WONDER GLOWING BEACON MARKERS (placed cleanly above landmarks without overlapping roofs)
  // =========================================================================
  const beaconMeshes = [];
  for (const w of wonders) {
    const beacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.24, 0),
      new THREE.MeshBasicMaterial({ color: 0xffe484, transparent: true, opacity: 0.85 })
    );
    const n = w.dir.clone().normalize();
    const extraH = w.id === 'kelvinWindTurbine' ? 12.8 : 6.4;
    const baseR = Math.max(getTerrainRadius(n), WATER_R) + extraH;
    beacon.position.copy(n).multiplyScalar(baseR);
    scene.add(beacon);
    beaconMeshes.push({ mesh: beacon, wonder: w, normal: n, baseR });
  }

  animated.push((dt, t) => {
    for (const b of beaconMeshes) {
      b.mesh.rotation.y += dt * 1.8;
      const lift = Math.sin(t * 2.6) * 0.28;
      b.mesh.position.copy(b.normal).multiplyScalar(b.baseR + lift);
      b.mesh.material.color.setHex(b.wonder.activated ? 0x8ef5c8 : 0xffe484);
      b.mesh.scale.setScalar(b.wonder.activated ? 0.65 : 1.0);
    }
  });

  // At the fork between the plaza, creek path and west bridge ramp.
  const liberty = makeLiberty(styleManager, glowMgr);
  scene.add(liberty.root);
  addCollider(liberty.dir, 1.52, 'piggy_liberty');
  registerClearing(liberty.dir, .052);
  animated.push(liberty.update);

  // 3 Curated Planned Scenic Tour Routes with Real Landmark Interactions (告别贴墙与卡死!)
  const mainBridge = riverBridges[0];
  const mainWestApproach = mainBridge.dir.clone().addScaledVector(mainBridge.acrossDir, -0.17).normalize();
  const mainEastApproach = mainBridge.dir.clone().addScaledVector(mainBridge.acrossDir, 0.17).normalize();
  const northBridge = riverBridges[1];
  const northWestApproach = northBridge.dir.clone().addScaledVector(northBridge.acrossDir, -0.17).normalize();
  const northEastApproach = northBridge.dir.clone().addScaledVector(northBridge.acrossDir, 0.17).normalize();

  // Automatic Scenic Standoff Sanitizer: ensures EVERY non-bridge roam stop stays generously
  // away from buildings, walls, trees, landmarks & river/lake edges (>= 2.15m extra buffer)!
  const isSpaciousDrySpot = (cand, extraBuffer = 2.15) => {
    const s = sampleTerrain(cand);
    if (s.isWater || s.riverFactor > 0.04 || s.lakeFactor > 0.08) return false;
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (cand.distanceTo(c.dir) * WATER_R < c.radius + extraBuffer) return false;
    }
    for (let i = 0; i < walkableHouses.length; i++) {
      const h = walkableHouses[i];
      const houseR = Math.hypot(h.halfW, h.halfD) + extraBuffer;
      if (cand.distanceTo(h.dir) * WATER_R < houseR) return false;
    }
    return true;
  };

  const sanitizeRoamStopDir = (rawDir, extraBuffer = 2.15) => {
    const base = rawDir.clone().normalize();
    if (isSpaciousDrySpot(base, extraBuffer)) return base;
    const ref = Math.abs(base.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
    const t1 = new THREE.Vector3().crossVectors(base, ref).normalize();
    const t2 = new THREE.Vector3().crossVectors(base, t1).normalize();
    for (const ring of [0.045, 0.085, 0.125, 0.165, 0.21]) {
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        const cand = base
          .clone()
          .addScaledVector(t1, Math.cos(a) * ring)
          .addScaledVector(t2, Math.sin(a) * ring)
          .normalize();
        if (isSpaciousDrySpot(cand, extraBuffer)) return cand;
      }
    }
    return base;
  };

  const house0 = walkableHouses[0];
  const homeDir = house0 ? house0.dir.clone() : new THREE.Vector3(-0.34, 0.84, -0.42).normalize();
  const homeCourtyardDir = sanitizeRoamStopDir(
    house0
      ? house0.originPos
          .clone()
          .add(new THREE.Vector3(0, 0, 4.9).applyQuaternion(house0.invQuat.clone().invert()))
          .normalize()
      : homeDir.clone().add(new THREE.Vector3(0.08, 0.04, 0.12)).normalize(),
    2.2
  );
  const roseLookDir = sanitizeRoamStopDir(new THREE.Vector3(0.05, 0.992, 0.09).normalize(), 2.1);
  const obsLookDir = sanitizeRoamStopDir(new THREE.Vector3(-0.07, 0.992, 0.04).normalize(), 2.2);
  const kitchenLookDir = sanitizeRoamStopDir(
    steamingEvent
      ? steamingEvent.kitchenDir.clone().add(new THREE.Vector3(-0.11, 0.06, 0.04)).normalize()
      : mainWestApproach.clone(),
    2.2
  );
  const piggyStoneLookDir = sanitizeRoamStopDir(
    piggyStoneDir.clone().add(new THREE.Vector3(0.03, 0.06, 0.10)).normalize(),
    2.2
  );
  const kelvinLookDir = sanitizeRoamStopDir(ANCHORS.kelvinGrove.clone().lerp(ANCHORS.royalHills, 0.20).normalize(), 2.3);
  const trainBoardDir = sanitizeRoamStopDir(
    skyTrain ? skyTrain.boardSpotDir.clone() : kelvinLookDir.clone(),
    1.8
  );
  const naiwaLookDir = sanitizeRoamStopDir(naiwaDir.clone().add(new THREE.Vector3(0.08, 0.05, 0.06)).normalize(), 2.1);
  const snowLookDir = sanitizeRoamStopDir(ANCHORS.snowMountain.clone().lerp(mainEastApproach, 0.22).normalize(), 2.3);
  const guardLookDir = sanitizeRoamStopDir(ANCHORS.guardianPass.clone().lerp(ANCHORS.royalHills, 0.18).normalize(), 2.3);
  const lakeBridge = riverBridges[riverBridges.length - 1];
  const lakeShoreDir = sanitizeRoamStopDir(
    lakeBridge
      ? lakeBridge.dir.clone().addScaledVector(lakeBridge.acrossDir, 0.15).normalize()
      : ANCHORS.starlightLake.clone().lerp(ANCHORS.royalHills, 0.22).normalize(),
    2.1
  );
  const ancientLookDir = sanitizeRoamStopDir(ANCHORS.ancientRidge.clone().lerp(ANCHORS.royalHills, 0.18).normalize(), 2.3);

  const roamRoutes = [
    {
      id: 'pastoral',
      nameZh: '田园浪漫线',
      icon: '🌸',
      desc: '书斋草坡 → 玫瑰花圃 → 猪猪之家前庭喝茶 → 鼠鼠河畔 → 自由女神像 → 银带木桥 → 猪猪石远眺许愿',
      stops: [
        { name: '学者天文书斋草坡', dir: obsLookDir, pauseSec: 3.4, action: 'observatory' },
        { name: '小王子的玻璃罩玫瑰', dir: roseLookDir, pauseSec: 3.6, action: 'rose' },
        { name: '猪猪之家前庭喝茶', dir: homeCourtyardDir, pauseSec: 4.2, action: 'home' },
        { name: '鼠鼠大厨河畔草坪', dir: kitchenLookDir, pauseSec: 4.2, action: 'mouseKitchen' },
        { name: '猪猪自由女神像', dir: liberty.view, pauseSec: 13.2, action: 'liberty' },
        { name: '银带主桥西岸', dir: mainWestApproach, pauseSec: 0.3, isBridge: true },
        { name: '银带木桥放河灯', dir: mainBridge.dir.clone(), pauseSec: 3.8, action: 'riverLanterns', isBridge: true },
        { name: '银带主桥东岸', dir: mainEastApproach, pauseSec: 0.3, isBridge: true },
        { name: '猪猪石前许团圆愿', dir: piggyStoneLookDir, pauseSec: 4.2, action: 'piggyStone' },
        { name: '回程 · 银带主桥东岸', dir: mainEastApproach, pauseSec: 0.3, isBridge: true },
        { name: '回程 · 银带主桥', dir: mainBridge.dir.clone(), pauseSec: 0.3, isBridge: true },
        { name: '回程 · 银带主桥西岸', dir: mainWestApproach, pauseSec: 0.3, isBridge: true },
      ],
    },
    {
      id: 'train',
      nameZh: '风车电车线',
      icon: '🚂',
      desc: 'Kelvin Grove 赏风车 → 露天车站乘小火车环游 → 偶遇奶娃领祝福',
      stops: [
        { name: 'Kelvin Grove 风电丘陵', dir: kelvinLookDir, pauseSec: 4.0, action: 'kelvinWindTurbine' },
        { name: '釜山天空胶囊车站', dir: trainBoardDir, pauseSec: 2.0, action: 'trainRide' },
        { name: '偶遇彩蛋「奶娃」', dir: naiwaLookDir, pauseSec: 4.4, action: 'naiwa' },
        { name: '晨光落脚的草坡', dir: roseLookDir, pauseSec: 3.0, action: 'rose' },
      ],
    },
    {
      id: 'alpine',
      nameZh: '雪峰星湖线',
      icon: '🏔️',
      desc: '自由女神像 → 跨桥登雪峰赏极光 → 远眺守望明灯塔 → 星雾湖岸摇星铃 → 古碑草坡读诗',
      stops: [
        { name: '猪猪自由女神像', dir: liberty.view, pauseSec: 13.2, action: 'liberty' },
        { name: '银带主桥西岸', dir: mainWestApproach, pauseSec: 0.3, isBridge: true },
        { name: '银带主桥', dir: mainBridge.dir.clone(), pauseSec: 0.3, isBridge: true },
        { name: '银带主桥东岸', dir: mainEastApproach, pauseSec: 0.3, isBridge: true },
        { name: '霜冠雪山唤极光', dir: snowLookDir, pauseSec: 4.5, action: 'snowAurora' },
        { name: '北桥东岸', dir: northEastApproach, pauseSec: 0.3, isBridge: true },
        { name: '北桥', dir: northBridge.dir.clone(), pauseSec: 0.3, isBridge: true },
        { name: '北桥西岸', dir: northWestApproach, pauseSec: 0.3, isBridge: true },
        { name: '将军守望明灯塔草坡', dir: guardLookDir, pauseSec: 4.0, action: 'guardianBeacon' },
        { name: '星雾秘湖岸边听星铃', dir: lakeShoreDir, pauseSec: 4.0, action: 'starlightBell' },
        { name: '古碑学者丘读诗', dir: ancientLookDir, pauseSec: 4.0, action: 'ancientRunes' },
      ],
    },
  ];

  const roamWaypoints = roamRoutes[0].stops;

  // =========================================================================
  // DREAMY NIGHTTIME FIREFLIES (萤火虫) DRIFTING OVER HILLS & CREEK BANKS
  // =========================================================================
  const fireflyCount = 70;
  const fireflySprites = [];
  const fireflyTex = createGlowSpriteTexture('#fffbe0', '#ffe375', '#a6ff78');
  for (let i = 0; i < fireflyCount; i++) {
    const u = rng();
    const v = rng();
    const theta = u * Math.PI * 2;
    const phi = Math.acos(2 * v - 1);
    const fDir = new THREE.Vector3(
      Math.sin(phi) * Math.cos(theta),
      Math.cos(phi),
      Math.sin(phi) * Math.sin(theta)
    ).normalize();
    const s = sampleTerrain(fDir);
    if (s.snowFactor > 0.4) continue;
    const mat = new THREE.SpriteMaterial({
      map: fireflyTex,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(mat);
    sp.scale.setScalar(0.75 + rng() * 0.55);
    scene.add(sp);
    fireflySprites.push({
      sprite: sp,
      dir: fDir,
      baseR: Math.max(s.radius, WATER_R) + 0.8 + rng() * 1.9,
      phase: rng() * Math.PI * 2,
      speed: 1.2 + rng() * 1.4,
    });
  }

  // =========================================================================
  // FLUTTERING DAYTIME PASTEL BUTTERFLIES (童话蝴蝶) OVER ROYAL HILLS & ROSE
  // =========================================================================
  const butterflies = [];
  const bfColors = [0xffd875, 0xffb3c8, 0xc7e8ff, 0xfff5c2];
  const wingGeo = new THREE.CircleGeometry(0.11, 6);
  for (let i = 0; i < 14; i++) {
    const bf = new THREE.Group();
    const wMat = new THREE.MeshBasicMaterial({ color: bfColors[i % bfColors.length], side: THREE.DoubleSide });
    const lWing = new THREE.Mesh(wingGeo, wMat);
    lWing.position.x = -0.07;
    const rWing = new THREE.Mesh(wingGeo, wMat);
    rWing.position.x = 0.07;
    bf.add(lWing, rWing);
    scene.add(bf);

    const anchor = i < 6 ? ANCHORS.royalHills : ANCHORS.kelvinGrove;
    const bDir = anchor
      .clone()
      .add(new THREE.Vector3((rng() - 0.5) * 0.35, (rng() - 0.5) * 0.35, (rng() - 0.5) * 0.35))
      .normalize();
    butterflies.push({
      group: bf,
      lWing,
      rWing,
      dir: bDir,
      baseR: getTerrainRadius(bDir) + 1.1 + rng() * 1.4,
      phase: rng() * Math.PI * 2,
      speed: 0.7 + rng() * 0.7,
    });
  }

  return {
    wonders,
    riverBridges,
    walkableHouses,
    colliders,
    roamWaypoints,
    roamRoutes,
    mouseChefInfo,
    steamingEvent,
    piggyStoneDir,
    liberty,

    naiwaInfo,
    update(dt, elapsed, nightFactor = 0, playerWorldPos = null) {
      for (const fn of animated) fn(dt, elapsed, playerWorldPos);

      glowMgr.update(elapsed, nightFactor);

      // Daytime butterflies flutter softly in sunlight (zero per-frame terrain queries for 60fps!)
      const showBf = nightFactor < 0.72;
      for (const b of butterflies) {
        b.group.visible = showBf;
        if (!showBf) continue;
        const flap = Math.sin(elapsed * 14 + b.phase) * 0.85;
        b.lWing.rotation.y = flap;
        b.rWing.rotation.y = -flap;
        const a = elapsed * b.speed + b.phase;
        const d = b.dir.clone();
        d.x += Math.cos(a) * 0.025;
        d.z += Math.sin(a * 1.2) * 0.025;
        d.normalize();
        const r = b.baseR + Math.sin(elapsed * 2.2 + b.phase) * 0.35;
        b.group.position.copy(d).multiplyScalar(r);
        b.group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
      }

      // Gentle breathing fireflies during sunset & starry night!
      const ffVis = Math.max(0, (nightFactor - 0.35) / 0.65);
      for (const f of fireflySprites) {
        if (ffVis <= 0.01) {
          f.sprite.visible = false;
          continue;
        }
        f.sprite.visible = true;
        const bob = Math.sin(elapsed * f.speed + f.phase) * 0.42;
        const drift = Math.cos(elapsed * 0.7 + f.phase) * 0.018;
        const d = f.dir.clone();
        d.x += drift;
        d.z -= drift;
        d.normalize();
        f.sprite.position.copy(d).multiplyScalar(f.baseR + bob);
        f.sprite.material.opacity = ffVis * (0.45 + 0.45 * Math.sin(elapsed * 2.8 + f.phase));
      }
    },
  };
}
