// Bladebound level themes: colours, sky and decoration per dungeon look.
// ashen (level 1): dark blue stone with warm ashen torches.
// bones (level 2): bone white stone, cold pale light, dust, skulls and bone piles.
// ossuary (level 3): the bone library below, cooler stone, wall niches of skulls, bone stacks.
// crystal (level 4): ice caves, cold blue-white stone, ice stalagmites, frost and crevasses.
// ember (level 5): the forge below, dark basalt and iron, a warm floor with ember glow
// lines, anvils, slag piles and lava channels with glowing edges.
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
    // A lava channel: a hot bright edge (the lip glows), then the dark molten floor far
    // below, like the crevasse drop in the other themes.
    chasmLip: 0xff7a1e,
    chasmLipEmissive: 0xff5a10,
    chasmLipGlow: 0.9,
    chasmSheen: 0x6a1a08,
    chasmEmissive: 0x4a1204,
    chasmGlow: 1.0,
    chasmRimY: 0.035,
    chasmY: 0.06,
    chasmInset: 1.0,
    torchLight: 0xff7a30,
    torchIntensity: 16,
    coldFlame: false,
    sky: 0x120806,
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
  const matIron = new THREE.MeshLambertMaterial({ color: 0x2c2629, emissive: 0x120806, emissiveIntensity: 0.2, flatShading: true });
  const matStone = new THREE.MeshLambertMaterial({ color: 0x6a5a52, emissive: 0x1c100a, emissiveIntensity: 0.25, flatShading: true });
  const matGlow = new THREE.MeshLambertMaterial({ color: 0xff7a22, emissive: 0xff5a10, emissiveIntensity: 0.95 });
  const matSlag = new THREE.MeshLambertMaterial({ color: 0x261d1b, flatShading: true });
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
