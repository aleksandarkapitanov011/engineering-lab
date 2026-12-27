/**
 * Stress view of the worm gearbox: analytical fields painted on the parts (beam theory with notch factors at the
 * keyways, the contact stress of DIN 3996 at the mesh, the pressure on the keys – not a finite element solution).
 *
 * The power goes from the motor into the hollow end of the worm, through the thread into the bronze rim, through the
 * fitted bolts into the hub, through its key into the wheel shaft and out through the output key. Along the way the
 * worm is bent by the three mesh forces between its bearings – and the axial force, r₁ above the axis, adds a jump to
 * the bending moment at the mesh – and the wheel shaft by the same forces at the hub. The contact of the flanks is the
 * limit: the steel worm is hardened, the bronze is not, so the bronze sets the size of the gearbox.
 *
 * The scene gives the points in the frame of each body, not turned with it (the worm: local z along the world x,
 * local y = world y; the wheel: local = world − (0, a, 0)): the mesh stands still there.
 */
import type { LabWarning, LText, StressDef, StressField, StressPlot, StrengthCheck, Vec3 } from '../../core/types';
import { lt } from '../../i18n';
import { KEY_P_ALLOWED, wormLoads, type WormLoads } from './loads';
import { HUB_KEY, OUT_KEY, R1, WHEEL_BRG, WHEEL_SHAFT, WORM_BRG, WORM_L, WORM_SHAFT, type WormDrive } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');
const ne = (v: number, d = 0): string => v.toFixed(d);

/** Stress concentration at the end of a keyway (bending, torsion). */
export const KT = { bending: 1.8, torsion: 2.2 };
/** Allowed equivalent stress of the shafts against fatigue (as for the other shafts of the library), MPa. */
export const STEEL_ALLOW = 160;
/** The case-hardened flank of the worm (16MnCr5): its allowed contact stress, MPa (ISO 6336, estimated). */
export const WORM_FLANK_ALLOW = 1500;

type Seg = [number, number, number][];
const dOf = (table: Seg, z: number, inside?: (z: number) => number | null): number => {
  const v = inside?.(z);
  if (v) return v;
  for (const [a, b, d] of table) if (z >= a && z <= b) return d;
  return table[table.length - 1][2];
};
const ramp = (z: number, a: number, b: number): number => Math.min(1, Math.max(0, (z - a) / (b - a)));

/** A shaft between two bearings at ±s with the mesh load at 0: bending moment (vertical, horizontal) at z, N·mm. */
function shaftMoment(R: [Vec3, Vec3], s0: number, s1: number, vertical: 0 | 1, horizontal: 0 | 1 | 2, z: number): number {
  if (z <= s0 || z >= s1) return 0;
  // From the near bearing: the reaction times the lever (the mesh couple makes the two sides differ).
  const [Ri, lever] = z < 0 ? [R[0], z - s0] : [R[1], s1 - z];
  return Math.hypot(Ri[vertical] * lever, Ri[horizontal] * lever);
}

