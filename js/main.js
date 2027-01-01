// Bladebound: boot, game state, input, camera, effects and the main loop.

import * as THREE from './vendor/three.module.js';
import * as models from './models.js';
import * as world from './world.js';
import * as save from './save.js';
import { Player, HERO_RADIUS, xpNeeded } from './player.js';
import { EnemyManager } from './enemies.js';
import { LootManager, generateGear, gearStatLabel, rarityMeta, gearScore } from './loot.js';
import { UI } from './ui.js';
import { Shell } from './shell.js';
import { createCharWindow } from './char-window.js';
import { heroLoadInfo } from './hero-real.js';
import { treeBonus, treeDamageMult, pointsLeft } from './skills-wiring.js';
import { createSkillBar } from './skill-bar.js';
import { createMinimap } from './minimap.js';
import { STORY, levelStory, levelCard } from './story.js';
import * as hub from './hub.js';
import { createHubUI } from './hub-ui.js';
import { createCutscene, HERO_SPOT } from './cutscene.js';
import { createCameraBeats } from './cam-beats.js';
import { createTablets } from './tablets.js';

// Hit feel modules are optional: load them if they exist, then guard every call so a
// missing file can never stop the game.
let FX = null;
let Audio = null;

function fxCall(name, ...args) {
if (!FX || typeof FX[name] !== 'function') return undefined;
try { return FX[name](...args); } catch (error) { return undefined; }
}

function sfx(name, opts) {
if (!Audio || typeof Audio.play !== 'function') return;
try { Audio.play(name, opts); } catch (error) { /* sound is optional */ }
}

function sfxLowHp(ratio) {
if (!Audio || typeof Audio.lowHp !== 'function') return;
try { Audio.lowHp(ratio); } catch (error) { /* sound is optional */ }
}

const GEAR_SLOTS = ['weapon', 'armour', 'helm', 'ring'];

/** Sum one stat across all worn gear, including old single-value item shapes. */
function totalStat(equipped, key) {
if (!equipped || typeof equipped !== 'object') return 0;
let total = 0;
for (const slot of GEAR_SLOTS) {
const item = equipped[slot];
if (!item) continue;
if (Array.isArray(item.stats) && item.stats.length) {
for (const s of item.stats) {
if (s && s.key === key) total += Number(s.value) || 0;
}
} else {
const value = Number(item.value) || 0;
if (key === 'damage' && slot === 'weapon') total += value;
else if (key === 'hp' && slot === 'armour') total += value;
else if (key === 'armour' && slot === 'helm') total += value;
else if (key === 'crit' && slot === 'ring') total += value;
else if (key === 'gold' && slot === 'ring') total += value;
}
}
return total;
}

const SPACE_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
const FLOOR_COLORS = { crate: 0x9a6a3d, barrel: 0x7d5636, spark: 0xfff0c8, gold: 0xffd35a, dust: 0xcbb99b };

function enemyCenter(e) {
if (e.kind === 'slime') return 0.72;
if (e.kind === 'bat') return 1.58;
if (e.def.boss) return 2.0;
return 1.35;
}

// ---------------------------------------------------------------- particles + slash trail
class Fx {
constructor(scene, max = 150) {
this.max = max;
this.parts = new Array(max).fill(null);
this.next = 0;
const geo = new THREE.BoxGeometry(0.12, 0.12, 0.12);
const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
this.mesh = new THREE.InstancedMesh(geo, mat, max);
this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
this.mesh.frustumCulled = false;
this.mesh.renderOrder = 2;
scene.add(this.mesh);
this._m = new THREE.Matrix4();
this._q = new THREE.Quaternion();
this._e = new THREE.Euler();
this._p = new THREE.Vector3();
this._s = new THREE.Vector3();
this._c = new THREE.Color();
this._zero = new THREE.Matrix4().makeScale(0, 0, 0);
for (let i = 0; i < max; i++) {
this.mesh.setMatrixAt(i, this._zero);
this.mesh.setColorAt(i, this._c.setHex(0xffffff));
}
this.mesh.instanceMatrix.needsUpdate = true;
this.mesh.instanceColor.needsUpdate = true;
}

burst(pos, color, count = 8, opts = {}) {
const speed = opts.speed ?? 3.2;
const up = opts.up ?? 2.6;
const gravity = opts.gravity ?? 10;
const life = opts.life ?? 0.5;
const size = opts.size ?? 1;
const spread = opts.spread ?? 0.3;
const baseY = opts.y ?? 0.8;
for (let n = 0; n < count; n++) {
const idx = this.next;
this.next = (this.next + 1) % this.max;
const angle = Math.random() * Math.PI * 2;
const horizontal = speed * (0.35 + Math.random() * 0.65);
const lifeNow = life * (0.7 + Math.random() * 0.5);
this.parts[idx] = {
x: pos.x + (Math.random() - 0.5) * spread,
y: baseY + (Math.random() - 0.5) * spread * 1.3,
z: pos.z + (Math.random() - 0.5) * spread,
vx: Math.cos(angle) * horizontal,
vy: up * (0.45 + Math.random() * 0.65),
vz: Math.sin(angle) * horizontal,
gravity, life: lifeNow, maxLife: lifeNow,
size: size * (0.65 + Math.random() * 0.7),
rx: Math.random() * 6, ry: Math.random() * 6, rz: Math.random() * 6,
sx: (Math.random() - 0.5) * 12, sy: (Math.random() - 0.5) * 12, sz: (Math.random() - 0.5) * 12,
};
this.mesh.setColorAt(idx, this._c.setHex(color));
}
if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
}

update(dt) {
let any = false;
for (let i = 0; i < this.max; i++) {
const p = this.parts[i];
if (!p) continue;
any = true;
p.life -= dt;
if (p.life <= 0) {
this.parts[i] = null;
this.mesh.setMatrixAt(i, this._zero);
continue;
}
p.vy -= p.gravity * dt;
p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
if (p.gravity > 0 && p.y < 0.05) { p.y = 0.05; p.vy *= -0.35; p.vx *= 0.55; p.vz *= 0.55; }
p.rx += p.sx * dt; p.ry += p.sy * dt; p.rz += p.sz * dt;
const s = p.size * Math.min(1, p.life / (p.maxLife * 0.45));
this._e.set(p.rx, p.ry, p.rz);
this._q.setFromEuler(this._e);
this._p.set(p.x, p.y, p.z);
this._s.setScalar(s);
this._m.compose(this._p, this._q, this._s);
this.mesh.setMatrixAt(i, this._m);
}
if (any) this.mesh.instanceMatrix.needsUpdate = true;
}

clear() {
this.parts.fill(null);
for (let i = 0; i < this.max; i++) this.mesh.setMatrixAt(i, this._zero);
this.mesh.instanceMatrix.needsUpdate = true;
}
}

// ---------------------------------------------------------------- boot
function boot() {
const canvas = document.getElementById('game-canvas');
const ui = new UI();
const shell = new Shell({ ui });
const charWindow = createCharWindow({
root: document.getElementById('char-window'),
bagButton: ui.buttons.bag,
onClose: () => closeBag(),
onChange: () => {
ui.updateHud(state, player);
saveNow();
},
});
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.BasicShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x080b14);
scene.fog = new THREE.Fog(0x080b14, 31, 64);
const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 150);

const hemi = new THREE.HemisphereLight(0xa6c4ff, 0x2c1b26, 1.45);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffe0b8, 2.5);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -15;
sun.shadow.camera.right = 15;
sun.shadow.camera.top = 15;
sun.shadow.camera.bottom = -15;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 52;
sun.shadow.bias = -0.0008;
sun.shadow.normalBias = 0.04;
scene.add(sun);
scene.add(sun.target);
const rim = new THREE.DirectionalLight(0x7b9cff, 0.6);
rim.position.set(9, 9, -12);
scene.add(rim);

world.initWorld(scene);
hub.initHub(scene);
const player = new Player(scene);
const enemies = new EnemyManager(scene);
const loot = new LootManager(scene);
const fx = new Fx(scene);
fxCall('init', scene);

