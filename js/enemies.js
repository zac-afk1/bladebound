// Bladebound monsters: data-driven types, chase -> wind-up -> strike / lunge / cast AI,
// hit flash, death, boss and mini boss bar support, and caster projectiles.
// To add a monster: add a type below and a model builder in models-monsters.js or models.js,
// then place it in world.js.

import * as THREE from './vendor/three.module.js';
import * as models from './models.js';
import * as world from './world.js';
import { makeExtraModel, makeHexOrb, makeKingAdornments } from './models-monsters.js';
import {
  openRoomModels, requestEnemyModel, disposeEnemyModel, animateEnemyModel,
  hitEnemyModel, killEnemyModel, setEnemyModelActive, enemyModelInfo,
} from './enemies-models.js';

export const ENEMY_TYPES = {
  slime: {
    kind: 'slime', name: 'Gloom Slime', hp: 26, speed: 2.0, damage: 5, range: 1.45, radius: 0.62,
    aggro: 11.5, xp: 14, windup: 0.5, recover: 0.8, cooldown: 0.55, gold: [1, 3], gearChance: 0.14,
    burst: 0x7bd94e, hover: 0, knockScale: 1.0,
  },
  skeleton: {
    kind: 'skeleton', name: 'Bone Sentry', hp: 48, speed: 2.65, damage: 8, range: 1.85, radius: 0.55,
    aggro: 12.5, xp: 22, windup: 0.44, recover: 0.72, cooldown: 0.5, gold: [2, 5], gearChance: 0.24,
    burst: 0xe9dfc4, hover: 0, knockScale: 1.0,
  },
  bat: {
    kind: 'bat', name: 'Crypt Bat', hp: 20, speed: 4.1, damage: 6, range: 1.5, radius: 0.48,
    aggro: 13, xp: 16, windup: 0.32, recover: 0.62, cooldown: 0.45, gold: [2, 4], gearChance: 0.18,
    burst: 0x9d5fe0, hover: 1.55, knockScale: 1.15,
  },
  // Slow, armoured, hits hard. Long wind-up gives the player time to roll away.
  brute: {
    kind: 'brute', name: 'Brass Sentinel', hp: 96, speed: 1.55, damage: 18, range: 2.35, radius: 0.82,
    aggro: 12.5, xp: 46, windup: 0.92, recover: 1.05, cooldown: 0.95, gold: [6, 11], gearChance: 0.34,
    burst: 0xf2c14e, hover: 0, knockScale: 0.22, ringRadius: 2.85, ringColor: 0xff5a2a,
  },
  // Fast little swarmer: crouches, then leaps at the hero in a straight line.
  imp: {
    kind: 'imp', name: 'Cinder Imp', hp: 15, speed: 4.9, damage: 6, range: 1.35, radius: 0.36,
    aggro: 14, xp: 11, windup: 0.42, recover: 0.55, cooldown: 0.7, gold: [1, 3], gearChance: 0.07,
    burst: 0xff6a2a, hover: 0, knockScale: 1.25,
    lunge: { speed: 12.5, time: 0.3, hit: 1.2 }, ringRadius: 1.55, ringColor: 0xffb23a,
  },
  // Caster: keeps its distance, winds up, then spits one slow hex orb.
  caster: {
    kind: 'caster', name: 'Hex Chanter', hp: 34, speed: 2.35, damage: 11, range: 9.0, radius: 0.5,
    aggro: 15, xp: 30, windup: 0.68, recover: 0.7, cooldown: 1.9, gold: [3, 7], gearChance: 0.28,
    burst: 0xff5ce1, hover: 0.22, knockScale: 1.0,
    keepMin: 5.6, keepMax: 9.5, shot: { speed: 5.2, radius: 0.34, life: 3.2 },
    ringRadius: 1.3, ringColor: 0xff5ce1,
  },
  // Mini boss. Uses the big boss bar, but not the victory flow of the Hollow King.
  warden: {
    kind: 'warden', name: 'The Bone Warden', hp: 165, speed: 2.0, damage: 17, range: 2.7, radius: 0.82,
    aggro: 20, xp: 95, windup: 0.78, recover: 0.92, cooldown: 0.8, gold: [24, 34], gearChance: 0.85,
    burst: 0x7dffd0, hover: 0, knockScale: 0.12, miniBoss: true, staggerResist: true,
    lunge: { speed: 9.5, time: 0.42, hit: 1.67 }, lungeWindup: 0.64, lungeEvery: 2,
    ringRadius: 2.6, ringColor: 0x7dffd0,
  },
  // Level 2 boss: the Bone Warden model in a warm amber coat, bigger and tougher.
  // One slow ground slam: it raises its weapon for a long, telegraphed wind-up (the
  // warning ring is the danger zone), then smashes the floor all around it.
  herald: {
    kind: 'herald', name: 'The Bone Herald', hp: 240, speed: 1.85, damage: 26, range: 2.7, radius: 1.0,
    aggro: 22, xp: 150, windup: 1.15, recover: 1.15, cooldown: 1.0, gold: [36, 48], gearChance: 1,
    burst: 0xffb066, hover: 0, knockScale: 0.05, miniBoss: true, staggerResist: true,
    slam: { radius: 3.2, damage: 26 }, ringRadius: 3.2, ringColor: 0xff8a3c,
    scale: 1.22, tint: 0xff9a6a,
  },
  // Level 3 boss: a hex chanter in a pale frost coat, grown tall and tough.
  // One slow ground slam: it gathers cold for a long, telegraphed wind-up (the warning
  // ring is the danger zone), then lets the cold burst out all around it.
  cantor: {
    kind: 'cantor', name: 'The Pale Cantor', hp: 290, speed: 1.75, damage: 28, range: 2.8, radius: 1.0,
    aggro: 22, xp: 170, windup: 1.25, recover: 1.2, cooldown: 1.05, gold: [40, 54], gearChance: 1,
    burst: 0xbfe8ff, hover: 0, knockScale: 0.05, miniBoss: true, staggerResist: true,
    slam: { radius: 3.4, damage: 28 }, ringRadius: 3.4, ringColor: 0x8fe0ff,
    scale: 1.45, tint: 0xbfe4ff, tintGlow: 0x1c4a66,
  },
  // Level 4 boss: the Brass Sentinel model (black knight) grown into the biggest thing in
  // the arena. Its texture is recoloured: deep blue armour and a bright red plume, so it
  // stands apart from the pale blue floor, the slimes and the skeletons. One slow ground
  // slam, the same as the other level bosses.
  crystal: {
    kind: 'crystal', name: 'The Crystal Warden', hp: 300, speed: 1.8, damage: 28, range: 2.8, radius: 1.0,
    aggro: 22, xp: 180, windup: 1.2, recover: 1.2, cooldown: 1.05, gold: [44, 58], gearChance: 1,
    burst: 0xcdefff, hover: 0, knockScale: 0.05, miniBoss: true, staggerResist: true,
    slam: { radius: 3.4, damage: 28 }, ringRadius: 3.4, ringColor: 0x9fe8ff,
    scale: 1.9, tint: 0x2f5ccc, tintGlow: 0x122a55,
    recolor: { key: 'crystal', body: 0x2348a8, accent: 0xff2f36 },
  },
  // Level 5 boss: the black knight again, tinted hot iron with an ember glow, as big as
  // the Crystal Warden. One slow ground slam (1.2 s wind-up, 30 damage).
  forge: {
    kind: 'forge', name: 'The Forge Warden', hp: 320, speed: 1.8, damage: 30, range: 2.8, radius: 1.0,
    aggro: 22, xp: 210, windup: 1.2, recover: 1.25, cooldown: 1.05, gold: [48, 64], gearChance: 1,
    burst: 0xffb066, hover: 0, knockScale: 0.05, miniBoss: true, staggerResist: true,
    slam: { radius: 3.4, damage: 30 }, ringRadius: 3.4, ringColor: 0xff8a3c,
    scale: 1.9, tint: 0xc98a5c, tintGlow: 0x6b2606,
  },
  // Level 6 boss: the black knight again, dark iron with a cold blue plume, as big as the
  // Forge Warden. One slow ground slam (1.2 s wind-up, 32 damage).
  crypt: {
    kind: 'crypt', name: 'The Warden Smith', hp: 350, speed: 1.8, damage: 32, range: 2.8, radius: 1.0,
    aggro: 22, xp: 230, windup: 1.2, recover: 1.25, cooldown: 1.05, gold: [52, 68], gearChance: 1,
    burst: 0x9fe8ff, hover: 0, knockScale: 0.05, miniBoss: true, staggerResist: true,
    slam: { radius: 3.4, damage: 32 }, ringRadius: 3.4, ringColor: 0x8fe6ff,
    scale: 1.9, tint: 0x4a5f73, tintGlow: 0x1a3a52,
    recolor: { key: 'crypt', body: 0x36444f, accent: 0x7fe0ff },
  },
  // Level 7 boss, the last fight in the game: the black knight made huge (scale 2.1, the
  // biggest enemy), near-black armour with glowing ember cracks and a dark crown added in
  // code (makeKingAdornments). One slow ground slam: 1.4 s wind-up with the warning ring,
  // 36 damage in radius 3.6. Low aggro, so he wakes when the hero steps into the rotunda.
  boss: {
    kind: 'boss', name: 'The Hollow King', hp: 400, speed: 1.8, damage: 36, range: 2.9, radius: 1.05,
    aggro: 15, xp: 320, windup: 1.4, recover: 1.3, cooldown: 1.1, gold: [70, 92], gearChance: 1,
    burst: 0xff7a3c, hover: 0, knockScale: 0.04, boss: true, staggerResist: true, crown: true,
    slam: { radius: 3.6, damage: 36 }, ringRadius: 3.6, ringColor: 0xff6a2a,
    scale: 2.1, tint: 0x3a343a, tintGlow: 0x0e0705,
    recolor: { key: 'throne', body: 0x565060, accent: 0x46343c },
  },
};

