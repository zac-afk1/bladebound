// Bladebound — hit feel: pooled particles, camera shake and the on-screen FX toggles.
// Self-contained. Nothing here errors when no other module calls it.
//
// Usage:
//   import * as FX from './fx.js';
//   FX.init(scene);
//   FX.update(dt, camera, renderer);          // after the camera moves, before render
//   FX.hitSparks({ x, z }, { y: 1.2, heavy: true, dirX, dirZ });
//   FX.rollDust(pos, dir); FX.playerHurt(pos); FX.coinSparkle(pos);
//   FX.gearPuff(pos, 0x58a8ff); FX.crumble(pos, 0xcbb99b, { boss: false });
//   FX.shake(0.3);
// Settings (shake on/off, sound mute) live in localStorage key `bladebound.fx.v1`.

import * as THREE from './vendor/three.module.js';

export const FX_KEY = 'bladebound.fx.v1';
const MAX_GLOW = 140; // bright additive sparks, flashes, gold
const MAX_DUST = 110; // soft smoke, dust and crumble puffs
export const FX_MAX_PARTICLES = MAX_GLOW + MAX_DUST;
const MAX_SHAKE = 0.6;
const DEFAULT_SCALE = 560;

// ---------------------------------------------------------------- settings (shared with js/audio.js)
const DEFAULTS = { v: 1, shake: true, muted: false };

/** Read FX settings. Never throws. */
export function readFxSettings() {
  try {
    const raw = JSON.parse(localStorage.getItem(FX_KEY) || 'null');
    return {
      v: 1,
      shake: !(raw && raw.shake === false),
      muted: !!(raw && raw.muted === true),
    };
  } catch (err) {
    return { ...DEFAULTS };
  }
}

/** Merge a patch into FX settings, save them and tell listeners. Never throws. */
export function writeFxSettings(patch) {
  const next = { ...readFxSettings(), ...(patch && typeof patch === 'object' ? patch : {}) };
  next.v = 1;
  next.shake = next.shake !== false;
  next.muted = next.muted === true;
  try { localStorage.setItem(FX_KEY, JSON.stringify(next)); } catch (err) { /* storage may be blocked */ }
  try {
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
      window.dispatchEvent(new CustomEvent('bladebound:fxchange', { detail: next }));
    }
  } catch (err) { /* not fatal */ }
  return next;
}

// ---------------------------------------------------------------- particle pool
const VERT = `
attribute float aSize;
attribute vec4 aTint;
uniform float uScale;
varying vec4 vTint;
void main() {
  vTint = aTint;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = aSize * uScale / max(0.25, -mv.z);
  gl_Position = projectionMatrix * mv;
}`;

const FRAG = `
varying vec4 vTint;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float r = clamp(length(c) * 2.0, 0.0, 1.0);
  float soft = 1.0 - r;
  soft *= soft;
  float a = vTint.a * soft;
  if (a < 0.008) discard;
  gl_FragColor = vec4(pow(max(vTint.rgb, vec3(0.0)), vec3(0.4545)), a);
}`;

class ParticlePool {
  constructor(scene, cap, blending, order) {
    this.cap = cap;
    this.pos = new Float32Array(cap * 3);
    this.tint = new Float32Array(cap * 4);
    this.size = new Float32Array(cap);
    this.vel = new Float32Array(cap * 3);
    this.life = new Float32Array(cap);
    this.max = new Float32Array(cap);
    this.grav = new Float32Array(cap);
    this.drag = new Float32Array(cap);
    this.s0 = new Float32Array(cap);
    this.s1 = new Float32Array(cap);
    this.a0 = new Float32Array(cap);
    this.floor = new Float32Array(cap);
    this.cursor = 0;
    this.live = 0;
    this.total = 0;
    this.dropped = 0;

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aTint', new THREE.BufferAttribute(this.tint, 4).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    const mat = new THREE.ShaderMaterial({
      uniforms: { uScale: { value: DEFAULT_SCALE } },
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
      blending,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = order;
    this.points.name = order > 1 ? 'fx-glow' : 'fx-dust';
    scene.add(this.points);
    this.geo = geo;
  }

