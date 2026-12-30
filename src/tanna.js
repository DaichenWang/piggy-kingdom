import {onRoute} from './tannaRoute.js?v=78';
import * as T from '../vendor/three.module.min.js';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
import { eruption, YASUR_Z } from './yasur.js?v=78';
import { RUNWAY_X, RUNWAY_Z_MIN, RUNWAY_Z_MAX, PARK_Z } from './airfield.js?v=78';
import { createStorybookEnvMap } from './textures.js?v=78';

const { sin, cos, hypot, atan2, exp, abs, max, min } = Math;
const { smoothstep: S, lerp } = T.MathUtils;
const color = c => new T.Color(c);
const pi = Math.PI;

// Expanded Tanna Island globe & landmark layout
export const ISLAND_RADIUS = 49;
export const TANNA_AIRPORT = { x: 4.6, y: 0.24, z: 12.6, scale: 0.74 };
export const RESORT_ANCHOR = { x: -12.8, z: 9.2 };
export const JETTY_SPEC = { xMin: -26.4, xMax: -17.8, z: 8.4, halfW: 0.92, deckY: 0.24 };

// Flatten the inner reef while retaining a curved ocean horizon for globe overview.
export const sea = r => lerp(
  -.88 - .0016 * min(26,r) ** 2 - .12 * max(0,r-42) ** 2,
  Math.sqrt(max(0, ISLAND_RADIUS * ISLAND_RADIUS - r * r)) - ISLAND_RADIUS + 8.2,
  S(r, 42, 47.5)
);

const rim = (x, z) => hypot(x * .9, z - YASUR_Z);
export const distanceToRim = rim;

function angleDiff(a, b) {
  let d = (a - b + pi) % (pi * 2);
  if (d < 0) d += pi * 2;
  return d - pi;
}

export function coast(x, z) {
  const a = atan2(z, x);
  const airportHeadland = 2.65 * exp(-((angleDiff(a, 1.18) / 0.42) ** 2));
  const resortCove = -0.85 * exp(-((angleDiff(a, 2.74) / 0.36) ** 2));
  const eastBeachSweep = 1.45 * exp(-((angleDiff(a, 0.24) / 0.45) ** 2));
  return 23.6 + 17.5 * S(-sin(a), .04, .88) + 1.35 * sin(5 * a) + .62 * cos(9 * a) + .24 * sin(16 * a) + 1.75 * cos(2 * a + pi) + airportHeadland + resortCove + eastBeachSweep;
}

function airportStripMask(x, z) {
  const lx = (x - TANNA_AIRPORT.x) / TANNA_AIRPORT.scale;
  const lz = (z - TANNA_AIRPORT.z) / TANNA_AIRPORT.scale;
  const plazaDist = hypot(max(0, abs(lx + 2.1) - 5.4), max(0, abs(lz - 0.5) - 5.2));
  const runwayDist = hypot(max(0, abs(lx - RUNWAY_X) - 3.35), max(0, abs(lz - 1.0) - 13.6));
  const d = min(plazaDist, runwayDist);
  return 1 - S(d, 0.3, 3.2);
}

function resortTerraceMask(x, z) {
  const d = hypot(max(0, abs(x + 12.2) - 4.4), max(0, abs(z - 8.4) - 5.8));
  return 1 - S(d, 0.4, 3.4);
}

// Smooth macro terrain height (used for character locomotion & camera clearance — ZERO micro-bumps!)
function evalTerrain(x, z, tint, includeMicro) {
  const r = hypot(x, z);
  const d = coast(x, z) - r;
  const q = rim(x, z);
  const a = atan2(z - YASUR_Z, x);

  const grain = sin(8 * x + z) * cos(z * 10) + .48 * sin(z * 23 - x * 13);
  const macroGully = sin(12 * a + .6 * sin(5 * a) + .25 * q);
  const fineGully = sin(19 * a + .8 * sin(6 * a) + .4 * q) + .56 * sin(43 * a - .35 * q) + .34 * sin(82 * a + q);

  const plain = S(x, 4.5, 11.0) * (1 - S(abs(z + 22.8), 3.6, 8.2));
  const ash = (1 - S(q + .20 * sin(x * 1.4) + .16 * cos(z * 2.1) - 4.6 * plain, 9.6, 11.6)) * S(d, -.2, 2.2);
  const lip = 4.62 + .24 * sin(a * 4) + .12 * cos(a * 7);
  const vent = min(hypot(x + 1.62, z - (YASUR_Z + .24)), hypot(x - 1.66, z - (YASUR_Z - .24)));
  const wall = S(q, lip - 2.15, lip);
  const slope = 1 - S(q, lip, 11.2 - 1.45 * plain);

  // Macro smooth ridge & cone (zero sharp high-frequency jaggedness!)
  const ridgeSmooth = 4.64 + .56 * cos(3 * a) + .24 * sin(8 * a) + .06 * macroGully;
  const westResort = S(-x, 4.5, 11.5) * S(z, -5.0, 2.5) * (1 - S(z, 15.5, 22.0));

  // Wider, gently sloped beaches (especially coral sand on west & volcanic black sand on east)
  const beachSlope = lerp(0.19, 0.125, westResort);
  const beach = sea(r) + .048 + d * beachSlope;
  let h = lerp(beach, 1.06 + .20 * sin(x * .85) * cos(z * .7) + .34 * sin(x * .6 + z * .32), S(d, .25, 8.2));

  // The northern ridge rises between the palms and the ash field.
  const hills = S(-z,0,9) * S(d,2,8) * (1-S(-z,13,20));
  h += hills * (1.45 + 1.15*sin(.33*x+.24*z) + .48*cos(.57*z));
  const volcanoMacro =
    lerp(1.52 + 1.16 * S(vent, .34, 1.51), ridgeSmooth + 1.24, wall) * slope +
    (1 - slope) * (.66 + .09 * sin(x * .7 + z * .7) + .04 * cos(z * 2.5 + sin(x)));

  h = lerp(h, volcanoMacro, ash);

  // Subtle visual-only micro-relief (never exceeds ~3.5cm on walkable slopes so feet stay grounded!)
  if (includeMicro) {
    const craterPitMask = 1 - wall;
    const microAmp = lerp(0.028, 0.085, craterPitMask);
    h += (fineGully * 0.032 * sin(slope * pi) + grain * microAmp) * ash;
  }

  // Smooth coastal garden terrace for White Grass Ocean Resort
  const resortM = resortTerraceMask(x, z);
  h = lerp(h, 0.88, resortM * S(d, 2.2, 5.2) * (1 - ash));

  // Level plateau for White Grass Airport & extended 26-unit runway
  const strip = airportStripMask(x, z);
  h = lerp(h, .14, strip * S(27.8 - r, 0, 1.8));

  // Drop offshore seabed smoothly below ocean sphere
  h -= S(r, 43.0, 45.7) * 10.5 + S(-d, .35, 2.4) * .95 * (1 - strip);

  if (tint) {
    // East/North volcanic black sand vs West/Southwest sunlit coral-cream beach!
    const blackSand = color(0x252439).lerp(color(0x635b64), S(d, .08, 3.4));
    const coralSand = color(0xead2a8).lerp(color(0xf5e5c4), S(d, .1, 2.8));
    const sand = blackSand.lerp(coralSand, westResort * (1 - ash));

    tint.copy(sand).lerp(color(0x7ea853), S(d, lerp(2.6, 4.4, westResort), lerp(5.4, 7.6, westResort)));
    // Manicured lush tropical resort garden lawn
    tint.lerp(color(0x74a64c), resortM * 0.62 * S(d, 2.8, 5.2));
    // Sun-warmed grassy airfield shoulder
    tint.lerp(color(0xb4ba72), strip);

    // Rich hand-painted volcanic ash & gully shading (preserves dramatic visual texture!)
    const c = color(0x494758).lerp(color(0x99949a), S(q, 3.2, 10.8));
    c.lerp(color(0x433e49), .17 * (1 + sin(h * 11 + a * 2)) * wall);
    c.lerp(color(0xae7356), .45 * (1 - wall) * S(q, 1.7, 3.9));
    c.lerp(color(0xff5221), 1 - S(vent, .5, 1.18));
    c.multiplyScalar(1 + .092 * fineGully + .095 * grain + .04 * sin(q * 24 + fineGully));
    tint.lerp(c, ash).multiplyScalar(.96 + .04 * sin(x * 8 + z * 2));
    if(onRoute(x,z,.25)) tint.lerp(color(0xc99965),.68);
  }
  return h;
}

