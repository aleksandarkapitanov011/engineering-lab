/** The lap section: settings, the track from above, plots along the lap and what each change is worth (the calculation: lap.ts). */
import type { HeatPlot, LText, LabValue, LabWarning, LapDef, LapRun } from '../../core/types';
import { fmt, lt } from '../../i18n';
import { DIM, FONT, INK, type Pt } from './fea';
import { COOL, GREEN, GREY, HOT, MEAN, axes, legend, line, type Ctx } from './heatPlots';
import { GRIP, STANDARD, TRACK, between, energy, gap, lap, petrol, placeAt, vLimiter, type Lap, type Limit, type Setup } from './lap';
import { lapMotion, showLap } from './lapMotion';
import { G, PEAK } from './physics';

const L = (bg: string, en: string): LText => ({ bg, en });
const DEG = 180 / Math.PI;
/** 1:35,3 */
export const clock = (t: number, digits: number): string => {
  const tenths = Math.round(t * 10 ** digits) / 10 ** digits;
  const m = Math.floor(tenths / 60);
  return `${m}:${fmt(100 + tenths - 60 * m, digits).slice(1)}`;
};
const signed = (v: number, digits: number): string => `${Math.abs(v) < 0.5 / 10 ** digits ? '' : v > 0 ? '+' : '−'}${fmt(Math.abs(v), digits)}`;

const TYRES: { grip: number; label: LText }[] = [
  { grip: GRIP.race, label: L('Състезателни, сухо', 'Race, dry') },
  { grip: GRIP.road, label: L('Пътни, сухо', 'Road, dry') },
  { grip: GRIP.wet, label: L('За дъжд, мокро', 'Rain, wet') },
];

/** What holds the bike back, in the words and colours of the plots. */
const LIMITS: { ids: Limit[]; label: LText; colour: string }[] = [
  { ids: ['engine'], label: L('Мощността', 'The power'), colour: GREEN },
  { ids: ['wheelie'], label: L('Предното колело се вдига', 'The front wheel lifts'), colour: '#c08bff' },
  { ids: ['rear'], label: L('Задната гума на изхода', 'The rear tyre on the way out'), colour: MEAN },
  { ids: ['corner', 'lean'], label: L('Завоят', 'The corner'), colour: COOL },
  { ids: ['brakes'], label: L('Гумите при спиране', 'The tyres on the brakes'), colour: '#ff9d8a' },
  { ids: ['stoppie'], label: L('Задното колело се вдига', 'The rear wheel lifts'), colour: HOT },
];
const NOW: Record<Limit, LText> = {
  engine: LIMITS[0].label,
  wheelie: LIMITS[1].label,
  rear: LIMITS[2].label,
  corner: L('Сцеплението в завоя', 'The grip in the corner'),
  lean: L('Наклонът: стъпенката опира', 'The lean: the footrest touches'),
  brakes: LIMITS[4].label,
  stoppie: LIMITS[5].label,
};

let standard: Lap | null = null;
const reference = (): Lap => (standard ??= lap(STANDARD));

export const setupOf = (v: Record<string, number>): Setup => ({
  grip: TYRES[v.tyres].grip,
  rider: v.rider / 100,
  mass: v.mass,
  power: v.power / 100,
  teeth: v.teeth,
  cda: v.cda,
});

/** How much of the lap each limit holds (0…1), in the order of LIMITS. */
export function shares(l: Lap): number[] {
  const out = LIMITS.map(() => 0);
  l.limit.forEach((q, i) => (out[LIMITS.findIndex((g) => g.ids.includes(q))] += (l.t[i + 1] - l.t[i]) / l.time));
  return out;
}

// ------------------------------------------------------------------ the track from above