  emit(x, y, z, vx, vy, vz, r, g, b, a, s0, s1, life, grav, drag, floor) {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % this.cap;
    if (this.life[i] > 0) this.dropped++; // hard cap: the oldest particle is recycled
    this.total++;
    const i3 = i * 3, i4 = i * 4;
    this.pos[i3] = x; this.pos[i3 + 1] = y; this.pos[i3 + 2] = z;
    this.vel[i3] = vx; this.vel[i3 + 1] = vy; this.vel[i3 + 2] = vz;
    this.tint[i4] = r; this.tint[i4 + 1] = g; this.tint[i4 + 2] = b; this.tint[i4 + 3] = a;
    this.size[i] = s0;
    this.s0[i] = s0; this.s1[i] = s1; this.a0[i] = a;
    this.life[i] = life; this.max[i] = life;
    this.grav[i] = grav; this.drag[i] = drag;
    this.floor[i] = floor;
  }

  update(dt) {
    let any = false;
    let live = 0;
    const cap = this.cap;
    for (let i = 0; i < cap; i++) {
      let l = this.life[i];
      if (l <= 0) continue;
      any = true;
      l -= dt;
      const i3 = i * 3, i4 = i * 4;
      if (l <= 0) {
        this.life[i] = 0;
        this.size[i] = 0;
        this.tint[i4 + 3] = 0;
        continue;
      }
      this.life[i] = l;
      live++;
      const d = Math.exp(-this.drag[i] * dt);
      this.vel[i3] *= d;
      this.vel[i3 + 1] = this.vel[i3 + 1] * d - this.grav[i] * dt;
      this.vel[i3 + 2] *= d;
      this.pos[i3] += this.vel[i3] * dt;
      this.pos[i3 + 1] += this.vel[i3 + 1] * dt;
      this.pos[i3 + 2] += this.vel[i3 + 2] * dt;
      const fl = this.floor[i];
      if (fl > -0.5 && this.pos[i3 + 1] < fl) {
        this.pos[i3 + 1] = fl;
        this.vel[i3 + 1] *= -0.35;
        this.vel[i3] *= 0.55;
        this.vel[i3 + 2] *= 0.55;
      }
      const k = l / this.max[i];
      this.size[i] = this.s1[i] + (this.s0[i] - this.s1[i]) * k;
      this.tint[i4 + 3] = this.a0[i] * k * Math.min(1, (1 - k) * 10);
    }
    this.live = live;
    if (any) {
      this.geo.attributes.position.needsUpdate = true;
      this.geo.attributes.aTint.needsUpdate = true;
      this.geo.attributes.aSize.needsUpdate = true;
    }
  }

  clear() {
    this.life.fill(0);
    this.tint.fill(0);
    this.size.fill(0);
    this.live = 0;
    this.cursor = 0;
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.aTint.needsUpdate = true;
    this.geo.attributes.aSize.needsUpdate = true;
  }

  dispose() {
    if (this.points.parent) this.points.parent.remove(this.points);
    this.geo.dispose();
    this.points.material.dispose();
  }
}

// ---------------------------------------------------------------- state
const state = {
  scene: null,
  glow: null,
  dust: null,
  shake: 0,
  shakeEnabled: readFxSettings().shake,
  time: 0,
};
const _c = new THREE.Color();

function rgbOf(color) {
  try {
    if (typeof color === 'number' && Number.isFinite(color)) _c.setHex(color);
    else if (typeof color === 'string' && color) _c.setStyle(color);
    else _c.setRGB(1, 1, 1);
    return [_c.r, _c.g, _c.b];
  } catch (err) {
    return [1, 1, 1];
  }
}

function mix(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

function rnd(a, b) { return a + Math.random() * (b - a); }
function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }

/** Accept a Vector3 or {x,z} with optional y. */
function place(pos, defY, y) {
  const px = pos && Number.isFinite(pos.x) ? pos.x : 0;
  const pz = pos && Number.isFinite(pos.z) ? pos.z : 0;
  let py = y;
  if (!Number.isFinite(py)) py = (pos && Number.isFinite(pos.y) && pos.y > 0.05) ? pos.y : defY;
  return [px, py, pz];
}

// ---------------------------------------------------------------- init / update / clear
/** Build the two pooled particle systems. Safe to call more than once. */
export function init(scene, options = {}) {
  try {
    if (!scene || typeof scene.add !== 'function') return api;
    if (state.scene === scene && state.glow && state.dust) return api;
    dispose();
    state.scene = scene;
    const scale = Number.isFinite(options.scale) ? options.scale : DEFAULT_SCALE;
    state.glow = new ParticlePool(scene, MAX_GLOW, THREE.AdditiveBlending, 3);
    state.dust = new ParticlePool(scene, MAX_DUST, THREE.NormalBlending, 2);
    state.glow.points.material.uniforms.uScale.value = scale;
    state.dust.points.material.uniforms.uScale.value = scale;
    state.shakeEnabled = readFxSettings().shake;
    state.shake = 0;
    syncControls();
  } catch (err) { /* never fatal */ }
  return api;
}

