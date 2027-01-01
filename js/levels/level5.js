// Bladebound level 5: Ember Forge.
// One hand-drawn tile map. 34 columns x 30 rows, 2.0 world units per tile.
// The forge that made the Hollow King's crown, deep below Crystal Hollow. A cold entry
// hall, a long forge gallery split by a lava channel with two stone bridges, a west
// store room (Ember Key, chest, slimes), an east room (chest, tablet, hex chanter),
// the locked north door, the foundry arena and the beacon chamber.
//
// Legend (the same as levels 1 to 4):
//   #  wall            .  floor           S  player start    E  exit gate
//   B  beacon          D  locked door     K  the Ember Key   1-8  enemy spawn groups
//   W  the Forge Warden  C  chest         T  torch (floor tile, torch on the wall beside it)
//   P  pillar (iron pillar) ~  lava channel (not walkable)   L  lore tablet
//
// Route, south to north:
//   cold entry hall (S) with a tablet -> forge gallery: west half and east half split by
//   a lava channel, joined by two stone bridges (rows 17 and 19); west store room
//   (Ember Key K, one chest, one group) and east room (one chest, one group, a tablet)
//   -> north corridor -> locked door (D) -> foundry arena (W, two groups)
//   -> beacon chamber (B, one chest, one group) -> exit gate (E) in the far north wall.
// The bridges leave open floor on both sides, so the key, the door and every room stay
// reachable. The key is always reachable before the door.

export default {
  id: 'ember-forge',
  name: 'Ember Forge',
  storyKey: 'ember-forge',
  tile: 2.0,
  tiles: [
    '################E#################',
    '###########............###########',
    '###########...8.....C..###########',
    '###########......B.....###########',
    '###########T..........T###########',
    '###############...################',
    '########..P............P..########',
    '########.T..6.........T...########',
    '########..P............P..########',
    '########........W.........########',
    '########..................########',
    '########..P....7.....P....########',
    '########..................########',
    '################D#################',
    '####..........................####',
    '#######....................#######',
    '###...#' + '..P......' + '~~' + '.....P...' + '#' + '...' + '###',
    '###.K.#' + '.....T...' + '..' + '..T......' + '#' + '.L.' + '###',
    '###.4.#' + '...2.....' + '~~' + '...3.....' + '#' + '...' + '###',
    '###...' + '.' + '.........' + '..' + '.........' + '.' + '...' + '###',
    '###...#' + '..P......' + '~~' + '......P..' + '#' + '.C.' + '###',
    '###.C.#' + '....T....' + '~~' + '....T....' + '#' + '.5.' + '###',
    '###...#' + '.........' + '~~' + '.........' + '#' + '...' + '###',
    '#######....................#######',
    '###########............###########',
    '###########............###########',
    '##########.T....S....T..##########',
    '##########....1.........##########',
    '##########..L...........##########',
    '##################################',
  ],
  groups: {
    '1': { kind: 'slime', count: 3, radius: 2.0 },
    '2': { kind: 'skeleton', count: 2, radius: 1.6 },
    '3': { kind: 'imp', count: 2, radius: 2.2 },
    '4': { kind: 'slime', count: 2, radius: 1.2 },
    '5': { kind: 'caster', count: 1, radius: 1.0 },
    '6': { kind: 'skeleton', count: 2, radius: 1.8 },
    '7': { kind: 'brute', count: 1, radius: 1.0 },
    '8': { kind: 'slime', count: 2, radius: 1.8 },
  },
  warden: { kind: 'forge', name: 'The Forge Warden' },
  chests: [
    { id: 1, loot: { gold: 28, gear: 'uncommon' } },
    { id: 2, loot: { gold: 34, gear: 'rare' } },
    { id: 3, loot: { gold: 30, gear: 'uncommon' } },
  ],
  tablets: [
    { id: 'crown', col: 12, row: 28, rot: Math.PI },
    { id: 'forgewarden', col: 29, row: 17, rot: -Math.PI / 2 },
  ],
  // Stone and iron arches over the gateways (drawn in code from the ember theme).
  arches: [
    { col: 16.5, row: 24, rot: 0 },
    { col: 16.5, row: 19, rot: 0 },
    { col: 16.5, row: 14, rot: 0 },
  ],
  lighting: { hemi: 1.0, hemiSky: 0xffd9b0, hemiGround: 0x2a2220, sun: 1.9, fogNear: 20, fogFar: 50, sky: 0x120a08, sunColor: 0xffe2c4, rim: 0.75 },
  theme: 'ember',
};
