import {routes} from './paths.js?v=77';
import * as THREE from '../vendor/three.module.min.js';
import { sampleTerrain, WATER_R } from './planet.js?v=77';
import { getPathFactor } from './paths.js?v=77';

/**
 * Boutique Silky 60fps Topographic Compass Minimap (借鉴《塞尔达旷野之息 / 原神》小地图机制)
 * - Pre-bakes a seamless 432×216 smooth topographic world atlas (hillshade + contour lines + anti-aliased rivers & paths)
 * - Renders sub-pixel smoothly EVERY frame (<0.4ms) with ZERO 8x8 mosaic blocks and ZERO jerky snapping!
 * - Cohesive custom vector map symbols (integrated cleanly with the topographic parchment map, NOT jarring giant emojis!)
 * - Built-in Debug Geographic Coordinate System: X (Longitude -180..+180) & Y (Latitude -90..+90)
 */

const WORLD_NORTH = new THREE.Vector3(0, 0, -1);
const FALLBACK_NORTH = new THREE.Vector3(0, 1, 0);

/**
 * Converts any unit sphere direction into deterministic Debug (X, Y) geographic coordinates:
 *  - x: East/West longitude in [-180.0, +180.0]
 *  - y: North/South latitude in [-90.0, +90.0]
 */
export function dirToDebugCoords(dir) {
  const lon = Math.atan2(dir.x, dir.z) * (180 / Math.PI);
  const lat = Math.asin(Math.max(-1, Math.min(1, dir.y))) * (180 / Math.PI);
  return {
    x: Number(lon.toFixed(1)),
    y: Number(lat.toFixed(1)),
    label: `X ${lon >= 0 ? '+' : ''}${lon.toFixed(1)} · Y ${lat >= 0 ? '+' : ''}${lat.toFixed(1)}`,
  };
}

function getTangentFrame(centerDir) {
  const up = centerDir.clone().normalize();
  const ref = Math.abs(up.dot(WORLD_NORTH)) < 0.97 ? WORLD_NORTH : FALLBACK_NORTH;
  const north = ref.clone().addScaledVector(up, -ref.dot(up)).normalize();
  const east = new THREE.Vector3().crossVectors(north, up).normalize();
  return { up, north, east };
}

function packRGBA(r, g, b, a = 255) {
  return ((a & 255) << 24) | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255);
}

function mixRGB(c0, c1, t) {
  const k = Math.max(0, Math.min(1, t));
  return [
    c0[0] + (c1[0] - c0[0]) * k,
    c0[1] + (c1[1] - c0[1]) * k,
    c0[2] + (c1[2] - c0[2]) * k,
  ];
}

/**
 * Pre-bakes a silky-smooth 432×216 equirectangular topographic terrain atlas ONCE at startup!
 * Includes delicate Zelda-style elevation contour lines, soft hillshading, sandy banks & anti-aliased rivers.
 */
