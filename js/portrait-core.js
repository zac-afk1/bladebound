// Bladebound hero portraits: shared paint helpers and face anatomy.
// Imported by js/portrait.js through the per-class art modules.

export const VIEW = 96;

// ---------------------------------------------------------------- paint helpers

export function stops(list) {
  return list.map(([o, col, a]) =>
    `<stop offset="${o}" stop-color="${col}"${a == null ? '' : ` stop-opacity="${a}"`}/>`).join('');
}
export function lin(id, x1, y1, x2, y2, list) {
  return `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops(list)}</linearGradient>`;
}
export function linU(id, x1, y1, x2, y2, list) {
  return `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops(list)}</linearGradient>`;
}
export function rad(id, cx, cy, r, list) {
  return `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">${stops(list)}</radialGradient>`;
}

// ---------------------------------------------------------------- shared anatomy

// Head outline: skull, cheekbones, jaw and chin. Centred on x = 48, chin at y = 59.8.
export const HEAD_D = 'M33.4 36.2 C33 27 38.6 19.6 48 19.4 C57.4 19.6 63 27 62.6 36.2 C62.4 42 61.4 46.4 59.4 50.2 C57.4 54.2 54 59 48 59.8 C42 59 38.6 54.2 36.6 50.2 C34.6 46.4 33.6 42 33.4 36.2 Z';
export const NECK_D = 'M41.6 53 L40.8 66 C40.8 70 42.6 72.6 48 72.8 C53.4 72.6 55.2 70 55.2 66 L54.4 53 Z';
export const EAR_L_D = 'M34.4 38.4 C31.4 37 29.6 39.2 30.1 42.6 C30.6 45.8 32.4 47.8 35 47.4 Z';
export const EAR_R_D = 'M61.6 38.4 C64.6 37 66.4 39.2 65.9 42.6 C65.4 45.8 63.6 47.8 61 47.4 Z';

export function baseDefs(c, skin) {
  return lin(`${c}-skin`, 0.12, 0.04, 0.94, 0.94, [[0, skin[0]], [0.44, skin[1]], [1, skin[2]]])
    + lin(`${c}-skinSh`, 0.1, 0, 0.9, 1, [[0, skin[1]], [0.48, skin[2]], [1, '#5c3a44']])
    + lin(`${c}-gold`, 0, 0, 1, 1, [[0, '#fff0c0'], [0.32, '#f2bf5b'], [0.72, '#b07d2c'], [1, '#6e4a1c']])
    + linU(`${c}-rimG`, 4, 0, 38, 0, [[0, '#ffe6a8', 0.95], [0.5, '#f2bf5b', 0.55], [1, '#f2bf5b', 0]])
    + linU(`${c}-rimB`, 58, 0, 94, 0, [[0, '#6f92e0', 0], [0.6, '#6f92e0', 0.45], [1, '#a8c2f5', 0.7]]);
}

export function earL(fill) {
  return `<path d="${EAR_L_D}" fill="${fill}"/>`
    + '<path d="M33.2 39.9 C31.8 39.9 31.4 41.7 32 43.6 C32.4 44.9 33.3 45.6 34.2 45.5" fill="none" stroke="#8a5142" stroke-width=".8" opacity=".7" stroke-linecap="round"/>';
}
export function earR(fill) {
  return `<path d="${EAR_R_D}" fill="${fill}"/>`
    + '<path d="M62.8 39.9 C64.2 39.9 64.6 41.7 64 43.6 C63.6 44.9 62.7 45.6 61.8 45.5" fill="none" stroke="#5a3640" stroke-width=".8" opacity=".7" stroke-linecap="round"/>';
}

// Cool blue shadow hugging the right side of the face and jaw.
export function sideShadow(c, opacity = 0.4) {
  return `<path d="M55.4 25.4 C60 27.6 62.6 32 62.6 37 C62.4 43 61.4 47 59.4 50.6 C57.4 54.4 54 58.8 48.2 59.8 C52.2 57.6 55 54.6 56.6 51.8 C58.6 48.4 59.3 44.4 59.3 40 C59.3 34.8 58.4 30.4 55.4 25.4 Z" fill="#232b4c" opacity="${opacity}"/>`
    + `<path d="M35.8 47.4 C37.2 51.6 40.4 55.8 44.6 58.4 C41 58.4 37.6 54.6 35.8 50.6 Z" fill="#4a2a34" opacity="${opacity * 0.65}"/>`;
}

