# Offline, PWA, deployment and Android

## Installable web app

- `public/manifest.webmanifest`, icons in `public/icons/` (drawn by `scripts/icons.mjs`).
- `vite.config.ts` emits `sw.js` listing every built file. Cache name `el-<hash>` changes with the content.
- Big models (`public/models/`) are not fetched on install: they are cached on first use in `el-models`, which
  survives app updates (the model URL carries its own version).
- Navigation is network-first (`cache: no-store`); offline it falls back to the cached page.
- `main.ts` looks for an update whenever the app becomes visible and reloads once on `controllerchange`.
- The native Android app does not register the service worker.
- `index.html` has a static intro and an Open Graph card (`public/og-image.jpg`) for link previews.

## GitHub Pages

`.github/workflows/pages.yml`: on every push to `main` it runs `npm ci`, `npx vitest run`, `npm run build` and
publishes `dist/`. One-time setup: Settings → Pages → Source: "GitHub Actions".

## Android (Capacitor)

`capacitor.config.ts`: appId `com.engineeringlab.app`, webDir `dist`, background `#131518`.
`npm run cap:sync`, then Android Studio or `cd android && ./gradlew assembleDebug` (JDK 21, SDK 36).
APK: `android/app/build/outputs/apk/debug/app-debug.apk`. iOS can be added later with `@capacitor/ios`.

## Superbike model file

`npm run model:superbike` runs `scripts/compress-model.mjs`: the source GLB in `assets-src/` (not in git) →
`public/models/superbike.glb` (meshopt, simplified to about a third of the triangles, node names kept because
the app finds its parts by them). Then `node scripts/bake-model.mjs superbike` builds the parts from it into
`public/models/superbike.pack`, the file phones download.

The fighter jet goes the same way: `node scripts/compress-jet.mjs` (source `assets-src/fighter_jet.glb`; it also cuts the
parts, leaves the weapons out and paints the insignia over), then `node scripts/bake-model.mjs fighter-jet`.
The script also writes `jet-cockpit.glb`, the cockpit shown alone: `node scripts/bake-model.mjs jet-cockpit`.
Its engine alone is built in code only: `node scripts/bake-model.mjs jet-engine`.

The formula car: `node scripts/compress-formula.mjs <source.glb>` (the source stays outside the repository; it also cuts the
one skin into panels, `scripts/cut-formula.mjs`), then `node scripts/bake-model.mjs formula-car`.
Its engine is made from numbers, Node only: `node scripts/cast-engine.mjs` (about 15 s) → `formula-engine.glb`,
`node scripts/draw-engine.mjs` → the outlines of its drawings, `node scripts/shell-engine.mjs` (about 50 s) →
`formula-engine-outside.glb`, the light outside for the whole car; then `bake-model.mjs formula-engine` and `formula-car`.

`node scripts/bake-turbo.mjs` (about 16 s, Node only) cuts the castings of the turbocharger out of
`assets-src/car_turbocharger.glb` into `public/models/turbocharger.glb`, and writes the outlines of its drawings.
`node scripts/bake-car-suspension.mjs` (about 10 s, Node only, no source file) makes `public/models/car-suspension.glb` from its sizes.
