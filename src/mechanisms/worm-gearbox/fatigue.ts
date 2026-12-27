/**
 * Life of the worm gearbox: the bronze flanks, the oil, the bearings and the wheel shaft side by side, against the
 * power and the fan. In a worm gearbox the steel seldom tires – the shafts are thick for their deflection – and the
 * life is set by the bronze and the heat:
 *
 * - Pitting of the bronze flanks (DIN 3996): the limit σHG includes the life factor Zh = (25 000 / Lh)^(1/6), so
 *   the life at a mean Hertzian stress σH is Lh = 25 000·(σHlim·Zv·Zs / σH)⁶ h.
 * - The oil: a mineral gear oil lasts about 10 000 h at 80 °C and half as long for every 10 K hotter (the rule of the
 *   lubrication tables, estimated); above 90 °C it also thins, the film breaks and the bronze wears.
 * - The tapered bearings: L10h of the loads.
 * - The wheel shaft at the end of the hub keyway: rotating bending (the shaft turns through the standing mesh
 *   forces) with the steady torque as the mean stress (DIN 743, Goodman).
 */
import { goodmanAmplitude, partEnduranceLimit, polarSectionModulus, sizeFactor, surfaceFactor, wohlerLife } from '../../core/engineering';
import type { LabWarning, LText, StressPlot, StudyDef, StudyMark } from '../../core/types';
import { lt } from '../../i18n';
import { FAILURE_COLORS, NEAR_COLOR, SAFE_COLOR, wohlerPlot } from '../common/study';
import { L10H_REQUIRED } from './loads';
import { stressModel } from './stress';
import { HUB, LIFE_H, OIL_MAX, SIGMA_HLIM, wormDrive, type WormDrive } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');

/** Life of a mineral gear oil at 80 °C, h, halved for every 10 K above (estimated, lubrication tables). */
export const OIL_LIFE = { hours: 10000, at: 80, halving: 10 };
/** The wheel shaft 42CrMo4+QT (d 40…100): tensile strength and the rotating bending endurance limit, MPa. */
export const SHAFT_STEEL = { Rm: 900, sigmaBW: 450 };
/** End-milled keyway in a steel of 900 MPa after DIN 743: βσ = 3·(Rm/1000)^0.38. */
export const BETA_KEYWAY = 3 * (SHAFT_STEEL.Rm / 1000) ** 0.38;
/** The seat of the hub, fine turned, Rz. */
export const RZ_SEAT = 6.3;
/** Knee and slope of the Wöhler curve of a notched steel part (FKM), the required safety. */
export const SHAFT_ND = 1e6;
export const SHAFT_K = 5;
export const S_REQUIRED = 1.5;

/** The life of the oil, h, at the oil temperature t (°C). */
export const oilLife = (t: number): number => OIL_LIFE.hours * 2 ** ((OIL_LIFE.at - t) / OIL_LIFE.halving);

/** Everything that wears or tires at the power P (kW), with or without the fan. */
export function lifeOf(d: WormDrive, power: number, fan: boolean) {
  const dd = wormDrive({ ...d.cfg, power, fan });
  // Pitting: the life at which σHG with its life factor equals the working stress.
  const sigmaHlim = SIGMA_HLIM * dd.Zv * dd.Zs;
  const pitting = dd.sigmaH > 1e-6 ? LIFE_H * (sigmaHlim / dd.sigmaH) ** 6 : Infinity;
  const oil = oilLife(dd.oil);
  const m = stressModel(dd, power);
  const worm = Math.min(...m.s.worm.L10h);
  const wheel = Math.min(...m.s.wheel.L10h);
  // The wheel shaft at the end of the hub keyway with the larger moment.
  const zEnd = m.wheelM(m.hubKey[0]) > m.wheelM(m.hubKey[1]) ? m.hubKey[0] : m.hubKey[1];
  const W = (Math.PI * HUB.bore ** 3) / 32;
  const sigmaA = (m.wheelM(zEnd) * 1) / W;
  const tauM = (m.s.T2 * 1000) / polarSectionModulus(HUB.bore);
  const K2 = sizeFactor(HUB.bore);
  const KF = surfaceFactor(RZ_SEAT, SHAFT_STEEL.Rm);
  const sigmaD = goodmanAmplitude(partEnduranceLimit(SHAFT_STEEL.sigmaBW, BETA_KEYWAY, K2, KF), Math.sqrt(3) * tauM, SHAFT_STEEL.Rm);
  const N = wohlerLife(sigmaA, sigmaD, SHAFT_ND, SHAFT_K);
  return {
    dd,
    pitting,
    sigmaHlim,
    oil,
    worm,
    wheel,
    bearings: Math.min(worm, wheel),
    shaft: { sigmaA, tauM, K2, KF, sigmaD, N, S: sigmaA > 1e-6 ? sigmaD / sigmaA : Infinity },
  };
}

