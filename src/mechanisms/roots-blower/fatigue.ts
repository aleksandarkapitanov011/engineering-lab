/**
 * Fatigue of the supercharger. The bearings tire: their life falls with the cube of the load, and the load of the one
 * behind the pulley is the belt's tension – a garage setting. The input shaft turns through the still pull of the belt,
 * so its shoulder is bent to and fro once a turn, but far below its endurance limit.
 */
import { reliabilityFactor } from '../../core/engineering';
import type { LabWarning, LText, StudyDef, StudyMark } from '../../core/types';
import { lt } from '../../i18n';
import { linePlot } from '../common/panelPlot';
import { cyclesText, FAILURE_COLORS, NEAR_COLOR, SAFE_COLOR, wohlerPlot } from '../common/study';
import { analyse, BRG_FRONT, BRG_REAR, DEFAULT_CONFIG, ENGINE, LIMIT, type Blower } from './params';
import { D_STEP, inputStress, SIGMA_D, STEEL, Z } from './strength';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');
const hours = (h: number): string => (h >= 1e5 ? '> 100 000 h' : `${nb(Math.round(h / 10) * 10)} h`);
const [ND, K] = [1e6, 5];

export function fatigueOf(base: Blower, engineRpm: number, beltPull: number, R: number) {
  const b = analyse({ ...base.cfg, engineRpm, beltPull });
  const a1 = reliabilityFactor(R);
  const bearing = (id: string, name: LText, P: number, C: number, life: number) => {
    const h = a1 * life;
    // The load that would just last the target.
    return { id, name, P, C, h, allowed: P * Math.cbrt(h / LIMIT.lifeH), S: Math.cbrt(h / LIMIT.lifeH) };
  };
  const bearings = [
    bearing('bearingSnout2', L('Лагер зад шайбата 6205', 'Bearing behind the pulley 6205'), b.load.snoutB, BRG_FRONT.C, b.life.snoutB),
    bearing('bearingFrontDriven', L('Преден лагер на водимия ротор 6205', 'Front bearing of the driven rotor 6205'), b.load.front, BRG_FRONT.C, b.life.front),
    bearing('bearingRearDriven', L('Заден лагер на водимия ротор 6204', 'Rear bearing of the driven rotor 6204'), b.load.rear, BRG_REAR.C, b.life.rear),
  ];
  const { sigma } = inputStress(b, Z.step + 0.01);
  return { b, a1, bearings, sigma, S: SIGMA_D / Math.max(sigma, 1e-9), worst: bearings.reduce((x, y) => (y.S < x.S ? y : x)) };
}

