// Bladebound hub: Hearthhold. One small outside map built from tiles, no enemies.
// Tile legend: '#' stone wall, 'X' cliff rail, '.' floor, 'F' fire pit, 'O' forge,
// 'A' market stall, 'S' Mother Sael, 'D' Dorn, 'P' Pip, 'G' Ember Gate, 'M' mission board,
// 'T' lamp post, 'c' crate, 'b' barrel.

import * as THREE from './vendor/three.module.js';
import * as models from './models.js';
import { STORY } from './story.js';

export const HUB_TILE = 2.0;
export const HUB_ID = 'hearthhold';
const COLS = 22;
const ROWS = 15;
const MAP = [
  'XXXXXXXXXXXXXXXXXXXXXX',
  '##....T......T......##',
  '##........G.........##',
  '##...........M......##',
  '##..................##',
  '##.OOO..........AA..##',
  '##.OOO..........AA..##',
  '##..D....F.S....P...##',
  '##.......T..........##',
  '##..c...............##',
  '##........b.........##',
  '##..................##',
  '##....T......T......##',
  '##..................##',
  '##########..##########',
];
const FLOOR_PALETTE = [0x3d4353, 0x4a5162, 0x565e72, 0x232833];
const BLOCKED = new Set(['#', 'X', 'O', 'A', 'M', 'F', 'G']);
const NIGHT = 0x070b1c;
const SPAWN = { x: -1, z: 12 };

let scene = null;
let group = null;
let colliders = [];
let targets = [];
let flames = [];
let lights = [];
let sparks = null;
let sparkData = [];
let clock = 0;
let built = false;
const windmill = { arms: null };

function centerX(c) { return (c - (COLS - 1) / 2) * HUB_TILE; }
function centerZ(r) { return (r - (ROWS - 1) / 2) * HUB_TILE; }
function tileAt(c, r) { return (r >= 0 && r < ROWS && c >= 0 && c < COLS) ? MAP[r][c] : '#'; }
function cellOf(x, z) { return { c: Math.floor(x / HUB_TILE + COLS / 2), r: Math.floor(z / HUB_TILE + ROWS / 2) }; }

function findTile(ch) {
  for (let r = 0; r < ROWS; r++) {
    const c = MAP[r].indexOf(ch);
    if (c >= 0) return { c, r, x: centerX(c), z: centerZ(r) };
  }
  return null;
}

function findTiles(ch) {
  const out = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) if (MAP[r][c] === ch) out.push({ c, r, x: centerX(c), z: centerZ(r) });
  }
  return out;
}

function pointOpen(x, z) {
  const { c, r } = cellOf(x, z);
  if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return false;
  if (BLOCKED.has(MAP[r][c])) return false;
  for (let i = 0; i < colliders.length; i++) {
    const o = colliders[i];
    const dx = x - o.x, dz = z - o.z, rr = o.r;
    if (dx * dx + dz * dz < rr * rr) return false;
  }
  return true;
}

/** True when a circle of radius r at (x,z) sits on open ground. */
export function isWalkable(x, z, r = 0.5) {
  if (!pointOpen(x, z)) return false;
  const d = r * 0.96;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    if (!pointOpen(x + Math.cos(a) * d, z + Math.sin(a) * d)) return false;
  }
  return true;
}

/** Slide a hero circle through the hub map. Same shape as world.moveCircle. */
export function moveCircle(pos, dx, dz, radius) {
  const ox = pos.x, oz = pos.z;
  if (dx === 0 && dz === 0) return false;
  const nx = ox + dx, nz = oz + dz;
  if (isWalkable(nx, nz, radius)) { pos.x = nx; pos.z = nz; return true; }
  if (Math.abs(dx) > 0.0001 && isWalkable(nx, oz, radius)) { pos.x = nx; return true; }
  if (Math.abs(dz) > 0.0001 && isWalkable(ox, nz, radius)) { pos.z = nz; return true; }
  return false;
}

/** Where the hero wakes when the hub loads with no saved hub spot. */
export function getSpawn() { return { x: SPAWN.x, z: SPAWN.z }; }

/** Nearest thing to talk to or use, or null. */
export function getInteract(pos) {
  let best = null, bestD = Infinity;
  for (const t of targets) {
    const dx = pos.x - t.x, dz = pos.z - t.z;
    const d2 = dx * dx + dz * dz;
    if (d2 <= t.radius * t.radius && d2 < bestD) { bestD = d2; best = t; }
  }
  return best;
}