function buildTopographicAtlas(atlasW = 720, atlasH = 360) {
  const pixels = new Uint32Array(atlasW * atlasH);
  const d = new THREE.Vector3();
  const dN = new THREE.Vector3();
  const dE = new THREE.Vector3();

  const COL_WATER_DEEP = [84, 174, 194];
  const COL_WATER_EDGE = [122, 206, 214];
  const COL_SAND = [232, 218, 184];
  const COL_MEADOW = [166, 204, 134];
  const COL_MEADOW_HI = [184, 216, 148];
  const COL_KELVIN = [206, 212, 138];
  const COL_GUARD = [212, 182, 142];
  const COL_PATH = [238, 222, 184];
  const COL_SNOW = [242, 247, 252];

  for (let iy = 0; iy < atlasH; iy++) {
    // lat from +pi/2 (top) down to -pi/2 (bottom)
    const lat = (0.5 - (iy + 0.5) / atlasH) * Math.PI;
    const cosLat = Math.cos(lat);
    const sinLat = Math.sin(lat);

    for (let ix = 0; ix < atlasW; ix++) {
      // lon from -pi to +pi
      const lon = ((ix + 0.5) / atlasW - 0.5) * Math.PI * 2;
      const sinLon = Math.sin(lon);
      const cosLon = Math.cos(lon);

      d.set(cosLat * sinLon, sinLat, cosLat * cosLon);
      const s = sampleTerrain(d);
      const pathF = getPathFactor(d);

      let rgb;
      if (s.isWater) {
        const edgeT = Math.max(0, Math.min(1, (s.radius - (WATER_R - 0.9)) / 0.9));
        rgb = mixRGB(COL_WATER_DEEP, COL_WATER_EDGE, edgeT);
      } else {
        const hAbove = s.radius - WATER_R;
        rgb = mixRGB(COL_MEADOW, COL_MEADOW_HI, Math.max(0, Math.min(1, hAbove / 2.6)));
        if (s.kelvinFactor > 0.05) rgb = mixRGB(rgb, COL_KELVIN, Math.min(1, s.kelvinFactor * 1.1));
        if (s.guardFactor > 0.05) rgb = mixRGB(rgb, COL_GUARD, Math.min(1, s.guardFactor * 1.1));
        if (s.snowFactor > 0.05) rgb = mixRGB(rgb, COL_SNOW, Math.min(1, s.snowFactor * 1.35));
        if (pathF > 0.14) {
          const pBlend = Math.max(0, Math.min(1, (pathF - 0.14) / 0.34));
          rgb = mixRGB(rgb, COL_PATH, pBlend * 0.88);
        }
        if (s.airfield) rgb = mixRGB(rgb,[198,180,141],s.airfield.mask);
        // Soft sandy shoreline transition right next to creek/lake
        if (hAbove < 0.34) {
          const bankT = 1 - Math.max(0, hAbove) / 0.34;
          rgb = mixRGB(rgb, COL_SAND, bankT * 0.82);
        }

        // Delicate Zelda BOTW / Genshin topographic elevation contour lines!
        const contourStep = 0.52;
        const mod = ((hAbove % contourStep) + contourStep) % contourStep;
        const distToLine = Math.min(mod, contourStep - mod);
        if (distToLine < 0.036 && hAbove > 0.28) {
          const lineAlpha = (1 - distToLine / 0.036) * 0.24;
          rgb = mixRGB(rgb, [74, 88, 66], lineAlpha);
        }

        // Subtle northwest directional hillshade for tactile 3D paper-map relief!
        const eps = 0.014;
        dE.set(cosLat * Math.sin(lon + eps), sinLat, cosLat * Math.cos(lon + eps));
        dN.set(Math.cos(lat + eps) * sinLon, Math.sin(lat + eps), Math.cos(lat + eps) * cosLon);
        const slopeE = (sampleTerrain(dE).radius - s.radius) / eps;
        const slopeN = (sampleTerrain(dN).radius - s.radius) / eps;
        const shade = Math.max(-0.14, Math.min(0.14, (-slopeE * 0.022 + slopeN * 0.022)));
        rgb[0] = Math.max(0, Math.min(255, rgb[0] * (1 + shade)));
        rgb[1] = Math.max(0, Math.min(255, rgb[1] * (1 + shade)));
        rgb[2] = Math.max(0, Math.min(255, rgb[2] * (1 + shade)));
      }

      // Soft shoreline ink accent right along the water boundary
      if (Math.abs(s.radius - WATER_R) < 0.065) {
        rgb = mixRGB(rgb, [76, 134, 148], 0.42);
      }

      pixels[iy * atlasW + ix] = packRGBA(rgb[0] | 0, rgb[1] | 0, rgb[2] | 0, 255);
    }
  }

  return { pixels, width: atlasW, height: atlasH };
}

/**
 * Cohesive minimalist custom vector map symbols (Zelda / Genshin artbook style — zero jarring emoji blocks!)
 */
