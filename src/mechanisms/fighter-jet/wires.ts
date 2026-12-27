/** What the jet's wiring is made of: wires, looms, plugs, clips and boxes. Jet's frame, mm. */
import * as THREE from 'three';
import { join, plus } from '../jet-engine/wiring';
import type { Look, Piece } from './engineLooks';
import { lerp, loft, rod, type P, type V3 } from './engineShapes';

export { join, plus };
const UP = new THREE.Vector3(0, 1, 0);
const vec = (p: V3): THREE.Vector3 => new THREE.Vector3(...p);

/** A way through points; `at(i)` is the i-th of them, with the direction there. */
export function track(points: V3[]): { points: V3[]; curve: THREE.CatmullRomCurve3; at: (i: number) => { p: V3; d: V3 } } {
  const curve = new THREE.CatmullRomCurve3(points.map(vec), false, 'centripetal');
  return { points, curve, at: (i) => ({ p: points[i], d: curve.getTangent(i / (points.length - 1)).toArray() }) };
}
export type Track = ReturnType<typeof track>;

/** Where along a curve (0…1 of its length) points are needed so that straight pieces stay within `tol` of it. */
export function stations(curve: THREE.Curve<THREE.Vector3>, tol = 1.6): number[] {
  const n = Math.max(8, Math.round(curve.getLength() / 25));
  const p = curve.getSpacedPoints(n);
  const line = new THREE.Line3();
  const near = new THREE.Vector3();
  const split = (a: number, b: number): number[] => {
    line.set(p[a], p[b]);
    let [far, at] = [0, 0];
    for (let i = a + 1; i < b; i++) {
      const d = line.closestPointToPoint(p[i], true, near).distanceTo(p[i]);
      if (d > far) [far, at] = [d, i];
    }
    return far <= tol ? [a] : [...split(a, at), ...split(at, b)];
  };
  return [...split(0, n), n].map((i) => i / n);
}
/** A way given by its points alone: a tube along it has a ring at each of them and nowhere else. */
class Way extends THREE.Curve<THREE.Vector3> {
  constructor(private readonly p: THREE.Vector3[], private readonly d: THREE.Vector3[]) {
    super();
  }
  override getPointAt(u: number, to = new THREE.Vector3()): THREE.Vector3 {
    return to.copy(this.p[Math.round(u * (this.p.length - 1))]);
  }
  override getTangentAt(u: number, to = new THREE.Vector3()): THREE.Vector3 {
    return to.copy(this.d[Math.round(u * (this.d.length - 1))]);
  }
}
const pipe = (p: THREE.Vector3[], d: THREE.Vector3[], r: number, seg: number): THREE.BufferGeometry => new THREE.TubeGeometry(new Way(p, d), p.length - 1, r, seg);
/** A tube along a curve, with rings only where it bends. */
export function tube(c: THREE.Curve<THREE.Vector3>, r: number, seg = 6): THREE.BufferGeometry {
  const at = stations(c);
  return pipe(at.map((k) => c.getPointAt(k)), at.map((k) => c.getTangentAt(k)), r, seg);
}

/** One wire. */
export const wire = (points: V3[], r = 7): THREE.BufferGeometry => tube(track(points).curve, r);

const HEX: P[] = [[0, 0], ...Array.from({ length: 6 }, (_, i): P => [Math.sin((i * Math.PI) / 3), Math.cos((i * Math.PI) / 3)])];
/** Outer radius of a bundle of n wires of the radius r. */
export const girth = (n: number, r: number): number => (n > 4 ? 3.06 : n > 2 ? 2.2 : 2) * r;
/** Wires that run together with a white tie every so often. `up` must not point along the way. */
export function loom(t: Track, looks: Look[], r = 7, up: V3 = [0, 1, 0], ties = 330): Piece {
  const long = t.curve.getLength();
  const count = looks.length;
  const lines: THREE.Vector3[][] = looks.map(() => []);
  const frame = (k: number): [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3] => {
    const [p, d] = [t.curve.getPointAt(k), t.curve.getTangentAt(k)];
    const h = vec(up);
    h.addScaledVector(d, -h.dot(d)).normalize();
    return [p, d, h, new THREE.Vector3().crossVectors(d, h)];
  };
  const along: THREE.Vector3[] = [];
  for (const k of stations(t.curve)) {
    const [p, d, h, side] = frame(k);
    along.push(d);
    looks.forEach((_, i) => {
      const a = ((i + 0.5) * 2 * Math.PI) / count;
      const [u, v] = count > 4 ? HEX[i].map((x) => x * 2.05 * r) : [1.15 * r * Math.sin(a), 1.15 * r * Math.cos(a)];
      lines[i].push(p.clone().addScaledVector(side, u).addScaledVector(h, v));
    });
  }
  const white: THREE.BufferGeometry[] = [];
  for (let s = ties * 0.6; s < long - 60; s += ties) {
    const [p, d] = frame(s / long);
    white.push(sleeve(p.toArray(), d.toArray(), girth(count, r) + 1, 12, 8));
  }
  const out: Piece = white.length ? { white } : {};
  looks.forEach((look, i) => (out[look] ??= []).push(pipe(lines[i], along, r, 5)));
  return out;
}

