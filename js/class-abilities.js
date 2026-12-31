// Bladebound active class skills: data and cast logic for the eight active nodes in js/skills.js.
// Export: ABILITIES (keyed by the exact skill tree node ids) and BUFF_FIELDS.
// This file only adds fields through the table below. Nothing else in the game is edited here.
//
// +---------------------- WIRING CONTRACT: read BUFF_FIELDS before wiring +----------------------+
// | player._bbBuff   { damageMult, until }  damage dealt by the player while now < until       |
// | player._bbShield { amount, until }      damage taken by the player while now < until       |
// | enemy.slowUntil  { slowMult }           enemy speed multiplier while now < slowUntil       |
// +--------------------------------------------------------------------------------------------+
//
// Optional ctx helpers this file looks for (all fail soft when missing):
//   ctx.findAim(pos, facing, 0) + ctx.findAim.lastTarget   already provided by main.js
//   ctx.onSwing(swing)                                     already provided by main.js
//   ctx.getEnemies() -> array of live enemies              needed by War Cry, Shadow Dash, Frost Nova, Chain Lightning jumps
//   ctx.hitEnemy(enemy, amount, { dirX, dirZ, knockback, heavy })
//                                                          damage one enemy with normal feedback; falls back to enemy.takeDamage
//   ctx.knockEnemy(enemy, dirX, dirZ, knockback)           push one enemy with no damage; falls back to enemy.knockX/knockZ
//   ctx.movePlayer(dx, dz) -> moved (false = blocked)      Shadow Dash step, clamped to walls (wiring: wrap world.moveCircle)
//   ctx.world.moveCircle(pos, dx, dz, radius) -> moved     optional fallback for the Shadow Dash step
//   ctx.isWalkable(x, z, radius) -> true/false              optional fallback: the dash stops short of blocked spots
//                                                          With none of these, Shadow Dash still moves 6 units and does NOT stop at walls.
// This file has no imports and no side effects on load.

// ---------------------------------------------------------------- wiring contract

export const BUFF_FIELDS = {
  'player._bbBuff': {
    writtenBy: 'warrior-shout',
    shape: '{ damageMult: 1.35, until: performance.now() + 5000 }',
    meaning: 'War Cry damage boost. While performance.now() < until, multiply every damage value the player deals (sword hits, class skill and active skills) by damageMult. Use 1 when the field is missing or expired.',
    wiring: 'js/main.js handleSwing: after the crit roll add: if (player._bbBuff && performance.now() < player._bbBuff.until) damage *= player._bbBuff.damageMult;  (also apply it to player.damage in player.js _castSkill or in the cast functions if you want skills boosted too).',
  },
  'player._bbShield': {
    writtenBy: 'cleric-aegis',
    shape: '{ amount: Math.round(player.maxHp * 0.35), until: performance.now() + 4000 }',
    meaning: 'Aegis shield. While performance.now() < until, player.takeDamage absorbs damage from amount first and lowers amount by the absorbed part. A hit that is fully absorbed costs no HP. The shield is spent when until passes or amount reaches 0.',
    wiring: 'js/player.js takeDamage: after dmg is worked out from armour, before hp is lowered: if (this._bbShield && performance.now() < this._bbShield.until && this._bbShield.amount > 0) { const absorb = Math.min(this._bbShield.amount, dmg); this._bbShield.amount -= absorb; dmg -= absorb; } if (dmg <= 0) return false;',
  },
  'enemy.slowUntil': {
    writtenBy: 'mage-frost',
    shape: 'timestamp in ms (performance.now())',
    meaning: 'While performance.now() < enemy.slowUntil, the enemy moves at speed * enemy.slowMult.',
    wiring: 'js/enemies.js: in _moveChase, _chaseRanged and the lunge speed maths, multiply speed by (performance.now() < (this.slowUntil || 0) ? (this.slowMult || 1) : 1).',
  },
  'enemy.slowMult': {
    writtenBy: 'mage-frost',
    shape: 'number, 0.5 (half speed)',
    meaning: 'Speed multiplier used while enemy.slowUntil is in the future.',
    wiring: 'Same place as enemy.slowUntil.',
  },
  'ctx.movePlayer': {
    writtenBy: 'rogue-shadow (read, not written)',
    shape: '(dx, dz) => moved (true when the hero moved, false when blocked)',
    meaning: 'Optional helper on the cast ctx. Shadow Dash takes 12 steps of 0.5 units (6 units total) and calls this for each step. Return false to stop the dash at a wall. When it is missing, Shadow Dash tries ctx.world.moveCircle, then ctx.isWalkable, and with none of them it does not clamp to walls.',
    wiring: 'js/main.js playerCtx: add movePlayer: (dx, dz) => world.moveCircle(player.pos, dx, dz, HERO_RADIUS). Also add getEnemies: () => enemies.enemies, hitEnemy and knockEnemy (see the header comment).',
  },
};

