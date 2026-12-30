/** The castings of the engine (scripts/cast-engine.mjs), loaded once: closed solids in the engine's frame, in scene units here. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { S } from './params';

let shapes: Map<string, THREE.BufferGeometry> | null = null;
let loading: Promise<void> | null = null;

/** The geometry with plain numbers (the file's are packed into small integers). */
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
      if (name === 'position') v.applyMatrix4(mesh.matrixWorld).multiplyScalar(S);
      else v.applyMatrix3(normal).normalize();
      v.toArray(to, 3 * i);
    }
    out.setAttribute(name, new THREE.BufferAttribute(to, 3));
  }
  // Colours of the heat on the exhaust side, in few steps: the eye sees no more, the pack weighs less.
  const tint = src.attributes.color as THREE.BufferAttribute | undefined;
  if (tint) {
    const to = new Float32Array(3 * tint.count);
    for (let i = 0; i < tint.count; i++) v.fromBufferAttribute(tint, i).multiplyScalar(48).round().divideScalar(48).toArray(to, 3 * i);
    out.setAttribute('color', new THREE.BufferAttribute(to, 3));
  }
  out.setIndex(Array.from(src.index!.array));
  out.userData.smooth = true; // keep the model's own normals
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
export function loadEngine(): Promise<void> {
  if (shapes) return Promise.resolve();
  loading ??= loader()
    .loadAsync(`${import.meta.env.BASE_URL}models/formula-engine.glb?v=${__MODELS_VERSION__}`)
    .then((gltf) => take(gltf.scene))
    .catch((e) => {
      loading = null;
      throw e;
    });
  return loading;
}
/** The same from the file's bytes (tests). */
export const readEngine = async (bytes: ArrayBuffer): Promise<void> => take((await loader().parseAsync(bytes, '')).scene);

export function shape(name: string): THREE.BufferGeometry {
  const g = shapes?.get(name);
  if (!g) throw new Error(shapes ? `formula-engine.glb has no ${name}` : 'formula-engine.glb is not loaded yet');
  return g;
}
export const shapeNames = (): string[] => [...(shapes?.keys() ?? [])];
