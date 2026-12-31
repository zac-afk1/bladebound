// Bladebound UI: DOM screen switches, HUD updates, the bag + character screen, toasts and floating numbers.
// This file never touches combat rules; main.js passes state and callbacks in.
// Gear rules (slots, compare, salvage, save bridge) live in inventory.js and loot.js.

import { gearStats, statText, slotDef, SLOTS, SLOT_DEFS, RARITIES, rarityMeta, compareGear, salvageValue } from './loot.js';
import { MAX_BAG, ensureState, invFp, readInventory, restoreInventory, writeInventory, salvageFromBag, equipFromBag } from './inventory.js';
import { xpNeeded } from './player.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

const EXTRA_ICONS = {
  helm: '<path d="M5 13a7 7 0 0 1 14 0v3l-3 1.2V20h-8v-2.8L5 16v-3Z"/><path d="M12 6.5V13M9 20v-2M15 20v-2"/>',
  ring: '<circle cx="12" cy="15" r="5.5"/><path d="m9.2 9.4 2.8-5 2.8 5"/>',
  up: '<path d="m6 14.5 6-6.5 6 6.5"/>',
  down: '<path d="m6 9.5 6 6.5 6-6.5"/>',
};

function el(id) { return document.getElementById(id); }

function h(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function makeIcon(name) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS(SVG_NS, 'use');
  use.setAttribute('href', `#i-${name}`);
  svg.appendChild(use);
  return svg;
}

function setVisible(node, visible) {
  if (!node) return;
  node.classList.toggle('is-hidden', !visible);
  node.setAttribute('aria-hidden', visible ? 'false' : 'true');
}

function pct(value, max) {
  return Math.min(100, Math.max(0, (value / Math.max(1, max)) * 100)).toFixed(1);
}

function attachAssets() {
  if (!document.getElementById('bag-css')) {
    const link = document.createElement('link');
    link.id = 'bag-css';
    link.rel = 'stylesheet';
    link.href = './css/bag.css';
    document.head.appendChild(link);
  }
  const defs = document.querySelector('.svg-defs defs');
  if (defs) {
    for (const [name, paths] of Object.entries(EXTRA_ICONS)) {
      if (document.getElementById(`i-${name}`)) continue;
      const symbol = document.createElementNS(SVG_NS, 'symbol');
      symbol.setAttribute('id', `i-${name}`);
      symbol.setAttribute('viewBox', '0 0 24 24');
      symbol.innerHTML = paths;
      defs.appendChild(symbol);
    }
  }
}

const BAG_MARKUP = `
  <header class="inv-head">
    <div class="inv-title">
      <span class="eyebrow">Inventory</span>
      <h2 id="bag-title">Bag</h2>
    </div>
    <button id="bag-close" type="button" class="icon-btn" aria-label="Close bag">
      <svg class="icon" aria-hidden="true"><use href="#i-close"></use></svg>
    </button>
  </header>
  <div class="inv-tabs" role="tablist" aria-label="Bag and hero">
    <button id="inv-tab-bag" type="button" class="inv-tab is-active" role="tab" aria-selected="true" data-tab="bag">Bag <span id="bag-tab-count" class="inv-tab-count">0 / 8</span></button>
    <button id="inv-tab-hero" type="button" class="inv-tab" role="tab" aria-selected="false" data-tab="hero">Hero</button>
  </div>
  <div id="inv-body" class="inv-body">
    <div class="inv-panel" data-panel="bag">
      <div class="inv-cols">
        <section class="inv-slots">
          <h3>Worn gear</h3>
          <div id="equipped-list" class="inv-slot-grid"></div>
        </section>
        <section class="inv-bagpane">
          <h3>Satchel <span id="bag-panel-count" class="bag-panel-count">0 / 8</span></h3>
          <div id="bag-full" class="bag-full" hidden>Satchel is full. Equip or salvage an item.</div>
          <div id="bag-list" class="bag-list"></div>
          <div id="item-detail" class="item-detail" hidden></div>
        </section>
      </div>
    </div>
    <div class="inv-panel" data-panel="hero" hidden>
      <div id="hero-panel" class="hero-panel"></div>
    </div>
  </div>`;

