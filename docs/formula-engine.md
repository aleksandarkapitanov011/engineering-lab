# The formula car's engine (`src/mechanisms/formula-engine/`)

„Двигател на болида“ / “Formula car engine”: a 1.6 litre 90° V6 with one turbocharger and an electric machine, taken apart to
the last clip. It has its own card in the catalogue and opens from the car's Model tab (the “Engine” button,
`Mechanism.closer`). The rules of the [formula car](formula-car.md) hold here too: no championship, team, maker or logo.

## How it is made

There is no source model. Every piece is a **closed solid** cut and joined from the numbers in `params.ts` (manifold-3d), so
ports, water jackets, oil drillings and hollow shafts are really there and a section shows them.

| File | What it holds |
|---|---|
| `params.ts` | every dimension and how the crank, valves, followers and gears move; no three.js, the scripts read it too |
| `scripts/formula-engine/{kit,heat,bottom,top,air,outside,wiring,pieces}.mjs` | the pieces: tools; colours of the heat; block and crank; heads and valve gear; intake, turbocharger and exhaust; drives, pumps and pipes; looms and plugs; the list |
| `glb.ts`, `looks.ts` | the castings and their metals |
| `build.ts` | bodies, gear links, the poses of pistons, rods, valves, followers and pump plungers |
| `parts.ts`, `assembly.ts` | 119 parts with their texts; 89 steps (block, crankshaft and the whole left bank stand ready) |
| `motion.ts` | the four strokes with coloured gas, the throttles, the wastegates |
| `physics.ts` | fuel limit, power, torque, intake pressure |
| `drawing.ts`, `drawings/`, `outlines.json` | five sheets; the sections are cut from the solids |
| `theory.ts`, `theoryFigs.ts`, `quiz.ts` | seven pages, seven questions |

After a change to a size or a piece, in this order:

1. `node scripts/cast-engine.mjs` → `formula-engine.glb` and `castings.json` (volumes)
2. `node scripts/check-engine.mjs still` and `… cycle 10` → must print `0 pairs`
3. `node scripts/draw-engine.mjs` → `outlines.json`
4. `node scripts/shell-engine.mjs` → `formula-engine-outside.glb`, the light outside for the car
5. `node scripts/bake-model.mjs formula-engine`, then `formula-car`

`node scripts/check-engine.mjs cycle 10 1 4` checks only cylinders 1 and 4.

## Frame

mm; x forward along the crankshaft, faces at ±240; y up, z right, origin on the crank axis. A bank has its own frame (d out
along the bores, w outboard, x). In the car the origin stands at (−1000, 265, 0). Seen from the front the crankshaft turns
clockwise. The right bank is cylinders 1–3, the left one 4–6, 20 mm further back; they fire 1-4-3-6-2-5.

## Weight

| | Engine alone | In the car |
|---|---|---|
| Triangles | 809,000 on screen | 70,000 with the tank bay |
| File | 2.72 MB (`formula-engine.pack`) | part of `formula-car.pack` |
| Draw calls | 263 | one for each metal |

`shell-engine.mjs` keeps only the pieces one sees, lets the surface leave the true one by at most 0.7 mm and drops every
face that no ray from outside reaches.

## Surfaces

- `looks.ts` gives every metal its own grain: sand casting, turned and sheet metal, wrinkle paint, cloth, braid. Hoses are
  black or steel braid; the anodised ends tell what runs inside: gold oil, blue water, red fuel.
