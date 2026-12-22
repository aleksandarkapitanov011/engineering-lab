/**
 * Stress view of the keyed joint: an analytical stress field painted on the parts (not a finite element
 * solution). The key presses its flanks with a pressure that is not even along it: the shaft twists under the
 * torque while the hub hardly does, so the key carries most at the end where the torque leaves the hub for the
 * shaft (towards the shoulder). The shaft carries the torque that builds up along the key and the bending of the
 * belt pull over its bearing; the keyway end and the shoulder raise both at the surface. The hub is loaded along
 * its keyway flank. Two plots: the pressure along the key and the stress along the shaft surface.
 *
 * The scene gives the points in the frame of the shaft body, turned with it: the fields turn them back by the
 * shaft’s angle to find the key and the keyway, while the belt pull stays downwards in that frame.
 */
import type { LabWarning, LText, StressDef, StressField, StressPlot, StrengthCheck, Vec3 } from '../../core/types';
import { lt } from '../../i18n';
import { loadOf } from './forces';
import { D, KEY, PULLEY, SHOULDER_D, Z, type KeyJoint } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');

/** Stress concentration factors at the surface: the end of an end-milled keyway and the shoulder fillet (r = 1). */
export const KT = { keywayTorsion: 2.2, keywayBending: 1.8, shoulder: 1.8 };
/** Allowed equivalent stress of the C45 shaft against fatigue (σbW ≈ 0.45·Rm = 315 MPa, safety 2). */
export const SHAFT_ALLOW = 160;
const r = D / 2;

/**
 * How unevenly the key bears along its length: share density f(ζ) over the bearing length (ζ = 0 at the end towards
 * the shoulder, 1 at the shaft end), mean 1. The longer the key against the shaft, the more uneven.
 */
export function keyLoadDensity(lw: number): (zeta: number) => number {
  const k = (0.9 * lw) / D;
  const c = k / (1 - Math.exp(-k));
  return (zeta) => c * Math.exp(-k * Math.min(1, Math.max(0, zeta)));
}

/** Everything the fields and the plots need for the power P (kW) and the service factor KA. */
export function stressModel(j: KeyJoint, power: number, KA: number) {
  const s = loadOf(j, power, KA);
  const { z0, z1 } = j.keyway;
  // The bearing part of the key: round ends (form A, C) do not bear.
  const b0 = j.cfg.form === 'A' ? z0 + KEY.b / 2 : z0;
  const b1 = j.cfg.form === 'A' || j.cfg.form === 'C' ? z1 - KEY.b / 2 : z1;
  const f = keyLoadDensity(j.lw);
  const zeta = (z: number): number => (z - b0) / (b1 - b0);
  const inKey = (z: number): boolean => z >= b0 && z <= b1;
  /** Share of the torque already in the shaft at z (the shaft takes it over from the key, from the shaft end inwards). */
  const torqueShare = (z: number): number => {
    if (z <= b0) return 1;
    if (z >= b1) return 0;
    const k = (0.9 * j.lw) / D;
    const t = zeta(z);
    return (Math.exp(-k * t) - Math.exp(-k)) / (1 - Math.exp(-k));
  };
  const pPeak = s.p * f(0);
  const Wt = (Math.PI * D ** 3) / 16;
  const Wb = (Math.PI * D ** 3) / 32;
  const zH = (Z.hub0 + Z.hub1) / 2;
  /** Bending moment of the belt pull (N·mm): overhung from the bearing, taken by the machine at the shaft start. */
  const moment = (z: number): number => {
    const arm = zH - Z.bearing;
    if (z >= zH) return 0;
    if (z >= Z.bearing) return s.Fr * (zH - z);
    return (s.Fr * arm * (z - Z.shaftStart)) / (Z.bearing - Z.shaftStart);
  };
  const radiusAt = (z: number): number => (z > Z.shoulder0 && z < Z.shoulder1 ? SHOULDER_D / 2 : r);
  const bump = (z: number, z0n: number, w: number): number => Math.exp(-(((z - z0n) / w) ** 2));
  /** Stress factors at the surface for torsion and bending at z (the keyway counts where the key lies). */
  const notch = (z: number, onKeyway: boolean): { t: number; b: number } => {
    const sh = Math.max(bump(z, Z.shoulder1, 1.4), bump(z, Z.shoulder0, 1.4));
    let t = 1 + (KT.shoulder - 1) * 0.6 * sh;
    let b = 1 + (KT.shoulder - 1) * sh;
    if (onKeyway) {
      const end = Math.max(bump(z, z0, 2), bump(z, z1, 2));
      const inside = z > z0 && z < z1 ? 0.55 : 0;
      t = Math.max(t, 1 + (KT.keywayTorsion - 1) * Math.max(end, inside));
      b = Math.max(b, 1 + (KT.keywayBending - 1) * Math.max(end, inside));
    }
    return { t, b };
  };
  /** Equivalent stress at the shaft surface at z, at the fibre y (−r…r, the belt pulls towards −y). */
  const shaftSurface = (z: number, y: number, onKeyway: boolean): number => {
    const R = radiusAt(z);
    const tau = (s.T * 1000 * torqueShare(z)) / Wt / (R / r) ** 3;
    const sigma = (moment(z) / Wb / (R / r) ** 3) * (y / R);
    const k = notch(z, onKeyway);
    return Math.sqrt((k.b * sigma) ** 2 + 3 * (k.t * tau) ** 2);
  };
  // The peak at the shaft surface along the shaft (top fibre, the keyway counted where it is).
  let shaftPeak = 0;
  let keywayPeak = 0;
  let shoulderPeak = 0;
  for (let i = 0; i <= 600; i++) {
    const z = Z.shaftStart + (i / 600) * (Z.shaftEnd - Z.shaftStart);
    const v = shaftSurface(z, radiusAt(z), z > z0 - 4 && z < z1 + 4);
    shaftPeak = Math.max(shaftPeak, v);
    if (z > z0 - 4 && z < z1 + 4) keywayPeak = Math.max(keywayPeak, v);
    if (z > Z.shoulder0 - 3 && z < Z.shoulder1 + 3 && !(z > z0 - 4)) shoulderPeak = Math.max(shoulderPeak, v);
  }
  return { s, f, zeta, inKey, b0, b1, pPeak, torqueShare, moment, shaftSurface, shaftPeak, keywayPeak, shoulderPeak };
}

