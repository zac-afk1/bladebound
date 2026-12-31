// Bladebound save handling: versioned localStorage saves with three slots, a settings object
// and an automatic v1 -> v2 migration. Every read is guarded; nothing here throws.

import { ROOM_COUNT } from './world.js';

export const SAVE_KEY = 'bladebound.save.v2';
export const LEGACY_KEY = 'bladebound.save.v1';
export const SAVE_VERSION = 2;
export const MAX_BAG = 8;
export const SLOT_COUNT = 3;

const RARITIES = ['common', 'uncommon', 'rare', 'epic'];
const SLOTS = ['weapon', 'armour'];
// Room and chest ids follow js/world.js, so new rooms keep loading without an edit here.
const MAX_ROOM = Math.max(0, (Number.isFinite(ROOM_COUNT) && ROOM_COUNT > 0 ? ROOM_COUNT : 8) - 1);
const MAX_CHEST = 63;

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

export function newState() {
  return {
    level: 1,
    xp: 0,
    gold: 0,
    equipped: { weapon: null, armour: null },
    bag: [],
    room: 0,
    position: { x: 0, z: 5.2 },
    flags: { bossDefeated: false, openedChests: [] },
    run: newRun(),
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

function cleanGear(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const slot = SLOTS.includes(raw.slot) ? raw.slot : null;
  const rarity = RARITIES.includes(raw.rarity) ? raw.rarity : null;
  if (!slot || !rarity) return null;
  return {
    id: text(raw.id, 48, `saved-${Math.random().toString(36).slice(2, 10)}`),
    slot,
    rarity,
    name: text(raw.name, 48, 'Unknown Relic') || 'Unknown Relic',
    stat: slot === 'weapon' ? 'attack' : 'vitality',
    value: Math.round(clamp(raw.value, 1, 999, 1)),
  };
}

function cleanBestItem(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const name = text(raw.name, 48, '').trim();
  if (!name) return null;
  return {
    name,
    rarity: RARITIES.includes(raw.rarity) ? raw.rarity : 'common',
    slot: SLOTS.includes(raw.slot) ? raw.slot : null,
    value: Math.round(clamp(raw.value, 0, 999, 0)),
  };
}

/** Make any state safe to load. Never throws. Missing run stats get defaults. */
export function sanitizeState(raw) {
  const base = newState();
  if (!raw || typeof raw !== 'object') return base;

  base.level = Math.round(clamp(raw.level, 1, 99, 1));
  base.xp = Math.round(clamp(raw.xp, 0, 99999999, 0));
  base.gold = Math.round(clamp(raw.gold, 0, 99999999, 0));
  base.room = Math.round(clamp(raw.room, 0, MAX_ROOM, 0));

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
  if (Array.isArray(flags.openedChests)) {
    base.flags.openedChests = [...new Set(flags.openedChests
      .map(Number)
      .filter((n) => Number.isInteger(n) && n >= 0 && n <= MAX_CHEST))];
  }

  // Hero class (added by js/classes.js): keep it when present, never invent one here.
  if (typeof raw.class === 'string' && /^[a-z][a-z0-9_-]{0,23}$/i.test(raw.class)) base.class = raw.class;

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
