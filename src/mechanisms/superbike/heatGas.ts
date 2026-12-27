/**
 * What the walls of a cylinder feel: one working cycle of the engine, degree by degree – pressure and temperature of the
 * gas, and how strongly it gives heat to the walls (Woschni). Petrol and air come from the notebook's intake pages
 * (physicsRide.ts); compression ratio, burning time and the pressures in the pipes are usual values, assumed.
 */
import { BORE, STROKE, VALVES, CYLINDERS } from './physics';
import { AFR_EXACT, AIR_SHOT, V_CYL } from './physicsRide';
import { piston } from './physicsMore';

export const CYCLE = { ratio: 13.5, spark: 338, burn: 62, hu: 43.5e6, burnt: 0.95, residual: 0.07, pIn: 101e3, pOut: 115e3, Tin: 335 };
const R = 287;
/** Heat capacity of the gas (J/(kg·K)) grows as it gets hot. */
const cv = (T: number): number => 700 + 0.2 * (T - 300);
const AREA = (Math.PI / 4) * (BORE / 1000) ** 2;
const VD = V_CYL * 1e-6;
const VC = VD / (CYCLE.ratio - 1);
/** Closing of the intake and opening of the exhaust, deg with 360 the firing top dead centre here. */
const CLOSED = VALVES.intake.open + VALVES.intake.dur - 360;
const OPENED = VALVES.exhaust.open + 360;

export interface GasCycle {
  /** Per degree, 0…719 (0: start of the intake stroke, 360: firing top dead centre): pressure Pa, temperature K, W/(m²·K). */
  p: Float64Array;
  T: Float64Array;
  h: Float64Array;
  /** How far down the piston is, mm. */
  x: Float64Array;
  /** Torque the gas gives the crank, all cylinders, N·m. */
  torque: number;
  /** Heat into the walls of one cylinder, W. */
  loss: number;
  /** Mean strength, and the temperature the walls feel (weighed with it), °C. */
  hMean: number;
  feel: number;
  /** Temperature of the gas as it leaves, the mean by mass (°C), and the gas through one cylinder, kg/s. */
  exhaust: number;
  flow: number;
}

const kept = new Map<string, GasCycle>();
/** `load`: how full the cylinder is, 0…1; `wall`: °C. */
export function gasCycle(n: number, load: number, wall = 200): GasCycle {
  const key = [n, load, wall].join();
  let g = kept.get(key);
  if (!g) {
    if (kept.size > 60) kept.clear();
    kept.set(key, (g = work(n, load, wall)));
  }
  return g;
}

function work(n: number, load: number, wall: number): GasCycle {
  const [p, T, h, x] = [0, 1, 2, 3].map(() => new Float64Array(720));
  const V = new Float64Array(721);
  for (let a = 0; a <= 720; a++) V[a] = VC + (AREA * piston(a % 360, n).x) / 1000;
  for (let a = 0; a < 720; a++) x[a] = piston(a % 360, n).x;
  const air = AIR_SHOT * 1e-6 * load;
  const m = air * (1 + 1 / 13) + CYCLE.residual * AIR_SHOT * 1e-6;
  const speed = (2 * (STROKE / 1000) * n) / 60;
  const dt = 1 / (6 * n);
  const q = (air / AFR_EXACT) * CYCLE.hu * CYCLE.burnt;
  const burnt = (a: number): number => (a <= CYCLE.spark ? 0 : 1 - Math.exp(-5 * ((a - CYCLE.spark) / CYCLE.burn) ** 3));
  const woschni = (P: number, K: number, w: number): number => 3.26 * (BORE / 1000) ** -0.2 * (P / 1000) ** 0.8 * K ** -0.55 * w ** 0.8;
  const wallArea = (a: number): number => 2 * AREA + Math.PI * (BORE / 1000) * ((x[a] + 3) / 1000);
  const Tw = wall + 273.15;

  // Closed: compression, burning, expansion.
  let K = CYCLE.Tin * (0.8 + 0.2 * load) + 45;
  const start = { p: (m * R * K) / V[CLOSED], V: V[CLOSED], T: K };
  let loss = 0;
  let done = 0;
  for (let a = CLOSED; a < OPENED; a++) {
    const P = (m * R * K) / V[a];
    const motored = start.p * (start.V / V[a]) ** 1.33;
    const w = 2.28 * speed + (a > CYCLE.spark ? 3.24e-3 * ((VD * start.T) / (start.p * start.V)) * Math.max(0, P - motored) : 0);
    [p[a], T[a], h[a]] = [P, K, woschni(P, K, w)];
    const out = h[a] * wallArea(a) * (K - Tw) * dt;
    loss += out;
    const dV = V[a + 1] - V[a];
    // (The pressure in the middle of the step, by one trial.)
    const heat = q * (burnt(a + 1) - burnt(a)) - out;
    const K1 = K + (heat - P * dV) / (m * cv(K));
    const Pm = (P + (m * R * K1) / V[a + 1]) / 2;
    K += (heat - Pm * dV) / (m * cv(K));
    done += Pm * dV;
  }
  // The exhaust opens: the pressure falls to that in the pipe within about 50°, what stays behind expands; then the piston pushes out.
  const [pE, TE] = [(m * R * K) / V[OPENED], K];
  let left = 0;
  let carried = 0;
  let before = m;
  for (let a = OPENED; a < 720; a++) {
    const P = CYCLE.pOut + (pE - CYCLE.pOut) * Math.exp(-(a - OPENED) / 22);
    K = TE * (P / pE) ** 0.24;
    [p[a], T[a], h[a]] = [P, K, woschni(P, K, 6.18 * speed)];
    loss += h[a] * wallArea(a) * (K - Tw) * dt;
    done += P * (V[a + 1] - V[a]);
    const now = Math.min(before, (P * V[a]) / (R * K));
    // Gas on its way out still holds its energy with the pressure's work: it is a little cooler after the valve than before it.
    left += before - now;
    carried += (before - now) * K * 0.97;
    before = now;
  }
  // Fresh mixture.
  const P = CYCLE.pIn * (0.25 + 0.75 * load);
  for (let a = 0; a < CLOSED; a++) {
    [p[a], T[a], h[a]] = [P, CYCLE.Tin, woschni(P, CYCLE.Tin, 6.18 * speed)];
    loss += h[a] * wallArea(a) * (CYCLE.Tin - Tw) * dt;
    done += P * (V[a + 1] - V[a]);
  }
  const sum = h.reduce((s, v) => s + v, 0);
  return {
    p,
    T,
    h,
    x,
    torque: (done * CYLINDERS) / (4 * Math.PI),
    loss: (loss * n) / 120,
    hMean: sum / 720,
    feel: h.reduce((s, v, a) => s + v * T[a], 0) / sum - 273.15,
    exhaust: carried / left - 273.15,
    flow: (air * (1 + 1 / 13) * n) / 120,
  };
}
