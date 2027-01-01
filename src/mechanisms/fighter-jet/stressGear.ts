/**
 * Four parts of the main landing gear under finite elements at the hardest moment of a touch-down (the panel is stress.ts,
 * the tools stressKit.ts): the leg, a torque link, the wheel's axle and the rod of the jack that holds the leg.
 *
 * Calculated: the push of the runway from the strut's travel (landing.ts), and from it, with the gear's real places in the
 * 3D model, every force between its parts. Assumed: the tyre's drag while it spins up, as a part of that push; the bores
 * of the tubes; the metal. Frame of the leg: s down along it from its top, v forwards, w towards the wheel.
 */
import * as THREE from 'three';
import type { StressResult, Vec3 } from '../../core/types';
import { contourPlot, deformedPlot, locator, squareMesh, type NodeLoad, type PlateMesh, type PlateSolution, type Pt } from '../superbike/fea';
import { bearing, seenFrom, type PointForce } from '../superbike/feaBodies';
import { DOWN, JACK, LINK, MAIN, WEB, knee, onLeg } from './gear';
import { touchDown } from './landing';
import { MAIN_AXLE, S } from './params';
import { BALANCE, GEAR_STEEL, L, S_REQ, beamMesh, beamStress, check, chord, circle, couple, fem, fillet, grip, info, kN, kNm, material, mix, nb, outer, pt, rect, section, size, study, table, thick, versus, type Beam, type BeamLoad, type FemPart, type JetCase } from './stressKit';
import { STUDY } from './stressStudy';
import { against } from './stressWing';

type V3 = [number, number, number];
const vec = (p: readonly number[]): THREE.Vector3 => new THREE.Vector3(p[0], p[1], p[2]);
const TOP = onLeg(1978);
const AHEAD: V3 = [-DOWN[1], DOWN[0], 0];
/** A point of the jet (mm) in the leg's frame, and a direction. */
const way = (p: readonly number[]): V3 => [p[0] * DOWN[0] + p[1] * DOWN[1], p[0] * AHEAD[0] + p[1] * AHEAD[1], p[2]];
export const inLeg = (p: readonly number[]): V3 => way([p[0] - TOP[0], p[1] - TOP[1], p[2] - TOP[2]]);
/** The place along the leg that is at a height over the runway. */
const down = (y: number): number => (1978 - y) / -DOWN[1];

// --------------------------------------------------------------------------------------- the forces at touch-down

/** The strongest push of a strut for a sinking speed, N. */
const pushes = new Map<number, number>();
export function strutPush(sink: number): number {
  let f = pushes.get(sink);
  if (!f) pushes.set(sink, (f = Math.max(...touchDown(sink).map((p) => p.force))));
  return f;
}
/** What the runway does to one main wheel: V upwards, D backwards (at the axle: the tyre's drag spins the free wheel). */
export function runway({ sink, mu }: Pick<JetCase, 'sink' | 'mu'>): { V: number; D: number } {
  const V = strutPush(sink) / (-DOWN[1] + mu * DOWN[0]);
  return { V, D: mu * V };
}

/** A force in the leg's frame. */
interface Force3 {
  at: V3;
  f: V3;
}
const WHEEL = inLeg([MAIN_AXLE.x, MAIN_AXLE.y, MAIN_AXLE.z]);
const EYE = inLeg(JACK.eye);
const KNEE = inLeg(knee(0));
/** Bushes on which the strut slides in the barrel, the end of the strut, the arms to the folding shaft. */
const BUSH = { low: down(832), high: down(1066), half: 14 };
const END = { strut: down(440), head: down(1080) };
const ARMS: [number, number] = [down(1940), down(1765)];

