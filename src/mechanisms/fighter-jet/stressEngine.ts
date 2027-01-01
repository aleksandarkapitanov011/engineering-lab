/**
 * Five parts of the engine under finite elements (the panel is stress.ts, the tools stressKit.ts): a blade of the fan's
 * first row, a compressor disc, the disc of the high-pressure turbine, the collar by which the engine hangs, and a tooth
 * of the generator's gear. Shapes are those of the 3D model (engine.ts; a test compares them).
 *
 * Calculated: the speeds of the spools and the power from the cycle (cycle.ts), the pull of the blades from their shape.
 * Assumed: the metals, the hollow part of a turbine blade, the engine's mass and how the mounts share it, the generator.
 * Left out: heat stresses (they belong to the heat section), the bolts and slots of the discs.
 */
import * as THREE from 'three';
import { iso6336YFYS, buildToothModel, sampleTooth, type ToothModel } from '../spur-gear/stress';
import { contactRatio, lineOfAction } from '../../core/involute';
import { lt } from '../../i18n';
import type { StressPlot, StressResult } from '../../core/types';
import { contourPlot, deformedPlot, type NodeLoad, type PlateMesh, type PlateModel, type PlateSolution, type Pt } from '../superbike/fea';
import { beamPlot, seenFrom, type PointForce } from '../superbike/feaBodies';
import { N2_MAX, engineAt } from './cycle';
import { HPC, TEETH, engineFrame, hpcHub, hpcTip } from './engine';
import { S } from './params';
import { G } from './physics';
import { BALANCE, FEM_LINE, GEAR_STEEL, HOT_TITANIUM, KNOWN, L, NICKEL, SHOWN, STANDING, STEEL, S_DISC, S_REQ, TITANIUM, asPlate, beamMesh, check, discTheory, fem, grip, info, kN, material, mix, nb, outer, pt, ringMesh, size, spin, study, table, thick, versus, whirl, type Beam, type Disc, type FemPart, type Metal } from './stressKit';
import { STUDY } from './stressStudy';

/** Speeds of the two spools, rad/s; the low one stands until the engine runs by itself. */
const rad = (rpm: number): number => (rpm * Math.PI) / 30;
const speeds = (rpm: number): { low: number; high: number } => ({ low: rad(engineAt(rpm)?.n1 ?? 0), high: rad(Math.max(0, rpm)) });
/** The unit load of what turns: 1000 rad/s. */
const UNIT = 1000;
const times = (w: number): number => (w / UNIT) ** 2;
const min = (w: number): string => `${Math.round((w * 30) / Math.PI / 10) * 10} min⁻¹`;

/** A row of blades as the 3D model has it: along the axis, slant at root and tip (degrees), thickness as a part of the length along the axis. */
interface Row {
  n: number;
  long: number;
  root: number;
  tip: number;
  lean: Pt;
  thick: number;
}
const part = (b: Row, r: number): number => Math.min(1, Math.max(0, (r - b.root) / (b.tip - b.root)));
const chordAt = (b: Row, r: number): number => b.long * Math.hypot(1, Math.tan(((b.lean[0] + (b.lean[1] - b.lean[0]) * part(b, r)) * Math.PI) / 180));
const thickest = (b: Row, r: number): number => b.thick * chordAt(b, r) * (1 - 0.4 * part(b, r));
/** Thickness along the chord, from the leading edge (0) to the trailing one (1). */
const profile = table([[0, 0], [0.28, 1], [0.66, 0.8], [1, 0]]);
/** Area of the section over chord × greatest thickness. */
const FULL = (0.28 + 0.38 * 1.8 + 0.34 * 0.8) / 2;
const areaAt = (b: Row, r: number): number => FULL * chordAt(b, r) * thickest(b, r);
/** ∫A·r dr from r to the tip, mm⁴: with ρω² the pull of what lies outside r. */
export function outside(b: Row, r: number, n = 400): number {
  const d = (b.tip - r) / n;
  let sum = 0;
  for (let i = 0; i < n; i++) sum += areaAt(b, r + (i + 0.5) * d) * (r + (i + 0.5) * d) * d;
  return sum;
}

// ------------------------------------------------------------------------------------------------------ the fan's blade

