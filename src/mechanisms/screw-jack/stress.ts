/**
 * Stress view of the screw jack: analytical fields painted on the parts (bars and beams, not a finite element
 * solution), at the pose the model stands in.
 *
 * The screw is pressed by the load and twisted by the thread torque between its head and the nut; through the nut
 * the threads hand both over to the bronze, so they fall to nothing at its bottom, and below it the screw carries
 * nothing at all. The torsion grows with the radius, the compression does not: the surface of the core is the
 * worst. The nut is painted with the pressure on its flanks – the limit of a sliding nut is wear, not strength. The
 * lever is a beam: the hand bends it most at the face of the head, and inside the hole the moment falls to nothing
 * between the two edges it bears on.
 *
 * The scene gives the points of the screw, the cap and the lever in the screw's own frame with the drive in it:
 * local z = the world height with the lift, x and y turned with the screw. They are turned back here.
 */
import type { LabWarning, LText, StressDef, StressField, StressPlot, StrengthCheck } from '../../core/types';
import { lt } from '../../i18n';
import { jackForces } from './forces';
import { CAP, LEVER, LEVER_STEEL, NUT, P_NUT, SCREW, SCREW_STEEL, SK_REQUIRED, THREAD, Y, cycleAt, screwJack, type ScrewJack } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');
const ne = (v: number, d = 0): string => v.toFixed(d);
const GREY = '#9aa6b2';

/** Colour scales: the steels at their yield over the safety asked for, the nut at its allowed pressure. */
export const ALLOW = { screw: SCREW_STEEL.Re / 1.5, lever: LEVER_STEEL.Re / 1.2, nut: P_NUT };

const ramp = (z: number, a: number, b: number): number => Math.min(1, Math.max(0, (z - a) / (b - a)));

/** The fields of one state of the jack: the screw (σv), the nut (flank pressure) and the lever (bending). */
export function jackFields(j: ScrewJack, lift: number) {
  const f = jackForces(j, 1);
  const r3 = THREAD.d3 / 2;
  const rTip = THREAD.d / 2;
  const head0 = Y.head0 + lift;
  const collar = Y.collar + lift;
  /** The core of the screw at height z (world, with the lift) and radius ρ: σ, τ and σv, MPa. */
  const screwAt = (z: number, rho: number): { sigma: number; tau: number; sv: number } => {
    if (z > collar) return { sigma: 0, tau: 0, sv: 0 };
    if (z >= head0) {
      // The head: the load spread over its section, twisted by the hand through the lever.
      const sigma = (j.cfg.load / (Math.PI * SCREW.headR ** 2)) * ramp(z, collar, head0 + 10);
      const tau = ((16000 * Math.abs(f.Thand)) / (Math.PI * (2 * SCREW.headR) ** 3)) * Math.min(1, rho / SCREW.headR);
      return { sigma, tau, sv: Math.hypot(sigma, Math.sqrt(3) * tau) };
    }
    const k = ramp(z, NUT.y0, NUT.y1);
    const sigma = j.sigma * k;
    const tau = j.tau * k * Math.min(1, rho / r3);
    let sv = Math.hypot(sigma, Math.sqrt(3) * tau);
    // The teeth outside the nut carry nothing; inside it they are bent by the flank pressure.
    if (rho > r3 + 0.2) sv *= z > NUT.y1 || z < NUT.y0 ? Math.max(0.1, 1 - (rho - r3) / (rTip - r3)) : 1;
    return { sigma, tau, sv };
  };
  /** The pressure on the flanks of the nut, a little higher in the top threads that take the load first. */
  const nutAt = (z: number, rho: number): number => {
    const flank = THREAD.D4 / 2 + 0.6;
    const p = j.pNut * (0.85 + 0.3 * ramp(z, NUT.y0, NUT.y1));
    return rho <= flank ? p : p * Math.max(0, 1 - (rho - flank) / 6);
  };
  /** The bending moment of the lever at x (along it, 0 = the axis), N·m. */
  const leverM = (x: number): number => {
    const r = SCREW.headR;
    const a = j.cfg.arm;
    if (x <= -r || x >= Math.max(a, 0)) return 0;
    if (x < r) return (f.R2 * (x + r)) / 1000;
    return x <= LEVER.out ? (f.hand * (a - x)) / 1000 : 0;
  };
  const leverSigma = (x: number): number => (32000 * leverM(x)) / (Math.PI * (2 * LEVER.r) ** 3);
  return { f, head0, collar, screwAt, nutAt, leverM, leverSigma };
}

type Fields = ReturnType<typeof jackFields>;

