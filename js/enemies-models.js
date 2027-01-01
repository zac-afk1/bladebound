// Bladebound real monster models (js/enemies-models.js).
// Loads the rigged CC0 GLB/GLTF files in assets/monsters/ lazily (current room
// first, then the next rooms), clones one copy per enemy, and drives each copy's
// animation from the enemy's game state. Every function fails softly: if a file
// or a clip is missing the enemy keeps its code-built shape from models.js.

import * as THREE from './vendor/three.module.js';
import { loadGLB, cloneGLB, disposeGLB } from './glb.js';
import { ROOMS, CORRIDORS } from './world.js';

const BASE = './assets/monsters/';

// Shared KayKit Rig_Medium clip library (the skeleton files carry no clips).
const SHARED_FILES = ['rig_medium_general.glb', 'rig_medium_movement_basic.glb'];

// kind -> file, height in metres, shadow, clips per role (first one found wins).
// KayKit shared-rig files have no Attack_A/B clip, so "Throw" is the closest hit.
const ROSTER = {
  slime: {
    file: 'slime.glb', height: 0.7, shadow: false,
    clips: { idle: ['IDLE'], walk: ['ROAM'], run: ['ROAM'], attack: ['Attack'], death: [] },
  },
  bat: {
    file: 'bat.glb', height: 0.55, shadow: false,
    clips: { idle: ['Flying'], walk: ['Flying'], run: ['Flying'], attack: ['Bite_Front'], hit: ['HitRecieve', 'HitReceive'], death: ['Death'] },
  },
  skeleton: {
    file: 'skeleton_minion.glb', height: 1.75, shadow: true, shared: true,
    clips: { idle: ['Idle_A'], walk: ['Walking_A'], run: ['Running_A'], attack: ['Throw', 'Interact', 'Use_Item'], hit: ['Hit_A'], death: ['Death_A', 'Death_B'] },
  },
  brute: {
    file: 'black_knight.glb', height: 2.3, shadow: true, shared: true,
    clips: { idle: ['Idle_A', 'Idle_B'], walk: ['Walking_B', 'Walking_A'], run: ['Running_A'], attack: ['Throw', 'Interact'], hit: ['Hit_B', 'Hit_A'], death: ['Death_B', 'Death_A'] },
  },
  imp: {
    file: 'blue_demon.gltf', height: 1.25, shadow: false,
    clips: { idle: ['Idle'], walk: ['Walk'], run: ['Run'], attack: ['Weapon', 'Punch'], hit: ['HitReact'], death: ['Death'] },
  },
  caster: {
    file: 'skeleton_mage.glb', height: 1.85, shadow: true, shared: true,
    clips: { idle: ['Idle_B', 'Idle_A'], walk: ['Walking_A'], run: ['Walking_A'], attack: ['Throw', 'Interact'], hit: ['Hit_A'], death: ['Death_A'] },
  },
  warden: {
    file: 'skeleton_golem.glb', height: 2.25, shadow: true, shared: true,
    clips: { idle: ['Idle_A'], walk: ['Walking_A'], run: ['Running_A'], attack: ['Throw', 'Interact'], hit: ['Hit_B', 'Hit_A'], death: ['Death_B', 'Death_A'] },
  },
  // The Bone Herald reuses the Bone Warden model (the enemy code recolours and scales it).
  herald: {
    file: 'skeleton_golem.glb', height: 2.3, shadow: true, shared: true,
    clips: { idle: ['Idle_A'], walk: ['Walking_A'], run: ['Running_A'], attack: ['Throw', 'Interact'], hit: ['Hit_B', 'Hit_A'], death: ['Death_B', 'Death_A'] },
  },
  // The Pale Cantor is the Hex Chanter model (skeleton mage) recoloured and scaled up.
  cantor: {
    file: 'skeleton_mage.glb', height: 1.95, shadow: true, shared: true,
    clips: { idle: ['Idle_B', 'Idle_A'], walk: ['Walking_A'], run: ['Walking_A'], attack: ['Throw', 'Interact'], hit: ['Hit_A'], death: ['Death_A'] },
  },
  // The Crystal Warden is the black knight model (same rig as the Brass Sentinel), tinted icy
  // blue and scaled up. No hat silhouette, unlike the Pale Cantor.
  crystal: {
    file: 'black_knight.glb', height: 2.35, shadow: true, shared: true,
    clips: { idle: ['Idle_A', 'Idle_B'], walk: ['Walking_B', 'Walking_A'], run: ['Running_A'], attack: ['Throw', 'Interact'], hit: ['Hit_B', 'Hit_A'], death: ['Death_B', 'Death_A'] },
  },
  // The Forge Warden uses the same black knight rig as the Crystal Warden, tinted hot iron
  // and ember orange.
  forge: {
    file: 'black_knight.glb', height: 2.35, shadow: true, shared: true,
    clips: { idle: ['Idle_A', 'Idle_B'], walk: ['Walking_B', 'Walking_A'], run: ['Running_A'], attack: ['Throw', 'Interact'], hit: ['Hit_B', 'Hit_A'], death: ['Death_B', 'Death_A'] },
  },
  // The Warden Smith uses the black knight rig, tinted dark iron and cold blue.
  crypt: {
    file: 'black_knight.glb', height: 2.35, shadow: true, shared: true,
    clips: { idle: ['Idle_A', 'Idle_B'], walk: ['Walking_B', 'Walking_A'], run: ['Running_A'], attack: ['Throw', 'Interact'], hit: ['Hit_B', 'Hit_A'], death: ['Death_B', 'Death_A'] },
  },
  // The Hollow King, the final boss, uses the black knight rig (the same one as the other
  // Wardens). His dark crown and ember cracks are added in code (makeKingAdornments).
  boss: {
    file: 'black_knight.glb', height: 2.35, shadow: true, shared: true,
    clips: { idle: ['Idle_A', 'Idle_B'], walk: ['Walking_B', 'Walking_A'], run: ['Running_A'], attack: ['Throw', 'Interact'], hit: ['Hit_B', 'Hit_A'], death: ['Death_B', 'Death_A'] },
  },
};

