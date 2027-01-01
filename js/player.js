// Bladebound hero: movement, class attacks, dodge roll, skills, health, XP and procedural poses.
// Class data lives in classes.js and the models live in models-classes.js.

import * as THREE from './vendor/three.module.js';
import * as models from './models.js';
import * as world from './world.js';
import { CLASSES, DEFAULT_CLASS, classStats, resolveClassId } from './classes.js';
import { makeClassModel, onHeroReady } from './models-classes.js';
import { animateHero, preloadHeroAssets } from './hero-real.js';
import './class-ui.js';
import { ABILITIES } from './class-abilities.js';
import {
  ensureTrees, applyTreeBonuses, baseSkillCooldownMult, upgradeFor,
  activeCooldown, treeBonus,
} from './skills-wiring.js';

export const HERO_RADIUS = 0.5;
export const DODGE_COOLDOWN = 0.85;
const ROLL_DURATION = 0.36;
const ROLL_SPEED = 12.5;

/** Warrior three-hit combo, kept for compatibility. Other classes use CLASSES[id].attacks. */
export const ATTACKS = CLASSES.warrior.attacks;

export function xpNeeded(level) {
  return 55 + (Math.max(1, level) - 1) * 40;
}

export function heroStatsForLevel(level, classId = DEFAULT_CLASS) {
  return classStats(classId, level);
}

function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
function angleDelta(from, to) { return Math.atan2(Math.sin(to - from), Math.cos(to - from)); }

// Shared geometry for skill effects. Materials are per effect so they can fade.
let fxGeo = null;
function getFxGeo() {
  if (fxGeo) return fxGeo;
  fxGeo = {
    shaft: new THREE.CylinderGeometry(0.032, 0.032, 0.95, 5),
    tip: new THREE.ConeGeometry(0.085, 0.26, 4),
    fletch: new THREE.ConeGeometry(0.1, 0.24, 4),
    boltCore: new THREE.IcosahedronGeometry(0.19, 0),
    boltShell: new THREE.IcosahedronGeometry(0.32, 0),
    ring: new THREE.RingGeometry(0.82, 1, 30),
    flash: new THREE.IcosahedronGeometry(0.6, 1),
  };
  return fxGeo;
}

export class Player {
  constructor(scene) {
    this.scene = scene;
    this.model = null;
    this.refs = null;
    this.classId = DEFAULT_CLASS;
    this.cls = CLASSES[DEFAULT_CLASS];
    this._animInfo = { classId: DEFAULT_CLASS, dead: false, rolling: false, attack: null, casting: false, castDur: 0.3, hitT: 0, moving: false, moveMag: 0, speedNow: 0, classSpeed: this.cls.speed, calm: false };
    this.hitT = 0;
    this.calm = false;
    this._moveMag = 0;
    this._buildModel();
    preloadHeroAssets();
    // When the real hero finishes loading, swap it in without touching the run state.
    onHeroReady(() => {
      if (this.refs && this.refs.real) return;
      if (!this.model || !this.model.parent) return;
      this._rebuildWithReal();
    });

    this.pos = new THREE.Vector3(0, 0, 5.2);
    this.vel = { x: 0, z: 0 };
    this.knock = { x: 0, z: 0 };
    this.facing = Math.PI;
    this.level = 1;
    this.baseMaxHp = this.cls.baseHp;
    this.baseDamage = this.cls.baseDamage;
    this.maxHp = this.cls.baseHp;
    this.damage = this.cls.baseDamage;
    this.hp = this.cls.baseHp;
    this.armour = 0;
    this.crit = 0;
    this.goldFind = 0;
    this.equipped = { weapon: null, armour: null, helm: null, ring: null };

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

    // Skill state.
    this.skillCooldown = 0;
    this.skillCooldownMax = 0;
    this.skillRequested = false;
    this.castT = 0;
    this.castDur = 0.3;
    this.projectiles = [];
    this.rings = [];

    // Skill tree state + active skill state (filled by recalcStats / resetForRun).
    this.trees = null;
    this._tree = null;
    this.activeCooldowns = {};
    this.activeRequested = null;
    this._bbBuff = null;
    this._bbShield = null;
    this._bbClip = null;
    this._castHealBonus = 0;
    this._castPower = 1;

    this._resetModelPose();
    this._syncModel();
  }

