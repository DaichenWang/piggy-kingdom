import * as THREE from '../vendor/three.module.min.js';

const _sunWorld = new THREE.Vector3();
const _camFwd = new THREE.Vector3();
const _ndc = new THREE.Vector3();

const SEASON_FILTERS = [
  { id: 'natural',   name: '原色绘本', css: 'none' },
  { id: 'golden',    name: '季节暖金', css: 'contrast(1.03) saturate(1.06) sepia(0.14) hue-rotate(-6deg) brightness(1.03)' },
  { id: 'woodblock', name: '浮世青岚', css: 'contrast(1.07) saturate(0.92) hue-rotate(8deg) brightness(1.01)' },
  { id: 'dusk',      name: '暮紫余晖', css: 'contrast(1.05) saturate(1.04) sepia(0.16) hue-rotate(-20deg) brightness(0.99)' },
  { id: 'analog',    name: '旧日胶片', css: 'contrast(0.98) saturate(0.84) sepia(0.24) brightness(1.02)' },
];

const FOCAL_PRESETS = [
  { mm: 35, fov: 50 },
  { mm: 50, fov: 36 },
  { mm: 85, fov: 23 },
];

/**
 * *SEASON: A letter to the future* Virtual Camera & Analog Film Viewfinder System:
 * - Warm golden-hour organic sun halation & subtle dusty-rose lens bloom (zero sci-fi blue glare!)
 * - Dynamic FOV breathing (sprint/flight/takeoff/check-in closeups + manual 35mm/50mm/85mm zoom)
 * - Analog Viewfinder Mode (C key or top-dock 📷 button): hides HUD clutter, live 5-film color grading,
 *   rule-of-thirds frame, shutter flash + Polaroid Postcard snapshot capture & download!
 */