export class UI {
  constructor() {
    attachAssets();

    const satchel = document.querySelector('#bag-screen .satchel');
    if (satchel) {
      satchel.classList.add('inv-satchel');
      satchel.innerHTML = BAG_MARKUP;
    }

    this.buttons = {
      newGame: el('btn-new'), continueGame: el('btn-continue'),
      resume: el('btn-resume'), startOver: el('btn-start-over'), retry: el('btn-retry'),
      keepPlaying: el('btn-keep-playing'), victoryNew: el('btn-victory-new'),
      bag: el('bag-btn'), bagClose: el('bag-close'), pause: el('pause-btn'),
      attack: el('attack-btn'), dodge: el('dodge-btn'), joystick: el('joystick'),
      joystickKnob: el('joystick-knob'), confirmOk: el('confirm-ok'), confirmCancel: el('confirm-cancel'),
    };
    this.screens = {
      title: el('title-screen'), hud: el('hud'), pause: el('pause-screen'),
      death: el('death-screen'), victory: el('victory-screen'),
      bag: el('bag-screen'), confirm: el('confirm-screen'),
    };
    this.els = {
      level: el('level-value'), hpText: el('hp-text'), hpFill: el('hp-fill'), xpFill: el('xp-fill'),
      hpMeter: document.querySelector('.hp-meter'), xpMeter: document.querySelector('.xp-meter'),
      gold: el('gold-value'), bagCount: el('bag-count'), roomKicker: el('room-kicker'),
      roomName: el('room-name'), objective: el('objective'),
      bossBar: el('boss-bar'), bossName: el('boss-name'), bossHpText: el('boss-hp-text'), bossFill: el('boss-fill'),
      toastStack: el('toast-stack'), floatLayer: el('float-layer'),
      hitVignette: el('hit-vignette'), lowHpVignette: el('low-hp-vignette'),
      roomBanner: el('room-banner'), roomBannerKicker: el('room-banner-kicker'), roomBannerTitle: el('room-banner-title'),
      levelupBanner: el('levelup-banner'), levelupLevel: el('levelup-level'),
      equippedList: el('equipped-list'), bagList: el('bag-list'), bagPanelCount: el('bag-panel-count'),
      bagTabCount: el('bag-tab-count'), bagFull: el('bag-full'), itemDetail: el('item-detail'),
      heroPanel: el('hero-panel'), invBody: el('inv-body'), invTabs: document.querySelector('.inv-tabs'),
      invPanels: Array.from(document.querySelectorAll('#bag-screen .inv-panel')),
      pauseSummary: el('pause-summary'), deathSummary: el('death-summary'), victorySummary: el('victory-summary'),
      continueMeta: el('continue-meta'), boot: el('boot'), bootText: el('boot-text'),
      confirmTitle: el('confirm-title'), confirmText: el('confirm-text'),
    };

    this._cache = {};
    this._confirmCb = null;
    this._bannerTimer = 0;
    this._levelTimer = 0;
    this._bossShown = false;
    this._dodgeReady = true;
    this._lowHp = false;

    this._state = null;
    this._player = null;
    this._invState = null;
    this._invFp = null;
    this._detail = null;
    this._tab = 'bag';

    /** Set by main: called when the bag is dismissed. */
    this.onBagClose = null;
    /** Set by main: called with a bag index when an item is equipped from the bag. */
    this.onEquipFromBag = null;

    this._bindLocal();
    this._bindBag();
  }

