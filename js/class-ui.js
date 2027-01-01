// Bladebound class UI: class picker, SKILL button, E key and cooldown display.
// This module owns no game rules. It injects its DOM and CSS, then talks to
// the live game through window.__bladebound.

import { CLASSES, CLASS_ORDER, setStoredClass, readStoredClass } from './classes.js';

const CSS_HREF = new URL('../css/classes.css', import.meta.url).href;

let pickEl = null;
let pickOpen = false;
let skillBtn = null;
let skillHint = null;
let lastClass = null;
let lastCoolKey = '';
let lastNoSkill = null;
let pressTimer = 0;

function api() {
  return window.__bladebound || null;
}

function ensureCss() {
  if (document.querySelector('link[data-classes-css]')) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = CSS_HREF;
  link.setAttribute('data-classes-css', '');
  document.head.appendChild(link);
}

// ---------------------------------------------------------------- class picker

function buildPicker() {
  const root = document.getElementById('game-root') || document.body;
  pickEl = document.createElement('div');
  pickEl.id = 'class-pick';
  pickEl.className = 'class-pick is-hidden';
  pickEl.setAttribute('role', 'dialog');
  pickEl.setAttribute('aria-modal', 'true');
  pickEl.setAttribute('aria-label', 'Choose your hero');
  pickEl.setAttribute('aria-hidden', 'true');

  const cards = CLASS_ORDER.map((id) => {
    const cls = CLASSES[id];
    const skillLine = cls.skill
      ? `<span class="class-skill">Skill · ${cls.skill.name}</span>`
      : '<span class="class-skill">No skill · pure steel</span>';
    return `
      <button type="button" class="class-card" data-class="${id}" style="--accent:${cls.color}">
        <span class="class-icon" aria-hidden="true">${cls.icon}</span>
        <strong class="class-name">${cls.name}</strong>
        <span class="class-role">${cls.role}</span>
        <span class="class-blurb">${cls.blurb}</span>
        ${skillLine}
      </button>`;
  }).join('');

  pickEl.innerHTML = `
    <div class="class-pick-inner">
      <p class="class-eyebrow"><span></span> New run <span></span></p>
      <h2 class="class-title">Choose your hero</h2>
      <p class="class-sub">Each hero has its own stats, attack rhythm and skill.</p>
      <div class="class-grid">${cards}</div>
      <button type="button" class="btn btn-ghost class-back" data-pick-close>Back</button>
    </div>`;

  pickEl.addEventListener('click', (e) => {
    const target = e.target instanceof Element ? e.target : null;
    if (!target) return;
    const card = target.closest('[data-class]');
    if (card) { chooseClass(card.getAttribute('data-class')); return; }
    if (target.closest('[data-pick-close]')) closePick();
  });
  root.appendChild(pickEl);
}

function openPick() {
  if (!pickEl) return;
  pickOpen = true;
  pickEl.classList.remove('is-hidden');
  pickEl.setAttribute('aria-hidden', 'false');
  const saved = readStoredClass();
  const card = pickEl.querySelector(saved ? `[data-class="${saved}"]` : '[data-class]');
  if (card) { try { card.focus({ preventScroll: true }); } catch (err) { /* not fatal */ } }
}

function closePick() {
  if (!pickEl) return;
  pickOpen = false;
  pickEl.classList.add('is-hidden');
  pickEl.setAttribute('aria-hidden', 'true');
}

function chooseClass(id) {
  if (!pickOpen || !CLASSES[id]) return;
  const game = api();
  if (!game) return;
  pickOpen = false;
  pickEl.classList.add('is-hidden');
  pickEl.setAttribute('aria-hidden', 'true');
  setStoredClass(id);
  try { game.player.setClass(id); } catch (err) { /* resetForRun also selects the class */ }
  game.startNew();
  if (game.state) game.state.class = id;
  try { game.saveNow(); } catch (err) { /* not fatal */ }
}

// Intercept New Game / Start Over / New Game after victory before main.js runs.
function onCaptureClick(e) {
  const target = e.target instanceof Element ? e.target : null;
  if (!target) return;
  const btn = target.closest('#btn-new, #btn-start-over, #btn-victory-new');
  if (!btn) return;
  const game = api();
  if (!game || !game.ui || !game.save) return;
  e.preventDefault();
  e.stopPropagation();
  e.stopImmediatePropagation();

  if (btn.id === 'btn-new') {
    if (game.save.hasSave()) {
      game.ui.showConfirm({
        title: 'Begin a new run?',
        text: 'Your saved run will be replaced. Choose a hero and start again at the Ashen Gate.',
        confirmLabel: 'New Game',
        tone: 'primary',
        onConfirm: openPick,
      });
    } else {
      openPick();
    }
  } else if (btn.id === 'btn-start-over') {
    game.ui.showConfirm({
      title: 'Start over?',
      text: 'This erases your save: level, gold, gear and dungeon progress. There is no undo.',
      confirmLabel: 'Erase & Start Over',
      tone: 'danger',
      onConfirm: openPick,
    });
  } else if (btn.id === 'btn-victory-new') {
    game.ui.showConfirm({
      title: 'Begin a new run?',
      text: 'Your victorious run will be saved over. The dungeon will be rebuilt from the first room.',
      confirmLabel: 'New Game',
      tone: 'primary',
      onConfirm: openPick,
    });
  }
}

