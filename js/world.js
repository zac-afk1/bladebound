// Bladebound dungeon: built from one ASCII tile map (js/levels/level1.js).
// The tile grid is the truth: what you see is drawn from it, collision comes from it.
// Tile legend: '#' wall, '.' floor, 'S' start, 'E' exit gate, 'B' beacon, 'D' locked door,
// 'K' key pickup, '1'..'7' enemy groups, 'W' Warden, 'C' chest, 'T' torch, 'P' pillar,
// 'L' lore tablet (a small stone tablet prop), '~' chasm (not walkable, drawn as dark water above the floor).

import * as THREE from './vendor/three.module.js';
import * as models from './models.js';
import LEVEL from './levels/level1.js';
import LEVEL2 from './levels/level2.js';
import LEVEL3 from './levels/level3.js';
import LEVEL4 from './levels/level4.js';
import LEVEL5 from './levels/level5.js';
import LEVEL6 from './levels/level6.js';
import LEVEL7 from './levels/level7.js';
import { getTheme, buildBoneDecor, buildOssuaryDecor, buildCrystalDecor, buildEmberDecor, buildCryptDecor, buildThroneDecor } from './level-themes.js';

export const TILE = 2.0;
export const WALL_HEIGHT = 3.8;
// Kept for the optional monster-model prefetch (js/enemies-models.js). One map, no corridors.
export const ROOMS = [];
export const CORRIDORS = [];

const LEVELS = { 'ashen-gate': LEVEL, 'hall-of-bones': LEVEL2, 'ossuary': LEVEL3, 'crystal-hollow': LEVEL4, 'ember-forge': LEVEL5, 'wardens-crypt': LEVEL6, 'throne-of-ash': LEVEL7 };
const WALKABLE = new Set(['.', 'S', 'E', 'B', 'D', 'K', 'C', 'T', 'W', 'L', '1', '2', '3', '4', '5', '6', '7', '8', '9']);
// Walls, pillars and hazards (pits, crevasses, lava) all block walking.
const SOLID = new Set(['#', 'P', '~']);

let level = LEVEL;
let theme = getTheme(level.theme);
let cols = 0;
let rows = 0;
let halfW = 0;
let halfD = 0;
let camBounds = null;
let scene = null;
let staticGroup = null;
let propGroup = null;
let colliders = [];
let breakables = [];
let chestStates = [];
let tabletStates = [];
let doorState = null;
let gateState = null;
let beaconState = null;
let keyState = null;
let wardenAlive = true;
let walked = new Uint8Array(0);
let openedChests = new Set();
let flames = [];
let lights = [];
let clock = 0;
let initialized = false;

// Run state (restored from the save flags on load)
const flags = { keyHeld: false, doorOpen: false, beaconLit: false, gateOpen: false };

function inBounds(c, r) { return r >= 0 && r < rows && c >= 0 && c < cols; }
function tileAt(c, r) { return inBounds(c, r) ? level.tiles[r][c] : '#'; }
function cellOf(x, z) { return { c: Math.floor(x / TILE + cols / 2), r: Math.floor(z / TILE + rows / 2) }; }
function centerX(c) { return (c - (cols - 1) / 2) * TILE; }
function centerZ(r) { return (r - (rows - 1) / 2) * TILE; }
function tileCenter(c, r) { return { x: centerX(c), z: centerZ(r) }; }
/** World position of a tile (row, col), for tools and tests. */
export function tileToWorld(c, r) { return tileCenter(c, r); }

function findTile(ch) {
  for (let r = 0; r < rows; r++) {
    const c = level.tiles[r].indexOf(ch);
    if (c >= 0) return { c, r, ...tileCenter(c, r) };
  }
  return null;
}

function findTiles(ch) {
  const out = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) if (level.tiles[r][c] === ch) out.push({ c, r, ...tileCenter(c, r) });
  }
  return out;
}

function blockedTile(c, r) {
  const ch = tileAt(c, r);
  if (SOLID.has(ch)) return true;
  if (ch === 'D' && !flags.doorOpen) return true;
  if (ch === 'E' && !flags.gateOpen) return true;
  return false;
}

function pointInWalk(x, z) {
  const { c, r } = cellOf(x, z);
  return inBounds(c, r) && !blockedTile(c, r);
}

/** True when a circle of radius r at (x,z) sits on open floor tiles. */
export function isWalkable(x, z, r = 0.5) {
  if (!pointInWalk(x, z)) return false;
  const d = r * 0.98;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    if (!pointInWalk(x + Math.cos(a) * d, z + Math.sin(a) * d)) return false;
  }
  return true;
}

