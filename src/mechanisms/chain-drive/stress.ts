/**
 * Stress view of the roller chain drive: analytical fields painted on the parts (beam theory with notch factors, the
 * tension of the link plates with the stress raised round their holes, the pressure in the joints and on the keys,
 * the share of the pull each tooth takes – not a finite element solution).
 *
 * The power runs along a path: the output shaft of the gear unit (torsion, and bending from the pull of the chain
 * between the sprocket and the bearing of the gear unit), the key, the small sprocket (its first teeth in the wrap
 * carry most of the pull), the chain (its link plates pulled by F₁, the pins pressed in the bushes), the large
 * sprocket, its key and the drum shaft (the sprocket hangs in front of the front bearing, the drum between the two
 * bearings is pulled by the conveyor belt).
 *
 * The scene gives the points in the frame of each body (the driver at the origin, the drum body at the drum axis),
 * not turned with it: the pull stands still, the keyways are found by turning the points back by the body angle.
 * The chain is one instanced mesh: its points come in the frame of one link (the joints at x = 0 and x = p), so the
 * field paints every link alike, as the tight side loads it – the most loaded part of the loop.
 */
import type { LabWarning, LText, StressDef, StressField, StressPlot, StrengthCheck, Vec3 } from '../../core/types';
import { lt } from '../../i18n';
import { tensionAt } from './closeup';
import { GEAR_FR, chainState, jointAllowed, toothShare, type V2 } from './loads';
import { BORE, CHAIN, CHAIN_Z, DRUM_SHELL, HUB1, HUB2, KEY_DRUM, KEY_OUT, LOOP, PILLOW_Z, SAG_RATIO, START_RATIO, TOOTH_W, Z1, Z2, type Drive } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');

/** Stress concentration at the end of a keyway, and at the edge of a hole of a link plate in tension. */
export const KT = { keywayBending: 1.8, keywayTorsion: 2.2, plateHole: 2.5 };
/** Allowed equivalent stress of the C45 shafts against fatigue (as for the other shafts of the library), MPa. */
export const STEEL_ALLOW = 160;
/**
 * Allowed pressure on the keys in the steel hubs of the sprockets, MPa: 120 for the even load of a conveyor (Ks = 1;
 * 100–150 in the handbooks for a steel hub) – the other models of the library take 100 for shocks.
 */
export const KEY_ALLOW = 120;
/** Allowed bending at the root of a sprocket tooth (C45, the teeth hardened; estimated, with the impacts), MPa. */
export const TOOTH_ALLOW = 120;

/** The link plates: thickness, and the hole – the bush in the inner plates, the pin in the outer ones (mm). */
const T_IN = (CHAIN.b2 - CHAIN.b1) / 2;
export const PLATES = {
  inner: { t: T_IN, h: CHAIN.h2, hole: 1.4 * CHAIN.d2, z: CHAIN.b1 / 2 + T_IN / 2 },
  outer: { t: CHAIN.t, h: CHAIN.h3, hole: CHAIN.d2, z: CHAIN.b2 / 2 + 0.15 + CHAIN.t / 2 },
};
type Plate = (typeof PLATES)['inner'];

/** Stress in a plate pulled by F (each of the two plates of a link takes half): the most at the edge of a hole. */
export function plateStress(F: number, plate: Plate, fromHole = 0): number {
  const net = (plate.h - plate.hole) * plate.t;
  return ((F / 2) / net) * (1 + (KT.plateHole - 1) * Math.exp(-fromHole / 2));
}

/** The pull that the link plates carry for 15 000 h (the rating of the chain at its speed), N. */
export const plateRatedPull = (d: Drive): number => (1000 * d.rating.linkPlate) / d.v / d.cfg.Ks;
/** The allowed stress of the plates: what that pull gives at the edge of the hole of the more loaded plate. */
export const chainAllow = (d: Drive): number => Math.max(plateStress(plateRatedPull(d), PLATES.inner), plateStress(plateRatedPull(d), PLATES.outer));

