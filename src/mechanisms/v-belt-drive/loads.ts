/**
 * The running V-belt drive: the tensions in the two strands, the grip, and what the belts put on the shafts and the
 * bearings – shared by the lab, the forces, the close-up, the stresses and the studies of the Model tab.
 *
 * The fitter sets a static tension T_fit in every belt (the drawing asks for T₀ of the catalogue method, a new set
 * up to 1.5·T₀). Running, the method takes the mean of the two strands as T_fit / 0.9, and the power splits it:
 * F₁ = T_m + F_u/2 on the tight side, F₂ = T_m − F_u/2 on the slack side. The belt grips while
 * (F₁ − F_c)/(F₂ − F_c) ≤ e^(μ′β₁) (Euler–Eytelwein on the small pulley), so the most it can pull is
 * F_u,max = 2·(T_m − F_c)·(e^(μ′β) − 1)/(e^(μ′β) + 1). At T₀ that is exactly the design power P·Ks – the reserve
 * against slip at the rated power is the service factor itself.
 *
 * The shafts carry the two strands less their centrifugal part (F − F_c along each strand). The fan shaft rests on
 * the two pillow blocks: the pulley hangs out in front of the front one, the impeller behind the rear one.
 * World frame as in params.ts: z along the shafts, the motor shaft on x = y = 0, the fan shaft at (FAN.x, FAN.y).
 */
import { bearingL10h, eulerLimit } from '../../core/engineering';
import { BELT_Z, BUSH, FAN, MU_EFF, PILLOW_Z, R1, R2, SPA, type Drive } from './params';

export type V2 = [number, number];

/** Weight of the welded impeller ø500 (estimated) and where its centre of mass sits on the shaft. */
export const IMPELLER = { mass: 14, z: -560 };
/** The insert ball bearing 208 (ø40) of the pillow blocks: basic dynamic and static ratings, N. */
export const BEARING = { name: '208', C: 29100, C0: 17800 };
/** The life asked of the fan bearings: a fan that runs day and night, about five years. */
export const L10H_REQUIRED = 40000;
/**
 * Radial load the motor takes on its shaft end (frame 132, four-pole): F at the middle of the shaft end (x = 40 mm
 * from the shoulder) for a bearing life of 20 000 h; further out it falls as the lever grows (estimated, typical of
 * the class). The bearing sits `bearing` mm inside the shoulder.
 */
export const MOTOR_FR = { x: 40, F: 3400, bearing: 30 };
/** Lever of the belt pull on the motor shaft: the middle of the pulley from the shoulder (z = 0). */
export const MOTOR_LEVER = BELT_Z;

/** Radial load the motor bearing takes with the pull at `x` mm from the shoulder. */
export const motorFrAllowed = (x: number): number => (MOTOR_FR.F * (MOTOR_FR.bearing + MOTOR_FR.x)) / (MOTOR_FR.bearing + x);

const unit = (v: V2): V2 => {
  const l = Math.hypot(v[0], v[1]);
  return [v[0] / l, v[1] / l];
};

/**
 * The two strands: where they leave each pulley (on the datum line) and their direction from the motor to the fan.
 * The lower one is the tight side, the upper one the slack side.
 */
export function strands() {
  const a = Math.hypot(FAN.x, FAN.y);
  const ux = FAN.x / a;
  const uy = FAN.y / a;
  const sg = (R2 - R1) / a;
  const cg = Math.sqrt(1 - sg * sg);
  const nLow: V2 = [-sg * ux + cg * -uy, -sg * uy + cg * ux];
  const nUp: V2 = [-sg * ux - cg * -uy, -sg * uy - cg * ux];
  const strand = (n: V2) => {
    const atMotor: V2 = [R1 * n[0], R1 * n[1]];
    const atFan: V2 = [FAN.x + R2 * n[0], FAN.y + R2 * n[1]];
    return { n, atMotor, atFan, dir: unit([atFan[0] - atMotor[0], atFan[1] - atMotor[1]]), length: Math.hypot(atFan[0] - atMotor[0], atFan[1] - atMotor[1]) };
  };
  return { tight: strand(nLow), slack: strand(nUp) };
}

export const STRANDS = strands();

