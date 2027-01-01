// Bladebound save handling: versioned localStorage saves with three slots, a settings object
// and an automatic v1 -> v2 migration. Every read is guarded; nothing here throws.

// Gear shape, worn slots and comparison come from js/loot.js so the four slots survive a reload.
import { SLOTS, normalizeGear, gearScore } from './loot.js';
import { CLASS_TREE_IDS, sanitizeTree } from './skills.js';

export const SAVE_KEY = 'bladebound.save.v2';
export const CLASS_KEY = 'bladebound.save.v1.class';
export const HERO_CLASSES = ['warrior', 'rogue', 'mage', 'cleric'];
export const LEGACY_KEY = 'bladebound.save.v1';
export const SAVE_VERSION = 2;
export const MAX_BAG = 8;
export const SLOT_COUNT = 3;

function emptyEquipped() {
  const equipped = {};
  for (const slot of SLOTS) equipped[slot] = null;
  return equipped;
}
// Rooms 0..7 (8 rooms); the Throne of Ash is room 5, rooms 6 and 7 sit before it.
const MAX_ROOM = 7;
const MAX_CHEST = 63;
// The seven planned levels, in gate order.
const LEVEL_KEYS = ['ashen-gate', 'hall-of-bones', 'ossuary', 'crystal-hollow', 'ember-forge', 'wardens-crypt', 'throne-of-ash'];

export function newSettings() {
  return { mute: false, shake: true };
}

export function sanitizeSettings(raw) {
  const base = newSettings();
  if (!raw || typeof raw !== 'object') return base;
  base.mute = raw.mute === true;
  base.shake = raw.shake !== false;
  return base;
}

export function newRun() {
  return { kills: 0, goldFound: 0, bestItem: null, time: 0 };
}

function emptyTrees() {
  const trees = {};
  for (const cid of CLASS_TREE_IDS) trees[cid] = {};
  return trees;
}

export function newState() {
  return {
    level: 1,
    xp: 0,
    gold: 0,
    class: 'warrior',
    equipped: emptyEquipped(),
    bag: [],
    room: 0,
    map: '',
    hub: true,
    progress: { cleared: [], current: 'ashen-gate' },
    shop: { seed: 1, restockAt: 0 },
    position: { x: 0, z: 5.2 },
    flags: { bossDefeated: false, openedChests: [], keyHeld: false, wardenDefeated: false, beaconLit: false },
    run: newRun(),
    trees: emptyTrees(),
  };
}

