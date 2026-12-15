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