function blockedByCollider(x, z, r, list) {
  for (let i = 0; i < list.length; i++) {
    const c = list[i];
    if (c.active === false) continue;
    const dx = x - c.x, dz = z - c.z;
    const rr = r + c.r;
    if (dx * dx + dz * dz < rr * rr) return true;
  }
  return false;
}

export function canStand(x, z, r, list = colliders) {
  return isWalkable(x, z, r) && !blockedByCollider(x, z, r, list);
}

// The hub can take over ground collision while it is on screen.
let collisionProvider = null;
/** Give another map (the hub) the ground collision, or pass null to get the level back. */
export function setCollisionProvider(provider) {
  collisionProvider = typeof provider === 'function' ? provider : null;
}

/** Slide a hero circle through the tile map. Returns true when it moved. */
export function moveCircle(pos, dx, dz, radius, list = colliders) {
  if (collisionProvider) return collisionProvider(pos, dx, dz, radius);
  const ox = pos.x, oz = pos.z;
  if (dx === 0 && dz === 0) return false;
  const nx = ox + dx, nz = oz + dz;
  if (canStand(nx, nz, radius, list)) { pos.x = nx; pos.z = nz; return true; }
  if (Math.abs(dx) > 0.0001 && canStand(nx, oz, radius, list)) { pos.x = nx; return true; }
  if (Math.abs(dz) > 0.0001 && canStand(ox, nz, radius, list)) { pos.z = nz; return true; }
  return false;
}

/** Enemy move: same tile collision. The `room` argument is kept for older callers. */
export function moveInRoom(pos, dx, dz, radius, room, list = colliders) {
  return moveCircle(pos, dx, dz, radius, list);
}

function makeCollider(x, z, r, kind, extra = {}) {
  return { type: 'circle', x, z, r, kind, active: true, ...extra };
}

// ---------------------------------------------------------------- static build
function buildFloor(group) {
  const width = cols * TILE;
  const depth = rows * TILE;
  const floor = models.makeFloor(width, depth, theme.floor, 3);
  floor.position.set(0, 0, 0);
  group.add(floor);
  const outer = models.makeFloor(width + 40, depth + 40, theme.outerFloor, 77);
  outer.position.set(0, -0.09, 0);
  group.add(outer);
  buildChasms(group);
}

/** Merge '~' tiles into rectangles and draw them as still dark water (few draw calls). */
function buildChasms(group) {
  const used = new Uint8Array(cols * rows);
  const isChasm = (c, r) => tileAt(c, r) === '~';
  const rects = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (!isChasm(c, r) || used[r * cols + c]) continue;
      let w = 0;
      while (c + w < cols && isChasm(c + w, r) && !used[r * cols + c + w]) w++;
      let h = 1;
      outer: while (r + h < rows) {
        for (let i = 0; i < w; i++) if (!isChasm(c + i, r + h) || used[(r + h) * cols + c + i]) break outer;
        h++;
      }
      for (let rr = 0; rr < h; rr++) for (let i = 0; i < w; i++) used[(r + rr) * cols + c + i] = 1;
      rects.push({ c, r, w, h });
    }
  }
  if (!rects.length) return;
  const plane = new THREE.PlaneGeometry(1, 1);
  const lip = new THREE.MeshLambertMaterial({ color: theme.chasmLip, emissive: theme.chasmLipEmissive || 0x000000, emissiveIntensity: theme.chasmLipGlow || 0 });
  const water = new THREE.MeshLambertMaterial({ color: theme.chasmSheen, emissive: theme.chasmEmissive, emissiveIntensity: theme.chasmGlow });
  for (const q of rects) {
    const sx = q.w * TILE, sz = q.h * TILE;
    const x = centerX(q.c) - TILE / 2 + sx / 2;
    const z = centerZ(q.r) - TILE / 2 + sz / 2;
    // Rim shadow first, then the deep floor of the pit inside it. Each theme sets the
    // heights and the inset, so a pit can read as a deep dark hole (bones, ossuary).
    const rimY = theme.chasmRimY ?? -0.02;
    const deepY = theme.chasmY ?? 0.09;
    const inset = theme.chasmInset ?? 0.5;
    const dip = new THREE.Mesh(plane, lip);
    dip.rotation.x = -Math.PI / 2;
    dip.scale.set(sx + 0.06, sz + 0.06, 1);
    dip.position.set(x, rimY, z);
    group.add(dip);
    const sheen = new THREE.Mesh(plane, water);
    sheen.rotation.x = -Math.PI / 2;
    sheen.scale.set(sx - inset, sz - inset, 1);
    sheen.position.set(x, deepY, z);
    group.add(sheen);
  }
}