// Slash trail (one mesh, re-shaped for each combo).
const slashGroup = new THREE.Group();
const slashMat = new THREE.MeshBasicMaterial({
color: 0xcfe6ff, transparent: true, opacity: 0, side: THREE.DoubleSide,
depthWrite: false, blending: THREE.AdditiveBlending,
});
const slashMesh = new THREE.Mesh(new THREE.BufferGeometry(), slashMat);
slashMesh.rotation.x = Math.PI / 2;
slashGroup.add(slashMesh);
slashGroup.visible = false;
scene.add(slashGroup);
const slashCache = new Map();
const slash = { t: 0, dur: 0.2, heavy: false, group: slashGroup, mesh: slashMesh };
const skillBar = createSkillBar({
onCast: (id) => { if (mode === 'playing') player.queueActive(id); },
});
const minimap = createMinimap(document.getElementById('minimap'));
const hubUI = createHubUI({
getState: () => state,
onChange: () => { ui.updateHud(state, player); saveNow(); },
onEnterLevel: (id) => startLevel(id),
onIntroDone: () => afterIntro(),
});

// Opening cutscene (New Game only), in-level camera beats and the lore tablet panel.
const cutscene = createCutscene({ scene, camera, hub, world, player, onFinish: (wasSkipped) => afterCutscene(wasSkipped) });
const _beatFwd = new THREE.Vector3();
const camBeats = createCameraBeats({
  camera, player, enemies, world,
  onEnd: () => {
    // Continue the follow camera from where the beat left the view.
    camPos.copy(camera.position);
    _beatFwd.set(0, 0, -1).applyQuaternion(camera.quaternion);
    camLook.copy(camera.position).addScaledVector(_beatFwd, 12);
  },
});
const tablets = createTablets({
  onOpen: () => {
    if (mode !== 'playing') return;
    camBeats.cancel();
    mode = 'tablet';
    resetInput();
    document.body.classList.remove('tablet-near');
  },
  onClose: () => {
    if (mode !== 'tablet') return;
    mode = 'playing';
    nearTablet = null;
    resetInput();
    last = performance.now();
  },
});
let nearTablet = null;

let mode = 'title';
let pausedFrom = 'playing';
let bagFrom = 'playing';
let state = save.newState();
let hasRunStarted = false;
let saveDirty = false;
let saveTimer = 0;
let victoryTimer = -1;
let doorMsgTimer = 0;
let wardenRoared = false;
let viewW = window.innerWidth;
let viewH = window.innerHeight;
let shake = 0;
let firstFrame = true;
let last = performance.now();
let settings = save.readSettings();
let activeSlot = save.getActiveSlot();
const wideQuery = window.matchMedia('(min-width: 1100px) and (pointer: fine)');

ctxFindAim.lastTarget = null;

// ------------------------------------------------------------ settings + shell wiring
shell.applySettings(settings);
// Optional bridge to js/fx.js and js/audio.js (window.__bladeboundFX), when those modules are loaded.
function pushSettingsToFx() {
try {
const fx = FX || window.__bladeboundFX;
if (!fx) return;
// Write both values in one call so a stale mute value cannot bounce back through bladebound:fxchange.
if (typeof fx.writeFxSettings === 'function') fx.writeFxSettings({ shake: settings.shake, muted: settings.mute });
else if (typeof fx.setShakeEnabled === 'function') fx.setShakeEnabled(settings.shake);
} catch (error) { /* the FX module is optional */ }
}
pushSettingsToFx();
window.addEventListener('bladebound:fxchange', (event) => {
const detail = event && event.detail;
if (!detail || typeof detail !== 'object') return;
const next = save.sanitizeSettings({ mute: detail.muted === true, shake: detail.shake !== false });
if (next.mute === settings.mute && next.shake === settings.shake) return;
settings = next;
save.writeSettings(settings);
shell.applySettings(settings);
if (!settings.shake) shake = 0;
});
shell.onSettingsChange = (next) => {
settings = save.sanitizeSettings(next);
save.writeSettings(settings);
if (!settings.shake) shake = 0;
pushSettingsToFx();
document.dispatchEvent(new CustomEvent('bladebound:settings', { detail: { ...settings } }));
};
shell.onLoadSlot = (index) => {
const loaded = save.readSlot(index);
if (!loaded) { shell.refreshSlots(); return; }
activeSlot = index;
state = loaded;
beginRun(false, index);
};
shell.onNewInSlot = (index) => {
const existing = save.readSlot(index);
if (existing) {
ui.showConfirm({
title: `Overwrite Slot ${index + 1}?`,
text: `Slot ${index + 1} holds Level ${existing.level} · ${existing.gold} gold. A new run replaces it. There is no undo.`,
confirmLabel: 'New Game',
tone: 'danger',
onConfirm: () => { beginRun(true, index); },
});
} else {
beginRun(true, index);
}
};

// ------------------------------------------------------------ camera
const CAM_DIR = new THREE.Vector3(0, 1.0, 0.76).normalize();
const PANEL_SPACE = 236; // px reserved for the desktop side panel
const camPos = new THREE.Vector3();
const camLook = new THREE.Vector3();
const _target = new THREE.Vector3();
const _desired = new THREE.Vector3();
const _v = new THREE.Vector3();

function updateCamera(dt, snap = false) {
// A short camera beat (Warden wake, beacon light) owns the camera while it runs.
if (!snap && camBeats.update(dt)) return;
const aspect = camera.aspect;
const portrait = aspect < 0.86;
let dist, shift = 0, lookY = 0.85;
if (mode === 'title') {
dist = portrait ? 20.5 : 17.5;
shift = aspect > 1.15 ? (aspect > 1.45 ? 4.0 : 3.2) : 0;
lookY = portrait ? 1.85 : 1.35;
} else {
dist = portrait ? 28 : (aspect < 1.3 ? 22.5 : 19.5);
}
if (mode !== 'title' && wideQuery.matches) {
// Desktop side panel: a slightly wider view, with the hero centred in the open playfield.
dist += 0.4;
const pxPerWorld = (viewH * 0.5) / (dist * Math.tan((camera.fov * Math.PI) / 360));
shift -= (PANEL_SPACE * 0.5) / pxPerWorld;
}
_target.set(player.pos.x - shift, lookY, player.pos.z);
if (mode === 'title') {
if (portrait) _target.z -= 0.55;
else _target.z += -2.2 + Math.sin(performance.now() * 0.00024) * 0.2;
}
_desired.copy(_target).addScaledVector(CAM_DIR, dist);
if (mode === 'playing') {
// Keep the camera inside the room. Near a map edge the view pulls in along the same
// line instead of sitting behind the wall, so no wall top blocks the hero.
const cb = world.getCamBounds && world.getCamBounds();
if (cb) {
const dx = CAM_DIR.x * dist, dz = CAM_DIR.z * dist;
let k = 1;
if (dx > 0.001) k = Math.min(k, (cb.maxX - _target.x) / dx);
else if (dx < -0.001) k = Math.min(k, (cb.minX - _target.x) / dx);
if (dz > 0.001) k = Math.min(k, (cb.maxZ - _target.z) / dz);
else if (dz < -0.001) k = Math.min(k, (cb.minZ - _target.z) / dz);
k = Math.max(0.05, Math.min(1, k));
if (k < 1) {
// Slide back along the view line to the edge and keep the camera height, so the
// view still looks down over the hall ahead instead of into the wall top. Then
// aim a little further up the hall, so the wall behind the hero stays off screen.
_desired.set(_target.x + dx * k, _desired.y, _target.z + dz * k);
_target.z -= (1 - k) * 5.0;
}
}
}
if (snap) {
camPos.copy(_desired);
camLook.copy(_target);
} else {
const k = 1 - Math.exp(-6.5 * dt);
camPos.lerp(_desired, k);
camLook.lerp(_target, k);
}
camera.position.copy(camPos);
if (shake > 0.001) {
camera.position.x += (Math.random() - 0.5) * shake * 0.6;
camera.position.y += (Math.random() - 0.5) * shake * 0.42;
camera.position.z += (Math.random() - 0.5) * shake * 0.3;
}
camera.lookAt(camLook);
sun.position.set(player.pos.x - 8, 17, player.pos.z + 10);
sun.target.position.set(player.pos.x, 0.5, player.pos.z);
sun.target.updateMatrixWorld();
}

function addShake(amount) {
if (!settings.shake) return;
// Use the shared hit-feel shake when it is loaded; keep the old fallback when it is not.
if (FX && typeof FX.shake === 'function') {
fxCall('shake', amount);
return;
}
shake = Math.max(shake, amount);
}

function projectToScreen(wx, wy, wz) {
_v.set(wx, wy, wz).project(camera);
return { x: (_v.x * 0.5 + 0.5) * viewW, y: (-_v.y * 0.5 + 0.5) * viewH, visible: _v.z < 1 };
}

