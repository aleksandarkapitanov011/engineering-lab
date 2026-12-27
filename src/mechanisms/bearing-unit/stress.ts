/**
 * Stress view of the bearing arrangement: analytical fields painted on the parts (beam theory with notch factors and
 * Hertz contact, not a finite element solution).
 *
 * The shaft: the pinion force bends the overhang, so the bending moment is largest over bearing B and falls to zero
 * at bearing A and at the pinion; the torque runs from the coupling key to the pinion key. The steps and the keyway
 * ends raise both at the surface – the step ø40/ø35 just behind bearing B, where the moment is still large on the
 * thinner shaft, is the critical section.
 *
 * The bearings: the most loaded ball or roller presses on the raceways with the Hertz pressure p0, the others in the
 * load zone less (Q ∝ cos^e ψ), the other half of the ring carries nothing.
 *
 * The scene gives the points in the frame of the shaft body (local z = shaft axis, local y = up, local x = −world z),
 * not turned with it: the bending and the load zones stand still, the keyways are found by turning the points back.
 */
import type { LabWarning, LText, StressDef, StressField, StressPlot, StrengthCheck, Vec3 } from '../../core/types';
import { deepGrooveStaticLoad, hertzLineContact, hertzPointContact } from '../../core/engineering';
import { lt } from '../../i18n';
import { bearingRows, peakLoad, type BearingRow } from './closeup';
import { loadOf } from './forces';
import { BEARING_A, BEARING_B, COUPLING_KEY, DIA, P_ALLOW_KEY, PINION_D, PINION_KEY, SPAN, zFor, type UnitJoint } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');

/** Stress concentration at the surface: shoulder fillets (r = 1), end-milled keyway ends, the ring groove. */
export const KT = { shoulderBending: 1.9, shoulderTorsion: 1.5, groove: 2.4, keywayBending: 1.8, keywayTorsion: 2.2 };
/** Allowed equivalent stress of the C45 shaft against fatigue (σbW ≈ 0.45·Rm = 315 MPa, safety 2), as for the gear shaft. */
export const SHAFT_ALLOW = 160;
/** Hertz pressure at the static rating C0 (ISO 76): 4200 MPa for ball bearings, 4000 MPa for roller bearings. */
export const P0_STATIC = { ball: 4200, roller: 4000 };
/** Hertz pressure of the fatigue load limit Pu (ISO 281): under it a clean, well lubricated bearing does not tire. */
export const P0_FATIGUE = 1500;
/** Groove radii of the deep groove ball bearing, as a share of the ball diameter (inner, outer). */
export const GROOVE = { inner: 0.52, outer: 0.53 };
/** Rounded ends of the rollers: the length that carries is 1 mm shorter at each end. */
export const ROLLER_EDGE = 1;

/** The Hertz contact of the most loaded element of a bearing on its inner and outer raceway, MPa and mm. */
export function raceContact(row: BearingRow, Q: number) {
  const Dw = row.diameter;
  const dpw = row.pitch;
  if (row.kind === 'ball') {
    const inner = hertzPointContact(Q, 1 / (2 / Dw + 2 / (dpw - Dw)), 1 / (2 / Dw - 1 / (GROOVE.inner * Dw)));
    const outer = hertzPointContact(Q, 1 / (2 / Dw - 2 / (dpw + Dw)), 1 / (2 / Dw - 1 / (GROOVE.outer * Dw)));
    return { inner: inner.p0, outer: outer.p0, width: 2 * inner.b };
  }
  const l = BEARING_B.rollers.length - 2 * ROLLER_EDGE;
  const inner = hertzLineContact(Q, l, Dw / 2, (dpw - Dw) / 2);
  const outer = hertzLineContact(Q, l, Dw / 2, -(dpw + Dw) / 2);
  return { inner: inner.p0, outer: outer.p0, width: 2 * inner.b };
}

