/**
 * Finite element models of the track bike's flat parts (plane stress, constant-strain triangles, solved by
 * src/core/fem2d.ts), and the report-style plots of their results.
 *
 *  - The mesh: a polar grid over the ring rIn…rOut, its cells kept where their middle is in the part (inside
 *    the outline, out of the holes); the nodes along the cuts are then moved onto the outline or the hole they
 *    stand next to, so the mesh follows the part's real edges and not a staircase.
 *  - Lookups: the result at a point of the 3D part (the triangle it falls in, or the nearest node).
 *  - Plots: von Mises contour in bands with an MPa scale, the deformed shape magnified, and the convergence
 *    of the peak stress as the mesh gets finer.
 * Units: mm, N, MPa.
 */
import type { LText } from '../../core/types';
import { holdPlateInSteps, type FemResult, type HeldPlate, type Material2D, type Mesh2D } from '../../core/fem2d';
import { fmt, lt } from '../../i18n';

export type Pt = [number, number];

/** The part: a ring rIn…rOut, cut by an outline (teeth, given as a closed polygon) and by holes. */
export interface Region {
  rIn: number;
  rOut: number;
  outline?: Pt[];
  holes: Pt[][];
  /**
   * The grid round: a multiple of `pattern` divisions, the first at `phase` (rad). Teeth mesh alike when the
   * grid repeats with them; default 60 from 0, so 6- and 10-fold patterns (arms, bolts, bobbins) fall alike.
   */
  pattern?: number;
  phase?: number;
}

export interface PlateMesh extends Mesh2D {
  /** Target element size, mm. */
  h: number;
  /** Boundary edges (node pairs) and the boundary nodes. */
  edges: Int32Array;
  boundary: Uint8Array;
}

// ------------------------------------------------------------------ geometry

const TAU = Math.PI * 2;