// ---------------------------------------------------------------- constants

const DEG = Math.PI / 180;
const HERO_RADIUS = 0.5;

const WHIRL_RADIUS = 2.8;
const WHIRL_KNOCKBACK = 4;
const WHIRL_MULT = 1.9;

const SHOUT_RADIUS = 3.5;
const SHOUT_KNOCKBACK = 5;
const SHOUT_BUFF_MULT = 1.35;
const SHOUT_BUFF_MS = 5000;

const VOLLEY_ANGLES = [-18, 0, 18];
const VOLLEY_RANGE = 12;
const VOLLEY_HALF_DEG = 9;
const VOLLEY_MULT = 1.0;

const DASH_DISTANCE = 6;
const DASH_STEP = 0.5;
const DASH_WIDTH = 1.4;
const DASH_MULT = 1.3;

const FROST_RADIUS = 3.2;
const FROST_MULT = 1.2;
const FROST_SLOW_MS = 3000;
const FROST_SLOW_MULT = 0.5;

const CHAIN_FORWARD = 8;
const CHAIN_JUMP_RANGE = 4;
const CHAIN_JUMPS = 3;
const CHAIN_HALF_DEG = 10;
const CHAIN_MULT = 1.4;

const SMITE_RANGE = 3.2;
const SMITE_ARC_DEG = 130;
const SMITE_KNOCKBACK = 5;
const SMITE_MULT = 2.0;

const AEGIS_SHIELD_MS = 4000;
const AEGIS_SHIELD_FRAC = 0.35;
const AEGIS_HEAL_FRAC = 0.10;

// ---------------------------------------------------------------- small helpers (all fail soft)

function nowMs() {
  if (typeof performance !== 'undefined' && performance && typeof performance.now === 'function') return performance.now();
  return Date.now();
}