function floatAt(wx, wy, wz, text, type = 'dmg') {
const p = projectToScreen(wx, wy, wz);
if (p.visible) ui.floatText(p.x, p.y, text, type);
}

// ------------------------------------------------------------ sound-free feedback + combat
function spawnSlash(swing) {
const half = Math.acos(swing.arcCos);
const key = `${swing.range.toFixed(2)}:${half.toFixed(2)}`;
let geo = slashCache.get(key);
if (!geo) {
geo = new THREE.RingGeometry(swing.range * 0.3, swing.range, 24, 1, Math.PI / 2 - half, half * 2);
slashCache.set(key, geo);
}
slashMesh.geometry = geo;
slashGroup.position.set(player.pos.x, 0.95, player.pos.z);
slashGroup.rotation.y = swing.facing;
slashGroup.scale.setScalar(0.86);
slashGroup.visible = true;
slash.t = 0;
slash.dur = swing.heavy ? 0.3 : 0.2;
slash.heavy = swing.heavy;
slashMat.color.setHex(swing.heavy ? 0xffd27a : 0xcfe6ff);
slashMat.opacity = swing.heavy ? 0.68 : 0.52;
}

function updateSlash(dt) {
if (!slashGroup.visible) return;
slash.t += dt;
const p = slash.t / slash.dur;
if (p >= 1) { slashGroup.visible = false; slashMat.opacity = 0; return; }
slashMat.opacity = (1 - p) * (slash.heavy ? 0.68 : 0.52);
slashGroup.scale.setScalar(0.86 + 0.17 * p);
}

/** Damage one enemy from an active skill (or any direct hit). Returns the dealt hit or null. */
function hitEnemyDirect(enemy, amount, opts = {}) {
if (!enemy || enemy.dead) return null;
const dirX = Number(opts.dirX) || 0, dirZ = Number(opts.dirZ) || 0;
const knockback = Math.max(0, Number(opts.knockback) || 0) * (player._tree ? player._tree.knockback : 1);
const heavy = !!opts.heavy;
// Tree passives + War Cry buff, then the crit roll (gear crit + tree crit).
let damage = Number(amount) * treeDamageMult(player);
const critChance = Math.max(0, Number(player.crit) || 0) / 100;
const isCrit = critChance > 0 && Math.random() < critChance;
if (isCrit) damage *= player._tree ? player._tree.critMult : 1.5;
enemyCtx.crit = isCrit;
const result = enemy.takeDamage(damage, dirX, dirZ, knockback, heavy) || {};
enemyCtx.crit = false;
handleEnemyHit(enemy, result.dealt || Math.round(damage), heavy, !!result.killed);
if (result.killed) handleEnemyKilled(enemy);
return { dealt: result.dealt || Math.round(damage), killed: !!result.killed };
}

function handleSwing(swing) {
spawnSlash(swing);
sfx('swing', { heavy: !!swing.heavy });
// Tree passives and the War Cry buff multiply every hit the hero deals.
let damage = swing.damage * treeDamageMult(player);
// Roll crit from gear + tree crit percent: x(1.5 + crit mult bonus) damage and heavy feedback.
const critChance = Math.max(0, Number(player.crit) || 0) / 100;
const isCrit = critChance > 0 && Math.random() < critChance;
if (isCrit) damage *= player._tree ? player._tree.critMult : 1.5;
enemyCtx.crit = isCrit;
// Skill swings (combo -1) also grow with the rangeBonus passive.
const range = swing.combo === -1 ? swing.range * (player._tree ? player._tree.range : 1) : swing.range;
const knockback = (Number(swing.knockback) || 0) * (player._tree ? player._tree.knockback : 1);
const hits = enemies.hitArc(swing.origin, swing.dirX, swing.dirZ, range, swing.arcCos, damage, knockback, swing.heavy, enemyCtx);
enemyCtx.crit = false;
const events = world.damageProps(swing.origin, swing.dirX, swing.dirZ, swing.range, swing.arcCos, swing.heavy);
for (const ev of events) {
if (ev.kind === 'hit') {
fx.burst({ x: ev.x, z: ev.z }, FLOOR_COLORS.crate, 4, { y: 0.7, speed: 2.2, up: 2.2, life: 0.35, gravity: 10, size: 0.75, spread: 0.4 });
addShake(0.09);
} else {
fx.burst({ x: ev.x, z: ev.z }, ev.propType === 'barrel' ? FLOOR_COLORS.barrel : FLOOR_COLORS.crate, 16, { y: 0.55, speed: 3.6, up: 3.8, life: 0.65, gravity: 13, size: 1.0, spread: 0.6 });
addShake(0.16);
const gold = ev.propType === 'crate' ? 2 + Math.floor(Math.random() * 3) : 1 + Math.floor(Math.random() * 3);
loot.spawnGold({ x: ev.x, z: ev.z }, gold, { spread: 1.6 });
if (Math.random() < (ev.propType === 'crate' ? 0.1 : 0.06)) {
const dropped = loot.spawnGear({ x: ev.x, z: ev.z }, null, { level: state.level, delay: 0.6 });
if (dropped) fxCall('gearPuff', { x: ev.x, z: ev.z }, rarityMeta(dropped.rarity).glow);
}
}
}
if (hits > 0) addShake(swing.heavy ? 0.4 : 0.16);
}


function handleEnemyHit(enemy, damage, heavy, killed) {
const crit = !!enemyCtx.crit;
const strong = !!heavy || crit;
// Lifesteal passive heals a fraction of every hit the hero lands.
const steal = treeBonus(player, 'lifestealPct');
if (steal > 0 && damage > 0 && !player.dead) player.heal(damage * steal);
floatAt(enemy.pos.x, enemyCenter(enemy) + 0.75, enemy.pos.z, String(Math.round(damage)), strong ? 'heavy' : 'dmg');
fxCall('hitSparks', { x: enemy.pos.x, z: enemy.pos.z }, { y: enemyCenter(enemy), heavy: strong });
sfx('hit', { heavy: strong });
addShake(strong ? 0.24 : 0.07);
if (enemy.def.boss || enemy.def.miniBoss) ui.updateBoss(bossForHud());
}

function handleEnemyKilled(enemy) {
const def = enemy.def;
const pos = { x: enemy.pos.x, z: enemy.pos.z };
const cy = enemyCenter(enemy);
const boss = !!(def.boss || def.miniBoss);
state.run.kills += 1;

fxCall('crumble', pos, def.burst, { y: cy, boss });
sfx('death', { boss });
addShake(boss ? 0.9 : 0.2);

const gold = def.gold[0] + Math.floor(Math.random() * (def.gold[1] - def.gold[0] + 1));
loot.spawnGold(pos, gold, { spread: boss ? 2.8 : 1.8 });
if (boss || Math.random() < def.gearChance) {
const forced = boss ? (Math.random() < 0.4 ? 'epic' : 'rare') : null;
const dropped = loot.spawnGear(pos, null, { rarity: forced, level: state.level + (boss ? 1 : 0), delay: boss ? 0.55 : 0.35 });
if (dropped) fxCall('gearPuff', pos, rarityMeta(dropped.rarity).glow);
if (boss) {
const spot = { x: enemy.pos.x + 0.5, z: enemy.pos.z + 0.3 };
const extra = loot.spawnGear(spot, null, { level: state.level + 1, delay: 0.65 });
if (extra) fxCall('gearPuff', spot, rarityMeta(extra.rarity).glow);
}
}

const gained = player.gainXp(state, def.xp);
if (gained > 0) {
fxCall('levelUp', { x: player.pos.x, z: player.pos.z });
sfx('levelup');
ui.showLevelUp(state.level);
floatAt(player.pos.x, 2.55, player.pos.z, 'LEVEL UP', 'heal');
addShake(0.2);
charWindow.refresh();
hintSkillPoint();
}

if (boss) {
// The Warden is down. The beacon can now be lit; there is no room to clear.
state.flags.wardenDefeated = true;
world.setWardenAlive(false);
player.invuln = Math.max(player.invuln, 1.6);
ui.toast(levelStory(world.getLevel().id).wardenDown, { color: '#ffb15a', icon: 'crown' });
}
ui.updateBoss(bossForHud());
ui.updateHud(state, player);
markDirty();
}

