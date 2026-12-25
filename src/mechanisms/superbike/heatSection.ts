/**
 * Bodies of revolution (piston, liner, valve) cut into square cells, radius × height, for core/heat.ts: what each cell
 * holds and passes on, the faces where it meets gas, oil or another part, and the run of such a body through a
 * programme of time. The model is coloured from the same cells.
 */
import { HeatBody, type Link } from '../../core/heat';
import { fmt, lt } from '../../i18n';
import type { LText } from '../../core/types';
import { DIM, FONT, INK } from './fea';

export interface Metal {
  /** W/(m·K), kg/m³, J/(kg·K). */
  k: number;
  rho: number;
  cp: number;
}
/** A free face of a cell: which way it looks, where its middle is (mm), its area (m²) and the metal from it to the cell's middle (W/K). */
export interface Face {
  c: number;
  side: 'in' | 'out' | 'up' | 'down';
  r: number;
  y: number;
  area: number;
  G: number;
}
export interface Section {
  r0: number;
  y0: number;
  d: number;
  nr: number;
  ny: number;
  /** Number of the cell at column i, row j (from below): `cell[i * ny + j]`, −1 outside the metal. */
  cell: Int32Array;
  n: number;
  /** The same with every place outside given its nearest cell inside. */
  near: Int32Array;
  faces: Face[];
  body: HeatBody;
  /** Middle of each cell, mm. */
  r: Float64Array;
  y: Float64Array;
}

export function section(rs: [number, number], ys: [number, number], d: number, solid: (r: number, y: number) => boolean, metal: Metal): Section {
  const [nr, ny] = [Math.round((rs[1] - rs[0]) / d), Math.round((ys[1] - ys[0]) / d)];
  const cell = new Int32Array(nr * ny).fill(-1);
  const r: number[] = [];
  const y: number[] = [];
  // Numbered along the shorter side first: neighbours get near numbers (the work grows with the square of that).
  for (let q = 0; q < nr * ny; q++) {
    const [i, j] = ny > nr ? [q % nr, Math.floor(q / nr)] : [Math.floor(q / ny), q % ny];
    const [a, b] = [rs[0] + (i + 0.5) * d, ys[0] + (j + 0.5) * d];
    if (solid(a, b)) (cell[i * ny + j] = r.length), r.push(a), y.push(b);
  }
  const m = d / 1000;
  const at = (i: number, j: number): number => (i < 0 || j < 0 || i >= nr || j >= ny ? -1 : cell[i * ny + j]);
  const links: Link[] = [];
  const faces: Face[] = [];
  const cap = new Float64Array(r.length);
  for (let i = 0; i < nr; i++)
    for (let j = 0; j < ny; j++) {
      const c = at(i, j);
      if (c < 0) continue;
      const flat = 2 * Math.PI * (r[c] / 1000) * m;
      const round = (s: number): number => 2 * Math.PI * ((r[c] + (s * d) / 2) / 1000) * m;
      cap[c] = metal.rho * metal.cp * flat * m;
      if (at(i, j + 1) >= 0) links.push([c, at(i, j + 1), (metal.k * flat) / m]);
      else faces.push({ c, side: 'up', r: r[c], y: y[c] + d / 2, area: flat, G: (2 * metal.k * flat) / m });
      if (at(i, j - 1) < 0) faces.push({ c, side: 'down', r: r[c], y: y[c] - d / 2, area: flat, G: (2 * metal.k * flat) / m });
      if (at(i + 1, j) >= 0) links.push([c, at(i + 1, j), (metal.k * round(1)) / m]);
      else faces.push({ c, side: 'out', r: r[c] + d / 2, y: y[c], area: round(1), G: (2 * metal.k * round(1)) / m });
      if (at(i - 1, j) < 0 && r[c] > d) faces.push({ c, side: 'in', r: r[c] - d / 2, y: y[c], area: round(-1), G: (2 * metal.k * round(-1)) / m });
    }
  const near = Int32Array.from(cell, (own, q) => {
    if (own >= 0) return own;
    const [a, b] = [rs[0] + (Math.floor(q / ny) + 0.5) * d, ys[0] + ((q % ny) + 0.5) * d];
    let best = 0;
    for (let c = 1; c < r.length; c++) if ((r[c] - a) ** 2 + (y[c] - b) ** 2 < (r[best] - a) ** 2 + (y[best] - b) ** 2) best = c;
    return best;
  });
  return { r0: rs[0], y0: ys[0], d, nr, ny, cell, n: r.length, near, faces, body: new HeatBody(cap, links), r: Float64Array.from(r), y: Float64Array.from(y) };
}

