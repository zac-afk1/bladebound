// Bladebound skill trees: pure data and pure functions.
// No DOM, no Three.js, no imports, no side effects on import.
//
// Each class has one tree: { id, classId, name, blurb, nodes }.
// Node shape: { id, name, tier, maxRank, requires, kind, desc, icon, effect }.
//   kind 'passive'       -> effect = { passive: { <key>: [rank1, step], ... } }
//   kind 'active'        -> effect = { active: { cooldown, ...tuning } }
//   kind 'skill-upgrade' -> effect = { upgrade: { skill: '<base skill id>', <key>: [rank1, step], ... } }
// A passive value at rank r is: rank1 + step * (r - 1).
//
// Units for passive keys:
//   damageMult, attackSpeedMult, moveSpeedMult, skillPowerMult, healPowerMult,
//   knockbackMult, rangeBonus, goldMult, lifestealPct : fraction (0.08 = +8%)
//   damageFlat, hpBonus, armourBonus                   : flat number added
//   critBonus                                          : percent points (4 = +4% crit chance, like gear 'crit')
//   critMultBonus                                      : added to the x1.5 crit multiplier (0.2 -> x1.7)
//   cooldownMult, dodgeCooldownMult                    : added to the cooldown factor (negative = faster)
// treeState is a plain object { nodeId: rank }. Only ranks above 0 are stored.

export const CLASS_TREE_IDS = ['warrior', 'rogue', 'mage', 'cleric'];

export const PASSIVE_KEYS = [
  'damageMult', 'damageFlat', 'hpBonus', 'armourBonus',
  'critBonus', 'critMultBonus', 'attackSpeedMult', 'rangeBonus',
  'cooldownMult', 'goldMult', 'lifestealPct', 'moveSpeedMult',
  'skillPowerMult', 'healPowerMult', 'knockbackMult', 'dodgeCooldownMult',
];

// All active node ids, in class order then tier order.
export const ACTIVE_NODE_IDS = [
  'warrior-whirl', 'warrior-shout',
  'rogue-volley', 'rogue-shadow',
  'mage-frost', 'mage-chain',
  'cleric-smite', 'cleric-aegis',
];

// ---------------------------------------------------------------- data helpers

const SVG_OPEN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';

function icon(body) { return SVG_OPEN + body + '</svg>'; }
function passive(effect) { return { passive: effect }; }
function active(tuning) { return { active: tuning }; }
function upgrade(skill, effect) { return { upgrade: { skill, ...effect } }; }

// ---------------------------------------------------------------- trees

