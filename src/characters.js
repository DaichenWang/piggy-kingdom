import * as THREE from '../vendor/three.module.min.js';
import { instantiateBlenderAsset } from './modelLoader.js?v=77';

/**
 * Blender 5.3.1 Studio-Sculpted 三渲二 (3D-to-2D) Character Cast for《猪猪国》(Piggy Kingdom)!
 * Every character is loaded directly from `assets/models/ghibli_characters.glb`
 * (authored in `assets/blend/ghibli_characters.blend`) with hand-painted StyleManager
 * watercolor/plush materials, soft ink outlines, and articulated animation pivots!
 *
 * Cast:
 *  1. 猪猪国王 (Piggy Queen — Char_Queen: filigree pearl crown, round scholar glasses, folded starry cape)
 *  2. 猪猪将军 (Piggy General — Char_General: tailored navy haori, sculpted diamond-section back greatsword)
 *  3. 鼠鼠大厨 (Mouse Chef — Char_MouseChef: cupped big ears, pleated chef toque, apron, ladle & carryPivot)
 *  4. 售票员猪猪 (Ticket Piggy — Char_TicketPiggy: peaked stationmaster cap, conductor vest, bowtie & ticket)
 *  5. 彩蛋「奶娃」(Naiwa — Char_Naiwa: seamless mango-yellow pear body, potbelly, 4-finger paws & mint eyes)
 */

function getPivot(root, name) {
  const obj = root.getObjectByName(name);
  if (obj) return obj;
  // Fallback safe dummy group so animations never throw even if a node name shifts
  const fallback = new THREE.Group();
  root.add(fallback);
  return fallback;
}

function attachFashionSockets(root, bodyPivot, face, isQueen) {
  const headSocket = new THREE.Group();
  headSocket.name = 'Fashion_HeadSocket';
  headSocket.position.set(0, 0.39, 0.0);
  face.add(headSocket);

  const faceSocket = new THREE.Group();
  faceSocket.name = 'Fashion_FaceSocket';
  faceSocket.position.set(0, 0.058, 0.468);
  face.add(faceSocket);

  const backSocket = new THREE.Group();
  backSocket.name = 'Fashion_BackSocket';
  backSocket.position.set(0, 0.68, -0.50);
  bodyPivot.add(backSocket);

  // Overhead Held Umbrella Rig (auto-raised in rain/snow or manually via G / Toolbox!)
  const umbrellaPivot = new THREE.Group();
  umbrellaPivot.name = 'Held_UmbrellaPivot';
  umbrellaPivot.position.set(0.32, 0.86, 0.22);
  umbrellaPivot.scale.setScalar(0.0001);
  umbrellaPivot.visible = false;
  bodyPivot.add(umbrellaPivot);

  const furMeshes = [];
  const outfitMeshes = [];
  const outfitTrimMeshes = [];
  root.traverse((obj) => {
    if (!obj.isMesh) return;
    const mn = obj.userData.__matName || '';
    if (mn.startsWith('Fur_')) furMeshes.push(obj);
    if (mn.startsWith('Cape_Starry') || mn.startsWith('Haori_Navy')) outfitMeshes.push(obj);
    if (mn === 'Cloth_CapeCollar' || mn === 'Cloth_NavyDark') outfitTrimMeshes.push(obj);
  });

  return {
    sockets: { head: headSocket, face: faceSocket, back: backSocket, umbrella: umbrellaPivot },
    defaultParts: {
      crown: isQueen ? root.getObjectByName('Queen_Crown') : null,
      glasses: isQueen ? root.getObjectByName('Queen_Glasses') : null,
      sword: !isQueen ? root.getObjectByName('General_SwordPivot') : null,
      furMeshes,
      outfitMeshes,
      outfitTrimMeshes,
    },
  };
}

function populateHeldUmbrellas(umbrellaPivot, styleManager) {
  const specs = [
    ['piggy', 'Prop_UmbrellaPiggy', 0x7a4254],
    ['cat', 'Prop_UmbrellaCat', 0x705136],
    ['ghibli', 'Prop_UmbrellaGhibli', 0x455c4f],
    ['guofeng', 'Prop_UmbrellaGuofeng', 0x6b3a32],
  ];
  const models = {};
  for (const [key, assetName, outlineColor] of specs) {
    const obj = instantiateBlenderAsset('fashion', assetName, styleManager, {
      keepOutline: true,
      outlineColor,
      outlineThickness: 0.018,
    });
    if (obj) {
      obj.name = `Held_Umb_${key}`;
      obj.visible = false;
      umbrellaPivot.add(obj);
      models[key] = obj;
    }
  }
  return models;
}

/**
 * Mounts 3D Blender-sculpted Flying Play Gadgets (`Prop_BambooCopter` on head, `Prop_Jetpack` on back)
 * onto Piggy Queen & Piggy General, with articulated rotor spin, blur disc, flickering twin jet flames,
 * and automatic non-clipping visibility management!
 */