function handlePlayerHit(damage, enemy, fromX, fromZ) {
if (mode !== 'playing') return;
const took = player.takeDamage(damage, fromX, fromZ);
if (!took) return;
ui.hitFlash();
addShake(0.36);
ui.updateHud(state, player);
floatAt(player.pos.x, 2.35, player.pos.z, `-${Math.max(1, Math.round(damage))}`, 'player');
fxCall('playerHurt', { x: player.pos.x, z: player.pos.z });
if (player.dead) onPlayerDeath();
}

/** The Warden bar shows only while the hero is in the arena and the Warden is awake (or close). */
function bossForHud() {
const b = enemies.getBoss();
if (!b) return null;
const door = world.getInfo().door;
// The entry hall and the south rooms keep the bar hidden until the hero is past the north door.
if (!door || player.pos.z >= door.z - 1) return null;
const dx = b.pos.x - player.pos.x, dz = b.pos.z - player.pos.z;
const near = dx * dx + dz * dz < 6 * 6;
const awake = b.state !== 'idle';
return awake || near ? b : null;
}

// Hero movement inside Hearthhold: same controls, hub ground collision.
const hubCtx = {
findAim: () => null,
getEnemies: () => [],
movePlayer: (dx, dz) => hub.moveCircle(player.pos, dx, dz, HERO_RADIUS),
};

/** Swap the scene between the dungeon and the hub: sky colours, level visibility, ground collision. */
function setHubMode(on) {
hub.setHubVisible(on);
world.setLevelVisible(!on);
if (on) {
scene.background.setHex(hub.getNightColor());
scene.fog.color.setHex(hub.getNightColor());
scene.fog.near = 26; scene.fog.far = 74;
world.setCollisionProvider((pos, dx, dz, r) => hub.moveCircle(pos, dx, dz, r));
} else {
scene.background.setHex(0x080b14);
scene.fog.color.setHex(0x080b14);
scene.fog.near = 31; scene.fog.far = 64;
world.setCollisionProvider(null);
}
}

/** Sky, fog and light for the level on screen (each level def carries its own lighting). */
function applyLevelLight(def) {
const lt = (def && def.lighting) || {};
const sky = lt.sky || 0x080b14;
scene.background.setHex(sky);
scene.fog.color.setHex(sky);
scene.fog.near = lt.fogNear || 31;
scene.fog.far = lt.fogFar || 64;
hemi.intensity = lt.hemi ?? 1.45;
hemi.color.setHex(lt.hemiSky || 0xa6c4ff);
hemi.groundColor.setHex(lt.hemiGround || 0x2c1b26);
sun.intensity = lt.sun ?? 2.5;
sun.color.setHex(lt.sunColor || 0xffe0b8);
rim.intensity = lt.rim ?? 0.6;
}

const enemyCtx = {
playerPos: player.pos, playing: false, playerDead: false, crit: false,
onHitPlayer: handlePlayerHit,
onEnemyHit: handleEnemyHit,
onEnemyKilled: handleEnemyKilled,
};

function ctxFindAim(pos, currentFacing, nextCombo) {
const enemy = enemies.findNearest(pos, nextCombo === 2 ? 4.0 : 3.7);
ctxFindAim.lastTarget = enemy || null;
if (enemy) return Math.atan2(enemy.pos.x - pos.x, enemy.pos.z - pos.z);
const prop = world.findNearestBreakable(pos, 2.55);
if (prop) return Math.atan2(prop.x - pos.x, prop.z - pos.z);
return null;
}

const playerCtx = {
findAim: ctxFindAim,
onDodge: (dir, pos) => {
fxCall('rollDust', { x: pos.x, z: pos.z }, dir);
addShake(0.07);
},
onSwing: handleSwing,
getEnemies: () => enemies.enemies,
hitEnemy: (enemy, amount, opts) => { hitEnemyDirect(enemy, amount, opts); },
knockEnemy: (enemy, dirX, dirZ, knockback) => {
if (!enemy || enemy.dead || !(knockback > 0)) return;
const ks = enemy.def && Number.isFinite(enemy.def.knockScale) ? enemy.def.knockScale : 1;
const kb = knockback * (player._tree ? player._tree.knockback : 1);
enemy.knockX += dirX * kb * ks;
enemy.knockZ += dirZ * kb * ks;
},
movePlayer: (dx, dz) => world.moveCircle(player.pos, dx, dz, HERO_RADIUS),
};

// ------------------------------------------------------------ loot rules
loot.onGold = (value, drop) => {
const goldFind = player._tree ? player._tree.goldFind : 1;
const gain = Math.round(value * (1 + totalStat(state.equipped, 'gold') / 100) * goldFind);
state.gold += gain;
state.run.goldFound += gain;
fxCall('coinSparkle', { x: drop.root.position.x, z: drop.root.position.z });
sfx('coin');
markDirty();
};

loot.onGear = (gear, drop) => acceptGear(gear, drop);

function gearIcon(slot) {
if (slot === 'weapon') return 'sword';
if (slot === 'armour') return 'armour';
if (slot === 'helm') return 'shield';
return 'spark';
}

function noteBestItem(gear) {
const run = state.run;
if (!run || !gear) return;
const prev = run.bestItem;
const better = !prev || gearScore(gear) > (Number.isFinite(prev.score) ? prev.score : gearScore(prev));
if (better) {
run.bestItem = {
id: gear.id, name: gear.name, rarity: gear.rarity, slot: gear.slot, value: gear.value, stat: gear.stat,
stats: Array.isArray(gear.stats) ? gear.stats.map((s) => ({ key: s.key, value: s.value })) : undefined,
score: Math.round(gearScore(gear) * 100) / 100,
};
}
}

/** A better item equips at once; anything else goes in the bag (max 8). */
function acceptGear(gear, drop) {
noteBestItem(gear);
const meta = rarityMeta(gear.rarity);
const current = state.equipped[gear.slot];
const dropPos = { x: drop.root.position.x, z: drop.root.position.z };
if (!current || gearScore(gear) > gearScore(current)) {
state.equipped[gear.slot] = gear;
player.recalcStats(true);
if (current) {
if (state.bag.length < save.MAX_BAG) {
state.bag.push(current);
} else {
// Bag is full: leave the old piece on the floor rather than delete it.
loot.spawnGear(dropPos, current, { delay: 1.8, spread: 0.4 });
}
}
fxCall('gearPuff', dropPos, meta.glow);
ui.toast(`Equipped ${gear.name} · ${gearStatLabel(gear)}`, { color: meta.color, icon: gearIcon(gear.slot) });
ui.updateHud(state, player);
markDirty();
return true;
}
if (state.bag.length < save.MAX_BAG) {
state.bag.push(gear);
fxCall('gearPuff', dropPos, meta.glow);
ui.toast(`Satchel: ${gear.name} · ${gearStatLabel(gear)}`, { color: meta.color, icon: 'bag' });
ui.updateHud(state, player);
markDirty();
return true;
}
if (!drop.warnedAt || drop.age - drop.warnedAt > 5) {
drop.warnedAt = drop.age;
ui.toast('Satchel full. Equip or swap an item first.', { color: '#f2bf5b', icon: 'bag' });
}
return false;
}

// ------------------------------------------------------------ run flow
function markDirty() { saveDirty = true; }

/** Persist state. Safe to call in any mode. */
function saveNow() {
if (!hasRunStarted) return;
if (mode !== 'dead') {
state.position.x = player.pos.x;
state.position.z = player.pos.z;
}
save.writeSave(state, activeSlot);
saveDirty = false;
saveTimer = 4;
}

function resetInput() {
keys.clear();
joy.active = false;
joy.id = null;
joy.x = 0; joy.y = 0;
input.moveX = 0; input.moveY = 0;
input.attack = false; input.dodge = false;
ui.setJoystick(0, 0);
ui.pressButton(ui.buttons.attack, false);
ui.pressButton(ui.buttons.dodge, false);
}

/** Load the one planned level from its tiles and fill in the saved run state. */
function enterLevel(opts = {}) {
state.room = 0;
wardenRoared = false;
const f = state.flags || (state.flags = {});
world.resetLevel({
keyHeld: !!f.keyHeld,
beaconLit: !!f.beaconLit,
wardenDefeated: !!f.wardenDefeated,
openedChests: f.openedChests || [],
});
loot.clear();
fx.clear();
fxCall('clear');
slashGroup.visible = false;
nearTablet = null;
tablets.setNear(null);
document.body.classList.remove('tablet-near');
const level = world.getLevel();
const spawns = world.getSpawns().filter((s) => !(s.warden && f.wardenDefeated));
enemies.spawnRoom({ enemies: spawns, level: level.id }, state);
ui.setLevel(level);
if (!opts.silentBanner) ui.showBanner(levelStory(level.id).kicker || STORY.world, level.name);
sfx('room');
saveNow();
}