/** What touches a face: how well it takes heat (W/(m²·K)), its temperature (°C), and the way it is called in the balance. */
export interface Touch {
  h: number;
  T: number;
  way: string;
}
/** A stretch of the programme: lasts so long (s), and what touches the faces meanwhile. */
export interface Stretch {
  time: number;
  touch(f: Face): Touch | null;
}
export interface Run {
  sec: Section;
  /** Moments kept, s; the temperatures of all cells moment by moment. */
  t: Float64Array;
  T: Float32Array;
  /** Heat given up each way at each moment, W (what comes in is negative), and what is held above the start, J. */
  ways: Record<string, Float64Array>;
  held: Float64Array;
}

/** The body starts as it settles under `before`, then goes through the programme. */
export function runSection(sec: Section, before: Stretch['touch'], programme: Stretch[], fine = 1): Run {
  const { n, faces, body } = sec;
  const zero = new Float64Array(n);
  const bounds = (touch: Stretch['touch']) => {
    const [out, warm, outT] = [new Float64Array(n), new Float64Array(n), new Float64Array(n)];
    const list = faces.flatMap((f) => {
      const b = touch(f);
      if (!b || b.h <= 0) return [];
      // From the middle of the cell through the metal and the film.
      const G = 1 / (1 / f.G + 1 / (b.h * f.area));
      out[f.c] += G;
      warm[f.c] += G * b.T;
      return [{ c: f.c, G, T: b.T, way: b.way }];
    });
    for (let c = 0; c < n; c++) outT[c] = out[c] ? warm[c] / out[c] : 0;
    return { out, outT, list };
  };
  const first = bounds(before);
  const T = new Float64Array(n);
  body.step(T, Infinity, zero, first.out, first.outT);
  const T0 = Float64Array.from(T);
  const t: number[] = [0];
  const rows: Float32Array[] = [Float32Array.from(T)];
  const flows: Map<string, number>[] = [];
  const held: number[] = [0];
  const note = (list: (typeof first)['list']): void => {
    const w = new Map<string, number>();
    for (const f of list) w.set(f.way, (w.get(f.way) ?? 0) + f.G * (T[f.c] - f.T));
    flows.push(w);
  };
  note(first.list);
  for (const s of programme) {
    const b = bounds(s.touch);
    const from = t[t.length - 1];
    // Short steps at first, longer ones when little changes any more; each length is used several times (the factors are kept).
    let now = 0;
    for (let k = 0; now < s.time - 1e-9; k++) {
      const dt = Math.min(s.time - now, (0.05 * 2 ** Math.min(4, Math.floor(k / 12))) / fine);
      now += dt;
      body.step(T, dt, zero, b.out, b.outT);
      t.push(from + now);
      rows.push(Float32Array.from(T));
      note(b.list);
      held.push(T.reduce((h, v, c) => h + body.capacity[c] * (v - T0[c]), 0));
    }
  }
  const all = new Float32Array(rows.length * n);
  rows.forEach((row, m) => all.set(row, m * n));
  const names = [...new Set(flows.flatMap((w) => [...w.keys()]))];
  return {
    sec,
    t: Float64Array.from(t),
    T: all,
    ways: Object.fromEntries(names.map((k) => [k, Float64Array.from(flows, (w) => w.get(k) ?? 0)])),
    held: Float64Array.from(held),
  };
}

