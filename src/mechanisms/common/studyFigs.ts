/**
 * The notebook pages on the overload and the fatigue of the machine element models, drawn with the model itself:
 *
 * - `ladderFig` – the model's own overload study on the model: the load grows, every part takes the colour the
 *   study gives it (green, yellow near a limit, then the colour of the way it gave way), and a card under the model
 *   lights the bars of the ladder one by one.
 * - `wohlerFig` – the model painted with its own stress field, the field swelling and falling with every load cycle
 *   (or turning with a rotating part), beside the Wöhler curves and the working points on an ink card, with the
 *   cycles counted.
 */
import * as THREE from 'three';
import type { IllustrationHandle, LText, Mechanism, StudyDef, StressField } from '../../core/types';
import { lt } from '../../i18n';
import { rainbow, scaleValue } from '../../three/colormap';
import { svg } from '../../ui/illus';
import { FAILURE_COLORS, type WohlerCurve } from './study';
import type { LadderRung, WohlerSpot } from './studyPages';
import { INK, PENCIL, RED, card, fmt, frame, hand, line, modelFigure, modelView, setLine, text, type ModelFig } from './notebook3d';

const defaults = (d: { params: { id: string; default: number }[] }): Record<string, number> => Object.fromEntries(d.params.map((p) => [p.id, p.default]));
const hexRgb = (h: string): [number, number, number] => {
  const n = parseInt(h.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

/** Where the model is looked at from: the study's own view, the given one, or the whole model. */
function viewOf(f: ModelFig, m: Mechanism, own?: { target: [number, number, number] | number[]; dir: [number, number, number] | number[]; radius: number }) {
  if (own) return { target: new THREE.Vector3(...(own.target as [number, number, number])), dir: new THREE.Vector3(...(own.dir as [number, number, number])).normalize(), radius: own.radius };
  return modelView(m, f.s);
}

export interface LadderFigOptions {
  model: () => Mechanism;
  rungs: LadderRung[];
  nominal: number;
  max: number;
  unit: string;
  decimals?: number;
  /** The name of the load (e.g. "FA", "T"). */
  name?: string;
  /** Turn the model (min⁻¹ of its input) while the load grows. */
  rpm?: number;
  /** Kept from the flat figure; the page's own caption says it now. */
  caption?: LText;
  /** Another view than the study's (e.g. closer to the parts that give way). */
  view?: { target: [number, number, number]; dir: [number, number, number]; radius: number };
}

/** The ladder of failures on the model: the overload study's colours as the load sweeps to `max` and back. */
export function ladderFig(o: LadderFigOptions) {
  return (host: HTMLElement): IllustrationHandle =>
    modelFigure(host, o.model, (f) => {
      const m = o.model();
      const study = m.overload as StudyDef;
      const base = defaults(study);
      if (study.section) f.section(true);
      const v = viewOf(f, m, o.view ?? study.view);
      const d = o.decimals ?? 0;
      const rungs = [...o.rungs].sort((a, b) => a.at - b.at);
      const ov = f.c.overlay;
      const rowH = 17;
      const top = 300 - 24 - rungs.length * rowH;
      card(ov, 6, top - 6, 388, 300 - top);
      // The names' column as wide as the longest name needs.
      const x0 = Math.min(214, Math.max(130, 22 + 5.4 * Math.max(...rungs.map((r) => lt(r.label).length))));
      const x1 = 380;
      const X = (val: number): number => x0 + (Math.min(val, o.max) / o.max) * (x1 - x0);
      const bars = rungs.map((r, i) => {
        const y = top + 6 + i * rowH;
        const c = FAILURE_COLORS[r.kind];
        const name = text(ov, 14, y + 8, lt(r.label), { size: 10.5, anchor: 'start', weight: 600 });
        const bar = svg('rect', { x: x0, y: y + 1, width: Math.max(0, X(r.at) - x0), height: 8, rx: 2, fill: c, opacity: 0.3 }, ov);
        if (Number.isFinite(r.at) && r.at <= o.max) text(ov, Math.min(X(r.at) + 4, x1 - 2), y + 8, fmt(r.at, d), { size: 9.5, anchor: X(r.at) > x1 - 30 ? 'end' : 'start', color: c });
        return { r, bar, name, c };
      });
      const yAxis = 300 - 14;
      line(ov, x0, yAxis, x1, yAxis, { 'stroke-width': 1.1 });
      text(ov, x1, yAxis + 11, o.unit, { size: 9.5, anchor: 'end', color: PENCIL });
      const xn = X(o.nominal);
      line(ov, xn, top, xn, yAxis, { stroke: PENCIL, 'stroke-width': 1, 'stroke-dasharray': '3 3' });
      const loadLine = line(ov, 0, 0, 0, 0, { stroke: RED, 'stroke-width': 2 });
      const big = text(ov, 392, 44, '', { size: 19, anchor: 'end' });
      const times = text(ov, 392, 64, '', { size: 12, anchor: 'end', color: PENCIL });
      const news = hand(ov, 392, 88, '', { size: 15, anchor: 'end', color: RED });
      let sig = '';
      return (t, dt) => {
        f.turn(dt, o.rpm ?? 0);
        // Up in 8 s, a hold at the top, down again.
        const u = (t % 12) / 12;
        const s = u < 0.67 ? u / 0.67 : u < 0.83 ? 1 : 1 - (u - 0.83) / 0.17;
        const load = s * o.max;
        const r = study.evaluate({ ...base, load }, m.maxInputRpm ?? 0);
        const marks = r.marks ?? [];
        const now = marks.map((k) => k.partId + k.color).join();
        if (now !== sig || dt === 0) {
          sig = now;
          if (!marks.length) f.s.paintStress(null);
          else f.s.paintStress(new Map(marks.map((k) => [k.partId, () => hexRgb(k.color)])));
        }
        const x = X(load);
        setLine(loadLine, [x, top], [x, yAxis]);
        const gone = bars.filter((b) => load >= b.r.at);
        for (const b of bars) {
          const g = load >= b.r.at;
          b.bar.setAttribute('opacity', g ? '1' : '0.3');
          b.name.setAttribute('fill', g ? b.c : INK);
        }
        big.textContent = `${o.name ? `${o.name} = ` : ''}${fmt(load, d)} ${o.unit}`;
        times.textContent = `× ${fmt(load / o.nominal, 2)} ${lt({ bg: 'от номиналния', en: 'of the nominal' })}`;
        const last = gone[gone.length - 1];
        news.textContent = last ? lt(last.r.label) : '';
        news.setAttribute('fill', last ? last.c : INK);
        frame(f, v.target, v.dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.12 * Math.sin(t * 0.3)), v.radius * 0.95, 0.2, 0.34);
      };
    });
}

export interface WohlerFigOptions {
  model: () => Mechanism;
  curves: WohlerCurve[];
  spots: WohlerSpot[];
  /** Values for the model's stress tool (its defaults otherwise). */
  stress?: Record<string, number>;
  /** Parts painted (the others fade); all with a field when omitted. */
  parts?: string[];
  /** Turn the model (min⁻¹ of its input): a rotating part sees its stress go round; else the load pulses. */
  rpm?: number;
  /** Cycles a second the counter adds (shown sped up). */
  rate?: number;
  view?: { target: [number, number, number]; dir: [number, number, number]; radius: number };
  caption?: LText;
  /** What is being counted (e.g. "load cycles", "turns"). */
  counted?: LText;
}

const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const pow10 = (N: number): string => {
  const e = Math.floor(Math.log10(Math.max(1, N)));
  const m = N / 10 ** e;
  return `${fmt(m, 1)}·10${[...String(e)].map((c) => SUP[+c]).join('')}`;
};

/** The Wöhler curves beside the model painted with its stress field, pulsing (or turning) with the load cycles. */
export function wohlerFig(o: WohlerFigOptions) {
  return (host: HTMLElement): IllustrationHandle =>
    modelFigure(host, o.model, (f) => {
      const m = o.model();
      const def = m.stress;
      const fatigue = m.fatigue;
      if (fatigue?.section) f.section(true);
      const v = viewOf(f, m, o.view ?? fatigue?.view);
      const values = { ...(def ? defaults(def) : {}), ...(o.stress ?? {}) };
      const ov = f.c.overlay;
      // The Wöhler card on the right.
      const bx = { x: 236, y: 52, w: 148, h: 150 };
      card(ov, bx.x - 32, bx.y - 22, bx.w + 40, 300 - bx.y + 18);
      const n0 = 3;
      const n1 = 9;
      const lo = Math.min(...o.curves.map((c) => c.sigmaD), ...o.spots.map((p) => p.sigmaA)) * 0.6;
      const hi = Math.max(...o.curves.map((c) => c.sigmaMax), ...o.spots.map((p) => p.sigmaA)) * 1.35;
      const X = (N: number): number => bx.x + ((Math.log10(N) - n0) / (n1 - n0)) * bx.w;
      const Y = (s: number): number => bx.y + bx.h - ((Math.log10(s) - Math.log10(lo)) / (Math.log10(hi) - Math.log10(lo))) * bx.h;
      for (let e = n0; e <= n1; e += 2) {
        line(ov, X(10 ** e), bx.y, X(10 ** e), bx.y + bx.h, { stroke: PENCIL, 'stroke-width': 0.5, 'stroke-dasharray': '2 3' });
        text(ov, X(10 ** e), bx.y + bx.h + 12, `10${SUP[e]}`, { size: 9, color: PENCIL, weight: 600 });
      }
      for (const s of [10, 20, 50, 100, 200, 500, 1000]) {
        if (s < lo || s > hi) continue;
        line(ov, bx.x, Y(s), bx.x + bx.w, Y(s), { stroke: PENCIL, 'stroke-width': 0.5, 'stroke-dasharray': '2 3' });
        text(ov, bx.x - 4, Y(s) + 3, String(s), { size: 9, anchor: 'end', color: PENCIL, weight: 600 });
      }
      line(ov, bx.x, bx.y + bx.h, bx.x + bx.w, bx.y + bx.h, { 'stroke-width': 1.3 });
      line(ov, bx.x, bx.y + bx.h, bx.x, bx.y - 4, { 'stroke-width': 1.3 });
      text(ov, bx.x + 4, bx.y - 8, 'σa, MPa', { size: 10, anchor: 'start' });
      text(ov, bx.x + bx.w, bx.y + bx.h + 26, 'N', { size: 10, anchor: 'end' });
      const lifeOf = (c: WohlerCurve, s: number): number => (s <= c.sigmaD ? Infinity : s >= c.sigmaMax ? c.ND * (c.sigmaD / c.sigmaMax) ** c.k : c.ND * (c.sigmaD / s) ** c.k);
      for (const c of o.curves) {
        const Nstat = c.ND * (c.sigmaD / c.sigmaMax) ** c.k;
        const pts: [number, number][] = [
          [10 ** n0, c.sigmaMax],
          [Math.max(10 ** n0, Nstat), c.sigmaMax],
          [c.ND, c.sigmaD],
          [10 ** n1, c.sigmaD],
        ];
        svg('path', { d: pts.map(([N, s], k) => `${k ? 'L' : 'M'}${X(N).toFixed(1)} ${Y(s).toFixed(1)}`).join(''), fill: 'none', stroke: c.color, 'stroke-width': 2.2, ...(c.dashed ? { 'stroke-dasharray': '5 3' } : {}) }, ov);
      }
      const spots = o.spots.map((p, i) => {
        const c = o.curves[p.curve];
        const N = lifeOf(c, p.sigmaA);
        const x = Number.isFinite(N) ? X(Math.max(10 ** n0, N)) : bx.x + bx.w - 6;
        line(ov, bx.x, Y(p.sigmaA), x, Y(p.sigmaA), { stroke: p.color, 'stroke-width': 1, 'stroke-dasharray': '3 3' });
        svg('circle', { cx: x, cy: Y(p.sigmaA), r: 4, fill: p.color, stroke: '#fff', 'stroke-width': 1.2 }, ov);
        text(ov, bx.x - 26, bx.y + bx.h + 44 + i * 14, `${lt(p.label)}: ${fmt(p.sigmaA, 0)} MPa → ${Number.isFinite(N) ? `N ≈ ${pow10(N)}` : '∞'}`, { size: 9, anchor: 'start', color: p.color });
        return { N };
      });
      void spots;
      const count = text(ov, 14, 24, '', { size: 13, anchor: 'start' });
      const counted = o.counted ? lt(o.counted) : lt({ bg: 'цикъла', en: 'cycles' });
      const fields: StressField[] = def ? def.evaluate(values, m.maxInputRpm ?? 0, f.s.bodyAngles()).fields : [];
      const shown = o.parts ? fields.filter((q) => o.parts!.includes(q.partId)) : fields;
      let frameNo = 0;
      let N = 0;
      return (t, dt) => {
        f.turn(dt, o.rpm ?? 0);
        N += dt * (o.rate ?? 2.5e4) * (1 + t * 0.4);
        count.textContent = `N = ${pow10(N)} ${counted}`;
        if (frameNo++ % 3 === 0 || dt === 0) {
          // A turning part: the field read at its current angle; a still one: the load pulses.
          const live = o.rpm && def ? def.evaluate(values, m.maxInputRpm ?? 0, f.s.bodyAngles()).fields.filter((q) => !o.parts || o.parts.includes(q.partId)) : shown;
          const k = o.rpm ? 1 : 0.55 + 0.45 * Math.sin(t * 5);
          f.s.paintStress(new Map(live.map((q) => [q.partId, (p: [number, number, number]) => rainbow(scaleValue('utilisation', k * q.stress(p), q.allowable, q.allowable))])));
        }
        frame(f, v.target, v.dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.12 * Math.sin(t * 0.3)), v.radius, 0.42, 0.16);
      };
    });
}

