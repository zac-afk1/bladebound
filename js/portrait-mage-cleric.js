// Bladebound hero portraits: the mage and cleric busts.
// Entry point is js/portrait.js.

import { HEAD_D, NECK_D, baseDefs, lin, linU, rad, earL, sideShadow, rimFace, features, BROW_CALM, MOUTH_CALM } from './portrait-core.js';

// ---------------------------------------------------------------- MAGE

export function mageDefs() {
  const c = 'mage';
  return baseDefs(c, ['#f6d8bd', '#d8aa92', '#88626a'])
    + lin(`${c}-robe`, 0.08, 0.05, 0.92, 0.95, [[0, '#463c72'], [0.36, '#2c2550'], [0.72, '#1a1634'], [1, '#0c0a1c']])
    + lin(`${c}-robeL`, 0.08, 0.05, 0.92, 0.95, [[0, '#5a4e90'], [0.4, '#3a3168'], [0.75, '#231d48'], [1, '#120f28']])
    + lin(`${c}-collar`, 0, 0, 1, 1, [[0, '#6a5aa4'], [0.4, '#3f3470'], [0.8, '#221c46'], [1, '#120f28']])
    + lin(`${c}-collarR`, 0, 0, 1, 1, [[0, '#3a3168'], [0.5, '#231d48'], [1, '#100d24']])
    + lin(`${c}-hair`, 0.08, 0, 0.95, 1, [[0, '#fbf7ee'], [0.4, '#d8d4d4'], [0.72, '#9a9bb2'], [1, '#5c607c']])
    + lin(`${c}-hairR`, 0.08, 0, 0.95, 1, [[0, '#b9bcd0'], [0.45, '#8286a4'], [1, '#494e6e']])
    + lin(`${c}-hairD`, 0, 0, 0, 1, [[0, '#e6e2de'], [0.5, '#a6a7bc'], [1, '#5a5e7a']])
    + rad(`${c}-arcane`, 0.5, 0.5, 0.5, [[0, '#a8ecff', 0.5], [0.5, '#6cc8ff', 0.24], [1, '#6cc8ff', 0]])
    + rad(`${c}-eyeGlow`, 0.5, 0.5, 0.5, [[0, '#c8f4ff', 0.95], [0.45, '#6cd0ff', 0.5], [1, '#6cd0ff', 0]])
    + rad(`${c}-runeGlow`, 0.5, 0.5, 0.5, [[0, '#d6f8ff', 0.95], [0.45, '#5fd0ff', 0.5], [1, '#5fd0ff', 0]])
    + lin(`${c}-summer`, 0, 0, 1, 1, [[0, '#fff3d0'], [0.5, '#e8c070'], [1, '#8e6428']]);
}

function rune(x, y, s, g) {
  return `<circle cx="${x}" cy="${y}" r="${s * 2.4}" fill="url(#mage-runeGlow)" opacity=".85"/>`
    + `<g transform="translate(${x} ${y}) scale(${s})" fill="none" stroke="#dff8ff" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round">${g}</g>`
    + `<g transform="translate(${x} ${y}) scale(${s})" fill="none" stroke="#7fe0ff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" opacity=".35">${g}</g>`;
}

