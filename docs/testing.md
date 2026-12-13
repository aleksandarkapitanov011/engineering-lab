# Testing

`npx vitest run` – 23 files, 279 tests (December 2026). `npm run build` type-checks the tests too (strict).

| File | Covers |
|---|---|
| `kinematics.test.ts` | n₂ = n₁·z₁/z₂, directions, idler and internal meshes, inconsistent loops, involute gears mesh without overlap |
| `assembly.test.ts` | order rules, completion, scoring, step validation |
| `fem2d.test.ts` | patch test and a cantilever against theory |
| `forces`, `stress`, `mounting`, `measure`, `closeup`, `slip` | gear panels against hand calculations |
| `gearbox-mesh.test.ts` | the teeth of both gearbox stages never overlap in 3D while turning |
| `helical-bevel`, `bevel-gear`, `drawings`, `gearbox-drawings` | models and drawings |
| `i18n.test.ts` | no Cyrillic in English mode |
| `catalogue`, `previews`, `lab`, `cinematic` | catalogue, pictures, parameter lab, cinematic look |
| `superbike-motion.test.ts` | bump, braking (pads, dive, brake light, caption), gear change (drum, dog rings), steering, rear brake pushrod stroke and pedal, gear lever and shift arm |
| `superbike-forces`, `superbike-theory`, `superbike-drawings` | the superbike's panels, notebook and sheets |

Tests run without a DOM: canvas textures and decals are left out when there is no `document`.

3D collisions are not unit-tested; they are checked in the browser ([browser-debugging.md](browser-debugging.md)).
