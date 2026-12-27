/** The heat section: both tyres over a few laps of a track (the model: heatTyre.ts). */
import type { HeatCase, HeatPlot, HeatRun, LText, LabWarning, StrengthCheck, Vec3 } from '../../core/types';
import { fmt, lt } from '../../i18n';
import { DIM, FONT, INK, type Pt } from './fea';
import { rowAt } from './heatDisc';
import { COOL, GREEN, GREY, HOT, MEAN, axes, legend, line } from './heatPlots';
import { bars } from './heatSection';
import { COLD, EDGES, K, LAP, M, TURNS, WIDTH, bulkAt, contact, moment, pressure, strip, tyreHeat, type Strip, type TyreHeat, type TyreRide } from './heatTyre';
import { S } from './params';
import { FRONT_TYRE, REAR_TYRE } from './tyres';

const L = (bg: string, en: string): LText => ({ bg, en });
/** In the rubber, °C (assumed, for track compounds): the grip is good between the first two; above the last it blisters. */
export const WINDOW = { from: 70, best: 95, to: 120, blisters: 140 };
/** Share of the best grip at a temperature in the rubber (assumed shape). */
export const grip = (T: number): number => Math.exp(-(((T - WINDOW.best) / 70) ** 2));
const TYRES = [strip(FRONT_TYRE), strip(REAR_TYRE)] as [Strip, Strip];

/** The map: for each tyre a row for the outside and one for the inside, from its left bead to the right one. */
const MAP = { w: M, h: 4 };
function placeOn(s: Strip, wheel: 0 | 1): (p: Vec3) => [number, number] | null {
  // (The points come in rings: the same radius and z again and again.)
  const known = new Map<number, [number, number] | null>();
  const find = (r: number, z: number): [number, number] | null => {
    if (r < s.spec.bead - 4 || Math.abs(z) > s.spec.width / 2 + 4) return null;
    let best = Infinity;
    let at = 0;
    for (let j = 0; j < M; j++) {
      const d = Math.hypot(r - s.r[j], z - s.z[j]);
      if (d < best) [best, at] = [d, j];
    }
    const [a, b] = [Math.max(0, at - 1), Math.min(M - 1, at + 1)];
    const [tr, tz] = [s.r[b] - s.r[a], s.z[b] - s.z[a]];
    const long = Math.hypot(tr, tz);
    const [dr, dz] = [r - s.r[at], z - s.z[at]];
    const along = (dr * tr + dz * tz) / long / s.ds;
    const off = Math.abs(dr * tz - dz * tr) / long;
    const base = r < s.spec.bead + 0.5 && Math.abs(z) <= s.spec.rimHalf + 0.5;
    if (off > 2 && !base) return null;
    return [Math.max(0.5, Math.min(M - 0.5, at + 0.5 + along)) / M, (2 * wheel + (base && off > 2 ? 1 : 0) + 0.5) / MAP.h];
  };
  return (p) => {
    const [r, z] = [Math.hypot(p[0], p[1]) / S, p[2] / S];
    const key = Math.round(r * 20) * 100000 + Math.round((z + 300) * 20);
    let q = known.get(key);
    if (q === undefined) known.set(key, (q = find(r, z)));
    return q;
  };
}
const FIELDS: HeatRun['fields'] = [
  { partId: 'wheelF', place: placeOn(TYRES[0], 0) },
  { partId: 'wheelR', place: placeOn(TYRES[1], 1) },
];

type Side = 'left' | 'middle' | 'right';
const SIDES: Side[] = ['left', 'middle', 'right'];