/** The drive carrying `power` kW (the motor's own speed) with the belts fitted at k·T₀ each. */
export function beltState(d: Drive, power: number, k = 1) {
  const z = d.z;
  const v = d.v;
  const Fc = d.forces.Fc;
  const Tfit = k * d.forces.T0;
  const Tm = Tfit / 0.9;
  const Fu = power > 0 ? (1000 * power) / (z * v) : 0;
  const F1 = Tm + Fu / 2;
  const F2 = Tm - Fu / 2;
  const e = eulerLimit(MU_EFF, d.beta1);
  const FuMax = Math.max(0, 2 * (Tm - Fc) * ((e - 1) / (e + 1)));
  const slips = Fu > FuMax;
  /** Torque the belts can pass before they slip, at the motor and at the fan, N·m. */
  const Tgrip = (z * FuMax * d.cfg.d1) / 2000;
  /** The arc at the exit of each pulley where the belt creeps and its tension changes (rad). */
  const ratio = (F1 - Fc) / Math.max(F2 - Fc, 1e-9);
  const active = F2 - Fc > 0 ? Math.log(ratio) / MU_EFF : Infinity;
  const { tight, slack } = STRANDS;
  // The pull of all belts on the motor pulley; the fan pulley gets the same the other way.
  const pull = (F: number): number => z * Math.max(0, F - Fc);
  const onMotor: V2 = [pull(F1) * tight.dir[0] + pull(F2) * slack.dir[0], pull(F1) * tight.dir[1] + pull(F2) * slack.dir[1]];
  const onFan: V2 = [-onMotor[0], -onMotor[1]];
  const shaftLoad = Math.hypot(onMotor[0], onMotor[1]);
  // The fan shaft: the pulley at BELT_Z, the bearings at PILLOW_Z (front, rear), the impeller's weight behind.
  const [zA, zB] = PILLOW_Z;
  const W: V2 = [0, -IMPELLER.mass * 9.81];
  const RA: V2 = [0, 1].map((i) => -(onFan[i] * (BELT_Z - zB) + W[i] * (IMPELLER.z - zB)) / (zA - zB)) as V2;
  const RB: V2 = [-onFan[0] - W[0] - RA[0], -onFan[1] - W[1] - RA[1]];
  const front = Math.hypot(RA[0], RA[1]);
  const rear = Math.hypot(RB[0], RB[1]);
  const life = (P: number): number => (P > 1e-6 ? bearingL10h(BEARING.C / 1000, P / 1000, 'ball', d.n2) : Infinity);
  return {
    power,
    k,
    z,
    v,
    Fc,
    Tfit,
    Tm,
    Fu,
    F1,
    F2,
    e,
    FuMax,
    slips,
    /** Reserve against slip: what the belts can pull over what they must. */
    slipSafety: Fu > 0 ? FuMax / Fu : Infinity,
    Tgrip,
    active,
    onMotor,
    onFan,
    shaftLoad,
    W,
    RA,
    RB,
    front,
    rear,
    lifeFront: life(front),
    lifeRear: life(rear),
    /** Bending moment in the motor shaft at its shoulder and in the fan shaft at the front bearing, N·mm. */
    motorMoment: shaftLoad * MOTOR_LEVER,
    fanMoment: shaftLoad * (BELT_Z - zA),
    /** Bending moment in the fan shaft at the rear bearing from the impeller, N·mm. */
    rearMoment: IMPELLER.mass * 9.81 * (zB - IMPELLER.z),
    motorFrAllowed: motorFrAllowed(MOTOR_LEVER),
    /** Static tension a belt of the set must have at least, and at most when new. */
    T0: d.forces.T0,
    /** Torque at the motor and at the fan shaft for this power, N·m. */
    T1: (power * 9549) / d.cfg.rpm,
    T2: ((power * 9549) / d.cfg.rpm) * d.i,
    /** Bending stress of a belt over the small and the large pulley (a rough modulus for the rubber and cords), MPa. */
    bend1: (BELT_E * SPA.height) / d.cfg.d1,
    bend2: (BELT_E * SPA.height) / d.cfg.d2,
  };
}

export type BeltState = ReturnType<typeof beltState>;

/** Section of an SPA belt (a trapezium 12.7 / 5.4 × 10 mm), mm². */
export const BELT_AREA = ((SPA.top + (SPA.top - 2 * SPA.height * Math.tan((20 * Math.PI) / 180))) / 2) * SPA.height;
/** Bending modulus of the belt for σ_b = E·h/d, MPa (rubber over polyester cords, estimated). */
export const BELT_E = 60;

/**
 * The taper bush: its two screws (3/8″, 9.5 mm) pull it into the taper of the pulley hub; the taper (half-angle 4°,
 * friction 0.15) turns the axial pull into a large radial force that closes the split bush on the shaft and presses
 * the hub outwards. Preload of a screw F = M / (0.2·d). Rough, for the order of the numbers.
 */
export const BUSH_MODEL = { screws: 2, mu: 0.15, k: 0.2 };

/** What a bush tightened with `torque` N·m per screw does on a shaft of diameter `bore`. */
export function bushGrip(torque: number, bore: number) {
  const a = (BUSH.halfAngleDeg * Math.PI) / 180;
  const Fax = (BUSH_MODEL.screws * torque * 1000) / (BUSH_MODEL.k * BUSH.screwD);
  const N = Fax / (Math.sin(a) + BUSH_MODEL.mu * Math.cos(a));
  /** Mean pressure on the taper and on the bore, MPa. */
  const pTaper = N / (Math.PI * (BUSH.D - BUSH.L * Math.tan(a)) * BUSH.L);
  const pBore = N / (Math.PI * bore * BUSH.L);
  /** Torque the bush passes by friction before it turns on the shaft, N·m. */
  const T = (BUSH_MODEL.mu * N * bore) / 2000;
  return { Fax, N, pTaper, pBore, T };
}

/** Hoop stress at the bore of a thick ring (inner radius ri, outer ro) under the pressure p (Lamé), MPa. */
export const hoopStress = (p: number, ri: number, ro: number, r = ri): number => (p * ri * ri * (1 + (ro * ro) / (r * r))) / (ro * ro - ri * ri);
