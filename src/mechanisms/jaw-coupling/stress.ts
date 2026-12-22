/**
 * Stress view of the jaw coupling: analytical fields painted on the parts (beam theory with notch factors and the
 * pressure on the legs, not a finite element solution).
 *
 * The torque passes a chain of links: the motor shaft (torsion, and bending from the misalignment force), key A,
 * the jaws of hub A (cantilevers bent by the leg force), the spider legs (pressure), the jaws of hub B, key B and the
 * pump shaft. Each link is checked against its own limit. The spider should be the weakest one – it is cheap to
 * change and it protects the steel parts – but in this drive key B in the thin pump shaft is used more.
 *
 * The scene gives the points in the frame of each body (local z = world x, local y = up, local x = −world z), not
 * turned with it: the misalignment force stands still, the jaws, legs and keyways are found by turning the points
 * back by the body angle.
 */
import type { LabWarning, LText, StressDef, StressField, StressPlot, StrengthCheck, Vec3 } from '../../core/types';
import { lt } from '../../i18n';
import { legLoads, legStiffness, isDriving } from './closeup';
import { loadOf } from './forces';
import { BORE, COUPLING, JAW_H, KEY_MOTOR, KEY_PUMP, OVERLAP, P_ALLOW_KEY, RM, X, type CouplingJoint } from './params';
import { JAWS_A, JAWS_B, LEGS } from './parts';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');
const deg = Math.PI / 180;

/** Stress concentration at the surface: the root of a jaw (r ≈ 1.5), the end of the keyway in the shafts. */
export const KT = { jawRoot: 1.8, keywayBending: 1.8, keywayTorsion: 2.2 };
/** Allowed equivalent stress of the C45 hubs and shafts against fatigue (σbW ≈ 0.45·Rm, safety 2). */
export const STEEL_ALLOW = 160;
/** Where the leg force acts on a jaw: the middle of the overlap of the jaw and the leg. */
export const JAW = {
  /** Length of a jaw from the hub face to its tip. */
  length: COUPLING.E - COUPLING.s,
  /** Thickness of a jaw across the turn on the mean radius. */
  thickness: RM * COUPLING.jawDeg * deg,
  /** Lever of the leg force about the root of the jaw. */
  arm: X.spider0 + ((X.jawA - X.spider0) / 2) - X.hubA1,
};
/** Where the motor and the pump shafts are held: the bearing at the motor shoulder and at the pump step. */
const BEARING_AT = { motor: X.motorShoulder, pump: X.pumpStep };