export const FAN_ROW: Row = { n: 22, long: 75, root: 130, tip: 361, lean: [22, 52], thick: 0.09 };
const FAN_Z = [2575, 2650];
/** Below the hub the blade runs on for this far, into the disc that holds it. */
const FOOT = 12;
/** Seen square to its chord; the "height" v runs from the leading to the trailing edge. */
export const BLADE: Beam = {
  from: FAN_ROW.root - FOOT,
  to: FAN_ROW.tip,
  half: (r) => chordAt(FAN_ROW, r) / 2,
  width: (r, v) => thickest(FAN_ROW, r) * profile(v / chordAt(FAN_ROW, r) + 0.5),
  lines: (n) => Array.from({ length: n + 1 }, (_, j) => j / n),
};
export const bladeFem = fem([8, 12, 18, 26], (n) => beamMesh(BLADE, n), TITANIUM, [
  (m) => {
    const out = whirl(m, TITANIUM, UNIT, true);
    return [...out, ...grip(m, (x) => x <= FAN_ROW.root, [-out.reduce((t, l) => t + l.fx, 0), 0], out.reduce((t, l) => t + m.y[l.node] * l.fx, 0))];
  },
], (r) => r > FAN_ROW.root + 3);
/** σ = ρω²·∫A·r dr / A. */
export const bladeTheory = (r: number, w: number): number => (spin(TITANIUM.rho, w) * outside(FAN_ROW, r)) / areaAt(FAN_ROW, r);
/** Bending by the air at the root: a quarter of the fan's power in this row, the push at the middle of the blade. */
export function airBending(rpm: number): { force: number; stress: number } {
  const e = engineAt(rpm);
  if (!e) return { force: 0, stress: 0 };
  const r = (FAN_ROW.root + FAN_ROW.tip) / 2;
  const force = e.power.low / 4 / FAN_ROW.n / ((rad(e.n1) * r) / 1000);
  const t = thickest(FAN_ROW, FAN_ROW.root);
  // ∫profile³ over the chord, for a straight middle line: the curved one is stiffer.
  const cube = Array.from({ length: 200 }, (_, i) => profile((i + 0.5) / 200) ** 3).reduce((a, b) => a + b, 0) / 200;
  return { force, stress: (force * (r - FAN_ROW.root) * (t / 2)) / ((chordAt(FAN_ROW, FAN_ROW.root) * t ** 3 * cube) / 12) };
}
export const fanBlade: FemPart = {
  name: L('Лопатка на вентилатора', 'Fan blade'),
  title: L('Лопатка от първия ред на вентилатора', 'Blade of the fan’s first row'),
  steps: bladeFem.steps,
  solution: (c) => mix(bladeFem.sols(), [times(speeds(c.rpm).low)]),
  study: () => bladeFem.study([times(speeds(N2_MAX).low)]),
  of(c): StressResult {
    const w = speeds(c.rpm).low;
    const sol = this.solution(c);
    const shown = bladeFem.sols()[0];
    const k = times(w);
    const pull = spin(TITANIUM.rho, w) * outside(FAN_ROW, FAN_ROW.root);
    const air = airBending(c.rpm);
    // The mean over the sections, as the formula gives it.
    const rows = outer(shown, 1).map((q) => q.s);
    const mean = (r: number): number => {
      const { x, y, tri, depth } = shown.mesh;
      let [sum, area] = [0, 0];
      for (let e = 0; e < tri.length / 3; e++) {
        const [a, b, d] = [tri[3 * e], tri[3 * e + 1], tri[3 * e + 2]];
        if (Math.abs((x[a] + x[b] + x[d]) / 3 - r) > 4) continue;
        const v = Math.abs((x[b] - x[a]) * (y[d] - y[a]) - (x[d] - x[a]) * (y[b] - y[a])) * depth![e];
        [sum, area] = [sum + v * shown.fem.sx[e], area + v];
      }
      return (k * sum) / area;
    };
    const places = rows.filter((r, i) => r > FAN_ROW.root + 4 && r < FAN_ROW.tip - 4 && i % Math.ceil(rows.length / 40) === 0);
    const at = FAN_ROW.root + 20;
    const arrows: PointForce[] = [{ at: [BLADE.from, 0], f: [-pull, 0] }, { at: [(FAN_ROW.root + 2 * FAN_ROW.tip) / 3, 0], f: [pull, 0] }];
    const centre = table(places.map((r) => [r, mean(r)]));
    return {
      fields: [
        {
          partId: 'fanR',
          allowable: TITANIUM.Rp / S_REQ,
          stress: ([x, y, z]) => {
            const r = Math.hypot(x, y) / S;
            return z / S < FAN_Z[0] - 1 || z / S > FAN_Z[1] + 1 || r < FAN_ROW.root - 1 || !w ? 0 : Math.max(0.5, centre(r));
          },
        },
      ],
      checks: [
        check(TITANIUM, this.title, sol.peak, L('Най-голямо е в корена: той държи цялата лопатка. Расте с квадрата на оборотите.', 'The highest stress is at the root, which holds the whole blade. It grows with the square of the speed.')),
        check(TITANIUM, L('Лопатката заедно с огъването от въздуха', 'The blade with the bending by the air'), sol.peak + air.stress, L('Огъването е сметнато на ръка за корена и не е в цветовете.', 'The bending is worked out by hand for the root and is not in the colours.')),
      ],
      plots: [
        contourPlot(L('Напрежение', 'Stress'), () => ({ sol, scale: 1, arrows, title: L('Лопатка от корена (вляво) до върха: σ по фон Мизес', 'Blade from its root (left) to its tip: von Mises σ') })),
        beamPlot(L('Сверка с формула', 'Against the formula'), L('Опън по дължината на лопатката', 'Tension along the blade'), L('радиус, mm', 'radius, mm'), () => [
          { label: L('ρω²·∫A·r dr / A', 'ρω²·∫A·r dr / A'), colour: KNOWN, points: places.map((r): Pt => [r, bladeTheory(r, w)]) },
          { ...FEM_LINE, dots: true, points: places.map((r): Pt => [r, mean(r)]) },
        ]),
        deformedPlot(L('Деформация', 'Deformation'), () => ({ sol: seenFrom(sol, (x) => x <= FAN_ROW.root), scale: 1, title: L('Лопатката се удължава', 'The blade grows longer') })),
        study(STUDY.fanBlade, this.title, sol.peak || 1),
      ],
      values: [
        { label: L('Обороти на вентилатора', 'Speed of the fan'), value: min(w) },
        { label: L('Скорост на върха на лопатката', 'Speed of the blade’s tip'), value: `${Math.round((w * FAN_ROW.tip) / 1000)} m/s` },
        { label: L('Сила, с която една лопатка дърпа диска', 'Pull of one blade on the disc'), value: kN(pull) },
        { label: L('Колкото тежестта на', 'As much as the weight of'), value: lt(L(`${nb(pull / G / 1000, 1)} t`, `${pt(pull / G / 1000, 1)} t`)) },
        { label: L('Огъване от въздуха в корена', 'Bending by the air at the root'), value: `${Math.round(air.stress)} MPa` },
        versus(L('20 mm над корена', '20 mm above the root'), mean(at), bladeTheory(at, w)),
        size(sol),
        material(TITANIUM),
      ],
      warnings: [
        ...(w ? [] : [STANDING]),
        BALANCE,
        info(
          'Лопатката е разгъната в равнина: усукването ѝ не е отчетено. Формата е тази от 3D модела; профилът на истинска лопатка е по-точен.',
          'The blade is laid out flat: its twist is left out. The shape is that of the 3D model; a real blade has a more exact profile.',
        ),
      ],
    };
  },
};