export const SKILL_TREES = {
  warrior: {
    id: 'warrior',
    classId: 'warrior',
    name: 'Iron Vow',
    blurb: 'Heavy blows, strong armour and the shield.',
    nodes: [
      {
        id: 'warrior-iron-skin', name: 'Iron Skin', tier: 1, maxRank: 3, requires: [], kind: 'passive',
        desc: 'You are tough. +10 max HP and +2 armour, more at higher ranks.',
        icon: icon('<path d="M12 3 19 6v5c0 4.4-2.9 7.6-7 9.8C7.8 18.6 5 15.4 5 11V6l7-3Z"/><path d="M9 12h6"/>'),
        effect: passive({ hpBonus: [10, 6], armourBonus: [2, 2] }),
      },
      {
        id: 'warrior-heavy-hands', name: 'Heavy Hands', tier: 1, maxRank: 3, requires: [], kind: 'passive',
        desc: 'Your sword hits harder. +8% damage, more at higher ranks.',
        icon: icon('<path d="M19 5 9 15"/><path d="M14 5h5v5"/><path d="m6 14 4 4"/><path d="m8 16-3 3"/>'),
        effect: passive({ damageMult: [0.08, 0.04] }),
      },
      {
        id: 'warrior-crushing-blow', name: 'Crushing Blow', tier: 1, maxRank: 3, requires: [], kind: 'passive',
        desc: 'Hits push foes far. +1 damage and +20% knockback, more at higher ranks.',
        icon: icon('<path d="m14 3 7 7-3 3-7-7 3-3Z"/><path d="M12 10 4 18l2 2 8-8"/>'),
        effect: passive({ damageFlat: [1, 1], knockbackMult: [0.2, 0.1] }),
      },
      {
        id: 'warrior-shield-wall', name: 'Shield Wall', tier: 2, maxRank: 3, requires: ['warrior-iron-skin'], kind: 'passive',
        desc: 'Hide behind your shield. +5 armour and +8 max HP, more at higher ranks.',
        icon: icon('<path d="M12 3 20 6v6c0 4.5-3.3 7.8-8 9.8C7.3 19.8 4 16.5 4 12V6l8-3Z"/><path d="M12 7v10M8 11h8"/>'),
        effect: passive({ armourBonus: [5, 4], hpBonus: [8, 8] }),
      },
      {
        id: 'warrior-battle-fury', name: 'Battle Fury', tier: 2, maxRank: 3, requires: ['warrior-heavy-hands'], kind: 'passive',
        desc: 'Swing your sword faster. +6% attack speed, more at higher ranks.',
        icon: icon('<path d="M6 11V8a2 2 0 0 1 4 0v1V7a2 2 0 0 1 4 0v2V8a2 2 0 0 1 4 0v7c0 3-2 5-5 5h-2c-3 0-5-2-6-5l-1-3a2 2 0 0 1 2-1Z"/>'),
        effect: passive({ attackSpeedMult: [0.06, 0.04] }),
      },
      {
        id: 'warrior-whirl', name: 'Whirlwind', tier: 2, maxRank: 1, requires: ['warrior-crushing-blow'], kind: 'active',
        desc: 'Spin with your sword and cut every foe around you.',
        icon: icon('<path d="M20 12a8 8 0 1 1-2.3-5.7"/><path d="M20 4v5h-5"/><path d="m12 5 1.5 4.5L18 11l-4.5 1.5L12 17l-1.5-4.5L6 11l4.5-1.5L12 5Z"/>'),
        effect: active({ cooldown: 6, radius: 3.2, powerMult: 1.4, hits: 2 }),
      },
      {
        id: 'warrior-shout', name: 'War Cry', tier: 3, maxRank: 1, requires: ['warrior-shield-wall'], kind: 'active',
        desc: 'Shout loud to hurt, push and stun nearby foes.',
        icon: icon('<path d="M4 10v4h3l5 4V6l-5 4H4Z"/><path d="M15 9a4 4 0 0 1 0 6"/><path d="M18 6a8 8 0 0 1 0 12"/>'),
        effect: active({ cooldown: 12, radius: 5, powerMult: 1.0, knockback: 5, stunTime: 1.6 }),
      },
      {
        id: 'warrior-titan-oath', name: 'Titan Oath', tier: 3, maxRank: 2, requires: ['warrior-shield-wall', 'warrior-battle-fury'], kind: 'passive',
        desc: 'Become a titan. +20% damage and +40 max HP, more at rank 2.',
        icon: icon('<path d="M4 18h16"/><path d="m4 18-1-9 5 4 4-7 4 7 5-4-1 9H4Z"/>'),
        effect: passive({ damageMult: [0.2, 0.15], hpBonus: [40, 25] }),
      },
    ],
  },

  rogue: {
    id: 'rogue',
    classId: 'rogue',
    name: 'Quick Silver',
    blurb: 'Daggers, the bow, speed and crits.',
    nodes: [
      {
        id: 'rogue-swift-feet', name: 'Swift Feet', tier: 1, maxRank: 3, requires: [], kind: 'passive',
        desc: 'You run faster and roll sooner. +5% move speed and -8% roll cooldown, more at higher ranks.',
        icon: icon('<path d="M3 8h9M3 12h6M3 16h9"/><path d="m14 9 4 3-4 3"/>'),
        effect: passive({ moveSpeedMult: [0.05, 0.03], dodgeCooldownMult: [-0.08, -0.04] }),
      },
      {
        id: 'rogue-keen-eye', name: 'Keen Eye', tier: 1, maxRank: 3, requires: [], kind: 'passive',
        desc: 'You spot weak points. +4% crit chance, more at higher ranks.',
        icon: icon('<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>'),
        effect: passive({ critBonus: [4, 2] }),
      },
      {
        id: 'rogue-quick-hands', name: 'Quick Hands', tier: 1, maxRank: 3, requires: [], kind: 'passive',
        desc: 'Your daggers move fast. +6% attack speed, more at higher ranks.',
        icon: icon('<path d="M19 5 9 15"/><path d="m7 13 4 4"/><path d="m9 15-4 4"/><path d="M3 7l3 1M3 11l2 1"/>'),
        effect: passive({ attackSpeedMult: [0.06, 0.04] }),
      },
      {
        id: 'rogue-deadly-strikes', name: 'Deadly Strikes', tier: 2, maxRank: 3, requires: ['rogue-keen-eye'], kind: 'passive',
        desc: 'Your crits hurt more. +20% crit damage, more at higher ranks.',
        icon: icon('<circle cx="12" cy="12" r="7"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/>'),
        effect: passive({ critMultBonus: [0.2, 0.1] }),
      },
      {
        id: 'rogue-bow-mastery', name: 'Long Shot', tier: 2, maxRank: 2, requires: ['rogue-keen-eye'], kind: 'skill-upgrade',
        desc: 'Bow Shot hits harder and recharges faster.',
        icon: icon('<path d="M5 19a14 14 0 0 0 14-14"/><path d="M5 19 19 5"/><path d="M15 5h4v4"/>'),
        effect: upgrade('bow', { cooldownMult: [-0.15, -0.10], skillPowerMult: [0.20, 0.15] }),
      },
      {
        id: 'rogue-volley', name: 'Rain of Arrows', tier: 2, maxRank: 1, requires: ['rogue-quick-hands'], kind: 'active',
        desc: 'Fire a fan of arrows at the foes in front of you.',
        icon: icon('<path d="M4 20 12 6M12 20V6M20 20 12 6"/><path d="m9 9 3-4 3 4"/>'),
        effect: active({ cooldown: 8, arrows: 5, spreadDeg: 50, range: 10, powerMult: 0.9 }),
      },
      {
        id: 'rogue-shadow', name: 'Shadow Step', tier: 3, maxRank: 1, requires: ['rogue-swift-feet', 'rogue-deadly-strikes'], kind: 'active',
        desc: 'Dash through your foes as a shadow and hit them hard.',
        icon: icon('<path d="M20 14A8 8 0 1 1 10 4a7 7 0 0 0 10 10Z"/><path d="M17 4l.8 1.7 1.7.8-1.7.8L17 9l-.8-1.7-1.7-.8 1.7-.8L17 4Z"/>'),
        effect: active({ cooldown: 10, distance: 6, powerMult: 1.6, stealthTime: 1.5 }),
      },
      {
        id: 'rogue-assassin', name: 'Assassin', tier: 3, maxRank: 2, requires: ['rogue-deadly-strikes', 'rogue-volley'], kind: 'passive',
        desc: 'Every hit can be deadly. +8% crit chance and +25% crit damage, more at rank 2.',
        icon: icon('<path d="m12 2 2 6 6 2-6 2-2 6-2-6-6-2 6-2 2-6Z"/>'),
        effect: passive({ critBonus: [8, 5], critMultBonus: [0.25, 0.15] }),
      },
      {
        id: 'rogue-wind-dancer', name: 'Wind Dancer', tier: 3, maxRank: 2, requires: ['rogue-swift-feet', 'rogue-quick-hands'], kind: 'passive',
        desc: 'You move like the wind. +8% move speed and -15% roll cooldown, more at rank 2.',
        icon: icon('<path d="M3 8c4-4 10-4 12 0s-2 6-5 4-1-5 2-6 7 1 9 5"/><path d="M4 16c5 3 13 3 16-2"/>'),
        effect: passive({ moveSpeedMult: [0.08, 0.04], dodgeCooldownMult: [-0.15, -0.10] }),
      },
    ],
  },

  mage: {
    id: 'mage',
    classId: 'mage',
    name: 'Ember Path',
    blurb: 'Fire, frost and faster cooldowns.',
    nodes: [
      {
        id: 'mage-ember-spark', name: 'Ember Spark', tier: 1, maxRank: 3, requires: [], kind: 'passive',
        desc: 'Your magic burns brighter. +8% damage, more at higher ranks.',
        icon: icon('<path d="M12 3c2 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-5 1 2 2 2 2 2s0-4 1-7Z"/>'),
        effect: passive({ damageMult: [0.08, 0.05] }),
      },
      {
        id: 'mage-frost-skin', name: 'Frost Skin', tier: 1, maxRank: 3, requires: [], kind: 'passive',
        desc: 'Ice guards your body. +12 max HP and +2 armour, more at higher ranks.',
        icon: icon('<path d="M12 2v20M3.5 7l17 10M20.5 7l-17 10"/><path d="m9 4 3 3 3-3M9 20l3-3 3 3"/>'),
        effect: passive({ hpBonus: [12, 8], armourBonus: [2, 2] }),
      },
      {
        id: 'mage-quick-cast', name: 'Quick Cast', tier: 1, maxRank: 3, requires: [], kind: 'passive',
        desc: 'Your skills come back faster. -5% cooldowns, more at higher ranks.',
        icon: icon('<path d="M6 3h12M6 21h12M7 3c0 5 10 5 10 9s-10 4-10 9M17 3c0 5-10 5-10 9s10 4 10 9"/>'),
        effect: passive({ cooldownMult: [-0.05, -0.03] }),
      },
      {
        id: 'mage-fire-mastery', name: 'Fire Mastery', tier: 2, maxRank: 3, requires: ['mage-ember-spark'], kind: 'passive',
        desc: 'Your fire skills hit harder. +10% skill power, more at higher ranks.',
        icon: icon('<path d="M12 3c2 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-5 1 2 2 2 2 2s0-4 1-7Z"/><path d="M12 13c1 1 2 2 2 3a2 2 0 0 1-4 0c0-1 1-2 2-3Z"/>'),
        effect: passive({ skillPowerMult: [0.10, 0.05] }),
      },
      {
        id: 'mage-kindling', name: 'Kindling', tier: 2, maxRank: 2, requires: ['mage-ember-spark'], kind: 'skill-upgrade',
        desc: 'Fire Bolt burns hotter and recharges faster.',
        icon: icon('<path d="M9 6c1 2 3 3 3 6a3 3 0 0 1-6 0c0-1 0-2 1-3 0 1 1 1 1 1s0-2 1-4Z"/><path d="M16 10c1 2 3 3 3 6a3 3 0 0 1-6 0c0-1 0-2 1-3 0 1 1 1 1 1s0-2 1-4Z"/>'),
        effect: upgrade('firebolt', { cooldownMult: [-0.15, -0.10], skillPowerMult: [0.20, 0.15] }),
      },
      {
        id: 'mage-frost', name: 'Frost Nova', tier: 2, maxRank: 1, requires: ['mage-frost-skin'], kind: 'active',
        desc: 'Burst with ice to hurt and freeze nearby foes.',
        icon: icon('<path d="M12 3v18M4 7l16 10M20 7 4 17"/><circle cx="12" cy="12" r="2.2"/>'),
        effect: active({ cooldown: 9, radius: 3.6, powerMult: 1.2, freezeTime: 1.6 }),
      },
      {
        id: 'mage-chain', name: 'Flame Chain', tier: 3, maxRank: 1, requires: ['mage-fire-mastery', 'mage-quick-cast'], kind: 'active',
        desc: 'Your fire leaps from foe to foe.',
        icon: icon('<path d="m13 2-7 10h5l-1 10 8-12h-5l0-8Z"/><circle cx="5" cy="19" r="1.6"/><circle cx="19" cy="20" r="1.6"/>'),
        effect: active({ cooldown: 7, range: 7, jumps: 4, jumpRange: 5, powerMult: 0.9 }),
      },
      {
        id: 'mage-inferno', name: 'Inferno', tier: 3, maxRank: 2, requires: ['mage-fire-mastery'], kind: 'passive',
        desc: 'Call on a storm of fire. +18% skill power and -8% cooldowns, more at rank 2.',
        icon: icon('<path d="M12 2c2 5 7 6 7 12a7 7 0 0 1-14 0c0-3 2-4 3-7 1 2 2 3 2 3s0-5 2-8Z"/><path d="M12 14c1 1 2 2 2 4a2 2 0 0 1-4 0c0-2 1-3 2-4Z"/>'),
        effect: passive({ skillPowerMult: [0.18, 0.10], cooldownMult: [-0.08, -0.05] }),
      },
      {
        id: 'mage-arcane-flow', name: 'Arcane Flow', tier: 3, maxRank: 2, requires: ['mage-quick-cast', 'mage-kindling'], kind: 'passive',
        desc: 'Your spells reach farther and recharge faster. -10% cooldowns and +12% range, more at rank 2.',
        icon: icon('<path d="M21 12a9 9 0 1 1-3-6.7"/><path d="M21 3v5h-5"/>'),
        effect: passive({ cooldownMult: [-0.10, -0.06], rangeBonus: [0.12, 0.06] }),
      },
    ],
  },

  cleric: {
    id: 'cleric',
    classId: 'cleric',
    name: 'Dawn Oath',
    blurb: 'Healing, the shield and holy damage.',
    nodes: [
      {
        id: 'cleric-faith', name: 'Faith', tier: 1, maxRank: 3, requires: [], kind: 'passive',
        desc: 'Your healing is stronger. +10% healing, more at higher ranks.',
        icon: icon('<path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/><circle cx="12" cy="12" r="4"/>'),
        effect: passive({ healPowerMult: [0.10, 0.06] }),
      },
      {
        id: 'cleric-blessed-armour', name: 'Blessed Armour', tier: 1, maxRank: 3, requires: [], kind: 'passive',
        desc: 'Light guards you. +3 armour and +8 max HP, more at higher ranks.',
        icon: icon('<path d="M12 3 20 6v6c0 4.5-3.3 7.8-8 9.8C7.3 19.8 4 16.5 4 12V6l8-3Z"/><path d="M12 8v8M8 12h8"/>'),
        effect: passive({ armourBonus: [3, 2], hpBonus: [8, 5] }),
      },
      {
        id: 'cleric-zeal', name: 'Zeal', tier: 1, maxRank: 3, requires: [], kind: 'passive',
        desc: 'Your holy blows hit harder. +7% damage, more at higher ranks.',
        icon: icon('<path d="M12 4v16M6 9h12"/><path d="m4 4 2 2M20 4l-2 2"/>'),
        effect: passive({ damageMult: [0.07, 0.04] }),
      },
      {
        id: 'cleric-benediction', name: 'Benediction', tier: 2, maxRank: 2, requires: ['cleric-faith'], kind: 'skill-upgrade',
        desc: 'Mend heals more and recharges faster.',
        icon: icon('<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10Z"/><path d="M12 9v4M10 11h4"/>'),
        effect: upgrade('mend', { cooldownMult: [-0.15, -0.10], healPowerMult: [0.20, 0.15] }),
      },
      {
        id: 'cleric-smite', name: 'Holy Smite', tier: 2, maxRank: 1, requires: ['cleric-zeal'], kind: 'active',
        desc: 'Call down a beam of light that burns foes in front of you.',
        icon: icon('<path d="M12 3v14"/><path d="m8 13 4 4 4-4"/><path d="m5 8 2 2M19 8l-2 2M3 14h2M19 14h2"/>'),
        effect: active({ cooldown: 6, range: 7, radius: 2.2, powerMult: 1.6 }),
      },
      {
        id: 'cleric-guardian', name: 'Guardian', tier: 2, maxRank: 3, requires: ['cleric-blessed-armour'], kind: 'passive',
        desc: 'Your hits heal you. Heal 3% of the damage you deal, more at higher ranks.',
        icon: icon('<path d="M12 3 19 6v5c0 4.4-2.9 7.6-7 9.8C7.8 18.6 5 15.4 5 11V6l7-3Z"/><path d="M12 15s-2.5-1.5-2.5-3.2a1.4 1.4 0 0 1 2.5-.9 1.4 1.4 0 0 1 2.5.9C14.5 13.5 12 15 12 15Z"/>'),
        effect: passive({ lifestealPct: [0.03, 0.02] }),
      },
      {
        id: 'cleric-aegis', name: 'Dawn Aegis', tier: 3, maxRank: 1, requires: ['cleric-blessed-armour', 'cleric-benediction'], kind: 'active',
        desc: 'Wrap yourself in light and take half damage for 4 seconds.',
        icon: icon('<path d="M4 18a8 8 0 0 1 16 0"/><path d="M7 18a5 5 0 0 1 10 0"/><path d="M2 21h20"/>'),
        effect: active({ cooldown: 16, duration: 4, damageReduction: 0.5 }),
      },
      {
        id: 'cleric-radiance', name: 'Radiance', tier: 3, maxRank: 2, requires: ['cleric-faith', 'cleric-smite'], kind: 'passive',
        desc: 'Your light shines bright. +20% healing and +15% damage, more at rank 2.',
        icon: icon('<circle cx="12" cy="12" r="3.5"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3"/>'),
        effect: passive({ healPowerMult: [0.20, 0.12], damageMult: [0.15, 0.10] }),
      },
      {
        id: 'cleric-unyielding', name: 'Unyielding', tier: 3, maxRank: 2, requires: ['cleric-blessed-armour', 'cleric-guardian'], kind: 'passive',
        desc: 'You will not fall. +8 armour and +30 max HP, more at rank 2.',
        icon: icon('<path d="M4 20V9l4-4 4 3 4-3 4 4v11H4Z"/><path d="M9 20v-6h6v6"/>'),
        effect: passive({ armourBonus: [8, 5], hpBonus: [30, 20] }),
      },
    ],
  },
};