function mapPlot(l: Lap): HeatPlot {
  const { n, x, y, corners, heading } = l.track;
  const box = [Math.min(...x), Math.max(...x), Math.min(...y), Math.max(...y)];
  const [lo, hi] = [Math.min(...l.v), Math.max(...l.v)];
  // (The road itself stays the same: drawn once for every size.)
  let kept: { w: number; h: number; picture: HTMLCanvasElement } | null = null;
  return {
    label: L('Писта', 'Track'),
    moving: true,
    draw(ctx, w, h, colour, time) {
      const [top, left, foot] = [24, 20, 50];
      const k = Math.min((w - 2 * left) / (box[1] - box[0]), (h - top - foot) / (box[3] - box[2]));
      const at = (px: number, py: number): Pt => [w / 2 + (px - (box[0] + box[1]) / 2) * k, top + (h - top - foot) / 2 - (py - (box[2] + box[3]) / 2) * k];
      const road = (c: Ctx): void => {
        c.lineCap = 'round';
        c.lineJoin = 'round';
        line(c, [...Array.from(x, (_, i) => at(x[i], y[i])), at(x[0], y[0])], 'rgba(232,237,244,0.16)', 11);
        for (let i = 0; i < n; i += 4) line(c, [0, 2, 4].map((q) => at(x[(i + q) % n], y[(i + q) % n])), colour((l.v[i] - lo) / (hi - lo)), 5);
        // The corners' numbers, on the outside of the bend.
        c.font = FONT(10, 700);
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = INK;
        corners.forEach((q, i) => {
          const j = Math.round(q.at) % n;
          const [px, py] = at(x[j], y[j]);
          const out = heading[j] + (q.right ? 1 : -1) * (Math.PI / 2);
          c.fillText(String(i + 1), px + 13 * Math.cos(out), py - 13 * Math.sin(out));
        });
        // The start line, and which way.
        const [sx, sy] = at(x[0], y[0]);
        line(c, [[sx, sy - 8], [sx, sy + 8]], '#fff', 2.5);
        line(c, [[sx + 6, sy + 13], [sx + 22, sy + 13], [sx + 17, sy + 9]], DIM, 1.5);
        line(c, [[sx + 22, sy + 13], [sx + 17, sy + 17]], DIM, 1.5);
        // The scale of the colours.
        const [bx, bw, by] = [w / 2 - 70, 140, h - 24];
        for (let i = 0; i < bw; i += 2) {
          c.fillStyle = colour(i / bw);
          c.fillRect(bx + i, by, 2.5, 5);
        }
        c.fillStyle = DIM;
        c.font = FONT(10, 600);
        c.textBaseline = 'alphabetic';
        c.textAlign = 'right';
        c.fillText(fmt(lo * 3.6), bx - 6, by + 6);
        c.textAlign = 'left';
        c.fillText(`${fmt(hi * 3.6)} km/h`, bx + bw + 6, by + 6);
      };
      ctx.clearRect(0, 0, w, h);
      if (kept?.w !== w || kept.h !== h) {
        const picture = document.createElement('canvas');
        [picture.width, picture.height] = [2 * w, 2 * h];
        const c = picture.getContext('2d');
        if (!c) return;
        c.scale(2, 2);
        road(c);
        kept = { w, h, picture };
      }
      ctx.drawImage(kept.picture, 0, 0, w, h);
      const p = placeAt(l, time);
      const [px, py] = at(between(x, n, p.i, p.f), between(y, n, p.i, p.f));
      ctx.fillStyle = '#fff';
      ctx.strokeStyle = '#0b0d10';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(px, py, 6.5, 0, 2 * Math.PI);
      ctx.fill();
      ctx.stroke();
      // Speed, gear and lean in the empty middle: on a phone they are read without scrolling.
      const lean = Math.abs(between(l.lean, n, p.i, p.f)) * DEG;
      const [mx, my] = at(80, -205);
      ctx.fillStyle = INK;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.font = FONT(24, 700);
      ctx.fillText(`${fmt(between(l.v, n, p.i, p.f) * 3.6)} km/h`, mx, my);
      ctx.fillStyle = DIM;
      ctx.font = FONT(11, 600);
      ctx.fillText(lt(L(`${l.gear[p.i]} предавка · наклон ${fmt(lean)}°`, `gear ${l.gear[p.i]} · lean ${fmt(lean)}°`)), mx, my + 18);
    },
  };
}

// ------------------------------------------------------------------ plots along the lap

const ALONG = L('Път от старта, km', 'Way from the start, km');