export function getInfo() {
  return { cols: COLS, rows: ROWS, tile: HUB_TILE, spawn: getSpawn() };
}

// ---------------------------------------------------------------- builders
function lam(color, opts) { return new THREE.MeshLambertMaterial({ color, flatShading: true, ...(opts || {}) }); }

function addBox(parent, w, h, d, color, x, y, z, opts) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lam(color, opts));
  m.position.set(x, y, z);
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function buildFloor(g) {
  const width = COLS * HUB_TILE;
  const depth = ROWS * HUB_TILE;
  const floor = models.makeFloor(width, depth, FLOOR_PALETTE, 5);
  g.add(floor);
  // Dark cliff drop past every edge of the terrace, so no camera angle shows empty space.
  const abyss = new THREE.Mesh(new THREE.PlaneGeometry(280, 420), lam(0x050812));
  abyss.rotation.x = -Math.PI / 2;
  abyss.position.set(0, -7, -20);
  g.add(abyss);
  // Lower rock shelf south of the entrance so the camera behind the hero sees stone, not empty sky.
  addBox(g, width, 1.0, 20, 0x1b2233, 0, -0.62, depth / 2 + 10);
  addBox(g, width + 0.4, 0.3, 0.8, 0x2a3346, 0, -0.02, depth / 2 + 0.4);
  addBox(g, 6, 0.8, 12, 0x141a29, -14, -1.3, depth / 2 + 16);
  addBox(g, 7, 0.9, 10, 0x141a29, 13, -1.35, depth / 2 + 13);
  // Far cliff wall, then the night sky rising behind it (dusk glow at the horizon, deep blue above).
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(220, 10, 10), new THREE.MeshBasicMaterial({ color: 0x0d1730, fog: false }));
  ridge.position.set(0, -3.5, -66);
  g.add(ridge);
  const skyGeo = new THREE.PlaneGeometry(220, 34, 1, 4);
  skyGeo.translate(0, 17, 0);
  const pos = skyGeo.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const c0 = new THREE.Color(0x33477a), c1 = new THREE.Color(0x16264f), c2 = new THREE.Color(0x080e22);
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const t = Math.min(1, Math.max(0, pos.getY(i) / 26));
    if (t < 0.16) tmp.copy(c0).lerp(c1, t / 0.16);
    else tmp.copy(c1).lerp(c2, (t - 0.16) / 0.84);
    col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b;
  }
  skyGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const sky = new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, depthWrite: false }));
  sky.position.set(0, 0, -72);
  g.add(sky);
}

/** Merge many tiles into greedy rectangles, then build one box per rectangle. */
function mergedBoxes(g, chars, color, height, yBase, capColor) {
  const used = new Uint8Array(COLS * ROWS);
  const match = (c, r) => chars.includes(tileAt(c, r));
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (!match(c, r) || used[r * COLS + c]) continue;
      let w = 0;
      while (c + w < COLS && match(c + w, r) && !used[r * COLS + c + w]) w++;
      let h = 1;
      outer: while (r + h < ROWS) {
        for (let i = 0; i < w; i++) if (!match(c + i, r + h) || used[(r + h) * COLS + c + i]) break outer;
        h++;
      }
      for (let rr = 0; rr < h; rr++) for (let i = 0; i < w; i++) used[(r + rr) * COLS + c + i] = 1;
      const sx = w * HUB_TILE, sz = h * HUB_TILE;
      const x = centerX(c) - HUB_TILE / 2 + sx / 2;
      const z = centerZ(r) - HUB_TILE / 2 + sz / 2;
      addBox(g, sx, height, sz, color, x, yBase + height / 2, z);
      if (capColor) addBox(g, sx + 0.08, 0.22, sz + 0.08, capColor, x, yBase + height + 0.11, z);
    }
  }
}

