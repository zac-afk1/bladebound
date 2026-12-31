// Bladebound hero portraits: the warrior and rogue busts.
// Entry point is js/portrait.js.

import { HEAD_D, NECK_D, baseDefs, lin, linU, rad, earL, earR, sideShadow, rimFace, features, glint, BROW_STERN, BROW_LOW, MOUTH_STERN } from './portrait-core.js';

// ---------------------------------------------------------------- WARRIOR

export function warriorDefs() {
  const c = 'warrior';
  return baseDefs(c, ['#f4cca3', '#d39b6e', '#8a5647'])
    + lin(`${c}-armor`, 0.08, 0.05, 0.92, 0.95, [[0, '#7f8aa2'], [0.42, '#495168'], [0.78, '#252b3f'], [1, '#10131f']])
    + lin(`${c}-armorL`, 0, 0, 1, 1, [[0, '#c3ccdf'], [0.36, '#7c879f'], [0.74, '#3c445e'], [1, '#1d2233']])
    + lin(`${c}-armorR`, 0, 0, 1, 1, [[0, '#5f6a8c'], [0.45, '#2c3452'], [1, '#111527']])
    + lin(`${c}-plate`, 0.1, 0, 0.9, 1, [[0, '#9aa4ba'], [0.4, '#586176'], [0.8, '#2e3549'], [1, '#171b2a']])
    + lin(`${c}-hair`, 0.1, 0, 0.9, 1, [[0, '#6a4c38'], [0.5, '#3a281e'], [1, '#1a1210']])
    + lin(`${c}-beard`, 0.1, 0, 0.9, 1, [[0, '#7a563c'], [0.5, '#422d21'], [1, '#1c1311']]);
}