function alongPlot(l: Lap, label: LText, title: LText, up: LText, rows: { of: ArrayLike<number>; colour: string; name?: LText; scale: number; width?: number }[], range: Pt, shade?: (ctx: Ctx, Y: (v: number) => number, x0: number, x1: number, y0: number, y1: number) => void): HeatPlot {
  const { ds, length } = l.track;
  return {
    label,
    moving: true,
    draw(ctx, w, h, _colour, time) {
      const a = axes(ctx, w, h, title, ALONG, lt(up), [0, length / 1000], range);
      shade?.(ctx, a.Y, a.x0, a.x1, a.y0, a.y1);
      for (const r of rows) line(ctx, Array.from(r.of, (v, i): Pt => [a.X((i * ds) / 1000), a.Y(v * r.scale)]), r.colour, r.width ?? 2);
      const named = rows.filter((r) => r.name);
      if (named.length) legend(ctx, a.x0, named.map((r) => [r.name!, r.colour]));
      const p = placeAt(l, time);
      const x = a.X(p.s / 1000);
      line(ctx, [[x, a.y0], [x, a.y1]], 'rgba(255,255,255,0.7)', 1.2);
      const r = rows[rows.length - 1];
      const v = r.of[p.i] + p.f * (r.of[(p.i + 1) % r.of.length] - r.of[p.i]);
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(x, a.Y(v * r.scale), 4, 0, 2 * Math.PI);
      ctx.fill();
    },
  };
}

const YOURS = L('Вашият мотор', 'Your bike');
const STANDARD_NAME = L('Стандартният', 'The standard one');

function speedPlot(l: Lap): HeatPlot {
  const other = reference();
  const top = Math.max(...l.v, ...other.v) * 3.6;
  return alongPlot(l, L('Скорост', 'Speed'), L('Скорост по обиколката', 'Speed along the lap'), L('km/h', 'km/h'), [
    { of: other.v, colour: GREY, name: STANDARD_NAME, scale: 3.6, width: 1.5 },
    { of: l.v, colour: COOL, name: YOURS, scale: 3.6 },
  ], [0, top]);
}

function gapPlot(l: Lap): HeatPlot {
  const g = gap(l, reference());
  const [lo, hi] = [Math.min(-0.5, ...g), Math.max(0.5, ...g)];
  return alongPlot(l, L('Къде се печели', 'Where it is won'), L('Разлика със стандартния мотор', 'Against the standard bike'), L('s (+ по-бавен)', 's (+ slower)'), [{ of: g, colour: MEAN, scale: 1 }], [lo, hi], (ctx, Y, x0, x1, y0, y1) => {
    ctx.fillStyle = 'rgba(255,90,60,0.09)';
    ctx.fillRect(x0, y0, x1 - x0, Y(0) - y0);
    ctx.fillStyle = 'rgba(79,209,139,0.09)';
    ctx.fillRect(x0, Y(0), x1 - x0, y1 - Y(0));
  });
}

function leanPlot(l: Lap): HeatPlot {
  return alongPlot(l, L('Наклон', 'Lean'), L('Наклон на мотора', 'Lean of the bike'), L('° (+ надясно)', '° (+ right)'), [{ of: l.lean, colour: GREEN, scale: DEG }], [-65, 65]);
}

