import {anchorPrompt} from './fieldHud.js?v=78';
import {crossing} from './skyPassage.js?v=78';
import {expedition} from './expedition.js?v=78';
import {trail,onRoute} from './tannaRoute.js?v=78';
import {cameraRoof} from './tanna.js?v=78';
import * as T from '../vendor/three.module.min.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js?v=68';
import { airport } from './terminal.js?v=78';
import { RUNWAY_X, RUNWAY_Z_MIN, RUNWAY_Z_MAX, PARK_Z } from './airfield.js?v=78';
import {
  terrain, walkTerrain, smoothWalkHeight, tanna, distanceToRim,
  sea, isWalkable, getTannaZone, TANNA_AIRPORT, ISLAND_RADIUS, RESORT_ANCHOR, JETTY_SPEC,
} from './tanna.js?v=78';
import { TRAVEL_MEMORIES } from './dialogues.js?v=78';
import { wash } from './lighting.js?v=78';
import { wrapAngle } from './npcGaze.js?v=78';

const v = (...a) => new T.Vector3(...a);
const { sin, cos, PI, hypot, max, min, abs } = Math;
const S = T.MathUtils.smoothstep;
const lerp = T.MathUtils.lerp;

const RESORT_LINES = [
  { speaker: '猪猪国王', text: '“白草海滨的珊瑚礁好清澈呀，栈桥尽头还能吹到带着暖意的南太平洋晚风。”' },
  { speaker: '猪将军', text: '“那边就是茅草屋顶的海滨小屋和泳池，回头看完火山，我们就回来躺着看日落吧。”' },
  { speaker: '猪猪国王', text: '“左手是会喷火星的亚苏尔火山，右手是闪着蓝光的珊瑚海湾——塔那岛真像一页绘本。”' },
];

