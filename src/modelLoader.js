import { installWash } from './lighting.js?v=76';
import * as THREE from '../vendor/three.module.min.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js?v=68';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';

/**
 * Unified Blender 5.3.1 GLB Asset Bank & 三渲二 (3D-to-2D) Storybook Material Remapper.
 * Preloads all Blender-sculpted .glb packs in parallel from local `assets/models/`
 * and automatically converts Blender Principled BSDF materials into our unified
 * Brushland × Ghibli × Little Prince hand-painted toon/watercolor StyleManager materials!
 */

const PACK_URLS = {
  flora: './assets/models/ghibli_flora.glb?v=68',
  characters: './assets/models/ghibli_characters.glb?v=68',
  architecture: './assets/models/ghibli_architecture.glb?v=68',
  trainClouds: './assets/models/ghibli_train_clouds.glb?v=68',
  fashion: './assets/models/ghibli_fashion.glb?v=68',
};

const loadedPacks = {};
const partLookup = {}; // packName -> Map<nodeName, THREE.Object3D>
const sharedSpecialMats = new Map();
const sharedOutlineMats = new Map();

function getCachedOutlineMat(colorHex) {
  let mat = sharedOutlineMats.get(colorHex);
  if (!mat) {
    mat = new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.BackSide });
    sharedOutlineMats.set(colorHex, mat);
  }
  return mat;
}

export async function preloadBlenderAssets(onProgress = null) {
  const loader = new GLTFLoader();
  const entries = Object.entries(PACK_URLS);
  const total = entries.length;
  let done = 0;

  if (onProgress) onProgress(0, total);

  function loadPackWithTimeout(packName, url, timeoutMs = 18000) {
    return new Promise((resolve) => {
      let settled = false;
      const finish = (ok) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(ok);
      };
      const timer = setTimeout(() => {
        console.warn(`[BlenderAssetBank] Timeout loading ${packName} (${url})`);
        finish(false);
      }, timeoutMs);

      loader.load(
        url,
        (gltf) => {
          loadedPacks[packName] = gltf.scene;
          const map = new Map();
          gltf.scene.traverse((obj) => {
            if (obj.name) {
              map.set(obj.name, obj);
            }
          });
          partLookup[packName] = map;
          finish(true);
        },
        undefined,
        (err) => {
          console.error(`[BlenderAssetBank] Failed loading ${packName} (${url}):`, err);
          finish(false);
        }
      );
    });
  }

  await Promise.all(
    entries.map(async ([packName, url]) => {
      let ok = await loadPackWithTimeout(packName, url, 18000);
      if (!ok) {
        // Automatic 1-time retry on flaky mobile cellular networks!
        ok = await loadPackWithTimeout(packName, url, 20000);
      }
      if (!ok && !partLookup[packName]) {
        partLookup[packName] = new Map();
      }
      done += 1;
      if (onProgress) onProgress(done, total);
    })
  );
  return loadedPacks;
}

/**
 * Clones a named Blender-sculpted node or hierarchy and applies unified 三渲二 StyleManager materials.
 * Material naming conventions authored in Blender scripts:
 *  - `Foliage_*`   -> uses watercolor `styleManager.foliageMap` + warm rim
 *  - `Fur_*`       -> uses plush `styleManager.piggyFurMap`
 *  - `Cape_Starry` -> uses hand-painted `styleManager.starryCapeMap` (DoubleSide)
 *  - `Haori_Navy`  -> uses hand-painted `styleManager.navyHaoriMap` (DoubleSide)
 *  - `Willow_Curtain` -> uses `styleManager.willowFrondMap` (alphaTest, DoubleSide)
 *  - `Pine_Fan` / `SnowPine_Fan` -> uses `styleManager.pineBoughMap` / `snowPineBoughMap` (alphaTest, DoubleSide)
 *  - `Emissive_*`  -> warm emissive windows/lanterns; auto-registered in `glowMgr` if provided!
 *  - `Glass_*`     -> crystal translucent glass (bell jar, train windshields)
 *  - `Metal_*`     -> subtle glossy brass/steel (greatsword, astrolabe, telescope)
 *  - `Cloud_*`     -> soft translucent shadowless matte Ghibli cloud material
 */