type Life = ReturnType<typeof lifeOf>;

/** The lives against the power, log hours, with the working point. */
function powerPlot(d: WormDrive, f: Life, fan: boolean, power: number): StressPlot {
  return {
    label: L('Живот според мощността', 'The life against the power'),
    draw(ctx, w, h) {
      const pad = { l: 50, r: 14, t: 26, b: 34 };
      const p0 = 0.5;
      const p1 = 11;
      const h0 = 100;
      const h1 = 1e7;
      const X = (p: number): number => pad.l + ((p - p0) / (p1 - p0)) * (w - pad.l - pad.r);
      const Y = (H: number): number => h - pad.b - ((Math.log10(Math.min(h1, Math.max(h0, H))) - 2) / 5) * (h - pad.t - pad.b);
      ctx.clearRect(0, 0, w, h);
      ctx.font = '11px system-ui, sans-serif';
      ctx.strokeStyle = 'rgba(154,166,178,0.25)';
      ctx.fillStyle = '#9aa6b2';
      ctx.textAlign = 'right';
      for (let e = 2; e <= 7; e++) {
        ctx.beginPath();
        ctx.moveTo(pad.l, Y(10 ** e));
        ctx.lineTo(w - pad.r, Y(10 ** e));
        ctx.stroke();
        ctx.fillText(`10${'⁰¹²³⁴⁵⁶⁷'[e]}`, pad.l - 4, Y(10 ** e) + 4);
      }
      ctx.textAlign = 'center';
      for (let p = 2; p <= 10; p += 2) {
        ctx.beginPath();
        ctx.moveTo(X(p), pad.t);
        ctx.lineTo(X(p), h - pad.b);
        ctx.stroke();
        ctx.fillText(nb(p, 0), X(p), h - pad.b + 14);
      }
      ctx.strokeStyle = '#9aa6b2';
      ctx.beginPath();
      ctx.moveTo(pad.l, pad.t);
      ctx.lineTo(pad.l, h - pad.b);
      ctx.lineTo(w - pad.r, h - pad.b);
      ctx.stroke();
      ctx.textAlign = 'left';
      ctx.fillText(lt(L('живот, h', 'life, h')), pad.l + 4, pad.t - 10);
      ctx.textAlign = 'right';
      ctx.fillText('P, kW', w - pad.r, h - pad.b + 28);
      const req = (H: number, text: string): void => {
        ctx.strokeStyle = 'rgba(154,166,178,0.6)';
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(pad.l, Y(H));
        ctx.lineTo(w - pad.r, Y(H));
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#9aa6b2';
        ctx.textAlign = 'right';
        ctx.fillText(text, w - pad.r - 2, Y(H) - 4);
      };
      req(LIFE_H, lt(L(`бронз ${nb(LIFE_H / 1000, 0)}k h`, `bronze ${(LIFE_H / 1000).toFixed(0)}k h`)));
      req(L10H_REQUIRED, lt(L(`лагери ${nb(L10H_REQUIRED / 1000, 0)}k h`, `bearings ${(L10H_REQUIRED / 1000).toFixed(0)}k h`)));
      // The curves are sampled once per draw: 60 points each are enough on a log axis.
      const samples = Array.from({ length: 61 }, (_, i) => p0 + ((p1 - p0) * i) / 60);
      const lives = samples.map((p) => lifeOf(d, p, fan));
      const curve = (life: (l: Life) => number, color: string, text: string, at: number): void => {
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        samples.forEach((p, i) => {
          const y = Y(life(lives[i]));
          if (i) ctx.lineTo(X(p), y);
          else ctx.moveTo(X(p), y);
        });
        ctx.stroke();
        ctx.lineWidth = 1;
        ctx.fillStyle = color;
        ctx.textAlign = 'left';
        const k = Math.round(((at - p0) / (p1 - p0)) * 60);
        ctx.fillText(text, X(at) + 4, Y(life(lives[k])) - 6);
      };
      curve((l) => l.pitting, '#ff9a3c', lt(L('бронз (питинг)', 'bronze (pitting)')), 7.5);
      curve((l) => l.oil, '#d66bff', lt(L('масло', 'oil')), 1.5);
      curve((l) => l.bearings, '#3c9dff', lt(L('лагери', 'bearings')), 4);
      // The working point: the shortest of the lives that end the gearbox (the oil is changed, not the gearbox).
      const H = Math.min(f.pitting, f.bearings);
      // Each life against its own requirement: the bronze 25 000 h, the bearings 12 000 h.
      const short = Math.min(f.pitting / LIFE_H, f.bearings / L10H_REQUIRED);
      const color = short < 0.5 ? FAILURE_COLORS.fracture : short < 1 ? NEAR_COLOR : SAFE_COLOR;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(X(power), Y(H), 5, 0, Math.PI * 2);
      ctx.fill();
      const right = X(power) > w * 0.7;
      ctx.textAlign = right ? 'right' : 'left';
      ctx.fillText(lt(hoursText(H)), X(power) + (right ? -8 : 8), Y(H) + 16);
    },
  };
}

