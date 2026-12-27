/**
 * Every dimension and number of the worm gearbox in one place (mm, N, N·m, kW, m/s, rad, °C).
 *
 * A single-stage worm gearbox of the kind that drives conveyors and mixers: a 5.5 kW four-pole motor (IEC frame 132S,
 * 1450 min⁻¹, the motor of the other drives on its B5 flange FF265) is flanged straight to the gearbox, its shaft
 * ø38 × 80 keyed into the hollow input end of the worm shaft. The worm – case-hardened and ground steel 16MnCr5,
 * two starts, right hand – runs under the wheel (worm under: it dips in the oil and carries it to the mesh). The wheel
 * has a centrifugally cast bronze rim CuSn12Ni2 bolted to a steel hub keyed to the output shaft, which leaves the
 * housing on the +z side. A fan on the free end of the worm shaft blows along the finned housing: a worm gear turns
 * about a sixth of its power into heat, and without the fan the oil would boil.
 *
 * World frame: y up. The worm axis is the x axis (the motor on the −x side, the fan on +x); the wheel axis is parallel
 * to z through (0, A, 0); +z is towards the viewer, where the cover is and the output shaft comes out.
 * The worm body turns about +x, the wheel body about +z; positions along a shaft are given in its body frame: local z
 * = world x for the worm, local z = world z for the wheel.
 *
 * Gear data after DIN 3975 (ZI worm, αₙ = 20°). The tooth friction is an estimate typical of a ground worm on a bronze
 * wheel (core/engineering/worms.ts); the strength checks follow DIN 3996 in a simplified form – the mean Hertzian
 * stress with p*ₘ = 1 and the published speed, size and life factors, the worm deflection against δ_lim = 0.04·√m.
 * The bearings, the housing, the fan and the heat transfer coefficients are representative unbranded values
 * (estimated); the bearing ratings are those of a maker’s catalogue, typical of the class.
 */
import {
  gearboxOilTemperature,
  reducedModulus,
  torqueFromPower,
  wormContactStress,
  wormDeflection,
  wormEfficiency,
  wormForces,
  wormFriction,
  wormPair,
  wormSlidingSpeed,
  type WormPairGeometry,
} from '../../core/engineering';

/** The motor: 5.5 kW at 1450 min⁻¹ (IEC 132S, four poles). */
export const POWER_KW = 5.5;
export const RPM = 1450;
/** Direct start: the motor gives about 2.3 times its nominal torque. */
export const START_RATIO = 2.3;
/** Service factor of a conveyor with uniform load, 8–16 h a day. */
export const KS = 1.25;

/** The pair: axial module 5, two starts, q = 10, 40 teeth – a = 125 mm, i = 20. */
export const PAIR_INPUT = { m: 5, z1: 2, q: 10, z2: 40, alphaNDeg: 20 };
export const PAIR: WormPairGeometry = wormPair(PAIR_INPUT);
export const A = PAIR.a;
export const R1 = PAIR.d1 / 2;
export const R2 = PAIR.d2 / 2;

/** Threaded length of the worm and face width of the wheel as made (≥ the rules of thumb b₁ ≈ 67, b₂ ≈ 33). */
export const WORM_L = 80;
export const WHEEL_B = 34;

/** Materials: worm 16MnCr5 case-hardened; wheel rim CuSn12Ni2 centrifugally cast (DIN 3996 values). */
export const E_STEEL = 210000;
export const NU_STEEL = 0.3;
export const E_BRONZE = 98100;
export const NU_BRONZE = 0.35;
export const E_RED = reducedModulus(E_STEEL, NU_STEEL, E_BRONZE, NU_BRONZE);
/** Contact stress limit of the bronze for pitting, MPa, and the least safety DIN 3996 asks for. */
export const SIGMA_HLIM = 520;
export const SH_MIN = 1;
/** Mean Hertzian parameter of the geometry (q = 10, z₁ = 2; estimated). */
export const PM_STAR = 1;
/** Required life, h. */
export const LIFE_H = 25000;