/** Everything that acts on the strut and on the barrel, for a push V and a drag D. */
export function legForces(V: number, D: number): { strut: Force3[]; barrel: Force3[]; jack: number; link: number } {
  const F = way([-D, V, 0]);
  // The jack keeps the leg from turning about the folding shaft: the moments about that slanting line.
  const [p, a] = [vec(MAIN.pivot), vec(MAIN.axis)];
  const u = vec(JACK.eye).sub(vec(JACK.foot)).normalize();
  const about = (at: THREE.Vector3, f: THREE.Vector3): number => at.clone().sub(p).cross(f).dot(a);
  const jack = -about(new THREE.Vector3(MAIN_AXLE.x, MAIN_AXLE.y, MAIN_AXLE.z), new THREE.Vector3(-D, V, 0)) / about(vec(JACK.eye), u);
  // The wheel stands beside the leg, so its drag twists the strut; the torque links hold it with a force across the jet.
  const link = (WHEEL[2] * F[1]) / KNEE[1];
  const own: Force3[] = [{ at: WHEEL, f: F }, { at: KNEE, f: [0, 0, link] }];
  const [low, high]: [V3, V3] = [[0, 0, 0], [0, 0, 0]];
  for (const k of [1, 2] as const) {
    const sum = own.reduce((t, q) => t + q.f[k], 0);
    const m = own.reduce((t, q) => t + q.at[0] * q.f[k] - q.at[k] * q.f[0], 0);
    low[k] = (BUSH.high * sum - m) / (BUSH.low - BUSH.high);
    high[k] = -sum - low[k];
  }
  const gas: V3 = [-F[0], 0, 0];
  const held: Force3[] = [{ at: [END.head, 0, 0], f: gas }, { at: [BUSH.high, 0, 0], f: high }, { at: [BUSH.low, 0, 0], f: low }];
  const back = ({ at, f }: Force3): Force3 => ({ at, f: [-f[0], -f[1], -f[2]] });
  return {
    strut: [...held, ...own],
    barrel: [{ at: [down(1950), 0, 0], f: [F[0], 0, 0] }, ...held.slice(1).map(back), back(own[1]), { at: EYE, f: way(u.multiplyScalar(jack).toArray()) }],
    jack,
    link,
  };
}
/** The forces seen from the side (k = 1, v upwards in the picture) or from the front (k = 2, w). */
const flat = (list: Force3[], k: 1 | 2): PointForce[] => list.map(({ at, f }) => ({ at: [at[0], at[k]], f: [f[0], f[k]] }));
const moment = ({ at, f }: PointForce): number => at[0] * f[1] - at[1] * f[0];

// -------------------------------------------------------------------------------------------------------- the leg

/** Strut: outer radius as in the 3D model, bore assumed. Barrel: its radii there without the rings, wall assumed. */
const STRUT = { R: 46, r: 30 };
export const STRUT_BEAM: Beam = { from: END.head, to: END.strut, half: () => STRUT.R, width: (_s, v) => chord(STRUT.R, v) - chord(STRUT.r, v) };
const barrelR = table([[down(1292), 84], [down(1256), 62]]);
const barrelBore = table([[down(1292), 74], [down(1240), 48]]);
export const BARREL_BEAM: Beam = { from: down(1960), to: down(806), half: barrelR, width: (s, v) => chord(barrelR(s), v) - chord(barrelBore(s), v) };

const zone = (s: number, half: number) => (x: number): boolean => Math.abs(x - s) <= half;
const put = (m: PlateMesh, where: (x: number, y: number) => boolean, list: PointForce[]): NodeLoad[] => grip(m, where, [list.reduce((t, q) => t + q.f[0], 0), list.reduce((t, q) => t + q.f[1], 0)], list.reduce((t, q) => t + moment(q), 0));
function onStrut(m: PlateMesh, list: PointForce[]): NodeLoad[] {
  const [gas, high, low, ...foot] = list;
  return [...put(m, (x) => x < END.head + 8, [gas]), ...put(m, zone(BUSH.high, BUSH.half), [high]), ...put(m, zone(BUSH.low, BUSH.half), [low]), ...put(m, (x) => x > END.strut - 45, foot)];
}
/** What the arms to the folding shaft have to give: the rest. */
const rest = (list: PointForce[]): { f: [number, number]; m: number } => ({ f: [-list.reduce((t, q) => t + q.f[0], 0), -list.reduce((t, q) => t + q.f[1], 0)], m: -list.reduce((t, q) => t + moment(q), 0) });
function onBarrel(m: PlateMesh, list: PointForce[]): NodeLoad[] {
  const [gas, high, low, link, jack] = list;
  const { f, m: turn } = rest(list);
  return [
    ...put(m, (x) => x < BARREL_BEAM.from + 12, [gas]),
    ...put(m, zone(BUSH.high, BUSH.half), [high]),
    ...put(m, zone(BUSH.low, BUSH.half), [low]),
    ...put(m, zone(down(862), 24), [link]),
    ...put(m, zone(EYE[0], 25), [jack]),
    ...grip(m, (x) => x > ARMS[0] && x < ARMS[1], f, turn),
  ];
}
/** Four unit loads on each tube: the push and the drag, from the side and from the front. */
const units = (of: 'strut' | 'barrel', load: (m: PlateMesh, list: PointForce[]) => NodeLoad[]) =>
  ([1, 2] as const).flatMap((k) => [legForces(1, 0), legForces(0, 1)].map((l) => (m: PlateMesh) => load(m, flat(l[of], k))));
export const strutFem = fem([8, 12, 18, 26], (n) => beamMesh(STRUT_BEAM, n), GEAR_STEEL, units('strut', onStrut));
export const barrelFem = fem([8, 12, 18, 26], (n) => beamMesh(BARREL_BEAM, n), GEAR_STEEL, units('barrel', onBarrel));

