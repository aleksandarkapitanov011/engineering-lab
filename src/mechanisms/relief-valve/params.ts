/**
 * Every dimension and number of the pressure relief valve in one place (mm, N, MPa, bar, L/min).
 *
 * A direct-acting poppet relief valve guards a small hydraulic power unit (30 L/min, set to 100 bar). The oil
 * pressure p acts on the seat area A of a hardened cone poppet; a helical compression spring holds the poppet on
 * its seat with the force F₁ = p_set·A. While p·A < F₁ the valve stays shut; above it the poppet lifts, the spring
 * is squeezed a little more and the oil flows through the gap to the tank port. The spring force is set by an
 * adjusting screw M16×1.5 through the top of the bonnet and held by a lock nut.
 *
 * World frame: y up along the valve axis, y = 0 on the seat edge (where the cone touches the seat), the inlet P
 * underneath along the axis, the tank port T to +x. Body frame of the poppet: local +Z is the valve axis.
 *
 * Published data: the spring wire, patented cold drawn EN 10270-1 grade DH, ø4.00 mm, Rm 1740…1930 MPa
 * (IS 4454-1:2001 Table 5, the Indian twin of EN 10270-1); G = 81 500 MPa and E = 206 000 MPa and the spring
 * formulas of EN 13906-1. Estimated, not from a catalogue: the body, the bonnet, the poppet and the seat, the
 * discharge coefficient 0.7 and the oil density 870 kg/m³. The numbers of the lesson, the drawings and the readouts
 * all come from here.
 */
import {
  bergstrasserFactor,
  forceFromPressure,
  hydraulicPowerKw,
  pistonArea,
  poppetLift,
  springBucklingDeflection,
  springIndex,
  springMinGaps,
  springRate,
  springSolidLength,
  springStaticAllowable,
  springStress,
  springSurgeFrequency,
  type SpringSpec,
} from '../../core/engineering';

/** 1 bar = 0.1 MPa. */
export const BAR = 0.1;

/** The seat: diameter of the sharp seat edge the cone touches, and the half angle of the cone. */
export const SEAT = { d: 8, halfAngle: 45 };
/** Seat area A = π·d²/4, mm². */
export const AREA = pistonArea(SEAT.d);

/** Shear and elastic modulus of spring steel wire (EN 13906-1), MPa. */
export const G_WIRE = 81500;
export const E_WIRE = 206000;

/** The spring wire: patented cold drawn EN 10270-1 – DH, ø4.00 (Rm from IS 4454-1:2001 Table 5). */
export const WIRE = { grade: 'DH', d: 4, Rm: 1740, RmMax: 1930 };

/** The spring: ø4 wire on a mean diameter of 25 mm, 7 active coils and one closed, ground coil at each end. */
export const SPRING: SpringSpec = { d: WIRE.d, D: 25, nActive: 7, nTotal: 9, L0: 70, G: G_WIRE };
/** Outside and inside diameter of the coils. */
export const DE = SPRING.D + SPRING.d;
export const DI = SPRING.D - SPRING.d;

/** The power unit the valve guards: pump flow and the oil. */
export const FLOW_LPM = 30;
export const OIL = { rho: 870, cd: 0.7 };

/** Setting of the model and the range the adjusting screw covers, bar. */
export const SET_BAR = 100;
export const RANGE_BAR: [number, number] = [30, 130];

/** Adjusting screw M16×1.5 and its lock nut (ISO 8675, thin, AF 24). */
export const SCREW = { d: 16, pitch: 1.5, length: 50, socket: 8 };
export const LOCK_NUT = { af: 24, h: 8 };

/** Seating coefficient of the spring: both ends held square on the spigots of its seats (EN 13906-1). */
export const NU_GUIDED = 0.5;

/** The valve body: a steel block with the inlet P from underneath, the tank port T to +x and four through holes. */
export const BLOCK = { w: 56, holeR: 4.5, holeAt: 20, /** The outer wall the tank port is drilled through, from x = wall to the face. */ wall: 25 };