const sources = new Map(); // kind -> { state: 'loading'|'ok'|'fail', model, promise }
const active = new Map(); // kind -> number of live clones
let shared = null; // { state, clips }
let sharedPromise = null;
let keep = new Set();
let token = 0;

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

function ensureShared() {
  if (sharedPromise) return sharedPromise;
  shared = { state: 'loading', clips: [] };
  sharedPromise = Promise.all(SHARED_FILES.map((f) => loadGLB(BASE + f))).then((list) => {
    const clips = [];
    for (const m of list) if (m && m.clips) clips.push(...m.clips);
    shared.clips = clips;
    shared.state = clips.length ? 'ok' : 'fail';
    return shared;
  }).catch(() => { shared.state = 'fail'; return shared; });
  return sharedPromise;
}

function ensureKind(kind) {
  let e = sources.get(kind);
  if (e) return e.promise;
  const spec = ROSTER[kind];
  if (!spec) return Promise.resolve(null);
  e = { state: 'loading', model: null, promise: null };
  e.promise = (async () => {
    let model = null;
    try {
      if (spec.shared) {
        const sh = await ensureShared();
        if (sh.state !== 'ok') throw new Error('shared clips unavailable');
      }
      model = await loadGLB(BASE + spec.file);
      if (!model) throw new Error('load failed');
      if (spec.shared) model.clips = shared.clips.slice();
      if (!model.clips.length) throw new Error('no clips');
      e.state = 'ok';
      e.model = model;
    } catch (err) {
      e.state = 'fail';
      e.model = null;
      model = null;
    }
    if (model && !keep.has(kind)) {
      // Loaded after the room left: drop it unless a clone still uses it.
      disposeSource(kind, model);
      sources.delete(kind);
    }
    return e;
  })();
  sources.set(kind, e);
  return e.promise;
}

function disposeSource(kind, model) {
  try {
    // Geometry and textures are shared with clones, so only dispose when none are live.
    if ((active.get(kind) || 0) > 0) return;
    disposeGLB(model);
  } catch (err) { /* ignore */ }
}

/** True when the real model for this kind is loaded and usable. */
export function isEnemyModelReady(kind) {
  const e = sources.get(kind);
  return !!(e && e.state === 'ok' && e.model);
}