// ---------------------------------------------------------------- lookup tables (built from the data above)

const NODE_LIST = [];
const NODES_BY_ID = new Map();
for (const classId of CLASS_TREE_IDS) {
  const tree = SKILL_TREES[classId];
  for (const node of tree.nodes) {
    NODE_LIST.push(node);
    NODES_BY_ID.set(node.id, node);
  }
}

function isObject(value) {
  return !!value && typeof value === 'object';
}

/** Rank of one node in a tree state, clamped to 0..maxRank. Junk counts as 0. */
function rankIn(treeState, node) {
  if (!isObject(treeState)) return 0;
  const raw = Number(treeState[node.id]);
  if (!Number.isFinite(raw) || raw <= 0) return 0;
  return Math.min(node.maxRank, Math.floor(raw));
}

function round6(value) {
  return Math.round(value * 1e6) / 1e6;
}

// ---------------------------------------------------------------- API

/** Skill points a hero has earned at a level: 1 per level from 2 on, plus 1 at level 5 and 1 at level 10. */
export function totalPoints(level) {
  const lv = Math.floor(Number(level));
  if (!Number.isFinite(lv) || lv < 2) return 0;
  return (lv - 1) + (lv >= 5 ? 1 : 0) + (lv >= 10 ? 1 : 0);
}

