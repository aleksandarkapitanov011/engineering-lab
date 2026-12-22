/**
 * Stress view of the shaft on two bearings: an analytical field painted on the parts (beam theory with notch
 * factors, not a finite element solution). The tooth force bends the shaft between the bearings – the moment grows
 * from the bearings to the gear and the bending stays where the force is while the shaft turns through it. The
 * torque comes in along the coupling key and leaves along the gear key; between them the shaft is twisted. The
 * steps and the keyway ends raise both at the surface. The loaded tooth of the gear is bent at its root, the keys
 * are pressed on their flanks. Two plots: the moment and torque diagrams, and the stress along the shaft surface.
 *
 * The scene gives the points in the frame of the body, turned with it (local z = shaft axis, local y = up, local
 * x = −world z): the bending is read in that frame, the keyways are found by turning the points back.
 */
import type { LabWarning, LText, StressDef, StressField, StressPlot, StrengthCheck, Vec3 } from '../../core/types';
import { lt } from '../../i18n';
import { loadOf } from './forces';
import { COUPLING_KEY, DIA, GEAR, GEAR_D, GEAR_ROOT_D, SPAN, Z, type ShaftJoint } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');

/** Stress concentration at the surface: shoulder fillets (r = 1), end-milled keyway ends, the ring groove. */
export const KT = { shoulderBending: 1.9, shoulderTorsion: 1.5, keywayBending: 1.8, keywayTorsion: 2.2 };
/** Allowed equivalent stress of the C45 shaft against fatigue (σbW ≈ 0.45·Rm = 315 MPa, safety 2). */
export const SHAFT_ALLOW = 160;
/** Tooth root of the gear (42CrMo4, quenched and tempered): allowed root stress and the form factor for z = 27. */
export const ROOT_ALLOW = 300;
export const Y_FORM = 2.6;