/** A line plot over a range, with the allowed value dashed. */
function linePlot(
  label: LText,
  x0: number,
  x1: number,
  fn: (x: number) => number,
  o: { allow: number; xName: LText; yName: LText; marks: [number, LText][]; shade?: [number, number] },
): StressPlot {
  return {
    label,
    draw(ctx, w, h, colour) {
      const pad = { l: 40, r: 12, t: 24, b: 34 };
      const n = 240;
      const xs = Array.from({ length: n + 1 }, (_, i) => x0 + ((x1 - x0) * i) / n);
      const top = Math.max(o.allow * 1.15, ...xs.map(fn)) * 1.08;
      const X = (x: number): number => pad.l + ((x - x0) / (x1 - x0)) * (w - pad.l - pad.r);
      const Yv = (v: number): number => h - pad.b - (v / top) * (h - pad.t - pad.b);
      ctx.clearRect(0, 0, w, h);
      ctx.font = '11px system-ui, sans-serif';
      if (o.shade) {
        ctx.fillStyle = 'rgba(255,176,32,0.12)';
        ctx.fillRect(X(o.shade[0]), pad.t, X(o.shade[1]) - X(o.shade[0]), h - pad.t - pad.b);
      }
      // The curve, coloured by its utilisation.
      ctx.lineWidth = 2.5;
      for (let i = 1; i <= n; i++) {
        const v = fn(xs[i]);
        ctx.strokeStyle = colour(Math.min(1, v / o.allow));
        ctx.beginPath();
        ctx.moveTo(X(xs[i - 1]), Yv(fn(xs[i - 1])));
        ctx.lineTo(X(xs[i]), Yv(v));
        ctx.stroke();
      }
      ctx.lineWidth = 1;
      // The allowed value.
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
      // Axes, the marks under them and the names.
      ctx.strokeStyle = GREY;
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
      ctx.fillText(lt(o.yName), pad.l + 4, pad.t - 10);
      ctx.textAlign = 'right';
      const step = top > 400 ? 100 : 50;
      for (let v = 0; v < top; v += step) ctx.fillText(nb(v, 0), pad.l - 4, Yv(v) + 4);
    },
  };
}

function plots(j: ScrewJack, m: Fields, lift: number): StressPlot[] {
  const z0 = Y.screwFoot + lift;
  return [
    linePlot(L('По винта: σv на повърхността на сърцевината', 'Along the screw: σv on the surface of the core'), z0, m.collar, (z) => m.screwAt(z, THREAD.d3 / 2).sv, {
      allow: ALLOW.screw,
      xName: L('височина, mm', 'height, mm'),
      yName: L('σv, MPa – от стъпалото към главата', 'σv, MPa – from the foot to the head'),
      marks: [
        [(NUT.y0 + NUT.y1) / 2, L('гайка', 'nut')],
        [(m.head0 + m.collar) / 2, L('глава', 'head')],
      ],
      shade: [NUT.y0, NUT.y1],
    }),
    linePlot(L('По лоста: огъване', 'Along the lever: bending'), LEVER.out - LEVER.L, LEVER.out, m.leverSigma, {
      allow: ALLOW.lever,
      xName: L('от оста, mm', 'from the axis, mm'),
      yName: L('σ, MPa', 'σ, MPa'),
      marks: [
        [0, L('ос', 'axis')],
        [Math.min(j.cfg.arm, LEVER.out - 20), L('ръка', 'hand')],
      ],
      shade: [-SCREW.headR, SCREW.headR],
    }),
  ];
}

