/** The scoop: a thin shell lofted through rounded cross-sections, open at the front and over the blower's inlet. */
import * as THREE from 'three';
import type { Pt } from '../../core/involute';
import { creased, merge } from '../../three/geom';
import { CASE, HAT } from './params';

type V3 = [number, number, number];
const WALL = 4;
const FRONT = 122;
/** Where the closed back begins: behind it only the round end cap. */
const STATIONS = [FRONT, 104, HAT.throttleZ, CASE.windowZ, 55, 25, -5, -35, -60, -CASE.windowZ, -95, -108, -117, -122];

/** [z, half-width, bottom, top] of the outside; smooth between the rows. */
const TABLE: [number, number, number, number][] = [
  [122, 100, 100, 163],
  [80, 102, 100, 168],
  [0, 99, 100, 172],
  [-80, 82, 100, 160],
  [-108, 70, 101, 146],
  [-122, 58, 108, 132],
];
function outside(z: number): [number, number, number] {
  const i = Math.max(0, Math.min(TABLE.length - 2, TABLE.findIndex((r, k) => k > 0 && z >= r[0]) - 1));
  const [a, b] = [TABLE[i], TABLE[i + 1]];
  const before = TABLE[Math.max(0, i - 1)];
  const after = TABLE[Math.min(TABLE.length - 1, i + 2)];
  const t = (a[0] - z) / (a[0] - b[0]);
  const at = (c: 1 | 2 | 3): number => {
    // Hermite, with the slope of the neighbours at each row
    const h = a[0] - b[0];
    const ma = before === a ? (b[c] - a[c]) / h : (b[c] - before[c]) / (before[0] - b[0]);
    const mb = after === b ? (b[c] - a[c]) / h : (after[c] - a[c]) / (a[0] - after[0]);
    return (2 * t ** 3 - 3 * t ** 2 + 1) * a[c] + (t ** 3 - 2 * t ** 2 + t) * h * ma + (3 * t ** 2 - 2 * t ** 3) * b[c] + (t ** 3 - t ** 2) * h * mb;
  };
  return [at(1), at(2), at(3)];
}

const CORNER = 9;
/** Cross-section `inset` mm inside the outside; the second point to the third is the floor over the window. */
export function scoopSection(z: number, inset = 0): Pt[] {
  const [w, b, t] = outside(z);
  const hw = w - inset;
  const y0 = b + inset;
  const y1 = t - inset;
  const rb = Math.min(24, (t - b) / 2 - 1) - inset;
  const rt = Math.min(30, (t - b) / 2 - 1) - inset;
  const pts: Pt[] = [[-Math.max(hw - rb, CASE.windowX + 2), y0], [-CASE.windowX, y0], [CASE.windowX, y0]];
  const arc = (cx: number, cy: number, r: number, a0: number, last = CORNER): void => {
    for (let i = 0; i <= last; i++) {
      const a = a0 + ((Math.PI / 2) * i) / CORNER;
      pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
  };
  arc(hw - rb, y0 + rb, rb, -Math.PI / 2);
  arc(hw - rt, y1 - rt, rt, 0);
  arc(-hw + rt, y1 - rt, rt, Math.PI / 2);
  arc(-hw + rb, y0 + rb, rb, Math.PI, CORNER - 1);
  return pts;
}

export function scoopShell(): THREE.BufferGeometry {
  const tris: number[] = [];
  const quad = (a: V3, b: V3, c: V3, d: V3): void => void tris.push(...a, ...b, ...c, ...a, ...c, ...d);
  const ring = (z: number, inset: number, at = z): V3[] => scoopSection(z, inset).map(([x, y]) => [x, y, at]);
  const back = STATIONS.length - 1;
  const outer = STATIONS.map((z) => ring(z, 0));
  const inner = STATIONS.map((z, k) => ring(z, WALL, k === back ? z + WALL : z));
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
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    quad(outer[0][i], outer[0][j], inner[0][j], inner[0][i]);
    const mid = (r: V3[]): V3 => [0, (r[1][1] + r[Math.floor(n / 2)][1]) / 2, r[0][2]];
    tris.push(...outer[back][j], ...outer[back][i], ...mid(outer[back]));
    tris.push(...inner[back][i], ...inner[back][j], ...mid(inner[back]));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(tris, 3));
  g.deleteAttribute('uv');
  const shell = creased(g, 40);
  // a rolled lip round the mouth
  const lip = new THREE.CatmullRomCurve3(scoopSection(FRONT, WALL / 2).map(([x, y]) => new THREE.Vector3(x, y, FRONT)), true, 'chordal');
  const bead = new THREE.TubeGeometry(lip, 120, 3.4, 10, true);
  bead.deleteAttribute('uv');
  shell.deleteAttribute('uv');
  return merge([shell, bead]);
}
