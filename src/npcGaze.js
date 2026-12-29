import * as THREE from '../vendor/three.module.min.js';

const _npcWorld = new THREE.Vector3();
const _targetLocal = new THREE.Vector3();

export function wrapAngle(a) {
  let r = (a + Math.PI) % (Math.PI * 2);
  if (r < 0) r += Math.PI * 2;
  return r - Math.PI;
}

/**
 * AAA-style two-stage NPC gaze & natural body-turn controller:
 * 1. Player enters engageDist -> head turns smoothly first to establish eye contact.
 * 2. When relative yaw exceeds bodyStartYaw -> body rotates smoothly with capped angular
 *    velocity and hysteresis (stops at bodyStopYaw to eliminate micro-jitter).
 * 3. Player leaves disengageDist -> brief natural linger, then smooth return to resting yaw & idle.
 */
export function createNpcGazeController(opts = {}) {
  const cfg = {
    baseYaw: opts.baseYaw ?? 0,
    engageDist: opts.engageDist ?? 6.2,
    disengageDist: opts.disengageDist ?? 7.8,
    maxHeadYaw: opts.maxHeadYaw ?? 0.64,
    maxHeadPitch: opts.maxHeadPitch ?? 0.22,
    bodyStartYaw: opts.bodyStartYaw ?? 0.42,
    bodyStopYaw: opts.bodyStopYaw ?? 0.10,
    maxBodyOffset: opts.maxBodyOffset ?? Math.PI,
    headSpeed: opts.headSpeed ?? 7.2,
    bodySpeed: opts.bodySpeed ?? 3.6,
    maxBodyRate: opts.maxBodyRate ?? 2.45,
    returnDelay: opts.returnDelay ?? 0.45,
    returnSpeed: opts.returnSpeed ?? 2.1,
    eyeHeight: opts.eyeHeight ?? 1.05,
  };

  const state = {
    engaged: false,
    turningBody: false,
    linger: 0,
    bodyYaw: cfg.baseYaw,
    headYaw: 0,
    headPitch: 0,
    turnStep: 0,
    weight: 0,
  };

  return {
    state,
    reset(yaw = cfg.baseYaw) {
      cfg.baseYaw = yaw;
      state.engaged = false;
      state.turningBody = false;
      state.linger = 0;
      state.bodyYaw = yaw;
      state.headYaw = 0;
      state.headPitch = 0;
      state.turnStep = 0;
      state.weight = 0;
    },
    syncBodyYaw(yaw) {
      state.bodyYaw = yaw;
    },
    update(dt, root, targetWorldPos, override = null) {
      const enabled = override?.enabled !== false;
      const forceEngage = !!override?.forceEngage;
      const restYaw = override?.baseYaw !== undefined ? override.baseYaw : cfg.baseYaw;
      const stepDt = Math.min(0.05, Math.max(0.0001, dt));

      let desiredYaw = restYaw;
      let desiredPitch = 0;
      let hasValidTarget = false;

      if (enabled && targetWorldPos && root && root.parent) {
        root.getWorldPosition(_npcWorld);
        const worldDist = _npcWorld.distanceTo(targetWorldPos);

        if (forceEngage) {
          state.engaged = true;
          state.linger = cfg.returnDelay;
        } else if (!state.engaged && worldDist < cfg.engageDist) {
          state.engaged = true;
          state.linger = cfg.returnDelay;
        } else if (state.engaged && worldDist > cfg.disengageDist) {
          state.linger -= stepDt;
          if (state.linger <= 0) {
            state.engaged = false;
            state.turningBody = false;
          }
        } else if (state.engaged) {
          state.linger = cfg.returnDelay;
        }

        if (state.engaged) {
          _targetLocal.copy(targetWorldPos);
          root.parent.worldToLocal(_targetLocal);
          const dx = _targetLocal.x - root.position.x;
          const dz = _targetLocal.z - root.position.z;
          const dy = _targetLocal.y - (root.position.y + cfg.eyeHeight);
          const horiz = Math.hypot(dx, dz);
          if (horiz > 0.18) {
            desiredYaw = Math.atan2(dx, dz);
            desiredPitch = THREE.MathUtils.clamp(-Math.atan2(dy, Math.max(0.7, horiz)) * 0.65, -cfg.maxHeadPitch, cfg.maxHeadPitch);
            hasValidTarget = true;
          }
        }
      } else {
        state.engaged = false;
        state.turningBody = false;
      }

      const prevBodyYaw = state.bodyYaw;

      if (state.engaged && hasValidTarget) {
        // Clamp target body yaw within the NPC's allowed torso arc (e.g. behind a counter vs open ground)
        const offsetFromRest = wrapAngle(desiredYaw - restYaw);
        const clampedBodyTarget = restYaw + THREE.MathUtils.clamp(offsetFromRest, -cfg.maxBodyOffset, cfg.maxBodyOffset);
        const relToBody = wrapAngle(clampedBodyTarget - state.bodyYaw);

        // Stage 2: Hysteresis body turn — only starts when head turns past deadzone, stops cleanly before jitter
        if (!state.turningBody && Math.abs(relToBody) > cfg.bodyStartYaw) {
          state.turningBody = true;
        } else if (state.turningBody && Math.abs(relToBody) < cfg.bodyStopYaw) {
          state.turningBody = false;
        }

        if (state.turningBody) {
          const alpha = 1 - Math.exp(-stepDt * cfg.bodySpeed);
          const maxStep = cfg.maxBodyRate * stepDt;
          const step = THREE.MathUtils.clamp(relToBody * alpha, -maxStep, maxStep);
          state.bodyYaw = wrapAngle(state.bodyYaw + step);
        }

        // Stage 1: Head leads immediately toward exact player bearing relative to current body yaw
        const headTarget = THREE.MathUtils.clamp(wrapAngle(desiredYaw - state.bodyYaw), -cfg.maxHeadYaw, cfg.maxHeadYaw);
        const headAlpha = 1 - Math.exp(-stepDt * cfg.headSpeed);
        state.headYaw += (headTarget - state.headYaw) * headAlpha;
        state.headPitch += (desiredPitch - state.headPitch) * headAlpha;
        state.weight += (1 - state.weight) * (1 - Math.exp(-stepDt * 6.5));
      } else {
        // Stage 3: Smoothly relax head & return body to resting yaw
        const retBodyDiff = wrapAngle(restYaw - state.bodyYaw);
        const bodyAlpha = 1 - Math.exp(-stepDt * cfg.returnSpeed);
        const maxStep = cfg.maxBodyRate * 0.72 * stepDt;
        state.bodyYaw = wrapAngle(state.bodyYaw + THREE.MathUtils.clamp(retBodyDiff * bodyAlpha, -maxStep, maxStep));

        const headAlpha = 1 - Math.exp(-stepDt * (cfg.returnSpeed * 1.9));
        state.headYaw *= Math.max(0, 1 - headAlpha);
        state.headPitch *= Math.max(0, 1 - headAlpha);
        state.weight *= Math.max(0, 1 - (1 - Math.exp(-stepDt * 4.2)));
      }

      const bodyAngularVel = Math.abs(wrapAngle(state.bodyYaw - prevBodyYaw)) / stepDt;
      const targetStep = THREE.MathUtils.clamp(bodyAngularVel / 1.4, 0, 1);
      state.turnStep += (targetStep - state.turnStep) * (1 - Math.exp(-stepDt * 12));

      return state;
    },
  };
}
