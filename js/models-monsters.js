// Bladebound extra monsters, built in code from Three.js primitives.
// Brass Sentinel (slow brute), Cinder Imp (fast swarmer), Hex Chanter (caster),
// The Bone Warden (mini boss), the Hollow King's crown and ember cracks, and the hex orb
// projectile.

import * as THREE from './vendor/three.module.js';
import { isolateMaterials } from './models.js';

const geoCache = new Map();
const matCache = new Map();

function getGeo(key, make) {
  let g = geoCache.get(key);
  if (!g) { g = make(); geoCache.set(key, g); }
  return g;
}
const boxG = (w, h, d) => getGeo(`b:${w}:${h}:${d}`, () => new THREE.BoxGeometry(w, h, d));
const cylG = (rt, rb, h, s = 8) => getGeo(`c:${rt}:${rb}:${h}:${s}`, () => new THREE.CylinderGeometry(rt, rb, h, s));
const coneG = (r, h, s = 5) => getGeo(`k:${r}:${h}:${s}`, () => new THREE.ConeGeometry(r, h, s));
const icoG = (r, d = 0) => getGeo(`i:${r}:${d}`, () => new THREE.IcosahedronGeometry(r, d));
const octaG = (r) => getGeo(`o:${r}`, () => new THREE.OctahedronGeometry(r, 0));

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
function part(parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  parent.add(m);
  return m;
}
function shadows(root, cast = true, receive = true) {
  root.traverse((o) => { if (o.isMesh) { o.castShadow = cast; o.receiveShadow = receive; } });
  return root;
}

// ---------------------------------------------------------------- Brass Sentinel
// Slow, armoured, hits hard. Bright brass plates, tiny visor head, huge fists.
export function makeBrute() {
  const root = new THREE.Group();
  root.name = 'brute';
  const rig = new THREE.Group();
  root.add(rig);
  const brass = lam(0xd9962e, { emissive: 0x4a2c06, emissiveIntensity: 0.4 });
  const brassLight = lam(0xf2c14e, { emissive: 0x5a3a08, emissiveIntensity: 0.45 });
  const iron = lam(0x3a3f52);
  const ironDark = lam(0x22263a);
  const hot = lam(0xff7a22, { emissive: 0xff5a12, emissiveIntensity: 1.0 });
  const visor = basic(0xffc23a);

  const legs = [];
  for (const side of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(side * 0.42, 0.86, 0);
    part(leg, boxG(0.4, 0.46, 0.44), iron, 0, -0.22, 0);
    part(leg, icoG(0.17, 0), brass, 0, -0.46, 0.1);
    part(leg, boxG(0.48, 0.34, 0.6), brass, 0, -0.68, 0.05);
    part(leg, boxG(0.52, 0.12, 0.2), brassLight, 0, -0.8, 0.3);
    rig.add(leg);
    legs.push(leg);
  }
  part(rig, boxG(0.98, 0.34, 0.64), ironDark, 0, 0.94, 0);
  part(rig, boxG(0.5, 0.3, 0.72), brass, 0, 0.96, 0.02);

  const torso = new THREE.Group();
  torso.position.y = 1.16;
  rig.add(torso);
  part(torso, boxG(1.22, 0.8, 0.76), brass, 0, 0.38, 0);
  part(torso, boxG(0.86, 0.3, 0.68), iron, 0, -0.06, 0.02);
  part(torso, boxG(1.28, 0.13, 0.82), brassLight, 0, 0.74, 0);
  part(torso, boxG(0.3, 0.5, 0.06), ironDark, 0, 0.38, 0.39);
  const core = part(torso, icoG(0.2, 0), hot, 0, 0.36, 0.42);
  core.scale.set(1.0, 1.2, 0.55);
  for (const side of [-1, 1]) {
    part(torso, boxG(0.54, 0.42, 0.64), brassLight, side * 0.84, 0.68, 0, 0, 0, side * 0.14);
    part(torso, boxG(0.58, 0.1, 0.68), ironDark, side * 0.86, 0.86, 0, 0, 0, side * 0.14);
    part(torso, coneG(0.13, 0.4, 4), brassLight, side * 0.94, 1.0, 0, 0, 0.6, side * -0.35);
  }

  const head = new THREE.Group();
  head.position.set(0, 0.98, 0.08);
  torso.add(head);
  part(head, boxG(0.42, 0.36, 0.44), iron, 0, 0.15, 0);
  part(head, boxG(0.5, 0.1, 0.5), brassLight, 0, 0.34, 0);
  part(head, boxG(0.3, 0.075, 0.06), visor, 0, 0.15, 0.23);
  for (const side of [-1, 1]) part(head, coneG(0.07, 0.24, 4), brass, side * 0.26, 0.36, 0, 0, 0, side * -0.4);

  function makeArm(side) {
    const arm = new THREE.Group();
    arm.position.set(side * 0.94, 1.72, 0);
    part(arm, boxG(0.4, 0.56, 0.46), iron, 0, -0.24, 0);
    part(arm, icoG(0.2, 0), brass, side * 0.05, -0.5, 0.02);
    part(arm, boxG(0.48, 0.5, 0.52), brass, side * 0.06, -0.72, 0.05);
    part(arm, boxG(0.58, 0.42, 0.6), brassLight, side * 0.07, -1.06, 0.08);
    for (let i = -1; i <= 1; i++) {
      part(arm, coneG(0.075, 0.24, 4), ironDark, side * 0.07 + i * 0.17, -1.07, 0.4, Math.PI / 2, 0, 0);
    }
    rig.add(arm);
    return arm;
  }
  const armL = makeArm(-1);
  const armR = makeArm(1);

  shadows(root, true, true);
  isolateMaterials(root);
  root.userData = { ...root.userData, rig, torso, head, armL, armR, legs, core };
  return root;
}