/** Everything the fields and the plots need for the power P (kW) and the service factor KA. */
export function stressModel(j: UnitJoint, power: number, KA: number) {
  const s = loadOf(j, power, KA);
  const Z = zFor(j.cfg.c);
  const R = PINION_D / 2;
  const b = Z.pinion1 - Z.pinion0;
  /**
   * Bending moment at z, world components (N·mm), from the loads on the right of the cut: σ = (My·z − Mz·y) / I in
   * world coordinates. The tooth forces are spread over the face width of the pinion.
   */
  const momentAt = (z: number): { My: number; Mz: number } => {
    if (z <= 0 || z >= Z.pinion1) return { My: 0, Mz: 0 };
    if (z <= SPAN) return { My: -z * s.RAt, Mz: z * s.RAr };
    if (z <= Z.pinion0) return { My: -(Z.pinion - z) * s.Ft, Mz: (Z.pinion - z) * s.Fr - R * s.Fa };
    const f = (Z.pinion1 - z) / b;
    const arm = (Z.pinion1 - z) / 2;
    return { My: -f * s.Ft * arm, Mz: f * (s.Fr * arm - R * s.Fa) };
  };
  const moment = (z: number): number => {
    const m = momentAt(z);
    return Math.hypot(m.My, m.Mz);
  };
  /** Torque along the shaft (N·mm): it comes in along the coupling key and leaves along the pinion key. */
  const ramp = (z: number, z0: number, z1: number): number => Math.min(1, Math.max(0, (z - z0) / (z1 - z0)));
  const torque = (z: number): number => s.T * 1000 * ramp(z, Z.couplingKey0, Z.couplingKey1) * (1 - ramp(z, Z.pinionKey0, Z.pinionKey1));
  const radiusAt = (z: number): number => {
    if (z < Z.step1) return DIA.coupling / 2;
    if (z < Z.step2) return DIA.seal / 2;
    if (z >= Z.groove0 && z <= Z.groove1) return DIA.groove / 2;
    if (z < Z.collar0) return DIA.seat / 2;
    if (z < Z.collar1) return DIA.collar / 2;
    if (z < Z.step5) return DIA.seat / 2;
    return DIA.end / 2;
  };
  const bump = (z: number, z0: number, w: number): number => Math.exp(-(((z - z0) / w) ** 2));
  /** Notch factors for bending and torsion at z (a keyway only where it lies). */
  const notch = (z: number, onKeyway: boolean): { b: number; t: number } => {
    const steps = Math.max(...[Z.step1, Z.step2, Z.collar0, Z.collar1, Z.step5].map((z0) => bump(z, z0, 1.4)));
    const groove = bump(z, (Z.groove0 + Z.groove1) / 2, 1.6);
    let kb = Math.max(1 + (KT.shoulderBending - 1) * steps, 1 + (KT.groove - 1) * groove);
    let kt = Math.max(1 + (KT.shoulderTorsion - 1) * steps, 1 + (KT.groove - 1) * 0.6 * groove);
    if (onKeyway) {
      for (const [k0, k1] of [
        [Z.couplingKey0, Z.couplingKey1],
        [Z.pinionKey0, Z.pinionKey1],
      ]) {
        const end = Math.max(bump(z, k0, 2), bump(z, k1, 2));
        const inside = z > k0 && z < k1 ? 0.55 : 0;
        kb = Math.max(kb, 1 + (KT.keywayBending - 1) * Math.max(end, inside));
        kt = Math.max(kt, 1 + (KT.keywayTorsion - 1) * Math.max(end, inside));
      }
    }
    return { b: kb, t: kt };
  };
  const nearKeyway = (z: number): boolean => (z > Z.couplingKey0 - 4 && z < Z.couplingKey1 + 4) || (z > Z.pinionKey0 - 4 && z < Z.pinionKey1 + 4);
  /** Equivalent stress at the surface at z, `fibre` = share of the bending there (−1…1, ±1 in the plane of the moment). */
  const surface = (z: number, fibre: number, onKeyway: boolean): number => {
    const r = radiusAt(z);
    const W = (Math.PI * (2 * r) ** 3) / 32;
    const sigma = moment(z) / W;
    const tau = torque(z) / (2 * W);
    const k = notch(z, onKeyway);
    return Math.sqrt((k.b * sigma * fibre) ** 2 + 3 * (k.t * tau) ** 2);
  };
  // The peaks along the shaft (the fibre in the plane of the moment, the keyways counted where they are).
  let shaftPeak = 0;
  let pinionKeywayPeak = 0;
  let couplingKeywayPeak = 0;
  let stepPeak = 0;
  let stepAt = Z.step5;
  for (let i = 0; i <= 1000; i++) {
    const z = Z.shaftStart + (i / 1000) * (Z.shaftEnd - Z.shaftStart);
    const v = surface(z, 1, nearKeyway(z));
    shaftPeak = Math.max(shaftPeak, v);
    if (z > Z.pinionKey0 - 4 && z < Z.pinionKey1 + 4) pinionKeywayPeak = Math.max(pinionKeywayPeak, v);
    else if (z > Z.couplingKey0 - 4 && z < Z.couplingKey1 + 4) couplingKeywayPeak = Math.max(couplingKeywayPeak, v);
    else if (v > stepPeak) {
      stepPeak = v;
      stepAt = z;
    }
  }
  // The bearings: the row of each with the load of the moment; bearing A takes Fr and Fa, Stribeck with its static
  // equivalent load P0 = max(Fr, 0.6·Fr + 0.5·Fa).
  const [rowA0, rowB] = bearingRows(s);
  const rowA = { ...rowA0, Fr: deepGrooveStaticLoad(s.RA, s.Fa) };
  const bearings = [rowA, rowB].map((row) => {
    const Q = peakLoad(row);
    return { row, Q, ...raceContact(row, Q), limit: P0_STATIC[row.kind] };
  });
  return { s, Z, momentAt, moment, torque, radiusAt, surface, nearKeyway, shaftPeak, pinionKeywayPeak, couplingKeywayPeak, stepPeak, stepAt, bearings };
}

