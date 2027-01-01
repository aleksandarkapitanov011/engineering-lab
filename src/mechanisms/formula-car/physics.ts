/**
 * The car on the road in numbers. A representative car of the class, not a particular one: the mass is the published
 * minimum with the driver (768 kg) and some fuel; downforce area and grip of the tyres are assumed (rounded).
 */
import { BRAKES, PEDAL, RATIO } from './brakes';
import { R_TYRE, WHEELBASE, type Axle } from './params';

export const G = 9.81;
/** Air at sea level, kg/m³. */
export const RHO = 1.225;
/** kg, with driver and about 30 kg of fuel. */
export const MASS = 800;
export const WEIGHT = MASS * G;
/** Downforce coefficient times area, m², wings set for a corner. */
export const CL_A = 3.5;
/** Grip: largest sideways force over the force that presses the tyres onto the road. */
export const MU = 1.7;

/* ----------------------------------------------------------------- braking
 * The road: the tyres hold μ times what presses them on it. Assumed: height of the centre of mass, its place between the
 * axles, friction of the pads, heat capacity. The resistance of the air, which helps, is left out. */
export const CG = { h: 300, front: 0.46 };
/** Friction of hot carbon pads on the disc. */
export const MU_PAD = 0.45;
/** Largest braking power (W) of the electric machine on the rear axle. */
export const P_MACHINE = 350e3;

export interface Braking {
  /** Deceleration in g and the whole braking force (N). */
  g: number;
  force: number;
  /** Share of the front axle, with the weight that shifts forwards. */
  front: number;
  /** Torque (N·m) each wheel needs, and what the electric machine takes of it at each rear wheel. */
  torque: Record<Axle, number>;
  machine: number;
  /** Pressure (bar) in the front calipers, and in the rear ones for what the machine leaves. */
  bar: Record<Axle, number>;
}
/** Area (mm²) of the pistons on one side of a caliper. */
export const pistonArea = (axle: Axle): number => (BRAKES[axle].pistons.length * Math.PI * BRAKES[axle].piston ** 2) / 4;
/** Torque (N·m) of a brake at `bar`: two pads, each pressed by its own pistons. */
export const brakeTorque = (axle: Axle, bar: number): number => (2 * MU_PAD * pistonArea(axle) * bar * 0.1 * BRAKES[axle].rp) / 1000;
/** Braking at the limit of the tyres at `v` km/h. */
export function braking(v: number): Braking {
  const load = WEIGHT + downforce(v);
  const force = MU * load;
  const shift = (force * CG.h) / WHEELBASE;
  const front = (CG.front * load + shift) / load;
  const wheel = (share: number): number => (share * force * R_TYRE) / 2000;
  const torque = { front: wheel(front), rear: wheel(1 - front) };
  const machine = Math.min(torque.rear, (P_MACHINE / (v / 3.6)) * (R_TYRE / 2000));
  return { g: force / WEIGHT, force, front, torque, machine, bar: { front: torque.front / brakeTorque('front', 1), rear: (torque.rear - machine) / brakeTorque('rear', 1) } };
}
/** From `v0` down to `v1` km/h at the limit: time (s), distance (m), energy (J), what the front discs and the machine take (J). */
export function stop(v0: number, v1: number): { t: number; s: number; energy: number; front: number; machine: number } {
  const out = { t: 0, s: 0, energy: 0, front: 0, machine: 0 };
  const dt = 0.001;
  for (let v = v0 / 3.6; v > v1 / 3.6; ) {
    const b = braking(v * 3.6);
    out.t += dt;
    out.s += v * dt;
    out.energy += b.force * v * dt;
    out.front += b.front * b.force * v * dt;
    out.machine += (2000 / R_TYRE) * b.machine * v * dt;
    v -= (b.force / MASS) * dt;
  }
  return out;
}
/** Mass (kg) of a disc without its bell, holes counted in; carbon in carbon, 1.8 g/cm³. */
export const discMass = (axle: Axle): number => {
  const { D, t, bore } = BRAKES[axle];
  return Math.PI * ((D / 2) ** 2 - bore ** 2) * t * 1.8e-6 * 0.85;
};
/** Heat capacity of hot carbon, J/(kg·K). */
export const C_DISC = 1500;
/** Push of the foot (N) for these pressures: both cylinders push back on the balance bar. */
export const footForce = (front: number, rear: number): number => ((front + rear) * 0.1 * Math.PI * PEDAL.bore ** 2) / 4 / RATIO;

/** Assumed mass (kg) of the driver with helmet and suit, and the force (N) with which the belts hold them when braking at the limit at `v` km/h. */
export const DRIVER = 75;
export const beltForce = (v: number): number => DRIVER * G * braking(v).g;

/** Road speed (km/h) at a speed of the wheels (min⁻¹), rolling without slip, and back. */
export const kmh = (rpm: number): number => (rpm * 2 * Math.PI * R_TYRE * 60) / 1e6;
export const wheelRpm = (v: number): number => (v * 1e6) / (2 * Math.PI * R_TYRE * 60);
export const TOP_SPEED = 340;

/** Downforce (N) at `v` km/h: it grows with the square of the speed. */
export const downforce = (v: number): number => 0.5 * RHO * (v / 3.6) ** 2 * CL_A;
/** The speed (km/h) at which the downforce equals the weight. */
export const V_WEIGHT = 3.6 * Math.sqrt((2 * WEIGHT) / (RHO * CL_A));

/** Sideways acceleration (in g) the tyres can hold at `v` km/h. */
export const sideways = (v: number, wings = true): number => (MU * (WEIGHT + (wings ? downforce(v) : 0))) / WEIGHT;
/** The fastest a corner of radius `r` (m) can be taken, km/h: m·v²/r = μ·(m·g + F). */
export function corner(r: number, wings = true): number {
  const k = wings ? (MU * RHO * CL_A) / (2 * MASS) : 0;
  // Above this radius the downforce grows as fast as the force needed: grip no longer sets the limit.
  return k * r >= 1 ? Infinity : 3.6 * Math.sqrt((MU * G) / (1 / r - k));
}
