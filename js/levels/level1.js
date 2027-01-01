// Bladebound level 1: The Ashen Gate.
// One hand-drawn tile map. 38 columns x 32 rows, 2.0 world units per tile.
//
// Legend (one character per tile):
//   #  wall            .  floor           S  player start    E  exit gate
//   B  beacon          D  locked door     K  the level key   1-7  enemy spawn groups
//   W  the Warden      C  chest           T  torch (floor tile, torch on the wall beside it)
//   P  pillar          ~  chasm (not walkable, the bridge hall walkway runs between)
//
// Route, south to north:
//   entry hall (S) -> torch gallery -> west key room (K) or east crypt loop (chest, guards)
//   -> locked door (D) -> bridge hall over the chasm -> arena (Warden + guards)
//   -> beacon chamber (B) -> exit gate (E).
// The east crypt room loops back to the gallery, and the key room is open from the entry hall.

export default {
  id: 'ashen-gate',
  name: 'The Ashen Gate',
  storyKey: 'level1',
  tile: 2.0,
  tiles: [
    '##################E###################',
    '###########................###########',
    '###########................###########',
    '###########.......B........###########',
    '###########...7..........C.###########',
    '###########................###########',
    '#################...##################',
    '##########..................##########',
    '##########..................##########',
    '##########.P..............P.##########',
    '##########..................##########',
    '##########........W.........##########',
    '##########............6.....##########',
    '##########.P..............P.##########',
    '##########..................##########',
    '##########..................##########',
    '##########....~~~...~~~.....##########',
    '##########....~~~...~~~.....##########',
    '##########....~~~.5.~~~.....##########',
    '##########.T..~~~...~~~...T.##########',
    '##########....~~~...~~~.....##########',
    '##########................C.##########',
    '##################D###################',
    '########..T...T.......T...T...########',
    '########....P...P.....P...P...########',
    '########..........3..................#',
    '########T.T...............T.T.##....T#',
    '#T......#########...############.2.C.#',
    '#..K.4........1......................#',
    '#.......###T......S.....T#######.....#',
    '###########..............#############',
    '######################################',
  ],
  groups: {
    '1': { kind: 'slime', count: 3, radius: 2.4 },
    '2': { kind: 'skeleton', count: 2, radius: 1.5 },
    '3': { kind: 'skeleton', count: 2, radius: 2.6 },
    '4': { kind: 'skeleton', count: 2, radius: 1.4 },
    '5': { kind: 'skeleton', count: 2, radius: 1.0 },
    '6': { kind: 'skeleton', count: 2, radius: 2.2 },
    '7': { kind: 'skeleton', count: 2, radius: 2.0 },
  },
  warden: { kind: 'warden', name: 'The Bone Warden' },
  chest: { id: 1, loot: { gold: 18, gear: 'uncommon' } },
  chests: [
    { id: 1, loot: { gold: 18, gear: 'uncommon' } },
    { id: 2, loot: { gold: 22, gear: 'rare' } },
    { id: 3, loot: { gold: 15, gear: 'uncommon' } },
  ],
  lighting: { hemi: 1.5, sun: 2.4, fogNear: 26, fogFar: 58, ambient: 0x1a2030 },
  theme: 'ashen',
};
