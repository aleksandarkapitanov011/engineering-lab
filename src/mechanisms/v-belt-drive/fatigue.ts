/**
 * Fatigue in the V-belt drive – the belts and the fan shaft side by side. A belt tires every time it runs round a
 * pulley: its cords take the tension of the strand plus the bending over the rim, and the peak is where the tight
 * strand bends over the small pulley. Belt life falls steeply with that peak force (here as its 11th power, the
 * order of the makers’ curves), halves for every 10 °C of air round the belts above 30 °C, and collapses when the
 * belts slip. So the life is a matter of the tension: too slack, they slip and burn; too tight, they tire – and the
 * bearings with them. The fan shaft turns through the standing pull of the belts, so at the front bearing every
 * fibre goes from tension to compression once a turn (rotating bending, DIN 743).
 *
 * The belt life is calibrated to the life a maker states for a drive like the model; the curve shows the trend, the
 * hours are an estimate.
 */
import { axialSectionModulus, goodmanAmplitude, partEnduranceLimit, polarSectionModulus, sizeFactor, surfaceFactor, wohlerLife } from '../../core/engineering';
import type { LabWarning, LText, StressPlot, StudyDef, StudyMark } from '../../core/types';
import { lt } from '../../i18n';
import { FAILURE_COLORS, NEAR_COLOR, SAFE_COLOR, cyclesText, wohlerPlot } from '../common/study';
import { BELT_AREA, L10H_REQUIRED, beltState } from './loads';
import { stressModel } from './stress';
import { BELT_Z, BORE, FAN, PILLOW_Z, type Drive } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');

/** Belt life: the exponent on the peak force, the life of the model’s drive (h), the temperature rule. */
export const BELT_LIFE = { m: 11, hours: 25000, refTemp: 30, halving: 10 };
/** A belt that slips all the time is burnt within days: the share of its life left. */
export const SLIP_LIFE = 0.004;
/** The life a belt set is expected to last, h (about three years of one shift). */
export const BELT_REQUIRED = 6000;
/** The fan shaft: C45+QT – tensile strength, rotating bending endurance limit of a polished specimen, MPa. */
export const FAN_STEEL = { Rm: 700, sigmaBW: 350 };
/** The edge of the bearing ring on the shaft (a loose ring held by set screws, fretting): estimated notch factor. */
export const BETA_SEAT = 2.0;
/** The ground surface of the fan shaft, Rz. */
export const RZ_FAN = 6.3;
/** Knee and slope of the Wöhler curve of a notched steel part (FKM), the required safety. */
export const SHAFT_ND = 1e6;
export const SHAFT_K = 5;
export const S_REQUIRED = 1.5;

/** The peak forces in a belt over one round (N): the tight strand bent over each pulley. */
function peaks(d: Drive, power: number, k: number): [number, number] {
  const s = beltState(d, power, k);
  return [s.F1 + s.bend1 * BELT_AREA, s.F1 + s.bend2 * BELT_AREA];
}

const damage = (p: [number, number]): number => (p[0] / 1000) ** BELT_LIFE.m + (p[1] / 1000) ** BELT_LIFE.m;

/** The belts and the fan shaft at the power P (kW), the tension k·T₀ and the air temperature (°C). */
export function fatigueOf(d: Drive, power: number, k: number, tempC: number) {
  const s = beltState(d, power, k);
  const p = peaks(d, power, k);
  const ref = damage(peaks(d, d.cfg.power, 1));
  const tempFactor = 2 ** (-Math.max(0, tempC - BELT_LIFE.refTemp) / BELT_LIFE.halving);
  const slipping = power > 0 && s.slipSafety < 1;
  const hours = BELT_LIFE.hours * (ref / damage(p)) * tempFactor * (slipping ? SLIP_LIFE : 1);
  /** Times a belt runs round the loop in an hour; it bends twice in each. */
  const passes = (3600 * s.v * 1000) / d.cfg.Ld;
  // The fan shaft at the front bearing: the moment of the pull, the steady torque.
  const m = stressModel(d, power, k, 20);
  const M = m.fanShaft.momentAt(PILLOW_Z[0] + 1e-6);
  const sigmaA = Math.hypot(M[0], M[1]) / axialSectionModulus(BORE.fan);
  const tauM = (s.T2 * 1000) / polarSectionModulus(BORE.fan);
  const K2 = sizeFactor(BORE.fan);
  const KF = surfaceFactor(RZ_FAN, FAN_STEEL.Rm);
  const sigmaD = goodmanAmplitude(partEnduranceLimit(FAN_STEEL.sigmaBW, BETA_SEAT, K2, KF), Math.sqrt(3) * tauM, FAN_STEEL.Rm);
  const N = wohlerLife(sigmaA, sigmaD, SHAFT_ND, SHAFT_K);
  return {
    s,
    belt: { peak: p, hours, tempFactor, slipping, passes, bends: 2 * passes * hours },
    shaft: { sigmaA, tauM, K2, KF, sigmaD, N, S: sigmaA > 1e-6 ? sigmaD / sigmaA : Infinity },
  };
}

