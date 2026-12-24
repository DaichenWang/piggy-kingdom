import * as THREE from '../vendor/three.module.min.js';
import { createGlowSpriteTexture, createGoldenStarSpriteTexture } from './textures.js?v=67';

/**
 * 「天上掉猫猫」Romantic Lucky Sky-Kitty Meteor Event:
 * An adorable, ethereal translucent starlight kitty descends from the sky like a shooting star,
 * gently boops onto the active piggy's face/snout with a soft bounce, surrounds the piggy with
 * golden 5-point lucky stars & warm blessing sparkles, then floats happily back up into stardust!
 */

function createTranslucentStarlightKitty() {
  const kitty = new THREE.Group();

  // Ethereal translucent crystal/starlight jelly material (clearly non-solid, dreamy & glowing!)
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0xfff0f8,
    emissive: 0xffc89e,
    emissiveIntensity: 0.58,
    transparent: true,
    opacity: 0.56,
    roughness: 0.12,
    metalness: 0.02,
    transmission: 0.42,
    depthWrite: false,
  });

  const earInnerMat = new THREE.MeshBasicMaterial({
    color: 0xffb3c8,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
  });

  const darkEyeMat = new THREE.MeshBasicMaterial({
    color: 0x4f3542,
    transparent: true,
    opacity: 0.85,
  });

  // Plump miniature loaf-kitty body
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.24, 18, 16), bodyMat);
  torso.scale.set(0.95, 0.85, 1.25);
  kitty.add(torso);

  // Inner warm golden lucky star-heart glowing gently inside the translucent kitty!
  const heartCore = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.095, 0),
    new THREE.MeshBasicMaterial({
      color: 0xffe68a,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  kitty.add(heartCore);

  // Cute round kitty head
  const head = new THREE.Group();
  head.position.set(0, 0.16, 0.22);
  kitty.add(head);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.20, 18, 16), bodyMat);
  skull.scale.set(1.08, 0.94, 0.96);
  head.add(skull);

  // Perky triangular translucent cat ears!
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.16, 8), bodyMat);
    ear.position.set(side * 0.125, 0.17, 0.0);
    ear.rotation.z = -side * 0.32;
    head.add(ear);

    const innerEar = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.10, 6), earInnerMat);
    innerEar.position.set(side * 0.125, 0.16, 0.024);
    innerEar.rotation.z = -side * 0.32;
    head.add(innerEar);

    // Happy smiling curved `^ ^` eyes!
    const happyEye = new THREE.Mesh(
      new THREE.TorusGeometry(0.032, 0.009, 6, 12, Math.PI),
      darkEyeMat
    );
    happyEye.position.set(side * 0.075, 0.02, 0.185);
    head.add(happyEye);

    // Rosy translucent kitty cheeks
    const cheek = new THREE.Mesh(
      new THREE.CircleGeometry(0.038, 10),
      earInnerMat
    );
    cheek.position.set(side * 0.125, -0.025, 0.165);
    cheek.rotation.y = side * 0.45;
    head.add(cheek);

    // Delicate luminous starlight whiskers (2 per cheek)
    for (const wy of [-0.012, -0.040]) {
      const whisk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.004, 0.0025, 0.13, 5),
        earInnerMat
      );
      whisk.position.set(side * 0.17, wy, 0.14);
      whisk.rotation.z = Math.PI * 0.5 + side * (wy > -0.02 ? -0.14 : 0.12);
      whisk.rotation.y = -side * 0.35;
      head.add(whisk);
    }
  }

  // Tiny levitating golden starlight halo hovering delicately above the kitty's ears!
  const haloMat = new THREE.MeshBasicMaterial({
    color: 0xffe994,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const kittyHalo = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.011, 8, 22), haloMat);
  kittyHalo.position.set(0, 0.27, 0.0);
  kittyHalo.rotation.x = Math.PI * 0.5;
  head.add(kittyHalo);

  // Tiny pink kitty nose
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), earInnerMat);
  nose.position.set(0, -0.015, 0.195);
  head.add(nose);

  // 4 dainty translucent tucked cat paws
  for (const sx of [-0.12, 0.12]) {
    for (const sz of [-0.14, 0.14]) {
      const paw = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 8), bodyMat);
      paw.position.set(sx, -0.15, sz);
      kitty.add(paw);
    }
  }

  // Cute curved translucent cat tail swishing softly
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.02, -0.25),
    new THREE.Vector3(0.06, 0.12, -0.38),
    new THREE.Vector3(-0.04, 0.28, -0.32),
  ]);
  const tail = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 12, 0.032, 8, false), bodyMat);
  kitty.add(tail);

  // Dreamy soft starlight aura sprite around the kitty!
  const auraTex = createGlowSpriteTexture('#fff9ec', '#ffd8e8', '#ffd275');
  const aura = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: auraTex,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  aura.scale.setScalar(1.85);
  kitty.add(aura);

  return { group: kitty, bodyMat, heartCore, tail, aura, kittyHalo, haloMat };
}

