# Education framework

`src/core/education` describes the teaching content of a mechanism at three levels, so every new model comes
with the same structure and the same checks. It is pure data and checks; nothing in the app shows it yet.

## Levels

| Level | For | What it adds |
|---|---|---|
| `beginner` | pupils, enthusiasts | what it is, what it is for, the parts, the principle in words |
| `intermediate` | students, technicians | the formulas, worked examples, failures and maintenance |
| `engineer` | engineers | sizing, standards, limits of the theory, diagnostics |

Every item has a `level` (default `beginner`). `lessonAt(lesson, level)` returns what a user at that level sees:
everything up to and including it.

## A lesson (`LessonDef`)

- `sections`: paragraphs for `what`, `purpose`, `components`, `principle`, `sequence`, `applications`,
  `advantages`, `disadvantages`, `failures`, `diagnostics`, `maintenance`. The first four are required.
- `formulas`: the expression as printed, each symbol with its meaning and unit, the level, the source when it is
  not elementary.
- `examples`: given values, the steps in words, the printed answer and a `compute()` that recomputes it with
  `src/core/engineering`. A printed answer that does not match the computed one fails the tests.
- `exercises`: the user enters a number; `solve()` gives the expected one, `isExerciseAnswerRight()` applies the
  tolerance (2 % by default).
- `quiz`: the existing `QuizQuestion` with a `level`; at least one question per level.

`checkLesson(lesson)` returns the problems; the model generator writes a test that calls it.

## Proposed integration (needs approval: it changes the shared `Mechanism` type and the Theory tab)

1. `Mechanism.lesson?: LessonDef`, optional, so existing models keep compiling.
2. The Theory tab gets a level switch (saved in settings) and reads `lessonAt(lesson, level)`; the notebook pages
   (`theory`) stay as they are and become the illustrated part of the lesson.
3. The Quiz tab picks questions at the chosen level from `lesson.quiz` when there is one, else from `quiz`.
4. Exercises get a small answer field with the check and the explanation.

Until then a new model keeps its lesson in `lesson.ts` and the tests check it.