function populateFlightGadgets(face, bodyPivot, fashionRig, styleManager) {
  const copterPivot = new THREE.Group();
  copterPivot.name = 'Flight_CopterPivot';
  copterPivot.position.set(0, 0.40, 0.0);
  copterPivot.visible = false;
  face.add(copterPivot);

  const copterModel = instantiateBlenderAsset('fashion', 'Prop_BambooCopter', styleManager, {
    keepOutline: true,
    outlineColor: 0x5c4a45,
    outlineThickness: 0.020,
  });
  let rotorPivot = null;
  let blurDisc = null;
  if (copterModel) {
    copterPivot.add(copterModel);
    rotorPivot = copterModel.getObjectByName('Copter_Rotor');
    blurDisc = copterModel.getObjectByName('Copter_BlurDisc');
    if (blurDisc) {
      blurDisc.traverse((ch) => {
        if (ch.isMesh && ch.material) {
          ch.material = ch.material.clone();
          ch.material.transparent = true;
          ch.material.opacity = 0.24;
          ch.material.depthWrite = false;
        }
      });
    }
  }

  const jetPivot = new THREE.Group();
  jetPivot.name = 'Flight_JetpackPivot';
  jetPivot.position.set(0, 0.70, -0.49);
  jetPivot.visible = false;
  bodyPivot.add(jetPivot);

  const jetModel = instantiateBlenderAsset('fashion', 'Prop_Jetpack', styleManager, {
    keepOutline: true,
    outlineColor: 0x5c4a45,
    outlineThickness: 0.020,
  });
  let flameL = null;
  let flameR = null;
  if (jetModel) {
    jetPivot.add(jetModel);
    flameL = jetModel.getObjectByName('Jet_FlameL');
    flameR = jetModel.getObjectByName('Jet_FlameR');
  }

  // 3. Fluffy Golden-Cream Flying Nimbus Cloud beneath feet (`Prop_CloudMount`)
  const cloudPivot = new THREE.Group();
  cloudPivot.name = 'Flight_CloudPivot';
  cloudPivot.position.set(0, 0.04, 0.02);
  cloudPivot.visible = false;
  bodyPivot.add(cloudPivot);

  const cloudModel = instantiateBlenderAsset('fashion', 'Prop_CloudMount', styleManager, {
    keepOutline: true,
    outlineColor: 0x7a6554,
    outlineThickness: 0.018,
  });
  if (cloudModel) cloudPivot.add(cloudModel);

  // 4. Studio Ghibli Kiki's Starlight Magic Broom (`Prop_MagicBroom`)
  const broomPivot = new THREE.Group();
  broomPivot.name = 'Flight_BroomPivot';
  broomPivot.position.set(0, 0.24, 0.04);
  broomPivot.visible = false;
  bodyPivot.add(broomPivot);

  const broomModel = instantiateBlenderAsset('fashion', 'Prop_MagicBroom', styleManager, {
    keepOutline: true,
    outlineColor: 0x5c4a45,
    outlineThickness: 0.018,
  });
  let broomLantern = null;
  if (broomModel) {
    broomPivot.add(broomModel);
    broomLantern = broomModel.getObjectByName('Broom_Lantern');
  }

  let savedCrownVis = null;
  let savedSwordVis = null;
  let prevGadget = 'none';

  return {
    update(gadgetMode, dt, time, thrust = 0.6) {
      const mode =
        gadgetMode === 'copter' || gadgetMode === 'jetpack' || gadgetMode === 'cloud' || gadgetMode === 'broom'
          ? gadgetMode
          : 'none';
      if (mode !== prevGadget) {
        // Restore any temporarily tucked default accessories cleanly
        if (prevGadget === 'copter') {
          if (fashionRig.defaultParts.crown && savedCrownVis !== null) {
            fashionRig.defaultParts.crown.visible = savedCrownVis;
          }
          fashionRig.sockets.head.visible = true;
          savedCrownVis = null;
        } else if (prevGadget === 'jetpack') {
          if (fashionRig.defaultParts.sword && savedSwordVis !== null) {
            fashionRig.defaultParts.sword.visible = savedSwordVis;
          }
          fashionRig.sockets.back.visible = true;
          savedSwordVis = null;
        }

        // Tuck conflicting hat/crown (for Bamboo Copter) or back sword/wings (for Jetpack) to guarantee ZERO clipping!
        if (mode === 'copter') {
          if (fashionRig.defaultParts.crown) {
            savedCrownVis = fashionRig.defaultParts.crown.visible;
            fashionRig.defaultParts.crown.visible = false;
          }
          fashionRig.sockets.head.visible = false;
        } else if (mode === 'jetpack') {
          if (fashionRig.defaultParts.sword) {
            savedSwordVis = fashionRig.defaultParts.sword.visible;
            fashionRig.defaultParts.sword.visible = false;
          }
          fashionRig.sockets.back.visible = false;
        }
        prevGadget = mode;
      }

      copterPivot.visible = mode === 'copter';
      jetPivot.visible = mode === 'jetpack';
      cloudPivot.visible = mode === 'cloud';
      broomPivot.visible = mode === 'broom';

      if (mode === 'copter' && rotorPivot) {
        rotorPivot.rotation.y += dt * (26.0 + thrust * 10.0);
        if (blurDisc) {
          blurDisc.scale.setScalar(0.92 + Math.sin(time * 28.0) * 0.06);
        }
      }
      if (mode === 'jetpack') {
        const flickL = 0.78 + thrust * 0.65 + Math.sin(time * 38.0) * 0.16;
        const flickR = 0.78 + thrust * 0.65 + Math.cos(time * 43.0 + 1.1) * 0.16;
        if (flameL) flameL.scale.set(0.85 + thrust * 0.25, Math.max(0.25, flickL), 0.85 + thrust * 0.25);
        if (flameR) flameR.scale.set(0.85 + thrust * 0.25, Math.max(0.25, flickR), 0.85 + thrust * 0.25);
      }
      if (mode === 'cloud') {
        const puffPulse = 1.0 + Math.sin(time * 3.4) * 0.045;
        cloudPivot.scale.set(puffPulse, 1.0 - Math.sin(time * 3.4) * 0.035, puffPulse);
        cloudPivot.rotation.z = Math.sin(time * 2.1) * 0.06;
      }
      if (mode === 'broom') {
        broomPivot.rotation.x = -0.06 - thrust * 0.10 + Math.sin(time * 2.8) * 0.035;
        if (broomLantern) {
          broomLantern.rotation.x = 0.22 + thrust * 0.25 + Math.sin(time * 4.5) * 0.12;
          broomLantern.rotation.z = Math.cos(time * 3.2) * 0.14;
        }
      }
    },
    getJetNozzleWorldPositions(outL, outR) {
      if (flameL && flameR) {
        flameL.getWorldPosition(outL);
        flameR.getWorldPosition(outR);
      } else {
        jetPivot.getWorldPosition(outL);
        outR.copy(outL);
      }
    },
    getMountTailWorldPosition(mode, outPos) {
      if (mode === 'broom') {
        broomPivot.updateMatrixWorld(true);
        outPos.set(0, -0.02, -1.05).applyMatrix4(broomPivot.matrixWorld);
      } else {
        cloudPivot.updateMatrixWorld(true);
        outPos.set(0, -0.08, -0.78).applyMatrix4(cloudPivot.matrixWorld);
      }
      return outPos;
    },
  };
}

