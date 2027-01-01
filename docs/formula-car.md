# Formula car – roadmap and notes (`src/mechanisms/formula-car/`)

„Болид“ / “Formula car”: the next complex model after the [superbike](superbike.md) and the [fighter jet](fighter-jet.md).
Stages 1 to 5 are done. Tick a box in the commit that finishes it; when a stage is done, move its facts to the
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
- [x] 2. Working suspension: uprights, hubs, joints, pushrods, rockers, springs, dampers, anti-roll bars, drive shafts;
  steering; motions over a bump, over a kerb and from lock to lock
- [x] 3. Brakes: discs, calipers, pads, hoses, pedal with two master cylinders, lines, brake by wire at the rear; a motion,
  a drawing and two pages of theory
- [x] 4. Cockpit: seat, belts, steering wheel, throttle pedal, padding, fire extinguisher; the inside of the survival cell;
  two motions, a drawing and two pages of theory
- [x] 5. Engine: 90° V6 with turbocharger, valve train, intake, exhaust, pumps and electric machine; motions, drawings and
  theory: [formula-engine.md](formula-engine.md)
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
| `suspension.ts` | the joints (`POINTS`) and where every link goes for a travel of the wheel and of the rack |
| `suspensionParts.ts` | uprights, hubs, rockers, springs, anti-roll bars, rack, column, drive shafts, gearbox casing; puts them where `suspension.ts` says |
| `brakes.ts` | discs, calipers, pads, hoses that bend with the wheel, pedal, master cylinders, lines, rear control; puts them where the brake is on |
| `cockpit.ts` | steering wheel and its display, seat, belts, throttle pedal, heel rest, padding, floor pan, extinguisher |
| `engineBay.ts` | the light outside of the engine and the bay of the fuel tank it is bolted to |
| `motion.ts` | the six motions, the hump, the stop and the run through the gears that are shown |
| `wheels.ts` | tyre, rim, cover ring, nut and brake drum, built in code once per axle |
| `parts.ts` | the 108 parts, their texts, the exploded view, what the buttons take off |
| `physics.ts` | downforce, grip, speed in a corner, braking |
| `assembly.ts`, `drawing.ts`, `drawings/`, `theory.ts`, `theoryFigs.ts`, `quiz.ts` | the other tabs |

`tests/formula-car.test.ts` checks the wheels against the bodywork, the numbers and the texts;
`tests/formula-car-suspension.test.ts` checks that every link keeps its length and that nothing runs through anything at rest
and in the extreme poses; `tests/formula-car-brakes.test.ts` checks the brakes against the published limits and the energy;
`tests/formula-car-cockpit.test.ts` checks the cockpit, its two motions and the way of the steering wheel out of the car.

## Weight

| | Source | In the app |
|---|---|---|
| Triangles | 2,169,985 | 368,000 on screen: 146,000 bodywork, 88,000 wheels, drums and suspension, 49,000 brakes, 15,000 cockpit, 70,000 engine and tank bay |
| File | 62.9 MB | 1.39 MB (`formula-car.pack`, what a phone downloads) |
| Draw calls | 112 | 246 for the whole view |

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

Openings for the pushrods, the track rods, the driver’s legs and the drive shafts are cut out of the panels (`OPENINGS`).
The hatch over the front rockers is a panel of its own.

## The suspension

`corner(axle, travel, rack)` solves one corner: the lower arm turns until the wheel has risen by `travel`; the upper arm and
the track rod (the toe link at the back) follow with their lengths kept; the pushrod turns the rocker; the rocker moves the
element between the two rockers and the link of the anti-roll bar. The left side is the mirror image, with the rack's sign
turned. Everything a motion needs is a matrix from the rest pose.

