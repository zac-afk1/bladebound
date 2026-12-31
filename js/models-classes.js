// Bladebound class models: rogue, mage and cleric built in code from primitives.
// The warrior keeps models.makeHero(). Every model exposes the same joints in userData:
// rig, rollPivot, torso, head, leftArm, rightArm, legs, sword, shield, cape.

import * as THREE from './vendor/three.module.js';
import { COLORS, isolateMaterials, makeHero } from './models.js';
import { makeHeroModel, onHeroReady, preloadHeroAssets } from './hero-real.js';

const geoCache = new Map();
const matCache = new Map();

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
const sphG = (r, w = 8, h = 6) => getGeo(`s:${r}:${w}:${h}`, () => new THREE.SphereGeometry(r, w, h));
const torusG = (r, t, s = 6) => getGeo(`t:${r}:${t}:${s}`, () => new THREE.TorusGeometry(r, t, 4, s, Math.PI * 1.15));

function lam(color, opts = {}) {
  const key = `l:${color}:${JSON.stringify(opts)}`;
  let mat = matCache.get(key);
  if (!mat) { mat = new THREE.MeshLambertMaterial({ color, flatShading: true, ...opts }); matCache.set(key, mat); }
  return mat;
}
function basic(color, opts = {}) {
  const key = `m:${color}:${JSON.stringify(opts)}`;
  let mat = matCache.get(key);
  if (!mat) { mat = new THREE.MeshBasicMaterial({ color, ...opts }); matCache.set(key, mat); }
  return mat;
}
function part(parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  parent.add(m);
  return m;
}
function shadows(root) {
  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return root;
}
function baseSkeleton() {
  const root = new THREE.Group();
  const rollPivot = new THREE.Group();
  rollPivot.position.y = 0.95;
  root.add(rollPivot);
  const rig = new THREE.Group();
  rig.position.y = -0.95;
  rollPivot.add(rig);
  return { root, rollPivot, rig };
}
function finish(root, rig, rollPivot, torso, head, leftArm, rightArm, shield, sword, cape, legs) {
  shadows(root);
  root.traverse((o) => { if (o.isMesh && o.material && o.material.isMeshBasicMaterial) o.castShadow = false; });
  isolateMaterials(root);
  root.userData = {
    ...root.userData, rig, rollPivot, torso, head, leftArm, rightArm, shield, sword, cape, legs,
    mats: root.userData.mats,
  };
  return root;
}

// ---------------------------------------------------------------- rogue