export function stressModel(d: WormDrive, power: number) {
  const s: WormLoads = wormLoads(d.cfg, power);
  const P = d.pair;
  // The worm: local z = world x; the reactions act in world y (vertical) and world z (horizontal).
  const wormD = (z: number): number => dOf(WORM_SHAFT, z, (x) => (Math.abs(x) <= WORM_L / 2 ? P.df1 : null));
  const wormM = (z: number): number => shaftMoment(s.worm.R, WORM_BRG.in, WORM_BRG.out, 1, 2, z);
  // The torque enters along the key of the hollow end and leaves through the thread.
  const wormT = (z: number): number => s.T1 * ramp(z, -200, -124) * (1 - ramp(z, -WORM_L / 2, WORM_L / 2));
  const wormAt = (z: number): number => {
    const dd = wormD(z);
    const W = (Math.PI * dd ** 3) / 32;
    const sigma = wormM(z) / W;
    const tau = (wormT(z) * 1000) / (2 * W);
    return Math.sqrt(sigma * sigma + 3 * tau * tau);
  };
  // The wheel shaft: local z = world z; reactions in world x (horizontal) and y (vertical).
  const hubKey: [number, number] = [-HUB_KEY.L / 2, HUB_KEY.L / 2];
  const outKey: [number, number] = [OUT_KEY.z - OUT_KEY.L / 2, OUT_KEY.z + OUT_KEY.L / 2];
  const wheelM = (z: number): number => shaftMoment(s.wheel.R, WHEEL_BRG.b, WHEEL_BRG.a, 1, 0, z);
  const wheelT = (z: number): number => s.T2 * ramp(z, hubKey[0], hubKey[1]) * (1 - ramp(z, outKey[0], outKey[1]));
  const wheelAt = (z: number, onKeyway: boolean): number => {
    const dd = dOf(WHEEL_SHAFT, z);
    const W = (Math.PI * dd ** 3) / 32;
    const sigma = wheelM(z) / W;
    const tau = (wheelT(z) * 1000) / (2 * W);
    const ends = [...hubKey, ...outKey].map((k) => Math.exp(-(((z - k) / 3) ** 2)));
    const w = onKeyway ? Math.max(...ends, (z > hubKey[0] && z < hubKey[1]) || (z > outKey[0] && z < outKey[1]) ? 0.55 : 0) : 0;
    return Math.sqrt(((1 + (KT.bending - 1) * w) * sigma) ** 2 + 3 * ((1 + (KT.torsion - 1) * w) * tau) ** 2);
  };
  const peak = (f: (z: number) => number, z0: number, z1: number): number => {
    let m = 0;
    for (let i = 0; i <= 600; i++) m = Math.max(m, f(z0 + ((z1 - z0) * i) / 600));
    return m;
  };
  const wormPeak = peak(wormAt, -200, 222);
  const wheelPeak = Math.max(
    peak((z) => wheelAt(z, false), -92, 200),
    peak((z) => wheelAt(z, true), hubKey[0] - 4, hubKey[1] + 4),
    peak((z) => wheelAt(z, true), outKey[0] - 4, outKey[1] + 4),
  );
  const sigmaH = power > 0 ? s.sigmaH : 0;
  const links: { name: LText; value: number; limit: number }[] = [
    { name: L('червяк вал', 'worm shaft'), value: wormPeak, limit: STEEL_ALLOW },
    { name: L('фланк червяк', 'worm flank'), value: sigmaH, limit: WORM_FLANK_ALLOW },
    { name: L('фланк бронз', 'bronze flank'), value: sigmaH, limit: d.sigmaHG },
    { name: L('шпонка главина', 'hub key'), value: s.hubKeyP, limit: KEY_P_ALLOWED },
    { name: L('вал колело', 'wheel shaft'), value: wheelPeak, limit: STEEL_ALLOW },
    { name: L('шпонка изход', 'output key'), value: s.outKeyP, limit: KEY_P_ALLOWED },
  ];
  return { s, P, wormD, wormM, wormAt, wormPeak, wheelM, wheelAt, wheelPeak, hubKey, outKey, sigmaH, links };
}

type Model = ReturnType<typeof stressModel>;

function unturn(p: Vec3, angle: number): Vec3 {
  const c = Math.cos(-angle);
  const sn = Math.sin(-angle);
  return [c * p[0] - sn * p[1], sn * p[0] + c * p[1], p[2]];
}

const GREY = '#9aa6b2';

function axes(ctx: CanvasRenderingContext2D, w: number, h: number, pad: { l: number; r: number; t: number; b: number }, y0: number): void {
  ctx.strokeStyle = GREY;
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

/** The utilisation of every link the power passes, from the worm to the output end. */
function pathPlot(m: Model): StressPlot {
  return {
    label: L('Пътят на мощността: натоварване / допустимо', 'The path of the power: load / allowed'),
    draw(ctx, w, h, colour) {
      const pad = { l: 40, r: 10, t: 24, b: 40 };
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
        ctx.fillStyle = GREY;
        ctx.textAlign = 'center';
        ctx.fillText(`${nb(100 * u, 0)} %`, x + slot * 0.32, Y(u) - 4);
        lt(l.name)
          .split(' ')
          .forEach((wd, r) => ctx.fillText(wd, x + slot * 0.32, h - pad.b + 14 + 12 * r));
      });
      hline(ctx, pad.l, w - pad.r, Y(1), '#ff5a3c', '100 %');
      axes(ctx, w, h, pad, Y(0));
      ctx.fillStyle = GREY;
      ctx.textAlign = 'left';
      ctx.fillText(lt(L('натоварване / допустимо', 'load / allowed')), pad.l + 4, pad.t - 10);
    },
  };
}