// ------------------------------------------------------------------------------------------------------------ the discs

/** What the blades of a row pull at each radian of the rim, N at w rad/s. `solid`: what is left of a hollow blade. */
export const bladePull = (b: Row, metal: Metal, w: number, solid = 1): number => (b.n * solid * spin(metal.rho, w) * outside(b, b.root)) / (2 * Math.PI);
export interface Wheel {
  disc: Disc;
  metal: Metal;
  row: Row;
  blades: Metal;
  solid: number;
}
/** The fourth stage of the compressor. */
const STAGE = 3;
const [LEAD, TRAIL] = HPC[STAGE][0];
const HUB = hpcHub(LEAD);
export const COMPRESSOR: Wheel = {
  disc: {
    a: 76,
    b: HUB - 4,
    // The disc, and round it the ring of the drum that joins it to its neighbours, 10 thick, as long as the stage.
    depth: (r) => (r < HUB - 14 ? 22 - (14 * (r - 76)) / (HUB - 8 - 76) : HPC[STAGE][0][0] - HPC[STAGE + 1][0][0]),
  },
  metal: HOT_TITANIUM,
  row: { n: 31 + 3 * STAGE, long: LEAD - TRAIL, root: HUB - 4, tip: hpcTip(LEAD), lean: [32, 50], thick: 0.1 },
  blades: HOT_TITANIUM,
  solid: 1,
};
/** Half-section of the high-pressure turbine's disc: thickness at a radius; its rim carries the blades. */
const TURBINE_DISC = table([[68.4, 38], [90, 38], [130, 16], [212, 12]]);
export const TURBINE: Wheel = {
  disc: { a: 68.4, b: 220, depth: (r) => (r < 207 ? TURBINE_DISC(r) : 47) },
  metal: NICKEL,
  row: { n: 46, long: 41, root: 220, tip: 285.5, lean: [28, 38], thick: 0.2 },
  blades: NICKEL,
  // (Two fifths of a blade are channels for the cooling air.)
  solid: 0.6,
};
const pullOf = (q: Wheel, w: number): number => bladePull(q.row, q.blades, w, q.solid);
const wheelFem = (q: Wheel) =>
  fem([14, 10, 7, 5], (h) => thick(ringMesh(q.disc.a, q.disc.b, h), (x, y) => q.disc.depth(Math.hypot(x, y))), q.metal, [
    (m) => {
      const rim: number[] = [];
      for (let n = 0; n < m.x.length; n++) if (Math.hypot(m.x[n], m.y[n]) > q.disc.b - 1e-6) rim.push(n);
      const f = (2 * Math.PI * pullOf(q, UNIT)) / rim.length;
      return [...whirl(m, q.metal, UNIT), ...rim.map((node) => ({ node, fx: (f * m.x[node]) / q.disc.b, fy: (f * m.y[node]) / q.disc.b }))];
    },
  ]);
