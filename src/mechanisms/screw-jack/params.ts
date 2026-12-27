/**
 * Every dimension and number of the screw jack in one place (mm, N, N·m, MPa, °).
 *
 * A hand screw jack of the kind used to lift machines and vehicles a few centimetres: 30 kN (3 t), a lift of
 * 150 mm. A cast-iron body EN-GJL-250 stands on the floor; a bronze nut CuSn12 is pressed into its top and kept from
 * turning by a grub screw through the wall. The screw – C45+N, a single-start trapezoidal thread Tr 32 × 6
 * (ISO 2904) – turns in the nut when the lever in its cross-holed head is pushed round, and climbs 6 mm a turn.
 * The load sits on a cap on top of the screw: the cap does not turn, the screw head turns under it, so the
 * friction of that collar adds to the torque of the thread. A washer screwed to the lower end of the screw stops
 * it against the nut before it can come out.
 *
 * World frame: y up, the screw axis is the y axis, the floor at y = 0; +z towards the viewer, +x to the right, where
 * the lever points at rest. The model plays a working cycle: the screw goes up 150 mm (25 turns), holds, and comes
 * down again.
 *
 * The thread friction μ = 0.10 (steel on bronze, greased) and the collar friction μ = 0.12 (dry steel on steel)
 * are typical estimates; the allowable flank pressure of the bronze nut, 10 MPa for slow, occasional motion, is the
 * usual design value of the textbooks (estimated). The Tetmajer line is the published one of E335 (St 60), used for
 * C45 (estimated). The dimensions of the body, the head and the cap are a representative unbranded design.
 */
import {
  TETMAJER,
  collarFrictionRadius,
  collarTorque,
  columnBuckling,
  nutFlankPressure,
  nutThreadsNeeded,
  screwEfficiency,
  screwFrictionAngle,
  screwLeadAngle,
  screwThreadTorque,
  trapezoidalThread,
  vonMisesBendingTorsion,
} from '../../core/engineering';

/** The rated load, N, and the lift, mm. */
export const LOAD = 30000;
export const LIFT = 150;
/** The thread: Tr 32 × 6, one start. */
export const THREAD = trapezoidalThread(32, 6);
/** Friction: the thread (steel on bronze, greased) and the collar under the cap (steel on steel). */
export const MU_THREAD = 0.1;
export const MU_COLLAR = 0.12;
/** A thrust ball bearing 51105 under the cap instead of the plain collar: rolling friction (estimated). */
export const MU_BEARING = 0.003;
export const BRG_51105 = { code: '51105', d: 25, D: 42, H: 11, C: 19900, C0: 38000 };
/** The bronze nut: allowable flank pressure for slow, occasional motion, MPa (estimated). */
export const P_NUT = 10;
/** The hand on the lever: what one man pushes for a while, N, and where he pushes, mm from the axis. */
export const HAND_MAX = 250;
export const ARM = 550;

/** Materials, MPa. */
export const E_STEEL = 210000;
/** C45+N, 16 < d ≤ 100 (EN 10083-2): yield and tensile strength. */
export const SCREW_STEEL = { Re: 305, Rm: 580 };
/** The lever, a bright bar S235. */
export const LEVER_STEEL = { Re: 235 };
/** The Tetmajer line of the screw steel (the published E335 line, used for C45; estimated). */
export const TETMAJER_LINE = TETMAJER.E335;
/** Safety against buckling asked for in the Tetmajer range (a jack is loaded off centre; estimated). */
export const SK_REQUIRED = 3.5;

// ------------------------------------------------------------------ Geometry (y up, the screw axis = y)

/** The body: a foot ring on the floor, a cone up to the boss that holds the nut. */
export const BODY = { footR: 100, footH: 18, coneR0: 76, coneR1: 44, top: 250, bossH: 18, wall: 9, cavityR: 60, cavityH: 30, boreR: 23 };
/** The nut: a body ø56 in the counterbore of the boss and a collar ø76 on top of it. */
export const NUT = { r: 28, collarR: 38, collarH: 10, y0: 194, y1: 260 };
export const NUT_H = NUT.y1 - NUT.y0;
/** Threads in the nut and their pressure. */
export const NUT_Z = NUT_H / THREAD.P;

