/** Finer shapes for the engine shown on its own (mm, engine frame: +z forwards along the axis, +y up, +x to the left). */
import * as THREE from 'three';
import { merge } from '../../three/geom';
import { lerp, loft, pipe, turn, wall, type BladeRow, type P, type V3 } from '../fighter-jet/engineShapes';

const RAD = Math.PI / 180;
/** A point on a cylinder: angle in degrees from the top, positive to the left. */
export const cyl = (angle: number, r: number, z: number): V3 => [r * Math.sin(angle * RAD), r * Math.cos(angle * RAD), z];
/** Turns a shape made at the top of the engine to the given angles. */
export function at(g: THREE.BufferGeometry, angles: number[]): THREE.BufferGeometry {
  const list = angles.map((a) => g.clone().rotateZ(-a * RAD));
  g.dispose();
  return merge(list);
}
/** `n` angles evenly between a0 and a1, in the middle of equal shares. */
export const shares = (n: number, a0 = -180, a1 = 180): number[] => Array.from({ length: n }, (_, i) => a0 + ((i + 0.5) * (a1 - a0)) / n);

/** Part of a ring: the closed outline of [radius, z] corners, from the angle a0 to a1. */
export function arc(outline: P[], a0: number, a1: number, seg = Math.max(2, Math.round((a1 - a0) / 5))): THREE.BufferGeometry {
  if (a1 - a0 >= 360) return turn(outline, seg);
  return loft(Array.from({ length: seg + 1 }, (_, i) => outline.map(([r, z]) => cyl(lerp(a0, a1, i / seg), r, z))));
}
/** The same from a line `inner` and a thickness outwards. */
export const shell = (inner: P[], t: number, a0: number, a1: number, seg?: number): THREE.BufferGeometry =>
  a1 - a0 >= 360 ? wall(inner, t, seg) : arc([...inner, ...inner.map(([r, z]): P => [r + t, z]).reverse()], a0, a1, seg);
export const band = (r0: number, r1: number, z0: number, z1: number, a0 = -180, a1 = 180, seg = Math.max(2, Math.round((a1 - a0) / 5))): THREE.BufferGeometry =>
  arc([[r0, z0], [r1, z0], [r1, z1], [r0, z1]], a0, a1, seg);

export interface FoilRow extends Omit<BladeRow, 'fine' | 'plain' | 'n'> {
  /** Where the blades stand, degrees. */
  angles: number[];
  /** Points on each side between the two edges, and sections from root to tip. */
  points?: number;
  sections?: number;
}
/** Thickness of a wing section along its length (1 where it is thickest, round in front, sharp behind). */
const fullness = (s: number): number => 9.95 * (0.2969 * Math.sqrt(s) - 0.126 * s - 0.3516 * s ** 2 + 0.2843 * s ** 3 - 0.1036 * s ** 4);
/** A row of blades with the section of a wing: round in front, sharp behind, twisted from root to tip. */
export function foils(b: FoilRow): THREE.BufferGeometry {
  const len = b.z[0] - b.z[1];
  const m = b.points ?? 4;
  const along = Array.from({ length: m }, (_, i) => 0.5 * (1 - Math.cos((Math.PI * (i + 1)) / (m + 1))));
  const n = b.sections ?? 3;
  const loops = Array.from({ length: n }, (_, k) => k / (n - 1)).map((f): V3[] => {
    const slope = Math.tan(lerp(b.lean[0], b.lean[1], f) * RAD);
    const point = (s: number, side: number): V3 => {
      const r = lerp(lerp(b.root[0], b.root[1], s), lerp(b.tip[0], b.tip[1], s), f);
      const half = (side * fullness(s) * b.thick * len * Math.hypot(1, slope) * lerp(1, 0.6, f)) / 2;
      const t = (s - 0.5) * len * slope + b.camber * len * 4 * s * (1 - s) + half;
      return [r * Math.sin(t / r), r * Math.cos(t / r), lerp(b.z[0], b.z[1], s)];
    };
    return [point(0, 0), ...along.map((s) => point(s, 1)), point(1, 0), ...[...along].reverse().map((s) => point(s, -1))];
  });
  return at(loft(loops, 'first'), b.angles);
}

/** Bolts through flanges between z0 and z1: a hexagonal head in front, a nut behind, a shank where two flanges meet. */
export function bolts(r: number, z0: number, z1: number, angles: number[], size = 5): THREE.BufferGeometry {
  const tall = size * 0.8;
  const hex = (z: number, front: boolean): THREE.BufferGeometry[] => [
    new THREE.CylinderGeometry(size, size, tall, 6, 1, true).toNonIndexed().rotateX(Math.PI / 2).translate(0, r, z + (front ? tall : -tall) / 2),
    new THREE.CircleGeometry(size, 6).toNonIndexed().rotateX(front ? 0 : Math.PI).rotateZ(Math.PI / 6).translate(0, r, z + (front ? tall : -tall)),
  ];
  // (Off the flange they were made on, the undersides of the heads can be seen.)
  const under = (z: number, front: boolean): THREE.BufferGeometry => new THREE.CircleGeometry(size, 6).toNonIndexed().rotateX(front ? Math.PI : 0).rotateZ(Math.PI / 6).translate(0, r, z);
  const shank = z1 - z0 < 12 ? [] : [under(z1, true), under(z0, false), new THREE.CylinderGeometry(size * 0.55, size * 0.55, z1 - z0 + tall, 6, 1, true).toNonIndexed().rotateX(Math.PI / 2).translate(0, r, (z0 + z1) / 2)];
  return at(merge([...hex(z1, true), ...hex(z0, false), ...shank]), angles);
}
/** Bolts across the split of a casing, along both its sides: heads on the plane y = h (up) or -h (down). */
export function splitBolts(x: number, h: number, up: boolean, zs: number[], size = 5): THREE.BufferGeometry {
  const list: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) for (const z of zs) list.push(new THREE.CylinderGeometry(size, size, size * 0.8, 6).toNonIndexed().translate(s * x, (up ? 1 : -1) * (h + size * 0.4), z));
  return merge(list);
}

