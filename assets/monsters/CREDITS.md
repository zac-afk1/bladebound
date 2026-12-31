# Monster model credits

All files in `assets/monsters/` are free to use in a public web game and to
redistribute in this public repo. Every pack below is **CC0 1.0 Universal**
(public domain dedication, https://creativecommons.org/publicdomain/zero/1.0/).
Attribution is not required by the licence; the authors are credited here
because it is good practice.

None of these files are loaded by the live game. They are tested by
`monster-models.html` only.

## KayKit — Kay Lousberg (https://www.kaylousberg.com)

Pack: **KayKit Character Pack: Skeletons 1.1** and **KayKit Character
Animations 1.1** (also Mystery Monthly Series 4/5 characters).
Licence: CC0 1.0. Source: https://kaylousberg.itch.io/ and
https://github.com/GeorgeQLe/assets-kaykit-3d-characters (CC0 mirror of the
Complete KayKit Collection, includes the original `LICENSES/KayKit-CC0-License.txt`).

| File | Source path in the KayKit mirror | Use |
| --- | --- | --- |
| `skeleton_minion.glb` | `assets/kaykit/skeletons-1.1/characters/gltf/Skeleton_Minion.glb` | Skeleton |
| `skeleton_mage.glb` | `assets/kaykit/skeletons-1.1/characters/gltf/Skeleton_Mage.glb` | Hex Chanter |
| `necromancer.glb` | `assets/kaykit/skeletons-1.1/characters/gltf/Necromancer.glb` | Hollow King |
| `skeleton_golem.glb` | `assets/kaykit/skeletons-1.1/characters/gltf/Skeleton_Golem.glb` | Bone Warden |
| `black_knight.glb` | `assets/kaykit/mystery-monthly-series-5/3 - September 2024 - Black Knight/characters/BlackKnight.glb` | Brass Sentinel |
| `orc_raider.glb` | `assets/kaykit/mystery-monthly-series-4/1 - July 2023 - Orc Raider/character/OrcRaider.glb` | Orc / brute extra |
| `werewolf.glb` | `assets/kaykit/mystery-monthly-series-4/4 - October 2023 - Werewolf/characters/gltf/Werewolf_Wolf.glb` | Wolf / werewolf extra |
| `rig_medium_general.glb` | `assets/kaykit/skeletons-1.1/Animations/gltf/Rig_Medium/Rig_Medium_General.glb` | Shared animation clips |
| `rig_medium_movement_basic.glb` | `assets/kaykit/skeletons-1.1/Animations/gltf/Rig_Medium/Rig_Medium_MovementBasic.glb` | Shared animation clips |

The KayKit skeletons 1.1 characters have a rig and texture but no clips inside
the file. `rig_medium_general.glb` and `rig_medium_movement_basic.glb` hold the
shared `Rig_Medium` clips (Idle_A, Walking_A, Running_A, Death_A, Hit_A, …).
The bone names match, so one `AnimationMixer` on the character plays them.

### KayKit skeleton props (KayKit Character Pack: Skeletons 1.0, CC0)

Source: https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Skeletons-1.0
(`addons/kaykit_character_pack_skeletons/Assets/gltf/`).

| File | Use |
| --- | --- |
| `props/Skeleton_Shield_Large_A.gltf` + `.bin` | Bone Warden shield |
| `props/Skeleton_Axe.gltf` + `.bin` | Bone Warden cleaver |
| `props/Skeleton_Blade.gltf` + `.bin` | Extra sword |
| `props/skeleton_texture.png` | Shared prop texture (keep next to the `.gltf` files) |

These props are not attached in `monster-models.html` yet.

## Quaternius (https://quaternius.com) — CC0 1.0

Pack: **Ultimate Monsters Pack** (https://quaternius.com/packs/ultimatemonsters.html).
Files mirrored in https://github.com/511action/descent-3d-assets (`models/`),
which states the models are Quaternius Ultimate Monsters, public domain.

| File | Mirror path | Use |
| --- | --- | --- |
| `blue_demon.gltf` | `models/BlueDemon.gltf` | Cinder Imp |
| `demon.gltf` | `models/Demon.gltf` | Alternate brute / demon |
| `orc.gltf` (not copied) | `models/Orc.gltf` | Optional extra |

Pack: **Easy Enemies Pack** (https://quaternius.com/packs/easyenemy.html).
Files mirrored in https://github.com/trebeljahr/quaternius-showcase
(`public/glb/easy_enemies_pack/`, CC0 list in `LICENSES.md`).

| File | Mirror path | Use |
| --- | --- | --- |
| `spider.glb` | `public/glb/easy_enemies_pack/Spider.glb` | Spider extra |
| `rat.glb` | `public/glb/easy_enemies_pack/Rat.glb` | Rat extra |

## OpenGameArt — CC0 1.0

| File | Model | Author | Source | Use |
| --- | --- | --- | --- | --- |
| `slime.glb` | FBX + Blend LowPoly animated slime | raaaahman | https://opengameart.org/content/fbx-blend-lowpoly-animated-slime | Slime |
| `bat.glb` | Textured Cute Monster Pack (bat) | Quaternius | https://opengameart.org/content/textured-cute-monster-pack | Bat |
| `wolf.glb` | Animated Animales Low Poly (wolf) | HR78 | https://opengameart.org/content/animated-animales-low-poly | Wolf extra |

The GLB versions were converted from the original uploads and are hosted in the
CC0 catalogue https://github.com/oosawak/cc0-monsters (all entries verified
CC0); the links above are the original author pages.

## Ghost — CC0 1.0

| File | Model | Source | Licence |
| --- | --- | --- | --- |
| `ghost.glb` | `Monsters/GLB/Monsters/monster_03_ghost.glb` | https://github.com/Vuena/free-game-assets-mega-starter-cc0 (repo licence CC0-1.0) | CC0 1.0 |

## Three.js loader addons

`js/vendor/addons/loaders/GLTFLoader.js` and
`js/vendor/addons/utils/BufferGeometryUtils.js` are unmodified files from
Three.js r160.1 (`three@0.160.1/examples/jsm/...`), MIT licence,
https://github.com/mrdoob/three.js.
