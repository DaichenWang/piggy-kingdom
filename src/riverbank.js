import * as THREE from '../vendor/three.module.min.js';

// A clump is a single tuft of tapered, folded blades. Dark bases root it
// in the bank; a few pale tips stand out against the water.
function sedgeGeometry(random) {
  const points = [], colors = [];
  const root = new THREE.Color(0x456443);
  const tip = new THREE.Color(0xe5d777);
  const mid = new THREE.Color(0x9dc74e);
  const vertex = (p, color) => {
    points.push(p.x, p.y, p.z);
    colors.push(color.r, color.g, color.b);
  };
  for (let i = 0; i < 13; ++i) {
    const a = i * 2.4;
    const out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
    const side = new THREE.Vector3(-out.z, 0, out.x);
    const h = .32 + random()*.55;
    const bend = .64 - h*.58;
    const foot = out.clone().multiplyScalar(random()*.10);
    const knee = out.clone().multiplyScalar(.42*bend).setY(h*.63);
    const end = out.clone().multiplyScalar(bend).setY(h);
    const l = knee.clone().addScaledVector(side,-.037);
    const r = knee.clone().addScaledVector(side,.037);
    const base = foot.clone().addScaledVector(side,-.018);
    const blade = i%3 === 0 ? tip : mid;
    vertex(base,root); vertex(l,mid); vertex(r,mid);
    vertex(base,root); vertex(r,mid); vertex(foot.addScaledVector(side,.018),root);
    vertex(l,mid); vertex(end,blade); vertex(r,mid);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(points,3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors,3));
  geo.computeVertexNormals();
  return geo;
}

// Use the same shoreline samples as the water. Build two batches only once;
// no moving colliders or random changes between visits.
export function dressBanks(scene, style, terrain, waterRadius, sample, lake) {
  let seed = 70421;
  const random = () => ((seed = Math.imul(seed,1664525) + 1013904223 | 0) >>> 0) / 4294967296;
  const positions = terrain.attributes.position;
  const up = new THREE.Vector3(0,1,0), center = new THREE.Vector3();
  const stones = [], reeds = [];
  const dummy = new THREE.Object3D();
  const palette = [0xa89879,0x817569,0xc4b99e,0x89978a,0x8e8480];
  for (let i = 0; i < positions.count; i++) {
    center.fromBufferAttribute(positions,i);
    if (Math.abs(center.length()-waterRadius) > .085) continue;
    center.normalize();
    const patch = Math.sin(center.x*28+center.z*12) + Math.cos(center.y*35-center.z*17);
    if (random() > (patch > -.18 ? .068 : .012)) continue;
    const count = 3 + Math.floor(random()*6);
    const plant = random() < .44;
    for (let j = 0; j < count; ++j) {
      const n = center.clone().addScaledVector(new THREE.Vector3(
        random()-.5,random()-.5,random()-.5), (j ? 1.55 : .15)/waterRadius).normalize();
      const radius = sample(n).radius;
      const height = radius - waterRadius;
      if (height < -.19 || height > .27 || n.distanceTo(lake) < .085) continue;
      const reed = plant && j < 3 && height > -.08 && n.distanceTo(lake) > .106;
      const size = reed ? .52+random()*.57 : j===0 ? .21+random()*.15 : .042+random()*.122;
      dummy.position.copy(n).multiplyScalar(radius - (reed ? .068 : size*.14));
      dummy.quaternion.setFromUnitVectors(up,n);
      dummy.rotateY(random()*Math.PI*2);
      if (reed) dummy.scale.setScalar(size);
      else dummy.scale.set(size,size*(.42+.26*random()),size*(.55+.36*random()));
      dummy.updateMatrix();
      const color = reed ? 0xffffff : palette[Math.floor(random()*palette.length)];
      (reed ? reeds : stones).push([dummy.matrix.clone(),new THREE.Color(color)]);
    }
  }
  function batch(name, data, geometry, options) {
    const { toonMat, stdMat } = style.createMaterial({ useGrain:false, rimStrength:.08, ...options });
    const mesh = new THREE.InstancedMesh(geometry,toonMat,data.length);
    mesh.name = name;
    data.forEach(([transform,color],i) => {
      mesh.setMatrixAt(i,transform);
      mesh.setColorAt(i,color);
    });
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    style.registerMesh(mesh,toonMat,stdMat);
    scene.add(mesh);
  }
  batch('River stones',stones,new THREE.IcosahedronGeometry(1,0),{});
  batch('Water sedge',reeds,sedgeGeometry(random),{ side:THREE.DoubleSide, vertexColors:true, foliage:true });
}
