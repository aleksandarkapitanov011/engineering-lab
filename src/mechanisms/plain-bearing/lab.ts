/**
 * Parameter lab of the plain bearing: the load, the speed, the oil, the clearance, the width of the shells, the air
 * round the housing and how well it carries the heat away. Every change finds the working temperature again – the
 * friction heat leaving through the housing – and from it the film, the friction and the margins to the limits of
 * the white metal. The 3D model keeps its ø80 × 60 shells: the texts and the readouts follow the numbers.
 */
import type { LabDef, LabWarning, LText, Mechanism } from '../../core/types';
import { lt } from '../../i18n';
import { ALPHA, AMBIENT, B, D, DEFAULT_CONFIG, LIMITS, LOAD, OIL, PSI, RPM, WHIRL_EPS, analyse, liningYield, type BearingConfig, type PlainBearing } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',').replace('-', '−');
const ne = (v: number, d = 0): string => v.toFixed(d).replace('-', '−');

/** ISO VG grades the lab offers. */
export const GRADES = [22, 32, 46, 68, 100];
/** Relative clearances, ‰: tight, the model (the mean of its fit), loose, very loose. */
export const PSIS = [0.8, PSI.mean * 1000, 1.6, 2.0, 3.0];
const PSI_NAME = (x: number): LText =>
  Math.abs(x - PSI.mean * 1000) < 1e-6
    ? L(`моделът, ${nb(x, 2)} ‰`, `the model, ${ne(x, 2)} ‰`)
    : L(`${nb(x, 1)} ‰`, `${ne(x, 1)} ‰`);
/** How the heat leaves the housing, W/(m²·K): a closed corner, still air (the model), the draught of the fan. */
export const ALPHAS = [8, ALPHA, 30];
const ALPHA_NAME: Record<number, LText> = {
  8: L('затворен ъгъл', 'a closed corner'),
  [ALPHA]: L('спокоен въздух', 'still air'),
  30: L('в струята на вентилатора', 'in the draught of the fan'),
};

const clamp = (v: number | undefined, lo: number, hi: number, d: number): number => Math.min(hi, Math.max(lo, v ?? d));

export function labConfig(x: Record<string, number>): BearingConfig {
  return {
    load: 1000 * clamp(x.load, 2, 30, LOAD / 1000),
    rpm: clamp(x.rpm, 100, 3000, RPM),
    vg: GRADES.includes(x.vg) ? x.vg : OIL.vg,
    psi: (PSIS.find((p) => Math.abs(p - x.psi) < 1e-6) ?? PSI.mean * 1000) / 1000,
    width: clamp(x.width, 30, 90, B),
    ambient: clamp(x.ambient, 10, 50, AMBIENT),
    alpha: ALPHAS.includes(x.alpha) ? x.alpha : ALPHA,
  };
}