/** Accelerations of the whole lap in one picture: across against along, with the circle of the tyres' grip. */
function gripPlot(l: Lap): HeatPlot {
  const { n, bend } = l.track;
  const mu = l.setup.grip * l.setup.rider;
  const across = Float64Array.from(l.v, (v, i) => (v * v * bend[i]) / G);
  const along = Float64Array.from(l.force, (f) => f / (l.setup.mass * G));
  return {
    label: L('Сцепление', 'Grip'),
    moving: true,
    draw(ctx, w, h, _colour, time) {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = INK;
      ctx.font = FONT(12, 700);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(lt(L('Какво носят гумите (в g)', 'What the tyres carry (in g)')), 12, 18);
      const [cx, cy, r] = [w / 2, 30 + (h - 52) / 2, (h - 78) / 2];
      const k = r / Math.max(1, mu);
      const at = (i: number): Pt => [cx + across[i] * k, cy - along[i] * k];
      for (const g of [0.5, 1, mu]) {
        ctx.strokeStyle = g === mu ? HOT : 'rgba(232,237,244,0.18)';
        ctx.lineWidth = g === mu ? 1.8 : 1;
        ctx.beginPath();
        ctx.arc(cx, cy, g * k, 0, 2 * Math.PI);
        ctx.stroke();
      }
      line(ctx, [[cx - r - 8, cy], [cx + r + 8, cy]], DIM, 1);
      line(ctx, [[cx, cy - r - 8], [cx, cy + r + 8]], DIM, 1);
      ctx.fillStyle = 'rgba(61,139,255,0.55)';
      for (let i = 0; i < n; i += 2) {
        const [px, py] = at(i);
        ctx.fillRect(px - 1.2, py - 1.2, 2.4, 2.4);
      }
      ctx.fillStyle = INK;
      ctx.font = FONT(10, 600);
      ctx.textAlign = 'center';
      ctx.fillText(lt(L('газ', 'throttle')), cx, cy - r - 12);
      ctx.fillText(lt(L('спирачки', 'brakes')), cx, cy + r + 19);
      ctx.textAlign = 'right';
      ctx.fillText(lt(L('ляв завой', 'left')), cx - r - 12, cy + 4);
      ctx.textAlign = 'left';
      ctx.fillText(lt(L('десен завой', 'right')), cx + r + 12, cy + 4);
      ctx.fillStyle = HOT;
      ctx.fillText(`${fmt(mu, 2)} g`, cx + r * 0.75, cy - r * 0.78);
      const p = placeAt(l, time);
      const [a, b] = [at(p.i), at((p.i + 1) % n)];
      const [px, py] = [a[0] + p.f * (b[0] - a[0]), a[1] + p.f * (b[1] - a[1])];
      line(ctx, [[cx, cy], [px, py]], '#fff', 1.5);
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(px, py, 5, 0, 2 * Math.PI);
      ctx.fill();
    },
  };
}

function limitPlot(l: Lap): HeatPlot {
  const part = shares(l);
  return {
    label: L('Какво ограничава', 'What holds it back'),
    moving: false,
    draw(ctx, w, h) {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = INK;
      ctx.font = FONT(12, 700);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(lt(L('Какво пречи на мотора да е по-бърз', 'What keeps the bike from being faster')), 12, 18);
      const row = (h - 34) / LIMITS.length;
      const most = Math.max(...part);
      LIMITS.forEach((q, i) => {
        const y = 32 + i * row;
        ctx.font = FONT(11, 600);
        ctx.fillStyle = INK;
        ctx.fillText(lt(q.label), 12, y + 10);
        ctx.fillStyle = 'rgba(232,237,244,0.08)';
        ctx.fillRect(12, y + 15, w - 74, 9);
        ctx.fillStyle = q.colour;
        ctx.fillRect(12, y + 15, ((w - 74) * part[i]) / most, 9);
        ctx.fillStyle = INK;
        ctx.fillText(`${fmt(100 * part[i])} %`, w - 52, y + 24);
      });
    },
  };
}

// ------------------------------------------------------------------ the section

function* worth(l: Lap): Iterable<LabValue> {
  const s = l.setup;
  const changes: [LText, Partial<Setup>][] = [
    [L('5 % повече сцепление', '5 % more grip'), { grip: s.grip * 1.05 }],
    [L('5 % повече мощност', '5 % more power'), { power: s.power * 1.05 }],
    [L('10 kg по-малко', '10 kg less'), { mass: s.mass - 10 }],
    [L('10 % по-малко съпротивление', '10 % less drag'), { cda: s.cda * 0.9 }],
    [L('Един зъб повече отзад', 'One tooth more at the back'), { teeth: s.teeth + 1 }],
    [L('Един зъб по-малко отзад', 'One tooth less at the back'), { teeth: s.teeth - 1 }],
  ];
  for (const [label, change] of changes) yield { label, value: `${signed(lap({ ...s, ...change }).time - l.time, 2)} s` };
}

