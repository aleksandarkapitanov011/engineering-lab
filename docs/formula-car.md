# Formula car – roadmap and notes (`src/mechanisms/formula-car/`)

„Болид“ / “Formula car”: the next complex model after the [superbike](superbike.md) and the [fighter jet](fighter-jet.md).
Stage 1 is done on its own branch. Tick a box in the commit that finishes it; when a stage is done, move its facts to the
notes below the roadmap.

## Rules for this model

- Name: „Болид“ / “Formula car”. No championship, team, maker or logo in the app, in file names or in the model.
- Only the bodywork and the outside of the suspension come from the source. Wheels, brakes, cockpit, engine, gearbox,
  differential and hybrid system are ours.
- **Weight on the phone comes first.** No scenery, road or background; no coloured stripes on the tyres.
- Nothing passes through anything else, at rest and in every motion; no holes, no floating parts.
- Every figure says whether it is published, calculated, measured on the model or assumed.
- A new look is shown to the owner as a picture first. Shared code (`src/core`, `src/tabs`, `src/three`) changes only with
  the owner's word.

## Stages

- [x] 0. Trial of the bodywork: source, licence, light file
- [x] 1. The car in the app: panels cut apart, wheels, colours, section, exploded view, assembly, general drawing, first
  theory page and quiz
- [ ] 2. Working suspension: uprights, hubs, joints, pushrods, rockers, springs, dampers; steering; motions
- [ ] 3. Brakes: discs, calipers, brake by wire at the rear
- [ ] 4. Cockpit: seat, belts, steering wheel, pedals; the inside of the survival cell
- [ ] 5. Engine: 90° V6 with turbocharger, valve train, intake, exhaust; drawings and theory
- [ ] 6. Hybrid system: electric machine, battery, power electronics
- [ ] 7. Gearbox, clutch, differential, drive shafts
- [ ] 8. Radiators, tanks, wiring
- [ ] 9. Wings that move: flat on a straight, upright in a corner
- [ ] 10. Forces, strength of parts, heat, the air round the car
- [ ] 11. Full assembly, all drawings, the whole notebook

The order may change; each stage waits for the owner's word.

## The code

| File | What it holds |
|---|---|
| `params.ts` | scale, axles, rims and tyres, size of the car |
| `glb.ts` | loads `formula-car.glb`, gives each part its materials; the author's credit |
| `wheels.ts` | tyre, rim, cover ring, nut and brake drum, built in code once per axle |
| `parts.ts` | the 41 parts, their texts, the exploded view, what the buttons take off |
| `physics.ts` | downforce, grip, speed in a corner |
| `assembly.ts`, `drawing.ts`, `drawings/`, `theory.ts`, `theoryFigs.ts`, `quiz.ts` | the other tabs |

`tests/formula-car.test.ts` checks the wheels against the bodywork, the numbers and the texts.

## Weight

| | Source | In the app |
|---|---|---|
| Triangles | 2,169,985 | 189,000 on screen: 143,000 bodywork, 46,000 wheels and drums |
| File | 62.9 MB | 0.58 MB (`formula-car.pack`, what a phone downloads) |
| Draw calls | 112 | 79 for the whole view |

The mean shift of the surface against the source is 0.1 mm on the shell and at most 0.2 mm on any part; the largest is
1.6 mm on the shell, 2.4 mm on the floor and 3.6 mm at one corner of the wind deflector, which is sunk in the shell (measured
in the trial, before the panels were cut).

## Building the files

1. `node scripts/compress-formula.mjs <source.glb>` → `public/models/formula-car.glb` (about 7 s). It gives every body to one
   of our parts, leaves out the wheels, cuts the shell (`scripts/cut-formula.mjs`), simplifies, and stores true pairs once.
2. `node scripts/bake-model.mjs formula-car` → the pack and the pictures. Needed after any change to parts or drawings.

`node scripts/inspect-formula.mjs <source.glb>` lists the bodies, materials and open edges of the source.
`node scripts/shoot-formula.mjs <file.glb> <folder> [--source] [--phone] [--own] [--parts] [--gloss]` photographs source and
light file from the same cameras (its wheels are stand-ins): [before and after](formula-car/before-after.jpg),
[at phone size](formula-car/phone.jpg), [in a trial paint](formula-car/painted.jpg).

What the simplifier taught us:

- Simplify each body on its own, moved to its own middle. In one mesh as long as the car, single precision loses half a
  millimetre and flat pieces keep tens of thousands of triangles.
