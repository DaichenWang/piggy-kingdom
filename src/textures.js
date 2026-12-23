import * as THREE from '../vendor/three.module.min.js';

/**
 * Indie-Studio 3D-to-2D (三渲二) Storybook Pastel & Watercolor Texture + Shader System:
 * - Soft oil-pastel / gouache paper grain & painterly fur/fabric textures
 * - Custom Starry Slate-Blue Cape texture (Image 1) & Ink-Navy Haori texture (Image 2)
 * - Custom Cel + Warm-to-Cool Artistic Ramp + Soft Fresnel Rim Light shader (zero ugly contour bands!)
 * - Soft radial lantern / sun / moon glow sprites
 */

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Ultra-smooth indie-studio pastel 3-tone gradient map (silky transitions, NO harsh jagged stair-stepping!).
 */
export function createToonGradientMap() {
  const canvas = makeCanvas(256, 1);
  const ctx = canvas.getContext('2d');
  // Silky Brushland warm-cream highlight -> soft midtone -> cool watercolor lavender-slate shadow!
  const grad = ctx.createLinearGradient(0, 0, 256, 0);
  grad.addColorStop(0.0, '#858aa8');
  grad.addColorStop(0.24, '#9ea3bd');
  grad.addColorStop(0.38, '#c8c8d6');
  grad.addColorStop(0.56, '#e6e3e3');
  grad.addColorStop(0.74, '#f8f5ef');
  grad.addColorStop(0.90, '#ffffff');
  grad.addColorStop(1.0, '#ffffff');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 1);

  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  return tex;
}

/**
 * Delicate warm oil-pastel / watercolor paper grain (matches the soft creamy picture-book paper in Images 1 & 2!).
 */
