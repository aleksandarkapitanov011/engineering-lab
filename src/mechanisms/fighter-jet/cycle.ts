/**
 * The gas cycle of the jet's engine, station by station: a two-spool turbofan with a small bypass, mixed exhaust and
 * afterburner. It is a representative engine of its class, not a particular one.
 *
 * Published for the class (docs/fighter-jet.md lists the sources): air 75.5 kg/s, bypass ratio 0.49, overall pressure
 * ratio 21, gas before the turbine 1680 K, thrust 50 kN dry and 81 kN with the afterburner. Assumed: the efficiencies,
 * the pressure losses, the split of the pressure ratio between the two compressors' speeds, the air left for cooling
 * and the temperature in the afterburner. Everything else is calculated.
 *
 * Stations: 2 fan inlet, 13 after the fan (21 into the core, 16 bypass at the mixer), 3 after the compressor, 4 after
 * the combustion chamber, 45 between the turbines, 5 after them, 6 mixed, 7 after the afterburner, 8 nozzle throat.
 * Stagnation temperatures in K, pressures in Pa, flows in kg/s. Standing still at sea level, standard day.
 */

const T0 = 288.15;
const P0 = 101325;
export const R_GAS = 287;
/** Cold air and hot gas: heat capacity (J/kgK) and ratio of the heat capacities. */
export const COLD = { cp: 1005, k: 1.4 };
export const HOT = { cp: 1148, k: 1.333 };
/** Mean heat capacity over the heating in the combustion chamber and in the afterburner, J/kgK. */
const CP_BURN = 1190;
const CP_REHEAT = 1250;
/** Heat of combustion of kerosene, J/kg. */
const FUEL = 43.1e6;

/** Design point: full thrust without the afterburner. */
export const DESIGN = { air: 75.5, bypass: 0.49, opr: 21, t4: 1680 };
/** The assumptions: polytropic efficiencies, shaft and burning efficiency, pressure ratios of ducts and chambers. */
const ETA = { fan: 0.85, compressor: 0.87, hpt: 0.86, lpt: 0.87, shaft: 0.99, burner: 0.99, reheat: 0.92 };
/** Part of the ideal speed the jet reaches in the nozzle. */
const JET = 0.97;
const LOSS = { intake: 0.97, burner: 0.95, bypass: 0.96, mixer: 0.97, nozzle: 0.98, reheat: 0.95 };
/** Part of the core's air that cools the turbine: it does no work in the high-pressure turbine. */
const COOLING = 0.13;
/** Gas after the afterburner, K. */
const T7_REHEAT = 2050;

/** Speeds at full thrust, min⁻¹: from the tip speeds of such compressors (assumed). */
export const N1_MAX = 11200;
export const N2_MAX = 15500;
/** Idle, part of the high-pressure spool's full speed; below it the engine does not yet run by itself. */
export const IDLE = 0.7;

export interface Station {
  t: number;
  p: number;
  /** Mass flow through it. */
  m: number;
}
export type StationId = '2' | '13' | '16' | '3' | '4' | '45' | '5' | '6' | '7';
export interface Cycle {
  st: Record<StationId, Station>;
  bypass: number;
  opr: number;
  fpr: number;
  /** Speed of the low- and the high-pressure spool, min⁻¹. */
  n1: number;
  n2: number;
  /** Fuel burnt, kg/s; thrust, N; nozzle throat, m²; speed of the jet, m/s. */
  fuel: number;
  thrust: number;
  throat: number;
  jet: number;
  /** Power the fan (low) and the compressor (high) take, W; their turbines give 1% more, lost in the bearings. */
  power: { low: number; high: number };
}

const poly = (g: { k: number }, eta: number, compress: boolean): number => (compress ? (g.k - 1) / (g.k * eta) : ((g.k - 1) * eta) / g.k);
/** Mass flow parameter m·√T / (A·p) at Mach number M. */
export const flowParameter = (g: { k: number }, mach: number): number =>
  Math.sqrt(g.k / R_GAS) * mach * (1 + ((g.k - 1) / 2) * mach * mach) ** (-(g.k + 1) / (2 * (g.k - 1)));

