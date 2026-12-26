/** Shapes of the supercharger's castings: bodies swept round both rotor axes, rounded slabs, webs and cap screws. */
import * as THREE from 'three';
import type { Pt } from '../../core/involute';
import { circlePath, creased, merge } from '../../three/geom';
import { X_DRIVE } from './params';

export const DEG = Math.PI / 180;

/** Points of an arc about (cx, cy), degrees. */
export const arcPts = (cx: number, cy: number, r: number, a0: number, a1: number, n = 5): Pt[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = (a0 + ((a1 - a0) * i) / n) * DEG;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  });

/** Extrudes a shape in the xy plane from z0 to z1; `round`: radius of the edges of both faces. */
export function slab(s: THREE.Shape, z0: number, z1: number, round = 0, segments = 22): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(s, {
    depth: z1 - z0 - 2 * round,
    bevelEnabled: round > 0,
    bevelThickness: round,
    bevelSize: round,
    bevelOffset: -round,
    bevelSegments: round > 1.5 ? 2 : 1,
    curveSegments: segments,
  }).translate(0, 0, z0 + round);
  return creased(g, round > 1.5 ? 46 : 25);
}

/** The same lying down: the shape is in (x, −z) and stands from y0 to y1. */
export const plate = (s: THREE.Shape, y0: number, y1: number, round = 0): THREE.BufferGeometry => slab(s, y0, y1, round, 8).rotateX(-Math.PI / 2);

/** Rounded rectangle about the origin, half-sizes hx × hz. */
export function rrect(hx: number, hy: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  s.absarc(hx - r, hy - r, r, 0, Math.PI / 2, false);
  s.absarc(-hx + r, hy - r, r, Math.PI / 2, Math.PI, false);
  s.absarc(-hx + r, -hy + r, r, Math.PI, 1.5 * Math.PI, false);
  s.absarc(hx - r, -hy + r, r, 1.5 * Math.PI, 2 * Math.PI, false);
  s.closePath();
  return s;
}

/** The outline round both rotor axes at distance r. */
export function stadium(r: number, holes: THREE.Path[] = []): THREE.Shape {
  const s = new THREE.Shape();
  s.absarc(X_DRIVE, 0, r, -Math.PI / 2, Math.PI / 2, false);
  s.absarc(-X_DRIVE, 0, r, Math.PI / 2, 1.5 * Math.PI, false);
  s.closePath();
  s.holes.push(...holes);
  return s;
}
export const onBoth = (r: number): THREE.Path[] => [circlePath(r, X_DRIVE), circlePath(r, -X_DRIVE)];

/**
 * Sweeps a closed profile of [distance from the line between the rotor axes, z] round both axes: what `revolve` does
 * for one axis. The profile runs anticlockwise with the solid on its left.
 */
export function sweepRound(profile: Pt[], seg = 20): THREE.BufferGeometry {
  const ring = Array.from({ length: 2 * (seg + 1) }, (_, i) => {
    const left = i > seg;
    const a = (left ? Math.PI / 2 : -Math.PI / 2) + (Math.PI * (i % (seg + 1))) / seg;
    return [left ? -X_DRIVE : X_DRIVE, Math.cos(a), Math.sin(a)];
  });
  const at = ([r, z]: Pt, i: number): [number, number, number] => {
    const [x, c, s] = ring[i % ring.length];
    return [x + r * c, r * s, z];
  };
  const tris: number[] = [];
  for (let k = 0; k < profile.length - 1; k++)
    for (let i = 0; i < ring.length; i++) {
      const [a, b, c, d] = [at(profile[k], i), at(profile[k], i + 1), at(profile[k + 1], i + 1), at(profile[k + 1], i)];
      tris.push(...a, ...b, ...c, ...a, ...c, ...d);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(tris, 3));
  return creased(g, 38);
}

/** A band round both axes with rounded outer edges: from `ri` to `ro`, z0 to z1. */
export const band = (ri: number, ro: number, z0: number, z1: number, r0 = 1.5, r1 = 1.5): THREE.BufferGeometry =>
  sweepRound([[ri, z0], ...arcPts(ro - r0, z0 + r0, r0, -90, 0, 3), ...arcPts(ro - r1, z1 - r1, r1, 0, 90, 3), [ri, z1], [ri, z0]]);

/**
 * A web standing on a wall: outline of [distance from the axis, height], `t` thick, turned by `deg` about the axis;
 * `back` makes it stand towards −z.
 */
export function web(pts: Pt[], t: number, deg: number, z: number, back = false): THREE.BufferGeometry {
  const list = back ? pts.map(([x, y]) => [x, y] as Pt) : pts;
  const g = slab(new THREE.Shape(list.map(([x, y]) => new THREE.Vector2(x, y))), -t / 2, t / 2, 1, 4);
  return g.rotateX(back ? -Math.PI / 2 : Math.PI / 2).rotateZ(deg * DEG).translate(0, 0, z);
}

const Y = new THREE.Vector3(0, 0, 1);
/** Socket head cap screw (ISO 4762 proportions: head 1.5 d across, d high) seated at `at`, pointing along `dir`. */
export function capScrew(d: number, at: [number, number, number], dir: [number, number, number]): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.absarc(0, 0, 0.75 * d, 0, 2 * Math.PI, false);
  const r = (0.8 * d) / Math.sqrt(3);
  s.holes.push(new THREE.Path(Array.from({ length: 6 }, (_, i) => new THREE.Vector2(r * Math.cos(-i * 60 * DEG), r * Math.sin(-i * 60 * DEG)))));
  const g = merge([slab(s, 0, d, 0.06 * d, 8), new THREE.CircleGeometry(1.05 * r, 6).translate(0, 0, 0.45 * d)]);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Y, new THREE.Vector3(...dir)));
  return g.translate(...at);
}
