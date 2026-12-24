/** The heat section: the exhaust – a stretch at full work, then standing (the model: heatExhaust.ts). */
import type { HeatCase, HeatPlot, HeatRun, LText, LabWarning, StrengthCheck, Vec3 } from '../../core/types';
import { fmt, lt } from '../../i18n';
import { DIM, FONT, INK, type Pt } from './fea';
import { rowAt } from './heatDisc';
import { SILENCER, STEEL, coneEnds, exhaustHeat, layout, onSilencer, pipes, sleeveAt, type ExhaustHeat, type ExhaustRide, type Name } from './heatExhaust';
import { gasCycle } from './heatGas';
import { COOL, GREEN, GREY, HOT, MEAN, axes, legend, line, overBand } from './heatPlots';
import { bars, pointTo } from './heatSection';
import { S } from './params';
import { DIR, FRONT, LEN } from './silencer';

const L = (bg: string, en: string): LText => ({ bg, en });
/** Limits, °C: stainless steel before it scales (assumed); titanium alloys made for exhausts (at 760 °C they are tried in air – Kosaka, Fox, Faller, Ti-2007; pure titanium is held good to 600 °C there); the resin of the carbon (assumed). */
export const LIMIT = { steel: 870, titanium: 760, carbon: 200 };
/** Metal starts to glow in the dark from about here. */
const GLOWS = 525;

// ------------------------------------------------------------------ on the model

const NAMES: Name[] = ['A', 'B', 'one', 'upper', 'lower'];
/** The map: a row for each pipe, then for each silencer its outside and its core; along them so many cells. */
const MAP = { w: 128, h: NAMES.length + 4 };
/** Cells of space (mm) that name the pieces of pipe near them: 120 000 points are asked for. */
const BOX = 32;
let near: Map<number, [branch: number, cell: number][]> | null = null;
const boxOf = (i: number, j: number, k: number): number => (i + 64) * 65536 + (j + 64) * 256 + (k + 64);
function nearPipes(): NonNullable<typeof near> {
  if (near) return near;
  near = new Map();
  const { pipes: P } = pipes();
  NAMES.forEach((name, b) =>
    P[name].at.forEach((p, c) => {
      const reach = P[name].r[c] + 14;
      const [lo, hi] = [-reach, reach].map((d) => [p.x + d, p.y + d, p.z + d].map((v) => Math.floor(v / BOX)));
      for (let i = lo[0]; i <= hi[0]; i++)
        for (let j = lo[1]; j <= hi[1]; j++)
          for (let k = lo[2]; k <= hi[2]; k++) {
            const key = boxOf(i, j, k);
            const list = near!.get(key);
            if (list) list.push([b, c]);
            else near!.set(key, [[b, c]]);
          }
    }),
  );
  return near;
}
const inRow = (share: number, r: number): [number, number] => [Math.max(0.5, Math.min(MAP.w - 0.5, share * MAP.w)) / MAP.w, (r + 0.5) / MAP.h];

export function placeOn(p: Vec3): [number, number] | null {
  const [x, y, z] = [p[0] / S, p[1] / S, p[2] / S];
  if (x < 190) {
    const q = onSilencer(x, y, z);
    if (q.s > 2 && q.s < LEN + 40 && q.r < 62) return inRow(q.s / LEN, NAMES.length + 2 * q.side + (q.r < 30 && q.s > coneEnds ? 1 : 0));
  }
  const list = nearPipes().get(boxOf(Math.floor(x / BOX), Math.floor(y / BOX), Math.floor(z / BOX)));
  if (!list) return null;
  const { pipes: P } = pipes();
  let best = Infinity;
  let at: [number, number] | null = null;
  for (const [b, c] of list) {
    const pipe = P[NAMES[b]];
    const m = pipe.at[c];
    // How far from the pipe's outside: where two meet the nearer one counts.
    const [dx, dy, dz] = [x - m.x, y - m.y, z - m.z];
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz) - pipe.r[c];
    if (d < best) [best, at] = [d, [b, c]];
  }
  if (!at || best > 6) return null;
  const pipe = P[NAMES[at[0]]];
  // Between the cells: how far the point lies along the pipe from the middle of its cell.
  const c = at[1];
  const [q, w] = [pipe.at[Math.max(0, c - 1)], pipe.at[Math.min(pipe.n - 1, c + 1)]];
  const [tx, ty, tz] = [w.x - q.x, w.y - q.y, w.z - q.z];
  const m = pipe.at[c];
  const on = ((x - m.x) * tx + (y - m.y) * ty + (z - m.z) * tz) / Math.hypot(tx, ty, tz) / pipe.ds;
  return inRow((c + 0.5 + Math.max(-1, Math.min(1, on))) / pipe.n, at[0]);
}
const FIELDS: HeatRun['fields'] = [{ partId: 'exhaust', place: placeOn }];