export function tyreRun(ride: TyreRide): HeatRun & { heat: TyreHeat; zone(row: ArrayLike<number>, wheel: 0 | 1, side: Side): number } {
  const d = tyreHeat(ride);
  const end = d.t.length - 1;
  // Where each tyre runs leaned over to the left, upright and to the right.
  const lean = Math.max(...Array.from({ length: 20 }, (_, i) => Math.abs(moment(ride, i * 0.5).lean)));
  const under = TYRES.map((s) => ({ left: contact(s, -lean), middle: contact(s, 0), right: contact(s, lean) }));
  const zone = (row: ArrayLike<number>, wheel: 0 | 1, side: Side): number => under[wheel][side].reduce((sum, w, j) => sum + (w ? w * bulkAt(row, wheel, j) : 0), 0);
  const now = (time: number): number[] => rowAt(d, d.T, WIDTH, time);
  const rowOf = (i: number): Float32Array => d.T.subarray(i * WIDTH, (i + 1) * WIDTH);
  const course = ([0, 1] as const).map((w) => Object.fromEntries(SIDES.map((s) => [s, Float64Array.from(d.t, (_, i) => zone(rowOf(i), w, s))])) as Record<Side, Float64Array>);
  const last = rowOf(end);
  const used = SIDES.filter((s) => (s === 'left' ? ride.right < TURNS : s === 'right' ? ride.right > 0 : true));
  const [coldest, side] = used.filter((s) => s !== 'middle').reduce<[number, Side]>((b, s) => { const T = zone(last, 1, s); return T < b[0] ? [T, s] : b; }, [Infinity, 'left']);
  const most = ([0, 1] as const).map((w) => Math.max(...used.map((s) => course[w][s].reduce((a, b) => Math.max(a, b), 0))));
  // When both sides of the rear one are in the window for the first time.
  const ready = d.t.findIndex((_, i) => used.every((s) => course[1][s][i] >= WINDOW.from));
  const range: Pt = [Math.floor(Math.min(ride.air, ride.road, ride.start) / 10) * 10, Math.ceil(d.T.reduce((a, b) => Math.max(a, b), 0) / 10) * 10];
  const bar = (w: 0 | 1, time: number): number => pressure(w ? COLD.rear : COLD.front, rowAt(d, d.inside[w], 1, time)[0]);

  const warnings: LabWarning[] = [];
  const cold = most[1] < WINDOW.from;
  if (cold) warnings.push({ level: 'warn', text: L('Задната гума така и не се загрява. Студената гума се плъзга и се къса на ивици.', 'The rear tyre never warms up. A cold tyre slides and tears into ridges.') });
  if (coldest < WINDOW.from && !cold) warnings.push({ level: 'warn', text: side === 'left' ? L('Лявата страна изстива, защото левите завои са малко. Първият ляв завой след дълга почивка е опасен.', 'The left side goes cold, as there are few left-hand corners. The first one after a long break is dangerous.') : L('Дясната страна изстива, защото десните завои са малко. Първият десен завой след дълга почивка е опасен.', 'The right side goes cold, as there are few right-hand corners. The first one after a long break is dangerous.') });
  if (Math.max(...most) > WINDOW.blisters) warnings.push({ level: 'error', text: L('Гумата прегрява: в нея се образуват мехури и сцеплението пада рязко.', 'The tyre overheats: blisters form in it and the grip falls sharply.') });

  const three = (T: ArrayLike<number>, w: 0 | 1): string => `${SIDES.map((s) => fmt(zone(T, w, s))).join(' / ')} °C`;
  const NAMES: Record<Side, LText> = { left: L('ляво', 'left'), middle: L('среда', 'middle'), right: L('дясно', 'right') };
  const COLOURS: Record<Side, string> = { left: COOL, middle: MEAN, right: HOT };

  const time = (wheel: 0 | 1): HeatPlot => ({
    label: wheel ? L('Задна във времето', 'Rear over time') : L('Предна във времето', 'Front over time'),
    moving: true,
    draw(ctx, w, h, _colour, at) {
      const top = Math.max(WINDOW.to, ...most);
      const a = axes(ctx, w, h, wheel ? L('Задна гума, в гумата', 'Rear tyre, in the rubber') : L('Предна гума, в гумата', 'Front tyre, in the rubber'), L('обиколки', 'laps'), '°C', [0, ride.laps], [Math.min(range[0], 20), top]);
      ctx.fillStyle = 'rgba(79,209,139,0.13)';
      ctx.fillRect(a.x0, a.Y(WINDOW.to), a.x1 - a.x0, a.Y(WINDOW.from) - a.Y(WINDOW.to));
      const every = Math.max(1, Math.floor(end / 300));
      for (const s of SIDES) line(ctx, Array.from(course[wheel][s]).flatMap((T, i): Pt[] => (i % every && i !== end ? [] : [[a.X(d.t[i] / LAP), a.Y(T)]])), COLOURS[s]);
      line(ctx, [[a.X(at / LAP), a.y0], [a.X(at / LAP), a.y1]], '#ffffff', 1.4);
      legend(ctx, a.x0, [...SIDES.map((s): [LText, string] => [NAMES[s], COLOURS[s]]), [L('добро сцепление', 'good grip'), GREEN]]);
    },
  });
  const cut: HeatPlot = {
    label: L('Разрез', 'Section'),
    moving: true,
    draw(ctx, w, h, colour, at) {
      ctx.clearRect(0, 0, w, h);
      const T = now(at);
      const m = moment(ride, Math.min(at, d.t[end] - 0.01));
      const k = Math.min((w - 30) / 350, (h - 90) / 130);
      // Twice as thick as it is, to see the layers.
      const thick = 2;
      const floor = h - 46;
      const tyre = (wheel: 0 | 1, cx: number): void => {
        const s = TYRES[wheel];
        const X = (z: number): number => cx + z * k;
        const Y = (r: number): number => floor - (s.spec.ro - r) * k;
        // The borders between the cells: where, which way is inwards, how thick there.
        const borders = Array.from({ length: M + 1 }, (_, e) => {
          const [a, b] = [Math.max(0, e - 1), Math.min(M - 1, e)];
          const [p, q] = a === b ? [Math.max(0, a - 1), Math.min(M - 1, a + 1)] : [a, b];
          const [tr, tz] = [s.r[q] - s.r[p], s.z[q] - s.z[p]];
          const n = Math.hypot(tr, tz);
          const on = a === b ? (e ? 0.5 : -0.5) * s.ds : 0;
          return { r: (s.r[a] + s.r[b]) / 2 + (tr / n) * on, z: (s.z[a] + s.z[b]) / 2 + (tz / n) * on, ir: -tz / n, iz: tr / n, thick: thick * ((s.thin[a] + s.thin[b]) / 2) };
        });
        for (let j = 0; j < M; j++)
          for (let q = 0; q < K; q++) {
            const [e, f] = [borders[j], borders[j + 1]];
            const [from, to] = [EDGES[q], EDGES[q + 1] + (q < K - 1 ? 0.15 : 0)];
            ctx.fillStyle = ctx.strokeStyle = colour((T[(wheel * M + j) * K + q] - range[0]) / (range[1] - range[0]));
            ctx.lineWidth = 0.6;
            ctx.beginPath();
            ctx.moveTo(X(e.z + e.iz * from * e.thick), Y(e.r + e.ir * from * e.thick));
            ctx.lineTo(X(f.z + f.iz * from * f.thick), Y(f.r + f.ir * from * f.thick));
            ctx.lineTo(X(f.z + f.iz * to * f.thick), Y(f.r + f.ir * to * f.thick));
            ctx.lineTo(X(e.z + e.iz * to * e.thick), Y(e.r + e.ir * to * e.thick));
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          }
        // Where it touches the road just now.
        const share = contact(s, m.lean);
        const mid = share.reduce((q, v, j) => q + v * j, 0);
        const j = Math.round(mid);
        const [x, y] = [X(s.z[j]), Y(s.r[j])];
        const lean = (m.lean * Math.PI) / 180;
        ctx.strokeStyle = GREY;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x - 42 * Math.cos(lean), y + 42 * Math.sin(lean) + 3);
        ctx.lineTo(x + 42 * Math.cos(lean), y - 42 * Math.sin(lean) + 3);
        ctx.stroke();
        ctx.fillStyle = DIM;
        ctx.font = FONT(10, 600);
        ctx.textAlign = 'center';
        ctx.fillText(lt(wheel ? L('задна', 'rear') : L('предна', 'front')), cx, h - 8);
      };
      tyre(0, w / 2 - 112 * k);
      tyre(1, w / 2 + 72 * k);
      ctx.fillStyle = INK;
      ctx.font = FONT(12, 700);
      ctx.textAlign = 'left';
      ctx.fillText(lt(L('Двете гуми, гледани отзад', 'The two tyres, seen from behind')), 12, 18);
    },
  };
  const across: HeatPlot = {
    label: L('По ширината', 'Across'),
    moving: true,
    draw(ctx, w, h, _colour, at) {
      const T = now(at);
      const s = TYRES[1];
      const a = axes(ctx, w, h, L('Задна гума от ляво на дясно', 'Rear tyre from left to right'), L('ширина, mm', 'width, mm'), '°C', [-100, 100], [range[0], Math.max(range[1], WINDOW.to)]);
      const tread = s.tread.map((on, j) => (on ? j : -1)).filter((j) => j >= 0);
      ctx.fillStyle = 'rgba(79,209,139,0.13)';
      ctx.fillRect(a.x0, a.Y(WINDOW.to), a.x1 - a.x0, a.Y(WINDOW.from) - a.Y(WINDOW.to));
      line(ctx, tread.map((j): Pt => [a.X(s.z[j]), a.Y(bulkAt(T, 1, j))]), HOT);
      line(ctx, tread.map((j): Pt => [a.X(s.z[j]), a.Y(T[(M + j) * K])]), MEAN);
      legend(ctx, a.x0, [[L('в гумата', 'in the rubber'), HOT], [L('повърхност', 'surface'), MEAN], [L('добро сцепление', 'good grip'), GREEN]]);
    },
  };
  const holds: HeatPlot = {
    label: L('Сцепление', 'Grip'),
    moving: true,
    draw(ctx, w, h, _colour, at) {
      const T = now(at);
      const a = axes(ctx, w, h, L('Сцеплението според температурата (задна)', 'Grip by temperature (rear)'), L('температура в гумата, °C', 'temperature in the rubber, °C'), '%', [0, 160], [0, 100]);
      ctx.fillStyle = 'rgba(79,209,139,0.13)';
      ctx.fillRect(a.X(WINDOW.from), a.y0, a.X(WINDOW.to) - a.X(WINDOW.from), a.y1 - a.y0);
      line(ctx, Array.from({ length: 81 }, (_, i): Pt => [a.X(2 * i), a.Y(100 * grip(2 * i))]), GREY);
      for (const s of SIDES) {
        const v = zone(T, 1, s);
        ctx.fillStyle = COLOURS[s];
        ctx.beginPath();
        ctx.arc(a.X(Math.min(160, v)), a.Y(100 * grip(v)), 5, 0, 2 * Math.PI);
        ctx.fill();
      }
      legend(ctx, a.x0, SIDES.map((s): [LText, string] => [NAMES[s], COLOURS[s]]));
    },
  };
  const balance: HeatPlot = {
    label: L('Баланс', 'Balance'),
    moving: true,
    draw(ctx, w, h, _colour, at) {
      const t = Math.max(d.t[1], at);
      const mean = (a: Float64Array): number => rowAt(d, a, 1, t)[0] / t / 1000;
      const list = [
        { name: L('от плъзгането', 'from sliding'), value: mean(d.sums.slides), colour: HOT },
        { name: L('от огъването на гумата', 'from the bending of the rubber'), value: mean(d.sums.rolls), colour: MEAN },
        { name: L('към въздуха', 'to the air'), value: mean(d.sums.wind), colour: COOL },
        { name: L('към асфалта', 'to the road'), value: mean(d.sums.road), colour: GREEN },
      ];
      bars(ctx, w, h, L('Задна гума, средно дотук', 'Rear tyre, on average so far'), list, 'kW', Math.max(0.5, (d.sums.slides[end] / d.t[end] / 1000) * 1.9), 2);
    },
  };

  const m = moment(ride, 4);
  return {
    heat: d,
    zone,
    duration: d.t[end],
    start: d.t[end],
    range,
    fields: FIELDS,
    map: MAP,
    temperatures(at, out) {
      const T = now(at);
      for (let j = 0; j < M; j++)
        for (const w of [0, 1]) {
          out[2 * w * M + j] = T[(w * M + j) * K];
          out[(2 * w + 1) * M + j] = T[(w * M + j) * K + K - 1];
        }
    },
    now(at) {
      const T = now(at);
      const lap = Math.min(ride.laps, Math.floor(at / LAP + 1e-6) + 1);
      return [
        { label: L('Обиколка', 'Lap'), value: `${lap} / ${ride.laps}` },
        { label: L('Задна: ляво / среда / дясно', 'Rear: left / middle / right'), value: three(T, 1) },
        { label: L('Предна: ляво / среда / дясно', 'Front: left / middle / right'), value: three(T, 0) },
        { label: L('Налягане отпред / отзад', 'Pressure front / rear'), value: `${fmt(bar(0, at), 2)} / ${fmt(bar(1, at), 2)} bar` },
      ];
    },
    values: [
      { label: L('Завои в обиколка', 'Corners in a lap'), value: lt(L(`${ride.right} десни, ${TURNS - ride.right} леви`, `${ride.right} right, ${TURNS - ride.right} left`)) },
      { label: L('Наклон в завоите', 'Lean in the corners'), value: `${fmt(Math.abs(m.lean))}°` },
      { label: L('Скорост: в завой / на правата', 'Speed: corner / straight'), value: `${fmt(m.v)} / ${fmt(moment(ride, 0).v)} km/h` },
      { label: L('Задната гума е готова след', 'The rear tyre is ready after'), value: ready < 0 ? '–' : ready === 0 ? lt(L('веднага', 'at once')) : lt(L(`${fmt(d.t[ready] / LAP, 1)} обиколки`, `${fmt(d.t[ready] / LAP, 1)} laps`)) },
      { label: L('Сцепление накрая: ляво / дясно', 'Grip at the end: left / right'), value: `${fmt(100 * grip(zone(last, 1, 'left')))} / ${fmt(100 * grip(zone(last, 1, 'right')))} %` },
    ],
    warnings,
    plots: [time(1), cut, across, time(0), holds, balance],
    checks: (): StrengthCheck[] => [
      { label: L('Задната гума е топла и от двете страни', 'The rear tyre is warm on both sides'), formula: `T ≥ ${WINDOW.from} °C`, stress: coldest, limit: WINDOW.from, unit: '°C', safety: coldest / WINDOW.from, required: 1, note: L('По-хладната страна в края на карането. Под това сцеплението пада (прието за пистова гума).', 'The cooler side at the end of the ride. Below this the grip falls (assumed for a track tyre).') },
      ...([1, 0] as const).map((w) => ({ label: w ? L('Задната гума не прегрява', 'The rear tyre does not overheat') : L('Предната гума не прегрява', 'The front tyre does not overheat'), formula: `T ≤ ${WINDOW.blisters} °C`, stress: most[w], limit: WINDOW.blisters, unit: '°C', safety: WINDOW.blisters / most[w], required: 1, note: L('Средно в дебелината на гумата; над това тя прави мехури (прието).', 'Mean through the rubber; above this it blisters (assumed).') })),
    ],
  };
}

