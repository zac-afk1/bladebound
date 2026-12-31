// Bladebound character sheet: paper doll with the live 3D hero, four worn gear slots
// around it, and the hero's stat list + class skill. Fills a mount element given by
// the character window. It never changes game state: slot taps only call onPick.
//
// API:
//   const sheet = createCharSheet(mountEl, { onPick });
//   sheet.render({ state, player });
//   sheet.setSelected('weapon' | 'armour' | 'helm' | 'ring' | null);
//   sheet.destroy();

import { SLOTS, rarityMeta, gearStats, statText, slotDef } from './loot.js';
import { getGearThumb } from './gear-models.js';
import { xpNeeded } from './player.js';
import { CLASSES, DEFAULT_CLASS } from './classes.js';

const CSS_ID = 'char-sheet-css';
const CSS_HREF = './css/char-sheet.css';
const EMPTY_RARITY = '#6b6659';

let sheetUid = 0;

// Code-drawn slot glyphs. They double as the always-present fallback for a gear thumb.
const SLOT_ICONS = {
  weapon: '<path d="M41 7 21 27"/><path d="M36 7h5v5"/><path d="m14 22 12 12"/><path d="m20 28-9 9"/><circle cx="9" cy="39" r="2.4"/>',
  armour: '<path d="M17 7 9 11v12l7 2v16h16V25l7-2V11l-7-4H17Z"/><path d="M17 7c0 4 3 6 7 6s7-2 7-6"/><path d="M24 13v22"/><path d="M15 28h18"/>',
  helm: '<path d="M10 29a14 14 0 0 1 28 0v3l-6 3v7H16v-7l-6-3v-3Z"/><path d="M24 15v19"/><path d="M18 24h12"/>',
  ring: '<circle cx="24" cy="30" r="10.5"/><path d="m17 21 7-12 7 12"/><path d="m17 21 7 4 7-4"/>',
};

const SKILL_FALLBACK_TEXT = {
  bow: 'Looses a long arrow that strikes every foe in a line.',
  firebolt: 'Hurls a bursting fire bolt that explodes on impact.',
  mend: 'Restores a share of your health in a golden flash.',
};

function iconSvg(slot) {
  return `<svg viewBox="0 0 48 48" aria-hidden="true" focusable="false">${SLOT_ICONS[slot] || SLOT_ICONS.weapon}</svg>`;
}

function crestSvg(uid) {
  return `<svg class="cs-crest" viewBox="0 0 72 72" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id="cs-crest-bg-${uid}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#2c2a35"/><stop offset="1" stop-color="#0d0e15"/>
      </linearGradient>
      <linearGradient id="cs-crest-gold-${uid}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#ffe3a3"/><stop offset="1" stop-color="#b07d2c"/>
      </linearGradient>
    </defs>
    <path d="M36 6 60 14v21c0 14-10 23-24 30C22 58 12 49 12 35V14L36 6Z" fill="url(#cs-crest-bg-${uid})" stroke="url(#cs-crest-gold-${uid})" stroke-width="2.4"/>
    <path d="M36 13 53 19v16c0 10-7 17-17 23-10-6-17-13-17-23V19l17-6Z" fill="none" stroke="rgba(200,150,62,0.45)" stroke-width="1.2"/>
    <path d="M36 20v30M26 32h20" stroke="url(#cs-crest-gold-${uid})" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M36 20 43 27v9l-7 7-7-7v-9l7-7Z" fill="#0b0c12" stroke="currentColor" stroke-width="2"/>
    <circle cx="36" cy="31" r="3.4" fill="currentColor"/>
  </svg>`;
}