/** A stretch of the row of temperatures (`from`, every `step`th of `n`) spread over a row of the map. */
function spread(T: ArrayLike<number>, from: number, n: number, step: number, out: Float32Array, r: number): void {
  for (let i = 0; i < MAP.w; i++) {
    const at = Math.max(0, Math.min(n - 1, ((i + 0.5) / MAP.w) * n - 0.5));
    const k = Math.min(n - 2, Math.floor(at));
    out[r * MAP.w + i] = T[from + k * step] * (1 - at + k) + T[from + (k + 1) * step] * (at - k);
  }
}

// ------------------------------------------------------------------ the run

export function exhaustRun(ride: ExhaustRide): HeatRun & { heat: ExhaustHeat } {
  const d = exhaustHeat(ride);
  const at = layout();
  const { pipes: P, joins } = pipes();
  const end = d.t.length - 1;
  const now = (time: number): number[] => rowAt(d, d.T, at.width, time);
  const rowOf = (i: number): Float32Array => d.T.subarray(i * at.width, (i + 1) * at.width);
  const cells = NAMES.flatMap((name) => P[name].wall.map((w, i) => ({ c: at.wall[name] + i, steel: w === STEEL })));
  const sleeves = ([0, 1] as const).flatMap((side) => Array.from({ length: SILENCER.n }, (_, j) => j).filter((j) => (j + 0.5) * SILENCER.ds > coneEnds).map((j) => sleeveAt(side, j)));
  const groups = { steel: cells.filter((q) => q.steel).map((q) => q.c), titanium: cells.filter((q) => !q.steel).map((q) => q.c), carbon: sleeves };
  type Group = keyof typeof groups;
  const top = (T: ArrayLike<number>, g: Group): number => groups[g].reduce((b, c) => Math.max(b, T[c]), -Infinity);
  const course = Object.fromEntries((Object.keys(groups) as Group[]).map((g) => [g, Float64Array.from(d.t, (_, i) => top(rowOf(i), g))])) as Record<Group, Float64Array>;
  const peak = (g: Group): { T: number; i: number } => course[g].reduce((b, T, i) => (T > b.T ? { T, i } : b), { T: -Infinity, i: 0 });
  const most = { steel: peak('steel'), titanium: peak('titanium'), carbon: peak('carbon') };
  const pullEnds = d.t.findIndex((t) => t >= ride.pull - 1e-9);
  const last = rowOf(Math.max(0, pullEnds - 1));
  const range: Pt = [Math.floor(ride.air / 20) * 20, Math.ceil(Math.max(most.steel.T, last[at.core[0]]) / 50) * 50];
  const gas = gasCycle(ride.n, ride.load);
  const one = (a: ArrayLike<number>, time: number): number => rowAt(d, a, 1, time)[0];
  // The front pipes, the one pipe and the riser grow longer: from the heads to where it joins the rear header.
  const longer = (T: ArrayLike<number>): number => (['A', 'one'] as Name[]).reduce((s, name) => s + P[name].at.reduce((q, _, i) => q + (T[at.wall[name] + i] - 20) * 17e-6 * P[name].ds, 0), 0);

  const warnings: LabWarning[] = [];
  if (most.titanium.T > LIMIT.titanium) warnings.push({ level: 'warn', text: L('Титанът зад златистите тръби се прегрява: става крехък и започва да се напуква.', 'The titanium behind the golden pipes overheats: it turns brittle and starts to crack.') });
  if (most.carbon.T > LIMIT.carbon) warnings.push({ level: 'warn', text: L('Смолата в карбона се разгражда: заглушителят побелява и се разслоява.', 'The resin in the carbon breaks down: the silencer turns white and its layers come apart.') });
  if (most.carbon.i > pullEnds + 2) warnings.push({ level: 'info', text: L(`Заглушителят е най-горещ чак ${fmt(d.t[most.carbon.i] - ride.pull)} s след спирането: топлината отвътре тепърва излиза, а вятър вече няма.`, `The silencer is hottest only ${fmt(d.t[most.carbon.i] - ride.pull)} s after stopping: the heat inside is still on its way out, and there is no wind any more.`) });

  const over: HeatPlot = {
    label: L('Във времето', 'Over time'),
    moving: true,
    draw(ctx, w, h, _colour, time) {
      const a = axes(ctx, w, h, L('Най-горещото място на всеки материал', 'The hottest place of each material'), L('време, s', 'time, s'), '°C', [0, d.t[end]], [0, Math.ceil(most.steel.T / 100) * 100]);
      overBand(ctx, a, 0, ride.pull);
      const every = Math.max(1, Math.floor(end / 300));
      const curve = (g: Group): Pt[] => Array.from(course[g]).flatMap((T, i): Pt[] => (i % every && i !== end ? [] : [[a.X(d.t[i]), a.Y(T)]]));
      line(ctx, curve('steel'), HOT);
      line(ctx, curve('titanium'), MEAN);
      line(ctx, curve('carbon'), COOL);
      line(ctx, [[a.X(time), a.y0], [a.X(time), a.y1]], '#ffffff', 1.4);
      legend(ctx, a.x0, [[L('стомана', 'steel'), HOT], [L('титан', 'titanium'), MEAN], [L('карбон', 'carbon'), COOL]]);
    },
  };
  // From a front valve to the right silencer's outlet: which cells, and how far along each.
  const way = (() => {
    const out: { s: number; wall: number; gas: number }[] = [];
    let s = 0;
    for (const [name, from] of [['A', 0], ['one', 0], ['lower', joins]] as [Name, number][])
      for (let i = from; i < P[name].n; i++) {
        s += P[name].ds;
        out.push({ s, wall: at.wall[name] + i, gas: at.gas[name] + i });
      }
    const pipe = out.length;
    for (let j = 0; j < SILENCER.n; j++) {
      s += SILENCER.ds;
      out.push({ s, wall: sleeveAt(1, j), gas: at.core[1] + j });
    }
    return { cells: out, long: s, silencer: out[pipe - 1].s };
  })();
  const path: HeatPlot = {
    label: L('По пътя на газовете', 'Along the way of the gas'),
    moving: true,
    draw(ctx, w, h, _colour, time) {
      const T = now(time);
      const a = axes(ctx, w, h, L('От предния цилиндър до изхода', 'From a front cylinder to the outlet'), L('път, cm', 'way, cm'), '°C', [0, way.long / 10], [0, Math.ceil(gas.exhaust / 200) * 200]);
      line(ctx, [[a.X(way.silencer / 10), a.y0], [a.X(way.silencer / 10), a.y1]], GREY, 1, [2, 3]);
      line(ctx, way.cells.map((c): Pt => [a.X(c.s / 10), a.Y(T[c.gas])]), MEAN);
      line(ctx, way.cells.map((c): Pt => [a.X(c.s / 10), a.Y(T[c.wall])]), HOT);
      ctx.fillStyle = DIM;
      ctx.font = FONT(10, 600);
      ctx.textAlign = 'right';
      ctx.fillText(lt(L('заглушител', 'silencer')), a.x1 - 2, a.y0 + 12);
      legend(ctx, a.x0, [[L('газове', 'gas'), MEAN], [L('стена отвън', 'wall outside'), HOT]]);
    },
  };
  const side: HeatPlot = {
    label: L('Схема', 'Layout'),
    moving: true,
    draw(ctx, w, h, colour, time) {
      ctx.clearRect(0, 0, w, h);
      const T = now(time);
      const c = (v: number): string => colour((v - range[0]) / (range[1] - range[0]));
      const k = Math.min((w - 24) / 1230, (h - 44) / 760);
      const [X, Y] = [(x: number): number => w / 2 + (x - 478) * k, (y: number): number => 34 + (900 - y) * k];
      ctx.lineCap = 'round';
      // From far to near: the left silencer and its pipe behind.
      for (const name of ['upper', 'B', 'A', 'one', 'lower'] as Name[]) {
        const p = P[name];
        ctx.lineWidth = 2 * p.r[p.n >> 1] * k;
        for (let i = 0; i < p.n - 1; i++) {
          ctx.strokeStyle = c(T[at.wall[name] + i]);
          ctx.beginPath();
          ctx.moveTo(X(p.at[i].x), Y(p.at[i].y));
          ctx.lineTo(X(p.at[i + 1].x), Y(p.at[i + 1].y));
          ctx.stroke();
        }
      }
      ctx.lineCap = 'butt';
      for (let j = 0; j < SILENCER.n; j++) {
        const [a, b] = [j * SILENCER.ds, (j + 1.15) * SILENCER.ds];
        ctx.lineWidth = 2 * Math.min(47, 24 + (23 * (a + 6)) / coneEnds) * k;
        ctx.strokeStyle = c(T[sleeveAt(1, j)]);
        ctx.beginPath();
        ctx.moveTo(X(FRONT.x + DIR.x * a), Y(FRONT.y + DIR.y * a));
        ctx.lineTo(X(FRONT.x + DIR.x * b), Y(FRONT.y + DIR.y * b));
        ctx.stroke();
      }
      const label = (cell: number, x: number, y: number, dx: number, dy: number): void => pointTo(ctx, `${fmt(T[cell])} °C`, [X(x + dx), Y(y + dy)], [X(x), Y(y)]);
      const [a, u, l] = [P.A.n >> 1, Math.floor(P.one.n * 0.42), P.lower.n - 12];
      label(at.wall.A + a, P.A.at[a].x, P.A.at[a].y, -130, 90);
      label(at.wall.one + u, P.one.at[u].x, P.one.at[u].y, 20, 120);
      label(at.wall.lower + l, P.lower.at[l].x, P.lower.at[l].y, 120, 110);
      const m = LEN * 0.6;
      label(sleeveAt(1, Math.floor(SILENCER.n * 0.6)), FRONT.x + DIR.x * m, FRONT.y + DIR.y * m, 40, -190);
      ctx.fillStyle = INK;
      ctx.font = FONT(12, 700);
      ctx.textAlign = 'left';
      ctx.fillText(lt(L('Ауспухът отдясно', 'The exhaust from the right')), 12, 18);
    },
  };
  const balance: HeatPlot = {
    label: L('Баланс', 'Balance'),
    moving: true,
    draw(ctx, w, h, _colour, time) {
      const [b, g, o] = [d.brings, d.gives, d.leaves].map((x) => one(x, time) / 1000);
      bars(ctx, w, h, L('Топлина в газовете и от тръбите', 'Heat in the gas and from the pipes'), [
        { name: L('с газовете от двигателя', 'with the gas from the engine'), value: b, colour: HOT },
        { name: L('излиза през заглушителите', 'leaves through the silencers'), value: o, colour: MEAN },
        { name: L('от тръбите към въздуха', 'from the pipes to the air'), value: g, colour: COOL },
        { name: L('загрява метала', 'warms the metal'), value: Math.max(0, b - o - g), colour: GREEN },
      ], 'kW', Math.max(...d.brings) / 1000 / 0.97);
    },
  };

  return {
    heat: d,
    duration: d.t[end],
    start: d.t[Math.max(0, pullEnds - 1)],
    range,
    fields: FIELDS,
    map: MAP,
    temperatures(time, out) {
      const T = now(time);
      NAMES.forEach((name, r) => spread(T, at.wall[name], P[name].n, 1, out, r));
      const rings = sleeveAt(0, 1) - sleeveAt(0, 0);
      for (const s of [0, 1] as const) {
        spread(T, sleeveAt(s, 0), SILENCER.n, rings, out, NAMES.length + 2 * s);
        spread(T, at.ring[s], SILENCER.n, rings, out, NAMES.length + 2 * s + 1);
      }
    },
    now(time) {
      const T = now(time);
      return [
        { label: L('Стоманени тръби, най-много', 'Steel pipes, at most'), value: `${fmt(top(T, 'steel'))} °C` },
        { label: L('Титанови тръби, най-много', 'Titanium pipes, at most'), value: `${fmt(top(T, 'titanium'))} °C` },
        { label: L('Карбон на заглушителите, най-много', 'Carbon of the silencers, at most'), value: `${fmt(top(T, 'carbon'))} °C` },
        { label: L('Свети ли на тъмно', 'Glowing in the dark'), value: lt(top(T, 'steel') > GLOWS ? L('да', 'yes') : L('не', 'no')) },
      ];
    },
    values: [
      { label: L('Газовете на изхода от главата', 'Gas as it leaves the head'), value: `${fmt(gas.exhaust)} °C` },
      { label: L('Газовете на изхода от десния заглушител', 'Gas as it leaves the right silencer'), value: `${fmt(last[at.core[1] + SILENCER.n - 1])} °C` },
      { label: L('Газовете на изхода от левия', 'Gas as it leaves the left one'), value: `${fmt(last[at.core[0] + SILENCER.n - 1])} °C` },
      { label: L('През десния минават газовете на', 'Through the right one goes the gas of'), value: lt(L('3 от 4 цилиндъра', '3 of 4 cylinders')) },
      { label: L('Изгорели газове', 'Exhaust gas'), value: `${fmt(4 * gas.flow * 1000)} g/s` },
      { label: L('Предният клон се удължава с', 'The front branch grows longer by'), value: `${fmt(longer(last), 1)} mm` },
    ],
    warnings,
    plots: [over, side, path, balance],
    checks: (): StrengthCheck[] =>
      (
        [
          ['steel', L('Стоманените тръби', 'The steel pipes'), L('Над това неръждаемата стомана се люспи (прието).', 'Above this stainless steel scales (assumed).')],
          ['titanium', L('Титановите тръби', 'The titanium pipes'), L('За титанова сплав, правена за ауспуси. Чистият титан издържа само до около 600 °C.', 'For a titanium alloy made for exhausts. Pure titanium stands only about 600 °C.')],
          ['carbon', L('Карбонът на заглушителите', 'The carbon of the silencers'), L('Смола за високи температури (прието). Гледа се и времето след спирането.', 'A high-temperature resin (assumed). The time after stopping counts too.')],
        ] as [Group, LText, LText][]
      ).map(([g, label, note]) => ({ label, formula: `T ≤ ${LIMIT[g]} °C`, stress: most[g].T, limit: LIMIT[g], unit: '°C', safety: LIMIT[g] / most[g].T, required: 1, note })),
  };
}

