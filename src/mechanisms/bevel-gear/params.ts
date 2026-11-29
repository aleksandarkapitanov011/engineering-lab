/**
 * Straight bevel gear pair, Σ = 90°: single source of truth for the dimensions (mm).
 *
 * World frame: Y up, base plate top at y = 0. The cone apex (where both axes meet) is at (0, AXIS_Y, 0).
 * The pinion shaft (1) runs along −X, the gear shaft (2) along +Z. Every body axis points AWAY from the apex,
 * so the mesh follows the external-gear sign rule. Positions along a shaft are given in its body frame:
 * local z = −x for shaft 1, local z = z for shaft 2 (local z = distance from the apex).
 */

export const ALPHA = 20; // pressure angle, °
export const M = 2.5; // outer (heel) module
export const Z1 = 16;
export const Z2 = 40;
export const I = Z2 / Z1; // 2.5
export const DELTA1 = Math.atan(Z1 / Z2); // pitch cone angle of the pinion, rad (≈ 21.8°)
export const DELTA2 = Math.PI / 2 - DELTA1;
export const DE1 = M * Z1; // 40
export const DE2 = M * Z2; // 100
/** Outer cone distance R_e = d_e / (2 sin δ). */
export const RE = DE1 / (2 * Math.sin(DELTA1)); // ≈ 53.85
export const B = 16; // face width (≤ R_e/3)
export const RM = RE - B / 2; // mean cone distance
export const MM = (M * RM) / RE; // mean module
/** Outer tip diameters d_ae = d_e + 2·m·cos δ. */
export const DAE1 = DE1 + 2 * M * Math.cos(DELTA1);
export const DAE2 = DE2 + 2 * M * Math.cos(DELTA2);
export const BACKLASH = 0.08;

export const AXIS_Y = 70;

/** Deep groove ball bearings; C / C0: dynamic / static load rating, N. */
export const BRG_6004 = { code: '6004', d: 20, D: 42, B: 12, n: 9, ball: 6.35, C: 9950, C0: 5000 };
export const BRG_6005 = { code: '6005', d: 25, D: 47, B: 12, n: 10, ball: 7.14, C: 11900, C0: 6550 };
export const BRG_6006 = { code: '6006', d: 30, D: 55, B: 13, n: 11, ball: 7.94, C: 13800, C0: 8300 };

/** Shaft 1 (pinion shaft, the teeth are cut on it): segments in local z [z0, z1, d]. */
export const SHAFT1: [number, number, number][] = [
  [30, 51, 22], // core under the teeth
  [51, 55, 36], // back of the pinion blank
  [55, 60, 30], // shoulder of bearing B
  [60, 72, 25], // bearing B seat (6005)
  [72, 110, 24],
  [110, 122, 20], // bearing A seat (6004)
  [122, 168, 18], // input end
];
export const SHAFT1_KEYWAY = { z0: 130, z1: 160, b: 6, t1: 3.5 };
export const S1_BRG_B = 66;
export const S1_BRG_A = 116;

/** Shaft 2 (gear shaft): segments in local z. */
export const SHAFT2: [number, number, number][] = [
  [12, 44, 28], // seat of the bevel gear
  [44, 49, 35], // shoulder (locating face of the gear)
  [49, 62, 30], // bearing A seat (6006)
  [62, 104, 28],
  [104, 116, 25], // bearing B seat (6005)
  [116, 168, 22], // output end
];
export const SHAFT2_KEYWAY = { z0: 16, z1: 40, b: 8, t1: 4 };
export const SHAFT2_OUT_KEYWAY = { z0: 124, z1: 154, b: 6, t1: 3.5 };
export const S2_BRG_A = 55.5;
export const S2_BRG_B = 110;

/** Parallel key of the gear (DIN 6885 / ISO 773). */
export const KEY2 = { b: 8, h: 7, t1: 4, t2: 3.3, L: 22 };
/** Keys of the shaft ends (not modelled as parts). */
export const KEY_IN = { b: 6, h: 6, t1: 3.5, L: 30, d: 18 };
export const KEY_OUT = { b: 6, h: 6, t1: 3.5, L: 30, d: 22 };

/** Bevel gear body: hub up to the shoulder of shaft 2. */
export const GEAR2_HUB = { r: 22, z1: 44 };

/** Mounting distances from the apex to the locating faces (shoulders), set with shims. */
export const MOUNT_A1 = 60;
export const MOUNT_A2 = 44;

/** Bearing supports (pillow walls): centre position along the shaft and thickness. */
export const WALL_T = 10;
