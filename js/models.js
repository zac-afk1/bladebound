// Bladebound model builders. Every model is built in code from Three.js primitives.
// Geometry and materials are cached. Enemy models clone their materials so hit flashes stay local.

import * as THREE from './vendor/three.module.js';

const geoCache = new Map();
const matCache = new Map();

export const COLORS = {
  steel: 0x7f9cc2, steelLight: 0xb7cbe4, steelDark: 0x3b4d68,
  gold: 0xf2c14e, goldLight: 0xffe18a, crimson: 0xb52b3d, capeDark: 0x7a1c2c,
  leather: 0x6a4527, leatherDark: 0x3f2a1b, wood: 0x8a5a33, woodDark: 0x59381f,
  stone: 0x47536b, stoneLight: 0x62718d, stoneDark: 0x2c3548, iron: 0x343b4a,
  bone: 0xe9dfc4, boneDark: 0xb9ac8d, slime: 0x69cf43, slimeDark: 0x31853a,
  slimeLight: 0xb4f06a, bat: 0x6f3da8, batDark: 0x3c2064, batWing: 0x8f50c9,
};

function getGeo(key, make) {
  let geo = geoCache.get(key);
  if (!geo) { geo = make(); geoCache.set(key, geo); }
  return geo;
}
const boxG = (w, h, d) => getGeo(`b:${w}:${h}:${d}`, () => new THREE.BoxGeometry(w, h, d));
const cylG = (rt, rb, h, s = 8) => getGeo(`c:${rt}:${rb}:${h}:${s}`, () => new THREE.CylinderGeometry(rt, rb, h, s));
const coneG = (r, h, s = 5) => getGeo(`k:${r}:${h}:${s}`, () => new THREE.ConeGeometry(r, h, s));
const icoG = (r, d = 0) => getGeo(`i:${r}:${d}`, () => new THREE.IcosahedronGeometry(r, d));
const octaG = (r) => getGeo(`o:${r}`, () => new THREE.OctahedronGeometry(r, 0));
const ringG = (ri, ro, s = 24) => getGeo(`r:${ri}:${ro}:${s}`, () => new THREE.RingGeometry(ri, ro, s));
const sphG = (r, w = 8, h = 6) => getGeo(`s:${r}:${w}:${h}`, () => new THREE.SphereGeometry(r, w, h));

function lam(color, opts = {}) {
  const key = `l:${color}:${JSON.stringify(opts)}`;
  let mat = matCache.get(key);
  if (!mat) {
    mat = new THREE.MeshLambertMaterial({ color, flatShading: true, ...opts });
    matCache.set(key, mat);
  }
  return mat;
}
function basic(color, opts = {}) {
  const key = `m:${color}:${JSON.stringify(opts)}`;
  let mat = matCache.get(key);
  if (!mat) {
    mat = new THREE.MeshBasicMaterial({ color, ...opts });
    matCache.set(key, mat);
  }
  return mat;
}
function mesh(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
}
function part(parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = mesh(geo, mat, x, y, z);
  m.rotation.set(rx, ry, rz);
  parent.add(m);
  return m;
}
function shadows(root, cast = true, receive = false) {
  root.traverse((o) => {
    if (o.isMesh) { o.castShadow = cast; o.receiveShadow = receive; }
  });
  return root;
}

/** Give a model private Lambert materials and remember their original glow. */
export function isolateMaterials(root) {
  const mats = [];
  const map = new Map();
  root.traverse((o) => {
    if (!o.isMesh || !o.material || !o.material.isMeshLambertMaterial) return;
    let copy = map.get(o.material);
    if (!copy) {
      copy = o.material.clone();
      copy.userData.baseEmissive = copy.emissive.getHex();
      copy.userData.baseEmissiveIntensity = copy.emissiveIntensity;
      map.set(o.material, copy);
      mats.push(copy);
    }
    o.material = copy;
  });
  root.userData.mats = mats;
  return mats;
}

/** Set every isolated material on a model to a flat flash colour. */
export function setFlash(root, active, color = 0xffffff) {
  const mats = root.userData.mats || [];
  for (const mat of mats) {
    if (active) {
      mat.emissive.setHex(color);
      mat.emissiveIntensity = 1;
    } else {
      mat.emissive.setHex(mat.userData.baseEmissive ?? 0x000000);
      mat.emissiveIntensity = mat.userData.baseEmissiveIntensity ?? 1;
    }
  }
}