/** Radius of the outer cone of the body at height y. */
export const coneR = (y: number): number => BODY.coneR0 + ((BODY.coneR1 - BODY.coneR0) * (y - BODY.footH)) / (BODY.top - BODY.bossH - BODY.footH);

/**
 * The half-section of the cast body, [r, y] counter-clockwise (the metal on the left): the foot ring, the outer cone,
 * the boss with the counterbore of the nut, the bore under it and the inside of the cone with its wall thickness.
 */
export function bodySection(): [number, number][] {
  const B = BODY;
  const yb = B.top - B.bossH;
  const wall = B.wall / Math.cos(Math.atan((B.coneR0 - B.coneR1) / (yb - B.footH)));
  const roof = NUT.y0 - 14;
  const inner = (y: number): number => coneR(y) - wall;
  return [
    [B.footR - 18, 0],
    [B.footR - 2, 0],
    [B.footR, 2],
    [B.footR, B.footH - 3],
    [B.footR - 3, B.footH],
    [B.coneR0 + 4, B.footH],
    [coneR(B.footH + 3) + 0.4, B.footH + 2],
    [coneR(B.footH + 4), B.footH + 4],
    [coneR(yb - 2), yb - 2],
    [B.coneR1, yb + 1],
    [B.coneR1, B.top - 1.5],
    [B.coneR1 - 1.5, B.top],
    [NUT.r + 0.5, B.top],
    [NUT.r, B.top - 0.5],
    [NUT.r, NUT.y0],
    [B.boreR + 1, NUT.y0],
    [B.boreR, NUT.y0 - 1],
    [B.boreR, roof],
    [inner(roof) - 3, roof],
    [inner(roof - 3), roof - 3],
    [inner(9), 9],
    [B.footR - 18, 9],
    [B.footR - 18, 0],
  ];
}
/** The grub screw M8 × 20 (ISO 4026) through the wall of the boss into the nut. */
export const SET_SCREW = { d: 8, L: 20, y: 225 };
/** The screw at rest (lowest): the head sits 2 mm above the nut collar. Positions along the screw from its foot. */
export const SCREW = { thread: 230, headR: 26, headH: 50, holeR: 11.5, holeY: 25, spigotR: 11, spigotH: 20, grooveY: 10, footY: 32 };
/** The stop washer under the foot of the screw and its screw M8 × 16 (ISO 4762). */
export const STOP = { r: 22, t: 6, screw: { d: 8, L: 16 } };
/** The cap: a ring ø40 / ø22 bears on the screw head, a cup ø60 takes the load; a grub screw M6 × 20 in the spigot groove. */
export const CAP = { ringR: 20, ringH: 4, cupR: 30, cupH: 26, boreR: 11.25, screw: { d: 6, L: 20 } };
/** The lever ø22 × 600, with knobs on both ends; at rest it sticks out 550 mm to +x. */
export const LEVER = { r: 11, L: 600, out: ARM, knobR: 15 };

/** Heights in the world at rest: the foot of the screw, the head, the collar face and the top of the cap. */
export const Y = {
  screwFoot: SCREW.footY,
  head0: SCREW.footY + SCREW.thread,
  collar: SCREW.footY + SCREW.thread + SCREW.headH,
  capTop: SCREW.footY + SCREW.thread + SCREW.headH + CAP.ringH + CAP.cupH,
  lever: SCREW.footY + SCREW.thread + SCREW.holeY,
};
/** The lift at which the stop washer (under the foot of the screw) meets the nut: the end of the travel. */
export const LIFT_STOP = NUT.y0 - SCREW.footY;

// ------------------------------------------------------------------ The working cycle

/** Turns of the cycle the model plays: up the whole lift, a pause, down again, a pause (turns of the screw). */
export const CYCLE = { up: LIFT / THREAD.P, hold: 3 };
export const CYCLE_TURNS = 2 * (CYCLE.up + CYCLE.hold);

/**
 * Where the screw is at the model's input angle (rad; one turn of the input = one turn of the screw while it
 * moves): its angle about +y (rad, positive = raising for the right-hand thread) and its lift, mm. A thread of a
 * larger lead (two starts) climbs the same lift in fewer turns.
 */
