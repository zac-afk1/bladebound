// Bladebound — live 3D hero preview widget for the character sheet.
// Own renderer, transparent background, slow turntable, drag to turn, tap to swing.
// Fail-soft: a code-drawn hooded silhouette shows while the model loads, when
// WebGL is unavailable, or when anything throws.
//
// API (exact contract):
//   import { mountHeroPreview } from './hero-preview.js';
//   const view = mountHeroPreview(containerEl, { classId: 'warrior', gear: state.equipped || null });
//   view.setClass('mage');   // swap the body and weapon when the class changes
//   view.setGear(gear);      // optional state.equipped object; null = plain class look
//   view.setSpin(true);      // default true: slow turntable rotation; false = hold still
//   view.setActive(true);    // true starts the render loop, false stops it
//   view.dispose();          // stop loop, remove listeners, dispose renderer and model
//
// Needs the page import map for js/glb.js ("three" and "three/addons/"). Both
// index.html and preview-hero.html already have it.

import * as THREE from './vendor/three.module.js';
import { makeHeroModel, preloadHeroAssets, isHeroReady, onHeroReady } from './hero-real.js';
import { playClip } from './glb.js';

const CSS_ID = 'hero-preview-css';
const CSS_HREF = './css/hero-preview.css';
const CLASS_IDS = ['warrior', 'rogue', 'mage', 'cleric'];
const CLASS_NAMES = { warrior: 'Warrior', rogue: 'Rogue', mage: 'Mage', cleric: 'Cleric' };
const DEFAULT_CLASS = 'warrior';
const IDLE_CLIPS = ['SwordIdle', 'Idle'];
const ATTACK_CLIPS = ['Slash_A', 'Heavy'];

// Framing: world height/width the camera must show. The hero stands at y = 0 and
// is about 2.0 tall. The top margin leaves room for the mage hat (about 2.6), and
// the bottom margin leaves room for the mage robe, which dips below the feet line.
const LOOK_Y = 1.32;
const FIT_HEIGHT = 2.76;
const FIT_WIDTH = 2.3;
const CAM_DIR = new THREE.Vector3(0.17, 0.16, 1).normalize();
const TARGET = new THREE.Vector3(0, LOOK_Y, 0);

const SPIN_SPEED = 0.4;        // radians per second
const START_YAW = 0.72;        // slight three-quarter start, facing into the key light
const DRAG_RAD_PER_PX = 0.011; // turntable turn per dragged pixel
const TAP_SLOP = 7;            // px of movement still counted as a tap
const MAX_DPR = 2;

// Worn gear look per rarity. Kept local so the preview stays light; these match
// the colours in js/loot.js. Unknown rarities fall back to the plain class look.
const GEAR_SLOTS = ['weapon', 'armour', 'helm', 'ring'];
const RARITY_LOOK = {
  common: { main: 0xe9edf4, trim: 0xb9c2d0 },
  uncommon: { main: 0x5fe085, trim: 0x39b85f },
  rare: { main: 0x58a8ff, trim: 0x2f7de0 },
  epic: { main: 0xcb7bff, trim: 0xffd166 },
};
const REST_BONES = ['spine_02', 'spine_03', 'upperarm_l', 'upperarm_r', 'Head', 'hand_r', 'hand_l'];

/** Read state.equipped safely: null/undefined/junk = plain class look, never throw. */
function readGearState(raw) {
  try {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const out = {};
    for (const slot of GEAR_SLOTS) {
      let item;
      try { item = raw[slot]; } catch (e) { item = undefined; }
      if (item === null || item === undefined) { out[slot] = { state: 'empty' }; continue; }
      if (typeof item !== 'object' || Array.isArray(item)) { out[slot] = { state: 'invalid' }; continue; }
      let rarity = null;
      try { rarity = item.rarity; } catch (e) { rarity = null; }
      if (typeof rarity !== 'string' || !Object.prototype.hasOwnProperty.call(RARITY_LOOK, rarity)) {
        out[slot] = { state: 'invalid' };
        continue;
      }
      out[slot] = { state: 'worn', rarity };
    }
    return out;
  } catch (e) {
    return null;
  }
}

const liveViews = new Set();
let readyHooked = false;
let uidSeq = 0;
let webglProbe = null;

// ---------------------------------------------------------------- helpers

function normalizeClass(id) {
  const key = String(id === undefined || id === null ? '' : id).trim().toLowerCase();
  return CLASS_IDS.indexOf(key) >= 0 ? key : DEFAULT_CLASS;
}

function ensureCss() {
  try {
    if (document.getElementById(CSS_ID)) return;
    const link = document.createElement('link');
    link.id = CSS_ID;
    link.rel = 'stylesheet';
    link.href = CSS_HREF;
    (document.head || document.documentElement).appendChild(link);
  } catch (e) { /* styling is optional */ }
}

