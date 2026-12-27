/**
 * Parameter lab of the shaft on two bearings: the power and speed of the drive, the diameter of the gear seat and
 * where the gear sits between the bearings. Every change rebuilds the shaft (its steps, the gear key, the sleeve)
 * and checks what sizes a shaft: the strength at the gear (bending and torsion together), the deflection under the
 * gear (the mesh), the slopes in the bearings, the torsion-only coupling end and the keys.
 */
import type { LabDef, LabWarning, LText, Mechanism } from '../../core/types';
import {
  DEFAULT_CONFIG,
  GEAR_POSITIONS,
  P_ALLOW_KEY,
  RIM_MIN,
  RPMS,
  SEAT_DIAMETERS,
  SIGMA_ADM,
  SLOPE_ADM,
  SPAN,
  TAU_ADM_END,
  analyse,
  type ShaftJoint,
} from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');
const ne = (v: number, d = 0): string => v.toFixed(d);
/** Small lengths in µm and small angles in mrad: 0,0028 mm → 2,8 µm. */
const um = (mm: number): LText => L(`${nb(mm * 1000, 1)} µm`, `${ne(mm * 1000, 1)} µm`);
const mrad = (rad: number): LText => L(`${nb(rad * 1000, 3)} mrad`, `${ne(rad * 1000, 3)} mrad`);

/** Checks a value against its limit: an error over it, a warning over 85 % of it. */
function limitCheck(w: LabWarning[], v: number, limit: number, over: LText, near: LText): void {
  if (v > limit) w.push({ level: 'error', text: over });
  else if (v > 0.85 * limit) w.push({ level: 'warn', text: near });
}

