// Bladebound real hero: skinned Quaternius body + animations, with per-class gear
// built in code and attached to the rig's bones. If anything fails here the game
// falls back to the code-built hero in models-classes.js.
//
// Public API (all fail softly):
//   preloadHeroAssets()             start loading the shared male body + animation file
//   isHeroReady(classId)            true when the class's body and animations are loaded
//   makeHeroModel(classId)          THREE.Group for the real hero, or null (not ready / failed)
//   animateHero(root, dt, info)     pick and crossfade the clip for the current game state
//   onHeroReady(fn)                 call fn(classId) when a body or animation finishes loading
//   heroLoadInfo()                  load timings and byte sizes (for tests and the debug hook)

import * as THREE from './vendor/three.module.js';
import { cloneGLB, loadGLB, playClip } from './glb.js';

const ASSET_URL = (name) => new URL(`../assets/characters/${name}`, import.meta.url).href;
const FEMALE_CLASSES = { rogue: true, mage: true };
const HERO_HEIGHT = 2.0;
const CLASS_IDS = ['warrior', 'rogue', 'mage', 'cleric'];

const assets = { male: null, female: null, anims: null };
const loading = { male: null, female: null, anims: null };
const failed = { male: false, female: false, anims: false };
const readyCbs = [];
const loadInfo = { startedAt: 0, maleMs: null, animsMs: null, femaleMs: null, bytes: {}, failed: {}, pending: {} };

// ---------------------------------------------------------------- loading

function startLoad(key) {
  if (assets[key] || loading[key] || failed[key]) return;
  const file = key === 'male' ? 'hero-male.glb' : key === 'female' ? 'hero-female.glb' : 'hero-anims.glb';
  const url = ASSET_URL(file);
  const t0 = performance.now();
  loadInfo.pending[key] = true;
  loading[key] = loadGLB(url).then((res) => {
    loadInfo.pending[key] = false;
    if (!res) {
      failed[key] = true;
      loadInfo.failed[key] = true;
      return;
    }
    assets[key] = res;
    if (key === 'female') loadInfo.femaleMs = Math.round(performance.now() - t0);
    else loadInfo[key + 'Ms'] = Math.round(performance.now() - t0);
    try {
      const entries = performance.getEntriesByType('resource');
      const hit = entries.find((e) => e.name && e.name.endsWith(file));
      if (hit) loadInfo.bytes[key] = Math.round(hit.decodedBodySize || hit.transferSize || 0);
    } catch (e) { /* resource timing can be blocked */ }
    for (const cb of readyCbs.slice()) { try { cb(); } catch (e) { /* ignore */ } }
  }).catch(() => { failed[key] = true; loadInfo.pending[key] = false; });
}

function storedClass() {
  try { return localStorage.getItem('bladebound.save.v1.class'); } catch (e) { return null; }
}

/** Start loading the shared hero assets. Safe to call many times. */
export function preloadHeroAssets() {
  if (!loadInfo.startedAt) loadInfo.startedAt = performance.now();
  startLoad('anims');
  startLoad('male');
  // The female body is shared by rogue and mage. Load it only when one of them is in use.
  if (FEMALE_CLASSES[storedClass()]) startLoad('female');
}

function ensureClassAssets(classId) {
  preloadHeroAssets();
  if (FEMALE_CLASSES[classId]) startLoad('female');
}

export function isHeroReady(classId) {
  if (!assets.male || !assets.anims) return false;
  if (FEMALE_CLASSES[classId] && !assets.female) return false;
  return true;
}

export function onHeroReady(fn) {
  if (typeof fn === 'function') readyCbs.push(fn);
}

export function heroLoadInfo() {
  return {
    ready: CLASS_IDS.filter((id) => isHeroReady(id)),
    maleMs: loadInfo.maleMs,
    animsMs: loadInfo.animsMs,
    femaleMs: loadInfo.femaleMs,
    bytes: { ...loadInfo.bytes },
    failed: { ...loadInfo.failed },
  };
}

// ---------------------------------------------------------------- gear helpers

const geoCache = new Map();
const matCache = new Map();

function geo(key, make) {
  let g = geoCache.get(key);
  if (!g) { g = make(); geoCache.set(key, g); }
  return g;
}
const boxG = (w, h, d) => geo(`b:${w}:${h}:${d}`, () => new THREE.BoxGeometry(w, h, d));
const cylG = (rt, rb, h, s = 8) => geo(`c:${rt}:${rb}:${h}:${s}`, () => new THREE.CylinderGeometry(rt, rb, h, s));
const openCylG = (rt, rb, h, s = 8) => geo(`o:${rt}:${rb}:${h}:${s}`, () => new THREE.CylinderGeometry(rt, rb, h, s, 1, true));
const coneG = (r, h, s = 6) => geo(`k:${r}:${h}:${s}`, () => new THREE.ConeGeometry(r, h, s));
const icoG = (r, d = 0) => geo(`i:${r}:${d}`, () => new THREE.IcosahedronGeometry(r, d));
const octaG = (r) => geo(`o2:${r}`, () => new THREE.OctahedronGeometry(r, 0));
const capG = (r, frac = 0.56, s = 8) => geo(`cap:${r}:${frac}:${s}`, () => new THREE.SphereGeometry(r, s, 4, 0, Math.PI * 2, 0, Math.PI * frac));
const splitCylG = (rt, rb, h, s, gap) => geo(`sp:${rt}:${rb}:${h}:${s}:${gap}`, () => new THREE.CylinderGeometry(rt, rb, h, s, 1, true, gap, Math.PI * 2 - gap * 2));
const hoodG = (r) => geo(`hood:${r}`, () => new THREE.SphereGeometry(r, 8, 6, Math.PI / 2 + 0.72, Math.PI * 2 - 1.44, 0, Math.PI * 0.9));

