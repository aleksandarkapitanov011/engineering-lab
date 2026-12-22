/**
 * LED tail lights: the two C-shaped strips round the air outlets at the back of the tail (the model's
 * 'Material.034', a dark plastic there) are lit as light guides – deep red, glowing on their own. No shell
 * round them: the glow comes from the strips' own light (and the studio's bloom), so nothing stands through
 * the tail's paint beside them.
 */
import * as THREE from 'three';
import type { MaterialKit } from '../../three/materials';
import { S } from './params';

const RED = '#ff0a00';

/** Lights the strips of the built tail `tail`: call once on the part's object. */
export function tailLights(tail: THREE.Object3D, k: MaterialKit): THREE.Object3D {
  const ghost = k.steel() === k.steel(); // the assembly game's ghost kit: no light
  if (ghost) return tail;
  const lit = new THREE.MeshStandardMaterial({ name: 'tail_light', color: '#4a0000', emissive: RED, emissiveIntensity: 1.5, metalness: 0, roughness: 0.25 });
  lit.userData.glow = new THREE.Color(RED);
  lit.userData.noCap = true;
  const strips: THREE.Mesh[] = [];
  const paint: THREE.Mesh[] = [];
  tail.traverse((o) => {
    if (!(o as THREE.Mesh).isMesh) return;
    if (o.name.endsWith(':Material.034')) strips.push(o as THREE.Mesh);
    else if (o.name.endsWith(':body_red_paint')) paint.push(o as THREE.Mesh);
  });
  const faces = paintFaces(tail, paint);
  for (const m of strips) {
    m.material = lit;
    m.geometry = clearOfPaint(m, tail, faces);
  }
  return tail;
}

/** The paint's triangles, in the tail's own frame. */
function paintFaces(tail: THREE.Object3D, meshes: THREE.Mesh[]): THREE.Triangle[] {
  tail.updateMatrixWorld(true);
  const toTail = tail.matrixWorld.clone().invert();
  const out: THREE.Triangle[] = [];
  for (const m of meshes) {
    const mat = toTail.clone().multiply(m.matrixWorld);
    const p = m.geometry.attributes.position;
    const idx = m.geometry.index;
    const n = idx ? idx.count : p.count;
    const at = (i: number) => new THREE.Vector3().fromBufferAttribute(p, idx ? idx.getX(i) : i).applyMatrix4(mat);
    for (let i = 0; i < n; i += 3) out.push(new THREE.Triangle(at(i), at(i + 1), at(i + 2)));
  }
  return out;
}

/**
 * The model's light strips dip up to 2 mm under the paint beside them in places (unseen while they were dark
 * plastic): their points there are lifted just clear of it (0.6 mm, along the paint's normal), on a copy of
 * the shared geometry.
 */
function clearOfPaint(m: THREE.Mesh, tail: THREE.Object3D, faces: THREE.Triangle[]): THREE.BufferGeometry {
  const CLEAR = 0.6 * S;
  const REACH = 8 * S;
  const g = m.geometry.clone();
  g.userData.keep = false; // its own copy: disposed with the part (the model's shared one is kept)
  const toTail = tail.matrixWorld.clone().invert().multiply(m.matrixWorld);
  const back = toTail.clone().invert();
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  const q = new THREE.Vector3();
  const n = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).applyMatrix4(toTail);
    let best: THREE.Triangle | null = null;
    let d = REACH;
    for (const f of faces) {
      f.closestPointToPoint(v, q);
      const dq = q.distanceTo(v);
      if (dq < d) {
        d = dq;
        best = f;
      }
    }
    if (!best) continue;
    best.closestPointToPoint(v, q);
    best.getNormal(n);
    const s = v.clone().sub(q).dot(n);
    if (s >= CLEAR) continue;
    v.addScaledVector(n, CLEAR - s).applyMatrix4(back);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}
