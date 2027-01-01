// Bladebound level 2: Hall of Bones.
// One hand-drawn tile map. 34 columns x 30 rows, 2.0 world units per tile.
//
// Legend (the same as level 1):
//   #  wall            .  floor           S  player start    E  exit gate
//   B  beacon          D  locked door     K  the level key   1-8  enemy spawn groups
//   W  the Bone Herald C  chest           T  torch (floor tile, torch on the wall beside it)
//   P  pillar          ~  bone pit (not walkable, the narrow causeway runs through it)
//   L  lore tablet (floor tile, a small stone tablet stands on it; read with E)
//
// Route, south to north:
//   entry hall (S) -> long bone hall -> two side crypts (west and east, one chest each)
//   -> south gallery -> bone pit crossed by a narrow causeway -> north gallery
//   -> ring loop around the pit: west corridor with the key room (K) or east corridor
//   -> locked door (D) -> arena ringed with standing bones (The Bone Herald)
//   -> beacon chamber (B) -> exit gate (E) in the far north wall.
// The key room opens to the west corridor from the north and from the south, and the loop
// around the pit lets the hero reach it two ways. The key is always reachable before the door.

export default {
  id: 'hall-of-bones',
  name: 'Hall of Bones',
  storyKey: 'level2',
  tile: 2.0,
  tiles: [
    '################E#################',
    '###########............###########',
    '###########...8....C...###########',
    '###########......B.....###########',
    '###########T..........T###########',
    '###############...################',
    '########....P......P......########',
    '########.T..............T.########',
    '########..P............P..########',
    '########........W.........########',
    '########..................########',
    '########..P............P..########',
    '########..................########',
    '################D#################',
    '####..........................####',
    '####...##~~~~~~~..~~~~~~~##...####',
    '#.K..4.##~~~~~~~..~~~~~~~##...####',
    '#......##~~~~~~~..~~~~~~~##.5.####',
    '####...##~~~~~~~..~~~~~~~##...####',
    '####.................6........####',
    '##############......##############',
    '####...2...##........##...7...####',
    '####..C....##...3....##....C..####',
    '####..........................####',
    '####T......##........##......T####',
    '#############........#############',
    '##########......1.......##########',
    '##########.T....S....T..##########',
    '##########..L...........##########',
    '##################################',
  ],
  groups: {
    '1': { kind: 'slime', count: 3, radius: 2.2 },
    '2': { kind: 'skeleton', count: 2, radius: 1.5 },
    '3': { kind: 'skeleton', count: 2, radius: 2.4 },
    '4': { kind: 'skeleton', count: 2, radius: 1.3 },
    '5': { kind: 'slime', count: 3, radius: 1.2 },
    '6': { kind: 'skeleton', count: 2, radius: 2.6 },
    '7': { kind: 'skeleton', count: 2, radius: 1.6 },
    '8': { kind: 'slime', count: 3, radius: 2.0 },
  },
  warden: { kind: 'herald', name: 'The Bone Herald' },
  chest: { id: 1, loot: { gold: 20, gear: 'uncommon' } },
  chests: [
    { id: 1, loot: { gold: 20, gear: 'uncommon' } },
    { id: 2, loot: { gold: 24, gear: 'rare' } },
    { id: 3, loot: { gold: 18, gear: 'uncommon' } },
  ],
  tablets: [
    { id: 'bones', col: 12, row: 28, rot: Math.PI },
  ],
  // Bone arches over the main gateways (drawn in code from the bones theme).
  arches: [
    { col: 16.5, row: 26, rot: 0 },
    { col: 16.5, row: 19, rot: 0 },
    { col: 16.5, row: 14, rot: 0 },
  ],
  lighting: { hemi: 1.3, hemiSky: 0xdde6f2, hemiGround: 0x4a463c, sun: 2.05, fogNear: 24, fogFar: 56, sky: 0x0e131c, sunColor: 0xeef3ff, rim: 0.7 },
  theme: 'bones',
};