function lam(color, opts = null) {
  const key = opts ? `l:${color}:${JSON.stringify(opts)}` : `l:${color}`;
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshLambertMaterial({ color, flatShading: true, ...(opts || {}) });
    matCache.set(key, m);
  }
  return m;
}
function cloth(color) {
  const key = `cloth:${color}`;
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshLambertMaterial({ color, flatShading: true, side: THREE.DoubleSide });
    matCache.set(key, m);
  }
  return m;
}

// Palette shared by the four outfits.
const P = {
  steel: lam(0x93a8c4), steelDark: lam(0x3c4b63), steelLight: lam(0xc9d7e8), iron: lam(0x4a5364),
  gold: lam(0xf2c14e), leather: lam(0x6a4527), leatherDark: lam(0x3a2517),
  red: lam(0xa8283a), redDark: lam(0x6f1a28), blue: lam(0x3558b8), blueDark: lam(0x223a80),
  purple: lam(0x5a3fb0), purpleDark: lam(0x34236e), purpleLight: lam(0x7f66d8),
  green: cloth(0x2f6b4f), greenDark: cloth(0x1d4634), greenLeather: lam(0x24493a),
  white: lam(0xe6e0d0), wood: lam(0x6b4423), woodDark: lam(0x4a2d17),
  blade: lam(0xe6eef8, { emissive: 0x243446, emissiveIntensity: 0.55 }),
  bladeEdge: lam(0xffffff),
  crystal: lam(0x9fe8ff, { emissive: 0x3aa6e0, emissiveIntensity: 1.0 }),
  crystalDark: lam(0x63c4f2, { emissive: 0x1f6ea8, emissiveIntensity: 0.8 }),
  dark: lam(0x14161c),
};

