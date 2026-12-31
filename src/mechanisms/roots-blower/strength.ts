/**
 * Strength of the turning parts of the supercharger, shared by its stress, overload and fatigue tools: bending of the
 * input shaft under the belt and of the rotors under the air, torsion, the timing gears and the pins. Nominal stresses;
 * the notches at the shoulders are taken off the allowed value. World frame as in params.ts; mm, N, MPa.
 */
import { partEnduranceLimit, shaftBendingStress, shaftTorsionStress, sizeFactor, surfaceFactor, vonMisesBendingTorsion } from '../../core/engineering';
import { spinningDisc } from '../../core/engineering/discs';
import { iso6336YFYS } from '../spur-gear/stress';
import { A, BRG_FRONT, BRG_REAR, GEAR, INPUT, PULLEY, pulleyPd, ROTOR, SNOUT, type Blower } from './params';

/** Steel 42CrMo4 at these diameters: yield, strength, endurance limit in rotating bending of a smooth specimen (usual values). */
export const STEEL = { Re: 750, Rm: 1000, sigmaBW: 500 };
/** Rotors of a forged aluminium alloy; allowed stress under a changing load (assumed). */
export const ALU = { rho: 2700, nu: 0.33, allow: 80 };
/** Static load rating of the 6205, N (published). */
export const C0_6205 = 7800;
/** Turning force at which the 40 mm wide 8M belt climbs out of the 36 teeth, N (assumed). */
export const BELT_JUMP = 2400;
/** Allowed bending stress at the foot of a hardened tooth, MPa (assumed), and contact ratio of the 30/30 pair. */
export const TOOTH = { allow: 300, eps: 1.65 };
/** Notch factor of the small shoulders (assumed) and the ground surface. */
export const NOTCH = { beta: 1.8, Rz: 6.3 };

const mid = (z0: number, w: number): number => z0 + w / 2;
/** Middles of the two snout bearings and of the pulley; the shoulder in front of which the pulley sits. */
export const Z = { a: mid(SNOUT.brgA, BRG_FRONT.B), b: mid(SNOUT.brgB, BRG_FRONT.B), p: mid(PULLEY.z0, PULLEY.w), step: PULLEY.z0 };
export const D_STEP = 22;

/** Endurance limit of the input shaft at its shoulder, MPa (DIN 743), and the allowed stress with a margin of 2. */
export const SIGMA_D = partEnduranceLimit(STEEL.sigmaBW, NOTCH.beta, sizeFactor(D_STEP), surfaceFactor(NOTCH.Rz, STEEL.Rm));
export const SHAFT_ALLOW = SIGMA_D / 2;

/** Bending moment of the input shaft at height z, N·m, for a pull F of the belt in the middle of the pulley. */
export function inputMoment(F: number, z: number): number {
  if (z >= Z.p || z <= Z.a) return 0;
  return (F * (z > Z.b ? Z.p - z : ((Z.p - Z.b) * (z - Z.a)) / (Z.b - Z.a))) / 1000;
}
export const inputRadius = (z: number): number => (z > Z.step ? D_STEP / 2 : z > SNOUT.brgA ? BRG_FRONT.d / 2 : z > INPUT.flange1 ? 16 : INPUT.flangeR);

/** Bending and torsion on the surface of the input shaft, MPa. */
export function inputStress(b: Pick<Blower, 'T' | 'Fbelt'>, z: number): { sigma: number; tau: number; v: number } {
  const d = 2 * inputRadius(z);
  const sigma = shaftBendingStress(inputMoment(b.Fbelt, z), d);
  const tau = shaftTorsionStress(b.T * Math.min(1, Math.max(0, (INPUT.end - z) / (INPUT.end - Z.step))), d);
  return { sigma, tau, v: vonMisesBendingTorsion(sigma, tau) };
}

const zf = mid(BRG_FRONT.z0, BRG_FRONT.B);
const zr = mid(BRG_REAR.z0, BRG_REAR.B);
const zg = mid(GEAR.z0, GEAR.b);
const HALF = ROTOR.L / 2;

/** Bending moment in a rotor and its shaft, N·m, upwards positive: the air along the rotor, the tooth force in front of its bearing. */
export function rotorMoment(b: Blower, z: number, driven: boolean): number {
  if (z <= zr || z >= zg) return 0;
  const Fg = driven ? b.Ft : -b.Ft;
  const rear = (b.Fp * zf - Fg * (zg - zf)) / (zf - zr); // carried by the rear bearing, downwards
  const w = b.Fp / ROTOR.L;
  const x = Math.min(HALF, Math.max(-HALF, z)) + HALF; // length of rotor behind the section
  const centre = -HALF + x / 2;
  const front = z > zf ? b.Fp + Fg - rear : 0;
  return Math.abs(rear * (z - zr) - w * x * (z - centre) + front * (z - zf)) / 1000;
}
export const rotorRadius = (z: number): number => (Math.abs(z) <= HALF ? A / 3 : z > 146 || z < -107 ? BRG_REAR.d / 2 : BRG_FRONT.d / 2);

/** Stress in a rotor at (distance from the axis, height, how far up), MPa. */
export function rotorStress(b: Blower, r: number, z: number, y: number, driven: boolean): number {
  const R = rotorRadius(z);
  const bend = (4000 * rotorMoment(b, z, driven) * Math.abs(y)) / (Math.PI * R ** 4);
  if (Math.abs(z) <= HALF) return bend + spinningDisc(ALU.rho, Math.max(b.n, 1), 14, A / 2, Math.min(A / 2, Math.max(14, r)), ALU.nu).hoop;
  // The front end carries the torque of the rotor to its gear.
  const tau = z > 0 ? shaftTorsionStress(b.T / 2, 2 * R) * Math.min(1, r / R) : 0;
  return vonMisesBendingTorsion(bend, tau);
}

/** Bending at the foot of a gear tooth after ISO 6336 (without the dynamic factors) for the force Ft, MPa. */
const { YF, YS } = iso6336YFYS(GEAR.m, GEAR.z, 0, TOOTH.eps);
export const toothStress = (Ft: number): number => (Ft / (GEAR.b * GEAR.m)) * YF * YS;

/** Shear in the three pins, MPa. */
export const pinStress = (T: number): number => (1000 * T) / INPUT.pinR / INPUT.pins / ((Math.PI * INPUT.pinD ** 2) / 4);

/** What one N·m at the pulley gives, N: turning force and pull of the belt, load of the bearing behind the pulley, force between the teeth. */
export function perNm({ cfg }: Pick<Blower, 'cfg'>): { Fu: number; Fbelt: number; brg: number; Ft: number } {
  const Fu = 2000 / pulleyPd(cfg.pulleyZ);
  const Fbelt = cfg.beltPull * Fu;
  return { Fu, Fbelt, brg: (Fbelt * (Z.p - Z.a)) / (Z.b - Z.a), Ft: 1000 / A };
}