/** Mach number (below 1) of the flow at a station through an area A (m²). */
export function machAt(s: Station, area: number, g: { k: number }): number {
  const want = (s.m * Math.sqrt(s.t)) / (area * s.p);
  if (want >= flowParameter(g, 1)) return 1;
  let [lo, hi] = [0, 1];
  for (let i = 0; i < 50; i++) {
    const mid = (lo + hi) / 2;
    if (flowParameter(g, mid) < want) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/** Throat and thrust of a nozzle fed with the gas `s`; the diverging part expands it to the air's pressure. */
function nozzle(s: Station): { throat: number; jet: number; thrust: number } {
  const p = s.p * LOSS.nozzle;
  if (!(p > P0)) return { throat: Infinity, jet: 0, thrust: 0 };
  const jet = JET * Math.sqrt(2 * HOT.cp * s.t * Math.max(0, 1 - (P0 / p) ** ((HOT.k - 1) / HOT.k)));
  const critical = ((HOT.k + 1) / 2) ** (HOT.k / (HOT.k - 1));
  // Not choked yet: the throat's Mach number is what the pressure ratio gives.
  const mach = p / P0 >= critical ? 1 : Math.sqrt((2 / (HOT.k - 1)) * ((p / P0) ** ((HOT.k - 1) / HOT.k) - 1));
  return { throat: (s.m * Math.sqrt(s.t)) / (p * flowParameter(HOT, mach)), jet, thrust: s.m * jet };
}

/** Fuel per kilogram of air that heats it from t3 to t4. */
const fuelRatio = (t3: number, t4: number): number => (CP_BURN * (t4 - t3)) / (ETA.burner * FUEL - CP_BURN * (t4 - t3));

/** From the fan to the mixer. `t45` and the core's flow come from the design or from the matching below. */
function gas(air: number, bypass: number, fpr: number, t3: number, t4: number, t45: number): Omit<Cycle, 'n1' | 'n2' | 'throat' | 'jet' | 'thrust'> {
  const core = air / (1 + bypass);
  const s2 = { t: T0, p: P0 * LOSS.intake, m: air };
  const t13 = T0 * fpr ** poly(COLD, ETA.fan, true);
  const s13 = { t: t13, p: s2.p * fpr, m: air };
  const s16 = { t: t13, p: s13.p * LOSS.bypass, m: core * bypass };
  const hpr = (t3 / t13) ** (1 / poly(COLD, ETA.compressor, true));
  const s3 = { t: t3, p: s13.p * hpr, m: core };
  // The chamber burns the air left after the cooling.
  const burnt = core * (1 - COOLING);
  const fuel = burnt * fuelRatio(t3, t4);
  const s4 = { t: t4, p: s3.p * LOSS.burner, m: burnt + fuel };
  const p45 = s4.p * (t45 / t4) ** (1 / poly(HOT, ETA.hpt, false));
  // The cooling air joins between the turbines.
  const m45 = core + fuel;
  const cooled = (s4.m * HOT.cp * t45 + core * COOLING * COLD.cp * t3) / (m45 * HOT.cp);
  const low = air * COLD.cp * (t13 - T0);
  const t5 = cooled - low / (ETA.shaft * m45 * HOT.cp);
  const s5 = { t: t5, p: p45 * (t5 / cooled) ** (1 / poly(HOT, ETA.lpt, false)), m: m45 };
  const m6 = m45 + s16.m;
  const s6 = { t: (m45 * HOT.cp * t5 + s16.m * COLD.cp * t13) / (m6 * HOT.cp), p: ((m45 * s5.p + s16.m * s16.p) / m6) * LOSS.mixer, m: m6 };
  return {
    st: { '2': s2, '13': s13, '16': s16, '3': s3, '4': s4, '45': { t: cooled, p: p45, m: m45 }, '5': s5, '6': s6, '7': s6 },
    bypass,
    fpr,
    opr: s3.p / s2.p,
    fuel,
    power: { low, high: core * COLD.cp * (t3 - t13) },
  };
}

/** Temperature after the high-pressure turbine that drives the compressor from t13 to t3. */
function t45For(t13: number, t3: number, t4: number): number {
  return t4 - (COLD.cp * (t3 - t13)) / (ETA.shaft * HOT.cp * (1 - COOLING) * (1 + fuelRatio(t3, t4)));
}

function bisect(f: (x: number) => number, lo: number, hi: number): number {
  let flo = f(lo);
  for (let i = 0; i < 34; i++) {
    const mid = (lo + hi) / 2;
    const v = f(mid);
    if (Number.isNaN(v)) throw new Error('cycle: no solution');
    if (v > 0 === flo > 0) [lo, flo] = [mid, v];
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/** Design point: the fan's pressure ratio is the one that brings both streams to the mixer at equal pressure. */
const design = (() => {
  const at = (fpr: number) => {
    const t13 = T0 * fpr ** poly(COLD, ETA.fan, true);
    const t3 = t13 * (DESIGN.opr / fpr) ** poly(COLD, ETA.compressor, true);
    return { t13, t3, c: gas(DESIGN.air, DESIGN.bypass, fpr, t3, DESIGN.t4, t45For(t13, t3, DESIGN.t4)) };
  };
  const fpr = bisect((x) => at(x).c.st['5'].p - at(x).c.st['16'].p, 1.8, 4.5);
  const { c, t13, t3 } = at(fpr);
  const n = nozzle(c.st['7']);
  return {
    ...c,
    ...n,
    t13,
    t3,
    /** What stays the same at part thrust: the choked turbine inlets, the nozzle, the work per speed². */
    tau: 1 - t45For(t13, t3, DESIGN.t4) / DESIGN.t4,
    hpFlow: (c.st['4'].m * Math.sqrt(DESIGN.t4)) / c.st['4'].p,
    workHigh: (t3 - t13) / N2_MAX ** 2,
    workLow: (t13 - T0) / N1_MAX ** 2,
  };
})();

/**
 * The engine at part of its thrust, given by the gas temperature before the turbine. The inlets of the turbine stay
 * choked, so the high-pressure turbine keeps its temperature ratio and the flow through it follows p₄/√T₄; the work of
 * each compressor grows with the square of its speed; the two streams meet at equal pressure; the throat stays as it is.
 */
function matched(t4: number): Cycle {
  const t45 = t4 * (1 - design.tau);
  const at = (fpr: number): Omit<Cycle, 'n1' | 'n2' | 'throat' | 'jet' | 'thrust'> | null => {
    const t13 = T0 * fpr ** poly(COLD, ETA.fan, true);
    const t3 = bisect((x) => t45For(t13, x, t4) - t45, t13, t13 + 700);
    const p4 = P0 * LOSS.intake * fpr * (t3 / t13) ** (1 / poly(COLD, ETA.compressor, true)) * LOSS.burner;
    const burnt = (design.hpFlow * p4) / Math.sqrt(t4);
    const core = burnt / ((1 - COOLING) * (1 + fuelRatio(t3, t4)));
    // More bypass air takes more work from the low-pressure turbine: its pressure falls to that of the bypass.
    const gap = (b: number): number => {
      const c = gas(core * (1 + b), b, fpr, t3, t4, t45);
      return (c.st['5'].t > 0 ? c.st['5'].p : 0) - c.st['16'].p;
    };
    if (gap(0) < 0) return null; // the low-pressure turbine cannot drive such a fan
    const b = bisect(gap, 0, 6);
    return gas(core * (1 + b), b, fpr, t3, t4, t45);
  };
  const wide = (x: number): number => {
    const c = at(x);
    return c ? Math.min(9, nozzle(c.st['7']).throat) - design.throat : -1;
  };
  const c = at(bisect(wide, 1.05, design.fpr * 1.1))!;
  return { ...c, ...nozzle(c.st['7']), n1: Math.sqrt((c.st['13'].t - T0) / design.workLow), n2: Math.sqrt((c.st['3'].t - c.st['13'].t) / design.workHigh) };
}

/** Full thrust without the afterburner. */
export const DRY: Cycle = { ...design, n1: N1_MAX, n2: N2_MAX };

/** With the afterburner: more fuel burns in the oxygen left, and the throat opens so that the turbines notice nothing. */
export const REHEAT: Cycle = (() => {
  const s6 = DRY.st['6'];
  const more = (s6.m * CP_REHEAT * (T7_REHEAT - s6.t)) / (ETA.reheat * FUEL - CP_REHEAT * (T7_REHEAT - s6.t));
  const s7 = { t: T7_REHEAT, p: s6.p * LOSS.reheat, m: s6.m + more };
  return { ...DRY, st: { ...DRY.st, '7': s7 }, fuel: DRY.fuel + more, ...nozzle(s7) };
})();

type Tree<T> = { [K in keyof T]: T[K] extends number ? number : Tree<T[K]> };
function between<T extends object>(a: T, b: T, f: number): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(a)) {
    const w = (b as Record<string, unknown>)[k];
    out[k] = typeof v === 'number' ? v + ((w as number) - v) * f : between(v as object, w as object, f);
  }
  return out as Tree<T> as T;
}

/** The running line, worked out once in even steps of the gas temperature: from idle or a little below to full. */
let line: Cycle[] | null = null;
function runningLine(): Cycle[] {
  const out: Cycle[] = [DRY];
  for (let t4 = DESIGN.t4 - 40; out[0].n2 > IDLE * N2_MAX; t4 -= 40) out.unshift(matched(t4));
  return out;
}

/** The engine with its high-pressure spool at `n2` min⁻¹; null below idle, where only the starter turns it. */
export function engineAt(n2: number): Cycle | null {
  if (n2 < IDLE * N2_MAX - 1) return null;
  if (n2 >= N2_MAX) return DRY;
  line ??= runningLine();
  const i = line.findIndex((c) => c.n2 >= n2);
  if (i <= 0) return line[0];
  return between(line[i - 1], line[i], (n2 - line[i - 1].n2) / (line[i].n2 - line[i - 1].n2));
}

/** Fuel for the thrust, kg/(kN·h). */
export const consumption = (c: Cycle): number => (c.fuel * 3600) / (c.thrust / 1000);