function buildSky(g) {
  // Stars and the moon sit low behind the far cliff so they read above the rail from the hub camera.
  const count = 150;
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 170;
    pos[i * 3 + 1] = 1.5 + Math.pow(Math.random(), 1.7) * 26;
    pos[i * 3 + 2] = -70 - Math.random() * 2;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const stars = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xdfe9ff, size: 1.5, sizeAttenuation: true, transparent: true, opacity: 0.9, fog: false, depthWrite: false }));
  stars.frustumCulled = false;
  g.add(stars);
  const moon = new THREE.Mesh(new THREE.CircleGeometry(4.5, 20), new THREE.MeshBasicMaterial({ color: 0xf3e8c6, fog: false }));
  moon.position.set(-24, 9, -71.5);
  g.add(moon);
  const halo = new THREE.Mesh(new THREE.CircleGeometry(7.5, 20), new THREE.MeshBasicMaterial({ color: 0x8fa6d8, transparent: true, opacity: 0.18, fog: false, depthWrite: false }));
  halo.position.set(-24, 9, -71.6);
  g.add(halo);
}

function buildFire(g, t) {
  const root = new THREE.Group();
  root.position.set(t.x, 0, t.z);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    addBox(root, 0.52, 0.34, 0.42, i % 2 ? 0x4c5568 : 0x39414f, Math.cos(a) * 0.95, 0.17, Math.sin(a) * 0.95);
  }
  addBox(root, 1.3, 0.16, 0.28, 0x4a3220, 0, 0.22, 0.1);
  addBox(root, 0.28, 0.16, 1.3, 0x3a2618, 0, 0.22, 0.1);
  const flame = new THREE.Group();
  flame.position.y = 0.28;
  const outer = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.7, 6), lam(0xff7a22, { emissive: 0xff5a12, emissiveIntensity: 1.15 }));
  outer.position.y = 0.8;
  flame.add(outer);
  const mid = new THREE.Mesh(new THREE.ConeGeometry(0.34, 1.15, 5), lam(0xffd35a, { emissive: 0xffb52e, emissiveIntensity: 1.2 }));
  mid.position.y = 0.62;
  flame.add(mid);
  const core = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.7, 4), new THREE.MeshBasicMaterial({ color: 0xfff3b0 }));
  core.position.y = 0.45;
  flame.add(core);
  root.add(flame);
  const light = new THREE.PointLight(0xff8a3c, 24, 15, 2);
  light.position.set(0, 2.2, 0);
  root.add(light);
  g.add(root);
  flames.push({ flame, base: 1, phase: 0.7, y: 0.28 });
  lights.push({ light, base: 24, phase: 0.7 });
  colliders.push({ x: t.x, z: t.z, r: 1.02 });
}

function buildLamp(g, t) {
  const root = models.makeTorch();
  root.position.set(t.x, 0, t.z);
  const light = new THREE.PointLight(0xffa050, 9, 8.5, 2);
  light.position.y = 2.2;
  root.add(light);
  g.add(root);
  if (root.userData.flame) flames.push({ flame: root.userData.flame, base: 1, phase: t.c * 1.3 + t.r });
  lights.push({ light, base: 9, phase: t.c + t.r * 0.7 });
  colliders.push({ x: t.x, z: t.z, r: 0.46 });
}

function buildForge(g) {
  const o = findTiles('O');
  let cx = 0, cz = 0;
  for (const t of o) { cx += t.x; cz += t.z; }
  cx /= o.length; cz /= o.length;
  const root = models.makeForge();
  root.position.set(cx, 0, cz);
  g.add(root);
  colliders.push({ x: cx, z: cz - 0.3, r: 1.95 });
  const light = new THREE.PointLight(0xff7a2a, 16, 11, 2);
  light.position.set(cx + 0.3, 1.9, cz + 1.3);
  g.add(light);
  lights.push({ light, base: 16, phase: 2.1 });
  // Sparks: one instanced mesh, a handful of little hot cubes rising from the forge mouth.
  const count = 12;
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 0.07, 0.07), new THREE.MeshBasicMaterial({ color: 0xffc24a }), count);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  g.add(mesh);
  const m = new THREE.Matrix4();
  for (let i = 0; i < count; i++) {
    sparkData.push({ x: cx + 0.4 + (Math.random() - 0.5) * 0.6, y: 1.4 + Math.random() * 0.8, z: cz + 1.0 + (Math.random() - 0.5) * 0.3, vy: 0.9 + Math.random() * 0.9, vx: (Math.random() - 0.5) * 0.5, life: Math.random() * 1.1, max: 1.1 + Math.random() * 0.5 });
    mesh.setMatrixAt(i, m.makeScale(0, 0, 0));
  }
  sparks = { mesh, m, x0: cx + 0.4, z0: cz + 1.0 };
}

