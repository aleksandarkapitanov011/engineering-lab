/**
 * The working cycle of the bearing arrangement, as a motion of the Model tab: it starts, warms up – the shaft grows
 * hotter than the housing and lengthens from the locating bearing A (drawn a hundred times larger) – runs warm,
 * stops and cools down. In the NU 208 the float happens inside the bearing: its outer ring with the rollers stays in
 * the housing and the inner ring without lips slides under the rollers. A 6208 at B would have to slide its outer
 * ring in the bore instead, so then the whole bearing moves with the shaft.
 */
import type { LText, MotionDef } from '../../core/types';
import { ALPHA_STEEL, BEARING_B, DELTA_T, SPAN, type UnitJoint } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');

/** How much the growth is enlarged. */
export const EXAGGERATION = 100;
/** Stages of one run (s): start, warm up, run warm, stop, cool down. */
const T = { start: 2, warm: 9, run: 11, stop: 13, cool: 17 };

const ease = (x: number): number => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

/** Speed share and the temperature difference shaft − housing (K) at time t. */
export function cycleAt(t: number): { speed: number; dT: number } {
  if (t < T.start) return { speed: ease(t / T.start), dT: 0 };
  if (t < T.warm) return { speed: 1, dT: DELTA_T * ease((t - T.start) / (T.warm - T.start)) };
  if (t < T.run) return { speed: 1, dT: DELTA_T };
  if (t < T.stop) return { speed: 1 - ease((t - T.run) / (T.stop - T.run)), dT: DELTA_T };
  return { speed: 0, dT: DELTA_T * (1 - ease((t - T.stop) / (T.cool - T.stop))) };
}

/** How much longer the span between the bearings is at the temperature difference dT (mm, true size). */
export const growthAt = (dT: number): number => ALPHA_STEEL * dT * SPAN;

/** The stretch of the rig at time t: the true strain times EXAGGERATION. */
export const stretchAt = (t: number): number => 1 + ALPHA_STEEL * cycleAt(t).dT * EXAGGERATION;

/**
 * Axial offset (body-local z, along the shaft) that keeps the outer ring of the NU 208 still while the rig is
 * stretched by k from bearing A: the part sits at SPAN, so k·(SPAN + dz) = SPAN.
 */
export const outerRingOffset = (k: number): number => SPAN * (1 / k - 1);

export function createMotion(j: UnitJoint): MotionDef {
  const um = (dT: number): number => growthAt(dT) * 1000;
  const roller = j.cfg.bearingB === 'roller';
  return {
    id: 'work',
    label: L('Работа', 'Working'),
    icon: 'cycle',
    duration: T.cool,
    view: { target: [125, -5, 0], dir: [0.25, 0.25, 1], radius: 110 },
    // Everything that turns grows from bearing A (x = 0): the shaft with its rings, sleeve and end plate, the pinion.
    rigs: [{ id: 'grow', parts: [], bodies: ['shaft', 'pinion'] }],
    rates: (t) => {
      const s = cycleAt(t).speed;
      return { shaft: s, pinion: s };
    },
    pose(t, rig, part) {
      const g = rig('grow');
      if (!g) return;
      const k = stretchAt(t);
      g.scale.set(k, 1, 1);
      // The outer ring with the rollers stays in the housing: the inner ring slides under it.
      const outer = roller ? part('bearingB') : undefined;
      if (outer) outer.position.z = outerRingOffset(k);
    },
    captionAt(t) {
      const c = cycleAt(t);
      if (t < T.start) return L('Пуск: лагерите и зъбите започват да греят, валът се топли повече от корпуса.', 'Start: the bearings and the teeth begin to warm up, the shaft gets warmer than the housing.');
      if (t < T.warm)
        return L(
          roller
            ? `Загряване: ΔT = ${nb(c.dT, 0)} K, валът е по-дълъг с ${nb(um(c.dT), 0)} µm (тук ×${EXAGGERATION}). Лагер A го държи по оста; в лагер B вътрешният пръстен се плъзга под ролките – включи разреза, за да го видиш.`
            : `Загряване: ΔT = ${nb(c.dT, 0)} K, валът е по-дълъг с ${nb(um(c.dT), 0)} µm (тук ×${EXAGGERATION}). Лагер A го държи по оста; сачменият лагер B трябва да плъзне външния си пръстен в отвора.`,
          roller
            ? `Warming up: ΔT = ${c.dT.toFixed(0)} K, the shaft is ${um(c.dT).toFixed(0)} µm longer (here ×${EXAGGERATION}). Bearing A holds it along the axis; in bearing B the inner ring slides under the rollers – switch the section on to see it.`
            : `Warming up: ΔT = ${c.dT.toFixed(0)} K, the shaft is ${um(c.dT).toFixed(0)} µm longer (here ×${EXAGGERATION}). Bearing A holds it along the axis; the ball bearing B has to slide its outer ring in the bore.`,
        );
      if (t < T.run) {
        const room = roller ? L(` – далеч в границата ±${nb(BEARING_B.axialPlay, 1)} mm на NU 208`, ` – well inside the ±${BEARING_B.axialPlay.toFixed(1)} mm of the NU 208`) : L('', '');
        return L(
          `Топъл режим: +${nb(um(DELTA_T), 0)} µm${room.bg}. Ако и опора B държеше вала, удължението щеше да натисне двата лагера с осова сила.`,
          `Running warm: +${um(DELTA_T).toFixed(0)} µm${room.en}. If support B held the shaft too, the growth would press both bearings with an axial force.`,
        );
      }
      if (t < T.stop) return L('Спиране.', 'Stopping.');
      return L(
        `Изстиване: ΔT = ${nb(c.dT, 0)} K – валът се свива и вътрешният пръстен на лагер B се връща обратно.`,
        `Cooling down: ΔT = ${c.dT.toFixed(0)} K – the shaft shrinks and the inner ring of bearing B slides back.`,
      );
    },
  };
}
