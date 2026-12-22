/**
 * Fatigue of the bolt: the working load FA goes on and off (0 → FA → 0). While the plates stay clamped the bolt
 * feels only its share φ·FA of every change, so its stress amplitude is tiny; once they part it takes all of it.
 * The amplitude is read off the Wöhler curve of the thread (VDI 2230: σASV for a thread rolled before the heat
 * treatment, knee at 2·10⁶ cycles, slope k = 3; rolled after it, the curve lies higher).
 */
import { threadFatigueLimit, wohlerLife } from '../../core/engineering';
import type { LabWarning, LText, StudyDef } from '../../core/types';
import { lt } from '../../i18n';
import { cyclesText, FAILURE_COLORS, NEAR_COLOR, SAFE_COLOR, wohlerPlot } from '../common/study';
import { REQUIRED } from './forces';
import { FA, type Joint } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');

/** Knee and slope of the Wöhler curve of a bolt thread (VDI 2230). */
export const BOLT_ND = 2e6;
export const BOLT_K = 3;

/** The bolt under FA (N) going on and off with the preload Fv (N): amplitude and mean stress, MPa. */
export function boltCycle(j: Joint, FA: number, Fv: number) {
  const max = Math.max(Fv + j.phi * FA, FA);
  return { opens: FA * (1 - j.phi) >= Fv, sigmaA: (max - Fv) / (2 * j.As), sigmaM: (max + Fv) / (2 * j.As) };
}

/** Endurance limit of the thread, MPa: rolled before (σASV) or after the heat treatment (σASG, VDI 2230). */
export function threadLimit(j: Joint, Fv: number, rolledAfter: boolean): number {
  const asv = threadFatigueLimit(j.g.bolt.d);
  return rolledAfter ? (2 - Fv / (j.strength.Re * j.As)) * asv : asv;
}

