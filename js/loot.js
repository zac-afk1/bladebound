// Bladebound gear generation and ground loot (coins + gear drops).

import * as THREE from './vendor/three.module.js';
import * as models from './models.js';
import * as world from './world.js';

export const RARITIES = {
  common: { label: 'Common', color: '#e9edf4', glow: 0xb9c2d0, weight: 58 },
  uncommon: { label: 'Uncommon', color: '#5fe085', glow: 0x39b85f, weight: 28 },
  rare: { label: 'Rare', color: '#58a8ff', glow: 0x2f7de0, weight: 11 },
  epic: { label: 'Epic', color: '#cb7bff', glow: 0x9a45e8, weight: 3 },
};

const RARITY_ORDER = ['common', 'uncommon', 'rare', 'epic'];

const NAMES = {
  weapon: {
    common: ['Rusty Shortsword', 'Chipped Falchion', 'Militia Blade', 'Worn Longsword'],
    uncommon: ["Hunter's Edge", 'Verdant Sabre', "Watchman's Brand", 'Tempered Cutlass'],
    rare: ['Moonsteel Blade', 'Tempest Edge', "Warden's Claymore", 'Ghostlight Sabre'],
    epic: ['Emberfang', 'Kingsbane', 'Dawncleaver', 'Worldsplitter'],
  },
  armour: {
    common: ['Scuffed Jerkin', 'Padded Gambeson', 'Worn Hauberk', 'Leather Guard'],
    uncommon: ['Forestward Mail', 'Ironbark Cuirass', "Ranger's Guard", 'Tempered Brigandine'],
    rare: ['Runed Cuirass', 'Stormplate', 'Bulwark Mail', 'Ghoststeel Plate'],
    epic: ['Heart of Embers', "Titan's Shell", 'Dragonbone Plate', 'Aegis of Dawn'],
  },
};

const STAT_LABEL = { weapon: 'Attack', armour: 'Vitality' };

let nextGearId = 1;

export function rarityMeta(rarity) {
  return RARITIES[rarity] || RARITIES.common;
}

export function gearStatLabel(gear) {
  return `${STAT_LABEL[gear.slot] || 'Power'} +${gear.value}`;
}

export function gearScore(gear) {
  return gear ? gear.value : 0;
}

function pick(values, rng) {
  return values[Math.min(values.length - 1, Math.floor(rng() * values.length))];
}

function rollRarity(level, forced, rng) {
  if (forced && RARITIES[forced]) return forced;
  const lv = Math.max(1, level) - 1;
  const weights = {
    common: Math.max(22, RARITIES.common.weight - lv * 2.2),
    uncommon: RARITIES.uncommon.weight + lv * 0.9,
    rare: RARITIES.rare.weight + lv * 1.1,
    epic: RARITIES.epic.weight + lv * 0.35,
  };
  let total = 0;
  for (const key of RARITY_ORDER) total += weights[key];
  let roll = rng() * total;
  for (const key of RARITY_ORDER) {
    roll -= weights[key];
    if (roll <= 0) return key;
  }
  return 'common';
}

/**
 * Generate one gear item. `forcedRarity` can be common|uncommon|rare|epic.
 * Swap the tables above (or pass a custom rng) to add new gear later.
 */
export function generateGear(level = 1, forcedRarity = null, rng = Math.random) {
  const rarity = rollRarity(level, forcedRarity, rng);
  const slot = rng() < 0.5 ? 'weapon' : 'armour';
  const lv = Math.max(1, level) - 1;
  const ranges = {
    weapon: {
      common: [2, 4], uncommon: [4, 7], rare: [7, 11], epic: [11, 17],
    },
    armour: {
      common: [8, 14], uncommon: [15, 25], rare: [25, 38], epic: [38, 56],
    },
  };
  const [lo, hi] = ranges[slot][rarity];
  const perLevel = slot === 'weapon' ? 0.4 : 1.4;
  const bonus = Math.floor(lv * perLevel);
  const value = lo + bonus + Math.floor(rng() * (hi - lo + 1));
  return {
    id: `g${Date.now().toString(36)}-${nextGearId++}`,
    slot,
    rarity,
    name: pick(NAMES[slot][rarity], rng),
    stat: slot === 'weapon' ? 'attack' : 'vitality',
    value,
  };
}