export function insidePoly(x: number, y: number, poly: Pt[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Nearest point of a closed polygon to (x, y), and its distance. */
export function nearestOnPoly(x: number, y: number, poly: Pt[]): { p: Pt; d: number } {
  let px = poly[0][0];
  let py = poly[0][1];
  let bd = Infinity;
  let [ax, ay] = poly[poly.length - 1];
  for (let i = 0; i < poly.length; i++) {
    const bx = poly[i][0];
    const by = poly[i][1];
    const ex = bx - ax;
    const ey = by - ay;
    const l2 = ex * ex + ey * ey || 1e-12;
    const t = Math.min(1, Math.max(0, ((x - ax) * ex + (y - ay) * ey) / l2));
    const dx = ax + t * ex - x;
    const dy = ay + t * ey - y;
    const d = dx * dx + dy * dy;
    if (d < bd) {
      bd = d;
      px = x + dx;
      py = y + dy;
    }
    ax = bx;
    ay = by;
  }
  return { p: [px, py], d: Math.sqrt(bd) };
}

/** Radius of a star-shaped outline (seen from the centre) at the angle a, from its points sorted by angle. */
function polarOutline(poly: Pt[]): (a: number) => number {
  const pts = poly.map(([x, y]) => [(Math.atan2(y, x) + TAU) % TAU, Math.hypot(x, y)] as Pt).sort((p, q) => p[0] - q[0]);
  const ang = pts.map((p) => p[0]);
  const rad = pts.map((p) => p[1]);
  const n = pts.length;
  return (a: number): number => {
    a = ((a % TAU) + TAU) % TAU;
    let lo = 0;
    let hi = n;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (ang[mid] < a) lo = mid + 1;
      else hi = mid;
    }
    const i1 = lo % n;
    const i0 = (lo - 1 + n) % n;
    let span = ang[i1] - ang[i0];
    let off = a - ang[i0];
    if (span <= 0) span += TAU;
    if (off < 0) off += TAU;
    return rad[i0] + ((rad[i1] - rad[i0]) * off) / span;
  };
}

/** A slot round the axle: the band rIn…rOut between the angles a0 and a1, its ends rounded right round. */
export function slot(rIn: number, rOut: number, a0: number, a1: number, n = 24): Pt[] {
  const rc = (rIn + rOut) / 2;
  const hw = (rOut - rIn) / 2;
  const pts: Pt[] = [];
  const at = (a: number, r: number): Pt => [r * Math.cos(a), r * Math.sin(a)];
  for (let i = 0; i <= n; i++) pts.push(at(a0 + ((a1 - a0) * i) / n, rOut));
  const [c1x, c1y] = at(a1, rc);
  for (let i = 1; i < n; i++) {
    const b = a1 + (Math.PI * i) / n;
    pts.push([c1x + hw * Math.cos(b), c1y + hw * Math.sin(b)]);
  }
  for (let i = 0; i <= n; i++) pts.push(at(a1 + ((a0 - a1) * i) / n, rIn));
  const [c0x, c0y] = at(a0, rc);
  for (let i = 1; i < n; i++) {
    const b = a0 + Math.PI + (Math.PI * i) / n;
    pts.push([c0x + hw * Math.cos(b), c0y + hw * Math.sin(b)]);
  }
  return pts;
}

// ------------------------------------------------------------------ mesh

/** Polar mesh of the region with elements about h in size, its cut edges moved onto the part's edges. */
export function plateMesh(reg: Region, h: number): PlateMesh {
  const nr = Math.max(2, Math.ceil((reg.rOut - reg.rIn) / h));
  const rRef = reg.rIn + 0.7 * (reg.rOut - reg.rIn);
  const pattern = reg.pattern ?? 60;
  const phase = reg.phase ?? 0;
  const nt = pattern * Math.max(1, Math.round((TAU * rRef) / h / pattern));
  const radii = Array.from({ length: nr + 1 }, (_, i) => reg.rIn + ((reg.rOut - reg.rIn) * i) / nr);
  const angles = Array.from({ length: nt }, (_, j) => phase + (TAU * j) / nt);
  return gridMesh(reg, radii, angles, h);
}

/**
 * Polar mesh on given grid lines: `radii` from rIn to rOut, `angles` rising through one turn (the last cell
 * closes on the first line). Finer lines where the stresses change fast give a graded mesh.
 */
export function gridMesh(reg: Region, radii: number[], angles: number[], h: number): PlateMesh {
  const nr = radii.length - 1;
  const nt = angles.length;
  const dAng = (j: number): number => (j + 1 < nt ? angles[j + 1] : angles[0] + TAU) - angles[j];
  const nNode = (nr + 1) * nt;
  const id = (i: number, j: number): number => i * nt + (((j % nt) + nt) % nt);
  const X = new Float64Array(nNode);
  const Y = new Float64Array(nNode);
  for (let i = 0; i <= nr; i++)
    for (let j = 0; j < nt; j++) {
      X[id(i, j)] = radii[i] * Math.cos(angles[j]);
      Y[id(i, j)] = radii[i] * Math.sin(angles[j]);
    }
  const outer = reg.outline ? polarOutline(reg.outline) : null;
  const boxes = reg.holes.map((p) => {
    let x0 = Infinity;
    let x1 = -Infinity;
    let y0 = Infinity;
    let y1 = -Infinity;
    for (const [x, y] of p) {
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
    return [x0, x1, y0, y1];
  });
  const inside = (x: number, y: number): boolean => {
    const r = Math.hypot(x, y);
    if (r < reg.rIn || r > reg.rOut) return false;
    if (outer && r > outer(Math.atan2(y, x))) return false;
    for (let k = 0; k < reg.holes.length; k++) {
      const b = boxes[k];
      if (x >= b[0] && x <= b[1] && y >= b[2] && y <= b[3] && insidePoly(x, y, reg.holes[k])) return false;
    }
    return true;
  };
  const nearest = (x: number, y: number): { p: Pt; d: number } | null => {
    let best = reg.outline ? nearestOnPoly(x, y, reg.outline) : null;
    for (let k = 0; k < reg.holes.length; k++) {
      const b = boxes[k];
      const mg = 1.5 * h;
      if (x < b[0] - mg || x > b[1] + mg || y < b[2] - mg || y > b[3] + mg) continue;
      const o = nearestOnPoly(x, y, reg.holes[k]);
      if (!best || o.d < best.d) best = o;
    }
    return best;
  };
  const mid = (i: number, j: number): Pt => {
    const r = (radii[i] + radii[i + 1]) / 2;
    const a = angles[j] + dAng(j) / 2;
    return [r * Math.cos(a), r * Math.sin(a)];
  };
  const cellArea = (i: number, j: number): number => ((radii[i] + radii[i + 1]) / 2) * dAng(j) * (radii[i + 1] - radii[i]);
  // About a cell: the largest of the cells round the node.
  const reach = (i: number, j: number): number =>
    Math.max(radii[Math.min(nr, i + 1)] - radii[i], radii[i] - radii[Math.max(0, i - 1)], radii[i] * Math.max(dAng(j), dAng((j - 1 + nt) % nt)));
  return cutGrid({ nr, nt, X, Y, closed: true, mid, inside, nearest, cellArea, reach }, h);
}

/** A grid of cells (i, j), its corners the nodes (i, j) … (i + 1, j + 1) at (X, Y) [i·nt + j], and the part to cut from it. */
interface Grid {
  nr: number;
  nt: number;
  X: Float64Array;
  Y: Float64Array;
  /** The last column of nodes joins the first (a ring); otherwise nt counts the nodes, one more than the cells. */
  closed: boolean;
  mid(i: number, j: number): Pt;
  inside(x: number, y: number): boolean;
  /** The nearest point of the part's edges, and how far it is. */
  nearest(x: number, y: number): { p: Pt; d: number } | null;
  cellArea(i: number, j: number): number;
  /** The size of the cells round a node: it is not moved farther than about this. */
  reach(i: number, j: number): number;
}

/** Keeps the cells whose middle is in the part and moves the nodes along the cuts onto its edges. */
function cutGrid(grid: Grid, h: number): PlateMesh {
  const { nr, nt, X, Y } = grid;
  const nNode = (nr + 1) * nt;
  const id = (i: number, j: number): number => i * nt + (((j % nt) + nt) % nt);
  // Counter-clockwise: out along the radius, then round.
  const corners = (i: number, j: number): [number, number, number, number] => [id(i, j), id(i + 1, j), id(i + 1, j + 1), id(i, j + 1)];
  const keep = new Uint8Array(nr * nt);
  for (let i = 0; i < nr; i++)
    for (let j = 0; j < (grid.closed ? nt : nt - 1); j++) keep[i * nt + j] = grid.inside(...grid.mid(i, j)) ? 1 : 0;
  // Nodes on a cut: corners of a kept cell and of a cut-away one.
  const kept = new Uint8Array(nNode);
  const cut = new Uint8Array(nNode);
  for (let i = 0; i < nr; i++)
    for (let j = 0; j < nt; j++) for (const n of corners(i, j)) (keep[i * nt + j] ? kept : cut)[n] = 1;
  // The cells round each node, to check them after a move.
  const cellsOf = (n: number): number[] => {
    const i = Math.floor(n / nt);
    const j = n % nt;
    const out: number[] = [];
    for (const ci of [i - 1, i]) for (const cj of [j - 1, j]) if (ci >= 0 && ci < nr && keep[ci * nt + ((cj + nt) % nt)]) out.push(ci * nt + ((cj + nt) % nt));
    return out;
  };
  const area = (a: number, b: number, c: number): number => ((X[b] - X[a]) * (Y[c] - Y[a]) - (X[c] - X[a]) * (Y[b] - Y[a])) / 2;
  /** The better split of a cell into two triangles, or null if neither keeps both of them sound. */
  const split = (c: number, min: number): [number, number, number][] | null => {
    const [a, b, cc, d] = corners(Math.floor(c / nt), c % nt);
    const options: [number, number, number][][] = [
      [
        [a, b, cc],
        [a, cc, d],
      ],
      [
        [a, b, d],
        [b, cc, d],
      ],
    ];
    let best: [number, number, number][] | null = null;
    let bestMin = -Infinity;
    for (const o of options) {
      const m = Math.min(...o.map(([p, q, r]) => area(p, q, r)));
      if (m > bestMin) {
        bestMin = m;
        best = o;
      }
    }
    const least = min * grid.cellArea(Math.floor(c / nt), c % nt);
    if (bestMin > least) return best;
    if (grid.closed) return null;
    // A corner that sticks out alone may be cut off: no other cell needs it.
    const ring = [a, b, cc, d];
    let one: [number, number, number] | null = null;
    let most = least;
    ring.forEach((corner, k) => {
      if (cellsOf(corner).length > 1) return;
      const rest: [number, number, number] = [ring[(k + 1) % 4], ring[(k + 2) % 4], ring[(k + 3) % 4]];
      const q = area(...rest);
      if (q > most) [one, most] = [rest, q];
    });
    return one && [one];
  };
  const moved = new Uint8Array(nNode);
  // (Once more for a mesh of squares: a node may only find room after its neighbours have moved.)
  for (let k = 0; k < (grid.closed ? 1 : 3) * nNode; k++) {
    const n = k % nNode;
    if (!kept[n] || !cut[n] || moved[n]) continue;
    const target = grid.nearest(X[n], Y[n]);
    if (!target || target.d > 0.8 * grid.reach(Math.floor(n / nt), n % nt)) continue;
    const [ox, oy] = [X[n], Y[n]];
    [X[n], Y[n]] = target.p;
    moved[n] = 1;
    if (cellsOf(n).some((c) => !split(c, 0.06))) {
      X[n] = ox;
      Y[n] = oy;
      moved[n] = 0;
    }
  }
  const tris: number[] = [];
  for (let c = 0; c < nr * nt; c++) {
    if (!keep[c]) continue;
    const s = split(c, 0.01);
    if (s) for (const t of s) tris.push(...t);
  }
  return finishMesh(X, Y, tris, h);
}

/** A mesh of the triangles `tris` (node numbers, three each): only the nodes they use, and its edges. */
export function finishMesh(X: ArrayLike<number>, Y: ArrayLike<number>, tris: number[], h: number): PlateMesh {
  const nNode = X.length;
  // Compact the node numbers.
  const map = new Int32Array(nNode).fill(-1);
  let m = 0;
  for (const n of tris) if (map[n] < 0) map[n] = m++;
  const x = new Float64Array(m);
  const y = new Float64Array(m);
  for (let n = 0; n < nNode; n++)
    if (map[n] >= 0) {
      x[map[n]] = X[n];
      y[map[n]] = Y[n];
    }
  const tri = Int32Array.from(tris, (n) => map[n]);
  // Boundary: edges of one triangle only.
  const count = new Map<number, number>();
  const key = (a: number, b: number): number => (a < b ? a * m + b : b * m + a);
  for (let e = 0; e < tri.length; e += 3)
    for (let k = 0; k < 3; k++) {
      const kk = key(tri[e + k], tri[e + ((k + 1) % 3)]);
      count.set(kk, (count.get(kk) ?? 0) + 1);
    }
  const edges: number[] = [];
  const boundary = new Uint8Array(m);
  for (const [kk, c] of count)
    if (c === 1) {
      const a = Math.floor(kk / m);
      const b = kk % m;
      edges.push(a, b);
      boundary[a] = 1;
      boundary[b] = 1;
    }
  return { x, y, tri, h, edges: Int32Array.from(edges), boundary };
}

// ------------------------------------------------------------------ solution

/** A load at a node, N. */
export interface NodeLoad {
  node: number;
  fx: number;
  fy: number;
}

export interface PlateSolution {
  mesh: PlateMesh;
  fem: FemResult;
  fixed: number[];
  loads: NodeLoad[];
  /** Elements away from where the load goes in (farther than `exclude` from every loaded node): the peak is read there. */
  far: Uint8Array;
  /** Peak von Mises stress (element) away from the load, and where. */
  peak: number;
  peakAt: Pt;
}

/** A part meshed and held, ready for any load. */
export interface PlateModel {
  mesh: PlateMesh;
  held: HeldPlate;
  fixed: number[];
}
/** In steps, so that the page can work it out ahead without a stop; `all` takes them at once. */
export function* plateModel(mesh: PlateMesh, mat: Material2D, fixed: number[]): Generator<void, PlateModel> {
  return { mesh, held: yield* holdPlateInSteps(mesh, mat, fixed.flatMap((n) => [2 * n, 2 * n + 1])), fixed };
}
export function all<T>(steps: Generator<void, T>): T {
  for (;;) {
    const s = steps.next();
    if (s.done) return s.value;
  }
}

const done = new Map<Generator<void, PlateModel>, PlateModel>();
/** One step of a model (a few milliseconds of work); false when there is nothing left to do. */
export function stepOf(steps: Generator<void, PlateModel>): boolean {
  if (done.has(steps)) return false;
  const s = steps.next();
  if (s.done) done.set(steps, s.value);
  return true;
}
/** The model itself: what is left of its steps at once. */
export function modelOf(steps: Generator<void, PlateModel>): PlateModel {
  while (stepOf(steps));
  return done.get(steps)!;
}

export function loadPlate({ mesh, held, fixed }: PlateModel, loads: NodeLoad[], exclude: number): PlateSolution {
  const f = new Float64Array(mesh.x.length * 2);
  for (const l of loads) {
    f[2 * l.node] += l.fx;
    f[2 * l.node + 1] += l.fy;
  }
  const fem = held.solve(f);
  // The same zone round the loads on every mesh (Saint-Venant), so the peaks of the meshes compare.
  const at = loads.map((l) => [mesh.x[l.node], mesh.y[l.node]]);
  const far = new Uint8Array(mesh.tri.length / 3);
  let peak = 0;
  let peakAt: Pt = [0, 0];
  for (let e = 0; e < far.length; e++) {
    const [a, b, c] = [mesh.tri[3 * e], mesh.tri[3 * e + 1], mesh.tri[3 * e + 2]];
    const cx = (mesh.x[a] + mesh.x[b] + mesh.x[c]) / 3;
    const cy = (mesh.y[a] + mesh.y[b] + mesh.y[c]) / 3;
    far[e] = exclude <= 0 || at.every(([x, y]) => (cx - x) ** 2 + (cy - y) ** 2 > exclude * exclude) ? 1 : 0;
    if (far[e] && fem.vm[e] > peak) {
      peak = fem.vm[e];
      peakAt = [cx, cy];
    }
  }
  return { mesh, fem, fixed, loads, far, peak, peakAt };
}

type Locator = (x: number, y: number, nodal: Float64Array) => number | null;
const locators = new WeakMap<PlateMesh, Locator>();

/** Finds the result at a point of the part: in the triangle it falls in, else at the nearest node close by. */
export function locator(mesh: PlateMesh): Locator {
  let find = locators.get(mesh);
  if (!find) locators.set(mesh, (find = makeLocator(mesh)));
  return find;
}

/** Lists of things by the square of a grid they lie in, one after the other in `items` from `start[square]` on. */
function sorted(squares: number, each: (put: (square: number, item: number) => void) => void): { start: Int32Array; items: Int32Array } {
  const start = new Int32Array(squares + 1);
  each((square) => void start[square + 1]++);
  for (let i = 0; i < squares; i++) start[i + 1] += start[i];
  const next = start.slice();
  const items = new Int32Array(start[squares]);
  each((square, item) => void (items[next[square]++] = item));
  return { start, items };
}

function makeLocator(mesh: PlateMesh): Locator {
  const { x, y, tri } = mesh;
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (let i = 0; i < x.length; i++) {
    x0 = Math.min(x0, x[i]);
    x1 = Math.max(x1, x[i]);
    y0 = Math.min(y0, y[i]);
    y1 = Math.max(y1, y[i]);
  }
  const cs = 2 * mesh.h;
  const nx = Math.ceil((x1 - x0) / cs) + 1;
  const ny = Math.ceil((y1 - y0) / cs) + 1;
  const col = (px: number): number => Math.floor((px - x0) / cs);
  const row = (py: number): number => Math.floor((py - y0) / cs);
  const elements = sorted(nx * ny, (put) => {
    for (let e = 0; e < tri.length / 3; e++) {
      const [a, b, c] = [tri[3 * e], tri[3 * e + 1], tri[3 * e + 2]];
      const i1 = col(Math.max(x[a], x[b], x[c]));
      const j1 = row(Math.max(y[a], y[b], y[c]));
      for (let j = row(Math.min(y[a], y[b], y[c])); j <= j1; j++) for (let i = col(Math.min(x[a], x[b], x[c])); i <= i1; i++) put(j * nx + i, e);
    }
  });
  const nodes = sorted(nx * ny, (put) => {
    for (let n = 0; n < x.length; n++) put(row(y[n]) * nx + col(x[n]), n);
  });
  // Points just off the mesh (bevels, the cut edges' chords): the nearest node within a few mm.
  const reach = Math.max(1.5 * mesh.h, 4);
  const span = Math.ceil(reach / cs);
  return (px, py, nodal) => {
    const bi = col(px);
    const bj = row(py);
    if (bi >= 0 && bj >= 0 && bi < nx && bj < ny) {
      const q = bj * nx + bi;
      for (let k = elements.start[q]; k < elements.start[q + 1]; k++) {
        const e = 3 * elements.items[k];
        const a = tri[e];
        const b = tri[e + 1];
        const c = tri[e + 2];
        const d = (y[b] - y[c]) * (x[a] - x[c]) + (x[c] - x[b]) * (y[a] - y[c]);
        const l1 = ((y[b] - y[c]) * (px - x[c]) + (x[c] - x[b]) * (py - y[c])) / d;
        const l2 = ((y[c] - y[a]) * (px - x[c]) + (x[a] - x[c]) * (py - y[c])) / d;
        const l3 = 1 - l1 - l2;
        if (l1 >= -1e-6 && l2 >= -1e-6 && l3 >= -1e-6) return l1 * nodal[a] + l2 * nodal[b] + l3 * nodal[c];
      }
    }
    let near = -1;
    let nd = reach * reach;
    for (let j = Math.max(0, bj - span); j <= Math.min(ny - 1, bj + span); j++)
      for (let i = Math.max(0, bi - span); i <= Math.min(nx - 1, bi + span); i++) {
        const q = j * nx + i;
        for (let k = nodes.start[q]; k < nodes.start[q + 1]; k++) {
          const n = nodes.items[k];
          const dd = (px - x[n]) ** 2 + (py - y[n]) ** 2;
          if (dd < nd) {
            nd = dd;
            near = n;
          }
        }
      }
    return near >= 0 ? nodal[near] : null;
  };
}

// ------------------------------------------------------------------ plots

const BANDS = 12;
export const INK = '#e8edf4';
export const DIM = 'rgba(232,237,244,0.55)';
export const FONT = (size: number, weight = 600): string => `${weight} ${size}px system-ui, "Segoe UI", sans-serif`;

/** A step of 1, 2 or 5 × 10ⁿ near span/n. */
export function niceStep(span: number, n: number): number {
  const raw = span / n;
  const p = 10 ** Math.floor(Math.log10(raw));
  const f = raw / p;
  return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * p;
}

/** Fits the mesh into the box (x0, y0, w, h), flipped so +y is up. */
function fit(mesh: PlateMesh, bx: number, by: number, bw: number, bh: number, rot = 0): (x: number, y: number) => Pt {
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  let x0 = Infinity;
  let x1 = -Infinity;
  let y0 = Infinity;
  let y1 = -Infinity;
  for (let i = 0; i < mesh.x.length; i++) {
    const X = c * mesh.x[i] - s * mesh.y[i];
    const Y = s * mesh.x[i] + c * mesh.y[i];
    x0 = Math.min(x0, X);
    x1 = Math.max(x1, X);
    y0 = Math.min(y0, Y);
    y1 = Math.max(y1, Y);
  }
  const k = Math.min(bw / (x1 - x0), bh / (y1 - y0));
  const ox = bx + (bw - (x1 - x0) * k) / 2;
  const oy = by + (bh - (y1 - y0) * k) / 2;
  return (x, y) => [ox + (c * x - s * y - x0) * k, oy + (y1 - (s * x + c * y)) * k];
}

/** Vertical colour bar in bands, 0…top, with its unit. */
function colourBar(ctx: CanvasRenderingContext2D, colour: (t: number) => string, x: number, y: number, h: number, top: number, unit: string, digits = 0): void {
  const bh = h / BANDS;
  for (let i = 0; i < BANDS; i++) {
    ctx.fillStyle = colour((i + 0.5) / BANDS);
    ctx.fillRect(x, y + h - (i + 1) * bh, 14, bh + 0.5);
  }
  ctx.strokeStyle = DIM;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, 14, h);
  ctx.fillStyle = INK;
  ctx.font = FONT(10, 500);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  for (let i = 0; i <= 4; i++) ctx.fillText(fmt((top * i) / 4, digits), x + 19, y + h - (h * i) / 4);
  ctx.textBaseline = 'alphabetic';
  ctx.font = FONT(11);
  ctx.fillText(unit, x - 2, y - 8);
}

function boundary(ctx: CanvasRenderingContext2D, mesh: PlateMesh, P: (n: number) => Pt, style: string, width: number): void {
  ctx.strokeStyle = style;
  ctx.lineWidth = width;
  ctx.beginPath();
  for (let k = 0; k < mesh.edges.length; k += 2) {
    ctx.moveTo(...P(mesh.edges[k]));
    ctx.lineTo(...P(mesh.edges[k + 1]));
  }
  ctx.stroke();
}

/** Fills the elements in bands of `value` (per node, averaged per element) over 0…top: every band in one go. */
function bands(ctx: CanvasRenderingContext2D, mesh: PlateMesh, P: (n: number) => Pt, value: (n: number) => number, top: number, colour: (t: number) => string, lines: boolean): void {
  const { tri } = mesh;
  const at = Array.from(mesh.x, (_, n) => P(n));
  const v = Float64Array.from(mesh.x, (_, n) => value(n));
  const byBand: number[][] = Array.from({ length: BANDS }, () => []);
  for (let e = 0; e < tri.length; e += 3) {
    const mean = (v[tri[e]] + v[tri[e + 1]] + v[tri[e + 2]]) / 3;
    byBand[Math.min(BANDS - 1, Math.max(0, Math.floor((mean / top) * BANDS)))].push(e);
  }
  const outline = (e: number): void => {
    const [a, b, c] = [at[tri[e]], at[tri[e + 1]], at[tri[e + 2]]];
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.lineTo(c[0], c[1]);
    ctx.lineTo(a[0], a[1]);
  };
  byBand.forEach((list, band) => {
    if (!list.length) return;
    ctx.fillStyle = colour((band + 0.5) / BANDS);
    ctx.strokeStyle = ctx.fillStyle;
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    list.forEach(outline);
    ctx.fill();
    ctx.stroke();
  });
  if (!lines) return;
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.lineWidth = 0.4;
  ctx.beginPath();
  for (let e = 0; e < tri.length; e += 3) outline(e);
  ctx.stroke();
}

/** What a plot shows of a solved part: the solution, the load it is scaled to and how the part is turned on screen. */
export interface PlotView {
  sol: PlateSolution;
  /** Multiplier from the unit solution to the load case. */
  scale: number;
  /** Rotation on screen (rad), e.g. to bring the loaded teeth to the top. */
  rot?: number;
  /** Zoom window in the part's own coordinates (mm): centre and half size; none: the whole part. */
  zoom?: { c: Pt; half: number };
  /** The forces as a few big arrows (N, in the part's own coordinates), in place of one at every loaded node. */
  arrows?: { at: Pt; f: Pt }[];
  title: LText;
}

function frame(ctx: CanvasRenderingContext2D, w: number, h: number, title: string): void {
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = INK;
  ctx.font = FONT(12, 700);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(title, 12, 18);
}

function placer(v: PlotView, w: number, h: number): { P: (n: number) => Pt; at: (x: number, y: number) => Pt; k: number } {
  const mesh = v.sol.mesh;
  const rot = v.rot ?? 0;
  const bx = 10;
  const by = 26;
  const bw = w - 84;
  const bh = h - 34;
  if (!v.zoom) {
    const at = fit(mesh, bx, by, bw, bh, rot);
    const [ax] = at(0, 0);
    const [bx2] = at(1, 0);
    const [, ay] = at(0, 0);
    const [, by2] = at(0, 1);
    return { P: (n) => at(mesh.x[n], mesh.y[n]), at, k: Math.hypot(bx2 - ax, by2 - ay) / Math.SQRT2 };
  }
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  const k = Math.min(bw, bh) / (2 * v.zoom.half);
  const [zx, zy] = v.zoom.c;
  const cx = c * zx - s * zy;
  const cy = s * zx + c * zy;
  const at = (x: number, y: number): Pt => [bx + bw / 2 + (c * x - s * y - cx) * k, by + bh / 2 - (s * x + c * y - cy) * k];
  return { P: (n) => at(mesh.x[n], mesh.y[n]), at, k };
}

/** Von Mises contour in bands with the MPa scale, the supports, the loads and the peak. */
export function contourPlot(label: LText, view: () => PlotView): { label: LText; draw: (ctx: CanvasRenderingContext2D, w: number, h: number, colour: (t: number) => string) => void } {
  return {
    label,
    draw(ctx, w, h, colour) {
      const v = view();
      const { sol, scale } = v;
      const mesh = sol.mesh;
      frame(ctx, w, h, lt(v.title));
      const top = Math.max(1e-6, sol.peak * scale * 1.02);
      const { P, at } = placer(v, w, h);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 24, w - 70, h - 24);
      ctx.clip();
      const nodal = sol.fem.nodalVm;
      bands(ctx, mesh, P, (n) => nodal[n] * scale, top, colour, mesh.tri.length < 9000 || !!v.zoom);
      boundary(ctx, mesh, P, 'rgba(10,14,20,0.9)', 1);
      // Supports: the clamped nodes.
      ctx.fillStyle = '#9aa6b2';
      for (const n of sol.fixed) {
        const [px, py] = P(n);
        ctx.fillRect(px - 1.5, py - 1.5, 3, 3);
      }
      // Loads: an arrow per loaded node (summed over a tooth or a bobbin they would hide each other).
      ctx.strokeStyle = '#ffffff';
      ctx.fillStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      const forces = v.arrows ?? sol.loads.map((l) => ({ at: [mesh.x[l.node], mesh.y[l.node]] as Pt, f: [l.fx, l.fy] as Pt }));
      const fmax = Math.max(...forces.map((q) => Math.hypot(...q.f)), 1e-12);
      const [ox, oy] = at(0, 0);
      const big = v.arrows ? 14 : 0;
      for (const { at: where, f: [fx, fy] } of forces) {
        const f = Math.hypot(fx, fy);
        if (f < (big ? 0.01 : 0.05) * fmax) continue;
        const [px, py] = at(...where);
        const len = big + 6 + 18 * (f / fmax);
        // (Turned with the part.)
        const [qx, qy] = at(fx / f, fy / f);
        const k = Math.hypot(qx - ox, qy - oy);
        const dx = (qx - ox) / k;
        const dy = (qy - oy) / k;
        ctx.beginPath();
        ctx.moveTo(px - dx * len, py - dy * len);
        ctx.lineTo(px, py);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - dx * 6 - dy * 3, py - dy * 6 + dx * 3);
        ctx.lineTo(px - dx * 6 + dy * 3, py - dy * 6 - dx * 3);
        ctx.closePath();
        ctx.fill();
      }
      // The peak, away from where the load goes in.
      const [mx, my] = at(...sol.peakAt);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(mx, my, 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = INK;
      ctx.font = FONT(11, 700);
      ctx.textAlign = 'left';
      ctx.fillText(`max ${fmt(sol.peak * scale)} MPa`, 12, h - 10);
      colourBar(ctx, colour, w - 58, 40, h - 64, top, 'σ_vM, MPa');
    },
  };
}

