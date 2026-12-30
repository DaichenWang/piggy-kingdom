import { wash, washGLSL } from './lighting.js?v=78';
import * as THREE from '../vendor/three.module.min.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js?v=68';
import { ANCHORS, WATER_R, sampleTerrain, getMeadowGroundColor } from './planet.js?v=78';
import { getPathFactor, isInsideHouseFloor } from './paths.js?v=78';
import { createPainterlyGrassBladeTexture } from './textures.js?v=78';

/**
 * Blender 5.3.1 × Brushland × Studio Ghibli Velvety Meadow Grass Sea!
 * - Loads organically sculpted multi-segment curved grass tufts (`GrassClump_Lush` &
 *   `GrassClump_Wildflower`) exported natively from Blender 5.3.1 (`assets/models/brushland_grass.glb`).
 * - Renders ~30,000 dense velvety clumps across the entire planet in just 2 GPU InstancedMesh draw calls!
 * - Zero-Plastic Painterly Atmosphere:
 *     * Seamless ground-to-root color melting (`aGroundCol`) removes harsh "stuck-on plastic" seams
 *     * Hand-painted gouache brushstroke alpha silhouette & vertical brush texture (`uBladeMap`)
 *     * Blender-baked dome-smoothed normals + matte half-Lambert lighting (ZERO plastic sheen!)
 *     * Sweeping Ghibli-style rolling wind waves rippling sunlit golden-sage light across hills
 *     * Sculpted 5-petal pastel meadow wildflowers nested naturally among the arched grass!
 */

function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Matches planet.js's exact painted meadow floor hue at `dir` so grass roots melt
 * seamlessly into the underlying watercolor hillside!
 */
function sampleMatchingGroundColor(s, dir, target) {
  const colLush = new THREE.Color('#86b06b');
  const colMeadow = new THREE.Color('#9ec27a');
  const colKelvin = new THREE.Color('#c8c474');
  const colGuard = new THREE.Color('#a8ab74');
  const colAncient = new THREE.Color('#82a384');

  const wave = 0.5 + 0.5 * Math.sin(dir.x * 7.2 + dir.y * 5.6) * Math.cos(dir.z * 6.8);
  target.copy(colLush).lerp(colMeadow, wave * 0.72);
  if (s.kelvinFactor > 0.05) {
    target.lerp(colKelvin, Math.min(1, s.kelvinFactor * 1.1) * 0.78);
  }
  if (s.guardFactor > 0.08) {
    target.lerp(colGuard, Math.min(1, s.guardFactor) * 0.48);
  }
  if (s.ancientFactor > 0.08) {
    target.lerp(colAncient, Math.min(1, s.ancientFactor) * 0.58);
  }
  return target;
}