function beginRun(isNew, slotIndex) {
if (charWindow.isOpen()) charWindow.close();
if (typeof slotIndex === 'number' && slotIndex >= 0 && slotIndex < save.SLOT_COUNT) activeSlot = Math.floor(slotIndex);
if (isNew) {
if (activeSlot < 0 || activeSlot >= save.SLOT_COUNT) activeSlot = Math.max(0, save.firstEmptySlot());
state = save.newState();
// The class picker stores its choice in the side key before it starts the run.
try {
const picked = localStorage.getItem('bladebound.save.v1.class');
if (['warrior', 'rogue', 'mage', 'cleric'].includes(picked)) state.class = picked;
} catch (error) { /* storage blocked */ }
} else if (activeSlot < 0) {
activeSlot = Math.max(0, save.mostRecentSlot());
}
hasRunStarted = true;
victoryTimer = -1;
saveDirty = false;
ui.hideAllModals();
shell.closeSheets();
ui.hideTitle();
if (isNew) {
// Title -> opening cutscene -> opening card -> Hearthhold.
resetLevelFlags();
state.hub = true;
tablets.close();
nearTablet = null;
document.body.classList.remove('tablet-near');
mode = 'cutscene';
resetInput();
ui.showHud(false);
hubUI.hideIntro();
// The hero waits at the cliff edge of Hearthhold for the second cutscene shot.
player.resetForRun(state, HERO_SPOT.x, HERO_SPOT.z, Math.PI);
cutscene.start();
saveNow();
return;
}
if (state.hub) {
// Continue loads straight into Hearthhold with the saved progress.
enterHub({ keepSpot: true });
return;
}
showLevelRun();
}

/** Fresh level flags for one run of a level (key, door, Warden, beacon, chests). */
function resetLevelFlags() {
const f = state.flags || (state.flags = {});
f.keyHeld = false;
f.wardenDefeated = false;
f.beaconLit = false;
f.openedChests = [];
}

/** The opening cutscene ended: a tap skips straight to Hearthhold, the natural end shows the opening card. */
function afterCutscene(wasSkipped) {
if (mode !== 'cutscene') return;
camBeats.cancel();
resetInput();
if (wasSkipped) { enterHub(); return; }
state.hub = true;
mode = 'intro';
resetInput();
ui.showHud(false);
updateCamera(0.016, true);
hubUI.showIntro();
saveNow();
}

/** The opening card closed: walk into Hearthhold. */
function afterIntro() {
if (mode !== 'intro') return;
enterHub();
}

/** Show Hearthhold: hide the level, no enemies, hub controls and panels. */
function enterHub(opts = {}) {
if (charWindow.isOpen()) charWindow.close();
cutscene.stop();
camBeats.cancel();
tablets.close();
nearTablet = null;
document.body.classList.remove('tablet-near');
resetInput();
ui.hideAllModals();
shell.closeSheets();
ui.hideTitle();
setHubMode(true);
enemies.clear();
loot.clear();
fx.clear();
fxCall('clear');
slashGroup.visible = false;
document.body.classList.add('mode-hub');
state.hub = true;
const spawn = hub.getSpawn();
const p = state.position;
// A saved hub spot is kept when it is still open ground; a new run wakes at the south path.
if (!opts.keepSpot || !p || !hub.canStandAt(p.x, p.z, HERO_RADIUS)) {
state.position = { x: spawn.x, z: spawn.z };
}
player.resetForRun(state, state.position.x, state.position.z, Math.PI);
ui.setLevel({ name: STORY.hub.name, storyKey: 'level1' });
ui.updateBoss(null);
ui.showHud(true);
ui.showDeath(false);
ui.showVictory(false);
ui.showPause(false);
ui.setDodgeReady(true);
ui.updateHud(state, player);
hubUI.setTarget(null);
hubUI.setGoalText(hubUI.hubGoal(state));
hubUI.setHubVisible(true);
hubUI.refreshChrome();
mode = 'hub';
updateCamera(0.016, true);
saveNow();
shell.tick(state);
}

/** Start one level of the Ember Gate list. Each level needs the one before it cleared. */
function startLevel(id) {
const openIds = ['ashen-gate', 'hall-of-bones', 'ossuary', 'crystal-hollow'];
if (!openIds.includes(id)) return;
const cleared = (state.progress && Array.isArray(state.progress.cleared)) ? state.progress.cleared : [];
if (id === 'hall-of-bones' && !cleared.includes('ashen-gate')) return;
if (id === 'ossuary' && !cleared.includes('hall-of-bones')) return;
if (id === 'crystal-hollow' && !cleared.includes('ossuary')) return;
if (charWindow.isOpen()) charWindow.close();
hubUI.close();
hubUI.setHubVisible(false);
resetLevelFlags();
state.hub = false;
state.map = id;
state.room = 0;
world.loadLevel(id);
const start = world.getInfo().start;
state.position = { x: start.x, z: start.z };
showLevelRun();
}

/** The level run itself: the map on screen, HUD, enemies, controls. */
function showLevelRun() {
const f = state.flags || (state.flags = {});
if (typeof f.keyHeld !== 'boolean') f.keyHeld = false;
if (typeof f.wardenDefeated !== 'boolean') f.wardenDefeated = false;
if (typeof f.beaconLit !== 'boolean') f.beaconLit = false;
if (!Array.isArray(f.openedChests)) f.openedChests = [];
// Pick the saved map (or level 1) before reading its start tile.
world.loadLevel(state.map || 'ashen-gate');
const start = world.getInfo().start;
const levelId = world.getLevel().id;
// A run always starts on S. A save from another or an older map also restarts on S.
const onThisMap = !state.hub && state.map === levelId;
if (!onThisMap || !world.isWalkable(state.position.x, state.position.z, HERO_RADIUS)) {
state.position = { x: start.x, z: start.z };
}
state.map = levelId;
state.hub = false;
victoryTimer = -1;
saveDirty = false;
hubUI.setHubVisible(false);
document.body.classList.remove('mode-hub');
setHubMode(false);
applyLevelLight(world.getLevel());
ui.hideAllModals();
shell.closeSheets();
ui.hideTitle();
ui.showHud(true);
ui.showDeath(false);
ui.showVictory(false);
ui.showPause(false);
mode = 'playing';
camBeats.cancel();
tablets.close();
nearTablet = null;
document.body.classList.remove('tablet-near');
resetInput();
player.resetForRun(state, state.position.x, state.position.z, Math.PI);
fx.clear();
fxCall('clear');
enterLevel({ silentBanner: true });
const card = levelCard(world.getLevel().id);
ui.showBanner(levelStory(world.getLevel().id).kicker || STORY.world, card.title, card.goal, card.story);
ui.updateHud(state, player);
ui.updateBoss(bossForHud());
ui.setDodgeReady(true);
updateCamera(0.016, true);
saveNow();
shell.tick(state);
}

function showTitle() {
if (charWindow.isOpen()) charWindow.close();
cutscene.stop();
camBeats.cancel();
tablets.close();
nearTablet = null;
document.body.classList.remove('tablet-near');
mode = 'title';
hasRunStarted = false;
state = save.newState();
// The title diorama always shows the Ashen Gate, whatever level was played last.
world.loadLevel('ashen-gate');
world.syncOpenedChests([]);
enemies.clear();
loot.clear();
fx.clear();
fxCall('clear');
slashGroup.visible = false;
resetInput();
shell.closeSheets();
hubUI.hideIntro();
hubUI.setHubVisible(false);
document.body.classList.remove('mode-hub');
setHubMode(false);
applyLevelLight(world.getLevel());
activeSlot = save.getActiveSlot();
world.resetLevel({});
const start = world.getInfo().start;
// For the title diorama the knight stands mid-hall so torches, pillars and the door frame him.
player.resetForRun(state, start.x, start.z - 10, Math.PI);
ui.setLevel(world.getLevel());
ui.updateBoss(null);
ui.showHud(false);
ui.showTitle(save.readSave());
shell.refreshTitle();
updateCamera(0.016, true);
}

function openPause() {
if (mode !== 'playing' && mode !== 'hub') return;
pausedFrom = mode;
const place = mode === 'hub' ? STORY.hub.name : world.getLevel().name;
mode = 'paused';
resetInput();
saveNow();
ui.showPause(true, `Level ${state.level} · ${state.gold} gold · ${place}`);
shell.showRunStats('pause', state);
}

