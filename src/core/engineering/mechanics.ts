/**
 * Rotating machinery basics: torque, power, speed, centrifugal force, moments of inertia, efficiency.
 * Units: N·m, kW / W (named), rpm, mm, kg, N. Pure logic.
 */
import { assertInRange, assertNonNegative, assertPositive, mmToM, rpmToRadS } from './units';

/**
 * Torque from power and speed: T = P / ω = 9549.3·P[kW] / n[rpm].
 * @returns torque, N·m. Valid for n > 0.
 * @example torqueFromPower(1, 1000) ≈ 9.549 N·m
 */
export function torqueFromPower(powerKw: number, rpm: number): number {
  assertNonNegative('powerKw', powerKw);
  assertPositive('rpm', rpm);
  return (powerKw * 1000) / rpmToRadS(rpm);
}

/**
 * Power from torque and speed: P = T·ω.
 * @returns power, kW.
 * @example powerFromTorque(100, 3000) ≈ 31.42 kW
 */
export function powerFromTorque(torqueNm: number, rpm: number): number {
  assertNonNegative('torqueNm', torqueNm);
  assertNonNegative('rpm', rpm);
  return (torqueNm * rpmToRadS(rpm)) / 1000;
}

/**
 * Peripheral (tangential) speed of a point at diameter d: v = π·d·n / 60 000.
 * @param d diameter, mm. @returns m/s.
 * @example tangentialSpeed(100, 1000) ≈ 5.236 m/s
 */
export function tangentialSpeed(d: number, rpm: number): number {
  assertNonNegative('d', d);
  assertNonNegative('rpm', rpm);
  return (Math.PI * d * rpm) / 60000;
}

/**
 * Centrifugal force on a mass rotating at radius r: F = m·ω²·r.
 * @param massKg kg @param r radius, mm @returns N.
 * @example centrifugalForce(1, 100, 1000) ≈ 1096.6 N
 */
export function centrifugalForce(massKg: number, r: number, rpm: number): number {
  assertNonNegative('massKg', massKg);
  assertNonNegative('r', r);
  assertNonNegative('rpm', rpm);
  const w = rpmToRadS(rpm);
  return massKg * w * w * mmToM(r);
}

/**
 * Mass moment of inertia of a solid cylinder (disc) about its axis: J = m·r² / 2.
 * @param d diameter, mm @returns kg·m².
 */
export function inertiaSolidCylinder(massKg: number, d: number): number {
  assertNonNegative('massKg', massKg);
  assertNonNegative('d', d);
  const r = mmToM(d / 2);
  return (massKg * r * r) / 2;
}

/**
 * Mass moment of inertia of a thick-walled tube about its axis: J = m·(ro² + ri²) / 2.
 * @param D outside diameter, mm @param d inside diameter, mm (< D) @returns kg·m².
 */
export function inertiaHollowCylinder(massKg: number, D: number, d: number): number {
  assertNonNegative('massKg', massKg);
  assertPositive('D', D);
  assertNonNegative('d', d);
  if (d >= D) throw new RangeError(`d must be < D, got d=${d}, D=${D}`);
  const ro = mmToM(D / 2);
  const ri = mmToM(d / 2);
  return (massKg * (ro * ro + ri * ri)) / 2;
}

/**
 * Kinetic energy of rotation: E = J·ω² / 2.
 * @param inertia kg·m² @returns J (joule).
 */
export function rotationalEnergy(inertia: number, rpm: number): number {
  assertNonNegative('inertia', inertia);
  assertNonNegative('rpm', rpm);
  const w = rpmToRadS(rpm);
  return (inertia * w * w) / 2;
}

/**
 * Overall efficiency of stages in series: η = η₁·η₂·…·ηₙ. Each η in (0, 1].
 * @example seriesEfficiency([0.98, 0.98]) = 0.9604
 */
export function seriesEfficiency(etas: readonly number[]): number {
  if (etas.length === 0) throw new RangeError('etas must not be empty');
  return etas.reduce((acc, eta, i) => {
    assertInRange(`etas[${i}]`, eta, Number.MIN_VALUE, 1);
    return acc * eta;
  }, 1);
}

/**
 * Thermal growth of a length L warmed by ΔT: ΔL = α·L·ΔT, in the unit of L.
 * @param alphaPerK expansion coefficient, 1/K (steel ≈ 11.5·10⁻⁶) @param length mm @param deltaT K
 * @example thermalElongation(11.5e-6, 100, 30) = 0.0345 mm
 */
export function thermalElongation(alphaPerK: number, length: number, deltaT: number): number {
  assertPositive('alphaPerK', alphaPerK);
  assertNonNegative('length', length);
  return alphaPerK * length * deltaT;
}
