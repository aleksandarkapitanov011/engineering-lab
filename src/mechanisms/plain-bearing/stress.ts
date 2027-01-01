/**
 * Stress view of the plain bearing: the pressure of the oil film painted on the white metal of the lower shell –
 * the field of the Reynolds equation solved at the working point, not a finite element solution. The pressure grows
 * in the narrowing gap, peaks a little before the thinnest film and ends soon after it; across the width it falls to
 * nothing at the two sides, where the oil runs out. Its colour scale is the white metal at its working temperature:
 * its compressive yield over 2 (estimated). The plots: round the bore – the pressure and the thickness of the film;
 * across the width – the pressure at its peak against the mean F / (B·D).
 *
 * The shells are fixed, so the scene gives the points in the world frame (film.ts: ψ from straight up towards +z).
 */
import type { LabWarning, LText, StressDef, StressField, StressPlot, StrengthCheck } from '../../core/types';
import { lt } from '../../i18n';
import { filmOf, psiOf, zetaOf, type Film } from './film';
import { B, D, LIMITS, SHELL, analyse, liningYield, type PlainBearing } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',').replace('-', '−');
const ne = (v: number, d = 0): string => v.toFixed(d).replace('-', '−');
const GREY = '#9aa6b2';
const deg = (a: number): number => (a * 180) / Math.PI;

/** Colour scale of the lining: its compressive yield at the working temperature over 2. */
export const liningAllow = (j: PlainBearing): number => liningYield(j.point.T) / 2;

/** The painted field: the lining of the lower shell by the film pressure, its steel back left out. */
export function filmStressFields(j: PlainBearing): StressField[] {
  const f = filmOf(j);
  const rLining = D / 2 + 0.05 + SHELL.lining + 0.05;
  return [
    {
      partId: 'shellLower',
      allowable: liningAllow(j),
      // (A little above nothing on the lining where the film has ended: blue, not the grey of "not worked out".)
      stress: (q) => (Math.hypot(q[1], q[2]) > rLining || Math.abs(q[0]) > B / 2 + 0.01 ? 0 : Math.max(0.02, f.p(psiOf(q), zetaOf(q)))),
    },
  ];
}

interface Series {
  fn: (x: number) => number;
  color: string;
  name: LText;
  dash?: boolean;
  fill?: boolean;
  /** Drawn against the right axis. */
  right?: boolean;
}

/** A tick step of 1, 2 or 5 × 10ⁿ for about n ticks. */
function tickStep(range: number, n: number): number {
  const raw = range / n;
  const p = 10 ** Math.floor(Math.log10(raw));
  const m = raw / p;
  return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p;
}

