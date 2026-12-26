/**
 * The working cycle of the worm gearbox, as a motion of the Model tab: a direct start, running forward, a stop, the
 * same backwards and a stop again. The worm and the wheel always turn in the ratio of the teeth; what changes is the
 * thrust: forward the axial force of the worm, F_a1 = F_t2, goes into the 30211 at the motor end, backwards into the
 * 30208 at the fan end – which is why both bearings of the worm are tapered and why the end play matters. Switched
 * off, the high friction of the mesh stops the gearbox in a fraction of a second; at rest a two-start worm does not
 * lock itself, so a load on the output could turn it back.
 */
import type { LText, MotionDef } from '../../core/types';
import { wormLoads } from './loads';
import { START_RATIO, type WormDrive } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');
const deg = 180 / Math.PI;

/** Stages of one run (s): start, forward, stop, pause, start backwards, backwards, stop, rest. */
export const STAGES = { start: 1.6, run: 5.5, stop: 6.1, pause: 7, back: 8.4, backRun: 11.5, backStop: 12.1, rest: 13.5 };

const ease = (x: number): number => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

/** Speed share of the worm and the wheel (negative: backwards) at time t. */
export function speedAt(t: number): number {
  const S = STAGES;
  if (t < S.start) return ease(t / S.start);
  if (t < S.run) return 1;
  if (t < S.stop) return 1 - ease((t - S.run) / (S.stop - S.run));
  if (t < S.pause) return 0;
  if (t < S.back) return -ease((t - S.pause) / (S.back - S.pause));
  if (t < S.backRun) return -1;
  if (t < S.backStop) return -(1 - ease((t - S.backRun) / (S.backStop - S.backRun)));
  return 0;
}

export function createMotion(d: WormDrive): MotionDef {
  const fwd = wormLoads(d.cfg, d.cfg.power);
  const back = wormLoads(d.cfg, d.cfg.power, true);
  const startFa = START_RATIO * d.forces.Fa1;
  const lock = d.atRest;
  return {
    id: 'work',
    label: L('Работа', 'Working'),
    icon: 'cycle',
    duration: STAGES.rest,
    view: { target: [0, 40, 0], dir: [0.55, 0.4, 1], radius: 400 },
    rigs: [],
    rates: (t) => {
      const s = speedAt(t);
      return { worm: s, wheel: s };
    },
    pose() {},
    captionAt(t) {
      const S = STAGES;
      if (t < S.start)
        return L(
          `Пуск направо: двигателят дава до ${nb(START_RATIO * d.T1, 0)} N·m, а осовата сила на червяка стига ${nb(startFa / 1000, 1)} kN – ${nb(START_RATIO, 1)} пъти колкото при работа. Триенето в покой е най-голямо: първите обороти са най-тежки.`,
          `Direct start: the motor gives up to ${(START_RATIO * d.T1).toFixed(0)} N·m, and the axial force of the worm reaches ${(startFa / 1000).toFixed(1)} kN – ${START_RATIO.toFixed(1)} times as much as in running. The friction at rest is the highest: the first turns are the heaviest.`,
        );
      if (t < S.run)
        return L(
          `Напред: T₂ = ${nb(d.T2, 0)} N·m при η = ${nb(d.eta, 2)}; ${nb(d.lossW, 0)} W стават топлина и маслото е ${nb(d.oil, 0)} °C. Осовата сила F_a1 = ${nb(d.forces.Fa1, 0)} N отива в лагера 30211 при двигателя (${nb(fwd.worm.Fa[0], 0)} N).`,
          `Forward: T₂ = ${d.T2.toFixed(0)} N·m at η = ${d.eta.toFixed(2)}; ${d.lossW.toFixed(0)} W become heat and the oil is at ${d.oil.toFixed(0)} °C. The axial force F_a1 = ${d.forces.Fa1.toFixed(0)} N goes into the 30211 at the motor (${fwd.worm.Fa[0].toFixed(0)} N).`,
        );
      if (t < S.pause)
        return L(
          `Спиране: токът е изключен. Триенето в зацепването е голямо и спира редуктора за части от секундата – без спирачка. ${lock.selfLocking ? '' : `В покой обаче двузаходният червяк не се самозадържа (γ = ${nb(d.pair.gamma * deg, 1)}° > ρ′ = ${nb(lock.rho * deg, 1)}°): товар на изхода би го завъртял обратно.`}`,
          `Stopping: the current is off. The friction of the mesh is high and stops the gearbox in a fraction of a second – without a brake. ${lock.selfLocking ? '' : `At rest, though, the two-start worm does not lock itself (γ = ${(d.pair.gamma * deg).toFixed(1)}° > ρ′ = ${(lock.rho * deg).toFixed(1)}°): a load on the output would turn it back.`}`,
        );
      if (t < S.backRun)
        return L(
          `Назад: двигателят е обърнат. Червякът и колелото се въртят обратно в същото отношение ${d.pair.i}:1, а осовата сила сменя посоката – сега я поема лагерът 30208 при вентилатора (${nb(back.worm.Fa[1], 0)} N). Хлабината между двата лагера се изминава при всяко обръщане – затова тя е малка.`,
          `Backwards: the motor is reversed. The worm and the wheel turn back in the same ratio of ${d.pair.i}:1, and the axial force changes its direction – now the 30208 at the fan takes it (${back.worm.Fa[1].toFixed(0)} N). The play between the two bearings is crossed at every reversal – which is why it is small.`,
        );
      if (t < S.backStop)
        return L('Спиране отново – триенето спира редуктора.', 'Stopping again – the friction stops the gearbox.');
      return L(
        `В покой: нищо не върти и нищо не тегли. Червячната двойка носи само това, което задвижваната машина остави на изхода${lock.selfLocking ? ' – и самозадържа' : ' – а при висящ товар без спирачка той би завъртял редуктора обратно с η′ = ' + nb(lock.etaBack, 2)}.`,
        `At rest: nothing turns and nothing pulls. The worm pair carries only what the driven machine leaves on the output${lock.selfLocking ? ' – and locks itself' : ` – and a hanging load without a brake would turn the gearbox back with η′ = ${lock.etaBack.toFixed(2)}`}.`,
      );
    },
  };
}