// Recolour a shared monster texture one time per kind: a body colour for the armour and a
// bright accent for the red cloth (plume and cape). Cached, so the pixels change once.
const recolorCache = new Map();
function recolorMap(map, rec) {
  const key = rec.key || 'x';
  const hit = recolorCache.get(key);
  if (hit && hit.src === map) return hit.tex;
  try {
    const img = map.image;
    if (!img || !img.width || !img.height) return map;
    const cv = document.createElement('canvas');
    cv.width = img.width; cv.height = img.height;
    const ctx = cv.getContext('2d');
    ctx.drawImage(img, 0, 0);
    const id = ctx.getImageData(0, 0, cv.width, cv.height);
    const p = id.data;
    const body = new THREE.Color(rec.body), accent = new THREE.Color(rec.accent);
    const br = body.r * 255, bg = body.g * 255, bb = body.b * 255;
    const ar = accent.r * 255, ag = accent.g * 255, ab = accent.b * 255;
    for (let i = 0; i < p.length; i += 4) {
      const r = p[i], g = p[i + 1], b = p[i + 2];
      if (r > 80 && r > g * 1.35 && r > b * 1.35) {
        // Red cloth: the bright accent, shaded a little by the old red value.
        const k = 0.72 + 0.45 * Math.min(1, r / 220);
        p[i] = Math.min(255, ar * k); p[i + 1] = Math.min(255, ag * k); p[i + 2] = Math.min(255, ab * k);
      } else {
        // Everything else: the body colour, shaded by the pixel's brightness.
        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        const k = 0.35 + 1.1 * lum;
        p[i] = Math.min(255, br * k + r * 0.05);
        p[i + 1] = Math.min(255, bg * k + g * 0.05);
        p[i + 2] = Math.min(255, bb * k + b * 0.05);
      }
    }
    ctx.putImageData(id, 0, 0);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = map.colorSpace;
    tex.flipY = map.flipY;
    tex.wrapS = map.wrapS;
    tex.wrapT = map.wrapT;
    tex.channel = map.channel;
    tex.needsUpdate = true;
    recolorCache.set(key, { src: map, tex });
    return tex;
  } catch (err) {
    return map;
  }
}

function angDelta(from, to) { return Math.atan2(Math.sin(to - from), Math.cos(to - from)); }
function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }

export class Enemy {
  constructor(spawn, roomDef, index, sceneGroup) {
    this.spawn = spawn;
    this.type = spawn.type;
    this.def = ENEMY_TYPES[spawn.type] || ENEMY_TYPES.slime;
    this.kind = this.def.kind;
    this.name = spawn.name || this.def.name;
    this.room = roomDef;
    this.maxHp = this.def.hp;
    this.hp = this.maxHp;
    this.home = { x: spawn.x, z: spawn.z };
    this.pos = new THREE.Vector3(spawn.x, 0, spawn.z);
    this.radius = this.def.radius;
    this.baseY = this.def.hover || 0;
    // Bosses face south at spawn (the way the hero arrives). The Hollow King sits on his
    // throne looking down the rotunda. Everyone else starts at a random angle.
    this.facing = this.def.boss ? 0 : Math.random() * Math.PI * 2;
    this.state = 'idle';
    this.stateTime = 0;
    this.recoverTimer = 0;
    this.cooldown = 0.45 + Math.random() * 0.5;
    this.knockX = 0;
    this.knockZ = 0;
    this.flash = 0;
    this.flashOn = false;
    this.dead = false;
    this.deadTime = 0;
    this.removeMe = false;
    this.animTime = Math.random() * 6;
    this.phase = index * 1.7 + Math.random() * 0.5;
    // Each monster owns a flank angle around the hero so a pack fans out.
    this.slot = (index * 2.399 + 0.7 + Math.random() * 0.35) % (Math.PI * 2);
    this.allies = null;
    this.attackMode = 'melee';
    this.attackCount = 0;
    this.dashX = 0;
    this.dashZ = 0;
    this.dashLeft = 0;
    this.hitDuringDash = false;
    this.pendingShot = null;

    // Wrapper root: the game moves and rotates this. The visual child is the
    // code-built shape at first, then the real rigged model once it loads.
    this.root = new THREE.Group();
    this.root.name = 'enemy-' + this.kind;
    this.baseScale = this.def.scale || 1;
    this.root.position.set(spawn.x, this.baseY, spawn.z);
    this.root.rotation.y = this.facing;
    sceneGroup.add(this.root);
    this.vis = null;
    this.flashTarget = null;
    this.modelInst = null;
    this.disposed = false;
    this.moved = false;
    this.animActive = true;
    this._useFallback();
    requestEnemyModel(this.def.kind, (inst) => {
      if (!inst || this.disposed || this.dead) { if (inst) disposeEnemyModel(inst); return; }
      this._useReal(inst);
    });
    const ringR = this.def.ringRadius ?? (this.def.range + 0.3);
    this.ring = models.makeWarningRing(ringR, this.def.ringColor ?? (this.def.boss ? 0xff455f : 0xff8a3a));
    this.ring.material = this.ring.material.clone();
    this.ring.visible = false;
    sceneGroup.add(this.ring);
    this._syncRing();
  }