export function makeRogue() {
  const { root, rollPivot, rig } = baseSkeleton();
  const cloak = lam(0x2f6b4f);
  const cloakDark = lam(0x1d4634);
  const leather = lam(COLORS.leather);
  const leatherDark = lam(COLORS.leatherDark);
  const skin = lam(0xd7a07a);
  const hair = lam(0x3a2416);
  const gold = lam(COLORS.gold);
  const bladeMat = lam(0xe6eef8, { emissive: 0x223244, emissiveIntensity: 0.5 });
  const eyeMat = basic(0xffe8a8);

  // Short hood cape.
  const cape = new THREE.Group();
  cape.position.set(0, 0.36, -0.25);
  part(cape, boxG(0.5, 0.64, 0.055), cloak, 0, -0.3, -0.04);
  part(cape, boxG(0.18, 0.52, 0.05), cloakDark, -0.16, -0.24, -0.03, 0, 0, -0.08);
  part(cape, boxG(0.18, 0.52, 0.05), cloakDark, 0.16, -0.24, -0.03, 0, 0, 0.08);
  part(cape, boxG(0.52, 0.055, 0.062), gold, 0, -0.61, -0.04);

  // Torso.
  const torso = new THREE.Group();
  torso.position.y = 1.26;
  torso.add(cape);
  part(torso, boxG(0.42, 0.28, 0.3), leatherDark, 0, -0.22, 0);
  part(torso, boxG(0.52, 0.11, 0.37), leather, 0, -0.4, 0);
  part(torso, boxG(0.14, 0.14, 0.05), gold, 0, -0.4, 0.195);
  part(torso, boxG(0.58, 0.54, 0.35), cloak, 0, 0.14, 0);
  part(torso, boxG(0.1, 0.56, 0.36), leatherDark, -0.08, 0.12, 0.005, 0, 0, 0.62);
  part(torso, boxG(0.62, 0.08, 0.38), leatherDark, 0, 0.42, 0);
  for (const side of [-1, 1]) {
    part(torso, boxG(0.26, 0.16, 0.36), leather, side * 0.41, 0.41, 0, 0, 0, side * 0.14);
    part(torso, boxG(0.28, 0.05, 0.38), gold, side * 0.42, 0.49, 0, 0, 0, side * 0.14);
  }
  rig.add(torso);

  // Head with hood.
  const head = new THREE.Group();
  head.position.set(0, 1.85, 0);
  part(head, boxG(0.17, 0.16, 0.17), leatherDark, 0, -0.26, 0);
  part(head, icoG(0.25, 1), skin, 0, 0, 0.01).scale.set(0.9, 1.0, 0.9);
  part(head, boxG(0.36, 0.22, 0.34), cloak, 0, 0.12, -0.03);
  part(head, boxG(0.42, 0.14, 0.4), cloak, 0, 0.25, -0.06, -0.12, 0, 0);
  part(head, coneG(0.16, 0.42, 4), cloakDark, 0, 0.32, -0.34, -1.05, 0, 0);
  part(head, boxG(0.1, 0.34, 0.3), cloak, -0.23, 0.0, -0.02, 0, 0, -0.08);
  part(head, boxG(0.1, 0.34, 0.3), cloak, 0.23, 0.0, -0.02, 0, 0, 0.08);
  part(head, boxG(0.34, 0.16, 0.08), leatherDark, 0, -0.13, 0.205);
  part(head, boxG(0.05, 0.2, 0.08), leatherDark, -0.14, 0.02, 0.2);
  part(head, boxG(0.05, 0.2, 0.08), leatherDark, 0.14, 0.02, 0.2);
  part(head, boxG(0.075, 0.032, 0.03), eyeMat, -0.085, 0.03, 0.235);
  part(head, boxG(0.075, 0.032, 0.03), eyeMat, 0.085, 0.03, 0.235);
  part(head, boxG(0.3, 0.09, 0.1), hair, 0, 0.11, 0.18, -0.25, 0, 0);
  rig.add(head);

  // Legs.
  const legs = [];
  for (const side of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(side * 0.16, 0.82, 0);
    part(leg, boxG(0.21, 0.42, 0.24), leatherDark, 0, -0.2, 0);
    part(leg, boxG(0.22, 0.34, 0.26), leather, 0, -0.56, 0.015);
    part(leg, boxG(0.24, 0.14, 0.36), leatherDark, 0, -0.7, 0.06);
    part(leg, boxG(0.25, 0.07, 0.1), gold, 0, -0.59, 0.14);
    rig.add(leg);
    legs.push(leg);
  }
  part(rig, boxG(0.44, 0.18, 0.3), leatherDark, 0, 0.88, 0);

  // Off-hand dagger (stored on the shield joint).
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.5, 1.64, 0);
  part(leftArm, boxG(0.18, 0.4, 0.22), cloakDark, 0, -0.2, 0);
  part(leftArm, boxG(0.17, 0.36, 0.2), leather, 0, -0.55, 0.02);
  part(leftArm, boxG(0.21, 0.07, 0.23), gold, 0, -0.7, 0.02);
  const shield = new THREE.Group();
  shield.position.set(-0.03, -0.68, 0.14);
  part(shield, cylG(0.042, 0.048, 0.24, 6), leatherDark, 0, -0.08, 0);
  part(shield, boxG(0.24, 0.055, 0.08), gold, 0, 0.04, 0);
  part(shield, boxG(0.085, 0.66, 0.035), bladeMat, 0, 0.39, 0);
  part(shield, coneG(0.06, 0.15, 4), bladeMat, 0, 0.79, 0);
  leftArm.add(shield);
  rig.add(leftArm);

  // Main-hand dagger.
  const rightArm = new THREE.Group();
  rightArm.position.set(0.5, 1.64, 0);
  part(rightArm, boxG(0.18, 0.4, 0.22), cloakDark, 0, -0.2, 0);
  part(rightArm, boxG(0.17, 0.36, 0.2), leather, 0, -0.55, 0.02);
  part(rightArm, boxG(0.21, 0.07, 0.23), gold, 0, -0.7, 0.02);
  const sword = new THREE.Group();
  sword.position.set(0, -0.74, 0.08);
  part(sword, cylG(0.045, 0.05, 0.25, 6), leatherDark, 0, -0.08, 0);
  part(sword, icoG(0.065, 0), gold, 0, -0.22, 0);
  part(sword, boxG(0.28, 0.06, 0.09), gold, 0, 0.05, 0);
  part(sword, boxG(0.09, 0.74, 0.036), bladeMat, 0, 0.44, 0);
  part(sword, boxG(0.028, 0.64, 0.045), basic(0xffffff), 0, 0.42, 0);
  part(sword, coneG(0.06, 0.17, 4), bladeMat, 0, 0.9, 0);
  sword.scale.setScalar(1.05);
  rightArm.add(sword);
  rig.add(rightArm);

  // Bow slung on the back.
  const bow = new THREE.Group();
  bow.position.set(0.02, 1.42, -0.33);
  bow.rotation.set(0.12, 0, 0.5);
  part(bow, torusG(0.44, 0.032, 8), lam(COLORS.wood), 0, 0, 0, 0, 0, Math.PI * 0.42);
  part(bow, boxG(0.02, 0.98, 0.02), lam(0xe8e0cc), 0.02, 0.0, 0, 0, 0, 0.04);
  rig.add(bow);

  return finish(root, rig, rollPivot, torso, head, leftArm, rightArm, shield, sword, cape, legs);
}

