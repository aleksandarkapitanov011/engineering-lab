/**
 * Turbochargers: the work a compressor wheel puts into the air, the work a turbine wheel takes out of the exhaust
 * gas, and the point where the two and a four-stroke engine settle. Pure functions; bar (absolute unless called
 * boost), kelvin, kg/s, kW, m/s. Constant specific heats and constant efficiencies: a teaching model, not a map.
 */
import { assertInRange, assertNonNegative, assertPositive } from './units';

/** Air: specific heat J/(kg·K), (γ − 1)/γ for γ = 1.4, gas constant J/(kg·K). */
export const AIR = { cp: 1005, kappa: 0.4 / 1.4, R: 287 };
/** Exhaust gas at about 900 °C: γ = 1.33. */
export const EXHAUST = { cp: 1150, kappa: 0.33 / 1.33, R: 287, gamma: 1.33 };

/** Speed of the rim of a wheel, m/s: diameter in mm. */
export function tipSpeed(d: number, rpm: number): number {
  assertPositive('d', d);
  assertNonNegative('rpm', rpm);
  return (Math.PI * d * rpm) / 60000;
}

/** Air temperature behind a real compressor, K: the perfect rise divided by the efficiency. */
export function compressorOutletK(inletK: number, pressureRatio: number, eta: number): number {
  assertPositive('inletK', inletK);
  assertInRange('pressureRatio', pressureRatio, 1, 10);
  assertInRange('eta', eta, 0.05, 1);
  return inletK * (1 + (pressureRatio ** AIR.kappa - 1) / eta);
}

/** Power the compressor wheel needs, kW. */
export function compressorPowerKw(kgS: number, inletK: number, pressureRatio: number, eta: number): number {
  assertNonNegative('kgS', kgS);
  return (kgS * AIR.cp * (compressorOutletK(inletK, pressureRatio, eta) - inletK)) / 1000;
}

/**
 * Pressure ratio of a radial compressor wheel from its tip speed: each kilogram gets ψ·U² of work (ψ: the work
 * coefficient, about 0.6–0.75 for blades leaning back), and the share `eta` of it raises the pressure.
 */
export function wheelPressureRatio(U: number, psi: number, eta: number, inletK: number): number {
  assertNonNegative('U', U);
  assertInRange('psi', psi, 0.1, 1);
  assertInRange('eta', eta, 0.05, 1);
  assertPositive('inletK', inletK);
  return (1 + (eta * psi * U * U) / (AIR.cp * inletK)) ** (1 / AIR.kappa);
}

/** The tip speed a radial compressor wheel needs for a pressure ratio, m/s: the inverse of `wheelPressureRatio`. */
export function wheelTipSpeed(pressureRatio: number, psi: number, eta: number, inletK: number): number {
  assertInRange('psi', psi, 0.1, 1);
  return Math.sqrt((AIR.cp * (compressorOutletK(inletK, pressureRatio, eta) - inletK)) / psi);
}

/** Gas temperature behind a turbine, K: `expansion` is the pressure before it over the pressure behind it. */
export function turbineOutletK(inletK: number, expansion: number, eta: number): number {
  assertPositive('inletK', inletK);
  assertInRange('expansion', expansion, 1, 20);
  assertInRange('eta', eta, 0.05, 1);
  return inletK * (1 - eta * (1 - expansion ** -EXHAUST.kappa));
}

/** Power a turbine takes out of the gas, kW. */
export function turbinePowerKw(kgS: number, inletK: number, expansion: number, eta: number): number {
  assertNonNegative('kgS', kgS);
  return (kgS * EXHAUST.cp * (inletK - turbineOutletK(inletK, expansion, eta))) / 1000;
}

/** Gas through a throat of `area` mm², kg/s, from `p0` to `p1` bar (absolute); above the critical ratio it is choked. */
export function nozzleFlowKgS(area: number, p0: number, inletK: number, p1: number): number {
  assertPositive('area', area);
  assertPositive('p0', p0);
  assertPositive('inletK', inletK);
  assertPositive('p1', p1);
  if (p1 >= p0) return 0;
  const g = EXHAUST.gamma;
  const r = Math.max(p1 / p0, (2 / (g + 1)) ** (g / (g - 1)));
  const flow = Math.sqrt(((2 * g) / (g - 1)) * (r ** (2 / g) - r ** ((g + 1) / g)));
  return (area * 1e-6 * p0 * 1e5 * flow) / Math.sqrt(EXHAUST.R * inletK);
}

/** The pressure that builds up before a throat so that `kgS` of gas gets through, bar (absolute). */
export function pressureBeforeNozzle(area: number, kgS: number, inletK: number, p1: number): number {
  assertNonNegative('kgS', kgS);
  let lo = p1;
  let hi = 20 * p1;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (nozzleFlowKgS(area, mid, inletK, p1) < kgS) lo = mid;
    else hi = mid;
  }
  return hi;
}

