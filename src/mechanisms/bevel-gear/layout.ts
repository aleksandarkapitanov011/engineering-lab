/**
 * Design configuration of the bevel gear pair and everything derived from it, for the default model and
 * the parameter lab. The gears follow the module, the tooth counts and the face width; the shafts keep
 * their steps, bearings and keyways but slide along their axes so that each gear's back face stays where
 * the shaft expects it, and the supports move with them. The axes always meet in the apex (0, axisY, 0).
 */
import {
  B,

  KEY2,
  M,
  S1_BRG_A,
  S1_BRG_B,
  S2_BRG_A,
  S2_BRG_B,
  SHAFT1,
  SHAFT1_KEYWAY,
  SHAFT2,
  SHAFT2_KEYWAY,
  SHAFT2_OUT_KEYWAY,
  MOUNT_A1,
  MOUNT_A2,
  GEAR2_HUB,
  Z1,
  Z2,
} from './params';

export interface BevelConfig {
  m: number;
  z1: number;
  z2: number;
  b: number;
}

export const DEFAULT_CONFIG: BevelConfig = { m: M, z1: Z1, z2: Z2, b: B };
/** ISO 54 modules offered in the lab. */
export const MODULES = [1.5, 2, 2.5, 3];

type Seg = [number, number, number];
type Key = { z0: number; z1: number; b: number; t1: number };

export interface BevelLayout {
  cfg: BevelConfig;
  m: number;
  z1: number;
  z2: number;
  b: number;
  i: number;
  delta1: number;
  delta2: number;
  de1: number;
  de2: number;
  re: number;
  rm: number;
  mm: number;
  dae1: number;
  dae2: number;
  /** Virtual (Tredgold) numbers of teeth. */
  zv1: number;
  zv2: number;
  axisY: number;
  /** Back face of each gear (local z from the apex) and the toe face. */
  back1: number;
  back2: number;
  toe1: number;
  toe2: number;
  shaft1: Seg[];
  key1: Key;
  brg1B: number;
  brg1A: number;
  shaft2: Seg[];
  key2: Key;
  keyOut: Key;
  brg2A: number;
  brg2B: number;
  /** Mounting distances (apex → locating shoulder) and the end of the gear hub (= shoulder). */
  mountA1: number;
  mountA2: number;
  hubEnd2: number;
  /** Radius of the pinion core under the teeth and the root radius of each gear at the toe. */
  core1: number;
  rootToe1: number;
  rootToe2: number;
  /** Material of the gear z₂ between its bore keyway and the root at the toe. */
  rim2: number;
  /** Base plate extents in x and z. */
  plate: { x0: number; x1: number; z0: number; z1: number };
}

/** Back face of a bevel gear (behind the heel, inside the root circle), from the apex along its axis. */
function backFace(m: number, delta: number, re: number): number {
  return re * Math.cos(delta) + 1.25 * m * Math.cos(delta) * Math.tan(delta);
}

export function layoutFor(cfg: BevelConfig): BevelLayout {
  const { m, z1, z2, b } = cfg;
  const delta1 = Math.atan(z1 / z2);
  const delta2 = Math.PI / 2 - delta1;
  const de1 = m * z1;
  const de2 = m * z2;
  const re = de1 / (2 * Math.sin(delta1));
  const t = (re - b) / re;
  const back1 = backFace(m, delta1, re);
  const back2 = backFace(m, delta2, re);
  // The default design: everything is placed relative to it.
  const d0 = Math.atan(Z1 / Z2);
  const re0 = (M * Z1) / (2 * Math.sin(d0));
  const back10 = backFace(M, d0, re0);
  const back20 = backFace(M, Math.PI / 2 - d0, re0);
  const d1 = back1 - back10;
  const d2 = back2 - back20;
  const toe1 = back1 * t;
  const toe2 = back2 * t;
  const rootToe1 = ((m * z1) / 2 - 1.25 * m * Math.cos(delta1)) * t;
  const rootToe2 = ((m * z2) / 2 - 1.25 * m * Math.cos(delta2)) * t;
  const core1 = Math.min(11, Math.max(3, rootToe1 - 1));
  const isDefault = m === M && z1 === Z1 && z2 === Z2 && b === B;

  // Shaft 1: core under the teeth from just before the toe to the back face, then the default steps.
  const shaft1: Seg[] = isDefault
    ? SHAFT1.map((s) => [...s] as Seg)
    : [[Math.min(toe1 - 6, back1 - 4), back1, 2 * core1], ...SHAFT1.slice(1).map(([a, c, d]): Seg => [a + d1, c + d1, d])];
  shaft1[1][0] = shaft1[0][1];
  // Shaft 2: gear seat from just before the toe of the gear to the shoulder, then the default steps.
  const seat0 = isDefault ? SHAFT2[0][0] : toe2 - 4;
  const shaft2: Seg[] = [[seat0, SHAFT2[0][1] + d2, SHAFT2[0][2]], ...SHAFT2.slice(1).map(([a, c, d]): Seg => [a + d2, c + d2, d])];
  const key2 = { ...SHAFT2_KEYWAY, z0: Math.max(seat0 + 2, SHAFT2_KEYWAY.z0 + d2), z1: SHAFT2_KEYWAY.z1 + d2 };
  const dae2 = de2 + 2 * m * Math.cos(delta2);
  const axisY = Math.max(70, Math.round(dae2 / 2 + 19));
  const brg1A = S1_BRG_A + d1;
  const brg2B = S2_BRG_B + d2;
  return {
    cfg,
    m,
    z1,
    z2,
    b,
    i: z2 / z1,
    delta1,
    delta2,
    de1,
    de2,
    re,
    rm: re - b / 2,
    mm: (m * (re - b / 2)) / re,
    dae1: de1 + 2 * m * Math.cos(delta1),
    dae2,
    zv1: z1 / Math.cos(delta1),
    zv2: z2 / Math.cos(delta2),
    axisY,
    back1,
    back2,
    toe1,
    toe2,
    shaft1,
    key1: { ...SHAFT1_KEYWAY, z0: SHAFT1_KEYWAY.z0 + d1, z1: SHAFT1_KEYWAY.z1 + d1 },
    brg1B: S1_BRG_B + d1,
    brg1A,
    shaft2,
    key2,
    keyOut: { ...SHAFT2_OUT_KEYWAY, z0: SHAFT2_OUT_KEYWAY.z0 + d2, z1: SHAFT2_OUT_KEYWAY.z1 + d2 },
    brg2A: S2_BRG_A + d2,
    brg2B,
    mountA1: MOUNT_A1 + d1,
    mountA2: MOUNT_A2 + d2,
    hubEnd2: GEAR2_HUB.z1 + d2,
    core1,
    rootToe1,
    rootToe2,
    rim2: rootToe2 - (SHAFT2[0][2] / 2 + KEY2.t2),
    plate: { x0: -(brg1A + 22), x1: Math.max(62, dae2 / 2 + 11), z0: -62, z1: brg2B + 20 },
  };
}

export const DEFAULT_LAYOUT = layoutFor(DEFAULT_CONFIG);
