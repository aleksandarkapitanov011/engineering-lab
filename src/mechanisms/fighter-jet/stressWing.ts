/**
 * Three parts of the wing and the tail under finite elements (the panel is stress.ts, the tools stressKit.ts):
 *
 *  - the main spar of a wing: an I-beam as high as the wing of the 3D model is thick there, bent by the lift;
 *  - the lug by which its lower cap is pinned to the body;
 *  - the shaft on which a stabiliser turns.
 *
 * Calculated: the lift outside the body, for an elliptical spread over the span, and from it the forces at the root.
 * Assumed: the shares of the spar and of the tail, the mass of a wing, all sections, the metals. The 3D model has only
 * the skin and thin members there, so the panel colours the skin over the part.
 */
import type { StressPlot, StressResult } from '../../core/types';
import { contourPlot, deformedPlot, locator, squareMesh, type PlateMesh } from '../superbike/fea';
import { bearing, beamPlot, seenFrom, type PointForce } from '../superbike/feaBodies';
import { SPAN, S } from './params';
import { G, WEIGHT } from './physics';
import { BALANCE, FEM_LINE, GEAR_STEEL, KNOWN, L, S_REQ, TITANIUM, beamMesh, beamStress, check, chord, circle, couple, fem, grip, info, kN, kNm, material, mix, outer, pt, rect, section, size, study, table, thick, versus, type Beam, type BeamLoad, type FemPart } from './stressKit';
import { STUDY } from './stressStudy';

const smooth = (t: number): number => {
  const q = Math.min(1, Math.max(0, t));
  return q * q * (3 - 2 * q);
};
/** Curves of a beam plot: the finite elements' outer layer and beam theory at the same places. */
export function against(title: FemPart['title'], along: FemPart['title'], of: () => { beam: Beam; loads: BeamLoad[]; cells: { s: number; v: number; stress: number }[] }): StressPlot {
  return beamPlot(L('Сверка с греда', 'Against a beam'), title, along, () => {
    const { beam, loads, cells } = of();
    const some = cells.filter((_, i) => i % Math.ceil(cells.length / 90) === 0);
    return [
      { label: L('теория на гредата', 'beam theory'), colour: KNOWN, points: some.map(({ s, v }): [number, number] => [s, beamStress(beam, loads, s, v)]) },
      { ...FEM_LINE, dots: true, points: some.map(({ s, stress }): [number, number] => [s, stress]) },
    ];
  });
}

// ------------------------------------------------------------------------------------------------------- the main spar

