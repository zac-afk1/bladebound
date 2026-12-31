// Bladebound loot: gear rolls (4 slots, multi-stat, part-built names), ground drops with
// rarity beams/glow, flying coins and a gold pile on the floor.

import * as THREE from './vendor/three.module.js';
import * as world from './world.js';

export const RARITIES = {
  common: { label: 'Common', color: '#e9edf4', glow: 0xb9c2d0, weight: 58 },
  uncommon: { label: 'Uncommon', color: '#5fe085', glow: 0x39b85f, weight: 28 },
  rare: { label: 'Rare', color: '#58a8ff', glow: 0x2f7de0, weight: 11 },
  epic: { label: 'Epic', color: '#cb7bff', glow: 0x9a45e8, weight: 3 },
};

const RARITY_ORDER = ['common', 'uncommon', 'rare', 'epic'];

/** The four worn gear slots. */
export const SLOTS = ['weapon', 'armour', 'helm', 'ring'];

/** Slot metadata: label, icon id, primary stat, the 4 stats it can roll, legacy `stat` tag. */
export const SLOT_DEFS = {
  weapon: { label: 'Weapon', icon: 'sword', primary: 'damage', pool: ['damage', 'crit', 'gold', 'hp'], stat: 'attack' },
  armour: { label: 'Armour', icon: 'armour', primary: 'hp', pool: ['hp', 'armour', 'crit', 'gold'], stat: 'vitality' },
  helm: { label: 'Helm', icon: 'helm', primary: 'armour', pool: ['armour', 'hp', 'crit', 'gold'], stat: 'armour' },
  ring: { label: 'Ring', icon: 'ring', primary: 'crit', pool: ['crit', 'gold', 'damage', 'hp'], stat: 'crit' },
};

/** Stat table. `pct` stats are shown with a % sign. `weight` is used to compare items. */
export const STAT_DEFS = {
  damage: { label: 'Damage', pct: false, weight: 4 },
  armour: { label: 'Armour', pct: false, weight: 2 },
  hp: { label: 'Health', pct: false, weight: 0.5 },
  crit: { label: 'Crit', pct: true, weight: 5 },
  gold: { label: 'Gold find', pct: true, weight: 1 },
};

// Rarity sets how many stats roll: 1 / 2 / 3 / 4.
const RARITY_STATS = { common: 1, uncommon: 2, rare: 3, epic: 4 };

const STAT_RANGES = {
  damage: { common: [2, 5], uncommon: [4, 8], rare: [7, 12], epic: [11, 18], perLevel: 0.4 },
  armour: { common: [1, 3], uncommon: [3, 5], rare: [5, 9], epic: [8, 13], perLevel: 0.25 },
  hp: { common: [8, 16], uncommon: [15, 26], rare: [25, 40], epic: [38, 60], perLevel: 1.2 },
  crit: { common: [1, 2], uncommon: [2, 4], rare: [4, 6], epic: [6, 10], perLevel: 0.05 },
  gold: { common: [4, 9], uncommon: [8, 15], rare: [14, 24], epic: [22, 36], perLevel: 0.15 },
};

// Names are built from parts: prefix + noun (+ suffix). Example: "Rusted Blade of Embers".
const PREFIXES = {
  common: ['Rusted', 'Chipped', 'Worn', 'Scuffed', 'Cracked', 'Dull'],
  uncommon: ["Hunter's", 'Verdant', 'Tempered', 'Ironbark', "Watchman's", 'Sturdy'],
  rare: ['Moonsteel', 'Tempest', 'Runed', 'Ghostlight', "Warden's", 'Stormforged'],
  epic: ['Dawnforged', 'Kings', 'Dragonbone', 'Titanforged', 'Starfall', 'Mythic'],
};
const NOUNS = {
  weapon: ['Blade', 'Sword', 'Sabre', 'Cleaver', 'Fang', 'Edge'],
  armour: ['Mail', 'Cuirass', 'Hauberk', 'Plate', 'Jerkin', 'Guard'],
  helm: ['Helm', 'Hood', 'Crown', 'Visor', 'Casque', 'Circlet'],
  ring: ['Ring', 'Band', 'Signet', 'Coil', 'Loop', 'Seal'],
};
const SUFFIXES = ['of Embers', 'of Dawn', 'of the Wolf', 'of the Bear', 'of Storms', 'of Ash', 'of Kings', 'of Shadows', 'of the Fox', 'of Steel'];
const SUFFIX_CHANCE = { common: 0.22, uncommon: 0.38, rare: 0.58, epic: 0.8 };

