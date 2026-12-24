import * as THREE from '../vendor/three.module.min.js';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
import { getTerrainRadius } from './planet.js?v=72';

// Front is +Z. The figure, pedestal and flame are batched separately so the
// lantern can breathe without animating the bronze or adding a point light.
export function makeLiberty(style, glow) {
  const dir = new THREE.Vector3(.322,.91,.301).normalize();
  const view = new THREE.Vector3(.151,.91,.307).normalize();
  const right = new THREE.Vector3().crossVectors(dir,view).normalize();
  const front = new THREE.Vector3().crossVectors(right,dir);
  const root = new THREE.Group();
  root.name = 'Piggy Liberty';
  root.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right,dir,front));
  root.position.copy(dir).multiplyScalar(getTerrainRadius(dir));

  const jade = 0x72cbb2, sea = 0x459d94, deep = 0x246769, mint = 0xa5e4c6;
  const brass = 0xeab557, gold = 0xffda78, black = 0x19383d, ivory = 0xfff1c2;
  const v = (x,y,z) => new THREE.Vector3(x,y,z);
  const parts = [];
  function add(geo, color, at = [0,0,0], rot = [0,0,0]) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.applyQuaternion(rot.isQuaternion ? rot : new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)));
    g.translate(...at);
    const c = new THREE.Color(color);
    const rgb = new Float32Array(g.attributes.position.count*3);
    for (let i=0; i<rgb.length; i+=3) c.toArray(rgb,i);
    g.setAttribute('color',new THREE.BufferAttribute(rgb,3));
    parts.push(g);
  }
  function batch(name, options = {}) {
    const { toonMat, stdMat } = style.createMaterial({
      vertexColors:true, useGrain:false, rimStrength:.14, roughness:.84, ...options,
    });
    const mesh = new THREE.Mesh(mergeGeometries(parts),toonMat);
    mesh.castShadow = mesh.receiveShadow = true;
    style.registerMesh(mesh,toonMat,stdMat);
    mesh.name = name;
    root.add(mesh);
    parts.length = 0;
    return mesh;
  }
  function oval(color,at,scale,rot,segments=16) {
    add(new THREE.SphereGeometry(1,segments,Math.max(8,segments/2)).scale(...scale),color,at,rot);
  }
  function tier(color,y,bottom,top,h,sides=12,x=0,z=0) {
    add(new THREE.CylinderGeometry(top,bottom,h,sides,1,false,Math.PI/sides),color,[x,y,z]);
  }
  function rod(color,a,b,base,top=base,n=12) {
    const d=v(...b).sub(v(...a));
    const mid=v(...a).lerp(v(...b),.5);
    const shape=new THREE.CylinderGeometry(top,base,d.length(),n);
    add(shape,color,mid.toArray(),new THREE.Quaternion().setFromUnitVectors(v(0,1,0),d.normalize()));
  }
  function line(color,r,points) {
    const path = new THREE.CatmullRomCurve3(points.map(p=>v(...p)));
    add(new THREE.TubeGeometry(path,Math.max(12,points.length*3),r,6),color);
  }
  function star(x,y,z,r) {
    const shape = new THREE.Shape();
    for (let i=0;i<10;i++) {
      const a=i*Math.PI/5, radius=i%2 ? r*.47 : r;
      shape[i?'lineTo':'moveTo'](Math.sin(a)*radius,Math.cos(a)*radius);
    }
    shape.closePath();
    add(new THREE.ExtrudeGeometry(shape,{depth:.032,bevelSize:.012,bevelThickness:.012,bevelSegments:1}),gold,[x,y,z]);
  }

  // Sun-warmed limestone with a stepped octagonal foot and a compass seal.
  tier(0x91776a,-.32,1.56,1.52,1.04,8);
  tier(0xd0ac87,.23,1.56,1.49,.21,8);
  tier(0xf4d2a0,.40,1.39,1.37,.16,8);
  tier(0xb58261,.54,1.26,1.14,.16,8);
  tier(0xdda979,1.05,1.13,.98,.92,8);
  tier(0xb58261,1.50,1.01,1.15,.15,8);
  tier(0xf6d7a1,1.65,1.24,1.24,.19,8);
  tier(brass,1.78,1.05,1.05,.09,16);
  tier(deep,1.89,1.06,.94,.16,16);
  tier(sea,2.0,.94,.92,.10,16);
  for(let i=0;i<8;i++){
    const a=(i+.5)*Math.PI/4;
    rod(0xecc59b,[1.1*Math.sin(a),.59,1.1*Math.cos(a)],[.963*Math.sin(a),1.48,.963*Math.cos(a)],.081,.064,8);
  }
  oval(brass,[0,1.06,1.0],[.343,.343,.09]);
  oval(deep,[0,1.06,1.05],[.293,.293,.085]);
  star(0,1.06,1.14,.215);
  batch('Compass pedestal');

  // Radial folds in the robe grow wider toward the hem.
  const robe = new THREE.CylinderGeometry(.68,1.01,1.99,88,14);
  const p=robe.attributes.position;
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i),z=p.getZ(i),f=.5-p.getY(i)/1.99;
    const a=Math.atan2(x,z);
    const fold=Math.cos(a*11+f*.81)*(.023+.065*f);
    p.setXYZ(i,x*(1+fold)+.09*(1-f),p.getY(i),z*(.83+fold));
  }
  robe.computeVertexNormals();
  add(robe,sea,[0,3.02,0]);
  oval(jade,[.04,3.91,.03],[.79,.58,.65]);
  for(let i=0;i<4;i++){
    const d=i*.15;
    line(i===3?brass:i%2?sea:jade,i===3?.032:.103,[
      [-.69,4.13-d,.19],[-.4,3.88-d,.61],[.18,3.64-d,.72],[.69,3.55-d,.39],
    ]);
  }
  // Scroll of laws, with a gilt spine and a five-pointed seal.
  const tilt=[-.1,0,-.19];
  add(new THREE.BoxGeometry(.87,1.17,.27),deep,[.79,3.49,.52],tilt);
  add(new THREE.BoxGeometry(.77,1.11,.21),brass,[.8,3.51,.57],tilt);
  add(new THREE.BoxGeometry(.82,1.14,.08),sea,[.79,3.49,.70],tilt);
  star(.82,3.65,.74,.178);
  for(let i=0;i<3;i++) add(new THREE.BoxGeometry(.43-i*.07,.026,.038),gold,[.76-.017*i,3.41-.085*i,.74],tilt);
  oval(sea,[.91,3.58,.05],[.36,.55,.41],[0,0,.19]);
  oval(jade,[1.11,3.31,.59],[.276,.26,.28]);
  line(deep,.024,[[1.04,3.34,.86],[1.16,3.31,.86],[1.28,3.31,.8]]);
  // Curled tail and folds on the reverse, visible from the train.
  line(jade,.079,[[.26,2.7,-.67],[.57,2.86,-.85],[.43,3.06,-.98],[.21,2.90,-1],[.34,2.82,-1.02]]);
  for(let i=0;i<3;i++) {
    const scarf=[];
    for(let j=0;j<=16;j++){
      const a = (j/16-.5)*Math.PI;
      scarf.push([.06+.79*Math.sin(a),4.01-i*.136-.36*Math.cos(a),-.705*Math.cos(a)]);
    }
    line(i===2?brass:jade,i===2?.034:.092,scarf);
  }

  // Raised hoof and torch basket.
  rod(jade,[-.54,3.87,0],[-1.54,5.36,.16],.35,.20);
  rod(sea,[-.48,3.81,0],[-1.05,4.46,.06],.41,.46);
  rod(mint,[-.99,4.39,.06],[-1.08,4.51,.065],.46,.465);
  const tx=-1.58;
  tier(deep,5.46,.101,.143,1.16,16,tx,.2);
  oval(jade,[tx,5.28,.22],[.29,.32,.28]);
  line(deep,.023,[[-1.79,5.31,.41],[tx,5.35,.50],[-1.38,5.33,.42]]);
  tier(brass,5.72,.19,.19,.09,16,tx,.2);
  tier(sea,5.97,.17,.42,.32,16,tx,.2);
  tier(gold,6.16,.45,.45,.12,16,tx,.2);
  for(let i=0;i<10;i++){
    const a=i*Math.PI/5;
    rod(brass,[tx+.18*Math.sin(a),5.84,.2+.18*Math.cos(a)],[tx+.39*Math.sin(a),6.12,.2+.39*Math.cos(a)],.028);
  }

  // Soft pig silhouette. The warm copper inlays keep the face readable in shade.
  oval(jade,[0,4.93,.045],[1.13,1.025,1.01],undefined,32);
  for(const s of [-1,1]){
    oval(sea,[s*.91,5.57,-.02],[.36,.48,.26],[0,0,-s*.49]);
    oval(0xc78362,[s*.978,5.615,.154],[.224,.302,.095],[0,0,-s*.49]);
    oval(black,[s*.475,4.98,.96],[.092,.14,.058]);
    oval(ivory,[s*.495,5.032,1.01],[.029,.036,.021]);
    oval(0xd89370,[s*.666,4.75,.836],[.159,.074,.039],[0,s*.61,0]);
  }
  oval(mint,[0,4.79,1.04],[.428,.295,.205],undefined,24);
  for(const s of [-1,1]) oval(deep,[s*.16,4.80,1.234],[.064,.093,.024]);
  line(black,.023,[[-.17,4.44,.91],[0,4.38,.91],[.17,4.44,.91]]);
  // Seven faceted sun rays, crown windows and a tiny star.
  tier(deep,5.72,.94,.87,.25,32);
  tier(brass,5.61,.961,.961,.061,32);
  tier(mint,5.87,.90,.91,.075,32);
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8;
    oval(gold,[.921*Math.sin(a),5.736,.921*Math.cos(a)],[.05,.083,.05]);
  }
  star(0,5.79,.982,.156);
  for(let i=-3;i<=3;i++){
    const a=i*.418, h=i%2===0?1.52:1.41;
    rod(i%2===0?jade:sea,[.76*Math.sin(a),5.54+.28*Math.cos(a),-.16],
      [h*Math.sin(a),5.54+h*Math.cos(a),-.16],.172,.01,5);
  }
  const figure = batch('Lady Liberty',{metalness:.19,roughness:.73,unique:true});
  // Local torch bounce on bronze. Compute in object space, leaving other
  // scene materials and the two-light mobile budget untouched.
  const glowStrength = { value: .4 };
  for (const material of [figure.userData.__styleEntry.toonMat,figure.userData.__styleEntry.stdMat]) {
    const compile = material.onBeforeCompile;
    material.onBeforeCompile = shader => {
      compile.call(material,shader);
      shader.uniforms.libertyGlow = glowStrength;
      shader.vertexShader = 'varying float vTorch;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        vec3 delta = vec3(-1.58,6.56,.34)-position;
        float facing = max(0.,dot(normal,normalize(delta)));
        vTorch = (.13 + .87*facing)/(1.+dot(delta,delta)*.58);
      `);
      shader.fragmentShader = 'varying float vTorch; uniform float libertyGlow;\n' + shader.fragmentShader.replace(
        '#include <emissivemap_fragment>', `
        #include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(1.,.48,.11)*vTorch*libertyGlow;
      `);
    };
    material.customProgramCacheKey = () => 'libertyTorch';
  }

  // Curved golden flame, leaning a little to one side.
  const fire=new THREE.Group();
  fire.position.set(tx,6.2,.2);
  root.add(fire);
  function tongue(color,offset,height,width,lean) {
    const g=new THREE.SphereGeometry(1,20,14);
    const pos=g.attributes.position;
    for(let i=0;i<pos.count;i++){
      const f=(pos.getY(i)+1)*.5;
      const r=width*(1.28-f);
      pos.setXYZ(i,pos.getX(i)*r+lean*f*f-.1*Math.sin(6*f),height*f,pos.getZ(i)*r);
    }
    g.computeVertexNormals();
    const flame=style.makeMesh(g,{color,emissive:color,emissiveIntensity:.65,useGrain:false,castShadow:false,rimStrength:0,unique:true});
    flame.position.set(...offset);
    fire.add(flame);
  }
  tongue(0xff8c26,[0,0,0],1.13,.365,.12);
  tongue(0xffc336,[.19,0,.04],.72,.224,.07);
  tongue(0xffed88,[-.035,0,.203],.74,.238,.05);
  glow.addHalo(fire,v(0,.45,0),4.9,{alwaysOn:true,maxOpacity:.82});
  return {root,dir,view,update(dt,t){
    glowStrength.value = .42 + .042*Math.sin(t*4.1);
    fire.scale.y=1+.047*Math.sin(t*4.1)+.025*Math.sin(t*7.4);
    fire.rotation.z=.055*Math.sin(t*2.6);
  }};
}
