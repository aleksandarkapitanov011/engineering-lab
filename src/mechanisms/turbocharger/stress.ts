/**
 * Stress view of the turbocharger: analytical fields painted on the two wheels and the shaft (rotating discs and blades
 * that hang on them, see strength.ts – not a finite element solution).
 *
 * The scene gives the points in the frame of the turning body: its z runs towards the back, so the height along the
 * shaft is −z; everything here is the same all round the shaft.
 */
import type { LabWarning, LText, StressDef, StressPlot, StrengthCheck } from '../../core/types';
import { vonMisesBendingTorsion } from '../../core/engineering';
import { spinningDiscGrowth } from '../../core/engineering/discs';
import { linePlot } from '../common/panelPlot';
import { analyse, COMP, ENGINE, LIMIT, SHAFT, type Turbo } from './params';
import { ALLOW, ALU, bladeRoot, clamped, COLD, hubRadius, HOT, NICKEL, NUT, peakStress, STEEL, wheelField } from './strength';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');
export const COLORS = { cold: '#3fb6ff', hot: '#ff9a3c', limit: '#ff5a3c' };
/** Notch at the shoulder of the neck in torsion and tension (assumed). */
const KT = 1.5;

/** Equivalent stress on the bare shaft at height z: the torque between the wheels, in the neck also the pull of the nut. */
export function shaftStress(T: number, z: number, r: number): number {
  const neck = z > SHAFT.step - 0.5;
  const R = (neck ? SHAFT.neck : z < SHAFT.seal1 ? SHAFT.sealD : SHAFT.d) / 2;
  const k = 1 + (KT - 1) * Math.exp(-(((z - SHAFT.step) / 1.2) ** 2));
  const tau = ((2000 * T) / (Math.PI * R ** 3)) * Math.min(1, r / R);
  // (the thread carries the pull on a smaller section: `clamped` gives the stress there)
  const { F, sigma } = clamped(NUT.T);
  if (z > SHAFT.thread) return sigma;
  return k * vonMisesBendingTorsion(neck ? F / (Math.PI * R * R) : 0, tau);
}

function alongRadius(rpm: number): StressPlot {
  const [cold, hot] = [wheelField(COLD, rpm), wheelField(HOT, rpm)];
  const [zc, zh] = [COLD.w.back - 1, HOT.w.back - 1.2];
  const top = 1.15 * Math.max(ALLOW.turbine, cold(COLD.bore, zc), hot(0, zh));
  return linePlot({
    label: L('По радиуса на колелата', 'Along the radius of the wheels'),
    x: { min: 0, max: 30, ticks: [0, 5, 10, 15, 20, 25, 30], name: L('радиус, mm', 'radius, mm') },
    y: { max: top, ticks: [0, 100, 200, 300, 400].filter((v) => v < top), name: L('σ, MPa', 'σ, MPa') },
    curves: [
      { f: (r) => cold(r, zc), from: COLD.bore, to: hubRadius(COLD, zc), color: COLORS.cold, name: L('компресор (отвор ø5,5)', 'compressor (bore ø5.5)') },
      { f: (r) => hot(r, zh), from: 0, to: hubRadius(HOT, zh), color: COLORS.hot, name: L('турбина (без отвор)', 'turbine (no bore)') },
    ],
    levels: [
      { y: ALLOW.compressor, color: COLORS.cold, text: L(`допустимо ${nb(ALLOW.compressor)}`, `allowed ${ALLOW.compressor.toFixed(0)}`) },
      { y: ALLOW.turbine, color: COLORS.hot, text: L(`допустимо ${nb(ALLOW.turbine)}`, `allowed ${ALLOW.turbine.toFixed(0)}`) },
    ],
  });
}

function againstSpeed(rpm: number): StressPlot {
  const top = 420;
  return linePlot({
    label: L('Срещу оборотите', 'Against the speed'),
    x: { min: 0, max: 180, ticks: [0, 30, 60, 90, 120, 150, 180], name: L('хиляди min⁻¹', 'thousand min⁻¹') },
    y: { max: top, ticks: [0, 100, 200, 300, 400], name: L('σ, MPa', 'σ, MPa') },
    curves: [
      { f: (n) => peakStress(COLD, 1000 * n), color: COLORS.cold, name: L('компресорно колело', 'compressor wheel') },
      { f: (n) => bladeRoot(HOT, 1000 * n), color: COLORS.hot, name: L('турбинни лопатки', 'turbine blades') },
    ],
    uprights: [{ x: LIMIT.rpm / 1000, color: COLORS.limit, text: L('граница', 'limit') }],
    dots: [
      { x: rpm / 1000, y: peakStress(COLD, rpm), color: COLORS.cold },
      { x: rpm / 1000, y: bladeRoot(HOT, rpm), color: COLORS.hot },
    ],
  });
}

