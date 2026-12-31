/**
 * Hydrodynamic plain journal bearings (circular cylindrical, 360°, steady load): the Reynolds equation solved by
 * finite differences, with the film cut off where the pressure would fall below ambient (Christopherson / Reynolds
 * condition), so no chart is read off. From it the Sommerfeld number So = p̄·ψ² / (η·ω) of DIN 31652 / ISO 7902
 * (the reciprocal group 1 / (2π·S) of the Raimondi–Boyd S), the attitude angle, the friction coefficient μ / ψ, the
 * oil flows and the peak pressure for an eccentricity ratio ε and a width ratio B / D. Then: the viscosity of an
 * ISO VG oil against temperature (Ubbelohde–Walther), the heat balance of a housing cooled by the air around it,
 * and the speed at which the film becomes too thin (the onset of mixed friction).
 * Units: mm, N, MPa, Pa·s, °C, W, min⁻¹. Pure logic.
 */
import { assertInRange, assertPositive } from './units';

/** The solution of the film for one eccentricity ratio. Dimensionless; ψ = relative clearance (D − d) / D. */
export interface FilmSolution {
  /** Eccentricity ratio ε = e / (radial clearance). */
  eps: number;
  /** Width ratio B / D. */
  bd: number;
  /** Sommerfeld number So = p̄·ψ² / (η·ω). */
  So: number;
  /** Attitude angle between the load and the line of centres, degrees. */
  beta: number;
  /** Friction coefficient over the relative clearance, μ / ψ (Couette shear over the whole circumference). */
  muPsi: number;
  /** Oil drawn into the converging gap: Q = flowIn·ω·r·c·B (5 … 9 % above Raimondi–Boyd at ε 0.6 … 0.9). */
  flowIn: number;
  /** Oil leaving at the two sides, as a share of `flowIn`. */
  sideShare: number;
  /** Peak film pressure over the mean pressure p̄ = F / (B·D). */
  peakRatio: number;
  /** Angle of the peak pressure after the widest gap, degrees, in the direction of rotation. */
  peakAt: number;
  /** Angle where the film ends (the pressure falls to zero), degrees after the widest gap. */
  endAt: number;
}

const N_THETA = 96;
const N_ZETA = 10;

/**
 * Solves the Reynolds equation ∂θ(H³∂θP) + (D/B)²·∂ζ(H³∂ζP) = 6·∂θH with H = 1 + ε·cos θ (θ from the widest gap,
 * in the direction of rotation), ζ = 2z / B and P = p·ψ² / (η·ω); P = 0 at the sides and P ≥ 0 everywhere.
 * Returns the pressure field (rows of ζ = 0 … 1, columns of θ) with the integrated values.
 */