/** The bending moment along the worm: the jump at the mesh is the moment r₁·F_a1 of the axial force. */
function wormMomentPlot(m: Model): StressPlot {
  return {
    label: L('Огъващ момент по червяка', 'Bending moment along the worm'),
    draw(ctx, w, h) {
      const pad = { l: 46, r: 12, t: 24, b: 30 };
      const x0 = WORM_BRG.in - 20;
      const x1 = WORM_BRG.out + 20;
      const top = Math.max(1, ...Array.from({ length: 201 }, (_, i) => m.wormM(x0 + ((x1 - x0) * i) / 200))) * 1.2;
      const X = (x: number): number => pad.l + ((x - x0) / (x1 - x0)) * (w - pad.l - pad.r);
      const Y = (v: number): number => h - pad.b - (v / top) * (h - pad.t - pad.b);
      ctx.clearRect(0, 0, w, h);
      ctx.font = '11px system-ui, sans-serif';
      // The threaded length shaded.
      ctx.fillStyle = 'rgba(255,176,32,0.12)';
      ctx.fillRect(X(-WORM_L / 2), pad.t, X(WORM_L / 2) - X(-WORM_L / 2), h - pad.t - pad.b);
      ctx.strokeStyle = '#ff9a3c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i <= 400; i++) {
        const x = x0 + ((x1 - x0) * i) / 400;
        const v = m.wormM(x);
        if (i) ctx.lineTo(X(x), Y(v));
        else ctx.moveTo(X(x), Y(v));
      }
      ctx.stroke();
      ctx.lineWidth = 1;
      const mL = m.wormM(-1e-6);
      const mR = m.wormM(1e-6);
      ctx.fillStyle = GREY;
      ctx.textAlign = 'right';
      ctx.fillText(`${nb(mL / 1000, 0)} N·m`, X(0) - 4, Y(mL) - 4);
      ctx.textAlign = 'left';
      ctx.fillText(`${nb(mR / 1000, 0)} N·m`, X(0) + 4, Y(mR) - 4);
      ctx.textAlign = 'center';
      for (const [x, t] of [
        [WORM_BRG.in, '30211'],
        [0, lt(L('зацепване', 'mesh'))],
        [WORM_BRG.out, '30208'],
      ] as [number, string][])
        ctx.fillText(t, X(x), h - pad.b + 14);
      axes(ctx, w, h, pad, Y(0));
      ctx.textAlign = 'left';
      ctx.fillText(lt(L('M, N·m – от двигателя към вентилатора', 'M, N·m – from the motor to the fan')), pad.l + 4, pad.t - 10);
    },
  };
}