type Model = ReturnType<typeof stressModel>;

/** Turns a point of the body frame back by the body angle: the material point (the keyways on +y). */
function unturn(p: Vec3, angle: number): Vec3 {
  const c = Math.cos(-angle);
  const s = Math.sin(-angle);
  return [c * p[0] - s * p[1], s * p[0] + c * p[1], p[2]];
}

function axes(ctx: CanvasRenderingContext2D, w: number, h: number, pad: { l: number; r: number; t: number; b: number }, y0: number): void {
  ctx.strokeStyle = '#9aa6b2';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(pad.l, pad.t);
  ctx.lineTo(pad.l, h - pad.b);
  ctx.moveTo(pad.l, y0);
  ctx.lineTo(w - pad.r, y0);
  ctx.stroke();
}

function hline(ctx: CanvasRenderingContext2D, x0: number, x1: number, y: number, color: string, text: string): void {
  ctx.strokeStyle = color;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(x0, y);
  ctx.lineTo(x1, y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = color;
  ctx.textAlign = 'right';
  ctx.fillText(text, x1, y - 4);
}

/** Where the coupling, the bearings and the pinion are, as bands under a plot along the shaft. */
function bands(ctx: CanvasRenderingContext2D, m: Model, X: (z: number) => number, top: number, bottom: number): void {
  const h = BEARING_A.B / 2;
  const regions: [number, number, LText][] = [
    [m.Z.couplingKey0, m.Z.couplingKey1, L('съединител', 'coupling')],
    [-h, h, L('A', 'A')],
    [SPAN - h, SPAN + h, L('B', 'B')],
    [m.Z.pinion0, m.Z.pinion1, L('колело', 'pinion')],
  ];
  regions.forEach(([a, b, name], i) => {
    ctx.fillStyle = i % 2 ? 'rgba(154,166,178,0.10)' : 'rgba(154,166,178,0.05)';
    ctx.fillRect(X(a), top, X(b) - X(a), bottom - top);
    ctx.fillStyle = '#9aa6b2';
    ctx.textAlign = 'center';
    ctx.fillText(lt(name), (X(a) + X(b)) / 2, bottom + 14);
  });
}

/** The moment and torque diagrams: the moment of an overhung load is largest over bearing B. */
function diagramPlot(m: Model): StressPlot {
  return {
    label: L('Огъващ момент M и въртящ момент T по вала', 'Bending moment M and torque T along the shaft'),
    draw(ctx, w, h) {
      const pad = { l: 40, r: 12, t: 24, b: 34 };
      const { Z } = m;
      const Mmax = Math.max(1, m.moment(SPAN) / 1000);
      const Tmax = Math.max(1, m.s.T);
      const top = Math.max(Mmax, Tmax) * 1.15;
      const X = (z: number): number => pad.l + ((z - Z.shaftStart) / (Z.shaftEnd - Z.shaftStart)) * (w - pad.l - pad.r);
      const Y = (v: number): number => h - pad.b - (v / top) * (h - pad.t - pad.b);
      ctx.clearRect(0, 0, w, h);
      ctx.font = '11px system-ui, sans-serif';
      bands(ctx, m, X, pad.t, h - pad.b);
      ctx.fillStyle = 'rgba(255,154,60,0.35)';
      ctx.strokeStyle = '#ff9a3c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(X(Z.shaftStart), Y(0));
      for (let i = 0; i <= 400; i++) {
        const z = Z.shaftStart + (i / 400) * (Z.shaftEnd - Z.shaftStart);
        ctx.lineTo(X(z), Y(m.moment(z) / 1000));
      }
      ctx.lineTo(X(Z.shaftEnd), Y(0));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#b48cff';
      ctx.beginPath();
      for (let i = 0; i <= 400; i++) {
        const z = Z.shaftStart + (i / 400) * (Z.shaftEnd - Z.shaftStart);
        const yy = Y(m.torque(z) / 1000);
        if (i === 0) ctx.moveTo(X(z), yy);
        else ctx.lineTo(X(z), yy);
      }
      ctx.stroke();
      ctx.lineWidth = 1;
      axes(ctx, w, h, pad, Y(0));
      ctx.fillStyle = '#ff9a3c';
      ctx.textAlign = 'right';
      ctx.fillText(lt(L(`M_B = ${nb(Mmax, 1)} N·m`, `M_B = ${Mmax.toFixed(1)} N·m`)), X(SPAN) - 6, Y(Mmax) - 4);
      ctx.fillStyle = '#b48cff';
      ctx.textAlign = 'left';
      ctx.fillText(lt(L(`T = ${nb(Tmax, 1)} N·m`, `T = ${Tmax.toFixed(1)} N·m`)), X(Z.step1) + 4, Y(Tmax) - 6);
      ctx.fillStyle = '#9aa6b2';
      ctx.fillText('N·m', pad.l + 4, pad.t - 10);
    },
  };
}

/** The equivalent stress along the shaft surface, in the plane of the moment, with the notches. */
function shaftPlot(m: Model): StressPlot {
  return {
    label: L('Напрежение по повърхността на вала', 'Stress along the shaft surface'),
    draw(ctx, w, h, colour) {
      const pad = { l: 40, r: 12, t: 24, b: 34 };
      const { Z } = m;
      const top = Math.max(m.shaftPeak, SHAFT_ALLOW) * 1.12;
      const X = (z: number): number => pad.l + ((z - Z.shaftStart) / (Z.shaftEnd - Z.shaftStart)) * (w - pad.l - pad.r);
      const Y = (v: number): number => h - pad.b - (v / top) * (h - pad.t - pad.b);
      ctx.clearRect(0, 0, w, h);
      ctx.font = '11px system-ui, sans-serif';
      bands(ctx, m, X, pad.t, h - pad.b);
      const n = 360;
      for (let i = 0; i < n; i++) {
        const za = Z.shaftStart + (i / n) * (Z.shaftEnd - Z.shaftStart);
        const zb = Z.shaftStart + ((i + 1) / n) * (Z.shaftEnd - Z.shaftStart);
        const zm = (za + zb) / 2;
        const v = m.surface(zm, 1, m.nearKeyway(zm));
        ctx.fillStyle = colour(Math.min(1, v / top));
        ctx.fillRect(X(za), Y(v), X(zb) - X(za) + 0.6, Y(0) - Y(v));
      }
      hline(ctx, pad.l, w - pad.r, Y(SHAFT_ALLOW), '#ff5a3c', lt(L(`допустимо ${SHAFT_ALLOW} MPa`, `allowed ${SHAFT_ALLOW} MPa`)));
      axes(ctx, w, h, pad, Y(0));
      ctx.fillStyle = '#9aa6b2';
      ctx.textAlign = 'right';
      for (const v of [0, 50, 100, 150, 200, 250, 300].filter((x) => x <= top)) ctx.fillText(String(v), pad.l - 4, Y(v) + 4);
      ctx.textAlign = 'left';
      ctx.fillText(lt(L('σv, MPa (по каналите и в равнината на момента)', 'σv, MPa (along the keyways, in the plane of the moment)')), pad.l + 4, pad.t - 10);
    },
  };
}

/** The Hertz pressure on the inner raceway of each bearing round the ring: the load zone is half the circle. */
function contactPlot(m: Model): StressPlot {
  const colours = ['#3fb6ff', '#ff9a3c'];
  return {
    label: L('Херцов натиск по вътрешния пръстен', 'Hertz pressure round the inner ring'),
    draw(ctx, w, h) {
      const pad = { l: 44, r: 12, t: 24, b: 34 };
      const top = Math.max(P0_FATIGUE, ...m.bearings.map((b) => b.inner)) * 1.18;
      const X = (deg: number): number => pad.l + ((deg + 180) / 360) * (w - pad.l - pad.r);
      const Y = (v: number): number => h - pad.b - (v / top) * (h - pad.t - pad.b);
      ctx.clearRect(0, 0, w, h);
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillStyle = 'rgba(154,166,178,0.08)';
      ctx.fillRect(X(-90), pad.t, X(90) - X(-90), h - pad.t - pad.b);
      ctx.fillStyle = '#9aa6b2';
      ctx.textAlign = 'center';
      ctx.fillText(lt(L('зона на натоварване', 'load zone')), X(0), h - pad.b + 14);
      for (const d of [-180, -90, 90, 180]) ctx.fillText(`${d}°`, X(d), h - pad.b + 14);
      m.bearings.forEach((b, i) => {
        const e = b.row.kind === 'ball' ? 1.5 / 3 : 1.11 / 2;
        ctx.strokeStyle = colours[i];
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let k = 0; k <= 360; k++) {
          const deg = -180 + k;
          const c = Math.cos((deg * Math.PI) / 180);
          const y = Y(c > 0 ? b.inner * c ** e : 0);
          if (k === 0) ctx.moveTo(X(deg), y);
          else ctx.lineTo(X(deg), y);
        }
        ctx.stroke();
        ctx.fillStyle = colours[i];
        ctx.textAlign = i ? 'left' : 'right';
        ctx.fillText(`${b.row.name}: ${nb(b.inner, 0)} MPa`, X(0) + (i ? 8 : -8), Y(b.inner) - 5);
      });
      ctx.lineWidth = 1;
      hline(ctx, pad.l, w - pad.r, Y(P0_FATIGUE), '#3ddc84', lt(L(`Pu: ${P0_FATIGUE} MPa`, `Pu: ${P0_FATIGUE} MPa`)));
      axes(ctx, w, h, pad, Y(0));
      ctx.fillStyle = '#9aa6b2';
      ctx.textAlign = 'left';
      ctx.fillText(lt(L('p0, MPa – ъгъл от линията на товара', 'p0, MPa – angle from the load line')), pad.l + 4, pad.t - 10);
    },
  };
}

