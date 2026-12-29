import * as THREE from '../vendor/three.module.min.js';

// Shared by the toon, water, sky and instanced meadow shaders.
// Art-directed to benchmark *SEASON: A letter to the future* across ALL 360° of a spherical
// planet and ALL times of day (dawn, noon, sunset, starry night):
// - Warm directional key light vs opposing luminous lavender-slate fill (always above local horizon!)
// - Luminous painted shadows so characters are NEVER crushed into dark grey silhouettes!
// - Selective graphic reflections driven by pixel-aligned normal/roughness/metalness maps.
export const wash = {
  uPaint: { value: true },
  uCloudTime: { value: 0 },
  uRain: { value: 0 },
  uNight: { value: 0 },
  uMist: { value: new THREE.Color(0xc8d4d6) },
  uKey: { value: new THREE.Vector3(0.5, 0.7, 0.5).normalize() },
  uKeyColor: { value: new THREE.Color(0xffe9c2) },
  uCoolKey: { value: new THREE.Vector3(-0.6, 0.45, -0.6).normalize() },
  uCoolColor: { value: new THREE.Color(0x8896c8) },
  uFootA: { value: new THREE.Vector3() },
  uFootB: { value: new THREE.Vector3() },
};

const rainSky = new THREE.Color('#a4bcc8');
const rainLight = new THREE.Color('#d8e8f2');
const seasonCoolSky = new THREE.Color('#8ea2dc');
const seasonNightSky = new THREE.Color('#7f9be0');
const seasonCoolGnd = new THREE.Color('#5c5882');
const seasonWarmKey = new THREE.Color('#ffe2b2');
const seasonMoonKey = new THREE.Color('#b6d0ff');
const _localUp = new THREE.Vector3();
const _sunDir = new THREE.Vector3();
const _tangOpp = new THREE.Vector3();
const _coolDir = new THREE.Vector3();
const _effectiveKey = new THREE.Vector3();
const _fallbackRef = new THREE.Vector3();

const _wData = new Uint8Array([255, 255, 255, 255]);
const FALLBACK_WHITE = new THREE.DataTexture(_wData, 1, 1);
FALLBACK_WHITE.colorSpace = THREE.NoColorSpace;
FALLBACK_WHITE.needsUpdate = true;

