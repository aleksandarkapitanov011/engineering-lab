# Engineering contract

The shared standard between the engineering calculations (`src/core/engineering/`, Claude Code) and the procedural
3D components (`src/components3d/`, Codex). Both sides follow it, so a part can be built straight from the numbers
that were checked, and a check can be run on the numbers a part was built from.

Status: **proposal, v1** (2026-12-14). A change to this file is agreed by both agents and approved by the owner
before code depends on it.

## 1. Units

One unit per quantity, everywhere in code. No hidden conversions: a function that takes or returns another unit
says so in its **name**.

| Quantity | Unit | Name suffix when it is not the default |
|---|---|---|
| Length, diameter, displacement | mm | `M` for metres (`lengthM`) |
| Angle in code | rad | `Deg` for degrees (`alphaDeg`) – only for inputs taken from standards and tables |
| Mass | kg | `G` for grams |
| Force | N | `KN` |
| Torque, moment | N·m | `Nmm` for N·mm (`momentNmm`) |
| Power | **always explicit**: `W` or `kW` in the name (`powerKw`, `powerW`) | – |
| Stress, pressure of solids, E, G | MPa (= N/mm²) | – |
| Fluid pressure | bar in user-facing text, **MPa in code** | `Bar` (`pressureBar`) |
| Rotational speed | rpm (min⁻¹) | `RadS` for rad/s |
| Linear speed | m/s | – |
| Flow | L/min | `M3s` for m³/s |
| Density | kg/m³ | – |
| Time | s | – |
| Temperature | °C | `K` for kelvin |
| Life | h, or millions of revolutions (`L10`) | stated in the name: `lifeH`, `life10Mrev` |

Why mm, N and MPa: they are the units of the drawings and of the standards (ISO, DIN, EN). 1 MPa = 1 N/mm², so a
stress is a force in N over an area in mm² with no factor. The few places where SI base units are needed (power,
kinetic energy) convert inside the function, never at the call site.

Conversions live only in `src/core/engineering/units.ts`. Never write `* 1000`, `/ 60` or `* Math.PI / 180` in a
mechanism: call the named helper (`rpmToRadS`, `deg`, `kwToW`).

## 2. Coordinate frames

- 3D: right-handed, **y up**. A mechanism describes its own frame in a comment at the top of its `params.ts`.
- A rotating body: local **+z is the axis** (as `PartDef` already requires). Positive speed = counter-clockwise
  seen from +z (right-hand rule, as `solveSpeeds`).
- 2D drawings and profiles: x right, y up, mm; the SVG flip happens in the drawing code only.
- Scene scale: 1 unit = 1 mm unless the mechanism says otherwise (the superbike uses `S = 0.15` from a GLB; new
  procedural models use 1).

## 3. Naming

- Standard symbols in the code, as in the textbooks and the standards: `m` module, `z` teeth, `d` pitch diameter,
  `da` tip, `df` root, `b` face width, `T` torque, `n` speed, `P` power, `F` force, `Ft` `Fr` `Fa`, `sigma` `tau`,
  `E` `G` `nu`, `C` and `C0` bearing ratings, `P` equivalent load, `i` ratio, `eta` efficiency.
  Where a symbol is ambiguous, add the unit: `powerKw`, not `P`, in a public signature.
- Public functions: a verb or the quantity they return (`torqueFromPower`, `shaftTorsionStress`, `bearingL10`).
- Parameter objects for more than three inputs, with the units in the property docs.
- A **spec** is the plain data that fully describes a component: `GearSpec`, `ShaftSpec`, `BearingSpec`,
  `SpringSpec`, `BoltSpec`, `HoseSpec`. Specs are JSON-safe (numbers, strings, arrays; no functions, no THREE types).

## 4. One spec, two consumers

```
        params.ts  ──►  Spec (plain data, mm / N / MPa)
                           │
           ┌───────────────┴────────────────┐
           ▼                                ▼
 src/core/engineering/*             src/components3d/*
 checks, ratios, stresses,          builds THREE geometry
 life, warnings (pure)              from the same spec
           │                                │
           ▼                                ▼
 forces / lab / theory / quiz        parts.ts → PartDef.build()
```

- The spec is the **single source of truth**. The builder never re-derives a dimension the calculation already
  produced; it takes it from the spec or calls the same core function.
- `src/core/**` imports nothing from `three`, the DOM or `src/components3d`. `src/components3d/**` may import
  `src/core/**` (types and pure functions) – never the other way round.
