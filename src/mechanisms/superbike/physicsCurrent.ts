/** Numbers of the notebook's page about the current (24): usual ones for a bike like this, not measured. */

/** Battery (V), the starter's current (A), what the regulator keeps (V), the terminals while the starter turns (V), the coil (V). */
export const ELECTRIC = { battery: 12, starter: 120, regulated: 14.2, cranking: 10.6, coil: 30000 };
/** Magnets of the generator's rotor: the current turns round at each of them passing a coil. */
export const MAGNETS = 12;
/** Power = voltage × current (W). */
export const electricPower = (U: number, I: number): number => U * I;
/** How many times a second the generator's current changes direction at n min⁻¹. */
export const reversals = (n: number): number => (MAGNETS * n) / 60;
/** Sparks a second: each of the four cylinders has one every second turn. */
export const sparks = (n: number): number => (4 * n) / 2 / 60;