export function mage() {
  const hairBack = `<path d="M33.6 30 C27 40 23.6 54 23.4 68 C23.2 74 24.6 78.6 27.6 82 C29.4 77 31 70 32.6 62 C34 54 35 44 37 36 Z" fill="url(#mage-hairD)"/>`
    + '<path d="M62.4 30 C69 40 72.4 54 72.6 68 C72.8 74 71.4 78.6 68.4 82 C66.6 77 65 70 63.4 62 C62 54 61 44 59 36 Z" fill="url(#mage-hairR)"/>'
    + '<path d="M27 62 C26.4 68.6 26.6 74.6 28 79.6" fill="none" stroke="#ffffff" stroke-width=".9" opacity=".45" stroke-linecap="round"/>'
    + '<path d="M25 50 C24.4 56 24.4 61 25 66" fill="none" stroke="#f2bf5b" stroke-width=".9" opacity=".35" stroke-linecap="round"/>';

  const hairFront = `<path d="M48 18.4 C40.4 17.6 34 22 32 30 C30 38 30.6 48 30 58 C29.6 64 30.8 70 33.4 74 C32.4 66 35 58 35.8 50 C36.4 42 36 34 38.4 28.8 C40.4 25.2 43.6 23 48 22 Z" fill="url(#mage-hair)"/>`
    + '<path d="M48 18.4 C55.6 17.6 62 22 64 30 C66 38 65.4 48 66 58 C66.4 64 65.2 70 62.6 74 C63.6 66 61 58 60.2 50 C59.6 42 60 34 57.6 28.8 C55.6 25.2 52.4 23 48 22 Z" fill="url(#mage-hairR)"/>'
    + '<path d="M33 32 C31.8 39 32.6 46 32 53 C31.6 59 32 65 33.4 70" fill="none" stroke="#fffdf6" stroke-width="1.1" stroke-linecap="round" opacity=".75"/>'
    + '<path d="M35.4 27 C38 23.4 41.6 21 45.6 20.4" fill="none" stroke="#fffdf6" stroke-width="1.2" stroke-linecap="round" opacity=".8"/>'
    + '<path d="M36.6 34 C35.4 41 36 48 35.4 55" fill="none" stroke="#8c8ea8" stroke-width=".8" opacity=".6" stroke-linecap="round"/>'
    + '<path d="M62.6 31 C63.6 38 63 45 63.6 52 C64 58 63.8 64 62.6 69" fill="none" stroke="#3f4462" stroke-width="1" opacity=".6" stroke-linecap="round"/>'
    + '<path d="M57.6 25.6 C60.4 28 62.6 31.6 63.6 36" fill="none" stroke="#d8d4e2" stroke-width="1" opacity=".45" stroke-linecap="round"/>'
    + '<path d="M48 18.4 C43.6 18.8 39.4 20.6 36.4 23.6 C40.4 20.2 44 18.8 48 18.4 Z" fill="#ffffff" opacity=".6"/>';

  return `
  <g>
    ${hairBack}
    <!-- robe shoulders -->
    <path d="M48 69 C38 69 22 70.6 14.4 80 C11.4 84.4 10.2 90 10.2 96 L85.8 96 C85.8 90 84.6 84.4 81.6 80 C74 70.6 58 69 48 69 Z" fill="url(#mage-robe)"/>
    <path d="M15.6 80.6 C19.6 75.6 26 72.6 32.6 71.6" fill="none" stroke="#ffe0a0" stroke-width="1.2" stroke-linecap="round" opacity=".6"/>
    <path d="M80.4 80.6 C76.4 75.6 70 72.6 63.4 71.6" fill="none" stroke="#86a8ee" stroke-width="1.2" stroke-linecap="round" opacity=".45"/>
    <!-- high collar wings -->
    <path d="M40 69.6 C31.6 66 24.6 57.6 20.6 45.8 C19.6 42.4 22.4 40.4 25.6 43.2 C30 47.4 35.4 51 42 53.2 L43.6 68 Z" fill="url(#mage-collar)"/>
    <path d="M22.6 44 C26.6 52 32.4 60 40.6 66" fill="none" stroke="#ffe0a0" stroke-width="1.3" stroke-linecap="round" opacity=".8"/>
    <path d="M28.4 44.6 C32 48.6 36.4 51.8 42 53.8" fill="none" stroke="#b9a8ee" stroke-width=".9" opacity=".6" stroke-linecap="round"/>
    <path d="M56 69.6 C64.4 66 71.4 57.6 75.4 45.8 C76.4 42.4 73.6 40.4 70.4 43.2 C66 47.4 60.6 51 54 53.2 L52.4 68 Z" fill="url(#mage-collarR)"/>
    <path d="M73.4 44 C69.4 52 63.6 60 55.4 66" fill="none" stroke="#86a8ee" stroke-width="1.2" stroke-linecap="round" opacity=".55"/>
    <path d="M67.6 44.6 C64 48.6 59.6 51.8 54 53.8" fill="none" stroke="#6a5eb0" stroke-width=".9" opacity=".6" stroke-linecap="round"/>
    <!-- inner collar shadow and neck -->
    <path d="M38 68.6 C40 73.6 43.6 76 48 76 C52.4 76 56 73.6 58 68.6 L62 70.6 C58.6 77.6 53.6 80.6 48 80.6 C42.4 80.6 37.4 77.6 34 70.6 Z" fill="#0e0c1e"/>
    <path d="${NECK_D}" fill="url(#mage-skinSh)"/>
    <path d="M41.4 55.4 C44 61 52.6 61 55.2 55.6 L55.2 60.6 C52.6 65.4 44 65.4 41.4 60.4 Z" fill="#2e2438" opacity=".55"/>
    <!-- open robe front with gold trim and a glowing clasp -->
    <path d="M42 76 C41.6 82 41 89 40.4 96 L55.6 96 C55 89 54.4 82 54 76 L48 79 Z" fill="url(#mage-robeL)"/>
    <path d="M42 76 C41.6 82 41 89 40.4 96" fill="none" stroke="url(#mage-gold)" stroke-width="1.7"/>
    <path d="M54 76 C54.4 82 55 89 55.6 96" fill="none" stroke="url(#mage-gold)" stroke-width="1.7" opacity=".72"/>
    <path d="M42.8 78 C42.4 84 41.8 90 41.4 95" fill="none" stroke="#fff0c0" stroke-width=".5" opacity=".6"/>
    <path d="M48 80 C47.8 85 47.4 91 47 95" fill="none" stroke="#9a8ad8" stroke-width=".8" opacity=".4"/>
    <circle cx="48" cy="86.4" r="5.6" fill="url(#mage-runeGlow)" opacity=".55"/>
    <circle cx="48" cy="86.4" r="2.5" fill="url(#mage-gold)"/>
    <circle cx="48" cy="86.4" r="1.15" fill="#a4ecff"/>
    <circle cx="47.6" cy="85.9" r=".4" fill="#ffffff" opacity=".9"/>
    <!-- head -->
    ${earL('#c69a8e')}
    <path d="${HEAD_D}" fill="url(#mage-skin)"/>
    <path d="M35.4 43.6 C36 47.6 38.4 51.8 42 54.8 C39.2 51.2 37 47.4 36.2 43 Z" fill="#fbe6d6" opacity=".4"/>
    ${sideShadow('mage', 0.36)}
    ${rimFace(0.5)}
    <!-- hollow cheeks for an older face -->
    <path d="M37.4 47.4 C38.8 49.6 40.8 51.4 43.2 52.6 C40.6 51.8 38.4 50 37.2 47.6 Z" fill="#6a4a52" opacity=".4"/>
    <path d="M59 47.4 C57.6 49.6 55.6 51.4 53.2 52.6 C55.8 51.8 58 50 59.2 47.6 Z" fill="#3a2c44" opacity=".45"/>
    ${features('mage', { iris: '#8fd4f2', brow: '#8c8ea2', browW: 1.7, brows: BROW_CALM, mouth: MOUTH_CALM, glow: true })}
    <!-- arcane under-light on the lower face -->
    <path d="M44.2 49 C43.2 50.4 43 52.2 43.4 53.6 M52 49 C53 50.4 53.2 52.2 52.8 53.6" fill="none" stroke="#8a6468" stroke-width=".6" opacity=".55" stroke-linecap="round"/>
    <path d="M42.4 30.4 C45.4 29.6 50.6 29.6 53.6 30.4" fill="none" stroke="#b58a84" stroke-width=".55" opacity=".45" stroke-linecap="round"/>
    <ellipse cx="48" cy="54" rx="10" ry="8.4" fill="url(#mage-arcane)" opacity=".62"/>
    <path d="M41.6 58.8 C44.4 61.2 51.6 61.2 54.4 58.8" fill="none" stroke="#a8ecff" stroke-width="1" opacity=".45" stroke-linecap="round"/>
    <ellipse cx="47.8" cy="46.9" rx="1.2" ry=".8" fill="#d6f6ff" opacity=".55"/>
    <!-- long grey-white hair, centre parted -->
    ${hairFront}
    <!-- glowing runes floating beside the collar -->
    ${rune(82.6, 46, 1.15, '<path d="M0 -3.4 V3.6 M0 0 L2.8 -2.4 M0 0 L2.8 2.6"/>')}
    ${rune(74, 65.6, 0.95, '<path d="M0 -3.2 V3.2 M-2.6 -1 H2.6 M0 3.2 L-2.2 6"/>')}
    ${rune(87, 61, 1, '<path d="M0 -3.4 L2.8 0 L0 3.4 L-2.8 0 Z M0 -1.2 V1.4"/>')}
    ${rune(19.4, 62.6, 0.9, '<path d="M0 -3.2 V3.2 M0 0 L2.6 -2.2 M-2.2 3 L0 5.6"/>')}
    ${rune(14.6, 76, 0.75, '<path d="M0 -2.8 V2.8 M-2.2 -1.4 L2.2 -1.4"/>')}
    <circle cx="78" cy="38" r="1" fill="#c8f4ff" opacity=".9"/>
    <circle cx="69.6" cy="76" r=".9" fill="#9fe6ff" opacity=".8"/>
    <circle cx="22.4" cy="53.6" r=".9" fill="#c8f4ff" opacity=".75"/>
  </g>`;
}

