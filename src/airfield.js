import * as T from '../vendor/three.module.min.js';
export const hub = new T.Vector3(.40149,-.5125,-.75905).normalize();
export const orient = new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),hub);
const right = new T.Vector3(1,0,0).applyQuaternion(orient);
const front = new T.Vector3(0,0,1).applyQuaternion(orient);
export const padHeight=34.5;
export function pad(dir){
  const y=dir.dot(hub);
  if(y<.86)return null;
  const x=dir.dot(right)*padHeight/y, z=dir.dot(front)*padHeight/y;
  const edge=Math.max(Math.abs(x)-8.75,Math.abs(z)-8.85);
  return edge>=3.2?null:{r:padHeight/y,mask:1-T.MathUtils.smoothstep(edge,0,3.2)};
}
export function atHub(x,z){
  return hub.clone().multiplyScalar(padHeight).addScaledVector(right,x).addScaledVector(front,z).normalize();
}
