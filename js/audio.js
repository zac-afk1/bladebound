// Bladebound — synthesized sound (Web Audio API only, no sound files).
// Self-contained. Audio starts on the first tap or key press (iPhone Safari needs a user gesture).
// Mute is saved in localStorage key `bladebound.fx.v1`, shared with js/fx.js.
//
// Usage:
//   import * as Audio from './audio.js';
//   Audio.play('swing'); Audio.play('hit', { heavy: true }); Audio.play('death', { boss: true });
//   Audio.play('coin'); Audio.play('levelup'); Audio.lowHp(player.hp / player.maxHp);
//   Audio.play('room'); Audio.play('bossroar');
//   Audio.mountControls();  // optional: adds the toggle buttons (same as FX.mountControls())

import { readFxSettings, writeFxSettings } from './fx.js';

export const AUDIO_KEY = 'bladebound.fx.v1';
const SAVE_KEY = 'bladebound.save.v2';
const MASTER_VOLUME = 0.5;
const MAX_VOICES = 16;

// Read mute from the v2 save settings first, then the live game settings, then the fx key.
function readSaveMute() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    const settings = data && data.settings;
    if (settings && typeof settings.mute === 'boolean') return settings.mute;
  } catch (err) { /* storage blocked or bad JSON */ }
  return null;
}

function readLiveMute() {
  try {
    const game = typeof window !== 'undefined' ? window.__bladebound : null;
    const settings = game && game.settings;
    if (settings && typeof settings.mute === 'boolean') return settings.mute;
  } catch (err) { /* not ready yet */ }
  return null;
}

function readInitialMute() {
  const fromSave = readSaveMute();
  if (fromSave !== null) return fromSave;
  const fromLive = readLiveMute();
  if (fromLive !== null) return fromLive;
  return readFxSettings().muted;
}

function writeSaveMute(on) {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return;
    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object') return;
    if (!data.settings || typeof data.settings !== 'object') data.settings = {};
    data.settings.mute = !!on;
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch (err) { /* storage blocked */ }
}

let ctx = null;
let master = null;
let noiseBuf = null;
let muted = readInitialMute();
let voices = 0;
const lastAt = Object.create(null);
const MIN_GAP = { swing: 45, hit: 26, death: 60, coin: 40, levelup: 350, lowhp: 1500, room: 300, bossroar: 500 };

// ---------------------------------------------------------------- context
function ensureCtx() {
  if (ctx) return ctx;
  const AC = typeof window !== 'undefined' ? (window.AudioContext || window.webkitAudioContext) : null;
  if (!AC) return null;
  try {
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : MASTER_VOLUME;
    let tail = master;
    try {
      if (typeof ctx.createDynamicsCompressor === 'function') {
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -20;
        comp.knee.value = 14;
        comp.ratio.value = 5;
        comp.attack.value = 0.004;
        comp.release.value = 0.18;
        master.connect(comp);
        tail = comp;
      }
    } catch (err) { /* compressor is optional */ }
    tail.connect(ctx.destination);
    const len = Math.max(1, Math.floor(ctx.sampleRate * 1.0));
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  } catch (err) {
    ctx = null;
    master = null;
    noiseBuf = null;
  }
  return ctx;
}

/** Create or resume the audio context. Call from a tap or key press handler. */
export function start() {
  try {
    const c = ensureCtx();
    if (!c) return false;
    if (c.state === 'suspended') {
      const p = c.resume();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    }
    return c.state === 'running';
  } catch (err) {
    return false;
  }
}

function applyMute() {
  try {
    if (ctx && master) master.gain.setTargetAtTime(muted ? 0 : MASTER_VOLUME, ctx.currentTime, 0.02);
  } catch (err) { /* not fatal */ }
}

// ---------------------------------------------------------------- primitives
function envGain(t, attack, dur, peak) {
  const g = ctx.createGain();
  const a = Math.max(0.002, attack || 0.006);
  const p = Math.max(0.0004, peak);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(p, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(a + 0.02, dur));
  return g;
}

function track(src) {
  voices++;
  src.onended = () => { voices = Math.max(0, voices - 1); };
}

function tone(o) {
  const t = o.t;
  const dur = o.dur;
  const osc = ctx.createOscillator();
  osc.type = o.type || 'sine';
  osc.frequency.setValueAtTime(Math.max(20, o.f0), t);
  if (Number.isFinite(o.f1) && o.f1 !== o.f0) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f1), t + dur);
  }
  let node = osc;
  if (o.lp) {
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(o.lp, t);
    if (Number.isFinite(o.lp1)) f.frequency.exponentialRampToValueAtTime(Math.max(40, o.lp1), t + dur);
    f.Q.value = o.q ?? 0.7;
    node.connect(f);
    node = f;
  }
  const g = envGain(t, o.attack, dur, o.gain ?? 0.1);
  node.connect(g);
  g.connect(master);
  if (o.lfo) {
    try {
      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(o.lfo.rate || 6, t);
      const lg = ctx.createGain();
      lg.gain.setValueAtTime(o.lfo.depth || 6, t);
      lfo.connect(lg);
      lg.connect(osc.frequency);
      lfo.start(t);
      lfo.stop(t + dur + 0.04);
    } catch (err) { /* not fatal */ }
  }
  osc.start(t);
  osc.stop(t + dur + 0.04);
  track(osc);
  return osc;
}

