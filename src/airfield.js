import * as T from '../vendor/three.module.min.js';
export const hub = new T.Vector3(.40149,-.5125,-.75905).normalize();
export const orient = new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),hub);
const right = new T.Vector3(1,0,0).applyQuaternion(orient);
const front = new T.Vector3(0,0,1).applyQuaternion(orient);
export const padHeight = 34.5;

export const RUNWAY_X = 5.31;
export const RUNWAY_Z_MIN = -12.0;
export const RUNWAY_Z_MAX = 14.0;
export const RUNWAY_LEN = RUNWAY_Z_MAX - RUNWAY_Z_MIN;
export const RUNWAY_CENTER_Z = (RUNWAY_Z_MIN + RUNWAY_Z_MAX) * 0.5;
export const RUNWAY_WIDTH = 5.96;
export const PARK_Z = 0.5;

export function pad(dir){
  const y = dir.dot(hub);
  if (y < .75) return null;
  const x = dir.dot(right) * padHeight / y, z = dir.dot(front) * padHeight / y;
  const plazaEdge = Math.max(Math.abs(x + 2.1) - 6.65, Math.abs(z - 0.5) - 7.8);
  const runwayEdge = Math.max(
    Math.abs(x - RUNWAY_X) - 3.65,
    Math.abs(z - RUNWAY_CENTER_Z) - (RUNWAY_LEN * 0.5 + 0.65)
  );
  const edge = Math.min(plazaEdge, runwayEdge);
  return edge >= 3.8 ? null : { r: padHeight / y, mask: 1 - T.MathUtils.smoothstep(edge, 0, 3.8) };
}

export function atHub(x, z){
  return hub.clone().multiplyScalar(padHeight).addScaledVector(right, x).addScaledVector(front, z).normalize();
}
