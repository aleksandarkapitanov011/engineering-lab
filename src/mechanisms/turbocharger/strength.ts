/**
 * What the speed does to the two wheels and what the nut and the torque do to the shaft – shared by the stress view and
 * by the mounting, overload and fatigue studies.
 *
 * A wheel is worked out slice by slice along the shaft: every slice of the hub is a disc of its own radius, pulled
 * outwards by itself and by the blades that stand on it. In truth the slices help each other, so the picture is
 * smoothed along the shaft and its peak set to the share of a flat disc that the Forces tool uses (`wheelStress`).
 */
import { tighteningStresses, threadDiameters, engineAirKgS, torqueFromPower } from '../../core/engineering';
import { averageHoopStress, spinLoad, spinningDisc } from '../../core/engineering/discs';
import { boostAt, CWHEEL, DEFAULT_CONFIG, heatingAt, INLET, SHAFT, THRUST, turboInput, TWHEEL, type Config } from './params';

/** Density kg/m³, Poisson's ratio, yield and tensile strength at the working temperature, MPa: usual values. */
export const ALU = { rho: 2700, nu: 0.33, Re: 330, Rm: 400 }; // milled wrought alloy at 120 °C
export const NICKEL = { rho: 7900, nu: 0.3, Re: 700, Rm: 850 }; // cast nickel alloy at 750 °C
/** Quenched and tempered steel of the shaft and the nut. */
export const STEEL = { Re: 750, Rm: 950 };
/** What the checks allow: the yield of the hot wheel halved (it also creeps), that of the aluminium wheel with 1.5. */
export const ALLOW = { compressor: ALU.Re / 1.5, turbine: NICKEL.Re / 2 };
/** A ductile wheel bursts when its average hoop stress comes to this share of the tensile strength (assumed). */
export const BURST = 0.85;

type Wheel = { r2: number; z2: number; r1: number; z1: number; back: number; hub: number; blade: number; nose: number };
interface Spec { w: Wheel; mat: { rho: number; nu: number; Re: number; Rm: number }; bore: number; count: number; split: number; tail: { z: number; r: number } }
/** `tail`: the slim end of the hub behind the disc, up to z. */
export const COLD: Spec = { w: CWHEEL, mat: ALU, bore: CWHEEL.bore, count: CWHEEL.main, split: CWHEEL.split, tail: { z: THRUST.front, r: 7.4 } };
export const HOT: Spec = { w: TWHEEL, mat: NICKEL, bore: 0, count: TWHEEL.main, split: 0, tail: { z: SHAFT.seal0, r: SHAFT.sealD / 2 } };

/** Where z lies between the rim's end (0) and the axial end (1) of an outline, as 1 − cos of its ellipse. */
const along = (z: number, z0: number, z1: number): number => Math.min(1, Math.max(0, (z - z0) / (z1 - z0)));
const ellipse = (u: number): number => 1 - Math.sqrt(Math.max(0, 1 - (1 - u) ** 2));
/** Radius of the solid hub at z, 0 beyond its ends. */
export function hubRadius(s: Spec, z: number): number {
  const { w, tail } = s;
  const dir = Math.sign(w.z1 - w.back); // towards the nose
  if (dir * (z - tail.z) < 0 || dir * (z - w.nose) > 0) return 0;
  const discBack = w.back - dir * 2; // the flat back of the disc
  if (dir * (z - discBack) < 0) return tail.r;
  return w.hub + (w.r2 - w.hub) * ellipse(along(z, w.back, w.z1));
}
/** Radius of the blades' edge at z; 0 where there are no blades. */
export function edgeRadius(s: Spec, z: number): number {
  const { w } = s;
  const dir = Math.sign(w.z1 - w.back);
  if (dir * (z - w.back) < 0 || dir * (z - w.z1) > 0) return 0;
  return w.r1 + (w.r2 - w.r1) * ellipse(along(z, w.z2, w.z1));
}
/** Thickness of a blade at the share u of its height (as wheels.ts draws it), mm. */
const thick = (w: Wheel, u: number): number => w.blade * (1.5 - 0.8 * u);
/** ∫ t·r·dr of one blade from the share u of its height to its edge, mm³ per mm of length. */
function bladePull(s: Spec, z: number, u: number): number {
  const [a, e] = [hubRadius(s, z), edgeRadius(s, z)];
  const H = e - a;
  if (H <= 0) return 0;
  const F = (x: number): number => 1.5 * a * x + ((1.5 * H - 0.8 * a) * x * x) / 2 - (0.8 * H * x ** 3) / 3;
  return s.w.blade * H * (F(1) - F(u));
}
/** Short blades stand only on the part of the hub near the rim. */
const bladesAt = (s: Spec, z: number): number => s.count + (Math.abs(z - s.w.z1) > 0.32 * Math.abs(s.w.z1 - s.w.back) ? s.split : 0);
/** Tension of a blade at the share u of its height, MPa, for ρ·ω² = `q`. */
const bladeTension = (s: Spec, q: number, z: number, u: number): number => (q * bladePull(s, z, u)) / thick(s.w, u);

