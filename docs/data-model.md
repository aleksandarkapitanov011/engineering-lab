# Data model – `Mechanism` (`src/core/types.ts`)

## Required fields

- `kind: 'mechanism'`, `id`, `category` (catalogue folder id), `title`, `subtitle` (`LText`), `thumbnail` (SVG markup)
- `parts: PartDef[]`
- `kinematics: { input, output, bodies, links }`, `readouts: Readout[]`
- `assembly: { steps, parTimeSec }`
- `drawings: DrawingDef[]`, `theory: TheoryPage[]`, `quiz: QuizQuestion[]`
- `camera: { target, views: { iso, front, top, side } }`
- `section: { normal, constant }` (keeps points where normal·p + constant ≥ 0), `maxInputRpm`

## Optional panels and extras

| Field | Gives |
|---|---|
| `lab` | Parameter lab: regenerates the mechanism live, with design warnings |
| `forces` | Forces and strength: values, checks, 3D force arrows; `still` stops the model at its home pose while it is open (arrows on a part that turns) |
| `closeUp` | Camera flies into the working zone; a live overlay; `button` and `countLabel` name the tool and its live count (default: the gear mesh) |
| `stress` | Colours parts by stress (FEM / beam theory / Hertz); optional `note` explains its plots and `plotsTitle` heads them (default: the gear tooth models). Points of a body part come in the body frame turned with the body: a field that follows the material turns them back by `bodyAngles` |
| `flow` | CFD: the calculated air round the mechanism at a chosen speed; `load` fetches its file, `createOverlay` draws it and gives the material the parts wear meanwhile |
| `heat` | How parts warm up and cool down, one or more `cases` to choose from, each with its own `params`; `run(values)` gives the temperatures over time as a small map, where each point of a part sits on it (`fields[].place`), numbers, plots that follow the time and strength checks; `prepare` does the slow part once, in small steps |
| `setup` | Setup tool: settings of the finished machine in `groups` shown one at a time, plus shared `params`; `run(values, group)` gives a verdict in words, numbers and plots, and the tool’s own `motion` shows the last `run` while the section is open (plots get the motion’s time) |
| `mounting` | Mounting errors: body poses, a plot, live markers; `button`, `patternTitle`, `patternNote` and `patternLegend` describe a plot that is not a gear contact pattern |
| `measure` | Measuring exercise with a micrometer; `piece` names the workpiece (“Gear” by default), `inside` makes it an inside micrometer that opens onto a bore |
| `overload`, `fatigue` | Extra studies (`StudyDef`, one panel kind): parameters and presets, warnings, plots, checks, numbers, and `marks` that colour parts in 3D (the rest fades); `view` turns the camera, `section` opens the model cut. `mechanisms/common/study.ts` builds a whole overload study from failure modes (`overloadStudy`: a load slider, the ladder of failures, a check each, parts coloured by what happened to them) and draws a Wöhler curve (`wohlerPlot`) |
| `motions` | Motions the Model tab can play ([superbike-motions.md](superbike-motions.md)); `captionAt(t)` narrates a working cycle stage by stage, `view` turns the camera to it when it starts |
| `toggles` | Buttons that hide groups of parts (e.g. fairings) |
| `paint` | Colour panel that repaints the named materials |
| `preload`, `loadingTips` | Download a model before building; tips while it loads |
| `closer` | Detailed models of assemblies (e.g. an engine, a cockpit), each opened by a button in the Model tab |
| `credit` | Author of a model taken from elsewhere, with a link |
| `pro`, `featured` | Paid entry; big card on the home screen |
| `preview`, `cover`, `coverSketch` | Catalogue picture; notebook cover photo or hand-drawn sketch |

## `LText`

`{ bg: string; en?: string }`. Bulgarian is required; English comes inline or from the mechanism's dictionary ([i18n.md](i18n.md)).

## `PartDef`

- `id`, `meta` (name, material, function, key dimensions)
- `build(ctx) → THREE.Object3D`. For rotating parts the local +Z axis is the rotation axis.
- `body?` (the kinematic body it turns with), `position`, `spin?` (children turning at another speed, e.g. bearing balls)
- A body part turns about its own `position`: a part off the axis (a key on its shaft) sits on the axis, `[0, 0, z]`, and
  carries its offset in its geometry.
- `explode: { offset, order, frame?, group? }` (staged exploded view)
- `approach?` (where it slides in from in the game), `fixed?` (pre-installed), `castShadow?`

## Kinematics (`core/kinematics.ts`)

Links: `external-gear` (n₂ = −n₁·z₁/z₂, reverses), `internal-gear` (same direction), `coupling`. Positive means
counter-clockwise about the body's axis (right-hand rule). The superbike also uses `internal-gear` for the
chain and for rear wheel → front wheel (ratio of the rolling radii).

## `MotionDef`

```ts
{ id, label, caption?, icon?, duration,
  rigs: { id, parts[], bodies? }[],   // groups of parts that move together
  pose(t, rig, part),                 // t = 0 is the rest pose; sets rig transforms and anything inside parts
  rates?(t),                          // speed multipliers of bodies (e.g. another gear)
  captionAt?(t),                      // the caption, stage by stage
  view?,                              // where the camera goes at the start
  viewAt?(t) }                        // where it looks at time t; wins over `view`
```

`viewAt` returns the same object for as long as a view lasts. At a new one the camera goes round the model to it
(1.6 s, on an arc). Once the reader turns the model by hand it stays with them until the motion is started again;
switched off, the whole model comes back into view from the same side.

## Assembly

`AssemblyStep = { partId, requires[], hint, removeHint?, mount?, dismount?, optional?: { lockedBy, consequence, stops[] } }`,
`ToolChoice = { label, ok, why }`. `validateSteps()` reports unknown ids and cycles.

## Theory

`TheoryPage = { id, title, sentences[], annotations?, formula, illustration(host) → { start, stop, dispose } }`.
Notebook markup inside sentences: `==highlighter==`, `__red underline__`, `**ink bold**`, `((red circle))`.