function dispose() {
  if (state.glow) state.glow.dispose();
  if (state.dust) state.dust.dispose();
  state.glow = null;
  state.dust = null;
  state.scene = null;
}

/** Remove all live particles. Call on room change and respawn. */
export function clear() {
  if (state.glow) state.glow.clear();
  if (state.dust) state.dust.clear();
}

/**
 * Advance particles and shake. Call once per frame after the camera moves and before render.
 * `camera` and `renderer` are optional: without a camera the shake has no visible effect.
 */
export function update(dt, camera, renderer) {
  const step = Number.isFinite(dt) && dt > 0 ? Math.min(0.05, dt) : 0.016;
  state.time += step;

  if ((state.glow || state.dust) && camera && Number.isFinite(camera.fov)) {
    let h = DEFAULT_SCALE * 1.6;
    try {
      if (renderer && renderer.domElement && renderer.domElement.height) h = renderer.domElement.height;
      else if (typeof window !== 'undefined') h = window.innerHeight * Math.min(window.devicePixelRatio || 1, 2);
    } catch (err) { /* keep default */ }
    const scale = (h * 0.5) / Math.tan((camera.fov * Math.PI) / 360);
    if (state.glow) state.glow.points.material.uniforms.uScale.value = scale;
    if (state.dust) state.dust.points.material.uniforms.uScale.value = scale;
  }

  if (state.glow) state.glow.update(step);
  if (state.dust) state.dust.update(step);

  if (state.shake > 0) {
    state.shake = Math.max(0, state.shake - step * (1.7 + state.shake * 3.0));
    if (state.shakeEnabled && camera && camera.position && camera.rotation) {
      const s = state.shake;
      camera.position.x += (Math.random() - 0.5) * s * 0.5;
      camera.position.y += (Math.random() - 0.5) * s * 0.36;
      camera.position.z += (Math.random() - 0.5) * s * 0.28;
      camera.rotation.z += (Math.random() - 0.5) * s * 0.014;
    }
  }
}

// ---------------------------------------------------------------- camera shake
/**
 * Add screen shake. Amount is capped at 0.6. Gentle presets:
 * light hit 0.12, heavy hit 0.3, player hurt 0.38, level up 0.22, boss dies 0.55, dodge 0.05.
 */
export function shake(amount) {
  state.shakeEnabled = state.shakeEnabled && readFxSettings().shake;
  const a = Number(amount);
  if (!state.shakeEnabled || !Number.isFinite(a) || a <= 0) return;
  state.shake = Math.max(state.shake, Math.min(MAX_SHAKE, a));
}

export function setShakeEnabled(on) {
  writeFxSettings({ shake: !!on });
  state.shakeEnabled = !!on;
  if (!state.shakeEnabled) state.shake = 0;
  syncControls();
  return state.shakeEnabled;
}

export function isShakeEnabled() { return !!readFxSettings().shake; }

// ---------------------------------------------------------------- emitters
/** Sword sparks on a hit. opts: { y, heavy, dirX, dirZ, count }. */
export function hitSparks(pos, opts = {}) {
  try {
    const g = state.glow;
    if (!g) return;
    const heavy = !!opts.heavy;
    const [px, py, pz] = place(pos, 1.1, opts.y);
    const n = clamp(Math.round(Number.isFinite(opts.count) ? opts.count : (heavy ? 16 : 9)), 1, 30);
    const base = Number.isFinite(opts.dirX) && Number.isFinite(opts.dirZ) ? Math.atan2(opts.dirZ, opts.dirX) : null;
    const cols = heavy
      ? [rgbOf(0xfff1c2), rgbOf(0xffd166), rgbOf(0xffb24d), rgbOf(0xffe6a0)]
      : [rgbOf(0xfff6dc), rgbOf(0xffe08a), rgbOf(0xffc45c)];
    for (let i = 0; i < n; i++) {
      const c = cols[i % cols.length];
      const ang = base === null ? Math.random() * Math.PI * 2 : base + rnd(-1.05, 1.05);
      const sp = rnd(2.2, heavy ? 6.4 : 4.8);
      g.emit(
        px + rnd(-0.14, 0.14), py + rnd(-0.16, 0.16), pz + rnd(-0.14, 0.14),
        Math.cos(ang) * sp, rnd(0.5, heavy ? 3.6 : 2.8), Math.sin(ang) * sp,
        c[0], c[1], c[2], 1,
        rnd(0.14, heavy ? 0.3 : 0.22), 0.03,
        rnd(0.22, heavy ? 0.48 : 0.42), 11, 1.2, 0.04,
      );
    }
    // Hot flash at the point of contact.
    const fc = rgbOf(heavy ? 0xffd98a : 0xfff3d0);
    g.emit(px, py + 0.05, pz, 0, 0.2, 0, fc[0], fc[1], fc[2], 0.9, heavy ? 1.25 : 0.82, 0.12, 0.1, 0, 0, -1);
    // A little grey wisp on heavy hits.
    if (heavy && state.dust) {
      const dc = rgbOf(0xb9ad9c);
      for (let i = 0; i < 3; i++) {
        const a = Math.random() * Math.PI * 2;
        state.dust.emit(
          px + rnd(-0.1, 0.1), py + rnd(-0.1, 0.1), pz + rnd(-0.1, 0.1),
          Math.cos(a) * rnd(0.4, 1.2), rnd(0.3, 1.0), Math.sin(a) * rnd(0.4, 1.2),
          dc[0], dc[1], dc[2], 0.32, 0.28, 0.7, rnd(0.3, 0.5), -0.2, 2.4, -1,
        );
      }
    }
  } catch (err) { /* never fatal */ }
}

