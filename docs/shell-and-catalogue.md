# Shell and catalogue

## `src/app/shell.ts`

- Home screen (catalogue) and the mechanism view with a bottom bar of four numbered tabs.
- **Hash router:** `#/` (complex models), `#/basics` (learn basics), `#/c/<folder>`, `#/m/<mechId>/<tab>`,
  tab = `model | assemble | drawing | theory`.
- Top bar: square hairline buttons, folder / tab breadcrumb, БГ / EN switch, theme. The home screen shows the
  version (`__APP_VERSION__`: commit and build date, set by `vite.config.ts`).
- Home in two parts, switched by two big tabs under the top bar: **Complex models** (whole machines; a big
  featured card – the last complex entry with `featured: true` wins, now the track bike – then its folders) and
  **Learn basics** (the library: a head with the counts of models, drawings and questions, then its folders).
  A folder's back button returns to its part.

## Registry (`src/core/registry.ts`, `src/mechanisms/index.ts`)

- `registerCategory({ id, title, subtitle, thumbnail, preview, section })`; `section` is `'complex'` or
  `'basics'` (the default). Folders in order: `vehicles` (complex), then `gears`, `mechanisms`, `fluids`,
  `motors`, `structures` (basics). `categoriesIn(section)` and `sectionOf(folderId)` read them.
- `registerEntry(mechanism | teaser)`. Teasers are entries with a 3D picture and "coming soon".
- Picture builders for folders and teasers: `previews.ts`, `libraryPreviews.ts`, `domainPreviews.ts`,
  `vehiclePreviews.ts`, `morePreviews.ts`, `basicsPreviews.ts` (small procedural models, rendered once).

## Catalogue pictures (`src/three/thumbs.ts`)

Shipped images in `public/pictures` (listed in `src/three/pictures.json`), so a phone shows a card without
starting WebGL or downloading a big model. They are made in the dev build with `?pictures`; their version is
`__PICTURES_VERSION__`.

## UI pieces (`src/ui`)

- `dom.ts` – `h()` hyperscript helper (no framework)
- `sheet.ts` – non-modal bottom sheet (collapse to its title bar, close with ×)
- `backdrop.ts` + `blueprint.ts` – menu background: a generated one-ink engineering drawing that cross-fades every minute
- `landscape.ts` – full-screen landscape on phones (`immersive` class; Capacitor screen-orientation plugin)
- `callouts.ts` – part labels in two columns with hairline leaders
- `icons.ts` – inline line icons (no emoji); `logo.ts` – the gear logo
- `svgdraw.ts`, `gdt.ts`, `kinematic.ts` – drawing kit (see [tabs.md](tabs.md))
- `notebook.ts`, `illus.ts`, `illus3d.ts` – theory notebook helpers; `micrometer.ts` – micrometer scale