export function solveFilm(eps: number, bd: number, start?: Float64Array): FilmSolution & { field: Float64Array } {
  assertInRange('eps', eps, 0, 0.98);
  assertInRange('bd', bd, 0.2, 2);
  const nt = N_THETA;
  const nz = N_ZETA;
  const dt = (2 * Math.PI) / nt;
  const dz = 1 / nz;
  const k = 1 / (bd * bd);
  const th = (i: number): number => i * dt;
  const H = (t: number): number => 1 + eps * Math.cos(t);
  const h3w = new Float64Array(nt);
  const h3e = new Float64Array(nt);
  const h3c = new Float64Array(nt);
  const rhs = new Float64Array(nt);
  for (let i = 0; i < nt; i++) {
    h3w[i] = H(th(i) - dt / 2) ** 3;
    h3e[i] = H(th(i) + dt / 2) ** 3;
    h3c[i] = H(th(i)) ** 3;
    rhs[i] = (6 * (H(th(i) + dt / 2) - H(th(i) - dt / 2))) / dt;
  }
  // Rows j = 0 (mid-plane, symmetric) … nz (the side, P = 0).
  const P = start ? Float64Array.from(start) : new Float64Array(nt * (nz + 1));
  const at = (i: number, j: number): number => ((i + nt) % nt) + j * nt;
  const omega = 1.8;
  for (let it = 0; it < 20000; it++) {
    let change = 0;
    let size = 1e-12;
    for (let j = 0; j < nz; j++) {
      for (let i = 0; i < nt; i++) {
        const aE = h3e[i] / (dt * dt);
        const aW = h3w[i] / (dt * dt);
        const aZ = (k * h3c[i]) / (dz * dz);
        const up = P[at(i, j + 1)];
        const down = j === 0 ? up : P[at(i, j - 1)];
        const next = (aE * P[at(i + 1, j)] + aW * P[at(i - 1, j)] + aZ * (up + down) - rhs[i]) / (aE + aW + 2 * aZ);
        const id = at(i, j);
        const v = Math.max(0, P[id] + omega * (next - P[id]));
        change = Math.max(change, Math.abs(v - P[id]));
        size = Math.max(size, v);
        P[id] = v;
      }
    }
    if (change < 1e-7 * size && it > 20) break;
  }
  // Integrals over the half width (ζ 0 … 1, trapezoids) doubled for the whole bearing.
  let wx = 0;
  let wy = 0;
  let couette = 0;
  let pressureShear = 0;
  let inflow = 0;
  let side = 0;
  let peak = 0;
  let peakI = 0;
  let endI = 0;
  for (let j = 0; j <= nz; j++) {
    const wz = (j === 0 || j === nz ? 0.5 : 1) * dz * 2;
    for (let i = 0; i < nt; i++) {
      const p = P[at(i, j)];
      const t = th(i);
      wx += p * Math.cos(t) * dt * wz;
      wy += p * Math.sin(t) * dt * wz;
      const dp = (P[at(i + 1, j)] - P[at(i - 1, j)]) / (2 * dt);
      couette += (1 / H(t)) * dt * wz;
      pressureShear += (H(t) / 2) * dp * dt * wz;
      if (j === 0 && p > peak) {
        peak = p;
        peakI = i;
      }
    }
    // Into the film at the widest gap (θ = 0): H/2 − H³/12·∂θP, per unit of ζ.
    const dp0 = (P[at(1, j)] - P[at(0, j)]) / dt;
    inflow += (H(0) / 2 - (H(0) ** 3 / 12) * dp0) * wz;
  }
  for (let i = 0; i < nt; i++) {
    // Out at ζ = 1 (both sides): −H³·∂ζP, one-sided difference.
    const dpz = (P[at(i, nz)] - P[at(i, nz - 1)]) / dz;
    side += -(H(th(i)) ** 3) * dpz * dt * 2;
  }
  for (let i = peakI; i < peakI + nt; i++) {
    if (P[at(i, 0)] <= 0) {
      endI = i;
      break;
    }
  }
  const load = Math.hypot(wx, wy);
  const So = load / 4;
  // inflow is per ζ over −1…1: Q = ω·r·c·(B/2)·inflow; side (both sides): Q_s = ω·c·r³/(6B)·side.
  const flowIn = inflow / 2;
  const sideFlow = (side * bd ** -2) / 24; // in units of ω·r·c·B
  return {
    eps,
    bd,
    So,
    beta: (Math.atan2(Math.abs(wy), Math.abs(wx)) * 180) / Math.PI,
    muPsi: (couette + pressureShear) / load,
    flowIn,
    sideShare: Math.min(1, sideFlow / flowIn),
    peakRatio: peak / So,
    peakAt: (peakI * 360) / nt,
    endAt: ((endI % nt) * 360) / nt,
    field: P,
  };
}

/** The film solved at a ladder of eccentricity ratios for one width ratio (computed once, then reused). */
const TABLES = new Map<string, FilmSolution[]>();
const EPS_LADDER = [0.02, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.45, 0.5, 0.55, 0.6, 0.65, 0.7, 0.75, 0.8, 0.84, 0.88, 0.91, 0.94, 0.96, 0.975];

