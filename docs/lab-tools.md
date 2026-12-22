# Lab tools

From the repository root run `npm ci`, then `npx playwright install chromium`
once or set CHROMIUM_BIN to a local Chromium executable. Run
`npm run lab:check -- spur-gear` to check the launcher, asset tools, published
GLBs, Vitest suite, production build and the selected mechanism in Chromium.
The [Blender export test](blender-pipeline.md) runs if Blender is installed.
For a new draft see [model generation](model-generator.md).

## Geometry and browser checks

Import surfaceGap from tests/helpers/clearance.ts in a mechanism test. Pass two
visible static mesh groups after applying the pose, plus scene units per mm
(default 1). The helper builds world-space BVHs on copies. A zero gap includes
designed contact. Complete containment, untested poses, flexible skins and
assembly trajectories need separate checks. See tests/clearance.test.ts for
a five-pose example. BVH and browser dependencies stay outside the app bundle.

After a build, `npm run lab:browser -- spur-gear` caches the app in a fresh
browser context per language, disconnects, reloads and captures all four
tabs at 390 × 844 and 844 × 390 in coverage/browser/spur-gear. Check these
images for clipping and visual defects. The script checks tab content, page
exceptions, HTTP errors, document overflow and Cyrillic in English. It does
not measure real phone performance.

## Preparing assets

- `npm run asset:import -- UID path/to/download.glb "Changes made"` accepts a
  GLB obtained through Sketchfab's authorised download flow. The online step
  reads public metadata and accepts downloadable CC BY 4.0 or CC0 entries.
  It stages source.glb and credit.json with a SHA-256 digest under
  assets-src/sketchfab/UID and refuses to replace an existing folder.
  Verify that the file matches the listing, review third-party rights,
  remove branding and supply attribution in public/models/CREDITS.txt
  and the bilingual interface before shipping. Metadata alone cannot prove
  the origin of the supplied file. No account tokens go into the app.
- `npm run asset:check` runs the Khronos validator on public/models/*.glb.
  Pass a single file after `--` to check a candidate. Meshopt data is also
  decoded and checked in memory. Inspect warnings and unsupported extensions.
  The separate Blender validator checks authoring intent against expected.json.
- `npm run asset:ktx2 -- input.png output.ktx2 color` encodes a standalone
  mipmapped UASTC map. Use normal for tangent normals and linear for data.
  Supply dimensions divisible by four. Keep the source. Compare size and
  appearance before adopting a map. KTX2 maps need a local Basis transcoder
  in their consuming renderer. Existing assets are not replaced automatically.

The browser check also opens cinematic mode offline, checks the studio maps
finished decoding and saves a studio image in both languages. The floor uses
the local Three.js Basis transcoder. See [studio maps](three-engine.md).