function part(parent, g, mat, x, y, z, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(g, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

const _v = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3(1, 1, 1);
const _m = new THREE.Matrix4();
const _inv = new THREE.Matrix4();

// Attach a gear group to a bone. The group's children are authored in the model's
// rest-pose coordinates (hero standing at the origin, facing +Z, 2.0 units tall),
// so every piece lines up with the body no matter how the bone axes are set up.
function attach(model, boneName, px = 0, py = 0, pz = 0, rx = 0, ry = 0, rz = 0) {
  const bone = model.getObjectByName(boneName);
  if (!bone) return null;
  const g = new THREE.Group();
  g.name = 'gear_' + boneName;
  _v.set(px, py, pz);
  _e.set(rx, ry, rz);
  _q.setFromEuler(_e);
  _m.compose(_v, _q, _s);
  _inv.copy(bone.matrixWorld).invert();
  _m.premultiply(_inv);
  _m.decompose(g.position, g.quaternion, g.scale);
  bone.add(g);
  return g;
}

function buildUpper(att) {
  const spine = att('spine_02');
  const shoulders = att('spine_03');
  const pelvis = att('pelvis');
  const head = att('Head');
  const armL = att('upperarm_l');
  const armR = att('upperarm_r');
  const foreL = att('lowerarm_l');
  const foreR = att('lowerarm_r');
  return { spine, shoulders, pelvis, head, armL, armR, foreL, foreR };
}

// Shared legs: thigh guard, greave, knee and boot on both legs.
function buildLegs(att, { thigh, calf, boot, knee, cuff }) {
  for (const side of [-1, 1]) {
    const sfx = side < 0 ? 'r' : 'l';
    const x = side * 0.095;
    const thighG = att('thigh_' + sfx);
    if (thighG) part(thighG, cylG(0.098, 0.112, 0.44, 6), thigh, x, 0.83, -0.005);
    const calfG = att('calf_' + sfx);
    if (calfG) {
      part(calfG, cylG(0.083, 0.102, 0.40, 6), calf, side * 0.09, 0.34, -0.05);
      if (knee) part(calfG, icoG(0.082, 0), knee, side * 0.09, 0.57, -0.005);
    }
    const footG = att('foot_' + sfx);
    if (footG) {
      part(footG, boxG(0.145, 0.135, 0.31), boot, side * 0.09, 0.07, 0.028);
      if (cuff) part(footG, boxG(0.155, 0.045, 0.12), cuff, side * 0.09, 0.125, 0.05);
    }
  }
}

// ---------------------------------------------------------------- warrior

function gearWarrior(att, hold) {
  const { spine, head, armL, armR, foreL, foreR } = buildUpper(att);
  const cape = att('spine_03');
  if (spine) {
    part(spine, cylG(0.262, 0.205, 0.60, 8), P.steel, 0, 1.32, -0.01).scale.z = 0.74;
    part(spine, boxG(0.30, 0.28, 0.07), P.steelLight, 0, 1.40, 0.115);
    part(spine, boxG(0.07, 0.34, 0.075), P.gold, 0, 1.38, 0.135);
    part(spine, cylG(0.228, 0.228, 0.10, 8), P.leatherDark, 0, 1.035, -0.01).scale.z = 0.74;
    part(spine, boxG(0.12, 0.11, 0.05), P.gold, 0, 1.035, 0.15);
  }
  const skirt = att('pelvis');
  if (skirt) {
    part(skirt, boxG(0.20, 0.46, 0.05), P.red, 0, 0.82, 0.115);
    part(skirt, boxG(0.215, 0.07, 0.06), P.gold, 0, 0.60, 0.118);
    part(skirt, boxG(0.36, 0.42, 0.05), P.steelDark, 0, 0.83, -0.115);
  }
  for (const [g, side] of [[armL, 1], [armR, -1]]) {
    if (!g) continue;
    const dome = part(g, icoG(0.17, 0), P.steel, side * 0.27, 1.64, -0.05);
    dome.scale.set(1.05, 0.78, 1.0);
    part(g, cylG(0.14, 0.17, 0.07, 6), P.gold, side * 0.30, 1.565, -0.05).rotation.z = side * 0.35;
    part(g, coneG(0.05, 0.16, 5), P.steelLight, side * 0.40, 1.74, -0.05, 0, 0, -side * 0.9);
  }
  for (const [g, side] of [[foreL, 1], [foreR, -1]]) {
    if (!g) continue;
    part(g, cylG(0.078, 0.092, 0.26, 6), P.steelDark, side * 0.66, 1.568, -0.065, 0, 0, Math.PI / 2);
    part(g, cylG(0.088, 0.088, 0.045, 6), P.gold, side * 0.75, 1.568, -0.06, 0, 0, Math.PI / 2);
  }
  if (head) {
    part(head, capG(0.158, 0.58), P.steel, 0, 1.875, 0.0);
    part(head, cylG(0.16, 0.165, 0.05, 8), P.gold, 0, 1.885, 0.0);
    part(head, boxG(0.05, 0.17, 0.06), P.steelLight, 0, 1.855, 0.14);
    part(head, boxG(0.05, 0.2, 0.22), P.steelDark, -0.125, 1.80, 0.0);
    part(head, boxG(0.05, 0.2, 0.22), P.steelDark, 0.125, 1.80, 0.0);
    part(head, boxG(0.22, 0.2, 0.06), P.steelDark, 0, 1.80, -0.105);
    part(head, boxG(0.045, 0.055, 0.32), P.steelLight, 0, 2.02, -0.01);
  }
  if (cape) {
    part(cape, boxG(0.58, 1.06, 0.05), P.red, 0, 1.03, -0.235, 0.07, 0, 0);
    part(cape, boxG(0.60, 0.075, 0.07), P.gold, 0, 1.56, -0.215, 0.07, 0, 0);
    part(cape, icoG(0.06, 0), P.gold, -0.25, 1.575, -0.085);
    part(cape, icoG(0.06, 0), P.gold, 0.25, 1.575, -0.085);
  }
  buildLegs(att, { thigh: P.steelDark, calf: P.steel, boot: P.leatherDark, knee: P.gold, cuff: P.steelDark });
  // Longsword in the right hand, kite shield in the left.
  if (hold) {
    const sword = new THREE.Group();
    part(sword, cylG(0.027, 0.03, 0.22, 6), P.leatherDark, 0, 0, 0, Math.PI / 2, 0, 0);
    part(sword, icoG(0.048, 0), P.gold, 0, 0, -0.125);
    part(sword, boxG(0.06, 0.30, 0.055), P.gold, 0, 0, 0.115);
    part(sword, boxG(0.024, 0.095, 0.92), P.blade, 0, 0, 0.60);
    part(sword, boxG(0.03, 0.026, 0.86), P.bladeEdge, 0, 0, 0.585);
    part(sword, coneG(0.058, 0.17, 4), P.blade, 0, 0, 1.14, Math.PI / 2, 0, 0).scale.x = 0.45;
    sword.position.set(-0.875, 1.555, -0.015);
    hold.r(sword);
  }
  if (hold) {
    const shield = new THREE.Group();
    part(shield, boxG(0.47, 0.62, 0.065), P.steel, 0, 0.02, 0);
    part(shield, coneG(0.2, 0.2, 4), P.steel, 0, -0.4, 0, Math.PI, 0, Math.PI / 4).scale.set(1.2, 1.0, 0.3);
    part(shield, boxG(0.51, 0.075, 0.08), P.gold, 0, 0.33, 0);
    part(shield, boxG(0.51, 0.075, 0.08), P.gold, 0, -0.26, 0);
    part(shield, boxG(0.075, 0.60, 0.08), P.gold, -0.22, 0.03, 0);
    part(shield, boxG(0.075, 0.60, 0.08), P.gold, 0.22, 0.03, 0);
    part(shield, boxG(0.11, 0.36, 0.085), P.red, 0, 0.06, 0);
    part(shield, boxG(0.30, 0.10, 0.085), P.red, 0, 0.12, 0);
    part(shield, icoG(0.075, 0), P.gold, 0, 0.11, 0.04);
    shield.position.set(0.86, 1.45, 0.075);
    hold.l(shield);
  }
}

// ---------------------------------------------------------------- rogue

function gearRogue(att, hold) {
  const { spine, shoulders, head, armL, armR, foreL, foreR } = buildUpper(att);
  if (shoulders) {
    part(shoulders, openCylG(0.155, 0.335, 0.52, 10), cloth(0x2f6b4f), 0, 1.37, -0.02).scale.z = 0.78;
    part(shoulders, openCylG(0.335, 0.35, 0.055, 10), P.gold, 0, 1.135, -0.02).scale.z = 0.78;
  }
  if (spine) {
    part(spine, cylG(0.222, 0.175, 0.52, 8), P.greenLeather, 0, 1.30, -0.01).scale.z = 0.74;
    part(spine, boxG(0.07, 0.46, 0.04), P.leatherDark, -0.04, 1.31, 0.105, 0, 0, 0.5);
    part(spine, boxG(0.50, 0.09, 0.28), P.leather, 0, 1.115, 0.0);
    part(spine, boxG(0.11, 0.10, 0.05), P.gold, 0, 1.115, 0.15);
    part(spine, icoG(0.075, 0), P.leather, -0.17, 1.50, 0.03);
    part(spine, icoG(0.075, 0), P.leather, 0.17, 1.50, 0.03);
  }
  for (const [g, side] of [[armL, 1], [armR, -1]]) {
    if (!g) continue;
    part(g, icoG(0.105, 0), P.leather, side * 0.255, 1.60, -0.05).scale.set(1.05, 0.85, 1.0);
    part(g, boxG(0.05, 0.2, 0.24), P.green, side * 0.19, 1.56, -0.05);
  }
  for (const [g, side] of [[foreL, 1], [foreR, -1]]) {
    if (!g) continue;
    part(g, cylG(0.064, 0.078, 0.24, 6), P.leatherDark, side * 0.66, 1.568, -0.065, 0, 0, Math.PI / 2);
    part(g, cylG(0.084, 0.084, 0.04, 6), P.gold, side * 0.57, 1.568, -0.07, 0, 0, Math.PI / 2);
  }
  if (head) {
    part(head, hoodG(0.192), P.green, 0, 1.875, -0.035);
    part(head, cylG(0.16, 0.185, 0.28, 8), P.greenDark, 0, 1.80, -0.06).scale.z = 0.8;
    part(head, coneG(0.10, 0.34, 5), P.green, 0, 1.985, -0.25, -1.15, 0, 0);
    part(head, boxG(0.33, 0.065, 0.11), P.leatherDark, 0, 1.745, 0.07);
    part(head, boxG(0.055, 0.13, 0.07), P.leatherDark, -0.112, 1.775, 0.095);
    part(head, boxG(0.055, 0.13, 0.07), P.leatherDark, 0.112, 1.775, 0.095);
  }
  const cape = att('spine_03');
  if (cape) {
    part(cape, boxG(0.50, 0.78, 0.045), P.green, 0, 1.16, -0.235, 0.06, 0, 0);
    part(cape, boxG(0.17, 0.66, 0.05), P.greenDark, -0.165, 1.11, -0.245, 0.06, 0, 0.05);
    part(cape, boxG(0.17, 0.66, 0.05), P.greenDark, 0.165, 1.11, -0.245, 0.06, 0, -0.05);
    part(cape, boxG(0.52, 0.06, 0.065), P.gold, 0, 1.555, -0.215, 0.06, 0, 0);
  }
  buildLegs(att, { thigh: P.greenLeather, calf: P.leather, boot: P.leatherDark, knee: P.gold, cuff: P.green });
  if (hold) {
    const makeDagger = () => {
      const d = new THREE.Group();
      part(d, cylG(0.024, 0.026, 0.15, 6), P.leatherDark, 0, 0, 0, Math.PI / 2, 0, 0);
      part(d, icoG(0.038, 0), P.gold, 0, 0, -0.09);
      part(d, boxG(0.045, 0.19, 0.04), P.gold, 0, 0, 0.085);
      part(d, boxG(0.018, 0.065, 0.42), P.blade, 0, 0, 0.30);
      part(d, boxG(0.022, 0.02, 0.38), P.bladeEdge, 0, 0, 0.29);
      part(d, coneG(0.04, 0.12, 4), P.blade, 0, 0, 0.57, Math.PI / 2, 0, 0).scale.x = 0.42;
      return d;
    };
    const dr = makeDagger();
    dr.position.set(-0.875, 1.555, -0.015);
    hold.r(dr);
    const dl = makeDagger();
    dl.position.set(0.875, 1.555, -0.015);
    hold.l(dl);
  }
}

// ---------------------------------------------------------------- mage

function gearMage(att, hold) {
  const { spine, head, foreL, foreR } = buildUpper(att);
  const pelvis = att('pelvis');
  const shoulders = att('spine_03');
  if (spine) {
    part(spine, cylG(0.245, 0.192, 0.56, 8), P.purple, 0, 1.32, -0.01).scale.z = 0.76;
    part(spine, cylG(0.20, 0.205, 0.10, 8), P.gold, 0, 1.085, -0.01).scale.z = 0.76;
    part(spine, boxG(0.09, 0.36, 0.045), P.gold, 0, 1.34, 0.115);
    part(spine, octaG(0.075), P.crystal, 0, 1.46, 0.135).scale.set(0.85, 1.2, 0.5);
  }
  if (shoulders) {
    part(shoulders, openCylG(0.15, 0.40, 0.30, 8), cloth(0x4a2f9e), 0, 1.49, -0.015).scale.z = 0.8;
    part(shoulders, openCylG(0.40, 0.415, 0.055, 8), P.gold, 0, 1.355, -0.015).scale.z = 0.8;
    // Long back cape.
    part(shoulders, boxG(0.60, 1.28, 0.05), cloth(0x34236e), 0, 0.92, -0.245, 0.055, 0, 0);
    part(shoulders, boxG(0.18, 1.14, 0.055), cloth(0x5a3fb0), -0.225, 0.95, -0.25, 0.055, 0, 0.05);
    part(shoulders, boxG(0.18, 1.14, 0.055), cloth(0x5a3fb0), 0.225, 0.95, -0.25, 0.055, 0, -0.05);
    part(shoulders, boxG(0.63, 0.075, 0.07), P.gold, 0, 0.31, -0.28, 0.055, 0, 0);
    part(shoulders, boxG(0.62, 0.07, 0.07), P.gold, 0, 1.565, -0.20, 0.055, 0, 0);
  }
  if (pelvis) {
    part(pelvis, splitCylG(0.25, 0.46, 1.02, 10, 0.66), cloth(0x5a3fb0), 0, 0.62, -0.03).scale.z = 0.92;
    part(pelvis, splitCylG(0.46, 0.475, 0.075, 10, 0.72), P.gold, 0, 0.145, -0.03).scale.z = 0.92;
    for (const side of [-1, 1]) {
      part(pelvis, boxG(0.16, 0.88, 0.035), cloth(0x4a2f9e), side * 0.175, 0.60, 0.215, 0.035, 0, side * -0.03);
      part(pelvis, boxG(0.175, 0.07, 0.045), P.gold, side * 0.20, 0.175, 0.235, 0.035, 0, side * -0.03);
    }
  }
  for (const [g, side] of [[foreL, 1], [foreR, -1]]) {
    if (!g) continue;
    part(g, cylG(0.09, 0.115, 0.30, 6), P.purple, side * 0.65, 1.568, -0.065, 0, 0, Math.PI / 2);
    part(g, cylG(0.10, 0.10, 0.05, 6), P.gold, side * 0.78, 1.568, -0.06, 0, 0, Math.PI / 2);
  }
  if (head) {
    part(head, cylG(0.34, 0.36, 0.045, 10), P.purpleDark, 0, 1.935, -0.01);
    part(head, cylG(0.19, 0.215, 0.075, 10), P.gold, 0, 1.985, -0.01);
    part(head, coneG(0.19, 0.62, 8), P.purple, 0, 2.29, -0.085, -0.24, 0, 0);
    const tip = part(head, octaG(0.055), P.gold, 0, 2.50, -0.24);
    tip.scale.set(1, 1.3, 1);
  }
  if (hold) {
    // Crystal staff, held upright when the arm hangs. In the T-pose it points along -X.
    const staff = new THREE.Group();
    part(staff, cylG(0.028, 0.036, 1.95, 6), P.wood, 0, 0.32, 0);
    part(staff, icoG(0.05, 0), P.gold, 0, -0.62, 0);
    part(staff, cylG(0.06, 0.06, 0.07, 6), P.gold, 0, 1.30, 0);
    part(staff, boxG(0.36, 0.055, 0.07), P.gold, 0, 1.36, 0);
    part(staff, octaG(0.17), P.crystal, 0, 1.60, 0).scale.set(0.85, 1.3, 0.85);
    part(staff, coneG(0.06, 0.24, 4), P.crystalDark, -0.18, 1.46, 0, 0, 0, 0.75);
    part(staff, coneG(0.06, 0.24, 4), P.crystalDark, 0.18, 1.46, 0, 0, 0, -0.75);
    staff.position.set(-0.875, 1.555, -0.015);
    staff.rotation.set(0, 0, -Math.PI / 2);
    hold.r(staff);
    // Focus orb in the left hand.
    const orb = new THREE.Group();
    part(orb, icoG(0.085, 0), P.crystal, 0, 0, 0);
    part(orb, cylG(0.035, 0.04, 0.09, 6), P.gold, 0, -0.09, 0);
    orb.position.set(0.90, 1.50, 0.04);
    hold.l(orb);
  }
}

// ---------------------------------------------------------------- cleric

function gearCleric(att, hold) {
  const { spine, head, armL, armR, foreL, foreR } = buildUpper(att);
  const shoulders = att('spine_03');
  const pelvis = att('pelvis');
  if (spine) {
    part(spine, cylG(0.275, 0.21, 0.62, 8), P.white, 0, 1.32, -0.01).scale.z = 0.75;
    part(spine, boxG(0.36, 0.42, 0.06), P.blue, 0, 1.32, 0.118);
    part(spine, boxG(0.085, 0.34, 0.07), P.gold, 0, 1.34, 0.13);
    part(spine, boxG(0.26, 0.085, 0.07), P.gold, 0, 1.42, 0.13);
    part(spine, cylG(0.235, 0.235, 0.11, 8), P.gold, 0, 1.03, -0.01).scale.z = 0.75;
    part(spine, boxG(0.14, 0.12, 0.06), P.gold, 0, 1.03, 0.155);
  }
  if (pelvis) {
    part(pelvis, boxG(0.34, 0.56, 0.055), P.blue, 0, 0.76, 0.112);
    part(pelvis, boxG(0.42, 0.52, 0.055), P.blueDark, 0, 0.78, -0.115);
    part(pelvis, boxG(0.10, 0.44, 0.065), P.gold, 0, 0.77, 0.118);
    part(pelvis, boxG(0.30, 0.08, 0.065), P.gold, 0, 0.90, 0.118);
  }
  for (const [g, side] of [[armL, 1], [armR, -1]]) {
    if (!g) continue;
    const dome = part(g, icoG(0.165, 0), P.white, side * 0.27, 1.635, -0.05);
    dome.scale.set(1.08, 0.8, 1.02);
    part(g, cylG(0.14, 0.172, 0.075, 6), P.gold, side * 0.30, 1.56, -0.05).rotation.z = side * 0.35;
  }
  for (const [g, side] of [[foreL, 1], [foreR, -1]]) {
    if (!g) continue;
    part(g, cylG(0.082, 0.096, 0.26, 6), P.white, side * 0.66, 1.568, -0.065, 0, 0, Math.PI / 2);
    part(g, cylG(0.094, 0.094, 0.05, 6), P.gold, side * 0.755, 1.568, -0.06, 0, 0, Math.PI / 2);
    part(g, cylG(0.09, 0.09, 0.045, 6), P.gold, side * 0.565, 1.568, -0.07, 0, 0, Math.PI / 2);
  }
  if (head) {
    part(head, capG(0.163, 0.56), P.white, 0, 1.875, 0.0);
    part(head, cylG(0.165, 0.17, 0.055, 8), P.gold, 0, 1.885, 0.0);
    part(head, boxG(0.055, 0.19, 0.07), P.gold, 0, 1.85, 0.135);
    part(head, boxG(0.06, 0.2, 0.23), P.white, -0.13, 1.80, 0.0);
    part(head, boxG(0.06, 0.2, 0.23), P.white, 0.13, 1.80, 0.0);
    part(head, boxG(0.23, 0.2, 0.06), P.white, 0, 1.80, -0.105);
    part(head, boxG(0.05, 0.07, 0.36), P.gold, 0, 2.02, -0.02);
    part(head, boxG(0.15, 0.13, 0.42), P.red, 0, 2.11, -0.12, -0.2, 0, 0);
    part(head, boxG(0.13, 0.26, 0.2), P.redDark, 0, 2.02, -0.37, 0.5, 0, 0);
    part(head, coneG(0.06, 0.2, 4), P.red, -0.22, 2.04, -0.1, 0.1, 0, 0.9);
    part(head, coneG(0.06, 0.2, 4), P.red, 0.22, 2.04, -0.1, 0.1, 0, -0.9);
  }
  if (shoulders) {
    part(shoulders, boxG(0.66, 0.86, 0.05), P.red, 0, 1.12, -0.24, 0.06, 0, 0);
    part(shoulders, boxG(0.19, 0.78, 0.055), P.white, -0.265, 1.14, -0.25, 0.06, 0, 0.07);
    part(shoulders, boxG(0.19, 0.78, 0.055), P.white, 0.265, 1.14, -0.25, 0.06, 0, -0.07);
    part(shoulders, boxG(0.68, 0.075, 0.07), P.gold, 0, 0.70, -0.29, 0.06, 0, 0);
    part(shoulders, boxG(0.66, 0.075, 0.07), P.gold, 0, 1.555, -0.205, 0.06, 0, 0);
  }
  buildLegs(att, { thigh: P.white, calf: P.white, boot: P.leatherDark, knee: P.gold, cuff: P.steelDark });
  if (hold) {
    // Flanged mace in the right hand; points up when the arm hangs.
    const mace = new THREE.Group();
    part(mace, cylG(0.036, 0.044, 0.95, 6), P.leatherDark, 0, 0.25, 0);
    part(mace, icoG(0.055, 0), P.gold, 0, -0.23, 0);
    part(mace, cylG(0.09, 0.09, 0.075, 6), P.gold, 0, 0.70, 0);
    part(mace, boxG(0.26, 0.32, 0.26), P.steelLight, 0, 0.955, 0);
    part(mace, boxG(0.31, 0.075, 0.31), P.gold, 0, 0.955, 0);
    part(mace, boxG(0.075, 0.35, 0.31), P.gold, 0, 0.955, 0);
    for (const side of [-1, 1]) {
      part(mace, boxG(0.13, 0.24, 0.13), P.white, side * 0.19, 0.955, 0, 0, 0, side * -0.35);
      part(mace, boxG(0.13, 0.24, 0.13), P.white, 0, 0.955, side * 0.19, side * 0.35, 0, 0);
    }
    part(mace, octaG(0.075), P.gold, 0, 1.17, 0);
    mace.position.set(-0.875, 1.555, -0.015);
    mace.rotation.set(0, 0, -Math.PI / 2);
    hold.r(mace);

    // Tall kite shield on the left arm.
    const shield = new THREE.Group();
    part(shield, boxG(0.46, 0.62, 0.065), P.steelLight, 0, 0.04, 0);
    part(shield, coneG(0.2, 0.22, 4), P.steelLight, 0, -0.37, 0, Math.PI, 0, Math.PI / 4).scale.set(1.15, 1.0, 0.3);
    part(shield, boxG(0.50, 0.08, 0.08), P.gold, 0, 0.36, 0);
    part(shield, boxG(0.50, 0.08, 0.08), P.gold, 0, -0.25, 0);
    part(shield, boxG(0.08, 0.62, 0.08), P.gold, -0.21, 0.05, 0);
    part(shield, boxG(0.08, 0.62, 0.08), P.gold, 0.21, 0.05, 0);
    part(shield, boxG(0.22, 0.44, 0.085), P.blue, 0, 0.07, 0);
    part(shield, boxG(0.075, 0.36, 0.09), P.gold, 0, 0.09, 0);
    part(shield, boxG(0.27, 0.075, 0.09), P.gold, 0, 0.15, 0);
    part(shield, icoG(0.08, 0), P.gold, 0, 0.16, 0.04);
    shield.position.set(0.86, 1.44, 0.075);
    hold.l(shield);
  }
}

const GEAR_BUILDERS = { warrior: gearWarrior, rogue: gearRogue, mage: gearMage, cleric: gearCleric };

// ---------------------------------------------------------------- model factory

function convertMaterial(mat) {
  try {
    if (!mat || !mat.isMeshStandardMaterial) return mat;
    const lambert = new THREE.MeshLambertMaterial({
      map: mat.map || null,
      color: mat.color ? mat.color.clone() : new THREE.Color(0xffffff),
      side: THREE.DoubleSide,
      transparent: mat.transparent === true,
      alphaTest: mat.alphaTest || 0,
      name: mat.name || '',
    });
    return lambert;
  } catch (e) { return mat; }
}

function collectMats(root) {
  const mats = [];
  const seen = new Set();
  root.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    const m = o.material;
    if (seen.has(m) || !m.emissive) return;
    seen.add(m);
    m.userData.baseEmissive = m.emissive.getHex();
    m.userData.baseEmissiveIntensity = m.emissiveIntensity !== undefined ? m.emissiveIntensity : 1;
    mats.push(m);
  });
  return mats;
}

