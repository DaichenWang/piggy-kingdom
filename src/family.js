import {placeOnSphere} from './planet.js?v=77';
import {garden} from './paths.js?v=77';
import {craft,group} from './craft.js?v=77';
const {sin,cos,PI}=Math;
const cream=0xfff4d8,ink=0x482833,gold=0xffc362,rose=0xd5525d,jade=0x28868a;
function relative(scene,i,dir){
  const root=group(scene),body=group(root),face=group(body,0,1.2,0),eyes=group(face,0,.02,.4);
  const wool=i===1,sea=i===2,skin=[0xffb6af,0xeebd95,0xffb8a6][i],dress=[0x507c68,0x51789b,0x14757e][i];
  placeOnSphere(root,dir,0);
  const a=craft(body),h=craft(face),e=craft(eyes);
  a.skirt(dress,.545,.255,.424,.595);
  a.skirt(sea?gold:cream,.302,.405,.42,.042);
  a.oval(dress,0,.773,0,.339,.226,.327);
  if(!i){
    a.oval(cream,0,.535,.29,.285,.29,.108);
    a.oval(0xda9476,0,.47,.396,.119,.083,.013);
    a.line(cream,.014,[-.1,.502,.411],[0,.49,.412],[.1,.502,.411]);
  }
  if(wool){
    a.oval(rose,0,.79,.24,.38,.1,.168);
    a.oval(rose,.246,.61,.274,.088,.205,.06,.38);
    for(let k=0;k<3;k++)a.oval(gold,0,.38+k*.114,.391-k*.025,.026);
  }
  h.oval(skin,0,0,0,.493,.433,.425);
  for(const s of [-1,1]){
    a.oval(ink,s*.184,.133,.053,.117,.148,.153);
    h.oval(0xf38481,s*.275,-.068,.345,.089,.049,.025);
    e.oval(ink,s*.18,0,0,.037,.061,.027);
    e.oval(cream,s*.18-.008,.023,.024,.012);
    h.line(ink,.01,[s*.14,.121,.395],[s*.187,.137,.373],[s*.223,.128,.36]);
    if(!sea){
      h.oval(skin,s*.388,.283,0,.118,.207,.09,s*(wool?1.11:-.56));
      h.oval(0xe48182,s*.388,.283,.064,.073,.138,.037,s*(wool?1.11:-.56));
    }
    if(wool){
      for(let k=0;k<18;k++){
        const angle=k*PI/9;
        h.oval(cream,.429*cos(angle),.367*sin(angle),-.077,.139+.018*sin(5*angle));
      }
      h.line(0xbc784b,.065,[s*.33,.262,.09],[s*.49,.36,.04],[s*.535,.24,.11],[s*.467,.195,.156],[s*.449,.257,.165]);
    }
    if(sea){
      e.line(ink,.011,[s*.163,.032,.016],[s*.202,.044,.004],[s*.229,.066,-.009]);
      h.oval(rose,s*.35,.235,-.024,.173,.243,.27,s*.44);
      h.line(rose,.014,[s*.114,.344,.167],[s*.22,.564,.09],[s*.422,.608,.072],[s*.479,.53,.121]);
      h.oval(gold,s*.479,.53,.121,.03);
      h.oval(gold,s*.464,-.073,.119,.041);
      h.oval(cream,s*.464,-.154,.119,.057,.083,.058);
      a.oval(rose,s*.14,.335,-.452,.13,.232,.08,s*-.65);
      for(let k=0;k<6;k++){
        const t=k/6;
        a.oval(cream,s*t*.302,.702+.103*t*t,.341-.164*t*t,.034);
        a.line(0x69bbb0,.009,[s*t*.23,.61,.355-.11*t*t],[s*t*.265,.468,.385-.12*t*t],[s*t*.297,.32,.414-.13*t*t]);
      }
    }
  }
  if(wool){
    for(let k=-2;k<=2;k++)h.oval(cream,k*.148,.326-.019*k*k,.22,.125,.129,.147);
    h.oval(ink,0,-.06,.429,.066,.04,.03);
  }else if(!sea){
    h.oval(0xfa9091,0,-.077,.409,.148,.1,.075);
    for(const s of [-1,1])h.oval(0xa74751,s*.052,-.076,.477,.02,.032,.013);
    for(const s of [-1,1])h.oval(0xc86c46,s*.088,.424,.087,.112,.069,.059,s*.38);
    h.oval(gold,0,.42,.112,.056);
  }else{
    h.oval(rose,0,.318,-.057,.446,.176,.314);
    for(let k=-3;k<=3;k++)h.oval(0xe76a65,k*.105,.341-.014*k*k,.228,.103,.098,.094,k*.12);
    for(let k=0;k<6;k++)h.oval(cream,.316+.081*cos(k*PI/3),.31+.081*sin(k*PI/3),.351,.049,.051,.026);
    h.oval(jade,.316,.31,.38,.052);
    a.oval(gold,0,.651,.358,.062,.087,.023);
    a.oval(0x64d8ce,0,.651,.381,.042,.063,.021);
  }
  const y=sea?-.102:-.19;
  h.line(ink,.012,[-.078,y,.405],[0,y-.035,.406],[.078,y,.405]);
  a.finish();h.finish();e.finish();
  const hands=[-1,1].map(s=>{
    const g=group(body,s*.318,.78),b=craft(g);
    b.oval(dress,0,-.123,0,.106,.175,.11);
    b.oval(cream,0,-.226,0,.101,.041,.104);
    b.oval(skin,0,-.291,0,.092,.097,.093);
    if(sea)b.oval(0xf28d81,-s*.072,-.324,.03,.048,.069,.05,-s*.73);
    b.finish();g.rotation.z=s*.29;return g;
  });
  let wave=0;
  return (time,d)=>{
    if(d>.85){root.visible=false;return;}
    root.visible=true;
    const t=time+i*2;
    wave+=((d<.129?1:0)-wave)*.1;
    body.position.y=.014*sin(t*2.5);
    face.rotation.z=.058*sin(t*1.65);
    face.rotation.y=.19*sin(t*.83);
    eyes.scale.y=sin(t*1.45)>.995?.08:1;
    hands[1].rotation.z=.32+wave*(1.88+.31*sin(8*t));
    hands[0].rotation.x=-.29+.14*sin(t*2);
  };
}
export function family(scene,world){
  return [
    [-2.7,4.35,'猪妈妈','将军，今天也辛苦了。给你留了一碗热汤。','进屋歇歇脚吧，窗台上的花刚刚开。'],
    [2,5,'小羊','大王，等晚风凉起来，咱们再去打球吧。','听，风经过草地的时候，一阵近，一阵远。'],
    [5,4,'龙虾妈妈','小宝贝，妈妈把海边最亮的珍珠留给你了。','去看火山呀？回来记得讲给妈妈听。']
  ].map(([x,z,name,...lines],i)=>{
    const dir=garden(x,z);world.colliders.push({dir,radius:.48,label:name});
    let n=0;
    return {dir,landing:garden(x,z+2.55),name,tick:relative(scene,i,dir),say:()=>lines[n++%lines.length]};
  });
}
