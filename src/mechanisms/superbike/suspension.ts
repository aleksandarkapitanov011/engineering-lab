/**
 * The bike's suspension over a hump, worked out from its springs and dampers: for each wheel a quarter of the bike –
 * the sprung mass on its spring, the unsprung mass (wheel, brake, part of the arm or fork) on the tyre, and the road.
 *
 *   ms·zs″ = F(s, s′) − ms·g          F = spring + damper + the rubber stops, all brought to the wheel
 *   mu·zu″ = T − F(s, s′) − mu·g      T = kt·(road − zu), never below 0: the tyre pushes, it does not pull
 *   s = zu − zs                        travel of the wheel, 0 … stroke, from hanging free
 *
 * Masses, rear spring, linkage and tyre are those of the notebook (physics.ts): there too the whole load of a wheel is
 * taken as sprung. The linkage's ratio falls along the travel, so the rear is progressive; compression and rebound have
 * their own damping. The two ends do not feel each other (no pitching inertia) and there is no friction in the seals.
 * Units: m, N, kg, s inside; a setting is given in mm, N/mm, kg and clicks, as a rider knows it.
 */
import { RAKE_DEG, WHEELBASE } from './params';
import { FRONT_SHARE, G, MASS, SUSP, linkRatio } from './physics';
import { AXLE_TRAVEL } from './swingarm';

export type End = 'front' | 'rear';
export const ENDS: End[] = ['front', 'rear'];

/** Setting of one end: spring (N/mm; both fork springs together), its preload (mm), damping clicks from open. */
export interface EndSetup {
  spring: number;
  preload: number;
  compression: number;
  rebound: number;
}
export interface Setup {
  rider: number;
  front: EndSetup;
  rear: EndSetup;
}

/** The rider in the notebook's 275 kg (the handlebar's stress analysis has the same one), and their share on the front wheel (assumed). */
export const RIDER = { kg: 75, front: 0.45 };
/** Damping screws: clicks from open, each one this much more than the last; the middle is the standard. */
export const CLICKS = { max: 20, mid: 10, step: 1.13 };

export const STANDARD: Setup = {
  rider: RIDER.kg,
  front: { spring: 21, preload: 18, compression: CLICKS.mid, rebound: CLICKS.mid },
  rear: { spring: SUSP.ks / 1000, preload: 16, compression: CLICKS.mid, rebound: CLICKS.mid },
};

const COS = Math.cos((RAKE_DEG * Math.PI) / 180);

/**
 * What does not depend on the setting. `drawn`: the travel at which the model stands as drawn; from there its parts have
 * room for the rest of the stroke (rear: AXLE_TRAVEL; front: up to the mudguard under the nose's air duct). A real bike
 * has some 120–130 mm; the stops are put where the model's own parts end. Front masses, tyre and damping are assumed.
 */
export const ENDS_DATA: Record<End, { ms: number; mu: number; kt: number; c: { compression: number; rebound: number }; drawn: number; stroke: number }> = {
  front: { ms: MASS * FRONT_SHARE, mu: 18, kt: 180000, c: { compression: 650, rebound: 1400 }, drawn: 32, stroke: 78 },
  rear: { ms: SUSP.ms, mu: SUSP.mu, kt: SUSP.kt, c: { compression: 3400, rebound: 7600 }, drawn: AXLE_TRAVEL.down, stroke: AXLE_TRAVEL.down + AXLE_TRAVEL.up },
};
/** The stops at the ends of the travel – rubber where it goes in, a short spring where the wheel hangs: their length (mm of wheel travel) and how hard they are (N). F = hard·u / (1 − u), so they are never passed. */
export const STOP = { bump: 15, top: 10, bumpHard: 1800, topHard: 4000 };

/** Travel of the spring (mm) at wheel travel s (mm): the rear one through the linkage (∫ds / ratio), the fork along its raked legs. */
export function springTravel(end: End, s: number): number {
  if (end === 'front') return s / COS;
  const slope = (SUSP.lrTop - SUSP.lrBottom) / SUSP.travel;
  return Math.log(SUSP.lrTop / (SUSP.lrTop - slope * s)) / slope;
}
/** Wheel travel per spring travel at s (mm). */
export const ratioAt = (end: End, s: number): number => (end === 'front' ? COS : linkRatio(s));

/** Sprung mass (kg) on a wheel with a rider of `rider` kg. */
export const sprungMass = (end: End, rider: number): number => ENDS_DATA[end].ms + (rider - RIDER.kg) * (end === 'front' ? RIDER.front : 1 - RIDER.front);