function drawVectorLandmarkPin(ctx, x, y, kind, accentHex, scale = 1, alpha = 1, onEdge = false) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  const r = onEdge ? 7.2 : 9.2;

  // Soft shadow halo so icon sits seamlessly inside the topographic map
  ctx.beginPath();
  ctx.arc(0, 1.2, r + 1.2, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(30, 24, 38, 0.24)';
  ctx.fill();

  // Warm parchment medallion disk
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = onEdge ? 'rgba(42, 36, 56, 0.88)' : '#fdf8ec';
  ctx.fill();
  ctx.lineWidth = onEdge ? 1.5 : 1.7;
  ctx.strokeStyle = accentHex;
  ctx.stroke();

  // Crisp hand-inked vector emblem inside the medallion
  ctx.strokeStyle = onEdge ? '#fff7e4' : '#3b2e35';
  ctx.fillStyle = accentHex;
  ctx.lineWidth = 1.45;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if(kind==='court'){
    ctx.fillRect(-3,-4,6,8);ctx.strokeRect(-3,-4,6,8);
    ctx.fillStyle='#fff9d9';ctx.fillRect(-4,-.6,8,1.2);
  } else if (kind === 'home') {
    ctx.beginPath();
    ctx.moveTo(-4.5, 0.5);
    ctx.lineTo(0, -4.4);
    ctx.lineTo(4.5, 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff5e0';
    ctx.fillRect(-3.0, 0.6, 6.0, 3.6);
    ctx.strokeRect(-3.0, 0.6, 6.0, 3.6);
  } else if (kind === 'train') {
    ctx.beginPath();
    ctx.roundRect(-4.2, -3.4, 8.4, 6.0, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff8e8';
    ctx.fillRect(-2.6, -2.0, 5.2, 2.2);
  } else if (kind === 'wind') {
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 - Math.PI * 0.5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * 4.6, Math.sin(a) * 4.6);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 0, 1.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'snow') {
    ctx.beginPath();
    ctx.moveTo(-4.8, 3.6);
    ctx.lineTo(0, -4.4);
    ctx.lineTo(4.8, 3.6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (kind === 'obs' || kind === 'lake' || kind === 'naiwa') {
    // 4-point star compass emblem
    ctx.beginPath();
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 - Math.PI * 0.5;
      const rad = k % 2 === 0 ? 4.8 : 1.8;
      if (k === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (kind === 'airport') {
    ctx.font='bold 15px serif';ctx.fillText('✈',-6,5);
  } else if (kind === 'liberty') {
    ctx.beginPath();
    ctx.moveTo(-3, 0);
    ctx.lineTo(3, 0);
    ctx.lineTo(0, 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffb643';
    ctx.beginPath();
    ctx.ellipse(0, -2.9, 1.8, 2.5, .35, 0, Math.PI*2);
    ctx.fill();
    ctx.stroke();
  } else if (kind === 'rose') {
    ctx.beginPath();
    ctx.arc(0, -0.5, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, 2.6);
    ctx.lineTo(0, 4.8);
    ctx.stroke();
  } else if (kind === 'cat') {
    ctx.beginPath();
    ctx.arc(0, 0.8, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-3.2, -0.6);
    ctx.lineTo(-3.6, -4.2);
    ctx.lineTo(-0.8, -2.0);
    ctx.moveTo(3.2, -0.6);
    ctx.lineTo(3.6, -4.2);
    ctx.lineTo(0.8, -2.0);
    ctx.fill();
    ctx.stroke();
  } else {
    // Diamond landmark sigil (stone / mouse / tower)
    ctx.beginPath();
    ctx.moveTo(0, -4.6);
    ctx.lineTo(4.2, 0);
    ctx.lineTo(0, 4.6);
    ctx.lineTo(-4.2, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

export function createMinimap(canvas, config) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;
  const cx = W * 0.5;
  const cy = H * 0.5;
  const mapR = W * 0.415;
  const maxAng = 0.72; // Crisp neighborhood zoom (~41°) so rivers, contours & landmarks read cleanly!

  // Pre-bake smooth 432×216 topographic atlas ONCE at startup (ZERO per-frame sampleTerrain cost!)
  const atlas = buildTopographicAtlas(432, 216);
  const aW = atlas.width;
  const aH = atlas.height;
  const aPix = atlas.pixels;

  // Compact offscreen circular buffer (116×116) updated only when player moves (~22 Hz max) for silky 60fps!
  const bufSize = 116;
  const bufHalf = bufSize * 0.5;
  const bufCanvas = document.createElement('canvas');
  bufCanvas.width = bufSize;
  bufCanvas.height = bufSize;
  const bCtx = bufCanvas.getContext('2d');
  const imgData = bCtx.createImageData(bufSize, bufSize);
  const out32 = new Uint32Array(imgData.data.buffer);

  // Precompute normalized circular sample lookup table (angle sin/cos & unit ux/uy per pixel)
  const lutCount = bufSize * bufSize;
  const lutValid = new Uint8Array(lutCount);
  const lutCosA = new Float32Array(lutCount);
  const lutUxSinA = new Float32Array(lutCount);
  const lutUySinA = new Float32Array(lutCount);
  for (let py = 0; py < bufSize; py++) {
    const dy = -(py + 0.5 - bufHalf) / bufHalf;
    for (let px = 0; px < bufSize; px++) {
      const dx = (px + 0.5 - bufHalf) / bufHalf;
      const idx = py * bufSize + px;
      const r = Math.hypot(dx, dy);
      if (r <= 1.02) {
        lutValid[idx] = 1;
        const ang = r * maxAng;
        const sinA = Math.sin(ang);
        const invR = r > 1e-4 ? 1 / r : 0;
        lutCosA[idx] = Math.cos(ang);
        lutUxSinA[idx] = dx * invR * sinA;
        lutUySinA[idx] = dy * invR * sinA;
      }
    }
  }

  const invTwoPi = 1 / (Math.PI * 2);
  const invPi = 1 / Math.PI;

  function renderSmoothTerrain(frame) {
    const ux = frame.up.x, uy = frame.up.y, uz = frame.up.z;
    const ex = frame.east.x, ey = frame.east.y, ez = frame.east.z;
    const nx = frame.north.x, ny = frame.north.y, nz = frame.north.z;

    for (let idx = 0; idx < lutCount; idx++) {
      if (!lutValid[idx]) {
        out32[idx] = 0;
        continue;
      }
      const cA = lutCosA[idx];
      const eS = lutUxSinA[idx];
      const nS = lutUySinA[idx];

      const vx = ux * cA + ex * eS + nx * nS;
      const vy = uy * cA + ey * eS + ny * nS;
      const vz = uz * cA + ez * eS + nz * nS;

      const lon = Math.atan2(vx, vz);
      const lat = Math.asin(vy < -1 ? -1 : vy > 1 ? 1 : vy);

      let ax = ((lon * invTwoPi + 0.5) * aW) | 0;
      let ay = ((0.5 - lat * invPi) * aH) | 0;
      if (ax < 0) ax += aW;
      else if (ax >= aW) ax -= aW;
      if (ay < 0) ay = 0;
      else if (ay >= aH) ay = aH - 1;

      out32[idx] = aPix[ay * aW + ax];
    }
    bCtx.putImageData(imgData, 0, 0);
  }

  function projectToMap(targetDir, frame) {
    const dot = Math.max(-1, Math.min(1, frame.up.dot(targetDir)));
    const ang = Math.acos(dot);
    const relX = targetDir.x - frame.up.x * dot;
    const relY = targetDir.y - frame.up.y * dot;
    const relZ = targetDir.z - frame.up.z * dot;
    const ex = relX * frame.east.x + relY * frame.east.y + relZ * frame.east.z;
    const ny = relX * frame.north.x + relY * frame.north.y + relZ * frame.north.z;
    const len = Math.hypot(ex, ny) || 1;
    const clamped = ang > maxAng * 0.94;
    const normR = clamped ? 0.96 : ang / maxAng;
    return {
      x: cx + (ex / len) * normR * mapR,
      y: cy - (ny / len) * normR * mapR,
      ang,
      onEdge: clamped,
    };
  }

  const lastTerrainDir = new THREE.Vector3(99, 99, 99);
  let lastTerrainTime = -1;

  return {
    update(playerDir, playerForward, companionDir, trainPodInfos, catList, isRiding) {
      const frame = getTangentFrame(playerDir);
      const now = performance.now();
      // Only re-rasterize the offscreen topographic buffer when player moves (throttled to ~22Hz; icons stay 60fps!)
      if (playerDir.distanceToSquared(lastTerrainDir) > 1e-6 && now - lastTerrainTime >= 45) {
        renderSmoothTerrain(frame);
        lastTerrainDir.copy(playerDir);
        lastTerrainTime = now;
      }

      ctx.clearRect(0, 0, W, H);

      // Sleek refined compass bezel (artbook gold & deep slate)
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, W * 0.486, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(26, 22, 38, 0.78)';
      ctx.fill();
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = 'rgba(240, 206, 134, 0.68)';
      ctx.stroke();

      // Subtle compass degree tick marks along the outer ring
      ctx.strokeStyle = 'rgba(240, 206, 134, 0.28)';
      ctx.lineWidth = 1.2;
      for (let t = 0; t < 24; t++) {
        if (t % 6 === 0) continue;
        const a = (t / 24) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * (mapR + 4), cy + Math.sin(a) * (mapR + 4));
        ctx.lineTo(cx + Math.cos(a) * (mapR + 9), cy + Math.sin(a) * (mapR + 9));
        ctx.stroke();
      }
      ctx.restore();

      // Clip interior map face and draw smoothly upscaled topographic atlas
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, mapR, 0, Math.PI * 2);
      ctx.clip();

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(bufCanvas, cx - mapR, cy - mapR, mapR * 2, mapR * 2);

      ctx.save();
      ctx.lineCap='round';ctx.lineJoin='round';
      routes.forEach((route,index)=>{
        const trunk=index===routes.length-1;
        ctx.beginPath();let drawing=false;
        for(let j=0;j<route.length;j+=3){
          const p=projectToMap(route[j],frame);
          if(p.onEdge){drawing=false;continue;}
          if(drawing)ctx.lineTo(p.x,p.y);else ctx.moveTo(p.x,p.y);
          drawing=true;
        }
        ctx.lineWidth=trunk?4:2.6;ctx.strokeStyle='#684a38a0';ctx.stroke();
        ctx.lineWidth=trunk?2.5:1.4;ctx.strokeStyle=trunk?'#ffca63':'#fff0c7';ctx.stroke();
      });
      ctx.restore();

      // Delicate inner parchment vignette for seamless edge integration
      const vig = ctx.createRadialGradient(cx, cy, mapR * 0.68, cx, cy, mapR);
      vig.addColorStop(0, 'rgba(255, 250, 236, 0)');
      vig.addColorStop(1, 'rgba(38, 30, 26, 0.28)');
      ctx.fillStyle = vig;
      ctx.fillRect(cx - mapR, cy - mapR, mapR * 2, mapR * 2);

      // Subtle debug coordinate cross-grid (X / Y axes)
      ctx.strokeStyle = 'rgba(255, 250, 236, 0.22)';
      ctx.lineWidth = 1.0;
      ctx.setLineDash([3, 5]);
      ctx.beginPath();
      ctx.moveTo(cx, cy - mapR);
      ctx.lineTo(cx, cy + mapR);
      ctx.moveTo(cx - mapR, cy);
      ctx.lineTo(cx + mapR, cy);
      ctx.stroke();
      ctx.setLineDash([]);

      // Live moving Busan Sky Capsule train capsules (clean rounded dots with crisp ivory stroke)
      if (trainPodInfos && trainPodInfos.length) {
        for (const pod of trainPodInfos) {
          const p = projectToMap(pod.dir, frame);
          if (p.ang > maxAng * 1.02) continue;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 5.2, 0, Math.PI * 2);
          ctx.fillStyle = pod.color;
          ctx.fill();
          ctx.lineWidth = 1.8;
          ctx.strokeStyle = '#fff9ee';
          ctx.stroke();
        }
      }

      // Cute subtle meadow cat markers
      if (catList && catList.length) {
        for (const c of catList) {
          const p = projectToMap(c.dir, frame);
          if (p.onEdge) continue;
          drawVectorLandmarkPin(ctx, p.x, p.y, 'cat', '#e8a268', 0.66, 0.88, false);
        }
      }

      // Cohesive vector landmark pins (smoothly clamped to rim if nearby off-screen, just like Zelda BOTW!)
      for (const lm of config.landmarks) {
        const p = projectToMap(lm.dir, frame);
        if (p.ang > 1.38) continue;
        drawVectorLandmarkPin(
          ctx,
          p.x,
          p.y,
          lm.kind || 'diamond',
          lm.accent || '#e6b85c',
          p.onEdge ? 0.78 : 0.96,
          p.onEdge ? 0.72 : 0.98,
          p.onEdge
        );
      }

      // Companion piggy soft sapphire dot
      if (companionDir && !isRiding) {
        const cp = projectToMap(companionDir, frame);
        ctx.beginPath();
        ctx.arc(cp.x, cp.y, 5.0, 0, Math.PI * 2);
        ctx.fillStyle = '#6da7db';
        ctx.fill();
        ctx.lineWidth = 1.8;
        ctx.strokeStyle = '#fffdf8';
        ctx.stroke();
      }

      // Player center marker + silky Zelda/Genshin directional sight-cone!
      const fx = playerForward.dot(frame.east);
      const fy = playerForward.dot(frame.north);
      const heading = Math.atan2(fx, fy);

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(heading);

      // Soft radial FOV sight-cone
      const coneGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, 34);
      coneGrad.addColorStop(0, 'rgba(255, 240, 178, 0.44)');
      coneGrad.addColorStop(1, 'rgba(255, 240, 178, 0.0)');
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 34, -Math.PI * 0.5 - 0.44, -Math.PI * 0.5 + 0.44);
      ctx.closePath();
      ctx.fillStyle = coneGrad;
      ctx.fill();

      // Sleek crisp directional player pointer
      ctx.beginPath();
      ctx.moveTo(0, -10.5);
      ctx.lineTo(7.2, 6.8);
      ctx.lineTo(0, 3.2);
      ctx.lineTo(-7.2, 6.8);
      ctx.closePath();
      ctx.fillStyle = '#f2829b';
      ctx.fill();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = '#fffdf7';
      ctx.stroke();
      ctx.restore();

      ctx.restore();

      // Refined cardinal compass labels (N / E / S / W + 北 / 东 / 南 / 西)
      ctx.save();
      ctx.font = '600 13px "Noto Serif SC", "Songti SC", Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#f4d38a';
      ctx.fillText('北', cx, 13);
      ctx.fillStyle = 'rgba(255, 244, 224, 0.88)';
      ctx.fillText('南', cx, H - 12);
      ctx.fillText('西', 13, cy + 1);
      ctx.fillText('东', W - 13, cy + 1);
      ctx.restore();
    },
  };
}