export function filmTable(bd: number): FilmSolution[] {
  const key = bd.toFixed(3);
  let t = TABLES.get(key);
  if (!t) {
    t = [];
    let field: Float64Array | undefined;
    for (const e of EPS_LADDER) {
      const s = solveFilm(e, bd, field);
      field = s.field;
      const { field: _f, ...rest } = s;
      t.push(rest);
    }
    TABLES.set(key, t);
  }
  return t;
}

/**
 * The operating point for a Sommerfeld number: ε, β, μ/ψ, the flows and the peak pressure, interpolated in log So
 * between the solved eccentricities. So below the ladder (a very heavy load) gives the last rung.
 */
export function filmFor(So: number, bd: number): FilmSolution {
  assertPositive('So', So);
  const t = filmTable(bd);
  if (So <= t[0].So) {
    // Light load: below ε 0.02 the journal is all but central – Petroff.
    const e = (t[0].eps * So) / t[0].So;
    return { ...t[0], eps: e, So, muPsi: Math.PI / So };
  }
  if (So >= t[t.length - 1].So) return { ...t[t.length - 1], So };
  let i = 1;
  while (t[i].So < So) i++;
  const a = t[i - 1];
  const b = t[i];
  const u = (Math.log(So) - Math.log(a.So)) / (Math.log(b.So) - Math.log(a.So));
  const mix = (x: number, y: number): number => x + (y - x) * u;
  const mixLog = (x: number, y: number): number => Math.exp(Math.log(x) + (Math.log(y) - Math.log(x)) * u);
  return {
    eps: mix(a.eps, b.eps),
    bd,
    So,
    beta: mix(a.beta, b.beta),
    muPsi: mixLog(a.muPsi, b.muPsi),
    flowIn: mix(a.flowIn, b.flowIn),
    sideShare: mix(a.sideShare, b.sideShare),
    peakRatio: mix(a.peakRatio, b.peakRatio),
    peakAt: mix(a.peakAt, b.peakAt),
    endAt: mix(a.endAt, b.endAt),
  };
}

/** Sommerfeld number So = p̄·ψ² / (η·ω): F in N, B and D in mm, ψ relative clearance, η in Pa·s, n in min⁻¹. */
export function sommerfeld(F: number, B: number, D: number, psi: number, eta: number, rpm: number): number {
  assertPositive('F', F);
  assertPositive('eta', eta);
  assertPositive('rpm', rpm);
  const p = (F / (B * D)) * 1e6;
  return (p * psi * psi) / (eta * ((2 * Math.PI * rpm) / 60));
}

/** ISO VG grade: kinematic viscosity at 40 °C (the grade) and a typical value at 100 °C for a VI of about 100. */
export const ISO_VG: Readonly<Record<number, { nu40: number; nu100: number }>> = {
  22: { nu40: 22, nu100: 4.3 },
  32: { nu40: 32, nu100: 5.4 },
  46: { nu40: 46, nu100: 6.8 },
  68: { nu40: 68, nu100: 8.7 },
  100: { nu40: 100, nu100: 11.3 },
};

/** Kinematic viscosity (mm²/s) of an ISO VG oil at T °C, by Ubbelohde–Walther: lg lg(ν + 0.7) = A − B·lg T(K). */
export function oilViscosityNu(vg: number, T: number): number {
  const g = ISO_VG[vg];
  if (!g) throw new Error(`No ISO VG ${vg}`);
  assertInRange('T', T, -20, 200);
  const W = (nu: number): number => Math.log10(Math.log10(nu + 0.7));
  const x1 = Math.log10(313.15);
  const x2 = Math.log10(373.15);
  const Bw = (W(g.nu40) - W(g.nu100)) / (x2 - x1);
  const Aw = W(g.nu40) + Bw * x1;
  return 10 ** (10 ** (Aw - Bw * Math.log10(T + 273.15))) - 0.7;
}