export function checksOf(j: PlainBearing): LabWarning[] {
  const w: LabWarning[] = [];
  const P = j.point;
  const yieldT = liningYield(P.T);
  if (P.h0 < LIMITS.hLim)
    w.push({
      level: 'error',
      text: L(
        `Масленият слой е само ${nb(P.h0, 1)} µm – под ${LIMITS.hLim} µm, колкото е нужно, за да не се допрат неравностите на вала и бабита. Лагерът работи в смесено триене и се износва. Трябва по-гъсто масло, по-голяма скорост, по-широки вложки или по-малък товар.`,
        `The oil film is only ${ne(P.h0, 1)} µm – under the ${LIMITS.hLim} µm needed to keep the peaks of the shaft and the white metal apart. The bearing runs in mixed friction and wears. It needs a thicker oil, more speed, wider shells or less load.`,
      ),
    });
  else if (j.Sh < 1.3)
    w.push({
      level: 'warn',
      text: L(
        `h₀ = ${nb(P.h0, 1)} µm е само ${nb(j.Sh, 2)} пъти над h_lim ${LIMITS.hLim} µm: малко неравна шийка или малко мръсотия в маслото и слоят се скъсва.`,
        `h₀ = ${ne(P.h0, 1)} µm is only ${ne(j.Sh, 2)} times h_lim ${LIMITS.hLim} µm: a slightly uneven journal or a little dirt in the oil and the film breaks.`,
      ),
    });
  if (P.T > LIMITS.TLim)
    w.push({
      level: P.T > LIMITS.TLim + 20 ? 'error' : 'warn',
      text: L(
        `Маслото се загрява до ${nb(P.T, 0)} °C – над ${LIMITS.TLim} °C. Минералното масло старее бързо, а бабитът омеква (издържа ${nb(yieldT, 0)} MPa вместо ${nb(liningYield(20), 0)} MPa студен). Корпусът отдава само ${nb(j.heatPerK, 1)} W/K – тук трябва циркулация на масло с охладител.`,
        `The oil warms up to ${ne(P.T, 0)} °C – over ${LIMITS.TLim} °C. A mineral oil ages fast and the white metal softens (it holds ${ne(yieldT, 0)} MPa instead of ${ne(liningYield(20), 0)} MPa cold). The housing gives off only ${ne(j.heatPerK, 1)} W/K – this needs oil circulated through a cooler.`,
      ),
    });
  if (j.pMean > LIMITS.pLim)
    w.push({
      level: j.pMean > 1.5 * LIMITS.pLim ? 'error' : 'warn',
      text: L(
        `Средният натиск ${nb(j.pMean, 2)} MPa е над ${LIMITS.pLim} MPa за бабит: при всяко пускане и спиране валът се влачи по него под този натиск.`,
        `The mean pressure of ${ne(j.pMean, 2)} MPa is over the ${LIMITS.pLim} MPa for white metal: at every start and stop the shaft drags over it under that pressure.`,
      ),
    });
  if (j.pMax > yieldT / 2)
    w.push({
      level: j.pMax > yieldT ? 'error' : 'warn',
      text: L(
        `Под вала налягането в маслото стига ${nb(j.pMax, 1)} MPa, а бабитът при ${nb(P.T, 0)} °C се провлича при около ${nb(yieldT, 0)} MPa: той пълзи и се напуква от умора.`,
        `Under the shaft the oil pressure reaches ${ne(j.pMax, 1)} MPa, and at ${ne(P.T, 0)} °C the white metal yields at about ${ne(yieldT, 0)} MPa: it creeps and cracks by fatigue.`,
      ),
    });
  if (P.film.eps < WHIRL_EPS)
    w.push({
      level: 'warn',
      text: L(
        `ε = ${nb(P.film.eps, 2)}: валът е почти в средата и почти не е притиснат (So = ${nb(P.So, 2)}). Така кръглият лагер работи неустойчиво – валът започва да обикаля в отвора с половината от оборотите си (маслен вихър). Помагат по-голям товар, по-малка хлабина или лимонов / многоклинов лагер.`,
        `ε = ${ne(P.film.eps, 2)}: the journal sits almost in the middle and is hardly pressed (So = ${ne(P.So, 2)}). A round bearing runs unsteadily so – the journal starts to orbit in the bore at half its speed (oil whirl). More load, less clearance or a lemon / multi-lobe bearing help.`,
      ),
    });
  if (j.cfg.rpm < 3 * j.nTransition)
    w.push({
      level: 'info',
      text: L(
        `При ${nb(P.T, 0)} °C слоят изтънява до ${LIMITS.hLim} µm под ${nb(j.nTransition, 0)} min⁻¹. Работните ${nb(j.cfg.rpm, 0)} min⁻¹ са само ${nb(j.cfg.rpm / j.nTransition, 1)} пъти над тях – обикновено се търсят поне три. При всяко спиране топлият лагер минава през смесено триене.`,
        `At ${ne(P.T, 0)} °C the film thins to ${LIMITS.hLim} µm below ${ne(j.nTransition, 0)} min⁻¹. The ${ne(j.cfg.rpm, 0)} min⁻¹ it runs at are only ${ne(j.cfg.rpm / j.nTransition, 1)} times that – usually three at least are wanted. At every stop the warm bearing passes through mixed friction.`,
      ),
    });
  const ratio = j.cfg.psi / j.psiGuide;
  if (ratio < 0.65 || ratio > 1.6)
    w.push({
      level: 'info',
      text: L(
        `ψ = ${nb(j.cfg.psi * 1000, 2)} ‰, а за ${nb(j.v, 1)} m/s опитното правило ψ ≈ 0,8·∜v ‰ дава ${nb(j.psiGuide * 1000, 2)} ‰. ${ratio < 1 ? 'По-тясната хлабина пропуска по-малко масло и лагерът се топли повече.' : 'По-широката хлабина пропуска много масло, но слоят е по-тънък и валът бие повече.'}`,
        `ψ = ${ne(j.cfg.psi * 1000, 2)} ‰, and for ${ne(j.v, 1)} m/s the rule of thumb ψ ≈ 0.8·∜v ‰ gives ${ne(j.psiGuide * 1000, 2)} ‰. ${ratio < 1 ? 'A tighter clearance lets less oil through and the bearing runs warmer.' : 'A looser clearance lets plenty of oil through, but the film is thinner and the shaft runs out more.'}`,
      ),
    });
  if (j.cold.Pf > 2.5 * P.Pf)
    w.push({
      level: 'info',
      text: L(
        `Студено (${nb(j.cfg.ambient, 0)} °C) маслото е ${nb(j.cold.eta / P.eta, 1)} пъти по-гъсто: триенето е ${nb(j.cold.Pf, 0)} W вместо ${nb(P.Pf, 0)} W, а слоят – ${nb(j.cold.h0, 1)} µm. Затова лагерът сам се загрява, докато топлината започне да излиза колкото се отделя.`,
        `Cold (${ne(j.cfg.ambient, 0)} °C) the oil is ${ne(j.cold.eta / P.eta, 1)} times thicker: the friction is ${ne(j.cold.Pf, 0)} W instead of ${ne(P.Pf, 0)} W, and the film ${ne(j.cold.h0, 1)} µm. That is why the bearing warms itself up until the heat leaves as fast as it is made.`,
      ),
    });
  if (!w.some((x) => x.level === 'error' || x.level === 'warn'))
    w.unshift({
      level: 'ok',
      text: L(
        `Лагерът плава на ${nb(P.h0, 1)} µm масло (${nb(j.Sh, 2)} пъти над h_lim) при ${nb(P.T, 0)} °C: триенето е ${nb(P.Pf, 0)} W и корпусът го отдава на въздуха, средният натиск е ${nb(j.pMean, 2)} MPa от ${LIMITS.pLim} допустими.`,
        `The bearing floats on ${ne(P.h0, 1)} µm of oil (${ne(j.Sh, 2)} times h_lim) at ${ne(P.T, 0)} °C: the friction is ${ne(P.Pf, 0)} W and the housing gives it off to the air, the mean pressure is ${ne(j.pMean, 2)} MPa of the ${LIMITS.pLim} allowed.`,
      ),
    });
  return w;
}

