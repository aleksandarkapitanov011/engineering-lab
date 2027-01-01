/**
 * Starting, warming up and stopping, as a motion of the Model tab. At rest the shaft lies on the white metal. It
 * starts with the oil cold and thick: the film builds up at a few dozen min⁻¹ and the shaft floats. Then the
 * bearing warms itself up – hours, shown in a few seconds – until the friction heat leaves through the housing; the
 * oil thins and so does the film. Stopped warm, it runs down through mixed friction at a speed several times higher
 * than at the start: stopping, not starting, is what wears a warm plain bearing. The oil ring starts a little late
 * and lags behind the shaft – it slips on the oil.
 */
import { bearingAt } from '../../core/engineering';
import type { LText, MotionDef } from '../../core/types';
import { heatCapacity } from './drawings/assembly';
import { AREA, D, LIMITS, transitionAt, type PlainBearing } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');

/** Stages of one run (s): at rest, starting cold, warming up, running warm, stopping warm, at rest. */
export const STAGES = { rest: 1.2, start: 4.2, warm: 9.4, run: 10.8, stop: 13.8, end: 15 };
const S = STAGES;
/** The ring is a little behind the shaft, s. */
const RING_LAG = 0.6;

const ease = (x: number): number => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};
const ramp = (t: number, t0: number, t1: number): number => ease((t - t0) / (t1 - t0));

/** Share of the full speed at time t. */
export function speedAt(t: number): number {
  if (t < S.rest) return 0;
  if (t < S.start) return ramp(t, S.rest, S.start);
  if (t < S.run) return 1;
  if (t < S.stop) return 1 - ramp(t, S.run, S.stop);
  return 0;
}

/**
 * The warming up of the bearing from the air temperature, worked out step by step (30 s): the friction at the
 * temperature reached, less what the housing gives off, warms the iron and the oil. Ends at 98 % of the rise.
 */
export function warmingOf(j: PlainBearing): { s: number; T: number }[] {
  const c = j.cfg;
  const C = heatCapacity();
  const end = c.ambient + 0.98 * (j.point.T - c.ambient);
  const out = [{ s: 0, T: c.ambient }];
  let T = c.ambient;
  for (let s = 30; s <= 24 * 3600 && T < end; s += 30) {
    const Pf = bearingAt(c.load, c.width, D, c.psi, c.vg, c.rpm, T).Pf;
    T += (30 * (Pf - c.alpha * AREA * (T - c.ambient))) / C;
    out.push({ s, T });
  }
  return out;
}

