# Superbike – wiring

Part `wiring`, built by `harness()` in `harness.ts`; the ways of the cables are data in `harnessRoutes.ts` (mm, bike
frame). Orange carries power, blue signals, black the return; white ties, dark clamps, black sleeves, brass connectors.
No makers' names. About 47 000 triangles in 15 meshes.

## What it joins

| Box | Where | Held by |
|---|---|---|
| Battery, fuse box (eight blade fuses) | Under the seat | A tray whose arms stand on the tail's rails; a rubber strap |
| Engine computer | Right side of the engine | A plate bolted to the frame's leg |
| Regulator, with cooling fins | Left side of the engine | The same plate, mirrored |
| Nose box | Behind the lamps | A crossbar between the two sides of the air duct |

- Rear loom: fuse box → engine computer; front loom: engine computer → nose box (`LOOMS`). Four cables run through each;
  the others leave on the way (`BRANCHES`): ignition coils, injectors, coolant temperature, fans, tail light, gear sensor.
  The cables lie in a round bundle (`SLOTS`); those that run furthest from the computer lie innermost.
- On their own (`SINGLES`): regulator → battery, battery → starter terminal, lamps, dash. The generator's three phases
  come out of the engine by three insulated posts and go to the regulator. From the starter's terminal a thinner lead
  (`STARTER_LEAD`) runs in to the stud on the motor (`electrics.ts`).
- The crank and gear sensors' short wires are part of the `frame` (`wiring.ts`), the brake-light wire of `rearBrake.ts`.

To see it: the buttons "Fairings" and "Tank and seat" make what covers it see-through, then hide it.

## Leads that bend – `setHarness(part, { steer, travel, arm })`

The two switch blocks turn with the bars, the front wheel sensor turns and rides with the fork, the rear one swings with
the swingarm. Each point of `LEADS` has its share of that motion: 1 at the moving end, 0 where the lead is fixed. The
meshes named `harness-flex:*` keep their rest positions and are bent again only when the pose changes.

## Checked

With `scripts/collision-audit.ts`: at rest, bump (0.8, 1.13, 3.75, 3.9 s), braking (1, 2.2, 3.9 s), steering (both locks
and between) and at the ends of the suspension's travel (both ends 48 mm in, 22 mm out): cables cross nothing. Intended contacts: plugs in their sockets, feet of the clamps, brackets and bolts on
what they are screwed to. No cable is closer than 11 mm to the exhaust. A pose must be reached from t = 0: the dash's place
is taken at the first frame of the steering.

Thin sheets are easy to miss: a cable that passes straight through one is nowhere near a vertex of it. Check the way
between the points, not only the points.