type Fatigue = ReturnType<typeof fatigueOf>;

/** Life of the belts and of the front bearing against the tension, log hours; the working point on it. */
function tensionPlot(d: Drive, f: Fatigue, power: number, tempC: number): StressPlot {
  return {
    label: L('Живот на ремъците и на предния лагер според опъването', 'Life of the belts and the front bearing against the tension'),
    draw(ctx, w, h) {
      const pad = { l: 50, r: 14, t: 26, b: 34 };
      const k0 = 0.5;
      const k1 = 2;
      const h0 = 10;
      const h1 = 1e6;
      const X = (k: number): number => pad.l + ((k - k0) / (k1 - k0)) * (w - pad.l - pad.r);
      const Y = (H: number): number => h - pad.b - ((Math.log10(Math.min(h1, Math.max(h0, H))) - 1) / 5) * (h - pad.t - pad.b);
      ctx.clearRect(0, 0, w, h);
      ctx.font = '11px system-ui, sans-serif';
      ctx.strokeStyle = 'rgba(154,166,178,0.25)';
      ctx.fillStyle = '#9aa6b2';
      ctx.textAlign = 'right';
      for (let e = 1; e <= 6; e++) {
        ctx.beginPath();
        ctx.moveTo(pad.l, Y(10 ** e));
        ctx.lineTo(w - pad.r, Y(10 ** e));
        ctx.stroke();
        ctx.fillText(`10${'⁰¹²³⁴⁵⁶'[e]}`, pad.l - 4, Y(10 ** e) + 4);
      }
      ctx.textAlign = 'center';
      for (let k = 0.5; k <= 2.001; k += 0.25) {
        ctx.beginPath();
        ctx.moveTo(X(k), pad.t);
        ctx.lineTo(X(k), h - pad.b);
        ctx.stroke();
        ctx.fillText(nb(k, 2), X(k), h - pad.b + 14);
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
      ctx.fillText('T / T₀', w - pad.r, h - pad.b + 28);
      // The required lives.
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
      req(BELT_REQUIRED, lt(L(`ремъци ${nb(BELT_REQUIRED / 1000, 0)}k h`, `belts ${(BELT_REQUIRED / 1000).toFixed(0)}k h`)));
      req(L10H_REQUIRED, lt(L(`лагер ${nb(L10H_REQUIRED / 1000, 0)}k h`, `bearing ${(L10H_REQUIRED / 1000).toFixed(0)}k h`)));
      const curve = (life: (k: number) => number, color: string, text: string, at: number): void => {
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        for (let i = 0; i <= 150; i++) {
          const k = k0 + ((k1 - k0) * i) / 150;
          const y = Y(life(k));
          if (i) ctx.lineTo(X(k), y);
          else ctx.moveTo(X(k), y);
        }
        ctx.stroke();
        ctx.lineWidth = 1;
        ctx.fillStyle = color;
        ctx.textAlign = 'left';
        ctx.fillText(text, X(at) + 4, Y(life(at)) - 6);
      };
      curve((k) => fatigueOf(d, power, k, tempC).belt.hours, '#ff9a3c', lt(L('ремъци', 'belts')), 1.75);
      curve((k) => beltState(d, power, k).lifeFront, '#3c9dff', lt(L('преден лагер', 'front bearing')), 0.55);
      // The working point.
      const k = f.s.k;
      const color = f.belt.slipping || f.belt.hours < BELT_REQUIRED ? FAILURE_COLORS.fracture : f.belt.hours < 1.5 * BELT_REQUIRED ? NEAR_COLOR : SAFE_COLOR;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(X(k), Y(f.belt.hours), 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.textAlign = X(k) > w * 0.7 ? 'right' : 'left';
      ctx.fillText(`${nb(f.belt.hours, 0)} h`, X(k) + (X(k) > w * 0.7 ? -8 : 8), Y(f.belt.hours) + 16);
    },
  };
}

export function createFatigue(d: Drive): StudyDef {
  return {
    title: L('Умора на ремъците и вала', 'Fatigue of the belts and the shaft'),
    intro: L(
      'Две умори една до друга. Ремъкът се уморява всеки път, когато завие по шайба: кордите му носят опъването на клона плюс огъването по венеца, а най-тежко е там, където опънатият клон се огъва по малката шайба. Животът на ремъците пада стръмно с тази сила, пада наполовина с всеки 10 °C над 30 °C и се срива, ако ремъците приплъзват. Валът на вентилатора се върти през неподвижната сила на ремъците и при предния лагер всяко влакно минава от опън в натиск веднъж на оборот.',
      'Two kinds of fatigue side by side. A belt tires every time it runs round a pulley: its cords take the tension of the strand plus the bending over the rim, and it is hardest where the tight strand bends over the small pulley. Belt life falls steeply with that force, halves with every 10 °C above 30 °C and collapses if the belts slip. The fan shaft turns through the still pull of the belts, and at the front bearing every fibre goes from tension to compression once a turn.',
    ),
    view: { target: [FAN.x / 2, FAN.y / 2, BELT_Z - 60], dir: [0.35, 0.35, 1], radius: 380 },
    plotsTitle: L('Животът според опъването и кривата на Вьолер на вала', 'The life against the tension and the Wöhler curve of the shaft'),
    note: L(
      `Животът на ремъците е пресметнат с върховата сила на ремък F₁ + огъването, на ${BELT_LIFE.m}-та степен, и е нагласен към около ${nb(BELT_LIFE.hours / 1000, 0)} 000 h за модела – оценка за тенденцията, не каталог. Отпуснати, ремъците приплъзват и изгарят; пренатегнати, се уморяват – и отнасят предния лагер. Новият комплект се опъва до около 1,5·T₀, защото през първите часове ремъците се разтягат и сядат в каналите; после се проверява отново. Валът на вентилатора е C45+QT, шлифован: ръбът на лагерния пръстен (βk ≈ ${nb(BETA_SEAT, 1)}), ø${BORE.fan} и повърхността свалят σbW = ${FAN_STEEL.sigmaBW} MPa по DIN 743.`,
      `The belt life is worked out from the peak force on a belt, F₁ plus the bending, to the ${BELT_LIFE.m}th power, and set to about ${(BELT_LIFE.hours / 1000).toFixed(0)},000 h for the model – an estimate of the trend, not a catalogue. Slack, the belts slip and burn; too tight, they tire – and take the front bearing with them. A new set is tensioned to about 1.5·T₀, because in the first hours the belts stretch and bed into the grooves; then it is checked again. The fan shaft is C45+QT, ground: the edge of the bearing ring (βk ≈ ${BETA_SEAT.toFixed(1)}), ø${BORE.fan} and the surface lower σbW = ${FAN_STEEL.sigmaBW} MPa after DIN 743.`,
    ),
    params: [
      { id: 'power', label: L('Предавана мощност P', 'Power carried P'), kind: 'range', min: 0.5, max: 15, step: 0.5, default: d.cfg.power, format: (v) => `${nb(v, 1)} kW` },
      { id: 'k', label: L('Опъване T / T₀', 'Tension T / T₀'), kind: 'range', min: 0.5, max: 2, step: 0.05, default: 1, format: (v) => `${nb(v, 2)}·T₀` },
      { id: 'temp', label: L('Въздух около ремъците', 'Air round the belts'), kind: 'range', min: 20, max: 70, step: 5, default: 30, format: (v) => `${nb(v, 0)} °C` },
    ],
    presets: [
      { label: L('Моделът', 'The model'), values: { power: d.cfg.power, k: 1, temp: 30 } },
      { label: L('Отпуснати 0,7·T₀', 'Slack 0.7·T₀'), values: { power: d.cfg.power, k: 0.7, temp: 30 } },
      { label: L('Забравени на 1,5·T₀ от разработването', 'Left at the run-in 1.5·T₀'), values: { power: d.cfg.power, k: 1.5, temp: 30 } },
      { label: L('Горещо помещение 60 °C', 'A hot room 60 °C'), values: { power: d.cfg.power, k: 1, temp: 60 } },
      { label: L('Претоварен 9 kW', 'Overloaded 9 kW'), values: { power: 9, k: 1, temp: 30 } },
    ],
    evaluate(v) {
      const power = v.power ?? d.cfg.power;
      const k = v.k ?? 1;
      const temp = v.temp ?? 30;
      const f = fatigueOf(d, power, k, temp);
      const { s, belt, shaft } = f;
      const warnings: LabWarning[] = [];
      if (belt.slipping)
        warnings.push({
          level: 'error',
          text: L(
            `Ремъците приплъзват постоянно (сцеплението стига за ${nb(Math.floor(100 * s.slipSafety), 0)} % от силата): страните им се нагряват, втвърдяват и лъщят, а каналите се изтриват. Изгарят за дни – около ${nb(belt.hours, 0)} h.`,
            `The belts slip all the time (the grip is ${Math.floor(100 * s.slipSafety).toFixed(0)} % of the pull): their sides heat up, harden and glaze, and the grooves wear. They burn out within days – about ${belt.hours.toFixed(0)} h.`,
          ),
        });
      else if (belt.hours < BELT_REQUIRED)
        warnings.push({
          level: 'error',
          text: L(
            `Ремъците ще издържат около ${nb(belt.hours, 0)} h – под ${nb(BELT_REQUIRED, 0)} h. ${k > 1.2 ? 'Пренатягането вдига върховата сила и кордите се уморяват, а предният лагер губи живот заедно с тях. По-голямото опъване на нов комплект е само за първите часове.' : temp > BELT_LIFE.refTemp ? 'Топлината старее гумата: ремъците се втвърдяват и се напукват отдолу. Нужна е вентилация около предпазителя.' : 'Върховата сила е голяма – предавката е претоварена.'}`,
            `The belts will last about ${belt.hours.toFixed(0)} h – under ${BELT_REQUIRED.toFixed(0)} h. ${k > 1.2 ? 'The over-tension raises the peak force and the cords tire, and the front bearing loses life with them. The higher tension of a new set is for its first hours only.' : temp > BELT_LIFE.refTemp ? 'The heat ages the rubber: the belts harden and crack underneath. The guard needs ventilation.' : 'The peak force is high – the drive is overloaded.'}`,
          ),
        });
      else if (belt.hours < 1.5 * BELT_REQUIRED)
        warnings.push({
          level: 'warn',
          text: L(`Ремъците ще издържат около ${nb(belt.hours, 0)} h – малък резерв.`, `The belts will last about ${belt.hours.toFixed(0)} h – a small margin.`),
        });
      if (s.lifeFront < L10H_REQUIRED)
        warnings.push({
          level: s.lifeFront < L10H_REQUIRED / 2 ? 'error' : 'warn',
          text: L(
            `Предният лагер 208 ще издържи L10h ≈ ${nb(s.lifeFront, 0)} h – под ${nb(L10H_REQUIRED, 0)} h: опъването на ремъците отива право в него.`,
            `The front bearing 208 will last L10h ≈ ${s.lifeFront.toFixed(0)} h – under ${L10H_REQUIRED.toFixed(0)} h: the tension of the belts goes straight into it.`,
          ),
        });
      if (Number.isFinite(shaft.N))
        warnings.push({
          level: 'error',
          text: L(
            `Валът на вентилатора ще се скъса от умора при предния лагер след около ${nb(shaft.N / 1e6, 1)} млн. оборота.`,
            `The fan shaft will break from fatigue at the front bearing after about ${(shaft.N / 1e6).toFixed(1)} million turns.`,
          ),
        });
      if (!warnings.length)
        warnings.push({
          level: 'ok',
          text: L(
            `Ремъците ще издържат около ${nb(belt.hours, 0)} h (${lt(cyclesText(belt.bends))} огъвания), валът на вентилатора е ${nb(shaft.S, 1)} пъти под трайната си якост. В ремъчната предавка ремъците са консуматив: сменят се по план, а валовете и лагерите остават.`,
            `The belts will last about ${belt.hours.toFixed(0)} h (${lt(cyclesText(belt.bends))} bends), the fan shaft is ${shaft.S.toFixed(1)} times below its endurance limit. In a belt drive the belts are a consumable: they are changed on schedule, while the shafts and the bearings stay.`,
          ),
        });
      const beltColour = belt.slipping || belt.hours < BELT_REQUIRED ? FAILURE_COLORS.fracture : belt.hours < 1.5 * BELT_REQUIRED ? NEAR_COLOR : SAFE_COLOR;
      const shaftColour = Number.isFinite(shaft.N) ? FAILURE_COLORS.fracture : shaft.S >= S_REQUIRED ? SAFE_COLOR : NEAR_COLOR;
      const bearingColour = s.lifeFront < L10H_REQUIRED / 2 ? FAILURE_COLORS.fracture : s.lifeFront < L10H_REQUIRED ? NEAR_COLOR : SAFE_COLOR;
      const marks: StudyMark[] = [
        { partId: 'belts', color: beltColour },
        { partId: 'fanShaft', color: shaftColour },
        { partId: 'pillows', color: bearingColour },
      ];
      return {
        warnings,
        checks: [
          {
            label: L('Ремъците срещу умора', 'The belts against fatigue'),
            formula: 'H ∝ (F₁ + F_b)^−11',
            stress: BELT_REQUIRED,
            limit: belt.hours,
            unit: 'h',
            safety: belt.hours / BELT_REQUIRED,
            required: 1,
            note: L(`Нужно: ${nb(BELT_REQUIRED, 0)} h; топлина: ×${nb(belt.tempFactor, 2)}`, `Required: ${BELT_REQUIRED.toFixed(0)} h; heat: ×${belt.tempFactor.toFixed(2)}`),
          },
          {
            label: L('Предният лагер 208', 'The front bearing 208'),
            formula: 'L10h = 10⁶/(60·n)·(C/P)³',
            stress: L10H_REQUIRED,
            limit: s.lifeFront,
            unit: 'h',
            safety: s.lifeFront / L10H_REQUIRED,
            required: 1,
          },
          {
            label: L('Валът на вентилатора срещу умора', 'The fan shaft against fatigue'),
            formula: 'σa = M / W ≤ σD',
            stress: shaft.sigmaA,
            limit: shaft.sigmaD,
            unit: 'MPa',
            safety: shaft.S,
            required: S_REQUIRED,
          },
        ],
        values: [
          { label: L(`Върхова сила на ремък: по ø${d.cfg.d1} / по ø${d.cfg.d2}`, `Peak force on a belt: over ø${d.cfg.d1} / over ø${d.cfg.d2}`), value: `${nb(belt.peak[0], 0)} / ${nb(belt.peak[1], 0)} N` },
          { label: L('Обиколки на ремъка в час', 'Rounds of a belt per hour'), value: nb(belt.passes, 0) },
          { label: L('Живот на ремъците', 'Life of the belts'), value: `${nb(belt.hours, 0)} h (${lt(cyclesText(belt.bends))})` },
          { label: L('Резерв на сцеплението', 'Reserve of the grip'), value: Number.isFinite(s.slipSafety) ? `${nb(s.slipSafety, 2)}` : '∞' },
          { label: L('Преден лагер L10h', 'Front bearing L10h'), value: `${nb(s.lifeFront, 0)} h` },
          { label: L('Валът при лагера: σa / τm / σD', 'The shaft at the bearing: σa / τm / σD'), value: `${nb(shaft.sigmaA, 1)} / ${nb(shaft.tauM, 1)} / ${nb(shaft.sigmaD, 0)} MPa` },
        ],
        plots: [
          tensionPlot(d, f, power, temp),
          wohlerPlot(
            L(`Валът ø${BORE.fan} на вентилатора при предния лагер: σa – N`, `The ø${BORE.fan} fan shaft at the front bearing: σa – N`),
            [{ label: L('ръбът на лагерния пръстен', 'the edge of the bearing ring'), sigmaD: shaft.sigmaD, ND: SHAFT_ND, k: SHAFT_K, sigmaMax: 430, color: '#3c9dff' }],
            [{ label: L('от опъването', 'from the tension'), sigmaA: Math.max(shaft.sigmaA, 0.5), color: shaftColour, curve: 0 }],
          ),
        ],
        marks,
      };
    },
  };
}