/** Hoop stress at the bore (or at the middle) of each slice for ρ·ω² = 1, smoothed along the shaft; peak 1. */
function profileOf(s: Spec): (z: number) => number {
  const n = 160;
  const [za, zb] = [Math.min(s.tail.z, s.w.nose), Math.max(s.tail.z, s.w.nose)];
  const step = (zb - za) / n;
  const raw = Array.from({ length: n + 1 }, (_, i) => {
    const z = za + Math.min(Math.max(i, 0.01), n - 0.01) * step;
    const b = hubRadius(s, z);
    const a = s.bore;
    const p = (bladesAt(s, z) * bladePull(s, z, 0)) / (2 * Math.PI * b);
    const { nu } = s.mat;
    return a > 0 ? ((3 + nu) / 4) * b * b + ((1 - nu) / 4) * a * a + (2 * p * b * b) / (b * b - a * a) : ((3 + nu) / 8) * b * b + p;
  });
  const width = 5 / step;
  const smooth = raw.map((_, i) => {
    let [v, k] = [0, 0];
    raw.forEach((x, j) => {
      const g = Math.exp(-(((i - j) / width) ** 2));
      v += g * x;
      k += g;
    });
    return v / k;
  });
  const top = Math.max(...smooth);
  return (z) => {
    const x = Math.min(n, Math.max(0, (z - za) / step));
    const i = Math.min(n - 1, Math.floor(x));
    return (smooth[i] + (smooth[i + 1] - smooth[i]) * (x - i)) / top;
  };
}
const profiles = new Map<Spec, (z: number) => number>();
export const profile = (s: Spec, z: number): number => {
  if (!profiles.has(s)) profiles.set(s, profileOf(s));
  return profiles.get(s)!(z);
};

