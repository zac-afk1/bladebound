// Bladebound story text. Every line the player reads lives here as a plain string,
// so it is easy to rewrite. Keys are stable; the game only reads these keys.
// Plain ASCII punctuation only: no em dashes in game text.

const LEVELS = {
  'ashen-gate': {
    key: 'ashen-gate',
    title: 'The Ashen Gate',
    kicker: 'Emberdeep · The outer hall',
    goal: 'Light the beacon. Find the Ashen Key.',
    goalNoKey: 'Find the Ashen Key in the west room.',
    goalKey: 'Unlock the north door. Defeat the Bone Warden.',
    goalWarden: 'The Warden is dead. Touch the beacon to light it.',
    goalLit: 'The beacon burns. Leave through the open gate.',
    done: 'The beacon burns. The way home opens.',
    keyName: 'Ashen Key',
    keyHeld: 'Key: held',
    keyMissing: 'Key: not found',
    beaconLit: 'Beacon: lit',
    beaconDark: 'Beacon: dark',
    doorLocked: 'Needs the Ashen Key',
    keyFound: 'Ashen Key found! The north door is open.',
    chestOpened: 'Chest opened!',
    wardenName: 'The Bone Warden',
    wardenDown: 'The Bone Warden falls! Light the beacon.',
    beaconLitToast: 'The beacon burns. The way home opens.',
    exitLocked: 'The gate is dark. Light the beacon first.',
    clearedTitle: 'Level cleared',
    clearedButton: 'Back to Hearthhold',
    clearedSummary: 'The beacon burns again. Hearthhold is safe for now.',
    story: [
      'Under the mountain Emberdeep sleeps the Hollow King.',
      'Three beacon fires are out. The last one burns at Hearthhold.',
      'You are the Wanderer. Relight the beacon in the Ashen Gate.',
    ],
  },
  'hall-of-bones': {
    key: 'hall-of-bones',
    title: 'Hall of Bones',
    kicker: 'Emberdeep \u00b7 The hall of old bones',
    goal: 'Find the way through the hall of old bones.',
    goalNoKey: 'Find the Bone Key in the west key room.',
    goalKey: 'Unlock the north door. Defeat the Bone Herald.',
    goalWarden: 'The Herald is down. Touch the beacon to light it.',
    goalLit: 'The beacon burns. Leave through the open gate.',
    done: 'The beacon burns. The way home opens.',
    keyName: 'Bone Key',
    keyHeld: 'Key: held',
    keyMissing: 'Key: not found',
    beaconLit: 'Beacon: lit',
    beaconDark: 'Beacon: dark',
    doorLocked: 'Needs the Bone Key',
    keyFound: 'Bone Key found! The north door is open.',
    chestOpened: 'Chest opened!',
    wardenName: 'The Bone Herald',
    wardenDown: 'The Bone Herald falls! Light the beacon.',
    beaconLitToast: 'The beacon burns. The way home opens.',
    exitLocked: 'The gate is dark. Light the beacon first.',
    clearedTitle: 'Level cleared',
    clearedButton: 'Back to Hearthhold',
    clearedSummary: 'The Hall of Bones is quiet at last. One more beacon burns.',
    story: [
      'Beyond the Ashen Gate lies a hall of old bones.',
      'Something tall walks there now, and it does not want visitors.',
      'Relight the beacon in the Hall of Bones.',
    ],
  },
  'ossuary': {
    key: 'ossuary',
    title: 'The Ossuary',
    kicker: 'Emberdeep \u00b7 The bone library below',
    goal: 'Wake the beacon in the silent vault.',
    goalNoKey: 'Find the Vault Key in the west book room.',
    goalKey: 'Unlock the north door. Defeat the Pale Cantor.',
    goalWarden: 'The Cantor is down. Touch the beacon to light it.',
    goalLit: 'The beacon burns. Leave through the open gate.',
    done: 'The beacon burns. The way home opens.',
    keyName: 'Vault Key',
    keyHeld: 'Key: held',
    keyMissing: 'Key: not found',
    beaconLit: 'Beacon: lit',
    beaconDark: 'Beacon: dark',
    doorLocked: 'Needs the Vault Key',
    keyFound: 'Vault Key found! The north door is open.',
    chestOpened: 'Chest opened!',
    wardenName: 'The Pale Cantor',
    wardenDown: 'The Pale Cantor falls! Light the beacon.',
    beaconLitToast: 'The beacon burns. The way home opens.',
    exitLocked: 'The gate is dark. Light the beacon first.',
    clearedTitle: 'Level cleared',
    clearedButton: 'Back to Hearthhold',
    clearedSummary: 'The Ossuary is still. The dark pulls back a little more.',
    story: [
      'Deep below the Hall of Bones lies a quiet library of the dead.',
      'The Pale Cantor still sings there, and the song keeps everyone out.',
      'Relight the beacon in the Ossuary.',
    ],
  },
  'crystal-hollow': {
    key: 'crystal-hollow',
    title: 'Crystal Hollow',
    kicker: 'Emberdeep \u00b7 The frozen caves below',
    goal: 'Find the beacon in the shining caves.',
    goalNoKey: 'Find the Hollow Key in the west cave.',
    goalKey: 'Unlock the north door. Defeat the Crystal Warden.',
    goalWarden: 'The Crystal Warden is down. Touch the beacon to light it.',
    goalLit: 'The beacon burns. Leave through the open gate.',
    done: 'The beacon burns. The way home opens.',
    keyName: 'Hollow Key',
    keyHeld: 'Key: held',
    keyMissing: 'Key: not found',
    beaconLit: 'Beacon: lit',
    beaconDark: 'Beacon: dark',
    doorLocked: 'Needs the Hollow Key',
    keyFound: 'Hollow Key found! The north door is open.',
    chestOpened: 'Chest opened!',
    wardenName: 'The Crystal Warden',
    wardenDown: 'The Crystal Warden falls! Light the beacon.',
    beaconLitToast: 'The beacon burns. The way home opens.',
    exitLocked: 'The gate is dark. Light the beacon first.',
    clearedTitle: 'Level cleared',
    clearedButton: 'Back to Hearthhold',
    clearedSummary: 'The crystal caves glow warm. The beacon wakes.',
    story: [
      'Below the Ossuary the stone turns to blue ice.',
      'The Crystal Warden keeps the caves, and it does not sleep.',
      'Relight the beacon in the Crystal Hollow.',
    ],
  },
  'ember-forge': {
    key: 'ember-forge',
    title: 'Ember Forge',
    goal: 'Rekindle the forge fire and the beacon.',
    clearedSummary: 'The forge fire burns again, and the whole mountain feels it.',
  },
  'wardens-crypt': {
    key: 'wardens-crypt',
    title: "The Warden's Crypt",
    goal: 'Break the crypt seal and light the beacon.',
    clearedSummary: 'The crypt sleeps at last. The last dark beacon waits above.',
  },
  'throne-of-ash': {
    key: 'throne-of-ash',
    title: 'Throne of Ash',
    goal: 'Light the last beacon. Face the Hollow King.',
    clearedSummary: 'The Hollow King is gone. Every beacon burns bright.',
  },
};

