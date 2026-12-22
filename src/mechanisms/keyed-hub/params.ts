/**
 * Every dimension and number of the keyed shaft–hub joint in one place (mm, N·m, MPa).
 *
 * A ø30 shaft turns in a ball bearing 6206 in a pedestal and carries a two-groove V-belt pulley on its end. The
 * pulley sits on the shaft with a parallel key B 8 × 7 × 40 and is held against the shaft shoulder by an end
 * washer and an M8 bolt. Body frame of the shaft: local +Z is the shaft axis, which is the world X axis (the
 * pulley on +X). The numbers of the lesson, the drawings and the readouts are all computed from here.
 */
import {
  keyBearingPressure,
  keyEffectiveLength,
  keyShearStress,
  parallelKeyFor,
  requiredKeyLength,
  splineBearingPressure,
  torqueFromPower,
} from '../../core/engineering';

/** Shaft diameter at the hub seat and at the bearing, and the shoulder. */
export const D = 30;
export const SHOULDER_D = 38;

/** The drive: a 15 kW motor at 960 min⁻¹ through the belt. */
export const POWER_KW = 15;
export const RPM = 960;
export const TORQUE = torqueFromPower(POWER_KW, RPM);

/** Parallel key for ø30 (ISO/R 773): 8 × 7, t1 = 4, t2 = 3.3; form B (square ends), L = 40. */
export const KEY = { ...parallelKeyFor(D), L: 40, form: 'B' as const };
export const KEY_LW = keyEffectiveLength(KEY.L, KEY.b, KEY.form);

/** Positions along the shaft axis (local z of the shaft body = world x). */
export const Z = {
  shaftStart: -90,
  shoulder0: -25,
  shoulder1: -15,
  /** The shaft ends 2 mm inside the hub so that the end washer presses on the hub, not on the shaft. */
  shaftEnd: 33,
  keyway0: -10,
  keyway1: 30,
  hub0: -15,
  hub1: 35,
  bearing: -65,
  washer0: 35,
  washer1: 41,
  boltHead1: 46.3,
};

/** Ball bearing 6206 (ISO 15): d × D × B, 9 balls of 9.525 mm. */
export const BEARING = { d: 30, D: 62, B: 16, balls: 9, ballD: 9.525 };

/** Pedestal (cast iron): housing ø90 around the bearing, width 40 along the shaft, base 140 × 12, axis 60 high. */
export const PEDESTAL = { R: 45, width: 40, baseW: 140, baseT: 12, axisH: 60 };

/** Two-groove V-belt pulley, SPZ (ISO 4183): outer ø116, rim width 28, hub ø55 × 50, web 10. */
export const PULLEY = { outerD: 116, rimInnerD: 84, rimW: 28, hubD: 55, hubL: Z.hub1 - Z.hub0, web: 10, grooves: 2, groovePitch: 12, grooveDepth: 11, grooveTop: 9.7, grooveAngle: 34 };

/** End washer ø45 × 6 with a ø9 hole and the bolt ISO 4017 – M8 × 20 – 8.8 (head s 13, k 5.3). */
export const END_WASHER = { D: 45, d: 9, t: Z.washer1 - Z.washer0 };
export const END_BOLT = { d: 8, pitch: 1.25, length: 20, s: 13, k: 5.3 };

/** Allowed bearing pressure on the key: steel hub 100 MPa, cast iron hub 55 MPa (steady load, light shocks). */
export const P_ALLOW = { steel: 100, castIron: 55 };

export const KEY_PRESSURE = keyBearingPressure(TORQUE, D, KEY.h, KEY.t1, KEY_LW);
export const KEY_SHEAR = keyShearStress(TORQUE, D, KEY.b, KEY_LW);
export const KEY_SAFETY = P_ALLOW.steel / KEY_PRESSURE;
/** The key length this torque needs in a steel hub and in a cast iron one. */
export const LW_STEEL = requiredKeyLength(TORQUE, D, KEY.h, KEY.t1, P_ALLOW.steel);
export const LW_CAST = requiredKeyLength(TORQUE, D, KEY.h, KEY.t1, P_ALLOW.castIron);

/** For comparison: a straight-sided spline 6 × 26 × 30 (ISO 14, light series) of the same length. */
export const SPLINE = { z: 6, d: 26, D: 30, b: 6, c: 0.3 };
export const SPLINE_PRESSURE = splineBearingPressure(TORQUE, SPLINE.d, SPLINE.D, KEY.L, SPLINE.z, SPLINE.c);