export function updateWash(
  enabled, time, rain, sun, hemi, rim, camera, queen, general, airborne,
  nightFactor = 0, scene = null
) {
  wash.uPaint.value = enabled;
  wash.uNight.value = nightFactor;

  // Player's true local zenith on the 360° spherical planet (handles Southern Hemisphere Airport accurately!)
  if (queen && queen.position.lengthSq() > 1) {
    _localUp.copy(queen.position).normalize();
  } else {
    _localUp.copy(camera.position).normalize();
  }

  _sunDir.copy(sun.position).normalize();
  const localSunElev = _sunDir.dot(_localUp); // >0 = sun/moon above local horizon, <0 = below local horizon!
  const shadedSide = THREE.MathUtils.smoothstep(0.18 - localSunElev, 0, 0.55);

  // Build opposing cool sky fill STRICTLY ABOVE the player's local horizon (never underground!)
  _tangOpp.copy(_sunDir).negate().addScaledVector(_localUp, _sunDir.dot(_localUp));
  if (_tangOpp.lengthSq() < 1e-4) {
    _fallbackRef.set(Math.abs(_localUp.y) < 0.9 ? 0 : 1, Math.abs(_localUp.y) < 0.9 ? 1 : 0, 0);
    _tangOpp.crossVectors(_localUp, _fallbackRef);
  }
  _tangOpp.normalize();
  _coolDir.copy(_tangOpp).multiplyScalar(0.76).addScaledVector(_localUp, 0.65).normalize();

  // Keep directional key light smoothly lifted above horizon when on the night/shaded hemisphere
  // so characters on the Southern Hemisphere or at night retain crisp warm/cool 3D modeling!
  if (localSunElev < 0.16) {
    const liftT = THREE.MathUtils.smoothstep(0.16 - localSunElev, 0, 0.55);
    _effectiveKey.copy(_sunDir).lerp(
      _tangOpp.clone().negate().multiplyScalar(0.72).addScaledVector(_localUp, 0.69).normalize(),
      liftT * 0.85
    ).normalize();
  } else {
    _effectiveKey.copy(_sunDir);
  }

  // Position rimLight strictly in the player's local sky opposite the key light!
  rim.position.copy(_coolDir).multiplyScalar(84);
  rim.color.copy(seasonCoolSky).lerp(seasonNightSky, nightFactor);
  rim.intensity = (enabled ? 0.56 : 0.66) * (1 - rain * 0.35) + shadedSide * 0.22 + nightFactor * 0.18;

  wash.uCoolKey.value.copy(_coolDir);
  wash.uCoolColor.value
    .copy(seasonCoolSky)
    .lerp(seasonNightSky, nightFactor)
    .multiplyScalar((0.82 + shadedSide * 0.26 + nightFactor * 0.24) * (1 - rain * 0.28));

  // Sync scene.environment IBL intensity with day/night & local hemisphere so MeshStandardMaterial
  // (Terminal, Otter, Runway) ALWAYS matches MeshToonMaterial (Piggies, Trees, Planet) brightness!
  if (scene) {
    const dayVis = (1 - nightFactor * 0.72) * (1 - shadedSide * 0.42) * (1 - rain * 0.45);
    scene.environmentIntensity = 0.18 + dayVis * 0.52;
  }

  // Align HemisphereLight zenith with player's local UP on the sphere (crucial for Southern Hemisphere!)
  hemi.position.copy(_localUp);
  if (!enabled) {
    hemi.intensity = Math.max(0.62, hemi.intensity * (0.86 + shadedSide * 0.28 + nightFactor * 0.24));
    hemi.color.lerp(seasonCoolSky, 0.18);
    hemi.groundColor.lerp(seasonCoolGnd, 0.28);
    sun.intensity *= 1.18;
    return;
  }

  // Luminous SEASON ambient fill: keeps shadows rich lavender-slate without EVER crushing characters to dark grey!
  hemi.color.lerp(seasonCoolSky, 0.18 + rain * 0.30);
  hemi.groundColor.lerp(seasonCoolGnd, 0.32);
  hemi.intensity = Math.max(
    0.78,
    hemi.intensity * (1.02 + shadedSide * 0.26 + nightFactor * 0.22 + rain * 0.18)
  );

  // Warm sunlit key by day, crisp luminous moonlight key by night!
  if (nightFactor > 0.55) {
    sun.color.lerp(seasonMoonKey, 0.35);
    sun.intensity = Math.max(0.88, sun.intensity * 1.28);
  } else {
    sun.color.lerp(seasonWarmKey, 0.20);
    sun.color.lerp(rainLight, rain * 0.68);
    sun.intensity *= 1.16 * (1 - rain * 0.60);
  }

  wash.uKey.value.copy(_effectiveKey);
  wash.uKeyColor.value.copy(sun.color).multiplyScalar(Math.max(0.85, sun.intensity));
  wash.uCloudTime.value = time;
  wash.uRain.value = rain;

  wash.uFootA.value.copy(queen.position);
  wash.uFootB.value.copy(general.position);
  if (airborne) {
    wash.uFootA.value.setScalar(0);
    wash.uFootB.value.setScalar(0);
  }
}

