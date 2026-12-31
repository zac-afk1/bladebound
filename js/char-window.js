// Bladebound character and inventory window.
// One window, two tabs: Character (painted portrait + live paper doll) and
// Inventory (worn gear strip + 4x3 grid and item card).
// Gear changes go through inventory.js; this file never writes save data itself.

import { CLASSES, DEFAULT_CLASS } from './classes.js';
import { slotDef, rarityMeta } from './loot.js';
import { MAX_BAG, equipFromBag, salvageFromBag } from './inventory.js';
import { createCharSheet } from './char-sheet.js';
import { createInvGrid } from './inv-grid.js';
import { mountPortrait } from './portrait.js';

const SLOTS = ['weapon', 'armour', 'helm', 'ring'];
const TAB_ALIASES = {
  character: 'char', char: 'char',
  inventory: 'inventory', inv: 'inventory', bag: 'inventory',
};

function normTab(value) {
  return TAB_ALIASES[String(value || '').toLowerCase()] || 'inventory';
}

function safeFocus(node) {
  if (!node || typeof node.focus !== 'function') return;
  try { node.focus({ preventScroll: true }); } catch (err) { /* focus is optional */ }
}

/**
 * Create the controller for the one character + inventory window.
 * options:
 *   root       the #char-window element
 *   bagButton  the real HUD bag button (it moves into the title bar while open)
 *   onClose    called when X (or another in-window close control) is pressed
 *   onChange   called after equip or salvage has changed state
 */