- Join the pieces of a body first (the file format splits them at 65,532 corners), or the seams stay.
- Merge corners whose normals differ by less than 25°: every small seam keeps its triangles.

### The panels

Nose, survival cell, side pods, engine cover, halo and lower fairing are **one skin** in the source. `cut-formula.mjs` cuts it
along planes: nose at x = 1675; the wall behind the driver at x = −275; the pods below the rim of the cockpit and along the
channel in their upper side; the halo at its three feet. The joint is 1.2 mm wide and the cut edges are turned in by 6 mm, so
that a panel does not look like paper. A crumb left by a plane goes to the panel it shares the longest edge with.

## Source and credit

- “2026 Formula 1 Car” by Abu Saif (abuhossain844),
  <https://sketchfab.com/3d-models/900b2d93db1b4fd7bfce436067e25287>, published 2026-11-16.
- Licence: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), commercial use allowed, the author must be named and
  changes stated: `public/models/CREDITS.txt` and `CREDIT`, shown under “Licences”.
- The original (GLB, 62,888,728 bytes) stays out of the repository.

Provenance, checked 2026-12-27:

- The file is a CAD export: one design at version 112, bodies numbered up to 596, the CAD program's stock materials, no
  textures. That fits the author's own design work, not a model taken out of a game.
- The author has a long series of unmarked concepts, each a step from the last. The five comments that could be read
  (the page counts seven) raise no claim by anyone else.
- The same author also publishes real team cars with liveries and no source named. Those look like game models: do not
  use them.

The author's left and right are not everywhere mirror images: the rear wing, the mirrors and the strakes of the floor are 2.7 to
9.4 mm off. Those keep both sides; the other pairs are stored once and mirrored.

Changed against the source: a corner of the rear brake scoop and some vanes ran through tyre and rim; they are drawn in
until they clear our wheels (`CLEAR`). One box with a single side is left out.

## Figures and where they come from

Frame: mm, x forward, y up, z to the driver's right, ground at y = 0, x = 0 under the cockpit. The source is scaled by 1.1.

| Figure | Value | Where from |
|---|---|---|
| Largest width, longest wheelbase | 1900 mm, 3400 mm | published [1] |
| Our car: width, wheelbase, length, height | 1872, 3319, 5274, 1102 mm | measured on the model |
| Rim: seat, lip | ⌀462.6, ⌀496 mm | published [1] |
| Rim: overall width; between the beads | 334 / 420.3 mm; 315 / 401.3 mm (front / rear) | published [1] |
| Closed panel behind the spokes, flat ring at the outer face | – | published [1] |
| Width of the tread | 280 / 375 mm | **not confirmed**: 25 and 30 mm less than before, from memory |
| Tyre radius | 342 mm | measured on the source's tyres |
| Smallest mass with driver | 768 kg | published [1] |
| Mass used in the theory | 800 kg | assumed: the smallest mass and about 30 kg of fuel |
| Downforce area c·A, grip μ | 3.5 m², 1.7 | **assumed** round values for a car of the class |
| Weight carried by the air at | 218 km/h | calculated from the above |
| Corner of 100 m radius | 199 km/h with downforce, 147 km/h without | calculated |
| Load on the halo, “more than ten such cars” | about 125 kN | from memory, **not looked up** |

For the engine (stage 5) [2]: 90° V6, 1600 cm³, bore 80 mm, crankshaft 90 mm above the reference plane, turbocharger up to
150,000 min⁻¹, electric machine 350 kW up to 60,000 min⁻¹, fuel flow 3000 MJ/h.

1. [Technical regulations 2026, issue 8](https://www.fia.com/sites/default/files/fia_2026_formula_1_technical_regulations_issue_8_-_2024-06-24.pdf)
2. [Power unit regulations 2026, issue 2](https://www.fia.com/sites/default/files/fia_2026_formula_1_technical_regulations_pu_-_issue_2_-_2023-03-03.pdf)

## Known gaps

- The shell is a skin: behind the driver, in the pods and in the nose there is nothing yet, and the cockpit has only a
  headrest. Its inside shows the colour of the outside.
- The suspension arms are shapes for the air and stand still; their ends have no joints (stage 2).
- The engine cover is one piece round the rear arms; a real one is split there. In the exploded view it passes them.
- Panels, winglets and arms are sunk a few millimetres into what carries them, as in the source. Nothing touches the wheels.
- The rear light stands in its frame with 2 mm of play all round, as in the source.
- Not checked: a real phone (only a phone-sized window on the computer).