export function createCameraOptics(cfg = {}) {
  const { renderer = null, audio = null } = cfg;
  let activeRenderFn = cfg.renderNow || null;
  let activeCaptionFn = cfg.getCaption || (() => '猪猪国 · 小王子童话星球');

  // 1. Lightweight GPU-only optical sun halation & cutscene cinema bars
  const layer = document.createElement('div');
  layer.id = 'cam-optics';
  layer.setAttribute('aria-hidden', 'true');
  layer.innerHTML = `
    <div class="cam-flare-bloom"></div>
    <div class="cam-flare-veil"></div>
    <div class="cam-flare-ghost g1"></div>
    <div class="cam-flare-ghost g2"></div>
    <div class="cam-bar top"></div>
    <div class="cam-bar bot"></div>
    <div class="cam-flash"></div>
  `;
  document.body.appendChild(layer);

  // 2. SEASON-inspired Analog Film Viewfinder UI (hidden unless toggled via C or 📷)
  const finder = document.createElement('section');
  finder.id = 'season-cam';
  finder.inert=true;
  finder.setAttribute('aria-hidden', 'true');
  finder.innerHTML = `
    <div class="sc-frame">
      <div class="sc-grid"></div>
      <div class="sc-cross"></div>
      <div class="sc-corner tl"></div><div class="sc-corner tr"></div>
      <div class="sc-corner bl"></div><div class="sc-corner br"></div>
      <div class="sc-meta-top">
        <span class="sc-tag">SEASON · 季节胶片相机</span>
        <span class="sc-loc"></span>
        <button type="button" class="sc-close" title="退出取景 (C / Esc)">✕</button>
      </div>
      <div class="sc-controls">
        <div class="sc-pills sc-focals">
          ${FOCAL_PRESETS.map((f, i) => `<button type="button" class="sc-pill${i === 1 ? ' active' : ''}" data-mm="${f.mm}">${f.mm}mm</button>`).join('')}
        </div>
        <button type="button" class="sc-shutter" title="拍摄季节明信片 (Space)">
          <span class="sc-shutter-dot"></span>
          <span>拍摄明信片</span>
        </button>
        <div class="sc-pills sc-filters">
          ${SEASON_FILTERS.map((fl, i) => `<button type="button" class="sc-pill${i === 0 ? ' active' : ''}" data-filter="${fl.id}">${fl.name}</button>`).join('')}
        </div>
      </div>
    </div>
    <div class="sc-polaroid" aria-hidden="true">
      <img alt="季节明信片" />
      <div class="sc-pol-cap"></div>
      <div class="sc-pol-actions">
        <a class="sc-pol-save" download="piggy-season-postcard.png">保存明信片</a>
        <button type="button" class="sc-pol-hide">收起</button>
      </div>
    </div>
  `;
  document.body.appendChild(finder);

  const elBloom = layer.querySelector('.cam-flare-bloom');
  const elVeil = layer.querySelector('.cam-flare-veil');
  const elG1 = layer.querySelector('.cam-flare-ghost.g1');
  const elG2 = layer.querySelector('.cam-flare-ghost.g2');
  const elFlash = layer.querySelector('.cam-flash');
  const elLoc = finder.querySelector('.sc-loc');
  const elPol = finder.querySelector('.sc-polaroid');
  const elPolImg = elPol.querySelector('img');
  const elPolCap = elPol.querySelector('.sc-pol-cap');
  const elPolSave = elPol.querySelector('.sc-pol-save');

  let curFov = 46;
  let flareOpacity = 0;
  let shakeAmp = 0;
  let shakePhase = 0;
  let letterboxOn = false;
  let photoMode = false;
  let activeFocal = FOCAL_PRESETS[1];
  let activeFilter = SEASON_FILTERS[0];

  function applyCanvasFilter() {
    const canvas = renderer && renderer.domElement;
    if (!canvas) return;
    canvas.style.filter = activeFilter.css === 'none' ? '' : activeFilter.css;
  }

  function setPhotoMode(on) {
    photoMode = Boolean(on);
    document.body.classList.toggle('season-cam-open', photoMode);
    finder.classList.toggle('open', photoMode);
    finder.inert=!photoMode;
    finder.setAttribute('aria-hidden', String(!photoMode));
    if (photoMode) {
      elLoc.textContent = activeCaptionFn();
      audio?.playSoftClick?.();
    } else {
      elPol.classList.remove('visible');
    }
  }

  function snapPostcard() {
    const canvas = renderer && renderer.domElement;
    if (!canvas) return;
    if (activeRenderFn) activeRenderFn();
    audio?.playSoftClick?.();

    // Brief organic warm shutter flash
    elFlash.classList.remove('pop');
    void elFlash.offsetWidth;
    elFlash.classList.add('pop');

    // Compose archival cream Polaroid postcard with active SEASON film grade
    const pw = 1200;
    const imgW = pw - 88;
    const imgH = Math.round((imgW * canvas.height) / Math.max(1, canvas.width));
    const ph = imgH + 176;
    const out = document.createElement('canvas');
    out.width = pw;
    out.height = ph;
    const ctx = out.getContext('2d');

    ctx.fillStyle = '#faf3e4';
    ctx.fillRect(0, 0, pw, ph);
    ctx.strokeStyle = '#e5d8be';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, pw - 4, ph - 4);

    ctx.save();
    if (activeFilter.css !== 'none') ctx.filter = activeFilter.css;
    ctx.drawImage(canvas, 44, 44, imgW, imgH);
    ctx.restore();

    // Subtle film inner border
    ctx.strokeStyle = 'rgba(54, 46, 40, 0.14)';
    ctx.lineWidth = 2;
    ctx.strokeRect(44, 44, imgW, imgH);

    const caption = activeCaptionFn();
    const filterTag = activeFilter.name;
    ctx.fillStyle = '#3c363e';
    ctx.font = '600 30px "Noto Serif SC", Georgia, serif';
    ctx.fillText(caption, 50, imgH + 102);

    ctx.fillStyle = '#8b7a68';
    ctx.font = '500 20px Georgia, "Noto Serif SC", serif';
    const d = new Date();
    const dateStr = `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
    ctx.fillText(`SEASON · ${activeFocal.mm}mm · ${filterTag}   ${dateStr}`, 50, imgH + 140);

    const url = out.toDataURL('image/png');
    elPolImg.src = url;
    elPolCap.textContent = `${caption} · ${activeFocal.mm}mm · ${filterTag}`;
    elPolSave.href = url;
    elPolSave.download = `piggy-season-${activeFilter.id}-${Date.now()}.png`;
    elPol.classList.add('visible');
  }

  finder.querySelector('.sc-close').onclick = () => setPhotoMode(false);
  finder.querySelector('.sc-shutter').onclick = () => snapPostcard();
  finder.querySelector('.sc-pol-hide').onclick = () => elPol.classList.remove('visible');

  finder.querySelectorAll('.sc-focals .sc-pill').forEach((btn) => {
    btn.onclick = () => {
      const mm = Number(btn.dataset.mm);
      const found = FOCAL_PRESETS.find((f) => f.mm === mm);
      if (!found) return;
      activeFocal = found;
      finder.querySelectorAll('.sc-focals .sc-pill').forEach((b) => b.classList.toggle('active', b === btn));
      audio?.playSoftClick?.();
    };
  });

  finder.querySelectorAll('.sc-filters .sc-pill').forEach((btn) => {
    btn.onclick = () => {
      const found = SEASON_FILTERS.find((fl) => fl.id === btn.dataset.filter);
      if (!found) return;
      activeFilter = found;
      finder.querySelectorAll('.sc-filters .sc-pill').forEach((b) => b.classList.toggle('active', b === btn));
      applyCanvasFilter();
      audio?.playSoftClick?.();
    };
  });

  window.addEventListener('keydown', (e) => {
    if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
    if(document.body.matches('.playing,.choosing')||!document.querySelector('#welcome-overlay.hidden'))return;
    if(document.querySelector('#pacific:is([data-mode=pass],[data-mode=drive],[data-mode=flight])'))return;
    if (e.code === 'KeyC' && !e.repeat) {
      e.preventDefault();
      e.stopImmediatePropagation();
      setPhotoMode(!photoMode);
    } else if (photoMode && e.code === 'Escape') {
      e.preventDefault();
      e.stopImmediatePropagation();
      setPhotoMode(false);
    } else if (photoMode && e.code === 'Space' && !e.repeat) {
      e.preventDefault();
      e.stopImmediatePropagation();
      snapPostcard();
    }
  }, true);

  return {
    get isPhotoMode() { return photoMode; },
    togglePhotoMode() { setPhotoMode(!photoMode); },
    setPhotoMode,
    setContext(renderFn, captionFn) {
      if (renderFn) activeRenderFn = renderFn;
      if (captionFn) activeCaptionFn = captionFn;
      if (photoMode && captionFn) elLoc.textContent = captionFn();
    },
    impulse(strength = 0.08) {
      shakeAmp = Math.min(0.20, Math.max(shakeAmp, strength));
    },
    setLetterbox(on) {
      const want = Boolean(on) && !photoMode;
      if (want === letterboxOn) return;
      letterboxOn = want;
      layer.classList.toggle('cinema', want);
    },
    update(camera, dt, opts = {}) {
      const {
        targetFov = 46,
        sunDir = null,
        sunStrength = 1.0,
        moveSpeed = 0,
        time = 0,
        enableBob = false,
      } = opts;

      const stepDt = Math.min(0.05, Math.max(0.001, dt));
      const desiredFov = photoMode ? activeFocal.fov : targetFov;

      // 1. Smooth Cinematic / Analog Lens FOV
      const fovAlpha = 1 - Math.exp(-stepDt * 5.8);
      const nextFov = curFov + (desiredFov - curFov) * fovAlpha;
      if (Math.abs(nextFov - camera.fov) > 0.015) {
        camera.fov = nextFov;
        camera.updateProjectionMatrix();
      }
      curFov = nextFov;

      if (photoMode && activeCaptionFn) {
        elLoc.textContent = activeCaptionFn();
      }

      // 2. Subtle Organic Walking Micro-Bob & Damped Optical Impulse
      if (enableBob && !photoMode && moveSpeed > 0.15) {
        const bobAmp = Math.min(1, moveSpeed) * 0.011;
        camera.position.addScaledVector(camera.up, Math.sin(time * 9.2) * bobAmp);
      }
      if (shakeAmp > 0.0015) {
        shakePhase += stepDt * 46;
        const sx = Math.sin(shakePhase * 1.13) * shakeAmp;
        const sy = Math.cos(shakePhase * 0.91) * shakeAmp * 0.7;
        camera.position.addScaledVector(camera.up, sy);
        camera.rotation.z += sx * 0.07;
        shakeAmp *= Math.exp(-stepDt * 9.5);
      } else {
        shakeAmp = 0;
      }

      // 3. Organic SEASON Warm-Apricot Sun Halation & Soft Dusty-Rose Optical Ghosts
      let targetFlare = 0;
      if (sunDir && sunStrength > 0.04) {
        camera.getWorldDirection(_camFwd);
        const align = _camFwd.dot(sunDir);
        if (align > 0.36) {
          _sunWorld.copy(camera.position).addScaledVector(sunDir, 120);
          _ndc.copy(_sunWorld).project(camera);
          if (_ndc.z < 1.0) {
            const offCenter = Math.hypot(_ndc.x, _ndc.y);
            const edgeFade = 1 - THREE.MathUtils.smoothstep(offCenter, 0.76, 1.42);
            const alignFade = THREE.MathUtils.smoothstep(align, 0.40, 0.92);
            targetFlare = alignFade * edgeFade * Math.min(1, sunStrength);

            const w = window.innerWidth;
            const h = window.innerHeight;
            const sx = (_ndc.x * 0.5 + 0.5) * w;
            const sy = (-_ndc.y * 0.5 + 0.5) * h;
            const cx = w * 0.5;
            const cy = h * 0.5;

            elBloom.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0)`;
            elVeil.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0)`;
            const g1x = cx + (cx - sx) * 0.38;
            const g1y = cy + (cy - sy) * 0.38;
            const g2x = cx + (cx - sx) * 0.82;
            const g2y = cy + (cy - sy) * 0.82;
            elG1.style.transform = `translate3d(${g1x.toFixed(1)}px, ${g1y.toFixed(1)}px, 0)`;
            elG2.style.transform = `translate3d(${g2x.toFixed(1)}px, ${g2y.toFixed(1)}px, 0)`;
          }
        }
      }

      flareOpacity += (targetFlare - flareOpacity) * (1 - Math.exp(-stepDt * 7.0));
      if (flareOpacity < 0.008) {
        if (elBloom.style.opacity !== '0') {
          elBloom.style.opacity = '0';
          elVeil.style.opacity = '0';
          elG1.style.opacity = '0';
          elG2.style.opacity = '0';
        }
      } else {
        elBloom.style.opacity = (flareOpacity * 0.52).toFixed(3);
        elVeil.style.opacity = (flareOpacity * 0.34).toFixed(3);
        elG1.style.opacity = (flareOpacity * 0.24).toFixed(3);
        elG2.style.opacity = (flareOpacity * 0.18).toFixed(3);
      }
    },
  };
}
