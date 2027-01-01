// Bladebound level themes: colours, sky and decoration per dungeon look.
// ashen (level 1): dark blue stone with warm ashen torches.
// bones (level 2): bone white stone, cold pale light, dust, skulls and bone piles.
// ossuary (level 3): the bone library below, cooler stone, wall niches of skulls, bone stacks.
// crystal (level 4): ice caves, cold blue-white stone, ice stalagmites, frost and crevasses.
// ember (level 5): the forge below, dark basalt and iron, a warm floor with ember glow
// lines, anvils, slag piles and lava channels with glowing edges.
// crypt (level 6): the stone crypt below the forge, where the Wardens were made. Dark
// blue-green stone, cold torch light, tomb niches, candle ledges, statues, iron grilles.
// throne (level 7): the Throne of Ash at the top of the deep. Black basalt, grey ash
// drifts, dark red ember cracks, cold blue-grey torch light, hanging chains, tall dark
// pillars, dim orange braziers and four Warden statues.
// Theme props are drawn in code with instanced meshes, so the draw cost stays low.

import * as THREE from './vendor/three.module.js';

export const THEMES = {
  ashen: {
    floor: [0x2b3749, 0x344357, 0x3d5068, 0x1d2533],
    outerFloor: [0x0b101c, 0x0e1422, 0x121b2d, 0x080b12],
    wall: 0x3a4458,
    wallCap: 0x56657f,
    decor: null,
    chasmLip: 0x05080f,
    chasmSheen: 0x0a1526,
    chasmEmissive: 0x060d1a,
    chasmGlow: 0.6,
    chasmRimY: -0.02,
    chasmY: 0.09,
    chasmInset: 0.5,
    torchLight: 0xff8a3c,
    torchIntensity: 15,
    coldFlame: false,
    sky: 0x080b14,
  },
  bones: {
    floor: [0x6b6a63, 0x7a7870, 0x8a867b, 0x4d4c47],
    outerFloor: [0x14130f, 0x191712, 0x1f1d17, 0x0d0c09],
    wall: 0x737880,
    wallCap: 0xacb0b6,
    decor: 'bones',
    // The bone pit is a deep hole: dark rim, darker floor far below, only a faint cold gleam.
    chasmLip: 0x0c0b0b,
    chasmSheen: 0x141a22,
    chasmEmissive: 0x080c11,
    chasmGlow: 0.5,
    chasmRimY: 0.035,
    chasmY: 0.06,
    chasmInset: 1.0,
    torchLight: 0xbfe0ff,
    torchIntensity: 13,
    coldFlame: true,
    sky: 0x0e131c,
  },
  // Level 3: the bone library under the Hall of Bones. Cooler grey stone, cold blue lamps,
  // stone shelves and niches of skulls, and stacks of bones along the walls.
  ossuary: {
    floor: [0x5d626b, 0x6a7079, 0x79808a, 0x42464d],
    outerFloor: [0x101217, 0x15181e, 0x1a1e26, 0x0a0c10],
    wall: 0x636a77,
    wallCap: 0x9aa3b1,
    decor: 'ossuary',
    chasmLip: 0x0a0b0e,
    chasmSheen: 0x161c25,
    chasmEmissive: 0x080c12,
    chasmGlow: 0.5,
    chasmRimY: 0.035,
    chasmY: 0.06,
    chasmInset: 1.0,
    torchLight: 0xcfe6ff,
    torchIntensity: 12,
    coldFlame: true,
    sky: 0x0b0f16,
  },
  // Level 4: the ice caves below the Ossuary. Cold blue-white stone, a pale icy floor with
  // a faint sheen, blue-white lamps, ice stalagmites and shards along the walls.
  crystal: {
    floor: [0x8db2cc, 0xa1c6de, 0xb4d7ea, 0x6a8fa8],
    outerFloor: [0x0b1622, 0x101d2c, 0x152637, 0x081018],
    wall: 0x6a859d,
    wallCap: 0xb9d6e8,
    decor: 'crystal',
    // A crevasse: dark rim shadow, deep cold blue floor far below, only a faint glow.
    chasmLip: 0x061019,
    chasmSheen: 0x2f6a8c,
    chasmEmissive: 0x1d5478,
    chasmGlow: 0.7,
    chasmRimY: 0.035,
    chasmY: 0.06,
    chasmInset: 1.0,
    torchLight: 0xaee6ff,
    torchIntensity: 14,
    coldFlame: true,
    sky: 0x0a1622,
  },
  // Level 5: the forge that made the Hollow King's crown. Dark basalt and iron, a warm
  // stone floor with faint glowing ember lines and orange-red forge light.
  ember: {
    floor: [0x4a3831, 0x5c463b, 0x6e5345, 0x352722],
    outerFloor: [0x0d0706, 0x140b09, 0x1c0f0c, 0x070403],
    wall: 0x3b3138,
    wallCap: 0x716360,
    decor: 'ember',
    // A lava channel: a dark crust lip (broken by crust chunks and bright cracks in the
    // ember decor), then a dark drop far below with a warm glow near the inner edges.
    chasmLip: 0x1c1310,
    chasmLipEmissive: 0x1e0a04,
    chasmLipGlow: 0.35,
    chasmSheen: 0x0d0605,
    chasmEmissive: 0x160603,
    chasmGlow: 0.7,
    chasmRimY: 0.035,
    chasmY: 0.06,
    chasmInset: 1.0,
    torchLight: 0xff7a30,
    torchIntensity: 16,
    coldFlame: false,
    sky: 0x120806,
  },
  // Level 6: the deepest level, the crypt where the four Wardens were made. Older and
  // stiller than the forge: dark blue-green stone, cold blue-green torch light, tomb
  // niches, candle ledges, statues in the tomb alcoves, iron grilles and broken slabs.
  crypt: {
    floor: [0x333f41, 0x3e4b4d, 0x4a585a, 0x253032],
    outerFloor: [0x070d0e, 0x0b1314, 0x101a1b, 0x050909],
    wall: 0x2c383b,
    wallCap: 0x5c6e70,
    decor: 'crypt',
    chasmLip: 0x050809,
    chasmSheen: 0x122226,
    chasmEmissive: 0x081416,
    chasmGlow: 0.5,
    chasmRimY: 0.035,
    chasmY: 0.06,
    chasmInset: 1.0,
    torchLight: 0x7ff2d6,
    torchIntensity: 13,
    coldFlame: true,
    sky: 0x07100f,
  },
  // Level 7: the Throne of Ash, the last level. The coldest and grandest room in the
  // game: black basalt floor, grey ash drifts, dark red ember cracks in the floor, cold
  // blue-grey torch light, hanging chains, tall dark pillars and braziers with dim
  // orange fire. The ash chasm is a deep, almost black drop with a faint cold gleam.
  throne: {
    floor: [0x3d4353, 0x484f62, 0x555d72, 0x2c3140],
    outerFloor: [0x0c0e15, 0x10131b, 0x151923, 0x080a10],
    wall: 0x454c5e,
    wallCap: 0x7d8699,
    decor: 'throne',
    chasmLip: 0x0e0f14,
    chasmSheen: 0x23262e,
    chasmEmissive: 0x0c0e13,
    chasmGlow: 0.55,
    chasmRimY: 0.035,
    chasmY: 0.06,
    chasmInset: 1.0,
    torchLight: 0xbcd3f2,
    torchIntensity: 22,
    coldFlame: true,
    sky: 0x0b0e18,
  },
};

/** Helper for the ossuary theme: one shared hash for stable placement. */
function cellHash(c, r, salt) {
  let n = Math.imul(c + 7, 73856093) ^ Math.imul(r + 3, 19349663) ^ Math.imul(salt + 1, 2654435761);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) % 1000;
}