// ---------------------------------------------------------------- mage

export function makeMage() {
  const { root, rollPivot, rig } = baseSkeleton();
  const robe = lam(0x3d52b8);
  const robeDark = lam(0x293a8c);
  const robeLight = lam(0x637ce6);
  const mantle = lam(0x5a3b9e);
  const gold = lam(COLORS.gold);
  const skin = lam(0xe0b48e);
  const beard = lam(0xece9df);
  const wood = lam(COLORS.woodDark);
  const crystal = lam(0x9fe8ff, { emissive: 0x3aa6e0, emissiveIntensity: 1.05 });
  const crystalDark = lam(0x63c4f2, { emissive: 0x1f6ea8, emissiveIntensity: 0.8 });
  const eyeMat = basic(0xd8f6ff);

  // Long back cape.
  const cape = new THREE.Group();
  cape.position.set(0, 0.36, -0.25);
  part(cape, boxG(0.62, 0.94, 0.06), robeDark, 0, -0.42, -0.04);
  part(cape, boxG(0.2, 0.82, 0.055), mantle, -0.24, -0.36, -0.03, 0, 0, -0.06);
  part(cape, boxG(0.2, 0.82, 0.055), mantle, 0.24, -0.36, -0.03, 0, 0, 0.06);
  part(cape, boxG(0.64, 0.07, 0.068), gold, 0, -0.9, -0.04);

  // Torso and robe skirt.
  const torso = new THREE.Group();
  torso.position.y = 1.26;
  torso.add(cape);
  part(torso, boxG(0.46, 0.28, 0.34), robeDark, 0, -0.22, 0);
  part(torso, boxG(0.6, 0.1, 0.4), gold, 0, -0.38, 0);
  part(torso, boxG(0.64, 0.58, 0.4), robe, 0, 0.14, 0);
  part(torso, boxG(0.12, 0.56, 0.42), gold, 0, 0.12, 0.005);
  part(torso, boxG(0.64, 0.07, 0.42), robeLight, 0, 0.44, 0);
  part(torso, octaG(0.12), crystal, 0, 0.18, 0.215).scale.set(0.9, 1.2, 0.4);
  for (const side of [-1, 1]) {
    part(torso, boxG(0.34, 0.24, 0.42), robeLight, side * 0.46, 0.36, 0, 0, 0, side * 0.2);
    part(torso, boxG(0.38, 0.07, 0.45), gold, side * 0.47, 0.49, 0, 0, 0, side * 0.2);
  }
  // Flared robe over the legs.
  part(rig, boxG(0.66, 0.72, 0.46), robe, 0, 0.58, 0);
  part(rig, boxG(0.72, 0.12, 0.52), robeDark, 0, 0.26, 0);
  part(rig, boxG(0.74, 0.06, 0.54), gold, 0, 0.2, 0);
  part(rig, boxG(0.14, 0.68, 0.05), gold, 0, 0.56, 0.235);

  // Head, beard and pointed hat.
  const head = new THREE.Group();
  head.position.set(0, 1.85, 0);
  part(head, boxG(0.17, 0.14, 0.17), skin, 0, -0.26, 0);
  part(head, icoG(0.27, 1), skin, 0, 0, 0.02).scale.set(0.9, 1.0, 0.9);
  part(head, boxG(0.075, 0.036, 0.03), eyeMat, -0.095, 0.04, 0.255);
  part(head, boxG(0.075, 0.036, 0.03), eyeMat, 0.095, 0.04, 0.255);
  part(head, boxG(0.28, 0.075, 0.1), beard, 0, 0.1, 0.21, 0.28, 0, 0);
  part(head, coneG(0.23, 0.55, 5), beard, 0, -0.3, 0.19, Math.PI + 0.12, 0, 0);
  part(head, cylG(0.27, 0.3, 0.12, 6), mantle, 0, 0.22, 0);
  part(head, cylG(0.52, 0.54, 0.07, 8), robeDark, 0, 0.29, 0);
  part(head, cylG(0.32, 0.34, 0.06, 8), gold, 0, 0.35, 0);
  part(head, coneG(0.31, 0.92, 6), robe, 0, 0.72, -0.06, -0.16, 0, 0);
  part(head, octaG(0.075), crystal, 0, 0.38, 0.32);
  rig.add(head);

  // Legs (mostly under the robe).
  const legs = [];
  for (const side of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(side * 0.18, 0.82, 0);
    part(leg, boxG(0.22, 0.4, 0.24), robeDark, 0, -0.2, 0);
    part(leg, boxG(0.24, 0.28, 0.3), wood, 0, -0.66, 0.05);
    rig.add(leg);
    legs.push(leg);
  }

  // Left hand: a glowing focus orb.
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.56, 1.64, 0);
  part(leftArm, boxG(0.28, 0.42, 0.3), robeLight, 0, -0.2, 0);
  part(leftArm, boxG(0.22, 0.34, 0.24), robe, 0, -0.56, 0.02);
  part(leftArm, boxG(0.25, 0.08, 0.27), gold, 0, -0.73, 0.02);
  const shield = new THREE.Group();
  shield.position.set(-0.04, -0.74, 0.18);
  part(shield, octaG(0.15), crystal, 0, 0, 0);
  leftArm.add(shield);
  rig.add(leftArm);

  // Right hand: crystal staff (stored on the sword joint).
  const rightArm = new THREE.Group();
  rightArm.position.set(0.56, 1.64, 0);
  part(rightArm, boxG(0.28, 0.42, 0.3), robeLight, 0, -0.2, 0);
  part(rightArm, boxG(0.22, 0.34, 0.24), robe, 0, -0.56, 0.02);
  part(rightArm, boxG(0.25, 0.08, 0.27), gold, 0, -0.73, 0.02);
  const sword = new THREE.Group();
  sword.position.set(0, -0.74, 0.1);
  part(sword, cylG(0.045, 0.06, 1.95, 6), wood, 0, 0.32, 0);
  part(sword, cylG(0.085, 0.085, 0.1, 6), gold, 0, 1.3, 0);
  part(sword, boxG(0.34, 0.06, 0.1), gold, 0, 1.36, 0);
  part(sword, octaG(0.2), crystal, 0, 1.58, 0).scale.set(0.9, 1.25, 0.9);
  part(sword, coneG(0.07, 0.26, 4), crystalDark, -0.18, 1.45, 0, 0, 0, 0.7);
  part(sword, coneG(0.07, 0.26, 4), crystalDark, 0.18, 1.45, 0, 0, 0, -0.7);
  part(sword, icoG(0.07, 0), gold, 0, -0.68, 0);
  sword.scale.setScalar(1.0);
  rightArm.add(sword);
  rig.add(rightArm);

  return finish(root, rig, rollPivot, torso, head, leftArm, rightArm, shield, sword, cape, legs);
}