/** The cell at a place (mm), or the nearest one. */
export function cellAt(s: Section, r: number, y: number): number {
  const q = (v: number, n: number): number => Math.max(0, Math.min(n - 1, Math.floor(v / s.d)));
  return s.near[q(r - s.r0, s.nr) * s.ny + q(y - s.y0, s.ny)];
}

/** Writes the temperatures into a map (rows from below) whose corner is at (0, `row`) of a map `width` wide. */
export function intoMap(s: Section, T: ArrayLike<number>, out: Float32Array, width: number, row = 0): void {
  for (let j = 0; j < s.ny; j++) for (let i = 0; i < width; i++) out[(row + j) * width + i] = T[s.near[Math.min(i, s.nr - 1) * s.ny + j]];
}
/** Where a place of the section (mm) sits on that map, 0…1. */
export function onMap(s: Section, r: number, y: number, width: number, height: number, row = 0): [number, number] {
  const q = (v: number, n: number): number => Math.max(0.5, Math.min(n - 0.5, v / s.d));
  return [q(r - s.r0, s.nr) / width, (row + q(y - s.y0, s.ny)) / height];
}

/** The section drawn in colours, on both sides of its axis; `extra` draws over it with the same scale. */
export function drawSection(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  title: LText,
  parts: { sec: Section; T: ArrayLike<number>; at?: [number, number] }[],
  view: { r: number; y: [number, number] },
  shade: (T: number) => string,
  extra?: (X: (r: number) => number, Y: (y: number) => number, k: number) => void,
): void {
  ctx.clearRect(0, 0, w, h);
  const k = Math.min((w - 30) / (2 * view.r), (h - 50) / (view.y[1] - view.y[0]));
  const X = (r: number): number => w / 2 + r * k;
  const Y = (y: number): number => 34 + (h - 44) / 2 - (y - (view.y[0] + view.y[1]) / 2) * k;
  for (const { sec, T, at = [0, 0] } of parts)
    for (let c = 0; c < sec.n; c++) {
      ctx.fillStyle = shade(T[c]);
      const [a, b, s] = [sec.r[c] - sec.d / 2, sec.y[c] + sec.d / 2 + at[1], sec.d * k + 0.7];
      ctx.fillRect(X(at[0] + a), Y(b), s, s);
      ctx.fillRect(X(at[0] - a - sec.d), Y(b), s, s);
    }
  extra?.(X, Y, k);
  ctx.fillStyle = INK;
  ctx.font = FONT(12, 700);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(lt(title), 12, 18);
}

/** A name with a thin line to a place of the picture. */
export function pointTo(ctx: CanvasRenderingContext2D, text: string, from: [number, number], to: [number, number]): void {
  ctx.strokeStyle = DIM;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(...from);
  ctx.lineTo(...to);
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.font = FONT(10, 600);
  ctx.textAlign = from[0] < to[0] ? 'right' : 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, from[0] + (from[0] < to[0] ? -3 : 3), from[1]);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

/** Bars from top to bottom, each with its name and number; the longest fills the width. */
export function bars(ctx: CanvasRenderingContext2D, w: number, h: number, title: LText, list: { name: LText; value: number; colour: string }[], unit: string, most: number, digits = 1): void {
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = INK;
  ctx.font = FONT(12, 700);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(lt(title), 12, 18);
  const step = Math.min(44, (h - 40) / list.length);
  list.forEach(({ name, value, colour }, i) => {
    const y = 38 + i * step;
    ctx.fillStyle = INK;
    ctx.font = FONT(11, 600);
    ctx.textAlign = 'left';
    ctx.fillText(lt(name), 12, y + 8);
    ctx.textAlign = 'right';
    ctx.fillText(`${fmt(value, digits)} ${unit}`, w - 12, y + 8);
    ctx.fillStyle = 'rgba(232,237,244,0.10)';
    ctx.fillRect(12, y + 14, w - 24, 9);
    ctx.fillStyle = colour;
    ctx.fillRect(12, y + 14, Math.max(0, Math.min(1, value / most)) * (w - 24), 9);
  });
  ctx.textAlign = 'left';
}
