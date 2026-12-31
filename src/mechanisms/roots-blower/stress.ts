/**
 * Stress view of the supercharger: the input shaft bent by the belt and twisted by the torque, both rotors bent by the
 * air under them and pulled apart by their speed. Analytical (beams and discs), painted on the parts.
 *
 * The scene gives the points already turned with the body: y is up, z runs towards the back, so the height is −z.
 */
import type { LabWarning, LText, StressDef, StressPlot, StrengthCheck } from '../../core/types';
import { vonMisesBendingTorsion } from '../../core/engineering';
import { linePlot } from '../common/panelPlot';
import { analyse, DEFAULT_CONFIG, ENGINE, INPUT, type Blower } from './params';
import { ALU, inputMoment, inputRadius, inputStress, pinStress, rotorMoment, rotorStress, SHAFT_ALLOW, TOOTH, toothStress, Z } from './strength';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');
const TAU_PIN = 100;
const nice = (top: number): number[] => {
  const step = [1, 2, 5, 10, 20, 50, 100].find((s) => top / s <= 6) ?? 200;
  return Array.from({ length: Math.floor(top / step) + 1 }, (_, i) => i * step);
};

function shaftPlot(b: Blower): StressPlot {
  const top = 1.15 * Math.max(inputStress(b, Z.b).v, 1);
  return linePlot({
    label: L('Входящ вал', 'Input shaft'),
    x: { min: 170, max: 296, ticks: [180, 200, 220, 240, 260, 280], name: L('място по вала z, mm', 'place along the shaft z, mm') },
    y: { max: top, ticks: nice(top), name: L('σ, MPa', 'σ, MPa') },
    curves: [
      { f: (z) => inputStress(b, z).v, color: '#ffb020', name: L('общо σv', 'together σv') },
      { f: (z) => inputStress(b, z).sigma, color: '#3fb6ff', name: L('огъване от ремъка', 'bending by the belt'), dashed: true },
    ],
    uprights: [{ x: Z.a, color: '#3ddc84', text: L('лагер', 'bearing') }, { x: Z.b, color: '#3ddc84', text: L('лагер', 'bearing') }],
  });
}

function rotorPlot(b: Blower): StressPlot {
  const zs = Array.from({ length: 60 }, (_, i) => -120 + 4 * i);
  const top = 1.15 * Math.max(1, ...zs.map((z) => Math.max(rotorMoment(b, z, true), rotorMoment(b, z, false))));
  return linePlot({
    label: L('Ротори', 'Rotors'),
    x: { min: -120, max: 140, ticks: [-100, -50, 0, 50, 100], name: L('място по ротора z, mm', 'place along the rotor z, mm') },
    y: { max: top, ticks: nice(top), name: L('огъващ момент, N·m', 'bending moment, N·m') },
    curves: [
      { f: (z) => rotorMoment(b, z, false), color: '#3fb6ff', name: L('водещ', 'drive') },
      { f: (z) => rotorMoment(b, z, true), color: '#ffb020', name: L('водим', 'driven') },
    ],
  });
}