- The hinges on the body are measured on the ends of the arms in the source. Ball joints, rockers, springs and rack are ours.
- The rack and the inner end of the toe link stand where the wheel steers least by itself: at most 0.1° over the travel.
- In the source the rear pushrod ran through the drive shaft; ours stands 90 mm ahead. The fairings of rods and shaft begin
  outside the skin and only a bare rod goes in. The arms' outer ends are drawn together to stay clear of the drum when steered
  (`ENDS`, `INNER`). The floor is pressed down by up to 20 mm under the rear lower arm and the toe link (`DENT`).
- The two rods that hold the front hinge of the rear upper arm go behind the exhaust pipes.
- In the assembly the right corner of each axle is put together joint by joint; the left one is on the car already.

## The brakes

- One pedal, two master cylinders, two circuits. The balance bar in the pedal shares the push. The front circuit splits at a
  tee behind the front bulkhead. The rear one runs through the cockpit and past the engine to the valve block on the
  gearbox casing, which sets the pressure in the rear calipers.
- The pipes end at the hinges of the upper wishbones; inside the arms the line is not drawn. A flexible hose comes out of the
  arm near its outer end and goes through the drum to the caliper. `poseHose` bends it: its corners move with the arm at one
  end, with the upright at the other, and with both in between.
- The way of the long line was searched for in the free room of the finished car. Where it has to pass a wall of the
  survival cell there is a union on each side of the wall, so nothing cuts through the skin.
- The front drum is stepped: at the hub its face lies further in than at the rim, because the closed panel of the wheel is a
  cone. Drum and wheel are at least 5 mm apart (tested).
- The holes in the rim of the disc are drawn as shallow dark cones, three rows of 60; a real disc has about a thousand.
- In the motion the stop from 300 to 80 km/h is stretched from about 2 s to 4 s; the pads move by their true 1 mm.

## The cockpit

- The source has an empty tub: the floor of the car runs right through it and its front is closed by a wall. `cut-formula.mjs`
  cuts the floor between the two walls of the cell (`CELL`), opens the wall for the legs and the column (`LEGS`) and takes
  away the parts of the pods that reached inside (`INSIDE`). `compress-formula.mjs` parts the skin of the tub from the
  painted shell at y = 632, so that the cockpit is bare carbon.
- `cockpitFloor` is a pan whose rim ends just inside the lower edge of the tub (`PAN`, measured).
- The seat is a grid laid along a middle line (`SEAT`): `seatAt(s, l, up)` gives a place on it, and the belts are laid with
  the same function, so they follow the seat at 1 to 3 mm. They pass through real slots and end at plates on the cell.
- The steering wheel is built in its own frame: z runs along the column towards the driver, 0 at the end of the column. The
  column was cut short for it. Everything turns with the column through the group `turn`.
- Display: at rest dashes, in the motion `poseDash` adds seven-segment figures and lights, made once and shared.
- The steering wheel comes off along the column and goes up through the halo. The way was checked against all that is round
  it, from the ring's first pull to above the car.
