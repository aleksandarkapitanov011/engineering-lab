# Education framework

`src/core/education` describes the teaching content of a mechanism at three levels, so every new model comes
with the same structure and the same checks. It is pure data and checks; the Theory tab shows it
(`src/tabs/lesson.ts`) when a mechanism sets `lesson`.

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

## In the app

1. `Mechanism.lesson?: LessonDef` is optional, so models without one keep working unchanged.
2. The Theory tab keeps the notebook pages (`theory`, the illustrated part of the lesson) and adds five pages
   after them: *Lesson: the essentials* (`what`, `purpose`, `components`, `principle`, `sequence`), *Lesson: in
   practice* (`applications` … `maintenance`), *Formulas*, *Worked problems* and *Practice problems*.
3. A level switch on the contents page and on every lesson page shows `lessonAt(lesson, level)`; the choice is
   saved (`storage.level()`), for every model.
4. The self-check takes the lesson's questions at the chosen level instead of `quiz`; its best score is kept per
   level. Set `quiz: lesson.quiz` on the mechanism, so the data checks see the same questions.
5. A practice problem has an answer field (decimal comma or point) checked with `isExerciseAnswerRight`, a hint
   and the explanation.

The machine element folders of Learn basics (bolts and threads, keys and splines, shafts, bearings, couplings) are the first models
with a lesson.
