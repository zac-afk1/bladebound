// Bladebound hero: movement, 3-hit sword combo, dodge roll, health, XP and procedural poses.

import * as THREE from './vendor/three.module.js';
import * as models from './models.js';
import * as world from './world.js';

export const HERO_RADIUS = 0.5;
export const DODGE_COOLDOWN = 0.85;
const ROLL_DURATION = 0.36;
const ROLL_SPEED = 12.5;
const MOVE_SPEED = 5.5;

/** Three-hit combo. Damage multipliers rise, the finisher cleaves wider and staggers. */
export const ATTACKS = [
  { dur: 0.32, hitAt: 0.105, mult: 1.0, range: 2.55, arcDeg: 130, knockback: 2.2, heavy: false },
  { dur: 0.36, hitAt: 0.125, mult: 1.06, range: 2.6, arcDeg: 140, knockback: 2.6, heavy: false },
  { dur: 0.5, hitAt: 0.18, mult: 1.58, range: 3.05, arcDeg: 210, knockback: 5.2, heavy: true },
];

export function xpNeeded(level) {
  return 55 + (Math.max(1, level) - 1) * 40;
}

export function heroStatsForLevel(level) {
  return { maxHp: 110 + (level - 1) * 18, damage: 12 + (level - 1) * 2 };
}

function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
function angleDelta(from, to) { return Math.atan2(Math.sin(to - from), Math.cos(to - from)); }

export class Player {
  constructor(scene) {
    this.model = models.makeHero();
    scene.add(this.model);
    this.refs = this.model.userData;

    this.pos = new THREE.Vector3(0, 0, 5.2);
    this.vel = { x: 0, z: 0 };
    this.knock = { x: 0, z: 0 };
    this.facing = Math.PI;
    this.level = 1;
    this.baseMaxHp = 110;
    this.baseDamage = 12;
    this.maxHp = 110;
    this.damage = 12;
    this.hp = 110;
    this.equipped = { weapon: null, armour: null };

    this.dead = false;
    this.attack = null;
    this.nextCombo = 0;
    this.comboTimer = 0;
    this.bufferAttack = 0;
    this.rolling = false;
    this.rollT = 0;
    this.dodgeDir = { x: 0, z: -1 };
    this.dodgeCooldown = 0;
    this.dodgeInvuln = 0;
    this.invuln = 0;
    this.flash = 0;
    this.flashOn = false;
    this.animTime = 0;
    this.walkPhase = 0;
    this.poseMove = 0;
    this.speedNow = 0;
    this._resetModelPose();
    this._syncModel();
  }

  recalcStats(adjustHp = true) {
    const oldMax = this.maxHp;
    const armour = this.equipped && this.equipped.armour;
    const weapon = this.equipped && this.equipped.weapon;
    this.maxHp = this.baseMaxHp + (armour ? armour.value : 0);
    this.damage = this.baseDamage + (weapon ? weapon.value : 0);
    if (adjustHp) {
      if (this.maxHp > oldMax && !this.dead) this.hp += this.maxHp - oldMax;
      this.hp = clamp(this.hp, 0, this.maxHp);
    }
  }

  /** Prepare the hero for a run (new game or Continue). */
  resetForRun(state, x, z, facing = Math.PI) {
    const stats = heroStatsForLevel(state.level);
    this.level = state.level;
    this.baseMaxHp = stats.maxHp;
    this.baseDamage = stats.damage;
    this.equipped = state.equipped;
    this.maxHp = stats.maxHp;
    this.recalcStats(false);
    this.hp = this.maxHp;
    this.dead = false;
    this.pos.set(x, 0, z);
    this.vel.x = this.vel.z = 0;
    this.knock.x = this.knock.z = 0;
    this.facing = facing;
    this.attack = null;
    this.nextCombo = 0;
    this.comboTimer = 0;
    this.bufferAttack = 0;
    this.rolling = false;
    this.rollT = 0;
    this.dodgeCooldown = 0;
    this.dodgeInvuln = 0;
    this.invuln = 0;
    this.flash = 0;
    if (this.flashOn) { models.setFlash(this.model, false); this.flashOn = false; }
    this.model.visible = true;
    this.model.rotation.z = 0;
    this.refs.rig.rotation.set(0, 0, 0);
    this.refs.rollPivot.rotation.x = 0;
    this.walkPhase = 0;
    this.poseMove = 0;
    this._syncModel();
  }