- No driver is modelled. The layout of the buttons is ours.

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
| Wheel travel up / down; travel of the rack | 25 / 15 mm; ±26 mm | **assumed** |
| Caster; inclination of the steering axis | 4.7°; 2.3° | calculated from our joints |
| Steering angle; radius of the corner | about 12.6°; about 15 m | calculated |
| Torsion springs | ⌀26 × 230 mm, G = 80 GPa | **assumed** |
| Rate at the wheel, front / rear | 280 / 460 N/mm | calculated from the springs, without the heave element and the tyre |
| Front disc; rear disc | ⌀335 × 32 mm; ⌀275 × 32 mm | chosen within the published limits: ⌀325–345 and ⌀260–280, at most 34 mm thick [3] |
| Pistons, front / rear | 6 × ⌀36 / 4 × ⌀36 mm | **assumed**; at most four pairs are allowed [3] |
| Friction of the pads; heat capacity, density of the discs | 0.45; 1500 J/(kg·K), 1.8 g/cm³ | **assumed**, usual for carbon in carbon |
| Height of the centre of mass; share of the front axle | 300 mm; 46 % | **assumed** |
| Torque at 100 bar, front / rear | 3850 / 2070 N·m each | calculated |
| Rear torque at 150 bar | 3110 N·m each | calculated; at least 2500 N·m is required [3] |
| Braking at 300 / 80 km/h | 4.9 / 1.9 g, without the drag of the air | calculated from μ and c·A |
| Share of the front axle under braking | 61 % | calculated |
| Pressure in the front calipers at 300 / 80 km/h | 105 / 41 bar | calculated |
| Electric machine on the rear axle | up to 350 kW | published [2] |
| From 300 to 80 km/h | 2.6 MJ in 2.1 s, 24 % of it into the machine | calculated, as if the battery had room for all of it |
| Mass of a disc without bell, front / rear | 2.8 / 2.0 kg | calculated, 15 % taken off for the holes |
| Steering wheel: width × height | 260 × 140 mm | **assumed**; it turns freely in the cell (tested) |
| Turn of the steering wheel, straight to full lock; ratio | 186°; about 15 : 1 | calculated from rack, pinion (radius 8 mm) and our joints |
| Back of the seat to the road | 45° | ours, from the room in the cell |
| Padding round the legs | 25 mm | the published minimum, to 100 mm behind the pedals [4]; ours ends about 130 mm behind them |
| Out of the car; steering wheel back on | 7 s; 12 s in all | published [4] |
| Mass of the driver | 75 kg | **assumed** |
| Force on the belts at 300 km/h | 3.6 kN | calculated, as if the legs took nothing |
| Speeds at which the gears change | 95 to 330 km/h | **assumed**, an example |
| Load on the halo, “more than ten such cars” | about 125 kN | from memory, **not looked up** |

The figures of the engine are in [formula-engine.md](formula-engine.md).

1. [Technical regulations 2026, issue 8](https://www.fia.com/sites/default/files/fia_2026_formula_1_technical_regulations_issue_8_-_2024-06-24.pdf)
2. [Power unit regulations 2026, issue 2](https://www.fia.com/sites/default/files/fia_2026_formula_1_technical_regulations_pu_-_issue_2_-_2023-03-03.pdf)

3. Technical regulations 2026, section C, issue 20 of 2026-08-05, articles C11.1 to C11.6, read at
   <https://tracinginsights.com/fia-docs/regulations/2026/technical/c11-1> and the pages after it

4. The same issue, articles C10.5, C12.5, C12.6, C12.8, C14.1 and C14.5, read at
   <https://tracinginsights.com/fia-docs/regulations/2026/technical/c12-5> and its neighbours

## Known gaps

- The shell is a skin: in the pods and in the nose there is nothing yet and the tank bay behind the driver is a plain box. Ahead of the
  knees and in the nose the inside shows the colour of the outside.
- The roots of the arms are sunk into the skin, as in the source; the hinges inside are not modelled.
- The gearbox is only a casing (stage 7). The clutch paddles do not move yet.
- The cockpit has no wires: those of the steering wheel, the pedal sensors and the extinguisher come with stage 8. The handle
  that sets the extinguisher off from outside is missing.
- The belts have no driver to hold: they lie on the empty seat.
- The brake drum is one piece in the assembly; a real one is split round the arms. No air ducts lead from it to the disc.
- The brake lines are not drawn inside the wishbones. The pads carry no wear sensors, the calipers no temperature sensors.
- The heat of the discs is a mean over the whole disc; how it spreads and cools comes with stage 10.
- The balance of the brakes cannot be adjusted by the user yet.
- The motions hold the body still; body roll and the rates of the heave elements are not calculated.
- The engine cover is one piece round the rear arms; a real one is split there. In the exploded view it passes them.
- Panels, winglets and arms are sunk a few millimetres into what carries them, as in the source. Nothing touches the wheels.
- The rear light stands in its frame with 2 mm of play all round, as in the source.
- Not checked: a real phone (only a phone-sized window on the computer).
