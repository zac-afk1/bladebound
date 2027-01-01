// Bladebound story text. Every line the player reads lives here as a plain string,
// so it is easy to rewrite. Keys are stable; the game only reads these keys.

export const STORY = {
  gameTitle: 'Emberdeep: The Hollow King',
  world: 'Emberdeep',
  level1: {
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
    clearedButton: 'Back to the title',
    clearedSummary: 'The beacon burns again. Hearthhold is safe for now.',
    story: [
      'Under the mountain Emberdeep sleeps the Hollow King.',
      'Three beacon fires are out. The last one burns at Hearthhold.',
      'You are the Wanderer. Relight the first beacon in the Ashen Gate.',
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

export default STORY;