// Warm gold rim light on the left edge of the face.
export function rimFace(opacity = 0.6) {
  return `<path d="M34.6 31 C34.2 38.4 35.2 45 37.6 50 C38.8 52.4 40.2 54.8 42 57" fill="none" stroke="#ffe0a0" stroke-width="1.25" stroke-linecap="round" opacity="${opacity}"/>`;
}

// One eye: almond white, iris, pupil, catchlight, upper lid, lower lid crease.
export function eyeShape(cx, cy, iris, white, lid, glowId) {
  return `<path d="M${cx - 3.3} ${cy + 0.1} C${cx - 2} ${cy - 2.4} ${cx + 1.9} ${cy - 2.5} ${cx + 3.3} ${cy} C${cx + 2} ${cy + 1.9} ${cx - 1.9} ${cy + 2} ${cx - 3.3} ${cy + 0.1} Z" fill="${white}"/>`
    + (glowId ? `<circle cx="${cx + 0.1}" cy="${cy - 0.2}" r="4" fill="url(#${glowId})" opacity=".8"/>` : '')
    + `<circle cx="${cx + 0.15}" cy="${cy - 0.15}" r="1.62" fill="${iris}"/>`
    + `<circle cx="${cx + 0.15}" cy="${cy - 0.15}" r="1.62" fill="none" stroke="#180f14" stroke-width=".55"/>`
    + `<circle cx="${cx + 0.22}" cy="${cy - 0.1}" r=".74" fill="#100b0f"/>`
    + `<circle cx="${cx - 0.38}" cy="${cy - 0.72}" r=".5" fill="#fff8e8"/>`
    + `<path d="M${cx - 3.7} ${cy - 0.1} C${cx - 2} ${cy - 2.9} ${cx + 2} ${cy - 2.9} ${cx + 3.7} ${cy - 0.2}" fill="none" stroke="${lid}" stroke-width="1.3" stroke-linecap="round"/>`
    + `<path d="M${cx - 2.8} ${cy + 1.1} C${cx - 1.2} ${cy + 2.2} ${cx + 1.4} ${cy + 2.1} ${cx + 2.9} ${cy + 0.7}" fill="none" stroke="#6a3f36" stroke-width=".6" opacity=".55" stroke-linecap="round"/>`;
}

export const BROW_STERN = ['M37.2 36.3 C39.4 34.2 42.8 34.4 45.6 36.7', 'M58.8 36.3 C56.6 34.2 53.2 34.4 50.4 36.7'];
export const BROW_CALM = ['M37 35.9 C39.6 33.7 42.8 34 45.5 35.3', 'M59 35.9 C56.4 33.7 53.2 34 50.5 35.3'];
export const BROW_LOW = ['M37.4 37.2 C39.6 35.6 42.8 35.8 45.6 37.4', 'M58.6 37.2 C56.4 35.6 53.2 35.8 50.4 37.4'];

export const MOUTH_STERN = '<path d="M43.8 52.9 C45.4 51.8 47 52.2 48.2 52.5 C49.4 52.2 51 51.8 52.6 52.9 C51 53.6 49.6 53.3 48.2 53.3 C46.8 53.3 45.4 53.6 43.8 52.9 Z" fill="#9a5a52"/>'
  + '<path d="M43.4 52.9 C45.4 53.6 47 53.2 48.2 53.3 C49.6 53.2 51.2 53.6 53 52.6" fill="none" stroke="#3a1c20" stroke-width=".9" stroke-linecap="round"/>'
  + '<path d="M46 55.3 C47.2 56 49.4 56 50.6 55.1" fill="none" stroke="#7a463e" stroke-width="1.1" opacity=".5" stroke-linecap="round"/>'
  + '<ellipse cx="48.2" cy="54.5" rx="2.1" ry=".65" fill="#f2c4a4" opacity=".38"/>';