export function checksOf(j: ShaftJoint): LabWarning[] {
  const w: LabWarning[] = [];
  const d = j.cfg.d;
  limitCheck(
    w,
    j.sigmaV,
    SIGMA_ADM,
    L(
      `При колелото валът е натоварен с σv = ${nb(j.sigmaV, 1)} MPa, а допустимите за предварително оразмеряване са ${SIGMA_ADM} MPa. Огъването и усукването заедно искат вал поне ø${nb(j.dMin, 1)} mm – седлото ø${d} не стига.`,
      `At the gear the shaft is loaded with σv = ${ne(j.sigmaV, 1)} MPa, and ${SIGMA_ADM} MPa is allowed for a preliminary sizing. Bending and torsion together need a shaft of at least ø${ne(j.dMin, 1)} mm – the ø${d} seat is not enough.`,
    ),
    L(
      `Якостта е близо до границата: σv = ${nb(j.sigmaV, 1)} от ${SIGMA_ADM} MPa (нужен ø${nb(j.dMin, 1)} mm).`,
      `The strength is close to the limit: σv = ${ne(j.sigmaV, 1)} of ${SIGMA_ADM} MPa (ø${ne(j.dMin, 1)} mm needed).`,
    ),
  );
  limitCheck(
    w,
    j.y,
    j.yAllow,
    L(
      `Под колелото валът провисва с ${um(j.y).bg}, а за добро зацепване се допускат 0,01·m = ${um(j.yAllow).bg}. Зъбите лягат с ръб и шумят. Помага по-дебел вал (огъването пада с d⁴) или колело по-близо до лагер.`,
      `Under the gear the shaft sags ${um(j.y).en}, and 0.01·m = ${um(j.yAllow).en} is allowed for a good mesh. The teeth bear on an edge and are noisy. A thicker shaft helps (the deflection falls with d⁴) or a gear closer to a bearing.`,
    ),
    L(
      `Провисването под колелото е близо до границата: ${um(j.y).bg} от ${um(j.yAllow).bg}.`,
      `The sag under the gear is close to the limit: ${um(j.y).en} of ${um(j.yAllow).en}.`,
    ),
  );
  const slope = Math.max(j.slopes.A, j.slopes.B);
  limitCheck(
    w,
    slope,
    SLOPE_ADM,
    L(
      `Валът се накланя в лагерите с ${mrad(slope).bg} – повече от ${mrad(SLOPE_ADM).bg}, които сачменият лагер понася спокойно. Сачмите натоварват ръба на пътя и лагерът загрява.`,
      `The shaft tilts in the bearings by ${mrad(slope).en} – more than the ${mrad(SLOPE_ADM).en} a ball bearing takes calmly. The balls load the edge of the race and the bearing runs hot.`,
    ),
    L(`Наклонът в лагерите е близо до границата: ${mrad(slope).bg} от ${mrad(SLOPE_ADM).bg}.`, `The slope in the bearings is close to the limit: ${mrad(slope).en} of ${mrad(SLOPE_ADM).en}.`),
  );
  limitCheck(
    w,
    j.tauEnd,
    TAU_ADM_END,
    L(
      `Краят ø30 за съединителя носи само усукване, но то е τ = ${nb(j.tauEnd, 1)} MPa при допустими ${TAU_ADM_END} MPa (каналът на шпонката е там). Краят трябва да е по-дебел.`,
      `The ø30 coupling end carries torsion only, but it is τ = ${ne(j.tauEnd, 1)} MPa against the ${TAU_ADM_END} MPa allowed (the keyway is there). The end must be thicker.`,
    ),
    L(`Краят ø30 е близо до границата при усукване: ${nb(j.tauEnd, 1)} от ${TAU_ADM_END} MPa.`, `The ø30 end is close to its torsion limit: ${ne(j.tauEnd, 1)} of ${TAU_ADM_END} MPa.`),
  );
  for (const [p, name] of [
    [j.gearKeyP, L(`шпонката на колелото (${j.g.gearKey.b} × ${j.g.gearKey.h} × ${j.g.gearKey.L})`, `the gear key (${j.g.gearKey.b} × ${j.g.gearKey.h} × ${j.g.gearKey.L})`)],
    [j.couplingKeyP, L('шпонката на съединителя (8 × 7 × 32)', 'the coupling key (8 × 7 × 32)')],
  ] as [number, LText][]) {
    if (p > P_ALLOW_KEY) {
      w.push({
        level: 'error',
        text: L(
          `Натискът по ${name.bg} е ${nb(p, 1)} MPa при допустими ${P_ALLOW_KEY} MPa: каналите се смачкват. Нужна е по-дълга шпонка, две шпонки или шлици.`,
          `The pressure on ${name.en} is ${ne(p, 1)} MPa against the ${P_ALLOW_KEY} MPa allowed: the keyways are crushed. A longer key, two keys or a spline is needed.`,
        ),
      });
    }
  }
  if (j.rim < RIM_MIN) {
    w.push({
      level: 'error',
      text: L(
        `Под канала в отвора на колелото остават само ${nb(j.rim, 1)} mm до петата на зъбите (нужни са 2,5·m = ${nb(RIM_MIN, 1)} mm): венецът се пука. За такъв вал зъбите се нарязват направо на него – вал-зъбно колело.`,
        `Under the keyway in the gear bore only ${ne(j.rim, 1)} mm is left to the tooth root (2.5·m = ${ne(RIM_MIN, 1)} mm is needed): the rim cracks. For a shaft like that the teeth are cut on the shaft itself – a pinion shaft.`,
      ),
    });
  }
  const mid = Math.abs(j.cfg.a - SPAN / 2) < 1;
  w.push({
    level: 'info',
    text: mid
      ? L(
          `Колелото е по средата между лагерите: огъващият момент F·a·b / L е най-голям, а провисването – също. Колкото по-близо до лагер, толкова по-малко огъване.`,
          `The gear is midway between the bearings: the bending moment F·a·b / L is the largest, and so is the sag. The closer to a bearing, the less bending.`,
        )
      : L(
          `Лагер ${j.RA > j.RB ? 'A' : 'B'} е по-близо до колелото и поема повече: ${nb(Math.max(j.RA, j.RB) / 1000, 2)} kN срещу ${nb(Math.min(j.RA, j.RB) / 1000, 2)} kN. Критичните обороти са ${nb(j.nCrit, 0)} min⁻¹ – далеч над работните ${j.cfg.rpm}.`,
          `Bearing ${j.RA > j.RB ? 'A' : 'B'} is closer to the gear and takes more: ${ne(Math.max(j.RA, j.RB) / 1000, 2)} kN against ${ne(Math.min(j.RA, j.RB) / 1000, 2)} kN. The critical speed is ${ne(j.nCrit, 0)} min⁻¹ – far above the ${j.cfg.rpm} it runs at.`,
        ),
  });
  if (!w.some((x) => x.level === 'error' || x.level === 'warn')) {
    w.unshift({
      level: 'ok',
      text: L(
        `Валът издържа: σv = ${nb(j.sigmaV, 1)} MPa (S = ${nb(j.safety, 2)}), провисване ${um(j.y).bg} от ${um(j.yAllow).bg}. По якост би стигнал и ø${nb(j.dMin, 1)} mm – диаметърът често се избира заради коравината и лагерите.`,
        `The shaft holds: σv = ${ne(j.sigmaV, 1)} MPa (S = ${ne(j.safety, 2)}), a sag of ${um(j.y).en} of ${um(j.yAllow).en}. For strength alone ø${ne(j.dMin, 1)} mm would do – the diameter is often chosen for the stiffness and the bearings.`,
      ),
    });
  }
  return w;
}

