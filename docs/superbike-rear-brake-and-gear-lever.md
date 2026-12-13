# Superbike – rear brake hydraulics, gear lever and wiring

## Rear brake – `rearBrake.ts`

- **Pedal:** pivot `PEDAL_PIVOT = (476, 388)`, travel `PEDAL_TRAVEL = 0.3` rad. The pedal is a separate connected
  piece of the rearsets' `heavy_mattle` mesh. `takeOut(part, box, pivot, name)` welds the mesh by position, finds
  connected pieces, and moves those wholly inside the box into a group turning about z at the pivot (the part
  keeps a cloned geometry without them). `splitPedal` uses it and adds the crank.
- **Crank and pushrod:** inside the hanger a crank on the pedal's shaft stands up to `MASTER_PIN (476, 409, 148)`.
  Pressing the toe swings it forward and the clevis pushes the rod about 6 mm into the cylinder (`pushrodStroke(k)`).
- **Master cylinder** lies along the bike up to `MASTER_TOP (562, 409, 146)`, bolted to the hanger by a flange –
  the only place where it lines up with the crank without touching the swingarm spindle, the belly pan or the arm.
- **Reservoir** at `(505, 474, 146)`: smoked body, black cap and tab, rubber feed hose with clips to an elbow on top.
- **Brake line:** braided stainless (canvas texture `braidTexture`), crimped ends, banjos with copper washers.
  From the upright banjo on top of the cylinder's front end it sweeps forward and up round the swingarm pivot in one
  arc, then back along the outside of the right arm (four clips) and down to the caliper's banjo.
- **Key idea:** the line crosses from the chassis to the swingarm exactly **on the pivot axis** (`ON_AXIS`), the one
  point of the arm that does not move. The chassis half (`rearMaster`, on the `exhaust` part) and the arm half
  (`rearLineArm`, on `brakeR`) therefore stay joined while the arm swings.
- **Brake light switch:** the banjo bolt is a pressure switch; a right-angled plug leads its wire out, clear of the line.
  The wire is the model's old rear brake line, carried on with a sleeve over the joint.

## Gear lever – `gearLever.ts`

- The lever mirrors the brake pedal (left rearset, box z −215…−160), pivot `LEVER_PIVOT (476, 388)`.
- An arm on the lever's hub (26 mm, up, z −210) → a rod with ball-joint ends (z −218) → an equal arm on the
  selector shaft `SHIFT_SHAFT (645, 482)`, which comes out through the sprocket cover with a seal.
- Equal arms make a parallelogram: `shiftArmAngle(lever)` bisects for the angle at which the rod keeps its length.
- `LEVER_TRAVEL = 0.2` rad; `leverAt(t)` in `motion.ts`; `setGearLever(part, a)` sets lever, shaft arm and rod.

## Wiring – `wiring.ts`

Two wires the model left hanging behind the engine go into one two-way connector (with a latch). One cable runs
from it to a gear position sensor at `GEAR_SENSOR (606, 462, −18)`, bolted to the back of the crankcase
(shank, flange with two bolts, body, plug). Built on the `frame` part.

## Checked

At rest, at full braking, over the bump (t = 0.3, 0.5, 0.55 of its duration), and with the lever pressed and lifted:
nothing runs through another part. Intended contacts: pedal shaft through its hanger, the caliper banjo, wires in
their connector, sensor in the case, the sleeve, the selector shaft through the cover, the lever hub on its hanger boss.
