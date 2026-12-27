/**
 * The plates of the two nozzles. The 3D model shows them wide open, as they stand when the engine is off and with the
 * afterburner on. Drawn in, every point keeps its place along the axis and round it and comes nearer to the axis, the more
 * the further back it is: so the plates slide over each other evenly and never cross. (The engine shown alone has real
 * plates, links and seals: src/mechanisms/jet-engine/nozzle.ts.)
 */
import * as THREE from 'three';
import { THROAT } from '../jet-engine/nozzle';
import { S } from './params';

/** The nozzle's axis (y, distance from the middle), where its plates are hinged and where they end. */
export const NOZZLE = { y: 1642, z: 868, front: -385, rear: -1900 };
/** How much narrower the rear end is without the afterburner: as the throat in the gas cycle. */
export const NARROW = THROAT.closed / THROAT.open;
/** Distance from the axis as a part of the full one, at a place along the jet, when the nozzle is drawn in by k (0…1). */
export const drawn = (x: number, k: number): number => 1 - k * (1 - NARROW) * Math.min(1, Math.max(0, (NOZZLE.front - x) / (NOZZLE.front - NOZZLE.rear)));

/** Places of the points as the model has them, for every mesh that has been moved. */
const originals = new WeakMap<THREE.BufferGeometry, Float32Array>();
export function poseNozzle(petals: THREE.Object3D | undefined, side: 1 | -1, k: number): void {
  petals?.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || mesh.userData.edges) return;
    let from = originals.get(mesh.geometry);
    if (!from) {
      // (The geometry is shared with the other tabs: a copy moves here.)
      mesh.geometry = mesh.geometry.clone();
      originals.set(mesh.geometry, (from = new Float32Array(mesh.geometry.attributes.position.array)));
    }
    const p = mesh.geometry.attributes.position as THREE.BufferAttribute;
    const to = p.array as Float32Array;
    const [y, z] = [NOZZLE.y * S, side * NOZZLE.z * S];
    for (let i = 0; i < from.length; i += 3) {
      const f = drawn(from[i] / S, k);
      to[i + 1] = y + (from[i + 1] - y) * f;
      to[i + 2] = z + (from[i + 2] - z) * f;
    }
    p.needsUpdate = true;
  });
}
