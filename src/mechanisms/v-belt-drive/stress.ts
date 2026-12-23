/**
 * Stress view of the V-belt drive: analytical fields painted on the parts (beam theory with notch factors, the
 * tension and the bending of the belt, Lamé's thick ring for the pulley hubs – not a finite element solution).
 *
 * The power runs along a chain: the motor shaft end (torsion, and bending from the pull of the belts), the taper bush
 * that grips it by friction, the cast-iron hub of the pulley (its bore pressed outwards by the bush), the belts
 * (tension F/A, plus bending where they run round a pulley – more on the small one), the grip on the small pulley, the
 * bush and the shaft of the fan (bending from the pull between the pulley and the front bearing, the impeller behind
 * the rear one), and the front bearing. Each link is checked against its own limit.
 *
 * The scene gives the points in the frame of each body (the motor body at the origin, the fan body at the fan
 * axis), not turned with it: the pull of the belts stands still, the keyways are found by turning the points back
 * by the body angle. The belts are part of the motor body, so their points are in world coordinates.
 */
import type { LabWarning, LText, StressDef, StressField, StressPlot, StrengthCheck, Vec3 } from '../../core/types';
import { lt } from '../../i18n';
import { tensionLoop, type LoopPoint } from './closeup';
import { BELT_AREA, IMPELLER, MOTOR_FR, beltState, bushGrip, hoopStress, type V2 } from './loads';
import { BELT_Z, BORE, BUSH, KEY_FAN, KEY_MOTOR, PILLOW_Z, START_RATIO, type Drive } from './params';
import { PULLEY_HUB_R } from './parts';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');

/** Stress concentration at the end of a keyway. */
export const KT = { keywayBending: 1.8, keywayTorsion: 2.2 };
/** Allowed equivalent stress of the C45 shafts against fatigue (as for the other shafts of the library), MPa. */
export const STEEL_ALLOW = 160;
/** Allowed tension of the grey cast-iron hub (EN-GJL-250: Rm 250 MPa, safety 3), MPa. */
export const IRON_ALLOW = 80;
/** Allowed pressure on the cast-iron bush, MPa. */
export const BUSH_ALLOW = 150;
/** Peak stress of an SPA belt for a long life (tension plus bending; estimated, for the colour scale), MPa. */
export const BELT_ALLOW = 12;
/** Torques of the bush screws: too little, the catalogue’s, too much (N·m). */
export const SCREW_TORQUES = [10, 20, 30];
/** Density of grey cast iron, kg/m³ (for the stress of the spinning rim). */
const RHO_IRON = 7200;

/** A shaft loaded by forces (in the xy plane) at stations along z; the moment is taken from the +z side. */
function shaftOf(d: number, loads: { z: number; F: V2 }[], torque: (z: number) => number, keys: [number, number], keyB: number, z0: number, z1: number) {
  const W = (Math.PI * d ** 3) / 32;
  const momentAt = (z: number): V2 => {
    const m: V2 = [0, 0];
    for (const l of loads)
      if (l.z > z) {
        m[0] += l.F[0] * (l.z - z);
        m[1] += l.F[1] * (l.z - z);
      }
    return m;
  };
  /** Equivalent stress at the surface at z, on the fibre in the direction u (unit, xy), on the keyway or not. */
  const surface = (z: number, u: V2, onKeyway: boolean): number => {
    const m = momentAt(z);
    const sigma = (m[0] * u[0] + m[1] * u[1]) / W;
    const tau = (torque(z) * 1000) / (2 * W);
    const end = Math.max(Math.exp(-(((z - keys[0]) / 2) ** 2)), Math.exp(-(((z - keys[1]) / 2) ** 2)));
    const inside = z > keys[0] && z < keys[1] ? 0.55 : 0;
    const w = onKeyway ? Math.max(end, inside) : 0;
    return Math.sqrt(((1 + (KT.keywayBending - 1) * w) * sigma) ** 2 + 3 * ((1 + (KT.keywayTorsion - 1) * w) * tau) ** 2);
  };
  let peak = 0;
  for (let i = 0; i <= 600; i++) {
    const z = z0 + ((z1 - z0) * i) / 600;
    const m = momentAt(z);
    const l = Math.hypot(m[0], m[1]);
    const u: V2 = l > 1e-9 ? [m[0] / l, m[1] / l] : [0, 1];
    peak = Math.max(peak, surface(z, u, z > keys[0] - 4 && z < keys[1] + 4));
  }
  return { d, W, keys, keyB, momentAt, surface, peak, torque };
}