function easeOutBack(t) {
  const c1 = 1.42;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

/**
 * Silky two-stage spring umbrella open/close animation:
 *  - Stage 1 (0.00 -> 0.42): Paw lifts handle smoothly into position while canopy stays slim & folded
 *  - Stage 2 (0.36 -> 1.00): Canopy blooms outward radially with a gentle elastic pop + playful twist!
 *  - Reverse on close: Canopy folds slim first, then lowers smoothly without abrupt popping!
 */
function updateHeldUmbrellaVisual(umbrellaPivot, umbModels, backSocket, umbBlend, umbStyle, time) {
  const show = umbBlend > 0.015;
  umbrellaPivot.visible = show;
  if (show) {
    // Stage 1: Handle & shaft smooth rise
    const raiseT = THREE.MathUtils.clamp(umbBlend / 0.44, 0, 1);
    const raiseEase = raiseT * raiseT * (3 - 2 * raiseT);

    // Stage 2: Radial canopy bloom with soft overshoot!
    const bloomT = THREE.MathUtils.clamp((umbBlend - 0.34) / 0.66, 0, 1);
    const bloomEase = bloomT > 0 ? easeOutBack(bloomT) : 0;

    const scaleY = 0.16 + raiseEase * 0.84;
    const scaleXZ = 0.15 + bloomEase * 0.85;
    umbrellaPivot.scale.set(Math.max(0.01, scaleXZ), Math.max(0.01, scaleY), Math.max(0.01, scaleXZ));

    // Gentle upward slide into paw + subtle twist while blooming open + soft breeze sway once open
    umbrellaPivot.position.y = 0.86 - (1 - raiseEase) * 0.28;
    const swayAmt = bloomT * bloomT;
    umbrellaPivot.rotation.y = (1 - bloomT) * 0.95;
    umbrellaPivot.rotation.z = 0.06 + (1 - raiseEase) * 0.42 + Math.sin(time * 2.2) * 0.042 * swayAmt;
    umbrellaPivot.rotation.x = -0.05 + (1 - raiseEase) * 0.35 + Math.cos(time * 1.7) * 0.028 * swayAmt;

    const activeKey = umbModels[umbStyle] ? umbStyle : 'piggy';
    for (const [k, obj] of Object.entries(umbModels)) {
      obj.visible = k === activeKey;
    }
  }
  // If wearing Back_PaperUmbrella and holding guofeng umbrella overhead, hide back duplicate cleanly!
  const backUmb = backSocket.getObjectByName('Back_PaperUmbrella');
  if (backUmb) {
    backUmb.visible = !(umbBlend > 0.22 && umbStyle === 'guofeng');
  }
}

/**
 * Real-Time Soft Cloth Weight, Gravity, Inertia & Wind-Wave Simulator for body-hugging cloaks!
 * - Shoulders (w = 0) stay 100% locked snug against the piggy's body (ZERO cardboard hinge!)
 * - Lower fabric hangs naturally under gravity when idle, trails backward with spring-damped inertia
 *   when running (and settles back down with realistic fabric weight when stopping!), and billows softly
 *   during jumps or Whirlwind umbrella glides!
 */
function createClothRig(rootObj, meshName, opts = {}) {
  const mesh = rootObj.getObjectByName(meshName);
  if (!mesh || !mesh.isMesh || !mesh.geometry) return null;

  mesh.geometry = mesh.geometry.clone();
  if (mesh.material) {
    if (Array.isArray(mesh.material)) {
      mesh.material.forEach((m) => { m.side = THREE.DoubleSide; });
    } else {
      mesh.material.side = THREE.DoubleSide;
    }
  }

  const posAttr = mesh.geometry.attributes.position;
  const count = posAttr.count;
  const restPos = new Float32Array(posAttr.array.length);
  restPos.set(posAttr.array);

  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < count; i++) {
    const y = restPos[i * 3 + 1];
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const spanY = Math.max(0.05, maxY - minY);
  const weights = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const y = restPos[i * 3 + 1];
    weights[i] = THREE.MathUtils.clamp((maxY - y) / spanY, 0, 1);
  }

  const trailStrength = opts.trailStrength ?? 0.24;
  const liftStrength = opts.liftStrength ?? 0.16;
  const waveStrength = opts.waveStrength ?? 0.018;
  const swayStrength = opts.swayStrength ?? 0.022;

  let lagPos = 0;
  let lagVel = 0;
  let airLift = 0;
  let idleAccum = 0;

  return {
    update(dt, time, speedRatio, velY, isAirborne, strideSin) {
      // Critically damped cloth inertia spring (feels genuinely heavy & silky!)
      const targetLag = Math.min(1.25, speedRatio);
      const springK = 36.0;
      const damp = 9.2;
      const acc = (targetLag - lagPos) * springK - lagVel * damp;
      lagVel += acc * dt;
      lagPos = Math.max(-0.14, lagPos + lagVel * dt);

      // Falling / umbrella-gliding gently lifts the lower hem upward; rising hugs cloth down
      const targetLift = isAirborne ? THREE.MathUtils.clamp(-velY / 8.5, -0.35, 1.0) : 0;
      airLift = THREE.MathUtils.lerp(airLift, targetLift, Math.min(1, dt * 7.5));

      // Throttle CPU vertex uploads to ~30Hz while standing idle (full 60Hz whenever moving or airborne!)
      if (!isAirborne && speedRatio < 0.05 && Math.abs(lagPos) < 0.04 && Math.abs(airLift) < 0.03) {
        idleAccum += dt;
        if (idleAccum < 0.033) return;
        idleAccum = 0;
      } else {
        idleAccum = 0;
      }

      const arr = posAttr.array;
      const waveFreq = 3.2 + speedRatio * 5.0 + Math.abs(airLift) * 2.4;
      const waveAmp = (0.006 + speedRatio * waveStrength + Math.abs(airLift) * 0.018);

      for (let i = 0; i < count; i++) {
        const w = weights[i];
        const i3 = i * 3;
        const rx = restPos[i3];
        const ry = restPos[i3 + 1];
        const rz = restPos[i3 + 2];

        if (w < 0.04) {
          arr[i3] = rx;
          arr[i3 + 1] = ry;
          arr[i3 + 2] = rz;
          continue;
        }

        const w2 = w * w;
        // Dramatic, joyful fluttering cloth trail behind (-Z in Three.js) when walking/sprinting/jumping!
        const backMask = rz < 0.12 ? 1.0 : 0.42;
        const trailZ = -(lagPos * trailStrength + Math.max(0, airLift) * liftStrength) * w2 * backMask;
        // Expressive traveling cloth wave from shoulders down to the thick hem!
        const ripple = Math.sin(time * waveFreq - w * 5.2 + rx * 5.0) * waveAmp * w2;
        const flareOut = (lagPos * 0.10 + Math.max(0, airLift) * 0.14) * w2;

        // Visible upward billow when trailing fast so the cape genuinely flies up while running!
        const arcLiftY = Math.abs(trailZ) * 0.34 + airLift * 0.15 * w2;
        const swayX = strideSin * swayStrength * Math.min(1, speedRatio) * w2;

        arr[i3] = rx + swayX + Math.sign(rx || 1) * flareOut * 0.52 + ripple * 0.45;
        arr[i3 + 1] = ry + arcLiftY + ripple * 0.35;
        arr[i3 + 2] = rz + trailZ - flareOut * backMask + ripple;
      }
      posAttr.needsUpdate = true;
    },
  };
}

