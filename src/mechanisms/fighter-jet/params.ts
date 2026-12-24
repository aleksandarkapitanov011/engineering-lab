/**
 * Main dimensions of the fighter jet (mm): x forward, y up, z to the pilot's right; the ground is y = 0 and x = 0 lies
 * between the fins. They are measured on the 3D model (scripts/compress-jet.mjs), not taken from an aircraft's papers.
 */

/** Scene units per mm. */
export const S = 0.018;

/** Middle of the axles, and of the tyre across the jet. */
export const MAIN_AXLE = { x: 2969, y: 402, z: 1661 };
export const NOSE_AXLE = { x: 6320, y: 305, z: 0 };
/** The tyres' radii; the jet stands on them, so they roll on these too. */
export const R_MAIN = 402;
export const R_NOSE = 305;
export const TRACK = 2 * MAIN_AXLE.z;
export const WHEELBASE = NOSE_AXLE.x - MAIN_AXLE.x;

/** The ends of the airframe: the static wicks of the stabilisers, the tip of the nose probe; span; top of the fins. */
export const X_TAIL = -3464;
export const X_NOSE = 13756;
export const LENGTH = X_NOSE - X_TAIL;
export const SPAN = 11032;
export const HEIGHT = 4680;
/** Middle plane of the right-hand engine. */
export const ENGINE_Z = 858;

/** Speed on the ground (km/h) at a speed of the main wheels (min⁻¹). */
export const kmh = (rpm: number): number => ((Math.abs(rpm) * 2 * Math.PI) / 60) * (R_MAIN / 1000) * 3.6;
/** The fastest the wheels turn in the app: 300 km/h, about the speed of the take-off run's end. */
export const N_WHEEL = 2000;
