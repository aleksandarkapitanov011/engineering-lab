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

## Superbike – `superbike/`

The featured model and current focus: [superbike.md](superbike.md).

## Shared – `mechanisms/common/`

`discMicrometer.ts` (3D disc micrometer), `sketch.ts` (hand-drawn sketch pen), `tools.ts` (standard ways to mount
and remove parts).

## Teasers

Catalogue entries with a 3D picture and "coming soon": worm, planetary, helical pair, rack and pinion, chain drive,
cam, differential, car engine, manual gearbox, turbofan, airliner, F1 car, motors (induction, DC, stepper, PMSM,
EV drive, alternator), structures (truss bridge, tower, crane, pressure vessel) and more.
