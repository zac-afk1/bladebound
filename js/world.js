// Bladebound dungeon: data, static geometry, per-room props, collisions.
// To add a room: add an entry to ROOMS (and, if needed, a corridor to CORRIDORS).

import * as THREE from './vendor/three.module.js';
import * as models from './models.js';

export const WALL_HEIGHT = 3.8;
export const LOW_WALL_HEIGHT = 1.08;

const FLOOR_A = [0x2b3749, 0x344357, 0x3d5068, 0x1d2533];
const FLOOR_B = [0x29384a, 0x33465a, 0x3b5a63, 0x1c2734];
const FLOOR_CRYSTAL = [0x30334f, 0x3c3f60, 0x4d4276, 0x1e2034];
const FLOOR_FORGE = [0x3a303c, 0x473943, 0x5c4038, 0x221c25];
const FLOOR_ASH = [0x322c3f, 0x3e354b, 0x4f3657, 0x1f1b2b];
const FLOOR_CORRIDOR = [0x222c3b, 0x2a3546, 0x334459, 0x18202c];
const FLOOR_CLOISTER = [0x2f3a45, 0x3c4a57, 0x5a6e6a, 0x1c232b];
const FLOOR_CRYPT = [0x2f3348, 0x3a4058, 0x5b5478, 0x1b1d2c];

