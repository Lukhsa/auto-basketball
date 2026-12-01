# Replacing the placeholder art

The current game has real-time 3D geometry, including articulated arms and legs, but no imported character models or animation files. The handmade procedural stand-ins are intentionally disposable.

## First asset pass

Start with **one reusable athlete rig**, not 18 unrelated generations. Test it on Swish first, then vary body shape, jersey, head, hair, shoes, and accessories. Three body proportions (slim, normal, big) already correspond to roster data. Coaches and the support characters can follow after the athlete pipeline works.

Suggested export contract:

| Property    | Target for the first pass                                                 |
| ----------- | ------------------------------------------------------------------------- |
| Format      | glTF binary `.glb`, mesh + skeleton + animation clips                     |
| Scale       | Athlete about 1.7 world units tall; floor at y = 0                        |
| Orientation | Front faces local −Z; Y is up; root centered between feet                 |
| Origin      | No translation baked into idle/shot clips                                 |
| Topology    | Roughly 2k–8k triangles per athlete as an initial budget, then profile    |
| Materials   | Separate jersey and skin/hair materials; stable `Jersey` name for tinting |
| Texture     | Start with one 512–1024 atlas and shared materials where practical        |
| Skeleton    | Shared bone names and hierarchy across athlete variations                 |
| File size   | Aim below 1–2 MB per reusable base model; measure the actual download     |

These are project targets, not engine limits.

## Animation clips

| Clip name   | Simulation trigger / behavior                                       |
| ----------- | ------------------------------------------------------------------- |
| `Idle`      | Loop while waiting on charge                                        |
| `Shoot`     | `shoot` action; fire the separate ball from a hand attachment       |
| `Pass`      | `pass` action; charge beam is a separate effect                     |
| `Block`     | `block` action; short non-root-motion jump                          |
| `Rebound`   | `rebound` action; short reach / jump                                |
| `Dunk`      | `dunk` action; renderer moves the root along the existing dash path |
| `Steal`     | `steal` action; quick reach                                         |
| `Stagger`   | `stun` action; reaction to charge theft                             |
| `Celebrate` | Score / round victory; never delays simulation                      |

Keep root motion out of clips for the first pass. The simulation owns time and formation coordinates; the renderer owns visual movement. A missing clip should fall back to `Idle` rather than stop the game.

## Code integration point

`Arena.token()` currently builds each mesh hierarchy. `Arena.animate()` maps action state to rotations and the dunk trajectory. Replace or extract those two parts into an athlete-view adapter that owns its meshes, animation groups, attachment points, and disposal. Keep the `Token` root, labels, base ring, and charge bar contract.

No unused GLB loader has been shipped. Once the first model exists, add the matching `@babylonjs/loaders` version, register the glTF loader, load a shared asset container, and instantiate skeletons/animation groups per athlete. Verify independent animations, material tinting, shadows, orientation, and disposal before expanding the roster. Keep the procedural token as a loading/error fallback.

## Blender / generated model workflow for tomorrow

1. Create or generate a simple stylized athlete with a clean silhouette and separate clothing.
2. Import into Blender; inspect topology, fingers, hidden geometry, material count, and scale.
3. Rig once and verify a short shoot animation. Export the rig and named clips as GLB.
4. Put the exported file under `public/models/` and test it in this court at its actual camera distance.
5. Compare the first loaded model with the stand-in: tile scale, camera readability, shot timing, jersey color, and load time.
6. Build cosmetic variations on that approved base. Do not buy or generate a full roster until the first one survives this test.

Use original characters and jerseys. Current names, shapes, roster data, vector favicon, and procedural audio are project-created placeholders; no TFT models, NBA likenesses, team logos, or licensed jerseys are included.