// Level intro card text for all seven levels: title, one line goal, one line story.
const INTRO_CARDS = {
  'ashen-gate': {
    title: 'The Ashen Gate',
    goal: 'Light the beacon. Find the Ashen Key.',
    story: 'The outer gate of Emberdeep is dark. Your journey starts here.',
  },
  'hall-of-bones': {
    title: 'Hall of Bones',
    goal: 'Find the way through the hall of old bones.',
    story: 'Old bones line the walls, and something still rattles in the dark.',
  },
  'ossuary': {
    title: 'The Ossuary',
    goal: 'Wake the beacon in the silent vault.',
    story: 'The dead keep their secrets here, and one of them is a spark.',
  },
  'crystal-hollow': {
    title: 'Crystal Hollow',
    goal: 'Find the beacon in the shining caves.',
    story: 'Shining crystals light the way, but a deeper shadow hides below.',
  },
  'ember-forge': {
    title: 'Ember Forge',
    goal: 'Rekindle the forge fire and the beacon.',
    story: 'This is where the mountain fire was born long ago.',
  },
  'wardens-crypt': {
    title: "The Warden's Crypt",
    goal: 'Break the crypt seal and light the beacon.',
    story: 'A tomb that never rests waits for a brave heart.',
  },
  'throne-of-ash': {
    title: 'Throne of Ash',
    goal: 'Light the last beacon. Face the Hollow King.',
    story: 'The Hollow King sits on his cold throne. End the long night.',
  },
};