export function createLab(build: (j: ShaftJoint) => Mechanism): LabDef {
  const D0 = DEFAULT_CONFIG;
  const v = (power: number, rpm: number, d: number, a: number) => ({ power, rpm, d, a });
  return {
    title: L('Лаборатория: валът', 'Lab: the shaft'),
    intro: L(
      'Задай задвижването (мощност и обороти), диаметъра на седлото под колелото и къде стои колелото между лагерите. Валът се построява наново, а проверките отдолу показват якостта, провисването под колелото, наклона в лагерите и шпонките.',
      'Set the drive (power and speed), the diameter of the seat under the gear and where the gear sits between the bearings. The shaft is built again, and the checks below show the strength, the sag under the gear, the slope in the bearings and the keys.',
    ),
    params: [
      { id: 'power', label: L('Мощност P', 'Power P'), kind: 'range', min: 1, max: 22, step: 0.5, default: D0.power, format: (x) => `${nb(x, 1)} kW` },
      {
        id: 'rpm',
        label: L('Обороти n', 'Speed n'),
        kind: 'choice',
        options: RPMS,
        default: D0.rpm,
        format: (x) => `${x} min⁻¹`,
        hint: L('Същата мощност при по-малко обороти дава по-голям момент', 'The same power at a lower speed gives a larger torque'),
      },
      {
        id: 'd',
        label: L('Седло под колелото d', 'Seat under the gear d'),
        kind: 'choice',
        options: SEAT_DIAMETERS,
        default: D0.d,
        format: (x) => `ø${x} mm`,
        hint: L('Колелото се надява отдясно, през лагерната шийка ø35', 'The gear goes on from the right, over the ø35 bearing seat'),
      },
      {
        id: 'a',
        label: L('Колелото от лагер A, a', 'Gear from bearing A, a'),
        kind: 'choice',
        options: GEAR_POSITIONS,
        default: D0.a,
        format: (x) => `${x} mm`,
        hint: L(`Лагерите са на ${SPAN} mm един от друг`, `The bearings are ${SPAN} mm apart`),
      },
    ],
    presets: [
      { label: L('Моделът: 7,5 kW, ø40', 'The model: 7.5 kW, ø40'), values: v(D0.power, D0.rpm, D0.d, D0.a) },
      { label: L('9 kW: краят е на границата', '9 kW: the end at its limit'), values: v(9, D0.rpm, D0.d, D0.a) },
      { label: L('Двойна мощност 15 kW', 'Double power 15 kW'), values: v(15, D0.rpm, D0.d, D0.a) },
      { label: L('15 kW, но при 1440 min⁻¹', '15 kW, but at 1440 min⁻¹'), values: v(15, 1440, D0.d, D0.a) },
      { label: L('Колелото по средата', 'The gear in the middle'), values: v(D0.power, D0.rpm, D0.d, 60) },
      { label: L('Тънко седло ø35, колело до лагер A', 'Thin ø35 seat, gear by bearing A'), values: v(D0.power, D0.rpm, 35, 30) },
    ],
    evaluate(x) {
      const d = SEAT_DIAMETERS.includes(x.d) ? x.d : D0.d;
      const a = GEAR_POSITIONS.includes(x.a) ? x.a : D0.a;
      const j = analyse({ power: x.power, rpm: x.rpm, d, a });
      const values = [
        { label: L('Момент T = 9549·P / n', 'Torque T = 9549·P / n'), value: `${nb(j.T, 1)} N·m` },
        { label: L('Сили на зъбите Ft / Fr', 'Tooth forces Ft / Fr'), value: `${nb(j.Ft / 1000, 2)} / ${nb(j.Fr / 1000, 2)} kN` },
        { label: L('Реакции R_A / R_B', 'Reactions R_A / R_B'), value: `${nb(j.RA / 1000, 2)} / ${nb(j.RB / 1000, 2)} kN` },
        { label: L('Огъващ момент M = F·a·b / L', 'Bending moment M = F·a·b / L'), value: `${nb(j.Mmax, 1)} N·m` },
        { label: L('Огъване / усукване при колелото', 'Bending / torsion at the gear'), value: `${nb(j.sigmaB, 1)} / ${nb(j.tau, 1)} MPa` },
        { label: L('Еквивалентно σv = √(σ² + 3τ²)', 'Equivalent σv = √(σ² + 3τ²)'), value: `${nb(j.sigmaV, 1)} MPa` },
        { label: L('Сигурност S = σ_доп / σv', 'Safety S = σ_allow / σv'), value: nb(j.safety, 2) },
        { label: L('Нужен диаметър по якост', 'Diameter needed for strength'), value: `ø${nb(j.dMin, 1)} mm` },
        { label: L('Провисване под колелото / допустимо', 'Sag under the gear / allowed'), value: `${nb(j.y * 1000, 1)} / ${nb(j.yAllow * 1000, 0)} µm` },
        { label: L('Наклон в лагерите θA / θB', 'Slope in the bearings θA / θB'), value: `${nb(j.slopes.A * 1000, 3)} / ${nb(j.slopes.B * 1000, 3)} mrad` },
        { label: L('Краят ø30: усукване τ', 'The ø30 end: torsion τ'), value: `${nb(j.tauEnd, 1)} MPa` },
        { label: L('Шпонки: колело / съединител', 'Keys: gear / coupling'), value: `${nb(j.gearKeyP, 1)} / ${nb(j.couplingKeyP, 1)} MPa` },
        { label: L('Критични обороти', 'Critical speed'), value: `${nb(j.nCrit, 0)} min⁻¹` },
      ];
      return { values, warnings: checksOf(j), mechanism: build(j) };
    },
  };
}
