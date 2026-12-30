/**
 * Stress view of the shrink-fitted gear: analytical fields painted on the parts (the thick-walled cylinder of Lamé,
 * bars and beams – not a finite element solution).
 *
 * The hub is painted with σt − σr (Tresca, as DIN 7190 checks it): highest at the bore, falling towards the outside
 * as 1/r². It is there whether the machine runs or not – the fit loads the hub by itself. The shaft under the seat
 * is squeezed from all round: in a solid shaft σt = σr = −p everywhere, a uniform colour through the section, with
 * a peak at the edges of the hub where the stiff hub ends (the spot where fretting starts). Outside the seat the
 * shaft is bent by the tooth force over the bearing and twisted by the torque, falling to nothing inside the seat
 * where the friction hands the torque over. The loaded tooth at the top is bent at its root.
 *
 * The scene gives the points in each body's frame without its turn: local z along the shaft (world x), local y up,
 * local x = −world z.
 */
import { hubStressAt } from '../../core/engineering';
import type { LabWarning, LText, StressDef, StressField, StressPlot, StrengthCheck } from '../../core/types';
import { lt } from '../../i18n';
import { D, GEAR, GEAR_STEEL, HUB_L, SHAFT_STEEL, Z, analyse, type FitJoint } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',').replace('-', '−');
const ne = (v: number, d = 0): string => v.toFixed(d).replace('-', '−');
const GREY = '#9aa6b2';

/** Colour scales: the steels at their yield over the safety asked for. */
export const ALLOW = { gear: GEAR_STEEL.Re / 1.2, shaft: SHAFT_STEEL.Re / 1.2 };
/** Peak of the pressure at the edges of the hub (estimated: the hub is stiffer than the free shaft beside it). */
export const EDGE_PEAK = 1.6;

const HALF = HUB_L / 2;

/** The fields of one state: the pressure of the chosen pair, the torque and the tooth force at the peak. */
export function fitFields(j: FitJoint, p: number) {
  const R = D / 2;
  const RH = j.cfg.hubD / 2;
  const F = Math.hypot(j.Ftooth, j.Fradial) * j.cfg.KA;
  /** σt − σr in the hub wall at radius r, MPa. */
  const hubAt = (r: number): number => {
    const s = hubStressAt(p, D, j.cfg.hubD, Math.min(RH, Math.max(R, r)));
    return s.hoop - s.radial;
  };
  /** The pressure along the seat (z from the middle of the hub), with its peaks at the two edges. */
  const seatP = (z: number): number => (Math.abs(z) > HALF ? 0 : p * (1 + (EDGE_PEAK - 1) * Math.exp(-(HALF - Math.abs(z)) / 3)));
  /** Bending moment of the shaft at z, N·m: the tooth force over the bearing; out to the far end (out of the picture). */
  const moment = (z: number): number => {
    if (z >= 0) return 0;
    if (z >= Z.bearing) return (F * -z) / 1000;
    return (F * -Z.bearing * Math.max(0, (z - Z.shaftStart) / (Z.bearing - Z.shaftStart))) / 1000;
  };
  /** Torque in the shaft at z, N·m: all of it up to the seat, handed over along it. */
  const torque = (z: number): number => j.Tpeak * Math.min(1, Math.max(0, (HALF - z) / HUB_L));
  const W = (Math.PI * D ** 3) / 32;
  const bending = (z: number): number => (1000 * moment(z)) / W;
  const torsion = (z: number): number => (1000 * torque(z)) / (2 * W);
  /** σv on the surface of the shaft at z (the fibre in the bending plane). */
  const surface = (z: number): number => Math.max(Math.hypot(bending(z), Math.sqrt(3) * torsion(z)), seatP(z));
  return { R, RH, F, hubAt, seatP, moment, torque, bending, torsion, surface };
}

type Fields = ReturnType<typeof fitFields>;

/** The fields painted on the gear and the shaft for one state (the pressure of the chosen pair). */
export function fitStressFields(j: FitJoint, p: number): StressField[] {
  const m = fitFields(j, p);
  const rf = GEAR.df / 2;
  const ra = GEAR.da / 2;
  const nx = j.Ftooth / Math.hypot(j.Ftooth, j.Fradial);
  const ny = -j.Fradial / Math.hypot(j.Ftooth, j.Fradial);
  return [
    {
      partId: 'gear',
      allowable: ALLOW.gear,
      stress: (q) => {
        const rho = Math.hypot(q[0], q[1]);
        if (rho <= m.RH + 0.5 && Math.abs(q[2]) <= HALF + 0.5) return m.hubAt(rho);
        // The loaded tooth at the top, bent at its root.
        if (rho > rf - 4) {
          const th = Math.atan2(q[0], q[1]);
          return j.rootStress * Math.exp(-((th / 0.05) ** 2)) * Math.max(0.15, 1 - Math.max(0, rho - rf) / (ra - rf));
        }
        // The web: the hoop stress of the hub fading into it.
        return j.hub.hoopOutside * (p / Math.max(1e-9, j.pMax)) * Math.exp(-Math.max(0, rho - m.RH) / 8);
      },
    },
    {
      partId: 'shaft',
      allowable: ALLOW.shaft,
      stress: (q) => {
        const z = q[2];
        const rho = Math.hypot(q[0], q[1]);
        if (Math.abs(z) <= HALF) return Math.max(m.seatP(z), Math.sqrt(3) * m.torsion(z) * Math.min(1, rho / m.R));
        const fibre = Math.abs(q[0] * nx + q[1] * ny) / m.R;
        return Math.hypot(m.bending(z) * fibre, Math.sqrt(3) * m.torsion(z) * Math.min(1, rho / m.R));
      },
    },
  ];
}


