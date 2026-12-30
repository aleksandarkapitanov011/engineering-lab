# Superbike (`src/mechanisms/superbike/`)

A 90° V4 sports motorcycle. The engine drives the rear wheel through the primary drive (with an idler gear),
the clutch, 6th gear and the chain; the front wheel rolls with it. Featured on the home screen.

## Source model – `glb.ts`

- A detailed GLB under **CC BY 4.0** (author and source in `CREDIT`). The licence asks for the author's name in the app:
  it is under "Licences" at the bottom of the home screen, not on the model. Compressed to `public/models/superbike.glb` (~3 MB).
- **The app does not build the bike on the phone**: it downloads the finished parts, `public/models/superbike.pack`
  (~4.7 MB), behind the loading screen, then keeps them cached. After any change to the model's code run
  `node scripts/bake-model.mjs superbike`; a test fails until then. The GLB is loaded only when the pack cannot be had.
- `TO_SCENE` turns the file's frame (−z forward) into ours: **x forward, y up, z to the rider's right** (the chain is
  on the left, −z), rear axle at x = 0, ground at y = 0.
- **Scale `S = 0.15`** scene units per mm. Everything we add is built in mm and scaled by `S`.
- The model is cut into our parts by material and node (`mergedPart`, `bikePart`). Its geometry is **shared and
  cached** (`userData.keep = true`): **clone before changing it**.
- Clean-ups in `glb.ts`: the old rear master cylinder, its boot, its outlet and the slivers left by the cut
  (`dropOldMasterBoot` + `dropSlivers`), the stock right exhaust tip (`dropRightTip`), the backs of the engine's
  side covers (`dropCoverBacks`), the room of the generator and the starter (`carveElectricRoom`), the front discs spread out (`spreadFrontDiscs`).
- No maker's name or logo anywhere.

## Main dimensions – `params.ts` (mm)

| Item | Value |
|---|---|
| Sprockets | Z_F = 15, Z_R = 41, chain 520 (ISO 606) |
| Primary drive | 31 / 56 through an idler |
| Gears 1–6 | 14/38, 17/36, 19/33, 21/32, 22/30, 26/30 (`gearbox.ts`, `GEARS`) |
| Rear axle `RW` | (0, 357.5) |
| Front axle `FW` | (1445, 319.8) – wheelbase 1445 |
| Output shaft `CS` | (652, 448) |
| Crankshaft `CRANK` | (830, 480) |
| Swingarm pivot `PIVOT` | (586, 442) (`swingarm.ts`) |
| Steering | rake 24.5°, fork offset 30, `TRAIL` computed |
| Tyres | rear 336 / front 300; rolling radii 361.5 / 314.5 |

## Kinematics – `index.ts`

Bodies `crank`, `idler`, `main`, `cs`, `wheelR`, `wheelF`. Links: crank → idler → main (external), main → cs (6th),
cs → wheelR (internal, 15/41), wheelR → wheelF (internal, ratio of rolling radii). The animation runs ×30
slower, with a switch to real speed. `shift` in `params.ts` carries the current gear for the dash and readouts.

## Parts – `parts.ts` (40)

frame, engine, crankshaft, generator, pistons, cylinders, valvetrain, idler, clutch, starter, mainshaft, countershaft, shifter,
sprocketF, radiator, exhaust, swingarm, shock, wheelR, brakeR, sprocketR, chain, sprocketCover, chainGuard,
chainFin, fork, wheelF, brakeF, fender, bars, rearsets, wiring, tank, seat, tail, nose, screen, sideL, sideR, belly.

- Some parts carry extra built geometry: `frame` + `frameArms` + `gearSensorHarness`; `exhaust` + `sideSilencer`
  + `rearMaster`; `brakeR` = `rearCaliper` + `rearLineArm`; `rearsets` → `splitPedal` + `splitGearLever`.
