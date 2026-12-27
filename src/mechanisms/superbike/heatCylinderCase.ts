/**
 * The heat section: the wall of a cylinder and its valves, from an easy ride to full throttle and back. The wall is
 * heated by the gas – the upper part for longer, the piston leaves it first – and by the piston's rings and skirt; the
 * valves by the gas before them and the exhaust round them. Sections as in the model (engine.ts).
 */
import type { HeatCase, HeatPlot, HeatRun, LText, LabWarning, StrengthCheck, Vec3 } from '../../core/types';
import { fmt } from '../../i18n';
import { BORE_R, COMP, CRANK_R, CYLS, DECK, LINER_END, ROD, VALVE_DZ, VALVE_L, boreAxis, valveAxis, valveFace, valveLift, type Kind } from './engine';
import type { Pt } from './fea';
import { rowAt } from './heatDisc';
import { gasCycle } from './heatGas';
import { EASY, PISTON, pistonSection, pistonTouch } from './heatPistonCase';
import { COOL, GREEN, HOT, MEAN, SHADE, axes, legend, line, overBand } from './heatPlots';
import { bars, cellAt, drawSection, intoMap, onMap, pointTo, runSection, section, type Face, type Metal, type Run, type Section, type Stretch, type Touch } from './heatSection';
import { CRANK, S } from './params';
import { VALVES } from './physics';

const L = (bg: string, en: string): LText => ({ bg, en });
/** Aluminium with silicon (block), austenitic steel (exhaust valve), chrome-silicon steel (intake valve). */
const BLOCK: Metal = { k: 150, rho: 2700, cp: 900 };
const EXHAUST: Metal = { k: 24, rho: 7800, cp: 560 };
const INTAKE: Metal = { k: 28, rho: 7700, cp: 520 };
/** The wall with the block round the liner, mm; the water washes it from here up. */
const WALL = { t: 7, water: 92 };
/** Heads of the valves (as in the model), the stem's radius; the guide takes hold of the stem between these heights. */
const VALVE = { E: 13, I: 15, stem: 3, guide: [22, 50], top: VALVE_L - 6 };
/** How well heat passes, W/(m²·K): to the water (boiling a little at the hottest spots), to the head through the gasket, seat, guide, port. */
const FILM = { water: 9000, head: 3000, mist: 150, seat: 9000, guide: 2500, port: 800 };
const CLOSED = 1 - VALVES.exhaust.dur / 720;
/** Limits, °C (assumed): the oil film where the first ring turns back, and the steels of the valves. */
export const LIMIT = { wall: 200, E: 850, I: 550 };

export interface CylinderRide {
  n: number;
  load: number;
  pull: number;
  water: number;
}

let kept: { wall: Section; E: Section; I: Section } | null = null;
export const sections = (): { wall: Section; E: Section; I: Section } =>
  (kept ??= {
    wall: section([BORE_R, BORE_R + WALL.t], [LINER_END, DECK], 1, () => true, BLOCK),
    E: valveSection('E'),
    I: valveSection('I'),
  });
function valveSection(kind: Kind): Section {
  const R = VALVE[kind];
  const profile: Pt[] = [[R, -0.5], [R, 1.5], [4.5, 8], [VALVE.stem, 12], [VALVE.stem, VALVE.top]];
  const wide = (y: number): number => {
    const i = Math.max(1, profile.findIndex(([, q]) => q >= y));
    const [[r0, y0], [r1, y1]] = [profile[i - 1], profile[i]];
    return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
  };
  return section([0, 15], [-0.5, VALVE.top], 0.5, (r, y) => r < wide(y), kind === 'E' ? EXHAUST : INTAKE);
}

/** Height of the crown's edge over the crank at each degree of the cycle. */
const edge = (x: number): number => CRANK_R + ROD + COMP - 2.5 - x;