/** Merge wall tiles into a small number of boxes (greedy rectangles). */
function buildWalls(group) {
  const used = new Uint8Array(cols * rows);
  const isWall = (c, r) => tileAt(c, r) === '#';
  const stone = new THREE.MeshLambertMaterial({ color: theme.wall });
  const cap = new THREE.MeshLambertMaterial({ color: theme.wallCap });
  const box = new THREE.BoxGeometry(1, 1, 1);
  const rects = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (!isWall(c, r) || used[r * cols + c]) continue;
      let w = 0;
      while (c + w < cols && isWall(c + w, r) && !used[r * cols + c + w]) w++;
      let h = 1;
      outer: while (r + h < rows) {
        for (let i = 0; i < w; i++) if (!isWall(c + i, r + h) || used[(r + h) * cols + c + i]) break outer;
        h++;
      }
      for (let rr = 0; rr < h; rr++) for (let i = 0; i < w; i++) used[(r + rr) * cols + c + i] = 1;
      rects.push({ c, r, w, h });
    }
  }
  const bodyH = WALL_HEIGHT - 0.24;
  for (const q of rects) {
    const sx = q.w * TILE, sz = q.h * TILE;
    const x = centerX(q.c) - TILE / 2 + sx / 2;
    const z = centerZ(q.r) - TILE / 2 + sz / 2;
    const body = new THREE.Mesh(box, stone);
    body.scale.set(sx, bodyH, sz);
    body.position.set(x, bodyH / 2, z);
    body.castShadow = false;
    body.receiveShadow = true;
    group.add(body);
    const top = new THREE.Mesh(box, cap);
    top.scale.set(sx + 0.08, 0.24, sz + 0.08);
    top.position.set(x, WALL_HEIGHT - 0.12, z);
    top.receiveShadow = true;
    group.add(top);
  }
}

function addTorch(group, t) {
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  let off = null;
  for (const [dc, dr] of dirs) {
    if (tileAt(t.c + dc, t.r + dr) === '#') { off = { x: -dc * 0.52, z: -dr * 0.52 }; break; }
  }
  if (!off) off = { x: 0, z: -0.5 };
  const root = models.makeTorch();
  root.position.set(t.x + off.x, 0, t.z + off.z);
  root.rotation.y = Math.atan2(off.x, off.z);
  if (theme.coldFlame && root.userData.flame) {
    // Bones theme: cold pale flames instead of ashen orange.
    root.userData.flame.traverse((o) => {
      if (!o.isMesh || !o.material || !o.material.clone) return;
      const m = o.material.clone();
      if (m.color) m.color.setHex(0xbfe0ff);
      if (m.emissive) { m.emissive.setHex(0x6ea8e8); m.emissiveIntensity = 1.05; }
      o.material = m;
    });
  }
  const light = new THREE.PointLight(theme.torchLight, theme.torchIntensity, 9.5, 2);
  light.position.y = 2.35;
  root.add(light);
  group.add(root);
  const phase = (t.c * 1.7 + t.r * 0.9) % 6.28;
  if (root.userData.flame) flames.push({ flame: root.userData.flame, phase, base: 1 });
  lights.push({ light, base: theme.torchIntensity, phase });
}

function addPillar(group, p) {
  const root = models.makePillar(false);
  root.position.set(p.x, 0, p.z);
  root.rotation.y = (p.c * 0.7 + p.r * 0.3) % 0.8;
  group.add(root);
}

function buildDoor(group) {
  const def = findTile('D');
  if (!def) return;
  const g = new THREE.Group();
  g.position.set(def.x, 0, def.z);
  const frame = models.makeDoorFrame(TILE * 1.0, 3.3);
  frame.position.z = 0;
  g.add(frame);
  const slab = new THREE.Group();
  const metal = new THREE.MeshLambertMaterial({ color: 0x3c3a44 });
  const gold = new THREE.MeshLambertMaterial({ color: 0xc8963e, emissive: 0x2a1a05, emissiveIntensity: 0.5 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.62, 3.2, 0.34), metal);
  body.position.y = 1.6;
  slab.add(body);
  for (const y of [0.6, 1.6, 2.6]) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.14, 0.4), gold);
    band.position.y = y;
    slab.add(band);
  }
  const lock = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), gold);
  lock.position.set(0, 1.6, 0.24);
  slab.add(lock);
  g.add(slab);
  group.add(g);
  doorState = { root: g, slab, def, openT: flags.doorOpen ? 1 : 0 };
}