/** Turns a point of the shaft frame back by the shaft angle: the material point (the key on +y). */
function unturn(p: Vec3, angle: number): Vec3 {
  const c = Math.cos(-angle);
  const s = Math.sin(-angle);
  return [c * p[0] - s * p[1], s * p[0] + c * p[1], p[2]];
}

function axes(ctx: CanvasRenderingContext2D, w: number, h: number, pad: { l: number; r: number; t: number; b: number }): void {
  ctx.strokeStyle = '#9aa6b2';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(pad.l, pad.t);
  ctx.lineTo(pad.l, h - pad.b);
  ctx.lineTo(w - pad.r, h - pad.b);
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

/** The pressure along the key: uneven, highest where the torque leaves for the shaft. */
function keyPressurePlot(j: KeyJoint, m: ReturnType<typeof stressModel>): StressPlot {
  return {
    label: L('Натиск по дължината на шпонката', 'Pressure along the key'),
    draw(ctx, w, h, colour) {
      const pad = { l: 40, r: 12, t: 22, b: 34 };
      const top = Math.max(m.pPeak, j.pAllow) * 1.15;
      const X = (z: number): number => pad.l + ((z - j.keyway.z0) / (j.keyway.z1 - j.keyway.z0)) * (w - pad.l - pad.r);
      const Y = (v: number): number => h - pad.b - (v / top) * (h - pad.t - pad.b);
      ctx.clearRect(0, 0, w, h);
      ctx.font = '11px system-ui, sans-serif';
      const n = 160;
      for (let i = 0; i < n; i++) {
        const za = j.keyway.z0 + (i / n) * (j.keyway.z1 - j.keyway.z0);
        const zb = j.keyway.z0 + ((i + 1) / n) * (j.keyway.z1 - j.keyway.z0);
        const zm = (za + zb) / 2;
        const v = m.inKey(zm) ? m.s.p * m.f(m.zeta(zm)) : 0;
        ctx.fillStyle = colour(Math.min(1, v / top));
        ctx.fillRect(X(za), Y(v), X(zb) - X(za) + 0.6, Y(0) - Y(v));
      }
      hline(ctx, pad.l, w - pad.r, Y(j.pAllow), '#ff5a3c', lt(L(`p_доп = ${j.pAllow} MPa`, `p_allow = ${j.pAllow} MPa`)));
      hline(ctx, pad.l, w - pad.r, Y(m.s.p), '#e6edf3', lt(L(`средно ${nb(m.s.p, 1)} MPa`, `mean ${m.s.p.toFixed(1)} MPa`)));
      axes(ctx, w, h, pad);
      ctx.fillStyle = '#9aa6b2';
      ctx.textAlign = 'right';
      for (const v of [0, 50, 100, 150, 200, 250, 300].filter((x) => x <= top)) ctx.fillText(String(v), pad.l - 4, Y(v) + 4);
      ctx.textAlign = 'left';
      ctx.fillText(lt(L('p, MPa', 'p, MPa')), pad.l + 4, pad.t - 8);
      ctx.fillText(lt(L('← към раменото', '← towards the shoulder')), pad.l, h - pad.b + 14);
      ctx.textAlign = 'right';
      ctx.fillText(lt(L('към края на вала →', 'towards the shaft end →')), w - pad.r, h - pad.b + 14);
      ctx.textAlign = 'center';
      ctx.fillText(`L = ${j.cfg.L} mm`, (pad.l + w - pad.r) / 2, h - pad.b + 28);
    },
  };
}

/** The equivalent stress along the shaft surface (top fibre, the keyway taken where it lies). */
function shaftPlot(j: KeyJoint, m: ReturnType<typeof stressModel>): StressPlot {
  const { z0, z1 } = j.keyway;
  return {
    label: L('Напрежение по повърхността на вала', 'Stress along the shaft surface'),
    draw(ctx, w, h, colour) {
      const pad = { l: 40, r: 12, t: 22, b: 34 };
      const top = Math.max(m.shaftPeak, SHAFT_ALLOW) * 1.12;
      const X = (z: number): number => pad.l + ((z - Z.shaftStart) / (Z.shaftEnd - Z.shaftStart)) * (w - pad.l - pad.r);
      const Y = (v: number): number => h - pad.b - (v / top) * (h - pad.t - pad.b);
      ctx.clearRect(0, 0, w, h);
      ctx.font = '11px system-ui, sans-serif';
      const regions: [number, number, LText][] = [
        [Z.bearing - 8, Z.bearing + 8, L('лагер', 'bearing')],
        [Z.shoulder0, Z.shoulder1, L('рамо', 'shoulder')],
        [z0, z1, L('шпонка', 'key')],
      ];
      regions.forEach(([a, b, name], i) => {
        ctx.fillStyle = i % 2 ? 'rgba(154,166,178,0.10)' : 'rgba(154,166,178,0.05)';
        ctx.fillRect(X(a), pad.t, X(b) - X(a), h - pad.t - pad.b);
        ctx.fillStyle = '#9aa6b2';
        ctx.textAlign = 'center';
        ctx.fillText(lt(name), (X(a) + X(b)) / 2, h - pad.b + 14);
      });
      const n = 260;
      for (let i = 0; i < n; i++) {
        const za = Z.shaftStart + (i / n) * (Z.shaftEnd - Z.shaftStart);
        const zb = Z.shaftStart + ((i + 1) / n) * (Z.shaftEnd - Z.shaftStart);
        const zm = (za + zb) / 2;
        const R = zm > Z.shoulder0 && zm < Z.shoulder1 ? SHOULDER_D / 2 : r;
        const v = m.shaftSurface(zm, R, zm > z0 - 4 && zm < z1 + 4);
        ctx.fillStyle = colour(Math.min(1, v / top));
        ctx.fillRect(X(za), Y(v), X(zb) - X(za) + 0.6, Y(0) - Y(v));
      }
      hline(ctx, pad.l, w - pad.r, Y(SHAFT_ALLOW), '#ff5a3c', lt(L(`допустимо ${SHAFT_ALLOW} MPa`, `allowed ${SHAFT_ALLOW} MPa`)));
      axes(ctx, w, h, pad);
      ctx.fillStyle = '#9aa6b2';
      ctx.textAlign = 'right';
      for (const v of [0, 50, 100, 150, 200, 250, 300].filter((x) => x <= top)) ctx.fillText(String(v), pad.l - 4, Y(v) + 4);
      ctx.textAlign = 'left';
      ctx.fillText(lt(L('σv, MPa (горе по вала)', 'σv, MPa (top of the shaft)')), pad.l + 4, pad.t - 8);
    },
  };
}

export function createStress(j: KeyJoint): StressDef {
  const { z0, z1 } = j.keyway;
  const yKey0 = r - KEY.t1;
  return {
    title: L('Напрежения в шпонковото съединение', 'Stresses in the keyed joint'),
    intro: L(
      'Цветовете са изчислени по формули, а не с истински метод на крайните елементи. Шпонката не носи равномерно: валът се усуква под момента, а главината почти не, затова най-много носи краят към раменото, където моментът преминава във вала. Валът носи момента, който се натрупва по шпонката, и огъването от ремъците над лагера; краят на канала и раменото повишават напрежението по повърхността.',
      'The colours are worked out from formulas, not by a real finite element method. The key does not bear evenly: the shaft twists under the torque and the hub hardly does, so the end towards the shoulder, where the torque passes into the shaft, carries most. The shaft carries the torque that builds up along the key and the bending of the belt pull over the bearing; the end of the keyway and the shoulder raise the stress at the surface.',
    ),
    plotsTitle: L('Графики', 'Plots'),
    note: L(
      `Неравномерността расте с дължината: при L = ${j.cfg.L} mm краят носи ${nb(100 * keyLoadDensity(j.lw)(0), 0)} % от средния натиск. Затова шпонка, по-дълга от около 1,5·d, почти не помага.`,
      `The unevenness grows with the length: with L = ${j.cfg.L} mm the end carries ${(100 * keyLoadDensity(j.lw)(0)).toFixed(0)} % of the mean pressure. That is why a key longer than about 1.5·d hardly helps.`,
    ),
    params: [
      {
        id: 'power',
        label: L('Предавана мощност P', 'Power carried P'),
        kind: 'range',
        min: 0,
        max: 30,
        step: 0.5,
        default: j.cfg.power,
        format: (v) => `${nb(v, 1)} kW`,
      },
      {
        id: 'KA',
        label: L('Коефициент на натоварване KA', 'Service factor KA'),
        kind: 'range',
        min: 1,
        max: 2,
        step: 0.05,
        default: 1,
        format: (v) => nb(v, 2),
      },
    ],
    evaluate(v, _rpm, angles) {
      const m = stressModel(j, v.power, v.KA);
      const a = angles.shaft ?? 0;
      const ah = angles.hub ?? a;
      const { s } = m;
      const near = (d: number, w: number): number => Math.exp(-Math.max(0, d) / w);

      const keyField: StressField = {
        partId: 'key',
        allowable: j.pAllow,
        stress(p) {
          const [x, y, z] = unturn(p, a);
          const f = m.inKey(z) ? m.f(m.zeta(z)) : 0.15;
          const hubFlank = y > r ? s.p * f * near(KEY.b / 2 - x, 1.2) : 0;
          const shaftFlank = y < r ? s.pShaft * f * near(x + KEY.b / 2, 1.2) : 0;
          const shear = Math.sqrt(3) * s.tau * f * near(Math.abs(y - r), 0.9);
          return Math.max(hubFlank, shaftFlank, shear, 0.2 * s.tau * f);
        },
      };
      const shaftField: StressField = {
        partId: 'shaft',
        allowable: SHAFT_ALLOW,
        stress(p) {
          const [x, y, z] = unturn(p, a);
          const rho = Math.hypot(p[0], p[1]);
          const R = z > Z.shoulder0 && z < Z.shoulder1 ? SHOULDER_D / 2 : r;
          const depth = Math.min(1, rho / R);
          const onKeyway = z > z0 - 4 && z < z1 + 4 && Math.abs(x) < KEY.b / 2 + 3 && y > 0;
          // The fibre in the bending plane: the belt pulls the shaft down in this frame whatever its angle.
          const surface = m.shaftSurface(z, (p[1] / Math.max(rho, 1e-6)) * R, onKeyway) * depth;
          // The keyway wall the key presses against (−x in the material frame).
          const wall = z >= z0 && z <= z1 && y > yKey0 - 0.5 && y < r + 0.2 ? s.pShaft * (m.inKey(z) ? m.f(m.zeta(z)) : 0) * near(x + KEY.b / 2, 0.8) : 0;
          return Math.max(surface, wall);
        },
      };
      const hubField: StressField = {
        partId: 'pulley',
        allowable: j.pAllow,
        stress(p) {
          const [x, y, z] = unturn(p, ah);
          const rho = Math.hypot(x, y);
          if (rho > PULLEY.hubD / 2 + 0.5) return 3 + 2 * Math.abs(Math.sin(Math.atan2(p[1], p[0]))); // the web and the rim: the belt pull
          const f = z >= z0 && z <= z1 && m.inKey(z) ? m.f(m.zeta(z)) : 0.1;
          const flank = y > r - 0.5 ? s.p * f * near(Math.hypot(x - KEY.b / 2, Math.max(0, y - (yKey0 + KEY.h))), 1.6) : 0;
          // The bore around the key is pressed and the keyway corners are notches.
          const bore = 0.18 * s.p * f * near(rho - r, 3);
          return Math.max(flank, bore);
        },
      };
      const fields: StressField[] = [keyField, shaftField, hubField];

      const checks: StrengthCheck[] = [
        {
          label: L('Шпонката в главината (среден натиск)', 'The key in the hub (mean pressure)'),
          formula: 'p = 2·KA·T / (d·(h − t1)·lw)',
          stress: s.p,
          limit: j.pAllow,
          unit: 'MPa',
          safety: j.pAllow / s.p,
          required: 1,
          note: L(`Краят носи ${nb(m.pPeak, 0)} MPa; p_доп вече отчита неравномерността`, `The end carries ${m.pPeak.toFixed(0)} MPa; p_allow already allows for the unevenness`),
        },
        {
          label: L('Валът при края на канала', 'The shaft at the keyway end'),
          formula: 'σv = √((Kb·σb)² + 3·(Kt·τt)²)',
          stress: m.keywayPeak,
          limit: SHAFT_ALLOW,
          unit: 'MPa',
          safety: SHAFT_ALLOW / m.keywayPeak,
          required: 1,
          note: L('C45: σbW ≈ 315 MPa, S = 2; Kt = 2,2 (усукване), 1,8 (огъване)', 'C45: σbW ≈ 315 MPa, S = 2; Kt = 2.2 (torsion), 1.8 (bending)'),
        },
        {
          label: L('Валът при раменото', 'The shaft at the shoulder'),
          formula: 'σv = √((Kb·σb)² + 3·(Kt·τt)²)',
          stress: m.shoulderPeak,
          limit: SHAFT_ALLOW,
          unit: 'MPa',
          safety: SHAFT_ALLOW / m.shoulderPeak,
          required: 1,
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
      if (!warnings.length) {
        warnings.push({
          level: 'ok',
          text: L(
            `Всички проверки минават. Най-натоварен е краят на шпонката към раменото: ${nb(m.pPeak, 0)} MPa при среден натиск ${nb(s.p, 1)} MPa.`,
            `Every check passes. The end of the key towards the shoulder is loaded most: ${m.pPeak.toFixed(0)} MPa against a mean pressure of ${s.p.toFixed(1)} MPa.`,
          ),
        });
      }
      const values = [
        { label: L('Момент KA·T', 'Torque KA·T'), value: `${nb(s.T, 1)} N·m` },
        { label: L('Среден / най-голям натиск по шпонката', 'Mean / largest pressure on the key'), value: `${nb(s.p, 1)} / ${nb(m.pPeak, 0)} MPa` },
        { label: L('Усукване на вала τt = 16T / (π·d³)', 'Torsion of the shaft τt = 16T / (π·d³)'), value: `${nb((s.T * 1000 * 16) / (Math.PI * D ** 3), 1)} MPa` },
        { label: L('Огъване над лагера σb', 'Bending over the bearing σb'), value: `${nb(m.moment(Z.bearing) / ((Math.PI * D ** 3) / 32), 1)} MPa` },
        { label: L('Най-голямо σv по вала', 'Largest σv on the shaft'), value: `${nb(m.shaftPeak, 0)} MPa` },
      ];
      return { fields, checks, plots: [keyPressurePlot(j, m), shaftPlot(j, m)], values, warnings };
    },
  };
}