/** Ends of the spar across the jet, mm, and how thick the wing of the 3D model is along it (measured on the model; a test compares). */
export const ROOT = 1730;
const TIP = 5400;
export const WING_HEIGHT: [z: number, h: number][] = [[1730, 135], [2100, 129], [2700, 122], [3100, 115], [3500, 109], [3900, 102], [4300, 96], [4700, 85], [5100, 75], [5400, 48]];
/** Place of the spar along the jet: where the wing is thickest. */
export const sparX = (z: number): number => 3330 - 0.62 * (z - ROOT);
const wing = table(WING_HEIGHT);
const SKIN = 3;
/** The caps: part of the height, width at the root and at the tip; thickness of the web. */
const CAP = { part: 0.22, root: 140, tip: 34, web: 8 };
export const SPAR: Beam = {
  from: ROOT,
  to: TIP,
  half: (z) => wing(z) / 2 - SKIN,
  width(z, v) {
    const t = (z - ROOT) / (TIP - ROOT);
    return Math.abs(v) > this.half(z) * (1 - 2 * CAP.part) ? CAP.root + (CAP.tip - CAP.root) * t : CAP.web;
  },
  // Two layers in each cap on the coarsest mesh; no cell lies half in a cap.
  lines(n) {
    const c = Math.max(2, Math.round(n / 4));
    return [...Array.from({ length: c }, (_, i) => (CAP.part * i) / c), ...Array.from({ length: n - 2 * c }, (_, i) => CAP.part + ((1 - 2 * CAP.part) * i) / (n - 2 * c)), ...Array.from({ length: c + 1 }, (_, i) => 1 - CAP.part + (CAP.part * i) / c)];
  },
};
/** Of the bending of a wing the main spar takes this share, the other spars and the skin the rest; mass of a wing with its fuel, kg. */
export const SPAR_SHARE = 0.4;
export const WING_MASS = 500;
/** Share of a half-span's lift that lies inside of t (0…1 of the half-span), for an elliptical spread. */
export const inside = (t: number): number => (2 / Math.PI) * (Math.asin(Math.min(1, t)) + Math.min(1, t) * Math.sqrt(Math.max(0, 1 - t * t)));
const HALF = SPAN / 2;
/** Lift on one wing outside the body for 1 N on the whole jet, and what is left of it less the wing's own weight, which pulls down in the turn. */
export const LIFT_OUT = (1 - inside(ROOT / HALF)) / 2;
const RELIEF = 1 - (WING_MASS * G) / (LIFT_OUT * WEIGHT);
const PIECES = 46;
/** The forces on the spar for a lift of 1 N on the whole jet: the air's, piece by piece, and those of the body at the root. */
export const sparLoads: { air: BeamLoad[]; f: number; m: number } = (() => {
  const step = (TIP - ROOT) / PIECES;
  const air = Array.from({ length: PIECES }, (_, i): BeamLoad => {
    const [a, b] = [ROOT + i * step, i === PIECES - 1 ? HALF : ROOT + (i + 1) * step];
    return { at: [ROOT + (i + 0.5) * step, 0], f: [0, ((inside(b / HALF) - inside(a / HALF)) / 2) * RELIEF * SPAR_SHARE], over: step / 2 };
  });
  return { air, f: air.reduce((t, l) => t + l.f[1], 0), m: air.reduce((t, l) => t + l.f[1] * (l.at[0] - ROOT), 0) };
})();
/** The joint holds the spar over this length. */
const JOINT = 60;
/** What the joint gives to the spar: a pull or push in each cap, and the shear in the web. */
export const rootForces = (() => {
  const arm = 2 * SPAR.half(ROOT + JOINT / 2) * (1 - CAP.part);
  return { arm, cap: (sparLoads.m - (sparLoads.f * JOINT) / 2) / arm };
})();
const cap = (side: 1 | -1) => (x: number, y: number): boolean => x <= ROOT + JOINT && side * y > SPAR.half(x) * (1 - 2 * CAP.part) - 0.01;
const sparFem = fem([8, 12, 16, 20], (n) => beamMesh(SPAR, n), TITANIUM, [
  (m) => [
    ...sparLoads.air.flatMap(({ at, f, over }) => grip(m, (x) => Math.abs(x - at[0]) <= over! + 0.6 * m.h, f, at[0] * f[1])),
    ...grip(m, cap(1), [rootForces.cap, 0], -rootForces.cap * (rootForces.arm / 2)),
    ...grip(m, cap(-1), [-rootForces.cap, 0], -rootForces.cap * (rootForces.arm / 2)),
    ...grip(m, (x) => x <= ROOT + JOINT, [0, -sparLoads.f], -sparLoads.f * (ROOT + JOINT / 2)),
  ],
]);
/** Force in a cap of the spar at the root for a jet lifted with F newtons: the moment over the distance between the caps. */
export const capForce = (F: number): number => rootForces.cap * F;