function noise(o) {
  if (!noiseBuf) return null;
  const t = o.t;
  const dur = o.dur;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = o.type || 'bandpass';
  f.Q.value = o.q ?? 0.9;
  f.frequency.setValueAtTime(Math.max(30, o.f0), t);
  f.frequency.exponentialRampToValueAtTime(Math.max(30, o.f1 ?? o.f0), t + dur);
  const g = envGain(t, o.attack, dur, o.gain ?? 0.15);
  src.connect(f);
  f.connect(g);
  g.connect(master);
  src.start(t, Math.random() * 0.5);
  src.stop(t + dur + 0.04);
  track(src);
  return src;
}

// ---------------------------------------------------------------- sound recipes
// Each recipe receives (t, opts). Times are in seconds on the AudioContext clock.

function sSwing(t, o = {}) {
  const heavy = !!o.heavy;
  noise({ t, dur: heavy ? 0.24 : 0.16, type: 'bandpass', f0: heavy ? 760 : 1050, f1: heavy ? 210 : 320, q: 1.1, gain: heavy ? 0.2 : 0.15, attack: 0.012 });
  tone({ t, dur: heavy ? 0.22 : 0.15, type: 'triangle', f0: heavy ? 300 : 420, f1: heavy ? 150 : 190, gain: 0.05, lp: 900, attack: 0.02 });
}

function sHit(t, o = {}) {
  const heavy = !!o.heavy;
  const partials = heavy
    ? [[505, 0.09, 0.16], [802, 0.065, 0.13], [1285, 0.045, 0.09]]
    : [[655, 0.075, 0.12], [1032, 0.055, 0.1], [1540, 0.035, 0.075]];
  for (const [f, g, d] of partials) {
    tone({ t, dur: d, type: 'triangle', f0: f * 1.02, f1: f * 0.96, gain: g, attack: 0.003, lp: 2800 });
  }
  noise({ t, dur: 0.05, type: 'bandpass', f0: 2300, f1: 1400, q: 0.9, gain: heavy ? 0.2 : 0.15, attack: 0.002 });
  if (heavy) tone({ t, dur: 0.18, type: 'sine', f0: 150, f1: 68, gain: 0.26, attack: 0.004 });
}

function sDeath(t, o = {}) {
  const boss = !!o.boss;
  tone({ t, dur: boss ? 0.6 : 0.3, type: 'sine', f0: boss ? 105 : 135, f1: boss ? 36 : 46, gain: boss ? 0.34 : 0.28, attack: 0.006 });
  noise({ t, dur: boss ? 0.55 : 0.26, type: 'lowpass', f0: boss ? 620 : 520, f1: 110, q: 0.7, gain: boss ? 0.24 : 0.17, attack: 0.006 });
  if (boss) {
    tone({ t: t + 0.02, dur: 0.75, type: 'sawtooth', f0: 88, f1: 38, gain: 0.14, attack: 0.05, lp: 420, q: 1.2, lfo: { rate: 9, depth: 8 } });
  }
}

function sCoin(t) {
  tone({ t, dur: 0.13, type: 'sine', f0: 1175, gain: 0.1, attack: 0.004, lp: 3600 });
  tone({ t: t + 0.06, dur: 0.2, type: 'sine', f0: 1568, gain: 0.09, attack: 0.004, lp: 3600 });
  tone({ t: t + 0.06, dur: 0.12, type: 'triangle', f0: 784, gain: 0.03, attack: 0.004, lp: 2200 });
}

function sLevelup(t) {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  for (let i = 0; i < notes.length; i++) {
    const tt = t + i * 0.085;
    const f = notes[i];
    tone({ t: tt, dur: 0.42, type: 'triangle', f0: f, gain: 0.11, attack: 0.012, lp: 2400 });
    tone({ t: tt, dur: 0.3, type: 'sine', f0: f * 2, gain: 0.03, attack: 0.012, lp: 3000 });
  }
}

function sLowhp(t) {
  for (const off of [0, 0.17]) {
    tone({ t: t + off, dur: 0.12, type: 'triangle', f0: 392, f1: 370, gain: 0.085, attack: 0.012, lp: 850 });
    tone({ t: t + off, dur: 0.16, type: 'sine', f0: 78, f1: 58, gain: 0.2, attack: 0.01 });
  }
}

