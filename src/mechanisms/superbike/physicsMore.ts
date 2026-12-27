/**
 * Numbers behind notebook pages 12–17 of the superbike: the brake hydraulics and the heat in the discs, the grip of
 * a sliding tyre and the ABS, the engine speed over a gear change, the forces on a piston, the cooling and the oil
 * film of the crank bearings. Sizes come from the model; what the model does not have (masses, oil, friction) is a
 * usual value for such a bike, named here once.
 */
import { DISC_HALF, ROTOR, R_OUT } from './brakes';
import { CRANK_R, ROD } from './engine';
import { GEARS } from './gearbox';
import { F_TYRE } from './params';
import { ETA, G, MASS, powerNeeded, wheelLoads } from './physics';

// ------------------------------------------------------------------ brakes: hydraulics and heat

/**
 * Front brake: Ø 26 mm pistons, two behind each pad, on the radius 146 mm (brakes.ts); a 19 mm master cylinder, a
 * lever that multiplies the fingers' force six times, and sintered pads with μ 0.45.
 */
export const BRAKE = { piston: 26, perPad: 2, r: 0.146, master: 19, lever: 6, mu: 0.45, rotorIn: 116, rho: 7800, cp: 480 };
const area = (d: number): number => (Math.PI / 4) * (d / 1000) ** 2;
/** Area behind one pad and of the master cylinder (m²), and how many times the fluid multiplies the force. */
export const A_PAD = BRAKE.perPad * area(BRAKE.piston);
export const A_MASTER = area(BRAKE.master);
/** The front brake's share of the braking when both wheels brake as hard as they are loaded, at `a` g. */
export const frontShare = (a: number): number => wheelLoads(-a).front / (MASS * G);

/** The front brake at a deceleration of `a` g: torque per disc (N·m), pad force (N), pressure (Pa), finger force (N). */
export function brakeChain(a: number): { torque: number; pad: number; p: number; finger: number } {
  const torque = (MASS * G * a * frontShare(a) * (F_TYRE / 1000)) / 2;
  const pad = torque / (2 * BRAKE.mu * BRAKE.r);
  const p = pad / A_PAD;
  return { torque, pad, p, finger: (p * A_MASTER) / BRAKE.lever };
}

/** One disc's steel ring (kg): its volume less the drilled holes. */
export const M_DISC = Math.PI * (R_OUT ** 2 - BRAKE.rotorIn ** 2 - ROTOR.holes.length * ROTOR.hole ** 2) * 2 * DISC_HALF * 1e-9 * BRAKE.rho;
/** Energy of the bike at v km/h (J), and how much one stop from there at 1 g heats the front discs (K). */
export const kinetic = (v: number): number => (MASS * (v / 3.6) ** 2) / 2;
export const discHeat = (v: number): number => (kinetic(v) * frontShare(1)) / (2 * M_DISC * BRAKE.cp);

// ------------------------------------------------------------------ slip and ABS

/** Grip of the tyre against its slip s (0 rolling … 1 locked), wet road (the "magic formula" of Pacejka). */
export const WET = { peak: 0.6, B: 14, C: 1.5 };
export const grip = (s: number): number => WET.peak * Math.sin(WET.C * Math.atan(WET.B * s));
/** The slip of the best grip. */
export const S_BEST = Math.tan(Math.PI / (2 * WET.C)) / WET.B;

export interface Stop {
  /** One sample every 10 ms: bike speed and wheel rim speed (m/s), slip. */
  v: number[];
  w: number[];
  s: number[];
  time: number;
  distance: number;
}

/**
 * An emergency stop on the wet road from v km/h: one wheel (0.5 kg·m²) that carries the weight of the bike's front
 * under braking. The rider asks for far more brake than the road can take.
 */
export const ABS_LETS_GO = 0.2;
const ABS_BUILDS = 0.1;
export function emergencyStop(kmh: number, abs: boolean): Stop {
  const N = wheelLoads(-WET.peak).front;
  const r = F_TYRE / 1000;
  const J = 0.5;
  const dt = 0.0005;
  const most = 1.7 * WET.peak * N * r;
  let v = kmh / 3.6;
  let w = v;
  let T = 0;
  let distance = 0;
  let time = 0;
  let was = 0;
  let build = true;
  const out: Stop = { v: [], w: [], s: [], time: 0, distance: 0 };
  for (let i = 0; v > 1 && i < 60000; i++) {
    const s = Math.max(0, (v - w) / v);
    // The ABS: lets go while the slip is past the best and still growing, holds while the wheel comes back, then
    // builds up again, slowly. The rider's hand alone only squeezes harder.
    if (s > ABS_LETS_GO) build = false;
    else if (s < ABS_BUILDS) build = true;
    const rate = !abs ? 3000 : build ? (T < 0.75 * WET.peak * N * r ? 3000 : 1400) : s >= was ? -5000 : 0;
    was = s;
    T = Math.min(most, Math.max(0, T + rate * dt));
    const F = grip(s) * N;
    v -= (F / (N / G)) * dt;
    w = Math.max(0, Math.min(v, w + ((F * r - T) / J) * r * dt));
    distance += v * dt;
    time += dt;
    if (i % 20 === 0) {
      out.v.push(v);
      out.w.push(w);
      out.s.push(s);
    }
  }
  return { ...out, time, distance };
}