function buildStall(g) {
  const a = findTiles('A');
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const t of a) { minX = Math.min(minX, t.x); maxX = Math.max(maxX, t.x); minZ = Math.min(minZ, t.z); maxZ = Math.max(maxZ, t.z); }
  const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
  const root = new THREE.Group();
  root.position.set(cx, 0, cz);
  const wood = 0x6a4527, woodDark = 0x3f2a1b, cream = 0xe2d2b0, red = 0xb52b3d;
  // Canopy on four poles.
  for (const sx of [-2.1, 2.1]) for (const sz of [-1.7, 1.7]) addBox(root, 0.2, 2.9, 0.2, woodDark, sx, 1.45, sz);
  for (let i = 0; i < 6; i++) addBox(root, 0.72, 0.14, 3.9, i % 2 ? cream : red, -1.8 + i * 0.72, 3.0, 0);
  addBox(root, 4.5, 0.16, 0.24, woodDark, 0, 2.86, 1.85);
  addBox(root, 4.5, 0.16, 0.24, woodDark, 0, 2.86, -1.85);
  // Counter table.
  addBox(root, 3.8, 0.2, 1.4, wood, 0, 1.05, 0.1);
  addBox(root, 3.6, 0.9, 1.2, woodDark, 0, 0.55, 0.1);
  // Wares on the table.
  addBox(root, 0.5, 0.34, 0.5, 0x9a6a3d, -1.2, 1.32, 0.1);
  addBox(root, 0.42, 0.28, 0.42, 0xd7a84a, -0.5, 1.29, -0.2);
  addBox(root, 0.34, 0.4, 0.34, 0x7a4a2a, 0.7, 1.35, 0.15);
  addBox(root, 0.56, 0.18, 0.5, 0x3f6a8a, 1.5, 1.24, 0);
  // Hanging sign.
  addBox(root, 1.5, 0.6, 0.08, cream, 0, 2.3, 1.9);
  addBox(root, 1.62, 0.1, 0.12, woodDark, 0, 2.64, 1.9);
  addBox(root, 1.62, 0.1, 0.12, woodDark, 0, 1.96, 1.9);
  g.add(root);
  colliders.push({ x: cx, z: cz, r: 0.1 });
  // Block the stall table footprint with three small circles.
  for (const dx of [-1.2, 0, 1.2]) colliders.push({ x: cx + dx, z: cz + 0.1, r: 0.9 });
  for (const sx of [-2.1, 2.1]) for (const sz of [-1.7, 1.7]) colliders.push({ x: cx + sx, z: cz + sz, r: 0.28 });
}

function buildGate(g) {
  const t = findTile('G');
  if (!t) return;
  const root = new THREE.Group();
  root.position.set(t.x, 0, t.z);
  const frame = models.makeDoorFrame(3.2, 4.2);
  root.add(frame);
  // Glowing ember portal inside the frame.
  const mat = new THREE.MeshBasicMaterial({ color: 0xffb04a, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false });
  const portal = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3.6), mat);
  portal.position.set(0, 2.0, 0.05);
  root.add(portal);
  const inner = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.8), new THREE.MeshBasicMaterial({ color: 0xffe6a8, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false }));
  inner.position.set(0, 1.8, 0.12);
  root.add(inner);
  for (const side of [-1, 1]) {
    addBox(root, 0.44, 0.9, 0.44, 0x2c3548, side * 2.15, 0.45, 0.5);
    const bowl = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.8, 5), lam(0xff8a2e, { emissive: 0xff5a12, emissiveIntensity: 1.1 }));
    bowl.position.set(side * 2.15, 1.25, 0.5);
    root.add(bowl);
    flames.push({ flame: bowl, base: 1, phase: side * 1.4, bob: true, y: 1.25 });
  }
  const light = new THREE.PointLight(0xffb04a, 18, 13, 2);
  light.position.set(0, 2.2, 1.2);
  root.add(light);
  g.add(root);
  lights.push({ light, base: 18, phase: 3.2 });
  colliders.push({ x: t.x, z: t.z, r: 1.15 });
  windmill.portal = { portal, inner, mat };
  targets.push({ id: 'gate', name: STORY.hub.gateName, prompt: STORY.hub.gatePrompt, kind: 'gate', x: t.x, z: t.z, radius: 3.1 });
}