export function terrain(x, z, tint) {
  return evalTerrain(x, z, tint, true);
}

// Smooth walkable elevation (macro contour + walkable jetty deck) for zero bouncing on volcano slopes!
export function walkTerrain(x, z) {
  const onJetty =
    x >= JETTY_SPEC.xMin - 0.15 &&
    x <= JETTY_SPEC.xMax + 0.45 &&
    abs(z - JETTY_SPEC.z) <= JETTY_SPEC.halfW;
  const baseH = evalTerrain(x, z, null, false);
  if (onJetty) {
    return max(baseH, JETTY_SPEC.deckY);
  }
  return baseH;
}

// Smoothed 5-point foot contact height to completely eliminate micro-steps, clipping, or floating
export function smoothWalkHeight(x, z) {
  const c = walkTerrain(x, z);
  const r = 0.28;
  const avg = (
    c * 2.0 +
    walkTerrain(x + r, z) +
    walkTerrain(x - r, z) +
    walkTerrain(x, z + r) +
    walkTerrain(x, z - r)
  ) / 6.0;
  return max(avg, c - 0.035);
}

// Resort & Airport static colliders (shared with isWalkable)
const RESORT_BURES = [
  { x: -14.8, z: 3.4, yaw: -1.32, scale: 1.24 },
  { x: -15.4, z: 8.1, yaw: -1.55, scale: 1.21 },
  { x: -14.4, z: 13.0, yaw: -1.82, scale: 1.22 },
  { x: -9.4, z: 3.5, yaw: -0.92, scale: 1.18 },
];
const PAVILION_POS = { x: -10.8, z: 8.2 };
const POOL_BOX = { x: -10.8, z: 12.8, hw: 2.05, hd: 1.35 };

export function isWalkable(x, z) {
  // Walkable Coral Reef Snorkeling Jetty extending over the turquoise reef!
  const onJetty =
    x >= JETTY_SPEC.xMin &&
    x <= JETTY_SPEC.xMax + 0.5 &&
    abs(z - JETTY_SPEC.z) <= JETTY_SPEC.halfW - 0.12;
  if (onJetty) return true;

  const r = hypot(x, z);
  if (r > 43.5) return false;
  if (distanceToRim(x, z) <= 4.66) return false;
  if (walkTerrain(x, z) <= sea(r) + .085) return false;

  // White Grass Airport building & parked Otter colliders (in airport local coordinates)
  const lx = (x - TANNA_AIRPORT.x) / TANNA_AIRPORT.scale;
  const lz = (z - TANNA_AIRPORT.z) / TANNA_AIRPORT.scale;
  if (lx > -5.1 && lx < 0.45 && lz > -3.7 && lz < 1.35) return false;
  if (abs(lx - RUNWAY_X) < 1.45 && abs(lz - PARK_Z) < 2.95) return false;

  // White Grass Ocean Resort bungalows, main pavilion, and pool water basin
  for (const b of RESORT_BURES) {
    if (hypot(x - b.x, z - b.z) < 1.62 * b.scale) return false;
  }
  if (abs(x - PAVILION_POS.x) < 2.68 && abs(z - PAVILION_POS.z) < 2.12) return false;
  if (abs(x - POOL_BOX.x) < POOL_BOX.hw && abs(z - POOL_BOX.z) < POOL_BOX.hd) return false;

  return true;
}

export function cameraRoof(x,z) {
  if(RESORT_BURES.some(b=>hypot(x-b.x,z-b.z)<2.05*b.scale)) return 6.3;
  if(abs(x-PAVILION_POS.x)<3.75 && abs(z-PAVILION_POS.z)<2.92) return 9.5;
  return 0;
}

export function getTannaZone(x, z) {
  const lx = (x - TANNA_AIRPORT.x) / TANNA_AIRPORT.scale;
  const lz = (z - TANNA_AIRPORT.z) / TANNA_AIRPORT.scale;
  if (hypot(lx + 2.3, lz - 1.5) < 4.4) return 'gate';
  const r = distanceToRim(x, z);
  if (r < 5.32) return 'rim';
  if (x <= JETTY_SPEC.xMax + 0.05 && abs(z - JETTY_SPEC.z) < 1.8) return 'jetty';
  if (x < -6.2 && x > -18.5 && z > 0.5 && z < 16.5) return 'resort';
  if (x <= -17.0 && z > -4 && z < 17) return 'coral_beach';
  if (r < 10.6 || (x > 7.5 && z < -16 && z > -30)) return 'plains';
  if (x > 14.5 && walkTerrain(x, z) < -0.3) return 'black_beach';
  return 'jungle';
}

function makeResortSign(text, subtext) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#5e3c28';
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = '#e7c283';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 492, 172);
  ctx.fillStyle = '#fff3d6';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 40px Georgia, "Microsoft YaHei", serif';
  ctx.fillText(text, 256, 76);
  ctx.fillStyle = '#f2ca7e';
  ctx.font = '600 24px Georgia, "Microsoft YaHei", serif';
  ctx.fillText(subtext, 256, 134);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

