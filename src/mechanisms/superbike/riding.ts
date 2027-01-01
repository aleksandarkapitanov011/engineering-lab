/**
 * The gear a rider would be in at the bike's road speed. The drive's kinematics turn the wheels as in 6th
 * gear (the slider sets the crank's speed through it); the road speed that gives is ridden the way a quick
 * rider does: in the highest gear that keeps the engine in its power band, at least `SHIFT_FLOOR` min⁻¹.
 * So the bike pulls away in 1st, changes up as it gathers speed and is in 6th only on the straights. The
 * engine speed shown is then the one in that gear. While the gear-change motion runs, it sets the gear.
 */
import { GEARS, gearRatio } from './gearbox';
import { I_FINAL, I_PRIMARY, kmh, shift } from './params';

/** The lowest engine speed (min⁻¹) a sporty rider keeps the engine at before changing down. */
export const SHIFT_FLOOR = 6000;
/** Below this road speed (km/h) the bike stands: neutral. */
const STANDING = 2;

export interface Riding {
  /** '1'…'6', or 'N' standing. */
  gear: string;
  /** Gearbox ratio of that gear. */
  ratio: number;
  /** Engine speed, min⁻¹. */
  rpm: number;
  /** Road speed, km/h. */
  kmh: number;
  /** The dash's shift light: the engine is within 250 min⁻¹ of where this rider changes up (never in 6th). */
  shiftLight: boolean;
}

/** What the dash last read (cockpit.ts, driveDash): the engine speed, for the parts that follow it (throttle.ts). */
export const reading = { rpm: 0 };

/** Engine speed (min⁻¹) in gear `g` (1…6) at a rear-wheel speed of `wheelRpm`. */
const engineAt = (wheelRpm: number, g: number): number => wheelRpm * I_PRIMARY * gearRatio(g) * I_FINAL;

/** The gear a quick rider is in at a rear-wheel speed of `wheelRpm` (min⁻¹): the highest above the floor. */
export function gearFor(wheelRpm: number): number {
  for (let g = GEARS.length; g > 1; g--) if (engineAt(wheelRpm, g) >= SHIFT_FLOOR) return g;
  return 1;
}

/** Gear, engine speed and road speed at a rear-wheel speed of `wheelRpm` (min⁻¹). */
export function riding(wheelRpm: number): Riding {
  if (shift.engine !== null) return { gear: 'N', ratio: 0, rpm: shift.engine, kmh: 0, shiftLight: false };
  const w = Math.abs(wheelRpm);
  const v = kmh(w);
  if (!shift.auto) return { gear: shift.gear, ratio: shift.ratio, rpm: w * I_PRIMARY * shift.ratio * I_FINAL, kmh: v, shiftLight: false };
  if (v < STANDING) return { gear: 'N', ratio: 0, rpm: 0, kmh: 0, shiftLight: false };
  const g = gearFor(w);
  const rpm = engineAt(w, g);
  // The rider changes up as soon as the next gear keeps the engine at the floor: at this engine speed.
  const up = g < GEARS.length ? (SHIFT_FLOOR * gearRatio(g)) / gearRatio(g + 1) : Infinity;
  return { gear: String(g), ratio: gearRatio(g), rpm, kmh: v, shiftLight: rpm >= up - 250 };
}

/** The same with the crank at `crankRpm` on the slider; 0 there (or paused): the bike's engine stands as well. */
export const ridingAt = (crankRpm: number): Riding => (shift.engine !== null && !crankRpm ? { gear: 'N', ratio: 0, rpm: 0, kmh: 0, shiftLight: false } : riding(wheelFromCrank(crankRpm)));

/** The rear wheel's speed (min⁻¹) with the crank at `crankRpm` on the slider: through the drive's own gear. */
export const wheelFromCrank = (crankRpm: number): number => (Math.abs(crankRpm) * shift.pace) / (I_PRIMARY * shift.ratio * I_FINAL);
