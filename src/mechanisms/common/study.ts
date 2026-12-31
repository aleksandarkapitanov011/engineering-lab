/**
 * Shared kit of the extra studies of the Model tab (core/types StudyDef):
 *
 * - `overloadStudy` – the load grows from its nominal value until the parts give way one after another; the
 *   ladder plot shows where each one does, the checks give the reserve of each, the parts take the colour of
 *   what happened to them.
 * - `wohlerPlot` – a Wöhler (S–N) curve in log–log axes with the working points read off it.
 */
import { wohlerLife } from '../../core/engineering';
import type { LabValue, LabWarning, LText, StrengthCheck, StressPlot, StudyDef, StudyMark } from '../../core/types';
import { lt } from '../../i18n';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');

/** What giving way means: the joint stops working (opens, slips), the part yields (stays bent), it breaks. */
export type FailureKind = 'function' | 'yield' | 'fracture';

export const FAILURE_COLORS: Record<FailureKind, string> = { function: '#3c9dff', yield: '#ffb020', fracture: '#ff5a3c' };
const KIND_RANK: Record<FailureKind, number> = { function: 1, yield: 2, fracture: 3 };
/** Parts far from any limit, and those past 80 % of the nearest one. */
export const SAFE_COLOR = '#5fbf7f';
export const NEAR_COLOR = '#ffe066';

export const FAILURE_LEGEND: { color: string; label: LText }[] = [
  { color: FAILURE_COLORS.function, label: L('спира да работи', 'stops working') },
  { color: FAILURE_COLORS.yield, label: L('провлича се', 'yields') },
  { color: FAILURE_COLORS.fracture, label: L('чупи се', 'breaks') },
];

export interface FailureMode {
  id: string;
  /** Short name, e.g. “The bolt yields”. */
  label: LText;
  kind: FailureKind;
  /** The parts it happens to. */
  parts: string[];
  /** The load at which it happens, in the load's unit (Infinity: not within reach). */
  at: number;
  /** Short formula of the limit, shown under the check. */
  formula: string;
  /** What happens then, and why it matters. */
  explain: LText;
}

export interface OverloadSpec {
  title: LText;
  intro: LText;
  note?: LText;
  /** The load that grows: its name, unit, nominal value, the end of the slider and its step. */
  load: { label: LText; unit: string; nominal: number; max: number; step: number; decimals: number };
  modes: FailureMode[];
  /** Parts coloured in 3D (the rest fades). */
  parts: string[];
  view?: StudyDef['view'];
  section?: boolean;
}

/** The load at which `utilisation(load)` reaches 1 (bisection on a rising function); Infinity if not below `max`. */
export function failureLoad(utilisation: (load: number) => number, max: number): number {
  if (utilisation(max) < 1) return Infinity;
  let lo = 0;
  let hi = max;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (utilisation(mid) >= 1) hi = mid;
    else lo = mid;
  }
  return hi;
}

/** A nice step for about `n` ticks over `range`. */
function niceStep(range: number, n: number): number {
  const raw = range / n;
  const p = 10 ** Math.floor(Math.log10(raw));
  const m = raw / p;
  return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p;
}