  _bindLocal() {
    document.querySelectorAll('[data-close]').forEach((node) => {
      node.addEventListener('click', () => {
        const which = node.getAttribute('data-close');
        if (which === 'bag' && this.onBagClose) this.onBagClose();
        if (which === 'confirm') this.cancelConfirm();
      });
    });
    this.buttons.confirmOk.addEventListener('click', () => {
      const cb = this._confirmCb;
      this.cancelConfirm();
      if (cb) cb();
    });
    this.buttons.confirmCancel.addEventListener('click', () => this.cancelConfirm());
  }

  _bindBag() {
    if (this.els.invTabs) {
      this.els.invTabs.addEventListener('click', (e) => {
        const tab = e.target.closest('[data-tab]');
        if (tab) this._setTab(tab.getAttribute('data-tab'));
      });
    }
  }

  // ------------------------------------------------------------ boot
  fadeBoot() {
    this.els.boot.classList.add('is-hidden');
    window.setTimeout(() => { this.els.boot.style.display = 'none'; }, 600);
  }

  fatal(message) {
    this.els.boot.style.display = 'flex';
    this.els.boot.classList.remove('is-hidden');
    this.els.boot.classList.add('is-error');
    this.els.bootText.textContent = message;
  }

  // ------------------------------------------------------------ screens
  showTitle(saveState) {
    setVisible(this.screens.title, true);
    setVisible(this.screens.hud, false);
    this.hideAllModals();
    if (saveState) {
      this.buttons.continueGame.classList.remove('is-hidden');
      this.els.continueMeta.textContent = `Lv ${saveState.level} · ${saveState.gold} gold`;
    } else {
      this.buttons.continueGame.classList.add('is-hidden');
      this.els.continueMeta.textContent = '';
    }
  }

  hideTitle() {
    setVisible(this.screens.title, false);
  }

  showHud(visible) {
    setVisible(this.screens.hud, visible);
    this.screens.hud.classList.toggle('is-hidden', !visible);
  }

  hideAllModals() {
    setVisible(this.screens.pause, false);
    setVisible(this.screens.death, false);
    setVisible(this.screens.victory, false);
    setVisible(this.screens.bag, false);
    setVisible(this.screens.confirm, false);
    this._confirmCb = null;
    this._bossShown = false;
  }

  showPause(visible, summary = '') {
    if (visible) {
      this.els.pauseSummary.textContent = summary;
      setVisible(this.screens.pause, true);
      this.buttons.resume.focus({ preventScroll: true });
    } else {
      setVisible(this.screens.pause, false);
    }
  }

  showDeath(visible, summary = '') {
    if (visible) {
      this.els.deathSummary.textContent = summary;
      setVisible(this.screens.death, true);
      this.buttons.retry.focus({ preventScroll: true });
    } else {
      setVisible(this.screens.death, false);
    }
  }

  showVictory(visible, summary = '') {
    if (visible) {
      this.els.victorySummary.textContent = summary;
      setVisible(this.screens.victory, true);
      this.buttons.keepPlaying.focus({ preventScroll: true });
    } else {
      setVisible(this.screens.victory, false);
    }
  }

  // ------------------------------------------------------------ confirm
  showConfirm({ title, text, confirmLabel = 'Confirm', tone = 'danger', onConfirm }) {
    this.els.confirmTitle.textContent = title;
    this.els.confirmText.textContent = text;
    this.buttons.confirmOk.textContent = confirmLabel;
    this.buttons.confirmOk.classList.toggle('btn-danger', tone === 'danger');
    this.buttons.confirmOk.classList.toggle('btn-primary', tone !== 'danger');
    this._confirmCb = onConfirm;
    setVisible(this.screens.confirm, true);
    this.buttons.confirmCancel.focus({ preventScroll: true });
  }

  cancelConfirm() {
    setVisible(this.screens.confirm, false);
    this._confirmCb = null;
  }

  isConfirmOpen() {
    return !this.screens.confirm.classList.contains('is-hidden');
  }

