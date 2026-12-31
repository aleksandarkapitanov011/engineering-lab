# Superbike – parts built in code on top of the model

The source model is mostly an outer shell. These modules add or replace parts (all built in mm, scaled by `S`):

| Module | What it builds |
|---|---|
| `engine.ts` | Inside the V4: counter-rotating crankshaft with crank pins 70° apart, 4 pistons and con rods, liners, heads with camshafts, valves, springs, spark plugs. The firing order is shown in the notebook only (no sparks in the main model). |
| `gearbox.ts` | Primary drive, clutch, six-speed gearbox: shift drum with grooves, three forks, dog rings (`setShifter`, `setDogRings`, `DRUM_GEARS`, `DRUM_STEP`, `GEARS`). |
| `electrics.ts` | Generator on the crank's left end (18 coils stand still, 12 magnets turn: `driveGenerator`) and starter under the rear cylinders. The starter's pinion (16) drives the inner gear (32) of a double wheel; its outer gear (30) is always in mesh with the clutch gear and turns with it (`driveStarter`), the freewheel lets the motor stand; `turnStarter` turns the motor too (theory page 24). |
| `gearCase.ts` | The gearbox's case where the model leaves it open: lid, side cover, back and left wall, floor, the wall round the clutch and the starter's gear cover. |
| `chain.ts`, `sprocketData.ts` | 520 chain (ISO 606), 15T / 41T sprockets; links run round and seat in both sprockets; slack-run sag. |
| `guards.ts` | Front sprocket cover, top chain guard, the "shark fin" under the lower run. |
| `swingarm.ts` | Double-sided aluminium swingarm (replaces the model's single-sided one), cross tube (`CROSS_AT = 28`), rear caliper; exports `armStations`, `PIVOT`. |
| `shock.ts` | Monoshock with a piggyback reservoir in racing colours; `setShockTravel`, `SHOCK_STROKE`. |
| `fork.ts` | Upside-down fork: outer and inner tubes, seals, wipers, lower clamp, adjusters. |
| `brakes.ts` | Front radial four-piston monoblock calipers, braided hoses; `padGroups`, `setPads`, `DISC_HALF`, `PAD_GAP`. |
| `rearBrake.ts` | The whole rear hydraulics and the brake pedal – see [superbike-rear-brake-and-gear-lever.md](superbike-rear-brake-and-gear-lever.md). Also exports shared helpers: `between`, `hexAt`, `hoseAlong`, `mergeAll`, `takeOut`. |
| `gearLever.ts` | Gear lever and its rod to the selector shaft. |
| `wiring.ts` | Two-way connector and gear position sensor on the crankcase. |
| `harness.ts`, `harnessRoutes.ts` | The bike's wiring (part `wiring`): battery and fuses under the seat, engine computer, regulator, nose box, two looms and every cable – see [superbike-wiring.md](superbike-wiring.md). |
| `cockpit.ts` | Clip-ons, grips, switch blocks, radial masters with pots, levers, live TFT dash (rpm, speed, gear) on a stay bolted to the steering head, which also holds the air duct's rear rim. |
| `radiator.ts` | Main and lower radiators: flat-tube cores with folded fins (normal map), racing mesh guards, blue silicone hoses. |
| `silencer.ts` | Right-hand slip-on silencer. |
| `frameArms.ts` | The front frame's rear arms as clean cast box sections. |
| `tyres.ts` | Sport radial tyres: lathe profile, tread and sidewall lettering on canvases and normal maps. |
| `seat.ts` | Upholstered seat: perforated insert, bolsters, piping, double stitching. |
| `wheelAxle.ts` | Puts the model's rims, hubs and discs on the tyre's axis (they were 2–8 mm off, so the wheels wobbled). |
| `look.ts` | Studio materials: satin cast aluminium, plastic, `anodised(k, hex)`, `rubber(k)`, `smoke(k)`. |
