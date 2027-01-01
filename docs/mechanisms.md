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

## Worm gearbox – `worm-gearbox/`

Two-start worm (m = 5, q = 10, d₁ = 50, γ = 11.31°, right hand, ZI) and a bronze wheel z₂ = 40 (d₂ = 200, throat
dₐ₂ = 210, outside d_ae2 = 215, b₂ = 34) on a = 125: i = 20 from a 5.5 kW IEC 132 motor at 1450 min⁻¹ to 72.5 min⁻¹.
The worm runs about the world x axis (motor at −x through a lantern, a fan with its cowl at +x), the wheel about z
through (0, a, 0); the cover with the output bearing faces the viewer (+z) and is drawn in acrylic so the mesh shows.
The motor shaft goes into a hollow end of the worm with a key, so there is no coupling. The worm sits in tapered
roller bearings 30211 and 30208, the wheel shaft in two 30211; the rim (CuSn12Ni2-C-GZ) is bolted with eight
fitted bolts to a C45 hub keyed on the 42CrMo4 output shaft. The wheel teeth are the transverse involute twisted
by tan γ / r₂ and remapped onto the throat: tips on a torus of radius a − dₐ₂/2 = 20, roots on 31, clamped at d_ae2.

The design (`core/engineering/worms.ts`: `wormPair`, `wormSlidingSpeed`, `wormFriction`, `wormEfficiency`,
`wormForces`, `reducedModulus`, `wormContactStress`, `wormDeflection`, `gearboxOilTemperature`): v_s = 3.87 m/s,
μ = 0.029 (0.12 at rest), η = 0.859 for the mesh and 0.842 with 2 % for the bearings and the oil, T₂ = 610 N·m,
868 W of losses. At rest ρ′ = 7.3°: the two-start worm runs back (η′ = 0.35), a single-start one (γ = 5.71°) locks.
F_t1 = 1449 N, F_a1 = F_t2 = 6226 N, F_r = 2325 N; the worm bends 52 µm against 0.04·√m = 89 µm; σ_Hm = 309 MPa
against σ_HG = 413 MPa (S_H = 1.34, DIN 3996 with p*ₘ = 1). The oil reaches 70 °C with the fan (k = 28 W/m²K) and
120 °C in still air (k = 14) on a housing of 0.62 m² with its fins. Estimated, not from a standard or a catalogue:
the friction table (a ground worm on bronze), p*ₘ, the heat transfer coefficients and the 2 % of other losses.
3 drawings (assembly, rim, design), 12 theory pages (the eight above; then, drawn from the Model-tab tools, the
contact print, the end play of the worm, what gives way first and what sets the life), a lesson at three levels
(with the mounting errors adding up, the end play, the overload order and the lives of the bronze, the oil and the
bearings) and 18 questions; `coverSketch.ts` draws the notebook cover (the wheel over the worm, n₁, n₂, F_a1, i
and η).

`index.ts` builds the mechanism from a design (`mechanismFor(d)`, and `makeParts(d)` in `parts.ts`), so the lab
rebuilds the thread and the wheel for one, two or four starts. `loads.ts` (`wormLoads`, `startLoads`) is the
running gearbox shared by the Model-tab tools: the mesh forces, the reactions of both shafts (the axial force r₁
above the worm axis acts as a couple), the induced axial forces of the back-to-back tapered pairs, L10h, the
shaft stresses, the key pressures and σ_H; forward the thrust goes to the 30211 at the motor end and to bearing B,
reversed to the other bearing. The tools:

- `lab.ts` – Parameters: the starts (1 / 2 / 4), the power, the motor speed and the fan; checks of the oil
  temperature, S_H, the worm deflection, the bearing lives, the hub key and self-locking; six presets.
- `forces.ts` – Forces: F_t, F_a and F_r on the worm and on the wheel, the bearing reactions and the thrust arrow
  at the bearing that takes it, with the turning direction as a parameter.
- `closeup.ts` – Close-up of the mesh: the velocity triangle v₁, v₂, v_s, the contact zone in the mid-plane
  (`contactZone`, ε = 1.82) and the teeth in contact (`teethInContact`).
- `stress.ts` – Stress: the worm shaft with its flank spot, the bronze rim at the mesh, the wheel shaft with its
  keyways and the hub key; the stresses along the path of the power and the moment of the worm with the jump
  r₁·F_a1. Notch factors estimated.
- `mounting.ts` – Mounting: the wheel shifted along its axis, the centre distance and the shaft angle off (drawn
  exaggerated), the worm end play and the breather; the contact print on a wheel tooth. Tolerances estimated after
  DIN 3974 quality 7, the print qualitative.
- `measure.ts` – Measuring: the end play of the worm with a dial indicator at the fan end, 0.02–0.05 mm
  (estimated); add a shim, good or take one out.
- `overload.ts` – Overload of the output torque: the hub keyway (C45+N) at 2.6·T₂ just before the motor stalls
  (2.8·T₂), then the key, the bronze teeth (DIN 3996 root shear, factors estimated), the shaft keyways, the teeth
  breaking and the shaft.
- `fatigue.ts` – Life against the power and the fan: the bronze against pitting (the DIN 3996 life factor turned
  round), the oil (10 000 h at 80 °C, halved per 10 K – estimated), the bearings and the wheel shaft at the hub
  keyway (DIN 743) with its Wöhler curve.
- `motion.ts` – Working: start, forward, stop, reverse, stop; the captions follow the thrust from one bearing to
  the other and say why the two-start worm does not lock itself.

## Bolted joint – `bolted-joint/` (Learn basics → Bolts and threads)