export const washGLSL = `
  uniform bool uPaint;
  uniform float uCloudTime, uRain, uNight;
  uniform vec3 uMist, uKey, uKeyColor, uCoolKey, uCoolColor, uFootA, uFootB;

  // Lazy drifting cloud shadows across sunlit valleys (SEASON signature!)
  float sunlight(vec3 p) {
    vec2 q = vec2(dot(p, vec3(.25,.12,.09)), dot(p,vec3(-.10,.20,.28)));
    q += uCloudTime * vec2(.062,-.026);
    float field = sin(q.x + .66*sin(q.y)) + .60*cos(q.y + .42*q.x)
                + .16*sin(2.2*q.y - q.x);
    return 1.0 - .48 * (1.0 - uNight * 0.65) * smoothstep(.64, 1.04, field);
  }
  float contact(vec3 p) {
    vec3 a = p-uFootA, b = p-uFootB;
    return .54 + .46*smoothstep(.0,.66,min(dot(a,a),dot(b,b)));
  }
  // Layered Shin-hanga / travel-poster atmospheric aerial perspective
  vec3 distanceWash(vec3 c, vec3 p) {
    float d = distance(p,cameraPosition);
    float local = 1.0 - smoothstep(46.,74.,length(cameraPosition));
    float veil = smoothstep(14., 54., d) * (.32 + .28*uRain) * local;
    vec3 hazeCol = mix(uMist, uMist * vec3(1.03, 0.99, 1.06), 0.32);
    return mix(c, hazeCol, veil);
  }
`;