function animateBackWings(backSocket, time, speedRatio) {
  const wl = backSocket.getObjectByName('Wing_L');
  const wr = backSocket.getObjectByName('Wing_R');
  if (wl && wr) {
    const freq = 5.5 + speedRatio * 9.0;
    const amp = 0.22 + speedRatio * 0.28;
    const flap = Math.sin(time * freq) * amp;
    wl.rotation.y = 0.12 + flap;
    wr.rotation.y = -0.12 - flap;
  }
}

/**
 * 1. 猪猪国王 (Piggy Queen)
 */
export function createPiggyQueen(styleManager) {
  const root = new THREE.Group();
  root.name = 'PiggyQueen';

  const model = instantiateBlenderAsset('characters', 'Char_Queen', styleManager, {
    keepOutline: true,
    outlineColor: 0x5c4a45,
    outlineThickness: 0.022,
  });
  if (model) root.add(model);

  const bodyPivot = getPivot(root, 'Queen_BodyPivot');
  const face = getPivot(root, 'Queen_FacePivot');
  const capePivot = getPivot(root, 'Queen_CapePivot');
  const leftArm = getPivot(root, 'Queen_ArmL');
  const rightArm = getPivot(root, 'Queen_ArmR');
  const leftLeg = getPivot(root, 'Queen_LegL');
  const rightLeg = getPivot(root, 'Queen_LegR');
  const tail = getPivot(root, 'Queen_TailPivot');
  const fashionRig = attachFashionSockets(root, bodyPivot, face, true);
  const umbModels = populateHeldUmbrellas(fashionRig.sockets.umbrella, styleManager);
  const flightRig = populateFlightGadgets(face, bodyPivot, fashionRig, styleManager);
  // Thick solidified royal cape with lively fluttering trail while walking, sprinting & jumping!
  const capeCloth = createClothRig(root, 'Queen_Cape', {
    trailStrength: 0.54,
    liftStrength: 0.28,
    waveStrength: 0.036,
    swayStrength: 0.038,
  });

  const baseBodyY = bodyPivot.position.y;
  const baseLegLY = leftLeg.position.y;
  const baseLegRY = rightLeg.position.y;
  const baseCapeX = capePivot.rotation.x;
  const baseArmLX = leftArm.rotation.x;
  const baseArmRX = rightArm.rotation.x;
  const baseArmLZ = leftArm.rotation.z;
  const baseArmRZ = rightArm.rotation.z;
  const baseTailZ = tail.rotation.z;

  let stridePhase = 0;
  let lastTime = 0;
  let airBlend = 0;
  let umbBlend = 0;

  return {
    root,
    id: 'queen',
    nameZh: '猪猪国王',
    titleZh: '戴黑框眼镜的学者女王',
    fashionRig,
    getJetNozzleWorldPositions: flightRig.getJetNozzleWorldPositions,
    getMountTailWorldPosition: flightRig.getMountTailWorldPosition,
    animate(time, speedRatio, wading, isInspecting, jumpY = 0, velY = 0, umbrellaOpen = false, umbrellaStyle = 'ghibli', flightMode = 'none', flightThrust = 0.6) {
      const dt = Math.min(0.05, Math.max(0, time - lastTime));
      lastTime = time;
      const isGadgetFlying =
        flightMode === 'copter' || flightMode === 'jetpack' || flightMode === 'cloud' || flightMode === 'broom';
      const isAirborne = jumpY > 0.03 || isGadgetFlying;
      airBlend = THREE.MathUtils.lerp(airBlend, isAirborne ? 1 : 0, Math.min(1, dt * 16));
      const umbTarget = umbrellaOpen && !isGadgetFlying ? 1 : 0;
      const umbSpeed = umbrellaOpen ? 3.8 : 4.6;
      umbBlend = THREE.MathUtils.lerp(umbBlend, umbTarget, Math.min(1, dt * umbSpeed));
      if (Math.abs(umbBlend - umbTarget) < 0.004) umbBlend = umbTarget;
      const armUmbEase = THREE.MathUtils.smoothstep(umbBlend, 0.0, 0.55);
      const gnd = 1 - airBlend;

      const amp = Math.min(1, speedRatio) * gnd;
      const runF = Math.max(0, Math.min(1, (speedRatio - 0.62) / 0.55)) * gnd;
      if (!isAirborne && amp > 0.02) {
        stridePhase += dt * (wading ? 7.2 : 8.8 + runF * 5.8);
      }

      const s = Math.sin(stridePhase);
      const c = Math.cos(stridePhase);
      const riseT = THREE.MathUtils.clamp(velY / 9.2, -1, 1);

      const legSwing = (0.48 + runF * 0.34) * amp;
      const dangleKick = isGadgetFlying && flightMode !== 'cloud' ? Math.sin(time * 5.4) * (flightMode === 'broom' ? 0.14 : 0.24) : 0;
      const airLegX =
        flightMode === 'cloud'
          ? 0.02
          : flightMode === 'broom'
            ? 0.34 + dangleKick
            : isGadgetFlying
              ? 0.14 + dangleKick
              : -0.26 * riseT;
      leftLeg.rotation.x = THREE.MathUtils.lerp(s * legSwing, airLegX, airBlend);
      rightLeg.rotation.x = THREE.MathUtils.lerp(
        -s * legSwing,
        flightMode === 'cloud' ? -0.02 : flightMode === 'broom' ? 0.34 - dangleKick : isGadgetFlying ? 0.14 - dangleKick : airLegX,
        airBlend
      );
      leftLeg.position.y =
        baseLegLY +
        Math.max(0, c) * (wading ? 0.11 : 0.045 + runF * 0.03) * amp +
        airBlend * (flightMode === 'cloud' ? 0.01 : 0.035 + Math.max(0, riseT) * 0.025);
      rightLeg.position.y =
        baseLegRY +
        Math.max(0, -c) * (wading ? 0.11 : 0.045 + runF * 0.03) * amp +
        airBlend * (flightMode === 'cloud' ? 0.01 : 0.035 + Math.max(0, riseT) * 0.025);

      const armSwing = (0.42 + runF * 0.36) * amp;
      const airArmX =
        flightMode === 'broom'
          ? -0.62
          : flightMode === 'cloud'
            ? -0.10
            : isGadgetFlying
              ? (flightMode === 'jetpack' ? -0.22 : -0.14)
              : -0.34 - riseT * 0.24;
      const airArmOut =
        flightMode === 'broom'
          ? 0.16
          : flightMode === 'cloud'
            ? 0.44 + Math.sin(time * 2.8) * 0.08
            : isGadgetFlying
              ? 0.56 + Math.sin(time * 4.2) * 0.08
              : 0.38 + Math.max(0, -riseT) * 0.16;
      leftArm.rotation.x = baseArmLX + THREE.MathUtils.lerp(-s * armSwing, airArmX, airBlend);
      const normalRightX = baseArmRX + THREE.MathUtils.lerp(s * armSwing, airArmX, airBlend);
      rightArm.rotation.x = THREE.MathUtils.lerp(normalRightX, baseArmRX - 1.15, armUmbEase);
      const gndArmZ = isInspecting ? 0.46 : 0.05 * amp;
      leftArm.rotation.z = baseArmLZ - THREE.MathUtils.lerp(gndArmZ, airArmOut, airBlend);
      const normalRightZ = baseArmRZ + THREE.MathUtils.lerp(gndArmZ, airArmOut, airBlend);
      rightArm.rotation.z = THREE.MathUtils.lerp(normalRightZ, baseArmRZ + 0.10, armUmbEase);

      const breathe = Math.sin(time * 2.4) * 0.014 * (1 - amp) * gnd;
      const hop = Math.pow(Math.abs(s), 0.72) * (0.05 + runF * 0.065) * amp;
      bodyPivot.position.y = baseBodyY + hop + breathe;
      const gndPitch = (0.06 + runF * 0.13) * amp;
      const airPitch = isGadgetFlying
        ? flightMode === 'jetpack'
          ? 0.24 + Math.min(0.16, speedRatio * 0.14)
          : flightMode === 'broom'
            ? 0.16 + Math.min(0.12, speedRatio * 0.10)
            : flightMode === 'cloud'
              ? 0.06 + Math.min(0.08, speedRatio * 0.08)
              : 0.10 + Math.min(0.10, speedRatio * 0.10)
        : -riseT * 0.09;
      bodyPivot.rotation.x = THREE.MathUtils.lerp(gndPitch, airPitch, airBlend);
      bodyPivot.rotation.z = isGadgetFlying ? Math.sin(time * 2.3) * 0.05 : s * 0.015 * amp;
      const stretchY = hop * 0.32 + Math.max(0, riseT) * 0.08 * airBlend;
      bodyPivot.scale.set(1 - stretchY * 0.45, 1 + stretchY, 1 - stretchY * 0.45);

      capePivot.rotation.x = baseCapeX;
      if (capeCloth) {
        capeCloth.update(dt, time, isGadgetFlying ? Math.max(speedRatio, 0.95) : speedRatio, velY, isAirborne, s);
      }
      face.rotation.y = Math.sin(time * 1.1) * 0.045 * (1 - amp * 0.6) * gnd;
      face.rotation.x = 0;
      if (flightThrust && typeof flightThrust === 'object') {
        // Ignore if called via legacy signature; handled via optional 11th param below
      }
      tail.rotation.z = baseTailZ + Math.sin(time * (5.5 + runF * 4.5 + airBlend * 4.0)) * 0.14;
      animateBackWings(fashionRig.sockets.back, time, Math.max(amp, airBlend * 1.15));
      updateHeldUmbrellaVisual(fashionRig.sockets.umbrella, umbModels, fashionRig.sockets.back, umbBlend, umbrellaStyle, time);
      flightRig.update(flightMode, dt, time, typeof flightThrust === 'number' ? flightThrust : 0.6);
    },
    applyActionPose(pose) {
      if (!pose) return;
      if (pose.headYaw !== undefined) face.rotation.y = pose.headYaw;
      if (pose.headPitch !== undefined) face.rotation.x = pose.headPitch;
      if (pose.rightArmX !== undefined) rightArm.rotation.x = baseArmRX + pose.rightArmX;
      if (pose.rightArmZ !== undefined) rightArm.rotation.z = baseArmRZ + pose.rightArmZ;
      if (pose.leftArmX !== undefined) leftArm.rotation.x = baseArmLX + pose.leftArmX;
      if (pose.leftArmZ !== undefined) leftArm.rotation.z = baseArmLZ + pose.leftArmZ;
      if (pose.bodyPitch !== undefined) bodyPivot.rotation.x += pose.bodyPitch;
      if (pose.bodyRoll !== undefined) bodyPivot.rotation.z += pose.bodyRoll;
      if (pose.hopY !== undefined) bodyPivot.position.y += pose.hopY;
    },
    rig: { bodyPivot, face, leftArm, rightArm, leftLeg, rightLeg, tail },
  };
}