/**
 * Heights along the axis (y), mm. The block: the P port, the drilling up to the seat, the seat bore, the outlet
 * chamber with the T port and the thread M36×1.5 for the bonnet. The bonnet stands on a sealing ring and carries the
 * spring and the adjusting screw. The poppet: the cone, the collar the spring stands on and the spigot that centres it.
 */
export const Y = {
  bodyBottom: -40,
  pPortTop: -26,
  drillTop: -6,
  seat: 0,
  tPort: 7,
  threadBottom: 14,
  bodyTop: 26,
  sealTop: 27.5,
  hexTop: 37.5,
  boreTop: 76,
  bonnetTop: 90,
  poppetTip: -2,
  coneTop: 2,
  collar0: 4,
  collar1: 7,
  spigotTop: 11,
};

/** Radii of the bores, the bonnet and the poppet, mm. */
export const R = {
  pPort: 7,
  drill: 5,
  seat: SEAT.d / 2,
  chamber: 16,
  tPort: 5.5,
  thread: 18,
  sealIn: 18.2,
  sealOut: 23,
  /** Hexagon of the bonnet across the flats, and its round tube. */
  bonnetAf: 41,
  bonnet: 19.5,
  bonnetBore: 15.5,
  screw: SCREW.d / 2,
  coneTip: 2,
  cone: 6,
  collar: 14,
  spigot: 10.2,
};

export interface ValveConfig {
  /** Set pressure, bar. */
  setBar: number;
  /** Pump flow the valve must pass when everything else is shut, L/min. */
  flow: number;
}

export const DEFAULT_CONFIG: ValveConfig = { setBar: SET_BAR, flow: FLOW_LPM };

/**
 * The lift a flow Q needs and the pressure that holds it there: the spring force F₁ + R·h balances p·A while the gap
 * passes Q at p (a few fixed-point steps; the force of the oil jet on the cone is left out).
 */
export function flowPoint(flow: number, F1: number, rate: number): { lift: number; p: number } {
  let p = F1 / AREA;
  let lift = 0;
  for (let i = 0; i < 8; i++) {
    lift = flow > 0 ? poppetLift(SEAT.d, flow, SEAT.halfAngle, p, OIL.cd, OIL.rho) : 0;
    p = (F1 + rate * lift) / AREA;
  }
  return { lift, p };
}

