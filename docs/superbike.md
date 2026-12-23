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
  side covers (`dropCoverBacks`), the front discs spread out (`spreadFrontDiscs`).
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

## Parts – `parts.ts` (37)

frame, engine, crankshaft, pistons, cylinders, valvetrain, idler, clutch, mainshaft, countershaft, shifter,
sprocketF, radiator, exhaust, swingarm, shock, wheelR, brakeR, sprocketR, chain, sprocketCover, chainGuard,
chainFin, fork, wheelF, brakeF, fender, bars, rearsets, tank, seat, tail, nose, screen, sideL, sideR, belly.

- Some parts carry extra built geometry: `frame` + `frameArms` + `gearSensorHarness`; `exhaust` + `sideSilencer`
  + `rearMaster`; `brakeR` = `rearCaliper` + `rearLineArm`; `rearsets` → `splitPedal` + `splitGearLever`.
- Toggles: fairings (`FAIRINGS`), chain covers (`CHAIN_COVERS`). Paint: the bodywork materials (`PAINT`), white by default, remembered.
- Forces panel (`forces.ts`, physics in `physics.ts`): accelerating in a gear, braking, cornering – arrows on the model.
- FEA panel (`stress.ts`, meshing and plots in `fea.ts`, solver `src/core/fem2d.ts`): plane-stress models of the
  front disc carrier (braking torque in at the ten bobbins, held at the six hub bolts) and the rear sprocket with its
  real teeth (chain pull spread over five seats from the tight run back along the wrap, held at the six studs).
  Both are 7075-T6, solved once per unit load and scaled by the Forces view's loads. The sprocket mesh is graded
  (fine round the loaded teeth) and follows the wheel's turn (cached per tight seat). Plots: von Mises contour in
  bands with an MPa scale, the deformed shape magnified, a teeth close-up and a four-mesh convergence study
  (Δ = the shown mesh against the finest). Peaks are read more than 4.5 / 3 mm from the loaded nodes (Saint-Venant).
  The geometry is shared with the 3D parts: `CARRIER` (brakes.ts), `rearSprocketOutline` / `REAR_SEATS` (chain.ts).
- Drawings (`drawing.ts`, `drawings/`): kinematic diagram, general view 1:10, assembly drawings of the engine, the
  gearbox with the clutch, the rear suspension with the chain, and the front end – drawn in ink from the 3D model.
- Theory (`theory.ts`, `theoryMore.ts`, `theoryRide.ts`, figures in `theoryFigs.ts` and `theoryFigs2.ts` – `theoryFigs4.ts`, numbers in
  `physics.ts`, `physicsMore.ts`, `physicsRide.ts`): 23 pages – drive, V4 engine, gearbox and
  tractive force, steering geometry, braking, air drag, clutch, valve train, chain, suspension, leaning, brake
  hydraulics, ABS, gear change, piston forces, cooling, oil film, the circle of grip, countersteering,
  intake, exhaust wave, ball bearing, bolt preload – and a quiz.

More: [superbike-parts.md](superbike-parts.md), [superbike-motions.md](superbike-motions.md),
[superbike-rear-brake-and-gear-lever.md](superbike-rear-brake-and-gear-lever.md).
