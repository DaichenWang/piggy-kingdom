import * as T from '../vendor/three.module.min.js';
import {group,craft,V} from './craft.js?v=78';
import {normal,orientation,courtDir,grading} from './courtSite.js?v=78';
const {sin,cos,PI,abs}=Math;
const ice=0xfff9ec,navy=0x133353;
function buildCourt(root){
  const b=craft(root);
  b.box(0x2684c3,0,-.059,0,12.4,.11,20.4);
  b.box(0x1055a0,0,0,0,7.6,.01,16.46);
  for(const s of [-1,1]){
    for(const x of [3.8,2.85])b.box(ice,s*x,.009,0,.045,.008,16.48);
    b.box(ice,0,.009,s*8.23,7.65,.008,.07);
    b.box(ice,0,.009,s*4.43,5.73,.008,.048);
    b.box(ice,0,.009,s*8.13,.044,.008,.16);
    b.box(navy,4.35*s,.396,0,.093,.79,.093);
    b.box(ice,4.35*s,.784,0,.107,.07,.107);
    for(let j=-1;j<2;j++)b.box(ice,5.52*s,.44,j*.16,.55,.08,.13);
    for(const z of [-.6,.6])b.box(navy,5.52*s,.22,z,.415,.44,.085);
    b.box(0x124687,5.79*s,.721,0,.082,.411,1.87);
    b.box(ice,5.79*s,.924,0,.095,.04,1.87);
  }
  b.box(ice,0,.009,0,.043,.008,8.88);
  const net=x=>.645+.119*(x/4.35)**2;
  for(let i=-50;i<=50;i++){
    const x=i*.087;
    b.box(navy,x,net(x)/2+.04,0,.012,net(x)-.08,.012);
  }
  for(let j=1;j<9;j++)b.line(navy,.007,...[-4.35,-2,0,2,4.35].map(x=>[x,j*net(x)/9,0]));
  b.line(ice,.027,...[-4.35,-2,0,2,4.35].map(x=>[x,net(x),0]));
  b.box(ice,0,.32,0,.035,.64,.04);
  b.finish();
}
function racket(y){
  const r=group(),b=craft(r);
  const frame=y?0x0645ae:0x064738,accent=y?0x42d9fc:0x8dbd70;
  const count=y?16:18,cross=y?19:20,p=y?2.46:2;
  // Superellipse for the isometric hoop. Each string ends on the inside edge.
  const power=v=>Math.sign(v)*abs(v)**(2/p);
  const rim=i=>[.289*power(cos(i*PI/24)),.85+.366*power(sin(i*PI/24)),0];
  for(const [a,z,c] of [[0,9,frame],[9,15,0x152234],[15,28,frame],[28,31,accent],[31,41,frame],[41,44,accent],[44,48,frame]]){
    b.line(c,.028,...Array.from({length:z-a+1},(_,i)=>rim(a+i)));
  }
  for(const s of [-1,1])b.line(frame,.022,[0,.227,0],[s*.075,.388,0],[s*.187,.554,0]);
  for(let i=1;i<=count;i++){
    const x=2*i/(count+1)-1;
    b.box(ice,.289*x,.85,0,.005,.732*(1-abs(x)**p)**(1/p),.005);
  }
  for(let i=1;i<=cross;i++){
    const v=2*i/(cross+1)-1;
    b.box(ice,0,.85+.366*v,0,.578*(1-abs(v)**p)**(1/p),.005,.005);
  }
  b.skirt(0x19222b,.098,.042,.049,.331);
  b.skirt(accent,.244,.05,.05,.022);
  b.skirt(y?0x22865b:0xbb3037,-.072,.055,.055,.035);
  b.finish();return r;
}
function impact(audio,bounce){
  const c=audio.ctx;
  if(!c||!audio.sfxBus)return;
  const t=c.currentTime,o=c.createOscillator(),g=c.createGain();
  o.frequency.setValueAtTime((bounce?254:585)+Math.random()*55,t);
  o.frequency.exponentialRampToValueAtTime(bounce?95:159,t+.075);
  g.gain.setValueAtTime(.001,t);g.gain.linearRampToValueAtTime(bounce?.082:.125,t+.004);
  g.gain.exponentialRampToValueAtTime(.0001,t+.136);
  o.connect(g).connect(audio.sfxBus);o.start();o.stop(t+.14);
}
export function tennis(scene,renderer,models,fashion,audio,world,clear){
  const root=group(scene);
  root.position.copy(normal).multiplyScalar(35.055);
  root.quaternion.copy(orientation);
  buildCourt(root);
  for(let x=-4.28;x<=4.3;x+=.61)world.colliders.push({dir:courtDir(x,0),radius:.18,label:'球网'});
  for(const x of [-5.55,5.55])world.colliders.push({dir:courtDir(x,0),radius:.79,label:'球椅'});
  const arena=group(root),cam=new T.PerspectiveCamera(54,1,.08,300);
  arena.visible=false;
  const ball=new T.Mesh(new T.SphereGeometry(.113,16,12),new T.MeshBasicMaterial({color:0xeaff3e}));
  const shadow=new T.Mesh(new T.CircleGeometry(.137,16),new T.MeshBasicMaterial({color:0x112748,transparent:true,opacity:.54}));
  shadow.rotation.x=-PI/2;arena.add(ball,shadow);
  const rackets=[racket(true),racket(false)];
  const panel=document.createElement('section');panel.id='rally';panel.hidden=true;
  panel.innerHTML='<header><strong></strong><button>自动对打</button><button>离场 ×</button></header><footer><small></small><button>空格 · 挥拍</button></footer>';
  document.body.append(panel);
  const [toggle,exit,tap]=panel.querySelectorAll('button');
  const score=panel.querySelector('strong'),hint=panel.querySelector('small');
  let saved,players,auto=false,side,t,streak,queued,wait,targets,best=0;
  const span=1.66,bounce=1.07;
  function reset(){
    streak=0;t=0;side=1;targets=[-.32,.28];queued=false;wait=1.25;
  }
  function begin(active){
    if(saved)return;
    clear();saved=JSON.parse(JSON.stringify(fashion.state));fashion.preview=true;
    players=active===models[0]?models:[models[1],models[0]];
    players.forEach((m,i)=>{
      arena.add(m.root);m.root.visible=true;
      const idx=models.indexOf(m);
      fashion.applySet(idx?'general':'queen','set_tennis');
      m.root.add(rackets[idx]);
    });
    document.body.classList.add('playing');panel.hidden=false;arena.visible=true;reset();
  }
  function end(){
    if(!saved)return;
    players.forEach(m=>{scene.add(m.root);m.root.rotation.set(0,0,0);});
    rackets.forEach(r=>r.removeFromParent());
    fashion.state=saved;fashion.applyAll('queen');fashion.applyAll('general');fashion.preview=false;
    arena.visible=false;saved=null;panel.hidden=true;document.body.classList.remove('playing');clear();
  }
  function hit(){if(side===1&&t>=bounce-.13&&!wait)queued=true;}
  tap.onclick=hit;exit.onclick=end;
  toggle.onclick=()=>{auto=!auto;streak=0;queued=false;toggle.textContent=auto?'亲自接球':'自动对打';};
  window.addEventListener('keydown',e=>{
    if(!saved)return;
    e.stopImmediatePropagation();e.preventDefault();
    if(e.repeat)return;
    if(e.code==='Escape')end();
    if(e.code==='Space'||e.code==='KeyE')hit();
  },true);
  function frame(dt,elapsed){
    if(!saved)return false;
    audio.field?.mix("dirt");
    if(wait>0){
      wait=Math.max(0,wait-dt);
      if(!wait)impact(audio,false);
    }else{
      const old=t;t+=dt;
      if(old<bounce&&t>=bounce)impact(audio,true);
      if(t>=span){
        if(side===1&&!auto&&!queued){reset();wait=2;}
        else{
          if(side===1){streak++;if(!auto)best=Math.max(best,streak);}
          impact(audio,false);targets[side]=(Math.random()-.5)*3.3;
          t-=span;side=1-side;queued=false;
        }
      }
    }
    const u=t/span,from=targets[side],to=targets[1-side];
    const h=t<bounce?.92-.8*t/bounce+4.3*t*(bounce-t):.12+.8*(t-bounce)/(span-bounce)+2.9*(t-bounce)*(span-t);
    ball.position.set(T.MathUtils.lerp(from,to,u),h,(side?1:-1)*(2*u-1)*7.52);
    shadow.position.set(ball.position.x,.021,ball.position.z);
    players.forEach((m,i)=>{
      const sign=i?1:-1,delta=i===side?t:t-span;
      const x=targets[i]-sign*1.35,dist=x-m.root.position.x;
      m.root.position.set(wait?x:m.root.position.x+T.MathUtils.clamp(dist,-dt*4,dt*4),.016,-sign*8.04);
      m.root.rotation.set(0,i?0:PI,0);
      const ready=i||auto||queued||delta>=0;
      const swing=ready?sin(PI*T.MathUtils.clamp(delta/.33,-1,1))*.88:0;
      const follow=ready&&delta>0?sin(PI*T.MathUtils.clamp(delta/.41,0,1)):0;
      m.animate(elapsed,wait?0:Math.min(1,abs(dist)*2),false,false);
      m.applyActionPose({headYaw:.16*sign*(ball.position.x-x),rightArmX:-1.3-swing*.42,rightArmZ:.89-.52*swing,leftArmZ:-.65,bodyRoll:.06-swing*.117,hopY:.055*follow});
      const r=rackets[models.indexOf(m)];
      r.position.set(.568-.12*swing,.689+.104*follow,.34+.166*swing);
      r.rotation.set(0,-.21-swing,-1.31+.45*follow,'YXZ');
    });
    const active=side&&t>=bounce-.13;
    tap.hidden=auto;tap.classList.toggle('ready',!!active);
    tap.textContent=queued?'准备回击！':active?'现在接球 · 空格':'落地时按空格';
    hint.textContent=wait>1.25?'擦肩而过，再来一球！':auto?'自动对打中':models[0]===players[0]?'Yonex · EZONE 100  /  Blast Blue':'Wilson · Blade 98 V9  /  Emerald Night';
    score.textContent=auto?'观赛 · 回球 '+streak:'回球 '+streak+'　最佳 '+best;
    cam.aspect=innerWidth/innerHeight;
    cam.fov=Math.min(94,Math.max(49,53/cam.aspect));cam.updateProjectionMatrix();
    cam.position.copy(V(.24*ball.position.x,6.15,14.6).applyQuaternion(orientation)).add(root.position);
    cam.up.copy(normal);
    cam.lookAt(V(.12*ball.position.x,.4,3.84).applyQuaternion(orientation).add(root.position));
    renderer.render(scene,cam);return true;
  }
  return {begin,frame,near:d=>grading(d)?.mask>.92};
}