/** Dust puffs from a dodge roll. dir is the roll direction {x,z}. */
export function rollDust(pos, dir, opts = {}) {
  try {
    const d = state.dust;
    if (!d) return;
    const [px, py, pz] = place(pos, 0.28, opts.y);
    const dx = dir && Number.isFinite(dir.x) ? dir.x : 0;
    const dz = dir && Number.isFinite(dir.z) ? dir.z : 0;
    const n = clamp(Math.round(Number.isFinite(opts.count) ? opts.count : 8), 1, 16);
    const a1 = rgbOf(0xdccbaa), a2 = rgbOf(0xb7a78c);
    for (let i = 0; i < n; i++) {
      const c = i % 3 === 0 ? a2 : a1;
      const ang = Math.random() * Math.PI * 2;
      d.emit(
        px - dx * 0.25 + rnd(-0.32, 0.32), py + rnd(0, 0.22), pz - dz * 0.25 + rnd(-0.32, 0.32),
        -dx * rnd(0.5, 1.9) + Math.cos(ang) * rnd(0.2, 0.9),
        rnd(0.25, 1.0),
        -dz * rnd(0.5, 1.9) + Math.sin(ang) * rnd(0.2, 0.9),
        c[0], c[1], c[2], rnd(0.4, 0.58),
        rnd(0.3, 0.46), rnd(0.72, 1.05),
        rnd(0.38, 0.64), -0.25, 2.6, -1,
      );
    }
  } catch (err) { /* never fatal */ }
}

/** Red burst for the hero taking damage. opts: { y, count }. */
export function playerHurt(pos, opts = {}) {
  try {
    const g = state.glow;
    if (!g) return;
    const [px, py, pz] = place(pos, 1.2, opts.y);
    const n = clamp(Math.round(Number.isFinite(opts.count) ? opts.count : 11), 1, 24);
    const cols = [rgbOf(0xff4d4d), rgbOf(0xff7a5c), rgbOf(0xff2f3f)];
    for (let i = 0; i < n; i++) {
      const c = cols[i % cols.length];
      const ang = Math.random() * Math.PI * 2;
      const sp = rnd(1.9, 4.4);
      g.emit(
        px + rnd(-0.16, 0.16), py + rnd(-0.3, 0.3), pz + rnd(-0.16, 0.16),
        Math.cos(ang) * sp, rnd(0.6, 2.8), Math.sin(ang) * sp,
        c[0], c[1], c[2], 1,
        rnd(0.17, 0.3), 0.03,
        rnd(0.3, 0.52), 8.5, 1.8, 0.04,
      );
    }
    const fc = rgbOf(0xff5a50);
    g.emit(px, py, pz, 0, 0.1, 0, fc[0], fc[1], fc[2], 0.85, 1.45, 0.12, 0.12, 0, 0, -1);
    if (state.dust) {
      const dc = rgbOf(0x7a2a2c);
      for (let i = 0; i < 4; i++) {
        const a = Math.random() * Math.PI * 2;
        state.dust.emit(
          px + rnd(-0.15, 0.15), py + rnd(-0.25, 0.2), pz + rnd(-0.15, 0.15),
          Math.cos(a) * rnd(0.4, 1.3), rnd(0.2, 0.8), Math.sin(a) * rnd(0.4, 1.3),
          dc[0], dc[1], dc[2], 0.38, 0.3, 0.74, rnd(0.34, 0.52), -0.15, 2.4, -1,
        );
      }
    }
  } catch (err) { /* never fatal */ }
}