export const MOUTH_CALM = '<path d="M43.9 52.8 C45.4 52 47 52.3 48.2 52.5 C49.4 52.3 51 52 52.5 52.7 C51 53.5 49.6 53.3 48.2 53.3 C46.8 53.3 45.4 53.5 43.9 52.8 Z" fill="#a3605a"/>'
  + '<path d="M43.6 52.8 C45.6 53.5 47 53.2 48.2 53.3 C49.6 53.2 51 53.4 52.8 52.6" fill="none" stroke="#3a1c20" stroke-width=".85" stroke-linecap="round"/>'
  + '<path d="M46.2 55.2 C47.4 55.8 49.2 55.8 50.4 55" fill="none" stroke="#7a463e" stroke-width="1" opacity=".45" stroke-linecap="round"/>'
  + '<ellipse cx="48.2" cy="54.5" rx="2.1" ry=".6" fill="#f2c4a4" opacity=".35"/>';

// Eyes, sockets, brows, nose and mouth. Options pick the expression and eye colour.
export function features(c, o = {}) {
  const iris = o.iris || '#5d7f8d';
  const brow = o.brow || '#2c1c17';
  const browW = o.browW || 2;
  const brows = o.brows || BROW_STERN;
  const mouth = o.mouth || MOUTH_STERN;
  const glow = o.glow ? `${c}-eyeGlow` : '';
  return `<path d="M36.8 39.6 C38.4 36.4 43.4 36.4 45.8 39.4 C44 38.2 39.2 38.2 36.8 39.6 Z" fill="#3a2027" opacity=".5"/>`
    + '<path d="M51.2 39.4 C53.4 36.6 58 36.6 59.8 39.6 C57.4 38.4 53 38.4 51.2 39.4 Z" fill="#2a1c2c" opacity=".55"/>'
    + eyeShape(41.3, 41, iris, o.whiteL || '#e9dcc9', '#241518', glow)
    + eyeShape(54.7, 41, iris, o.whiteR || '#c6b6a8', '#241518', glow)
    + `<path d="${brows[0]}" fill="none" stroke="${brow}" stroke-width="${browW}" stroke-linecap="round"/>`
    + `<path d="${brows[1]}" fill="none" stroke="${brow}" stroke-width="${browW}" stroke-linecap="round"/>`
    + '<path d="M37.8 33.7 C40 32.3 42.6 32.5 44.8 33.8" fill="none" stroke="#ffe2bd" stroke-width=".9" opacity=".32" stroke-linecap="round"/>'
    + '<path d="M47.5 37.4 C47 40.6 46.6 44 46 46.8" fill="none" stroke="#ffe2bd" stroke-width="1" opacity=".5" stroke-linecap="round"/>'
    + '<path d="M49.6 37.6 C50.2 41 50.8 44.6 51.8 46.8 C51.2 48 50.4 48.6 49.4 48.8 C49.9 47.8 50 46.4 49.6 45 Z" fill="#3a2230" opacity=".5"/>'
    + '<path d="M45 47.8 C46 49 47.2 49.7 48.3 49.7 C49.5 49.7 50.7 49 51.4 47.6 C50.4 48.3 49.4 48.6 48.3 48.6 C47.2 48.6 46 48.3 45 47.8 Z" fill="#4a2528" opacity=".9"/>'
    + '<circle cx="46.4" cy="48.5" r=".62" fill="#2a1418" opacity=".85"/>'
    + '<circle cx="50.2" cy="48.5" r=".62" fill="#2a1418" opacity=".85"/>'
    + '<ellipse cx="47.2" cy="46.9" rx="1.3" ry=".9" fill="#ffe4c0" opacity=".45"/>'
    + mouth;
}

// Four-point metal glint with a soft halo. Used for the rogue dagger.
export function glint(c, x, y, r) {
  return `<circle cx="${x}" cy="${y}" r="${r * 2.2}" fill="url(#${c}-glint)"/>`
    + `<path d="M${x} ${y - r} L${x + r * 0.22} ${y - r * 0.22} L${x + r} ${y} L${x + r * 0.22} ${y + r * 0.22} L${x} ${y + r} L${x - r * 0.22} ${y + r * 0.22} L${x - r} ${y} L${x - r * 0.22} ${y - r * 0.22} Z" fill="#fff6d8"/>`
    + `<circle cx="${x}" cy="${y}" r="${r * 0.2}" fill="#ffffff"/>`;
}