/** Build one InstancedMesh from boxes, or return null when the list is empty. */
function instancedBoxes(group, list, material, side) {
  if (!list.length) return null;
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const im = new THREE.InstancedMesh(geo, material, list.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const p = new THREE.Vector3();
  const s = new THREE.Vector3();
  for (let i = 0; i < list.length; i++) {
    const b = list[i];
    p.set(b.x, b.y, b.z);
    e.set(b.rx || 0, b.ry || 0, b.rz || 0);
    q.setFromEuler(e);
    s.set(b.sx, b.sy, b.sz);
    m.compose(p, q, s);
    im.setMatrixAt(i, m);
  }
  im.instanceMatrix.needsUpdate = true;
  im.receiveShadow = true;
  im.frustumCulled = false;
  group.add(im);
  return im;
}

/**
 * Draw the ossuary decor: niches of skulls and stone shelves on the walls, and stacks of
 * long bones beside the walls. Nothing is placed on open floor, so the route stays clear.
 */
export function buildOssuaryDecor(group, level, helper) {
  const { cols, rows, TILE, centerX, centerZ } = helper;
  const tileAt = (c, r) => (r >= 0 && r < rows && c >= 0 && c < cols) ? level.tiles[r][c] : '#';
  const isOpen = (ch) => ch !== '#' && ch !== '~' && ch !== 'P';
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const skulls = [];
  const eyes = [];
  const shelves = [];
  const dark = [];
  const bones = [];
  const addSkull = (x, y, z, s, ry) => {
    skulls.push({ x, y, z, s, ry });
    const ox = Math.sin(ry) * 0.17 * s, oz = Math.cos(ry) * 0.17 * s;
    const ex = Math.cos(ry) * 0.075 * s, ez = -Math.sin(ry) * 0.075 * s;
    eyes.push({ x: x + ox + ex, y: y - 0.01 * s, z: z + oz + ez, s, ry });
    eyes.push({ x: x + ox - ex, y: y - 0.01 * s, z: z + oz - ez, s, ry });
  };
  let niches = 0, stacks = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const ch = tileAt(c, r);
      const h = cellHash(c, r, 1);
      const x = centerX(c), z = centerZ(r);
      if (ch === '#') {
        // A wall tile that faces an open tile gets a shelf of skulls now and then.
        if (niches >= 46) continue;
        for (const [dc, dr] of dirs) {
          if (!isOpen(tileAt(c + dc, r + dr))) continue;
          if (h % 4 !== 0) continue;
          // Face point sits on the wall face toward the open tile.
          const fx = x + dc * (TILE / 2 - 0.03), fz = z + dr * (TILE / 2 - 0.03);
          const ry = Math.atan2(dc, dr);
          const alongX = dr === 0;
          // Dark recess behind the skulls, then a pale stone shelf under them.
          dark.push({ x: fx, y: 1.55, z: fz, sx: alongX ? 0.1 : 1.5, sy: 1.5, sz: alongX ? 1.5 : 0.1, ry: 0 });
          shelves.push({ x: fx + dc * 0.04, y: 0.82, z: fz + dr * 0.04, sx: alongX ? 0.24 : 1.7, sy: 0.12, sz: alongX ? 1.7 : 0.24, ry: 0 });
          shelves.push({ x: fx + dc * 0.04, y: 2.32, z: fz + dr * 0.04, sx: alongX ? 0.26 : 1.7, sy: 0.14, sz: alongX ? 1.7 : 0.26, ry: 0 });
          for (const off of [-0.46, 0, 0.46]) {
            const sx = alongX ? 0 : off, sz = alongX ? off : 0;
            addSkull(fx + dc * 0.1 + sx, 1.14, fz + dr * 0.1 + sz, 1.0, ry + (off === 0 ? 0.2 : -0.2));
            if (h % 8 === 0) addSkull(fx + dc * 0.1 + sx * 0.8, 1.78, fz + dr * 0.1 + sz * 0.8, 0.9, ry - 0.15);
          }
          niches++;
          break;
        }
        continue;
      }
      if (!isOpen(ch) || stacks >= 26) continue;
      // A stack of long bones beside a wall, on the very edge of the floor tile.
      for (const [dc, dr] of dirs) {
        if (tileAt(c + dc, r + dr) !== '#') continue;
        if (h % 5 !== 0) continue;
        const bx = x + dc * 0.66, bz = z + dr * 0.66;
        const k = h * 0.011;
        bones.push({ x: bx, y: 0.44, z: bz, sx: 0.15, sy: 0.9, sz: 0.15, rx: 0.06, ry: k, rz: 0.05 });
        bones.push({ x: bx + 0.12, y: 0.4, z: bz - 0.08, sx: 0.14, sy: 0.84, sz: 0.14, rx: -0.05, ry: k + 0.5, rz: -0.08 });
        bones.push({ x: bx - 0.1, y: 0.3, z: bz + 0.1, sx: 0.13, sy: 0.62, sz: 0.13, rx: 0.1, ry: k + 1.1, rz: 0.14 });
        addSkull(bx + 0.02, 0.98, bz, 0.92, k * 0.8);
        stacks++;
        break;
      }
    }
  }
  const boneMat = new THREE.MeshLambertMaterial({ color: 0xe2dccb, flatShading: true });
  const stoneMat = new THREE.MeshLambertMaterial({ color: 0x8f96a2, flatShading: true });
  const darkMat = new THREE.MeshLambertMaterial({ color: 0x1d2129 });
  const eyeMat = new THREE.MeshLambertMaterial({ color: 0x14161a });
  instancedBoxes(group, bones, boneMat);
  instancedBoxes(group, shelves, stoneMat);
  instancedBoxes(group, dark, darkMat);
  instancedBoxes(group, eyes, eyeMat);
  if (skulls.length) {
    const geo = new THREE.IcosahedronGeometry(0.21, 0);
    const im = new THREE.InstancedMesh(geo, boneMat, skulls.length);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const p = new THREE.Vector3();
    const s = new THREE.Vector3();
    for (let i = 0; i < skulls.length; i++) {
      const k = skulls[i];
      p.set(k.x, k.y, k.z);
      e.set(0.08, k.ry || 0, 0);
      q.setFromEuler(e);
      s.set(k.s, k.s * 0.95, k.s * 1.06);
      m.compose(p, q, s);
      im.setMatrixAt(i, m);
    }
    im.instanceMatrix.needsUpdate = true;
    im.frustumCulled = false;
    group.add(im);
  }
}

/**
 * Draw the crystal decor: ice stalagmites and crystal shards at the foot of walls and on
 * crevasse lips, flat frost patches beside walls, and ice arches over the gateways.
 * A few InstancedMesh objects (cones, crystals, boxes) keep the draw cost low for phones.
 */
export function buildCrystalDecor(group, level, helper) {
  const { cols, rows, TILE, centerX, centerZ } = helper;
  const tileAt = (c, r) => (r >= 0 && r < rows && c >= 0 && c < cols) ? level.tiles[r][c] : '#';
  const isOpen = (ch) => ch !== '#' && ch !== '~' && ch !== 'P';
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const spikes = []; // cones: stalagmites (y is the ground) and icicles (flipped, y is the top)
  const shards = []; // octahedron crystals (y is the base)
  const blocks = []; // arch posts and beams, frost slabs (y is the centre)
  const addSpike = (x, y, z, r, h, rx) => spikes.push({ x, y, z, r, h, rx: rx || 0, rz: 0 });
  const addShard = (x, y, z, r, h, ry) => shards.push({ x, y, z, r, h, ry: ry || 0 });
  let walls = 0, lips = 0, patches = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const ch = tileAt(c, r);
      const x = centerX(c), z = centerZ(r);
      const h = cellHash(c, r, 4);
      if (ch === '#') {
        // Ice cluster at the foot of a wall that faces open floor.
        if (walls >= 56) continue;
        for (const [dc, dr] of dirs) {
          if (!isOpen(tileAt(c + dc, r + dr))) continue;
          if (h % 3 !== 0) continue;
          const along = dr !== 0; // the wall runs along x when the open tile is north or south
          const spread = ((h % 7) - 3) * 0.2;
          const bx = x + dc * (TILE / 2 + 0.36 + (along ? 0 : spread));
          const bz = z + dr * (TILE / 2 + 0.36 + (along ? spread : 0));
          if (h % 2 === 0) addShard(bx + (along ? 0.36 : 0), 0, bz + (along ? 0 : 0.36), 0.17, 1.15, h * 0.03);
          const n = 2 + (h % 2);
          for (let i = 0; i < n; i++) {
            const off = (i - (n - 1) / 2) * 0.34;
            const oh = 0.55 + ((h + i * 41) % 9) * 0.14;
            const orr = 0.18 + ((h + i * 17) % 7) * 0.02;
            const px = bx + (along ? off : 0), pz = bz + (along ? 0 : off);
            addSpike(px, 0, pz, orr, oh);
          }
          walls++;
          break;
        }
        continue;
      }
      if (!isOpen(ch)) continue;
      // Crevasse lip: a small bright shard and a low spike right at the edge.
      if (lips < 40) {
        for (const [dc, dr] of dirs) {
          if (tileAt(c + dc, r + dr) !== '~') continue;
          if (h % 2 === 1) continue;
          const ex = x + dc * 0.72, ez = z + dr * 0.72;
          addShard(ex, 0, ez, 0.11, 0.44, h * 0.02);
          addSpike(ex + (dr !== 0 ? 0.26 : 0), 0, ez + (dc !== 0 ? 0.26 : 0), 0.13, 0.3);
          lips++;
          break;
        }
      }
      // Faint frost patch on the floor beside a wall (flat, no collision).
      if (patches < 44 && h % 5 === 0) {
        for (const [dc, dr] of dirs) {
          if (tileAt(c + dc, r + dr) !== '#') continue;
          blocks.push({ x: x + dc * 0.52, y: 0.022, z: z + dr * 0.52, sx: dr !== 0 ? 0.94 : 0.5, sy: 0.03, sz: dr !== 0 ? 0.5 : 0.94, ry: 0 });
          patches++;
          break;
        }
      }
    }
  }
  // Ice arches over the gateways: two posts, a beam, hanging icicles and a top crystal.
  for (const a of level.arches || []) {
    const ax = centerX(a.col), az = centerZ(a.row);
    const ry = a.rot || 0;
    const cs = Math.cos(ry), sn = Math.sin(ry);
    const at = (lx, ly, lz) => ({ x: ax + lx * cs + lz * sn, y: ly, z: az - lx * sn + lz * cs, ry });
    const putBox = (lx, ly, lz, sx, sy, sz) => blocks.push({ ...at(lx, ly, lz), sx, sy, sz });
    const putShard = (lx, ly, lz, r, h) => shards.push({ ...at(lx, ly, lz), r, h });
    const putSpike = (lx, ly, lz, r, h, rx) => spikes.push({ ...at(lx, ly, lz), r, h, rx });
    for (const side of [-1, 1]) {
      putBox(side * 2.3, 1.75, 0, 0.56, 3.5, 0.6);
      putBox(side * 2.3, 0.22, 0, 0.86, 0.44, 0.9);
      putBox(side * 2.3, 3.6, 0, 0.72, 0.3, 0.76);
      putShard(side * 2.3, 3.75, 0, 0.2, 0.55);
    }
    putBox(0, 3.5, 0, 5.6, 0.5, 0.64);
    putBox(0, 3.86, 0, 4.4, 0.26, 0.44);
    putShard(0, 3.6, 0, 0.3, 0.85);
    const drops = [-1.7, -1.05, -0.4, 0.35, 1.0, 1.65];
    for (let i = 0; i < drops.length; i++) {
      const hh = 0.34 + ((i * 7 + 3) % 5) * 0.11;
      putSpike(drops[i], 3.25, 0.18 * (i % 2 ? 1 : -1), 0.11, hh, Math.PI);
    }
  }
  const matSpike = new THREE.MeshLambertMaterial({ color: 0xb4dff5, emissive: 0x1c4a68, emissiveIntensity: 0.4, flatShading: true });
  const matShard = new THREE.MeshLambertMaterial({ color: 0x9fe4ff, emissive: 0x2f7ea8, emissiveIntensity: 0.75, flatShading: true });
  const matBlock = new THREE.MeshLambertMaterial({ color: 0xd2ecfa, emissive: 0x244f68, emissiveIntensity: 0.28, flatShading: true });
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
  const place = (geo, mat, list, set, shadow) => {
    if (!list.length) return;
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    for (let i = 0; i < list.length; i++) {
      const k = list[i];
      set(k);
      _e.set(k.rx || 0, k.ry || 0, k.rz || 0);
      _q.setFromEuler(_e);
      _m.compose(_p, _q, _s);
      im.setMatrixAt(i, _m);
    }
    im.instanceMatrix.needsUpdate = true;
    im.receiveShadow = !!shadow;
    im.frustumCulled = false;
    group.add(im);
  };
  place(new THREE.ConeGeometry(1, 1, 5), matSpike, spikes, (k) => {
    _p.set(k.x, k.y + (k.rx ? -k.h * 0.5 : k.h * 0.5), k.z);
    _s.set(k.r, k.h, k.r);
  }, true);
  place(new THREE.OctahedronGeometry(1, 0), matShard, shards, (k) => {
    _p.set(k.x, k.y + k.h * 0.5, k.z);
    _s.set(k.r, k.h * 0.5, k.r);
  }, false);
  place(new THREE.BoxGeometry(1, 1, 1), matBlock, blocks, (k) => {
    _p.set(k.x, k.y, k.z);
    _s.set(k.sx, k.sy, k.sz);
  }, true);
}

