/**
 * Measuring exercise: the input end ø18h9 of the pinion shaft – the connecting dimension the coupling sits on –
 * checked with an outside micrometer (disc anvils) across a diameter. A shaft end too thick is reworkable
 * (it is ground again); too thin is scrap. The instrument is the shared disc micrometer with its measuring
 * axis through the shaft axis (base radius 0).
 */
import type { LText, MeasureDef, MeasureOverlay, MeasureSample } from '../../core/types';
import { discMicrometer } from '../common/discMicrometer';
import { KEY_IN } from './params';
import { DEFAULT_LAYOUT, type BevelLayout } from './layout';

const L = (bg: string, en: string): LText => ({ bg, en });
const n2 = (v: number): string => v.toFixed(2).replace('.', ',');
const e2 = (v: number): string => v.toFixed(2);

/** ø18h9: 0 / −0,043 (ISO 286); with a 0,01 mm micrometer the limits are read as 18,00 … 17,96. */
export const D_NOM = KEY_IN.d;
export const D_ES = 0;
export const D_EI = -0.043;

export function createMeasure(Lay: BevelLayout = DEFAULT_LAYOUT): MeasureDef {
  const AXIS_Y = Lay.axisY;
  /** Where along shaft 1 it is measured (local z): beyond the keyway, so the anvils never meet it. */
  const S_MEAS = Lay.key1.z1 + 3;
  const upper = Math.round((D_NOM + D_ES) * 100);
  const lower = Math.ceil((D_NOM + D_EI) * 100 - 1e-9);
  const verdictOf = (h: number): string => (h > upper ? 'rework' : h < lower ? 'scrap' : 'ok');
  const explainOf = (d: number): LText => {
    const dev = d - D_NOM;
    const bg = `d = ${n2(d)} mm, отклонение ${dev >= 0 ? '+' : '−'}${n2(Math.abs(dev))} mm от номинала ø${D_NOM}.`;
    const en = `d = ${e2(d)} mm, deviation ${dev >= 0 ? '+' : '−'}${e2(Math.abs(dev))} mm from the nominal ø${D_NOM}.`;
    const v = verdictOf(Math.round(d * 100));
    if (v === 'ok')
      return L(
        `${bg} В полето h9 (${n2(lower / 100)}…${n2(upper / 100)}): съединителят ще влезе с малка хлабина и шпонката ще предава момента. Годно.`,
        `${en} Within h9 (${e2(lower / 100)}…${e2(upper / 100)}): the coupling goes on with a small clearance and the key transmits the torque. Accept.`,
      );
    if (v === 'rework')
      return L(
        `${bg} Над горната граница ${n2(upper / 100)}: краят е твърде дебел и главината на съединителя няма да влезе. Поправим брак – валът се шлайфа повторно.`,
        `${en} Above the upper limit ${e2(upper / 100)}: the end is too thick and the coupling hub will not go on. Reworkable – the shaft is ground again.`,
      );
    return L(
      `${bg} Под долната граница ${n2(lower / 100)}: хлабината е голяма, съединителят ще бие и ще разбие шпонката. Материалът не може да се върне – окончателен брак.`,
      `${en} Below the lower limit ${e2(lower / 100)}: the clearance is large, the coupling will knock and wear out the key. Material cannot be put back – scrap.`,
    );
  };

  return {
    title: L('Виртуално измерване', 'Virtual measurement'),
    intro: L(
      `Провери партида вал-зъбни колела като контрольор. Присъединителният край ø${D_NOM}h9 носи съединителя към двигателя – мери се с микрометър 0–25 mm. Завърти барабана (плъзни по скалата) или натисни „Трещотка“, докато накрайниците опрат във вала, отчети скалата и реши дали детайлът е годен.`,
      `Check a batch of pinion shafts as an inspector. The connecting end ø${D_NOM}h9 carries the coupling to the motor – it is measured with a 0–25 mm micrometer. Turn the thimble (drag along the scale) or press “Ratchet” until the anvils touch the shaft, read the scale and decide whether the part is good.`,
    ),
    quantity: L(`d – диаметър на входящия край (ø${D_NOM}h9)`, `d – diameter of the input end (ø${D_NOM}h9)`),
    spec: { nominal: D_NOM, es: D_ES, ei: D_EI },
    resolution: 0.01,
    range: [0, 25],
    verdicts: [
      { id: 'ok', label: L('Годно', 'Accept') },
      { id: 'rework', label: L('Брак – поправим', 'Reject – rework') },
      { id: 'scrap', label: L('Брак – окончателен', 'Reject – scrap') },
    ],
    samples(count, rng) {
      const pick = (a: number, b: number): number => a + Math.floor(rng() * (b - a + 1));
      const kinds: ('ok' | 'rework' | 'scrap')[] = ['ok', 'rework', 'scrap'];
      while (kinds.length < count - 1) kinds.push(kinds[Math.floor(rng() * 3)]);
      for (let i = kinds.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [kinds[i], kinds[j]] = [kinds[j], kinds[i]];
      }
      const values = kinds.slice(0, count - 1).map((kind) =>
        kind === 'ok' ? pick(lower, upper) : kind === 'rework' ? pick(upper + 1, upper + 6) : pick(lower - 6, lower - 1),
      );
      // The first one is the shaft of the 3D model itself (made to the nominal size).
      return [D_NOM * 100 - 1, ...values].map((h): MeasureSample => ({ actual: h / 100, verdict: verdictOf(h), explain: explainOf(h / 100) }));
    },
    // From beyond the shaft end: the frame of the micrometer is seen face-on.
    camera: { target: [-S_MEAS, AXIS_Y + 12, 0], dir: [-1, 0.42, -0.32], radius: 27 },
    focusParts: ['shaft1'],
    createOverlay(): MeasureOverlay {
      return discMicrometer({
        rb: 0, // measuring axis through the shaft axis: a diameter
        z: 360,
        k: 1,
        Wnom: D_NOM,
        tooth0: () => Math.PI / 2, // the instrument stays still while the shaft turns under it
        viewAngle: Math.PI / 2, // frame above the shaft
        centre: [-S_MEAS, AXIS_Y, 0],
        axis: [-1, 0, 0],
      });
    },
  };
}