function sRoom(t) {
  tone({ t, dur: 0.34, type: 'sine', f0: 98, f1: 52, gain: 0.28, attack: 0.01 });
  noise({ t, dur: 0.38, type: 'lowpass', f0: 950, f1: 180, q: 0.7, gain: 0.16, attack: 0.02 });
  tone({ t: t + 0.12, dur: 0.55, type: 'triangle', f0: 440, gain: 0.055, attack: 0.02, lp: 1800 });
  tone({ t: t + 0.12, dur: 0.5, type: 'sine', f0: 659.25, gain: 0.035, attack: 0.02, lp: 1800 });
}

function sBossroar(t) {
  tone({ t, dur: 0.95, type: 'sawtooth', f0: 88, f1: 46, gain: 0.24, attack: 0.09, lp: 950, lp1: 320, q: 2.2, lfo: { rate: 7.5, depth: 11 } });
  tone({ t: t + 0.02, dur: 0.9, type: 'sawtooth', f0: 94, f1: 50, gain: 0.12, attack: 0.1, lp: 600, lp1: 260, q: 1.5, lfo: { rate: 5.8, depth: 9 } });
  noise({ t, dur: 0.9, type: 'bandpass', f0: 210, f1: 130, q: 1.3, gain: 0.2, attack: 0.08 });
}

const SOUNDS = {
  swing: sSwing,
  hit: sHit,
  death: sDeath,
  coin: sCoin,
  levelup: sLevelup,
  lowhp: sLowhp,
  room: sRoom,
  bossroar: sBossroar,
};

// ---------------------------------------------------------------- public API
/**
 * Play a sound by name: swing, hit, death, coin, levelup, lowhp, room, bossroar.
 * opts: { heavy: true } for swing/hit, { boss: true } for death.
 * Returns true if a voice was started. Never throws.
 */
export function play(name, opts = {}) {
  try {
    if (muted) return false;
    const recipe = SOUNDS[name];
    if (!recipe) return false;
    const c = ensureCtx();
    if (!c) return false;
    if (c.state !== 'running') {
      const p = c.resume();
      if (p && typeof p.catch === 'function') p.catch(() => {});
      return false; // do not queue sounds while locked
    }
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const gap = MIN_GAP[name] ?? 30;
    if (lastAt[name] && now - lastAt[name] < gap) return false;
    if (voices >= MAX_VOICES) return false;
    lastAt[name] = now;
    recipe(c.currentTime + 0.002, opts && typeof opts === 'object' ? opts : {});
    return true;
  } catch (err) {
    return false;
  }
}

/** Play the low HP warning when hpRatio is at or below 0.3. Rate limited inside play(). */
export function lowHp(hpRatio) {
  if (Number.isFinite(hpRatio) && hpRatio > 0.3) return false;
  return play('lowhp');
}

export function setMuted(on) {
  muted = !!on;
  writeSaveMute(muted);
  writeFxSettings({ muted });
  applyMute();
  return muted;
}

export function toggleMute() {
  return setMuted(!muted);
}

export function isMuted() {
  return !!muted;
}

/** Number of voices still sounding. */
export function activeVoices() { return voices; }

/** Toggle buttons for sound and shake. Same as FX.mountControls(). */
export function mountControls(target) {
  try {
    const fx = typeof window !== 'undefined' ? window.__bladeboundFX : null;
    if (fx && typeof fx.mountControls === 'function') return fx.mountControls(target);
  } catch (err) { /* not fatal */ }
  return null;
}

/** Play a short demo of every sound, spaced out. Returns the list. */
export function test() {
  const names = ['swing', 'hit', 'coin', 'death', 'levelup', 'room', 'lowhp', 'bossroar'];
  try {
    start();
    names.forEach((name, i) => {
      window.setTimeout(() => { play(name, name === 'hit' ? { heavy: true } : (name === 'death' ? { boss: true } : {})); }, 60 + i * 520);
    });
  } catch (err) { /* not fatal */ }
  return names;
}

const Audio = { play, start, unlock: start, lowHp, setMuted, toggleMute, isMuted, activeVoices, mountControls, test, sounds: Object.keys(SOUNDS) };
export default Audio;

// Start on the first tap, click or key press; keep syncing mute with js/fx.js.
try {
  if (typeof window !== 'undefined') {
    const onGesture = () => { start(); };
    for (const ev of ['pointerdown', 'touchend', 'mousedown', 'touchstart', 'keydown']) {
      window.addEventListener(ev, onGesture, { passive: true, capture: true });
    }
    window.addEventListener('bladebound:fxchange', () => {
      const m = !!readFxSettings().muted;
      if (m !== muted) { muted = m; applyMute(); }
    });
    const onSettings = (event) => {
      const detail = event && event.detail;
      if (!detail || typeof detail.mute !== 'boolean') return;
      if (detail.mute !== muted) { muted = detail.mute; applyMute(); }
      writeSaveMute(muted);
    };
    window.addEventListener('bladebound:settings', onSettings);
    if (typeof document !== 'undefined' && document.addEventListener) {
      document.addEventListener('bladebound:settings', onSettings);
    }
    window.__bladeboundAudio = Audio;
    window.Audio = Audio;
  }
} catch (err) { /* not fatal */ }
