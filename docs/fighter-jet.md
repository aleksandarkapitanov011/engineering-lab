# Fighter jet – roadmap and notes (`src/mechanisms/fighter-jet/`)

The second complex model: a twin-engine jet with everything the [superbike](superbike.md) has. Stages 1 and 2
are done and published by the owner's wish before the rest. Tick a box in the commit that finishes it; when a stage is done, move its facts to the notes below the roadmap.

## Rules for this model

- Name in the app: „Изтребител“ / “Fighter jet”. No maker's name, type number, insignia or side number anywhere.
- No weapons: missiles, pylons and gun are left out. The subject is flight, the engine and the mechanisms.
- **Weight first.** Limits: 4 MB to open the model (the superbike's pack: 4.7 MB), 200,000 triangles with the engines and
  60,000 more for the wiring, 45,000 for the fuel, hydraulic and air systems and 20,000 for a detailed cockpit, all asked
  for later by the owner
  (the superbike: about 1,035,000),
  1 MB for the air flow, loaded only when its panel is opened. Measured on a phone-sized viewport at the end of every stage.
- No runway, hangar, sky or other surroundings.
- Nothing passes through anything else, at rest and in every motion; no holes, no floating parts.
- Every figure says whether it is published, calculated or assumed. Dimensions of the class are looked up and their sources
  listed here before stage 2 uses them.
- A new look is shown to the owner as a picture before all of it is built. One visible improvement per commit.
- Shared code (`src/core`, `src/tabs`, `src/three`) is used as it is. A change there needs the owner's word first.

## Source model

CC BY 4.0, commercial use allowed; the author goes in `CREDIT`, shown only under "Licences". The original (274 MB,
899,000 triangles, 65 textures) stays out of the repository. A trial came to 2.0 MB and 79,000 triangles with the insignia,
number and stencils painted out.

| In the file | Not in the file – built by us |
|---|---|
| Skin, wings, flaps, fins, rudders, stabilisers | Both engines inside (only nozzles are there) |
| Three landing gear legs, wheels, bays | Actuators, hinges, locks, hydraulic lines |
| Cockpit: seat, panel, stick, sight, canopy | Cushions, harness, pedals; canopy mechanism, stick and pedals linked to the surfaces |
| Intakes, nozzles | Spars and ribs, tanks, accessory gearbox |

Left and right sit in one mesh but are separate bodies, so they can be cut apart.

## What the superbike has → what the jet gets

| Superbike | Fighter jet |
|---|---|
| Drive: crank → gearbox → chain → wheel | Low- and high-pressure spools, accessory gearbox, for both engines |
| Slider: road speed; readouts rpm, speed, gear | Slider: speed of the high-pressure spool; readouts low-pressure spool, thrust, turbine temperature |
| 37 parts with descriptions | 132 parts: airframe, engines, electrics, fuel, hydraulics, air, what stands on the skin |
| Fairings / covers off | Skin off, engine covers off |
| Section, exploded view, labels, cinematic, 10 colours | The same; section along one engine; neutral colours |
| Motion: bump | Taxiing (wheels roll); touch-down: the legs take the load |
| Motion: braking | Wheel brakes, air brake |
| Motion: gear change | Landing gear up and down, with doors and locks |
| Motion: steering | Controls: stabilisers, ailerons, rudders, flaps; nose wheel |
| – | Nozzles opening for afterburner; canopy; intake doors |
| Forces: accelerating, drive, braking, cornering | Take-off, climb, turn with load factor, landing (stage 7) |
| FEM: 12 parts | 12 parts (stage 8) |
| Heat: 6 cases | 6 cases (stage 9) |
| CFD: 50–300 km/h | Air round the jet at take-off and landing speeds (stage 10) |
| Assembly: 36 steps, tools, stars | 46 steps, 22 questions about how it is done, two parts that can be forgotten |
| 6 drawings | 6 drawings (stage 5) |
| Theory: 23 pages, quiz of 11 | 24 pages, quiz of 20 (stage 6) |
| Loading tips, cover, preview, credit, offline | The same |

## Stages

Stages 1–6 give a complete model with four tabs. The first pull request came after stage 2. Stages 7–10 do not depend on one another; each
can be a pull request of its own. Size: S, M, L, XL against one another.

### 1. The jet in the app – M
- [x] Light GLB from a script in the repository, insignia painted out, shading of the fins evened out
- [x] `glb.ts`: frame (x forward, y up, z right), scale, cut into parts, left and right apart
- [x] Pack, performance budget, credit, preview, cover, card; in the catalogue
- [x] Skin off, colours, section, exploded view, labels
- [x] A first general view, theory page, quiz and assembly order, so that all four tabs open
- [x] Pictures of the new look shown to the owner, who then asked for stage 2

### 2. The engines – XL
- [x] Data of the class with sources; the gas cycle worked out station by station (`cycle.ts`) and tested
- [x] Fan, compressor, combustion chamber, two turbines, afterburner, mixer, variable nozzle, bearings, casings
- [x] One engine built, the other shares its shapes; fits the skin with clearance
- [x] Two spools and the accessory gearbox in the kinematics; readouts from the cycle

- [x] A button that opens the engine alone in full detail (asked for by the owner after stage 2)
- [x] The electrical system of the engine and of the aircraft (asked for by the owner after stage 2)
- [x] The cockpit in detail, a cover with real holes behind the seat, and a button that opens the cockpit alone (asked for before
      stage 3)
- [x] Fuel, hydraulics, air and oxygen, auxiliary turbine, fire bottles, braking parachute, antennas (asked for before stage 3)

### 3. The motions – XL
- [x] Landing gear: folding worked out from the bays, struts, actuators, locks, doors; clearance through the whole travel
- [x] Flaps, slats, ailerons, rudders, stabilisers with their actuators; stick and pedals follow
- [x] Touch-down, wheel brakes, air brake, nose wheel steering
- [x] Nozzles, canopy, intake doors

### 4. Assemble – M
- [x] 46 steps with order, tool choices and reasons, for example torque on the wheel nut, engine on its mounts
- [x] Dismantling, consequences of a forgotten part

### 5. Drawings – L
- [x] Kinematic and hydraulic diagram; general view in three projections; engine section; main leg; nose leg;
      wing with flap and actuator – with notes, tolerances and parts lists

### 6. Theory and quiz – XL
- [x] Flight: lift; drag and the polar; stall; stability and centre of gravity; controls; turn and load factor;
      take-off; landing; vortices of the leading-edge extension; swept wing and Mach number; shock waves
- [x] Engine: how a jet pushes; the gas cycle; compressor; surge; combustion; turbine and its cooling; bypass;
      afterburner; nozzle; supersonic intake
- [x] Systems: hydraulics; landing gear strut
- [x] Quiz with explanations
- [x] **Pull request**: all four tabs complete, both languages, offline, checked for collisions

### 7. Forces – M
- [x] Take-off, climb, turn, landing: arrows on the jet, values and checks

### 8. FEM – XL
- [x] Wing spar, wing attachment lug, stabiliser shaft, main leg, torque link, wheel axle, actuator rod, fan blade,
      compressor disc, turbine disc, engine mount, accessory gear tooth
- [x] Each checked against a known solution, with a convergence study

### 9. Heat – XL
- [ ] Brakes after landing and a rejected take-off; turbine blade with cooling; combustion chamber wall;
      afterburner and nozzle; skin against Mach number; oil cooled by fuel

### 10. Air flow – L
- [ ] The bike's solver on the jet with flaps and gear down, 200–350 km/h, at more than one angle of attack
- [ ] The solver holds only for slow, incompressible air: near and above the speed of sound the app shows the exact
      relations for shock waves in the theory, not a calculated picture
- [ ] The panel has no angle of attack: use its views, or ask the owner for a change in `src/core/types.ts`
- [ ] Lift is compared with a known case before it is shown

### 11. Final pass – M
- [ ] Opening time, frame rate and memory against the superbike; every text read in both languages; offline
- [ ] Collisions in all motions, in assembly and exploded view

## The engines

`cycle.ts` works out the gas, `engineShapes.ts` has the shapes (blade rows, turned rings, gears), `engine.ts` the engine
made of them, `motion.ts` the taxiing. It is a representative engine of the class: no drawing of a real one was followed.

| Figure | Value | Where from |
|---|---|---|
| Stages: fan, compressor, high- and low-pressure turbine | 4, 9, 1, 1 | published [1] |
| Length; inlet; largest diameter | 4229, 730, 1040 mm | published [1]; the model has 4.19 m, 729 mm |
| Air; bypass ratio; overall pressure ratio | 75.5 kg/s; 0.49; 21 | published [1] |
| Gas before the turbine | 1680 K | published [1] |
| Thrust without / with afterburner | 50.0 / 81.3 kN | published [1]; calculated 50 / 79 kN |
| Fuel for the thrust | 75 / 188 kg/(kN·h) | published [1]; calculated 81 / 189 |
| Fan pressure ratio | 3.3 | calculated: both streams reach the mixer at equal pressure |
| Temperatures, pressures, power of the spools, throat | see `cycle.ts` | calculated |
| Efficiencies, pressure losses, 13% cooling air, 2050 K in the afterburner | constants in `cycle.ts` | assumed |
| Full speed of the spools | 11,200 and 15,500 min⁻¹ | assumed; an engine of similar size has 13,270 and 16,810 [2] |
| Slope of the axis, 4° down and 1.5° inwards | `TILT` | assumed; needed to pass below the wheel bay |
| Numbers of blades and teeth, blade shapes, bearings | `engine.ts` | assumed; fewer blades than a real engine, for the weight |

Sources: [1] Wikipedia, "Klimov RD-33", specifications; [2] a training presentation on the GE F404 family (Scribd). They are
named here only, never in the app. Both were read in December 2026; neither is a maker's data sheet.

- **Built, not imported.** The ready-made engines under a free licence are airliner turbofans of 235,000 to 3.5 million
  triangles, without an afterburner or shafts that turn apart: heavier than the whole jet and too wide for its bay.
- **Part thrust.** The turbine inlets stay choked, a compressor's work grows with the square of its speed, the throat stays
  fixed. Idle is taken as 70% of full speed. Below it the readouts show that the engine is only being started.
- **One simplification in the motion.** The spools are not joined, so their ratio changes with the thrust. The kinematics
  know only fixed ratios: the model turns them at the ratio of full thrust, and the readout gives the calculated speed.
- **Areas.** `ANNULI` holds the flow areas; a test works out the Mach number in each from the cycle.
- **Airframe.** `compress-jet.mjs` takes out what stood in the way: the painted fan and turbine discs, the wall at the end of
  the intakes, the bulkhead and a sheet in the engine bay.
- **Clearance.** `scripts/collision-audit.ts` finds no crossing between a part of the engines and any other part, at rest and
  with the spools turned. Its `floating()` reports false gaps for blades whose roots are sunk in a casing; the test of the
  engine checks those itself.

### The engine alone (`src/mechanisms/jet-engine/`)

The button "Engine" in the Model tab opens a second, detailed model of the same engine; "Aircraft" leads back. It is a
`Mechanism` of its own that is not in the catalogue: `closer` in `src/core/types.ts` names it, and `createModelTab` in
`src/tabs/model.ts` keeps one of the two 3D scenes alive at a time. Its pack is downloaded when the button is first pressed.

| File | What it holds |
|---|---|
| `shapes.ts` | fine shapes: blades with a wing's section, walls with real holes, half rings, bolts, pipes |
| `pieces.ts` | most of the 99 parts' shapes; gas path, teeth and bearings come from `fighter-jet/engine.ts` |
| `outside.ts` | what gives a real engine its look: inlet frame, ribs, regulators, pipes, side mounts, flame holder |
| `wiring.ts` | the electrical system: looms of separate wires, plugs, clips, boxes, sensors, valves |
| `nozzle.ts`, `vanes.ts` | what moves: the nozzle's plates and links, the variable vanes and their rings (instanced meshes) |
| `build.ts`, `layout.ts`, `parts.ts`, `motion.ts` | bodies, places in the exploded view, texts and figures, the two motions |

- **After photographs** of engines of this class in museums, looked at and not copied into the app: the fixed nose cone on
  four struts, the ribbed casings, the regulators with their bundles of pipes, the white insulated pipe, the pins at the
  sides, the blued shroud and plates of the nozzle, the star-shaped flame holder with its forked arms. No maker's name,
  sign or number is shown.
- **Electrics.** Every plug has a wire and every wire ends in a plug, a sensor or a bundle. Orange sleeves: power and wires
  in hot places; blue: signals. The control unit has the right loom, the monitoring unit the left one, and a loom under the
  fan casing joins them. Their layout is a typical one, not that of a real engine. The switch "Electrics" shows or hides it.
- **Weight.** 1.36 MB to download, about 502,000 triangles in 265 meshes (the superbike: about 1,035,000 in 472); the jet's scene is released while it is shown.
- **Calculated.** The nozzle's throat follows the cycle (dry and with the afterburner); the links keep their length at every
  opening. Temperature and pressure after each stage: the cycle's end points, with the heating shared equally (assumed).
- **Assumed.** Everything outside the published figures above: numbers of vanes, nozzles, ribs, pipes, probes, holes and bolts, the bearing
  in front of the fan, the roots of the blades, the shapes and
  places of the accessories and pipes, the 28° of the variable vanes, the nozzle's exit widths.
- **Contacts.** The collision audit lists only parts that are joined: flanges, bolts through them, pipes in their unions,
  pins in their eyes. Checked at rest, with the spools turned, and with the nozzle and the vanes at several positions.
- **Sections** cap single meshes only, so the instanced plates and vanes are drawn from both sides instead.

After a change: `node scripts/bake-model.mjs jet-engine`, and `fighter-jet` too if `engine.ts`, `engineShapes.ts` or
`engineLooks.ts` changed.

## The aircraft's electrics

33 parts and the frames that carry them, seen with the skin see-through or off. The switch "Electrics" shows or hides them;
the frames stay, since they belong to the airframe.

| File | What it holds |
|---|---|
| `airframe.ts` | frames, ribs, spars, beams and shelves, worked out from cuts through the skin (`cut`, `reach` in `glb.ts`) |
| `wires.ts` | what the wiring is made of: ways, wires, looms, plugs, clips, boxes |
| `wiring.ts` | the shapes: boxes, radar, main looms, feeders, wiring of the nose, cockpit, wings, tail and gear |
| `electrics.ts` | names, texts, figures, places in the exploded view |

- **The way of the current.** Generators on the gearboxes → generator control → main panel → transformer-rectifiers and
  batteries → two main looms, one on each side → nose, cockpit, wings, tail, gear. Orange: power; blue: signals.
- **Assumed.** Which boxes there are, their sizes and places, the ways of the looms, frames, ribs and spars: a typical
  layout, not that of a real aircraft. Voltages are the usual ones for aircraft. Wires are drawn about three times thicker
  than real ones, so that they can be seen on a phone.
- **Weight.** 2.52 MB to download, about 260,000 triangles in 271 meshes; before the wiring 196,500 in 142. Tubes have
  rings only where they bend (`stations`).
- **Contacts.** The collision audit lists only parts that are joined: clips on frames, feet on shelves, plugs in their
  sockets, branches in their looms, the grommets where the wires go up into the fins, frames that meet their shelf.

After a change to `engineLooks.ts` or `jet-engine/wiring.ts` bake both packs, one after the other.

## Fuel, hydraulics, air and what stands on the skin

35 parts. The switches "Fuel", "Hydraulics" and "Air" show or hide the three systems; antennas, probes and beacons go with
the skin.

| File | What it holds |
|---|---|
| `lines.ts` | tanks that follow the skin (`tank`, `strap`), pipes with nuts and stands (`line`), bottles, turned bodies |
| `fuel.ts` | three tanks across the body, two beside the nose gear's bay, three cells in each wing, pipes, fire valves, filling mouth |
| `hydraulics.ts` | two circuits: reservoir, pump pipes, filters, mains, accumulators, pipes to wings, tail and gear |
| `air.ts` | hot air duct, cooling unit, cold air, oxygen, auxiliary turbine with the starters' pipes, fire bottles |
| `outside.ts` | antennas, air probes, beacons, box of the braking parachute |
| `systems.ts` | names, texts, figures, places in the exploded view, lists for the switches |

- **Colours.** Yellow: fuel. Red pipe: oil under pressure; bare steel: oil on its way back. White: hot air in its insulation;
  light blue: cooled air. Green-blue: oxygen. Red spheres: extinguishing gas.
- **What carries them.** `KEEL` (two beams along the belly with cross members) under the tanks and the machines between the
  engines, `DECK` (a shelf on each side of the nose gear's bay), both part of `frames`. Pipes hang on frames and beams.
- **Assumed.** Which parts there are, their sizes, places and ways: a typical layout, not that of a real aircraft. 21 MPa is
  the usual pressure of this class. The sizes shown in the texts are measured on this model.
- **Left out.** Cylinders of the canopy. The pipes to the gear go on in `gear.ts`. Pumps, valves and the auxiliary turbine have no wires of their own yet.
- **Contacts.** The collision audit lists only parts that are joined: nuts on their faces, stands on frames and beams, straps,
  pins of the wing cells in the ribs, grommets where the pipes go up into the fins.
- **Weight.** 2.67 MB to download (2.52 before), about 303,000 triangles in 404 meshes (260,000 in 271 before): 42,000 are these
  systems. Tanks are lofts of a few hundred triangles; pipes have rings only where they bend.

## The cockpit

- **Why it was poor.** The first light version allowed a shift of 24 to 40 mm there against 3 to 5 mm on the skin: round
  instruments turned into triangles, most switches were gone, the headrest was dented. The sight's two glass plates were
  taken for dark plastic.
- **Now.** 3 mm in the whole cockpit, pictures of 1024 pixels for the panel and the seat, clear glass in the sight. Screws
  and pins shorter than 10 mm (16 mm in the sight) are left out: they were an eighth of its triangles and nobody sees them.
- **To see it.** The switch "Canopy" takes off the canopy and the windscreen; their glass is thinner to the eye (13 % instead
  of 24 % of its own colour).
- **Built by us** (`cockpit.ts`): cushions and a harness with four straps and a round buckle, part of the seat; two pedals on
  an axle, part of the cockpit. Their shapes and sizes are assumed.
- **Cover behind the seat** (`deck.ts`): the source has a smooth sheet with dots painted on. Ours has 14 mm holes over a dark
  tray, raised frames, beads, quarter-turn fasteners, two handles, a rubber seal and a bulkhead below its front edge. It
  follows the outline of the old sheet. The holes, the fasteners and what lies below are assumed.
- **Weight.** 2.98 MB to download (2.67 before the cockpit), about 333,000 triangles in 417 meshes (303,000 in 404 before).

### The cockpit alone (`src/mechanisms/jet-cockpit/`)

The button "Cockpit" in the Model tab opens it, "Aircraft" leads back, as with the engine; `closer` is a list for that reason.

| File | What it holds |
|---|---|
| `glb.ts` | the pieces from `jet-cockpit.glb`, which `compress-jet.mjs` writes along with the jet: the same bodies, simplified less |
| `parts.ts` | 18 parts; cushions, harness, pedals and the cover come from `fighter-jet/cockpit.ts` and `deck.ts` |
| `section.ts` | bulkheads that close the piece of the nose where it is cut out of the jet |
| `motion.ts` | the canopy opens; stick and pedals move |

- **No speed.** `maxInputRpm: 0` makes the Model tab leave out the speed panel.
- **Cut.** `SECTION` in `section.ts` and in the script must agree; a test compares them. The bulkheads and their ribs exist only
  for this view: the jet has nothing there.
- **Assumed.** The canopy lifts 15 mm and swings back by 38°; the stick moves 10° and 8°, the pedals 12°.
- **Weight.** 1.38 MB, downloaded when the button is first pressed; about 92,000 triangles in 42 meshes.
- **Contacts.** The collision audit was read at rest and at several positions of both motions: what moves touches only what
  carries it. Parts of the source model that stand in one another (panel, consoles, seat rails) are as in the source.

After a change to the script, `cockpit.ts` or `deck.ts` bake `jet-cockpit` and `fighter-jet`; after one to `engineLooks.ts` also
`jet-engine`.

## The motions

`motion.ts` holds what happens when, `surfaces.ts` the hinges, angles, rods and what is built for them.

- **Seven buttons** besides "Taxiing". "Landing gear": up and down again. "Landing", "Intakes", "Nozzles" and "Open canopy": see below. "Controls": roll, pitch, yaw, one after another, with the stick and the pedals. "Flaps": flaps and slats out and
  in again.
- **Hinges** are taken from the source model: the flap's from the eye under the wing, the stabiliser's from the boss on the
  body. The aileron's and the rudder's are assumed at half the thickness of their front edges; the slat's is 250 mm below its
  rear edge, so that it goes 80 mm forwards while it turns.
- **Angles are assumed**, within what is usual for the class: ailerons ±20°, rudders ±20°, stabilisers 15° up and 8° down
  (±5° in roll), flaps 25°, slats 20°.
- **Cuts in the model** (`compress-jet.mjs`). The source has all surfaces drawn shut, touching or inside their neighbours. The
  aileron and the rudder are cut at the hinge: the strip in front stays on the wing or the fin, and a round nose built by us
  turns under it. Their edge is 4 mm thinner there, the seam 4 mm wide. The inner end of the flap, the root of the
  stabiliser and the lower edge of the rudder are cut back, the outer end of the slat square to the leading edge.
- **Servos.** Each rod follows the eye on its surface and slides in its cylinder; the cylinder itself stands still, because it
  would tilt by about 1° only. Between the servo and the stabiliser there is a lever on the shaft. The slats run on curved
  tracks over pinions on the common shaft. All of it is assumed.
- **Clearance.** Checked with the collision audit at several places of every travel: only joints touch – eyes, brackets with
  their bolts, tracks in their slots, rods through the rear wall of the wing.

### The landing gear (`gear.ts`)

The source shows the gear down only and its legs and bays cannot fold. Wheels, doors and lamps are still the source's; legs,
jacks, links and bays are built by us. **Everything below is worked out or assumed, not data of a real aircraft**, except the
size of the nose tyres.

- **Main leg.** It turns by 123° about one slanting shaft and goes forwards and inwards; the wheel ends up lying flat over the air duct.
  Shaft, angle and shortening were found by a search for the most room between leg, wheel, doors, duct and frames over the
  whole way: about 6 mm at the narrowest place. The strut is drawn in by 121 mm in the first 60 % of the way.
- **Nose leg.** It folds straight back by 91°. The wheels hang on a lever, which goes up by 9° on the way.
- **Jacks.** The main one pushes the leg up and grows longer, the nose one pulls and grows shorter. The main one is thin (40 mm),
  because the slot in the skin is 85 mm wide and the jack swings sideways in it.
- **Doors.** Three on each side, two in front. The one beside the leg first swings further out to let the leg pass, then all
  close. The strip under the jack hangs on the jack and goes up with it.
- **Up-locks.** A roller on each leg goes into a fork under the roof of the bay. The forks do not move: a latch is left out.
- **Changes to the source** (`compress-jet.mjs`): its legs and bays are left out; the nose tyres are narrowed to the published
  570 × 140 mm and moved nearer the leg; the nose doors are cut where they met in the middle; the strip under the jack is
  narrower and shorter; two edges of the big door are pressed in beside the rim of the air duct; the slot in front of the nose bay, where the
  source's jack went through, is closed.
- **Moved to make room:** tanks 1 and 2 are smaller, a fuel pipe and the hot air duct go round the bays, one frame is thinner.
- **Clearance.** Checked with the collision audit at 20 places of the way: only joints, hinges and the edges of the closed doors touch.

### Touch-down (`landing.ts`, `brakes.ts`)

One run of 16 s: a short lift-off, the way down, main wheels, nose wheels, brakes, a turn to each side, back to rest. The jet moves
as one group (`rigs`), the flaps and slats as groups of their own on top of it; the runway stays where it is.

- **The place of the jet** follows from the wheels: the main ones stand at one spot, the pitch angle turns the jet about them,
  and the lever of the nose leg goes up as far as the runway pushes it.
- **Assumed:** 12.5 t at landing, 235 km/h, sinking at 1.8 m/s, 90 % of the weight on the main legs, nose up 7°, wheels
  steered by 30°, the wing letting go of the jet within 0.9 s after touch-down.
- **Calculated:** the travel of a main strut from its gas (exponent 1.1, it carries the standing jet) and its oil (force
  with the square of the speed, much more on the way out): 117 mm in all, at most 95 kN. It is shown at half speed. The brakes
  and the air have to take ½mv² = 27 MJ. The nose's dip while braking is drawn, not calculated.
- **Air brakes.** Four plates of 500 × 223 mm, two above and two below, between the engines beside the parachute's box. They are cut
  out of the source's skin by `compress-jet.mjs`, which gives them a back side and edges; ribs, hinges, jacks and wells are
  ours. Place, size and the 50° are assumed.
- **Clearance.** Checked with the collision audit at six moments: only joints and the seams of the plates touch.

### Intakes, nozzles, canopy (`intake.ts`, `nozzles.ts`)

- **Two ways for the air.** On the ground the door in the mouth of the intake is shut against stones and the engine breathes
  through five louvres on top; in flight it is the other way round. The jet at rest stands on the ground, so its louvres are
  open. "Landing" and "Landing gear" move both, too.
- **The door** is the source's own plate; behind it the source has a real duct. It turns by 24° about the slanting line of its upper edge.
  At that angle it just clears the round corners of the duct; for it the script makes the plate 24–44 mm narrower.
- **The louvres.** The source has them twice, shut and open one under the other. The script leaves the open ones out and makes
  the shut ones into plates. They open by 13° (assumed). Shafts, levers, links, one jack on each side and the box under them are ours; the
  way from the box down to the duct is left out.
- **The nozzles** stand wide open at rest, as the source draws them. They are drawn in until their opening is as much smaller
  as the throat in the gas cycle without the afterburner (calculated). Every point only comes nearer to the axis, so the plates slide over each
  other without crossing; the links and jacks are in the engine shown alone.
- **The canopy** moves as in the cockpit shown alone: 15 mm up, then 38° back.
- **Clearance.** Checked with the collision audit: only seams, shafts and seals touch.

## The assembly game (`assembly.ts`)

- **From the skeleton.** Frames, cockpit tub, bays, air ducts, the right engine, pipes, cables and boxes stand ready; everything else is
  put on: what goes inside, the skin, the moving surfaces, the landing gear, the cockpit. `makeParts` marks every part without a step `fixed`.
- **Order.** It follows from what covers what in this model. In a factory the skin is riveted before the engines go in; here
  it comes later so that the inside can be seen, and the game says so.
- **Questions.** Asked for the right one of a pair only. The answers are general practice in aircraft maintenance, without
  torques or pressures: those belong to a real aircraft's manual.
- **Forgotten parts.** The radar (centre of gravity moves back) and the braking parachute (longer landing run). Once the
  fuselage is on, they can no longer go in.
- **Ways in** (`WAY`). Checked at 30 places of each way against everything that may be there already: a part touches its own seat and
  what it slides along. The exception are closed shells – fuselage, wings, fins, the left engine's casing – which cannot get
  over the ribs, pipes or rotor inside them in one piece; there the move is only a picture of putting them on.

## The drawings (`drawing.ts`, `drawings/`)

Six A3 sheets, `EL-FJ-000` to `005`: drives and hydraulics, general view, engine section, main leg, nose leg, wing.

- **Views.** The 3D model drawn in ink at rest (gear down, flaps up). Whatever moves is drawn over them from the same functions that
  move the model: the leg's way up, the nose axle's way back, the flap lowered.
- **Engine section.** The cutting plane holds the engine's own slanting axis, so it is oblique to the jet (`CUT`). Beige is cut
  material and also the inner side of open shells, such as the fairing round the nozzle.
- **Figures.** Speeds follow from the teeth, strokes from hinges and eyes, temperature and pressure from `cycle.ts`, the strut's force from
  `landing.ts`. Angles, masses, pressures and requirements are assumed, usual for the class. The flap's outline in the section
  was measured on the model (`FLAP_LINE`): measure it again if the skin is cut differently.
- **Hydraulics.** The diagram has the nose leg on the right circuit. In the 3D model its return pipe goes to the left one.
- **Shared.** `sheet.ts` makes an assembly sheet from views, items and requirements; a row is a part of the model or a piece described on the sheet.

## The notebook (`theory.ts`, `notebook/`, `quiz.ts`)

24 pages: 12 on flight, 10 on the engine, hydraulics and the landing gear strut. 20 questions with explanations.

| File | What it holds |
|---|---|
| `aero.ts`, `gas.ts`, `oil.ts` | the physics; no number on a page is typed by hand if it can be worked out there |
| `flight.ts`, `engine.ts` | the pages: texts, formula, notes |
| `flightFigs.ts`, `forcesFig.ts`, `engineFigs.ts`, `kit.ts` | the moving figures; nine show the 3D model, the others are drawn |
| `page.ts` | a page's form, the decimal comma in Bulgarian, the numbers of the figures |

- **Calculated.** Drag and its least value, slowest speeds, turns, take-off and landing runs (step by step), who takes the energy
  after touch-down, shocks and what the ramps save, throat and speed of the jet, the pull on a turbine blade, the use of the jet.
- **Assumed**, usual for the class: how the lift grows with the angle (Polhamus' formula with rounded factors), the stall at 26°
  and at 16° without the vortices, 0.3 more lift from flaps and slats, the margin of 5% of the chord, the inertia, the limit n = 9, the drag with
  the gear down, the parachute (c·S = 9 m²), friction of the tyres 0.025 and 0.3, the surge line 25% above the working line, metal at 980 °C and
  melting at 1300 °C, a blade of 100 g, ramps of 7° + 8° at M 2, a 60 mm piston at 21 MPa.
- **Drawn, not calculated:** the air round the wing, how the lift falls after the stall, the path of the vortices, the flame.
- **Measured on the model:** span, sweep of 42°, the servo's rod, radii of the blades.
- **On a phone** the box of a formula holds about 28 characters in a line; a longer one is broken with `<br>`. Texts are made once
  for both languages, so numbers in them come from `n` or `toFixed`, never from `fmt`, which follows the language of the moment.

## The forces (`forces.ts`)

Four situations, one at a time: take-off run, climb, level turn, run after touch-down. Seven inputs; the engines' speed comes from
the model's slider. The physics is the notebook's (`physics.ts`, `notebook/aero.ts`).

- **Calculated.** Wheel loads from the moments about the main wheels; the steepest climb at a steady speed; bank, radius and drag of the turn;
  deceleration by air, parachute and wheels. A test adds up the arrows of each situation: they cancel.
- **Assumed.** Thrust as on the bench less 8% for the intakes, at any speed; centre of gravity 431 mm ahead of the main axle and 1.9 m
  above the runway, at landing 335 mm ahead (the legs' 90% of `landing.ts`); lift while rolling acts at the centre of gravity;
  0.7 grip of a braked tyre; idle thrust at landing left out.
- **Simplified.** In the air the stabilisers balance the moments and are not shown. In the turn the thrust lies along the path. The
  friction of the rolling wheels (about 3 kN) is given as a value, not as an arrow.
- **The model stands level** with its wheels down, since the panel shows it at rest: in the air the arrows are drawn in the jet's own axes, so
  the weight leans, and the landing gear fades.
- **Places of the arrows.** The drag is drawn above the back, clear of the others, though it is worked out at the height of the centre of gravity.

## The strength (`stress.ts`, `stress*.ts`)

Twelve parts, one at a time, in plane stress with the bike's solver (`superbike/fea.ts`, `feaBodies.ts`). Every part but the gear tooth
is a free body: the forces of its supports are worked out too, and nothing holds it. `stressKit.ts` has the tools, `stressWing.ts`,
`stressGear.ts` and `stressEngine.ts` the parts, `stressStudy.ts` the peaks on four meshes (a test works them out again).

| Part | Checked against | Difference |
|---|---|---|
| Main spar, stabiliser shaft, strut and barrel of the leg, wheel axle | beam theory | 1–4% |
| Torque link | I-beam | 1% |
| Wing lug | published factor 2.75·(Ro/Ri − 1)^−0.675 for a close-fitting pin | 9% |
| Actuator rod | F/A | 0.1% |
| Fan blade | ρω²·∫A·r dr / A | 0.1% |
| Compressor and turbine disc | exact solution for a turning disc of changing thickness (itself tested on a flat disc) | 1–3% |
| Engine mount's collar | thin ring, three redundants | 5% |
| Gear tooth | ISO 6336, YF·YS | under 1% |

- **Published.** The lug's factor: Kathiresan, Hsu and Brussat, *Advanced Life Analysis Methods*, vol. II, US Air Force, 1984 (DTIC ADA150420).
- **Calculated.** Lift outside the body for an elliptical spread over the span; the push of the runway from the strut's travel at the chosen sinking
  speed (`touchDown` in `landing.ts`); the forces in the leg, links and jack from their places in the 3D model; speeds and power from the cycle.
- **Assumed.** The main spar takes 40% of the bending; a wing with its fuel has 500 kg; a stabiliser carries 2% of weight × load factor; the sections
  of spar, lug and shaft; bores and walls of the leg and axle; the metals; two fifths of a turbine blade are channels; an engine of 1050 kg, 55% of
  it on the front collar; a generator of 40 kW and five times its torque in a short circuit. Safety asked for: 1.5, of turning discs 1.2.
- **Left out.** Heat stresses (stage 9), the sweep of the wing, the twist of the blade, fatigue, buckling of the skin. The bending of the blade by the
  air is added by hand.
- **Not in the 3D model.** Spar and lug lie under the skin, and the shaft is drawn as a thin rod: the colours are on the skin over them. The
  drawn torque links had no plate between their bars and would have folded sideways: both links got one.
- **On the phone.** Nothing is worked out before the panel is opened; then the chosen part at once, the others a few milliseconds at a time.

## Risks

| Risk | What we do |
|---|---|
| The gear does not fit its bays when folded: the source shows it down only | Worked out first in stage 3; the bays or links are corrected, and any change from the real aircraft is written down |
| Engines add too many triangles | Blades of 8 to 24 triangles; the left engine holds only what can be seen of it |
| Exact engine data is not public | A representative engine of the class, with assumptions marked |
| Other sessions change shared code | Newest main merged before each stage |
