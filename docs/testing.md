# Testing

Run `npx vitest run` for the whole suite. `npm run build` type-checks the tests too (strict).

| File | Covers |
|---|---|
| `quality.test.ts` | Shared checkMechanism validation of catalogue data and deliberately broken fixtures |
| `model-contract.test.ts` | Requested ID, nonblank IDs, motion rigs, speed limits, exact assembly coverage, rendered dimensions, illustrations and quiz availability |
| `kinematics.test.ts` | n₂ = n₁·z₁/z₂, directions, idler and internal meshes, inconsistent loops, involute gears mesh without overlap |
| `assembly.test.ts` | order rules, completion, scoring, step validation |
| `fem2d.test.ts` | patch test and a cantilever against theory |
| `superbike-fea.test.ts`, `superbike-fea-parts.test.ts`, `superbike-fea-more.test.ts` | the bike's FEA: meshes, balance of the forces, F / A, beam theory and IACS UR M53 (crank fillet), convergence, the colours on the part |
| `weld.test.ts` | storing each vertex once changes no triangle; the brake hoses still give with the fork |
| `bundle.test.ts` | joining a part's still pieces keeps every triangle, tells different looks apart and leaves alone what moves; the shock and its linkage pose as before |
| `batch.test.ts` | like pieces are drawn together, only while they look like the rest; nothing of it is left between renders |
| `keep.test.ts` | the Download button's files exist, their size is right, and a model counts as kept only when all of them are there |
| `part-copies.test.ts` | copies of a built part share geometry and textures and own the rest; each part is built once |
| `parts-pack.test.ts` | the finished-model file gives back what was written; the shipped one, its part pictures and drawing views are made from the current code (else run `node scripts/bake-model.mjs superbike`, about 40 s) |
| `forces`, `stress`, `mounting`, `measure`, `closeup`, `slip` | gear panels against hand calculations |
| `stress-look` | the stress view on the model: colours, fading, section, everything back untouched |
| `fighter-jet.test.ts` | the jet: axles as in the script that cuts the model, wheels rolling without slip when it taxis, forces in level flight, every system's part explained in both languages and behind one button, neutral names |
| `fighter-jet-assembly.test.ts` | the jet's assembly game: there and back without a mistake, no skin before the fuselage, both sides alike, the ways in, forgotten radar and parachute, one right answer to every question |
| `fighter-jet-drawings.test.ts` | the jet's six sheets: views of parts it has, a balloon for every row, everything explained in both languages, speeds from the teeth, strokes of the cylinders, the engine cut through its own axis |
| `fighter-jet-theory.test.ts` | the jet's notebook: shocks, nozzle and speed of sound against the tables; lift, stall, drag, turn, take-off and landing against the laws they come from; 24 numbered pages and the quiz without a failed number, each language with its own decimal sign, formulas short enough for a phone |
| `fighter-jet-forces.test.ts` | the jet's forces: every situation in balance, forces and moments, also as drawn by the arrows; the same acceleration as in the notebook's runs; warnings, bad input, both languages |
| `formula-car.test.ts` | the formula car: wheels rolling at one road speed and within the published sizes, none of the bodywork standing in a wheel, downforce and cornering speed, buttons and assembly, the author's credit, neutral names |
| `formula-car-suspension.test.ts` | its suspension: every joint stays together and every link keeps its length, no steering over a bump, the anti-roll bar and the element between the rockers, no part running through another at rest and in the extreme poses |
| `formula-engine.test.ts` | its engine: sizes, masses and speeds within the published limits, the crank mechanism, valve times, gears, the button in the car, no racing series, team or maker named |
| `formula-engine-fit.test.ts` | the engine as solids: nothing cuts anything through two turns of the crankshaft; its pieces touch no other part of the car |
| `fighter-jet-fea.test.ts` | the jet's strength: every free body in balance, beams, discs, ring, lug and tooth against their known solutions, four meshes worked out again, colours only on the chosen part, all parts strong enough as the panel opens |
| `fighter-jet-motions.test.ts` | the jet's motions: from rest to rest, hinges as in the script that cuts the model, surfaces move the way the stick asks, rods stay in their cylinders; the landing gear: doors turn where they are cut, wheels fold into the bays, rollers go into the locks; touch-down: wheels never in the runway, the strut's work against the energy, air brakes and louvres cut where the script cuts them; the door of the intake under the roof of its duct, the nozzle against the gas cycle |
| `jet-engine.test.ts` | the jet's engine: gas cycle against published figures, power and mass balance, part thrust, flow areas, blade tips, accessory drive |
| `jet-engine-alone.test.ts` | the detailed engine behind the "Engine" button: parts and texts, no loose pieces, throat of the nozzle against the gas cycle, links of constant length |
| `jet-cockpit.test.ts` | the cockpit behind the "Cockpit" button: parts and texts, weight, both motions from rest to rest; the cover behind the seat has real holes |
| `superbike-flow.test.ts` | the shipped flow file: complete, plausible (stagnation, wake, moving road, c·A), force ∝ V², power ∝ V³ |
| `superbike-heat.test.ts` | the brake disc: energy balance, heat against ½mv², finer cells and steps, the exact ring, FEM at the holes against a hand formula and on four meshes, colours only on the rings |
| `heat-core.test.ts` | the conduction solver against exact solutions |
| `superbike-heat-engine`, `-water`, `-exhaust`, `-tyres` | the other heat cases: energy balance, hand formulas, finer steps, plausible sizes, each place of the model with the temperature of that place |
| `superbike-suspension.test.ts` | the suspension over a hump: sag, natural frequency and logarithmic decrement by hand, virtual work, energy balance, finer steps, no setting passes the ends of the travel |
| `superbike-setup.test.ts` | the Suspension section: what each ready setting is told, the model moves by the same travel as the plot, stays in the room its parts have at extreme settings, everything back at rest |
| `gearbox-mesh.test.ts` | the teeth of both gearbox stages never overlap in 3D while turning |
| `helical-bevel`, `bevel-gear`, `drawings`, `gearbox-drawings` | models and drawings |
| `bolted-joint`, `keyed-hub`, `gear-shaft`, `bearing-unit`, `jaw-coupling`, `lesson-view` | the machine element models (data, lesson, numbers, parts, sheets); number input and format of the lesson view |
| `i18n.test.ts` | no Cyrillic in English mode |
| `catalogue`, `previews`, `lab`, `cinematic` | catalogue, pictures, parameter lab, cinematic look |
| `superbike-motion.test.ts` | bump, braking (pads, dive, brake light, caption), gear change (drum, dog rings), steering, rear brake pushrod stroke and pedal, gear lever and shift arm |
| `superbike-forces`, `superbike-theory`, `superbike-drawings` | the superbike's panels, notebook and sheets |

Tests run without a DOM: canvas textures and decals are left out when there is no `document`.

See [drive factory](model-factory.md) for the automated CAD, BVH and screenshot checks.

Use [lab tools](lab-tools.md) for BVH surface checks and offline browser captures. Confirm contacts and
motion visually using [browser debugging](browser-debugging.md).

## Checking a model during development

Run `npm run model:check -- superbike` with the requested catalogue ID in place of `superbike`.
The command rejects a missing ID or teaser and checks all playable entries plus English-mode coverage.
The quality, model-contract and i18n tests discover entries through the registry. They also run in the full suite.
Keep dedicated engineering tests for each model and follow the
[browser checklist](model-workflow.md) separately.