  // ------------------------------------------------------------ bag + character screen
  openBag(player, state) {
    this._player = player;
    this._state = state;
    this._detail = null;
    this._tab = 'bag';
    this.renderBag(player, state);
    setVisible(this.screens.bag, true);
    if (this.els.invBody) this.els.invBody.scrollTop = 0;
    this.buttons.bagClose.focus({ preventScroll: true });
  }

  closeBag() {
    setVisible(this.screens.bag, false);
    this._detail = null;
  }

  isBagOpen() {
    return !this.screens.bag.classList.contains('is-hidden');
  }

  /** Sync the state, mirror it for reload, then redraw the bag and hero panels. */
  renderBag(player, state) {
    if (player) this._player = player;
    if (state) this._state = state;
    if (state) {
      ensureState(state);
      this._syncInventory(state, player, false);
    }
    this._renderTabs();
    this._renderSlots();
    this._renderList();
    this._renderDetail();
    this._renderHero();
  }

  _syncInventory(state, player, hydrate) {
    if (!state) return;
    if (hydrate) {
      const record = readInventory();
      if (record && restoreInventory(state, record)) {
        ensureState(state);
        if (player && player.recalcStats) player.recalcStats(true);
      }
      this._invFp = null;
    }
    const fp = invFp(state);
    if (fp !== this._invFp) {
      this._invFp = fp;
      writeInventory(state);
    }
  }

  _setTab(tab) {
    this._tab = tab === 'hero' ? 'hero' : 'bag';
    this._renderTabs();
    if (this.els.invBody) this.els.invBody.scrollTop = 0;
  }

  _renderTabs() {
    const tabs = this.els.invTabs ? Array.from(this.els.invTabs.querySelectorAll('[data-tab]')) : [];
    for (const tab of tabs) {
      const on = tab.getAttribute('data-tab') === this._tab;
      tab.classList.toggle('is-active', on);
      tab.setAttribute('aria-selected', on ? 'true' : 'false');
    }
    for (const panel of this.els.invPanels) {
      panel.hidden = panel.getAttribute('data-panel') !== this._tab;
    }
  }

  _slotTile(slot, item, source) {
    const def = slotDef(slot);
    const rarity = item ? rarityMeta(item.rarity) : null;
    const tile = document.createElement('button');
    tile.type = 'button';
    tile.className = `inv-slot rarity-${item ? item.rarity : 'empty'}${item ? '' : ' is-empty'}`;
    if (rarity) tile.style.setProperty('--rarity', rarity.color);
    tile.setAttribute('aria-label', item ? `${def.label}: ${item.name}. Tap to see stats.` : `${def.label}: empty slot`);

    const icon = h('span', 'inv-slot-icon');
    icon.appendChild(makeIcon(def.icon));
    const label = h('span', 'inv-slot-label', def.label);
    const name = h('strong', 'inv-slot-name', item ? item.name : 'Empty');
    const hint = h('span', 'inv-slot-hint', item ? statText(gearStats(item)[0].key, gearStats(item)[0].value) : 'Nothing worn');
    tile.append(icon, label, name, hint);

    if (item) {
      tile.addEventListener('click', () => this._openDetail({ source, slot, index: null }));
    } else {
      tile.disabled = true;
    }
    return tile;
  }

  _renderSlots() {
    const list = this.els.equippedList;
    if (!list) return;
    const state = this._state;
    list.replaceChildren();
    for (const slot of SLOTS) {
      list.appendChild(this._slotTile(slot, state ? state.equipped[slot] : null, 'equipped'));
    }
  }

  _compareChip(gear, worn) {
    const cmp = compareGear(gear, worn);
    const chip = h('span', `cmp ${cmp > 0 ? 'is-up' : cmp < 0 ? 'is-down' : 'is-even'}`);
    if (cmp > 0) chip.append(h('span', 'cmp-arrow', '▲'), h('span', 'cmp-word', 'Better'));
    else if (cmp < 0) chip.append(h('span', 'cmp-arrow', '▼'), h('span', 'cmp-word', 'Worse'));
    else chip.append(h('span', 'cmp-arrow', '='), h('span', 'cmp-word', 'Even'));
    return chip;
  }