/** Everything the fields, the checks and the plots need for the power P (kW), KA and the offset (mm). */
export function stressModel(j: CouplingJoint, power: number, KA: number, radial: number) {
  const s = loadOf(j, power, KA, radial);
  const T = s.T * 1000;
  const e = s.cfg.radial;
  const k = legStiffness(s);
  /** The pressure the spider takes at this temperature: the rated one divided by St. */
  const pAllow = s.pRated / s.St;
  /** The largest pressure on a driving leg over a turn. */
  const pMax = (k * (s.squeeze + e)) / (JAW_H * OVERLAP);
  /** Bending of a jaw at its root under the largest leg force, with the notch of the root fillet. */
  const Wjaw = (JAW_H * JAW.thickness ** 2) / 6;
  const jawRoot = (KT.jawRoot * k * (s.squeeze + e) * JAW.arm) / Wjaw;
  /**
   * A shaft: torsion where the torque runs (it builds up along the key), bending from the misalignment force at the
   * middle of the hub, which falls to zero at the bearing; the keyway raises both at its ends.
   */
  const shaft = (d: number, hubMid: number, bearing: number, key0: number, key1: number, side: 1 | -1) => {
    const W = (Math.PI * d ** 3) / 32;
    const torqueAt = (z: number): number => {
      // The motor shaft carries T up to the key and passes it on along the key; the pump shaft the other way.
      const t = Math.min(1, Math.max(0, (z - key0) / (key1 - key0)));
      return T * (side > 0 ? 1 - t : t);
    };
    /** The hub is overhung: the moment grows from the hub to the bearing and dies out inside the machine. */
    const momentAt = (z: number): number => {
      const a = Math.abs(bearing - hubMid);
      const dist = side > 0 ? hubMid - z : z - hubMid;
      if (dist <= 0) return 0;
      if (dist <= a) return s.Fmis * dist;
      return s.Fmis * a * Math.max(0, 1 - (dist - a) / 60);
    };
    const surface = (z: number, fibre: number, onKeyway: boolean): number => {
      const sigma = momentAt(z) / W;
      const tau = torqueAt(z) / (2 * W);
      const end = Math.max(Math.exp(-(((z - key0) / 2) ** 2)), Math.exp(-(((z - key1) / 2) ** 2)));
      const inside = z > key0 && z < key1 ? 0.55 : 0;
      const w = onKeyway ? Math.max(end, inside) : 0;
      return Math.sqrt(((1 + (KT.keywayBending - 1) * w) * sigma * fibre) ** 2 + 3 * ((1 + (KT.keywayTorsion - 1) * w) * tau) ** 2);
    };
    let peak = 0;
    const z0 = Math.min(bearing, hubMid) - 10;
    const z1 = Math.max(bearing, hubMid) + 10;
    for (let i = 0; i <= 400; i++) {
      const z = z0 + ((z1 - z0) * i) / 400;
      peak = Math.max(peak, surface(z, 1, z > key0 - 4 && z < key1 + 4));
    }
    return { d, torqueAt, momentAt, surface, peak };
  };
  const keyA = [X.keyA - KEY_MOTOR.L / 2, X.keyA + KEY_MOTOR.L / 2] as const;
  const keyB = [X.keyB - KEY_PUMP.L / 2, X.keyB + KEY_PUMP.L / 2] as const;
  const motorShaft = shaft(BORE.motor, X.keyA, BEARING_AT.motor, keyA[0], keyA[1], 1);
  const pumpShaft = shaft(BORE.pump, X.keyB, BEARING_AT.pump, keyB[0], keyB[1], -1);
  /** The links of the chain, from the motor to the pump, each as its stress over its limit. */
  const links: { name: LText; value: number; limit: number; unit: string }[] = [
    { name: L('вал на двигателя', 'motor shaft'), value: motorShaft.peak, limit: STEEL_ALLOW, unit: 'MPa' },
    { name: L('шпонка A', 'key A'), value: s.keyMotorP, limit: P_ALLOW_KEY, unit: 'MPa' },
    { name: L('гърбици A', 'jaws A'), value: jawRoot, limit: STEEL_ALLOW, unit: 'MPa' },
    { name: L('звезда', 'spider'), value: pMax, limit: pAllow, unit: 'MPa' },
    { name: L('гърбици B', 'jaws B'), value: jawRoot, limit: STEEL_ALLOW, unit: 'MPa' },
    { name: L('шпонка B', 'key B'), value: s.keyPumpP, limit: P_ALLOW_KEY, unit: 'MPa' },
    { name: L('вал на помпата', 'pump shaft'), value: pumpShaft.peak, limit: STEEL_ALLOW, unit: 'MPa' },
  ];
  return { s, e, k, pAllow, pMax, jawRoot, motorShaft, pumpShaft, keyA, keyB, links };
}

type Model = ReturnType<typeof stressModel>;

/** Turns a point of the body frame back by the body angle: the material point. */
function unturn(p: Vec3, angle: number): Vec3 {
  const c = Math.cos(-angle);
  const s = Math.sin(-angle);
  return [c * p[0] - s * p[1], s * p[0] + c * p[1], p[2]];
}

/** Angle difference wrapped to −π…π. */
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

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

