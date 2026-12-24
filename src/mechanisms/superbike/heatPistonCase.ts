/**
 * The heat section: a piston from an easy ride to full throttle and back – how hot its crown and ring grooves get, and
 * which way the heat leaves. The section is that of the model's piston (engine.ts); the gas comes from heatGas.ts.
 */
import type { HeatCase, HeatPlot, HeatRun, LText, LabWarning, StrengthCheck, Vec3 } from '../../core/types';
import { fmt, lt } from '../../i18n';
import { BORE_R, COMP, CRANK_R, CYLS, boreAxis, pinDistance } from './engine';
import type { Pt } from './fea';
import { rowAt } from './heatDisc';
import { gasCycle } from './heatGas';
import { COOL, GREEN, HOT, MEAN, axes, legend, line, overBand } from './heatPlots';
import { bars, cellAt, drawSection, intoMap, onMap, pointTo, runSection, section, type Face, type Metal, type Run, type Section, type Touch } from './heatSection';
import { S } from './params';
import { nb } from './stressParts';

const L = (bg: string, en: string): LText => ({ bg, en });
/** Forged alloy 2618. */
export const AL2618: Metal & { alpha: number } = { k: 150, rho: 2760, cp: 900, alpha: 22.3e-6 };
/** The model's piston: crown, wall, skirt (mm from the pin), and the middles of its three rings. */
export const PISTON = { top: COMP, under: COMP - 14, wall: BORE_R - 6, r: BORE_R - 0.5, foot: -14, rings: [COMP - 4, COMP - 7.5, COMP - 11], ring: 1.6 };
/** Heat over to the liner through a ring (ring, its flank and the oil film in a row) and through the skirt's film; to the oil. */
const FILM = { ring: 8000, skirt: 1800, land: 250, jet: 2500, mist: 350, oil: 100, mistT: 115 };
/** The liner is hotter than the water behind it: a little at rest, more under full load (heatCylinderCase.ts works it out). */
const LINER = { rest: 12, full: 35, lag: 3 };
/** Before and after the pull. */
export const EASY = { n: 4500, load: 0.12 };
/** Limits, °C: the alloy goes soft for good; the oil in the first groove turns to coke and the ring sticks. And the clearance cold, mm on the diameter, low on the skirt. */
export const LIMIT = { crown: 330, groove: 250, gap: 0.11 };

export interface PistonRide {
  n: number;
  load: number;
  pull: number;
  jets: boolean;
  water: number;
}
let kept: Section | null = null;
export const pistonSection = (d = 1): Section => {
  const make = (): Section => section([0, 40], [PISTON.foot, PISTON.top], d, (r, y) => y > PISTON.under || r > PISTON.wall, AL2618);
  return d === 1 ? (kept ??= make()) : make();
};

export const linerT = (load: number, water: number): number => water + LINER.rest + (LINER.full - LINER.rest) * load;
/** What touches a face of the piston at a speed and load. */
export function pistonTouch(n: number, load: number, jets: boolean, water: number): (f: Face) => Touch | null {
  const gas = gasCycle(n, load);
  const liner = linerT(load, water);
  return (f) => {
    if (f.side === 'up' && f.y > PISTON.top - 1) return { h: gas.hMean, T: gas.feel, way: 'gas' };
    if (f.side === 'out') {
      if (PISTON.rings.some((y) => Math.abs(f.y - y) < PISTON.ring / 2)) return { h: FILM.ring, T: liner, way: 'rings' };
      // Over the first ring the gas still reaches in, weaker and cooled by the walls close on both sides.
      if (f.y > PISTON.rings[0]) return { h: gas.hMean * 0.25, T: (gas.feel + liner) / 2, way: 'gas' };
      return f.y > PISTON.rings[2] ? { h: FILM.land, T: liner, way: 'rings' } : { h: FILM.skirt, T: liner, way: 'skirt' };
    }
    return jets && f.side === 'down' && f.y > 0 ? { h: FILM.jet, T: FILM.oil, way: 'oil' } : { h: FILM.mist, T: FILM.mistT, way: 'oil' };
  };
}

export function pistonHeat(ride: PistonRide, d = 1, fine = 1): Run {
  const easy = pistonTouch(EASY.n, EASY.load, ride.jets, ride.water);
  return runSection(pistonSection(d), easy, [{ time: ride.pull, touch: pistonTouch(ride.n, ride.load, ride.jets, ride.water) }, { time: 25, touch: easy }], fine);
}

