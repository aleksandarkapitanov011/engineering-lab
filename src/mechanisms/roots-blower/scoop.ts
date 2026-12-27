/**
 * The scoop: a polished cast shell lofted through rounded cross-sections. Its wide mouth looks forward; behind the
 * throttles it grows narrower and lower towards the back, with three ribs along the top, and opens down to the blower.
 */
import * as THREE from 'three';
import type { Pt } from '../../core/involute';
import { creased, merge } from '../../three/geom';
import { CASE, HAT } from './params';
import { slab } from './shapes';

type V3 = [number, number, number];
const WALL = 4.5;
const FRONT = 128;
/** From here to the back end the shell closes with a round edge. */
const ROUND = -98;
const BACK = -112;
const STATIONS = [FRONT, 116, 104, HAT.throttleZ, CASE.windowZ, 62, 42, 22, 2, -18, -38, -60, -CASE.windowZ, ROUND, -101.6, -105, -108.2, -110.8, BACK];

/** [z, half-width, bottom, top, corner radius] of the outside; smooth between the rows. */
const TABLE = [
  [128, 111, 98, 168, 34],
  [92, 106, 99, 169, 32],
  [50, 94, 100, 170, 27],
  [0, 79, 100, 165, 22],
  [-50, 68, 100, 155, 18],
  [-112, 61, 100, 141, 16],
];
function outside(z: number): number[] {
  const i = Math.max(0, Math.min(TABLE.length - 2, TABLE.findIndex((r, k) => k > 0 && z >= r[0]) - 1));
  const [a, b] = [TABLE[i], TABLE[i + 1]];
  const before = TABLE[i - 1] ?? a;
  const after = TABLE[i + 2] ?? b;
  const h = b[0] - a[0];
  const t = (z - a[0]) / h;
  // Hermite curve through the rows, with the slope of the neighbours at each
  return [1, 2, 3, 4].map((c) => {
    const ma = (b[c] - before[c]) / (b[0] - before[0]);
    const mb = (after[c] - a[c]) / (after[0] - a[0]);
    return (2 * t ** 3 - 3 * t ** 2 + 1) * a[c] + (t ** 3 - 2 * t ** 2 + t) * h * ma + (3 * t ** 2 - 2 * t ** 3) * b[c] + (t ** 3 - t ** 2) * h * mb;
  });
}

const CORNER = 10;
const TOP = 6;
/** Rise of the middle of the top above its edges. */
const CROWN = 4;
/** Cross-section `inset` mm inside the outside; from its second point to its third is the floor over the window. */
export function scoopSection(z: number, inset = 0): Pt[] {
  const past = Math.max(0, Math.min(1, (ROUND - z) / (ROUND - BACK)));
  const all = inset + (ROUND - BACK) * (1 - Math.sqrt(1 - past ** 2)) * 0.9;
  const [w, b, t, corner] = outside(Math.max(z, ROUND));
  const hw = w - all;
  const y0 = b + all;
  const y1 = t - all;
  const r = Math.max(1.5, Math.min(corner, (t - b) / 2 - 0.5) - all);
  const x = Math.min(CASE.windowX, hw - r - 0.5);
  const pts: Pt[] = [[-hw + r, y0], [-x, y0], [x, y0]];
  const arc = (cx: number, cy: number, a0: number, from = 0, last = CORNER): void => {
    for (let i = from; i <= last; i++) {
      const a = a0 + ((Math.PI / 2) * i) / CORNER;
      pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
  };
  arc(hw - r, y0 + r, -Math.PI / 2);
  arc(hw - r, y1 - r, 0);
  for (let i = 1; i < TOP; i++) {
    const u = 1 - (2 * i) / TOP;
    pts.push([(hw - r) * u, y1 + CROWN * (1 - u * u)]);
  }
  arc(-hw + r, y1 - r, Math.PI / 2);
  arc(-hw + r, y0 + r, Math.PI, 0, CORNER - 1);
  return pts;
}
/** Height of the outside of the top at (x, z). */
export function scoopTop(x: number, z: number): number {
  const [w, , t, r] = outside(z);
  return t + CROWN * Math.max(0, 1 - (x / (w - r)) ** 2);
}

export function scoopShell(): THREE.BufferGeometry {
  const tris: number[] = [];
  const quad = (a: V3, b: V3, c: V3, d: V3): void => void tris.push(...a, ...b, ...c, ...a, ...c, ...d);
  const ring = (z: number, inset: number, at = z): V3[] => scoopSection(z, inset).map(([x, y]) => [x, y, at]);
  const back = STATIONS.length - 1;
  const outer = STATIONS.map((z) => ring(z, 0));
  const inner = STATIONS.map((z) => ring(z, WALL, Math.max(z, BACK + WALL)));
  const n = outer[0].length;
  const open = (k: number): boolean => STATIONS[k] <= CASE.windowZ && STATIONS[k + 1] >= -CASE.windowZ;
  for (let k = 0; k < back; k++)
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      if (i === 1 && open(k)) {
        // the sides of the hole in the floor
        quad(outer[k][1], outer[k + 1][1], inner[k + 1][1], inner[k][1]);
        quad(outer[k][2], inner[k][2], inner[k + 1][2], outer[k + 1][2]);
        if (STATIONS[k] === CASE.windowZ) quad(outer[k][1], inner[k][1], inner[k][2], outer[k][2]);
        if (STATIONS[k + 1] === -CASE.windowZ) quad(outer[k + 1][1], outer[k + 1][2], inner[k + 1][2], inner[k + 1][1]);
        continue;
      }
      quad(outer[k][i], outer[k + 1][i], outer[k + 1][j], outer[k][j]);
      quad(inner[k][i], inner[k][j], inner[k + 1][j], inner[k + 1][i]);
    }
  // The lip of the mouth, rounded over from the outside to the inside
  const lip = [0, 1, 2, 3, 4, 5, 6].map((i) => {
    const a = (Math.PI * i) / 6;
    return ring(FRONT, (WALL / 2) * (1 - Math.cos(a)), FRONT + (WALL / 2) * Math.sin(a));
  });
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    for (let k = 0; k < 6; k++) quad(lip[k][i], lip[k][j], lip[k + 1][j], lip[k + 1][i]);
    const mid = (r: V3[]): V3 => [0, (r[1][1] + r[Math.floor(n / 2)][1]) / 2, r[0][2]];
    tris.push(...outer[back][j], ...outer[back][i], ...mid(outer[back]));
    tris.push(...inner[back][i], ...inner[back][j], ...mid(inner[back]));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(tris, 3));
  return merge([creased(g, 42), ...[-34, 0, 34].map(rib)]);
}

/** A rib along the top, growing out of the shell towards the back. */
function rib(x: number): THREE.BufferGeometry {
  const zs = Array.from({ length: 12 }, (_, i) => 34 - (i * (34 - ROUND)) / 11);
  const crest = zs.map((z, i) => new THREE.Vector2(-z, scoopTop(x, z) + 13 * Math.sin((Math.PI / 2) * Math.min(1, i / 9)) - 0.6));
  const foot = zs.map((z) => new THREE.Vector2(-z, scoopTop(x, z) - 3)).reverse();
  // drawn in (−z, y), then turned so that it runs along z
  return slab(new THREE.Shape([...foot.reverse(), ...crest.reverse()]), -3, 3, 1.4, 4).rotateY(Math.PI / 2).translate(x, 0, 0);
}