/** Lines in one plot, each with its colour and name, over [x0, x1]. */
function curvesPlot(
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
      const step = span > 600 ? 200 : span > 250 ? 100 : 50;
      for (let v = Math.ceil(bot / step) * step; v < top; v += step) ctx.fillText(nb(v, 0), pad.l - 4, Yv(v) + 4);
    },
  };
}

function plots(j: FitJoint, m: Fields, p: number): StressPlot[] {
  const s = (r: number) => hubStressAt(p, D, j.cfg.hubD, Math.min(m.RH, Math.max(m.R, r)));
  return [
    curvesPlot(
      L('През стената на главината (Ламе)', 'Through the wall of the hub (Lamé)'),
      m.R,
      m.RH,
      [
        { fn: (r) => s(r).hoop - s(r).radial, color: '#ffb020', name: L('σt − σr', 'σt − σr') },
        { fn: (r) => s(r).hoop, color: '#ff5a3c', name: L('σt опън', 'σt tension') },
        { fn: (r) => s(r).radial, color: '#3fb6ff', name: L('σr натиск', 'σr compression'), dash: true },
      ],
      {
        allow: ALLOW.gear,
        xName: L('радиус, mm', 'radius, mm'),
        yName: L('MPa', 'MPa'),
        marks: [
          [m.R, L('отвор', 'bore')],
          [m.RH, L('отвън', 'outside')],
        ],
      },
    ),
    curvesPlot(
      L('По вала: σv на повърхността', 'Along the shaft: σv on the surface'),
      Z.shaftStart,
      Z.shaftEnd,
      [
        { fn: m.surface, color: '#ffb020', name: L('σv', 'σv') },
        { fn: m.bending, color: '#ff5a3c', name: L('огъване', 'bending'), dash: true },
        { fn: (z) => Math.sqrt(3) * m.torsion(z), color: '#3ddc84', name: L('√3·τ', '√3·τ'), dash: true },
      ],
      {
        allow: ALLOW.shaft,
        xName: L('по оста, mm', 'along the axis, mm'),
        yName: L('MPa', 'MPa'),
        marks: [
          [Z.bearing, L('лагер', 'bearing')],
          [0, L('колело', 'gear')],
        ],
        shade: [-HALF, HALF],
      },
    ),
  ];
}

