/**
 * The formula car's bodywork (CC BY 4.0, see CREDIT), loaded once. scripts/compress-formula.mjs has already cut it into
 * our parts and put it in our frame (mm); here each part gets its materials and the scale of the scene.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type { PartBuildContext } from '../../core/types';
import { S } from './params';

export const CREDIT = {
  author: 'Abu Saif',
  source: 'https://sketchfab.com/3d-models/900b2d93db1b4fd7bfce436067e25287',
  license: 'CC BY 4.0',
  licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
};

/** What the colour panel repaints. */
export const PAINT = ['paint'];
export const FACTORY_BLUE = '#1b479c';

const LOOKS = {
  paint: { color: FACTORY_BLUE, metalness: 0.35, roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.06 },
  // Bare carbon with a satin finish: rough enough to stay black where the lamps strike the flat floor.
  carbon: { color: '#121316', metalness: 0, roughness: 0.68, specularIntensity: 0.5, envMapIntensity: 0.7 },
  metal: { color: '#a9afb5', metalness: 0.9, roughness: 0.32 },
  lamp: { color: '#a3120e', metalness: 0, roughness: 0.25, clearcoat: 1 },
  padding: { color: '#26282c', metalness: 0, roughness: 0.92 },
  wood: { color: '#7d5a36', metalness: 0, roughness: 0.75 },
  alloy: { color: '#9aa0a8', metalness: 0.8, roughness: 0.42 },
  spring: { color: '#d08a1e', metalness: 0.3, roughness: 0.38, clearcoat: 0.6 },
  rubber: { color: '#17181a', metalness: 0, roughness: 0.82 },
  magnesium: { color: '#4a4e54', metalness: 0.85, roughness: 0.36 },
  /** Carbon fibre in carbon; the colours of the faces and of the holes come with the shape. */
  disc: { color: '#ffffff', metalness: 0.1, roughness: 0.5, vertexColors: true },
  pad: { color: '#2d2c2b', metalness: 0.05, roughness: 0.85 },
  titanium: { color: '#8f8a80', metalness: 0.88, roughness: 0.36 },
  nickel: { color: '#a9a392', metalness: 0.95, roughness: 0.27 },
  braid: { color: '#7d8186', metalness: 0.75, roughness: 0.5 },
  anodised: { color: '#1f4f94', metalness: 0.85, roughness: 0.32 },
  tank: { color: '#d8d3c0', metalness: 0, roughness: 0.4 },
  /** Cockpit: suede on the grips, glass over the display, coloured buttons and marks, the seat, the belts. */
  grip: { color: '#232529', metalness: 0, roughness: 0.95 },
  screen: { color: '#050608', metalness: 0, roughness: 0.12, clearcoat: 1 },
  signs: { color: '#ffffff', metalness: 0, roughness: 0.45, vertexColors: true },
  seat: { color: '#2c2f34', metalness: 0, roughness: 0.55, clearcoat: 0.25 },
  webbing: { color: '#8c1f22', metalness: 0, roughness: 0.85 },
  nut: { color: '#b3201c', metalness: 0.75, roughness: 0.32, clearcoat: 0.5 },
} satisfies Record<string, THREE.MeshPhysicalMaterialParameters>;
export type Look = keyof typeof LOOKS;

/** A material by name; the plain steel of a kit that draws ghosts. `sheet`: a thin skin, seen from both sides. */
export function look(ctx: PartBuildContext, name: Look, sheet = false): THREE.Material {
  const steel = ctx.materials.steel();
  if (steel === ctx.materials.steel()) return steel;
  const m = new THREE.MeshPhysicalMaterial({ name, ...LOOKS[name], ...(sheet ? { side: THREE.DoubleSide } : {}) });
  if (sheet) m.userData.noCap = true; // a section shows what is inside, not a cut face
  return m;
}

/** The geometry in scene units with plain numbers (the file's are packed into small integers); a mirrored node keeps its outside out. */
export function plain(mesh: THREE.Mesh): THREE.BufferGeometry {
  const { attributes, index } = mesh.geometry;
  const m = new THREE.Matrix4().makeScale(S, S, S).multiply(mesh.matrixWorld);
  const normal = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
  const v = new THREE.Vector3();
  const out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal'] as const) {
    const a = attributes[name] as THREE.BufferAttribute;
    const to = new Float32Array(3 * a.count);
    for (let i = 0; i < a.count; i++) {
      v.fromBufferAttribute(a, i);
      if (name === 'position') v.applyMatrix4(m);
      else v.applyMatrix3(normal).normalize();
      v.toArray(to, 3 * i);
    }
    out.setAttribute(name, new THREE.BufferAttribute(to, 3));
  }
  const tint = attributes.color as THREE.BufferAttribute | undefined;
  if (tint) {
    const to = new Float32Array(3 * tint.count);
    for (let i = 0; i < tint.count; i++) v.fromBufferAttribute(tint, i).toArray(to, 3 * i);
    out.setAttribute('color', new THREE.BufferAttribute(to, 3));
  }
  const corners = Array.from(index!.array);
  if (mesh.matrixWorld.determinant() < 0) for (let i = 0; i < corners.length; i += 3) [corners[i], corners[i + 1]] = [corners[i + 1], corners[i]];
  out.setIndex(corners);
  out.userData.smooth = true; // keep the model's own normals
  out.userData.keep = true; // shared by every copy of the part
  return out;
}

const url = `${import.meta.env.BASE_URL}models/formula-car.glb?v=${__MODELS_VERSION__}`;
let shapes: Map<string, { geometry: THREE.BufferGeometry; look: Look }[]> | null = null;
let loading: Promise<void> | null = null;
/** Who wants to hear how the download goes (several screens may wait for the same one). */
const listeners = new Set<(loaded: number, total: number) => void>();

/** Loads the file (once); `onProgress` hears the bytes so far and in all (0 when unknown). */
export function loadCar(onProgress?: (loaded: number, total: number) => void): Promise<void> {
  if (shapes) return Promise.resolve();
  if (onProgress) listeners.add(onProgress);
  loading ??= new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .loadAsync(url, (e) => listeners.forEach((f) => f(e.loaded, e.lengthComputable ? e.total : 0)))
    .then((gltf) => {
      gltf.scene.updateMatrixWorld(true);
      const all: NonNullable<typeof shapes> = new Map();
      for (const node of gltf.scene.children)
        node.traverse((o) => {
          const mesh = o as THREE.Mesh;
          if (!mesh.isMesh) return;
          const name = (mesh.material as THREE.Material).name;
          if (!(name in LOOKS)) throw new Error(`formula car: no look for the material ${name}`);
          all.set(node.name, [...(all.get(node.name) ?? []), { geometry: plain(mesh), look: name as Look }]);
        });
      shapes = all;
    })
    .catch((e) => {
      loading = null;
      throw e;
    })
    .finally(() => listeners.clear());
  return loading;
}

/** A part made of these nodes of the file. */
export function bodywork(nodes: string[], ctx: PartBuildContext): THREE.Group {
  const g = new THREE.Group();
  for (const id of nodes) {
    const list = shapes?.get(id);
    if (!list) throw new Error(shapes ? `formula car: the model has no part ${id}` : 'formula car: not loaded yet');
    for (const { geometry, look: name } of list) {
      const mesh = new THREE.Mesh(geometry, look(ctx, name, true));
      mesh.name = `${id}:${name}`;
      g.add(mesh);
    }
  }
  return g;
}
