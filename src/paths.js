import {grading,courtDir} from './courtSite.js?v=77';
import {atHub} from './airfield.js?v=77';
import * as THREE from '../vendor/three.module.min.js';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z).normalize();

export const HOUSE_SPOTS = [
  {
    id: 'piggyHome',
    nameZh: '猪猪之家',
    dir: v3(-0.34, 0.84, -0.42),
    roof: 0xb86a5e,
    yaw: 0.42,
    footprintRadius: 0.112,
  },
  {id:'generalMama',nameZh:'猪妈妈的小屋',dir:v3(-.5,.84,.03),roof:0x588e87,yaw:0,footprintRadius:.112},
];
const yardRotation=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),HOUSE_SPOTS[1].dir);
export const garden=(x,z)=>v3(x,34,z).applyQuaternion(yardRotation);

const DYNAMIC_CLEARINGS = [];

export function registerClearing(dir, radiusAng) {
  DYNAMIC_CLEARINGS.push({ dir: dir.clone().normalize(), r: radiusAng });
}

// March along the north bridge axis, skirt the snow ridge, enter from the public side.
export const airportRoad=[
  v3(-.08,.992,.08),v3(-.145,.986,-.088),v3(-.138,.94,-.29),
  v3(-.022,.87,-.48),v3(.04,.737,-.674),v3(.09727,.63093,-.76972),
  v3(.15181,.50978,-.8468),v3(.02,.445,-.895),v3(-.09,.3,-.95),
  v3(-.102,.145,-.984),v3(-.028,.01,-1),v3(.10,-.075,-.99),
  v3(.195,-.176,-.968),atHub(-12,4),atHub(-7,4),atHub(-2.4,3.6)
];
export const PATH_POLYLINES = [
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

registerClearing(garden(1,5),.167);
PATH_POLYLINES.push([PATH_POLYLINES[1][1],garden(0,7),garden(0,2)]);
PATH_POLYLINES.push([PATH_POLYLINES[1].at(-1),v3(-.88,-.11,.42),courtDir(0,10.62)]);
PATH_POLYLINES.push(airportRoad);
export const routes=[];
const SEGMENTS = [];
for (const poly of PATH_POLYLINES) {
  const points=[poly[0]];
  routes.push(points);
  for (let i = 0; i < poly.length - 1; i++) {
    const a = poly[i];
    const b = poly[i + 1];
    const mid = a.clone().lerp(b, 0.5).normalize();
    const perp = new THREE.Vector3().crossVectors(a, b);
    if (poly!==airportRoad && perp.lengthSq() > 1e-6) {
      perp.normalize();
      mid.addScaledVector(perp, (i % 2 === 0 ? 1 : -1) * 0.022).normalize();
    }
    for(const [start,end] of [[a,mid],[mid,b]]){
      // Bound each chord and its feathered shoulders to skip distant segments.
      SEGMENTS.push([start,end,start.clone().lerp(end,.5),(.071+.5*start.distanceTo(end))**2]);
      const n=Math.ceil(start.distanceTo(end)*35/.58);
      for(let j=1;j<=n;j++) points.push(start.clone().lerp(end,j/n).normalize());
    }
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

export function isAirportRoad(dir){
  if(dir.z>.14)return false;
  for(let i=1;i<airportRoad.length;i++){
    if(distToSegment(dir,airportRoad[i-1],airportRoad[i])<.038)return true;
  }
  return false;
}
export function getPathFactor(dir) {
  let minD = 99;
  for (let i = 0; i < SEGMENTS.length; i++) {
    const seg=SEGMENTS[i];
    if(dir.distanceToSquared(seg[2])>seg[3])continue;
    const d=distToSegment(dir,seg[0],seg[1]);
    if (d < minD) minD = d;
  }

  const wobble = 0.0065 * Math.sin(dir.x * 26 + dir.z * 22) * Math.cos(dir.y * 24);
  const roadCore = 1 - smoothstep(0.026, 0.062, minD + wobble);

  let yard = grading(dir)?.mask||0;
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
