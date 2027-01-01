// Bladebound level 6: The Warden's Crypt.
// One hand-drawn tile map. 34 columns x 30 rows, 2.0 world units per tile.
// The stone crypt under the forge, where the four Wardens were made. An entry vault with
// a tablet, a long hall of four equal tomb alcoves (a statue and a candle in each, one
// chest in a side alcove), a round middle room with a ring of pillars, the west crypt
// store (Crypt Key, chest, slimes), the east cell block (chest, caster, tablet), the
// sealed north door, the crypt heart arena and the beacon chamber.
//
// Legend (the same as levels 1 to 5), plus A for the four statue alcove spots:
//   #  wall            .  floor           S  player start    E  exit gate
//   B  beacon          D  sealed door     K  the Crypt Key  1-8  enemy spawn groups
//   W  the Warden Smith  C  chest         T  torch (floor tile, torch on the wall beside it)
//   P  pillar (crypt pillar)  L  lore tablet
//
// Route, south to north:
//   entry vault (S) with a tablet -> long hall (four tomb alcoves, one group, one chest
//   in the west side alcove) -> round middle room (pillar ring, two groups), with the
//   west crypt store (K, chest, slime group) and east cell block (chest, caster group,
//   tablet) on either side -> sealed north door (D) -> crypt heart arena (W, two groups)
//   -> beacon chamber (B, one chest, one slime group) -> exit gate (E) in the far north
//   wall. All four tomb alcoves are the same size. The key is reachable before the door.
//   There are no hazards in the crypt; every open tile is reachable once the door is open.

export default {
  id: 'wardens-crypt',
  name: "The Warden's Crypt",
  storyKey: 'wardens-crypt',
  tile: 2.0,
  tiles: [
    '################E#################',
    '###########............###########',
    '###########..C.....8...###########',
    '###########......B.....###########',
    '###########T..........T###########',
    '###############...################',
    '########' + 'T.P............P.T' + '########',
    '########' + '......6...........' + '########',
    '########..P............P..########',
    '########........W.........########',
    '########..................########',
    '########..P....7.....P....########',
    '################D#################',
    '#############........#############',
    '##' + '....T.' + '###' + '....P..P....' + '###' + '...T..' + '##',
    '##' + '..C...' + '##' + '...P......P...' + '##' + '...C..' + '##',
    '##' + '.K....' + '..' + '.....2..3.....' + '..' + '.....L' + '##',
    '##' + '...4..' + '##' + '...P......P...' + '##' + '...5..' + '##',
    '##' + '......' + '###' + '....P..P....' + '###' + '......' + '##',
    '###########' + '............' + '###########',
    '####' + '....' + '.T..............T.' + '....' + '####',
    '####' + '..C.' + '.......1..........' + '....' + '####',
    '####' + '####' + 'T................T' + '####' + '####',
    '####' + '....' + '..................' + '....' + '####',
    '####' + '....' + '..................' + '....' + '####',
    '###########' + 'T..........T' + '###########',
    '###########' + '.....S......' + '###########',
    '###########' + '............' + '###########',
    '###########' + '.L..........' + '###########',
    '##################################',
  ],
  groups: {
    '1': { kind: 'skeleton', count: 2, radius: 2.0 },
    '2': { kind: 'imp', count: 2, radius: 2.0 },
    '3': { kind: 'skeleton', count: 2, radius: 2.0 },
    '4': { kind: 'slime', count: 2, radius: 1.4 },
    '5': { kind: 'caster', count: 1, radius: 1.0 },
    '6': { kind: 'brute', count: 1, radius: 1.0 },
    '7': { kind: 'skeleton', count: 2, radius: 2.0 },
    '8': { kind: 'slime', count: 2, radius: 1.8 },
  },
  warden: { kind: 'crypt', name: 'The Warden Smith' },
  chests: [
    { id: 1, loot: { gold: 34, gear: 'rare' } },
    { id: 2, loot: { gold: 30, gear: 'uncommon' } },
    { id: 3, loot: { gold: 32, gear: 'uncommon' } },
    { id: 4, loot: { gold: 28, gear: 'uncommon' } },
  ],
  tablets: [
    { id: 'fourwardens', col: 12, row: 28, rot: Math.PI },
    { id: 'cryptsmith', col: 31, row: 16, rot: -Math.PI / 2 },
  ],
  // The four equal tomb alcoves in the long hall: a statue and a candle in each.
  // West bays face east, east bays face west.
  alcoves: [
    { col: 5, row: 20, rot: Math.PI / 2 },
    { col: 5, row: 23, rot: Math.PI / 2 },
    { col: 27, row: 20, rot: -Math.PI / 2 },
    { col: 27, row: 23, rot: -Math.PI / 2 },
  ],
  // Stone and iron arches over the gateways (drawn in code from the crypt theme).
  arches: [
    { col: 16.5, row: 24, rot: 0 },
    { col: 16.5, row: 20, rot: 0 },
    { col: 16.5, row: 13, rot: 0 },
  ],
  lighting: { hemi: 1.05, hemiSky: 0xb8e6dc, hemiGround: 0x1f2a2a, sun: 1.75, fogNear: 18, fogFar: 46, sky: 0x07100f, sunColor: 0xcfe9e2, rim: 0.8 },
  theme: 'crypt',
};