/**
 * 2. 猪猪将军 (Piggy General)
 */
export function createPiggyGeneral(styleManager) {
  const root = new THREE.Group();
  root.name = 'PiggyGeneral';

  const model = instantiateBlenderAsset('characters', 'Char_General', styleManager, {
    keepOutline: true,
    outlineColor: 0x5c4a45,
    outlineThickness: 0.022,
  });
  if (model) root.add(model);

  const bodyPivot = getPivot(root, 'General_BodyPivot');
  const face = getPivot(root, 'General_FacePivot');
  const leftArm = getPivot(root, 'General_ArmL');
  const rightArm = getPivot(root, 'General_ArmR');
  const leftLeg = getPivot(root, 'General_LegL');
  const rightLeg = getPivot(root, 'General_LegR');
  const tail = getPivot(root, 'General_TailPivot');
  const swordGroup = getPivot(root, 'General_SwordPivot');
  const fashionRig = attachFashionSockets(root, bodyPivot, face, false);
  const umbModels = populateHeldUmbrellas(fashionRig.sockets.umbrella, styleManager);
  const flightRig = populateFlightGadgets(face, bodyPivot, fashionRig, styleManager);
  const haoriCloth = createClothRig(root, 'General_Haori', {
    trailStrength: 0.10,
    liftStrength: 0.08,
    waveStrength: 0.011,
    swayStrength: 0.014,
  });

  const baseBodyY = bodyPivot.position.y;
  const baseLegLY = leftLeg.position.y;
  const baseLegRY = rightLeg.position.y;
  const baseArmLX = leftArm.rotation.x;
  const baseArmRX = rightArm.rotation.x;
  const baseArmLZ = leftArm.rotation.z;
  const baseArmRZ = rightArm.rotation.z;
  const baseSwordZ = swordGroup.rotation.z;
  const baseTailZ = tail.rotation.z;

  let stridePhase = 0;
  let lastTime = 0;
  let airBlend = 0;
  let umbBlend = 0;

  return {
    root,
    id: 'general',
    nameZh: '猪猪将军',
    titleZh: '背负巨剑的王国守护者',
    fashionRig,
    getJetNozzleWorldPositions: flightRig.getJetNozzleWorldPositions,
    getMountTailWorldPosition: flightRig.getMountTailWorldPosition,
    animate(time, speedRatio, wading, _isInspecting, jumpY = 0, velY = 0, umbrellaOpen = false, umbrellaStyle = 'ghibli', flightMode = 'none', flightThrust = 0.6) {
      const dt = Math.min(0.05, Math.max(0, time - lastTime));
      lastTime = time;
      const isGadgetFlying =
        flightMode === 'copter' || flightMode === 'jetpack' || flightMode === 'cloud' || flightMode === 'broom';
      const isAirborne = jumpY > 0.03 || isGadgetFlying;
      airBlend = THREE.MathUtils.lerp(airBlend, isAirborne ? 1 : 0, Math.min(1, dt * 16));
      const umbTarget = umbrellaOpen && !isGadgetFlying ? 1 : 0;
      const umbSpeed = umbrellaOpen ? 3.8 : 4.6;
      umbBlend = THREE.MathUtils.lerp(umbBlend, umbTarget, Math.min(1, dt * umbSpeed));
      if (Math.abs(umbBlend - umbTarget) < 0.004) umbBlend = umbTarget;
      const armUmbEase = THREE.MathUtils.smoothstep(umbBlend, 0.0, 0.55);
      const gnd = 1 - airBlend;

      const amp = Math.min(1, speedRatio) * gnd;
      const runF = Math.max(0, Math.min(1, (speedRatio - 0.62) / 0.55)) * gnd;
      if (!isAirborne && amp > 0.02) {
        stridePhase += dt * (wading ? 7.2 : 8.6 + runF * 5.8);
      }

      const s = Math.sin(stridePhase);
      const c = Math.cos(stridePhase);
      const riseT = THREE.MathUtils.clamp(velY / 9.2, -1, 1);

      const legSwing = (0.50 + runF * 0.35) * amp;
      const dangleKick = isGadgetFlying && flightMode !== 'cloud' ? Math.sin(time * 5.6 + 0.9) * (flightMode === 'broom' ? 0.14 : 0.24) : 0;
      const airLegX =
        flightMode === 'cloud'
          ? 0.02
          : flightMode === 'broom'
            ? 0.34 + dangleKick
            : isGadgetFlying
              ? 0.14 + dangleKick
              : -0.26 * riseT;
      leftLeg.rotation.x = THREE.MathUtils.lerp(s * legSwing, airLegX, airBlend);
      rightLeg.rotation.x = THREE.MathUtils.lerp(
        -s * legSwing,
        flightMode === 'cloud' ? -0.02 : flightMode === 'broom' ? 0.34 - dangleKick : isGadgetFlying ? 0.14 - dangleKick : airLegX,
        airBlend
      );
      leftLeg.position.y =
        baseLegLY +
        Math.max(0, c) * (wading ? 0.11 : 0.045 + runF * 0.032) * amp +
        airBlend * (flightMode === 'cloud' ? 0.01 : 0.035 + Math.max(0, riseT) * 0.025);
      rightLeg.position.y =
        baseLegRY +
        Math.max(0, -c) * (wading ? 0.11 : 0.045 + runF * 0.032) * amp +
        airBlend * (flightMode === 'cloud' ? 0.01 : 0.035 + Math.max(0, riseT) * 0.025);

      const armSwing = (0.46 + runF * 0.38) * amp;
      const airArmX =
        flightMode === 'broom'
          ? -0.62
          : flightMode === 'cloud'
            ? -0.10
            : isGadgetFlying
              ? (flightMode === 'jetpack' ? -0.22 : -0.14)
              : -0.32 - riseT * 0.22;
      const airArmOut =
        flightMode === 'broom'
          ? 0.16
          : flightMode === 'cloud'
            ? 0.42 + Math.sin(time * 2.8 + 0.5) * 0.08
            : isGadgetFlying
              ? 0.54 + Math.sin(time * 4.4 + 0.6) * 0.08
              : 0.36 + Math.max(0, -riseT) * 0.16;
      leftArm.rotation.x = baseArmLX + THREE.MathUtils.lerp(-s * armSwing, airArmX, airBlend);
      const normalRightX = baseArmRX + THREE.MathUtils.lerp(s * armSwing, airArmX, airBlend);
      rightArm.rotation.x = THREE.MathUtils.lerp(normalRightX, baseArmRX - 1.15, armUmbEase);
      leftArm.rotation.z = baseArmLZ - THREE.MathUtils.lerp(0.05 * amp, airArmOut, airBlend);
      const normalRightZ = baseArmRZ + THREE.MathUtils.lerp(0.05 * amp, airArmOut, airBlend);
      rightArm.rotation.z = THREE.MathUtils.lerp(normalRightZ, baseArmRZ + 0.10, armUmbEase);

      const breathe = Math.sin(time * 2.2 + 0.8) * 0.014 * (1 - amp) * gnd;
      const hop = Math.pow(Math.abs(s), 0.72) * (0.052 + runF * 0.068) * amp;
      bodyPivot.position.y = baseBodyY + hop + breathe;
      const airPitch = isGadgetFlying
        ? flightMode === 'jetpack'
          ? 0.24 + Math.min(0.16, speedRatio * 0.14)
          : flightMode === 'broom'
            ? 0.16 + Math.min(0.12, speedRatio * 0.10)
            : flightMode === 'cloud'
              ? 0.06 + Math.min(0.08, speedRatio * 0.08)
              : 0.10 + Math.min(0.10, speedRatio * 0.10)
        : -riseT * 0.09;
      bodyPivot.rotation.x = THREE.MathUtils.lerp((0.07 + runF * 0.14) * amp, airPitch, airBlend);
      bodyPivot.rotation.z = isGadgetFlying ? Math.sin(time * 2.3 + 0.8) * 0.05 : s * 0.014 * amp;
      const stretchY = hop * 0.30 + Math.max(0, riseT) * 0.08 * airBlend;
      bodyPivot.scale.set(1 - stretchY * 0.45, 1 + stretchY, 1 - stretchY * 0.45);

      if (haoriCloth) {
        haoriCloth.update(dt, time, isGadgetFlying ? Math.max(speedRatio, 0.95) : speedRatio, velY, isAirborne, s);
      }
      swordGroup.rotation.z = baseSwordZ + s * (0.022 + runF * 0.02) * amp;
      face.rotation.y = Math.sin(time * 1.0 + 1.2) * 0.04 * (1 - amp * 0.6) * gnd;
      face.rotation.x = 0;
      tail.rotation.z = baseTailZ + Math.sin(time * (5.8 + runF * 4.5 + airBlend * 4.0)) * 0.15;
      animateBackWings(fashionRig.sockets.back, time, Math.max(amp, airBlend * 1.15));
      updateHeldUmbrellaVisual(fashionRig.sockets.umbrella, umbModels, fashionRig.sockets.back, umbBlend, umbrellaStyle, time);
      flightRig.update(flightMode, dt, time, flightThrust);
    },
    applyActionPose(pose) {
      if (!pose) return;
      if (pose.headYaw !== undefined) face.rotation.y = pose.headYaw;
      if (pose.headPitch !== undefined) face.rotation.x = pose.headPitch;
      if (pose.rightArmX !== undefined) rightArm.rotation.x = baseArmRX + pose.rightArmX;
      if (pose.rightArmZ !== undefined) rightArm.rotation.z = baseArmRZ + pose.rightArmZ;
      if (pose.leftArmX !== undefined) leftArm.rotation.x = baseArmLX + pose.leftArmX;
      if (pose.leftArmZ !== undefined) leftArm.rotation.z = baseArmLZ + pose.leftArmZ;
      if (pose.bodyPitch !== undefined) bodyPivot.rotation.x += pose.bodyPitch;
      if (pose.bodyRoll !== undefined) bodyPivot.rotation.z += pose.bodyRoll;
      if (pose.hopY !== undefined) bodyPivot.position.y += pose.hopY;
    },
    rig: { bodyPivot, face, leftArm, rightArm, leftLeg, rightLeg, tail },
  };
}