/** The utilisation of every link the torque passes: the spider is meant to be the weakest. */
function chainPlot(m: Model): StressPlot {
  return {
    label: L('Използване на всяко звено по пътя на момента', 'Utilisation of every link the torque passes'),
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
        const words = lt(l.name).split(' ');
        words.forEach((wd, r) => ctx.fillText(wd, x + slot * 0.32, h - pad.b + 14 + 12 * r));
      });
      hline(ctx, pad.l, w - pad.r, Y(1), '#ff5a3c', '100 %');
      axes(ctx, w, h, pad, Y(0));
      ctx.fillStyle = '#9aa6b2';
      ctx.textAlign = 'left';
      ctx.fillText(lt(L('напрежение / допустимо', 'stress / allowed')), pad.l + 4, pad.t - 10);
    },
  };
}

/** The pressure on one driving leg over a turn: constant without an offset, a wave with one. */
function legPlot(m: Model): StressPlot {
  return {
    label: L('Натиск по един носещ крак за един оборот', 'Pressure on one driving leg over one turn'),
    draw(ctx, w, h) {
      const pad = { l: 40, r: 12, t: 24, b: 34 };
      const area = JAW_H * OVERLAP;
      const top = Math.max(m.pAllow, m.pMax) * 1.18;
      const X0 = (d: number): number => pad.l + (d / 360) * (w - pad.l - pad.r);
      const Y = (v: number): number => h - pad.b - (v / top) * (h - pad.t - pad.b);
      ctx.clearRect(0, 0, w, h);
      ctx.font = '11px system-ui, sans-serif';
      ctx.strokeStyle = '#ff9a3c';
      ctx.fillStyle = 'rgba(255,154,60,0.25)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(X0(0), Y(0));
      for (let d = 0; d <= 360; d += 2) ctx.lineTo(X0(d), Y(legLoads(m.s, m.e, d * deg - LEGS[0])[0] / area));
      ctx.lineTo(X0(360), Y(0));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.lineWidth = 1;
      hline(ctx, pad.l, w - pad.r, Y(m.pAllow), '#ff5a3c', lt(L(`допустимо ${nb(m.pAllow, 2)} MPa`, `allowed ${m.pAllow.toFixed(2)} MPa`)));
      axes(ctx, w, h, pad, Y(0));
      ctx.fillStyle = '#9aa6b2';
      ctx.textAlign = 'center';
      for (const d of [0, 90, 180, 270, 360]) ctx.fillText(`${d}°`, X0(d), h - pad.b + 14);
      ctx.textAlign = 'left';
      ctx.fillText(lt(L('p, MPa – мястото на крака в оборота', 'p, MPa – where the leg is in the turn')), pad.l + 4, pad.t - 10);
    },
  };
}

