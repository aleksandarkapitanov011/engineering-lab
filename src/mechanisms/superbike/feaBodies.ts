/**
 * Free bodies for the bike's stress analyses: a part cut out of the bike with every force on it, those of its
 * supports too. The forces are in balance, so the part is only kept from drifting off (three displacements at two
 * nodes, which carry nothing) and no artificial support disturbs the stresses.
 *
 *  - Loads: a force spread over a zone (bolted, clamped or welded), a pin pressing on half of its bore.
 *  - Meshes: a strip between two edges, for beams of hollow section: every triangle has the thickness of material
 *    that is there across the bike, so the strip bends like the real section.
 *  - Plot: the stress along a beam's edges, finite elements against beam theory.
 * Units: mm, N, MPa.
 */
import type { LText } from '../../core/types';
import { holdPlateInSteps, type Material2D } from '../../core/fem2d';
import { fmt, lt } from '../../i18n';
import { DIM, FONT, INK, finishMesh, niceStep, type NodeLoad, type PlateMesh, type PlateModel, type PlateSolution, type Pt } from './fea';

/** A force f (N) at a point. */
export interface PointForce {
  at: Pt;
  f: Pt;
}

/** Resultant of forces: force, and moment about the origin (N·mm, anticlockwise). */
export function resultant(list: PointForce[]): { f: Pt; m: number } {
  const out = { f: [0, 0] as Pt, m: 0 };
  for (const { at, f } of list) {
    out.f[0] += f[0];
    out.f[1] += f[1];
    out.m += at[0] * f[1] - at[1] * f[0];
  }
  return out;
}

/** Kept from drifting only: two displacements at one node, one at the node farthest from it. */
export function* freePlate(mesh: PlateMesh, mat: Material2D): Generator<void, PlateModel> {
  const farthest = (from: number): number => {
    let best = 0;
    let d = -1;
    for (let n = 0; n < mesh.x.length; n++) {
      const dd = (mesh.x[n] - mesh.x[from]) ** 2 + (mesh.y[n] - mesh.y[from]) ** 2;
      if (dd > d) [best, d] = [n, dd];
    }
    return best;
  };
  const a = farthest(0);
  const b = farthest(a);
  const across = Math.abs(mesh.x[b] - mesh.x[a]) > Math.abs(mesh.y[b] - mesh.y[a]) ? 2 * b + 1 : 2 * b;
  return { mesh, held: yield* holdPlateInSteps(mesh, mat, [2 * a, 2 * a + 1, across]), fixed: [] };
}

const nodesWhere = (mesh: PlateMesh, is: (x: number, y: number, n: number) => boolean): number[] => {
  const out: number[] = [];
  for (let n = 0; n < mesh.x.length; n++) if (is(mesh.x[n], mesh.y[n], n)) out.push(n);
  return out;
};

/**
 * The same solution seen from the zone that holds the part: its displacements less the zone's own movement (a
 * free body is kept from drifting at two far nodes, which says nothing of how it is really held). Stresses stay.
 */
export function seenFrom(sol: PlateSolution, zone: (x: number, y: number) => boolean): PlateSolution {
  const { x, y } = sol.mesh;
  const nodes = nodesWhere(sol.mesh, zone);
  const mean = (of: (n: number) => number): number => nodes.reduce((t, n) => t + of(n), 0) / nodes.length;
  const [cx, cy] = [mean((n) => x[n]), mean((n) => y[n])];
  const u = sol.fem.u;
  const [ux, uy] = [mean((n) => u[2 * n]), mean((n) => u[2 * n + 1])];
  const turn = mean((n) => (x[n] - cx) * u[2 * n + 1] - (y[n] - cy) * u[2 * n]) / mean((n) => (x[n] - cx) ** 2 + (y[n] - cy) ** 2);
  const own = Float64Array.from(u, (v, i) => (i % 2 ? v - uy - turn * (x[(i - 1) / 2] - cx) : v - ux + turn * (y[i / 2] - cy)));
  return { ...sol, fem: { ...sol.fem, u: own } };
}

