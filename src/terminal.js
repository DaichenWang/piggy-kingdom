import * as T from '../vendor/three.module.min.js';
import {createTicketPiggy} from './characters.js?v=73';
import {atHub,orient,hub,padHeight} from './airfield.js';
const v=(...args)=>new T.Vector3(...args);
function lettering(parent,text,x,y,z,width,height,flat=false){
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=Math.round(1024*height/width);
  const ctx=canvas.getContext('2d');
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fff2cb';
  ctx.font='bold '+Math.round(canvas.height*.8)+'px Georgia, "Microsoft YaHei", serif';
  ctx.fillText(text,512,canvas.height*.53,988);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  const m=new T.Mesh(new T.PlaneGeometry(width,height),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));
  m.position.set(x,y,z);if(flat)m.rotation.x=-Math.PI/2;parent.add(m);
}
export function airport(scene,assets,style,world){
  const local=!world;
  const base=new T.Group();scene.add(base);
  if(local){base.position.set(0,.21,9);base.scale.setScalar(.77)}
  else{
    base.position.copy(hub).multiplyScalar(padHeight+.075);base.quaternion.copy(orient);
    for(const x of [-6,-4.2,-2.3,-.4,1.4])world.colliders.push({dir:atHub(x,-1.7),radius:1.65,label:'terminal'});
    world.colliders.push({dir:atHub(-2.3,.7),radius:1.03,label:'desk'},{dir:atHub(5.4,.1),radius:1.25,label:'otter'});
  }
  const clone=name=>assets.getObjectByName(name).clone(true);
  const boxes=new Map();
  function box(c,x,y,z,w,h,d){
    if(!boxes.has(c))boxes.set(c,[]);
    boxes.get(c).push(new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z));
  }
  const term=clone(local?'Outpost':'Terminal');
  term.position.set(-2.3,0,-1.6);base.add(term);
  lettering(base,local?'T A N N A   •   T A H':'猪 猪 国 国 际 机 场    ✦    P I G G Y   A I R',-2.3,2.61,1.012,local?3.85:7.8,.43);
  const clerk=createTicketPiggy(style);
  clerk.root.position.set(-2.3,.27,.28);base.add(clerk.root);
  const cream=0xffedcc,red=0xce4933,navy=0x344e59;
  box(0xc5b598,-2.25,-.098,.35,10.45,.2,8.5);
  for(let i=-7;i<=2;i++)box(0xac9f86,i,.008,.35,.018,.01,8.48);
  for(let i=-3;i<5;i++)box(0xac9f86,-2.25,.008,i,10.45,.01,.018);
  box(local?0x90867b:0x516574,5.31,-.084,0,5.96,.23,17);
  for(let i=-5;i<=5;i++)box(cream,5.31,.04,i*1.09,.09,.02,.64);
  for(const s of [-1,1]){
    box(cream,5.31+s*2.76,.04,0,.073,.02,16.88);
    for(let j=-4;j<=4;j++)box(cream,5.31+j*.51,.04,7.59*s,.25,.02,1.12);
    for(let j=-5;j<=5;j++){
      box(navy,5.31+s*2.93,.13,j*1.58,.12,.19,.12);
      box(0xffbb4a,5.31+s*2.93,.26,j*1.58,.16,.088,.16);
    }
  }
  lettering(base,'18',5.31,.064,6.44,1.22,.89,true);
  for(let j=0;j<5;j++)box(j%2?cream:red,-7.3,3.9-.069*j,2.1+.28*j,.45-j*.044,.45-j*.044,.285);
  box(navy,-7.3,1.96,2.1,.075,3.92,.075);
  if(!local){
    // Timber edging, clipped shrubs and amber garden lights flanking the plaza.
    for(const [start,end,z] of [[-7.43,-4.25,5.45],[-.68,1.56,5.45],[-7.43,1.55,-4.24]]){
      const width=end-start;
      box(0x936044,(start+end)/2,.18,z,width,.47,.76);
      box(0xedbd76,(start+end)/2,.43,z,width+.09,.075,.85);
      const n=Math.floor(width/.28);
      for(let j=0;j<n;j++){
        const x=start+.19+j*.28;
        box([0x39795c,0x49864f,0x609756][j%3],x,.59,z,.31,.38+.14*Math.cos(j*3.9),.61);
        for(const sign of [-1,1])box([0xff9661,0xffe4a4,0xf4b433][j%3],x,.84+.08*Math.cos(j*4),z+.18*sign,.14,.12,.12);
      }
      for(const x of [start,end]){
        box(navy,x,.54,z,.095,1.17,.095);box(0xffd176,x,1.22,z,.24,.31,.24);
        box(navy,x,1.4,z,.31,.07,.31);
      }
      for(let x=start+.36;x<end;x+=.76)world.colliders.push({dir:atHub(x,z),radius:.46,label:'planter'});
    }
    for(const [i,x] of [-6,-4.72,1.03].entries()){
      box(navy,x,.95,3.8,.075,1.9,.075);box(navy,x,1.81,3.8,1.12,.54,.105);
      lettering(base,['B • USA','C • AUS','A • TAH'][i],x,1.81,3.865,1,.3);
      box(0xf5b04d,x,2.1,3.8,1.12,.055,.11);
    }
    for(let j=0;j<3;j++){
      const x=-5.9+j*.55;
      box([red,navy,0x377d73][j],.28,.41,x,.86,.68,.49);
      box(cream,.28,.76,x,.26,.065,.09);
      for(const dx of [-.32,.32])box(0x30303b,.28+dx,.09,x,.085,.15,.26);
    }
  }
  for(const [c,mats] of boxes){
    const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({color:c}),mats.length);
    mats.forEach((m,i)=>mesh.setMatrixAt(i,m));mesh.castShadow=mesh.receiveShadow=true;base.add(mesh);
  }
  const plane=clone('Otter');
  plane.position.set(5.31,.065,0);base.add(plane);
  const travellers=new T.Group();
  travellers.name='Travellers';travellers.visible=false;plane.add(travellers);
  function detail(c,x,y,z,w,h,d){
    const m=new T.Mesh(new T.SphereGeometry(1,12,8),new T.MeshLambertMaterial({color:c}));
    m.scale.set(w,h,d);m.position.set(x,y,z);travellers.add(m);
  }
  for(const s of [-1,1]){
    const z=s>0?.86:.41;
    detail(0xffd6c2,.59*s,1.27,z,.057,.13,.13);
    detail(0xff9186,.647*s,1.25,z,.023,.04,.06);
    for(const side of [-1,1]){
      detail(0x1f2331,.647*s,1.305,z+.056*side,.012,.016,.016);
      detail(0xe99588,.59*s,1.38,z+.085*side,.036,.049,.036);
    }
    if(s>0)detail(0xffb431,.595,1.404,z,.042,.05,.069);
  }
  const rotors=[-1,1].map(s=>{const m=clone('Rotor');m.position.set(s*1.31,1.57,1.49);plane.add(m);return m});
  for(const obj of [plane,term])obj.traverse(m=>{if(m.isMesh){m.castShadow=m.receiveShadow=true;m.material.side=T.DoubleSide}});
  return {base,plane,rotors,clerk,point:(x,y,z)=>base.localToWorld(v(x,y,z))};
}