/**
 * Draw the ember decor: iron anvils and slag piles at the edge of floor tiles, stone bridges
 * over the lava channels, thin glowing ember lines on the floor, and stone and iron arches
 * over the gateways. A few InstancedMesh objects keep the draw cost low for phones.
 */
export function buildEmberDecor(group, level, helper) {
  const { cols, rows, TILE, centerX, centerZ } = helper;
  const tileAt = (c, r) => (r >= 0 && r < rows && c >= 0 && c < cols) ? level.tiles[r][c] : '#';
  const isOpen = (ch) => ch !== '#' && ch !== '~' && ch !== 'P';
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const iron = []; // anvils, arch posts and bands, bridge kerbs (y is the centre)
  const stone = []; // bridge slabs, arch bases and beams
  const glow = []; // thin hot ember strips on the floor, under the arches, in the slag
  const slag = []; // dark slag lumps at the foot of walls
  const box = (list, x, y, z, sx, sy, sz, ry) => list.push({ x, y, z, sx, sy, sz, ry: ry || 0 });
  let anvils = 0, slags = 0, lines = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const ch = tileAt(c, r);
      if (!isOpen(ch)) continue;
      const x = centerX(c), z = centerZ(r);
      const h = cellHash(c, r, 5);
      // Stone bridge over a lava channel: a slab on the tile, dark kerbs on the lava sides.
      const ns = tileAt(c, r - 1) === '~' && tileAt(c, r + 1) === '~';
      const ew = tileAt(c - 1, r) === '~' && tileAt(c + 1, r) === '~';
      if (ns || ew) {
        box(stone, x, 0.035, z, 1.96, 0.07, 1.96, 0);
        if (ns) {
          box(iron, x, 0.16, z - 0.9, 1.9, 0.26, 0.14, 0);
          box(iron, x, 0.16, z + 0.9, 1.9, 0.26, 0.14, 0);
        } else {
          box(iron, x - 0.9, 0.16, z, 0.14, 0.26, 1.9, 0);
          box(iron, x + 0.9, 0.16, z, 0.14, 0.26, 1.9, 0);
        }
      }
      // Ember glow line on the floor edge beside lava.
      if (lines < 44) {
        for (const [dc, dr] of dirs) {
          if (tileAt(c + dc, r + dr) !== '~') continue;
          if (h % 2 === 1) continue;
          box(glow, x + dc * 0.82, 0.03, z + dr * 0.82, dr !== 0 ? 1.5 : 0.07, 0.03, dr !== 0 ? 0.07 : 1.5, 0);
          lines++;
          break;
        }
      }
      // Faint ember crack line across some plain floor tiles.
      if (ch === '.' && h % 11 === 0 && lines < 40) {
        box(glow, x, 0.028, z, 1.1, 0.028, 0.055, (h % 3) * 0.5 - 0.5);
        lines++;
      }
      // Anvil or slag pile at the edge of a floor tile against a wall.
      for (const [dc, dr] of dirs) {
        if (tileAt(c + dc, r + dr) !== '#') continue;
        const ax = x + dc * 0.62, az = z + dr * 0.62;
        const along = dr !== 0;
        const ry = along ? 0 : Math.PI / 2;
        if (h % 4 === 0 && anvils < 12) {
          box(iron, ax, 0.3, az, 0.36, 0.6, 0.36, 0);
          box(iron, ax, 0.68, az, 0.76, 0.16, 0.36, ry);
          box(iron, ax + (along ? 0.44 : 0), 0.7, az + (along ? 0 : 0.44), 0.28, 0.12, 0.22, ry);
          anvils++;
        } else if (h % 5 === 0 && slags < 14) {
          slag.push({ x: ax, y: 0.16, z: az, r: 0.24 + (h % 3) * 0.04, ry: h * 0.02 });
          box(glow, ax + (along ? 0.16 : 0), 0.11, az + (along ? 0 : 0.16), 0.16, 0.1, 0.16, 0);
          slags++;
        }
        break;
      }
    }
  }
  // Stone and iron arches over the gateways: iron posts, stone beam, a hot ember line below.
  for (const a of level.arches || []) {
    const ax = centerX(a.col), az = centerZ(a.row);
    const ry = a.rot || 0;
    const cs = Math.cos(ry), sn = Math.sin(ry);
    const at = (lx, ly, lz) => ({ x: ax + lx * cs + lz * sn, y: ly, z: az - lx * sn + lz * cs, ry });
    for (const side of [-1, 1]) {
      iron.push({ ...at(side * 2.3, 1.7, 0), sx: 0.52, sy: 3.4, sz: 0.56 });
      stone.push({ ...at(side * 2.3, 0.22, 0), sx: 0.86, sy: 0.44, sz: 0.9 });
      stone.push({ ...at(side * 2.3, 3.5, 0), sx: 0.68, sy: 0.28, sz: 0.74 });
      iron.push({ ...at(side * 2.3, 2.6, 0), sx: 0.6, sy: 0.14, sz: 0.64 });
    }
    stone.push({ ...at(0, 3.36, 0), sx: 5.6, sy: 0.5, sz: 0.66 });
    iron.push({ ...at(0, 3.68, 0), sx: 4.4, sy: 0.14, sz: 0.46 });
    glow.push({ ...at(0, 3.07, 0), sx: 4.2, sy: 0.07, sz: 0.14 });
  }
  // Lava detail: the raised lip stays, but dark crust chunks and small bright cracks break
  // it up, and a warm glow inside the drop fades toward the middle. No big flat orange.
  const crust = []; // dark crust blocks on the lip and overhanging the drop edge
  const cracks = []; // small bright cracks on the lip
  const lavaGlow = []; // additive glow bands inside the drop, near the edges
  {
    const used = new Uint8Array(cols * rows);
    const isL = (c, r) => tileAt(c, r) === '~';
    const rects = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      if (!isL(c, r) || used[r * cols + c]) continue;
      let w = 0; while (c + w < cols && isL(c + w, r) && !used[r * cols + c + w]) w++;
      let h = 1;
      outer: while (r + h < rows) { for (let i = 0; i < w; i++) if (!isL(c + i, r + h) || used[(r + h) * cols + c + i]) break outer; h++; }
      for (let rr = 0; rr < h; rr++) for (let i = 0; i < w; i++) used[(r + rr) * cols + c + i] = 1;
      rects.push({ c, r, w, h });
    }
    // The lip band is 0.5 wide outside the inner drop edge (chasmInset 1.0, so 0.5 a side).
    const INSET = 0.5;
    const addSide = (q, x0, z0, x1, z1, horizontal, flip, si) => {
      const outerC = horizontal ? (flip < 0 ? z0 : z1) : (flip < 0 ? x0 : x1);
      const innerC = outerC - flip * INSET;
      const alongStart = horizontal ? x0 : z0, alongEnd = horizontal ? x1 : z1;
      // Crust chunks on the lip band, with gaps, plus a few overhanging the drop edge.
      const len = alongEnd - alongStart;
      const n = Math.max(2, Math.round(len / 0.44));
      for (let i = 0; i < n; i++) {
        const h = cellHash(q.c * 9 + i * 3 + si, q.r * 5 + i, 21);
        if (h % 4 === 0) continue; // gap in the crust ring
        const along = alongStart + (i + 0.5) * (len / n) + ((h % 7) - 3) * 0.05;
        const ac = outerC - flip * (0.25 + ((h % 5) - 2) * 0.04);
        const cw = 0.28 + (h % 4) * 0.075;
        const cl = 0.3 + ((h >> 2) % 4) * 0.08;
        const chh = 0.045 + (h % 4) * 0.017;
        const ry = ((h % 5) - 2) * 0.07;
        if (horizontal) crust.push({ x: along, y: 0.035 + chh / 2, z: ac, sx: cl, sy: chh, sz: cw, ry });
        else crust.push({ x: ac, y: 0.035 + chh / 2, z: along, sx: cw, sy: chh, sz: cl, ry });
        if (h % 3 === 0) {
          const ic = innerC + flip * 0.045;
          const ow = 0.14 + (h % 3) * 0.03, ol = 0.24 + (h % 4) * 0.06, oh = 0.035 + (h % 3) * 0.012;
          if (horizontal) crust.push({ x: along + 0.12, y: 0.045 + oh / 2, z: ic, sx: ol, sy: oh, sz: ow, ry: ((h % 3) - 1) * 0.1 });
          else crust.push({ x: ic, y: 0.045 + oh / 2, z: along + 0.12, sx: ow, sy: oh, sz: ol, ry: ((h % 3) - 1) * 0.1 });
        }
        if (h % 4 === 1) {
          const cc = outerC - flip * (0.22 + (h % 3) * 0.08);
          const kw = 0.04 + (h % 3) * 0.012, kl = 0.12 + (h % 5) * 0.045;
          const kry = (((h >> 3) % 5) - 2) * 0.15;
          if (horizontal) cracks.push({ x: along + 0.16, y: 0.052, z: cc, sx: kl, sy: 0.018, sz: kw, ry: kry });
          else cracks.push({ x: cc, y: 0.052, z: along + 0.16, sx: kw, sy: 0.018, sz: kl, ry: kry });
        }
      }
    };
    for (const q of rects) {
      const x0 = centerX(q.c) - TILE / 2, x1 = centerX(q.c + q.w - 1) + TILE / 2;
      const z0 = centerZ(q.r) - TILE / 2, z1 = centerZ(q.r + q.h - 1) + TILE / 2;
      addSide(q, x0, z0, x1, z1, true, -1, 0);
      addSide(q, x0, z0, x1, z1, true, 1, 1);
      addSide(q, x0, z0, x1, z1, false, -1, 2);
      addSide(q, x0, z0, x1, z1, false, 1, 3);
      // One glow quad over the inner area of the drop (warm near the edges, dark middle).
      const ix0 = x0 + INSET, ix1 = x1 - INSET, iz0 = z0 + INSET, iz1 = z1 - INSET;
      if (ix1 - ix0 > 0.1 && iz1 - iz0 > 0.1) lavaGlow.push({ x: (ix0 + ix1) / 2, y: 0.066, z: (iz0 + iz1) / 2, sx: ix1 - ix0, sz: iz1 - iz0 });
    }
  }
  const matIron = new THREE.MeshLambertMaterial({ color: 0x2c2629, emissive: 0x120806, emissiveIntensity: 0.2, flatShading: true });
  const matStone = new THREE.MeshLambertMaterial({ color: 0x6a5a52, emissive: 0x1c100a, emissiveIntensity: 0.25, flatShading: true });
  const matGlow = new THREE.MeshLambertMaterial({ color: 0xff7a22, emissive: 0xff5a10, emissiveIntensity: 0.95 });
  const matSlag = new THREE.MeshLambertMaterial({ color: 0x261d1b, flatShading: true });
  const matCrust = new THREE.MeshLambertMaterial({ color: 0x231713, emissive: 0x160704, emissiveIntensity: 0.35, flatShading: true });
  const matCrack = new THREE.MeshLambertMaterial({ color: 0xff9a32, emissive: 0xff5a10, emissiveIntensity: 1.1, flatShading: true });
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
  const place = (geo, mat, list, set, shadow) => {
    if (!list.length) return;
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    for (let i = 0; i < list.length; i++) {
      const k = list[i];
      set(k);
      _e.set(k.rx || 0, k.ry || 0, k.rz || 0);
      _q.setFromEuler(_e);
      _m.compose(_p, _q, _s);
      im.setMatrixAt(i, _m);
    }
    im.instanceMatrix.needsUpdate = true;
    im.receiveShadow = !!shadow;
    im.frustumCulled = false;
    group.add(im);
  };
  const boxSet = (k) => { _p.set(k.x, k.y, k.z); _s.set(k.sx, k.sy, k.sz); };
  place(new THREE.BoxGeometry(1, 1, 1), matIron, iron, boxSet, true);
  place(new THREE.BoxGeometry(1, 1, 1), matStone, stone, boxSet, true);
  place(new THREE.BoxGeometry(1, 1, 1), matGlow, glow, boxSet, false);
  place(new THREE.IcosahedronGeometry(1, 0), matSlag, slag, (k) => { _p.set(k.x, k.y, k.z); _s.set(k.r, k.r * 0.75, k.r); }, true);
  place(new THREE.BoxGeometry(1, 1, 1), matCrust, crust, boxSet, false);
  place(new THREE.BoxGeometry(1, 1, 1), matCrack, cracks, boxSet, false);
  if (lavaGlow.length) {
    // Each lava drop gets one additive glow quad over its inner area: warm near the edges,
    // fading to nothing in the middle. One small canvas texture and one draw call.
    const S = 128;
    const cv = document.createElement('canvas');
    cv.width = S; cv.height = S;
    const ctx = cv.getContext('2d');
    const img = ctx.createImageData(S, S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const d = Math.min((x + 0.5) / S, 1 - (x + 0.5) / S, (y + 0.5) / S, 1 - (y + 0.5) / S);
      let t = Math.max(0, 1 - d / 0.32);
      t = Math.pow(t, 1.8);
      const n = 0.8 + 0.2 * Math.abs(Math.sin(x * 0.37 + y * 0.21) * Math.cos(y * 0.33 - x * 0.17));
      const i = (y * S + x) * 4;
      img.data[i] = 255; img.data[i + 1] = 92; img.data[i + 2] = 26;
      img.data[i + 3] = Math.round(Math.max(0, Math.min(1, t * n)) * 255);
    }
    ctx.putImageData(img, 0, 0);
    const gTex = new THREE.CanvasTexture(cv);
    gTex.colorSpace = THREE.SRGBColorSpace;
    const gGeo = new THREE.PlaneGeometry(1, 1);
    gGeo.rotateX(-Math.PI / 2);
    const gMat = new THREE.MeshBasicMaterial({ map: gTex, color: 0xffffff, transparent: true, opacity: 0.62, blending: THREE.AdditiveBlending, depthWrite: false });
    const gim = new THREE.InstancedMesh(gGeo, gMat, lavaGlow.length);
    _e.set(0, 0, 0); _q.setFromEuler(_e);
    for (let i = 0; i < lavaGlow.length; i++) {
      const k = lavaGlow[i];
      _p.set(k.x, k.y, k.z); _s.set(k.sx, 1, k.sz);
      _m.compose(_p, _q, _s);
      gim.setMatrixAt(i, _m);
    }
    gim.instanceMatrix.needsUpdate = true;
    gim.frustumCulled = false;
    group.add(gim);
  }
}

