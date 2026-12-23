import * as THREE from '../vendor/three.module.min.js';

/**
 * Studio Ghibli × Doraemon Flying Play Gadgets Manager (竹蜻蜓 & 绘本喷气背包)
 * - Manual mode: Toggle with `3` (🚁 竹蜻蜓) or `4` (🚀 喷气背包) or Toolbox buttons!
 *   Hold `Space` to climb higher, steer smoothly with `WASD` right over rivers, bridges, trees & windmills!
 * - Idle Roam / Zen AFK mode: Piggy Queen & Piggy General spontaneously put on the Bamboo Copter or Jetpack
 *   every ~34–50s to fly playfully together over the planet for ~14–18s, then gently glide back down onto
 *   guaranteed safe dry land!
 * - Renders soft pastel cotton-cloud puffs & golden starlight exhaust trails for both flying piggies!
 */
export function buildFlightGadgetSystem(scene) {
  // Soft pastel cloud puffs & starlight sparks trailing from jetpack nozzles / copter breeze!
  const POOL_SIZE = 44;
  const puffGeo = new THREE.SphereGeometry(0.14, 7, 7);
  const sparkGeo = new THREE.OctahedronGeometry(0.085, 0);
  const particles = [];

  for (let i = 0; i < POOL_SIZE; i++) {
    const isSpark = i % 3 === 2;
    const mat = new THREE.MeshBasicMaterial({
      color: isSpark ? 0xffe484 : i % 2 === 0 ? 0xfff8ef : 0xd6f4ff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(isSpark ? sparkGeo : puffGeo, mat);
    mesh.visible = false;
    scene.add(mesh);
    particles.push({
      mesh,
      isSpark,
      age: 99,
      maxAge: 0.7,
      vel: new THREE.Vector3(),
      baseScale: isSpark ? 0.85 : 0.72,
    });
  }
  let poolCursor = 0;
  let emitAccum = 0;

  const _pL = new THREE.Vector3();
  const _pR = new THREE.Vector3();
  const _up = new THREE.Vector3();

  function spawnParticle(pos, upDir, gadgetMode, isBoosting) {
    const p = particles[poolCursor];
    poolCursor = (poolCursor + 1) % POOL_SIZE;
    p.age = 0;
    p.maxAge = gadgetMode === 'jetpack' ? (p.isSpark ? 0.52 : 0.74) : 0.65;
    p.mesh.position.copy(pos);
    p.mesh.visible = true;
    p.mesh.material.color.setHex(
      gadgetMode === 'jetpack'
        ? p.isSpark
          ? 0xffdf72
          : isBoosting
            ? 0xffd2b3
            : 0xfff7ec
        : gadgetMode === 'cloud'
          ? p.isSpark
            ? 0xffe896
            : 0xfffaf0
          : gadgetMode === 'broom'
            ? p.isSpark
              ? 0xffdf7a
              : 0xffc6d6
            : p.isSpark
              ? 0xfff1a8
              : 0xe3f8ee
    );
    p.baseScale =
      gadgetMode === 'jetpack'
        ? isBoosting
          ? 1.15
          : 0.86
        : gadgetMode === 'cloud'
          ? p.isSpark
            ? 0.78
            : 1.05
          : gadgetMode === 'broom'
            ? p.isSpark
              ? 0.92
              : 0.66
            : 0.62;
    const spread = gadgetMode === 'jetpack' ? 0.75 : gadgetMode === 'broom' ? 0.65 : 1.0;
    p.vel
      .copy(upDir)
      .multiplyScalar(gadgetMode === 'jetpack' ? -(isBoosting ? 2.8 : 1.85) : gadgetMode === 'cloud' ? -0.25 : -0.45)
      .add(
        new THREE.Vector3(
          (Math.random() - 0.5) * spread,
          (Math.random() - 0.5) * spread,
          (Math.random() - 0.5) * spread
        )
      );
  }

  const ALL_GADGETS = ['copter', 'jetpack', 'cloud', 'broom'];
  const state = {
    mode: 'none', // 'none' | 'copter' | 'jetpack' | 'cloud' | 'broom'
    lastAutoMode: '',
    isLanding: false,
    isAutoPlay: false,
    altitude: 0,
    targetAltitude: 0,
    thrustIntensity: 0,
    flightTimer: 0,
    autoFlightDuration: 15.0,
    autoCooldown: 24.0, // First joyful idle auto-flight after ~24s of idle roam!
    landTargetDir: new THREE.Vector3(0, 1, 0),
    onAutoStart: null,
    onAutoLanded: null,
  };

  function getCruiseAltitude(mode) {
    if (mode === 'jetpack') return 3.55;
    if (mode === 'broom') return 3.45;
    if (mode === 'cloud') return 2.95;
    return 3.15;
  }

  function startFlight(mode, isAuto = false) {
    if (!ALL_GADGETS.includes(mode)) return false;
    state.mode = mode;
    state.isLanding = false;
    state.isAutoPlay = isAuto;
    state.targetAltitude = getCruiseAltitude(mode);
    state.flightTimer = 0;
    state.autoFlightDuration = 14.0 + Math.random() * 5.0;
    return true;
  }

  function requestLanding(safeLandDir) {
    if (state.mode === 'none') return false;
    state.isLanding = true;
    if (safeLandDir) state.landTargetDir.copy(safeLandDir).normalize();
    return true;
  }

  function forceStopImmediate() {
    state.mode = 'none';
    state.isLanding = false;
    state.isAutoPlay = false;
    state.altitude = 0;
    state.targetAltitude = 0;
    state.thrustIntensity = 0;
  }

  return {
    get mode() {
      return state.mode;
    },
    get isFlying() {
      return state.mode !== 'none';
    },
    get isLanding() {
      return state.isLanding;
    },
    get isAutoPlay() {
      return state.isAutoPlay;
    },
    get altitude() {
      return state.altitude;
    },
    get thrustIntensity() {
      return state.thrustIntensity;
    },
    set onAutoStart(fn) {
      state.onAutoStart = fn;
    },
    set onAutoLanded(fn) {
      state.onAutoLanded = fn;
    },
    startFlight,
    requestLanding,
    forceStopImmediate,

    /**
     * Updates flight elevation, safe dry-land descent, idle-roam autonomous takeoff/landing,
     * and exhaust/breeze trail particles for BOTH Piggy Queen & Piggy General!
     */
    update(dt, elapsed, opts) {
      const {
        activeChar,
        companionChar,
        queenModel,
        generalModel,
        isIdleRoam,
        canAutoFly,
        ascendHeld,
        findSafeDryLandFn,
      } = opts;

      // 1. Update existing trail particles cleanly
      for (let i = 0; i < POOL_SIZE; i++) {
        const p = particles[i];
        if (p.age >= p.maxAge) {
          p.mesh.visible = false;
          continue;
        }
        p.age += dt;
        const u = Math.min(1, p.age / p.maxAge);
        p.mesh.position.addScaledVector(p.vel, dt);
        p.vel.multiplyScalar(Math.max(0, 1 - dt * 2.2));
        if (p.isSpark) {
          p.mesh.rotation.x += dt * 4.5;
          p.mesh.rotation.y += dt * 5.2;
          p.mesh.scale.setScalar(p.baseScale * (1 - u * 0.85));
        } else {
          p.mesh.scale.setScalar(p.baseScale * (0.55 + u * 1.45));
        }
        p.mesh.material.opacity = (1 - u) * (p.isSpark ? 0.92 : 0.56);
      }

      // 2. Idle Roam / Zen AFK spontaneous gadget play scheduler (rotates across all 4 whimsical gadgets!)
      if (state.mode === 'none') {
        if (isIdleRoam && canAutoFly) {
          state.autoCooldown -= dt;
          if (state.autoCooldown <= 0) {
            const choices = ALL_GADGETS.filter((g) => g !== state.lastAutoMode);
            const pick = choices[Math.floor(Math.random() * choices.length)];
            state.lastAutoMode = pick;
            startFlight(pick, true);
            state.autoCooldown = 36.0 + Math.random() * 16.0;
            if (state.onAutoStart) state.onAutoStart(pick);
          }
        }
        return;
      }

      // 3. Active flight elevation & landing state machine
      state.flightTimer += dt;

      if (state.isAutoPlay && !state.isLanding) {
        // Gently cruise along scenic hills, then request a safe dry-land touchdown!
        if (!isIdleRoam || !canAutoFly || state.flightTimer >= state.autoFlightDuration) {
          const safeSpot = findSafeDryLandFn ? findSafeDryLandFn(activeChar.dir) : activeChar.dir;
          requestLanding(safeSpot);
        }
      }

      if (state.isLanding) {
        // Glide smoothly toward guaranteed dry land while descending feather-light!
        const toLand = state.landTargetDir.clone().sub(activeChar.dir);
        const tangent = toLand.sub(activeChar.dir.clone().multiplyScalar(toLand.dot(activeChar.dir)));
        if (tangent.lengthSq() > 1e-6) {
          const distArc = activeChar.dir.distanceTo(state.landTargetDir);
          const pullStep = Math.min(distArc, (4.2 * dt) / 34.0);
          activeChar.dir.addScaledVector(tangent.normalize(), pullStep).normalize();
        }
        state.altitude = Math.max(0, state.altitude - dt * 2.55);
        state.thrustIntensity = THREE.MathUtils.lerp(state.thrustIntensity, 0.25, Math.min(1, dt * 6));
        activeChar.jumpY = state.altitude;
        activeChar.velY = -1.6;
        companionChar.jumpY = Math.max(0, state.altitude * 0.96);
        companionChar.velY = -1.5;

        if (state.altitude <= 0.02) {
          const wasAuto = state.isAutoPlay;
          const prevMode = state.mode;
          activeChar.dir.copy(state.landTargetDir);
          activeChar.jumpY = 0;
          activeChar.velY = 0;
          activeChar.vel.set(0, 0, 0);
          companionChar.jumpY = 0;
          companionChar.velY = 0;
          forceStopImmediate();
          if (state.onAutoLanded) state.onAutoLanded(prevMode, wasAuto);
        }
      } else {
        // Hover & climb smoothly!
        const minH = state.mode === 'jetpack' ? 2.2 : 2.1;
        const maxH = state.mode === 'jetpack' ? 7.4 : 6.8;
        if (!state.isAutoPlay && ascendHeld) {
          state.targetAltitude = Math.min(maxH, state.targetAltitude + dt * 3.4);
          state.thrustIntensity = THREE.MathUtils.lerp(state.thrustIntensity, 1.0, Math.min(1, dt * 9));
        } else {
          // Gentle buoyant cruise with airy bobbing wave
          const cruise = getCruiseAltitude(state.mode) + Math.sin(elapsed * 1.65) * 0.36;
          state.targetAltitude = THREE.MathUtils.lerp(state.targetAltitude, Math.max(minH, cruise), Math.min(1, dt * 1.4));
          state.thrustIntensity = THREE.MathUtils.lerp(state.thrustIntensity, 0.58, Math.min(1, dt * 5));
        }
        state.altitude = THREE.MathUtils.lerp(state.altitude, state.targetAltitude, Math.min(1, dt * 3.8));
        const bob = Math.sin(elapsed * (state.mode === 'jetpack' ? 3.2 : 2.5)) * 0.14;
        activeChar.jumpY = Math.max(0.2, state.altitude + bob);
        activeChar.velY = ascendHeld ? 2.6 : Math.cos(elapsed * 2.5) * 0.35;
        companionChar.jumpY = Math.max(0.2, state.altitude + Math.sin(elapsed * 2.5 + 1.1) * 0.18 + 0.15);
        companionChar.velY = Math.cos(elapsed * 2.5 + 1.1) * 0.35;
      }

      // 4. Emit cute storybook exhaust clouds / nimbus wisps / Kiki stardust from BOTH piggies!
      const emitRate =
        state.mode === 'jetpack'
          ? ascendHeld
            ? 36
            : 24
          : state.mode === 'broom'
            ? 20
            : state.mode === 'cloud'
              ? 16
              : 10;
      emitAccum += dt * emitRate;
      while (emitAccum >= 1) {
        emitAccum -= 1;
        for (const [m, st] of [
          [queenModel, activeChar.model === queenModel ? activeChar : companionChar],
          [generalModel, activeChar.model === generalModel ? activeChar : companionChar],
        ]) {
          if (!m || !m.root.visible) continue;
          _up.copy(st.dir);
          if (state.mode === 'jetpack' && m.getJetNozzleWorldPositions) {
            m.getJetNozzleWorldPositions(_pL, _pR);
            spawnParticle(Math.random() < 0.5 ? _pL : _pR, _up, 'jetpack', ascendHeld || state.thrustIntensity > 0.78);
          } else if ((state.mode === 'cloud' || state.mode === 'broom') && m.getMountTailWorldPosition) {
            m.getMountTailWorldPosition(state.mode, _pL);
            spawnParticle(_pL, _up, state.mode, ascendHeld);
          } else if (state.mode === 'copter') {
            _pL.copy(m.root.position).addScaledVector(_up, 1.85);
            spawnParticle(_pL, _up, 'copter', false);
          }
        }
      }
    },
  };
}
