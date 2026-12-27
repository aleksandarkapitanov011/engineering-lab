/**
 * Forces in the supercharger: the pressure under the rotors lifts them, the belt turns and pulls the pulley, the timing
 * gears hand half of the torque on to the driven rotor, and the bearings carry it all. The belt is taken to pull
 * straight down, towards the crankshaft. World frame as in params.ts; the arrows are drawn on the model at rest.
 */
import type { ForceArrow, ForcesDef, LabWarning, LText, StrengthCheck } from '../../core/types';
import { requiredDynamicRating } from '../../core/engineering';
import { analyse, BRG_FRONT, BRG_REAR, CASE, DEFAULT_CONFIG, ENGINE, GEAR, INPUT, LIMIT, PULLEY, pulleyPd, SNOUT, X_DRIVE, type Blower } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');

export const COLORS = { pressure: '#ff5a3c', belt: '#3fb6ff', gear: '#ffb020', bearing: '#3ddc84' };
/** Allowed shear stress in a dowel pin of hardened steel, MPa (assumed, with a wide margin for shocks). */
const TAU_PIN = 100;

export function createForces(base: Blower): ForcesDef {
  const mid = (z0: number, w: number): number => z0 + w / 2;
  const zp = mid(PULLEY.z0, PULLEY.w);
  const zg = mid(GEAR.z0, GEAR.b);
  return {
    title: L('Сили в компресора', 'Forces in the supercharger'),
    intro: L(
      'Под роторите има налягане, над тях – не. Затова въздухът ги бута нагоре с повече от килонютон, а лагерите ги държат. Ремъкът върти шайбата и я дърпа надолу; зъбните колела предават половината момент на втория ротор.',
      'There is pressure below the rotors and none above. So the air pushes them up with more than a kilonewton, and the bearings hold them. The belt turns the pulley and pulls it down; the gears hand half of the torque on to the second rotor.',
    ),
    legend: [
      { color: COLORS.pressure, label: L('Налягането върху роторите', 'Pressure on the rotors') },
      { color: COLORS.belt, label: L('Ремъкът', 'The belt') },
      { color: COLORS.gear, label: L('Между зъбните колела', 'Between the gears') },
      { color: COLORS.bearing, label: L('Лагерите държат', 'The bearings hold') },
    ],
    groups: [
      { id: 'pressure', label: L('Налягането', 'The pressure'), focus: ['rotorDrive', 'rotorDriven'], view: { target: [0, -15, 20], dir: [0.5, 0.15, 1], radius: 150 } },
      { id: 'belt', label: L('Ремъкът', 'The belt'), focus: ['pulley', 'inputShaft', 'bearingSnout1', 'bearingSnout2', 'spacer'], view: { target: [X_DRIVE, -10, 240], dir: [1, 0.25, 0.7], radius: 110 } },
      { id: 'gears', label: L('Колелата', 'The gears'), focus: ['gearDrive', 'gearDriven'], view: { target: [0, 0, zg], dir: [0.15, 0.2, 1], radius: 110 } },
      { id: 'bearings', label: L('Водимият ротор', 'The driven rotor'), focus: ['rotorDriven', 'bearingFrontDriven', 'bearingRearDriven', 'gearDriven'], view: { target: [-X_DRIVE, 0, 5], dir: [-1, 0.2, 0.35], radius: 150 } },
      { id: 'all', label: L('Всички', 'All') },
    ],
    params: [
      { id: 'engineRpm', label: L('Обороти на двигателя', 'Engine speed'), kind: 'range', min: 1500, max: ENGINE.maxRpm, step: 100, default: base.cfg.engineRpm, format: (v) => `${nb(v)} min⁻¹` },
      { id: 'beltPull', label: L('Опън на ремъка', 'Tension of the belt'), kind: 'range', min: 1.2, max: 3, step: 0.1, default: DEFAULT_CONFIG.beltPull, format: (v) => `× ${nb(v, 1)}`, hint: L('Колко пъти силата върху вала е по-голяма от въртящата', 'How many times the force on the shaft exceeds the turning one') },
    ],
    evaluate(v) {
      const b = analyse({ ...base.cfg, engineRpm: v.engineRpm, beltPull: v.beltPull });
      const rating = (label: LText, P: number, C: number, life: number): StrengthCheck => {
        const need = requiredDynamicRating(Math.max(P, 1), LIMIT.lifeH, 'ball', b.n);
        return { label, formula: `C ≥ P·(60·n·${LIMIT.lifeH} / 10⁶)^⅓`, stress: need, limit: C, unit: 'N', safety: C / need, required: 1, note: L(`P = ${nb(P)} N, живот ${nb(life)} h`, `P = ${P.toFixed(0)} N, life ${life.toFixed(0)} h`) };
      };
      const Fpin = (1000 * b.T) / INPUT.pinR / INPUT.pins;
      const tau = Fpin / ((Math.PI * INPUT.pinD ** 2) / 4);
      const checks = [
        rating(L('Лагер зад шайбата 6205', 'Bearing behind the pulley 6205'), b.load.snoutB, BRG_FRONT.C, b.life.snoutB),
        rating(L('Преден лагер на водимия ротор 6205', 'Front bearing of the driven rotor 6205'), b.load.front, BRG_FRONT.C, b.life.front),
        rating(L('Заден лагер на водимия ротор 6204', 'Rear bearing of the driven rotor 6204'), b.load.rear, BRG_REAR.C, b.life.rear),
        { label: L('Щифтове на входящия вал, срязване', 'Pins of the input shaft, shear'), formula: 'τ = T / (3·r·π·d²/4)', stress: tau, limit: TAU_PIN, unit: 'MPa', safety: TAU_PIN / Math.max(tau, 1e-9), required: 1 },
      ];
      const warnings: LabWarning[] = checks
        .filter((c) => c.safety < c.required)
        .map((c) => ({ level: 'error', text: L(`${c.label.bg}: нужни са ${nb(c.stress)} N, лагерът има ${nb(c.limit)} N. Няма да изкара ${LIMIT.lifeH} часа.`, `${c.label.en}: ${c.stress.toFixed(0)} N is needed, the bearing has ${c.limit.toFixed(0)} N. It will not last ${LIMIT.lifeH} hours.`) }));
      if (!warnings.length) warnings.push({ level: 'ok', text: L('Всички проверки минават. Най-натоварен е лагерът зад шайбата: тя виси пред него и ремъкът я дърпа като лост.', 'Every check passes. The busiest bearing is the one behind the pulley: it hangs in front of it and the belt pulls on it like a lever.') });
      const s = X_DRIVE;
      const arrows: ForceArrow[] = [
        ...[s, -s].flatMap((x) => [-65, 0, 65].map((z): ForceArrow => ({ at: [x, -CASE.bore, z], dir: [0, 1, 0], magnitude: b.Fp / 3, label: z === 0 ? `Fp = ${nb(b.Fp)} N` : '', color: COLORS.pressure, mode: 'to', labelAt: 0, group: 'pressure' }))),
        { at: [s, pulleyPd(b.cfg.pulleyZ) / 2, zp], dir: [1, 0, 0], magnitude: b.Fu, label: `Fu = ${nb(b.Fu)} N`, color: COLORS.belt, group: 'belt' },
        { at: [s, -pulleyPd(b.cfg.pulleyZ) / 2, zp], dir: [0, -1, 0], magnitude: b.Fbelt, label: `F = ${nb(b.Fbelt)} N`, color: COLORS.belt, group: 'belt' },
        { at: [s, -BRG_FRONT.D / 2, mid(SNOUT.brgB, BRG_FRONT.B)], dir: [0, 1, 0], magnitude: b.load.snoutB, label: `${nb(b.load.snoutB)} N`, color: COLORS.bearing, mode: 'to', labelAt: 0, group: 'belt' },
        { at: [s, BRG_FRONT.D / 2, mid(SNOUT.brgA, BRG_FRONT.B)], dir: [0, -1, 0], magnitude: b.load.snoutA, label: `${nb(b.load.snoutA)} N`, color: COLORS.bearing, mode: 'to', labelAt: 0, group: 'belt' },
        { at: [-1.5, 0, zg + GEAR.b / 2], dir: [0, 1, 0], magnitude: b.Ft, label: `Ft = ${nb(b.Ft)} N`, color: COLORS.gear, group: 'gears' },
        { at: [1.5, 0, zg + GEAR.b / 2], dir: [0, -1, 0], magnitude: b.Ft, label: '', color: COLORS.gear, group: 'gears' },
        { at: [-3, 0, zg + GEAR.b / 2], dir: [-1, 0, 0], magnitude: b.Fr, label: `Fr = ${nb(b.Fr)} N`, color: COLORS.gear, group: 'gears' },
        { at: [3, 0, zg + GEAR.b / 2], dir: [1, 0, 0], magnitude: b.Fr, label: '', color: COLORS.gear, group: 'gears' },
        { at: [-s, -CASE.bore, 0], dir: [0, 1, 0], magnitude: b.Fp, label: `Fp = ${nb(b.Fp)} N`, color: COLORS.pressure, mode: 'to', labelAt: 0, group: 'bearings' },
        { at: [-s, BRG_FRONT.D / 2, mid(BRG_FRONT.z0, BRG_FRONT.B)], dir: [0, -1, 0], magnitude: b.load.front, label: `${nb(b.load.front)} N`, color: COLORS.bearing, mode: 'to', labelAt: 0, group: 'bearings' },
        { at: [-s, BRG_REAR.D / 2, mid(BRG_REAR.z0, BRG_REAR.B)], dir: [0, -1, 0], magnitude: b.load.rear, label: `${nb(b.load.rear)} N`, color: COLORS.bearing, mode: 'to', labelAt: 0, group: 'bearings' },
      ];
      return {
        values: [
          { label: L('Свръхналягане', 'Boost'), value: `${nb(b.boostBar, 2)} bar` },
          { label: L('Сила върху ротор Fp = Δp·D·L', 'Force on a rotor Fp = Δp·D·L'), value: `${nb(b.Fp)} N` },
          { label: L('Момент на шайбата', 'Torque at the pulley'), value: `${nb(b.T, 1)} N·m` },
          { label: L('Въртяща сила на ремъка', 'Turning force of the belt'), value: `${nb(b.Fu)} N` },
          { label: L('Опън върху вала', 'Pull on the shaft'), value: `${nb(b.Fbelt)} N` },
          { label: L('Сила между зъбите', 'Force between the teeth'), value: `${nb(b.Ft)} N` },
        ],
        checks,
        arrows: arrows.filter((a) => a.magnitude > 0.5),
        warnings,
      };
    },
    arrowScale: 2.2,
    still: true,
  };
}