export const spar: FemPart = {
  name: L('Лонжерон', 'Wing spar'),
  title: L('Главен лонжерон', 'Main spar'),
  steps: sparFem.steps,
  solution: ({ n }) => mix(sparFem.sols(), [n * WEIGHT]),
  study: () => sparFem.study([6 * WEIGHT]),
  of(c): StressResult {
    const F = c.n * WEIGHT;
    const sol = this.solution(c);
    const cells = outer(sol, -1);
    const loads = sparLoads.air.map((l): BeamLoad => ({ ...l, f: [0, l.f[1] * F] }));
    // (The root's own force and moment, for the theory from the root outwards.)
    const held: BeamLoad[] = [...couple(ROOT, -sparLoads.m * F), { at: [ROOT, 0], f: [0, -sparLoads.f * F] }, ...loads];
    const near = cells.find((q) => q.s > ROOT + 2.2 * JOINT)!;
    const of = (): { beam: Beam; loads: BeamLoad[]; cells: typeof cells } => ({ beam: SPAR, loads: held, cells });
    const edge = table(cells.map((q) => [q.s, Math.abs(q.stress)]));
    const arrows = (): PointForce[] => [1, -1].map((s) => ({ at: [s > 0 ? ROOT + 110 : ROOT, s * (SPAR.half(ROOT) * (1 - CAP.part))], f: [s * rootForces.cap * F, 0] }));
    return {
      fields: ['wingR', 'wingL'].map((partId) => ({ partId, allowable: TITANIUM.Rp / S_REQ, stress: (p) => edge(Math.abs(p[2] / S)) })),
      checks: [check(TITANIUM, this.title, sol.peak, L('Най-голямо е в поясите до тялото. Расте право с претоварването.', 'The highest stress is in the caps next to the body. It grows in step with the load factor.'))],
      plots: [
        contourPlot(L('При тялото', 'At the body'), () => ({ sol, scale: 1, zoom: { c: [ROOT + 300, 0], half: 250 }, arrows: arrows(), title: L('Главен лонжерон при тялото: σ по фон Мизес', 'Main spar next to the body: von Mises σ') })),
        against(L('Опън в долния пояс', 'Tension in the lower cap'), L('разстояние от средата на самолета, mm', 'distance from the middle of the jet, mm'), of),
        deformedPlot(L('Огъване', 'Bending'), () => ({ sol: seenFrom(sol, (x) => x < ROOT + JOINT), scale: 1, title: L('Лонжеронът от тялото (вляво) до върха на крилото', 'The spar from the body (left) to the wing tip') })),
        study(STUDY.spar, this.title, sol.peak),
      ],
      values: [
        { label: L('Подемна сила на целия самолет', 'Lift of the whole jet'), value: kN(F) },
        { label: L('От нея върху едно крило извън тялото', 'Of it on one wing outside the body'), value: kN(LIFT_OUT * F) },
        { label: L('Огъващ момент в главния лонжерон при тялото', 'Bending moment in the main spar at the body'), value: kNm(sparLoads.m * F) },
        { label: L('Сила във всеки пояс', 'Force in each cap'), value: kN(capForce(F)) },
        versus(L('пояс до тялото', 'cap next to the body'), near.stress, beamStress(SPAR, held, near.s, near.v)),
        size(sol),
        material(TITANIUM),
      ],
      warnings: [
        BALANCE,
        info(
          `Прието: главният лонжерон поема ${pt(100 * SPAR_SHARE)} % от огъването, останалото – другите лонжерони и обшивката. Крилото с горивото в него тежи ${WING_MASS} kg и в завой го тегли надолу, което разтоварва гредата. Стреловидността не е отчетена. Оцветена е обшивката над лонжерона.`,
          `Assumed: the main spar takes ${pt(100 * SPAR_SHARE)}% of the bending, the other spars and the skin the rest. A wing with the fuel in it has ${WING_MASS} kg and pulls down in a turn, which relieves the beam. The sweep is left out. The colours are on the skin over the spar.`,
        ),
      ],
    };
  },
};

// ------------------------------------------------------------------------------------------------- the lug at the wing's root