  _renderList() {
    const list = this.els.bagList;
    const state = this._state;
    if (!list || !state) return;
    const items = state.bag || [];
    list.replaceChildren();

    const count = `${items.length} / ${MAX_BAG}`;
    if (this.els.bagPanelCount) this.els.bagPanelCount.textContent = count;
    if (this.els.bagTabCount) this.els.bagTabCount.textContent = count;
    if (this.els.bagFull) this.els.bagFull.hidden = items.length < MAX_BAG;

    if (items.length === 0) {
      list.appendChild(h('p', 'bag-empty', 'Your satchel is empty. Kill monsters and open chests to find gear.'));
      return;
    }

    items.forEach((gear, index) => {
      const rarity = rarityMeta(gear.rarity);
      const def = slotDef(gear.slot);
      const row = document.createElement('button');
      row.type = 'button';
      row.className = `bag-row rarity-${gear.rarity}`;
      row.style.setProperty('--rarity', rarity.color);
      row.setAttribute('aria-label', `${gear.name}, ${rarity.label} ${def.label}. Tap to see stats.`);

      const icon = h('span', 'inv-slot-icon');
      icon.appendChild(makeIcon(def.icon));
      const text = h('span', 'gear-text');
      text.append(h('strong', 'gear-name', gear.name));
      const stats = gearStats(gear).slice(0, 2).map((s) => statText(s.key, s.value)).join(' · ');
      text.append(h('span', 'gear-meta', stats));
      row.append(icon, text, this._compareChip(gear, state.equipped[gear.slot]));
      row.addEventListener('click', () => this._openDetail({ source: 'bag', slot: gear.slot, index }));
      list.appendChild(row);
    });
  }

  _openDetail(detail) {
    const state = this._state;
    if (!state) return;
    const item = detail.source === 'bag' ? state.bag[detail.index] : state.equipped[detail.slot];
    if (!item) return;
    this._detail = { source: detail.source, slot: item.slot, index: detail.index, item };
    this._tab = 'bag';
    this.renderBag(this._player, state);
    if (this.els.invBody) this.els.invBody.scrollTop = 0;
  }

  _renderDetail() {
    const box = this.els.itemDetail;
    const list = this.els.bagList;
    if (!box || !list) return;
    const state = this._state;
    let d = this._detail;
    if (d && state) {
      // Refresh the item from state in case the bag changed.
      d.item = d.source === 'bag' ? state.bag[d.index] : state.equipped[d.slot];
      if (!d.item) d = this._detail = null;
    }
    if (!d) {
      box.hidden = true;
      box.replaceChildren();
      list.hidden = false;
      return;
    }
    const item = d.item;
    const rarity = rarityMeta(item.rarity);
    const def = slotDef(item.slot);
    list.hidden = true;
    box.hidden = false;
    box.className = `item-detail rarity-${item.rarity}`;
    box.style.setProperty('--rarity', rarity.color);
    box.replaceChildren();

    const back = document.createElement('button');
    back.type = 'button';
    back.className = 'inv-back';
    back.textContent = '‹ Back';
    back.addEventListener('click', () => {
      this._detail = null;
      this.renderBag(this._player, this._state);
    });
    box.appendChild(back);

    const head = h('div', 'detail-head');
    const icon = h('span', 'inv-slot-icon');
    icon.appendChild(makeIcon(def.icon));
    const titleWrap = h('div', 'detail-titles');
    titleWrap.append(h('strong', 'detail-name', item.name));
    titleWrap.append(h('span', 'detail-sub', `${rarity.label} ${def.label}`));
    head.append(icon, titleWrap);
    box.appendChild(head);

    const stats = h('ul', 'detail-stats');
    for (const s of gearStats(item)) {
      stats.appendChild(h('li', 'detail-stat', statText(s.key, s.value)));
    }
    box.appendChild(stats);

    const worn = state.equipped[item.slot] || null;
    const cmp = h('p', 'detail-compare');
    if (d.source === 'equipped') {
      cmp.classList.add('is-worn');
      cmp.textContent = 'Worn now';
    } else {
      const c = compareGear(item, worn);
      cmp.classList.add(c > 0 ? 'is-up' : c < 0 ? 'is-down' : 'is-even');
      cmp.textContent = !worn ? '▲ Empty slot. Equip it!' : c > 0 ? '▲ Better than worn' : c < 0 ? '▼ Worse than worn' : '= Same as worn';
    }
    box.appendChild(cmp);

    if (d.source === 'equipped') {
      box.appendChild(h('p', 'detail-note', 'Tap another slot or go back to your satchel.'));
      return;
    }

    if (worn) {
      const wornLine = h('p', 'detail-worn', '');
      wornLine.append('Worn: ');
      wornLine.append(h('span', `detail-worn-name rarity-${worn.rarity}`, worn.name));
      box.appendChild(wornLine);
    }

    const actions = h('div', 'detail-actions');
    const equipBtn = document.createElement('button');
    equipBtn.type = 'button';
    equipBtn.className = 'inv-action is-primary';
    equipBtn.textContent = 'Equip';
    equipBtn.addEventListener('click', () => this._equipBag(d.index));
    const salvageBtn = document.createElement('button');
    salvageBtn.type = 'button';
    salvageBtn.className = 'inv-action is-salvage';
    salvageBtn.textContent = `Salvage +${salvageValue(item)} gold`;
    salvageBtn.addEventListener('click', () => this._salvageBag(d.index));
    actions.append(equipBtn, salvageBtn);
    box.appendChild(actions);
  }