export function createFatigue(j: Joint): StudyDef {
  const threadName = (after: boolean): LText =>
    after ? L('накатана след закаляване', 'rolled after hardening') : L('накатана преди закаляване', 'rolled before hardening');
  return {
    title: L('Умора на болта', 'Fatigue of the bolt'),
    intro: L(
      'Работната сила FA идва и си отива – при всяко налягане в цилиндъра, при всяко потегляне. Болтът се уморява не от голямата сила, а от промяната ѝ: от амплитудата σa. Докато плочите са стегнати, болтът усеща само малка част от FA. Намали стягането или увеличи FA, докато връзката се отвори – и виж какво става с живота на болта.',
      'The working load FA comes and goes – at every pressure stroke in a cylinder, at every start. A bolt is worn out by fatigue not from the high force but from its change: the amplitude σa. While the plates are clamped, the bolt feels only a small share of FA. Lower the preload or raise FA until the joint opens – and see what happens to the life of the bolt.',
    ),
    plotsTitle: L('Крива на Wöhler на резбата', 'Wöhler curve of the thread'),
    note: L(
      'Логаритмични оси. Отляво кривата е ограничена от провлачването, наклонената част (k = 3) стига до коляното при 2·10⁶ цикъла, надясно е трайната якост σD. Точката е амплитудата на болта; вертикалата под нея е броят цикли до счупване.',
      'Log axes. On the left the curve is cut off by yielding, the sloped part (k = 3) reaches the knee at 2·10⁶ cycles, to the right lies the endurance limit σD. The dot is the amplitude of the bolt; the vertical under it is the number of cycles to fracture.',
    ),
    section: true,
    view: { target: [0, -14, 0], dir: [0.15, 0.12, 1], radius: 40 },
    params: [
      { id: 'FA', label: L('Работна сила FA (0 → FA → 0)', 'Working load FA (0 → FA → 0)'), kind: 'range', min: 0.5, max: 35, step: 0.5, default: FA / 1000, format: (v) => `${nb(v, 1)} kN` },
      { id: 'preload', label: L('Предварително стягане', 'Preload'), kind: 'choice', options: [100, 70, 50, 30], default: 100, format: (v) => `${v} %` },
      { id: 'after', label: L('Резба', 'Thread'), kind: 'choice', options: [0, 1], default: 0, format: (v) => lt(threadName(v === 1)) },
    ],
    presets: [
      { label: L('Моделът', 'The model'), values: { FA: FA / 1000, preload: 100, after: 0 } },
      { label: L('Наполовина стегнат', 'Half tightened'), values: { FA: 20, preload: 50, after: 0 } },
      { label: L('Отворена връзка', 'An open joint'), values: { FA: 32, preload: 100, after: 0 } },
      { label: L('Накатана след закаляване', 'Rolled after hardening'), values: { FA: 20, preload: 50, after: 1 } },
    ],
    evaluate(v) {
      const FAN = (v.FA ?? FA / 1000) * 1000;
      const Fv = (j.preload * (v.preload ?? 100)) / 100;
      const after = v.after === 1;
      const c = boltCycle(j, FAN, Fv);
      const limits = [threadLimit(j, Fv, false), threadLimit(j, Fv, true)];
      const sigmaD = limits[after ? 1 : 0];
      const N = wohlerLife(c.sigmaA, sigmaD, BOLT_ND, BOLT_K);
      const S = sigmaD / c.sigmaA;
      /** The amplitude at which the highest stress reaches the yield strength: the left end of the curve. */
      const cap = (sD: number): number => Math.max(1.2 * sD, (j.strength.Re * j.As - Fv) / (2 * j.As));
      const curves = [false, true].map((a, i) => ({
        label: threadName(a),
        sigmaD: limits[i],
        ND: BOLT_ND,
        k: BOLT_K,
        sigmaMax: cap(limits[i]),
        color: i ? '#b48cff' : '#3c9dff',
        dashed: a !== after,
      }));
      const warnings: LabWarning[] = [];
      if (c.opens)
        warnings.push({
          level: 'warn',
          text: L(
            `Връзката се отваря (стягането ${nb(Fv / 1000, 1)} kN е изядено): болтът поема цялата промяна на FA, а не само дела φ = ${nb(j.phi, 3)}.`,
            `The joint opens (the preload of ${(Fv / 1000).toFixed(1)} kN is used up): the bolt takes the whole change of FA, not only the share φ = ${j.phi.toFixed(3)}.`,
          ),
        });
      warnings.push(
        Number.isFinite(N)
          ? {
              level: 'error',
              text: L(
                `Болтът ще се счупи от умора след около ${lt(cyclesText(N))} цикъла – в първата навивка, която носи, при гайката.`,
                `The bolt will break from fatigue after about ${lt(cyclesText(N))} cycles – at the first loaded turn, by the nut.`,
              ),
            }
          : {
              level: S >= REQUIRED.fatigue ? 'ok' : 'warn',
              text: L(
                `Амплитудата е под трайната якост: болтът издържа неограничен брой цикли (S = ${nb(S, 1)}).`,
                `The amplitude is below the endurance limit: the bolt lasts for any number of cycles (S = ${S.toFixed(1)}).`,
              ),
            },
      );
      const colour = Number.isFinite(N) ? FAILURE_COLORS.fracture : S >= REQUIRED.fatigue ? SAFE_COLOR : NEAR_COLOR;
      return {
        warnings,
        checks: [
          {
            label: L('Резбата срещу умора', 'The thread against fatigue'),
            formula: 'σa = (FS,max − FV) / (2·As) ≤ σD',
            stress: c.sigmaA,
            limit: sigmaD,
            unit: 'MPa',
            safety: S,
            required: REQUIRED.fatigue,
          },
        ],
        values: [
          { label: L('Стягане FV', 'Preload FV'), value: `${nb(Fv / 1000, 1)} kN` },
          { label: L('Амплитуда σa', 'Amplitude σa'), value: `${nb(c.sigmaA, 1)} MPa` },
          { label: L('Средно напрежение σm', 'Mean stress σm'), value: `${nb(c.sigmaM, 0)} MPa` },
          { label: L('Трайна якост на резбата σD', 'Endurance limit of the thread σD'), value: `${nb(sigmaD, 1)} MPa` },
          { label: L('Цикли до счупване', 'Cycles to fracture'), value: lt(cyclesText(N)) },
          ...(Number.isFinite(N) ? [{ label: L('При един цикъл в секунда', 'At one cycle a second'), value: N >= 86400 ? `${nb(N / 86400, 1)} ${lt(L('денонощия', 'days'))}` : `${nb(N / 3600, 1)} h` }] : []),
        ],
        plots: [wohlerPlot(L('σa – N', 'σa – N'), curves, [{ label: L('болтът', 'the bolt'), sigmaA: c.sigmaA, color: colour, curve: after ? 1 : 0 }])],
        marks: [{ partId: 'bolt', color: colour }],
      };
    },
  };
}
