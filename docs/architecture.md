# Architecture

## Folders

```
src/
  main.ts          entry: font, CSS, registers the mechanisms (import './mechanisms'), starts the Shell, service worker
  app/             shell.ts (catalogue + mechanism view with 4 tabs, hash router), context.ts (TabView / TabSpec),
                   loading.ts (loading screen for a mechanism whose model is downloaded first)
  core/            pure logic – no DOM, no WebGL
    types.ts         the Mechanism data model
    registry.ts      catalogue folders and entries
    kinematics.ts    signed speed of every body (gear meshes, couplings)
    assembly.ts      assembly order engine, validation, stars
    involute.ts      involute gear math (outline, dimensions, span W_k, contact ratio)
    heat.ts          Heat conduction between cells: implicit steps, banded Cholesky kept while only the heat changes
    fem2d.ts         2D FEM: plane stress, CST triangles; Jacobi-preconditioned CG, or K = L·D·Lᵀ for many loads on one part
    entitlements.ts  isPro() seam for paid features (always false for now)
    storage.ts       localStorage wrapper
  three/           3D engine shared by all mechanisms (see three-engine.md)
  tabs/            the four tabs, generic over Mechanism (see tabs.md)
  ui/              DOM helper h(), icons, bottom sheet, SVG drafting kit, notebook, micrometer, menu backdrop
  i18n/index.ts    every shell string in bg + en
  components3d/    machine elements built from engineering specs and the caller’s material kit
  mechanisms/      one folder per mechanism + index.ts (the registry) + catalogue preview builders
  styles/          main.css, notebook.css
tests/             Vitest
android/           Capacitor Android project
scripts/           compress-model.mjs (superbike GLB), bake-model.mjs (finished superbike.pack), icons.mjs,
                   bake-flow.mjs + cfd/ (the air round the superbike: superbike.flow), bake-turbo.mjs (the turbocharger's castings),
                   bake-car-suspension.mjs + car-suspension/ (the suspension's parts from its sizes, and their clearances),
                   cast-engine.mjs + formula-engine/ (the formula car's engine from its dimensions)
public/            manifest, icons, models/superbike.pack (finished parts) and .glb (original), pictures/ (shipped catalogue pictures)
```

About 41 000 lines of TypeScript. The biggest files are `src/tabs/model.ts` (~1 570 lines),
`src/three/mechanismScene.ts` (~840) and `src/three/viewer.ts` (~700).

## Layers

`core` ← `three` ← `tabs` ← `app`. Mechanism modules depend on `core`, on `three` helpers (`geom`, `materials`)
and on `ui` drawing helpers (`svgdraw`, `illus`), never on `tabs` or `app`.

**A mechanism is a data module.** The shell, the tabs and the 3D engine know only the `Mechanism` interface
([data-model.md](data-model.md)). A new mechanism is a new folder plus one `registerEntry(...)` line in
`src/mechanisms/index.ts`; the shell never changes.

## Opening a mechanism

1. `main.ts` imports `./mechanisms`: `registerCategory` and `registerEntry` fill the registry.
2. The Shell draws the catalogue; choosing a model sets `location.hash = #/m/<id>/model`.
3. The router (`hashchange`) finds the mechanism. If it has `preload` (the superbike downloads its GLB), the
   loading screen shows a rev counter that follows the download, plus `loadingTips`.
4. The Model tab creates a `Viewer` (WebGL context) and a `MechanismScene`, which calls every `part.build({ materials })`.
5. Each frame `solveSpeeds()` gives the speed of every kinematic body and the scene turns them. A playing motion
   calls its `pose(t, rig, part)`.
6. Rendering is on demand (only when something moves). The WebGL context is created when a 3D tab is shown
   and released when it is hidden.
