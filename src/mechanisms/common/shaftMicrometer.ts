/**
 * An outside micrometer across a round journal whose axis runs along z (the measuring tools of the car parts): the
 * anvil on top, the spindle from below, the frame round one side.
 */
import * as THREE from 'three';
import type { MeasureOverlay } from '../../core/types';

/** `at`: the middle of the journal; `side`: where the back of the frame stands (−1: towards −x); `size` scales the instrument. */
export function shaftMicrometer(d: number, at: [number, number, number], side: 1 | -1, size = 1): MeasureOverlay {
  const root = new THREE.Group();
  root.name = 'measure-overlay';
  root.position.set(...at);
  const metal = (color: string, metalness: number, roughness: number): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, metalness, roughness });
  const [chrome, satin, enamel] = [metal('#d7dde4', 0.9, 0.22), metal('#b9c2cc', 0.8, 0.4), metal('#3b5f86', 0.35, 0.45)];
  const contact = new THREE.MeshStandardMaterial({ color: '#2fbf71', metalness: 0.4, roughness: 0.3, emissive: '#1d7a46', emissiveIntensity: 0.6 });
  const disposables: { dispose(): void }[] = [chrome, satin, enamel, contact];
  const add = (parent: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number): THREE.Mesh => {
    disposables.push(g);
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(x, y, 0);
    parent.add(mesh);
    return mesh;
  };
  const rod = (len: number, r: number, seg = 32): THREE.BufferGeometry => new THREE.CylinderGeometry(r * size, r * size, len, seg);
  const box = (x: number, y: number): THREE.BufferGeometry => new THREE.BoxGeometry(x, y, 7 * size);
  const r = d / 2;
  const t = 7 * size;
  const reach = r + 16 * size;
  const [top, bottom] = [r + 14 * size, -r - 20 * size];
  add(root, rod(12 * size, 3), satin, 0, r + 6 * size + 0.4);
  const anvilFace = add(root, rod(0.5, 3.05), chrome, 0, r + 0.25);
  for (const y of [top, bottom]) add(root, box(reach + t / 2, t), enamel, (side * reach) / 2, y);
  add(root, box(t, top - bottom + t), enamel, side * reach, (top + bottom) / 2);
  add(root, rod(14 * size, 4.4), satin, 0, bottom - 3 * size);
  const moving = new THREE.Group();
  root.add(moving);
  const len = -r - bottom + 4 * size;
  add(moving, rod(len, 3), chrome, 0, -r - 0.5 - len / 2);
  const spindleFace = add(moving, rod(0.5, 3.05), chrome, 0, -r - 0.25);
  const thimble = add(moving, rod(16 * size, 6.2, 48), satin, 0, bottom - 16 * size);
  add(moving, rod(7 * size, 3.6), enamel, 0, bottom - 27.5 * size);
  root.traverse((o) => {
    o.castShadow = true;
    (o as THREE.Mesh).raycast = () => undefined;
  });
  return {
    object: root,
    update(_angles, reading, actual) {
      // (a round journal measures the same at any angle: the instrument stands still)
      moving.position.y = actual - reading;
      thimble.rotation.y = (reading / 0.5) * Math.PI * 2;
      const touching = reading <= actual + 1e-6;
      anvilFace.material = spindleFace.material = touching ? contact : chrome;
    },
    dispose() {
      disposables.forEach((x) => x.dispose());
      root.removeFromParent();
    },
  };
}