- Toggles: fairings (`FAIRINGS`), tank and seat (the battery and part of the wiring are under them), chain covers (`CHAIN_COVERS`). Paint: the bodywork materials (`PAINT`), white by default, remembered.
- Forces panel (`forces.ts`, physics in `physics.ts`): accelerating in a gear, braking, cornering – arrows on the model.
- FEA panel (`stress.ts`, meshing and plots in `fea.ts`, solver `src/core/fem2d.ts`): plane-stress models of twelve
  parts, one shown at a time (parameter `part`); choosing another moves the camera to it. A field is 0 where nothing is
  worked out: those places are drawn as a loose grey grain, and the camera frames only the rest. Two are plates held by their bolts: the front disc carrier (braking torque in at the ten bobbins, held at the six hub bolts) and the rear sprocket with its
  real teeth (chain pull spread over five seats from the tight run back along the wrap, held at the six studs).
  Both are 7075-T6, solved for a unit load and scaled by the Forces view's loads. Each stiffness matrix is worked out
  once (K = L·D·Lᵀ), in small steps while the page is idle after the bike opens (`prepareStress`), so the panel opens
  with the results; another turn of the wheel (another tight seat) only needs a new load. The results of the
  convergence study are constants (`CONVERGENCE`) that a test works out again. Plots: von Mises contour in
  bands with an MPa scale, the deformed shape magnified, a teeth close-up and a four-mesh convergence study
  (Δ = the shown mesh against the finest). Peaks are read more than 4.5 / 3 mm from the loaded nodes (Saint-Venant).
  The geometry is shared with the 3D parts: `CARRIER` (brakes.ts), `rearSprocketOutline` / `REAR_SEATS` (chain.ts).
  - The other ten (`stressParts.ts`, `stressMore.ts`) are free bodies (`feaBodies.ts`): every force on the part is there, those of its
    supports too, in balance; three displacements at two nodes only keep it from drifting and carry nothing.
  - Con rod (`ROD_SHAPE`, Ti-6Al-4V): the piston's inertia at the top dead centre pulls, the gas pushes (100 bar at the
    peak torque, assumed, elsewhere in proportion to the torque). The corners at the eyes are rounded in the mesh, sharp in 3D.
  - Shock rocker (`ROCKER`, 2 × 5 mm 7075-T6): shock, tie rod and the pin on the swingarm. It is the weak part: in
    first gear it yields when the rear wheel load is about 1.9 times the steady one (parameter `bump`).
  - Swingarm (6082-T6) and fork tubes (outer 7075-T6, inner steel) are strips in the side view whose elements are as
    thick as the material across the bike in the hollow section, so they bend like the real box or tube; a plot sets them
    against σ = M·y / I. The walls are assumed (`WALL`), as are the places of the fork's bushes (`BUSH`); twist is left out.
  - Crankshaft (`CRANK_SHAPE`, nitrided steel): one throw in the plane of its pin, elements as thick as the round section
    or as the web is wide, one con rod's force at the dead centre, 3 mm fillets assumed. The pin's fillet agrees with
    IACS UR M53. At the peak torque the safety is about 1.2: below the 1.5 asked for, and the panel says so.
  - Front disc's ring (`ROTOR`): the pads drag, the ten bobbins push back round the disc only. No heat.
  - Front caliper (`CALIPER`): a cut along the radius, the bridges and solid ends taken together.
  - Top clamp (`topPlate`): seen from above, the legs' forces of the fork's analysis, held by the stem (Ø 26 assumed).
  - Handlebar (`BAR_SHAPE`, 75 kg of rider on two hands) and rear axle (in the plane of the largest force): tubes as
    strips against beam theory; bores (`BORE`) and wheel bearings (`WHEEL_BEARINGS`) assumed.
  - The colours sit on the vertices: a long part needs rings along it (axle, fork tubes), or its peak is not seen.
- CFD panel (`flow.ts`, drawn by `src/three/flowOverlay.ts`): the air round the bike with a tucked rider, 50–300 km/h.
  The flow is calculated offline (`node scripts/bake-flow.mjs`, 5–10 min on a graphics card with WebGPU; sources in
  `scripts/cfd/`) and shipped as `public/models/superbike.flow` (0.7 MB, loaded when the panel is first opened). It holds
  ratios (u/V, c_p), which hardly change with the speed, so the app scales them by ½ρV². Run the script again after a
  change to the outside of the bike or to the rider (`scripts/cfd/rider.ts`); `--pack` only packs the last result again.
  - Method: lattice Boltzmann D3Q19, regularised, Smagorinsky; 448 × 150 × 169 cells of 16 mm; moving road, turning
    wheels; walls slip with a little friction (the real boundary layer is thinner than a cell) and stick at sharp edges.
  - Drag: from the balance of momentum on a box round the bike (`balance.ts`), not from the forces on the wall cells,
    which this wall model does not give reliably (they add up to about twice as much). A cube gives c = 1.02 that way
    (known ≈ 1.05). The bike: c·A = 0.36 m², A = 0.53 m²; the rest of the app uses the usual 0.32 m² (`physics.ts`).
  - Simplified: solid radiator, mannequin rider, details below 16 mm lost, no side wind. No lift is shown: it was not
    checked against anything known.
