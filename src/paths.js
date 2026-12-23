import * as THREE from '../vendor/three.module.min.js';

/**
 * Unified Storybook Road Network & Single Unique「猪猪之家」(Piggy Home) Footprint.
 */

const v3 = (x, y, z) => new THREE.Vector3(x, y, z).normalize();

// Only ONE cozy Piggy Home on the entire planet — tucked in a peaceful independent countryside meadow
// (~19m from Spawn, ~29m away from the Outdoor Sky Capsule Station & Ticket Booth!)
export const HOUSE_SPOTS = [
  {
    id: 'piggyHome',
    nameZh: '猪猪之家',
    dir: v3(-0.34, 0.84, -0.42),
    roof: 0xb86a5e,
    yaw: 0.42,
    footprintRadius: 0.112,
  },
];

const DYNAMIC_CLEARINGS = [];

export function registerClearing(dir, radiusAng) {
  DYNAMIC_CLEARINGS.push({ dir: dir.clone().normalize(), r: radiusAng });
}

const PATH_POLYLINES = [
  // 1. Piggy Home & Plaza -> Main Arched Bridge -> Across Creek -> Snow Mountain Foothill
  [
    v3(-0.08, 0.992, 0.08),
    v3(0.08, 0.96, 0.24),
    v3(0.24, 0.88, 0.40),
    v3(0.38, 0.78, 0.49),
    v3(0.52, 0.66, 0.54),
  ],
  // 2. Plaza -> Kelvin Grove Windmill Hills & Outdoor Sky Capsule Station
  [
    v3(-0.08, 0.992, 0.08),
    v3(-0.36, 0.86, 0.35),
    v3(-0.66, 0.58, 0.44),
    v3(-0.84, 0.24, 0.48),
  ],
  // 3. Plaza -> Independent Countryside Piggy Home -> Guardian Watchtower
  [
    v3(-0.08, 0.992, 0.08),
    v3(-0.22, 0.92, -0.20),
    v3(-0.34, 0.84, -0.42),
    v3(-0.48, 0.68, -0.54),
    v3(-0.58, 0.54, -0.61),
  ],
  // 4. Scenic Creekside Path -> Upstream Mouse Chef Kitchen -> North Bridge
  [
    v3(0.24, 0.88, 0.40),
    v3(0.18, 0.88, 0.12),
    v3(0.14, 0.84, -0.22),
    v3(0.06, 0.72, -0.62),
  ],
  // 5. Plaza -> Observatory & Train Station
  [
    v3(-0.08, 0.992, 0.08),
    v3(-0.10, 0.990, -0.09),
  ],
];

const SEGMENTS = [];
for (const poly of PATH_POLYLINES) {
  for (let i = 0; i < poly.length - 1; i++) {
    const a = poly[i];
    const b = poly[i + 1];
    const mid = a.clone().lerp(b, 0.5).normalize();
    const perp = new THREE.Vector3().crossVectors(a, b);
    if (perp.lengthSq() > 1e-6) {
      perp.normalize();
      mid.addScaledVector(perp, (i % 2 === 0 ? 1 : -1) * 0.022).normalize();
    }
    SEGMENTS.push([a, mid], [mid, b]);
  }
}

const _ab = new THREE.Vector3();
const _ap = new THREE.Vector3();
const _closest = new THREE.Vector3();

function distToSegment(p, a, b) {
  _ab.subVectors(b, a);
  _ap.subVectors(p, a);
  const lenSq = _ab.lengthSq();
  let t = lenSq > 1e-8 ? _ap.dot(_ab) / lenSq : 0;
  t = Math.max(0, Math.min(1, t));
  _closest.copy(a).addScaledVector(_ab, t);
  return p.distanceTo(_closest);
}

function smoothstep(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

export function getPathFactor(dir) {
  let minD = 99;
  for (let i = 0; i < SEGMENTS.length; i++) {
    const d = distToSegment(dir, SEGMENTS[i][0], SEGMENTS[i][1]);
    if (d < minD) minD = d;
  }

  const wobble = 0.0065 * Math.sin(dir.x * 26 + dir.z * 22) * Math.cos(dir.y * 24);
  const roadCore = 1 - smoothstep(0.026, 0.062, minD + wobble);

  let yard = 0;
  for (const h of HOUSE_SPOTS) {
    const hd = dir.distanceTo(h.dir);
    yard = Math.max(yard, 1 - smoothstep(h.footprintRadius * 0.85, h.footprintRadius * 1.32, hd));
  }
  for (const c of DYNAMIC_CLEARINGS) {
    const cd = dir.distanceTo(c.dir);
    yard = Math.max(yard, 1 - smoothstep(c.r * 0.82, c.r * 1.28, cd));
  }

  return Math.max(roadCore, yard);
}

export function isInsideHouseFloor(dir) {
  for (const h of HOUSE_SPOTS) {
    if (dir.distanceTo(h.dir) < h.footprintRadius * 1.05) return true;
  }
  for (const c of DYNAMIC_CLEARINGS) {
    if (dir.distanceTo(c.dir) < c.r * 0.95) return true;
  }
  return false;
}