/**
 * 3. 鼠鼠大厨 (Mouse Chef NPC — Upstream River Kitchen Master of「流水蒸肉」!)
 */
export function createMouseChef(styleManager) {
  const root = new THREE.Group();
  root.name = 'MouseChef';

  const model = instantiateBlenderAsset('characters', 'Char_MouseChef', styleManager, {
    keepOutline: true,
    outlineColor: 0x5c4a45,
    outlineThickness: 0.024,
  });
  if (model) root.add(model);

  const bodyPivot = getPivot(root, 'Mouse_BodyPivot');
  const face = getPivot(root, 'Mouse_FacePivot');
  const leftArm = getPivot(root, 'Mouse_ArmL');
  const rightArm = getPivot(root, 'Mouse_ArmR');
  const ladle = getPivot(root, 'Mouse_Ladle');
  const leftLeg = getPivot(root, 'Mouse_LegL');
  const rightLeg = getPivot(root, 'Mouse_LegR');
  const mouseTail = getPivot(root, 'Mouse_TailPivot');
  const carryPivot = getPivot(root, 'Mouse_CarryPivot');

  const baseBodyY = bodyPivot.position.y;
  const baseArmLX = leftArm.rotation.x;
  const baseArmRX = rightArm.rotation.x;

  return {
    root,
    id: 'mouse',
    nameZh: '鼠鼠大厨',
    carryPivot,
    animate(time, mode = 'idle', leanAmt = 0, gaze = null) {
      const isWalk = mode === 'walking_carry' || mode === 'walking_back';
      const isCarry = mode === 'walking_carry' || mode === 'placing';
      const walkFreq = 10.0;
      const turnStep = gaze ? gaze.turnStep : 0;

      leftLeg.rotation.x = isWalk ? Math.sin(time * walkFreq) * 0.62 : Math.sin(time * 8.0) * 0.22 * turnStep;
      rightLeg.rotation.x = isWalk ? -Math.sin(time * walkFreq) * 0.62 : -Math.sin(time * 8.0) * 0.22 * turnStep;

      const bob = isWalk
        ? Math.abs(Math.sin(time * walkFreq)) * 0.06
        : Math.sin(time * (mode === 'cooking' ? 6.5 : 3.0)) * (mode === 'cooking' ? 0.04 : 0.018) + Math.abs(Math.sin(time * 8.0)) * 0.024 * turnStep;
      bodyPivot.position.y = baseBodyY + Math.max(0, bob);
      bodyPivot.rotation.x = THREE.MathUtils.lerp(bodyPivot.rotation.x, leanAmt * 0.42, 0.25);
      bodyPivot.rotation.z = Math.sin(time * 8.0) * 0.03 * turnStep;

      if (isCarry) {
        leftArm.rotation.x = baseArmLX - 0.85 - leanAmt * 0.35;
        rightArm.rotation.x = baseArmRX - 0.85 - leanAmt * 0.35;
        ladle.visible = false;
      } else {
        ladle.visible = true;
        rightArm.rotation.x =
          baseArmRX +
          (mode === 'cooking'
            ? -0.45 + Math.sin(time * 7.2) * 0.28
            : isWalk
              ? Math.sin(time * walkFreq) * 0.4
              : -0.15 + Math.sin(time * 2.2) * 0.08);
        leftArm.rotation.x = baseArmLX + (isWalk ? -Math.sin(time * walkFreq) * 0.4 : Math.sin(time * 2.5) * 0.12);
      }

      const idleHeadY = isWalk ? 0 : Math.sin(time * 1.4) * 0.12;
      if (gaze) {
        face.rotation.y = THREE.MathUtils.lerp(idleHeadY, gaze.headYaw, gaze.weight);
        face.rotation.x = THREE.MathUtils.lerp(0, gaze.headPitch, gaze.weight);
      } else {
        face.rotation.y = idleHeadY;
        face.rotation.x = 0;
      }
      mouseTail.rotation.y = Math.sin(time * (isWalk ? 8.0 : 4.2)) * 0.16;
    },
  };
}

