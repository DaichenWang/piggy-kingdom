import * as THREE from '../vendor/three.module.min.js';

// Shared by the toon, water, sky and instanced meadow shaders. All colours
// are linear until the last output transform. No extra passes or render targets.
export const wash = {
  uPaint: { value: true },
  uCloudTime: { value: 0 },
  uRain: { value: 0 },
  uMist: { value: new THREE.Color() },
  uKey: { value: new THREE.Vector3() },
  uKeyColor: { value: new THREE.Color() },
  uFootA: { value: new THREE.Vector3() },
  uFootB: { value: new THREE.Vector3() },
};

const rainSky = new THREE.Color('#adc8d5');
const rainLight = new THREE.Color('#e1f3ff');
const up = new THREE.Vector3(0, 1, 0);

export function updateWash(enabled, time, rain, sun, hemi, rim, camera, queen, general, airborne) {
  wash.uPaint.value = enabled;
  rim.intensity = enabled ? 0 : 0.36;
  hemi.position.copy(up);
  if (!enabled) return;
  // Local sky on a spherical world. Keep the full-planet view softly lit.
  hemi.position.copy(camera.position).normalize();
  hemi.color.lerp(rainSky, rain * 0.42);
  hemi.intensity *= 1.18 + rain * 0.29;
  sun.intensity *= 1 - rain * 0.78;
  sun.color.lerp(rainLight, rain * 0.82);
  wash.uKey.value.copy(sun.position).normalize();
  wash.uKeyColor.value.copy(sun.color).multiplyScalar(sun.intensity);
  wash.uCloudTime.value = time;
  wash.uRain.value = rain;
  // Distance to each root naturally fades contact on jumps.
  wash.uFootA.value.copy(queen.position);
  wash.uFootB.value.copy(general.position);
  if (airborne) {
    wash.uFootA.value.setScalar(0);
    wash.uFootB.value.setScalar(0);
  }
}

export const washGLSL = `
  uniform bool uPaint;
  uniform float uCloudTime, uRain;
  uniform vec3 uMist, uKey, uKeyColor, uFootA, uFootB;

  // Drift in world space, so the broken light stays put as the camera orbits.
  float sunlight(vec3 p) {
    vec2 q = vec2(dot(p, vec3(.29,.13,.09)), dot(p,vec3(-.11,.22,.32)));
    q += uCloudTime * vec2(.078,-.032);
    float field = sin(q.x + .68*sin(q.y)) + .62*cos(q.y + .45*q.x)
                + .18*sin(2.4*q.y - q.x);
    return 1.0 - .67 * smoothstep(.67,1.02,field);
  }
  float contact(vec3 p) {
    vec3 a = p-uFootA, b = p-uFootB;
    return .49 + .51*smoothstep(.0,.64,min(dot(a,a),dot(b,b)));
  }
  vec3 distanceWash(vec3 c, vec3 p) {
    float d = distance(p,cameraPosition);
    float local = 1.0 - smoothstep(44.,72.,length(cameraPosition));
    float veil = smoothstep(10.,49.,d) * (.33 + .35*uRain) * local;
    return mix(c,uMist,veil);
  }
`;

// Three r170 reads only gradientMap.r. Use separate RGB bands for the
// print-like light break, while retaining Three's shadow and point-light loop.
export function installWash(material, { rimColor = 0xfff5e0, rimStrength = 0, specStrength = 0, ground = false, waterRadius = 0, foliage = false } = {}) {
  material.customProgramCacheKey = () => 'piggy_wash_v1';
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, wash, {
      uRimColor: { value: new THREE.Color(rimColor) },
      uRimStrength: { value: rimStrength },
      uSpecStrength: { value: specStrength },
      uGround: { value: ground },
      uBankRadius: { value: waterRadius },
      uFoliage: { value: foliage },
    });
    shader.fragmentShader = washGLSL + `
      uniform vec3 uRimColor;
      uniform float uRimStrength, uSpecStrength;
      uniform bool uGround, uFoliage;
      uniform float uBankRadius;
    ` + shader.fragmentShader.replace('#include <gradientmap_pars_fragment>', `
      uniform sampler2D gradientMap;
      vec3 getGradientIrradiance(vec3 n, vec3 l) {
        float x = dot(n,l);
        if (!uPaint) return vec3(texture2D(gradientMap,vec2(.5*x+.5,0.)).r);
        float w = min(.15, .034 + fwidth(x)*.55);
        vec3 mid = mix(vec3(.04,.067,.14),vec3(.60,.58,.52),smoothstep(.06-w,.06+w,x));
        return mix(mid,vec3(1.22,1.17,1.02),smoothstep(.52-w,.52+w,x));
      }
    `).replace('#include <opaque_fragment>', `
      if (uPaint) {
        vec3 pos = cameraPosition - vViewPosition * mat3(viewMatrix);
        vec3 eye = normalize(vViewPosition);
        vec3 light = mat3(viewMatrix)*uKey;
        float ndl = dot(normal,light);
        float edge = 1.0 - clamp(dot(normal,eye),0.,1.);
        float rim = smoothstep(.48,.90,edge)*smoothstep(-.12,.48,ndl);
        float glint = smoothstep(.94,.99,dot(normal,normalize(light+eye)));
        float beams = sunlight(pos);
        vec3 accent = uKeyColor*(uRimColor*rim*uRimStrength*.68 + glint*uSpecStrength*.5);
        if (uFoliage) {
          float backlit = smoothstep(.1,.9,-dot(eye,light));
          accent += uKeyColor * diffuseColor.rgb * backlit * (.11 + .37*edge);
        }
        vec3 bounce = reflectedLight.indirectDiffuse * vec3(1.23,1.09,1.18);
        bounce += vec3(.006,.008,.017) * (1.0 - .55*max(ndl,0.));
        outgoingLight = bounce + totalEmissiveRadiance
                      + (reflectedLight.directDiffuse + accent)*beams;
        if (uGround) {
          outgoingLight *= contact(pos);
          // Keep a wet ochre band narrower than a terrain triangle.
          float level = length(pos) - uBankRadius;
          if (abs(level) < .28) {
            float grain = sin(dot(pos,vec3(6.,13.,7.))) * cos(dot(pos,vec3(-9.,-2.,8.)));
            float sand = 1. - smoothstep(.045,.19,level + grain*.021);
            float wet = 1. - smoothstep(.0,.055,level + grain*.009);
            vec3 tint = mix(vec3(1.08,1.01,.89),vec3(.63,.74,.75),wet);
            outgoingLight *= mix(vec3(1.),tint,sand*smoothstep(-.24,-.04,level));
          }
        }
        outgoingLight = distanceWash(outgoingLight,pos);
      }
      #include <opaque_fragment>
    `).replace('#include <dithering_fragment>', `
      if (!uPaint) {
        vec3 nView = normalize(vNormal);
        vec3 vDir = normalize(vViewPosition);
        float rim = pow(1.0 - max(0.0, dot(nView, vDir)), 2.5);
        gl_FragColor.rgb += uRimColor * rim * uRimStrength;
        if (uSpecStrength > 0.001) {
          vec3 halfVec = normalize(normalize(vec3(0.45, 0.72, 0.52)) + vDir);
          float spec = smoothstep(0.90, 0.96, max(0.0, dot(nView, halfVec)));
          gl_FragColor.rgb += vec3(1.0, 0.97, 0.88) * spec * uSpecStrength;
        }
      }
      #include <dithering_fragment>
    `);
  };
  return material;
}