// ---------------------------------------------------------------- Cinder Imp
// Small, bright orange-red, horned, flame crest, curling ember tail.
export function makeImp() {
  const root = new THREE.Group();
  root.name = 'imp';
  const rig = new THREE.Group();
  root.add(rig);
  const hide = lam(0xff5a24, { emissive: 0x8a2408, emissiveIntensity: 0.55 });
  const hideDark = lam(0x7a2312, { emissive: 0x3a0e06, emissiveIntensity: 0.4 });
  const flame = lam(0xffd24a, { emissive: 0xe08a12, emissiveIntensity: 0.85 });
  const flame2 = lam(0xff8a2a, { emissive: 0xd9480e, emissiveIntensity: 0.9 });
  const eye = basic(0xfff6c8);

  const legs = [];
  for (const side of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(side * 0.17, 0.3, 0);
    part(leg, boxG(0.14, 0.2, 0.16), hideDark, 0, -0.1, 0);
    part(leg, boxG(0.11, 0.16, 0.12), hideDark, 0, -0.24, 0.02);
    part(leg, boxG(0.17, 0.07, 0.26), hideDark, 0, -0.27, 0.08);
    rig.add(leg);
    legs.push(leg);
  }
  const body = new THREE.Group();
  body.position.set(0, 0.42, 0);
  rig.add(body);
  part(body, icoG(0.3, 0), hide, 0, 0.2, 0).scale.set(0.95, 1.0, 1.05);
  part(body, icoG(0.19, 0), flame, 0, 0.1, 0.16).scale.set(0.95, 0.9, 0.55);

  const head = new THREE.Group();
  head.position.set(0, 0.44, 0.08);
  body.add(head);
  part(head, icoG(0.27, 1), hide, 0, 0.08, 0.02).scale.set(1.08, 0.96, 1.0);
  part(head, boxG(0.3, 0.12, 0.14), hideDark, 0, -0.04, 0.2);
  for (const side of [-1, 1]) {
    part(head, icoG(0.09, 1), eye, side * 0.115, 0.1, 0.22).scale.set(1.0, 1.12, 0.55);
    part(head, icoG(0.045, 0), lam(0x1a0a06), side * 0.11, 0.09, 0.275);
    part(head, boxG(0.16, 0.05, 0.06), hideDark, side * 0.11, 0.21, 0.21, 0, 0, side * 0.35);
    part(head, coneG(0.075, 0.32, 4), hideDark, side * 0.18, 0.34, -0.02, -0.15, 0, side * -0.42);
    part(head, coneG(0.07, 0.2, 4), hide, side * 0.32, 0.1, -0.02, 0, 0, side * -1.05);
    part(head, coneG(0.035, 0.11, 4), eye, side * 0.07, -0.08, 0.235, Math.PI, 0, 0);
  }
  part(head, coneG(0.13, 0.38, 5), flame, 0, 0.44, -0.04, -0.22, 0, 0);
  part(head, coneG(0.08, 0.26, 5), flame2, 0.02, 0.6, -0.1, -0.35, 0, 0);

  let armL = null;
  let armR = null;
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(side * 0.3, 0.62, 0.02);
    part(arm, boxG(0.09, 0.24, 0.1), hideDark, side * 0.02, -0.12, 0);
    part(arm, boxG(0.1, 0.16, 0.1), hide, side * 0.03, -0.3, 0.04);
    for (let i = -1; i <= 1; i++) {
      part(arm, coneG(0.03, 0.14, 4), eye, side * 0.03 + i * 0.045, -0.4, 0.08, Math.PI / 2.4, 0, 0);
    }
    rig.add(arm);
    if (side < 0) armL = arm; else armR = arm;
  }

  const tail = new THREE.Group();
  tail.position.set(0, 0.5, -0.26);
  part(tail, boxG(0.1, 0.1, 0.34), hideDark, 0, 0.04, -0.16, -0.4, 0, 0);
  part(tail, boxG(0.085, 0.085, 0.32), hideDark, 0, 0.2, -0.4, 0.5, 0, 0);
  part(tail, coneG(0.1, 0.26, 4), hide, 0, 0.42, -0.52, 0.5, 0, 0);
  part(tail, coneG(0.075, 0.16, 4), flame, 0, 0.56, -0.6, Math.PI - 0.5, 0, 0);
  rig.add(tail);

  root.scale.setScalar(0.84);
  shadows(root, true, true);
  isolateMaterials(root);
  root.userData = { ...root.userData, rig, body, head, armL, armR, legs, tail };
  return root;
}

