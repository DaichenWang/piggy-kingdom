import * as T from '../vendor/three.module.min.js';
const curve = points => new T.CatmullRomCurve3(points.map(([x,z])=>new T.Vector3(x,0,z)));
export const road = curve([[2.3,16],[-2.2,15.8],[-4,12],[-3.6,6],[-3.9,1],[-7,-3],[-6,-7],[-1,-9],[3,-13],[8,-13.6],[13.4,-16],[14,-20],[10.6,-22]]);
export const trail = curve([[10.6,-22],[8,-21],[5,-18.9],[2,-19.6],[.35,-21.95]]);
const segments=[];
for(const [path,width] of [[road,1.38],[trail,.64]]){
  const points=path.getSpacedPoints(path===road?70:24);
  for(let i=1;i<points.length;i++){
    const {x,z}=points[i-1], dx=points[i].x-x,dz=points[i].z-z;
    segments.push({x,z,dx,dz,width,inv:1/(dx*dx+dz*dz)});
  }
}
export function onRoute(x,z,margin=0){
  if(x < -10 || x > 18 || z < -26 || z>20) return false;
  for(const p of segments){
    const u=x-p.x,v=z-p.z,r=p.width+margin;
    if(Math.abs(u)>r+1||Math.abs(v)>r+1)continue;
    const t=Math.max(0,Math.min(1,(u*p.dx+v*p.dz)*p.inv));
    if((u-t*p.dx)**2+(v-t*p.dz)**2<r*r)return true;
  }
  return false;
}