const SALVAGE_BASE = { common: 4, uncommon: 10, rare: 20, epic: 45 };

// Ground drop look per rarity: taller, brighter beams so rare loot reads on a phone.
const DROP_STYLE = {
  common: { height: 1.3, beam: 0.12, ring: 0.45 },
  uncommon: { height: 1.9, beam: 0.19, ring: 0.62 },
  rare: { height: 2.6, beam: 0.28, ring: 0.8 },
  epic: { height: 3.4, beam: 0.4, ring: 1.0 },
};

let nextGearId = 1;

export function rarityMeta(rarity) {
  return RARITIES[rarity] || RARITIES.common;
}

export function slotDef(slot) {
  return SLOT_DEFS[slot] || SLOT_DEFS.weapon;
}

export function statText(key, value) {
  const def = STAT_DEFS[key] || { label: 'Power', pct: false };
  return `${def.label} +${value}${def.pct ? '%' : ''}`;
}

function pick(values, rng) {
  return values[Math.min(values.length - 1, Math.floor(rng() * values.length))];
}

function rollRarity(level, forced, rng) {
  if (forced && RARITIES[forced]) return forced;
  const lv = Math.max(1, level) - 1;
  const weights = {
    common: Math.max(22, RARITIES.common.weight - lv * 2.2),
    uncommon: RARITIES.uncommon.weight + lv * 0.9,
    rare: RARITIES.rare.weight + lv * 1.1,
    epic: RARITIES.epic.weight + lv * 0.35,
  };
  let total = 0;
  for (const key of RARITY_ORDER) total += weights[key];
  let roll = rng() * total;
  for (const key of RARITY_ORDER) {
    roll -= weights[key];
    if (roll <= 0) return key;
  }
  return 'common';
}

function buildName(slot, rarity, rng) {
  const prefix = pick(PREFIXES[rarity] || PREFIXES.common, rng);
  const noun = pick(NOUNS[slot] || NOUNS.weapon, rng);
  const base = `${prefix} ${noun}`;
  return rng() < (SUFFIX_CHANCE[rarity] ?? 0.25) ? `${base} ${pick(SUFFIXES, rng)}` : base;
}

function rollStat(key, rarity, lv, rng) {
  const table = STAT_RANGES[key] || STAT_RANGES.damage;
  const [lo, hi] = table[rarity] || table.common;
  const bonus = Math.floor(lv * table.perLevel);
  return Math.max(1, lo + bonus + Math.floor(rng() * (hi - lo + 1)));
}

/**
 * Generate one gear item. `forcedRarity` can be common|uncommon|rare|epic.
 * `forcedSlot` can be weapon|armour|helm|ring. Returns
 * { id, slot, rarity, name, stats: [{key, value}], value, stat }.
 * `value` is always the primary stat (kept for the old auto-equip compare).
 */
export function generateGear(level = 1, forcedRarity = null, rng = Math.random, forcedSlot = null) {
  const rarity = rollRarity(level, forcedRarity, rng);
  const slot = SLOTS.includes(forcedSlot) ? forcedSlot : SLOTS[Math.min(SLOTS.length - 1, Math.floor(rng() * SLOTS.length))];
  const def = SLOT_DEFS[slot];
  const lv = Math.max(1, level) - 1;
  const count = RARITY_STATS[rarity] || 1;
  const stats = def.pool.slice(0, count).map((key) => ({ key, value: rollStat(key, rarity, lv, rng) }));
  return {
    id: `g${Date.now().toString(36)}-${nextGearId++}`,
    slot,
    rarity,
    name: buildName(slot, rarity, rng),
    stats,
    value: stats[0].value,
    stat: def.stat,
  };
}