function webglAvailable() {
  if (webglProbe !== null) return webglProbe;
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl') || probe.getContext('experimental-webgl');
    webglProbe = !!gl;
    if (gl) {
      const lose = gl.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();
    }
  } catch (e) {
    webglProbe = false;
  }
  return webglProbe;
}

function hookReady() {
  if (readyHooked) return;
  readyHooked = true;
  try {
    onHeroReady(() => {
      for (const v of Array.from(liveViews)) {
        try { v._onAssetsReady(); } catch (e) { /* ignore */ }
      }
    });
  } catch (e) { /* ignore */ }
}

function fallbackSvg(uid) {
  const g = (name) => `url(#${uid}-${name})`;
  const cloak = 'M84 82 C68 86 56 94 52 110 C48 132 54 168 56 200 C57 216 58 230 60 240 L98 240 L110 229 L122 240 L160 240 C162 230 163 216 164 200 C166 168 172 132 168 110 C164 94 152 86 136 82 Z';
  const hood = 'M112 27 C99 33 87 50 83 76 C82 82 85 87 92 87 L132 87 C139 87 142 82 141 76 C137 50 125 33 112 27 Z';
  const face = 'M112 48 C103 53 97 65 98 77 C99 86 105 93 112 93 C119 93 125 86 126 77 C127 65 121 53 112 48 Z';
  return `<svg class="hero-preview__art" viewBox="0 0 220 260" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">
  <defs>
    <radialGradient id="${uid}-torch" cx="64%" cy="38%" r="62%">
      <stop offset="0" stop-color="#ffb066" stop-opacity=".46"/>
      <stop offset=".45" stop-color="#c8612a" stop-opacity=".18"/>
      <stop offset="1" stop-color="#c8612a" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="${uid}-cool" cx="28%" cy="46%" r="56%">
      <stop offset="0" stop-color="#5677c8" stop-opacity=".34"/>
      <stop offset="1" stop-color="#5677c8" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="${uid}-cloak" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#34364d"/>
      <stop offset=".42" stop-color="#191b2b"/>
      <stop offset="1" stop-color="#090a12"/>
    </linearGradient>
    <linearGradient id="${uid}-rim" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#5677c8" stop-opacity=".75"/>
      <stop offset=".32" stop-color="#5677c8" stop-opacity="0"/>
      <stop offset=".68" stop-color="#ffb066" stop-opacity="0"/>
      <stop offset="1" stop-color="#ffb066" stop-opacity=".85"/>
    </linearGradient>
    <radialGradient id="${uid}-face" cx="68%" cy="76%" r="70%">
      <stop offset="0" stop-color="#ffb066" stop-opacity=".55"/>
      <stop offset=".45" stop-color="#7a3a1c" stop-opacity=".35"/>
      <stop offset="1" stop-color="#05060b" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="${uid}-gold" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ffe3a3"/>
      <stop offset=".5" stop-color="#f2bf5b"/>
      <stop offset="1" stop-color="#8a6426"/>
    </linearGradient>
    <linearGradient id="${uid}-steel" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#8ea0bd"/>
      <stop offset=".45" stop-color="#e8eef8"/>
      <stop offset=".6" stop-color="#ffd9a8"/>
      <stop offset="1" stop-color="#6d7c98"/>
    </linearGradient>
    <linearGradient id="${uid}-floor" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#000" stop-opacity=".62"/>
      <stop offset="1" stop-color="#000" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <ellipse class="hp-glow hp-glow--cool" cx="64" cy="122" rx="70" ry="90" fill="${g('cool')}"/>
  <ellipse class="hp-glow hp-glow--warm" cx="140" cy="104" rx="82" ry="92" fill="${g('torch')}"/>
  <ellipse cx="110" cy="244" rx="68" ry="9" fill="${g('floor')}"/>
  <path d="${cloak}" fill="${g('cloak')}"/>
  <path d="${cloak}" fill="${g('rim')}" opacity=".55"/>
  <path d="M98 96 C94 132 90 184 90 236 M124 96 C128 132 132 184 134 236" fill="none" stroke="#04050a" stroke-opacity=".5" stroke-width="2.4" stroke-linecap="round"/>
  <path d="M60 166 C86 174 134 174 160 166" fill="none" stroke="${g('gold')}" stroke-width="3.4" stroke-linecap="round" opacity=".8"/>
  <path d="M52 112 C58 100 70 92 84 87" fill="none" stroke="${g('gold')}" stroke-width="3" stroke-linecap="round" opacity=".65"/>
  <path d="M136 87 C150 92 162 100 168 112" fill="none" stroke="${g('gold')}" stroke-width="3" stroke-linecap="round" opacity=".95"/>
  <circle cx="110" cy="133" r="5.5" fill="${g('gold')}"/>
  <rect x="106" y="137" width="8" height="23" rx="3" fill="#2b1d15"/>
  <rect x="86" y="158" width="48" height="8" rx="4" fill="${g('gold')}"/>
  <path d="M110 166 L117 174 L115 226 L110 243 L105 226 L103 174 Z" fill="${g('steel')}"/>
  <path d="M113 175 L111.5 226" fill="none" stroke="#ffe7c4" stroke-opacity=".7" stroke-width="1.4" stroke-linecap="round"/>
  <path d="${hood}" fill="${g('cloak')}"/>
  <path d="${hood}" fill="${g('rim')}" opacity=".6"/>
  <path d="${face}" fill="#05060b"/>
  <path d="${face}" fill="${g('face')}"/>
  <path d="M112 29 C121 36 131 50 136 70" fill="none" stroke="#ffb066" stroke-opacity=".38" stroke-width="2" stroke-linecap="round"/>
  <path d="M112 29 C103 36 93 50 88 70" fill="none" stroke="#5677c8" stroke-opacity=".45" stroke-width="2" stroke-linecap="round"/>
</svg>`;
}

