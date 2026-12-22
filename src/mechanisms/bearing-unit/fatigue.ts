/**
 * Fatigue in the bearing arrangement – two kinds side by side. The raceways tire under the rolling elements that
 * run over them: the basic rating life L10 = (C/P)^p has no endurance limit, and it is a statistical life – the
 * reliability factor a1 (ISO 281) gives the life that more than 90 % of the bearings reach. The shaft tires in
 * rotating bending at the ø40/ø35 step behind bearing B: below its endurance limit (DIN 743: the shoulder, the size
 * and the surface lower that of a smooth specimen) it lasts for ever.
 */
import {
  axialSectionModulus,
  bearingL10h,
  goodmanAmplitude,
  partEnduranceLimit,
  polarSectionModulus,
  reliabilityFactor,
  sizeFactor,
  surfaceFactor,
  wohlerLife,
} from '../../core/engineering';
import type { LabWarning, LText, StressPlot, StudyDef, StudyMark } from '../../core/types';
import { lt } from '../../i18n';
import { cyclesText, FAILURE_COLORS, NEAR_COLOR, SAFE_COLOR, wohlerPlot } from '../common/study';
import { loadForLife, loadOf } from './forces';
import { stressModel } from './stress';
import { BEARING_A, DIA, LIFE_TARGET, zFor, type UnitJoint } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');
/** Thousands grouped: a space in Bulgarian, a comma in English. */
const group = (v: number, sep: string): string => Math.round(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, sep);
/** A life in hours, to the hundred above 1000 h. */
const hours = (h: number): LText => {
  if (h > 1e6) return L('> 10⁶ h', '> 10⁶ h');
  const r = h >= 1000 ? Math.round(h / 100) * 100 : Math.round(h);
  return L(`${group(r, ' ')} h`, `${group(r, ',')} h`);
};

/** C45+QT: tensile and yield strength, rotating bending endurance limit of a polished specimen, MPa. */
export const C45 = { Rm: 700, Re: 430, sigmaBW: 350 };
/** Notch factor of the ø40/ø35 shoulder with a fillet r = 1 in bending (Kt ≈ 1.9, notch sensitivity of C45). */
export const BETA_SHOULDER = 1.75;
/** The step is turned, Rz 16. */
export const RZ_STEP = 16;
/** Knee and slope of the Wöhler curve of a notched steel part (FKM). */
export const SHAFT_ND = 1e6;
export const SHAFT_K = 5;
/** Required safety of the shaft against fatigue. */
export const S_REQUIRED = 1.5;
/** Reliabilities the study offers, %. */
export const RELIABILITIES = [90, 95, 99];

/** The two bearings and the step behind B at the power P (kW) and the reliability R (%). */
export function fatigueOf(j: UnitJoint, power: number, R: number) {
  const s = loadOf(j, power, 1);
  const a1 = reliabilityFactor(R);
  const rpm = j.cfg.rpm;
  const bSpec = s.B.spec;
  const bearings = [
    { name: 'A', kind: 'ball' as const, C: BEARING_A.C, P: s.A.P },
    { name: 'B', kind: bSpec.kind, C: bSpec.C, P: s.B.P },
  ].map((b) => {
    const L10h = b.P > 0 ? bearingL10h(b.C, b.P, b.kind, rpm) : Infinity;
    // The load that gives the target life with this reliability: L10h must reach LIFE_TARGET / a1.
    const allowed = loadForLife(b.C, b.kind, rpm, LIFE_TARGET / a1);
    return { ...b, L10h, Ln: a1 * L10h, allowed, S: allowed / Math.max(b.P, 1e-9) };
  });
  // The step: the bending stands still and the shaft turns through it; the steady torque is the mean stress.
  const Z = zFor(j.cfg.c);
  const m = stressModel(j, power, 1);
  const sigmaA = m.moment(Z.step5) / axialSectionModulus(DIA.end);
  const tauM = (s.T * 1000) / polarSectionModulus(DIA.end);
  const K2 = sizeFactor(DIA.end);
  const KF = surfaceFactor(RZ_STEP, C45.Rm);
  const sigmaD = goodmanAmplitude(partEnduranceLimit(C45.sigmaBW, BETA_SHOULDER, K2, KF), Math.sqrt(3) * tauM, C45.Rm);
  const N = wohlerLife(sigmaA, sigmaD, SHAFT_ND, SHAFT_K);
  return { a1, R, bearings, step: { sigmaA, tauM, K2, KF, sigmaD, N, S: sigmaD / Math.max(sigmaA, 1e-9) } };
}

type Fatigue = ReturnType<typeof fatigueOf>;

