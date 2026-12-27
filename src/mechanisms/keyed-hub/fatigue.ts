/**
 * Fatigue of the shaft of the keyed joint: the belts pull the overhung pulley down while the shaft turns, so the
 * shaft sees rotating bending – a full reversal every turn. The moment grows from the pulley towards the bearing,
 * so the critical spot is not the keyway but the bearing seat, where the inner ring is pressed on (a notch of its
 * own). Endurance limits after DIN 743 from C45+QT, the Wöhler curve of a notched part (FKM: knee at 10⁶, k = 5).
 */
import { partEnduranceLimit, sizeFactor, surfaceFactor, wohlerLife } from '../../core/engineering';
import type { LabWarning, LText, StudyDef } from '../../core/types';
import { lt } from '../../i18n';
import { cyclesText, FAILURE_COLORS, NEAR_COLOR, SAFE_COLOR, wohlerPlot } from '../common/study';
import { loadOf } from './forces';
import { D, Z, type KeyJoint } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');

/** C45+QT: tensile strength, yield and the rotating bending endurance limit of a polished specimen, MPa. */
const C45 = { Rm: 700, Re: 430, sigmaBW: 350 };
/** Notch factors in bending: the end of an end-milled keyway (DIN 743) and the edge of a pressed-on ring. */
export const BETA = { keyway: 3 * (C45.Rm / 1000) ** 0.38, pressFit: 2.0 };
const ND = 1e6;
const K = 5;
const S_REQUIRED = 1.5;

/** The two spots: at the bearing (the largest moment, the pressed-on ring) and at the inner end of the keyway. */
export function shaftFatigue(j: KeyJoint, power: number, Rz: number) {
  const s = loadOf(j, power, 1);
  const zHub = (Z.hub0 + Z.hub1) / 2;
  const W = (Math.PI * D ** 3) / 32;
  const K2 = sizeFactor(D);
  const KF = surfaceFactor(Rz, C45.Rm);
  const spot = (z: number, beta: number) => {
    const sigmaA = (s.Fr * (zHub - z)) / W;
    const sigmaD = partEnduranceLimit(C45.sigmaBW, beta, K2, KF);
    const N = wohlerLife(sigmaA, sigmaD, ND, K);
    return { sigmaA, sigmaD, N, S: sigmaD / sigmaA };
  };
  return { Fr: s.Fr, bearing: spot(Z.bearing, BETA.pressFit), keyway: spot(j.keyway.z0, BETA.keyway), K2, KF };
}