/** The pistons where they stand with the crank at `theta`; each place on the section's map. */
const placed = new Map<string, HeatRun['fields']>();
function fieldsAt(theta: number): HeatRun['fields'] {
  const key = theta.toFixed(4);
  let f = placed.get(key);
  if (!f) {
    const s = pistonSection();
    const all = CYLS.map((c) => ({ u: boreAxis(c.bank), at: pinDistance(c, theta), z: c.z }));
    const place = (p: Vec3): [number, number] | null => {
      const [x, y, z] = [p[0] / S, p[1] / S, p[2] / S];
      for (const c of all) {
        const up = x * c.u.x + y * c.u.y - c.at;
        const r = Math.hypot(x * c.u.y - y * c.u.x, z - c.z);
        if (r > BORE_R || up < PISTON.foot - 0.5 || up > COMP + 0.5) continue;
        // Under the crown stand the pin and the rod.
        if (up < PISTON.under - 0.5 && r < PISTON.wall - 0.5) continue;
        return onMap(s, r, up, s.nr, s.ny);
      }
      return null;
    };
    placed.clear();
    placed.set(key, (f = [{ partId: 'pistons', place }]));
  }
  return f;
}

export function pistonRun(ride: PistonRide, theta = 0): HeatRun & { heat: Run } {
  const d = pistonHeat(ride);
  const { sec } = d;
  const n = sec.n;
  const now = (time: number): number[] => rowAt(d, d.T, n, time);
  const spot = { middle: cellAt(sec, 0, COMP - 0.5), groove: cellAt(sec, 38.5, PISTON.rings[0]), skirt: cellAt(sec, 39, -10) };
  // The end of the pull is the hottest moment.
  const end = d.t.findIndex((t) => t >= ride.pull - 1e-9);
  const at = (m: number, c: number): number => d.T[m * n + c];
  const most = Math.max(...d.T.subarray(end * n, (end + 1) * n));
  const range: Pt = [Math.floor(Math.min(...d.T.subarray(0, n)) / 20) * 20, Math.ceil(most / 20) * 20];
  // Skirt and liner both grow; the gap is what is left of the cold one.
  // (The liner follows the throttle within a few seconds.)
  const [cool, warm] = [linerT(EASY.load, ride.water), linerT(ride.load, ride.water)];
  const linerAt = (t: number): number => {
    const up = cool + (warm - cool) * (1 - Math.exp(-Math.min(t, ride.pull) / LINER.lag));
    return t <= ride.pull ? up : cool + (up - cool) * Math.exp(-(t - ride.pull) / LINER.lag);
  };
  const gap = (m: number): number => LIMIT.gap - 2 * BORE_R * ((at(m, spot.skirt) - 20) * AL2618.alpha - (linerAt(d.t[m]) - 20) * 21e-6);
  const tight = d.t.reduce((b, _, m) => (gap(m) < gap(b) ? m : b), 0);
  const way = (k: string, time: number): number => rowAt(d, d.ways[k], 1, time)[0];
  const gasIn = -d.ways.gas[end];

  const warnings: LabWarning[] = [];
  if (at(end, spot.groove) > LIMIT.groove) warnings.push({ level: 'warn', text: L('Маслото в първия канал се овъглява и пръстенът заклинва. Затова силните двигатели пръскат масло отдолу по буталата.', 'The oil in the first groove turns to coke and the ring sticks. That is why powerful engines spray oil on the pistons from below.') });
  if (most > LIMIT.crown) warnings.push({ level: 'warn', text: L(`Над ${LIMIT.crown} °C сплавта омеква трайно и челото може да се пробие.`, `Above ${LIMIT.crown} °C the alloy goes soft for good and the crown may burn through.`) });

  const curve = (c: number) => (m: number): number => at(m, c);
  const over: HeatPlot = {
    label: L('Във времето', 'Over time'),
    moving: true,
    draw(ctx, w, h, _colour, time) {
      const a = axes(ctx, w, h, L('Температура на буталото', 'Temperature of the piston'), L('време, s', 'time, s'), '°C', [0, d.t[d.t.length - 1]], [0, range[1]]);
      overBand(ctx, a, 0, ride.pull);
      for (const [c, colour] of [[spot.middle, HOT], [spot.groove, MEAN], [spot.skirt, COOL]] as const) line(ctx, Array.from(d.t, (t, m): Pt => [a.X(t), a.Y(curve(c)(m))]), colour);
      line(ctx, [[a.X(time), a.y0], [a.X(time), a.y1]], '#ffffff', 1.4);
      legend(ctx, a.x0, [[L('чело', 'crown'), HOT], [L('първи канал', 'first groove'), MEAN], [L('пола', 'skirt'), COOL]]);
    },
  };
  const cut: HeatPlot = {
    label: L('Разрез', 'Section'),
    moving: true,
    draw(ctx, w, h, colour, time) {
      const T = now(time);
      drawSection(ctx, w, h, L('Разрез на буталото', 'The piston cut open'), [{ sec, T }], { r: 62, y: [-18, 30] }, (t) => colour((t - range[0]) / (range[1] - range[0])), (X, Y, k) => {
        ctx.fillStyle = '#6d747e';
        for (const y of PISTON.rings) for (const s of [-1, 1]) ctx.fillRect(s > 0 ? X(38) : X(-BORE_R), Y(y + PISTON.ring / 2), 2.5 * k, PISTON.ring * k);
        for (const s of [-1, 1]) ctx.fillRect(s > 0 ? X(BORE_R) : X(-BORE_R - 1.5), Y(30), 1.5 * k, 48 * k);
        pointTo(ctx, `${fmt(T[spot.middle])} °C`, [X(44), Y(28)], [X(2), Y(COMP - 1)]);
        pointTo(ctx, `${fmt(T[spot.groove])} °C`, [X(44), Y(14)], [X(38), Y(PISTON.rings[0])]);
        pointTo(ctx, `${fmt(T[spot.skirt])} °C`, [X(44), Y(-8)], [X(39), Y(-10)]);
      });
    },
  };
  const paths: HeatPlot = {
    label: L('Накъде отива', 'Where it goes'),
    moving: true,
    draw(ctx, w, h, _colour, time) {
      bars(ctx, w, h, L('Топлина през едно бутало', 'Heat through one piston'), [
        { name: L('от газовете', 'from the gas'), value: -way('gas', time) / 1000, colour: HOT },
        { name: L('през пръстените към цилиндъра', 'through the rings to the cylinder'), value: way('rings', time) / 1000, colour: MEAN },
        { name: L('през полата към цилиндъра', 'through the skirt to the cylinder'), value: way('skirt', time) / 1000, colour: GREEN },
        { name: ride.jets ? L('към маслото от дюзите', 'to the oil from the jets') : L('към маслената мъгла', 'to the oil mist'), value: way('oil', time) / 1000, colour: COOL },
      ], 'kW', (gasIn / 1000) * 1.05, 2);
    },
  };
  const g = gasCycle(ride.n, ride.load);
  const cycle: HeatPlot = {
    label: L('Един цикъл', 'One cycle'),
    moving: false,
    draw(ctx, w, h) {
      const a = axes(ctx, w, h, L('Газовете в цилиндъра за един цикъл', 'The gas in the cylinder over one cycle'), L('ъгъл на вала, °', 'crank angle, °'), '°C', [0, 720], [0, 2500]);
      const hTop = Math.max(...g.h);
      line(ctx, Array.from(g.h, (v, i): Pt => [a.X(i), a.y1 - (v / hTop) * 0.92 * (a.y1 - a.y0)]), COOL, 1.6);
      line(ctx, Array.from(g.T, (v, i): Pt => [a.X(i), a.Y(v - 273.15)]), HOT);
      line(ctx, [[a.x0, a.Y(at(end, spot.middle))], [a.x1, a.Y(at(end, spot.middle))]], '#ffffff', 1.4, [4, 3]);
      legend(ctx, a.x0, [[L('газ', 'gas'), HOT], [L('колко силно грее', 'how strongly it heats'), COOL], [L('чело', 'crown'), '#ffffff']]);
    },
  };

  return {
    heat: d,
    duration: d.t[d.t.length - 1],
    start: d.t[end],
    range,
    fields: fieldsAt(theta),
    map: { w: sec.nr, h: sec.ny },
    temperatures: (time, out) => intoMap(sec, now(time), out, sec.nr),
    now(time) {
      const T = now(time);
      return [
        { label: L('Средата на челото', 'Middle of the crown'), value: `${fmt(T[spot.middle])} °C` },
        { label: L('Канал на първия пръстен', 'Groove of the first ring'), value: `${fmt(T[spot.groove])} °C` },
        { label: L('Пола', 'Skirt'), value: `${fmt(T[spot.skirt])} °C` },
        { label: L('Топлина от газовете', 'Heat from the gas'), value: `${fmt(-way('gas', time) / 1000, 2)} kW` },
      ];
    },
    values: [
      { label: L('Най-горещо', 'Hottest'), value: `${fmt(most)} °C` },
      { label: L('Газове – най-горещи за цикъла', 'Gas – hottest in the cycle'), value: `${fmt(Math.max(...g.T) - 273.15)} °C` },
      { label: L('Газове – средно, както ги усеща челото', 'Gas – mean, as the crown feels it'), value: `${fmt(g.feel)} °C, ${fmt(g.hMean)} W/(m²·K)` },
      { label: L('Налягане – най-високо', 'Pressure – highest'), value: `${fmt(Math.max(...g.p) / 1e5)} bar` },
      { label: L('През пръстените', 'Through the rings'), value: `${fmt((100 * d.ways.rings[end]) / gasIn)} %` },
      { label: L('Към маслото', 'To the oil'), value: `${fmt((100 * d.ways.oil[end]) / gasIn)} %` },
      { label: L('Хлабина в цилиндъра – най-малка', 'Clearance in the cylinder – least'), value: `${fmt(Math.max(0, gap(tight)), 3)} mm` },
      { label: L('Път на буталото за секунда', 'Way of the piston in a second'), value: `${fmt((4 * CRANK_R * ride.n) / 60000, 1)} m/s` },
      { label: L('Сплав 2618', 'Alloy 2618'), value: `k = ${AL2618.k} W/(m·K), α = ${nb(AL2618.alpha * 1e6, 1)}·10⁻⁶ 1/K` },
    ],
    warnings,
    plots: [over, cut, paths, cycle],
    checks: (): StrengthCheck[] => [
      { label: L('Чело', 'Crown'), formula: `T ≤ ${LIMIT.crown} °C`, stress: most, limit: LIMIT.crown, unit: '°C', safety: LIMIT.crown / most, required: 1, note: L('Докъде кованата сплав не омеква трайно (прието).', 'As far as the forged alloy does not go soft for good (assumed).') },
      { label: L('Канал на първия пръстен', 'Groove of the first ring'), formula: `T ≤ ${LIMIT.groove} °C`, stress: at(end, spot.groove), limit: LIMIT.groove, unit: '°C', safety: LIMIT.groove / at(end, spot.groove), required: 1, note: L('Над тази температура маслото се овъглява (прието).', 'Above this temperature the oil turns to coke (assumed).') },
      {
        label: L('Да не заклини в цилиндъра', 'Not to seize in the cylinder'),
        formula: 'ΔD₁ − ΔD₂ ≤ 0,11 mm',
        stress: LIMIT.gap - gap(tight),
        limit: LIMIT.gap,
        unit: 'mm',
        safety: LIMIT.gap / Math.max(1e-3, LIMIT.gap - gap(tight)),
        required: 1,
        note: L('Буталото расте повече от цилиндъра (мери се долу на полата). Студената хлабина 0,11 mm е обичайна за ковано бутало (прието).', 'The piston grows more than the cylinder (measured low on the skirt). A cold clearance of 0.11 mm is usual for a forged piston (assumed).'),
      },
    ],
  };
}

