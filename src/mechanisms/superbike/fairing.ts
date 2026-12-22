/**
 * The fairing's fasteners: light aluminium button-head screws with their washers (they show on both the red
 * paint and the black), where the side panels are held to the nose, the belly and the brackets inside, as on
 * a race fairing. Each is placed at build time on
 * the painted surface of the panel (a ray along the panel's outward side, the screw along the surface's
 * normal there, its washer pressed a little into the paint). Built in mm in the bike's frame, at the scale S.
 */
import * as THREE from 'three';
import type { MaterialKit } from '../../three/materials';
import { S } from './params';
import { aluminium } from './look';
import { buttonScrew, place } from './fasteners';
import { mergeAll } from './rearBrake';

/** Where the screws go on the right panel (x forward, y up; mm): mirrored on the left. */
export const FAIRING_SCREWS: [number, number][] = [
  [1360, 762], // front top, by the seam with the nose
  [1462, 698], // front, by the seam with the nose
  [1105, 382], // bottom, by the seam with the belly
  [935, 428], // bottom rear, by the seam with the belly
  [985, 842], // top, under the tank
];
const D = 6;
const SINK = 0.3;

/** The screws on panel `panel` (sideR: `side` 1, sideL: −1). */
export function fairingScrews(k: MaterialKit, panel: THREE.Object3D, side: 1 | -1): THREE.Group {
  const targets: THREE.Mesh[] = [];
  panel.updateMatrixWorld(true);
  panel.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && !o.name.includes('livery')) targets.push(o as THREE.Mesh);
  });
  const toLocal = new THREE.Matrix4().copy(panel.matrixWorld).invert();
  const ray = new THREE.Raycaster();
  const out = new THREE.Vector3(0, 0, side);
  const geos: THREE.BufferGeometry[] = [];
  for (const [x, y] of FAIRING_SCREWS) {
    const from = new THREE.Vector3(x, y, 600 * side).multiplyScalar(S).applyMatrix4(panel.matrixWorld);
    ray.set(from, out.clone().negate().transformDirection(panel.matrixWorld));
    const h = ray.intersectObjects(targets, false)[0];
    if (!h || !h.face) continue;
    const p = h.point.clone().applyMatrix4(toLocal).divideScalar(S);
    const n = h.face.normal.clone().transformDirection(h.object.matrixWorld).transformDirection(toLocal);
    if (n.dot(out) < 0) n.negate();
    const at = p.addScaledVector(n, -SINK);
    for (const piece of buttonScrew(D, true)) geos.push(place(piece, at, n));
  }
  const g = new THREE.Group();
  g.name = 'fairing-screws';
  g.scale.setScalar(S);
  if (geos.length) {
    const mesh = new THREE.Mesh(mergeAll(geos), aluminium(k));
    mesh.name = 'fairing-screws';
    g.add(mesh);
  }
  return g;
}
