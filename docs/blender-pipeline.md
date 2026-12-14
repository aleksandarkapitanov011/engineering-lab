# Blender pipeline (background Python → GLB → validation)

Codex and Claude Code can build or convert 3D parts in Blender without opening its window.
Everything lives in `scripts/blender/`; no model of the app is touched by it.

| File | What it does |
|---|---|
| `blender.mjs` | Finds Blender and runs a Python file in it: `--background --factory-startup --python-exit-code 1`, so add-ons and user preferences cannot change the result and a Python error is exit 1. |
| `test_scene.py` | A small test assembly: generated geometry, five PBR materials, names, hierarchy and `partId` extras, exported as GLB with an `.expected.json` description. |
| `validate-glb.mjs` | Checks a GLB file and, with the description, its structure. |
| `out/` | Output of manual runs; ignored by Git. |

```powershell
node scripts/blender/blender.mjs --version
node scripts/blender/blender.mjs scripts/blender/test_scene.py -- scripts/blender/out/test_assembly.glb scripts/blender/out/test_assembly.png
node scripts/blender/validate-glb.mjs scripts/blender/out/test_assembly.glb
```

The second argument of `test_scene.py` is optional: a studio render (sky light, three suns)
for a person to look at the materials. Lights and camera are added after the export and are
not in the GLB.

## Finding Blender

`BLENDER_BIN`, then `PATH`, then the standard install folders
(`%ProgramFiles%\Blender Foundation\Blender <version>\blender.exe` on Windows, newest first).
On this computer Blender 5.3.1 is found in `C:\Program Files\Blender Foundation\Blender 5.3`
without any change to `PATH`.

## Rules for a Blender script

- Start from `bpy.ops.wm.read_factory_settings(use_empty=True)`; never open a user `.blend` without a reason.
- 1 Blender unit = 1 m (glTF). Write sizes in mm and multiply by `MM = 0.001`.
- Build Z-up as Blender does and export with `export_yup=True`; the validator checks a known long part comes out along Y.
- Name every object as the part it is; set `obj['partId']` and export with `export_extras=True`.
  Parents become glTF node parents, so build the hierarchy the app needs.
- Materials: Principled BSDF only (base colour, metallic, roughness, optional textures), which maps
  1:1 to glTF metallic-roughness. Base colours are linear; metals take their measured reflectance.
- Smooth shading with `mesh.set_sharp_from_angle(...)` keeps round walls smooth and edges crisp.
- Write the description of what you built next to the GLB and validate against it.

## What the validator checks

- GLB 2.0 header and length, JSON chunk, self-contained (no external buffers or images), buffer views in range.
- Every expected node with its exact name and parent, no unexpected or duplicate node.
- Each mesh node: its material and `partId`, and the triangle count Blender reported.
- Materials: base colour, metallic and roughness within 0.001 of what was authored; factors in 0..1; no empty texture.
- Geometry: POSITION, NORMAL and indices on every primitive, triangles only, an index count that is a multiple of 3, finite positions,
  finite unit normals (one per position), indices in range, no zero-area triangle. A broken primitive is reported, never thrown.
- Units and axes: the scene is under 10 m across (catches a missing mm → m conversion) and Y is up.

`tests/blender-pipeline.test.ts` proves each check rejects a broken file, without Blender. Where
Blender is installed it also runs `test_scene.py` and validates its export; elsewhere (CI) that
test is skipped.

The Khronos glTF Validator (`gltf-validator`, Apache-2.0) is not installed: it would add a
dependency. It is a useful second opinion once a GLB goes into `public/models/`.
