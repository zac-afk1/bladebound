// Bladebound gear models: maps gear pieces to the CC0 models in assets/gear/.
// One shared loader/cache for the real hero weapon, floor drops and bag/panel
// thumbnails. Every function fails softly; callers keep their code-built fallback.
//
// Public API:
//   gearModelInfo(gear)              -> { kind, rel, url } | null for a floor/bag piece
//   weaponModelInfo(classId, weapon) -> { kind, rel, url } | null for the held weapon
//   acquireModel(url)                -> Promise<resource | null> (ref-counted, reused)
//   releaseModel(url)                -> drop one reference; frees GPU data at zero
//   buildHeldWeapon(info, resource)  -> Object3D in hand coordinates, or null
//   attachFloorModel(target, gear)   -> swap the code drop shape for the real model;
//                                       returns a release() function for the drop
//   getGearThumb(gear, options, cb)  -> cached data URL (or null while it renders)
//   gearModelStats()                 -> { loaded, refs, thumbs, failed } for tests

import * as THREE from './vendor/three.module.js';
import { loadGLB, cloneGLB, disposeGLB } from './glb.js';

const TIER = { common: 0, uncommon: 1, rare: 2, epic: 3 };

// One list per weapon kind, indexed by rarity tier (common, uncommon, rare, epic).
const WEAPON_MODELS = {
  sword: [
    'kaykit-fantasy-weapons/sword_a.gltf',
    'kaykit-adventurers/sword_1handed.gltf',
    'kaykit-fantasy-weapons/sword_g.gltf',
    'quaternius-rpg/sword_golden.glb',
  ],
  dagger: [
    'kaykit-adventurers/dagger.gltf',
    'kaykit-fantasy-weapons/dagger_b.gltf',
    'kaykit-fantasy-weapons/dagger_c.gltf',
    'quaternius-rpg/dagger_golden.glb',
  ],
  axe: [
    'kaykit-fantasy-weapons/axe_a.gltf',
    'kaykit-adventurers/axe_1handed.gltf',
    'kaykit-fantasy-weapons/axe_c.gltf',
    'quaternius-rpg/axe_double.glb',
  ],
  mace: [
    'kaykit-fantasy-weapons/hammer_a.gltf',
    'kaykit-fantasy-weapons/hammer_c.gltf',
    'kaykit-fantasy-weapons/hammer_c.gltf',
    'quaternius-rpg/hammer_double_golden.glb',
  ],
  staff: [
    'kaykit-adventurers/staff.gltf',
    'kaykit-fantasy-weapons/staff_c.gltf',
    'kaykit-fantasy-weapons/staff_c.gltf',
    'kaykit-fantasy-weapons/staff_c.gltf',
  ],
  bow: [
    'kaykit-fantasy-weapons/bow_a_withstring.gltf',
    'kaykit-fantasy-weapons/bow_a_withstring.gltf',
    'kaykit-fantasy-weapons/bow_b_withstring.gltf',
    'kaykit-fantasy-weapons/bow_b_withstring.gltf',
  ],
};

const SLOT_MODELS = {
  armour: [
    'quaternius-rpg/armor_leather.glb',
    'quaternius-rpg/armor_metal.glb',
    'quaternius-rpg/armor_black.glb',
    'quaternius-rpg/armor_golden.glb',
  ],
  helm: [
    'quaternius-rpg/crown.glb',
    'quaternius-rpg/crown.glb',
    'quaternius-rpg/crown2.glb',
    'quaternius-rpg/crown2.glb',
  ],
  ring: [
    'quaternius-rpg/ring1.glb',
    'quaternius-rpg/ring2.glb',
    'quaternius-rpg/ring4.glb',
    'quaternius-rpg/ring7.glb',
  ],
};

// Class decides the held weapon family; a Warrior's "Cleaver" becomes an axe.
const CLASS_KIND = { warrior: 'sword', rogue: 'dagger', mage: 'staff', cleric: 'mace' };