function hash2(x, y, seed) {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

/** One vertex-coloured flagstone floor. palette = [dark tile, light tile, accent tile, grout]. */
export function makeFloor(width, depth, palette, seed = 0) {
  const cols = Math.max(1, Math.round(width / 2.2));
  const rows = Math.max(1, Math.round(depth / 2.2));
  const tw = width / cols;
  const td = depth / rows;
  const colors = palette.map((c) => new THREE.Color(c));
  const pos = [];
  const nor = [];
  const col = [];
  const x0 = -width / 2;
  const z0 = -depth / 2;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const h = hash2(c, r, seed);
      const base = colors[(r + c) % 2];
      const tint = h > 0.86 ? colors[2] : (h < 0.1 ? colors[3] : base);
      const ax = x0 + c * tw, bx = ax + tw, az = z0 + r * td, bz = az + td;
      // Slight inset gives a dark grout line between slabs.
      const g = 0.025;
      const v = [
        ax + g, 0, az + g, ax + g, 0, bz - g, bx - g, 0, az + g,
        bx - g, 0, az + g, ax + g, 0, bz - g, bx - g, 0, bz - g,
      ];
      for (let i = 0; i < 6; i++) {
        pos.push(v[i * 3], v[i * 3 + 1], v[i * 3 + 2]);
        nor.push(0, 1, 0);
        col.push(tint.r, tint.g, tint.b);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const floor = new THREE.Mesh(geo, lam(0xffffff, { vertexColors: true }));
  floor.receiveShadow = true;
  return floor;
}

/** Hero knight. Returns a root with named joints in userData. */
export function makeHero() {
  const root = new THREE.Group();
  root.name = 'hero';
  const rollPivot = new THREE.Group();
  rollPivot.position.y = 0.95;
  root.add(rollPivot);
  const rig = new THREE.Group();
  rig.position.y = -0.95;
  rollPivot.add(rig);

  const steel = lam(COLORS.steel);
  const steelLight = lam(COLORS.steelLight);
  const steelDark = lam(COLORS.steelDark);
  const gold = lam(COLORS.gold);
  const crimson = lam(COLORS.crimson);
  const capeMat = lam(COLORS.capeDark);
  const leather = lam(COLORS.leather);
  const leatherDark = lam(COLORS.leatherDark);
  const bladeMat = lam(0xeaf2fb, { emissive: 0x1c2c40, emissiveIntensity: 0.55 });
  const glowGold = basic(0xffd76a);

  // Cape hangs from the shoulders.
  const cape = new THREE.Group();
  cape.position.set(0, 0.36, -0.25);
  part(cape, boxG(0.72, 0.96, 0.06), crimson, 0, -0.44, -0.04);
  part(cape, boxG(0.24, 0.78, 0.055), capeMat, -0.28, -0.36, -0.03, 0, 0, -0.08);
  part(cape, boxG(0.24, 0.78, 0.055), capeMat, 0.28, -0.36, -0.03, 0, 0, 0.08);
  part(cape, boxG(0.74, 0.07, 0.07), gold, 0, -0.9, -0.04);

  // Torso group pivots at the waist so slashes can twist the chest.
  const torso = new THREE.Group();
  torso.position.y = 1.26;
  torso.add(cape);
  part(torso, boxG(0.5, 0.28, 0.36), leatherDark, 0, -0.22, 0);
  part(torso, boxG(0.64, 0.12, 0.46), leather, 0, -0.4, 0);
  part(torso, boxG(0.17, 0.16, 0.06), gold, 0, -0.4, 0.24);
  const chest = part(torso, boxG(0.74, 0.62, 0.44), steel, 0, 0.13, 0);
  part(torso, boxG(0.78, 0.08, 0.47), steelLight, 0, 0.43, 0);
  part(torso, boxG(0.09, 0.56, 0.05), gold, 0, 0.13, 0.235);
  part(torso, boxG(0.74, 0.07, 0.05), gold, 0, -0.13, 0.235);
  part(torso, octaG(0.105), lam(COLORS.crimson, { emissive: 0x50101a, emissiveIntensity: 0.5 }), 0, 0.22, 0.265).scale.set(0.9, 1.15, 0.35);
  // Pauldrons stay on the torso; the arms swing under them.
  for (const side of [-1, 1]) {
    part(torso, boxG(0.34, 0.2, 0.46), steel, side * 0.48, 0.4, 0);
    part(torso, boxG(0.37, 0.06, 0.5), gold, side * 0.48, 0.51, 0);
    part(torso, boxG(0.3, 0.12, 0.42), steelLight, side * 0.52, 0.29, 0, 0, 0, side * 0.16);
  }
  rig.add(torso);

  // Head.
  const head = new THREE.Group();
  head.position.set(0, 1.85, 0);
  part(head, boxG(0.2, 0.18, 0.2), steelDark, 0, -0.27, 0);
  part(head, icoG(0.29, 1), steel, 0, 0, 0).scale.set(0.92, 1.0, 0.94);
  part(head, boxG(0.34, 0.22, 0.08), steelDark, 0, -0.06, 0.23);
  part(head, boxG(0.28, 0.08, 0.1), steelLight, 0, 0.11, 0.22);
  part(head, boxG(0.09, 0.036, 0.03), glowGold, -0.09, -0.015, 0.28);
  part(head, boxG(0.09, 0.036, 0.03), glowGold, 0.09, -0.015, 0.28);
  for (const side of [-1, 1]) {
    part(head, boxG(0.09, 0.26, 0.3), steel, side * 0.27, -0.09, 0.02);
    part(head, boxG(0.09, 0.07, 0.32), gold, side * 0.275, 0.05, 0.02);
  }
  part(head, boxG(0.075, 0.1, 0.52), gold, 0, 0.27, 0);
  part(head, boxG(0.15, 0.17, 0.42), crimson, 0, 0.37, -0.07, -0.12, 0, 0);
  part(head, boxG(0.13, 0.24, 0.2), capeMat, 0, 0.27, -0.35, 0.38, 0, 0);
  rig.add(head);

  // Legs.
  const legs = [];
  for (const side of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(side * 0.2, 0.82, 0);
    part(leg, boxG(0.26, 0.42, 0.3), steelDark, 0, -0.2, 0);
    part(leg, boxG(0.29, 0.34, 0.34), steel, 0, -0.56, 0.02);
    part(leg, boxG(0.3, 0.1, 0.1), gold, 0, -0.39, 0.17);
    part(leg, boxG(0.29, 0.16, 0.42), leatherDark, 0, -0.69, 0.07);
    part(leg, boxG(0.3, 0.09, 0.12), steelLight, 0, -0.68, 0.28);
    rig.add(leg);
    legs.push(leg);
  }
  part(rig, boxG(0.52, 0.2, 0.36), leatherDark, 0, 0.88, 0);

  // Arms. The right hand carries the sword; the left carries a round shield.
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.56, 1.64, 0);
  part(leftArm, boxG(0.22, 0.42, 0.26), steelDark, 0, -0.2, 0);
  part(leftArm, boxG(0.2, 0.38, 0.24), steel, 0, -0.57, 0.02);
  part(leftArm, boxG(0.24, 0.08, 0.27), gold, 0, -0.72, 0.02);
  const shield = new THREE.Group();
  shield.position.set(-0.03, -0.55, 0.2);
  part(shield, cylG(0.35, 0.35, 0.08, 8), steelLight, 0, 0, 0, Math.PI / 2, 0, 0);
  part(shield, cylG(0.28, 0.28, 0.1, 8), lam(COLORS.steelDark), 0, 0, 0.01, Math.PI / 2, 0, 0);
  part(shield, icoG(0.1, 0), gold, 0, 0, 0.09);
  part(shield, boxG(0.5, 0.07, 0.04), gold, 0, 0, 0.065);
  leftArm.add(shield);
  rig.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.56, 1.64, 0);
  part(rightArm, boxG(0.22, 0.42, 0.26), steelDark, 0, -0.2, 0);
  part(rightArm, boxG(0.2, 0.38, 0.24), steel, 0, -0.57, 0.02);
  part(rightArm, boxG(0.24, 0.08, 0.27), gold, 0, -0.72, 0.02);
  const sword = new THREE.Group();
  sword.position.set(0, -0.74, 0.08);
  part(sword, cylG(0.052, 0.058, 0.3, 6), leatherDark, 0, -0.1, 0);
  part(sword, icoG(0.085, 0), gold, 0, -0.28, 0);
  part(sword, boxG(0.44, 0.085, 0.12), gold, 0, 0.06, 0);
  part(sword, boxG(0.12, 1.12, 0.045), bladeMat, 0, 0.64, 0);
  part(sword, boxG(0.035, 1.0, 0.055), basic(0xffffff), 0, 0.62, 0);
  part(sword, coneG(0.085, 0.22, 4), bladeMat, 0, 1.31, 0);
  sword.scale.setScalar(1.14);
  rightArm.add(sword);
  rig.add(rightArm);

  shadows(root, true, true);
  isolateMaterials(root);
  root.userData = {
    ...root.userData, rig, rollPivot, torso, head, leftArm, rightArm, shield, sword, cape, legs,
    // Higher materials stay bright so the knight pops against the dungeon.
    mats: root.userData.mats,
  };
  return root;
}

