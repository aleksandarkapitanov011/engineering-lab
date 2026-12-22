/**
 * Belt and chain drives: ratios, speeds and sprocket geometry.
 * Units: mm, rpm, m/s. Pure logic.
 */
import { assertInteger, assertNonNegative, assertPositive } from './units';

/** Belt drive ratio i = D₂ / D₁ (pitch diameters, mm; slip neglected). */
export function beltRatio(dDriver: number, dDriven: number): number {
  assertPositive('dDriver', dDriver);
  assertPositive('dDriven', dDriven);
  return dDriven / dDriver;
}

/** Belt speed v = π·D·n / 60 000, m/s. */
export function beltSpeed(dPulley: number, rpm: number): number {
  assertPositive('dPulley', dPulley);
  assertNonNegative('rpm', rpm);
  return (Math.PI * dPulley * rpm) / 60000;
}

/**
 * Pitch diameter of a chain sprocket: d = p / sin(180° / z), mm.
 * @example sprocketPitchDiameter(15.875, 15) ≈ 76.35 mm
 */
export function sprocketPitchDiameter(pitch: number, z: number): number {
  assertPositive('pitch', pitch);
  assertInteger('z', z, 3);
  return pitch / Math.sin(Math.PI / z);
}

/** Mean chain speed v = z·p·n / 60 000, m/s. */
export function chainSpeed(pitch: number, z: number, rpm: number): number {
  assertPositive('pitch', pitch);
  assertInteger('z', z, 3);
  assertNonNegative('rpm', rpm);
  return (z * pitch * rpm) / 60000;
}

/** Chain drive ratio i = z₂ / z₁. */
export function chainRatio(zDriver: number, zDriven: number): number {
  assertInteger('zDriver', zDriver, 3);
  assertInteger('zDriven', zDriven, 3);
  return zDriven / zDriver;
}

/**
 * Number of chain links for two sprockets at centre distance a (classic approximation):
 * X = 2a/p + (z₁ + z₂)/2 + ((z₂ − z₁)/2π)² · p/a, rounded up to an even number.
 */
export function chainLinks(pitch: number, z1: number, z2: number, a: number): number {
  assertPositive('pitch', pitch);
  assertInteger('z1', z1, 3);
  assertInteger('z2', z2, 3);
  assertPositive('a', a);
  const x = (2 * a) / pitch + (z1 + z2) / 2 + ((z2 - z1) / (2 * Math.PI)) ** 2 * (pitch / a);
  const n = Math.ceil(x - 1e-9);
  return n % 2 === 0 ? n : n + 1;
}