export const STORY = {
  gameTitle: 'Emberdeep: The Hollow King',
  world: 'Emberdeep',
  opening: {
    kicker: 'Emberdeep',
    title: 'Hearthhold',
    skip: 'Tap anywhere to skip',
    button: 'Enter Hearthhold',
  },
  // The opening cutscene: one caption line per shot, plus title and skip hint.
  cutscene: {
    kicker: 'Emberdeep',
    title: 'The Ashen Gate',
    skip: 'Tap or press any key to skip',
    captions: [
      'Night covers Emberdeep. Three beacons go dark, one by one.',
      'In Hearthhold the last fire burns. The Wanderer stands at the cliff edge.',
      'The Ashen Gate opens. Somewhere inside, a beacon waits for a spark.',
    ],
  },
  // Three lore tablets in level 1. They tell the Hollow King story in small steps.
  tablets: {
    entry: {
      title: 'The Hollow King',
      lines: [
        'Long ago one king ruled the deep halls under the mountain.',
        'He wanted every fire for himself. He pulled the warmth out of the stone.',
        'His crown grew cold and his heart went dark. The people called him the Hollow King.',
      ],
    },
    bridge: {
      title: 'The Three Beacons',
      lines: [
        'The people of Emberdeep built three great beacons to hold back the dark.',
        'As long as one fire burned, the Hollow King slept.',
        'Then one night the beacons began to fail, one after another.',
      ],
    },
    beacon: {
      title: 'The Last Fire',
      lines: [
        'Hearthhold keeps the last flame, and Mother Sael never lets it die.',
        'A spark from that fire can wake a sleeping beacon.',
        'Light the beacon. Push the dark back, a little at a time.',
      ],
    },
    // One lore tablet in level 2, near the entry hall.
    bones: {
      title: 'The Bone Herald',
      lines: [
        'The old kings kept a herald to carry their words through the dark.',
        'When the Hollow King turned cold, the herald would not leave its post.',
        'Now it stomps the floor to shake the dust and wake the sleeping dead.',
      ],
    },
    // Two lore tablets in level 3: the entry hall and the Pale Cloister.
    cantor: {
      title: 'The Pale Cantor',
      lines: [
        'The Pale Cantor sang the old kings to sleep, one name at a time.',
        'When the Hollow King went cold, the song turned slow and strange.',
        'Now its voice shakes the floor and pushes brave hearts back.',
      ],
    },
    cloister: {
      title: 'The Bone Library',
      lines: [
        'Every skull in the Ossuary once had a name in a book.',
        'The Pale Cloister kept the books, and the shelves kept the skulls.',
        'The dead here do not want a spark. Bring one anyway.',
      ],
    },
    // Two lore tablets in level 4: the frozen entry hall and the east cave.
    hollow: {
      title: 'The Crystal Caves',
      lines: [
        'When the mountain cooled, its fire froze into blue crystal.',
        'The crystals hold a little light, so the caves never go fully dark.',
        'Follow the glow to the beacon, but watch the cracks in the floor.',
      ],
    },
    warden: {
      title: 'The Crystal Warden',
      lines: [
        'The old smiths built a knight of stone to guard the shining caves.',
        'The cold crept into its armour and turned it hard and blue.',
        'It slams the ice to shake the floor. Step back when the ring grows.',
      ],
    },
  },
  introCards: INTRO_CARDS,
  levels: LEVELS,
  level1: LEVELS['ashen-gate'],
  hub: {
    key: 'hearthhold',
    name: 'Hearthhold',
    kicker: 'The last beacon burns here',
    goalIdle: 'Talk to Mother Sael. Pick a level at the Ember Gate.',
    goalNext: 'The Hall of Bones is open. Pick it at the Ember Gate.',
    goalOssuary: 'The Ossuary is open. Pick it at the Ember Gate.',
    goalCrystal: 'Crystal Hollow is open. Pick it at the Ember Gate.',
    goalDone: 'Crystal Hollow is clear. More levels are coming soon.',
    talk: 'Talk to',
    saelName: 'Mother Sael',
    saelRole: 'Fire keeper',
    // Mother Sael has one short talk for each state of the run.
    saelLinesFresh: [
      'You came! I am so glad. Come warm your hands by the last fire.',
      'Three beacons are dark. Light the one in the Ashen Gate, and the dark will shrink back.',
    ],
    saelLinesCleared: [
      'You lit the beacon! Feel that? The air is warmer already.',
      'Rest a moment. The next hall is not open yet, but it will not be long.',
    ],
    saelLinesNext: [
      'The next level is open now. The Ember Gate will show you the way.',
      'Go and take a look. I will keep the home fire bright while you are gone.',
    ],
    saelLinesIdle: [
      'The fire is steady, Wanderer. You are safe here for a while.',
      'See Dorn and Pip, then step through the Ember Gate when you are ready.',
    ],
    say: 'Talk',
    gateButton: 'Open the Ember Gate',
    dornName: 'Dorn',
    dornRole: 'Smith',
    dornLines: ['Strong steel for the road ahead.', 'Gold buys gear. Gear keeps you alive.'],
    pipName: 'Pip',
    pipRole: 'Pack merchant',
    pipLines: ['Sell me the loot you do not need.', 'I also trade in lucky trinkets.'],
    gateName: 'Ember Gate',
    boardName: 'Mission board',
    gatePrompt: 'Open the Ember Gate',
    boardPrompt: 'Read the mission board',
    bagLabel: 'Satchel',
    goldLabel: 'Gold',
    close: 'Close',
    bagFull: 'Bag full',
    notEnough: 'Not enough gold.',
    bagFullMsg: 'Bag full. Sell something to Pip first.',
    bought: 'It is in your bag.',
    soldOut: 'Sold out. Dorn restocks after a level.',
    sellTab: 'Sell',
    trinketsTab: 'Trinkets',
    sell: 'Sell',
    sellGold: 'gold',
    bagEmpty: 'Your bag is empty. Find loot in a level.',
    soldMsg: 'Sold for',
    enter: 'Enter',
    buy: 'Buy',
    soldLabel: 'Sold',
    locked: 'Locked',
    cleared: 'Cleared',
    clearedTag: 'Cleared',
    openTag: 'Open',
    lockedNote: 'is locked. This way is not open yet.',
  },
  gate: {
    title: 'The Ember Gate',
    subtitle: 'Pick a level.',
    levels: [
      { key: 'ashen-gate', name: 'The Ashen Gate', preview: 'Light the beacon. Find the Ashen Key.' },
      { key: 'hall-of-bones', name: 'Hall of Bones', preview: 'Find the way through the hall of old bones.' },
      { key: 'ossuary', name: 'The Ossuary', preview: 'Wake the beacon in the silent vault.' },
      { key: 'crystal-hollow', name: 'Crystal Hollow', preview: 'Find the beacon in the shining caves.' },
      { key: 'ember-forge', name: 'Ember Forge', preview: 'Rekindle the forge fire and the beacon.' },
      { key: 'wardens-crypt', name: "The Warden's Crypt", preview: 'Break the crypt seal and light the beacon.' },
      { key: 'throne-of-ash', name: 'Throne of Ash', preview: 'Light the last beacon. Face the Hollow King.' },
    ],
  },
  // The six later levels are listed on the gate as locked (piece 3 shows them).
  lockedLevels: [
    { key: 'hall-of-bones', name: 'Hall of Bones' },
    { key: 'ossuary', name: 'The Ossuary' },
    { key: 'crystal-hollow', name: 'Crystal Hollow' },
    { key: 'ember-forge', name: 'Ember Forge' },
    { key: 'wardens-crypt', name: "The Warden's Crypt" },
    { key: 'throne-of-ash', name: 'Throne of Ash' },
  ],
};

/** Story record for a level key (goal, clear line and HUD labels). Falls back to level 1. */
export function levelStory(key) {
  return (key && LEVELS[key]) || LEVELS['ashen-gate'];
}

/** Intro card for a level key: { title, goal, story }. Falls back to level 1. */
export function levelCard(key) {
  return (key && INTRO_CARDS[key]) || INTRO_CARDS['ashen-gate'];
}

export default STORY;
