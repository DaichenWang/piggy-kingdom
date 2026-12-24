import * as THREE from '../vendor/three.module.min.js';
import { WATER_R, getTerrainRadius } from './planet.js?v=72';

/**
 * Cozy Storybook Rainy Weather System (细腻绘本细雨天气)
 * - 420 delicate diagonal falling raindrops rendered in ONE ultra-fast LineSegments draw call
 * - 14 gentle pastel rain splash ripples pattering around the active piggy
 * - Smooth fade in/out via toggleRain() or gentle periodic showers, keeping the pastel fairytale vibe!
 */

export function buildWeatherSystem(scene) {
  const dropCount = 420;
  const positions = new Float32Array(dropCount * 2 * 3);
  const seeds = [];

  for (let i = 0; i < dropCount; i++) {
    const a = Math.random() * Math.PI * 2;
    const rad = Math.sqrt(Math.random()) * 16.5;
    seeds.push({
      ox: Math.cos(a) * rad,
      oz: Math.sin(a) * rad,
      phase: Math.random(),
      speed: 0.72 + Math.random() * 0.45,
      len: 0.65 + Math.random() * 0.42,
    });
  }

  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const rainMat = new THREE.LineBasicMaterial({
    color: 0xd9ecff,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const rainLines = new THREE.LineSegments(rainGeo, rainMat);
  rainLines.frustumCulled = false;
  rainLines.visible = false;
  scene.add(rainLines);

  // Subtle pastel rain-splash ripple rings pattering softly on ground/water near the player!
  const rippleCount = 14;
  const ripples = [];
  const ripGeo = new THREE.RingGeometry(0.10, 0.16, 14);
  for (let i = 0; i < rippleCount; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xe6f4ff,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(ripGeo, mat);
    mesh.visible = false;
    scene.add(mesh);
    ripples.push({
      mesh,
      phase: i / rippleCount,
      ox: (Math.random() - 0.5) * 14,
      oz: (Math.random() - 0.5) * 14,
    });
  }

  let isRaining = false;
  let intensity = 0;
  let autoWeatherTimer = 95.0; // Occasional peaceful rain shower if left running

  const _t1 = new THREE.Vector3();
  const _t2 = new THREE.Vector3();
  const _base = new THREE.Vector3();
  const _top = new THREE.Vector3();
  const _bot = new THREE.Vector3();
  const _ripDir = new THREE.Vector3();
  const _refA = new THREE.Vector3(0, 1, 0);
  const _refB = new THREE.Vector3(1, 0, 0);
  const _zUnit = new THREE.Vector3(0, 0, 1);

  return {
    get isRaining() {
      return isRaining;
    },
    get intensity() {
      return intensity;
    },
    setRaining(flag) {
      isRaining = Boolean(flag);
      autoWeatherTimer = 110 + Math.random() * 70;
      return isRaining;
    },
    toggleRain() {
      return this.setRaining(!isRaining);
    },
    update(dt, elapsed, centerDir, centerR) {
      autoWeatherTimer -= dt;
      if (autoWeatherTimer <= 0) {
        isRaining = !isRaining;
        autoWeatherTimer = isRaining ? 48 + Math.random() * 26 : 100 + Math.random() * 65;
      }

      const target = isRaining ? 1.0 : 0.0;
      intensity = THREE.MathUtils.lerp(intensity, target, Math.min(1, dt * 1.4));

      if (intensity < 0.01) {
        rainLines.visible = false;
        for (const r of ripples) r.mesh.visible = false;
        return;
      }

      rainLines.visible = true;
      rainMat.opacity = intensity * 0.44;

      const ref = Math.abs(centerDir.y) < 0.9 ? _refA : _refB;
      _t1.crossVectors(centerDir, ref).normalize();
      _t2.crossVectors(centerDir, _t1).normalize();

      const posAttr = rainGeo.attributes.position;
      const heightSpan = 16.5;

      for (let i = 0; i < dropCount; i++) {
        const s = seeds[i];
        const fall = 1.0 - ((elapsed * s.speed + s.phase) % 1.0);
        const h = fall * heightSpan - 1.5;
        // Subtle breeze slant along _t1
        const windDrift = (1.0 - fall) * 1.65;

        _base
          .copy(centerDir)
          .multiplyScalar(centerR + h)
          .addScaledVector(_t1, s.ox + windDrift)
          .addScaledVector(_t2, s.oz);

        _top.copy(_base).addScaledVector(centerDir, s.len).addScaledVector(_t1, -0.11);
        _bot.copy(_base);

        const idx = i * 6;
        posAttr.array[idx] = _top.x;
        posAttr.array[idx + 1] = _top.y;
        posAttr.array[idx + 2] = _top.z;
        posAttr.array[idx + 3] = _bot.x;
        posAttr.array[idx + 4] = _bot.y;
        posAttr.array[idx + 5] = _bot.z;
      }
      posAttr.needsUpdate = true;

      // Update gentle splash ripple rings around player
      for (const r of ripples) {
        const cyc = (elapsed * 1.15 + r.phase) % 1.0;
        if (cyc < 0.04) {
          r.ox = (Math.random() - 0.5) * 13.5;
          r.oz = (Math.random() - 0.5) * 13.5;
        }
        r.mesh.visible = true;
        _ripDir
          .copy(centerDir)
          .addScaledVector(_t1, r.ox / WATER_R)
          .addScaledVector(_t2, r.oz / WATER_R)
          .normalize();
        const surfR = Math.max(getTerrainRadius(_ripDir), WATER_R) + 0.05;
        r.mesh.position.copy(_ripDir).multiplyScalar(surfR);
        r.mesh.quaternion.setFromUnitVectors(_zUnit, _ripDir);
        r.mesh.scale.setScalar(0.6 + cyc * 2.4);
        r.mesh.material.opacity = (1 - cyc) * intensity * 0.42;
      }
    },
  };
}
