# Drive model factory

Use the [dedicated checkout](team-review.md#windows-and-cloud-handoff) with npm ci.
Install CadQuery in a Python environment, FreeCAD with its command line executable,
and Chromium with `npx playwright install chromium`. The cloud trial used Python
3.12, CadQuery 2.7.0 and FreeCAD 1.0.0. On Windows the factory selects the newest numbered FreeCAD installation
across Program Files and %LOCALAPPDATA%\Programs. FREECAD_BIN takes priority.
For a Python virtual environment, point CADQUERY_PYTHON at its Scripts\python.exe.
Set CHROMIUM_BIN to override the browser path. No CAD programs ship in the app.

    npm run cad:check
    npm run model:factory -- bench-disc single-shaft 80
    npm run model:factory -- bench-pair gear-pair 20 40
    npm run model:factory -- bench-pair gear-pair 20 40 --baseline coverage/factory/bench-pair-EXAMPLE --write

The first command exports a real 80 mm disc on its shaft, then checks the STEP
file using FreeCAD. The next two generate previews for an unused ID. The last
uses a previously inspected output folder and writes an unregistered mechanism
and its Vitest test after the checks pass. Use a new ID for a different variant.
The original model:create remains available for open-ended drafts.

## What one run checks

- The CLI reuses planModel to reject invalid IDs and collisions with existing
  sources. Both teaching templates use src/mechanisms/drive-kit/design.ts.
  Dimensions are illustrative. Shafts are centred about z = 0. Disc diameters
  range from 40 to 120 mm. External module 2 gears have 18–48 teeth, a 20°
  pressure angle and 0.08 mm circumferential thinning per gear. The second
  wheel starts with a gap facing the first tooth.
- CadQuery exports one solid per part. FreeCAD independently reads the STEP
  file, checks validity, solid count and volume preservation, and rejects
  pairwise common volume above 0.00001 mm³ at rest. Each involute flank uses the same eight straight segments
  as the viewer. This is teaching geometry, unsuitable for manufacture.
- checkDrive checks the bilingual content and all broad-phase candidate pairs
  in 13 poses over a pitch or a disc revolution. The wheel bore and its shaft
  are intentional coincident fits rotating as one, tested once. The journal
  plate has 0.1 mm radial clearance. Other surfaces must stay at least 0.001 mm
  apart. The assembly test samples at approximately 24 Hz until the scene reports
  each insertion complete (currently 11 frames). A stalled insertion fails after ten seconds
  of simulated time.
  Sampling cannot prove continuous clearance or detect every containment.
- Playwright renders front, oblique and rear views. Blank or edge-clipped
  images fail. With --baseline, Pixelmatch also rejects changes over 0.2%
  of the image at threshold 0.1 and writes a diff. Use the same browser and
  renderer. Only a person can decide whether a changed image is an improvement.
- A temporary production build registers the rig in memory, then checks
  both languages offline across the four tabs, in portrait and landscape,
  including the studio view. Find CAD, motion.json, views and preview under
  coverage/factory and tab screenshots under coverage/browser. These are local.
- Before promotion inspect the assembly paths, quiz, dimensions and visuals,
  add the measured performance budget, register the mechanism and follow
  [the complete workflow](model-workflow.md). New mechanisms outside these
  two families still require engineering and educational design.

## Reusable components

Import buildShaft, buildGear, buildDisc, buildBolt, buildBearing, buildSpring
and buildHose from src/components3d. Use the shared specs and MaterialKit.
The hex bolt has a smooth nominal thread envelope. The simplified bearing
requires explicit ball data and has cylindrical races without a cage. The
spring has uniform pitch. Hose bend checks use the supplied stations. Check
the actual routed tube for self-intersection and clearance in each mechanism.

### Shaft hardware

Import these builders from `src/components3d` and pass the spec followed by
the caller’s MaterialKit. Dimensions are millimetres. Each builder returns
a separate mesh centred on local +Z, except bolts whose head seats at z = 0.
Supply measured or sourced dimensions. No clearances are added to nominal bores.

| Builder | Dimensions and orientation |
|---|---|
| buildBolt | BoltSpec with hex or socket head. The socket uses verified head dimensions and has a blind recess. |
| buildNut | d bore, s across flats, height. Smooth thread envelope. |
| buildStud | d nominal end diameter, length overall, shankD, endLengths from −Z to +Z. Threads shown as envelopes. |
| buildWasher | d bore, D outside, length axial thickness. Also suitable for spacers. |
| buildPin | d and length including chamfered ends. |
| buildBushing | d, D and length including optional flange { D, thickness } at +Z. |
| buildKey | width along Y, height along X, length along Z including rounded ends. |
| buildCoupling | d, D, length, keyWidth and keyDepth beyond the bore on +X. |
| buildORing | d inside and section diameter in the unloaded state. |
| buildRetainingRing | d inside, D outside, length axial thickness, gapRad in radians about +X and holeD for both plier holes. |

See tests/hardware.test.ts for the M6 socket depth, washer seating, pin clearance,
key alignment, invalid dimensions, triangle budget and ghost materials.

### Planetary components

Use `buildRingGear(spec, kit, phase, backlash)` for a centred internal spur gear.
RingGearSpec extends GearSpec with internal set to true and outerD in mm.
Omit boreD. Only zero shift and zero helix are supported. The internal tip and
root radii are pitch radius minus one module and plus 1.25 modules respectively.
The tip must stay at or above the base circle. Tooth zero is centred at phase
in radians. Backlash removes thickness at the pitch circle in mm. The helper
`ringProfilePoints` returns the sampled inner contour for drawings. It uses
eight segments per involute flank and omits manufacturing fillets.

Use `buildCarrier(spec, kit, phase)` for a drilled plate. D, boreD and b are the
outside diameter, centre bore diameter and thickness. Supply count, pitchD
and pinD for the equally spaced bores. Optional reliefD adds a lightening
hole between each pair. Use `carrierCentres(spec, phase)` for the XY locations
of separate pins and planets. The first bore starts at phase in radians.

The test fixture in tests/planetary-parts.test.ts uses a 24-tooth sun, three
18-tooth planets, a 60-tooth ring and module 2. The pin circle is 84 mm across.
A fixed ring gives 200 rpm at the carrier for 700 rpm at the sun. The fixture
samples one repeating pitch and deliberately misaligns the ring to verify
interference detection. These builders supply geometry only. No planetary
catalogue entry, motion controller or STEP template is registered here.

### Bearings, seals and splines

The roller and needle builders take RollerSpec, a roller BearingSpec with explicit
roller count, diameter, length, pitchDiameter and clearance in mm. Each race gets
half the specified clearance radially. The three children are inner, outer and
rollers. The rollers share a group for orbital motion. The cage and individual
roller spin are omitted. The needle variant uses a length of at least three
diameters. Supply the actual internal dimensions for a particular bearing.

buildOilSeal takes SleeveSpec with the installed shaft diameter d, outside D
and axial length. Its lip touches the journal. The open side faces +Z.
buildSplinedShaft and buildSplinedHub share rootD, tipD, teeth and toothWidth.
Each has its own length. The hub adds outside diameter D and gap per flank
and radius. Align both zero angles for axial sliding. These are parallel-sided
splines with circular lands. See tests/running-gear.test.ts for sample fits.

### Belt and chain drives

Use the exports from `src/components3d` with axes along +Z and the second centre on +X.
`buildPulley` uses running diameter D, bore d, clear face width and equal flange height and thickness.
`buildBelt` takes both pulley specs and their centre distance in mm. It follows external tangents
with a small faceting allowance. Keep belt width below both face widths.

`buildSprocket` puts a roller seat at +Y. `buildChain` pairs two identical even-tooth wheels at
`spanLinks * pitch` mm. `chainStations` returns the ordered pin centres without a duplicate endpoint.
The inner width must clear the tooth face. Plates, rollers and pins are batched by finish.
Both loops represent a stationary assembly. The pockets are illustrative, unsuitable for manufacture.

### Crank train and valve drive

`buildCrankshaft` has one throw pointing up at zero angle. `buildConnectingRod` runs from the
big end at the origin to the small end at +Y length L. For crank angle t and throw R, place the
big end at (x, y) = (−R sin t, R cos t), turn the rod by asin(x/L) and place `buildPiston`
and a separate `buildPin` at Y = y + sqrt(L² − x²). Require L > R. Both rodGap values must
exceed rod width. The cutaway piston exposes the pin bosses, with three continuous rings
of outside diameter 1.006 D. Check ring clearance against any cylinder added by the caller.

`buildCamshaft` models a single circular eccentric. With the shaft at the origin, the top
of the flat follower on `buildValve` travels at Y = −(lobeD + lift cos t)/2 minus clearance.
Subtract valve length to locate its combustion face. Keep tappet diameter above lift so
the moving contact point stays on the follower. These are teaching profiles without dwell,
combustion loads or manufacturing tolerances.

### Double-acting cylinders

Use `buildHydraulicCylinder` for round heads or `buildPneumaticCylinder` for square heads
with four exposed tie rods. Both use CylinderSpec in mm and return a group containing
`housing` and `piston`. For displacement x in [0, stroke], set the latter’s local z to
endGap + x. The clear barrel starts at zero and ends at stroke + pistonWidth + 2 endGap.
The rod projects by headWidth at rest. Each end has an axial port centred halfway
between the rod guide and bore radii on +Y. Clearance is radial at the bands and guide.

`buildCylinderBarrel` and `buildCylinderPiston` also work separately. The standalone
piston starts at zero. The wear bands, rod and piston move together. The clear sleeve
is a teaching aid. Pressure seals, hidden threads and fluid flow are omitted.

### Dry clutch and opposed-piston disc brake

All friction builders use mm, a +Z rotation axis, bore d, outside D and inner swept
diameter trackD. Thickness is the bare disc width and lining is the thickness on
one face. Gap is the released clearance per side. The two assemblies start open.

- `buildDryClutch` returns flywheel, disc and pressure in that order. The disc
  is also available as `buildClutchDisc` with a specified number of lining sectors.
  For engagement fraction f from 0 to 1, set disc z to (1 − f) × gap and pressure
  z to thickness/2 + lining + plateWidth/2 + 2 × disc z. The flywheel stays fixed.
- `buildDiscBrake` returns rotor, caliper, front and rear. `buildBrakeRotor`
  places the mounting holes midway between bore and track. `buildBrakePad`
  includes the backing plate and a piston facing +Z. The assembled rear pad is
  flipped about X. Set front z to thickness/2 + (1 − f) × gap and rear z to its
  negative. Both pistons stay inside their jaw bores. Inspect wear through the ribs.

The caller supplies rotation and engagement. The friction faces intentionally
touch at f = 1. See tests/friction-parts.test.ts for signed axial checks alongside
triangle distances. These simplified assemblies omit clutch actuation, hydraulic
lines, seals, heat and wear simulation.