// Hand fitting: target length in hero units, grip point as a fraction of the model height,
// and which authoring axis the blade points along ("z" sword/dagger, "y" mace/staff).
const HOLD_FIT = {
  sword: { target: 1.55, grip: 0.22, axis: 'z' },
  axe: { target: 1.55, grip: 0.22, axis: 'z' },
  dagger: { target: 0.66, grip: 0.18, axis: 'z' },
  mace: { target: 1.55, grip: 0.17, axis: 'y' },
  staff: { target: 2.35, grip: 0.28, axis: 'y' },
  bow: { target: 1.30, grip: 0.50, axis: 'z' },
};

// Floor/thumbnail fitting: largest dimension in world units.
const FLOOR_FIT = { weapon: 1.25, armour: 0.82, helm: 0.64, ring: 0.52 };

function assetUrl(rel) {
  return new URL(`../assets/gear/${rel}`, import.meta.url).href;
}

function tierOf(rarity) {
  return TIER[rarity] !== undefined ? TIER[rarity] : 0;
}

/** Infer a weapon kind from the gear's own name (Blade, Cleaver, Fang, ...). */
export function kindFromName(name) {
  const s = String(name || '').toLowerCase();
  if (/bow|arrow|longbow/.test(s)) return 'bow';
  if (/staff|wand|rod|scept|stave/.test(s)) return 'staff';
  if (/mace|hammer|maul|club|morning/.test(s)) return 'mace';
  if (/cleaver|axe|hatchet/.test(s)) return 'axe';
  if (/fang|dagger|knife|dirk|sting/.test(s)) return 'dagger';
  return 'sword';
}

/** Model for a piece used on the floor or as a thumbnail. */
export function gearModelInfo(gear) {
  if (!gear || typeof gear !== 'object') return null;
  const tier = tierOf(gear.rarity);
  const slot = gear.slot;
  if (slot === 'weapon') {
    const kind = kindFromName(gear.name);
    const rel = WEAPON_MODELS[kind][tier];
    return rel ? { kind, rel, url: assetUrl(rel) } : null;
  }
  const list = SLOT_MODELS[slot];
  if (!list) return null;
  const rel = list[tier];
  return rel ? { kind: slot, rel, url: assetUrl(rel) } : null;
}

/** Model for the weapon the hero holds, chosen by class and the gear's kind. */
export function weaponModelInfo(classId, weapon) {
  if (!weapon || weapon.slot !== 'weapon') return null;
  const base = CLASS_KIND[classId] || 'sword';
  let kind = base;
  if (classId === 'warrior' && kindFromName(weapon.name) === 'axe') kind = 'axe';
  const rel = WEAPON_MODELS[kind][tierOf(weapon.rarity)];
  return rel ? { kind, rel, url: assetUrl(rel) } : null;
}

// ---------------------------------------------------------------- model cache

const models = new Map(); // url -> { refs, resource, promise, failed }

function cheapMaterial(mat, seen) {
  if (!mat || !mat.isMeshStandardMaterial) return mat;
  let out = seen.get(mat);
  if (out) return out;
  out = new THREE.MeshLambertMaterial({
    map: mat.map || null,
    color: mat.color ? mat.color.clone() : new THREE.Color(0xffffff),
    side: THREE.DoubleSide,
    transparent: mat.transparent === true,
    alphaTest: mat.alphaTest || 0,
    vertexColors: mat.vertexColors === true,
    name: mat.name || '',
  });
  seen.set(mat, out);
  return out;
}

function prepareResource(res) {
  const seen = new Map();
  let failed = false;
  try {
    res.scene.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = false;
      o.receiveShadow = false;
      if (o.material) {
        if (Array.isArray(o.material)) o.material = o.material.map((m) => cheapMaterial(m, seen));
        else o.material = cheapMaterial(o.material, seen);
      }
      if (o.geometry && !o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    });
  } catch (err) {
    failed = true;
    console.warn('[gear] model setup failed:', err && err.message ? err.message : err);
  }
  return !failed;
}

