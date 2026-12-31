// Bladebound inventory rules: 4 worn slots, satchel cap, equip, salvage, and a small
// inventory save bridge so helm/ring and rolled stats survive a reload.
//
// Why the bridge: js/save.js (not owned by this piece) still sanitizes only weapon/armour
// and a single `value`. It stays the source of truth for level, xp, gold, room and flags.
// This module mirrors the full gear in a second key, tied to the same run by a signature
// built from the fields save.js does keep. If the signature does not match (for example a
// new game), the mirror is ignored and replaced. When save.js learns the 4 slots, this
// bridge can be deleted without touching anything else.

import { MAX_BAG } from './save.js';
import { SLOTS, normalizeGear, salvageValue } from './loot.js';

export { MAX_BAG };

const INV_KEY = 'bladebound.inv.v1';

/** Fill missing slots with null, fix old item shapes, cap the satchel. Safe to call often. */
export function ensureState(state) {
  if (!state || typeof state !== 'object') return state;
  if (!state.equipped || typeof state.equipped !== 'object') state.equipped = {};
  for (const slot of SLOTS) {
    const item = normalizeGear(state.equipped[slot]);
    state.equipped[slot] = item && item.slot === slot ? item : null;
  }
  if (!Array.isArray(state.bag)) state.bag = [];
  const bag = [];
  for (const raw of state.bag) {
    if (bag.length >= MAX_BAG) break;
    const item = normalizeGear(raw);
    if (item) bag.push(item);
  }
  state.bag.length = 0;
  for (const item of bag) state.bag.push(item);
  if (typeof state.gold !== 'number' || !Number.isFinite(state.gold)) state.gold = 0;
  return state;
}

/** Swap a satchel item into its slot. Returns { gear, old } or null. */
export function equipFromBag(state, index) {
  const gear = state && Array.isArray(state.bag) ? state.bag[index] : null;
  if (!gear || !SLOTS.includes(gear.slot)) return null;
  if (!state.equipped) state.equipped = {};
  const old = state.equipped[gear.slot] || null;
  state.equipped[gear.slot] = gear;
  if (old) state.bag[index] = old;
  else state.bag.splice(index, 1);
  return { gear, old };
}

/** Turn a satchel item into gold. Returns { gear, gold } or null. */
export function salvageFromBag(state, index) {
  const gear = state && Array.isArray(state.bag) ? state.bag[index] : null;
  if (!gear) return null;
  const gold = salvageValue(gear);
  state.gold = (Number(state.gold) || 0) + gold;
  state.bag.splice(index, 1);
  return { gear, gold };
}

// ---------------------------------------------------------------- save bridge
function round(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.round(n) : fallback;
}

/** What save.js keeps of the gear: weapon/armour ids and the bag items it does not drop. */
export function invMatchSig(state) {
  const eq = state && state.equipped ? state.equipped : {};
  const w = eq.weapon && eq.weapon.id ? eq.weapon.id : null;
  const a = eq.armour && eq.armour.id ? eq.armour.id : null;
  const bag = Array.isArray(state.bag)
    ? state.bag.filter((it) => it && (it.slot === 'weapon' || it.slot === 'armour')).slice(0, MAX_BAG).map((it) => it.id || null)
    : [];
  return JSON.stringify([
    round(state && state.level, 1), round(state && state.xp, 0),
    round(state && state.gold, 0), round(state && state.room, 0),
    w, a, bag,
  ]);
}

/** Cheap change key for the full worn set and satchel. Items are immutable once made. */
export function invFp(state) {
  if (!state || !state.equipped) return '';
  const eq = SLOTS.map((slot) => (state.equipped[slot] && state.equipped[slot].id) || '-').join('|');
  const bag = Array.isArray(state.bag) ? state.bag.map((it) => (it && it.id) || '-').join('|') : '';
  return `${eq}#${bag}`;
}

export function writeInventory(state) {
  try {
    const record = {
      v: 1,
      match: invMatchSig(state),
      equipped: state.equipped,
      bag: state.bag,
    };
    localStorage.setItem(INV_KEY, JSON.stringify(record));
    return true;
  } catch (error) {
    return false;
  }
}

export function readInventory() {
  try {
    const raw = localStorage.getItem(INV_KEY);
    if (!raw) return null;
    const record = JSON.parse(raw);
    return record && record.v === 1 && typeof record.match === 'string' ? record : null;
  } catch (error) {
    return null;
  }
}

/** Put the mirrored gear back when it belongs to the run that save.js just loaded. */
export function restoreInventory(state, record) {
  if (!record || record.match !== invMatchSig(state)) return false;
  if (!state.equipped || typeof state.equipped !== 'object') state.equipped = {};
  const eq = record.equipped && typeof record.equipped === 'object' ? record.equipped : {};
  for (const slot of SLOTS) {
    const item = normalizeGear(eq[slot]);
    state.equipped[slot] = item && item.slot === slot ? item : null;
  }
  const bag = [];
  if (Array.isArray(record.bag)) {
    for (const raw of record.bag) {
      if (bag.length >= MAX_BAG) break;
      const item = normalizeGear(raw);
      if (item) bag.push(item);
    }
  }
  if (!Array.isArray(state.bag)) state.bag = [];
  state.bag.length = 0;
  for (const item of bag) state.bag.push(item);
  return true;
}