export function createFatigue(j: KeyJoint): StudyDef {
  const surfaces: Record<number, LText> = { 4: L('шлифовано', 'ground'), 16: L('струговано', 'turned'), 63: L('грубо', 'rough') };
  const colourOf = (x: { N: number; S: number }): string => (Number.isFinite(x.N) ? FAILURE_COLORS.fracture : x.S >= S_REQUIRED ? SAFE_COLOR : NEAR_COLOR);
  return {
    title: L('Умора на вала', 'Fatigue of the shaft'),
    intro: L(
      `Ремъците дърпат шайбата надолу, а тя виси ${nb((Z.hub0 + Z.hub1) / 2 - Z.bearing, 0)} mm пред лагера. Валът се върти през това огъване и всяка точка от повърхността му минава от опън в натиск веднъж на оборот. Моментът расте от шайбата към лагера – затова опасното място не е шпонковият канал, а седлото на лагера.`,
      `The belts pull the pulley down, and it hangs ${((Z.hub0 + Z.hub1) / 2 - Z.bearing).toFixed(0)} mm out from the bearing. The shaft turns through this bending and every point of its surface goes from tension to compression once a turn. The moment grows from the pulley towards the bearing – so the dangerous spot is not the keyway but the bearing seat.`,
    ),
    plotsTitle: L('Крива на Wöhler на двете места', 'Wöhler curves of the two spots'),
    note: L(
      `Логаритмични оси. Сини: седлото на лагера (натиснатият пръстен, βk = ${nb(BETA.pressFit, 1)}); лилави: краят на шпонковия канал (βk = ${nb(BETA.keyway, 2)}). Каналът е по-остър концентратор, но моментът при него е почти четири пъти по-малък.`,
      `Log axes. Blue: the bearing seat (the pressed-on ring, βk = ${BETA.pressFit.toFixed(1)}); purple: the end of the keyway (βk = ${BETA.keyway.toFixed(2)}). The keyway is the sharper notch, but the moment there is almost four times smaller.`,
    ),
    params: [
      { id: 'power', label: L('Мощност', 'Power'), kind: 'range', min: 2.5, max: 30, step: 0.5, default: j.cfg.power, format: (v) => `${nb(v, 1)} kW` },
      { id: 'Rz', label: L('Повърхност на вала', 'Surface of the shaft'), kind: 'choice', options: [4, 16, 63], default: 16, format: (v) => `${lt(surfaces[v] ?? surfaces[16])} Rz ${v}` },
    ],
    presets: [
      { label: L('Моделът', 'The model'), values: { power: j.cfg.power, Rz: 16 } },
      { label: L('Шлифован вал', 'A ground shaft'), values: { power: j.cfg.power, Rz: 4 } },
      { label: L('22 kW', '22 kW'), values: { power: 22, Rz: 16 } },
    ],
    evaluate(v) {
      const power = v.power ?? j.cfg.power;
      const f = shaftFatigue(j, power, v.Rz ?? 16);
      const worst = f.bearing.S <= f.keyway.S ? f.bearing : f.keyway;
      const hours = (N: number): string => nb(N / j.cfg.rpm / 60, 0);
      const warnings: LabWarning[] = [];
      if (Number.isFinite(f.bearing.N))
        warnings.push({
          level: 'error',
          text: L(
            `Валът ще се скъса от умора при лагера след около ${lt(cyclesText(f.bearing.N))} оборота – при ${j.cfg.rpm} min⁻¹ това са ${hours(f.bearing.N)} часа. Пукнатината тръгва от ръба на вътрешния пръстен.`,
            `The shaft will break from fatigue at the bearing after about ${lt(cyclesText(f.bearing.N))} turns – at ${j.cfg.rpm} min⁻¹ that is ${(f.bearing.N / j.cfg.rpm / 60).toFixed(0)} hours. The crack starts at the edge of the inner ring.`,
          ),
        });
      if (Number.isFinite(f.keyway.N))
        warnings.push({
          level: 'error',
          text: L(
            `Краят на шпонковия канал също ще се спука след около ${lt(cyclesText(f.keyway.N))} оборота.`,
            `The end of the keyway will crack too, after about ${lt(cyclesText(f.keyway.N))} turns.`,
          ),
        });
      if (!warnings.length)
        warnings.push({
          level: worst.S >= S_REQUIRED ? 'ok' : 'warn',
          text:
            worst.S >= S_REQUIRED
              ? L(`И двете места са под трайната си якост: валът издържа неограничен брой обороти (S = ${nb(worst.S, 2)} при лагера).`, `Both spots are below their endurance limits: the shaft lasts for any number of turns (S = ${worst.S.toFixed(2)} at the bearing).`)
              : L(
                  `Под трайната якост, но с малък запас (S = ${nb(worst.S, 2)} < ${nb(S_REQUIRED, 1)}): удар, по-силно опънати ремъци или грапавина и валът ще се спука при лагера.`,
                  `Below the endurance limit, but with little margin (S = ${worst.S.toFixed(2)} < ${S_REQUIRED.toFixed(1)}): a shock, tighter belts or a rough surface and the shaft will crack at the bearing.`,
                ),
        });
      const check = (label: LText, x: typeof worst) => ({ label, formula: 'σa = Fr·a / W ≤ σD', stress: x.sigmaA, limit: x.sigmaD, unit: 'MPa', safety: x.S, required: S_REQUIRED });
      return {
        warnings,
        checks: [check(L('Седлото на лагера', 'The bearing seat'), f.bearing), check(L('Краят на шпонковия канал', 'The end of the keyway'), f.keyway)],
        values: [
          { label: L('Сила от ремъците Fr', 'Belt pull Fr'), value: `${nb(f.Fr / 1000, 2)} kN` },
          { label: L('Амплитуда при лагера σa', 'Amplitude at the bearing σa'), value: `${nb(f.bearing.sigmaA, 1)} MPa` },
          { label: L('Амплитуда при канала σa', 'Amplitude at the keyway σa'), value: `${nb(f.keyway.sigmaA, 1)} MPa` },
          { label: L('Коефициенти K2(d) / KF', 'Factors K2(d) / KF'), value: `${nb(f.K2, 3)} / ${nb(f.KF, 3)}` },
          { label: L('Обороти до счупване', 'Turns to fracture'), value: lt(cyclesText(Math.min(f.bearing.N, f.keyway.N))) },
        ],
        plots: [
          wohlerPlot(
            L('σa – N', 'σa – N'),
            [
              { label: L('седло на лагера', 'bearing seat'), sigmaD: f.bearing.sigmaD, ND, k: K, sigmaMax: C45.Re, color: '#3c9dff' },
              { label: L('край на канала', 'keyway end'), sigmaD: f.keyway.sigmaD, ND, k: K, sigmaMax: C45.Re, color: '#b48cff' },
            ],
            [
              { label: L('лагер', 'bearing'), sigmaA: f.bearing.sigmaA, color: colourOf(f.bearing), curve: 0 },
              { label: L('канал', 'keyway'), sigmaA: f.keyway.sigmaA, color: colourOf(f.keyway), curve: 1 },
            ],
          ),
        ],
        marks: [{ partId: 'shaft', color: colourOf(worst) }],
      };
    },
  };
}