export const ROOMS = [
  {
    id: 0, name: 'The Ashen Gate', numeral: 'I', x1: -13, x2: 13, z1: -9, z2: 9,
    spawn: { x: 0, z: 5.2 }, palette: FLOOR_A, seed: 3,
    torches: [{ x: -11.35, z: -7.35 }, { x: 11.35, z: -7.35 }, { x: 11.35, z: 7.1 }],
    pillars: [{ x: -7.6, z: -3.4 }, { x: 7.4, z: -5.2, broken: true }],
    banners: [{ x: 3.6, z: -8.52, color: 0xb52b3d }, { x: 8.6, z: -8.52, color: 0xb52b3d }],
    crates: [{ x: -5.0, z: 6.3 }, { x: 5.1, z: 6.3 }],
    barrels: [{ x: 7.0, z: 6.0 }],
    chest: null,
    enemies: [
      { type: 'slime', x: -4.2, z: -3.2 }, { type: 'slime', x: 4.2, z: -1.6 },
      { type: 'slime', x: 0.4, z: -5.6 },
    ],
  },
  {
    id: 1, name: 'Hall of Bones', numeral: 'II', x1: 23, x2: 49, z1: -10, z2: 10,
    spawn: { x: 32, z: 0 }, palette: FLOOR_A, seed: 7,
    torches: [{ x: 25, z: -8.2 }, { x: 47, z: -8.2 }, { x: 25, z: 8.2 }, { x: 47, z: 8.2 }],
    pillars: [{ x: 29.5, z: -5.8 }, { x: 42.5, z: -5.8 }, { x: 29.5, z: 5.8 }, { x: 42.5, z: 5.8 }],
    banners: [{ x: 43.5, z: -9.5, color: 0x9a2739 }, { x: 30.5, z: -9.5, color: 0x9a2739 }],
    crates: [{ x: 26.8, z: 7.3 }, { x: 28.3, z: 6.8 }, { x: 27.3, z: 5.8 }],
    barrels: [{ x: 26.4, z: -8.2 }],
    chest: { id: 1, x: 44.6, z: 8.65, loot: { gold: 16, gear: 'uncommon' } },
    enemies: [
      { type: 'skeleton', x: 37.8, z: -3.5 }, { type: 'skeleton', x: 44.2, z: 2.8 },
      { type: 'skeleton', x: 33, z: 4.5 }, { type: 'slime', x: 45.2, z: -5.2 },
      { type: 'slime', x: 41.5, z: 7.2 },
    ],
  },
  {
    id: 2, name: 'The Ossuary', numeral: 'III', x1: 24, x2: 48, z1: -44, z2: -20,
    spawn: { x: 36, z: -27 }, palette: FLOOR_B, seed: 11,
    torches: [{ x: 26, z: -42.2 }, { x: 46, z: -42.2 }, { x: 26, z: -22.2 }, { x: 46, z: -22.2 }],
    pillars: [{ x: 28.5, z: -38.5 }, { x: 28.5, z: -25.5 }, { x: 43.5, z: -38.5 }, { x: 43.5, z: -25.5 }],
    banners: [{ x: 35.4, z: -43.45, color: 0x5b3b8c }, { x: 40.4, z: -43.45, color: 0x5b3b8c }],
    crates: [{ x: 27.1, z: -21.6 }, { x: 28.4, z: -21.9 }, { x: 45.4, z: -38.6 }],
    barrels: [{ x: 45.4, z: -23.2 }],
    chest: { id: 2, x: 44.2, z: -42.0, loot: { gold: 22, gear: 'rare' } },
    enemies: [
      { type: 'skeleton', x: 42, z: -36 }, { type: 'skeleton', x: 40.2, z: -27.2 },
      { type: 'skeleton', x: 30, z: -40 }, { type: 'bat', x: 32, z: -27.2 },
      { type: 'bat', x: 40, z: -41 }, { type: 'bat', x: 30.5, z: -29.8 },
    ],
  },
  {
    id: 3, name: 'Crystal Hollow', numeral: 'IV', x1: -22, x2: 8, z1: -43, z2: -21,
    spawn: { x: -2, z: -32 }, palette: FLOOR_CRYSTAL, seed: 17,
    torches: [{ x: -19.5, z: -40.9 }, { x: 3.1, z: -40.9 }, { x: -19.5, z: -23.2 }],
    pillars: [{ x: -17.2, z: -37.8 }, { x: -17.2, z: -26.2 }, { x: 3.6, z: -38.2, broken: true }],
    crystals: [
      { x: -21.0, z: -39.3, scale: 0.9 }, { x: 5.7, z: -41.5, scale: 0.85 },
      { x: -20.4, z: -34.8, scale: 0.7 }, { x: -19.8, z: -29.8, scale: 0.5 },
    ],
    banners: [{ x: -14, z: -42.48, color: 0x3d7a8c }, { x: -8, z: -42.48, color: 0x6a3c99 }, { x: -2, z: -42.48, color: 0x3d7a8c }],
    crates: [{ x: -6.2, z: -39.8 }, { x: -4.9, z: -39.0 }, { x: 5.5, z: -34.6 }],
    barrels: [{ x: -19.3, z: -25.4 }],
    chest: null,
    enemies: [
      { type: 'slime', x: -14, z: -36 }, { type: 'slime', x: -3, z: -38.4 },
      { type: 'skeleton', x: 1, z: -26.5 }, { type: 'bat', x: -12, z: -25.4 },
      { type: 'bat', x: -3, z: -28.2 }, { type: 'bat', x: -16, z: -31.2 },
    ],
  },
  {
    id: 4, name: 'The Ember Forge', numeral: 'VII', x1: 22, x2: 50, z1: 18, z2: 38,
    spawn: { x: 30, z: 28 }, palette: FLOOR_FORGE, seed: 23,
    torches: [{ x: 24, z: 20.1 }, { x: 24, z: 35.7 }, { x: 48.3, z: 35.7 }, { x: 48.3, z: 29.2 }],
    pillars: [{ x: 28.5, z: 24.3 }, { x: 28.5, z: 33.6 }, { x: 47, z: 35.2 }],
    forge: { x: 42.2, z: 29.5 },
    banners: [{ x: 28.2, z: 18.52, color: 0xa63a25 }, { x: 44.2, z: 18.52, color: 0xa63a25 }],
    crates: [{ x: 26.3, z: 20.7 }, { x: 27.5, z: 21.3 }, { x: 26.5, z: 22.2 }, { x: 46, z: 32.4 }],
    barrels: [{ x: 45.2, z: 25.2 }, { x: 46.4, z: 25.6 }],
    chest: { id: 4, x: 46.5, z: 20.2, loot: { gold: 28, gear: 'rare' } },
    enemies: [
      { type: 'skeleton', x: 41, z: 23.4 }, { type: 'skeleton', x: 42, z: 35.2 },
      { type: 'skeleton', x: 31, z: 35 }, { type: 'slime', x: 37.4, z: 31.8 },
      { type: 'slime', x: 37, z: 26.8 }, { type: 'bat', x: 30.5, z: 21.2 },
    ],
  },
  {
    id: 5, name: 'Throne of Ash', numeral: 'VIII', x1: -18, x2: 2, z1: 19, z2: 37,
    spawn: { x: -8, z: 32 }, palette: FLOOR_ASH, seed: 31,
    torches: [{ x: -16.2, z: 22.9 }, { x: -16.2, z: 35.2 }, { x: -0.5, z: 35.2 }, { x: -0.5, z: 21.1 }],
    pillars: [{ x: -15, z: 34.2, broken: true }, { x: -15.4, z: 21.4 }],
    banners: [{ x: -11.2, z: 19.52, color: 0x5a2a80 }, { x: -1.2, z: 19.52, color: 0x8a6a1e }, { x: -7.8, z: 19.52, color: 0x5a2a80 }],
    crates: [{ x: -15.8, z: 32.9 }, { x: -15.8, z: 31.5 }],
    barrels: [{ x: -15.6, z: 27.5 }],
    chest: null,
    enemies: [
      { type: 'boss', x: -8, z: 26.6, name: 'The Hollow King' },
      { type: 'bat', x: -13.6, z: 31.2 }, { type: 'bat', x: 0.2, z: 33.2 },
      { type: 'skeleton', x: -14.2, z: 24.6 }, { type: 'skeleton', x: 0.2, z: 23.4 },
    ],
  },
  // ---- Rooms added after the original six. Ids 6 and 7 sit between Crystal Hollow and the throne.
  {
    id: 6, name: 'The Pale Cloister', numeral: 'V', x1: -24, x2: -13, z1: -18, z2: -1,
    spawn: { x: -19.5, z: -15.4 }, palette: FLOOR_CLOISTER, seed: 37,
    torches: [{ x: -22.6, z: -15.2 }, { x: -14.6, z: -15.2 }, { x: -22.6, z: -3.8 }, { x: -14.6, z: -3.8 }],
    pillars: [{ x: -21.4, z: -12.2 }, { x: -15.6, z: -9.0 }, { x: -21.4, z: -6.0, broken: true }],
    banners: [{ x: -23.3, z: -17.48, color: 0xd9962e }, { x: -14.2, z: -17.48, color: 0x3d7a8c }],
    crates: [{ x: -23.0, z: -17.1 }, { x: -14.1, z: -2.1 }],
    barrels: [{ x: -23.1, z: -9.2 }, { x: -23.1, z: -10.3 }],
    chest: null,
    enemies: [
      { type: 'brute', x: -17.6, z: -12.6 },
      { type: 'caster', x: -17.8, z: -4.8 }, { type: 'caster', x: -22.0, z: -7.6 },
      { type: 'imp', x: -20.0, z: -7.2 }, { type: 'imp', x: -16.4, z: -6.6 },
      { type: 'imp', x: -21.0, z: -3.4 }, { type: 'imp', x: -15.4, z: -13.0 },
    ],
  },
  {
    id: 7, name: "The Warden's Crypt", numeral: 'VI', x1: -24, x2: -13, z1: 3, z2: 16,
    spawn: { x: -18.2, z: 6.2 }, palette: FLOOR_CRYPT, seed: 41,
    torches: [{ x: -22.7, z: 5.6 }, { x: -22.7, z: 12.2 }, { x: -14.6, z: 13.2 }, { x: -14.6, z: 6.9 }],
    pillars: [{ x: -21.4, z: 7.5 }, { x: -15.6, z: 11.5 }],
    banners: [{ x: -22.3, z: 3.52, color: 0x2fa9a0 }, { x: -14.3, z: 3.52, color: 0x9a6a1e }],
    crates: [{ x: -22.9, z: 15.0 }],
    barrels: [{ x: -23.1, z: 3.9 }],
    chest: { id: 5, x: -14.3, z: 4.2, loot: { gold: 34, gear: 'epic' } },
    enemies: [
      { type: 'warden', x: -18.5, z: 10.6, name: 'The Bone Warden' },
      { type: 'caster', x: -21.0, z: 12.4 }, { type: 'caster', x: -14.5, z: 9.6 },
      { type: 'imp', x: -19.6, z: 5.2 }, { type: 'imp', x: -16.8, z: 13.6 },
    ],
  },
];