/** Hoop and radial stress of the finite elements, averaged round the disc, by radius. */
export function rings(sol: PlateSolution, a: number, b: number): { r: number; hoop: number; radial: number }[] {
  const { x, y, tri, h } = sol.mesh;
  const n = Math.max(2, Math.ceil((b - a) / h));
  const out = Array.from({ length: n }, () => ({ r: 0, hoop: 0, radial: 0, k: 0 }));
  for (let e = 0; e < tri.length / 3; e++) {
    const [i, j, k] = [tri[3 * e], tri[3 * e + 1], tri[3 * e + 2]];
    const [px, py] = [(x[i] + x[j] + x[k]) / 3, (y[i] + y[j] + y[k]) / 3];
    const r = Math.hypot(px, py);
    const [c, s] = [px / r, py / r];
    const { sx, sy, txy } = sol.fem;
    const q = out[Math.min(n - 1, Math.max(0, Math.floor(((r - a) / (b - a)) * n)))];
    q.r += r;
    q.radial += sx[e] * c * c + sy[e] * s * s + 2 * txy[e] * c * s;
    q.hoop += sx[e] * s * s + sy[e] * c * c - 2 * txy[e] * c * s;
    q.k++;
  }
  return out.map((q) => ({ r: q.r / q.k, hoop: q.hoop / q.k, radial: q.radial / q.k }));
}
const SPOKES = 10;
function wheel(id: 'compressorDisc' | 'turbineDisc', q: Wheel, model: ReturnType<typeof wheelFem>, name: FemPart['name'], title: FemPart['title'], partId: string, z: Pt, note: FemPart['title'], more: ReturnType<typeof info>): FemPart {
  let known: ReturnType<typeof discTheory> | null = null;
  return {
    name,
    title,
    steps: model.steps,
    solution: (c) => mix(model.sols(), [times(speeds(c.rpm).high)]),
    study: () => model.study([times(speeds(N2_MAX).high)]),
    of(c): StressResult {
      const w = speeds(c.rpm).high;
      const k = times(w);
      const sol = this.solution(c);
      const got = rings(model.sols()[0], q.disc.a, q.disc.b).map((t) => ({ r: t.r, hoop: t.hoop * k, radial: t.radial * k }));
      const exact = (known ??= discTheory(q.disc, q.metal, UNIT, pullOf(q, UNIT)));
      const line = (of: number[]): ((r: number) => number) => (r) => k * of[Math.min(of.length - 1, Math.max(0, Math.round(((r - q.disc.a) / (q.disc.b - q.disc.a)) * (of.length - 1))))];
      const [hoop, radial] = [line(exact.hoop), line(exact.radial)];
      const colour = table(got.map((t) => [t.r, Math.sqrt(t.hoop ** 2 - t.hoop * t.radial + t.radial ** 2)]));
      const places = exact.r.filter((_, i) => i % 40 === 0);
      const arrows: PointForce[] = Array.from({ length: SPOKES }, (_, i) => {
        const a = (2 * Math.PI * (i + 0.5)) / SPOKES;
        return { at: [q.disc.b * Math.cos(a), q.disc.b * Math.sin(a)], f: [Math.cos(a), Math.sin(a)] };
      });
      const plot: StressPlot = beamPlot(L('Сверка с формула', 'Against the formula'), L('Напрежение по радиуса', 'Stress along the radius'), L('радиус, mm', 'radius, mm'), () => [
        { label: L('около оста', 'round the axis'), colour: KNOWN, points: places.map((r): Pt => [r, hoop(r)]) },
        { label: L('по радиуса', 'along the radius'), colour: '#2fbf71', points: places.map((r): Pt => [r, radial(r)]) },
        { ...FEM_LINE, dots: true, points: got.flatMap((t): Pt[] => [[t.r, t.hoop], [t.r, t.radial]]) },
      ]);
      const still = seenFrom(sol, () => true);
      const grow = still.fem.u.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
      return {
        fields: [
          {
            partId,
            allowable: q.metal.Rp / S_DISC,
            stress: ([x, y, zz]) => {
              const r = Math.hypot(x, y) / S;
              const at = zz / S;
              return !w || at < z[0] || at > z[1] || r < q.disc.a - 2 || r > q.disc.b + 1 ? 0 : Math.max(0.5, colour(r));
            },
          },
        ],
        checks: [check(q.metal, title, sol.peak, note, S_DISC)],
        plots: [
          contourPlot(L('Напрежение', 'Stress'), () => ({ sol, scale: 1, arrows, title: L(`${title.bg}: σ по фон Мизес`, `${title.en}: von Mises σ`) })),
          plot,
          deformedPlot(L('Деформация', 'Deformation'), () => ({ sol: still, scale: 1, title: L('Дискът се разширява от собственото си въртене', 'The disc widens from its own turning') })),
          study(STUDY[id], title, sol.peak || 1),
        ],
        values: [
          { label: L('Обороти на ротора', 'Speed of the spool'), value: min(w) },
          { label: L('Скорост на ръба на диска', 'Speed of the disc’s rim'), value: `${Math.round((w * q.disc.b) / 1000)} m/s` },
          { label: L('Лопатки; всяка дърпа с', 'Blades; each pulls with'), value: `${q.row.n} × ${kN((2 * Math.PI * pullOf(q, w)) / q.row.n)}` },
          { label: L('Дискът се разширява по радиус с', 'The disc grows in radius by'), value: `${nb(grow, 2)} mm` },
          versus(L('до отвора', 'next to the bore'), got[0].hoop, hoop(got[0].r)),
          size(sol),
          material(q.metal),
        ],
        warnings: [
          ...(w ? [] : [STANDING]),
          info(
            'Няма опори и стрелки по средата: всяко парче метал дърпа навън със собствената си маса, а белите стрелки са лопатките. Точното решение следва уравненията на въртящия се пръстен с променлива дебелина. Топлинните напрежения не са отчетени.',
            'There are no supports: every piece of metal pulls outwards by its own mass, and the white arrows are the blades. The exact solution follows the equations of a turning ring of changing thickness. Heat stresses are left out.',
          ),
          more,
        ],
      };
    },
  };
}
export const compressorFem = wheelFem(COMPRESSOR);
export const turbineFem = wheelFem(TURBINE);
const MIDDLE = (LEAD + TRAIL) / 2;
export const compressorDisc = wheel(
  'compressorDisc', COMPRESSOR, compressorFem,
  L('Диск на компресора', 'Compressor disc'),
  L(`Диск на ${STAGE + 1}-то стъпало на компресора`, `Disc of the compressor’s stage ${STAGE + 1}`),
  'compressorR', [MIDDLE - 12, MIDDLE + 12],
  L('Най-голямо е при отвора: там пръстенът е най-къс и се разтяга най-много. Затова дискът е дебел при отвора и тънък навън.', 'The highest stress is at the bore, where the ring is shortest and stretches most. That is why the disc is thick at the bore and thin further out.'),
  info('Дискът носи и своето парче от барабана, който го свързва със съседните стъпала.', 'The disc carries its own piece of the drum, too, which joins it to the stages beside it.'),
);
export const turbineDisc = wheel(
  'turbineDisc', TURBINE, turbineFem,
  L('Диск на турбината', 'Turbine disc'),
  L('Диск на турбината с високо налягане', 'Disc of the high-pressure turbine'),
  'highTurbineR', [1014, 1063],
  L('Най-голямо е при отвора. За въртящ се диск се иска сигурност 1,2: оборотите му са ограничени и точно известни.', 'The highest stress is at the bore. For a turning disc a safety of 1.2 is asked for: its speed is limited and known exactly.'),
  info('Прието: две пети от всяка лопатка са канали за охлаждащия въздух, а дискът се пази на 550 °C.', 'Assumed: two fifths of every blade are channels for the cooling air, and the disc is kept at 550 °C.'),
);

