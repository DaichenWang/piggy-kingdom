import * as T from '../vendor/three.module.min.js';
import {crossing} from './skyPassage.js?v=78';

export function atlas(renderer,air,overview,land,clear) {
  const pane=document.createElement('section');
  pane.id='planet-picker';
  pane.innerHTML='<button class="pull">星球旅行　·　向外滚动 ↗</button><div><small>旅  行  手  记　 /　01 — 02</small><button>猪猪国</button><button>瓦努阿图</button><footer><button>返回全景</button><button>降落</button></footer></div>';
  document.body.append(pane);
  const [pull,one,two,back,go]=pane.querySelectorAll('button');
  let sky,open=false,origin,focus,time,landing;
  const camera=new T.PerspectiveCamera(50,1,.1,300);
  function select(i){
    focus=i;
    [one,two].forEach((b,n)=>b.setAttribute('aria-pressed',String(n===i)));
    go.textContent=focus===origin?'回到原地':'飞往'+[one,two][focus].textContent+' →';
  }
  function enter(){
    if(open||!overview())return;
    sky??=crossing();
    open=true;time=landing=0;origin=Number(air.mode==='island');
    clear();select(1-origin);
    document.body.classList.add('choosing');
    pane.classList.add('spread');
  }
  function close(){
    document.body.classList.remove('choosing');
    pane.classList.remove('spread');
    open=false;
  }
  function start(){if(!landing)landing=.001;}
  pull.onclick=enter;one.onclick=()=>select(0);two.onclick=()=>select(1);
  go.onclick=start;back.onclick=close;
  window.addEventListener('wheel',e=>{
    if(!open&&(!overview()||e.deltaY<=0||e.target.closest?.('.side-panel,#toolbox-drawer')))return;
    e.preventDefault();e.stopImmediatePropagation();
    if(!open)enter();
  },{capture:true,passive:false});
  window.addEventListener('keydown',e=>{
    if(!open)return;
    e.preventDefault();e.stopImmediatePropagation();
    if(e.repeat||landing)return;
    if(['KeyM','Escape'].includes(e.code))close();
    if(e.code==='ArrowLeft')select(0);
    if(e.code==='ArrowRight')select(1);
    if(['Enter','Space'].includes(e.code))start();
  },true);
  return dt=>{
    pane.hidden=!open&&!overview();
    if(!open)return false;
    time+=dt;
    if(landing)landing+=dt;
    const s=T.MathUtils.smoothstep;
    const zoom=1-s(time,0,1.18),inward=s(landing,0,1);
    const aspect=innerWidth/innerHeight;
    camera.aspect=aspect;camera.updateProjectionMatrix();
    const x=19*((2*origin-1)*zoom+(2*focus-1)*inward);
    camera.position.set(x,-4, T.MathUtils.lerp(Math.max(48,77/aspect),11,Math.min(1,zoom+inward))-12);
    camera.lookAt(x,-4,-12);
    sky.userData.tick(.5+time*.12);renderer.render(sky,camera);
    if(landing>1){close();land();if(origin!==focus)air.transfer(focus===0);}
    return true;
  };
}