// ---------------------------------------------------------------- skill button

function buildSkillButton() {
  const actions = document.querySelector('.action-buttons');
  const attack = document.getElementById('attack-btn');
  if (actions) {
    skillBtn = document.createElement('button');
    skillBtn.type = 'button';
    skillBtn.id = 'skill-btn';
    skillBtn.className = 'touch-btn skill-btn';
    skillBtn.setAttribute('aria-label', 'Class skill');
    skillBtn.innerHTML = `
      <span class="skill-cool" aria-hidden="true"></span>
      <span class="skill-icon" aria-hidden="true"></span>
      <span class="skill-label">Skill</span>
      <span class="skill-count" aria-hidden="true"></span>`;
    if (attack && attack.parentNode === actions) actions.insertBefore(skillBtn, attack);
    else actions.appendChild(skillBtn);

    const release = () => {
      if (skillBtn) skillBtn.classList.remove('is-pressed');
    };
    skillBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (skillBtn) skillBtn.classList.add('is-pressed');
      try { skillBtn.setPointerCapture(e.pointerId); } catch (err) { /* not fatal */ }
      const game = api();
      if (!game || game.mode !== 'playing') return;
      const p = game.player;
      if (!p || !p.cls) return;
      if (typeof p.canUsePrimarySkill === 'function' ? !p.canUsePrimarySkill() : !p.cls.skill) return;
      p.queueSkill();
    });
    skillBtn.addEventListener('pointerup', release);
    skillBtn.addEventListener('pointercancel', release);
    skillBtn.addEventListener('lostpointercapture', release);
  }

  const hints = document.getElementById('desktop-hints');
  if (hints) {
    skillHint = document.createElement('span');
    skillHint.className = 'hint-skill';
    skillHint.innerHTML = '<kbd>E</kbd> <em>Skill</em>';
    hints.appendChild(skillHint);
  }
}

function flashSkillButton() {
  if (!skillBtn) return;
  skillBtn.classList.add('is-pressed');
  window.clearTimeout(pressTimer);
  pressTimer = window.setTimeout(() => {
    if (skillBtn) skillBtn.classList.remove('is-pressed');
  }, 130);
}

function onKeyDown(e) {
  if (pickOpen) {
    if (e.code === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      closePick();
      return;
    }
    if (e.code.startsWith('Digit')) {
      const n = Number(e.code.slice(5));
      if (n >= 1 && n <= CLASS_ORDER.length) {
        e.preventDefault();
        e.stopPropagation();
        chooseClass(CLASS_ORDER[n - 1]);
      }
    }
    return;
  }
  if (e.code !== 'KeyE' || e.repeat) return;
  // While the hero stands by a lore tablet, E reads the tablet instead of casting a skill.
  if (document.body.classList.contains('tablet-near')) return;
  const game = api();
  if (!game || game.mode !== 'playing') return;
  const p = game.player;
  if (!p || !p.cls) return;
  if (typeof p.canUsePrimarySkill === 'function' ? !p.canUsePrimarySkill() : !p.cls.skill) return;
  e.preventDefault();
  p.queueSkill();
  flashSkillButton();
}

// Per-frame cooldown display. Cheap: DOM writes happen only when a value changes.
function tick() {
  requestAnimationFrame(tick);
  const game = api();
  if (!game || !skillBtn) return;
  const p = game.player;
  if (!p || !p.cls) return;
  const cls = p.cls;
  const state = p.getSkillState ? p.getSkillState() : { available: false };
  // The icon and name follow the primary skill: the base skill, or the warrior's first active.
  const iconKey = `${cls.id}:${state.id || ''}:${state.available ? 1 : 0}`;
  if (lastClass !== iconKey) {
    lastClass = iconKey;
    const iconWrap = skillBtn.querySelector('.skill-icon');
    if (iconWrap) iconWrap.innerHTML = state.available && state.icon ? state.icon : cls.icon;
    skillBtn.setAttribute('aria-label', state.available && state.name ? `Skill: ${state.name}` : 'No skill');
  }

  const noSkill = !state.available;
  if (noSkill !== lastNoSkill) {
    lastNoSkill = noSkill;
    skillBtn.classList.toggle('is-no-skill', noSkill);
    if (skillHint) skillHint.classList.toggle('is-hidden', noSkill);
    if (noSkill) skillBtn.setAttribute('aria-hidden', 'true');
    else skillBtn.removeAttribute('aria-hidden');
  }
  if (noSkill) return;

  const key = `${state.cooldownLeft}:${state.frac.toFixed(2)}`;
  if (key === lastCoolKey) return;
  lastCoolKey = key;
  const cooling = state.cooldownLeft > 0;
  skillBtn.classList.toggle('is-cooling', cooling);
  skillBtn.style.setProperty('--cool', `${(state.frac * 360).toFixed(1)}deg`);
  const count = skillBtn.querySelector('.skill-count');
  if (count) count.textContent = cooling ? String(state.cooldownLeft) : '';
  const label = skillBtn.querySelector('.skill-label');
  if (label && state.name) label.textContent = state.name.length > 9 ? 'Skill' : state.name;
}

// ---------------------------------------------------------------- boot

function init() {
  ensureCss();
  buildPicker();
  buildSkillButton();
  window.addEventListener('click', onCaptureClick, true);
  window.addEventListener('keydown', onKeyDown, true);
  requestAnimationFrame(tick);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
else init();