// ------------------------------------------------------------------------------------------------- the front mount's collar

/** Collar and links as in engine.ts (engine frame, seen from in front of the engine: x to its left, y up). */
export const COLLAR = { r0: 369.5, r1: 392, z: [2318, 2342] as Pt, link: { foot: [193, 338] as Pt, top: [150, 700] as Pt, r: 17 } };
/** Mass of an engine with its accessories, kg, and the part of it that hangs on the front collar (assumed). */
export const ENGINE_MASS = 1050;
const FRONT_SHARE = 0.55;
const hangs = (n: number): number => ENGINE_MASS * G * FRONT_SHARE * n;
const RM = (COLLAR.r0 + COLLAR.r1) / 2;
const WIDE = COLLAR.z[1] - COLLAR.z[0];
/** The two links hold 1 N: each along itself. */
export const LINKS: PointForce[] = [1, -1].map((s) => {
  const [dx, dy] = [COLLAR.link.top[0] - COLLAR.link.foot[0], COLLAR.link.top[1] - COLLAR.link.foot[1]];
  return { at: [s * COLLAR.link.foot[0], COLLAR.link.foot[1]], f: [(s * dx) / (2 * dy), 0.5] };
});
/** The casing hands its weight to the collar as a pull along its inner face, greatest at the sides: q = W·sin φ / (π·r). */
function shear(m: PlateMesh): NodeLoad[] {
  const face: number[] = [];
  for (let n = 0; n < m.x.length; n++) if (Math.hypot(m.x[n], m.y[n]) < COLLAR.r0 + 1e-6) face.push(n);
  const sum = face.reduce((t, n) => t + (m.x[n] / COLLAR.r0) ** 2, 0);
  return face.map((node) => {
    const [s, c] = [m.x[node] / COLLAR.r0, m.y[node] / COLLAR.r0];
    return { node, fx: (s * c) / sum, fy: (-s * s) / sum };
  });
}
export const collarFem = fem([5.6, 3.75, 2.8, 2.25], (h) => thick(ringMesh(COLLAR.r0, COLLAR.r1, h), () => WIDE), STEEL, [
  (m) => [...shear(m), ...LINKS.flatMap(({ at, f }) => grip(m, (x, y) => Math.hypot(x - at[0], y - at[1]) < COLLAR.link.r + 3, [f[0], f[1]], at[0] * f[1] - at[1] * f[0]))],
]);
/**
 * A thin ring under any loads in balance: cut at the bottom, the moments of the loads followed round it; what the cut must
 * carry makes the whole ring close again, and that is the case when M has no mean, no cos φ and no sin φ in it.
 * Gives the stress at a radius r and an angle from the top (rad), N/mm² for 1 N.
 */