/** Gold sparkle when a coin is picked up. opts: { y, count }. */
export function coinSparkle(pos, opts = {}) {
  try {
    const g = state.glow;
    if (!g) return;
    const [px, py, pz] = place(pos, 0.5, opts.y);
    const n = clamp(Math.round(Number.isFinite(opts.count) ? opts.count : 7), 1, 16);
    const cols = [rgbOf(0xffe27a), rgbOf(0xfff2b0), rgbOf(0xffbe3d)];
    for (let i = 0; i < n; i++) {
      const c = cols[i % cols.length];
      const ang = Math.random() * Math.PI * 2;
      const sp = rnd(0.35, 1.3);
      g.emit(
        px + rnd(-0.14, 0.14), py + rnd(-0.1, 0.15), pz + rnd(-0.14, 0.14),
        Math.cos(ang) * sp, rnd(1.1, 2.5), Math.sin(ang) * sp,
        c[0], c[1], c[2], 1,
        rnd(0.11, 0.19), 0.02,
        rnd(0.36, 0.62), 3.6, 2.0, -1,
      );
    }
    const fc = rgbOf(0xffd35a);
    g.emit(px, py + 0.08, pz, 0, 0.25, 0, fc[0], fc[1], fc[2], 0.7, 0.72, 0.1, 0.15, 0, 0, -1);
  } catch (err) { /* never fatal */ }
}

/** Coloured puff when gear is picked up. `color` is a hex number or CSS colour (use rarity glow). */
export function gearPuff(pos, color = 0xffffff, opts = {}) {
  try {
    const [px, py, pz] = place(pos, 0.75, opts.y);
    const base = rgbOf(color);
    const white = [1, 1, 1];
    const n = state.glow ? clamp(Math.round(Number.isFinite(opts.count) ? opts.count : 12), 1, 24) : 0;
    for (let i = 0; i < n; i++) {
      const c = i % 3 === 0 ? mix(base, white, 0.65) : base;
      const ang = Math.random() * Math.PI * 2;
      const sp = rnd(0.9, 2.3);
      state.glow.emit(
        px + rnd(-0.16, 0.16), py + rnd(-0.12, 0.2), pz + rnd(-0.16, 0.16),
        Math.cos(ang) * sp, rnd(0.8, 2.4), Math.sin(ang) * sp,
        c[0], c[1], c[2], 1,
        rnd(0.13, 0.22), 0.03,
        rnd(0.44, 0.74), 3.4, 1.6, -1,
      );
    }
    if (state.glow) {
      state.glow.emit(px, py + 0.1, pz, 0, 0.25, 0, base[0], base[1], base[2], 0.75, 1.0, 0.12, 0.15, 0, 0, -1);
    }
    if (state.dust) {
      const puff = mix(base, rgbOf(0xd8d2c6), 0.55);
      for (let i = 0; i < 5; i++) {
        const ang = Math.random() * Math.PI * 2;
        state.dust.emit(
          px + rnd(-0.2, 0.2), py + rnd(-0.15, 0.15), pz + rnd(-0.2, 0.2),
          Math.cos(ang) * rnd(0.3, 1.1), rnd(0.2, 0.9), Math.sin(ang) * rnd(0.3, 1.1),
          puff[0], puff[1], puff[2], 0.42, 0.32, 0.72, rnd(0.4, 0.62), -0.15, 2.4, -1,
        );
      }
    }
  } catch (err) { /* never fatal */ }
}