function buildBoard(g) {
  const t = findTile('M');
  if (!t) return;
  const root = new THREE.Group();
  root.position.set(t.x, 0, t.z);
  const wood = 0x6a4527, woodDark = 0x3f2a1b, paper = 0xe7dcc0;
  for (const side of [-1, 1]) addBox(root, 0.18, 2.3, 0.18, woodDark, side * 0.95, 1.15, 0);
  addBox(root, 2.2, 1.25, 0.14, wood, 0, 1.55, 0);
  addBox(root, 2.36, 0.14, 0.22, woodDark, 0, 2.2, 0);
  addBox(root, 2.36, 0.14, 0.22, woodDark, 0, 0.92, 0);
  for (const [px, py, pw] of [[-0.62, 1.68, 0.5], [0.05, 1.52, 0.46], [0.66, 1.72, 0.44], [-0.2, 1.22, 0.52]]) {
    addBox(root, pw, pw * 0.78, 0.04, paper, px, py, 0.09);
  }
  const light = new THREE.PointLight(0xffd9a0, 5, 5.5, 2);
  light.position.set(0, 2.5, 0.6);
  root.add(light);
  g.add(root);
  colliders.push({ x: t.x, z: t.z, r: 1.15 });
  targets.push({ id: 'board', name: STORY.hub.boardName, prompt: STORY.hub.boardPrompt, kind: 'gate', x: t.x, z: t.z, radius: 2.9 });
}

function buildProps(g) {
  for (const t of findTiles('c')) {
    const crate = models.makeCrate();
    crate.position.set(t.x, 0, t.z);
    crate.rotation.y = (t.c * 0.7) % 0.6;
    g.add(crate);
    colliders.push({ x: t.x, z: t.z, r: 0.62 });
  }
  for (const t of findTiles('b')) {
    const barrel = models.makeBarrel();
    barrel.position.set(t.x, 0, t.z);
    g.add(barrel);
    colliders.push({ x: t.x, z: t.z, r: 0.54 });
  }
  // A couple of extra crates and barrels beside the stall, outside the walking lanes.
  const stall = findTiles('A');
  if (stall.length) {
    const px = Math.max(...stall.map((t) => t.x)) + 2.0, pz = (Math.min(...stall.map((t) => t.z)) + Math.max(...stall.map((t) => t.z))) / 2 + 1.2;
    const c1 = models.makeCrate(); c1.position.set(px - 0.5, 0, pz + 0.3); c1.rotation.y = 0.3; g.add(c1);
    const b1 = models.makeBarrel(); b1.position.set(px + 0.6, 0, pz + 0.1); g.add(b1);
    colliders.push({ x: px - 0.5, z: pz + 0.3, r: 0.62 }, { x: px + 0.6, z: pz + 0.1, r: 0.54 });
  }
  for (const t of findTiles('P')) {
    // Weathered flagpole with a small banner near the gate side, purely decoration.
    const pole = addBox(g, 0.1, 3.4, 0.1, 0x3f2a1b, t.x - 1.4, 1.7, t.z - 3.1);
    pole.receiveShadow = false;
  }
}

// ---------------------------------------------------------------- villagers
function faceHolder(x, z, lookX, lookZ) {
  const root = new THREE.Group();
  root.position.set(x, 0, z);
  root.rotation.y = Math.atan2(lookX - x, lookZ - z);
  return root;
}

