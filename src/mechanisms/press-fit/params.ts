/**
 * Every dimension and number of the shrink-fitted gear in one place (mm, µm, N, N·m, MPa, °C).
 *
 * A spur gear m 3, z 60 with a hub ø85 × 60 is shrunk onto the end of a ø50 shaft with the interference fit
 * ø50 H7/s6 and passes 420 N·m (11 kW at 250 min⁻¹) by friction alone – no key. The hub sits against a ø58
 * shoulder; behind it the shaft turns in a ball bearing 6210 in a pedestal (its other bearing and the drive are out
 * of the picture). For taking the gear off, oil is pumped through a duct in the shaft (axial bore from the shaft
 * end, a radial hole and a groove in the middle of the seat) – the end of the duct is closed by a plug.
 *
 * Body frame of the shaft: local +Z is the shaft axis, which is the world X axis (the gear on +X); z = 0 is the
 * middle of the hub. Published data: the ISO 286 limits, the bearing 6210 (ISO 15), the minimum yield strengths of
 * EN 10083. Estimated: the friction coefficients (DIN 7190 ranges), the roughness of the surfaces, the joining
 * clearance, the drive.
 */
import {
  axialFitForce,
  fitCompliance,
  fitInterference,
  fitPressure,
  holeLimits,
  hubStresses,
  interferenceForTorque,
  shaftLimits,
  shrinkTemperature,
  slipTorque,
  smoothingLoss,
  torqueFromPower,
  STEEL_ELASTIC,
  type ShaftZone,
} from '../../core/engineering';

/** Fit diameter, outside diameter of the hub and its length. */
export const D = 50;
export const HUB_D = 85;
export const HUB_L = 60;
/** The oil groove in the middle of the seat takes 3 mm of the contact length. */
export const GROOVE = { w: 3, depth: 1 };
export const L_EFF = HUB_L - GROOVE.w;
export const GEOMETRY = { d: D, D: HUB_D };

/** The drive: 11 kW at 250 min⁻¹. */
export const POWER_KW = 11;
export const RPM = 250;
export const TORQUE = torqueFromPower(POWER_KW, RPM);

/** Friction in the finished fit (degreased, dry steel, DIN 7190: 0.15 … 0.2) and when pressing on with oil. */
export const MU_SLIP = 0.15;
export const MU_PRESS = 0.1;
/** Safety against slip asked at the smallest interference. */
export const S_SLIP_REQUIRED = 1.5;

/** Roughness Rz of the ground shaft and of the fine-turned bore, µm (estimated). */
export const RZ = { shaft: 4, bore: 6.3 };

/** Minimum strengths (EN 10083) for the sizes here: the gear 42CrMo4+QT, the shaft C45+QT. */
export const GEAR_STEEL = { name: '42CrMo4+QT', Re: 650, Rm: 900 };
export const SHAFT_STEEL = { name: 'C45+QT', Re: 430, Rm: 650 };
/** Form factor of the tooth root for z 60 without profile shift (estimated, ISO 6336 ranges). */
export const Y_FORM = 2.3;
/** Highest temperature the gear may be heated to (no tempering, no scale): induction heater or oven. */
export const HEAT_MAX = 250;

/** Positions along the shaft axis (local z of the shaft body = world x). */
export const Z = {
  shaftStart: -170,
  journal1: -88,
  shoulder1: -30,
  hub0: -HUB_L / 2,
  hub1: HUB_L / 2,
  shaftEnd: 31,
  bearing: -110,
  /** The axial oil bore runs from the shaft end to the radial hole in the middle of the seat. */
  oilBottom: -3,
};
export const SHOULDER_D = 58;

/** Oil duct: axial bore ø6, radial hole ø4, the end tapped G 1/8 (ø9.7) and closed by a plug 8 long. */
export const OIL = { axialD: 6, radialD: 4, portD: 9.7, portDepth: 10, plugL: 8, plugHex: 5 };

/** Spur gear m 3, z 60, b 40: rim ø150 inside, a web 14 thick with six holes ø20 on ø118. */
export const GEAR = { m: 3, z: 60, b: 40, alphaDeg: 20, d: 180, da: 186, df: 172.5, rimInnerD: 150, web: 14, holes: 6, holeD: 20, holePcd: 118 };

/** Ball bearing 6210 (ISO 15): d × D × B, 10 balls of 12.7 mm. */
export const BEARING = { d: 50, D: 90, B: 20, balls: 10, ballD: 12.7 };
/** Pedestal (cast iron): housing ø112 round the bearing, 46 along the shaft, base 180 × 14, axis 100 high. */
export const PEDESTAL = { R: 56, width: 46, baseW: 180, baseT: 14, axisH: 100 };

