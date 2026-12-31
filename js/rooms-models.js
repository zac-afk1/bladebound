// Bladebound room art: builds rooms and corridors from the GLB pieces in assets/dungeon/.
// The code-built room from models.js is shown first and stays if a model fails.
// Only the current room and its neighbours are kept loaded; everything else is disposed.
// Every room keeps the walkable rectangle, colliders and prop positions from world.js.

import * as THREE from './vendor/three.module.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as models from './models.js';
import { loadGLB, cloneGLB, disposeGLB } from './glb.js';

const K = './assets/dungeon/kaykit/';
const PH = './assets/dungeon/polyhaven/';

// Every model file the room art can load.
const URLS = {
  floor_tile_large: K + 'floor_tile_large.glb',
  floor_tile_small_broken_A: K + 'floor_tile_small_broken_A.glb',
  floor_tile_large_rocks: K + 'floor_tile_large_rocks.glb',
  floor_tile_big_grate: K + 'floor_tile_big_grate.glb',
  wall: K + 'wall.glb',
  wall_cracked: K + 'wall_cracked.glb',
  wall_broken: K + 'wall_broken.glb',
  wall_pillar: K + 'wall_pillar.glb',
  wall_archedwindow_open: K + 'wall_archedwindow_open.glb',
  wall_corner: K + 'wall_corner.glb',
  barrier: K + 'barrier.glb',
  column: K + 'column.glb',
  pillar: K + 'pillar.glb',
  rubble_large: K + 'rubble_large.glb',
  rubble_half: K + 'rubble_half.glb',
  torch_lit: K + 'torch_lit.glb',
  torch_mounted: K + 'torch_mounted.glb',
  box_large: K + 'box_large.glb',
  box_small: K + 'box_small.glb',
  barrel_small: K + 'barrel_small.glb',
  chest: K + 'chest.glb',
  coin_stack_small: K + 'coin_stack_small.glb',
  candle_lit: K + 'candle_lit.glb',
  candle_triple: K + 'candle_triple.glb',
  shelf_small_candles: K + 'shelf_small_candles.glb',
  sword_shield: K + 'sword_shield.glb',
  sword_shield_broken: K + 'sword_shield_broken.glb',
  trunk_large_A: K + 'trunk_large_A.glb',
  banner_red: K + 'banner_red.glb',
  banner_blue: K + 'banner_blue.glb',
  banner_green: K + 'banner_green.glb',
  banner_yellow: K + 'banner_yellow.glb',
  banner_patternA_red: K + 'banner_patternA_red.glb',
  banner_patternB_red: K + 'banner_patternB_red.glb',
  banner_shield_red: K + 'banner_shield_red.glb',
  banner_triple_red: K + 'banner_triple_red.glb',
  banner_thin_red: K + 'banner_thin_red.glb',
  crystals: './assets/dungeon/crystals/crystals.glb',
  ph_firepit: PH + 'stone_fire_pit/stone_fire_pit.gltf',
  ph_statue: PH + 'gothic_statue/gothic_statue.gltf',
  ph_urn: PH + 'ceramic_vase_01/ceramic_vase_01.gltf',
};

// Small props that never cast shadows (phone budget). Walls, corners, pillars and statues do.
const CAST_KEYS = new Set([
  'wall', 'wall_cracked', 'wall_broken', 'wall_pillar', 'wall_archedwindow_open',
  'wall_corner', 'barrier', 'column', 'pillar', 'rubble_large', 'rubble_half',
  'ph_statue', 'trunk_large_A',
]);

const CRYSTAL_PICKS = [
  { name: 'crystal_2', s: 0.30 }, { name: 'crystal_23', s: 0.42 },
  { name: 'crystal_3', s: 0.45 }, { name: 'crystal_4', s: 0.26 },
  { name: 'crystal_21', s: 0.38 }, { name: 'crystal_18', s: 0.36 },
];

const CORRIDOR_PALETTE = [0x222c3b, 0x2a3546, 0x334459, 0x18202c];

// Room looks. Each room uses the same kit with its own floor mix, wall mix, banners and decor.
// side: N/S/W/E wall, t: 0..1 along that wall, off: metres inward from the room rectangle.
// y: height above the floor. s: scale.
const FLOOR_LARGE = 'floor_tile_large';

