// Bladebound monsters: data-driven types, simple chase -> wind-up -> strike AI, hit flash, death.
// To add a monster: add a type below and a model builder in models.js, then place it in world.js.

import * as THREE from './vendor/three.module.js';
import * as models from './models.js';
import * as world from './world.js';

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
  boss: {
    kind: 'boss', name: 'The Hollow King', hp: 190, speed: 2.15, damage: 14, range: 2.45, radius: 0.9,
    aggro: 20, xp: 120, windup: 0.62, recover: 0.95, cooldown: 0.62, gold: [32, 42], gearChance: 1,
    burst: 0xc27bff, hover: 0, knockScale: 0.25, boss: true,
  },
};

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
    this.facing = Math.random() * Math.PI * 2;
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

    this.root = models.makeEnemyModel(this.def.kind);
    this.baseScale = this.root.scale.x;
    this.root.position.set(spawn.x, this.baseY, spawn.z);
    this.root.rotation.y = this.facing;
    sceneGroup.add(this.root);
    this.ring = models.makeWarningRing(this.def.range + 0.3, this.def.boss ? 0xff455f : 0xff8a3a);
    this.ring.material = this.ring.material.clone();
    this.ring.visible = false;
    sceneGroup.add(this.ring);
    this._syncRing();
  }

  _setFlash(active) {
    models.setFlash(this.root, active, 0xffffff);
    this.flashOn = active;
  }

  _syncRing() {
    this.ring.position.set(this.pos.x, 0.06, this.pos.z);
  }

  _enter(state, time = 0) {
    this.state = state;
    this.stateTime = time;
  }

  _startWindup() {
    this._enter('windup', 0);
    this.ring.visible = true;
    this.ring.scale.setScalar(0.55);
  }

  _strike(ctx, dist, dirX, dirZ, dot) {
    this.ring.visible = false;
    this._enter('recover', 0);
    this.recoverTimer = this.def.recover;
    this.cooldown = this.def.cooldown + Math.random() * 0.25;
    // The hero has a 0.5 radius. Attacks land mostly in front of the monster.
    if (ctx.playing && !ctx.playerDead && dist <= this.def.range + 0.55 && (dot >= -0.25 || this.def.boss)) {
      if (ctx.onHitPlayer) ctx.onHitPlayer(this.def.damage, this, this.pos.x, this.pos.z);
    }
  }

  /** Apply damage. Returns { killed }. Direction is used for knockback. */
  takeDamage(amount, dirX, dirZ, knockback, heavy) {
    if (this.dead) return { killed: false };
    const dealt = Math.max(1, Math.round(amount));
    this.hp = Math.max(0, this.hp - dealt);
    this.flash = 0.1;
    if (!this.flashOn) this._setFlash(true);
    const ks = this.def.knockScale ?? 1;
    this.knockX += dirX * knockback * ks;
    this.knockZ += dirZ * knockback * ks;
    if (heavy && !this.def.boss) {
      // Finisher staggers normal monsters and interrupts their wind-up.
      this.ring.visible = false;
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
    this.ring.visible = false;
    if (this.flashOn) this._setFlash(false);
  }

  update(dt, ctx) {
    this.animTime += dt;
    if (this.flash > 0) {
      this.flash -= dt;
      if (this.flash <= 0 && this.flashOn) this._setFlash(false);
    }
    if (this.dead) {
      this.deadTime += dt;
      const t = Math.min(1, this.deadTime / 0.5);
      this.root.scale.setScalar(this.baseScale * (1 - 0.45 * t));
      this.root.position.y = this.baseY - t * 0.55;
      this.root.rotation.z = t * 1.0;
      if (t >= 1) { this.root.visible = false; this.removeMe = true; }
      return;
    }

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
        this.facing += angDelta(this.facing, targetAngle) * (1 - Math.exp(-7 * dt));
        const reach = def.range + 0.5;
        if (dist <= reach && this.cooldown <= 0) {
          this._startWindup();
        } else if (dist > def.range * 0.72) {
          let mvx = nx, mvz = nz;
          if (this.kind === 'bat') {
            const side = Math.sin(this.animTime * 2.7 + this.phase) * 0.55;
            mvx += -nz * side;
            mvz += nx * side;
          }
          const len = Math.hypot(mvx, mvz) || 1;
          mvx /= len; mvz /= len;
          world.moveInRoom(this.pos, mvx * def.speed * dt, mvz * def.speed * dt, this.radius, this.room);
        }
      }
    } else if (this.state === 'windup') {
      const targetAngle = Math.atan2(nx, nz);
      this.facing += angDelta(this.facing, targetAngle) * (1 - Math.exp(-2.5 * dt));
      this.stateTime += dt;
      const p = clamp(this.stateTime / def.windup, 0, 1);
      this.ring.scale.setScalar(0.55 + 0.45 * smooth(p));
      this.ring.material.opacity = 0.45 + 0.3 * Math.sin(p * Math.PI);
      if (this.stateTime >= def.windup) {
        const dot = (nx * Math.sin(this.facing)) + (nz * Math.cos(this.facing));
        this._strike(ctx, dist, nx, nz, dot);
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

  _animate(dt, dist) {
    const u = this.root.userData;
    const t = this.animTime;
    const wind = this.state === 'windup' ? clamp(this.stateTime / this.def.windup, 0, 1) : 0;
    const recT = this.state === 'recover' ? clamp(this.stateTime / 0.24, 0, 1) : 0;
    const chasing = this.state === 'chase';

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
    this.roomDef = null;
  }

  clear() {
    for (const e of this.enemies) {
      this.group.remove(e.root);
      this.group.remove(e.ring);
      e.ring.material.dispose();
    }
    this.enemies.length = 0;
  }

  /** Spawn the enemies listed in a room definition. Skips a defeated boss. */
  spawnRoom(roomDef, state) {
    this.clear();
    this.roomDef = roomDef;
    (roomDef.enemies || []).forEach((spawn, index) => {
      if (spawn.type === 'boss' && state && state.flags && state.flags.bossDefeated) return;
      this.enemies.push(new Enemy(spawn, roomDef, index, this.group));
    });
    return this.enemies;
  }

  aliveCount() {
    let n = 0;
    for (const e of this.enemies) if (!e.dead) n++;
    return n;
  }

  getBoss() {
    for (const e of this.enemies) if (!e.dead && e.def.boss) return e;
    return null;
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

  update(dt, ctx) {
    for (const e of this.enemies) e.update(dt, ctx);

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

    this.enemies = this.enemies.filter((e) => {
      if (!e.removeMe) return true;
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