/** Radii of the eye and of its bore, thickness, length of the straight shank from the middle of the bore. */
export const LUG = { Ro: 121, Ri: 55, t: 46, shank: 380 };
/**
 * Peak stress over the mean bearing stress F/(2·Ri·t) in a straight lug with a round head and a close-fitting pin:
 * 2.75·(Ro/Ri − 1)^−0.675, for Ro/Ri of 1.5 to 3 (Kathiresan, Hsu and Brussat, Advanced Life Analysis
 * Methods, vol. II, US Air Force, 1984; DTIC ADA150420).
 */
export const lugFactor = (ratio: number): number => 2.75 * (ratio - 1) ** -0.675;
export function lugMesh({ Ro, Ri, t, shank }: typeof LUG, h: number, metal?: { t: (x: number, y: number) => number }): PlateMesh {
  return thick(squareMesh([circle(0, 0, Ro, 144), rect(0, shank, -Ro, Ro)], [circle(0, 0, Ri, 144)], h), metal?.t ?? (() => t));
}
const lugFem = fem([13, 9, 6, 4.2], (h) => lugMesh(LUG, h), GEAR_STEEL, [
  (m) => [...bearing(m, LUG.Ri, { at: [0, 0], f: [-1, 0] }), ...grip(m, (x) => x > LUG.shank - 25, [1, 0], 0)],
]);
/** The bore's middle, across the jet. */
const PIN_Z = 1790;
export const lug: FemPart = {
  name: L('Ухо на крилото', 'Wing lug'),
  title: L('Ухо за окачване на крилото', 'Lug that carries the wing'),
  steps: lugFem.steps,
  solution: ({ n }) => mix(lugFem.sols(), [capForce(n * WEIGHT)]),
  study: () => lugFem.study([capForce(6 * WEIGHT)]),
  of(c): StressResult {
    const sol = this.solution(c);
    const F = capForce(c.n * WEIGHT);
    const press = F / (2 * LUG.Ri * LUG.t);
    const at = locator(sol.mesh);
    const arrows: PointForce[] = [{ at: [-LUG.Ri, 0], f: [-F, 0] }, { at: [LUG.shank, 0], f: [F, 0] }];
    return {
      fields: ['wingR', 'wingL'].map((partId) => ({
        partId,
        allowable: GEAR_STEEL.Rp / S_REQ,
        stress: ([x, , z]) => {
          const s = Math.abs(z / S);
          // (The skin has few points: near the lug's edge they take the value inside it.)
          const across = Math.min(LUG.Ro - 4, Math.max(4 - LUG.Ro, x / S - sparX(s)));
          return s > PIN_Z + LUG.shank ? 0 : (at(Math.max(s - PIN_Z, -Math.sqrt(LUG.Ro ** 2 - across ** 2) + 4), across, sol.fem.nodalVm) ?? press);
        },
      })),
      checks: [check(GEAR_STEEL, this.title, sol.peak, L('Най-голямо е отстрани на отвора, където остава най-малко метал.', 'The highest stress is at the sides of the bore, where the least metal is left.'))],
      plots: [
        contourPlot(L('Напрежение', 'Stress'), () => ({ sol, scale: 1, arrows, title: L('Ухо на крилото: σ по фон Мизес', 'Wing lug: von Mises σ') })),
        deformedPlot(L('Деформация', 'Deformation'), () => ({ sol: seenFrom(sol, (x) => x > LUG.shank - 25), scale: 1, title: L('Отворът се издължава по посока на силата', 'The bore grows longer along the force') })),
        study(STUDY.lug, this.title, sol.peak),
      ],
      values: [
        { label: L('Сила в ухото', 'Force in the lug'), value: kN(F) },
        { label: L('Болт × дебелина на ухото', 'Pin × thickness of the lug'), value: `Ø ${2 * LUG.Ri} × ${LUG.t} mm` },
        { label: L('Средно налягане върху болта', 'Mean pressure on the pin'), value: `${Math.round(press)} MPa` },
        versus(L('ръб на отвора', 'edge of the bore'), sol.peak, lugFactor(LUG.Ro / LUG.Ri) * press),
        size(sol),
        material(GEAR_STEEL),
      ],
      warnings: [
        BALANCE,
        info(
          'Сверката е с публикувана формула за ухо с плътно сглобен болт: σ = 2,75·(Ro/Ri − 1)^−0,675 пъти средното налягане. Формата на ухото е приета – в 3D модела крилото стига до тялото без видимо ухо, затова цветовете са върху обшивката над него.',
          'The check is against a published formula for a lug with a close-fitting pin: σ = 2.75·(Ro/Ri − 1)^−0.675 times the mean pressure. The lug’s shape is assumed – in the 3D model the wing meets the body without a visible lug, so the colours are on the skin over it.',
        ),
      ],
    };
  },
};