/** What the gas does to the wall at a height, averaged over the cycle: only while the piston is below it. */
export function exposed(n: number, load: number, y: number): { h: number; T: number; share: number } {
  const g = gasCycle(n, load);
  let [h, hT, k] = [0, 0, 0];
  for (let a = 0; a < 720; a++)
    if (y > edge(g.x[a])) {
      h += g.h[a];
      hT += g.h[a] * (g.T[a] - 273.15);
      k++;
    }
  return { h: h / 720, T: h ? hT / h : 0, share: k / 720 };
}

/** Heat the piston brings to the wall (W/m²) at a height: each ring and the skirt give theirs where they pass. */
export function fromPiston(n: number, load: number, water: number): (y: number) => number {
  const settled = runSection(pistonSection(), pistonTouch(n, load, true, water), []);
  const g = gasCycle(n, load);
  const rows = DECK - LINER_END;
  const heat = new Float64Array(rows);
  const give = (from: number, to: number, W: number): void => {
    const cells = Math.max(1, Math.round(to - from));
    for (let a = 0; a < 720; a += 2)
      for (let c = 0; c < cells; c++) {
        const j = Math.floor(CRANK_R + ROD - g.x[a] + from + c + 0.5 - LINER_END);
        heat[Math.max(0, Math.min(rows - 1, j))] += W / 360 / cells;
      }
  };
  for (const y of PISTON.rings) give(y - 0.8, y + 0.8, settled.ways.rings[0] / PISTON.rings.length);
  give(PISTON.foot, PISTON.rings[2] - 1, settled.ways.skirt[0]);
  const ring = 2 * Math.PI * (BORE_R / 1000) * 1e-3;
  return (y) => heat[Math.max(0, Math.min(rows - 1, Math.floor(y - LINER_END)))] / ring;
}

const headT = (load: number, water: number): number => water + 20 + 60 * load;

function wallTouch(n: number, load: number, water: number): (f: Face) => Touch | null {
  const piston = fromPiston(n, load, water);
  return (f) => {
    if (f.side === 'in') {
      const g = exposed(n, load, f.y);
      // The gas and the piston in one: the heat of the piston raises the temperature the film seems to have.
      const h = g.h + FILM.mist * (1 - g.share);
      return { h, T: (g.h * g.T + FILM.mist * (1 - g.share) * 110 + piston(f.y)) / h, way: 'in' };
    }
    if (f.side === 'out') return f.y > WALL.water && f.y < DECK - 4 ? { h: FILM.water, T: water, way: 'water' } : { h: FILM.mist, T: 100, way: 'rest' };
    return f.side === 'up' ? { h: FILM.head, T: headT(load, water), way: 'rest' } : null;
  };
}

function valveTouch(kind: Kind, n: number, load: number, water: number): (f: Face) => Touch | null {
  const g = gasCycle(n, load);
  const R = VALVE[kind];
  // In the port: the exhaust streams past, the fresh mixture on the other side cools.
  const flow = Math.max(0.15, (g.flow / gasCycle(12000, 1).flow) ** 0.8);
  const port: Touch = kind === 'E' ? { h: FILM.port * flow, T: g.exhaust, way: 'port' } : { h: FILM.port * 0.7 * flow, T: 70, way: 'port' };
  return (f) => {
    if (f.side === 'down') return { h: g.hMean, T: g.feel, way: 'gas' };
    if (f.y < 2.6 && f.r > R - 1.6) return { h: FILM.seat * CLOSED, T: headT(load, water) + 20, way: 'seat' };
    if (f.y < VALVE.guide[0]) return port;
    if (f.y < VALVE.guide[1]) return { h: FILM.guide, T: water + 40, way: 'guide' };
    return { h: 300, T: 110, way: 'guide' };
  };
}

export interface CylinderHeat {
  wall: Run;
  E: Run;
  I: Run;
}
export function cylinderHeat(ride: CylinderRide): CylinderHeat {
  const s = sections();
  const go = (sec: Section, touch: (n: number, load: number) => Stretch['touch']): Run => {
    const easy = touch(EASY.n, EASY.load);
    return runSection(sec, easy, [{ time: ride.pull, touch: touch(ride.n, ride.load) }, { time: 25, touch: easy }]);
  };
  return {
    wall: go(s.wall, (n, load) => wallTouch(n, load, ride.water)),
    E: go(s.E, (n, load) => valveTouch('E', n, load, ride.water)),
    I: go(s.I, (n, load) => valveTouch('I', n, load, ride.water)),
  };
}