// ---------------------------------------------------------------- monsters

export function makeSlime() {
  const root = new THREE.Group();
  const rig = new THREE.Group();
  root.add(rig);
  const green = lam(COLORS.slime, { emissive: 0x1d5c20, emissiveIntensity: 0.35 });
  const dark = lam(COLORS.slimeDark, { emissive: 0x123818, emissiveIntensity: 0.25 });
  const light = lam(COLORS.slimeLight, { emissive: 0x3c7a24, emissiveIntensity: 0.3 });
  const eyeGlow = basic(0xffe45c);
  part(rig, icoG(0.6, 1), dark, 0, 0.24, 0).scale.set(1.16, 0.42, 1.16);
  const body = new THREE.Group();
  body.position.y = 0.3;
  rig.add(body);
  part(body, icoG(0.62, 1), green, 0, 0, 0).scale.set(1.02, 0.86, 1.0);
  part(body, icoG(0.36, 0), light, 0, -0.12, 0.34).scale.set(1.0, 0.62, 0.42);
  part(body, icoG(0.17, 0), light, -0.28, 0.42, -0.05);
  part(body, icoG(0.12, 0), light, 0.22, 0.46, -0.18);
  for (const side of [-1, 1]) {
    part(body, icoG(0.13, 1), lam(0x14210e), side * 0.23, 0.12, 0.52).scale.set(1, 1.16, 0.65);
    part(body, icoG(0.065, 0), eyeGlow, side * 0.21, 0.12, 0.61).scale.set(1, 1.2, 0.6);
    part(body, boxG(0.25, 0.07, 0.1), dark, side * 0.24, 0.31, 0.48, 0, 0, side * -0.38);
  }
  part(body, boxG(0.24, 0.06, 0.08), lam(0x1c3817), 0, -0.12, 0.59);
  shadows(root, true, true);
  isolateMaterials(root);
  root.userData = { ...root.userData, rig, body };
  return root;
}