export function warrior() {
  return `
  <g>
    <!-- sword hilt rising behind the right pauldron -->
    <path d="M72 70.5 L81 46.6" stroke="#241a18" stroke-width="4.4" stroke-linecap="round"/>
    <path d="M72.6 69 L80.4 47.6" stroke="#6c472b" stroke-width="2.8" stroke-linecap="round"/>
    <path d="M74.6 63.4 l3.6 1.7 M75.9 59.8 l3.6 1.7 M77.2 56.2 l3.6 1.7" stroke="#2c1c14" stroke-width=".9" opacity=".8"/>
    <path d="M68.7 53.7 L86.5 60.2 L85.7 62.7 L67.9 56.2 Z" fill="url(#warrior-gold)"/>
    <path d="M69 54.8 L86 61" stroke="#fff0c0" stroke-width=".7" opacity=".75"/>
    <circle cx="79.9" cy="45.2" r="3.1" fill="url(#warrior-gold)"/>
    <circle cx="78.9" cy="44.2" r=".95" fill="#fff4cf" opacity=".85"/>
    <!-- breastplate and broad shoulders -->
    <path d="M48 67 C34 67 15 68.6 6.6 79 C3 84 1.6 90 1.6 96 L94.4 96 C94.4 90 93 84 89.4 79 C81 68.6 62 67 48 67 Z" fill="url(#warrior-armor)"/>
    <path d="M48 78 C44 82 40 88 38 96 L58 96 C56 88 52 82 48 78 Z" fill="#0d101a" opacity=".55"/>
    <path d="M48 79 L48 96" stroke="#0c0e17" stroke-width="1.2" opacity=".7"/>
    <!-- left pauldron (lit) -->
    <path d="M39.6 68.2 C30 66.8 15.6 69.4 7.6 78.4 C4.4 82.6 3.2 87.6 3.4 91.6 L22.8 90.2 C25.8 84.2 30.8 78 37.6 74.2 Z" fill="url(#warrior-armorL)"/>
    <path d="M8.2 78.8 C11.4 74.8 16.6 72 22 71" fill="none" stroke="#ffe6a8" stroke-width="1.1" stroke-linecap="round" opacity=".75"/>
    <path d="M3.6 91.4 C10 90.8 16.6 90.6 22.6 90" fill="none" stroke="#d9a441" stroke-width="1.5" opacity=".9"/>
    <path d="M3.2 91.6 C1.8 93.4 1.2 95 1.4 96 L22.8 96 C22.8 94 22.8 92 22.6 90.6 C16 90.8 9 91 3.2 91.6 Z" fill="#1a1f30"/>
    <path d="M10.6 73.8 C15 71.6 20.6 70.6 26 70.6" fill="none" stroke="#aeb9d0" stroke-width=".9" opacity=".5"/>
    <path d="M13 84.4 C16.4 82 20 80.6 23.6 80" fill="none" stroke="#ffe6b8" stroke-width=".9" opacity=".4" stroke-linecap="round"/>
    <path d="M6.6 86.4 C12 85.2 18 85.2 23 86.2" fill="none" stroke="#0c0e18" stroke-width="1" opacity=".5" stroke-linecap="round"/>
    <circle cx="18.6" cy="84.4" r="1.2" fill="#e8b658"/><circle cx="18.6" cy="84.4" r=".5" fill="#fff3cc" opacity=".8"/>
    <circle cx="9" cy="86.6" r="1" fill="#e8b658"/>
    <path d="M13 76 C15.4 80 16.6 84.6 16.8 89" fill="none" stroke="#141828" stroke-width="1" opacity=".6"/>
    <!-- right pauldron (shadow side) -->
    <path d="M56.4 68.2 C66 66.8 80.4 69.4 88.4 78.4 C91.6 82.6 92.8 87.6 92.6 91.6 L73.2 90.2 C70.2 84.2 65.2 78 58.4 74.2 Z" fill="url(#warrior-armorR)"/>
    <path d="M92.6 91.6 C92.8 86 91 80.4 87 75.4" fill="none" stroke="#86a8ee" stroke-width="1.2" stroke-linecap="round" opacity=".55"/>
    <path d="M73.4 90 C70.4 84 65.6 78.2 59 74.4" fill="none" stroke="#c8963e" stroke-width="1.3" opacity=".65"/>
    <path d="M92.8 91.6 C94.2 93.4 94.8 95 94.6 96 L73.2 96 C73.2 94 73.2 92 73.4 90.6 C80 90.8 87 91 92.8 91.6 Z" fill="#0e1120"/>
    <path d="M89.4 86.4 C84 85.2 78 85.2 73 86.2" fill="none" stroke="#070912" stroke-width="1.1" opacity=".6" stroke-linecap="round"/>
    <circle cx="78" cy="84.6" r="1.1" fill="#c8963e"/><circle cx="86.4" cy="86.4" r=".9" fill="#a87a30"/>
    <!-- gorget -->
    <path d="M35 68.6 C36.4 74.4 41.4 78.6 48 78.6 C54.6 78.6 59.6 74.4 61 68.6 L65 72.4 C62.6 80.6 55.6 84.8 48 84.8 C40.4 84.8 33.4 80.6 31 72.4 Z" fill="url(#warrior-plate)"/>
    <path d="M35 69 C36.4 74.8 41.4 79 48 79 C54.6 79 59.6 74.8 61 69" fill="none" stroke="url(#warrior-gold)" stroke-width="1.3"/>
    <path d="M32.6 73.6 C35.6 79.6 41.2 82.8 48 82.8 C54.8 82.8 60.4 79.6 63.4 73.6" fill="none" stroke="#0f121d" stroke-width="1" opacity=".65"/>
    <!-- neck -->
    <path d="${NECK_D}" fill="url(#warrior-skinSh)"/>
    <path d="M41 55.4 C43.6 60.8 52.4 60.8 55 55.4 L55 60.2 C52.4 64.8 43.6 64.8 41 60.2 Z" fill="#3a2430" opacity=".55"/>
    <path d="M42.6 61 L42.4 68" stroke="#ffe0b6" stroke-width="1" opacity=".28" stroke-linecap="round"/>
    <!-- head -->
    ${earR('#7c4c50')}${earL('#c98f68')}
    <path d="${HEAD_D}" fill="url(#warrior-skin)"/>
    <path d="M35.4 44 C36.2 47.6 38.6 51.6 42 54.4 C39.2 51 37.2 47.4 36.4 43.6 Z" fill="#f8d7ae" opacity=".38"/>
    ${sideShadow('warrior', 0.42)}
    ${rimFace(0.6)}
    ${features('warrior', { iris: '#5d7f8d', brow: '#2a1a15', browW: 2.1, brows: BROW_STERN, mouth: MOUTH_STERN })}
    <!-- cheekbone and brow highlights -->
    <ellipse cx="40.4" cy="45.6" rx="2.5" ry="1.3" fill="#ffe3bd" opacity=".32" transform="rotate(-18 40.4 45.6)"/>
    <path d="M44.8 43 C45.4 46.2 45.2 49.6 44.4 52.2" fill="none" stroke="#7a4436" stroke-width=".8" opacity=".35" stroke-linecap="round"/>
    <!-- short cropped hair -->
    <path d="M33.4 38.4 C32.2 28.4 37.4 18.4 48 18.2 C58.6 18.4 63.8 28.4 62.6 38.4 C62 32.4 60.2 28.4 57 26.2 C55.6 27.4 53.6 27.8 51.6 27.2 C48.4 28.2 44.4 28.2 41 27 C39.6 27.6 38.4 27.6 37.2 26.8 C34.8 29.4 33.8 33.4 33.4 38.4 Z" fill="url(#warrior-hair)"/>
    <path d="M35.8 32.4 C37 27.6 40.6 23.6 45.4 22" fill="none" stroke="#9a7650" stroke-width="1.1" opacity=".65" stroke-linecap="round"/>
    <path d="M38.8 25.8 C41.6 23.6 44.8 22.6 47.8 22.4" fill="none" stroke="#b08a5e" stroke-width=".8" opacity=".5" stroke-linecap="round"/>
    <path d="M52 23.6 C55 24.6 57.8 27 59.4 30.6" fill="none" stroke="#14100f" stroke-width="1" opacity=".6" stroke-linecap="round"/>
    <!-- short full beard: jaw, chin and moustache -->
    <path d="M34.2 42.4 C33.6 48.6 35.6 53.8 38.8 57.6 C41.2 60.8 44.4 63 48.2 63.2 C52 63 55.2 60.8 57.6 57.6 C60.8 53.8 62.8 48.6 62.2 42.4 C61.8 46.2 60.8 48.8 59.6 50.4 C58.2 49 56.4 49.6 55 51.4 C53.6 50.4 51 50 48.2 50 C45.4 50 42.8 50.4 41.4 51.4 C40 49.6 38.2 49 36.8 50.4 C35.6 48.8 34.6 46.2 34.2 42.4 Z" fill="url(#warrior-beard)"/>
    <path d="M36 49.6 C36.8 53.8 39.4 57.8 43 60.4 C40 57 37.6 53.4 36.8 49.8 Z" fill="#f2cba2" opacity=".22"/>
    <path d="M38.6 52.6 C40.6 57 43.6 60 47.2 61.6" fill="none" stroke="#b48a5c" stroke-width="1" opacity=".5" stroke-linecap="round"/>
    <path d="M42.4 58.2 C44 60.4 46.4 61.8 48.4 62.2" fill="none" stroke="#c69a68" stroke-width=".8" opacity=".45" stroke-linecap="round"/>
    <path d="M54.4 54.6 C55.4 57.6 53.6 60.4 50.6 61.8" fill="none" stroke="#120d0d" stroke-width="1" opacity=".6" stroke-linecap="round"/>
    <path d="M44.2 51.8 C46 50.9 50.4 50.9 52.2 51.8 C50.4 52.6 46 52.6 44.2 51.8 Z" fill="#8a6444" opacity=".85"/>
    <!-- scar across the left brow and cheek -->
    <path d="M39 32.8 C38.8 36.2 39.8 39.6 41.2 43.2" fill="none" stroke="#6a3230" stroke-width="2.2" opacity=".38" stroke-linecap="round"/>
    <path d="M38.8 33.2 C38.6 36.4 39.6 39.8 41 43.2" fill="none" stroke="#f6d0ae" stroke-width="1" opacity=".9" stroke-linecap="round"/>
    <path d="M39.2 36.2 l2 -.5 M39.8 39.2 l2 -.5" stroke="#f6d0ae" stroke-width=".7" opacity=".75" stroke-linecap="round"/>
  </g>`;
}

