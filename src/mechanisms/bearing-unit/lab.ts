/**
 * Parameter lab of the bearing arrangement: the power and speed of the drive, how far the pinion overhangs bearing
 * B, and which bearing sits at B (the cylindrical roller bearing of the model or a second deep groove ball bearing).
 * Every change rebuilds the shaft side (the sleeve, the pinion, the bearing at B) and checks what sizes a bearing
 * arrangement: the life and the static safety of both bearings, the slope in the bearing at B, whether the shaft
 * can still grow, and the shaft, its coupling end and the keys.
 */
import type { LabDef, LabWarning, LText, Mechanism } from '../../core/types';
import {
  DEFAULT_CONFIG,
  DELTA_T,
  LIFE_TARGET,
  OVERHANGS,
  P_ALLOW_KEY,
  RPMS,
  S0_MIN,
  SIGMA_ADM,
  SPAN,
  TAU_ADM_END,
  analyse,
  type BearingBKind,
  type UnitJoint,
} from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');
const ne = (v: number, d = 0): string => v.toFixed(d);
/** Whole numbers with a thousands separator: 31 500 in Bulgarian, 31,500 in English. */
const nbk = (v: number): string => Math.round(v).toLocaleString('en-US').replace(/,/g, ' ');
const nek = (v: number): string => Math.round(v).toLocaleString('en-US');
/** A life in hours, rounded to 100 h; “> 10⁶ h” past a million. */
const hb = (h: number): string => (h > 1e6 ? '> 10⁶ h' : `${nbk(Math.round(h / 100) * 100)} h`);
const he = (h: number): string => (h > 1e6 ? '> 10⁶ h' : `${nek(Math.round(h / 100) * 100)} h`);
const mrad = (rad: number): LText => L(`${nb(rad * 1000, 2)} mrad`, `${ne(rad * 1000, 2)} mrad`);

/** The bearing kinds of the lab's choice, by index. */
const KINDS: BearingBKind[] = ['roller', 'ball'];

/** Checks a value against its limit: an error over it, a warning over 85 % of it. */
function limitCheck(w: LabWarning[], v: number, limit: number, over: LText, near: LText): void {
  if (v > limit) w.push({ level: 'error', text: over });
  else if (v > 0.85 * limit) w.push({ level: 'warn', text: near });
}