function buildSkeleton(boss = false) {
  const root = new THREE.Group();
  const rig = new THREE.Group();
  root.add(rig);
  const bone = lam(COLORS.bone);
  const boneDark = lam(COLORS.boneDark);
  const rust = lam(0x6d6460);
  const rustDark = lam(0x464044);
  const wood = lam(0x5b3b28);
  const cloth = lam(boss ? 0x4a2566 : 0x3b2130);
  const eyeGlow = basic(boss ? 0xff8a34 : 0xff6a2a);

  for (const side of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(side * 0.17, 0.95, 0);
    part(leg, boxG(0.14, 0.42, 0.15), bone, 0, -0.21, 0);
    part(leg, icoG(0.095, 0), boneDark, 0, -0.42, 0.02);
    part(leg, boxG(0.12, 0.38, 0.13), bone, 0, -0.62, 0.01);
    part(leg, boxG(0.22, 0.12, 0.34), boneDark, 0, -0.83, 0.07);
    rig.add(leg);
    leg.userData.side = side;
  }
  part(rig, boxG(0.44, 0.2, 0.28), boneDark, 0, 0.97, 0);
  part(rig, boxG(0.26, 0.34, 0.05), cloth, 0, 0.79, 0.16);
  part(rig, boxG(0.28, 0.34, 0.06), cloth, 0, 0.79, -0.15);

  const torso = new THREE.Group();
  torso.position.y = 1.32;
  rig.add(torso);
  part(torso, boxG(0.16, 0.48, 0.18), boneDark, 0, 0.18, 0);
  const ribMat = boss ? rustDark : bone;
  for (let i = 0; i < 4; i++) {
    part(torso, boxG(0.54 - i * 0.02, 0.065, 0.3), ribMat, 0, 0.05 + i * 0.135, 0.01);
  }
  part(torso, boxG(0.44, 0.48, 0.13), cloth, 0, 0.2, -0.1);
  part(torso, boxG(0.64, 0.1, 0.2), bone, 0, 0.55, 0);
  if (boss) {
    part(torso, boxG(0.72, 0.28, 0.38), rustDark, 0, 0.42, 0);
    part(torso, boxG(0.78, 0.07, 0.4), lam(COLORS.gold), 0, 0.55, 0);
    part(torso, icoG(0.12, 0), lam(0xb668ff, { emissive: 0x8d2fe0, emissiveIntensity: 1.2 }), 0, 0.25, 0.2);
  }

  // Head.
  const head = new THREE.Group();
  head.position.set(0, 2.12, 0);
  rig.add(head);
  part(head, icoG(0.25, 1), bone, 0, 0, 0).scale.set(1.0, 0.98, 0.95);
  part(head, boxG(0.24, 0.1, 0.21), boneDark, 0, -0.2, 0.04);
  part(head, boxG(0.19, 0.055, 0.04), lam(0x231b19), 0, -0.2, 0.145);
  for (const side of [-1, 1]) {
    part(head, icoG(0.105, 0), lam(0x17110f), side * 0.1, 0.0, 0.205).scale.set(1, 1.2, 0.55);
    part(head, boxG(0.055, 0.06, 0.04), eyeGlow, side * 0.1, -0.005, 0.255);
    part(head, boxG(0.11, 0.045, 0.045), lam(0x231b19), side * 0.1, 0.105, 0.21, 0, 0, side * 0.25);
  }
  part(head, boxG(0.055, 0.09, 0.05), lam(0x231b19), 0, -0.075, 0.235);
  if (boss) {
    const crown = new THREE.Group();
    crown.position.y = 0.28;
    part(crown, cylG(0.3, 0.32, 0.15, 6), lam(COLORS.gold, { emissive: 0x4a2c08, emissiveIntensity: 0.4 }), 0, 0.02, 0);
    for (let i = 0; i < 5; i++) {
      const a = -1.05 + i * 0.525;
      part(crown, coneG(0.075, 0.25, 4), lam(COLORS.gold), Math.sin(a) * 0.27, 0.2, Math.cos(a) * 0.25);
    }
    part(crown, icoG(0.075, 0), lam(0xff3b4e, { emissive: 0xd11d32, emissiveIntensity: 0.9 }), 0, 0.04, 0.31);
    head.add(crown);
  } else {
    part(head, cylG(0.275, 0.3, 0.15, 6), rust, 0, 0.17, 0);
    part(head, boxG(0.3, 0.07, 0.07), rustDark, 0, 0.11, 0.23);
    part(head, boxG(0.08, 0.26, 0.06), rust, 0, 0.0, 0.26);
  }

  // Arms.
  const armR = new THREE.Group();
  armR.position.set(0.38, 1.9, 0);
  part(armR, boxG(0.13, 0.4, 0.14), bone, 0, -0.2, 0);
  part(armR, icoG(0.085, 0), boneDark, 0, -0.41, 0);
  part(armR, boxG(0.12, 0.38, 0.13), bone, 0, -0.59, 0.01);
  part(armR, icoG(0.09, 0), boneDark, 0, -0.79, 0.02);
  const sword = new THREE.Group();
  sword.position.set(0, -0.76, 0.06);
  part(sword, cylG(0.05, 0.055, 0.28, 6), wood, 0, -0.1, 0);
  part(sword, boxG(0.3, 0.065, 0.09), rustDark, 0, 0.05, 0);
  part(sword, boxG(0.1, 0.86, 0.04), lam(0x988b78), 0, 0.51, 0);
  part(sword, boxG(0.045, 0.6, 0.05), lam(0x5e5044), 0.03, 0.42, 0.01);
  part(sword, coneG(0.07, 0.19, 4), lam(0x988b78), 0, 1.03, 0);
  if (boss) {
    part(sword, boxG(0.62, 0.56, 0.075), rustDark, 0.3, 0.86, 0);
    part(sword, boxG(0.16, 0.68, 0.095), lam(0x9aa4b2, { emissive: 0x1e2838, emissiveIntensity: 0.5 }), 0.65, 0.86, 0);
    part(sword, coneG(0.12, 0.3, 4), rust, -0.14, 1.1, 0);
    part(sword, icoG(0.1, 0), lam(0xb668ff, { emissive: 0x8d2fe0, emissiveIntensity: 1 }), 0, 0.07, 0.07);
  }
  armR.add(sword);
  part(armR, boxG(0.23, 0.12, 0.3), boss ? rust : boneDark, 0, 0.02, 0);
  rig.add(armR);

  const armL = new THREE.Group();
  armL.position.set(-0.38, 1.9, 0);
  part(armL, boxG(0.13, 0.4, 0.14), bone, 0, -0.2, 0);
  part(armL, icoG(0.085, 0), boneDark, 0, -0.41, 0);
  part(armL, boxG(0.12, 0.38, 0.13), bone, 0, -0.59, 0.01);
  part(armL, icoG(0.09, 0), boneDark, 0, -0.79, 0.02);
  part(armL, boxG(0.23, 0.12, 0.3), boss ? rust : boneDark, 0, 0.02, 0);
  const shield = new THREE.Group();
  shield.position.set(-0.06, -0.57, 0.18);
  part(shield, cylG(0.31, 0.31, 0.07, 8), wood, 0, 0, 0, Math.PI / 2, 0, 0);
  part(shield, cylG(0.24, 0.24, 0.085, 8), rustDark, 0, 0, 0.01, Math.PI / 2, 0, 0);
  part(shield, icoG(0.085, 0), rust, 0, 0, 0.08);
  armL.add(shield);
  rig.add(armL);

  // Boss cape (rig-level so it trails behind the huge model).
  let cape = null;
  if (boss) {
    cape = new THREE.Group();
    cape.position.set(0, 1.95, -0.2);
    part(cape, boxG(0.92, 1.35, 0.07), lam(0x4a2166), 0, -0.64, -0.06);
    part(cape, boxG(0.28, 1.1, 0.065), lam(0x35164e), -0.36, -0.52, -0.045, 0, 0, -0.07);
    part(cape, boxG(0.28, 1.1, 0.065), lam(0x35164e), 0.36, -0.52, -0.045, 0, 0, 0.07);
    part(cape, boxG(0.94, 0.08, 0.08), lam(COLORS.gold), 0, -1.3, -0.06);
    rig.add(cape);
  }

  if (boss) root.scale.setScalar(1.4);
  shadows(root, true, true);
  isolateMaterials(root);
  const legs = rig.children.filter((c) => c.isGroup && c.userData.side);
  root.userData = { ...root.userData, rig, torso, head, armL, armR, sword, shield, cape, legs, boss };
  return root;
}