/** Bearings: tapered roller bearings (d, D, T mm; C, C0 N; e, Y). */
export const BRG_30211 = { code: '30211', d: 55, D: 100, T: 22.75, C: 90500, C0: 106000, e: 0.4, Y: 1.5 };
export const BRG_30208 = { code: '30208', d: 40, D: 80, T: 19.75, C: 68200, C0: 63000, e: 0.37, Y: 1.6 };

// ------------------------------------------------------------------ Worm shaft (local z = world x)

/** Bearing centres of the worm shaft: 30211 at the input end, 30208 at the fan end. */
export const WORM_BRG = { in: -135, out: 135 };
export const WORM_SPAN = WORM_BRG.out - WORM_BRG.in;
/** The face of the B5 adaptor where the motor flange sits, and the hollow input bore for the motor shaft ø38 × 80. */
export const FLANGE_X = -205;
export const INPUT_BORE = { d: 38, x0: -200, depth: 78, key: { b: 10, t2: 3.3 } };
/** Shaft segments [x0, x1, d] from the input end to the fan end. */
export const WORM_SHAFT: [number, number, number][] = [
  [-200, -148, 50], // hollow input end, under the seal
  [-148, -124, 55], // seat of the 30211
  [-124, -118, 64], // shoulder
  [-118, -WORM_L / 2, 46], // neck to the thread
  [WORM_L / 2, 118, 46],
  [118, 124, 52], // shoulder
  [124, 147, 40], // seat of the 30208
  [147, 176, 38], // under the seal
  [176, 222, 30], // fan seat
];
export const FAN_KEY = { b: 8, h: 7, t1: 4, L: 32, x: 199 };
/** The fan on the worm shaft and its cowl. */
export const FAN = { x0: 180, x1: 214, r: 74, blades: 9, cowlR: 92, cowlX0: 162, cowlX1: 232 };

// ------------------------------------------------------------------ Wheel shaft (local z = world z)

export const WHEEL_BRG = { b: -80, a: 80 };
export const WHEEL_SPAN = WHEEL_BRG.a - WHEEL_BRG.b;
/** Shaft segments [z0, z1, d] from the closed end to the output end. */
export const WHEEL_SHAFT: [number, number, number][] = [
  [-92, -68, 55], // seat of bearing B (30211, in the back wall)
  [-68, -35, 60],
  [-35, 35, 62], // seat of the hub
  [35, 68, 60],
  [68, 92, 55], // seat of bearing A (30211, in the cover)
  [92, 110, 52], // under the seal
  [110, 200, 50], // output end
];
export const HUB_KEY = { b: 18, h: 11, t1: 7, t2: 4.4, L: 56 };
export const OUT_KEY = { b: 14, h: 9, t1: 5.5, L: 70, z: 158 };
/** The wheel: steel hub with its web and the carrier ring, the bronze rim on its spigot, bolted through the flange with eight fitted bolts M8. */
export const HUB = { bore: 62, r: 50, w: 70, spigot: 76, flangeR: 92, flangeW: 12, boltR: 85, bolts: 8 };

// ------------------------------------------------------------------ Housing

/** Outer box of the main casting (without bosses, fins and feet), the wall, and the underside of the feet. */
export const HOUSING = { x0: -150, x1: 150, y0: -142, y1: 257, z0: -85, z1: 85, wall: 12, footY: -160 };
/**
 * The housing is open on +z, the side the wheel goes in from; the cover that closes it carries bearing A of the
 * wheel shaft. Made as a teaching model the cover is clear acrylic (like the cover of the helical-bevel gearbox), so
 * the worm and the wheel stay in sight; a real one is cast iron like the housing.
 */