function buildSael(g, t) {
  const root = faceHolder(t.x, t.z, t.x - 1.5, t.z);
  const robe = lam(0xc27a2a), robeDark = lam(0x8a5220), skin = lam(0xe2b48c), hair = lam(0xd7d3cb), trim = lam(0xf2c14e);
  const body = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.5, 7), robe);
  body.position.y = 0.75;
  root.add(body);
  const shawl = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.62, 7), robeDark);
  shawl.position.y = 1.32;
  root.add(shawl);
  addBox(root, 0.36, 0.44, 0.1, trim, 0, 0.72, 0.36);
  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.21, 1), skin);
  head.position.y = 1.72;
  root.add(head);
  const hood = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.55, 6), hair);
  hood.position.set(0, 1.98, -0.04);
  root.add(hood);
  addBox(root, 0.07, 0.07, 0.05, lam(0x2a1a12), -0.08, 1.74, 0.19);
  addBox(root, 0.07, 0.07, 0.05, lam(0x2a1a12), 0.08, 1.74, 0.19);
  // Staff with a small flame of its own.
  const staff = addBox(root, 0.09, 2.3, 0.09, 0x5b3b28, 0.55, 1.15, 0.12);
  staff.castShadow = true;
  const tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), lam(0xffd35a, { emissive: 0xd98a1a, emissiveIntensity: 0.9 }));
  tip.position.set(0.55, 2.42, 0.12);
  root.add(tip);
  g.add(root);
  colliders.push({ x: t.x, z: t.z, r: 0.58 });
  targets.push({ id: 'sael', name: STORY.hub.saelName, prompt: `${STORY.hub.talk} ${STORY.hub.saelName}`, kind: 'talk', x: t.x, z: t.z, radius: 2.6, npc: root });
}

function buildDorn(g, t) {
  const root = faceHolder(t.x, t.z, t.x, t.z - 2.4);
  const skin = lam(0xb9855c), apron = lam(0x4a3020), tunic = lam(0x5d4a3a), iron = lam(0x3a4150), ironLight = lam(0x7f9cc2), beard = lam(0x8a3a2a);
  for (const side of [-1, 1]) addBox(root, 0.3, 0.82, 0.34, apron, side * 0.21, 0.41, 0);
  addBox(root, 0.86, 0.82, 0.52, tunic, 0, 1.16, 0);
  addBox(root, 0.62, 0.95, 0.1, apron, 0, 1.12, 0.29);
  for (const side of [-1, 1]) {
    addBox(root, 0.4, 0.34, 0.56, tunic, side * 0.62, 1.46, 0);
    addBox(root, 0.3, 0.68, 0.32, skin, side * 0.66, 1.02, 0.04);
  }
  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.25, 1), skin);
  head.position.y = 1.86;
  root.add(head);
  addBox(root, 0.5, 0.34, 0.28, beard, 0, 1.66, 0.14);
  addBox(root, 0.52, 0.12, 0.56, iron, 0, 2.1, 0);
  // Hammer over one shoulder.
  const arm = new THREE.Group();
  arm.position.set(-0.66, 1.2, 0.28);
  arm.rotation.z = 0.35;
  addBox(arm, 0.09, 0.9, 0.09, 0x5b3b28, 0, 0.3, 0);
  addBox(arm, 0.42, 0.24, 0.26, ironLight, 0, 0.82, 0);
  root.add(arm);
  g.add(root);
  colliders.push({ x: t.x, z: t.z, r: 0.62 });
  targets.push({ id: 'dorn', name: STORY.hub.dornName, prompt: `${STORY.hub.talk} ${STORY.hub.dornName}`, kind: 'talk', x: t.x, z: t.z, radius: 2.6, npc: root });
}

function buildPip(g, t) {
  const root = faceHolder(t.x, t.z, t.x, t.z + 3);
  const skin = lam(0xd9a878), coat = lam(0x3b6a52), coatDark = lam(0x2a4a3a), pack = lam(0x8a5a33), packDark = lam(0x59381f), hat = lam(0xb52b3d), gold = lam(0xf2c14e);
  for (const side of [-1, 1]) addBox(root, 0.24, 0.56, 0.26, coatDark, side * 0.16, 0.28, 0);
  addBox(root, 0.62, 0.66, 0.42, coat, 0, 0.88, 0);
  addBox(root, 0.66, 0.12, 0.46, gold, 0, 0.62, 0);
  for (const side of [-1, 1]) addBox(root, 0.2, 0.5, 0.24, coat, side * 0.42, 0.9, 0.04);
  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.24, 1), skin);
  head.position.y = 1.42;
  root.add(head);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.32, 6), hat);
  cap.position.set(0, 1.68, -0.03);
  root.add(cap);
  addBox(root, 0.07, 0.07, 0.05, lam(0x2a1a12), -0.08, 1.44, 0.21);
  addBox(root, 0.07, 0.07, 0.05, lam(0x2a1a12), 0.08, 1.44, 0.21);
  // The big pack on Pip's back, with a bedroll and a dangling pan.
  addBox(root, 0.86, 1.0, 0.56, pack, 0, 1.02, -0.42);
  addBox(root, 0.9, 0.2, 0.6, packDark, 0, 1.5, -0.42);
  const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.94, 8), lam(0xd7c9a8));
  roll.rotation.z = Math.PI / 2;
  roll.position.set(0, 1.74, -0.42);
  root.add(roll);
  addBox(root, 0.34, 0.34, 0.08, lam(0x6a6f7a), 0.24, 0.72, -0.72);
  g.add(root);
  colliders.push({ x: t.x, z: t.z, r: 0.56 });
  targets.push({ id: 'pip', name: STORY.hub.pipName, prompt: `${STORY.hub.talk} ${STORY.hub.pipName}`, kind: 'talk', x: t.x, z: t.z, radius: 2.6, npc: root });
}