/** True when an item already has the modern shape with a usable stats array. */
function isModern(raw) {
  return !!raw && typeof raw === 'object' && Array.isArray(raw.stats)
    && SLOTS.includes(raw.slot) && !!RARITIES[raw.rarity] && typeof raw.name === 'string'
    && typeof raw.value === 'number';
}

function clampNum(value, min, max, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

/**
 * Make any gear shape safe: new items pass through, old saves ({slot, rarity, name, stat, value})
 * get a stats array, junk returns null. Never throws.
 */
export function normalizeGear(raw) {
  if (isModern(raw)) return raw;
  if (!raw || typeof raw !== 'object') return null;
  const slot = SLOTS.includes(raw.slot) ? raw.slot : null;
  const rarity = RARITIES[raw.rarity] ? raw.rarity : null;
  if (!slot || !rarity) return null;
  const def = SLOT_DEFS[slot];
  const stats = [];
  if (Array.isArray(raw.stats)) {
    for (const entry of raw.stats) {
      if (!entry || typeof entry !== 'object') continue;
      const key = STAT_DEFS[entry.key] ? entry.key : null;
      if (!key || stats.some((s) => s.key === key)) continue;
      const value = clampNum(entry.value, 1, 999, 1);
      stats.push({ key, value });
      if (stats.length >= 4) break;
    }
  }
  if (stats.length === 0) {
    // Old save shape: one stat, weapon attack or armour vitality. Map it to the new table.
    stats.push({ key: def.primary, value: clampNum(raw.value, 1, 999, 1) });
  }
  stats.sort((a, b) => (a.key === def.primary ? -1 : 0) - (b.key === def.primary ? -1 : 0));
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id.slice(0, 48) : `saved-${Math.random().toString(36).slice(2, 10)}`,
    slot,
    rarity,
    name: (typeof raw.name === 'string' && raw.name ? raw.name : 'Unknown Relic').slice(0, 48),
    stats,
    value: stats[0].value,
    stat: def.stat,
  };
}

/** The stat entries of any gear item (old or new). */
export function gearStats(gear) {
  const item = normalizeGear(gear);
  return item ? item.stats : [];
}

/** A single number for comparing two items. Higher is better. */
export function gearScore(gear) {
  const item = normalizeGear(gear);
  if (!item) return 0;
  let score = 0;
  for (const s of item.stats) score += s.value * (STAT_DEFS[s.key] ? STAT_DEFS[s.key].weight : 1);
  return score;
}

/** Compare a bag item with the item worn in its slot: 1 = better, -1 = worse, 0 = even. */
export function compareGear(gear, worn) {
  if (!worn) return 1;
  const diff = gearScore(gear) - gearScore(worn);
  if (Math.abs(diff) < 0.01) return 0;
  return diff > 0 ? 1 : -1;
}

/** Gold gained by salvaging an item. */
export function salvageValue(gear) {
  const item = normalizeGear(gear);
  if (!item) return 1;
  const base = SALVAGE_BASE[item.rarity] || 4;
  return base + Math.round(gearScore(item) * 0.3);
}

/** Short one-line label for toasts and cards, based on the primary stat. */
export function gearStatLabel(gear) {
  const item = normalizeGear(gear);
  if (!item) return '';
  const first = item.stats[0];
  return statText(first.key, first.value);
}

// ---------------------------------------------------------------- ground drop visuals
const assetCache = new Map();
function cached(key, make) {
  let value = assetCache.get(key);
  if (!value) {
    value = make();
    assetCache.set(key, value);
  }
  return value;
}