// Handsome hooded hero for when the hero preview module is missing or fails.
function fallbackSvg(uid) {
  return `<svg class="cs-fallback-svg" viewBox="0 0 160 200" role="img" aria-label="Hooded hero silhouette" focusable="false">
    <defs>
      <linearGradient id="cs-fb-cloak-${uid}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#343849"/><stop offset="0.5" stop-color="#191c29"/><stop offset="1" stop-color="#080a11"/>
      </linearGradient>
      <linearGradient id="cs-fb-hood-${uid}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#3e4358"/><stop offset="1" stop-color="#10121c"/>
      </linearGradient>
      <linearGradient id="cs-fb-blade-${uid}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#f6f8ff"/><stop offset="0.55" stop-color="#9aa7c2"/><stop offset="1" stop-color="#3d465c"/>
      </linearGradient>
      <radialGradient id="cs-fb-halo-${uid}" cx="50%" cy="34%" r="56%">
        <stop offset="0" stop-color="#f2bf5b" stop-opacity="0.34"/><stop offset="1" stop-color="#f2bf5b" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <ellipse cx="80" cy="82" rx="74" ry="84" fill="url(#cs-fb-halo-${uid})"/>
    <ellipse cx="80" cy="187" rx="46" ry="8" fill="#000" opacity="0.55"/>
    <g transform="rotate(9 124 104)">
      <path d="M124 38 129 48v94h-10V48l5-10Z" fill="url(#cs-fb-blade-${uid})"/>
      <rect x="112" y="140" width="24" height="5" rx="2" fill="#c8963e"/>
      <rect x="121" y="145" width="6" height="20" rx="2" fill="#32241a"/>
      <circle cx="124" cy="168" r="4.6" fill="#f2bf5b"/>
    </g>
    <path d="M80 74c-18 7-29 22-33 41-2 11-5 25-8 39l21 8 4-25 2 31h28l2-31 4 25 21-8c-3-14-6-28-8-39-4-19-15-34-33-41Z" fill="url(#cs-fb-cloak-${uid})" stroke="#c8963e" stroke-opacity="0.5" stroke-width="1.4"/>
    <path d="M49 97c-7 2-11 8-11 16 0 12 3 24 8 34l11-6-8-44Z" fill="#141724" stroke="#c8963e" stroke-opacity="0.35" stroke-width="1.2"/>
    <path d="M111 97c7 2 11 8 11 16 0 12-3 24-8 34l-11-6 8-44Z" fill="#141724" stroke="#c8963e" stroke-opacity="0.35" stroke-width="1.2"/>
    <ellipse cx="44" cy="126" rx="17" ry="23" fill="#1b2030" stroke="#c8963e" stroke-width="2"/>
    <path d="M44 109v34M30 126h28" stroke="#c8963e" stroke-opacity="0.75" stroke-width="1.6"/>
    <path d="M80 25c-19 0-32 15-32 35 0 10 4 19 11 25l7-10c-4-6-5-14-2-21 4-9 9-14 16-14s12 5 16 14c3 7 2 15-2 21l7 10c7-6 11-15 11-25 0-20-13-35-32-35Z" fill="url(#cs-fb-hood-${uid})" stroke="#c8963e" stroke-opacity="0.55" stroke-width="1.4"/>
    <path d="M80 43c-7 0-12 6-14 15-1 5 0 10 2 14 4-6 7-9 12-9s8 3 12 9c2-4 3-9 2-14-2-9-7-15-14-15Z" fill="#05060a"/>
    <path d="M75 56h4M81 56h4" stroke="var(--cs-class, #f2bf5b)" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M80 78v42" stroke="#c8963e" stroke-opacity="0.4" stroke-width="1.2"/>
    <rect x="60" y="128" width="40" height="6" rx="2" fill="#c8963e" opacity="0.8"/>
    <rect x="75" y="126" width="10" height="10" rx="2" fill="#f2bf5b"/>
    <path d="M80 78c-9 12-12 30-12 52M80 78c9 12 12 30 12 52" stroke="var(--cs-class, #f2bf5b)" stroke-opacity="0.35" stroke-width="1.2" fill="none"/>
  </svg>`;
}