export function installWash(material, {
  rimColor = 0xfff3d8,
  rimStrength = 0.22,
  specStrength = 0.0,
  roughness = 0.84,
  metalness = 0.02,
  roughnessMap = null,
  metalnessMap = null,
  hasPBRMaps = false,
  ground = false,
  waterRadius = 0,
  foliage = false,
} = {}) {
  material.customProgramCacheKey = () => 'piggy_season_v4';
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, wash, {
      uRimColor: { value: new THREE.Color(rimColor) },
      uRimStrength: { value: rimStrength },
      uSpecStrength: { value: specStrength },
      uRoughness: { value: roughness },
      uMetalness: { value: metalness },
      uRoughnessMap: { value: roughnessMap || FALLBACK_WHITE },
      uMetalnessMap: { value: metalnessMap || FALLBACK_WHITE },
      uHasPBRMaps: { value: hasPBRMaps },
      uGround: { value: ground },
      uBankRadius: { value: waterRadius },
      uFoliage: { value: foliage },
    });
    shader.fragmentShader = washGLSL + `
      uniform vec3 uRimColor;
      uniform float uRimStrength, uSpecStrength, uRoughness, uMetalness;
      uniform sampler2D uRoughnessMap, uMetalnessMap;
      uniform bool uHasPBRMaps, uGround, uFoliage;
      uniform float uBankRadius;
    ` + shader.fragmentShader.replace('#include <gradientmap_pars_fragment>', `
      uniform sampler2D gradientMap;
      vec3 getGradientIrradiance(vec3 n, vec3 l) {
        float x = dot(n,l);
        if (!uPaint) return vec3(texture2D(gradientMap,vec2(.5*x+.5,0.)).r);
        // SEASON luminous two-tone terminator: readable lavender-slate shadow -> clean mid -> warm sunlit highlight!
        float w = min(.16, .042 + fwidth(x)*.50);
        vec3 shadowBand = vec3(.22, .245, .365);
        vec3 midBand = vec3(.72, .70, .70);
        vec3 sunlitBand = vec3(1.26, 1.18, 1.02);
        vec3 mid = mix(shadowBand, midBand, smoothstep(.02 - w, .02 + w, x));
        return mix(mid, sunlitBand, smoothstep(.46 - w, .46 + w, x));
      }
    `).replace('#include <opaque_fragment>', `
      if (uPaint) {
        vec3 pos = cameraPosition - vViewPosition * mat3(viewMatrix);
        vec3 eye = normalize(vViewPosition);
        vec3 light = normalize(mat3(viewMatrix) * uKey);
        vec3 coolLight = normalize(mat3(viewMatrix) * uCoolKey);

        // Sample pixel-aligned roughness & metalness maps (softened for gouache harmony!)
        float rSample = 1.0;
        float mSample = 0.0;
        #ifdef USE_MAP
          if (uHasPBRMaps) {
            rSample = mix(0.85, texture2D(uRoughnessMap, vMapUv).g, 0.75);
            mSample = texture2D(uMetalnessMap, vMapUv).b;
          }
        #endif
        float effRough = clamp(uRoughness * rSample, 0.14, 0.98);
        float effMetal = clamp(max(uMetalness, mSample * 0.78), 0.0, 1.0);
        float smoothness = 1.0 - effRough;

        float ndl = dot(normal, light);
        float ndc = max(0.0, dot(normal, coolLight));
        float ndv = clamp(dot(normal, eye), 0.0, 1.0);
        float edge = 1.0 - ndv;
        float fresnel = pow(edge, 3.4);

        // 1. Selective Poster-Like Graphic Specular Ribbon (ONLY on genuinely glossy/metallic materials!)
        vec3 halfKey = normalize(light + eye);
        float ndh = max(0.0, dot(normal, halfKey));
        float glossGate = smoothstep(0.32, 0.78, smoothness + effMetal * 0.45);
        float graphicBand = smoothstep(mix(0.92, 0.80, smoothness), mix(0.985, 0.92, smoothness), ndh);
        float softCore = pow(ndh, mix(18.0, 72.0, smoothness)) * 0.55;
        float specMask = (graphicBand * 0.65 + softCore) * smoothstep(-0.04, 0.28, ndl) * glossGate;
        vec3 specTint = mix(vec3(1.0, 0.95, 0.84), diffuseColor.rgb * 1.28 + vec3(0.22), effMetal);
        vec3 warmSpec = uKeyColor * specTint * specMask * max(uSpecStrength, effMetal * 0.55) * 0.95;

        // 2. Luminous SEASON Periwinkle-Lavender Sky Bounce & Grazing Rim (ensures clear 3D form even at night!)
        vec3 coolBounce = uCoolColor * diffuseColor.rgb * (0.14 + 0.22 * ndc) * (1.0 - smoothstep(-0.05, 0.55, ndl));
        vec3 skySheen = uCoolColor * fresnel * (0.18 + glossGate * 0.34 + effMetal * 0.38) * mix(vec3(1.0), specTint, effMetal);

        // 3. Delicate Warm Sunlit / Moonlit Rim along light-facing edges
        float warmRim = smoothstep(.48, .90, edge) * smoothstep(-.05, .54, ndl);
        vec3 accent = uKeyColor * (uRimColor * warmRim * uRimStrength * .62) + warmSpec;

        if (uFoliage) {
          float backlit = smoothstep(.12, .88, -dot(eye, light));
          accent += uKeyColor * diffuseColor.rgb * backlit * (.16 + .34 * edge);
        }

        float beams = sunlight(pos);
        // Luminous indirect bounce so characters & scenery stay vivid and charming at both day & night!
        vec3 bounce = reflectedLight.indirectDiffuse * vec3(1.12, 1.10, 1.22) + coolBounce;

        outgoingLight = bounce + skySheen * (0.58 + 0.42 * (1.0 - uRain)) + totalEmissiveRadiance
                      + (reflectedLight.directDiffuse * (1.0 - effMetal * 0.22) + accent) * beams;

        if (uGround) {
          outgoingLight *= contact(pos);
          float level = length(pos) - uBankRadius;
          if (abs(level) < .28) {
            float grain = sin(dot(pos,vec3(6.,13.,7.))) * cos(dot(pos,vec3(-9.,-2.,8.)));
            float sand = 1. - smoothstep(.045,.19,level + grain*.021);
            float wet = 1. - smoothstep(.0,.055,level + grain*.009);
            vec3 tint = mix(vec3(1.06,1.00,.90),vec3(.62,.70,.76),wet);
            outgoingLight *= mix(vec3(1.),tint,sand*smoothstep(-.24,-.04,level));
            float wetGlint = smoothstep(0.92, 0.985, ndh) * wet;
            outgoingLight += uKeyColor * wetGlint * 0.46 * beams;
          }
        }
        outgoingLight = distanceWash(outgoingLight, pos);
      }
      #include <opaque_fragment>
    `).replace('#include <dithering_fragment>', `
      if (!uPaint) {
        vec3 nView = normalize(vNormal);
        vec3 vDir = normalize(vViewPosition);
        float rim = pow(1.0 - max(0.0, dot(nView, vDir)), 2.8);
        gl_FragColor.rgb += mix(uCoolColor, uRimColor, 0.48) * rim * uRimStrength * 0.55;
      }
      #include <dithering_fragment>
    `);
  };
  return material;
}