/** The stress along a tube from both pictures: the pull, and the bending towards +v and +w at its surface. */
export interface Tube {
  side: PlateSolution;
  front: PlateSolution;
  cells: { s: number; pull: number; v: number; w: number; top: number }[];
}
export function tube(of: typeof strutFem, { V, D }: { V: number; D: number }): Tube {
  const [side, front] = [mix(of.sols(), [V, D, 0, 0]), mix(of.sols(), [0, 0, V, D])];
  const [a, b, c, d] = [outer(side, 1), outer(side, -1), outer(front, 1), outer(front, -1)];
  return {
    side,
    front,
    cells: a.map((q, i) => {
      const [pull, v, w] = [(q.stress + b[i].stress) / 2, (q.stress - b[i].stress) / 2, (c[i].stress - d[i].stress) / 2];
      return { s: q.s, pull, v, w, top: Math.abs(pull) + Math.hypot(v, w) };
    }),
  };
}
/** The same from beam theory at one place. */
export function tubeTheory(beam: Beam, list: Force3[], s: number, v: number): number {
  const [a, b] = ([1, 2] as const).map((k) => section(beam, flat(list, k), s));
  return Math.abs(a.N) / a.A + (Math.hypot(a.M, b.M) * v) / a.I;
}
const DEFAULT = { sink: 1.8, mu: 0.5 };
const worst = (t: Tube): Tube['cells'][number] => t.cells.reduce((a, b) => (b.top > a.top ? b : a));
export const TOUCH = info(
  'Силата на пистата идва от свиването на амортисьора при избраната скорост на спускане, а силите между частите – от местата им в 3D модела. Прието: съпротивлението на гумата, докато се завърта, е избраната част от тази сила.',
  'The push of the runway comes from the travel of the strut at the chosen sinking speed, and the forces between the parts from their places in the 3D model. Assumed: the tyre’s drag while it spins up is the chosen part of that push.',
);

export const leg: FemPart = {
  name: L('Главен крак', 'Main leg'),
  title: L('Главен крак на колесника', 'Main leg of the landing gear'),
  steps: strutFem.steps,
  solution: (c) => tube(strutFem, runway(c)).side,
  study: () => strutFem.study([runway(DEFAULT).V, runway(DEFAULT).D, 0, 0]),
  of(c): StressResult {
    const { V, D } = runway(c);
    const forces = legForces(V, D);
    const [strut, barrel] = [tube(strutFem, { V, D }), tube(barrelFem, { V, D })];
    const [a, b] = [worst(strut), worst(barrel)];
    const near = strut.cells.filter((q) => q.s > BUSH.low + 75)[0];
    const list = flat(forces.strut, 1);
    const line = (cells: Tube['cells'], of: 'pull' | 'v' | 'w') => table(cells.map((q) => [q.s, q[of]]));
    const at = [strut, barrel].map((t) => ({ pull: line(t.cells, 'pull'), v: line(t.cells, 'v'), w: line(t.cells, 'w') }));
    const mouth = down(806);
    const surface = (k: 0 | 1, s: number, v: number, w: number, r: number): number => at[k].pull(s) + (at[k].v(s) * v + at[k].w(s) * w) / r;
    const stress = ([x, y, z]: Vec3): number => {
      const [s, v, w] = inLeg([x / S, y / S, Math.abs(z / S)]);
      const r = Math.hypot(v, w);
      if (r < 1 || r > 93) return 0;
      if (r < 46.7 && s > END.head - 4 && s < down(470)) {
        // (The strut has points only at its ends. Its upper end is hidden in the barrel: there the line of the part that is seen, so that the colours on it are right.)
        if (s > mouth) return Math.max(1, Math.abs(surface(0, s, v, w, STRUT.R)));
        const [p, q] = [surface(0, mouth, v, w, STRUT.R), surface(0, down(520), v, w, STRUT.R)];
        return Math.max(1, Math.abs(p + ((p - q) * (mouth - s)) / (down(520) - mouth)));
      }
      return r > 46.7 && s > 0 && s < mouth + 3 ? Math.max(1, Math.abs(surface(1, s, v, w, r))) : 0;
    };
    const arrows = (fs: Force3[], k: 1 | 2, R: number): PointForce[] => flat(fs, k).filter((q) => Math.hypot(...q.f) > 1).map(({ at: [s, v], f }) => ({ at: [Math.min(END.strut, Math.max(0, s)), Math.abs(v) > R ? Math.sign(v) * R : Math.abs(f[1]) > Math.abs(f[0]) ? -Math.sign(f[1]) * R : 0], f }));
    const picture = (k: 1 | 2, bg: string, en: string) => contourPlot(L(bg, en), () => ({ sol: k === 1 ? strut.side : strut.front, scale: 1, arrows: arrows(forces.strut, k, STRUT.R), title: L(`Буталният прът ${k === 1 ? 'отстрани' : 'отпред'}: σ по фон Мизес`, `The strut from the ${k === 1 ? 'side' : 'front'}: von Mises σ`) }));
    return {
      fields: ['mainLegR', 'mainLegL'].map((partId) => ({ partId, allowable: GEAR_STEEL.Rp / S_REQ, stress })),
      checks: [
        check(GEAR_STEEL, L('Крак – бутален прът', 'Leg – the strut'), a.top, L('Най-голямо е при долната втулка, където прътът влиза в цилиндъра: натискът, огъването назад и огъването към колелото са събрани.', 'The highest stress is at the lower bush, where the strut goes into the barrel: the push, the bending backwards and that towards the wheel are added up.')),
        check(GEAR_STEEL, L('Крак – цилиндър', 'Leg – the barrel'), b.top, L('Държи се за оста на сгъване и за цилиндъра, който прибира крака.', 'It is held by the folding shaft and by the jack that draws the leg up.')),
      ],
      plots: [
        picture(1, 'Отстрани', 'From the side'),
        picture(2, 'Отпред', 'From the front'),
        against(L('Буталният прът отстрани: горен ръб', 'The strut from the side: front edge'), L('разстояние от горния край на крака, mm', 'distance from the top of the leg, mm'), () => ({ beam: STRUT_BEAM, loads: list, cells: outer(strut.side, 1).filter((q) => q.s < END.strut - 50) })),
        deformedPlot(L('Деформация', 'Deformation'), () => ({ sol: seenFrom(strut.side, (x) => Math.min(Math.abs(x - BUSH.low), Math.abs(x - BUSH.high)) < BUSH.half), scale: 1, title: L('Буталният прът отстрани: деформирана форма', 'The strut from the side: deformed shape') })),
        study(STUDY.leg, L('Бутален прът, отстрани', 'Strut, from the side'), strut.side.peak),
      ],
      values: [
        { label: L('Сила на пистата върху едно колело', 'Push of the runway on one wheel'), value: kN(V) },
        { label: L('Съпротивление на гумата', 'Drag of the tyre'), value: kN(D) },
        { label: L('Огъващ момент при долната втулка', 'Bending moment at the lower bush'), value: kNm(Math.hypot(...([1, 2] as const).map((k) => section(STRUT_BEAM, flat(forces.strut, k), BUSH.low).M))) },
        { label: L('Сила в цилиндъра за прибиране', 'Force in the retraction jack'), value: kN(Math.abs(forces.jack)) },
        versus(L('прът под втулката', 'strut below the bush'), near.top, tubeTheory(STRUT_BEAM, forces.strut, near.s, outer(strut.side, 1).find((q) => q.s === near.s)!.v)),
        size(strut.side),
        material(GEAR_STEEL),
      ],
      warnings: [
        BALANCE,
        TOUCH,
        info(
          'Кракът се огъва в две посоки, затова е сметнат два пъти – отстрани и отпред – и напреженията са събрани по обиколката. Наклонът му напред помага: част от силата нагоре уравновесява съпротивлението на гумата. Каналът в пръта (Ø 60) и стената на цилиндъра (10–14 mm) са приети.',
          'The leg bends two ways, so it is worked out twice, from the side and from the front, and the stresses are added round its surface. Its forward slant helps: part of the upward push balances the drag of the tyre. The bore of the strut (Ø 60) and the wall of the barrel (10–14 mm) are assumed.',
        ),
      ],
    };
  },
};