// ---------------------------------------------------------------- CLERIC

export function clericDefs() {
  const c = 'cleric';
  return baseDefs(c, ['#f3cda5', '#d5a175', '#8d5c4a'])
    + lin(`${c}-tabard`, 0.08, 0.05, 0.92, 0.95, [[0, '#fdf3da'], [0.36, '#e8d7b4'], [0.72, '#ac9772'], [1, '#5e4f40']])
    + lin(`${c}-mail`, 0.08, 0.05, 0.92, 0.95, [[0, '#98a0b6'], [0.34, '#626a80'], [0.7, '#363c52'], [1, '#191d30']])
    + lin(`${c}-mailL`, 0, 0, 1, 1, [[0, '#ccd3e0'], [0.4, '#8b92a8'], [0.8, '#545b76'], [1, '#2b3149']])
    + lin(`${c}-crimson`, 0, 0, 1, 1, [[0, '#c2503e'], [0.5, '#8e2f2a'], [1, '#4a161c']])
    + lin(`${c}-hair`, 0.1, 0, 0.9, 1, [[0, '#8a6642'], [0.5, '#573c26'], [1, '#2a1c14']])
    + rad(`${c}-sunGlow`, 0.5, 0.5, 0.5, [[0, '#ffe9a8', 0.85], [0.45, '#f2bf5b', 0.34], [1, '#f2bf5b', 0]])
    + '<pattern id="cleric-mailP" width="2.6" height="2.2" patternUnits="userSpaceOnUse">'
    + '<path d="M0 1.1 Q.65 2.2 1.3 1.1 M1.3 1.1 Q1.95 2.2 2.6 1.1 M-.65 .25 Q0 1.35 .65 .25 M.65 .25 Q1.3 1.35 1.95 .25 M1.95 .25 Q2.6 1.35 3.25 .25" fill="none" stroke="#eef2fa" stroke-width=".42" opacity=".42"/>'
    + '<path d="M0 1.7 Q.65 2.8 1.3 1.7 M1.3 1.7 Q1.95 2.8 2.6 1.7" fill="none" stroke="#0a0c16" stroke-width=".4" opacity=".5"/></pattern>';
}

