// Bladebound inventory rules: 4 worn slots, satchel cap, equip and salvage.
// js/save.js keeps all four worn slots and each item's stats array, so no mirror key is needed.

import { MAX_BAG } from './save.js';
import { SLOTS, normalizeGear, salvageValue } from './loot.js';

export { MAX_BAG };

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