export function createStress(base: Turbo): StressDef {
  return {
    title: L('Напрежения във въртящите се части', 'Stresses in the turning parts'),
    intro: L(
      'Колелата се опъват от собствената си тежест: всяко парче метал иска да излети навън и дърпа останалото. Най-тежко е при отвора на компресорното колело и в основата на турбинните лопатки. Валът между тях почти почива.',
      'The wheels are stretched by their own mass: every piece of metal wants to fly outwards and pulls on the rest. The worst places are the bore of the compressor wheel and the feet of the turbine blades. The shaft between them hardly works.',
    ),
    plotsTitle: L('Напрежение по радиуса и с оборотите', 'Stress along the radius and with the speed'),
    note: L(
      'Аналитичен модел, не крайни елементи: въртящи се дискове, на които висят лопатките. Цветът на всяко колело е спрямо собствената му допустима стойност. Топлинните напрежения в турбинното колело не са сметнати. Когато оборотите се удвоят, напрежението става четири пъти по-голямо.',
      'An analytical model, not finite elements: spinning discs with the blades hanging on them. The colour of each wheel is against its own allowed value. The thermal stresses in the turbine wheel are not worked out. Twice the speed gives four times the stress.',
    ),
    params: [
      { id: 'engineRpm', label: L('Обороти на двигателя', 'Engine speed'), kind: 'range', min: ENGINE.idle, max: ENGINE.maxRpm, step: 100, default: base.cfg.engineRpm, format: (v) => `${nb(v)} min⁻¹` },
      { id: 'gateBar', label: L('Клапанът отваря при', 'Wastegate opens at'), kind: 'range', min: 0.4, max: 2, step: 0.1, default: base.cfg.gateBar, format: (v) => `${nb(v, 1)} bar` },
    ],
    evaluate(v) {
      const b = analyse({ ...base.cfg, engineRpm: v.engineRpm ?? base.cfg.engineRpm, gateBar: v.gateBar ?? base.cfg.gateBar });
      const [cold, hot] = [wheelField(COLD, b.rpm), wheelField(HOT, b.rpm)];
      const bore = peakStress(COLD, b.rpm);
      const feet = bladeRoot(HOT, b.rpm);
      const middle = peakStress(HOT, b.rpm);
      const neck = Math.max(shaftStress(b.T, SHAFT.step, SHAFT.neck / 2), clamped(NUT.T).sigma);
      const check = (label: LText, formula: string, stress: number, limit: number, note?: LText): StrengthCheck => ({ label, formula, stress, limit, unit: 'MPa', safety: limit / Math.max(stress, 1e-6), required: 1, note });
      const checks = [
        check(L('Компресорно колело при отвора', 'Compressor wheel at the bore'), 'σ = 0,6 · 0,825 · ρ · U²', bore, ALLOW.compressor, L(`алуминий: ${ALU.Re} MPa с запас 1,5`, `aluminium: ${ALU.Re} MPa with a margin of 1.5`)),
        check(L('Турбинни лопатки в основата', 'Turbine blades at the foot'), 'σ = ρ · ω² · ∫t·r·dr / t', feet, ALLOW.turbine, L(`никелова сплав при 750 °C: ${NICKEL.Re} MPa с запас 2, защото и пълзи`, `nickel alloy at 750 °C: ${NICKEL.Re} MPa with a margin of 2, as it also creeps`)),
        check(L('Турбинно колело в средата', 'Turbine wheel in the middle'), 'σ = 0,6 · 0,4125 · ρ · U²', middle, ALLOW.turbine),
        check(L('Шийка и резба на вала', 'Neck and thread of the shaft'), 'σv = √(σ² + 3·τ²)', neck, STEEL.Re / 1.5, L('най-вече от гайката, не от мощността', 'mostly from the nut, not from the power')),
      ];
      const warnings: LabWarning[] = checks.filter((c) => c.safety < 1).map((c) => ({ level: 'error', text: L(`${c.label.bg}: ${nb(c.stress)} MPa при допустими ${nb(c.limit)}. Оборотите трябва да паднат.`, `${c.label.en}: ${c.stress.toFixed(0)} MPa, and ${c.limit.toFixed(0)} is allowed. The speed must come down.`) }));
      if (!warnings.length) warnings.push({ level: 'ok', text: L(`Всичко е под допустимото. Отворът удвоява напрежението: без него компресорното колело щеше да има ${nb(bore / 2)} MPa вместо ${nb(bore)}.`, `Everything is below what is allowed. The bore doubles the stress: without it the compressor wheel would have ${(bore / 2).toFixed(0)} MPa instead of ${bore.toFixed(0)}.`) });
      const grow = (0.6 * 1000) * spinningDiscGrowth(ALU.rho, b.rpm, COLD.bore, COLD.w.r2, 70000, ALU.nu);
      return {
        fields: [
          { partId: 'compressorWheel', allowable: ALLOW.compressor, stress: ([x, y, z]) => cold(Math.hypot(x, y), -z) },
          {
            partId: 'shaft', allowable: ALLOW.turbine,
            stress: ([x, y, z]) => (-z > SHAFT.seal0 ? shaftStress(b.T, -z, Math.hypot(x, y)) : hot(Math.hypot(x, y), -z)),
          },
        ],
        checks,
        plots: [alongRadius(b.rpm), againstSpeed(b.rpm)],
        values: [
          { label: L('Обороти на вала', 'Shaft speed'), value: `${Math.round(b.rpm / 1000)} 000 min⁻¹` },
          { label: L('Ръб на компресорното колело', 'Rim of the compressor wheel'), value: `${nb(b.tip)} m/s` },
          { label: L('Колелото пораства от оборотите с', 'The speed makes the wheel grow by'), value: `${nb(grow)} µm` },
          { label: L('Хлабина до корпуса', 'Gap to the housing'), value: `${nb(1000 * COMP.gap)} µm` },
          { label: L('Момент във вала', 'Torque in the shaft'), value: `${nb(b.T, 2)} N·m` },
          { label: L('Гайката опъва вала с', 'The nut stretches the shaft with'), value: `${nb(clamped(NUT.T).F)} N` },
        ],
        warnings,
      };
    },
  };
}