export const CORRIDORS = [
  { id: 'c0', x1: 13, x2: 23, z1: -3, z2: 3 },
  { id: 'c1', x1: 33, x2: 39, z1: -20, z2: -10 },
  { id: 'c2', x1: 8, x2: 24, z1: -35, z2: -29 },
  { id: 'c3', x1: -11, x2: -5, z1: -21, z2: -9 },
  { id: 'c4', x1: 33, x2: 39, z1: 10, z2: 18 },
  { id: 'c5', x1: 2, x2: 22, z1: 25, z2: 31 },
  { id: 'c6', x1: -11, x2: -5, z1: 9, z2: 19 },
  // New route: Crystal Hollow -> The Pale Cloister -> The Warden's Crypt -> Throne of Ash.
  { id: 'c7', x1: -22, x2: -17, z1: -21, z2: -18 },
  { id: 'c8', x1: -20, x2: -16, z1: -1, z2: 3 },
  { id: 'c9', x1: -18, x2: -13, z1: 16, z2: 19 },
];

export const ROOM_COUNT = ROOMS.length;
const WALK_RECTS = [...ROOMS, ...CORRIDORS];

let scene = null;
let staticGroup = null;
let propGroup = null;
let activeColliders = [];
let breakables = [];
let chestState = null;
let dynamicFlames = [];
let flickerLights = [];
let staticFlames = [];
let openedChests = new Set();
let clock = 0;
let initialized = false;

