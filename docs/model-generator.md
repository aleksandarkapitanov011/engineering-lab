# Model generator

`scripts/create-model.mjs` writes the skeleton of a new mechanism, so an agent can start on the engineering
instead of the boilerplate.

```
node scripts/create-model.mjs <id> [--type gear-pair|single-shaft] [--category <folder>]
                                   [--title-bg "…"] [--title-en "…"] [--dry-run]
```

`npm run model:create -- <id>` will call it once the script line is added to `package.json` (held back while
Codex's branch also changes `package.json`).

## What it writes

| File | Content |
|---|---|
| `src/mechanisms/<id>/params.ts` | dimensions as specs of `src/core/engineering` (`GearSpec`, `ShaftSpec`) |
| `kinematics.ts` | bodies and links |
| `parts.ts` | placeholder geometry built from the params (to be replaced by `src/components3d` builders) |
| `assembly.ts` | an order that `validateSteps` accepts |
| `drawings/index.ts` | one sheet with a tappable note |
| `theory.ts`, `quiz.ts` | one page, three questions |
| `lesson.ts` | a `LessonDef` (docs/education-framework.md) with a worked example recomputed by the engineering library |
| `index.ts` | the `Mechanism`, with `STATUS = 'draft'` |
| `tests/<id>.test.ts` | data checks, lesson checks, every part builds, registered only when ready |
| `docs/models/<id>.md` | the checklist of what is left |

Templates: `gear-pair` (two shafts, an external gear pair) and `single-shaft` (one rotating shaft with a disc).
A new template is a new branch in the template functions of the script and a line in `TYPES`.

## Safety

- The id must be kebab-case, not used by another mechanism folder, and the category must be registered.
- The identifier made from the id (`planetary-gear` → `planetaryGear`) must not be a TypeScript reserved word (`class`, `switch`, `enum`, …) and must not collide with a name the generated `index.ts` and test, or `src/mechanisms/index.ts`, already bind (`theory`, `quiz`, `lesson`, `checkMechanism`, `registerEntry`, …). The check reads the templates themselves, so it follows them when they change.
  A teaser with the same id is allowed (the model will replace it) and is reported.
- It never overwrites: if any of the files exists, nothing is written.
- `--dry-run` prints the files and writes nothing.
- It does **not** register the model. Every placeholder text carries `[draft]`; `tests/quality.test.ts` fails on
  a registered mechanism that still has one, and the generated test fails if the model is registered while
  `STATUS` is `'draft'`.
- No dependencies beyond Node; the generated code uses only the existing interfaces.

## From a one-line brief to a finished model

1. `node scripts/create-model.mjs <id> --type … --title-bg … --title-en …`
2. Real numbers in `params.ts` (with sources), kinematics, parts from `src/components3d`.
3. Content: theory, quiz, lesson at three levels, drawings.
4. Geometry checks and a look in the browser; `STATUS = 'ready'`; register; tests and build.