// ------------------------------------------------------------------------------------------------ the upper torque link

/** As in gear.ts: bars 16 thick at ±38, as high as their round ends, a plate between them, pins at both ends. */
const BARS = { at: 38, half: 8, high: [20, 16] as const };
const PINS = { leg: { r: 13, half: 52 }, knee: { r: 9, half: 50 } };
const LUG_HALF = 26;
/** Radius in the corners between plate and bars. */
const FILLET = 18;
const barHigh = (x: number): number => 2 * (BARS.high[0] + ((BARS.high[1] - BARS.high[0]) * Math.min(LINK.l, Math.max(0, x))) / LINK.l);
/** The plate grows into the bars over its last millimetres. */
const webDepth = (x: number, y: number): number => 2 * WEB.r + (barHigh(x) - 2 * WEB.r) * Math.min(1, Math.max(0, 1 - (BARS.at - BARS.half - Math.abs(y)) / 7));
const linkMesh = (h: number): PlateMesh => {
  const { l } = LINK;
  const web = [WEB.upper[0] * l - WEB.r, WEB.upper[1] * l + WEB.r];
  const bar = (i: number): [number, number, number, number] => [-BARS.high[0], l + BARS.high[1], i * BARS.at - BARS.half, i * BARS.at + BARS.half];
  const mesh = squareMesh([rect(...bar(1)), rect(...bar(-1)), rect(web[0], web[1], -BARS.at, BARS.at), rect(-PINS.leg.r, PINS.leg.r, -PINS.leg.half, PINS.leg.half), rect(l - PINS.knee.r, l + PINS.knee.r, -PINS.knee.half, PINS.knee.half), ...[1, -1].flatMap((i) => [fillet(web[0], i * (BARS.at - BARS.half), -1, -i, FILLET), fillet(web[1], i * (BARS.at - BARS.half), 1, -i, FILLET)])], [], h);
  return thick(mesh, (x, y) => {
    if (Math.abs(Math.abs(y) - BARS.at) < BARS.half) return barHigh(x);
    if (x > web[0] - FILLET - 1 && x < web[1] + FILLET + 1) return webDepth(x, y);
    return Math.max(1, x < l / 2 ? chord(PINS.leg.r, x) : chord(PINS.knee.r, x - l));
  });
};
const linkOn = [
  (m: PlateMesh): NodeLoad[] => [
    ...grip(m, (x, y) => Math.abs(x - LINK.l) < PINS.knee.r + 0.1 && Math.abs(y) > 14 && Math.abs(y) < 30, [0, 1], LINK.l),
    ...grip(m, (x, y) => Math.abs(x) < PINS.leg.r + 0.1 && Math.abs(y) < LUG_HALF, [0, -1], -LINK.l),
  ],
];
/** (The pins are in the model, but are checked by hand: as flat plates with a round section their edges would mislead.) */
const linkCounts = (x: number, y: number): boolean => x > PINS.leg.r + 5 && x < LINK.l - PINS.knee.r - 5 && Math.abs(y) <= BARS.at + BARS.half;
export const linkFem = fem([4, 2.6, 2, 1.3], linkMesh, GEAR_STEEL, linkOn, linkCounts);
/** The link's middle as a beam: two flanges and a web. */
export const LINK_BEAM: Beam = { from: 0, to: LINK.l, half: () => BARS.at + BARS.half, width: (s, v) => webDepth(s, v) };
export const linkLoads = (F: number): BeamLoad[] => [...couple(0, -F * LINK.l), { at: [0, 0], f: [0, -F] }];
/** The pin at the leg, by hand: each bar pulls it along the arm, this far beside the leg's lug; stress by von Mises. */
export function pinStress(F: number): number {
  const pull = (F * LINK.l) / (2 * BARS.at);
  const area = Math.PI * PINS.leg.r ** 2;
  const bend = (pull * (BARS.at - LUG_HALF)) / ((area * PINS.leg.r) / 4);
  return Math.hypot(bend, Math.sqrt(3) * (pull / area));
}
/** Mean stress along x in a small zone, and the height of its middle. */
export function probe(sol: PlateSolution, is: (x: number, y: number) => boolean): { s: number; v: number; stress: number } {
  const { x, y, tri } = sol.mesh;
  let [n, s, v, sum] = [0, 0, 0, 0];
  for (let e = 0; e < tri.length / 3; e++) {
    const [a, b, c] = [tri[3 * e], tri[3 * e + 1], tri[3 * e + 2]];
    const [px, py] = [(x[a] + x[b] + x[c]) / 3, (y[a] + y[b] + y[c]) / 3];
    if (is(px, py)) [n, s, v, sum] = [n + 1, s + px, v + py, sum + sol.fem.sx[e]];
  }
  return { s: s / n, v: v / n, stress: sum / n };
}
const KNEE_PLACE = knee(0);
export const torqueLink: FemPart = {
  name: L('Шарнирна ножица', 'Torque link'),
  title: L('Горно рамо на шарнирната ножица', 'Upper arm of the torque links'),
  steps: linkFem.steps,
  solution: (c) => mix(linkFem.sols(), [Math.abs(legForces(runway(c).V, runway(c).D).link)]),
  study: () => linkFem.study([Math.abs(legForces(runway(DEFAULT).V, runway(DEFAULT).D).link)]),
  of(c): StressResult {
    const { V, D } = runway(c);
    const F = Math.abs(legForces(V, D).link);
    const sol = this.solution(c);
    const find = locator(sol.mesh);
    const half = BARS.at + BARS.half;
    const mid = probe(sol, (x, y) => Math.abs(x - 125) < 8 && y < -half + 5);
    const along = vec(KNEE_PLACE).sub(vec(LINK.a)).normalize();
    const arrows: PointForce[] = [{ at: [LINK.l, -half], f: [0, F] }, { at: [0, PINS.leg.half], f: [0, -F] }, { at: [-PINS.leg.r, -LUG_HALF], f: [1.6 * F, 0] }, { at: [PINS.leg.r, LUG_HALF], f: [-1.6 * F, 0] }];
    return {
      fields: ['mainLegR'].map((partId) => ({
        partId,
        allowable: GEAR_STEEL.Rp / S_REQ,
        stress: ([px, py, pz]) => {
          const d = new THREE.Vector3(px / S - LINK.a[0], py / S - LINK.a[1], 0);
          const s = d.dot(along);
          const off = Math.abs(d.x * along.y - d.y * along.x);
          const w = Math.abs(pz / S) - TOP[2];
          if (off > 21 || s < -21 || s > LINK.l + 17 || Math.abs(w) > 53) return 0;
          // (Not the lower arm and the leg's own lug, which lie between the bars.)
          if (Math.abs(w) < BARS.at - BARS.half - 1 && off > WEB.r + 1) return 0;
          return Math.max(1, find(s, w, sol.fem.nodalVm) ?? 0);
        },
      })),
      checks: [check(GEAR_STEEL, this.title, sol.peak, L('Най-голямо е там, където вилката излиза от стената между двете планки: там остава само тънката планка.', 'The highest stress is where the fork leaves the plate between the two bars: only the thin bars are left there.')), check(GEAR_STEEL, L('Болтът при крака', 'Pin at the leg'), pinStress(F), L('Сметнат на ръка: огъване и срязване между планките и ухото на крака.', 'Worked out by hand: bending and shear between the bars and the leg’s lug.'))],
      plots: [
        contourPlot(L('Напрежение', 'Stress'), () => ({ sol, scale: 1, arrows, title: L('Рамо на ножицата отгоре: σ по фон Мизес', 'Torque link from above: von Mises σ') })),
        deformedPlot(L('Деформация', 'Deformation'), () => ({ sol: seenFrom(sol, (x, y) => Math.abs(x) < PINS.leg.r && Math.abs(y) < LUG_HALF), scale: 1, title: L('Рамото се огъва настрани', 'The arm bends sideways') })),
        study(STUDY.torqueLink, this.title, sol.peak),
      ],
      values: [
        { label: L('Усукващ момент около крака', 'Torque about the leg'), value: kNm(Math.abs(F * KNEE[1])) },
        { label: L('Странична сила в шарнира', 'Sideways force at the knee'), value: kN(F) },
        versus(L('средата на рамото', 'middle of the arm'), mid.stress, beamStress(LINK_BEAM, linkLoads(F), mid.s, mid.v)),
        size(sol),
        material(GEAR_STEEL),
      ],
      warnings: [
        BALANCE,
        TOUCH,
        info(
          `Колелото стои на ${Math.round(WHEEL[2])} mm встрани от крака, затова съпротивлението му иска да го завърти. Ножицата го държи право, но оставя пръта да се движи нагоре и надолу. Стената между двете планки е нужна: без нея рамото би се сгънало настрани. Болтовете са в модела, но болтът при крака е проверен и на ръка, защото кръглото му сечение не личи в равнинен модел.`,
          `The wheel stands ${Math.round(WHEEL[2])} mm beside the leg, so its drag wants to turn it. The torque links keep it straight but let the strut move up and down. The plate between the two bars is needed: without it the arm would fold sideways. The pins are in the model, but the one at the leg is checked by hand too, since its round section does not show in a flat model.`,
        ),
      ],
    };
  },
};