/** Dusty crumble when a monster dies. `color` is the monster burst colour. opts: { y, boss }. */
export function crumble(pos, color = 0xcbb99b, opts = {}) {
  try {
    const boss = !!opts.boss;
    const [px, py, pz] = place(pos, boss ? 1.9 : 1.0, opts.y);
    const base = rgbOf(color);
    // Dust cloud: ash grey mixed with the monster colour.
    if (state.dust) {
      const ash = rgbOf(0xb9ad9a);
      const n = clamp(Math.round(Number.isFinite(opts.count) ? opts.count : (boss ? 20 : 10)), 1, 30);
      for (let i = 0; i < n; i++) {
        const c = i % 2 === 0 ? ash : mix(base, ash, 0.55);
        const ang = Math.random() * Math.PI * 2;
        const sp = rnd(0.7, boss ? 3.0 : 2.2);
        state.dust.emit(
          px + rnd(-0.35, 0.35) * (boss ? 1.5 : 1), py + rnd(-0.45, 0.45) * (boss ? 1.4 : 1), pz + rnd(-0.35, 0.35) * (boss ? 1.5 : 1),
          Math.cos(ang) * sp, rnd(0.15, boss ? 1.6 : 1.1), Math.sin(ang) * sp,
          c[0], c[1], c[2], rnd(0.44, 0.64),
          rnd(0.34, boss ? 0.72 : 0.52), rnd(0.82, boss ? 1.45 : 1.08),
          rnd(0.58, boss ? 1.2 : 0.9), -0.2, 2.1, -1,
        );
      }
      // Low ground ring of dust that spreads outward.
      const gr = rgbOf(0xc9bca6);
      const ringN = boss ? 10 : 5;
      for (let i = 0; i < ringN; i++) {
        const ang = (i / ringN) * Math.PI * 2 + rnd(-0.2, 0.2);
        const sp = rnd(1.4, boss ? 3.4 : 2.4);
        state.dust.emit(
          px + Math.cos(ang) * 0.25, 0.14, pz + Math.sin(ang) * 0.25,
          Math.cos(ang) * sp, rnd(0.1, 0.5), Math.sin(ang) * sp,
          gr[0], gr[1], gr[2], 0.42, 0.28, boss ? 0.95 : 0.7, rnd(0.42, 0.72), -0.1, 3.0, 0.05,
        );
      }
    }
    // Coloured glints of the monster flying out.
    if (state.glow) {
      const n = clamp(Math.round(Number.isFinite(opts.count) ? opts.count : (boss ? 22 : 10)), 1, 30);
      for (let i = 0; i < n; i++) {
        const c = i % 4 === 0 ? mix(base, [1, 1, 1], 0.5) : base;
        const ang = Math.random() * Math.PI * 2;
        const sp = rnd(1.2, boss ? 4.0 : 3.0);
        state.glow.emit(
          px + rnd(-0.3, 0.3) * (boss ? 1.6 : 1), py + rnd(-0.4, 0.4) * (boss ? 1.4 : 1), pz + rnd(-0.3, 0.3) * (boss ? 1.6 : 1),
          Math.cos(ang) * sp, rnd(0.9, boss ? 4.2 : 3.0), Math.sin(ang) * sp,
          c[0], c[1], c[2], 1,
          rnd(0.13, boss ? 0.3 : 0.21), 0.03,
          rnd(0.42, boss ? 0.98 : 0.78), 9, 1.0, 0.05,
        );
      }
    }
  } catch (err) { /* never fatal */ }
}

/** Gold burst on level up. opts: { y, count }. */
export function levelUp(pos, opts = {}) {
  try {
    const g = state.glow;
    if (!g) return;
    const [px, py, pz] = place(pos, 0.9, opts.y);
    const n = clamp(Math.round(Number.isFinite(opts.count) ? opts.count : 24), 1, 40);
    const cols = [rgbOf(0xffe08a), rgbOf(0xfff3c4), rgbOf(0xffc44d)];
    for (let i = 0; i < n; i++) {
      const c = cols[i % cols.length];
      const ang = Math.random() * Math.PI * 2;
      const sp = rnd(0.7, 2.8);
      g.emit(
        px + rnd(-0.25, 0.25), py + rnd(-0.3, 0.3), pz + rnd(-0.25, 0.25),
        Math.cos(ang) * sp, rnd(2.0, 5.2), Math.sin(ang) * sp,
        c[0], c[1], c[2], 1,
        rnd(0.13, 0.24), 0.03,
        rnd(0.68, 1.08), 4.2, 0.9, 0.05,
      );
    }
    const fc = rgbOf(0xffe6a6);
    g.emit(px, py + 0.3, pz, 0, 0.4, 0, fc[0], fc[1], fc[2], 0.65, 1.7, 0.2, 0.22, 0, 0, -1);
  } catch (err) { /* never fatal */ }
}

// ---------------------------------------------------------------- toggles (sound + shake)
let controlsEl = null;

function ensureStyles() {
  try {
    if (typeof document === 'undefined' || !document.head) return;
    if (document.querySelector('link[data-bb-fx]') || document.querySelector('link[href*="fx.css"]')) return;
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = './css/fx.css';
    link.setAttribute('data-bb-fx', '');
    document.head.appendChild(link);
  } catch (err) { /* not fatal */ }
}