  _buildModel() {
    if (this.model) {
      this.scene.remove(this.model);
      if (this.refs && this.refs.real && typeof this.refs.dispose === 'function') this.refs.dispose();
    }
    const model = makeClassModel(this.classId);
    this.model = model;
    this.refs = model.userData;
    this.scene.add(model);
  }

  /** Swap the code-built hero for the real model mid-run, keeping position, facing and flash. */
  _rebuildWithReal() {
    const vis = this.model ? this.model.visible : true;
    this._buildModel();
    if (!this.refs.real) return;
    this.model.position.set(this.pos.x, 0, this.pos.z);
    this.model.rotation.set(0, this.facing, 0);
    this.model.visible = vis;
    if (this.flashOn) models.setFlash(this.model, true, 0xff6060);
  }

  /** Swap the hero model. Same class keeps the current model. */
  setClass(id) {
    const cid = CLASSES[id] ? id : DEFAULT_CLASS;
    if (cid === this.classId && this.model) return;
    this.classId = cid;
    this.cls = CLASSES[cid];
    this._buildModel();
    this._resetModelPose();
  }

  recalcStats(adjustHp = true) {
    const oldMax = this.maxHp;
    const eq = this.equipped && typeof this.equipped === 'object' ? this.equipped : {};
    let maxHp = this.baseMaxHp;
    let damage = this.baseDamage;
    let armour = 0;
    let crit = 0;
    let goldFind = 0;
    for (const slot of ['weapon', 'armour', 'helm', 'ring']) {
      const item = eq[slot];
      if (!item) continue;
      if (Array.isArray(item.stats) && item.stats.length) {
        for (const s of item.stats) {
          if (!s) continue;
          const v = Number(s.value) || 0;
          if (s.key === 'hp') maxHp += v;
          else if (s.key === 'damage') damage += v;
          else if (s.key === 'armour') armour += v;
          else if (s.key === 'crit') crit += v;
          else if (s.key === 'gold') goldFind += v;
        }
      } else {
        // Old item shape: one value. Map it to its slot's main stat.
        const v = Number(item.value) || 0;
        if (slot === 'weapon') damage += v;
        else if (slot === 'armour') maxHp += v;
        else if (slot === 'helm') armour += v;
        else if (slot === 'ring') crit += v;
      }
    }
    this.maxHp = maxHp;
    this.damage = damage;
    this.armour = armour;
    this.crit = crit;
    this.goldFind = goldFind;
    // Skill tree passives go on top of base + gear, once per recalc.
    applyTreeBonuses(this);
    if (adjustHp) {
      if (this.maxHp > oldMax && !this.dead) this.hp += this.maxHp - oldMax;
      this.hp = clamp(this.hp, 0, this.maxHp);
    }
  }

  /** Prepare the hero for a run (new game or Continue). */
  resetForRun(state, x, z, facing = Math.PI) {
    const classId = resolveClassId(state);
    this.setClass(classId);
    const stats = classStats(this.cls, state.level);
    this.level = state.level;
    this.baseMaxHp = stats.maxHp;
    this.baseDamage = stats.damage;
    this.equipped = state.equipped;
    this.maxHp = stats.maxHp;
    this.trees = ensureTrees(state);
    this.activeCooldowns = {};
    this.activeRequested = null;
    this._bbBuff = null;
    this._bbShield = null;
    this._bbClip = null;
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
    this.skillCooldown = 0;
    this.skillCooldownMax = 0;
    this.skillRequested = false;
    this.castT = 0;
    this.hitT = 0;
    this.calm = false;
    this._moveMag = 0;
    this._clearSkillFx();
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
    this.skillCooldown = 0;
    this.skillCooldownMax = 0;
    this.skillRequested = false;
    this.activeRequested = null;
    this.castT = 0;
    this.hitT = 0;
    this.calm = false;
    this._moveMag = 0;
    this._bbBuff = null;
    this._bbShield = null;
    this._bbClip = null;
    this._clearSkillFx();
    if (this.flashOn) { models.setFlash(this.model, false); this.flashOn = false; }
    this.model.visible = true;
    this.model.rotation.z = 0;
    this.refs.rig.set(0, 0, 0);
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
      const stats = classStats(this.cls, state.level);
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
    this.castT = 0;
    this.dodgeCooldown = DODGE_COOLDOWN * (this._tree ? this._tree.dodgeCooldown : 1);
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
    this.attack = { ...this.cls.attacks[combo], combo, time: 0, done: false };
  }