function clamp(value, min, max, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function text(value, maxLength, fallback = '') {
  return typeof value === 'string' ? value.slice(0, maxLength) : fallback;
}

/** Any gear shape (old or new) becomes a safe item with an id, four-slot type and stats array. */
function cleanGear(raw) {
  return normalizeGear(raw);
}

// Best item of the run: an item with a name and a rarity. `score` keeps the ranking stable on reload.
function cleanBestItem(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const name = text(raw.name, 48, '').trim();
  if (!name) return null;
  const item = cleanGear(raw);
  if (!item) return null;
  item.name = name;
  return { ...item, score: Math.round(gearScore(item) * 100) / 100 };
}

/** Make any state safe to load. Never throws. Missing run stats get defaults. */
export function sanitizeState(raw) {
  const base = newState();
  if (!raw || typeof raw !== 'object') return base;

  base.level = Math.round(clamp(raw.level, 1, 99, 1));
  base.xp = Math.round(clamp(raw.xp, 0, 99999999, 0));
  base.gold = Math.round(clamp(raw.gold, 0, 99999999, 0));
  base.room = Math.round(clamp(raw.room, 0, MAX_ROOM, 0));
  // Which planned map the saved position belongs to. Old saves have none: they restart at the map's start tile.
  base.map = typeof raw.map === 'string' ? raw.map.slice(0, 32) : '';
  // Where the hero is: the hub (true) or a level run (false). Old saves have no hub field: they load into Hearthhold.
  base.hub = raw.hub !== false;
  // Level progress. Old saves start with nothing cleared.
  const prog = raw.progress && typeof raw.progress === 'object' ? raw.progress : {};
  const cleared = Array.isArray(prog.cleared) ? prog.cleared.filter((k) => LEVEL_KEYS.includes(k)) : [];
  base.progress = {
    cleared: [...new Set(cleared)],
    current: LEVEL_KEYS.includes(prog.current) ? prog.current : 'ashen-gate',
  };
  // Shop stock seed and restock counter (bumped when a level is cleared).
  const sh = raw.shop && typeof raw.shop === 'object' ? raw.shop : {};
  base.shop = {
    seed: Math.round(clamp(sh.seed, 1, 99999999, 1)),
    restockAt: Math.round(clamp(sh.restockAt, 0, 9999999, 0)),
  };

  const pos = raw.position && typeof raw.position === 'object' ? raw.position : {};
  base.position = {
    x: clamp(pos.x, -25, 55, base.position.x),
    z: clamp(pos.z, -48, 42, base.position.z),
  };

  const equipped = raw.equipped && typeof raw.equipped === 'object' ? raw.equipped : {};
  for (const slot of SLOTS) {
    const item = cleanGear(equipped[slot]);
    base.equipped[slot] = item && item.slot === slot ? item : null;
  }

  if (Array.isArray(raw.bag)) {
    for (const entry of raw.bag) {
      if (base.bag.length >= MAX_BAG) break;
      const item = cleanGear(entry);
      if (item) base.bag.push(item);
    }
  }

  const flags = raw.flags && typeof raw.flags === 'object' ? raw.flags : {};
  base.flags.bossDefeated = flags.bossDefeated === true;
  base.flags.keyHeld = flags.keyHeld === true;
  base.flags.wardenDefeated = flags.wardenDefeated === true;
  base.flags.beaconLit = flags.beaconLit === true;
  if (Array.isArray(flags.openedChests)) {
    base.flags.openedChests = [...new Set(flags.openedChests
      .map(Number)
      .filter((n) => Number.isInteger(n) && n >= 0 && n <= MAX_CHEST))];
  }

  // Hero class: keep a known class, otherwise fall back to the warrior.
  base.class = HERO_CLASSES.includes(raw.class) ? raw.class : 'warrior';

  // Per-class skill trees. Old saves have none: every class starts empty.
  // sanitizeTree drops unknown nodes and trims ranks past the point budget for the level.
  const rawTrees = raw.trees && typeof raw.trees === 'object' ? raw.trees : {};
  base.trees = emptyTrees();
  for (const cid of CLASS_TREE_IDS) base.trees[cid] = sanitizeTree(rawTrees[cid], base.level);

  const run = raw.run && typeof raw.run === 'object' ? raw.run : {};
  base.run = {
    kills: Math.round(clamp(run.kills, 0, 9999999, 0)),
    goldFound: Math.round(clamp(run.goldFound, 0, 99999999, 0)),
    bestItem: cleanBestItem(run.bestItem),
    time: clamp(run.time, 0, 99999999, 0),
  };
  return base;
}

// ---------------------------------------------------------------- store (v2 envelope)
function emptyStore() {
  return { version: SAVE_VERSION, savedAt: 0, activeSlot: -1, settings: newSettings(), slots: [null, null, null] };
}

function cleanSlot(raw) {
  if (!raw || typeof raw !== 'object' || !raw.state || typeof raw.state !== 'object') return null;
  const savedAt = Math.round(clamp(raw.savedAt, 0, 9999999999999, 0)) || Date.now();
  return { savedAt, state: sanitizeState(raw.state) };
}

function cleanStore(raw) {
  const store = emptyStore();
  if (!raw || typeof raw !== 'object') return store;
  store.savedAt = Math.round(clamp(raw.savedAt, 0, 9999999999999, 0));
  store.settings = sanitizeSettings(raw.settings);
  const slots = Array.isArray(raw.slots) ? raw.slots : [];
  for (let i = 0; i < SLOT_COUNT; i++) store.slots[i] = cleanSlot(slots[i]);
  let active = Number.isInteger(raw.activeSlot) ? raw.activeSlot : -1;
  if (active < 0 || active >= SLOT_COUNT || (!store.slots[active] && store.slots.some(Boolean))) active = -1;
  store.activeSlot = active;
  return store;
}

function writeStore(store) {
  try {
    const payload = {
      version: SAVE_VERSION,
      savedAt: Date.now(),
      activeSlot: store.activeSlot,
      settings: sanitizeSettings(store.settings),
      slots: store.slots.map((slot) => (slot ? { savedAt: slot.savedAt, state: sanitizeState(slot.state) } : null)),
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
    store.savedAt = payload.savedAt;
    // Keep the side key js/classes.js reads in sync with the active slot's class.
    try {
      const active = store.activeSlot >= 0 ? payload.slots[store.activeSlot] : null;
      const cls = active && active.state && HERO_CLASSES.includes(active.state.class) ? active.state.class : null;
      if (cls) localStorage.setItem(CLASS_KEY, cls);
    } catch (error) { /* storage blocked */ }
    return true;
  } catch (error) {
    return false;
  }
}

/** Move a v1 save into slot 1 of the v2 format. The v1 key is only removed after v2 is written. */
function migrateV1() {
  try {
    const raw = localStorage.getItem(LEGACY_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || data.version !== 1 || !data.state || typeof data.state !== 'object') {
      try { localStorage.removeItem(LEGACY_KEY); } catch (error) { /* storage blocked */ }
      return null;
    }
    const store = emptyStore();
    const savedAt = Math.round(clamp(data.savedAt, 0, 9999999999999, 0)) || Date.now();
    store.slots[0] = { savedAt, state: sanitizeState(data.state) };
    store.activeSlot = 0;
    store.savedAt = savedAt;
    store.settings = sanitizeSettings(data.settings || data.state.settings);
    if (writeStore(store)) {
      try { localStorage.removeItem(LEGACY_KEY); } catch (error) { /* storage blocked */ }
    }
    return store;
  } catch (error) {
    return null;
  }
}

function readStore() {
  let store = null;
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const data = JSON.parse(raw);
      if (data && data.version === SAVE_VERSION) store = cleanStore(data);
    }
  } catch (error) {
    store = null;
  }
  if (!store) {
    const migrated = migrateV1();
    if (migrated) return migrated;
    return emptyStore();
  }
  // A stale v1 copy is no longer needed once v2 exists.
  try { if (localStorage.getItem(LEGACY_KEY) !== null) localStorage.removeItem(LEGACY_KEY); } catch (error) { /* ignore */ }
  return store;
}