function num(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function clampNum(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }

function facingOf(player) {
  return num(player && player.facing, 0);
}

function baseDamage(player, mult) {
  return num(player && player.damage, 0) * mult;
}

function enemyRadius(enemy) {
  return enemy && Number.isFinite(enemy.radius) ? enemy.radius : 0;
}

function ring(player, x, z, color, fromScale, toScale, dur, delay = 0) {
  if (!player || typeof player._spawnRing !== 'function') return false;
  if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
  try { player._spawnRing(x, z, color, fromScale, toScale, dur, delay); return true; } catch (error) { return false; }
}

function flash(player, x, z, toScale, dur) {
  if (!player || typeof player._spawnFlash !== 'function') return false;
  if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
  try { player._spawnFlash(x, z, toScale, dur); return true; } catch (error) { return false; }
}

function projectile(player, opts) {
  if (!player || typeof player._spawnProjectile !== 'function') return false;
  try { player._spawnProjectile(opts); return true; } catch (error) { return false; }
}

/** Aim like the class skills do: turn the hero to the nearest foe and remember it. */
function aimFor(player, ctx) {
  let aim = null;
  if (ctx && typeof ctx.findAim === 'function') {
    try { aim = ctx.findAim(player.pos, player.facing, 0); } catch (error) { aim = null; }
  }
  if (Number.isFinite(aim)) {
    player.facing = aim;
    if (player.model && player.model.rotation) player.model.rotation.y = aim;
  }
  let target = null;
  try { target = (ctx && ctx.findAim && ctx.findAim.lastTarget) || null; } catch (error) { target = null; }
  if (target && (target.dead || !target.pos)) target = null;
  const facing = facingOf(player);
  const dist = target ? Math.hypot(target.pos.x - player.pos.x, target.pos.z - player.pos.z) : 0;
  return { dirX: Math.sin(facing), dirZ: Math.cos(facing), target, dist };
}

/** Live enemies from ctx.getEnemies() / ctx.enemies. Always returns an array. */
function foes(ctx) {
  if (!ctx) return [];
  let list = null;
  if (typeof ctx.getEnemies === 'function') {
    try { list = ctx.getEnemies(); } catch (error) { list = null; }
  }
  if (!list && Array.isArray(ctx.enemies)) list = ctx.enemies;
  if (!list && ctx.enemies && Array.isArray(ctx.enemies.enemies)) list = ctx.enemies.enemies;
  if (!Array.isArray(list)) return [];
  return list.filter((e) => e && !e.dead && e.pos && Number.isFinite(e.pos.x) && Number.isFinite(e.pos.z));
}

/** Run the normal swing hit test. Returns true when the swing was sent. */
function swing(player, ctx, opts) {
  if (!ctx || typeof ctx.onSwing !== 'function') return false;
  const facing = facingOf(player);
  const payload = {
    origin: player.pos,
    dirX: Math.sin(facing), dirZ: Math.cos(facing), facing,
    range: 2.5, arcCos: -1, damage: 0, knockback: 0, heavy: false, combo: -1,
    ...(opts || {}),
  };
  try { ctx.onSwing(payload); return true; } catch (error) { return false; }
}

/** Damage one enemy. Uses ctx.hitEnemy when wired, else enemy.takeDamage. */
function strike(ctx, enemy, amount, dirX, dirZ, knockback, heavy) {
  if (!enemy || enemy.dead) return false;
  if (ctx && typeof ctx.hitEnemy === 'function') {
    try { ctx.hitEnemy(enemy, amount, { dirX, dirZ, knockback, heavy: !!heavy }); return true; } catch (error) { /* fall through */ }
  }
  if (typeof enemy.takeDamage === 'function') {
    try { enemy.takeDamage(amount, dirX, dirZ, knockback, !!heavy); return true; } catch (error) { return false; }
  }
  return false;
}

/** Push one enemy with no damage. Uses ctx.knockEnemy when wired, else enemy.knockX/knockZ. */
function shove(ctx, enemy, dirX, dirZ, knockback) {
  if (!enemy || enemy.dead || !(knockback > 0)) return false;
  if (ctx && typeof ctx.knockEnemy === 'function') {
    try { ctx.knockEnemy(enemy, dirX, dirZ, knockback); return true; } catch (error) { /* fall through */ }
  }
  const ks = enemy.def && Number.isFinite(enemy.def.knockScale) ? enemy.def.knockScale : 1;
  let done = false;
  if (Number.isFinite(enemy.knockX)) { enemy.knockX += dirX * knockback * ks; done = true; }
  if (Number.isFinite(enemy.knockZ)) { enemy.knockZ += dirZ * knockback * ks; done = true; }
  return done;
}

/** Move the hero one dash step, clamped when a ctx helper exists. Returns true when it moved. */
function stepPlayer(player, ctx, dx, dz) {
  if (ctx && typeof ctx.movePlayer === 'function') {
    try { return ctx.movePlayer(dx, dz) !== false; } catch (error) { /* fall through */ }
  }
  if (ctx && ctx.world && typeof ctx.world.moveCircle === 'function') {
    try { return !!ctx.world.moveCircle(player.pos, dx, dz, HERO_RADIUS); } catch (error) { /* fall through */ }
  }
  if (ctx && typeof ctx.isWalkable === 'function') {
    try {
      const nx = player.pos.x + dx, nz = player.pos.z + dz;
      const okX = !!ctx.isWalkable(nx, player.pos.z, HERO_RADIUS);
      const okZ = !!ctx.isWalkable(player.pos.x, nz, HERO_RADIUS);
      if (okX) player.pos.x = nx;
      if (okZ) player.pos.z = nz;
      return okX || okZ;
    } catch (error) { /* fall through */ }
  }
  player.pos.x += dx;
  player.pos.z += dz;
  return true;
}

/** Draw a lightning path as a line of small rings. */
function drawBolt(player, points, color) {
  for (let s = 0; s < points.length - 1; s++) {
    const a = points[s], b = points[s + 1];
    const dx = b.x - a.x, dz = b.z - a.z;
    const dist = Math.hypot(dx, dz);
    const steps = Math.max(1, Math.round(dist / 1.1));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      ring(player, a.x + dx * t, a.z + dz * t, color, 0.22, 0.5, 0.24, s * 0.06 + t * 0.08);
    }
  }
}

