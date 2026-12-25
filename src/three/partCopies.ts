/**
 * Built parts, kept and copied. Building a big mechanism (shaping, creasing, welding, textures) takes seconds on a
 * phone, and several pages show the same one: the Model and Assemble tabs, the drawings, every theory figure.
 * It is built once; each scene gets copies that share the geometry and the textures and own everything a scene
 * changes: positions, materials, instance matrices, and the few things redrawn or bent in place.
 */
import * as THREE from 'three';
import type { Mechanism, PartDef } from '../core/types';
import { createCinematicKit } from './cinematic';
import { liten } from './lite';
import type { MaterialKit } from './materials';
import { meshesOf, prepare } from './prepare';

/** Values kept in userData: vectors and matrices are copied, everything else is taken as it is. */
function copyTags(tags: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(tags)) {
    const math = v as { isVector3?: boolean; isMatrix4?: boolean; isColor?: boolean; clone(): unknown } | null;
    out[k] = math && (math.isVector3 || math.isMatrix4 || math.isColor) ? math.clone() : v;
  }
  return out;
}

/** three's own copy() sends userData through JSON, which breaks vectors, canvases and linked materials. */
function withoutTags<T extends { userData: Record<string, unknown> }>(src: T, copy: (src: T) => T): T {
  const tags = src.userData;
  src.userData = {};
  try {
    const out = copy(src);
    out.userData = copyTags(tags);
    return out;
  } finally {
    src.userData = tags;
  }
}

export type Look = 'light' | 'studio';
/** The studio material a light one was made from; itself when both looks use the same. */
export const studioMaterial = (m: THREE.Material): THREE.Material => (m.userData.liteOf as THREE.Material | undefined) ?? m;

function copyMaterial(src: THREE.Material, done: Map<THREE.Material, THREE.Material>): THREE.Material {
  let out = done.get(src);
  if (!out) {
    out = withoutTags(src, (s) => s.clone());
    // An injected shader (finish.ts) is not part of three's copy.
    if (Object.hasOwn(src, 'onBeforeCompile')) out.onBeforeCompile = src.onBeforeCompile;
    if (Object.hasOwn(src, 'customProgramCacheKey')) out.customProgramCacheKey = src.customProgramCacheKey;
    done.set(src, out);
  }
  return out;
}

/** A display drawn while the model runs (`userData.canvas`): each copy has its own canvas and texture. */
function ownCanvas(mesh: THREE.Mesh): void {
  const src = mesh.userData.canvas as HTMLCanvasElement | null | undefined;
  const mat = mesh.material as THREE.MeshBasicMaterial;
  if (!src?.getContext || !mat.map) return;
  const canvas = document.createElement('canvas');
  canvas.width = src.width;
  canvas.height = src.height;
  canvas.getContext('2d')!.drawImage(src, 0, 0);
  const map = mat.map.clone();
  map.source = new THREE.TextureSource(canvas); // (a cloned texture shares the picture)
  map.needsUpdate = true;
  mat.map = map;
  mesh.userData.canvas = canvas;
}

/**
 * A copy of a built part. Geometry is shared, except on a mesh with `userData.gives` (bent in place while the
 * model runs). `materials` maps the originals to their copies, so meshes that shared one still do. `look`: the
 * parts are kept in the light look; the studio's materials hang on the light ones.
 */
export function copyPart<T extends THREE.Object3D>(src: T, materials = new Map<THREE.Material, THREE.Material>(), look: Look = 'light'): T {
  const out = withoutTags(src, (s) => s.clone(false));
  const mesh = out as unknown as THREE.Mesh;
  if (mesh.isMesh) {
    const own = (m: THREE.Material): THREE.Material => copyMaterial(look === 'studio' ? studioMaterial(m) : m, materials);
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(own) : own(mesh.material);
    if (mesh.userData.gives) mesh.geometry = withoutTags(mesh.geometry, (g) => g.clone());
    ownCanvas(mesh);
  }
  for (const c of src.children) out.add(copyPart(c, materials, look));
  return out;
}

type Parts = Map<string, THREE.Object3D>;
/** The parts of the mechanism opened last, as built: never shown or posed themselves, only copied. */
let kept: { mech: Mechanism; parts: Parts } | null = null;
/** Mechanisms whose finished parts came in a file (partsPack.ts): they stay, there is nothing to build them from. */
const ready = new WeakMap<Mechanism, Parts>();

export const keepParts = (mech: Mechanism, parts: Parts): void => void ready.set(mech, parts);

/** The part from the store; `build` makes it the first time. Another mechanism empties the store. */
export function builtPart(mech: Mechanism, id: string, build: () => THREE.Object3D): THREE.Object3D {
  const done = ready.get(mech)?.get(id);
  if (done) return done;
  if (kept?.mech !== mech) kept = { mech, parts: new Map() };
  let part = kept.parts.get(id);
  if (!part) kept.parts.set(id, (part = build()));
  return part;
}

let kit: { studio: MaterialKit; light: Map<THREE.Material, THREE.Material> } | null = null;

/**
 * A finished part in the light look, with the studio's materials on the light ones (see `copyPart`): built once, or
 * from the mechanism's file. Copy it, never show it itself.
 */
export function lightPart(mech: Mechanism, def: PartDef): THREE.Object3D {
  return builtPart(mech, def.id, () => {
    kit ??= { studio: createCinematicKit(), light: new Map() };
    const g = new THREE.Group().add(def.build({ materials: kit.studio }));
    // (Joined by the studio look, the finer of the two, so that one shape serves both.)
    prepare(g, true, true);
    liten(g, kit.light);
    // A see-through surface with two sides is drawn twice by three, and its shader looked up again both times, in
    // every frame. Once is enough for decals, meshes and faded parts.
    for (const m of meshesOf(g)) for (const mat of [m.material as THREE.Material, studioMaterial(m.material as THREE.Material)]) mat.forceSinglePass = true;
    return g;
  });
}

/** A part for a small picture of it: a copy of the finished one for a loaded model, else built with `kit`. */
export function picturePart(mech: Mechanism, def: PartDef, kit: MaterialKit): THREE.Object3D {
  return mech.preload ? copyPart(lightPart(mech, def)) : def.build({ materials: kit });
}