/**
 * Builds White Grass Ocean Resort & Spa (Tanna, Vanuatu) in warm Ghibli storybook style:
 * - 4 thatched oceanfront & garden bungalows (Bures) with raised timber verandas & warm glowing windows
 * - Open-air main oceanfront dining pavilion with hanging lanterns & welcome sign
 * - Centrally nestled turquoise tropical swimming pool with stone deck, loungers & parasols
 * - Walkable coral-reef snorkeling jetty with warm lanterns & gently bobbing wooden outrigger boat
 * - Timber boardwalk linking the resort courtyard, bures, pool, beach & White Grass Airport!
 */
function buildWhiteGrassResort(scene, styleManager = null) {
  const group = new T.Group();
  group.name = 'WhiteGrassResort';
  scene.add(group);

  const makePBR = (colorHex, tex, roughness = 0.80, metalness = 0.02, envMapIntensity = 0.55) => {
    const pbr = styleManager && tex ? styleManager.getPBRSet(tex) : null;
    return new T.MeshStandardMaterial({
      color: colorHex,
      normalMap: pbr ? pbr.normalMap : null,
      normalScale: pbr ? new T.Vector2(pbr.normalStrength * 0.85, pbr.normalStrength * 0.85) : undefined,
      roughnessMap: pbr ? pbr.roughnessMap : null,
      metalnessMap: pbr ? pbr.metalnessMap : null,
      roughness,
      metalness,
      envMapIntensity,
    });
  };

  const woodDark = makePBR(0x6e4b36, styleManager?.woodPlankMap, 0.72, 0.02, 0.55);
  const woodWarm = makePBR(0x9e714c, styleManager?.woodPlankMap, 0.70, 0.02, 0.55);
  const woodDeck = makePBR(0xba8e60, styleManager?.woodPlankMap, 0.68, 0.02, 0.58);
  const wallCream = makePBR(0xf6e8cf, styleManager?.plasterStuccoMap, 0.88, 0.0, 0.42);
  const bambooWall = makePBR(0xdec494, styleManager?.woodPlankMap, 0.78, 0.0, 0.48);
  const thatchBase = makePBR(0xc89a56, styleManager?.roofShingleMap, 0.92, 0.0, 0.36);
  const thatchTop = makePBR(0xddb775, styleManager?.roofShingleMap, 0.90, 0.0, 0.38);
  const stoneDeck = makePBR(0xe1d6c0, styleManager?.stoneMasonryMap, 0.70, 0.03, 0.58);
  const coralCloth = makePBR(0xdd735e, styleManager?.wovenFabricMap, 0.88, 0.0, 0.40);
  const mintCloth = makePBR(0x72b3a2, styleManager?.wovenFabricMap, 0.88, 0.0, 0.40);
  const creamCloth = makePBR(0xfff4dc, styleManager?.wovenFabricMap, 0.86, 0.0, 0.42);
  const glowAmber = new T.MeshBasicMaterial({ color: 0xffe094 });
  const windowGlow = new T.MeshStandardMaterial({
    color: 0xffdf99,
    emissive: 0xffb957,
    emissiveIntensity: 0.78,
    roughness: 0.20,
    metalness: 0.10,
    envMapIntensity: 1.05,
  });

  function mesh(geo, mat, px = 0, py = 0, pz = 0, parent = group) {
    const m = new T.Mesh(geo, mat);
    m.position.set(px, py, pz);
    m.castShadow = mat !== glowAmber;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  // 1. 4 Island-Style Thatched Bungalows (Bures)
  const bureRoofGeo = new T.ConeGeometry(2.12, 1.48, 4);
  bureRoofGeo.rotateY(pi / 4);
  const bureRoofCapGeo = new T.ConeGeometry(1.75, 1.15, 4);
  bureRoofCapGeo.rotateY(pi / 4);

  for (const b of RESORT_BURES) {
    const y = walkTerrain(b.x, b.z);
    const bure = new T.Group();
    bure.position.set(b.x, y, b.z);
    bure.rotation.y = b.yaw;
    bure.scale.set(b.scale,b.scale*1.12,b.scale);
    group.add(bure);

    // Timber stilts & raised oceanfront veranda deck
    for (const sx of [-1.1, 1.1]) {
      for (const sz of [-1.0, 0.35, 1.38]) {
        mesh(new T.CylinderGeometry(0.08, 0.09, 0.65, 6), woodDark, sx, 0.14, sz, bure);
      }
    }
    mesh(new T.BoxGeometry(2.65, 0.14, 3.05), woodDeck, 0, 0.44, 0.2, bure);
    // Veranda front steps
    mesh(new T.BoxGeometry(0.85, 0.11, 0.35), woodWarm, 0, 0.24, 1.82, bure);
    mesh(new T.BoxGeometry(0.85, 0.10, 0.32), woodWarm, 0, 0.08, 2.08, bure);

    // Veranda wooden railings
    for (const sx of [-1.22, 1.22]) {
      mesh(new T.BoxGeometry(0.07, 0.56, 0.07), woodWarm, sx, 0.78, 1.62, bure);
      mesh(new T.BoxGeometry(0.06, 0.06, 1.05), woodWarm, sx, 1.02, 1.12, bure);
      mesh(new T.BoxGeometry(0.68, 0.06, 0.06), woodWarm, sx * 0.68, 1.02, 1.62, bure);
    }

    // Bungalow woven-bamboo & cream plaster walls
    mesh(new T.BoxGeometry(2.24, 1.32, 1.98), wallCream, 0, 1.15, -0.22, bure);
    mesh(new T.BoxGeometry(2.30, 0.32, 2.04), bambooWall, 0, 0.66, -0.22, bure);

    // Wooden door & warm sunlit louvered windows
    mesh(new T.BoxGeometry(0.56, 1.02, 0.08), woodDark, 0, 1.02, 0.78, bure);
    for (const sx of [-0.68, 0.68]) {
      mesh(new T.BoxGeometry(0.46, 0.50, 0.08), windowGlow, sx, 1.18, 0.78, bure);
      mesh(new T.BoxGeometry(0.54, 0.06, 0.10), woodDark, sx, 1.44, 0.78, bure);
      mesh(new T.BoxGeometry(0.54, 0.06, 0.10), woodDark, sx, 0.92, 0.78, bure);
    }
    // Side windows
    for (const sx of [-1.13, 1.13]) {
      mesh(new T.BoxGeometry(0.06, 0.46, 0.54), windowGlow, sx, 1.18, -0.25, bure);
    }

    // High-pitched South Pacific layered thatched roof + timber ridge
    mesh(bureRoofGeo, thatchBase, 0, 2.38, 0.02, bure);
    mesh(bureRoofCapGeo, thatchTop, 0, 2.68, 0.02, bure);
    mesh(new T.BoxGeometry(0.24, 0.14, 0.85), woodDark, 0, 3.24, 0.02, bure);

    // Warm hanging porch lantern & veranda chair
    mesh(new T.CylinderGeometry(0.08, 0.06, 0.18, 8), glowAmber, 0, 1.66, 1.24, bure);
    mesh(new T.BoxGeometry(0.56, 0.09, 0.62), woodWarm, -0.76, 0.68, 1.20, bure);
    mesh(new T.BoxGeometry(0.52, 0.07, 0.52), coralCloth, -0.76, 0.75, 1.18, bure);
  }

  // 2. Main Oceanfront Pavilion & Dining Lodge
  {
    const px = PAVILION_POS.x, pz = PAVILION_POS.z;
    const py = walkTerrain(px, pz);
    const pav = new T.Group();
    pav.position.set(px, py, pz);
    pav.scale.set(1.38,1.52,1.33);
    group.add(pav);

    // Elevated wide timber terrace
    mesh(new T.BoxGeometry(4.4, 0.34, 3.5), woodDeck, 0, 0.17, 0, pav);
    mesh(new T.BoxGeometry(4.6, 0.12, 3.7), woodDark, 0, 0.04, 0, pav);
    // Open-air timber columns
    for (const sx of [-1.85, 0, 1.85]) {
      for (const sz of [-1.45, 1.45]) {
        mesh(new T.CylinderGeometry(0.11, 0.13, 2.15, 8), woodDark, sx, 1.4, sz, pav);
      }
    }
    // Cozy rear bar & hospitality counter facing west ocean
    mesh(new T.BoxGeometry(0.62, 1.02, 2.4), bambooWall, 1.42, 0.84, 0, pav);
    mesh(new T.BoxGeometry(0.74, 0.09, 2.52), woodDark, 1.42, 1.38, 0, pav);

    // Grand double-tiered thatched pavilion roof
    const mainRoof = new T.Mesh(new T.ConeGeometry(3.45, 1.85, 4), thatchBase);
    mainRoof.rotation.y = pi / 4;
    mainRoof.scale.set(1.12, 1, 0.94);
    mainRoof.position.set(0, 3.22, 0);
    mainRoof.castShadow = mainRoof.receiveShadow = true;
    pav.add(mainRoof);

    const upperRoof = new T.Mesh(new T.ConeGeometry(1.75, 0.95, 4), thatchTop);
    upperRoof.rotation.y = pi / 4;
    upperRoof.scale.set(1.12, 1, 0.94);
    upperRoof.position.set(0, 4.02, 0);
    upperRoof.castShadow = true;
    pav.add(upperRoof);

    // Warm glowing pendant lanterns & dining tables
    for (const sz of [-0.85, 0.85]) {
      mesh(new T.SphereGeometry(0.15, 10, 8), glowAmber, -0.55, 2.12, sz, pav);
      mesh(new T.CylinderGeometry(0.46, 0.46, 0.08, 12), woodWarm, -0.65, 0.92, sz, pav);
      mesh(new T.CylinderGeometry(0.08, 0.12, 0.56, 8), woodDark, -0.65, 0.62, sz, pav);
    }

    // Storybook Welcome Sign beside the eastern entrance path
    const signPost = new T.Group();
    signPost.position.set(2.85, 0, 1.45);
    signPost.rotation.y = 0.55;
    pav.add(signPost);
    mesh(new T.CylinderGeometry(0.06, 0.07, 1.65, 6), woodDark, -0.82, 0.82, 0, signPost);
    mesh(new T.CylinderGeometry(0.06, 0.07, 1.65, 6), woodDark, 0.82, 0.82, 0, signPost);
    const signBoard = new T.Mesh(
      new T.BoxGeometry(1.92, 0.72, 0.09),
      [woodDark, woodDark, woodDark, woodDark, new T.MeshBasicMaterial({ map: makeResortSign('WHITE GRASS', '白草海滨度假酒店') }), woodDark]
    );
    signBoard.position.set(0, 1.38, 0);
    signBoard.castShadow = true;
    signPost.add(signBoard);
  }

  // 3. Central Tropical Swimming Pool & Sun Lounger Oasis
  let poolShaderMat = null;
  {
    const px = POOL_BOX.x, pz = POOL_BOX.z;
    const py = walkTerrain(px, pz);
    const pool = new T.Group();
    pool.position.set(px, py, pz);
    group.add(pool);

    // Wide pale limestone pool deck
    mesh(new T.BoxGeometry(5.8, 0.18, 4.3), stoneDeck, 0, 0.07, 0, pool);
    // Pool coping rim
    mesh(new T.BoxGeometry(4.35, 0.24, 2.95), creamCloth, 0, 0.12, 0, pool);
    // Animated shimmering turquoise pool water with golden sun reflection glints!
    poolShaderMat = new T.ShaderMaterial({
      uniforms: { time: { value: 0 } },
      vertexShader: 'varying vec2 uv2; varying vec3 vWPos; void main(){ uv2 = uv; vWPos = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float time; varying vec2 uv2; varying vec3 vWPos;
      void main(){
        float w = sin(uv2.x * 22.0 + time * 2.2) * cos(uv2.y * 16.0 - time * 1.7)
                + 0.5 * sin((uv2.x + uv2.y) * 30.0 + time * 2.8);
        vec3 n = normalize(vec3(cos(uv2.x * 22.0 + time * 2.2) * 0.14, 1.0, sin(uv2.y * 16.0 - time * 1.7) * 0.14));
        vec3 eye = normalize(cameraPosition - vWPos);
        vec3 sunD = normalize(vec3(-0.78, 0.44, 0.26));
        float fresnel = pow(1.0 - max(0.0, dot(n, eye)), 3.0);
        float glint = pow(max(0.0, dot(n, normalize(sunD + eye))), 72.0);
        vec3 base = mix(vec3(0.11, 0.68, 0.74), vec3(0.30, 0.86, 0.84), smoothstep(-0.8, 1.2, w));
        base += vec3(0.26, 0.30, 0.28) * smoothstep(1.05, 1.45, w);
        base = mix(base, vec3(0.58, 0.84, 1.0), fresnel * 0.42);
        base += vec3(1.0, 0.88, 0.62) * glint * 1.35;
        gl_FragColor = vec4(base, 1.0);
        #include <colorspace_fragment>
      }`,
    });
    const waterMesh = new T.Mesh(new T.PlaneGeometry(3.88, 2.48).rotateX(-pi / 2), poolShaderMat);
    waterMesh.position.set(0, 0.255, 0);
    pool.add(waterMesh);

    // Sun loungers & tropical cream parasols around the pool
    for (const [lx, lz, rot, cloth] of [
      [-1.4, 1.82, 0, coralCloth],
      [0.0, 1.82, 0, mintCloth],
      [1.4, 1.82, 0, coralCloth],
      [2.55, -0.5, -pi / 2, mintCloth],
      [2.55, 0.65, -pi / 2, coralCloth],
    ]) {
      const ch = new T.Group();
      ch.position.set(lx, 0.16, lz);
      ch.rotation.y = rot;
      pool.add(ch);
      mesh(new T.BoxGeometry(0.56, 0.10, 1.12), woodWarm, 0, 0.16, 0, ch);
      mesh(new T.BoxGeometry(0.50, 0.08, 1.04), cloth, 0, 0.24, 0, ch);
      const back = mesh(new T.BoxGeometry(0.50, 0.08, 0.44), cloth, 0, 0.38, -0.44, ch);
      back.rotation.x = 0.58;
    }
    for (const [ux, uz] of [[-0.75, 1.98], [1.95, 1.92], [2.62, 0.08]]) {
      mesh(new T.CylinderGeometry(0.04, 0.045, 1.65, 6), woodWarm, ux, 0.96, uz, pool);
      const canopy = mesh(new T.ConeGeometry(0.95, 0.36, 10), creamCloth, ux, 1.82, uz, pool);
      canopy.castShadow = true;
    }
  }

  // 4. Timber Boardwalk Paths (Airport -> Resort Courtyard -> Pool -> Beach Jetty!)
  const pathSegments = [
    // East boardwalk from Airport west plaza to Resort courtyard
    ...Array.from({ length: 14 }, (_, i) => {
      const u = i / 13;
      return { x: lerp(0.8, -8.4, u), z: lerp(12.2, 9.6, u) + sin(u * pi) * 0.85, rot: -0.28 };
    }),
    // Beach stair planks down to the Coral Reef Jetty
    ...Array.from({ length: 9 }, (_, i) => {
      const u = i / 8;
      return { x: lerp(-13.2, -17.9, u), z: lerp(8.3, JETTY_SPEC.z, u), rot: 0 };
    }),
  ];
  for (const s of pathSegments) {
    const sy = walkTerrain(s.x, s.z);
    const plank = mesh(new T.BoxGeometry(0.62, 0.07, 1.18), woodDeck, s.x, sy + 0.045, s.z);
    plank.rotation.y = s.rot;
  }

  // 5. Walkable Coral Reef Snorkeling Jetty & Bobbing Wooden Outrigger Boat!
  const jetty = new T.Group();
  group.add(jetty);
  const jettyLen = JETTY_SPEC.xMax - JETTY_SPEC.xMin;
  const jettyMidX = (JETTY_SPEC.xMin + JETTY_SPEC.xMax) * 0.5;
  mesh(new T.BoxGeometry(jettyLen + 0.6, 0.14, JETTY_SPEC.halfW * 2), woodDeck, jettyMidX, JETTY_SPEC.deckY - 0.06, JETTY_SPEC.z, jetty);
  // Individual plank stripes + wooden pilings + warm amber pier lanterns
  for (let x = JETTY_SPEC.xMin; x <= JETTY_SPEC.xMax; x += 1.45) {
    for (const sz of [-0.78, 0.78]) {
      mesh(new T.CylinderGeometry(0.085, 0.10, 1.85, 6), woodDark, x, JETTY_SPEC.deckY - 0.72, JETTY_SPEC.z + sz, jetty);
    }
    if (abs((x - JETTY_SPEC.xMin) % 2.9) < 0.8) {
      mesh(new T.CylinderGeometry(0.055, 0.06, 0.92, 6), woodDark, x, JETTY_SPEC.deckY + 0.44, JETTY_SPEC.z - 0.84, jetty);
      mesh(new T.SphereGeometry(0.11, 8, 6), glowAmber, x, JETTY_SPEC.deckY + 0.96, JETTY_SPEC.z - 0.84, jetty);
    }
  }
  // End deck widening for sunset watching
  mesh(new T.BoxGeometry(2.1, 0.15, 2.75), woodDeck, JETTY_SPEC.xMin + 0.65, JETTY_SPEC.deckY - 0.05, JETTY_SPEC.z, jetty);

  // Charming wooden outrigger boat gently moored beside the snorkeling jetty
  const boat = new T.Group();
  boat.position.set(JETTY_SPEC.xMin + 1.9, sea(hypot(JETTY_SPEC.xMin + 1.9, JETTY_SPEC.z + 2.3)) + 0.05, JETTY_SPEC.z + 2.35);
  boat.rotation.y = 0.28;
  group.add(boat);
  const hull = mesh(new T.SphereGeometry(1, 12, 8), woodWarm, 0, 0.08, 0, boat);
  hull.scale.set(1.38, 0.28, 0.46);
  mesh(new T.BoxGeometry(1.5, 0.08, 0.66), creamCloth, 0, 0.22, 0, boat);
  // Outrigger float & crossbeams
  mesh(new T.CylinderGeometry(0.07, 0.07, 1.95, 8).rotateZ(pi / 2), woodDark, 0, 0.06, 1.05, boat);
  mesh(new T.BoxGeometry(0.08, 0.06, 1.05), woodDark, -0.45, 0.20, 0.55, boat);
  mesh(new T.BoxGeometry(0.08, 0.06, 1.05), woodDark, 0.45, 0.20, 0.55, boat);

  // 6. Sunlit Coral-Beach Umbrellas & Loungers along the widened West Beach
  for (const [bx, bz, col] of [
    [-18.8, 4.2, coralCloth],
    [-19.2, 11.4, mintCloth],
    [-17.8, 14.8, coralCloth],
  ]) {
    const by = walkTerrain(bx, bz);
    if (by > sea(hypot(bx, bz)) + 0.14) {
      mesh(new T.CylinderGeometry(0.04, 0.045, 1.55, 6), woodWarm, bx, by + 0.78, bz);
      mesh(new T.ConeGeometry(0.92, 0.34, 10), col, bx, by + 1.58, bz);
      mesh(new T.BoxGeometry(0.55, 0.08, 1.05), woodDeck, bx + 0.65, by + 0.14, bz + 0.25);
      mesh(new T.BoxGeometry(0.48, 0.06, 0.95), creamCloth, bx + 0.65, by + 0.20, bz + 0.25);
    }
  }

  // Batch all static resort meshes by material (~220 draw calls -> ~11!) while keeping animated water & boat intact
  group.updateMatrixWorld(true);
  const resortBuckets = new Map();
  const resortToRemove = [];
  group.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry || Array.isArray(obj.material)) return;
    if (obj === boat || obj.parent === boat || obj.material === poolShaderMat) return;
    const key = `${obj.material.id}|${obj.castShadow ? 1 : 0}|${obj.receiveShadow ? 1 : 0}`;
    let g = obj.geometry.index ? obj.geometry.toNonIndexed() : obj.geometry.clone();
    for (const a of Object.keys(g.attributes)) {
      if (a !== 'position' && a !== 'normal' && a !== 'uv') g.deleteAttribute(a);
    }
    if (!g.attributes.normal) g.computeVertexNormals();
    g.applyMatrix4(obj.matrixWorld);
    if (!resortBuckets.has(key)) {
      resortBuckets.set(key, { geos: [], mat: obj.material, castShadow: obj.castShadow, receiveShadow: obj.receiveShadow });
    }
    resortBuckets.get(key).geos.push(g);
    resortToRemove.push(obj);
  });
  for (const m of resortToRemove) {
    if (m.parent) m.parent.remove(m);
  }
  for (const b of resortBuckets.values()) {
    const merged = mergeGeometries(b.geos, false);
    for (const g of b.geos) g.dispose();
    if (!merged) continue;
    const m = new T.Mesh(merged, b.mat);
    m.castShadow = b.castShadow;
    m.receiveShadow = b.receiveShadow;
    group.add(m);
  }

  return {
    group,
    update(t) {
      if (poolShaderMat) poolShaderMat.uniforms.time.value = t;
      boat.position.y = sea(hypot(boat.position.x, boat.position.z)) + 0.06 + sin(t * 1.9) * 0.045;
      boat.rotation.z = sin(t * 1.5) * 0.045;
      boat.rotation.x = cos(t * 1.2) * 0.035;
    },
  };
}

export function tanna(styleManager = null, renderer = null) {
  const scene = new T.Scene();
  scene.background = color(0xf4d4b6);
  scene.fog = new T.FogExp2(0xf2d6c0, .0115);

  if (renderer) {
    scene.environment = createStorybookEnvMap(renderer, {
      sunCol: 0xffd598,
      skyTop: 0x4b74a8,
      skyMid: 0xb6cadc,
      warmHorizon: 0xf4caa2,
      coolGround: 0x413c5e,
    });
  }

  // SEASON-inspired South Pacific Golden-Hour Warm Apricot Key vs Luminous Lavender-Periwinkle Fill!
  const sun = new T.DirectionalLight(0xffcf94, 2.48);
  sun.position.set(-30, 17, 10);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: .1, far: 96 });
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.normalBias = .038;

  const coolFill = new T.DirectionalLight(0x889ed8, 0.86);
  coolFill.position.set(26, 15, -14);

  scene.add(sun, coolFill, new T.HemisphereLight(0xa4bae4, 0x4c4266, 0.84));

  const lightPhase={value:0};
  const sky = new T.Mesh(
    new T.SphereGeometry(185, 40, 24),
    new T.ShaderMaterial({
      uniforms:{dusk:lightPhase}, side: T.BackSide,
      depthWrite: false,
      vertexShader: 'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform float dusk; varying vec3 dir;
      void main(){vec3 d=normalize(dir);float l=distance(d,normalize(vec3(-.65,.24,-1.)));
      vec3 sky=mix(vec3(1.,.64,.39),vec3(.092,.39,.65),smoothstep(-.1,.65,d.y));
      sky=mix(sky,vec3(.012,.021,.085),dusk); gl_FragColor=vec4(sky+(1.-dusk)*vec3(1.,.71,.31)*(.17/(l+.11)+2.*(1.-smoothstep(.067,.072,l))),1.);
      #include <colorspace_fragment>
      }`,
    })
  );
  scene.add(sky);

  const land = new T.PlaneGeometry(92, 92, 280, 280).rotateX(-pi / 2);
  const p = land.attributes.position;
  const colors = [], c = new T.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    p.setY(i, terrain(x, z, c));
    colors.push(c.r, c.g, c.b);
  }
  const ix = land.index.array, faces = [];
  for (let j = 0; j < ix.length; j += 3) {
    const k = ix[j];
    if (hypot(p.getX(k), p.getZ(k)) < 45.7) faces.push(k, ix[j + 1], ix[j + 2]);
  }
  land.setIndex(faces);
  land.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  land.computeVertexNormals();
  const groundPBR = styleManager ? styleManager.getPBRSet(styleManager.grainMap) : null;
  const groundMat = new T.MeshStandardMaterial({
    vertexColors: true,
    normalMap: groundPBR ? groundPBR.normalMap : null,
    normalScale: groundPBR ? new T.Vector2(0.26, 0.26) : undefined,
    roughnessMap: groundPBR ? groundPBR.roughnessMap : null,
    metalnessMap: groundPBR ? groundPBR.metalnessMap : null,
    roughness: 0.92,
    metalness: 0.02,
    envMapIntensity: 0.36,
  });
  const ground = new T.Mesh(land, groundMat);
  ground.castShadow = false;
  ground.receiveShadow = true;
  scene.add(ground);

  const ocean = new T.Mesh(
    new T.SphereGeometry(ISLAND_RADIUS, 96, 64),
    new T.ShaderMaterial({
      uniforms: { time: { value: 0 }, dusk:lightPhase },
      vertexShader: 'varying vec3 v; varying vec3 vW; void main(){ v=position; vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform float dusk; uniform float time; varying vec3 v; varying vec3 vW;
      void main(){
        float a = atan(v.z, v.x), r = length(v.xz);
        float ah = atan(sin(a - 1.18), cos(a - 1.18));
        float rc = atan(sin(a - 2.74), cos(a - 2.74));
        float eb = atan(sin(a - 0.24), cos(a - 0.24));
        float coastR = 23.6 + 17.5*smoothstep(.04,.88,-sin(a)) + 1.35*sin(5.*a) + .62*cos(9.*a) + .24*sin(16.*a) - 1.75*cos(2.*a)
          + 2.65*exp(-pow(ah/0.42, 2.0)) - 0.85*exp(-pow(rc/0.36, 2.0)) + 1.45*exp(-pow(eb/0.45, 2.0));
        float d = r - coastR;
        float k = sin(v.z*11.+sin(v.x*1.8+v.z)+time*1.5) + sin(v.x*3.6+v.z*5.4-time);
        d += 28.*(1.-smoothstep(20.,28.,v.y));
        // Extra vivid turquoise inner coral reef along the western White Grass Resort bay!
        float reefGlow = smoothstep(0.1, 0.9, -v.x / max(1.0, r)) * (1.0 - smoothstep(0.5, 6.2, d));
        vec3 shallowCol = mix(vec3(.096,.57,.53), vec3(.14,.74,.70), reefGlow);
        vec3 c = mix(shallowCol, vec3(.019,.16,.33), smoothstep(.4, 6.2, d));
        c += .018*k + .28*smoothstep(1.88, 2., k);
        c += .62*(1.-smoothstep(.01, .18, abs(d - 1.1 - .14*k - .15*sin(time))));
        c = mix(vec3(.032,.21,.41), c, smoothstep(14., 26., v.y));
        vec3 n = normalize(v - vec3(0., 8., 0.) + vec3(0.06 * k, 0.0, 0.06 * cos(v.x * 5. + time)));
        vec3 sunD = normalize(vec3(-.80, .48, .28));
        vec3 eye = normalize(cameraPosition - vW);
        float fresnel = pow(1.0 - max(0.0, dot(n, eye)), 3.2);
        float ndhO = max(0.0, dot(n, normalize(sunD + eye)));
        // SEASON woodblock-style graphic golden sun ribbon across the waves!
        float spec = smoothstep(0.955, 0.992, ndhO) * 0.85 + pow(ndhO, 48.0) * 0.45;
        c *= .64 + .36*max(0., dot(n, sunD));
        c = mix(c, vec3(0.76, 0.82, 0.95), fresnel * 0.34);
        c += vec3(1.0, 0.88, 0.64) * spec * 1.15;
        gl_FragColor = vec4(c*(1.-.78*dusk), 1.);
        #include <colorspace_fragment>
      }`,
    })
  );
  const water = ocean.geometry.attributes.position;
  for (let i = 0; i < water.count; i++) {
    const r = hypot(water.getX(i), water.getZ(i));
    const y = water.getY(i);
    water.setY(i, y > 0 ? ISLAND_RADIUS + sea(r) : y + 8.2);
  }
  ocean.position.y = -ISLAND_RADIUS;
  scene.add(ocean);

  // Build White Grass Ocean Resort & Coral Beach Pier!
  const resort = buildWhiteGrassResort(scene, styleManager);

  // Lush tropical vegetation, volcanic stones & storybook ring clouds
  let seed = 257100;
  const rand = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
  const types = new Map(), o = new T.Object3D();
  function put(type, col, x, y, z, w, h, d, ry = 0, rz = 0, rx = 0) {
    if (!types.has(type)) types.set(type, []);
    o.position.set(x, y, z);
    o.rotation.set(rx, ry, rz, 'YXZ');
    o.scale.set(w, h, d);
    o.updateMatrix();
    types.get(type).push([o.matrix.clone(), color(col)]);
  }
  const leaf = new T.PlaneGeometry(2, 2, 10, 2);
  const lp = leaf.attributes.position;
  for (let i = 0; i < lp.count; i++) {
    const u = (lp.getX(i) + 1) / 2, b = lp.getY(i);
    lp.setXYZ(i, u, .23 * sin(pi * u) - .22 * u * u - .07 * abs(b), b * sin(u * pi) * (.17 + .025 * (i % 2)));
  }
  leaf.computeVertexNormals();

  for (let i = 0; i < 7600; i++) {
    const x = rand() * 76 - 38, z = rand() * 72 - 44;
    const y = walkTerrain(x, z), q = rim(x, z);
    const shoreDist = coast(x, z) - hypot(x, z);
    if (onRoute(x,z,1.25) || shoreDist < .45 || q < 2.2) continue;

    // Clear the extended airport plaza, runway, approach corridors & east-side runway camera dolly lane!
    if (airportStripMask(x, z) > 0.04) continue;
    const alx = (x - TANNA_AIRPORT.x) / TANNA_AIRPORT.scale;
    const alz = (z - TANNA_AIRPORT.z) / TANNA_AIRPORT.scale;
    if (alx > -7.2 && alx < 18.0 && alz > -15.5 && alz < 18.0) continue;

    // Clear the White Grass Resort buildings, pool, courtyard sightlines, boardwalk & west coral beach
    const inResortCore = x > -18.2 && x < -6.8 && z > 1.0 && z < 16.4;
    const onResortBeach = x < -17.2 && z > 1.0 && z < 16.5;
    const onBoardwalk = x > -9.2 && x < 1.6 && z > 8.2 && z < 13.8;
    if (inResortCore || onBoardwalk) continue;

    if (q < 10.6 || (x > 7 && z > -31 && z < -16)) {
      const s = .02 + rand() ** 5 * (q > 8.5 ? .14 : .28);
      put('stone', rand() < .55 ? 0x514851 : 0x756663, x, terrain(x, z), z, s, s * .56, s * .72, rand() * 6, rand());
      continue;
    }

    // Keep beaches wide & open; scatter palms gently along the upper beach fringe
    if (onResortBeach && shoreDist < 4.2) continue;
    if (x > 16.5 && z > -3 && z < 12 && shoreDist < 4.4) continue;
    if (i % 3) continue;

    const H = 1.7 + rand() * 3.1;
    if (i % 12 === 0) {
      const lean = rand() * .34 - .17;
      put('trunk', 0x97664a, x, y + H * .46, z, .14, H * 1.15, .14, 0, lean);
      const u = x - H * .96 * sin(lean);
      for (let j = 0; j < 13; j++) {
        const a = 2.4 * j, b = 1.18 + rand() * .94;
        put('leaf', [0x347355, 0x568838, 0x99b94e, 0x216453][j % 4], u, y + H, z, b, b, b, a, .7 - j * .093);
        if (j < 4) put('stone', 0xa17a31, u + .21 * cos(a), y + H - .22, z + .21 * sin(a), .15, .19, .15);
      }
    } else if (i % 33 === 0) {
      for (let j = 0; j < 13; j++) {
        const a = j * 2.4, dx = cos(a) * rand() * 1.52, dz = sin(a) * rand() * 1.52;
        put('trunk', 0x72513c, x + dx, y + 1, z + dz, .09, 3.8, .09, a, .1);
        put('stone', j % 2 ? 0x326646 : 0x538343, x + dx, y + 2.6 + rand(), z + dz, 1.25, .83, 1.16);
      }
    } else {
      for (let j = 0; j < 5; j++) put('leaf', j % 2 ? 0x65983e : 0x98b549, x, y - .05, z, .72, .94, .91, j * 2.4, .3 + j * .16);
      if (i % 5 === 0) put('stone', i % 10 === 0 ? 0xff794b : 0xffb3c1, x, y + .41, z, .12, .20, .10);
    }
  }

  // Hand-placed signature coconut palms & hibiscus blossoms framing White Grass Ocean Resort flanks
  for (const [px, pz, lean, H] of [
    [-16.8, 1.4, -0.22, 3.8],
    [-17.4, 5.4, -0.25, 4.1],
    [-17.2, 11.8, -0.20, 3.6],
    [-16.4, 15.6, -0.18, 4.2],
    [-7.0, 4.2, 0.16, 3.7],
    [-7.2, 14.8, 0.16, 4.0],
    [-12.8, 16.2, -0.12, 3.5],
  ]) {
    const py = walkTerrain(px, pz);
    put('trunk', 0x97664a, px, py + H * .46, pz, .14, H * 1.12, .14, 0, lean);
    const u = px - H * .94 * sin(lean);
    for (let j = 0; j < 13; j++) {
      const a = 2.4 * j, b = 1.22 + (j % 3) * 0.22;
      put('leaf', [0x347355, 0x568838, 0x99b94e, 0x216453][j % 4], u, py + H, pz, b, b, b, a, .7 - j * .09);
      if (j < 3) put('stone', 0xa17a31, u + .21 * cos(a), py + H - .22, pz + .21 * sin(a), .15, .19, .15);
    }
    // Hibiscus garden bush at palm base
    for (let j = 0; j < 4; j++) put('leaf', 0x528f42, px + .45 * cos(j * 1.6), py, pz + .45 * sin(j * 1.6), .58, .75, .75, j * 1.6, .35);
    put('stone', 0xff6f7c, px + .3, py + .38, pz + .2, .13, .16, .13);
  }

  for (let i = 0; i < 20; i++) {
    const a = i * 2.4;
    for (let j = 0; j < 8; j++) {
      put('cloud', 0xfff1e4, cos(a) * 66 + rand() * 14, 5 + i % 5 * 2.4 + rand() * 2, sin(a) * 66, 3.6 + rand() * 4.5, 1.2 + rand() * 2.2, 4.6);
    }
  }

  const geos = {
    leaf,
    cloud: new T.IcosahedronGeometry(1, 1),
    stone: new T.IcosahedronGeometry(1, 0),
    trunk: new T.CylinderGeometry(.62, 1, 1, 8),
  };
  for (const [type, data] of types) {
    const isCloud = type === 'cloud';
    const pbrTex = type === 'trunk' ? styleManager?.treeBarkMap : type === 'stone' ? styleManager?.stoneMasonryMap : type === 'leaf' ? styleManager?.foliageMap : null;
    const pbr = styleManager && pbrTex ? styleManager.getPBRSet(pbrTex) : null;
    const mat = isCloud
      ? new T.MeshLambertMaterial({ side: T.DoubleSide })
      : new T.MeshStandardMaterial({
          side: T.DoubleSide,
          normalMap: pbr ? pbr.normalMap : null,
          normalScale: pbr ? new T.Vector2(pbr.normalStrength * 0.65, pbr.normalStrength * 0.65) : undefined,
          roughnessMap: pbr ? pbr.roughnessMap : null,
          metalnessMap: pbr ? pbr.metalnessMap : null,
          roughness: type === 'leaf' ? 0.74 : type === 'stone' ? 0.82 : 0.90,
          metalness: type === 'stone' ? 0.03 : 0.0,
          envMapIntensity: type === 'leaf' ? 0.45 : 0.38,
        });
    const m = new T.InstancedMesh(geos[type], mat, data.length);
    data.forEach(([matrix, col], i) => { m.setMatrixAt(i, matrix); m.setColorAt(i, col); });
    m.name = type;
    m.castShadow = m.receiveShadow = !isCloud;
    scene.add(m);
  }

  // Dither only foreground foliage / buildings between the camera and the subject.
  // A view-space capsule also works for instanced palms and merged roof meshes.
  const focus={value:new T.Vector3(0,0,1)}, clearance={value:0};
  const configured=new Set();
  function screenObstacles(obj){
    if(!obj.isMesh || !obj.material?.isMeshStandardMaterial || configured.has(obj.material))return;
    configured.add(obj.material);
    obj.material.onBeforeCompile=shader=>{
      shader.uniforms.subjectView=focus;
      shader.uniforms.clearance=clearance;
      shader.fragmentShader='uniform vec3 subjectView; uniform float clearance;\n'+shader.fragmentShader;
      shader.fragmentShader=shader.fragmentShader.replace('#include <clipping_planes_fragment>', `
        #include <clipping_planes_fragment>
        if(clearance>0.0){
          float u=dot(-vViewPosition,subjectView)/max(.01,dot(subjectView,subjectView));
          if(u>0.0 && u<.98){
            float d=length(-vViewPosition-u*subjectView);
            float f=smoothstep(.65,1.,d/(clearance*(.43+.57*u)));
            if(f<fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))) discard;
          }
        }`);
    };
    obj.material.customProgramCacheKey=()=>'foreground-clearance-77';
  }
  resort.group.traverse(screenObstacles);
  for(const name of ['stone','trunk','leaf'])screenObstacles(scene.getObjectByName(name));
  const volcano = eruption(scene);
  const starPts = [];
  for (let i = 0; i < 2200; i++) {
    const a = rand() * 6.283, b = rand() * 2 - 1, r = Math.sqrt(1 - b * b);
    starPts.push(158 * r * sin(a), 158 * b, 158 * r * cos(a));
  }
  const stars = new T.Points(
    new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(starPts, 3)),
    new T.PointsMaterial({ color: 0xfff2cb, size: .32 })
  );
  stars.visible = false;
  scene.add(stars);
  const haze = scene.fog;

  return {
    scene,
    volcano,
    clearSight(cam,point,radius=0){
      clearance.value=radius;
      if(point){cam.updateMatrixWorld();focus.value.copy(point).applyMatrix4(cam.matrixWorldInverse);}
    },
    style(mode) {
      const clean=mode==='clean3d',paint=mode==='paint';
      groundMat.normalScale.setScalar(clean?.72:paint?.26:.05);
      groundMat.roughness=clean?.69:.97;
      groundMat.color.set(clean?0xffffff:paint?0xfff7eb:0xffedd2);
      haze.density=paint?.0115:clean?.006:.015;
    },
    setPhase(i) {
      const night=[.17,0,.35,.97][i];
      lightPhase.value=night;
      sun.intensity=[1.85,2.65,1.45,.32][i];
      sun.color.set([0xffd9b4,0xfff4dc,0xffa36a,0x95baff][i]);
      sun.position.set([-32,-12,28,14][i],[18,39,15,28][i],12);
      coolFill.intensity=.82-.43*night;
      scene.environmentIntensity=.88-.62*night;
      haze.color.set([0xf7d5bf,0xbedfee,0xfbb381,0x29335c][i]);
      stars.visible=i===3;
    },
    overview(on) {
      scene.fog = on ? null : haze;
      sky.visible = !on;
      stars.visible = on || lightPhase.value>.9;
      scene.getObjectByName('cloud').visible = !on;
      scene.background.set(on ? 0x172c4a : 0xf8d5b0);
    },
    update(dt, t) {
      ocean.material.uniforms.time.value = t;
      resort.update(t);
      volcano.update(dt, t, .14);
    },
  };
}
