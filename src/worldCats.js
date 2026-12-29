import * as THREE from '../vendor/three.module.min.js';
import {
  WATER_R,
  PLANET_BASE_R,
  sampleTerrain,
  getTerrainRadius,
  placeOnSphere,
} from './planet.js?v=76';
import { createGlowSpriteTexture, createGoldenStarSpriteTexture } from './textures.js?v=76';
import { getPathFactor, registerClearing } from './paths.js?v=76';
import { instantiateBlenderAsset } from './modelLoader.js?v=76';

/**
 * Non-Clipping Storybook Meadow Cats + Secret "Shooting Star on Cat's Face" Event!
 * - Spawns 4 plush picture-book cats strictly on open, dry, collision-free grass spots.
 * - Periodically (or when interacting near a cat), a bright golden shooting star arcs down
 *   from the sky and lands softly right on a cat's face/nose, dusting its cheeks in starlight,
 *   prompting Piggy General to tell Piggy Queen:
 *   “星星会落在人的脸上，也会落在猫猫的脸上。”
 */

const CAT_SPECS = [
  {
    id: 'catGinger',
    nameZh: '小橘子',
    coat: 0xf2b572,
    belly: 0xfff5e4,
    earPatch: 0xe09652,
    tailTip: 0xfff5e4,
    // Sunny open meadow near Morning Meadow (well clear of streetlamps & observatory!)
    seedDir: new THREE.Vector3(-0.24, 0.962, 0.12).normalize(),
  },
  {
    id: 'catCalico',
    nameZh: '奶糖',
    coat: 0xfcf6ec,
    belly: 0xfffdf9,
    earPatch: 0xe69560,
    tailTip: 0x5c5866,
    // Open scenic meadow between Royal Hills & Silver Ribbon Creek
    seedDir: new THREE.Vector3(0.14, 0.962, 0.23).normalize(),
  },
  {
    id: 'catCloud',
    nameZh: '云朵',
    coat: 0xf5f2f7,
    belly: 0xffffff,
    earPatch: 0x9ca4ba,
    tailTip: 0x8f97ad,
    // Gentle breeze hill near Kelvin Grove
    seedDir: new THREE.Vector3(-0.68, 0.44, 0.58).normalize(),
  },
  {
    id: 'catInk',
    nameZh: '小墨',
    coat: 0x565a6b,
    belly: 0xfaf4e8,
    earPatch: 0x454857,
    tailTip: 0xfaf4e8,
    // Quiet flower meadow overlooking Guardian Ridge
    seedDir: new THREE.Vector3(-0.42, 0.72, -0.55).normalize(),
  },
];

function makeStorybookCat(styleManager, spec, starTex, glowTex) {
  const root = new THREE.Group();
  const catModel = instantiateBlenderAsset('characters', 'Char_MeadowCat', styleManager, {
    keepOutline: true,
    outlineColor: 0x4a3b42,
    outlineThickness: 0.032,
    colorOverrides: {
      Fur_CatCoat: spec.coat,
      Fur_CatBelly: spec.belly,
      Fur_CatEarPatch: spec.earPatch,
      Fur_CatTailTip: spec.tailTip,
    },
  });
  if (catModel) root.add(catModel);

  const bodyPivot = root.getObjectByName('Cat_BodyPivot') || root;
  const leftPaw = root.getObjectByName('Cat_PawL') || new THREE.Group();
  const rightPaw = root.getObjectByName('Cat_PawR') || new THREE.Group();
  const headPivot = root.getObjectByName('Cat_HeadPivot') || new THREE.Group();
  const tailPivot = root.getObjectByName('Cat_TailPivot') || new THREE.Group();
  const nose = root.getObjectByName('Cat_Nose') || headPivot;

  // Shimmering golden starlight stickers & glow aura on the cat's face when blessed by a shooting star!
  const faceStarAura = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  faceStarAura.position.set(0, 0.02, 0.30);
  faceStarAura.scale.setScalar(1.35);
  headPivot.add(faceStarAura);

  const faceSparkles = [];
  for (let i = 0; i < 5; i++) {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: starTex,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    sp.scale.setScalar(0.24 + (i % 2) * 0.10);
    headPivot.add(sp);
    faceSparkles.push({ sprite: sp, phase: (i / 5) * Math.PI * 2 });
  }

  return {
    root,
    bodyPivot,
    leftPaw,
    rightPaw,
    headPivot,
    tailPivot,
    nose,
    faceStarAura,
    faceSparkles,
  };
}

