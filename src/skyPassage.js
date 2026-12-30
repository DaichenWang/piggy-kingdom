import * as T from '../vendor/three.module.min.js';
import {mergeGeometries} from '../vendor/BufferGeometryUtils.js';
const V=(...v)=>new T.Vector3(...v);
const {sin,cos,PI}=Math;
const S=T.MathUtils.smoothstep;
function miniature(island){
  const globe=new T.Group(), R=island?7.7:9.6;
  const geo=new T.SphereGeometry(R,112,72),p=geo.attributes.position,colors=[];
  const n=V();
  for(let i=0;i<p.count;i++){
    n.fromBufferAttribute(p,i).normalize();
    const {x,y,z}=n;
    const grain=.027*sin(x*43+cos(y*41))*cos(z*48+y*22);
    const coast=island?.58-Math.hypot(x*1.14,(y-.19)*.79)+.055*sin(12*y+4*x)+grain:
      .18+.22*cos(x*6+z)+.19*sin(8*y+cos(8*z))+.11*sin(x*11-y*4)+grain;
    const height=Math.max(0,coast);
    const peak=island?Math.max(0,1-Math.hypot(x+.09,y-.41)*3.35):Math.max(0,1-Math.hypot(x-.34,y-.43)*3.32);
    const h=height*.92+peak*1.58;
    const color=new T.Color(0x155379).lerp(new T.Color(0x4dd3c4),S(coast,-.23,-.01));
    color.lerp(new T.Color(0xffdc98),S(coast,-.01,.022));
    color.lerp(new T.Color(island?0x418967:0x8bb762),S(coast,.025,.086));
    color.lerp(new T.Color(island?0x684955:0xfbf1df),S(peak,.12,.62));
    if(island&&peak>.81)color.set(0xff7537);
    color.multiplyScalar(.97+grain*2);
    colors.push(...color.toArray());
    p.setXYZ(i,x*(R+h),y*(R+h),z*(R+h));
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
  globe.add(new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.87})));
  const clouds=[];
  for(let i=0;i<25;i++){
    const theta=i*2.39996, y=(i+.5)/12.5-1, r=Math.sqrt(1-y*y);
    for(let j=-2;j<=2;j++){
      const a=theta+j*.079;
      clouds.push(new T.IcosahedronGeometry(1,1).scale(.63,.24+.19*cos(j),.44)
        .rotateY(a).translate(r*sin(a)*(R+1.17),y*(R+1.17)+.09*sin(j),r*cos(a)*(R+1.17)));
    }
  }
  const bank=new T.Mesh(mergeGeometries(clouds),new T.MeshLambertMaterial({color:0xfff0df}));
  globe.add(bank);
  const rim=new T.Mesh(new T.SphereGeometry(R+1.05,64,36),new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`varying float edge;
      void main(){vec4 p=modelViewMatrix*vec4(position,1.);
      edge=pow(1.-max(dot(normalMatrix*normal,normalize(-p.xyz)),0.),3.);
      gl_Position=projectionMatrix*p;}`,
    fragmentShader:`varying float edge;void main(){gl_FragColor=vec4(.31,.69,.95,.54*edge);}`
  }));
  globe.add(rim);
  const colorMesh=(geo,c)=>new T.Mesh(geo,new T.MeshStandardMaterial({color:c}));
  const landmark=new T.Group();
  if(island){
    const cone=colorMesh(new T.CylinderGeometry(.57,2.15,1.98,28),0x735565);
    cone.position.y=.94;
    const lava=new T.Mesh(new T.TorusGeometry(.49,.085,8,32),new T.MeshBasicMaterial({color:0xff8e39}));
    lava.rotation.x=PI/2;lava.position.y=1.95; landmark.add(cone,lava);
    for(let i=0;i<8;i++){
      const puff=colorMesh(new T.IcosahedronGeometry(.16+i*.041,1),0xb49796);
      puff.position.set(.035*i*i,2.2+i*.32,.18*sin(i)); landmark.add(puff);
    }
  }else{
    const tower=colorMesh(new T.CylinderGeometry(.66,.8,1.46,20),0xffe4ae);
    tower.position.y=.73;
    const dome=colorMesh(new T.SphereGeometry(.69,24,12,0,2*PI,0,PI/2),0x305990);
    dome.position.y=1.45;
    const orbit=colorMesh(new T.TorusGeometry(.62,.042,8,32),0xfac354);
    orbit.position.y=2.24;orbit.rotation.x=1.07;
    landmark.add(tower,dome,orbit);
    for(let i=0;i<9;i++){
      const tree=colorMesh(new T.ConeGeometry(.32,.85+i%3*.3,8),0x275a48);
      tree.position.set(1.4*sin(i*2.4),.55,1.4*cos(i*2.4));landmark.add(tree);
    }
  }
  const normal=island?V(-.09,.41,.907).normalize():V(-.27,.68,.68).normalize();
  landmark.position.copy(normal).multiplyScalar(R+.25);
  landmark.quaternion.setFromUnitVectors(V(0,1,0),normal);
  globe.add(landmark);
  globe.position.set(island?19:-19,-4,-12);
  return {globe,bank};
}

export function crossing(){
  const scene=new T.Scene();
  const sky=new T.Mesh(new T.SphereGeometry(124,40,24),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 dir;void main(){
      vec3 d=normalize(dir);float k=smoothstep(-.42,.44,d.y+.14*d.x);
      vec3 c=mix(vec3(.79,.34,.21),vec3(.059,.096,.27),smoothstep(0.,.62,k));
      c=mix(c,vec3(.008,.021,.085),smoothstep(.54,1.,k));
      float l=distance(d,normalize(vec3(-.43,-.22,-1.)));
      gl_FragColor=vec4(c+vec3(1.,.64,.27)*(.025/(l+.032)+1.-smoothstep(.056,.058,l)),1.);
      #include <colorspace_fragment>
    }`
  }));
  scene.add(sky);
  const stars=[];
  for(let i=0;i<1900;i++)stars.push(Math.random()*140-70,Math.random()*54-15,-28-Math.random()*38);
  scene.add(new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(stars,3)),
    new T.PointsMaterial({size:.067,color:0xffedce,transparent:true,opacity:.77})));
  const sun=new T.DirectionalLight(0xffd4a2,3.12);sun.position.set(-6,9,5);
  scene.add(sun,new T.HemisphereLight(0xffefd4,0x8a96d2,1.53));
  const worlds=[miniature(false),miniature(true)];
  worlds.forEach(w=>scene.add(w.globe));
  scene.userData.tick=u=>worlds.forEach(({globe,bank},i)=>{
    globe.rotation.y=(u-.5)*.36*(i?1:-1);
    bank.rotation.y=.48*u;
  });
  return scene;
}