/** Fit zones the lab can choose, as codes: 1 = n6, 2 = p6, 3 = r6, 4 = s6, 5 = u6 (all with H7). */
export const ZONES: ShaftZone[] = ['n', 'p', 'r', 's', 'u'];

/** One configuration of the joint: the fit zone, the drive, the friction of the seat, the hub and the shocks. */
export interface FitConfig {
  zone: ShaftZone;
  power: number;
  rpm: number;
  /** Friction coefficient of the finished fit. */
  mu: number;
  /** Outside diameter of the hub. */
  hubD: number;
  /** Service factor: the torque peaks over the nominal (1 = uniform). */
  KA: number;
}

export const DEFAULT_CONFIG: FitConfig = { zone: 's', power: POWER_KW, rpm: RPM, mu: MU_SLIP, hubD: HUB_D, KA: 1 };

/** Everything the model and its tools need for one configuration. */
export function analyse(cfg: FitConfig) {
  const hole = holeLimits(7, D);
  const shaft = shaftLimits(cfg.zone, 6, D);
  const fit = fitInterference(hole, shaft);
  const loss = smoothingLoss(RZ.shaft, RZ.bore);
  const effMin = fit.min - loss;
  const effMax = fit.max - loss;
  const geometry = { d: D, D: cfg.hubD };
  const pMin = fitPressure(effMin, geometry);
  const pMax = fitPressure(effMax, geometry);
  const T = torqueFromPower(cfg.power, cfg.rpm);
  /** The torque the joint must hold: the nominal one times the service factor. */
  const Tpeak = cfg.KA * T;
  const Tslip = slipTorque(pMin, D, L_EFF, cfg.mu);
  const hub = hubStresses(pMax, D, cfg.hubD);
  const Ftooth = (2000 * T) / GEAR.d;
  const heat = shrinkTemperature(fit.max, D, STEEL_ELASTIC.alpha);
  return {
    cfg,
    hole,
    shaft,
    fit,
    loss,
    effMin,
    effMax,
    pMin,
    pMax,
    /** Pressure at the mean interference: what a fit straight out of the middle of both zones gives. */
    pMean: fitPressure((effMin + effMax) / 2, geometry),
    geometry,
    T,
    Tpeak,
    /** Force on the bore surface round the circumference, F = 2·T / d (N). */
    Ft: (2 * T * 1000) / D,
    Tslip,
    TslipMax: slipTorque(pMax, D, L_EFF, cfg.mu),
    Sslip: Tslip / Tpeak,
    holds: Tslip / Tpeak >= S_SLIP_REQUIRED,
    /** Interference (effective and measured) the torque needs with the asked safety. */
    effNeeded: interferenceForTorque(Tpeak, geometry, L_EFF, cfg.mu, S_SLIP_REQUIRED),
    measuredNeeded: interferenceForTorque(Tpeak, geometry, L_EFF, cfg.mu, S_SLIP_REQUIRED) + loss,
    hub,
    Shub: GEAR_STEEL.Re / hub.tresca,
    /** The tooth force at the pitch circle and its radial part (α 20°), N. */
    Ftooth,
    Fradial: Ftooth * Math.tan((GEAR.alphaDeg * Math.PI) / 180),
    /** Root stress of the loaded tooth at the peak torque: σF = Ft·YF / (b·m), MPa. */
    rootStress: (cfg.KA * Ftooth * Y_FORM) / (GEAR.b * GEAR.m),
    /** In a solid shaft σt = σr = −p everywhere: the equivalent stress is p. */
    Sshaft: SHAFT_STEEL.Re / pMax,
    heat,
    heatOk: heat <= HEAT_MAX,
    /** Pressed on cold instead: the force at the largest interference with oiled surfaces. */
    pressForce: axialFitForce(pMax, D, L_EFF, MU_PRESS),
    pressForceMin: axialFitForce(pMin, D, L_EFF, MU_PRESS),
    /** The axial force the finished fit holds at the smallest interference. */
    holdForce: axialFitForce(pMin, D, L_EFF, cfg.mu),
    /** Oil pressure to lift the hub off the shaft: above the largest contact pressure. */
    oilPressure: Math.ceil((1.25 * pMax) / 10) * 10,
  };
}

export type FitJoint = ReturnType<typeof analyse>;

/** The joint of the model: H7/s6. */
export const J0 = analyse(DEFAULT_CONFIG);
/** Compliance of the fit: µm of interference per MPa of pressure. */
export const UM_PER_MPA = fitCompliance(GEOMETRY) * 1000;
