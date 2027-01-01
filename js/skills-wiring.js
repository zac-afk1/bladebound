// Bladebound skill wiring: turns saved tree states into live player numbers.
// One place applies the tree passives (js/skills.js aggregate) and the active
// skills (js/class-abilities.js) to the player. Nothing here touches the DOM.

import { CLASS_TREE_IDS, aggregate, nodeById, sanitizeTree, availablePoints } from './skills.js';
import { ABILITIES } from './class-abilities.js';

const COOLDOWN_FLOOR = 0.4;

export function emptyTrees() {
  const trees = {};
  for (const cid of CLASS_TREE_IDS) trees[cid] = {};
  return trees;
}

/** Make sure the run state has a tree object for every class. Returns state.trees. */
export function ensureTrees(state) {
  if (!state || typeof state !== 'object') return emptyTrees();
  if (!state.trees || typeof state.trees !== 'object') state.trees = emptyTrees();
  for (const cid of CLASS_TREE_IDS) {
    const t = state.trees[cid];
    if (!t || typeof t !== 'object' || Array.isArray(t)) state.trees[cid] = {};
  }
  return state.trees;
}

/** Run every class's tree through sanitizeTree at the given level (trims over-spent ranks). */
export function sanitizeAllTrees(state) {
  const trees = ensureTrees(state);
  const level = state && Number.isFinite(Number(state.level)) ? Number(state.level) : 1;
  for (const cid of CLASS_TREE_IDS) trees[cid] = sanitizeTree(trees[cid], level);
  return trees;
}

/** Points left to spend for the state's current class. */
export function pointsLeft(state) {
  if (!state) return 0;
  const trees = ensureTrees(state);
  const cls = CLASS_TREE_IDS.includes(state.class) ? state.class : 'warrior';
  return availablePoints(trees[cls], state.level);
}

function treeStateOf(player) {
  const trees = player && player.trees;
  const cls = player && player.classId;
  const t = trees && trees[cls];
  return t && typeof t === 'object' ? t : {};
}

/** Sum of one passive key for the player's current class. */
export function treeBonus(player, key) {
  const b = player && player._tree && player._tree.bonuses;
  const v = b ? Number(b[key]) : 0;
  return Number.isFinite(v) ? v : 0;
}

function sumPassives(player) {
  const agg = aggregate(treeStateOf(player));
  const b = agg.bonuses;
  return {
    bonuses: b,
    actives: agg.actives.filter((id) => !!ABILITIES[id]),
    upgrades: agg.upgrades,
    spent: agg.spent,
    attackSpeed: 1 + b.attackSpeedMult,
    moveSpeed: 1 + b.moveSpeedMult,
    skillPower: 1 + b.skillPowerMult,
    healPower: 1 + b.healPowerMult,
    knockback: 1 + b.knockbackMult,
    range: 1 + b.rangeBonus,
    cooldown: Math.max(COOLDOWN_FLOOR, 1 + b.cooldownMult),
    dodgeCooldown: Math.max(COOLDOWN_FLOOR, 1 + b.dodgeCooldownMult),
    critMult: 1.5 + b.critMultBonus,
    goldFind: 1 + b.goldMult,
  };
}

/**
 * Apply the current class's tree passives on top of the normal stat recalc.
 * Call only from Player.recalcStats (after base + gear) so it is never doubled.
 * Flat passives are added to the stats; multiplier passives are stored in player._tree.
 */
export function applyTreeBonuses(player) {
  if (!player) return null;
  const tree = sumPassives(player);
  const b = tree.bonuses;
  player.maxHp = (Number(player.maxHp) || 0) + b.hpBonus;
  player.damage = (Number(player.damage) || 0) + b.damageFlat;
  player.armour = (Number(player.armour) || 0) + b.armourBonus;
  player.crit = (Number(player.crit) || 0) + b.critBonus;
  player._tree = tree;
  return tree;
}

/** Upgrade effects of the class's skill-upgrade nodes, for the class's base skill only. */
export function upgradeFor(player, skillId) {
  const out = { cooldownMult: 0, skillPowerMult: 0, healPowerMult: 0 };
  if (!player || !player._tree || !skillId) return out;
  const state = treeStateOf(player);
  for (const id of player._tree.upgrades) {
    const node = nodeById(id);
    const up = node && node.effect && node.effect.upgrade;
    if (!up || up.skill !== skillId) continue;
    const rank = Math.max(0, Math.floor(Number(state[id]) || 0));
    if (rank <= 0) continue;
    for (const key of Object.keys(out)) {
      const scale = up[key];
      if (Array.isArray(scale)) {
        out[key] += (Number(scale[0]) || 0) + (Number(scale[1]) || 0) * (rank - 1);
      }
    }
  }
  return out;
}

/** Cooldown factor for the base skill: tree cooldown mult plus its upgrade, floored at 0.4. */
export function baseSkillCooldownMult(player) {
  const up = player && player.cls && player.cls.skill ? upgradeFor(player, player.cls.skill.id) : null;
  const base = player && player._tree ? player._tree.cooldown : 1;
  return Math.max(COOLDOWN_FLOOR, base + (up ? up.cooldownMult : 0));
}

/** Cooldown in seconds for one unlocked active skill. */
export function activeCooldown(player, id) {
  const ability = ABILITIES[id];
  if (!ability) return 0;
  const cdMult = player && player._tree ? player._tree.cooldown : 1;
  return Math.max(0, ability.cooldown * Math.max(COOLDOWN_FLOOR, cdMult));
}

/** Extra damage multiplier in force right now: tree damage passives and the War Cry buff. */
export function treeDamageMult(player) {
  const treeMult = 1 + treeBonus(player, 'damageMult');
  const buff = player && player._bbBuff;
  if (buff && Number.isFinite(buff.until) && performance.now() < buff.until && Number.isFinite(buff.damageMult)) {
    return treeMult * buff.damageMult;
  }
  return treeMult;
}
