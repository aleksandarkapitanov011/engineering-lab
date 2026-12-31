/**
 * Measuring exercise of the supercharger: the seat ø25 k5 (+0.011 / +0.002) of the 6205 bearing on a rotor. The inner
 * ring turns with the shaft and must sit tight, so the nominal size itself is already too small: on a 0.01 scale only
 * 25.01 is good.
 */
import type { LText, MeasureDef, MeasureSample } from '../../core/types';
import { shaftMicrometer } from '../common/shaftMicrometer';
import { BRG_FRONT, X_DRIVE } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 2): string => v.toFixed(d).replace('.', ',');

export const NOMINAL = BRG_FRONT.d;
export const ES = 0.011;
export const EI = 0.002;

export function createMeasure(): MeasureDef {
  const good = NOMINAL * 100 + 1;
  const verdictOf = (hh: number): string => (hh > good ? 'large' : hh < good ? 'small' : 'ok');
  const explainOf = (hh: number): LText => {
    const [bg, en] = [nb(hh / 100), (hh / 100).toFixed(2)];
    const v = verdictOf(hh);
    if (v === 'ok') return L(`ø${bg} mm е в полето 25,002…25,011: годна. Пръстенът на лагера влиза стегнато и се върти заедно с вала.`, `ø${en} mm is within 25.002…25.011: good. The ring of the bearing goes on tight and turns with the shaft.`);
    if (v === 'large') return L(`ø${bg} mm е над 25,011: шийката е голяма. Вътрешният пръстен се разпъва, сачмите остават без хлабина и лагерът прегрява. Шлифова се още една стотна.`, `ø${en} mm is above 25.011: the seat is large. The inner ring is stretched, the balls lose their clearance and the bearing overheats. It is ground by another hundredth.`);
    return L(`ø${bg} mm е под 25,002: шийката е малка${hh === good - 1 ? ', макар че на чертежа пише 25' : ''}. Пръстенът ще се плъзга по вала и ще го изяде, а роторът ще се размести спрямо другия. Валът се сменя или шийката се наварява.`, `ø${en} mm is below 25.002: the seat is small${hh === good - 1 ? ', although the drawing says 25' : ''}. The ring will creep on the shaft and wear it away, and the rotor will shift against the other one. The shaft is replaced or the seat is built up.`);
  };
  return {
    title: L('Измерване на шийката за лагера', 'Measuring the seat of the bearing'),
    intro: L(
      'Шийката е ø25 k5: от 25,002 до 25,011 mm. Лагерът трябва да влезе стегнато, затова точно 25,00 вече е малко. Затвори микрометъра, отчети скалата и реши.',
      'The seat is ø25 k5: from 25.002 to 25.011 mm. The bearing must sit tight, so exactly 25.00 is already too small. Close the micrometer, read the scale and decide.',
    ),
    quantity: L('ø25 k5 – шийка за лагер 6205', 'ø25 k5 – seat of the 6205 bearing'),
    piece: L('Ротор', 'Rotor'),
    spec: { nominal: NOMINAL, es: ES, ei: EI },
    resolution: 0.01,
    range: [0, 50],
    verdicts: [
      { id: 'ok', label: L('Годна', 'Good') },
      { id: 'large', label: L('Голяма – шлифовай', 'Large – grind') },
      { id: 'small', label: L('Малка – за смяна', 'Small – replace') },
    ],
    samples(count, rng) {
      const pick = (a: number, b: number): number => a + Math.floor(rng() * (b - a + 1));
      const kinds = ['small', 'large', 'ok'];
      while (kinds.length < count - 1) kinds.push(kinds[Math.floor(rng() * 3)]);
      for (let i = kinds.length - 1; i > 0; i--) {
        const k = Math.floor(rng() * (i + 1));
        [kinds[i], kinds[k]] = [kinds[k], kinds[i]];
      }
      const size = (kind: string): number => (kind === 'ok' ? good : kind === 'large' ? good + pick(1, 3) : good - pick(1, 4));
      return [good, ...kinds.slice(0, count - 1).map(size)].map((hh): MeasureSample => ({ actual: hh / 100, verdict: verdictOf(hh), explain: explainOf(hh) }));
    },
    camera: { target: [-X_DRIVE - 4, -8, 112], dir: [-0.6, 0.3, 1], radius: 62 },
    focusParts: ['rotorDriven'],
    createOverlay: () => shaftMicrometer(NOMINAL, [-X_DRIVE, 0, BRG_FRONT.z0 + BRG_FRONT.B / 2], -1),
  };
}