export function instantiateBlenderAsset(packName, nodeName, styleManager, opts = {}) {
  const map = partLookup[packName];
  if (!map) return null;
  const template = map.get(nodeName);
  if (!template) {
    console.warn(`[BlenderAssetBank] Missing node "${nodeName}" in pack "${packName}"`);
    return null;
  }

  const clone = template.clone(true);
  // Reset top-level exported world offset (models are laid out cleanly in Blender grid for inspection!)
  clone.position.set(0, 0, 0);
  clone.rotation.set(0, 0, 0);
  clone.scale.set(1, 1, 1);

  const {
    keepOutline = false,
    outlineColor = 0x5c4a45,
    outlineThickness = 0.022,
    glowMgr = null,
    colorOverrides = null, // Map<matNamePrefix, hexColor>
    castShadow = true,
    receiveShadow = true,
    scale = 1.0,
  } = opts;

  if (scale !== 1.0) clone.scale.setScalar(scale);

  const meshesToProcess = [];
  clone.traverse((child) => {
    if (child.isMesh) meshesToProcess.push(child);
  });

  for (const mesh of meshesToProcess) {
    const srcMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    const matName = (srcMat && srcMat.name) || '';
    const baseHex = srcMat && srcMat.color ? srcMat.color.getHex() : 0xffffff;
    let finalHex = baseHex;

    if (colorOverrides) {
      for (const [prefix, hex] of Object.entries(colorOverrides)) {
        if (matName.startsWith(prefix)) {
          finalHex = hex;
          break;
        }
      }
    }

    // Special translucent crystal glass (NO transmission — avoids Three.js full-scene second render pass!)
    if (matName.startsWith('Glass_')) {
      const glassKey = `glass_${matName.includes('Train') ? 'train' : 'jar'}_${finalHex}`;
      let gMat = sharedSpecialMats.get(glassKey);
      if (!gMat) {
        gMat = new THREE.MeshStandardMaterial({
          color: finalHex,
          emissive: 0xdaf2ff,
          emissiveIntensity: 0.14,
          transparent: true,
          opacity: matName.includes('Train') ? 0.22 : 0.28,
          roughness: 0.08,
          metalness: 0.12,
          depthWrite: false,
        });
        sharedSpecialMats.set(glassKey, gMat);
      }
      mesh.material = gMat;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      continue;
    }

    // Special hand-painted alpha-cutout willow & pine foliage textures (cached to avoid duplicate shader programs!)
    if (matName.startsWith('Willow_Curtain')) {
      let wMat = sharedSpecialMats.get('willow');
      if (!wMat) {
        wMat = installWash(new THREE.MeshToonMaterial({
          map: styleManager.willowFrondMap,
          gradientMap: styleManager.gradientMap,
          alphaTest: 0.28,
          side: THREE.DoubleSide,
          color: 0xf4ffea,
        }), { foliage: true });
        sharedSpecialMats.set('willow', wMat);
      }
      mesh.material = wMat;
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      continue;
    }
    if (matName.startsWith('Pine_Fan') || matName.startsWith('SnowPine_Fan')) {
      const isSnow = matName.startsWith('SnowPine_Fan');
      const pKey = isSnow ? 'snow_pine' : 'pine';
      let pMat = sharedSpecialMats.get(pKey);
      if (!pMat) {
        pMat = installWash(new THREE.MeshToonMaterial({
          map: isSnow ? styleManager.snowPineBoughMap : styleManager.pineBoughMap,
          gradientMap: styleManager.gradientMap,
          alphaTest: 0.34,
          side: THREE.DoubleSide,
          color: isSnow ? 0xf2faff : 0xf0ffec,
        }), { foliage: true });
        sharedSpecialMats.set(pKey, pMat);
      }
      mesh.material = pMat;
      mesh.castShadow = castShadow;
      mesh.receiveShadow = receiveShadow;
      continue;
    }

    // Determine StyleManager options cleanly from Blender material naming
    const isFoliage = matName.startsWith('Foliage_');
    const isFur = matName.startsWith('Fur_');
    const isStarryCape = matName.startsWith('Cape_Starry');
    const isNavyHaori = matName.startsWith('Haori_Navy');
    const isEmissive = matName.startsWith('Emissive_');
    const isMetal = matName.startsWith('Metal_');
    const isWood = matName.startsWith('Wood_') || matName.startsWith('Bamboo_');
    const isBark = matName.startsWith('Bark_') || matName.startsWith('Trunk_');
    const isRoof = matName.startsWith('Roof_');
    const isStone = matName.startsWith('Stone_') || matName.startsWith('Rock_');
    const isPlaster = matName.startsWith('Plaster_');
    const isFabric =
      matName.startsWith('Fabric_') ||
      matName.startsWith('Cloth_') ||
      matName.startsWith('Ribbon_') ||
      matName.startsWith('Book_');
    const isCeramic = matName.startsWith('Ceramic_');
    const isPaint = matName.startsWith('Paint_') || matName.startsWith('Capsule_');
    const isCloud = matName.startsWith('Cloud_');
    const isMeat = matName.startsWith('Meat_');
    const isEye = matName.startsWith('Eye_');
    const isFlatNoGrain =
      isEye ||
      matName.startsWith('Nose_') ||
      matName.startsWith('Blush_') ||
      matName.startsWith('Flower_') ||
      matName.startsWith('Accent_') ||
      isEmissive ||
      isCloud ||
      isMeat;

    // Pick dedicated hand-painted gouache texture by architectural / craft material family
    let chosenMap = null;
    if (isStarryCape) chosenMap = styleManager.starryCapeMap;
    else if (isNavyHaori) chosenMap = styleManager.navyHaoriMap;
    else if (isFur) chosenMap = styleManager.piggyFurMap;
    else if (isFoliage) chosenMap = styleManager.foliageMap;
    else if (isBark) chosenMap = styleManager.treeBarkMap;
    else if (isWood) chosenMap = styleManager.woodPlankMap;
    else if (isRoof) chosenMap = styleManager.roofShingleMap;
    else if (isStone) chosenMap = styleManager.stoneMasonryMap;
    else if (isPlaster) chosenMap = styleManager.plasterStuccoMap;
    else if (isFabric) chosenMap = styleManager.wovenFabricMap;
    else if (isMetal) chosenMap = styleManager.brushedMetalMap;
    else if (isCeramic) chosenMap = styleManager.ceramicGlazeMap;

    // Auto-enable soft baked painterly AO whenever Blender exported COLOR_0 vertex colors!
    const hasVertexColors = Boolean(mesh.geometry && mesh.geometry.attributes && mesh.geometry.attributes.color);

    // Stylized Studio Ghibli specular glint for metals, glazed ceramics, glossy train paint & bright eyes
    const specStrength = isMetal
      ? 0.34
      : isCeramic
        ? 0.24
        : isEye
          ? 0.28
          : isPaint
            ? 0.14
            : 0.0;

    const matOpts = {
      color: isStarryCape || isNavyHaori ? 0xffffff : finalHex,
      vertexColors: hasVertexColors && !isEmissive && !isEye,
      foliage: isFoliage,
      useGrain: !isFlatNoGrain && !chosenMap,
      customMap: chosenMap,
      side: isStarryCape || isNavyHaori || matName.includes('Double') ? THREE.DoubleSide : THREE.FrontSide,
      roughness: isMetal ? 0.28 : isCeramic ? 0.34 : isPaint ? 0.42 : isCloud ? 0.96 : isMeat ? 0.56 : 0.86,
      metalness: isMetal ? 0.54 : isCeramic ? 0.06 : 0.03,
      rimStrength: isCloud ? 0.18 : isFoliage ? 0.27 : isFur ? 0.30 : isMetal ? 0.26 : 0.21,
      rimColor: isFoliage ? 0xfff8dc : isMetal ? 0xfff3c8 : 0xfff5e4,
      specStrength,
      transparent: isCloud,
      opacity: isCloud ? (matName.includes('Cirrus') ? 0.68 : 0.93) : 1.0,
      emissive: isEmissive ? finalHex : isMeat ? 0x451208 : isMetal && finalHex > 0xc09000 ? 0x5c3c00 : 0x000000,
      emissiveIntensity: isEmissive ? 0.55 : isMeat ? 0.05 : isMetal ? 0.16 : 0,
      unique: isEmissive || isMeat || matName.startsWith('Cloth_'),
    };

    const { toonMat, stdMat } = styleManager.createMaterial(matOpts);
    mesh.userData.__matName = matName;
    mesh.userData.__origColorHex = matOpts.color;
    mesh.castShadow = isCloud ? false : castShadow;
    mesh.receiveShadow = isCloud ? false : receiveShadow;

    let outlineMesh = null;
    const allowOutline =
      keepOutline &&
      !isStarryCape &&
      !isNavyHaori &&
      !matName.startsWith('Eye_') &&
      !matName.startsWith('Blush_') &&
      !matName.startsWith('Nose_') &&
      !matName.startsWith('Accent_') &&
      !isEmissive;

    if (allowOutline) {
      const outlineMat = getCachedOutlineMat(outlineColor);
      outlineMesh = new THREE.Mesh(mesh.geometry, outlineMat);
      outlineMesh.scale.setScalar(1 + outlineThickness);
      outlineMesh.castShadow = false;
      outlineMesh.receiveShadow = false;
      mesh.add(outlineMesh);
    }

    styleManager.registerMesh(mesh, toonMat, stdMat, outlineMesh);

    if (isEmissive && glowMgr) {
      glowMgr.addEmissive(mesh, 0.32, 2.1);
    }
  }

  return clone;
}