function near(a, b) { return Math.abs(a - b) < 0.01; }

function mergeIntervals(list) {
  const sorted = list.slice().sort((a, b) => a[0] - b[0]);
  const out = [];
  for (const [a, b] of sorted) {
    const last = out[out.length - 1];
    if (last && a <= last[1] + 0.01) last[1] = Math.max(last[1], b);
    else out.push([a, b]);
  }
  return out;
}

/** Openings in a room wall. Corridors touching that wall create the gaps. */
function openingsFor(room, side) {
  const list = [];
  for (const c of CORRIDORS) {
    if (side === 'E' && near(c.x1, room.x2)) {
      const a = Math.max(c.z1, room.z1), b = Math.min(c.z2, room.z2);
      if (b - a > 0.1) list.push([a, b]);
    } else if (side === 'W' && near(c.x2, room.x1)) {
      const a = Math.max(c.z1, room.z1), b = Math.min(c.z2, room.z2);
      if (b - a > 0.1) list.push([a, b]);
    } else if (side === 'N' && near(c.z2, room.z1)) {
      const a = Math.max(c.x1, room.x1), b = Math.min(c.x2, room.x2);
      if (b - a > 0.1) list.push([a, b]);
    } else if (side === 'S' && near(c.z1, room.z2)) {
      const a = Math.max(c.x1, room.x1), b = Math.min(c.x2, room.x2);
      if (b - a > 0.1) list.push([a, b]);
    }
  }
  return mergeIntervals(list);
}