  _equipBag(index) {
    const state = this._state;
    if (!state || !state.bag[index]) return;
    this._detail = null;
    if (this.onEquipFromBag) {
      this.onEquipFromBag(index);
      return;
    }
    // Fallback if main did not wire the callback.
    const res = equipFromBag(state, index);
    if (!res) return;
    if (this._player && this._player.recalcStats) this._player.recalcStats(true);
    this.renderBag(this._player, state);
    this.updateHud(state, this._player);
  }

  _salvageBag(index) {
    const state = this._state;
    if (!state || !state.bag[index]) return;
    const res = salvageFromBag(state, index);
    if (!res) return;
    this._detail = null;
    this._syncInventory(state, null, false);
    this.renderBag(this._player, state);
    if (this._player) this.updateHud(state, this._player);
    const meta = rarityMeta(res.gear.rarity);
    this.toast(`Salvaged ${res.gear.name} for ${res.gold} gold`, { color: meta.color, icon: 'coin' });
  }

  _renderHero() {
    const box = this.els.heroPanel;
    const state = this._state;
    if (!box || !state) return;
    const player = this._player;
    const hp = player ? Math.max(0, Math.round(player.hp)) : 0;
    const maxHp = player ? Math.max(1, Math.round(player.maxHp)) : 1;
    const need = xpNeeded(state.level);
    const xp = Math.max(0, Math.floor(state.xp || 0));
    const gold = Math.max(0, Math.round(state.gold || 0));
    box.replaceChildren();

    const banner = h('div', 'hero-banner');
    const lvl = h('div', 'hero-big');
    lvl.append(h('span', 'hero-big-num', String(state.level)), h('span', 'hero-big-label', 'Level'));
    const goldBox = h('div', 'hero-gold');
    goldBox.appendChild(makeIcon('coin'));
    const goldText = h('span', 'hero-gold-val', String(gold));
    goldBox.append(goldText, h('small', 'hero-gold-label', 'Gold'));
    banner.append(lvl, goldBox);
    box.appendChild(banner);

    const meter = (label, valueText, pctValue, cls) => {
      const wrap = h('div', 'hero-meter');
      const top = h('div', 'hero-meter-top');
      top.append(h('span', '', label), h('strong', '', valueText));
      const bar = h('div', `hero-bar ${cls}`);
      const fill = h('i', '');
      fill.style.width = `${pctValue}%`;
      bar.appendChild(fill);
      wrap.append(top, bar);
      return wrap;
    };
    box.appendChild(meter('Health', `${hp} / ${maxHp}`, pct(hp, maxHp), 'is-hp'));
    box.appendChild(meter('Experience', `${xp} / ${need}`, pct(xp, need), 'is-xp'));

    box.appendChild(h('h3', '', 'Worn gear'));
    const slots = h('div', 'inv-slot-grid hero-slots');
    for (const slot of SLOTS) {
      slots.appendChild(this._slotTile(slot, state.equipped[slot], 'equipped'));
    }
    box.appendChild(slots);
    box.appendChild(h('p', 'satchel-tip', 'Tap a worn slot to read its stats. Better drops equip on pickup.'));
  }

