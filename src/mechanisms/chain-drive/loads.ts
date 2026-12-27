/**
 * The running roller chain drive: the two sides of the chain, what they put on the output shaft of the gear unit and
 * on the drum shaft, and the conveyor belt that the drum drives – shared by the lab, the forces, the close-up, the
 * stresses and the studies of the Model tab.
 *
 * A chain needs no pretension: the tight side carries the pull F = 1000·P/v, the slack side only hangs. Its tension
 * comes from its own weight: a chain of w = q·g N/m sagging by f over the horizontal span L_h pulls with
 * H = w·L_h² / (8·f) (the shallow catenary), along its slope H / cos φ, and the centrifugal F_c = q·v² adds to both
 * sides. So the slacker the chain, the less it pulls; pulled tight like a string, the slack side alone loads the
 * shafts and the bearings as much as the power does. F₁ = F + F₂ on the tight side.
 *
 * The drum shaft runs in two pillow blocks: the large sprocket hangs out in front of the front one, the drum sits
 * between them. The drum drives the conveyor belt: the belt comes in and goes back the same way (+x), wrapping the
 * drum by 180°; a gravity take-up keeps its slack side at a steady tension, and the power adds to its tight side.
 * Both sides pull the drum towards +x, much harder than the chain. World frame as in params.ts.
 */
import { bearingL10h } from '../../core/engineering';
import { CHAIN, CHAIN_Z, DRUM, DRUM_SHELL, INCLINE_DEG, LOOP, PILLOW_Z, SAG_RATIO, START_RATIO, type Drive } from './params';

export type V2 = [number, number];

const G = 9.81;

/** The insert ball bearing 211 (ø55) of the pillow blocks: basic dynamic and static ratings, N. */
export const BEARING = { name: '211', C: 43400, C0: 29200 };
/** The life asked of the drum bearings: a conveyor in two shifts for about eight years, h. */
export const L10H_REQUIRED = 50000;
/** The head drum with its lagging: diameter over the rubber (mm) and mass (kg, a welded drum ø300 × 500, estimated). */
export const DRUM_BODY = { D: 2 * 160, mass: 60, z: (DRUM_SHELL.z0 + DRUM_SHELL.z1) / 2 };
/**
 * The conveyor belt on the drum: friction of the rubber lagging on the belt, the wrap, and the reserve the gravity
 * take-up keeps on the slack side (1.2 × the least for the rated pull).
 */
export const BELT = { mu: 0.35, wrap: Math.PI, reserve: 1.2 };
/**
 * Radial load the gear unit takes on its output shaft (estimated, typical of a helical unit with a ø45 shaft at about
 * 200 min⁻¹): F at the middle of the shaft end (x mm from the face) for the rated life of its bearings, the bearing
 * `bearing` mm inside the face. Further out the allowed load falls as the lever grows.
 */
export const GEAR_FR = { x: 33, F: 10000, bearing: 25 };
/** Lever of the chain pull on the output shaft: the middle of the sprocket teeth from the face (z = 0). */
export const GEAR_LEVER = CHAIN_Z;

/** Radial load the gear unit takes with the pull at `x` mm from its face. */
export const gearFrAllowed = (x: number): number => (GEAR_FR.F * (GEAR_FR.bearing + GEAR_FR.x)) / (GEAR_FR.bearing + x);

const unit = (v: V2): V2 => {
  const l = Math.hypot(v[0], v[1]);
  return [v[0] / l, v[1] / l];
};

/**
 * The two sides of the chain where they leave the sprockets (roller centres) and their direction from the small
 * sprocket to the drum. The upper one is tight, the lower one slack (its chord: it leaves both sprockets along it).
 */
export function sides() {
  const side = (at1: V2, at2: V2) => ({ at1, at2, dir: unit([at2[0] - at1[0], at2[1] - at1[1]]), length: Math.hypot(at2[0] - at1[0], at2[1] - at1[1]) });
  return { tight: side(LOOP.up1, LOOP.up2), slack: side(LOOP.low1, LOOP.low2) };
}

export const SIDES = sides();

/** Tension of the slack side from its own weight, sagging by `ratio` of its span, plus the centrifugal part (N). */
export function slackTension(ratio: number, v: number): number {
  const phi = (INCLINE_DEG * Math.PI) / 180;
  const span = SIDES.slack.length / 1000;
  const f = Math.max(0.001, ratio) * span;
  const Lh = span * Math.cos(phi);
  const H = (CHAIN.q * G * Lh * Lh) / (8 * f);
  return H / Math.cos(phi) + CHAIN.q * v * v;
}