export function pistonCase(): HeatCase {
  return {
    id: 'piston',
    label: L('Бутало', 'Piston'),
    intro: L(
      'Газовете над буталото минават 2000 °C, а алуминият се топи при 550 °C. Спасява го това, че топлината бързо излиза през пръстените и маслото. Дайте газ и вижте за колко секунди се нагрява.',
      'The gas above the piston passes 2000 °C, while its aluminium melts at 550 °C. It is saved by the heat leaving quickly through the rings and the oil. Open the throttle and watch how many seconds it takes to warm up.',
    ),
    note: L(
      'Смята се половин разрез, клетки 1 × 1 mm, стъпка по стъпка. Газовете са от един работен цикъл, пресметнат градус по градус (формула на Вошни), осреднен във времето: буталото е твърде бавно, за да усети отделните запалвания. Колко топлина минава през пръстените, маслото и полата е прието по обичайни стойности. Болтът и мотовилката не са включени.',
      'Half a section is worked out, cells of 1 × 1 mm, step by step. The gas comes from one working cycle, worked out degree by degree (Woschni’s formula) and averaged over time: the piston is far too slow to feel the single firings. How well the rings, the oil and the skirt take the heat is assumed from usual values. The pin and the rod are left out.',
    ),
    params: [
      { id: 'n', label: L('Обороти', 'Engine speed'), kind: 'range', min: 5000, max: 14000, step: 500, default: 12000, format: (v) => `${fmt(v)} min⁻¹` },
      { id: 'load', label: L('Газ', 'Throttle'), kind: 'range', min: 20, max: 100, step: 5, default: 100, format: (v) => `${v} %` },
      { id: 'pull', label: L('Колко дълго', 'For how long'), kind: 'range', min: 5, max: 60, step: 5, default: 30, format: (v) => `${v} s` },
      { id: 'jets', label: L('Дюзи с масло под буталата', 'Oil jets under the pistons'), kind: 'choice', options: [1, 0], default: 1, format: (v) => lt(v ? L('Има', 'Fitted') : L('Няма', 'None')) },
      { id: 'water', label: L('Вода', 'Water'), kind: 'range', min: 60, max: 120, step: 5, default: 90, format: (v) => `${v} °C` },
    ],
    dir: [0.75, 0.35, 1],
    run: (v, angles) => pistonRun({ n: v.n, load: v.load / 100, pull: v.pull, jets: v.jets === 1, water: v.water }, angles.crank ?? 0),
  };
}