- The exhaust and the turbine housing carry colours in their corners (`COLOR_0`, a multiplier of the metal's own colour).
  `heat.mjs` paints them: blue, violet and bronze beside each weld (`MARKS` puts rings of corners there), darker at the ports
  and before the turbine. A piece takes colours with a fourth entry in `pieces.mjs`; `shell-engine.mjs` keeps them for the car.
  The colours are drawn by eye [A], not calculated from temperatures.
- `soft` rounds the outer edge of a case, `ridge` draws a rib with sloping sides, `vband`, `hoseEnd`, `clip` and `bead` make
  clamps, fittings, hose clips and welds. The weight sits in pipes and fittings: count the facets there first.

## Wiring

`wiring.mjs` lays every cable as a line through points and dresses it: `sleeve` (braided loom), `twisted` (bare wires round
each other; on a longer way only the last 19 mm are bare), `joint` and `tip` (shrunk rubber), `small` and `round` (plugs),
`label`, `tie`. A driver box for each bank stands on the lid of the plenum [A]; from it go the looms to the coils and
injectors, to the back, to the front and two to the plugs of the car. The rings of the round plugs and the single wires are
one casting with colours in its corners. The colours only tell the plugs apart: they follow no standard. `lines()` gives
every line with its radius, for a check of the room round it before the pieces are cast.

## Figures and where they come from

[P] published [1]; [C] calculated; [M] measured on our solids; [A] assumed.

| Figure | Value | Limit [P] | |
|---|---|---|---|
| Cylinders, V | 6, 90° | 6, 90° | P |
| Bore; spacing | 80; 101 mm | 80 ± 0.1; 101 ± 2 | P |
| Stroke; displacement | 53 mm; 1598.4 cm³ | 1590–1600 cm³ | C |
| Compression ratio; chamber | 16.0; 17.8 cm³ | ≤ 16.0 | P; C |
| Deck height; con rod | 168; 120 mm | ≥ 168; 119.5–120.5 | P |
| Main journal; crank pin | ⌀45 × 22; ⌀42 × 40.5 mm for two rods | ≥ 44.95 × 18.95; ≥ 41.95 × 17.95 a rod | A |
| Piston pin; valve stem | ⌀18.5; ⌀5 mm | 18–19; ≥ 4.95 | A |
| Valve heads | ⌀33 intake, ⌀28 exhaust | 32.5–34.5; 27–29 | A |
| Piston with pin and rings | 354 g | ≥ 350 g | M |
| Rod with bolts and bearings | 321 g | ≥ 320 g | M |
| Crankshaft | 12.0 kg from end to end | ≥ 5.8 kg between the outer main bearings | M |
| Compressor; turbine; between them | ⌀105; ⌀95; 150 mm | 100–110; 90–100; ≤ 175 | A |
| Turbocharger; electric machine | 150,000; 60,000 min⁻¹ | the same | P |
| Electric machine | 350 kW | ≤ 350 kW | P |
| Energy of the fuel | 0.27·n + 165, at most 3000 MJ/h from 10,500 min⁻¹ | the same | P |
| Share that reaches the shaft | 48 % | – | A |
| Power; torque at 10,500 min⁻¹ | 400 kW; 364 N·m | – | C |
| Intake pressure there | 2.6 bar absolute | < 4.8 | C, with 18.5 kg of air to 1 kg of fuel, 55 °C and 98 % filling assumed |
| Acceleration of the piston there | about 4000 g | – | C |
| Valve times and lifts, firing order, teeth, limiter at 12,500 min⁻¹ | – | – | A |

1. Technical regulations 2026, section C, issue 20 (5 August 2026), articles C5.1–C5.13, read at
   <https://tracinginsights.com/fia-docs/regulations/2026/technical>.

Different from the published places: the crankshaft stands higher over the ground than allowed (90 mm over the reference
plane) and the front studs stand elsewhere, because the floor and the tank bay of this car leave no room there.

## Clearances

`tests/formula-engine-fit.test.ts` cuts the solids of cylinders 1 and 4 with each other and with what is round them at ten
angles, and tests the triangles of every outer piece against the finished car. Reshaped to get there: the cam lobes and the
followers' arms, the bowl in the piston under the spark plug, the room for the rings in the head, both wastegates (`GATE`),
the oil pipe and the lambda sensors.

Motions hold the crank angle in `userData.held` of the driven parts: their own drives would otherwise put them back.

## Known gaps

- The pieces are our design, not a copy of a real engine; strength, cooling and oil flow are not calculated.
- Threads, seals and the coils' windings are simplified. The wheels of the turbocharger come from the
  [turbocharger](mechanisms.md) model, scaled.
- The gas in the first motion is only a colour: no pressure is calculated through the cycle.
- The turbocharger's speed is tied to the crankshaft's; in truth only the gas joins them.
- The battery and the power electronics belong to stage 6, the radiators to stage 8.
- Not checked: a real phone.