// ---------------------------------------------------------------- settings
export function readSettings() {
  return readStore().settings;
}

export function writeSettings(settings) {
  const store = readStore();
  store.settings = sanitizeSettings(settings);
  return writeStore(store);
}

// ---------------------------------------------------------------- slots
export function getActiveSlot() {
  return readStore().activeSlot;
}

/** Three entries: { index, savedAt, state } — state is null for an empty slot. */
export function listSlots() {
  return readStore().slots.map((slot, index) => (slot
    ? { index, savedAt: slot.savedAt, state: slot.state }
    : { index, savedAt: 0, state: null }));
}

export function firstEmptySlot() {
  return listSlots().findIndex((slot) => !slot.state);
}

export function oldestSlot() {
  let oldest = -1;
  let oldestAt = Infinity;
  for (const slot of listSlots()) {
    if (slot.state && slot.savedAt < oldestAt) { oldest = slot.index; oldestAt = slot.savedAt; }
  }
  return oldest;
}

export function mostRecentSlot() {
  let recent = -1;
  let recentAt = -1;
  for (const slot of listSlots()) {
    if (slot.state && slot.savedAt > recentAt) { recent = slot.index; recentAt = slot.savedAt; }
  }
  return recent;
}

export function hasSave() {
  return mostRecentSlot() >= 0;
}

export function readSlot(index) {
  const store = readStore();
  if (!Number.isInteger(index) || index < 0 || index >= SLOT_COUNT) return null;
  const slot = store.slots[index];
  return slot ? slot.state : null;
}

/** State of the most recent slot (what Continue loads). */
export function readSave() {
  const index = mostRecentSlot();
  return index < 0 ? null : readSlot(index);
}

/** Write a run into a slot (default: the active slot, else the first empty slot). */
export function writeSave(state, slotIndex) {
  const store = readStore();
  let index = Number.isInteger(slotIndex) ? slotIndex : store.activeSlot;
  if (index < 0 || index >= SLOT_COUNT) index = store.slots.findIndex((slot) => !slot);
  if (index < 0) index = 0;
  store.slots[index] = { savedAt: Date.now(), state: sanitizeState(state) };
  store.activeSlot = index;
  return writeStore(store);
}

export function clearSlot(index) {
  const store = readStore();
  if (Number.isInteger(index) && index >= 0 && index < SLOT_COUNT && store.slots[index]) {
    store.slots[index] = null;
    if (store.activeSlot === index) store.activeSlot = -1;
    writeStore(store);
  }
}

/** Remove every run. Settings are kept. */
export function clearSave() {
  const store = readStore();
  store.slots = [null, null, null];
  store.activeSlot = -1;
  writeStore(store);
}