/** Hours to three significant figures, grouped by thousands: 142 576 → 143 000 h (BG) / 143,000 h (EN). */
const sig3 = (H: number): number => {
  const p = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(H, 1))) - 2);
  return Math.round(H / p) * p;
};
const hb = (H: number): string => String(sig3(H)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
const he = (H: number): string => String(sig3(H)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const hoursText = (H: number): LText => (H >= 1e7 ? L('над 10⁷ h', 'over 10⁷ h') : L(`${hb(H)} h`, `${he(H)} h`));

export function createFatigue(d: WormDrive): StudyDef {
  return {
    title: L('Живот на редуктора: бронз, масло, лагери и вал', 'Life of the gearbox: bronze, oil, bearings and shaft'),
    intro: L(
      'В червячния редуктор стоманата рядко се уморява – валовете са дебели заради огъването си. Животът се решава от бронза и от топлината: фланковете на колелото се покриват с питинг, когато средното херцово напрежение е над границата им за желания живот, а маслото остарява толкова по-бързо, колкото по-горещо е. Плъзгачът показва как и двете следват мощността, а вентилаторът – колко струва топлината.',
      'In a worm gearbox the steel seldom tires – the shafts are thick for their bending. The life is set by the bronze and the heat: the flanks of the wheel pit when the mean Hertzian stress is above their limit for the life wanted, and the oil ages the faster the hotter it runs. The slider shows how both follow the power, and the fan what the heat costs.',
    ),
    view: { target: [0, 60, 0], dir: [0.6, 0.45, 1], radius: 330 },
    plotsTitle: L('Животът според мощността и кривата на Вьолер на вала', 'The life against the power and the Wöhler curve of the shaft'),
    note: L(
      `Животът на бронза срещу питинг е от фактора на живота на DIN 3996, Zh = (25 000 / Lh)^(1/6), обърнат: Lh = 25 000·(σHlim·Zv·Zs / σH)⁶. Маслото: минерално масло издържа около ${hb(OIL_LIFE.hours)} h при ${OIL_LIFE.at} °C и наполовина за всеки ${OIL_LIFE.halving} K повече – правило от таблиците за смазване, оценка. Маслото се сменя, редукторът – не; затова точката на графиката е по бронза и лагерите. Износването на бронза (не показано) зависи най-много от разработването и от маслото: синтетичното полигликолово намалява и триенето, и износването.`,
      `The life of the bronze against pitting is the life factor of DIN 3996, Zh = (25,000 / Lh)^(1/6), turned round: Lh = 25,000·(σHlim·Zv·Zs / σH)⁶. The oil: a mineral oil lasts about ${he(OIL_LIFE.hours)} h at ${OIL_LIFE.at} °C and half as long for every ${OIL_LIFE.halving} K more – a rule of the lubrication tables, an estimate. The oil is changed, the gearbox is not, so the point on the plot follows the bronze and the bearings. The wear of the bronze (not shown) depends most on the running-in and on the oil: a synthetic polyglycol cuts both the friction and the wear.`,
    ),
    params: [
      { id: 'power', label: L('Предавана мощност P', 'Power carried P'), kind: 'range', min: 0.5, max: 11, step: 0.5, default: d.cfg.power, format: (v) => `${nb(v, 1)} kW` },
      { id: 'fan', label: L('Вентилатор на червяка', 'Fan on the worm'), kind: 'choice', options: [1, 0], default: 1, format: (x) => lt(x ? L('да', 'yes') : L('не', 'no')) },
    ],
    presets: [
      { label: L('Моделът', 'The model'), values: { power: d.cfg.power, fan: 1 } },
      { label: L('Без вентилатор', 'Without the fan'), values: { power: d.cfg.power, fan: 0 } },
      { label: L('Половин товар', 'Half load'), values: { power: d.cfg.power / 2, fan: 1 } },
      { label: L('Претоварен 9 kW', 'Overloaded 9 kW'), values: { power: 9, fan: 1 } },
    ],
    evaluate(v) {
      const power = v.power ?? d.cfg.power;
      const fan = (v.fan ?? 1) >= 0.5;
      const f = lifeOf(d, power, fan);
      const { dd, shaft } = f;
      const warnings: LabWarning[] = [];
      if (f.pitting < LIFE_H)
        warnings.push({
          level: f.pitting < L10H_REQUIRED ? 'error' : 'warn',
          text: L(
            `Фланковете на бронза ще се покрият с питинг след около ${hb(f.pitting)} h – под ${hb(LIFE_H)} h. Средното херцово напрежение ${nb(dd.sigmaH, 0)} MPa е над ${nb(f.sigmaHlim, 0)} MPa, а животът пада с шестата му степен. По-голям редуктор (по-голямо междуосие) или по-малко мощност.`,
            `The bronze flanks will pit after about ${he(f.pitting)} h – under ${he(LIFE_H)} h. The mean Hertzian stress of ${dd.sigmaH.toFixed(0)} MPa is high for ${f.sigmaHlim.toFixed(0)} MPa, and the life falls with its sixth power. A larger gearbox (a larger centre distance) or less power.`,
          ),
        });
      if (dd.oil > OIL_MAX)
        warnings.push({
          level: 'error',
          text: L(
            `Маслото е ${nb(dd.oil, 0)} °C – над ${OIL_MAX} °C. Остарява за около ${hb(f.oil)} h, а горещо е толкова рядко, че филмът се къса и бронзът се износва и се залепва.${fan ? '' : ' Вентилаторът на червяка сваля температурата с десетки градуси.'}`,
            `The oil is at ${dd.oil.toFixed(0)} °C – over ${OIL_MAX} °C. It ages in about ${he(f.oil)} h, and hot it is so thin that the film breaks and the bronze wears and scuffs.${fan ? '' : ' The fan on the worm takes tens of degrees off.'}`,
          ),
        });
      else if (f.oil < 5000)
        warnings.push({
          level: 'warn',
          text: L(
            `Маслото е ${nb(dd.oil, 0)} °C и трябва да се сменя на около ${hb(f.oil)} h.`,
            `The oil is at ${dd.oil.toFixed(0)} °C and has to be changed every ${he(f.oil)} h or so.`,
          ),
        });
      if (f.bearings < L10H_REQUIRED)
        warnings.push({
          level: f.bearings < L10H_REQUIRED / 2 ? 'error' : 'warn',
          text: L(
            `${f.worm <= f.wheel ? 'Лагер на червяка' : 'Лагер на колелото'} ще издържи L10h ≈ ${hb(f.bearings)} h – под ${hb(L10H_REQUIRED)} h.`,
            `A ${f.worm <= f.wheel ? 'worm' : 'wheel'} bearing will last L10h ≈ ${he(f.bearings)} h – under ${he(L10H_REQUIRED)} h.`,
          ),
        });
      if (Number.isFinite(shaft.N))
        warnings.push({
          level: 'error',
          text: L(
            `Валът на колелото ще се скъса от умора в края на канала на главината след около ${nb(shaft.N / 1e6, 1)} млн. оборота.`,
            `The wheel shaft will break from fatigue at the end of the hub keyway after about ${(shaft.N / 1e6).toFixed(1)} million turns.`,
          ),
        });
      if (!warnings.length)
        warnings.push({
          level: 'ok',
          text: L(
            `Бронзът издържа ${lt(hoursText(f.pitting))} срещу питинг, лагерите ${lt(hoursText(f.bearings))}, маслото се сменя на около ${hb(f.oil)} h. Валът на колелото е ${nb(shaft.S, 1)} пъти под трайната си якост – той не е границата.`,
            `The bronze lasts ${lt(hoursText(f.pitting))} against pitting, the bearings ${lt(hoursText(f.bearings))}, and the oil is changed every ${he(f.oil)} h or so. The wheel shaft is ${shaft.S.toFixed(1)} times below its endurance limit – it is not the limit.`,
          ),
        });
      const colour = (H: number, need: number): string => (H < need / 2 ? FAILURE_COLORS.fracture : H < need ? NEAR_COLOR : SAFE_COLOR);
      const shaftColour = Number.isFinite(shaft.N) ? FAILURE_COLORS.fracture : shaft.S >= S_REQUIRED ? SAFE_COLOR : NEAR_COLOR;
      const marks: StudyMark[] = [
        { partId: 'rim', color: colour(f.pitting, LIFE_H) },
        { partId: 'wormBrgIn', color: colour(f.worm, L10H_REQUIRED) },
        { partId: 'wormBrgOut', color: colour(f.worm, L10H_REQUIRED) },
        { partId: 'wheelBrgB', color: colour(f.wheel, L10H_REQUIRED) },
        { partId: 'wheelBrgA', color: colour(f.wheel, L10H_REQUIRED) },
        { partId: 'wheelShaft', color: shaftColour },
      ];
      return {
        warnings,
        checks: [
          {
            label: L('Бронзовите фланкове срещу питинг', 'The bronze flanks against pitting'),
            formula: 'Lh = 25 000·(σHlim·Zv·Zs / σH)⁶',
            stress: LIFE_H,
            limit: f.pitting,
            unit: 'h',
            safety: f.pitting / LIFE_H,
            required: 1,
            note: L(`σH = ${nb(dd.sigmaH, 0)} MPa, σHlim·Zv·Zs = ${nb(f.sigmaHlim, 0)} MPa`, `σH = ${dd.sigmaH.toFixed(0)} MPa, σHlim·Zv·Zs = ${f.sigmaHlim.toFixed(0)} MPa`),
          },
          {
            label: L('Лагерите на червяка', 'The worm bearings'),
            formula: 'L10h = 10⁶/(60·n)·(C/P)^(10/3)',
            stress: L10H_REQUIRED,
            limit: f.worm,
            unit: 'h',
            safety: f.worm / L10H_REQUIRED,
            required: 1,
          },
          {
            label: L('Лагерите на колелото', 'The wheel bearings'),
            formula: 'L10h = 10⁶/(60·n)·(C/P)^(10/3)',
            stress: L10H_REQUIRED,
            limit: f.wheel,
            unit: 'h',
            safety: f.wheel / L10H_REQUIRED,
            required: 1,
          },
          {
            label: L('Валът на колелото срещу умора', 'The wheel shaft against fatigue'),
            formula: 'σa = M / W ≤ σD',
            stress: shaft.sigmaA,
            limit: shaft.sigmaD,
            unit: 'MPa',
            safety: shaft.S,
            required: S_REQUIRED,
          },
        ],
        values: [
          { label: L('Температура на маслото', 'Oil temperature'), value: `${nb(dd.oil, 0)} °C` },
          { label: L('Смяна на маслото', 'Oil change'), value: `≈ ${lt(hoursText(f.oil))}` },
          { label: L('Бронз: σH / σHlim·Zv·Zs', 'Bronze: σH / σHlim·Zv·Zs'), value: `${nb(dd.sigmaH, 0)} / ${nb(f.sigmaHlim, 0)} MPa` },
          { label: L('Бронз срещу питинг', 'Bronze against pitting'), value: lt(hoursText(f.pitting)) },
          { label: L('Лагери L10h: червяк / колело', 'Bearings L10h: worm / wheel'), value: `${lt(hoursText(f.worm))} / ${lt(hoursText(f.wheel))}` },
          { label: L('Валът при канала: σa / τm / σD', 'The shaft at the keyway: σa / τm / σD'), value: `${nb(shaft.sigmaA, 1)} / ${nb(shaft.tauM, 1)} / ${nb(shaft.sigmaD, 0)} MPa` },
        ],
        plots: [
          powerPlot(d, f, fan, power),
          wohlerPlot(
            L(`Валът ø${HUB.bore} на колелото в края на канала: σa – N`, `The ø${HUB.bore} wheel shaft at the end of the keyway: σa – N`),
            [{ label: L('краят на канала', 'the end of the keyway'), sigmaD: shaft.sigmaD, ND: SHAFT_ND, k: SHAFT_K, sigmaMax: 650, color: '#3c9dff' }],
            [{ label: L('от зацепването', 'from the mesh'), sigmaA: Math.max(shaft.sigmaA, 0.5), color: shaftColour, curve: 0 }],
          ),
        ],
        marks,
      };
    },
  };
}
