import * as THREE from '../vendor/three.module.min.js';
import { WATER_R, getTerrainRadius } from './planet.js?v=64';

/**
 * 治愈系奇遇事件：「暴风雨小龙卷风 · 撑伞飘浮慢降落」
 * (Cozy Ghibli / Mary Poppins Whirlwind Umbrella-Glide Wonder Event!)
 * - Soft pastel mint & sky-cream wind-ribbon funnel with swirling blossoms & golden sparkles
 * - Playfully lifts the piggy ~6.6m into the sky, pops open their cute Piggy/Cat/Ghibli umbrella,
 *   and glides them gently down onto guaranteed safe dry land with zero harm!
 */
export function buildWhirlwindEvent(scene) {
  const root = new THREE.Group();
  root.visible = false;
  scene.add(root);

  // 7 Soft translucent pastel wind-vortex ribbon rings tapering from base to wide airy crown
  const rings = [];
  const ringColors = [0xdff9f0, 0xc7f0ff, 0xf2fff8, 0xd4ecff, 0xfff4d6, 0xc8f2e8, 0xe8f6ff];
  for (let i = 0; i < 7; i++) {
    const u = i / 6;
    const rad = 0.42 + Math.pow(u, 1.25) * 1.95;
    const tube = 0.045 + u * 0.032;
    const mesh = new THREE.Mesh(
      new THREE.TorusGeometry(rad, tube, 7, 26, Math.PI * (1.45 + (i % 2) * 0.3)),
      new THREE.MeshBasicMaterial({
        color: ringColors[i],
        transparent: true,
        opacity: 0.44 - u * 0.14,
        depthWrite: false,
      })
    );
    mesh.rotation.x = Math.PI * 0.5;
    mesh.position.y = 0.35 + u * 5.8;
    root.add(mesh);
    rings.push({
      mesh,
      baseY: mesh.position.y,
      baseOp: 0.44 - u * 0.14,
      speed: (i % 2 === 0 ? 1 : -1) * (3.6 + i * 0.55),
      phase: i * 0.9,
    });
  }

  // 24 Swirling sakura petals, clover leaves & golden sparkles dancing inside the breeze!
  const particles = [];
  const petalCols = [0xffcad8, 0x9ce3a8, 0xffe896, 0xd2f0ff];
  const petalGeo = new THREE.CircleGeometry(0.11, 5);
  for (let i = 0; i < 24; i++) {
    const p = new THREE.Mesh(
      petalGeo,
      new THREE.MeshBasicMaterial({
        color: petalCols[i % petalCols.length],
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    root.add(p);
    particles.push({
      mesh: p,
      phase: i / 24,
      angOff: i * 1.7,
      radScale: 0.72 + (i % 4) * 0.22,
    });
  }

  const state = {
    phase: 'idle', // 'idle' | 'approaching' | 'lifting' | 'gliding'
    timer: 0,
    duration: 1,
    cooldown: 68.0, // Natural breezy wonder cadence (faster while raining!)
    vortexDir: new THREE.Vector3(0, 1, 0),
    startDir: new THREE.Vector3(0, 1, 0),
    landDir: new THREE.Vector3(0, 1, 0),
    peakHeight: 6.6,
    onApproach: null,
    onLiftOff: null,
    onLanded: null,
  };

  function placeVortex(dir, scale = 1, alpha = 1) {
    const r = Math.max(getTerrainRadius(dir), WATER_R);
    root.position.copy(dir).multiplyScalar(r);
    root.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    root.scale.setScalar(scale);
    for (const rg of rings) {
      rg.mesh.material.opacity = rg.baseOp * alpha;
    }
    for (const pt of particles) {
      pt.mesh.material.opacity = 0.85 * alpha;
    }
  }

  function animateVortexVisual(dt, elapsed) {
    for (const rg of rings) {
      rg.mesh.rotation.z += dt * rg.speed;
      rg.mesh.position.y = rg.baseY + Math.sin(elapsed * 3.2 + rg.phase) * 0.22;
      rg.mesh.position.x = Math.cos(elapsed * 2.4 + rg.phase) * 0.16;
      rg.mesh.position.z = Math.sin(elapsed * 2.4 + rg.phase) * 0.16;
    }
    for (const pt of particles) {
      const cyc = (elapsed * 0.42 + pt.phase) % 1;
      const rad = (0.45 + Math.pow(cyc, 1.15) * 2.15) * pt.radScale;
      const a = elapsed * 4.4 + pt.angOff + cyc * 6.0;
      pt.mesh.position.set(Math.cos(a) * rad, 0.25 + cyc * 6.4, Math.sin(a) * rad);
      pt.mesh.rotation.set(elapsed * 3.0, a, elapsed * 2.2);
    }
  }

  function trigger(charState, findSafeLandingFn, manual = false) {
    if (state.phase !== 'idle') return false;
    const up = charState.dir.clone().normalize();
    const ref = Math.abs(up.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
    const t1 = new THREE.Vector3().crossVectors(up, ref).normalize();
    const t2 = new THREE.Vector3().crossVectors(up, t1).normalize();
    const ang = Math.random() * Math.PI * 2;
    const approachOff = t1.clone().multiplyScalar(Math.cos(ang)).addScaledVector(t2, Math.sin(ang)).normalize();

    state.startDir.copy(up);
    state.vortexDir.copy(up).addScaledVector(approachOff, 0.26).normalize();
    state.landDir.copy(findSafeLandingFn ? findSafeLandingFn(up) : up);
    state.phase = 'approaching';
    state.timer = 0;
    state.duration = 1.55;
    state.cooldown = 72 + Math.random() * 45;
    root.visible = true;
    placeVortex(state.vortexDir, 0.65, 0.75);

    if (state.onApproach) state.onApproach(charState, manual);
    return true;
  }

  return {
    get isActive() {
      return state.phase === 'lifting' || state.phase === 'gliding';
    },
    get isApproaching() {
      return state.phase === 'approaching';
    },
    get forceUmbrella() {
      return (state.phase === 'lifting' && state.timer / state.duration > 0.22) || state.phase === 'gliding';
    },
    get phase() {
      return state.phase;
    },
    set onApproach(fn) {
      state.onApproach = fn;
    },
    set onLiftOff(fn) {
      state.onLiftOff = fn;
    },
    set onLanded(fn) {
      state.onLanded = fn;
    },
    trigger,
    update(dt, elapsed, charState, isRaining, canAutoTrigger, findSafeLandingFn) {
      if (state.phase === 'idle') {
        root.visible = false;
        if (canAutoTrigger) {
          // Appears naturally more often during rainstorms, occasionally on breezy clear days!
          state.cooldown -= dt * (isRaining ? 1.85 : 0.65);
          if (state.cooldown <= 0) {
            trigger(charState, findSafeLandingFn, false);
          }
        }
        return;
      }

      state.timer += dt;
      const u = Math.min(1, state.timer / state.duration);
      animateVortexVisual(dt, elapsed);

      if (state.phase === 'approaching') {
        const ease = u * u * (3 - 2 * u);
        const curV = state.vortexDir.clone().lerp(charState.dir, ease).normalize();
        placeVortex(curV, 0.65 + ease * 0.45, Math.min(1, u * 1.6));
        if (u >= 1) {
          state.phase = 'lifting';
          state.timer = 0;
          state.duration = 2.25;
          state.startDir.copy(charState.dir);
          state.landDir.copy(findSafeLandingFn ? findSafeLandingFn(charState.dir) : charState.dir);
          charState.vel.set(0, 0, 0);
          charState.velY = 0;
          if (state.onLiftOff) state.onLiftOff(charState);
        }
        return;
      }

      if (state.phase === 'lifting') {
        // Playful upward spiral lift to ~6.6m while the umbrella pops open!
        const liftEase = 1 - Math.pow(1 - u, 2.4);
        const travelDir = state.startDir.clone().lerp(state.landDir, u * 0.34).normalize();
        const ref = Math.abs(travelDir.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
        const t1 = new THREE.Vector3().crossVectors(travelDir, ref).normalize();
        const t2 = new THREE.Vector3().crossVectors(travelDir, t1).normalize();
        const swirlR = Math.sin(u * Math.PI) * 0.024;
        const swirlAng = u * Math.PI * 3.4;

        charState.dir
          .copy(travelDir)
          .addScaledVector(t1, Math.cos(swirlAng) * swirlR)
          .addScaledVector(t2, Math.sin(swirlAng) * swirlR)
          .normalize();
        charState.jumpY = liftEase * state.peakHeight;
        charState.velY = (1 - u) * 5.2;
        charState.speedRatio = 0;
        // Playful gentle twirl while rising in the breeze
        const qSpin = new THREE.Quaternion().setFromAxisAngle(charState.dir, dt * 3.2 * (1 - u * 0.65));
        charState.forward.applyQuaternion(qSpin);
        charState.forward.sub(charState.dir.clone().multiplyScalar(charState.forward.dot(charState.dir))).normalize();

        placeVortex(travelDir, 1.12 - u * 0.12, 1.0 - u * 0.35);

        if (u >= 1) {
          state.phase = 'gliding';
          state.timer = 0;
          state.duration = 4.35;
        }
        return;
      }

      if (state.phase === 'gliding') {
        // Gentle Mary-Poppins / Totoro umbrella parachute descent onto guaranteed dry land!
        const glideEase = u * u * (3 - 2 * u);
        const baseDir = state.startDir.clone().lerp(state.landDir, 0.34 + glideEase * 0.66).normalize();
        const ref = Math.abs(baseDir.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
        const side = new THREE.Vector3().crossVectors(baseDir, ref).normalize();
        const swayAmp = Math.sin(u * Math.PI) * 0.022;
        const sway = Math.sin(elapsed * 2.5) * swayAmp;

        charState.dir.copy(baseDir).addScaledVector(side, sway).normalize();
        // Smooth gentle parachute curve (lingers softly near peak, then touches down feather-light!)
        const descend = Math.pow(1 - u, 1.32);
        charState.jumpY = descend * state.peakHeight;
        charState.velY = -1.6;
        charState.speedRatio = 0;

        // Vortex softly dissolves into floating sparkles during the first 35% of the glide
        const fade = Math.max(0, 1 - u * 2.6);
        if (fade > 0.02) {
          root.visible = true;
          placeVortex(baseDir, 1.0 + u * 0.4, fade * 0.65);
        } else {
          root.visible = false;
        }

        if (u >= 1) {
          charState.dir.copy(state.landDir);
          charState.jumpY = 0;
          charState.velY = 0;
          charState.vel.set(0, 0, 0);
          state.phase = 'idle';
          root.visible = false;
          if (state.onLanded) state.onLanded(charState);
        }
      }
    },
  };
}