function syncControls() {
  if (!controlsEl) return;
  try {
    const audio = typeof window !== 'undefined' ? window.__bladeboundAudio : null;
    const snd = controlsEl.querySelector('[data-fx="sound"]');
    const shk = controlsEl.querySelector('[data-fx="shake"]');
    const mutedNow = audio && typeof audio.isMuted === 'function' ? !!audio.isMuted() : readFxSettings().muted;
    const shakeNow = readFxSettings().shake;
    if (snd) {
      snd.classList.toggle('is-off', mutedNow);
      snd.setAttribute('aria-pressed', String(!mutedNow));
      snd.setAttribute('aria-label', mutedNow ? 'Unmute sound' : 'Mute sound');
      snd.title = mutedNow ? 'Sound: off' : 'Sound: on';
    }
    if (shk) {
      shk.classList.toggle('is-off', !shakeNow);
      shk.setAttribute('aria-pressed', String(shakeNow));
      shk.setAttribute('aria-label', shakeNow ? 'Turn screen shake off' : 'Turn screen shake on');
      shk.title = shakeNow ? 'Screen shake: on' : 'Screen shake: off';
    }
  } catch (err) { /* not fatal */ }
}

/**
 * Add the sound and screen-shake toggle buttons to the HUD (or to `target`).
 * Safe to call before init or more than once.
 */
export function mountControls(target) {
  try {
    if (typeof document === 'undefined' || !document.body) return null;
    ensureStyles();
    if (controlsEl && controlsEl.isConnected) { syncControls(); return controlsEl; }
    const host = target || document.getElementById('hud') || document.body;
    if (!host) return null;
    const wrap = document.createElement('div');
    wrap.className = 'bb-fx-toggles';
    wrap.innerHTML =
      '<button type="button" class="bb-toggle-btn" data-fx="sound" aria-label="Mute sound" aria-pressed="true">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.6L12.5 5.4v13.2L7.6 14.5H4z"/>' +
        '<path class="bb-spk-wave" d="M15.5 8.6a4.8 4.8 0 0 1 0 6.8M18.2 6a8.4 8.4 0 0 1 0 12"/>' +
        '<path class="bb-spk-x" d="m16 9.2 4.8 5.6M20.8 9.2 16 14.8"/></svg>' +
      '</button>' +
      '<button type="button" class="bb-toggle-btn" data-fx="shake" aria-label="Turn screen shake off" aria-pressed="true">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12h-2M21.5 12h-2M7 7 5.5 5.5M17 7l1.5-1.5M7 17l-1.5 1.5M17 17l1.5 1.5"/>' +
        '<path d="m12 5.4 1.8 4.8 4.8 1.8-4.8 1.8L12 18.6l-1.8-4.8L5.4 12l4.8-1.8z"/></svg>' +
      '</button>';
    host.appendChild(wrap);
    controlsEl = wrap;
    wrap.addEventListener('click', (e) => {
      try {
        const btn = e.target && e.target.closest ? e.target.closest('button[data-fx]') : null;
        if (!btn) return;
        e.preventDefault();
        e.stopPropagation();
        const kind = btn.getAttribute('data-fx');
        const audio = window.__bladeboundAudio;
        if (kind === 'sound') {
          if (audio && typeof audio.toggleMute === 'function') audio.toggleMute();
          else writeFxSettings({ muted: !readFxSettings().muted });
        } else if (kind === 'shake') {
          setShakeEnabled(!readFxSettings().shake);
        }
        syncControls();
      } catch (err) { /* not fatal */ }
    });
    window.addEventListener('bladebound:fxchange', syncControls);
    syncControls();
    return wrap;
  } catch (err) {
    return null;
  }
}

// ---------------------------------------------------------------- stats + debug test
/** Live counts for debugging and for the test page. */
export function stats() {
  const g = state.glow, d = state.dust;
  const live = (g ? g.live : 0) + (d ? d.live : 0);
  return {
    live,
    glow: g ? g.live : 0,
    dust: d ? d.live : 0,
    glowCap: MAX_GLOW,
    dustCap: MAX_DUST,
    cap: FX_MAX_PARTICLES,
    total: (g ? g.total : 0) + (d ? d.total : 0),
    dropped: (g ? g.dropped : 0) + (d ? d.dropped : 0),
    shake: Math.round(state.shake * 1000) / 1000,
    shakeEnabled: isShakeEnabled(),
    inited: !!(g && d),
  };
}

