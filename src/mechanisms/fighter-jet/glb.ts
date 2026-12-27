/**
 * The jet's 3D model (CC BY 4.0, see CREDIT), loaded once. scripts/compress-jet.mjs has already cut it into our parts
 * and put it in our frame (mm); here each part gets its materials and the scale of the scene. The cockpit shown alone
 * (../jet-cockpit) comes from a finer file of the same source.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type { PartBuildContext } from '../../core/types';
import type { V3 } from './engineShapes';
import { S } from './params';

export const CREDIT = {
  author: 'Rifeor',
  source: 'https://sketchfab.com/3d-models/mig-29-9-13-2c8a8f454fa04a8b914aa9a227f67bbe',
  license: 'CC BY 4.0',
  licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
};

/** The painted skin: what the colour panel repaints. Its textures hold the pattern and the panel lines only. */
export const PAINT = ['Fuselage', 'Air_intake', 'Wing', 'Flaps', 'Keel', 'Cockpit', 'Fasteners'];
/** The grey the pattern was painted on, darker than in the file (TONE in scripts/compress-jet.mjs): the studio's lights wash that one out. */
export const FACTORY_GREY = '#6b7178';

type Look = THREE.MeshPhysicalMaterialParameters & { glow?: string };
/** Satin paint: the relief of the panels shows, long soft highlights along the body. */
const SKIN: Look = { color: FACTORY_GREY, metalness: 0.12, roughness: 0.46, clearcoat: 0.4, clearcoatRoughness: 0.3 };
const glass = (color: string, opacity: number): Look => ({ color, metalness: 0, roughness: 0.05, transparent: true, opacity, depthWrite: false });

const LOOKS: Record<string, Look> = {
  ...Object.fromEntries(PAINT.map((name) => [name, SKIN])),
  // Titanium and steel, tinted by the heat.
  Nozzle: { metalness: 0.75, roughness: 0.42 },
  chassis: { color: '#b4b8bc', metalness: 0.1, roughness: 0.55 },
  Niche: { color: '#a3a7ab', metalness: 0.1, roughness: 0.65 },
  Cabin: { color: '#8f9499', metalness: 0.05, roughness: 0.7 },
  Wall: { color: '#8f9499', metalness: 0.05, roughness: 0.7 },
  Seat: { metalness: 0.05, roughness: 0.72 },
  'ASP-17ML': { metalness: 0.2, roughness: 0.55 },
  Black: { color: '#101113', metalness: 0.1, roughness: 0.5 },
  // The two slanted plates of the head-up display.
  'Material.002': glass('#9fd6b8', 0.2),
  'Material.004': { color: '#8d9299', metalness: 0.9, roughness: 0.35 },
  Glass: glass('#b9c6cc', 0.13),
  'Glass.001': glass('#eef4ff', 0.3),
  'Glass.002': glass('#a8d8c0', 0.22),
  Black_glass: { color: '#0b0d10', metalness: 0.3, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03 },
  Emiss: { color: '#ffffff', metalness: 0, roughness: 0.2, emissive: '#e8f2ff', emissiveIntensity: 1, glow: '#e8f2ff' },
};

function finish(src: THREE.MeshStandardMaterial): THREE.Material {
  const look = LOOKS[src.name];
  if (!look) throw new Error(`fighter jet: no look for the material ${src.name}`);
  const { glow, ...values } = look;
  const m = new THREE.MeshPhysicalMaterial({ name: src.name, map: src.map, normalMap: src.normalMap, side: THREE.DoubleSide, ...values });
  if (glow) m.userData.glow = new THREE.Color(glow);
  m.userData.noCap = true; // thin shells: a section shows what is inside, not a cut face
  return m;
}

/** The geometry in scene units with plain numbers (the file's are packed into small integers); `origin` (mm) goes to 0. */
function plain(mesh: THREE.Mesh, scale: number, [x, y, z]: V3): THREE.BufferGeometry {
  const out = new THREE.BufferGeometry();
  const src = mesh.geometry;
  const m = new THREE.Matrix4().makeScale(scale, scale, scale).multiply(new THREE.Matrix4().makeTranslation(-x, -y, -z)).multiply(mesh.matrixWorld);
  const normal = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
  const v = new THREE.Vector3();
  for (const name of ['position', 'normal', 'uv']) {
    const a = src.attributes[name] as THREE.BufferAttribute | undefined;
    if (!a) continue;
    const n = name === 'uv' ? 2 : 3;
    const to = new Float32Array(a.count * n);
    for (let i = 0; i < a.count; i++) {
      if (n === 2) to.set([a.getX(i), a.getY(i)], 2 * i);
      else {
        v.fromBufferAttribute(a, i);
        if (name === 'position') v.applyMatrix4(m);
        else v.applyMatrix3(normal).normalize();
        to.set([v.x, v.y, v.z], 3 * i);
      }
    }
    out.setAttribute(name, new THREE.BufferAttribute(to, n));
  }
  out.setIndex(Array.from(src.index!.array));
  out.userData.smooth = true; // keep the model's own normals
  out.userData.keep = true; // shared by every copy of the part
  return out;
}