// ---------------------------------------------------------------- view

function createView(container, options) {
  const opts = options && typeof options === 'object' ? options : {};
  let classId = normalizeClass(opts.classId);
  let spin = opts.spin !== false;
  let active = opts.active !== false;

  let alive = true;
  let inView = true;
  let yaw = START_YAW;
  let renderer = null;
  let scene = null;
  let camera = null;
  let pivot = null;
  let model = null;
  let mixer = null;
  let clips = [];
  let attackAction = null;
  let rafId = 0;
  let lastTime = 0;
  let contextLost = false;
  let broken = false;
  let ro = null;
  let io = null;
  let lastW = 0;
  let lastH = 0;
  let lastDpr = 0;
  const drag = { down: false, id: null, lastX: 0, lastY: 0, moved: 0 };

  // Worn gear overlays. These own their geometries and materials, so the hero
  // body and the shared hero-real.js palette are never changed.
  let gearState = readGearState(opts.gear);
  let gearRoots = [];
  let gearGeos = new Set();
  let gearMats = new Set();
  let restBones = new Map();
  const _gMat = new THREE.Matrix4();

  const uid = 'hp' + (++uidSeq).toString(36);
  ensureCss();

  // ---- DOM: one root, one fallback silhouette, one canvas
  const root = document.createElement('div');
  root.className = 'hero-preview';
  root.setAttribute('data-class', classId);
  root.innerHTML = `
    <div class="hero-preview__fallback" aria-hidden="true">${fallbackSvg(uid)}</div>
    <canvas class="hero-preview__canvas"></canvas>
    <div class="hero-preview__vignette" aria-hidden="true"></div>`;
  const canvas = root.querySelector('canvas');
  const labelCanvas = () => {
    try {
      canvas.setAttribute('role', 'img');
      canvas.setAttribute('aria-label',
        `3D preview of the ${CLASS_NAMES[classId] || 'hero'} hero. Drag to turn the hero. Tap to swing the weapon.`);
    } catch (e) { /* ignore */ }
  };
  labelCanvas();
  container.appendChild(root);

  const setLive = (on) => {
    try { root.classList.toggle('is-live', !!on); } catch (e) { /* ignore */ }
  };

  // ---- three.js stage
  function setupStage() {
    const r = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
    r.setClearColor(0x000000, 0);
    r.shadowMap.enabled = false;
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.25;

    const s = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 40);
    cam.position.set(0, 2.2, 6);
    cam.lookAt(TARGET);

    const p = new THREE.Group();
    p.name = 'heroTurntable';
    s.add(p);

    // Moody dark fantasy: dim hemisphere, warm torch key from front-right above,
    // cool blue rim from back-left.
    s.add(new THREE.HemisphereLight(0x36457a, 0x150e0d, 0.5));
    const key = new THREE.DirectionalLight(0xffb066, 3.0);
    key.position.set(2.4, 3.2, 2.8);
    s.add(key);
    const rim = new THREE.DirectionalLight(0x5677c8, 2.0);
    rim.position.set(-2.8, 2.4, -1.8);
    s.add(rim);

    renderer = r;
    scene = s;
    camera = cam;
    pivot = p;
    applyYaw();
  }

  function applyYaw() {
    if (pivot) pivot.rotation.y = yaw;
  }

  function frameCamera(aspect) {
    const a = Math.max(0.25, aspect || 1);
    camera.aspect = a;
    const vf = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    const distH = (FIT_HEIGHT / 2) / vf;
    const distW = (FIT_WIDTH / 2) / (vf * a);
    const dist = Math.max(distH, distW);
    camera.position.copy(CAM_DIR).multiplyScalar(dist).add(TARGET);
    camera.lookAt(TARGET);
    camera.updateProjectionMatrix();
  }

  function resize() {
    if (!alive || !renderer || !camera) return;
    const w = Math.round(root.clientWidth || container.clientWidth || 0);
    const h = Math.round(root.clientHeight || container.clientHeight || 0);
    if (w < 2 || h < 2) return;
    const dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1);
    if (w === lastW && h === lastH && dpr === lastDpr) return;
    lastW = w;
    lastH = h;
    lastDpr = dpr;
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    frameCamera(w / h);
    drawOnce();
  }

  // ---- model + animation
  function clipExists(name) {
    return !!(clips && clips.length && THREE.AnimationClip.findByName(clips, name));
  }

  function pickClip(list) {
    for (let i = 0; i < list.length; i++) {
      if (clipExists(list[i])) return list[i];
    }
    return null;
  }

  function startIdle(fade) {
    if (!mixer) return;
    const name = pickClip(IDLE_CLIPS);
    if (!name) return;
    try { playClip(mixer, clips, name, { loop: true, fade, restart: true }); } catch (e) { /* ignore */ }
  }

  function onFinished(e) {
    if (attackAction && e && e.action === attackAction) {
      attackAction = null;
      startIdle(0.2);
    }
  }

  function playAttack() {
    if (!alive || broken || !mixer) return;
    const name = pickClip(ATTACK_CLIPS);
    if (!name) return;
    let action = null;
    try {
      action = playClip(mixer, clips, name, { loop: false, fade: 0.08, timeScale: 1.1, restart: true });
    } catch (e) { action = null; }
    if (action) attackAction = action;
  }

  function dropModel() {
    attackAction = null;
    try { clearGearOverlay(); } catch (e) { /* ignore */ }
    restBones = new Map();
    if (mixer) {
      try { mixer.removeEventListener('finished', onFinished); } catch (e) { /* ignore */ }
    }
    const old = model;
    model = null;
    mixer = null;
    clips = [];
    if (!old) return;
    // userData.dispose stops the mixer actions and uncaches the cloned body.
    // Geometry, textures and materials under the hero are shared with js/hero-real.js,
    // so they stay for the game hero and other previews.
    try { if (typeof old.userData.dispose === 'function') old.userData.dispose(); } catch (e) { /* ignore */ }
    try { if (old.parent) old.parent.remove(old); } catch (e) { /* ignore */ }
  }

  // ---- worn gear overlays (preview-private geometry + materials only)
  function clearGearOverlay() {
    for (const entry of gearRoots) {
      try { if (entry && entry.parent && entry.group) entry.parent.remove(entry.group); } catch (e) { /* ignore */ }
    }
    gearRoots = [];
    for (const g of gearGeos) { try { g.dispose(); } catch (e) { /* ignore */ } }
    for (const m of gearMats) {
      try { if (m.map && typeof m.map.dispose === 'function') m.map.dispose(); } catch (e) { /* ignore */ }
      try { m.dispose(); } catch (e) { /* ignore */ }
    }
    gearGeos = new Set();
    gearMats = new Set();
  }

  function updateGearAttrs() {
    try {
      if (!gearState) {
        root.setAttribute('data-gear', 'plain');
        root.removeAttribute('data-weapon');
        return;
      }
      const parts = [];
      for (const slot of GEAR_SLOTS) {
        if (gearState[slot] && gearState[slot].state === 'worn') parts.push(`${slot}:${gearState[slot].rarity}`);
      }
      root.setAttribute('data-gear', parts.length ? parts.join(' ') : 'none');
      const w = gearState.weapon;
      root.setAttribute('data-weapon', w && w.state === 'worn' ? 'worn' : (w && w.state === 'empty' ? 'hidden' : 'plain'));
    } catch (e) { /* attributes are optional */ }
  }

  function captureRestBones() {
    restBones = new Map();
    if (!model || !pivot) return;
    const prevYaw = pivot.rotation.y;
    try {
      pivot.rotation.y = 0;
      pivot.updateMatrixWorld(true);
      for (const name of REST_BONES) {
        const bone = model.getObjectByName(name);
        if (!bone) continue;
        bone.updateWorldMatrix(true, false);
        restBones.set(name, bone.matrixWorld.clone());
      }
    } catch (e) {
      restBones = new Map();
    } finally {
      try { pivot.rotation.y = prevYaw; pivot.updateMatrixWorld(true); } catch (e) { /* ignore */ }
    }
  }

  function ownGeo(geo) { gearGeos.add(geo); return geo; }

  function makeLook(rarity) {
    const look = RARITY_LOOK[rarity];
    if (!look) return null;
    const main = new THREE.MeshLambertMaterial({ color: look.main, emissive: look.main, emissiveIntensity: 0.85, flatShading: true });
    const trim = new THREE.MeshLambertMaterial({ color: look.trim, emissive: look.trim, emissiveIntensity: 0.6, flatShading: true });
    const steel = new THREE.MeshLambertMaterial({ color: 0x7d879a, emissive: 0x1c2433, emissiveIntensity: 0.4, flatShading: true });
    const glow = new THREE.MeshBasicMaterial({
      color: look.main, transparent: true, opacity: 0.3, depthWrite: false,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    gearMats.add(main); gearMats.add(trim); gearMats.add(steel); gearMats.add(glow);
    return { main, trim, steel, glow };
  }

  function piece(parent, geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    const mesh = new THREE.Mesh(ownGeo(geo), mat);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    mesh.scale.set(sx, sy, sz);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    parent.add(mesh);
    return mesh;
  }

  function attachRest(group, boneName) {
    if (!model) return false;
    const bone = model.getObjectByName(boneName);
    const rest = restBones.get(boneName);
    if (!bone || !rest) return false;
    try {
      // Place the group so its children use rest-pose hero coordinates, then bind it to the bone.
      _gMat.copy(rest).invert();
      _gMat.decompose(group.position, group.quaternion, group.scale);
      bone.add(group);
      gearRoots.push({ parent: bone, group });
      return true;
    } catch (e) {
      return false;
    }
  }

  function setHandVisible(side, visible) {
    if (!model) return;
    try {
      const wrap = model.getObjectByName('gear_hand_' + side);
      if (wrap) wrap.visible = !!visible;
    } catch (e) { /* ignore */ }
  }

  function buildWeaponAccent(rarity, leftToo) {
    const mats = makeLook(rarity);
    if (!mats || !model) return;
    const sides = leftToo ? ['r', 'l'] : ['r'];
    for (const side of sides) {
      const wrap = model.getObjectByName('gear_hand_' + side);
      if (!wrap) continue;
      const group = new THREE.Group();
      group.name = 'cw_weapon_accent_' + side;
      if (classId === 'mage') {
        piece(group, new THREE.TorusGeometry(0.205, 0.032, 6, 14), mats.main, 0, 1.6, 0, Math.PI / 2, 0, 0);
        piece(group, new THREE.OctahedronGeometry(0.095, 0), mats.trim, 0, 1.6, 0.19, 0, 0, 0, 0.85, 1.25, 0.7);
        piece(group, new THREE.SphereGeometry(0.13, 6, 4), mats.glow, 0, 1.6, 0.19, 0, 0, 0, 0.9, 1.2, 0.7);
      } else if (classId === 'cleric') {
        piece(group, new THREE.BoxGeometry(0.31, 0.07, 0.31), mats.main, 0, 1.1, 0);
        piece(group, new THREE.OctahedronGeometry(0.105, 0), mats.trim, 0, 1.24, 0, 0, 0, 0, 0.95, 1.25, 0.95);
        piece(group, new THREE.SphereGeometry(0.14, 6, 4), mats.glow, 0, 1.24, 0);
      } else if (classId === 'rogue') {
        piece(group, new THREE.BoxGeometry(0.062, 0.215, 0.058), mats.main, 0, 0, 0.085);
        piece(group, new THREE.OctahedronGeometry(0.05, 0), mats.trim, 0, 0.015, 0.155, 0, 0, 0, 0.9, 1.25, 0.6);
        piece(group, new THREE.SphereGeometry(0.07, 6, 4), mats.glow, 0, 0.015, 0.155);
      } else {
        piece(group, new THREE.BoxGeometry(0.085, 0.35, 0.072), mats.main, 0, 0, 0.115);
        piece(group, new THREE.OctahedronGeometry(0.068, 0), mats.trim, 0, 0.03, 0.18, 0, 0, 0, 0.9, 1.25, 0.55);
        piece(group, new THREE.SphereGeometry(0.095, 6, 4), mats.glow, 0, 0.03, 0.18, 0, 0, 0, 1, 1.2, 0.7);
      }
      wrap.add(group);
      gearRoots.push({ parent: wrap, group });
    }
  }

  function buildArmour(rarity) {
    const mats = makeLook(rarity);
    if (!mats) return;
    const plate = rarity === 'rare' || rarity === 'epic';
    const chest = new THREE.Group();
    chest.name = 'cw_armour_chest';
    if (plate) {
      piece(chest, new THREE.BoxGeometry(0.33, 0.31, 0.06), mats.steel, 0, 1.36, 0.15);
      piece(chest, new THREE.BoxGeometry(0.35, 0.055, 0.07), mats.trim, 0, 1.515, 0.152);
      piece(chest, new THREE.BoxGeometry(0.35, 0.055, 0.07), mats.trim, 0, 1.205, 0.152);
    }
    piece(chest, new THREE.BoxGeometry(0.085, 0.34, 0.045), mats.main, 0, 1.39, 0.19);
    piece(chest, new THREE.BoxGeometry(0.25, 0.06, 0.045), mats.main, 0, 1.56, 0.17);
    piece(chest, new THREE.OctahedronGeometry(0.072, 0), mats.trim, 0, 1.47, 0.213, 0, 0, 0, 0.9, 1.2, 0.5);
    piece(chest, new THREE.SphereGeometry(0.10, 6, 4), mats.glow, 0, 1.47, 0.213, 0, 0, 0, 1, 1.15, 0.7);
    attachRest(chest, 'spine_02');
    for (const side of [-1, 1]) {
      const shoulder = new THREE.Group();
      shoulder.name = 'cw_armour_shoulder_' + (side < 0 ? 'r' : 'l');
      piece(shoulder, new THREE.BoxGeometry(0.24, 0.085, 0.27), mats.main, side * 0.27, 1.675, -0.04, 0, 0, -side * 0.3);
      piece(shoulder, new THREE.BoxGeometry(0.25, 0.05, 0.28), mats.trim, side * 0.255, 1.62, -0.04, 0, 0, -side * 0.34);
      attachRest(shoulder, side < 0 ? 'upperarm_r' : 'upperarm_l');
    }
  }

  function buildHelm(rarity) {
    const mats = makeLook(rarity);
    if (!mats) return;
    const group = new THREE.Group();
    group.name = 'cw_helm';
    piece(group, new THREE.SphereGeometry(0.19, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.56), mats.steel, 0, 1.87, 0);
    piece(group, new THREE.CylinderGeometry(0.197, 0.202, 0.065, 10, 1, true), mats.main, 0, 1.875, 0);
    piece(group, new THREE.TorusGeometry(0.192, 0.028, 6, 14), mats.trim, 0, 1.845, 0, Math.PI / 2, 0, 0);
    piece(group, new THREE.OctahedronGeometry(0.075, 0), mats.main, 0, 1.885, 0.19, 0, 0, 0, 0.85, 1.25, 0.55);
    piece(group, new THREE.SphereGeometry(0.105, 6, 4), mats.glow, 0, 1.885, 0.19, 0, 0, 0, 0.9, 1.2, 0.6);
    if (classId !== 'mage') {
      piece(group, new THREE.BoxGeometry(0.05, 0.085, 0.36), mats.trim, 0, 1.975, -0.02);
    }
    attachRest(group, 'Head');
  }

  function buildRing(rarity) {
    const mats = makeLook(rarity);
    if (!mats) return;
    const group = new THREE.Group();
    group.name = 'cw_ring';
    piece(group, new THREE.TorusGeometry(0.055, 0.018, 5, 10), mats.trim, -0.9, 1.555, -0.015, 0, Math.PI / 2, 0);
    piece(group, new THREE.OctahedronGeometry(0.072, 0), mats.main, -0.95, 1.59, 0.055, 0, 0, 0, 0.85, 1.25, 0.7);
    piece(group, new THREE.SphereGeometry(0.115, 6, 4), mats.glow, -0.95, 1.59, 0.055);
    attachRest(group, 'hand_r');
  }

  function applyGear() {
    if (!alive || !model) { updateGearAttrs(); return; }
    try {
      clearGearOverlay();
      const rogue = classId === 'rogue';
      if (!gearState) {
        setHandVisible('r', true);
        setHandVisible('l', true);
      } else {
        const w = gearState.weapon;
        const showWeapon = !w || w.state !== 'empty';
        setHandVisible('r', showWeapon);
        if (rogue) setHandVisible('l', showWeapon);
        if (w && w.state === 'worn') {
          try { buildWeaponAccent(w.rarity, rogue); } catch (e) { /* keep the plain weapon */ }
        }
        for (const slot of ['armour', 'helm', 'ring']) {
          const s = gearState[slot];
          if (!s || s.state !== 'worn') continue;
          try {
            if (slot === 'armour') buildArmour(s.rarity);
            else if (slot === 'helm') buildHelm(s.rarity);
            else buildRing(s.rarity);
          } catch (e) { /* keep the other slots */ }
        }
      }
    } catch (e) {
      try { clearGearOverlay(); } catch (e2) { /* ignore */ }
    }
    updateGearAttrs();
  }

  function attachModel(next) {
    if (!alive || broken || !pivot) return;
    dropModel();
    model = next;
    const ud = model.userData || {};
    mixer = ud.mixer || null;
    clips = Array.isArray(ud.clips) ? ud.clips : [];
    attackAction = null;
    if (mixer && typeof mixer.addEventListener === 'function') {
      try { mixer.addEventListener('finished', onFinished); } catch (e) { /* ignore */ }
    }
    try { model.position.set(0, 0, 0); model.rotation.set(0, 0, 0); } catch (e) { /* ignore */ }
    pivot.add(model);
    try { captureRestBones(); } catch (e) { /* ignore */ }
    try { applyGear(); } catch (e) { /* ignore */ }
    startIdle(0);
    setLive(true);
    drawOnce();
  }

  function showFallback() {
    setLive(false);
    try { if (renderer) renderer.clear(true, true, true); } catch (e) { /* ignore */ }
    drawOnce();
  }

  function refreshModel() {
    if (!alive || broken || !pivot) return;
    let built = null;
    if (isHeroReady(classId)) {
      try { built = makeHeroModel(classId, true); } catch (e) { built = null; }
    } else {
      // Not ready yet: this starts the load for the class body (rogue/mage use the female body).
      try { makeHeroModel(classId, true); } catch (e) { /* ignore */ }
    }
    if (built) attachModel(built);
    else { dropModel(); showFallback(); }
  }

  function onAssetsReady() {
    if (!alive || broken || model) return;
    if (!isHeroReady(classId)) return;
    refreshModel();
  }

  // ---- render loop
  function shouldRun() {
    return alive && active && inView && !document.hidden && !broken && !contextLost && !!renderer && !!scene;
  }

  function drawOnce() {
    if (!alive || broken || contextLost || rafId || !renderer || !scene || !camera) return;
    if (document.hidden || !inView) return;
    try { renderer.render(scene, camera); } catch (e) { /* keep the placeholder */ }
  }

  function tick(now) {
    rafId = 0;
    if (!shouldRun()) return;
    const t = typeof now === 'number' ? now : performance.now();
    let dt = (t - lastTime) / 1000;
    if (!(dt > 0)) dt = 0;
    if (dt > 0.05) dt = 0.05;
    lastTime = t;
    try {
      if (spin && !drag.down) {
        yaw += SPIN_SPEED * dt;
        applyYaw();
      }
      if (mixer) mixer.update(dt);
      renderer.render(scene, camera);
    } catch (err) {
      failCurrent();
      return;
    }
    rafId = requestAnimationFrame(tick);
  }

  function updateLoop() {
    if (!alive) return;
    if (shouldRun()) {
      if (!rafId) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    } else if (rafId) {
      try { cancelAnimationFrame(rafId); } catch (e) { /* ignore */ }
      rafId = 0;
    }
  }

  function failCurrent() {
    broken = true;
    if (rafId) {
      try { cancelAnimationFrame(rafId); } catch (e) { /* ignore */ }
      rafId = 0;
    }
    try { dropModel(); } catch (e) { /* ignore */ }
    showFallback();
    updateLoop();
  }

  // ---- pointer: drag turns the hero, a tap swings the weapon
  function onPointerDown(e) {
    if (!alive || broken) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (drag.down) return;
    drag.down = true;
    drag.id = e.pointerId;
    drag.lastX = e.clientX;
    drag.lastY = e.clientY;
    drag.moved = 0;
    try { root.classList.add('is-dragging'); } catch (err) { /* ignore */ }
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    if (e.cancelable) e.preventDefault();
  }

  function onPointerMove(e) {
    if (!drag.down || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.lastX;
    const dy = e.clientY - drag.lastY;
    drag.lastX = e.clientX;
    drag.lastY = e.clientY;
    drag.moved += Math.abs(dx) + Math.abs(dy);
    if (dx) {
      yaw += dx * DRAG_RAD_PER_PX;
      applyYaw();
    }
    if (e.cancelable) e.preventDefault();
  }

  function endDrag(e, cancelled) {
    if (!drag.down) return;
    if (e && e.pointerId !== undefined && drag.id !== null && e.pointerId !== drag.id) return;
    const wasTap = !cancelled && drag.moved <= TAP_SLOP;
    const pid = drag.id;
    drag.down = false;
    drag.id = null;
    try { root.classList.remove('is-dragging'); } catch (err) { /* ignore */ }
    if (pid !== null) {
      try { canvas.releasePointerCapture(pid); } catch (err) { /* ignore */ }
    }
    if (wasTap) playAttack();
  }

  function onPointerUp(e) { endDrag(e, false); }
  function onPointerCancel(e) { endDrag(e, true); }
  function onContextMenu(e) { if (e.cancelable) e.preventDefault(); }

  // ---- visibility and context loss
  function onIntersect(entries) {
    const entry = entries && entries.length ? entries[entries.length - 1] : null;
    inView = !!(entry && entry.isIntersecting);
    if (inView) drawOnce();
    updateLoop();
  }

  function onVisibility() {
    if (!document.hidden) {
      lastTime = performance.now();
      if (model && !broken && !contextLost) setLive(true);
      drawOnce();
    }
    updateLoop();
  }

  function onResize() { try { resize(); } catch (e) { /* ignore */ } }

  function onContextLost(e) {
    if (e && e.preventDefault) e.preventDefault();
    contextLost = true;
    if (model) setLive(false);
    updateLoop();
  }

  function onContextRestored() {
    contextLost = false;
    try { resize(); } catch (e) { /* ignore */ }
    if (model) setLive(true);
    updateLoop();
  }

  // ---- view object
  const view = {
    el: root,
    canvas,
    setClass(next) {
      try {
        const id = normalizeClass(next);
        if (id === classId) return view;
        classId = id;
        try { root.setAttribute('data-class', classId); } catch (e) { /* ignore */ }
        labelCanvas();
        try { preloadHeroAssets(); } catch (e) { /* ignore */ }
        refreshModel();
        drawOnce();
      } catch (err) { /* never throw */ }
      return view;
    },
    setGear(next) {
      if (!alive) return view;
      try {
        gearState = readGearState(next);
        if (model) applyGear();
        else updateGearAttrs();
        drawOnce();
      } catch (err) {
        try { gearState = null; clearGearOverlay(); updateGearAttrs(); } catch (e) { /* ignore */ }
      }
      return view;
    },
    setSpin(on) {
      spin = !!on;
      if (spin) lastTime = performance.now();
      return view;
    },
    setActive(on) {
      active = !!on;
      if (active) lastTime = performance.now();
      updateLoop();
      return view;
    },
    dispose() {
      if (!alive) return;
      alive = false;
      liveViews.delete(view);
      if (rafId) {
        try { cancelAnimationFrame(rafId); } catch (e) { /* ignore */ }
        rafId = 0;
      }
      try { if (ro) ro.disconnect(); } catch (e) { /* ignore */ }
      try { if (io) io.disconnect(); } catch (e) { /* ignore */ }
      try { window.removeEventListener('resize', onResize); } catch (e) { /* ignore */ }
      try { document.removeEventListener('visibilitychange', onVisibility); } catch (e) { /* ignore */ }
      try { window.removeEventListener('pointermove', onPointerMove); } catch (e) { /* ignore */ }
      try { window.removeEventListener('pointerup', onPointerUp); } catch (e) { /* ignore */ }
      try { window.removeEventListener('pointercancel', onPointerCancel); } catch (e) { /* ignore */ }
      try { canvas.removeEventListener('pointerdown', onPointerDown); } catch (e) { /* ignore */ }
      try { canvas.removeEventListener('contextmenu', onContextMenu); } catch (e) { /* ignore */ }
      try { canvas.removeEventListener('webglcontextlost', onContextLost); } catch (e) { /* ignore */ }
      try { canvas.removeEventListener('webglcontextrestored', onContextRestored); } catch (e) { /* ignore */ }
      try { dropModel(); } catch (e) { /* ignore */ }
      try { if (scene) scene.clear(); } catch (e) { /* ignore */ }
      try {
        if (renderer) {
          renderer.dispose();
          renderer.forceContextLoss();
        }
      } catch (e) { /* ignore */ }
      renderer = null;
      scene = null;
      camera = null;
      pivot = null;
      try { if (root.parentNode) root.parentNode.removeChild(root); } catch (e) { /* ignore */ }
    },
    _onAssetsReady: onAssetsReady,
  };

  // ---- wiring
  try {
    if (!webglAvailable()) broken = true;
  } catch (e) { broken = true; }

  if (!broken) {
    try { setupStage(); } catch (err) {
      broken = true;
      renderer = null;
      scene = null;
      camera = null;
      pivot = null;
    }
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('contextmenu', onContextMenu);
  canvas.addEventListener('webglcontextlost', onContextLost);
  canvas.addEventListener('webglcontextrestored', onContextRestored);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerCancel);
  document.addEventListener('visibilitychange', onVisibility);

  if (typeof ResizeObserver !== 'undefined') {
    try {
      ro = new ResizeObserver(onResize);
      ro.observe(container);
    } catch (e) { ro = null; }
  }
  if (!ro) window.addEventListener('resize', onResize);

  if (typeof IntersectionObserver !== 'undefined') {
    try {
      io = new IntersectionObserver(onIntersect, { threshold: 0.01 });
      io.observe(container);
    } catch (e) { io = null; }
  }

  liveViews.add(view);
  hookReady();

  try { updateGearAttrs(); } catch (e) { /* ignore */ }
  try { preloadHeroAssets(); } catch (e) { /* ignore */ }
  refreshModel();
  try { resize(); } catch (e) { /* ignore */ }
  updateLoop();

  return view;
}

// ---------------------------------------------------------------- public API

/**
 * Mount the live hero preview inside a block element.
 * Never throws: returns a safe no-op view when the container or WebGL is unusable.
 */
export function mountHeroPreview(containerEl, options = {}) {
  try {
    if (!containerEl || containerEl.nodeType !== 1) return noopView();
    return createView(containerEl, options);
  } catch (err) {
    return noopView();
  }
}

function noopView() {
  const noop = () => {};
  return { setClass: noop, setGear: noop, setSpin: noop, setActive: noop, dispose: noop };
}
