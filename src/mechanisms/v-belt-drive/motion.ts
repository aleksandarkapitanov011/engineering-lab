/**
 * The working cycle of the V-belt drive, as a motion of the Model tab: a direct start, running and a stop. At the
 * start the motor gives about 2.3 times its nominal torque, more than the belts can grip, so they slip over the small
 * pulley and squeal while the heavy impeller comes up to speed – the motor runs ahead, the fan lags. Then they grip:
 * the fan turns i times slower, less the creep of about 1 %. Switched off, the air brakes the impeller and both come
 * to rest together; the belts stay tensioned, and so do the shafts and the bearings.
 */
import type { LText, MotionDef } from '../../core/types';
import { beltState } from './loads';
import { BELT_Z, FAN, SLIP, START_RATIO, type Drive } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');

/** Stages of one run (s): the motor up to speed, the fan up to speed (end of the slip), running, stopping, rest. */
export const STAGES = { motorUp: 1.1, start: 3.2, run: 7.5, stop: 10.5, rest: 11.5 };

const ease = (x: number): number => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

/** Speed shares of the motor and the fan (of their nominal speeds) and the torque the belts carry (× T₁) at time t. */
export function cycleAt(d: Drive, t: number): { motor: number; fan: number; torque: number; slipping: boolean } {
  const grip = beltState(d, d.cfg.power, 1).Tgrip / d.T1;
  if (t < STAGES.start) {
    const motor = ease(t / STAGES.motorUp);
    const fan = Math.min(motor, ease(t / STAGES.start));
    const slipping = motor - fan > 0.01;
    // While they slip the belts pass their grip; once the fan has caught up, the torque falls back to the nominal.
    const torque = slipping ? Math.min(grip, START_RATIO * Math.min(1, t / 0.15)) : 1 + (grip - 1) * (1 - ease((t - 2.6) / 0.6));
    return { motor, fan, torque, slipping };
  }
  if (t < STAGES.run) return { motor: 1, fan: 1, torque: 1, slipping: false };
  if (t < STAGES.stop) {
    const x = ease((t - STAGES.run) / (STAGES.stop - STAGES.run));
    // Switched off: the air brakes the impeller, and the belts carry only what slows the light rotor of the motor.
    return { motor: 1 - x, fan: 1 - x, torque: 0.08 * (1 - x), slipping: false };
  }
  return { motor: 0, fan: 0, torque: 0, slipping: false };
}

export function createMotion(d: Drive): MotionDef {
  const s = beltState(d, d.cfg.power, 1);
  /** At rest the strands carry T₀ each and pull the shafts together across the arc of contact. */
  const restPull = 2 * d.z * d.forces.T0 * Math.sin(d.beta1 / 2);
  return {
    id: 'work',
    label: L('Работа', 'Working'),
    icon: 'cycle',
    duration: STAGES.rest,
    view: { target: [FAN.x / 2, FAN.y / 2, BELT_Z], dir: [0.3, 0.35, 1], radius: 330 },
    rigs: [],
    rates: (t) => {
      const c = cycleAt(d, t);
      return { motor: c.motor, fan: c.fan };
    },
    pose() {},
    captionAt(t) {
      const c = cycleAt(d, t);
      const T = c.torque * d.T1;
      const slip = c.motor > 1e-3 ? 100 * (1 - c.fan / c.motor) : 0;
      if (t < STAGES.start && c.slipping)
        return L(
          `Пуск направо: двигателят дава до ${nb(START_RATIO * d.T1, 0)} N·m, а ремъците сцепват най-много ${nb(s.Tgrip, 0)} N·m. Те приплъзват по малката шайба и изсвирват, докато тежкото работно колело набере обороти – вентилаторът изостава с ${nb(slip, 0)} %.`,
          `Direct start: the motor gives up to ${(START_RATIO * d.T1).toFixed(0)} N·m, and the belts grip at most ${s.Tgrip.toFixed(0)} N·m. They slip over the small pulley and squeal while the heavy impeller comes up to speed – the fan lags by ${slip.toFixed(0)} %.`,
        );
      if (t < STAGES.run)
        return L(
          `Работа: T = ${nb(T, 1)} N·m, на ремък F₁ / F₂ = ${nb(s.F1, 0)} / ${nb(s.F2, 0)} N. Ремъкът пълзи по работната дъга от ${nb((s.active * 180) / Math.PI, 0)}° и вентилаторът се върти около ${nb(100 * SLIP, 0)} % по-бавно от d₁/d₂.`,
          `Running: T = ${T.toFixed(1)} N·m, per belt F₁ / F₂ = ${s.F1.toFixed(0)} / ${s.F2.toFixed(0)} N. The belt creeps over an active arc of ${((s.active * 180) / Math.PI).toFixed(0)}° and the fan turns about ${(100 * SLIP).toFixed(0)} % slower than d₁/d₂.`,
        );
      if (t < STAGES.stop)
        return L(
          'Спиране: токът е изключен. Въздухът спира работното колело, а двете шайби забавят заедно – ремъците почти не носят момент.',
          'Stopping: the current is off. The air brakes the impeller, and the two pulleys slow down together – the belts carry hardly any torque.',
        );
      return L(
        `В покой ремъците остават опънати с T₀ = ${nb(d.forces.T0, 0)} N във всеки клон: валовете се дърпат един към друг с ${nb(restPull, 0)} N и лагерите са натоварени и когато вентилаторът стои.`,
        `At rest the belts stay tensioned with T₀ = ${d.forces.T0.toFixed(0)} N in each strand: the shafts are pulled together with ${restPull.toFixed(0)} N, and the bearings are loaded even while the fan stands still.`,
      );
    },
  };
}