const THEMES = {
  0: {
    floor: { broken: 0.07, rocks: 0.05 },
    walls: ['wall', 'wall', 'wall', 'wall_cracked'],
    banners: ['banner_red', 'banner_shield_red'],
    decor: [
      { k: 'candle_triple', side: 'N', t: 0.24, off: 0.62, s: 1.25 },
      { k: 'sword_shield_broken', side: 'N', t: 0.70, off: 0.42, y: 1.6, s: 1.0 },
      { k: 'sword_shield', side: 'W', t: 0.66, off: 0.42, y: 2.1, s: 0.85 },
      { k: 'shelf_small_candles', side: 'W', t: 0.42, off: 0.32, y: 1.45 },
      { k: 'candle_lit', side: 'S', t: 0.83, off: 0.58, s: 1.25 },
    ],
  },
  1: {
    floor: { broken: 0.08, rocks: 0.05 },
    walls: ['wall', 'wall', 'wall_cracked', 'wall'],
    banners: ['banner_patternA_red', 'banner_patternB_red'],
    decor: [
      { k: 'shelf_small_candles', side: 'N', t: 0.24, off: 0.32, y: 1.45 },
      { k: 'candle_lit', side: 'N', t: 0.78, off: 0.6, s: 1.25 },
      { k: 'sword_shield_broken', side: 'N', t: 0.52, off: 0.42, y: 1.6 },
      { k: 'trunk_large_A', side: 'E', t: 0.3, off: 1.05 },
      { k: 'candle_triple', side: 'E', t: 0.78, off: 0.62, s: 1.25 },
      { k: 'sword_shield', side: 'W', t: 0.68, off: 0.42, y: 2.1, s: 0.85 },
      { k: 'candle_lit', side: 'S', t: 0.22, off: 0.6, s: 1.25 },
      { k: 'shelf_small_candles', side: 'S', t: 0.8, off: 0.32, y: 1.45 },
    ],
  },
  2: {
    floor: { broken: 0.12, rocks: 0.06 },
    walls: ['wall_cracked', 'wall_broken', 'wall', 'wall_cracked'],
    banners: ['banner_triple_red', 'banner_thin_red'],
    decor: [
      { k: 'ph_urn', side: 'N', t: 0.27, off: 0.95, s: 2.1 },
      { k: 'ph_urn', side: 'E', t: 0.3, off: 0.95, s: 2.3 },
      { k: 'shelf_small_candles', side: 'N', t: 0.52, off: 0.32, y: 1.45 },
      { k: 'candle_triple', side: 'N', t: 0.36, off: 0.62, s: 1.2 },
      { k: 'candle_triple', side: 'N', t: 0.66, off: 0.62, s: 1.2 },
      { k: 'sword_shield_broken', side: 'W', t: 0.2, off: 0.42, y: 1.6 },
      { k: 'trunk_large_A', side: 'E', t: 0.78, off: 1.05 },
      { k: 'candle_lit', side: 'S', t: 0.2, off: 0.6, s: 1.25 },
      { k: 'rubble_half', side: 'S', t: 0.8, off: 1.4, s: 0.55, ry: 0.35 },
    ],
  },
  3: {
    floor: { broken: 0.1, rocks: 0.28 },
    walls: ['wall', 'wall_cracked', 'wall_cracked', 'wall'],
    banners: ['banner_blue', 'banner_blue', 'banner_blue'],
    decor: [
      { k: 'crystals', pick: 'crystal_22', side: 'N', t: 0.18, off: 1.25, s: 0.15 },
      { k: 'crystals', pick: 'crystal_16', side: 'N', t: 0.82, off: 1.2, s: 0.16 },
      { k: 'crystals', pick: 'crystal_20', side: 'W', t: 0.25, off: 1.1, s: 0.13 },
      { k: 'crystals', pick: 'crystal_13', side: 'W', t: 0.72, off: 1.2, s: 0.2 },
      { k: 'crystals', pick: 'crystal_8', side: 'E', t: 0.16, off: 1.1, s: 0.2 },
      { k: 'crystals', pick: 'crystal_9', side: 'E', t: 0.84, off: 1.2, s: 0.2 },
      { k: 'ph_urn', side: 'S', t: 0.86, off: 0.95, s: 2.0 },
      { k: 'candle_lit', side: 'S', t: 0.7, off: 0.6, s: 1.25 },
    ],
  },
  4: {
    floor: { broken: 0.1, rocks: 0.08, grate: [[1, 1]] },
    walls: ['wall_cracked', 'wall', 'wall_broken', 'wall'],
    banners: ['banner_red', 'banner_yellow'],
    decor: [
      { k: 'rubble_half', side: 'N', t: 0.2, off: 1.4, s: 0.6, ry: 0.2 },
      { k: 'rubble_half', side: 'N', t: 0.8, off: 1.4, s: 0.5, ry: -0.4 },
      { k: 'torch_mounted', side: 'N', t: 0.28, off: 0.36, y: 2.2, s: 1.35 },
      { k: 'torch_mounted', side: 'N', t: 0.72, off: 0.36, y: 2.2, s: 1.35 },
      { k: 'sword_shield_broken', side: 'W', t: 0.84, off: 0.42, y: 1.6 },
      { k: 'trunk_large_A', side: 'E', t: 0.5, off: 1.05 },
      { k: 'torch_lit', side: 'S', t: 0.3, off: 0.72, s: 1.7 },
      { k: 'torch_lit', side: 'S', t: 0.7, off: 0.72, s: 1.7 },
    ],
  },
  5: {
    floor: { broken: 0.08, rocks: 0.04 },
    walls: ['wall_pillar', 'wall', 'wall_pillar', 'wall_cracked'],
    banners: ['banner_triple_red', 'banner_shield_red', 'banner_patternA_red'],
    decor: [
      { k: 'ph_statue', side: 'E', t: 0.2, off: 1.2, s: 1.85 },
      { k: 'torch_lit', side: 'N', t: 0.73, off: 0.72, s: 1.9 },
      { k: 'torch_lit', side: 'N', t: 0.95, off: 0.72, s: 1.9 },
      { k: 'sword_shield', side: 'W', t: 0.3, off: 0.42, y: 2.1, s: 0.9 },
      { k: 'sword_shield', side: 'W', t: 0.72, off: 0.42, y: 2.1, s: 0.9 },
      { k: 'candle_triple', side: 'W', t: 0.5, off: 0.62, s: 1.2 },
      { k: 'candle_lit', side: 'S', t: 0.15, off: 0.6, s: 1.25 },
      { k: 'candle_lit', side: 'S', t: 0.85, off: 0.6, s: 1.25 },
      { k: 'trunk_large_A', side: 'E', t: 0.85, off: 1.05 },
    ],
  },
  6: {
    floor: { broken: 0.09, rocks: 0.03 },
    walls: ['wall', 'wall_archedwindow_open', 'wall', 'wall_cracked'],
    banners: ['banner_yellow', 'banner_green'],
    decor: [
      { k: 'shelf_small_candles', side: 'W', t: 0.3, off: 0.32, y: 1.45 },
      { k: 'shelf_small_candles', side: 'E', t: 0.7, off: 0.32, y: 1.45 },
      { k: 'candle_lit', side: 'W', t: 0.62, off: 0.6, s: 1.25 },
      { k: 'candle_lit', side: 'E', t: 0.25, off: 0.6, s: 1.25 },
      { k: 'candle_triple', side: 'S', t: 0.86, off: 0.62, s: 1.2 },
      { k: 'ph_urn', side: 'W', t: 0.82, off: 0.95, s: 2.0 },
      { k: 'sword_shield', side: 'E', t: 0.5, off: 0.42, y: 2.1, s: 0.85 },
      { k: 'candle_triple', side: 'N', t: 0.86, off: 0.62, s: 1.2 },
    ],
  },
  7: {
    floor: { broken: 0.1, rocks: 0.04, grate: [[0, 0]] },
    walls: ['wall_cracked', 'wall_pillar', 'wall', 'wall'],
    banners: ['banner_blue', 'banner_yellow'],
    decor: [
      { k: 'ph_urn', side: 'E', t: 0.72, off: 0.95, s: 2.1 },
      { k: 'sword_shield_broken', side: 'W', t: 0.55, off: 0.42, y: 1.6 },
      { k: 'candle_triple', side: 'W', t: 0.75, off: 0.62, s: 1.2 },
      { k: 'candle_lit', side: 'E', t: 0.25, off: 0.6, s: 1.25 },
      { k: 'shelf_small_candles', side: 'W', t: 0.2, off: 0.32, y: 1.45 },
      { k: 'sword_shield', side: 'N', t: 0.85, off: 0.42, y: 2.1, s: 0.85 },
    ],
  },
};

