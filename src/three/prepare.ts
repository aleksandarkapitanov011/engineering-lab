/** What happens to every part after its builder and before it is drawn. */
import * as THREE from 'three';
import { bundle } from './bundle';
import { creased, weld } from './geom';

export function meshesOf(root: THREE.Object3D): THREE.Mesh[] {
  const list: THREE.Mesh[] = [];
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) list.push(o as THREE.Mesh);
  });
  return list;
}

/** Makes a part's geometry ready to draw: smooth across shallow angles, each vertex once, still pieces joined. */
export function prepare(content: THREE.Object3D, smooth: boolean, join: boolean): void {
  for (const m of meshesOf(content)) {
    // Extrusions and lathes come with one flat normal per facet: smooth across shallow angles.
    if (smooth && !m.geometry.userData.smooth) {
      m.geometry = creased(m.geometry, 34);
      m.geometry.userData.smooth = true;
    }
    m.geometry = weld(m.geometry);
  }
  if (join) bundle(content);
}