/** Rooms one corridor away from roomDef. */
function neighbourRooms(roomDef) {
  const out = [];
  if (!roomDef) return out;
  for (const c of CORRIDORS) {
    const hit = (c.x1 === roomDef.x2 || c.x2 === roomDef.x1) && Math.min(c.z2, roomDef.z2) - Math.max(c.z1, roomDef.z1) > 0.1
      || (c.z1 === roomDef.z2 || c.z2 === roomDef.z1) && Math.min(c.x2, roomDef.x2) - Math.max(c.x1, roomDef.x1) > 0.1;
    if (!hit) continue;
    for (const r of ROOMS) {
      if (r === roomDef || out.includes(r)) continue;
      const near = (c.x1 === r.x2 || c.x2 === r.x1) && Math.min(c.z2, r.z2) - Math.max(c.z1, r.z1) > 0.1
        || (c.z1 === r.z2 || c.z2 === r.z1) && Math.min(c.x2, r.x2) - Math.max(c.x1, r.x1) > 0.1;
      if (near) out.push(r);
    }
  }
  return out.slice(0, 2);
}

function kindsOf(def) {
  const set = new Set();
  for (const s of (def && def.enemies) || []) if (ROSTER[s.type]) set.add(s.type);
  return set;
}

/** Start loading the models for a room about to show, and drop models that left. */
export function openRoomModels(roomDef) {
  const my = ++token;
  const now = kindsOf(roomDef);
  const next = neighbourRooms(roomDef);
  keep = new Set(now);
  for (const r of next) for (const k of kindsOf(r)) keep.add(k);
  for (const k of now) ensureKind(k).then(() => pruneSources(keep));
  // Prune old sources that are neither in this room nor one room away.
  pruneSources(keep);
  if (next.length) {
    setTimeout(() => {
      if (my !== token) return;
      for (const r of next) for (const k of kindsOf(r)) ensureKind(k);
    }, 450);
  }
}

/** Dispose loaded source files not in keep (only when no clone still uses them). */
export function pruneSources(keepSet) {
  for (const [kind, e] of [...sources]) {
    if (keepSet && keepSet.has(kind)) continue;
    if ((active.get(kind) || 0) > 0) continue;
    if (e.state === 'loading') continue; // resolved loader checks keep itself
    if (e.model) disposeSource(kind, e.model);
    sources.delete(kind);
  }
}

// ---------------------------------------------------------------- materials + meshes

function convertMaterial(mat) {
  try {
    if (!mat || !mat.isMeshStandardMaterial) return mat;
    const lam = new THREE.MeshLambertMaterial({
      map: mat.map || null,
      color: mat.color ? mat.color.clone() : new THREE.Color(0xffffff),
      side: mat.side,
      transparent: mat.transparent === true,
      opacity: mat.opacity !== undefined ? mat.opacity : 1,
      alphaTest: mat.alphaTest || 0,
      vertexColors: mat.vertexColors === true,
    });
    lam.name = mat.name || '';
    return lam;
  } catch (e) { return mat; }
}