/** Everything the fields and the plots need for the power P (kW) and the service factor KA. */
export function stressModel(j: ShaftJoint, power: number, KA: number) {
  const s = loadOf(j, power, KA);
  const g = j.g;
  const a = j.cfg.a;
  /** Bending moment along the shaft (N·mm): the beam on two supports, nothing over the ends. */
  const moment = (z: number): number => (z <= 0 || z >= SPAN ? 0 : z <= a ? s.RA * z : s.RB * (SPAN - z));
  /** Torque along the shaft (N·mm): it comes in along the coupling key and leaves along the gear key. */
  const ramp = (z: number, z0: number, z1: number): number => Math.min(1, Math.max(0, (z - z0) / (z1 - z0)));
  const torque = (z: number): number => s.T * 1000 * ramp(z, Z.couplingKey0, Z.couplingKey1) * (1 - ramp(z, g.gearKey0, g.gearKey1));
  const radiusAt = (z: number): number => {
    if (z < Z.step1) return DIA.coupling / 2;
    if (z < Z.collar0) return DIA.bearing / 2;
    if (z < g.gear0) return g.collar / 2;
    if (z < Z.step4) return g.d / 2;
    if (z >= Z.groove0 && z <= Z.groove1) return DIA.groove / 2;
    return DIA.bearing / 2;
  };
  const bump = (z: number, z0: number, w: number): number => Math.exp(-(((z - z0) / w) ** 2));
  /** Notch factors for bending and torsion at z (a keyway only where it lies). */
  const notch = (z: number, onKeyway: boolean): { b: number; t: number } => {
    const steps = Math.max(bump(z, Z.step1, 1.4), bump(z, Z.collar0, 1.4), bump(z, g.gear0, 1.4), bump(z, Z.step4, 1.4), bump(z, (Z.groove0 + Z.groove1) / 2, 1.6));
    let b = 1 + (KT.shoulderBending - 1) * steps;
    let t = 1 + (KT.shoulderTorsion - 1) * steps;
    if (onKeyway) {
      for (const [k0, k1] of [
        [Z.couplingKey0, Z.couplingKey1],
        [g.gearKey0, g.gearKey1],
      ]) {
        const end = Math.max(bump(z, k0, 2), bump(z, k1, 2));
        const inside = z > k0 && z < k1 ? 0.55 : 0;
        b = Math.max(b, 1 + (KT.keywayBending - 1) * Math.max(end, inside));
        t = Math.max(t, 1 + (KT.keywayTorsion - 1) * Math.max(end, inside));
      }
    }
    return { b, t };
  };
  const nearKeyway = (z: number): boolean => (z > Z.couplingKey0 - 4 && z < Z.couplingKey1 + 4) || (z > g.gearKey0 - 4 && z < g.gearKey1 + 4);
  /** Equivalent stress at the surface at z, `fibre` = share of the bending there (−1…1, ±1 in the plane of the force). */
  const surface = (z: number, fibre: number, onKeyway: boolean): number => {
    const R = radiusAt(z);
    const sigma = (moment(z) * 32) / (Math.PI * (2 * R) ** 3);
    const tau = (torque(z) * 16) / (Math.PI * (2 * R) ** 3);
    const k = notch(z, onKeyway);
    return Math.sqrt((k.b * sigma * fibre) ** 2 + 3 * (k.t * tau) ** 2);
  };
  // The peaks along the shaft (the fibre in the plane of the force, the keyways counted where they are).
  let shaftPeak = 0;
  let gearKeywayPeak = 0;
  let couplingKeywayPeak = 0;
  let stepPeak = 0;
  for (let i = 0; i <= 800; i++) {
    const z = Z.shaftStart + (i / 800) * (Z.shaftEnd - Z.shaftStart);
    const v = surface(z, 1, nearKeyway(z));
    shaftPeak = Math.max(shaftPeak, v);
    if (z > g.gearKey0 - 4 && z < g.gearKey1 + 4) gearKeywayPeak = Math.max(gearKeywayPeak, v);
    else if (z > Z.couplingKey0 - 4 && z < Z.couplingKey1 + 4) couplingKeywayPeak = Math.max(couplingKeywayPeak, v);
    else stepPeak = Math.max(stepPeak, v);
  }
  /** Root stress of the loaded tooth: σF = Ft·YF / (b·m). */
  const rootStress = (s.Ft * Y_FORM) / (GEAR.b * GEAR.m);
  return { s, moment, torque, radiusAt, surface, nearKeyway, shaftPeak, gearKeywayPeak, couplingKeywayPeak, stepPeak, rootStress };
}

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

/** Where the bearings, the coupling and the gear are, as bands under a plot along the shaft. */
function bands(ctx: CanvasRenderingContext2D, j: ShaftJoint, X: (z: number) => number, top: number, bottom: number): void {
  const regions: [number, number, LText][] = [
    [Z.couplingKey0, Z.couplingKey1, L('съединител', 'coupling')],
    [-8.5, 8.5, L('A', 'A')],
    [j.g.gear0, j.g.gear1, L('колело', 'gear')],
    [SPAN - 8.5, SPAN + 8.5, L('B', 'B')],
  ];
  regions.forEach(([a, b, name], i) => {
    ctx.fillStyle = i % 2 ? 'rgba(154,166,178,0.10)' : 'rgba(154,166,178,0.05)';
    ctx.fillRect(X(a), top, X(b) - X(a), bottom - top);
    ctx.fillStyle = '#9aa6b2';
    ctx.textAlign = 'center';
    ctx.fillText(lt(name), (X(a) + X(b)) / 2, bottom + 14);
  });
}