/** Life against load in log–log axes: straight lines of slope −p, no knee – the raceways have no endurance limit. */
function lifePlot(j: UnitJoint, f: Fatigue): StressPlot {
  const colours = ['#3c9dff', '#ff9a3c'];
  return {
    label: L('Живот на лагерите срещу товара', 'Life of the bearings against the load'),
    draw(ctx, w, h) {
      const pad = { l: 46, r: 14, t: 26, b: 34 };
      const P0 = 0.5;
      const P1 = 50; // kN
      const H0 = 100;
      const H1 = 1e7; // h
      const X = (P: number): number => pad.l + ((Math.log10(P) - Math.log10(P0)) / (Math.log10(P1) - Math.log10(P0))) * (w - pad.l - pad.r);
      const Y = (hh: number): number => h - pad.b - ((Math.log10(hh) - Math.log10(H0)) / (Math.log10(H1) - Math.log10(H0))) * (h - pad.t - pad.b);
      ctx.clearRect(0, 0, w, h);
      ctx.font = '11px system-ui, sans-serif';
      ctx.strokeStyle = 'rgba(154,166,178,0.25)';
      ctx.fillStyle = '#9aa6b2';
      ctx.textAlign = 'center';
      for (const P of [0.5, 1, 2, 5, 10, 20, 50]) {
        ctx.beginPath();
        ctx.moveTo(X(P), pad.t);
        ctx.lineTo(X(P), h - pad.b);
        ctx.stroke();
        ctx.fillText(nb(P, P < 1 ? 1 : 0), X(P), h - pad.b + 14);
      }
      ctx.textAlign = 'right';
      for (let e = 2; e <= 7; e++) {
        ctx.beginPath();
        ctx.moveTo(pad.l, Y(10 ** e));
        ctx.lineTo(w - pad.r, Y(10 ** e));
        ctx.stroke();
        ctx.fillText(`10${'⁰¹²³⁴⁵⁶⁷⁸⁹'[e]}`, pad.l - 4, Y(10 ** e) + 4);
      }
      ctx.strokeStyle = '#9aa6b2';
      ctx.beginPath();
      ctx.moveTo(pad.l, pad.t);
      ctx.lineTo(pad.l, h - pad.b);
      ctx.lineTo(w - pad.r, h - pad.b);
      ctx.stroke();
      ctx.textAlign = 'left';
      ctx.fillText(lt(L('L10h, h', 'L10h, h')), pad.l + 4, pad.t - 10);
      ctx.textAlign = 'right';
      ctx.fillText(lt(L('P, kN', 'P, kN')), w - pad.r, h - pad.b + 28);
      // The target with this reliability: L10h must reach LIFE_TARGET / a1.
      const need = LIFE_TARGET / f.a1;
      ctx.strokeStyle = '#ff5a3c';
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(pad.l, Y(need));
      ctx.lineTo(w - pad.r, Y(need));
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#ff5a3c';
      ctx.textAlign = 'left';
      ctx.fillText(lt(L(`нужни ${lt(hours(need))} за ${f.R} %`, `${lt(hours(need))} needed for ${f.R} %`)), pad.l + 6, Y(need) - 5);
      f.bearings.forEach((b, i) => {
        ctx.save();
        ctx.beginPath();
        ctx.rect(pad.l, pad.t, w - pad.l - pad.r, h - pad.t - pad.b);
        ctx.clip();
        ctx.strokeStyle = colours[i];
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        for (let k = 0; k <= 60; k++) {
          const P = P0 * (P1 / P0) ** (k / 60);
          const yy = Y(bearingL10h(b.C, P * 1000, b.kind, j.cfg.rpm));
          if (k) ctx.lineTo(X(P), yy);
          else ctx.moveTo(X(P), yy);
        }
        ctx.stroke();
        ctx.restore();
        ctx.lineWidth = 1;
        ctx.fillStyle = colours[i];
        ctx.textAlign = 'right';
        ctx.fillText(`${b.name}: C = ${nb(b.C / 1000, 1)} kN, p = ${b.kind === 'ball' ? '3' : '10/3'}`, w - pad.r, pad.t - 10 + i * 14);
        if (b.P > 0) {
          const x = X(Math.min(P1, Math.max(P0, b.P / 1000)));
          const y = Y(Math.min(H1, Math.max(H0, b.L10h)));
          ctx.beginPath();
          ctx.arc(x, y, 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.textAlign = 'left';
          ctx.fillText(`${b.name}: ${lt(hours(b.L10h))}`, x + 7, y - 7);
        }
      });
    },
  };
}

export function createFatigue(j: UnitJoint): StudyDef {
  return {
    title: L('Умора на лагерите и вала', 'Fatigue of the bearings and the shaft'),
    intro: L(
      'Две умори една до друга. Всяко място на пътя в лагера се натоварва при всяко минаване на сачма или ролка – милиони пъти; пътят се изронва, и то без трайна якост: животът пада с товара по права линия. Валът се върти през неподвижното огъване и всяко влакно на стъпалото зад лагер B минава от опън в натиск веднъж на оборот – но под трайната си якост той издържа вечно.',
      'Two kinds of fatigue side by side. Every spot of a raceway is loaded each time a ball or roller passes – millions of times; the raceway flakes, and with no endurance limit: the life falls with the load along a straight line. The shaft turns through the still bending and every fibre of the step behind bearing B goes from tension to compression once a turn – but below its endurance limit it lasts for ever.',
    ),
    plotsTitle: L('Живот на лагерите и крива на Wöhler на стъпалото', 'Life of the bearings and the Wöhler curve of the step'),
    note: L(
      `Животът L10 е статистически: 10 % от еднаквите лагери се изронват по-рано. За по-голяма надеждност животът се умножава с a1 (ISO 281): 0,64 при 95 %, 0,25 при 99 %. Стъпалото: гладкият образец от C45 издържа σbW = ${C45.sigmaBW} MPa, рамото (βk = ${nb(BETA_SHOULDER, 2)}), ø${DIA.end} и стругованата повърхност го свалят по DIN 743.`,
      `The L10 life is statistical: 10 % of identical bearings flake earlier. For a higher reliability the life is multiplied by a1 (ISO 281): 0.64 at 95 %, 0.25 at 99 %. The step: a smooth C45 specimen takes σbW = ${C45.sigmaBW} MPa, the shoulder (βk = ${BETA_SHOULDER.toFixed(2)}), ø${DIA.end} and the turned surface lower it after DIN 743.`,
    ),
    params: [
      { id: 'power', label: L('Мощност при същите обороти', 'Power at the same speed'), kind: 'range', min: 1, max: 60, step: 1, default: j.cfg.power, format: (v) => `${nb(v, 0)} kW` },
      { id: 'R', label: L('Надеждност', 'Reliability'), kind: 'choice', options: RELIABILITIES, default: 90, format: (v) => `${v} %` },
    ],
    presets: [
      { label: L('Моделът', 'The model'), values: { power: j.cfg.power, R: 90 } },
      { label: L('Моделът, 99 % надеждност', 'The model, 99 % reliability'), values: { power: j.cfg.power, R: 99 } },
      { label: L('Двойна мощност', 'Twice the power'), values: { power: 2 * j.cfg.power, R: 90 } },
      { label: L('Пет пъти мощността', 'Five times the power'), values: { power: 5 * j.cfg.power, R: 90 } },
    ],
    evaluate(v) {
      const f = fatigueOf(j, v.power ?? j.cfg.power, v.R ?? 90);
      const rpm = j.cfg.rpm;
      const warnings: LabWarning[] = [];
      for (const b of f.bearings) {
        if (b.S < 1) {
          warnings.push({
            level: 'error',
            text: L(
              `Лагер ${b.name}: L10h = ${lt(hours(b.L10h))}; при ${f.R} % надеждност ${lt(hours(b.Ln))} – под целта ${lt(hours(LIFE_TARGET))}. Пътищата му ще се изронят преди времето.`,
              `Bearing ${b.name}: L10h = ${lt(hours(b.L10h))}; at ${f.R} % reliability ${lt(hours(b.Ln))} – below the target of ${lt(hours(LIFE_TARGET))}. Its raceways will flake before their time.`,
            ),
          });
        }
      }
      const st = f.step;
      if (Number.isFinite(st.N)) {
        warnings.push({
          level: 'error',
          text: L(
            `Валът ще се скъса от умора на стъпалото зад лагер B след около ${lt(cyclesText(st.N))} оборота – при ${nb(rpm, 0)} min⁻¹ това са ${nb(st.N / rpm / 60, 0)} часа. Пукнатината тръгва от закръглението.`,
            `The shaft will break from fatigue at the step behind bearing B after about ${lt(cyclesText(st.N))} turns – at ${rpm.toFixed(0)} min⁻¹ that is ${(st.N / rpm / 60).toFixed(0)} hours. The crack starts at the fillet.`,
          ),
        });
      } else if (st.S < S_REQUIRED) {
        warnings.push({
          level: 'warn',
          text: L(
            `Стъпалото е под трайната си якост, но с малък резерв: S = ${nb(st.S, 2)} < ${nb(S_REQUIRED, 1)}.`,
            `The step is below its endurance limit, but with a small margin: S = ${st.S.toFixed(2)} < ${S_REQUIRED.toFixed(1)}.`,
          ),
        });
      }
      if (!warnings.length) {
        const [A, B] = f.bearings;
        warnings.push({
          level: 'ok',
          text: L(
            `При ${f.R} % надеждност лагерите стигат ${lt(hours(A.Ln))} (A) и ${lt(hours(B.Ln))} (B) – над ${lt(hours(LIFE_TARGET))}. Валът е под трайната си якост (S = ${nb(st.S, 1)}) и издържа неограничен брой обороти: ще се сменят лагерите, не валът.`,
            `At ${f.R} % reliability the bearings reach ${lt(hours(A.Ln))} (A) and ${lt(hours(B.Ln))} (B) – over ${lt(hours(LIFE_TARGET))}. The shaft is below its endurance limit (S = ${st.S.toFixed(1)}) and lasts for any number of turns: the bearings will be replaced, not the shaft.`,
          ),
        });
      }
      const colourOf = (S: number, broken: boolean): string => (broken ? FAILURE_COLORS.fracture : S >= 1.25 ? SAFE_COLOR : NEAR_COLOR);
      const [A, B] = f.bearings;
      const stepColour = Number.isFinite(st.N) ? FAILURE_COLORS.fracture : st.S >= S_REQUIRED ? SAFE_COLOR : NEAR_COLOR;
      const marks: StudyMark[] = [
        { partId: 'bearingA', color: colourOf(A.S, A.S < 1) },
        { partId: 'bearingB', color: colourOf(B.S, B.S < 1) },
        { partId: 'innerB', color: colourOf(B.S, B.S < 1) },
        { partId: 'shaft', color: stepColour },
      ];
      return {
        warnings,
        checks: [
          ...f.bearings.map((b) => ({
            label: L(`Лагер ${b.name} – живот при ${f.R} %`, `Bearing ${b.name} – life at ${f.R} %`),
            formula: 'P ≤ C / (60·n·L10h / (a1·10⁶))^(1/p)',
            stress: b.P,
            limit: b.allowed,
            unit: 'N',
            safety: b.S,
            required: 1,
            note: L(`a1 = ${nb(f.a1, 2)}; L10h = ${lt(hours(b.L10h))}`, `a1 = ${f.a1.toFixed(2)}; L10h = ${lt(hours(b.L10h))}`),
          })),
          {
            label: L('Стъпалото зад лагер B срещу умора', 'The step behind bearing B against fatigue'),
            formula: 'σa = M / W ≤ σD',
            stress: st.sigmaA,
            limit: st.sigmaD,
            unit: 'MPa',
            safety: st.S,
            required: S_REQUIRED,
          },
        ],
        values: [
          { label: L('Еквивалентен товар P A / B', 'Equivalent load P A / B'), value: `${nb(A.P, 0)} / ${nb(B.P, 0)} N` },
          { label: L('L10h A / B', 'L10h A / B'), value: `${lt(hours(A.L10h))} / ${lt(hours(B.L10h))}` },
          { label: L(`Живот при ${f.R} % (a1 = ${nb(f.a1, 2)}) A / B`, `Life at ${f.R} % (a1 = ${f.a1.toFixed(2)}) A / B`), value: `${lt(hours(A.Ln))} / ${lt(hours(B.Ln))}` },
          { label: L('Стъпалото: σa / τm', 'The step: σa / τm'), value: `${nb(st.sigmaA, 1)} / ${nb(st.tauM, 1)} MPa` },
          { label: L('Коефициенти βk / K2(d) / KF', 'Factors βk / K2(d) / KF'), value: `${nb(BETA_SHOULDER, 2)} / ${nb(st.K2, 3)} / ${nb(st.KF, 3)}` },
          { label: L('Трайна якост на стъпалото σD', 'Endurance limit of the step σD'), value: `${nb(st.sigmaD, 0)} MPa` },
          { label: L('Обороти до счупване на вала', 'Turns to fracture of the shaft'), value: lt(cyclesText(st.N)) },
        ],
        plots: [
          lifePlot(j, f),
          wohlerPlot(
            L('Стъпалото ø40/ø35: σa – N', 'The ø40/ø35 step: σa – N'),
            [
              { label: L('гладък образец', 'smooth specimen'), sigmaD: C45.sigmaBW, ND: SHAFT_ND, k: SHAFT_K, sigmaMax: C45.Re, color: '#9aa6b2', dashed: true },
              { label: L('стъпалото', 'the step'), sigmaD: st.sigmaD, ND: SHAFT_ND, k: SHAFT_K, sigmaMax: C45.Re, color: '#3c9dff' },
            ],
            [{ label: L('стъпалото', 'the step'), sigmaA: st.sigmaA, color: stepColour, curve: 1 }],
          ),
        ],
        marks,
      };
    },
  };
}