  _useFallback() {
    let fb = null;
    try { fb = makeExtraModel(this.def.kind) || models.makeEnemyModel(this.def.kind); } catch (e) { fb = null; }
    if (!fb) return;
    if (this.vis) this.root.remove(this.vis);
    this._applyTint(fb);
    if (this.baseScale !== 1) fb.scale.setScalar(this.baseScale);
    this._attachCrown(fb);
    this.root.add(fb);
    this.vis = fb;
    this.flashTarget = fb;
  }

  /** The Hollow King wears a dark crown and ember cracks, fitted to the top of his model. */
  _attachCrown(vis) {
    if (!this.def.crown || !vis) return;
    try {
      vis.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(vis);
      const sy = (vis.scale && vis.scale.y) || 1;
      let top = (b.max.y - vis.position.y) / sy;
      if (!(top > 0.6)) top = 2.35;
      // The crown is laid out for a model 2.35 units tall, so stretch it to this model's
      // real height in its own local units (works for the real rig and the stand-in).
      const crown = makeKingAdornments();
      crown.scale.setScalar(top / 2.35);
      vis.add(crown);
    } catch (e) { /* the crown is optional decoration */ }
  }

  /** New colour for a reused model: clone its materials, shift them toward the tint, keep hit flash working. */
  _applyTint(root) {
    const tint = this.def.tint;
    if (!tint || !root) return;
    const col = new THREE.Color(tint);
    const glow = this.def.tintGlow || 0x6a2410;
    const rec = this.def.recolor || null;
    const seen = new Map();
    const out = [];
    root.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      const one = (m) => {
        let c = seen.get(m);
        if (c) return c;
        c = m.clone();
        const painted = !!(rec && m.map);
        if (painted) {
          // Recoloured texture: deep body colour, bright accent on the red cloth.
          c.map = recolorMap(m.map, rec);
          if (c.color) c.color.setHex(0xffffff);
          c.needsUpdate = true;
        } else if (c.color) c.color.multiply(col);
        if (c.emissive) { c.emissive.setHex(glow); c.emissiveIntensity = Math.max(c.emissiveIntensity || 0, painted ? 0.18 : 0.4); }
        c.userData.baseEmissive = c.emissive ? c.emissive.getHex() : 0;
        c.userData.baseEmissiveIntensity = c.emissiveIntensity !== undefined ? c.emissiveIntensity : 1;
        seen.set(m, c);
        out.push(c);
        return c;
      };
      o.material = Array.isArray(o.material) ? o.material.map(one) : one(o.material);
    });
    root.userData.mats = out;
    if (this.modelInst && Array.isArray(this.modelInst.mats)) for (const c of out) this.modelInst.mats.push(c);
  }

  _useReal(inst) {
    if (this.vis) this.root.remove(this.vis);
    this.modelInst = inst;
    this.vis = inst.holder;
    this.flashTarget = inst.holder;
    this._applyTint(inst.holder);
    this._attachCrown(inst.holder);
    this.root.add(inst.holder);
    this.root.scale.setScalar(this.baseScale);
    this.root.rotation.z = 0;
    setEnemyModelActive(inst, this.animActive);
    if (this.flashOn) models.setFlash(inst.holder, true, 0xffffff);
  }

  /** Free the per-enemy copy of the real model and its mixer. */
  dispose() {
    this.disposed = true;
    if (this.modelInst) { disposeEnemyModel(this.modelInst); this.modelInst = null; }
  }

  /** Phone budget: only the nearest few monsters update their rig and cast shadows. */
  setAnimActive(on) {
    this.animActive = on;
    if (this.modelInst) setEnemyModelActive(this.modelInst, on);
  }

  _setFlash(active) {
    if (this.flashTarget) models.setFlash(this.flashTarget, active, 0xffffff);
    this.flashOn = active;
  }

  _syncRing() {
    this.ring.position.set(this.pos.x, 0.06, this.pos.z);
  }

  _enter(state, time = 0) {
    this.state = state;
    this.stateTime = time;
  }

  _windupTime() {
    const def = this.def;
    return this.attackMode === 'lunge' ? (def.lungeWindup ?? def.windup) : def.windup;
  }

  /** Frost Nova slow: speed factor while slowUntil is in the future. */
  _slowFactor() {
    if (performance.now() < (Number(this.slowUntil) || 0)) {
      const m = Number(this.slowMult);
      if (Number.isFinite(m) && m > 0) return m;
    }
    return 1;
  }

  /** True when the next attack should be a lunge. */
  _wantsLunge() {
    const def = this.def;
    if (!def.lunge) return false;
    return def.lungeEvery ? ((this.attackCount + 1) % def.lungeEvery === 0) : true;
  }

  _startWindup() {
    const def = this.def;
    this.attackCount++;
    if (def.shot) this.attackMode = 'cast';
    else if (this._wantsLunge()) this.attackMode = 'lunge';
    else this.attackMode = 'melee';
    this._enter('windup', 0);
    this.ring.visible = true;
    this.ring.scale.setScalar(0.55);
  }

  _strike(ctx, dist, dirX, dirZ, dot) {
    this.ring.visible = false;
    this._enter('recover', 0);
    this.recoverTimer = this.def.recover;
    this.cooldown = this.def.cooldown + Math.random() * 0.25;
    const slam = this.def.slam;
    if (slam) {
      // Slow ground slam: the growing warning ring is the danger zone, all around the monster.
      if (ctx.playing && !ctx.playerDead && dist <= slam.radius + 0.4) {
        if (ctx.onHitPlayer) ctx.onHitPlayer(slam.damage, this, this.pos.x, this.pos.z);
      }
      return;
    }
    // The hero has a 0.5 radius. Attacks land mostly in front of the monster.
    if (ctx.playing && !ctx.playerDead && dist <= this.def.range + 0.55 && (dot >= -0.25 || this.def.boss)) {
      if (ctx.onHitPlayer) ctx.onHitPlayer(this.def.damage, this, this.pos.x, this.pos.z);
    }
  }

  _startDash() {
    this.dashX = Math.sin(this.facing);
    this.dashZ = Math.cos(this.facing);
    this.dashLeft = this.def.lunge.time;
    this.hitDuringDash = false;
    this.ring.visible = false;
    this._enter('dash', 0);
  }

  _cast(ctx) {
    this.ring.visible = false;
    this._enter('recover', 0);
    this.recoverTimer = this.def.recover;
    this.cooldown = this.def.cooldown + Math.random() * 0.4;
    // The manager spawns the orb after this update, so no main.js hook is needed.
    this.pendingShot = { dirX: Math.sin(this.facing), dirZ: Math.cos(this.facing) };
    if (ctx.spawnShot) ctx.spawnShot(this, this.pendingShot.dirX, this.pendingShot.dirZ);
  }

  /** Move a step and lean away from crowded allies so monsters fan out. */
  _stepMove(dx, dz) {
    const allies = this.allies;
    if (allies) {
      let sx = 0, sz = 0;
      for (let i = 0; i < allies.length; i++) {
        const o = allies[i];
        if (o === this || o.dead) continue;
        const ox = this.pos.x - o.pos.x, oz = this.pos.z - o.pos.z;
        const min = this.radius + o.radius + 0.9;
        const d2 = ox * ox + oz * oz;
        if (d2 > 0.0001 && d2 < min * min) {
          const d = Math.sqrt(d2);
          const w = (min - d) / min;
          sx += (ox / d) * w;
          sz += (oz / d) * w;
        }
      }
      if (sx !== 0 || sz !== 0) {
        const dl = Math.hypot(dx, dz) || 0.0001;
        const sl = Math.hypot(sx, sz) || 1;
        const k = (dl * 1.15) / sl;
        dx += sx * k;
        dz += sz * k;
      }
    }
    return world.moveInRoom(this.pos, dx, dz, this.radius, this.room);
  }

  /** Melee chase: head for the hero from far away, then circle to this monster's own spot. */
  _moveChase(dt, ctx, dist, nx, nz) {
    const def = this.def;
    const speed = def.speed * this._slowFactor();
    if (dist > def.aggro * 0.8) {
      const far = this._stepMove(nx * speed * dt, nz * speed * dt);
      if (far) this.moved = true;
      return far;
    }
    const standoff = def.lunge ? Math.max(def.range * 0.85, def.lunge.hit + 0.45) : def.range * 0.8;
    const sx = ctx.playerPos.x + Math.sin(this.slot) * standoff - this.pos.x;
    const sz = ctx.playerPos.z + Math.cos(this.slot) * standoff - this.pos.z;
    const tl = Math.hypot(sx, sz);
    if (tl < 0.3) return true;
    const k = (speed * Math.min(1, tl / 1.1 + 0.3) * dt) / tl;
    const ok = this._stepMove(sx * k, sz * k);
    if (ok) this.moved = true;
    return ok;
  }

  /** Ranged chase: back away when the hero is close, close in when far, strafe in between. */
  _chaseRanged(dt, ctx, dist, nx, nz) {
    const def = this.def;
    let mx = 0, mz = 0;
    const slow = this._slowFactor();
    let sp = def.speed * slow;
    const side = Math.sin(this.animTime * 0.8 + this.phase) >= 0 ? 1 : -1;
    if (dist < def.keepMin) {
      mx = -nx - nz * side * 0.55;
      mz = -nz + nx * side * 0.55;
      sp = def.speed * 1.2 * slow;
    } else if (dist > def.keepMax) {
      mx = nx; mz = nz;
    } else {
      mx = -nz * side * 0.6;
      mz = nx * side * 0.6;
    }
    const l = Math.hypot(mx, mz) || 1;
    const ok = this._stepMove((mx / l) * sp * dt, (mz / l) * sp * dt);
    if (ok) this.moved = true;
    return ok;
  }

  /** Apply damage. Returns { killed }. Direction is used for knockback. */
  takeDamage(amount, dirX, dirZ, knockback, heavy) {
    if (this.dead) return { killed: false };
    const dealt = Math.max(1, Math.round(amount));
    this.hp = Math.max(0, this.hp - dealt);
    this.flash = 0.1;
    if (!this.flashOn) this._setFlash(true);
    hitEnemyModel(this.modelInst);
    const ks = this.def.knockScale ?? 1;
    this.knockX += dirX * knockback * ks;
    this.knockZ += dirZ * knockback * ks;
    if (heavy && !this.def.boss && !this.def.staggerResist) {
      // Finisher staggers normal monsters and interrupts their wind-up or lunge.
      this.ring.visible = false;
      this.dashLeft = 0;
      this._enter('recover', 0);
      this.recoverTimer = 0.34;
      this.cooldown = Math.max(this.cooldown, 0.35);
    }
    if (this.hp <= 0) {
      this._die();
      return { killed: true, dealt };
    }
    return { killed: false, dealt };
  }

  _die() {
    this.dead = true;
    this.state = 'dead';
    this.deadTime = 0;
    this.knockX = 0;
    this.knockZ = 0;
    this.dashLeft = 0;
    this.ring.visible = false;
    if (this.flashOn) this._setFlash(false);
    killEnemyModel(this.modelInst);
  }

  update(dt, ctx) {
    this.allies = ctx.allies || null;
    this.animTime += dt;
    if (this.flash > 0) {
      this.flash -= dt;
      if (this.flash <= 0 && this.flashOn) this._setFlash(false);
    }
    if (this.dead) {
      this.deadTime += dt;
      if (this.modelInst) animateEnemyModel(this.modelInst, dt, { dead: true });
      const t = Math.min(1, this.deadTime / 0.5);
      this.root.scale.setScalar(this.baseScale * (1 - 0.45 * t));
      this.root.position.y = this.baseY - t * 0.55;
      this.root.rotation.z = t * 1.0;
      if (t >= 1) { this.root.visible = false; this.removeMe = true; }
      return;
    }
    this.moved = false;

    const def = this.def;
    const playerPos = ctx.playerPos;
    const dx = playerPos.x - this.pos.x;
    const dz = playerPos.z - this.pos.z;
    const dist = Math.hypot(dx, dz) || 0.001;
    const nx = dx / dist, nz = dz / dist;
    this.cooldown = Math.max(0, this.cooldown - dt);

    // Knockback from sword hits, blocked by walls and props.
    const km = Math.hypot(this.knockX, this.knockZ);
    if (km > 0.03) {
      world.moveInRoom(this.pos, this.knockX * dt, this.knockZ * dt, this.radius, this.room);
      const decay = Math.exp(-7.5 * dt);
      this.knockX *= decay;
      this.knockZ *= decay;
    } else {
      this.knockX = 0; this.knockZ = 0;
    }

    if (this.state === 'idle') {
      if (ctx.playing && !ctx.playerDead && dist < def.aggro) this._enter('chase', 0);
    }

    if (this.state === 'chase') {
      if (!ctx.playing || ctx.playerDead) {
        this._enter('idle', 0);
      } else {
        const targetAngle = Math.atan2(nx, nz);
        const turn = def.shot ? 5 : 7;
        this.facing += angDelta(this.facing, targetAngle) * (1 - Math.exp(-turn * dt));
        if (def.shot) {
          const moved = this._chaseRanged(dt, ctx, dist, nx, nz);
          if (this.cooldown <= 0 && ((dist <= def.range && dist >= 1.2) || (!moved && dist <= def.range + 2))) {
            this._startWindup();
          }
        } else {
          const engage = this._wantsLunge()
            ? def.lunge.speed * def.lunge.time * 0.85 + def.lunge.hit
            : def.range + 0.5;
          if (dist <= engage && this.cooldown <= 0) {
            this._startWindup();
          } else {
            const moved = this._moveChase(dt, ctx, dist, nx, nz);
            // Cornered by props or walls: swing from where it stands.
            if (!moved && this.cooldown <= 0 && dist <= def.range + 0.9 && !this._wantsLunge()) {
              this._startWindup();
            }
          }
        }
      }
    } else if (this.state === 'windup') {
      const wt = this._windupTime();
      // A lunge locks its aim late in the wind-up, so a side roll always beats it.
      const locked = this.attackMode === 'lunge' && this.stateTime >= wt * 0.62;
      if (!locked) {
        const targetAngle = Math.atan2(nx, nz);
        const turn = this.attackMode === 'lunge' ? 6 : 2.5;
        this.facing += angDelta(this.facing, targetAngle) * (1 - Math.exp(-turn * dt));
      }
      this.stateTime += dt;
      const p = clamp(this.stateTime / wt, 0, 1);
      this.ring.scale.setScalar(0.55 + 0.45 * smooth(p));
      this.ring.material.opacity = 0.45 + 0.3 * Math.sin(p * Math.PI) + (this.attackMode === 'lunge' ? 0.12 : 0);
      if (this.stateTime >= wt) {
        if (this.attackMode === 'lunge') {
          this._startDash();
        } else if (this.attackMode === 'cast') {
          this._cast(ctx);
        } else {
          const dot = (nx * Math.sin(this.facing)) + (nz * Math.cos(this.facing));
          this._strike(ctx, dist, nx, nz, dot);
        }
      }
    } else if (this.state === 'dash') {
      const l = def.lunge;
      const step = l.speed * this._slowFactor() * dt;
      const moved = world.moveInRoom(this.pos, this.dashX * step, this.dashZ * step, this.radius, this.room);
      if (moved) this.moved = true;
      this.stateTime += dt;
      this.dashLeft -= dt;
      if (ctx.playing && !ctx.playerDead && !this.hitDuringDash) {
        const px = playerPos.x - this.pos.x, pz = playerPos.z - this.pos.z;
        if (px * px + pz * pz <= l.hit * l.hit) {
          this.hitDuringDash = true;
          if (ctx.onHitPlayer) ctx.onHitPlayer(def.damage, this, this.pos.x - this.dashX * 0.4, this.pos.z - this.dashZ * 0.4);
        }
      }
      if (!moved || this.dashLeft <= 0 || this.hitDuringDash) {
        this.ring.visible = false;
        this._enter('recover', 0);
        this.recoverTimer = def.recover;
        this.cooldown = def.cooldown + Math.random() * 0.25;
      }
    } else if (this.state === 'recover') {
      this.stateTime += dt;
      if (this.stateTime >= this.recoverTimer) this._enter('chase', 0);
    }

    this.root.position.x = this.pos.x;
    this.root.position.z = this.pos.z;
    this.root.rotation.y = this.facing;
    this._syncRing();
    this._animate(dt, dist);
  }

  _animateModel(dt) {
    const t = this.animTime;
    const def = this.def;
    const wt = this._windupTime();
    const wind = this.state === 'windup' ? clamp(this.stateTime / wt, 0, 1) : 0;
    // Bat and caster hover; keep their old bob and wind-up lift on the wrapper.
    if (this.kind === 'bat') {
      let y = this.baseY + Math.sin(t * 3.1 + this.phase) * 0.12;
      if (this.state === 'windup') y = this.baseY + 0.2 + 0.25 * smooth(wind);
      else if (this.state === 'recover' || this.state === 'dash') y = this.baseY - 0.25;
      this.root.position.y = y;
    } else if (this.kind === 'caster') {
      let y = this.baseY + Math.sin(t * 2.1 + this.phase) * 0.09;
      if (this.state === 'windup') y += 0.26 * smooth(wind);
      this.root.position.y = y;
    } else {
      this.root.position.y = 0;
    }
    const chasing = this.state === 'chase';
    animateEnemyModel(this.modelInst, dt, {
      state: this.state, dead: this.dead,
      windupTime: this._windupTime(),
      speed: def.speed,
      moving: chasing && this.moved !== false,
    });
  }

  _animate(dt, dist) {
    if (this.modelInst) { this._animateModel(dt); return; }
    const u = (this.vis && this.vis.userData) || {};
    if (!u.rig) return;
    const t = this.animTime;
    const def = this.def;
    const wt = this._windupTime();
    const wind = this.state === 'windup' ? clamp(this.stateTime / wt, 0, 1) : 0;
    const recT = this.state === 'recover' ? clamp(this.stateTime / 0.24, 0, 1) : 0;
    const chasing = this.state === 'chase';
    const dashing = this.state === 'dash';

    if (this.kind === 'slime') {
      const body = u.body;
      const hopRate = chasing ? 7.2 : 3.2;
      const hop = Math.abs(Math.sin(t * hopRate + this.phase));
      u.rig.position.set(0, 0, 0);
      u.rig.rotation.set(0, 0, 0);
      body.position.y = 0.3 + (chasing ? hop * 0.16 : 0.02 + Math.sin(t * 2.4) * 0.025);
      const squish = chasing ? 0.86 + hop * 0.15 : 0.88;
      body.scale.set(1.04 - (hop - 0.5) * 0.08, squish, 1.04 - (hop - 0.5) * 0.08);
      if (this.state === 'windup') {
        u.rig.position.y = -0.05 - wind * 0.1;
        u.rig.rotation.x = -0.18 * wind;
        body.scale.set(1.16, 0.68 + wind * 0.1, 1.16);
      } else if (this.state === 'recover') {
        const lunge = Math.max(0, 1 - recT);
        u.rig.position.z = lunge * 0.42;
        u.rig.position.y = lunge * 0.18;
        u.rig.rotation.x = lunge * 0.55;
        body.scale.set(0.94, 1.14, 0.94);
      }
      this.root.position.y = 0;
    } else if (this.kind === 'bat') {
      const flapSpeed = this.state === 'windup' ? 18 : (chasing ? 12 : 6);
      const flap = Math.sin(t * flapSpeed + this.phase);
      u.wingL.rotation.z = 0.22 + flap * 0.6;
      u.wingR.rotation.z = -0.22 - flap * 0.6;
      u.rig.position.set(0, 0, 0);
      u.rig.rotation.set(0, 0, 0);
      u.head.rotation.set(0.35 * wind, 0, 0);
      let y = this.baseY + Math.sin(t * 3.1 + this.phase) * 0.12;
      if (this.state === 'windup') {
        y = this.baseY + 0.2 + 0.25 * smooth(wind);
        u.rig.rotation.x = 0.25 * smooth(wind);
        u.wingL.rotation.z = 0.7;
        u.wingR.rotation.z = -0.7;
      } else if (this.state === 'recover') {
        const lunge = Math.max(0, 1 - recT);
        u.rig.position.z = lunge * 0.65;
        u.rig.position.y = -lunge * 0.5;
        u.rig.rotation.x = lunge * 0.65;
        y = this.baseY - lunge * 0.6;
      }
      u.rig.position.y += Math.sin(t * 5 + this.phase) * 0.04;
      this.root.position.y = y;
    } else if (this.kind === 'imp') {
      const stride = chasing ? Math.sin(t * 15 + this.phase) : 0;
      u.rig.position.set(0, chasing ? Math.abs(Math.sin(t * 15 + this.phase)) * 0.1 : Math.sin(t * 3.2 + this.phase) * 0.02, 0);
      u.rig.rotation.set(chasing ? 0.2 : 0.04, 0, stride * 0.06);
      u.head.rotation.set(-0.06 + Math.sin(t * 2.6 + this.phase) * 0.05, Math.sin(t * 1.9 + this.phase) * 0.25, 0);
      u.legs[0].rotation.x = -stride * 0.95;
      u.legs[1].rotation.x = stride * 0.95;
      u.armL.rotation.set(-0.5 - stride * 0.5, 0, 0.35);
      u.armR.rotation.set(-0.5 + stride * 0.5, 0, -0.35);
      u.tail.rotation.y = Math.sin(t * (chasing ? 9 : 3.4) + this.phase) * 0.5;
      u.tail.rotation.x = 0.1 + 0.3 * wind;
      if (this.state === 'windup') {
        const e = smooth(wind);
        u.rig.position.y = -0.14 * e;
        u.rig.rotation.x = -0.32 * e;
        u.rig.rotation.z = 0;
        u.legs[0].rotation.x = 0.85 * e;
        u.legs[1].rotation.x = -0.85 * e;
        u.armL.rotation.x = 0.5 * e; u.armR.rotation.x = 0.5 * e;
        u.head.rotation.x = -0.25 * e;
        u.tail.rotation.x = 0.1 + 0.9 * e;
      } else if (dashing) {
        u.rig.position.y = 0.1;
        u.rig.rotation.x = 0.8;
        u.rig.rotation.z = 0;
        u.legs[0].rotation.x = 1.0; u.legs[1].rotation.x = 0.75;
        u.armL.rotation.x = -1.5; u.armR.rotation.x = -1.5;
        u.head.rotation.x = -0.35;
        u.tail.rotation.x = -0.15;
      } else if (this.state === 'recover') {
        const e = smooth(recT);
        u.rig.rotation.x = 0.8 * (1 - e);
        u.rig.position.y = 0.06 * (1 - e);
        u.armL.rotation.x = -1.5 + 1.0 * e; u.armR.rotation.x = -1.5 + 1.0 * e;
        u.legs[0].rotation.x = 0.8 * (1 - e); u.legs[1].rotation.x = 0.6 * (1 - e);
      }
      this.root.position.y = 0;
    } else if (this.kind === 'caster') {
      let y = this.baseY + Math.sin(t * 2.1 + this.phase) * 0.09;
      u.rig.position.set(0, 0, 0);
      u.rig.rotation.set(chasing ? 0.07 : 0, 0, Math.sin(t * 1.5 + this.phase) * 0.045);
      u.head.rotation.set(Math.sin(t * 1.8 + this.phase) * 0.06, Math.sin(t * 1.1 + this.phase) * 0.12, 0);
      let raise = 0;
      let thrust = 0;
      if (this.state === 'windup') { raise = smooth(wind); y += 0.26 * raise; }
      else if (this.state === 'recover') { thrust = 1 - smooth(recT); }
      const armX = -0.55 - 1.45 * raise - 0.65 * thrust;
      u.armL.rotation.set(armX, 0, 0.6 - 0.45 * raise);
      u.armR.rotation.set(armX, 0, -0.6 + 0.45 * raise);
      let orbS = 1;
      if (this.state === 'windup') orbS = 1 + 0.75 * raise + Math.sin(t * 22) * 0.05;
      else if (this.state === 'recover') orbS = 0.55 + 0.45 * smooth(recT);
      u.orb.scale.setScalar(Math.max(0.25, orbS));
      u.orb.position.set(0, 1.18 + 0.3 * raise + Math.sin(t * 4.2) * 0.04, 0.5 + 0.26 * raise + 0.3 * thrust);
      u.orb.rotation.y = t * 2.4;
      u.orb.rotation.x = t * 1.3;
      for (let i = 0; i < u.motes.length; i++) {
        const m = u.motes[i];
        const a = t * (1.2 + i * 0.35) + m.userData.phase;
        m.position.set(Math.cos(a) * m.userData.radius, m.userData.baseY + Math.sin(a * 1.7) * 0.16, Math.sin(a) * m.userData.radius);
      }
      this.root.position.y = y;
    } else if (this.kind === 'brute' || this.kind === 'warden' || this.kind === 'herald' || this.kind === 'cantor' || this.kind === 'crystal' || this.kind === 'forge' || this.kind === 'crypt' || this.kind === 'boss') {
      // Heavy walkers: brute slam and warden slam / lunge share one rig.
      const isBrute = this.kind === 'brute';
      const rate = isBrute ? 4.8 : 6.4;
      const stride = chasing ? Math.sin(t * rate + this.phase) : 0;
      const bounce = chasing ? Math.abs(Math.sin(t * rate + this.phase)) * (isBrute ? 0.07 : 0.06) : 0;
      u.rig.position.set(0, bounce, 0);
      u.rig.rotation.set(0, 0, stride * (isBrute ? 0.045 : 0.035));
      u.torso.rotation.set(0.06 + (chasing ? 0.07 : 0), -stride * 0.1, 0);
      u.head.rotation.set(0.03, Math.sin(t * 1.5 + this.phase) * 0.14, 0);
      u.legs[0].rotation.x = -stride * 0.55;
      u.legs[1].rotation.x = stride * 0.55;
      u.armL.rotation.set(-0.16 + stride * 0.24, 0, 0.16);
      u.armR.rotation.set(-0.42 - stride * 0.24, 0, -0.14);
      const weapon = u.weapon || null;
      if (weapon) weapon.rotation.set(0.36, 0, 0);
      if (u.cape) u.cape.rotation.x = 0.14 + 0.08 * Math.sin(t * 2.2 + this.phase) + 0.2 * (chasing ? 1 : 0) + 0.3 * wind;
      const lungeWind = this.state === 'windup' && this.attackMode === 'lunge' ? wind : 0;
      const slamWind = this.state === 'windup' && this.attackMode !== 'lunge' ? wind : 0;

      if (slamWind > 0) {
        const e = smooth(slamWind);
        u.rig.position.y = 0.08 * e;
        u.torso.rotation.x = 0.06 - 0.26 * e;
        u.armL.rotation.x = -0.16 - 1.5 * e;
        u.armR.rotation.x = -0.42 - 2.2 * e;
        u.armL.rotation.z = 0.16 + 0.1 * e;
        u.armR.rotation.z = -0.14 - 0.12 * e;
        if (weapon) weapon.rotation.x = 0.36 + 0.72 * e;
        u.head.rotation.x = -0.12 * e;
        u.legs[0].rotation.x = 0.22 * e;
        u.legs[1].rotation.x = -0.22 * e;
        if (u.core) {
          const cs = 1 + 0.45 * e + Math.sin(t * 24) * 0.08;
          u.core.scale.set(cs, cs * 1.2, 0.55 + 0.2 * e);
        }
      } else if (lungeWind > 0) {
        const e = smooth(lungeWind);
        u.rig.position.y = -0.14 * e;
        u.torso.rotation.x = 0.06 + 0.34 * e;
        u.legs[0].rotation.x = 0.55 * e;
        u.legs[1].rotation.x = -0.55 * e;
        u.armL.rotation.x = -0.16 - 0.95 * e;
        u.armL.rotation.z = 0.16 + 0.15 * e;
        u.armR.rotation.x = -0.42 + 0.85 * e;
        if (weapon) weapon.rotation.x = 0.36 - 0.75 * e;
        u.head.rotation.x = 0.08 * e;
        if (u.core) u.core.scale.set(1, 1.2, 0.55);
      } else if (dashing) {
        u.rig.position.y = 0.1;
        u.rig.rotation.x = 0.34;
        u.torso.rotation.x = 0.2;
        u.legs[0].rotation.x = 0.9;
        u.legs[1].rotation.x = -0.5;
        u.armL.rotation.x = -1.2;
        u.armR.rotation.x = -0.95;
        if (weapon) weapon.rotation.x = 0.95;
        if (u.core) u.core.scale.set(1, 1.2, 0.55);
      } else if (this.state === 'recover') {
        const e = smooth(recT);
        u.armR.rotation.x = -1.25 + 0.83 * e;
        u.armL.rotation.x = -0.8 + 0.64 * e;
        if (weapon) weapon.rotation.x = 0.95 - 0.59 * e;
        u.torso.rotation.x = 0.06 + 0.2 * (1 - e);
        u.legs[0].rotation.x = 0.22 * (1 - e);
        u.legs[1].rotation.x = -0.22 * (1 - e);
        if (u.core) u.core.scale.set(1, 1.2, 0.55);
      } else if (u.core) {
        u.core.scale.set(1, 1.2, 0.55);
      }
      this.root.position.y = 0;
    } else {
      // Skeleton and boss share the same joint rig.
      const legs = u.legs;
      const stride = chasing ? Math.sin(t * 8.5 + this.phase) : 0;
      u.rig.position.set(0, Math.abs(Math.sin(t * 8.5 + this.phase)) * 0.055 * (chasing ? 1 : 0), 0);
      u.rig.rotation.set(0, 0, 0);
      u.rig.rotation.z = stride * 0.035;
      u.torso.rotation.set(0.05, 0, 0);
      u.head.rotation.set(0, Math.sin(t * 2.2 + this.phase) * 0.2, 0);
      if (legs[0]) legs[0].rotation.x = -stride * 0.6;
      if (legs[1]) legs[1].rotation.x = stride * 0.6;
      u.armL.rotation.set(-0.14 + stride * 0.22, 0, 0.16);
      u.armR.rotation.set(-0.38 - stride * 0.25, 0, -0.14);
      u.sword.rotation.set(0.42, 0, 0);
      if (u.cape) u.cape.rotation.x = 0.2 + 0.08 * Math.sin(t * 2.6) + 0.28 * (chasing ? 1 : 0) + 0.25 * wind;

      if (this.state === 'windup') {
        const e = smooth(wind);
        u.rig.position.y = 0.06 * e;
        u.armR.rotation.x = -0.38 - 2.2 * e;
        u.armR.rotation.z = -0.14 - 0.15 * e;
        u.sword.rotation.x = 0.42 + 0.62 * e;
        u.torso.rotation.x = -0.1 * e;
        u.torso.rotation.y = 0.18 * e;
        u.head.rotation.x = -0.08 * e;
        if (legs[0]) legs[0].rotation.x = 0.2 * e;
        if (legs[1]) legs[1].rotation.x = -0.2 * e;
      } else if (this.state === 'recover') {
        const e = smooth(recT);
        u.armR.rotation.x = -2.58 + 2.15 * e;
        u.armR.rotation.z = -0.14;
        u.sword.rotation.x = 1.04 - 0.55 * e;
        u.torso.rotation.x = 0.2 * (1 - e);
        u.torso.rotation.y = 0.18 * (1 - e);
        u.head.rotation.x = 0.1 * (1 - e);
        if (legs[0]) legs[0].rotation.x = 0.25 * (1 - e);
        if (legs[1]) legs[1].rotation.x = -0.25 * (1 - e);
      }
      this.root.position.y = 0;
    }
  }
}