/** The moment and torque diagrams: what a shaft is sized from. */
function diagramPlot(j: ShaftJoint, m: ReturnType<typeof stressModel>): StressPlot {
  return {
    label: L('Огъващ момент M и въртящ момент T по вала', 'Bending moment M and torque T along the shaft'),
    draw(ctx, w, h) {
      const pad = { l: 40, r: 12, t: 24, b: 34 };
      const Mmax = Math.max(1, m.moment(j.cfg.a) / 1000);
      const Tmax = Math.max(1, m.s.T);
      const top = Math.max(Mmax, Tmax) * 1.15;
      const X = (z: number): number => pad.l + ((z - Z.shaftStart) / (Z.shaftEnd - Z.shaftStart)) * (w - pad.l - pad.r);
      const Y = (v: number): number => h - pad.b - (v / top) * (h - pad.t - pad.b);
      ctx.clearRect(0, 0, w, h);
      ctx.font = '11px system-ui, sans-serif';
      bands(ctx, j, X, pad.t, h - pad.b);
      // M: filled, the triangle of a beam with one force.
      ctx.fillStyle = 'rgba(255,154,60,0.35)';
      ctx.strokeStyle = '#ff9a3c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(X(Z.shaftStart), Y(0));
      for (let i = 0; i <= 300; i++) {
        const z = Z.shaftStart + (i / 300) * (Z.shaftEnd - Z.shaftStart);
        ctx.lineTo(X(z), Y(m.moment(z) / 1000));
      }
      ctx.lineTo(X(Z.shaftEnd), Y(0));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // T: a line, constant between the two keys.
      ctx.strokeStyle = '#b48cff';
      ctx.beginPath();
      for (let i = 0; i <= 300; i++) {
        const z = Z.shaftStart + (i / 300) * (Z.shaftEnd - Z.shaftStart);
        const yy = Y(m.torque(z) / 1000);
        if (i === 0) ctx.moveTo(X(z), yy);
        else ctx.lineTo(X(z), yy);
      }
      ctx.stroke();
      ctx.lineWidth = 1;
      axes(ctx, w, h, pad, Y(0));
      ctx.textAlign = 'left';
      ctx.fillStyle = '#ff9a3c';
      ctx.fillText(lt(L(`M = ${nb(Mmax, 1)} N·m`, `M = ${Mmax.toFixed(1)} N·m`)), X(j.cfg.a) + 6, Y(Mmax) - 4);
      ctx.fillStyle = '#b48cff';
      ctx.fillText(lt(L(`T = ${nb(Tmax, 1)} N·m`, `T = ${Tmax.toFixed(1)} N·m`)), X(Z.step1) + 4, Y(Tmax) - 6);
      ctx.fillStyle = '#9aa6b2';
      ctx.fillText('N·m', pad.l + 4, pad.t - 10);
    },
  };
}

/** The equivalent stress along the shaft surface, in the plane of the force, with the notches. */
function shaftPlot(j: ShaftJoint, m: ReturnType<typeof stressModel>): StressPlot {
  return {
    label: L('Напрежение по повърхността на вала', 'Stress along the shaft surface'),
    draw(ctx, w, h, colour) {
      const pad = { l: 40, r: 12, t: 24, b: 34 };
      const top = Math.max(m.shaftPeak, SHAFT_ALLOW) * 1.12;
      const X = (z: number): number => pad.l + ((z - Z.shaftStart) / (Z.shaftEnd - Z.shaftStart)) * (w - pad.l - pad.r);
      const Y = (v: number): number => h - pad.b - (v / top) * (h - pad.t - pad.b);
      ctx.clearRect(0, 0, w, h);
      ctx.font = '11px system-ui, sans-serif';
      bands(ctx, j, X, pad.t, h - pad.b);
      const n = 320;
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
      ctx.fillText(lt(L('σv, MPa (по канала и в равнината на силата)', 'σv, MPa (along the keyways, in the plane of the force)')), pad.l + 4, pad.t - 10);
    },
  };
}