function prepInstance(kind, spec) {
  const e = sources.get(kind);
  if (!e || e.state !== 'ok' || !e.model) return null;
  const src = cloneGLB(e.model);
  if (!src) return null;

  const ownMats = [];
  const meshes = [];
  const mats = [];
  const seen = new Set();
  src.traverse((o) => {
    if (!o.isMesh) return;
    if (o.isSkinnedMesh) o.frustumCulled = false;
    o.castShadow = false;
    o.receiveShadow = true;
    if (o.material) {
      const conv = convertMaterial(o.material);
      if (conv && conv !== o.material) {
        o.material = conv;
        ownMats.push(conv);
      }
      const m = o.material;
      if (m && m.emissive && !seen.has(m)) {
        seen.add(m);
        m.userData.baseEmissive = m.emissive.getHex();
        m.userData.baseEmissiveIntensity = m.emissiveIntensity !== undefined ? m.emissiveIntensity : 1;
        mats.push(m);
      }
    }
    meshes.push(o);
  });

  // Scale to the roster height, centre on the origin and stand the feet at y = 0.
  src.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(src);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const scale = size.y > 0.01 ? spec.height / size.y : 1;
  src.position.set(-center.x, -box.min.y, -center.z);
  const holder = new THREE.Group();
  holder.name = 'enemyModel-' + kind;
  holder.scale.setScalar(scale);
  holder.add(src);
  holder.userData = { ...holder.userData, mats, meshes, model: src, kind };

  const clips = e.model.clips || [];
  const mixer = new THREE.AnimationMixer(src);
  const roles = {};
  const has = (n) => !!THE_CLIP(clips, n);
  const pick = (list) => { for (const n of list || []) if (has(n)) return n; return null; };
  roles.death = pick(spec.clips.death);
  roles.hit = pick(spec.clips.hit);
  roles.idle = pick(spec.clips.idle) || (clips[0] ? clips[0].name : null);
  roles.walk = pick(spec.clips.walk) || roles.idle;
  roles.run = pick(spec.clips.run) || roles.walk;
  roles.attack = pick(spec.clips.attack) || roles.run;

  const inst = {
    kind, holder, scale, model: src, mixer, clips, roles,
    meshes, mats: ownMats,
    key: '', hitHold: 0, dead: false, shadowOn: false, active: true,
  };
  active.set(kind, (active.get(kind) || 0) + 1);
  return inst;
}

function THE_CLIP(clips, name) {
  if (!name) return null;
  return THREE.AnimationClip.findByName(clips, name);
}

// ---------------------------------------------------------------- public build API

/**
 * Ask for a real model instance for one enemy. Calls onReady(instance) once
 * asynchronously (or with null if the kind has no model / failed to load).
 * The caller owns the instance and must call disposeEnemyModel(inst).
 */
export function requestEnemyModel(kind, onReady) {
  const spec = ROSTER[kind];
  if (!spec) { onReady(null); return; }
  ensureKind(kind).then((e) => {
    if (!e || e.state !== 'ok') { onReady(null); return; }
    if (!keep.has(kind)) { onReady(null); return; }
    let inst = null;
    try {
      inst = prepInstance(kind, spec);
      if (inst) enableKindShadow(inst, spec.shadow === true);
    } catch (err) { inst = null; }
    onReady(inst);
  }).catch(() => { onReady(null); });
}

/** Free one enemy's copy: its mixer and its own converted materials. */
export function disposeEnemyModel(inst) {
  if (!inst) return;
  try {
    inst.active = false;
    const prev = inst.mixer.stopAllAction && inst.mixer;
    if (prev) { try { prev.stopAllAction(); prev.uncacheRoot(inst.model); } catch (e) { /* ignore */ } }
    for (const m of inst.mats || []) { try { m.dispose(); } catch (e) { /* ignore */ } }
    inst.mats = [];
    inst.mixer = null;
  } catch (err) { /* ignore */ }
  try {
    const n = (active.get(inst.kind) || 1) - 1;
    if (n > 0) active.set(inst.kind, n); else active.delete(inst.kind);
    if (!keep.has(inst.kind)) {
      const e = sources.get(inst.kind);
      if (e && e.state === 'ok' && e.model) { disposeSource(inst.kind, e.model); sources.delete(inst.kind); }
    }
  } catch (err) { /* ignore */ }
}

/** Shadow toggle: tiny monsters never cast; far monsters skip shadows. */
export function setEnemyModelActive(inst, activeAnim) {
  if (!inst) return;
  inst.active = !!activeAnim;
  setShadow(inst, inst.active && inst.wantShadow === true);
}

function setShadow(inst, on) {
  if (inst.shadowOn === on) return;
  inst.shadowOn = on;
  for (const o of inst.meshes) o.castShadow = on;
}

/** Called after the instance is built: apply the roster shadow rule. */
export function enableKindShadow(inst, on) {
  if (!inst) return;
  inst.wantShadow = !!on;
  setShadow(inst, !!on && inst.active);
}

/** Play the hit reaction clip once. */
export function hitEnemyModel(inst) {
  if (!inst || !inst.mixer || inst.dead) return;
  if (!inst.roles.hit) return;
  play(inst, inst.roles.hit, { loop: false, fade: 0.05, ts: 1.25, restart: true, key: 'hit' });
  inst.hitHold = 0.22;
}

