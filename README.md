# Bladebound

A small 3D dungeon hack and slash that runs in the browser. Built for iPhone Safari first, and for desktop at 1280 px wide. It has no build step. Open `index.html` from any static web server.

**Live game:** https://zac-afk1.github.io/bladebound/

## Play

- **iPhone:** left thumb moves on the joystick. Right thumb uses **Attack** and **Dodge**. Tap **Attack** again during a swing to chain the 3-hit combo.
- **Desktop:** `WASD` or arrow keys move, `J` or left click attacks, `Space` dodges, `B` opens the satchel, `Esc` or `P` pauses.

Walk over gold to collect it. Walk over gear to pick it up: better gear equips at once, anything else goes into the 8-slot satchel. Tap an item in the satchel to equip it. Open the chests in the Hall of Bones, the Ossuary and the Ember Forge. Defeat the Hollow King in the Throne of Ash to finish the dungeon.

## Files

| File | What it owns |
| --- | --- |
| `index.html` | Page structure, HUD, screens, inline SVG icons. |
| `css/style.css` | All layout and styling, including the phone rules. |
| `js/main.js` | Boot, loop, game state, input, camera, particles, save flow. |
| `js/models.js` | Every 3D model, built from Three.js primitives. |
| `js/world.js` | Room and corridor data, walls, props, chests, collisions. |
| `js/player.js` | Hero movement, combo, dodge, HP, XP, poses. |
| `js/enemies.js` | Monster types, AI, hit flash, death, boss. |
| `js/loot.js` | Gear names and stats, rarity table, gold and gear drops. |
| `js/ui.js` | HUD updates, satchel cards, toasts, banners, floating numbers. |
| `js/save.js` | Versioned `localStorage` save, key `bladebound.save.v1`. |
| `js/vendor/three.module.js` | Three.js r160.1, vendored. No CDN is used. |

## Add to it

- **A new monster type:** add an entry to `ENEMY_TYPES` in `js/enemies.js`, add a builder to `js/models.js`, route it in `makeEnemyModel`, then place `{ type: '...', x, z }` in a room in `js/world.js`.
- **A new room:** add an object to `ROOMS` in `js/world.js` and a connecting entry to `CORRIDORS`. Walls, doors and spawns are derived from the rectangles. Update the room clamp in `js/save.js` if you go past 6 rooms.
- **New gear:** edit `NAMES` and the value ranges in `js/loot.js`. A gear item is `{ id, slot, rarity, name, stat, value }`.
- **A new class:** the hero is one model with named joints in `userData`. Copy `makeHero` in `js/models.js` and the pose code in `js/player.js`.

## Debug hook

`window.__bladebound` exposes the live state and helpers such as `startNew()`, `enterRoom(n)`, `grantXp(n)` and `spawnGearNearHero(rarity)`. The UI does not use it.

## Run locally

```bash
python3 -m http.server 3000
# open http://localhost:3000/
```