export const ringTheory = (() => {
  const N = 1440;
  const at = (i: number): number => -Math.PI + (2 * Math.PI * (i + 0.5)) / N;
  const M0 = new Float64Array(N);
  const F0: Pt[] = [];
  let [fx, fy, m] = [0, 0, 0]; // what has come in so far, and its moment about the centre
  for (let i = 0; i < N; i++) {
    const a = at(i);
    const [s, c] = [Math.sin(a), Math.cos(a)];
    const q = (s / Math.PI) * ((2 * Math.PI) / N);
    const [qx, qy] = [q * c, -q * s];
    const add = ([px, py]: Pt, [gx, gy]: Pt): void => void ([fx, fy, m] = [fx + gx, fy + gy, m + px * gy - py * gx]);
    add([COLLAR.r0 * s, COLLAR.r0 * c], [qx, qy]);
    for (const l of LINKS) if (Math.abs(Math.atan2(l.at[0], l.at[1]) - a) <= Math.PI / N) add(l.at, l.f);
    M0[i] = m - (RM * s * fy - RM * c * fx);
    F0.push([fx, fy]);
  }
  const mean = (of: (a: number) => number): number => M0.reduce((t, v, i) => t + v * of(at(i)), 0) / N;
  const [k0, kc, ks] = [mean(() => 1), 2 * mean(Math.cos), 2 * mean(Math.sin)];
  const [A, I] = [WIDE * (COLLAR.r1 - COLLAR.r0), (WIDE * (COLLAR.r1 - COLLAR.r0) ** 3) / 12];
  return (angle: number, r: number): number => {
    const i = Math.min(N - 1, Math.max(0, Math.floor(((angle + Math.PI) / (2 * Math.PI)) * N)));
    const [s, c] = [Math.sin(at(i)), Math.cos(at(i))];
    const M = M0[i] - k0 - kc * c - ks * s;
    // The force in the cut: from the parts of M that go with cos φ and sin φ.
    const [cx, cy] = [-kc / RM, ks / RM];
    const pull = -((F0[i][0] + cx) * c - (F0[i][1] + cy) * s);
    return pull / A + (M * (r - RM)) / I;
  };
})();
/** Hoop stress of the finite elements next to the outer face, by the angle from the top (degrees). */
export function rim(sol: PlateSolution): { a: number; r: number; stress: number }[] {
  const { x, y, tri, h } = sol.mesh;
  const out = new Map<number, { a: number; r: number; stress: number; k: number }>();
  for (let e = 0; e < tri.length / 3; e++) {
    const [i, j, k] = [tri[3 * e], tri[3 * e + 1], tri[3 * e + 2]];
    const [px, py] = [(x[i] + x[j] + x[k]) / 3, (y[i] + y[j] + y[k]) / 3];
    const r = Math.hypot(px, py);
    if (r < COLLAR.r1 - h) continue;
    const a = Math.atan2(px, py);
    const [s, c] = [Math.sin(a), Math.cos(a)];
    const key = Math.round((a * 180) / Math.PI / 4);
    const q = out.get(key) ?? { a: 0, r: 0, stress: 0, k: 0 };
    out.set(key, { a: q.a + a, r: q.r + r, stress: q.stress + sol.fem.sx[e] * c * c + sol.fem.sy[e] * s * s - 2 * sol.fem.txy[e] * s * c, k: q.k + 1 });
  }
  return [...out.values()].map((q) => ({ a: q.a / q.k, r: q.r / q.k, stress: q.stress / q.k })).sort((p, q) => p.a - q.a);
}
const INTO = engineFrame('R').clone().invert();
export const mount: FemPart = {
  name: L('Окачване на двигателя', 'Engine mount'),
  title: L('Предна скоба на двигателя', 'Front collar of the engine'),
  steps: collarFem.steps,
  solution: ({ n }) => mix(collarFem.sols(), [hangs(n)]),
  study: () => collarFem.study([hangs(6)]),
  of(c): StressResult {
    const W = hangs(c.n);
    const sol = this.solution(c);
    const got = rim(sol).filter((q) => Math.abs(Math.abs(q.a) - Math.atan2(...COLLAR.link.foot)) > 0.16);
    const bottom = got.reduce((a, b) => (Math.abs(Math.abs(b.a) - Math.PI) < Math.abs(Math.abs(a.a) - Math.PI) ? b : a));
    const ring = [...rim(sol)];
    const big = table(ring.map((q) => [q.a, Math.abs(q.stress)]));
    const link = (W / 2) * Math.hypot(1, 2 * LINKS[0].f[0]);
    const thin = link / (Math.PI * COLLAR.link.r ** 2);
    const v = new THREE.Vector3();
    const arrows: PointForce[] = [...LINKS, ...[-1, 1].map((s): PointForce => ({ at: [s * COLLAR.r0, 0], f: [0, -0.3] })), ...[-1, 1].map((s): PointForce => ({ at: [s * COLLAR.r0 * 0.707, -COLLAR.r0 * 0.707], f: [-s * 0.15, -0.15] }))];
    return {
      fields: [
        {
          partId: 'mountsR',
          allowable: STEEL.Rp / S_REQ,
          stress: ([x, y, z]) => {
            v.set(x / S, y / S, z / S).applyMatrix4(INTO);
            if (v.z < COLLAR.z[0] - 6 || v.z > COLLAR.z[1] + 6) return 0;
            const r = Math.hypot(v.x, v.y);
            return Math.max(0.5, r > COLLAR.r1 + 2 ? thin : big(Math.atan2(v.x, v.y)));
          },
        },
      ],
      checks: [
        check(STEEL, this.title, sol.peak, L('Най-голямо е под прътите: там скобата се огъва от двигателя, който виси на нея.', 'The highest stress is under the links, where the engine that hangs on the collar bends it.')),
        check(STEEL, L('Прът към рамката на тялото', 'Link to the frame of the body'), thin, L('σ = F / A в пръта, без крайни елементи.', 'σ = F / A in the link, without finite elements.')),
      ],
      plots: [
        contourPlot(L('Напрежение', 'Stress'), () => ({ sol, scale: 1, arrows, title: L('Скоба, гледана отпред: σ по фон Мизес', 'Collar from the front: von Mises σ') })),
        beamPlot(L('Сверка с пръстен', 'Against a ring'), L('Напрежение по външния ръб на скобата', 'Stress along the outer edge of the collar'), L('ъгъл от горната точка, °', 'angle from the top, °'), () => [
          { label: L('теория на тънкия пръстен', 'theory of thin rings'), colour: KNOWN, points: Array.from({ length: 181 }, (_, i): Pt => [2 * i - 180, W * ringTheory(((2 * i - 180) * Math.PI) / 180, COLLAR.r1 - 2)]) },
          { ...FEM_LINE, dots: true, points: ring.map((q): Pt => [(q.a * 180) / Math.PI, q.stress]) },
        ]),
        deformedPlot(L('Деформация', 'Deformation'), () => ({ sol: seenFrom(sol, () => true), scale: 1, title: L('Самата скоба, без корпуса', 'The collar alone, without the casing') })),
        study(STUDY.mount, this.title, sol.peak),
      ],
      values: [
        { label: L('Двигателят тежи при това претоварване', 'The engine weighs at this load factor'), value: kN(ENGINE_MASS * G * c.n) },
        { label: L('От него върху предната скоба', 'Of it on the front collar'), value: kN(W) },
        { label: L('Сила в един прът', 'Force in one link'), value: kN(link) },
        versus(L('долу на скобата', 'bottom of the collar'), bottom.stress, W * ringTheory(bottom.a, bottom.r)),
        size(sol),
        material(STEEL),
      ],
      warnings: [
        BALANCE,
        info(
          `Прието: двигателят с агрегатите тежи ${ENGINE_MASS} kg и ${pt(100 * FRONT_SHARE)} % от това виси на предната скоба. Корпусът ѝ го предава като дърпане по вътрешната ѝ страна, най-силно отстрани. Собствената здравина на корпуса не е броена, което е в полза на сигурността. Тягата не минава през тези пръти и не е отчетена.`,
          `Assumed: the engine with its accessories has ${ENGINE_MASS} kg, and ${pt(100 * FRONT_SHARE)}% of it hangs on the front collar. The casing hands it on as a pull along the collar’s inner face, strongest at the sides. The casing’s own stiffness is not counted, which is on the safe side. The thrust does not go through these links and is left out.`,
        ),
      ],
    };
  },
};