// ---------------------------------------------------------------- Hex Chanter
// Floating robed caster. Bright cyan robe, magenta trim, glowing hex orb.
export function makeCaster() {
  const root = new THREE.Group();
  root.name = 'caster';
  const rig = new THREE.Group();
  root.add(rig);
  const cyan = lam(0x27c9d8, { emissive: 0x0a5a66, emissiveIntensity: 0.5 });
  const cyanDark = lam(0x14707e, { emissive: 0x073a42, emissiveIntensity: 0.4 });
  const magenta = lam(0xff4fd8, { emissive: 0xa8188a, emissiveIntensity: 0.6 });
  const deep = lam(0x35205e);
  const voidMat = lam(0x120a22);
  const glow = basic(0xffb3f5);
  const orbMat = lam(0xff5ce1, { emissive: 0xe03ac2, emissiveIntensity: 1.0 });

  // Robe and shoulders.
  part(rig, coneG(0.56, 1.3, 7), cyan, 0, 0.72, 0);
  part(rig, cylG(0.42, 0.58, 0.2, 7), cyanDark, 0, 0.12, 0);
  part(rig, boxG(0.26, 0.92, 0.07), magenta, 0, 0.66, 0.36, 0.16, 0, 0);
  part(rig, octaG(0.11), glow, 0, 0.98, 0.44).scale.set(1, 1.3, 0.4);
  part(rig, boxG(0.86, 0.2, 0.56), deep, 0, 1.32, 0);
  part(rig, boxG(0.9, 0.07, 0.6), magenta, 0, 1.43, 0);
  for (const side of [-1, 1]) part(rig, coneG(0.16, 0.34, 4), magenta, side * 0.48, 1.4, 0, 0, 0, side * -0.7);

  // Hood.
  const head = new THREE.Group();
  head.position.set(0, 1.56, 0.02);
  rig.add(head);
  part(head, icoG(0.36, 0), cyan, 0, 0.22, -0.06).scale.set(1.0, 1.15, 1.0);
  part(head, cylG(0.28, 0.37, 0.24, 7), cyanDark, 0, 0.06, 0.08, 0.35, 0, 0);
  part(head, icoG(0.24, 0), voidMat, 0, 0.06, 0.1).scale.set(1.0, 1.1, 0.5);
  part(head, boxG(0.09, 0.045, 0.04), glow, -0.09, 0.07, 0.23);
  part(head, boxG(0.09, 0.045, 0.04), glow, 0.09, 0.07, 0.23);
  part(head, coneG(0.16, 0.5, 6), cyan, 0, 0.62, -0.2, -0.5, 0, 0);
  part(head, octaG(0.08), magenta, 0, 0.86, -0.34);

  // Sleeves.
  function makeArm(side) {
    const arm = new THREE.Group();
    arm.position.set(side * 0.44, 1.3, 0.06);
    part(arm, boxG(0.32, 0.5, 0.36), cyan, side * 0.1, -0.24, 0.06, 0, 0, side * 0.35);
    part(arm, boxG(0.2, 0.14, 0.3), magenta, side * 0.22, -0.5, 0.1, 0, 0, side * 0.35);
    part(arm, icoG(0.1, 0), deep, side * 0.26, -0.58, 0.12);
    rig.add(arm);
    return arm;
  }
  const armL = makeArm(-1);
  const armR = makeArm(1);

  // Orb held in front.
  const orb = new THREE.Group();
  orb.position.set(0, 1.18, 0.5);
  part(orb, icoG(0.2, 1), orbMat, 0, 0, 0);
  part(orb, icoG(0.12, 0), glow, 0, 0, 0);
  const halo = new THREE.Mesh(icoG(0.3, 0), basic(0xff8ae8, { transparent: true, opacity: 0.28, depthWrite: false }));
  orb.add(halo);
  rig.add(orb);

  // Floating motes.
  const motes = [];
  for (let i = 0; i < 3; i++) {
    const m = part(rig, octaG(0.075), i === 1 ? glow : magenta, 0.5, 1.0, 0);
    m.userData.phase = i * 2.1;
    m.userData.radius = 0.5 + i * 0.1;
    m.userData.baseY = 0.85 + i * 0.3;
    motes.push(m);
  }

  root.scale.setScalar(0.92);
  shadows(root, true, true);
  isolateMaterials(root);
  root.userData = { ...root.userData, rig, head, armL, armR, orb, motes };
  return root;
}