// ---------------------------------------------------------------- ROGUE

export function rogueDefs() {
  const c = 'rogue';
  return baseDefs(c, ['#f1ceb0', '#d2a384', '#8a6058'])
    + lin(`${c}-hood`, 0.1, 0.05, 0.92, 0.95, [[0, '#4a3f5a'], [0.34, '#2c2638'], [0.7, '#191624'], [1, '#0b0a13']])
    + lin(`${c}-leather`, 0.08, 0.05, 0.92, 0.95, [[0, '#3c3248'], [0.4, '#221d2e'], [0.8, '#12101a'], [1, '#08070d']])
    + linU(`${c}-half`, 45, 0, 64, 0, [[0, '#0c0e1c', 0], [0.3, '#0c0e1c', 0.45], [0.58, '#080a16', 0.82], [1, '#07080f', 0.93]])
    + linU(`${c}-topSh`, 0, 20, 0, 34, [[0, '#0a0a16', 0.9], [1, '#0a0a16', 0]])
    + lin(`${c}-steel`, 0, 0, 1, 1, [[0, '#f4f8ff'], [0.3, '#b9c8de'], [0.65, '#6c7f9e'], [1, '#38455e']])
    + rad(`${c}-glint`, 0.5, 0.5, 0.5, [[0, '#fff3c8', 0.95], [0.35, '#ffe08a', 0.55], [1, '#ffe08a', 0]])
    + `<clipPath id="${c}-clip"><path d="M32.6 40.4 C32.4 28.8 38.4 20.6 48 20.6 C57.6 20.6 63.6 28.8 63.4 40.4 C63.2 48.6 59.6 56.2 53.6 61 L42.4 61 C36.4 56.2 32.8 48.6 32.6 40.4 Z"/></clipPath>`;
}