export interface TurboInput {
  /** Four-stroke engine: swept volume in litres, speed, volumetric efficiency. */
  engineL: number;
  engineRpm: number;
  etaEngine: number;
  /** Air before the compressor. */
  inletK: number;
  inletBar: number;
  /** Compressor: wheel diameter (mm), efficiency and work coefficient. */
  d2: number;
  etaC: number;
  psi: number;
  /** Intercooler: the share of the heating by the compressor that it takes away. */
  cooler: number;
  /** Turbine: effective throat (mm²), efficiency; gas before it (K) and pressure behind it (bar). */
  throat: number;
  etaT: number;
  gasK: number;
  backBar: number;
  /** Kilograms of air burned with one kilogram of fuel. */
  airFuel: number;
  /** What the bearings let through of the turbine's power. */
  etaMech: number;
  /** Boost at which the wastegate opens, bar. */
  gateBar: number;
}

export interface TurboPoint {
  /** Absolute pressure behind the compressor over the pressure before it, and the boost in bar. */
  pressureRatio: number;
  boostBar: number;
  /** Speed of the shaft and of the compressor's rim. */
  rpm: number;
  tip: number;
  airKgS: number;
  gasKgS: number;
  /** Air behind the compressor and in the engine's manifold, K. */
  outletK: number;
  manifoldK: number;
  /** Compressor's power, kW. */
  powerKw: number;
  /** Gas pressure before the turbine (absolute, bar) and the temperature behind the wheel. */
  gasBar: number;
  gasOutK: number;
  /** Share of the gas that goes past the wheel through the wastegate. */
  bypass: number;
  /** Air the engine gets against the same engine without a turbocharger. */
  airGain: number;
}

/** Air a four-stroke engine takes from a manifold, kg/s. */
export function engineAirKgS(litres: number, rpm: number, etaV: number, bar: number, kelvin: number): number {
  for (const [k, v] of Object.entries({ litres, rpm, etaV, bar, kelvin })) assertPositive(k, v);
  return ((litres / 2000) * (rpm / 60) * etaV * bar * 1e5) / (AIR.R * kelvin);
}

/**
 * Where a turbocharger and its engine settle. More boost means more air, so more exhaust gas and more turbine power:
 * the boost climbs until the turbine has no power left over. When it gets to `gateBar` first, the wastegate lets
 * just so much gas past the wheel that the boost stays there.
 */
export function matchTurbo(q: TurboInput): TurboPoint {
  assertPositive('gateBar', q.gateBar);
  assertInRange('cooler', q.cooler, 0, 1);
  const state = (pr: number, share: number) => {
    const outletK = compressorOutletK(q.inletK, pr, q.etaC);
    const manifoldK = outletK - q.cooler * (outletK - q.inletK);
    const airKgS = engineAirKgS(q.engineL, q.engineRpm, q.etaEngine, pr * q.inletBar, manifoldK);
    const gasKgS = airKgS * (1 + 1 / q.airFuel);
    const gasBar = pressureBeforeNozzle(q.throat, share * gasKgS, q.gasK, q.backBar);
    const need = compressorPowerKw(airKgS, q.inletK, pr, q.etaC);
    const have = q.etaMech * turbinePowerKw(share * gasKgS, q.gasK, gasBar / q.backBar, q.etaT);
    return { outletK, manifoldK, airKgS, gasKgS, gasBar, need, spare: have - need };
  };
  const top = 1 + q.gateBar / q.inletBar;
  // The first pressure at which the turbine has nothing left over.
  let pr = top;
  let lo = 1;
  const steps = 200;
  for (let i = 1; i <= steps; i++) {
    const p = 1 + ((top - 1) * i) / steps;
    if (state(p, 1).spare < 0) {
      let hi = p;
      for (let k = 0; k < 50; k++) {
        const mid = (lo + hi) / 2;
        if (state(mid, 1).spare < 0) hi = mid;
        else lo = mid;
      }
      pr = lo;
      break;
    }
    lo = p;
  }
  let share = 1;
  if (pr === top) {
    let [a, b] = [0, 1];
    for (let k = 0; k < 50; k++) {
      const mid = (a + b) / 2;
      if (state(pr, mid).spare < 0) a = mid;
      else b = mid;
    }
    share = b;
  }
  const s = state(pr, share);
  const tip = wheelTipSpeed(pr, q.psi, q.etaC, q.inletK);
  const alone = engineAirKgS(q.engineL, q.engineRpm, q.etaEngine, q.inletBar, q.inletK);
  return {
    pressureRatio: pr, boostBar: (pr - 1) * q.inletBar, rpm: (tip * 60000) / (Math.PI * q.d2), tip,
    airKgS: s.airKgS, gasKgS: s.gasKgS, outletK: s.outletK, manifoldK: s.manifoldK, powerKw: s.need,
    gasBar: s.gasBar, gasOutK: turbineOutletK(q.gasK, s.gasBar / q.backBar, q.etaT), bypass: 1 - share, airGain: s.airKgS / alone,
  };
}