/**
 * Draw the crypt decor: tomb niches and candle ledges on the walls, iron grilles, hanging
 * chains, broken slabs and rubble on the floor, the four statue alcoves and stone arches
 * over the gateways. Four InstancedMesh objects keep the draw cost low for phones.
 */
export function buildCryptDecor(group, level, helper) {
  const { cols, rows, TILE, centerX, centerZ } = helper;
  const tileAt = (c, r) => (r >= 0 && r < rows && c >= 0 && c < cols) ? level.tiles[r][c] : '#';
  const isOpen = (ch) => ch !== '#' && ch !== '~' && ch !== 'P';
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const dark = []; // tomb niche frames, broken slabs, rubble, arch stone
  const pale = []; // statues, candle shelves, wax candles, small pale details
  const iron = []; // grilles, chains, statue swords, arch bands
  const flames = []; // small candle flames (cones)
  const box = (list, x, y, z, sx, sy, sz, ry) => list.push({ x, y, z, sx, sy, sz, ry: ry || 0 });
  let niches = 0, ledges = 0, grilles = 0, chains = 0, slabs = 0, rubble = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const ch = tileAt(c, r);
      const x = centerX(c), z = centerZ(r);
      const h = cellHash(c, r, 31);
      if (ch === '#') {
        // One piece of wall decor on a wall face that looks onto open floor.
        for (const [dc, dr] of dirs) {
          if (!isOpen(tileAt(c + dc, r + dr))) continue;
          const fx = x + dc * (TILE / 2 + 0.05), fz = z + dr * (TILE / 2 + 0.05);
          const ry = dc !== 0 ? (dc > 0 ? Math.PI / 2 : -Math.PI / 2) : (dr > 0 ? 0 : Math.PI);
          const cs = Math.cos(ry), sn = Math.sin(ry);
          const put = (list, lx, ly, lz, sx, sy, sz) => {
            box(list, fx + lx * cs + lz * sn, ly, fz - lx * sn + lz * cs, sx, sy, sz, ry);
          };
          if (h % 5 === 0 && niches < 20) {
            // Tomb niche: dark recess, two posts, a lintel, a sill and a pale bone detail.
            put(dark, 0, 1.1, -0.02, 1.05, 1.78, 0.1);
            put(dark, -0.62, 1.02, 0.05, 0.2, 2.04, 0.34);
            put(dark, 0.62, 1.02, 0.05, 0.2, 2.04, 0.34);
            put(dark, 0, 2.08, 0.07, 1.56, 0.24, 0.42);
            put(dark, 0, 0.16, 0.16, 1.5, 0.2, 0.5);
            if (h % 2 === 0) put(pale, 0, 1.5, 0.02, 0.3, 0.3, 0.26);
            else put(pale, 0.1, 1.12, 0.02, 0.8, 0.16, 0.16);
            niches++;
          } else if (h % 6 === 1 && ledges < 16) {
            // Candle ledge: shelf, one or two candles and their small warm flames.
            put(pale, 0, 1.42, 0.14, 0.76, 0.1, 0.32);
            put(pale, -0.14, 1.6, 0.17, 0.09, 0.26, 0.09);
            const f1 = { x: fx - 0.14 * cs + 0.17 * sn, z: fz + 0.14 * sn + 0.17 * cs };
            flames.push({ x: f1.x, y: 1.72, z: f1.z, r: 0.055, h: 0.2 });
            if (h % 3 === 0) {
              put(pale, 0.16, 1.56, 0.17, 0.08, 0.18, 0.08);
              const f2 = { x: fx + 0.16 * cs + 0.17 * sn, z: fz - 0.16 * sn + 0.17 * cs };
              flames.push({ x: f2.x, y: 1.65, z: f2.z, r: 0.048, h: 0.17 });
            }
            ledges++;
          } else if (h % 8 === 2 && grilles < 8) {
            // Iron grille: vertical bars and two cross bars on the wall face.
            for (let i = 0; i < 5; i++) put(iron, -0.52 + i * 0.26, 1.1, 0.1, 0.06, 1.95, 0.08);
            put(iron, 0, 0.72, 0.1, 1.2, 0.07, 0.09);
            put(iron, 0, 1.68, 0.1, 1.2, 0.07, 0.09);
            put(dark, 0, 2.14, 0.12, 1.36, 0.16, 0.22);
            grilles++;
          } else if (h % 11 === 3 && chains < 10) {
            // Hanging chain with a small iron weight at the end.
            const len = 0.9 + (h % 5) * 0.24;
            const lx = ((h % 3) - 1) * 0.45;
            put(iron, lx, 3.55 - len / 2, 0.42, 0.055, len, 0.055);
            put(iron, lx, 3.55 - len - 0.06, 0.42, 0.14, 0.14, 0.14);
            chains++;
          }
          break;
        }
        continue;
      }
      if (!isOpen(ch)) continue;
      // Broken slab or rubble at the foot of a wall.
      for (const [dc, dr] of dirs) {
        if (tileAt(c + dc, r + dr) !== '#') continue;
        const dx = dc * 0.72, dz = dr * 0.72;
        const along = dr !== 0; // wall runs along x when the open tile is north or south
        if (h % 4 === 0 && slabs < 26) {
          const sx = along ? 0.56 + (h % 3) * 0.16 : 0.36 + (h % 2) * 0.12;
          const sz = along ? 0.36 + (h % 2) * 0.12 : 0.56 + (h % 3) * 0.16;
          box(pale, x + dx + (along ? ((h % 5) - 2) * 0.08 : 0), 0.05 + (h % 2) * 0.03, z + dz + (along ? 0 : ((h % 5) - 2) * 0.08), sx, 0.12, sz, ((h % 7) - 3) * 0.16);
          slabs++;
        } else if (h % 5 === 1 && rubble < 40) {
          for (let i = 0; i < 2; i++) {
            const hh = h + i * 37;
            box(dark, x + dx + (dc !== 0 ? 0 : ((hh % 5) - 2) * 0.14), 0.09, z + dz + (dc !== 0 ? ((hh % 5) - 2) * 0.14 : 0), 0.2 + (hh % 3) * 0.06, 0.16 + (hh % 2) * 0.05, 0.2 + ((hh >> 1) % 3) * 0.05, hh * 0.02);
            rubble++;
          }
        }
        break;
      }
    }
  }
  // The four tomb alcoves: a stone effigy with an upright sword and a candle beside it.
  for (const a of level.alcoves || []) {
    const ax = centerX(a.col), az = centerZ(a.row);
    const ry = a.rot || 0;
    const cs = Math.cos(ry), sn = Math.sin(ry);
    const put = (list, lx, ly, lz, sx, sy, sz) => {
      box(list, ax + lx * cs + lz * sn, ly, az - lx * sn + lz * cs, sx, sy, sz, ry);
    };
    put(dark, 0, 0.21, 0, 1.06, 0.42, 1.06);
    put(pale, 0, 0.5, 0, 0.84, 0.16, 0.84);
    put(pale, 0, 0.9, 0, 0.54, 0.62, 0.42);
    put(pale, 0, 1.58, 0, 0.72, 0.74, 0.46);
    put(pale, 0, 2.0, 0, 0.92, 0.18, 0.5);
    put(pale, -0.47, 1.56, 0, 0.16, 0.66, 0.22);
    put(pale, 0.47, 1.56, 0, 0.16, 0.66, 0.22);
    put(pale, 0, 2.24, 0, 0.36, 0.42, 0.38);
    put(dark, 0, 2.5, 0, 0.1, 0.18, 0.3);
    put(iron, 0, 1.06, 0.34, 0.1, 1.3, 0.08);
    put(iron, 0, 1.74, 0.34, 0.44, 0.1, 0.1);
    put(pale, -1.02, 1.12, 0.42, 0.44, 0.08, 0.44);
    put(pale, -1.02, 1.32, 0.42, 0.1, 0.3, 0.1);
    const fx = ax - 1.02 * cs + 0.42 * sn, fz = az + 1.02 * sn + 0.42 * cs;
    flames.push({ x: fx, y: 1.52, z: fz, r: 0.06, h: 0.22 });
  }
  // Stone and iron arches over the gateways.
  for (const a of level.arches || []) {
    const ax = centerX(a.col), az = centerZ(a.row);
    const ry = a.rot || 0;
    const cs = Math.cos(ry), sn = Math.sin(ry);
    const at = (lx, ly, lz) => ({ x: ax + lx * cs + lz * sn, y: ly, z: az - lx * sn + lz * cs, ry });
    for (const side of [-1, 1]) {
      dark.push({ ...at(side * 2.3, 1.72, 0), sx: 0.56, sy: 3.44, sz: 0.62 });
      dark.push({ ...at(side * 2.3, 0.22, 0), sx: 0.88, sy: 0.44, sz: 0.92 });
      dark.push({ ...at(side * 2.3, 3.54, 0), sx: 0.7, sy: 0.28, sz: 0.76 });
      iron.push({ ...at(side * 2.3, 2.65, 0), sx: 0.62, sy: 0.14, sz: 0.66 });
    }
    dark.push({ ...at(0, 3.4, 0), sx: 5.6, sy: 0.5, sz: 0.66 });
    iron.push({ ...at(0, 3.72, 0), sx: 4.4, sy: 0.14, sz: 0.46 });
  }
  const matDark = new THREE.MeshLambertMaterial({ color: 0x374648, emissive: 0x0b1616, emissiveIntensity: 0.35, flatShading: true });
  const matPale = new THREE.MeshLambertMaterial({ color: 0x7d8c88, emissive: 0x122220, emissiveIntensity: 0.28, flatShading: true });
  const matIron = new THREE.MeshLambertMaterial({ color: 0x1d2528, emissive: 0x081214, emissiveIntensity: 0.25, flatShading: true });
  const matFlame = new THREE.MeshBasicMaterial({ color: 0xffc46a });
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
  const place = (geo, mat, list, set, shadow) => {
    if (!list.length) return;
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    for (let i = 0; i < list.length; i++) {
      const k = list[i];
      set(k);
      _e.set(k.rx || 0, k.ry || 0, k.rz || 0);
      _q.setFromEuler(_e);
      _m.compose(_p, _q, _s);
      im.setMatrixAt(i, _m);
    }
    im.instanceMatrix.needsUpdate = true;
    im.receiveShadow = !!shadow;
    im.frustumCulled = false;
    group.add(im);
  };
  const boxSet = (k) => { _p.set(k.x, k.y, k.z); _s.set(k.sx, k.sy, k.sz); };
  place(new THREE.BoxGeometry(1, 1, 1), matDark, dark, boxSet, true);
  place(new THREE.BoxGeometry(1, 1, 1), matPale, pale, boxSet, true);
  place(new THREE.BoxGeometry(1, 1, 1), matIron, iron, boxSet, false);
  place(new THREE.ConeGeometry(1, 1, 5), matFlame, flames, (k) => { _p.set(k.x, k.y + k.h * 0.5, k.z); _s.set(k.r, k.h, k.r); }, false);
}