/** The ladder: one bar per failure mode, from zero to the load it gives way at, with the nominal and the current load. */
function ladderPlot(spec: OverloadSpec, load: number): StressPlot {
  const { unit, nominal, max, decimals } = spec.load;
  const modes = [...spec.modes].sort((a, b) => a.at - b.at);
  return {
    label: L('Кое кога отказва', 'What gives way when'),
    draw(ctx, w, h) {
      const pad = { l: 12, r: 16, t: 26, b: 34 };
      const X = (v: number): number => pad.l + (Math.min(v, max) / max) * (w - pad.l - pad.r);
      const rowH = Math.min(40, (h - pad.t - pad.b) / Math.max(1, modes.length));
      ctx.clearRect(0, 0, w, h);
      ctx.font = '11px system-ui, sans-serif';
      // Axis with ticks.
      const yAxis = h - pad.b + 4;
      ctx.strokeStyle = '#9aa6b2';
      ctx.fillStyle = '#9aa6b2';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pad.l, yAxis);
      ctx.lineTo(w - pad.r, yAxis);
      ctx.stroke();
      const step = niceStep(max, 6);
      ctx.textAlign = 'center';
      for (let v = 0; v <= max + 1e-9; v += step) {
        ctx.beginPath();
        ctx.moveTo(X(v), yAxis);
        ctx.lineTo(X(v), yAxis + 4);
        ctx.stroke();
        ctx.fillText(nb(v, step < 1 ? 1 : 0), X(v), yAxis + 15);
      }
      ctx.textAlign = 'right';
      ctx.fillText(`${lt(spec.load.label)}, ${unit}`, w - pad.r, yAxis + 28);
      // Nominal (dashed) and current (solid) load, under the bars and their names.
      const vline = (v: number, colour: string, dash: number[], text: string, top: number): void => {
        ctx.strokeStyle = colour;
        ctx.setLineDash(dash);
        ctx.lineWidth = dash.length ? 1.2 : 2;
        ctx.beginPath();
        ctx.moveTo(X(v), top + 4);
        ctx.lineTo(X(v), yAxis);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.lineWidth = 1;
        ctx.fillStyle = colour;
        ctx.textAlign = X(v) > w * 0.7 ? 'right' : 'left';
        ctx.fillText(text, X(v) + (ctx.textAlign === 'left' ? 4 : -4), top);
      };
      vline(nominal, '#9aa6b2', [4, 3], lt(L('номинално', 'nominal')), 10);
      vline(load, '#ffffff', [], `${nb(load, decimals)} ${unit}`, 22);
      /** Text on a patch of the plot background, readable where a load line runs under it. */
      const label = (text: string, x: number, y: number): void => {
        const tw = ctx.measureText(text).width;
        const x0 = ctx.textAlign === 'right' ? x - tw : ctx.textAlign === 'center' ? x - tw / 2 : x;
        const fill = ctx.fillStyle;
        ctx.fillStyle = '#15171b';
        ctx.fillRect(x0 - 2, y - 10, tw + 4, 13);
        ctx.fillStyle = fill;
        ctx.fillText(text, x, y);
      };
      // The bars.
      modes.forEach((m, i) => {
        const y = pad.t + i * rowH;
        const c = FAILURE_COLORS[m.kind];
        const gone = load >= m.at;
        ctx.textAlign = 'left';
        ctx.fillStyle = gone ? c : '#cfd6dd';
        label(lt(m.label), pad.l, y + 11);
        ctx.globalAlpha = gone ? 1 : Number.isFinite(m.at) ? 0.35 : 0.12;
        ctx.fillStyle = c;
        ctx.fillRect(X(0), y + 16, X(m.at) - X(0), 9);
        ctx.globalAlpha = 1;
        const end = X(m.at);
        if (Number.isFinite(m.at) && m.at <= max) {
          ctx.strokeStyle = c;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(end - 4, y + 16.5);
          ctx.lineTo(end + 4, y + 24.5);
          ctx.moveTo(end + 4, y + 16.5);
          ctx.lineTo(end - 4, y + 24.5);
          ctx.stroke();
          ctx.lineWidth = 1;
          const text = `${nb(m.at, decimals)} ${unit}`;
          ctx.fillStyle = c;
          // After the end of the bar, but never over the name of the mode (a short bar ends under it).
          const x = Math.max(end + 8, pad.l + ctx.measureText(lt(m.label)).width + 10);
          ctx.textAlign = x + ctx.measureText(text).width < w - 2 ? 'left' : 'right';
          label(text, ctx.textAlign === 'left' ? x : Math.max(end - 8, w - pad.r), y + 11);
        } else {
          ctx.fillStyle = '#9aa6b2';
          ctx.textAlign = 'right';
          label(lt(L(`> ${nb(max, decimals)} ${unit}`, `> ${max.toFixed(decimals)} ${unit}`)), w - pad.r, y + 11);
        }
      });
    },
  };
}