/** Points spent on known nodes in a tree state. */
export function spentPoints(treeState) {
  if (!isObject(treeState)) return 0;
  let total = 0;
  for (const node of NODE_LIST) total += rankIn(treeState, node);
  return total;
}

/** Points left to spend at a level. Never negative. */
export function availablePoints(treeState, level) {
  return Math.max(0, totalPoints(level) - spentPoints(treeState));
}

/** Can this node get one more rank right now? */
export function canUnlock(treeState, nodeId, level) {
  const node = nodeById(nodeId);
  if (!node) return false;
  const state = isObject(treeState) ? treeState : {};
  if (rankIn(state, node) >= node.maxRank) return false;
  if (availablePoints(state, level) < 1) return false;
  for (const reqId of node.requires) {
    const reqNode = nodeById(reqId);
    if (!reqNode || rankIn(state, reqNode) < 1) return false;
  }
  return true;
}

/** Add one rank. Returns a NEW tree state, or the same state unchanged when not allowed. */
export function unlockNode(treeState, nodeId, level) {
  if (!canUnlock(treeState, nodeId, level)) return treeState;
  const node = nodeById(nodeId);
  const next = { ...(isObject(treeState) ? treeState : {}) };
  next[nodeId] = rankIn(next, node) + 1;
  return next;
}

