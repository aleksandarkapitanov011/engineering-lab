/**
 * Fatigue in the jaw coupling – two kinds side by side. The spider tires under a vibratory load: the torque of a pump
 * pulses a few times a turn (the vanes, the teeth or the pistons), and a radial offset squeezes and lets go every leg
 * once a turn. Polyurethane turns part of each cycle into heat, so DIN 740-2 checks the amplitude against the
 * vibratory torque T_KW of the catalogue, lowered by the temperature (St) and by the frequency (Sf = √(f/10)); the two
 * vibrations add up. The steel tires in rotating bending: the force of the offset stands still and the pump shaft
 * turns through it, so every fibre at the end of its keyway goes from tension to compression once a turn (DIN 743).
 */
import {
  axialSectionModulus,
  elastomerTemperatureFactor,
  goodmanAmplitude,
  partEnduranceLimit,
  polarSectionModulus,
  sizeFactor,
  surfaceFactor,
  vibrationFrequencyFactor,
  wohlerLife,
} from '../../core/engineering';
import type { LabWarning, LText, StressPlot, StudyDef, StudyMark } from '../../core/types';
import { lt } from '../../i18n';
import { FAILURE_COLORS, NEAR_COLOR, SAFE_COLOR, wohlerPlot } from '../common/study';
import { legStiffness } from './closeup';
import { stressModel } from './stress';
import { BORE, RM, type CouplingJoint } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');

/** Vibratory torque the spider takes for ever at 10 Hz and 20 °C, as a share of T_KN (typical catalogue ratio). */
export const TKW_SHARE = 0.26;
/** The driven pumps: the pulsation of their torque (± share of T) and the pulses in one turn. */
export const PUMPS = [
  { name: L('центробежна (6 лопатки)', 'centrifugal (6 vanes)'), share: 0.03, pulses: 6 },
  { name: L('зъбна (9 зъба)', 'gear (9 teeth)'), share: 0.08, pulses: 9 },
  { name: L('бутална (3 бутала)', 'piston (3 pistons)'), share: 0.25, pulses: 3 },
];
/** The pump shaft: 1.4021+QT700 – tensile strength, rotating bending endurance limit of a polished specimen, MPa. */
export const PUMP_STEEL = { Rm: 750, sigmaBW: 330 };
/** Notch factor of the end of a keyway in bending (DIN 743-2 for this Rm), the turned surface Rz 16. */
export const BETA_KEYWAY = 2.6;
export const RZ_SHAFT = 16;
/** Knee and slope of the Wöhler curve of a notched steel part (FKM), the required safety. */
export const SHAFT_ND = 1e6;
export const SHAFT_K = 5;
export const S_REQUIRED = 1.5;

/** The spider and the pump shaft for the pump type, the radial offset (mm) and the spider temperature (°C). */
export function fatigueOf(j: CouplingJoint, pump: number, radial: number, tempC: number) {
  const rpm = j.cfg.rpm;
  const pt = PUMPS[Math.min(PUMPS.length - 1, Math.max(0, Math.round(pump)))];
  const St = elastomerTemperatureFactor(tempC);
  const TKW = TKW_SHARE * j.grade.TKN;
  // The pulsation of the pump: amplitude and frequency.
  const fPump = (pt.pulses * rpm) / 60;
  const TW = pt.share * j.T;
  const SfPump = vibrationFrequencyFactor(fPump);
  // The offset: every leg swings by ±k·e once a turn – the torque that would swing the three legs as much.
  const fTurn = rpm / 60;
  const legSwing = legStiffness(j) * radial;
  const Te = (3 * legSwing * RM) / 1000;
  const SfTurn = vibrationFrequencyFactor(fTurn);
  const usePump = (TW * St * SfPump) / TKW;
  const useOffset = (Te * St * SfTurn) / TKW;
  const use = usePump + useOffset;
  // The pump shaft at the end of its keyway towards the bearing: the moment of the offset force, the steady torque.
  const m = stressModel(j, j.cfg.power, 1, radial);
  const sigmaA = m.pumpShaft.momentAt(m.keyB[1]) / axialSectionModulus(BORE.pump);
  const tauM = (j.T * 1000) / polarSectionModulus(BORE.pump);
  const K2 = sizeFactor(BORE.pump);
  const KF = surfaceFactor(RZ_SHAFT, PUMP_STEEL.Rm);
  // The nominal stress against the endurance limit of the part: the notch, the size and the surface lower it.
  const sigmaD = goodmanAmplitude(partEnduranceLimit(PUMP_STEEL.sigmaBW, BETA_KEYWAY, K2, KF), Math.sqrt(3) * tauM, PUMP_STEEL.Rm);
  const N = wohlerLife(sigmaA, sigmaD, SHAFT_ND, SHAFT_K);
  return {
    pump: pt,
    St,
    TKW,
    spider: { fPump, TW, SfPump, fTurn, legSwing, Te, SfTurn, usePump, useOffset, use },
    shaft: { Fmis: m.s.Fmis, sigmaA, tauM, K2, KF, sigmaD, N, S: sigmaA > 1e-6 ? sigmaD / sigmaA : Infinity },
  };
}