function buildGate(group) {
  const def = findTile('E');
  if (!def) return;
  const g = new THREE.Group();
  g.position.set(def.x, 0, def.z);
  const stone = new THREE.MeshLambertMaterial({ color: models.COLORS.stoneLight });
  const dark = new THREE.MeshLambertMaterial({ color: models.COLORS.stoneDark });
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.5, 3.0, 0.8), stone);
    post.position.set(side * 0.86, 1.5, 0);
    g.add(post);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.3, 0.96), dark);
    foot.position.set(side * 0.86, 0.15, 0);
    g.add(foot);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.5, 0.92), dark);
  lintel.position.set(0, 3.25, 0);
  g.add(lintel);
  const portalMat = new THREE.MeshBasicMaterial({
    color: 0x7fd8ff, transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false,
  });
  const portal = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 2.7), portalMat);
  portal.position.set(0, 1.5, 0);
  portal.rotation.y = Math.PI / 2;
  g.add(portal);
  const light = new THREE.PointLight(0x7fd8ff, 0, 9, 2);
  light.position.set(0, 2.0, 0);
  g.add(light);
  group.add(g);
  gateState = { root: g, portal, portalMat, light, def, openT: flags.gateOpen ? 1 : 0 };
}

function buildBeacon(group) {
  const def = findTile('B');
  if (!def) return;
  const g = new THREE.Group();
  g.position.set(def.x, 0, def.z);
  const stone = new THREE.MeshLambertMaterial({ color: models.COLORS.stoneLight });
  const dark = new THREE.MeshLambertMaterial({ color: models.COLORS.stoneDark });
  const iron = new THREE.MeshLambertMaterial({ color: models.COLORS.iron });
  // Two-step stone dais under the beacon.
  const step = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.2, 3.7), dark);
  step.position.y = 0.1;
  g.add(step);
  const dais = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.24, 2.8), stone);
  dais.position.y = 0.32;
  g.add(dais);
  const b = new THREE.Group();
  b.position.y = 0.44;
  g.add(b);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 1.0, 0.32, 8), dark);
  base.position.y = 0.16;
  b.add(base);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.68, 0.95, 8), stone);
  stem.position.y = 0.79;
  b.add(stem);
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.56, 0.42, 8), iron);
  bowl.position.y = 1.46;
  b.add(bowl);
  for (const a of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
    const prong = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.55, 0.1), iron);
    prong.position.set(Math.cos(a) * 0.62, 1.86, Math.sin(a) * 0.62);
    b.add(prong);
  }
  const flame = new THREE.Group();
  flame.position.y = 1.62;
  const f1 = new THREE.Mesh(new THREE.ConeGeometry(0.52, 1.5, 6), new THREE.MeshLambertMaterial({ color: 0xff7a22, emissive: 0xff5a12, emissiveIntensity: 1.1, flatShading: true }));
  f1.position.y = 0.65;
  flame.add(f1);
  const f2 = new THREE.Mesh(new THREE.ConeGeometry(0.3, 1.0, 5), new THREE.MeshLambertMaterial({ color: 0xffd35a, emissive: 0xffb52e, emissiveIntensity: 1.2 }));
  f2.position.y = 0.55;
  flame.add(f2);
  flame.visible = false;
  b.add(flame);
  const light = new THREE.PointLight(0xff8a3c, 3, 7, 2);
  light.position.set(0, 2.3, 0);
  b.add(light);
  group.add(g);
  colliders.push(makeCollider(def.x, def.z, 2.05, 'beacon'));
  beaconState = { root: g, flame, light, def, lit: flags.beaconLit };
  flames.push({ flame, phase: 0.4, base: 1.25, hidden: true });
}

function buildKey(group) {
  const def = findTile('K');
  if (!def) return;
  const g = new THREE.Group();
  g.position.set(def.x, 1.05, def.z);
  const gold = new THREE.MeshLambertMaterial({ color: 0xffd35a, emissive: 0x7a4a08, emissiveIntensity: 0.7 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.075, 6, 12), gold);
  ring.position.y = 0.32;
  g.add(ring);
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.72, 0.12), gold);
  shaft.position.y = -0.18;
  g.add(shaft);
  for (const y of [-0.3, -0.46]) {
    const bit = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.1, 0.1), gold);
    bit.position.set(0.14, y, 0);
    g.add(bit);
  }
  const light = new THREE.PointLight(0xffd35a, 6, 5.5, 2);
  light.position.y = 0.2;
  g.add(light);
  g.rotation.y = 0.5;
  group.add(g);
  keyState = { root: g, light, def, phase: 0 };
}

function chestDefs() {
  if (Array.isArray(level.chests) && level.chests.length) return level.chests;
  return [level.chest || { id: 1, loot: { gold: 15, gear: 'uncommon' } }];
}