/** Share of a flat disc's stress that a wheel tapered to its rim has: assumed, as in `wheelStress`. */
const WHEEL_SHARE = 0.6;
/** Highest stress of a wheel at a speed, MPa: at the bore of the compressor wheel, in the middle of the turbine wheel, where a disc without a bore has half of it. */
export const peakStress = (s: Spec, rpm: number): number => WHEEL_SHARE * (s.bore > 0 ? 0.825 : 0.4125) * spinLoad(s.mat.rho, rpm) * s.w.r2 ** 2;
/** Highest tension at the foot of a blade, MPa. */
export function bladeRoot(s: Spec, rpm: number): number {
  const q = spinLoad(s.mat.rho, rpm);
  return Math.max(...Array.from({ length: 80 }, (_, i) => bladeTension(s, q, s.w.back + ((i + 0.5) / 80) * (s.w.z1 - s.w.back), 0)));
}
/** Stress in a wheel at radius r and height z (world), MPa. */
export function wheelField(s: Spec, rpm: number): (r: number, z: number) => number {
  const peak = peakStress(s, rpm);
  const q = spinLoad(s.mat.rho, rpm);
  return (r, z) => {
    const b = hubRadius(s, z);
    if (r > b + 0.05 && b > 0) {
      const e = edgeRadius(s, z);
      return e > b ? bladeTension(s, q, z, Math.min(1, (r - b) / (e - b))) : 0;
    }
    if (b === 0) return 0.15 * peak * profile(s, s.w.nose); // the hexagon for the balancing machine, past the nose
    const R = Math.max(b, s.bore + 0.1);
    const x = Math.min(R, Math.max(s.bore, r));
    const at = (v: number): number => spinningDisc(s.mat.rho, rpm, s.bore, R, v, s.mat.nu).hoop;
    return (peak * profile(s, z) * at(x)) / at(s.bore);
  };
}
/** Speed at which a wheel bursts, min⁻¹: its average hoop stress, the blades hanging on it, comes to BURST·Rm. */
export function burstSpeed(s: Spec, Rm = s.mat.Rm): number {
  const dir = Math.sign(s.w.z1 - s.w.back);
  const avg = averageHoopStress(s.mat.rho, 1e5, s.tail.z, s.w.nose, () => s.bore, (z) => hubRadius(s, z) || s.w.hub, (z) => (dir * (z - s.w.back) < 0 ? 0 : (bladesAt(s, z) * bladePull(s, z, 0)) / (2 * Math.PI)));
  return 1e5 * Math.sqrt((BURST * Rm) / avg);
}

// ------------------------------------------------------------------ The nut and the shaft

export const THREAD = { d: SHAFT.neck, P: 0.5 };
/** Friction of the clamped faces, dry (assumed), and of the oiled thread; torque of the nut (N·m). */
export const MU = { faces: 0.12, thread: 0.12 };
export const NUT = { T: 5, K: 0.2, rFace: (5.4 + SHAFT.neck / 2) / 2 };
/** The torque goes from the shaft to the wheel by friction at the shoulder of the neck and under the nut: mean radii, mm. */
const RADII = (SHAFT.d / 2 + SHAFT.neck / 2) / 2 + NUT.rFace;
/** What a torque on the nut (N·m) makes: pull in the neck (N), equivalent stress in the thread (MPa), torque the faces hold (N·m). */
export function clamped(M: number): { F: number; sigma: number; holds: number } {
  const F = (1000 * M) / (NUT.K * THREAD.d);
  const s = tighteningStresses(F, THREAD.d, THREAD.P, threadDiameters(THREAD.d, THREAD.P).d2, MU.thread);
  return { F, sigma: s.sigmaRed, holds: (MU.faces * F * RADII) / 1000 };
}

/** Torque in the shaft at a speed, N·m, on the engine of `cfg`: the air it then takes times ψ·U² of work. */
export function torqueAt(rpm: number, cfg: Config = DEFAULT_CONFIG): number {
  const boost = boostAt(rpm);
  const hot = heatingAt(rpm);
  const air = engineAirKgS(cfg.litres, cfg.engineRpm, turboInput(cfg).etaEngine, INLET.bar + boost, INLET.K + (1 - cfg.cooler) * hot);
  return torqueFromPower(1.005 * air * hot, rpm);
}

/** Mass of a wheel with its blades, kg. */
export function wheelMass(s: Spec): number {
  const [za, zb] = [Math.min(s.tail.z, s.w.nose), Math.max(s.tail.z, s.w.nose)];
  const n = 200;
  let v = 0;
  for (let i = 0; i < n; i++) {
    const z = za + ((i + 0.5) / n) * (zb - za);
    const b = hubRadius(s, z);
    const H = Math.max(0, edgeRadius(s, z) - b);
    v += ((zb - za) / n) * (Math.PI * (b * b - s.bore ** 2) + bladesAt(s, z) * 1.1 * s.w.blade * H);
  }
  return v * s.mat.rho * 1e-9;
}
/** Mass of all that turns, kg: both wheels and the steel bar with the nut and the collars (about 30 g). */
export const ROTOR_KG = wheelMass(COLD) + wheelMass(HOT) + 0.03;