/** The deformed shape, magnified, over the part's outline at rest; colour = displacement. */
export function deformedPlot(label: LText, view: () => PlotView): { label: LText; draw: (ctx: CanvasRenderingContext2D, w: number, h: number, colour: (t: number) => string) => void } {
  return {
    label,
    draw(ctx, w, h, colour) {
      const v = view();
      const { sol, scale } = v;
      const mesh = sol.mesh;
      const u = sol.fem.u;
      frame(ctx, w, h, lt(v.title));
      let umax = 0;
      for (let n = 0; n < mesh.x.length; n++) umax = Math.max(umax, Math.hypot(u[2 * n], u[2 * n + 1]) * scale);
      // Magnify so the largest displacement shows as about 4 % of the part (a round factor).
      let size = 0;
      for (let n = 0; n < mesh.x.length; n++) size = Math.max(size, Math.hypot(mesh.x[n], mesh.y[n]));
      const raw = umax > 0 ? (0.04 * size) / umax : 1;
      const p = 10 ** Math.floor(Math.log10(raw));
      const mag = Math.max(1, (raw / p < 2 ? 1 : raw / p < 5 ? 2 : 5) * p);
      const { P, at } = placer(v, w, h);
      const D = (n: number): Pt => at(mesh.x[n] + mag * u[2 * n] * scale, mesh.y[n] + mag * u[2 * n + 1] * scale);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 24, w - 70, h - 24);
      ctx.clip();
      const top = Math.max(1e-9, umax);
      bands(ctx, mesh, D, (n) => Math.hypot(u[2 * n], u[2 * n + 1]) * scale, top, colour, false);
      boundary(ctx, mesh, D, 'rgba(10,14,20,0.9)', 1);
      ctx.setLineDash([4, 3]);
      boundary(ctx, mesh, P, 'rgba(232,237,244,0.7)', 1);
      ctx.setLineDash([]);
      ctx.restore();
      ctx.fillStyle = INK;
      ctx.font = FONT(11, 700);
      ctx.textAlign = 'left';
      ctx.fillText(`×${fmt(mag)}   u_max ${fmt(umax * 1000, umax * 1000 < 10 ? 1 : 0)} µm`, 12, h - 10);
      const digits = top * 1000 < 10 ? 1 : 0;
      colourBar(ctx, colour, w - 58, 40, h - 64, top * 1000, 'u, µm', digits);
    },
  };
}