function buildChests(group) {
  const tiles = findTiles('C');
  const defs = chestDefs();
  tiles.forEach((t, i) => {
    const d = defs[i] || { id: i + 1, loot: defs[defs.length - 1].loot || { gold: 15, gear: 'uncommon' } };
    const id = d.id ?? i + 1;
    const loot = d.loot || { gold: 15, gear: 'uncommon' };
    const root = models.makeChest();
    root.position.set(t.x, 0, t.z);
    root.rotation.y = -Math.PI / 2;
    group.add(root);
    colliders.push(makeCollider(t.x, t.z, 0.86, 'chest'));
    const opened = openedChests.has(Number(id));
    const state = { def: { id, x: t.x, z: t.z, loot: { gold: loot.gold, gear: loot.gear } }, root, x: t.x, z: t.z, opened, lidT: opened ? 1 : 0 };
    chestStates.push(state);
    applyChestVisuals(state);
  });
}

function applyChestVisuals(c) {
  if (!c) return;
  const ud = c.root.userData;
  const open = c.lidT > 0.05;
  if (ud.glow) ud.glow.visible = open;
  if (ud.coins) ud.coins.visible = open;
  const eased = 1 - Math.pow(1 - c.lidT, 3);
  if (ud.lid) ud.lid.rotation.x = (ud.lidSwing ?? -1.95) * eased;
}

// A small stone tablet with glowing runes. Drawn in code, no new assets.
function makeTabletProp() {
  const g = new THREE.Group();
  const dark = new THREE.MeshLambertMaterial({ color: 0x2c3346 });
  const stone = new THREE.MeshLambertMaterial({ color: 0x6e7a94, flatShading: true });
  const glow = new THREE.MeshLambertMaterial({ color: 0xffc46a, emissive: 0xffa430, emissiveIntensity: 0.95 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.22, 0.72), dark);
  base.position.y = 0.11;
  base.receiveShadow = true;
  g.add(base);
  const step = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.16, 0.56), stone);
  step.position.y = 0.3;
  g.add(step);
  const slab = new THREE.Group();
  slab.position.set(0, 0.36, 0);
  slab.rotation.x = -0.14;
  g.add(slab);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.16, 0.2), stone);
  body.position.y = 0.62;
  body.castShadow = true;
  slab.add(body);
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.14, 0.3), dark);
  top.position.y = 1.24;
  slab.add(top);
  const widths = [0.56, 0.44, 0.6, 0.36];
  for (let i = 0; i < widths.length; i++) {
    const rune = new THREE.Mesh(new THREE.BoxGeometry(widths[i], 0.06, 0.03), glow);
    rune.position.set(-0.5 + widths[i] / 2 + 0.06, 1.0 - i * 0.2, 0.115);
    slab.add(rune);
  }
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), glow);
  gem.position.set(0, 1.42, 0.02);
  slab.add(gem);
  return g;
}

function tabletDefs() {
  return Array.isArray(level.tablets) ? level.tablets : [];
}

function buildTablets(group) {
  tabletStates = [];
  for (const d of tabletDefs()) {
    const c = Number(d.col), r = Number(d.row);
    if (!Number.isFinite(c) || !Number.isFinite(r)) continue;
    const t = tileCenter(c, r);
    const root = makeTabletProp();
    root.position.set(t.x, 0, t.z);
    root.rotation.y = d.rot || 0;
    group.add(root);
    // A small collider on the prop itself. The tile around it stays open to walk on.
    colliders.push(makeCollider(t.x, t.z, 0.42, 'tablet'));
    tabletStates.push({ id: d.id ? String(d.id) : `tablet-${tabletStates.length + 1}`, x: t.x, z: t.z, c, r });
  }
}

function rebuildProps() {
  if (propGroup) scene.remove(propGroup);
  propGroup = new THREE.Group();
  propGroup.name = 'level-props';
  scene.add(propGroup);
  colliders = [];
  breakables = [];
  chestStates = [];
  tabletStates = [];
  doorState = null;
  gateState = null;
  beaconState = null;
  keyState = null;
  flames = [];
  lights = [];
  for (const t of findTiles('T')) addTorch(propGroup, t);
  for (const p of findTiles('P')) addPillar(propGroup, p);
  buildDoor(propGroup);
  buildGate(propGroup);
  buildBeacon(propGroup);
  buildKey(propGroup);
  buildChests(propGroup);
  buildTablets(propGroup);
  syncVisuals();
  if (doorState) doorState.openT = flags.doorOpen ? 1 : 0;
  if (gateState) gateState.openT = flags.gateOpen ? 1 : 0;
  applyDoorVisual();
  applyGateVisual();
  applyBeaconVisual();
  if (keyState) keyState.root.visible = !flags.keyHeld;
}

function syncVisuals() {
  if (keyState) keyState.root.visible = !flags.keyHeld;
}

