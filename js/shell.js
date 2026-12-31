// Bladebound shell: HUD extras (class label, skill cooldown ring, desktop side panel),
// run stats blocks, the settings sheet with How to play, and the three save slots sheet.
// It builds its own DOM so index.html and ui.js stay untouched.
// window.__bladebound.player is read defensively: nothing here throws when that data is missing.

import * as save from './save.js';
import { rarityMeta, normalizeGear, gearStatLabel } from './loot.js';
import { CLASSES } from './classes.js';

const RING_LEN = 2 * Math.PI * 18;
const DEFAULT_CLASS = 'Wanderer';
const ICON_CLOSE = '<svg class="icon" aria-hidden="true"><use href="#i-close"></use></svg>';

// This piece's styles live in css/shell.css. Link it here so index.html stays untouched.
if (typeof document !== 'undefined' && !document.querySelector('link[data-shell-css]')) {
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = new URL('../css/shell.css', import.meta.url).href;
  link.setAttribute('data-shell-css', '1');
  document.head.appendChild(link);
}

function el(id) { return document.getElementById(id); }

function setVisible(node, visible) {
  if (!node) return;
  node.classList.toggle('is-hidden', !visible);
  node.setAttribute('aria-hidden', visible ? 'false' : 'true');
}

function setText(node, value) {
  if (node && node.textContent !== value) node.textContent = value;
}

function num(v) { return typeof v === 'number' && Number.isFinite(v) ? v : null; }

