/** What the jet's other systems are made of: tanks that follow the skin, pipes with their nuts, bottles. Jet's frame, mm. */
import * as THREE from 'three';
import { roof } from './airframe';
import type { Look, Piece } from './engineLooks';
import { loft, rod, type P, type V3 } from './engineShapes';
import { clip, join, plus, sleeve, track, tube } from './wires';

export type Side = 'R' | 'L';
export const sign = (w: Side): number => (w === 'R' ? 1 : -1);
export const flip = (s: number, list: V3[]): V3[] => list.map(([x, y, z]) => [x, y, s * z]);
export const each = (make: (s: number, w: Side) => Piece): Piece => join(make(1, 'R'), make(-1, 'L'));
export const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry => new THREE.BoxGeometry(x1 - x0, y1 - y0, Math.abs(z1 - z0)).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);

const from = (a: V3, b: V3): V3 => new THREE.Vector3(...b).sub(new THREE.Vector3(...a)).normalize().toArray();

/** The hexagon nut at the end of a pipe, on a face at p. */
export const nut = (p: V3, d: V3, r: number): Piece => ({ steel: [sleeve(plus(p, d, 12), d, r + 6, 24, 6)], brass: [sleeve(plus(p, d, 2.5), d, r + 11, 5, 10)] });

/** A pipe through points with a nut at each end (`ends`), held at some of its points: [which, where the stand ends]. */
export function line(points: V3[], r: number, look: Look, { ends = [true, true], held = [], seg = 7 }: { ends?: [boolean, boolean]; held?: [number, V3][]; seg?: number } = {}): Piece {
  const t = track(points);
  const n = points.length;
  return join(
    { [look]: [tube(t.curve, r, seg)] },
    ends[0] ? nut(points[0], from(points[0], points[1]), r) : {},
    ends[1] ? nut(points[n - 1], from(points[n - 1], points[n - 2]), r) : {},
    ...held.map(([i, to]) => clip(t, i, r, to)),
  );
}
/** Stands up to the frames at these points of a way. */
export const hangers = (points: V3[], at: number[]): [number, V3][] => at.map((i) => [i, [points[i][0], roof(...points[i]) - 30, points[i][2]]]);

/** A bottle with round ends from a to b (the outermost points of its ends). */
export function bottle(a: V3, b: V3, r: number, seg = 18, dome = 0.62): THREE.BufferGeometry {
  const long = new THREE.Vector3(...a).distanceTo(new THREE.Vector3(...b));
  const end = [0.02, 0.4, 0.74, 0.94, 1].map((k): P => [r * k, r * dome * (1 - Math.sqrt(1 - k * k))]);
  const profile = [...end, ...end.map(([u, h]): P => [u, long - h]).reverse()];
  return shaped(a, from(a, b), profile, seg);
}
/** A body turned round the line from p along d; the profile is [radius, distance] in order. */
export function shaped(p: V3, d: V3, profile: P[], seg = 22): THREE.BufferGeometry {
  return new THREE.LatheGeometry(profile.map(([u, h]) => new THREE.Vector2(u, h)), seg)
    .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...d).normalize()))
    .translate(...p);
}

/** A tank between two ends along one direction: at every station `s` its top and bottom over the places `across`. */
export interface TankShape {
  stations: number[];
  across: (s: number) => number[];
  top: (s: number, u: number) => number;
  bottom: (s: number, u: number) => number;
  at: (s: number, u: number, v: number) => V3;
  /** Size of the cut-off edges. */
  edge: number;
}
function outline({ across, top, bottom, at, edge }: TankShape, s: number, inset: number, to = s): V3[] {
  const us = across(s);
  const mid = (us[0] + us[us.length - 1]) / 2;
  const half = (us[us.length - 1] - us[0]) / 2;
  const u = (x: number): number => mid + (x - mid) * (1 - inset / half);
  const last = us.length - 1;
  const cutOff = (i: number): number => (i === 0 || i === last ? edge : 0) + inset;
  return [...us.map((x, i) => at(to, u(x), top(s, x) - cutOff(i))), ...us.map((x, i) => at(to, u(x), bottom(s, x) + cutOff(i))).reverse()];
}
export function tank(t: TankShape): THREE.BufferGeometry {
  const { stations: s, edge } = t;
  const n = s.length - 1;
  const way = Math.sign(s[n] - s[0]);
  return loft([outline(t, s[0], edge), outline(t, s[0], 0, s[0] + way * edge), ...s.slice(1, n).map((x) => outline(t, x, 0)), outline(t, s[n], 0, s[n] - way * edge), outline(t, s[n], edge)]);
}
/** A band round a tank. */
export const strap = (t: TankShape, s: number, wide = 34): THREE.BufferGeometry => loft([outline(t, s, -4, s - wide / 2), outline(t, s, -4, s + wide / 2)]);
/** The lid of a tank with its bolts. */
export const lid = ([x, y, z]: V3, r: number): Piece => ({
  steel: [rod([x, y - 4, z], [x, y + 7, z], r, 20)],
  brass: Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4).map((a) => rod([x + r * 0.8 * Math.cos(a), y + 6, z + r * 0.8 * Math.sin(a)], [x + r * 0.8 * Math.cos(a), y + 11, z + r * 0.8 * Math.sin(a)], 5, 6)),
});
