# Mechanisms in the catalogue

## Spur gear pair – `src/mechanisms/spur-gear/` (the reference module)

m = 2 mm, z₁ = 20, z₂ = 40, α = 20°, a = 60 mm; two parallel shafts with keys, ball bearings, a base with supports.
It has every feature: parameter lab (ISO 54 modules, z₁, z₂, profile shift, live regeneration and design checks),
forces and strength (Lewis, Hertz, key, torsion, L10h), mesh close-up (line of action A–E, live contact points),
FEM (three teeth with the real root fillet, checked against ISO 6336-3), mounting errors (Δa, inclination,
skew, backlash, KHβ, contact pattern), measuring exercise (disc micrometer over 3 teeth), 6 drawings, 6 theory pages, quiz.

Files: `params.ts`, `layout.ts`, `parts.ts`, `assembly.ts`, `lab.ts`, `forces.ts`, `closeup.ts`, `stress.ts`,
`mounting.ts`, `measure.ts`, `theory.ts`, `quiz.ts`, `coverSketch.ts`, `drawings/`, `en.json`.

## Bevel gear pair – `bevel-gear/`

Straight bevel pair, Σ = 90°, i = 2.5, overhung pinion shaft. The same panels as the spur pair (Tredgold
close-up, FEM on the virtual gears, shim errors, measuring ø18h9).

## Helical-bevel gearbox – `helical-bevel/`

Helical stage (mₙ = 2, z 17/51, β ≈ 13.7°, a = 70) and straight bevel stage (m = 2.5, z 15/30); i = 6, output at
90°, 3 shafts, 6 bearings, cut-away cast housing. Helical gears: the transverse involute twisted along the axis;
bevel gears: the heel outline lofted towards the cone apex. 7 drawings, 5 theory pages.

## Bolted joint – `bolted-joint/` (Learn basics → Bolts and threads)

Two 15 mm steel plates clamped by a bolt ISO 4014 – M10 × 50 – 8.8, two washers and a nut; the nut is the one
moving body. Its numbers come from `core/engineering/fasteners.ts`: As = 58.0 mm², preload 0.7·Re·As ≈ 26 kN,
tightening torque by VDI 2230 ≈ 44 N·m (μ = 0.12), load factor Φ ≈ 0.086. 4 theory pages (thread profile, torque
graph, joint diagram, self-locking), a lesson at three levels (`lesson.ts`: formulas, worked and practice
problems, the quiz) and 3 drawings (assembly in section with parts list, the bolt, the thread profile 20:1).
`preview.ts` builds the folder's picture (a set of fasteners).

The Model tab has the full analysis panel, every tool built from the joint of one configuration (`params.ts`:
`geometryFor(size)` and `analyse(config)`, so M8, M10 and M12 each get their own nut, washers and holes):

- `lab.ts` – Parameters: size, property class, friction and torque rebuild the model; preload from the torque,
  tightening stresses against Re, the torque for 70 % Re, how little of the torque stretches the bolt.
- `forces.ts` – Forces: a working load FA and a shear load FQ; the joint diagram in 3D arrows (bolt, plates) and
  four checks (yield, fatigue of the rolled thread, crushing under the washer, slipping).
- `closeup.ts` – Thread: a section through the nut over the model, the loaded flanks and the share of each turn.
- `stress.ts` – FEM: an analytical stress field (stated as such) on every part with notch peaks, the stress along
  the bolt and the joint diagram as plots.
- `mounting.ts` – Mounting: scatter of four tightening methods, settling, a tilted bearing face (the nut tilts in
  3D, exaggerated) and a missing washer.
- `measure.ts` – Measuring: the preload checked by the bolt's stretch with a micrometer along its axis.

## Keyed shaft–hub joint – `keyed-hub/` (Learn basics → Keys and splines)

A ø30 shaft in a bearing pedestal (ball bearing 6206) carries a two-groove SPZ V-belt pulley on a parallel key
B 8 × 7 × 40, held by the shoulder, an end washer and an M8 bolt; the shaft (with key, pulley, washer, bolt) is the
moving body, its keyway turned to the top. Numbers from `core/engineering/keys.ts`: 15 kW at 960 min⁻¹ →
T = 149 N·m, key pressure 82.9 MPa (S = 1.21 for a steel hub), the length a cast iron hub would need (60 mm) and a
6 × 26 × 30 spline for comparison (42 MPa). 4 theory pages, a lesson at three levels, 3 drawings (assembly with
section A–A, the shaft with its keyway, the key with the ISO/R 773 table and the keyway fits).

## Shaft on two bearings – `gear-shaft/` (Learn basics → Shafts)

A stepped C45 shaft (ø30 / ø35 / ø44 collar / ø40 / ø35) turns in two 6207 ball bearings in two split pedestals
120 mm apart and carries a spur gear m 3, z 27 40 mm from bearing A; a key at the left end stands for the coupling.
The axial chain is collar → gear → sleeve → bearing B → retaining ring; pedestal A is the locating support, B the
floating one. Numbers from `core/engineering/shafts.ts` (reactions and moment of a beam on two supports, deflection,
critical speed, the diameter for bending and torsion together): 7.5 kW at 720 min⁻¹ → T = 99.5 N·m, tooth force
2.6 kN, RA 1.74 kN, M = 69.7 N·m, σv = 17.6 MPa at ø40 (the strength alone would need ø26.6). The lower pedestal
halves are fixed, the caps go on last. 4 theory pages, a lesson at three levels, 3 drawings (assembly with
section A–A, the shaft with sections C–C and D–D, the design sheet with the Q, M and T diagrams and the results).

## Superbike – `superbike/`

The featured model and current focus: [superbike.md](superbike.md).

## Shared – `mechanisms/common/`

`discMicrometer.ts` (3D disc micrometer), `sketch.ts` (hand-drawn sketch pen), `tools.ts` (standard ways to mount
and remove parts), `drafting.ts` (shared drawing helpers: bilingual notes, balloons, parts list, data tables, extra
hatch patterns), `plot.ts` (axes and curves for the notebook graphs), `pedestal.ts` (a bearing pedestal, whole or split into a
lower half and a cap, for the shaft models).

## Teasers

None. The catalogue lists only models that can be opened: the planned entries ("coming soon") and the folders
that had only planned entries (mechanisms, fluids, motors, structures) were taken out, with their pictures.