export function cleric() {
  let rays = '';
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const co = Math.cos(a), si = Math.sin(a);
    rays += `<path d="M${(48 + co * 5.2).toFixed(2)} ${(84.4 + si * 5.2).toFixed(2)} L${(48 + co * 7.8).toFixed(2)} ${(84.4 + si * 7.8).toFixed(2)}" stroke="url(#cleric-gold)" stroke-width="1.5" stroke-linecap="round"/>`;
  }
  const coifBack = 'M31.4 42 C30.2 28 36.6 17.4 48 16.6 C59.4 17.4 65.8 28 64.6 42 C64 50 64.4 59 68 70 L63 77 L33 77 L28 70 C31.6 59 32 50 31.4 42 Z';
  return `
  <g>
    <!-- mail coif: back and neck, before the head -->
    <path d="${coifBack}" fill="url(#cleric-mail)"/>
    <path d="${coifBack}" fill="url(#cleric-mailP)"/>
    <path d="M31 36 C30.6 27.6 34.4 21 40 17.6" fill="none" stroke="#ffe0a0" stroke-width="1.2" stroke-linecap="round" opacity=".6"/>
    <path d="M65 36 C65.4 27.6 61.6 21 56 17.6" fill="none" stroke="#86a8ee" stroke-width="1.1" stroke-linecap="round" opacity=".45"/>
    <!-- mail shoulder base -->
    <path d="M48 67 C37 67 20 69 12 78.6 C9 83.4 7.8 89.6 7.8 96 L88.2 96 C88.2 89.6 87 83.4 84 78.6 C76 69 59 67 48 67 Z" fill="url(#cleric-mail)"/>
    <path d="M48 67 C37 67 20 69 12 78.6 C9 83.4 7.8 89.6 7.8 96 L88.2 96 C88.2 89.6 87 83.4 84 78.6 C76 69 59 67 48 67 Z" fill="url(#cleric-mailP)"/>
    <!-- mail shoulder caps, outer edges -->
    <path d="M17 76.4 C11.6 80.6 9 86.4 8 93 L20.4 91.6 C21 86 24.4 80.6 28.6 76.6 Z" fill="url(#cleric-mailL)"/>
    <path d="M17 76.4 C11.6 80.6 9 86.4 8 93 L20.4 91.6 C21 86 24.4 80.6 28.6 76.6 Z" fill="url(#cleric-mailP)"/>
    <path d="M13.6 79 C11.4 83 10 87.6 9.6 92" fill="none" stroke="#ffe0a0" stroke-width="1.2" stroke-linecap="round" opacity=".75"/>
    <path d="M79 76.4 C84.4 80.6 87 86.4 88 93 L75.6 91.6 C75 86 71.6 80.6 67.4 76.6 Z" fill="#4b5270"/>
    <path d="M79 76.4 C84.4 80.6 87 86.4 88 93 L75.6 91.6 C75 86 71.6 80.6 67.4 76.6 Z" fill="url(#cleric-mailP)"/>
    <path d="M82.4 79.4 C84.6 83 86 87.2 86.4 91.6" fill="none" stroke="#86a8ee" stroke-width="1.1" stroke-linecap="round" opacity=".55"/>
    <!-- ivory tabard covering chest and shoulders -->
    <path d="M34 68.8 C28.4 70.6 25.6 74.6 24.4 79.6 C23 85.4 22 90.8 21.6 96 L74.4 96 C74 90.8 73 85.4 71.6 79.6 C70.4 74.6 67.6 70.6 62 68.8 L57 68.4 C55.4 73.8 52 77.6 48 77.6 C44 77.6 40.6 73.8 39 68.4 Z" fill="url(#cleric-tabard)"/>
    <path d="M31 71.4 C28 74.6 26.6 79 25.8 84" fill="none" stroke="#fff8e6" stroke-width="1.2" opacity=".55" stroke-linecap="round"/>
    <path d="M65 71.4 C68 74.6 69.4 79 70.2 84" fill="none" stroke="#4a3f3a" stroke-width="1.3" opacity=".45" stroke-linecap="round"/>
    <!-- crimson and gold trim along the tabard edges and neckline -->
    <path d="M24.8 79.4 C23.6 85 22.6 90.4 22.2 95.4" fill="none" stroke="#c2503e" stroke-width="1.8"/>
    <path d="M71.2 79.4 C72.4 85 73.4 90.4 73.8 95.4" fill="none" stroke="#8e2f2a" stroke-width="1.8"/>
    <path d="M39.4 69 C41 73.8 44.2 77 48 77 C51.8 77 55 73.8 56.6 69" fill="none" stroke="url(#cleric-gold)" stroke-width="1.5"/>
    <path d="M25.8 79.8 C24.6 85.2 23.6 90.4 23.2 95" fill="none" stroke="#ffe0a0" stroke-width=".6" opacity=".7"/>
    <!-- cloth folds -->
    <path d="M33 74 C32 80 31.4 88 31 95" fill="none" stroke="#fff8e6" stroke-width="1.1" opacity=".5" stroke-linecap="round"/>
    <path d="M62.6 74 C63.6 80 64.2 88 64.8 95" fill="none" stroke="#5a4b3e" stroke-width="1.2" opacity=".42" stroke-linecap="round"/>
    <path d="M40 84 C40.2 88 40.2 92 40 95" fill="none" stroke="#6a5a44" stroke-width=".9" opacity=".35" stroke-linecap="round"/>
    <path d="M56.4 80 C56.8 85 57.4 90 58 95" fill="none" stroke="#6a5a44" stroke-width=".9" opacity=".35" stroke-linecap="round"/>
    <!-- sun symbol on the tabard -->
    <circle cx="48" cy="84.4" r="10.4" fill="url(#cleric-sunGlow)"/>
    ${rays}
    <circle cx="48" cy="84.4" r="3.5" fill="url(#cleric-gold)"/>
    <circle cx="48" cy="84.4" r="3.5" fill="none" stroke="#fff3cf" stroke-width=".6" opacity=".75"/>
    <circle cx="47" cy="83.3" r="1.05" fill="#fff8dc" opacity=".9"/>
    <!-- neck -->
    <path d="${NECK_D}" fill="url(#cleric-skinSh)"/>
    <path d="M41.4 55.4 C44 61 52.6 61 55.2 55.6 L55.2 60.4 C52.6 65 44 65 41.4 60.2 Z" fill="#3a2630" opacity=".5"/>
    <!-- head -->
    ${earL('#cc976c')}
    <path d="${HEAD_D}" fill="url(#cleric-skin)"/>
    <path d="M35.4 44 C36.2 47.6 38.6 51.6 42 54.4 C39.2 51 37.2 47.4 36.4 43.6 Z" fill="#fbe0ba" opacity=".38"/>
    ${sideShadow('cleric', 0.38)}
    ${rimFace(0.55)}
    ${features('cleric', { iris: '#7a5a3a', brow: '#4a3322', browW: 1.8, brows: BROW_CALM, mouth: MOUTH_CALM })}
    <ellipse cx="40.4" cy="45.6" rx="2.4" ry="1.2" fill="#ffe6c2" opacity=".3" transform="rotate(-18 40.4 45.6)"/>
    <!-- tonsured crown: short brown ring, bare scalp on top -->
    <path d="M34 32.4 C33.6 24.2 38.8 16.6 48 16.4 C57.2 16.6 62.4 24.2 62 32.4 C61 27.4 58.6 24 55 22.4 C51.4 24.2 44.6 24.2 41 22.4 C37.4 24 35 27.4 34 32.4 Z" fill="url(#cleric-hair)"/>
    <ellipse cx="48" cy="19.2" rx="7.2" ry="2.8" fill="url(#cleric-skin)"/>
    <path d="M41.6 19 C43.6 17.8 47 17.6 49.4 17.8" fill="none" stroke="#fff0d4" stroke-width=".8" opacity=".6" stroke-linecap="round"/>
    <path d="M41 21.6 C44.4 22.6 51.6 22.6 55 21.6" fill="none" stroke="#2a1c14" stroke-width=".7" opacity=".45" stroke-linecap="round"/>
    <path d="M37.4 26.6 C38.8 24.4 41 22.8 43.4 22.2" fill="none" stroke="#b08a5e" stroke-width=".9" opacity=".6" stroke-linecap="round"/>
    <!-- mail coif bands framing the face, crown left open -->
    <path d="M39.4 20.2 C33.4 23 29.8 29.4 29.6 37 C29.4 45 30.2 53 28.4 61 C27.8 63.6 28 66.4 28.8 69 L35.2 69 C34.2 62 34.2 54 33.8 46 C33.6 41 34 36.4 35.4 32.6 C36.6 29 39.2 26 42.6 24.4 Z" fill="url(#cleric-mailL)"/>
    <path d="M39.4 20.2 C33.4 23 29.8 29.4 29.6 37 C29.4 45 30.2 53 28.4 61 C27.8 63.6 28 66.4 28.8 69 L35.2 69 C34.2 62 34.2 54 33.8 46 C33.6 41 34 36.4 35.4 32.6 C36.6 29 39.2 26 42.6 24.4 Z" fill="url(#cleric-mailP)"/>
    <path d="M56.6 20.2 C62.6 23 66.2 29.4 66.4 37 C66.6 45 65.8 53 67.6 61 C68.2 63.6 68 66.4 67.2 69 L60.8 69 C61.8 62 61.8 54 62.2 46 C62.4 41 62 36.4 60.6 32.6 C59.4 29 56.8 26 53.4 24.4 Z" fill="url(#cleric-mail)"/>
    <path d="M56.6 20.2 C62.6 23 66.2 29.4 66.4 37 C66.6 45 65.8 53 67.6 61 C68.2 63.6 68 66.4 67.2 69 L60.8 69 C61.8 62 61.8 54 62.2 46 C62.4 41 62 36.4 60.6 32.6 C59.4 29 56.8 26 53.4 24.4 Z" fill="url(#cleric-mailP)"/>
    <path d="M40 20.8 C34.6 23.6 31.4 29.4 31 36.4" fill="none" stroke="#ffe0a0" stroke-width="1.2" stroke-linecap="round" opacity=".8"/>
    <path d="M31.4 46 C31.4 53 30.6 60 29 66" fill="none" stroke="#ffe0a0" stroke-width=".9" opacity=".45" stroke-linecap="round"/>
    <path d="M56 20.8 C61.4 23.6 64.6 29.4 65 36.4" fill="none" stroke="#86a8ee" stroke-width="1.1" stroke-linecap="round" opacity=".55"/>
    <!-- soft shadow cast by the coif onto the temples -->
    <path d="M33.2 37 C33.4 32.4 35.6 28.4 39 26 C37.2 29.4 36.4 33 36.2 37.6 Z" fill="#2a2030" opacity=".5"/>
    <path d="M62.8 37 C62.6 32.4 60.4 28.4 57 26 C58.8 29.4 59.6 33 59.8 37.6 Z" fill="#1a1c34" opacity=".55"/>
  </g>`;
}
