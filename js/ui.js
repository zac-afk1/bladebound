// Bladebound UI: DOM screen switches, HUD updates, toasts and floating numbers.
// This file never touches combat rules; main.js passes state and callbacks in.

import { ensureState } from './inventory.js';
import { xpNeeded } from './player.js';
import { STORY, levelStory } from './story.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

function el(id) { return document.getElementById(id); }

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

export class UI {
  constructor() {
    this.buttons = {
      newGame: el('btn-new'), continueGame: el('btn-continue'),
      resume: el('btn-resume'), startOver: el('btn-start-over'), retry: el('btn-retry'),
      keepPlaying: el('btn-keep-playing'), victoryNew: el('btn-victory-new'),
      clearedTitle: el('btn-level-clear-title'),
      bag: el('bag-btn'), pause: el('pause-btn'),
      attack: el('attack-btn'), dodge: el('dodge-btn'), joystick: el('joystick'),
      joystickKnob: el('joystick-knob'), confirmOk: el('confirm-ok'), confirmCancel: el('confirm-cancel'),
    };
    this.screens = {
      title: el('title-screen'), hud: el('hud'), pause: el('pause-screen'),
      death: el('death-screen'), victory: el('victory-screen'),
      cleared: el('level-clear-screen'),
      confirm: el('confirm-screen'),
    };
    this.els = {
      level: el('level-value'), hpText: el('hp-text'), hpFill: el('hp-fill'), xpFill: el('xp-fill'),
      hpMeter: document.querySelector('.hp-meter'), xpMeter: document.querySelector('.xp-meter'),
      gold: el('gold-value'), bagCount: el('bag-count'), roomKicker: el('room-kicker'),
      roomName: el('room-name'), objective: el('objective'),
      keyState: el('key-state'), beaconState: el('beacon-state'),
      clearedSummary: el('level-clear-summary'), clearedEyebrow: el('level-clear-eyebrow'),
      bossBar: el('boss-bar'), bossName: el('boss-name'), bossHpText: el('boss-hp-text'), bossFill: el('boss-fill'),
      toastStack: el('toast-stack'), floatLayer: el('float-layer'),
      hitVignette: el('hit-vignette'), lowHpVignette: el('low-hp-vignette'),
      roomBanner: el('room-banner'), roomBannerKicker: el('room-banner-kicker'), roomBannerTitle: el('room-banner-title'),
      roomBannerGoal: el('room-banner-goal'), roomBannerNote: el('room-banner-note'),
      levelupBanner: el('levelup-banner'), levelupLevel: el('levelup-level'),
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

    this._bindLocal();
  }

  _bindLocal() {
    document.querySelectorAll('[data-close]').forEach((node) => {
      node.addEventListener('click', () => {
        const which = node.getAttribute('data-close');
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
    setVisible(this.screens.cleared, false);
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

  /** The "Level cleared" card shown after walking into the open exit gate. */
  showCleared(visible, summary = '', eyebrow = '') {
    if (visible) {
      this.els.clearedSummary.textContent = summary || STORY.level1.clearedSummary;
      if (this.els.clearedEyebrow) this.els.clearedEyebrow.textContent = eyebrow || STORY.level1.title;
      setVisible(this.screens.cleared, true);
      this.buttons.clearedTitle.focus({ preventScroll: true });
    } else {
      setVisible(this.screens.cleared, false);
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

  // ------------------------------------------------------------ HUD
  /** Level name and kicker. No room counter: the map is one place. */
  setLevel(level) {
    const key = level ? (level.id || level.key || (level.storyKey === 'level1' ? 'ashen-gate' : null)) : null;
    const L = levelStory(key);
    this.els.roomKicker.textContent = STORY.world;
    this.els.roomName.textContent = (level && level.name) || L.title;
    this._levelStory = L;
  }

  _objective(state) {
    const L = this._levelStory || STORY.level1;
    const f = state.flags || {};
    if (f.beaconLit) return L.goalLit;
    if (f.wardenDefeated) return L.goalWarden;
    if (f.keyHeld) return L.goalKey;
    return L.goal;
  }

  /** Call every frame; only changed values touch the DOM. */
  updateHud(state, player) {
    this._player = player;
    ensureState(state);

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
    const L = this._levelStory || STORY.level1;
    const f = state.flags || {};
    if (c.keyHeld !== !!f.keyHeld) {
      c.keyHeld = !!f.keyHeld;
      this.els.keyState.textContent = f.keyHeld ? L.keyHeld : L.keyMissing;
      this.els.keyState.classList.toggle('is-on', !!f.keyHeld);
    }
    if (c.beaconLit !== !!f.beaconLit) {
      c.beaconLit = !!f.beaconLit;
      this.els.beaconState.textContent = f.beaconLit ? L.beaconLit : L.beaconDark;
      this.els.beaconState.classList.toggle('is-lit', !!f.beaconLit);
    }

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
        this.els.bossBar.classList.remove('is-waking');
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

  /** Replay the boss bar slide-in (used the first time the Warden wakes). */
  pulseBoss() {
    const bar = this.els.bossBar;
    if (!bar) return;
    bar.classList.remove('is-waking');
    void bar.offsetWidth;
    bar.classList.add('is-waking');
  }

  setDodgeReady(ready) {
    if (ready === this._dodgeReady) return;
    this._dodgeReady = ready;
    this.buttons.dodge.classList.toggle('is-cooling', !ready);
  }

  // ------------------------------------------------------------ feedback
  /** Level intro banner: kicker, title, plus optional goal line and one line of story. */
  showBanner(kicker, title, goal = '', note = '') {
    const node = this.els.roomBanner;
    this.els.roomBannerKicker.textContent = kicker;
    this.els.roomBannerTitle.textContent = title;
    if (this.els.roomBannerGoal) this.els.roomBannerGoal.textContent = goal || '';
    if (this.els.roomBannerNote) this.els.roomBannerNote.textContent = note || '';
    node.classList.remove('is-visible');
    void node.offsetWidth;
    node.classList.add('is-visible');
    window.clearTimeout(this._bannerTimer);
    this._bannerTimer = window.setTimeout(() => node.classList.remove('is-visible'), note ? 3800 : 2900);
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