/** Force of the spring at the wheel (N) at wheel travel s (mm). */
export const springForce = (end: End, set: EndSetup, s: number): number => (set.spring * (set.preload + springTravel(end, s))) / ratioAt(end, s);

const squeezed = (u: number, hard: number): number => (u <= 0 ? 0 : (hard * u) / (1 - Math.min(u, 0.995)));
/** Force of the stops at the wheel (N): up at the end of the travel, down where the wheel hangs. */
export const stopForce = (end: End, s: number): number => squeezed((s - (ENDS_DATA[end].stroke - STOP.bump)) / STOP.bump, STOP.bumpHard) - squeezed((STOP.top - s) / STOP.top, STOP.topHard);

/** Damping at the wheel (N·s/m) at travel s (mm), the wheel going in (`compression`) or out (`rebound`). */
export function damping(end: End, set: EndSetup, s: number, way: 'compression' | 'rebound'): number {
  return (ENDS_DATA[end].c[way] * CLICKS.step ** (set[way] - CLICKS.mid)) / ratioAt(end, s) ** 2;
}

/** Stiffness at the wheel (N/m): how fast the force of the spring (and the stops) grows at travel s (mm). */
export function stiffness(end: End, set: EndSetup, s: number): number {
  const f = (x: number): number => springForce(end, set, x) + stopForce(end, x);
  return ((f(s + 0.01) - f(s - 0.01)) / 0.02) * 1000;
}

/** Sag (mm): where the spring carries `kg`. */
export function sag(end: End, set: EndSetup, kg: number): number {
  let [lo, hi] = [0, ENDS_DATA[end].stroke];
  for (let i = 0; i < 60; i++) {
    const s = (lo + hi) / 2;
    if (springForce(end, set, s) + stopForce(end, s) < kg * G) lo = s;
    else hi = s;
  }
  return (lo + hi) / 2;
}

/** Hump of the road (mm) and the speed it is ridden over (km/h); the calculation goes on this long after a wheel meets it (s). */
export const HUMP = { h: 25, len: 1200, speed: 50 };
export const RUN_TIME = 1.2;
const V = HUMP.speed / 3.6;
/** The rear wheel meets the hump this much later (s). */
export const REAR_LATER = WHEELBASE / 1000 / V;
/** Height of the road (m) under a wheel t s after it met the hump. */
export const roadAt = (t: number): number => {
  const u = (t * V) / (HUMP.len / 1000);
  return u <= 0 || u >= 1 ? 0 : ((HUMP.h / 1000) * (1 - Math.cos(2 * Math.PI * u))) / 2;
};

/** One wheel over the hump; samples every `every` s. */
export interface Ride {
  end: End;
  every: number;
  /** Wheel travel (mm), height of the bike over its place at rest (mm), of the wheel (mm), load on the road (N). */
  travel: Float64Array;
  body: Float64Array;
  wheel: Float64Array;
  load: Float64Array;
  sag: number;
  mass: number;
  /** Largest travel (mm), the time off the road (s) and how high (mm), the hardest push on the bike (N). */
  top: number;
  air: number;
  hop: number;
  push: number;
  /** Energy (J): given by the road, turned to heat by the damper, and what the bike holds more than at the start. */
  energy: { road: number; heat: number; held: number };
}

export interface RideOptions {
  time?: number;
  step?: number;
  road?: (t: number) => number;
  /** Start with the bike this much (mm) above its place at rest. */
  lift?: number;
}

