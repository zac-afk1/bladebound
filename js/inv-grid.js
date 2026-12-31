// Bladebound UI piece: inventory grid (4 x 3 sockets) + item card.
// One script to mount it; it injects its own stylesheet (css/inv-grid.css).
//
//   const inv = createInvGrid(mountEl, { onEquip, onSalvage, onSelect });
//   inv.render({ state, player, selected });
//   inv.select(i);
//   inv.destroy();
//
// This module never changes the save. It only calls the callbacks.

import {
  RARITIES, SLOTS, STAT_DEFS, rarityMeta, slotDef, statText, compareGear, salvageValue,
} from './loot.js';
import { getGearThumb } from './gear-models.js';

const CSS_ID = 'inv-grid-css';
const CSS_HREF = './css/inv-grid.css';
const COLS = 4;
const ROWS = 3;
const COUNT = COLS * ROWS;
const SALVAGE_ARM_MS = 2800;
const DOUBLE_TAP_MS = 450;

// Border colour per rarity: common grey, uncommon green, rare blue, epic purple.
const RARITY_EDGE = { common: '#9aa5b8', uncommon: '#5fe085', rare: '#58a8ff', epic: '#cb7bff' };

// Small code-drawn icons (no image files).
const ICONS = {
  weapon: '<path d="M19.5 4.5v3.2L9 18l-3-3L16.5 4.5z" fill="currentColor" stroke="none"/><path d="M4.2 13.6l6.2 6.2"/><path d="M6 18.2L3.4 20.8"/>',
  armour: '<path d="M8.4 3.2L3.6 5.4l1.1 5.4 2.1-1V20.8h10.4V9.8l2.1 1 1.1-5.4-4.8-2.2-1.9 2H10.3z" fill="currentColor" stroke="none"/>',
  helm: '<path d="M4.4 13a7.6 7.6 0 0115.2 0v7.8h-3.6v-5.6h-2.1v5.6H9.9v-5.6H7.9v5.6H4.4z" fill="currentColor" stroke="none"/>',
  ring: '<path d="M8.4 7.6L12 3.4l3.6 4.2L12 11.2z" fill="currentColor" stroke="none"/><circle cx="12" cy="15.2" r="5.4"/>',
  coin: '<circle cx="12" cy="12" r="8.6"/><circle cx="12" cy="12" r="4.6"/>',
  caretUp: '<path d="M5.2 15.6L12 7.8l6.8 7.8z" fill="currentColor" stroke="none"/>',
  diamond: '<path d="M12 3.2l8.8 8.8-8.8 8.8L3.2 12z"/>',
  spark: '<path d="M12 3.5l2 6.5 6.5 2-6.5 2-2 6.5-2-6.5L3.5 12l6.5-2z" fill="currentColor" stroke="none"/>',
};