function addWall(group, a, b, fixed, horizontal, low) {
  const length = b - a;
  if (length < 0.05) return;
  const wall = models.makeWallSegment(length, low ? LOW_WALL_HEIGHT : WALL_HEIGHT, low);
  if (horizontal) wall.position.set((a + b) / 2, 0, fixed);
  else { wall.position.set(fixed, 0, (a + b) / 2); wall.rotation.y = Math.PI / 2; }
  group.add(wall);
}

function buildRoomWalls(room) {
  for (const side of ['N', 'S', 'W', 'E']) {
    const horizontal = side === 'N' || side === 'S';
    const low = side === 'S';
    const start = horizontal ? room.x1 : room.z1;
    const end = horizontal ? room.x2 : room.z2;
    const fixed = side === 'N' ? room.z1 : side === 'S' ? room.z2 : side === 'W' ? room.x1 : room.x2;
    const gaps = openingsFor(room, side);
    let cursor = start;
    for (const [a, b] of gaps) {
      addWall(staticGroup, cursor, a, fixed, horizontal, low);
      if (!low) {
        const frame = models.makeDoorFrame(b - a, 3.25);
        if (horizontal) frame.position.set((a + b) / 2, 0, fixed);
        else { frame.position.set(fixed, 0, (a + b) / 2); frame.rotation.y = Math.PI / 2; }
        staticGroup.add(frame);
      }
      cursor = b;
    }
    addWall(staticGroup, cursor, end, fixed, horizontal, low);
  }
}

function buildCorridor(corridor, index) {
  const w = corridor.x2 - corridor.x1;
  const d = corridor.z2 - corridor.z1;
  const cx = (corridor.x1 + corridor.x2) / 2;
  const cz = (corridor.z1 + corridor.z2) / 2;
  const floor = models.makeFloor(w, d, FLOOR_CORRIDOR, 50 + index);
  floor.position.set(cx, 0.02, cz);
  staticGroup.add(floor);
  const horizontal = w >= d;
  if (horizontal) {
    addWall(staticGroup, corridor.x1, corridor.x2, corridor.z1, true, false);
    addWall(staticGroup, corridor.x1, corridor.x2, corridor.z2, true, true);
  } else {
    addWall(staticGroup, corridor.z1, corridor.z2, corridor.x1, false, false);
    addWall(staticGroup, corridor.z1, corridor.z2, corridor.x2, false, false);
  }
  // A standing brazier at the side gives the passage some warmth.
  const torch = models.makeTorch();
  if (horizontal) torch.position.set(cx, 0, corridor.z1 + 0.42);
  else torch.position.set(corridor.x1 + 0.42, 0, cz);
  staticGroup.add(torch);
  if (torch.userData.flame) staticFlames.push({ flame: torch.userData.flame, phase: index * 1.7 });
}

/** Build all rooms, corridors, walls and floors. Call once after the scene exists. */
export function initWorld(sceneArg) {
  if (staticGroup) scene.remove(staticGroup);
  if (propGroup) scene.remove(propGroup);
  scene = sceneArg;
  staticGroup = new THREE.Group();
  staticGroup.name = 'dungeon-static';
  scene.add(staticGroup);
  staticFlames = [];
  openedChests = new Set();
  activeColliders = [];
  breakables = [];
  dynamicFlames = [];
  flickerLights = [];
  chestState = null;

  // A dim flagstone plane under everything. Rooms become a diorama instead of floating in a void.
  const outer = models.makeFloor(150, 150, [0x0b101c, 0x0e1422, 0x121b2d, 0x080b12], 77);
  outer.position.set(14, -0.08, -3);
  staticGroup.add(outer);

  for (const room of ROOMS) {
    const w = room.x2 - room.x1;
    const d = room.z2 - room.z1;
    const floor = models.makeFloor(w, d, room.palette, room.seed);
    floor.position.set((room.x1 + room.x2) / 2, 0.02, (room.z1 + room.z2) / 2);
    staticGroup.add(floor);
    buildRoomWalls(room);
  }
  CORRIDORS.forEach(buildCorridor);
  initialized = true;
}