export function makeSkeleton() { return buildSkeleton(false); }
export function makeBoss() { return buildSkeleton(true); }

export function makeBat() {
  const root = new THREE.Group();
  const rig = new THREE.Group();
  root.add(rig);
  const fur = lam(COLORS.bat, { emissive: 0x2a1248, emissiveIntensity: 0.35 });
  const dark = lam(COLORS.batDark);
  const wing = lam(COLORS.batWing, { emissive: 0x32144e, emissiveIntensity: 0.3 });
  const eyeGlow = basic(0xffe45c);
  part(rig, icoG(0.36, 1), fur, 0, 0, 0).scale.set(0.95, 0.95, 1.15);
  part(rig, icoG(0.22, 0), lam(0x9b63cf), 0, -0.06, 0.26).scale.set(1, 0.9, 0.55);
  const head = new THREE.Group();
  head.position.set(0, 0.2, 0.3);
  rig.add(head);
  part(head, icoG(0.25, 1), fur, 0, 0, 0);
  for (const side of [-1, 1]) {
    part(head, coneG(0.1, 0.3, 4), dark, side * 0.16, 0.3, -0.03, 0, 0, side * -0.22);
    part(head, icoG(0.065, 0), eyeGlow, side * 0.125, 0.03, 0.205).scale.set(1.1, 0.85, 0.6);
    part(head, boxG(0.04, 0.035, 0.035), lam(0x1a0d12), side * 0.12, 0.035, 0.245);
    part(head, coneG(0.035, 0.12, 4), lam(0xf4eedf), side * 0.065, -0.12, 0.22, Math.PI, 0, 0);
  }
  part(head, icoG(0.045, 0), lam(0x3a1e55), 0, -0.01, 0.26);

  function wingGroup(side) {
    const g = new THREE.Group();
    g.position.set(side * 0.26, 0.08, -0.02);
    // Two membrane panels + finger bones. side -1 = left, +1 = right.
    part(g, boxG(0.52, 0.055, 0.42), wing, side * 0.25, -0.015, -0.05, 0, side * 0.22, 0);
    part(g, boxG(0.52, 0.05, 0.34), wing, side * 0.69, -0.035, -0.14, 0, side * -0.2, side * -0.12);
    part(g, boxG(0.075, 0.075, 0.64), dark, side * 0.22, 0.0, -0.05, 0, side * 0.22, 0);
    part(g, boxG(0.065, 0.07, 0.58), dark, side * 0.57, -0.005, -0.12, 0, side * 0.06, side * -0.16);
    part(g, coneG(0.075, 0.26, 4), dark, side * 0.45, 0.0, 0.23, Math.PI / 2, 0, side * 0.2);
    rig.add(g);
    return g;
  }
  const wingL = wingGroup(-1);
  const wingR = wingGroup(1);
  shadows(root, true, false);
  isolateMaterials(root);
  root.userData = { ...root.userData, rig, head, wingL, wingR };
  return root;
}

export function makeEnemyModel(type) {
  if (type === 'slime') return makeSlime();
  if (type === 'skeleton') return makeSkeleton();
  if (type === 'bat') return makeBat();
  if (type === 'boss') return makeBoss();
  return makeSlime();
}

/** Flat danger ring shown under an enemy while it winds up an attack. */
export function makeWarningRing(outerRadius, color = 0xff6a2a) {
  const meshRing = new THREE.Mesh(
    ringG(outerRadius * 0.8, outerRadius, 28),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.62, depthWrite: false, side: THREE.DoubleSide }),
  );
  meshRing.rotation.x = -Math.PI / 2;
  meshRing.position.y = 0.05;
  meshRing.renderOrder = 3;
  meshRing.userData.isWarningRing = true;
  return meshRing;
}

// ---------------------------------------------------------------- dungeon props

export function makeWallSegment(length, height, low = false) {
  const root = new THREE.Group();
  const bodyMat = lam(low ? COLORS.stoneDark : COLORS.stone);
  const capMat = lam(low ? COLORS.stone : COLORS.stoneLight);
  const trimMat = lam(COLORS.stoneDark);
  part(root, boxG(length, height - 0.22, 0.56), bodyMat, 0, (height - 0.22) / 2, 0);
  part(root, boxG(length + 0.08, 0.22, 0.76), capMat, 0, height - 0.11, 0);
  part(root, boxG(length + 0.04, 0.26, 0.68), trimMat, 0, 0.13, 0);
  if (!low) {
    part(root, boxG(length + 0.02, 0.11, 0.62), trimMat, 0, height * 0.58, 0);
    part(root, boxG(0.5, 0.3, 0.66), capMat, -length * 0.25, height * 0.8, 0);
    part(root, boxG(0.5, 0.3, 0.66), capMat, length * 0.25, height * 0.8, 0);
  } else {
    for (let x = -length / 2 + 1.0; x < length / 2 - 0.3; x += 2.2) {
      part(root, boxG(0.34, 0.2, 0.7), capMat, x, height - 0.03, 0);
    }
  }
  shadows(root, false, true);
  return root;
}

export function makeDoorFrame(width, height = 3.3) {
  const root = new THREE.Group();
  const stone = lam(COLORS.stoneLight);
  const dark = lam(COLORS.stoneDark);
  const gold = lam(0xd7a84a);
  for (const side of [-1, 1]) {
    part(root, boxG(0.46, height, 0.82), stone, side * (width / 2 - 0.1), height / 2, 0);
    part(root, boxG(0.58, 0.3, 0.94), dark, side * (width / 2 - 0.1), 0.15, 0);
    part(root, boxG(0.52, 0.22, 0.88), gold, side * (width / 2 - 0.1), height - 0.42, 0);
  }
  part(root, boxG(width + 0.7, 0.62, 0.92), dark, 0, height + 0.25, 0);
  part(root, boxG(width + 0.95, 0.2, 1.02), stone, 0, height + 0.62, 0);
  part(root, octaG(0.22), gold, 0, height + 0.2, 0.5).scale.set(1, 1, 0.3);
  shadows(root, true, true);
  return root;
}

