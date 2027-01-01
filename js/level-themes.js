// Bladebound level themes: colours, sky and decoration per dungeon look.
// ashen (level 1): dark blue stone with warm ashen torches.
// bones (level 2): bone white stone, cold pale light, dust, skulls and bone piles.
// Theme props are drawn in code with three instanced meshes, so the draw cost stays low.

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
    chasmLip: 0x12100c,
    chasmSheen: 0x8b8574,
    chasmEmissive: 0x3a362c,
    chasmGlow: 0.85,
    torchLight: 0xbfe0ff,
    torchIntensity: 13,
    coldFlame: true,
    sky: 0x0e131c,
  },
};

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