/** Drops on the ground, their toss physics and automatic pickup. */
export class LootManager {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'loot';
    scene.add(this.group);
    this.drops = [];
    this.time = 0;
    /** Called with (value, drop). Add gold to the run here. */
    this.onGold = null;
    /** Called with (gear, drop). Return true if accepted, false to leave it. */
    this.onGear = null;
  }

  clear() {
    for (const drop of this.drops) this.group.remove(drop.root);
    this.drops.length = 0;
  }

  _add(drop) {
    this.drops.push(drop);
    this.group.add(drop.root);
    return drop;
  }

  _tossFrom(x, z, power) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 1.1 + Math.random() * power;
    return { vx: Math.cos(angle) * speed, vy: 2.8 + Math.random() * 2.2, vz: Math.sin(angle) * speed };
  }

  /** Split a gold amount into several bouncing coins. */
  spawnGold(position, total, options = {}) {
    const amount = Math.max(1, Math.round(total));
    const count = Math.min(5, Math.max(1, Math.ceil(amount / 2)));
    const parts = [];
    let left = amount;
    for (let i = 0; i < count; i++) {
      const value = i === count - 1 ? left : Math.max(1, Math.round(left / (count - i)));
      parts.push(value);
      left -= value;
      if (left <= 0) break;
    }
    for (const value of parts) {
      const root = models.makeCoin();
      root.position.set(position.x, 0.75, position.z);
      const toss = this._tossFrom(position.x, position.z, options.spread ?? 1.8);
      this._add({
        kind: 'gold', value, root, display: root.userData.spin,
        vx: toss.vx, vy: toss.vy, vz: toss.vz, grounded: false,
        age: 0, pickupDelay: options.delay ?? 0.25, phase: Math.random() * 6.28,
      });
    }
  }

  /** Drop one gear item. Generates gear when `item` is omitted. */
  spawnGear(position, item = null, options = {}) {
    const gear = item || generateGear(options.level || 1, options.rarity || null);
    const root = models.makeGearDrop(gear.rarity, gear.slot);
    root.position.set(position.x, 0.85, position.z);
    const toss = this._tossFrom(position.x, position.z, 1.3);
    this._add({
      kind: 'gear', gear, root, display: root.userData.item,
      vx: toss.vx, vy: toss.vy, vz: toss.vz, grounded: false,
      age: 0, pickupDelay: options.delay ?? 0.35, phase: Math.random() * 6.28,
    });
    return gear;
  }

  _keepOnFloor(drop, nx, nz) {
    if (world.isWalkable(nx, drop.root.position.z, 0.28) && world.isWalkable(nx, nz, 0.28)) {
      drop.root.position.x = nx;
      drop.root.position.z = nz;
      return true;
    }
    drop.vx *= -0.45;
    drop.vz *= -0.45;
    return false;
  }

  update(dt, playerPos, playing) {
    this.time += dt;
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const drop = this.drops[i];
      const root = drop.root;
      drop.age += dt;
      if (drop.pickupDelay > 0) drop.pickupDelay -= dt;

      // Toss + settle.
      if (!drop.grounded) {
        drop.vy -= 15 * dt;
        this._keepOnFloor(drop, root.position.x + drop.vx * dt, root.position.z + drop.vz * dt);
        root.position.y += drop.vy * dt;
        drop.vx *= Math.exp(-1.6 * dt);
        drop.vz *= Math.exp(-1.6 * dt);
        if (root.position.y <= 0) {
          root.position.y = 0;
          if (Math.abs(drop.vy) > 1.8) {
            drop.vy = -drop.vy * 0.32;
          } else {
            drop.vy = 0;
            drop.vx = 0;
            drop.vz = 0;
            drop.grounded = true;
          }
        }
      }

      if (drop.kind === 'gold') {
        if (drop.display) drop.display.rotation.y += dt * 3.4;
        // Gentle magnet so gold is pleasant to collect.
        if (drop.grounded && playing && drop.age > drop.pickupDelay) {
          const dx = playerPos.x - root.position.x;
          const dz = playerPos.z - root.position.z;
          const d = Math.hypot(dx, dz);
          if (d < 2.15 && d > 0.05) {
            const pull = Math.min(d, (7.5 * dt) * (1.15 - d / 2.6));
            this._keepOnFloor(drop, root.position.x + (dx / d) * pull, root.position.z + (dz / d) * pull);
          }
        }
      } else if (drop.display) {
        drop.display.position.y = 0.86 + Math.sin(this.time * 2.8 + drop.phase) * 0.09;
        drop.display.rotation.y += dt * 1.5;
      }

      // Pickup.
      const dx = playerPos.x - root.position.x;
      const dz = playerPos.z - root.position.z;
      const d2 = dx * dx + dz * dz;
      const reach = drop.kind === 'gold' ? 1.0 : 1.15;
      if (playing && root.position.y < 0.85 && drop.age > drop.pickupDelay && d2 < reach * reach) {
        if (drop.kind === 'gold') {
          if (this.onGold) this.onGold(drop.value, drop);
          this._remove(i);
        } else if (this.onGear) {
          const accepted = this.onGear(drop.gear, drop);
          if (accepted) this._remove(i);
          else drop.pickupDelay = 1.2;
        }
      }
    }
  }

  _remove(index) {
    const [drop] = this.drops.splice(index, 1);
    if (drop) this.group.remove(drop.root);
  }
}