export function exhaustCase(): HeatCase {
  return {
    id: 'exhaust',
    label: L('Ауспух', 'Exhaust'),
    intro: L(
      'С изгорелите газове излиза повече топлина, отколкото е цялата мощност на колелото. Тръбите до главите се нажежават до червено, а карбонът отвън остава поносимо топъл, защото между него и газовете има дебел пълнеж. Вижте какво става с него, след като моторът спре.',
      'More heat leaves with the exhaust than the whole power at the wheel. The pipes near the heads glow red, while the carbon outside stays bearably warm, because there is a thick packing between it and the gas. See what happens to it after the bike stops.',
    ),
    note: L(
      'Всяка тръба е разделена на парчета по 10 mm по истинската ѝ линия в модела; газът изстива, докато минава, стената отдава топлината си на вятъра и като излъчва. Заглушителят е разделен и отвътре навън: сърцевина, осем слоя пълнеж, обвивка. Приети са: дебелина на стените 1 mm, пълнежът, колко от вятъра стига до всяко място и двойно по-силното топлопредаване от пулсиращите газове. Газовете са същите както при буталото.',
      'Each pipe is divided into pieces of 10 mm along its true line in the model; the gas cools on its way, the wall gives its heat to the wind and radiates it. The silencer is divided from the inside out too: core, eight layers of packing, sleeve. Assumed are: walls of 1 mm, the packing, how much of the wind reaches each place, and the twice stronger heating by the pulsing gas. The gas is the same as for the piston.',
    ),
    params: [
      { id: 'n', label: L('Обороти', 'Engine speed'), kind: 'range', min: 5000, max: 14000, step: 500, default: 12000, format: (v) => `${fmt(v)} min⁻¹` },
      { id: 'load', label: L('Газ', 'Throttle'), kind: 'range', min: 20, max: 100, step: 5, default: 100, format: (v) => `${v} %` },
      { id: 'v', label: L('Скорост', 'Speed'), kind: 'range', min: 40, max: 280, step: 20, default: 200, format: (v) => `${v} km/h` },
      { id: 'pull', label: L('Колко дълго', 'For how long'), kind: 'range', min: 10, max: 120, step: 10, default: 60, format: (v) => `${v} s` },
      { id: 'stand', label: L('После на място', 'Then standing'), kind: 'range', min: 30, max: 300, step: 30, default: 180, format: (v) => `${v} s` },
      { id: 'idles', label: L('Двигателят на място', 'The engine while standing'), kind: 'choice', options: [1, 0], default: 0, format: (v) => lt(v ? L('Работи', 'Running') : L('Спрян', 'Off')) },
      { id: 'air', label: L('Въздух', 'Air'), kind: 'range', min: 0, max: 40, step: 5, default: 25, format: (v) => `${v} °C` },
    ],
    dir: [0.1, 0.2, 1],
    run: (v) => exhaustRun({ n: v.n, load: v.load / 100, v: v.v, pull: v.pull, stand: v.stand, idles: v.idles === 1, air: v.air }),
  };
}
