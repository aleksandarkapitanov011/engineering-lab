/** From the engine's pieces to parts of the scene: still ones, turning ones, bearings, and plates that move. */
import * as THREE from 'three';
import type { KinematicBody, PartBuildContext, Vec3 } from '../../core/types';
import { AXES, TOWER, cageSpeed, BEARINGS } from '../fighter-jet/engine';
import { finished, lookMaterial, mesher, type Look, type Piece } from '../fighter-jet/engineLooks';
import { PLATE_SHAPES, SETS, places, type SetName } from './nozzle';
import { S } from './params';
import { bearing } from './pieces';
import { ROWS, vane, vanePlaces } from './vanes';

const L = (bg: string, en: string) => ({ bg, en });
const vec = (v: THREE.Vector3): Vec3 => [v.x, v.y, v.z];
/** The engine frame (z forwards, x left) in the scene's (x forwards, z right). */
export const FRAME = new THREE.Matrix4().makeRotationY(Math.PI / 2);

const body = (id: string, bg: string, en: string): KinematicBody => {
  const { at, up } = AXES[id];
  const axis = new THREE.Vector3(0, up ? 1 : 0, up ? 0 : 1).transformDirection(FRAME);
  const origin = new THREE.Vector3(at[0], at[1], up ? TOWER : 0).applyMatrix4(FRAME).multiplyScalar(S);
  return { id, label: L(bg, en), origin: vec(origin), axis: vec(axis) };
};
export const BODIES: KinematicBody[] = [
  body('low', 'Ротор с ниско налягане', 'Low-pressure spool'),
  body('high', 'Ротор с високо налягане', 'High-pressure spool'),
  body('tower', 'Вертикален вал', 'Tower shaft'),
  body('drive', 'Вал на агрегатите', 'Accessory drive shaft'),
  body('generator', 'Генератор', 'Generator'),
  body('pump', 'Хидравлична помпа', 'Hydraulic pump'),
];
const turnOf = (b: KinematicBody): THREE.Quaternion => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...b.axis));

const meshes = mesher(S, new Set(['mixer', 'spinner']));

/** A group in which shapes of the engine frame stand right: in the scene, or on a turning body. */
function placed(bodyId?: string): THREE.Group {
  const g = new THREE.Group();
  const b = BODIES.find((x) => x.id === bodyId);
  const m = FRAME.clone();
  if (b) m.premultiply(new THREE.Matrix4().compose(new THREE.Vector3(...b.origin), turnOf(b), new THREE.Vector3(1, 1, 1)).invert());
  m.decompose(g.position, g.quaternion, g.scale);
  return g;
}
export function still(ctx: PartBuildContext, name: string, make: () => Piece, bodyId?: string): THREE.Group {
  const g = placed(bodyId);
  g.add(...meshes(ctx, name, make));
  return new THREE.Group().add(g);
}
/** An offset given in the scene's frame (mm), in the frame of a body and in scene units. */
export function offset([x, y, z]: Vec3, bodyId?: string): Vec3 {
  const v = new THREE.Vector3(x, y, z).multiplyScalar(S);
  const b = BODIES.find((k) => k.id === bodyId);
  return vec(b ? v.applyQuaternion(turnOf(b).invert()) : v);
}

/** One bearing on its spool: the inner ring turns with it, `outer` stands, `cage` goes round at its own speed. */
export function bearingPart(ctx: PartBuildContext, spool: 'low' | 'high', i: number): THREE.Group {
  const root = new THREE.Group();
  for (const k of ['inner', 'outer', 'cage'] as const) {
    const g = new THREE.Group();
    g.name = k;
    root.add(g.add(placed(spool).add(...meshes(ctx, `bearing-${spool}${i}-${k}`, () => bearing(spool, i)[k]))));
  }
  return root;
}
export const bearingSpin = (spool: 'low' | 'high', i: number): Record<string, number> => ({ outer: 0, cage: cageSpeed(BEARINGS[spool][i].r) });

// ------------------------------------------------------------------------------------------- what the motions move

const shared = new Map<string, THREE.BufferGeometry>();
function many(ctx: PartBuildContext, name: string, look: Look, geos: () => THREE.BufferGeometry[], at: THREE.Matrix4[]): THREE.InstancedMesh {
  let g = shared.get(name);
  if (!g) shared.set(name, (g = finished(geos(), S)));
  // (A section draws the cut faces of single meshes only: these thin plates show their inside in their own colour.)
  const mesh = new THREE.InstancedMesh(g, lookMaterial(ctx, look, S, true), at.length);
  mesh.name = name;
  setPlaces(mesh, at);
  return mesh;
}
/** Puts the copies of a shape at places given in mm. */
export function setPlaces(mesh: THREE.InstancedMesh, at: THREE.Matrix4[]): void {
  at.forEach((m, i) => {
    const e = m.elements;
    mesh.setMatrixAt(i, m.clone().setPosition(e[12] * S, e[13] * S, e[14] * S));
  });
  mesh.instanceMatrix.needsUpdate = true;
}
/** Plates of the nozzle, a mesh for each set. */
export function plates(ctx: PartBuildContext, sets: SetName[]): THREE.Group {
  const g = placed();
  for (const s of SETS) {
    if (!sets.includes(s)) continue;
    const one = PLATE_SHAPES[s];
    g.add(many(ctx, s, one().look, () => one().geos, places(s, 0)));
  }
  return new THREE.Group().add(g);
}
/** A piece that a motion shifts as a whole: its group has the name. */
export function moving(ctx: PartBuildContext, name: string, make: () => Piece): THREE.Group {
  const g = placed();
  const inner = new THREE.Group();
  inner.name = name;
  inner.add(...meshes(ctx, name, make));
  return new THREE.Group().add(g.add(inner));
}
/** The three rows of variable vanes. */
export function vanes(ctx: PartBuildContext): THREE.Group {
  const g = placed();
  ROWS.forEach((_, i) => {
    g.add(many(ctx, `vanes${i}`, 'titanium', () => Object.values(vane(i)).flat(), vanePlaces(i, 0)));
  });
  return new THREE.Group().add(g);
}
