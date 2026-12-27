# Formula car – notes on the bodywork trial

The next complex model after the [superbike](superbike.md) and the [fighter jet](fighter-jet.md): „Болид“ / “Formula car”.
This is a **trial of the bodywork only**. Nothing is in the catalogue, and the trial file lies outside `public/`, so it does
not ship with the app.

## Rules for this model

- Name: „Болид“ / “Formula car”. No championship, team, maker or logo in the app, in file names or in the model.
- Only the bodywork comes from the source. Engine, gearbox, differential, hybrid system, cockpit, brakes and wheels are ours.
- Weight on the phone comes first; no scenery, road or background; no coloured stripes on the tyres.

## Source and credit

- “2026 Formula 1 Car” by Abu Saif (abuhossain844),
  <https://sketchfab.com/3d-models/900b2d93db1b4fd7bfce436067e25287>, published 2026-11-16.
- Licence: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), commercial use allowed, the author must be named and
  changes stated. The trial file carries the credit inside. When the model enters the app: a line in
  `public/models/CREDITS.txt` and `CREDIT`, shown only under “Licences”.
- The original (GLB, 62,888,728 bytes) stays out of the repository.

Provenance, checked 2026-12-27:

- The file is a CAD export: one design at version 112, bodies numbered up to 596, the CAD program's stock materials, no
  textures. That fits the author's own design work, not a model taken out of a game.
- The author has a long series of unmarked concepts, each a step from the last. The five comments that could be read
  (the page counts seven) raise no claim by anyone else.
- The same author also publishes real team cars with liveries and no source named. Those look like game models: do not
  use them.

## What is inside

2,169,985 triangles, 11 materials, 112 meshes, 102 numbered pieces. No logo, lettering or number. Triangles are wasted on
small things: 148,000 on the covers of the drive shafts, 160,000 on the rear wing's actuator pod, 111,000 on a ring round the
exhaust. No doubled triangles; 6,400 open edges: many pieces are open where they meet the shell, and the shell itself has 859.

| Part | In the source |
|---|---|
| Front wing, rear wing, floor, diffuser, engine fin, mirrors, roof intake, headrest, exhaust, crash box | separate pieces: can be taken off as they are |
| Wishbones, drive shaft covers, brake ducts | separate pieces, left and right apart |
| Nose, chassis, side pods, engine cover, halo | **one skin**: must be cut by us along lines we choose, and the cut edges given a thickness |
| Tyres, rims, wheel drums | separate; left out |

The author's left and right are not everywhere mirror images: the rear wing, the mirrors and the strakes of the floor are 2.7 to
9.4 mm off. Those keep both sides; the other pairs are stored once and mirrored.

## The light file

`node scripts/compress-formula.mjs <source.glb>` → `docs/formula-car/formula-car-trial.glb`

| | Source | Light |
|---|---|---|
| Triangles | 2,169,985 (1,994,047 without wheels) | 136,641 on screen, 110,124 stored |
| File | 62.9 MB | 0.54 MB |
| Draw calls | 112 | 46 |

Wheels are not in the light numbers. The aim was 100,000 to 150,000 triangles and 1.5 to 2.5 MB: with no textures the file
comes out much smaller. Mean shift of the surface: 0.1 mm on the shell, at most 0.2 mm on any part; largest: 1.6 mm
on the shell, 2.4 mm on the floor, 3.6 mm at one corner of the windscreen strip, which is sunk in the shell.

Frame: mm, x forward, y up, z right, ground at y = 0. The source is about a tenth smaller than a car of the class, so it is
scaled by 1.1: 1.90 m wide, wheelbase 3.32 m, tyres 0.68 m. The scale is an **assumption**: look up the dimensions of the
class before anything is built to fit.

What the simplifier taught us:

- Simplify each body on its own, moved to its own middle. In one mesh as long as the car, single precision loses half a
  millimetre and flat pieces keep tens of thousands of triangles.
- Join the pieces of a body first (the file format splits them at 65,532 corners), or the seams stay.
- Merge corners whose normals differ by less than 25°: every small seam keeps its triangles.

## Pictures

`node scripts/shoot-formula.mjs <file.glb> <folder> [--source] [--phone] [--own] [--parts] [--gloss]` photographs the source
and the light file from the same cameras. The wheels on the light one are stand-ins drawn by that script.

- [Before and after](formula-car/before-after.jpg), [at phone size](formula-car/phone.jpg),
  [in a trial paint](formula-car/painted.jpg)

`node scripts/inspect-formula.mjs <source.glb>` lists the bodies, materials and open edges.

## Lost, and to be built by us

- Lost: the source's tyres and rims, and its near-black materials. No visible detail of the bodywork is missing.
- Thin: the shell is a skin with nothing inside; seen through the cockpit or the side pods it is empty.
- The cockpit has only a headrest: no seat, steering wheel, pedals or belts.
- To be built: wheels and tyres, brakes, uprights and hubs, springs and rockers, steering, cockpit, survival cell,
  engine with turbocharger, hybrid system, battery, gearbox, differential, drive shafts, radiators, exhaust, wiring.
- The wishbones in the source are shapes for the air: their ends have no joints, so the working suspension must be ours.

## Not checked

- Collisions between the parts; the frame rate on a real phone.