// ------------------------------------------------------------------ on the model

/** One map for the three: the wall's rows first, then the two valves'. */
const layout = (): { w: number; h: number; E: number; I: number } => {
  const s = sections();
  return { w: s.E.nr, h: s.wall.ny + s.E.ny + s.I.ny, E: s.wall.ny, I: s.wall.ny + s.E.ny };
};
const placed = new Map<string, HeatRun['fields']>();
function fieldsAt(theta: number): HeatRun['fields'] {
  const key = theta.toFixed(4);
  const had = placed.get(key);
  if (had) return had;
  const s = sections();
  const m = layout();
  const bores = CYLS.map((c) => ({ u: boreAxis(c.bank), z: c.z }));
  // (The cylinders are fixed to the frame of the bike, the valves are kept in that of the crank.)
  const wall = (p: Vec3): [number, number] | null => {
    const [x, y, z] = [p[0] / S - CRANK.x, p[1] / S - CRANK.y, p[2] / S];
    for (const { u, z: at } of bores) {
      const up = x * u.x + y * u.y;
      const r = Math.hypot(x * u.y - y * u.x, z - at);
      if (up > LINER_END - 1 && up < DECK + 0.15 && r > BORE_R - 1 && r < BORE_R + WALL.t + 1) return onMap(s.wall, r, up, m.w, m.h);
    }
    return null;
  };
  const valves = CYLS.flatMap((c) =>
    (['I', 'E'] as Kind[]).flatMap((kind) =>
      [-VALVE_DZ, VALVE_DZ].map((dz) => {
        const v = valveAxis(c.bank, kind);
        return { kind, v, at: valveFace(c.bank, kind).setZ(c.z + dz).addScaledVector(v, -valveLift(c, kind, theta)) };
      }),
    ),
  );
  const valve = (p: Vec3): [number, number] | null => {
    const [x, y, z] = [p[0] / S, p[1] / S, p[2] / S];
    for (const { kind, v, at } of valves) {
      const [dx, dy, dz] = [x - at.x, y - at.y, z - at.z];
      const up = dx * v.x + dy * v.y;
      if (up < -1 || up > VALVE.top + 0.1) continue;
      const r = Math.sqrt(Math.max(0, dx * dx + dy * dy + dz * dz - up * up));
      // The spring and its retainer stand round the stem.
      if (r > (up > 12.5 ? VALVE.stem + 0.3 : VALVE[kind] + 0.3)) continue;
      return onMap(s[kind], r, up, m.w, m.h, m[kind]);
    }
    return null;
  };
  const f: HeatRun['fields'] = [{ partId: 'cylinders', place: wall }, { partId: 'valvetrain', place: valve }];
  placed.clear();
  placed.set(key, f);
  return f;
}