  // ------------------------------------------------------------ HUD
  setRoom(roomDef) {
    this.els.roomKicker.textContent = `Emberdeep · Room ${roomDef.numeral}`;
    this.els.roomName.textContent = roomDef.name;
  }

  _objective(state) {
    if (state.flags.bossDefeated) return 'The Hollow King has fallen';
    if (state.room === 5) return 'Slay the Hollow King';
    return 'Descend to the Throne of Ash';
  }

  /** Call every frame; only changed values touch the DOM. */
  updateHud(state, player) {
    this._player = player;
    const fresh = state !== this._invState;
    if (fresh) this._invState = state;
    ensureState(state);
    this._syncInventory(state, player, fresh);

    const hp = Math.max(0, Math.round(player.hp));
    const maxHp = Math.max(1, Math.round(player.maxHp));
    const hpPct = Math.min(100, Math.max(0, (hp / maxHp) * 100));
    const need = xpNeeded(state.level);
    const xpPct = Math.min(100, Math.max(0, (state.xp / need) * 100));
    const c = this._cache;

    if (c.level !== state.level) { c.level = state.level; this.els.level.textContent = String(state.level); }
    if (c.hp !== hp || c.maxHp !== maxHp) {
      c.hp = hp; c.maxHp = maxHp;
      this.els.hpText.textContent = `${hp} / ${maxHp}`;
      this.els.hpMeter.setAttribute('aria-valuemax', String(maxHp));
      this.els.hpMeter.setAttribute('aria-valuenow', String(hp));
    }
    const hpKey = hpPct.toFixed(1);
    if (c.hpPct !== hpKey) { c.hpPct = hpKey; this.els.hpFill.style.transform = `scaleX(${hpPct / 100})`; }
    const xpKey = `${xpPct.toFixed(1)}:${need}`;
    if (c.xpKey !== xpKey) {
      c.xpKey = xpKey;
      this.els.xpFill.style.transform = `scaleX(${xpPct / 100})`;
      this.els.xpMeter.setAttribute('aria-valuemax', String(need));
      this.els.xpMeter.setAttribute('aria-valuenow', String(Math.floor(state.xp)));
    }
    if (c.gold !== state.gold) { c.gold = state.gold; this.els.gold.textContent = String(state.gold); }
    const bagN = state.bag.length;
    if (c.bagN !== bagN) {
      c.bagN = bagN;
      this.els.bagCount.textContent = String(bagN);
      this.els.bagCount.classList.toggle('is-zero', bagN === 0);
    }
    const objective = this._objective(state);
    if (c.objective !== objective) { c.objective = objective; this.els.objective.textContent = objective; }

    const low = hp > 0 && hpPct < 30;
    if (low !== this._lowHp) {
      this._lowHp = low;
      this.els.lowHpVignette.classList.toggle('is-active', low);
    }
  }