export function formatTime(totalSeconds) {
  const s = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

function readPlayer() {
  try {
    const hook = window.__bladebound;
    return hook && hook.player ? hook.player : null;
  } catch (error) {
    return null;
  }
}

const CLASS_NAMES = { warrior: 'Warrior', rogue: 'Rogue', mage: 'Mage', cleric: 'Cleric' };

function cleanClass(value) {
  if (typeof value !== 'string') return '';
  const v = value.trim();
  if (!v || v.length > 18) return '';
  if (CLASS_NAMES[v.toLowerCase()]) return CLASS_NAMES[v.toLowerCase()];
  return v.charAt(0).toUpperCase() + v.slice(1);
}

function heroClass(player, state) {
  try {
    if (player) {
      for (const key of ['className', 'classLabel', 'heroClass', 'classId', 'class']) {
        const v = player[key];
        if (typeof v !== 'string' || !v.trim()) continue;
        if (state && v === state.class) break; // a raw class id is resolved from the run state below
        const name = cleanClass(v);
        if (name) return name;
      }
    }
    if (state) {
      for (const key of ['className', 'classLabel', 'class', 'classId']) {
        const name = cleanClass(state[key]);
        if (name) return name;
      }
    }
  } catch (error) { /* ignore */ }
  return DEFAULT_CLASS;
}

/** Detect a skill with a cooldown on the player. Returns { name, left, max } or null. */
function readCooldown(player, state) {
  if (!player || typeof player !== 'object') return null;
  try {
    const firstNum = (obj, keys) => {
      for (const k of keys) { const v = num(obj[k]); if (v !== null) return v; }
      return null;
    };
    let skill = player.skill;
    if (!skill && Array.isArray(player.skills)) skill = player.skills[0];
    if (!skill && player.activeSkill) skill = player.activeSkill;
    if (skill && typeof skill !== 'object') skill = null;
    if (!skill) {
      // js/classes.js: the class table names the skill and its base cooldown.
      const cid = (typeof player.classId === 'string' && player.classId) || (state && typeof state.class === 'string' ? state.class : '');
      const def = cid && CLASSES[cid] ? CLASSES[cid].skill : null;
      if (def && typeof def === 'object') skill = def;
    }
    let name = '';
    let remaining = null;
    let max = null;
    const LEFT = ['remaining', 'cooldownLeft', 'cooldownRemaining', 'left', 'cdLeft', 'cd', 'timer', 'cooldown'];
    const MAX = ['maxCooldown', 'cooldownMax', 'cdMax', 'cooldownDuration', 'duration', 'total'];
    if (skill) {
      if (typeof skill.name === 'string') name = skill.name;
      max = firstNum(skill, MAX);
      remaining = firstNum(skill, LEFT);
      if (max === null) {
        max = firstNum(skill, ['cooldown']);
        // A constant duration is not a timer: show the ring as ready until a real timer appears.
        if (remaining !== null && remaining === max) remaining = null;
      }
    }
    if (max === null) max = firstNum(player, ['skillCooldownMax', 'skillMaxCooldown', 'skillCdMax', 'skillCooldownDuration', 'skillDuration']);
    if (remaining === null && max !== null) {
      remaining = firstNum(player, ['skillCooldownLeft', 'skillCooldownRemaining', 'skillCooldown', 'skillCdLeft', 'skillCdRemaining', 'skillCd', 'skillTimer']);
    }
    if ((!name || !name.trim()) && typeof player.skillName === 'string') name = player.skillName;
    if (max === null || !(max > 0.05)) return null;
    const left = Math.min(max, Math.max(0, remaining === null ? 0 : remaining));
    return { name: name.trim() || 'Skill', left, max };
  } catch (error) {
    return null;
  }
}

function bestItemText(best) {
  if (!best || !best.name) return { text: 'None yet', color: '' };
  const meta = rarityMeta(best.rarity);
  const item = normalizeGear(best);
  const label = item ? gearStatLabel(item) : '';
  return { text: label ? `${best.name} · ${label}` : best.name, color: meta ? meta.color : '' };
}

function gearName(gear) {
  const item = normalizeGear(gear);
  if (!item) return { text: 'None', color: '' };
  const meta = rarityMeta(item.rarity);
  return { text: item.name, color: meta ? meta.color : '' };
}

export class Shell {
  constructor({ ui }) {
    this.ui = ui;
    this.settings = save.newSettings();
    this.onSettingsChange = null;
    this.onLoadSlot = null;
    this.onNewInSlot = null;
    this.els = {};
    this.modals = {};
    this._cls = '';
    this._ringKey = '';
    this._ringShown = false;
    this._panelKey = '';
    this._statBlocks = {};
    this._buildHud();
    this._buildTitle();
    this._buildPause();
    this._buildStats();
    this._buildSettings();
    this._buildSlots();
  }

  // ------------------------------------------------------------ build DOM
  _buildHud() {
    const row = document.querySelector('.hero-row');
    const hpText = el('hp-text');
    if (row) {
      const chip = document.createElement('span');
      chip.className = 'hero-class';
      chip.id = 'hero-class';
      chip.textContent = DEFAULT_CLASS;
      if (hpText) row.insertBefore(chip, hpText); else row.appendChild(chip);
      this.clsEl = chip;
    }
    const actions = document.querySelector('.top-actions');
    if (actions) {
      const ring = document.createElement('div');
      ring.id = 'skill-ring';
      ring.className = 'skill-ring is-hidden';
      ring.setAttribute('role', 'img');
      ring.setAttribute('aria-label', 'Skill cooldown');
      ring.innerHTML =
        `<svg viewBox="0 0 44 44" aria-hidden="true"><circle class="ring-track" cx="22" cy="22" r="18"></circle>` +
        `<circle class="ring-fill" cx="22" cy="22" r="18" stroke-dasharray="${RING_LEN.toFixed(2)}" stroke-dashoffset="${RING_LEN.toFixed(2)}"></circle></svg>` +
        '<span class="ring-label" aria-hidden="true">Q</span>';
      actions.insertBefore(ring, actions.firstChild);
      this.ringEl = ring;
      this.ringFill = ring.querySelector('.ring-fill');
      this.ringLabel = ring.querySelector('.ring-label');
    }
    const hud = el('hud');
    if (hud) {
      const panel = document.createElement('aside');
      panel.className = 'side-panel only-wide';
      panel.setAttribute('aria-label', 'Run summary');
      panel.innerHTML = `
        <div class="panel-head">
          <span class="eyebrow">Run</span>
          <strong class="panel-class" id="panel-class">Wanderer</strong>
          <span class="panel-level" id="panel-level">Level 1</span>
        </div>
        <dl class="panel-stats">
          <div><dt>Kills</dt><dd id="panel-kills">0</dd></div>
          <div><dt>Gold found</dt><dd id="panel-gold">0</dd></div>
          <div><dt>Time played</dt><dd id="panel-time">0:00</dd></div>
        </dl>
        <div class="panel-best"><span>Best item</span><strong id="panel-best">None yet</strong></div>
        <h3 class="panel-title">Equipped</h3>
        <div class="panel-gear"><span>Weapon</span><strong id="panel-weapon">None</strong></div>
        <div class="panel-gear"><span>Armour</span><strong id="panel-armour">None</strong></div>
        <div class="panel-gear"><span>Helm</span><strong id="panel-helm">None</strong></div>
        <div class="panel-gear"><span>Ring</span><strong id="panel-ring">None</strong></div>`;
      hud.appendChild(panel);
      this.panelRefs = {
        cls: el('panel-class'), level: el('panel-level'), kills: el('panel-kills'),
        gold: el('panel-gold'), time: el('panel-time'), best: el('panel-best'),
        weapon: el('panel-weapon'), armour: el('panel-armour'),
        helm: el('panel-helm'), ring: el('panel-ring'),
      };
    }
  }

  _buildTitle() {
    const actions = document.querySelector('.title-actions');
    if (!actions) return;
    const row = document.createElement('div');
    row.className = 'title-minor';
    const settingsBtn = document.createElement('button');
    settingsBtn.id = 'btn-title-settings';
    settingsBtn.type = 'button';
    settingsBtn.className = 'btn btn-ghost';
    settingsBtn.textContent = 'Settings';
    settingsBtn.addEventListener('click', () => this.openSettings());
    const slotsBtn = document.createElement('button');
    slotsBtn.id = 'btn-title-slots';
    slotsBtn.type = 'button';
    slotsBtn.className = 'btn btn-ghost';
    slotsBtn.textContent = 'Save Slots';
    slotsBtn.addEventListener('click', () => this.openSlots());
    row.append(settingsBtn, slotsBtn);
    actions.appendChild(row);
  }

  _buildPause() {
    const actions = document.querySelector('#pause-screen .overlay-actions');
    if (!actions) return;
    const btn = document.createElement('button');
    btn.id = 'btn-pause-settings';
    btn.type = 'button';
    btn.className = 'btn btn-ghost';
    btn.textContent = 'Settings';
    btn.addEventListener('click', () => this.openSettings());
    const startOver = el('btn-start-over');
    if (startOver && startOver.parentNode === actions) actions.insertBefore(btn, startOver);
    else actions.appendChild(btn);
  }

  _buildStats() {
    const cards = { pause: 'pause-summary', death: 'death-summary', victory: 'victory-summary' };
    for (const kind of Object.keys(cards)) {
      const sub = el(cards[kind]);
      if (!sub || !sub.parentNode) continue;
      const block = document.createElement('div');
      block.className = 'run-stats';
      block.innerHTML =
        '<div class="stat"><span>Kills</span><strong data-k="kills">0</strong></div>' +
        '<div class="stat"><span>Gold found</span><strong data-k="gold">0</strong></div>' +
        '<div class="stat"><span>Time played</span><strong data-k="time">0:00</strong></div>' +
        '<div class="stat stat-wide"><span>Best item</span><strong data-k="best">None yet</strong></div>';
      sub.insertAdjacentElement('afterend', block);
      this._statBlocks[kind] = {
        kills: block.querySelector('[data-k="kills"]'),
        gold: block.querySelector('[data-k="gold"]'),
        time: block.querySelector('[data-k="time"]'),
        best: block.querySelector('[data-k="best"]'),
      };
    }
  }

  _mountModal(wrap, name) {
    (el('game-root') || document.body).appendChild(wrap);
    this.modals[name] = wrap;
  }

  _buildSettings() {
    const wrap = document.createElement('div');
    wrap.id = 'settings-screen';
    wrap.className = 'modal-layer sheet-layer is-hidden';
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-modal', 'true');
    wrap.setAttribute('aria-labelledby', 'settings-title');
    wrap.setAttribute('aria-hidden', 'true');
    wrap.innerHTML = `
      <div class="scrim" data-shell-close="1"></div>
      <div class="sheet-card">
        <header class="sheet-head">
          <div><span class="eyebrow">Options</span><h2 id="settings-title">Settings</h2></div>
          <button type="button" class="icon-btn" data-shell-close="1" aria-label="Close settings">${ICON_CLOSE}</button>
        </header>
        <div class="setting-row">
          <div><strong>Mute sound</strong><span>Silence all game audio.</span></div>
          <button id="set-mute" type="button" class="switch" role="switch" aria-checked="false" aria-label="Mute sound"><i></i></button>
        </div>
        <div class="setting-row">
          <div><strong>Screen shake</strong><span>Camera kick on hits and blasts.</span></div>
          <button id="set-shake" type="button" class="switch" role="switch" aria-checked="true" aria-label="Screen shake"><i></i></button>
        </div>
        <section class="howto">
          <h3>How to play</h3>
          <div class="howto-grid">
            <div class="howto-card">
              <span class="howto-tag">Phone</span>
              <ul>
                <li><b>Left thumb</b> on the stick — move</li>
                <li><b>Attack</b> — swing. Tap again to chain the 3-hit combo</li>
                <li><b>Dodge</b> — roll through attacks</li>
                <li><b>Bag</b> — satchel. <b>Pause</b> button — menu</li>
              </ul>
            </div>
            <div class="howto-card">
              <span class="howto-tag">PC</span>
              <ul>
                <li><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> or arrows — move</li>
                <li><kbd>J</kbd> or left click — attack. Click again to combo</li>
                <li><kbd>Space</kbd> — dodge roll</li>
                <li><kbd>B</kbd> — satchel · <kbd>Esc</kbd> or <kbd>P</kbd> — pause</li>
              </ul>
            </div>
          </div>
          <p class="howto-tip">Collect gold and gear, open chests, and defeat the Hollow King in the Throne of Ash.</p>
        </section>
        <button type="button" class="btn btn-primary btn-big sheet-done" data-shell-close="1">Done</button>
      </div>`;
    this._mountModal(wrap, 'settings');
    wrap.querySelectorAll('[data-shell-close]').forEach((node) => node.addEventListener('click', () => this.closeSheets()));
    this.els.mute = wrap.querySelector('#set-mute');
    this.els.shake = wrap.querySelector('#set-shake');
    this.els.mute.addEventListener('click', () => this.setSetting('mute', !this.settings.mute));
    this.els.shake.addEventListener('click', () => this.setSetting('shake', !this.settings.shake));
  }

  _buildSlots() {
    const wrap = document.createElement('div');
    wrap.id = 'slots-screen';
    wrap.className = 'modal-layer sheet-layer is-hidden';
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-modal', 'true');
    wrap.setAttribute('aria-labelledby', 'slots-title');
    wrap.setAttribute('aria-hidden', 'true');
    wrap.innerHTML = `
      <div class="scrim" data-shell-close="1"></div>
      <div class="sheet-card">
        <header class="sheet-head">
          <div><span class="eyebrow">Adventures</span><h2 id="slots-title">Save Slots</h2></div>
          <button type="button" class="icon-btn" data-shell-close="1" aria-label="Close save slots">${ICON_CLOSE}</button>
        </header>
        <div class="slot-list" id="slot-list"></div>
        <p class="sheet-note">Continue loads the most recent slot. Each slot keeps its own level, gold, gear and run time.</p>
      </div>`;
    this._mountModal(wrap, 'slots');
    wrap.querySelectorAll('[data-shell-close]').forEach((node) => node.addEventListener('click', () => this.closeSheets()));
    this.els.slotList = wrap.querySelector('#slot-list');
    this.els.slotList.addEventListener('click', (e) => {
      const btn = e.target && e.target.closest ? e.target.closest('button[data-act]') : null;
      if (!btn) return;
      const index = Number(btn.getAttribute('data-slot'));
      const act = btn.getAttribute('data-act');
      if (act === 'load' && this.onLoadSlot) this.onLoadSlot(index);
      else if (act === 'new' && this.onNewInSlot) this.onNewInSlot(index);
    });
  }

  // ------------------------------------------------------------ sheets
  _show(name) {
    this.closeSheets();
    const wrap = this.modals[name];
    if (!wrap) return;
    setVisible(wrap, true);
    const focus = wrap.querySelector('.sheet-done, .icon-btn, button');
    if (focus && focus.focus) { try { focus.focus({ preventScroll: true }); } catch (error) { /* ignore */ } }
  }

  openSettings() {
    this.applySettings(this.settings);
    this._show('settings');
  }

  openSlots() {
    this.refreshSlots();
    this._show('slots');
  }

  closeSheets() {
    for (const name of Object.keys(this.modals)) setVisible(this.modals[name], false);
  }

  anyOpen() {
    return Object.keys(this.modals).some((name) => !this.modals[name].classList.contains('is-hidden'));
  }

  handleEscape() {
    if (!this.anyOpen()) return false;
    this.closeSheets();
    return true;
  }

  // ------------------------------------------------------------ settings
  applySettings(raw) {
    this.settings = save.sanitizeSettings(raw);
    if (this.els.mute) this.els.mute.setAttribute('aria-checked', this.settings.mute ? 'true' : 'false');
    if (this.els.shake) this.els.shake.setAttribute('aria-checked', this.settings.shake ? 'true' : 'false');
  }

  setSetting(key, value) {
    const next = { ...this.settings, [key]: !!value };
    this.applySettings(next);
    if (this.onSettingsChange) this.onSettingsChange(next);
  }

  // ------------------------------------------------------------ title + slots
  refreshTitle() {
    const recent = save.mostRecentSlot();
    const state = recent >= 0 ? save.readSlot(recent) : null;
    const meta = el('continue-meta');
    if (meta) meta.textContent = state ? `Lv ${state.level} · ${state.gold} gold · ${formatTime(state.run.time)}` : '';
    this.refreshSlots();
    this.applySettings(this.settings);
  }

  _slotBtn(label, act, index, cls) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `btn slot-btn ${cls}`;
    btn.textContent = label;
    btn.setAttribute('data-act', act);
    btn.setAttribute('data-slot', String(index));
    return btn;
  }

  refreshSlots() {
    const list = this.els.slotList;
    if (!list) return;
    const recent = save.mostRecentSlot();
    list.replaceChildren();
    for (const slot of save.listSlots()) {
      const row = document.createElement('div');
      row.className = `slot-row${slot.state ? '' : ' is-empty'}${slot.index === recent ? ' is-recent' : ''}`;
      const info = document.createElement('div');
      info.className = 'slot-info';
      const nameEl = document.createElement('span');
      nameEl.className = 'slot-name';
      nameEl.textContent = `Slot ${slot.index + 1}`;
      if (slot.index === recent) {
        const tag = document.createElement('em');
        tag.textContent = 'Most recent';
        nameEl.appendChild(tag);
      }
      const meta = document.createElement('span');
      meta.className = 'slot-meta';
      meta.textContent = slot.state
        ? `Level ${slot.state.level} · ${slot.state.gold} gold · ${formatTime(slot.state.run.time)}`
        : 'Empty slot';
      info.append(nameEl, meta);
      const actions = document.createElement('div');
      actions.className = 'slot-actions';
      if (slot.state) {
        actions.append(this._slotBtn('Load', 'load', slot.index, 'btn-primary'), this._slotBtn('New', 'new', slot.index, 'btn-ghost'));
      } else {
        actions.append(this._slotBtn('New Game', 'new', slot.index, 'btn-ghost'));
      }
      row.append(info, actions);
      list.appendChild(row);
    }
  }

  // ------------------------------------------------------------ run stats
  showRunStats(kind, state) {
    const block = this._statBlocks[kind];
    if (!block || !state) return;
    const run = state.run || {};
    const best = bestItemText(run.bestItem);
    setText(block.kills, String(run.kills || 0));
    setText(block.gold, String(run.goldFound || 0));
    setText(block.time, formatTime(run.time));
    setText(block.best, best.text);
    block.best.style.color = best.color || '';
  }

  // ------------------------------------------------------------ per-frame
  _syncRing(cd) {
    if (!this.ringEl) return;
    const hud = el('hud');
    if (!cd) {
      if (this._ringShown) {
        this._ringShown = false;
        this._ringKey = '';
        this.ringEl.classList.add('is-hidden');
        this.ringEl.setAttribute('aria-hidden', 'true');
        this.ringEl.removeAttribute('data-skill');
        if (hud) { hud.classList.remove('has-skill'); hud.removeAttribute('data-skill'); }
      }
      return;
    }
    const ready = cd.left <= 0.03;
    const frac = ready ? 1 : Math.min(1, Math.max(0, 1 - cd.left / cd.max));
    const letter = cd.name.trim().charAt(0).toUpperCase() || 'Q';
    const key = `${letter}|${ready ? 1 : 0}|${Math.round(frac * 100)}|${cd.name}`;
    if (key === this._ringKey) return;
    this._ringKey = key;
    if (!this._ringShown) {
      this._ringShown = true;
      this.ringEl.classList.remove('is-hidden');
      this.ringEl.setAttribute('aria-hidden', 'false');
      if (hud) hud.classList.add('has-skill');
    }
    this.ringFill.setAttribute('stroke-dashoffset', (RING_LEN * (1 - frac)).toFixed(2));
    this.ringLabel.textContent = letter;
    this.ringEl.classList.toggle('is-ready', ready);
    this.ringEl.setAttribute('data-skill', cd.name);
    this.ringEl.setAttribute('aria-label', ready ? `${cd.name} ready` : `${cd.name} cooldown`);
    if (hud) hud.setAttribute('data-skill', cd.name);
  }

  _syncPanel(state, cls) {
    const p = this.panelRefs;
    if (!p || !state) return;
    const run = state.run || {};
    const best = bestItemText(run.bestItem);
    const eq = state.equipped || {};
    const worn = { weapon: gearName(eq.weapon), armour: gearName(eq.armour), helm: gearName(eq.helm), ring: gearName(eq.ring) };
    const time = formatTime(run.time);
    const key = [cls, state.level, run.kills || 0, run.goldFound || 0, time, best.text, best.color,
      worn.weapon.text, worn.weapon.color, worn.armour.text, worn.armour.color,
      worn.helm.text, worn.helm.color, worn.ring.text, worn.ring.color].join('|');
    if (key === this._panelKey) return;
    this._panelKey = key;
    setText(p.cls, cls);
    setText(p.level, `Level ${state.level}`);
    setText(p.kills, String(run.kills || 0));
    setText(p.gold, String(run.goldFound || 0));
    setText(p.time, time);
    setText(p.best, best.text);
    p.best.style.color = best.color || '';
    for (const slot of ['weapon', 'armour', 'helm', 'ring']) {
      const ref = p[slot];
      if (!ref) continue;
      setText(ref, worn[slot].text);
      ref.style.color = worn[slot].color || '';
    }
  }

  /** Cheap per-frame refresh. Safe when window.__bladebound.player is missing. */
  tick(state) {
    const player = readPlayer();
    const cls = heroClass(player, state);
    if (cls !== this._cls) {
      this._cls = cls;
      if (this.clsEl) this.clsEl.textContent = cls;
    }
    this._syncRing(readCooldown(player, state));
    if (state) this._syncPanel(state, cls);
  }
}