export function cycleAt(angle: number, lead: number = THREAD.P): { turn: number; lift: number } {
  const up = LIFT / lead;
  const total = 2 * (up + CYCLE.hold);
  const n = angle / (2 * Math.PI);
  const u = ((n % total) + total) % total;
  const t = u < up ? u : u < up + CYCLE.hold ? up : u < 2 * up + CYCLE.hold ? 2 * up + CYCLE.hold - u : 0;
  return { turn: 2 * Math.PI * t, lift: t * lead };
}

// ------------------------------------------------------------------ The design

export interface JackConfig {
  /** Load, N. */
  load: number;
  muThread: number;
  /** Under the cap: the plain collar or a thrust ball bearing. */
  collar: 'plain' | 'bearing';
  /** Starts of the thread (the pitch stays 6 mm: two starts double the lead). */
  starts: number;
  /** Lift at which the screw is looked at, mm. */
  lift: number;
  /** Where the hand pushes, mm from the axis (the lever is 550; a pipe over it reaches further). */
  arm: number;
}

export const CFG0: JackConfig = { load: LOAD, muThread: MU_THREAD, collar: 'plain', starts: 1, lift: LIFT, arm: ARM };

/** Everything the jack does at a configuration: the torques, the hand force, the efficiency, the nut and the column. */
export function screwJack(cfg: JackConfig) {
  const t = THREAD;
  const F = cfg.load;
  const lead = cfg.starts * t.P;
  const phi = screwLeadAngle(t.P, t.d2, cfg.starts);
  const rho = screwFrictionAngle(cfg.muThread);
  const thread = screwThreadTorque(F, t.d2, phi, rho);
  const eff = screwEfficiency(phi, rho);
  // The collar: the ring of the cap on the screw head, or the thrust bearing on its mean diameter.
  const plain = cfg.collar === 'plain';
  const rCollar = plain ? collarFrictionRadius(2 * CAP.ringR, 2 * CAP.boreR) : (BRG_51105.d + BRG_51105.D) / 4;
  const Tcollar = plain ? collarTorque(F, MU_COLLAR, 2 * CAP.ringR, 2 * CAP.boreR) : (MU_BEARING * F * rCollar) / 1000;
  const Traise = thread.raise + Tcollar;
  const Tlower = thread.lower + Tcollar;
  const hand = (1000 * Traise) / cfg.arm;
  /** The whole jack: the work F·lead per turn over the work of the hand. */
  const eta = (F * lead) / (2 * Math.PI * Traise * 1000);
  const turns = cfg.lift / lead;
  // The nut.
  const pNut = nutFlankPressure(F, t.d2, t.H1, NUT_Z);
  const zNeeded = nutThreadsNeeded(F, t.d2, t.H1, P_NUT);
  // The screw between the nut and the head: compressed by F and twisted by the thread torque (the collar torque
  // goes from the lever straight into the cap).
  const sigma = F / t.A3;
  const tau = (16 * thread.raise * 1000) / (Math.PI * t.d3 ** 3);
  const sigmaV = vonMisesBendingTorsion(sigma, tau);
  // Buckling: fixed in the nut, free at the cap; the length from the middle of the nut to the top of the cap.
  const free = Y.capTop + cfg.lift - (NUT.y0 + NUT.y1) / 2;
  const column = columnBuckling(free, t.d3, 2, E_STEEL, TETMAJER_LINE);
  // The lever: bent by the hand force at the face of the head.
  const Mlever = (hand * (cfg.arm - SCREW.headR)) / 1000;
  const sigmaLever = (32 * Mlever * 1000) / (Math.PI * (2 * LEVER.r) ** 3);
  return {
    cfg,
    lead,
    phi,
    rho,
    thread,
    eff,
    rCollar,
    Tcollar,
    Traise,
    Tlower,
    hand,
    handOk: hand <= HAND_MAX,
    eta,
    turns,
    selfLocking: eff.selfLocking,
    pNut,
    zNeeded,
    nutOk: pNut <= P_NUT,
    sigma,
    tau,
    sigmaV,
    S: SCREW_STEEL.Re / sigmaV,
    free,
    column,
    Sk: column.sigmaK / sigma,
    Mlever,
    sigmaLever,
    Slever: LEVER_STEEL.Re / sigmaLever,
  };
}
export type ScrewJack = ReturnType<typeof screwJack>;

export const D0 = screwJack(CFG0);