export function cylinderRun(ride: CylinderRide, theta = 0): HeatRun & { heat: CylinderHeat } {
  const d = cylinderHeat(ride);
  const m = layout();
  const { t } = d.E;
  const end = t.findIndex((x) => x >= ride.pull - 1e-9);
  const rowOf = (r: Run, i: number): Float32Array => r.T.subarray(i * r.sec.n, (i + 1) * r.sec.n);
  const now = (r: Run, time: number): number[] => rowAt(r, r.T, r.sec.n, time);
  const top = (r: Run): number => Math.max(...rowOf(r, end));
  // Where the first ring turns back, and low down.
  const turn = CRANK_R + ROD + PISTON.rings[0];
  const spot = { turn: cellAt(d.wall.sec, BORE_R, turn), low: cellAt(d.wall.sec, BORE_R, LINER_END + 8), E: cellAt(d.E.sec, 0, 0), I: cellAt(d.I.sec, 0, 0) };
  const at = (r: Run, i: number, c: number): number => r.T[i * r.sec.n + c];
  const most = { E: top(d.E), I: top(d.I), wall: at(d.wall, end, spot.turn) };
  const range: Pt = [Math.floor(Math.min(...rowOf(d.wall, 0)) / 20) * 20, Math.ceil(most.E / 50) * 50];
  const gas = gasCycle(ride.n, ride.load);
  const roofFlux = gas.hMean * (gas.feel - 200);
  const roof = ride.water + roofFlux * (1 / FILM.water + 0.008 / BLOCK.k);

  const warnings: LabWarning[] = [];
  if (most.E > LIMIT.E) warnings.push({ level: 'warn', text: L('Изпускателният клапан е твърде горещ: ръбът му прегаря и цилиндърът губи компресия.', 'The exhaust valve is too hot: its edge burns away and the cylinder loses compression.') });
  if (most.wall > LIMIT.wall) warnings.push({ level: 'warn', text: L('Масленият филм горе на цилиндъра изгаря и пръстените се трият на сухо.', 'The oil film at the top of the cylinder burns off and the rings run dry.') });

  const over: HeatPlot = {
    label: L('Във времето', 'Over time'),
    moving: true,
    draw(ctx, w, h, _colour, time) {
      const a = axes(ctx, w, h, L('Температура на клапаните и стената', 'Temperature of the valves and the wall'), L('време, s', 'time, s'), '°C', [0, t[t.length - 1]], [0, range[1]]);
      overBand(ctx, a, 0, ride.pull);
      for (const [r, c, colour] of [[d.E, spot.E, HOT], [d.I, spot.I, MEAN], [d.wall, spot.turn, COOL]] as const) line(ctx, Array.from(t, (x, i): Pt => [a.X(x), a.Y(at(r, i, c))]), colour);
      line(ctx, [[a.X(time), a.y0], [a.X(time), a.y1]], '#ffffff', 1.4);
      legend(ctx, a.x0, [[L('изпускателен', 'exhaust valve'), HOT], [L('всмукателен', 'intake valve'), MEAN], [L('стена горе', 'wall, top'), COOL]]);
    },
  };
  const cut: HeatPlot = {
    label: L('Разрез', 'Section'),
    moving: true,
    draw(ctx, w, h, colour, time) {
      const [W, E, I] = [now(d.wall, time), now(d.E, time), now(d.I, time)];
      const up = DECK + 2;
      drawSection(ctx, w, h, L('Разрез през цилиндъра и два клапана', 'Through the cylinder and two valves'), [{ sec: d.wall.sec, T: W }, { sec: d.E.sec, T: E, at: [-19, up] }, { sec: d.I.sec, T: I, at: [19, up] }], { r: 100, y: [LINER_END - 2, up + VALVE.top + 2] }, (T) => colour((T - range[0]) / (range[1] - range[0])), (X, Y) => {
        pointTo(ctx, `${fmt(E[spot.E])} °C`, [X(-52), Y(up + 22)], [X(-22), Y(up + 2)]);
        pointTo(ctx, `${fmt(I[spot.I])} °C`, [X(52), Y(up + 22)], [X(22), Y(up + 2)]);
        pointTo(ctx, `${fmt(W[spot.turn])} °C`, [X(60), Y(turn)], [X(BORE_R + 3), Y(turn)]);
        pointTo(ctx, `${fmt(W[spot.low])} °C`, [X(60), Y(LINER_END + 8)], [X(BORE_R + 3), Y(LINER_END + 8)]);
      });
    },
  };
  const length: HeatPlot = {
    label: L('По височина', 'Along the bore'),
    moving: true,
    draw(ctx, w, h, _colour, time) {
      const W = now(d.wall, time);
      const lo = Math.max(0, Math.floor((ride.water - 20) / 20) * 20);
      const a = axes(ctx, w, h, L('Стената отвътре, от дъното до главата', 'The wall inside, from the bottom to the head'), L('до главата, mm', 'to the head, mm'), '°C', [0, DECK - LINER_END], [lo, Math.max(LIMIT.wall, Math.ceil(most.wall / 20) * 20)]);
      const y0 = DECK - LINER_END;
      // The stretch the first ring goes over.
      ctx.fillStyle = SHADE;
      const [p, q] = [a.X(DECK - turn), a.X(Math.min(y0, DECK - turn + 2 * CRANK_R))];
      ctx.fillRect(p, a.y0, q - p, a.y1 - a.y0);
      line(ctx, Array.from({ length: y0 }, (_, i): Pt => [a.X(i + 0.5), a.Y(W[cellAt(d.wall.sec, BORE_R, DECK - i - 0.5)])]), HOT);
      line(ctx, [[a.x0, a.Y(ride.water)], [a.x1, a.Y(ride.water)]], COOL, 1.4, [4, 3]);
      legend(ctx, a.x0, [[L('стена', 'wall'), HOT], [L('вода', 'water'), COOL]]);
    },
  };
  const way = (k: string, time: number): number => (d.E.ways[k] ? rowAt(d.E, d.E.ways[k], 1, time)[0] : 0);
  const paths: HeatPlot = {
    label: L('Изпускателен клапан', 'Exhaust valve'),
    moving: true,
    draw(ctx, w, h, _colour, time) {
      const big = Math.max(-d.E.ways.gas[end] - Math.min(0, d.E.ways.port[end]), d.E.ways.seat[end]);
      bars(ctx, w, h, L('Топлина през един изпускателен клапан', 'Heat through one exhaust valve'), [
        { name: L('от цилиндъра', 'from the cylinder'), value: -way('gas', time), colour: HOT },
        { name: L('от изгорелите газове отзад', 'from the exhaust behind it'), value: Math.max(0, -way('port', time)), colour: MEAN },
        { name: L('през леглото', 'through the seat'), value: way('seat', time), colour: COOL },
        { name: L('през водача на стеблото', 'through the guide of the stem'), value: way('guide', time), colour: GREEN },
      ], 'W', big * 1.05, 0);
    },
  };

  return {
    heat: d,
    duration: t[t.length - 1],
    start: t[end],
    range,
    fields: fieldsAt(theta),
    map: { w: m.w, h: m.h },
    temperatures(time, out) {
      intoMap(d.wall.sec, now(d.wall, time), out, m.w);
      intoMap(d.E.sec, now(d.E, time), out, m.w, m.E);
      intoMap(d.I.sec, now(d.I, time), out, m.w, m.I);
    },
    now(time) {
      return [
        { label: L('Изпускателен клапан, в средата', 'Exhaust valve, middle'), value: `${fmt(now(d.E, time)[spot.E])} °C` },
        { label: L('Всмукателен клапан, в средата', 'Intake valve, middle'), value: `${fmt(now(d.I, time)[spot.I])} °C` },
        { label: L('Стена горе', 'Wall at the top'), value: `${fmt(now(d.wall, time)[spot.turn])} °C` },
        { label: L('Стена долу', 'Wall at the bottom'), value: `${fmt(now(d.wall, time)[spot.low])} °C` },
      ];
    },
    values: [
      { label: L('Изгорели газове на изхода', 'Exhaust gas as it leaves'), value: `${fmt(gas.exhaust)} °C` },
      { label: L('Свод на горивната камера', 'Roof of the combustion chamber'), value: `≈ ${fmt(roof)} °C` },
      { label: L('Топлина към стените на един цилиндър', 'Heat to the walls of one cylinder'), value: `${fmt(gas.loss / 1000, 1)} kW` },
      { label: L('Горният край е открит за газовете', 'The top is open to the gas'), value: `${fmt(100 * exposed(ride.n, ride.load, turn).share)} %` },
      { label: L('През леглото излиза', 'Through the seat goes'), value: `${fmt((100 * d.E.ways.seat[end]) / (d.E.ways.seat[end] + d.E.ways.guide[end]))} %` },
      { label: L('Клапанът се удължава със', 'The valve grows longer by'), value: `${fmt(rowOf(d.E, end).reduce((s, T, c) => (d.E.sec.r[c] < 0.5 ? s + (T - 20) * 18e-6 * 0.5 : s), 0), 2)} mm` },
    ],
    warnings,
    plots: [over, cut, length, paths],
    checks: (): StrengthCheck[] => [
      { label: L('Изпускателен клапан', 'Exhaust valve'), formula: `T ≤ ${LIMIT.E} °C`, stress: most.E, limit: LIMIT.E, unit: '°C', safety: LIMIT.E / most.E, required: 1, note: L('Огнеупорна стомана (прието). Затова двигателите имат хлабина на клапаните: горещият клапан е по-дълъг.', 'Heat-resisting steel (assumed). This is why engines have valve clearance: a hot valve is longer.') },
      { label: L('Всмукателен клапан', 'Intake valve'), formula: `T ≤ ${LIMIT.I} °C`, stress: most.I, limit: LIMIT.I, unit: '°C', safety: LIMIT.I / most.I, required: 1, note: L('Охлажда го студената смес, затова е от по-проста стомана (прието).', 'The cold mixture cools it, so a plainer steel will do (assumed).') },
      { label: L('Масленият филм горе', 'The oil film at the top'), formula: `T ≤ ${LIMIT.wall} °C`, stress: most.wall, limit: LIMIT.wall, unit: '°C', safety: LIMIT.wall / most.wall, required: 1, note: L('Там, където първият пръстен спира и се връща (прието).', 'Where the first ring stops and turns back (assumed).') },
    ],
  };
}

