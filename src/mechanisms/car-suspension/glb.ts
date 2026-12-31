/**
 * The parts of the suspension, loaded once: our own shapes, made by scripts/bake-car-suspension.mjs. A mesh is named
 * `part-surface`; everything stands where it does on the car, in mm.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

let shapes: Map<string, THREE.BufferGeometry> | null = null;
let loading: Promise<void> | null = null;
const listeners = new Set<(loaded: number, total: number) => void>();

/** The geometry in mm with plain numbers (the file's are packed into small integers). */
function plain(mesh: THREE.Mesh): THREE.BufferGeometry {
  const src = mesh.geometry;
  const out = new THREE.BufferGeometry();
  const normal = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
  const v = new THREE.Vector3();
  for (const name of ['position', 'normal']) {
    const a = src.attributes[name] as THREE.BufferAttribute;
    const to = new Float32Array(3 * a.count);
    for (let i = 0; i < a.count; i++) {
      v.fromBufferAttribute(a, i);
      if (name === 'position') v.applyMatrix4(mesh.matrixWorld);
      else v.applyMatrix3(normal).normalize();
      v.toArray(to, 3 * i);
    }
    out.setAttribute(name, new THREE.BufferAttribute(to, 3));
  }
  out.setIndex(Array.from(src.index!.array));
  out.userData.smooth = true; // keep the normals of the file
  out.userData.keep = true; // shared by every copy of the part
  return out;
}

const loader = (): GLTFLoader => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
function take(scene: THREE.Object3D): void {
  scene.updateMatrixWorld(true);
  const list = new Map<string, THREE.BufferGeometry>();
  scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh) list.set(mesh.name, plain(mesh));
  });
  shapes = list;
}

/** Loads the file (once); `onProgress` hears the bytes so far and in all (0 when unknown). */
export function loadSuspension(onProgress?: (loaded: number, total: number) => void): Promise<void> {
  if (shapes) return Promise.resolve();
  if (onProgress) listeners.add(onProgress);
  loading ??= loader()
    .loadAsync(`${import.meta.env.BASE_URL}models/car-suspension.glb?v=${__MODELS_VERSION__}`, (e) => listeners.forEach((f) => f(e.loaded, e.lengthComputable ? e.total : 0)))
    .then((gltf) => take(gltf.scene))
    .catch((e) => {
      loading = null;
      throw e;
    })
    .finally(() => listeners.clear());
  return loading;
}
/** The same from the file's bytes (tests). */
export const readSuspension = async (bytes: ArrayBuffer): Promise<void> => take((await loader().parseAsync(bytes, '')).scene);

/** The surfaces of one part: [surface, geometry]. */
export function surfaces(id: string): [string, THREE.BufferGeometry][] {
  if (!shapes) throw new Error('car-suspension.glb is not loaded yet');
  const list = Array.from(shapes).filter(([name]) => name.startsWith(`${id}-`)).map(([name, g]): [string, THREE.BufferGeometry] => [name.slice(id.length + 1), g]);
  if (!list.length) throw new Error(`car-suspension.glb has no ${id}`);
  return list;
}
export const loaded = (): boolean => !!shapes;
