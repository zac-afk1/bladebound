// Hearthhold shops: Dorn's forge stock and Pip's trinkets, plus buy and sell rules.
// Stock is built from a seed, so the same save sees the same goods until a level is cleared.

import { generateGear, normalizeGear } from './loot.js';
import { MAX_BAG } from './save.js';

// Price by rarity. Simple numbers a kid can add up.
export const PRICES = { common: 20, uncommon: 50, rare: 110, epic: 220 };

// Dorn: one weapon, one armour, one helm and one ring, spread over a few rarities.
const DORN_LIST = [
  { slot: 'weapon', rarity: 'common' },
  { slot: 'weapon', rarity: 'uncommon' },
  { slot: 'armour', rarity: 'uncommon' },
  { slot: 'armour', rarity: 'rare' },
  { slot: 'helm', rarity: 'common' },
  { slot: 'helm', rarity: 'rare' },
  { slot: 'ring', rarity: 'uncommon' },
  { slot: 'ring', rarity: 'epic' },
];

// Pip: a few cheap trinkets.
const PIP_LIST = [
  { slot: 'ring', rarity: 'common', price: 12 },
  { slot: 'helm', rarity: 'common', price: 14 },
  { slot: 'armour', rarity: 'common', price: 16 },
];

function rngFrom(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function buildStock(list, state, salt) {
  const shop = state.shop || (state.shop = { seed: 1, restockAt: 0 });
  const restock = shop.restockAt || 0;
  return list.map((entry, i) => {
    const rng = rngFrom((shop.seed + salt * 7919 + i * 131 + restock * 977) >>> 0);
    const gear = generateGear(1, entry.rarity, rng, entry.slot);
    gear.id = `shop-${salt}-${i}-${restock}`;
    return {
      key: `${salt}:${i}`,
      gear,
      price: entry.price || PRICES[entry.rarity] || 20,
    };
  });
}

// Items bought since the last restock. Resets on reload and on every level clear.
let soldKey = '';
const sold = new Set();

function syncSold(state) {
  const shop = state.shop || (state.shop = { seed: 1, restockAt: 0 });
  const k = `${shop.seed}:${shop.restockAt || 0}`;
  if (k !== soldKey) { soldKey = k; sold.clear(); }
}

export function dornStock(state) {
  syncSold(state);
  return buildStock(DORN_LIST, state, 1);
}

export function pipTrinkets(state) {
  syncSold(state);
  return buildStock(PIP_LIST, state, 2);
}

export function isSold(entry) {
  return sold.has(entry.key);
}

/** Dorn restocks after a level is cleared. */
export function restock(state) {
  const shop = state.shop || (state.shop = { seed: 1, restockAt: 0 });
  shop.restockAt = (shop.restockAt || 0) + 1;
}

/** Try to buy one stock entry. Returns 'ok', 'sold', 'gold' or 'bag'. */
export function buy(state, entry) {
  syncSold(state);
  if (sold.has(entry.key)) return 'sold';
  if (state.gold < entry.price) return 'gold';
  if (state.bag.length >= MAX_BAG) return 'bag';
  state.gold -= entry.price;
  state.bag.push(normalizeGear(entry.gear) || entry.gear);
  sold.add(entry.key);
  return 'ok';
}

/** Pip pays the item's value. */
export function sellPrice(item) {
  const g = normalizeGear(item);
  if (!g) return 0;
  return Math.max(1, Math.round(Number(g.value) || 1));
}

/** Sell one bag item by index. Returns the gold gained, or 0. */
export function sell(state, index) {
  const item = state.bag[index];
  if (!item) return 0;
  const price = sellPrice(item);
  state.bag.splice(index, 1);
  state.gold += price;
  return price;
}