// ---------------------------------------------------------------- The Bone Warden
// Mini boss: horned helm, tower shield, huge cleaver, teal cape.
export function makeWarden() {
  const root = new THREE.Group();
  root.name = 'warden';
  const rig = new THREE.Group();
  root.add(rig);
  const bone = lam(0xf0ead6);
  const boneDark = lam(0xb8ad92);
  const steel = lam(0x4a5878);
  const steelDark = lam(0x2a3148);
  const gold = lam(0xf2c14e, { emissive: 0x4a2c06, emissiveIntensity: 0.35 });
  const teal = lam(0x2fa9a0, { emissive: 0x0d4a46, emissiveIntensity: 0.4 });
  const tealDark = lam(0x1c6663);
  const glow = basic(0x9dffe2);
  const gem = lam(0x5cf2c8, { emissive: 0x2ad9a8, emissiveIntensity: 1.0 });
  const blade = lam(0xe2ecf8, { emissive: 0x1c2c40, emissiveIntensity: 0.45 });

  const legs = [];
  for (const side of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(side * 0.28, 0.96, 0);
    part(leg, boxG(0.2, 0.44, 0.22), bone, 0, -0.22, 0);
    part(leg, icoG(0.12, 0), boneDark, 0, -0.46, 0.05);
    part(leg, boxG(0.18, 0.4, 0.2), steel, 0, -0.66, 0.01);
    part(leg, boxG(0.3, 0.18, 0.46), steelDark, 0, -0.87, 0.08);
    part(leg, boxG(0.32, 0.07, 0.2), gold, 0, -0.82, 0.28);
    rig.add(leg);
    legs.push(leg);
  }
  part(rig, boxG(0.6, 0.24, 0.36), steelDark, 0, 0.98, 0);
  part(rig, boxG(0.36, 0.52, 0.07), teal, 0, 0.7, 0.19, 0.08, 0, 0);
  part(rig, boxG(0.2, 0.34, 0.06), tealDark, -0.2, 0.42, 0.24, 0.08, 0, 0.32);
  part(rig, boxG(0.2, 0.4, 0.06), tealDark, 0.2, 0.4, 0.24, 0.08, 0, -0.32);

  const torso = new THREE.Group();
  torso.position.y = 1.3;
  rig.add(torso);
  part(torso, boxG(0.18, 0.5, 0.2), boneDark, 0, 0.2, 0);
  for (let i = 0; i < 4; i++) part(torso, boxG(0.62 - i * 0.03, 0.075, 0.36), bone, 0, 0.08 + i * 0.13, 0);
  part(torso, boxG(0.82, 0.46, 0.24), steel, 0, 0.44, -0.08);
  part(torso, boxG(0.52, 0.34, 0.06), steel, 0, 0.44, 0.26);
  part(torso, boxG(0.86, 0.08, 0.28), gold, 0, 0.68, -0.08);
  const chestGem = part(torso, icoG(0.12, 0), gem, 0, 0.44, 0.31);
  for (const side of [-1, 1]) {
    part(torso, boxG(0.46, 0.3, 0.54), steel, side * 0.62, 0.68, 0, 0, 0, side * 0.12);
    part(torso, boxG(0.5, 0.08, 0.58), gold, side * 0.65, 0.84, 0, 0, 0, side * 0.12);
    part(torso, coneG(0.11, 0.32, 4), gold, side * 0.74, 0.98, 0, 0, 0.6, side * -0.4);
  }

  const head = new THREE.Group();
  head.position.set(0, 2.18, 0.04);
  rig.add(head);
  part(head, icoG(0.28, 1), bone, 0, 0, 0).scale.set(1.0, 0.98, 0.96);
  part(head, boxG(0.26, 0.11, 0.24), boneDark, 0, -0.22, 0.05);
  part(head, boxG(0.2, 0.05, 0.05), lam(0x1a1412), 0, -0.22, 0.175);
  for (const side of [-1, 1]) {
    part(head, icoG(0.11, 0), lam(0x15100e), side * 0.11, 0.0, 0.22).scale.set(1, 1.2, 0.55);
    part(head, boxG(0.075, 0.07, 0.05), glow, side * 0.11, 0.0, 0.285);
    part(head, boxG(0.14, 0.05, 0.05), lam(0x1a1412), side * 0.11, 0.13, 0.225, 0, 0, side * 0.3);
    part(head, coneG(0.09, 0.46, 5), boneDark, side * 0.32, 0.34, -0.02, 0, 0, side * -0.75);
    part(head, coneG(0.055, 0.24, 4), bone, side * 0.44, 0.5, -0.02, 0, 0, side * -0.5);
  }
  part(head, boxG(0.56, 0.14, 0.5), steel, 0, 0.24, 0);
  part(head, boxG(0.6, 0.07, 0.54), gold, 0, 0.33, 0);
  part(head, coneG(0.09, 0.3, 4), gold, 0, 0.5, 0.12);
  part(head, icoG(0.06, 0), gem, 0, 0.32, 0.27);

  const armR = new THREE.Group();
  armR.position.set(0.56, 1.9, 0);
  part(armR, boxG(0.16, 0.42, 0.17), bone, 0, -0.2, 0);
  part(armR, icoG(0.1, 0), boneDark, 0, -0.43, 0);
  part(armR, boxG(0.15, 0.4, 0.16), steel, 0, -0.62, 0.01);
  part(armR, icoG(0.11, 0), boneDark, 0, -0.83, 0.03);
  const weapon = new THREE.Group();
  weapon.position.set(0, -0.8, 0.06);
  part(weapon, cylG(0.055, 0.06, 0.5, 6), lam(0x3b2a22), 0, -0.14, 0);
  part(weapon, icoG(0.09, 0), gold, 0, -0.4, 0);
  part(weapon, boxG(0.3, 0.09, 0.11), gold, 0, 0.08, 0);
  part(weapon, boxG(0.12, 1.0, 0.06), blade, 0, 0.58, 0);
  part(weapon, boxG(0.52, 0.46, 0.075), steel, 0.26, 1.02, 0);
  part(weapon, boxG(0.2, 0.56, 0.09), blade, 0.58, 1.02, 0);
  part(weapon, boxG(0.06, 0.42, 0.1), gem, 0.3, 1.02, 0);
  part(weapon, coneG(0.1, 0.34, 4), steel, -0.2, 0.9, 0, 0, 0, 0.5);
  armR.add(weapon);
  part(armR, boxG(0.26, 0.13, 0.32), steelDark, 0, 0.04, 0);
  rig.add(armR);

  const armL = new THREE.Group();
  armL.position.set(-0.56, 1.9, 0);
  part(armL, boxG(0.16, 0.42, 0.17), bone, 0, -0.2, 0);
  part(armL, icoG(0.1, 0), boneDark, 0, -0.43, 0);
  part(armL, boxG(0.15, 0.4, 0.16), steel, 0, -0.62, 0.01);
  part(armL, icoG(0.11, 0), boneDark, 0, -0.83, 0.03);
  const shield = new THREE.Group();
  shield.position.set(-0.1, -0.62, 0.32);
  part(shield, boxG(0.86, 1.12, 0.13), steel, 0, 0, 0);
  part(shield, boxG(0.94, 0.12, 0.16), gold, 0, 0.5, 0);
  part(shield, boxG(0.94, 0.12, 0.16), gold, 0, -0.5, 0);
  part(shield, boxG(0.12, 1.12, 0.16), gold, -0.38, 0, 0);
  part(shield, boxG(0.12, 1.12, 0.16), gold, 0.38, 0, 0);
  part(shield, icoG(0.28, 1), bone, 0, 0.12, 0.1).scale.set(0.95, 1.05, 0.5);
  part(shield, boxG(0.3, 0.12, 0.08), lam(0x1a1412), 0, -0.06, 0.22);
  for (const side of [-1, 1]) part(shield, boxG(0.07, 0.07, 0.07), gem, side * 0.11, 0.16, 0.25);
  part(shield, coneG(0.12, 0.3, 4), boneDark, 0, -0.66, 0, 0, 0, 0);
  armL.add(shield);
  part(armL, boxG(0.26, 0.13, 0.32), steelDark, 0, 0.04, 0);
  rig.add(armL);

  const cape = new THREE.Group();
  cape.position.set(0, 2.02, -0.22);
  part(cape, boxG(0.96, 1.3, 0.07), teal, 0, -0.64, -0.06);
  part(cape, boxG(0.3, 1.06, 0.065), tealDark, -0.38, -0.52, -0.045, 0, 0, -0.07);
  part(cape, boxG(0.3, 1.06, 0.065), tealDark, 0.38, -0.52, -0.045, 0, 0, 0.07);
  part(cape, boxG(0.98, 0.09, 0.09), gold, 0, -1.3, -0.06);
  part(cape, boxG(0.3, 0.28, 0.06), tealDark, 0, -1.44, -0.06, 0, 0, 0.3);
  rig.add(cape);

  root.scale.setScalar(1.22);
  shadows(root, true, true);
  isolateMaterials(root);
  root.userData = { ...root.userData, rig, torso, head, armL, armR, weapon, shield, cape, legs, core: chestGem };
  return root;
}