- Heat panel (`heat.ts`): six cases, each in its own `heat*Case.ts` (settings, plots, checks). Shared: `heatPlots.ts` (axes),
  `heatSection.ts` (sections of bodies of revolution on `src/core/heat.ts`, their place on the map), `heatGas.ts` (one
  working cycle degree by degree: burning, Woschni's heat to the walls; about 103 bar and 2670 K, 25 % more work than the
  real engine's torque, as friction is not in it). A new case is one more file in the list of `heat.ts`.
- Heat, brake disc: a front disc through one stop or up to ten. `heatDisc.ts` works out a section of the ring
  (49 × 5 cells over half the thickness, implicit steps, about 10 ms a stop) and the exact stresses of a plain ring;
  `heatRing.ts` the stresses at the drilled holes by finite elements, on a sector with one hole of each row. The peak is
  read at least 3 mm from the cuts of the sector, where the mesh has slivers. Assumed: steel and pad properties
  (constant), 650 °C for the pads, Limpert's cooling formula; the heat into the carrier is left out.
- Heat, piston: a section with 1 mm cells; the wall behind the rings follows the load with a lag of 3 s. Assumed: oil jets,
  films, 330 °C for the crown, 250 °C for the first groove, 0.11 mm cold clearance.
- Heat, cylinder and valves: the wall feels the gas only while the piston is below and gets what the piston case gives off
  through rings and skirt; the two valves have 0.5 mm cells. The wall is asked for in the frame of the bike, the valves in
  that of the crank, at the crank angle shown. Assumed: seat, guide and water films, the head's temperature, 850 / 550 /
  200 °C for exhaust valve, intake valve and oil film. The roof of the chamber is only estimated.
- Heat, exhaust: `heatExhaust.ts` follows the gas along the pipes' own centre lines (`silencer.ts`) in 10 mm cells; the
  silencers are divided from the inside out too. The right silencer gets three cylinders, the left one, as the pipes are
  drawn. 760 °C for titanium is where exhaust alloys are tried in air (Kosaka, Fox, Faller, Ti-2007), pure titanium is
  held good to 600 °C there. Assumed: 1 mm walls, the packing, how much wind reaches each place, 870 °C for steel, 200 °C
  for the carbon's resin.
- Heat, radiators: the numbers of the theory page about cooling (`physicsMore.ts`); the water is one temperature in the
  engine and cools along its way in the cores. Assumed: heat into the water = the engine's work + 3 kW, 75 l/min at 10 000 min⁻¹.
- Heat, tyres: `heatTyre.ts`, a strip from bead to bead averaged over a turn, on a made-up lap of ten corners. Slip, the share
  of the heat that stays in the rubber, pressures and the grip curve are assumed: it is for comparing, not for exact degrees.
- Suspension over a hump (`suspension.ts`, no DOM or WebGL; the section and its motion: `suspensionTool.ts`): each wheel as a quarter of the
  bike – sprung mass, spring through `linkRatio`, compression and rebound damping by clicks, stops, unsprung mass, tyre
  that only pushes. Runge–Kutta, 0.2 ms steps. Hump 25 mm × 1.2 m at 50 km/h. Standard: 21 N/mm (both fork springs) and
  the notebook's 95 N/mm, sag 39 / 35 mm, 2.1 / 2.0 Hz.
  - Agreeing with the notebook (`SUSP`): the whole load of a wheel is sprung mass and the unsprung mass comes on top, so
    the tyre carries a little more than `wheelLoads` says.
  - The travel is what the model's parts have room for, not a real bike's 120–130 mm: 78 mm at the front, 70 at the rear.
    The model is drawn at 32 / 22 mm of it. Measured with the collision audit: the rear is clear from −22 to +48 mm, the
    front from −50 to +47 mm (at +48 the mudguard grazes the nose's air duct).
  - The verdicts (`faults`) compare the sag with the standard one (±10 mm), look how deep the wheel goes into the rubber
    (over 60 % of it) and at the damping ratios (rebound under 0.28 or over 0.8, compression under 0.11 or over 0.42).
    These borders are chosen by us from how the rides look, not taken from a source.
  - Assumed: front unsprung mass and tyre, damping, the rider's share per wheel (45 % front), length and hardness of the
    stops. Left out: pitching of the bike, friction in the seals, damping in the tyre.
- Drawings (`drawing.ts`, `drawings/`): kinematic diagram, general view 1:10, assembly drawings of the engine, the
  gearbox with the clutch, the rear suspension with the chain, and the front end – drawn in ink from the 3D model.
- Theory (`theory.ts`, `theoryMore.ts`, `theoryRide.ts`, `theoryCurrent.ts`, figures in `theoryFigs.ts` and `theoryFigs2.ts` – `theoryFigs5.ts`, numbers in
  `physics.ts`, `physicsMore.ts`, `physicsRide.ts`, `physicsCurrent.ts`): 24 pages – drive, V4 engine, gearbox and
  tractive force, steering geometry, braking, air drag, clutch, valve train, chain, suspension, leaning, brake
  hydraulics, ABS, gear change, piston forces, cooling, oil film, the circle of grip, countersteering,
  intake, exhaust wave, ball bearing, bolt preload, the current from the generator to the spark – and a quiz.

More: [superbike-parts.md](superbike-parts.md), [superbike-motions.md](superbike-motions.md),
[superbike-rear-brake-and-gear-lever.md](superbike-rear-brake-and-gear-lever.md).
