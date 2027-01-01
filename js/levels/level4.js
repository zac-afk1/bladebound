// Bladebound level 4: Crystal Hollow.
// One hand-drawn tile map. 34 columns x 30 rows, 2.0 world units per tile.
// Ice caves below the Ossuary: a frozen entry hall, a wide glittering gallery with
// ice pillars and two crevasses, two side caves, the locked north door, a small arena
// and the beacon chamber. The Crystal Warden keeps the arena.
//
// Legend (the same as level 1, 2 and 3):
//   #  wall            .  floor           S  player start    E  exit gate
//   B  beacon          D  locked door     K  the Hollow Key 1-8  enemy spawn groups
//   W  the Crystal Warden  C  chest       T  torch (floor tile, torch on the wall beside it)
//   P  pillar (ice pillar) ~  crevasse     L  lore tablet
//
// Route, south to north:
//   frozen entry hall (S) with a tablet -> wide gallery (ice pillars, two crevasses,
//   two groups) -> west side cave (Hollow Key K, one chest, one group)
//   and east side cave (one chest, one group, a tablet) -> north corridor -> locked door (D)
//   -> small arena (W, two groups) -> beacon chamber (B, one chest, one group)
//   -> exit gate (E) in the far north wall.
// The crevasse strips leave open floor on both sides, so the side caves, the key and the
// door are always reachable. The key is always reachable before the door.

export default {
  id: 'crystal-hollow',
  name: 'Crystal Hollow',
  storyKey: 'crystal-hollow',
  tile: 2.0,
  tiles: [
    '################E#################',
    '###########............###########',
    '###########...8.....C..###########',
    '###########......B.....###########',
    '###########T..........T###########',
    '###############...################',
    '########..P............P..########',
    '########.T....6.......T...########',
    '########..P............P..########',
    '########........W.........########',
    '########..................########',
    '########..P....7.....P....########',
    '########..................########',
    '################D#################',
    '####..........................####',
    '#######....................#######',
    '###...#..P.~~........~~.P..#...###',
    '###.K.#....~~........~~....#L..###',
    '###.4.#....~~..2...........#...###',
    '###........~~....3.............###',
    '###...#.T................T.#.C.###',
    '###.C.#..P..............P..#.5.###',
    '###...#....................#...###',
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
  warden: { kind: 'crystal', name: 'The Crystal Warden' },
  chests: [
    { id: 1, loot: { gold: 24, gear: 'uncommon' } },
    { id: 2, loot: { gold: 30, gear: 'rare' } },
    { id: 3, loot: { gold: 26, gear: 'uncommon' } },
  ],
  tablets: [
    { id: 'hollow', col: 12, row: 28, rot: Math.PI },
    { id: 'warden', col: 28, row: 17, rot: Math.PI / 2 },
  ],
  // Ice arches over the gateways (drawn in code from the crystal theme).
  arches: [
    { col: 16.5, row: 24, rot: 0 },
    { col: 16.5, row: 19, rot: 0 },
    { col: 16.5, row: 14, rot: 0 },
  ],
  lighting: { hemi: 1.2, hemiSky: 0xd4ecff, hemiGround: 0x2e4052, sun: 2.0, fogNear: 22, fogFar: 52, sky: 0x0a1622, sunColor: 0xe2f4ff, rim: 0.8 },
  theme: 'crystal',
};