export class EnemyManager {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'enemies';
    scene.add(this.group);
    this.enemies = [];
    this.shots = [];
    this.roomDef = null;
  }

  clear() {
    for (const e of this.enemies) {
      e.dispose();
      this.group.remove(e.root);
      this.group.remove(e.ring);
      e.ring.material.dispose();
    }
    this.enemies.length = 0;
    for (const s of this.shots) this.group.remove(s.root);
    this.shots.length = 0;
    openRoomModels(null); // drop every cached monster file when no room shows monsters
  }

  /** Spawn the enemies listed in a room definition. Skips a defeated boss. */
  spawnRoom(roomDef, state) {
    for (const e of this.enemies) {
      e.dispose();
      this.group.remove(e.root);
      this.group.remove(e.ring);
      e.ring.material.dispose();
    }
    this.enemies.length = 0;
    for (const s of this.shots) this.group.remove(s.root);
    this.shots.length = 0;
    this.roomDef = roomDef;
    // Start loading this room's monster models (and the next rooms' after a beat).
    openRoomModels(roomDef);
    (roomDef.enemies || []).forEach((spawn, index) => {
      if (spawn.type === 'boss' && state && state.flags && state.flags.bossDefeated) return;
      this.enemies.push(new Enemy(spawn, roomDef, index, this.group));
    });
    return this.enemies;
  }

  /** Model loader state for tests and the debug hook. */
  modelInfo() { return enemyModelInfo(); }

  aliveCount() {
    let n = 0;
    for (const e of this.enemies) if (!e.dead) n++;
    return n;
  }

  /** The main boss if present, otherwise a living mini boss (for the boss bar). */
  getBoss() {
    let mini = null;
    for (const e of this.enemies) {
      if (e.dead) continue;
      if (e.def.boss) return e;
      if (e.def.miniBoss && !mini) mini = e;
    }
    return mini;
  }

  findNearest(pos, maxDist) {
    let best = null;
    let bestD = maxDist * maxDist;
    for (const e of this.enemies) {
      if (e.dead) continue;
      const dx = e.pos.x - pos.x, dz = e.pos.z - pos.z;
      const d = dx * dx + dz * dz;
      if (d < bestD) { bestD = d; best = e; }
    }
    return best;
  }

  /** Called by a caster at the end of its wind-up. */
  spawnShot(enemy, dirX, dirZ) {
    const cfg = enemy.def.shot;
    if (!cfg) return;
    const root = makeHexOrb(cfg.radius);
    const sx = enemy.pos.x + dirX * 0.65;
    const sz = enemy.pos.z + dirZ * 0.65;
    const sy = 1.15;
    root.position.set(sx, sy, sz);
    this.group.add(root);
    this.shots.push({
      root, x: sx, z: sz, y: sy,
      vx: dirX * cfg.speed, vz: dirZ * cfg.speed,
      life: cfg.life, radius: cfg.radius, damage: enemy.def.damage,
      owner: enemy, room: enemy.room, age: 0, spin: Math.random() * 6,
    });
  }

  _updateShots(dt, ctx) {
    if (this.shots.length === 0) return;
    const colliders = world.getActiveColliders();
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i];
      s.age += dt;
      s.life -= dt;
      s.x += s.vx * dt;
      s.z += s.vz * dt;
      s.root.position.set(s.x, s.y + Math.sin(s.age * 7 + s.spin) * 0.08, s.z);
      s.root.rotation.y = s.age * 5 + s.spin;
      let dead = s.life <= 0;
      const r = s.room;
      if (s.x < r.x1 + 0.3 || s.x > r.x2 - 0.3 || s.z < r.z1 + 0.3 || s.z > r.z2 - 0.3) dead = true;
      if (!dead) {
        for (let c = 0; c < colliders.length; c++) {
          const col = colliders[c];
          if (col.active === false) continue;
          const dx = s.x - col.x, dz = s.z - col.z;
          const rr = col.r + s.radius * 0.5;
          if (dx * dx + dz * dz < rr * rr) { dead = true; break; }
        }
      }
      if (!dead && ctx.playing && !ctx.playerDead) {
        const dx = ctx.playerPos.x - s.x, dz = ctx.playerPos.z - s.z;
        const rr = 0.5 + s.radius * 0.55;
        if (dx * dx + dz * dz < rr * rr) {
          dead = true;
          if (ctx.onHitPlayer) ctx.onHitPlayer(s.damage, s.owner, s.x - s.vx * 0.08, s.z - s.vz * 0.08);
        }
      }
      if (dead) {
        this.group.remove(s.root);
        this.shots.splice(i, 1);
      }
    }
  }

  update(dt, ctx) {
    ctx.allies = this.enemies;
    // Phone budget: only the 6 nearest living monsters animate their rig and cast shadows.
    const live = this.enemies.filter((e) => !e.dead);
    let animSet = null;
    if (live.length > 6 && ctx.playerPos) {
      const px = ctx.playerPos.x, pz = ctx.playerPos.z;
      live.sort((a, b) => {
        const da = (a.pos.x - px) * (a.pos.x - px) + (a.pos.z - pz) * (a.pos.z - pz);
        const db = (b.pos.x - px) * (b.pos.x - px) + (b.pos.z - pz) * (b.pos.z - pz);
        return da - db;
      });
      animSet = new Set(live.slice(0, 6));
    }
    for (const e of live) e.setAnimActive(!animSet || animSet.has(e));
    for (const e of this.enemies) {
      e.update(dt, ctx);
      if (e.pendingShot) {
        if (!ctx.spawnShot) this.spawnShot(e, e.pendingShot.dirX, e.pendingShot.dirZ);
        e.pendingShot = null;
      }
    }

    // Keep bodies from stacking on each other.
    for (let i = 0; i < this.enemies.length; i++) {
      const a = this.enemies[i];
      if (a.dead) continue;
      for (let j = i + 1; j < this.enemies.length; j++) {
        const b = this.enemies[j];
        if (b.dead) continue;
        const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z;
        const d = Math.hypot(dx, dz);
        const minD = a.radius + b.radius;
        if (d > 0.0001 && d < minD) {
          const push = (minD - d) * 0.5;
          const nx = dx / d, nz = dz / d;
          world.moveInRoom(a.pos, -nx * push, -nz * push, a.radius, a.room);
          world.moveInRoom(b.pos, nx * push, nz * push, b.radius, b.room);
        }
      }
    }

    this._updateShots(dt, ctx);

    this.enemies = this.enemies.filter((e) => {
      if (!e.removeMe) return true;
      e.dispose();
      this.group.remove(e.root);
      this.group.remove(e.ring);
      e.ring.material.dispose();
      return false;
    });
  }

  /**
   * Damage every living enemy in the sword cone.
   * ctx must provide onEnemyHit(enemy, damage, heavy, killed) and onEnemyKilled(enemy).
   */
  hitArc(origin, dirX, dirZ, range, arcCos, damage, knockback, heavy, ctx) {
    let hits = 0;
    for (const e of this.enemies) {
      if (e.dead) continue;
      const dx = e.pos.x - origin.x, dz = e.pos.z - origin.z;
      const dist = Math.hypot(dx, dz);
      if (dist > range + e.radius) continue;
      if (dist > e.radius + 0.7) {
        const dot = (dx * dirX + dz * dirZ) / Math.max(0.001, dist);
        if (dot < arcCos) continue;
      }
      const nx = dist > 0.001 ? dx / dist : dirX;
      const nz = dist > 0.001 ? dz / dist : dirZ;
      const result = e.takeDamage(damage * (0.93 + Math.random() * 0.14), nx, nz, knockback, heavy);
      hits++;
      if (ctx.onEnemyHit) ctx.onEnemyHit(e, result.dealt || Math.round(damage), heavy, result.killed);
      if (result.killed && ctx.onEnemyKilled) ctx.onEnemyKilled(e);
    }
    return hits;
  }
}
