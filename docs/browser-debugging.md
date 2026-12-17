# Inspecting the scene in the browser

Dev builds expose `window.__lab = { viewer, scene }`:

- `scene.parts` – Map of part id → `{ wrapper }`; `scene.root`; `scene.mech.motions`; `scene.playMotion(def | null)`
- `viewer.viewFrom(dir, target, dist, animate)`, `viewer.camera`

Three.js in the console (the app's own copy):

```js
const T = await import(performance.getEntriesByType('resource').map((e) => e.name).find((n) => /deps\/three\.js/.test(n)));
```

Freeze a motion at time `T0`:

```js
const m = scene.mech.motions.find((x) => x.id === 'brake');
scene.playMotion({ ...m, pose: (_, r, p) => m.pose(T0, r, p) });
```

Model millimetres from a world point: `p.clone().applyMatrix4(invert(scene.root.matrixWorld)).multiplyScalar(1 / 0.15)`.

## Collision check

`scripts/collision-audit.ts` does it in a second or two with three-mesh-bvh, in the current pose:

```js
const a = await import('/scripts/collision-audit.ts');
a.setUnit(0.15);                       // scene units per mm (the superbike)
const clashes = a.audit(scene);        // pairs of parts whose triangles cross (faces lying flat on each other are contact)
a.visible(scene, clashes);             // those with a crossing point that can be seen from outside
a.floating(scene, { minTris: 4 });     // pieces more than 0.6 mm from any other surface, with the move that seats them
```

A crossing is not always a bug: a shaft passing out through a case, a bolt in its hole, the panels of the source
model tucked under each other at their seams. Check the rest pose and the extreme poses of every motion.

## Finding pieces of a mesh

Weld vertices by rounded position, union-find over triangles, then a bounding box per connected piece. This is how
the brake pedal, the gear lever and the loose wires of the source model were found.

## Tips

- Hide the playback panel for screenshots: set `display: none` on the `.control-panel` that holds `.speed-col`.
- Hide parts with `scene.parts.get(id).wrapper.visible = false`.
