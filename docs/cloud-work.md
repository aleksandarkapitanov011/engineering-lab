# Working from the cloud

The owner writes the prompts from a phone and the work runs in cloud sessions, one task per session. A session
starts from a fresh clone, so everything it must know is in this repository, and everything worth keeping must be
pushed.

## For the owner

Open Claude Code on the phone, choose the repository `engineering-lab` and write what is wanted in a sentence or
two. To go on with something unfinished, name its branch (for example `claude/basics-library`).

## Rules for the session

1. **Language.** Talk to the owner in Bulgarian, briefly and in plain words. Code, docs and commits are in English.
2. **Branch.** Work on your own branch from the current `main`, or on the branch the owner names. Push it after
   every commit, without asking: what is not pushed is lost with the session.
3. **`main` is the live app.** Every push to it publishes the site ([deploy.md](deploy.md)). Merging, publishing or
   anything else that changes `main` needs the owner's word each time. No force push, no rewritten history.
4. **Shared interfaces.** A new field in `src/core/types.ts` needs the owner's agreement first.
5. **Light on the phone.** No scenery, road or background round the models. Show a picture of a new 3D look before
   building all of it.
6. **Resources.** New assets must allow commercial use, with their credit in `public/models/CREDITS.txt`. No makers'
   names or logos, no paid services, no keys or passwords in the repository: it is public.
7. **One improvement at a time.** The owner looks at each before the next one starts.
8. **Tests** are never skipped or weakened. `npx vitest run` and `npm run build` pass before every commit.

## Setting up

```bash
npm ci
npx playwright install chromium   # only for checks in a browser
```

- The scripts look for Microsoft Edge. `scripts/bake-model.mjs` takes another browser from `CHROMIUM_BIN`
  (the path of its program).
- `public/models/superbike.pack` is baked from the model's sources (`scripts/model-sources.mjs`): when they change,
  run `node scripts/bake-model.mjs` before the tests.
- `scripts/bake-flow.mjs` (the air flow) needs Edge and a graphics card: run it on the owner's computer.

## Showing the result

The owner cannot open the session's `localhost`. Show pictures at phone size (375 x 812), in both languages when
there is new text, and say what they show. A cloud machine usually has no graphics card, so its frames per second say
nothing about a phone: count triangles and draw calls instead, and say what was not tried on a real phone.
