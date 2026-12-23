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
  const size = 512;
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(seed);

  ctx.fillStyle = '#fcf6ef';
  ctx.fillRect(0, 0, size, size);

  // Soft watercolor warmth blooms for velvety plush depth
  for (let i = 0; i < 90; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 18 + rng() * 44;
    const warm = rng() > 0.5;
    const col = warm ? '255, 246, 236' : '246, 224, 218';
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, `rgba(${col}, 0.14)`);
    g.addColorStop(1, `rgba(${col}, 0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Delicate short directional plush-fur crayon strokes (soft painterly tactility)
  ctx.lineCap = 'round';
  for (let i = 0; i < 2400; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const len = 3 + rng() * 6;
    const ang = -Math.PI * 0.5 + (rng() - 0.5) * 0.55;
    const isBlush = rng() > 0.68;
    ctx.strokeStyle = isBlush
      ? `rgba(242, 206, 198, ${0.14 + rng() * 0.12})`
      : `rgba(255, 253, 249, ${0.22 + rng() * 0.18})`;
    ctx.lineWidth = 1.4 + rng() * 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Hand-painted Dusty Slate-Blue Starry Cape texture for 猪猪国王 (1024px artisan storybook edition!).
 */
export function createStarryCapeTexture() {
  const size = 1024;
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(314);

  // Dusty denim / slate-blue crayon base with subtle top-to-hem nocturnal twilight depth
  const bgGrad = ctx.createLinearGradient(0, 0, 0, size);
  bgGrad.addColorStop(0.0, '#627d96');
  bgGrad.addColorStop(0.55, '#536d86');
  bgGrad.addColorStop(1.0, '#445c75');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, size, size);

  // Soft vertical drapery fold shading
  for (let f = 0; f < 9; f++) {
    const fx = (f + 0.5) * (size / 9);
    const foldGrad = ctx.createLinearGradient(fx - 52, 0, fx + 52, 0);
    foldGrad.addColorStop(0, 'rgba(34, 48, 66, 0)');
    foldGrad.addColorStop(0.45, 'rgba(34, 48, 66, 0.13)');
    foldGrad.addColorStop(0.62, 'rgba(155, 184, 210, 0.10)');
    foldGrad.addColorStop(1, 'rgba(34, 48, 66, 0)');
    ctx.fillStyle = foldGrad;
    ctx.fillRect(fx - 52, 0, 104, size);
  }

  // Textured oil-pastel brush strokes across the cape fabric
  for (let i = 0; i < 6500; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 2.5 + rng() * 8;
    const light = rng() > 0.5;
    ctx.fillStyle = light ? 'rgba(138, 168, 194, 0.14)' : 'rgba(48, 68, 88, 0.16)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Delicate woven linen cross-grain
  ctx.strokeStyle = 'rgba(218, 232, 245, 0.045)';
  ctx.lineWidth = 1;
  for (let y = 0; y < size; y += 8) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  }

  // Delicate golden embroidered hem trim & stitching near bottom edge
  ctx.strokeStyle = 'rgba(242, 198, 98, 0.78)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(0, size - 34);
  ctx.lineTo(size, size - 34);
  ctx.stroke();

  ctx.setLineDash([12, 10]);
  ctx.strokeStyle = 'rgba(255, 234, 164, 0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, size - 52);
  ctx.lineTo(size, size - 52);
  ctx.stroke();
  ctx.setLineDash([]);

  // Helper to paint charming hand-drawn golden 5-point stars with soft warm glow
  function drawPastelStar(cx, cy, outerR, rot) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    const halo = ctx.createRadialGradient(0, 0, outerR * 0.2, 0, 0, outerR * 1.45);
    halo.addColorStop(0, 'rgba(255, 224, 134, 0.30)');
    halo.addColorStop(1, 'rgba(255, 224, 134, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, outerR * 1.45, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? outerR : outerR * 0.46;
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fillStyle = '#ebaf42';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#f8d67a';
    ctx.stroke();
    ctx.restore();
  }

  const stars = [
    [190, 620, 62, 0.18],
    [512, 520, 70, -0.14],
    [836, 650, 58, 0.25],
    [336, 825, 50, -0.22],
    [704, 815, 54, 0.12],
    [260, 320, 44, 0.3],
    [760, 340, 48, -0.28],
    [520, 220, 34, 0.08],
  ];
  for (const [x, y, r, rot] of stars) {
    drawPastelStar(x, y, r, rot);
  }

  // Tiny twinkling golden stardust specks & 4-point sparkles
  for (let i = 0; i < 65; i++) {
    const sx = rng() * size;
    const sy = 80 + rng() * (size - 160);
    const sr = 2.5 + rng() * 5.5;
    ctx.fillStyle = rng() > 0.35 ? 'rgba(255, 232, 152, 0.72)' : 'rgba(255, 248, 222, 0.85)';
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Hand-painted Deep Ink-Navy Pastel Haori Jacket texture for 猪猪将军 (512px woven indigo artisan edition!).
 */
export function createNavyHaoriTexture() {
  const size = 512;
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(512);

  const bgGrad = ctx.createLinearGradient(0, 0, 0, size);
  bgGrad.addColorStop(0.0, '#22354c');
  bgGrad.addColorStop(0.6, '#1a2a3e');
  bgGrad.addColorStop(1.0, '#142233');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, size, size);

  // Traditional woven slub fabric lines
  for (let y = 0; y < size; y += 5) {
    ctx.fillStyle = y % 10 === 0 ? 'rgba(84, 118, 154, 0.09)' : 'rgba(10, 18, 28, 0.14)';
    ctx.fillRect(0, y, size, 2);
  }

  // Oil-pastel charcoal-indigo brushstroke richness
  for (let i = 0; i < 4200; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 2 + rng() * 5;
    const pick = rng();
    ctx.fillStyle =
      pick > 0.72
        ? 'rgba(78, 110, 144, 0.20)'
        : pick > 0.35
          ? 'rgba(16, 26, 40, 0.24)'
          : 'rgba(156, 182, 206, 0.08)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle traditional golden-indigo seigaiha wave embroidery along the lower hem
  ctx.strokeStyle = 'rgba(222, 188, 110, 0.34)';
  ctx.lineWidth = 2;
  const waveY = size - 36;
  for (let x = -24; x <= size + 24; x += 48) {
    for (const rad of [12, 20, 28]) {
      ctx.beginPath();
      ctx.arc(x, waveY + 14, rad, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
    }
  }
  ctx.strokeStyle = 'rgba(232, 198, 120, 0.52)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, size - 16);
  ctx.lineTo(size, size - 16);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * 1/8: Hand-painted Studio Ghibli Warm Timber Plank Gouache (high-key neutral so any Wood_* hue shines!).
 */
export function createWoodPlankTexture(seed = 811) {
  const size = 512;
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(seed);

  ctx.fillStyle = '#f2ece2';
  ctx.fillRect(0, 0, size, size);

  const planks = 6;
  const ph = size / planks;
  for (let p = 0; p < planks; p++) {
    const y0 = p * ph;
    const tone = 236 + Math.floor((rng() - 0.5) * 18);
    ctx.fillStyle = `rgb(${tone}, ${tone - 5}, ${tone - 12})`;
    ctx.fillRect(0, y0, size, ph);

    // Organic horizontal wood grain waves
    for (let g = 0; g < 22; g++) {
      const gy = y0 + 3 + rng() * (ph - 6);
      const light = rng() > 0.45;
      ctx.strokeStyle = light ? 'rgba(255, 250, 240, 0.24)' : 'rgba(148, 124, 102, 0.18)';
      ctx.lineWidth = 1.2 + rng() * 2.4;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      const wave = (rng() - 0.5) * 6;
      ctx.bezierCurveTo(size * 0.33, gy + wave, size * 0.66, gy - wave, size, gy);
      ctx.stroke();
    }

    // Occasional soft storybook timber knot
    if (rng() > 0.35) {
      const kx = 48 + rng() * (size - 96);
      const ky = y0 + ph * (0.28 + rng() * 0.44);
      ctx.strokeStyle = 'rgba(136, 112, 92, 0.24)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(kx, ky, 14 + rng() * 10, 5 + rng() * 4, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Soft bevel highlight + seam line between planks
    ctx.fillStyle = 'rgba(255, 252, 244, 0.26)';
    ctx.fillRect(0, y0 + 2, size, 3);
    ctx.fillStyle = 'rgba(116, 94, 76, 0.30)';
    ctx.fillRect(0, y0, size, 2.5);

    // Subtle vertical end-joint staggered per plank
    const jx = ((p * 173 + 95) % (size - 60)) + 30;
    ctx.fillStyle = 'rgba(118, 96, 78, 0.24)';
    ctx.fillRect(jx, y0, 2.5, ph);
  }

  // Gouache stipple tooth
  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,253,246,0.14)' : 'rgba(145,126,108,0.09)';
    ctx.fillRect(rng() * size, rng() * size, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * 2/8: Hand-painted Studio Ghibli Tree Bark Gouache (vertical painterly ridges + subtle moss flecks).
 */
export function createTreeBarkTexture(seed = 822) {
  const size = 512;
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(seed);

  ctx.fillStyle = '#ece5dc';
  ctx.fillRect(0, 0, size, size);

  // Soft vertical gouache bark ridges & grooves
  for (let i = 0; i < 130; i++) {
    const x = rng() * size;
    const bw = 4 + rng() * 12;
    const light = rng() > 0.46;
    ctx.strokeStyle = light ? 'rgba(255, 250, 240, 0.28)' : 'rgba(112, 94, 82, 0.24)';
    ctx.lineWidth = bw;
    ctx.lineCap = 'round';
    ctx.beginPath();
    const y0 = rng() * size * 0.6;
    const len = 80 + rng() * 240;
    const bend = (rng() - 0.5) * 18;
    ctx.moveTo(x, y0);
    ctx.quadraticCurveTo(x + bend, y0 + len * 0.5, x - bend * 0.4, y0 + len);
    ctx.stroke();
  }

  // Crisp narrow dark bark fissures
  for (let i = 0; i < 65; i++) {
    const x = rng() * size;
    const y0 = rng() * size;
    const len = 45 + rng() * 140;
    ctx.strokeStyle = 'rgba(92, 74, 62, 0.26)';
    ctx.lineWidth = 1.6 + rng() * 1.8;
    ctx.beginPath();
    ctx.moveTo(x, y0);
    ctx.lineTo(x + (rng() - 0.5) * 8, y0 + len);
    ctx.stroke();
  }

  // Soft sunlit lichen / botanical flecks
  for (let i = 0; i < 42; i++) {
    const lx = rng() * size;
    const ly = rng() * size;
    const r = 4 + rng() * 10;
    const g = ctx.createRadialGradient(lx, ly, 1, lx, ly, r);
    g.addColorStop(0, 'rgba(218, 232, 198, 0.22)');
    g.addColorStop(1, 'rgba(218, 232, 198, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(lx, ly, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * 3/8: Hand-painted Scalloped Storybook Roof Shingles (Miyazaki cottage tile texture!).
 */
export function createRoofShingleTexture(seed = 833) {
  const size = 512;
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(seed);

  ctx.fillStyle = '#efe9e0';
  ctx.fillRect(0, 0, size, size);

  const rows = 8;
  const cols = 8;
  const rh = size / rows;
  const cw = size / cols;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cw * 0.5);
    const yTop = r * rh;
    for (let c = -1; c <= cols; c++) {
      const cx = c * cw + offset + cw * 0.5;
      const shade = 228 + Math.floor((rng() - 0.45) * 26);
      const warmShift = Math.floor((rng() - 0.5) * 10);

      // Soft cast shadow under scalloped shingle lip
      ctx.fillStyle = 'rgba(105, 86, 82, 0.26)';
      ctx.beginPath();
      ctx.arc(cx, yTop + rh * 0.62, cw * 0.52, 0, Math.PI);
      ctx.fill();

      // Painted tile body
      ctx.fillStyle = `rgb(${Math.min(255, shade + warmShift)}, ${Math.min(255, shade)}, ${Math.min(255, shade - 4)})`;
      ctx.beginPath();
      ctx.rect(cx - cw * 0.5, yTop, cw, rh * 0.58);
      ctx.arc(cx, yTop + rh * 0.56, cw * 0.5, 0, Math.PI);
      ctx.fill();

      // Sunlit top rim + painterly outline on shingle edge
      ctx.strokeStyle = 'rgba(255, 252, 244, 0.34)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, yTop + rh * 0.52, cw * 0.44, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(116, 94, 88, 0.24)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(cx, yTop + rh * 0.56, cw * 0.5, 0.05 * Math.PI, 0.95 * Math.PI);
      ctx.stroke();
    }
  }

  // Soft watercolor wash over tiles for cohesive hand-painted look
  for (let i = 0; i < 1200; i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,252,246,0.14)' : 'rgba(130,115,110,0.09)';
    ctx.fillRect(rng() * size, rng() * size, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * 4/8: Hand-painted Storybook Cobblestone & Dressed Masonry (soft cream mortar + warm/cool stone blocks).
 */
export function createStoneMasonryTexture(seed = 844) {
  const size = 512;
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(seed);

  // Soft warm mortar background
  ctx.fillStyle = '#d4cdc2';
  ctx.fillRect(0, 0, size, size);

  const rows = 6;
  const rh = size / rows;
  for (let r = 0; r < rows; r++) {
    const y = r * rh;
    let x = -(r % 2) * 44;
    while (x < size + 40) {
      const w = 72 + rng() * 48;
      const h = rh - 8;
      const tone = 226 + Math.floor((rng() - 0.45) * 26);
      const cool = rng() > 0.55 ? 4 : -4;

      // Soft rounded stone block
      const rad = 11;
      ctx.fillStyle = `rgb(${Math.min(255, tone - cool)}, ${Math.min(255, tone)}, ${Math.min(255, tone + cool)})`;
      ctx.beginPath();
      ctx.roundRect(x + 4, y + 4, w - 8, h, rad);
      ctx.fill();

      // Sunlit upper bevel highlight
      ctx.strokeStyle = 'rgba(255, 253, 246, 0.42)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(x + 12, y + 7);
      ctx.lineTo(x + w - 14, y + 7);
      ctx.stroke();

      // Grounded lower stone shadow
      ctx.strokeStyle = 'rgba(116, 108, 104, 0.28)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(x + 12, y + h + 2);
      ctx.lineTo(x + w - 14, y + h + 2);
      ctx.stroke();

      x += w;
    }
  }

  // Mineral gouache speckle
  for (let i = 0; i < 2000; i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,252,246,0.16)' : 'rgba(115,110,108,0.12)';
    ctx.fillRect(rng() * size, rng() * size, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * 5/8: Hand-painted Cottage Stucco / Limewash Plaster (warm Ghibli walls with gentle trowel patina).
 */
export function createPlasterStuccoTexture(seed = 855) {
  const size = 512;
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(seed);

  ctx.fillStyle = '#faf5eb';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 140; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 24 + rng() * 68;
    const warm = rng() > 0.42;
    const col = warm ? '255, 250, 238' : '226, 214, 198';
    const alpha = 0.08 + rng() * 0.09;
    const g = ctx.createRadialGradient(x, y, 4, x, y, r);
    g.addColorStop(0, `rgba(${col}, ${alpha})`);
    g.addColorStop(1, `rgba(${col}, 0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle curved plaster trowel arcs
  ctx.lineWidth = 2;
  for (let i = 0; i < 70; i++) {
    const x = rng() * size;
    const y = rng() * size;
    ctx.strokeStyle = rng() > 0.5 ? 'rgba(255,252,244,0.22)' : 'rgba(190,178,162,0.13)';
    ctx.beginPath();
    ctx.arc(x, y, 18 + rng() * 34, rng() * Math.PI, rng() * Math.PI + 1.4);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * 6/8: Hand-painted Woven Storybook Linen & Quilted Fabric (rugs, cushions, outfits, umbrellas).
 */
export function createWovenFabricTexture(seed = 866) {
  const size = 256;
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(seed);

  ctx.fillStyle = '#f6f1e8';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 6) {
    ctx.fillStyle = y % 12 === 0 ? 'rgba(255, 253, 248, 0.28)' : 'rgba(182, 168, 152, 0.14)';
    ctx.fillRect(0, y, size, 2.5);
  }
  for (let x = 0; x < size; x += 6) {
    ctx.fillStyle = x % 12 === 0 ? 'rgba(255, 253, 248, 0.22)' : 'rgba(182, 168, 152, 0.12)';
    ctx.fillRect(x, 0, 2.5, size);
  }
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,252,245,0.16)' : 'rgba(170,158,144,0.10)';
    ctx.fillRect(rng() * size, rng() * size, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * 7/8: Hand-burnished Artisan Brass / Steel Brushed Metal Texture (crowns, swords, astrolabe, clocks).
 */
export function createBrushedMetalTexture(seed = 877) {
  const size = 256;
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(seed);

  ctx.fillStyle = '#f2efe8';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 320; i++) {
    const y = rng() * size;
    ctx.fillStyle = rng() > 0.48 ? 'rgba(255, 253, 246, 0.30)' : 'rgba(155, 146, 134, 0.16)';
    ctx.fillRect(0, y, size, 1 + rng() * 2);
  }
  // Subtle diagonal specular band sheen
  const sheen = ctx.createLinearGradient(0, 0, size, size);
  sheen.addColorStop(0.0, 'rgba(255, 252, 242, 0.0)');
  sheen.addColorStop(0.42, 'rgba(255, 252, 242, 0.18)');
  sheen.addColorStop(0.55, 'rgba(255, 255, 250, 0.28)');
  sheen.addColorStop(0.72, 'rgba(255, 252, 242, 0.0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * 8/8: Hand-thrown Ceramic Glaze Texture (teacups, vases, glazed pottery).
 */
export function createCeramicGlazeTexture(seed = 888) {
  const size = 256;
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(seed);

  const g = ctx.createLinearGradient(0, 0, 0, size);
  g.addColorStop(0.0, '#fffdf8');
  g.addColorStop(0.6, '#f6f1e6');
  g.addColorStop(1.0, '#e8dfd0');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  // Subtle kiln stoneware speckles
  for (let i = 0; i < 240; i++) {
    ctx.fillStyle = rng() > 0.3 ? 'rgba(155, 134, 114, 0.18)' : 'rgba(255, 255, 255, 0.35)';
    ctx.beginPath();
    ctx.arc(rng() * size, rng() * size, 0.9 + rng() * 1.4, 0, Math.PI * 2);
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
 * + optional stylized anime specular glint (for brass crowns, swords, ceramic glaze, eyes!)
 * via `onBeforeCompile` so characters, trees, and architecture pop with studio-grade 三渲二 depth!
 */
function applyStorybookRim(material, rimColorHex = 0xfff5e0, rimStrength = 0.26, specStrength = 0.0) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uRimColor = { value: new THREE.Color(rimColorHex) };
    shader.uniforms.uRimStrength = { value: rimStrength };
    shader.uniforms.uSpecStrength = { value: specStrength };
    shader.fragmentShader =
      `uniform vec3 uRimColor;\nuniform float uRimStrength;\nuniform float uSpecStrength;\n` +
      shader.fragmentShader.replace(
        '#include <dithering_fragment>',
        `
        vec3 nView = normalize(vNormal);
        vec3 vDir = normalize(vViewPosition);
        float rim = pow(1.0 - max(0.0, dot(nView, vDir)), 2.5);
        gl_FragColor.rgb += uRimColor * rim * uRimStrength;
        if (uSpecStrength > 0.001) {
          vec3 keyDir = normalize(vec3(0.45, 0.72, 0.52));
          vec3 halfVec = normalize(keyDir + vDir);
          float spec = smoothstep(0.90, 0.96, max(0.0, dot(nView, halfVec)));
          gl_FragColor.rgb += vec3(1.0, 0.97, 0.88) * spec * uSpecStrength;
        }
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

  // Draw 4 delicate slender drooping willow twigs with staggered feathery sunlit leaves
  const stems = [
    { x: 20, sway: -5, col: '#77b862', leafCol: '#99d67a' },
    { x: 48, sway: 5, col: '#67a657', leafCol: '#87c96e' },
    { x: 78, sway: -4, col: '#74b362', leafCol: '#a6e086' },
    { x: 106, sway: 4, col: '#6aa858', leafCol: '#93d175' },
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
    // 8 dedicated hand-painted Ghibli architectural & craft gouache textures
    this.woodPlankMap = createWoodPlankTexture(811);
    this.treeBarkMap = createTreeBarkTexture(822);
    this.roofShingleMap = createRoofShingleTexture(833);
    this.stoneMasonryMap = createStoneMasonryTexture(844);
    this.plasterStuccoMap = createPlasterStuccoTexture(855);
    this.wovenFabricMap = createWovenFabricTexture(866);
    this.brushedMetalMap = createBrushedMetalTexture(877);
    this.ceramicGlazeMap = createCeramicGlazeTexture(888);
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
      specStrength = 0.0,
      unique = false,
    } = options;

    // Cache & share identical static materials across hundreds of trees/rocks/props (HUGE FPS boost!)
    const canCache = !unique && !emissive;
    const mapId = customMap ? customMap.uuid : useGrain ? (grainRepeat ? 'g2' : 'g1') : 'none';
    const cacheKey = canCache
      ? `${color}|${vertexColors ? 1 : 0}|${mapId}|${transparent ? opacity : 1}|${alphaTest}|${side}|${roughness}|${metalness}|${flatShading ? 1 : 0}|${rimStrength}|${rimColor}|${specStrength}`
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
    if (rimStrength > 0.001 || specStrength > 0.001) {
      applyStorybookRim(toonMat, rimColor, rimStrength, specStrength);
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