type Fatigue = ReturnType<typeof fatigueOf>;

/** The amplitude the spider takes against the frequency, log f, with the two vibrations of the drive on it. */
function amplitudePlot(f: Fatigue): StressPlot {
  return {
    label: L('Допустима амплитуда на момента срещу честотата', 'Allowed torque amplitude against the frequency'),
    draw(ctx, w, h) {
      const pad = { l: 46, r: 14, t: 26, b: 34 };
      const F0 = 1;
      const F1 = 1000;
      const top = 1.15 * f.TKW;
      const X = (fr: number): number => pad.l + (Math.log10(fr / F0) / Math.log10(F1 / F0)) * (w - pad.l - pad.r);
      const Y = (T: number): number => h - pad.b - (T / top) * (h - pad.t - pad.b);
      ctx.clearRect(0, 0, w, h);
      ctx.font = '11px system-ui, sans-serif';
      ctx.strokeStyle = 'rgba(154,166,178,0.25)';
      ctx.fillStyle = '#9aa6b2';
      ctx.textAlign = 'center';
      for (const fr of [1, 10, 100, 1000]) {
        ctx.beginPath();
        ctx.moveTo(X(fr), pad.t);
        ctx.lineTo(X(fr), h - pad.b);
        ctx.stroke();
        ctx.fillText(String(fr), X(fr), h - pad.b + 14);
      }
      ctx.textAlign = 'right';
      const step = top > 60 ? 20 : 10;
      for (let T = 0; T <= top; T += step) {
        ctx.beginPath();
        ctx.moveTo(pad.l, Y(T));
        ctx.lineTo(w - pad.r, Y(T));
        ctx.stroke();
        ctx.fillText(String(T), pad.l - 4, Y(T) + 4);
      }
      ctx.strokeStyle = '#9aa6b2';
      ctx.beginPath();
      ctx.moveTo(pad.l, pad.t);
      ctx.lineTo(pad.l, h - pad.b);
      ctx.lineTo(w - pad.r, h - pad.b);
      ctx.stroke();
      ctx.textAlign = 'left';
      ctx.fillText(lt(L('T_W, N·m', 'T_W, N·m')), pad.l + 4, pad.t - 10);
      ctx.textAlign = 'right';
      ctx.fillText(lt(L('f, Hz', 'f, Hz')), w - pad.r, h - pad.b + 28);
      const curve = (St: number, color: string, dashed: boolean, text: string): void => {
        ctx.strokeStyle = color;
        ctx.lineWidth = dashed ? 1.4 : 2.2;
        ctx.setLineDash(dashed ? [5, 4] : []);
        ctx.beginPath();
        for (let k = 0; k <= 80; k++) {
          const fr = F0 * (F1 / F0) ** (k / 80);
          const y = Y(f.TKW / (St * vibrationFrequencyFactor(fr)));
          if (k) ctx.lineTo(X(fr), y);
          else ctx.moveTo(X(fr), y);
        }
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.lineWidth = 1;
        ctx.fillStyle = color;
        ctx.textAlign = 'left';
        ctx.fillText(text, X(1.2), Y(f.TKW / St) - 5);
      };
      curve(1, '#9aa6b2', true, lt(L(`T_KW = ${nb(f.TKW, 0)} N·m при 20 °C`, `T_KW = ${f.TKW.toFixed(0)} N·m at 20 °C`)));
      if (f.St > 1) curve(f.St, '#3c9dff', false, lt(L(`при St = ${nb(f.St, 2)}`, `at St = ${f.St.toFixed(2)}`)));
      else curve(1, '#3c9dff', false, '');
      const s = f.spider;
      const point = (fr: number, T: number, use: number, text: string, below: boolean): void => {
        const color = use >= 1 ? FAILURE_COLORS.fracture : use >= 0.8 ? NEAR_COLOR : SAFE_COLOR;
        const x = X(fr);
        const y = Y(Math.min(top, T));
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, y, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.textAlign = x > w * 0.75 ? 'right' : 'left';
        ctx.fillText(text, x + (x > w * 0.75 ? -7 : 7), below ? y + 16 : y - 7);
      };
      if (s.Te > 0) point(s.fTurn, s.Te, s.useOffset, lt(L(`несъосност ${nb(s.Te, 1)} N·m – ${nb(100 * s.useOffset, 0)} %`, `offset ${s.Te.toFixed(1)} N·m – ${(100 * s.useOffset).toFixed(0)} %`)), true);
      point(s.fPump, s.TW, s.usePump, lt(L(`помпа ${nb(s.TW, 1)} N·m – ${nb(100 * s.usePump, 0)} %`, `pump ${s.TW.toFixed(1)} N·m – ${(100 * s.usePump).toFixed(0)} %`)), false);
      ctx.fillStyle = s.use >= 1 ? FAILURE_COLORS.fracture : '#9aa6b2';
      ctx.textAlign = 'right';
      ctx.fillText(lt(L(`общо ${nb(100 * s.use, 0)} %`, `together ${(100 * s.use).toFixed(0)} %`)), w - pad.r, pad.t - 10);
    },
  };
}

