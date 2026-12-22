/**
 * Every dimension and number of the shaft on two bearings in one place (mm, N, N·m, MPa).
 *
 * A stepped C45 shaft turns in two ball bearings 6207 in two pedestals 120 mm apart and carries a spur gear
 * m = 3, z = 27 between them, 40 mm from bearing A. The motor drives the left end through a coupling (only its key
 * is shown); the gear passes the torque on. The gear's tooth force bends the shaft, the torque twists it. Body
 * frame of the shaft: local +Z is the shaft axis, which is the world X axis; z = 0 is the middle of bearing A.
 * The numbers of the lesson, the drawings and the readouts are all computed from here.
 */
import {
  criticalSpeed,
  keyBearingPressure,
  minShaftDiameterBendingTorsion,
  parallelKeyFor,
  pitchDiameter,
  pointLoadDeflection,
  shaftBendingStress,
  shaftTorsionStress,
  simplySupportedPointLoad,
  toothForces,
  torqueFromPower,
  vonMisesBendingTorsion,
} from '../../core/engineering';

/** The drive: a 7.5 kW motor at 720 min⁻¹. */
export const POWER_KW = 7.5;
export const RPM = 720;
export const TORQUE = torqueFromPower(POWER_KW, RPM);

/** Spur gear m = 3, z = 27 (steel), face width 30, on the ø40 seat. */
export const GEAR = { m: 3, z: 27, b: 30, alphaDeg: 20 };
export const GEAR_D = pitchDiameter(GEAR.m, GEAR.z);
export const TOOTH = toothForces(TORQUE, GEAR_D, GEAR.alphaDeg);
/** The resultant of the tangential and the radial tooth force: it bends the shaft. */
export const F = Math.hypot(TOOTH.Ft, TOOTH.Fr);

/** Span between the bearings and the gear position from bearing A. */
export const SPAN = 120;
export const A = 40;
export const BEAM = simplySupportedPointLoad(F, A, SPAN);

/** Diameters of the steps. */
export const DIA = { coupling: 30, bearing: 35, collar: 44, seat: 40, groove: 33 };

/** Positions along the shaft axis (local z of the shaft body = world x); 0 = middle of bearing A. */
export const Z = {
  shaftStart: -70,
  step1: -25,
  collar0: 8.5,
  collar1: 25,
  step4: 111.5,
  groove0: 128.5,
  groove1: 130.1,
  shaftEnd: 133,
  couplingKey0: -63,
  couplingKey1: -31,
  gearKey0: 28,
  gearKey1: 52,
  gear0: 25,
  gear1: 55,
  bearingA: 0,
  bearingB: SPAN,
};

/** Ball bearings 6207 (ISO 15): d × D × B, 9 balls of 11.112 mm. */
export const BEARING = { d: 35, D: 72, B: 17, balls: 9, ballD: 11.112 };

/** Pedestals (cast iron): housing ø96 round the bearing, width 36 along the shaft, base 150 × 14, axis 75 high. */
export const PEDESTAL = { R: 48, width: 36, baseW: 150, baseT: 14, axisH: 75 };

/** Spacer sleeve between the gear and bearing B, and the retaining ring DIN 471 – 35 × 1.5 behind bearing B. */
export const SLEEVE = { d: DIA.seat + 0.2, D: 48, length: Z.step4 - Z.gear1 };
export const CIRCLIP = { d: DIA.groove, D: 39.5, t: 1.5 };

/** Parallel keys (ISO/R 773): the coupling end ø30 → 8 × 7 × 32, the gear seat ø40 → 12 × 8 × 24, both form B. */
export const COUPLING_KEY = { ...parallelKeyFor(DIA.coupling), L: Z.couplingKey1 - Z.couplingKey0 };
export const GEAR_KEY = { ...parallelKeyFor(DIA.seat), L: Z.gearKey1 - Z.gearKey0 };
export const COUPLING_KEY_P = keyBearingPressure(TORQUE, DIA.coupling, COUPLING_KEY.h, COUPLING_KEY.t1, COUPLING_KEY.L);
export const GEAR_KEY_P = keyBearingPressure(TORQUE, DIA.seat, GEAR_KEY.h, GEAR_KEY.t1, GEAR_KEY.L);

/** Steel C45 quenched and tempered: E, allowed equivalent stress for preliminary sizing (notches and fatigue included roughly). */
export const E_STEEL = 210000;
export const SIGMA_ADM = 60;

/** Stresses at the gear seat (ø40) and at the coupling end (ø30, torsion only). */
export const SIGMA_B = shaftBendingStress(BEAM.Mmax, DIA.seat);
export const TAU_SEAT = shaftTorsionStress(TORQUE, DIA.seat);
export const SIGMA_V = vonMisesBendingTorsion(SIGMA_B, TAU_SEAT);
export const TAU_COUPLING = shaftTorsionStress(TORQUE, DIA.coupling);
/** The smallest diameter the bending and the torque together need at the gear. */
export const D_MIN = minShaftDiameterBendingTorsion(BEAM.Mmax, TORQUE, SIGMA_ADM);
export const SAFETY = SIGMA_ADM / SIGMA_V;

/** Deflection under the gear (shaft taken as a uniform ø40) and the allowed 0.01·m for a good mesh. */
export const DEFLECTION = pointLoadDeflection(F, A, SPAN, E_STEEL, DIA.seat);
export const DEFLECTION_ADM = 0.01 * GEAR.m;

/** First critical speed from the deflection the gear's own weight causes (steel, ρ = 7.85 kg/dm³). */
export const GEAR_MASS = (7.85e-6 * Math.PI * ((GEAR_D ** 2 - DIA.seat ** 2) / 4) * GEAR.b);
export const N_CRIT = criticalSpeed(pointLoadDeflection(GEAR_MASS * 9.81, A, SPAN, E_STEEL, DIA.seat));