export function createStress(base: Blower): StressDef {
  return {
    title: L('Напрежения във валовете и роторите', 'Stresses in the shafts and the rotors'),
    intro: L(
      'Ремъкът дърпа шайбата надолу и огъва входящия вал зад нея. Въздухът бута роторите нагоре и ги огъва като греда. Превключи на „абсолютно“, за да видиш къде е най-тежко: спрямо допустимото всичко е почти синьо.',
      'The belt pulls the pulley down and bends the input shaft behind it. The air pushes the rotors up and bends them like a beam. Switch to the absolute scale to see the worst places: against what is allowed nearly everything is blue.',
    ),
    plotsTitle: L('По дължината на валовете', 'Along the shafts'),
    note: L(
      'Аналитичен модел (греди и дискове), не крайни елементи. Валовете са толкова дебели заради лагерите и хлабината: ротор, който се огъне с 0,2 mm, вече трие. Якостта остава в излишък.',
      'An analytical model (beams and discs), not finite elements. The shafts are this thick because of the bearings and the gap: a rotor that bends by 0.2 mm already rubs. Strength is left over.',
    ),
    params: [
      { id: 'engineRpm', label: L('Обороти на двигателя', 'Engine speed'), kind: 'range', min: 1500, max: ENGINE.maxRpm, step: 100, default: base.cfg.engineRpm, format: (v) => `${nb(v)} min⁻¹` },
      { id: 'beltPull', label: L('Опън на ремъка', 'Tension of the belt'), kind: 'range', min: 1.2, max: 3, step: 0.1, default: DEFAULT_CONFIG.beltPull, format: (v) => `× ${nb(v, 1)}` },
    ],
    evaluate(v) {
      const b = analyse({ ...base.cfg, engineRpm: v.engineRpm ?? base.cfg.engineRpm, beltPull: v.beltPull ?? base.cfg.beltPull });
      const at = inputStress(b, Z.b);
      const step = inputStress(b, Z.step + 0.01);
      const lobes = rotorStress(b, 14, 0, 30, true);
      const tooth = toothStress(b.Ft);
      const pin = pinStress(b.T);
      const check = (label: LText, formula: string, stress: number, limit: number, note?: LText): StrengthCheck => ({ label, formula, stress, limit, unit: 'MPa', safety: limit / Math.max(stress, 1e-6), required: 1, note });
      const checks = [
        check(L('Входящ вал при предния лагер', 'Input shaft at the front bearing'), 'σv = √(σ² + 3·τ²)', at.v, SHAFT_ALLOW, L('допустимото вече брои стъпалото и умората', 'the allowed value already counts the shoulder and fatigue')),
        check(L('Входящ вал при стъпалото зад шайбата', 'Input shaft at the shoulder behind the pulley'), 'σv = √(σ² + 3·τ²)', step.v, SHAFT_ALLOW),
        check(L('Ротор в средата', 'Rotor in the middle'), 'σ = M / W + σ(ω)', lobes, ALU.allow, L('огъване от въздуха и разпъване от оборотите', 'bending by the air and stretching by the speed')),
        check(L('Зъб на синхронизиращо колело', 'Tooth of a timing gear'), 'σF = Ft / (b·m) · YF·YS', tooth, TOOTH.allow),
        check(L('Щифтове, срязване', 'Pins, shear'), 'τ = T / (3·r·π·d²/4)', pin, TAU_PIN),
      ];
      const warnings: LabWarning[] = checks.filter((c) => c.safety < 1).map((c) => ({ level: 'error', text: L(`${c.label.bg}: ${nb(c.stress)} MPa при допустими ${nb(c.limit)}.`, `${c.label.en}: ${c.stress.toFixed(0)} MPa, and ${c.limit.toFixed(0)} is allowed.`) }));
      if (!warnings.length) warnings.push({ level: 'ok', text: L(`Най-тежко е на входящия вал при предния лагер: ${nb(at.v)} MPa от ${nb(SHAFT_ALLOW)}. Тук шайбата виси пред лагера и ремъкът я дърпа като лост.`, `The worst place is the input shaft at the front bearing: ${at.v.toFixed(0)} MPa of ${SHAFT_ALLOW.toFixed(0)}. Here the pulley hangs in front of the bearing and the belt pulls on it like a lever.`) });
      const rotor = (partId: string, driven: boolean) => ({ partId, allowable: ALU.allow, stress: ([x, y, z]: [number, number, number]): number => rotorStress(b, Math.hypot(x, y), -z, y, driven) });
      return {
        fields: [
          {
            partId: 'inputShaft', allowable: SHAFT_ALLOW,
            stress([x, y, z]) {
              const r = Math.hypot(x, y);
              // (the pins stand off the axis behind the flange)
              if (-z < INPUT.flange0) return pin;
              const s = inputStress(b, -z);
              const R = inputRadius(-z);
              return vonMisesBendingTorsion((s.sigma * Math.abs(y)) / R, s.tau * Math.min(1, r / R));
            },
          },
          rotor('rotorDrive', false),
          rotor('rotorDriven', true),
        ],
        checks,
        plots: [shaftPlot(b), rotorPlot(b)],
        values: [
          { label: L('Опън на ремъка върху вала', 'Pull of the belt on the shaft'), value: `${nb(b.Fbelt)} N` },
          { label: L('Огъващ момент при лагера', 'Bending moment at the bearing'), value: `${nb(inputMoment(b.Fbelt, Z.b), 1)} N·m` },
          { label: L('Момент на шайбата', 'Torque at the pulley'), value: `${nb(b.T, 1)} N·m` },
          { label: L('Въздухът бута ротор с', 'The air pushes a rotor with'), value: `${nb(b.Fp)} N` },
          { label: L('Сила между зъбите', 'Force between the teeth'), value: `${nb(b.Ft)} N` },
        ],
        warnings,
      };
    },
  };
}
