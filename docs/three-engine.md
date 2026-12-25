# 3D engine (`src/three`)

| File | Role |
|---|---|
| `viewer.ts` | Renderer, camera, touch orbit controls, lights, floor with shadows, camera tweens, tap detection, on-demand rendering. Quality steps: starts at the step this device managed last time and steps down by itself when the frame rate drops; phones never go below 1.5× resolution and draw at an even pace (`pace.ts`). The shadow map is renewed only when parts move, not when the view turns. `viewFrom(dir, target, dist, animate)`. |
| `mechanismScene.ts` | Turns a `Mechanism` into a live scene graph: kinematic bodies, exploded view, highlight, section caps, ghosts and install animations for the game, motion rigs, `setBodyPose`. Nothing mechanism-specific. |
| `materials.ts` | `MaterialKit` (steel, chrome, paint, translucent…). Every call returns a new material, so highlighting one part never affects another. In the assembly game the kit is a ghost kit: every call returns one shared material. |
| `geom.ts` | Procedural helpers in mm, axis +Z: stepped keyed shaft, keyed bore, ball bearing, extrusions, `merge`. |
| `lite.ts` | The default light look: physical materials become plain standard ones (cheap on phones); a woven finish (carbon) is kept. |
| `geom.ts` → `weld` | Every part's geometry is stored with each vertex once (exact, nothing moves). Vertices are numbered anew in the scene: code that bends a part takes its rest positions from the scene's geometry, not while building (see `setHoseTravel`). |
| `bundle.ts` | Fewer draw calls: pieces of one part in the same group, frame and look become one mesh (exact, nothing moves). Only pieces with a label name, with a colon (`radiator-pack:steel`), are joined. A mesh that code finds, moves or recolours by itself later needs a plain name or `userData.solo = true`. `MechanismScene.bundling = false` keeps the pieces apart for inspection. |
| `partCopies.ts` | Built parts, kept and copied. `MechanismScene.light(mech, only?)` is the way to show a big model on any page: its parts are built once, and every scene gets copies that share geometry and textures but own their materials, positions and instance matrices. A mesh bent in place needs `userData.gives`, a redrawn display `userData.canvas`. |
| `batch.ts` | Like pieces of a big model drawn together (`THREE.BatchedMesh`): colour, roughness, metalness and place are per piece. `MechanismScene.addTo(scene)` sets it up; the meshes stay the truth, and a highlighted, cut or painted piece draws itself. Between renders nothing of it shows. `compileScene` prepares the shaders and pictures piece by piece, what is shown first and hidden parts after it – for the buffer the scene is drawn into (the studio's bloom), or they are all compiled again. |
| `slices.ts` | Long work in short pieces (`inSlices`, `breathe`), so that the page scrolls and answers meanwhile. |
| `keep.ts` | Keeps a big model on the device: downloads its pack and drawing views ahead into the service worker's `el-models` cache (the Download button, `src/app/download.ts`). A model kept there is read while the home screen stands idle, so a tap opens it at once. |
| `prepare.ts` | What happens to every part after its builder: creased, welded, still pieces joined. |
| `partsPack.ts` | A finished mechanism in one file (`public/models/<id>.pack`): the parts exactly as `lightPart` builds them. `Mechanism.preload` = `packed(…)` downloads it instead of building; it carries both looks, the studio's materials beside the light ones (`MechanismScene.studio`), so the original model is loaded only when the pack cannot be had. While developing the parts are built from the code; add `?pack` to the address to see the file. |
| `packWorker.ts`, `packShapes.ts` | The worker that downloads a pack and decodes its shapes as they come, so the page prepares the view meanwhile; without workers `partsPack.ts` does it on the page. The pictures lie first in the file. |
| `pictures.ts` | Hands the decoded pictures of a loading model to the viewer made ahead (`Viewer.prepare`, called by the loading screen, or by the home screen for a model kept on the device), which uploads them. A tab gets its viewer from `Viewer.take`. |
| `cinematic.ts` | The CINEMATIC button: studio environment, spotlight with soft shadows, dark floor, rim light, deep-gloss materials. |
| `finish.ts` | Shader patch adding fine surface grain from the object position (no UVs), and the 2×2 twill of carbon fibre (`FINISHES.carbon`, projected on three axes). |
| `post.ts` | Bloom on the brightest highlights (HDR half-float, multisampled). The scene is drawn once; the glow, tone mapping and colour space are one last pass. |
| `pace.ts` | When a phone draws the next frame: a steady 30 a second in the light view; in the studio view, and for what lasts only a moment (`Viewer.brisk`: a motion, a run of the heat; a flight of the camera), 60 while the phone keeps up, else a steady 30. |
| `decals.ts` | Nameplates, cast lettering, stickers (canvas texture on a thin plane, polygon offset). |
| `forceArrows.ts` | Force vectors with labels. |
| `colormap.ts` | Turbo colour scale for stresses (over 100 % → magenta). |
| `stressLook.ts` | The few shared materials of the stress view (`MechanismScene.paintStress`): painted parts, everything else faded and still in batches. The two sides of a faded surface have a material each (`userData.farSide`), or three looks the shader up again twice in every frame. The parts' own materials are not touched, so nothing compiles again; the colours are worked out in slices. The heat view (`paintHeat`) writes each vertex's place on a small temperature map instead of a colour; `setHeatMap` exchanges only the map, for every frame |
| `flowPack.ts`, `flowOverlay.ts` | The air round a model: the compact file, and its picture (pressure on the surface from a 3D texture, a slice, streamlines, the wake). `MechanismScene.wear` draws every part with one material. |
| `inkView.ts`, `orthoView.ts`, `orthoAxes.ts` | The superbike drawings: the real 3D model drawn in ink in true-scale orthographic views. |
| `thumbnails.ts`, `thumbs.ts` | Part thumbnails for the game tray; catalogue and cover pictures. |
| `playback.ts` | How much the animation is slowed down (superbike ×30, or real speed). |

## Performance rules

One `MeshStandardMaterial` per part, merged geometry per part, one 1024² shadow map, pixel ratio ≤ 2, rendering
only when something moves, WebGL context released when the tab is hidden.

## Local studio maps

On the first cinematic view, `studio/maps.ts` loads a 1K equirectangular HDR
for roughness-dependent reflections and a 256 px linear KTX2 floor roughness
map. The procedural room and plain floor work while the files load and as
independent fallbacks. Each viewer owns its maps and releases them on disposal.
The grid, normal mode, assembly and thumbnails keep their existing lighting.

Vite hashes the maps and the Three.js Basis transcoder into the build. They
are included in the offline cache even when cinematic mode has never been
opened. Keep credits in public/licenses/studio.txt and verify offline decoding
with `npm run lab:browser -- spur-gear` after building.