/** A short cylinder round a point of a way. */
export function sleeve(p: V3, d: V3, r: number, long: number, seg = 9): THREE.BufferGeometry {
  return new THREE.CylinderGeometry(r, r, long, seg).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, vec(d).normalize())).translate(...p);
}
/** The moulded boot where a branch leaves a loom, or where it ends. */
export const boot = (t: Track, i: number, g: number, long = 74): Piece => {
  const { p, d } = t.at(i);
  return { cable: [sleeve(p, d, g + 4, long, 10)] };
};

/** A plug in its socket on a face at p, pointing along d. */
export const PLUG = 62;
export function plug(p: V3, d: V3, s = 1, wide = false): Piece {
  const q = new THREE.Quaternion().setFromUnitVectors(UP, vec(d).normalize());
  const shell = (a: number, b: number, h0: number, h1: number, seg: number, open = false): THREE.BufferGeometry =>
    new THREE.CylinderGeometry(b * s, a * s, (h1 - h0) * s, seg, 1, open).translate(0, ((h0 + h1) / 2) * s, 0).applyQuaternion(q).translate(...p);
  const flange = new THREE.BoxGeometry(48 * s, 7 * s, 48 * s).translate(0, 2.5 * s, 0).applyQuaternion(q).translate(...p);
  return { steel: [flange], brass: [shell(17, 17, 0, 19, 8, true), shell(22, 22, 19, 35, 8)], cable: [shell(18, wide ? 14 : 9, 35, PLUG, 8, true)] };
}
/** The first two points of a wire that leaves a plug. */
export const leave = (p: V3, d: V3, s = 1): V3[] => {
  const n = vec(d).normalize().toArray();
  return [plus(p, n, (PLUG - 8) * s), plus(p, n, (PLUG + 16) * s)];
};
/** A wire between two plugs. */
export function link(a: [V3, V3], b: [V3, V3], mids: V3[] = [], look: Look = 'cable', r = 7, s = 1): Piece {
  return join(plug(...a, s), plug(...b, s), { [look]: [wire([...leave(...a, s), ...mids, ...leave(...b, s).reverse()], r)] });
}

/** A cushioned clip round the way at point i, on a stand that ends at `to`. */
export function clip(t: Track, i: number, g: number, to: V3): Piece {
  const { p, d } = t.at(i);
  const dir = vec(to).sub(vec(p));
  const foot = dir.clone().normalize();
  const from = vec(p).addScaledVector(foot, g).toArray();
  return { steel: [sleeve(p, d, g + 5, 20, 8), rod(from, to, 6, 5), sleeve(to, foot.toArray(), 17, 6, 6)], cable: [sleeve(p, d, g + 3, 30, 8)] };
}

/** A box of electronics: body with cut corners, lid with screws, cooling ribs, data plate, feet down to `base`. */
export function crate([x0, x1]: P, [y0, y1]: P, [z0, z1]: P, base: number, ribs = 0, body: Look = 'unit'): Piece {
  const c = 10;
  const loop = (y: number, k: number): V3[] => [[x0 + k + c, y, z0 + k], [x1 - k - c, y, z0 + k], [x1 - k, y, z0 + k + c], [x1 - k, y, z1 - k - c], [x1 - k - c, y, z1 - k], [x0 + k + c, y, z1 - k], [x0 + k, y, z1 - k - c], [x0 + k, y, z0 + k + c]];
  const [xm, zm] = [(x0 + x1) / 2, (z0 + z1) / 2];
  const block = (x: number, y: number, z: number, w: number, h: number, l: number): THREE.BufferGeometry => new THREE.BoxGeometry(w, h, l).translate(x, y, z);
  return {
    [body]: [
      loft([loop(y0, 5), loop(y1 - 14, 5)]),
      loft([loop(y1 - 15, 0), loop(y1, 0)]),
      ...Array.from({ length: ribs }, (_, i) => block(lerp(x0 + 45, x1 - 45, i / Math.max(1, ribs - 1)), y1 + 7, zm, 6, 16, z1 - z0 - 60)),
    ],
    steel: [
      ...[x0 + 20, x1 - 20].flatMap((x) => [z0 + 20, z1 - 20].map((z) => rod([x, y1 - 2, z], [x, y1 + 5, z], 7, 6))),
      ...(y0 > base ? [x0 + 40, x1 - 40].flatMap((x) => [z0 + 30, z1 - 30].map((z) => block(x, (y0 + base) / 2, z, 40, y0 - base, 30))) : []),
    ],
    ...(ribs ? {} : { white: [block(xm, y1 + 0.8, zm, 78, 2, 44)] }),
  };
}