function num(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function fmt(value) {
  const n = num(value);
  if (Number.isInteger(n)) return String(n);
  return String(Math.round(n * 10) / 10);
}

function pctWidth(value, max) {
  const p = (num(value) / Math.max(1, num(max, 1))) * 100;
  return Math.min(100, Math.max(0, p)).toFixed(1);
}

function attachCss() {
  try {
    if (document.getElementById(CSS_ID)) return;
    const link = document.createElement('link');
    link.id = CSS_ID;
    link.rel = 'stylesheet';
    link.href = CSS_HREF;
    document.head.appendChild(link);
  } catch (err) { /* stylesheet is optional for the module to run */ }
}

const ROOT_HTML = `
  <div class="cs-panel">
    <span class="cs-corner tl" aria-hidden="true"></span>
    <span class="cs-corner tr" aria-hidden="true"></span>
    <span class="cs-corner bl" aria-hidden="true"></span>
    <span class="cs-corner br" aria-hidden="true"></span>
    <header class="cs-head">
      <div class="cs-portrait" aria-hidden="true">__CREST__</div>
      <div class="cs-titles">
        <span class="cs-kicker">Character</span>
        <h2 class="cs-name">The Wanderer</h2>
        <p class="cs-classline">
          <span class="cs-class-name"></span>
          <span class="cs-class-role"></span>
        </p>
      </div>
      <div class="cs-level" aria-label="Level">
        <span class="cs-level-label">Level</span>
        <span class="cs-level-num">1</span>
      </div>
    </header>
    <div class="cs-body">
      <section class="cs-doll" aria-label="Worn gear and hero">
        <div class="cs-grid">
          __SLOTS__
          <div class="cs-stage" aria-label="Hero preview"></div>
        </div>
      </section>
      <section class="cs-stats" aria-label="Hero attributes">
        <h3 class="cs-sec-title">Attributes</h3>
        <dl class="cs-stat-list">
          <div class="cs-stat"><dt>Level</dt><dd><span class="cs-val" data-stat="level">1</span></dd></div>
          <div class="cs-stat"><dt>Health</dt><dd><span class="cs-val" data-stat="health">0 / 1</span><span class="cs-bar is-hp" aria-hidden="true"><i data-bar="hp"></i></span></dd></div>
          <div class="cs-stat"><dt>Experience</dt><dd><span class="cs-val" data-stat="xp">0 / 1</span><span class="cs-bar is-xp" aria-hidden="true"><i data-bar="xp"></i></span></dd></div>
          <div class="cs-stat"><dt>Damage</dt><dd><span class="cs-val" data-stat="damage">0</span></dd></div>
          <div class="cs-stat"><dt>Armour</dt><dd><span class="cs-val" data-stat="armour">0</span></dd></div>
          <div class="cs-stat"><dt>Crit</dt><dd><span class="cs-val" data-stat="crit">0%</span></dd></div>
          <div class="cs-stat"><dt>Gold Find</dt><dd><span class="cs-val" data-stat="goldfind">+0%</span></dd></div>
          <div class="cs-stat"><dt>Gold</dt><dd><span class="cs-val" data-stat="gold">0</span></dd></div>
        </dl>
        <div class="cs-skill">
          <span class="cs-skill-kicker">Class Skill</span>
          <div class="cs-skill-head">
            <span class="cs-skill-name" data-skill="name"></span>
            <span class="cs-skill-cd" data-skill="cd"></span>
          </div>
          <p class="cs-skill-desc" data-skill="desc"></p>
          <p class="cs-skill-blurb" data-skill="blurb"></p>
        </div>
      </section>
    </div>
  </div>`;

function slotButtonHtml(slot) {
  const def = slotDef(slot) || { label: slot };
  return `<button class="cs-slot cs-slot-${slot} is-empty" type="button" data-slot="${slot}" aria-label="${def.label}: empty slot. Tap to view." aria-pressed="false">
    <span class="cs-slot-label">${def.label}</span>
    <span class="cs-slot-art" aria-hidden="true">${iconSvg(slot)}</span>
    <span class="cs-slot-name">Empty</span>
    <span class="cs-slot-stat"></span>
  </button>`;
}

/**
 * Create the character sheet inside mountEl. options.onPick({ source, slot, item })
 * fires on every equipment slot tap, including empty slots.
 */
export function createCharSheet(mountEl, options = {}) {
  attachCss();
  const uid = ++sheetUid;
  const opts = options && typeof options === 'object' ? options : {};

  const root = document.createElement('div');
  root.className = 'cs';
  root.setAttribute('data-class', DEFAULT_CLASS);
  root.innerHTML = ROOT_HTML
    .replace('__CREST__', crestSvg(uid))
    .replace('__SLOTS__', SLOTS.map(slotButtonHtml).join(''));

  const refs = {
    portrait: root.querySelector('.cs-portrait'),
    className: root.querySelector('.cs-class-name'),
    classRole: root.querySelector('.cs-class-role'),
    levelNum: root.querySelector('.cs-level-num'),
    levelBadge: root.querySelector('.cs-level'),
    stage: root.querySelector('.cs-stage'),
    skill: root.querySelector('.cs-skill'),
    skillName: root.querySelector('[data-skill="name"]'),
    skillCd: root.querySelector('[data-skill="cd"]'),
    skillDesc: root.querySelector('[data-skill="desc"]'),
    skillBlurb: root.querySelector('[data-skill="blurb"]'),
    stats: {},
    bars: {},
    slots: {},
  };
  for (const key of ['level', 'health', 'xp', 'damage', 'armour', 'crit', 'goldfind', 'gold']) {
    refs.stats[key] = root.querySelector(`[data-stat="${key}"]`);
  }
  refs.bars.hp = root.querySelector('[data-bar="hp"]');
  refs.bars.xp = root.querySelector('[data-bar="xp"]');
  for (const slot of SLOTS) refs.slots[slot] = root.querySelector(`.cs-slot[data-slot="${slot}"]`);

  if (mountEl && typeof mountEl.appendChild === 'function') mountEl.appendChild(root);

  const api = {
    onPick: typeof opts.onPick === 'function' ? opts.onPick : null,
    render,
    setSelected,
    destroy,
  };

  let selected = null;
  let equipped = {};
  let destroyed = false;

  // Hero preview state.
  let heroState = 'idle'; // idle | loading | ready | failed
  let heroView = null;
  let heroClass = null;
  let heroToken = 0;
  let lastGear = null;

  function onRootClick(event) {
    if (destroyed) return;
    const target = event.target && event.target.closest ? event.target.closest('.cs-slot') : null;
    if (!target || !root.contains(target)) return;
    const slot = target.getAttribute('data-slot');
    if (!SLOTS.includes(slot)) return;
    const item = equipped[slot] || null;
    const cb = api.onPick;
    if (typeof cb !== 'function') return;
    try {
      cb({ source: 'equipped', slot, item });
    } catch (err) {
      console.warn('[char-sheet] onPick failed:', err && err.message ? err.message : err);
    }
  }
  root.addEventListener('click', onRootClick);

  function setSelected(slot) {
    selected = SLOTS.includes(slot) ? slot : null;
    for (const key of SLOTS) {
      const btn = refs.slots[key];
      if (!btn) continue;
      const on = selected === key;
      btn.classList.toggle('is-selected', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
  }

  // ------------------------------------------------------------ hero preview
  function showFallback(wanted) {
    const stage = refs.stage;
    if (!stage) return;
    const old = stage.querySelector('.cs-fallback');
    if (old) old.remove();
    stage.classList.toggle('is-fallback', !!wanted);
    if (!wanted) return;
    const wrap = document.createElement('div');
    wrap.className = 'cs-fallback';
    wrap.innerHTML = fallbackSvg(uid);
    stage.appendChild(wrap);
  }

  async function ensureHero(classId) {
    if (destroyed || heroState !== 'idle') return;
    heroState = 'loading';
    const token = ++heroToken;
    const stage = refs.stage;
    try {
      const mod = await import('./hero-preview.js');
      if (destroyed || token !== heroToken) return;
      if (!mod || typeof mod.mountHeroPreview !== 'function') {
        throw new Error('hero-preview.js has no mountHeroPreview');
      }
      const view = mod.mountHeroPreview(stage, { classId, gear: lastGear });
      if (destroyed) {
        try { if (view && view.setActive) view.setActive(false); } catch (e) { /* ignore */ }
        try { if (view && view.dispose) view.dispose(); } catch (e) { /* ignore */ }
        return;
      }
      heroView = view || null;
      heroClass = classId;
      heroState = 'ready';
      showFallback(false);
      if (heroView && typeof heroView.setSpin === 'function') {
        try { heroView.setSpin(true); } catch (e) { /* spinning is optional */ }
      }
      if (heroView && typeof heroView.setGear === 'function') {
        try { heroView.setGear(lastGear); } catch (e) { /* gear display is optional */ }
      }
    } catch (err) {
      if (destroyed || token !== heroToken) return;
      heroState = 'failed';
      heroView = null;
      try { if (stage) stage.replaceChildren(); } catch (e) { /* ignore */ }
      showFallback(true);
    }
  }

  function syncHero(classId) {
    if (!classId) return;
    if (heroState === 'idle') {
      ensureHero(classId);
      return;
    }
    if (heroState !== 'ready' || !heroView) return;
    if (heroClass === classId) return;
    heroClass = classId;
    if (typeof heroView.setClass === 'function') {
      try { heroView.setClass(classId); } catch (err) { /* keep the current model */ }
    }
    if (typeof heroView.setGear === 'function') {
      try { heroView.setGear(lastGear); } catch (err) { /* gear display is optional */ }
    }
    const stage = refs.stage;
    if (stage) stage.setAttribute('aria-label', `Hero preview: ${CLASSES[classId] ? CLASSES[classId].name : classId}`);
  }

  // ------------------------------------------------------------ slots
  function paintSlot(slot, item) {
    const btn = refs.slots[slot];
    if (!btn) return;
    const def = slotDef(slot) || { label: slot };
    const label = def.label || slot;
    const art = btn.querySelector('.cs-slot-art');
    const nameEl = btn.querySelector('.cs-slot-name');
    const statEl = btn.querySelector('.cs-slot-stat');

    const clearThumb = () => {
      btn.dataset.thumbKey = '';
      if (!art) return;
      art.classList.remove('has-thumb');
      const old = art.querySelector('img');
      if (old) old.remove();
    };

    if (!item || typeof item !== 'object') {
      btn.classList.add('is-empty');
      btn.classList.remove('has-item');
      btn.style.removeProperty('--rarity');
      btn.setAttribute('aria-label', `${label}: empty slot. Tap to view.`);
      btn.removeAttribute('title');
      if (nameEl) nameEl.textContent = 'Empty';
      if (statEl) statEl.textContent = '';
      clearThumb();
      return;
    }

    const meta = rarityMeta(item.rarity) || rarityMeta('common');
    const color = meta && meta.color ? meta.color : '#e9edf4';
    const rarityLabel = meta && meta.label ? meta.label : 'Common';
    let stats = [];
    try { stats = gearStats(item) || []; } catch (err) { stats = []; }
    const first = stats && stats[0];
    let statLine = '';
    if (first) {
      try { statLine = statText(first.key, first.value); } catch (err) { statLine = ''; }
    }
    const rawName = typeof item.name === 'string' ? item.name.trim() : '';
    const itemName = rawName || `${rarityLabel} ${label}`;

    btn.classList.remove('is-empty');
    btn.classList.add('has-item');
    btn.style.setProperty('--rarity', color);
    btn.dataset.rarity = meta ? (item.rarity || 'common') : 'common';
    btn.setAttribute('aria-label',
      `${label}: ${itemName}, ${rarityLabel}. ${statLine || 'No stats'}. Tap to view.`);
    btn.title = itemName;
    if (nameEl) nameEl.textContent = itemName;
    if (statEl) statEl.textContent = statLine;

    // Real 3D model thumb, with the SVG glyph kept underneath as the fallback.
    const key = `${item.slot || slot}|${item.rarity || ''}|${itemName}|${item.id || ''}`;
    if (btn.dataset.thumbKey === key && art && art.classList.contains('has-thumb')) return;
    clearThumb();
    btn.dataset.thumbKey = key;
    if (!art) return;
    const apply = (url) => {
      if (destroyed || btn.dataset.thumbKey !== key || !url) return;
      if (art.querySelector('img')) return;
      const img = document.createElement('img');
      img.alt = '';
      img.decoding = 'async';
      img.draggable = false;
      img.src = url;
      art.appendChild(img);
      art.classList.add('has-thumb');
    };
    try {
      const ready = getGearThumb(item, null, apply);
      if (ready) apply(ready);
    } catch (err) { /* keep the code icon */ }
  }

  // ------------------------------------------------------------ stats + skill
  function setText(node, text) {
    if (node) node.textContent = text;
  }

  function renderStats(state, player) {
    const level = Math.max(1, Math.round(num(state.level, 1)));
    const hp = Math.max(0, Math.round(num(player.hp)));
    const maxHp = Math.max(1, Math.round(num(player.maxHp, 1)));
    let need = 100;
    try { need = Math.max(1, Math.round(num(xpNeeded(level), 100))); } catch (err) { need = 100; }
    const xp = Math.max(0, Math.floor(num(state.xp)));
    const gold = Math.max(0, Math.round(num(state.gold)));

    setText(refs.levelNum, String(level));
    if (refs.levelBadge) refs.levelBadge.setAttribute('aria-label', `Level ${level}`);
    setText(refs.stats.level, String(level));
    setText(refs.stats.health, `${hp} / ${maxHp}`);
    if (refs.bars.hp) refs.bars.hp.style.width = `${pctWidth(hp, maxHp)}%`;
    setText(refs.stats.xp, `${xp} / ${need}`);
    if (refs.bars.xp) refs.bars.xp.style.width = `${pctWidth(xp, need)}%`;

    const damage = num(player.damage);
    const baseDamage = num(player.baseDamage, NaN);
    if (refs.stats.damage) {
      refs.stats.damage.textContent = fmt(damage);
      if (Number.isFinite(baseDamage) && Math.abs(baseDamage - damage) > 0.001) {
        const small = document.createElement('small');
        small.className = 'cs-base';
        small.textContent = ` (base ${fmt(baseDamage)})`;
        refs.stats.damage.appendChild(small);
      }
    }
    setText(refs.stats.armour, fmt(num(player.armour)));
    setText(refs.stats.crit, `${fmt(num(player.crit))}%`);
    setText(refs.stats.goldfind, `+${fmt(num(player.goldFind))}%`);
    setText(refs.stats.gold, String(gold));
  }

  function renderSkill(cls) {
    if (!refs.skill) return;
    const clsName = cls && cls.name ? cls.name : 'Hero';
    const blurb = cls && typeof cls.blurb === 'string' ? cls.blurb : '';
    const skill = cls && cls.skill && typeof cls.skill === 'object' ? cls.skill : null;
    if (!skill) {
      refs.skill.classList.add('is-none');
      setText(refs.skillName, `${/^[AEIOU]/i.test(clsName) ? 'An' : 'The'} ${clsName} has no class skill`);
      if (refs.skillCd) { refs.skillCd.hidden = true; refs.skillCd.textContent = ''; }
      setText(refs.skillDesc, blurb || 'This hero relies on weapon combos and a steady guard.');
      setText(refs.skillBlurb, '');
      return;
    }
    refs.skill.classList.remove('is-none');
    setText(refs.skillName, skill.name || 'Class Skill');
    if (refs.skillCd) {
      const cd = num(skill.cooldown);
      if (cd > 0) {
        refs.skillCd.hidden = false;
        refs.skillCd.textContent = `${fmt(cd)} s cooldown`;
      } else {
        refs.skillCd.hidden = true;
        refs.skillCd.textContent = '';
      }
    }
    const desc = (typeof skill.description === 'string' && skill.description)
      || (typeof skill.blurb === 'string' && skill.blurb)
      || SKILL_FALLBACK_TEXT[skill.id]
      || 'A signature class skill.';
    setText(refs.skillDesc, desc);
    setText(refs.skillBlurb, blurb);
  }

  // ------------------------------------------------------------ render
  function render(next) {
    if (destroyed) return;
    const payload = next && typeof next === 'object' ? next : {};
    const state = payload.state && typeof payload.state === 'object' ? payload.state : {};
    const player = payload.player && typeof payload.player === 'object' ? payload.player : {};
    const rawGear = state.equipped;
    lastGear = rawGear && typeof rawGear === 'object' && !Array.isArray(rawGear) ? rawGear : null;
    equipped = lastGear || {};

    // Class info: the player wins, then the state, then the default class.
    let classId = DEFAULT_CLASS;
    if (player.classId && CLASSES[player.classId]) classId = player.classId;
    else if (state.class && CLASSES[state.class]) classId = state.class;
    else if (typeof player.classId === 'string' && player.classId) classId = player.classId;
    const cls = (player.cls && typeof player.cls === 'object') ? player.cls : (CLASSES[classId] || CLASSES[DEFAULT_CLASS]);
    const heroClassId = (cls && CLASSES[cls.id]) ? cls.id : (CLASSES[classId] ? classId : DEFAULT_CLASS);

    const classColor = cls && typeof cls.color === 'string' && cls.color ? cls.color : '#f2bf5b';
    root.style.setProperty('--cs-class', classColor);
    root.setAttribute('data-class', heroClassId);
    const clsName = cls && cls.name ? String(cls.name) : heroClassId;
    setText(refs.className, clsName);
    setText(refs.classRole, cls && cls.role ? String(cls.role) : '');
    if (refs.portrait) refs.portrait.setAttribute('aria-label', `${clsName} crest`);
    if (refs.stage) refs.stage.setAttribute('aria-label', `Hero preview: ${clsName}`);

    for (const slot of SLOTS) {
      paintSlot(slot, Object.prototype.hasOwnProperty.call(equipped, slot) ? equipped[slot] : null);
    }
    setSelected(selected);
    renderStats(state, player);
    renderSkill(cls);
    syncHero(heroClassId);
    if (heroView && typeof heroView.setGear === 'function') {
      try { heroView.setGear(lastGear); } catch (err) { /* gear display is optional */ }
    }
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    heroToken += 1;
    heroState = 'idle';
    try { root.removeEventListener('click', onRootClick); } catch (err) { /* ignore */ }
    const view = heroView;
    heroView = null;
    if (view) {
      try { if (typeof view.setActive === 'function') view.setActive(false); } catch (err) { /* ignore */ }
      try { if (typeof view.dispose === 'function') view.dispose(); } catch (err) { /* ignore */ }
    }
    try { if (refs.stage) refs.stage.replaceChildren(); } catch (err) { /* ignore */ }
    try { if (root.parentNode) root.parentNode.removeChild(root); } catch (err) { /* ignore */ }
  }

  return api;
}