export function createFatigue(base: Blower): StudyDef {
  const v0 = { engineRpm: base.cfg.engineRpm, beltPull: DEFAULT_CONFIG.beltPull, R: 90 };
  return {
    title: L('Умора на лагерите и вала', 'Fatigue of the bearings and the shaft'),
    intro: L(
      'Всяка сачма, която мине, натиска пътеката и след милиони минавания тя се рони. Най-бързо остарява лагерът зад шайбата, защото носи опъна на ремъка. Два пъти по-силен опън значи осем пъти по-къс живот.',
      'Every ball that passes presses on the raceway, and after millions of passes it flakes. The bearing behind the pulley ages fastest, as it carries the tension of the belt. Twice the tension means an eighth of the life.',
    ),
    plotsTitle: L('Живот на лагера и крива на Wöhler на вала', 'Life of the bearing and the Wöhler curve of the shaft'),
    note: L(
      `Животът L10h е по ISO 281: 10 % от еднаквите лагери се ронят по-рано. Целта е ${LIMIT.lifeH} часа при постоянни обороти; на пътя моторът рядко е под пълно натоварване и лагерът изкарва повече.`,
      `The life L10h follows ISO 281: 10 % of identical bearings flake earlier. The target is ${LIMIT.lifeH} hours at a constant speed; on the road the engine is seldom fully loaded and the bearing lasts longer.`,
    ),
    view: { target: [15, 0, 130], dir: [1, 0.45, 0.8], radius: 165 },
    params: [
      { id: 'beltPull', label: L('Опън на ремъка', 'Tension of the belt'), kind: 'range', min: 1.2, max: 3, step: 0.1, default: v0.beltPull, format: (v) => `× ${nb(v, 1)}`, hint: L('Колко пъти силата върху вала е по-голяма от въртящата', 'How many times the force on the shaft exceeds the turning one') },
      { id: 'engineRpm', label: L('Обороти на двигателя', 'Engine speed'), kind: 'range', min: 1500, max: ENGINE.maxRpm, step: 100, default: v0.engineRpm, format: (v) => `${nb(v)} min⁻¹` },
      { id: 'R', label: L('Надеждност', 'Reliability'), kind: 'choice', options: [90, 95, 99], default: 90, format: (v) => `${v} %` },
    ],
    presets: [
      { label: L('Моделът', 'The model'), values: v0 },
      { label: L('Пренатегнат ремък', 'Belt too tight'), values: { ...v0, beltPull: 2.5 } },
      { label: L('99 % надеждност', '99 % reliability'), values: { ...v0, R: 99 } },
      { label: L('Спокойно каране', 'Easy driving'), values: { ...v0, engineRpm: 2500 } },
    ],
    evaluate(v) {
      const f = fatigueOf(base, v.engineRpm ?? v0.engineRpm, v.beltPull ?? v0.beltPull, v.R ?? 90);
      const warnings: LabWarning[] = f.bearings.filter((x) => x.S < 1).map((x) => ({
        level: 'error',
        text: L(`${x.name.bg}: ${hours(x.h)} вместо ${LIMIT.lifeH} h. Пътеката му ще се изрони по-рано.${x.id === 'bearingSnout2' ? ' Отпусни ремъка.' : ''}`, `${x.name.en}: ${hours(x.h)} instead of ${LIMIT.lifeH} h. Its raceway will flake earlier.${x.id === 'bearingSnout2' ? ' Slacken the belt.' : ''}`),
      }));
      if (!warnings.length) warnings.push({ level: 'ok', text: L(`Всички лагери минават ${LIMIT.lifeH} часа. Първи ще остарее „${f.worst.name.bg}“: ${hours(f.worst.h)}. Валът не се уморява: има запас ${nb(f.S)} пъти.`, `Every bearing passes ${LIMIT.lifeH} hours. The first to age is “${f.worst.name.en}”: ${hours(f.worst.h)}. The shaft does not tire: its margin is ${f.S.toFixed(0)}.`) });
      const colour = (S: number): string => (S < 1 ? FAILURE_COLORS.fracture : S < 1.1 ? NEAR_COLOR : SAFE_COLOR);
      const marks: StudyMark[] = [...f.bearings.map((x) => ({ partId: x.id, color: colour(x.S) })), { partId: 'inputShaft', color: SAFE_COLOR }];
      const lifeAt = (p: number): number => fatigueOf(base, f.b.cfg.engineRpm, p, v.R ?? 90).bearings[0].h / 1000;
      const top = Math.max(1.3 * lifeAt(v.beltPull ?? v0.beltPull), 12);
      const step = [2, 5, 10, 20, 50, 100, 200, 500].find((s) => top / s <= 6) ?? 1000;
      return {
        warnings,
        checks: [
          ...f.bearings.map((x) => ({ label: x.name, formula: `P ≤ C / (60·n·${LIMIT.lifeH} / (a1·10⁶))^⅓`, stress: x.P, limit: x.allowed, unit: 'N', safety: x.S, required: 1, note: L(`a1 = ${nb(f.a1, 2)}; живот ${hours(x.h)}`, `a1 = ${f.a1.toFixed(2)}; life ${hours(x.h)}`) })),
          { label: L('Стъпалото на входящия вал', 'The shoulder of the input shaft'), formula: 'σa = M / W ≤ σD', stress: f.sigma, limit: SIGMA_D, unit: 'MPa', safety: f.S, required: 1.5 },
        ],
        values: [
          { label: L('Обороти на компресора', 'Speed of the supercharger'), value: `${nb(f.b.n)} min⁻¹` },
          { label: L('Опън върху вала', 'Pull on the shaft'), value: `${nb(f.b.Fbelt)} N` },
          { label: L('Товар на лагера зад шайбата', 'Load of the bearing behind the pulley'), value: `${nb(f.bearings[0].P)} N` },
          { label: L(`Живот при ${v.R ?? 90} %`, `Life at ${v.R ?? 90} %`), value: hours(f.bearings[0].h) },
          { label: L('Стъпалото: σa / σD', 'The shoulder: σa / σD'), value: `${nb(f.sigma)} / ${nb(SIGMA_D)} MPa` },
          { label: L('Огъвания на вала до счупване', 'Bendings of the shaft to fracture'), value: lt(cyclesText(Infinity)) },
        ],
        plots: [
          linePlot({
            label: L('Живот срещу опъна', 'Life against the tension'),
            x: { min: 1.2, max: 3, ticks: [1.2, 1.5, 2, 2.5, 3], decimals: 1, name: L('опън спрямо въртящата сила', 'tension against the turning force') },
            y: { max: top, ticks: Array.from({ length: Math.floor(top / step) + 1 }, (_, i) => i * step), name: L('хиляди часа', 'thousand hours') },
            curves: [{ f: lifeAt, color: '#3c9dff', name: L('лагер зад шайбата', 'bearing behind the pulley') }],
            levels: [{ y: LIMIT.lifeH / 1000, color: '#ff5a3c', text: L('цел', 'target') }],
            dots: [{ x: v.beltPull ?? v0.beltPull, y: f.bearings[0].h / 1000, color: colour(f.bearings[0].S) }],
          }),
          wohlerPlot(
            L('Стъпалото на вала: σa – N', 'The shoulder of the shaft: σa – N'),
            [
              { label: L('гладък образец', 'smooth specimen'), sigmaD: STEEL.sigmaBW, ND, k: K, sigmaMax: STEEL.Re, color: '#9aa6b2', dashed: true },
              { label: L(`стъпалото ø${BRG_FRONT.d}/ø${D_STEP}`, `the ø${BRG_FRONT.d}/ø${D_STEP} shoulder`), sigmaD: SIGMA_D, ND, k: K, sigmaMax: STEEL.Re, color: '#3c9dff' },
            ],
            [{ label: L('валът', 'the shaft'), sigmaA: f.sigma, color: SAFE_COLOR, curve: 1 }],
          ),
        ],
        marks,
      };
    },
  };
}