export function checksOf(j: UnitJoint): LabWarning[] {
  const w: LabWarning[] = [];
  const ball = j.cfg.bearingB === 'ball';
  const nameB = ball ? '6208' : 'NU 208';
  // Life of both bearings against the target.
  for (const [h, name, P] of [
    [j.A.L10h, L('Лагер A (6208)', 'Bearing A (6208)'), j.A.P],
    [j.B.L10h, L(`Лагер B (${nameB})`, `Bearing B (${nameB})`), j.B.P],
  ] as [number, LText, number][]) {
    if (h < LIFE_TARGET)
      w.push({
        level: 'error',
        text: L(
          `${name.bg} живее ${hb(h)} при еквивалентен товар ${nb(P / 1000, 2)} kN, а целта е ${nbk(LIFE_TARGET)} h. Животът пада с куба на товара (с 10/3 при ролките): по-малка конзола, по-голям лагер или ролков лагер помагат.`,
          `${name.en} lasts ${he(h)} under an equivalent load of ${ne(P / 1000, 2)} kN, and the target is ${nek(LIFE_TARGET)} h. The life falls with the cube of the load (the 10/3 power for rollers): a shorter overhang, a larger bearing or a roller bearing helps.`,
        ),
      });
    else if (h < 1.25 * LIFE_TARGET)
      w.push({
        level: 'warn',
        text: L(`${name.bg} е близо до целта: ${hb(h)} от ${nbk(LIFE_TARGET)} h.`, `${name.en} is close to the target: ${he(h)} of ${nek(LIFE_TARGET)} h.`),
      });
  }
  // Static safety (shocks at start-up).
  const s0 = Math.min(j.A.s0, j.B.s0);
  if (s0 < S0_MIN)
    w.push({
      level: 'error',
      text: L(
        `Статичната сигурност е само s0 = ${nb(s0, 2)} (иска се поне ${S0_MIN}): ударите при пускане оставят вдлъбнатини по пътищата.`,
        `The static safety is only s0 = ${ne(s0, 2)} (at least ${S0_MIN} is asked): the shocks at start-up leave dents in the races.`,
      ),
    });
  // Slope in bearing B: a roller bearing takes very little before its rollers load an edge.
  limitCheck(
    w,
    j.slopeB,
    j.slopeAllowB,
    L(
      `Валът се накланя в лагер B с ${mrad(j.slopeB).bg} – повече от ${mrad(j.slopeAllowB).bg}, които ${ball ? 'сачменият' : 'ролковият'} лагер понася. ${ball ? 'Сачмите' : 'Ролките'} натоварват ръба на пътя.`,
      `The shaft tilts in bearing B by ${mrad(j.slopeB).en} – more than the ${mrad(j.slopeAllowB).en} the ${ball ? 'ball' : 'roller'} bearing takes. The ${ball ? 'balls' : 'rollers'} load the edge of the race.`,
    ),
    L(`Наклонът в лагер B е близо до границата: ${mrad(j.slopeB).bg} от ${mrad(j.slopeAllowB).bg}.`, `The slope in bearing B is close to the limit: ${mrad(j.slopeB).en} of ${mrad(j.slopeAllowB).en}.`),
  );
  // Two locating bearings: the growth has nowhere to go.
  if (ball)
    w.push({
      level: 'warn',
      text: L(
        `С два сачмени лагера и двете опори са неподвижни. Когато валът работи с ${DELTA_T} K по-топъл от корпуса, той се удължава с ${nb(j.growth * 1000, 1)} µm между лагерите – това натоварва лагерите по оста, ако някой външен пръстен не може да се плъзга в отвора.`,
        `With two ball bearings both supports locate. When the shaft runs ${DELTA_T} K warmer than the housing it grows ${ne(j.growth * 1000, 1)} µm between the bearings – that loads the bearings axially unless one outer ring can slide in its bore.`,
      ),
    });
  // The shaft itself, its coupling end and the keys.
  limitCheck(
    w,
    j.sigmaV,
    SIGMA_ADM,
    L(
      `Над лагер B валът е натоварен с σv = ${nb(j.sigmaV, 1)} MPa при допустими ${SIGMA_ADM} MPa: моментът F·c расте с конзолата.`,
      `Over bearing B the shaft is loaded with σv = ${ne(j.sigmaV, 1)} MPa against the ${SIGMA_ADM} MPa allowed: the moment F·c grows with the overhang.`,
    ),
    L(`Якостта над лагер B е близо до границата: σv = ${nb(j.sigmaV, 1)} от ${SIGMA_ADM} MPa.`, `The strength over bearing B is close to the limit: σv = ${ne(j.sigmaV, 1)} of ${SIGMA_ADM} MPa.`),
  );
  limitCheck(
    w,
    j.tauEnd,
    TAU_ADM_END,
    L(
      `Краят ø30 за съединителя е усукан с τ = ${nb(j.tauEnd, 1)} MPa при допустими ${TAU_ADM_END} MPa (там е каналът на шпонката).`,
      `The ø30 coupling end is twisted with τ = ${ne(j.tauEnd, 1)} MPa against the ${TAU_ADM_END} MPa allowed (the keyway is there).`,
    ),
    L(`Краят ø30 е близо до границата при усукване: ${nb(j.tauEnd, 1)} от ${TAU_ADM_END} MPa.`, `The ø30 end is close to its torsion limit: ${ne(j.tauEnd, 1)} of ${TAU_ADM_END} MPa.`),
  );
  for (const [p, name] of [
    [j.pinionKeyP, L('шпонката на колелото (10 × 8 × 25)', 'the pinion key (10 × 8 × 25)')],
    [j.couplingKeyP, L('шпонката на съединителя (8 × 7 × 32)', 'the coupling key (8 × 7 × 32)')],
  ] as [number, LText][]) {
    if (p > P_ALLOW_KEY)
      w.push({
        level: 'error',
        text: L(
          `Натискът по ${name.bg} е ${nb(p, 1)} MPa при допустими ${P_ALLOW_KEY} MPa: каналите се смачкват.`,
          `The pressure on ${name.en} is ${ne(p, 1)} MPa against the ${P_ALLOW_KEY} MPa allowed: the keyways are crushed.`,
        ),
      });
  }
  // What the numbers say about bearing A: does the axial force count?
  const ratio = j.Fa / j.A.Fr;
  w.push({
    level: 'info',
    text:
      ratio > j.A.e
        ? L(
            `При лагер A Fa/Fr = ${nb(ratio, 2)} > e = ${nb(j.A.e, 2)}: осовата сила се брои, P = ${nb(j.A.X, 2)}·Fr + ${nb(j.A.Y, 2)}·Fa = ${nb(j.A.P / 1000, 2)} kN – повече от самото Fr = ${nb(j.A.Fr / 1000, 2)} kN.`,
            `At bearing A Fa/Fr = ${ne(ratio, 2)} > e = ${ne(j.A.e, 2)}: the axial force counts, P = ${ne(j.A.X, 2)}·Fr + ${ne(j.A.Y, 2)}·Fa = ${ne(j.A.P / 1000, 2)} kN – more than Fr = ${ne(j.A.Fr / 1000, 2)} kN alone.`,
          )
        : L(
            `При лагер A Fa/Fr = ${nb(ratio, 2)} ≤ e = ${nb(j.A.e, 2)}: осовата сила е малка спрямо радиалната и не се брои, P = Fr.`,
            `At bearing A Fa/Fr = ${ne(ratio, 2)} ≤ e = ${ne(j.A.e, 2)}: the axial force is small next to the radial one and does not count, P = Fr.`,
          ),
  });
  if (!w.some((x) => x.level === 'error' || x.level === 'warn'))
    w.unshift({
      level: 'ok',
      text: L(
        `Лагерите издържат: A ${hb(j.A.L10h)}, B ${hb(j.B.L10h)} при цел ${nbk(LIFE_TARGET)} h; s0 = ${nb(s0, 1)}. Лагер B носи ${nb(j.RB / j.F, 2)} пъти силата на зъбите – това е цената на конзолата.`,
        `The bearings hold: A ${he(j.A.L10h)}, B ${he(j.B.L10h)} against a target of ${nek(LIFE_TARGET)} h; s0 = ${ne(s0, 1)}. Bearing B carries ${ne(j.RB / j.F, 2)} times the tooth force – the price of the overhang.`,
      ),
    });
  return w;
}