/** Lines over [x0, x1] with a left axis and an optional right one, marks on the x axis and dashed limits. */
export function filmPlot(
  label: LText,
  x0: number,
  x1: number,
  series: Series[],
  o: { xName: LText; yName: string; yRight?: string; marks: [number, LText][]; limits: { v: number; color: string; text: string; right?: boolean }[] },
): StressPlot {
  return {
    label,
    draw(ctx, w, h) {
      const pad = { l: 34, r: o.yRight ? 34 : 12, t: 24, b: 34 };
      const n = 240;
      const xs = Array.from({ length: n + 1 }, (_, i) => x0 + ((x1 - x0) * i) / n);
      const top = (right: boolean): number =>
        1.1 * Math.max(1e-6, ...series.filter((s) => !!s.right === right).flatMap((s) => xs.map(s.fn)), ...o.limits.filter((l) => !!l.right === right).map((l) => l.v));
      const tops = { left: top(false), right: top(true) };
      const X = (x: number): number => pad.l + ((x - x0) / (x1 - x0)) * (w - pad.l - pad.r);
      const Y = (v: number, right = false): number => h - pad.b - (v / (right ? tops.right : tops.left)) * (h - pad.t - pad.b);
      ctx.clearRect(0, 0, w, h);
      ctx.font = '11px system-ui, sans-serif';
      for (const lim of o.limits) {
        ctx.strokeStyle = lim.color;
        ctx.setLineDash([5, 4]);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(pad.l, Y(lim.v, lim.right));
        ctx.lineTo(w - pad.r, Y(lim.v, lim.right));
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = lim.color;
        ctx.textAlign = lim.right ? 'right' : 'left';
        ctx.fillText(lim.text, lim.right ? w - pad.r - 2 : pad.l + 2, Y(lim.v, lim.right) - 4);
      }
      series.forEach((s, k) => {
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 2.2;
        ctx.setLineDash(s.dash ? [6, 4] : []);
        ctx.beginPath();
        xs.forEach((x, i) => (i ? ctx.lineTo(X(x), Y(s.fn(x), s.right)) : ctx.moveTo(X(x), Y(s.fn(x), s.right))));
        ctx.stroke();
        ctx.setLineDash([]);
        if (s.fill) {
          ctx.lineTo(X(x1), Y(0));
          ctx.lineTo(X(x0), Y(0));
          ctx.closePath();
          ctx.globalAlpha = 0.18;
          ctx.fillStyle = s.color;
          ctx.fill();
          ctx.globalAlpha = 1;
        }
        ctx.fillStyle = s.color;
        ctx.textAlign = 'left';
        ctx.fillText(lt(s.name), pad.l + 6 + k * ((w - pad.l - pad.r) / series.length), pad.t - 8);
      });
      // Axes, ticks and names.
      ctx.strokeStyle = GREY;
      ctx.fillStyle = GREY;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pad.l, pad.t);
      ctx.lineTo(pad.l, h - pad.b);
      ctx.lineTo(w - pad.r, h - pad.b);
      if (o.yRight) ctx.lineTo(w - pad.r, pad.t);
      ctx.stroke();
      const ticks = (right: boolean): void => {
        const t = right ? tops.right : tops.left;
        const step = tickStep(t, 4);
        ctx.textAlign = right ? 'left' : 'right';
        for (let v = 0; v < t * 0.98; v += step) ctx.fillText(nb(v, step < 1 ? 1 : 0), right ? w - pad.r + 4 : pad.l - 4, Y(v, right) + 4);
      };
      ticks(false);
      if (o.yRight) ticks(true);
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
      ctx.fillText(o.yName, 2, h - pad.b + 15);
      if (o.yRight) {
        ctx.textAlign = 'right';
        ctx.fillText(o.yRight, w - 2, h - pad.b + 15);
      }
    },
  };
}

/** Round the bore, from the bottom (0°) with the turn: the pressure at mid-width and the thickness of the film. */
export function aroundPlot(f: Film): StressPlot {
  const at = (x: number): number => f.psiLoad + (x * Math.PI) / 180;
  return filmPlot(
    L('Около отвора: p и h', 'Round the bore: p and h'),
    -180,
    180,
    [
      { fn: (x) => f.p(at(x), 0), color: '#ff5a3c', name: L('p, MPa', 'p, MPa'), fill: true },
      { fn: (x) => f.h(at(x)), color: '#3fb6ff', name: L('h, µm', 'h, µm'), right: true },
    ],
    {
      xName: L('° от дъното, по въртенето', '° from the bottom, with the turn'),
      yName: 'MPa',
      yRight: 'µm',
      marks: [
        [-90, L('−90', '−90')],
        [0, L('0', '0')],
        [deg(f.psiMin - f.psiLoad), L('h₀', 'h₀')],
        [90, L('90', '90')],
      ],
      limits: [{ v: LIMITS.hLim, color: '#3fb6ff', text: `h_lim ${LIMITS.hLim}`, right: true }],
    },
  );
}

/** Across the width at the peak: the pressure falls to nothing at both sides; the mean F / (B·D) dashed. */
export function acrossPlot(j: PlainBearing, f: Film): StressPlot {
  const half = j.cfg.width / 2;
  return filmPlot(
    L('По ширината', 'Across the width'),
    -half,
    half,
    [
      { fn: (x) => f.p(f.psiPeak, x / half), color: '#ff5a3c', name: L('p(x)', 'p(x)'), fill: true },
      { fn: () => j.pMean, color: '#ffb020', name: L('p̄ = F / (B·D)', 'p̄ = F / (B·D)'), dash: true },
    ],
    {
      xName: L('по оста, mm', 'along the axis, mm'),
      yName: 'MPa',
      marks: [
        [-half, L('край', 'side')],
        [0, L('среда', 'middle')],
        [half, L('край', 'side')],
      ],
      limits: [],
    },
  );
}

