/**
 * Flexible shaft couplings with an elastomer element (jaw couplings with a spider): the torque a coupling must be
 * rated for (operating and temperature factors, after DIN 740-2 and the usual catalogue method), the force and the
 * pressure on the legs of the spider, the torsional stiffness from the legs, the twist under torque and the force a
 * radial misalignment puts on the shaft bearings. Units: mm, N, N·m, MPa, rad. Pure logic.
 */
import { assertNonNegative, assertPositive } from './units';

/**
 * Temperature factor St of a polyurethane spider: its strength falls as it warms. 1.0 up to 30 °C, 1.2 at 40 °C,
 * 1.4 at 60 °C, 1.8 at 80 °C, straight lines between (typical catalogue values for 92 Shore A); above 80 °C the
 * material is out of its range.
 * @example elastomerTemperatureFactor(50) = 1.3
 */
export function elastomerTemperatureFactor(tempC: number): number {
  const pts: [number, number][] = [[30, 1], [40, 1.2], [60, 1.4], [80, 1.8]];
  if (!(tempC <= 80)) throw new RangeError(`a polyurethane spider is not rated above 80 °C (got ${tempC} °C)`);
  if (tempC <= pts[0][0]) return 1;
  for (let i = 1; i < pts.length; i++) {
    const [t0, s0] = pts[i - 1];
    const [t1, s1] = pts[i];
    if (tempC <= t1) return s0 + ((s1 - s0) * (tempC - t0)) / (t1 - t0);
  }
  return pts[pts.length - 1][1];
}

/**
 * The torque the coupling must be rated for: T_req = T · KA · St, N·m. KA covers the driving and the driven machine
 * (1.25 for an electric motor on a centrifugal pump), St the temperature of the elastomer. The rated torque T_KN of
 * the chosen size must be at least this.
 * @example requiredCouplingTorque(49.4, 1.25, 1.2) = 74.1
 */
export function requiredCouplingTorque(torqueNm: number, KA: number, St = 1): number {
  assertPositive('torque', torqueNm);
  if (!(KA >= 1)) throw new RangeError(`the operating factor KA must be at least 1 (got ${KA})`);
  if (!(St >= 1)) throw new RangeError(`the temperature factor St must be at least 1 (got ${St})`);
  return torqueNm * KA * St;
}

/**
 * Force on one loaded leg of the spider: F = T / (z·Rm), N. In one direction of turning only every second leg
 * carries – z is the number of jaws on one hub (3 jaws, 6 legs, 3 loaded); Rm is the mean radius of the jaws, mm.
 * @example spiderLegForce(49.4, 3, 33) ≈ 499 N
 */
export function spiderLegForce(torqueNm: number, z: number, Rm: number): number {
  assertNonNegative('torque', torqueNm);
  assertPositive('z', z);
  assertPositive('Rm', Rm);
  return (torqueNm * 1000) / (z * Rm);
}

/**
 * Mean pressure between a jaw and a leg of the spider: p = F / (h·l), MPa, with the radial height h of the jaw
 * face and the axial length l over which the jaws of the two hubs overlap.
 * @example spiderPressure(49.4, 3, 33, 14, 20) ≈ 1.78 MPa
 */
export function spiderPressure(torqueNm: number, z: number, Rm: number, h: number, l: number): number {
  assertPositive('h', h);
  assertPositive('l', l);
  return spiderLegForce(torqueNm, z, Rm) / (h * l);
}

/**
 * Torsional stiffness of the coupling from its loaded legs, each a block of elastomer squeezed across its width w:
 * k = E·h·l / w per leg, C_T = z·k·Rm², N·m/rad. E is the compression modulus of the elastomer, MPa.
 * @example legTorsionalStiffness(35, 14, 20, 13.8, 3, 33) ≈ 2319 N·m/rad
 */
export function legTorsionalStiffness(E: number, h: number, l: number, w: number, z: number, Rm: number): number {
  assertPositive('E', E);
  assertPositive('h', h);
  assertPositive('l', l);
  assertPositive('w', w);
  assertPositive('z', z);
  assertPositive('Rm', Rm);
  return (z * ((E * h * l) / w) * Rm * Rm) / 1000;
}

/**
 * Twist of a flexible coupling under torque: φ = T / C_T, rad (linear elastomer).
 * @example couplingTwist(49.4, 2319) ≈ 0.0213 rad (1.22°)
 */
export function couplingTwist(torqueNm: number, CT: number): number {
  assertNonNegative('torque', torqueNm);
  assertPositive('C_T', CT);
  return torqueNm / CT;
}

/**
 * Radial restoring force of a flexible coupling offset by ΔKr: Fr = Cr·ΔKr, N. It loads the bearings of both
 * machines and turns round with the shaft – every turn the elastomer is squeezed and let go, and it warms up.
 * @example misalignmentForce(1500, 0.2) = 300 N
 */
export function misalignmentForce(Cr: number, dKr: number): number {
  assertPositive('C_r', Cr);
  return Cr * Math.abs(dKr);
}

/**
 * Frequency factor Sf of an elastomer element (DIN 740-2): the vibratory torque T_KW of a catalogue holds at 10 Hz;
 * a faster vibration warms the elastomer more, so the amplitude it takes falls as 1/√(f/10). Sf = 1 up to 10 Hz.
 * @example vibrationFrequencyFactor(40) = 2
 */
export function vibrationFrequencyFactor(f: number): number {
  assertNonNegative('f', f);
  return f <= 10 ? 1 : Math.sqrt(f / 10);
}