export function createStress(j: UnitJoint): StressDef {
  return {
    title: L('Напрежения във вала и лагерите', 'Stresses in the shaft and the bearings'),
    intro: L(
      'Цветовете са изчислени по теорията на гредите с коефициенти на концентрация и по Херц за лагерите, а не с истински метод на крайните елементи. Колелото е на конзола, затова огъващият момент е най-голям над лагер B и пада до нула към лагер A и към колелото. Стъпалото ø40/ø35 точно зад лагер B носи почти същия момент с по-тънко сечение – там е критичното място. В лагерите най-натовареното тяло притиска пътя с налягането на Херц p0; противоположната половина на пръстена не носи нищо.',
      'The colours are worked out from beam theory with stress concentration factors and from Hertz for the bearings, not by a real finite element method. The pinion is overhung, so the bending moment is largest over bearing B and falls to zero towards bearing A and the pinion. The ø40/ø35 step just behind bearing B carries nearly the same moment on a thinner section – that is the critical place. In the bearings the most loaded element presses on the raceway with the Hertz pressure p0; the opposite half of the ring carries nothing.',
    ),
    plotsTitle: L('Графики', 'Plots'),
    note: L(
      `Под ${P0_FATIGUE} MPa (границата на умора Pu по ISO 281) чист и добре смазан лагер не се уморява; при C0 налягането е ${P0_STATIC.ball} MPa за сачмени и ${P0_STATIC.roller} MPa за ролкови лагери (ISO 76). Налягането расте с корен квадратен от товара при линеен допир и с корен кубичен при точков.`,
      `Under ${P0_FATIGUE} MPa (the fatigue load limit Pu of ISO 281) a clean, well lubricated bearing does not tire; at C0 the pressure is ${P0_STATIC.ball} MPa for ball and ${P0_STATIC.roller} MPa for roller bearings (ISO 76). The pressure grows with the square root of the load on a line contact and with the cube root on a point contact.`,
    ),
    params: [
      { id: 'power', label: L('Предавана мощност P', 'Power carried P'), kind: 'range', min: 0, max: 22, step: 0.5, default: j.cfg.power, format: (v) => `${nb(v, 1)} kW` },
      { id: 'KA', label: L('Коефициент на натоварване KA', 'Service factor KA'), kind: 'range', min: 1, max: 2, step: 0.05, default: 1, format: (v) => nb(v, 2) },
    ],
    evaluate(v, _rpm, angles) {
      const m = stressModel(j, v.power, v.KA);
      const { s } = m;
      const a = angles.shaft ?? 0;
      const near = (d: number, w: number): number => Math.exp(-Math.max(0, d) / w);

      const shaftField: StressField = {
        partId: 'shaft',
        allowable: SHAFT_ALLOW,
        stress(p) {
          const z = p[2];
          const rho = Math.hypot(p[0], p[1]);
          const R = m.radiusAt(z);
          // World y = local y, world z = −local x: σ ∝ My·z − Mz·y.
          const { My, Mz } = m.momentAt(z);
          const M = Math.hypot(My, Mz);
          const fibre = rho > 1e-6 && M > 0 ? (My * -p[0] - Mz * p[1]) / (M * rho) : 0;
          const [x, y] = unturn(p, a);
          const onKeyway = m.nearKeyway(z) && y > 0 && Math.abs(x) < Math.max(PINION_KEY.b, COUPLING_KEY.b) / 2 + 3;
          return m.surface(z, fibre, onKeyway) * Math.min(1, rho / R);
        },
      };
      /** The raceways in the load zone, the most at the pitch circle (where the elements touch) and on the load line. */
      const bearingField = (partId: string, i: number): StressField => {
        const b = m.bearings[i];
        const e = b.row.kind === 'ball' ? 1.5 / 3 : 1.11 / 2;
        return {
          partId,
          allowable: b.limit,
          stress(p) {
            const theta = Math.atan2(-p[0], p[1]);
            const c = Math.cos(theta - b.row.loadAngle);
            const rho = Math.hypot(p[0], p[1]);
            const ring = Math.exp(-(((rho - b.row.pitch / 2) / (0.75 * b.row.diameter)) ** 2));
            const zone = c > 0 ? c ** e : 0;
            return Math.max(b.inner * zone * ring, 0.04 * b.inner);
          },
        };
      };
      const keyField = (partId: string, pKey: number, width: number): StressField => ({
        partId,
        allowable: P_ALLOW_KEY,
        stress(p) {
          const [x] = unturn(p, a);
          return Math.max(pKey * near(width / 2 - Math.abs(x), 1), 0.3 * pKey);
        },
      });
      const fields: StressField[] = [
        shaftField,
        bearingField('bearingA', 0),
        bearingField('bearingB', 1),
        bearingField('innerB', 1),
        keyField('pinionKey', s.pinionKeyP, PINION_KEY.b),
        keyField('couplingKey', s.couplingKeyP, COUPLING_KEY.b),
      ];

      const [bA, bB] = m.bearings;
      const stepName = m.stepAt > SPAN ? L('стъпалото ø40/ø35 зад лагер B', 'the ø40/ø35 step behind bearing B') : L('стъпалата на вала', 'the steps of the shaft');
      const checks: StrengthCheck[] = [
        {
          label: L('Валът при стъпалата', 'The shaft at its steps'),
          formula: 'σv = √((Kb·σb)² + 3·(Kt·τ)²)',
          stress: m.stepPeak,
          limit: SHAFT_ALLOW,
          unit: 'MPa',
          safety: SHAFT_ALLOW / Math.max(m.stepPeak, 1e-9),
          required: 1,
          note: L(`C45: σbW ≈ 315 MPa, S = 2; най-натоварено е ${stepName.bg}`, `C45: σbW ≈ 315 MPa, S = 2; the most loaded is ${stepName.en}`),
        },
        {
          label: L('Валът при канала на колелото', 'The shaft at the pinion keyway'),
          formula: 'σv = √((Kb·σb)² + 3·(Kt·τ)²)',
          stress: m.pinionKeywayPeak,
          limit: SHAFT_ALLOW,
          unit: 'MPa',
          safety: SHAFT_ALLOW / Math.max(m.pinionKeywayPeak, 1e-9),
          required: 1,
        },
        {
          label: L('Краят при канала на съединителя', 'The end at the coupling keyway'),
          formula: 'σv = √3·Kt·τ',
          stress: m.couplingKeywayPeak,
          limit: SHAFT_ALLOW,
          unit: 'MPa',
          safety: SHAFT_ALLOW / Math.max(m.couplingKeywayPeak, 1e-9),
          required: 1,
        },
        ...[bA, bB].map(
          (b): StrengthCheck => ({
            label: L(`Пътят на лагер ${b.row.name} (Херц)`, `The raceway of bearing ${b.row.name} (Hertz)`),
            formula: b.row.kind === 'ball' ? 'p0 = 3·Q / (2π·a·b)' : 'p0 = √(Q·E′ / (2π·l·R))',
            stress: b.inner,
            limit: b.limit,
            unit: 'MPa',
            safety: b.limit / Math.max(b.inner, 1e-9),
            required: 1,
            note: L(
              `Q_max = ${nb(b.Q, 0)} N; граница ${b.limit} MPa при C0 (ISO 76)`,
              `Q_max = ${b.Q.toFixed(0)} N; limit ${b.limit} MPa at C0 (ISO 76)`,
            ),
          }),
        ),
      ];
      const warnings: LabWarning[] = [];
      for (const c of checks) {
        if (c.safety < c.required) {
          warnings.push({
            level: 'error',
            text: L(`${c.label.bg}: S = ${nb(c.safety, 2)} < ${nb(c.required, 2)}.`, `${c.label.en}: S = ${c.safety.toFixed(2)} < ${c.required.toFixed(2)}.`),
          });
        }
      }
      for (const b of [bA, bB]) {
        if (b.inner > P0_FATIGUE && s.T > 0) {
          const hours = b.row.name === 'A' ? s.A.L10h : s.B.L10h;
          const hb = hours > 1e6 ? '> 10⁶' : nb(hours, 0);
          const he = hours > 1e6 ? '> 10⁶' : hours.toFixed(0);
          warnings.push({
            level: 'info',
            text: L(
              `Лагер ${b.row.name}: p0 = ${nb(b.inner, 0)} MPa е над ${P0_FATIGUE} MPa – пътят се уморява и животът е краен: L10h = ${hb} h.`,
              `Bearing ${b.row.name}: p0 = ${b.inner.toFixed(0)} MPa is over ${P0_FATIGUE} MPa – the raceway tires and the life is finite: L10h = ${he} h.`,
            ),
          });
        }
      }
      if (!warnings.some((w) => w.level === 'error') && s.T > 0) {
        warnings.unshift({
          level: 'ok',
          text: L(
            `Всички проверки минават. Най-натоварено във вала е ${stepName.bg}: ${nb(m.stepPeak, 0)} MPa – моментът там е почти колкото над лагера, а сечението е по-тънко.`,
            `Every check passes. The most loaded place of the shaft is ${stepName.en}: ${m.stepPeak.toFixed(0)} MPa – the moment there is nearly that over the bearing on a thinner section.`,
          ),
        });
      }
      const values = [
        { label: L('Момент KA·T', 'Torque KA·T'), value: `${nb(s.T, 1)} N·m` },
        { label: L('Огъващ момент над лагер B', 'Bending moment over bearing B'), value: `${nb(s.MB, 1)} N·m` },
        { label: L('Стъпалото зад B, на z', 'The step behind B, at z'), value: `${nb(m.stepPeak, 0)} MPa / ${nb(m.stepAt, 0)} mm` },
        { label: L('Най-голямо σv по вала', 'Largest σv on the shaft'), value: `${nb(m.shaftPeak, 0)} MPa` },
        { label: L('Най-натоварено тяло Q_max A / B', 'Most loaded element Q_max A / B'), value: `${nb(bA.Q, 0)} / ${nb(bB.Q, 0)} N` },
        { label: L('Херц p0 вътрешен път A / B', 'Hertz p0 inner raceway A / B'), value: `${nb(bA.inner, 0)} / ${nb(bB.inner, 0)} MPa` },
        { label: L('Херц p0 външен път A / B', 'Hertz p0 outer raceway A / B'), value: `${nb(bA.outer, 0)} / ${nb(bB.outer, 0)} MPa` },
        { label: L('Ширина на допира A / B', 'Width of the contact A / B'), value: `${nb(bA.width, 2)} / ${nb(bB.width, 2)} mm` },
        { label: L('Натиск по шпонките колело / съединител', 'Key pressure pinion / coupling'), value: `${nb(s.pinionKeyP, 0)} / ${nb(s.couplingKeyP, 0)} MPa` },
      ];
      return { fields, checks, plots: [diagramPlot(m), shaftPlot(m), contactPlot(m)], values, warnings };
    },
  };
}