// ---------------------------------------------------------------- icons

const SVG_OPEN = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';
function icon(body) { return SVG_OPEN + body + '</svg>'; }

// ---------------------------------------------------------------- casts

function castWhirl(player, ctx) {
  if (!player || !player.pos) return;
  const x = player.pos.x, z = player.pos.z, facing = facingOf(player);
  const damage = baseDamage(player, WHIRL_MULT);
  ring(player, x, z, 0xffe9a0, 0.5, WHIRL_RADIUS, 0.36);
  ring(player, x, z, 0xffd27a, 0.3, 1.9, 0.3, 0.08);
  // arcCos -1 turns off the cone test in enemies.hitArc, so every foe in range is hit.
  swing(player, ctx, {
    origin: player.pos, dirX: Math.sin(facing), dirZ: Math.cos(facing), facing,
    range: WHIRL_RADIUS, arcCos: -1, damage, knockback: WHIRL_KNOCKBACK, heavy: true, combo: -1,
  });
}

function castShout(player, ctx) {
  if (!player || !player.pos) return;
  const x = player.pos.x, z = player.pos.z, facing = facingOf(player);
  ring(player, x, z, 0xffd27a, 0.5, SHOUT_RADIUS, 0.5);
  ring(player, x, z, 0xfff4c2, 0.3, 2.4, 0.4, 0.12);
  ring(player, x, z, 0xffb347, 0.2, 1.4, 0.34, 0.24);
  // No damage: push every foe in range with the shove helper only.
  for (const enemy of foes(ctx)) {
    const dx = enemy.pos.x - x, dz = enemy.pos.z - z;
    const dist = Math.hypot(dx, dz);
    if (dist > SHOUT_RADIUS + enemyRadius(enemy)) continue;
    const nx = dist > 0.001 ? dx / dist : Math.sin(facing);
    const nz = dist > 0.001 ? dz / dist : Math.cos(facing);
    shove(ctx, enemy, nx, nz, SHOUT_KNOCKBACK);
  }
  player._bbBuff = { damageMult: SHOUT_BUFF_MULT, until: nowMs() + SHOUT_BUFF_MS };
}

function castVolley(player, ctx) {
  if (!player || !player.pos) return;
  const aim = aimFor(player, ctx);
  const facing = facingOf(player);
  const dist = aim.target ? clampNum(aim.dist, 2, VOLLEY_RANGE) : VOLLEY_RANGE;
  const damage = baseDamage(player, VOLLEY_MULT);
  const arcCos = Math.cos(VOLLEY_HALF_DEG * DEG);
  for (const offset of VOLLEY_ANGLES) {
    const a = facing + offset * DEG;
    const dx = Math.sin(a), dz = Math.cos(a);
    swing(player, ctx, {
      origin: player.pos, dirX: dx, dirZ: dz, facing: a,
      range: dist, arcCos, damage, knockback: 2.2, heavy: false, combo: -1,
    });
    projectile(player, {
      kind: 'arrow',
      x: player.pos.x + dx * 0.45, z: player.pos.z + dz * 0.45, y: 1.2,
      dx, dz, speed: 28, distance: dist,
    });
  }
}