/** A shaft of diameter d(z) loaded by forces (in the xy plane) at stations along z; the moment is taken from the +z side. */
function shaftOf(dAt: (z: number) => number, loads: { z: number; F: V2 }[], torque: (z: number) => number, keys: [number, number], keyB: number, z0: number, z1: number) {
  const W = (z: number): number => (Math.PI * dAt(z) ** 3) / 32;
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
    const sigma = (m[0] * u[0] + m[1] * u[1]) / W(z);
    const tau = (torque(z) * 1000) / (2 * W(z));
    const end = Math.max(Math.exp(-(((z - keys[0]) / 2) ** 2)), Math.exp(-(((z - keys[1]) / 2) ** 2)));
    const inside = z > keys[0] && z < keys[1] ? 0.55 : 0;
    const w = onKeyway ? Math.max(end, inside) : 0;
    return Math.sqrt(((1 + (KT.keywayBending - 1) * w) * sigma) ** 2 + 3 * ((1 + (KT.keywayTorsion - 1) * w) * tau) ** 2);
  };
  let peak = 0;
  for (let i = 0; i <= 800; i++) {
    const z = z0 + ((z1 - z0) * i) / 800;
    const m = momentAt(z);
    const l = Math.hypot(m[0], m[1]);
    const u: V2 = l > 1e-9 ? [m[0] / l, m[1] / l] : [0, 1];
    peak = Math.max(peak, surface(z, u, z > keys[0] - 4 && z < keys[1] + 4));
  }
  return { dAt, keys, keyB, momentAt, surface, peak, torque };
}

const ramp = (z: number, a: number, b: number): number => Math.min(1, Math.max(0, (b - z) / (b - a)));

