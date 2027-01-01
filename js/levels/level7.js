// Bladebound level 7: Throne of Ash. The last level of the story.
// One hand-drawn tile map. 36 columns x 32 rows, 2.0 world units per tile.
// The cold crown of Emberdeep, above the crypt: the stairs, the Hall of Wardens with a
// statue niche for each Warden the hero has beaten, the west room with the Ash Key, the
// locked north door, a narrow bridge over the deep ash chasm with a side landing and a
// tablet, the throne rotunda where the Hollow King waits, and the beacon and exit gate
// behind the throne.
//
// Legend (the same as levels 1 to 6):
//   #  wall            .  floor           S  player start    E  exit gate
//   B  beacon          D  locked door     K  the Ash Key     1-8  enemy spawn groups
//   W  the Hollow King C  chest           T  torch (floor tile, torch on the wall beside it)
//   P  pillar (tall dark pillar)  L  lore tablet  ~  ash chasm (not walkable)
//
// Route, south to north:
//   entry stair hall (S, first tablet, group 1) -> Hall of Wardens (four statue alcoves,
//   chest, group 3) with the west room off its south-west corner (K, chest, group 2)
//   -> locked north door (D) -> ash bridge and side landing (groups 4 and 5, second
//   tablet) -> throne rotunda (Hollow King, groups 6 and 7, chest) -> beacon and exit
//   gate behind the throne (group 8, chest). There are no pits or lava other than the
//   ash chasm, which blocks walking; every open tile is reachable once the door is open
//   and the key is reachable before the door.

export default {
  id: 'throne-of-ash',
  name: 'Throne of Ash',
  storyKey: 'throne-of-ash',
  tile: 2.0,
  tiles: [
    '#################' + 'E' + '##################',
    '########' + '..T..........8...T..' + '########',
    '#######' + '..T.......B...C....T..' + '#######',
    '#######' + '.....P..#####..P......' + '#######',
    '#######' + '......................' + '#######',
    '#######' + '....T.....W......T....' + '#######',
    '#######' + '..P................P..' + '#######',
    '#######' + '......................' + '#######',
    '#######' + '......6........7...C..' + '#######',
    '#######' + '..T................T..' + '#######',
    '#######' + '...P..............P...' + '#######',
    '########' + '......P......P......' + '########',
    '#########' + '...T..........T...' + '#########',
    '################' + '....' + '################',
    '#######' + '~~~~~~~~~~' + '..' + '~~~~~~~~~~' + '#######',
    '#######' + '~~~~~~~~' + '...4..' + '~~~~~~~~' + '#######',
    '#######' + '~~~~~~~~' + '.L..5.' + '~~~~~~~~' + '#######',
    '#######' + '~~~~~~~~' + 'T....T' + '~~~~~~~~' + '#######',
    '#######' + '~~~~~~~~~~' + '..' + '~~~~~~~~~~' + '#######',
    '#################' + 'D' + '##################',
    '##' + '....' + '..T..................T..' + '....' + '##',
    '##' + '....' + '...................C....' + '....' + '##',
    '######' + '.....3..................' + '######',
    '##' + '....' + '...T................T...' + '....' + '##',
    '##' + '....' + '........................' + '....' + '##',
    '######' + '..' + '#######' + '......' + '#############' + '##',
    '#' + '.......' + '###' + '..............' + '###########',
    '#' + '.K.....' + '###' + '.T..........T.' + '###########',
    '#' + '...2...' + '###' + '.......S..1...' + '###########',
    '#' + '.C.....' + '###' + '..L...........' + '###########',
    '###########' + 'T...........T.' + '###########',
    '####################################',
  ],
  groups: {
    '1': { kind: 'skeleton', count: 2, radius: 2.0 },
    '2': { kind: 'slime', count: 2, radius: 1.5 },
    '3': { kind: 'imp', count: 2, radius: 2.0 },
    '4': { kind: 'skeleton', count: 2, radius: 1.8 },
    '5': { kind: 'imp', count: 2, radius: 1.4 },
    '6': { kind: 'skeleton', count: 2, radius: 2.2 },
    '7': { kind: 'imp', count: 2, radius: 2.0 },
    '8': { kind: 'skeleton', count: 2, radius: 1.8 },
  },
  warden: { kind: 'boss', name: 'The Hollow King' },
  chests: [
    { id: 1, loot: { gold: 40, gear: 'rare' } },
    { id: 2, loot: { gold: 36, gear: 'rare' } },
    { id: 3, loot: { gold: 38, gear: 'rare' } },
    { id: 4, loot: { gold: 50, gear: 'epic' } },
  ],
  tablets: [
    { id: 'wardensrow', col: 13, row: 29, rot: 0 },
    { id: 'hollowking', col: 16, row: 16, rot: 0 },
  ],
  // Four equal statue alcoves in the Hall of Wardens: a stone niche for each Warden
  // the hero has beaten. Centre of each bay, with the face toward the gallery.
  alcoves: [
    { col: 3.5, row: 20.5, rot: Math.PI / 2, warden: 'bone' },
    { col: 3.5, row: 23.5, rot: Math.PI / 2, warden: 'herald' },
    { col: 31.5, row: 20.5, rot: -Math.PI / 2, warden: 'cantor' },
    { col: 31.5, row: 23.5, rot: -Math.PI / 2, warden: 'crystal' },
  ],
  // Dark stone arches over the main gateways (drawn in code from the throne theme).
  arches: [
    { col: 17.5, row: 13, rot: 0 },
    { col: 17.5, row: 20, rot: 0 },
    { col: 17.5, row: 26, rot: 0 },
  ],
  lighting: { hemi: 1.6, hemiSky: 0xc4d4ec, hemiGround: 0x3a3946, sun: 2.35, fogNear: 20, fogFar: 52, sky: 0x0c101a, sunColor: 0xd6e2f4, rim: 0.95 },
  theme: 'throne',
};