/**
 * Finds a strictly collision-free, dry, non-road open meadow spot near `seedDir`!
 */
function findSafeCatSpot(seedDir, colliders, riverBridges, placedCatDirs) {
  const base = seedDir.clone().normalize();
  const ref = Math.abs(base.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  const t1 = new THREE.Vector3().crossVectors(base, ref).normalize();
  const t2 = new THREE.Vector3().crossVectors(base, t1).normalize();

  const isClean = (d) => {
    const s = sampleTerrain(d);
    if (s.isWater || s.radius < WATER_R + 0.36) return false;
    if (s.snowFactor > 0.22) return false;
    if (getPathFactor(d) > 0.15) return false;

    for (const c of colliders) {
      const minAng = (Math.max(c.radius, 0.70) + 1.65) / PLANET_BASE_R;
      if (d.distanceTo(c.dir) < minAng) return false;
    }
    for (const b of riverBridges) {
      if (d.distanceTo(b.dir) < 0.16) return false;
    }
    for (const pc of placedCatDirs) {
      if (d.distanceTo(pc) < 0.15) return false;
    }
    return true;
  };

  if (isClean(base)) return base;

  // Deterministic spiral search outward in tiny steps until a 100% open meadow spot is found!
  for (let ring = 1; ring <= 14; ring++) {
    const rAng = ring * 0.025;
    const steps = 10 + ring * 2;
    for (let k = 0; k < steps; k++) {
      const a = (k / steps) * Math.PI * 2;
      const cand = base
        .clone()
        .addScaledVector(t1, Math.cos(a) * rAng)
        .addScaledVector(t2, Math.sin(a) * rAng)
        .normalize();
      if (isClean(cand)) return cand;
    }
  }
  return base;
}

const CAT_CHATTER_LINES = [
  '“喵呜～今天的阳光烤得草地暖烘烘的，最适合伸个大懒腰啦！”',
  '“喵？戴王冠和背巨剑的两只小猪又牵手散步路过啦～”',
  '“咕噜咕噜……今晚也会有温柔的星星落在我鼻尖上吗喵？”',
  '“咪呜！远远闻到下游小溪飘来的流水蒸肉香味啦，好馋喵～”',
  '“喵呜～刚洗完脸，抬头看看天上的大朵积雨云和小火车！”',
  '“喵！草坡上的野风吹得好舒服，要不要停下来陪我待一会儿呀？”',
  '“咕噜……刚才一片粉粉的樱花瓣轻轻落在我耳朵尖上了喵～”',
  '“喵呜～彩色天空胶囊小火车叮叮当当从头顶开过去，我数了三节车厢哦！”',
  '“咪～如果心情有点累，就学我蜷成一小团晒晒太阳吧喵！”',
  '“喵呜！Kelvin Grove 的风车转呀转，把草尖吹得像绿色的海浪一样～”',
  '“咕噜咕噜……我把今天最软的一块草地留给散步路过的两只小猪啦喵。”',
  '“喵？听说遇见圆滚滚的奶娃会有好运，那摸摸我的小脑袋也会双倍好运哦！”',
  '“咪呜～傍晚路灯亮起来的时候，草地暖暖的，像盖了一层蜂蜜小毯子喵。”',
  '“喵呜～刚刚听见溪水哗啦啦的声音，差点在原地打起小呼噜了呢。”',
  '“喵！如果等会儿下小雨，我也想钻到你们可爱的小伞底下躲一躲呀～”',
  '“咕噜……晚风告诉我，今天在这颗星球上的每一分钟都是好天气喵～”',
];

export function buildWorldCats(scene, styleManager, colliders, riverBridges) {
  const starTex = createGoldenStarSpriteTexture();
  const glowTex = createGlowSpriteTexture('#fffbe0', '#ffe078', '#ff9e42');

  const cats = [];
  const placedDirs = [];

  for (let i = 0; i < CAT_SPECS.length; i++) {
    const spec = CAT_SPECS[i];
    const dir = findSafeCatSpot(spec.seedDir, colliders, riverBridges, placedDirs);
    placedDirs.push(dir);

    const catMesh = makeStorybookCat(styleManager, spec, starTex, glowTex);
    const ref = Math.abs(dir.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
    const startFwd = new THREE.Vector3().crossVectors(dir, ref).normalize();
    placeOnSphere(catMesh.root, dir, -0.02, i * 1.35 + 0.4);
    scene.add(catMesh.root);

    // Register soft collider + tiny grass clearing so ZERO piggies or tall grass clip through cats!
    const catCollider = { dir: dir.clone(), radius: 0.72 };
    colliders.push(catCollider);
    registerClearing(dir, 0.028);

    cats.push({
      ...spec,
      ...catMesh,
      homeDir: dir.clone(),
      dir: dir.clone(),
      forward: startFwd,
      colliderRef: catCollider,
      behavior: i % 2 === 0 ? 'stroll' : 'groom',
      behaviorTimer: 3.5 + i * 1.6,
      targetDir: dir.clone(),
      starGlowTimer: 0,
      phase: i * 1.7 + 0.5,
      getFaceWorldPos(target = new THREE.Vector3()) {
        catMesh.nose.getWorldPosition(target);
        return target;
      },
      getHeadBubblePos(target = new THREE.Vector3()) {
        catMesh.root.getWorldPosition(target);
        return target.addScaledVector(this.dir, 1.28);
      },
    });
  }

  let onCatChatter = null;
  let catChatterCooldown = 7.5;
  let catChatterIdx = 0;

  function pickLocalStrollTarget(cat) {
    const up = cat.homeDir;
    const ref = Math.abs(up.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
    const t1 = new THREE.Vector3().crossVectors(up, ref).normalize();
    const t2 = new THREE.Vector3().crossVectors(up, t1).normalize();
    for (let attempt = 0; attempt < 8; attempt++) {
      const a = Math.random() * Math.PI * 2;
      const dist = (0.8 + Math.random() * 1.6) / PLANET_BASE_R;
      const cand = up
        .clone()
        .addScaledVector(t1, Math.cos(a) * dist)
        .addScaledVector(t2, Math.sin(a) * dist)
        .normalize();
      const s = sampleTerrain(cand);
      if (s.isWater || s.radius < WATER_R + 0.32 || getPathFactor(cand) > 0.25) continue;
      let clear = true;
      for (const col of colliders) {
        if (col === cat.colliderRef) continue;
        if (cand.distanceTo(col.dir) * PLANET_BASE_R < Math.max(col.radius, 0.65) + 1.15) {
          clear = false;
          break;
        }
      }
      if (clear) return cand;
    }
    return cat.homeDir.clone();
  }

  // =========================================================================
  // SECRET SHOOTING STAR LANDING ON A MEADOW CAT'S FACE!
  // =========================================================================
  const starOrb = new THREE.Group();
  starOrb.visible = false;

  const starCore = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.22, 1),
    new THREE.MeshBasicMaterial({ color: 0xfff8d6 })
  );
  const starHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: starTex,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  starHalo.scale.setScalar(2.4);
  starOrb.add(starCore, starHalo);
  scene.add(starOrb);

  // Shimmering golden shooting-star tail beads trailing behind the falling star!
  const trailCount = 12;
  const trailSprites = [];
  for (let i = 0; i < trailCount; i++) {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    sp.scale.setScalar(0.85 * (1 - i / trailCount) + 0.16);
    sp.visible = false;
    scene.add(sp);
    trailSprites.push(sp);
  }
  const trailHistory = [];

  const ev = {
    active: false,
    t: 0,
    duration: 2.35,
    targetCat: null,
    startPos: new THREE.Vector3(),
    ctrlPos: new THREE.Vector3(),
    endPos: new THREE.Vector3(),
    nextAutoTimer: 34.0,
    onStarLanded: null,
  };

  function triggerStarOnCat(catOrIndex = null, playerDir = null) {
    if (ev.active) return ev.targetCat;
    let chosen = null;
    if (typeof catOrIndex === 'number' && cats[catOrIndex]) {
      chosen = cats[catOrIndex];
    } else if (catOrIndex && catOrIndex.root) {
      chosen = catOrIndex;
    } else if (playerDir) {
      // Pick the cat closest to the player so they can watch the shooting star land on its face!
      let bestD = Infinity;
      for (const c of cats) {
        const d = c.dir.distanceTo(playerDir);
        if (d < bestD) {
          bestD = d;
          chosen = c;
        }
      }
    }
    if (!chosen) chosen = cats[0];

    chosen.root.updateMatrixWorld(true);
    const endPos = chosen.getFaceWorldPos(new THREE.Vector3());
    const up = chosen.dir.clone().normalize();
    const ref = Math.abs(up.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
    const side = new THREE.Vector3().crossVectors(up, ref).normalize();

    ev.targetCat = chosen;
    ev.endPos.copy(endPos);
    ev.startPos.copy(endPos).addScaledVector(up, 19.0).addScaledVector(side, 12.0);
    ev.ctrlPos.copy(endPos).addScaledVector(up, 11.5).addScaledVector(side, 4.5);
    ev.t = 0;
    ev.active = true;
    trailHistory.length = 0;
    starOrb.visible = true;
    return chosen;
  }

  return {
    cats,
    triggerStarOnCat,
    setOnStarLanded(cb) {
      ev.onStarLanded = cb;
    },
    setOnCatChatter(cb) {
      onCatChatter = cb;
    },
    getNearestCat(dir, maxAngDist = 0.14) {
      let best = null;
      let bestD = maxAngDist;
      for (const c of cats) {
        const d = c.dir.distanceTo(dir);
        if (d < bestD) {
          bestD = d;
          best = c;
        }
      }
      return best;
    },
    update(dt, elapsed, playerDir = null, playerWorldPos = null) {
      const rotMat = new THREE.Matrix4();
      const catLocalTarget = new THREE.Vector3();
      // Animate every meadow cat with lively behaviors (stroll, groom face, stretch, nap/purr)!
      for (const c of cats) {
        const isStarTarget = ev.active && ev.targetCat === c;

        // Behavior state transitions (pause strolling while receiving a shooting star!)
        if (!isStarTarget && c.starGlowTimer <= 0) {
          c.behaviorTimer -= dt;
          if (c.behaviorTimer <= 0) {
            const roll = Math.random();
            if (roll < 0.42) {
              c.behavior = 'stroll';
              c.targetDir.copy(pickLocalStrollTarget(c));
              c.behaviorTimer = 3.5 + Math.random() * 3.0;
            } else if (roll < 0.66) {
              c.behavior = 'groom';
              c.behaviorTimer = 3.2 + Math.random() * 2.2;
            } else if (roll < 0.84) {
              c.behavior = 'stretch';
              c.behaviorTimer = 2.6 + Math.random() * 1.4;
            } else {
              c.behavior = 'nap';
              c.behaviorTimer = 4.0 + Math.random() * 2.5;
            }
          }
        }

        // Execute behavior movement & body/paw pose
        let isMoving = false;
        if (c.behavior === 'stroll' && !isStarTarget && c.starGlowTimer <= 0) {
          const diff = c.targetDir.clone().sub(c.dir);
          const tangent = diff.sub(c.dir.clone().multiplyScalar(diff.dot(c.dir)));
          const dist = c.dir.distanceTo(c.targetDir) * PLANET_BASE_R;
          if (dist > 0.25 && tangent.lengthSq() > 1e-6) {
            isMoving = true;
            const moveDir = tangent.normalize();
            const stepAng = (1.15 * dt) / PLANET_BASE_R;
            const nextDir = c.dir.clone().addScaledVector(moveDir, stepAng).normalize();
            let stepBlocked = sampleTerrain(nextDir).isWater;
            if (!stepBlocked) {
              for (let ci = 0; ci < colliders.length; ci++) {
                const col = colliders[ci];
                if (col === c.colliderRef) continue;
                if (nextDir.distanceTo(col.dir) * PLANET_BASE_R < Math.max(col.radius, 0.55) + 0.88) {
                  stepBlocked = true;
                  break;
                }
              }
            }
            if (!stepBlocked) {
              c.dir.copy(nextDir);
              c.colliderRef.dir.copy(nextDir);
            } else {
              c.targetDir.copy(c.homeDir);
              c.behaviorTimer = Math.min(c.behaviorTimer, 0.6);
            }
            c.forward.lerp(moveDir, Math.min(1, dt * 6)).normalize();
            c.forward.sub(c.dir.clone().multiplyScalar(c.forward.dot(c.dir))).normalize();

            const r = getTerrainRadius(c.dir) - 0.02;
            c.root.position.copy(c.dir).multiplyScalar(r);
            const right = new THREE.Vector3().crossVectors(c.dir, c.forward).normalize();
            rotMat.makeBasis(right, c.dir, c.forward);
            c.root.quaternion.setFromRotationMatrix(rotMat);
          } else {
            c.behavior = 'groom';
            c.behaviorTimer = 2.8;
          }
        }

        if (isMoving) {
          const trot = Math.sin(elapsed * 10.5 + c.phase);
          c.bodyPivot.position.y = Math.abs(trot) * 0.055;
          c.bodyPivot.rotation.x = THREE.MathUtils.lerp(c.bodyPivot.rotation.x, 0.08, dt * 6);
          c.bodyPivot.scale.set(1, 1, 1);
          c.leftPaw.rotation.x = trot * 0.65;
          c.rightPaw.rotation.x = -trot * 0.65;
          c.leftPaw.position.y = 0.14;
          c.rightPaw.position.y = 0.14;
          c.tailPivot.rotation.y = Math.sin(elapsed * 5.2 + c.phase) * 0.42;
          c.tailPivot.rotation.x = 0.15;
          c.headPivot.rotation.z = Math.sin(elapsed * 3.0 + c.phase) * 0.06;
        } else if (c.behavior === 'groom' && c.starGlowTimer <= 0) {
          // Cute paw-lifting face wash!
          const wash = Math.sin(elapsed * 7.2 + c.phase);
          c.bodyPivot.position.y = 0;
          c.bodyPivot.rotation.x = THREE.MathUtils.lerp(c.bodyPivot.rotation.x, 0.06, dt * 5);
          c.bodyPivot.scale.set(1, 1, 1);
          c.rightPaw.rotation.x = -1.25 + wash * 0.35;
          c.rightPaw.position.y = 0.36 + wash * 0.06;
          c.leftPaw.rotation.x = 0;
          c.leftPaw.position.y = 0.14;
          c.headPivot.rotation.z = -0.18 + wash * 0.08;
          c.tailPivot.rotation.y = Math.sin(elapsed * 2.4 + c.phase) * 0.25;
          c.tailPivot.rotation.x = 0;
        } else if (c.behavior === 'stretch' && c.starGlowTimer <= 0) {
          // Adorable big yoga cat-stretch!
          const sWave = 0.5 + 0.5 * Math.sin(elapsed * 2.2 + c.phase);
          c.bodyPivot.position.y = -0.04 * sWave;
          c.bodyPivot.rotation.x = THREE.MathUtils.lerp(c.bodyPivot.rotation.x, 0.26 * sWave, dt * 5);
          c.bodyPivot.scale.set(0.96, 1 - 0.06 * sWave, 1 + 0.18 * sWave);
          c.leftPaw.rotation.x = -0.75 * sWave;
          c.rightPaw.rotation.x = -0.75 * sWave;
          c.leftPaw.position.y = 0.14;
          c.rightPaw.position.y = 0.14;
          c.tailPivot.rotation.x = -0.45 * sWave;
          c.tailPivot.rotation.y = Math.sin(elapsed * 2.0 + c.phase) * 0.18;
          c.headPivot.rotation.z = 0;
        } else {
          // Cozy sunny nap/purr breathing
          const purr = Math.sin(elapsed * 2.6 + c.phase);
          c.bodyPivot.position.y = 0;
          c.bodyPivot.rotation.x = THREE.MathUtils.lerp(c.bodyPivot.rotation.x, 0, dt * 5);
          c.bodyPivot.scale.set(1 + purr * 0.02, 0.96 - purr * 0.02, 1 + purr * 0.02);
          c.leftPaw.rotation.x = 0;
          c.rightPaw.rotation.x = 0;
          c.leftPaw.position.y = 0.14;
          c.rightPaw.position.y = 0.14;
          c.tailPivot.rotation.y = Math.sin(elapsed * 1.8 + c.phase) * 0.28;
          c.tailPivot.rotation.x = 0;
          c.headPivot.rotation.z = Math.sin(elapsed * 1.1 + c.phase) * 0.07;
        }

        // Gentle AAA head-turn & subtle body orientation toward nearby player when idle!
        if (!isMoving && c.starGlowTimer <= 0 && playerWorldPos) {
          const distP = c.root.position.distanceTo(playerWorldPos);
          if (c._gazeEngaged ? distP < 6.8 : distP < 5.4) {
            c._gazeEngaged = true;
            catLocalTarget.copy(playerWorldPos);
            c.root.worldToLocal(catLocalTarget);
            const targetYaw = Math.atan2(catLocalTarget.x, catLocalTarget.z);
            const clampedHead = THREE.MathUtils.clamp(targetYaw, -0.72, 0.72);
            c.headPivot.rotation.y = THREE.MathUtils.lerp(c.headPivot.rotation.y, clampedHead, 1 - Math.exp(-dt * 6.5));
            if (Math.abs(targetYaw) > 0.58) {
              // Smoothly turn body tangent on the sphere toward player!
              const toP = playerWorldPos.clone().sub(c.root.position);
              toP.addScaledVector(c.dir, -toP.dot(c.dir));
              if (toP.lengthSq() > 1e-4) {
                toP.normalize();
                c.forward.lerp(toP, 1 - Math.exp(-dt * 2.2)).normalize();
                c.forward.sub(c.dir.clone().multiplyScalar(c.forward.dot(c.dir))).normalize();
                const right = new THREE.Vector3().crossVectors(c.dir, c.forward).normalize();
                rotMat.makeBasis(right, c.dir, c.forward);
                c.root.quaternion.setFromRotationMatrix(rotMat);
              }
            }
          } else {
            c._gazeEngaged = false;
            c.headPivot.rotation.y = THREE.MathUtils.lerp(c.headPivot.rotation.y, 0, 1 - Math.exp(-dt * 3.5));
          }
        } else {
          c._gazeEngaged = false;
          c.headPivot.rotation.y = THREE.MathUtils.lerp(c.headPivot.rotation.y, 0, 1 - Math.exp(-dt * 5.0));
        }

        if (c.starGlowTimer > 0) {
          c.starGlowTimer = Math.max(0, c.starGlowTimer - dt);
          const fade = Math.min(1, c.starGlowTimer / 1.5);
          c.headPivot.rotation.x = -0.24 * fade;
          c.faceStarAura.material.opacity = fade * (0.65 + Math.sin(elapsed * 5) * 0.15);
          for (const sp of c.faceSparkles) {
            const a = elapsed * 2.4 + sp.phase;
            sp.sprite.position.set(
              Math.cos(a) * 0.26,
              0.04 + Math.sin(a * 1.3) * 0.16,
              0.30 + Math.cos(a * 0.7) * 0.04
            );
            sp.sprite.material.opacity = fade * (0.55 + 0.45 * Math.sin(elapsed * 6 + sp.phase));
          }
        } else {
          c.headPivot.rotation.x = THREE.MathUtils.lerp(c.headPivot.rotation.x, 0, Math.min(1, dt * 4));
          c.faceStarAura.material.opacity = 0;
          for (const sp of c.faceSparkles) sp.sprite.material.opacity = 0;
        }
      }

      // Lively ambient cat chatter bubble when a meadow cat is near the player!
      if (playerDir && onCatChatter) {
        catChatterCooldown -= dt;
        if (catChatterCooldown <= 0) {
          const nearby = this.getNearestCat(playerDir, 0.45);
          if (nearby) {
            const line = CAT_CHATTER_LINES[catChatterIdx % CAT_CHATTER_LINES.length];
            catChatterIdx += 1;
            onCatChatter(nearby, line);
            catChatterCooldown = 12.0 + Math.random() * 6.0;
          } else {
            catChatterCooldown = 3.0;
          }
        }
      }

      // Automatic random star-on-cat-face event when a cat is in the player's general hemisphere!
      if (!ev.active) {
        ev.nextAutoTimer -= dt;
        if (ev.nextAutoTimer <= 0) {
          ev.nextAutoTimer = 42 + Math.random() * 24;
          const near = playerDir ? this.getNearestCat(playerDir, 0.55) : cats[0];
          if (near) {
            triggerStarOnCat(near, playerDir);
          }
        }
        return;
      }

      // Update active golden shooting star arcing smoothly onto the meadow cat's face!
      ev.t += dt / ev.duration;
      const u = Math.min(1, ev.t);
      const ease = u * u * (3 - 2 * u);
      const inv = 1 - ease;
      const pos = new THREE.Vector3()
        .addScaledVector(ev.startPos, inv * inv)
        .addScaledVector(ev.ctrlPos, 2 * inv * ease)
        .addScaledVector(ev.endPos, ease * ease);

      starOrb.position.copy(pos);
      starCore.rotation.y += dt * 7;
      starCore.rotation.x += dt * 5;
      starHalo.scale.setScalar(2.4 * (1 - ease * 0.45));

      trailHistory.unshift(pos.clone());
      if (trailHistory.length > trailCount) trailHistory.pop();
      for (let i = 0; i < trailCount; i++) {
        if (i < trailHistory.length) {
          trailSprites[i].visible = true;
          trailSprites[i].position.copy(trailHistory[i]);
          trailSprites[i].material.opacity = (1 - i / trailCount) * 0.82 * (1 - ease * 0.25);
        } else {
          trailSprites[i].visible = false;
        }
      }

      // Touchdown right on the cat's nose/face!
      if (u >= 1) {
        ev.active = false;
        starOrb.visible = false;
        for (const sp of trailSprites) sp.visible = false;
        if (ev.targetCat) {
          ev.targetCat.starGlowTimer = 8.5;
          if (ev.onStarLanded) {
            ev.onStarLanded(ev.targetCat);
          }
        }
      }
    },
  };
}