export function makePillar(broken = false) {
  const root = new THREE.Group();
  const stone = lam(COLORS.stoneLight);
  const dark = lam(COLORS.stoneDark);
  part(root, boxG(1.3, 0.3, 1.3), dark, 0, 0.15, 0);
  part(root, boxG(1.05, 0.2, 1.05), stone, 0, 0.4, 0);
  if (broken) {
    part(root, boxG(0.84, 0.95, 0.84), stone, 0, 0.95, 0, 0.04, 0, 0.05);
    part(root, boxG(0.95, 0.24, 0.9), dark, 0.08, 1.48, 0.02, 0.1, 0.2, 0.25);
    part(root, boxG(0.46, 0.34, 0.5), stone, 0.75, 0.17, 0.36, 0, 0.5, 0);
    part(root, boxG(0.34, 0.26, 0.4), dark, -0.68, 0.13, 0.52, 0, -0.4, 0);
    part(root, octaG(0.2), stone, -0.5, 0.27, -0.55, 0.3, 0.5, 0.2);
  } else {
    part(root, boxG(0.84, 2.6, 0.84), stone, 0, 1.8, 0);
    part(root, boxG(0.94, 0.16, 0.94), dark, 0, 1.1, 0);
    part(root, boxG(0.94, 0.16, 0.94), dark, 0, 2.45, 0);
    part(root, boxG(1.14, 0.24, 1.14), dark, 0, 3.22, 0);
    part(root, boxG(1.34, 0.22, 1.34), stone, 0, 3.45, 0);
    part(root, icoG(0.24, 0), dark, 0, 0.4, 0.54).scale.set(0.8, 0.6, 0.4);
  }
  shadows(root, true, true);
  root.userData.colliderRadius = broken ? 0.82 : 0.74;
  return root;
}

export function makeTorch() {
  const root = new THREE.Group();
  const iron = lam(COLORS.iron);
  const ironLight = lam(0x596279);
  const wood = lam(COLORS.woodDark);
  part(root, cylG(0.34, 0.44, 0.16, 8), iron, 0, 0.08, 0);
  part(root, cylG(0.1, 0.15, 1.38, 6), wood, 0, 0.85, 0);
  part(root, cylG(0.16, 0.16, 0.1, 8), ironLight, 0, 0.62, 0);
  part(root, cylG(0.4, 0.2, 0.3, 8), iron, 0, 1.62, 0);
  part(root, cylG(0.43, 0.43, 0.07, 8), wood, 0, 1.72, 0);
  part(root, icoG(0.23, 0), lam(0x5c1f12, { emissive: 0xff4a12, emissiveIntensity: 0.85 }), 0, 1.76, 0).scale.set(1, 0.55, 1);
  const flame = new THREE.Group();
  flame.position.y = 1.75;
  part(flame, coneG(0.27, 0.85, 5), lam(0xff7a22, { emissive: 0xff5a12, emissiveIntensity: 1.1, flatShading: true }), 0, 0.38, 0);
  part(flame, coneG(0.16, 0.58, 5), lam(0xffd35a, { emissive: 0xffb52e, emissiveIntensity: 1.2, flatShading: true }), 0.04, 0.31, 0.04, 0, 0.6, 0);
  part(flame, coneG(0.1, 0.42, 4), basic(0xfff3b0), -0.14, 0.28, 0.1, 0.2, 0.3, 0.25);
  root.add(flame);
  shadows(root, true, true);
  flame.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  root.userData.flame = flame;
  root.userData.colliderRadius = 0.42;
  return root;
}

export function makeBanner(colorHex = COLORS.crimson, trim = COLORS.gold) {
  const root = new THREE.Group();
  const cloth = lam(colorHex);
  const clothDark = lam(0x2a1820);
  const gold = lam(trim);
  part(root, boxG(1.36, 0.11, 0.11), gold, 0, 0, 0);
  part(root, icoG(0.12, 0), gold, -0.72, 0, 0.03);
  part(root, icoG(0.12, 0), gold, 0.72, 0, 0.03);
  part(root, boxG(1.02, 1.72, 0.065), cloth, 0, -0.94, 0.02);
  part(root, boxG(0.36, 0.48, 0.06), cloth, -0.27, -1.9, 0.02, 0, 0, 0.28);
  part(root, boxG(0.36, 0.48, 0.06), cloth, 0.27, -1.9, 0.02, 0, 0, -0.28);
  part(root, boxG(1.08, 0.075, 0.075), gold, 0, -0.15, 0.03);
  part(root, boxG(0.07, 1.5, 0.075), clothDark, -0.43, -0.94, 0.045);
  part(root, boxG(0.07, 1.5, 0.075), clothDark, 0.43, -0.94, 0.045);
  part(root, octaG(0.25), gold, 0, -0.9, 0.07).scale.set(1, 1.3, 0.25);
  part(root, octaG(0.12), clothDark, 0, -0.9, 0.095).scale.set(1, 1.3, 0.25);
  part(root, boxG(0.5, 0.07, 0.07), gold, 0, -1.48, 0.05);
  shadows(root, true, false);
  return root;
}