/** The overload study of a model: a load slider, the ladder of failures, a check for each, the parts coloured. */
export function overloadStudy(spec: OverloadSpec): StudyDef {
  const { unit, nominal, decimals } = spec.load;
  const val = (v: number): string => `${nb(v, decimals)} ${unit}`;
  const sorted = [...spec.modes].sort((a, b) => a.at - b.at);
  const first = sorted[0];
  return {
    title: spec.title,
    intro: spec.intro,
    note: spec.note,
    view: spec.view,
    section: spec.section,
    plotsTitle: L('Ред на отказите', 'Order of failure'),
    params: [
      {
        id: 'load',
        label: spec.load.label,
        kind: 'range',
        min: spec.load.step,
        max: spec.load.max,
        step: spec.load.step,
        default: nominal,
        format: val,
      },
    ],
    presets: [
      { label: L('Номинално', 'Nominal'), values: { load: nominal } },
      ...(first && Number.isFinite(first.at)
        ? [{ label: L('Малко над първия отказ', 'Just past the first failure'), values: { load: Math.min(spec.load.max, Math.ceil((first.at * 1.02) / spec.load.step) * spec.load.step) } }]
        : []),
      { label: L('Докрай', 'All the way'), values: { load: spec.load.max } },
    ],
    evaluate(values) {
      const load = values.load ?? nominal;
      const gone = sorted.filter((m) => load >= m.at);
      const next = sorted.find((m) => load < m.at);
      const warnings: LabWarning[] = gone.map((m) => ({
        level: m.kind === 'function' ? 'warn' : 'error',
        text: L(`${m.label.bg} (при ${val(m.at)}): ${m.explain.bg}`, `${m.label.en ?? m.label.bg} (at ${m.at.toFixed(decimals)} ${unit}): ${m.explain.en ?? m.explain.bg}`),
      }));
      if (next && Number.isFinite(next.at)) {
        const r = next.at / load;
        warnings.push({
          level: gone.length ? 'info' : 'ok',
          text: L(
            `${gone.length ? 'Следващо' : 'Нищо не отказва. Първо'}: ${next.label.bg.toLowerCase()} при ${val(next.at)} – още ${nb((r - 1) * 100, 0)} % товар.`,
            `${gone.length ? 'Next' : 'Nothing gives way. First'}: ${(next.label.en ?? next.label.bg).toLowerCase()} at ${next.at.toFixed(decimals)} ${unit} – ${((r - 1) * 100).toFixed(0)} % more load.`,
          ),
        });
      }
      const checks: StrengthCheck[] = sorted.filter((m) => Number.isFinite(m.at)).map((m) => ({
        label: m.label,
        formula: m.formula,
        stress: load,
        limit: m.at,
        unit,
        safety: m.at / load,
        required: 1,
      }));
      const out: LabValue[] = [
        { label: spec.load.label, value: val(load) },
        { label: L('Спрямо номиналния', 'Against the nominal'), value: `× ${nb(load / nominal, 2)}` },
      ];
      if (first) {
        out.push({
          label: L('Първо отказва', 'First to give way'),
          value: Number.isFinite(first.at) ? `${lt(first.label)} – ${val(first.at)} (× ${nb(first.at / nominal, 2)})` : '–',
        });
      }
      const marks: StudyMark[] = spec.parts.map((partId) => {
        const own = spec.modes.filter((m) => m.parts.includes(partId));
        const broken = own.filter((m) => load >= m.at).sort((a, b) => KIND_RANK[b.kind] - KIND_RANK[a.kind])[0];
        if (broken) return { partId, color: FAILURE_COLORS[broken.kind] };
        const u = Math.max(0, ...own.map((m) => load / m.at));
        return { partId, color: u >= 0.8 ? NEAR_COLOR : SAFE_COLOR };
      });
      return { values: out, warnings, checks, plots: [ladderPlot(spec, load)], marks };
    },
  };
}

/** A curve of a Wöhler plot: endurance limit σD at the knee ND, slope k, the static strength on the left. */
export interface WohlerCurve {
  label: LText;
  sigmaD: number;
  ND: number;
  k: number;
  sigmaMax: number;
  color: string;
  dashed?: boolean;
}

/** A working point: the stress amplitude, read off the curve `curve` (index). */
export interface WohlerPoint {
  label: LText;
  sigmaA: number;
  color: string;
  curve: number;
}

/** Cycles as a power of ten, e.g. 2,3·10⁵. */
export function cyclesText(N: number): LText {
  if (!Number.isFinite(N)) return L('∞ (трайна якост)', '∞ (endurance)');
  const e = Math.floor(Math.log10(N));
  const m = N / 10 ** e;
  const sup = String(e).replace(/\d/g, (c) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(c)]);
  return L(`${nb(m, 1)}·10${sup}`, `${m.toFixed(1)}·10${sup}`);
}