/** Rides one wheel over the hump (or another `road`), with steps of `step` s (Runge–Kutta, 4th order). */
export function ride(end: End, set: EndSetup, rider: number, opt: RideOptions = {}): Ride {
  const { time = RUN_TIME, step = 2e-4, road = roadAt, lift = 0 } = opt;
  const { mu, kt } = ENDS_DATA[end];
  const ms = sprungMass(end, rider);
  const s0 = sag(end, set, ms);
  const zu0 = (-(ms + mu) * G) / kt;
  const zs0 = zu0 - s0 / 1000;

  const elastic = (s: number): number => springForce(end, set, s) + stopForce(end, s);
  const damp = (s: number, v: number): number => damping(end, set, s, v > 0 ? 'compression' : 'rebound') * v;
  const tyre = (t: number, zu: number): number => Math.max(0, kt * (road(t) - zu));
  const slope = (t: number): number => (road(t + 1e-6) - road(t - 1e-6)) / 2e-6;
  /** Heights and speeds of the two masses, heat, work of the road (which moves the tyre's foot): how fast each changes. */
  const rate = (t: number, y: Float64Array, to: Float64Array): void => {
    const d = damp((y[2] - y[0]) * 1000, y[3] - y[1]);
    const f = elastic((y[2] - y[0]) * 1000) + d;
    const T = tyre(t, y[2]);
    to[0] = y[1];
    to[1] = f / ms - G;
    to[2] = y[3];
    to[3] = (T - f) / mu - G;
    to[4] = d * (y[3] - y[1]);
    to[5] = T * slope(t);
  };

  // Energy the springs hold, from the forces themselves (∫F ds, trapezes of a hundredth of a millimetre).
  const between = (a: number, b: number): number => {
    const n = Math.max(1, Math.ceil(Math.abs(b - a) / 0.01));
    let sum = 0;
    for (let i = 0; i < n; i++) sum += (elastic(a + ((b - a) * i) / n) + elastic(a + ((b - a) * (i + 1)) / n)) / 2;
    return (sum * (b - a)) / n / 1000;
  };

  const every = 1e-3;
  const per = Math.max(1, Math.round(every / step));
  const h = every / per;
  const n = Math.round(time / every) + 1;
  const out = { travel: new Float64Array(n), body: new Float64Array(n), wheel: new Float64Array(n), load: new Float64Array(n) };
  const y = Float64Array.from([zs0 + lift / 1000, 0, zu0, 0, 0, 0]);
  const start = y.slice();
  // Runge–Kutta: the four slopes and the state they are taken at.
  const [k1, k2, k3, k4, q] = Array.from({ length: 5 }, () => new Float64Array(6));
  const ahead = (k: Float64Array, by: number): Float64Array => {
    for (let m = 0; m < 6; m++) q[m] = y[m] + by * k[m];
    return q;
  };
  let [top, air, hop, push] = [0, 0, 0, 0];
  for (let i = 0; ; i++) {
    const s = (y[2] - y[0]) * 1000;
    const t = i * every;
    [out.travel[i], out.body[i], out.wheel[i], out.load[i]] = [s, (y[0] - zs0) * 1000, (y[2] - zu0) * 1000, tyre(t, y[2])];
    if (i === n - 1) break;
    for (let j = 0; j < per; j++) {
      const a = t + j * h;
      rate(a, y, k1);
      rate(a + h / 2, ahead(k1, h / 2), k2);
      rate(a + h / 2, ahead(k2, h / 2), k3);
      rate(a + h, ahead(k3, h), k4);
      for (let m = 0; m < 6; m++) y[m] += (h / 6) * (k1[m] + 2 * k2[m] + 2 * k3[m] + k4[m]);
      const now = (y[2] - y[0]) * 1000;
      top = Math.max(top, now);
      push = Math.max(push, elastic(now) + damp(now, y[3] - y[1]));
      const gap = y[2] - road(a + h);
      if (gap > 0) {
        air += h;
        hop = Math.max(hop, gap * 1000);
      }
    }
  }
  const tyreHeld = (t: number, zu: number): number => (kt * Math.max(0, road(t) - zu) ** 2) / 2;
  const moving = (q: Float64Array): number => (ms * q[1] ** 2 + mu * q[3] ** 2) / 2 + G * (ms * q[0] + mu * q[2]);
  const held = moving(y) - moving(start) + between((start[2] - start[0]) * 1000, (y[2] - y[0]) * 1000) + tyreHeld((n - 1) * every, y[2]) - tyreHeld(0, start[2]);
  return { end, every, ...out, sag: s0, mass: ms, top: Math.max(top, out.travel[0]), air, hop, push, energy: { road: y[5], heat: y[4], held } };
}

/** What a setting is like before it is ridden: its natural frequency (Hz) and the damping ratios, at the sag. */
export function character(end: End, set: EndSetup, rider: number): { hz: number; compression: number; rebound: number } {
  const ms = sprungMass(end, rider);
  const s = sag(end, set, ms);
  const k = stiffness(end, set, s);
  const zeta = (way: 'compression' | 'rebound'): number => damping(end, set, s, way) / (2 * Math.sqrt(k * ms));
  return { hz: Math.sqrt(k / ms) / (2 * Math.PI), compression: zeta('compression'), rebound: zeta('rebound') };
}