  revive(x, z, facing = Math.PI) {
    this.hp = this.maxHp;
    this.dead = false;
    this.pos.set(x, 0, z);
    this.vel.x = this.vel.z = 0;
    this.knock.x = this.knock.z = 0;
    this.facing = facing;
    this.attack = null;
    this.nextCombo = 0;
    this.comboTimer = 0;
    this.bufferAttack = 0;
    this.rolling = false;
    this.rollT = 0;
    this.dodgeCooldown = 0;
    this.invuln = 1.4;
    this.flash = 0;
    if (this.flashOn) { models.setFlash(this.model, false); this.flashOn = false; }
    this.model.visible = true;
    this.model.rotation.z = 0;
    this.refs.rig.rotation.set(0, 0, 0);
    this.refs.rollPivot.rotation.x = 0;
    this._syncModel();
  }

  /** Add XP. Returns the number of levels gained. Full heal on every level up. */
  gainXp(state, amount) {
    state.xp += amount;
    let gained = 0;
    while (state.level < 99 && state.xp >= xpNeeded(state.level) && gained < 20) {
      state.xp -= xpNeeded(state.level);
      state.level++;
      gained++;
    }
    if (gained > 0) {
      const stats = heroStatsForLevel(state.level);
      this.level = state.level;
      this.baseMaxHp = stats.maxHp;
      this.baseDamage = stats.damage;
      this.recalcStats(false);
      this.hp = this.maxHp;
    }
    return gained;
  }

  _dodgeVector(input) {
    const mag = Math.hypot(input.moveX, input.moveY);
    if (mag > 0.25) return { x: input.moveX / mag, z: input.moveY / mag };
    return { x: Math.sin(this.facing), z: Math.cos(this.facing) };
  }

  _startDodge(input, ctx) {
    this.dodgeDir = this._dodgeVector(input);
    this.rolling = true;
    this.rollT = 0.0001;
    this.attack = null;
    this.nextCombo = 0;
    this.comboTimer = 0;
    this.bufferAttack = 0;
    this.dodgeCooldown = DODGE_COOLDOWN;
    this.dodgeInvuln = 0.3;
    this.facing = Math.atan2(this.dodgeDir.x, this.dodgeDir.z);
    this.model.rotation.y = this.facing;
    if (ctx.onDodge) ctx.onDodge(this.dodgeDir, this.pos);
  }

  _startAttack(combo, aimAngle) {
    if (aimAngle !== null && aimAngle !== undefined) {
      this.facing = aimAngle;
      this.model.rotation.y = this.facing;
    }
    this.attack = { ...ATTACKS[combo], combo, time: 0, done: false };
  }

  takeDamage(amount, fromX, fromZ) {
    if (this.dead || this.invuln > 0 || this.dodgeInvuln > 0) return false;
    const dmg = Math.max(1, Math.round(amount));
    this.hp = Math.max(0, this.hp - dmg);
    this.invuln = 0.55;
    this.flash = 0.14;
    this.flashOn = true;
    models.setFlash(this.model, true, 0xff6060);
    const dx = this.pos.x - fromX, dz = this.pos.z - fromZ;
    const d = Math.hypot(dx, dz) || 1;
    this.knock.x += (dx / d) * 6.0;
    this.knock.z += (dz / d) * 6.0;
    if (this.hp <= 0) {
      this.dead = true;
      this.attack = null;
      this.rolling = false;
      this.refs.rollPivot.rotation.x = 0;
      this.model.visible = true;
    }
    return true;
  }

