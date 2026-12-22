/**
 * Gear trains: ratios, speeds, torques, tooth forces and planetary sets. The tooth geometry itself is in
 * src/core/involute.ts (re-exported here), so the 3D builder and the checks use one formula.
 * Units: mm, rpm, N·m, N, rad / degrees where named. Pure logic.
 */
import { assertInRange, assertInteger, assertNonNegative, assertPositive, degToRad, nmToNmm } from './units';

export { gearDims, centreDistance, contactRatio, minTeethNoUndercut, spanMeasurement } from '../involute';
export type { GearDims } from '../involute';

/**
 * Ratio of one external pair: i = z₂ / z₁ (driver z₁). n₂ = n₁ / i, opposite sense.
 * @example gearRatio(20, 40) = 2
 */
export function gearRatio(zDriver: number, zDriven: number): number {
  assertInteger('zDriver', zDriver);
  assertInteger('zDriven', zDriven);
  return zDriven / zDriver;
}

/** Ratio of stages in series: i = i₁·i₂·…, each i > 0. */
export function trainRatio(ratios: readonly number[]): number {
  if (ratios.length === 0) throw new RangeError('ratios must not be empty');
  return ratios.reduce((acc, r, k) => {
    assertPositive(`ratios[${k}]`, r);
    return acc * r;
  }, 1);
}

/** Output speed n₂ = n₁ / i (magnitude), rpm. */
export function outputSpeed(inputRpm: number, ratio: number): number {
  assertNonNegative('inputRpm', inputRpm);
  assertPositive('ratio', ratio);
  return inputRpm / ratio;
}

/** Output torque T₂ = T₁·i·η, N·m. */
export function outputTorque(inputTorqueNm: number, ratio: number, eta = 1): number {
  assertNonNegative('inputTorqueNm', inputTorqueNm);
  assertPositive('ratio', ratio);
  assertInRange('eta', eta, Number.MIN_VALUE, 1);
  return inputTorqueNm * ratio * eta;
}

/** Pitch diameter d = m·z / cos β, mm (β = 0 for spur gears). */
export function pitchDiameter(m: number, z: number, helixDeg = 0): number {
  assertPositive('m', m);
  assertInteger('z', z);
  assertInRange('helixDeg', helixDeg, 0, 45);
  return (m * z) / Math.cos(degToRad(helixDeg));
}

/**
 * Tooth forces on a spur or helical gear at the pitch circle (frictionless):
 * Ft = 2T/d, Fr = Ft·tan αn / cos β, Fa = Ft·tan β. Forces in N.
 * @param torqueNm N·m on this gear @param d pitch diameter, mm
 * @example toothForces(100, 80) → Ft = 2500 N, Fr ≈ 909.9 N (α = 20°)
 */
export function toothForces(torqueNm: number, d: number, alphaDeg = 20, helixDeg = 0): { Ft: number; Fr: number; Fa: number } {
  assertNonNegative('torqueNm', torqueNm);
  assertPositive('d', d);
  assertInRange('alphaDeg', alphaDeg, 10, 35);
  assertInRange('helixDeg', helixDeg, 0, 45);
  const Ft = (2 * nmToNmm(torqueNm)) / d;
  const beta = degToRad(helixDeg);
  return { Ft, Fr: (Ft * Math.tan(degToRad(alphaDeg))) / Math.cos(beta), Fa: Ft * Math.tan(beta) };
}

/**
 * Simple planetary set (sun, planets, ring, carrier): teeth must satisfy z_ring = z_sun + 2·z_planet for equal
 * modules and no profile shift, and the planets can be equally spaced only if (z_sun + z_ring) / N is an integer.
 * @returns the problems found; an empty list means the set can be built.
 */
export function planetaryProblems(zSun: number, zPlanet: number, zRing: number, planets: number): string[] {
  assertInteger('zSun', zSun);
  assertInteger('zPlanet', zPlanet);
  assertInteger('zRing', zRing);
  assertInteger('planets', planets);
  const out: string[] = [];
  if (zRing !== zSun + 2 * zPlanet) out.push(`z_ring ${zRing} != z_sun + 2·z_planet = ${zSun + 2 * zPlanet}`);
  if ((zSun + zRing) % planets !== 0) out.push(`(z_sun + z_ring) = ${zSun + zRing} is not divisible by ${planets} planets`);
  // Neighbouring planets must not touch: tip circles closer than the spacing (x = 0, standard addendum m).
  const a = (zSun + zPlanet) / 2; // centre distance in modules
  const spacing = 2 * a * Math.sin(Math.PI / planets);
  if (spacing <= zPlanet + 2) out.push(`${planets} planets of z=${zPlanet} overlap (spacing ${spacing.toFixed(2)}m <= tip ${zPlanet + 2}m)`);
  return out;
}

/**
 * Willis equation of a simple planetary set: (n_sun − n_c)/(n_ring − n_c) = −z_ring/z_sun.
 * Give two of the three speeds (rpm, signed) and get the third.
 */
export function planetarySpeeds(
  zSun: number,
  zRing: number,
  known: { sun?: number; ring?: number; carrier?: number },
): { sun: number; ring: number; carrier: number } {
  assertInteger('zSun', zSun);
  assertInteger('zRing', zRing);
  const k = zRing / zSun;
  const { sun, ring, carrier } = known;
  const given = [sun, ring, carrier].filter((v) => v !== undefined).length;
  if (given !== 2) throw new RangeError(`exactly two of sun, ring, carrier must be given, got ${given}`);
  // n_sun + k·n_ring = (1 + k)·n_carrier
  if (carrier === undefined) return { sun: sun!, ring: ring!, carrier: (sun! + k * ring!) / (1 + k) };
  if (sun === undefined) return { sun: (1 + k) * carrier - k * ring!, ring: ring!, carrier };
  return { sun, ring: ((1 + k) * carrier - sun) / k, carrier };
}