function closePause() {
if (mode !== 'paused' || ui.isConfirmOpen()) return;
ui.showPause(false);
mode = pausedFrom || 'playing';
resetInput();
}

/** One short hint per level up when there is a point to spend. Never opens the window. */
function hintSkillPoint() {
if (pointsLeft(state) > 0) ui.toast('Skill point ready', { color: '#ffe3a3', icon: 'spark' });
}

/** Open the character + inventory window. Defaults to the Inventory tab. */
function openBag(opts = {}) {
const requested = opts && typeof opts === 'object' && typeof opts.tab === 'string' ? opts.tab : null;
if (mode === 'bag') {
if (requested) charWindow.setTab(requested, { focusGrid: true });
return;
}
if (mode !== 'playing' && mode !== 'paused' && mode !== 'hub') return;
const from = mode === 'paused' ? pausedFrom : mode;
if (mode === 'paused') ui.showPause(false);
bagFrom = from === 'hub' ? 'hub' : 'playing';
mode = 'bag';
resetInput();
charWindow.open(player, state, { tab: requested || 'inventory' });
}

function closeBag() {
if (mode !== 'bag') return;
charWindow.close();
mode = bagFrom || 'playing';
resetInput();
saveNow();
try { if (ui.buttons.bag) ui.buttons.bag.focus({ preventScroll: true }); } catch (error) { /* focus is optional */ }
}

function onPlayerDeath() {
if (mode === 'dead') return;
mode = 'dead';
victoryTimer = -1;
resetInput();
// Wake at the start of the level; key, chest, door and beacon keep their state.
const gate = world.getInfo().start;
state.room = 0;
state.position = { x: gate.x, z: gate.z };
fx.burst({ x: player.pos.x, z: player.pos.z }, 0xff5a5a, 26, { y: 1.0, speed: 4, up: 4.5, life: 0.85, gravity: 8, size: 1.0, spread: 0.5 });
addShake(0.6);
saveNow();
ui.updateHud(state, player);
ui.updateBoss(bossForHud());
ui.showDeath(true, `Level ${state.level} · ${state.gold} gold · ${state.bag.length} in your satchel`);
shell.showRunStats('death', state);
}

function respawnAtGate() {
if (mode !== 'dead') return;
const def = world.getInfo().start;
state.room = 0;
state.position = { x: def.x, z: def.z };
victoryTimer = -1;
player.revive(def.x, def.z, Math.PI);
fx.clear();
fxCall('clear');
slashGroup.visible = false;
ui.showDeath(false);
mode = 'playing';
resetInput();
const card = levelCard(world.getLevel().id);
ui.showBanner(levelStory(world.getLevel().id).kicker || STORY.world, card.title, card.goal, card.story);
updateCamera(0.016, true);
ui.updateHud(state, player);
ui.updateBoss(bossForHud());
ui.setDodgeReady(true);
saveNow();
}

/** The hero stepped through the open exit gate: show the "Level cleared" card. */
function showLevelClear() {
if (mode !== 'playing') return;
// Record the clear and restock Dorn's forge. The next level unlocks when its map exists.
const lid = world.getLevel().id;
if (!state.progress || typeof state.progress !== 'object') state.progress = { cleared: [], current: 'ashen-gate' };
const prog = state.progress;
if (!Array.isArray(prog.cleared)) prog.cleared = [];
if (!prog.cleared.includes(lid)) prog.cleared.push(lid);
const ladder = STORY.gate.levels;
const at = ladder.findIndex((l) => l.key === lid);
if (at >= 0 && ladder[at + 1]) prog.current = ladder[at + 1].key;
if (!state.shop || typeof state.shop !== 'object') state.shop = { seed: 1, restockAt: 0 };
state.shop.restockAt = (state.shop.restockAt || 0) + 1;
mode = 'victory';
victoryTimer = -1;
player.calm = true;
resetInput();
saveNow();
const clearedStory = levelStory(lid);
ui.showCleared(true, clearedStory.clearedSummary + ` Level ${state.level} · ${state.gold} gold · ${state.bag.length} in your satchel`, clearedStory.title);
}

function requestNewRun() {
let slot = save.firstEmptySlot();
if (slot < 0) slot = save.oldestSlot();
if (slot < 0) slot = 0;
const existing = save.readSlot(slot);
if (existing || hasRunStarted) {
ui.showConfirm({
title: existing ? `Begin a new run in Slot ${slot + 1}?` : 'Begin a new run?',
text: existing
? `Slot ${slot + 1} holds Level ${existing.level} · ${existing.gold} gold. A new run replaces it. You start again at the Ashen Gate with nothing but a sword.`
: 'Your current run will be replaced. You start again at the Ashen Gate with nothing but a sword.',
confirmLabel: 'New Game',
tone: 'primary',
onConfirm: () => { beginRun(true, slot); },
});
} else {
beginRun(true, slot);
}
}

// ------------------------------------------------------------ UI button wiring
ui.buttons.newGame.addEventListener('click', () => requestNewRun());
ui.buttons.continueGame.addEventListener('click', () => {
const index = save.mostRecentSlot();
const loaded = index >= 0 ? save.readSlot(index) : null;
if (!loaded) {
ui.showTitle(null);
shell.refreshTitle();
return;
}
activeSlot = index;
state = loaded;
beginRun(false, index);
});
ui.buttons.resume.addEventListener('click', closePause);
ui.buttons.startOver.addEventListener('click', () => {
ui.showConfirm({
title: 'Start over?',
text: 'This erases your save: level, gold, gear and dungeon progress. There is no undo.',
confirmLabel: 'Erase & Start Over',
tone: 'danger',
onConfirm: () => { beginRun(true); },
});
});
ui.buttons.bag.addEventListener('click', () => { if (mode === 'bag') closeBag(); else openBag(); });
const pauseBagBtn = document.getElementById('btn-pause-bag');
if (pauseBagBtn) pauseBagBtn.addEventListener('click', () => openBag({ tab: 'char' }));
ui.buttons.pause.addEventListener('click', openPause);
ui.buttons.retry.addEventListener('click', respawnAtGate);
ui.buttons.keepPlaying.addEventListener('click', () => {
if (mode !== 'victory') return;
ui.showVictory(false);
player.calm = false;
mode = 'playing';
resetInput();
ui.toast('The throne room is yours to loot.', { color: '#f2bf5b', icon: 'crown' });
});
ui.buttons.victoryNew.addEventListener('click', () => {
ui.showConfirm({
title: 'Begin a new run?',
text: 'Your victorious run will be saved over. The dungeon will be rebuilt from the first room.',
confirmLabel: 'New Game',
tone: 'primary',
onConfirm: () => { beginRun(true); },
});
});
if (ui.buttons.clearedTitle) {
ui.buttons.clearedTitle.addEventListener('click', () => {
ui.showCleared(false);
player.calm = false;
// The run ends at the gate: land back in Hearthhold with gold, gear and XP kept.
enterHub();
});
}

// ------------------------------------------------------------ keyboard
const keys = new Set();
const joy = { active: false, id: null, x: 0, y: 0 };
const input = { moveX: 0, moveY: 0, attack: false, dodge: false };

