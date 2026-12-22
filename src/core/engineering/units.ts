/**
 * Units of the engineering library and the only place where they are converted (see docs/engineering-contract.md).
 * Project units: mm, N, N·m, MPa (= N/mm²), rpm, kg, s; power is always named W or kW; angles in code are rad.
 * Pure logic: no DOM, no WebGL.
 */

/** Throws a RangeError naming the argument when `v` is not a finite number. */
export function assertFinite(name: string, v: number): void {
  if (!Number.isFinite(v)) throw new RangeError(`${name} must be a finite number, got ${v}`);
}

/** Throws unless `v` is finite and > 0. */
export function assertPositive(name: string, v: number): void {
  assertFinite(name, v);
  if (v <= 0) throw new RangeError(`${name} must be > 0, got ${v}`);
}

/** Throws unless `v` is finite and >= 0. */
export function assertNonNegative(name: string, v: number): void {
  assertFinite(name, v);
  if (v < 0) throw new RangeError(`${name} must be >= 0, got ${v}`);
}

/** Throws unless `v` is finite and lo <= v <= hi. */
export function assertInRange(name: string, v: number, lo: number, hi: number): void {
  assertFinite(name, v);
  if (v < lo || v > hi) throw new RangeError(`${name} must be in [${lo}, ${hi}], got ${v}`);
}

/** Throws unless `v` is an integer >= min. */
export function assertInteger(name: string, v: number, min = 1): void {
  assertFinite(name, v);
  if (!Number.isInteger(v) || v < min) throw new RangeError(`${name} must be an integer >= ${min}, got ${v}`);
}

/** Standard gravity, m/s² (CGPM 1901, exact by definition). */
export const G_STANDARD = 9.80665;

/** Degrees → radians. */
export const degToRad = (deg: number): number => (deg * Math.PI) / 180;
/** Radians → degrees. */
export const radToDeg = (rad: number): number => (rad * 180) / Math.PI;

/** rpm (min⁻¹) → angular speed ω, rad/s: ω = 2π·n / 60. */
export const rpmToRadS = (rpm: number): number => (rpm * 2 * Math.PI) / 60;
/** Angular speed ω, rad/s → rpm. */
export const radSToRpm = (radS: number): number => (radS * 60) / (2 * Math.PI);

/** kW → W. */
export const kwToW = (kw: number): number => kw * 1000;
/** W → kW. */
export const wToKw = (w: number): number => w / 1000;

/** N·m → N·mm. */
export const nmToNmm = (nm: number): number => nm * 1000;
/** N·mm → N·m. */
export const nmmToNm = (nmm: number): number => nmm / 1000;

/** mm → m. */
export const mmToM = (mm: number): number => mm / 1000;
/** m → mm. */
export const mToMm = (m: number): number => m * 1000;

/** bar → MPa (1 bar = 0.1 MPa exactly). */
export const barToMpa = (bar: number): number => bar / 10;
/** MPa → bar. */
export const mpaToBar = (mpa: number): number => mpa * 10;

/** L/min → mm³/s (1 L = 10⁶ mm³). */
export const lpmToMm3s = (lpm: number): number => (lpm * 1e6) / 60;
/** mm³/s → L/min. */
export const mm3sToLpm = (mm3s: number): number => (mm3s * 60) / 1e6;

/** km/h → m/s. */
export const kmhToMs = (kmh: number): number => kmh / 3.6;
/** m/s → km/h. */
export const msToKmh = (ms: number): number => ms * 3.6;

/** °C → K. */
export const cToK = (c: number): number => c + 273.15;