// ------------------------------------------------------------------------------------------------------ the wheel's axle

/** Across the jet, mm: the axle sits in the foot of the strut, the wheel turns on two bearings. Radius as in the 3D model, bore assumed. */
const AXLE = { R: 42, r: 24, from: 1400, housing: 1512, to: 1716, bearing: 35 };
export const AXLE_BEAM: Beam = { from: AXLE.from, to: AXLE.to, half: () => AXLE.R, width: (_s, v) => chord(AXLE.R, v) - chord(AXLE.r, v) };
export const axleLoads: BeamLoad[] = (() => {
  const [a, b, w] = [AXLE.from + 14, AXLE.housing - 14, MAIN_AXLE.z];
  const far = (w - a) / (b - a);
  return [{ at: [a, 0], f: [0, far - 1], over: 14 }, { at: [b, 0], f: [0, -far], over: 14 }, ...[-1, 1].map((i): BeamLoad => ({ at: [w + i * AXLE.bearing, 0], f: [0, 0.5], over: 12 }))];
})();
export const axleFem = fem([8, 12, 18, 26], (n) => beamMesh(AXLE_BEAM, n), GEAR_STEEL, [(m) => axleLoads.flatMap(({ at, f, over }) => grip(m, zone(at[0], over!), [f[0], f[1]], at[0] * f[1]))]);
const onAxle = (c: Pick<JetCase, 'sink' | 'mu'>): number => Math.hypot(runway(c).V, runway(c).D);
export const axle: FemPart = {
  name: L('Ос на колелото', 'Wheel axle'),
  title: L('Ос на главното колело', 'Axle of the main wheel'),
  steps: axleFem.steps,
  solution: (c) => mix(axleFem.sols(), [onAxle(c)]),
  study: () => axleFem.study([onAxle(DEFAULT)]),
  of(c): StressResult {
    const F = onAxle(c);
    const sol = this.solution(c);
    const loads = axleLoads.map((l): BeamLoad => ({ ...l, f: [0, l.f[1] * F] }));
    const cells = outer(sol, -1);
    const near = cells.find((q) => q.s > AXLE.housing + 45)!;
    const edge = table(cells.map((q) => [q.s, Math.abs(q.stress)]));
    const arrows = (): PointForce[] => loads.map(({ at, f }) => ({ at: [at[0], f[1] > 0 ? -AXLE.R : AXLE.R], f: [f[0], f[1]] }));
    return {
      fields: ['mainLegR'].map((partId) => ({
        partId,
        allowable: GEAR_STEEL.Rp / S_REQ,
        stress: ([x, y, z]) => {
          const w = Math.abs(z / S);
          return w < AXLE.housing - 8 || Math.hypot(x / S - onLeg(402)[0], y / S - 402) > AXLE.R + 1 ? 0 : Math.max(1, edge(w));
        },
      })),
      checks: [check(GEAR_STEEL, this.title, sol.peak, L('Най-голямо е там, където оста излиза от крака.', 'The highest stress is where the axle comes out of the leg.'))],
      plots: [
        contourPlot(L('Напрежение', 'Stress'), () => ({ sol, scale: 1, arrows: arrows(), title: L('Ос на колелото: σ по фон Мизес', 'Wheel axle: von Mises σ') })),
        against(L('Опън в долния ръб', 'Tension at the lower edge'), L('разстояние от средата на самолета, mm', 'distance from the middle of the jet, mm'), () => ({ beam: AXLE_BEAM, loads, cells })),
        deformedPlot(L('Деформация', 'Deformation'), () => ({ sol: seenFrom(sol, (x) => x < AXLE.housing), scale: 1, title: L('Ос на колелото: деформирана форма', 'Wheel axle: deformed shape') })),
        study(STUDY.axle, this.title, sol.peak),
      ],
      values: [
        { label: L('Сила върху колелото', 'Force on the wheel'), value: kN(F) },
        { label: L('Рамо от крака до средата на колелото', 'Arm from the leg to the middle of the wheel'), value: `${Math.round(MAIN_AXLE.z - AXLE.housing)} mm` },
        { label: L('Огъващ момент при крака', 'Bending moment at the leg'), value: kNm(Math.abs(section(AXLE_BEAM, loads, AXLE.housing).M)) },
        versus(L('между крака и колелото', 'between leg and wheel'), near.stress, beamStress(AXLE_BEAM, loads, near.s, near.v)),
        size(sol),
        material(GEAR_STEEL),
      ],
      warnings: [
        BALANCE,
        TOUCH,
        info(`Оста е куха (канал Ø ${2 * AXLE.r} mm, приет): средата почти не работи при огъване, а тежи. В 3D модела се вижда само късото парче между крака и джантата.`, `The axle is hollow (bore Ø ${2 * AXLE.r} mm, assumed): its middle hardly works in bending, but weighs. The 3D model shows only the short piece between the leg and the rim.`),
      ],
    };
  },
};

