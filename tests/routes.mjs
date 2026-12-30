import assert from 'node:assert/strict';
import {routes,HOUSE_SPOTS,garden,getPathFactor} from '../src/paths.js?v=77';
import {sampleTerrain,ANCHORS,WATER_R} from '../src/planet.js?v=77';
import {findExactRiverCrossing} from '../src/worldObjects.js?v=77';
import {road,trail,onRoute} from '../src/tannaRoute.js?v=77';
import {walkTerrain,sea} from '../src/tanna.js?v=77';
import {courtDir} from '../src/courtSite.js?v=77';
import {Soundscape} from '../src/soundscape.js?v=77';

const bridge=findExactRiverCrossing(ANCHORS.riverBridgeNorth);
for(const route of routes)for(const d of route){
  assert.ok(getPathFactor(d)>.9);
  if(!sampleTerrain(d).isWater)continue;
  const offset=d.clone().sub(bridge.dir).multiplyScalar(WATER_R);
  assert.ok(Math.abs(offset.dot(bridge.acrossDir))<9.6*.5);
  assert.ok(Math.abs(offset.dot(bridge.alongDir))<1.075);
}
for(const d of [HOUSE_SPOTS[1].dir,garden(-2.7,6.9),garden(2,7.55),garden(5,6.55)]){
  assert.ok(!sampleTerrain(d).isWater);
}
for(let x=-6;x<=6;x+=.25)for(let z=-10;z<=10;z+=.25){
  assert.ok(Math.abs(sampleTerrain(courtDir(x,z)).radius-Math.hypot(35,x,z))<1e-5);
}
assert.ok(road.getPoint(1).distanceTo(trail.getPoint(0))<1e-6);
for(const path of [road,trail])for(const {x,z} of path.getSpacedPoints(400)){
  assert.ok(onRoute(x,z));
  assert.ok(walkTerrain(x,z)>sea(Math.hypot(x,z)));
}
console.log('Roads, bridge, family garden, tennis court and Tanna passed.');
for(const fps of [18,30,60,120]){
  const events=[];
  const field=Object.assign(Object.create(Soundscape.prototype),{
    cadence:1,ctx:{currentTime:0},next:0,stride:1.85,distance:0,
    step(){events.push(this.ctx.currentTime)}
  });
  for(let n=0;n<fps*10;n++){
    field.ctx.currentTime=n/fps;
    field.walk(n%2?'wood':'grass',4.45/fps,4.45);
  }
  assert.ok(events.length>=17&&events.length<=25);
  assert.ok(events.slice(1).every((t,i)=>t-events[i]>=.389));
  const count=events.length;
  field.ctx.currentTime=11;
  field.walk('gravel',0,0);field.walk('wood',34,40);
  assert.equal(events.length,count);
  console.log(fps,'FPS / 10 s',count,'footsteps');
}