export function createLab(build: (j: UnitJoint) => Mechanism): LabDef {
  const D0 = DEFAULT_CONFIG;
  const v = (power: number, rpm: number, c: number, kind: number) => ({ power, rpm, c, kind });
  return {
    title: L('Лаборатория: лагерите', 'Lab: the bearings'),
    intro: L(
      'Задай задвижването, колко далеч от лагер B стои колелото и кой лагер е на място B. Възелът се построява наново, а проверките отдолу показват живота и статичната сигурност на двата лагера, наклона в лагер B и вала.',
      'Set the drive, how far beyond bearing B the pinion sits and which bearing is at B. The arrangement is built again, and the checks below show the life and the static safety of both bearings, the slope in bearing B and the shaft.',
    ),
    params: [
      { id: 'power', label: L('Мощност P', 'Power P'), kind: 'range', min: 2, max: 22, step: 0.5, default: D0.power, format: (x) => `${nb(x, 1)} kW` },
      {
        id: 'rpm',
        label: L('Обороти n', 'Speed n'),
        kind: 'choice',
        options: RPMS,
        default: D0.rpm,
        format: (x) => `${x} min⁻¹`,
        hint: L('По-малко обороти: по-голям момент и сили, но повече часове за същия брой обороти', 'Fewer revolutions: a larger torque and forces, but more hours for the same number of turns'),
      },
      {
        id: 'c',
        label: L('Конзола c', 'Overhang c'),
        kind: 'choice',
        options: OVERHANGS,
        default: D0.c,
        format: (x) => `${x} mm`,
        hint: L(`От средата на лагер B до средата на колелото; лагерите са на ${SPAN} mm`, `From the middle of bearing B to the middle of the pinion; the bearings are ${SPAN} mm apart`),
      },
      {
        id: 'kind',
        label: L('Лагер B', 'Bearing B'),
        kind: 'choice',
        options: [0, 1],
        default: 0,
        format: (x) => (x === 1 ? '6208' : 'NU 208'),
        hint: L('Ролков (плаващ) или втори сачмен лагер', 'A roller bearing (floating) or a second ball bearing'),
      },
    ],
    presets: [
      { label: L('Моделът: 11 kW, NU 208', 'The model: 11 kW, NU 208'), values: v(D0.power, D0.rpm, D0.c, 0) },
      { label: L('6208 и на място B', 'A 6208 at B too'), values: v(D0.power, D0.rpm, D0.c, 1) },
      { label: L('Конзола 100 mm', 'Overhang 100 mm'), values: v(D0.power, D0.rpm, 100, 0) },
      { label: L('Колелото до капака: 40 mm', 'The pinion by the cover: 40 mm'), values: v(D0.power, D0.rpm, 40, 0) },
      { label: L('15 kW при 1440 min⁻¹', '15 kW at 1440 min⁻¹'), values: v(15, 1440, D0.c, 0) },
      { label: L('4 kW, 6208 на място B', '4 kW, a 6208 at B'), values: v(4, D0.rpm, D0.c, 1) },
    ],
    evaluate(x) {
      const c = OVERHANGS.includes(x.c) ? x.c : D0.c;
      const rpm = RPMS.includes(x.rpm) ? x.rpm : D0.rpm;
      const j = analyse({ power: x.power, rpm, c, bearingB: KINDS[x.kind] ?? 'roller' });
      const values = [
        { label: L('Момент T = 9549·P / n', 'Torque T = 9549·P / n'), value: `${nb(j.T, 1)} N·m` },
        { label: L('Сили на зъбите Ft / Fr / Fa', 'Tooth forces Ft / Fr / Fa'), value: `${nb(j.Ft / 1000, 2)} / ${nb(j.Fr / 1000, 2)} / ${nb(j.Fa / 1000, 2)} kN` },
        { label: L('Реакции R_A / R_B', 'Reactions R_A / R_B'), value: `${nb(j.RA / 1000, 2)} / ${nb(j.RB / 1000, 2)} kN` },
        { label: L('Лагер A: e, Fa/Fr', 'Bearing A: e, Fa/Fr'), value: `${nb(j.A.e, 2)}; ${nb(j.Fa / j.A.Fr, 2)}` },
        { label: L('Еквивалентни товари P_A / P_B', 'Equivalent loads P_A / P_B'), value: `${nb(j.A.P / 1000, 2)} / ${nb(j.B.P / 1000, 2)} kN` },
        { label: L('Живот L10h A', 'Life L10h A'), value: hb(j.A.L10h) },
        { label: L('Живот L10h B', 'Life L10h B'), value: hb(j.B.L10h) },
        { label: L('Статична сигурност s0 A / B', 'Static safety s0 A / B'), value: `${nb(j.A.s0, 1)} / ${nb(j.B.s0, 1)}` },
        { label: L('Наклон в лагер B / допустим', 'Slope in bearing B / allowed'), value: `${nb(j.slopeB * 1000, 2)} / ${nb(j.slopeAllowB * 1000, 1)} mrad` },
        { label: L('Провисване под колелото', 'Sag under the pinion'), value: `${nb(j.y * 1000, 1)} µm` },
        { label: L('Момент над B, σv', 'Moment over B, σv'), value: `${nb(j.MB, 1)} N·m, ${nb(j.sigmaV, 1)} MPa` },
        { label: L('Шпонки: колело / съединител', 'Keys: pinion / coupling'), value: `${nb(j.pinionKeyP, 1)} / ${nb(j.couplingKeyP, 1)} MPa` },
      ];
      return { values, warnings: checksOf(j), mechanism: build(j) };
    },
  };
}