/** Everything the fields, the checks and the plots need for the power P (kW), the tension k·T₀ and the bush screws. */
export function stressModel(d: Drive, power: number, k: number, screwTorque: number) {
  const s = beltState(d, power, k);
  const loop = tensionLoop(s, 6);
  const bendOf = (q: LoopPoint): number => (q.on === 'motor' ? s.bend1 : q.on === 'fan' ? s.bend2 : 0);
  const beltSigma = (q: LoopPoint): number => Math.max(0, q.T) / BELT_AREA + bendOf(q);
  const beltPeak = Math.max(...loop.map(beltSigma));
  // The motor shaft: the pull at the pulley, held by the motor’s front bearing inside the shoulder.
  const keyM: [number, number] = [BELT_Z - KEY_MOTOR.L / 2, BELT_Z + KEY_MOTOR.L / 2];
  const keyF: [number, number] = [BELT_Z - KEY_FAN.L / 2, BELT_Z + KEY_FAN.L / 2];
  const ramp = (z: number, a: number, b: number): number => Math.min(1, Math.max(0, (b - z) / (b - a)));
  const zBear = -MOTOR_FR.bearing;
  const reactM: V2 = [-s.onMotor[0], -s.onMotor[1]];
  const motorShaft = shaftOf(BORE.motor, [{ z: BELT_Z, F: s.onMotor }, { z: zBear, F: reactM }], (z) => s.T1 * ramp(z, keyM[0], keyM[1]), keyM, KEY_MOTOR.b, zBear, 80);
  // The fan shaft: the pull at the pulley, the two bearings, the impeller hanging behind; the torque from the key to the hub.
  const fanLoads = [
    { z: BELT_Z, F: s.onFan },
    { z: PILLOW_Z[0], F: s.RA },
    { z: PILLOW_Z[1], F: s.RB },
    { z: IMPELLER.z, F: s.W },
  ];
  const fanShaft = shaftOf(BORE.fan, fanLoads, (z) => (z > -480 ? s.T2 * ramp(z, keyF[0], keyF[1]) : 0), keyF, KEY_FAN.b, -480, 80);
  // The bushes and the cast-iron hubs they press.
  const bush1 = bushGrip(screwTorque, BORE.motor);
  const bush2 = bushGrip(screwTorque, BORE.fan);
  const ri = (BUSH.D - (BUSH.L / 2) * Math.tan((BUSH.halfAngleDeg * Math.PI) / 180)) / 2;
  const hub = hoopStress(bush1.pTaper, ri, PULLEY_HUB_R);
  const rim = (RHO_IRON * s.v ** 2) / 1e6;
  const links: { name: LText; value: number; limit: number }[] = [
    { name: L('вал двигател', 'motor shaft'), value: motorShaft.peak, limit: STEEL_ALLOW },
    { name: L('втулка 1', 'bush 1'), value: s.T1, limit: bush1.T },
    { name: L('главини', 'hubs'), value: hub, limit: IRON_ALLOW },
    { name: L('ремъци', 'belts'), value: beltPeak, limit: BELT_ALLOW },
    { name: L('сцепление', 'grip'), value: s.Fu, limit: Math.max(s.FuMax, 1e-9) },
    { name: L('втулка 2', 'bush 2'), value: s.T2, limit: bush2.T },
    { name: L('вал вентилатор', 'fan shaft'), value: fanShaft.peak, limit: STEEL_ALLOW },
  ];
  return { d1: d.cfg.d1, d2: d.cfg.d2, s, loop, beltSigma, beltPeak, motorShaft, fanShaft, bush1, bush2, ri, hub, rim, links, screwTorque };
}

type Model = ReturnType<typeof stressModel>;

