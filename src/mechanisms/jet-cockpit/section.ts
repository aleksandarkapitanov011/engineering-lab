/** The four bulkheads that close the piece of the nose round the cockpit where it is cut out of the jet. Jet's frame, mm. */
import * as THREE from 'three';
import type { Piece } from '../fighter-jet/engineLooks';
import { loft, rod, type P, type V3 } from '../fighter-jet/engineShapes';
import { cabin } from './glb';

/** Where the piece is cut: x from … to, and to both sides (scripts/compress-jet.mjs has the same). */
export const SECTION = [7050, 9540, 600] as const;
const [X0, X1, SIDE] = SECTION;
/** The bulkheads stand this far inside the edge of the skin. */
const IN = 1.5;

/** Outline [z, y] of the skin at x, seen from its middle (0, y0): the outermost line met in every direction. */
function outline(x: number, y0: number): P[] {
  const lines = cabin.cut('skin', 'x', x);
  const corners = [-1, 1].flatMap((s) => lines.flatMap(([z1, y1, z2, y2]) => [[z1, y1], [z2, y2]]).filter(([z]) => z * s > SIDE - 1).map(([z, y]) => Math.atan2(z, y - y0)));
  const angles = [...Array.from({ length: 144 }, (_, i) => ((i - 72) * Math.PI) / 72), ...(corners.length ? [Math.min(...corners.filter((a) => a > 0)), Math.max(...corners), Math.max(...corners.filter((a) => a < 0)), Math.min(...corners)] : [])];
  const points = [...new Set(angles)].sort((a, b) => a - b).map((a): P => {
    const [du, dv] = [Math.sin(a), Math.cos(a)];
    let t = 0;
    for (const [z1, y1, z2, y2] of lines) {
      const [ez, ey] = [z2 - z1, y2 - y1];
      const det = du * ey - dv * ez;
      if (Math.abs(det) < 1e-9) continue;
      const w = (z1 * dv - (y1 - y0) * du) / det;
      const far = (z1 * ey - (y1 - y0) * ez) / det;
      if (w >= -1e-4 && w <= 1.0001) t = Math.max(t, far);
    }
    const side = SIDE / Math.max(1e-6, Math.abs(du));
    const r = (t > 0 ? Math.min(t, side) : side) - IN;
    return [r * du, y0 + r * dv];
  });
  return points;
}

/** An upright stiffener or a level one on a wall across the jet, standing out to x + `out`. */
const rib = (a: P, b: P, x: number, out: number): THREE.BufferGeometry => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [n, m] = [(-(b[1] - a[1]) / l) * 13, ((b[0] - a[0]) / l) * 13];
  return loft([a, b].map(([z, y]): V3[] => [[x, y - m * 1.5, z - n * 1.5], [x + out, y - m, z - n], [x + out, y + m, z + n], [x, y + m * 1.5, z + n * 1.5]]));
};

function across(x: number, thick: number, y0: number, out: number): THREE.BufferGeometry[] {
  const edge = outline(x + thick / 2, y0);
  const shape = new THREE.Shape(edge.map(([z, y]) => new THREE.Vector2(-z, y)));
  const plate = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false }).rotateY(Math.PI / 2).translate(x, 0, 0);
  const face = out > 0 ? x + thick - 0.5 : x + 0.5;
  const reach = (a: number): number => {
    const [z, y] = edge.reduce((p, q) => (Math.abs(Math.atan2(q[0], q[1] - y0) - a) < Math.abs(Math.atan2(p[0], p[1] - y0) - a) ? q : p));
    return Math.hypot(z, y - y0);
  };
  const spokes = Array.from({ length: 8 }, (_, i) => ((i - 3.5) * Math.PI) / 4).map((a) => {
    const r = reach(a) - 26;
    return rib([110 * Math.sin(a), y0 + 110 * Math.cos(a)], [r * Math.sin(a), y0 + r * Math.cos(a)], face, out);
  });
  return [plate, ...spokes, rod([face, y0, 0], [face + out * 1.2, y0, 0], 124, 28)];
}

/** Along a side: between the lower and the upper skin of the wing root, as far forward as it goes. */
function along(s: number): THREE.BufferGeometry[] {
  const z = s * (SIDE - 0.6);
  const lines = cabin.cut('skin', 'z', z);
  const stations: [number, number, number][] = [];
  // (Closer together towards the point, where the two skins meet.)
  for (let x = X0 + 2; x < X1; x += stations.length > 1 && stations.at(-1)![2] - stations.at(-1)![1] < 160 ? 8 : 40) {
    const y = lines.flatMap(([x1, y1, x2, y2]) => (x1 < x !== x2 < x ? [y1 + ((y2 - y1) * (x - x1)) / (x2 - x1)] : []));
    if (y.length < 2) break;
    const [lo, hi] = [Math.min(...y) + IN, Math.max(...y) - IN];
    if (hi - lo < 1) break;
    stations.push([x, lo, hi]);
  }
  const wall = loft(stations.map(([x, lo, hi]): V3[] => [[x, lo, z], [x, hi, z], [x, hi, z - s * 3], [x, lo, z - s * 3]]));
  const ribs = stations.filter(([, lo, hi], i) => i % 7 === 5 && hi - lo > 170);
  return [wall, ...ribs.map(([x, lo, hi]) => loft([lo + 22, hi - 22].map((y): V3[] => [[x - 20, y, z - s], [x - 12, y, z + s * 9], [x + 12, y, z + s * 9], [x + 20, y, z - s]])))];
}

export const bulkheads = (): Piece => ({ primer: [...across(X0 + 1, 2.4, 2300, -10), ...across(X1 - 3.4, 2.4, 2200, 10), ...along(1), ...along(-1)] });
