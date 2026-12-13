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

For every edge of every triangle of the new meshes, cast a ray (`Raycaster`, `far` = edge length) against all
other top-level meshes (skip outline children). Group the hits by mesh pair and print a few hit points in mm.
Any hit that is not an intended contact is a bug. It is slow: check one pose per call (browser tools time out
after about 45 s). Check the rest pose and the extreme poses of every motion that moves the parts.

## Finding pieces of a mesh

Weld vertices by rounded position, union-find over triangles, then a bounding box per connected piece. This is how
the brake pedal, the gear lever and the loose wires of the source model were found.

## Tips

- Hide the playback panel for screenshots: set `display: none` on the `.control-panel` that holds `.speed-col`.
- Hide parts with `scene.parts.get(id).wrapper.visible = false`.