// ---------------------------------------------------------------------------------------------- the rod of the main jack

/** Rod as in the 3D model; its eye (radii, thickness) assumed. The shank runs on to the mouth of the barrel. */
const ROD = { r: JACK.rod, Ro: 27, Ri: 12, t: 25, long: 165 };
/** The eye runs into the rod in a smooth neck: half its height at x. */
const neckHalf = (x: number): number => ROD.r + (21 - ROD.r) * Math.min(1, Math.max(0, (50 - x) / 33)) ** 2.2;
const NECK: Pt[] = (() => {
  const top = Array.from({ length: 17 }, (_, i): Pt => [17 + (33 * i) / 16, neckHalf(17 + (33 * i) / 16)]);
  return [[0, -18], [0, 18], ...top, ...top.map(([x, y]): Pt => [x, -y]).reverse()];
})();
const rodMesh = (h: number): PlateMesh => thick(squareMesh([circle(0, 0, ROD.Ro, 96), rect(0, ROD.long, -ROD.r, ROD.r), NECK], [circle(0, 0, ROD.Ri, 72)], h), (x, y) => {
    // (Flat in the eye, round in the rod; in the neck one turns into the other.)
    const flat = x < 50 ? Math.min(1, Math.max(0, (46 - x) / 26)) : 0;
    return Math.max(1, flat * ROD.t + (1 - flat) * chord(x < 50 ? neckHalf(x) : ROD.r, y));
  });
