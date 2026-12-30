import * as T from '../vendor/three.module.min.js';
const up=new T.Vector3(0,1,0);
export const normal=new T.Vector3(-.85,-.49,.04).normalize();
export const orientation=new T.Quaternion().setFromUnitVectors(up,normal);
const inv=orientation.clone().invert(),local=new T.Vector3();
export const courtDir=(x,z)=>new T.Vector3(x,35,z).normalize().applyQuaternion(orientation);
export function grading(dir){
  if(dir.dot(normal)<.89)return null;
  local.copy(dir).applyQuaternion(inv);
  const r=35/local.y,d=Math.max(Math.abs(local.x*r)-6.45,Math.abs(local.z*r)-10.45);
  return d<2.6?{r,mask:1-T.MathUtils.smoothstep(d,0,2.6)}:null;
}