/** Everything the model, the lesson and the drawings show for one setting. */
export function analyse(cfg: ValveConfig, spring: SpringSpec = SPRING) {
  const Rr = springRate(spring);
  const w = springIndex(spring);
  const k = bergstrasserFactor(w);
  const pSet = cfg.setBar * BAR;
  /** Preload of the spring on the shut poppet: F₁ = p_set·A. */
  const F1 = forceFromPressure(pSet, AREA);
  const s1 = F1 / Rr;
  const L1 = spring.L0 - s1;
  /** The lift that passes the whole flow and the pressure it needs. */
  const full = flowPoint(cfg.flow, F1, Rr);
  const lift = full.lift;
  const pFull = full.p;
  const F2 = F1 + Rr * lift;
  const L2 = L1 - lift;
  const Lc = springSolidLength(spring);
  const Sa = springMinGaps(spring);
  /** Force and uncorrected stress if the spring were squeezed solid (the screw driven fully in). */
  const Fc = Rr * (spring.L0 - Lc);
  const allow = springStaticAllowable(WIRE.Rm);
  return {
    cfg,
    spring,
    R: Rr,
    w,
    k,
    pSet,
    F1,
    s1,
    L1,
    lift,
    pFull,
    /** How far the pressure rises above the setting to pass the whole flow (spring only, flow forces left out). */
    override: pFull / pSet - 1,
    F2,
    L2,
    Lc,
    Sa,
    /** The shortest working length must keep the gaps Sa: L2 ≥ Lc + Sa. */
    gapsOk: L2 >= Lc + Sa,
    /**
     * Shear stress of the wire. Static check (EN 13906-1): the uncorrected τ against 0.5·Rm. The corrected τk (with
     * the Bergsträsser factor) is the real peak on the inside of the coil, used for fatigue.
     */
    tau1: springStress(spring, F1, false),
    tau2: springStress(spring, F2, false),
    tau1k: springStress(spring, F1),
    tau2k: springStress(spring, F2),
    tauC: springStress(spring, Fc, false),
    Fc,
    allow,
    /** Static safety of the wire at full flow, and whether the spring may be squeezed solid without setting. */
    safety: allow / springStress(spring, F2, false),
    solidOk: springStress(spring, Fc, false) <= allow,
    /** Pressure at which the spring would be solid – the valve could no longer open further. */
    pSolid: Fc / AREA,
    buckleGuided: springBucklingDeflection(spring, E_WIRE, NU_GUIDED),
    buckleBalls: springBucklingDeflection(spring, E_WIRE, 1),
    buckleFree: springBucklingDeflection(spring, E_WIRE, 2),
    /** Highest setting that still keeps the gaps Sa at full flow, bar (the lift left out: it is a hair). */
    pGapLimit: (Rr * (spring.L0 - Lc - Sa)) / AREA / BAR,
    /** Setting gained per turn of the adjusting screw, bar. */
    barPerTurn: (Rr * SCREW.pitch) / AREA / BAR,
    surge: springSurgeFrequency(spring),
    /** Turns of the adjusting screw from the free spring to the setting. */
    turns: s1 / SCREW.pitch,
    /** Power turned into heat when the whole flow goes over the valve, kW. */
    heatKw: hydraulicPowerKw(pFull, cfg.flow),
  };
}

export type Valve = ReturnType<typeof analyse>;

/** The model's own numbers. */
export const V0 = analyse(DEFAULT_CONFIG);

/** Where the top of the spring is (the underside of the upper spring seat) for a valve: on the collar plus L₁. */
export const springTop = (v: Valve = V0): number => Y.collar1 + v.L1;

/** The upper spring plate: a disc guided in the bore of the bonnet, with a spigot down into the spring. */
export const PLATE = { r: 15, t: 5, spigot: 4 };
/** Top of the upper spring plate, where the adjusting screw presses. */
export const plateTop = (v: Valve = V0): number => springTop(v) + PLATE.t;

/**
 * The lift of the poppet is a fraction of a millimetre: the model shows it this many times larger, the numbers
 * stay the real ones.
 */
export const SHOW_LIFT = 10;

const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Stages of the working cycle the model plays: the pressure builds, the valve opens, passes the flow and shuts. */
export const CYCLE = { rise: 0.35, open: 0.45, full: 0.7, shut: 0.8 };

/**
 * One working cycle, u from 0 to 1 (one turn of the model's input): the pressure in the inlet, MPa, and the real lift
 * of the poppet, mm. Before the setting the poppet stays on its seat; above it the spring gives way just as much as
 * the flow needs.
 */
export function cycleAt(u: number, v: Valve = V0): { p: number; lift: number } {
  const x = ((u % 1) + 1) % 1;
  const low = 0.3 * v.pSet;
  if (x < CYCLE.rise) return { p: low + (v.pSet - low) * smooth(0, CYCLE.rise, x), lift: 0 };
  if (x < CYCLE.full) {
    const k = smooth(CYCLE.rise, CYCLE.open, x);
    return { p: v.pSet + (v.pFull - v.pSet) * k, lift: v.lift * k };
  }
  if (x < CYCLE.shut) {
    const k = 1 - smooth(CYCLE.full, CYCLE.shut, x);
    return { p: v.pSet + (v.pFull - v.pSet) * k, lift: v.lift * k };
  }
  return { p: v.pSet - (v.pSet - low) * smooth(CYCLE.shut, 1, x), lift: 0 };
}