function castShadow(player, ctx) {
  if (!player || !player.pos) return;
  const facing = facingOf(player);
  const dirX = Math.sin(facing), dirZ = Math.cos(facing);
  const damage = baseDamage(player, DASH_MULT);
  const candidates = foes(ctx);
  const hit = new Set();
  ring(player, player.pos.x, player.pos.z, 0x8a6cff, 0.5, 1.3, 0.3);
  const steps = Math.round(DASH_DISTANCE / DASH_STEP);
  for (let i = 0; i < steps; i++) {
    const moved = stepPlayer(player, ctx, dirX * DASH_STEP, dirZ * DASH_STEP);
    if (!moved) break;
    for (const enemy of candidates) {
      if (hit.has(enemy)) continue;
      const dx = enemy.pos.x - player.pos.x, dz = enemy.pos.z - player.pos.z;
      if (Math.hypot(dx, dz) > DASH_WIDTH + enemyRadius(enemy)) continue;
      hit.add(enemy);
      strike(ctx, enemy, damage, dirX, dirZ, 1.5, false);
    }
  }
  if (typeof player._syncModel === 'function') {
    try { player._syncModel(); } catch (error) { /* model follows next frame */ }
  }
  ring(player, player.pos.x, player.pos.z, 0x8a6cff, 0.5, 1.6, 0.32);
  ring(player, player.pos.x, player.pos.z, 0xc9b3ff, 0.3, 1.0, 0.26, 0.06);
}

function castFrost(player, ctx) {
  if (!player || !player.pos) return;
  const x = player.pos.x, z = player.pos.z, facing = facingOf(player);
  const damage = baseDamage(player, FROST_MULT);
  ring(player, x, z, 0x9fe3ff, 0.4, FROST_RADIUS, 0.5);
  ring(player, x, z, 0xdff6ff, 0.25, 2.1, 0.4, 0.1);
  ring(player, x, z, 0x6fc8ff, 0.2, 1.2, 0.32, 0.2);
  swing(player, ctx, {
    origin: player.pos, dirX: Math.sin(facing), dirZ: Math.cos(facing), facing,
    range: FROST_RADIUS, arcCos: -1, damage, knockback: 1.5, heavy: false, combo: -1,
  });
  // Slow every foe in range. The wiring chat honours slowUntil / slowMult (see BUFF_FIELDS).
  const until = nowMs() + FROST_SLOW_MS;
  for (const enemy of foes(ctx)) {
    const dx = enemy.pos.x - x, dz = enemy.pos.z - z;
    if (Math.hypot(dx, dz) > FROST_RADIUS + enemyRadius(enemy)) continue;
    enemy.slowUntil = until;
    enemy.slowMult = FROST_SLOW_MULT;
  }
}

