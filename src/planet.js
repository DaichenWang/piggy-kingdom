import {grading} from './courtSite.js?v=77';
import {pad} from './airfield.js?v=77';
import { dressBanks } from './riverbank.js?v=77';
import { mergeVertices } from '../vendor/BufferGeometryUtils.js';
import { wash, washGLSL } from './lighting.js?v=77';
import * as THREE from '../vendor/three.module.min.js';
import {
  createGlowSpriteTexture,
  createCrescentMoonTexture,
  createGoldenStarSpriteTexture,
} from './textures.js?v=77';
import { getPathFactor } from './paths.js?v=77';

/**
 * Indie-Studio Spherical Planet Terrain, Natural Meandering River,
 * Hand-Painted GLSL Water Shader, Visible East-to-West Sun & Moon, and Nighttime Shooting Stars (流星)!
 */

export const PLANET_BASE_R = 33.0;
export const WATER_R = 32.66;

const v3 = (x, y, z) => new THREE.Vector3(x, y, z).normalize();

/**
 * SIGNED distance metric to the organically meandering 360° Silver Ribbon Creek.
 * Multi-harmonic S-bends give a natural winding storybook river instead of a straight belt!
 */
export function getSignedRiverMetric(dir) {
  const bend1 = 0.22 * Math.sin(dir.y * 3.8 + 0.65);
  const bend2 = 0.14 * Math.cos(dir.z * 4.4 - dir.x * 2.1);
  const bend3 = 0.065 * Math.sin(dir.x * 7.0 + dir.y * 5.2);
  const plane = dir.x * 0.78 - dir.y * 0.40 - dir.z * 0.48;
  return plane - 0.04 + bend1 + bend2 + bend3;
}

export function getRiverCenterMetric(dir) {
  return Math.abs(getSignedRiverMetric(dir));
}

/**
 * Projects any approximate direction cleanly onto the exact centerline of the meandering creek.
 */