function makeCollider(x, z, r, kind, extra = {}) {
  return { type: 'circle', x, z, r, kind, active: true, ...extra };
}

function applyChestVisuals(state) {
  if (!state) return;
  const ud = state.root.userData;
  const open = state.lidT > 0.05;
  ud.glow.visible = open;
  ud.coins.visible = open;
  const eased = 1 - Math.pow(1 - state.lidT, 3);
  ud.lid.rotation.x = -1.95 * eased;
}

function updateChestState() {
  if (!chestState) return;
  const target = chestState.opened ? 1 : 0;
  if (chestState.lidT < target) chestState.lidT = Math.min(1, chestState.lidT + 0.055);
  applyChestVisuals(chestState);
}

/** Rebuild the props for room n and return its data. */
/** Turn any saved room value into an existing room index. Unknown ids fall back to ROOMS[0]. */
export function resolveRoom(n) {
  const id = Number(n);
  if (!Number.isFinite(id)) return 0;
  const i = Math.round(id);
  return i >= 0 && i < ROOMS.length ? i : 0;
}

export function loadRoom(n) {
  if (!initialized) return ROOMS[0];
  const def = ROOMS[resolveRoom(n)];
  if (propGroup) scene.remove(propGroup);
  propGroup = new THREE.Group();
  propGroup.name = `room-${def.id}-props`;
  scene.add(propGroup);
  activeColliders = [];
  breakables = [];
  dynamicFlames = [];
  flickerLights = [];
  chestState = null;

  for (const p of def.pillars || []) {
    const root = models.makePillar(!!p.broken);
    root.position.set(p.x, 0, p.z);
    root.rotation.y = (p.x * 1.37 + p.z * 0.73) % 1.2;
    propGroup.add(root);
    activeColliders.push(makeCollider(p.x, p.z, p.broken ? 0.82 : 0.74, 'pillar'));
  }

  for (const t of def.torches || []) {
    const root = models.makeTorch();
    root.position.set(t.x, 0, t.z);
    const light = new THREE.PointLight(0xff8a3c, 16, 9.5, 2);
    light.position.y = 2.35;
    root.add(light);
    propGroup.add(root);
    activeColliders.push(makeCollider(t.x, t.z, 0.42, 'torch'));
    const phase = Math.random() * 6.28;
    dynamicFlames.push({ flame: root.userData.flame, phase });
    flickerLights.push({ light, base: 16, phase });
  }

  for (const b of def.banners || []) {
    const root = models.makeBanner(b.color, b.trim ?? models.COLORS.gold);
    root.position.set(b.x, 3.42, b.z);
    propGroup.add(root);
  }

  for (const c of def.crystals || []) {
    const root = models.makeCrystalCluster(c.scale || 1, c.color ?? 0xb062ff);
    root.position.set(c.x, 0, c.z);
    propGroup.add(root);
    activeColliders.push(makeCollider(c.x, c.z, root.userData.colliderRadius || 0.8 * (c.scale || 1), 'crystal'));
  }

  if (def.forge) {
    const root = models.makeForge();
    root.position.set(def.forge.x, 0, def.forge.z);
    root.rotation.y = def.forge.rot || 0;
    const light = new THREE.PointLight(0xff7a2a, 24, 12, 2);
    light.position.set(0.3, 1.7, 1.15);
    root.add(light);
    propGroup.add(root);
    activeColliders.push(makeCollider(def.forge.x, def.forge.z, 1.85, 'forge'));
    flickerLights.push({ light, base: 24, phase: 1.9 });
  }

  for (const r of def.rubble || []) {
    const root = models.makeRubble(r.seed || 1);
    root.position.set(r.x, 0, r.z);
    propGroup.add(root);
  }

  const addBreakable = (entry, kind) => {
    const root = kind === 'crate' ? models.makeCrate() : models.makeBarrel();
    root.position.set(entry.x, 0, entry.z);
    root.rotation.y = ((entry.x * 0.7 + entry.z * 1.3) % 0.6) - 0.3;
    propGroup.add(root);
    const radius = kind === 'crate' ? 0.62 : 0.52;
    const collider = makeCollider(entry.x, entry.z, radius, 'breakable');
    const record = { kind, root, x: entry.x, z: entry.z, radius, hp: kind === 'crate' ? 2 : 1, alive: true, wobble: 0, collider };
    collider.breakable = record;
    activeColliders.push(collider);
    breakables.push(record);
  };
  for (const c of def.crates || []) addBreakable(c, 'crate');
  for (const b of def.barrels || []) addBreakable(b, 'barrel');

  if (def.chest) {
    const root = models.makeChest();
    root.position.set(def.chest.x, 0, def.chest.z);
    root.rotation.y = def.chest.rot || 0;
    propGroup.add(root);
    activeColliders.push(makeCollider(def.chest.x, def.chest.z, 0.86, 'chest'));
    chestState = {
      def: def.chest, root, x: def.chest.x, z: def.chest.z,
      opened: openedChests.has(def.chest.id), lidT: openedChests.has(def.chest.id) ? 1 : 0,
    };
    applyChestVisuals(chestState);
  }

  return def;
}

