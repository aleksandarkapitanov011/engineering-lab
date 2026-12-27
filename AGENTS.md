# AGENTS.md – working on Engineering Lab

Read this first. It applies to every coding agent (Claude Code, GPT/Codex agents, others) and to people.
The architecture and the detailed notes are in [`docs/`](docs/README.md).

## What this is

Engineering Lab is a mobile-first, offline, bilingual (Bulgarian / English) interactive 3D lab that teaches how
machine elements and mechanisms work. Vite + TypeScript + Three.js, no UI framework; Capacitor for Android.
Every mechanism opens in four tabs: **Model** (animated 3D), **Assemble** (assembly game), **Drawing** (SVG
technical drawings) and **Theory** (a spiral notebook with a quiz).

Finished models: spur gear pair, bevel gear pair, two-stage helical-bevel gearbox and the **superbike** (a V4
sports motorcycle, the featured model and where most current work happens). See [docs/mechanisms.md](docs/mechanisms.md).

## New model requests

When the owner names a mechanism to build, follow [the complete model workflow](docs/model-workflow.md)
from design through all four tabs, testing, repair and handoff in the same task. A short request is enough.
Read the applicable code and callers first. Give the owner a short plan in Bulgarian before editing.
Use English for code, comments, documentation and commit messages. Respect explicit scope limits.

## Commands

```bash
npm install
npm run dev            # Vite with --host (agents' preview config uses port 5174: .claude/launch.json)
npm run model:check -- <id>  # verify the requested playable ID, tab contracts and translations
npx vitest run         # unit tests – must pass before every commit
npm run build          # tsc --noEmit (strict, tests included) + vite build – must pass before every commit
```

Superbike URLs in the dev server: `http://localhost:5174/#/m/superbike/model` (also `/assemble`, `/drawing`, `/theory`).

## Rules (non-negotiable)

1. **Bilingual.** Every user-visible string is Bulgarian + English (`LText = { bg, en }`, or the shell's
   `src/i18n/index.ts`). `tests/i18n.test.ts` fails on any Cyrillic letter in English mode. In English strings
   inside single quotes use `’`, not `'`. Some English captions are matched by tests: keep them ASCII.
2. **No maker's name or logo** anywhere – not in the model, the text, the drawings or file names shown to users.
3. **Nothing runs through anything else.** New or moved geometry is checked for collisions at rest and in every
   motion (bump, braking, gear change, steering). How: [docs/browser-debugging.md](docs/browser-debugging.md).
   Intended contacts (a bolt through its bracket, a hose in its fitting) are fine; say so in the commit.
4. **Mechanism code stays a data module.** The shell, the tabs and the 3D engine only know the `Mechanism`
   interface (`src/core/types.ts`). Do not add mechanism-specific code to `src/app`, `src/tabs` or `src/three`.
5. **`src/core` has no DOM and no WebGL** (pure logic, unit-tested).
6. **Tests and build pass** before every commit (`npx vitest run`, `npm run build`).
7. **Push your own branch, never `main`.** Every push to `main` publishes the live app: merging and publishing need
   the owner’s word each time. No force push. See [docs/cloud-work.md](docs/cloud-work.md).

## Commits

- One visible improvement per commit, on your own branch.
- Long English message: a subject like `Superbike: the gear lever moves at every gear change …`, a blank line,
  then a bullet list of what changed and what was checked.
- Author:
  ```bash
  git -c user.name=aleksandarkapitanov011 -c user.email=aleksandarkapitanov011@users.noreply.github.com commit
  ```
- Line endings: `.gitattributes` keeps LF (CRLF only for `.bat` / `.cmd`).

## Working in parallel with other agents

- Two agents never edit the same files at the same time. Split by area (e.g. one on `src/mechanisms/superbike/`,
  another on a new mechanism folder) or work on separate branches and merge.
- Pull before you start; keep commits small so merges stay easy.
- When you learn something non-obvious about the architecture, update the matching file in `docs/` in the same
  commit, so the next agent knows it too.

## Code conventions

- TypeScript strict with `noUnusedLocals`. Prefer `Array.from(x)` to spreading an `ArrayLike`.
- Geometry is built in millimetres and scaled to scene units at the end (superbike: `S = 0.15`).
- Superbike GLB geometry is **shared and cached** (`userData.keep = true`): clone a geometry before changing it.
- Comments explain *why* and *what it represents*, in plain English, like the existing files: every module
  starts with a doc comment describing the part or system it builds.
- Materials come from the `MaterialKit` passed to `build()` (`src/three/materials.ts`) or `superbike/look.ts`
  (`anodised`, `rubber`, `smoke`) so the assembly game's ghost kit keeps working.
