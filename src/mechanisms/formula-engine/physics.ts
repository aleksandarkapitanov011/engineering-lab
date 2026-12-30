/** Figures of the engine at work: published limits, what follows from them, and the few assumptions they need. */
import { RPM, STROKE, VOLUME } from './params';

/** Energy the fuel may bring in an hour, MJ/h [published]: it rises with the speed and levels off at 10,500 min⁻¹. */
export const fuelEnergy = (rpm: number): number => Math.min(3000, 0.27 * rpm + 165);
/** Power in the fuel, kW [calculated]. */
export const fuelPower = (rpm: number): number => (fuelEnergy(rpm) * 1000) / 3600;
/** Assumed: share of the fuel's energy that reaches the crankshaft, heat of a kilogram of fuel, air for a kilogram of it. */
export const ASSUMED = { share: 0.48, fuel: 41, air: 18.5, intakeK: 328, filling: 0.98 };
/** The electric machine: most power [published], kW. */
export const ELECTRIC = 350;

/** Power at the crankshaft, kW: a warm engine on full throttle; nothing below idle. */
export const power = (rpm: number): number => (rpm < RPM.idle * 0.6 ? 0 : fuelPower(rpm) * ASSUMED.share);
export const torque = (rpm: number): number => (rpm > 0 ? (power(rpm) * 1000 * 60) / (2 * Math.PI * rpm) : 0);
/** Fuel, g/s, and the air to burn it, kg/s. */
export const fuelFlow = (rpm: number): number => ((fuelEnergy(rpm) / ASSUMED.fuel) * 1000) / 3600;
export const airFlow = (rpm: number): number => (fuelFlow(rpm) * ASSUMED.air) / 1000;
/** Pressure in the plenum that puts this air into the cylinders, bar absolute: p = ρ·R·T. */
export function intakeBar(rpm: number): number {
  if (rpm < RPM.idle * 0.6) return 1;
  const litres = ((VOLUME / 1e6) * rpm * ASSUMED.filling) / 120; // m³/s
  return Math.max(1, ((airFlow(rpm) / litres) * 287 * ASSUMED.intakeK) / 1e5);
}
/** Mean speed of the pistons, m/s; their greatest acceleration, m/s² (first two orders). */
export const pistonSpeed = (rpm: number): number => (2 * STROKE * rpm) / 60000;
export const pistonAcceleration = (rpm: number, rod: number): number => (STROKE / 2000) * ((2 * Math.PI * rpm) / 60) ** 2 * (1 + STROKE / 2 / rod);
/** Ideal efficiency of the cycle at a compression ratio (air, κ = 1.4). */
export const ideal = (ratio: number, k = 1.4): number => 1 - ratio ** (1 - k);