export function makeCrystalCluster(scale = 1, colorHex = 0xb062ff) {
  const root = new THREE.Group();
  const glow = lam(colorHex, { emissive: 0x6a2bd0, emissiveIntensity: 0.8, flatShading: true });
  const glowLight = lam(0xe2b6ff, { emissive: 0xb268ff, emissiveIntensity: 0.85, flatShading: true });
  const base = lam(0x2c2438);
  part(root, icoG(0.55, 0), base, 0, 0.2, 0).scale.set(1.2, 0.45, 1.2);
  const shards = [
    [0, 0.4, 0, 0.36, 2.6, 0, 0, 0.04, 0],
    [-0.42, 0.32, 0.12, 0.25, 1.75, 0, 0, 0.1, 0.42],
    [0.4, 0.3, -0.1, 0.23, 1.55, 0, 0.1, -0.1, -0.45],
    [-0.16, 0.26, -0.38, 0.19, 1.15, 0.35, 0, 0.1, 0.25],
    [0.28, 0.24, 0.36, 0.17, 1.0, -0.32, 0, 0.2, -0.3],
  ];
  for (let i = 0; i < shards.length; i++) {
    const [x, y, z, r, h, rx, ry, rz, tilt] = shards[i];
    part(root, coneG(r, h, 5), i === 0 ? glowLight : glow, x, y + h * 0.42, z, rx + tilt, ry, tilt);
    part(root, octaG(r * 0.9), glow, x, y + 0.24, z);
  }
  root.scale.setScalar(scale);
  root.userData.colliderRadius = 0.8 * scale;
  shadows(root, true, false);
  return root;
}

export function makeForge() {
  const root = new THREE.Group();
  const stone = lam(COLORS.stone);
  const stoneLight = lam(COLORS.stoneLight);
  const stoneDark = lam(COLORS.stoneDark);
  const iron = lam(COLORS.iron);
  const ironLight = lam(0x5a6276);
  const hot = lam(0xff8a2e, { emissive: 0xff5a12, emissiveIntensity: 1.15 });
  part(root, boxG(3.4, 0.34, 2.5), stoneDark, 0, 0.17, 0);
  part(root, boxG(1.7, 2.3, 1.5), stone, -0.5, 1.45, -0.2);
  part(root, boxG(1.86, 0.24, 1.64), stoneLight, -0.5, 2.64, -0.2);
  part(root, boxG(1.2, 0.7, 0.72), stoneDark, -0.5, 1.2, 0.42);
  part(root, boxG(0.84, 0.46, 0.06), hot, -0.5, 1.18, 0.8);
  part(root, cylG(0.34, 0.42, 1.7, 6), iron, -0.75, 3.35, -0.3);
  part(root, cylG(0.44, 0.4, 0.26, 6), ironLight, -0.75, 4.25, -0.3);
  part(root, coneG(0.55, 0.6, 6), stoneLight, -0.5, 2.95, -0.2, 0, 0.5, 0);
  part(root, boxG(0.72, 0.72, 0.72), stone, 0.95, 0.6, 0.3);
  part(root, boxG(1.2, 0.26, 0.58), iron, 0.95, 1.06, 0.3);
  part(root, boxG(0.36, 0.36, 0.84), iron, 0.48, 1.06, 0.3);
  part(root, coneG(0.18, 0.6, 4), ironLight, 1.55, 1.12, 0.3, 0, 0, -0.5);
  part(root, icoG(0.3, 0), lam(0x4a1e12, { emissive: 0xff5a12, emissiveIntensity: 0.9 }), 0.55, 0.48, 0.72).scale.set(1.2, 0.55, 0.8);
  shadows(root, true, true);
  root.userData.colliderRadius = 1.85;
  return root;
}

export function makeCrate() {
  const root = new THREE.Group();
  const wood = lam(COLORS.wood);
  const woodLight = lam(0xa87545);
  const woodDark = lam(COLORS.woodDark);
  const iron = lam(0x4b4d59);
  part(root, boxG(0.92, 0.92, 0.92), wood, 0, 0.46, 0);
  for (const side of [-1, 1]) {
    for (const depth of [-1, 1]) {
      part(root, boxG(0.15, 0.98, 0.15), woodDark, side * 0.41, 0.49, depth * 0.41);
    }
  }
  part(root, boxG(1.0, 0.15, 0.15), woodDark, 0, 0.93, -0.41);
  part(root, boxG(1.0, 0.15, 0.15), woodDark, 0, 0.93, 0.41);
  part(root, boxG(1.0, 0.14, 0.15), woodDark, 0, 0.08, 0.41);
  part(root, boxG(0.86, 0.12, 0.06), woodLight, 0, 0.46, 0.475, 0, 0, 0.68);
  part(root, boxG(0.86, 0.12, 0.06), woodLight, 0, 0.46, -0.475, 0, 0, -0.68);
  part(root, boxG(0.16, 0.16, 0.06), iron, 0, 0.53, 0.49);
  root.userData.colliderRadius = 0.62;
  shadows(root, true, true);
  return root;
}

export function makeBarrel() {
  const root = new THREE.Group();
  const wood = lam(COLORS.wood);
  const woodDark = lam(COLORS.woodDark);
  const woodLight = lam(0xa87545);
  const iron = lam(0x444854);
  part(root, cylG(0.4, 0.47, 0.98, 9), wood, 0, 0.5, 0);
  part(root, cylG(0.47, 0.41, 0.28, 9), woodDark, 0, 0.2, 0);
  part(root, cylG(0.48, 0.48, 0.1, 9), iron, 0, 0.22, 0);
  part(root, cylG(0.49, 0.48, 0.1, 9), iron, 0, 0.76, 0);
  part(root, cylG(0.38, 0.38, 0.07, 9), woodLight, 0, 1.0, 0);
  part(root, cylG(0.07, 0.07, 0.08, 6), iron, 0, 1.045, 0);
  part(root, boxG(0.1, 0.99, 0.1), woodDark, 0.32, 0.5, 0.29, 0, 0.8, 0);
  root.userData.colliderRadius = 0.52;
  shadows(root, true, true);
  return root;
}

