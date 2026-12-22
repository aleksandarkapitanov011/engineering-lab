/**
 * The working cycle of the jaw coupling, as a motion of the Model tab: a direct start (the motor pulls about 2.3 times
 * its nominal torque while the pump comes up to speed), running, a shock (a stone in the impeller doubles the
 * torque for a moment), running again and a stop. The spider is a torsional spring: the pump hub lags the motor hub by
 * φ = T / C_T, the spider by half of it – drawn three times larger, with the guard taken off.
 */
import type { LText, MotionDef } from '../../core/types';
import { spiderPressure } from '../../core/engineering';
import { COUPLING, JAW_H, OVERLAP, RM, START_RATIO, type CouplingJoint } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');

/** How much the twist is enlarged. */
export const EXAGGERATION = 3;
/** The torque of the shock, as a multiple of the nominal one. */
export const SHOCK = 2.2;
/** Stages of one run (s): start, run, shock, run, stop, rest. */
const T = { start: 2.5, run: 6, shock: 7.2, run2: 10, stop: 12, rest: 13 };

const ease = (x: number): number => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};
/** A bump from 0 up to 1 and back over x in [0, 1]. */
const bump = (x: number): number => (x <= 0 || x >= 1 ? 0 : Math.sin(Math.PI * x) ** 2);

/** Speed share and the torque as a multiple of the nominal one at time t. */
export function cycleAt(t: number): { speed: number; torque: number } {
  if (t < T.start) {
    const x = t / T.start;
    // The start torque comes at once and falls back as the pump reaches its speed.
    return { speed: ease(x), torque: Math.min(1, x / 0.12) * (1 + (START_RATIO - 1) * (1 - ease((x - 0.55) / 0.45))) };
  }
  if (t < T.run) return { speed: 1, torque: 1 };
  if (t < T.shock) return { speed: 1 - 0.06 * bump((t - T.run) / (T.shock - T.run)), torque: 1 + (SHOCK - 1) * bump((t - T.run) / (T.shock - T.run)) };
  if (t < T.run2) return { speed: 1, torque: 1 };
  if (t < T.stop) {
    const x = ease((t - T.run2) / (T.stop - T.run2));
    return { speed: 1 - x, torque: 1 - x };
  }
  return { speed: 0, torque: 0 };
}

/** The true twist of the coupling (rad) at time t. */
export const twistAt = (j: CouplingJoint, t: number): number => (cycleAt(t).torque * j.T) / j.CT;

export function createMotion(j: CouplingJoint): MotionDef {
  const deg = (rad: number): number => (rad * 180) / Math.PI;
  const state = (t: number) => {
    const c = cycleAt(t);
    const Tn = c.torque * j.T;
    return { ...c, Tn, phi: deg(twistAt(j, t)), p: Tn > 0 ? spiderPressure(Tn, COUPLING.jaws, RM, JAW_H, OVERLAP) : 0 };
  };
  return {
    id: 'work',
    label: L('Работа', 'Working'),
    icon: 'cycle',
    duration: T.rest,
    view: { target: [0, 0, 0], dir: [0.3, 0.45, 1], radius: 62 },
    // The pump hub with its shaft lags the motor hub; the spider sits halfway.
    rigs: [
      { id: 'pump', parts: [], bodies: ['pump'] },
      { id: 'spider', parts: [], bodies: ['spider'] },
    ],
    rates: (t) => {
      const s = cycleAt(t).speed;
      return { motor: s, spider: s, pump: s };
    },
    pose(t, rig, part) {
      const phi = twistAt(j, t) * EXAGGERATION;
      const p = rig('pump');
      if (p) p.rotation.x = -phi;
      const s = rig('spider');
      if (s) s.rotation.x = -phi / 2;
      // The guard is off while the motion plays; the rest pose puts it back.
      const g = part('guard');
      if (g) g.visible = t === 0;
    },
    captionAt(t) {
      const s = state(t);
      const nums = L(
        `T = ${nb(s.Tn, 0)} N·m, φ = ${nb(s.phi, 2)}° (тук ×${EXAGGERATION}), p = ${nb(s.p, 2)} MPa`,
        `T = ${s.Tn.toFixed(0)} N·m, φ = ${s.phi.toFixed(2)}° (here ×${EXAGGERATION}), p = ${s.p.toFixed(2)} MPa`,
      );
      if (t < T.start)
        return L(
          `Пуск направо: двигателят дърпа до ${nb(START_RATIO, 1)} пъти номиналния момент, докато помпата набере обороти. Звездата се усуква най-много сега – ${nums.bg}.`,
          `Direct start: the motor pulls up to ${START_RATIO.toFixed(1)} times its nominal torque while the pump comes up to speed. The spider twists most now – ${nums.en}.`,
        );
      if (t < T.run || (t >= T.shock && t < T.run2))
        return L(
          `Работа: трите носещи крака са смачкани с ${nb(j.squeeze, 2)} mm, главината на помпата изостава с φ = T / C_T – ${nums.bg}.`,
          `Running: the three driving legs are squeezed by ${j.squeeze.toFixed(2)} mm and the pump hub lags by φ = T / C_T – ${nums.en}.`,
        );
      if (t < T.shock)
        return L(
          `Удар: камък в работното колело – моментът скача до ${nb(SHOCK, 1)}·T. Звездата поема удара като пружина и го разтяга във времето, затова лагерите и шпонките усещат по-малък връх – ${nums.bg}.`,
          `A shock: a stone in the impeller – the torque jumps to ${SHOCK.toFixed(1)}·T. The spider takes it like a spring and spreads it in time, so the bearings and the keys feel a lower peak – ${nums.en}.`,
        );
      if (t < T.stop)
        return L(`Спиране: моментът пада и звездата се отпуска – ${nums.bg}.`, `Stopping: the torque falls and the spider lets go – ${nums.en}.`);
      return L('В покой краката не са натиснати – между тях и гърбиците няма хлабина, но и сила.', 'At rest the legs are not pressed – there is no play between them and the jaws, and no force either.');
    },
  };
}