/** The drive carrying `power` kW (at the motor) with the slack side sagging by `sag` of its span. */
export function chainState(d: Drive, power: number, sag = SAG_RATIO) {
  const v = d.v;
  const P1 = power * (d.P1 / d.cfg.power);
  const F = power > 0 ? (1000 * P1) / v : 0;
  const Fc = CHAIN.q * v * v;
  const F2 = slackTension(sag, v);
  const F1 = F + F2;
  const T1 = d.T1 * (power / d.cfg.power);
  const T2 = d.T2 * (power / d.cfg.power);
  const { tight, slack } = SIDES;
  // The pull on the small sprocket: both sides towards the drum, less the centrifugal part the chain carries itself.
  const onSmall: V2 = [(F1 - Fc) * tight.dir[0] + (F2 - Fc) * slack.dir[0], (F1 - Fc) * tight.dir[1] + (F2 - Fc) * slack.dir[1]];
  const onLarge: V2 = [-onSmall[0], -onSmall[1]];
  const shaftLoad = Math.hypot(onSmall[0], onSmall[1]);
  // The conveyor belt: the take-up holds its slack side, the power adds to the tight side.
  const e = Math.exp(BELT.mu * BELT.wrap);
  const FuBelt = (2000 * T2) / DRUM_BODY.D;
  const FuRated = (2000 * d.T2) / DRUM_BODY.D;
  const beltSlack = (BELT.reserve * FuRated) / (e - 1);
  const beltTight = beltSlack + FuBelt;
  const onDrum: V2 = [beltTight + beltSlack, 0];
  const W: V2 = [0, -DRUM_BODY.mass * G];
  // The drum shaft on its two bearings: the sprocket at CHAIN_Z, the drum (belt and weight) at its middle.
  const [zA, zB] = PILLOW_Z;
  const loads = [
    { z: CHAIN_Z, F: onLarge },
    { z: DRUM_BODY.z, F: [onDrum[0] + W[0], onDrum[1] + W[1]] as V2 },
  ];
  const RA: V2 = [0, 1].map((i) => -loads.reduce((s, l) => s + l.F[i] * (l.z - zB), 0) / (zA - zB)) as V2;
  const RB: V2 = [0, 1].map((i) => -loads.reduce((s, l) => s + l.F[i], 0) - RA[i]) as V2;
  const front = Math.hypot(RA[0], RA[1]);
  const rear = Math.hypot(RB[0], RB[1]);
  const life = (P: number): number => (P > 1e-6 ? bearingL10h(BEARING.C / 1000, P / 1000, 'ball', d.n2) : Infinity);
  return {
    power,
    sag,
    v,
    P1,
    F,
    Fc,
    F1,
    F2,
    T1,
    T2,
    onSmall,
    onLarge,
    shaftLoad,
    /** The pull of the method, 1.15·F – a safe estimate of `shaftLoad` at the usual sag. */
    shaftMethod: 1.15 * F,
    belt: { e, Fu: FuBelt, tight: beltTight, slack: beltSlack, grip: beltSlack * (e - 1) },
    onDrum,
    W,
    RA,
    RB,
    front,
    rear,
    lifeFront: life(front),
    lifeRear: life(rear),
    /** Bending moment in the output shaft at the gear unit face and in the drum shaft at the front bearing, N·mm. */
    gearMoment: shaftLoad * GEAR_LEVER,
    drumMoment: shaftLoad * (CHAIN_Z - zA),
    gearFrAllowed: gearFrAllowed(GEAR_LEVER),
    /** Static safety of the chain running and at a direct start, and the pressure in a joint (MPa). */
    staticSafety: CHAIN.Fu / F1,
    startSafety: CHAIN.Fu / (START_RATIO * F + F2),
    jointP: F1 / (CHAIN.d2 * CHAIN.b2),
  };
}

export type ChainState = ReturnType<typeof chainState>;

/** Where the drum shaft is, for the arrows. */
export const DRUM_AT = DRUM;

/**
 * How the tension falls from tooth to tooth as the chain wraps a sprocket: each seated roller passes on the share
 * q = sin α / sin(α + 360°/z) of what it gets (α: the pressure angle of the seat, about 35°). On the small sprocket
 * it falls from F₁ to F₂, on the large one it rises from F₂ to F₁ – most of the pull is taken by the first few teeth.
 */
export const SEAT_ANGLE = (35 * Math.PI) / 180;
export const toothShare = (z: number): number => Math.sin(SEAT_ANGLE) / Math.sin(SEAT_ANGLE + (2 * Math.PI) / z);

/** Allowed pressure in the joints for a long wear life, falling with the speed (estimated after Niemann), MPa. */
export const jointAllowed = (v: number): number => 35 - (15 * (Math.min(10, Math.max(1, v)) - 1)) / 9;

/** Lubrication the chain needs at its speed (the ACA ranges for a chain of this pitch, m/s). */
export function lubricationFor(v: number): { id: 'manual' | 'drip' | 'bath' | 'stream'; name: { bg: string; en: string } } {
  if (v < 0.8) return { id: 'manual', name: { bg: 'ръчно, с четка или масльонка', en: 'by hand, with a brush or an oil can' } };
  if (v < 3.3) return { id: 'drip', name: { bg: 'капково', en: 'drip' } };
  if (v < 7.5) return { id: 'bath', name: { bg: 'в маслена вана или с диск', en: 'in an oil bath or with a slinger disc' } };
  return { id: 'stream', name: { bg: 'с маслена струя под налягане', en: 'by a pressurised oil stream' } };
}