function castChain(player, ctx) {
  if (!player || !player.pos) return;
  const aim = aimFor(player, ctx);
  const damage = baseDamage(player, CHAIN_MULT);
  const boltColor = 0xa8d8ff;
  ring(player, player.pos.x, player.pos.z, 0xc9b3ff, 0.4, 1.3, 0.3);

  // No target: send the bolt 8 units forward as a fast firebolt. It bursts at the end of its path.
  if (!aim.target) {
    const dx = aim.dirX, dz = aim.dirZ;
    const endX = player.pos.x + dx * CHAIN_FORWARD, endZ = player.pos.z + dz * CHAIN_FORWARD;
    drawBolt(player, [{ x: player.pos.x, z: player.pos.z }, { x: endX, z: endZ }], boltColor);
    ring(player, endX, endZ, 0xfff0b0, 0.4, 1.8, 0.34, 0.1);
    projectile(player, {
      kind: 'firebolt',
      x: player.pos.x + dx * 0.5, z: player.pos.z + dz * 0.5, y: 1.25,
      dx, dz, speed: 24, distance: CHAIN_FORWARD,
      radius: 1.8, damage, knockback: 2.0,
    });
    return;
  }

  // Build the chain: aimed target first, then up to 3 more foes within 4 of the last one.
  const chain = [aim.target];
  const taken = new Set(chain);
  for (let jump = 0; jump < CHAIN_JUMPS; jump++) {
    const last = chain[chain.length - 1];
    let best = null, bestDist = Infinity;
    for (const enemy of foes(ctx)) {
      if (taken.has(enemy)) continue;
      const d = Math.hypot(enemy.pos.x - last.pos.x, enemy.pos.z - last.pos.z);
      if (d <= CHAIN_JUMP_RANGE + enemyRadius(enemy) && d < bestDist) { best = enemy; bestDist = d; }
    }
    if (!best) break;
    chain.push(best);
    taken.add(best);
  }

  const points = [{ x: player.pos.x, z: player.pos.z }];
  for (const enemy of chain) points.push({ x: enemy.pos.x, z: enemy.pos.z });
  drawBolt(player, points, boltColor);

  // First hit goes through the normal swing hit test (narrow cone from the hero to the target).
  const target = chain[0];
  const tdx = target.pos.x - player.pos.x, tdz = target.pos.z - player.pos.z;
  const tdist = Math.hypot(tdx, tdz) || 0.001;
  const tnx = tdx / tdist, tnz = tdz / tdist;
  ring(player, target.pos.x, target.pos.z, 0xfff0b0, 0.35, 1.4, 0.32, 0.06);
  const hitTarget = swing(player, ctx, {
    origin: player.pos, dirX: tnx, dirZ: tnz, facing: Math.atan2(tnx, tnz),
    range: tdist + 0.6, arcCos: Math.cos(CHAIN_HALF_DEG * DEG), damage, knockback: 2.0, heavy: false, combo: -1,
  });
  if (!hitTarget) strike(ctx, target, damage, tnx, tnz, 2.0, false);

  // Jumps hit one foe each through ctx.hitEnemy (or enemy.takeDamage).
  for (let i = 1; i < chain.length; i++) {
    const enemy = chain[i];
    const prev = chain[i - 1];
    const dx = enemy.pos.x - prev.pos.x, dz = enemy.pos.z - prev.pos.z;
    const dist = Math.hypot(dx, dz) || 0.001;
    ring(player, enemy.pos.x, enemy.pos.z, 0xfff0b0, 0.35, 1.4, 0.32, 0.06 + i * 0.06);
    strike(ctx, enemy, damage, dx / dist, dz / dist, 2.0, false);
  }
}

function castSmite(player, ctx) {
  if (!player || !player.pos) return;
  const facing = facingOf(player);
  const dirX = Math.sin(facing), dirZ = Math.cos(facing);
  const damage = baseDamage(player, SMITE_MULT);
  ring(player, player.pos.x, player.pos.z, 0xffe08a, 0.5, SMITE_RANGE, 0.42);
  ring(player, player.pos.x, player.pos.z, 0xfff4c2, 0.3, 1.9, 0.34, 0.08);
  flash(player, player.pos.x + dirX * 1.2, player.pos.z + dirZ * 1.2, 3.2, 0.3);
  swing(player, ctx, {
    origin: player.pos, dirX, dirZ, facing,
    range: SMITE_RANGE, arcCos: Math.cos((SMITE_ARC_DEG * DEG) / 2),
    damage, knockback: SMITE_KNOCKBACK, heavy: true, combo: -1,
  });
}

function castAegis(player, ctx) {
  if (!player || !player.pos) return;
  const x = player.pos.x, z = player.pos.z;
  const maxHp = num(player.maxHp, 0);
  player._bbShield = {
    amount: Math.round(maxHp * AEGIS_SHIELD_FRAC),
    until: nowMs() + AEGIS_SHIELD_MS,
  };
  const healAmount = Math.round(maxHp * AEGIS_HEAL_FRAC);
  if (typeof player.heal === 'function') {
    try { player.heal(healAmount); } catch (error) { /* heal is optional */ }
  }
  ring(player, x, z, 0xffe08a, 0.4, 2.6, 0.55);
  ring(player, x, z, 0xfff4c2, 0.3, 2.0, 0.5, 0.18);
  ring(player, x, z, 0xffd27a, 0.2, 1.4, 0.45, 0.36);
  ring(player, x, z, 0xfff4c2, 0.15, 1.0, 0.4, 0.54);
  flash(player, x, z, 2.8, 0.32);
}