type Shapes = Map<string, { geometry: THREE.BufferGeometry; material: THREE.Material }[]>;
export interface Source {
  /** Loads the file (once); `onProgress` hears the bytes so far and in all (0 when unknown). */
  load(onProgress?: (loaded: number, total: number) => void): Promise<void>;
  /**
   * One part of the model. A part that turns is given the middle of its axle (`axle`, mm): its shape is moved so that the
   * axle passes through the group's own origin.
   */
  part(id: string, ctx: PartBuildContext, axle?: { x: number; y: number; z: number }): THREE.Group;
  shapes(): Shapes | null;
  /** A cut through a part of the model with the plane x, y or z = `value`: pieces of line [u1, v1, u2, v2], mm (u, v: z, y; x, z; x, y). */
  cut(id: string, axis: 'x' | 'y' | 'z', value: number): number[][];
}
export function source(file: string, scale: number, origin: V3 = [0, 0, 0]): Source {
  const url = `${import.meta.env.BASE_URL}models/${file}?v=${__MODELS_VERSION__}`;
  let shapes: Shapes | null = null;
  let loading: Promise<void> | null = null;
  /** Who wants to hear how the download goes (several screens may wait for the same one). */
  const listeners = new Set<(loaded: number, total: number) => void>();
  const cuts = new Map<string, number[][]>();
  return {
    shapes: () => shapes,
    cut(id, axis, value) {
      const key = `${id} ${axis} ${value}`;
      const known = cuts.get(key);
      if (known) return known;
      const list = shapes?.get(id);
      if (!list) throw new Error(`${file}: no shape to cut for ${id}`);
      const [a, u, v] = { x: [0, 2, 1], y: [1, 0, 2], z: [2, 0, 1] }[axis];
      const lines: number[][] = [];
      for (const { geometry } of list) {
        const p = geometry.attributes.position.array;
        const index = geometry.index!.array;
        const mm = (i: number, k: number): number => p[i + k] / scale + origin[k];
        for (let i = 0; i < index.length; i += 3) {
          const corners = [0, 1, 2].map((k) => 3 * index[i + k]);
          const d = corners.map((c) => mm(c, a) - value);
          const ends: number[] = [];
          for (const [m, n] of [[0, 1], [1, 2], [2, 0]]) {
            if (d[m] < 0 === d[n] < 0) continue;
            const f = d[m] / (d[m] - d[n]);
            for (const k of [u, v]) ends.push(mm(corners[m], k) + (mm(corners[n], k) - mm(corners[m], k)) * f);
          }
          if (ends.length === 4) lines.push(ends);
        }
      }
      cuts.set(key, lines);
      return lines;
    },
    load(onProgress) {
      if (shapes) return Promise.resolve();
      if (onProgress) listeners.add(onProgress);
      loading ??= new GLTFLoader()
        .setMeshoptDecoder(MeshoptDecoder)
        .loadAsync(url, (e) => listeners.forEach((f) => f(e.loaded, e.lengthComputable ? e.total : 0)))
        .then((gltf) => {
          gltf.scene.updateMatrixWorld(true);
          const list: Shapes = new Map();
          const materials = new Map<THREE.Material, THREE.Material>();
          for (const node of gltf.scene.children)
            node.traverse((o) => {
              const mesh = o as THREE.Mesh;
              if (!mesh.isMesh) return;
              const src = mesh.material as THREE.MeshStandardMaterial;
              if (!materials.has(src)) materials.set(src, finish(src));
              list.set(node.name, [...(list.get(node.name) ?? []), { geometry: plain(mesh, scale, origin), material: materials.get(src)! }]);
            });
          shapes = list;
        })
        .catch((e) => {
          loading = null;
          throw e;
        })
        .finally(() => listeners.clear());
      return loading;
    },
    part(id, ctx, axle) {
      const list = shapes?.get(id);
      if (!list) throw new Error(shapes ? `${file}: the model has no part ${id}` : `${file}: not loaded yet`);
      const g = new THREE.Group();
      // The assembly game's ghost kit hands out one shared material: show the ghost in it.
      const steel = ctx.materials.steel();
      const ghost = steel === ctx.materials.steel() ? steel : null;
      for (const { geometry, material } of list) {
        const m = new THREE.Mesh(geometry, ghost ?? material.clone());
        m.name = `${id}:${material.name}`;
        m.matrixAutoUpdate = false;
        if (axle) m.matrix.makeTranslation((origin[0] - axle.x) * scale, (origin[1] - axle.y) * scale, (origin[2] - axle.z) * scale);
        g.add(m);
      }
      return g;
    },
  };
}

const jet = source('fighter-jet.glb', S);
export const loadJet = jet.load;
export const jetPart = jet.part;
export const cut = jet.cut;

/** How far the first line of a cut is from the point (u, v) in the direction (du, dv); Infinity when there is none. */
export function reach(lines: number[][], u: number, v: number, du: number, dv: number): number {
  let best = Infinity;
  for (const [u1, v1, u2, v2] of lines) {
    const [eu, ev] = [u2 - u1, v2 - v1];
    const det = du * ev - dv * eu;
    if (Math.abs(det) < 1e-9) continue;
    const t = ((u1 - u) * ev - (v1 - v) * eu) / det;
    const w = ((u1 - u) * dv - (v1 - v) * du) / det;
    if (t > 0 && t < best && w >= -1e-6 && w <= 1 + 1e-6) best = t;
  }
  return best;
}
