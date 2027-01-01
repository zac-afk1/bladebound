// Bladebound level 3: The Ossuary.
// One hand-drawn tile map. 34 columns x 30 rows, 2.0 world units per tile.
// The bone library under the Hall of Bones. The Pale Cloister is the long columned
// chamber in the middle of the map.
//
// Legend (the same as level 1 and 2):
//   #  wall            .  floor           S  player start    E  exit gate
//   B  beacon          D  locked door     K  the level key   1-8  enemy spawn groups
//   W  the Pale Cantor C  chest           T  torch (floor tile, torch on the wall beside it)
//   P  pillar          ~  pit (not used here)                L  lore tablet
//
// Route, south to north:
//   entry hall (S) with a tablet -> Pale Cloister (columned hall, tablet, hex chanter)
//   with a west book room (key K, one chest, two groups) and an east book room (one chest)
//   -> north corridor -> locked door (D) -> boss arena (W, The Pale Cantor)
//   -> beacon chamber (B, one chest) -> exit gate (E) in the far north wall.
// The west book room opens to the corridor from the north and from the south, and the
// cloister loop lets the hero reach it two ways. The key is always reachable before the door.

export default {
  id: 'ossuary',
  name: 'The Ossuary',
  storyKey: 'ossuary',
  tile: 2.0,
  tiles: [
    '################E#################',
    '###########............###########',
    '###########...8.....C..###########',
    '###########......B.....###########',
    '###########T..........T###########',
    '###############...################',
    '########....P......P......########',
    '########.T6.............T.########',
    '########..P............P..########',
    '########........W.........########',
    '########..................########',
    '########..P.7..........P..########',
    '########..................########',
    '################D#################',
    '####..........................####',
    '####...##............##...########',
    '####.K.##.L..........##...########',
    '####...##............##.C.########',
    '####.4.##............##...########',
    '####..........................####',
    '####...##............##.5.########',
    '####...##......3.....##...########',
    '####C2.##............##...########',
    '####...##............##...########',
    '###########............###########',
    '###########............###########',
    '##########.T....S....T..##########',
    '##########....1.........##########',
    '##########..L...........##########',
    '##################################',
  ],
  groups: {
    '1': { kind: 'slime', count: 3, radius: 2.0 },
    '2': { kind: 'skeleton', count: 2, radius: 1.4 },
    '3': { kind: 'imp', count: 2, radius: 2.2 },
    '4': { kind: 'slime', count: 2, radius: 1.2 },
    '5': { kind: 'caster', count: 1, radius: 1.0 },
    '6': { kind: 'skeleton', count: 2, radius: 1.8 },
    '7': { kind: 'brute', count: 1, radius: 1.0 },
    '8': { kind: 'slime', count: 2, radius: 1.8 },
  },
  warden: { kind: 'cantor', name: 'The Pale Cantor' },
  chest: { id: 1, loot: { gold: 22, gear: 'uncommon' } },
  chests: [
    { id: 1, loot: { gold: 22, gear: 'uncommon' } },
    { id: 2, loot: { gold: 28, gear: 'rare' } },
    { id: 3, loot: { gold: 24, gear: 'uncommon' } },
  ],
  tablets: [
    { id: 'cantor', col: 12, row: 28, rot: Math.PI },
    { id: 'cloister', col: 10, row: 16, rot: Math.PI / 2 },
  ],
  // Bone arches over the main gateways (drawn in code from the ossuary theme).
  arches: [
    { col: 16.5, row: 25, rot: 0 },
    { col: 16.5, row: 19, rot: 0 },
    { col: 16.5, row: 14, rot: 0 },
  ],
  lighting: { hemi: 1.15, hemiSky: 0xcfe0f2, hemiGround: 0x3b3d44, sun: 1.9, fogNear: 22, fogFar: 52, sky: 0x0a0d14, sunColor: 0xdde8ff, rim: 0.75 },
  theme: 'ossuary',
};
