/**
 * Bodywork of the superbike, built like the real thing: one smooth master hull (superelliptic sections), and
 * the panels are cut out of it along outlines drawn in side view. Every panel gets a turned-in edge (its
 * thickness), so the shut lines between panels read as crisp dark lines, as on a moulded fairing.
 */
import * as THREE from 'three';
import { V, sectionAt, secPoint, surface, type Sec } from './geo';

export type P2 = [number, number];
type Edge = (u: number) => P2;

const clamp01 = (t: number): number => Math.min(1, Math.max(0, t));

/** Smooth curve through 2D points (centripetal Catmull-Rom), parametrised by arc length. */
export function curve2(pts: P2[]): Edge {
  const c = new THREE.CatmullRomCurve3(
    pts.map(([x, y]) => V(x, y, 0)),
    false,
    'centripetal',
  );
  c.arcLengthDivisions = 400;
  return (t) => {
    const p = c.getPointAt(clamp01(t));
    return [p.x, p.y];
  };
}

/** Straight line between two side-view points. */
export const line2 =
  (a: P2, b: P2): Edge =>
  (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/** Angle on the +z side of the hull where its surface passes height y at station x. */
export function thetaAt(keys: Sec[], x: number, y: number): number {
  const s = sectionAt(keys, x);
  const b = y >= s.yc ? s.bt : s.bb;
  const n = y >= s.yc ? s.nt : s.n;
  const t = THREE.MathUtils.clamp((y - s.yc) / b, -0.9995, 0.9995);
  return Math.asin(Math.sign(t) * Math.pow(Math.abs(t), n / 2));
}

/** Hull point at station x and angle θ, pushed out by `off` (mm). */
export function hullPoint(keys: Sec[], x: number, th: number, off = 0): THREE.Vector3 {
  const s = sectionAt(keys, x);
  return secPoint({ ...s, a: s.a + off, bt: s.bt + off, bb: s.bb + off }, th);
}

/** Outward normal of the hull at (x, θ). */
export function hullNormal(keys: Sec[], x: number, th: number): THREE.Vector3 {
  const dth = hullPoint(keys, x, th + 0.002).sub(hullPoint(keys, x, th - 0.002));
  const dx = hullPoint(keys, x + 1, th).sub(hullPoint(keys, x - 1, th));
  const n = dx.cross(dth).normalize();
  const s = sectionAt(keys, x);
  if (n.dot(hullPoint(keys, x, th).sub(V(x, s.yc, 0))) < 0) n.negate();
  return n;
}

export interface PanelOpts {
  /**
   * side: between edges a(u) and b(u) on the +z side. over: from edge a(u) on the +z side over the top to its
   * mirror image. under: the same, under the bottom.
   */
  mode: 'side' | 'over' | 'under';
  /** Distance outside the hull (mm): stacked panels and decals sit a little proud. */
  off?: number;
  /** Depth of the turned-in edge (mm); 0 = none (decals). */
  edge?: number;
  nu?: number;
  nv?: number;
  /** Mirror the panel to the −z side. */
  mirror?: boolean;
}

/** A panel cut out of the hull `keys`. a, b: edges in side view, u from one end of the panel to the other. */
export function hullPanel(keys: Sec[], a: Edge, b: Edge | null, o: PanelOpts): THREE.BufferGeometry {
  const off = o.off ?? 0;
  const nu = o.nu ?? 48;
  const nv = o.nv ?? 24;
  const at = (u: number, v: number, d: number): THREE.Vector3 => {
    const [xa, ya] = a(u);
    const ta = thetaAt(keys, xa, ya);
    if (o.mode === 'side') {
      const [xb, yb] = b!(u);
      const tb = thetaAt(keys, xb, yb);
      return hullPoint(keys, xa + (xb - xa) * v, ta + (tb - ta) * v, d);
    }
    const th = o.mode === 'over' ? ta + v * (Math.PI - 2 * ta) : ta - v * (Math.PI + 2 * ta);
    return hullPoint(keys, xa, th, d);
  };
  const main = surface(nu, nv, (u, v) => at(u, v, off));
  // Face outwards: compare the surface normal in the middle with the hull normal there.
  const mid = Math.floor(nv / 2) * (nu + 1) + Math.floor(nu / 2);
  const pm = new THREE.Vector3().fromBufferAttribute(main.getAttribute('position'), mid);
  const nm = new THREE.Vector3().fromBufferAttribute(main.getAttribute('normal'), mid);
  const s = sectionAt(keys, pm.x);
  const outward = nm.dot(pm.clone().sub(V(pm.x, s.yc, 0))) >= 0;
  const parts = [main];
  const depth = o.edge ?? 5;
  if (depth > 0) {
    // Turned-in edges: a strip from the outer surface inwards along each border.
    const strip = (n: number, f: (t: number) => [number, number]): THREE.BufferGeometry =>
      surface(n, 1, (t, k) => {
        const [u, v] = f(t);
        return at(u, v, off - k * depth);
      });
    parts.push(strip(nv, (t) => [0, t]), strip(nv, (t) => [1, 1 - t]), strip(nu, (t) => [1 - t, 0]), strip(nu, (t) => [t, 1]));
  }
  let g = mergeKeep(parts);
  if (!outward) flipWinding(g);
  if (o.mirror) g = mergeKeep([g, mirrorZ(g)]);
  return g;
}

/** Reverses the triangles (and normals) of an indexed geometry in place. */
export function flipWinding(g: THREE.BufferGeometry): void {
  const idx = g.getIndex();
  if (idx) {
    const a = idx.array as Uint32Array | Uint16Array;
    for (let i = 0; i < a.length; i += 3) {
      const t = a[i + 1];
      a[i + 1] = a[i + 2];
      a[i + 2] = t;
    }
    idx.needsUpdate = true;
  }
  const n = g.getAttribute('normal');
  if (n) {
    for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
    n.needsUpdate = true;
  }
}

/** Copy of a geometry mirrored to the other side (z → −z, winding fixed). */
export function mirrorZ(src: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = src.clone();
  g.scale(1, 1, -1);
  const idx = g.getIndex();
  if (idx) {
    const a = idx.array as Uint32Array | Uint16Array;
    for (let i = 0; i < a.length; i += 3) {
      const t = a[i + 1];
      a[i + 1] = a[i + 2];
      a[i + 2] = t;
    }
    idx.needsUpdate = true;
  }
  g.computeVertexNormals();
  return g;
}

/** Merges indexed geometries with position, uv and normal (no vertex welding: edges stay sharp). */
export function mergeKeep(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  let base = 0;
  for (const g of list) {
    const p = g.getAttribute('position');
    const n = g.getAttribute('normal');
    const t = g.getAttribute('uv');
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      nor.push(n ? n.getX(i) : 0, n ? n.getY(i) : 1, n ? n.getZ(i) : 0);
      uv.push(t ? t.getX(i) : 0, t ? t.getY(i) : 0);
    }
    const ix = g.getIndex();
    if (ix) for (let i = 0; i < ix.count; i++) idx.push(base + ix.getX(i));
    else for (let i = 0; i < p.count; i++) idx.push(base + i);
    base += p.count;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

// ------------------------------------------------------------------ hulls (mm; x forward, y up, z right)

/** Master hull of the fairing: from behind the engine to the beak. Panels are cut out of it. */
export const FAIR: Sec[] = [
  { x: 580, yc: 470, a: 150, bt: 350, bb: 320, n: 3.2 },
  { x: 760, yc: 520, a: 188, bt: 310, bb: 385, n: 3.1 },
  { x: 950, yc: 600, a: 212, bt: 260, bb: 470, n: 3 },
  { x: 1120, yc: 680, a: 226, bt: 232, bb: 540, n: 2.9 },
  { x: 1260, yc: 760, a: 214, bt: 180, bb: 560, n: 2.8, nt: 2.4 },
  { x: 1380, yc: 800, a: 178, bt: 132, bb: 400, n: 2.7, nt: 1.9 },
  { x: 1480, yc: 814, a: 116, bt: 84, bb: 164, n: 2.5, nt: 1.7 },
  { x: 1550, yc: 812, a: 60, bt: 44, bb: 52, n: 2.3, nt: 1.6 },
  { x: 1594, yc: 806, a: 12, bt: 8, bb: 9, n: 2.2, nt: 1.8 },
];

/** Fuel tank (airbox cover), a closed shape. */
export const TANK: Sec[] = [
  { x: 575, yc: 842, a: 40, bt: 22, bb: 30, n: 2.6 },
  { x: 615, yc: 868, a: 150, bt: 80, bb: 72, n: 3 },
  { x: 700, yc: 890, a: 186, bt: 114, bb: 94, n: 3.2 },
  { x: 800, yc: 900, a: 200, bt: 118, bb: 104, n: 3.3 },
  { x: 920, yc: 895, a: 200, bt: 104, bb: 104, n: 3.3 },
  { x: 1030, yc: 882, a: 176, bt: 72, bb: 96, n: 3.1 },
  { x: 1100, yc: 872, a: 124, bt: 30, bb: 84, n: 2.8 },
  { x: 1128, yc: 862, a: 40, bt: 10, bb: 44, n: 2.6 },
];

export const SEAT: Sec[] = [
  { x: 222, yc: 924, a: 40, bt: 10, bb: 14, n: 3 },
  { x: 258, yc: 924, a: 86, bt: 18, bb: 22, n: 4 },
  { x: 400, yc: 886, a: 116, bt: 22, bb: 26, n: 4.6 },
  { x: 560, yc: 853, a: 140, bt: 20, bb: 26, n: 4.6 },
  { x: 612, yc: 840, a: 90, bt: 10, bb: 16, n: 3 },
];

/** Tail (passenger hump and the sharp tip). */
export const TAIL: Sec[] = [
  { x: -58, yc: 1052, a: 16, bt: 6, bb: 8, n: 2.4 },
  { x: -20, yc: 1040, a: 56, bt: 14, bb: 24, n: 3 },
  { x: 60, yc: 1020, a: 92, bt: 22, bb: 50, n: 3.6 },
  { x: 160, yc: 990, a: 116, bt: 28, bb: 90, n: 4 },
  { x: 232, yc: 955, a: 132, bt: 18, bb: 105, n: 4.2 },
  { x: 330, yc: 902, a: 142, bt: 10, bb: 90, n: 4.4 },
  { x: 470, yc: 852, a: 146, bt: 8, bb: 80, n: 4.4 },
];

// ------------------------------------------------------------------ outlines (side view, +z side)

/** Joint between the nose and the side panels, and on to the tip underneath the beak. */
export const NOSE_EDGE: P2[] = [
  [1150, 878],
  [1240, 846],
  [1330, 800],
  [1410, 748],
  [1470, 712],
  [1520, 722],
  [1562, 760],
  [1594, 806],
];

/** Side panel: top edge (rear → front) and the long lower edge (rear edge, bottom, front edge). */
export const SIDE_TOP: P2[] = [
  [990, 808],
  [1080, 818],
  [1150, 840],
  [1240, 836],
  [1330, 792],
  [1410, 742],
  [1466, 706],
];
export const SIDE_LOW: P2[] = [
  [990, 808],
  [925, 738],
  [870, 610],
  [800, 450],
  [700, 330],
  [650, 300],
  [800, 272],
  [1000, 268],
  [1140, 300],
  [1215, 380],
  [1262, 470],
  [1320, 572],
  [1400, 652],
  [1466, 706],
];

/** Lower edge of the tail shell (rear tip → under the seat). */
export const TAIL_EDGE: P2[] = [
  [-58, 1046],
  [-20, 1020],
  [60, 972],
  [160, 905],
  [232, 856],
  [330, 836],
  [470, 800],
];
