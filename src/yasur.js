import * as THREE from '../vendor/three.module.min.js';
const {sin,cos}=Math;
const smooth=THREE.MathUtils.smoothstep;
export const YASUR_Z = -27.0;

export function eruption(scene){
  const root=new THREE.Group();
  root.position.set(0,-8.89,YASUR_Z);
  scene.add(root);
  const hearth=new THREE.PointLight(0xff6022,12,10);
  hearth.position.y=11.6;
  root.add(hearth);
  const lava=new THREE.ShaderMaterial({
    uniforms:{t:{value:0}},
    vertexShader:'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 p;uniform float t;
    void main(){
      float u=sin(17.*p.x+sin(23.*p.z+t*3.)+t)+sin(p.z*18.+p.x*5.-t*3.);
      float core=1.-smoothstep(.12,.63,length(p.xz)+.084*u);
      vec3 c=mix(vec3(.29,.023,.009),vec3(1.,.24,.012),core);
      c+=vec3(1.,.69,.14)*smoothstep(.95,1.8,u)*core;
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`
  });
  for(const side of [-1,1]){
    const vent=new THREE.Mesh(new THREE.SphereGeometry(.61,24,12),lava);
    vent.scale.y=.15;
    vent.position.set(side*1.64,10.56,side*.24);
    root.add(vent);
  }
  let seed=257100;
  const random=()=> (seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296;
  const dummy=new THREE.Object3D();
  const color=new THREE.Color();
  function instances(n,mat,geo=new THREE.IcosahedronGeometry(1)) {
    const mesh=new THREE.InstancedMesh(geo,mat,n);
    mesh.frustumCulled=false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    root.add(mesh);
    return mesh;
  }
  const jets=instances(132,new THREE.MeshBasicMaterial());
  // Overlapping, wind-sheared ash lobes with a translucent broken edge.
  const smoke=instances(48,new THREE.ShaderMaterial({
    transparent:true, depthWrite:false,
    uniforms:{night:{value:0}},
    vertexShader:`
      varying vec2 p;
      varying vec3 tint;
      varying float age;
      void main(){
        p=position.xy;
        vec4 center=modelViewMatrix*instanceMatrix[3];
        age=(instanceMatrix[3].y-11.3)/15.;
        tint=instanceColor;
        center.xy+=p*length(instanceMatrix[1].xyz)*vec2(1.24,1.);
        gl_Position=projectionMatrix*center;
      }`,
    fragmentShader:`
      varying vec2 p;
      varying vec3 tint;
      varying float age;
      uniform float night;
      void main(){
        float d=length(p)+.072*sin(p.x*8.+age*23.)*cos(p.y*9.);
        float body=(1.-smoothstep(.54,.92,d))*.52+(1.-smoothstep(.75,.82,d))*.28;
        vec3 c=tint*mix(1.,.19,night)*(.93+.36*p.y);
        c+=vec3(.52,.046,.004)*(1.-smoothstep(.04,.32,age));
        gl_FragColor=vec4(c,body*(1.-smoothstep(.48,1.,age)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }),new THREE.PlaneGeometry(2,2));
  const debris=Array.from({length:jets.count},(_,i)=>{
    const a=random()*Math.PI*2, speed=.21+random()*1.18;
    return {side:i%3===0, delay:random()*.48, vy:8+random()*9, dx:cos(a)*speed,
      dz:sin(a)*speed, size:.028+random()**3*.118, spark:i%5===0};
  });
  const plumes=Array.from({length:smoke.count},(_,i)=>({
    phase:i/smoke.count, scale:.55+random()*.75, offset:random()*6.28
  }));
  const soot=new THREE.Color('#695865'), vapour=new THREE.Color('#c5afa3');
  const ember=new THREE.Color('#f45c32'), coal=new THREE.Color('#812722'), hot=new THREE.Color('#ffda65');
  let start=0;
  function update(dt,elapsed,nightFactor) {
    smoke.material.uniforms.night.value=nightFactor;
    const t=elapsed-start;

    lava.uniforms.t.value=t;
    const cycle=t%7.8;
    const pulse=Math.exp(-cycle*1.9)+.68*Math.exp(-((cycle+4.6)%7.8)*2.1);
    hearth.intensity=14+.1*sin(elapsed*7)+pulse*19;
    let count=0;
    for(const b of debris){
      const age=b.spark ? (t+b.delay*4)%1.55 : (cycle+(b.side?4.6:0))%7.8-b.delay;
      const vy=b.vy*(b.spark ? .53:b.side ? .85:1);
      const dy=age*(vy-8*age);
      if(age<0 || dy<0) continue;
      dummy.position.set((b.side ? 1.66:-1.62)+b.dx*age,10.78+dy,(b.side ? .31:-.25)+b.dz*age);
      dummy.rotation.set(age*4,b.dx,age*2);
      dummy.scale.setScalar(b.size*(b.spark ? .6:1));
      dummy.scale.y*=1+Math.abs(vy-16*age)*.13;
      dummy.updateMatrix();
      jets.setMatrixAt(count,dummy.matrix);
      color.copy(hot).lerp(ember,Math.min(1,age*.98)).lerp(coal,smooth(age,.95,2.1));
      jets.setColorAt(count++,color);
    }
    jets.count=count;
    jets.instanceMatrix.needsUpdate=true;
    if(jets.instanceColor) jets.instanceColor.needsUpdate=true;
    for(let i=0;i<plumes.length;i++){
      const b=plumes[i], f=(elapsed*.115+b.phase)%1, a=b.offset+f*3;
      const k=b.scale*(.56+f*2.48)*(1-smooth(f,.72,1));
      dummy.position.set(.42+f*3+f*f*10+cos(a)*(.45+f*2),11.3+f*15,-1.2-f*3+sin(a)*(.55+f));
      dummy.rotation.set(a,b.offset,f);
      dummy.scale.set(k*1.15,k,k);
      dummy.updateMatrix();
      smoke.setMatrixAt(i,dummy.matrix);
      color.copy(soot).lerp(vapour,f).lerp(ember,(1-smooth(f,.06,.32))*.85);
      smoke.setColorAt(i,color);
    }
    smoke.instanceMatrix.needsUpdate=smoke.instanceColor.needsUpdate=true;
  }
  return {root,update,
    erupt(elapsed){ start=elapsed; }};
}