export function createStress(j0: FitJoint): StressDef {
  return {
    title: L('Напрежения в сглобката', 'Stresses in the joint'),
    intro: L(
      'Главината е оцветена с σt − σr – най-голямо при отвора и спадащо навън с 1/r². То е там и когато машината стои: сглобката товари главината сама. Валът под седлото е стиснат отвсякъде – в плътен вал σt = σr = −p навсякъде, един цвят през цялото сечение, с връх при ръбовете на главината. Извън седлото валът е огънат от силата в зъба над лагера и усукан от момента; горе зъбът е огънат в петата.',
      'The hub is coloured with σt − σr – highest at the bore and falling outwards as 1/r². It is there even when the machine stands still: the fit loads the hub by itself. The shaft under the seat is squeezed from all round – in a solid shaft σt = σr = −p everywhere, one colour through the whole section, with a peak at the edges of the hub. Outside the seat the shaft is bent by the tooth force over the bearing and twisted by the torque; at the top the tooth is bent at its root.',
    ),
    plotsTitle: L('През главината и по вала', 'Through the hub and along the shaft'),
    note: L(
      `Аналитични полета (Ламе, греди), не метод на крайните елементи. Върхът при ръбовете на главината (×${nb(EDGE_PEAK, 1)}) е ориентировъчен. Цветовете са спрямо Re / 1,2. Огъването отвъд лагера е до вала извън картината – схематично.`,
      `Analytical fields (Lamé, beams), not a finite element solution. The peak at the edges of the hub (×${EDGE_PEAK.toFixed(1)}) is estimated. The colours are against Re / 1.2. The bending beyond the bearing runs to the shaft out of the picture – a sketch.`,
    ),
    params: [
      {
        id: 'pair',
        label: L('Двойка отвор – вал', 'Pair of bore and shaft'),
        kind: 'choice',
        options: [1, 0],
        default: 1,
        format: (v) => lt(v ? L(`най-здравата, δ ${j0.fit.max} µm`, `the tightest, δ ${j0.fit.max} µm`) : L(`най-хлабавата, δ ${j0.fit.min} µm`, `the loosest, δ ${j0.fit.min} µm`)),
        hint: L('от полетата H7 и вала', 'out of the zones of H7 and the shaft'),
      },
      { id: 'power', label: L('Мощност P', 'Power P'), kind: 'range', min: 0, max: 40, step: 0.5, default: j0.cfg.power, format: (v) => `${nb(v, 1)} kW` },
    ],
    evaluate(v) {
      const j = analyse({ ...j0.cfg, power: Math.min(40, Math.max(0.01, v.power ?? j0.cfg.power)) });
      const tight = (v.pair ?? 1) >= 0.5;
      const p = tight ? j.pMax : j.pMin;
      const m = fitFields(j, p);
      const fields = fitStressFields(j, p);
      const check = (label: LText, formula: string, stress: number, limit: number, required: number, note?: LText): StrengthCheck => ({
        label,
        formula,
        stress,
        limit,
        unit: 'MPa',
        safety: limit / Math.max(1e-9, stress),
        required,
        note,
      });
      const tresca = m.hubAt(m.R);
      const peakShaft = Math.max(p * EDGE_PEAK, m.surface(Z.bearing));
      const checks: StrengthCheck[] = [
        check(L('Главината при отвора', 'The hub at the bore'), 'σt − σr = 2p / (1 − Q²)', tresca, GEAR_STEEL.Re, 1.2),
        check(L('Валът: ръбът на главината', 'The shaft: the edge of the hub'), `σ = ${nb(EDGE_PEAK, 1)}·p`, p * EDGE_PEAK, SHAFT_STEEL.Re, 1.2, L('ориентировъчно', 'estimated')),
        check(L('Валът при лагера', 'The shaft at the bearing'), 'σv = √(σb² + 3τ²)', m.surface(Z.bearing), SHAFT_STEEL.Re, 1.5),
        check(L('Зъбът: петата', 'The tooth: its root'), 'σF = Ft·YF / (b·m)', j.rootStress, GEAR_STEEL.Re, 2),
      ];
      const values = [
        { label: L('Налягане p', 'Pressure p'), value: `${nb(p, 1)} MPa` },
        { label: L('σt при отвора / отвън', 'σt at the bore / outside'), value: `${nb(m.hubAt(m.R) - p, 0)} / ${nb(hubStressAt(p, D, j.cfg.hubD, m.RH).hoop, 0)} MPa` },
        { label: L('σt − σr при отвора', 'σt − σr at the bore'), value: `${nb(tresca, 0)} MPa` },
        { label: L('Огъващ момент при лагера', 'Bending moment at the bearing'), value: `${nb(m.moment(Z.bearing), 0)} N·m` },
        { label: L('Усукване τ', 'Torsion τ'), value: `${nb(m.torsion(Z.bearing), 1)} MPa` },
        { label: L('Най-голямо във вала', 'Highest in the shaft'), value: `${nb(peakShaft, 0)} MPa` },
      ];
      const warnings: LabWarning[] = [
        {
          level: 'info',
          text: L(
            `Главината носи ${nb(tresca, 0)} MPa при отвора, а зъбът едва ${nb(j.rootStress, 0)} MPa: в пресовата сглобка самата стегнатост е най-голямото натоварване – и не изчезва, когато машината спре.`,
            `The hub carries ${ne(tresca, 0)} MPa at the bore, the tooth only ${ne(j.rootStress, 0)} MPa: in an interference fit the interference itself is the largest load – and it does not go away when the machine stops.`,
          ),
        },
        {
          level: 'info',
          text: L(
            'При ръба на главината валът минава от стиснат към свободен: там стоманата трепти по седлото с микрони при всеки оборот (фретинг) и там започват умората и ръждата от триене. Помага главина с изтънен край или закръгление.',
            'At the edge of the hub the shaft goes from squeezed to free: there the steel rubs on the seat by microns every turn (fretting), and fatigue and fretting rust start there. A hub with a thinned end or a relief helps.',
          ),
        },
      ];
      if (tresca > GEAR_STEEL.Re / 1.2)
        warnings.push({ level: 'warn', text: L(`Главината е над Re / 1,2 при отвора (${nb(tresca, 0)} MPa).`, `The hub is over Re / 1.2 at the bore (${ne(tresca, 0)} MPa).`) });
      return { fields, checks, plots: plots(j, m, p), values, warnings };
    },
  };
}