  takeDamage(amount, fromX, fromZ) {
    if (this.dead || this.invuln > 0 || this.dodgeInvuln > 0) return false;
    const totalArmour = Number(this.armour) || 0;
    let dmg = Math.max(1, Math.round(amount * 100 / (100 + totalArmour)));
    // Aegis shield (cleric-aegis): soaks damage before HP drops.
    const shield = this._bbShield;
    if (shield && performance.now() < shield.until && shield.amount > 0) {
      const absorb = Math.min(shield.amount, dmg);
      shield.amount -= absorb;
      dmg -= absorb;
      if (shield.amount <= 0.001) this._bbShield = null;
      // A hit that is fully absorbed costs no HP and reports no hit.
      if (dmg <= 0) return false;
    }
    this.hp = Math.max(0, this.hp - dmg);
    this.invuln = 0.55;
    this.flash = 0.14;
    this.hitT = 0.3;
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
      this.hitT = 0;
      this.castT = 0;
      this._clearSkillFx();
      this.refs.rollPivot.rotation.x = 0;
      this.model.visible = true;
    }
    return true;
  }

  /** Restore HP directly (used by level up helpers and tests). Heal power passive applies. */
  heal(amount) {
    if (this.dead) return;
    const mult = (this._tree ? this._tree.healPower : 1) + (this._castHealBonus || 0);
    this.hp = clamp(this.hp + amount * mult, 0, this.maxHp);
  }

  /** Unlocked active skill ids for the current class, in tree order. */
  unlockedActives() {
    return this._tree && Array.isArray(this._tree.actives) ? this._tree.actives.filter((id) => !!ABILITIES[id]) : [];
  }

  /** Warrior primary skill: the first unlocked active. Other classes use their base skill. */
  primaryActiveId() {
    if (this.cls && this.cls.skill) return null;
    const ids = this.unlockedActives();
    return ids.length ? ids[0] : null;
  }

  canUsePrimarySkill() {
    return !!(this.cls && this.cls.skill) || !!this.primaryActiveId();
  }

  /** Ask for the primary skill on the next update (SKILL button or E key). */
  queueSkill() {
    const active = this.primaryActiveId();
    if (active) this.activeRequested = active;
    else this.skillRequested = true;
  }

  /** Ask for one unlocked active skill by node id (skill bar or keys 1-3). */
  queueActive(id) {
    if (!id || !ABILITIES[id]) return false;
    this.activeRequested = id;
    return true;
  }

  /** Cooldown state of one active skill. */
  getActiveState(id) {
    const ability = ABILITIES[id];
    const max = activeCooldown(this, id);
    if (!ability || !(max > 0)) return { available: false, cooldown: 0, max: 0, frac: 0, cooldownLeft: 0 };
    const cd = Math.max(0, Number(this.activeCooldowns[id]) || 0);
    return {
      available: true,
      id,
      name: ability.name,
      icon: ability.icon,
      cooldown: cd,
      max,
      frac: clamp(cd / max, 0, 1),
      cooldownLeft: cd > 0.05 ? Math.ceil(cd) : 0,
    };
  }

  /** Called by the UI each frame to draw the primary skill cooldown state. */
  getSkillState() {
    const skill = this.cls && this.cls.skill;
    if (skill) {
      const max = this.skillCooldownMax > 0 ? this.skillCooldownMax : skill.cooldown * baseSkillCooldownMult(this);
      const cd = Math.max(0, this.skillCooldown);
      return {
        available: true,
        id: skill.id,
        name: skill.name,
        icon: this.cls.icon,
        cooldown: cd,
        max,
        frac: max > 0 ? clamp(cd / max, 0, 1) : 0,
        cooldownLeft: cd > 0.05 ? Math.ceil(cd) : 0,
      };
    }
    if (this.classId === 'warrior') {
      const id = this.primaryActiveId();
      if (id) return this.getActiveState(id);
    }
    return { available: false, cooldown: 0, max: 0, frac: 0, cooldownLeft: 0 };
  }

  _setClip(name, dur) {
    const now = performance.now();
    this._bbClip = { name: name || 'Cast', until: now + Math.max(0.1, dur) * 1000, dur: Math.max(0.1, dur), started: now };
  }

  _castSkill(ctx) {
    const skill = this.cls && this.cls.skill;
    if (!skill || this.skillCooldown > 0) return false;
    if (this.rolling || this.attack || this.dead) return false;
    const safeCtx = ctx || {};
    const upgrade = upgradeFor(this, skill.id);
    const power = (1 + treeBonus(this, 'skillPowerMult')) * (1 + upgrade.skillPowerMult);
    const prevDamage = this.damage;
    this.damage = prevDamage * power;
    this._castHealBonus = upgrade.healPowerMult;
    let result;
    try {
      result = skill.cast(this, safeCtx);
    } finally {
      this.damage = prevDamage;
      this._castHealBonus = 0;
    }
    if (result === false) return false;
    const cooldown = skill.cooldown * baseSkillCooldownMult(this);
    this.skillCooldown = cooldown;
    this.skillCooldownMax = cooldown;
    this.castDur = skill.castTime || 0.3;
    this.castT = this.castDur;
    this._setClip(skill.clip || 'Cast', this.castDur);
    return true;
  }

  _castActive(id, ctx) {
    const ability = ABILITIES[id];
    if (!ability || this.dead || this.rolling || this.attack) return false;
    if (!this.unlockedActives().includes(id)) return false;
    if ((Number(this.activeCooldowns[id]) || 0) > 0) return false;
    const power = 1 + treeBonus(this, 'skillPowerMult');
    const prevDamage = this.damage;
    this.damage = prevDamage * power;
    let result;
    try {
      result = ability.cast(this, ctx || {});
    } finally {
      this.damage = prevDamage;
    }
    if (result === false) return false;
    this.activeCooldowns[id] = activeCooldown(this, id);
    this.castDur = ability.castTime || 0.3;
    this.castT = this.castDur;
    this._setClip(ability.clip || 'Cast', this.castDur);
    return true;
  }

  // ------------------------------------------------------------ skill effects

  _spawnProjectile(opts) {
    const geo = getFxGeo();
    const group = new THREE.Group();
    if (opts.kind === 'arrow') {
      const shaft = new THREE.Mesh(geo.shaft, new THREE.MeshBasicMaterial({ color: 0xf2e2b8 }));
      shaft.rotation.x = Math.PI / 2;
      const tip = new THREE.Mesh(geo.tip, new THREE.MeshBasicMaterial({ color: 0xdfe8f5 }));
      tip.rotation.x = Math.PI / 2; tip.position.z = 0.58;
      const fletch = new THREE.Mesh(geo.fletch, new THREE.MeshBasicMaterial({ color: 0xb5423a }));
      fletch.rotation.x = -Math.PI / 2; fletch.position.z = -0.5;
      group.add(shaft, tip, fletch);
    } else {
      const core = new THREE.Mesh(geo.boltCore, new THREE.MeshBasicMaterial({ color: 0xfff0b0 }));
      const shell = new THREE.Mesh(geo.boltShell, new THREE.MeshBasicMaterial({ color: 0xff7a22, transparent: true, opacity: 0.78 }));
      group.add(shell, core);
    }
    group.position.set(opts.x, opts.y || 1.2, opts.z);
    group.rotation.y = Math.atan2(opts.dx, opts.dz);
    this.scene.add(group);
    this.projectiles.push({
      kind: opts.kind, mesh: group,
      x: opts.x, z: opts.z, y: opts.y || 1.2,
      dx: opts.dx, dz: opts.dz,
      speed: opts.speed || 20, distance: Math.max(0.6, opts.distance || 8),
      traveled: 0, anim: 0,
      radius: opts.radius || 0, damage: opts.damage || 0, knockback: opts.knockback || 0,
    });
  }

  _spawnRing(x, z, color, fromScale, toScale, dur, delay = 0) {
    const geo = getFxGeo();
    const mat = new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo.ring, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.07, z);
    mesh.scale.setScalar(fromScale);
    mesh.renderOrder = 4;
    mesh.visible = false;
    this.scene.add(mesh);
    this.rings.push({ kind: 'ring', mesh, t: -delay, dur, fromScale, toScale });
  }

  _spawnFlash(x, z, toScale, dur) {
    const geo = getFxGeo();
    const mat = new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.85, depthWrite: false });
    const mesh = new THREE.Mesh(geo.flash, mat);
    mesh.position.set(x, 1.0, z);
    mesh.scale.setScalar(0.4);
    mesh.renderOrder = 4;
    this.scene.add(mesh);
    this.rings.push({ kind: 'flash', mesh, t: 0, dur: dur || 0.32, fromScale: 0.4, toScale: toScale || 4.4 });
  }

  _removeProjectile(index) {
    const p = this.projectiles[index];
    if (!p) return;
    this.scene.remove(p.mesh);
    p.mesh.traverse((o) => { if (o.isMesh && o.material && o.material.dispose) o.material.dispose(); });
    this.projectiles.splice(index, 1);
  }

  _clearSkillFx() {
    for (let i = this.projectiles.length - 1; i >= 0; i--) this._removeProjectile(i);
    for (const r of this.rings) {
      this.scene.remove(r.mesh);
      if (r.mesh.material) r.mesh.material.dispose();
    }
    this.rings.length = 0;
  }

  _updateSkillFx(dt, ctx) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.anim += dt;
      p.traveled += p.speed * dt;
      const t = Math.min(p.traveled, p.distance);
      const x = p.x + p.dx * t;
      const z = p.z + p.dz * t;
      p.mesh.position.set(x, p.y, z);
      if (p.kind === 'firebolt') {
        p.mesh.rotation.y += dt * 9;
        const lift = Math.sin(p.anim * 26) * 0.05;
        p.mesh.position.y = p.y + lift;
        p.mesh.children[1].scale.setScalar(0.85 + Math.sin(p.anim * 32) * 0.2);
      }
      const hitWall = p.kind === 'firebolt' && !world.isWalkable(x, z, 0.12);
      if (p.traveled >= p.distance || hitWall) {
        if (p.kind === 'firebolt') this._explodeFirebolt(x, z, p, ctx);
        this._removeProjectile(i);
      }
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.t += dt;
      if (r.t < 0) continue;
      const k = r.t / r.dur;
      if (k >= 1) {
        this.scene.remove(r.mesh);
        if (r.mesh.material) r.mesh.material.dispose();
        this.rings.splice(i, 1);
        continue;
      }
      r.mesh.visible = true;
      const e = 1 - Math.pow(1 - k, 2);
      if (r.kind === 'flash') {
        r.mesh.scale.setScalar(r.fromScale + (r.toScale - r.fromScale) * e);
        r.mesh.material.opacity = (1 - k) * 0.8;
      } else {
        r.mesh.scale.setScalar(r.fromScale + (r.toScale - r.fromScale) * e);
        r.mesh.material.opacity = (1 - k) * 0.85;
      }
    }
  }

  _explodeFirebolt(x, z, p, ctx) {
    this._spawnRing(x, z, 0xffa23a, 0.5, p.radius, 0.36);
    this._spawnRing(x, z, 0xffe9a0, 0.25, p.radius * 0.6, 0.28);
    this._spawnFlash(x, z, 4.6, 0.34);
    if (ctx && ctx.onSwing) {
      ctx.onSwing({
        origin: { x, z }, dirX: p.dx, dirZ: p.dz, facing: Math.atan2(p.dx, p.dz),
        range: p.radius, arcCos: -1, damage: p.damage, knockback: p.knockback,
        heavy: true, combo: -1,
      });
    }
  }

  // ------------------------------------------------------------ main update

  update(dt, input, state, ctx) {
    if (this.invuln > 0) this.invuln = Math.max(0, this.invuln - dt);
    if (this.dodgeInvuln > 0) this.dodgeInvuln = Math.max(0, this.dodgeInvuln - dt);
    if (this.dodgeCooldown > 0) this.dodgeCooldown = Math.max(0, this.dodgeCooldown - dt);
    if (this.skillCooldown > 0) this.skillCooldown = Math.max(0, this.skillCooldown - dt);
    for (const id of Object.keys(this.activeCooldowns)) {
      const left = (Number(this.activeCooldowns[id]) || 0) - dt;
      if (left <= 0) delete this.activeCooldowns[id];
      else this.activeCooldowns[id] = left;
    }
    if (this.castT > 0) this.castT = Math.max(0, this.castT - dt);
    if (this.hitT > 0) this.hitT = Math.max(0, this.hitT - dt);
    if (this.flash > 0) {
      this.flash -= dt;
      if (this.flash <= 0 && this.flashOn) {
        models.setFlash(this.model, false);
        this.flashOn = false;
      }
    }
    if (this.skillRequested) {
      this.skillRequested = false;
      if (!this.dead) this._castSkill(ctx);
    }
    if (this.activeRequested) {
      const id = this.activeRequested;
      this.activeRequested = null;
      if (!this.dead) this._castActive(id, ctx);
    }
    this._updateSkillFx(dt, ctx);
    if (this.dead) {
      this._syncModel();
      this._moveMag = 0;
      // The code hero tips over by hand; the real model plays its Death clip.
      if (!this.refs.real) this.model.rotation.z = Math.min(1.25, this.model.rotation.z + dt * 4.5);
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
    this._moveMag = moveMag;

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

    // Start or advance the class attack combo.
    const attacks = this.cls.attacks;
    if (!this.attack && this.bufferAttack > 0) {
      const combo = this.comboTimer > 0 ? this.nextCombo : 0;
      const aim = ctx.findAim ? ctx.findAim(this.pos, this.facing, combo) : null;
      this._startAttack(combo, aim);
      this.bufferAttack = 0;
    }
    if (this.attack) {
      const a = this.attack;
      a.time += dt * (this._tree ? this._tree.attackSpeed : 1);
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
        this.nextCombo = finished < attacks.length - 1 ? finished + 1 : 0;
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
    const moveSpeed = this.cls.speed * (this._tree ? this._tree.moveSpeed : 1);
    const speed = attacking ? moveSpeed * 0.28 : moveSpeed;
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
    if (r.real) {
      const info = this._animInfo;
      info.classId = this.classId;
      info.dead = this.dead;
      info.rolling = this.rolling;
      info.attack = this.attack;
      info.casting = this.castT > 0 && !!this.cls.castPose;
      info.castDur = this.castDur;
      info.hitT = this.hitT;
      info.moving = moving;
      info.moveMag = this._moveMag;
      info.speedNow = this.speedNow;
      info.classSpeed = this.cls.speed;
      info.calm = this.calm;
      info.bbClip = this._bbClip;
      animateHero(this.model, dt, info);
      return;
    }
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
      r.leftArm.rotation.x = 0.2;
      r.rightArm.rotation.x = 0.2;
      r.rightArm.rotation.z = -0.5;
      r.sword.rotation.x = 0.2;
      r.head.rotation.x = -0.25;
      return;
    }

    const targetMove = moving ? 1 : 0;
    this.poseMove += (targetMove - this.poseMove) * (1 - Math.exp(-11 * dt));
    const m = this.poseMove;
    if (moving) this.walkPhase += dt * 10.5 * clamp(this.speedNow / this.cls.speed, 0.4, 1.25);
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

    if (!this.attack) {
      if (this.castT > 0 && this.cls.castPose) {
        const cp = 1 - clamp(this.castT / Math.max(0.01, this.castDur), 0, 1);
        this.cls.castPose(r, cp);
      }
      return;
    }

    // Attack overlay: wind-up, eased strike, short follow through. Pose comes from the class table.
    const a = this.attack;
    const p = clamp(a.time / a.dur, 0, 1);
    const e = smooth((p - 0.16) / 0.52);
    r.rig.position.y += 0.03 * Math.sin(p * Math.PI);
    if (this.cls.attackPose) this.cls.attackPose(r, e, p, a);
  }
}
