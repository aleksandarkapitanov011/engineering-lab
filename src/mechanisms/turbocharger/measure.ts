/**
 * Measuring exercise of the turbocharger: the journal ø8 h6 (0 / −0.009) that turns in the two floating bushes. The film
 * of oil is only 0.03 mm on the diameter, so a journal worn by one hundredth has already lost its size: on a 0.01
 * scale only 8.00 is good.
 */
import type { LText, MeasureDef, MeasureSample } from '../../core/types';
import { shaftMicrometer } from '../common/shaftMicrometer';
import { BUSH, SHAFT } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 2): string => v.toFixed(d).replace('.', ',');

export const NOMINAL = SHAFT.d;
export const ES = 0;
export const EI = -0.009;
/** Bore of a bush, mm, and the middle of the free journal between the two bushes. */
const BORE = BUSH.d + BUSH.gapIn;
export const AT = (BUSH.rear + BUSH.B + BUSH.front) / 2;

export function createMeasure(): MeasureDef {
  const base = Math.round(NOMINAL * 100);
  const verdictOf = (hh: number): string => (hh * 10 > (NOMINAL + ES) * 1000 ? 'large' : hh * 10 < (NOMINAL + EI) * 1000 ? 'worn' : 'ok');
  const explainOf = (hh: number): LText => {
    const size = hh / 100;
    const film = Math.round((BORE - size) * 1000);
    const [bg, en] = [nb(size), size.toFixed(2)];
    if (verdictOf(hh) === 'ok') return L(`ø${bg} mm е в полето 7,991…8,000: годен. До втулката остават ${film} µm за масло, колкото трябва.`, `ø${en} mm is within 7.991…8.000: good. ${film} µm are left for oil up to the bush, as intended.`);
    if (verdictOf(hh) === 'large') return L(`ø${bg} mm е над 8,000: шийката е голяма. За масло остават само ${film} µm – слоят се къса и валът захваща във втулката. Шлифова се до размер, после валът се балансира отново.`, `ø${en} mm is above 8.000: the journal is large. Only ${film} µm are left for oil – the film breaks and the shaft seizes in the bush. It is ground to size, and then the shaft is balanced again.`);
    return L(`ø${bg} mm е под 7,991: шийката е износена. Хлабината е ${film} µm вместо 30: валът бие, колелата доближават корпусите и маслото минава през уплътненията. Валът се сменя заедно с турбинното колело – те са едно цяло.`, `ø${en} mm is below 7.991: the journal is worn. The clearance is ${film} µm instead of 30: the shaft wobbles, the wheels come near the housings and oil gets past the seals. The shaft is replaced together with the turbine wheel – they are one piece.`);
  };
  return {
    title: L('Измерване на шийката на вала', 'Measuring the journal of the shaft'),
    intro: L(
      'Шийката е ø8 h6: от 7,991 до 8,000 mm. Около нея има само 0,03 mm масло, затова една стотна вече е много. Затвори микрометъра на шийката между двете втулки, отчети скалата и реши дали валът е годен.',
      'The journal is ø8 h6: from 7.991 to 8.000 mm. Only 0.03 mm of oil surrounds it, so one hundredth already is a lot. Close the micrometer on the journal between the two bushes, read the scale and decide whether the shaft is good.',
    ),
    quantity: L('ø8 h6 – шийката на вала', 'ø8 h6 – the journal of the shaft'),
    piece: L('Вал', 'Shaft'),
    spec: { nominal: NOMINAL, es: ES, ei: EI },
    resolution: 0.01,
    range: [0, 25],
    verdicts: [
      { id: 'ok', label: L('Годен', 'Good') },
      { id: 'large', label: L('Голям – шлифовай', 'Large – grind') },
      { id: 'worn', label: L('Износен – смени вала', 'Worn – replace the shaft') },
    ],
    samples(count, rng) {
      const pick = (a: number, b: number): number => a + Math.floor(rng() * (b - a + 1));
      const kinds = ['worn', 'large', 'ok'];
      while (kinds.length < count - 1) kinds.push(kinds[Math.floor(rng() * 3)]);
      for (let i = kinds.length - 1; i > 0; i--) {
        const k = Math.floor(rng() * (i + 1));
        [kinds[i], kinds[k]] = [kinds[k], kinds[i]];
      }
      const size = (kind: string): number => (kind === 'ok' ? base : kind === 'large' ? base + pick(1, 2) : base - pick(1, 5));
      // The first one is the shaft of the 3D model itself.
      return [base, ...kinds.slice(0, count - 1).map(size)].map((hh): MeasureSample => ({ actual: hh / 100, verdict: verdictOf(hh), explain: explainOf(hh) }));
    },
    camera: { target: [-3, -4, AT], dir: [-0.55, 0.3, 1], radius: 26 },
    focusParts: ['shaft'],
    createOverlay: () => shaftMicrometer(NOMINAL, [0, 0, AT], -1, 0.6),
  };
}