/** Turns a point of the body frame back by the body angle: the material point. */
function unturn(p: Vec3, angle: number): Vec3 {
  const c = Math.cos(-angle);
  const sn = Math.sin(-angle);
  return [c * p[0] - sn * p[1], sn * p[0] + c * p[1], p[2]];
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

/** The utilisation of every link the power passes, from the motor to the fan. */
function chainPlot(m: Model): StressPlot {
  return {
    label: L('Използване на всяко звено по пътя на мощността', 'Utilisation of every link the power passes'),
    draw(ctx, w, h, colour) {
      const pad = { l: 40, r: 12, t: 24, b: 40 };
      const top = Math.max(1.15, ...m.links.map((l) => (l.value / l.limit) * 1.1));
      const n = m.links.length;
      const slot = (w - pad.l - pad.r) / n;
      const Y = (v: number): number => h - pad.b - (v / top) * (h - pad.t - pad.b);
      ctx.clearRect(0, 0, w, h);
      ctx.font = '11px system-ui, sans-serif';
      m.links.forEach((l, i) => {
        const u = l.value / l.limit;
        const x = pad.l + slot * i + slot * 0.18;
        ctx.fillStyle = colour(Math.min(1, u));
        ctx.fillRect(x, Y(u), slot * 0.64, Y(0) - Y(u));
        ctx.fillStyle = '#9aa6b2';
        ctx.textAlign = 'center';
        ctx.fillText(`${nb(100 * u, 0)} %`, x + slot * 0.32, Y(u) - 4);
        lt(l.name)
          .split(' ')
          .forEach((wd, r) => ctx.fillText(wd, x + slot * 0.32, h - pad.b + 14 + 12 * r));
      });
      hline(ctx, pad.l, w - pad.r, Y(1), '#ff5a3c', '100 %');
      axes(ctx, w, h, pad, Y(0));
      ctx.fillStyle = '#9aa6b2';
      ctx.textAlign = 'left';
      ctx.fillText(lt(L('натоварване / допустимо', 'load / allowed')), pad.l + 4, pad.t - 10);
    },
  };
}

/** The stress in a belt round the loop: F/A along the strands, plus the bending over each pulley. */
function beltPlot(m: Model): StressPlot {
  return {
    label: L('Напрежение в ремъка по обиколката', 'Stress in the belt round the loop'),
    draw(ctx, w, h) {
      const pad = { l: 40, r: 12, t: 24, b: 34 };
      const total = m.loop[m.loop.length - 1].s;
      const top = Math.max(BELT_ALLOW, m.beltPeak) * 1.15;
      const X = (s: number): number => pad.l + (s / total) * (w - pad.l - pad.r);
      const Y = (v: number): number => h - pad.b - (v / top) * (h - pad.t - pad.b);
      ctx.clearRect(0, 0, w, h);
      ctx.font = '11px system-ui, sans-serif';
      // The pulleys shaded under the curve.
      for (const on of ['motor', 'fan'] as const) {
        const pts = m.loop.filter((q) => q.on === on);
        if (!pts.length) continue;
        ctx.fillStyle = on === 'motor' ? 'rgba(255,176,32,0.12)' : 'rgba(63,140,255,0.12)';
        ctx.fillRect(X(pts[0].s), pad.t, X(pts[pts.length - 1].s) - X(pts[0].s), h - pad.t - pad.b);
        ctx.fillStyle = '#9aa6b2';
        ctx.textAlign = 'center';
        ctx.fillText(`ø${on === 'motor' ? m.d1 : m.d2}`, (X(pts[0].s) + X(pts[pts.length - 1].s)) / 2, h - pad.b + 14);
      }
      // Tension alone (dashed) and with the bending (full).
      ctx.strokeStyle = '#9aa6b2';
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      m.loop.forEach((q, i) => (i ? ctx.lineTo(X(q.s), Y(q.T / BELT_AREA)) : ctx.moveTo(X(q.s), Y(q.T / BELT_AREA))));
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = '#ff9a3c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      m.loop.forEach((q, i) => (i ? ctx.lineTo(X(q.s), Y(m.beltSigma(q))) : ctx.moveTo(X(q.s), Y(m.beltSigma(q)))));
      ctx.stroke();
      ctx.lineWidth = 1;
      hline(ctx, pad.l, w - pad.r, Y(BELT_ALLOW), '#ff5a3c', lt(L(`допустимо ${BELT_ALLOW} MPa`, `allowed ${BELT_ALLOW} MPa`)));
      axes(ctx, w, h, pad, Y(0));
      ctx.fillStyle = '#9aa6b2';
      ctx.textAlign = 'left';
      ctx.fillText(lt(L('σ, MPa – по посоката на движение', 'σ, MPa – along the running direction')), pad.l + 4, pad.t - 10);
    },
  };
}

export function createStress(d: Drive): StressDef {
  return {
    title: L('Напрежения по пътя на мощността', 'Stresses along the path of the power'),
    intro: L(
      'Цветовете са изчислени по теорията на гредите с коефициенти на концентрация, по опъването и огъването на ремъка и по формулата на Ламе за дебел пръстен – не с истински метод на крайните елементи. Мощността минава през верига: вал на двигателя, конусна втулка, чугунена главина, ремъци, сцеплението по малката шайба, втулката и валът на вентилатора. Най-натоварени са ремъците – и сцеплението им по малката шайба, и самата гума там, където опънатият клон завива по нея. Стоманените валове почти не усещат мощността – огъва ги силата на опъването, не моментът. Чугунената главина се натоварва от втулката, а не от ремъците: пренатегнатите винтове пукат главината.',
      'The colours are worked out from beam theory with stress concentration factors, from the tension and the bending of the belt and from Lamé’s formula for a thick ring – not by a real finite element method. The power passes a chain: the motor shaft, the taper bush, the cast-iron hub, the belts, the grip on the small pulley, the bush and the shaft of the fan. The belts are used most – both their grip on the small pulley and the rubber itself where the tight strand runs round it. The steel shafts hardly feel the power – it is the pull of the tension that bends them, not the torque. The cast-iron hub is loaded by the bush, not by the belts: screws tightened too hard crack the hub.',
    ),
    plotsTitle: L('Графики', 'Plots'),
    note: L(
      `Ремъкът: σ = F/A + E·h/d, A = ${nb(BELT_AREA, 0)} mm²; ${BELT_ALLOW} MPa е приблизителна граница за дълъг живот. Валовете: C45, ${STEEL_ALLOW} MPa срещу умора със запас 2. Главината: сив чугун, ${IRON_ALLOW} MPa на опън (Rm 250, запас 3). Втулката държи с триене – колкото момент предава, преди да се завърти по вала.`,
      `The belt: σ = F/A + E·h/d, A = ${BELT_AREA.toFixed(0)} mm²; ${BELT_ALLOW} MPa is a rough limit for a long life. The shafts: C45, ${STEEL_ALLOW} MPa against fatigue with a safety of 2. The hub: grey cast iron, ${IRON_ALLOW} MPa in tension (Rm 250, safety 3). The bush grips by friction – the torque it passes before it turns on the shaft.`,
    ),
    params: [
      { id: 'power', label: L('Предавана мощност P', 'Power carried P'), kind: 'range', min: 0, max: 15, step: 0.5, default: d.cfg.power, format: (v) => `${nb(v, 1)} kW` },
      { id: 'k', label: L('Опъване T / T₀', 'Tension T / T₀'), kind: 'range', min: 0.5, max: 2, step: 0.05, default: 1, format: (v) => `${nb(v, 2)}·T₀` },
      {
        id: 'screw',
        label: L('Винтове на втулките', 'Screws of the bushes'),
        kind: 'choice',
        options: SCREW_TORQUES,
        default: BUSH.screwTorque,
        format: (v) => `${v} N·m`,
        hint: L(`По каталог ${BUSH.screwTorque} N·m`, `${BUSH.screwTorque} N·m in the catalogue`),
      },
    ],
    evaluate(v, _rpm, angles) {
      const m = stressModel(d, v.power, v.k, v.screw ?? BUSH.screwTorque);
      const { s } = m;
      const aM = angles.motor ?? 0;
      const aF = angles.fan ?? 0;
      // The belts: the nearest point of the loop gives the force and whether the belt is bent there.
      const beltField: StressField = {
        partId: 'belts',
        allowable: BELT_ALLOW,
        stress(p) {
          let best = m.loop[0];
          let dist = Infinity;
          for (const q of m.loop) {
            const dd = (q.p[0] - p[0]) ** 2 + (q.p[1] - p[1]) ** 2;
            if (dd < dist) {
              dist = dd;
              best = q;
            }
          }
          return m.beltSigma(best);
        },
      };
      const shaftField = (partId: string, sh: Model['motorShaft'], angle: number): StressField => ({
        partId,
        allowable: STEEL_ALLOW,
        stress(p) {
          const rho = Math.hypot(p[0], p[1]);
          const u: V2 = rho > 1e-6 ? [p[0] / rho, p[1] / rho] : [0, 0];
          const [x, y] = unturn(p, angle);
          const onKeyway = p[2] > sh.keys[0] - 4 && p[2] < sh.keys[1] + 4 && y > 0 && Math.abs(x) < sh.keyB / 2 + 3;
          return sh.surface(p[2], u, onKeyway) * Math.min(1, rho / (sh.d / 2));
        },
      });
      /** The hub of a pulley: the hoop stress from the bush falls outwards; the spinning rim carries ρ·v². */
      const pulleyField = (partId: string): StressField => ({
        partId,
        allowable: IRON_ALLOW,
        stress(p) {
          const r = Math.hypot(p[0], p[1]);
          if (r < PULLEY_HUB_R + 0.5) return hoopStress(m.bush1.pTaper, m.ri, PULLEY_HUB_R, Math.max(r, m.ri));
          return m.rim + 0.04 * IRON_ALLOW;
        },
      });
      const bushField = (partId: string, g: Model['bush1']): StressField => ({ partId, allowable: BUSH_ALLOW, stress: () => Math.max(g.pTaper, g.pBore) });
      const fields: StressField[] = [
        beltField,
        shaftField('motorShaft', m.motorShaft, aM),
        // The fan shaft’s points are in the frame of its body, at the fan axis.
        shaftField('fanShaft', m.fanShaft, aF),
        pulleyField('pulley1'),
        pulleyField('pulley2'),
        bushField('bush1', m.bush1),
        bushField('bush2', m.bush2),
      ];
      const check = (label: LText, formula: string, stress: number, limit: number, unit: string, note?: LText): StrengthCheck => ({
        label,
        formula,
        stress,
        limit,
        unit,
        safety: limit / Math.max(stress, 1e-9),
        required: 1,
        ...(note ? { note } : {}),
      });
      const checks: StrengthCheck[] = [
        check(L('Ремъците (опън и огъване)', 'The belts (tension and bending)'), 'σ = F₁/A + E·h/d₁', m.beltPeak, BELT_ALLOW, 'MPa', L(`Огъване по ø${d.cfg.d1}: ${nb(s.bend1, 1)} MPa`, `Bending over ø${d.cfg.d1}: ${s.bend1.toFixed(1)} MPa`)),
        check(L(`Валът на двигателя ø${BORE.motor}`, `The motor shaft ø${BORE.motor}`), 'σv = √(σb² + 3·τ²)', m.motorShaft.peak, STEEL_ALLOW, 'MPa'),
        check(L(`Валът на вентилатора ø${BORE.fan}`, `The fan shaft ø${BORE.fan}`), 'σv = √(σb² + 3·τ²)', m.fanShaft.peak, STEEL_ALLOW, 'MPa'),
        check(
          L('Чугунената главина (опън по обиколката)', 'The cast-iron hub (hoop tension)'),
          'σθ = p·(ro² + ri²)/(ro² − ri²)',
          m.hub,
          IRON_ALLOW,
          'MPa',
          L(`p = ${nb(m.bush1.pTaper, 1)} MPa от втулката`, `p = ${m.bush1.pTaper.toFixed(1)} MPa from the bush`),
        ),
        check(L('Втулката на двигателя (сцепление)', 'The motor bush (grip)'), 'T ≤ μ·N·d/2', s.T1, m.bush1.T, 'N·m'),
        check(L('Втулката на вентилатора (сцепление)', 'The fan bush (grip)'), 'T ≤ μ·N·d/2', s.T2, m.bush2.T, 'N·m'),
      ];
      const on = v.power > 0;
      const warnings: LabWarning[] = [];
      for (const c of checks)
        if (c.safety < c.required && (on || c.unit === 'MPa'))
          warnings.push({
            level: 'error',
            text: L(`${c.label.bg}: S = ${nb(c.safety, 2)} < ${nb(c.required, 2)}.`, `${c.label.en}: S = ${c.safety.toFixed(2)} < ${c.required.toFixed(2)}.`),
          });
      if (m.hub > IRON_ALLOW)
        warnings.push({
          level: 'error',
          text: L(
            `Винтовете с ${m.screwTorque} N·m вкарват втулката твърде дълбоко: конусът разпъва главината с ${nb(m.hub, 0)} MPa, а сивият чугун не понася опън – главината се пука по дължина, често чак след седмици. Затяга се с ключ с динамометър, на два-три пъти, и не повече от каталога.`,
            `With ${m.screwTorque} N·m the screws drive the bush too deep: the taper spreads the hub with ${m.hub.toFixed(0)} MPa, and grey cast iron does not take tension – the hub cracks along its length, often only weeks later. The screws are tightened with a torque wrench, in two or three rounds, and no more than the catalogue says.`,
          ),
        });
      if (m.screwTorque < BUSH.screwTorque)
        warnings.push({
          level: 'warn',
          text: L(
            `Втулката държи ${nb(m.bush1.T, 0)} N·m – повече от ${nb(s.T1 * START_RATIO, 0)} N·m при пускане, но слабо натиснатата втулка се разклаща от вибрациите, шпонката поема удари и шайбата започва да „гони“ по вала.`,
            `The bush holds ${m.bush1.T.toFixed(0)} N·m – more than the ${(s.T1 * START_RATIO).toFixed(0)} N·m at start, but a bush pressed lightly works loose from the vibration, the key takes knocks and the pulley begins to wobble on the shaft.`,
          ),
        });
      if (!warnings.length && on) {
        const u = m.links.map((l) => l.value / l.limit);
        const top = u.indexOf(Math.max(...u));
        warnings.push({
          level: 'ok',
          text: L(
            `Всички проверки минават. Най-натоварено е звеното „${m.links[top].name.bg}“ – ${nb(100 * u[top], 0)} % от допустимото. Валовете са използвани само ${nb((100 * m.motorShaft.peak) / STEEL_ALLOW, 0)} и ${nb((100 * m.fanShaft.peak) / STEEL_ALLOW, 0)} %: в ремъчната предавка гумата и лагерите работят, стоманата почива.`,
            `Every check passes. The most loaded link is the ${m.links[top].name.en} – ${(100 * u[top]).toFixed(0)} % of the allowed. The shafts are used only ${((100 * m.motorShaft.peak) / STEEL_ALLOW).toFixed(0)} and ${((100 * m.fanShaft.peak) / STEEL_ALLOW).toFixed(0)} %: in a belt drive the rubber and the bearings work, the steel rests.`,
          ),
        });
      }
      const mag = (q: V2): number => Math.hypot(q[0], q[1]);
      const values = [
        { label: L(`Ремък: F₁/A + огъване по ø${d.cfg.d1} = σ_max`, `Belt: F₁/A + bending over ø${d.cfg.d1} = σ_max`), value: `${nb(s.F1 / BELT_AREA, 1)} + ${nb(s.bend1, 1)} = ${nb(m.beltPeak, 1)} MPa` },
        { label: L('Ремък на голямата шайба: огъване', 'Belt on the large pulley: bending'), value: `${nb(s.bend2, 1)} MPa` },
        { label: L('Огъващ момент: вал на двигателя при лагера', 'Bending moment: motor shaft at its bearing'), value: `${nb(mag(m.motorShaft.momentAt(-MOTOR_FR.bearing + 1e-6)) / 1000, 1)} N·m` },
        { label: L('Огъващ момент: вал на вентилатора при предния лагер', 'Bending moment: fan shaft at the front bearing'), value: `${nb(mag(m.fanShaft.momentAt(PILLOW_Z[0] + 1e-6)) / 1000, 1)} N·m` },
        { label: L('σv във валовете: двигател / вентилатор', 'σv in the shafts: motor / fan'), value: `${nb(m.motorShaft.peak, 1)} / ${nb(m.fanShaft.peak, 1)} MPa` },
        { label: L('Втулка: сила на винтовете, натиск', 'Bush: pull of the screws, pressure'), value: `${nb(m.bush1.Fax / 1000, 1)} kN, ${nb(m.bush1.pTaper, 1)} MPa` },
        { label: L('Втулки: държат / предават', 'Bushes: hold / pass'), value: `${nb(m.bush1.T, 0)} / ${nb(s.T1, 0)}; ${nb(m.bush2.T, 0)} / ${nb(s.T2, 0)} N·m` },
        { label: L('Главина: σθ от втулката / венец: ρ·v²', 'Hub: σθ from the bush / rim: ρ·v²'), value: `${nb(m.hub, 0)} / ${nb(m.rim, 1)} MPa` },
      ];
      return { fields, checks, plots: [chainPlot(m), beltPlot(m)], values, warnings };
    },
  };
}