export function lapRun(setup: Setup): LapRun & { lap: Lap } {
  const l = lap(setup);
  const other = reference();
  const { n, length } = l.track;
  const top = Math.max(...l.v);
  const part = shares(l);
  const e = energy(l);
  const than = l.time - other.time;
  const warnings: LabWarning[] = [];
  if (Math.abs(than) < 0.005) warnings.push({ level: 'info', text: L('Това е стандартният мотор. Променете нещо и вижте колко време носи.', 'This is the standard bike. Change something and see how much time it brings.') });
  else if (than < 0) warnings.push({ level: 'ok', text: L(`С ${fmt(-than, 2)} s по-бърз от стандартния мотор.`, `${fmt(-than, 2)} s faster than the standard bike.`) });
  else warnings.push({ level: 'warn', text: L(`С ${fmt(than, 2)} s по-бавен от стандартния мотор.`, `${fmt(than, 2)} s slower than the standard bike.`) });
  if (top > 0.997 * vLimiter(setup)) warnings.push({ level: 'info', text: L('На правата двигателят опира в ограничителя на 6-та. По-малко зъбно колело отзад би дало още скорост.', 'On the straight the engine runs into its limiter in 6th. A smaller rear sprocket would give more speed.') });
  if (l.limit.some((q) => q === 'lean')) warnings.push({ level: 'info', text: L('Стъпенките стигат до асфалта: повече сцепление в завоя вече не помага.', 'The footrests reach the road: more grip in the corner no longer helps.') });
  if (part[1] > 0.12) warnings.push({ level: 'info', text: L('Предното колело се вдига дълго: там повече мощност не носи нищо.', 'The front wheel lifts for long: more power brings nothing there.') });

  return {
    lap: l,
    duration: l.time,
    now(time) {
      const p = placeAt(l, time);
      const at = (row: ArrayLike<number>): number => between(row, n, p.i, p.f);
      const lean = at(l.lean) * DEG;
      const g = l.a[p.i] / G;
      const corner = l.track.corners.findIndex((q) => Math.abs(q.at * l.track.ds - p.s) < q.half);
      return [
        { label: L('Скорост', 'Speed'), value: `${fmt(at(l.v) * 3.6)} km/h` },
        { label: L('Предавка · обороти', 'Gear · engine speed'), value: `${l.gear[p.i]} · ${fmt(Math.round(l.rpm[p.i] / 100) * 100)} min⁻¹` },
        { label: L('Наклон', 'Lean'), value: Math.abs(lean) < 1 ? '0°' : `${fmt(Math.abs(lean))}° ${lt(lean > 0 ? L('надясно', 'right') : L('наляво', 'left'))}` },
        { label: g < 0 ? L('Забавяне', 'Slowing down') : L('Ускорение', 'Speeding up'), value: `${fmt(Math.abs(g), 2)} g` },
        { label: L('Място', 'Place'), value: corner >= 0 ? lt(L(`завой ${corner + 1}`, `corner ${corner + 1}`)) : lt(L('права', 'straight')) },
        { label: L('Ограничава го', 'Held back by'), value: lt(NOW[l.limit[p.i]]) },
      ];
    },
    values: [
      { label: L('Време за обиколка', 'Lap time'), value: clock(l.time, 2) },
      { label: L('Спрямо стандартния', 'Against the standard bike'), value: `${signed(than, 2)} s` },
      { label: L('Средна скорост', 'Mean speed'), value: `${fmt((length / l.time) * 3.6)} km/h` },
      { label: L('Най-висока · най-ниска', 'Highest · lowest'), value: `${fmt(top * 3.6)} · ${fmt(Math.min(...l.v) * 3.6)} km/h` },
      { label: L('Най-голям наклон', 'Most lean'), value: `${fmt(Math.max(...l.lean.map(Math.abs)) * DEG)}°` },
      { label: L('Топлина в спирачките', 'Heat in the brakes'), value: `${fmt(e.brakes / 1e6, 1)} MJ` },
      { label: L('Отива за въздуха', 'Taken by the air'), value: `${fmt((100 * e.air) / e.engine)} %` },
      { label: L('Бензин за обиколка', 'Petrol for the lap'), value: `${fmt(petrol(l), 2)} l` },
    ],
    warnings,
    map: mapPlot(l),
    plots: [speedPlot(l), gapPlot(l), limitPlot(l), leanPlot(l), gripPlot(l)],
    worth: () => worth(l),
    rpm: (time) => l.rpm[placeAt(l, time).i],
  };
}

