/**
 * Illustrations of the notebook pages on the extra studies (overload and fatigue), shared by the basics models:
 *
 * - `ladderIllustration` – the ladder of failures: one bar per way of giving way, a load line sweeping across
 *   them and each bar taking its colour as the load passes it.
 * - `wohlerIllustration` – Wöhler curves in log–log axes with the working points; a dot runs along the first
 *   curve and drops its life onto the cycles axis.
 */
import type { IllustrationHandle, LText } from '../../core/types';
import { fmt, lt } from '../../i18n';
import { animated, label, makeRoot, svg } from '../../ui/illus';
import { setLine } from './plot';
import { FAILURE_COLORS, type FailureKind, type WohlerCurve } from './study';

const DIM = 'var(--text-dim)';

export interface LadderRung {
  label: LText;
  /** Load at which it happens (Infinity: out of reach). */
  at: number;
  kind: FailureKind;
}

/** A nice step for about `n` ticks over `range`. */
function niceStep(range: number, n: number): number {
  const raw = range / n;
  const p = 10 ** Math.floor(Math.log10(raw));
  const m = raw / p;
  return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p;
}

/** The ladder of failures with a load line sweeping from zero to `max` and back. */
export function ladderIllustration(o: { rungs: LadderRung[]; nominal: number; max: number; unit: string; decimals?: number; caption: LText }) {
  return (host: HTMLElement): IllustrationHandle => {
    const root = makeRoot(host, 400, 300);
    const rungs = [...o.rungs].sort((a, b) => a.at - b.at);
    const d = o.decimals ?? 0;
    const box = { l: 14, r: 386, t: 40, b: 238 };
    const X = (v: number): number => box.l + (Math.min(v, o.max) / o.max) * (box.r - box.l);
    const rowH = Math.min(34, (box.b - box.t) / Math.max(1, rungs.length));
    // Axis with ticks.
    svg('line', { x1: box.l, y1: box.b + 6, x2: box.r, y2: box.b + 6, stroke: 'var(--text)', 'stroke-width': 1.4 }, root);
    const step = niceStep(o.max, 5);
    for (let v = 0; v <= o.max + 1e-9; v += step) {
      svg('line', { x1: X(v), y1: box.b + 6, x2: X(v), y2: box.b + 10, stroke: 'var(--text)', 'stroke-width': 1.2 }, root);
      label(root, X(v), box.b + 22, fmt(v, step < 1 ? 1 : 0), { size: 11, color: DIM });
    }
    label(root, box.r, box.b + 36, o.unit, { size: 12, anchor: 'end', weight: 600 });
    // Nominal and the moving load, under the bars.
    const xn = X(o.nominal);
    svg('line', { x1: xn, y1: box.t - 14, x2: xn, y2: box.b + 6, stroke: DIM, 'stroke-width': 1.2, 'stroke-dasharray': '4 3' }, root);
    label(root, xn + 4, box.t - 18, lt({ bg: 'номинално', en: 'nominal' }), { size: 11, anchor: 'start', color: DIM });
    const loadLine = svg('line', { stroke: 'var(--accent)', 'stroke-width': 2 }, root);
    const loadText = label(root, 0, 16, '', { size: 12, weight: 700, color: 'var(--accent)' });
    const bars = rungs.map((r, i) => {
      const y = box.t + i * rowH;
      const c = FAILURE_COLORS[r.kind];
      const name = label(root, box.l, y + 10, lt(r.label), { size: 11.5, anchor: 'start', color: 'var(--text)', weight: 600 });
      const bar = svg('rect', { x: X(0), y: y + 15, width: Math.max(0, X(r.at) - X(0)), height: 8, rx: 2, fill: c, opacity: 0.3 }, root);
      if (Number.isFinite(r.at) && r.at <= o.max) {
        const e = X(r.at);
        svg('path', { d: `M${e - 4} ${y + 15}L${e + 4} ${y + 23}M${e + 4} ${y + 15}L${e - 4} ${y + 23}`, stroke: c, 'stroke-width': 2 }, root);
        // Right of the cross, but never over the name of the bar.
        const text = `${fmt(r.at, d)} ${o.unit}`;
        const x = Math.max(e + 8, box.l + lt(r.label).length * 6.4 + 12);
        const end = x + text.length * 6.2 > box.r;
        label(root, end ? box.r : x, y + 10, text, { size: 11, anchor: end ? 'end' : 'start', color: c, weight: 600 });
      } else label(root, box.r, y + 10, `> ${fmt(o.max, d)} ${o.unit}`, { size: 11, anchor: 'end', color: DIM });
      return { r, bar, name, c };
    });
    label(root, 200, 292, lt(o.caption), { size: 11, color: DIM });
    return animated(root, (t) => {
      // Up in 7 s, a short hold at the top, down again.
      const u = (t % 10) / 10;
      const s = u < 0.7 ? u / 0.7 : u < 0.8 ? 1 : 1 - (u - 0.8) / 0.2;
      const load = s * o.max;
      const x = X(load);
      setLine(loadLine, x, box.t - 4, x, box.b + 6);
      loadText.setAttribute('x', x.toFixed(1));
      loadText.setAttribute('text-anchor', x > 330 ? 'end' : x < 70 ? 'start' : 'middle');
      loadText.textContent = `${fmt(load, d)} ${o.unit}`;
      for (const b of bars) {
        const gone = load >= b.r.at;
        b.bar.setAttribute('opacity', gone ? '1' : '0.3');
        b.name.setAttribute('fill', gone ? b.c : 'var(--text)');
      }
    });
  };
}