window.addEventListener('keydown', (e) => {
const code = e.code;
if (SPACE_KEYS.has(code) || code === 'Space') e.preventDefault();
if (e.repeat) return;
if (mode === 'intro') { e.preventDefault(); hubUI.finishIntro(); return; }
if (mode === 'cutscene') { e.preventDefault(); return; }
if (mode === 'tablet') {
if (code === 'KeyE' || code === 'Enter' || code === 'Escape' || code === 'KeyP' || code === 'Space') { e.preventDefault(); tablets.close(); }
return;
}
if (mode === 'playing' && (code === 'KeyE' || code === 'Enter') && !ui.isConfirmOpen() && !shell.anyOpen()) {
const tab = world.tabletNear(player.pos);
if (tab && STORY.tablets[tab.id]) { e.preventDefault(); camBeats.cancel(); tablets.open(STORY.tablets[tab.id]); return; }
}
if (mode === 'hub' && (code === 'KeyE' || code === 'Enter')) {
e.preventDefault();
if (!hubUI.isOpen() && !ui.isConfirmOpen() && !shell.anyOpen()) {
const it = hub.getInteract(player.pos);
if (it) hubUI.open(it.id);
}
return;
}
if (SPACE_KEYS.has(code)) { keys.add(code); return; }
if (code === 'KeyJ') {
if (mode === 'playing') { e.preventDefault(); input.attack = true; }
return;
}
if (code === 'Space') {
if (mode === 'playing') input.dodge = true;
return;
}
if (code === 'Digit1' || code === 'Digit2' || code === 'Digit3' || code === 'Numpad1' || code === 'Numpad2' || code === 'Numpad3') {
if (mode !== 'playing' || ui.isConfirmOpen() || shell.anyOpen()) return;
const idx = code.charCodeAt(code.length - 1) - 49;
const ids = player.unlockedActives();
if (idx >= 0 && idx < ids.length) {
e.preventDefault();
player.queueActive(ids[idx]);
}
return;
}
if (code === 'KeyB') {
if (ui.isConfirmOpen() || shell.anyOpen()) return;
if (mode === 'hub' && hubUI.isOpen()) return;
e.preventDefault();
if (mode === 'playing' || mode === 'paused' || mode === 'hub') openBag();
else if (mode === 'bag') closeBag();
return;
}
if (code === 'Escape' || code === 'KeyP') {
e.preventDefault();
if (ui.isConfirmOpen()) { ui.cancelConfirm(); return; }
if (shell.handleEscape()) return;
if (mode === 'hub') {
if (hubUI.isOpen()) { hubUI.close(); return; }
openPause();
return;
}
if (mode === 'playing') openPause();
else if (mode === 'paused') closePause();
else if (mode === 'bag') closeBag();
}
});
window.addEventListener('keyup', (e) => { keys.delete(e.code); });
window.addEventListener('blur', () => {
keys.clear();
if (joy.active) endJoy({ pointerId: joy.id });
});

// Tap on the play field skips a running camera beat (the tap is used up by the skip).
canvas.addEventListener('pointerdown', (e) => {
if (mode === 'playing' && camBeats.active()) {
if (e.cancelable) e.preventDefault();
e.stopPropagation();
camBeats.skip();
}
}, true);

// Mouse click on the play field attacks. Touches use the on-screen buttons.
canvas.addEventListener('pointerdown', (e) => {
if (mode !== 'playing') return;
if (e.pointerType === 'mouse' && e.button === 0) {
e.preventDefault();
input.attack = true;
}
});

// ------------------------------------------------------------ touch controls
const joyEl = ui.buttons.joystick;
const attackBtn = ui.buttons.attack;
const dodgeBtn = ui.buttons.dodge;

function updateJoyFromEvent(e) {
const rect = joyEl.getBoundingClientRect();
const cx = rect.left + rect.width / 2;
const cy = rect.top + rect.height / 2;
const max = rect.width * 0.31;
let dx = e.clientX - cx;
let dy = e.clientY - cy;
const len = Math.hypot(dx, dy);
const clamped = Math.min(1, len / max);
if (len > 0.001) { dx = (dx / len) * clamped * max; dy = (dy / len) * clamped * max; }
joy.x = dx / max;
joy.y = dy / max;
ui.setJoystick(dx, dy);
}

function endJoy(e) {
if (!joy.active || (e && e.pointerId !== joy.id)) return;
joy.active = false;
joy.id = null;
joy.x = 0; joy.y = 0;
ui.setJoystick(0, 0);
}

joyEl.addEventListener('pointerdown', (e) => {
if (mode !== 'playing' && !(mode === 'hub' && !hubUI.isOpen())) return;
e.preventDefault();
joy.active = true;
joy.id = e.pointerId;
joy.x = 0; joy.y = 0;
try { joyEl.setPointerCapture(e.pointerId); } catch (err) { /* not fatal */ }
updateJoyFromEvent(e);
});
joyEl.addEventListener('pointermove', (e) => {
if (!joy.active || e.pointerId !== joy.id) return;
e.preventDefault();
updateJoyFromEvent(e);
});
joyEl.addEventListener('pointerup', endJoy);
joyEl.addEventListener('pointercancel', endJoy);
joyEl.addEventListener('lostpointercapture', endJoy);

function bindTouchButton(btn, action) {
btn.addEventListener('pointerdown', (e) => {
if (mode !== 'playing') return;
e.preventDefault();
input[action] = true;
ui.pressButton(btn, true);
try { btn.setPointerCapture(e.pointerId); } catch (err) { /* not fatal */ }
});
const release = () => ui.pressButton(btn, false);
btn.addEventListener('pointerup', release);
btn.addEventListener('pointercancel', release);
btn.addEventListener('lostpointercapture', release);
}
bindTouchButton(attackBtn, 'attack');
bindTouchButton(dodgeBtn, 'dodge');

document.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault());

function updateInputAxes() {
let mx = 0, mz = 0;
if (joy.active) {
const mag = Math.hypot(joy.x, joy.y);
if (mag > 0.16) {
const scaled = Math.min(1, (mag - 0.16) / 0.7);
mx = (joy.x / mag) * scaled;
mz = (joy.y / mag) * scaled;
}
}
if (mx === 0 && mz === 0) {
if (keys.has('KeyW') || keys.has('ArrowUp')) mz -= 1;
if (keys.has('KeyS') || keys.has('ArrowDown')) mz += 1;
if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
const len = Math.hypot(mx, mz);
if (len > 1) { mx /= len; mz /= len; }
}
input.moveX = mx;
input.moveY = mz;
}

// ------------------------------------------------------------ resize + visibility
function onResize() {
viewW = window.innerWidth;
viewH = window.innerHeight;
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(viewW, viewH, false);
camera.aspect = viewW / viewH;
camera.updateProjectionMatrix();
if (mode === 'title' || mode === 'paused' || mode === 'bag' || mode === 'victory' || firstFrame) updateCamera(0.016, true);
}
window.addEventListener('resize', onResize);
window.addEventListener('orientationchange', () => window.setTimeout(onResize, 160));

function persistOnHide() {
if (mode === 'playing' || mode === 'hub') {
saveNow();
openPause();
} else if (mode === 'tablet') {
saveNow();
tablets.close();
openPause();
} else if (mode === 'paused' || mode === 'bag' || mode === 'victory' || mode === 'dead') {
saveNow();
}
}

/** One frame in Hearthhold: walk, look for someone to talk to, autosave. */
function updateHub(dt) {
hub.update(dt);
if (hubUI.isOpen()) {
player.update(dt, idleInput, state, hubCtx);
return;
}
updateInputAxes();
player.update(dt, input, state, hubCtx);
input.attack = false;
input.dodge = false;
if (mode !== 'hub') return;
hubUI.setTarget(hub.getInteract(player.pos));
hubUI.setGoalText(hubUI.hubGoal(state));
saveTimer -= dt;
if (saveTimer <= 0) saveNow();
}
document.addEventListener('visibilitychange', () => {
if (document.hidden) persistOnHide();
else last = performance.now();
});
window.addEventListener('pagehide', persistOnHide);

// ------------------------------------------------------------ per-frame update
const idleInput = { moveX: 0, moveY: 0, attack: false, dodge: false };