export function createStress(d: ScrewJack): StressDef {
  return {
    title: L('Напрежения в крика', 'Stresses in the jack'),
    intro: L(
      'Винтът е натиснат от товара и усукан от момента в резбата между главата и гайката; в гайката навивките предават и двете на бронза, затова под нея винтът не носи нищо. Гайката е оцветена с налягането по фланковете – за нея границата е износването, не якостта. Лостът е греда: най-много се огъва до главата. Цветовете са спрямо Re / 1,5 за винта, Re / 1,2 за лоста и 10 MPa за гайката, при позата, в която стои моделът.',
      'The screw is pressed by the load and twisted by the thread torque between the head and the nut; in the nut the threads hand both over to the bronze, so below it the screw carries nothing. The nut is coloured with the pressure on its flanks – its limit is wear, not strength. The lever is a beam: it bends most at the head. The colours are against Re / 1.5 for the screw, Re / 1.2 for the lever and 10 MPa for the nut, at the pose the model stands in.',
    ),
    plotsTitle: L('По дължината', 'Along the parts'),
    note: L(
      'Аналитични полета (пръти и греди), не метод на крайните елементи. Изкълчването се проверява при хода на позата – вдигни крика и отвори пак.',
      'Analytical fields (bars and beams), not a finite element solution. Buckling is checked at the lift of the pose – wind the jack up and open it again.',
    ),
    params: [{ id: 'load', label: L('Товар F', 'Load F'), kind: 'range', min: 5, max: 80, step: 1, default: d.cfg.load / 1000, format: (v) => `${nb(v, 0)} kN` }],
    evaluate(v, _rpm, bodyAngles) {
      const lift = cycleAt(bodyAngles.screw ?? 0, d.lead).lift;
      const j = screwJack({ ...d.cfg, load: 1000 * Math.min(80, Math.max(1, v.load ?? d.cfg.load / 1000)), lift });
      const m = jackFields(j, lift);
      const turn = cycleAt(bodyAngles.screw ?? 0, d.lead).turn;
      const c = Math.cos(turn);
      const s = Math.sin(turn);
      const rho = (p: [number, number, number]): number => Math.hypot(p[0], p[1]);
      const fields: StressField[] = [
        { partId: 'screw', allowable: ALLOW.screw, stress: (p) => m.screwAt(p[2], rho(p)).sv },
        { partId: 'cap', allowable: ALLOW.screw, stress: (p) => (p[2] < m.collar + 2 * CAP.ringH ? j.cfg.load / (Math.PI * (CAP.ringR ** 2 - CAP.boreR ** 2)) : j.cfg.load / (Math.PI * CAP.cupR ** 2)) },
        { partId: 'nut', allowable: ALLOW.nut, stress: (p) => m.nutAt(p[2], Math.hypot(p[0], p[1])) },
        {
          partId: 'lever',
          allowable: ALLOW.lever,
          // Back into the lever's own frame: x along it, y across (the hand pushes along y), z up.
          stress: (p) => {
            const x = c * p[0] + s * p[1];
            const y = -s * p[0] + c * p[1];
            return m.leverSigma(x) * Math.min(1, Math.abs(y) / LEVER.r);
          },
        },
      ];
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
        check(L('Винтът между гайката и главата', 'The screw between the nut and the head'), 'σv = √(σ² + 3τ²)', j.sigmaV, SCREW_STEEL.Re, 'MPa', 1.5),
        check(L(`Изкълчване при ${nb(lift, 0)} mm ход`, `Buckling at ${ne(lift, 0)} mm lift`), 'σ_k / σ', j.sigma, j.column.sigmaK, 'MPa', SK_REQUIRED),
        check(L('Гайката: фланкове', 'The nut: flanks'), 'p = F / (π·d₂·H₁·z)', j.pNut, P_NUT, 'MPa', 1),
        check(L('Лостът до главата', 'The lever at the head'), 'σ = 32·M / (π·d³)', j.sigmaLever, LEVER_STEEL.Re, 'MPa', 1.2),
      ];
      const values = [
        { label: L('Натиск σ = F / A₃', 'Compression σ = F / A₃'), value: `${nb(j.sigma, 1)} MPa` },
        { label: L('Усукване τ = 16·T / (π·d₃³)', 'Torsion τ = 16·T / (π·d₃³)'), value: `${nb(j.tau, 1)} MPa` },
        { label: L('Свободна дължина / λ', 'Free length / λ'), value: `${nb(j.free, 0)} mm / ${nb(j.column.lambda, 0)}` },
        { label: L('Огъващ момент на лоста', 'Bending moment of the lever'), value: `${nb(j.Mlever, 1)} N·m` },
      ];
      const warnings: LabWarning[] = [
        {
          level: 'info',
          text: L(
            `Усукването е само ${nb(j.tau, 0)} MPa – σv расте с ${nb(100 * (j.sigmaV / j.sigma - 1), 0)} % над чистия натиск. Винтът на крика се оразмерява от натиска и изкълчването, не от момента.`,
            `The torsion is only ${ne(j.tau, 0)} MPa – σv is ${ne(100 * (j.sigmaV / j.sigma - 1), 0)} % above the plain compression. A jack screw is sized by the compression and buckling, not by the torque.`,
          ),
        },
      ];
      if (j.Sk < SK_REQUIRED)
        warnings.push({
          level: 'warn',
          text: L(`При ${nb(lift, 0)} mm ход сигурността срещу изкълчване е ${nb(j.Sk, 2)} – под ${nb(SK_REQUIRED, 1)}.`, `At ${ne(lift, 0)} mm lift the safety against buckling is ${ne(j.Sk, 2)} – under ${SK_REQUIRED.toFixed(1)}.`),
        });
      if (!j.nutOk)
        warnings.push({
          level: 'warn',
          text: L(`Гайката е на ${nb(j.pNut, 1)} MPa – над ${P_NUT}: износва се бързо.`, `The nut is at ${ne(j.pNut, 1)} MPa – over ${P_NUT}: it wears fast.`),
        });
      return { fields, checks, plots: plots(j, m, lift), values, warnings };
    },
  };
}