export function createStress(j: ShaftJoint): StressDef {
  const g = j.g;
  const gk = g.gearKey;
  return {
    title: L('Напрежения във вала', 'Stresses in the shaft'),
    intro: L(
      'Цветовете са изчислени по теорията на гредите с коефициенти на концентрация, а не с истински метод на крайните елементи. Силата на зъбите огъва вала между лагерите и огъването стои на място, докато валът се върти през него. Моментът влиза по шпонката на съединителя и излиза по шпонката на колелото – между тях валът е усукан. Стъпалата и краищата на каналите повишават напрежението по повърхността.',
      'The colours are worked out from beam theory with stress concentration factors, not by a real finite element method. The tooth force bends the shaft between the bearings and the bending stays where it is while the shaft turns through it. The torque comes in along the coupling key and leaves along the gear key – between them the shaft is twisted. The steps and the keyway ends raise the stress at the surface.',
    ),
    plotsTitle: L('Графики', 'Plots'),
    note: L(
      'Валът се оразмерява по двете диаграми: M расте от лагерите към колелото, T е постоянен между двете шпонки. Краят за съединителя и пръстенът зад лагер B не се огъват, а пръстенът и не се усуква – там каналът е безопасен.',
      'A shaft is sized from the two diagrams: M grows from the bearings to the gear, T is constant between the two keys. The coupling end and the ring behind bearing B are not bent, and the ring is not twisted either – its groove is harmless there.',
    ),
    params: [
      { id: 'power', label: L('Предавана мощност P', 'Power carried P'), kind: 'range', min: 0, max: 22, step: 0.5, default: j.cfg.power, format: (v) => `${nb(v, 1)} kW` },
      { id: 'KA', label: L('Коефициент на натоварване KA', 'Service factor KA'), kind: 'range', min: 1, max: 2, step: 0.05, default: 1, format: (v) => nb(v, 2) },
    ],
    evaluate(v, _rpm, angles) {
      const m = stressModel(j, v.power, v.KA);
      const { s } = m;
      const a = angles.shaft ?? 0;
      const ag = angles.gear ?? a;
      const fx = s.F > 0 ? -s.Fr / s.F : 0; // the tooth force in the body frame: local x = −world z
      const fy = s.F > 0 ? -s.Ft / s.F : -1;
      const near = (d: number, w: number): number => Math.exp(-Math.max(0, d) / w);

      const shaftField: StressField = {
        partId: 'shaft',
        allowable: SHAFT_ALLOW,
        stress(p) {
          const [x, y, z] = unturn(p, a);
          const rho = Math.hypot(p[0], p[1]);
          const R = m.radiusAt(z);
          const fibre = rho > 1e-6 ? (p[0] * fx + p[1] * fy) / rho : 0;
          const onKeyway = m.nearKeyway(z) && y > 0 && Math.abs(x) < Math.max(gk.b, COUPLING_KEY.b) / 2 + 3;
          return m.surface(z, fibre, onKeyway) * Math.min(1, rho / R);
        },
      };
      const rf = GEAR_ROOT_D / 2;
      const ra = GEAR_D / 2 + GEAR.m;
      const gearField: StressField = {
        partId: 'gear',
        allowable: ROOT_ALLOW,
        stress(p) {
          // The mesh is behind the shaft: the loaded tooth is on local +x whatever the angle.
          const rho = Math.hypot(p[0], p[1]);
          const ang = Math.atan2(p[1], p[0]);
          const tooth = rho > rf - 3 ? m.rootStress * Math.exp(-((ang / 0.1) ** 2)) * Math.max(0, 1 - Math.max(0, rho - rf) / (ra - rf)) : 0;
          const [x, y] = unturn(p, ag);
          // The bore presses on the key; the keyway corners are notches.
          const keyway = y > 0 && rho < g.d / 2 + gk.t2 + 3 ? s.gearKeyP * near(Math.abs(Math.abs(x) - gk.b / 2), 1.5) : 0;
          return Math.max(tooth, keyway, 0.08 * s.gearKeyP * near(rho - g.d / 2, 4));
        },
      };
      const keyField = (partId: string, pKey: number, b: number): StressField => ({
        partId,
        allowable: 100,
        stress(p) {
          const [x] = unturn(p, a);
          return Math.max(pKey * near(b / 2 - Math.abs(x), 1), 0.3 * pKey);
        },
      });
      const fields: StressField[] = [shaftField, gearField, keyField('gearKey', s.gearKeyP, gk.b), keyField('couplingKey', s.couplingKeyP, COUPLING_KEY.b)];

      const checks: StrengthCheck[] = [
        {
          label: L('Валът при канала под колелото', 'The shaft at the keyway under the gear'),
          formula: 'σv = √((Kb·σb)² + 3·(Kt·τ)²)',
          stress: m.gearKeywayPeak,
          limit: SHAFT_ALLOW,
          unit: 'MPa',
          safety: SHAFT_ALLOW / Math.max(m.gearKeywayPeak, 1e-9),
          required: 1,
          note: L('C45: σbW ≈ 315 MPa, S = 2; Kt = 2,2 (усукване), 1,8 (огъване)', 'C45: σbW ≈ 315 MPa, S = 2; Kt = 2.2 (torsion), 1.8 (bending)'),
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
        {
          label: L('Стъпалата на вала', 'The steps of the shaft'),
          formula: 'σv = √((Kb·σb)² + 3·(Kt·τ)²)',
          stress: m.stepPeak,
          limit: SHAFT_ALLOW,
          unit: 'MPa',
          safety: SHAFT_ALLOW / Math.max(m.stepPeak, 1e-9),
          required: 1,
        },
        {
          label: L('Петата на зъба', 'The tooth root'),
          formula: 'σF = Ft·YF / (b·m)',
          stress: m.rootStress,
          limit: ROOT_ALLOW,
          unit: 'MPa',
          safety: ROOT_ALLOW / Math.max(m.rootStress, 1e-9),
          required: 1,
          note: L('42CrMo4: σF_доп ≈ 300 MPa; YF = 2,6 при z = 27', '42CrMo4: σF_allow ≈ 300 MPa; YF = 2.6 for z = 27'),
        },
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
      if (!warnings.length && s.T > 0) {
        const worst = m.couplingKeywayPeak >= m.gearKeywayPeak ? L('краят при канала на съединителя', 'the end at the coupling keyway') : L('валът при канала под колелото', 'the shaft at the keyway under the gear');
        warnings.push({
          level: 'ok',
          text: L(
            `Всички проверки минават. Най-натоварено е ${worst.bg}: ${nb(Math.max(m.couplingKeywayPeak, m.gearKeywayPeak), 0)} MPa. Тънкият край носи само усукване τ, но с канала σv = √3·2,2·τ – почти четири пъти повече.`,
            `Every check passes. The most loaded is ${worst.en}: ${Math.max(m.couplingKeywayPeak, m.gearKeywayPeak).toFixed(0)} MPa. The thin end carries only torsion τ, but with its keyway σv = √3·2.2·τ – nearly four times as much.`,
          ),
        });
      }
      const values = [
        { label: L('Момент KA·T', 'Torque KA·T'), value: `${nb(s.T, 1)} N·m` },
        { label: L('Огъващ момент под колелото', 'Bending moment under the gear'), value: `${nb(s.M, 1)} N·m` },
        { label: L('Огъване / усукване под колелото (без канал)', 'Bending / torsion under the gear (no keyway)'), value: `${nb(s.sigmaB, 1)} / ${nb(s.tau, 1)} MPa` },
        { label: L('Усукване на края ø30', 'Torsion of the ø30 end'), value: `${nb(s.tauEnd, 1)} MPa` },
        { label: L('Най-голямо σv по вала', 'Largest σv on the shaft'), value: `${nb(m.shaftPeak, 0)} MPa` },
        { label: L('Петата на зъба σF', 'Tooth root σF'), value: `${nb(m.rootStress, 0)} MPa` },
      ];
      return { fields, checks, plots: [diagramPlot(j, m), shaftPlot(j, m)], values, warnings };
    },
  };
}