function updatePlaying(dt) {
state.run.time += dt;
updateInputAxes();
player.update(dt, input, state, playerCtx);
input.attack = false;
input.dodge = false;
if (mode !== 'playing') return;
if (!player.dead) sfxLowHp(player.hp / Math.max(1, player.maxHp));

// First time the Warden wakes: the boss bar slides in and the camera pushes toward the Warden.
if (!wardenRoared && bossForHud()) {
wardenRoared = true;
sfx('bossroar');
ui.updateBoss(bossForHud());
ui.pulseBoss();
camBeats.trigger('warden');
}
enemyCtx.playerPos = player.pos;
enemyCtx.playing = true;
enemyCtx.playerDead = player.dead;
enemies.update(dt, enemyCtx);
if (mode !== 'playing') return;

// Minimap: mark the tiles the hero has walked.
world.notePlayer(player.pos.x, player.pos.z);

// Lore tablet prompt when the hero stands near a tablet.
const tabNear = world.tabletNear(player.pos);
const tabId = tabNear ? tabNear.id : null;
if (tabId !== nearTablet) {
nearTablet = tabId;
const def = tabId && STORY.tablets[tabId];
tablets.setNear(def ? { id: tabId, title: def.title } : null);
document.body.classList.toggle('tablet-near', !!def);
}

// The level key (Ashen Key, Bone Key) opens the north door.
const levelText = levelStory(world.getLevel().id);
if (world.checkKey(player.pos)) {
state.flags.keyHeld = true;
world.openDoor();
sfx('coin');
ui.toast(levelText.keyFound, { color: '#ffd35a', icon: 'spark' });
ui.updateHud(state, player);
saveNow();
}
// Bumping the closed door says what it needs.
doorMsgTimer = Math.max(0, doorMsgTimer - dt);
if (world.checkDoorBump(player.pos) && doorMsgTimer <= 0) {
doorMsgTimer = 2.6;
ui.toast(levelText.doorLocked, { color: '#f2bf5b' });
}
// Touch the beacon after the Warden is dead: it lights and the exit gate opens.
if (world.checkBeacon(player.pos)) {
state.flags.beaconLit = true;
sfx('levelup');
addShake(0.22);
ui.toast(levelText.beaconLitToast, { color: '#ffb15a', icon: 'spark' });
// The camera turns to the flame for a short beat.
camBeats.trigger('beacon');
ui.updateHud(state, player);
saveNow();
}

loot.update(dt, player.pos, true);

// Chests open when the hero walks up to them.
const opened = world.checkChest(player.pos);
if (opened) {
state.flags.openedChests = world.getOpenedChests();
// Spill the treasure toward the middle of the map so it is easy to reach.
let ix = -opened.x, iz = -opened.z;
const il = Math.hypot(ix, iz) || 1;
const spot = { x: opened.x + (ix / il) * 1.45, z: opened.z + (iz / il) * 1.45 };
loot.spawnGold(spot, opened.loot.gold, { spread: 2.1, delay: 0.2 });
if (opened.loot.gear) {
const dropped = loot.spawnGear(spot, null, { rarity: opened.loot.gear, level: state.level, delay: 0.45 });
if (dropped) fxCall('gearPuff', spot, rarityMeta(dropped.rarity).glow);
}
fx.burst({ x: opened.x, z: opened.z }, FLOOR_COLORS.gold, 18, { y: 1.0, speed: 2.5, up: 3.6, life: 0.7, gravity: 8, size: 0.85, spread: 0.5 });
addShake(0.16);
ui.toast('Chest opened!', { color: '#f2bf5b' });
saveNow();
}

// Walking into the open exit gate ends the level.
if (world.checkExit(player.pos)) {
showLevelClear();
return;
}

saveTimer -= dt;
if (saveTimer <= 0) saveNow();
if (saveDirty && mode === 'playing') saveNow();
}

function frame(now) {
requestAnimationFrame(frame);
let dt = (now - last) / 1000;
last = now;
if (!Number.isFinite(dt) || dt <= 0) dt = 0.016;
dt = Math.min(0.05, dt);

world.update(dt);

if (mode === 'title' || mode === 'intro') {
player.update(dt, idleInput, state, {});
updateCamera(dt, false);
} else if (mode === 'cutscene') {
cutscene.update(dt);
} else if (mode === 'hub') {
updateHub(dt);
if (mode === 'hub') {
updateCamera(dt, false);
ui.updateHud(state, player);
ui.updateBoss(null);
}
} else if (mode === 'playing') {
updatePlaying(dt);
if (mode === 'playing') {
updateCamera(dt, false);
ui.updateHud(state, player);
ui.updateBoss(bossForHud());
ui.setDodgeReady(player.rolling || player.dodgeCooldown <= 0);
skillBar.update(player);
minimap.update(world.getMap(), now);
shell.tick(state);
}
}
if (mode === 'dead') {
player.update(dt, idleInput, state, {});
enemyCtx.playing = false;
enemyCtx.playerDead = true;
enemies.update(dt, enemyCtx);
updateCamera(dt, false);
} else if (mode === 'victory') {
// Keep the hero animating in a calm stance behind the victory card.
player.update(dt, idleInput, state, {});
}

if (shake > 0) shake = Math.max(0, shake - dt * (1.8 + shake * 3));
fx.update(dt);
updateSlash(dt);
fxCall('update', dt, camera, renderer);
renderer.render(scene, camera);

if (firstFrame) {
firstFrame = false;
ui.fadeBoot();
}
}

// ------------------------------------------------------------ start at the title screen
showTitle();
onResize();
requestAnimationFrame((now) => { last = now; frame(now); });

// Small hook for debugging and for later features. It is not used by the UI.
window.__bladebound = {
get mode() { return mode; },
get state() { return state; },
get player() { return player; },
get enemies() { return enemies; },
get loot() { return loot; },
get settings() { return settings; },
get activeSlot() { return activeSlot; },
world, save, ui, shell, models,
heroInfo: heroLoadInfo,
xpNeeded,
// js/class-ui.js calls this after its picker. Reuse the active slot so Start Over cannot spill into another slot.
startNew: () => beginRun(true),
continueRun: () => { const i = save.mostRecentSlot(); const loaded = i >= 0 ? save.readSlot(i) : null; if (loaded) { activeSlot = i; state = loaded; beginRun(false, i); } },
slots: () => save.listSlots(),
loadSlot: (i) => { const loaded = save.readSlot(i); if (!loaded) return false; activeSlot = i; state = loaded; beginRun(false, i); return true; },
setSetting: (key, value) => shell.setSetting(key, value),
enterRoom: () => { enterLevel({ silentBanner: false }); },
levelInfo: () => world.getInfo(),
hitEnemy: (enemy, amount) => hitEnemyDirect(enemy, amount, { heavy: true }),
teleport: (x, z) => {
player.pos.set(x, 0, z);
player.vel.x = 0; player.vel.z = 0; player.knock.x = 0; player.knock.z = 0;
state.position = { x, z };
},
teleportToTile: (c, r) => {
const p = world.tileToWorld(c, r);
player.pos.set(p.x, 0, p.z);
player.vel.x = 0; player.vel.z = 0; player.knock.x = 0; player.knock.z = 0;
state.position = { x: p.x, z: p.z };
updateCamera(0.016, true);
},
grantXp: (amount) => {
const gained = player.gainXp(state, amount);
if (gained > 0) {
fxCall('levelUp', { x: player.pos.x, z: player.pos.z });
sfx('levelup');
addShake(0.2);
ui.showLevelUp(state.level);
ui.updateHud(state, player);
charWindow.refresh();
hintSkillPoint();
}
return gained;
},
spawnGearNearHero: (rarity = null, slot = null) => {
const g = generateGear(state.level, rarity, Math.random, slot || null);
loot.spawnGear({ x: player.pos.x + 0.7, z: player.pos.z - 0.4 }, g, { delay: 0 });
return g;
},
openPause, closePause, openBag, closeBag, respawnAtGate,
cutsceneInfo: () => cutscene.info(),
beatInfo: () => camBeats.info(),
tabletInfo: () => ({ near: nearTablet, open: tablets.isOpen() }),
charWindow, openCharWindow: openBag, closeCharWindow: closeBag,
toggleCharWindow: () => (mode === 'bag' ? closeBag() : openBag()),
saveNow, readSave: () => save.readSave(),
stats: () => ({
calls: renderer.info.render.calls, triangles: renderer.info.render.triangles,
geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures,
}),

hurtPlayer: (amount) => {
player.invuln = 0; player.dodgeInvuln = 0;
handlePlayerHit(amount, null, player.pos.x, player.pos.z - 1);
},
};
}

function bootError(error) {
console.error(error);
const boot = document.getElementById('boot');
const text = document.getElementById('boot-text');
if (boot && text) {
boot.style.display = 'flex';
boot.classList.remove('is-hidden');
boot.classList.add('is-error');
text.textContent = 'Bladebound could not start. Reload the page. If this is an iPhone, check that WebGL is on in Settings > Safari > Advanced.';
}
}

async function start() {
// Load the optional hit-feel modules, then reuse whatever exposed window.FX / window.Audio.
try {
const m = await import('./fx.js');
FX = (typeof window !== 'undefined' && window.FX) || m.default || m;
} catch (error) {
FX = (typeof window !== 'undefined' && window.FX && typeof window.FX.hitSparks === 'function') ? window.FX : null;
}
try {
const m = await import('./audio.js');
Audio = (typeof window !== 'undefined' && window.Audio && typeof window.Audio.play === 'function' && window.Audio) || m.default || m;
} catch (error) {
Audio = (typeof window !== 'undefined' && window.Audio && typeof window.Audio.play === 'function') ? window.Audio : null;
}
try {
boot();
} catch (error) {
bootError(error);
}
}

start();
