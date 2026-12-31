// Bladebound gear runtime (js/gear-runtime.js).
// Wires the real gear models from js/gear-models.js into the running game without
// changing the rules in loot.js, ui.js, shell.js, hero-real.js or main.js:
//   - floor drops swap their code item shape for the real model (same beam/ring)
//   - the real hero's hand holds the real weapon for the worn item
//   - js/gear-ui.js adds the cached thumbnails to the bag, panels and run stats
// Every patch is guarded and fails softly, so a failure leaves the code shapes.

import * as THREE from './vendor/three.module.js';
import './gear-ui.js';
import { LootManager } from './loot.js';
import { weaponModelInfo, acquireModel, releaseModel, buildHeldWeapon, attachFloorModel } from './gear-models.js';

// ---------------------------------------------------------------- floor drops

function releaseDrop(drop) {
  if (!drop || typeof drop.release !== 'function') return;
  const fn = drop.release;
  drop.release = null;
  try { fn(); } catch (e) { /* ignore */ }
}

try {
  const origSpawn = LootManager.prototype.spawnGear;
  LootManager.prototype.spawnGear = function spawnGearWithModel(position, item = null, options = {}) {
    const gear = origSpawn.call(this, position, item, options);
    try {
      if (gear && Array.isArray(this.drops) && this.drops.length) {
        const drop = this.drops[this.drops.length - 1];
        if (drop && drop.kind === 'gear' && drop.gear) {
          const target = drop.display || (drop.root && drop.root.userData && drop.root.userData.item);
          if (target) drop.release = attachFloorModel(target, drop.gear);
        }
      }
    } catch (e) { /* keep the code shape */ }
    return gear;
  };

  const origClear = LootManager.prototype.clear;
  LootManager.prototype.clear = function clearWithModels() {
    try {
      if (Array.isArray(this.drops)) for (const drop of this.drops) releaseDrop(drop);
    } catch (e) { /* ignore */ }
    return origClear.call(this);
  };

  const origRemove = LootManager.prototype._remove;
  LootManager.prototype._remove = function removeWithModel(index) {
    try {
      if (Array.isArray(this.drops)) releaseDrop(this.drops[index]);
    } catch (e) { /* ignore */ }
    return origRemove.call(this, index);
  };
} catch (err) {
  console.warn('[gear] floor drop patch skipped:', err && err.message ? err.message : err);
}

// ---------------------------------------------------------------- hero weapon

const heroStates = new WeakMap();

function clearGroup(g) {
  if (!g) return;
  for (const child of g.children.slice()) g.remove(child);
}

function cancelHero(st) {
  if (!st || st.disposed) return;
  st.disposed = true;
  st.token += 1;
  st.key = '';
  st.sig = '';
  if (st.url) { releaseModel(st.url); st.url = null; }
  showCode(st);
}

function showCode(st) {
  if (st.realR) { st.realR.visible = false; clearGroup(st.realR); }
  if (st.realL) { st.realL.visible = false; clearGroup(st.realL); }
  if (st.codeR) st.codeR.visible = true;
  if (st.codeL) st.codeL.visible = true;
}

function setupHero(root) {
  let st = heroStates.get(root);
  if (st) return st;
  if (!root || !root.getObjectByName) return null;
  const wrapR = root.getObjectByName('gear_hand_r');
  if (!wrapR) return null;
  const classId = root.userData.classId;
  // The hero-real gear builder puts the code weapon as the only child of the hand wrap.
  const existing = wrapR.children.slice();
  const codeR = existing.length ? existing[0] : null;
  const realR = new THREE.Group();
  realR.name = 'runtimeWeapon_r';
  realR.visible = false;
  wrapR.add(realR);
  let wrapL = null;
  let codeL = null;
  let realL = null;
  if (classId === 'rogue') {
    wrapL = root.getObjectByName('gear_hand_l');
    if (wrapL) {
      const leftKids = wrapL.children.slice();
      codeL = leftKids.length ? leftKids[0] : null;
      realL = new THREE.Group();
      realL.name = 'runtimeWeapon_l';
      realL.visible = false;
      wrapL.add(realL);
    }
  }
  st = {
    root, classId, codeR, realR, codeL, realL,
    url: null, key: '', sig: '', token: 0, disposed: false,
  };
  heroStates.set(root, st);

  // Release the held model when the player removes this hero (class change / reload).
  const ud = root.userData || {};
  const prevDispose = typeof ud.dispose === 'function' ? ud.dispose : null;
  ud.dispose = function disposeHeroGear() {
    cancelHero(st);
    if (prevDispose) return prevDispose.apply(this, arguments);
    return undefined;
  };
  return st;
}

function applyWeapon(st, weapon) {
  if (!st || st.disposed) return;
  let info = null;
  try { info = weaponModelInfo(st.classId, weapon); } catch (e) { info = null; }
  const key = info ? info.url : '';
  if (st.key === key) return;
  st.token += 1;
  st.key = key;
  if (st.url) { releaseModel(st.url); st.url = null; }
  showCode(st);
  if (!info) return;
  st.url = info.url;
  const token = st.token;
  acquireModel(info.url).then((src) => {
    if (!src || st.disposed || st.token !== token) return;
    const right = buildHeldWeapon(info, src);
    if (!right || !st.realR) return;
    clearGroup(st.realR);
    st.realR.add(right);
    st.realR.visible = true;
    if (st.codeR) st.codeR.visible = false;
    if (st.realL) {
      const left = buildHeldWeapon(info, src);
      if (left) {
        clearGroup(st.realL);
        st.realL.add(left);
        st.realL.visible = true;
        if (st.codeL) st.codeL.visible = false;
      }
    }
  }).catch(() => { /* keep the code weapon */ });
}

function signature(weapon) {
  return weapon ? `${weapon.slot}|${weapon.rarity}|${weapon.name}|${weapon.id || ''}` : '';
}

function tick() {
  try {
    const bb = window.__bladebound;
    const player = bb && bb.player;
    const state = bb && bb.state;
    const model = player && player.model;
    if (model && model.userData && model.userData.real && state) {
      const st = heroStates.get(model) || setupHero(model);
      if (st) {
        const weapon = state.equipped ? state.equipped.weapon || null : null;
        const sig = signature(weapon);
        if (sig !== st.sig) {
          st.sig = sig;
          applyWeapon(st, weapon);
        }
      }
    }
  } catch (err) { /* never stop the loop */ }
  requestAnimationFrame(tick);
}

if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
  requestAnimationFrame(tick);
}