export function cylinderCase(): HeatCase {
  return {
    id: 'cylinder',
    label: L('Цилиндър и клапани', 'Cylinder and valves'),
    intro: L(
      'Най-горещият детайл на двигателя е изпускателният клапан. Той е сред горящите газове от двете страни и се охлажда само докато лежи на леглото си. Стената на цилиндъра има вода зад себе си и остава много по-хладна.',
      'The hottest part of the engine is the exhaust valve. It stands in burning gas on both sides and cools only while it rests on its seat. The wall of the cylinder has water behind it and stays far cooler.',
    ),
    note: L(
      'Три разреза се смятат стъпка по стъпка: стената с клетки 1 mm, клапаните с 0,5 mm. Газовете са същите както при буталото, осреднени за цикъла; всяко място от стената ги усеща само докато буталото е под него, а пръстените му носят топлина, когато минават. Приети са топлопредаването към водата, леглото и водача, и температурата на главата. Сводът на камерата е оценен с проста сметка.',
      'Three sections are worked out step by step: the wall with cells of 1 mm, the valves with 0.5 mm. The gas is the same as for the piston, averaged over the cycle; each place of the wall feels it only while the piston is below, and the rings bring it heat as they pass. How well the water, the seat and the guide take the heat is assumed, and so is the temperature of the head. The roof of the chamber is estimated by a simple sum.',
    ),
    params: [
      { id: 'n', label: L('Обороти', 'Engine speed'), kind: 'range', min: 5000, max: 14000, step: 500, default: 12000, format: (v) => `${fmt(v)} min⁻¹` },
      { id: 'load', label: L('Газ', 'Throttle'), kind: 'range', min: 20, max: 100, step: 5, default: 100, format: (v) => `${v} %` },
      { id: 'pull', label: L('Колко дълго', 'For how long'), kind: 'range', min: 5, max: 60, step: 5, default: 30, format: (v) => `${v} s` },
      { id: 'water', label: L('Вода', 'Water'), kind: 'range', min: 60, max: 120, step: 5, default: 90, format: (v) => `${v} °C` },
    ],
    dir: [0.75, 0.3, 1],
    run: (v, angles) => cylinderRun({ n: v.n, load: v.load / 100, pull: v.pull, water: v.water }, angles.crank ?? 0),
  };
}