// ---------------------------------------------------------------- the table

export const ABILITIES = {
  'warrior-whirl': {
    id: 'warrior-whirl',
    name: 'Whirlwind',
    cooldown: 6,
    castTime: 0.45,
    clip: 'Slash_C',
    icon: icon('<path d="M20 12a8 8 0 1 1-2.3-5.7"/><path d="M20 4v5h-5"/><path d="m12 5 1.5 4.5L18 11l-4.5 1.5L12 17l-1.5-4.5L6 11l4.5-1.5L12 5Z"/>'),
    desc: 'Spin your sword in a big circle and cut every monster around you.',
    cast: castWhirl,
  },
  'warrior-shout': {
    id: 'warrior-shout',
    name: 'War Cry',
    cooldown: 12,
    castTime: 0.4,
    clip: 'Cast',
    icon: icon('<path d="M4 10v4h3l5 4V6l-5 4H4Z"/><path d="M15 9a4 4 0 0 1 0 6"/><path d="M18 6a8 8 0 0 1 0 12"/>'),
    desc: 'Shout loud to push monsters back and make your hits stronger for a moment.',
    cast: castShout,
  },
  'rogue-volley': {
    id: 'rogue-volley',
    name: 'Arrow Volley',
    cooldown: 5,
    castTime: 0.34,
    clip: 'Cast',
    icon: icon('<path d="M4 20 12 6M12 20V6M20 20 12 6"/><path d="m9 9 3-4 3 4"/>'),
    desc: 'Shoot three arrows at once in a wide fan.',
    cast: castVolley,
  },
  'rogue-shadow': {
    id: 'rogue-shadow',
    name: 'Shadow Dash',
    cooldown: 7,
    castTime: 0.24,
    clip: 'Roll',
    icon: icon('<path d="M20 14A8 8 0 1 1 10 4a7 7 0 0 0 10 10Z"/><path d="M17 4l.8 1.7 1.7.8-1.7.8L17 9l-.8-1.7-1.7-.8 1.7-.8L17 4Z"/>'),
    desc: 'Dash forward in a shadow blur and slash every monster you pass.',
    cast: castShadow,
  },
  'mage-frost': {
    id: 'mage-frost',
    name: 'Frost Nova',
    cooldown: 6,
    castTime: 0.4,
    clip: 'Cast',
    icon: icon('<path d="M12 3v18M4 7l16 10M20 7 4 17"/><circle cx="12" cy="12" r="2.2"/>'),
    desc: 'Burst with ice to hurt monsters around you and make them cold and slow.',
    cast: castFrost,
  },
  'mage-chain': {
    id: 'mage-chain',
    name: 'Chain Lightning',
    cooldown: 5,
    castTime: 0.36,
    clip: 'Cast',
    icon: icon('<path d="m13 2-7 10h5l-1 10 8-12h-5l0-8Z"/><circle cx="5" cy="19" r="1.6"/><circle cx="19" cy="20" r="1.6"/>'),
    desc: 'Call lightning that jumps from one monster to the next.',
    cast: castChain,
  },
  'cleric-smite': {
    id: 'cleric-smite',
    name: 'Smite',
    cooldown: 6,
    castTime: 0.42,
    clip: 'Heavy',
    icon: icon('<path d="M12 3v14"/><path d="m8 13 4 4 4-4"/><path d="m5 8 2 2M19 8l-2 2M3 14h2M19 14h2"/>'),
    desc: 'Flash bright light in front of you and throw monsters back.',
    cast: castSmite,
  },
  'cleric-aegis': {
    id: 'cleric-aegis',
    name: 'Aegis',
    cooldown: 14,
    castTime: 0.42,
    clip: 'Cast',
    icon: icon('<path d="M4 18a8 8 0 0 1 16 0"/><path d="M7 18a5 5 0 0 1 10 0"/><path d="M2 21h20"/>'),
    desc: 'Wrap yourself in light, heal a little, and block damage for a moment.',
    cast: castAegis,
  },
};