export function createStress(j: CouplingJoint): StressDef {
  return {
    title: L('Напрежения по пътя на момента', 'Stresses along the path of the torque'),
    intro: L(
      'Цветовете са изчислени по теорията на гредите с коефициенти на концентрация и по натиска върху краката, а не с истински метод на крайните елементи. Моментът минава през верига: вал на двигателя, шпонка A, гърбиците на главина A, краката на звездата, гърбиците на главина B, шпонка B и вал на помпата. Звездата трябва да е най-слабото звено: тя е евтина, сменя се за минути и пази стоманените части. Тук обаче шпонка B в тънкия вал ø32 на помпата е по-натоварена от звездата – при претоварване първо ще се смачка нейният канал. Затова шпонките се проверяват отделно от каталожния момент на съединителя. Гърбиците са къси и дебели конзоли – напрежението в корена им е малко. Разминаването огъва и двата вала с въртящо се огъване.',
      'The colours are worked out from beam theory with stress concentration factors and from the pressure on the legs, not by a real finite element method. The torque passes a chain: the motor shaft, key A, the jaws of hub A, the spider legs, the jaws of hub B, key B and the pump shaft. The spider should be the weakest link: it is cheap, it is changed in minutes and it protects the steel parts. Here, though, key B in the thin ø32 pump shaft is used more than the spider – an overload would crush its keyway first. That is why the keys are checked apart from the catalogue torque of the coupling. The jaws are short, thick cantilevers – the stress at their root is small. The offset bends both shafts, and the bending turns with them.',
    ),
    plotsTitle: L('Графики', 'Plots'),
    note: L(
      `Допустимият натиск по краката е натискът при T_KN, разделен на температурния коефициент St. За стоманата е взето ${STEEL_ALLOW} MPa (C45 срещу умора със запас 2), за шпонките – ${P_ALLOW_KEY} MPa.`,
      `The allowed pressure on the legs is the pressure at T_KN divided by the temperature factor St. For the steel ${STEEL_ALLOW} MPa is used (C45 against fatigue with a safety of 2), for the keys ${P_ALLOW_KEY} MPa.`,
    ),
    params: [
      { id: 'power', label: L('Предавана мощност P', 'Power carried P'), kind: 'range', min: 0, max: 22, step: 0.5, default: j.cfg.power, format: (v) => `${nb(v, 1)} kW` },
      { id: 'KA', label: L('Коефициент на режима KA', 'Operating factor KA'), kind: 'range', min: 1, max: 2, step: 0.05, default: 1, format: (v) => nb(v, 2) },
      { id: 'radial', label: L('Радиално разминаване ΔKr', 'Radial offset ΔKr'), kind: 'range', min: 0, max: 0.4, step: 0.01, default: j.cfg.radial, format: (v) => `${nb(v, 2)} mm` },
    ],
    evaluate(v, _rpm, angles) {
      const m = stressModel(j, v.power, v.KA, v.radial);
      const { s } = m;
      const a = angles.motor ?? 0;
      const aS = angles.spider ?? a;
      const aP = angles.pump ?? a;
      const area = JAW_H * OVERLAP;
      const near = (d: number, w: number): number => Math.exp(-Math.max(0, d) / w);

      /** The legs carry their own pressure, the ring little; a leg is loaded most on the face towards its jaw A. */
      const spiderField: StressField = {
        partId: 'spider',
        allowable: m.pAllow,
        stress(p) {
          const q = legLoads(s, m.e, aS);
          const [x, y] = unturn(p, aS);
          const rho = Math.hypot(x, y);
          if (rho < COUPLING.jawRi - 0.5) return 0.08 * m.pMax;
          const th = Math.atan2(y, x);
          let i = 0;
          for (let k = 1; k < LEGS.length; k++) if (Math.abs(wrap(th - LEGS[k])) < Math.abs(wrap(th - LEGS[i]))) i = k;
          const side = wrap(th - LEGS[i]) / (30 * deg);
          // The face pressed by the jaw: behind the driving legs, in front of the others.
          const towards = isDriving(i) ? -side : side;
          return (q[i] / area) * (0.85 + 0.3 * Math.max(0, towards));
        },
      };
      /** A hub: its jaws bent by the leg forces (the most at the root, on the faces across the turn), the keyway. */
      const hubField = (partId: string, jaws: number[], ahead: 1 | -1, face: number, tipDir: 1 | -1, angle: number, pKey: number, bore: number, keyB: number): StressField => ({
        partId,
        allowable: STEEL_ALLOW,
        stress(p) {
          const [x, y, z] = unturn(p, angle);
          const q = legLoads(s, m.e, aS);
          const rho = Math.hypot(x, y);
          const th = Math.atan2(y, x);
          // How far the point stands out of the hub face towards the spider.
          const out = (z - face) * tipDir;
          let value = 0.03 * STEEL_ALLOW;
          if (out > -1.5 && rho > COUPLING.jawRi - 1) {
            let best = jaws[0];
            for (const ja of jaws) if (Math.abs(wrap(th - ja)) < Math.abs(wrap(th - best))) best = ja;
            const legIndex = LEGS.findIndex((l) => Math.abs(wrap(l - best - ahead * 30 * deg)) < 1e-6);
            const F = legIndex >= 0 ? q[legIndex] : 0;
            const off = Math.abs(wrap(th - best)) / ((COUPLING.jawDeg / 2) * deg);
            const fibre = off <= 1.1 ? Math.min(1, off) : 0;
            const arm = Math.max(0, JAW.arm - Math.max(0, out));
            const root = 1 + (KT.jawRoot - 1) * Math.exp(-Math.max(0, out) / 1.5);
            value = Math.max(value, (root * F * arm * fibre) / ((JAW_H * JAW.thickness ** 2) / 6));
          }
          // The key presses on the side of the keyway in the bore (the key on top, +y).
          if (rho < bore / 2 + 6 && y > 0) value = Math.max(value, pKey * near(Math.abs(x) - keyB / 2, 1.5) * near(rho - bore / 2, 2));
          return value;
        },
      });
      const shaftField = (partId: string, sh: Model['motorShaft'], angle: number, key: readonly [number, number], keyB: number): StressField => ({
        partId,
        allowable: STEEL_ALLOW,
        stress(p) {
          const z = p[2];
          const rho = Math.hypot(p[0], p[1]);
          const R = sh.d / 2;
          // The misalignment force stands still (pump high: the motor shaft pulled up), so the bending fibre is y.
          const fibre = rho > 1e-6 ? p[1] / rho : 0;
          const [x, y] = unturn(p, angle);
          const onKeyway = z > key[0] - 4 && z < key[1] + 4 && y > 0 && Math.abs(x) < keyB / 2 + 3;
          return sh.surface(z, fibre, onKeyway) * Math.min(1, rho / R);
        },
      });
      const keyField = (partId: string, pKey: number, width: number, angle: number): StressField => ({
        partId,
        allowable: P_ALLOW_KEY,
        stress(p) {
          const [x] = unturn(p, angle);
          return Math.max(pKey * near(width / 2 - Math.abs(x), 1), 0.3 * pKey);
        },
      });
      const fields: StressField[] = [
        spiderField,
        hubField('hubA', JAWS_A, 1, X.hubA1, 1, a, s.keyMotorP, BORE.motor, KEY_MOTOR.b),
        hubField('hubB', JAWS_B, -1, X.hubB0, -1, aP, s.keyPumpP, BORE.pump, KEY_PUMP.b),
        shaftField('motorShaft', m.motorShaft, a, m.keyA, KEY_MOTOR.b),
        shaftField('pumpShaft', m.pumpShaft, aP, m.keyB, KEY_PUMP.b),
        keyField('keyA', s.keyMotorP, KEY_MOTOR.b, a),
        keyField('keyB', s.keyPumpP, KEY_PUMP.b, aP),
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
        check(
          L('Краката на звездата (натиск)', 'The spider legs (pressure)'),
          'p = k·(s + ΔKr) / (h·l) ≤ p_KN / St',
          m.pMax,
          m.pAllow,
          'MPa',
          L(`St = ${nb(s.St, 2)} при ${s.cfg.tempC} °C`, `St = ${s.St.toFixed(2)} at ${s.cfg.tempC} °C`),
        ),
        check(L('Коренът на гърбица (огъване)', 'The root of a jaw (bending)'), 'σ = Kt·F·a / (h·t²/6)', m.jawRoot, STEEL_ALLOW, 'MPa'),
        check(L('Шпонка A (натиск)', 'Key A (pressure)'), 'p = 2·T / (d·(h − t1)·lw)', s.keyMotorP, P_ALLOW_KEY, 'MPa'),
        check(L('Шпонка B (натиск)', 'Key B (pressure)'), 'p = 2·T / (d·(h − t1)·lw)', s.keyPumpP, P_ALLOW_KEY, 'MPa'),
        check(L(`Валът на двигателя ø${BORE.motor}`, `The motor shaft ø${BORE.motor}`), 'σv = √(σb² + 3·τ²)', m.motorShaft.peak, STEEL_ALLOW, 'MPa'),
        check(L(`Валът на помпата ø${BORE.pump}`, `The pump shaft ø${BORE.pump}`), 'σv = √(σb² + 3·τ²)', m.pumpShaft.peak, STEEL_ALLOW, 'MPa'),
      ];
      const on = v.power > 0;
      const warnings: LabWarning[] = [];
      if (on)
        for (const c of checks)
          if (c.safety < c.required)
            warnings.push({
              level: 'error',
              text: L(`${c.label.bg}: S = ${nb(c.safety, 2)} < ${nb(c.required, 2)}.`, `${c.label.en}: S = ${c.safety.toFixed(2)} < ${c.required.toFixed(2)}.`),
            });
      if (!warnings.length && on) {
        const u = m.links.map((l) => l.value / l.limit);
        const weakest = u.indexOf(Math.max(...u));
        const w = m.links[weakest];
        warnings.push({
          level: 'ok',
          text: L(
            `Всички проверки минават. Най-натоварено е звеното „${w.name.bg}“ – ${nb(100 * u[weakest], 0)} % от допустимото. Гърбиците са използвани само ${nb((100 * m.jawRoot) / STEEL_ALLOW, 0)} %: стоманата е много по-здрава от звездата.`,
            `Every check passes. The most loaded link is the ${w.name.en} – ${(100 * u[weakest]).toFixed(0)} % of the allowed. The jaws are used only ${((100 * m.jawRoot) / STEEL_ALLOW).toFixed(0)} %: the steel is much stronger than the spider.`,
          ),
        });
        if (weakest !== 3)
          warnings.push({
            level: 'info',
            text: L(
              `Звездата е използвана ${nb(100 * u[3], 0)} %, а „${w.name.bg}“ – ${nb(100 * u[weakest], 0)} %: при претоварване първо ще поддаде стоманена част, а не евтината звезда. Каталожният момент на съединителя не проверява шпонките и валовете.`,
              `The spider is used ${(100 * u[3]).toFixed(0)} % and the ${w.name.en} ${(100 * u[weakest]).toFixed(0)} %: an overload would damage a steel part first, not the cheap spider. The catalogue torque of the coupling does not check the keys and the shafts.`,
            ),
          });
      }
      const values = on
        ? [
            { label: L('Момент KA·T', 'Torque KA·T'), value: `${nb(s.T, 1)} N·m` },
            { label: L('Натиск по крак: най-голям / допустим', 'Pressure on a leg: largest / allowed'), value: `${nb(m.pMax, 2)} / ${nb(m.pAllow, 2)} MPa` },
            { label: L('Огъване в корена на гърбица', 'Bending at the root of a jaw'), value: `${nb(m.jawRoot, 1)} MPa` },
            { label: L('Рамо на силата на крака', 'Lever of the leg force'), value: `${nb(JAW.arm, 1)} mm` },
            { label: L('Сила от разминаването', 'Force from the offset'), value: `${nb(s.Fmis, 0)} N` },
            {
              label: L('Огъващ момент във валовете при лагерите', 'Bending moment in the shafts at the bearings'),
              value: `${nb(m.motorShaft.momentAt(BEARING_AT.motor + 1e-6) / 1000, 1)} / ${nb(m.pumpShaft.momentAt(BEARING_AT.pump - 1e-6) / 1000, 1)} N·m`,
            },
            { label: L('σv във валовете: двигател / помпа', 'σv in the shafts: motor / pump'), value: `${nb(m.motorShaft.peak, 1)} / ${nb(m.pumpShaft.peak, 1)} MPa` },
          ]
        : [{ label: L('Момент', 'Torque'), value: '0 N·m' }];
      return { fields, checks, plots: [chainPlot(m), legPlot(m)], values, warnings };
    },
  };
}
