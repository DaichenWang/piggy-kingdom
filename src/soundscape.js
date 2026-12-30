// Hz of sole/body, texture, release (seconds), rain resonance, rain brightness.
const surfaces = {
  grass: [165,1550,.23,860,2800], dirt: [205,1150,.15,710,1900],
  gravel: [240,2550,.18,1620,3800], wood: [320,790,.19,460,1360],
  snow: [180,2240,.27,520,1050], sand: [150,1200,.26,620,1450],
  ash: [215,1840,.22,1200,2950], water: [260,3300,.23,980,4400]
};
const rand = (lo,hi) => lo + Math.random()*(hi-lo);
export class Soundscape {
  constructor(audio) {
    this.audio=audio;
    this.ctx=audio.ctx;
    this.side=1;
    this.cadence=1;
    this.next=0;
    this.nextDrop=0;
    this.nextMix=0;
    this.nextRustle=0;
    this.distance=0;
    this.stride=1.85;
    this.rain=audio.weatherRainGain;
    this.engine=this.ctx.createGain();
    this.engine.gain.value=0;
    this.engine.connect(audio.sfxBus);
    this.motor=[1,2.05,3.98].map((ratio,i)=>{
      const osc=this.ctx.createOscillator(), gain=this.ctx.createGain();
      gain.gain.value=[.52,.18,.075][i];
      osc.connect(gain).connect(this.engine); osc.start();
      return {osc,ratio};
    });
    this.surf=this.bed(420,.57);
    this.grass=this.bed(1850,.66);
    this.tyres=this.bed(650,.84,audio.sfxBus);
  }
  bed(hz,q,out=this.audio.master) {
    const c=this.ctx, src=c.createBufferSource(), band=c.createBiquadFilter(), gain=c.createGain();
    src.buffer=this.audio.foleyNoiseBuf; src.loop=true;
    src.playbackRate.value=rand(.66,.93);
    band.type='bandpass'; band.frequency.value=hz; band.Q.value=q;
    gain.gain.value=0; src.connect(band).connect(gain).connect(out); src.start(0,rand(0,2));
    return gain.gain;
  }
  grain(t,hz,q,dur,peak,pan,out=this.audio.sfxBus,attack=.014) {
    if(peak<.0003) return;
    const c=this.ctx, src=c.createBufferSource(), band=c.createBiquadFilter();
    src.buffer=this.audio.foleyNoiseBuf;
    src.playbackRate.value=rand(.82,1.13);
    band.type='bandpass'; band.Q.value=q;
    band.frequency.setValueAtTime(hz,t);
    band.frequency.exponentialRampToValueAtTime(hz*rand(.53,.94),t+dur);
    const env=c.createGain(), stereo=c.createStereoPanner();
    stereo.pan.value=pan;
    env.gain.setValueAtTime(.00001,t);
    env.gain.linearRampToValueAtTime(peak,t+attack);
    env.gain.exponentialRampToValueAtTime(.00001,t+dur);
    src.connect(band).connect(env).connect(stereo).connect(out);
    src.start(t,rand(0,1.5)); src.stop(t+dur+.01);
  }
  // Integrate only actual ground motion. A single cooldown survives surface boundaries.
  walk(material,delta,speed) {
    if(delta<=0 || delta>.65 || speed<.18) return;
    this.distance+=delta;
    const t=this.ctx.currentTime;
    if(this.distance<this.stride/this.cadence || t<this.next) return;
    this.distance=0;
    this.stride=rand(1.76,2.17);
    this.next=t+(speed>5.2?rand(.295,.36):rand(.39,.51))/this.cadence;
    this.step(material, speed>5.2?1:.78);
  }
  step(material,strength=1) {
    if(!this.audio.sfxEnabled || this.audio.muted) return;
    const t=this.ctx.currentTime, [body,brush,tail]=surfaces[material]||surfaces.grass;
    const pan=(this.side*=-1)*rand(.065,.17);
    const level=strength*rand(.68,1.12)*(pan<0?.88:1);
    const soft=['grass','sand','snow','ash'].includes(material);
    this.grain(t,body*rand(.87,1.1),material==='wood'?3.3:1.15,tail,(soft?.049:.077)*level,pan,this.audio.sfxBus,rand(.009,.024));
    if(soft) this.grain(t+.025,brush*.79,.64,rand(.19,.32),.061*level,-pan,this.audio.sfxBus,.048);
    if(material==='wood')this.grain(t+.003,179*rand(.9,1.06),5,.16,.076*level,-pan);
    if(material==='water')this.grain(t+.025,760,.91,.32,.115*level,pan,this.audio.sfxBus,.046);
    this.grain(t+rand(.009,.045),brush*rand(.72,1.28),.88,tail*rand(.74,1.25),.079*level,pan);
    if(['ash','gravel','dirt','snow'].includes(material)){
      for(let i=0,n=Math.floor(rand(1,5));i<n;i++) this.grain(t+rand(.016,.11),brush*rand(.8,1.8),2,rand(.04,.09),.043*level,pan,this.audio.sfxBus,.005);
    }
    if(this.audio.rainIntensity>.3 || material==='water')
      this.grain(t+.032,3300,.62,.165,.046*level,-pan);
  }
  mix(surface,coast=0,vehicle='',power=0,stream=0,wave=null) {
    const c=this.ctx, t=c.currentTime, a=this.audio;
    if(t<this.nextMix) return;
    this.nextMix=t+.075;
    const wind=a.levels.wind, rain=a.rainIntensity*a.levels.water;
    const gust=wave??(.48+.23*Math.sin(t*.71)+.19*Math.sin(t*.32)+.1*Math.cos(t*1.74));
    const lawn=surface==='grass'?1:surface==='wood'?.08:.23;
    const brook=a.presetId==='brook'?.06+.21*Math.min(1,stream):.24;
    a.waterGain.gain.setTargetAtTime(a.levels.water*brook*(vehicle?.16:1),t,.6);
    this.grass.setTargetAtTime(wind*lawn*gust*.22,t,.55);
    this.surf.setTargetAtTime(coast*a.levels.water*(.07+.045*Math.sin(t*.83)),t,.7);
    this.rain.gain.setTargetAtTime(rain*(surface==='snow'?.115:.26),t,.38);
    const driving=vehicle==='truck';
    if(driving && t>(this.nextRattle||0)){
      this.nextRattle=t+rand(.12,.44);
      this.grain(t,rand(310,680),1.4,.22,power*.07,rand(-.44,.44));
    }
    this.engine.gain.setTargetAtTime(vehicle?.035+power*.026:0,t,.22);
    this.tyres.setTargetAtTime(vehicle?power*(driving?.085:.048):0,t,.32);
    for(const {osc,ratio} of this.motor) osc.frequency.setTargetAtTime(
      ratio*((driving?43:62)+power*(driving?25:47)+1.5*Math.sin(t*3.2)),t,.12);
    if(a.muted) return;
    if(lawn===1 && t>this.nextRustle){
      this.nextRustle=t+rand(1.1,4.1);
      this.grain(t,rand(1250,2950),.83,rand(.64,1.22),wind*.13*gust,rand(-.8,.8),a.master,.22);
    }
    if(rain>.01 && t>this.nextDrop){
      this.nextDrop=t+rand(.065,.28)/Math.max(.3,a.rainIntensity);
      const [,,,body,air]=surfaces[surface]||surfaces.grass;
      const pan=rand(-.94,.94), wet=rain*rand(.052,.139);
      this.grain(t,body*rand(.8,1.18),surface==='wood'?5:2.5,.16,wet,pan,a.master,.004);
      if(surface==='wood'){
        this.grain(t+.006,rand(280,385),5,.16,wet*1.7,pan,a.master,.003);
        this.grain(t+.018,rand(900,1150),3,.095,wet*.72,pan,a.master,.002);
      }else if(surface==='grass'){
        this.grain(t+rand(.02,.058),rand(2100,4300),.82,.108,wet*.8,-pan,a.master,.009);
      }else if(surface==='gravel'){
        this.grain(t+rand(.01,.05),rand(2600,3650),2.7,.084,wet*1.14,pan,a.master,.003);
      }
      this.grain(t,air*rand(.82,1.36),.91,.074,wet*.61,pan,a.master,.003);
    }
  }
}
