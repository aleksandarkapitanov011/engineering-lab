# The four tabs (`src/tabs`)

## 01 Model – `model.ts`

- Input speed slider (0 – `maxInputRpm`), readouts, direction-of-rotation arrows.
- View bar: Isometric / Front / Top / Side. Tools: exploded view, section, labels, full screen.
- Tap a part → bottom sheet with its `meta`.
- Optional panels, shown when the mechanism defines them: Parameters (`lab`), Forces (`forces`), Mesh close-up
  (`closeUp`), FEM (`stress`), CFD (`flow`: speed slider, four views, streamlines), Heat (`heat`; panel `heatPanel.ts`: a part is chosen, the time runs or is set by hand), Setup (`setup`; panel `setupPanel.ts`: ready settings, a verdict, plots that follow the motion, sliders for one group at a time; it takes over from the VIEW motion that plays, and starts its own again after every change), Mounting (`mounting`), Measuring (`measure`; panel `measurePanel.ts`, scale `ui/micrometer.ts`).
- Motions (`motions`) as buttons in the VIEW panel, with a caption under the model while they play.
- Toggles (fairings, covers), Colour (`paint`, remembered), CINEMATIC.

## 02 Assemble – `assemble.ts`

Assemble (drag a card onto the model, or tap card then target) and Disassemble (outside in). Bearings, gears and
keys ask *how* they go on or come off (press on the inner ring, heating, puller… against a hammer on the outer
ring). A key can be forgotten: then the gear stands still while its shaft turns. Timer, mistakes, 1–3 stars,
best scores per mode in `localStorage`.

The tray is shown first and the 3D view is prepared after it in short steps (`three/slices.ts`), so the page answers
meanwhile; an opening that was left stops at its next step. A `Viewer` draws nothing before its first `warmUp()`.

## 03 Drawing – `drawing.ts`

A3 SVG sheets. Kit: `ui/svgdraw.ts` (`dim`, `roughness`, `leader`, `titleBlock`, `part3d`, `text`…), `ui/gdt.ts`
(ISO 1101 tolerance frames, datums, ISO 6411 centre holes, detail marks), `ui/kinematic.ts` (ISO 3952 symbols).
Pinch-zoom and pan; an element wrapped with a `note` key opens its explanation.

## 04 Theory – `theory.ts`

Spiral notebook: cover (3D photo or `coverSketch`), contents, pages with notebook markup and annotations, quiz.
Pages turn by finger, buttons or arrow keys. Figures are SVG (`ui/illus.ts`) or 3D (`ui/illus3d.ts`:
`figure3d`, `sheet3d`); the superbike's are drawn on the real bike (`superbike/theoryFigs.ts`, `theoryFigs2.ts` – `theoryFigs4.ts`).
The machine element models draw theirs on the model itself with `mechanisms/common/notebook3d.ts`: `modelFigure`
puts the model's own parts (MechanismScene, light look) in a figure and gives the page the section, a stress field
painted on the parts, 3D force arrows, oil or air as moving dots (`flowDots`), handwritten pins that follow points
of the model and small ink plots on a card (`card`, `inkPlot`), the model's own stress fields (`fields`), the Forces
tool's arrows (`toolArrows`) and labels on leaders (`leader`). Each model keeps its figures in `theoryFigs.ts`
(relief valve, bolted joint, keyed joint, gear shaft, bearing arrangement, jaw coupling, V-belt drive, roller
chain, supercharger, turbocharger); the overload and fatigue pages share `mechanisms/common/studyFigs.ts` (`ladderFig`: the model painted by the
overload study as the torque grows beside the ladder; `wohlerFig`: the counted part painted by the stress tool
beside the S–N curves). The shared figure renderer has local clipping on for the sections.
A 3D figure is prepared in short steps once its page is open; what all of them share is made ahead (`warmFigures`),
when the last page of the notebook is set.

Setting a page's text is slow on a phone, so the cover is shown alone: the pages wait (`.waiting`, `content-visibility`)
and are set one by one while nothing moves, or when a turn uncovers them. On a phone the book is as tall as its longest
page; until all are set the height is guessed from the longest text, and it is corrected only after the cover is turned.
The handwriting is fetched as soon as a mechanism is opened (`loadHandwriting`), or every text would be set twice.