/**
 * A cylindrical (or tapering) wall with real holes: `n` cells round, one row between each two of the heights `zs`
 * (falling). `hole(i, row)` is the hole's radius in a cell, 0 for none. `inner(z)`: the inner radius.
 */
export function perforated(inner: (z: number) => number, t: number, zs: number[], n: number, hole: (i: number, row: number) => number, a0 = -180, a1 = 180): THREE.BufferGeometry {
  const pos: number[] = [];
  const [a, b, c, e] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  /** A triangle that faces along (dx, dy, dz). */
  const tri = (p: V3, q: V3, r: V3, d: V3): void => {
    a.set(...p);
    e.crossVectors(b.set(...q).sub(a), c.set(...r).sub(a));
    pos.push(...p, ...(e.x * d[0] + e.y * d[1] + e.z * d[2] > 0 ? [...q, ...r] : [...r, ...q]));
  };
  const quad = (p: V3, q: V3, r: V3, s: V3, d: V3): void => {
    tri(p, q, r, d);
    tri(p, r, s, d);
  };
  const step = (a1 - a0) / n;
  for (let row = 0; row + 1 < zs.length; row++) {
    const [z1, z0] = [zs[row], zs[row + 1]];
    for (let i = 0; i < n; i++) {
      const [l, r] = [a0 + i * step, a0 + (i + 1) * step];
      const [am, zm] = [(l + r) / 2, (z0 + z1) / 2];
      const rho = hole(i, row);
      const rims: V3[][] = [];
      for (const k of [0, t]) {
        const on = (angle: number, z: number): V3 => cyl(angle, inner(z) + k, z);
        const out = cyl(am, k ? 1 : -1, 0);
        const corners = [on(l, z0), on(r, z0), on(r, z1), on(l, z1)];
        if (!rho) {
          quad(corners[0], corners[1], corners[2], corners[3], out);
          continue;
        }
        const wide = inner(zm) * RAD;
        // Eight points, two of them near every corner.
        const rim = Array.from({ length: 8 }, (_, j) => (202.5 + 45 * j) * RAD).map((w) => on(am + (rho * Math.cos(w)) / wide, zm + rho * Math.sin(w)));
        rims.push(rim);
        for (let q = 0; q < 4; q++) {
          tri(corners[q], rim[2 * q], rim[2 * q + 1], out);
          quad(corners[q], corners[(q + 1) % 4], rim[(2 * q + 2) % 8], rim[2 * q + 1], out);
        }
      }
      if (rho)
        for (let j = 0; j < 8; j++) {
          const w = (202.5 + 45 * (j + 0.5)) * RAD;
          const [cx, cy] = [Math.cos(am * RAD), Math.sin(am * RAD)];
          quad(rims[0][j], rims[0][(j + 1) % 8], rims[1][(j + 1) % 8], rims[1][j], [-Math.cos(w) * cx, Math.cos(w) * cy, -Math.sin(w)]);
        }
      if (!row) quad(cyl(l, inner(z1), z1), cyl(r, inner(z1), z1), cyl(r, inner(z1) + t, z1), cyl(l, inner(z1) + t, z1), [0, 0, 1]);
      if (row + 2 === zs.length) quad(cyl(l, inner(z0), z0), cyl(r, inner(z0), z0), cyl(r, inner(z0) + t, z0), cyl(l, inner(z0) + t, z0), [0, 0, -1]);
      if (a1 - a0 < 360)
        for (const [end, edge, dir] of [[0, l, -1], [n - 1, r, 1]])
          if (i === end) quad(cyl(edge, inner(z0), z0), cyl(edge, inner(z1), z1), cyl(edge, inner(z1) + t, z1), cyl(edge, inner(z0) + t, z0), [dir * Math.cos(edge * RAD), -dir * Math.sin(edge * RAD), 0]);
    }
  }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** A tube through points, with a coupling nut at each end. */
export function line(points: V3[], r: number, steps = 26, ends = true): THREE.BufferGeometry[] {
  const out = [pipe(points, r, steps, 9)];
  if (!ends) return out;
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  for (const [t, s] of [[0, 1], [1, -1]]) {
    const d = curve.getTangent(t).multiplyScalar(s);
    const long = r * 1.8;
    const nut = new THREE.CylinderGeometry(r * 1.55, r * 1.55, long, 6).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d));
    out.push(nut.translate(...curve.getPoint(t).addScaledVector(d, long / 2).toArray()));
  }
  return out;
}

/** A ring-shaped tube round the axis. */
export const hoop = (r: number, tube: number, z: number, seg = 64): THREE.BufferGeometry => new THREE.TorusGeometry(r, tube, 8, seg).translate(0, 0, z);
/** A box with its middle at an angle and radius on the engine. */
export const block = (angle: number, r: number, z: number, wide: number, tall: number, long: number): THREE.BufferGeometry =>
  at(new THREE.BoxGeometry(wide, tall, long).translate(0, r, z), [angle]);
/** A round post standing on a cylinder, from radius r0 to r1. */
export const post = (angle: number, r0: number, r1: number, z: number, radius: number, seg = 14): THREE.BufferGeometry =>
  at(new THREE.CylinderGeometry(radius, radius, r1 - r0, seg).translate(0, (r0 + r1) / 2, z), [angle]);
