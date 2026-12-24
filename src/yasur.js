import * as THREE from '../vendor/three.module.min.js';

// The lookout faces the two vents from the bridge side of the caldera.
const v = (x,y,z) => new THREE.Vector3(x,y,z);
const axis = v(.94,.32,-.12).normalize();
const east = axis.clone().cross(v(.538,.752,.382)).normalize();
const front = east.clone().cross(axis);
const smooth = THREE.MathUtils.smoothstep;
const {sin,cos} = Math;
const hearth = {value: 1};

export function yasurProfile(dir, baseR) {
  if (dir.dot(axis) < .93) return null;
  const r = dir.distanceTo(axis)*baseR;
  if (r >= 12.25) return null;
  const a = Math.atan2(dir.dot(east),dir.dot(front));
  // Broad shelves at the lip, radial gullies and a spreading apron of ash.
  const ridge = .45*sin(9*a+r*.39)+.33*cos(15*a-r*.5)+.22*sin(26*a+r*.6);
  const lip = 13.45 + (.67*sin(3*a)+.32*cos(7*a)+.24*ridge+.5)*(1-smooth(cos(a),.55,.92));
  const slope = THREE.MathUtils.clamp((r-3.53)/8.72,0,1);
  const flank = Math.pow(1-slope,1.48);
  const height = THREE.MathUtils.lerp(9.9,lip,smooth(r,1.76,3.03))*flank
    + (1-flank)*.45 + (ridge*1.28+.78*sin(4*a+r*.23))*sin(slope*Math.PI);
  return {r, height, ridge, mask:1-smooth(r,9.35,12.25), band:sin(height*3.6+.56*sin(6*a)+r*.7)};
}

const basalt = new THREE.Color('#433947'), cinder = new THREE.Color('#98594c');
const ash = new THREE.Color('#b28772'), sulphur = new THREE.Color('#e8a764');
const rock = new THREE.Color();
export function paintYasur(color,{r,ridge,mask,band}) {
  rock.copy(basalt).lerp(cinder, smooth(ridge+band*.23,-.38,.67)*.88);
  rock.lerp(ash, smooth(r,6.2,11)*.74);
  rock.lerp(sulphur, (1-smooth(r,2.5,3.7))*(.26+.17*band));
  color.lerp(rock,mask);
}

// Bake a local bounce mask into the terrain. Both shading modes share the
// eruption pulse without adding a point light to the entire planet.
export function lightCrater(mat, baseR) {
  const compile = mat.onBeforeCompile;
  mat.onBeforeCompile = shader => {
    compile.call(mat,shader);
    shader.uniforms.ventPos = {value:axis.clone().multiplyScalar(baseR+11.4)};
    shader.uniforms.ventPulse = hearth;
    shader.vertexShader = 'uniform vec3 ventPos; varying float heat;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 toVent=ventPos-position;
      heat=(.24+.76*max(0.,dot(normal,normalize(toVent))))*(1.-smoothstep(2.,6.2,length(toVent)));
    `);
    shader.fragmentShader = 'varying float heat; uniform float ventPulse;\n'+shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      totalEmissiveRadiance += vec3(1.,.118,.014)*heat*ventPulse;
    `);
  };
  mat.customProgramCacheKey = ()=>'yasurGround';
}

function lavaPool() {
  const mat = new THREE.ShaderMaterial({
    uniforms:{time:{value:0},pulse:hearth},
    vertexShader:`
      varying vec2 p;
      void main(){
        p=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 p;
      uniform float time,pulse;
      vec2 hash(vec2 n){
        return fract(sin(vec2(dot(n,vec2(21.7,62.3)),dot(n,vec2(46.2,15.4))))*4375.1);
      }
      void main(){
        vec2 uv=p*2.35+sin(p.yx*3.5+time*.8)*.14;
        float first=5.,second=5.;
        for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++){
          vec2 cell=vec2(float(x),float(y));
          vec2 seed=hash(floor(uv)+cell);
          vec2 q=cell+.5+.36*sin(6.28*seed+time*.68)-fract(uv);
          float d=dot(q,q);
          second=min(second,max(first,d));
          first=min(first,d);
        }
        float vents=min(length(p-vec2(-.86,.25)),length(p-vec2(.97,-.31)));
        float melt=1.-smoothstep(.18,.83,vents);
        float hot=1.-smoothstep(.015,.19,second-first);
        vec3 c=mix(vec3(.21,.012,.011),vec3(1.8,.14,.003),hot+.26);
        c+=vec3(1.5,.86,.09)*(melt+pow(hot,6.)*.42)*pulse;
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const pool=new THREE.Mesh(new THREE.CircleGeometry(3.5,48),mat);
  pool.rotation.x=-Math.PI/2;
  pool.position.y=10.75;
  return pool;
}

export function buildYasur(scene,glow,baseR) {
  const root=new THREE.Group();
  root.name='Tanna • Yasur';
  root.position.copy(axis).multiplyScalar(baseR);
  root.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(east,axis,front));
  scene.add(root);
  const pool=lavaPool();
  root.add(pool);
  glow.addHalo(root,v(0,11.65,0),11,{alwaysOn:true,maxOpacity:.87});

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
  const scree=instances(255,new THREE.MeshLambertMaterial({flatShading:true}));
  for(let i=0;i<scree.count;i++) {
    const a=random()*6.28;
    const r=i<92 ? 2.85+random()*.89 : 4+random()*6.7;
    const dir=axis.clone().addScaledVector(east,sin(a)*r/baseR).addScaledVector(front,cos(a)*r/baseR).normalize();
    const land=yasurProfile(dir,baseR);
    const h=baseR+land.height;
    const size=(.06+random()**3*.54)*(cos(a)>.58 && r<4 ? .22:1);
    dummy.position.set(dir.dot(east)*h,dir.dot(axis)*h-baseR-.03,dir.dot(front)*h);
    dummy.scale.set(size*1.22,size*(r>4?1.6:.68),size);
    dummy.rotation.set(random()*.6,a,random()*.48);
    dummy.updateMatrix();
    scree.setMatrixAt(i,dummy.matrix);
    scree.setColorAt(i,color.copy(basalt).lerp(ash,random()*.63));
  }
  scree.instanceMatrix.setUsage(THREE.StaticDrawUsage);
  scree.frustumCulled=true;
  scree.receiveShadow=true;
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
    pool.material.uniforms.time.value=elapsed;
    const cycle=t%7.8;
    const pulse=Math.exp(-cycle*1.9)+.68*Math.exp(-((cycle+4.6)%7.8)*2.1);
    hearth.value=1.05+.1*sin(elapsed*7)+pulse*1.6;
    let count=0;
    for(const b of debris){
      const age=b.spark ? (t+b.delay*4)%1.55 : (cycle+(b.side?4.6:0))%7.8-b.delay;
      const vy=b.vy*(b.spark ? .53:b.side ? .85:1);
      const dy=age*(vy-8*age);
      if(age<0 || dy<0) continue;
      dummy.position.set((b.side ? .97:-.86)+b.dx*age,10.78+dy,(b.side ? .31:-.25)+b.dz*age);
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
  return {root,dir:axis,view:axis.clone().addScaledVector(front,.104).normalize(),update,
    erupt(elapsed){ start=elapsed; }};
}