export function createCharWindow(options = {}) {
  const root = options.root;
  if (!root) throw new Error('createCharWindow: root element is required');
  const bagButton = options.bagButton || null;
  const onClose = typeof options.onClose === 'function' ? options.onClose : null;
  const onChange = typeof options.onChange === 'function' ? options.onChange : null;

  const byId = (id) => root.querySelector(`#${id}`);
  const els = {
    title: byId('cw-title'),
    className: byId('cw-class'),
    level: byId('cw-level'),
    gold: byId('cw-gold'),
    bagCount: byId('cw-bag-count'),
    close: byId('cw-close'),
    actions: root.querySelector('.cw-actions'),
    tabs: Array.from(root.querySelectorAll('[data-cw-tab]')),
    tabList: root.querySelector('.cw-tabs'),
    panelChar: byId('cw-panel-char'),
    panelInv: byId('cw-panel-inv'),
    sheetMount: byId('cw-sheet-mount'),
    invMount: byId('cw-inv-mount'),
    worn: byId('cw-worn'),
  };

  const tabButtons = {
    char: els.tabs.find((btn) => btn.getAttribute('data-cw-tab') === 'char') || null,
    inventory: els.tabs.find((btn) => btn.getAttribute('data-cw-tab') === 'inventory') || null,
  };

  let isOpen = false;
  let sheet = null;
  let grid = null;
  let portrait = null;
  let piecesMounted = false;
  let state = null;
  let player = null;
  let tab = 'inventory';
  let selectedBag = null;
  let selectedSlot = null;
  let bagHome = null;
  let bagLabel = 'Open bag';

  function classInfo() {
    if (player && CLASSES[player.classId]) return CLASSES[player.classId];
    if (state && CLASSES[state.class]) return CLASSES[state.class];
    return CLASSES[DEFAULT_CLASS] || { id: DEFAULT_CLASS, name: 'Warrior' };
  }

  function bagItems() {
    return state && Array.isArray(state.bag) ? state.bag : [];
  }

  function equippedFor(slot) {
    const eq = state && state.equipped && typeof state.equipped === 'object' ? state.equipped : null;
    const item = eq ? eq[slot] : null;
    return item && typeof item === 'object' ? item : null;
  }

  function afterRemoval(index) {
    const len = bagItems().length;
    if (!len) return null;
    return Math.min(Math.max(0, index), len - 1);
  }

  // ------------------------------------------------------------ pieces

  function mountPieces() {
    if (piecesMounted) return;
    piecesMounted = true;

    // Character sheet + its painted portrait.
    try {
      sheet = createCharSheet(els.sheetMount, {
        onPick(pick) {
          if (!isOpen) return;
          selectedSlot = pick && SLOTS.includes(pick.slot) ? pick.slot : null;
          if (sheet) sheet.setSelected(selectedSlot);
        },
      });
      const frame = els.sheetMount.querySelector('.cs-portrait');
      if (frame) {
        const host = document.createElement('div');
        host.className = 'cw-portrait-host';
        const crest = frame.querySelector('.cs-crest');
        if (crest) crest.replaceWith(host); else frame.replaceChildren(host);
        portrait = mountPortrait(host, classInfo().id, 72);
      }
    } catch (err) {
      console.error('[char-window] character sheet failed to mount:', err);
      sheet = null;
      portrait = null;
    }

    // Inventory grid + item card.
    try {
      grid = createInvGrid(els.invMount, {
        onEquip(item, index) { equipBagItem(index); },
        onSalvage(item, index) { salvageBagItem(index); },
        onSelect(item, index) { if (isOpen) selectedBag = index; },
      });
    } catch (err) {
      console.error('[char-window] inventory grid failed to mount:', err);
      grid = null;
    }
  }

  function destroyPieces() {
    if (!piecesMounted) return;
    piecesMounted = false;
    try { if (portrait && typeof portrait.destroy === 'function') portrait.destroy(); } catch (err) { /* ignore */ }
    portrait = null;
    try { if (sheet && typeof sheet.destroy === 'function') sheet.destroy(); } catch (err) { /* ignore */ }
    sheet = null;
    try { if (grid && typeof grid.destroy === 'function') grid.destroy(); } catch (err) { /* ignore */ }
    grid = null;
    if (els.invMount) els.invMount.replaceChildren();
    if (els.sheetMount) els.sheetMount.replaceChildren();
  }

  // ------------------------------------------------------------ the real bag button

  function moveBagButton() {
    if (!bagButton || !els.actions || bagHome) return;
    bagHome = { parent: bagButton.parentNode, next: bagButton.nextSibling };
    bagLabel = bagButton.getAttribute('aria-label') || 'Open bag';
    bagButton.setAttribute('aria-label', 'Close character and inventory');
    if (els.close) els.actions.insertBefore(bagButton, els.close);
    else els.actions.appendChild(bagButton);
  }

  function restoreBagButton() {
    if (!bagButton || !bagHome) return;
    const home = bagHome;
    bagHome = null;
    bagButton.setAttribute('aria-label', bagLabel || 'Open bag');
    if (!home.parent) return;
    if (home.next && home.next.parentNode === home.parent) home.parent.insertBefore(bagButton, home.next);
    else home.parent.appendChild(bagButton);
  }

  // ------------------------------------------------------------ painting

  function paintHeader() {
    const cls = classInfo();
    const level = state && Number.isFinite(Number(state.level)) ? Math.max(1, Math.round(Number(state.level))) : 1;
    const gold = state && Number.isFinite(Number(state.gold)) ? Math.max(0, Math.round(Number(state.gold))) : 0;
    if (els.title) els.title.textContent = 'The Wanderer';
    if (els.className) els.className.textContent = cls && cls.name ? String(cls.name) : cls.id;
    if (els.level) els.level.textContent = `Level ${level}`;
    if (els.gold) els.gold.textContent = String(gold);
    if (els.bagCount) els.bagCount.textContent = `${bagItems().length} / ${MAX_BAG}`;
  }

  function paintWorn() {
    if (!els.worn) return;
    els.worn.replaceChildren();
    for (const slot of SLOTS) {
      const item = equippedFor(slot);
      const def = slotDef(slot);
      const meta = item ? rarityMeta(item.rarity) : null;
      const chip = document.createElement('div');
      chip.className = `cw-worn-slot${item ? '' : ' is-empty'}`;
      chip.setAttribute('data-slot', slot);
      if (meta && meta.color) chip.style.setProperty('--rarity', meta.color);
      const label = document.createElement('span');
      label.className = 'cw-worn-label';
      label.textContent = def && def.label ? def.label : slot;
      const name = document.createElement('strong');
      name.className = 'cw-worn-name';
      name.textContent = item && item.name ? String(item.name) : 'Empty';
      chip.append(label, name);
      els.worn.appendChild(chip);
    }
  }

  function updateTabs() {
    for (const key of Object.keys(tabButtons)) {
      const btn = tabButtons[key];
      if (!btn) continue;
      const on = key === tab;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
      btn.tabIndex = on ? 0 : -1;
    }
    if (els.panelChar) els.panelChar.hidden = tab !== 'char';
    if (els.panelInv) els.panelInv.hidden = tab !== 'inventory';
  }

  function focusGrid() {
    if (tab !== 'inventory' || !els.invMount) return;
    const node = els.invMount.querySelector('.invg-root');
    safeFocus(node);
  }

  function focusTab() {
    safeFocus(tabButtons[tab]);
  }

  function render(opts = {}) {
    if (!isOpen) return;
    const bag = bagItems();
    if (selectedBag !== null && (selectedBag < 0 || selectedBag >= bag.length || !bag[selectedBag])) selectedBag = null;
    if (tab === 'inventory' && selectedBag === null && bag.length) selectedBag = 0;

    paintHeader();
    paintWorn();
    if (sheet) {
      sheet.render({ state, player });
      sheet.setSelected(selectedSlot);
    }
    if (portrait) {
      try { portrait.setClass(classInfo().id); } catch (err) { /* portrait keeps the last class */ }
    }
    if (grid) grid.render({ state, player, selected: selectedBag });
    updateTabs();
    if (opts.focusGrid) focusGrid();
  }

  // ------------------------------------------------------------ equip / salvage

  function notifyChange(kind, result) {
    if (!onChange) return;
    try { onChange({ kind, result, state, player }); } catch (err) {
      console.error('[char-window] change handler failed:', err);
    }
  }

  function equipBagItem(index) {
    if (!isOpen || !state || !player) return;
    const res = equipFromBag(state, index);
    if (!res) return;
    try { if (typeof player.recalcStats === 'function') player.recalcStats(true); } catch (err) {
      console.error('[char-window] stat refresh failed:', err);
    }
    // The old worn piece is now in the same bag slot; otherwise the item left the bag.
    selectedBag = res.old ? index : afterRemoval(index);
    render({ focusGrid: true });
    notifyChange('equip', res);
  }

  function salvageBagItem(index) {
    if (!isOpen || !state) return;
    const res = salvageFromBag(state, index);
    if (!res) return;
    selectedBag = afterRemoval(index);
    render({ focusGrid: true });
    notifyChange('salvage', res);
  }

  // ------------------------------------------------------------ open / close / tabs

  function setTab(nextTab, opts = {}) {
    const next = normTab(nextTab);
    const changed = next !== tab;
    tab = next;
    if (tab === 'inventory') {
      const bag = bagItems();
      if (selectedBag === null || selectedBag < 0 || selectedBag >= bag.length || !bag[selectedBag]) {
        selectedBag = bag.length ? 0 : null;
      }
    }
    if (isOpen) {
      render();
      if (tab === 'inventory') {
        if (opts.focusGrid !== false) focusGrid();
      } else if (opts.focusTab) {
        focusTab();
      }
    }
    return changed;
  }

  function open(nextPlayer, nextState, opts = {}) {
    if (!nextPlayer || !nextState) return false;
    player = nextPlayer;
    state = nextState;
    const requested = opts && opts.tab ? normTab(opts.tab) : null;

    if (!isOpen) {
      const bag = bagItems();
      selectedBag = bag.length ? 0 : null;
      selectedSlot = null;
      tab = requested || 'inventory';
      moveBagButton();
      isOpen = true;
      root.classList.remove('is-hidden');
      root.setAttribute('aria-hidden', 'false');
    } else if (requested) {
      tab = requested;
    }

    mountPieces();
    if (tab === 'inventory') {
      const bag = bagItems();
      if (selectedBag === null || selectedBag < 0 || selectedBag >= bag.length || !bag[selectedBag]) {
        selectedBag = bag.length ? 0 : null;
      }
    }
    render();
    if (tab === 'inventory') focusGrid(); else focusTab();
    return true;
  }

  function close() {
    if (!isOpen) {
      restoreBagButton();
      return;
    }
    isOpen = false;
    root.classList.add('is-hidden');
    root.setAttribute('aria-hidden', 'true');
    destroyPieces();
    restoreBagButton();
    selectedBag = null;
    selectedSlot = null;
    tab = 'inventory';
    state = null;
    player = null;
  }

  function requestClose() {
    if (onClose) onClose();
    else close();
  }

  function refresh() {
    if (isOpen) render();
  }

  // ------------------------------------------------------------ events

  function onCloseClick() { requestClose(); }

  function onTabClick(event) {
    if (!isOpen) return;
    const btn = event.target && event.target.closest ? event.target.closest('[data-cw-tab]') : null;
    if (!btn || !root.contains(btn)) return;
    const next = normTab(btn.getAttribute('data-cw-tab'));
    setTab(next, { focusGrid: next === 'inventory' });
  }

  function onTabListKeyDown(event) {
    if (!isOpen) return;
    const target = event.target;
    if (target !== tabButtons.char && target !== tabButtons.inventory) return;
    let next = null;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      next = tab === 'char' ? 'inventory' : 'char';
    } else if (event.key === 'Home') {
      next = 'char';
    } else if (event.key === 'End') {
      next = 'inventory';
    }
    if (!next) return;
    event.preventDefault();
    event.stopPropagation();
    setTab(next, { focusTab: true });
  }

  function onWindowKeyDown(event) {
    if (!isOpen || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
    const target = event.target;
    const tag = target && target.tagName ? target.tagName.toLowerCase() : '';
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || (target && target.isContentEditable)) return;
    let next = null;
    if (event.code === 'Digit1' || event.code === 'Numpad1') next = 'char';
    else if (event.code === 'Digit2' || event.code === 'Numpad2') next = 'inventory';
    if (!next) return;
    event.preventDefault();
    setTab(next, next === 'char' ? { focusTab: true } : { focusGrid: true });
  }

  if (els.close) els.close.addEventListener('click', onCloseClick);
  if (els.tabList) {
    els.tabList.addEventListener('click', onTabClick);
    els.tabList.addEventListener('keydown', onTabListKeyDown);
  }
  window.addEventListener('keydown', onWindowKeyDown);
  root.classList.add('is-hidden');
  root.setAttribute('aria-hidden', 'true');

  function destroy() {
    window.removeEventListener('keydown', onWindowKeyDown);
    if (els.close) els.close.removeEventListener('click', onCloseClick);
    if (els.tabList) {
      els.tabList.removeEventListener('click', onTabClick);
      els.tabList.removeEventListener('keydown', onTabListKeyDown);
    }
    close();
  }

  return {
    el: root,
    open,
    close,
    refresh,
    render,
    setTab,
    isOpen: () => isOpen,
    getTab: () => tab,
    getSelected: () => selectedBag,
    destroy,
  };
}

export default createCharWindow;