Two 15 mm steel plates clamped by a bolt ISO 4014 – M10 × 50 – 8.8, two washers and a nut; the nut is the one
moving body. Its numbers come from `core/engineering/fasteners.ts`: As = 58.0 mm², preload 0.7·Re·As ≈ 26 kN,
tightening torque by VDI 2230 ≈ 44 N·m (μ = 0.12), load factor Φ ≈ 0.086. 4 theory pages (thread profile, torque
graph, joint diagram, self-locking) and the overload and fatigue pages, drawn with the joint itself
(`theoryFigs.ts`: the cut thread with its flank forces, the bolt stretching as the nut turns beside the torque line,
the joint diagram with the bolt and the plates painted by the stress tool, the nut working loose on a shaking
joint), a lesson at three levels (`lesson.ts`: formulas, worked and practice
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
- `overload.ts` – Overload: FA grows until the plates part (28.4 kN), the bolt yields (36) and breaks (46.4); past
  the parting the bolt takes the whole of FA.
- `fatigue.ts` – Fatigue: FA on and off, the bolt's amplitude on the Wöhler curve of the thread (VDI 2230); the
  clamped bolt lasts for ever, a half-tightened one breaks, a thread rolled after hardening lies higher.
- `motion.ts` – Working: tightened by 15.5° past the touch (the bolt stretches 59 µm), FA on and off with the
  plates parting past 28.4 kN, loosened, run off and on; stretch and gap ×100.
- Theory pages `overload` and `fatigue` (illustrations from `common/studyPages.ts`); the lesson has their
  formulas, a worked example, exercises and a question per level.

## Keyed shaft–hub joint – `keyed-hub/` (Learn basics → Keys and splines)

A ø30 shaft in a bearing pedestal (ball bearing 6206) carries a two-groove SPZ V-belt pulley on a parallel key
B 8 × 7 × 40, held by the shoulder, an end washer and an M8 bolt; the shaft (with key, pulley, washer, bolt) is the
moving body, its keyway turned to the top. Numbers from `core/engineering/keys.ts`: 15 kW at 960 min⁻¹ →
T = 149 N·m, key pressure 82.9 MPa (S = 1.21 for a steel hub), the length a cast iron hub would need (60 mm) and a
6 × 26 × 30 spline for comparison (42 MPa). 4 theory pages drawn with the joint itself (`theoryFigs.ts`: a cut through the key
with the shaft pushing and the hub holding it, the pressure along the key beside the p–lw line, the kinds of key and
the spline as pieces of the model), a lesson at three levels, 3 drawings (assembly with
section A–A, the shaft with its keyway, the key with the ISO/R 773 table and the keyway fits).

The pulley, the end washer and the bolt are a body of their own (`hub`), coupled to the shaft, so that the mounting
view can turn, tilt or move the hub on the shaft. The Model tab has the full analysis panel, each tool built from
one configuration (`params.ts`: `analyse(config)` – power, speed, key length and form, hub material):

- `lab.ts` – Parameters: rebuilds the key, its keyway and the hub; checks the key pressure in the hub against the
  hub material and names the key length needed, or two keys, a spline or a thicker shaft.
- `forces.ts` – Forces (`still`): the key flanks (hub above the shaft surface, shaft below) and the belt pull, with
  the power carried and a service factor KA; pressure in the hub and the shaft, shear of the key.
- `closeup.ts` – Key: a section across the shaft over the model, turning with it: the loaded flanks, the shear
  plane and the gap over the key.
- `stress.ts` – FEM: an analytical field (stated as such): the key bearing unevenly (most towards the shoulder),
  the shaft in torsion and the bending of the belt pull with notches at the keyway end and the shoulder, the hub
  along its keyway; plots of the pressure along the key and of the stress along the shaft.
- `mounting.ts` – Mounting: a worn key (play, the key bearing on two edges), a loose hub, a loose end bolt, a key
  with no gap on top.
- `measure.ts` – Measuring: the keyway depth across the shaft, d − t1 = 26 (0 / −0.2).
- `overload.ts` – Overload: the torque grows until the keyway flank of the hub is crushed (612 N·m; a cast iron
  hub crumbles sooner), then the key, the shaft keyway, the shaft in torsion; the key shears last.
- `fatigue.ts` – Fatigue: rotating bending from the belt pull – the bearing seat (S = 1.3), not the keyway end, is
  the dangerous spot of the overhung pulley.
- `motion.ts` – Working: start, run, stop; the belt pull tilts the turning parts over the bearing (×40) and a
  point by the bearing turns red on top and blue below – the rotating bending.
- Theory pages `overload` and `fatigue` (illustrations from `common/studyPages.ts`); the lesson has their
  formulas, a worked example, exercises and a question per level.

## Shaft on two bearings – `gear-shaft/` (Learn basics → Shafts)

A stepped C45 shaft (ø30 / ø35 / ø44 collar / ø40 / ø35) turns in two 6207 ball bearings in two split pedestals
120 mm apart and carries a spur gear m 3, z 27 40 mm from bearing A; a key at the left end stands for the coupling.
The axial chain is collar → gear → sleeve → bearing B → retaining ring; pedestal A is the locating support, B the
floating one. Numbers from `core/engineering/shafts.ts` (reactions and moment of a beam on two supports, deflection,
critical speed, the diameter for bending and torsion together): 7.5 kW at 720 min⁻¹ → T = 99.5 N·m, tooth force
2.6 kN, RA 1.74 kN, M = 69.7 N·m, σv = 17.6 MPa at ø40 (the strength alone would need ø26.6). The lower pedestal
halves are fixed, the caps go on last. 4 theory pages drawn with the shaft itself (`theoryFigs.ts`: the loads and
the reactions, the gear sliding along the shaft with the moment diagram under it and the shaft painted by σb, a cut at
the bearing beside the σv–d plot, the shaft bowing near its critical speed), a lesson at three levels, 3 drawings (assembly with
section A–A, the shaft with sections C–C and D–D, the design sheet with the Q, M and T diagrams and the results).

The gear is a body of its own (`gear`), coupled to the shaft, so that the mounting view can slide it along its
key. The Model tab has the full analysis panel, each tool built from one configuration (`params.ts`:
`analyse(config)` – power, speed, the diameter of the gear seat, the gear position between the bearings):

- `lab.ts` – Parameters: rebuilds the steps, the gear key and the sleeve; checks the strength at the gear, the sag
  under it, the slopes in the bearings, the torsion-only ø30 end and the two keys. Here the end and the keys limit
  the drive long before the bending does.
- `forces.ts` – Forces: the mating gear sits behind the shaft, so Ft points down and Fr towards the axis; the
  reactions RA and RB, the torque coming in at the coupling end, the nominal life of the bearings.
- `closeup.ts` – Bending: the elastic line (`pointLoadDeflectionAt`, `pointLoadSlopes`) drawn a round number of
  times larger, the slopes in the bearings, and a point on the seat that turns through the still bending line –
  the live number is the bending stress in it.
- `stress.ts` – FEM: an analytical field (beam theory with notch factors at the steps and keyway ends), the tooth
  root of the loaded tooth, the keys; plots of the M and T diagrams and of the stress along the surface.
- `mounting.ts` – Mounting: pedestal B set lower (the shaft and the gear tilt), a short sleeve or a forgotten
  retaining ring (the gear walks), two locating supports (no room for the thermal growth).
- `measure.ts` – Measuring: the bearing journal ø35 k6 – on a 0.01 scale only 35.01 is good, 35.00 is too small.
- `overload.ts` – Overload: the keys go first (706 N·m), then the shaft keyways, bearing A (C0), the ø30 end in
  torsion and a tooth; the shaft bends under the gear only at about 2400 N·m.
- `fatigue.ts` – Fatigue: rotating bending at the gear seat with its keyway, endurance limit after DIN 743
  (`core/engineering/fatigue.ts`), the power and the surface as parameters.
- `motion.ts` – Working: start, warm-up by 40 K, the shaft grows 55 µm from the locating bearing A and the
  floating bearing B slides out (×100), stop, cool-down.
- Theory pages `overload` and `fatigue` (illustrations from `common/studyPages.ts`); the lesson has their
  formulas, a worked example, exercises and a question per level.

## Bearing arrangement – `bearing-unit/` (Learn basics → Bearings)

A cast-iron housing with two bores ø80 H7 holds a C45 shaft on a 6208 deep groove ball bearing (A, the locating
support: retaining ring in front, collar behind, cover A clamps the outer ring) and an NU 208 cylindrical roller
bearing (B, the floating support: lips on the outer ring only, the plain inner ring slides under the rollers). The
helical pinion mn 3, z 22, β 15° sits on an overhang 60 mm beyond B, behind a sleeve and an end plate; the span is
100 mm, a key at the other end stands for the coupling. Numbers from `core/engineering/bearings.ts`
(`deepGrooveLoad` with the ISO 281 Fa/C0 table, `deepGrooveStaticLoad`, `requiredDynamicRating`, `cageSpeedRatio`)
and `shafts.ts` (`overhungPointLoad`, `overhangDeflection`) plus `mechanics.ts` (`thermalElongation`): 11 kW at
960 min⁻¹ → T = 109.4 N·m, Ft 3.2 kN, Fa 858 N; RB = 5.38 kN, RA = 1.97 kN; bearing A P = 2.66 kN → 31 500 h,
bearing B 60 000 h – a 6208 at B would last only 3 800 h, which is why a roller bearing sits there. The tangential
and radial planes are solved apart (the couple Fa·d/2 lightens B in the radial plane) and added geometrically.

The housing is fixed; the covers and seals are static parts placed in world coordinates, everything else turns with
the shaft body. The rolling elements spin at the cage speed through `PartDef.spin` (`balls`/`rollers` at
`CAGE_A`/`CAGE_B`, outer rings at 0). The assembly order: NU 208 outer ring with its rollers into the housing,
cover B and seal B, the shaft, the NU inner ring (warmed), the 6208 (warmed), the retaining ring, cover A and seal
A, the keys, the sleeve, the pinion and the end plate. 7 theory pages (overhung loads, equivalent load, life against
load for both bearings, locating and floating supports with the thermal growth, what gives way first, raceway
fatigue and reliability, fatigue of the shaft step), drawn with the arrangement itself (`theoryFigs.ts`: the
Forces tool's reactions on the shaft with the housing ghosted, the locating bearing under a growing axial force, both
bearings green or red against the target life, the warm-up cycle with the floating ring, the life bars as the
reliability rises), a lesson at three levels, 3
drawings (assembly section with the simplified bearings of ISO 8826 and the parts list, the housing with the datum
axis A–B, coaxiality and cylindricity of the bores, the design sheet with both planes, the moment diagram and the
bearing table).

The pinion is a body of its own (`pinion`), coupled to the shaft. The Model tab has the analysis panel, each tool
built from one configuration (`params.ts`: `analyse(config)` – power, speed, the overhang c of the pinion, and
bearing B as the NU 208 or a second 6208; `zFor(c)` moves the sleeve, the pinion and the shaft end):

- `lab.ts` – Parameters: the lives of both bearings against 20 000 h, their static safety, the slope in B, the
  shaft, its ø30 end and the keys; a 6208 at B both falls short of the life and makes both supports locate.
- `forces.ts` – Forces: Ft, Fr and Fa at the bottom of the pinion, the reactions in both planes, the path of Fa
  through the collar, bearing A and cover A, the torque at the coupling end; each bearing's load against the load
  for exactly 20 000 h (`loadForLife`).
- `closeup.ts` – Rolling elements: a bar at every ball and roller shows its load (`rollingElementLoads`, Stribeck
  and Palmgren: Q = Qmax·cos^e ψ, only the half on the load side carries); the bars run round with the cage and the
  marked roller of B shows its load rising and falling. Facts against `stribeckMaxLoad`, the cage speed and the
  outer race pass frequency.
- `stress.ts` – FEM: the shaft from beam theory with notch factors (the moment of the overhang is largest over B,
  the ø40/ø35 step behind B is the critical section), the bearings with the Hertz pressure of the most loaded
  element (`hertzPointContact`, after Hamrock and Brewe, and `hertzLineContact`) – 1870 MPa on the balls of A,
  1130 MPa on the rollers of B, 2610 MPa for a 6208 there; plots of M and T, of σv along the surface and of p0
  round the inner ring against Pu = 1500 MPa (ISO 281); the checks against 4200 / 4000 MPa at C0 (ISO 76).
- `mounting.ts` – Mounting: bore B out of line (the NU 208 reaches its 1 mrad at about 0.07 mm), the inner rings on
  g6 (they creep), pressed on through the outer ring (the k5 force through the balls, `shrinkFitPressure` and
  `pressFitForce`), a gap under cover A, a forgotten retaining ring (only the friction of the fit holds the shaft).
- `measure.ts` – Measuring: the housing bore ø80 H7 with an inside micrometer (`MeasureDef.inside`) – the hole
  basis, so 80.00 itself is good.
- `overload.ts` – Overload: the torque grows and every load with it; the keys go first (643 N·m, ×5.9), then the
  keyways, the ø40/ø35 step behind B yields (nominal σv), bearings A and B dent at C0, the ø30 end twists, the
  case-hardened tooth breaks last. A 6208 at B or a long overhang puts a bearing first.
- `fatigue.ts` – Fatigue: the raceways with no endurance limit (a log–log plot of L10h against P for both bearings)
  and the life at a reliability of 90 / 95 / 99 % with `reliabilityFactor` (ISO 281 a1) – at 99 % neither bearing
  reaches 20 000 h; the step behind B in rotating bending after DIN 743 (S = 4 at 11 kW, broken at five times the
  power).
- `motion.ts` – Working: start, warm-up by 30 K, the shaft and the pinion grow from bearing A (×100); the outer
  ring of the NU 208 with its rollers is held still by a counter-offset, so the inner ring slides under the rollers.

## Jaw coupling – `jaw-coupling/` (Learn basics → Couplings)

A 7.5 kW four-pole motor (1450 min⁻¹, shaft ø38) drives an end-suction centrifugal pump (shaft ø32) through a
flexible jaw coupling on a common base plate: two C45 hubs ø80 × 45 with three 36° jaws each, keyed to the shafts
(A 10 × 8 × 36, a set screw M8 over each key), and a polyurethane spider 92 Shore A with six legs between the jaws.
The hubs stand E = 26 mm apart; each jaw stops s = 3 mm short of the other hub, so the jaws overlap by 20 mm. The
sizes and ratings are representative of the class (T_KN 190 N·m, T_Kmax 380 N·m), not of a maker, and are marked as
estimated on the selection sheet. Numbers from `core/engineering/couplings.ts` (`requiredCouplingTorque`,
`elastomerTemperatureFactor`, `spiderLegForce`, `spiderPressure`, `legTorsionalStiffness`, `couplingTwist`,
`misalignmentForce`) and `keys.ts`: T = 49.4 N·m, × KA 1.25 × St 1.2 (40 °C) → 74 N·m needed, a margin of 2.6 on
T_KN – the ø38 bore, not the torque, decides the size; three loaded legs on Rm = 33 mm carry 499 N each, p = 1.78 MPa
(6.9 MPa at T_KN); C_T ≈ 2300 N·m/rad, so the hubs twist 1.22° against each other; the keys bear 33 and 40 MPa; an
allowed radial offset of 0.17 mm pushes the bearings with 255 N.

The base, the motor, the pump and both shaft ends are fixed; the keys and hub A turn with the motor body, the spider
with its own body, key B and hub B with the pump (all coupled 1:1 – the elastic twist is too small to draw). The
machines are detailed procedural models: the motor a fan-cooled IEC 132 frame (a finned section extruded along the
frame, cast feet, the ribbed drive-end shield with its bearing cap and V-ring, the fan cowl with its grille, the
terminal box with lid, gland, cable and nameplate, a lifting eye); the pump an end-suction pump (bearing bracket with
oil sight glass and plugs, an open lantern showing the mechanical seal, the casing cover and its bolts, a swept
spiral volute leaving tangentially upwards, flanged suction and discharge nozzles, a pressure gauge); the base plate
stands on a channel frame with machined pads and anchor bolts. There is no guard over the coupling, so that it can
be seen; the lesson says that in a plant one is required. The assembly order: key A, hub A (warmed, set screw), the
spider (optional, locked by hub B – the coupling still drives without it, metal on metal), key B, hub B.
7 theory pages (how the torque gets across, choosing the size, pressure on the legs and twist, the three kinds of
misalignment, what gives way first, vibration and the spider, the shaft and the offset), drawn with the coupling
itself (`theoryFigs.ts`: the working cycle cut across the spider and painted by the stress tool, the spider warming
up beside the size bars, one leg between two jaws, the pump half shifted, tilted and pulled out, the vibration
torque falling as the spider warms), a lesson at three levels, 3 drawings (assembly section through a jaw of each hub with the parts list,
hub A at 2:1 with the bore as datum A and the runout of the outside and the jaw faces, the selection sheet with the
torque chain, a leg between two jaws and the spider, key and misalignment tables).

The Model tab has the analysis panel, each tool built from one configuration (`params.ts`: `analyse(config)` –
power, speed (960 / 1450 / 2900 min⁻¹), KA, the temperature at the spider, the radial offset and the spider grade
92 or 98 Shore A from `SPIDER_GRADES`; the allowed offset scales with √(1500/n) through `misalignmentSpeedFactor`):

- `lab.ts` – Parameters: T·KA·St against T_KN, the start against T_Kmax, the temperature, the offset against what
  the spider takes at this speed, both keys and the speed of the size. A crusher at 60 °C overloads the 92 Shore A
  spider; 22 kW with 98 Shore A holds in the spider but crushes the pump keyway (116 MPa). The spider changes its
  colour and name with the grade.
- `forces.ts` – Forces (drawn on the model at rest, `still`): each jaw of hub A presses the leg in front of it and
  the leg presses the jaw of hub B, on three of the six legs; the torque as a couple in both shafts; the side force
  on each key (2T/d); with an offset, C_r·ΔKr on the shafts of both machines.
- `closeup.ts` – Spider: a bar at every leg shows its load as the coupling turns. An offset moves the jaw of hub B
  along the turn by ΔKr·cos θ, so each driving leg swings by ±k·ΔKr once per turn while the three together still
  carry T (`legLoads`); beyond the squeeze from the torque a leg lifts off its jaw. With no offset in the lab it
  shows 0.10 mm and says so.
- `stress.ts` – FEM: every link the torque passes – the motor shaft (torsion and the standing bending from the
  offset, largest at the bearing), key A, the jaws as short cantilevers (Kt 1.8 at the root, 11 MPa at 7.5 kW), the
  legs against p_KN / St, the jaws and key of hub B, the pump shaft. Plots of the utilisation of each link and of
  the pressure on one leg over a turn. Key B in the ø32 pump shaft is used more than the spider (40 % against 31 %),
  and the texts say so: the catalogue torque of a coupling does not check the keys.
- `mounting.ts` – Mounting: a radial offset and an angle whose shares of the allowed values add up (0.12 mm and
  0.5° are each within the limit, together 124 %); the gap E too small (at 23 mm the jaw tips touch the other hub)
  or too large (less overlap, more pressure); a loose set screw; a hub hammered onto the motor shaft. The pump body
  is posed raised and tilted (×15, ×4), the spider half as much, hub B moved by the true change of E.
- `measure.ts` – Measuring: the gap E = 26 ± 0.5 mm with a jaw-type inside micrometer (5…30 mm,
  `MeasureDef.inside`) over a leg, turning with the coupling; too small or too large is put right by moving hub B.
- `overload.ts` – Overload: the torque grows and every load with it; the spider goes first at T_Kmax / St (317 N·m,
  ×6.4) and the coupling stays fail-safe, then the keyway in hub B on the thin pump shaft (normalised C45, softer
  than the key), hub A, both keys, the keyways in the shafts, the shafts in torsion, the jaws last. With 98 Shore A
  the hub B keyway goes before the spider and the note says the spider is no longer the fuse.
- `fatigue.ts` – Fatigue: the spider after DIN 740-2 – the pulsation of the pump (centrifugal, gear or piston) and
  the once-a-turn swing of the legs from an offset, each × St × Sf (`vibrationFrequencyFactor`, √(f/10)), add up
  against T_KW ≈ 0.26·T_KN; a piston pump (81 %) and the allowed 0.17 mm (45 %) are 126 % together. The pump shaft
  at the end of its keyway in rotating bending after DIN 743 stays about 70 times below its endurance limit.
- `motion.ts` – Working: a direct start (up to 2.3·T), running, a shock (2.2·T), a stop; the pump body lags the
  motor by φ = T / C_T and the spider by half (×3, rigs turned about the axis).

## V-belt drive – `v-belt-drive/` (Learn basics → Belt and chain drives)

The first model of the belt and chain drives folder. The 7.5 kW four-pole motor of the jaw coupling (IEC 132,
1450 min⁻¹, shared through `common/machines.ts`) stands on two slide rails and drives a radial fan through two narrow
V-belts SPA 1400: a ø140 × 2 pulley on the motor, ø200 × 2 on the fan shaft (two pillow blocks on a welded pedestal,
an overhung backward-curved impeller ø500 in a log-spiral housing), both on taper bushes 1610 with the key only as a
reserve. The line of centres rises at 30°, so the fan housing fits above the base; both pulleys turn
anticlockwise seen from the pulley side, so the lower strand is the tight one. A guard is left off, and the
drawing says that in a plant one is required.

An idler (tensioner) runs inside the loop on the slack strand, 60 % of the way to the fan: a grooved SPA pulley ø112
on two 6205-2RS bearings, on a stub ø25 clamped in the slot of an arm bolted to the pedestal (`params.ts`: `IDLER`,
`IDLER_C`; the loop goes round three circles by their outer tangents, `SPAN_NORMALS`, `LOOP_ARCS`). It pushes the
strand out by 12 mm and takes up the run-in stretch, so the motor is not moved again; inside and on the slack side
because a back-side idler bends the belts the wrong way and the tight side carries the pull. It turns as the body
`idler` (same direction as the pulleys). Its 0.7 mm of loop length and the ~3° it takes from the small pulley's arc
are left out of the belt calculation, which stays that of the open drive; the deflection test is on the long tight
span, since the idler splits the slack one. The assembly drawing does not show it yet.

The 3D parts are detailed like the jaw coupling’s machines: phosphated cast pulleys with machined grooves, cast
fillets, a solid web on the small one and five spokes on the large one; taper bushes with two socket set screws, the
empty jacking hole and the size cast in; matte rubber belts with their print; cast pillow blocks with slotted feet,
the bearing insert and its seals; a pedestal welded from plate with openings, gussets and machined pads; angle-iron
frames, lifting lugs, an inlet guard, a drain plug, a nameplate and a rotation arrow on the fan housing; corner
plates on the base frame and a tension scale on each rail.

The design follows the catalogue method for narrow V-belts to DIN 7753 / ISO 4184 (`core/engineering/transmission.ts`:
`beltDatumLength`, `beltCentreDistance`, `wrapAngle`, `arcCorrectionFactor`, `beltsNeeded`, `beltForces`,
`wedgeFriction`, `eulerLimit`): P_d = 7.5 · Ks 1.2 = 9 kW (a fan, 16–24 h); 450 mm wanted → L = 1436 → the standard
1400 mm → a = 431.9 mm; β₁ = 172.0°, c₁ = 0.982 (interpolated in (d₂ − d₁)/a), c₃ = 0.91; the belt rating
5.56 kW + 0.44 for the ratio → 5.36 kW corrected → z = 1.68 → 2. Forces per belt: F_u 423 N, F_c 14.7 N,
F₁ 553 N, F₂ 130 N, static tension T₀ = 0.9 (F₁ + F₂)/2 = 308 N, deflection test 6.9 mm at 20.9–30.5 N, shaft load
1227 N (1841 N with new belts at 1.5 T₀). The method’s tension ratio (F₁ − F_c)/(F₂ − F_c) = 4.67 sits on the
Euler–Eytelwein limit e^(μ′β₁) = 4.66 with μ′ = ln 5 / π (the ratio 5 the method uses at 180°).

Sources: the belt ratings (SPA at 1450 min⁻¹: ø118 4.03 … ø200 9.53 kW), the ratio addition, the arc and length
factors, the service factor and the tension and deflection-test formulas (W = 0.13 kg/m, Y = 26.1 N for SPA) are
from one maker’s DIN/ISO V-belt design manual
(<https://www.allworldmachinery.com/customer/docs/MITSUBOSHI_BELT_VBELT-DIN_DESIGNMAN_V844-E.pdf>); the groove
(bd 11, b 2.75, h 11, e 15, f 10, 34°/38°) is ISO 4183. Estimated, not from a catalogue: the taper bush 1610 sizes
(bore up to 42, 8° taper, 20 N·m screws), the pillow block (centre height 49.2), the fan wheel and housing, the base
frame and the rails; the rating at another speed is scaled linearly from 1450 min⁻¹ (a rough first estimate).

The motor, rails, base, pedestal, pillow blocks, housing, both shafts, the bearing rings and the impeller are fixed;
the keys, pulleys and bushes turn with their bodies, linked as belt wheels (`internal-gear` with the datum diameters:
same direction, n₂ = n₁·d₁/d₂ – the 1 % slip is only in the readouts). The belts do not spin: their printed marks
run round the loop (`beltLoop`, the datum line, 1400 mm) by the motor angle × the datum radius (`PartDef.drive`).
The assembly order: key, pulley, bush on each shaft, then the belts – with the motor moved in, tensioned by the
deflection test, checked with a straightedge. 9 theory pages (why the wedge grips, tight and slack side, how many
belts, tension and the test, the pulley and the fan law, creep and the active arc, the pulleys in one plane, what
gives way first, how long a belt lives – the last four drawn from `loads.ts`, `mounting.ts`, `overload.ts` and
`fatigue.ts`; all drawn with the drive itself in `theoryFigs.ts`: the cut belts in the grooves, the strands coloured
by their pull, the slack strand pushed in for the test, the fan wheel turning, the active arc on the motor pulley, the
Mounting tool's fan shaft from above, the belts painted by the stress tool along the life curve), a lesson at three
levels (with the grip, the misalignment, the overload order and the belt life),
3 drawings (the drive along the
shafts at 1:5 with a, the slope, β₁, the strands and the parts list; the small pulley in half-section with the SPA
groove at 4:1 and the belt in it; the design sheet with the power bars and the strand forces against the slip
limit).

The Model tab has the analysis panel. The running drive is one shared model in `loads.ts` (`beltState(drive, P, k)`):
the belts fitted at k·T₀ run at T_m = k·T₀ / 0.9 with F₁,₂ = T_m ± F_u/2; the grip F_u,max = 2(T_m − F_c)(e − 1)/(e + 1)
over e = e^(μ′β₁) gives the reserve against slip (1.20 = Ks at T₀ and 7.5 kW, 59 N·m) and the active arc
ln((F₁ − F_c)/(F₂ − F_c))/μ′; the vector sum of the strands pulls the shafts together (1306 N), and the fan shaft
with the impeller (14 kg overhung behind the rear bearing) gives the bearing loads (1612 / 334 N) and the L10h of
the insert bearings 208 (97 600 h at the front). `bushGrip` turns the screw torque of a taper bush into its pull,
the pressure on the taper and the torque it holds by friction (273 N·m at 20 N·m on ø38). The tools:

- `lab.ts` – Parameters: power, speed (960 / 1450 / 2900), Ks and the tension k rebuild the drive (`createLab`
  with `mechanismFor`); checks of the belt count, slip, over-tension, the front bearing life, the radial load on
  the motor shaft end against its allowed value at the lever, the belt speed and the fan law when the speed changes.
- `forces.ts` – Forces: the strands (offset outwards so that they are not hidden in the belts), the pull on both
  shafts, and the pillow block reactions with the impeller weight.
- `closeup.ts` – Arc: the tension of the belt as a band round the loop – F₁ kept over the idle arc and changed after
  Euler–Eytelwein over the active arc at the exit of each pulley; a marked piece runs round with the motor and
  shows its tension (`tensionLoop`, `pointAt`).
- `stress.ts` – FEM: the belts (F/A plus the bending E·h/d, most on the small pulley), both shafts (the pull and the
  torque, the keyway notch), the cast-iron hubs (Lamé hoop stress from the bush: 30 N·m on the screws cracks them)
  and the bushes; plots of the utilisation of every link and of the stress in a belt round the loop.
- `mounting.ts` – Mounting: an axial offset of the pulleys and an angle of the fan shaft add up against 0.5°; a mixed
  set (one run-in belt 0.5 % longer), belts levered over the rim, rail bolts left loose. The fan body is posed moved
  and turned (×3), a straight edge lies on the motor pulley, and a top view shows both pulleys.
- `measure.ts` – Measuring: the fan shaft under the insert bearings, ø40 h7, with a micrometer between the pillow
  blocks – unlike a pressed-on seat, the nominal size is good here.
- `overload.ts` – Overload: the belts slip at 59 N·m (×1.2), the motor stalls at its breakdown torque (×2.9), then
  the fan bush (i times the torque) and the motor bush slip, the keys take the torque only after that, and the
  shafts twist at about 2000 N·m – the drive is its own slipping clutch.
- `fatigue.ts` – Fatigue: belt life from the peak force F₁ + bending to the 11th power, calibrated to 25 000 h at
  the model, halved for every 10 °C above 30 °C and collapsing when the belts slip; a plot of the belt and bearing
  lives against the tension. The fan shaft at the front bearing in rotating bending (C45+QT, DIN 743) stays about
  9 times below its endurance limit.
- `motion.ts` – Working: a direct start (the motor runs ahead while the belts slip), running, a stop; the bodies
  change speed through `rates`.

## Roller chain drive – `chain-drive/` (Learn basics → Belt and chain drives)

The second model of the folder. The same 7.5 kW IEC 132 motor, here flange-mounted (B5, FF265 – the `flange`
option of `buildMotor`) on a helical gear unit with i = 7, drives the head drum of a belt conveyor through roller
chain ISO 606 16A-1 (p = 25.4 mm, 88 links with a master link and spring clip) on sprockets z₁ = 19 and z₂ = 38, both
keyed and held by end washers. The gearmotor stands on two slide rails with push screws and a scale; the drum shaft
runs in two pillow blocks (insert bearing 211) on pedestals. The line of centres rises at 15°, the tight side is on
top and the slack side sags by 2 % of its span. No guard is drawn; the drawing says one is required.

The geometry is exact: `params.ts` builds the chain loop (`loopFor`: arc on the small sprocket, the slack run with a
sin² sag parametrised by arc length, arc on the large one, the straight tight run) and bisects the centre distance
so the loop is exactly 88 pitches long with the sag (a = 751.4 mm against 751.7 taut). Every link spans one pitch
and every roller on an arc sits in a seat; the sprocket outlines follow ISO 606 (seat radius 0.505·d₁ + 0.069·∛d₁,
seating angle 140° − 90°/z, tip d·(0.6 + cot(180°/z))·p). The chain is five `InstancedMesh`es (inner and outer
plates, rollers, master link, clip) moved by `PartDef.drive` along the loop by the motor angle × z₁/2π pitches.

The design follows the ACA rating equations behind ISO 10823 (`core/engineering/transmission.ts`:
`sprocketPitchDiameter`, `chainSpeed`, `chainLinks`, `chainCentreDistance`, `chainRating`, `polygonVariation`,
`chordalRise`, `chainForces`, `chainWearLimit`): n₁ = 207.1 min⁻¹, P₁ = 7.2 kW, Ks = 1.0 (an even conveyor); 16A-1
on 19 teeth carries 8.72 kW (link plates govern) – a reserve of 1.21, while 12A would carry 3.7 kW; v = 1.67 m/s,
F = 4321 N, F_c = 7.2 N, the shaft load 4970 N (1.15·F); static safety 12.8 (5.6 at a 2.3× start), joint pressure
24.1 MPa, polygon effect 1.36 %, the wear limit 3 % (+67 mm). Estimated, not from a catalogue: the gear unit, the
pillow block (scaled from the V-belt one), the drum, the pedestals, the frame and the rails.

The motor, gear unit, rails, frame, pedestals, pillow blocks, drum shaft and drum are fixed; keys, sprockets and
washers turn with their bodies, linked as `internal-gear` with z₁ → z₂ (same direction, exact ratio). The assembly
order: key, sprocket, end washer on each shaft, then the chain (closed end of the clip leading, sag set with the
push screws). 9 theory pages (form fit, the polygon effect, choosing the pitch from the rating curves, links, centre
distance and sag, wear and lubrication; then, drawn from the Model-tab tools, the teeth sharing the pull, the
sprockets in one plane, what gives way first and the two lives of a chain; all drawn with the drive itself in
`theoryFigs.ts`, the links coloured one by one: seated on the small sprocket, on the polygon of the rollers, by
their tension, riding up the large sprocket when worn, sagging more and less), a lesson at three levels (with the tooth
share, the overload order, plate fatigue against wear, measuring between the rollers and the alignment), 3 drawings
(the drive along the shafts at 1:5 with a, the slope, β₁, the sag and the parts list; the small sprocket at 1:1 with
its section and a seat with the roller at 3:1; the design sheet with the rating curves of the A series and the
working point).

`loads.ts` (`chainState`) is the running drive shared by the Model-tab tools. A chain is not pretensioned: the slack
side hangs by its own weight, H = q·g·L_h²/(8·f) along its slope plus F_c (122 N at 2 % sag, 1158 N pulled tight to
0.2 %), and F₁ = F + F₂. Both sides pull the small sprocket towards the drum (4549 N, a little over F and under the
1.15·F of the method); the conveyor belt on the drum (a gravity take-up, μ = 0.35 over 180°) pulls the other way
twice as hard, so the drum bearings carry 2236 / 5213 N (L10h of the insert bearings 211 above 90 000 h). The output
shaft of the gear unit is checked against an estimated allowed radial load corrected for the lever. `toothShare`
gives the share q = sin α / sin(α + 360°/z) of the pull a seated roller hands on (0.71 on 19 teeth), and
`jointAllowed` the joint pressure for a long life by the speed. The tools:

- `lab.ts` – Parameters: power, the gear unit ratio (5 / 7 / 10 / 14), Ks and the sag rebuild the drive at the
  model's centre distance (`createLab` with `mechanismFor`); checks of the chain rating (plates or rollers), the
  static safety running and at a start, the joint pressure, the lubrication the speed needs, the gear unit shaft,
  the drum bearings, the grip of the belt on the drum and the sag.
- `forces.ts` – Forces: the two sides at both sprockets (offset outwards), their sum on each shaft, and the drum shaft
  with the chain, the belt, the drum weight and the two bearing reactions; pulled tight, the chain loads the shafts
  at rest too.
- `closeup.ts` – Mesh: the tension of the chain as a band round the loop – F₁ on the tight side, falling tooth by
  tooth by q round the small sprocket, rising round the large one; a marked link runs with the chain
  (`tensionAt`, `teethCarrying`: 7 of the 9 teeth in the wrap carry 90 %).
- `stress.ts` – FEM: both shafts (the pull and the torque, the keyway notch; the drum on its two end discs), the keys
  (120 MPa for the even load of a conveyor), the sprocket teeth by their share of the pull and the chain link in its
  own frame (the plates round their holes with K_t = 2.5, allowed from the plate rating so that their use is the use
  of the rating; the joints; the rollers); plots of the utilisation of every link and of the tension round the loop.
- `mounting.ts` – Mounting: an axial offset and an angle of the drum shaft add up against 1 mm and 1/300; the sag
  pulled tight or hanging at 6 %, the clip with its open end leading, a new chain on hooked sprockets. The drum body
  is posed moved and turned (×5), a straight edge lies on the small sprocket and a line shows the sag set.
- `measure.ts` – Measuring: the chain elongation over 8 pitches of the tight side with a jaw-type inside micrometer
  between the 1st and the 9th roller (187.32 mm new): up to 1.5 % it runs on, up to 3 % a new chain is ordered,
  above it the chain (and hooked sprockets) are replaced at once.
- `overload.ts` – Overload: nothing slips; the gearmotor stalls at ×2.9, then the hub keyways (the large sprocket at
  ×3.1), the keys and the shaft keyways, the chain stretches for good at ×6.4 and breaks at ×12.9, the shafts twist
  – the note recommends a shear pin or a friction torque limiter.
- `fatigue.ts` – Fatigue and wear: the plates from the peak stress at the hole to the 6th power (15 000 h at the
  rating), the wear to 3 % by the joint pressure and the lubrication (drip, by brush ×0.3, dry and dusty ×0.06);
  oiled, the chain wears out (about 20 500 h) before its plates tire; the drum bearings and the drum shaft at the
  front bearing (C45+N, DIN 743, about 3.4 times below its endurance limit).
- `motion.ts` – Working: a direct start (both sprockets together, the whole 2.3·T through the chain), running with
  the polygon effect, a stop (the backstop of an inclined conveyor) and the chain only hanging at rest.

## Relief valve – `relief-valve/` (Learn basics → Springs)

A direct-acting poppet relief valve of a small hydraulic power unit (30 L/min, set to 100 bar), built to teach the
helical compression spring. A 90° hardened cone sits on the sharp edge of a ø8 seat in a steel block 56 × 56 × 66
(P from underneath, T to +x through the round ø11 port, four ø9 bolt holes); a spring of ø4 EN 10270-1 DH wire
(D = 25, n = 7 active, 9 in all, ends closed and ground, L₀ = 70) stands on the collar of the poppet and under an
upper plate guided in the ø31 bore of the bonnet (M36×1.5, AF 41, on a copper sealing ring); an adjusting screw
M16×1.5 × 50 with an 8 mm socket presses the plate and a thin lock nut holds it. Published data: the wire strength
Rm 1740…1930 MPa for ø4.00 DH (IS 4454-1:2001 Table 5, the twin of EN 10270-1), G = 81 500 and E = 206 000 MPa and
the EN 13906-1 formulas; the block, bonnet, poppet and seat, C_d = 0.7 and ρ = 870 kg/m³ are estimated.

Numbers from `core/engineering/springs.ts` (`springRate`, `springStress`, `bergstrasserFactor`, `springSolidLength`,
`springMinGaps`, `springStaticAllowable`, `springBucklingDeflection`, `springSurgeFrequency`) and `hydraulics.ts`
(`poppetFlow`, `poppetLift`): A = 50.27 mm², F₁ = 502.7 N, R = 23.84 N/mm, s₁ = 21.1 mm (L₁ = 48.9); the static check
by EN 13906-1 compares the uncorrected τ₁ = 500 MPa (τ₁k = 614 MPa with k = 1.227) with 0.5·Rm = 870 MPa; solid at
Lc = 36 the wire sees 806 MPa, so the spring is solid-safe; Sa = 4.44 mm; full flow lifts the cone 0.263 mm and the
pressure to 101.25 bar (flow forces left out, as the lesson says); one turn of the screw is 7.1 bar, the range of the
bonnet 30…130 bar stays under the gap limit (140 bar) and solid (161 bar); with guided ends (ν = 0.5) the spring
cannot buckle, on balls only at 35.4 mm, with one end free at 6.5 mm; the coils' natural frequency is 332 Hz.

The block, the seal, the bonnet, the plate, the screw and the nut are static; the poppet and the spring are on the
body `valve` and move through a working cycle by `drive` hooks (`params.ts`: `cycleAt(u)` – the pressure builds,
the valve opens to the full lift, passes the flow and shuts; one turn of the input is one cycle, the lift shown ten
times larger). The assembly order: poppet, spring, plate, sealing ring (optional, locked by the bonnet – the valve
still works but leaks at the thread), bonnet, screw, lock nut. 6 theory pages drawn with the valve itself
(`theoryFigs.ts`: the cut valve with the forces p·A and F and the oil running to T as the pressure builds; the spring
squeezed to solid between its plates beside its F–s line; the coils painted with the shear in the wire; the screw
turning down with the setting it gives; three springs on guided ends, on balls and with one end free, the last
buckling; the cut valve passing more and more flow beside the p–Q curve), a lesson at three levels, 3 drawings (the assembly section at 1:1
with the parts list, the spring at 2:1 with its F–L diagram and data table, the calculation sheet with the setting
against the turns, the p–Q curve and the valve, spring, stress and stability tables). The extra Model-tab tools
come later, as with the other models.

## Belt-driven supercharger – `roots-blower/` (Learn basics → Car parts)

A lobe (Roots type) blower for a V8, the first model of the car parts. All geometry is our own code; the general look
(scoop with three throttles, long snout, toothed pulley) follows the usual drag-racing layout and no file of another
author is used. Two three-lobe rotors 200 mm long, twisted by 60°, on centres 90 mm apart in bores of 120.1 mm, 0.2 mm
between them; equal spur timing gears (m 3, z 30) keep them apart and the input shaft drives the gear by three pins.
Both bodies have their axis towards the back, so a positive speed is clockwise seen from the pulley, as the crankshaft.

What the numbers rest on: published – the bearings 6204 and 6205 (sizes and load ratings), the HTD 8M belt pitch and
the properties of air; calculated – the volume per turn (1.86 l, from the profile), the working point, temperature,
power, forces and bearing lives; estimated – every other size, the 4.6 l engine that fills to 90 %, the leakage
(the speed that covers the slip, with the root of the pressure), the mechanical efficiency 0.9 and the belt's shaft
pull of 1.5 times the turning force. The model is a representative, unbranded unit.

`core/engineering/blowers.ts`: `lobeProfile` with its radii, `lobeBlowerDisplacement`, `blowerFlowM3Min`,
`blowerPowerKw`, `lobeOutletK` (the constant-volume work of a lobe blower), `isentropicOutletK`, `boostBalance` and
`matchBoost` – the pressure at which the engine takes exactly what the blower delivers. At 5000 min⁻¹ of the engine with
the 60/36 pulleys: 8333 min⁻¹, 0.57 bar, 73 °C (60 °C for perfect compression), 32 % more air, 16.3 kW and 18.7 N·m at
the pulley, 40 m/s belt speed, 1364 N of pressure under each rotor; the bearing behind the pulley lasts 5765 h.

- `params.ts` holds every size and `analyse(config)`; `shapes.ts` the castings' building blocks; `common/metals.ts` the
  surfaces. `makeParts(pulleyZ)` draws the pulley of the lab with 32 to 44 teeth.
- `assembly.ts`: 22 steps from the bare casing with its finished rear end. The seats open towards the side a part comes
  from, and a spacer sleeve parts the two bearings of the snout. The snout's seal can be forgotten.
- `lab.ts` (pulley, engine volume and speed, gap; warnings for boost, temperature, belt and rotor speed, bearing life),
  `forces.ts` (pressure, belt, gears, the driven rotor), `closeup.ts` (the pockets coloured by what they are open to).
- 6 theory pages drawn with the model itself, a lesson at three levels, 3 drawings (section with parts list, the rotor
  with its profile, the calculation sheet with boost and power against the engine speed).
- `tests/roots-blower.test.ts` measures the surface gap of every pair of parts whose boxes meet, at five angles; the
  pairs that touch on purpose are listed there. 56 meshes, under 120 000 triangles.

Stress, mounting, measuring, overload and fatigue tools come later, as with the other models. A bypass valve is
explained but not drawn: it sits in the manifold.

## Turbocharger – `turbocharger/` (Learn basics → Car parts)

A turbocharger for a two-litre petrol engine: compressor wheel ø60 (6 + 6 blades), turbine wheel ø54 (10 blades) on an
ø8 shaft, floating bronze bushes, thrust bearing, heat shield, V-band clamp, built-in wastegate with its actuator. The
outside of the two housings, the actuator with its bracket and the hose fitting come from a CC BY model by another author (credit under
Licences and in `CREDITS.txt`); everything inside and all other parts are ours.

What the numbers rest on: published – the properties of air and of exhaust gas; calculated – speed, boost, temperatures,
power, gas pressure, wastegate share, torque, stresses, axial forces; estimated – every size, the efficiencies (compressor
0.74, turbine 0.68, bearings 0.95), the work coefficient 0.7, 900 °C before the turbine, the throat of 450 mm², the intercooler (70 %),
the bush speed (a quarter of the shaft's), the share 0.6 of a flat disc's stress and all limits. The model is a representative, unbranded unit.

`core/engineering/turbos.ts`: `tipSpeed`, `wheelPressureRatio` and its inverse, `compressorOutletK`, `turbineOutletK`, the
two powers, `nozzleFlowKgS` (choked above the critical ratio), `engineAirKgS` and `matchTurbo` – where the turbine's power
equals the compressor's, with the wastegate closed below its setting and just open enough above it. At 5000 min⁻¹ of the engine
and 1 bar: 113 300 min⁻¹, 356 m/s at the rim, 113 °C (51 °C after the intercooler), 14.6 kW, 1.23 N·m, 37 % of the gas past the
wheel, 84 % more air; full boost from 2350 min⁻¹. Without the valve there is no balance above that speed: the shaft runs away.

- **The castings** are cut by `scripts/bake-turbo.mjs` with `manifold-3d` (a dev dependency): the source's shells are closed,
  the scrolls, the wheel contours with their gap, ports and bolt holes subtracted, each part is one closed body. `sizes.json`
  is shared by the script and `params.ts`; the script also writes `outlines.json`, the section the drawings use.
- **Speed on screen**: the slider sets the true speed of a body without parts (`shaft`); the parts belong to `rotor`, turned 20
  times slower through a link, or the blades would only flicker. Every number uses the true speed (`model.ts`).
- `wheels.ts`: the blades. Their feet stand open 0.08 mm inside the hub, because the section fills cut faces and would show any
  buried face as a slit.
- `motion.ts`: the wastegate opening at its setting; `closeup.ts` + `flow.ts`: the two streams; `forces.ts`: axial pull, torque,
  the pull of the blades; `lab.ts`: engine, wastegate, throat, intercooler. The heat shield can be forgotten in the assembly.
- 6 theory pages drawn with the model itself, a lesson at three levels, 3 drawings (section 1:1 with the parts list, the shaft and the
  wheels 2:1, the calculation sheet with three turbine housings).
- `tests/turbocharger.test.ts` intersects every pair of parts as solids (the wheels as the bodies they sweep), also with the
  wastegate open.

## Screw jack – `screw-jack/` (Learn basics → Bolts and threads)

A hand screw jack for 30 kN with a lift of 150 mm, built to teach the power screw. A cast-iron body EN-GJL-250
(a ø200 foot ring, a cone with four ribs up to a ø88 boss, a grease nipple) holds a bronze nut CuSn12 pressed into
its top (ø56 H7/r6, 66 mm high, eleven threads, a collar on the boss) and locked by an M8 grub screw through the
wall. The screw, C45+N with a single-start Tr 32 × 6 thread (ISO 2904), has a head with two ø23 cross holes for the
ø22 × 600 lever and a spigot that carries the cap: the cap rests on a ring ø40 / ø22.5 on the head, does not turn
with the screw and is held by an M6 grub screw in the spigot groove. A stop washer screwed under the foot of the
screw meets the nut at the end of the travel. Published data: the thread sizes (ISO 2904), C45+N (Re 305, Rm 580,
EN 10083-2), the Tetmajer line of E335 (used for C45) and the thrust bearing 51105; the friction (thread 0.10,
collar 0.12), the allowed flank pressure of 10 MPa, the 250 N of the hand and the body, head and cap are estimated.

Numbers from `core/engineering/screws.ts` (`trapezoidalThread`, `screwLeadAngle`, `screwFrictionAngle`,
`screwThreadTorque`, `collarFrictionRadius`, `collarTorque`, `screwEfficiency`, `nutFlankPressure`,
`nutThreadsNeeded`, `columnBuckling`): φ = 3.77°, ρ′ = 5.91° (self-locking), the thread 74.2 N·m and the collar
57.7 N·m, 131.9 N·m in all, 240 N at the 550 mm arm (138 N with a thrust bearing under the cap); the thread
efficiency 38.6 %, the jack 21.7 %; 25 turns for the lift; the nut 9.98 MPa (11 threads, 11 needed); the screw
σ 61.1 and τ 24.2, σv 74.1 MPa (safety 4.1); at full lift L = 265 mm, L_k = 2L, λ = 84.8 in the Tetmajer range,
σ_k = 282 MPa, safety 4.6 (3.5 asked); the lever 120 MPa (safety 1.95). Two starts would lift at φ = 7.5° and
η = 55 % but run down by themselves; a 1.2 m pipe over the lever lifts 68 kN.

The body, the nut and its grub screw are static; the screw, the stop washer and its screw and the lever are on the
body `screw` and turn and climb through a working cycle by `drive` hooks (`params.ts`: `cycleAt(angle)` – up the
whole lift in 25 turns (12.5 with two starts), a pause, down again; one turn of the input is one turn of the screw); the cap and its grub
screw climb without turning. Touching faces are drawn 0.05 mm apart so that the section shows no z-fighting. The
assembly order: nut (pressed with a mandrel), its grub screw, the greased screw from the top, the stop washer and
its screw from underneath, the cap, its grub screw backed off in the groove, the lever; the wrong tools are worked
out from the model (a dry thread, a washer first, a welded cap, a pipe over the lever). 6 theory pages drawn with
the jack itself (`theoryFigs.ts`: the lever going round beside the thread rolled out as a wedge; the load, the hand
and the torque split into thread and collar; the efficiency against the lead angle with the jack held by friction
and, with two starts, running down; the nut cut open with the flanks that carry the load; the screw and the lever
painted with their stresses at full lift; the screw climbing as a column beside the σ_k–λ curve), a lesson at three
levels, 3 drawings (the assembly section at 1:2 with the head and cap at full lift in phantom and the parts list, the
screw at 1:1 with a 5:1 detail of the thread profile, the calculation sheet with the efficiency and hand-force
charts and the thread, torque, nut, screw, buckling and lever tables).

The Model tab has four tools, all built from `mechanismFor(d)` in `index.ts`. The lab (`lab.ts`) sets the load, the
friction of the thread (0.06–0.18), a plain ring or the 51105 bearing under the cap, one or two starts, the lift and
where the hand pushes (up to 1.5 m, a pipe over the lever); two starts rebuild the screw and the nut with a thread of
two helices (`helicalThread` with `starts`) and the cycle with the 12 mm lead. The forces (`forces.ts`, drawn on the
jack wound down) show on the screw the load, the nut holding it up, the thread and the collar resisting the turn and
the lever pushing the head round; on the lever the hand and the two edges of the cross hole (a beam on two supports:
R₁ − R₂ = F_h, about ten times the hand); on the nut and the body the thread, the boss, the floor and its friction;
going down they reverse. The stresses (`stress.ts`) paint the screw with σv (compression and torsion between the
head and the nut, handed over through the nut, nothing below it), the nut with its flank pressure and the lever with
its bending, at the pose the model stands in, with the σv along the screw and σ along the lever as plots. The
overload (`overload.ts`): the nut reaches 10 MPa at 30.1 kN, one man can no longer turn it at 31.3 kN, the lever
yields at 58.6 kN, the screw at 123.5 kN, it buckles at full lift at 138.6 kN, and the bronze flanks (Rp0,2 140 MPa,
EN 1982) would be crushed only at 421 kN.

## Shrink-fitted gear – `press-fit/` (Learn basics → Keys and splines)

A spur gear m 3, z 60, b 40 of 42CrMo4+QT (a rim with a ø150 bore, a 14 mm web with six ø20 holes on ø118, a hub
ø85 × 60) shrunk onto the overhung end of a C45+QT shaft ø50 H7/s6 beside a bearing 6210 in a cast-iron pedestal
(axis height 100), with no key: the fit alone passes 420 N·m (11 kW at 250 min⁻¹). The shaft has a ø58 shoulder for
the hub face, a lead-in chamfer, a 3 × 1 groove in the middle of the seat and an oil duct (ø6 along the axis from the
end, ø4 out to the groove) tapped G 1/8 at the end and closed by a plug, for taking the gear off with oil. Published
data: the ISO 286 limits for 30 < d ≤ 80 (H7 0/+25, s6 +43/+59 µm), the bearing 6210, the method of DIN 7190 and the
steel's E 210 000 MPa, ν 0.3, α 11·10⁻⁶ 1/K; the friction (0.15 in service, 0.10 for pressing), the roughness
(Rz 4 / 6.3), the yield strengths used (650, 430 MPa), the 250 °C limit and the oil pressure are estimated.

Numbers from `core/engineering/fits.ts` (`shaftLimits`, `holeLimits`, `fitInterference`, `smoothingLoss`,
`fitCompliance`, `fitPressure`, `hubStresses`, `hubStressAt`, `slipTorque`, `axialFitForce`,
`interferenceForTorque`, `shrinkTemperature`, `boreGrowth`): δ 18 … 59 µm, 4.1 µm lost to the roughness, 0.728 µm
per MPa, p 19.1 … 75.4 MPa; the torque to slip 640 N·m at the smallest fit (safety 1.52 ≥ 1.5; 2531 N·m at the
largest), 25.6 kN held along the axis; at the largest fit the hoop stress at the bore 155 MPa, σt − σr 230 MPa
(safety 2.82), the shaft 75 MPa (5.7); heating to 218 °C (59 µm plus 50 µm play); pressed on cold 17 … 67 kN; oil at
100 MPa for removal. r6 holds only 225 N·m at its smallest interference, u6 would need 267 °C.

The pedestal is static; the shaft and the plug are on the body `shaft`, the gear on its own body `hub` coupled to it
(so that a tool can later show it slipping). The bore is drawn 0.1 mm over the seat. The assembly order: the
pedestal, the shaft slid into the bearing by hand, the gear heated to 220 °C and held against the shoulder until it
grips (a cold hammer and a gas torch are the wrong tools), the plug; removal with the oil pump and a puller. 6 theory
pages drawn with the model (`theoryFigs.ts`: the gear held off its seat beside the tolerance zones; the section
painted by σt − σr beside the Lamé curves as the interference sweeps the fit; the gear end on with the tooth force
against the friction round the bore until it slips; the gear heated (a thermal picture), slid on and cooled; pressed
on cold with the force along the seat; the oil filling the duct and the seat before the puller draws it off), a
lesson at three levels, 3 drawings (the assembly at 1:1 with a local section of the shaft end, the detail X at 5:1
of the seat and the parts list; the gear at 1:1 with the bore H7, its datum, cylindricity and the gear data; the
calculation sheet with the tolerance zones, the Lamé stresses, the torque against the interference and the tables).
The Model tab has five tools, all built from `mechanismFor(j)` in `index.ts` (`FitConfig` now carries the zone,
the power, μ, the hub diameter and KA). The lab (`lab.ts`) sets the zone n6 … u6, the power, μ (0.08 pressed on
greased, 0.12 joined with pressure oil, 0.15 shrunk degreased – the model, 0.2; DIN 7190 ranges, estimated), the hub
ø65 … ø90 (rebuilds the gear) and KA, with seven presets; r6 slips, n6 has no grip at all, u6 needs 267 °C. With equal
steels σt − σr at the bore is δ·E / d whatever the hub: a thin hub grips less but is not stressed more. Forces
(`forces.ts`): on the gear Ft and Fr at the top and eight friction arrows round the bore (Σ 2T / d = 16.8 kN); on the
shaft the friction back, the motor couple and the tooth force handed over; the pressure as eight radial arrows; the
second bearing is out of the picture, so no reactions. Stresses (`stress.ts`): the hub by Lamé (σt − σr), the shaft
under the seat uniformly at p with an estimated ×1.6 peak at the hub edges, bending over the bearing and torsion
outside, the loaded tooth root (YF 2.3, estimated); plots through the hub wall and along the shaft. Overload
(`overload.ts`): the loosest pair slips at 640 N·m, the tightest at 2531, the shaft yields at the bearing at 3377,
a tooth breaks at 4226 (Rm 900). Motion `jam` (`motion.ts`): the gear stops with the jammed machine while the shaft
turns on (hub rate 0), a yellow line across the shaft end and the hub face parts and the edge of the bore glows; the
line on the hub is put back in line with the shaft's at the start of every run.

## Splined joint – `splined-hub/` (Learn basics → Keys and splines)

A sliding spur gear m 3, z 40, b 24 of 16MnCr5 (case-hardened, estimated) on a straight-sided spline ISO 14 –
8 × 42 × 48 (medium series, B 8, centred on d) of a 41Cr4+QT shaft, in a two-shaft gearbox: the hub 54 mm with a
ø72 collar and a 10 × ø60 groove for a fork, the fork on a ø16 rail with a ball detent in two notches, an end
washer ø56 × 5 with an M10 screw, a bearing 6208 in a cast-iron wall, and an output shaft 135 mm away with a gear
z 50 on a key 12 × 8. The fork shifts the gear 40 mm between in mesh and neutral. Published data: the ISO 14
sizes and the sliding fit (d H7/f7, D H10/a11, B H11/d10, the hub hardened after broaching), the ISO 286 limits,
the ISO 14 symmetry 0.015 (IT7), the bearing and the steel of the shaft; the chamfer 0.4, the share φ 0.75, the
allowable pressures (fixed 100, shifted stopped 40, under load 10 MPa), μ 0.12 on the flanks and the gear steel are
estimated.

Numbers from `core/engineering/keys.ts` (`straightSplineFor`, `splineBearingPressure`, `splineShearStress`,
`splineShiftForce`, `keyBearingPressure`): 420 N·m (11 kW at 250 min⁻¹), dm 45, h′ 2.2, 18.7 kN on all the flanks,
3.1 kN on one; p 26.2 MPa (safety 1.53 shifted stopped, 0.38 under load, 3.82 fixed), 35 mm of hub would do, the
hub takes 641 N·m; shear 7.2 MPa, the shaft at d 28.9 MPa; 2.24 kN to shift under load; one key 12 × 8 in the same
hub 159 MPa; the clearances d 25 … 75, D 320 … 580, B 40 … 188 µm, a turning play of 0.10 … 0.48° and 0.11 …
0.50 mm more backlash at the teeth; the mesh 7.0 / 2.5 kN, the output 200 min⁻¹ and 525 N·m.

The wall, the rail and the fork are static (the fork drawn at x 53, in mesh); the shaft and the washer are on the body
`shaft`, the gear on `hub` coupled to it, the output shaft and its gear on `out` (external gear 40/50). The assembly
order: the output shaft and its gear, the splined shaft, the gear slid on by hand (a hammer is wrong), the fork let
down into the groove, the rail through the wall and the fork (without the detent the gear creeps), the washer and
its screw (M10, 49 N·m). 5 theory pages drawn with the model (`theoryFigs.ts`: the gear slid onto the splines beside
the eight flank forces; the joint cut open beside the zones of d, B and D; the shaft stopping, the fork shifting the
gear to neutral and back, starting again; the flanks painted by p / p_allowed as the torque grows, beside p against
the hub length; the gear rocking in the play of B, ×20, beside one key), a lesson at three levels, 3 drawings (the
assembly in section A–A with the neutral position dashed and section B–B of the spline at 2:1, the parts list; the
gear with its splined bore, datum A on d, the symmetry and run-out, the gear and spline data; the calculation sheet
with p against the hub length, the tolerance zones, the spline against one key and the tables).

Model-tab tools (the entry is `mechanismFor(j)`; the configuration also carries the ISO 14 series, μ of the flanks
and KA, which multiplies the torque the joint carries; the 3D model keeps its 8 × 42 × 48 and its 54 mm hub):

- Lab (`lab.ts`): the power, the hub length 24 … 90, the way the hub sits (fixed / shifted stopped / under load),
  the light or the medium series, μ 0.06 / 0.12 / 0.18 and KA, with seven presets. Under load the spline fails
  (S 0.38), a 30 mm hub, the light series (49 MPa), KA 2 and 22 kW are over the 40 MPa allowed stopped.
- Forces (`forces.ts`, still): on the gear the mesh force Ft / Fr and the eight flank forces of the shaft round the
  bore (8 × 2.33 kN, their torque is T); on the shaft the same back, the motor couple and the mesh force handed
  over; shifting: the force on the fork's boss, μ·2T / dm = 2.24 kN under load against a few newtons stopped, and
  the friction of the flanks; on the mate the mesh force the other way.
- Stresses (`stress.ts`): two pictures – the flanks painted by p against p allowed, with the pressure falling along
  the hub from K·p at the drive end (K = 1 + 0.25·L / d, estimated: 1.32 for the model), and the strength – the
  shaft twisted up to the hub and handing the torque over along it, bent over its bearing (σv 72 MPa on the ø40
  journal), the loaded tooth of the gear (224 MPa). The spline of the shaft is split every 8 mm along its length so
  that the paint follows the hand-over. The plot `curvesPlot` is shared from `common/study.ts`.
- Overload (`overload.ts`): the flanks wear when shifted at 641 N·m and even fixed at 1604, a gear tooth breaks at
  1653, the shaft yields at its bearing at 3270; the flanks would be crushed only at about 7160 N·m.
- Motion `shift` (`motion.ts`): run, stop, the gear and the fork 40 mm out, the shaft running in neutral while the
  output stands, stop, back in, start. Coming back the gear turns by less than half a pitch inside its body
  (`rotation.z`) so that its teeth land in the mate's gaps, as chamfered teeth do; it is put back when the motion
  stops.

## Plain bearing – `plain-bearing/` (Learn basics → Bearings)

A plummer block with an oil ring: a hydrodynamic journal bearing ø80 × 60 (B/D 0.75) under 10 kN at 1000 min⁻¹ on
ISO VG 68, in a cast-iron housing 280 high and 120 long on a foot 400 × 110 with two slots for M20, the cap held by
two M16 × 70, 8.8 (VDI 2230, 70 % of the yield, μ 0.12: 180 N·m). Two steel shells ø100 lined with 1.5 mm of
SnSb8Cu4 white metal (ISO 4381), the lower one carrying, the upper one with a 70° window for a brass ring ø130 × 8 ×
10 that hangs on the shaft and dips 10 mm into about 0.4 l of oil; a C45+QT shaft ø80 g6 / ø70, seals at both ends,
a sight glass and a drain plug. Published data: the ISO 286 limits (bore +0.070 / +0.090, g6 −10 / −29 µm: a
clearance of 80 … 119 µm, ψ 1.24 ‰), the ISO 3448 viscosity grades, the DIN 31652-1 housing area A = π·H·(B_H +
H/2) and the white metal; α 15 W/(m²·K), the ring slip 0.5, h_lim 7 µm, p_lim 5 MPa and T_lim 80 °C are estimated.

Numbers from `core/engineering/plainBearings.ts`: the film is solved from the Reynolds equation on a 96 × 10 grid
(`solveFilm`, the film cut off where the pressure would fall below ambient, checked against the Raimondi–Boyd tables for L/D 1 in
`tests/plain-bearings.test.ts`), tabulated against ε (`filmTable`) and read back from So (`filmFor`); the viscosity
from ISO VG by Ubbelohde–Walther (`oilViscosityNu`); the working point from the heat balance μ·F·v = α·A·(T − T_a)
(`heatBalance`); the transition speed where h₀ = h_lim (`transitionSpeed`). The model: p̄ 2.08 MPa, v 4.19 m/s, the
oil at 71 °C (η 0.0162 Pa·s), So 1.90, ε 0.74, β 40°, h₀ 12.8 µm (1.8 × h_lim), μ 0.0034, 141 W of friction,
1.35 N·m, 0.61 l/min drawn through the gap (80 % leaves at the sides), p_max 6.4 MPa, mixed friction below 417 min⁻¹.
Cold (30 °C) it starts on a 32.9 µm film with 572 W of friction; at 1500 min⁻¹ the oil would reach 88 °C – over
T_lim; VG 32 thins the film to 10.2 µm.

The housing, the shells, the seals, the cap, the bolts and the oil are static (only the base is pre-installed in the
assembly); the shaft is on the body `shaft`, the ring on `ring` 25 mm below it, driven on its bore (internal gear
40/130, which is the slip). The assembly order: the lower shell, the shaft lowered by crane onto the oiled shell
(pushing it in over the dry white metal is wrong), the split ring screwed round the shaft, the upper shell, the
seals, the cap, the bolts to 180 N·m in turn, the oil to the line (too much or VG 22 is wrong). 7 theory pages drawn
with the model (`theoryFigs.ts`: the bearing cut across as it starts, beside the journal in its clearance ×250 with
the film pressure round it; the speed sweeping So along ε(So); the warm-up from cold over five hours with the housing
coloured by its temperature; the ring cut through, carrying oil dots up; μ against n with the mixed-friction field;
after the tools, the load climbing 10 → 46 kN with the lower lining cut across and painted by p / σ0.2(T) beside a
ladder of the overload's failure loads, and the lower shell seen from above painted by the stress tool's own field
for B = 30 … 90 mm beside p across the width), a lesson at three levels with 6 more questions on the tools (what
gives way first, the pressure across the width, peak against mean, the cap bolts, oil whirl at a light load, the
lining softening with heat), 3 drawings (the assembly in section A–A along the shaft and B–B across it through the
ring, the parts list; the lower shell with the lining, the window and the joint face; the calculation sheet with the
heat balance, h₀ against n, the polar pressure plot and the tables).

Model-tab tools (the entry is `mechanismFor(j)`; the configuration also carries α of the housing, and the slider of
the speed follows the lab's n; the 3D model keeps its ø80 × 60 shells). `film.ts` places the film of a working point
in the housing: the Reynolds field solved again at its ε (cached), ψ round the shaft axis from straight up towards
+z, the way the shaft turns, the thinnest film at ψ_F + β – its pressure sums to the load (tested):

- Lab (`lab.ts`): the load 2 … 30 kN, n 100 … 3000, VG 22 … 100, ψ 0.8 / 1.24 / 1.6 / 2.0 / 3.0 ‰, B 30 … 90, the
  air 10 … 50 °C and α 8 / 15 / 30 W/(m²·K), with nine presets. 20 kN falls under h_lim (6.9 µm), so does 20 kN at
  100 min⁻¹ (4.8 µm); 3000 min⁻¹ runs at 129 °C (102 °C even with α 30); VG 22 and B 40 keep a thin margin; a
  50 °C room reaches 83 °C; 2 kN leaves ε 0.33 – under the 0.4 of oil whirl. The lining's yield σ0.2(T) is
  estimated at 45 MPa cold, 25 MPa at 100 °C.
- Forces (`forces.ts`, still): on the shaft the load, the film pressure every 10° at mid-width (the length follows
  p, the peak 6.4 MPa), the drag μ·F = 34 N and the couple of the drive; on the shell the same back and the housing;
  on the housing the foot F/2 each; the cap bolts' preload 70 kN in a group of its own (it would dwarf the load);
  the ring's weight 2.9 N on the top of the shaft.
  The load can be turned towards the cap: the film then sits in the upper shell with its window and the cap bolts
  carry F/2 each (a warning).
- Pressure (`stress.ts`): the lining of the lower shell painted by the film (the back is left out; its bore face is
  split every 3 mm across the width so that the paint can follow the pressure to the sides), the scale
  σ0.2(T) / 2; plots round the bore (p and h with h_lim, from the bottom with the turn) and across the width at the
  peak against F / (B·D). The film carries over 199°, the peak 3.1 times the mean, 17° past the bottom.
- Overload (`overload.ts`, each load finds its temperature again): mixed friction at 19.8 kN, p̄ over 5 MPa at 24,
  the oil over 80 °C at 25.8, the white metal yields under the peak at 31.0, the film is 3 µm (seizure, estimated)
  at 43.7 kN.
- Motion `start` (`motion.ts`): at rest on the white metal, a cold start that floats above 68 min⁻¹, the warm-up
  (1.7 h worked out in 30 s steps with the heat capacity of the iron and the oil, shown in 5 s), running warm, and a
  warm stop that falls into mixed friction below 417 min⁻¹. The ring follows the shaft 0.6 s late.

## Superbike – `superbike/`

The featured model and current focus: [superbike.md](superbike.md).

## Shared – `mechanisms/common/`

`discMicrometer.ts` (3D disc micrometer), `sketch.ts` (hand-drawn sketch pen), `tools.ts` (standard ways to mount
and remove parts), `drafting.ts` (shared drawing helpers: bilingual notes, balloons, parts list, data tables, extra
hatch patterns, `chart` for the curves of a calculation sheet), `plot.ts` (axes and curves for the notebook graphs), `pedestal.ts` (a bearing pedestal, whole or split into a
lower half and a cap, for the shaft models), `machines.ts` (the detailed IEC 132 motor, on feet or with the FF265 flange, and the plate, rod and bolt
helpers the drives share).

## Teasers

None. The catalogue lists only models that can be opened: the planned entries ("coming soon") and the folders
that had only planned entries (mechanisms, fluids, motors, structures) were taken out, with their pictures.