/** One series of a mesh convergence study: peak stress per mesh. */
export interface Convergence {
  title: LText;
  elements: number[];
  peak: number[];
  /** The mesh the views show (index). */
  shown: number;
}

/** The peak stress against the number of elements, one small chart per part; Δ: the shown mesh against the finest. */
export function convergencePlot(label: LText, series: () => Convergence[]): { label: LText; draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void } {
  return {
    label,
    draw(ctx, w, h) {
      const list = series();
      ctx.clearRect(0, 0, w, h);
      const cw = w / list.length;
      list.forEach((s, k) => {
        const x0 = k * cw + 46;
        const x1 = (k + 1) * cw - 14;
        const y0 = 34;
        const y1 = h - 42;
        ctx.fillStyle = INK;
        ctx.font = FONT(12, 700);
        ctx.textAlign = 'left';
        ctx.fillText(lt(s.title), k * cw + 12, 18);
        const lo = Math.min(...s.peak);
        const hi = Math.max(...s.peak);
        const pad = Math.max(0.08 * hi, hi - lo) * 0.35 + 1e-9;
        const step = niceStep(hi - lo + 2 * pad, 4);
        const v0 = Math.floor((lo - pad) / step) * step;
        const v1 = Math.ceil((hi + pad) / step) * step;
        const e0 = Math.log10(Math.min(...s.elements) / 1.5);
        const e1 = Math.log10(Math.max(...s.elements) * 1.5);
        const X = (n: number): number => x0 + ((Math.log10(n) - e0) / (e1 - e0)) * (x1 - x0);
        const Y = (v: number): number => y1 - ((v - v0) / (v1 - v0 || 1)) * (y1 - y0);
        // Grid and axes.
        ctx.strokeStyle = 'rgba(232,237,244,0.12)';
        ctx.lineWidth = 1;
        ctx.font = FONT(10, 500);
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        for (let v = v0; v <= v1 + 1e-9; v += step) {
          ctx.beginPath();
          ctx.moveTo(x0, Y(v));
          ctx.lineTo(x1, Y(v));
          ctx.stroke();
          ctx.fillStyle = DIM;
          ctx.fillText(fmt(v, step < 1 ? 1 : 0), x0 - 5, Y(v));
        }
        ctx.textBaseline = 'alphabetic';
        ctx.strokeStyle = DIM;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x0, y1);
        ctx.lineTo(x1, y1);
        ctx.stroke();
        ctx.textAlign = 'center';
        for (const n of s.elements) {
          ctx.fillStyle = DIM;
          ctx.fillText(fmt(n), X(n), y1 + 14);
        }
        ctx.fillStyle = INK;
        ctx.font = FONT(10, 600);
        ctx.fillText(lt({ bg: 'елементи', en: 'elements' }), (x0 + x1) / 2, y1 + 30);
        ctx.save();
        ctx.translate(k * cw + 11, (y0 + y1) / 2);
        ctx.rotate(-Math.PI / 2);
        ctx.fillText('σ_vM,max, MPa', 0, 0);
        ctx.restore();
        // The finest mesh's value, dashed, and the series.
        const last = s.peak[s.peak.length - 1];
        ctx.setLineDash([4, 3]);
        ctx.strokeStyle = 'rgba(61,139,255,0.6)';
        ctx.beginPath();
        ctx.moveTo(x0, Y(last));
        ctx.lineTo(x1, Y(last));
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.strokeStyle = '#3d8bff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        s.elements.forEach((n, i) => (i ? ctx.lineTo(X(n), Y(s.peak[i])) : ctx.moveTo(X(n), Y(s.peak[i]))));
        ctx.stroke();
        s.elements.forEach((n, i) => {
          ctx.fillStyle = i === s.shown ? '#3d8bff' : '#ffffff';
          ctx.beginPath();
          ctx.arc(X(n), Y(s.peak[i]), i === s.shown ? 5.5 : 3.5, 0, Math.PI * 2);
          ctx.fill();
          if (i === s.shown) {
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.5;
            ctx.stroke();
          }
          ctx.fillStyle = INK;
          ctx.font = FONT(10, 600);
          ctx.textAlign = 'center';
          ctx.fillText(fmt(s.peak[i]), X(n), Y(s.peak[i]) - 8);
        });
        const change = (100 * Math.abs(s.peak[s.shown] - last)) / Math.max(1e-9, last);
        ctx.textAlign = 'right';
        ctx.font = FONT(11, 700);
        ctx.fillStyle = change < 5 ? '#2fbf71' : '#f0a030';
        ctx.fillText(`Δ ${fmt(change, 1)} %`, x1, y0 - 4);
      });
    },
  };
}