/** Oil density, kg/m³, from 870 at 15 °C (a typical mineral oil) falling 0.065 % per kelvin. */
export const oilDensity = (T: number): number => 870 * (1 - 0.00065 * (T - 15));

/** Dynamic viscosity η (Pa·s) of an ISO VG oil at T °C. */
export const oilViscosity = (vg: number, T: number): number => oilViscosityNu(vg, T) * 1e-6 * oilDensity(T);

/** Specific heat of a mineral oil, J/(kg·K) (typical). */
export const OIL_CP = 1900;

/** The state of a bearing at one oil temperature. */
export interface BearingPoint {
  T: number;
  eta: number;
  So: number;
  film: FilmSolution;
  /** Minimum film thickness, µm. */
  h0: number;
  /** Friction coefficient. */
  mu: number;
  /** Friction power, W. */
  Pf: number;
  /** Oil the journal drags through the gap, l/min. */
  Q: number;
}

/** The film at one temperature: F N, B and D mm, ψ, ISO VG grade, n min⁻¹. */
export function bearingAt(F: number, B: number, D: number, psi: number, vg: number, rpm: number, T: number): BearingPoint {
  const eta = oilViscosity(vg, T);
  const So = sommerfeld(F, B, D, psi, eta, rpm);
  const film = filmFor(So, B / D);
  const c = (psi * D) / 2;
  const v = (Math.PI * D * rpm) / 60000;
  const mu = film.muPsi * psi;
  const omega = (2 * Math.PI * rpm) / 60;
  return {
    T,
    eta,
    So,
    film,
    h0: c * (1 - film.eps) * 1000,
    mu,
    Pf: mu * F * v,
    Q: film.flowIn * omega * (D / 2) * c * B * 1e-9 * 60000,
  };
}

/**
 * The temperature at which the friction heat leaves through the housing: P_f(T) = α·A·(T − T_amb). Bisection on T;
 * the friction falls as the oil warms and the heat given off grows. A in m², α in W/(m²·K).
 */
export function heatBalance(
  F: number,
  B: number,
  D: number,
  psi: number,
  vg: number,
  rpm: number,
  o: { area: number; alpha: number; ambient: number },
): BearingPoint & { iterations: number } {
  assertPositive('area', o.area);
  let lo = o.ambient + 0.01;
  let hi = 199;
  let it = 0;
  for (; it < 60 && hi - lo > 0.01; it++) {
    const mid = (lo + hi) / 2;
    const p = bearingAt(F, B, D, psi, vg, rpm, mid);
    if (p.Pf > o.alpha * o.area * (mid - o.ambient)) lo = mid;
    else hi = mid;
  }
  return { ...bearingAt(F, B, D, psi, vg, rpm, (lo + hi) / 2), iterations: it };
}

/** Heat-giving surface of a plummer block, m² (DIN 31652-1 estimate): A = π·H·(B_H + H/2), H and B_H in mm. */
export const housingArea = (height: number, width: number): number => (Math.PI * height * (width + height / 2)) / 1e6;

/** The speed (min⁻¹) below which the film is thinner than h_lim at temperature T: the onset of mixed friction. */
export function transitionSpeed(F: number, B: number, D: number, psi: number, vg: number, T: number, hLim: number): number {
  let lo = 0.1;
  let hi = 20000;
  for (let i = 0; i < 60; i++) {
    const mid = Math.sqrt(lo * hi);
    if (bearingAt(F, B, D, psi, vg, mid, T).h0 < hLim) lo = mid;
    else hi = mid;
  }
  return Math.sqrt(lo * hi);
}

/** Petroff: the friction coefficient of a centred journal, μ = π·ψ / So. */
export const petroffMu = (So: number, psi: number): number => (Math.PI * psi) / So;