/** Load a model once and add a reference. Resolves to the shared resource or null. */
export function acquireModel(url) {
  if (!url || typeof url !== 'string') return Promise.resolve(null);
  let entry = models.get(url);
  if (!entry) {
    entry = { refs: 0, resource: null, promise: null, failed: false };
    models.set(url, entry);
    const own = entry;
    own.promise = loadGLB(url).then((res) => {
      if (!res || !prepareResource(res)) {
        own.failed = true;
        if (models.get(url) === own) models.delete(url);
        return null;
      }
      if (own.refs <= 0 || models.get(url) !== own) {
        disposeGLB(res);
        return null;
      }
      own.resource = res;
      return res;
    }).catch(() => {
      own.failed = true;
      if (models.get(url) === own) models.delete(url);
      return null;
    });
  }
  entry.refs += 1;
  return entry.promise;
}

/** Drop one reference. When the last user leaves, free the model's GPU data. */
export function releaseModel(url) {
  const entry = models.get(url);
  if (!entry) return;
  entry.refs = Math.max(0, entry.refs - 1);
  if (entry.refs > 0) return;
  models.delete(url);
  if (entry.resource) {
    disposeGLB(entry.resource);
    entry.resource = null;
  }
}

// ---------------------------------------------------------------- object builders

function boxOf(obj) {
  const box = new THREE.Box3().setFromObject(obj);
  if (box.isEmpty()) return null;
  return { box, size: box.getSize(new THREE.Vector3()), center: box.getCenter(new THREE.Vector3()) };
}

/** Clone a loaded model into hand coordinates: grip at the origin, fitted to the class weapon. */
export function buildHeldWeapon(info, resource) {
  try {
    if (!info || !resource) return null;
    const cfg = HOLD_FIT[info.kind] || HOLD_FIT.sword;
    const inner = cloneGLB(resource);
    if (!inner) return null;
    const b = boxOf(inner);
    if (!b || b.size.y < 0.001) return null;
    const scale = cfg.target / b.size.y;
    const scaled = new THREE.Group();
    scaled.add(inner);
    scaled.scale.setScalar(scale);
    scaled.position.set(-b.center.x * scale, -(b.box.min.y + b.size.y * cfg.grip) * scale, -b.center.z * scale);
    const outer = new THREE.Group();
    outer.add(scaled);
    if (cfg.axis === 'z') outer.rotation.x = Math.PI / 2;
    outer.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
    return outer;
  } catch (err) {
    console.warn('[gear] hold build failed:', err && err.message ? err.message : err);
    return null;
  }
}

function buildFloorObject(resource, gear, info) {
  try {
    const inner = cloneGLB(resource);
    if (!inner) return null;
    const b = boxOf(inner);
    if (!b) return null;
    const maxDim = Math.max(b.size.x, b.size.y, b.size.z) || 1;
    const target = FLOOR_FIT[gear.slot] || 0.9;
    const scale = target / maxDim;
    const scaled = new THREE.Group();
    scaled.add(inner);
    scaled.scale.setScalar(scale);
    scaled.position.set(-b.center.x * scale, -b.center.y * scale, -b.center.z * scale);
    const pivot = new THREE.Group();
    pivot.add(scaled);
    if (gear.slot === 'ring') pivot.rotation.x = -0.45;
    else if (info && info.kind === 'bow') pivot.rotation.x = -0.2;
    pivot.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
    return pivot;
  } catch (err) {
    console.warn('[gear] floor build failed:', err && err.message ? err.message : err);
    return null;
  }
}

/**
 * Swap the code-shaped floor drop for the real model when it loads. `target` is the
 * code item group (kept on screen while loading and if the model fails). Returns a
 * release() function; call it when the drop leaves the world.
 */
export function attachFloorModel(target, gear) {
  let info = null;
  try { info = gearModelInfo(gear); } catch (e) { info = null; }
  if (!target || !info) return () => {};
  let alive = true;
  let held = info.url;
  acquireModel(info.url).then((src) => {
    if (!alive || !src) return;
    const obj = buildFloorObject(src, gear, info);
    if (!obj) return;
    for (const child of target.children.slice()) target.remove(child);
    target.add(obj);
  }).catch(() => { /* keep the code shape */ });
  return () => {
    if (!alive) return;
    alive = false;
    if (held) { releaseModel(held); held = null; }
  };
}

// ---------------------------------------------------------------- thumbnails

const THUMB_SIZE = 96;
const THUMB_TARGET = 1.45;
const thumbs = new Map(); // url -> { status, dataUrl, waiters }
let thumbRig = null;

