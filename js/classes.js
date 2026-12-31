// Bladebound hero classes: one data table for stats, attacks, skills and poses.
// To add a class: add an entry here and a model factory in models-classes.js.

export const DEFAULT_CLASS = 'warrior';
export const CLASS_ORDER = ['warrior', 'rogue', 'mage', 'cleric'];

const STORE_KEY = 'bladebound.save.v1.class';

function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }

// ---------------------------------------------------------------- attack poses

// The warrior pose is unchanged from the original game.
function poseWarrior(r, e, p, a) {
  if (a.combo === 0) {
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

function poseDagger(r, e, p, a) {
  if (a.combo === 0) {
    r.torso.rotation.y = -0.7 + 1.35 * e;
    r.torso.rotation.x = 0.12;
    r.head.rotation.y = -r.torso.rotation.y * 0.5;
    r.rightArm.rotation.x = -1.5;
    r.rightArm.rotation.z = -0.6 + 1.15 * e;
    r.sword.rotation.x = 1.0 - 0.1 * e;
    r.leftArm.rotation.x = -0.55;
    r.leftArm.rotation.z = 0.45 - 0.2 * e;
    r.legs[0].rotation.x = 0.2;
    r.legs[1].rotation.x = -0.2;
    r.cape.rotation.x = 0.26 + 0.14 * e;
  } else if (a.combo === 1) {
    r.torso.rotation.y = 0.65 - 1.35 * e;
    r.torso.rotation.x = 0.12;
    r.head.rotation.y = -r.torso.rotation.y * 0.5;
    r.rightArm.rotation.x = -1.45;
    r.rightArm.rotation.z = 0.5 - 1.15 * e;
    r.sword.rotation.x = 0.95;
    r.leftArm.rotation.x = -0.3;
    r.leftArm.rotation.z = 0.35;
    r.legs[0].rotation.x = -0.2;
    r.legs[1].rotation.x = 0.2;
    r.cape.rotation.x = 0.26 + 0.14 * (1 - e);
  } else {
    // Double stab lunge with a small hop.
    r.rig.position.y += 0.08 * Math.sin(p * Math.PI);
    r.rig.rotation.y = 0.25 * Math.sin(p * Math.PI);
    r.torso.rotation.x = 0.32 * e;
    r.torso.rotation.y = 0.1 * Math.sin(p * Math.PI);
    r.rightArm.rotation.x = -1.55 - 0.1 * e;
    r.rightArm.rotation.z = -0.05;
    r.sword.rotation.x = 1.35;
    r.leftArm.rotation.x = -1.55;
    r.leftArm.rotation.z = -0.05;
    r.shield.rotation.x = 1.35;
    r.legs[0].rotation.x = 0.34 * e;
    r.legs[1].rotation.x = -0.3 * e;
    r.cape.rotation.x = 0.3 + 0.4 * Math.sin(p * Math.PI);
    r.head.rotation.x = -0.15;
  }
}

function poseStaff(r, e, p, a) {
  if (a.combo === 0) {
    // Slow overhead slam.
    const wind = smooth(p / 0.34);
    const slam = smooth((p - 0.34) / 0.3);
    r.torso.rotation.x = -0.16 * wind + 0.42 * slam;
    r.torso.rotation.y = 0.25 * wind - 0.2 * slam;
    r.rightArm.rotation.x = -0.3 - 2.2 * wind + 1.7 * slam;
    r.rightArm.rotation.z = -0.25 + 0.15 * wind;
    r.sword.rotation.x = 0.5 + 0.9 * wind - 1.2 * slam;
    r.leftArm.rotation.x = -0.25 - 0.9 * wind + 0.8 * slam;
    r.leftArm.rotation.z = 0.35;
    r.legs[0].rotation.x = -0.22 * wind + 0.28 * slam;
    r.legs[1].rotation.x = 0.22 * wind - 0.28 * slam;
    r.cape.rotation.x = 0.22 + 0.3 * slam;
    r.head.rotation.x = 0.12 * slam;
  } else {
    // Wide sweeping arc.
    r.torso.rotation.y = -0.85 + 1.7 * e;
    r.torso.rotation.x = 0.14;
    r.head.rotation.y = -r.torso.rotation.y * 0.5;
    r.rightArm.rotation.x = -1.25;
    r.rightArm.rotation.z = -0.7 + 1.4 * e;
    r.sword.rotation.x = 1.0;
    r.leftArm.rotation.x = -0.5;
    r.leftArm.rotation.z = 0.5 - 0.3 * e;
    r.legs[0].rotation.x = 0.26;
    r.legs[1].rotation.x = -0.26;
    r.cape.rotation.x = 0.3 + 0.35 * e;
  }
}

function poseBash(r, e, p, a) {
  if (a.combo === 0) {
    // Shield shove: the left arm punches forward.
    const thrust = smooth((p - 0.2) / 0.4);
    r.torso.rotation.y = 0.55 - 0.85 * thrust;
    r.torso.rotation.x = 0.16 * thrust;
    r.head.rotation.y = -r.torso.rotation.y * 0.6;
    r.leftArm.rotation.x = -0.6 - 0.95 * thrust;
    r.leftArm.rotation.z = 0.25 - 0.15 * thrust;
    r.shield.rotation.x = 0.05 - 0.25 * thrust;
    r.rightArm.rotation.x = 0.25 * thrust;
    r.rightArm.rotation.z = -0.35;
    r.sword.rotation.x = 0.4;
    r.legs[0].rotation.x = 0.3 * thrust;
    r.legs[1].rotation.x = -0.26 * thrust;
    r.cape.rotation.x = 0.2 + 0.25 * thrust;
  } else {
    // Heavier bash with a hop.
    const thrust = smooth((p - 0.18) / 0.36);
    r.rig.position.y += 0.07 * Math.sin(p * Math.PI);
    r.torso.rotation.y = 0.7 - 1.1 * thrust;
    r.torso.rotation.x = 0.24 * thrust;
    r.head.rotation.y = -r.torso.rotation.y * 0.6;
    r.leftArm.rotation.x = -0.7 - 1.1 * thrust;
    r.leftArm.rotation.z = 0.3 - 0.2 * thrust;
    r.shield.rotation.x = -0.2 * thrust;
    r.rightArm.rotation.x = -0.4 - 0.4 * thrust;
    r.rightArm.rotation.z = -0.5;
    r.sword.rotation.x = 0.5;
    r.legs[0].rotation.x = 0.36 * thrust;
    r.legs[1].rotation.x = -0.32 * thrust;
    r.cape.rotation.x = 0.24 + 0.4 * Math.sin(p * Math.PI);
  }
}

// ---------------------------------------------------------------- skill helpers

function aimSkill(player, ctx) {
  let aim = null;
  if (ctx && typeof ctx.findAim === 'function') {
    aim = ctx.findAim(player.pos, player.facing, 0);
  }
  if (aim !== null && aim !== undefined) {
    player.facing = aim;
    player.model.rotation.y = aim;
  }
  const target = (ctx && ctx.findAim && ctx.findAim.lastTarget) || null;
  const dirX = Math.sin(player.facing);
  const dirZ = Math.cos(player.facing);
  let dist = 0;
  if (target && target.pos) {
    dist = Math.hypot(target.pos.x - player.pos.x, target.pos.z - player.pos.z);
  }
  return { dirX, dirZ, target, dist };
}

// ---------------------------------------------------------------- class table

export const CLASSES = {
  warrior: {
    id: 'warrior',
    name: 'Warrior',
    role: 'Knight of the Gate',
    blurb: 'A steady blade, a strong shield and a three-hit combo.',
    color: '#f2bf5b',
    baseHp: 110, hpPerLevel: 18,
    baseDamage: 12, dmgPerLevel: 2,
    speed: 5.5,
    attacks: [
      { dur: 0.32, hitAt: 0.105, mult: 1.0, range: 2.55, arcDeg: 130, knockback: 2.2, heavy: false },
      { dur: 0.36, hitAt: 0.125, mult: 1.06, range: 2.6, arcDeg: 140, knockback: 2.6, heavy: false },
      { dur: 0.5, hitAt: 0.18, mult: 1.58, range: 3.05, arcDeg: 210, knockback: 5.2, heavy: true },
    ],
    attackPose: poseWarrior,
    skill: null,
    icon: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 4 9 15"/><path d="M15 4h5v5"/><path d="m5 13 6 6"/><path d="m7 17-3 3"/><path d="m4 14 6 6"/></svg>',
  },

  rogue: {
    id: 'rogue',
    name: 'Rogue',
    role: 'Shadow Ranger',
    blurb: 'Fast dagger combos and a short bow shot.',
    color: '#7fe0a5',
    baseHp: 84, hpPerLevel: 14,
    baseDamage: 9, dmgPerLevel: 2,
    speed: 7.2,
    attacks: [
      { dur: 0.2, hitAt: 0.06, mult: 0.72, range: 2.15, arcDeg: 115, knockback: 1.3, heavy: false },
      { dur: 0.22, hitAt: 0.07, mult: 0.76, range: 2.2, arcDeg: 125, knockback: 1.5, heavy: false },
      { dur: 0.32, hitAt: 0.11, mult: 1.15, range: 2.5, arcDeg: 175, knockback: 3.0, heavy: true },
    ],
    attackPose: poseDagger,
    castPose: (r, cp) => {
      const k = Math.sin(clamp(cp, 0, 1) * Math.PI);
      r.torso.rotation.y = -0.35 * k;
      r.head.rotation.y = 0.3 * k;
      r.leftArm.rotation.x = -1.35;
      r.leftArm.rotation.z = 0.1;
      r.rightArm.rotation.x = -1.0 - 0.55 * k;
      r.rightArm.rotation.z = -0.35;
      r.sword.rotation.x = 0.8;
      r.cape.rotation.x = 0.3 + 0.15 * k;
    },
    skill: {
      id: 'bow',
      name: 'Bow Shot',
      cooldown: 2.2,
      castTime: 0.28,
      icon: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20 18 6"/><path d="M11 6h7v7"/><path d="M4 14l6 6"/></svg>',
      cast(player, ctx) {
        const aim = aimSkill(player, ctx);
        let dist = 14;
        if (aim.target) dist = Math.max(2, Math.min(14, aim.dist));
        // One narrow, long cone: every enemy along the arrow line is hit.
        const half = (16 * Math.PI) / 360;
        if (ctx && ctx.onSwing) {
          ctx.onSwing({
            origin: player.pos, dirX: aim.dirX, dirZ: aim.dirZ, facing: player.facing,
            range: dist, arcCos: Math.cos(half), damage: player.damage * 1.75,
            knockback: 2.4, heavy: false, combo: -1,
          });
        }
        player._spawnProjectile({
          kind: 'arrow',
          x: player.pos.x + aim.dirX * 0.45, z: player.pos.z + aim.dirZ * 0.45, y: 1.2,
          dx: aim.dirX, dz: aim.dirZ, speed: 28, distance: dist,
        });
      },
    },
    icon: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2v11"/><path d="M8 13h8"/><path d="m10 16 2 2 2-2"/><path d="m5 6 3 2M19 6l-3 2"/></svg>',
  },

  mage: {
    id: 'mage',
    name: 'Mage',
    role: 'Ember Scholar',
    blurb: 'Slow, heavy staff blows and a bursting fire bolt.',
    color: '#8fa8ff',
    baseHp: 74, hpPerLevel: 12,
    baseDamage: 17, dmgPerLevel: 3,
    speed: 4.7,
    attacks: [
      { dur: 0.64, hitAt: 0.27, mult: 1.25, range: 2.8, arcDeg: 150, knockback: 4.4, heavy: true },
      { dur: 0.78, hitAt: 0.32, mult: 1.55, range: 3.0, arcDeg: 175, knockback: 6.0, heavy: true },
    ],
    attackPose: poseStaff,
    castPose: (r, cp) => {
      const k = Math.sin(clamp(cp, 0, 1) * Math.PI);
      r.torso.rotation.y = 0.2 * k;
      r.torso.rotation.x = -0.08 * k;
      r.head.rotation.x = -0.15 * k;
      r.rightArm.rotation.x = -1.6 - 0.4 * k;
      r.rightArm.rotation.z = 0.1;
      r.sword.rotation.x = 0.3;
      r.leftArm.rotation.x = -0.9;
      r.leftArm.rotation.z = 0.5;
      r.cape.rotation.x = 0.26 + 0.2 * k;
    },
    skill: {
      id: 'firebolt',
      name: 'Fire Bolt',
      cooldown: 3.4,
      castTime: 0.36,
      icon: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3c2 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-5 1 2 2 2 2 2s0-4 1-7Z"/><circle cx="12" cy="15" r="1.6"/></svg>',
      cast(player, ctx) {
        const aim = aimSkill(player, ctx);
        let dist = aim.target ? Math.max(1.5, Math.min(12, aim.dist)) : 9;
        player._spawnProjectile({
          kind: 'firebolt',
          x: player.pos.x + aim.dirX * 0.5, z: player.pos.z + aim.dirZ * 0.5, y: 1.25,
          dx: aim.dirX, dz: aim.dirZ, speed: 16, distance: dist,
          radius: 2.9, damage: player.damage * 1.55, knockback: 4.2,
        });
      },
    },
    icon: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3c2 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-5 1 2 2 2 2 2s0-4 1-7Z"/><circle cx="12" cy="15" r="1.6"/></svg>',
  },

  cleric: {
    id: 'cleric',
    name: 'Cleric',
    role: 'Shield of Dawn',
    blurb: 'A shield-bash bruiser who can mend his own wounds.',
    color: '#ffe08a',
    baseHp: 132, hpPerLevel: 20,
    baseDamage: 11, dmgPerLevel: 2,
    speed: 5.0,
    attacks: [
      { dur: 0.44, hitAt: 0.15, mult: 1.0, range: 2.3, arcDeg: 105, knockback: 4.5, heavy: false },
      { dur: 0.6, hitAt: 0.2, mult: 1.35, range: 2.5, arcDeg: 130, knockback: 6.5, heavy: true },
    ],
    attackPose: poseBash,
    castPose: (r, cp) => {
      const k = Math.sin(clamp(cp, 0, 1) * Math.PI);
      r.torso.rotation.x = -0.08 * k;
      r.head.rotation.x = -0.1 * k;
      r.leftArm.rotation.x = -1.2;
      r.leftArm.rotation.z = 0.1;
      r.shield.rotation.x = -0.2;
      r.rightArm.rotation.x = -0.3;
      r.rightArm.rotation.z = -0.5;
      r.sword.rotation.x = 0.5;
      r.cape.rotation.x = 0.3 + 0.15 * k;
    },
    skill: {
      id: 'mend',
      name: 'Mend',
      cooldown: 8,
      castTime: 0.36,
      icon: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
      cast(player) {
        const amount = Math.max(24, Math.round(player.maxHp * 0.32));
        player.heal(amount);
        player._spawnRing(player.pos.x, player.pos.z, 0x6bf08a, 0.4, 2.0, 0.55);
        player._spawnRing(player.pos.x, player.pos.z, 0xffe9a0, 0.2, 1.25, 0.4, 0.12);
      },
    },
    icon: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 19 6v5.2c0 4.4-2.9 7.6-7 9.8-4.1-2.2-7-5.4-7-9.8V6l7-3Z"/><path d="M12 8v7M8.5 11.5h7"/></svg>',
  },
};

// ---------------------------------------------------------------- helpers

/** HP and damage for a class at a level. */
export function classStats(clsOrId, level) {
  const cls = typeof clsOrId === 'string' ? (CLASSES[clsOrId] || CLASSES[DEFAULT_CLASS]) : clsOrId;
  const lv = Math.max(1, level || 1);
  return {
    maxHp: cls.baseHp + (lv - 1) * cls.hpPerLevel,
    damage: cls.baseDamage + (lv - 1) * cls.dmgPerLevel,
  };
}

export function readStoredClass() {
  try {
    const id = localStorage.getItem(STORE_KEY);
    return id && CLASSES[id] ? id : null;
  } catch (error) {
    return null;
  }
}

export function setStoredClass(id) {
  if (!CLASSES[id]) return;
  try { localStorage.setItem(STORE_KEY, id); } catch (error) { /* storage can be blocked */ }
}

/**
 * Pick the class for a run state.
 * A state that names a valid class wins. Otherwise the saved class is used,
 * and an old save with no class falls back to the warrior.
 */
export function resolveClassId(state) {
  if (state && typeof state.class === 'string' && CLASSES[state.class]) {
    setStoredClass(state.class);
    return state.class;
  }
  return readStoredClass() || DEFAULT_CLASS;
}