export const createLap = (): LapDef => ({
  title: L('Обиколка на писта', 'Lap of a track'),
  intro: L(
    `Моторът минава ${fmt(TRACK.length / 1000, 1)} km писта на границата на възможното: в завоя го държат гумите, на изхода – задната гума и предното колело, на правата – мощността. Променете нещо и вижте колко време носи и къде.`,
    `The bike rides ${fmt(TRACK.length / 1000, 1)} km of track at the limit: in the corner the tyres hold it back, on the way out the rear tyre and the front wheel, on the straight the power. Change something and see how much time it brings, and where.`,
  ),
  note: L(
    `Как е сметнато: на всеки 4 m от пътя се търси най-високата скорост, която гумите, наклонът, двигателят (${fmt(PEAK.p / 1000)} kW) и спирачките позволяват. Пистата е измислена. Приети са: сцеплението на гумите, точката на тежестта, въздушното съпротивление и границата на наклона от 63°, при която стъпенките на модела опират. Опростено: пътят е равен, окачването е винаги успокоено, гумите не се износват, а водачът не се изнася встрани и не греши. Числата са за сравняване на настройки, не са истинско време за обиколка.`,
    `How it was calculated: for every 4 m of the road the highest speed is found that the tyres, the lean, the engine (${fmt(PEAK.p / 1000)} kW) and the brakes allow. The track is made up. Assumed: the grip of the tyres, the centre of gravity, the drag and the lean limit of 63°, at which the footrests of the model touch the road. Simplified: the road is flat, the suspension is always settled, the tyres do not wear, and the rider does not hang off and makes no mistakes. The numbers are for comparing settings; they are not a real lap time.`,
  ),
  params: [
    { id: 'tyres', label: L('Гуми и път', 'Tyres and road'), kind: 'choice', options: [0, 1, 2], default: 0, format: (v) => lt(TYRES[v].label) },
    { id: 'rider', label: L('Водачът използва от сцеплението', 'Grip the rider uses'), kind: 'range', min: 60, max: 100, step: 1, default: 100 * STANDARD.rider, format: (v) => `${fmt(v)} %` },
    { id: 'power', label: L('Мощност', 'Power'), kind: 'range', min: 40, max: 120, step: 5, default: 100, format: (v) => `${fmt(v)} % · ${fmt((v / 100) * (PEAK.p / 1000))} kW` },
    { id: 'mass', label: L('Маса с водача', 'Mass with the rider'), kind: 'range', min: 230, max: 360, step: 5, default: STANDARD.mass, format: (v) => `${fmt(v)} kg` },
    { id: 'teeth', label: L('Зъби на задното зъбно колело', 'Teeth of the rear sprocket'), kind: 'range', min: 36, max: 47, step: 1, default: STANDARD.teeth, format: (v) => fmt(v), hint: L('Повече зъби: по-силно ускорение, по-ниска крайна скорост.', 'More teeth: harder acceleration, lower top speed.') },
    { id: 'cda', label: L('Въздушно съпротивление c·A', 'Drag area c·A'), kind: 'range', min: 0.24, max: 0.6, step: 0.02, default: STANDARD.cda, format: (v) => `${fmt(v, 2)} m²`, hint: L('0,32 – водачът е легнал зад стъклото; 0,5 – седи изправен.', '0.32: the rider lies behind the screen; 0.5: sitting up.') },
  ],
  dir: [-0.86, 0.36, -0.62],
  zoomOut: 0.64,
  slowed: 8,
  motion: lapMotion,
  run(values) {
    const r = lapRun(setupOf(values));
    showLap(r.lap);
    return r;
  },
});