export function createStress(d: WormDrive): StressDef {
  return {
    title: L('Напрежения по пътя на мощността', 'Stresses along the path of the power'),
    intro: L(
      'Цветовете са изчислени по теорията на гредите с коефициенти на концентрация при шпонковите канали, по контактното напрежение на DIN 3996 в зацепването и по натиска върху шпонките – не по метода на крайните елементи. Мощността минава от двигателя в кухия край на червяка, през нарезката в бронзовия венец, през болтовете в главината, през шпонката във вала на колелото и навън. Червякът е закален, бронзът не – затова фланкът на бронза определя размера на редуктора.',
      'The colours are worked out from beam theory with stress concentration factors at the keyways, from the contact stress of DIN 3996 at the mesh and from the pressure on the keys – not by finite elements. The power goes from the motor into the hollow end of the worm, through the thread into the bronze rim, through the bolts into the hub, through its key into the wheel shaft and out. The worm is hardened, the bronze is not – so the bronze flank sets the size of the gearbox.',
    ),
    plotsTitle: L('Графики', 'Plots'),
    note: L(
      `Контактът: σ_H = 4/π·√(p_m*·T₂·E_red / a³) по DIN 3996, допустимото σ_HG = ${nb(d.sigmaHG, 0)} MPa за бронза при v_s = ${nb(d.vs, 2)} m/s и 25 000 h. Осовата сила F_a1, приложена r₁ = ${R1} mm над оста на червяка, прави скок в огъващия момент при зацепването – r₁·F_a1. Валовете: σv = √(σ² + 3·τ²), K_t = ${nb(KT.bending, 1)} / ${nb(KT.torsion, 1)} в края на шпонковите канали.`,
      `The contact: σ_H = 4/π·√(p_m*·T₂·E_red / a³) to DIN 3996, the allowed σ_HG = ${ne(d.sigmaHG, 0)} MPa for the bronze at v_s = ${ne(d.vs, 2)} m/s and 25,000 h. The axial force F_a1, acting r₁ = ${R1} mm above the worm axis, makes a jump in the bending moment at the mesh – r₁·F_a1. The shafts: σv = √(σ² + 3·τ²), K_t = ${ne(KT.bending, 1)} / ${ne(KT.torsion, 1)} at the ends of the keyways.`,
    ),
    params: [{ id: 'power', label: L('Предавана мощност P', 'Power carried P'), kind: 'range', min: 0, max: 11, step: 0.25, default: d.cfg.power, format: (v) => `${nb(v, 2)} kW` }],
    evaluate(v, _rpm, angles) {
      const power = v.power ?? d.cfg.power;
      const m = stressModel(d, power);
      const { s, P } = m;
      const aW = angles.wheel ?? 0;
      const b2 = P.b2;
      // The worm: the shaft by its bending and torsion, the flank at the mesh by the contact (on its own scale).
      const wormField: StressField = {
        partId: 'worm',
        allowable: STEEL_ALLOW,
        stress(p) {
          const rho = Math.hypot(p[0], p[1]);
          const z = p[2];
          const shaft = m.wormAt(z) * Math.min(1, rho / (m.wormD(z) / 2));
          if (Math.abs(z) < 16 && p[1] > R1 - 8 && Math.abs(p[0]) < b2 / 2) {
            const spot = Math.exp(-((z / 10) ** 2) - ((p[0] / (b2 / 2)) ** 2) * 1.5);
            return Math.max(shaft, (m.sigmaH / WORM_FLANK_ALLOW) * STEEL_ALLOW * spot);
          }
          return shaft;
        },
      };
      // The rim: the contact on the teeth in the mesh, little elsewhere.
      const rimField: StressField = {
        partId: 'rim',
        allowable: d.sigmaHG,
        stress(p) {
          const r = Math.hypot(p[0], p[1]);
          if (r < P.df2 / 2 - 2) return 6;
          const x = p[0];
          const below = p[1] < 0;
          const spot = below ? Math.exp(-((x / 14) ** 2) - ((p[2] / (b2 / 2)) ** 2) * 1.2) : 0;
          return 6 + m.sigmaH * spot;
        },
      };
      const wheelShaftField: StressField = {
        partId: 'wheelShaft',
        allowable: STEEL_ALLOW,
        stress(p) {
          const rho = Math.hypot(p[0], p[1]);
          const z = p[2];
          const [x, y] = unturn(p, aW);
          const key = z < 40 ? HUB_KEY : OUT_KEY;
          const onKeyway = y > 0 && Math.abs(x) < key.b / 2 + 3;
          return m.wheelAt(z, onKeyway) * Math.min(1, rho / (dOf(WHEEL_SHAFT, z) / 2));
        },
      };
      const keyField = (partId: string, P0: number): StressField => ({ partId, allowable: KEY_P_ALLOWED, stress: () => P0 });
      const fields: StressField[] = [wormField, rimField, wheelShaftField, keyField('hubKey', s.hubKeyP)];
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
        check(
          L('Фланкът на бронза (питинг)', 'The bronze flank (pitting)'),
          'σ_H = 4/π·√(p_m*·T₂·E_red / a³)',
          m.sigmaH,
          d.sigmaHG,
          'MPa',
          L(`σ_HG = σ_Hlim·Z_h·Z_v·Z_s при v_s = ${nb(d.vs, 2)} m/s`, `σ_HG = σ_Hlim·Z_h·Z_v·Z_s at v_s = ${ne(d.vs, 2)} m/s`),
        ),
        check(L(`Червякът (ø${nb(P.df1, 0)} в дъното на нарезката)`, `The worm (ø${ne(P.df1, 0)} at the root of the thread)`), 'σv = √(σb² + 3·τ²)', m.wormPeak, STEEL_ALLOW, 'MPa'),
        check(L('Валът на колелото', 'The wheel shaft'), 'σv = √((K_t·σb)² + 3·(K_t·τ)²)', m.wheelPeak, STEEL_ALLOW, 'MPa'),
        check(L(`Шпонката на главината ${HUB_KEY.b} × ${HUB_KEY.h}`, `The hub key ${HUB_KEY.b} × ${HUB_KEY.h}`), 'p = 2·T₂ / (d·(h − t₁)·l)', s.hubKeyP, KEY_P_ALLOWED, 'MPa'),
        check(L(`Изходящата шпонка ${OUT_KEY.b} × ${OUT_KEY.h}`, `The output key ${OUT_KEY.b} × ${OUT_KEY.h}`), 'p = 2·T₂ / (d·(h − t₁)·l)', s.outKeyP, KEY_P_ALLOWED, 'MPa'),
      ];
      const on = power > 0;
      const warnings: LabWarning[] = [];
      for (const c of checks)
        if (c.safety < c.required && on)
          warnings.push({ level: 'error', text: L(`${c.label.bg}: S = ${nb(c.safety, 2)} < 1.`, `${c.label.en}: S = ${ne(c.safety, 2)} < 1.`) });
      if (!warnings.length && on) {
        const u = m.links.map((l) => l.value / l.limit);
        const top = u.indexOf(Math.max(...u));
        warnings.push({
          level: 'ok',
          text: L(
            `Всички проверки минават. Най-натоварено е звеното „${m.links[top].name.bg}“ – ${nb(100 * u[top], 0)} % от допустимото. Червякът е огънат с ${nb(m.wormPeak, 0)} MPa – валът е дебел заради коравината (огъването разваля зацепването), не заради якостта.`,
            `Every check passes. The most loaded link is the ${m.links[top].name.en} – ${ne(100 * u[top], 0)} % of the allowed. The worm is bent with ${ne(m.wormPeak, 0)} MPa – the shaft is thick for stiffness (bending spoils the mesh), not for strength.`,
          ),
        });
      }
      const values = [
        { label: L('Контакт σ_H / допустимо за бронза', 'Contact σ_H / allowed for the bronze'), value: `${nb(m.sigmaH, 0)} / ${nb(d.sigmaHG, 0)} MPa` },
        { label: L('Огъване на червяка при зацепването: отляво / отдясно', 'Bending of the worm at the mesh: left / right'), value: `${nb(m.wormM(-1e-6) / 1000, 0)} / ${nb(m.wormM(1e-6) / 1000, 0)} N·m` },
        { label: L('Скокът r₁·F_a1 (във вертикалната равнина)', 'The jump r₁·F_a1 (in the vertical plane)'), value: `${nb((R1 * s.forces.Fa1) / 1000, 0)} N·m` },
        { label: L('σv: червяк / вал на колелото', 'σv: worm / wheel shaft'), value: `${nb(m.wormPeak, 1)} / ${nb(m.wheelPeak, 1)} MPa` },
        { label: L('Огъване на вала на колелото при главината', 'Bending of the wheel shaft at the hub'), value: `${nb(Math.max(m.wheelM(-1e-6), m.wheelM(1e-6)) / 1000, 0)} N·m` },
        { label: L('Шпонки: главина / изход', 'Keys: hub / output'), value: `${nb(s.hubKeyP, 0)} / ${nb(s.outKeyP, 0)} MPa` },
        { label: L('Огъване на червяка (провисване)', 'Deflection of the worm'), value: `${nb(d.deflection * 1000 * (power / d.cfg.power), 0)} / ${nb(d.deflectionLimit * 1000, 0)} µm` },
      ];
      return { fields, checks, plots: [pathPlot(m), wormMomentPlot(m)], values, warnings };
    },
  };
}
