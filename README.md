# Bladebound

A small 3D dungeon hack and slash that runs in the browser. Built for iPhone Safari first, and for desktop at 1280 px wide. It has no build step. Open `index.html` from any static web server.

**Live game:** https://zac-afk1.github.io/bladebound/

## Play

- **iPhone:** left thumb moves on the joystick. Right thumb uses **Attack** and **Dodge**. Tap **Attack** again during a swing to chain the 3-hit combo.
- **Desktop:** `WASD` or arrow keys move, `J` or left click attacks, `Space` dodges, `B` opens Character & Inventory, `Esc` or `P` pauses.

Pick a hero class after New Game: Warrior, Rogue, Mage or Cleric. Each has its own stats, attack rhythm and a skill on `E` (or the **Skill** button on phone).

Walk over gold to collect it. Walk over gear to pick it up: better gear equips at once, anything else goes into the 8-slot satchel. Tap an item in the satchel to equip it. Open the chests in the Hall of Bones, the Ossuary, the Ember Forge and The Warden's Crypt. Defeat the Hollow King in the Throne of Ash to finish the dungeon.

The dungeon has 8 rooms (ids 0 to 7): 0 Ashen Gate, 1 Hall of Bones, 2 The Ossuary, 3 Crystal Hollow, 4 Ember Forge, 5 Throne of Ash, 6 The Pale Cloister, 7 The Warden's Crypt (mini boss). The Throne of Ash is the last room.

## Files

| File | What it owns |
| --- | --- |
| `index.html` | Page structure, HUD, screens, inline SVG icons. |
| `css/style.css` | All layout and styling, including the phone rules. |
| `js/main.js` | Boot, loop, game state, input, camera, particles, save flow, hit-feel wiring. |
| `js/models.js` | Every 3D model, built from Three.js primitives. |
| `js/models-classes.js` | Models for the four hero classes. Falls back to the code-built heroes. |
| `js/hero-real.js` | Real skinned hero (Quaternius body + animations), per-class gear attached to the bones, animation state controller, preload and fallback. |
| `js/gear-models.js` | Real gear models from `assets/gear/` for the held weapon, floor drops and cached bag/panel thumbnails. Lazy load, shared cache, ref-counted dispose, code-shape fallback. |
| `js/gear-runtime.js` | Wires `js/gear-models.js` into the live game: swaps floor drop shapes for real models and puts the real weapon in the real hero's hand. |
| `js/gear-ui.js` | Adds cached model thumbnails to the bag, hero, compare, detail, desktop panel and run stats icons. |
| `js/models-monsters.js` | Models for the new monsters and the Bone Warden. New monster models go here. |
| `js/world.js` | Room and corridor data, props, chests, collisions. 8 rooms, ids 0 to 7. |
| `js/rooms-models.js` | Room and corridor art from `assets/dungeon/` (lazy load, clone reuse, fallback to the code-built room). |
| `js/player.js` | Hero movement, combo, dodge, HP, XP, gear stats, poses. |
| `js/classes.js` | Class table: stats, attacks, skills, poses. |
| `js/class-ui.js` | Class picker, SKILL button, `E` key and cooldown ring. |
| `js/enemies.js` | Monster types, AI, hit flash, death, mini boss, boss. |
| `js/enemies-models.js` | Real rigged monster models from `assets/monsters/` (lazy load, clone reuse, clip state, fallback to the code shapes). |
| `js/loot.js` | Gear names and stats, rarity table, gold and gear drops. |
| `js/inventory.js` | Four worn slots, satchel cap, equip and salvage rules. |
| `js/ui.js` | HUD updates, toasts, banners, floating numbers. |
| `js/char-window.js` | One Character + Inventory window: tabs, portrait, paper doll, worn strip, grid and item card, equip/salvage wiring. |
| `js/fx.js` | Hit-feel particles and camera shake. |
| `js/audio.js` | Synthesized sound effects, mute setting. |
| `js/shell.js` | Class chip, skill ring, run stats, settings sheet, save slots. |
| `js/save.js` | Versioned `localStorage` save, key `bladebound.save.v2` with three slots. Old v1 saves move into slot 1. |
| `css/classes.css` | Class picker and skill button styles. |
| `css/shell.css` | Settings sheet, save slots and desktop panel styles. |
| `css/bag.css` | Legacy satchel styles, kept for older pages. |
| `css/char-window.css` | Character + Inventory window frame, tabs, phone full-screen layout and short-screen scrolling. |
| `css/fx.css` | FX toggle button styles. |
| `js/vendor/three.module.js` | Three.js r160.1, vendored. No CDN is used. |

## Add to it

- **A new monster type:** add an entry to `ENEMY_TYPES` in `js/enemies.js`, add a builder to `js/models-monsters.js` (new monster models go there), route it in `makeEnemyModel`, then place `{ type: '...', x, z }` in a room in `js/world.js`.
- **A new room:** add an object to `ROOMS` in `js/world.js` and a connecting entry to `CORRIDORS`. Walls, doors and spawns are derived from the rectangles. The dungeon has 8 rooms (ids 0 to 7). Update the room clamp in `js/save.js` if you go past 8 rooms.
- **New gear:** edit `NAMES` and the value ranges in `js/loot.js`. A gear item is `{ id, slot, rarity, name, stat, value }`. Real model choices per slot, rarity and weapon kind live in `js/gear-models.js`.
- **A new class:** the hero is one model with named joints in `userData`. Copy `makeHero` in `js/models.js` and the pose code in `js/player.js`.

## Debug hook

`window.__bladebound` exposes the live state and helpers such as `startNew()`, `enterRoom(n)`, `grantXp(n)` and `spawnGearNearHero(rarity)`. The UI does not use it.

## Run locally

```bash
python3 -m http.server 3000
# open http://localhost:3000/
```
