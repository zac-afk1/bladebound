// Bladebound level 1: The Ashen Gate.
// One hand-drawn tile map. 28 columns x 22 rows, 2.0 world units per tile.
//
// Legend (one character per tile):
//   #  wall            .  floor           S  player start    E  exit gate
//   B  beacon          D  locked door     K  the level key   1 2 3  enemy spawn groups
//   W  the Warden      C  chest           T  torch (floor tile, torch on the wall beside it)
//   P  pillar
//
// Route: start in the south hall -> west room for the Ashen Key -> open the north door
// -> arena with the Bone Warden -> beacon room at the top -> back to the open exit gate.
// Side room east of the hall holds the chest.

export default {
  id: 'ashen-gate',
  name: 'The Ashen Gate',
  storyKey: 'level1',
  tile: 2.0,
  tiles: [
    '############################',
    '#########.T........#########',
    '#########....B.....#########',
    '#########..........#########',
    '#########..........#########',
    '############....############',
    '#####.T..............T.#####',
    '#####...P..........P...#####',
    '#####........W.........#####',
    '#####...3..............#####',
    '#####...P..........P...#####',
    '#####..................#####',
    '#############D##############',
    '##.T...#............########',
    '##.2...#..P......P..########',
    '##.K.........1............##',
    '##.....#................C.##',
    '##.T...#............#.....##',
    '########....S.......#.T...##',
    '########.T........T.########',
    '#############E##############',
    '############################',
  ],
  groups: {
    '1': { kind: 'slime', count: 3, radius: 2.4 },
    '2': { kind: 'skeleton', count: 2, radius: 1.4 },
    '3': { kind: 'skeleton', count: 2, radius: 2.2 },
  },
  warden: { kind: 'warden', name: 'The Bone Warden' },
  chest: { id: 1, loot: { gold: 18, gear: 'uncommon' } },
  lighting: { hemi: 1.5, sun: 2.4, fogNear: 26, fogFar: 58, ambient: 0x1a2030 },
  theme: 'ashen',
};