/**
 * Build one real hero for a class. Returns null when the assets are not ready or
 * when anything fails, so the caller can keep the code-built hero.
 */
export function makeHeroModel(classId, tryBuild = false) {
  let female = false;
  try {
    ensureClassAssets(classId);
    if (!isHeroReady(classId)) return null;
    female = FEMALE_CLASSES[classId] === true;
    const source = female ? assets.female : assets.male;
    const model = cloneGLB(source);
    if (!model) return null;

    // Swap the PBR materials for cheap Lambert ones (keeps the texture and the face detail).
    model.traverse((o) => {
      if (!o.isMesh) return;
      if (o.isSkinnedMesh) o.frustumCulled = false;
      o.castShadow = true;
      o.receiveShadow = true;
      if (o.material) o.material = convertMaterial(o.material);
    });

    // Normalise to the height of the code hero and stand the feet on y = 0.
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const scale = size.y > 0.01 ? HERO_HEIGHT / size.y : 1;
    model.position.set(-center.x, -box.min.y, -center.z);

    const holder = new THREE.Group();
    holder.name = 'heroBody';
    holder.scale.setScalar(scale);
    holder.add(model);

    // Gear needs rest-pose world matrices. The holder sits at the origin here, so
    // bone.matrixWorld is in rest-pose hero coordinates (feet at y = 0, facing +Z).
    holder.updateMatrixWorld(true);
    const held = { r: [], l: [] };
    const hold = { r: (g) => held.r.push(g), l: (g) => held.l.push(g) };
    const att = (boneName, px, py, pz, rx, ry, rz) => attach(model, boneName, px, py, pz, rx, ry, rz);
    const builder = GEAR_BUILDERS[classId];
    if (builder) builder(att, hold);
    // Hang each held item off its hand bone, keeping its rest-pose placement.
    for (const side of ['r', 'l']) {
      const bone = model.getObjectByName('hand_' + side);
      if (!bone) continue;
      for (const item of held[side]) {
        holder.updateMatrixWorld(true);
        _m.compose(item.position, item.quaternion, _s);
        _inv.copy(bone.matrixWorld).invert();
        const wrap = new THREE.Group();
        wrap.name = 'gear_hand_' + side;
        _m.premultiply(_inv).decompose(wrap.position, wrap.quaternion, wrap.scale);
        item.position.set(0, 0, 0);
        item.quaternion.identity();
        wrap.add(item);
        bone.add(wrap);
      }
    }

    // Root: game positions this at the hero's feet and turns it to the facing angle.
    const root = new THREE.Group();
    root.name = 'heroReal_' + classId;
    root.add(holder);

    // Animation mixer on the body clone (the bones live there).
    const mixer = new THREE.AnimationMixer(model);
    const anim = { mixer, clips: assets.anims.clips, key: '', action: null, ts: 1, duration: 0, lastCombo: -1, dead: false, casting: false, rolling: false, hit: false };

    // Dummy joints keep the shared player code (pose reset, roll pivot) harmless.
    const dummy = () => new THREE.Group();
    const noop = dummy();
    root.userData = {
      ...root.userData,
      real: true, classId, female,
      rig: noop, rollPivot: noop, torso: noop, head: noop, leftArm: noop, rightArm: noop,
      legs: [noop, noop], sword: noop, shield: noop, cape: noop,
      anim, mixer, clips: anim.clips, mats: collectMats(root),
      dispose: () => { try { mixer.stopAllAction(); mixer.uncacheRoot(model); } catch (e) { /* ignore */ } },
    };
    return root;
  } catch (err) {
    console.warn('[hero] real hero build failed, using fallback:', err && err.message ? err.message : err);
    return null;
  }
}