// ---------------------------------------------------------------- Hex orb (caster projectile)
export function makeHexOrb(radius = 0.32) {
  const root = new THREE.Group();
  const spin = new THREE.Group();
  root.add(spin);
  const k = radius / 0.32;
  part(spin, icoG(0.27, 1), lam(0xff4fd8, { emissive: 0xe03ac2, emissiveIntensity: 1.1 }), 0, 0, 0);
  part(spin, icoG(0.16, 1), basic(0xffe6fb), 0, 0, 0);
  const halo = new THREE.Mesh(icoG(0.4, 0), basic(0xff7ae4, { transparent: true, opacity: 0.3, depthWrite: false }));
  spin.add(halo);
  const ringGeo = getGeo('hexorbit:ring', () => new THREE.RingGeometry(0.36, 0.48, 10));
  const ringMat = basic(0xffd0f6, { transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide });
  const r1 = new THREE.Mesh(ringGeo, ringMat);
  r1.rotation.x = Math.PI / 2;
  const r2 = new THREE.Mesh(ringGeo, ringMat);
  r2.rotation.y = Math.PI / 2;
  spin.add(r1, r2);
  spin.scale.setScalar(k);
  root.userData = { ...root.userData, spin };
  return root;
}

// ---------------------------------------------------------------- The Hollow King's crown
/**
 * A dark crown and glowing ember cracks for the Hollow King (the black knight model).
 * Every piece is laid out for a model 2.35 units tall (from the feet to the top of the
 * head), so the band sits on the helm and the cracks sit on the chest, back and
 * shoulders. The caller scales the whole group to match the model it is added to.
 */