/** The force on the most loaded driving leg over one turn: the pulses of the pump on the slow swing of the offset. */
function legPlot(j: CouplingJoint, f: Fatigue): StressPlot {
  return {
    label: L('Сила на един крак за един оборот', 'Force on one leg over one turn'),
    draw(ctx, w, h) {
      const pad = { l: 46, r: 14, t: 26, b: 34 };
      const F = (a: number): number => j.legF + (f.spider.TW * 1000 * Math.sin(f.pump.pulses * a)) / (3 * RM) + f.spider.legSwing * Math.cos(a);
      const amp = (f.spider.TW * 1000) / (3 * RM) + f.spider.legSwing;
      const lo = Math.max(0, j.legF - 1.25 * amp - 50);
      const hi = j.legF + 1.25 * amp + 50;
      const X = (a: number): number => pad.l + (a / (2 * Math.PI)) * (w - pad.l - pad.r);
      const Y = (v: number): number => h - pad.b - ((v - lo) / (hi - lo)) * (h - pad.t - pad.b);
      ctx.clearRect(0, 0, w, h);
      ctx.font = '11px system-ui, sans-serif';
      ctx.strokeStyle = 'rgba(154,166,178,0.25)';
      ctx.fillStyle = '#9aa6b2';
      ctx.textAlign = 'center';
      for (let d = 0; d <= 360; d += 90) {
        ctx.beginPath();
        ctx.moveTo(X((d * Math.PI) / 180), pad.t);
        ctx.lineTo(X((d * Math.PI) / 180), h - pad.b);
        ctx.stroke();
        ctx.fillText(`${d}°`, X((d * Math.PI) / 180), h - pad.b + 14);
      }
      ctx.strokeStyle = '#9aa6b2';
      ctx.beginPath();
      ctx.moveTo(pad.l, pad.t);
      ctx.lineTo(pad.l, h - pad.b);
      ctx.lineTo(w - pad.r, h - pad.b);
      ctx.stroke();
      ctx.textAlign = 'right';
      for (const v of [lo, j.legF, hi]) ctx.fillText(nb(v, 0), pad.l - 4, Y(v) + 4);
      ctx.textAlign = 'left';
      ctx.fillText(lt(L('F, N', 'F, N')), pad.l + 4, pad.t - 10);
      ctx.strokeStyle = '#9aa6b2';
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(pad.l, Y(j.legF));
      ctx.lineTo(w - pad.r, Y(j.legF));
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = '#ff9a3c';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let k = 0; k <= 360; k++) {
        const a = (k * Math.PI) / 180;
        if (k) ctx.lineTo(X(a), Y(F(a)));
        else ctx.moveTo(X(a), Y(F(a)));
      }
      ctx.stroke();
      ctx.lineWidth = 1;
      ctx.fillStyle = '#ff9a3c';
      ctx.textAlign = 'right';
      ctx.fillText(
        lt(L(`средно ${nb(j.legF, 0)} N, ±${nb(amp, 0)} N`, `mean ${j.legF.toFixed(0)} N, ±${amp.toFixed(0)} N`)),
        w - pad.r,
        pad.t - 10,
      );
    },
  };
}

