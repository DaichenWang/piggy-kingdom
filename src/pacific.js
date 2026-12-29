import * as T from '../vendor/three.module.min.js';
import {GLTFLoader} from '../vendor/GLTFLoader.js?v=68';
import {airport} from './terminal.js';
import {terrain,tanna,distanceToRim,sea} from './tanna.js';
import {TRAVEL_MEMORIES} from './dialogues.js?v=73';
import {wash} from './lighting.js?v=73';
const v=(...a)=>new T.Vector3(...a);
const {sin,cos,PI,hypot}=Math;
const S=T.MathUtils.smoothstep;
function crossing(){
  const scene=new T.Scene();scene.background=new T.Color(0x253357);
  const stars=[];
  for(let i=0;i<2300;i++)stars.push(Math.random()*116-58,Math.random()*68-34,Math.random()*70-54);
  scene.add(new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(stars,3)),new T.PointsMaterial({size:.079,color:0xffefc5})));
  const sun=new T.DirectionalLight(0xffcd93,2.6);sun.position.set(-6,9,4);
  scene.add(sun,new T.HemisphereLight(0xffecdd,0x7788ed,1.7));
  for(const s of [-1,1]){
    const g=new T.IcosahedronGeometry(s<0?10:6,26),p=g.attributes.position,c=[];
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      const n=sin(.67*x+cos(y))+cos(.84*y+sin(z))+sin(z*.84);
      const land=s===1?n>1.3:n>-.25;
      const col=new T.Color(land?(n>2?0xbca795:0x7bb86e):0x359bb0);
      col.lerp(new T.Color(0xfff7e4),S(sin(y*2+sin(x)+cos(z))+.38*sin(x*2),.94,1.37));
      c.push(col.r,col.g,col.b);
    }
    g.setAttribute('color',new T.Float32BufferAttribute(c,3));
    const ball=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,flatShading:true}));
    ball.position.set(s*24,-6,-11);scene.add(ball);
  }
  return scene;
}
export async function pacific({scene,renderer,camera,styleManager,world,queenModel,generalModel,leave,home,audio}){
  const assets=(await new GLTFLoader().loadAsync('./assets/models/pacific.glb?v=73')).scene;
  const hub=airport(scene,assets,styleManager,world);
  let isle,field,space,ship;
  const cam=new T.PerspectiveCamera(46,camera.aspect,.075,300);
  const ui=document.createElement('section');ui.id='pacific';document.body.append(ui);
  ui.innerHTML=`<div id="pass">
  <button id="cancelAir" aria-label="关闭">×</button>
  <small>✈　PIGGY AIR　 /　双人登机牌</small>
  <h2></h2><div class="route"></div><div class="details"></div>
  <div class="stamp">已验票<br>CHECKED</div>
  <p></p><div id="later">B 口　美国　筹备中　　 C 口　澳洲　筹备中</div><button id="board"></button></div>
  <div id="airTop"></div><button id="skipAir">跳过飞行 ›</button>
  <div id="islandNav"><button id="globe">全景</button><button id="crater">亚苏尔火山</button><button id="plains">月色灰原</button><button id="beach">黑沙海岸</button><button id="back">白草机场</button></div>
  <div id="stick"><i></i></div><div id="islandLine"></div><button id="islandAction"></button><div id="fadeAir"></div>`;
  const $=s=>ui.querySelector(s);
  const pigs=[queenModel,generalModel],held=new Set();
  let mode='home',returning=false,time=0,clock=0,stage=0,drag,stick,dx=0,dz=0;
  let overview=false,orbit=0,x=0,z=0,yaw=0,pitch=.37,memory=-1,followX=0,followZ=0;
  const islandCam=v();
  const spot=()=>hypot(x+1.77,z-9.55)<3.55?'gate':distanceToRim(x,z)<6.55?'rim':'walk';
  function state(next){
    mode=next;ui.dataset.mode=next;document.body.classList.toggle('airborne',next!=='home');
    held.clear();drag=stick=null;dx=dz=0;$('#stick i').style.transform='';
    $('#fadeAir').style.opacity=0;
  }
  function checkIn(){
    if(mode!=='home'&&mode!=='island')return;
    returning=mode==='island';
    leave();state('pass');stage=0;$('#later').hidden=returning;
    $('#pass h2').textContent=returning?'塔那岛　✈　猪猪国':'猪猪国　✈　塔那岛';
    $('.route').textContent=returning?'TAH    ·    PK 702    ·    PIG':'PIG    ·    PK 701    ·    TAH';
    $('.details').textContent=(returning?'白草机场':'猪猪国国际机场')+'　 /　A 口　 /　DHC-6 双水獭';
    $('#pass p').textContent=returning?'售票员猪猪　「回家的两张票，还是靠窗的位置。」':'售票员猪猪　「两位去瓦努阿图吗？我给你们留了能看见火山的座位。」';
    $('#board').textContent='领取双人机票';$('#pass').classList.remove('checked');
    if(!isle){isle=tanna();field=airport(isle.scene,assets,styleManager);space=crossing();ship=hub.plane.clone();space.add(ship)}
  }
  function cancel(){state(returning?'island':'home')}
  $('#cancelAir').onclick=cancel;
  function board(){
    audio.playSoftClick();
    if(!stage){
      stage=1;$('#board').textContent='交给售票员验票';
      $('#pass p').textContent='猪猪国王　＆　猪猪将军　 /　座位 01A · 01B';return;
    }
    if(stage===1){
      stage=2;$('.stamp').textContent='✓ 已验票';
      $('#pass').classList.add('checked');$('#pass p').textContent='售票员猪猪　「两张票都验好啦。请登机，系好安全带！」';
      $('#board').textContent='登机出发　✈';return;
    }
    pigs.forEach(p=>p.root.visible=false);
    for(const a of [hub.plane,field.plane,ship])a.getObjectByName('Travellers').visible=true;
    state('flight');time=0;
    $('#airTop').textContent=returning?'PK 702　 /　塔那岛 → 猪猪国':'PK 701　 /　猪猪国 → 瓦努阿图';
  }
  $('#board').onclick=board;
  function globe(on){
    overview=on;isle.overview(on);
    $('#globe').textContent=on?'落地':'全景';
    ui.classList.toggle('orbit',on);
  }
  $('#globe').onclick=()=>globe(!overview);
  function place(X,Z,Y=0,P=.37){
    globe(false);
    x=X;z=Z;yaw=Y;pitch=P;memory=-1;
    followX=x+1.2*cos(yaw);followZ=z-1.2*sin(yaw);
    islandCam.set(0,0,0);
  }
  $('#crater').onclick=()=>{place(-1.81,-1.02,-.31,.94);isle.volcano.erupt(clock)};
  $('#plains').onclick=()=>place(11.1,-2.41,1.24,.22);
  $('#beach').onclick=()=>place(14.07,2.22,.33,.36);
  $('#back').onclick=()=>place(-1.77,11.88);
  function arrive(){
    for(const a of [hub,field]){a.plane.getObjectByName('Travellers').visible=false;a.plane.position.set(5.31,.065,0);a.plane.rotation.set(0,0,0)}
    pigs.forEach(p=>{(returning?scene:isle.scene).add(p.root);p.root.visible=true});
    if(returning){state('home');home()}
    else{state('island');place(.9,10.78,0,.49);isle.volcano.erupt(clock)}
  }
  $('#skipAir').onclick=arrive;
  function act(){
    if(spot()==='gate')checkIn();
    else if(spot()==='rim'){memory=clock;isle.volcano.erupt(clock)}
    else $('#crater').click();
  }
  $('#islandAction').onclick=act;
  function key(e){
    if(mode==='home')return;
    e.stopImmediatePropagation();
    if(e.type==='keyup'){held.delete(e.code);return}
    if(e.code!=='Tab')e.preventDefault();
    held.add(e.code);
    if(e.repeat)return;
    if(mode==='pass'){
      if(e.code==='Escape')cancel();
      if(['Enter','KeyE'].includes(e.code))board();
    }else if(mode==='flight'&&e.code==='Escape')arrive();
    else if(mode==='island'&&e.code==='KeyM')globe(!overview);
    else if(mode==='island'&&e.code==='KeyE'){if(overview)globe(false);else act()}
  }
  for(const k of ['keydown','keyup'])window.addEventListener(k,key,true);
  window.addEventListener('blur',()=>{held.clear();dx=dz=0});
  ui.onpointerdown=e=>{
    if(mode!=='island'||e.target.closest('button'))return;
    ui.setPointerCapture(e.pointerId);
    const start={id:e.pointerId,x:e.clientX,y:e.clientY};
    if(e.target.closest('#stick'))stick=start;else drag=start;
  };
  ui.onpointermove=e=>{
    if(drag?.id===e.pointerId){
      yaw-=(e.clientX-drag.x)*.006;pitch=T.MathUtils.clamp(pitch+(e.clientY-drag.y)*.005,.12,1.26);
      drag.x=e.clientX;drag.y=e.clientY;
    }
    if(stick?.id===e.pointerId){
      dx=(e.clientX-stick.x)/32;dz=(e.clientY-stick.y)/32;
      const n=Math.max(1,hypot(dx,dz));dx/=n;dz/=n;
      $('#stick i').style.transform='translate('+dx*31+'px,'+dz*31+'px)';
    }
  };
  ui.onpointerup=ui.onpointercancel=e=>{
    if(stick?.id===e.pointerId){stick=null;dx=dz=0;$('#stick i').style.transform=''}
    if(drag?.id===e.pointerId)drag=null;
  };
  function pointCamera(from,to,up=v(0,1,0)){
    cam.position.copy(from);cam.up.copy(up);cam.lookAt(to);
  }
  function flight(dt){
    time+=dt;
    if(time>=14){arrive();return}
    const landing=time>=9,ground=landing||time<4.5;
    const away=returning!==landing;
    $('#fadeAir').style.opacity=Math.max(0,1-Math.min(Math.abs(time-4.5),Math.abs(time-9))/.45);
    if(ground){
      const a=away?field:hub;
      const u=landing?(14-time)/5:time/4.5;
      const reverse=landing&&away;
      const lift=Math.max(0,u-.43);
      const b=a.plane;
      b.position.set(5.31,.065+lift*lift*38,(landing&&!reverse?-1:1)*u*u*32);
      b.rotation.order='YXZ';
      b.rotation.y=reverse?PI*S(u,0,.25):0;
      b.rotation.x=(landing?.085:-.29)*S(u,.4,.67);
      a.rotors.forEach(m=>m.rotation.z+=dt*37);
      const {x,y,z}=b.position;
      const wide=cam.aspect<1?1.6:1;
      pointCamera(a.point(x+wide*(8.1+u*3),y+wide*(3.7+u*6),z+wide*(landing?9:6-14*u)),a.point(x,y+1.17,z),v(0,1,0).applyQuaternion(a.base.quaternion));
      renderer.render(away?isle.scene:scene,cam);
    }else{
      const u=(time-4.5)/4.5,s=returning?-1:1;
      ship.position.set((u-.5)*42*s,1.8*sin(u*PI),0);
      ship.rotation.set(0,s*PI/2,-.31*sin(u*PI*2));
      ship.children.filter(o=>o.name==='Rotor').forEach(m=>m.rotation.z+=dt*38);
      pointCamera(v(ship.position.x+s*(5-10*u),4,cam.aspect<1?18:10),ship.position.clone().add(v(0,1,0)));
      renderer.render(space,cam);
    }
  }
  function island(dt){
    if(overview){
      orbit+=dt*.14;
      const rad=Math.max(83,69/cam.aspect);
      pointCamera(v(sin(orbit)*rad*.62,rad*.785-14,cos(orbit)*rad*.62),v(0,-14,0));
      $('#airTop').textContent='瓦努阿图　 /　塔那岛全景';
      renderer.render(isle.scene,cam);return;
    }
    const key=(a,b)=>+(held.has(a)||held.has(b));
    const h=dx+key('KeyD','ArrowRight')-key('KeyA','ArrowLeft'),f=dz+key('KeyS','ArrowDown')-key('KeyW','ArrowUp');
    const stride=dt*(held.has('ShiftLeft')?6:3.6)/Math.max(1,hypot(h,f));
    const X=x+(h*cos(yaw)+f*sin(yaw))*stride,Z=z+(f*cos(yaw)-h*sin(yaw))*stride;
    function walkable(a,b){
      return hypot(a,b)<19.9 && distanceToRim(a,b)>4.59 && terrain(a,b)>sea(hypot(a,b))+.09 &&
        !(a>-4&&a<.38&&b>6.15&&b<10.04) && !(Math.abs(a-4.09)<.88&&Math.abs(b-9)<2.4);
    }
    if(walkable(X,z))x=X;if(walkable(x,Z))z=Z;
    const gap=hypot(followX-x,followZ-z);
    if(gap>1.52){followX+=(x-followX)*(1-1.52/gap);followZ+=(z-followZ)*(1-1.52/gap)}
    const moving=hypot(h,f)>.04;
    pigs.forEach((p,i)=>{
      const a=i?followX:x,b=i?followZ:z;
      p.root.position.set(a,terrain(a,b)+.03,b);
      p.root.rotation.set(0,yaw+(moving?Math.atan2(h,f):PI),0);
      p.animate(clock,moving?.8:0,false,false,0,0,false,'ghibli');
    });
    const here=spot(),r=distanceToRim(x,z);
    const look=v(x,terrain(x,z)+1,z);
    const dist=cam.aspect<1?12:9.55;
    const target=look.clone().add(v(sin(yaw)*cos(pitch),sin(pitch),cos(yaw)*cos(pitch)).multiplyScalar(dist));
    target.y=Math.max(target.y,terrain(target.x,target.z)+1.35);
    if(!islandCam.lengthSq())islandCam.copy(target);
    islandCam.lerp(target,1-Math.exp(-dt*11));
    pointCamera(islandCam,look.clone().add(v(-sin(yaw),0,-cos(yaw)).multiplyScalar(here==='rim'?2.9:1.4)));
    const line=memory>=0&&TRAVEL_MEMORIES.yasur.lines[Math.floor((clock-memory)/4)];
    $('#islandLine').textContent=line?line.speaker+'　'+line.text:'';
    $('#airTop').textContent='瓦努阿图  /  塔那岛　·　'+(here==='gate'?'白草机场':r<6.55?'亚苏尔火山':r<10||x>7&&z<.5&&z>-8?'月色灰原':terrain(x,z)<-.55?'黑沙海岸':'南洋椰林');
    $('#islandAction').textContent=here==='gate'?'E　验票回猪猪国':here==='rim'?'E　山里飞出的星星':'E　前往火山口';
    renderer.render(isle.scene,cam);
  }
  state('home');
  return {point:hub.point,checkIn,frame(dt,t){
    hub.clerk.animate(t,mode==='pass');
    if(mode==='home')return false;
    clock+=dt;
    cam.aspect=camera.aspect;cam.updateProjectionMatrix();
    field.clerk.animate(clock,mode==='pass');
    isle.update(dt,clock);
    wash.uPaint.value=false;
    if(mode==='flight')flight(dt);
    else if(mode==='island'||returning)island(dt);
    else renderer.render(scene,camera);
    return true;
  }};
}
