# Superbike – motions (`motion.ts`)

Buttons in the Model tab's VIEW panel. Each is a `MotionDef`; at `t = 0` everything goes back to rest.

Rigs:
- `chassis`: frame, engine, cylinders, shifter, radiator, exhaust, shock, fork, rearsets, tank, seat, tail, nose,
  screen, sideL, sideR, belly (`CHASSIS`), with the bodies crank, idler, main, cs.
- `arm`: swingarm, brakeR, sprocketCover, chainGuard, chainFin, with the body wheelR (and so its sprocket and chain).
- `front`: brakeF, fender, with the body wheelF.

Not every motion uses every rig (the gear change has none: it only moves things inside parts).

| id | Button | What happens |
|---|---|---|
| `start` | Starting | `starting.ts`, 18 s in four stages (`startAt`): the battery feeds the starter; the starter turns the clutch basket and the crankshaft (`CRANKING`, 300 min⁻¹); the first sparks; the engine runs by itself (`IDLING`), the starter stands (freewheel) and the generator charges. Every part but `STARTS` becomes a faint shape (`SHAPES`), the gearbox's output side is taken away (`AWAY`). The current runs as beads along the real cables (`beads.ts`, shared with page 24). In neutral: the wheels stand, `shift.engine` gives the readouts and the dash their engine speed. The camera goes along (`viewAt`): gears on the right, generator on the left. |
| `bump` | Bump | A hump of road runs back under the front tyre, then the rear one. The fork slides in along the steering axis, the swingarm swings, the shock compresses (`frontTravel`, `wheelTravel`, `shockTravel`). The hump is 44 mm high: at 48 mm the mudguard would touch the nose’s air duct. |
| `brake` | Braking | `brakeAt(t) → { pads, load, pace }`: pads grip the discs, the bike slows and dives onto the front wheel (`DIVE`), the brake light comes on, the caption gives front and rear forces. The rear pedal goes down (`setPedal`) and the pushrod goes into the master cylinder (`setMasterRod`). |
| `shift` | Gears | Sequence `SHIFT_SEQ` 6 → 1 → N → … → 6; each gear held 1.1 s, change 0.5 s. The drum turns (`drumAt`), forks slide the dog rings, the dash follows (`gearAt`). The gear lever goes toe-down for a lower gear and toe-up for a higher one, ±0.2 rad (`leverAt`), and the rod turns the shift arm (`setGearLever`). The engine, fairings and sprocket cover are hidden. `rates()` gives the output shaft and wheel speed in the current gear. |
| `steer` | Steering | Fork, front wheel and bars turn about the raked axis; rake and trail drawn on the road. |

The Suspension section has a motion of its own (`suspensionTool.ts`, not a button in VIEW): the bike rides over the hump
of `suspension.ts` on the calculated travel, ten times slower than in life, the rear wheel `REAR_LATER` after the front.
In `bump`, `brake` and `steer` the four leads of the wiring that end on moving parts bend after them (`setHarness`,
see [superbike-wiring.md](superbike-wiring.md)); in `shift` the wiring is hidden with the engine's cases.

`poseAt(t, rides)` gives the heights of the body and the wheel at each axle and `poseBike` (shared with `brake`) puts the
rigs there. Over the last 0.15 s of the ride what still swings is laid to rest, so that the loop closes.

Body poses use scene units in the mechanism's frame; moving parts inside a part are found by name
(`getObjectByName`) and set by the `set…` functions of their modules.
