/** Turns the mean flow of the calculation into the small file the app shows (src/three/flowPack.ts). */
import { CP_RANGE, SPEED_RANGE, toByte, writeFlow, type FlowGrid } from '../../src/three/flowPack';
import type { Grid } from './shape';
import { riderMesh, surfaceNets, type NetMesh } from './rider';

const ROAD = 37;
type P3 = [number, number, number];
/** The wake shows from the rider's back on: further ahead it is a thin layer that would hide the bike. */
const WAKE_FROM: [number, number] = [420, -40];

export interface Solved {
  g: Grid;
  area: number;
  cda: number;
  steps: number;
}

export function packFlow({ g, area, cda, steps }: Solved, mean: Float32Array, kind: Uint32Array): Uint8Array {
  const { nx, ny, nz, h } = g;
  const id = (i: number, j: number, k: number): number => i + nx * (j + ny * k);
  const at = (i: number, j: number, k: number): P3 => [g.front - (i + 0.5) * h, ROAD + (j - 0.5) * h, (k + 0.5 - nz / 2) * h];
  const cell = (x: number, y: number, z: number): P3 => [(g.front - x) / h - 0.5, (y - ROAD) / h + 0.5, z / h + nz / 2 - 0.5];
  const solid = (c: number): boolean => kind[c] >= 1 && kind[c] <= 4;
  /** Value `d` of the mean flow between the cells; the body's cells do not count. */
  const sample = (p: P3, d: number): number => {
    const [a, b, c] = cell(...p);
    const [i, j, k] = [a, b, c].map(Math.floor);
    if (i < 0 || j < 0 || k < 0 || i >= nx - 1 || j >= ny - 1 || k >= nz - 1) return d ? 0 : 1;
    let sum = 0;
    let all = 0;
    for (let q = 0; q < 8; q++) {
      const [x, y, z] = [q & 1, (q >> 1) & 1, q >> 2];
      const n = id(i + x, j + y, k + z);
      if (solid(n)) continue;
      const w = (x ? a - i : 1 - a + i) * (y ? b - j : 1 - b + j) * (z ? c - k : 1 - c + k);
      sum += w * mean[4 * n + d];
      all += w;
    }
    return all > 1e-6 ? sum / all : 0;
  };
  const speed = (p: P3): number => Math.hypot(sample(p, 0), sample(p, 1), sample(p, 2));

  // ---- the pressure round the body ----
  const lo = cell(1950, ROAD, -470).map(Math.floor) as P3;
  const hi = cell(-480, 1420, 470).map(Math.ceil) as P3;
  const n: P3 = [hi[0] - lo[0] + 1, hi[1] - lo[1] + 1, hi[2] - lo[2] + 1];
  const vid = (i: number, j: number, k: number): number => i + n[0] * (j + n[1] * k);
  let vol = new Float32Array(n[0] * n[1] * n[2]).fill(NaN);
  for (let k = 0; k < n[2]; k++)
    for (let j = 0; j < n[1]; j++)
      for (let i = 0; i < n[0]; i++) {
        const c = id(lo[0] + i, lo[1] + j, lo[2] + k);
        if (!solid(c)) vol[vid(i, j, k)] = Math.min(1.05, Math.max(-2.4, mean[4 * c + 3]));
      }
  /** One round of averaging: `fill` gives values to the cells without one, otherwise the ones with a value are smoothed. */
  const round = (fill: boolean): void => {
    const out = vol.slice();
    for (let k = 0; k < n[2]; k++)
      for (let j = 0; j < n[1]; j++)
        for (let i = 0; i < n[0]; i++) {
          const c = vid(i, j, k);
          if (Number.isNaN(vol[c]) !== fill) continue;
          let sum = 0;
          let all = 0;
          for (let dk = -1; dk <= 1; dk++)
            for (let dj = -1; dj <= 1; dj++)
              for (let di = -1; di <= 1; di++) {
                const [x, y, z] = [i + di, j + dj, k + dk];
                if (x < 0 || y < 0 || z < 0 || x >= n[0] || y >= n[1] || z >= n[2]) continue;
                const v = vol[vid(x, y, z)];
                if (Number.isNaN(v)) continue;
                const w = 1 / (1 << (Math.abs(di) + Math.abs(dj) + Math.abs(dk)));
                sum += w * v;
                all += w;
              }
          if (all) out[c] = sum / all;
        }
    vol = out;
  };
  round(false);
  for (let r = 0; r < 5; r++) round(true);
  const cp = Uint8Array.from(vol, (v) => toByte(Number.isNaN(v) ? 0 : v, CP_RANGE));
  const volume: FlowGrid = { n, from: at(...lo), step: [-h, h, h] };

  // ---- the slice along the middle ----
  const i0 = Math.max(1, Math.floor(cell(2500, 0, 0)[0]));
  const i1 = Math.min(nx - 62, Math.ceil(cell(-2900, 0, 0)[0]));
  const j1 = Math.min(ny - 3, Math.ceil(cell(0, 2000, 0)[1]));
  const m: P3 = [i1 - i0 + 1, j1, 1];
  const plane = new Uint8Array(4 * m[0] * m[1]);
  const mid = (nz - 1) / 2;
  for (let j = 0; j < m[1]; j++)
    for (let i = 0; i < m[0]; i++) {
      const c = [Math.floor(mid), Math.ceil(mid)].map((k) => id(i0 + i, 1 + j, k)).filter((q) => !solid(q));
      const o = 4 * (i + m[0] * j);
      const avg = (f: (q: number) => number): number => c.reduce((s, q) => s + f(4 * q), 0) / Math.max(1, c.length);
      plane[o] = toByte(avg((q) => Math.hypot(mean[q], mean[q + 1], mean[q + 2])), SPEED_RANGE);
      plane[o + 1] = toByte(avg((q) => mean[q + 3]), CP_RANGE);
      plane[o + 2] = c.length ? 255 : 0;
      plane[o + 3] = 255;
    }
  // The body's points next to the air take its colour, so that no gap shows between the slice and the parts.
  for (let r = 0; r < 2; r++) {
    const was = plane.slice();
    for (let j = 0; j < m[1]; j++)
      for (let i = 0; i < m[0]; i++) {
        const o = 4 * (i + m[0] * j);
        if (was[o + 2]) continue;
        const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [i + a, j + b]).filter(([a, b]) => a >= 0 && b >= 0 && a < m[0] && b < m[1]).map(([a, b]) => 4 * (a + m[0] * b)).filter((q) => was[q + 2]);
        if (!near.length) continue;
        for (const d of [0, 1]) plane[o + d] = near.reduce((s, q) => s + was[q + d], 0) / near.length;
        plane[o + 2] = 128;
      }
  }
  const slice: FlowGrid = { n: m, from: [at(i0, 1, 0)[0], at(0, 1, 0)[1], 0], step: [-h, h, 0] };

  // ---- streamlines ----
  const lines: number[] = [];
  const pts: number[] = [];
  const spd: number[] = [];
  const time: number[] = [];
  const START = 2350;
  const END = -2500;
  const near = (p: P3): boolean => {
    const [i, j, k] = cell(...p).map(Math.round);
    const r = Math.ceil(130 / h);
    for (const d of [r, Math.ceil(r / 2), 2])
      for (const [x, y, z] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], [0, 0.7, 0.7], [0, 0.7, -0.7], [0, -0.7, 0.7], [0, -0.7, -0.7]]) {
        const [a, b, c] = [i + Math.round(x * d), j + Math.round(y * d), k + Math.round(z * d)];
        if (a < 1 || b < 1 || c < 1 || a >= nx - 1 || b >= ny - 1 || c >= nz - 1) continue;
        if (solid(id(a, b, c))) return true;
      }
    return false;
  };
  const vel = (p: P3): P3 => [-sample(p, 0), sample(p, 1), sample(p, 2)];
  for (let y = 90; y <= 1500; y += 86)
    for (let z = -430; z <= 431; z += 86) {
      let p: P3 = [START, y, z];
      const own: number[][] = [];
      let t = 0;
      let sinceLast = 1e9;
      let close = false;
      for (let q = 0; q < 6000 && p[0] > END; q++) {
        const v = vel(p);
        const s = Math.hypot(...v);
        if (sinceLast >= 28) {
          own.push([...p, s, t]);
          sinceLast = 0;
          close ||= near(p);
        }
        if (s < 0.012) break;
        const dt = 7 / s; // (7 mm at a time)
        const half = vel([p[0] + (v[0] * dt) / 2, p[1] + (v[1] * dt) / 2, p[2] + (v[2] * dt) / 2]);
        const next: P3 = [p[0] + half[0] * dt, p[1] + half[1] * dt, p[2] + half[2] * dt];
        const c = cell(...next).map(Math.round);
        if (c[1] < 1 || c[0] < 0 || c[2] < 0 || c[1] >= ny || c[2] >= nz || solid(id(c[0], c[1], c[2]))) break;
        sinceLast += Math.hypot(next[0] - p[0], next[1] - p[1], next[2] - p[2]);
        p = next;
        t += dt;
        if (t > 16000) break;
      }
      if (!close || own.length < 30) continue;
      lines.push(own.length);
      for (const o of own) {
        pts.push(o[0], o[1], o[2]);
        spd.push(toByte(o[3], SPEED_RANGE));
        time.push(Math.min(65535, o[4] * 4));
      }
    }

  // ---- the wake ----
  const H = Math.max(24, 1.75 * h);
  const box: [P3, P3] = [[WAKE_FROM[0] + 60, ROAD + H / 2, -650], [-2500, 1550, 650]];
  const q: P3 = [Math.ceil((box[0][0] - box[1][0]) / H), Math.ceil((box[1][1] - box[0][1]) / H), Math.ceil((box[1][2] - box[0][2]) / H)];
  const where = (i: number, j: number, k: number): P3 => [box[0][0] - i * H, box[0][1] + j * H, box[0][2] + k * H];
  // (Not the thin layer that covers all of the body: it would hide the bike.)
  const R = Math.round(56 / h);
  const touching = (p: P3): boolean => {
    const [i, j, k] = cell(...p).map(Math.round);
    for (let dk = -R; dk <= R; dk++) for (let dj = -R; dj <= R; dj++) for (let di = -R; di <= R; di++) if (di * di + dj * dj + dk * dk <= R * R + 1 && j + dj > 0 && solid(id(i + di, j + dj, k + dk))) return true;
    return false;
  };
  let energy = new Float32Array(q[0] * q[1] * q[2]);
  for (let k = 0; k < q[2]; k++)
    for (let j = 0; j < q[1]; j++)
      for (let i = 0; i < q[0]; i++) {
        const p = where(i, j, k);
        const edge = i === 0 || j === 0 || k === 0 || i === q[0] - 1 || j === q[1] - 1 || k === q[2] - 1;
        energy[i + q[0] * (j + q[1] * k)] = edge || touching(p) ? 1 : sample(p, 3) + speed(p) ** 2;
      }
  // (One light round of smoothing: the time the average took still shows in the far wake.)
  const soft = energy.slice();
  for (let k = 1; k < q[2] - 1; k++)
    for (let j = 1; j < q[1] - 1; j++)
      for (let i = 1; i < q[0] - 1; i++) {
        const c = i + q[0] * (j + q[1] * k);
        const side = [1, -1, q[0], -q[0], q[0] * q[1], -q[0] * q[1]];
        soft[c] = 0.5 * energy[c] + (0.5 / 6) * side.reduce((s, d) => s + energy[c + d], 0);
      }
  energy = soft;
  const wake = biggest(surfaceNets((i, j, k) => energy[i + q[0] * (j + q[1] * k)] - 0.45, q, where));
  const wakeSpeed = new Uint8Array(wake.position.length / 3);
  for (let v = 0; v < wakeSpeed.length; v++) wakeSpeed[v] = toByte(speed([wake.position[3 * v], wake.position[3 * v + 1], wake.position[3 * v + 2]]), SPEED_RANGE);

  const body = riderMesh(12);
  const round16 = (a: ArrayLike<number>): Int16Array => Int16Array.from(a, (v) => Math.round(v));
  return writeFlow({
    cda,
    area,
    cell: h,
    cells: (nx * ny * nz) / 1e6,
    steps,
    volume,
    slice,
    wakeFrom: WAKE_FROM,
    lines,
    cp,
    plane,
    linePoints: round16(pts),
    lineSpeed: Uint8Array.from(spd),
    lineTime: Uint16Array.from(time),
    wake: round16(wake.position),
    wakeIndex: wake.index,
    wakeSpeed,
    // (Quarter millimetres: whole ones would show as facets on the helmet.)
    body: round16(body.position.map((v) => 4 * v)),
    bodyIndex: body.index,
  });
}

/** The pieces of a surface with at least a tenth of the triangles of its biggest one. */
function biggest(m: NetMesh): NetMesh {
  const count = m.position.length / 3;
  const root = Int32Array.from({ length: count }, (_, i) => i);
  const find = (i: number): number => {
    while (root[i] !== i) i = root[i] = root[root[i]];
    return i;
  };
  for (let t = 0; t < m.index.length; t += 3) for (const o of [1, 2]) root[find(m.index[t + o])] = find(m.index[t]);
  const size = new Map<number, number>();
  for (let t = 0; t < m.index.length; t += 3) size.set(find(m.index[t]), (size.get(find(m.index[t])) ?? 0) + 1);
  const top = Math.max(0, ...size.values());
  const to = new Int32Array(count).fill(-1);
  const pos: number[] = [];
  const index: number[] = [];
  for (let t = 0; t < m.index.length; t++) {
    const v = m.index[t];
    if (size.get(find(v))! < top / 10) continue;
    if (to[v] < 0) {
      to[v] = pos.length / 3;
      pos.push(m.position[3 * v], m.position[3 * v + 1], m.position[3 * v + 2]);
    }
    index.push(to[v]);
  }
  return { position: Float32Array.from(pos), index: Uint32Array.from(index) };
}