/** Show the level again with these run flags (key held, beacon lit, opened chests). */
export function resetLevel(saveFlags = {}) {
  if (!initialized) return;
  flags.keyHeld = !!saveFlags.keyHeld;
  flags.doorOpen = !!saveFlags.keyHeld;
  flags.beaconLit = !!saveFlags.beaconLit;
  flags.gateOpen = !!flags.beaconLit;
  wardenAlive = saveFlags.wardenDefeated !== true;
  openedChests = new Set((saveFlags.openedChests || []).map(Number));
  walked = new Uint8Array(cols * rows);
  rebuildProps();
  for (const c of chestStates) { c.lidT = c.opened ? 1 : 0; applyChestVisuals(c); }
}

// ---------------------------------------------------------------- build
function buildStatic() {
  cols = level.tiles[0].length;
  rows = level.tiles.length;
  halfW = cols * TILE / 2;
  halfD = rows * TILE / 2;
  theme = getTheme(level.theme);
  // Camera walk area: the open floor tiles plus a small margin, used to keep the
  // gameplay camera out of the wall tops at the edge of the map.
  camBounds = null;
  let minC = cols, maxC = -1, minR = rows, maxR = -1;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (!WALKABLE.has(level.tiles[r][c])) continue;
      if (c < minC) minC = c;
      if (c > maxC) maxC = c;
      if (r < minR) minR = r;
      if (r > maxR) maxR = r;
    }
  }
  if (maxC >= 0) {
    camBounds = { minX: centerX(minC) - 0.55, maxX: centerX(maxC) + 0.55, minZ: centerZ(minR) - 0.55, maxZ: centerZ(maxR) + 0.55 };
  }
  if (staticGroup) scene.remove(staticGroup);
  staticGroup = new THREE.Group();
  staticGroup.name = 'dungeon-static';
  scene.add(staticGroup);
  buildFloor(staticGroup);
  if (theme.decor === 'bones') buildBoneDecor(staticGroup, level, { cols, rows, TILE, centerX, centerZ });
  else if (theme.decor === 'ossuary') {
    buildBoneDecor(staticGroup, level, { cols, rows, TILE, centerX, centerZ });
    buildOssuaryDecor(staticGroup, level, { cols, rows, TILE, centerX, centerZ });
  }
  else if (theme.decor === 'crystal') {
    buildCrystalDecor(staticGroup, level, { cols, rows, TILE, centerX, centerZ });
  }
  else if (theme.decor === 'ember') {
    buildEmberDecor(staticGroup, level, { cols, rows, TILE, centerX, centerZ });
  }
  else if (theme.decor === 'crypt') {
    buildCryptDecor(staticGroup, level, { cols, rows, TILE, centerX, centerZ });
  }
  else if (theme.decor === 'throne') {
    buildThroneDecor(staticGroup, level, { cols, rows, TILE, centerX, centerZ });
  }
  buildWalls(staticGroup);
  walked = new Uint8Array(cols * rows);
}

export function initWorld(sceneArg, levelArg) {
  if (!sceneArg) return;
  scene = sceneArg;
  if (levelArg) level = levelArg;
  buildStatic();
  initialized = true;
  rebuildProps();
}

/** Switch to another planned level map (by id) and rebuild its floor, walls, theme props and objects. */
export function loadLevel(id) {
  const next = LEVELS[id] || LEVEL;
  if (initialized && next === level) return level.id;
  level = next;
  if (!scene) return level.id;
  buildStatic();
  initialized = true;
  rebuildProps();
  return level.id;
}

// ---------------------------------------------------------------- props + objectives
export function getLevel() { return level; }
export function getActiveColliders() { return colliders; }
export function getBreakables() { return breakables; }
export function getOpenedChests() { return [...openedChests]; }
export function syncOpenedChests(ids = []) { openedChests = new Set(ids.map(Number)); }

/** Open floor box for the gameplay camera (keeps it off the wall tops at the map edge). */
export function getCamBounds() { return camBounds; }

export function getInfo() {
  const start = findTile('S') || { x: 0, z: 0 };
  const exit = findTile('E');
  const key = findTile('K');
  const beacon = findTile('B');
  const door = findTile('D');
  const chest = findTile('C');
  const chests = findTiles('C').map((t, i) => {
    const d = chestDefs()[i] || { id: i + 1 };
    return { id: d.id ?? i + 1, x: t.x, z: t.z, c: t.c, r: t.r };
  });
  const warden = findTile('W');
  return {
    start: { x: start.x, z: start.z },
    exit, key, beacon, door, chest, chests, warden,
    tablets: tabletStates.map((t) => ({ ...t })),
    dims: { cols, rows, tile: TILE },
  };
}