export const COVER = { t: 12, capT: 6, capR: 72, bolts: 14 };
/** Oil level: about the worm axis (worm under, splash lubrication). */
export const OIL_Y = 6;
/** Outer surface of the housing that gives off heat, m² (the box plus about 30 % for the fins; estimated). */
export const HOUSING_AREA = (1.3 * 2 * ((HOUSING.x1 - HOUSING.x0) * (HOUSING.y1 - HOUSING.y0) + (HOUSING.x1 - HOUSING.x0) * (HOUSING.z1 - HOUSING.z0) + (HOUSING.y1 - HOUSING.y0) * (HOUSING.z1 - HOUSING.z0))) / 1e6;
/** Heat transfer coefficient of the housing in still air and with the fan blowing along it, W/m²K (estimated). */
export const K_STILL = 14;
export const K_FAN = 28;
/** Losses outside the mesh: bearings, seals and oil churning (estimated, of the input power). */
export const OTHER_LOSS = 0.02;
/** Highest oil temperature for a mineral gear oil, °C. */
export const OIL_MAX = 90;

// ------------------------------------------------------------------ The design

export interface WormConfig {
  power: number;
  rpm: number;
  /** Starts and teeth (the module and q stay those of the model). */
  z1: number;
  z2: number;
  fan: boolean;
}

export const CFG0: WormConfig = { power: POWER_KW, rpm: RPM, z1: PAIR_INPUT.z1, z2: PAIR_INPUT.z2, fan: true };

/** Everything the gearbox does at a configuration: speeds, torques, friction, forces, heat and the checks. */
export function wormDrive(cfg: WormConfig) {
  const pair = wormPair({ ...PAIR_INPUT, z1: cfg.z1, z2: cfg.z2 });
  const T1 = torqueFromPower(cfg.power, cfg.rpm);
  const n2 = cfg.rpm / pair.i;
  const vs = wormSlidingSpeed(pair.d1, cfg.rpm, pair.gamma);
  const mu = wormFriction(vs);
  const mesh = wormEfficiency(pair.gamma, mu, PAIR_INPUT.alphaNDeg);
  /** At rest the friction is that of the standstill: does a torque on the wheel turn the worm back? */
  const atRest = wormEfficiency(pair.gamma, wormFriction(0), PAIR_INPUT.alphaNDeg);
  const eta = mesh.eta * (1 - OTHER_LOSS);
  const T2 = T1 * pair.i * eta;
  const forces = wormForces(T1, pair.d1, pair.gamma, mu, PAIR_INPUT.alphaNDeg);
  const lossW = 1000 * cfg.power * (1 - eta);
  const k = cfg.fan ? K_FAN : K_STILL;
  const oil = gearboxOilTemperature(lossW, HOUSING_AREA, k);
  // Pitting of the bronze (DIN 3996): mean Hertzian stress against the limit with the speed, size and life factors.
  const sigmaH = wormContactStress(T2 * KS, pair.a, E_RED, PM_STAR);
  const Zv = Math.sqrt(5 / (4 + vs));
  const Zs = Math.sqrt(3000 / (2900 + pair.a));
  const Zh = Math.min(1.6, (25000 / LIFE_H) ** (1 / 6));
  const sigmaHG = SIGMA_HLIM * Zv * Zs * Zh;
  // Deflection of the worm under the resultant of F_t1 and F_r at mid-span, against δ_lim = 0.04·√m.
  const Fdefl = Math.hypot(forces.Ft1, forces.Fr);
  const deflection = wormDeflection(Fdefl, WORM_SPAN, pair.df1, E_STEEL);
  const deflectionLimit = 0.04 * Math.sqrt(pair.m);
  return {
    cfg,
    pair,
    T1,
    T2,
    n2,
    vs,
    mu,
    mesh,
    atRest,
    eta,
    forces,
    lossW,
    k,
    oil,
    oilOk: oil <= OIL_MAX,
    sigmaH,
    Zv,
    Zs,
    Zh,
    sigmaHG,
    SH: sigmaHG / sigmaH,
    Fdefl,
    deflection,
    deflectionLimit,
    Sdelta: deflectionLimit / deflection,
  };
}
export type WormDrive = ReturnType<typeof wormDrive>;

export const D0 = wormDrive(CFG0);