// ------------------------------------------------------------------ gear change

/** Engine speed right after changing up from gear k (0 = 1st) at n: the wheel keeps its speed, the ratio falls. */
export const afterUpshift = (n: number, k: number): number => (n * (GEARS[k + 1].z2 / GEARS[k + 1].z1)) / (GEARS[k].z2 / GEARS[k].z1);

// ------------------------------------------------------------------ piston

/** What goes up and down with a piston (kg): piston, rings, pin and the small end of the rod. */
export const M_PISTON = 0.28;
export const LAMBDA = CRANK_R / ROD;
/** Mean piston speed (m/s). */
export const meanPistonSpeed = (n: number): number => (4 * (CRANK_R / 1000) * n) / 60;
/** Piston at crank angle a (deg from TDC), engine speed n: way from TDC (mm), speed (m/s, + down), acceleration (m/s², + down). */
export function piston(a: number, n: number): { x: number; v: number; acc: number } {
  const w = (n * Math.PI) / 30;
  const x = (q: number): number => CRANK_R + ROD - CRANK_R * Math.cos(q) - Math.sqrt(ROD ** 2 - (CRANK_R * Math.sin(q)) ** 2);
  const q = (a * Math.PI) / 180;
  const h = 1e-3;
  return { x: x(q), v: ((x(q + h) - x(q - h)) / (2 * h) / 1000) * w, acc: ((x(q + h) - 2 * x(q) + x(q - h)) / (h * h) / 1000) * w * w };
}

// ------------------------------------------------------------------ cooling

/** Heat stored per kelvin by the water and the metal round it (J/K), the thermostat's range and the fan's switch (°C), the air. */
export const COOL = { C: 40000, open: 78, full: 88, fanOn: 103, fanOff: 97, boil: 125, air: 25, idle: 3000, cp: 3800, dT: 8 };
/** Heat that goes into the water at a steady v km/h (W): about as much as the engine's useful power, and never under idling. */
export const waterHeat = (v: number): number => COOL.idle + powerNeeded(v) / ETA;
/** What the radiators give to the air per kelvin (W/K): the wind through the core, or the fans. */
export const radiatorUA = (v: number, fan: boolean): number => 12 + 35 * Math.max(v / 3.6, 0) ** 0.8 + (fan ? 90 : 0);
export const thermostat = (T: number): number => Math.min(1, Math.max(0, (T - COOL.open) / (COOL.full - COOL.open)));
/** How fast the water warms (K/s) at temperature T, speed v (km/h), the engine giving `heat` W. */
export const warming = (T: number, v: number, fan: boolean, heat = waterHeat(v)): number => (heat - radiatorUA(v, fan) * thermostat(T) * (T - COOL.air)) / COOL.C;
/** Water that has to go round to carry the heat of v km/h with only `dT` between in and out (l/min). */
export const waterFlow = (v: number): number => (waterHeat(v) / (COOL.cp * COOL.dT)) * 60;

// ------------------------------------------------------------------ oil film

/** A main bearing of the crank (Ø 42 mm journals, engine.ts): width, radial clearance (mm), hot oil (Pa·s), mean load (N). */
export const BEARING = { r: 21, width: 20, c: 0.025, eta: 0.01, load: 8000 };
/** Speed of the journal's surface (m/s). */
export const journalSpeed = (n: number): number => (2 * Math.PI * (BEARING.r / 1000) * n) / 60;
/** Load a film carries at eccentricity e (0 centred … 1 touching), N: Ocvirk's short bearing. */
export const filmLoad = (n: number, e: number): number => {
  const { width, c, eta } = BEARING;
  const k = (eta * journalSpeed(n) * (width / 1000) ** 3) / (c / 1000) ** 2;
  return ((k * e) / (4 * (1 - e * e) ** 2)) * Math.sqrt(16 * e * e + Math.PI ** 2 * (1 - e * e));
};
/** Where the journal settles under the load. */
export function eccentricity(n: number, load = BEARING.load): number {
  let lo = 0;
  let hi = 1 - 1e-6;
  for (let i = 0; i < 60; i++) {
    const m = (lo + hi) / 2;
    if (filmLoad(n, m) < load) lo = m;
    else hi = m;
  }
  return lo;
}
/** Thinnest oil film (µm). */
export const filmThickness = (n: number, load = BEARING.load): number => BEARING.c * (1 - eccentricity(n, load)) * 1000;