// ---------------------------------------------------------------- cleric

export function makeCleric() {
  const { root, rollPivot, rig } = baseSkeleton();
  const plate = lam(0xe6dfcd);
  const plateDark = lam(0xb9b09a);
  const steel = lam(COLORS.steelLight);
  const steelDark = lam(COLORS.steelDark);
  const gold = lam(COLORS.gold);
  const tabard = lam(0x2f64c8);
  const tabardDark = lam(0x1f448f);
  const crimson = lam(COLORS.crimson);
  const capeMat = lam(0x9c2434);
  const leatherDark = lam(COLORS.leatherDark);
  const eyeMat = basic(0xfff0c0);

  // Half cape in red and gold.
  const cape = new THREE.Group();
  cape.position.set(0, 0.36, -0.25);
  part(cape, boxG(0.68, 0.82, 0.06), capeMat, 0, -0.36, -0.04);
  part(cape, boxG(0.2, 0.72, 0.055), plate, -0.27, -0.32, -0.03, 0, 0, -0.07);
  part(cape, boxG(0.2, 0.72, 0.055), plate, 0.27, -0.32, -0.03, 0, 0, 0.07);
  part(cape, boxG(0.7, 0.07, 0.068), gold, 0, -0.78, -0.04);

  // Torso with tabard and cross.
  const torso = new THREE.Group();
  torso.position.y = 1.26;
  torso.add(cape);
  part(torso, boxG(0.5, 0.28, 0.36), leatherDark, 0, -0.22, 0);
  part(torso, boxG(0.66, 0.12, 0.46), gold, 0, -0.4, 0);
  part(torso, boxG(0.76, 0.62, 0.46), plate, 0, 0.13, 0);
  part(torso, boxG(0.8, 0.08, 0.49), steel, 0, 0.43, 0);
  part(torso, boxG(0.3, 0.5, 0.05), tabard, 0, 0.08, 0.245);
  part(torso, boxG(0.1, 0.34, 0.06), gold, 0, 0.12, 0.26);
  part(torso, boxG(0.24, 0.1, 0.06), gold, 0, 0.18, 0.26);
  for (const side of [-1, 1]) {
    part(torso, boxG(0.38, 0.24, 0.48), plate, side * 0.5, 0.4, 0);
    part(torso, boxG(0.42, 0.07, 0.52), gold, side * 0.5, 0.53, 0);
    part(torso, boxG(0.32, 0.14, 0.44), plateDark, side * 0.54, 0.28, 0, 0, 0, side * 0.16);
  }
  // Tabard skirt.
  part(rig, boxG(0.34, 0.56, 0.06), tabard, 0, 0.6, 0.22);
  part(rig, boxG(0.34, 0.56, 0.06), tabardDark, 0, 0.6, -0.21);
  part(rig, boxG(0.12, 0.46, 0.07), gold, 0, 0.6, 0.225);

  // Helmet and plume.
  const head = new THREE.Group();
  head.position.set(0, 1.85, 0);
  part(head, boxG(0.2, 0.16, 0.2), steelDark, 0, -0.27, 0);
  part(head, icoG(0.29, 1), plate, 0, 0, 0).scale.set(0.92, 1.0, 0.94);
  part(head, boxG(0.36, 0.17, 0.09), steelDark, 0, -0.04, 0.235);
  part(head, boxG(0.09, 0.04, 0.03), eyeMat, -0.09, -0.04, 0.285);
  part(head, boxG(0.09, 0.04, 0.03), eyeMat, 0.09, -0.04, 0.285);
  part(head, boxG(0.33, 0.08, 0.34), gold, 0, 0.14, 0);
  for (const side of [-1, 1]) {
    part(head, boxG(0.09, 0.24, 0.3), plate, side * 0.27, -0.05, 0.02);
    part(head, boxG(0.09, 0.06, 0.32), gold, side * 0.275, 0.07, 0.02);
  }
  part(head, boxG(0.09, 0.12, 0.5), gold, 0, 0.31, -0.02);
  part(head, boxG(0.16, 0.14, 0.44), crimson, 0, 0.42, -0.1, -0.18, 0, 0);
  part(head, boxG(0.15, 0.3, 0.2), capeMat, 0, 0.36, -0.38, 0.42, 0, 0);
  part(head, coneG(0.07, 0.2, 4), crimson, -0.32, 0.28, -0.12, 0.1, 0, 0.9);
  part(head, coneG(0.07, 0.2, 4), crimson, 0.32, 0.28, -0.12, 0.1, 0, -0.9);
  rig.add(head);

  // Legs.
  const legs = [];
  for (const side of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(side * 0.2, 0.82, 0);
    part(leg, boxG(0.26, 0.42, 0.3), plateDark, 0, -0.2, 0);
    part(leg, boxG(0.29, 0.34, 0.34), plate, 0, -0.56, 0.02);
    part(leg, boxG(0.31, 0.1, 0.1), gold, 0, -0.39, 0.17);
    part(leg, boxG(0.29, 0.16, 0.42), leatherDark, 0, -0.69, 0.07);
    part(leg, boxG(0.3, 0.09, 0.12), steel, 0, -0.68, 0.28);
    rig.add(leg);
    legs.push(leg);
  }
  part(rig, boxG(0.52, 0.2, 0.36), leatherDark, 0, 0.88, 0);

  // Left arm with a tall kite shield.
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.58, 1.64, 0);
  part(leftArm, boxG(0.22, 0.42, 0.26), steelDark, 0, -0.2, 0);
  part(leftArm, boxG(0.2, 0.38, 0.24), plate, 0, -0.57, 0.02);
  part(leftArm, boxG(0.24, 0.08, 0.27), gold, 0, -0.72, 0.02);
  const shield = new THREE.Group();
  shield.position.set(-0.05, -0.54, 0.24);
  part(shield, boxG(0.66, 0.86, 0.09), steel, 0, 0, 0);
  part(shield, boxG(0.72, 0.1, 0.11), gold, 0, 0.4, 0);
  part(shield, boxG(0.72, 0.1, 0.11), gold, 0, -0.4, 0);
  part(shield, boxG(0.1, 0.84, 0.11), gold, -0.31, 0, 0);
  part(shield, boxG(0.1, 0.84, 0.11), gold, 0.31, 0, 0);
  part(shield, boxG(0.24, 0.62, 0.115), tabard, 0, 0, 0.005);
  part(shield, boxG(0.08, 0.4, 0.125), gold, 0, 0.03, 0.005);
  part(shield, boxG(0.3, 0.08, 0.125), gold, 0, 0.1, 0.005);
  part(shield, icoG(0.1, 0), gold, 0, 0.1, 0.09);
  leftArm.add(shield);
  rig.add(leftArm);

  // Right arm with a flanged mace.
  const rightArm = new THREE.Group();
  rightArm.position.set(0.58, 1.64, 0);
  part(rightArm, boxG(0.22, 0.42, 0.26), steelDark, 0, -0.2, 0);
  part(rightArm, boxG(0.2, 0.38, 0.24), plate, 0, -0.57, 0.02);
  part(rightArm, boxG(0.24, 0.08, 0.27), gold, 0, -0.72, 0.02);
  const sword = new THREE.Group();
  sword.position.set(0, -0.74, 0.08);
  part(sword, cylG(0.05, 0.058, 0.92, 6), leatherDark, 0, 0.3, 0);
  part(sword, icoG(0.075, 0), gold, 0, -0.16, 0);
  part(sword, cylG(0.11, 0.11, 0.08, 6), gold, 0, 0.78, 0);
  part(sword, boxG(0.38, 0.42, 0.38), steel, 0, 1.02, 0);
  part(sword, boxG(0.44, 0.09, 0.44), gold, 0, 1.02, 0);
  part(sword, boxG(0.09, 0.46, 0.44), gold, 0, 1.02, 0);
  for (const side of [-1, 1]) {
    part(sword, boxG(0.16, 0.34, 0.16), plate, side * 0.26, 1.02, 0, 0, 0, side * -0.35);
    part(sword, boxG(0.16, 0.34, 0.16), plate, 0, 1.02, side * 0.26, side * 0.35, 0, 0);
  }
  part(sword, octaG(0.1), gold, 0, 1.3, 0);
  sword.scale.setScalar(1.02);
  rightArm.add(sword);
  rig.add(rightArm);

  return finish(root, rig, rollPivot, torso, head, leftArm, rightArm, shield, sword, cape, legs);
}

// ---------------------------------------------------------------- router

/** One factory per class; the warrior stays in models.js.
 *  When the real skinned hero is loaded for this class, use it instead. */
export function makeClassModel(id) {
  const real = makeHeroModel(id);
  if (real) return real;
  if (id === 'rogue') return makeRogue();
  if (id === 'mage') return makeMage();
  if (id === 'cleric') return makeCleric();
  return makeHero();
}

// Start loading the real hero models during the title screen. Nothing waits on this.
preloadHeroAssets();
export { onHeroReady };
