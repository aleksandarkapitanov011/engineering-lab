# Adding a mechanism

Use this checklist within the [complete model workflow](model-workflow.md).

1. New folder `src/mechanisms/<id>/`.
2. `params.ts`: every dimension in one place (mm); describe the world frame in a comment.
3. `parts.ts`: `PartDef[]` with `build({ materials })`, `body`, bilingual `meta`, `explode`, optionally `approach`, `spin`, `fixed`.
4. Kinematics: `bodies` (origin, axis, arrow) and `links`, `input`, `output`, `readouts`.
5. `assembly.ts`: steps with `requires`, `hint`, `removeHint`, `mount` / `dismount` tool choices, `optional`
   (forgettable key). Add a test calling `validateSteps()`.
6. `drawings/`: `{ id, title, render(), notes }` with the kit in `src/ui/svgdraw.ts` and `src/ui/gdt.ts`.
7. `theory.ts` (pages with notebook markup and `illustration(host)`) and `quiz.ts`.
8. Optional: `lab`, `forces`, `closeUp`, `stress` (FEM with `src/core/fem2d.ts`), `flow` (CFD), `heat` (temperatures over time), `mounting`, `measure`,
   `motions`, `closer`, `toggles`, `paint`, `preload`, `coverSketch`, `preview`, `cover`.
9. `index.ts` exports the `Mechanism` with `category`, `camera`, `section`, `maxInputRpm`, `thumbnail`.
10. Register it in `src/mechanisms/index.ts` with `registerEntry(...)` and remove its teaser.
    A new folder needs `registerCategory(...)`.
11. English: inline `en` or a dictionary (`registerDictionary`); `tests/i18n.test.ts` catches what is missing.

Templates: `spur-gear/` (every feature, procedural) and `superbike/` (an outside model plus motions).
The root [README.md](../README.md) has the long version of this list.
