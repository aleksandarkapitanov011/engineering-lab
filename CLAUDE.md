# CLAUDE.md

The rules, commands and commit format for this project are in [AGENTS.md](AGENTS.md) – follow them.
The architecture notes are in [docs/](docs/README.md).

For a new model, use the shared [end-to-end workflow](docs/model-workflow.md) even when the owner supplies only its name.

The owner works from a phone through cloud sessions: follow [docs/cloud-work.md](docs/cloud-work.md).

Claude Code specifics:

- Talk to the owner in **Bulgarian**; code, comments, docs and commit messages are in English.
- The dev server is the `dev` entry of `.claude/launch.json` (port 5174); check changes in the built-in browser.
- In dev builds `window.__lab = { viewer, scene }` exposes the 3D scene – see [docs/browser-debugging.md](docs/browser-debugging.md).
- Long JavaScript checks in the browser time out after 45 s: run one pose per call.
