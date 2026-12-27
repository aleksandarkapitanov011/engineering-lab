# Delivering a complete mechanism from one request

Use this workflow for a new playable mechanism or for promoting a catalogue teaser. A name is enough
to start. Respect a narrower explicit request, such as a study of one part. The agent owns every phase
through verification and handoff. Continue between phases without waiting for another prompt.

## 1. Establish the design

Read the project rules, [architecture](architecture.md), [data model](data-model.md),
[implementation checklist](adding-a-mechanism.md), relevant domain notes and the closest working model
and its callers. Use one branch from current main per model and one owner for shared catalogue edits.
Reuse a teaser's ID, category and access setting. Check for an existing implementation first.

Derive a short brief and give the owner a few lines in Bulgarian before coding. Choose a representative
unbranded variant when unspecified. Record its learning objective, input and output, dimensions, units,
coordinate system, assumptions, sources and expected results in the model note. Distinguish estimated
dimensions from published data. Ask only about a decision that materially changes the requested design
and cannot be resolved from the project. Continue independent work while waiting.

Use the following checklist in a local task note for larger models. Keep the current step, files,
test results, unresolved issues and next action there so another session can resume without replaying
the conversation. Commit durable engineering facts in docs. Keep scratch captures out of the repository.

## 2. Establish the physics before detailing the surfaces

- [ ] Define the parts list, fixed supports, axes, constraints, motion limits, intended contacts,
      clearances and assembly dependencies. Choose one source of dimensions for geometry, calculations,
      drawings and exercises.
- [ ] Calculate a reference case independently. Test direction, ratios, units, limits and a stopped
      state. Check a full cycle and any singular positions. Explain idealisations in the lesson.
- [ ] Select the applicable experiments. For a drive, show torque and speed or tooth contact.
      For a linkage, show displacement and dead centres. For a fluid machine, show the flow path
      and pressure assumptions. Include an interactive experiment with a prediction and a result.
      Use the existing optional panels where they express the physics correctly.
- [ ] Prefer procedural geometry. Check commercial reuse, modification and attribution terms before
      importing any asset. Record the licence and credit. Keep required files local and cacheable.

## 3. Deliver the four tabs together

Follow [Adding a mechanism](adding-a-mechanism.md) for the module layout. Work through every row.
A preview, unconnected mock-up or placeholder lesson is still work in progress.

| Surface | What the learner must be able to do |
|---|---|
| Catalogue | Find the correct bilingual card, see the preview and open the registered model. |
| Model | Start, stop and vary speed, follow motion and readouts, inspect parts, use standard views, labels, section and exploded view. Inspect fasteners, supports and clearances from both sides. |
| Assemble | Build and dismantle the mechanism, try an invalid step and understand why it fails. Include realistic tool choices where relevant. Check the ghost materials, order, completion and restart. |
| Drawing | Read the assembly and relevant part dimensions, open numbered notes, and relate the section and parts list to the 3D model. |
| Theory | Follow an illustrated explanation, work through a numerical example, explore a failure or incorrect setup, and answer a quiz with explanations. |

Write all visible content in Bulgarian and English, including diagrams and generated labels.
Check small-screen readability and keep all mechanism-specific logic in the mechanism module.
Document any unsupported feature explicitly. Do not invent results for missing physics.

## 4. Check, repair and repeat

1. Run `npm run model:check -- <id>` using the exact catalogue ID. This also runs the shared catalogue
   checks and English-mode suite. A missing ID or teaser fails. Add model-specific Vitest cases for
   the engineering reference, motion and known failure modes. See [Testing](testing.md).
2. Open `/#/m/<id>/model`, then `assemble`, `drawing` and `theory` on a narrow portrait viewport and
   in landscape. Exercise both languages, touch controls, tab switching and return to the catalogue.
   Inspect the console and check for clipped text, missing assets and broken links.
3. Use [browser collision checks](browser-debugging.md) at rest, intermediate and extreme poses,
   throughout representative cycles and at parameter limits. Include assembly paths and hidden
   surfaces. Check both edge directions and visually inspect joints for floating parts and holes.
   Name intentional contacts. Record sampled poses separately from continuous clearance proofs.
4. Check the production preview after loading the assets once, then reload offline. Follow
   [Deployment](deploy.md) for PWA versus Android behaviour. Record device or emulation, load time,
   frame rate while moving and any performance regressions that were measured.
5. Repair each defect and rerun affected checks. Before every commit run `npx vitest run` and
   `npm run build` on the final changes. Keep one visible improvement per commit. Include relevant
   docs and tests. Push your own branch; never `main` without the owner's word.

## 5. Handoff

Report in Bulgarian with the preview, branch and commits, changes by file, assumptions, checks and
results, intended contacts and outstanding limitations. If a browser or device was unavailable, name
the unverified views and poses in the report and commit. Keep unfinished items visible when handing
off. A passing structural check alone cannot establish mechanical accuracy or visual quality.

## Example of expanding a short request

For a planetary gearbox, reuse `planetary`. A possible teaching case has a fixed ring, sun input and
carrier output with 24 sun teeth, 18 teeth per planet, a 60-tooth ring and three equally spaced planets.
Check the tooth relation 60 = 24 + 2 × 18 and equal spacing (60 + 24) / 3 = 28. With ideal rigid gears,
700 rpm at the sun gives 200 rpm at the carrier in the same direction. Test that result, animate planet
spin and orbit, check tooth phasing, show the three axes on the assembly drawing and let the learner
predict the carrier speed. These are example design choices for a future model.