/** Spreads a force over the nodes of a zone so that together they give exactly that force, acting at its point. */
export function spread(mesh: PlateMesh, zone: (x: number, y: number) => boolean, { at, f }: PointForce): NodeLoad[] {
  const nodes = nodesWhere(mesh, zone);
  if (nodes.length < 2) throw new Error(`no nodes to load at ${at.map((v) => v.toFixed(1))}`);
  const n = nodes.length;
  const cx = nodes.reduce((t, k) => t + mesh.x[k], 0) / n;
  const cy = nodes.reduce((t, k) => t + mesh.y[k], 0) / n;
  const polar = nodes.reduce((t, k) => t + (mesh.x[k] - cx) ** 2 + (mesh.y[k] - cy) ** 2, 0);
  const turn = ((at[0] - cx) * f[1] - (at[1] - cy) * f[0]) / polar;
  return nodes.map((k) => ({ node: k, fx: f[0] / n - turn * (mesh.y[k] - cy), fy: f[1] / n + turn * (mesh.x[k] - cx) }));
}

/** A pin in a bore of radius r pushes with the force f: a pressure on the half it leans on, highest ahead (cos ψ). */
export function bearing(mesh: PlateMesh, r: number, { at, f }: PointForce): NodeLoad[] {
  const F = Math.hypot(...f);
  if (F < 1e-12) return [];
  const ahead = (n: number): number => ((mesh.x[n] - at[0]) * f[0] + (mesh.y[n] - at[1]) * f[1]) / (F * Math.hypot(mesh.x[n] - at[0], mesh.y[n] - at[1]));
  const bore = nodesWhere(mesh, (x, y, n) => mesh.boundary[n] === 1 && Math.abs(Math.hypot(x - at[0], y - at[1]) - r) < 0.35 * mesh.h && ahead(n) > 0.02);
  const share = bore.reduce((t, n) => t + ahead(n) ** 2, 0);
  const loads = bore.map((n): NodeLoad => {
    const p = (F * ahead(n)) / share / Math.hypot(mesh.x[n] - at[0], mesh.y[n] - at[1]);
    return { node: n, fx: p * (mesh.x[n] - at[0]), fy: p * (mesh.y[n] - at[1]) };
  });
  // What the uneven nodes leave over, a trifle, goes over the same nodes.
  const sum = resultant(loads.map((l) => ({ at: [mesh.x[l.node] - at[0], mesh.y[l.node] - at[1]], f: [l.fx, l.fy] })));
  const on = new Set(bore.map((n) => `${mesh.x[n]},${mesh.y[n]}`));
  const rest = spread(mesh, (x, y) => on.has(`${x},${y}`), { at, f: [f[0] - sum.f[0], f[1] - sum.f[1]] });
  return [...loads, ...rest];
}

/** A strip in the side view: its two edges point by point, the lines between them (0 … 1), and its thickness (mm). */
export interface Strip {
  /** From one edge to the other at each station along the part. */
  sections: { from: Pt; to: Pt }[];
  lines: number[];
  /** Mean thickness of the material across the bike between two lines, at section number i (between two: …,5). */
  depth(i: number, line0: number, line1: number, at: Pt): number;
}

export function stripMesh({ sections, lines, depth }: Strip): PlateMesh {
  const nj = lines.length;
  const X: number[] = [];
  const Y: number[] = [];
  for (const { from, to } of sections)
    for (const v of lines) {
      X.push(from[0] + (to[0] - from[0]) * v);
      Y.push(from[1] + (to[1] - from[1]) * v);
    }
  const tris: number[] = [];
  const thick: number[] = [];
  for (let i = 0; i + 1 < sections.length; i++)
    for (let j = 0; j + 1 < nj; j++) {
      const [a, b, c, d] = [i * nj + j, (i + 1) * nj + j, (i + 1) * nj + j + 1, i * nj + j + 1];
      const t = depth(i + 0.5, lines[j], lines[j + 1], [(X[a] + X[b] + X[c] + X[d]) / 4, (Y[a] + Y[b] + Y[c] + Y[d]) / 4]);
      // The diagonals in turn, so the strip is as stiff one way as the other; the triangles anticlockwise.
      const two = (i + j) % 2 ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]];
      for (const [p, q, r] of two) {
        const area = (X[q] - X[p]) * (Y[r] - Y[p]) - (X[r] - X[p]) * (Y[q] - Y[p]);
        tris.push(...(area > 0 ? [p, q, r] : [p, r, q]));
        thick.push(t);
      }
    }
  const last = sections[sections.length - 1];
  const h = Math.hypot(last.to[0] - last.from[0], last.to[1] - last.from[1]) / (nj - 1);
  return { ...finishMesh(X, Y, tris, h), depth: Float64Array.from(thick) };
}