/** Mark the instance dead so the next animate call plays its death clip. */
export function killEnemyModel(inst) {
  if (!inst) return;
  inst.dead = true;
  inst.hitHold = 0;
}

function play(inst, name, opts) {
  if (!inst || !inst.mixer || !name) return false;
  if (opts.key && inst.key === opts.key && !opts.restart) return true;
  const clip = THE_CLIP(inst.clips, name);
  if (!clip) return false;
  const prev = inst.currentAction || null;
  const action = inst.mixer.clipAction(clip);
  if (prev === action && !opts.restart && action.isRunning()) {
    if (opts.ts) action.setEffectiveTimeScale(opts.ts);
    inst.key = opts.key || name;
    return true;
  }
  action.reset();
  action.setLoop(opts.loop === false ? THREE.LoopOnce : THREE.LoopRepeat, opts.loop === false ? 1 : Infinity);
  action.clampWhenFinished = opts.loop === false;
  action.setEffectiveTimeScale(opts.ts || 1);
  action.setEffectiveWeight(1);
  action.play();
  if (prev && prev !== action) {
    if (opts.fade > 0) action.crossFadeFrom(prev, opts.fade, false);
    else prev.stop();
  }
  inst.currentAction = action;
  inst.key = opts.key || name;
  return true;
}

/**
 * Drive one real monster's animation from the game state.
 * info: { state, dead, attackMode, windupTime, speed, moving, windupFrac }
 */
export function animateEnemyModel(inst, dt, info) {
  if (!inst || !inst.mixer) return;
  try {
    const roles = inst.roles;
    if (inst.dead || info.dead) {
      if (!inst.dead) inst.dead = true;
      if (roles.death) {
        play(inst, roles.death, { loop: false, fade: 0.08, ts: 1.15, restart: false, key: 'death' });
      } else {
        // No death clip (slime): keep the idle pulse while the corpse fades.
        play(inst, roles.idle, { loop: true, fade: 0.06, ts: 0.6, restart: false, key: 'idle' });
      }
      inst.mixer.update(dt);
      return;
    }
    if (inst.hitHold > 0) {
      inst.hitHold -= dt;
      if (inst.hitHold > 0) { inst.mixer.update(dt); return; }
    }
    const state = info.state;
    if (state === 'windup' || state === 'dash' || state === 'recover') {
      if (inst.key !== 'attack') {
        const dur = clipDur(inst, roles.attack) || 0.5;
        const ts = clamp(dur / Math.max(0.2, (info.windupTime || 0.5) + 0.16), 0.7, 2.4);
        if (!play(inst, roles.attack, { loop: false, fade: 0.08, ts, restart: true, key: 'attack' })) {
          play(inst, roles.idle, { loop: true, fade: 0.08, ts: 1, key: 'idle' });
        }
      }
    } else if (state === 'chase' && info.moving) {
      const run = info.speed >= 2.6;
      const role = run ? 'run' : 'walk';
      const name = roles[role] || roles.idle;
      const key = role + ':' + name;
      const ts = run ? clamp(info.speed / 4.2, 0.75, 1.6) : clamp(info.speed / 1.8, 0.7, 1.8);
      if (inst.key !== key) play(inst, name, { loop: true, fade: 0.14, ts, restart: false, key });
      else if (inst.currentAction) inst.currentAction.setEffectiveTimeScale(ts);
    } else {
      const name = roles.idle;
      const key = 'idle:' + name;
      if (inst.key !== key) play(inst, name, { loop: true, fade: 0.18, ts: 1, restart: false, key });
    }
    if (inst.active) inst.mixer.update(dt);
  } catch (err) { /* ignore */ }
}

function clipDur(inst, name) {
  const c = THE_CLIP(inst.clips, name);
  return c ? c.duration : 0;
}

/** Debug info (for tests and the debug hook). */
export function enemyModelInfo() {
  const out = { kinds: {}, shared: shared ? shared.state : 'idle', active: {} };
  for (const [k, e] of sources) out.kinds[k] = e.state;
  for (const [k, n] of active) out.active[k] = n;
  return out;
}

export { ROSTER };