  /** Restore HP directly (used by level up helpers and tests). */
  heal(amount) {
    if (this.dead) return;
    this.hp = clamp(this.hp + amount, 0, this.maxHp);
  }

  update(dt, input, state, ctx) {
    if (this.invuln > 0) this.invuln = Math.max(0, this.invuln - dt);
    if (this.dodgeInvuln > 0) this.dodgeInvuln = Math.max(0, this.dodgeInvuln - dt);
    if (this.dodgeCooldown > 0) this.dodgeCooldown = Math.max(0, this.dodgeCooldown - dt);
    if (this.flash > 0) {
      this.flash -= dt;
      if (this.flash <= 0 && this.flashOn) {
        models.setFlash(this.model, false);
        this.flashOn = false;
      }
    }
    if (this.dead) {
      this._syncModel();
      this.model.rotation.z = Math.min(1.25, this.model.rotation.z + dt * 4.5);
      this._animate(dt, false);
      return;
    }
    this.model.rotation.z = 0;

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0 && !this.attack) this.nextCombo = 0;
    }
    if (this.bufferAttack > 0) this.bufferAttack = Math.max(0, this.bufferAttack - dt);
    if (input.attack) this.bufferAttack = 0.28;

    let mx = input.moveX || 0, my = input.moveY || 0;
    const mag = Math.hypot(mx, my);
    if (mag > 1) { mx /= mag; my /= mag; }
    const moveMag = Math.min(1, mag);

    // Dodge roll: short, fast, invulnerable at the start, cancels an attack.
    if (input.dodge && !this.rolling && this.dodgeCooldown <= 0) {
      this._startDodge(input, ctx);
    }
    if (this.rolling) {
      this.rollT += dt;
      const p = this.rollT / ROLL_DURATION;
      if (p >= 1) {
        this.rolling = false;
        this.rollT = 0;
        this.refs.rollPivot.rotation.x = 0;
      } else {
        const speed = ROLL_SPEED * (1 - 0.4 * p);
        this.vel.x *= Math.exp(-9 * dt);
        this.vel.z *= Math.exp(-9 * dt);
        const dx = this.dodgeDir.x * speed * dt + this.vel.x * dt;
        const dz = this.dodgeDir.z * speed * dt + this.vel.z * dt;
        const moved = world.moveCircle(this.pos, dx, dz, HERO_RADIUS);
        this.model.rotation.y = this.facing;
        this.speedNow = moved ? speed : 0;
        this._syncModel();
        this._animate(dt, true);
        return;
      }
    }

    // Start or advance the sword combo.
    if (!this.attack && this.bufferAttack > 0) {
      const combo = this.comboTimer > 0 ? this.nextCombo : 0;
      const aim = ctx.findAim ? ctx.findAim(this.pos, this.facing, combo) : null;
      this._startAttack(combo, aim);
      this.bufferAttack = 0;
    }
    if (this.attack) {
      const a = this.attack;
      a.time += dt;
      if (!a.done && a.time >= a.hitAt) {
        a.done = true;
        const dirX = Math.sin(this.facing), dirZ = Math.cos(this.facing);
        const arcCos = Math.cos((a.arcDeg * Math.PI) / 360);
        if (ctx.onSwing) {
          ctx.onSwing({
            origin: this.pos, dirX, dirZ, facing: this.facing,
            range: a.range, arcCos, damage: this.damage * a.mult,
            knockback: a.knockback, heavy: a.heavy, combo: a.combo,
          });
        }
      }
      if (a.time >= a.dur) {
        const finished = a.combo;
        this.attack = null;
        this.nextCombo = finished < 2 ? finished + 1 : 0;
        this.comboTimer = 0.62;
        if (this.bufferAttack > 0) {
          const aim = ctx.findAim ? ctx.findAim(this.pos, this.facing, this.nextCombo) : null;
          this._startAttack(this.nextCombo, aim);
          this.bufferAttack = 0;
        }
      }
    }

    // Ground movement with a little acceleration and knockback decay.
    const attacking = !!this.attack;
    const speed = attacking ? MOVE_SPEED * 0.28 : MOVE_SPEED;
    const targetVx = mx * speed;
    const targetVz = my * speed;
    const k = 1 - Math.exp(-17 * dt);
    this.vel.x += (targetVx - this.vel.x) * k;
    this.vel.z += (targetVz - this.vel.z) * k;
    const kd = Math.exp(-7.5 * dt);
    const dx = (this.vel.x + this.knock.x) * dt;
    const dz = (this.vel.z + this.knock.z) * dt;
    this.knock.x *= kd;
    this.knock.z *= kd;
    world.moveCircle(this.pos, dx, dz, HERO_RADIUS);
    this.speedNow = Math.hypot(this.vel.x, this.vel.z);

    if (!attacking && moveMag > 0.08) {
      const target = Math.atan2(mx, my);
      this.facing += angleDelta(this.facing, target) * (1 - Math.exp(-19 * dt));
      this.model.rotation.y = this.facing;
    } else {
      this.model.rotation.y = this.facing;
    }

    // Blink briefly after taking a hit.
    this.model.visible = this.invuln > 0 ? Math.sin(this.invuln * 52) > -0.35 : true;
    this._syncModel();
    this._animate(dt, moveMag > 0.1 && !attacking);
  }

  _syncModel() {
    this.model.position.set(this.pos.x, 0, this.pos.z);
    this.model.rotation.y = this.facing;
  }

  _resetModelPose() {
    const r = this.refs;
    r.rig.position.set(0, 0, 0);
    r.rig.rotation.set(0, 0, 0);
    r.torso.rotation.set(0, 0, 0);
    r.head.rotation.set(0, 0, 0);
    r.leftArm.rotation.set(0, 0, 0);
    r.rightArm.rotation.set(0, 0, 0);
    r.legs[0].rotation.set(0, 0, 0);
    r.legs[1].rotation.set(0, 0, 0);
    r.cape.rotation.set(0, 0, 0);
    r.sword.rotation.set(0, 0, 0);
    r.shield.rotation.set(0, 0, 0);
  }

  _animate(dt, moving) {
    this.animTime += dt;
    const r = this.refs;
    this._resetModelPose();
    const t = this.animTime;

    if (this.rolling) {
      const p = clamp(this.rollT / ROLL_DURATION, 0, 1);
      r.rollPivot.rotation.x = p * Math.PI * 2;
      r.rig.position.y = Math.sin(p * Math.PI) * 0.14;
      r.legs[0].rotation.x = -0.95;
      r.legs[1].rotation.x = 0.75;
      r.leftArm.rotation.x = -0.7;
      r.rightArm.rotation.x = -0.7;
      r.rightArm.rotation.z = -0.25;
      r.sword.rotation.x = 0.95;
      r.torso.rotation.x = 0.25;
      r.cape.rotation.x = 0.4;
      r.head.rotation.x = 0.2;
      return;
    }
    r.rollPivot.rotation.x = 0;

    if (this.dead) {
      r.rig.rotation.x = -0.12;
      r.leftArm.rotation.x = -0.2;
      r.rightArm.rotation.x = -0.2;
      r.rightArm.rotation.z = -0.5;
      r.sword.rotation.x = 0.2;
      r.head.rotation.x = -0.25;
      return;
    }

    const targetMove = moving ? 1 : 0;
    this.poseMove += (targetMove - this.poseMove) * (1 - Math.exp(-11 * dt));
    const m = this.poseMove;
    if (moving) this.walkPhase += dt * 10.5 * clamp(this.speedNow / MOVE_SPEED, 0.4, 1.25);
    const swing = Math.sin(this.walkPhase);

    // Base idle / run pose.
    r.rig.position.y = Math.abs(Math.sin(this.walkPhase)) * 0.055 * m + Math.sin(t * 2.2) * 0.012 * (1 - m);
    r.rig.rotation.z = swing * 0.035 * m;
    r.torso.rotation.x = 0.045 * m + Math.sin(t * 2.2) * 0.012;
    r.torso.rotation.z = -swing * 0.03 * m;
    r.head.rotation.x = -0.03 * m;
    r.head.rotation.y = Math.sin(t * 0.8) * 0.04 * (1 - m);
    r.legs[0].rotation.x = -swing * 0.72 * m;
    r.legs[1].rotation.x = swing * 0.72 * m;
    r.leftArm.rotation.x = -0.1 + swing * 0.36 * m;
    r.leftArm.rotation.z = 0.2;
    r.rightArm.rotation.x = -0.42 - swing * 0.3 * m;
    r.rightArm.rotation.z = -0.2;
    r.sword.rotation.x = 0.55;
    r.shield.rotation.x = 0.05;
    r.cape.rotation.x = 0.14 + 0.3 * m + Math.sin(t * 3.1) * 0.04 + Math.sin(this.walkPhase * 2) * 0.07 * m;

    if (!this.attack) return;

    // Attack overlays: wind-up, eased slash, short follow through.
    const a = this.attack;
    const p = clamp(a.time / a.dur, 0, 1);
    const e = smooth((p - 0.16) / 0.52);
    r.rig.position.y += 0.03 * Math.sin(p * Math.PI);
    if (a.combo === 0) {
      // Right-to-left cut.
      r.torso.rotation.y = -0.85 + 1.6 * e;
      r.torso.rotation.x = 0.08;
      r.head.rotation.y = -r.torso.rotation.y * 0.55;
      r.rightArm.rotation.x = -1.36;
      r.rightArm.rotation.z = -0.75 + 1.2 * e;
      r.sword.rotation.x = 1.02 - 0.12 * e;
      r.leftArm.rotation.x = -0.45;
      r.leftArm.rotation.z = 0.5 - 0.25 * e;
      r.legs[0].rotation.x = 0.24;
      r.legs[1].rotation.x = -0.24;
      r.cape.rotation.x = 0.3 + 0.16 * e;
    } else if (a.combo === 1) {
      // Backhand return cut.
      r.torso.rotation.y = 0.8 - 1.65 * e;
      r.torso.rotation.x = 0.08;
      r.head.rotation.y = -r.torso.rotation.y * 0.55;
      r.rightArm.rotation.x = -1.32;
      r.rightArm.rotation.z = 0.6 - 1.4 * e;
      r.sword.rotation.x = 0.95;
      r.leftArm.rotation.x = -0.2;
      r.leftArm.rotation.z = 0.4;
      r.legs[0].rotation.x = -0.22;
      r.legs[1].rotation.x = 0.22;
      r.cape.rotation.x = 0.3 + 0.16 * (1 - e);
    } else {
      // Spinning finisher.
      r.rig.rotation.y = e * Math.PI * 2;
      r.rig.position.y += 0.09 * Math.sin(p * Math.PI);
      r.torso.rotation.x = 0.16;
      r.torso.rotation.z = 0.1 * Math.sin(p * Math.PI);
      r.rightArm.rotation.x = -1.44;
      r.rightArm.rotation.z = -0.65;
      r.sword.rotation.x = 1.05;
      r.leftArm.rotation.x = -0.25;
      r.leftArm.rotation.z = 0.8;
      r.head.rotation.y = -0.15;
      r.legs[0].rotation.x = 0.32;
      r.legs[1].rotation.x = -0.32;
      r.cape.rotation.x = 0.34 + 0.55 * Math.sin(p * Math.PI);
    }
  }
}