/** Mean chord of a round tube (outer radius R, bore r) between the lines a and b across it (mm from its middle). */
export function tubeDepth(R: number, r: number, a: number, b: number): number {
  const half = (rr: number, x: number): number => {
    const q = Math.min(rr, Math.max(-rr, x));
    return (q * Math.sqrt(rr * rr - q * q) + rr * rr * Math.asin(q / rr)) / 2;
  };
  const area = (rr: number): number => 2 * (half(rr, b) - half(rr, a));
  return (area(R) - area(r)) / (b - a);
}

/** A line of the beam plot. */
export interface BeamCurve {
  label: LText;
  colour: string;
  /** Points instead of a line. */
  dots?: boolean;
  /** [mm along the part, MPa] */
  points: [number, number][];
}

/** The stress along the edges of a beam (tension up): finite elements against beam theory. */
export function beamPlot(label: LText, title: LText, along: LText, curves: () => BeamCurve[]): { label: LText; draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void } {
  return {
    label,
    draw(ctx, w, h) {
      const list = curves();
      const all = list.flatMap((c) => c.points);
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = INK;
      ctx.font = FONT(12, 700);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(lt(title), 12, 18);
      const [x0, x1, y0, y1] = [48, w - 14, 48, h - 38];
      const xs = all.map((p) => p[0]);
      const ys = all.map((p) => p[1]);
      const [a, b] = [Math.min(...xs), Math.max(...xs)];
      const span = Math.max(1, Math.max(...ys) - Math.min(...ys));
      const step = niceStep(span, 5);
      const v0 = Math.floor(Math.min(0, ...ys) / step) * step;
      const v1 = Math.ceil(Math.max(0, ...ys) / step) * step;
      const X = (v: number): number => x0 + ((v - a) / (b - a)) * (x1 - x0);
      const Y = (v: number): number => y1 - ((v - v0) / (v1 - v0)) * (y1 - y0);
      ctx.lineWidth = 1;
      ctx.font = FONT(10, 500);
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      for (let v = v0; v <= v1 + 1e-9; v += step) {
        ctx.strokeStyle = Math.abs(v) < 1e-9 ? DIM : 'rgba(232,237,244,0.12)';
        ctx.beginPath();
        ctx.moveTo(x0, Y(v));
        ctx.lineTo(x1, Y(v));
        ctx.stroke();
        ctx.fillStyle = DIM;
        ctx.fillText(fmt(Math.abs(v) < 1e-9 ? 0 : v, step < 1 ? 1 : 0), x0 - 5, Y(v));
      }
      ctx.textBaseline = 'alphabetic';
      ctx.textAlign = 'center';
      const xStep = niceStep(b - a, 5);
      for (let v = Math.ceil(a / xStep) * xStep; v <= b; v += xStep) ctx.fillText(fmt(Math.abs(v) < 1e-9 ? 0 : v), X(v), y1 + 14);
      ctx.fillStyle = INK;
      ctx.font = FONT(10, 600);
      ctx.fillText(lt(along), (x0 + x1) / 2, h - 8);
      ctx.save();
      ctx.translate(11, (y0 + y1) / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.fillText('σ, MPa', 0, 0);
      ctx.restore();
      ctx.textAlign = 'left';
      let lx = x0;
      for (const c of list) {
        ctx.fillStyle = ctx.strokeStyle = c.colour;
        ctx.lineWidth = 2;
        if (c.dots)
          for (const [px, py] of c.points) {
            ctx.beginPath();
            ctx.arc(X(px), Y(py), 2.2, 0, Math.PI * 2);
            ctx.fill();
          }
        else {
          ctx.beginPath();
          c.points.forEach(([px, py], i) => (i ? ctx.lineTo(X(px), Y(py)) : ctx.moveTo(X(px), Y(py))));
          ctx.stroke();
        }
        ctx.fillRect(lx, 30, 10, 4);
        ctx.fillStyle = INK;
        ctx.fillText(lt(c.label), lx + 14, 36);
        lx += 26 + ctx.measureText(lt(c.label)).width;
      }
    },
  };
}
