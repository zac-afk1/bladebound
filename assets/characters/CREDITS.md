# Hero model credits

These files are built by `tools/build_models.py` (workflow: `.github/workflows/models.yml`) from free packs by Quaternius. All three packs are released under **CC0 1.0 Universal** (public domain dedication): https://creativecommons.org/publicdomain/zero/1.0/

| Pack | Author | Licence | Links | Used for |
| --- | --- | --- | --- | --- |
| Universal Base Characters (free Standard version) | Quaternius | CC0 1.0 | https://quaternius.com/packs/universalbasecharacters.html · https://quaternius.itch.io/universal-base-characters | `hero-male.glb`, `hero-female.glb` |
| Universal Animation Library (Standard) | Quaternius | CC0 1.0 | https://quaternius.com/packs/universalanimationlibrary.html · https://quaternius.itch.io/universal-animation-library | `hero-anims.glb` |
| Universal Animation Library 2 (Standard) | Quaternius | CC0 1.0 | https://quaternius.itch.io/universal-animation-library-2 | `hero-anims.glb` |

## What the builder changes

- `hero-male.glb`: `Male.glb` from the base pack, textures resized to 512 px and converted to WebP. The mesh and the 65-joint rig are not changed.
- `hero-female.glb`: `Female.glb` from the base pack, same changes.
- `hero-anims.glb`: 17 clips taken from the two animation libraries (non-root-motion files). No mesh. The clips keep the original skeleton, so they bind to the body models by bone name. Clip names in the file: Idle, Walk, Run, Roll, Attack, SwordIdle, Block, Hit, HitHead, Death, Cast, Slash_A, Slash_B, Slash_C, Heavy, Knockback, GuardIdle.

The free base pack has no outfits, armour or extra hairstyles. Those are in the paid Source version on the Quaternius site.

## Licence texts

The base pack zip ships `License_Standard.txt` and both animation zips ship `License.txt`. Each one states CC0 1.0 Universal and "Models by @Quaternius". The builder stops if the base pack licence text does not mention CC0.