export function createStress(j0: PlainBearing): StressDef {
  return {
    title: L('Налягане в маслото', 'Pressure in the oil'),
    intro: L(
      'Бабитът на долната вложка е оцветен по налягането на масления слой. То расте в стесняващата се хлабина, има връх малко преди най-тънкото място и свършва скоро след него; по ширината пада до нула в двата края, откъдето маслото изтича. Скалата е бабитът при работната му температура: σ0,2 / 2.',
      'The white metal of the lower shell is coloured by the pressure of the oil film. It grows in the narrowing gap, peaks a little before the thinnest place and ends soon after it; across the width it falls to nothing at the two sides, where the oil runs out. The scale is the white metal at its working temperature: σ0.2 / 2.',
    ),
    plotsTitle: L('Около отвора и по ширината', 'Round the bore and across the width'),
    note: L(
      'Полето е решението на уравнението на Рейнолдс при работната точка (крайни разлики, 96 × 10 възела, условие на Рейнолдс в края на слоя), не метод на крайните елементи. Вложката и валът са приети за твърди и гладки, вискозитетът – еднакъв в целия слой. Границата на бабита σ0,2(T) е ориентировъчна. 3D моделът остава с вложки 60 mm – при друга ширина полето е разпънато по тях.',
      'The field is the solution of the Reynolds equation at the working point (finite differences, 96 × 10 nodes, the Reynolds condition where the film ends), not a finite element solution. The shell and the shaft are taken as rigid and smooth, the viscosity the same through the film. The limit of the white metal σ0.2(T) is estimated. The 3D model keeps its 60 mm shells – for another width the field is stretched over them.',
    ),
    params: [
      { id: 'load', label: L('Товар F', 'Load F'), kind: 'range', min: 2, max: 30, step: 1, default: j0.cfg.load / 1000, format: (v) => `${nb(v, 0)} kN` },
      { id: 'rpm', label: L('Обороти n', 'Speed n'), kind: 'range', min: 100, max: 3000, step: 50, default: j0.cfg.rpm, format: (v) => `${nb(v, 0)} min⁻¹` },
      { id: 'width', label: L('Ширина на вложките B', 'Width of the shells B'), kind: 'range', min: 30, max: 90, step: 5, default: j0.cfg.width, format: (v) => `${nb(v, 0)} mm` },
    ],
    evaluate(v) {
      const j = analyse({
        ...j0.cfg,
        load: 1000 * Math.min(30, Math.max(2, v.load ?? j0.cfg.load / 1000)),
        rpm: Math.min(3000, Math.max(100, v.rpm ?? j0.cfg.rpm)),
        width: Math.min(90, Math.max(30, v.width ?? j0.cfg.width)),
      });
      const P = j.point;
      const f = filmOf(j);
      const yieldT = liningYield(P.T);
      const check = (label: LText, formula: string, stress: number, limit: number, unit: string, required: number, note?: LText): StrengthCheck => ({
        label,
        formula,
        stress,
        limit,
        unit,
        safety: limit / Math.max(1e-9, stress),
        required,
        note,
      });
      const checks: StrengthCheck[] = [
        check(L('Налягането под вала и бабитът', 'The pressure under the shaft and the white metal'), 'p_max ≤ σ0,2(T)', f.pMax, yieldT, 'MPa', 2, L(`σ0,2 при ${nb(P.T, 0)} °C, ориентировъчно`, `σ0.2 at ${ne(P.T, 0)} °C, estimated`)),
        check(L('Среден натиск p̄', 'Mean pressure p̄'), 'p̄ = F / (B·D)', j.pMean, LIMITS.pLim, 'MPa', 1),
        check(L('Масленият слой: нужен h_lim / има h₀', 'The oil film: needed h_lim / there h₀'), 'S = h₀ / h_lim', LIMITS.hLim, P.h0, 'µm', 1, L('h_lim ориентировъчно', 'h_lim estimated')),
      ];
      const arc = deg(f.psiEnd - f.psiWide);
      const values = [
        { label: L('Налягане: връх / средно', 'Pressure: peak / mean'), value: `${nb(f.pMax, 1)} / ${nb(j.pMean, 2)} MPa` },
        { label: L('Върхът е по-голям от средното', 'The peak is over the mean'), value: `${nb(f.pMax / j.pMean, 1)} ×` },
        { label: L('Върхът е от дъното, по въртенето', 'The peak is from the bottom, with the turn'), value: `${nb(deg(f.psiPeak - f.psiLoad), 0)}°` },
        { label: L('Слоят носи по дъга от', 'The film carries over an arc of'), value: `${nb(arc, 0)}°` },
        { label: L('Слоят: най-тънък / най-дебел', 'The film: thinnest / thickest'), value: `${nb(P.h0, 1)} / ${nb(f.h(f.psiWide), 0)} µm` },
        { label: L('Масло през хлабината / встрани', 'Oil through the gap / out at the sides'), value: `${nb(P.Q, 2)} l/min / ${nb(100 * P.film.sideShare, 0)} %` },
        { label: L('Бабитът при T: σ0,2', 'The white metal at T: σ0.2'), value: `${nb(yieldT, 0)} MPa, ${nb(P.T, 0)} °C` },
      ];
      const warnings: LabWarning[] = [
        {
          level: 'info',
          text: L(
            `Средният натиск F / (B·D) е само ${nb(j.pMean, 2)} MPa, но маслото носи по дъга от ${nb(arc, 0)}° и най-вече в средата на ширината: под вала налягането стига ${nb(f.pMax, 1)} MPa – ${nb(f.pMax / j.pMean, 1)} пъти повече. С това натоварване работи бабитът.`,
            `The mean pressure F / (B·D) is only ${ne(j.pMean, 2)} MPa, but the oil carries over an arc of ${ne(arc, 0)}° and most of all in the middle of the width: under the shaft the pressure reaches ${ne(f.pMax, 1)} MPa – ${ne(f.pMax / j.pMean, 1)} times as much. That is what the white metal works under.`,
          ),
        },
        {
          level: 'info',
          text: L(
            `В краищата налягането пада до нула и маслото изтича встрани – ${nb(100 * P.film.sideShare, 0)} % от това, което валът вкарва в хлабината. То носи и топлината: затова пръстенът трябва да доставя масло непрекъснато.`,
            `At the sides the pressure falls to nothing and the oil runs out – ${ne(100 * P.film.sideShare, 0)} % of what the shaft drags into the gap. It carries the heat with it too: that is why the ring has to bring oil all the time.`,
          ),
        },
      ];
      if (f.pMax > yieldT / 2)
        warnings.push({
          level: f.pMax > yieldT ? 'error' : 'warn',
          text: L(
            `Под вала ${nb(f.pMax, 1)} MPa при σ0,2 ≈ ${nb(yieldT, 0)} MPa на топлия бабит: той пълзи и се напуква от умора.`,
            `Under the shaft ${ne(f.pMax, 1)} MPa against σ0.2 ≈ ${ne(yieldT, 0)} MPa of the warm white metal: it creeps and cracks by fatigue.`,
          ),
        });
      if (P.h0 < LIMITS.hLim)
        warnings.push({
          level: 'error',
          text: L(
            `h₀ = ${nb(P.h0, 1)} µm е под ${LIMITS.hLim} µm: там, където е най-червено, валът вече докосва бабита.`,
            `h₀ = ${ne(P.h0, 1)} µm is under ${LIMITS.hLim} µm: where it is reddest the shaft already touches the white metal.`,
          ),
        });
      return { fields: filmStressFields(j), checks, plots: [aroundPlot(f), acrossPlot(j, f)], values, warnings };
    },
  };
}