/**
 * 4. 售票员猪猪 (Ticket-Seller Piggy NPC at the Busan Sky Capsule Station & Airports!)
 */
export function createTicketPiggy(styleManager) {
  const root = new THREE.Group();
  root.name = 'TicketPiggy';

  const model = instantiateBlenderAsset('characters', 'Char_TicketPiggy', styleManager, {
    keepOutline: true,
    outlineColor: 0x5c4a45,
    outlineThickness: 0.024,
  });
  if (model) root.add(model);

  const bodyPivot = getPivot(root, 'Ticket_BodyPivot');
  const face = getPivot(root, 'Ticket_FacePivot');
  const leftArm = getPivot(root, 'Ticket_ArmL');
  const rightArm = getPivot(root, 'Ticket_ArmR');
  const tail = getPivot(root, 'Ticket_TailPivot');

  const baseBodyY = bodyPivot.position.y;
  const baseArmLX = leftArm.rotation.x;
  const baseArmRX = rightArm.rotation.x;
  const baseArmLZ = leftArm.rotation.z;
  const baseArmRZ = rightArm.rotation.z;
  const baseTailZ = tail.rotation.z;

  return {
    root,
    id: 'ticket',
    nameZh: '售票员猪猪',
    rig: { bodyPivot, face, leftArm, rightArm, tail },
    animate(time, isGreeting = false, gaze = null, actionPose = null) {
      const turnStep = gaze ? gaze.turnStep : 0;
      const bob = Math.sin(time * (isGreeting ? 5.5 : 2.6)) * (isGreeting ? 0.04 : 0.016) + Math.abs(Math.sin(time * 7.5)) * 0.022 * turnStep;
      bodyPivot.position.y = baseBodyY + Math.max(0, bob) + (actionPose?.hopY ?? 0);
      bodyPivot.rotation.x = actionPose?.bodyPitch ?? 0;
      bodyPivot.rotation.z = (actionPose?.bodyRoll ?? 0) + Math.sin(time * 7.5) * 0.03 * turnStep;

      if (actionPose) {
        rightArm.rotation.x = baseArmRX + (actionPose.rightArmX ?? -0.25);
        rightArm.rotation.z = baseArmRZ + (actionPose.rightArmZ ?? 0);
        leftArm.rotation.x = baseArmLX + (actionPose.leftArmX ?? -0.15);
        leftArm.rotation.z = baseArmLZ + (actionPose.leftArmZ ?? 0);
        face.rotation.y = actionPose.headYaw !== undefined ? actionPose.headYaw : (gaze ? gaze.headYaw : 0);
        face.rotation.x = actionPose.headPitch !== undefined ? actionPose.headPitch : (gaze ? gaze.headPitch : 0);
      } else {
        rightArm.rotation.x = baseArmRX + (isGreeting ? -0.95 + Math.sin(time * 7.5) * 0.25 : -0.35 + Math.sin(time * 2.4) * 0.10);
        rightArm.rotation.z = baseArmRZ + (isGreeting ? 0.18 + Math.sin(time * 7.5) * 0.08 : 0);
        leftArm.rotation.x = baseArmLX + (isGreeting ? -0.35 + Math.cos(time * 5.0) * 0.15 : Math.sin(time * 2.0) * 0.08);
        leftArm.rotation.z = baseArmLZ;
        const idleHeadY = Math.sin(time * 1.3) * 0.14;
        if (gaze) {
          face.rotation.y = THREE.MathUtils.lerp(idleHeadY, gaze.headYaw, gaze.weight);
          face.rotation.x = THREE.MathUtils.lerp(0, gaze.headPitch, gaze.weight);
        } else {
          face.rotation.y = idleHeadY;
          face.rotation.x = 0;
        }
      }
      tail.rotation.z = baseTailZ + Math.sin(time * (actionPose ? 6.8 : 5.5)) * 0.14;
    },
  };
}