/** Everything the fields, the checks and the plots need for the power P (kW) and the sag. */
export function stressModel(d: Drive, power: number, sag = SAG_RATIO) {
  const s = chainState(d, power, sag);
  const k = power / d.cfg.power;
  // The output shaft: the pull at the sprocket, held by the bearing of the gear unit inside its face.
  const key1: [number, number] = [(HUB1.z0 + HUB1.z1) / 2 - KEY_OUT.L / 2, (HUB1.z0 + HUB1.z1) / 2 + KEY_OUT.L / 2];
  const key2: [number, number] = [(HUB2.z0 + HUB2.z1) / 2 - KEY_DRUM.L / 2, (HUB2.z0 + HUB2.z1) / 2 + KEY_DRUM.L / 2];
  const zBear = -GEAR_FR.bearing;
  const outShaft = shaftOf(() => BORE.out, [{ z: CHAIN_Z, F: s.onSmall }, { z: zBear, F: [-s.onSmall[0], -s.onSmall[1]] }], (z) => s.T1 * ramp(z, key1[0], key1[1]), key1, KEY_OUT.b, zBear, HUB1.z1);
  // The drum shaft: the sprocket in front, the two bearings, the drum on its two end discs between them.
  const disc = [DRUM_SHELL.z1 - 10, DRUM_SHELL.z0 + 10];
  const half: V2 = [(s.onDrum[0] + s.W[0]) / 2, (s.onDrum[1] + s.W[1]) / 2];
  const drumLoads = [
    { z: CHAIN_Z, F: s.onLarge },
    { z: PILLOW_Z[0], F: s.RA },
    { z: disc[0], F: half },
    { z: disc[1], F: half },
    { z: PILLOW_Z[1], F: s.RB },
  ];
  const thick = (z: number): number => (z < DRUM_SHELL.z1 + 30 && z > DRUM_SHELL.z0 - 30 ? 65 : BORE.drum);
  // The torque goes from the key through the shaft to the front disc; the drum passes it on to the belt.
  const drumShaft = shaftOf(thick, drumLoads, (z) => (z > disc[0] ? s.T2 * ramp(z, key2[0], key2[1]) : 0), key2, KEY_DRUM.b, PILLOW_Z[1] - 20, HUB2.z1);
  // The keys: pressure on their sides.
  const key1P = d.keyOutP * k;
  const key2P = d.keyDrumP * k;
  // The chain: the plates pulled by F₁, the joints pressed.
  const plateIn = plateStress(s.F1, PLATES.inner);
  const plateOut = plateStress(s.F1, PLATES.outer);
  const platePeak = Math.max(plateIn, plateOut);
  const allow = chainAllow(d);
  const pa = jointAllowed(d.v);
  // The first tooth in the wrap of each sprocket: the share 1 − q of the difference of the sides.
  const tooth = (z: number): number => {
    const F = (s.F1 - s.F2) * (1 - toothShare(z));
    const sTooth = 0.55 * CHAIN.p; // tooth thickness at the root
    const h = 0.3 * CHAIN.p; // lever of the load from the root
    return (6 * F * h) / (TOOTH_W * sTooth ** 2);
  };
  const tooth1 = tooth(Z1);
  const tooth2 = tooth(Z2);
  const links: { name: LText; value: number; limit: number }[] = [
    { name: L('вал редуктор', 'gear shaft'), value: outShaft.peak, limit: STEEL_ALLOW },
    { name: L('шпонка 1', 'key 1'), value: key1P, limit: KEY_ALLOW },
    { name: L('зъб z₁', 'tooth z₁'), value: tooth1, limit: TOOTH_ALLOW },
    { name: L('пластини', 'plates'), value: platePeak, limit: allow },
    { name: L('шарнири', 'joints'), value: s.jointP, limit: pa },
    { name: L('зъб z₂', 'tooth z₂'), value: tooth2, limit: TOOTH_ALLOW },
    { name: L('шпонка 2', 'key 2'), value: key2P, limit: KEY_ALLOW },
    { name: L('вал барабан', 'drum shaft'), value: drumShaft.peak, limit: STEEL_ALLOW },
  ];
  return { s, k, outShaft, drumShaft, key1P, key2P, plateIn, plateOut, platePeak, allow, pa, tooth1, tooth2, links, disc };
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

/** The utilisation of every link the power passes, from the gear unit to the drum. */
function pathPlot(m: Model): StressPlot {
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

/** The tension of the chain round the loop: F₁ along the tight side, falling tooth by tooth on the small sprocket. */
function loopPlot(m: Model): StressPlot {
  return {
    label: L('Опъване на веригата по обиколката', 'Tension of the chain round the loop'),
    draw(ctx, w, h) {
      const pad = { l: 46, r: 12, t: 24, b: 34 };
      const total = LOOP.total;
      const top = Math.max(m.s.F1, 1) * 1.15;
      const X = (l: number): number => pad.l + (l / total) * (w - pad.l - pad.r);
      const Y = (v: number): number => h - pad.b - (v / top) * (h - pad.t - pad.b);
      ctx.clearRect(0, 0, w, h);
      ctx.font = '11px system-ui, sans-serif';
      // The sprockets shaded under the curve.
      const spans: [number, number, string, string][] = [
        [0, LOOP.lA1, 'rgba(255,176,32,0.12)', `z₁ = ${Z1}`],
        [LOOP.lA1 + LOOP.lS, LOOP.lA1 + LOOP.lS + LOOP.lA2, 'rgba(63,140,255,0.12)', `z₂ = ${Z2}`],
      ];
      for (const [a, b, fill, name] of spans) {
        ctx.fillStyle = fill;
        ctx.fillRect(X(a), pad.t, X(b) - X(a), h - pad.t - pad.b);
        ctx.fillStyle = '#9aa6b2';
        ctx.textAlign = 'center';
        ctx.fillText(name, (X(a) + X(b)) / 2, h - pad.b + 14);
      }
      ctx.fillText(lt(L('отпуснат', 'slack')), X(LOOP.lA1 + LOOP.lS / 2), h - pad.b + 14);
      ctx.fillText(lt(L('опънат', 'tight')), X(total - LOOP.lU / 2), h - pad.b + 14);
      ctx.strokeStyle = '#ff9a3c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      const N = 600;
      for (let i = 0; i <= N; i++) {
        const l = Math.min((i / N) * total, total - 1e-6);
        const T = tensionAt(m.s, l);
        if (i) ctx.lineTo(X(l), Y(T));
        else ctx.moveTo(X(l), Y(T));
      }
      ctx.stroke();
      ctx.lineWidth = 1;
      hline(ctx, pad.l, w - pad.r, Y(m.s.F1), '#ff5a3c', `F₁ = ${nb(m.s.F1, 0)} N`);
      axes(ctx, w, h, pad, Y(0));
      ctx.fillStyle = '#9aa6b2';
      ctx.textAlign = 'left';
      ctx.fillText(lt(L('F, N – по посоката на движение', 'F, N – along the running direction')), pad.l + 4, pad.t - 10);
    },
  };
}

/** Root stress of the tooth at the world angle θ of a sprocket: the most where the tight side meets it. */
function toothLoadAt(m: Model, small: boolean, theta: number): number {
  const z = small ? Z1 : Z2;
  const tau = 2 * Math.PI;
  const mod = (a: number): number => ((a % tau) + tau) % tau;
  // The tight side meets both sprockets at φ + b: the chain wraps on the small one counter-clockwise from there, and
  // round the large one it comes counter-clockwise from φ − b, so its tension rises towards φ + b.
  const tight = LOOP.phi + LOOP.b;
  const wrap = ((small ? LOOP.lA1 : LOOP.lA2) * tau) / z;
  const rel = small ? mod(theta - tight) : mod(tight - theta);
  if (rel > wrap) return 0;
  return (small ? m.tooth1 : m.tooth2) * toothShare(z) ** ((rel * z) / tau);
}

export function createStress(d: Drive): StressDef {
  return {
    title: L('Напрежения по пътя на мощността', 'Stresses along the path of the power'),
    intro: L(
      'Цветовете са изчислени по теорията на гредите с коефициенти на концентрация, по опъването на пластините на веригата около отворите им, по натиска в шарнирите и по шпонките и по дела от силата, който поема всеки зъб – не с истински метод на крайните елементи. Мощността минава през: изходящия вал на редуктора, шпонката, малкото колело, веригата, голямото колело, неговата шпонка и вала на барабана. Най-натоварени са пластините на веригата – около отворите си – и шарнирите, които се износват. Първите зъби в обхвата поемат най-много. Валът на барабана се огъва повече от лентата на транспортьора, отколкото от веригата.',
      'The colours are worked out from beam theory with stress concentration factors, from the tension of the link plates round their holes, from the pressure in the joints and on the keys, and from the share of the pull each tooth takes – not by a real finite element method. The power passes: the output shaft of the gear unit, the key, the small sprocket, the chain, the large sprocket, its key and the drum shaft. The link plates are used most – round their holes – and the joints, which wear. The first teeth in the wrap carry the most. The drum shaft is bent more by the conveyor belt than by the chain.',
    ),
    plotsTitle: L('Графики', 'Plots'),
    note: L(
      `Пластините: σ = F₁/(2·(h − d)·t)·K_t, K_t = ${nb(KT.plateHole, 1)} на ръба на отвора; допустимото е напрежението, което дава силата, при която веригата издържа 15 000 h (мощността ѝ на ${Z1} зъба). Шарнирите: p = F₁/(d₂·b₂) срещу допустимото за скоростта. Валовете: C45, ${STEEL_ALLOW} MPa срещу умора. Шпонките: ${KEY_ALLOW} MPa в стоманена главина при равномерен товар (при удари – 100). Зъбите: ${TOOTH_ALLOW} MPa на огъване в основата (приблизително).`,
      `The plates: σ = F₁/(2·(h − d)·t)·K_t, K_t = ${KT.plateHole.toFixed(1)} at the edge of the hole; the allowed is the stress the pull gives at which the chain lasts 15,000 h (its rating on ${Z1} teeth). The joints: p = F₁/(d₂·b₂) against the allowed for the speed. The shafts: C45, ${STEEL_ALLOW} MPa against fatigue. The keys: ${KEY_ALLOW} MPa in a steel hub under an even load (100 with shocks). The teeth: ${TOOTH_ALLOW} MPa in bending at the root (estimated).`,
    ),
    params: [
      { id: 'power', label: L('Предавана мощност P', 'Power carried P'), kind: 'range', min: 0, max: 15, step: 0.5, default: d.cfg.power, format: (v) => `${nb(v, 1)} kW` },
      {
        id: 'sag',
        label: L('Провисване на долния клон', 'Sag of the lower side'),
        kind: 'range',
        min: 0.2,
        max: 6,
        step: 0.1,
        default: 100 * SAG_RATIO,
        format: (v) => `${nb(v, 1)} %`,
      },
    ],
    evaluate(v, _rpm, angles) {
      const m = stressModel(d, v.power, Math.max(0.002, (v.sag ?? 100 * SAG_RATIO) / 100));
      const { s } = m;
      const aD = angles.driver ?? 0;
      const aR = angles.drum ?? 0;
      const shaftField = (partId: string, sh: Model['outShaft'], angle: number): StressField => ({
        partId,
        allowable: STEEL_ALLOW,
        stress(p) {
          const rho = Math.hypot(p[0], p[1]);
          const u: V2 = rho > 1e-6 ? [p[0] / rho, p[1] / rho] : [0, 0];
          const [x, y] = unturn(p, angle);
          const onKeyway = p[2] > sh.keys[0] - 4 && p[2] < sh.keys[1] + 4 && y > 0 && Math.abs(x) < sh.keyB / 2 + 3;
          return sh.surface(p[2], u, onKeyway) * Math.min(1, rho / (sh.dAt(p[2]) / 2));
        },
      });
      const keyField = (partId: string, P: number): StressField => ({ partId, allowable: KEY_ALLOW, stress: () => P });
      /** A sprocket: its teeth by the share of the pull, its hub by the key pressure round the keyway. */
      const sprocketField = (partId: string, small: boolean, angle: number): StressField => {
        const R = (small ? d.d1 : d.d2) / 2;
        const bore = small ? BORE.out : BORE.drum;
        const key = small ? KEY_OUT : KEY_DRUM;
        const P = small ? m.key1P : m.key2P;
        return {
          partId,
          allowable: TOOTH_ALLOW,
          stress(p) {
            const r = Math.hypot(p[0], p[1]);
            if (r > R - CHAIN.d1 / 2 - 6) {
              const sigma = toothLoadAt(m, small, Math.atan2(p[1], p[0]));
              return sigma * Math.min(1, Math.max(0.15, (r - (R - CHAIN.d1)) / CHAIN.d1)) + 2;
            }
            const [x, y] = unturn(p, angle);
            const atKey = r < bore / 2 + 6 && y > 0 && Math.abs(x) < key.b / 2 + 4;
            // The key presses the side of the keyway in the hub: drawn on the scale of the teeth.
            return atKey ? (P / KEY_ALLOW) * TOOTH_ALLOW : 4;
          },
        };
      };
      /** One link of the chain, in its own frame: the joints at x = 0 and x = p along z. */
      const chainField: StressField = {
        partId: 'chain',
        allowable: m.allow,
        stress(p) {
          const toJoint = Math.min(Math.hypot(p[0], p[1]), Math.hypot(p[0] - CHAIN.p, p[1]));
          const az = Math.abs(p[2]);
          // Pins and rollers: the pressure in the joint, on the scale of the plates.
          if (toJoint < CHAIN.d2 / 2 + 0.3) return (s.jointP / m.pa) * m.allow;
          // The rollers: the impacts on the teeth, as the share of their own rating.
          if (toJoint < CHAIN.d1 / 2 + 0.3 && az < CHAIN.b1 / 2) return ((m.k * d.Pd) / d.rating.rollerBush) * m.allow;
          const plate = Math.abs(az - PLATES.inner.z) < Math.abs(az - PLATES.outer.z) ? PLATES.inner : PLATES.outer;
          return plateStress(s.F1, plate, Math.max(0, toJoint - plate.hole / 2));
        },
      };
      const fields: StressField[] = [
        shaftField('outShaft', m.outShaft, aD),
        // The drum shaft's points are in the frame of its body, at the drum axis.
        shaftField('drumShaft', m.drumShaft, aR),
        keyField('key1', m.key1P),
        keyField('key2', m.key2P),
        sprocketField('sprocket1', true, aD),
        sprocketField('sprocket2', false, aR),
        chainField,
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
          L('Пластините на веригата (умора)', 'The link plates (fatigue)'),
          'σ = F₁/(2·(h − d)·t)·K_t',
          m.platePeak,
          m.allow,
          'MPa',
          L(`Допустимото от мощността на веригата ${nb(d.rating.linkPlate, 2)} kW`, `The allowed from the rating of the chain ${d.rating.linkPlate.toFixed(2)} kW`),
        ),
        check(L('Шарнирите (износване)', 'The joints (wear)'), 'p = F₁ / (d₂·b₂)', s.jointP, m.pa, 'MPa', L(`При v = ${nb(d.v, 2)} m/s`, `At v = ${d.v.toFixed(2)} m/s`)),
        check(L(`Изходящият вал ø${BORE.out}`, `The output shaft ø${BORE.out}`), 'σv = √(σb² + 3·τ²)', m.outShaft.peak, STEEL_ALLOW, 'MPa'),
        check(L(`Валът на барабана ø${BORE.drum}`, `The drum shaft ø${BORE.drum}`), 'σv = √(σb² + 3·τ²)', m.drumShaft.peak, STEEL_ALLOW, 'MPa'),
        check(L(`Шпонката ${KEY_OUT.b} × ${KEY_OUT.h}`, `The key ${KEY_OUT.b} × ${KEY_OUT.h}`), 'p = 2·T / (d·(h − t₁)·l)', m.key1P, KEY_ALLOW, 'MPa'),
        check(L(`Шпонката ${KEY_DRUM.b} × ${KEY_DRUM.h}`, `The key ${KEY_DRUM.b} × ${KEY_DRUM.h}`), 'p = 2·T / (d·(h − t₁)·l)', m.key2P, KEY_ALLOW, 'MPa'),
        check(L(`Първият зъб на z₁ = ${Z1}`, `The first tooth of z₁ = ${Z1}`), 'σ = 6·F·h / (b·s²)', m.tooth1, TOOTH_ALLOW, 'MPa'),
      ];
      const on = v.power > 0;
      const warnings: LabWarning[] = [];
      for (const c of checks)
        if (c.safety < c.required && on)
          warnings.push({
            level: 'error',
            text: L(`${c.label.bg}: S = ${nb(c.safety, 2)} < ${nb(c.required, 2)}.`, `${c.label.en}: S = ${c.safety.toFixed(2)} < ${c.required.toFixed(2)}.`),
          });
      if (s.sag < 0.01)
        warnings.push({
          level: 'warn',
          text: L(
            `Опъната веригата носи ${nb(s.F2, 0)} N и в отпуснатия клон – шарнирите са натиснати и там, където иначе почиват, и се износват по цялата обиколка.`,
            `A chain pulled tight carries ${s.F2.toFixed(0)} N in the slack side too – the joints are pressed where they would otherwise rest, and wear all round the loop.`,
          ),
        });
      if (!warnings.length && on) {
        const u = m.links.map((l) => l.value / l.limit);
        const top = u.indexOf(Math.max(...u));
        warnings.push({
          level: 'ok',
          text: L(
            `Всички проверки минават. Най-натоварено е звеното „${m.links[top].name.bg}“ – ${nb(100 * u[top], 0)} % от допустимото. Във верижната предавка работят пластините и шарнирите на веригата; валовете са на ${nb((100 * m.outShaft.peak) / STEEL_ALLOW, 0)} и ${nb((100 * m.drumShaft.peak) / STEEL_ALLOW, 0)} %.`,
            `Every check passes. The most loaded link is the ${m.links[top].name.en} – ${(100 * u[top]).toFixed(0)} % of the allowed. In a chain drive the link plates and the joints of the chain work; the shafts are at ${((100 * m.outShaft.peak) / STEEL_ALLOW).toFixed(0)} and ${((100 * m.drumShaft.peak) / STEEL_ALLOW).toFixed(0)} %.`,
          ),
        });
      }
      const mag = (q: V2): number => Math.hypot(q[0], q[1]);
      const values = [
        { label: L('Пластини: вътрешна / външна при отвора', 'Plates: inner / outer at the hole'), value: `${nb(m.plateIn, 0)} / ${nb(m.plateOut, 0)} MPa` },
        { label: L('Пластини: допустимо от мощността на веригата', 'Plates: allowed from the rating of the chain'), value: `${nb(m.allow, 0)} MPa` },
        { label: L('Шарнир: натиск / допустим', 'Joint: pressure / allowed'), value: `${nb(s.jointP, 1)} / ${nb(m.pa, 0)} MPa` },
        { label: L('Първи зъб: z₁ / z₂', 'First tooth: z₁ / z₂'), value: `${nb(m.tooth1, 0)} / ${nb(m.tooth2, 0)} MPa` },
        { label: L('Огъващ момент: изходящ вал при лагера', 'Bending moment: output shaft at its bearing'), value: `${nb(mag(m.outShaft.momentAt(-GEAR_FR.bearing + 1e-6)) / 1000, 0)} N·m` },
        { label: L('Огъващ момент: вал на барабана при предния лагер', 'Bending moment: drum shaft at the front bearing'), value: `${nb(mag(m.drumShaft.momentAt(PILLOW_Z[0] + 1e-6)) / 1000, 0)} N·m` },
        { label: L('σv във валовете: редуктор / барабан', 'σv in the shafts: gear unit / drum'), value: `${nb(m.outShaft.peak, 1)} / ${nb(m.drumShaft.peak, 1)} MPa` },
        { label: L('Шпонки: натиск', 'Keys: pressure'), value: `${nb(m.key1P, 0)} / ${nb(m.key2P, 0)} MPa` },
        { label: L('При пускане (×2,3) пластините', 'At a start (×2.3) the plates'), value: `${nb(plateStress(START_RATIO * s.F + s.F2, PLATES.inner), 0)} MPa` },
      ];
      return { fields, checks, plots: [pathPlot(m), loopPlot(m)], values, warnings };
    },
  };
}