export async function pacific({ scene, renderer, camera, styleManager, world, queenModel, generalModel, camOptics, leave, home, audio }) {
  const assets = (await new GLTFLoader().loadAsync('./assets/models/pacific.glb?v=73')).scene;
  const hub = airport(scene, assets, styleManager, world);
  let isle, field, space, ship, rover, phase=2, reached=false, note="", until=0;

  const cam = new T.PerspectiveCamera(46, camera.aspect, .075, 360);
  const ui = document.createElement('section');
  ui.id = 'pacific';
  document.body.append(ui);
  ui.innerHTML = `<div id="pass">
  <button id="cancelAir" aria-label="关闭">×</button>
  <small>✈　PIGGY AIR　 /　双人登机牌</small>
  <h2></h2><div class="route"></div><div class="details"></div>
  <div id="passSteps"><span data-s="0">1 领票</span><span data-s="1">2 递票验票</span><span data-s="2">3 盖章</span><span data-s="3">4 登机</span></div>
  <div class="stamp">✓ 已验票<br>CHECKED</div>
  <p></p><div id="later">B 口　美国　筹备中　　 C 口　澳洲　筹备中</div><button id="board"></button></div>
  <div id="airTop"></div><button id="skipAir">跳过 ›</button>
  <div id="islandNav">
    <button id="globe">全景</button><button id="isleMenu">地图 ☰</button>
    <button id="crater">越野车上山</button>
    <button id="plains">月色灰原</button>
    <button id="beach">黑沙海岸</button>
    <button id="resort">海滨酒店</button>
    <button id="back">白草机场</button>
    <button id="returnAir">返航</button><button id="islandCam" title="SEASON 季节胶片相机 (C)">📷 相机</button>
  </div>
  <div id="stick"><i></i></div><div id="islandLine"></div><button id="islandAction"></button><div id="fadeAir"></div>`;

  const $ = s => ui.querySelector(s);
  const pigs = [queenModel, generalModel];
  const held = new Set();

  let mode = 'home', returning = false, time = 0, clock = 0;
  let drag, stick, dx = 0, dz = 0;
  let hiking=false;
  const onMountain=()=>!reached && hypot(x,z+27)<13.5;
  const trailSteps=trail.getSpacedPoints(60);
  let overview = false, orbit = 0;

  // Tanna Island locomotion & smoothed vertical/camera states (prevents volcano bouncing!)
  let x = 0, z = 0, yaw = 0, pitch = .37, memory = -1, memoryKind = 'yasur';
  let followX = 0, followZ = 0;
  const charY = [0, 0];
  const charYaw = [0, 0];
  const islandCam = v();
  const camLookSmooth = v();
  const activePiggyWorld = v();

  // 3A Check-in & Boarding Choreography state
  // passPhase: 'arrive' -> 'pickup' -> 'holding' -> 'inspect_stamp' -> 'approved' -> 'boarding'
  let passPhase = 'arrive';
  let passT = 0;
  let stampImpacted = false;
  let inkTapped = false;
  let handoffClicked = false;
  let boardHopPlayed = [false, false];
  let camShake = 0;
  const passCamPos = v();
  const passCamLook = v();
  const passCamUp = v(0, 1, 0);
  const savedPigs = [
    { parent: null, pos: v(), quat: new T.Quaternion() },
    { parent: null, pos: v(), quat: new T.Quaternion() },
  ];

  // Reusable local vectors for check-in choreography
  const _pA = v(), _pB = v(), _up = v();

  const activeAirport = () => (returning ? field : hub);

  function updateStepPills(stepIdx) {
    ui.querySelectorAll('#passSteps span').forEach((el, idx) => {
      el.classList.toggle('done', idx < stepIdx);
      el.classList.toggle('active', idx === stepIdx);
    });
  }

  function state(next) {
    mode = next; hiking=false;
    if(rover)rover.root.visible=true;
    isle?.clearSight();
    for(const plane of [hub.plane,field?.plane,ship])
      plane?.children.forEach(o=>{if(o.name==='propWash')o.visible=next==='flight';});
    ui.dataset.mode = next;
    ui.classList.remove('boarding-out');
    document.body.classList.toggle('airborne', next !== 'home');
    held.clear();
    drag = stick = null;
    dx = dz = 0;
    $('#stick i').style.transform = '';
    $('#fadeAir').style.opacity = 0;
  }

  function ensureIslandAssets() {
    if (!isle) {
      isle = tanna(styleManager, renderer);
      field = airport(isle.scene, assets, styleManager, null, TANNA_AIRPORT);
      rover=expedition(isle.scene);
      space = crossing();
      ship = hub.plane.clone();
      ship.position.set(0, 0, 0);
      ship.rotation.set(0, 0, 0);
      space.add(ship);
    }
  }

  function restorePigsFromAirport() {
    const targetParent = returning ? isle.scene : scene;
    pigs.forEach((p, i) => {
      if (p.root.parent !== targetParent) targetParent.add(p.root);
      p.root.position.copy(savedPigs[i].pos);
      p.root.quaternion.copy(savedPigs[i].quat);
      p.root.visible = true;
    });
  }

  function enterCheckInStage() {
    const a = activeAirport();
    a.props.reset();
    // Save piggies' world/scene transforms before staging them at the counter
    pigs.forEach((p, i) => {
      savedPigs[i].parent = p.root.parent;
      savedPigs[i].pos.copy(p.root.position);
      savedPigs[i].quat.copy(p.root.quaternion);
      a.base.add(p.root);
      p.root.visible = true;
    });
    // Position Queen & General naturally in front of the check-in desk facing the Clerk
    queenModel.root.position.set(-2.62, 0.01, 2.02);
    queenModel.root.rotation.set(0, PI - 0.14, 0);
    generalModel.root.position.set(-1.58, 0.01, 2.16);
    generalModel.root.rotation.set(0, PI + 0.24, 0);

    a.clerk.root.rotation.set(0, 0, 0);
    a.clerkGaze.reset(0);

    // Seed check-in camera smoothly from current camera position
    passCamPos.copy(returning ? cam.position : camera.position);
    passCamLook.copy(a.point(-2.15, 1.16, 0.95));
    passCamUp.set(0, 1, 0).applyQuaternion(a.base.quaternion);

    passPhase = 'arrive';
    passT = 0;
    stampImpacted = false;
    inkTapped = false;
    handoffClicked = false;
    boardHopPlayed = [false, false];
    camShake = 0;
    updateStepPills(0);
  }

  function checkIn() {
    if (mode !== 'home' && mode !== 'island') return;
    returning = mode === 'island';
    ensureIslandAssets();
    leave();
    state('pass');
    $('#later').hidden = returning;
    $('#pass h2').textContent = returning ? '塔那岛　✈　猪猪国' : '猪猪国　✈　塔那岛';
    $('.route').textContent = returning ? 'TAH    ·    PK 702    ·    PIG' : 'PIG    ·    PK 701    ·    TAH';
    $('.details').textContent = (returning ? '白草机场' : '猪猪国国际机场') + '　 /　A 口　 /　DHC-6 双水獭';
    $('#pass p').textContent = returning
      ? '售票员猪猪　「回家的两张票已经准备好啦，还是靠窗的位子。」'
      : '售票员猪猪　「两位去瓦努阿图吗？我留了能俯瞰亚苏尔火山的靠窗双人座。」';
    $('#board').textContent = '领取双人机票';
    $('#board').disabled = false;
    $('#skipAir').textContent = '跳过登机 ›';
    $('#pass').classList.remove('checked');
    enterCheckInStage();
  }

  function cancel() {
    if (mode !== 'pass') return;
    activeAirport().props.reset();
    restorePigsFromAirport();
    state(returning ? 'island' : 'home');
  }
  $('#cancelAir').onclick = cancel;

  function launchFlight(withTransitionFade = true) {
    ensureIslandAssets();
    const dep = returning ? field : hub;
    dep.props.reset();
    // Detach piggies cleanly from airport base and hide them while seated inside the Otter
    pigs.forEach(p => {
      (returning ? isle.scene : scene).add(p.root);
      p.root.visible = false;
    });
    for (const a of [hub.plane, field.plane, ship]) {
      a.getObjectByName('Travellers').visible = true;
    }
    // Place departing aircraft aligned at the north runway threshold facing +Z (natural scene transition cut!)
    dep.plane.position.set(RUNWAY_X, .065, RUNWAY_Z_MIN + 2.4);
    dep.plane.rotation.set(0, 0, 0);

    state('flight');
    time = 0;
    $('#skipAir').textContent = '跳过飞行 ›';
    $('#airTop').textContent = returning ? 'PK 702　 /　塔那岛 → 猪猪国' : 'PK 701　 /　猪猪国 → 瓦努阿图';
    if (withTransitionFade) {
      $('#fadeAir').style.opacity = 1;
    }
  }

  function board() {
    if (mode !== 'pass') return;
    audio.playSoftClick();
    if (passPhase === 'arrive') {
      passPhase = 'pickup';
      passT = 0;
      updateStepPills(0);
      $('#board').textContent = '正在领取机票…';
      $('#board').disabled = true;
      $('#pass p').textContent = '猪猪国王伸手接过双人登机牌，回头朝猪将军扬了扬：「01A · 01B，靠窗！」';
      return;
    }
    if (passPhase === 'holding') {
      passPhase = 'inspect_stamp';
      passT = 0;
      stampImpacted = false;
      inkTapped = false;
      handoffClicked = false;
      updateStepPills(1);
      $('#board').textContent = '售票员验票盖章中…';
      $('#board').disabled = true;
      $('#pass p').textContent = '猪猪国王把登机牌递过柜台，售票员猪猪双手接过仔细核对两位乘客……';
      return;
    }
    if (passPhase === 'approved') {
      passPhase = 'boarding';
      passT = 0;
      boardHopPlayed = [false, false];
      updateStepPills(3);
      ui.classList.add('boarding-out');
      $('#skipAir').textContent = '跳过登机 ›';
      return;
    }
  }
  $('#board').onclick = board;

  function globe(on) {
    overview = on;
    if(rover)rover.root.visible=true;
    isle.clearSight();
    isle.overview(on);
    $('#globe').textContent = on ? '落地' : '全景';
    ui.classList.toggle('orbit', on);
  }
  $('#islandNav').addEventListener('click',e=>{
    $('#islandNav').classList.toggle('expanded',e.target.id==='isleMenu'&&!$('#islandNav').classList.contains('expanded'));
  });
  $('#globe').onclick = () => globe(!overview);

  function place(X, Z, Y = 0, P = .37) {
    globe(false);
    hiking=false; until=0;
    x = X;
    z = Z;
    yaw = Y;
    pitch = P;
    memory = -1;
    followX = x + 1.35 * cos(yaw);
    followZ = z - 1.35 * sin(yaw);
    if (!isWalkable(followX, followZ)) {
      followX = x - 1.2 * cos(yaw);
      followZ = z + 1.2 * sin(yaw);
    }
    if(getTannaZone(x,z)==='jetty'){followX=x-1.45;followZ=z;}
    charY[0] = smoothWalkHeight(x, z);
    charY[1] = smoothWalkHeight(followX, followZ);
    charYaw[0] = yaw + PI;
    charYaw[1] = yaw + PI;
    islandCam.set(0, 0, 0);
    camLookSmooth.set(x, charY[0] + 1.05, z);
  }

  function hint(text,seconds=5){ note=text; until=clock+seconds; }
  function airportStop(){
    rover.reset();
    place(4.84,15.56,.62,.42);
    hint(reached?'白草机场  ·  按 E 办理返程。':'白草机场  ·  乘越野车穿过椰林，到山腰后沿橙色路桩徒步登顶。');
  }
  function boardRover(){
    if(mode!=='island')return;
    if(Math.hypot(x-2.3,z-16)>5){ airportStop(); return; }
    globe(false); state('drive'); time=0; rover.board(pigs);
    $('#skipAir').textContent='直接到步道口 ›';
    $('#airTop').textContent='白草机场  /  出发';
    camOptics?.setLetterbox(true);
  }
  function trailhead(){
    rover.leave(pigs); state('island');
    place(7.83,-20.88,1.72,.6);
    followX=7.44;followZ=-22.18;
    charY[1]=smoothWalkHeight(followX,followZ);
    camOptics?.setLetterbox(false);
    hint('沿橙色路桩徒步登顶，也可以按 E 结伴慢走。',7);
  }
  function drive(dt){
    time+=dt;
    if(time>=19){trailhead();return;}
    const u=time/19;
    $('#airTop').textContent=['白草机场  ·  椰林公路','山腰  ·  穿越雨林','月色灰原  ·  火山在前方','亚苏尔  ·  即将到达步道口'][Math.floor(u*4)];
    $('#fadeAir').style.opacity=Math.max(0,1-time/.56,1-(19-time)/.52);
    rover.render(u,cam,dt);
    isle.clearSight(cam,rover.root.position.clone().add(v(0,1.25,0)),3.8);
    pigs.forEach(p=>p.animate(clock,0,false,false,0,0,false,'ghibli'));
    camOptics?.update(cam,dt,{targetFov:51,time:clock,sunStrength:0,enableBob:false});
    audio.field?.mix('gravel',0,'truck',.32+.56*sin(PI*u)+.07*sin(32*u));
    renderer.render(isle.scene,cam);
  }
  $('#crater').onclick=()=>{
    if(!reached)boardRover();
    else {place(.35,-21.95,.04,.87);isle.volcano.erupt(clock);}
  };
  $('#plains').onclick = () => place(13,-23.5,1.25,.32);
  $('#beach').onclick = () => place(21.4,4.4,.42,.34);
  $('#resort').onclick = () => place(-18.95,8.4,-1.29,.39);
  $('#back').onclick=airportStop;
  $('#returnAir').onclick=()=>{airportStop();checkIn();};
  $('#islandCam').onclick = () => camOptics?.togglePhotoMode();

  function arrive() {
    ensureIslandAssets();
    // Reset both aircraft cleanly: Main Planet faces +Z (ready for departure), Tanna faces -Z (toward Yasur volcano)!
    hub.plane.getObjectByName('Travellers').visible = false;
    hub.plane.position.set(RUNWAY_X, .065, PARK_Z);
    hub.plane.rotation.set(0, 0, 0);
    hub.props.reset();

    field.plane.getObjectByName('Travellers').visible = false;
    field.plane.position.set(RUNWAY_X, .065, PARK_Z);
    field.plane.rotation.set(0, PI, 0);
    field.props.reset();

    pigs.forEach(p => {
      (returning ? scene : isle.scene).add(p.root);
      p.root.visible = true;
    });
    if (returning) {
      state('home');
      home();
    } else {
      state('island');
      rover.reset(); reached=false;
      $('#crater').textContent='越野车上山';
      airportStop();
      isle.volcano.erupt(clock);
    }
  }

  $('#skipAir').onclick = () => {
    if(mode==='drive'){trailhead();return;}
    if (mode === 'pass') {
      audio.playSoftClick();
      if (passPhase === 'boarding') launchFlight(false);
      else launchFlight(true);
    } else {
      arrive();
    }
  };

  function act() {
    const zZone = getTannaZone(x, z);
    if (zZone === 'gate' || hypot(x-2.3,z-16)<4.6) { if(reached)checkIn();else boardRover(); }
    else if (zZone === 'rim') { until=0; memory = clock; memoryKind = 'yasur'; isle.volcano.erupt(clock); camOptics?.impulse(0.09); }
    else if (zZone === 'resort' || zZone === 'jetty' || zZone === 'coral_beach') {
      memory = clock;
      memoryKind = 'resort';
      audio.playSoftClick();
    } else {
      if(onMountain()){ hiking=!hiking; until=0; }
      else $('#crater').click();
    }
  }
  $('#islandAction').onclick = act;

  function key(e) {
    if (mode === 'home') return;
    e.stopImmediatePropagation();
    if (e.type === 'keyup') { held.delete(e.code); return; }
    if (e.code !== 'Tab') e.preventDefault();
    if(camOptics?.isPhotoMode && e.code==='KeyE')return;
    held.add(e.code);
    if (e.repeat) return;
    if(mode==='drive' && e.code==='Escape'){trailhead();return;}
    if(mode==='island' && e.code==='KeyT'){
      phase=(phase+1)%4; isle.setPhase(phase);
      hint(['晨曦','白昼','黄昏','星夜'][phase],2);
      return;
    }
    if (mode === 'pass') {
      if (e.code === 'Escape') {
        if (passPhase === 'boarding') launchFlight(false);
        else cancel();
      }
      if (['Enter', 'KeyE'].includes(e.code)) {
        if (!$('#board').disabled && passPhase !== 'boarding') board();
      }
    } else if (mode === 'flight' && e.code === 'Escape') arrive();
    else if (mode === 'island' && e.code === 'KeyM') globe(!overview);
    else if (mode === 'island' && e.code === 'KeyE') { if (overview) globe(false); else act(); }
  }
  for (const k of ['keydown', 'keyup']) window.addEventListener(k, key, true);
  window.addEventListener('blur', () => { held.clear(); dx = dz = 0; });

  ui.onpointerdown = e => {
    if (mode !== 'island' || e.target.closest('button')) return;
    ui.setPointerCapture(e.pointerId);
    const start = { id: e.pointerId, x: e.clientX, y: e.clientY };
    if (e.target.closest('#stick')) stick = start; else drag = start;
  };
  ui.onpointermove = e => {
    if (drag?.id === e.pointerId) {
      yaw -= (e.clientX - drag.x) * .006;
      pitch = T.MathUtils.clamp(pitch + (e.clientY - drag.y) * .005, .14, 1.24);
      drag.x = e.clientX;
      drag.y = e.clientY;
    }
    if (stick?.id === e.pointerId) {
      dx = (e.clientX - stick.x) / 32;
      dz = (e.clientY - stick.y) / 32;
      const n = max(1, hypot(dx, dz));
      dx /= n; dz /= n;
      $('#stick i').style.transform = 'translate(' + dx * 31 + 'px,' + dz * 31 + 'px)';
    }
  };
  ui.onpointerup = ui.onpointercancel = e => {
    if (stick?.id === e.pointerId) { stick = null; dx = dz = 0; $('#stick i').style.transform = ''; }
    if (drag?.id === e.pointerId) drag = null;
  };

  function pointCamera(from, to, up = v(0, 1, 0)) {
    cam.position.copy(from);
    cam.up.copy(up);
    cam.lookAt(to);
  }

  /**
   * 3A Continuous Check-In, Ticket Handoff, Inspection, Stamping & Tarmac Boarding Animation!
   */
  function updatePass(dt) {
    passT += dt;
    const a = activeAirport();
    const { props, clerk } = a;
    const { ticket, stamp, stampRestPos } = props;
    const wide = cam.aspect < 0.85 ? 1.38 : 1.0;

    // Default neutral poses
    let clerkPose = { rightArmX: -0.35, leftArmX: -0.18, headYaw: 0, headPitch: 0.04, bodyPitch: 0, hopY: 0 };
    let queenPose = { rightArmX: 0, leftArmX: 0, headYaw: 0, headPitch: -0.04, bodyPitch: 0, hopY: 0 };
    let genPose = { rightArmX: 0, leftArmX: 0, headYaw: -0.12, headPitch: -0.04, bodyPitch: 0, hopY: 0 };

    // Target camera in airport-local coordinates
    let camLPos = v(-0.25 * wide, 2.25, 4.45 * wide);
    let camLLook = v(-2.18, 1.15, 0.92);

    if (passPhase === 'arrive') {
      // Clerk warmly welcomes piggies with fresh double boarding pass resting on counter
      ticket.visible = true;
      ticket.position.set(-2.32, 1.09, 0.94);
      ticket.rotation.set(0, 0.06, 0);
      clerkPose.rightArmX = -0.92 + sin(clock * 6.0) * 0.24;
      clerkPose.rightArmZ = 0.16;
      clerkPose.headYaw = sin(clock * 1.4) * 0.18;
      queenPose.headYaw = 0.08 + sin(clock * 1.8) * 0.05;
      genPose.headYaw = -0.18 + sin(clock * 1.6) * 0.05;

      queenModel.animate(clock, 0, false, false, 0, 0, false, 'ghibli');
      generalModel.animate(clock, 0, false, false, 0, 0, false, 'ghibli');
      queenModel.applyActionPose(queenPose);
      generalModel.applyActionPose(genPose);
      clerk.animate(clock, true, null, clerkPose);
    } else if (passPhase === 'pickup') {
      const u = min(1, passT / 1.15);
      const reach = S(u, 0, 0.52);
      const showOff = S(u, 0.48, 1.0);
      ticket.visible = true;
      // Smooth arc from desk into Queen's raised right paw!
      _pA.set(-2.32, 1.09, 0.94);
      _pB.set(-2.22, 1.24 + showOff * 0.14, 1.56);
      ticket.position.lerpVectors(_pA, _pB, reach);
      ticket.position.y += sin(reach * PI) * 0.18;
      ticket.rotation.set(lerp(0, -0.58, reach), lerp(0.06, -0.35 * showOff, reach), 0);

      queenPose.rightArmX = lerp(-0.2, -1.08, reach) + showOff * 0.15;
      queenPose.headYaw = lerp(0.08, -0.46, showOff);
      queenPose.bodyPitch = sin(reach * PI) * 0.12;
      genPose.headYaw = lerp(-0.18, 0.48, showOff);
      genPose.hopY = sin(showOff * PI) * 0.12;
      clerkPose.headYaw = lerp(0, 0.12, reach);
      clerkPose.rightArmX = -0.42;

      camLPos.set(-0.68 * wide, 2.05, 3.85 * wide);
      camLLook.set(-2.15, 1.18, 1.38);

      queenModel.animate(clock, 0, false, false, 0, 0, false, 'ghibli');
      generalModel.animate(clock, 0, false, false, 0, 0, false, 'ghibli');
      queenModel.applyActionPose(queenPose);
      generalModel.applyActionPose(genPose);
      clerk.animate(clock, false, null, clerkPose);

      if (u >= 1) {
        passPhase = 'holding';
        passT = 0;
        updateStepPills(1);
        $('#board').textContent = '递票给售票员验票';
        $('#board').disabled = false;
        $('#pass p').textContent = '猪猪国王　＆　猪将军　 /　座位 01A · 01B　—　请将登机牌交给售票员查验。';
      }
    } else if (passPhase === 'holding') {
      ticket.visible = true;
      ticket.position.set(-2.22, 1.36 + sin(clock * 2.4) * 0.015, 1.56);
      ticket.rotation.set(-0.56, -0.32 + sin(clock * 1.6) * 0.08, 0);
      queenPose.rightArmX = -0.95;
      queenPose.headYaw = -0.25 + sin(clock * 1.4) * 0.14;
      genPose.headYaw = 0.25 + sin(clock * 1.5) * 0.10;
      clerkPose.rightArmX = -0.55 + sin(clock * 2.6) * 0.08;
      clerkPose.headYaw = 0.08;

      camLPos.set(-0.68 * wide, 2.05, 3.85 * wide);
      camLLook.set(-2.15, 1.18, 1.38);

      queenModel.animate(clock, 0, false, false, 0, 0, false, 'ghibli');
      generalModel.animate(clock, 0, false, false, 0, 0, false, 'ghibli');
      queenModel.applyActionPose(queenPose);
      generalModel.applyActionPose(genPose);
      clerk.animate(clock, false, null, clerkPose);
    } else if (passPhase === 'inspect_stamp') {
      const t = passT;
      ticket.visible = true;

      if (t < 0.85) {
        // ACT 1: 递票 & 接票 (0.00 -> 0.85s)
        const u = S(t, 0, 0.85);
        _pA.set(-2.22, 1.36, 1.56);
        _pB.set(-2.28, 1.28, 0.88);
        ticket.position.lerpVectors(_pA, _pB, u);
        ticket.position.y += sin(u * PI) * 0.10;
        ticket.rotation.set(lerp(-0.56, -0.28, u), lerp(-0.32, 0.0, u), 0);

        queenPose.rightArmX = lerp(-0.95, -1.24, sin(u * PI * 0.72));
        queenPose.bodyPitch = sin(u * PI) * 0.15;
        queenPose.headYaw = lerp(-0.25, 0.08, u);
        clerkPose.leftArmX = lerp(-0.2, -1.08, u);
        clerkPose.rightArmX = lerp(-0.5, -0.95, u);
        clerkPose.bodyPitch = sin(u * PI) * 0.10;
        if (t > 0.58 && !handoffClicked) {
          handoffClicked = true;
          audio.playSoftClick();
        }
        camLPos.set(-0.92 * wide, 1.92, 3.35 * wide);
        camLLook.set(-2.24, 1.18, 1.02);
      } else if (t < 1.95) {
        // ACT 2: 核验 (0.85 -> 1.95s) — Clerk inspects ticket & glances at BOTH Queen and General!
        const u = (t - 0.85) / 1.10;
        ticket.position.set(-2.30, 1.34 + sin(u * PI * 2) * 0.02, 0.78);
        ticket.rotation.set(-0.72, sin(u * PI * 2) * 0.14, 0);

        clerkPose.leftArmX = -1.08;
        clerkPose.rightArmX = -0.82;
        if (u < 0.35) {
          clerkPose.headPitch = 0.22;
          clerkPose.headYaw = sin(u * 12) * 0.12;
        } else if (u < 0.65) {
          // Glance up at Piggy Queen
          clerkPose.headPitch = -0.05;
          clerkPose.headYaw = -0.24;
        } else if (u < 0.88) {
          // Glance over at Piggy General
          clerkPose.headPitch = -0.05;
          clerkPose.headYaw = 0.34;
        } else {
          // Satisfied nod!
          clerkPose.headYaw = 0.04;
          clerkPose.headPitch = 0.18 * sin((u - 0.88) / 0.12 * PI);
        }
        queenPose.headYaw = 0.10;
        genPose.headYaw = -0.22;
        camLPos.set(-1.12 * wide, 1.84, 2.88 * wide);
        camLLook.set(-2.26, 1.24, 0.66);
      } else if (t < 3.45) {
        // ACT 3: 蘸墨 & 盖章放行 (1.95 -> 3.45s)
        updateStepPills(2);
        const u = t - 1.95; // 0 -> 1.50s
        // Set ticket flat onto the check-in desk
        const layT = S(u, 0, 0.28);
        _pA.set(-2.30, 1.34, 0.78);
        _pB.set(-2.30, 1.09, 0.94);
        ticket.position.lerpVectors(_pA, _pB, layT);
        ticket.rotation.set(lerp(-0.72, 0, layT), 0.05, 0);

        if (u < 0.32) {
          // Reach over to grab the wooden stamp
          const gT = S(u, 0, 0.32);
          clerkPose.leftArmX = lerp(-1.08, -0.58, gT);
          clerkPose.rightArmX = lerp(-0.82, -0.78, gT);
          clerkPose.rightArmZ = lerp(0, -0.22, gT);
          stamp.position.copy(stampRestPos);
        } else if (u < 0.68) {
          // Dip wooden stamp onto the terracotta ink pad!
          const dT = (u - 0.32) / 0.36;
          const dip = sin(dT * PI);
          stamp.position.set(
            lerp(stampRestPos.x, -1.72, S(dT, 0, 0.45)),
            1.11 + (1 - dip) * 0.14 - dip * 0.02,
            lerp(stampRestPos.z, 0.92, S(dT, 0, 0.45))
          );
          stamp.rotation.z = -0.14 * dip;
          clerkPose.rightArmX = -0.82 - dip * 0.15;
          clerkPose.rightArmZ = -0.28;
          clerkPose.headYaw = 0.22;
          clerkPose.headPitch = 0.20;
          if (dT > 0.48 && !inkTapped) {
            inkTapped = true;
            audio.playSoftClick();
          }
        } else if (u < 0.98) {
          // Lift high with anticipation, then THUMP down onto the boarding pass!
          const sT = (u - 0.68) / 0.30;
          const arcX = lerp(-1.72, -2.26, S(sT, 0, 0.65));
          const liftY = sT < 0.68
            ? lerp(1.18, 1.56, S(sT, 0, 0.68))
            : lerp(1.56, 1.105, Math.pow((sT - 0.68) / 0.32, 2.2));
          stamp.position.set(arcX, liftY, 0.94);
          stamp.rotation.z = lerp(-0.18, 0.04, S(sT, 0.5, 1));
          clerkPose.rightArmX = lerp(-1.38, -0.78, S(sT, 0.65, 1.0));
          clerkPose.bodyPitch = sT > 0.72 ? 0.16 * (1 - (sT - 0.72) / 0.28) : -0.06;
          clerkPose.headPitch = 0.24;
          if (sT >= 0.94 && !stampImpacted) {
            stampImpacted = true;
            props.setStamped(true);
            camShake = 0.065;
            audio.playLandingThud('wood');
            audio.playWonderChime();
            $('#pass').classList.add('checked');
            $('#pass p').textContent = '售票员猪猪　「啪！两张票都验好盖章啦，请往停机坪登机，祝旅途愉快！」';
          }
        } else {
          // Return stamp to desk, slide stamped ticket forward, gesture toward the Otter!
          const rT = S(u, 0.98, 1.48);
          stamp.position.lerpVectors(v(-2.26, 1.12, 0.94), stampRestPos, S(u, 0.98, 1.24));
          stamp.position.y += sin(S(u, 0.98, 1.24) * PI) * 0.14;
          stamp.rotation.set(0, 0, 0);
          ticket.position.set(-2.30, 1.09, lerp(0.94, 1.16, rT));

          clerkPose.rightArmX = -0.96;
          clerkPose.rightArmZ = 0.42 * rT; // Sweeps arm toward runway/Otter!
          clerkPose.headYaw = 0.22 * rT;
          clerkPose.hopY = sin(rT * PI) * 0.06;

          // Both piggies celebrate with a joyful synchronized hop!
          const cheer = sin(S(u, 1.02, 1.46) * PI);
          queenPose.hopY = cheer * 0.16;
          queenPose.rightArmX = -0.75 * cheer;
          genPose.hopY = cheer * 0.14;
          genPose.leftArmX = -0.68 * cheer;
        }

        // Update stamp sparkle burst right after impact
        if (stampImpacted) {
          props.updateBurst(v(-2.26, 1.14, 0.94), (u - 0.96) / 0.55);
        }

        camLPos.set(-1.18 * wide, 1.88, 2.95 * wide);
        camLLook.set(-2.26, 1.12, 0.92);
      } else {
        passPhase = 'approved';
        passT = 0;
        props.updateBurst(v(-2.26, 1.14, 0.94), 1);
        stamp.position.copy(stampRestPos);
        updateStepPills(3);
        $('#board').textContent = '登机出发　✈';
        $('#board').disabled = false;
      }

      queenModel.animate(clock, 0, false, false, 0, 0, false, 'ghibli');
      generalModel.animate(clock, 0, false, false, 0, 0, false, 'ghibli');
      queenModel.applyActionPose(queenPose);
      generalModel.applyActionPose(genPose);
      clerk.animate(clock, false, null, clerkPose);
    } else if (passPhase === 'approved') {
      ticket.visible = true;
      ticket.position.set(-2.30, 1.09, 1.16);
      stamp.position.copy(stampRestPos);
      clerkPose.rightArmX = -0.88 + sin(clock * 5.2) * 0.14;
      clerkPose.rightArmZ = 0.34;
      clerkPose.headYaw = 0.15 + sin(clock * 1.5) * 0.12;
      queenPose.headYaw = 0.18 + sin(clock * 1.8) * 0.1;
      genPose.headYaw = 0.22 + sin(clock * 1.6) * 0.1;

      camLPos.set(-0.22 * wide, 2.38, 4.75 * wide);
      camLLook.set(-1.45, 1.16, 1.12);

      queenModel.animate(clock, 0, false, false, 0, 0, false, 'ghibli');
      generalModel.animate(clock, 0, false, false, 0, 0, false, 'ghibli');
      queenModel.applyActionPose(queenPose);
      generalModel.applyActionPose(genPose);
      clerk.animate(clock, true, null, clerkPose);
    } else if (passPhase === 'boarding') {
      // ACT 4: Continuous Tarmac Walk & Boarding into the Twin Otter! (0.0 -> 3.05s)
      const t = passT;
      ticket.visible = false;
      stamp.position.copy(stampRestPos);

      const walkU = S(t, 0.0, 2.05);
      // Piggies trot happily side-by-side from check-in desk across the plaza to the Twin Otter cabin door!
      const doorX = RUNWAY_X - 1.18;
      const doorZ = PARK_Z + 0.15;

      const qX = lerp(-2.62, doorX, walkU);
      const qZ = lerp(2.02, doorZ, walkU) + sin(walkU * PI) * 0.65;
      const gX = lerp(-1.58, doorX - 0.55, S(t, 0.12, 2.22));
      const gZ = lerp(2.16, doorZ + 0.42, S(t, 0.12, 2.22)) + sin(S(t, 0.12, 2.22) * PI) * 0.55;

      const qWalkYaw = Math.atan2(doorX - (-2.62), doorZ - 2.02);
      const gWalkYaw = Math.atan2((doorX - 0.55) - (-1.58), (doorZ + 0.42) - 2.16);

      // Queen hops aboard at t=2.05..2.45; General hops aboard at t=2.22..2.62
      if (t < 2.05) {
        queenModel.root.position.set(qX, 0.01, qZ);
        queenModel.root.rotation.set(0, lerp(PI - 0.14, qWalkYaw, S(t, 0, 0.35)), 0);
        queenModel.animate(clock, 0.92, false, false, 0, 0, false, 'ghibli');
      } else if (t < 2.45) {
        if (!boardHopPlayed[0]) { boardHopPlayed[0] = true; audio.playJump(); }
        const hU = (t - 2.05) / 0.40;
        queenModel.root.position.set(lerp(doorX, RUNWAY_X, hU), 0.01 + sin(hU * PI) * 0.95 + hU * 0.55, lerp(doorZ, PARK_Z + 0.35, hU));
        queenModel.animate(clock, 0.3, false, false, 0.6, (0.5 - hU) * 6, false, 'ghibli');
      } else {
        queenModel.root.visible = false;
        a.plane.getObjectByName('Travellers').visible = true;
      }

      if (t < 2.22) {
        generalModel.root.position.set(gX, 0.01, gZ);
        generalModel.root.rotation.set(0, lerp(PI + 0.24, gWalkYaw, S(t, 0.08, 0.42)), 0);
        generalModel.animate(clock, t > 0.12 ? 0.88 : 0.2, false, false, 0, 0, false, 'ghibli');
      } else if (t < 2.62) {
        if (!boardHopPlayed[1]) { boardHopPlayed[1] = true; audio.playJump(); }
        const hU = (t - 2.22) / 0.40;
        generalModel.root.position.set(lerp(doorX - 0.55, RUNWAY_X, hU), 0.01 + sin(hU * PI) * 0.95 + hU * 0.55, lerp(doorZ + 0.42, PARK_Z + 0.15, hU));
        generalModel.animate(clock, 0.3, false, false, 0.6, (0.5 - hU) * 6, false, 'ghibli');
      } else {
        generalModel.root.visible = false;
      }

      // Clerk turns naturally toward the runway and waves goodbye!
      clerk.root.rotation.y = lerp(0, 1.15, S(t, 0.2, 1.2));
      clerkPose.rightArmX = -1.25 + sin(clock * 8.5) * 0.32;
      clerkPose.rightArmZ = 0.22;
      clerkPose.headYaw = 0.32;
      clerk.animate(clock, true, null, clerkPose);

      // Propellers begin spooling up once passengers climb inside!
      if (t > 2.25) {
        const rpm = S(t, 2.25, 3.05) * 26;
        a.rotors.forEach(m => { m.rotation.z += dt * rpm; });
      }

      // Sweeping 3A cinema camera follows the tarmac walk to the aircraft!
      const panU = S(t, 0, 2.4);
      camLPos.set(lerp(-0.4, 2.4, panU) * wide, lerp(2.5, 3.6, panU), lerp(5.2, 6.8, panU) * wide);
      camLLook.set(lerp(-0.8, RUNWAY_X - 0.4, panU), lerp(1.15, 1.35, panU), lerp(1.8, PARK_Z + 0.4, panU));

      // Warm storybook transition fade to seamlessly cut to the runway takeoff lineup!
      $('#fadeAir').style.opacity = S(t, 2.52, 3.02);
      if (t >= 3.05) {
        launchFlight(true);
        return;
      }
    }

    // Apply smooth 3A camera tracking & damped stamp impact shake
    if(passPhase!=='boarding'){
      camLPos.x+=1.29*wide; camLPos.y+=.99; camLPos.z+=.91*wide;
      camLLook.y+=.15;
    }
    const targetWorldPos = a.point(camLPos.x, camLPos.y, camLPos.z);
    const targetWorldLook = a.point(camLLook.x, camLLook.y, camLLook.z);
    _up.set(0, 1, 0).applyQuaternion(a.base.quaternion);

    const camAlpha = 1 - Math.exp(-dt * 5.8);
    passCamPos.lerp(targetWorldPos, camAlpha);
    passCamLook.lerp(targetWorldLook, camAlpha);
    passCamUp.lerp(_up, camAlpha).normalize();

    if (camShake > 0.001) {
      camShake *= Math.exp(-dt * 14);
      const jx = (sin(clock * 62) * camShake);
      const jy = (cos(clock * 54) * camShake);
      pointCamera(passCamPos.clone().addScaledVector(passCamUp, jy), passCamLook.clone().add(v(jx, jy * 0.5, 0)), passCamUp);
    } else {
      pointCamera(passCamPos, passCamLook, passCamUp);
    }

    if (camOptics) {
      camOptics.setLetterbox(passPhase === 'boarding');
      const passFov = passPhase === 'inspect_stamp' ? 42.0 : passPhase === 'boarding' ? 48.0 : 44.5;
      camOptics.update(cam, dt, {
        targetFov: passFov,
        sunDir: returning ? v(-0.80, 0.45, 0.28).normalize() : null,
        sunStrength: 0.72,
        time: clock,
      });
    }
    renderer.render(returning ? isle.scene : scene, cam);
  }

  /**
   * Realistic Extended-Runway Flight Sequence (19.5s total):
   * - Takeoff (0..5.5s): Full-length acceleration roll down the 26-unit runway -> rotation -> climb!
   * - Crossing (5.5..13.5s): Starry South Pacific crossing between miniature worlds!
   * - Landing (13.5..19.5s): Ocean/hill glideslope -> flare -> touchdown -> smooth braking rollout!
   *   On Tanna Island: lands nose-first TOWARD Mount Yasur volcano (-Z, rotY=PI) with ZERO U-turn!
   */
  const T_TAKEOFF = 5.5;
  const T_CROSS_END = 13.5;
  const T_TOTAL = 19.5;

  function flight(dt) {
    time += dt;
    if (time >= T_TOTAL) { arrive(); return; }

    const isTakeoff = time < T_TAKEOFF;
    const isLanding = time >= T_CROSS_END;
    const away = returning !== isLanding;

    // Silky warm fade transitions at start of takeoff (from boarding cut) and between scenes
    const fadeStart = max(0, 1 - time / 0.45);
    const fadeMid1 = max(0, 1 - abs(time - T_TAKEOFF) / 0.45);
    const fadeMid2 = max(0, 1 - abs(time - T_CROSS_END) / 0.45);
    $('#fadeAir').style.opacity = max(fadeStart, fadeMid1, fadeMid2);

    const wide = cam.aspect < 1 ? 1.55 : 1.0;

    if (isTakeoff) {
      const a = away ? field : hub;
      const b = a.plane;
      const u = time / T_TAKEOFF; // 0 -> 1

      // Spool-up (0..0.14) -> long accelerating ground roll (0.14..0.68) -> rotation & liftoff (0.68..1.0)
      const rollPhase = T.MathUtils.clamp((u-.06)/.62,0,1);
      const rollCurve = Math.pow(rollPhase, 1.85);
      const zStart = RUNWAY_Z_MIN + 2.4; // -9.6
      const zLiftoff = RUNWAY_Z_MAX - 3.0; // +11.0 (over 20 units of real ground roll!)
      const airU = max(0, (u - 0.68) / 0.32);

      const pz = u <= 0.68
        ? lerp(zStart, zLiftoff, rollCurve)
        : zLiftoff + airU * 19.67 + airU * airU * 6.1;
      const py = .065 + Math.pow(airU, 1.65) * 9.6;

      // Subtle runway rumble while rolling fast on wheels
      const rumble = u > 0.12 && u < 0.68 ? sin(time * 48) * 0.014 * rollPhase : 0;

      b.position.set(RUNWAY_X, py + rumble, pz);
      b.rotation.order = 'YXZ';
      b.rotation.y = 0; // Always facing +Z down the extended runway!
      b.rotation.x = -0.27 * S(u, 0.58, 0.80); // Negative local X pitches nose UP cleanly!
      b.rotation.z = 0.08 * S(u, 0.78, 1.0); // Gentle picturesque departure bank

      const rpm = lerp(16, 44, S(u, 0, 0.30));
      a.rotors.forEach(m => { m.rotation.z += dt * rpm; });

      // Cinematic runway-side tracking shot that sweeps upward with the climb
      const camX = RUNWAY_X + wide * lerp(8.4, 11.8, u);
      const camY = py + wide * lerp(3.1, 6.2, S(u, 0.55, 1.0));
      const camZ = lerp(pz + wide * 6.8, pz - wide * 8.5, S(u, 0.15, 0.85));
      pointCamera(
        a.point(camX, camY, camZ),
        a.point(RUNWAY_X, py + 1.15, pz + 0.8),
        v(0, 1, 0).applyQuaternion(a.base.quaternion)
      );
      if (camOptics) {
        camOptics.setLetterbox(true);
        camOptics.update(cam, dt, {
          targetFov: 46 + S(u, 0.2, 0.85) * 6.5,
          sunDir: away ? v(-0.80, 0.45, 0.28).normalize() : null,
          sunStrength: 0.95,
          time: clock,
        });
      }
      renderer.render(away ? isle.scene : scene, cam);
    } else if (isLanding) {
      const a = away ? field : hub;
      const b = a.plane;
      const u = (time - T_CROSS_END) / (T_TOTAL - T_CROSS_END); // 0 -> 1
      const toVolcano = away; // Landing on Tanna -> approach from +Z sea, head -Z toward Mount Yasur!
      const dirSign = toVolcano ? -1 : 1; // Travel direction along local Z

      const zApproachStart = toVolcano ? 42.0 : -42.0;
      const zTouchdown = toVolcano ? (RUNWAY_Z_MAX - 2.3) : (RUNWAY_Z_MIN + 2.3); // +11.7 on Tanna, -9.7 on Hub
      const zStop = PARK_Z; // +0.5 (over 11 units of smooth braking rollout!)

      const touchU = 0.44;
      let pz, py, pitchX;

      if (u < touchU) {
        // Glideslope descent & gentle landing flare (nose slightly up!)
        const aU = u / touchU;
        pz = lerp(zApproachStart,zTouchdown,aU*(1+.16*(1-aU)));
        py = .065 + Math.pow(1 - aU, 1.52) * 9.8;
        pitchX = lerp(0.05, -0.095, S(aU, 0.55, 0.96)); // Nose flares gently up right before wheels touch!
      } else {
        // Smooth decelerating braking rollout down the extended runway — ZERO U-turn!
        const rU = min(1, (u - touchU) / (0.94 - touchU));
        const brakeEase = 1 - Math.pow(1 - rU, 2.6);
        pz = lerp(zTouchdown, zStop, brakeEase);
        // Tiny realistic suspension touch bounce right after wheels kiss tarmac
        const bounce = u < touchU + 0.08 ? -sin((u - touchU) / 0.08 * PI) * 0.038 : 0;
        py = .065 + bounce;
        pitchX = lerp(-0.095, 0, S(rU, 0, 0.22));
      }

      b.position.set(RUNWAY_X, py, pz);
      b.rotation.order = 'YXZ';
      // Nose points -Z toward Mount Yasur volcano throughout Tanna landing; +Z on Piggy Kingdom landing!
      b.rotation.y = toVolcano ? PI : 0;
      b.rotation.x = pitchX;
      b.rotation.z = u < touchU ? sin(u * 6) * 0.025 * (1 - u / touchU) : 0;

      const rpm = lerp(38, 12, S(u, 0.55, 0.98));
      a.rotors.forEach(m => { m.rotation.z += dt * rpm; });

      // Cinematic arrival framing (on Tanna, keeps Mount Yasur glowing majestically ahead of the nose!)
      const camX = RUNWAY_X + wide * lerp(10.5, 7.6, u);
      const camY = py + wide * lerp(5.4, 3.2, S(u, 0.2, 0.85));
      const camZ = pz - dirSign * wide * lerp(8.5, -5.2, S(u, 0.3, 0.92));
      pointCamera(
        a.point(camX, camY, camZ),
        a.point(RUNWAY_X, py + 1.15, pz + dirSign * 1.4),
        v(0, 1, 0).applyQuaternion(a.base.quaternion)
      );
      if (camOptics) {
        camOptics.setLetterbox(true);
        camOptics.update(cam, dt, {
          targetFov: 50 - S(u, 0.35, 0.92) * 4.5,
          sunDir: away ? v(-0.80, 0.45, 0.28).normalize() : null,
          sunStrength: 0.95,
          time: clock,
        });
      }
      renderer.render(away ? isle.scene : scene, cam);
    } else {
      // Starry South Pacific crossing
      const u = (time - T_TAKEOFF) / (T_CROSS_END - T_TAKEOFF);
      const s = returning ? -1 : 1;
      space.userData.tick(u);
      ship.position.set((u-.5)*36*s,2.2*sin(u*PI),1.5*sin(2*PI*u));
      ship.rotation.set(-.17*cos(PI*u),s*(PI/2-.25*cos(2*PI*u)),-.17*sin(u*PI*2),'YXZ');
      ship.children.filter(o => o.name === 'Rotor').forEach(m => { m.rotation.z += dt * 38; });
      pointCamera(
        v(ship.position.x + s*(6-12*u), 4.4+1.4*sin(u*PI), (cam.aspect < 1 ? 23 : 13)+6*sin(PI*u)),
        ship.position.clone().add(v(0, 1, 0))
      );
      camOptics?.update(cam,dt,{targetFov:49+6*sin(PI*u),time:clock,sunStrength:0,enableBob:false});
      renderer.render(space, cam);
    }
  }

  /**
   * Expanded Tanna Island Exploration:
   * - Separated macro walkable terrain + smoothed foot contact heights (zero volcano jumping/clipping!)
   * - Silky 3A vertical-damped camera follow & rim crest clearance
   * - Smooth companion follow yaw + White Grass Airport Clerk AAA gaze!
   */
  function island(dt) {
    if (overview) {
      orbit += dt * .14;
      const rad = max(159, 142 / cam.aspect);
      pointCamera(v(sin(orbit) * rad * .62, rad * .76 - 35, cos(orbit) * rad * .62), v(0, -35, 0));
      $('#airTop').textContent = '瓦努阿图　 /　塔那岛全景';
      renderer.render(isle.scene, cam);
      return;
    }

    const keyHeld = (a, b) => +(held.has(a) || held.has(b));
    let h = dx + keyHeld('KeyD', 'ArrowRight') - keyHeld('KeyA', 'ArrowLeft');
    let f = dz + keyHeld('KeyS', 'ArrowDown') - keyHeld('KeyW', 'ArrowUp');
    if(hypot(h,f)>.04 || drag)hiking=false;
    if(hiking && onMountain()){
      let best=Infinity,index=0;
      trailSteps.forEach((p,i)=>{
        const gap=hypot(x-p.x,z-p.z);
        if(gap<best){best=gap;index=i;}
      });
      const dest=trailSteps[Math.min(index+4,60)];
      const heading=Math.atan2(x-dest.x,z-dest.z);
      yaw+=wrapAngle(heading-yaw)*(1-Math.exp(-dt*3.4));
      pitch+=(.55-pitch)*(1-Math.exp(-dt*3));
      h=.43*sin(yaw-heading);
      f=-.43*cos(yaw-heading);
    }
    const moveMag = hypot(h, f);
    const moving = moveMag > .04;
    const stride = dt * (held.has('ShiftLeft') || held.has('ShiftRight') ? 6.4 : 3.9) / max(1, moveMag);

    const stepX = (h * cos(yaw) + f * sin(yaw)) * stride;
    const stepZ = (f * cos(yaw) - h * sin(yaw)) * stride;
    const oldX=x,oldZ=z;
    const nx = x + stepX, nz = z + stepZ;
    if (isWalkable(nx, z) && !rover.blocks(nx,z)) x = nx;
    if (isWalkable(x, nz) && !rover.blocks(x,nz)) z = nz;

    // Smooth companion follow with obstacle safety
    const prevFX = followX, prevFZ = followZ;
    const gap = hypot(followX - x, followZ - z);
    if (gap > 1.56) {
      const pull = 1 - 1.56 / gap;
      const candFX = followX + (x - followX) * pull;
      const candFZ = followZ + (z - followZ) * pull;
      if (isWalkable(candFX, candFZ) && !rover.blocks(candFX,candFZ)) {
        followX = candFX;
        followZ = candFZ;
      } else if (isWalkable(candFX, followZ) && !rover.blocks(candFX,followZ)) {
        followX = candFX;
      } else if (isWalkable(followX, candFZ) && !rover.blocks(followX,candFZ)) {
        followZ = candFZ;
      }
    }
    const followSpeed = hypot(followX - prevFX, followZ - prevFZ) / max(0.001, dt);

    // Smooth vertical foot height & graceful facing turn for both piggies (ZERO volcano hopping!)
    const targetLeadYaw = moving ? yaw + Math.atan2(h, f) : charYaw[0];
    const targetFollowYaw = followSpeed > 0.25 ? Math.atan2(x - followX, z - followZ) : charYaw[0];

    pigs.forEach((p, i) => {
      const a = i ? followX : x;
      const b = i ? followZ : z;
      const targetH = smoothWalkHeight(a, b);
      const visH = walkTerrain(a, b);
      // Critically smooth foot height tracking + safety clamp against visual clipping
      charY[i] += (targetH - charY[i]) * (1 - Math.exp(-dt * 15));
      charY[i] = max(charY[i], visH - 0.035);

      const desYaw = i ? targetFollowYaw : targetLeadYaw;
      charYaw[i] = wrapAngle(charYaw[i] + wrapAngle(desYaw - charYaw[i]) * (1 - Math.exp(-dt * 11)));

      p.root.position.set(a, charY[i] + .03, b);
      p.root.rotation.set(0, charYaw[i], 0);
      const animSpeed = i ? min(1, followSpeed / 4.2) : (moving ? (held.has('ShiftLeft') ? 1.0 : .82) : 0);
      p.animate(clock, animSpeed, false, false, 0, 0, false, 'ghibli');
    });

    // Update White Grass Airport Clerk AAA gaze toward active piggy!
    activePiggyWorld.set(x, charY[0] + 0.95, z);
    const cg = field.clerkGaze.update(dt, field.clerk.root, activePiggyWorld);
    field.clerk.root.rotation.y = cg.bodyYaw;
    field.clerk.animate(clock, cg.engaged, cg);

    // Silky 3A camera follow with independent vertical damping & volcano rim ground clearance!
    const zone = getTannaZone(x, z);
    const coast=['jetty','resort','black_beach','coral_beach'].includes(zone);
    const surface=zone==='jetty'?'wood':onRoute(x,z)?'gravel':coast?'sand':zone==='rim'||zone==='plains'?'ash':zone==='gate'?'gravel':'grass';
    const walked=hypot(x-oldX,z-oldZ);
    audio.field?.mix(surface,coast?1:.09);
    audio.field?.walk(surface,walked,walked/Math.max(dt,.001));
    if(zone==='rim'&&!reached){ hiking=false; reached=true; $('#crater').textContent='亚苏尔火山'; hint('抵达亚苏尔火山  ·  按 E 看火山喷发'); }
    const targetLookX = x - sin(yaw) * (zone === 'rim' ? 2.8 : 1.45);
    const targetLookZ = z - cos(yaw) * (zone === 'rim' ? 2.8 : 1.45);
    const targetLookY = charY[0] + 1.08 + 1.2*(1-T.MathUtils.smoothstep(hypot(x+18.95,z-8.4),0,5));

    const hAlpha = 1 - Math.exp(-dt * 12.5);
    const vAlpha = 1 - Math.exp(-dt * 6.2); // Smooth vertical hysteresis eliminates horizon bounce on slopes!
    if (!islandCam.lengthSq()) {
      camLookSmooth.set(targetLookX, targetLookY, targetLookZ);
    } else {
      camLookSmooth.x += (targetLookX - camLookSmooth.x) * hAlpha;
      camLookSmooth.z += (targetLookZ - camLookSmooth.z) * hAlpha;
      camLookSmooth.y += (targetLookY - camLookSmooth.y) * vAlpha;
    }

    const lodge = hypot(x+17.64,z-8.4);
    const dist = (cam.aspect < 1 ? 12.2 : 9.65) + 3.5*(1-T.MathUtils.smoothstep(lodge,0,5));
    const desiredCam = v(
      x + sin(yaw) * cos(pitch) * dist,
      camLookSmooth.y + sin(pitch) * dist,
      z + cos(yaw) * cos(pitch) * dist
    );

    // Sample macro terrain at both camera & midpoint so camera glides smoothly over volcano ridges without popping!
    const midX = (x + desiredCam.x) * 0.5, midZ = (z + desiredCam.z) * 0.5;
    const minCamY = max(
      smoothWalkHeight(desiredCam.x, desiredCam.z) + 1.45,
      smoothWalkHeight(midX, midZ) + 0.85,
      sea(hypot(desiredCam.x, desiredCam.z)) + 1.2
    );
    desiredCam.y = max(desiredCam.y, minCamY);

    // Raise the camera ray above roofs even when the camera itself is outside the hotel.
    for(let k=2;k<=12;k++){
      const u=k/12;
      const roof=cameraRoof(lerp(x,desiredCam.x,u),lerp(z,desiredCam.z,u));
      if(roof)desiredCam.y=max(desiredCam.y,targetLookY+(roof+.48-targetLookY)/u);
    }
    desiredCam.y=min(desiredCam.y,targetLookY+7.4);
    if (!islandCam.lengthSq()) {
      islandCam.copy(desiredCam);
    } else {
      islandCam.x += (desiredCam.x - islandCam.x) * (1 - Math.exp(-dt * 10.5));
      islandCam.z += (desiredCam.z - islandCam.z) * (1 - Math.exp(-dt * 10.5));
      islandCam.y += (desiredCam.y - islandCam.y) * (1 - Math.exp(-dt * 7.2));
    }

    pointCamera(islandCam, camLookSmooth);
    isle.clearSight(cam,activePiggyWorld,2.22);
    rover.avoidBlocking(cam,activePiggyWorld);

    if (camOptics) {
      const sprinting = moving && (held.has('ShiftLeft') || held.has('ShiftRight'));
      camOptics.setContext(
        () => renderer.render(isle.scene, cam),
        () => $('#airTop').textContent.replace(/\s+/g, ' ').trim()
      );
      camOptics.setLetterbox(false);
      camOptics.update(cam, dt, {
        targetFov: sprinting ? 50.2 : 46.0,
        sunDir: v(-0.80, 0.45, 0.28).normalize(),
        sunStrength: 0.92,
        moveSpeed: moving ? (sprinting ? 1.0 : 0.65) : 0,
        time: clock,
        enableBob: true,
      });
    }

    // Dialogue & location HUD
    const lines = memoryKind === 'resort' ? RESORT_LINES : TRAVEL_MEMORIES.yasur.lines;
    const line = memory >= 0 && lines[Math.floor((clock - memory) / 4)];
    $('#islandLine').textContent = clock<until ? note : line ? line.speaker + '　' + line.text : '';

    const zoneNames = {
      gate: '白草机场',
      rim: '亚苏尔火山',
      jetty: '白草珊瑚栈桥',
      resort: '白草海滨度假酒店',
      coral_beach: '白草珊瑚沙滩',
      plains: '月色灰原',
      black_beach: '黑沙海岸',
      jungle: '南洋椰林',
    };
    if(hypot(x-10.6,z+22)<5)zoneNames.plains='亚苏尔步道口';
    $('#airTop').textContent = '瓦努阿图  /  塔那岛　·　' + (zoneNames[zone] || '南洋椰林');
    $('#islandAction').textContent =
      (zone==='gate' || hypot(x-2.3,z-16)<4.6)
        ? (reached?'E　验票回猪猪国':'E　乘越野车上山')
        : zone === 'rim'
          ? 'E　山里飞出的星星'
          : (zone === 'resort' || zone === 'jetty' || zone === 'coral_beach')
            ? 'E　听海风小憩'
            : onMountain()?(hiking?'E　停下休息':'E　结伴徒步'):reached?'E　前往火山口':'E　前往乘车点';

    const counter=reached && (zone==='gate'||hypot(x-2.3,z-16)<4.6);
    const boarding=!reached&&hypot(x-2.3,z-16)<4.6&&rover.root.visible;
    anchorPrompt($('#islandAction'),counter?field.point(-2.3,2.14,.28):boarding?rover.root.localToWorld(v(0,3.65,0)):null,cam);
    renderer.render(isle.scene, cam);
  }

  state('home');

  return {
    get mode(){return mode},get overview(){return overview},globe,
    transfer(homebound){held.clear();leave();returning=homebound;arrive();},
    point: hub.point,
    checkIn,
    frame(dt, t, playerWorldPos = null, nightFactor = 0) {
      if (hub.plazaLight) {
        // Warm airport terminal & garden-lamp glow smoothly turns on at dusk/night (or during check-in!)
        const lampGlow = mode === 'pass' && !returning ? Math.max(0.85, nightFactor) : nightFactor;
        hub.plazaLight.intensity = S(lampGlow, 0.15, 0.72) * 3.4;
      }
      if (mode === 'home') {
        const g = hub.clerkGaze.update(dt, hub.clerk.root, playerWorldPos);
        hub.clerk.root.rotation.y = g.bodyYaw;
        hub.clerk.animate(t, g.engaged, g);
        return false;
      }
      clock += dt;
      cam.aspect = camera.aspect;
      cam.updateProjectionMatrix();
      if (isle) isle.update(dt, clock);
      wash.uPaint.value = false;
      if(isle) {
        isle.style(styleManager.mode);
        if(field.plazaLight)field.plazaLight.intensity=phase===3?3.6:phase===2?1:0;
      }

      if(mode==='drive'){drive(dt);return true;}
      if(mode==='flight') audio.field?.mix('air',0,'plane',.38+.55*sin(PI*time/T_TOTAL));
      else if(mode==='pass'||overview) audio.field?.mix('wood');
      if (mode === 'pass') {
        updatePass(dt);
      } else if (mode === 'flight') {
        flight(dt);
      } else if (mode === 'island') {
        island(dt);
      } else {
        renderer.render(scene, camera);
      }
      return true;
    },
  };
}
