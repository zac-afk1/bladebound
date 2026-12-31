// Bladebound save handling. One localStorage key, versioned, fully guarded.

export const SAVE_KEY = 'bladebound.save.v1';
export const SAVE_VERSION = 1;
export const MAX_BAG = 8;

const RARITIES = ['common', 'uncommon', 'rare', 'epic'];
const SLOTS = ['weapon', 'armour'];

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

/** Make any state safe to load. Never throws. */
export function sanitizeState(raw) {
  const base = newState();
  if (!raw || typeof raw !== 'object') return base;

  base.level = Math.round(clamp(raw.level, 1, 99, 1));
  base.xp = Math.round(clamp(raw.xp, 0, 99999999, 0));
  base.gold = Math.round(clamp(raw.gold, 0, 99999999, 0));
  base.room = Math.round(clamp(raw.room, 0, 5, 0));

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
      .filter((n) => Number.isInteger(n) && n >= 0 && n <= 5))];
  }
  return base;
}

export function hasSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const data = JSON.parse(raw);
    return !!(data && data.version === SAVE_VERSION && data.state && typeof data.state === 'object');
  } catch (error) {
    return false;
  }
}

export function readSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || data.version !== SAVE_VERSION || !data.state) return null;
    return sanitizeState(data.state);
  } catch (error) {
    return null;
  }
}

export function writeSave(state) {
  try {
    const payload = {
      version: SAVE_VERSION,
      savedAt: Date.now(),
      state: sanitizeState(state),
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
    return true;
  } catch (error) {
    return false;
  }
}

export function clearSave() {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch (error) {
    // Storage can be blocked (private mode). The game still runs.
  }
}