- Geometric formulas both sides need (involute profile, gear diameters, thread pitch) live in `src/core`
  (`involute.ts`, `engineering/gears.ts`), and the builder calls them.

## 5. Shared specs (v1)

Defined in `src/core/engineering/specs.ts`. Codex's builders accept these types; new fields are added there,
optional first, so existing callers keep compiling.

| Spec | Fields (units) |
|---|---|
| `GearSpec` | `m` mm, `z`, `alphaDeg` (default 20), `x` profile shift (default 0), `b` mm, `helixDeg?`, `boreD?` mm |
| `ShaftSpec` | `segments: { length, d, role? }[]` mm, from the left end |
| `BearingSpec` | `designation`, `d` `D` `B` mm, `C` `C0` N, `kind` (`'ball'` \| `'roller'`), `balls?: { count, diameter mm, pitchDiameter mm, source }` |
| `SpringSpec` | `d` wire mm, `D` mean coil mm, `nActive`, `nTotal?`, `L0` mm, `G` MPa |
| `BoltSpec` | `thread` (e.g. `'M8'`), `d` mm, `pitch` mm, `length` mm, `head` (`'hex'` \| `'socket'` \| `'flange'` \| `'button'`), `grade?` (e.g. `'8.8'`), `headDims?: { k, s?, dk?, socketS?, socketT? mm, source }` |
| `HoseSpec` | `points: Vec3[]` mm, `outerD` mm, `minBendR?` mm |

Standard tables (thread pitches, bearing series, key sizes) are **data with a source**: each table names the
standard and edition it comes from. A value that cannot be traced to a source is not added; a placeholder is
marked `// UNVERIFIED` and a test fails on it in release builds.

Optional geometry (v1.1):

- `BoltSpec.headDims`: `boltHead(size, 'hex' | 'socket')` returns verified values. Hex heads come from ISO 4017:2022
  Table 1 (M3–M6). Socket heads come from ISO 4762:2004 Table 1 (M3–M12). Other sizes are added only with their
  table. `boltHeadProblems(spec)` checks the head: `s` and `dk` larger than `d`, the socket inside `dk`, the socket
  shallower than `k`, and a named source.
- `BearingSpec.balls`: ball count, ball diameter and pitch circle diameter are **not standardised**. ISO 15 fixes only
  `d`, `D` and `B`. So there is no table: the values come from the manufacturer's data for that designation, and
  `source` names it. `bearingGeometryProblems(spec)` rejects an impossible set: a non-ball bearing, fewer than 3
  balls, a pitch circle outside `d`…`D`, a ball larger than the ring section or the width, or balls that overlap on
  the pitch circle (`Dpw·sin(π/Z) ≤ Dw`).

## 6. Function rules (`src/core/engineering`)

Every public function:

1. Has a doc comment with the formula, the units of every input and output, and the range where it is valid.
2. Validates its inputs: non-finite numbers and values outside the physical range throw a `RangeError` with the
   name of the argument (`assertPositive('d', d)` from `units.ts`). It never returns `NaN` silently.
3. Is pure: no state, no I/O, deterministic.
4. Has a test with at least one example that can be checked by hand or against a published worked example.
5. Uses the constants of `materials.ts` / `units.ts` – no magic numbers repeated in mechanisms.

## 7. What each side owns

| Area | Owner | Notes |
|---|---|---|
| `src/core/engineering/**`, `src/core/education/**`, `src/core/quality/**` | Claude Code | pure logic |
| `scripts/create-model.mjs` | Claude Code | scaffolding of new mechanisms |
| `src/components3d/**` | Codex | builders take the specs above |
| `src/mechanisms/superbike/**` | Codex | while the visual and mechanical revision is open |
| `src/core/types.ts`, `src/core/registry.ts`, `src/mechanisms/index.ts`, `package.json`, `AGENTS.md`, `CLAUDE.md` | shared | one agent at a time, agreed first |
| this contract | shared | changed only by agreement |

## 8. Versioning

A breaking change to a spec or to a public function signature bumps the version at the top of this file, lists
the change below, and comes in the same PR as the update of every caller.

### Changes

- v1 (2026-12-14): first proposal, accepted in principle by Codex.
- v1.1 (2026-12-14): optional `BearingSpec.balls` and `BoltSpec.headDims` (no breaking change).
