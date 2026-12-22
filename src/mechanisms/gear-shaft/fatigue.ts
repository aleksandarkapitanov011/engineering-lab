/**
 * Fatigue of the shaft: under the gear the shaft turns through a bending that stands still, so every point of its
 * surface goes from tension to compression and back once a turn – rotating bending, the classic fatigue load of a
 * shaft. The endurance limit of the seat follows DIN 743: the material's (a small polished specimen) lowered by the
 * keyway, the size and the surface; the steady torsion counts as a mean stress (Goodman).
 */
import { goodmanAmplitude, partEnduranceLimit, sizeFactor, surfaceFactor, wohlerLife } from '../../core/engineering';
import type { LabWarning, LText, StudyDef } from '../../core/types';
import { lt } from '../../i18n';
import { cyclesText, FAILURE_COLORS, NEAR_COLOR, SAFE_COLOR, wohlerPlot } from '../common/study';
import type { ShaftJoint } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');

/** C45+QT: tensile strength and the rotating bending endurance limit of a polished specimen (≈ 0.5·Rm), MPa. */
export const C45 = { Rm: 700, Re: 430, sigmaBW: 350 };
/** Notch factor of an end-milled keyway in bending (DIN 743: 3·(Rm/1000)^0.38). */
export const BETA_KEYWAY = 3 * (C45.Rm / 1000) ** 0.38;
/** Knee and slope of the Wöhler curve of a notched steel part (FKM). */
export const SHAFT_ND = 1e6;
export const SHAFT_K = 5;
/** Required safety against fatigue. */
export const S_REQUIRED = 1.5;

export function seatFatigue(j: ShaftJoint, power: number, Rz: number) {
  const scale = power / j.cfg.power;
  const sigmaA = j.sigmaB * scale;
  const tauM = j.tau * scale;
  const K2 = sizeFactor(j.cfg.d);
  const KF = surfaceFactor(Rz, C45.Rm);
  const sigmaD0 = partEnduranceLimit(C45.sigmaBW, BETA_KEYWAY, K2, KF);
  const sigmaD = goodmanAmplitude(sigmaD0, Math.sqrt(3) * tauM, C45.Rm);
  const N = wohlerLife(sigmaA, sigmaD, SHAFT_ND, SHAFT_K);
  return { sigmaA, tauM, K2, KF, sigmaD, N, S: sigmaD / sigmaA };
}