  updateBoss(boss) {
    const active = !!(boss && !boss.dead);
    if (!active) {
      if (this._bossShown) {
        this._bossShown = false;
        this.els.bossBar.classList.add('is-hidden');
        this.els.bossBar.setAttribute('aria-hidden', 'true');
      }
      return;
    }
    if (!this._bossShown) {
      this._bossShown = true;
      this.els.bossBar.classList.remove('is-hidden');
      this.els.bossBar.setAttribute('aria-hidden', 'false');
      this.els.bossName.textContent = boss.name;
    }
    const p = Math.max(0, Math.min(1, boss.hp / boss.maxHp));
    const key = `${boss.hp}:${boss.maxHp}`;
    if (this._cache.bossKey !== key) {
      this._cache.bossKey = key;
      this.els.bossFill.style.transform = `scaleX(${p})`;
      this.els.bossHpText.textContent = `${Math.max(0, Math.ceil(boss.hp))} / ${boss.maxHp}`;
    }
  }

  setDodgeReady(ready) {
    if (ready === this._dodgeReady) return;
    this._dodgeReady = ready;
    this.buttons.dodge.classList.toggle('is-cooling', !ready);
  }

  // ------------------------------------------------------------ feedback
  showBanner(kicker, title) {
    const node = this.els.roomBanner;
    this.els.roomBannerKicker.textContent = kicker;
    this.els.roomBannerTitle.textContent = title;
    node.classList.remove('is-visible');
    void node.offsetWidth;
    node.classList.add('is-visible');
    window.clearTimeout(this._bannerTimer);
    this._bannerTimer = window.setTimeout(() => node.classList.remove('is-visible'), 2900);
  }

  showLevelUp(level) {
    const node = this.els.levelupBanner;
    this.els.levelupLevel.textContent = `Level ${level}`;
    node.classList.remove('is-visible');
    void node.offsetWidth;
    node.classList.add('is-visible');
    window.clearTimeout(this._levelTimer);
    this._levelTimer = window.setTimeout(() => node.classList.remove('is-visible'), 2800);
  }

  /** Small message near the bottom of the play area. options: { color, icon } */
  toast(message, options = {}) {
    const stack = this.els.toastStack;
    const node = document.createElement('div');
    node.className = 'toast';
    if (options.color) node.style.setProperty('--toast-accent', options.color);
    if (options.icon) {
      const ic = document.createElement('span');
      ic.className = 'toast-icon';
      ic.appendChild(makeIcon(options.icon));
      node.appendChild(ic);
    }
    const text = document.createElement('span');
    text.textContent = message;
    node.appendChild(text);
    stack.appendChild(node);
    while (stack.children.length > 4) stack.removeChild(stack.firstElementChild);
    window.setTimeout(() => {
      node.classList.add('is-leaving');
      window.setTimeout(() => { if (node.parentNode) node.parentNode.removeChild(node); }, 260);
    }, 2700);
  }

  /** Floating combat text placed at viewport pixels. */
  floatText(x, y, message, type = 'dmg') {
    const layer = this.els.floatLayer;
    while (layer.children.length > 26) layer.removeChild(layer.firstElementChild);
    const node = document.createElement('span');
    node.className = `float-text float-${type}`;
    node.textContent = message;
    const jitterX = (Math.random() - 0.5) * 28;
    const jitterY = (Math.random() - 0.5) * 14;
    node.style.left = `${x + jitterX}px`;
    node.style.top = `${y + jitterY}px`;
    layer.appendChild(node);
    const remove = () => { if (node.parentNode) node.parentNode.removeChild(node); };
    node.addEventListener('animationend', remove, { once: true });
    window.setTimeout(remove, 1100);
  }

  hitFlash() {
    const node = this.els.hitVignette;
    node.classList.remove('is-hit');
    void node.offsetWidth;
    node.classList.add('is-hit');
  }

  // ------------------------------------------------------------ touch helpers
  setJoystick(x, y) {
    this.buttons.joystickKnob.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
  }

  pressButton(button, pressed) {
    button.classList.toggle('is-pressed', pressed);
  }
}
