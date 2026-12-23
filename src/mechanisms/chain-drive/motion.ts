/**
 * The working cycle of the roller chain drive, as a motion of the Model tab: a direct start, running and a stop. A
 * chain cannot slip, so the sprockets come up to speed together, exactly in the ratio of their teeth – and the whole
 * starting torque of the gearmotor, about 2.3 times its nominal, goes through the chain while the loaded conveyor
 * speeds up. Running, the chain leaves the small sprocket as from a polygon: its speed dips once a tooth, and the
 * rollers strike the teeth about 65 times a second. Switched off, the belt and its load brake the drum and both
 * sprockets stop together; at rest the chain only hangs – nothing pulls the shafts but its weight.
 */
import type { LText, MotionDef } from '../../core/types';
import { chainState } from './loads';
import { CHAIN, CHAIN_Z, DRUM, START_RATIO, Z1, type Drive } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');

/** Stages of one run (s): the gearmotor and the conveyor up to speed, running, stopping, rest. */
export const STAGES = { start: 2.4, run: 7, stop: 8.8, rest: 10.5 };

const ease = (x: number): number => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

/** Speed share of both sprockets (of their nominal speeds) and the torque the chain carries (× T₁) at time t. */
export function cycleAt(t: number): { speed: number; torque: number } {
  if (t < STAGES.start) {
    // The starting torque goes straight into the chain until the conveyor is up to speed.
    const torque = t < 0.15 ? START_RATIO * (t / 0.15) : t < STAGES.start - 0.5 ? START_RATIO : 1 + (START_RATIO - 1) * (1 - ease((t - (STAGES.start - 0.5)) / 0.5));
    return { speed: ease(t / STAGES.start), torque };
  }
  if (t < STAGES.run) return { speed: 1, torque: 1 };
  if (t < STAGES.stop) {
    // Switched off: the belt and its load brake the drum; the chain carries the little that slows the rotor.
    const x = ease((t - STAGES.run) / (STAGES.stop - STAGES.run));
    return { speed: 1 - x, torque: -0.1 * (1 - x) };
  }
  return { speed: 0, torque: 0 };
}

export function createMotion(d: Drive): MotionDef {
  const s = chainState(d, d.cfg.power);
  const startF1 = START_RATIO * s.F + s.F2;
  return {
    id: 'work',
    label: L('Работа', 'Working'),
    icon: 'cycle',
    duration: STAGES.rest,
    view: { target: [DRUM.x / 2, DRUM.y / 2, CHAIN_Z], dir: [0.3, 0.35, 1], radius: 470 },
    rigs: [],
    // A chain cannot slip: both sprockets run at the same share of their speeds at every moment.
    rates: (t) => {
      const c = cycleAt(t);
      return { driver: c.speed, drum: c.speed };
    },
    pose() {},
    captionAt(t) {
      const c = cycleAt(t);
      if (t < STAGES.start)
        return L(
          `Пуск направо: мотор-редукторът дава до ${nb(START_RATIO * d.T1, 0)} N·m на малкото колело. Веригата не приплъзва – целият момент минава през нея и опънатият клон носи ${nb(startF1, 0)} N, запас ${nb(CHAIN.Fu / startF1, 1)} до скъсване. Двете колела набират обороти заедно, точно в отношение ${d.cfg.z2}/${d.cfg.z1}.`,
          `Direct start: the gearmotor gives up to ${(START_RATIO * d.T1).toFixed(0)} N·m at the small sprocket. The chain does not slip – the whole torque goes through it and the tight side carries ${startF1.toFixed(0)} N, a safety of ${(CHAIN.Fu / startF1).toFixed(1)} to breaking. Both sprockets come up to speed together, exactly in the ratio ${d.cfg.z2}/${d.cfg.z1}.`,
        );
      if (t < STAGES.run)
        return L(
          `Работа: T = ${nb(c.torque * d.T1, 0)} N·m, F₁ / F₂ = ${nb(s.F1, 0)} / ${nb(s.F2, 0)} N. Веригата слиза от малкото колело като от многоъгълник: скоростта ѝ пада с ${nb(100 * d.polygon, 1)} % веднъж на зъб, а ролките удрят в зъбите ${nb((d.n1 * Z1) / 60, 0)} пъти в секунда.`,
          `Running: T = ${(c.torque * d.T1).toFixed(0)} N·m, F₁ / F₂ = ${s.F1.toFixed(0)} / ${s.F2.toFixed(0)} N. The chain leaves the small sprocket as from a polygon: its speed dips by ${(100 * d.polygon).toFixed(1)} % once a tooth, and the rollers strike the teeth ${((d.n1 * Z1) / 60).toFixed(0)} times a second.`,
        );
      if (t < STAGES.stop)
        return L(
          'Спиране: токът е изключен. Лентата и товарът спират барабана, а двете колела забавят заедно. На наклонен транспортьор натоварената лента би тръгнала назад – затова редукторът има обратен стопер.',
          'Stopping: the current is off. The belt and its load brake the drum, and both sprockets slow down together. On an inclined conveyor the loaded belt would run back – which is why the gear unit has a backstop.',
        );
      return L(
        `В покой веригата само виси: двата ѝ клона дърпат с около ${nb(s.F2, 0)} N от собственото си тегло, и валовете и лагерите почти не са натоварени – за разлика от ремъците, които остават опънати.`,
        `At rest the chain only hangs: both its sides pull with about ${s.F2.toFixed(0)} N from its own weight, and the shafts and the bearings are hardly loaded – unlike belts, which stay tensioned.`,
      );
    },
  };
}