// ---------------------------------------------------------------- animation

// Attack clips per class, keyed by combo index. fit = how much of the clip should
// finish within the game's attack window (1 = the whole clip).
const ATTACK_CLIPS = {
  warrior: [{ clip: 'Slash_A', fit: 0.95 }, { clip: 'Slash_B', fit: 0.95 }, { clip: 'Slash_B', fit: 0.85 }],
  rogue: [{ clip: 'Slash_A', fit: 0.95 }, { clip: 'Slash_B', fit: 0.95 }, { clip: 'Slash_A', fit: 0.9 }],
  mage: [{ clip: 'Attack', fit: 0.95 }, { clip: 'Slash_B', fit: 0.95 }],
  cleric: [{ clip: 'Slash_A', fit: 0.95 }, { clip: 'Slash_B', fit: 0.95 }],
};
const HIT_CLIP = 'Hit';
const DEATH_CLIP = 'Death';
const CAST_CLIP = 'Cast';
const ROLL_CLIP = 'Roll';
const CALM_CLIP = 'SwordIdle';
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

function clipDuration(a, name) {
  const clip = THREE.AnimationClip.findByName(a.clips, name);
  return clip ? clip.duration : 0;
}

function play(a, root, name, { loop = true, ts = 1, fade = 0.14, key }) {
  const clip = THREE.AnimationClip.findByName(a.clips, name);
  if (!clip) return false;
  const action = playClip(a.mixer, a.clips, name, { loop, fade, timeScale: ts, restart: true });
  if (!action) return false;
  a.key = key || name;
  a.action = action;
  a.ts = ts;
  a.duration = clip.duration;
  return true;
}