// --------------------------------------------------------------------------------------------- a tooth of the generator's gear

/** Module and width as in engine.ts. */
export const GEAR = { m: 4, b: 22, z: TEETH.generator, mate: TEETH.main };
/** Generator: power for the aircraft, efficiency; a short circuit brakes it this many times harder; shocks of the drive (assumed). */
const GENERATOR = { power: 40000, efficiency: 0.85, short: 5, shock: 1.25 };
const loa = lineOfAction(GEAR.m, GEAR.mate, GEAR.z, 20, 0, 0);
/** Radius on the tooth where it carries the whole load with the longest arm: the highest point of single contact. */
const HIGHEST = (() => {
  const pitch = Math.PI * GEAR.m * Math.cos(loa.alpha);
  return Math.hypot((GEAR.m * GEAR.z * Math.cos(loa.alpha)) / 2, loa.L - Math.min(loa.sE, Math.max(loa.sA, loa.sE - pitch)));
})();
const MESHES = [{ nc: 8, nFillet: 5, nFlank: 6 }, { nc: 11, nFillet: 6, nFlank: 9 }, { nc: 15, nFillet: 9, nFlank: 12 }, { nc: 21, nFillet: 13, nFlank: 17 }];
const tooth = (i: number): ToothModel => buildToothModel(GEAR.m, GEAR.z, 0, GEAR.b, HIGHEST, MESHES[i]);
let model: ToothModel | null = null;
const toothModel = (): ToothModel => (model ??= tooth(SHOWN));
function* toothSteps(): Generator<void, PlateModel> {
  yield;
  toothModel();
  return {} as PlateModel;
}
/** Force square to the tooth's flank, N, with a short circuit in the generator. Below idle the generator is off. */
export function toothForce(rpm: number): { Fn: number; Ft: number; torque: number; speed: number } {
  if (!engineAt(rpm)) return { Fn: 0, Ft: 0, torque: 0, speed: 0 };
  const speed = (rad(rpm) * TEETH.spool * TEETH.top * TEETH.main) / (TEETH.tower * TEETH.drive * TEETH.generator);
  const torque = GENERATOR.power / GENERATOR.efficiency / speed;
  const Ft = (1000 * torque * GENERATOR.short * GENERATOR.shock) / ((GEAR.m * GEAR.z) / 2);
  return { Fn: Ft / Math.cos(loa.alpha), Ft, torque, speed };
}
let plate: PlateSolution | null = null;
const toothPlate = (): PlateSolution => {
  if (plate) return plate;
  const t = toothModel();
  const { x, y, tri } = t.mesh;
  const mesh = asPlate(x, y, tri, (2 * Math.PI * t.rf) / GEAR.z / t.nc);
  const far = Uint8Array.from({ length: tri.length / 3 }, () => 1);
  return (plate = { mesh, fem: t.unit, fixed: t.fixedNodes, loads: t.loadNodes.map((node) => ({ node, fx: t.loadDir[0] / 2, fy: t.loadDir[1] / 2 })), far, peak: t.rootMaxUnit, peakAt: [x[t.rootMaxNode], y[t.rootMaxNode]] });
};
export const TOOTH_KNOWN = iso6336YFYS(GEAR.m, GEAR.z, 0, contactRatio(GEAR.m, GEAR.mate, GEAR.z));
const turn = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
export const gearTooth: FemPart = {
  name: L('Зъб към генератора', 'Gear tooth'),
  title: L('Зъб на колелото на генератора', 'Tooth of the generator’s gear'),
  steps: toothSteps(),
  solution: (c) => {
    const s = toothPlate();
    return { ...s, peak: s.peak * toothForce(c.rpm).Fn };
  },
  study: () => {
    const all = MESHES.map((_, i) => (i === SHOWN ? toothModel() : tooth(i)));
    const { Fn } = toothForce(N2_MAX);
    return { elements: all.map((t) => t.mesh.tri.length / 3), peak: all.map((t) => t.rootMaxUnit * Fn) };
  },
  of(c): StressResult {
    const { Fn, Ft, torque, speed } = toothForce(c.rpm);
    const sol = toothPlate();
    const t = toothModel();
    const peak = t.rootMaxUnit * Fn;
    const iso = ((Ft / (GEAR.b * GEAR.m)) * TOOTH_KNOWN.YF * TOOTH_KNOWN.YS);
    // The tooth that is in mesh: the one nearest to the drive's gear, which lies on the side of +x.
    const step = (2 * Math.PI) / GEAR.z;
    const phase = (c.angles.generatorR ?? 0) + step / 2;
    const centre = phase + step * Math.round(turn(-phase) / step);
    const arrow: PointForce = { at: [t.rLoad * Math.cos(t.span(t.rLoad)), t.rLoad * Math.sin(t.span(t.rLoad))], f: t.loadDir };
    return {
      fields: [
        {
          partId: 'generatorGearR',
          allowable: GEAR_STEEL.Rp / S_REQ,
          stress: ([x, y, z]) => {
            if (!Fn || z / S < 1975 || z / S > 1999) return 0;
            const r = Math.hypot(x, y) / S;
            const s = sampleTooth(t, r, turn(Math.atan2(y, x) - centre));
            return s === null ? 1 : Math.max(1, Math.min(s, 1.15 * t.rootMaxUnit) * Fn);
          },
        },
      ],
      checks: [check(GEAR_STEEL, this.title, peak, L('Най-голямо е в заобления корен на зъба, от страната, на която натиска съседното колело.', 'The highest stress is in the rounded root of the tooth, on the side that the other gear pushes.'))],
      plots: [
        contourPlot(L('Напрежение', 'Stress'), () => ({ sol, scale: Fn, rot: Math.PI / 2, arrows: [arrow], title: L('Зъб на колелото: σ по фон Мизес', 'Gear tooth: von Mises σ') })),
        deformedPlot(L('Деформация', 'Deformation'), () => ({ sol, scale: Fn, rot: Math.PI / 2, title: L('Зъбът се огъва под натиска', 'The tooth bends under the push') })),
        study(STUDY.gearTooth, this.title, peak || 1),
      ],
      values: [
        { label: L('Обороти на генератора', 'Speed of the generator'), value: min(speed) },
        { label: L('Въртящ момент в обичайна работа', 'Torque in normal work'), value: `${Math.round(torque)} N·m` },
        { label: L('Сила върху зъба при късо съединение', 'Force on the tooth in a short circuit'), value: kN(Fn) },
        { label: L('Напрежение в обичайна работа', 'Stress in normal work'), value: `${Math.round(peak / GENERATOR.short)} MPa` },
        versus(L('корен на зъба, ISO 6336', 'root of the tooth, ISO 6336'), peak, iso),
        size(sol),
        material(GEAR_STEEL),
      ],
      warnings: [
        ...(Fn ? [] : [STANDING]),
        info(
          `Сивите точки са закрепените възли. Прието: генераторът дава ${GENERATOR.power / 1000} kW при всякакви обороти, затова при ниски обороти моментът е по-голям; при късо съединение той спира вала ${GENERATOR.short} пъти по-силно. Сметнат е истински еволвентен зъб; в 3D модела зъбите са опростени.`,
          `The grey dots are the nodes held. Assumed: the generator gives ${GENERATOR.power / 1000} kW at any speed, so the torque is greater at low speed; in a short circuit it brakes the shaft ${GENERATOR.short} times harder. The tooth worked out is a true involute one; those of the 3D model are simplified.`,
        ),
      ],
    };
  },
};