function lam(color, emissive = 0x000000, emissiveIntensity = 0) {
  return new THREE.MeshLambertMaterial({ color, emissive, emissiveIntensity });
}

function basicGlow(color, opacity) {
  return new THREE.MeshBasicMaterial({
    color, transparent: true, opacity, depthWrite: false,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
}

const beamGeo = () => cached('geo:beam', () => new THREE.CylinderGeometry(0.16, 0.4, 1, 8, 1, true));
const beam2Geo = () => cached('geo:beam2', () => new THREE.CylinderGeometry(0.28, 0.66, 1, 8, 1, true));
const ringGeo = () => cached('geo:ring', () => new THREE.RingGeometry(0.38, 0.6, 22));
const discGeo = () => cached('geo:disc', () => new THREE.CircleGeometry(0.5, 16));

function partGeometry(key, make) {
  return cached(`geo:${key}`, make);
}

function addPart(parent, geoKey, makeGeo, material, x, y, z, rx = 0, ry = 0, rz = 0) {
  const mesh = new THREE.Mesh(partGeometry(geoKey, makeGeo), material);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  parent.add(mesh);
  return mesh;
}

function makeItemModel(slot, rarity) {
  const r = rarityMeta(rarity);
  const accent = cached(`mat:accent:${rarity}`, () => lam(r.glow, r.glow, 0.55));
  const steel = cached('mat:steel', () => lam(0xd3dfee, 0x1e3046, 0.35));
  const goldMat = cached('mat:gold', () => lam(0xf2bf5b, 0x4a2e08, 0.45));
  const leather = cached('mat:leather', () => lam(0x5b3a24, 0x1a0e06, 0.3));
  const item = new THREE.Group();
  item.position.y = 0.86;

  if (slot === 'weapon') {
    addPart(item, 'sword-blade', () => new THREE.BoxGeometry(0.11, 0.72, 0.05), steel, 0, 0.2, 0);
    addPart(item, 'sword-tip', () => new THREE.ConeGeometry(0.08, 0.2, 4), steel, 0, 0.66, 0);
    addPart(item, 'sword-guard', () => new THREE.BoxGeometry(0.36, 0.08, 0.09), accent, 0, -0.17, 0);
    addPart(item, 'sword-grip', () => new THREE.CylinderGeometry(0.05, 0.055, 0.25, 6), leather, 0, -0.33, 0);
    addPart(item, 'sword-pommel', () => new THREE.OctahedronGeometry(0.085, 0), accent, 0, -0.48, 0);
  } else if (slot === 'armour') {
    addPart(item, 'armour-body', () => new THREE.BoxGeometry(0.44, 0.42, 0.24), accent, 0, 0, 0);
    addPart(item, 'armour-chest', () => new THREE.BoxGeometry(0.2, 0.26, 0.27), steel, 0, 0.03, 0);
    addPart(item, 'armour-shoulder', () => new THREE.BoxGeometry(0.18, 0.16, 0.3), accent, 0.29, 0.14, 0, 0, 0, -0.25);
    addPart(item, 'armour-shoulder', () => new THREE.BoxGeometry(0.18, 0.16, 0.3), accent, -0.29, 0.14, 0, 0, 0, 0.25);
    addPart(item, 'armour-trim', () => new THREE.BoxGeometry(0.19, 0.06, 0.31), goldMat, 0.29, 0.22, 0);
    addPart(item, 'armour-trim', () => new THREE.BoxGeometry(0.19, 0.06, 0.31), goldMat, -0.29, 0.22, 0);
    addPart(item, 'armour-gem', () => new THREE.OctahedronGeometry(0.1, 0), goldMat, 0, 0.03, 0.15).scale.set(1, 1.2, 0.4);
  } else if (slot === 'helm') {
    addPart(item, 'helm-dome', () => new THREE.SphereGeometry(0.25, 6, 4, 0, Math.PI * 2, 0, Math.PI / 2), accent, 0, 0.06, 0);
    addPart(item, 'helm-rim', () => new THREE.CylinderGeometry(0.27, 0.3, 0.09, 6), steel, 0, 0.03, 0);
    addPart(item, 'helm-crest', () => new THREE.BoxGeometry(0.06, 0.2, 0.34), goldMat, 0, 0.3, 0);
    addPart(item, 'helm-nose', () => new THREE.BoxGeometry(0.06, 0.2, 0.05), goldMat, 0, -0.06, 0.26);
  } else {
    addPart(item, 'ring-band', () => new THREE.TorusGeometry(0.17, 0.055, 5, 10), goldMat, 0, 0.02, 0);
    addPart(item, 'ring-gem', () => new THREE.OctahedronGeometry(0.095, 0), accent, 0, 0.22, 0);
  }
  return item;
}

/** Ground gear model: rarity beam + ground ring/glow + a low-poly item that bobs. */
function makeDropRoot(rarity, slot) {
  const r = rarityMeta(rarity);
  const style = DROP_STYLE[rarity] || DROP_STYLE.common;
  const root = new THREE.Group();

  const beamMat = cached(`mat:beam:${rarity}`, () => basicGlow(r.glow, style.beam));
  const beam = new THREE.Mesh(beamGeo(), beamMat);
  beam.position.y = style.height / 2;
  beam.scale.set(1, style.height, 1);
  beam.renderOrder = 3;
  root.add(beam);

  let beam2 = null;
  if (rarity === 'rare' || rarity === 'epic') {
    beam2 = new THREE.Mesh(beam2Geo(), cached(`mat:beam2:${rarity}`, () => basicGlow(r.glow, style.beam * 0.42)));
    beam2.position.y = (style.height * 1.12) / 2;
    beam2.scale.set(1, style.height * 1.12, 1);
    beam2.renderOrder = 3;
    root.add(beam2);
  }

  const ring = new THREE.Mesh(ringGeo(), cached(`mat:ring:${rarity}`, () => basicGlow(r.glow, style.ring)));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  ring.renderOrder = 3;
  root.add(ring);

  if (rarity !== 'common') {
    const disc = new THREE.Mesh(discGeo(), cached(`mat:disc:${rarity}`, () => basicGlow(r.glow, rarity === 'epic' ? 0.2 : 0.11)));
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = 0.03;
    disc.renderOrder = 2;
    root.add(disc);
  }

  const item = makeItemModel(slot, rarity);
  root.add(item);
  root.userData = { item, ring, beam, beam2 };
  return root;
}

const moundGeo = () => cached('geo:pile-mound', () => new THREE.CylinderGeometry(0.16, 0.36, 0.17, 7));
const pileCoinGeo = () => cached('geo:pile-coin', () => new THREE.CylinderGeometry(0.11, 0.11, 0.045, 7));
const moundMat = () => cached('mat:pile-mound', () => lam(0xb27b22, 0x4a2f06, 0.35));
const pileCoinMat = () => cached('mat:pile-coin', () => lam(0xf5c765, 0x7a4e0c, 0.5));

const PILE_COINS = [
  [0, 0.13, 0, 0.12], [0.14, 0.11, 0.08, 0.34], [-0.13, 0.11, 0.08, -0.28],
  [0.04, 0.16, -0.12, 0.3], [-0.09, 0.1, -0.14, -0.2], [0.2, 0.09, -0.06, 0.5],
  [-0.2, 0.09, -0.03, 0.15], [0.02, 0.2, 0.03, 0.62],
];

/** A small heap of gold coins to sit on the dungeon floor under the flying coins. */
function makePile() {
  const pile = new THREE.Group();
  const mound = new THREE.Mesh(moundGeo(), moundMat());
  mound.position.y = 0.085;
  pile.add(mound);
  for (const [x, y, z, tilt] of PILE_COINS) {
    const coin = new THREE.Mesh(pileCoinGeo(), pileCoinMat());
    coin.position.set(x, y, z);
    coin.rotation.set(tilt * 0.5, tilt * 2.4, tilt * 0.7);
    pile.add(coin);
  }
  return pile;
}

/** Drops on the ground, their toss physics and automatic pickup. */
export class LootManager {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'loot';
    scene.add(this.group);
    this.drops = [];
    this.piles = [];
    this.time = 0;
    /** Called with (value, drop). Add gold to the run here. */
    this.onGold = null;
    /** Called with (gear, drop). Return true if accepted, false to leave it. */
    this.onGear = null;
  }

  clear() {
    for (const drop of this.drops) this.group.remove(drop.root);
    this.drops.length = 0;
    for (const pile of this.piles) this.group.remove(pile);
    this.piles.length = 0;
  }

  _add(drop) {
    this.drops.push(drop);
    this.group.add(drop.root);
    return drop;
  }

  _tossFrom(x, z, power) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 1.1 + Math.random() * power;
    return { vx: Math.cos(angle) * speed, vy: 2.8 + Math.random() * 2.2, vz: Math.sin(angle) * speed };
  }

  /** A gold pile with several bouncing coins on top. */
  spawnGold(position, total, options = {}) {
    const amount = Math.max(1, Math.round(total));
    const count = Math.min(5, Math.max(1, Math.ceil(amount / 2)));
    const parts = [];
    let left = amount;
    for (let i = 0; i < count; i++) {
      const value = i === count - 1 ? left : Math.max(1, Math.round(left / (count - i)));
      parts.push(value);
      left -= value;
      if (left <= 0) break;
    }
    const pile = makePile();
    const scale = 0.85 + Math.min(0.5, amount * 0.025);
    pile.position.set(position.x, 0.012, position.z);
    pile.rotation.y = Math.random() * Math.PI * 2;
    pile.scale.setScalar(scale);
    this.group.add(pile);
    this.piles.push(pile);
    const batch = { left: parts.length, pile };

    for (const value of parts) {
      const root = makeCoinRoot();
      root.position.set(position.x, 0.75, position.z);
      const toss = this._tossFrom(position.x, position.z, options.spread ?? 1.8);
      this._add({
        kind: 'gold', value, root, display: root.userData.spin, batch,
        vx: toss.vx, vy: toss.vy, vz: toss.vz, grounded: false,
        age: 0, pickupDelay: options.delay ?? 0.25, phase: Math.random() * 6.28,
      });
    }
  }

  /** Drop one gear item. Generates gear when `item` is omitted. */
  spawnGear(position, item = null, options = {}) {
    const gear = item || generateGear(options.level || 1, options.rarity || null, Math.random, options.slot || null);
    const root = makeDropRoot(gear.rarity, gear.slot);
    root.position.set(position.x, 0.85, position.z);
    const toss = this._tossFrom(position.x, position.z, 1.3);
    this._add({
      kind: 'gear', gear, root, display: root.userData.item,
      ring: root.userData.ring, beam: root.userData.beam, beam2: root.userData.beam2,
      vx: toss.vx, vy: toss.vy, vz: toss.vz, grounded: false,
      age: 0, pickupDelay: options.delay ?? 0.35, phase: Math.random() * 6.28,
    });
    return gear;
  }

  _keepOnFloor(drop, nx, nz) {
    if (world.isWalkable(nx, drop.root.position.z, 0.28) && world.isWalkable(nx, nz, 0.28)) {
      drop.root.position.x = nx;
      drop.root.position.z = nz;
      return true;
    }
    drop.vx *= -0.45;
    drop.vz *= -0.45;
    return false;
  }

  update(dt, playerPos, playing) {
    this.time += dt;
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const drop = this.drops[i];
      const root = drop.root;
      drop.age += dt;
      if (drop.pickupDelay > 0) drop.pickupDelay -= dt;

      // Toss + settle.
      if (!drop.grounded) {
        drop.vy -= 15 * dt;
        this._keepOnFloor(drop, root.position.x + drop.vx * dt, root.position.z + drop.vz * dt);
        root.position.y += drop.vy * dt;
        drop.vx *= Math.exp(-1.6 * dt);
        drop.vz *= Math.exp(-1.6 * dt);
        if (root.position.y <= 0) {
          root.position.y = 0;
          if (Math.abs(drop.vy) > 1.8) {
            drop.vy = -drop.vy * 0.32;
          } else {
            drop.vy = 0;
            drop.vx = 0;
            drop.vz = 0;
            drop.grounded = true;
          }
        }
      }

      if (drop.kind === 'gold') {
        if (drop.display) drop.display.rotation.y += dt * 3.4;
        // Gentle magnet so gold is pleasant to collect.
        if (drop.grounded && playing && drop.age > drop.pickupDelay) {
          const dx = playerPos.x - root.position.x;
          const dz = playerPos.z - root.position.z;
          const d = Math.hypot(dx, dz);
          if (d < 2.15 && d > 0.05) {
            const pull = Math.min(d, (7.5 * dt) * (1.15 - d / 2.6));
            this._keepOnFloor(drop, root.position.x + (dx / d) * pull, root.position.z + (dz / d) * pull);
          }
        }
      } else if (drop.display) {
        drop.display.position.y = 0.86 + Math.sin(this.time * 2.8 + drop.phase) * 0.09;
        drop.display.rotation.y += dt * 1.5;
        if (drop.ring) {
          const p = 1 + 0.12 * Math.sin(this.time * 3.4 + drop.phase);
          drop.ring.scale.set(p, p, 1);
        }
        if (drop.beam) {
          const p = 1 + 0.1 * Math.sin(this.time * 2.7 + drop.phase);
          drop.beam.scale.x = p;
          drop.beam.scale.z = p;
          if (drop.beam2) {
            const q = 1 + 0.16 * Math.sin(this.time * 2.2 + drop.phase + 1.3);
            drop.beam2.scale.x = q;
            drop.beam2.scale.z = q;
          }
        }
      }

      // Pickup.
      const dx = playerPos.x - root.position.x;
      const dz = playerPos.z - root.position.z;
      const d2 = dx * dx + dz * dz;
      const reach = drop.kind === 'gold' ? 1.0 : 1.15;
      if (playing && root.position.y < 0.85 && drop.age > drop.pickupDelay && d2 < reach * reach) {
        if (drop.kind === 'gold') {
          if (this.onGold) this.onGold(drop.value, drop);
          this._remove(i);
        } else if (this.onGear) {
          const accepted = this.onGear(drop.gear, drop);
          if (accepted) this._remove(i);
          else drop.pickupDelay = 1.2;
        }
      }
    }
  }

  _removePile(pile) {
    this.group.remove(pile);
    const idx = this.piles.indexOf(pile);
    if (idx >= 0) this.piles.splice(idx, 1);
  }

  _remove(index) {
    const [drop] = this.drops.splice(index, 1);
    if (!drop) return;
    this.group.remove(drop.root);
    if (drop.batch) {
      drop.batch.left -= 1;
      if (drop.batch.left <= 0) this._removePile(drop.batch.pile);
    }
  }
}

function makeCoinRoot() {
  const root = new THREE.Group();
  const spin = new THREE.Group();
  spin.position.y = 0.38;
  const gold = cached('mat:coin-gold', () => lam(0xf2bf5b, 0x6b4308, 0.55));
  const light = cached('mat:coin-light', () => lam(0xffe3a3, 0x8a5b0e, 0.55));
  const a = new THREE.Mesh(partGeometry('coin-a', () => new THREE.CylinderGeometry(0.19, 0.19, 0.065, 10)), gold);
  a.rotation.x = Math.PI / 2;
  const b = new THREE.Mesh(partGeometry('coin-b', () => new THREE.CylinderGeometry(0.125, 0.125, 0.078, 8)), light);
  b.rotation.x = Math.PI / 2;
  spin.add(a, b);
  root.add(spin);
  root.userData = { spin };
  return root;
}
