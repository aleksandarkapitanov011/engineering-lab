/** The outside of the engine (formula-engine/, made light by scripts/shell-engine.mjs) and the bay of the fuel tank it is bolted to, in the car's frame. */
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type { PartBuildContext } from '../../core/types';
import { look, type Look } from '../formula-engine/looks';
import { plain } from './glb';
import { S } from './params';

/** Where the engine stands: the middle of its block, on the crankshaft (mm). */
export const ENGINE_AT: [number, number, number] = [-1000, 265, 0];

let metals: Map<string, THREE.BufferGeometry> | null = null;
let loading: Promise<void> | null = null;
const url = `${import.meta.env.BASE_URL}models/formula-engine-outside.glb?v=${__MODELS_VERSION__}`;

function take(gltf: GLTF): void {
  gltf.scene.updateMatrixWorld(true);
  metals = new Map();
  gltf.scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh) metals!.set(mesh.name, plain(mesh));
  });
}
export function loadBay(): Promise<void> {
  if (metals) return Promise.resolve();
  loading ??= new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .loadAsync(url)
    .then(take)
    .catch((e) => {
      loading = null;
      throw e;
    });
  return loading;
}

/** The same from bytes, for the tests. */
export const readBay = async (bytes: ArrayBuffer): Promise<void> => take(await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes, ''));

const BAY = 'fuelBay';
function shown(ctx: PartBuildContext, name: string, metal: Look): THREE.Mesh {
  const g = metals?.get(name);
  if (!g) throw new Error(metals ? `formula-engine-outside.glb has no ${name}` : 'the engine’s outside is not loaded yet');
  const m = new THREE.Mesh(g, look(ctx, metal, S, !!g.attributes.color));
  m.name = `engine:${name}`;
  return m;
}
/** The engine, one mesh for each of its metals. */
export function engine(ctx: PartBuildContext): THREE.Group {
  if (!metals) throw new Error('the engine’s outside is not loaded yet');
  return new THREE.Group().add(...[...metals.keys()].filter((n) => n !== BAY).map((n) => shown(ctx, n, n as Look)));
}
export const fuelBay = (ctx: PartBuildContext): THREE.Group => new THREE.Group().add(shown(ctx, BAY, 'carbon'));
