import * as T from '../vendor/three.module.min.js';
import { createTicketPiggy } from './characters.js?v=78';
import { createNpcGazeController } from './npcGaze.js?v=78';
import {
  atHub, orient, hub, padHeight,
  RUNWAY_X, RUNWAY_Z_MIN, RUNWAY_Z_MAX, RUNWAY_LEN, RUNWAY_CENTER_Z, RUNWAY_WIDTH, PARK_Z,
} from './airfield.js?v=78';

const v = (...args) => new T.Vector3(...args);

function lettering(parent, text, x, y, z, width, height, flat = false, rotZ = 0) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = Math.round(1024 * height / width);
  const ctx = canvas.getContext('2d');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff2cb';
  ctx.font = 'bold ' + Math.round(canvas.height * .8) + 'px Georgia, "Microsoft YaHei", serif';
  ctx.fillText(text, 512, canvas.height * .53, 988);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const m = new T.Mesh(
    new T.PlaneGeometry(width, height),
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false })
  );
  m.position.set(x, y, z);
  if (flat) {
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = rotZ;
  }
  parent.add(m);
  return m;
}

function makeTicketCanvas(stamped = false) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 148;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff5dc';
  ctx.fillRect(0, 0, 256, 148);
  ctx.strokeStyle = '#d4b47c';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 244, 136);
  ctx.fillStyle = '#c85038';
  ctx.fillRect(10, 10, 236, 30);
  ctx.fillStyle = '#fff5dc';
  ctx.font = 'bold 16px Georgia, serif';
  ctx.fillText('PIGGY AIR  ✦  PASS', 22, 31);
  ctx.fillStyle = '#254250';
  ctx.font = 'bold 26px Georgia, serif';
  ctx.fillText('PIG  ✈  TAH', 24, 78);
  ctx.fillStyle = '#7b634a';
  ctx.font = 'bold 14px Georgia, serif';
  ctx.fillText('SEAT 01A · 01B   GATE A', 24, 112);
  ctx.setLineDash([5, 4]);
  ctx.strokeStyle = '#c9ab7a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(192, 42);
  ctx.lineTo(192, 134);
  ctx.stroke();
  if (stamped) {
    ctx.save();
    ctx.translate(166, 92);
    ctx.rotate(-0.26);
    ctx.strokeStyle = '#b93125';
    ctx.lineWidth = 5;
    ctx.setLineDash([]);
    ctx.strokeRect(-44, -22, 88, 44);
    ctx.fillStyle = '#b93125';
    ctx.font = 'bold 18px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('✓ OK', 0, 1);
    ctx.restore();
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

function createCounterProps(base) {
  const group = new T.Group();
  group.name = 'CheckInProps';
  base.add(group);

  // Open terracotta ink pad resting on the right side of the check-in desk
  const inkPad = new T.Group();
  inkPad.position.set(-1.72, 1.07, 0.92);
  const padCase = new T.Mesh(
    new T.BoxGeometry(0.24, 0.045, 0.18),
    new T.MeshStandardMaterial({ color: 0x344e59, roughness: 0.72 })
  );
  const padFelt = new T.Mesh(
    new T.BoxGeometry(0.19, 0.018, 0.13),
    new T.MeshStandardMaterial({ color: 0xb53429, roughness: 0.92 })
  );
  padFelt.position.y = 0.026;
  inkPad.add(padCase, padFelt);
  group.add(inkPad);

  // Wooden rubber stamp with warm brass collar sitting beside the ink pad
  const stamp = new T.Group();
  const stampRestPos = new T.Vector3(-1.98, 1.07, 0.88);
  stamp.position.copy(stampRestPos);
  const stampBase = new T.Mesh(
    new T.BoxGeometry(0.15, 0.045, 0.11),
    new T.MeshStandardMaterial({ color: 0x8f5638, roughness: 0.65 })
  );
  stampBase.position.y = 0.024;
  const stampPad = new T.Mesh(
    new T.BoxGeometry(0.14, 0.014, 0.10),
    new T.MeshStandardMaterial({ color: 0xaa3025, roughness: 0.9 })
  );
  stampPad.position.y = 0.006;
  const stampCollar = new T.Mesh(
    new T.CylinderGeometry(0.032, 0.042, 0.045, 10),
    new T.MeshStandardMaterial({ color: 0xe6b554, roughness: 0.42, metalness: 0.3 })
  );
  stampCollar.position.y = 0.068;
  const stampHandle = new T.Mesh(
    new T.CylinderGeometry(0.042, 0.028, 0.16, 10),
    new T.MeshStandardMaterial({ color: 0xa4633f, roughness: 0.58 })
  );
  stampHandle.position.y = 0.165;
  const stampKnob = new T.Mesh(
    new T.SphereGeometry(0.052, 10, 8),
    new T.MeshStandardMaterial({ color: 0xb97149, roughness: 0.52 })
  );
  stampKnob.position.y = 0.255;
  stamp.add(stampBase, stampPad, stampCollar, stampHandle, stampKnob);
  stamp.traverse((m) => { if (m.isMesh) m.castShadow = true; });
  group.add(stamp);

  // Double boarding pass 3D ticket prop (visible & animated during check-in!)
  const texPlain = makeTicketCanvas(false);
  const texStamped = makeTicketCanvas(true);
  const ticketMatTop = new T.MeshStandardMaterial({ map: texPlain, roughness: 0.78 });
  const ticketMatSide = new T.MeshStandardMaterial({ color: 0xf4dfb6, roughness: 0.85 });
  const ticket = new T.Mesh(
    new T.BoxGeometry(0.42, 0.018, 0.24),
    [ticketMatSide, ticketMatSide, ticketMatTop, ticketMatTop, ticketMatSide, ticketMatSide]
  );
  ticket.castShadow = true;
  ticket.visible = false;
  group.add(ticket);

  // Celebratory ink & gold sparkle burst right where the stamp lands
  const burstGroup = new T.Group();
  burstGroup.visible = false;
  const burstMotes = [];
  for (let i = 0; i < 10; i++) {
    const mote = new T.Mesh(
      new T.OctahedronGeometry(0.036, 0),
      new T.MeshBasicMaterial({ color: i % 2 ? 0xffd76a : 0xd64838, transparent: true, opacity: 1 })
    );
    burstGroup.add(mote);
    burstMotes.push({ mesh: mote, angle: (i / 10) * Math.PI * 2, speed: 0.42 + (i % 3) * 0.14 });
  }
  group.add(burstGroup);

  return {
    group,
    inkPad,
    stamp,
    stampRestPos,
    ticket,
    setStamped(stamped) {
      ticketMatTop.map = stamped ? texStamped : texPlain;
      ticketMatTop.needsUpdate = true;
    },
    updateBurst(center, progress) {
      if (progress <= 0 || progress >= 1) {
        burstGroup.visible = false;
        return;
      }
      burstGroup.visible = true;
      burstGroup.position.copy(center);
      const fade = 1 - progress;
      for (const m of burstMotes) {
        const rad = progress * m.speed;
        m.mesh.position.set(
          Math.cos(m.angle) * rad,
          Math.sin(progress * Math.PI) * 0.28 + 0.04,
          Math.sin(m.angle) * rad
        );
        m.mesh.scale.setScalar(0.5 + fade * 0.85);
        m.mesh.rotation.y = progress * 5;
        m.mesh.material.opacity = fade;
      }
    },
    reset() {
      ticket.visible = false;
      ticket.rotation.set(0, 0, 0);
      ticket.scale.setScalar(1);
      stamp.position.copy(stampRestPos);
      stamp.rotation.set(0, 0, 0);
      burstGroup.visible = false;
      this.setStamped(false);
    },
  };
}

export function airport(scene, assets, style, world, localPlacement = null) {
  const local = !world;
  const base = new T.Group();
  scene.add(base);
  if (local) {
    const lp = localPlacement || { x: 4.6, y: 0.24, z: 12.6, scale: 0.74 };
    base.position.set(lp.x, lp.y, lp.z);
    base.scale.setScalar(lp.scale);
  } else {
    base.position.copy(hub).multiplyScalar(padHeight + .075);
    base.quaternion.copy(orient);
    for (const x of [-6, -4.2, -2.3, -.4, 1.4]) world.colliders.push({ dir: atHub(x, -1.7), radius: 1.65, label: 'terminal' });
    world.colliders.push(
      { dir: atHub(-2.3, .7), radius: 1.03, label: 'desk' },
      { dir: atHub(RUNWAY_X, PARK_Z), radius: 1.32, label: 'otter' }
    );
  }

  const clone = name => assets.getObjectByName(name).clone(true);
  const boxes = new Map();
  function box(c, x, y, z, w, h, d) {
    if (!boxes.has(c)) boxes.set(c, []);
    boxes.get(c).push(new T.Matrix4().makeScale(w, h, d).setPosition(x, y, z));
  }

  const term = clone(local ? 'Outpost' : 'Terminal');
  term.position.set(-2.3, 0, -1.6);
  base.add(term);
  lettering(
    base,
    local ? 'T A N N A   •   T A H' : '猪 猪 国 国 际 机 场    ✦    P I G G Y   A I R',
    -2.3, 2.61, 1.012, local ? 3.85 : 7.8, .43
  );

  const clerk = createTicketPiggy(style);
  clerk.root.position.set(-2.3, .27, .28);
  base.add(clerk.root);
  const clerkGaze = createNpcGazeController({
    baseYaw: 0,
    engageDist: local ? 6.4 : 7.2,
    disengageDist: local ? 8.2 : 9.0,
    maxHeadYaw: 0.68,
    bodyStartYaw: 0.36,
    bodyStopYaw: 0.09,
    maxBodyOffset: 1.15,
    eyeHeight: 1.04,
  });

  const props = createCounterProps(base);

  const cream = 0xffedcc, red = 0xce4933, navy = 0x344e59, green = 0x67d889, amber = 0xffbb4a;
  // Terminal plaza stone paving
  box(0xc5b598, -2.25, -.098, .35, 10.45, .2, 8.5);
  for (let i = -7; i <= 2; i++) box(0xac9f86, i, .008, .35, .018, .01, 8.48);
  for (let i = -3; i < 5; i++) box(0xac9f86, -2.25, .008, i, 10.45, .01, .018);

  // Taxiway connector linking terminal apron to extended runway
  box(local ? 0x90867b : 0x516574, 2.95, -.086, PARK_Z, 2.2, .22, 3.6);
  box(0xf0c96e, 2.95, .036, PARK_Z, 1.65, .018, .12);

  // Extended 26-unit runway surface (z from RUNWAY_Z_MIN=-12 to RUNWAY_Z_MAX=+14)
  box(local ? 0x90867b : 0x516574, RUNWAY_X, -.084, RUNWAY_CENTER_Z, RUNWAY_WIDTH, .23, RUNWAY_LEN);

  // Dashed centerline stripes along the full extended runway
  for (let z = RUNWAY_Z_MIN + 2.8; z <= RUNWAY_Z_MAX - 2.7; z += 1.45) {
    box(cream, RUNWAY_X, .04, z, .10, .02, .78);
  }

  // Aiming point touchdown markers at both ends
  for (const tz of [RUNWAY_Z_MIN + 4.4, RUNWAY_Z_MAX - 4.4]) {
    for (const s of [-1, 1]) {
      box(cream, RUNWAY_X + s * 1.18, .04, tz, .42, .02, 1.65);
    }
  }

  // Full-length edge lines, dual-end piano-key thresholds & extended edge/threshold lights
  for (const s of [-1, 1]) {
    box(cream, RUNWAY_X + s * 2.76, .04, RUNWAY_CENTER_Z, .08, .02, RUNWAY_LEN - 0.16);
    for (let j = -4; j <= 4; j++) {
      box(cream, RUNWAY_X + j * .51, .04, RUNWAY_Z_MIN + 0.92, .24, .02, 1.16);
      box(cream, RUNWAY_X + j * .51, .04, RUNWAY_Z_MAX - 0.92, .24, .02, 1.16);
    }
    for (let z = RUNWAY_Z_MIN + 0.4; z <= RUNWAY_Z_MAX - 0.3; z += 1.62) {
      box(navy, RUNWAY_X + s * 2.95, .13, z, .12, .19, .12);
      box(amber, RUNWAY_X + s * 2.95, .26, z, .16, .088, .16);
    }
  }
  // End threshold green/red bar lights
  for (let j = -2; j <= 2; j++) {
    if (j === 0) continue;
    box(navy, RUNWAY_X + j * 1.05, .12, RUNWAY_Z_MIN - 0.08, .11, .16, .11);
    box(green, RUNWAY_X + j * 1.05, .23, RUNWAY_Z_MIN - 0.08, .15, .08, .15);
    box(navy, RUNWAY_X + j * 1.05, .12, RUNWAY_Z_MAX + 0.08, .11, .16, .11);
    box(red, RUNWAY_X + j * 1.05, .23, RUNWAY_Z_MAX + 0.08, .15, .08, .15);
  }

  // Runway numbers at both ends (18 at +Z end, 36 at -Z end)
  lettering(base, '18', RUNWAY_X, .064, RUNWAY_Z_MAX - 2.25, 1.24, .90, true, 0);
  lettering(base, '36', RUNWAY_X, .064, RUNWAY_Z_MIN + 2.25, 1.24, .90, true, Math.PI);

  // Windsock pole
  for (let j = 0; j < 5; j++) box(j % 2 ? cream : red, -7.3, 3.9 - .069 * j, 2.1 + .28 * j, .45 - j * .044, .45 - j * .044, .285);
  box(navy, -7.3, 1.96, 2.1, .075, 3.92, .075);

  if (!local) {
    // Timber edging, clipped shrubs and amber garden lights flanking the plaza.
    for (const [start, end, z] of [[-7.43, -4.25, 5.45], [-.68, 1.56, 5.45], [-7.43, 1.55, -4.24]]) {
      const width = end - start;
      box(0x936044, (start + end) / 2, .18, z, width, .47, .76);
      box(0xedbd76, (start + end) / 2, .43, z, width + .09, .075, .85);
      const n = Math.floor(width / .28);
      for (let j = 0; j < n; j++) {
        const x = start + .19 + j * .28;
        box([0x39795c, 0x49864f, 0x609756][j % 3], x, .59, z, .31, .38 + .14 * Math.cos(j * 3.9), .61);
        for (const sign of [-1, 1]) box([0xff9661, 0xffe4a4, 0xf4b433][j % 3], x, .84 + .08 * Math.cos(j * 4), z + .18 * sign, .14, .12, .12);
      }
      for (const x of [start, end]) {
        box(navy, x, .54, z, .095, 1.17, .095);
        box(0xffd176, x, 1.22, z, .24, .31, .24);
        box(navy, x, 1.4, z, .31, .07, .31);
      }
      for (let x = start + .36; x < end; x += .76) world.colliders.push({ dir: atHub(x, z), radius: .46, label: 'planter' });
    }
    for (const [i, x] of [-6, -4.72, 1.03].entries()) {
      box(navy, x, .95, 3.8, .075, 1.9, .075);
      box(navy, x, 1.81, 3.8, 1.12, .54, .105);
      lettering(base, ['B • USA', 'C • AUS', 'A • TAH'][i], x, 1.81, 3.865, 1, .3);
      box(0xf5b04d, x, 2.1, 3.8, 1.12, .055, .11);
    }
    for (let j = 0; j < 3; j++) {
      const z = -5.9 + j * .55;
      box([red, navy, 0x377d73][j], .28, .41, z, .86, .68, .49);
      box(cream, .28, .76, z, .26, .065, .09);
      for (const dx of [-.32, .32]) box(0x30303b, .28 + dx, .09, z, .085, .15, .26);
    }
  }

  for (const [c, mats] of boxes) {
    const isLight = c === amber || c === green || c === 0xffd176;
    const isMetal = c === navy || c === 0x30303b;
    const isAsphaltOrStone = c === 0x516574 || c === 0x90867b || c === 0xc5b598 || c === 0xac9f86;
    const isWood = c === 0x936044 || c === 0xedbd76;
    const pbrTex = isMetal
      ? style?.brushedMetalMap
      : isAsphaltOrStone
        ? style?.stoneMasonryMap
        : isWood
          ? style?.woodPlankMap
          : style?.plasterStuccoMap;
    const pbr = !isLight && style && pbrTex ? style.getPBRSet(pbrTex) : null;
    const mesh = new T.InstancedMesh(
      new T.BoxGeometry(),
      new T.MeshStandardMaterial({
        color: c,
        normalMap: pbr ? pbr.normalMap : null,
        normalScale: pbr ? new T.Vector2(pbr.normalStrength * 0.68, pbr.normalStrength * 0.68) : undefined,
        roughnessMap: pbr ? pbr.roughnessMap : null,
        metalnessMap: pbr ? pbr.metalnessMap : null,
        roughness: isLight ? 0.25 : isMetal ? 0.38 : isAsphaltOrStone ? 0.78 : 0.82,
        metalness: isMetal ? 0.64 : isAsphaltOrStone ? 0.04 : 0.02,
        envMapIntensity: isMetal ? 0.95 : 0.52,
        emissive: isLight ? c : 0x000000,
        emissiveIntensity: isLight ? 0.68 : 0,
      }),
      mats.length
    );
    mats.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.castShadow = !isLight;
    mesh.receiveShadow = true;
    base.add(mesh);
  }

  const plane = clone('Otter');
  plane.position.set(RUNWAY_X, .065, PARK_Z);
  // On Tanna Island, parked nose points toward Mount Yasur volcano (-Z, rotation.y = PI)!
  plane.rotation.set(0, local ? Math.PI : 0, 0);
  base.add(plane);

  const travellers = new T.Group();
  travellers.name = 'Travellers';
  travellers.visible = false;
  plane.add(travellers);
  function detail(c, x, y, z, w, h, d) {
    const m = new T.Mesh(new T.SphereGeometry(1, 12, 8), new T.MeshLambertMaterial({ color: c }));
    m.scale.set(w, h, d);
    m.position.set(x, y, z);
    travellers.add(m);
  }
  for (const s of [-1, 1]) {
    const z = s > 0 ? .86 : .41;
    detail(0xffd6c2, .59 * s, 1.27, z, .057, .13, .13);
    detail(0xff9186, .647 * s, 1.25, z, .023, .04, .06);
    for (const side of [-1, 1]) {
      detail(0x1f2331, .647 * s, 1.305, z + .056 * side, .012, .016, .016);
      detail(0xe99588, .59 * s, 1.38, z + .085 * side, .036, .049, .036);
    }
    if (s > 0) detail(0xffb431, .595, 1.404, z, .042, .05, .069);
  }
  const rotors = [-1, 1].map(s => {
    const m = clone('Rotor');
    m.position.set(s * 1.31, 1.57, 1.49);
    plane.add(m);
    return m;
  });
  // Spinner caps, navigation lenses and a soft propeller disc during flight.
  for(const [i,rotor] of rotors.entries()){
    const cap=new T.Mesh(new T.SphereGeometry(.115,16,10),new T.MeshStandardMaterial({color:0xe9b560,metalness:.38}));
    cap.scale.z=1.5; cap.position.z=.09;rotor.add(cap);
    const lens=new T.Mesh(new T.SphereGeometry(.058,10,8),new T.MeshBasicMaterial({color:i?0x82ffc7:0xff5848}));
    lens.position.set((i?1:-1)*1.31,1.81,1.03);plane.add(lens);
    const disc=new T.Mesh(new T.RingGeometry(.14,.78,36),new T.MeshBasicMaterial({color:0xffedc5,transparent:true,opacity:.092,depthWrite:false,side:T.DoubleSide}));
    disc.position.copy(rotor.position);disc.name='propWash';disc.visible=false;plane.add(disc);
  }
  const metalPBR = style ? style.getPBRSet(style.brushedMetalMap) : null;
  const stuccoPBR = style ? style.getPBRSet(style.plasterStuccoMap) : null;
  for (const obj of [plane, term]) {
    const isPlane = obj === plane;
    obj.traverse(m => {
      if (m.isMesh) {
        m.castShadow = m.receiveShadow = true;
        m.material.side = T.DoubleSide;
        if (m.material.isMeshStandardMaterial) {
          const pbr = isPlane ? metalPBR : stuccoPBR;
          if (pbr && !m.material.normalMap) {
            m.material.normalMap = pbr.normalMap;
            m.material.normalScale = new T.Vector2(isPlane ? 0.16 : 0.24, isPlane ? 0.16 : 0.24);
            m.material.roughnessMap = pbr.roughnessMap;
            if (isPlane) m.material.metalnessMap = pbr.metalnessMap;
          }
          m.material.roughness = isPlane ? 0.44 : 0.78;
          m.material.metalness = isPlane ? 0.26 : 0.04;
          m.material.envMapIntensity = isPlane ? 0.92 : 0.48;
          m.material.needsUpdate = true;
        }
      }
    });
  }
  for (const r of rotors) {
    r.traverse(m => {
      if (m.isMesh && m.material.isMeshStandardMaterial) {
        m.material.roughness = 0.26;
        m.material.metalness = 0.76;
        m.material.envMapIntensity = 1.10;
      }
    });
  }

  // Warm cozy terminal plaza light that glows softly at dusk/night/twilight so check-in piggies
  // standing beneath the glowing terminal windows & garden lamps are warmly illuminated!
  let plazaLight = null;
  if (!local) {
    plazaLight = new T.PointLight(0xffcb82, 0, 18, 1.4);
    plazaLight.position.set(-1.6, 3.2, 2.6);
    base.add(plazaLight);
  }

  return {
    base,
    plane,
    rotors,
    clerk,
    clerkGaze,
    props,
    plazaLight,
    parkZ: PARK_Z,
    parkHeading: local ? Math.PI : 0,
    point: (x, y, z) => base.localToWorld(v(x, y, z)),
  };
}