/** Fresh empty tree state. */
export function resetTree(treeState) {
  return {};
}

/** Clean a loaded tree state: drop unknown ids, clamp ranks to maxRank and total ranks to totalPoints(level). */
export function sanitizeTree(treeState, level) {
  const out = {};
  if (!isObject(treeState)) return out;
  let left = totalPoints(level);
  for (const node of NODE_LIST) {
    if (left <= 0) break;
    const rank = Math.min(rankIn(treeState, node), left);
    if (rank > 0) {
      out[node.id] = rank;
      left -= rank;
    }
  }
  return out;
}

/**
 * Sum a tree state into usable values.
 * Returns { bonuses: { every passive key summed, missing keys 0 }, actives: [ids in tier order],
 * upgrades: [ids in tier order], spent }.
 * Unknown ids are ignored and each rank is clamped to maxRank.
 */
export function aggregate(treeState) {
  const bonuses = {};
  for (const key of PASSIVE_KEYS) bonuses[key] = 0;
  const actives = [];
  const upgrades = [];
  let spent = 0;
  const state = isObject(treeState) ? treeState : {};
  NODE_LIST.forEach((node, index) => {
    const rank = rankIn(state, node);
    if (rank <= 0) return;
    spent += rank;
    if (node.kind === 'passive' && node.effect && node.effect.passive) {
      const table = node.effect.passive;
      for (const key of Object.keys(table)) {
        if (!(key in bonuses)) continue;
        const scale = table[key];
        const first = Number(scale[0]) || 0;
        const step = Number(scale[1]) || 0;
        bonuses[key] += first + step * (rank - 1);
      }
    } else if (node.kind === 'active') {
      actives.push({ id: node.id, tier: node.tier, index });
    } else if (node.kind === 'skill-upgrade') {
      upgrades.push({ id: node.id, tier: node.tier, index });
    }
  });
  for (const key of PASSIVE_KEYS) bonuses[key] = round6(bonuses[key]);
  const byTier = (a, b) => (a.tier - b.tier) || (a.index - b.index);
  actives.sort(byTier);
  upgrades.sort(byTier);
  return {
    bonuses,
    actives: actives.map((entry) => entry.id),
    upgrades: upgrades.map((entry) => entry.id),
    spent,
  };
}

/** Tree definition for a class. Unknown ids fall back to the warrior tree. */
export function treeFor(classId) {
  return SKILL_TREES[classId] || SKILL_TREES.warrior;
}

/** Node definition by id, or null when the id is unknown. */
export function nodeById(nodeId) {
  return NODES_BY_ID.get(nodeId) || null;
}