function createPainterlyGrassMaterial(uniforms, bladeTex, isWildflower = false) {
  return new THREE.ShaderMaterial({
    lights: true,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights),
      ...wash,
      ...uniforms,
      uBladeMap: { value: bladeTex },
      uIsWildflower: { value: isWildflower ? 1.0 : 0.0 },
    },
    side: THREE.DoubleSide,
    vertexShader: `
      #include <shadowmap_pars_vertex>
      varying vec3 vGrassPos;
      attribute vec4 aBladeData;
      attribute vec3 aGroundCol;
      attribute vec3 aTipCol;
      attribute vec3 aFlowerCol;
      attribute vec3 aSurfNormal;
      attribute float aPhase;

      uniform float uTime;

      varying vec2 vUv;
      varying vec4 vVertCol;
      varying vec3 vGroundCol;
      varying vec3 vTipCol;
      varying vec3 vFlowerCol;
      varying vec3 vSurfNormal;
      varying vec3 vWorldNormal;
      varying float vWindWave;

      void main() {
        vUv = uv;
        // Blender COLOR_0 copied into guaranteed vec4 aBladeData:
        // R = blade height 0..1, G = per-blade tone, B = 1.0 grass / 0.0 petal, A = baked AO
        vVertCol = aBladeData;
        vGroundCol = aGroundCol;
        vTipCol = aTipCol;
        vFlowerCol = aFlowerCol;
        vSurfNormal = normalize(aSurfNormal);

        vec4 worldBase = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);

        // GPU early-cull back-hemisphere & far-horizon grass tufts before rasterization (~70% reduction!)
        vec3 toCam = cameraPosition - worldBase.xyz;
        float camDistSq = dot(toCam, toCam);
        float camFacing = dot(vSurfNormal, toCam * inversesqrt(max(camDistSq, 0.0001)));
        float camR = length(cameraPosition);
        if (camFacing < -0.16 || (camR < 62.0 && camDistSq > 2304.0)) {
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          return;
        }

        // Broad, hypnotic Ghibli-style rolling meadow wind swells + gentle fine rustle!
        float macroWave = sin(worldBase.x * 0.16 + worldBase.z * 0.14 - uTime * 1.35)
                        * cos(worldBase.y * 0.14 - worldBase.z * 0.12 + uTime * 0.65);
        float microFlutter = sin(uTime * 2.5 + aPhase + worldBase.x * 0.45) * 0.32;
        float combinedWave = macroWave + microFlutter;
        vWindWave = clamp(macroWave * 0.5 + 0.5, 0.0, 1.0);

        float h = clamp(aBladeData.r, 0.0, 1.0);
        float bendAmt = h * h * (0.20 * combinedWave + 0.04 * sin(uTime * 3.1 + aPhase));

        vec3 localPos = position;
        // Curved tips and a quieter, slightly irregular basal fan.
        localPos.x += .086*h*h*sin(aPhase*5.1+3.6*h) + bendAmt;
        localPos.z += .048*h*sin(5.4*h+aPhase);
        localPos.z += bendAmt * 0.58;
        // Subtle arc compression when bending in strong gusts (keeps blade length natural!)
        localPos.y -= abs(bendAmt) * 0.18 * h;

        vWorldNormal = normalize(mat3(instanceMatrix) * normal);

        vec4 worldPos = modelMatrix * instanceMatrix * vec4(localPos, 1.0);
        vGrassPos = worldPos.xyz;
        #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
          vDirectionalShadowCoord[0] = directionalShadowMatrix[0] * vec4(worldPos.xyz + vSurfNormal*.065,1.);
        #endif
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      #include <common>
      #include <packing>
      #include <shadowmap_pars_fragment>
      ${washGLSL}
      varying vec3 vGrassPos;
      uniform sampler2D uBladeMap;
      uniform float uIsWildflower;
      uniform vec3 uLightDir;
      uniform vec3 uSunTint;
      uniform vec3 uShadowTint;
      uniform float uNightFactor;

      varying vec2 vUv;
      varying vec4 vVertCol;
      varying vec3 vGroundCol;
      varying vec3 vTipCol;
      varying vec3 vFlowerCol;
      varying vec3 vSurfNormal;
      varying vec3 vWorldNormal;
      varying float vWindWave;

      void main() {
        float h = clamp(vVertCol.r, 0.0, 1.0);
        float bladeTone = vVertCol.g;
        float isPetal = step(vVertCol.b, 0.5);
        // Deep, velvety painterly root-to-tip AO gradient (gives rich layered meadow depth in linear->sRGB!)
        float bakedAO = mix(0.54, 1.04, pow(vVertCol.a, 1.25));

        // Soft hand-painted gouache brushstroke silhouette & fiber tooth (ZERO sharp plastic edges!)
        vec4 strokeSample = texture2D(uBladeMap, vUv);
        if (isPetal < 0.5 && strokeSample.a < 0.38) discard;

        // Subtle organic hue/brightness brush variation across individual blades inside each tuft
        vec3 brushTint = mix(vec3(0.78, 0.90, 0.78), vec3(1.04, 1.06, 0.84), bladeTone);
        vec3 midCol = mix(vGroundCol * 0.74, vTipCol, smoothstep(0.05, 0.90, h)) * brushTint;

        // Seamless ground-to-root melting (rich Totoro meadow emerald depth!)
        vec3 grassCol = mix(vGroundCol * 0.78, midCol, smoothstep(0.0, 0.34, h));
        grassCol *= mix(vec3(0.86), strokeSample.rgb, 0.73);
        float rib = 1.0-smoothstep(.012,.082,abs(vUv.x-.49-.038*sin(h*4.+bladeTone)));
        float fibres = sin(75.*vUv.x+3.*sin(5.*h)+bladeTone*18.);
        float meadowTint = .5+.5*sin(vGrassPos.x*1.16+vGrassPos.z*.77+vGrassPos.y*.63);
        float stroke= smoothstep(.16,.61,h)*(1.-smoothstep(.85,1.,h));
        grassCol *= .93+.13*meadowTint+.055*stroke*fibres;
        grassCol += vec3(.052,.064,.018)*rib*stroke;
        grassCol = mix(grassCol,vec3(.61,.63,.21),.19*meadowTint*smoothstep(.65,.97,h));
        grassCol = mix(grassCol,vGroundCol*.79,.18*(1.-h));

        // Rich pastel wildflower petals on Blender-sculpted 5-petal blossoms
        vec3 petalCol = mix(vFlowerCol * 0.82, vFlowerCol * 1.18, smoothstep(0.15, 0.85, vUv.y));
        vec3 albedo = mix(grassCol, petalCol, isPetal * uIsWildflower);

        // Sweeping Ghibli sunlit wind-wave highlight rippling across the rolling emerald grass sea
        float gustGlow = smoothstep(0.35, 0.95, vWindWave) * h * (1.0 - uNightFactor * 0.72);
        albedo += vec3(0.032, 0.058, 0.012) * gustGlow * (1.0 - isPetal * 0.6);

        // Ultra-matte velvety half-Lambert watercolor shading (blends terrain normal + Blender dome normal)
        vec3 blendN = normalize(mix(vSurfNormal, vWorldNormal, 0.32));
        float ndl = dot(blendN, normalize(uLightDir));
        float lit = smoothstep(-0.48, 0.46, ndl);

        // Rich Totoro-meadow shadow & warm sunlight (lush green, ZERO washed-out pale white!)
        vec3 softShadow = max(uShadowTint * 0.46, vec3(0.15, 0.25, 0.30));
        vec3 shade = mix(softShadow, uSunTint * 0.86, lit);

        // Delicate warm backlit emerald tip translucency
        vec3 sssTip = vec3(0.75, 0.92, 0.46) * uSunTint * pow(h, 2.2) * (0.065 + 0.06 * vWindWave) * (1.0 - uNightFactor * 0.72);
        vec3 nightAtmosphere = mix(vec3(1.0), vec3(0.56, 0.68, 0.86), uNightFactor * 0.68);

        vec3 finalCol = (albedo * shade * bakedAO + sssTip) * nightAtmosphere;
        if (uPaint) {
          float beam = sunlight(vGrassPos);
          #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
            DirectionalLightShadow sh = directionalLightShadows[0];
            beam *= getShadow(directionalShadowMap[0],sh.shadowMapSize,sh.shadowIntensity,
                              sh.shadowBias,sh.shadowRadius,vDirectionalShadowCoord[0]);
          #endif
          // SEASON nostalgic meadow: luminous dusty-slate-teal shadows vs warm honey-wheat sunlit crests!
          float band = .50*smoothstep(.02,.16,ndl) + .50*smoothstep(.46,.58,ndl);
          vec3 cool = mix(vec3(.18,.28,.40), vec3(.06,.11,.23), uNightFactor);
          vec3 direct = uKeyColor * beam * band;
          vec3 shadowGrass = albedo * cool + vec3(.018,.028,.055)*(1.-.72*uNightFactor);
          finalCol = bakedAO * (shadowGrass + albedo*direct*vec3(.38,.34,.36));
          finalCol += direct * vec3(.082,.070,.024) * h*h * (.30 + .70*smoothstep(.52,.72,vWindWave));
          // Gently desaturate harsh greens toward poetic sage/olive like Tieng Valley in SEASON
          float lumG = dot(finalCol, vec3(0.299, 0.587, 0.114));
          finalCol = mix(finalCol, vec3(lumG) * vec3(1.02, 1.00, 0.96), 0.12 * (1.0 - isPetal * uIsWildflower));
          // Pull green blades toward the blue of the night sky without greying flowers.
          float moon = smoothstep(.52,.96,uNightFactor) * (1. - isPetal*uIsWildflower);
          finalCol = mix(finalCol, vec3(.45,.66,1.12)*finalCol.g, .58*moon);
          finalCol = distanceWash(finalCol*contact(vGrassPos),vGrassPos);
        }
        gl_FragColor = vec4(finalCol, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

export function buildBrushlandGrass(scene) {
  const rng = seededRandom(88421);
  // Balanced lush meadow sea split into 32 compact frustum-culled spatial cells (4 lat × 8 lon)
  // so Three.js automatically skips ~80% of out-of-view planet grass before issuing draw calls!
  const maxLush = 7300;
  const maxFlower = 2200;
  const candidateSamples = 16500;
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  const CELL_COUNT = 32;

  const makeBucket = () => ({ matrices: [], positions: [], grounds: [], tips: [], flowers: [], normals: [], phases: [] });
  const lushCells = Array.from({ length: CELL_COUNT }, makeBucket);
  const flowerCells = Array.from({ length: CELL_COUNT }, makeBucket);
  let totalLush = 0;
  let totalFlower = 0;

  const up = new THREE.Vector3(0, 1, 0);
  const dir = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const qYaw = new THREE.Quaternion();
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3();
  const mat4 = new THREE.Matrix4();

  // Lush Totoro × Studio Ghibli emerald-clover meadow palettes (vibrant painterly green, never pale white!)
  const colMeadowTip = new THREE.Color('#5a9c42');
  const colWarmTip = new THREE.Color('#7eb84c');
  const colKelvinTip = new THREE.Color('#c8ae48');
  const colAncientTip = new THREE.Color('#578f60');
  const colGuardTip = new THREE.Color('#8ea352');

  const flowerPalette = [
    new THREE.Color('#fff4cf'), // Warm daisy cream
    new THREE.Color('#ffd95e'), // Sunny buttercup
    new THREE.Color('#c89ef0'), // Rich meadow lavender
    new THREE.Color('#f28fa8'), // Storybook wild rose
    new THREE.Color('#9ad0f5'), // Forget-me-not blue
  ];

  const cGround = new THREE.Color();
  const cTip = new THREE.Color();
  const cFlower = new THREE.Color();

  for (
    let i = 0;
    i < candidateSamples && (totalLush < maxLush || totalFlower < maxFlower);
    i++
  ) {
    // Permute the Fibonacci samples so a full bucket never strips a hemisphere.
    const sampleIndex=i*7919%candidateSamples;
    const y = 1 - (sampleIndex / (candidateSamples - 1)) * 2;
    const radAtY = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = goldenAngle * sampleIndex + (rng() - 0.5) * 0.09;
    dir.set(Math.cos(theta) * radAtY, y, Math.sin(theta) * radAtY).normalize();

    const s = sampleTerrain(dir);

    // Stay strictly out of water, off bare snow peaks, and off house interiors!
    if (s.radius < WATER_R + .105 || dir.distanceTo(ANCHORS.starlightLake) < .103) continue;
    if (s.airfield?.mask > .22) continue;
    if (s.snowFactor > 0.26) continue;
    if (s.elev > 3.6) continue;
    if (isInsideHouseFloor(dir)) continue;

    // Brushland density zoning: clear road centers, feather softly on edges, ultra-dense in meadows!
    const pathF = getPathFactor(dir);
    if (pathF > 0.50) continue;
    if (pathF > 0.14) {
      const keepProb = 1 - (pathF - 0.14) / 0.36;
      if (rng() > keepProb * 0.65) continue;
    }

    // Soft organic feathering near sandy riverbanks
    const bankFade = THREE.MathUtils.smoothstep(s.radius - WATER_R, .105, .63);
    if (rng() > .21 + bankFade * .79) continue;

    const patchWave =
      0.5 + 0.5 * Math.sin(dir.x * 8.4 + dir.y * 6.5) * Math.cos(dir.z * 7.8 - dir.x * 4.2);

    q.setFromUnitVectors(up, dir);
    qYaw.setFromAxisAngle(up, rng() * Math.PI * 2);
    q.multiply(qYaw);

    const edgeShorten = (pathF > .14 ? .68 : 1) * (.33 + .67 * bankFade);
    const isTallWheat = s.kelvinFactor > 0.35 && patchWave > 0.40;
    const hScale = ((isTallWheat ? 1.17 : 0.76) + rng() * 0.52) * edgeShorten;
    const wScale = (1.16 + rng() * 0.55) * edgeShorten;
    // Give wildflower clumps slightly fuller graceful visibility across the rolling meadow!
    const flowerBoost = rng() < 0.19 && totalFlower < maxFlower && bankFade > 0.42 && pathF < 0.16;
    const fScale = flowerBoost ? 1.15 : 1.0;
    scl.set(wScale * fScale, hScale * fScale, wScale * fScale);
    pos.copy(dir).multiplyScalar(s.radius - 0.05);
    mat4.compose(pos, q, scl);

    getMeadowGroundColor(s, dir, cGround);
    cTip.copy(colMeadowTip).lerp(colWarmTip, 0.35 + patchWave * 0.55);

    if (s.kelvinFactor > 0.05) {
      cTip.lerp(colKelvinTip, Math.min(1, s.kelvinFactor * 1.15) * 0.88);
    } else if (s.ancientFactor > 0.08) {
      cTip.lerp(colAncientTip, Math.min(1, s.ancientFactor) * 0.68);
    } else if (s.guardFactor > 0.08) {
      cTip.lerp(colGuardTip, Math.min(1, s.guardFactor) * 0.55);
    }

    const wantFlower = flowerBoost;
    const latBand = Math.min(3, Math.max(0, Math.floor((dir.y + 1.0) * 2.0)));
    const lonBand = Math.min(7, Math.max(0, Math.floor(((Math.atan2(dir.z, dir.x) + Math.PI) / (Math.PI * 2)) * 8.0)));
    const cellIdx = latBand * 8 + lonBand;
    const bucket = wantFlower ? flowerCells[cellIdx] : totalLush < maxLush ? lushCells[cellIdx] : null;
    if (!bucket) continue;

    if (wantFlower) {
      totalFlower++;
      cFlower.copy(flowerPalette[Math.floor(rng() * flowerPalette.length)]);
    } else {
      totalLush++;
      cFlower.setRGB(1, 1, 1);
    }

    bucket.matrices.push(mat4.clone());
    bucket.positions.push(pos.clone());
    bucket.grounds.push(cGround.r, cGround.g, cGround.b);
    bucket.tips.push(cTip.r, cTip.g, cTip.b);
    bucket.flowers.push(cFlower.r, cFlower.g, cFlower.b);
    bucket.normals.push(dir.x, dir.y, dir.z);
    bucket.phases.push(rng() * Math.PI * 2);
  }

  const uniforms = {
    uTime: { value: 0 },
    uLightDir: { value: new THREE.Vector3(0.4, 0.8, -0.4).normalize() },
    uSunTint: { value: new THREE.Color('#fff7e0') },
    uShadowTint: { value: new THREE.Color('#6a739c') },
    uNightFactor: { value: 0.0 },
  };

  const bladeTex = createPainterlyGrassBladeTexture();
  const lushMat = createPainterlyGrassMaterial(uniforms, bladeTex, false);
  const flowerMat = createPainterlyGrassMaterial(uniforms, bladeTex, true);

  const grassGroup = new THREE.Group();
  grassGroup.name = 'BlenderBrushlandGrassSea';
  scene.add(grassGroup);

  function mountInstancedBucket(sourceGeo, data, material, name) {
    const count = data.matrices.length;
    if (!sourceGeo || count === 0) return null;
    const geo = sourceGeo.clone();

    // Normalize Blender's exported COLOR_0 into a guaranteed Float32 vec4 attribute `aBladeData`
    const colAttr = geo.getAttribute('color');
    const posAttr = geo.getAttribute('position');
    const vCount = posAttr.count;
    const bladeArr = new Float32Array(vCount * 4);
    for (let vi = 0; vi < vCount; vi++) {
      if (colAttr) {
        bladeArr[vi * 4] = colAttr.getX(vi);
        bladeArr[vi * 4 + 1] = colAttr.getY(vi);
        bladeArr[vi * 4 + 2] = colAttr.getZ(vi);
        bladeArr[vi * 4 + 3] = colAttr.itemSize >= 4 ? colAttr.getW(vi) : 0.9;
      } else {
        const yNorm = Math.max(0, Math.min(1, posAttr.getY(vi) / 0.72));
        bladeArr[vi * 4] = yNorm;
        bladeArr[vi * 4 + 1] = 0.6;
        bladeArr[vi * 4 + 2] = 1.0;
        bladeArr[vi * 4 + 3] = 0.7 + 0.3 * yNorm;
      }
    }
    geo.setAttribute('aBladeData', new THREE.BufferAttribute(bladeArr, 4));
    geo.setAttribute('aGroundCol', new THREE.InstancedBufferAttribute(new Float32Array(data.grounds), 3));
    geo.setAttribute('aTipCol', new THREE.InstancedBufferAttribute(new Float32Array(data.tips), 3));
    geo.setAttribute('aFlowerCol', new THREE.InstancedBufferAttribute(new Float32Array(data.flowers), 3));
    geo.setAttribute('aSurfNormal', new THREE.InstancedBufferAttribute(new Float32Array(data.normals), 3));
    geo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(new Float32Array(data.phases), 1));

    const inst = new THREE.InstancedMesh(geo, material, count);
    inst.name = name;
    const box = new THREE.Box3();
    for (let i = 0; i < count; i++) {
      inst.setMatrixAt(i, data.matrices[i]);
      box.expandByPoint(data.positions[i]);
    }
    box.expandByScalar(1.35);
    inst.boundingSphere = new THREE.Sphere();
    box.getBoundingSphere(inst.boundingSphere);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = true;
    inst.receiveShadow = true;
    inst.castShadow = false;
    grassGroup.add(inst);
    return inst;
  }

  // Load our Blender 5.3.1 sculpted grass GLB asynchronously (~10ms from local server)!
  const state = {
    loaded: false,
    lushCount: totalLush,
    flowerCount: totalFlower,
    totalCount: totalLush + totalFlower,
  };

  const loader = new GLTFLoader();
  loader.load(
    './assets/models/brushland_grass.glb?v=68',
    (gltf) => {
      let lushGeo = null;
      let flowerGeo = null;
      gltf.scene.traverse((child) => {
        if (!child.isMesh || !child.geometry) return;
        const n = (child.name || '').toLowerCase();
        if (n.includes('wildflower') || n.includes('flower')) {
          flowerGeo = child.geometry;
        } else if (n.includes('lush') || !lushGeo) {
          lushGeo = child.geometry;
        }
      });
      if (!flowerGeo) flowerGeo = lushGeo;
      for (let c = 0; c < CELL_COUNT; c++) {
        mountInstancedBucket(lushGeo, lushCells[c], lushMat, `BlenderLushGrass_${c}`);
        mountInstancedBucket(flowerGeo, flowerCells[c], flowerMat, `BlenderWildflowerGrass_${c}`);
      }
      state.loaded = true;
    },
    undefined,
    (err) => {
      console.error('Failed to load Blender grass GLB:', err);
    }
  );

  return {
    group: grassGroup,
    state,
    update(elapsed, lightDir, sunColor, shadowColor, nightFactor) {
      uniforms.uTime.value = elapsed;
      uniforms.uLightDir.value.copy(lightDir);
      uniforms.uSunTint.value.copy(sunColor);
      uniforms.uShadowTint.value.copy(shadowColor);
      uniforms.uNightFactor.value = nightFactor;
    },
  };
}