const CORRIDOR_THEME = {
  floor: { broken: 0.08, rocks: 0 },
  walls: ['wall', 'wall_cracked', 'wall'],
};

function near(a, b) { return Math.abs(a - b) < 0.01; }
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function rand(seed, n) {
  const x = Math.sin(seed * 12.9898 + n * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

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
function openingsFor(room, side, corridors) {
  const list = [];
  for (const c of corridors) {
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

function runsFor(start, end, gaps) {
  const runs = [];
  let cursor = start;
  for (const [a, b] of gaps) {
    if (a - cursor > 0.4) runs.push([cursor, a]);
    cursor = b;
  }
  if (end - cursor > 0.4) runs.push([cursor, end]);
  return runs;
}

function touches(c, r) {
  if (near(c.x1, r.x2) || near(c.x2, r.x1)) {
    const a = Math.max(c.z1, r.z1), b = Math.min(c.z2, r.z2);
    if (b - a > 0.1) return true;
  }
  if (near(c.z1, r.z2) || near(c.z2, r.z1)) {
    const a = Math.max(c.x1, r.x1), b = Math.min(c.x2, r.x2);
    if (b - a > 0.1) return true;
  }
  return false;
}

function floorTiles(def, theme, seed, add, keys) {
  const w = def.x2 - def.x1, d = def.z2 - def.z1;
  const cols = Math.max(1, Math.ceil(w / 4)), rows = Math.max(1, Math.ceil(d / 4));
  const cw = w / cols, cd = d / rows;
  const broken = theme.floor.broken || 0, rocks = theme.floor.rocks || 0;
  const grates = theme.floor.grate || [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = def.x1 + (c + 0.5) * cw, z = def.z1 + (r + 0.5) * cd;
      let key = FLOOR_LARGE, sx = cw / 4, sz = cd / 4;
      if (grates.some((g) => g[0] === c && g[1] === r)) {
        key = 'floor_tile_big_grate';
      } else {
        const v = rand(seed, c * 13 + r * 7);
        if (v < broken) { key = 'floor_tile_small_broken_A'; sx = cw / 2; sz = cd / 2; }
        else if (v < broken + rocks) { key = 'floor_tile_large_rocks'; }
      }
      add(key, x, -0.03, z, 0, sx, 1, sz);
      keys.add(key);
    }
  }
}

// Wall thickness: the old boxes reached 0.28 m into the walkable rectangle.
// The kit wall is 1 m thick and the barrier is 0.5 m thick, so shift each one outward
// to keep the inner face where the old room had it. The walkable area does not change.
const OLD_INNER = 0.28;

function wallSide(def, side, theme, seed, add, keys, corridors) {
  const horizontal = side === 'N' || side === 'S';
  const low = side === 'S';
  const start = horizontal ? def.x1 : def.z1;
  const end = horizontal ? def.x2 : def.z2;
  const boundary = side === 'N' ? def.z1 : side === 'S' ? def.z2 : side === 'W' ? def.x1 : def.x2;
  const out = (side === 'N' || side === 'W') ? -1 : 1;
  const half = low ? 0.25 : 0.5;
  const fixed = boundary + out * (half - OLD_INNER);
  const gaps = openingsFor(def, side, corridors);
  const runs = runsFor(start, end, gaps);
  let n = 0;
  for (const [a, b] of runs) {
    const count = Math.max(1, Math.ceil((b - a) / 4));
    const seg = (b - a) / count;
    for (let i = 0; i < count; i++, n++) {
      const key = low ? 'barrier' : theme.walls[Math.floor(rand(seed + side.charCodeAt(0), n) * theme.walls.length) % theme.walls.length];
      const center = a + (i + 0.5) * seg;
      if (horizontal) add(key, center, 0, fixed, 0, seg / 4, 1, 1);
      else add(key, fixed, 0, center, Math.PI / 2, seg / 4, 1, 1);
      keys.add(key);
    }
  }
  // Stone jambs on both sides of every doorway gap.
  for (const [a, b] of gaps) {
    for (const edge of [a, b]) {
      if (horizontal) add('column', edge, 0, fixed, 0, 1.1, 2.3, 1.1);
      else add('column', fixed, 0, edge, Math.PI / 2, 1.1, 2.3, 1.1);
    }
    keys.add('column');
  }
}

function shellPlan(def, corridors, isCorridor, index) {
  const theme = isCorridor ? CORRIDOR_THEME : (THEMES[def.id] || THEMES[0]);
  const placements = [];
  const keys = new Set();
  const add = (key, x, y, z, ry = 0, sx = 1, sy = 1, sz = 1, pick = null) => {
    placements.push({ key, x, y, z, ry, sx, sy, sz, pick });
  };
  const seed = isCorridor ? 50 + index : (def.seed || 1);

  floorTiles(def, theme, seed, add, keys);

  if (isCorridor) {
    const w = def.x2 - def.x1, d = def.z2 - def.z1;
    const cx = (def.x1 + def.x2) / 2, cz = (def.z1 + def.z2) / 2;
    const horizontal = w >= d;
    const spanKey = (a, b, fixed, ry, style) => {
      const count = Math.max(1, Math.ceil((b - a) / 4));
      const seg = (b - a) / count;
      for (let i = 0; i < count; i++) {
        const key = style === 'low' ? 'barrier' : theme.walls[i % theme.walls.length];
        const c = a + (i + 0.5) * seg;
        if (ry) add(key, fixed, 0, c, ry, seg / 4, 1, 1);
        else add(key, c, 0, fixed, 0, seg / 4, 1, 1);
        keys.add(key);
      }
    };
    if (horizontal) {
      spanKey(def.x1, def.x2, def.z1 - (0.5 - OLD_INNER), 0, 'full');
      spanKey(def.x1, def.x2, def.z2 + (0.25 - OLD_INNER), 0, 'low');
      add('torch_lit', cx, 0.4 * 2, def.z1 + 0.8, 0, 2, 2, 2);
    } else {
      spanKey(def.z1, def.z2, def.x1 - (0.5 - OLD_INNER), Math.PI / 2, 'full');
      spanKey(def.z1, def.z2, def.x2 + (0.5 - OLD_INNER), Math.PI / 2, 'full');
      add('torch_lit', def.x1 + 0.8, 0.4 * 2, cz, 0, 2, 2, 2);
    }
    keys.add('torch_lit');
    return { theme, placements, keys, propKeys: [] };
  }

  for (const side of ['N', 'S', 'W', 'E']) wallSide(def, side, theme, seed, add, keys, corridors);

  // Corner pieces at the four corners of the wall centre lines.
  const sh = 0.5 - OLD_INNER;
  const corners = [
    [def.x1 - sh, def.z1 - sh, 0], [def.x2 + sh, def.z1 - sh, -Math.PI / 2],
    [def.x2 + sh, def.z2 + sh, Math.PI], [def.x1 - sh, def.z2 + sh, Math.PI / 2],
  ];
  for (const [x, z, ry] of corners) add('wall_corner', x, 0, z, ry);
  keys.add('wall_corner');

  // Banners from the room data, moved onto the wall face.
  const banners = Array.isArray(def.banners) ? def.banners : [];
  for (let i = 0; i < banners.length; i++) {
    const b = banners[i];
    const dW = Math.abs(b.x - def.x1), dE = Math.abs(b.x - def.x2);
    const dN = Math.abs(b.z - def.z1), dS = Math.abs(b.z - def.z2);
    const side = Math.min(dN, dS, dW, dE) === dN ? 'N' : Math.min(dN, dS, dW, dE) === dS ? 'S' : Math.min(dN, dS, dW, dE) === dW ? 'W' : 'E';
    const horizontal = side === 'N' || side === 'S';
    const along = horizontal ? b.x : b.z;
    const start = horizontal ? def.x1 : def.z1, end = horizontal ? def.x2 : def.z2;
    const gaps = openingsFor(def, side, corridors);
    const runs = runsFor(start, end, gaps);
    // Find the nearest run that holds the banner and keep it clear of the corners.
    let run = runs.find((r) => along >= r[0] && along <= r[1]);
    if (!run) {
      run = runs.slice().sort((r1, r2) => Math.abs((r1[0] + r1[1]) / 2 - along) - Math.abs((r2[0] + r2[1]) / 2 - along))[0];
      if (!run) continue;
    }
    const margin = Math.min(0.78, (run[1] - run[0]) / 2);
    const p = clamp(along, run[0] + margin, run[1] - margin);
    const key = theme.banners[i % theme.banners.length];
    let x, z, ry;
    if (side === 'N') { x = p; z = def.z1 + OLD_INNER - 0.40; ry = 0; }
    else if (side === 'S') { x = p; z = def.z2 - OLD_INNER + 0.40; ry = Math.PI; }
    else if (side === 'W') { z = p; x = def.x1 + OLD_INNER - 0.40; ry = Math.PI / 2; }
    else { z = p; x = def.x2 - OLD_INNER + 0.40; ry = -Math.PI / 2; }
    add(key, x, 0, z, ry);
    keys.add(key);
  }

  // Static decor (candles, urns, statue, rubble, wall pieces) from the theme.
  const anchors = [];
  const anchor = (list, r) => { for (const p of list || []) anchors.push({ x: p.x, z: p.z, r }); };
  anchor(def.pillars, 1.2); anchor(def.torches, 1.0); anchor(def.crystals, 1.3);
  anchor(def.crates, 0.9); anchor(def.barrels, 0.9);
  if (def.chest) anchors.push({ x: def.chest.x, z: def.chest.z, r: 1.5 });
  if (def.forge) anchors.push({ x: def.forge.x, z: def.forge.z, r: 2.6 });
  for (const d of theme.decor || []) {
    const horizontal = d.side === 'N' || d.side === 'S';
    const gaps = openingsFor(def, d.side, corridors);
    const x = horizontal ? def.x1 + d.t * (def.x2 - def.x1) : (d.side === 'W' ? def.x1 + d.off : def.x2 - d.off);
    const z = horizontal ? (d.side === 'N' ? def.z1 + d.off : def.z2 - d.off) : def.z1 + d.t * (def.z2 - def.z1);
    const along = horizontal ? x : z;
    if (gaps.some((g) => along > g[0] - 1.0 && along < g[1] + 1.0)) continue;
    // Keep decor clear of gameplay props (torches, pillars, chests, crates, crystals).
    const wallItem = ['sword_shield', 'sword_shield_broken', 'shelf_small_candles', 'torch_mounted', 'banner'].some((w) => d.k.startsWith(w));
    let blocked = false;
    for (const a of anchors) {
      if (Math.hypot(a.x - x, a.z - z) < (wallItem ? 0.45 : a.r + 0.5)) { blocked = true; break; }
    }
    if (blocked) continue;
    const ry = (d.side === 'N' ? 0 : d.side === 'S' ? Math.PI : d.side === 'W' ? Math.PI / 2 : -Math.PI / 2) + (d.ry || 0);
    const s = d.s || 1;
    const y = d.y || 0;
    if (d.k === 'torch_lit') add(d.k, x, 0.4 * s, z, ry, s, s, s);
    else add(d.k, x, y, z, ry, s, s, s, d.pick || null);
    keys.add(d.k);
  }

  return { theme, placements, keys, propKeys: propKeysFor(def) };
}

function propKeysFor(def) {
  const keys = [];
  const add = (k) => { if (k && !keys.includes(k)) keys.push(k); };
  for (const p of def.pillars || []) add(p.broken ? 'rubble_large' : 'pillar');
  for (const t of def.torches || []) add('torch_lit');
  for (const c of def.crystals || []) add('crystals');
  for (const c of def.crates || []) add('box_small');
  for (const b of def.barrels || []) add('barrel_small');
  if (def.chest) { add('chest'); add('coin_stack_small'); }
  if (def.forge) { add('ph_firepit'); add('box_large'); add('barrel_small'); }
  return keys;
}

// ---------------------------------------------------------------- fallback shell (old code-built look)

function addFallbackWall(group, a, b, fixed, horizontal, low) {
  const length = b - a;
  if (length < 0.05) return;
  const wall = models.makeWallSegment(length, low ? 1.08 : 3.8, low);
  if (horizontal) wall.position.set((a + b) / 2, 0, fixed);
  else { wall.position.set(fixed, 0, (a + b) / 2); wall.rotation.y = Math.PI / 2; }
  group.add(wall);
}

function buildFallbackRoom(def, corridors, group) {
  const w = def.x2 - def.x1, d = def.z2 - def.z1;
  const floor = models.makeFloor(w, d, def.palette, def.seed);
  floor.position.set((def.x1 + def.x2) / 2, 0.02, (def.z1 + def.z2) / 2);
  group.add(floor);
  for (const side of ['N', 'S', 'W', 'E']) {
    const horizontal = side === 'N' || side === 'S';
    const low = side === 'S';
    const start = horizontal ? def.x1 : def.z1;
    const end = horizontal ? def.x2 : def.z2;
    const fixed = side === 'N' ? def.z1 : side === 'S' ? def.z2 : side === 'W' ? def.x1 : def.x2;
    const gaps = openingsFor(def, side, corridors);
    let cursor = start;
    for (const [a, b] of gaps) {
      addFallbackWall(group, cursor, a, fixed, horizontal, low);
      if (!low) {
        const frame = models.makeDoorFrame(b - a, 3.25);
        if (horizontal) frame.position.set((a + b) / 2, 0, fixed);
        else { frame.position.set(fixed, 0, (a + b) / 2); frame.rotation.y = Math.PI / 2; }
        group.add(frame);
      }
      cursor = b;
    }
    addFallbackWall(group, cursor, end, fixed, horizontal, low);
  }
  for (const b of def.banners || []) {
    const root = models.makeBanner(b.color, b.trim ?? models.COLORS.gold);
    root.position.set(b.x, 3.42, b.z);
    group.add(root);
  }
}

function buildFallbackCorridor(corridor, index, group) {
  const w = corridor.x2 - corridor.x1, d = corridor.z2 - corridor.z1;
  const cx = (corridor.x1 + corridor.x2) / 2, cz = (corridor.z1 + corridor.z2) / 2;
  const floor = models.makeFloor(w, d, CORRIDOR_PALETTE, 50 + index);
  floor.position.set(cx, 0.02, cz);
  group.add(floor);
  const horizontal = w >= d;
  if (horizontal) {
    addFallbackWall(group, corridor.x1, corridor.x2, corridor.z1, true, false);
    addFallbackWall(group, corridor.x1, corridor.x2, corridor.z2, true, true);
  } else {
    addFallbackWall(group, corridor.z1, corridor.z2, corridor.x1, false, false);
    addFallbackWall(group, corridor.z1, corridor.z2, corridor.x2, false, false);
  }
  const torch = models.makeTorch();
  if (horizontal) torch.position.set(cx, 0, corridor.z1 + 0.42);
  else torch.position.set(corridor.x1 + 0.42, 0, cz);
  group.add(torch);
}

// ---------------------------------------------------------------- room art manager

let glowGeo = null;
let glowMat = null;

export class RoomArt {
  constructor(scene, rooms, corridors) {
    this.scene = scene;
    this.rooms = rooms;
    this.corridors = corridors;
    this.sources = new Map(); // key -> { state: 'loading'|'ok'|'fail', model, promise }
    this.keep = new Set();
    this.root = null;
    this.owned = []; // merged geometries of the current room shell
    this.def = null;
    this.token = 0;
    this.modelShell = false;
    this.failed = [];
  }

  ensure(key) {
    let e = this.sources.get(key);
    if (e) return e.promise;
    const url = URLS[key];
    if (!url) { return Promise.resolve({ state: 'fail', model: null }); }
    e = { state: 'loading', model: null };
    e.promise = loadGLB(url).then((model) => {
      if (model) { e.state = 'ok'; e.model = model; }
      else { e.state = 'fail'; if (!this.failed.includes(key)) this.failed.push(key); }
      if (!this.keep.has(key)) {
        if (model) disposeGLB(model);
        this.sources.delete(key);
      }
      return e;
    });
    this.sources.set(key, e);
    return e.promise;
  }

  isOk(key) {
    const e = this.sources.get(key);
    return !!(e && e.state === 'ok' && e.model);
  }

  clearRoom() {
    if (this.root) { this.scene.remove(this.root); this.root = null; }
    for (const g of this.owned) { try { g.dispose(); } catch (e) { /* ignore */ } }
    this.owned = [];
    this.modelShell = false;
  }

  /** Show room def: fallback first, then the model shell when its files are ready. */
  showRoom(def) {
    this.token++;
    const token = this.token;
    this.clearRoom();
    this.def = def;
    this.root = new THREE.Group();
    this.root.name = 'room-art';
    this.scene.add(this.root);
    const fallback = new THREE.Group();
    fallback.name = 'room-art-fallback';
    this.root.add(fallback);
    buildFallbackRoom(def, this.corridors, fallback);
    this.nearby = [];
    this.corridors.forEach((c, i) => {
      if (!touches(c, def)) return;
      this.nearby.push({ c, i });
      buildFallbackCorridor(c, i, fallback);
    });

    const plan = shellPlan(def, this.corridors, false, 0);
    const plans = [plan, ...this.nearby.map((n) => shellPlan(n.c, this.corridors, true, n.i))];
    const keys = new Set();
    for (const p of plans) for (const k of p.keys) keys.add(k);
    for (const k of plan.propKeys) keys.add(k);
    this.keep = keys;
    for (const k of keys) this.ensure(k);

    Promise.all([...keys].map((k) => { const e = this.sources.get(k); return e ? e.promise : Promise.resolve(null); })).then(() => {
      if (token !== this.token) return;
      if ([...keys].some((k) => !this.isOk(k))) return; // keep the code-built room
      const group = new THREE.Group();
      group.name = 'room-art-models';
      try {
        for (const p of plans) this.buildShell(p, group);
      } catch (err) {
        console.warn('[rooms-models] merge failed, using fallback room:', err && err.message);
        for (const g of this.owned) { try { g.dispose(); } catch (e) { /* ignore */ } }
        this.owned = [];
        return;
      }
      this.root.remove(fallback);
      this.root.add(group);
      this.modelShell = true;
      this.prefetchNeighbours(def, token);
    });
  }

  prefetchNeighbours(def, token) {
    // The next rooms are the rooms one corridor away from here (and their corridors).
    const nextRooms = [];
    const linked = this.corridors.filter((c) => touches(c, def));
    for (const c of linked) {
      for (const r of this.rooms) {
        if (r.id !== def.id && touches(c, r) && !nextRooms.includes(r)) nextRooms.push(r);
      }
    }
    if (!nextRooms.length) return;
    const list = nextRooms.slice(0, 2);
    const nextCorridors = this.corridors
      .map((c, i) => ({ c, i }))
      .filter(({ c }) => list.some((r) => touches(c, r)) && !linked.includes(c));
    // Small delay so the current room finishes its first frames before neighbours load.
    setTimeout(() => {
      if (token !== this.token) return;
      const keys = new Set();
      for (const r of list) {
        const plan = shellPlan(r, this.corridors, false, 0);
        for (const k of plan.keys) keys.add(k);
        for (const k of plan.propKeys) keys.add(k);
      }
      for (const { c, i } of nextCorridors) {
        const plan = shellPlan(c, this.corridors, true, i);
        for (const k of plan.keys) keys.add(k);
      }
      for (const k of keys) { this.keep.add(k); this.ensure(k); }
    }, 500);
  }

  /** Build merged meshes for one plan (room or corridor) into group. */
  buildShell(plan, group) {
    const byKey = new Map();
    for (const p of plan.placements) {
      let list = byKey.get(p.key);
      if (!list) { list = []; byKey.set(p.key, list); }
      list.push(p);
    }
    const mat4 = new THREE.Matrix4();
    const quat = new THREE.Quaternion();
    const euler = new THREE.Euler();
    const pos = new THREE.Vector3();
    const scl = new THREE.Vector3();
    for (const [key, list] of byKey) {
      const src = this.sources.get(key);
      if (!src || !src.model) continue;
      const sceneRoot = src.model.scene;
      sceneRoot.updateMatrixWorld(true);
      // Split placements: plain (whole piece) and named picks (a child node of the file).
      const parts = new Map(); // material uuid -> { mat, geoms }
      const addGeometry = (mat, geo) => {
        const id = mat.uuid;
        let part = parts.get(id);
        if (!part) { part = { mat, geoms: [] }; parts.set(id, part); }
        part.geoms.push(geo);
      };
      for (const p of list) {
        mat4.compose(pos.set(p.x, p.y, p.z), quat.setFromEuler(euler.set(0, p.ry || 0, 0)), scl.set(p.sx, p.sy, p.sz));
        let node = sceneRoot;
        if (p.pick) {
          node = sceneRoot.getObjectByName(p.pick);
          if (!node) continue;
          node.updateMatrixWorld(true);
        }
        node.traverse((o) => {
          if (!o.isMesh || !o.geometry || !o.material) return;
          const g = o.geometry.clone();
          const m = o.matrixWorld.clone();
          if (p.pick) {
            const inv = node.matrixWorld.clone().invert();
            m.premultiply(inv);
          }
          m.premultiply(mat4);
          g.applyMatrix4(m);
          addGeometry(o.material, g);
        });
      }
      for (const part of parts.values()) {
        let merged = null;
        if (part.geoms.length === 1) merged = part.geoms[0];
        else {
          merged = mergeGeometries(part.geoms, false);
          if (merged) for (const g of part.geoms) g.dispose();
        }
        if (!merged) continue; // a failed merge skips that piece; the rest still shows
        const mesh = new THREE.Mesh(merged, part.mat);
        mesh.castShadow = CAST_KEYS.has(key);
        mesh.receiveShadow = true;
        mesh.name = 'art:' + key;
        group.add(mesh);
        this.owned.push(merged);
      }
    }
  }

  /** Make a gameplay prop root: shows the code model now and swaps in the GLB when ready. */
  prop(kind, opts = {}) {
    const root = new THREE.Group();
    root.name = 'prop-' + kind;
    if (kind === 'pillar') {
      const broken = !!opts.broken;
      root.add(models.makePillar(broken));
      this._swap(root, [broken ? 'rubble_large' : 'pillar'], (m) => {
        const c = cloneGLB(m); if (!c) return null;
        if (broken) { c.scale.setScalar(0.32); c.rotation.y = 0.6 + (opts.seed || 0) * 0.9; }
        else c.scale.setScalar(0.85);
        return c;
      }, null, true);
    } else if (kind === 'torch') {
      root.add(models.makeTorch());
      this._swap(root, ['torch_lit'], (m) => {
        const c = cloneGLB(m); if (!c) return null;
        c.scale.setScalar(2.2);
        c.position.y = 0.4 * 2.2;
        return c;
      }, (obj) => { delete root.userData.flame; }, false);
    } else if (kind === 'crystal') {
      const s = opts.scale || 1;
      root.add(models.makeCrystalCluster(s, opts.color ?? 0xb062ff));
      root.userData.colliderRadius = 0.8 * s;
      const pick = CRYSTAL_PICKS[(opts.pick || 0) % CRYSTAL_PICKS.length];
      this._swap(root, ['crystals'], (m) => {
        const src = m.scene || m;
        const node = src.getObjectByName(pick.name);
        if (!node) return null;
        const c = node.clone(true);
        c.position.set(0, 0, 0);
        c.rotation.set(0, 0, 0);
        const g = new THREE.Group();
        c.scale.setScalar(s * pick.s);
        g.add(c);
        return g;
      }, (obj) => { root.userData.colliderRadius = 0.8 * s; }, false);
    } else if (kind === 'crate') {
      root.add(models.makeCrate());
      this._swap(root, ['box_small'], (m) => {
        const c = cloneGLB(m); if (!c) return null;
        c.scale.setScalar(0.95);
        return c;
      }, () => { root.userData.colliderRadius = 0.62; }, false);
    } else if (kind === 'barrel') {
      root.add(models.makeBarrel());
      this._swap(root, ['barrel_small'], (m) => {
        const c = cloneGLB(m); if (!c) return null;
        c.scale.setScalar(0.98);
        return c;
      }, () => { root.userData.colliderRadius = 0.52; }, false);
    } else if (kind === 'chest') {
      const fb = models.makeChest();
      root.add(fb);
      root.userData = { ...fb.userData, lidSwing: -1.95, lidClosed: 0 };
      this._swap(root, ['chest', 'coin_stack_small'], (m) => {
        if (!m.chest) return null;
        const c = cloneGLB(m.chest); if (!c) return null;
        const g = new THREE.Group();
        c.scale.setScalar(0.85);
        g.add(c);
        const lid = c.getObjectByName('chest_lid') || c.getObjectByName('chest_gold_lid');
        if (!glowGeo) glowGeo = new THREE.BoxGeometry(0.9, 0.04, 0.55);
        if (!glowMat) glowMat = new THREE.MeshBasicMaterial({ color: 0xffd35a });
        const glow = new THREE.Mesh(glowGeo, glowMat);
        glow.position.set(0, 0.53, 0.02);
        glow.visible = false;
        g.add(glow);
        const coins = new THREE.Group();
        if (m.coin_stack_small) {
          const cc = cloneGLB(m.coin_stack_small);
          if (cc) { cc.scale.setScalar(0.55); coins.add(cc); }
        }
        coins.position.set(0, 0.46, 0.05);
        coins.visible = false;
        g.add(coins);
        g.userData = { lid, glow, coins };
        return g;
      }, (obj, meta) => {
        root.userData = {
          ...root.userData, lid: meta.lid, glow: meta.glow, coins: meta.coins,
          colliderRadius: 0.86, lidSwing: -1.15, lidClosed: meta.lid ? meta.lid.rotation.x : 0,
        };
      }, false);
    } else if (kind === 'forge') {
      root.add(models.makeForge());
      root.userData.colliderRadius = 1.85;
      this._swap(root, ['ph_firepit', 'box_large', 'barrel_small'], (m) => {
        const fp = cloneGLB(m.ph_firepit); if (!fp) return null;
        const g = new THREE.Group();
        fp.scale.setScalar(1.9);
        fp.position.y = 0.193 * 1.9;
        g.add(fp);
        const bl = cloneGLB(m.box_large);
        if (bl) { bl.scale.setScalar(0.8); bl.position.set(1.25, 0, -0.5); bl.rotation.y = 0.35; g.add(bl); }
        const bs = cloneGLB(m.barrel_small);
        if (bs) { bs.scale.setScalar(0.95); bs.position.set(-1.15, 0, 0.6); g.add(bs); }
        return g;
      }, () => { root.userData.colliderRadius = 1.85; }, true);
    }
    return root;
  }

  _swap(root, keys, build, after, cast) {
    const apply = (map) => {
      let obj = null;
      try { obj = build(map); } catch (e) { obj = null; }
      if (!obj) return;
      root.clear();
      root.add(obj);
      if (after) after(obj, obj.userData || {});
      root.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = !!cast;
        o.receiveShadow = true;
      });
    };
    const ready = {};
    let missing = false;
    for (const k of keys) {
      if (this.isOk(k)) ready[k] = this.sources.get(k).model;
      else missing = true;
    }
    if (!missing) { apply(ready); return; }
    if (keys.some((k) => { const e = this.sources.get(k); return e && e.state === 'fail'; })) return;
    Promise.all(keys.map((k) => this.ensure(k))).then((entries) => {
      if (!keys.some((k) => this.keep.has(k))) return;
      const map = {};
      for (let i = 0; i < keys.length; i++) {
        if (!entries[i] || entries[i].state !== 'ok') return;
        map[keys[i]] = entries[i].model;
      }
      apply(map);
    });
  }

  /** Debug info for tests. */
  info() {
    let loaded = 0, loading = 0, failed = 0;
    for (const e of this.sources.values()) {
      if (e.state === 'ok') loaded++;
      else if (e.state === 'fail') failed++;
      else loading++;
    }
    return {
      room: this.def ? this.def.id : -1,
      modelShell: this.modelShell,
      loaded, loading, failed,
      failedKeys: this.failed.slice(),
      kept: this.keep.size,
    };
  }
}

export { THEMES, URLS };