/** The lore tablet the hero is standing near, or null. */
export function tabletNear(pos) {
  let best = null;
  let bestD = 2.3 * 2.3;
  for (const t of tabletStates) {
    const dx = pos.x - t.x, dz = pos.z - t.z;
    const d = dx * dx + dz * dz;
    if (d < bestD) { bestD = d; best = t; }
  }
  return best ? { id: best.id, x: best.x, z: best.z, c: best.c, r: best.r } : null;
}

export function isDoorOpen() { return flags.doorOpen; }
export function isGateOpen() { return flags.gateOpen; }
export function isBeaconLit() { return flags.beaconLit; }
export function isKeyHeld() { return flags.keyHeld; }
export function setWardenAlive(alive) { wardenAlive = !!alive; }

export function openDoor() {
  if (flags.doorOpen) return;
  flags.doorOpen = true;
}

/** Returns true once when the hero walks onto the key. */
export function checkKey(pos) {
  if (flags.keyHeld || !keyState) return false;
  const dx = pos.x - keyState.def.x, dz = pos.z - keyState.def.z;
  if (dx * dx + dz * dz > 1.45 * 1.45) return false;
  flags.keyHeld = true;
  keyState.root.visible = false;
  return true;
}

/** True when the hero is close to the closed north door. */
export function checkDoorBump(pos) {
  if (flags.doorOpen) return false;
  const def = findTile('D');
  if (!def) return false;
  const dx = pos.x - def.x, dz = pos.z - def.z;
  return dx * dx + dz * dz < 2.05 * 2.05;
}

/** Light the beacon when the hero touches it and the Warden is dead. */
export function checkBeacon(pos) {
  if (flags.beaconLit) return false;
  if (wardenAlive) return false;
  const def = findTile('B');
  if (!def) return false;
  const dx = pos.x - def.x, dz = pos.z - def.z;
  if (dx * dx + dz * dz > 2.7 * 2.7) return false;
  flags.beaconLit = true;
  flags.gateOpen = true;
  applyBeaconVisual();
  return true;
}

export function checkExit(pos) {
  if (!flags.gateOpen) return false;
  const def = findTile('E');
  if (!def) return false;
  const dx = pos.x - def.x, dz = pos.z - def.z;
  return dx * dx + dz * dz < 1.2 * 1.2;
}

/** Open the chest when the hero gets close. Returns loot info once. */
export function checkChest(pos) {
  for (const c of chestStates) {
    if (c.opened) continue;
    const dx = pos.x - c.x, dz = pos.z - c.z;
    if (dx * dx + dz * dz > 2.1 * 2.1) continue;
    c.opened = true;
    openedChests.add(c.def.id);
    return { id: c.def.id, x: c.x, z: c.z, loot: c.def.loot };
  }
  return null;
}

export function findNearestBreakable() { return null; }
export function damageProps() { return []; }

/** Show or hide the whole level (hidden while the hub is on screen). */
export function setLevelVisible(visible) {
  if (staticGroup) staticGroup.visible = visible;
  if (propGroup) propGroup.visible = visible;
}

/** Enemies for this map: nearby spawn groups plus the Warden. */
export function getSpawns() {
  const list = [];
  const groups = level.groups || {};
  for (const key of Object.keys(groups)) {
    const g = groups[key];
    for (const m of findTiles(key)) {
      for (let i = 0; i < (g.count || 1); i++) {
        const a = -Math.PI / 2 + i * 2.399;
        const dist = (g.radius || 1.5) * (0.45 + 0.55 * ((i + 1) / Math.max(1, g.count)));
        let x = m.x + Math.cos(a) * dist, z = m.z + Math.sin(a) * dist;
        if (!isWalkable(x, z, 0.62)) {
          const t = cellOf(x, z);
          if (inBounds(t.c, t.r) && !blockedTile(t.c, t.r)) { const p = tileCenter(t.c, t.r); x = p.x; z = p.z; }
          else { x = m.x; z = m.z; }
        }
        list.push({ type: g.kind, x, z, group: key });
      }
    }
  }
  const w = findTile('W');
  if (w && level.warden) {
    list.push({ type: level.warden.kind || 'warden', x: w.x, z: w.z, name: level.warden.name, warden: true });
  }
  return list;
}

export function getSpawnBounds() {
  return { x1: -halfW, x2: halfW, z1: -halfD, z2: halfD };
}

// ---------------------------------------------------------------- minimap support
export function markWalked(x, z) {
  if (!walked.length) return;
  const { c, r } = cellOf(x, z);
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      const nc = c + dc, nr = r + dr;
      if (!inBounds(nc, nr)) continue;
      const ch = tileAt(nc, nr);
      if (WALKABLE.has(ch) && ch !== 'D' && ch !== 'E') walked[nr * cols + nc] = 1;
    }
  }
}