export function buildSkyCatEvent(scene) {
  const kitty = createTranslucentStarlightKitty();
  kitty.group.visible = false;
  scene.add(kitty.group);

  // Meteor starlight trail sparkles following the descending kitty!
  const trailTex = createGlowSpriteTexture('#ffffff', '#ffe8a8', '#ffb8d4');
  const trailSprites = [];
  const trailPositions = [];
  for (let i = 0; i < 12; i++) {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: trailTex,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    sp.scale.setScalar(0.85 - i * 0.055);
    sp.visible = false;
    scene.add(sp);
    trailSprites.push(sp);
    trailPositions.push(new THREE.Vector3());
  }

  // Golden Lucky 5-Point Star Blessing Ring orbiting the piggy after the kitty boops their face!
  const starTex = createGoldenStarSpriteTexture();
  const blessingGroup = new THREE.Group();
  blessingGroup.visible = false;
  const luckyStars = [];
  for (let i = 0; i < 10; i++) {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: starTex,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    sp.scale.setScalar(0.45 + (i % 3) * 0.14);
    blessingGroup.add(sp);
    luckyStars.push({ sprite: sp, phase: (i / 10) * Math.PI * 2, rad: 0.95 + (i % 3) * 0.32 });
  }
  scene.add(blessingGroup);

  const startPos = new THREE.Vector3();
  const facePos = new THREE.Vector3();
  const curPos = new THREE.Vector3();
  const targetUp = new THREE.Vector3();
  const targetFwd = new THREE.Vector3();

  const state = {
    phase: 'idle', // 'idle' | 'falling' | 'boop_face' | 'hover_blessing'
    timer: 34.0,   // Random sky-kitty event timer
    stageT: 0,
    onLanding: null,
    onStartFalling: null,

    trigger(activeChar, manual = false) {
      if (this.phase !== 'idle' && !manual) return false;
      this.phase = 'falling';
      this.stageT = 0;

      // Launch high in the sky above & slightly ahead of the active piggy!
      targetUp.copy(activeChar.dir);
      targetFwd.copy(activeChar.forward);
      const right = new THREE.Vector3().crossVectors(targetUp, targetFwd).normalize();

      startPos
        .copy(activeChar.model.root.position)
        .addScaledVector(targetUp, 22.0)
        .addScaledVector(targetFwd, 12.0)
        .addScaledVector(right, (Math.random() - 0.5) * 8.0);

      kitty.group.position.copy(startPos);
      kitty.group.visible = true;
      kitty.bodyMat.opacity = 0.58;
      kitty.aura.material.opacity = 0.78;
      blessingGroup.visible = false;

      for (let i = 0; i < trailPositions.length; i++) {
        trailPositions[i].copy(startPos);
        trailSprites[i].visible = true;
      }

      if (this.onStartFalling) this.onStartFalling(activeChar);
      return true;
    },

    update(dt, elapsed, activeChar, isStarted) {
      if (!isStarted) return;

      // Compute active piggy's live face / snout world position!
      const up = activeChar.dir;
      const fwd = activeChar.forward;
      facePos
        .copy(activeChar.model.root.position)
        .addScaledVector(up, 1.18)
        .addScaledVector(fwd, 0.58);

      if (this.phase === 'idle') {
        kitty.group.visible = false;
        blessingGroup.visible = false;
        for (const s of trailSprites) s.visible = false;
        this.timer -= dt;
        if (this.timer <= 0) {
          this.trigger(activeChar, false);
        }
        return;
      }

      kitty.heartCore.rotation.y = elapsed * 2.5;
      kitty.tail.rotation.y = Math.sin(elapsed * 6.5) * 0.22;
      if (kitty.kittyHalo) {
        kitty.kittyHalo.position.y = 0.27 + Math.sin(elapsed * 4.2) * 0.018;
        kitty.kittyHalo.rotation.z = elapsed * 1.4;
      }

      if (this.phase === 'falling') {
        this.stageT += dt / 2.4;
        const u = Math.min(1, this.stageT);
        // Smooth curving meteor arc right toward the piggy's face!
        const ease = 1 - Math.pow(1 - u, 2.4);
        curPos.lerpVectors(startPos, facePos, ease);
        // Slight romantic curve arc
        curPos.addScaledVector(up, Math.sin(u * Math.PI) * 3.2);
        kitty.group.position.copy(curPos);

        // Orient kitty facing softly toward the piggy while descending
        const lookAtMat = new THREE.Matrix4().lookAt(curPos, facePos, up);
        kitty.group.quaternion.setFromRotationMatrix(lookAtMat);
        kitty.group.scale.setScalar(0.85 + u * 0.25);

        // Shift meteor starlight trail history
        for (let i = trailPositions.length - 1; i > 0; i--) {
          trailPositions[i].lerp(trailPositions[i - 1], Math.min(1, dt * 16));
          trailSprites[i].position.copy(trailPositions[i]);
          trailSprites[i].material.opacity = (1 - i / trailPositions.length) * 0.85;
        }
        trailPositions[0].copy(curPos);
        trailSprites[0].position.copy(curPos);
        trailSprites[0].material.opacity = 0.92;

        if (u >= 1) {
          this.phase = 'boop_face';
          this.stageT = 0;
          blessingGroup.visible = true;
          if (this.onLanding) this.onLanding(activeChar);
        }
      } else if (this.phase === 'boop_face') {
        this.stageT += dt / 2.6;
        const u = Math.min(1, this.stageT);

        // Soft squishy bounce right on the piggy's face/snout!
        const squish = Math.sin(u * Math.PI * 3.0) * Math.exp(-u * 2.2) * 0.16;
        kitty.group.position.copy(facePos).addScaledVector(up, 0.08 + Math.abs(squish) * 0.35);
        kitty.group.scale.set(1.12 + squish, 1.0 - squish, 1.12 + squish);

        // Face gently toward the piggy so they look eye-to-eye!
        const headCenter = activeChar.model.root.position.clone().addScaledVector(up, 1.18);
        const lookMat = new THREE.Matrix4().lookAt(kitty.group.position, headCenter, up);
        kitty.group.quaternion.setFromRotationMatrix(lookMat);

        // Fade meteor trail softly out
        for (const sp of trailSprites) {
          sp.material.opacity = Math.max(0, sp.material.opacity - dt * 1.4);
          if (sp.material.opacity <= 0.01) sp.visible = false;
        }

        // Orbit golden lucky 5-point stars around the blessed piggy!
        blessingGroup.position.copy(activeChar.model.root.position).addScaledVector(up, 1.25);
        blessingGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), up);
        for (const ls of luckyStars) {
          const a = elapsed * 2.2 + ls.phase;
          const lift = Math.sin(elapsed * 3.0 + ls.phase) * 0.35 + u * 0.3;
          ls.sprite.position.set(Math.cos(a) * ls.rad, lift, Math.sin(a) * ls.rad);
          ls.sprite.material.opacity = Math.min(0.95, u * 3.5);
        }

        if (u >= 1) {
          this.phase = 'hover_blessing';
          this.stageT = 0;
        }
      } else if (this.phase === 'hover_blessing') {
        this.stageT += dt / 4.2;
        const u = Math.min(1, this.stageT);
        const fadeOut = 1 - THREE.MathUtils.smoothstep(u, 0.58, 1.0);

        // Kitty orbits playfully around the piggy's head & floats upward back toward the stars!
        const orbitA = elapsed * 2.1;
        const right = new THREE.Vector3().crossVectors(up, fwd).normalize();
        const orbitR = 0.85 + u * 0.7;
        kitty.group.position
          .copy(activeChar.model.root.position)
          .addScaledVector(up, 1.65 + u * 2.8)
          .addScaledVector(fwd, Math.cos(orbitA) * orbitR)
          .addScaledVector(right, Math.sin(orbitA) * orbitR);
        kitty.group.scale.setScalar(1.0 * (0.4 + fadeOut * 0.6));
        kitty.bodyMat.opacity = 0.56 * fadeOut;
        kitty.aura.material.opacity = 0.78 * fadeOut;
        if (kitty.haloMat) kitty.haloMat.opacity = 0.78 * fadeOut;

        blessingGroup.position.copy(activeChar.model.root.position).addScaledVector(up, 1.25);
        blessingGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), up);
        for (const ls of luckyStars) {
          const a = elapsed * 1.9 + ls.phase;
          ls.sprite.position.set(
            Math.cos(a) * (ls.rad + u * 0.6),
            0.3 + u * 1.4 + Math.sin(elapsed * 2.8 + ls.phase) * 0.3,
            Math.sin(a) * (ls.rad + u * 0.6)
          );
          ls.sprite.material.opacity = fadeOut * 0.92;
        }

        if (u >= 1) {
          this.phase = 'idle';
          this.timer = 42 + Math.random() * 20;
          kitty.group.visible = false;
          blessingGroup.visible = false;
        }
      }
    },
  };

  return state;
}