function icon(name) {
  const body = ICONS[name] || ICONS.diamond;
  return `<svg class="invg-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
}

function esc(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

function injectCss() {
  if (typeof document === 'undefined' || !document.head) return;
  if (document.getElementById(CSS_ID)) return;
  const link = document.createElement('link');
  link.id = CSS_ID;
  link.rel = 'stylesheet';
  link.href = CSS_HREF;
  document.head.appendChild(link);
}

injectCss();

/** Read the stats of an item safely. Missing stats give an empty array. */
function readStats(item) {
  if (!item || !Array.isArray(item.stats)) return [];
  const out = [];
  for (const entry of item.stats) {
    if (!entry || typeof entry !== 'object') continue;
    const value = Number(entry.value);
    if (!Number.isFinite(value)) continue;
    const key = String(entry.key || '');
    if (!key) continue;
    let text;
    try { text = statText(key, value); } catch (e) { text = `${key} +${value}`; }
    out.push({ key, value, text });
  }
  return out;
}

/**
 * Mount the inventory grid and its item card inside `mountEl`.
 * `mountEl` must have a height (CSS height or flex-grow), because the panel fills it.
 */
export function createInvGrid(mountEl, options = {}) {
  if (!mountEl || typeof mountEl.appendChild !== 'function') {
    throw new Error('createInvGrid: mountEl must be a DOM element');
  }
  const cbs = options && typeof options === 'object' ? options : {};

  let state = null;
  let player = null;
  let selectedIndex = null; // bag index, or null
  let cursor = 0; // socket 0 .. COUNT-1
  let armed = null; // { index, item, timer }
  let lastTap = { index: -1, time: 0 };
  let destroyed = false;
  const timers = new Set();

  // ------------------------------------------------------------ DOM shell
  const root = document.createElement('div');
  root.className = 'invg-root';
  root.dataset.layout = 'stack';
  root.tabIndex = 0;
  root.setAttribute('role', 'group');
  root.setAttribute('aria-label', 'Inventory grid. Arrow keys move, Enter equips, Delete salvages.');

  const shell = document.createElement('div');
  shell.className = 'invg-shell';

  const gridWrap = document.createElement('div');
  gridWrap.className = 'invg-gridwrap';

  const gridEl = document.createElement('div');
  gridEl.className = 'invg-grid';
  gridEl.setAttribute('role', 'group');
  gridEl.setAttribute('aria-label', 'Bag sockets');

  const cardEl = document.createElement('div');
  cardEl.className = 'invg-card';
  cardEl.setAttribute('aria-live', 'polite');

  gridWrap.appendChild(gridEl);
  shell.appendChild(gridWrap);
  shell.appendChild(cardEl);
  root.appendChild(shell);

  const sockets = [];
  for (let i = 0; i < COUNT; i++) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'invg-sock is-empty';
    b.dataset.index = String(i);
    b.addEventListener('click', (ev) => onSocketClick(i, ev));
    gridEl.appendChild(b);
    sockets.push(b);
  }
  mountEl.appendChild(root);

  // ------------------------------------------------------------ helpers
  function bagItems() {
    return state && Array.isArray(state.bag) ? state.bag : [];
  }

  function itemAt(index) {
    if (typeof index !== 'number' || !Number.isInteger(index) || index < 0) return null;
    const bag = bagItems();
    if (index >= bag.length) return null;
    const item = bag[index];
    return item && typeof item === 'object' ? item : null;
  }

  function wornFor(item) {
    if (!item || !SLOTS.includes(item.slot)) return null;
    const eq = state && state.equipped;
    const worn = eq && typeof eq === 'object' ? eq[item.slot] : null;
    return worn && typeof worn === 'object' ? worn : null;
  }

  function safeCompare(item, worn) {
    if (!worn) return 1;
    try {
      const c = compareGear(item, worn);
      return Number.isFinite(c) ? c : 0;
    } catch (e) { return 0; }
  }

  function safeSalvage(item) {
    try {
      const v = salvageValue(item);
      return Number.isFinite(v) ? v : 1;
    } catch (e) { return 1; }
  }

  function isArmed(item, index) {
    return !!(armed && armed.index === index && armed.item === item && itemAt(index) === item);
  }

  function disarm() {
    if (!armed) return;
    clearTimeout(armed.timer);
    timers.delete(armed.timer);
    armed = null;
  }

  function arm(index) {
    const item = itemAt(index);
    if (!item) return;
    disarm();
    const timer = setTimeout(() => {
      timers.delete(timer);
      if (armed && armed.index === index) {
        armed = null;
        paintCard();
      }
    }, SALVAGE_ARM_MS);
    timers.add(timer);
    armed = { index, item, timer };
    paintCard();
    // Keyboard path: move focus to the confirm button so Enter confirms.
    const again = cardEl.querySelector('.invg-salvage');
    if (again && typeof again.focus === 'function') {
      try { again.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
    }
  }

  function fire(name, item, index) {
    const fn = cbs[name];
    if (typeof fn !== 'function') return false;
    try {
      fn(item, index);
      return true;
    } catch (err) {
      if (typeof console !== 'undefined' && console.error) console.error(`[inv-grid] ${name} callback failed:`, err);
      return false;
    }
  }

  function equip(index) {
    const item = itemAt(index);
    if (!item || !SLOTS.includes(item.slot)) return;
    disarm();
    fire('onEquip', item, index);
    paintCard();
  }

  function salvage(index) {
    const item = itemAt(index);
    if (!item) return;
    disarm();
    fire('onSalvage', item, index);
    paintCard();
  }

  // ------------------------------------------------------------ thumbnails
  function loadThumb(item, art) {
    let done = false;
    const apply = (url) => {
      if (destroyed || done || !url || !art.isConnected) return;
      done = true;
      const img = document.createElement('img');
      img.className = 'invg-thumb';
      img.alt = '';
      img.decoding = 'async';
      img.draggable = false;
      img.src = url;
      art.replaceChildren(img);
      art.classList.add('has-thumb');
    };
    try {
      if (typeof getGearThumb !== 'function') return;
      const ready = getGearThumb(item, null, apply);
      if (ready) apply(ready);
    } catch (e) { /* keep the drawn slot icon */ }
  }

  // ------------------------------------------------------------ grid paint
  function fillGrid() {
    for (let i = 0; i < COUNT; i++) {
      const b = sockets[i];
      const item = itemAt(i);
      b.replaceChildren();
      b.classList.toggle('is-empty', !item);
      b.classList.toggle('is-filled', !!item);
      if (!item) {
        b.removeAttribute('data-rarity');
        delete b.dataset.itemId;
        b.style.removeProperty('--rar');
        b.setAttribute('aria-label', `Empty socket ${i + 1}`);
        continue;
      }
      const rarity = RARITIES[item.rarity] ? item.rarity : 'common';
      const slotKey = SLOTS.includes(item.slot) ? item.slot : 'weapon';
      const rmeta = rarityMeta(rarity);
      const sdef = slotDef(item.slot);
      const name = typeof item.name === 'string' && item.name ? item.name : 'Unknown Relic';
      const worn = wornFor(item);

      b.dataset.rarity = rarity;
      b.dataset.itemId = String(item.id || '');
      b.style.setProperty('--rar', RARITY_EDGE[rarity] || RARITY_EDGE.common);
      b.setAttribute(
        'aria-label',
        `${name}, ${rmeta.label} ${sdef.label}${safeCompare(item, worn) > 0 ? ', better than equipped' : ''}`,
      );

      const art = document.createElement('span');
      art.className = 'invg-sock-art';
      art.innerHTML = icon(slotKey);
      b.appendChild(art);
      loadThumb(item, art);

      const badge = document.createElement('span');
      badge.className = 'invg-sock-badge';
      badge.setAttribute('aria-hidden', 'true');
      badge.innerHTML = icon(slotKey);
      b.appendChild(badge);

      if (safeCompare(item, worn) > 0) {
        const up = document.createElement('span');
        up.className = 'invg-sock-up';
        up.setAttribute('aria-hidden', 'true');
        up.title = 'Better than equipped';
        up.innerHTML = icon('caretUp');
        b.appendChild(up);
      }
    }
  }

  function paintSelection() {
    for (let i = 0; i < COUNT; i++) {
      const b = sockets[i];
      const sel = selectedIndex !== null && i === selectedIndex && !!itemAt(i);
      b.classList.toggle('is-selected', sel);
      b.classList.toggle('is-cursor', i === cursor);
      b.setAttribute('aria-pressed', sel ? 'true' : 'false');
    }
  }

  // ------------------------------------------------------------ item card
  function paintCard() {
    const bag = bagItems();
    const item = itemAt(selectedIndex);

    if (!item) {
      cardEl.innerHTML = `<div class="invg-empty">
        <span class="invg-empty-mark" aria-hidden="true">${icon('diamond')}</span>
        <div class="invg-empty-title">${bag.length ? 'No item selected' : 'Empty'}</div>
        <p class="invg-empty-text">${bag.length ? 'Tap a socket to view its item.' : 'Your satchel has no items.'}</p>
      </div>`;
      return;
    }

    const rarity = RARITIES[item.rarity] ? item.rarity : 'common';
    const rmeta = rarityMeta(rarity);
    const sdef = slotDef(item.slot);
    const slotKey = SLOTS.includes(item.slot) ? item.slot : 'weapon';
    const edge = RARITY_EDGE[rarity] || RARITY_EDGE.common;
    // Name in its rarity colour (common is bright bone white, not brick grey).
    const nameColor = rarity === 'common' ? '#f0f3f8' : (rmeta.color || '#f0f3f8');
    const name = typeof item.name === 'string' && item.name ? item.name : 'Unknown Relic';
    const worn = wornFor(item);
    const stats = readStats(item);
    const wornStats = readStats(worn);
    const cmp = safeCompare(item, worn);
    const gold = safeSalvage(item);
    const armedNow = isArmed(item, selectedIndex);
    const canEquip = SLOTS.includes(item.slot);

    // Stat rows: own stats first, then worn stats that the item does not have.
    const keys = [];
    for (const s of stats) if (!keys.includes(s.key)) keys.push(s.key);
    for (const s of wornStats) if (!keys.includes(s.key)) keys.push(s.key);
    const rows = keys.map((key) => {
      const def = STAT_DEFS[key] || { label: key, pct: false };
      const own = stats.find((s) => s.key === key) || null;
      const other = wornStats.find((s) => s.key === key) || null;
      const ownText = own ? own.text : statText(key, 0).replace(/\+0%?$/, '\u2014');
      let delta = '';
      if (worn) {
        const d = (own ? own.value : 0) - (other ? other.value : 0);
        const unit = def.pct ? '%' : '';
        const cls = d > 0 ? 'up' : d < 0 ? 'down' : 'even';
        const text = d > 0 ? `+${d}${unit}` : d < 0 ? `\u2212${Math.abs(d)}${unit}` : `\u00b10${unit}`;
        delta = `<span class="invg-delta ${cls}">${esc(text)}</span>`;
      }
      return `<div class="invg-stat"><span class="invg-stat-main">${esc(ownText)}</span>${delta}</div>`;
    }).join('');

    let verdictClass = 'even';
    let verdictText = 'Same power as equipped';
    if (!worn) {
      verdictClass = 'up';
      verdictText = 'Slot is empty';
    } else if (cmp > 0) {
      verdictClass = 'up';
      verdictText = 'Stronger than equipped';
    } else if (cmp < 0) {
      verdictClass = 'down';
      verdictText = 'Weaker than equipped';
    }

    const hint = armedNow
      ? `Tap confirm to salvage for ${gold} gold. Tap another socket to cancel.`
      : 'Double-tap the socket or press Delete to salvage.';

    cardEl.innerHTML = `
      <div class="invg-head">
        <span class="invg-head-art" style="--rar:${edge}" aria-hidden="true">${icon(slotKey)}</span>
        <div class="invg-head-text">
          <div class="invg-name" style="color:${nameColor}">${esc(name)}</div>
          <div class="invg-sub">${esc(sdef.label)} <span class="invg-dot">\u00b7</span> <span style="color:${esc(rmeta.color || '#e9edf4')}">${esc(rmeta.label)}</span></div>
        </div>
      </div>
      <div class="invg-verdict ${verdictClass}">${verdictText}</div>
      <div class="invg-stats">${stats.length ? '' : '<div class="invg-nostat">No bonuses on this item.</div>'}${rows}</div>
      <div class="invg-gold">${icon('coin')}<span>Salvage value</span><strong>+${gold} gold</strong></div>
      <div class="invg-actions">
        <button type="button" class="invg-btn invg-equip" data-act="equip"${canEquip ? '' : ' disabled'}>Equip</button>
        <button type="button" class="invg-btn invg-salvage${armedNow ? ' is-armed' : ''}" data-act="salvage">${armedNow ? `Confirm salvage \u00b7 +${gold} gold` : `Salvage \u00b7 +${gold} gold`}</button>
      </div>
      <div class="invg-hint${armedNow ? ' is-armed' : ''}">${esc(hint)}</div>`;

    const headArt = cardEl.querySelector('.invg-head-art');
    if (headArt) loadThumb(item, headArt);
  }

  // ------------------------------------------------------------ selection moves
  function applySelection(nextIndex, { notify = false, moveCursor = false } = {}) {
    const bag = bagItems();
    let idx = null;
    if (typeof nextIndex === 'number' && Number.isInteger(nextIndex) && nextIndex >= 0 && nextIndex < bag.length && bag[nextIndex]) {
      idx = nextIndex;
    }
    if (idx !== selectedIndex) disarm();
    selectedIndex = idx;
    if (moveCursor) cursor = Math.max(0, Math.min(COUNT - 1, nextIndex));
    else if (idx !== null) cursor = Math.min(COUNT - 1, idx);
    paintSelection();
    paintCard();
    const item = itemAt(idx);
    if (notify && item) fire('onSelect', item, idx);
  }

  function onSocketClick(i, ev) {
    if (destroyed) return;
    const item = itemAt(i);
    if (!item) return;
    // Keyboard-generated click (Enter/Space on a focused socket).
    if (ev && ev.detail === 0) {
      if (selectedIndex !== i) applySelection(i, { notify: true });
      else equip(i);
      return;
    }
    const now = Date.now();
    const isDouble = lastTap.index === i && (now - lastTap.time) <= DOUBLE_TAP_MS && selectedIndex === i;
    if (isDouble) {
      lastTap = { index: -1, time: 0 };
      arm(i);
      return;
    }
    lastTap = { index: i, time: now };
    if (selectedIndex !== i) applySelection(i, { notify: true });
  }

  function onCardClick(ev) {
    if (destroyed) return;
    const target = ev.target && ev.target.closest ? ev.target.closest('button[data-act]') : null;
    if (!target || !cardEl.contains(target) || target.disabled) return;
    const item = itemAt(selectedIndex);
    if (!item) return;
    const act = target.dataset.act;
    if (act === 'equip') {
      equip(selectedIndex);
    } else if (act === 'salvage') {
      if (isArmed(item, selectedIndex)) salvage(selectedIndex);
      else arm(selectedIndex);
    }
  }

  function onKeyDown(ev) {
    if (destroyed) return;
    const target = ev.target;
    const inGrid = target === root || target === gridEl || sockets.includes(target);
    if (!inGrid) return;
    let handled = true;
    switch (ev.key) {
      case 'ArrowLeft': applySelection(cursor - 1, { notify: true, moveCursor: true }); break;
      case 'ArrowRight': applySelection(cursor + 1, { notify: true, moveCursor: true }); break;
      case 'ArrowUp': applySelection(cursor - COLS, { notify: true, moveCursor: true }); break;
      case 'ArrowDown': applySelection(cursor + COLS, { notify: true, moveCursor: true }); break;
      case 'Home': applySelection(cursor - (cursor % COLS), { notify: true, moveCursor: true }); break;
      case 'End': applySelection(cursor - (cursor % COLS) + COLS - 1, { notify: true, moveCursor: true }); break;
      case 'Enter':
      case ' ': {
        const item = itemAt(selectedIndex);
        if (item) equip(selectedIndex);
        else handled = false;
        break;
      }
      case 'Delete':
      case 'Backspace': {
        const item = itemAt(selectedIndex);
        if (item) arm(selectedIndex);
        else handled = false;
        break;
      }
      case 'Escape':
        if (armed) { disarm(); paintCard(); } else handled = false;
        break;
      default:
        handled = false;
    }
    if (handled) {
      ev.preventDefault();
      ev.stopPropagation();
    }
  }

  root.addEventListener('keydown', onKeyDown);
  cardEl.addEventListener('click', onCardClick);

  // ------------------------------------------------------------ layout: side by side or stacked
  function updateLayout() {
    if (destroyed) return;
    const w = root.clientWidth;
    const h = root.clientHeight;
    const side = w >= 330 && h >= 330;
    const next = side ? 'side' : 'stack';
    if (root.dataset.layout !== next) root.dataset.layout = next;
    // Stacked and short: cap the grid height so the card keeps room inside the box.
    if (next === 'stack') {
      const gap = 6;
      const shellPad = 14; // 2px border + 5px padding on each side, rounded down
      const maxGridH = Math.max(70, h - shellPad - 96);
      const sock = Math.max(30, Math.floor(Math.min((w - shellPad - gap * 3) / 4, (maxGridH - gap * 2) / 3)));
      gridEl.style.maxWidth = `${sock * COLS + gap * (COLS - 1)}px`;
    } else if (gridEl.style.maxWidth) {
      gridEl.style.maxWidth = '';
    }
  }

  let resizeObserver = null;
  if (typeof ResizeObserver === 'function') {
    resizeObserver = new ResizeObserver(updateLayout);
    resizeObserver.observe(root);
  } else if (typeof window !== 'undefined') {
    window.addEventListener('resize', updateLayout);
  }

  // ------------------------------------------------------------ public API
  function render(opts) {
    if (destroyed) return;
    const next = opts && typeof opts === 'object' ? opts : {};
    state = next.state && typeof next.state === 'object' ? next.state : null;
    player = next.player || null; // class id and level only; optional
    const bag = bagItems();
    let sel = ('selected' in next) ? next.selected : selectedIndex;
    if (typeof sel !== 'number' || !Number.isInteger(sel) || sel < 0 || sel >= bag.length || !bag[sel]) sel = null;
    if (sel !== selectedIndex) disarm();
    selectedIndex = sel;
    if (sel !== null) cursor = Math.min(COUNT - 1, sel);
    lastTap = { index: -1, time: 0 };
    fillGrid();
    paintSelection();
    paintCard();
    updateLayout();
  }

  function select(i) {
    if (destroyed) return;
    const bag = bagItems();
    const valid = typeof i === 'number' && Number.isInteger(i) && i >= 0 && i < bag.length && !!bag[i];
    if (valid) {
      applySelection(i);
      return;
    }
    if (typeof i === 'number' && Number.isFinite(i)) {
      cursor = Math.max(0, Math.min(COUNT - 1, Math.floor(i)));
    }
    applySelection(null);
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    disarm();
    for (const t of timers) clearTimeout(t);
    timers.clear();
    root.removeEventListener('keydown', onKeyDown);
    cardEl.removeEventListener('click', onCardClick);
    if (resizeObserver) resizeObserver.disconnect();
    else if (typeof window !== 'undefined') window.removeEventListener('resize', updateLayout);
    resizeObserver = null;
    for (const b of sockets) b.replaceChildren();
    if (root.parentNode) root.parentNode.removeChild(root);
  }

  render({ state: null, selected: null });

  return { render, select, destroy };
}

export default createInvGrid;