export function createFatigue(j: ShaftJoint): StudyDef {
  const surfaces: Record<number, LText> = {
    4: L('шлифовано', 'ground'),
    16: L('струговано', 'turned'),
    63: L('грубо', 'rough'),
  };
  return {
    title: L('Умора на вала', 'Fatigue of the shaft'),
    intro: L(
      'Огъването под колелото стои на място, а валът се върти през него: всяка точка от повърхността му минава веднъж на оборот от опън в натиск и обратно. Това е въртящото се огъване – от него се уморяват валовете. Канал, грапавина и голям диаметър свалят трайната якост на седлото далеч под тази на гладкия образец.',
      'The bending under the gear stands still and the shaft turns through it: every point of its surface goes from tension to compression and back once a turn. This is rotating bending – the load that wears shafts out by fatigue. A keyway, a rough surface and a big diameter lower the endurance limit of the seat far below that of a smooth specimen.',
    ),
    plotsTitle: L('Крива на Wöhler на седлото под колелото', 'Wöhler curve of the gear seat'),
    note: L(
      `Логаритмични оси. Пунктирът е гладкият полиран образец от C45 (σbW = ${C45.sigmaBW} MPa), плътната линия – седлото с шпонков канал (βk = ${nb(BETA_KEYWAY, 2)}), неговия диаметър и повърхност по DIN 743. Наклонът k = 5 и коляното при 10⁶ цикъла са за детайл с концентратор.`,
      `Log axes. The dashed line is the smooth polished specimen of C45 (σbW = ${C45.sigmaBW} MPa), the solid one the seat with its keyway (βk = ${BETA_KEYWAY.toFixed(2)}), its diameter and surface after DIN 743. The slope k = 5 and the knee at 10⁶ cycles are those of a notched part.`,
    ),
    params: [
      { id: 'power', label: L('Мощност при същите обороти', 'Power at the same speed'), kind: 'range', min: 2.5, max: 100, step: 2.5, default: j.cfg.power, format: (v) => `${nb(v, 1)} kW` },
      { id: 'Rz', label: L('Повърхност на седлото', 'Surface of the seat'), kind: 'choice', options: [4, 16, 63], default: 16, format: (v) => `${lt(surfaces[v] ?? surfaces[16])} Rz ${v}` },
    ],
    presets: [
      { label: L('Моделът', 'The model'), values: { power: j.cfg.power, Rz: 16 } },
      { label: L('Десет пъти по-голяма мощност', 'Ten times the power'), values: { power: 75, Rz: 16 } },
      { label: L('Грубо седло, голяма мощност', 'A rough seat, high power'), values: { power: 75, Rz: 63 } },
    ],
    evaluate(v) {
      const power = v.power ?? j.cfg.power;
      const Rz = v.Rz ?? 16;
      const f = seatFatigue(j, power, Rz);
      const rpm = j.cfg.rpm;
      const warnings: LabWarning[] = [];
      if (Number.isFinite(f.N)) {
        warnings.push({
          level: 'error',
          text: L(
            `Валът ще се скъса от умора след около ${lt(cyclesText(f.N))} оборота – при ${nb(rpm, 0)} min⁻¹ това са ${nb(f.N / rpm / 60, 0)} часа. Пукнатината тръгва от края на канала.`,
            `The shaft will break from fatigue after about ${lt(cyclesText(f.N))} turns – at ${rpm.toFixed(0)} min⁻¹ that is ${(f.N / rpm / 60).toFixed(0)} hours. The crack starts at the end of the keyway.`,
          ),
        });
      } else {
        warnings.push({
          level: f.S >= S_REQUIRED ? 'ok' : 'warn',
          text: L(
            `Амплитудата е под трайната якост на седлото: валът издържа неограничен брой обороти (S = ${nb(f.S, 1)}).`,
            `The amplitude is below the endurance limit of the seat: the shaft lasts for any number of turns (S = ${f.S.toFixed(1)}).`,
          ),
        });
      }
      const colour = Number.isFinite(f.N) ? FAILURE_COLORS.fracture : f.S >= S_REQUIRED ? SAFE_COLOR : NEAR_COLOR;
      return {
        warnings,
        checks: [
          {
            label: L('Седлото под колелото срещу умора', 'The gear seat against fatigue'),
            formula: 'σa = M / W ≤ σD',
            stress: f.sigmaA,
            limit: f.sigmaD,
            unit: 'MPa',
            safety: f.S,
            required: S_REQUIRED,
          },
        ],
        values: [
          { label: L('Амплитуда σa (въртящо се огъване)', 'Amplitude σa (rotating bending)'), value: `${nb(f.sigmaA, 1)} MPa` },
          { label: L('Средно τm (постоянното усукване)', 'Mean τm (the steady torsion)'), value: `${nb(f.tauM, 1)} MPa` },
          { label: L('Коефициенти βk / K2(d) / KF', 'Factors βk / K2(d) / KF'), value: `${nb(BETA_KEYWAY, 2)} / ${nb(f.K2, 3)} / ${nb(f.KF, 3)}` },
          { label: L('Трайна якост на седлото σD', 'Endurance limit of the seat σD'), value: `${nb(f.sigmaD, 0)} MPa` },
          { label: L('Обороти до счупване', 'Turns to fracture'), value: lt(cyclesText(f.N)) },
        ],
        plots: [
          wohlerPlot(
            L('σa – N', 'σa – N'),
            [
              { label: L('гладък образец', 'smooth specimen'), sigmaD: C45.sigmaBW, ND: SHAFT_ND, k: SHAFT_K, sigmaMax: C45.Re, color: '#9aa6b2', dashed: true },
              { label: L('седлото с канал', 'the seat with its keyway'), sigmaD: f.sigmaD, ND: SHAFT_ND, k: SHAFT_K, sigmaMax: C45.Re, color: '#3c9dff' },
            ],
            [{ label: L('седлото', 'the seat'), sigmaA: f.sigmaA, color: colour, curve: 1 }],
          ),
        ],
        marks: [{ partId: 'shaft', color: colour }],
      };
    },
  };
}
