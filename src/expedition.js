import * as T from '../vendor/three.module.min.js';
import {mergeGeometries} from '../vendor/BufferGeometryUtils.js';
import {road,trail} from './tannaRoute.js?v=78';
import {terrain,walkTerrain} from './tanna.js?v=78';
const V=(x,y,z)=>new T.Vector3(x,y,z);
const up=V(0,1,0);
const clamp=T.MathUtils.clamp;
const ground=(x,z,dy=0)=>V(x,terrain(x,z)+dy,z);

// Bake the stone dust and wheel tracks right onto the local relief.
function ribbon(scene,curve,width,foot=false) {
  const n=Math.ceil(curve.getLength()*10);
  const pos=[],col=[],ix=[];
  const bands=foot?[-1,-.84,0,.84,1]:[-1,-.89,-.67,-.47,0,.47,.67,.89,1];
  const palette=foot?[0x967056,0xd6ac78,0xe5c294,0xd6ac78,0x967056]:
    [0xa07b54,0xd3ae79,0xb58b5b,0xc69b69,0xdcbc87,0xc69b69,0xb58b5b,0xd3ae79,0xa07b54];
  for(let i=0;i<=n;i++){
    const p=curve.getPointAt(i/n), d=curve.getTangentAt(i/n);
    bands.forEach((k,j)=>{
      const off=k*width*(1+.033*Math.sin(i*.34+j));
      const q=ground(p.x+d.z*off,p.z-d.x*off,foot?.08:.055);
      pos.push(...q.toArray());
      col.push(...new T.Color(palette[j]).multiplyScalar(.94+.065*Math.sin(i*37+j*64)).toArray());
      const b=i*bands.length+j,a=b-bands.length;
      if(i&&j)ix.push(a-1,b-1,a,a,b-1,b);
    });
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(col,3));
  geo.setIndex(ix); geo.computeVertexNormals();
  const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide}));
  mesh.receiveShadow=true; scene.add(mesh);
}
function parts(parent){
  const bins=new Map();
  function add(geo,color,x,y,z,rz=0){
    geo.rotateZ(rz).translate(x,y,z);
    if(!bins.has(color))bins.set(color,[]);
    bins.get(color).push(geo);
  }
  function box(c,w,h,d,x,y,z,rz){add(new T.BoxGeometry(w,h,d),c,x,y,z,rz);}
  function bake(){
    for(const [color,geos] of bins){
      const mesh=new T.Mesh(mergeGeometries(geos),new T.MeshStandardMaterial({color,roughness:.73}));
      mesh.castShadow=mesh.receiveShadow=true; parent.add(mesh);
      geos.forEach(g=>g.dispose());
    }
  }
  return {add,box,bake};
}
function buildRover(){
  const root=new T.Group(), wheels=[];
  const {add,box,bake}=parts(root);
  const teal=0x226a66, ivory=0xffe3aa, iron=0x30343b, amber=0xed9343;
  box(iron,2.25,.35,4.15,0,.62,0);
  box(teal,2.42,.62,3.95,0,1,0);
  box(teal,2.35,.26,1.21,0,1.43,1.34);
  box(iron,1.26,.48,.09,0,1.18,2.01);
  for(let i=-3;i<=3;i++)box(ivory,.058,.4,.06,i*.157,1.18,2.07);
  box(iron,2.58,.18,.27,0,.76,2.08);
  box(ivory,2.49,.13,2.55,0,2.64,-.47);
  box(amber,2.5,.08,2.56,0,2.55,-.47);
  for(const side of [-1,1]){
    // Wheel arches, steel running boards, canvas seats and grab handles.
    box(iron,.08,.055,.34,side*1.225,1.39,-.37);
    box(iron,.045,.48,.05,side*1.22,1.26,-1);
    box(amber,.2,.08,.11,side*.89,1.48,2.012);
    box(0x885133,.86,.65,.19,side*.53,1.51,-.86);
    box(0xb77a50,.85,.17,.76,side*.53,1.25,-.37);
    box(ivory,.04,.12,3.88,side*1.22,1.13,0);
    box(teal,.11,.42,2.44,side*1.16,1.46,-.51);
    box(iron,.24,.09,1.55,side*1.29,.55,0);
    box(iron,.18,.21,.08,side*1.36,1.88,.7);
    box(amber,.25,.16,.1,side*.9,1.12,-2);
    add(new T.CylinderGeometry(.18,.18,.12,16).rotateX(Math.PI/2),ivory,side*.89,1.27,2.02);
    for(const z of [-1.65,.69])box(ivory,.075,1.23,.085,side*1.12,2.01,z);
    for(const z of [-1.34,1.34]){
      box(iron,.42,.105,1.31,side*1.17,1.09,z);
      const wheel=new T.Group(); root.add(wheel); wheels.push(wheel);
      wheel.position.set(side*1.18,.51,z);
      const w=parts(wheel);
      w.add(new T.CylinderGeometry(.49,.49,.39,20),iron,0,0,0,Math.PI/2);
      w.add(new T.CylinderGeometry(.26,.26,.41,14),ivory,0,0,0,Math.PI/2);
      w.add(new T.CylinderGeometry(.11,.11,.44,10),teal,0,0,0,Math.PI/2);
      for(let i=0;i<16;i++){
        const a=i*Math.PI/8;
        w.add(new T.BoxGeometry(.41,.058,.105).rotateX(a),iron,0,.49*Math.cos(a),.49*Math.sin(a));
      }
      w.bake();
    }
  }
  add(new T.CylinderGeometry(.51,.51,.31,24).rotateX(Math.PI/2),iron,0,1.37,-2.02);
  add(new T.CylinderGeometry(.26,.26,.35,16).rotateX(Math.PI/2),ivory,0,1.37,-2.02);
  // Canvas luggage lashed to a roof rack.
  box(iron,1.88,.08,1.14,0,2.76,-.89);
  box(amber,1.42,.32,.8,0,2.95,-.89);
  for(const x of [-.43,.43])box(iron,.069,.34,.83,x,2.95,-.89);
  box(iron,1.93,.08,.15,0,1.54,.54);
  add(new T.TorusGeometry(.22,.026,6,18).rotateX(-.63),iron,.56,1.75,.44);
  box(ivory,.65,.19,.06,0,.81,-2.12);
  box(iron,1.55,.06,.06,0,2.89,-1.43);
  for(const x of [-.76,.76]) box(iron,.06,.16,.06,x,2.83,-1.43);
  bake();
  return {root,wheels};
}
export function expedition(scene){
  ribbon(scene,road,1.37); ribbon(scene,trail,.6,true);
  const markers=parts(scene);
  for(const [path,n,off] of [[road,13,1.63],[trail,8,.81]]){
    for(let i=1;i<=n;i++){
      const p=path.getPointAt(i/n),d=path.getTangentAt(i/n);
      const x=p.x+off*d.z,z=p.z-off*d.x,y=terrain(x,z);
      markers.box(0x785039,.11,.68,.11,x,y+.3,z);
      markers.box(0xf4c673,.123,.13,.123,x,y+.55,z);
      if(path===trail)markers.box(0xd96738,.124,.12,.124,x,y+.42,z);
    }
  }
  markers.bake();
  const {root,wheels}=buildRover();
  const size=.73;
  root.scale.setScalar(size);
  scene.add(root);
  let previous=0;
  function pose(u){
    const p=road.getPointAt(u),dir=road.getTangentAt(u);
    const side=V(dir.z,0,-dir.x);
    function height(z,x){
      return walkTerrain(p.x+(dir.x*z+side.x*x)*size,p.z+(dir.z*z+side.z*x)*size);
    }
    const l=height(1.34,-1.18),r=height(1.34,1.18),a=height(-1.34,-1.18),b=height(-1.34,1.18);
    dir.y=(l+r-a-b)/(5.36*size); side.y=(r+b-l-a)/(4.72*size);
    const normal=dir.clone().cross(side).normalize();
    side.crossVectors(normal,dir).normalize();
    root.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(side,normal,dir.normalize()));
    root.position.set(p.x,(l+r+a+b)/4+.075,p.z);
    for(const w of wheels){
      w.rotation.x+=(u-previous)*road.getLength()/(.51*size);
      const point=w.position.clone().setY(0).multiplyScalar(size).applyQuaternion(root.quaternion).add(root.position);
      w.position.y=.51+clamp((walkTerrain(point.x,point.z)+.07-point.y)/size,-.21,.21);
    }
    previous=u;
  }
  pose(0);
  const scales=[];
  return {
    root,
    reset(){pose(0);root.visible=true;},
    avoidBlocking(cam,subject){
      // Fade the body away only when parked directly across the line of sight.
      const eye=cam.position;
      const ray=subject.clone().sub(eye);
      const rel=root.position.clone().add(V(0,1.46,0)).sub(eye);
      const t=rel.dot(ray)/Math.max(.001,ray.lengthSq());
      root.visible=t<0 || t>1 || rel.addScaledVector(ray,-t).length()>2.32*size;
    },
    blocks(x,z){
      if(Math.hypot(x-root.position.x,z-root.position.z)>3)return false;
      const local=root.worldToLocal(V(x,root.position.y,z));
      return Math.abs(local.x)<1.47 && Math.abs(local.z)<2.25;
    },
    board(pigs){
      pose(0);
      pigs.forEach((pig,i)=>{
        scales[i]=pig.root.scale.clone();
        root.add(pig.root); pig.root.scale.multiplyScalar(.96);
        pig.root.rotation.set(0,0,0); pig.root.position.set(i?.55:-.55,.94,-.27);
      });
    },
    leave(pigs){
      pose(1);
      pigs.forEach((pig,i)=>{scene.add(pig.root);pig.root.scale.copy(scales[i]);});
    },
    render(t,cam,dt){
      const u=t-Math.sin(2*Math.PI*t)*.095;
      pose(u);
      const ahead=road.getPointAt(Math.min(1,u+.076));
      const look=root.position.clone().lerp(ahead,.37);look.y=root.position.y+1.35;
      const spin=.77*Math.sin(t*5.8+.42);
      const d=cam.aspect<1?12.4:10.6;
      const target=root.localToWorld(V(d*Math.sin(spin),5.8+1.2*Math.sin(t*Math.PI),-d*Math.cos(spin)));
      target.y=Math.max(target.y,walkTerrain(target.x,target.z)+3.2);
      if(t<.01)cam.position.copy(target);
      else cam.position.lerp(target,1-Math.exp(-dt*4));
      cam.up.copy(up); cam.lookAt(look);
    }
  };
}