/**
 * 5. 彩蛋人物「奶娃」(Easter Egg Naiwa — Faithfully matching User's Image 3!)
 */
export function createNaiwa(styleManager) {
  const root = new THREE.Group();
  root.name = 'Naiwa';

  const model = instantiateBlenderAsset('characters', 'Char_Naiwa', styleManager, {
    keepOutline: true,
    outlineColor: 0x6b5020,
    outlineThickness: 0.022,
  });
  if (model) root.add(model);

  const bodyPivot = getPivot(root, 'Naiwa_BodyPivot');
  const armL = getPivot(root, 'Naiwa_ArmL');
  const armR = getPivot(root, 'Naiwa_ArmR');

  const baseBodyY = bodyPivot.position.y;
  const baseArmLX = armL.rotation.x;
  const baseArmRX = armR.rotation.x;

  return {
    root,
    id: 'naiwa',
    nameZh: '奶娃',
    animate(time, isBlessing = false, gaze = null) {
      const freq = isBlessing ? 6.2 : 2.6;
      const turnStep = gaze ? gaze.turnStep : 0;
      const bob = Math.sin(time * freq) * (isBlessing ? 0.065 : 0.022) + Math.abs(Math.sin(time * 7.2)) * 0.028 * turnStep;
      bodyPivot.position.y = baseBodyY + Math.max(0, bob);
      bodyPivot.scale.set(
        1 + Math.sin(time * 2.2) * 0.018,
        1 - Math.sin(time * 2.2) * 0.014,
        1 + Math.sin(time * 2.2) * 0.018
      );
      armL.rotation.x = baseArmLX + Math.sin(time * (isBlessing ? 7.5 : 3.2)) * (isBlessing ? 0.18 : 0.07);
      armR.rotation.x = baseArmRX + Math.sin(time * (isBlessing ? 7.5 : 3.2) + 0.8) * (isBlessing ? 0.18 : 0.07);
      // Seamless pear body: express head-first gaze via subtle upper-body yaw lead + friendly tilt!
      bodyPivot.rotation.y = gaze ? gaze.headYaw * 0.45 * gaze.weight : 0;
      bodyPivot.rotation.x = gaze ? gaze.headPitch * 0.45 * gaze.weight : 0;
      bodyPivot.rotation.z = Math.sin(time * (isBlessing ? 4.5 : 1.5)) * (isBlessing ? 0.08 : 0.025) + Math.sin(time * 7.2) * 0.035 * turnStep;
    },
  };
}