export function createMotion(j: PlainBearing): MotionDef {
  const c = j.cfg;
  const warm = warmingOf(j);
  const hours = warm[warm.length - 1].s / 3600;
  const nColdLimit = transitionAt(c, c.ambient);
  const nWarmLimit = transitionAt(c, j.point.T);
  /** The oil temperature at time t of the motion. */
  const tempAt = (t: number): number => {
    if (t < S.start) return c.ambient;
    if (t >= S.warm || warm.length < 2) return t >= S.warm ? j.point.T : warm[0].T;
    const u = (t - S.start) / (S.warm - S.start);
    const x = u * (warm.length - 1);
    const i = Math.min(warm.length - 2, Math.floor(x));
    return warm[i].T + (warm[i + 1].T - warm[i].T) * (x - i);
  };
  const state = (t: number) => {
    const n = speedAt(t) * c.rpm;
    const T = tempAt(t);
    const b = n > 0.5 ? bearingAt(c.load, c.width, D, c.psi, c.vg, n, T) : null;
    return { n, T, b };
  };
  return {
    id: 'start',
    label: L('Пуск и спиране', 'Start and stop'),
    icon: 'cycle',
    duration: S.end,
    view: { target: [0, -15, 0], dir: [0.8, 0.45, 0.9], radius: 210 },
    rigs: [],
    rates: (t) => ({ shaft: speedAt(t), ring: speedAt(Math.max(0, t - RING_LAG)) }),
    pose() {},
    captionAt(t) {
      const { n, T, b } = state(t);
      if (t < S.rest || !b)
        return t < S.run
          ? L('В покой: валът лежи на бабита – метал до метал. Маслото е студено, колкото въздуха.', 'At rest: the shaft lies on the white metal – metal on metal. The oil is as cold as the air.')
          : L(
              `Спрял. Маслото е ${nb(T, 0)} °C и бавно изстива; при следващия пуск валът отново тръгва от бабита.`,
              `Stopped. The oil is at ${T.toFixed(0)} °C and slowly cools down; at the next start the shaft again sets off from the white metal.`,
            );
      const mixed = b.h0 < LIMITS.hLim;
      if (t < S.start)
        return mixed
          ? L(
              `Пуск, ${nb(n, 0)} min⁻¹: маслото още не носи – слоят е ${nb(b.h0, 1)} µm, под ${LIMITS.hLim} µm. Смесено триене: валът се влачи по бабита.`,
              `Starting, ${n.toFixed(0)} min⁻¹: the oil does not carry yet – the film is ${b.h0.toFixed(1)} µm, under ${LIMITS.hLim} µm. Mixed friction: the shaft drags over the white metal.`,
            )
          : L(
              `Пуск, ${nb(n, 0)} min⁻¹: студеното масло е гъсто и над ${nb(nColdLimit, 0)} min⁻¹ валът изплува – слой ${nb(b.h0, 1)} µm, триене ${nb(b.Pf, 0)} W.`,
              `Starting, ${n.toFixed(0)} min⁻¹: the cold oil is thick and above ${nColdLimit.toFixed(0)} min⁻¹ the shaft floats – a film of ${b.h0.toFixed(1)} µm, ${b.Pf.toFixed(0)} W of friction.`,
            );
      if (t < S.warm) {
        const h = (hours * (t - S.start)) / (S.warm - S.start);
        return L(
          `Загряване (${nb(h, 1)} h от ${nb(hours, 1)} h): маслото е ${nb(T, 0)} °C, слоят изтънява до ${nb(b.h0, 1)} µm, триенето пада на ${nb(b.Pf, 0)} W. Пръстенът носи масло от ваната.`,
          `Warming up (${h.toFixed(1)} h of ${hours.toFixed(1)} h): the oil is at ${T.toFixed(0)} °C, the film thins to ${b.h0.toFixed(1)} µm, the friction falls to ${b.Pf.toFixed(0)} W. The ring brings oil up from the sump.`,
        );
      }
      if (t < S.run)
        return L(
          `Топъл режим: ${nb(T, 0)} °C – ${nb(b.Pf, 0)} W от триенето излизат през корпуса. Слой ${nb(b.h0, 1)} µm, ${nb(b.h0 / LIMITS.hLim, 1)} пъти над h_lim.`,
          `Running warm: ${T.toFixed(0)} °C – the ${b.Pf.toFixed(0)} W of friction leave through the housing. A film of ${b.h0.toFixed(1)} µm, ${(b.h0 / LIMITS.hLim).toFixed(1)} times h_lim.`,
        );
      return mixed
        ? L(
            `Спиране, ${nb(n, 0)} min⁻¹: топлото масло е рядко и под ${nb(nWarmLimit, 0)} min⁻¹ слоят (${nb(b.h0, 1)} µm) не стига – смесено триене много по-рано, отколкото при пуска (${nb(nColdLimit, 0)} min⁻¹). Затова износва спирането.`,
            `Stopping, ${n.toFixed(0)} min⁻¹: the warm oil is thin and below ${nWarmLimit.toFixed(0)} min⁻¹ the film (${b.h0.toFixed(1)} µm) is not enough – mixed friction much sooner than at the start (${nColdLimit.toFixed(0)} min⁻¹). That is why stopping wears it.`,
          )
        : L(
            `Спиране, ${nb(n, 0)} min⁻¹: слоят изтънява – ${nb(b.h0, 1)} µm.`,
            `Stopping, ${n.toFixed(0)} min⁻¹: the film thins – ${b.h0.toFixed(1)} µm.`,
          );
    },
  };
}