/**
 * Draw the throne decor: grey ash drifts, dark red ember cracks in the basalt floor, tall
 * dark pillar bands, hanging chains, dim orange braziers, the grand dark throne behind
 * the Hollow King, basalt bridge decks with dark kerbs over the ash chasm, dark arches
 * over the gateways and four statue niches in the Hall of Wardens (one per Warden the
 * hero has beaten). Instanced boxes, cones and ash lumps keep the draw cost low.
 */
export function buildThroneDecor(group, level, helper) {
  const { cols, rows, TILE, centerX, centerZ } = helper;
  const tileAt = (c, r) => (r >= 0 && r < rows && c >= 0 && c < cols) ? level.tiles[r][c] : '#';
  const isOpen = (ch) => ch !== '#' && ch !== '~' && ch !== 'P';
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const dark = []; // basalt: bridge decks and kerbs, pillar bands, throne, pedestals, niches
  const black = []; // iron: chains, brazier stands and bowls, statue swords and staves
  const ash = []; // flat grey ash patches beside walls and chasm lips
  const lumps = []; // low ash drifts (squashed icosahedrons)
  const crack = []; // dark red ember cracks in the floor, coals, glyphs
  const bone = [], amber = [], pale = [], ice = []; // statue stone, one list per Warden
  const glow = []; // tiny bright details: statue eyes, gems, ember emblems
  const flame = [], core = []; // dim orange brazier fire and its brighter heart (cones)
  const gem = []; // ember gems on pillars and the throne top (octahedrons)
  const push = (list, x, y, z, sx, sy, sz, ry = 0) => list.push({ x, y, z, sx, sy, sz, ry });
  let chains = 0, drifts = 0, braziers = 0, cracks = 0;
  const addBrazier = (bx, bz) => {
    push(black, bx, 0.05, bz, 0.52, 0.1, 0.52);
    push(black, bx, 0.44, bz, 0.18, 0.8, 0.18);
    push(black, bx, 1.02, bz, 0.3, 0.24, 0.3);
    push(black, bx, 1.16, bz, 0.66, 0.16, 0.66);
    push(black, bx, 1.27, bz, 0.56, 0.1, 0.56);
    push(crack, bx, 1.34, bz, 0.44, 0.08, 0.44);
    flame.push({ x: bx, y: 1.36 + 0.24, z: bz, r: 0.27, h: 0.48 });
    core.push({ x: bx, y: 1.36 + 0.13, z: bz, r: 0.13, h: 0.27 });
  };
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const ch = tileAt(c, r);
      const x = centerX(c), z = centerZ(r);
      const h = cellHash(c, r, 57);
      if (ch === 'P') {
        // Tall dark pillar: basalt foot, mid band, dark capital and an ember gem on top.
        push(dark, x, 0.28, z, 1.58, 0.56, 1.58);
        push(dark, x, 1.94, z, 1.04, 0.32, 1.04);
        push(dark, x, 3.66, z, 1.52, 0.3, 1.52);
        push(crack, x, 3.86, z, 1.16, 0.06, 1.16);
        gem.push({ x, y: 3.98, z, r: 0.17 });
        continue;
      }
      if (ch === '#') {
        for (const [dc, dr] of dirs) {
          if (!isOpen(tileAt(c + dc, r + dr))) continue;
          const fx = x + dc * (TILE / 2 + 0.05), fz = z + dr * (TILE / 2 + 0.05);
          const ry = dc !== 0 ? (dc > 0 ? Math.PI / 2 : -Math.PI / 2) : (dr > 0 ? 0 : Math.PI);
          const cs = Math.cos(ry), sn = Math.sin(ry);
          const put = (list, lx, ly, lz, sx, sy, sz) => push(list, fx + lx * cs + lz * sn, ly, fz - lx * sn + lz * cs, sx, sy, sz, ry);
          if (h % 9 === 4 && chains < 16) {
            // Hanging chain with a heavy iron weight at the end.
            const len = 0.9 + (h % 5) * 0.3;
            const lx = ((h % 3) - 1) * 0.5;
            put(black, lx, 3.55 - len / 2, 0.42, 0.055, len, 0.055);
            put(black, lx, 3.55 - len - 0.07, 0.42, 0.15, 0.15, 0.15);
            chains++;
          } else if (h % 6 === 2) {
            // Cold basalt band along the foot of the wall.
            put(dark, 0, 0.2, 0.14, 1.92, 0.4, 0.28);
          }
          break;
        }
        continue;
      }
      if (ch === '~') continue;
      // Open walkable tile. Bridge deck and dark kerbs where it touches the ash chasm.
      let nearChasm = false;
      for (const [dc, dr] of dirs) {
        if (tileAt(c + dc, r + dr) !== '~') continue;
        push(dark, x + dc * 0.9, 0.19, z + dr * 0.9, dr !== 0 ? 1.98 : 0.16, 0.34, dr !== 0 ? 0.16 : 1.98);
        nearChasm = true;
      }
      if (nearChasm) push(dark, x, 0.03, z, 1.98, 0.06, 1.98);
      if (ch === '.') {
        // Ash drift and a flat ash patch at the foot of a wall.
        for (const [dc, dr] of dirs) {
          if (tileAt(c + dc, r + dr) !== '#') continue;
          if (h % 5 === 0 && drifts < 54) {
            const off = ((h % 5) - 2) * 0.14;
            const ax = x + dc * 0.62 + (dc !== 0 ? 0 : off);
            const az = z + dr * 0.62 + (dc !== 0 ? off : 0);
            lumps.push({ x: ax, y: 0.06, z: az, r: 0.3 + (h % 4) * 0.06, h: 0.16 + (h % 3) * 0.05, ry: h * 0.03 });
            if (h % 2 === 0) push(ash, x + dc * 0.76, 0.034, z + dr * 0.76, dr !== 0 ? 0.8 : 0.34, 0.035, dr !== 0 ? 0.34 : 0.8);
            drifts++;
          }
          if (h % 11 === 3 && braziers < 14) {
            // Dim orange brazier beside the wall.
            addBrazier(x + dc * 0.64, z + dr * 0.64);
            braziers++;
          }
          break;
        }
      }
      // Dark red ember cracks in the basalt floor.
      if ((ch === '.' || ch === 'S' || ch === 'W') && h % 3 === 0 && cracks < 140) {
        const n = 1 + (h % 2);
        for (let i = 0; i < n; i++) {
          const hh = h + i * 53;
          const len = 0.3 + (hh % 5) * 0.14;
          const ox = ((hh % 9) - 4) * 0.16, oz = (((hh >> 2) % 9) - 4) * 0.16;
          push(crack, x + ox, 0.038, z + oz, len, 0.024, 0.06 + (hh % 3) * 0.015, ((hh % 7) - 3) * 0.35);
          cracks++;
        }
      }
    }
  }
  // The grand dark throne against the north wall block, facing south into the arena.
  {
    const wx = centerX(17.5), wz = centerZ(3) + TILE / 2;
    push(dark, wx, 0.1, wz + 0.75, 3.5, 0.2, 1.6);
    push(dark, wx, 0.26, wz + 0.6, 2.95, 0.16, 1.3);
    push(dark, wx, 0.72, wz + 0.55, 2.0, 0.56, 1.1);
    push(crack, wx, 1.02, wz + 0.58, 1.5, 0.05, 0.86);
    push(crack, wx, 1.05, wz + 0.6, 1.14, 0.045, 0.66);
    for (const side of [-1, 1]) {
      push(dark, wx + side * 1.1, 1.28, wz + 0.52, 0.34, 1.36, 1.24);
      push(black, wx + side * 1.1, 2.0, wz + 0.52, 0.4, 0.14, 1.28);
      push(glow, wx + side * 1.1, 2.14, wz + 1.1, 0.14, 0.14, 0.1);
    }
    push(dark, wx, 2.4, wz + 0.08, 2.5, 3.3, 0.34);
    push(dark, wx, 4.06, wz + 0.1, 2.92, 0.32, 0.46);
    for (let i = -2; i <= 2; i++) {
      const hgt = 0.56 - Math.abs(i) * 0.1;
      push(dark, wx + i * 0.56, 4.24 + hgt / 2, wz + 0.1, 0.22, hgt, 0.24);
      push(glow, wx + i * 0.56, 4.28 + hgt, wz + 0.25, 0.1, 0.12, 0.08);
    }
    push(glow, wx, 2.8, wz + 0.27, 0.34, 0.44, 0.08);
    push(core, wx, 3.3, wz + 0.3, 0.09, 0.16, 0.05);
  }
  // Two tall braziers flank the throne, and a ring of ember cracks marks the king's ground.
  addBrazier(centerX(15), centerZ(4) - 0.56);
  addBrazier(centerX(20), centerZ(4) - 0.56);
  {
    const tx = centerX(17.5), tz = centerZ(5.6);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.2;
      const rr = 1.45 + (i % 3) * 0.55;
      const len = 0.5 + (i % 4) * 0.16;
      push(crack, tx + Math.cos(a) * rr, 0.038, tz + Math.sin(a) * rr, len, 0.024, 0.06, -a);
    }
  }
  // Four statue niches in the Hall of Wardens: one effigy for each Warden the hero beat.
  for (const a of level.alcoves || []) {
    const ax = centerX(a.col), az = centerZ(a.row);
    const ry = a.rot || 0;
    const cs = Math.cos(ry), sn = Math.sin(ry);
    const put = (list, lx, ly, lz, sx, sy, sz) => push(list, ax + lx * cs + lz * sn, ly, az - lx * sn + lz * cs, sx, sy, sz, ry);
    // Dark niche backdrop, top slab and two carved side posts.
    put(dark, 0, 1.92, -1.35, 3.0, 3.84, 0.24);
    put(dark, 0, 3.94, -1.3, 3.4, 0.28, 0.5);
    for (const side of [-1, 1]) put(dark, side * 1.62, 1.92, -0.9, 0.3, 3.84, 1.0);
    // Stepped pedestal with an ember glyph on the front.
    put(dark, 0, 0.16, 0, 1.7, 0.32, 1.7);
    put(dark, 0, 0.42, 0, 1.36, 0.2, 1.36);
    put(dark, 0, 0.62, 0, 1.1, 0.22, 1.1);
    put(crack, 0, 0.42, 0.69, 0.44, 0.1, 0.05);
    put(crack, 0, 0.24, 0.86, 0.6, 0.06, 0.05);
    const mat = a.warden === 'bone' ? bone : a.warden === 'herald' ? amber : a.warden === 'cantor' ? pale : ice;
    const by = 0.73;
    // Robe, torso, shoulder plates, arms and head.
    put(mat, 0, by + 0.22, 0, 0.86, 0.44, 0.66);
    put(mat, 0, by + 0.58, 0, 0.72, 1.1, 0.56);
    put(mat, 0, by + 1.52, 0, 0.86, 0.78, 0.58);
    put(mat, 0, by + 1.97, 0, 1.16, 0.22, 0.62);
    for (const side of [-1, 1]) {
      put(mat, side * 0.68, by + 1.84, 0, 0.34, 0.5, 0.5);
      put(mat, side * 0.66, by + 1.2, 0, 0.22, 0.8, 0.28);
    }
    put(mat, 0, by + 2.36, 0, 0.44, 0.46, 0.44);
    for (const side of [-1, 1]) put(glow, side * 0.11, by + 2.38, 0.23, 0.09, 0.07, 0.05);
    if (a.warden === 'bone') {
      // Bone Warden: sword point down and a round shield on the left arm.
      put(black, 0.24, by + 1.1, 0.42, 0.1, 1.34, 0.08);
      put(black, 0.24, by + 1.8, 0.42, 0.46, 0.1, 0.1);
      put(black, 0.24, by + 2.0, 0.42, 0.09, 0.32, 0.09);
      put(mat, -0.62, by + 1.35, 0.34, 0.54, 0.74, 0.12);
      put(glow, -0.62, by + 1.4, 0.41, 0.16, 0.2, 0.04);
      put(black, 0, by + 2.63, 0, 0.5, 0.08, 0.5);
    } else if (a.warden === 'herald') {
      // Bone Herald: horned helm and a tall staff with a glowing sun disc.
      for (const side of [-1, 1]) put(mat, side * 0.3, by + 2.7, 0, 0.12, 0.46, 0.14);
      put(black, 0.78, by + 1.45, 0.3, 0.09, 2.7, 0.09);
      put(glow, 0.78, by + 2.95, 0.3, 0.3, 0.3, 0.1);
      put(crack, 0.78, by + 2.95, 0.36, 0.42, 0.07, 0.05);
      put(black, 0.78, by + 3.14, 0.32, 0.2, 0.22, 0.08);
    } else if (a.warden === 'cantor') {
      // Pale Cantor: tall pointed hood and a raised pale orb.
      put(mat, 0, by + 2.84, -0.02, 0.34, 0.5, 0.34);
      put(mat, 0, by + 3.18, -0.04, 0.22, 0.34, 0.22);
      put(mat, 0, by + 3.44, -0.05, 0.1, 0.22, 0.1);
      put(black, -0.72, by + 1.35, 0.32, 0.08, 1.5, 0.08);
      put(glow, -0.72, by + 2.2, 0.34, 0.26, 0.26, 0.26);
    } else {
      // Crystal Warden: tall ice shards on the shoulders and a broad ice greatsword.
      for (const side of [-1, 1]) {
        put(ice, side * 0.72, by + 2.34, 0, 0.2, 0.74, 0.24);
        put(ice, side * 0.86, by + 2.07, 0, 0.16, 0.5, 0.2);
      }
      put(ice, 0, by + 2.68, -0.02, 0.3, 0.46, 0.3);
      put(ice, 0.26, by + 1.12, 0.44, 0.22, 1.56, 0.1);
      put(black, 0.26, by + 1.86, 0.44, 0.62, 0.12, 0.12);
      put(black, 0.26, by + 2.08, 0.44, 0.1, 0.36, 0.1);
      put(glow, 0.26, by + 0.82, 0.5, 0.12, 0.24, 0.05);
    }
  }
  // Dark stone arches with ember bands over the main gateways.
  for (const a of level.arches || []) {
    const ax = centerX(a.col), az = centerZ(a.row);
    const ry = a.rot || 0;
    const cs = Math.cos(ry), sn = Math.sin(ry);
    const at = (lx, ly, lz) => ({ x: ax + lx * cs + lz * sn, y: ly, z: az - lx * sn + lz * cs, ry });
    for (const side of [-1, 1]) {
      dark.push({ ...at(side * 2.3, 1.72, 0), sx: 0.54, sy: 3.44, sz: 0.6 });
      dark.push({ ...at(side * 2.3, 0.22, 0), sx: 0.86, sy: 0.44, sz: 0.9 });
      dark.push({ ...at(side * 2.3, 3.56, 0), sx: 0.7, sy: 0.28, sz: 0.76 });
      crack.push({ ...at(side * 2.3, 2.62, 0), sx: 0.6, sy: 0.12, sz: 0.65, ry });
    }
    dark.push({ ...at(0, 3.44, 0), sx: 5.6, sy: 0.42, sz: 0.62 });
    black.push({ ...at(0, 3.74, 0), sx: 4.4, sy: 0.14, sz: 0.46 });
  }
  const matDark = new THREE.MeshLambertMaterial({ color: 0x3b4152, emissive: 0x161a26, emissiveIntensity: 0.35, flatShading: true });
  const matBlack = new THREE.MeshLambertMaterial({ color: 0x262b36, emissive: 0x0e1016, emissiveIntensity: 0.25, flatShading: true });
  const matAsh = new THREE.MeshLambertMaterial({ color: 0x7f8796, emissive: 0x1e232c, emissiveIntensity: 0.3, flatShading: true });
  const matCrack = new THREE.MeshLambertMaterial({ color: 0x5e1a0a, emissive: 0x8a260a, emissiveIntensity: 0.7 });
  const matGlow = new THREE.MeshLambertMaterial({ color: 0xffa24a, emissive: 0xff6a20, emissiveIntensity: 1.2 });
  const matFlame = new THREE.MeshLambertMaterial({ color: 0xd8662a, emissive: 0xf0661f, emissiveIntensity: 1.0, flatShading: true });
  const matCore = new THREE.MeshBasicMaterial({ color: 0xffc46a });
  const matBone = new THREE.MeshLambertMaterial({ color: 0xe8e2d2, emissive: 0x26231a, emissiveIntensity: 0.3, flatShading: true });
  const matAmber = new THREE.MeshLambertMaterial({ color: 0xd89a4a, emissive: 0x4a2608, emissiveIntensity: 0.45, flatShading: true });
  const matPale = new THREE.MeshLambertMaterial({ color: 0xb6cde0, emissive: 0x24384a, emissiveIntensity: 0.4, flatShading: true });
  const matIce = new THREE.MeshLambertMaterial({ color: 0x96d4f2, emissive: 0x285a7a, emissiveIntensity: 0.55, flatShading: true });
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
  const place = (geo, mat, list, set, shadow) => {
    if (!list.length) return;
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    for (let i = 0; i < list.length; i++) {
      const k = list[i];
      set(k);
      _e.set(k.rx || 0, k.ry || 0, k.rz || 0);
      _q.setFromEuler(_e);
      _m.compose(_p, _q, _s);
      im.setMatrixAt(i, _m);
    }
    im.instanceMatrix.needsUpdate = true;
    im.receiveShadow = !!shadow;
    im.frustumCulled = false;
    group.add(im);
  };
  const boxSet = (k) => { _p.set(k.x, k.y, k.z); _s.set(k.sx, k.sy, k.sz); };
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  place(unitBox, matDark, dark, boxSet, true);
  place(unitBox, matBlack, black, boxSet, false);
  place(unitBox, matAsh, ash, boxSet, false);
  place(unitBox, matCrack, crack, boxSet, false);
  place(unitBox, matGlow, glow, boxSet, false);
  place(unitBox, matBone, bone, boxSet, true);
  place(unitBox, matAmber, amber, boxSet, true);
  place(unitBox, matPale, pale, boxSet, true);
  place(unitBox, matIce, ice, boxSet, true);
  place(new THREE.IcosahedronGeometry(1, 0), matAsh, lumps, (k) => { _p.set(k.x, k.y, k.z); _s.set(k.r, k.h, k.r * 0.9); }, true);
  place(new THREE.ConeGeometry(1, 1, 5), matFlame, flame, (k) => { _p.set(k.x, k.y + k.h * 0.5, k.z); _s.set(k.r, k.h, k.r); }, false);
  place(new THREE.ConeGeometry(1, 1, 5), matCore, core, (k) => { _p.set(k.x, k.y + k.h * 0.5, k.z); _s.set(k.r, k.h, k.r); }, false);
  place(new THREE.OctahedronGeometry(1, 0), matGlow, gem, (k) => { _p.set(k.x, k.y, k.z); _s.set(k.r, k.r * 1.25, k.r); }, false);
}

