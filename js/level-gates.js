// Bladebound level gates: which Ember Gate levels are open and which one can start a run.
// Shared by the gate list (js/hub-ui.js) and the level start check (js/main.js), so the
// order and the unlock rules live in one place.

// Levels that have a map and can be entered, in route order. Each one opens when the
// level before it is cleared. The gate list in js/story.js uses the same order.
export const OPEN_ORDER = ['ashen-gate', 'hall-of-bones', 'ossuary', 'crystal-hollow', 'ember-forge', 'wardens-crypt', 'throne-of-ash'];
export const OPEN_LEVELS = new Set(OPEN_ORDER);

/** True when the gate list shows this level as open (the first level is always open). */
export function isLevelOpen(key, cleared = []) {
  const i = OPEN_ORDER.indexOf(key);
  if (i < 0) return false;
  if (i === 0) return true;
  return cleared.includes(OPEN_ORDER[i - 1]);
}

/** True when Enter on the gate list can start this level now. */
export function canEnterLevel(key, cleared = []) {
  return OPEN_LEVELS.has(key) && isLevelOpen(key, cleared);
}