export function createWatercolorGrainTexture(seed = 42, repeat = 6) {
  const size = 512;
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(seed);

  ctx.fillStyle = '#faf6f0';
  ctx.fillRect(0, 0, size, size);

  // Soft pastel cloud washes
  for (let i = 0; i < 160; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 20 + rng() * 54;
    const shade = Math.floor(236 + rng() * 19);
    const warm = Math.floor(shade - rng() * 6);
    const alpha = 0.04 + rng() * 0.07;

    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const cx = x + dx * size;
        const cy = y + dy * size;
        if (cx + r < 0 || cx - r > size || cy + r < 0 || cy - r > size) continue;
        const g = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
        g.addColorStop(0, `rgba(${shade}, ${warm}, ${warm - 4}, ${alpha})`);
        g.addColorStop(1, `rgba(${shade}, ${warm}, ${warm}, 0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Subtle pastel crayon tooth stipple
  for (let i = 0; i < 3600; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const light = rng() > 0.45;
    ctx.fillStyle = light ? 'rgba(255, 253, 248, 0.14)' : 'rgba(195, 184, 172, 0.09)';
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Hand-painted creamy-white plush piggy fur texture (subtle pastel crayon warmth matching Images 1 & 2!).
 */
export function createPiggyFurTexture(seed = 77) {
  const size = 256;
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(seed);

  ctx.fillStyle = '#fbf3eb';
  ctx.fillRect(0, 0, size, size);

  // Soft pastel blush & cream stipple dabs
  for (let i = 0; i < 1800; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 1.5 + rng() * 3.5;
    const isBlush = rng() > 0.65;
    ctx.fillStyle = isBlush
      ? `rgba(246, 214, 206, ${0.12 + rng() * 0.14})`
      : `rgba(255, 252, 248, ${0.18 + rng() * 0.18})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Hand-painted Dusty Slate-Blue Starry Cape texture for 猪猪国王 (faithfully matching Image 1!).
 */
export function createStarryCapeTexture() {
  const size = 512;
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(314);

  // Dusty denim / slate-blue crayon base (#566f87)
  ctx.fillStyle = '#58728a';
  ctx.fillRect(0, 0, size, size);

  // Textured oil-pastel brush strokes across the cape fabric
  for (let i = 0; i < 2800; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 2 + rng() * 6;
    const light = rng() > 0.5;
    ctx.fillStyle = light ? 'rgba(132, 160, 184, 0.16)' : 'rgba(56, 78, 98, 0.18)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Helper to paint charming hand-drawn golden 5-point stars (matching Image 1!)
  function drawPastelStar(cx, cy, outerR, rot) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? outerR : outerR * 0.46;
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fillStyle = '#e5a93e';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#f2c766';
    ctx.stroke();
    ctx.restore();
  }

  const stars = [
    [95, 310, 32, 0.18],
    [256, 260, 36, -0.14],
    [418, 325, 30, 0.25],
    [168, 420, 26, -0.22],
    [352, 415, 28, 0.12],
    [130, 160, 22, 0.3],
    [380, 170, 24, -0.28],
  ];
  for (const [x, y, r, rot] of stars) {
    drawPastelStar(x, y, r, rot);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Hand-painted Deep Ink-Navy Pastel Haori Jacket texture for 猪猪将军 (matching Image 2!).
 */
export function createNavyHaoriTexture() {
  const size = 256;
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(512);

  ctx.fillStyle = '#1b2b3e';
  ctx.fillRect(0, 0, size, size);

  // Oil-pastel charcoal-indigo woven texture grain
  for (let i = 0; i < 2400; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 1.5 + rng() * 3.8;
    const pick = rng();
    ctx.fillStyle =
      pick > 0.72
        ? 'rgba(72, 102, 134, 0.22)'
        : pick > 0.35
          ? 'rgba(18, 28, 42, 0.28)'
          : 'rgba(150, 175, 198, 0.08)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Soft radial glow sprite texture for lanterns, sun, moon, and fireflies.
 */
export function createGlowSpriteTexture(innerColor = '#fff9df', midColor = '#ffcb6b', outerColor = '#ff8c38') {
  const size = 128;
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const grad = ctx.createRadialGradient(cx, cx, 2, cx, cx, cx);
  grad.addColorStop(0.0, innerColor);
  grad.addColorStop(0.24, midColor);
  grad.addColorStop(0.58, outerColor + '66');
  grad.addColorStop(1.0, outerColor + '00');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Hand-painted luminous Storybook Crescent Moon sprite texture with dreamy golden-silver halo!
 */
export function createCrescentMoonTexture() {
  const size = 256;
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  // Soft outer moonlight bloom
  const aura = ctx.createRadialGradient(cx, cy, 18, cx, cy, cx);
  aura.addColorStop(0.0, 'rgba(255, 246, 206, 0.72)');
  aura.addColorStop(0.35, 'rgba(216, 232, 255, 0.34)');
  aura.addColorStop(0.70, 'rgba(130, 172, 245, 0.10)');
  aura.addColorStop(1.0, 'rgba(130, 172, 245, 0.0)');
  ctx.fillStyle = aura;
  ctx.fillRect(0, 0, size, size);

  // Draw crisp glowing crescent using an offscreen mask canvas
  const mask = makeCanvas(size, size);
  const mctx = mask.getContext('2d');
  mctx.fillStyle = '#fff6cf';
  mctx.beginPath();
  mctx.arc(cx, cy, 52, 0, Math.PI * 2);
  mctx.fill();

  mctx.globalCompositeOperation = 'destination-out';
  mctx.beginPath();
  mctx.arc(cx + 22, cy - 14, 44, 0, Math.PI * 2);
  mctx.fill();

  ctx.drawImage(mask, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Soft hand-painted watercolor brushstroke foliage texture (replaces blocky flat-shaded look
 * with pillowy *The Little Prince* / Ghibli gouache brush dabs!).
 */
export function createFoliageWatercolorTexture(seed = 202) {
  const size = 256;
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(seed);

  ctx.fillStyle = '#f6f5ee';
  ctx.fillRect(0, 0, size, size);

  // Soft overlapping painterly leaf-dab clouds
  for (let i = 0; i < 240; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 10 + rng() * 24;
    const light = rng() > 0.45;
    const col = light ? '255, 253, 238' : '198, 212, 194';
    const alpha = 0.14 + rng() * 0.14;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const cx = x + dx * size;
        const cy = y + dy * size;
        if (cx + r < 0 || cx - r > size || cy + r < 0 || cy - r > size) continue;
        const g = ctx.createRadialGradient(cx, cy, r * 0.15, cx, cy, r);
        g.addColorStop(0, `rgba(${col}, ${alpha})`);
        g.addColorStop(1, `rgba(${col}, 0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Fine warm pastel tooth speckles
  for (let i = 0; i < 1200; i++) {
    const x = rng() * size;
    const y = rng() * size;
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,252,242,0.18)' : 'rgba(175,180,168,0.10)';
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Hand-painted Golden 5-Point Paper Star sprite for *The Little Prince* starry sky!
 */
export function createGoldenStarSpriteTexture() {
  const size = 128;
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  const halo = ctx.createRadialGradient(cx, cy, 4, cx, cy, cx);
  halo.addColorStop(0.0, 'rgba(255, 240, 175, 0.85)');
  halo.addColorStop(0.45, 'rgba(255, 206, 102, 0.28)');
  halo.addColorStop(1.0, 'rgba(255, 190, 80, 0.0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 28 : 12;
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    if (i === 0) ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    else ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fillStyle = '#ffe999';
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Enhances a MeshToonMaterial with an indie-studio soft pastel Fresnel Rim Light
 * via `onBeforeCompile` so characters, trees, and hills pop with studio-grade 三渲二 depth!
 */
function applyStorybookRim(material, rimColorHex = 0xfff5e0, rimStrength = 0.26) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uRimColor = { value: new THREE.Color(rimColorHex) };
    shader.uniforms.uRimStrength = { value: rimStrength };
    shader.fragmentShader =
      `uniform vec3 uRimColor;\nuniform float uRimStrength;\n` +
      shader.fragmentShader.replace(
        '#include <dithering_fragment>',
        `
        vec3 nView = normalize(vNormal);
        vec3 vDir = normalize(vViewPosition);
        float rim = pow(1.0 - max(0.0, dot(nView, vDir)), 2.6);
        gl_FragColor.rgb += uRimColor * rim * uRimStrength;
        #include <dithering_fragment>
        `
      );
  };
  return material;
}

/**
 * Hand-painted delicate Spring Weeping Willow Leaf-Spray alpha texture ("二月春风似剪刀")!
 * Renders individual tapered spring-green willow leaves cascading along slender drooping stems
 * instead of solid block cylinders!
 */
export function createWillowFrondTexture() {
  const w = 128;
  const h = 256;
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  // Draw 3 delicate slender drooping willow twigs with staggered feathery pointed leaves
  const stems = [
    { x: 30, sway: -6, col: '#79b864', leafCol: '#9ad47b' },
    { x: 64, sway: 4, col: '#69a659', leafCol: '#88c76f' },
    { x: 98, sway: -5, col: '#77b364', leafCol: '#a7de87' },
  ];

  for (const st of stems) {
    ctx.strokeStyle = st.col;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(st.x, 4);
    ctx.quadraticCurveTo(st.x + st.sway, h * 0.5, st.x - st.sway * 0.5, h - 10);
    ctx.stroke();

    // Alternating slender willow leaves ("剪刀裁出的细叶")
    for (let i = 0; i < 14; i++) {
      const t = (i + 0.5) / 14;
      const ly = 12 + t * (h - 26);
      const lx = st.x + Math.sin(t * Math.PI) * st.sway * 0.6;
      const side = i % 2 === 0 ? 1 : -1;
      const leafLen = (15 + (1 - Math.abs(t - 0.45)) * 10);
      const leafW = 3.8 + (i % 3) * 0.6;

      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(side * (0.48 + (i % 3) * 0.08));
      ctx.fillStyle = i % 3 === 0 ? '#b3e593' : st.leafCol;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(side * leafW, leafLen * 0.45, 0, leafLen);
      ctx.quadraticCurveTo(-side * leafW, leafLen * 0.45, 0, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Hand-painted feathery Alpine Pine Bough Fan alpha texture (watercolor needle clusters,
 * optional soft alpine frost/snow dusting on upper tips — zero blocky flat cones!).
 */
export function createPineBoughTexture(snowy = false) {
  const w = 192;
  const h = 192;
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, w, h);
  const rng = mulberry32(snowy ? 707 : 303);

  const cx = w * 0.5;
  const cy = h * 0.88;

  // Woody central twig
  ctx.strokeStyle = '#5c4033';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx, h - 4);
  ctx.lineTo(cx, 32);
  ctx.stroke();

  // Radiating feathery pine needle fans
  const cols = snowy
    ? ['#477070', '#588785', '#6fa39e', '#dcebf5', '#f5fbff']
    : ['#3c6e54', '#4a8564', '#5c9c73', '#73b584', '#89c794'];

  for (let i = 0; i < 120; i++) {
    const t = i / 120;
    const baseY = h * 0.86 - t * (h * 0.70);
    const spread = (1.0 - t * 0.72) * 72 + 12;
    const side = i % 2 === 0 ? 1 : -1;
    const angle = -Math.PI * 0.5 + side * (0.28 + rng() * 0.88);
    const len = 18 + rng() * spread * 0.55;
    const ex = cx + Math.cos(angle) * len;
    const ey = baseY + Math.sin(angle) * len * 0.78;

    const colIdx = snowy && rng() > 0.56 ? (rng() > 0.45 ? 4 : 3) : Math.min(cols.length - 1, Math.floor(t * 3 + rng() * 2));
    ctx.strokeStyle = cols[colIdx];
    ctx.lineWidth = 3.2 + rng() * 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx + side * rng() * 8, baseY);
    ctx.lineTo(ex, ey);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Hand-painted Gouache Grass Brushstroke alpha texture for Blender-sculpted grass tufts!
 * Replaces razor-sharp plastic triangle edges with soft dry-brush painterly strokes,
 * subtle botanical vertical fiber streaks & warm watercolor paper tooth!
 */
export function createPainterlyGrassBladeTexture() {
  const w = 128;
  const h = 256;
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(4141);
  ctx.clearRect(0, 0, w, h);

  // Draw soft organic rounded-tip painter's stroke silhouette (UV v=0 is bottom of canvas, v=1 is top!)
  // Note: Three.js Texture flipY=true maps canvas bottom (y=h) to v=0 and canvas top (y=0) to v=1!
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(w * 0.12, h);
  ctx.bezierCurveTo(w * 0.04, h * 0.66, w * 0.14, h * 0.24, w * 0.50, h * 0.03);
  ctx.bezierCurveTo(w * 0.86, h * 0.24, w * 0.96, h * 0.66, w * 0.88, h);
  ctx.closePath();
  ctx.clip();

  // Warm matte gouache base gradient (neutral light cream-white so vertex/shader colors multiply cleanly!)
  const baseGrad = ctx.createLinearGradient(0, h, 0, 0);
  baseGrad.addColorStop(0.0, '#d8dfd0');
  baseGrad.addColorStop(0.45, '#f0f4e6');
  baseGrad.addColorStop(1.0, '#fffdf2');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  // Delicate vertical gouache dry-brush streaks (gives unmistakable hand-painted tactile brush texture!)
  for (let i = 0; i < 36; i++) {
    const x = w * 0.10 + rng() * w * 0.80;
    const bw = 2 + rng() * 5;
    const light = rng() > 0.45;
    ctx.fillStyle = light ? 'rgba(255, 254, 244, 0.22)' : 'rgba(155, 172, 146, 0.18)';
    ctx.fillRect(x, rng() * h * 0.35, bw, h * (0.45 + rng() * 0.55));
  }

  // Soft sunlit botanical center midrib highlight
  const midGrad = ctx.createLinearGradient(w * 0.42, 0, w * 0.58, 0);
  midGrad.addColorStop(0, 'rgba(255,255,245,0)');
  midGrad.addColorStop(0.5, 'rgba(255,255,242,0.28)');
  midGrad.addColorStop(1, 'rgba(255,255,245,0)');
  ctx.fillStyle = midGrad;
  ctx.fillRect(w * 0.40, h * 0.10, w * 0.20, h * 0.85);

  // Subtle watercolor paper grain specks
  for (let i = 0; i < 280; i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,252,240,0.16)' : 'rgba(140,152,135,0.12)';
    ctx.fillRect(rng() * w, rng() * h, 2, 2);
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export class StyleManager {
  constructor() {
    this.mode = 'storybook';
    this.gradientMap = createToonGradientMap();
    this.grainMap = createWatercolorGrainTexture(42, 7);
    this.smallGrainMap = createWatercolorGrainTexture(99, 2);
    this.piggyFurMap = createPiggyFurTexture(77);
    this.starryCapeMap = createStarryCapeTexture();
    this.navyHaoriMap = createNavyHaoriTexture();
    this.foliageMap = createFoliageWatercolorTexture(202);
    this.willowFrondMap = createWillowFrondTexture();
    this.pineBoughMap = createPineBoughTexture(false);
    this.snowPineBoughMap = createPineBoughTexture(true);
    this.matCache = new Map();
    this.entries = [];
  }

  createMaterial(options = {}) {
    const {
      color = 0xffffff,
      vertexColors = false,
      useGrain = true,
      grainRepeat = null,
      customMap = null,
      emissive = 0x000000,
      emissiveIntensity = 0,
      transparent = false,
      opacity = 1,
      alphaTest = 0,
      side = THREE.FrontSide,
      roughness = 0.88,
      metalness = 0.04,
      flatShading = false,
      rimStrength = 0.24,
      rimColor = 0xfff6e5,
      unique = false,
    } = options;

    // Cache & share identical static materials across hundreds of trees/rocks/props (HUGE FPS boost!)
    const canCache = !unique && !emissive && !vertexColors && !customMap;
    const cacheKey = canCache
      ? `${color}|${useGrain ? (grainRepeat ? 2 : 1) : 0}|${transparent ? opacity : 1}|${alphaTest}|${side}|${roughness}|${metalness}|${flatShading ? 1 : 0}|${rimStrength}|${rimColor}`
      : null;
    if (cacheKey && this.matCache.has(cacheKey)) {
      return this.matCache.get(cacheKey);
    }

    let map = customMap || null;
    if (!map && useGrain) {
      map = grainRepeat ? this.grainMap : this.smallGrainMap;
    }

    const toonMat = new THREE.MeshToonMaterial({
      color,
      vertexColors,
      map,
      gradientMap: this.gradientMap,
      emissive,
      emissiveIntensity,
      transparent,
      opacity,
      alphaTest,
      side,
    });
    if (rimStrength > 0.001) {
      applyStorybookRim(toonMat, rimColor, rimStrength);
    }

    const stdMat = new THREE.MeshStandardMaterial({
      color,
      vertexColors,
      map: customMap || null,
      emissive,
      emissiveIntensity,
      transparent,
      opacity,
      alphaTest,
      side,
      roughness,
      metalness,
      flatShading,
    });

    const pair = { toonMat, stdMat };
    if (cacheKey) this.matCache.set(cacheKey, pair);
    return pair;
  }

  makeMesh(geometry, matOptions = {}, outlineOptions = null) {
    const { toonMat, stdMat } = this.createMaterial(matOptions);
    const mesh = new THREE.Mesh(geometry, this.mode === 'storybook' ? toonMat : stdMat);
    mesh.castShadow = matOptions.castShadow !== false;
    mesh.receiveShadow = matOptions.receiveShadow !== false;

    let outlineMesh = null;
    // Brushland aesthetic: NO hard outlines on world scenery (trees/houses/bridges/rocks)!
    // Only keep ultra-delicate storybook outlines where explicitly marked `keepOutline: true` (characters).
    if (outlineOptions && outlineOptions.keepOutline) {
      const thickness = outlineOptions.thickness ?? 0.026;
      const outlineColor = outlineOptions.color || 0x5c4a45;
      const outlineMat = new THREE.MeshBasicMaterial({
        color: outlineColor,
        side: THREE.BackSide,
      });
      outlineMesh = new THREE.Mesh(geometry, outlineMat);
      outlineMesh.scale.setScalar(1 + thickness);
      outlineMesh.visible = this.mode === 'storybook';
      outlineMesh.castShadow = false;
      outlineMesh.receiveShadow = false;
      mesh.add(outlineMesh);
    }

    this.entries.push({ mesh, toonMat, stdMat, outlineMesh });
    return mesh;
  }

  registerMesh(mesh, toonMat, stdMat, outlineMesh = null) {
    mesh.material = this.mode === 'storybook' ? toonMat : stdMat;
    if (outlineMesh) outlineMesh.visible = this.mode === 'storybook';
    const entry = { mesh, toonMat, stdMat, outlineMesh, origToonMap: toonMat.map, origStdMap: stdMat.map };
    mesh.userData.__styleEntry = entry;
    this.entries.push(entry);
  }

  /**
   * Dynamically recolors a character/outfit mesh across BOTH Storybook & 3D modes (for the Eggy-Party Wardrobe!).
   * When `stripPatternMap` is true, switches custom cloth maps (e.g. starry cape / navy haori) to clean grain/solid tint
   * or restores the original hand-painted pattern when `hex === null`.
   */
  tintMesh(mesh, hex, stripPatternMap = false) {
    const entry = mesh && mesh.userData && mesh.userData.__styleEntry;
    if (!entry) return;
    if (hex === null || hex === undefined) {
      entry.toonMat.map = entry.origToonMap;
      entry.stdMat.map = entry.origStdMap;
      entry.toonMat.color.setHex(mesh.userData.__origColorHex ?? 0xffffff);
      entry.stdMat.color.setHex(mesh.userData.__origColorHex ?? 0xffffff);
    } else {
      if (stripPatternMap) {
        entry.toonMat.map = this.smallGrainMap;
        entry.stdMat.map = null;
      } else {
        entry.toonMat.map = entry.origToonMap;
        entry.stdMat.map = entry.origStdMap;
      }
      entry.toonMat.color.setHex(hex);
      entry.stdMat.color.setHex(hex);
    }
    entry.toonMat.needsUpdate = true;
    entry.stdMat.needsUpdate = true;
  }

  unregisterSubtree(rootObj) {
    if (!rootObj) return;
    const toRemove = new Set();
    rootObj.traverse((o) => {
      if (o.userData && o.userData.__styleEntry) toRemove.add(o.userData.__styleEntry);
    });
    if (toRemove.size > 0) {
      this.entries = this.entries.filter((e) => !toRemove.has(e));
    }
  }

  setMode(mode) {
    this.mode = mode;
    const isStory = mode === 'storybook';
    for (const e of this.entries) {
      e.mesh.material = isStory ? e.toonMat : e.stdMat;
      if (e.outlineMesh) e.outlineMesh.visible = isStory;
    }
  }
}