// --------------------------------------------------------------------------------------------------- the stabiliser's shaft

/** Outer and inner radius in the body; the flat part inside the stabiliser: half its height, width; where one runs into the other. */
const SHAFT = { R: 32, r: 15, flat: 17, wide: 220, from: 1722, to: 1790 };
const blend = (z: number): number => smooth((z - SHAFT.from) / (SHAFT.to - SHAFT.from));
export const SHAFT_BEAM: Beam = {
  from: 1466,
  to: 2000,
  half: (z) => SHAFT.R + (SHAFT.flat - SHAFT.R) * blend(z),
  width(z, v) {
    const k = blend(z);
    const tube = chord(SHAFT.R, (v * SHAFT.R) / this.half(z)) - (k > 0 ? 0 : chord(SHAFT.r, v));
    return tube * (1 - k) + SHAFT.wide * k;
  },
};
/** The two bearings in the body, and where the stabiliser's force acts: the middle of its area (measured on the model). */
export const BEARINGS = { inner: 1490, outer: 1690, half: 14 };
export const STAB_AT = 2545;
/** Share of the jet's weight times the load factor that one stabiliser carries (assumed). */
export const STAB_SHARE = 0.02;
/** The forces on the shaft for 1 N on the stabiliser. */
export const shaftLoads = (() => {
  const { inner, outer: out, half } = BEARINGS;
  const far = (STAB_AT - inner) / (out - inner);
  return { inner: { at: [inner, 0], f: [0, far - 1], over: half }, outer: { at: [out, 0], f: [0, -far], over: half }, air: { at: [STAB_AT, 0], f: [0, 1] } } satisfies Record<string, BeamLoad>;
})();
/** The stabiliser's ribs hand their load to the shaft over this stretch. */
const RIBS: [number, number] = [1850, 2000];
const shaftFem = fem([10, 14, 20, 28], (n) => beamMesh(SHAFT_BEAM, n), GEAR_STEEL, [
  (m) => [
    ...[shaftLoads.inner, shaftLoads.outer].flatMap(({ at, f, over }) => grip(m, (x) => Math.abs(x - at[0]) <= over, [f[0], f[1]], at[0] * f[1])),
    ...grip(m, (x) => x >= RIBS[0], [0, 1], STAB_AT),
  ],
]);
export const stabShaft: FemPart = {
  name: L('Ос на стабилизатора', 'Stabiliser shaft'),
  title: L('Ос на стабилизатора', 'Shaft of the stabiliser'),
  steps: shaftFem.steps,
  solution: ({ n }) => mix(shaftFem.sols(), [n * WEIGHT * STAB_SHARE]),
  study: () => shaftFem.study([6 * WEIGHT * STAB_SHARE]),
  of(c): StressResult {
    const F = c.n * WEIGHT * STAB_SHARE;
    const sol = this.solution(c);
    const cells = outer(sol, -1);
    const loads = [shaftLoads.inner, shaftLoads.outer].map((l): BeamLoad => ({ ...l, f: [0, l.f[1] * F] }));
    const near = cells.filter((q) => q.s > BEARINGS.inner + 90 && q.s < BEARINGS.outer - 50).pop()!;
    const edge = table(cells.map((q) => [q.s, Math.abs(q.stress)]));
    const M = section(SHAFT_BEAM, loads, BEARINGS.outer + BEARINGS.half).M;
    const arrows = (): PointForce[] => [{ at: [BEARINGS.inner, SHAFT.R], f: [0, loads[0].f[1]] }, { at: [BEARINGS.outer, -SHAFT.R], f: [0, loads[1].f[1]] }, { at: [(RIBS[0] + RIBS[1]) / 2, -SHAFT.flat], f: [0, F] }].map(({ at, f }) => ({ at: [at[0], f[1] > 0 ? -Math.abs(at[1]) : Math.abs(at[1])], f: [0, f[1]] }));
    const shown = (z: number): number => (z < SHAFT_BEAM.from - 10 || z > SHAFT_BEAM.to + 300 ? 0 : z > SHAFT_BEAM.to ? edge(SHAFT_BEAM.to) * (1 - (z - SHAFT_BEAM.to) / 300) : edge(z));
    return {
      fields: ['stabR', 'stabL'].map((partId) => ({ partId, allowable: GEAR_STEEL.Rp / S_REQ, stress: (p) => shown(Math.abs(p[2] / S)) })),
      checks: [check(GEAR_STEEL, this.title, sol.peak, L('Най-голямо е при външния лагер: там рамото на силата е най-дълго.', 'The highest stress is at the outer bearing, where the force has its longest arm.'))],
      plots: [
        contourPlot(L('Напрежение', 'Stress'), () => ({ sol, scale: 1, arrows: arrows(), title: L('Ос на стабилизатора: σ по фон Мизес', 'Shaft of the stabiliser: von Mises σ') })),
        against(L('Опън в долния ръб', 'Tension at the lower edge'), L('разстояние от средата на самолета, mm', 'distance from the middle of the jet, mm'), () => ({ beam: SHAFT_BEAM, loads, cells: cells.filter((q) => q.s < RIBS[0]) })),
        deformedPlot(L('Деформация', 'Deformation'), () => ({ sol: seenFrom(sol, (x) => Math.min(Math.abs(x - BEARINGS.inner), Math.abs(x - BEARINGS.outer)) < BEARINGS.half), scale: 1, title: L('Ос на стабилизатора: деформирана форма', 'Shaft of the stabiliser: deformed shape') })),
        study(STUDY.stabShaft, this.title, sol.peak),
      ],
      values: [
        { label: L('Сила върху единия стабилизатор', 'Force on one stabiliser'), value: kN(F) },
        { label: L('Огъващ момент при външния лагер', 'Bending moment at the outer bearing'), value: kNm(Math.abs(M)) },
        { label: L('Натиск върху външния лагер', 'Load on the outer bearing'), value: kN(Math.abs(loads[1].f[1])) },
        versus(L('между лагерите', 'between the bearings'), near.stress, beamStress(SHAFT_BEAM, loads, near.s, near.v)),
        size(sol),
        material(GEAR_STEEL),
      ],
      warnings: [
        BALANCE,
        info(
          `Прието: всеки стабилизатор носи ${pt(100 * STAB_SHARE)} % от тежестта по претоварването, а оста е кух вал Ø ${2 * SHAFT.R}, който в самия стабилизатор става плосък. В 3D модела се вижда само тънък прът с лоста на сервото. Усукването от лоста е малко и не е отчетено.`,
          `Assumed: each stabiliser carries ${pt(100 * STAB_SHARE)}% of the weight times the load factor, and the shaft is a hollow one of Ø ${2 * SHAFT.R} that turns flat inside the stabiliser. The 3D model shows only a thin rod with the servo’s lever. The twist from the lever is small and left out.`,
        ),
      ],
    };
  },
};
