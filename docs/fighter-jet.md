# Fighter jet – roadmap (planned: `src/mechanisms/fighter-jet/`)

The second complex model: a twin-engine jet with everything the [superbike](superbike.md) has. Nothing of it is in the
app yet. Tick a box in the commit that finishes it; when a stage is done, move its facts to the notes below the roadmap.

## Rules for this model

- Name in the app: „Изтребител“ / “Fighter jet”. No maker's name, type number, insignia or side number anywhere.
- No weapons: missiles, pylons and gun are left out. The subject is flight, the engine and the mechanisms.
- **Weight first.** Limits: 4 MB to open the model (the superbike's pack: 4.7 MB), 200,000 triangles with the engines,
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
| Cockpit: seat, panel, sight, canopy | Canopy mechanism, stick and pedals linked to the surfaces |
| Intakes, nozzles | Spars and ribs, tanks, accessory gearbox |

Left and right sit in one mesh but are separate bodies, so they can be cut apart.

## What the superbike has → what the jet gets

| Superbike | Fighter jet |
|---|---|
| Drive: crank → gearbox → chain → wheel | Low- and high-pressure spools, accessory gearbox, for both engines |
| Slider: road speed; readouts rpm, speed, gear | Slider: throttle; readouts spool speeds, thrust, turbine temperature |
| 37 parts with descriptions | About 40 parts |
| Fairings / covers off | Skin off, engine covers off |
| Section, exploded view, labels, cinematic, 10 colours | The same; section along one engine; neutral colours |
| Motion: bump | Touch-down: the legs take the load |
| Motion: braking | Wheel brakes, air brake |
| Motion: gear change | Landing gear up and down, with doors and locks |
| Motion: steering | Controls: stabilisers, ailerons, rudders, flaps; nose wheel |
| – | Nozzles opening for afterburner; canopy; intake doors |
| Forces: accelerating, drive, braking, cornering | Take-off, climb, turn with load factor, landing |
| FEM: 12 parts | 12 parts (stage 8) |
| Heat: 6 cases | 6 cases (stage 9) |
| CFD: 50–300 km/h | Air round the jet at take-off and landing speeds (stage 10) |
| Assembly: 36 steps, tools, stars | About 40 steps |
| 6 drawings | 6 drawings (stage 5) |
| Theory: 23 pages, quiz of 11 | 23 pages, quiz of 12 or more (stage 6) |
| Loading tips, cover, preview, credit, offline | The same |

## Stages

Stages 1–6 give a complete model with four tabs: the first pull request. Stages 7–10 do not depend on one another; each
can be a pull request of its own. Size: S, M, L, XL against one another.

### 1. The jet in the app – M
- [x] Light GLB from a script in the repository, insignia painted out, shading of the fins evened out
- [x] `glb.ts`: frame (x forward, y up, z right), scale, cut into parts, left and right apart
- [x] Pack, performance budget, credit, preview, cover, card; registered only on the branch until stage 6
- [x] Skin off, colours, section, exploded view, labels
- [x] A first general view, theory page, quiz and assembly order, so that all four tabs open
- [ ] Pictures of the new look approved by the owner

### 2. The engines – XL
- [ ] Data of the class with sources; the gas cycle worked out station by station (`cycle.ts`) and tested
- [ ] Fan, compressor, combustion chamber, two turbines, afterburner, mixer, variable nozzle, bearings, casings
- [ ] One engine built, the other a copy; blades instanced; fits the skin with clearance
- [ ] Two spools and the accessory gearbox in the kinematics; readouts from the cycle

### 3. The motions – XL
- [ ] Landing gear: folding worked out from the bays, struts, actuators, locks, doors; clearance through the whole travel
- [ ] Flaps, ailerons, rudders, stabilisers with their actuators; stick and pedals follow
- [ ] Touch-down, wheel brakes, air brake, nose wheel steering
- [ ] Nozzles, canopy, intake doors

### 4. Assemble – M
- [ ] About 40 steps with order, tool choices and reasons, for example torque on the wheel nut, engine on its mounts
- [ ] Dismantling, consequences of a forgotten part

### 5. Drawings – L
- [ ] Kinematic and hydraulic diagram; general view in three projections; engine section; main leg; nose leg;
      wing with flap and actuator – with notes, tolerances and parts lists

### 6. Theory and quiz – XL
- [ ] Flight: lift; drag and the polar; stall; stability and centre of gravity; controls; turn and load factor;
      take-off; landing; vortices of the leading-edge extension; swept wing and Mach number; shock waves
- [ ] Engine: how a jet pushes; the gas cycle; compressor; surge; combustion; turbine and its cooling; bypass;
      afterburner; nozzle; supersonic intake
- [ ] Systems: hydraulics; landing gear strut
- [ ] Quiz with explanations
- [ ] **First pull request**: all four tabs, both languages, offline, checked for collisions

### 7. Forces – M
- [ ] Take-off, climb, turn, landing: arrows on the jet, values and checks

### 8. FEM – XL
- [ ] Wing spar, wing attachment lug, stabiliser shaft, main leg, torque link, wheel axle, actuator rod, fan blade,
      compressor disc, turbine disc, engine mount, accessory gear tooth
- [ ] Each checked against a known solution, with a convergence study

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

## Risks

| Risk | What we do |
|---|---|
| The gear does not fit its bays when folded: the source shows it down only | Worked out first in stage 3; the bays or links are corrected, and any change from the real aircraft is written down |
| Engines add too many triangles | Instanced blades, inner parts built only when the skin is off or cut |
| Exact engine data is not public | A representative engine of the class, with assumptions marked |
| Other sessions change shared code | Newest main merged before each stage |