function testOrigin() {
  try {
    const bb = typeof window !== 'undefined' ? window.__bladebound : null;
    const p = bb && bb.player && bb.player.pos;
    if (p && Number.isFinite(p.x) && Number.isFinite(p.z)) return { x: p.x, y: 1.2, z: p.z };
  } catch (err) { /* not fatal */ }
  return { x: 0, y: 1.2, z: 0 };
}

function testSound(name, opts) {
  try {
    const a = typeof window !== 'undefined' ? window.__bladeboundAudio : null;
    if (a && typeof a.play === 'function') return a.play(name, opts);
  } catch (err) { /* not fatal */ }
  return false;
}

const TEST_SINGLE = {
  sparks: (p) => hitSparks(p),
  sparksHeavy: (p) => { hitSparks(p, { heavy: true, dirX: 1, dirZ: 0 }); shake(0.3); },
  hurt: (p) => { playerHurt(p); shake(0.38); },
  roll: (p) => { rollDust(p, { x: 1, z: 0 }); shake(0.05); },
  coin: (p) => coinSparkle(p),
  gear: (p) => gearPuff(p, 0x58a8ff),
  crumble: (p) => { crumble(p, 0x7bd94e); shake(0.2); },
  boss: (p) => { crumble(p, 0xc27bff, { boss: true, y: 1.9 }); levelUp(p); shake(0.55); },
  levelup: (p) => { levelUp(p); shake(0.22); },
  shake: (p) => { hitSparks(p, { heavy: true }); shake(0.4); },
  soundHit: (p) => { hitSparks(p, { heavy: true }); return testSound('hit', { heavy: true }); },
  soundSwing: () => testSound('swing'),
  soundDeath: (p) => { crumble(p, 0xe9dfc4); return testSound('death'); },
  soundCoin: (p) => { coinSparkle(p); return testSound('coin'); },
  soundLevelup: (p) => { levelUp(p); return testSound('levelup'); },
  soundLowhp: () => testSound('lowhp'),
  soundRoom: () => testSound('room'),
  soundBossroar: () => testSound('bossroar'),
};

const TEST_ALL = [
  [0, 'soundSwing'],
  [220, 'sparks'],
  [380, 'soundHit'],
  [560, 'roll'],
  [780, 'coin'],
  [860, 'soundCoin'],
  [980, 'gear'],
  [1200, 'crumble'],
  [1420, 'soundDeath'],
  [1640, 'hurt'],
  [1880, 'soundRoom'],
  [2120, 'levelup'],
  [2360, 'soundLevelup'],
  [2620, 'soundLowhp'],
  [2900, 'soundBossroar'],
  [3100, 'boss'],
];

/**
 * Fire the effects and sounds for a manual check. Returns the list of steps started.
 * __bladeboundFX.test()      -> full sequence at the hero (or scene origin)
 * __bladeboundFX.test('coin') -> one effect ('sparks', 'sparksHeavy', 'hurt', 'roll',
 *                               'coin', 'gear', 'crumble', 'boss', 'levelup', 'shake',
 *                               'soundSwing', 'soundHit', 'soundDeath', 'soundCoin',
 *                               'soundLevelup', 'soundLowhp', 'soundRoom', 'soundBossroar')
 */
export function test(kind = 'all', pos) {
  try {
    const p = pos && Number.isFinite(pos.x) ? pos : testOrigin();
    const run = (name) => {
      const fn = TEST_SINGLE[name];
      if (!fn) return false;
      try { fn(p); } catch (err) { /* not fatal */ }
      return true;
    };
    if (kind && kind !== 'all') {
      if (!TEST_SINGLE[kind]) return [];
      run(kind);
      return [kind];
    }
    const names = [];
    for (const [delay, name] of TEST_ALL) {
      names.push(name);
      window.setTimeout(() => run(name), delay);
    }
    return names;
  } catch (err) {
    return [];
  }
}

// Also sync the controls when audio.js changes the shared settings.
try {
  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('bladebound:fxchange', () => {
      state.shakeEnabled = readFxSettings().shake;
      syncControls();
    });
  }
} catch (err) { /* not fatal */ }

// ---------------------------------------------------------------- public surface
const api = {
  KEY: FX_KEY,
  MAX: FX_MAX_PARTICLES,
  init, update, clear, shake, setShakeEnabled, isShakeEnabled,
  hitSparks, rollDust, playerHurt, coinSparkle, gearPuff, crumble, levelUp,
  readFxSettings, writeFxSettings, mountControls, ensureStyles, stats, test,
};
export default api;

try {
  if (typeof window !== 'undefined') {
    window.__bladeboundFX = api;
    window.FX = api;
  }
} catch (err) { /* not fatal */ }