export function tyreCase(): HeatCase {
  return {
    id: 'tyres',
    label: L('Гуми', 'Tyres'),
    intro: L(
      'Гумата държи добре само когато е топла. Загряват я плъзгането в завоите и постоянното огъване, а вятърът и асфалтът я охлаждат. На писта с повече десни завои лявата страна остава студена, и точно там стават паданията.',
      'A tyre grips well only when it is warm. Sliding in the corners and constant bending heat it, while the wind and the road cool it. On a track with more right-hand corners the left side stays cold, and that is where the crashes happen.',
    ),
    note: L(
      'Гумата е разделена на 56 парчета от борд до борд и на шест слоя в дълбочина, осреднени за едно завъртане. Обиколката е измислена: десет завоя по 10 s, всеки със спиране, наклон, ускоряване и права. Мястото, което докосва асфалта, идва от наклона и от профила на гумата в модела. Приети са колко се плъзга гумата, каква част от топлината остава в нея, наляганията и границите за сцепление. Затова гледайте сравненията, а не точния градус.',
      'The tyre is divided into 56 pieces from bead to bead and six layers in depth, averaged over a turn. The lap is made up: ten corners of 10 s, each with braking, leaning, driving out and a straight. The place that touches the road comes from the lean and from the profile of the tyre in the model. How much the tyre slides, how much of the heat stays in it, the pressures and the limits for grip are assumed. So look at the comparisons, not at the exact degree.',
    ),
    params: [
      { id: 'pace', label: L('Темпо', 'Pace'), kind: 'range', min: 40, max: 100, step: 5, default: 90, format: (v) => `${v} %`, hint: L('Каква част от сцеплението използва водачът: на шосе под 40 %, бърза обиколка 90–100 %.', 'How much of the grip the rider uses: under 40 % on the road, 90–100 % on a fast lap.') },
      { id: 'right', label: L('Десни завои', 'Right-hand corners'), kind: 'range', min: 0, max: 10, step: 1, default: 6, format: (v) => lt(L(`${v} от 10`, `${v} of 10`)) },
      { id: 'laps', label: L('Обиколки', 'Laps'), kind: 'range', min: 1, max: 10, step: 1, default: 6 },
      { id: 'start', label: L('Гумите в началото', 'Tyres at the start'), kind: 'choice', options: [0, 60, 80], default: 80, format: (v) => (v ? lt(L(`Подгряти до ${v} °C`, `Warmed to ${v} °C`)) : lt(L('Студени', 'Cold'))) },
      { id: 'road', label: L('Асфалт', 'Road'), kind: 'range', min: 5, max: 60, step: 5, default: 35, format: (v) => `${v} °C` },
      { id: 'air', label: L('Въздух', 'Air'), kind: 'range', min: 0, max: 40, step: 5, default: 25, format: (v) => `${v} °C` },
    ],
    dir: [-0.85, 0.22, 0.75],
    run: (v) => tyreRun({ pace: v.pace / 100, right: v.right, laps: v.laps, road: v.road, air: v.air, start: v.start || v.air }),
  };
}