export function createLab(build: (j: PlainBearing) => Mechanism): LabDef {
  const d = DEFAULT_CONFIG;
  const psi0 = PSI.mean * 1000;
  const v = (load: number, rpm: number, vg: number, psi: number, width: number, ambient: number, alpha: number) => ({ load, rpm, vg, psi, width, ambient, alpha });
  const m = (o: Partial<ReturnType<typeof v>>) => ({ ...v(d.load / 1000, d.rpm, d.vg, psi0, d.width, d.ambient, d.alpha), ...o });
  return {
    title: L('Лаборатория: плъзгащият лагер', 'Lab: the plain bearing'),
    intro: L(
      `Избери товара, оборотите, маслото, хлабината, ширината на вложките и въздуха около корпуса. Лагерът намира наново работната си температура – там, където топлината от триенето излиза през корпуса – и от нея масления слой, триенето и резервите до границите на бабита. 3D моделът остава ø${D} × ${B}.`,
      `Choose the load, the speed, the oil, the clearance, the width of the shells and the air round the housing. The bearing finds its working temperature again – where the friction heat leaves through the housing – and from it the oil film, the friction and the margins to the limits of the white metal. The 3D model stays ø${D} × ${B}.`,
    ),
    params: [
      { id: 'load', label: L('Товар F', 'Load F'), kind: 'range', min: 2, max: 30, step: 1, default: d.load / 1000, format: (x) => `${nb(x, 0)} kN` },
      { id: 'rpm', label: L('Обороти n', 'Speed n'), kind: 'range', min: 100, max: 3000, step: 50, default: d.rpm, format: (x) => `${nb(x, 0)} min⁻¹` },
      { id: 'vg', label: L('Масло', 'Oil'), kind: 'choice', options: GRADES, default: d.vg, format: (x) => `ISO VG ${x}` },
      {
        id: 'psi',
        label: L('Относителна хлабина ψ', 'Relative clearance ψ'),
        kind: 'choice',
        options: PSIS,
        default: psi0,
        format: (x) => lt(PSI_NAME(x)),
        hint: L('ψ = (D отвор − d вал) / D', 'ψ = (D bore − d shaft) / D'),
      },
      { id: 'width', label: L('Ширина на вложките B', 'Width of the shells B'), kind: 'range', min: 30, max: 90, step: 5, default: d.width, format: (x) => `${nb(x, 0)} mm, B/D ${nb(x / D, 2)}` },
      { id: 'ambient', label: L('Въздух около корпуса', 'Air round the housing'), kind: 'range', min: 10, max: 50, step: 5, default: d.ambient, format: (x) => `${nb(x, 0)} °C` },
      {
        id: 'alpha',
        label: L('Отдаване на топлина α', 'Heat given off α'),
        kind: 'choice',
        options: ALPHAS,
        default: d.alpha,
        format: (x) => `${x} – ${lt(ALPHA_NAME[x] ?? L('', ''))}`,
        hint: L('α във W/(m²·K), ориентировъчно', 'α in W/(m²·K), estimated'),
      },
    ],
    presets: [
      { label: L(`Моделът: 10 kN, ${RPM} min⁻¹, VG ${OIL.vg}`, `The model: 10 kN, ${RPM} min⁻¹, VG ${OIL.vg}`), values: m({}) },
      { label: L('Двоен товар 20 kN', 'Double the load, 20 kN'), values: m({ load: 20 }) },
      { label: L('Бавно и тежко: 20 kN, 100 min⁻¹', 'Slow and heavy: 20 kN, 100 min⁻¹'), values: m({ load: 20, rpm: 100 }) },
      { label: L('Бързо: 3000 min⁻¹', 'Fast: 3000 min⁻¹'), values: m({ rpm: 3000 }) },
      { label: L('Бързо, но в струята на вентилатора', 'Fast, but in the draught of the fan'), values: m({ rpm: 3000, alpha: 30 }) },
      { label: L('Рядко масло VG 22', 'A thin oil, VG 22'), values: m({ vg: 22 }) },
      { label: L('Тесни вложки B 40', 'Narrow shells B 40'), values: m({ width: 40 }) },
      { label: L('Горещо помещение 50 °C', 'A hot room, 50 °C'), values: m({ ambient: 50 }) },
      { label: L('Лек товар 2 kN', 'A light load, 2 kN'), values: m({ load: 2 }) },
    ],
    evaluate(x) {
      const j = analyse(labConfig(x));
      const P = j.point;
      const values = [
        { label: L('Среден натиск p̄ / допустим', 'Mean pressure p̄ / allowed'), value: `${nb(j.pMean, 2)} / ${LIMITS.pLim} MPa` },
        { label: L('Скорост на плъзгане v', 'Sliding speed v'), value: `${nb(j.v, 2)} m/s` },
        { label: L('Работна температура / граница', 'Working temperature / limit'), value: `${nb(P.T, 0)} / ${LIMITS.TLim} °C` },
        { label: L('Вискозитет при нея', 'Viscosity there'), value: `${nb(P.eta * 1000, 1)} mPa·s` },
        { label: L('Число на Зомерфелд So', 'Sommerfeld number So'), value: nb(P.So, 2) },
        { label: L('Ексцентрицитет ε / ъгъл β', 'Eccentricity ε / angle β'), value: `${nb(P.film.eps, 3)} / ${nb(P.film.beta, 0)}°` },
        { label: L('Масленият слой h₀ / h_lim', 'Oil film h₀ / h_lim'), value: `${nb(P.h0, 1)} / ${LIMITS.hLim} µm` },
        { label: L('Налягане в маслото под вала', 'Oil pressure under the shaft'), value: `${nb(j.pMax, 1)} MPa` },
        { label: L('Триене μ / мощност', 'Friction μ / power'), value: `${nb(P.mu, 4)} / ${nb(P.Pf, 0)} W` },
        { label: L('Момент на триене', 'Friction torque'), value: `${nb(j.Tf, 2)} N·m` },
        { label: L('Масло през хлабината', 'Oil through the gap'), value: `${nb(P.Q, 2)} l/min` },
        { label: L('Смесено триене под', 'Mixed friction below'), value: `${nb(j.nTransition, 0)} min⁻¹` },
        { label: L('Студено: h₀ / триене', 'Cold: h₀ / friction'), value: `${nb(j.cold.h0, 1)} µm / ${nb(j.cold.Pf, 0)} W` },
      ];
      return { values, warnings: checksOf(j), mechanism: build(j) };
    },
  };
}