/** 1 N of pull, and of push. (The skin that the pin presses on is left out of the peak: a contact, not a stretched part.) */
export const rodFem = fem([3, 2.1, 1.5, 1.05], rodMesh, GEAR_STEEL, [(m) => [...bearing(m, ROD.Ri, { at: [0, 0], f: [-1, 0] }), ...grip(m, (x) => x > ROD.long - 10, [1, 0], 0)], (m) => [...bearing(m, ROD.Ri, { at: [0, 0], f: [1, 0] }), ...grip(m, (x) => x > ROD.long - 10, [-1, 0], 0)]], (x, y) => !(x > 0 && Math.abs(y) < ROD.Ri && Math.hypot(x, y) < ROD.Ri + 3));
const rodPull = (c: Pick<JetCase, 'sink' | 'mu'>): number => -legForces(runway(c).V, runway(c).D).jack;
const pulled = (F: number): [number, number] => [Math.max(0, F), Math.max(0, -F)];
const SPAN_JACK = vec(JACK.foot).distanceTo(vec(JACK.eye));
/** Buckling load of the jack between its two eyes, as if it were all as thin as its rod: on the safe side. */
const EULER = (Math.PI ** 2 * GEAR_STEEL.E * ((Math.PI / 4) * ROD.r ** 4)) / (2 * (SPAN_JACK - JACK.barrel)) ** 2;
export const jackRod: FemPart = {
  name: L('Прът на цилиндъра', 'Actuator rod'),
  title: L('Прът на цилиндъра, който прибира крака', 'Rod of the jack that draws the leg up'),
  steps: rodFem.steps,
  solution: (c) => mix(rodFem.sols(), pulled(rodPull(c))),
  study: () => rodFem.study(pulled(rodPull(DEFAULT))),
  of(c): StressResult {
    const F = rodPull(c);
    const sol = this.solution(c);
    const shank = F / (Math.PI * ROD.r ** 2);
    const mid = probe(sol, (x) => x > 75 && x < 125);
    // (Weighted by the area of the round section, which is thin at the edges.)
    const mean = ((): number => {
      const { x, y, tri, depth } = sol.mesh;
      let [sum, area] = [0, 0];
      for (let e = 0; e < tri.length / 3; e++) {
        const [a, b, k] = [tri[3 * e], tri[3 * e + 1], tri[3 * e + 2]];
        const px = (x[a] + x[b] + x[k]) / 3;
        if (px < 75 || px > 125) continue;
        const w = Math.abs((x[b] - x[a]) * (y[k] - y[a]) - (x[k] - x[a]) * (y[b] - y[a])) * depth![e];
        [sum, area] = [sum + w * sol.fem.sx[e], area + w];
      }
      return sum / area;
    })();
    const find = locator(sol.mesh);
    const u = vec(JACK.foot).sub(vec(JACK.eye)).normalize();
    const s = Math.sign(F) || 1;
    const arrows: PointForce[] = [{ at: [-s * ROD.Ri, 0], f: [-F, 0] }, { at: [ROD.long, 0], f: [F, 0] }];
    return {
      fields: ['mainLegR'].map((partId) => ({
        partId,
        allowable: GEAR_STEEL.Rp / S_REQ,
        stress: ([x, y, z]) => {
          const d = new THREE.Vector3(x / S, y / S, Math.abs(z / S)).sub(vec(JACK.eye));
          const t = d.dot(u);
          const off = Math.sqrt(Math.max(0, d.lengthSq() - t * t));
          if (t < -20 || t > SPAN_JACK - JACK.barrel + 60 || off > 20) return 0;
          return Math.max(1, off < ROD.r + 0.5 && t > ROD.Ro ? Math.abs(shank) : (find(t, Math.max(off, ROD.Ri + 1), sol.fem.nodalVm) ?? Math.abs(shank)));
        },
      })),
      checks: [
        check(GEAR_STEEL, this.title, sol.peak, L('Най-голямо е в ухото, край болта – не в самия прът.', 'The highest stress is in the eye, next to the pin – not in the rod itself.')),
        ...(F < 0 ? [{ label: L('Прътът не се изкълчва', 'The rod does not buckle'), formula: 'F_cr = π²·E·I / (2·l)²', stress: -F / 1000, limit: EULER / 1000, unit: 'kN', safety: EULER / -F, required: 2 }] : []),
      ],
      plots: [
        contourPlot(L('Напрежение', 'Stress'), () => ({ sol, scale: 1, arrows, title: L('Прът на цилиндъра: σ по фон Мизес', 'Actuator rod: von Mises σ') })),
        deformedPlot(L('Деформация', 'Deformation'), () => ({ sol: seenFrom(sol, (x) => x > ROD.long - 10), scale: 1, title: L('Прът на цилиндъра: деформирана форма', 'Actuator rod: deformed shape') })),
        study(STUDY.jackRod, this.title, sol.peak),
      ],
      values: [
        { label: F < 0 ? L('Натиск в пръта', 'Push in the rod') : L('Опън в пръта', 'Pull in the rod'), value: kN(Math.abs(F)) },
        { label: L('Прът / болт', 'Rod / pin'), value: `Ø ${nb(2 * ROD.r)} / Ø ${2 * ROD.Ri} mm` },
        versus(L('прътът, σ = F / A', 'the rod, σ = F / A'), mean, shank),
        size(sol),
        material(GEAR_STEEL),
      ],
      warnings: [
        BALANCE,
        TOUCH,
        info(
          `Когато колесникът е спуснат, цилиндърът е и подпора: държи крака да не се сгъне около оста си. Средно в пръта има ${pt(Math.abs(mid.stress))} MPa; ухото (Ø ${2 * ROD.Ro} × ${ROD.t} mm) е прието.`,
          `With the gear down the jack is also a strut: it keeps the leg from folding about its shaft. The rod itself has about ${pt(Math.abs(mid.stress))} MPa; the eye (Ø ${2 * ROD.Ro} × ${ROD.t} mm) is assumed.`,
        ),
      ],
    };
  },
};