export function getRoom(n) { return ROOMS[resolveRoom(n)]; }
export function getActiveColliders() { return activeColliders; }
export function getBreakables() { return breakables; }

export function syncOpenedChests(ids = []) {
  openedChests = new Set(ids.map(Number));
}

export function getOpenedChests() {
  return [...openedChests];
}

/** Open the current room's chest when the hero gets close. Returns loot info once. */
export function checkChest(pos) {
  if (!chestState || chestState.opened) return null;
  const dx = pos.x - chestState.x, dz = pos.z - chestState.z;
  if (dx * dx + dz * dz > 2.25 * 2.25) return null;
  chestState.opened = true;
  openedChests.add(chestState.def.id);
  return { id: chestState.def.id, x: chestState.x, z: chestState.z, loot: chestState.def.loot };
}

/** One entry per second: only the nearest enemy is needed for auto-aim. */
export function findNearestBreakable(origin, maxDist) {
  let best = null;
  let bestD = maxDist * maxDist;
  for (const b of breakables) {
    if (!b.alive) continue;
    const dx = b.x - origin.x, dz = b.z - origin.z;
    const d = dx * dx + dz * dz;
    if (d < bestD) { bestD = d; best = b; }
  }
  return best;
}

/**
 * Run a melee sweep against crates and barrels.
 * Returns [{ kind: 'hit'|'smash', propType: 'crate'|'barrel', x, z }].
 */
export function damageProps(origin, dirX, dirZ, range, arcCos, heavy = false) {
  const events = [];
  for (const b of breakables) {
    if (!b.alive) continue;
    const dx = b.x - origin.x, dz = b.z - origin.z;
    const dist = Math.hypot(dx, dz);
    if (dist > range + b.radius) continue;
    if (dist > b.radius + 0.85) {
      const dot = (dx * dirX + dz * dirZ) / Math.max(0.001, dist);
      if (dot < arcCos) continue;
    }
    b.hp -= heavy ? 2 : 1;
    b.wobble = 0.24;
    if (b.hp <= 0) {
      b.alive = false;
      b.collider.active = false;
      b.root.visible = false;
      events.push({ kind: 'smash', propType: b.kind, x: b.x, z: b.z });
    } else {
      events.push({ kind: 'hit', propType: b.kind, x: b.x, z: b.z });
    }
  }
  return events;
}

export function pointInWalk(x, z) {
  for (let i = 0; i < WALK_RECTS.length; i++) {
    const r = WALK_RECTS[i];
    if (x >= r.x1 - 0.001 && x <= r.x2 + 0.001 && z >= r.z1 - 0.001 && z <= r.z2 + 0.001) return true;
  }
  return false;
}