/**
 * Merges static sub-meshes inside `rootGroup` into frustum-culled batches grouped by
 * (octant, material, castShadow, receiveShadow, attribute layout) while preserving:
 * - StyleManager V-mode switching
 * - Emissive night-glow meshes, sprites, lights, and any `__noBatch` animated subtrees!
 */
export function batchStaticGroup(rootGroup, targetParent, styleManager, splitOctants = false) {
  rootGroup.updateMatrixWorld(true);
  targetParent.updateMatrixWorld(true);
  const invTarget = new THREE.Matrix4().copy(targetParent.matrixWorld).invert();
  const relMat = new THREE.Matrix4();
  const tmpPos = new THREE.Vector3();

  const buckets = new Map();
  const mergedMeshes = [];

  function hasNoBatchAncestor(obj) {
    let cur = obj;
    while (cur) {
      if (cur.userData && cur.userData.__noBatch) return true;
      if (cur === rootGroup) break;
      cur = cur.parent;
    }
    return false;
  }

  rootGroup.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry || Array.isArray(obj.material)) return;
    if (hasNoBatchAncestor(obj)) return;
    if (obj.userData && obj.userData.__matName && obj.userData.__matName.startsWith('Emissive_')) return;
    const entry = obj.userData && obj.userData.__styleEntry;
    if (entry && entry.outlineMesh) return;

    relMat.multiplyMatrices(invTarget, obj.matrixWorld);
    tmpPos.setFromMatrixPosition(relMat);
    const oct = splitOctants
      ? (tmpPos.x >= 0 ? 1 : 0) | (tmpPos.y >= 0 ? 2 : 0) | (tmpPos.z >= 0 ? 4 : 0)
      : 0;

    const srcGeo = obj.geometry;
    const hasUV = Boolean(srcGeo.attributes.uv);
    const hasCol = Boolean(srcGeo.attributes.color);
    const colSize = hasCol ? srcGeo.attributes.color.itemSize : 0;
    const matKey = entry ? `${entry.toonMat.id}_${entry.stdMat.id}` : `raw_${obj.material.id}`;
    const key = `${oct}|${matKey}|${obj.castShadow ? 1 : 0}|${obj.receiveShadow ? 1 : 0}|${hasUV ? 1 : 0}|${colSize}`;

    let g = srcGeo.index ? srcGeo.toNonIndexed() : srcGeo.clone();
    for (const attrName of Object.keys(g.attributes)) {
      if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'uv' && attrName !== 'color') {
        g.deleteAttribute(attrName);
      }
    }
    if (!g.attributes.normal) g.computeVertexNormals();
    g.applyMatrix4(relMat);

    if (!buckets.has(key)) {
      buckets.set(key, {
        geos: [],
        entry,
        rawMat: obj.material,
        castShadow: obj.castShadow,
        receiveShadow: obj.receiveShadow,
      });
    }
    buckets.get(key).geos.push(g);
    mergedMeshes.push(obj);
  });

  if (mergedMeshes.length === 0) return;

  const toRemoveSet = new Set();
  for (const m of mergedMeshes) {
    if (m.userData && m.userData.__styleEntry) toRemoveSet.add(m.userData.__styleEntry);
    if (m.parent) m.parent.remove(m);
  }
  if (toRemoveSet.size > 0) {
    styleManager.entries = styleManager.entries.filter((e) => !toRemoveSet.has(e));
  }

  for (const b of buckets.values()) {
    const merged = mergeGeometries(b.geos, false);
    for (const g of b.geos) g.dispose();
    if (!merged) continue;
    merged.computeBoundingSphere();
    const mat = b.entry
      ? (styleManager.mode !== 'clean3d' ? b.entry.toonMat : b.entry.stdMat)
      : b.rawMat;
    const mesh = new THREE.Mesh(merged, mat);
    mesh.castShadow = b.castShadow;
    mesh.receiveShadow = b.receiveShadow;
    mesh.frustumCulled = true;
    if (b.entry) {
      styleManager.registerMesh(mesh, b.entry.toonMat, b.entry.stdMat);
    }
    targetParent.add(mesh);
  }
}