export interface WohlerSpot {
  label: LText;
  sigmaA: number;
  color: string;
  /** Index of the curve it is read off. */
  curve: number;
}

const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';

/** Wöhler curves (log–log, 10³…10⁹ cycles) with the working points; a dot runs along the first solid curve. */
export function wohlerIllustration(o: { curves: WohlerCurve[]; spots: WohlerSpot[]; caption: LText }) {
  return (host: HTMLElement): IllustrationHandle => {
    const root = makeRoot(host, 400, 300);
    const box = { x: 52, y: 28, w: 320, h: 206 };
    const n0 = 3;
    const n1 = 9;
    const lo = Math.min(...o.curves.map((c) => c.sigmaD), ...o.spots.map((p) => p.sigmaA)) * 0.6;
    const hi = Math.max(...o.curves.map((c) => c.sigmaMax), ...o.spots.map((p) => p.sigmaA)) * 1.35;
    const X = (N: number): number => box.x + ((Math.log10(N) - n0) / (n1 - n0)) * box.w;
    const Y = (s: number): number => box.y + box.h - ((Math.log10(s) - Math.log10(lo)) / (Math.log10(hi) - Math.log10(lo))) * box.h;
    const grid = { stroke: 'var(--line)', 'stroke-width': 1 };
    for (let e = n0; e <= n1; e++) {
      svg('line', { x1: X(10 ** e), y1: box.y, x2: X(10 ** e), y2: box.y + box.h, ...grid }, root);
      label(root, X(10 ** e), box.y + box.h + 15, `10${SUP[e]}`, { size: 11, color: DIM });
    }
    for (const s of [5, 10, 20, 50, 100, 200, 500, 1000]) {
      if (s < lo || s > hi) continue;
      svg('line', { x1: box.x, y1: Y(s), x2: box.x + box.w, y2: Y(s), ...grid }, root);
      label(root, box.x - 6, Y(s) + 4, String(s), { size: 11, anchor: 'end', color: DIM });
    }
    const axis = { stroke: 'var(--text)', 'stroke-width': 1.6 };
    svg('line', { x1: box.x, y1: box.y + box.h, x2: box.x + box.w, y2: box.y + box.h, ...axis }, root);
    svg('line', { x1: box.x, y1: box.y + box.h, x2: box.x, y2: box.y - 6, ...axis }, root);
    label(root, box.x + 4, box.y - 10, lt({ bg: 'σa, MPa', en: 'σa, MPa' }), { size: 12, anchor: 'start', weight: 600 });
    label(root, box.x + box.w, box.y + box.h + 30, lt({ bg: 'цикли до счупване N', en: 'cycles to fracture N' }), { size: 12, anchor: 'end', weight: 600 });
    const lifeOf = (c: WohlerCurve, s: number): number => (s <= c.sigmaD ? Infinity : s >= c.sigmaMax ? c.ND * (c.sigmaD / c.sigmaMax) ** c.k : c.ND * (c.sigmaD / s) ** c.k);
    const used: number[] = [];
    o.curves.forEach((c) => {
      const Nstat = c.ND * (c.sigmaD / c.sigmaMax) ** c.k;
      const pts: [number, number][] = [
        [10 ** n0, c.sigmaMax],
        [Math.max(10 ** n0, Nstat), c.sigmaMax],
        [c.ND, c.sigmaD],
        [10 ** n1, c.sigmaD],
      ];
      const d = pts.map(([N, s], k) => `${k ? 'L' : 'M'}${X(N).toFixed(1)} ${Y(s).toFixed(1)}`).join('');
      svg('path', { d, fill: 'none', stroke: c.color, 'stroke-width': 2.4, ...(c.dashed ? { 'stroke-dasharray': '6 4' } : {}) }, root);
      // Above its flat end, or below it when another curve's name is already there.
      const above = Y(c.sigmaD) - 5;
      const y = used.some((u) => Math.abs(u - above) < 13) ? Y(c.sigmaD) + 13 : above;
      used.push(y);
      label(root, box.x + box.w - 2, y, lt(c.label), { size: 11, anchor: 'end', color: c.color, weight: 600 });
    });
    for (const p of o.spots) {
      const c = o.curves[p.curve];
      const N = lifeOf(c, p.sigmaA);
      const x = Number.isFinite(N) ? X(Math.max(10 ** n0, N)) : box.x + box.w - 8;
      svg('line', { x1: box.x, y1: Y(p.sigmaA), x2: x, y2: Y(p.sigmaA), stroke: p.color, 'stroke-width': 1.2, 'stroke-dasharray': '3 3' }, root);
      svg('circle', { cx: x, cy: Y(p.sigmaA), r: 5, fill: p.color, stroke: 'var(--surface)', 'stroke-width': 1.5 }, root);
      // Named at the axis end of its line, out of the way of the curves.
      const text = `${lt(p.label)} · ${fmt(p.sigmaA, 0)} MPa${Number.isFinite(N) ? '' : ' · ∞'}`;
      // Above its line, or below it when the flat top of a curve runs just above.
      const crowded = o.curves.some((k) => Y(k.sigmaMax) < Y(p.sigmaA) && Y(p.sigmaA) - Y(k.sigmaMax) < 16);
      label(root, box.x + 6, Y(p.sigmaA) + (crowded ? 13 : -5), text, { size: 11, anchor: 'start', color: p.color, weight: 600 });
    }
    // A dot running down the slope of the first solid curve: its life drops onto the cycles axis.
    const run = o.curves.find((c) => !c.dashed) ?? o.curves[0];
    const drop = svg('line', { stroke: 'var(--accent)', 'stroke-width': 1.2, 'stroke-dasharray': '4 3' }, root);
    const dot = svg('circle', { r: 4.5, fill: 'var(--accent)', stroke: 'var(--surface)', 'stroke-width': 1.5 }, root);
    label(root, 200, 292, lt(o.caption), { size: 11, color: DIM });
    return animated(root, (t) => {
      const u = 0.5 - 0.5 * Math.cos((t * 2 * Math.PI) / 8);
      const s = run.sigmaD * (run.sigmaMax / run.sigmaD) ** (1 - u);
      const N = lifeOf(run, s * 1.0001);
      const x = X(Math.min(10 ** n1, Math.max(10 ** n0, N)));
      dot.setAttribute('cx', x.toFixed(1));
      dot.setAttribute('cy', Y(s).toFixed(1));
      setLine(drop, x, Y(s), x, box.y + box.h);
    });
  };
}