/** Mesh of squares about h in size over a part joined from `solids` (closed polygons that may overlap), less its holes. */
export function squareMesh(solids: Pt[][], holes: Pt[][], h: number): PlateMesh {
  const all = solids.flat();
  // The grid's middle on the part's, so that a symmetrical part gets a symmetrical mesh.
  const axis = (k: 0 | 1): { from: number; cells: number } => {
    const v = all.map((p) => p[k]);
    const [lo, hi] = [Math.min(...v), Math.max(...v)];
    const cells = Math.ceil((hi - lo) / h);
    return { from: (lo + hi - cells * h) / 2, cells };
  };
  const { from: x0, cells: nr } = axis(0);
  const { from: y0, cells } = axis(1);
  const nt = cells + 1;
  const X = Float64Array.from({ length: (nr + 1) * nt }, (_, n) => x0 + h * Math.floor(n / nt));
  const Y = Float64Array.from({ length: (nr + 1) * nt }, (_, n) => y0 + h * (n % nt));
  const solid = (x: number, y: number): boolean => solids.some((p) => insidePoly(x, y, p));
  return cutGrid(
    {
      nr,
      nt,
      X,
      Y,
      closed: false,
      mid: (i, j) => [x0 + h * (i + 0.5), y0 + h * (j + 0.5)],
      inside: (x, y) => solid(x, y) && !holes.some((p) => insidePoly(x, y, p)),
      nearest: (x, y) => {
        let best: { p: Pt; d: number } | null = null;
        solids.forEach((poly, k) => {
          const o = nearestOnPoly(x, y, poly);
          // (Where one solid runs on into another there is no edge.)
          if ((!best || o.d < best.d) && !solids.some((q, m) => m !== k && insidePoly(...o.p, q))) best = o;
        });
        for (const poly of holes) {
          const o = nearestOnPoly(x, y, poly);
          if (!best || o.d < (best as { d: number }).d) best = o;
        }
        return best;
      },
      cellArea: () => h * h,
      reach: () => h,
    },
    h,
  );
}