export function projectOntoRiverCenter(approxDir) {
  let cur = approxDir.clone().normalize();
  for (let iter = 0; iter < 18; iter++) {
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
  return cur;
}

// Snap Starlight Lake cleanly onto the exact meandering creek centerline so it widens naturally!
const EXACT_LAKE_DIR = projectOntoRiverCenter(v3(0.58, -0.05, 0.81));

export const ANCHORS = {
  royalHills: v3(-0.08, 0.992, 0.08),
  snowMountain: v3(0.36, 0.34, -0.87),
  snowWestPeak: v3(0.14, 0.22, -0.96),
  snowEastRidge: v3(0.58, 0.20, -0.79),
  guardianPass: v3(-0.58, 0.54, -0.61),
  kelvinGrove: v3(-0.84, 0.24, 0.48),
  pineSlope: v3(-0.54, -0.44, 0.72),
  starlightLake: EXACT_LAKE_DIR,
  ancientRidge: v3(-0.14, -0.92, -0.36),
  riverBridgeMain: v3(0.34, 0.80, 0.48),
  riverBridgeNorth: v3(0.10, 0.62, -0.77),
  riverBridgeSouth: v3(0.42, -0.68, 0.60),
  riverBridgeFar: v3(-0.32, -0.52, -0.79),
};

export const BIOMES = {
  royalHills: {
    id: 'royalHills',
    num: '01',
    en: 'MORNING MEADOW',
    zh: '晨光绿野',
    caption: '王冠、玫瑰与微风交织的牧歌草坡，银带小溪从林间缓缓穿行。',
  },
  kelvinGrove: {
    id: 'kelvinGrove',
    num: '02',
    en: 'KELVIN GROVE HILLS',
    zh: 'Kelvin Grove · 风车丘陵',
    caption: '连绵温柔的西境丘陵，巨型风车、红枫林与守望明灯塔迎着晚风矗立。',
  },
  snowMountain: {
    id: 'snowMountain',
    num: '03',
    en: 'FROSTCROWN HIGHLANDS',
    zh: '霜冠雪原',
    caption: '三座雪峰连绵耸立，踩下软绵绵的脚印，云海之上藏着星镜与极光。',
  },
  starlightLake: {
    id: 'starlightLake',
    num: '04',
    en: 'STARLIGHT BASIN',
    zh: '星湖古丘',
    caption: '星星落下去的宁静湖泊与青苔古碑山丘，夜里倒映着流星与弯月。',
  },
};

// Broad Macro-Region Centers for stable, non-flickering Zelda-style regional partitioning
const MACRO_CENTERS = {
  royalHills: ANCHORS.royalHills.clone().normalize(),
  kelvinGrove: ANCHORS.kelvinGrove.clone().lerp(ANCHORS.guardianPass, 0.36).normalize(),
  starlightLake: ANCHORS.starlightLake.clone().lerp(ANCHORS.ancientRidge, 0.42).normalize(),
};

function sNoise(x, y, z) {
  const n1 =
    Math.sin(x * 3.1 + y * 2.3) *
    Math.cos(y * 2.9 - z * 3.4) *
    Math.sin(z * 2.7 + x * 2.1);
  const n2 =
    Math.sin(x * 6.4 - z * 5.8 + 1.3) *
    Math.cos(y * 6.1 + x * 4.7 - 0.7) *
    0.5;
  const n3 = Math.cos(x * 11.2 + y * 9.8 + z * 10.5) * 0.22;
  return n1 + n2 + n3;
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function sampleTerrain(dir) {
  const x = dir.x;
  const y = dir.y;
  const z = dir.z;

  // 1. Expressive rolling hills & slopes across the globe
  const broadHills =
    0.95 * Math.sin(x * 4.2 + 0.4) * Math.cos(z * 3.8 - 0.3) +
    0.76 * Math.sin(y * 4.4 + x * 2.6) +
    0.58 * sNoise(x * 1.45, y * 1.45, z * 1.45);
  const mediumKnolls =
    0.42 * Math.sin(x * 8.2 - y * 6.0) * Math.cos(z * 7.4 + 0.7);

  let elev = 1.12 + broadHills * 0.58 + mediumKnolls * 0.36;

  // 2. Royal Hills
  const dRoyal = dir.distanceTo(ANCHORS.royalHills);
  const royalMask = 1 - smoothstep(0.16, 0.54, dRoyal);
  elev += royalMask * 0.95;

  // 3. Kelvin Grove Rolling Hills
  const dKelvin = dir.distanceTo(ANCHORS.kelvinGrove);
  const kelvinMask = 1 - smoothstep(0.22, 0.80, dKelvin);
  const kelvinHills =
    1.18 +
    0.72 * Math.sin(x * 8.2 + y * 6.4) * Math.cos(z * 7.2) +
    0.32 * Math.cos(y * 11.5 - z * 8.5);
  elev += kelvinMask * kelvinHills;

  // 4. Pine Slope
  const dPineSlope = dir.distanceTo(ANCHORS.pineSlope);
  const pineSlopeMask = 1 - smoothstep(0.12, 0.54, dPineSlope);
  elev += pineSlopeMask * 1.75;

  // 5. Guardian Pass
  const dGuard = dir.distanceTo(ANCHORS.guardianPass);
  const guardMask = 1 - smoothstep(0.14, 0.50, dGuard);
  elev += guardMask * 1.75;

  // 6. Ancient Scholar Ridge
  const dAncient = dir.distanceTo(ANCHORS.ancientRidge);
  const ancientMask = 1 - smoothstep(0.14, 0.50, dAncient);
  elev += ancientMask * 1.55;

  // 7. Majestic 3-Peak Frostcrown Snow Mountain Range
  const dSnowMain = dir.distanceTo(ANCHORS.snowMountain);
  const dSnowWest = dir.distanceTo(ANCHORS.snowWestPeak);
  const dSnowEast = dir.distanceTo(ANCHORS.snowEastRidge);

  const snowPeak1 = Math.pow(Math.max(0, 1 - dSnowMain / 0.58), 1.55) * 6.0;
  const snowPeak2 = Math.pow(Math.max(0, 1 - dSnowWest / 0.46), 1.65) * 4.35;
  const snowPeak3 = Math.pow(Math.max(0, 1 - dSnowEast / 0.42), 1.65) * 3.7;
  const minSnowDist = Math.min(dSnowMain, dSnowWest, dSnowEast);

  const ridgeDetail =
    (1 - smoothstep(0.10, 0.62, minSnowDist)) *
    (0.62 * Math.abs(sNoise(x * 4.2, y * 4.2, z * 4.2)));
  elev += Math.max(snowPeak1, snowPeak2, snowPeak3) + ridgeDetail;

  // Clamp dry-land hills strictly above water (ZERO random puddles!)
  elev = Math.max(0.52, elev);

  // 8. BRUSHLAND NATURAL GENTLE RIVER VALLEY & FLOODPLAIN TRANSITION!
  // Instead of an abrupt dug-out trench, gently ease surrounding hills down into a wide,
  // shallow riparian meadow valley BEFORE carving the soft sandy beach & shallow creek shelf!
  const rMetric = getRiverCenterMetric(dir);
  const widthVar = 0.018 * Math.sin(y * 5.2 + z * 4.1) + 0.010 * Math.cos(x * 6.4);
  const dLake = dir.distanceTo(ANCHORS.starlightLake);

  // Wide gentle valley floodplain easing hills smoothly down toward a soft +0.18 low bank
  const valleyBand = 1 - smoothstep(0.085, 0.275, rMetric);
  const lakeValley = 1 - smoothstep(0.18, 0.42, dLake);
  const floodplainMask = Math.max(valleyBand, lakeValley);
  if (floodplainMask > 0.001) {
    // Smoothly relax steep hills into low, organic, walkable grassy river meadows (+0.18 above base)
    const gentleShoreTarget = WATER_R - PLANET_BASE_R + 0.24 + 0.08 * sNoise(x * 8, y * 8, z * 8);
    elev = THREE.MathUtils.lerp(elev, gentleShoreTarget, smoothstep(0.0, 0.88, floodplainMask) * 0.86);
  }

  // Soft shallow creek channel & Starlight Lake shelf (gentle curved riverbed, never vertical cliffs!)
  const riverWidth = 0.132 + widthVar;
  const riverFactor = 1 - smoothstep(0.018, riverWidth, rMetric);

  const lakeRaw = 1 - smoothstep(0.12, 0.30, dLake);
  const lakeIsland = 1 - smoothstep(0.048, 0.098, dLake);
  const lakeFactor = Math.max(0, lakeRaw - lakeIsland * 1.2);

  // Round off the junction where the creek enters the lake.
  const overlap = Math.max(0, .17 - Math.abs(riverFactor - lakeFactor));
  const waterCarve = Math.min(1, Math.max(riverFactor, lakeFactor) + overlap * overlap / .68);
  if (waterCarve > 0.001) {
    // Smooth shallow sandbar shelf -> gentle riverbed (-0.68 below WATER_R)
    const targetBed = WATER_R - PLANET_BASE_R - 0.68;
    const shelfCurve = Math.pow(smoothstep(0.0, 0.92, waterCarve), 1.35);
    elev = THREE.MathUtils.lerp(elev, targetBed, shelfCurve);
  }

  // Keep the pavilion pad level but ease its skirt continuously into the lake.
  if (dLake < .133) {
    const pad = WATER_R - PLANET_BASE_R + .44;
    elev = THREE.MathUtils.lerp(pad, elev, smoothstep(.057, .133, dLake));
  }

  // Compress the slope around the waterline without raising the channel floor.
  // Low-frequency coves alternate grassy points and exposed shoals.
  if (floodplainMask > 0) {
    const h = PLANET_BASE_R + elev - WATER_R;
    const margin = 1 - smoothstep(.085, .54, Math.abs(h));
    const cove = sNoise(x * 3.2, y * 3.2, z * 3.2);
    const islandSafe = smoothstep(.06, .095, dLake);
    elev += margin * floodplainMask * islandSafe * (.062 * cove - .39 * h);
  }

  const court=grading(dir);
  if(court)elev+=(court.r-PLANET_BASE_R-elev)*court.mask;
  const airfield = pad(dir);
  if (airfield) elev += (airfield.r - PLANET_BASE_R - elev) * airfield.mask;
  const radius = PLANET_BASE_R + elev;

  const snowZone = 1 - smoothstep(0.24, 0.62, minSnowDist);
  const snowFactor = airfield ? 0 : smoothstep(2.25, 3.25, elev) * Math.max(snowZone, 0.55);

  return {
    radius,
    elev,
    airfield,
    snowFactor,
    riverFactor,
    lakeFactor,
    kelvinFactor: kelvinMask,
    royalFactor: royalMask,
    ancientFactor: ancientMask,
    guardFactor: guardMask,
    pineSlopeFactor: pineSlopeMask,
    isWater: radius < WATER_R + 0.05,
  };
}

export function getTerrainRadius(dir) {
  return sampleTerrain(dir).radius;
}

export function getSurfaceRadius(dir) {
  return Math.max(sampleTerrain(dir).radius, WATER_R);
}

/**
 * Clean 4-Macro-Region terrain classification (Zelda-style broad provinces — NEVER flickers on narrow creek banks!).
 */
export function getBiomeAt(dir) {
  const s = sampleTerrain(dir);
  // 1. High alpine snow highlands (clear visual snow boundary)
  if (
    s.snowFactor > 0.34 ||
    dir.distanceTo(ANCHORS.snowMountain) < 0.56 ||
    dir.distanceTo(ANCHORS.snowWestPeak) < 0.44 ||
    dir.distanceTo(ANCHORS.snowEastRidge) < 0.40
  ) {
    return BIOMES.snowMountain;
  }

  // 2. Clean broad Voronoi split across the 3 expansive green/hill/lake provinces
  const dRoyal = dir.distanceTo(MACRO_CENTERS.royalHills) * 0.96;
  const dKelvin = dir.distanceTo(MACRO_CENTERS.kelvinGrove);
  const dStarlight = dir.distanceTo(MACRO_CENTERS.starlightLake);

  if (dKelvin <= dRoyal && dKelvin <= dStarlight) return BIOMES.kelvinGrove;
  if (dStarlight <= dRoyal && dStarlight <= dKelvin) return BIOMES.starlightLake;
  return BIOMES.royalHills;
}

// *The Little Prince* Dreamy Picture-Book Pastel Sky Keyframes
const SKY_KEYS = [
  {
    t: 0.0,
    top: new THREE.Color('#0c1330'),
    mid: new THREE.Color('#19224d'),
    horizon: new THREE.Color('#342d5e'),
    atmo: new THREE.Color('#80a5e8'),
    sunCol: new THREE.Color('#9abaff'),
    sunInt: 0.34,
    hemiSky: new THREE.Color('#6a7cc2'),
    hemiGnd: new THREE.Color('#2c2a4d'),
    hemiInt: 0.52,
    starAlpha: 0.98,
    nightFactor: 1.0,
    waterShallow: new THREE.Color('#479cb5'),
    waterDeep: new THREE.Color('#234c6e'),
    grassSun: new THREE.Color('#95b2eb'),
    grassShadow: new THREE.Color('#404670'),
  },
  {
    t: 0.24, // Dawn — Apricot & Lavender Watercolor Mist
    top: new THREE.Color('#648bc9'),
    mid: new THREE.Color('#d4a3be'),
    horizon: new THREE.Color('#ffd4b0'),
    atmo: new THREE.Color('#ffe0c2'),
    sunCol: new THREE.Color('#ffd9ad'),
    sunInt: 1.36,
    hemiSky: new THREE.Color('#ffebd6'),
    hemiGnd: new THREE.Color('#94849e'),
    hemiInt: 0.96,
    starAlpha: 0.32,
    nightFactor: 0.42,
    waterShallow: new THREE.Color('#91d6d4'),
    waterDeep: new THREE.Color('#4a8fad'),
    grassSun: new THREE.Color('#ffe4c4'),
    grassShadow: new THREE.Color('#7a789c'),
  },
  {
    t: 0.46, // Storybook Day — Brushland Warm Pastel Sun + Cool Slate-Lavender Shadows
    top: new THREE.Color('#69b3eb'),
    mid: new THREE.Color('#b0defa'),
    horizon: new THREE.Color('#fff5e0'),
    atmo: new THREE.Color('#ffecc9'),
    sunCol: new THREE.Color('#fff8e3'),
    sunInt: 1.62,
    hemiSky: new THREE.Color('#fffdf2'),
    hemiGnd: new THREE.Color('#9cb89f'),
    hemiInt: 1.12,
    starAlpha: 0.0,
    nightFactor: 0.0,
    waterShallow: new THREE.Color('#8cded8'),
    waterDeep: new THREE.Color('#4592ad'),
    grassSun: new THREE.Color('#fff8e3'),
    grassShadow: new THREE.Color('#7d94a8'),
  },
  {
    t: 0.65, // Golden Fairytale Afternoon
    top: new THREE.Color('#6ba6de'),
    mid: new THREE.Color('#bdd9f2'),
    horizon: new THREE.Color('#ffebd0'),
    atmo: new THREE.Color('#ffe7c2'),
    sunCol: new THREE.Color('#ffe8b8'),
    sunInt: 1.54,
    hemiSky: new THREE.Color('#fff4db'),
    hemiGnd: new THREE.Color('#9e9b86'),
    hemiInt: 1.04,
    starAlpha: 0.05,
    nightFactor: 0.12,
    waterShallow: new THREE.Color('#8ad6d0'),
    waterDeep: new THREE.Color('#458ca6'),
    grassSun: new THREE.Color('#ffefc9'),
    grassShadow: new THREE.Color('#7e8ba3'),
  },
  {
    t: 0.77, // *Little Prince* Rose-Gold & Peach Sunset
    top: new THREE.Color('#3e4785'),
    mid: new THREE.Color('#d97d8e'),
    horizon: new THREE.Color('#ffc17d'),
    atmo: new THREE.Color('#ffca96'),
    sunCol: new THREE.Color('#ffb570'),
    sunInt: 1.28,
    hemiSky: new THREE.Color('#ffd4b0'),
    hemiGnd: new THREE.Color('#785e7d'),
    hemiInt: 0.88,
    starAlpha: 0.48,
    nightFactor: 0.68,
    waterShallow: new THREE.Color('#8ec2cc'),
    waterDeep: new THREE.Color('#436e91'),
    grassSun: new THREE.Color('#ffd1a6'),
    grassShadow: new THREE.Color('#69608c'),
  },
  {
    t: 0.90, // Velvet Twilight
    top: new THREE.Color('#131b42'),
    mid: new THREE.Color('#272c61'),
    horizon: new THREE.Color('#543e70'),
    atmo: new THREE.Color('#879ede'),
    sunCol: new THREE.Color('#a0bcf7'),
    sunInt: 0.40,
    hemiSky: new THREE.Color('#7384c2'),
    hemiGnd: new THREE.Color('#333154'),
    hemiInt: 0.56,
    starAlpha: 0.90,
    nightFactor: 0.95,
    waterShallow: new THREE.Color('#529bb5'),
    waterDeep: new THREE.Color('#28557d'),
    grassSun: new THREE.Color('#9cb5eb'),
    grassShadow: new THREE.Color('#464c78'),
  },
  {
    t: 1.0,
    top: new THREE.Color('#0c1330'),
    mid: new THREE.Color('#19224d'),
    horizon: new THREE.Color('#342d5e'),
    atmo: new THREE.Color('#80a5e8'),
    sunCol: new THREE.Color('#9abaff'),
    sunInt: 0.34,
    hemiSky: new THREE.Color('#6a7cc2'),
    hemiGnd: new THREE.Color('#2c2a4d'),
    hemiInt: 0.52,
    starAlpha: 0.98,
    nightFactor: 1.0,
    waterShallow: new THREE.Color('#479cb5'),
    waterDeep: new THREE.Color('#234c6e'),
    grassSun: new THREE.Color('#95b2eb'),
    grassShadow: new THREE.Color('#404670'),
  },
];

// Time, zenith, sky, horizon, key, sky bounce, ground bounce, haze, key/fill energy.
// Tuned to *SEASON: A letter to the future* — hazy butter-gold days, dusty rose-violet sunsets, luminous indigo nights!
const printKeys = [
  [0,    0x161f42,0x30416a,0x676b8e,0xa6c8ff,0x8ea2dc,0x615984,0x42517d, .62,.84],
  [.19,  0x464e78,0xb491a6,0xf8c4a0,0xffc29d,0xbebae2,0x846a8e,0xbfa0b2, .82,.94],
  [.27,  0x5f92b4,0xe8bfa8,0xfde8bf,0xffcb8c,0xbec6ee,0x8e7999,0xe4c2b2, 1.88,1.02],
  [.44,  0x4284ae,0x8bc2d0,0xf9f1d6,0xffe8bc,0xb4c6ec,0x8783a6,0xb4cfd0, 2.02,1.00],
  [.61,  0x4d89b0,0xa0cad2,0xfbe5b6,0xffd798,0xb4c0e8,0x8a7d9c,0xc4cfc8, 2.05,1.00],
  [.73,  0x5b588e,0xe89984,0xfbd48c,0xffa962,0xb4a9e6,0x845e84,0xe2a294, 2.18,.96],
  [.81,  0x30315e,0x8d5b7c,0xe6917d,0xb4bff6,0x9b9ad4,0x685482,0x9a6788, .70,.88],
  [.92,  0x1a234a,0x384976,0x736b92,0xa2c8ff,0x869cd8,0x655a84,0x485684, .64,.85],
];
printKeys.push([1, ...printKeys[0].slice(1)]);
const swatches = printKeys.map(row => row.slice(1,8).map(hex => new THREE.Color(hex)));
const rainGrey = new THREE.Color('#91a9b8');
const grey = new THREE.Color();

function applyPrintPalette(p, t, rain) {
  t = ((t % 1) + 1) % 1;
  const i = printKeys.findIndex(k => k[0] > t) - 1;
  const a = printKeys[i], b = printKeys[i+1];
  const f = THREE.MathUtils.smoothstep(t, a[0], b[0]);
  const colors = [p.top, p.mid, p.horizon, p.sunCol, p.hemiSky, p.hemiGnd, wash.uMist.value];
  colors.forEach((c,j) => c.lerpColors(swatches[i][j],swatches[i+1][j],f));
  p.sunInt = THREE.MathUtils.lerp(a[8],b[8],f);
  p.hemiInt = THREE.MathUtils.lerp(a[9],b[9],f);
  grey.copy(rainGrey).multiplyScalar(1 - .78*p.nightFactor);
  for (const c of [p.top,p.mid,p.horizon,wash.uMist.value]) c.lerp(grey, .74*rain);
}

function sampleDayPalette(cycleT) {
  const t = ((cycleT % 1) + 1) % 1;
  let a = SKY_KEYS[0];
  let b = SKY_KEYS[1];
  for (let i = 0; i < SKY_KEYS.length - 1; i++) {
    if (t >= SKY_KEYS[i].t && t <= SKY_KEYS[i + 1].t) {
      a = SKY_KEYS[i];
      b = SKY_KEYS[i + 1];
      break;
    }
  }
  const span = Math.max(0.0001, b.t - a.t);
  const f = (t - a.t) / span;
  const s = f * f * (3 - 2 * f);

  return {
    top: a.top.clone().lerp(b.top, s),
    mid: a.mid.clone().lerp(b.mid, s),
    horizon: a.horizon.clone().lerp(b.horizon, s),
    atmo: a.atmo.clone().lerp(b.atmo, s),
    sunCol: a.sunCol.clone().lerp(b.sunCol, s),
    sunInt: THREE.MathUtils.lerp(a.sunInt, b.sunInt, s),
    hemiSky: a.hemiSky.clone().lerp(b.hemiSky, s),
    hemiGnd: a.hemiGnd.clone().lerp(b.hemiGnd, s),
    hemiInt: THREE.MathUtils.lerp(a.hemiInt, b.hemiInt, s),
    starAlpha: THREE.MathUtils.lerp(a.starAlpha, b.starAlpha, s),
    nightFactor: THREE.MathUtils.lerp(a.nightFactor, b.nightFactor, s),
    waterShallow: a.waterShallow.clone().lerp(b.waterShallow, s),
    waterDeep: a.waterDeep.clone().lerp(b.waterDeep, s),
    grassSun: a.grassSun.clone().lerp(b.grassSun, s),
    grassShadow: a.grassShadow.clone().lerp(b.grassShadow, s),
  };
}

export function getDayLightingState(cycleT) {
  const p = sampleDayPalette(cycleT);
  const orbitAngle = (cycleT - 0.25) * Math.PI * 2;
  const cosA = Math.cos(orbitAngle);
  const sinA = Math.sin(orbitAngle);
  const keyDir = new THREE.Vector3(cosA, sinA * 0.72, -sinA * 0.69).normalize();
  if (sinA < -0.12) keyDir.negate();
  return {
    lightDir: keyDir,
    grassSun: p.grassSun,
    grassShadow: p.grassShadow,
    nightFactor: p.nightFactor,
  };
}

export function getNightFactor(cycleT) {
  return sampleDayPalette(cycleT).nightFactor;
}

export function getTimePhaseInfo(cycleT) {
  const t = ((cycleT % 1) + 1) % 1;
  const totalMins = Math.floor(t * 24 * 60);
  const hh = String(Math.floor(totalMins / 60)).padStart(2, '0');
  const mm = String(totalMins % 60).padStart(2, '0');
  if (t >= 0.20 && t < 0.34) return { id: 'dawn', icon: '🌅', label: '晨曦', timeStr: `${hh}:${mm}` };
  if (t >= 0.34 && t < 0.70) return { id: 'day', icon: '☀️', label: '白昼', timeStr: `${hh}:${mm}` };
  if (t >= 0.70 && t < 0.84) return { id: 'sunset', icon: '🌇', label: '黄昏', timeStr: `${hh}:${mm}` };
  return { id: 'night', icon: '🌙', label: '星夜', timeStr: `${hh}:${mm}` };
}

/**
 * Builds the Indie-Studio Hand-Painted GLSL Water Sphere with:
 * - Luminous watercolor depth gradient (bright turquoise shallows -> rich cerulean center)
 * - Crisp animated white shoreline foam wrapping all riverbanks & the Starlight Lake island!
 * - Flowing painterly stream lines & sparkling sun/moon specular glints!
 */
function buildHandPaintedWater(scene, terrain) {
  // Reuse the bank triangles, keeping signed depths even on the dry vertices.
  // This keeps the zero-depth contour on the same edge as the visible shoreline.
  const waterGeo = new THREE.BufferGeometry();
  const ground = terrain.attributes.position;
  const indices = terrain.index.array;
  const ids = new Map();
  const positions = [], depths = [], faces = [];
  const dir = new THREE.Vector3();
  const depth = new Float32Array(ground.count);
  for (let i = 0; i < ground.count; i++) {
    depth[i] = WATER_R - dir.fromBufferAttribute(ground, i).length();
  }
  for (let i = 0; i < indices.length; i += 3) {
    if (depth[indices[i]] < 0 && depth[indices[i+1]] < 0 && depth[indices[i+2]] < 0) continue;
    for (let j = i; j < i+3; j++) {
      const id = indices[j];
      if (!ids.has(id)) {
        ids.set(id, depths.length);
        depths.push(depth[id] / .85);
        dir.fromBufferAttribute(ground,id).setLength(WATER_R);
        positions.push(dir.x, dir.y, dir.z);
      }
      faces.push(ids.get(id));
    }
  }
  waterGeo.setIndex(faces);
  waterGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  waterGeo.setAttribute('aDepth', new THREE.Float32BufferAttribute(depths, 1));

  const ripples = Array.from({ length: 8 }, () => new THREE.Vector4(0,0,0,-10));
  let nextRipple = 0;
  function stepInWater(up, side, time) {
    const p = up.clone().multiplyScalar(WATER_R).add(side);
    ripples[nextRipple].set(p.x,p.y,p.z,time);
    nextRipple = (nextRipple+1) % ripples.length;
  }
  const waterUniforms = {
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights),
    uSteps: { value: ripples },
    ...wash,
    uTime: { value: 0 },
    uShallowCol: { value: new THREE.Color('#8cebe6') },
    uDeepCol: { value: new THREE.Color('#339ac4') },
    uFoamCol: { value: new THREE.Color('#f7fdff') },
    uLightDir: { value: new THREE.Vector3(0.4, 0.85, -0.3).normalize() },
    uNightFactor: { value: 0.0 },
    uMagmaGlow: { value: 0.0 },
    uMagmaCenter: { value: new THREE.Vector3(0.32, 0.82, 0.45).normalize() },
  };

  const waterMat = new THREE.ShaderMaterial({
    uniforms: waterUniforms,
    lights: true,
    transparent: true,
    vertexShader: `
      #include <shadowmap_pars_vertex>
      attribute float aDepth;
      varying float vDepth;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      varying vec3 vDir;
      void main() {
        vDepth = aDepth;

        vDir = normalize(position);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = vDir;
        #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
          vDirectionalShadowCoord[0] = directionalShadowMatrix[0] * vec4(wp.xyz+vDir*.035,1.);
        #endif
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      #include <common>
      #include <packing>
      #include <shadowmap_pars_fragment>
      ${washGLSL}
      uniform float uTime;
      uniform vec3 uShallowCol;
      uniform vec3 uDeepCol;
      uniform vec3 uFoamCol;
      uniform vec3 uLightDir;
      uniform float uNightFactor;
      uniform vec4 uSteps[8];
      uniform float uMagmaGlow;
      uniform vec3 uMagmaCenter;

      varying float vDepth;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      varying vec3 vDir;

      // Fast smooth organic 2D hash-value noise for Brushland broken brush-dab foam & sparkles
      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }

      void main() {
        float d = clamp(vDepth, 0.0, 1.0);
        // Seamless world-space coordinates, including the far side of the globe.
        float vFlow = dot(vDir,vec3(.52,1.4,-.84)) + .11*sin(vDir.z*8.);

        // 1. Brushland Watercolor Depth Wash: translucent sandy-aqua shallows -> muted sage-cerulean deep
        vec3 baseCol = mix(uShallowCol, uDeepCol, smoothstep(0.08, 0.72, d));
        if (uPaint) {
          baseCol = mix(vec3(.14,.53,.39),vec3(.026,.26,.32),smoothstep(.08,.75,d));
          baseCol = mix(baseCol,uDeepCol,.12);
        }

        // 1b. Geothermal Magma Riverbed Glow (for the "流水蒸肉" random event — faint glowing red-orange cracks beneath the creek!)
        if (uMagmaGlow > 0.01) {
          float distToHotZone = distance(normalize(vDir), normalize(uMagmaCenter));
          float zoneMask = 1.0 - smoothstep(0.18, 0.58, distToHotZone);
          float crackNoise = vnoise(vec2(vFlow * 20.0, (vDir.x * 26.0 + vDir.z * 24.0)));
          float vein = smoothstep(0.42, 0.82, crackNoise);
          float pulse = 0.78 + 0.22 * sin(uTime * 2.4 + vFlow * 8.0);
          float heat = uMagmaGlow * zoneMask * smoothstep(0.12, 0.72, d) * pulse;
          vec3 magmaCol = mix(vec3(0.85, 0.22, 0.12), vec3(1.0, 0.56, 0.20), vein);
          baseCol = mix(baseCol, magmaCol, heat * (0.42 + vein * 0.36));
        }

        // 2. Subtle woven canvas & broad painterly water ripple wash
        vec2 uvStream = vec2(vFlow * 25.0 - uTime * .58, (vDir.x * 95.0 - vDir.y * 45.0 - vDir.z * 61.0));
        float nBroad = vnoise(uvStream * 0.45);
        float nFine = vnoise(uvStream * 1.85 + vec2(uTime * 0.35, -uTime * 0.2));
        float canvasWeave = sin(vDir.x * 180.0) * sin(vDir.z * 180.0) * 0.025;
        baseCol += (nBroad - 0.5) * 0.055 + canvasWeave*.46;

        // 3. Delicate longitudinal painted current streaks flowing downstream!
        float streak = smoothstep(0.64, 0.90, vnoise(vec2(vFlow * 14.0 - uTime * 1.35, uvStream.y * 1.6)));
        baseCol = mix(baseCol, uFoamCol, streak * 0.053 * smoothstep(0.16, 0.50, d));

        // 4. BRUSHLAND SIGNATURE: Discontinuous, broken horizontal brush-dab foam & stippled shoreline dots!
        //    (Never a rigid solid continuous outline!)
        float dabBreakup = vnoise(vec2(vFlow * 34.0 - uTime * 0.75, uvStream.y * 2.4));
        float dotSpecks = smoothstep(0.68, 0.88, vnoise(vec2(vFlow * 64.0 - uTime * 1.05, uvStream.y * 4.5)));
        float wobble = (dabBreakup - 0.5) * 0.065;

        float bank = d + wobble;
        float shoreBand = 1. - smoothstep(.014,.045,abs(bank-.075));
        float brokenDabs = shoreBand * smoothstep(.34,.67,dabBreakup);
        float shoreDots = smoothstep(.08,.19,d) * (1.-smoothstep(.19,.28,d))*dotSpecks;
        float foam = brokenDabs*.48 + shoreDots*.42;
        vec3 col = mix(baseCol, uFoamCol, foam * (1.0 - uNightFactor * 0.38));

        // 5. Crisp tiny sunlit / moonlit white specular sparkle flecks + dreamy nighttime star-reflections!
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        vec3 halfVec = normalize(normalize(uLightDir) + viewDir);
        float specMask = pow(max(0.0, dot(vNormalW, halfVec)), 28.0);
        float twinkle = smoothstep(0.74, 0.93, nFine) * smoothstep(0.42, 0.84, sin(uTime * 3.2 + uvStream.x * 3.1));
        float causticRibbon = smoothstep(0.58, 0.86, vnoise(uvStream * 1.25 + vec2(-uTime * 0.45, uTime * 0.28))) * (1.0 - uNightFactor * 0.7) * smoothstep(0.18, 0.60, d);
        float starReflect = uNightFactor * smoothstep(0.84, 0.97, vnoise(vec2(vDir.x * 95.0, vDir.z * 95.0) + vec2(uTime * 0.18, -uTime * 0.14))) * smoothstep(0.22, 0.65, d);
        col += vec3(1.0, 0.98, 0.90) * (specMask * 0.36 + twinkle * (0.30 + specMask * 0.85) + causticRibbon * 0.10);
        col += vec3(1.0, 0.93, 0.72) * starReflect * 0.68;

        // 6. Soft hazy sky reflection on grazing angles
        float fresnel = pow(1.0 - max(0.0, dot(vNormalW, viewDir)), 2.6);
        col = mix(col, uFoamCol, fresnel * 0.20);

        // 7. Brushland ultra-natural translucent shallow shelf fade (reveals wet golden sand gently!)
        float alpha = mix(.025,.83,smoothstep(.0,.52,d));
        alpha = max(alpha, foam);

        if (uPaint) {
          float facing = smoothstep(-.04,.25,dot(vNormalW,uKey));
          float beam = sunlight(vWorldPos)*facing;
          #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
            DirectionalLightShadow sh = directionalLightShadows[0];
            beam *= getShadow(directionalShadowMap[0],sh.shadowMapSize,sh.shadowIntensity,
                               sh.shadowBias,sh.shadowRadius,vDirectionalShadowCoord[0]);
          #endif
          col *= vec3(.27,.46,.64) * (1.-.57*uNightFactor) + .35*beam*uKeyColor;
          col = mix(col,uMist,.07 + .20*fresnel + .14*uRain);
          col += uKeyColor*beam*smoothstep(.35,.58,specMask)*smoothstep(.57,.75,nFine)*.56;
          col += vec3(.21,.33,.30)*beam*smoothstep(.78,.89,nFine)*smoothstep(.56,.79,nBroad);
          col = distanceWash(col,vWorldPos);
        }
        // Short paired wave fronts, left behind in world space by each footfall.
        float wake = 0.;
        for (int i=0; i<8; ++i) {
          float age = (uTime-uSteps[i].w)/.92;
          if (age < 0. || age >= 1.) continue;
          float r = distance(vWorldPos,uSteps[i].xyz) + wobble*.65;
          float front = r - (.12 + .97*age);
          float ring = 1.-smoothstep(.009,.048,abs(front));
          ring += .44 * (1.-smoothstep(.006,.032,abs(front+.17)));
          wake = max(wake,ring*(1.-smoothstep(.18,1.,age))*(.42+.58*dabBreakup));
        }
        if (uPaint) {
          // A meniscus hugs the character even after the last footfall fades.
          float foot = min(distance(vWorldPos,uFootA),distance(vWorldPos,uFootB));
          float edge = abs(foot - length(vec2(d*.85,.47+wobble)));
          wake = max(wake,(1.-smoothstep(.008,.038,edge))*(.22+.25*dabBreakup));
        }
        wake *= smoothstep(.0,.10,d);
        col = mix(col,vec3(.78,.99,.91),wake*(.82-.42*uNightFactor));
        alpha = max(alpha,wake);
        gl_FragColor = vec4(col, alpha);
        if (uPaint) {
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      }
    `,
  });

  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.receiveShadow = true;
  scene.add(waterMesh);
  return { waterMesh, waterUniforms, stepInWater };
}

/**
 * Builds vivid, dreamy Nighttime Shooting Stars (流星) streaking across the starry sky!
 */
function buildShootingStars(scene) {
  const group = new THREE.Group();
  const meteors = [];
  const count = 8;

  // Tapered glowing meteor streak (tail pointing -X, bright head at +X)
  const streakGeo = new THREE.ConeGeometry(0.58, 24.0, 8);
  streakGeo.rotateZ(-Math.PI / 2);
  const headTex = createGlowSpriteTexture('#ffffff', '#fff2b8', '#8ad2ff');

  for (let i = 0; i < count; i++) {
    const holder = new THREE.Group();
    const tailMat = new THREE.MeshBasicMaterial({
      color: 0xfff5d4,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const tailMesh = new THREE.Mesh(streakGeo, tailMat);
    holder.add(tailMesh);

    const headSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: headTex,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    headSprite.scale.setScalar(5.5);
    headSprite.position.set(11.5, 0, 0);
    holder.add(headSprite);

    holder.visible = false;
    group.add(holder);

    meteors.push({
      holder,
      tailMat,
      headMat: headSprite.material,
      active: false,
      age: 0,
      duration: 1.5,
      cooldown: 0.4 + i * 0.65,
      startPos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
    });
  }
  scene.add(group);

  return {
    update(dt, nightFactor, onSpawn = null) {
      const canSpawn = nightFactor > 0.52;
      for (const m of meteors) {
        if (!m.active) {
          if (!canSpawn) continue;
          m.cooldown -= dt;
          if (m.cooldown <= 0) {
            // Spawn gracefully across the starry upper sky dome so streaks are easy to spot!
            const theta = (Math.random() - 0.5) * Math.PI * 2.0;
            const elev = 0.25 + Math.random() * 0.62;
            const r = 148;
            const hRad = r * Math.cos(elev);
            m.startPos.set(Math.sin(theta) * hRad, Math.sin(elev) * r + 18, -Math.cos(theta) * hRad);

            const radial = m.startPos.clone().normalize();
            const tang = new THREE.Vector3(Math.random() - 0.5, -0.48 - Math.random() * 0.32, Math.random() - 0.5);
            tang.sub(radial.clone().multiplyScalar(tang.dot(radial))).normalize();
            m.vel.copy(tang).multiplyScalar(68 + Math.random() * 34);

            m.active = true;
            m.age = 0;
            m.duration = 1.25 + Math.random() * 0.7;
            m.holder.visible = true;
            if (onSpawn) onSpawn();
          }
          continue;
        }

        m.age += dt;
        const t = m.age / m.duration;
        if (t >= 1) {
          m.active = false;
          m.holder.visible = false;
          m.cooldown = 1.4 + Math.random() * 2.8;
          continue;
        }

        const pos = m.startPos.clone().addScaledVector(m.vel, m.age);
        m.holder.position.copy(pos);
        const dir = m.vel.clone().normalize();
        m.holder.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir);

        const alpha = Math.sin(t * Math.PI) * nightFactor;
        m.tailMat.opacity = alpha * 0.92;
        m.headMat.opacity = alpha * 0.98;
        m.holder.scale.set(0.75 + alpha * 0.55, 0.85, 0.85);
      }
    },
  };
}

const _colRoyalGrass = new THREE.Color('#6ca858');
const _colDeepGrass = new THREE.Color('#4a8048');
const _colHillLight = new THREE.Color('#92bf63');
const _colKelvinHill = new THREE.Color('#d4b862');
const _colKelvinMeadow = new THREE.Color('#95ba60');
const _colAncientSage = new THREE.Color('#6c8f70');
const _colMossBank = new THREE.Color('#809e62');

/**
 * Exact painted meadow color at `dir` so Blender grass clump roots melt 100% seamlessly
 * into the watercolor terrain floor (zero plastic seam!).
 */
export function getMeadowGroundColor(s, dir, target = new THREE.Color()) {
  const paintVar = 0.5 + 0.5 * sNoise(dir.x * 7.5, dir.y * 7.5, dir.z * 7.5);
  const hillSun = smoothstep(0.95, 2.5, s.elev);
  target.copy(_colRoyalGrass).lerp(_colDeepGrass, paintVar * 0.36);
  target.lerp(_colHillLight, hillSun * 0.32);

  if (s.kelvinFactor > 0.01) {
    const kCol = _colKelvinMeadow.clone().lerp(_colKelvinHill, 0.42 + paintVar * 0.45);
    target.lerp(kCol, smoothstep(0.05, 0.72, s.kelvinFactor));
  }
  if (s.ancientFactor > 0.01) {
    target.lerp(_colAncientSage, smoothstep(0.1, 0.7, s.ancientFactor) * 0.7);
  }
  const bankDist = s.radius - WATER_R;
  if (bankDist < 0.72) {
    const mossMix = 1 - smoothstep(0.24, 0.72, bankDist);
    target.lerp(_colMossBank, mossMix * 0.52);
  }
  return target;
}

export function buildPlanet(scene, styleManager, lights) {
  // Weld shared vertices before displacement. Preserve UV seams for the paper texture.
  const shell = new THREE.IcosahedronGeometry(1, 80);
  const geo = mergeVertices(shell);
  shell.dispose();
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  const dir = new THREE.Vector3();
  const c = new THREE.Color();

  // Totoro × Brushland lush muted gouache meadow & mountain base wash
  const colRoyalGrass = new THREE.Color('#6ca858');
  const colDeepGrass = new THREE.Color('#4a8048');
  const colHillLight = new THREE.Color('#92bf63');
  const colKelvinHill = new THREE.Color('#d4b862');
  const colKelvinMeadow = new THREE.Color('#95ba60');
  const colSandBank = new THREE.Color('#ebc384');
  const colWetSand = new THREE.Color('#a4885f');
  const colMossBank = new THREE.Color('#809e62');
  const colRiverBed = new THREE.Color('#6d9c89');
  const colRockSlate = new THREE.Color('#9e9ca8');
  const colSnowWarm = new THREE.Color('#fffdf9');
  const colSnowShadow = new THREE.Color('#dde8f6');
  const colAncientSage = new THREE.Color('#6c8f70');
  const colDirtPath = new THREE.Color('#e6d4b0');
  const colPathEdge = new THREE.Color('#c8be96');

  for (let i = 0; i < pos.count; i++) {
    dir.fromBufferAttribute(pos, i).normalize();
    const s = sampleTerrain(dir);

    pos.setXYZ(i, dir.x * s.radius, dir.y * s.radius, dir.z * s.radius);
    const paintVar = 0.5 + 0.5 * sNoise(dir.x * 7.5, dir.y * 7.5, dir.z * 7.5);

    const hillSun = smoothstep(0.95, 2.5, s.elev);
    c.copy(colRoyalGrass).lerp(colDeepGrass, paintVar * 0.36);
    c.lerp(colHillLight, hillSun * 0.32);

    if (s.kelvinFactor > 0.01) {
      const kCol = colKelvinMeadow.clone().lerp(colKelvinHill, 0.42 + paintVar * 0.45);
      c.lerp(kCol, smoothstep(0.05, 0.72, s.kelvinFactor));
    }

    if (s.ancientFactor > 0.01) {
      c.lerp(colAncientSage, smoothstep(0.1, 0.7, s.ancientFactor) * 0.7);
    }

    const rockFactor = smoothstep(1.95, 2.85, s.elev) * (1 - s.snowFactor * 0.85);
    if (rockFactor > 0.01) {
      c.lerp(colRockSlate, rockFactor * 0.84);
    }

    if (s.snowFactor > 0.01) {
      const snowCol = colSnowWarm.clone().lerp(colSnowShadow, paintVar * 0.32);
      c.lerp(snowCol, s.snowFactor);
    }

    // Paint warm golden-cream dirt / stone paths & house courtyards clearly onto the meadow!
    const pathF = getPathFactor(dir);
    if (pathF > 0.02 && s.snowFactor < 0.45 && s.radius > WATER_R + 0.16) {
      const pCol = colPathEdge.clone().lerp(colDirtPath, smoothstep(0.15, 0.75, pathF));
      c.lerp(pCol, smoothstep(0.05, 0.72, pathF) * 0.90);
    }

    const bankDist = s.radius - WATER_R;
    if (bankDist < .58) {
      const beach = sNoise(dir.x*5.7, dir.y*5.7, dir.z*5.7);
      const edge = bankDist + beach*.065;
      c.lerp(colMossBank, (1-smoothstep(.14,.58,edge))*.85);
      c.lerp(colSandBank, (1-smoothstep(.035,.235,edge))*.95);
      c.lerp(colWetSand, (1-smoothstep(-.01,.064,bankDist))*.86);
      c.lerp(colRiverBed, smoothstep(.025,.4,-bankDist)*.88);
    }


    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const { toonMat, stdMat } = styleManager.createMaterial({
    color: 0xffffff,
    vertexColors: true,
    useGrain: true,
    grainRepeat: true,
    ground: true,
    waterRadius: WATER_R,
    roughness: 0.92,
    metalness: 0.0,
    rimStrength: 0.16,
    rimColor: 0xfff8e8,
  });


  const planetMesh = new THREE.Mesh(geo, toonMat);
  planetMesh.receiveShadow = true;
  planetMesh.castShadow = false;
  styleManager.registerMesh(planetMesh, toonMat, stdMat);
  scene.add(planetMesh);
  dressBanks(scene, styleManager, geo, WATER_R, sampleTerrain, ANCHORS.starlightLake);

  // Hand-painted GLSL water sphere with flowing currents & white shoreline foam!
  const { waterMesh, waterUniforms, stepInWater } = buildHandPaintedWater(scene, geo);

  // Atmospheric halo
  const atmoUniforms = { uColor: { value: new THREE.Color('#d2f0ff') } };
  const atmoGeo = new THREE.SphereGeometry(PLANET_BASE_R + 8.8, 32, 32);
  const atmoMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    uniforms: atmoUniforms,
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        float rim = pow(max(0.0, 1.0 - abs(dot(vNormal, vViewDir))), 2.7);
        gl_FragColor = vec4(uColor, rim * 0.36);
      }
    `,
  });
  const halo = new THREE.Mesh(atmoGeo, atmoMat);
  scene.add(halo);

  // Sky dome
  const skyUniforms = {
    ...wash,
    uTop: { value: new THREE.Color('#5ba9eb') },
    uMid: { value: new THREE.Color('#a0d8fa') },
    uHorizon: { value: new THREE.Color('#eef7ff') },
    uSunDir: { value: new THREE.Vector3(0.4, 0.75, -0.5).normalize() },
  };
  const skyGeo = new THREE.SphereGeometry(280, 32, 24);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: skyUniforms,
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform bool uPaint;
      uniform float uRain, uCloudTime;
      uniform vec3 uTop;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uSunDir;
      varying vec3 vDir;
      void main() {
        float elev = abs(vDir.y);
        if (uPaint) {
          // Anchor the sky to the local horizon, including the far side of the planet.
          vec3 ray = normalize(vDir*280.0 - cameraPosition);
          float radius = max(33.,length(cameraPosition));
          float dip = sqrt(max(0.,1.-1089./(radius*radius)));
          float h = dot(ray,normalize(cameraPosition)) + dip;
          float farView = smoothstep(49.,72.,radius);
          h = mix(h, .48 + .7*ray.y, farView);
          vec3 sky = mix(uHorizon,uMid,smoothstep(-.16,.17,h));
          sky = mix(sky,uTop,smoothstep(.09,.58,h));
          // Narrow broken banks of light on the horizon.
          vec3 p = ray*13.;
          float drift = .06*uCloudTime;
          float curl = sin(p.x+drift+sin(p.y)) + sin(p.z*1.7-drift)*.66
                     + .27*cos(3.1*p.x+p.y+drift);
          float brush = sin(112.*h+curl*1.6) + .55*cos(237.*h+2.*curl);
          float banks = curl + .34*brush - 34.*abs(h-.14+.009*curl);
          sky = mix(sky,uHorizon,smoothstep(.09,.42,banks)*.31*(1.-farView));
          float sun = max(0.,dot(ray,uSunDir));
          sky += vec3(1.,.69,.31) * pow(sun,14.) * .44 * (1.-uRain);
          gl_FragColor = vec4(sky,1.);
          #include <colorspace_fragment>
          return;
        }
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.45, elev));
        col = mix(col, uTop, smoothstep(0.35, 0.95, elev));
        float sunGlow = pow(max(0.0, dot(vDir, normalize(uSunDir))), 10.0);
        col += vec3(1.0, 0.90, 0.68) * sunGlow * 0.42;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  scene.add(new THREE.Mesh(skyGeo, skyMat));

  // Twinkling Starfield
  const starCount = 1600;
  const positions = new Float32Array(starCount * 3);
  const sColors = new Float32Array(starCount * 3);
  const palette = [
    new THREE.Color('#fff7dc'),
    new THREE.Color('#ffe5b4'),
    new THREE.Color('#d2ecff'),
    new THREE.Color('#ffd6e8'),
  ];
  for (let i = 0; i < starCount; i++) {
    const u = Math.random();
    const v = Math.random();
    const theta = u * 2.0 * Math.PI;
    const phi = Math.acos(2.0 * v - 1.0);
    const r = 175 + Math.random() * 65;
    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = r * Math.cos(phi);
    positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    const col = palette[i % palette.length];
    const b = 0.65 + Math.random() * 0.35;
    sColors[i * 3] = col.r * b;
    sColors[i * 3 + 1] = col.g * b;
    sColors[i * 3 + 2] = col.b * b;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(sColors, 3));
  const starDotTex = createGlowSpriteTexture('#ffffff', '#fff4cc', '#9ec8ff');
  const starMat = new THREE.PointsMaterial({
    size: 2.8,
    map: starDotTex,
    vertexColors: true,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
    depthWrite: false,
  });
  const starPoints = new THREE.Points(starGeo, starMat);
  scene.add(starPoints);

  // Nighttime Shooting Stars (流星!)
  const shootingStars = buildShootingStars(scene);

  // --- *THE LITTLE PRINCE* GOLDEN CONSTELLATION LINES, HAND-PAINTED PAPER STARS & DISTANT MINI-PLANETOIDS ---
  const fairytaleSky = new THREE.Group();
  const starSpriteTex = createGoldenStarSpriteTexture();
  const paperStars = [];
  const constLinePts = [];

  // Hand-crafted poetic constellations arching visibly right above the night horizon!
  const constellationClusters = [
    [
      new THREE.Vector3(-64, 58, -118),
      new THREE.Vector3(-34, 74, -112),
      new THREE.Vector3(-4, 62, -116),
      new THREE.Vector3(24, 78, -108),
      new THREE.Vector3(52, 60, -114),
    ],
    [
      new THREE.Vector3(106, 56, -68),
      new THREE.Vector3(120, 74, -36),
      new THREE.Vector3(124, 52, -10),
      new THREE.Vector3(102, 44, -44),
      new THREE.Vector3(106, 56, -68),
    ],
    [
      new THREE.Vector3(-114, 52, -40),
      new THREE.Vector3(-102, 74, -8),
      new THREE.Vector3(-110, 80, 26),
      new THREE.Vector3(-120, 56, 44),
    ],
    [
      new THREE.Vector3(-46, 62, 118),
      new THREE.Vector3(-12, 76, 114),
      new THREE.Vector3(22, 64, 118),
      new THREE.Vector3(48, 78, 108),
    ],
  ];

  for (const cluster of constellationClusters) {
    for (let i = 0; i < cluster.length; i++) {
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: starSpriteTex,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      sp.position.copy(cluster[i]);
      const baseSc = 6.2 + (i % 3) * 1.8;
      sp.scale.setScalar(baseSc);
      fairytaleSky.add(sp);
      paperStars.push({ sprite: sp, baseSc, phase: i * 1.3 });

      if (i < cluster.length - 1) {
        constLinePts.push(cluster[i], cluster[i + 1]);
      }
    }
  }
  const constLineGeo = new THREE.BufferGeometry().setFromPoints(constLinePts);
  const constLineMat = new THREE.LineBasicMaterial({
    color: 0xffe49e,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  fairytaleSky.add(new THREE.LineSegments(constLineGeo, constLineMat));

  // Distant whimsical B-612 style ringed pastel mini-planetoids floating far out in the fairytale sky!
  const miniPlanet1 = new THREE.Group();
  miniPlanet1.position.set(-92, 62, -112);
  miniPlanet1.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(4.2, 20, 18),
      new THREE.MeshBasicMaterial({ color: 0xf7cfbe })
    )
  );
  const mpRing = new THREE.Mesh(
    new THREE.RingGeometry(5.6, 8.2, 32),
    new THREE.MeshBasicMaterial({
      color: 0xffe8a8,
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
    })
  );
  mpRing.rotation.set(1.15, 0.35, 0.2);
  miniPlanet1.add(mpRing);
  fairytaleSky.add(miniPlanet1);

  const miniPlanet2 = new THREE.Group();
  miniPlanet2.position.set(108, 48, 88);
  miniPlanet2.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(2.8, 18, 16),
      new THREE.MeshBasicMaterial({ color: 0xcbe3ff })
    )
  );
  fairytaleSky.add(miniPlanet2);

  // Orbiting Golden Stardust Motes (星尘微粒) gently circling Piggy Kingdom!
  const dustCount = 160;
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    const u = Math.random();
    const v = Math.random();
    const th = u * Math.PI * 2;
    const ph = Math.acos(2 * v - 1);
    const r = PLANET_BASE_R + 4.5 + Math.random() * 14.0;
    dustPos[i * 3] = r * Math.sin(ph) * Math.cos(th);
    dustPos[i * 3 + 1] = r * Math.cos(ph);
    dustPos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({
    color: 0xffe8a3,
    map: starDotTex,
    size: 0.95,
    transparent: true,
    opacity: 0.45,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const stardustPoints = new THREE.Points(dustGeo, dustMat);
  scene.add(stardustPoints);
  scene.add(fairytaleSky);

  // --- CLEARLY VISIBLE EAST-TO-WEST STORYBOOK SUN & GLOWING CRESCENT MOON ---
  const sunGlowTex = createGlowSpriteTexture('#ffffff', '#ffe58f', '#ff9b42');
  const moonGlowTex = createGlowSpriteTexture('#fffef0', '#d8eaff', '#7ea8f5');

  const sunOrb = new THREE.Group();
  const sunDisc = new THREE.Mesh(
    new THREE.SphereGeometry(7.2, 24, 24),
    new THREE.MeshBasicMaterial({ color: 0xfff5c7, transparent: true })
  );
  const sunHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: sunGlowTex,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  sunHalo.scale.setScalar(34);
  sunOrb.add(sunDisc, sunHalo);
  scene.add(sunOrb);

  // Dreamy hand-painted glowing Storybook Crescent Moon!
  const crescentTex = createCrescentMoonTexture();
  const moonOrb = new THREE.Group();
  const moonSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: crescentTex,
      transparent: true,
      opacity: 0.98,
      depthWrite: false,
    })
  );
  moonSprite.scale.setScalar(38);
  moonOrb.add(moonSprite);
  scene.add(moonOrb);

  return {
    planetMesh,
    waterMesh,
    stepInWater,
    setMagmaGlow(intensity, centerDir = null) {
      waterUniforms.uMagmaGlow.value = intensity;
      if (centerDir) waterUniforms.uMagmaCenter.value.copy(centerDir).normalize();
    },
    update(dt, elapsed, dayCycleT, onMeteorSpawn = null, rain = 0) {
      starPoints.rotation.y = elapsed * 0.004;

      const p = sampleDayPalette(dayCycleT);
      const painted = styleManager.mode === 'paint';
      if (painted) applyPrintPalette(p, dayCycleT, rain);
      halo.visible = !painted;
      sunOrb.visible = !painted || rain < .998;
      sunHalo.material.opacity = .92 * (painted ? 1-rain : 1);
      sunDisc.material.opacity = painted ? 1-rain : 1;
      moonSprite.material.opacity = painted ? .98*(1-rain) : .98;
      skyUniforms.uTop.value.copy(p.top);
      skyUniforms.uMid.value.copy(p.mid);
      skyUniforms.uHorizon.value.copy(p.horizon);
      atmoUniforms.uColor.value.copy(p.atmo);

      starMat.opacity = p.starAlpha;
      starPoints.visible = p.starAlpha > 0.02;

      // 100% smooth inclined East-to-West circular orbit (东升西落), clearly visible across the forward sky!
      const orbitAngle = (dayCycleT - 0.25) * Math.PI * 2;
      const orbitR = 122;
      const cosA = Math.cos(orbitAngle);
      const sinA = Math.sin(orbitAngle);
      // East (+X) -> Inclined Northern Sky (+Y, -Z) -> West (-X)
      const sx = cosA * orbitR;
      const sy = sinA * orbitR * 0.72;
      const sz = -sinA * orbitR * 0.69;

      sunOrb.position.set(sx, sy, sz);
      moonOrb.position.set(-sx, -sy, -sz);

      // Warm sunrise/sunset tint on the Sun disc!
      const sunsetWarmth = 1 - Math.abs(sinA);
      sunDisc.material.color.setHex(0xfff5c7).lerp(new THREE.Color('#ff9d5c'), sunsetWarmth * 0.55);

      const sunDir = sunOrb.position.clone().normalize();
      skyUniforms.uSunDir.value.copy(sunDir);

      // Update GLSL hand-painted water shader uniforms!
      waterUniforms.uTime.value = elapsed;
      waterUniforms.uShallowCol.value.copy(p.waterShallow);
      waterUniforms.uDeepCol.value.copy(p.waterDeep);
      waterUniforms.uNightFactor.value = p.nightFactor;

      const isNight = sinA < -0.12;
      if (painted) {
        // Fade out the key before swapping opposite sun/moon directions.
        const fade = THREE.MathUtils.smoothstep(Math.abs(sinA+.12), 0, .095);
        p.hemiInt += (1-fade)*.31;
        p.sunInt *= fade;
      }
      const keyDir = isNight ? moonOrb.position.clone().normalize() : sunDir;
      waterUniforms.uLightDir.value.copy(keyDir);

      if (lights) {
        lights.sunLight.position.copy(keyDir).multiplyScalar(96);
        lights.sunLight.color.copy(p.sunCol);
        lights.sunLight.intensity = p.sunInt;

        lights.hemiLight.color.copy(p.hemiSky);
        lights.hemiLight.groundColor.copy(p.hemiGnd);
        lights.hemiLight.intensity = p.hemiInt;
      }

      // Update Nighttime Shooting Stars (流星) & *The Little Prince* Constellations / Stardust!
      shootingStars.update(dt, p.nightFactor, onMeteorSpawn);
      stardustPoints.rotation.y = elapsed * 0.014;
      stardustPoints.rotation.x = Math.sin(elapsed * 0.08) * 0.08;
      dustMat.opacity = 0.25 + p.nightFactor * 0.52;

      const cAlpha = Math.max(0, (p.starAlpha - 0.15) / 0.85);
      constLineMat.opacity = cAlpha * 0.34;
      for (const ps of paperStars) {
        const tw = 0.85 + Math.sin(elapsed * 2.2 + ps.phase) * 0.15;
        ps.sprite.material.opacity = cAlpha * 0.92 * tw;
        ps.sprite.scale.setScalar(ps.baseSc * tw);
        ps.sprite.visible = cAlpha > 0.02;
      }
      miniPlanet1.rotation.y = elapsed * 0.08;
    },
  };
}

export function placeOnSphere(obj, dir, radiusOffset = 0, yaw = 0, useWaterFloor = false) {
  const n = dir.clone().normalize();
  const r = (useWaterFloor ? getSurfaceRadius(n) : getTerrainRadius(n)) + radiusOffset;
  obj.position.copy(n).multiplyScalar(r);

  const up = new THREE.Vector3(0, 1, 0);
  const q = new THREE.Quaternion().setFromUnitVectors(up, n);
  if (yaw !== 0) {
    const qYaw = new THREE.Quaternion().setFromAxisAngle(up, yaw);
    q.multiply(qYaw);
  }
  obj.quaternion.copy(q);
}
