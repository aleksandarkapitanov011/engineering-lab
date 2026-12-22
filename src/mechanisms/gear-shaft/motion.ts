/**
 * The working cycle of the shaft, as a motion of the Model tab: it starts, warms up – the shaft grows hotter than
 * the housing and lengthens from the locating bearing A, the outer ring of the floating bearing B slides in its
 * seat and the shaft end comes out of pedestal B (drawn a hundred times larger) – runs warm, stops and cools down.
 */
import type { LText, MotionDef } from '../../core/types';
import { ALPHA, DELTA_T } from './mounting';
import { SPAN } from './params';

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
export const growthAt = (dT: number): number => ALPHA * dT * SPAN;

export function createMotion(): MotionDef {
  const um = (dT: number): number => growthAt(dT) * 1000;
  return {
    id: 'work',
    label: L('Работа', 'Working'),
    icon: 'cycle',
    duration: T.cool,
    view: { target: [126, -2, 0], dir: [0.8, 0.3, 1], radius: 50 },
    // Everything that turns grows from bearing A (x = 0): the shaft with its bearings, sleeve and ring, the gear.
    rigs: [{ id: 'grow', parts: [], bodies: ['shaft', 'gear'] }],
    rates: (t) => {
      const s = cycleAt(t).speed;
      return { shaft: s, gear: s };
    },
    pose(t, rig) {
      const g = rig('grow');
      if (!g) return;
      const k = 1 + ALPHA * cycleAt(t).dT * EXAGGERATION;
      g.scale.set(k, 1, 1);
    },
    captionAt(t) {
      const c = cycleAt(t);
      if (t < T.start) return L('Пуск: лагерите и зъбите започват да греят, валът се топли повече от корпуса.', 'Start: the bearings and the teeth begin to warm up, the shaft gets warmer than the housing.');
      if (t < T.warm)
        return L(
          `Загряване: ΔT = ${nb(c.dT, 0)} K, валът е по-дълъг с ${nb(um(c.dT), 0)} µm (тук ×${EXAGGERATION}). Лагер A го държи по оста, външният пръстен на лагер B се плъзга в гнездото си.`,
          `Warming up: ΔT = ${c.dT.toFixed(0)} K, the shaft is ${um(c.dT).toFixed(0)} µm longer (here ×${EXAGGERATION}). Bearing A holds it along the axis, the outer ring of bearing B slides in its seat.`,
        );
      if (t < T.run)
        return L(
          `Топъл режим: +${nb(um(DELTA_T), 0)} µm. Ако и опора B държеше вала, това удължение щеше да натисне двата лагера с осова сила.`,
          `Running warm: +${um(DELTA_T).toFixed(0)} µm. If support B held the shaft too, this growth would press both bearings with an axial force.`,
        );
      if (t < T.stop) return L('Спиране.', 'Stopping.');
      return L(
        `Изстиване: ΔT = ${nb(c.dT, 0)} K – валът се свива и лагер B се плъзга обратно навътре.`,
        `Cooling down: ΔT = ${c.dT.toFixed(0)} K – the shaft shrinks and bearing B slides back in.`,
      );
    },
  };
}