export function makeChest() {
  const root = new THREE.Group();
  const wood = lam(0x6d4529);
  const woodDark = lam(0x462b1a);
  const gold = lam(COLORS.gold, { emissive: 0x3a2508, emissiveIntensity: 0.35 });
  const goldLight = lam(COLORS.goldLight, { emissive: 0x4a3208, emissiveIntensity: 0.45 });
  part(root, boxG(1.5, 0.14, 0.94), woodDark, 0, 0.07, 0);
  part(root, boxG(1.42, 0.58, 0.86), wood, 0, 0.42, 0);
  for (const x of [-0.52, 0, 0.52]) part(root, boxG(0.13, 0.64, 0.9), gold, x, 0.42, 0);
  part(root, boxG(1.48, 0.1, 0.92), gold, 0, 0.14, 0);
  // Treasure glint inside.
  const glow = part(root, boxG(1.24, 0.08, 0.68), basic(0xffd35a), 0, 0.7, 0);
  const coins = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    part(coins, cylG(0.12, 0.12, 0.045, 8), goldLight, -0.4 + i * 0.2, 0.75 + (i % 2) * 0.035, -0.15 + (i % 3) * 0.13, Math.PI / 2, i, 0.2);
  }
  root.add(coins);
  const lid = new THREE.Group();
  lid.position.set(0, 0.7, -0.43);
  part(lid, boxG(1.42, 0.16, 0.88), wood, 0, 0.12, 0.44);
  part(lid, boxG(1.46, 0.1, 0.3), wood, 0, 0.3, 0.44);
  for (const x of [-0.52, 0, 0.52]) part(lid, boxG(0.13, 0.36, 0.9), gold, x, 0.18, 0.44);
  part(lid, boxG(0.2, 0.27, 0.1), goldLight, 0, 0.04, 0.89);
  part(lid, icoG(0.07, 0), lam(0x2a1a12), 0, 0.04, 0.95);
  root.add(lid);
  glow.visible = false;
  coins.visible = false;
  shadows(root, true, true);
  root.userData = { ...root.userData, lid, glow, coins, colliderRadius: 0.86 };
  return root;
}

export function makeCoin() {
  const root = new THREE.Group();
  const spin = new THREE.Group();
  spin.position.y = 0.38;
  const gold = lam(COLORS.gold, { emissive: 0x6b4308, emissiveIntensity: 0.55 });
  const light = lam(COLORS.goldLight, { emissive: 0x8a5b0e, emissiveIntensity: 0.55 });
  part(spin, cylG(0.19, 0.19, 0.065, 10), gold, 0, 0, 0, Math.PI / 2, 0, 0);
  part(spin, cylG(0.125, 0.125, 0.078, 8), light, 0, 0, 0, Math.PI / 2, 0, 0);
  part(spin, octaG(0.06), gold, 0, 0, 0).scale.set(0.7, 1, 0.9);
  root.add(spin);
  shadows(root, true, false);
  root.userData = { ...root.userData, spin };
  return root;
}

/** Ground gear drop. The gem colour matches rarity; the item shape matches its slot. */
export function makeGearDrop(rarity, slot = 'weapon') {
  const rarityColors = { common: 0xdfe6f0, uncommon: 0x55dd7f, rare: 0x55a6ff, epic: 0xc978ff };
  const c = rarityColors[rarity] ?? rarityColors.common;
  const root = new THREE.Group();
  const accent = lam(c, { emissive: c, emissiveIntensity: 0.6 });
  const accentGlow = basic(c, { transparent: true, opacity: 0.15, depthWrite: false, side: THREE.DoubleSide });
  // Soft pillar of light and ground ring.
  part(root, getGeo('beam', () => new THREE.CylinderGeometry(0.3, 0.5, 1.7, 8, 1, true)), accentGlow, 0, 0.9, 0);
  const ring = part(root, ringG(0.42, 0.55, 20), basic(c, { transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }), 0, 0.035, 0, -Math.PI / 2, 0, 0);
  ring.renderOrder = 2;
  const item = new THREE.Group();
  item.position.y = 0.86;
  const steel = lam(0xd3dfee, { emissive: 0x1e3046, emissiveIntensity: 0.35 });
  const gold = lam(COLORS.gold, { emissive: 0x4a2e08, emissiveIntensity: 0.45 });
  if (slot === 'weapon') {
    part(item, boxG(0.11, 0.72, 0.05), steel, 0, 0.2, 0);
    part(item, coneG(0.08, 0.2, 4), steel, 0, 0.66, 0);
    part(item, boxG(0.36, 0.08, 0.09), accent, 0, -0.17, 0);
    part(item, cylG(0.05, 0.055, 0.25, 6), lam(COLORS.leatherDark), 0, -0.33, 0);
    part(item, icoG(0.085, 0), accent, 0, -0.48, 0);
  } else {
    part(item, boxG(0.44, 0.42, 0.24), accent, 0, 0, 0);
    part(item, boxG(0.2, 0.26, 0.27), steel, 0, 0.03, 0);
    for (const side of [-1, 1]) {
      part(item, boxG(0.18, 0.16, 0.3), accent, side * 0.29, 0.14, 0, 0, 0, side * -0.25);
      part(item, boxG(0.19, 0.06, 0.31), gold, side * 0.29, 0.22, 0);
    }
    part(item, octaG(0.1), gold, 0, 0.03, 0.15).scale.set(1, 1.2, 0.4);
  }
  root.add(item);
  root.userData = { ...root.userData, item, ring };
  return root;
}

/** Build an effect mesh for the room (forge, etc.) with no collision assumptions. */
export function makeRubble(seed = 1) {
  const root = new THREE.Group();
  const stone = lam(COLORS.stone);
  const dark = lam(COLORS.stoneDark);
  const pieces = 5;
  for (let i = 0; i < pieces; i++) {
    const a = (i / pieces) * 6.28 + seed;
    const r = 0.35 + (i % 3) * 0.22;
    part(root, octaG(0.2 + (i % 3) * 0.09), i % 2 ? stone : dark, Math.cos(a) * r, 0.14, Math.sin(a) * r, i * 0.6, i * 0.9, i * 0.4);
  }
  shadows(root, true, true);
  return root;
}