function getThumbRig() {
  if (thumbRig) return thumbRig;
  try {
    const canvas = document.createElement('canvas');
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
    renderer.setPixelRatio(1);
    renderer.setSize(THUMB_SIZE, THUMB_SIZE, false);
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xd4e2ff, 0x3a2a36, 1.9));
    const key = new THREE.DirectionalLight(0xffe8c8, 2.2);
    key.position.set(-2, 3, 4);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0xa8c0ff, 0.9);
    fill.position.set(3, -1, 3);
    scene.add(fill);
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 30);
    camera.position.set(0, 0.12, 5.2);
    camera.lookAt(0, 0, 0);
    thumbRig = { renderer, scene, camera, key };
  } catch (err) {
    console.warn('[gear] thumbnail renderer unavailable:', err && err.message ? err.message : err);
    thumbRig = { failed: true };
  }
  return thumbRig;
}

async function renderThumb(url, info, slot) {
  const rig = getThumbRig();
  if (rig.failed) return null;
  const src = await acquireModel(url);
  if (!src) return null;
  let obj = null;
  try {
    const inner = cloneGLB(src);
    if (!inner) return null;
    const b = boxOf(inner);
    if (!b) return null;
    const maxDim = Math.max(b.size.x, b.size.y, b.size.z) || 1;
    const scale = THUMB_TARGET / maxDim;
    const scaled = new THREE.Group();
    scaled.add(inner);
    scaled.scale.setScalar(scale);
    scaled.position.set(-b.center.x * scale, -b.center.y * scale, -b.center.z * scale);
    obj = new THREE.Group();
    obj.add(scaled);
    if (slot === 'ring') obj.rotation.x = -0.5;
    else if (info.kind === 'bow') obj.rotation.x = -0.2;
    obj.rotation.y = 0.62;
    obj.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
    rig.scene.add(obj);
    rig.renderer.render(rig.scene, rig.camera);
    return rig.renderer.domElement.toDataURL('image/png');
  } catch (err) {
    console.warn('[gear] thumbnail failed:', err && err.message ? err.message : err);
    return null;
  } finally {
    if (obj) rig.scene.remove(obj);
    releaseModel(url);
  }
}

function thumbForInfo(info, slot, cb) {
  if (!info) return null;
  let entry = thumbs.get(info.url);
  if (!entry) {
    entry = { status: 'pending', dataUrl: null, waiters: [] };
    thumbs.set(info.url, entry);
    const own = entry;
    renderThumb(info.url, info, slot).then((dataUrl) => {
      own.status = dataUrl ? 'done' : 'failed';
      own.dataUrl = dataUrl || null;
      const waiters = own.waiters;
      own.waiters = [];
      for (const fn of waiters) { try { fn(own.dataUrl); } catch (e) { /* ignore */ } }
    }).catch(() => {
      own.status = 'failed';
      const waiters = own.waiters;
      own.waiters = [];
      for (const fn of waiters) { try { fn(null); } catch (e) { /* ignore */ } }
    });
  }
  if (entry.status === 'done') {
    if (typeof cb === 'function') cb(entry.dataUrl);
    return entry.dataUrl;
  }
  if (entry.status === 'pending' && typeof cb === 'function') entry.waiters.push(cb);
  return null;
}

/**
 * Cached thumbnail for a gear piece (rendered once per model file, 96 px, transparent).
 * Returns the data URL when already cached and calls cb(dataUrl | null) when ready.
 */
export function getGearThumb(gear, options, cb) {
  try {
    const info = gearModelInfo(gear);
    return thumbForInfo(info, gear ? gear.slot : '', cb);
  } catch (err) {
    return null;
  }
}

/** Small debug summary for the console and window.__bladebound. */
export function gearModelStats() {
  const loaded = [];
  let refs = 0;
  for (const [url, entry] of models) {
    refs += entry.refs;
    loaded.push(url.split('/assets/gear/').pop());
  }
  const thumbDone = [];
  for (const [url, entry] of thumbs) {
    if (entry.status === 'done') thumbDone.push(url.split('/assets/gear/').pop());
  }
  return { loaded, refs, thumbs: thumbs.size, thumbDone };
}