export function createFatigue(j: CouplingJoint): StudyDef {
  const pumpName = (v: number): LText => PUMPS[Math.min(PUMPS.length - 1, Math.max(0, Math.round(v)))].name;
  return {
    title: L('Умора на звездата и вала', 'Fatigue of the spider and the shaft'),
    intro: L(
      'Две умори една до друга. Звездата се уморява от трептения: моментът на помпата пулсира няколко пъти на оборот, а несъосността мачка и отпуска всеки крак веднъж на оборот. Полиуретанът превръща част от всеки цикъл в топлина – затова допустимата амплитуда пада с температурата и с честотата. Валът на помпата се върти през неподвижната сила на несъосността и всяко влакно в края на канала минава от опън в натиск веднъж на оборот.',
      'Two kinds of fatigue side by side. The spider tires from vibration: the torque of the pump pulses a few times a turn, and an offset squeezes and lets go every leg once a turn. Polyurethane turns part of each cycle into heat – so the amplitude it takes falls with the temperature and with the frequency. The pump shaft turns through the still force of the offset, and every fibre at the end of the keyway goes from tension to compression once a turn.',
    ),
    view: { target: [10, 0, 0], dir: [0.3, 0.4, 1], radius: 85 },
    plotsTitle: L('Амплитудите на звездата и силата на един крак', 'The amplitudes on the spider and the force on one leg'),
    note: L(
      `По DIN 740-2: T_W·St·Sf ≤ T_KW. T_KW е амплитудата, която звездата носи безкрайно при 10 Hz и 20 °C – тук около ${Math.round(100 * TKW_SHARE)} % от T_KN (${nb(TKW_SHARE * j.grade.TKN, 0)} N·m). Sf = √(f/10): лопатките на помпата пулсират бързо и затова и малката им амплитуда тежи. Двете трептения се събират. Валът на помпата е от 1.4021: краят на канала (βk = ${nb(BETA_KEYWAY, 1)}), ø${BORE.pump} и стругованата повърхност свалят σbW = ${PUMP_STEEL.sigmaBW} MPa по DIN 743.`,
      `After DIN 740-2: T_W·St·Sf ≤ T_KW. T_KW is the amplitude the spider takes for ever at 10 Hz and 20 °C – here about ${Math.round(100 * TKW_SHARE)} % of T_KN (${(TKW_SHARE * j.grade.TKN).toFixed(0)} N·m). Sf = √(f/10): the vanes of the pump pulse fast, so even their small amplitude counts. The two vibrations add up. The pump shaft is 1.4021: the end of the keyway (βk = ${BETA_KEYWAY.toFixed(1)}), ø${BORE.pump} and the turned surface lower σbW = ${PUMP_STEEL.sigmaBW} MPa after DIN 743.`,
    ),
    params: [
      { id: 'pump', label: L('Помпа', 'Pump'), kind: 'choice', options: PUMPS.map((_, i) => i), default: 0, format: (v) => lt(pumpName(v)) },
      { id: 'radial', label: L('Радиална несъосност ΔKr', 'Radial offset ΔKr'), kind: 'range', min: 0, max: 0.4, step: 0.01, default: j.cfg.radial, format: (v) => `${nb(v, 2)} mm` },
      { id: 'temp', label: L('Температура на звездата', 'Temperature of the spider'), kind: 'range', min: 20, max: 80, step: 5, default: j.cfg.tempC, format: (v) => `${nb(v, 0)} °C` },
    ],
    presets: [
      { label: L('Моделът', 'The model'), values: { pump: 0, radial: j.cfg.radial, temp: j.cfg.tempC } },
      { label: L('Допустимата несъосност', 'The allowed offset'), values: { pump: 0, radial: Number(j.allowRadial.toFixed(2)), temp: j.cfg.tempC } },
      { label: L('Бутална помпа', 'A piston pump'), values: { pump: 2, radial: 0, temp: j.cfg.tempC } },
      { label: L('Бутална помпа, несъосност 0,17 mm', 'A piston pump, 0.17 mm offset'), values: { pump: 2, radial: 0.17, temp: j.cfg.tempC } },
      { label: L('Бутална помпа при 80 °C', 'A piston pump at 80 °C'), values: { pump: 2, radial: 0, temp: 80 } },
      { label: L('Зъбна помпа', 'A gear pump'), values: { pump: 1, radial: 0, temp: j.cfg.tempC } },
    ],
    evaluate(v) {
      const f = fatigueOf(j, v.pump ?? 0, v.radial ?? j.cfg.radial, v.temp ?? j.cfg.tempC);
      const s = f.spider;
      const sh = f.shaft;
      const warnings: LabWarning[] = [];
      if (s.use >= 1) {
        warnings.push({
          level: 'error',
          text: L(
            `Звездата е натоварена ${nb(100 * s.use, 0)} % от трайната си амплитуда (помпата ${nb(100 * s.usePump, 0)} % + несъосността ${nb(100 * s.useOffset, 0)} %). Краката греят повече, отколкото могат да отдадат, напукват се в основата си и се изтриват – звездата ще издържи месеци, не години.`,
            `The spider is loaded to ${(100 * s.use).toFixed(0)} % of the amplitude it takes for ever (the pump ${(100 * s.usePump).toFixed(0)} % + the offset ${(100 * s.useOffset).toFixed(0)} %). The legs warm up more than they can shed, crack at their roots and wear – the spider will last months, not years.`,
          ),
        });
        if (s.usePump < 1 && s.useOffset < 1 && s.useOffset > 0)
          warnings.push({
            level: 'info',
            text: L(
              'Всяко от двете трептения само е в границата – заедно не. Затова при бутална помпа съосността се прави по-точно от допуска в каталога.',
              'Each of the two vibrations is within the limit alone – together not. So with a piston pump the alignment is made finer than the catalogue allows.',
            ),
          });
      } else if (s.use >= 0.8) {
        warnings.push({
          level: 'warn',
          text: L(
            `Звездата е натоварена ${nb(100 * s.use, 0)} % от трайната си амплитуда – малък резерв: при по-топло помещение или повече несъосност ще започне да се уморява.`,
            `The spider is loaded to ${(100 * s.use).toFixed(0)} % of the amplitude it takes for ever – a small margin: in a warmer room or with more offset it will begin to tire.`,
          ),
        });
      }
      if (Number.isFinite(sh.N)) {
        warnings.push({
          level: 'error',
          text: L(
            `Валът на помпата ще се скъса от умора в края на канала след около ${nb(sh.N / 1e6, 1)} млн. оборота.`,
            `The pump shaft will break from fatigue at the end of its keyway after about ${(sh.N / 1e6).toFixed(1)} million turns.`,
          ),
        });
      }
      if (!warnings.length) {
        warnings.push({
          level: 'ok',
          text: !Number.isFinite(sh.S) ? L(
            `Звездата носи ${nb(100 * s.use, 0)} % от трайната си амплитуда. Без несъосност валът на помпата изобщо не се огъва – носи само постоянния момент. Сложи несъосност, за да видиш колко малко я усеща стоманата.`,
            `The spider carries ${(100 * s.use).toFixed(0)} % of the amplitude it takes for ever. With no offset the pump shaft does not bend at all – it carries only the steady torque. Add an offset to see how little the steel feels it.`,
          ) : L(
            `Звездата носи ${nb(100 * s.use, 0)} % от трайната си амплитуда, валът на помпата е ${nb(sh.S, 0)} пъти под трайната си якост. При съединителя умората е работа на звездата: стоманата почти не я усеща, а несъосността плащат звездата и лагерите.`,
            `The spider carries ${(100 * s.use).toFixed(0)} % of the amplitude it takes for ever, the pump shaft is ${sh.S.toFixed(0)} times below its endurance limit. In a coupling fatigue is the spider’s business: the steel hardly feels it, and the offset is paid for by the spider and the bearings.`,
          ),
        });
      }
      const spiderColour = s.use >= 1 ? FAILURE_COLORS.fracture : s.use >= 0.8 ? NEAR_COLOR : SAFE_COLOR;
      const shaftColour = Number.isFinite(sh.N) ? FAILURE_COLORS.fracture : sh.S >= S_REQUIRED ? SAFE_COLOR : NEAR_COLOR;
      const marks: StudyMark[] = [
        { partId: 'spider', color: spiderColour },
        { partId: 'pumpShaft', color: shaftColour },
      ];
      return {
        warnings,
        checks: [
          {
            label: L('Звездата срещу трептенията', 'The spider against the vibration'),
            formula: 'Σ T_W·St·Sf ≤ T_KW',
            stress: s.use * f.TKW,
            limit: f.TKW,
            unit: 'N·m',
            safety: 1 / Math.max(s.use, 1e-9),
            required: 1,
            note: L(`St = ${nb(f.St, 2)}; Sf = ${nb(s.SfPump, 2)} (помпа) / ${nb(s.SfTurn, 2)} (несъосност)`, `St = ${f.St.toFixed(2)}; Sf = ${s.SfPump.toFixed(2)} (pump) / ${s.SfTurn.toFixed(2)} (offset)`),
          },
          {
            label: L('Валът на помпата срещу умора', 'The pump shaft against fatigue'),
            formula: 'σa = M / W ≤ σD',
            stress: sh.sigmaA,
            limit: sh.sigmaD,
            unit: 'MPa',
            safety: sh.S,
            required: S_REQUIRED,
          },
        ],
        values: [
          { label: L('Помпа', 'Pump'), value: lt(f.pump.name) },
          { label: L('Пулсация на момента T_W, честота', 'Pulsation of the torque T_W, frequency'), value: `±${nb(s.TW, 1)} N·m, ${nb(s.fPump, 0)} Hz` },
          { label: L('Люлеене на крак от несъосността, честота', 'Swing of a leg from the offset, frequency'), value: `±${nb(s.legSwing, 0)} N (${nb(s.Te, 1)} N·m), ${nb(s.fTurn, 1)} Hz` },
          { label: L('Трайна амплитуда T_KW / при St', 'Vibratory torque T_KW / at St'), value: `${nb(f.TKW, 0)} / ${nb(f.TKW / f.St, 0)} N·m` },
          { label: L('Използване: помпа + несъосност', 'Use: pump + offset'), value: `${nb(100 * s.usePump, 0)} % + ${nb(100 * s.useOffset, 0)} % = ${nb(100 * s.use, 0)} %` },
          { label: L('Сила на несъосността в лагерите', 'Force of the offset on the bearings'), value: `${nb(sh.Fmis, 0)} N` },
          { label: L('Валът: σa / τm / σD', 'The shaft: σa / τm / σD'), value: `${nb(sh.sigmaA, 1)} / ${nb(sh.tauM, 1)} / ${nb(sh.sigmaD, 0)} MPa` },
        ],
        plots: [
          amplitudePlot(f),
          legPlot(j, f),
          wohlerPlot(
            L(`Валът ø${BORE.pump} на помпата при канала: σa – N`, `The ø${BORE.pump} pump shaft at the keyway: σa – N`),
            [{ label: L('краят на канала', 'the end of the keyway'), sigmaD: sh.sigmaD, ND: SHAFT_ND, k: SHAFT_K, sigmaMax: 500, color: '#3c9dff' }],
            [{ label: L('при несъосността', 'at the offset'), sigmaA: Math.max(sh.sigmaA, 0.5), color: shaftColour, curve: 0 }],
          ),
        ],
        marks,
      };
    },
  };
}