/** True when a circle of radius r at (x,z) fits in the walkable union. */
export function isWalkable(x, z, r = 0.5) {
  if (!pointInWalk(x, z)) return false;
  const d = r * 0.95;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    if (!pointInWalk(x + Math.cos(a) * d, z + Math.sin(a) * d)) return false;
  }
  return true;
}

function blockedByCollider(x, z, r, colliders) {
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (c.active === false) continue;
    const dx = x - c.x, dz = z - c.z;
    const rr = r + c.r;
    if (dx * dx + dz * dz < rr * rr) return true;
  }
  return false;
}

export function canStand(x, z, r, colliders = activeColliders) {
  return isWalkable(x, z, r) && !blockedByCollider(x, z, r, colliders);
}

/** Slide a hero circle through the dungeon. Returns true when it moved. */
export function moveCircle(pos, dx, dz, radius, colliders = activeColliders) {
  const ox = pos.x, oz = pos.z;
  if (dx === 0 && dz === 0) return false;
  const nx = ox + dx, nz = oz + dz;
  if (canStand(nx, nz, radius, colliders)) { pos.x = nx; pos.z = nz; return true; }
  if (Math.abs(dx) > 0.0001 && canStand(nx, oz, radius, colliders)) { pos.x = nx; return true; }
  if (Math.abs(dz) > 0.0001 && canStand(ox, nz, radius, colliders)) { pos.z = nz; return true; }
  return false;
}

/** Move an enemy, clamped to its own room rectangle. */
export function moveInRoom(pos, dx, dz, radius, room, colliders = activeColliders) {
  const limit = radius + 0.08;
  const canGo = (x, z) => (
    x >= room.x1 + limit && x <= room.x2 - limit &&
    z >= room.z1 + limit && z <= room.z2 - limit &&
    !blockedByCollider(x, z, radius, colliders)
  );
  const ox = pos.x, oz = pos.z;
  const nx = ox + dx, nz = oz + dz;
  if (canGo(nx, nz)) { pos.x = nx; pos.z = nz; return true; }
  if (Math.abs(dx) > 0.0001 && canGo(nx, oz)) { pos.x = nx; return true; }
  if (Math.abs(dz) > 0.0001 && canGo(ox, nz)) { pos.z = nz; return true; }
  return false;
}

export function roomAt(x, z) {
  for (const r of ROOMS) {
    if (x >= r.x1 && x <= r.x2 && z >= r.z1 && z <= r.z2) return r.id;
  }
  return -1;
}

/** Animate flames, torches, chest lids and crate wobble. */
export function update(dt) {
  clock += dt;
  for (const f of staticFlames) {
    const s = Math.sin(clock * 9 + f.phase);
    f.flame.scale.set(1 + s * 0.06, 1 + s * 0.14, 1 + s * 0.06);
    f.flame.rotation.y = clock * 0.7 + f.phase;
  }
  for (const f of dynamicFlames) {
    const s = Math.sin(clock * 9 + f.phase) + Math.sin(clock * 17.3 + f.phase * 2.1) * 0.45;
    f.flame.scale.set(1 + s * 0.06, 1 + s * 0.13, 1 + s * 0.06);
    f.flame.rotation.y = clock * 0.8 + f.phase;
  }
  for (const l of flickerLights) {
    l.light.intensity = l.base * (0.87 + 0.1 * Math.sin(clock * 11 + l.phase) + 0.05 * Math.sin(clock * 22 + l.phase * 1.7));
  }
  updateChestState();
  for (const b of breakables) {
    if (b.wobble > 0.001) {
      b.wobble = Math.max(0, b.wobble - dt * 1.25);
      b.root.rotation.z = Math.sin(clock * 42) * b.wobble * 0.45;
      b.root.rotation.x = Math.cos(clock * 38) * b.wobble * 0.3;
    } else if (b.root.rotation.z !== 0) {
      b.root.rotation.z = 0;
      b.root.rotation.x = 0;
    }
  }
}