export function getTheme(name) {
  return THEMES[name] || THEMES.ashen;
}

/**
 * Draw bone piles, skulls and bone arches for the bones theme.
 * helper: { cols, rows, TILE, centerX(c), centerZ(r) }
 * All shapes go into three InstancedMesh objects: bones, skulls and dark eye sockets.
 */
export function buildBoneDecor(group, level, helper) {
  const { cols, rows, TILE, centerX, centerZ } = helper;
  const tileAt = (c, r) => (r >= 0 && r < rows && c >= 0 && c < cols) ? level.tiles[r][c] : '#';
  const hash = (c, r) => {
    let n = Math.imul(c + 7, 73856093) ^ Math.imul(r + 3, 19349663);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) % 1000;
  };
  // Each entry: position, scale, rotation (Euler radians).
  const bones = [];
  const skulls = [];
  const eyes = [];
  const addBone = (x, y, z, sx, sy, sz, rx, ry, rz) => bones.push({ x, y, z, sx, sy, sz, rx, ry, rz });
  const addSkull = (x, y, z, s, ry) => {
    skulls.push({ x, y, z, s, ry });
    const ox = Math.sin(ry) * 0.17 * s, oz = Math.cos(ry) * 0.17 * s;
    const ex = Math.cos(ry) * 0.075 * s, ez = -Math.sin(ry) * 0.075 * s;
    eyes.push({ x: x + ox + ex, y: y - 0.01 * s, z: z + oz + ez, s, ry });
    eyes.push({ x: x + ox - ex, y: y - 0.01 * s, z: z + oz - ez, s, ry });
  };
  // A low heap of crossed long bones with a skull resting on top.
  const addPile = (x, z, k) => {
    addBone(x, 0.14, z, 0.15, 0.15, 0.86, 0.08, k * 1.7, 0.16);
    addBone(x + 0.1, 0.26, z - 0.08, 0.14, 0.14, 0.78, -0.1, k * 2.3 + 0.6, -0.24);
    addBone(x - 0.1, 0.38, z + 0.05, 0.13, 0.13, 0.72, 0.12, k * 1.1 + 1.3, 0.3);
    addBone(x + 0.3, 0.1, z + 0.22, 0.11, 0.11, 0.5, 0.04, k * 0.9 + 2.1, 0.1);
    addSkull(x + 0.22, 0.3, z + 0.16, 0.9, k * 0.8);
  };
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  let piles = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (tileAt(c, r) !== '.') continue;
      const h = hash(c, r);
      const x = centerX(c), z = centerZ(r);
      // Bone piles and skulls along the edge of the bone pit.
      let pit = null, wall = null;
      for (const [dc, dr] of dirs) {
        const ch = tileAt(c + dc, r + dr);
        if (!pit && ch === '~') pit = { dc, dr };
        if (!wall && ch === '#') wall = { dc, dr };
      }
      if (pit && piles < 30) {
        const off = 0.66;
        const px = x + pit.dc * off + ((h % 5) - 2) * 0.05;
        const pz = z + pit.dr * off;
        if (h % 3 === 0) { addSkull(px, 0.2, pz, 0.95, h * 0.01); piles++; }
        else if (h % 3 === 1) { addPile(px, pz, h * 0.013); piles++; }
        else { addBone(px, 0.12, pz, 0.12, 0.12, 0.66, 0.05, h * 0.02, 0.1); }
        continue;
      }
      if (wall) {
        const off = 0.68;
        const px = x + wall.dc * off, pz = z + wall.dr * off;
        if (h % 11 === 0 && piles < 34) { addPile(px, pz, h * 0.017); piles++; }
        else if (h % 9 === 0) addSkull(px, 0.18, pz, 0.85, h * 0.01);
        else if (h % 14 === 0) addBone(px, 0.11, pz, 0.1, 0.1, 0.6, 0.04, h * 0.02, 0.08);
      }
    }
  }
  // Bone arches over the main gateways: two tall posts, a crossbeam and horn spikes.
  for (const a of level.arches || []) {
    const ax = centerX(a.col), az = centerZ(a.row);
    const ry = a.rot || 0;
    const cs = Math.cos(ry), sn = Math.sin(ry);
    const put = (lx, ly, lz, sx, sy, sz, rx, rz) => addBone(ax + lx * cs + lz * sn, ly, az - lx * sn + lz * cs, sx, sy, sz, rx, ry, rz);
    for (const side of [-1, 1]) {
      put(side * 2.25, 1.55, 0, 0.3, 3.1, 0.32, 0, 0);
      put(side * 2.25, 0.16, 0, 0.52, 0.32, 0.54, 0, 0);
      put(side * 2.25, 3.2, 0, 0.42, 0.26, 0.44, 0, 0);
      put(side * 2.0, 3.62, 0, 0.2, 0.62, 0.22, 0, side * 0.35);
      addSkull(ax + side * 2.25 * cs, 0.52, az - side * 2.25 * sn, 1.15, ry);
    }
    put(0, 3.42, 0, 5.1, 0.34, 0.4, 0, 0);
    put(0, 3.72, 0, 4.2, 0.2, 0.3, 0, 0);
    put(0, 0.0, 0.62, 0.9, 0.2, 0.22, 0.18, 0, 0);
  }

  const mat = new THREE.MeshLambertMaterial({ color: 0xece4cf, flatShading: true });
  const matDark = new THREE.MeshLambertMaterial({ color: 0x201d19 });
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const _m = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _e = new THREE.Euler();
  const _p = new THREE.Vector3();
  const _s = new THREE.Vector3();

  if (bones.length) {
    const im = new THREE.InstancedMesh(unit, mat, bones.length);
    for (let i = 0; i < bones.length; i++) {
      const b = bones[i];
      _p.set(b.x, b.y, b.z);
      _e.set(b.rx || 0, b.ry || 0, b.rz || 0);
      _q.setFromEuler(_e);
      _s.set(b.sx, b.sy, b.sz);
      _m.compose(_p, _q, _s);
      im.setMatrixAt(i, _m);
    }
    im.instanceMatrix.needsUpdate = true;
    im.receiveShadow = true;
    im.frustumCulled = false;
    group.add(im);
  }
  if (skulls.length) {
    const geo = new THREE.IcosahedronGeometry(0.21, 0);
    const im = new THREE.InstancedMesh(geo, mat, skulls.length);
    for (let i = 0; i < skulls.length; i++) {
      const k = skulls[i];
      _p.set(k.x, k.y, k.z);
      _e.set(0.1, k.ry || 0, 0);
      _q.setFromEuler(_e);
      _s.set(k.s, k.s * 0.95, k.s * 1.06);
      _m.compose(_p, _q, _s);
      im.setMatrixAt(i, _m);
    }
    im.instanceMatrix.needsUpdate = true;
    im.frustumCulled = false;
    group.add(im);
  }
  if (eyes.length) {
    const im = new THREE.InstancedMesh(unit, matDark, eyes.length);
    for (let i = 0; i < eyes.length; i++) {
      const k = eyes[i];
      _p.set(k.x, k.y, k.z);
      _e.set(0, k.ry || 0, 0);
      _q.setFromEuler(_e);
      _s.set(0.075 * k.s, 0.1 * k.s, 0.07 * k.s);
      _m.compose(_p, _q, _s);
      im.setMatrixAt(i, _m);
    }
    im.instanceMatrix.needsUpdate = true;
    im.frustumCulled = false;
    group.add(im);
  }
}
