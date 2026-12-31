/**
 * Main dimensions of the superbike (mm; x forward, y up, z to the rider's right, the chain on the left, −z).
 * Positions are those of the model (see glb.ts); the scene shows them at the scale S.
 */

/** Scene scale: mm → scene units (the bike then is as big as the gearboxes). */
export const S = 0.15;

export const Z_F = 15; // front sprocket
export const Z_R = 41; // rear sprocket
/** Primary drive (crank → clutch) and 6th gear (input → output shaft), teeth. */
export const PRIMARY = { z1: 31, z2: 56 };
export const SIXTH = { z1: 26, z2: 30 };
export const I_PRIMARY = PRIMARY.z2 / PRIMARY.z1;
export const I_SIXTH = SIXTH.z2 / SIXTH.z1;
export const I_FINAL = Z_R / Z_F;
export const I_TOTAL = I_PRIMARY * I_SIXTH * I_FINAL;

/**
 * The drive's gear: the kinematics turn in 6th, unless the gear-change motion is running ('N' while the dogs
 * are out). `ratio` is the gearbox ratio the drive turns at (in neutral, the last gear's: the wheel rolls on).
 * `pace` is the share of the set speed the drive turns at (the braking motion slows it down). `auto`: the
 * gear shown follows the road speed (riding.ts); off while the gear-change motion sets it. `cut`: the
 * quickshifter is cutting the ignition for a gear change (the dash's QS lamp). `engine`: the engine's speed (min⁻¹)
 * while the bike stands in neutral and the starting motion runs it; null otherwise.
 */
export const shift: { gear: string; ratio: number; pace: number; auto: boolean; cut: boolean; engine: number | null } = { gear: '6', ratio: I_SIXTH, pace: 1, auto: true, cut: false, engine: null };

/** Rolling radius of the tyres: 200/60 ZR17 at the back, 120/70 ZR17 at the front. */
export const R_TYRE = 336;
export const F_TYRE = 300;
/** Outer radius of the tyres as the model draws them (both wheels must roll on the same road). */
export const R_ROLL = 361.5;
export const F_ROLL = 314.5;

/** Axles, the gearbox output shaft (front sprocket) and the crankshaft, from the model. */
export const RW = { x: 0, y: 357.5 };
export const FW = { x: 1445, y: 319.8 };
export const CS = { x: 652, y: 448 };
export const CRANK = { x: 830, y: 480 };

export const WHEELBASE = FW.x - RW.x;
export const RAKE_DEG = 24.5;
/** Fork offset: the legs (and the axle) ahead of the steering axis, as fork.ts builds them. */
export const FORK_OFFSET = 30;
/** Steering lock each way (degrees): the fork turns this far in the steering motion, and nothing may stand in its way. */
export const STEER_LOCK_DEG = 22;
/** Trail: from the tyre contact point forward to where the steering axis meets the ground (≈ 110 mm). */
export const TRAIL = (F_ROLL * Math.sin((RAKE_DEG * Math.PI) / 180) - FORK_OFFSET) / Math.cos((RAKE_DEG * Math.PI) / 180);

/** Rolling speed (km/h) of the rear wheel at n rpm. */
export const kmh = (nWheel: number): number => (Math.abs(nWheel) * 2 * Math.PI * (R_TYRE / 1000) * 60) / 1000;