export function getMap() {
  const info = getInfo();
  const p = lastPlayer || info.start;
  return {
    cols, rows, tiles: level.tiles, walked,
    exit: info.exit, key: info.key ? { c: info.key.c, r: info.key.r, active: !flags.keyHeld } : null,
    beacon: info.beacon ? { c: info.beacon.c, r: info.beacon.r, lit: flags.beaconLit } : null,
    door: info.door ? { c: info.door.c, r: info.door.r, open: flags.doorOpen } : null,
    warden: info.warden ? { c: info.warden.c, r: info.warden.r, alive: wardenAlive } : null,
    chest: info.chest ? { c: info.chest.c, r: info.chest.r } : null,
    chests: chestStates.map((c) => { const cell = cellOf(c.x, c.z); return { c: cell.c, r: cell.r, opened: c.opened }; }),
    player: { c: cellOf(p.x, p.z).c, r: cellOf(p.x, p.z).r },
  };
}

let lastPlayer = null;
/** Keep the player's tile for the minimap (called every frame). */
export function notePlayer(x, z) {
  lastPlayer = { x, z };
  markWalked(x, z);
}

// ---------------------------------------------------------------- animation
function applyDoorVisual() {
  if (!doorState) return;
  const eased = doorState.openT * doorState.openT * (3 - 2 * doorState.openT);
  doorState.slab.position.y = -3.25 * eased;
  doorState.root.visible = true;
}

function applyGateVisual() {
  if (!gateState) return;
  const t = gateState.openT * gateState.openT * (3 - 2 * gateState.openT);
  gateState.portalMat.opacity = 0.1 + 0.72 * t;
  gateState.light.intensity = 16 * t;
}

function applyBeaconVisual() {
  if (!beaconState) return;
  const lit = flags.beaconLit;
  beaconState.lit = lit;
  beaconState.flame.visible = lit;
  beaconState.light.intensity = lit ? 26 : 3;
  beaconState.light.distance = lit ? 15 : 7;
  const f = flames.find((x) => x.flame === beaconState.flame);
  if (f) f.hidden = !lit;
}

export function update(dt) {
  clock += dt;
  for (const f of flames) {
    if (f.hidden) continue;
    const s = Math.sin(clock * 9 + f.phase) + Math.sin(clock * 17.3 + f.phase * 2.1) * 0.4;
    f.flame.scale.set((1 + s * 0.05) * (f.base || 1), (1 + s * 0.12) * (f.base || 1), (1 + s * 0.05) * (f.base || 1));
    f.flame.rotation.y = clock * 0.8 + f.phase;
  }
  for (const l of lights) {
    l.light.intensity = l.base * (0.87 + 0.1 * Math.sin(clock * 11 + l.phase) + 0.05 * Math.sin(clock * 22 + l.phase * 1.7));
  }
  if (beaconState) {
    const target = beaconState.lit ? 1 : 0;
    beaconState.litT = beaconState.litT === undefined ? target : beaconState.litT + (target - beaconState.litT) * Math.min(1, dt * 4);
    beaconState.lit = flags.beaconLit;
    beaconState.flame.visible = flags.beaconLit;
    const base = 3 + 23 * beaconState.litT;
    beaconState.light.intensity = base * (0.92 + 0.08 * Math.sin(clock * 10));
    beaconState.light.distance = 7 + 8 * beaconState.litT;
  }
  if (doorState) {
    const target = flags.doorOpen ? 1 : 0;
    if (doorState.openT !== target) {
      doorState.openT = target > doorState.openT ? Math.min(1, doorState.openT + dt * 1.8) : Math.max(0, doorState.openT - dt * 1.8);
      applyDoorVisual();
    }
  }
  if (gateState) {
    const target = flags.gateOpen ? 1 : 0;
    if (gateState.openT !== target) {
      gateState.openT = target > gateState.openT ? Math.min(1, gateState.openT + dt * 1.6) : Math.max(0, gateState.openT - dt * 1.6);
      applyGateVisual();
    }
  }
  if (keyState && keyState.root.visible) {
    keyState.phase += dt;
    keyState.root.position.y = 1.05 + Math.sin(keyState.phase * 2.4) * 0.14;
    keyState.root.rotation.y += dt * 1.5;
  }
  for (const c of chestStates) {
    if (c.lidT < (c.opened ? 1 : 0)) {
      c.lidT = Math.min(1, c.lidT + dt * 3.2);
      applyChestVisuals(c);
    }
  }
}

export { LEVEL };