export function animateHero(root, dt, info) {
  const a = root.userData.anim;
  if (!a || !a.mixer) return;
  const classId = info.classId;
  const clsSpeed = info.classSpeed || 5;

  try {
    if (info.dead) {
      if (a.key !== 'death') play(a, root, DEATH_CLIP, { loop: false, ts: 1.0, fade: 0.12, key: 'death' });
    } else if (info.rolling) {
      if (a.key !== 'roll') {
        const dur = clipDuration(a, ROLL_CLIP) || 1.47;
        const ts = clamp(dur / (0.36 * 1.1), 1.6, 3.2);
        play(a, root, ROLL_CLIP, { loop: false, ts, fade: 0.06, key: 'roll' });
      }
    } else if (info.bbClip && performance.now() < info.bbClip.until) {
      // Active skill clip (player._bbClip): Slash_C, Cast, Heavy, Roll ...
      const clip = info.bbClip;
      const key = 'bb:' + clip.name + ':' + clip.started;
      if (a.key !== key) {
        const dur = clipDuration(a, clip.name) || 0.5;
        const ts = clamp(dur / Math.max(0.12, clip.dur || 0.4), 0.7, 2.4);
        if (!play(a, root, clip.name, { loop: false, ts, fade: 0.07, key })) {
          play(a, root, CAST_CLIP, { loop: false, ts, fade: 0.07, key });
        }
      }
    } else if (info.attack) {
      const atk = info.attack;
      const list = ATTACK_CLIPS[classId] || ATTACK_CLIPS.warrior;
      const spec = list[atk.combo % list.length];
      const key = 'atk:' + atk.combo;
      if (a.key !== key || a.lastAttack !== atk) {
        const dur = clipDuration(a, spec.clip) || 0.5;
        const ts = clamp(dur / Math.max(0.08, atk.dur * spec.fit), 0.55, 2.9);
        play(a, root, spec.clip, { loop: false, ts, fade: 0.07, key });
        a.lastAttack = atk;
      }
    } else if (info.casting) {
      if (!a.casting) {
        const cd = clipDuration(a, CAST_CLIP) || 0.5;
        const ts = clamp(cd / Math.max(0.12, info.castDur || 0.3), 0.8, 2.2);
        play(a, root, CAST_CLIP, { loop: false, ts, fade: 0.08, key: 'cast' });
      }
    } else if (info.hitT > 0) {
      if (a.key !== 'hit') {
        const dur = clipDuration(a, HIT_CLIP) || 0.33;
        play(a, root, HIT_CLIP, { loop: false, ts: clamp(dur / 0.3, 0.9, 1.5), fade: 0.05, key: 'hit' });
      }
    } else if (info.moving && info.speedNow > 0.25) {
      // Walk for a gentle stick, Run for a full push. Time scale follows the real speed.
      const slow = (info.moveMag || 1) < 0.6;
      const clipName = slow ? 'Walk' : 'Run';
      const key = slow ? 'walk' : 'run';
      const ts = slow ? clamp(info.speedNow / 1.35, 0.75, 1.9) : clamp(info.speedNow / 4.7, 0.72, 1.7);
      if (a.key !== key) {
        play(a, root, clipName, { loop: true, ts, fade: 0.16, key });
      } else if (a.action && Math.abs(a.ts - ts) > 0.06) {
        a.ts = ts;
        a.action.setEffectiveTimeScale(ts);
      }
    } else if (info.calm) {
      if (a.key !== 'calm') play(a, root, CALM_CLIP, { loop: true, ts: 1.0, fade: 0.3, key: 'calm' });
    } else if (a.key !== 'idle') {
      play(a, root, 'Idle', { loop: true, ts: 1.0, fade: 0.2, key: 'idle' });
    }
    a.casting = !!info.casting;
    a.mixer.update(dt);
  } catch (err) {
    console.warn('[hero] animation failed:', err && err.message ? err.message : err);
  }
}