export function makeKingAdornments() {
  const root = new THREE.Group();
  root.name = 'king-adornments';
  const t = 2.35; // reference height: the black knight rig in the game is 2.35 units tall
  const dark = lam(0x14121a, { emissive: 0x2a0f06, emissiveIntensity: 0.4 });
  const ember = lam(0xff6a24, { emissive: 0xff4a12, emissiveIntensity: 1.2 });
  const emberDim = lam(0xc23a12, { emissive: 0xff4a12, emissiveIntensity: 0.85 });
  const ring = (r, tube, y, mat, seg = 16) => part(root, getGeo(`t:${r}:${tube}:${seg}`, () => new THREE.TorusGeometry(r, tube, 6, seg)), mat, 0, y, 0, Math.PI / 2, 0, 0);
  const y0 = t - 0.16; // the band sits on the top of the helm
  // Crown band: a tall dark ring with a glowing ember rim and a bright inner ring.
  ring(0.44, 0.1, y0, dark);
  ring(0.44, 0.028, y0 + 0.095, emberDim);
  ring(0.32, 0.035, y0 + 0.1, ember);
  // Five tall points: the front point is the tallest and carries a big ember gem.
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2; // i = 0 faces forward (+z)
    const front = i === 0;
    const hgt = front ? 0.72 : (i % 2 ? 0.44 : 0.58);
    const wide = front ? 0.14 : 0.115;
    const sx = Math.sin(a) * 0.44, sz = Math.cos(a) * 0.44;
    const spike = part(root, coneG(wide, hgt, 4), dark, sx, y0 + 0.08 + hgt * 0.5, sz);
    spike.rotation.y = a;
    part(root, octaG(0.055), ember, sx, y0 + 0.11 + hgt, sz);
    if (front) part(root, octaG(0.1), ember, 0, y0 + 0.24, 0.48);
  }
  // Side prongs, so the crown is wider than the helm when seen from the front.
  for (const side of [-1, 1]) {
    const pr = part(root, coneG(0.08, 0.5, 4), dark, side * 0.5, y0 + 0.28, 0);
    pr.rotation.z = -side * 0.5;
    part(root, octaG(0.05), emberDim, side * 0.62, y0 + 0.52, 0);
  }
  // Thin glowing ember cracks in the near-black armour. The layout follows the black knight
  // rig: chest front around z +0.42, shoulder tops at y 1.69, arm tops at y 1.55, the cape
  // back at z -0.72 and the visor at y 1.86. Every seam is half sunk into the armour so it
  // hugs the body from every camera angle.
  const seam = (x, y, z, len, wid, ry = 0) => part(root, boxG(len, 0.022, wid), ember, x, y, z, 0, ry, 0);
  const slash = (x, y, z, len, rz = 0, thick = 0.026) => part(root, boxG(len, thick, 0.04), ember, x, y, z, 0, 0, rz);
  // chest front
  slash(0.07, 0.95, 0.405, 0.22, 0.7);
  slash(-0.06, 1.18, 0.405, 0.26, -0.8);
  slash(0.02, 1.44, 0.405, 0.18, 0.25);
  slash(-0.1, 0.8, 0.405, 0.14, 0.5);
  // visor: two glowing ember eye slits
  seam(0.085, 1.86, 0.4, 0.11, 0.05, 0.5);
  seam(-0.085, 1.86, 0.4, 0.11, 0.05, -0.5);
  // cape back (seen when he turns away)
  slash(0.07, 1.1, -0.705, 0.26, 0.6);
  slash(-0.1, 0.85, -0.705, 0.22, -0.7);
  // shoulder and arm tops: flat seams that read from the overhead camera
  for (const side of [-1, 1]) {
    seam(side * 0.44, 1.675, 0.04, 0.3, 0.055, side * 0.4);
    seam(side * 0.56, 1.675, -0.14, 0.18, 0.045, -side * 0.6);
    seam(side * 0.86, 1.54, 0, 0.26, 0.045, side * 0.15);
  }
  root.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  return root;
}

/** Returns a model for the extra monster kinds, or null for the base ones. */
export function makeExtraModel(kind) {
  if (kind === 'brute') return makeBrute();
  if (kind === 'imp') return makeImp();
  if (kind === 'caster') return makeCaster();
  if (kind === 'warden') return makeWarden();
  if (kind === 'herald') return makeWarden();
  if (kind === 'cantor') return makeWarden();
  if (kind === 'crystal') return makeBrute();
  if (kind === 'forge') return makeBrute();
  if (kind === 'crypt') return makeBrute();
  if (kind === 'boss') return makeBrute();
  return null;
}