export function rogue() {
  return `
  <g>
    <!-- pointed hood, back shape, peak leaning right -->
    <path d="M60 6 C52 7.4 39 11.4 32.2 19.4 C26 26.8 23 36.6 23.6 46.4 C24 53.4 27 59.8 32 64.8 L64 64.8 C69 59.8 72 53.4 72.4 46.4 C73 36.4 69.8 27 64.6 20.6 C62.6 18 61.6 13 60 6 Z" fill="url(#rogue-hood)"/>
    <path d="M57.4 9.8 C55 16 54.6 21.6 55.8 27" fill="none" stroke="#0a0913" stroke-width="1.2" stroke-linecap="round" opacity=".6"/>
    <path d="M56.6 10.2 C51.4 12.8 44.6 15.8 39 20.8" fill="none" stroke="#8f7ba6" stroke-width="1" opacity=".4" stroke-linecap="round"/>
    <path d="M58.8 8 C51.4 9.6 40.4 13 33.8 20 C28 26.4 25.4 34.6 25.4 42.6" fill="none" stroke="#ffe0a0" stroke-width="1.3" stroke-linecap="round" opacity=".72"/>
    <path d="M24.6 48.4 C25.4 54.6 28 60 32.4 64.4" fill="none" stroke="#f2bf5b" stroke-width="1.1" stroke-linecap="round" opacity=".5"/>
    <path d="M71.6 48 C71 54.6 68.4 60 64 64.4" fill="none" stroke="#88a8ee" stroke-width="1.2" stroke-linecap="round" opacity=".5"/>
    <path d="M66.6 28 C68.2 33 68.8 38.4 68.4 43.6" fill="none" stroke="#0a0913" stroke-width="1.2" stroke-linecap="round" opacity=".5"/>
    <path d="M30.6 40 C31 46 32.8 51.4 35.6 55.8" fill="none" stroke="#0d0b16" stroke-width="1.3" stroke-linecap="round" opacity=".55"/>
    <path d="M66.8 42 C66.4 47.4 64.8 52 62 56" fill="none" stroke="#08070e" stroke-width="1.5" stroke-linecap="round" opacity=".65"/>
    <!-- lean shoulders and leather jerkin -->
    <path d="M48 65.6 C38 65.6 21 67.4 13.6 77.4 C10.6 82 9.4 88.6 9.4 96 L86.6 96 C86.6 88.6 85.4 82 82.4 77.4 C75 67.4 58 65.6 48 65.6 Z" fill="url(#rogue-leather)"/>
    <path d="M16 78 C20.6 73.6 27 71.6 33 71" fill="none" stroke="#ffe0a0" stroke-width="1.2" stroke-linecap="round" opacity=".6"/>
    <path d="M80 78 C75.4 73.6 69 71.6 63 71" fill="none" stroke="#7d9ce6" stroke-width="1.2" stroke-linecap="round" opacity=".45"/>
    <!-- crossed chest straps -->
    <path d="M22 73.6 C34 78.6 50 86.6 66 96 L76.6 96 C60 85.4 42 76.6 30 70.6 Z" fill="#4a3a2e"/>
    <path d="M23.4 74.8 C35 80 50.4 87.6 65.4 96" fill="none" stroke="#8a6c48" stroke-width=".9" opacity=".65"/>
    <path d="M74 73.6 C62 78.6 46 86.6 30 96 L19.4 96 C36 85.4 54 76.6 66 70.6 Z" fill="#2c221d"/>
    <path d="M72.6 74.8 C61 80 45.6 87.6 30.6 96" fill="none" stroke="#6a5140" stroke-width=".9" opacity=".45"/>
    <rect x="42.4" y="82.2" width="6.4" height="6.4" rx="1.2" fill="url(#rogue-gold)" transform="rotate(38 45.6 85.4)"/>
    <rect x="44.4" y="84" width="2.4" height="2.8" rx=".6" fill="#1a1418" transform="rotate(38 45.6 85.4)"/>
    <circle cx="61" cy="80.6" r="1" fill="#e8b658"/><circle cx="33" cy="82.6" r=".9" fill="#c8963e"/>
    <path d="M48 88 C48.4 91 49.6 93.6 51.6 96 M42.4 88.4 C41.6 91.4 39.8 94 37.2 96" fill="none" stroke="#07060c" stroke-width="1" opacity=".6" stroke-linecap="round"/>
    <!-- neck -->
    <path d="${NECK_D}" fill="url(#rogue-skinSh)"/>
    <path d="M41.4 55.4 C44 61 52.6 61 55.2 55.6 L55.2 60.8 C52.6 65.6 44 65.6 41.4 60.6 Z" fill="#2c1e2c" opacity=".62"/>
    <!-- hood shadow opening -->
    <path d="M32.8 40.6 C32.4 29 38.4 21 48 21 C57.6 21 63.6 29 63.2 40.6 C63 48.6 59.4 56 53.4 60.8 L42.6 60.8 C36.6 56 33 48.6 32.8 40.6 Z" fill="#090812"/>
    <!-- head -->
    ${earL('#c08a6a')}
    <path d="${HEAD_D}" fill="url(#rogue-skin)"/>
    <path d="M35.6 44.4 C36.4 48 38.6 52 42 54.8 C39.2 51.2 37.2 47.6 36.4 43.8 Z" fill="#fbe0c0" opacity=".4"/>
    ${rimFace(0.35)}
    ${features('rogue', { iris: '#7c9a5a', brow: '#21161a', browW: 1.8, brows: BROW_LOW, mouth: '<path d="M44 52.9 C45.6 52.1 47 52.3 48.2 52.6 C49.4 52.3 51 52 52.6 52.6 C51.2 53.4 49.6 53.3 48.2 53.3 C46.8 53.3 45.4 53.5 44 52.9 Z" fill="#a05e58"/><path d="M43.7 52.9 C45.6 53.5 47 53.2 48.2 53.3 C49.6 53.2 51.2 53.4 52.9 52.4" fill="none" stroke="#3a1c20" stroke-width=".85" stroke-linecap="round"/><path d="M46.4 55.2 C47.4 55.7 49 55.7 50.2 55" fill="none" stroke="#7a463e" stroke-width=".9" opacity=".45" stroke-linecap="round"/>' })}
    <ellipse cx="40.2" cy="45.8" rx="2.3" ry="1.2" fill="#ffe6c6" opacity=".3" transform="rotate(-18 40.2 45.8)"/>
    <!-- dark hair fringe under the hood -->
    <path d="M33.8 38.6 C34.6 30 39.6 22.6 48 22.2 C56.4 22.6 61.4 30 62.2 38.6 C60.6 32.4 57.4 28 53 26.6 C50.6 29.4 46.4 30.6 41.6 29.6 C38.6 32 36 35.6 33.8 38.6 Z" fill="#17131f"/>
    <path d="M42.2 29.4 C44 32 47.6 32.6 51 31.2 C48.4 33.8 43.6 33.4 41 30.6 Z" fill="#241e30"/>
    <!-- deep shadow over the right half of the face, kept inside the hood opening -->
    <g clip-path="url(#rogue-clip)">
      <path d="M46.6 14 C47.8 25 48 35 46.8 45 C46.2 51 47.8 57 49.2 64 L72 64 L72 14 Z" fill="url(#rogue-half)"/>
      <path d="M32 33.4 C34 27 40 23 48 22.8 C56 23 61.4 26.6 62.8 32.4 C59 28.6 53.6 27.4 48 28 C42 28.6 36.6 30.4 32 33.4 Z" fill="url(#rogue-topSh)"/>
      <ellipse cx="54.8" cy="41.2" rx="5.4" ry="4.2" fill="#080a15" opacity=".38"/>
    </g>
    <!-- hood rim overlapping the brow -->
    <path d="M32.4 38.4 C31.6 28.4 37.4 19.8 47.6 18.8 C57.4 19.4 63.8 27.2 63.8 37 C63.6 33 60.6 27.6 55.6 25 C51.6 26.8 44.4 26.8 40.4 24.8 C36.2 27.6 33.6 32.6 32.4 38.4 Z" fill="url(#rogue-hood)"/>
    <path d="M32.8 36 C33.2 28 38.4 21.2 47.2 20" fill="none" stroke="#ffdf9a" stroke-width="1.1" stroke-linecap="round" opacity=".65"/>
    <path d="M33.2 40 C32.2 47 34 53 37.6 57.6" fill="none" stroke="#f2bf5b" stroke-width=".9" opacity=".4" stroke-linecap="round"/> 
    <!-- shadow of the hood across the eyes -->
    <path d="M33 34.4 C34.4 29.6 40 26.4 46.4 26 C52 26.2 57.6 28.4 60.6 32.4 C57 30 52 29.6 47 30.6 C41.6 31.4 36.6 33 33 34.4 Z" fill="#0a0914" opacity=".45"/>
    <!-- dagger with a steel glint, lower right -->
    <path d="M61.4 65.4 L64.2 70 L82.4 89.6 L86 86.2 L66.4 67.2 Z" fill="url(#rogue-steel)"/>
    <path d="M62.4 66.4 L84.6 87.8" fill="none" stroke="#ffffff" stroke-width=".9" opacity=".85" stroke-linecap="round"/>
    <path d="M66.6 70 L83 87.6" fill="none" stroke="#2a3550" stroke-width=".7" opacity=".7"/>
    <path d="M83.4 81.4 L91 88.6 L88.4 91.2 L80.8 84 Z" fill="url(#rogue-gold)"/>
    <path d="M85.6 85.6 L89.6 89.4 L75 96 L70.6 96 Z" fill="#3a2a24"/>
    <path d="M86 86.8 L74 96" fill="none" stroke="#6f5236" stroke-width=".8" opacity=".7"/>
    ${glint('rogue', 62.4, 66.6, 6.2)}
    <circle cx="70.6" cy="74" r="1" fill="#fff3c8" opacity=".85"/>
  </g>`;
}
