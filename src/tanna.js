import * as T from '../vendor/three.module.min.js';
import {eruption} from './yasur.js';
const {sin,cos,hypot,atan2,exp,abs,max,min}=Math;
const {smoothstep:S,lerp}=T.MathUtils;
const color=c=>new T.Color(c);
const radius=23;
// Flatten the inner reef while retaining a curved ocean horizon.
export const sea=r=>lerp(-.84-.003*r*r-.18*max(0,r-17)**2,
  Math.sqrt(max(0,radius*radius-r*r))-radius+6,S(r,16.65,20.2));
const rim=(x,z)=>hypot(x*.9,z+6);
export const distanceToRim=rim;
function coast(x,z) {
  const a=atan2(z,x);
  return 16.35+1.24*sin(5*a)+.55*cos(9*a)+.23*sin(16*a)+1.65*cos(2*a+pi);
}
const pi=Math.PI;
// Ash blanket, eroded shoulders, asymmetric crater wall and two hot pits.
export function terrain(x,z,tint){
  const r=hypot(x,z),d=coast(x,z)-r,q=rim(x,z),a=atan2(z+6,x);
  const grain=sin(8*x+z)*cos(z*10)+.48*sin(z*23-x*13);
  const gully=sin(19*a+.8*sin(6*a)+.4*q)+.56*sin(43*a-.35*q)+.34*sin(82*a+q);
  const plain=S(x,3,8)*(1-S(abs(z+3.2),3,6));
  const ash=(1-S(q+.23*sin(x*2)+.18*cos(z*3)-3.8*plain,9.1,10.68))*S(d,-.2,1.82);
  const lip=4.55+.32*sin(a*4)+.18*cos(a*7);
  const vent=min(hypot(x+1.62,z+6.24),hypot(x-1.66,z+5.76));
  const wall=S(q,lip-2.15,lip);
  const slope=1-S(q,lip,10.5-1.36*plain);
  const ridge=4.66+.64*cos(3*a)+.32*sin(8*a)+.14*gully;
  const beach=sea(r)+.047+d*.24;
  let h=lerp(beach,1.08+.24*sin(x*1.4)*cos(z)+.42*sin(x+z*.4),S(d,.15,6));
  h=lerp(h,lerp(1.53+1.16*S(vent,.34,1.51)+.098*grain,ridge+1.25,wall)*slope+
    (1-slope)*(.67+.11*sin(x+z)+.05*cos(z*6+sin(x)))+.16*gully*sin(slope*pi)+.047*grain,ash);
  const strip=1-S(hypot(max(0,abs(x-1)-4.65),max(0,abs(z-9)-5.65))-1.39,0,2.6);
  h=lerp(h,.12,strip*S(18.5-r,0,1.5));
  h-=S(r,18.9,20.3)*9 + S(-d,.25,1.65)*.8*(1-strip);
  if(tint){
    const sand=color(0x252439).lerp(color(0x665d66),S(d,.06,2.3));
    tint.copy(sand).lerp(color(0x85aa57),S(d,1.7,3.9));
    tint.lerp(color(0xb7bc71),strip);
    const c=color(0x494758).lerp(color(0x99949a),S(q,3,10));
    c.lerp(color(0x433e49),.17*(1+sin(h*11+a*2))*wall);
    c.lerp(color(0xae7356),.45*(1-wall)*S(q,1.7,3.9));
    c.lerp(color(0xff5221),1-S(vent,.5,1.18));
    c.multiplyScalar(1+.093*gully+.099*grain+.04*sin(q*24+gully));
    tint.lerp(c,ash).multiplyScalar(.96+.04*sin(x*8+z*2));
  }
  return h;
}
export function tanna(){
  const scene=new T.Scene();
  scene.background=color(0xf8d5b0);
  scene.fog=new T.FogExp2(0xfbe3cd,.016);
  const sun=new T.DirectionalLight(0xffe1bf,2.15);
  sun.position.set(-21,16,8);
  sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-23,right:23,top:23,bottom:-23,near:.1,far:70});
  sun.shadow.mapSize.set(1536,1536);sun.shadow.normalBias=.036;
  scene.add(sun,new T.HemisphereLight(0xffeee0,0x9e89aa,1.65));
  const sky=new T.Mesh(new T.SphereGeometry(135,40,24),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    vertexShader:'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 dir;
    void main(){vec3 d=normalize(dir);float l=distance(d,normalize(vec3(-.65,.24,-1.)));
    vec3 sky=mix(vec3(1.,.64,.39),vec3(.092,.39,.65),smoothstep(-.1,.65,d.y));
    gl_FragColor=vec4(sky+vec3(1.,.71,.31)*(.17/(l+.11)+2.*(1.-smoothstep(.067,.072,l))),1.);
    #include <colorspace_fragment>
    }`}));
  scene.add(sky);
  const land=new T.PlaneGeometry(41,41,314,314).rotateX(-pi/2),p=land.attributes.position;
  const colors=[],c=new T.Color();
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i);
    p.setY(i,terrain(x,z,c));colors.push(c.r,c.g,c.b);
  }
  const ix=land.index.array,faces=[];
  for(let j=0;j<ix.length;j+=3){
    const k=ix[j];
    if(hypot(p.getX(k),p.getZ(k))<20.38)faces.push(k,ix[j+1],ix[j+2]);
  }
  land.setIndex(faces);
  land.setAttribute('color',new T.Float32BufferAttribute(colors,3));land.computeVertexNormals();
  const ground=new T.Mesh(land,new T.MeshLambertMaterial({vertexColors:true}));
  ground.castShadow=ground.receiveShadow=true;scene.add(ground);
  const ocean=new T.Mesh(new T.SphereGeometry(radius,160,112),new T.ShaderMaterial({
    uniforms:{time:{value:0}},
    vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform float time; varying vec3 v;
    void main(){float a=atan(v.z,v.x),r=length(v.xz);
    float d=r-16.35-1.24*sin(5.*a)-.55*cos(9.*a)-.23*sin(16.*a)+1.65*cos(2.*a);
    float k=sin(v.z*13.+sin(v.x*2.+v.z)+time*1.5)+sin(v.x*4.+v.z*6.-time);
    d+=22.*(1.-smoothstep(13.,19.,v.y));
    vec3 c=mix(vec3(.096,.57,.53),vec3(.019,.16,.33),smoothstep(.4,5.,d));
    c+=.018*k+.29*smoothstep(1.88,2.,k);
    c+=.64*(1.-smoothstep(.01,.16,abs(d-1.-.13*k-.15*sin(time))));
    c=mix(vec3(.032,.21,.41),c,smoothstep(9.,18.,v.y));
    c*=.68+.32*max(0.,dot(normalize(v-vec3(0.,6.,0.)),normalize(vec3(-.8,1.,.3))));
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
    }`}));
  const water=ocean.geometry.attributes.position;
  for(let i=0;i<water.count;i++){
    const r=hypot(water.getX(i),water.getZ(i));
    const y=water.getY(i);
    water.setY(i,y>0?radius+sea(r):y+6);
  }
  ocean.position.y=-radius;scene.add(ocean);
  let seed=257100;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const types=new Map(),o=new T.Object3D();
  function put(type,col,x,y,z,w,h,d,ry=0,rz=0,rx=0){
    if(!types.has(type))types.set(type,[]);
    o.position.set(x,y,z);o.rotation.set(rx,ry,rz,'YXZ');o.scale.set(w,h,d);o.updateMatrix();
    types.get(type).push([o.matrix.clone(),color(col)]);
  }
  const leaf=new T.PlaneGeometry(2,2,10,2);
  const lp=leaf.attributes.position;
  for(let i=0;i<lp.count;i++){
    const u=(lp.getX(i)+1)/2,b=lp.getY(i);
    lp.setXYZ(i,u,.23*sin(pi*u)-.22*u*u-.07*abs(b),b*sin(u*pi)*(.17+.025*(i%2)));
  }
  leaf.computeVertexNormals();
  for(let i=0;i<3400;i++){
    const x=rand()*36-18,z=rand()*36-18,y=terrain(x,z),q=rim(x,z);
    if(coast(x,z)-hypot(x,z)<.2||q<2||x>-5.8&&x<7.8&&z>1.6&&z<16.7)continue;
    if(q<9.9||x>5&&z>-9&&z<1){
      const s=.019+rand()**5*(q>8?.15:.31);
      put('stone',rand()<.55?0x514851:0x756663,x,y,z,s,s*.58,s*.73,rand()*6,rand());continue;
    }
    if(i%3||x>11&&z>-4&&z<12||x>2&&z>13||x>6&&z>-4&&z<2)continue;
    const H=1.55+rand()*2.8;
    if(i%12===0){
      const lean=rand()*.32-.16;
      put('trunk',0x97664a,x,y+H*.46,z,.14,H*1.15,.14,0,lean);
      const u=x-H*.96*sin(lean);
      for(let j=0;j<13;j++){
        const a=2.4*j,b=1.13+rand()*.92;
        put('leaf',[0x347355,0x568838,0x99b94e,0x216453][j%4],u,y+H,z,b,b,b,a,.7-j*.093);
        if(j<4)put('stone',0xa17a31,u+.21*cos(a),y+H-.22,z+.21*sin(a),.15,.19,.15);
      }
    }else if(i%33===0){
      for(let j=0;j<13;j++){
        const a=j*2.4,dx=cos(a)*rand()*1.52,dz=sin(a)*rand()*1.52;
        put('trunk',0x72513c,x+dx,y+1,z+dz,.09,3.8,.09,a,.1);
        put('stone',j%2?0x326646:0x538343,x+dx,y+2.6+rand(),z+dz,1.25,.83,1.16);
      }
    }else{
      for(let j=0;j<5;j++)put('leaf',j%2?0x65983e:0x98b549,x,y-.05,z,.7,.94,.91,j*2.4,.3+j*.16);
      if(i%5===0)put('stone',0xff794b,x,y+.41,z,.119,.2,.1);
    }
  }
  for(let i=0;i<18;i++){
    const a=i*2.4;
    for(let j=0;j<8;j++)put('cloud',0xfff1e4,cos(a)*47+rand()*12,4+i%5*2+rand()*2,sin(a)*47,3+rand()*4,1+rand()*2,4);
  }
  const geos={leaf,cloud:new T.IcosahedronGeometry(1,1),stone:new T.IcosahedronGeometry(1,0),trunk:new T.CylinderGeometry(.62,1,1,8)};
  for(const [type,data] of types){
    const m=new T.InstancedMesh(geos[type],new T.MeshLambertMaterial({side:T.DoubleSide}),data.length);
    data.forEach(([matrix,col],i)=>{m.setMatrixAt(i,matrix);m.setColorAt(i,col)});
    m.name=type;m.castShadow=m.receiveShadow=type!=='cloud';scene.add(m);
  }
  const volcano=eruption(scene);
  const starPts=[];
  for(let i=0;i<2000;i++){
    const a=rand()*6.283,b=rand()*2-1,r=Math.sqrt(1-b*b);
    starPts.push(118*r*sin(a),118*b,118*r*cos(a));
  }
  const stars=new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(starPts,3)),new T.PointsMaterial({color:0xfff2cb,size:.28}));
  stars.visible=false;scene.add(stars);
  const haze=scene.fog;
  return {scene,volcano,overview(on){
    scene.fog=on?null:haze;
    sky.visible=!on;stars.visible=on;
    scene.getObjectByName('cloud').visible=!on;
    scene.background.set(on?0x172c4a:0xf8d5b0);
  },update(dt,t){
    ocean.material.uniforms.time.value=t;
    volcano.update(dt,t,.14);
  }};
}
