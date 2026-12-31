// Bladebound hero portraits: four painted busts drawn as inline SVG in code.
// No images, no fetch, no async. Works on a page with nothing else loaded.
// The entry point is this file. It loads three small sibling modules:
//   js/portrait-core.js           shared face anatomy and paint helpers
//   js/portrait-warrior-rogue.js  warrior and rogue busts
//   js/portrait-mage-cleric.js    mage and cleric busts
//
// API:
//   heroPortrait(classId, size = 96) -> SVG markup string
//     Square bust, no outer frame, transparent background. width/height follow size.
//     viewBox is fixed at 0 0 96 96. Unknown or missing classId falls back to 'warrior'.
//   mountPortrait(containerEl, classId, size = 96) -> { setClass(classId), setSize(size), destroy() }
//     Replaces the container content with the portrait and injects css/portrait.css once.
//
// Style: PS2-era painted dungeon fantasy. Dark stone and leather, warm gold rim light
// from the left, cool blue shadow on the right, a few highlight strokes. No filters.

import { VIEW } from './portrait-core.js';
import { warriorDefs, warrior, rogueDefs, rogue } from './portrait-warrior-rogue.js';
import { mageDefs, mage, clericDefs, cleric } from './portrait-mage-cleric.js';

export const PORTRAIT_CLASSES = ['warrior', 'rogue', 'mage', 'cleric'];

const FALLBACK_CLASS = 'warrior';
const CSS_ID = 'portrait-css';
const CSS_HREF = './css/portrait.css';
const LABELS = { warrior: 'Warrior', rogue: 'Rogue', mage: 'Mage', cleric: 'Cleric' };

function normClass(id) {
  return typeof id === 'string' && LABELS[id] ? id : FALLBACK_CLASS;
}

function normSize(size) {
  const n = Number(size);
  if (!Number.isFinite(n) || n <= 0) return 96;
  return Math.max(8, Math.min(2048, Math.round(n * 100) / 100));
}

// ---------------------------------------------------------------- assembly

const DEFS = {
  warrior: warriorDefs(),
  rogue: rogueDefs(),
  mage: mageDefs(),
  cleric: clericDefs(),
};

const BUILD = { warrior, rogue, mage, cleric };

function svgMarkup(classId, size) {
  const key = normClass(classId);
  const px = normSize(size);
  return `<svg xmlns="http://www.w3.org/2000/svg" class="bb-portrait-svg bb-portrait--${key}" width="${px}" height="${px}" viewBox="0 0 ${VIEW} ${VIEW}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${LABELS[key]} portrait" focusable="false"><defs>${DEFS[key]}</defs>${BUILD[key]()}</svg>`;
}

// ---------------------------------------------------------------- public API

export function heroPortrait(classId, size = 96) {
  return svgMarkup(classId, size);
}

function attachCss() {
  try {
    if (typeof document === 'undefined' || !document.head) return;
    if (document.getElementById(CSS_ID)) return;
    const link = document.createElement('link');
    link.id = CSS_ID;
    link.rel = 'stylesheet';
    link.href = CSS_HREF;
    document.head.appendChild(link);
  } catch (err) { /* the portrait still draws without the stylesheet */ }
}

export function mountPortrait(containerEl, classId = FALLBACK_CLASS, size = 96) {
  const noop = () => {};
  if (!containerEl || typeof containerEl !== 'object' || !('innerHTML' in containerEl) || typeof containerEl.classList !== 'object') {
    return { setClass: noop, setSize: noop, destroy: noop };
  }
  attachCss();
  const el = containerEl;
  let curClass = normClass(classId);
  let curSize = normSize(size);
  let alive = true;
  const paint = () => { if (alive) el.innerHTML = svgMarkup(curClass, curSize); };
  el.classList.add('bb-portrait');
  paint();
  return {
    setClass(next) {
      if (!alive) return;
      curClass = normClass(next);
      paint();
    },
    setSize(next) {
      if (!alive) return;
      curSize = normSize(next);
      paint();
    },
    destroy() {
      if (!alive) return;
      alive = false;
      el.innerHTML = '';
      el.classList.remove('bb-portrait');
    },
  };
}

export default { heroPortrait, mountPortrait, PORTRAIT_CLASSES };