/** The Wöhler plot: log–log, cycles from 10³ to 10⁹, the curves and the working points with their lives. */
export function wohlerPlot(label: LText, curves: WohlerCurve[], points: WohlerPoint[]): StressPlot {
  return {
    label,
    draw(ctx, w, h) {
      const pad = { l: 42, r: 14, t: 26, b: 34 };
      const n0 = 3;
      const n1 = 9;
      const lo = Math.min(...curves.map((c) => c.sigmaD), ...points.map((p) => p.sigmaA)) * 0.55;
      const hi = Math.max(...curves.map((c) => c.sigmaMax), ...points.map((p) => p.sigmaA)) * (1.25 + 0.18 * curves.length);
      const X = (N: number): number => pad.l + ((Math.log10(N) - n0) / (n1 - n0)) * (w - pad.l - pad.r);
      const Y = (s: number): number => h - pad.b - ((Math.log10(s) - Math.log10(lo)) / (Math.log10(hi) - Math.log10(lo))) * (h - pad.t - pad.b);
      ctx.clearRect(0, 0, w, h);
      ctx.font = '11px system-ui, sans-serif';
      // Grid and axes.
      ctx.strokeStyle = 'rgba(154,166,178,0.25)';
      ctx.fillStyle = '#9aa6b2';
      ctx.textAlign = 'center';
      for (let e = n0; e <= n1; e++) {
        ctx.beginPath();
        ctx.moveTo(X(10 ** e), pad.t);
        ctx.lineTo(X(10 ** e), h - pad.b);
        ctx.stroke();
        ctx.fillText(`10${'⁰¹²³⁴⁵⁶⁷⁸⁹'[e]}`, X(10 ** e), h - pad.b + 14);
      }
      ctx.textAlign = 'right';
      for (const s of [5, 10, 20, 50, 100, 200, 500, 1000, 2000]) {
        if (s < lo || s > hi) continue;
        ctx.beginPath();
        ctx.moveTo(pad.l, Y(s));
        ctx.lineTo(w - pad.r, Y(s));
        ctx.stroke();
        ctx.fillText(String(s), pad.l - 4, Y(s) + 4);
      }
      ctx.strokeStyle = '#9aa6b2';
      ctx.beginPath();
      ctx.moveTo(pad.l, pad.t);
      ctx.lineTo(pad.l, h - pad.b);
      ctx.lineTo(w - pad.r, h - pad.b);
      ctx.stroke();
      ctx.textAlign = 'left';
      ctx.fillText(lt(L('σa, MPa', 'σa, MPa')), pad.l + 4, pad.t - 10);
      ctx.textAlign = 'right';
      ctx.fillText(lt(L('цикли N', 'cycles N')), w - pad.r, h - pad.b + 28);
      // Curves: flat at the static strength, the slope to the knee, flat at the endurance limit.
      curves.forEach((c, i) => {
        const Nstat = c.ND * (c.sigmaD / c.sigmaMax) ** c.k;
        const pts: [number, number][] = [
          [10 ** n0, c.sigmaMax],
          [Math.max(10 ** n0, Nstat), c.sigmaMax],
          [c.ND, c.sigmaD],
          [10 ** n1, c.sigmaD],
        ];
        ctx.strokeStyle = c.color;
        ctx.lineWidth = 2.2;
        ctx.setLineDash(c.dashed ? [5, 4] : []);
        ctx.beginPath();
        pts.forEach(([N, s], k) => (k ? ctx.lineTo(X(N), Y(s)) : ctx.moveTo(X(N), Y(s))));
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.lineWidth = 1;
        // Legend in the top right corner, where the falling curves leave room.
        ctx.fillStyle = c.color;
        ctx.textAlign = 'right';
        ctx.fillText(`${lt(c.label)}: σD = ${nb(c.sigmaD, 0)} MPa`, w - pad.r, pad.t - 10 + i * 14);
      });
      // Working points.
      for (const p of points) {
        const c = curves[p.curve];
        const N = wohlerLife(p.sigmaA, c.sigmaD, c.ND, c.k);
        const xEnd = Number.isFinite(N) ? X(Math.max(10 ** n0, Math.min(10 ** n1, N))) : w - pad.r;
        ctx.strokeStyle = p.color;
        ctx.fillStyle = p.color;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(pad.l, Y(p.sigmaA));
        ctx.lineTo(xEnd, Y(p.sigmaA));
        if (Number.isFinite(N)) ctx.lineTo(xEnd, h - pad.b);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(xEnd, Y(p.sigmaA), 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.textAlign = xEnd > w * 0.6 ? 'right' : 'left';
        const text = `${lt(p.label)}: ${nb(p.sigmaA, 1)} MPa → N = ${lt(cyclesText(N))}`;
        ctx.fillText(text, xEnd + (ctx.textAlign === 'left' ? 7 : -7), Y(p.sigmaA) - 7);
      }
    },
  };
}

const GREY = '#9aa6b2';

/**
 * Lines in one plot, each with its colour and name, over [x0, x1], with the allowed value dashed in red, marks on
 * the x axis and an optional shaded span (e.g. where a hub sits).
 */
export function curvesPlot(
  label: LText,
  x0: number,
  x1: number,
  curves: { fn: (x: number) => number; color: string; name: LText; dash?: boolean }[],
  o: { allow: number; xName: LText; yName: LText; marks: [number, LText][]; shade?: [number, number] },
): StressPlot {
  return {
    label,
    draw(ctx, w, h) {
      const pad = { l: 40, r: 12, t: 24, b: 34 };
      const n = 200;
      const xs = Array.from({ length: n + 1 }, (_, i) => x0 + ((x1 - x0) * i) / n);
      const all = curves.flatMap((c) => xs.map(c.fn));
      const top = Math.max(o.allow * 1.1, ...all) * 1.08;
      const bot = Math.min(0, ...all) * 1.08;
      const X = (x: number): number => pad.l + ((x - x0) / (x1 - x0)) * (w - pad.l - pad.r);
      const Yv = (v: number): number => h - pad.b - ((v - bot) / (top - bot)) * (h - pad.t - pad.b);
      ctx.clearRect(0, 0, w, h);
      ctx.font = '11px system-ui, sans-serif';
      if (o.shade) {
        ctx.fillStyle = 'rgba(255,176,32,0.12)';
        ctx.fillRect(X(o.shade[0]), pad.t, X(o.shade[1]) - X(o.shade[0]), h - pad.t - pad.b);
      }
      // Zero line, the allowed value dashed.
      ctx.strokeStyle = GREY;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pad.l, Yv(0));
      ctx.lineTo(w - pad.r, Yv(0));
      ctx.stroke();
      ctx.strokeStyle = '#ff5a3c';
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(pad.l, Yv(o.allow));
      ctx.lineTo(w - pad.r, Yv(o.allow));
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#ff5a3c';
      ctx.textAlign = 'right';
      ctx.fillText(`${lt(L('допустимо', 'allowed'))} ${nb(o.allow, 0)}`, w - pad.r, Yv(o.allow) - 4);
      curves.forEach((c, k) => {
        ctx.strokeStyle = c.color;
        ctx.lineWidth = 2.2;
        ctx.setLineDash(c.dash ? [6, 4] : []);
        ctx.beginPath();
        xs.forEach((x, i) => (i ? ctx.lineTo(X(x), Yv(c.fn(x))) : ctx.moveTo(X(x), Yv(c.fn(x)))));
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = c.color;
        ctx.textAlign = 'left';
        ctx.fillText(lt(c.name), pad.l + 8 + k * ((w - pad.l - pad.r) / curves.length), pad.t - 8);
      });
      ctx.strokeStyle = GREY;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pad.l, pad.t);
      ctx.lineTo(pad.l, h - pad.b);
      ctx.lineTo(w - pad.r, h - pad.b);
      ctx.stroke();
      ctx.fillStyle = GREY;
      ctx.textAlign = 'center';
      for (const [x, t] of o.marks) {
        ctx.beginPath();
        ctx.moveTo(X(x), h - pad.b);
        ctx.lineTo(X(x), h - pad.b + 4);
        ctx.stroke();
        ctx.fillText(lt(t), X(x), h - pad.b + 15);
      }
      ctx.textAlign = 'right';
      ctx.fillText(lt(o.xName), w - pad.r, h - pad.b + 29);
      ctx.textAlign = 'left';
      ctx.fillText(lt(o.yName), pad.l + 4, h - pad.b + 29);
      ctx.textAlign = 'right';
      const span = top - bot;
      const step = span > 600 ? 200 : span > 250 ? 100 : span > 120 ? 50 : span > 50 ? 20 : 10;
      for (let v = Math.ceil(bot / step) * step; v < top; v += step) ctx.fillText(nb(v, 0).replace('-', '−'), pad.l - 4, Yv(v) + 4);
    },
  };
}
