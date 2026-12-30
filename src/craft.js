import * as T from '../vendor/three.module.min.js';
import {mergeGeometries} from '../vendor/BufferGeometryUtils.js';
export const V=(...args)=>new T.Vector3(...args);
export function group(p,x=0,y=0,z=0){
  const g=new T.Group();p?.add(g);g.position.set(x,y,z);return g;
}
// Bake parts that move together into one coloured mesh per joint.
export function craft(parent){
  const parts=[];
  function part(geo,color,x=0,y=0,z=0,angle=0){
    const g=geo.index?geo.toNonIndexed():geo;
    const c=new T.Color(color),data=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<data.length;i+=3)c.toArray(data,i);
    g.setAttribute('color',new T.BufferAttribute(data,3));
    g.rotateZ(angle).translate(x,y,z);parts.push(g);
    return g;
  }
  return {
    oval:(c,x,y,z,a,b=a,d=a,r=0)=>part(new T.SphereGeometry(1,14,10).scale(a,b,d),c,x,y,z,r),
    box:(c,x,y,z,a,b,d,r=0)=>part(new T.BoxGeometry(a,b,d),c,x,y,z,r),
    line:(c,r,...ps)=>part(new T.TubeGeometry(new T.CatmullRomCurve3(ps.map(p=>V(...p))),Math.max(4,ps.length*3),r,7,false),c),
    skirt:(c,y,a,b,h)=>part(new T.CylinderGeometry(a,b,h,28),c,0,y),
    finish(){
      const m=new T.Mesh(mergeGeometries(parts),new T.MeshStandardMaterial({vertexColors:true,roughness:.76}));
      m.castShadow=m.receiveShadow=true;parent.add(m);return m;
    }
  };
}