// ---------------------------------------------------------------- public API
/** Build the hub once and add it to the scene, hidden. */
export function initHub(sceneArg) {
  if (built || !sceneArg) return;
  scene = sceneArg;
  group = new THREE.Group();
  group.name = 'hub-hearthhold';
  group.visible = false;
  scene.add(group);
  buildFloor(group);
  mergedBoxes(group, '#', 0x4a5468, 3.0, 0, 0x62718d);
  mergedBoxes(group, 'X', 0x384256, 0.95, 0, 0x56657f);
  buildSky(group);
  buildGate(group);
  buildBoard(group);
  buildFire(group, findTile('F'));
  buildForge(group);
  buildStall(group);
  buildProps(group);
  for (const t of findTiles('T')) buildLamp(group, t);
  buildSael(group, findTile('S'));
  buildDorn(group, findTile('D'));
  buildPip(group, findTile('P'));
  built = true;
}

export function setHubVisible(visible) {
  if (group) group.visible = !!visible;
}

/** Night colours for the hub sky. main.js restores the dungeon colours on leave. */
export function getNightColor() { return NIGHT; }

/** True when the hero stands on open hub ground. */
export function canStandAt(x, z, r = 0.45) { return isWalkable(x, z, r); }

export function update(dt) {
  if (!built) return;
  clock += dt;
  for (const f of flames) {
    const s = Math.sin(clock * 9 + f.phase) + Math.sin(clock * 17.3 + f.phase * 2.1) * 0.4;
    const b = f.base || 1;
    f.flame.scale.set((1 + s * 0.06) * b, (1 + s * 0.14) * b, (1 + s * 0.06) * b);
    f.flame.rotation.y = clock * 0.8 + f.phase;
    if (f.bob) f.flame.position.y = f.y + Math.sin(clock * 6 + f.phase) * 0.05;
  }
  for (const l of lights) {
    l.light.intensity = l.base * (0.86 + 0.1 * Math.sin(clock * 11 + l.phase) + 0.05 * Math.sin(clock * 23 + l.phase * 1.7));
  }
  if (windmill.portal) {
    const p = 0.28 + 0.08 * Math.sin(clock * 2.2);
    windmill.portal.mat.opacity = p;
    windmill.portal.inner.scale.setScalar(1 + 0.06 * Math.sin(clock * 3.1));
  }
  if (sparks) {
    const m = sparks.m;
    for (let i = 0; i < sparkData.length; i++) {
      const sp = sparkData[i];
      sp.life -= dt;
      if (sp.life <= 0) {
        sp.life = sp.max;
        sp.x = sparks.x0 + (Math.random() - 0.5) * 0.6;
        sp.y = 1.4;
        sp.z = sparks.z0 + (Math.random() - 0.5) * 0.3;
      }
      sp.y += sp.vy * dt;
      sp.x += sp.vx * dt;
      const k = Math.max(0, Math.min(1, sp.life / sp.max)) * 1.0;
      m.makeScale(k, k, k);
      m.setPosition(sp.x, sp.y, sp.z);
      sparks.mesh.setMatrixAt(i, m);
    }
    sparks.mesh.instanceMatrix.needsUpdate = true;
  }
  // Villagers breathe a little.
  for (const t of targets) {
    if (!t.npc) continue;
    const base = t.id === 'dorn' ? 0 : 0.02;
    t.npc.position.y = base + Math.sin(clock * 1.7 + t.x) * 0.03;
  }
}
