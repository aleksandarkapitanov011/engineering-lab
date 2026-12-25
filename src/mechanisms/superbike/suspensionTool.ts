/**
 * The suspension section: the rider's settings, what the calculation (suspension.ts) makes of them, in plain words and
 * plots, and the motion – the bike rides over the hump on the calculated travel, ten times slower than in life.
 */
import type { HeatPlot, LabParam, LabWarning, LText, MotionDef, SetupDef, SetupRun } from '../../core/types';
import { fmt, lt } from '../../i18n';
import type { Pt } from './fea';
import { GREEN, GREY, HOT, axes, legend, line } from './heatPlots';
import { BIKE_RIGS, placeHump, poseBike, type BikePose } from './motion';
import { FW, RW, S } from './params';
import { CLICKS, ENDS, ENDS_DATA, HUMP, REAR_LATER, RIDER, STANDARD, STOP, character, ride, type End, type EndSetup, type Ride } from './suspension';
import { G } from './physics';

const L = (bg: string, en: string): LText => ({ bg, en });

/** The motion runs this many times slower than the ride; the hump comes for LEAD s, the rear wheel is followed for AFTER s, and over the last CALM s what still swings is laid to rest, so that the loop closes. */
const SLOWER = 10;
const LEAD = 0.12;
const AFTER = 1.05;
const CALM = 0.15;
const WHOLE = LEAD + REAR_LATER + AFTER;
/** The plots show this much of a ride (s). */
const SHOWN = 0.8;
const SPEED = (HUMP.speed / 3.6) * 1000;

/** The settings the panel offers. */
export const LIMITS: Record<End, { spring: [number, number, number]; preload: [number, number, number] }> = {
  front: { spring: [15, 28, 0.5], preload: [0, 30, 1] },
  rear: { spring: [70, 130, 5], preload: [0, 30, 1] },
};
export const RIDER_LIMITS: [number, number, number] = [50, 120, 5];
const KEYS = ['spring', 'preload', 'compression', 'rebound'] as const;
const setupOf = (end: End, v: Record<string, number>): EndSetup => Object.fromEntries(KEYS.map((k) => [k, v[`${end}.${k}`] ?? STANDARD[end][k]])) as unknown as EndSetup;

/** The last ride of each end, worked out again only when something of that end has changed. */
const kept = new Map<End, { key: string; ride: Ride }>();
function rideOf(end: End, v: Record<string, number>): Ride {
  const set = setupOf(end, v);
  const rider = v.rider ?? RIDER.kg;
  const key = JSON.stringify([set, rider]);
  const last = kept.get(end);
  if (last?.key === key) return last.ride;
  const r = ride(end, set, rider);
  kept.set(end, { key, ride: r });
  return r;
}
let standard: Record<End, Ride> | null = null;
const standardRide = (end: End): Ride => (standard ??= { front: ride('front', STANDARD.front, RIDER.kg), rear: ride('rear', STANDARD.rear, RIDER.kg) })[end];
/** What the model shows. */
let shown: Record<End, Ride> | null = null;

/** A sampled value t s after the wheel met the hump. */
function at(r: Ride, of: 'body' | 'wheel', t: number): number {
  const v = r[of];
  const i = Math.min(v.length - 1.000001, Math.max(0, t / r.every));
  const k = Math.floor(i);
  return v[k] + (v[k + 1] - v[k]) * (i - k);
}

/** How the bike stands at time t (s) of the motion: over or under where it is drawn (mm). */
export function poseAt(t: number, rides: Record<End, Ride>): BikePose {
  const now = t / SLOWER;
  const calm = Math.min(1, Math.max(0, (WHOLE - now) / CALM));
  const swing = calm * calm * (3 - 2 * calm);
  const pose: BikePose = { body: { front: 0, rear: 0 }, wheel: { front: 0, rear: 0 } };
  for (const end of ENDS) {
    const since = now - LEAD - (end === 'rear' ? REAR_LATER : 0);
    // Standing, a bike that sags more than the model is drawn with sits lower; its wheels are on the road.
    pose.body[end] = ENDS_DATA[end].drawn - rides[end].sag + swing * at(rides[end], 'body', since);
    pose.wheel[end] = swing * at(rides[end], 'wheel', since);
  }
  return pose;
}

const motion: MotionDef = {
  id: 'suspension',
  label: L('Окачване', 'Suspension'),
  rigs: [...BIKE_RIGS, { id: 'road', parts: [] }],
  duration: WHOLE * SLOWER,
  pose(t, rig, part) {
    const still: BikePose = { body: { front: 0, rear: 0 }, wheel: { front: 0, rear: 0 } };
    poseBike(t === 0 ? still : poseAt(t, (shown ??= { front: standardRide('front'), rear: standardRide('rear') })), rig, part);
    // The hump runs back under the bike; its near edge meets the front wheel after LEAD.
    const road = rig('road');
    const x = FW.x + HUMP.len / 2 + SPEED * (LEAD - t / SLOWER);
    if (road) placeHump(road, HUMP, t > 0 && x < FW.x + HUMP.len && x > RW.x - HUMP.len ? x : null, part('wheelR'));
  },
};

/** What is wrong with the setting of one end, most important first; empty: a good one. */
export type Fault = 'bottoms' | 'knocks' | 'loose' | 'low' | 'high' | 'slack' | 'slow' | 'harsh' | 'hops';
export function faults(end: End, set: EndSetup, r: Ride, rider: number): Fault[] {
  const c = character(end, set, rider);
  const deep = (r.top - (ENDS_DATA[end].stroke - STOP.bump)) / STOP.bump;
  const std = standardRide(end);
  const out: Fault[] = [];
  const loose = c.compression < 0.11;
  if (deep > 0.6 && r.sag > std.sag + 5) out.push('bottoms');
  else if (deep > 0.6 && !loose) out.push('knocks');
  else if (r.sag > std.sag + 10) out.push('low');
  if (loose) out.push('loose');
  if (r.sag < std.sag - 10) out.push('high');
  if (c.rebound < 0.28) out.push('slack');
  if (c.rebound > 0.8) out.push('slow');
  if (c.compression > 0.42) out.push('harsh');
  if (!out.length && r.hop > 10) out.push('hops');
  return out;
}

const SAID: Record<Fault, (r: Ride) => LText> = {
  bottoms: () => L('Твърде меко: моторът седи ниско и колелото удря тампона в края на хода. Сложете по-твърда пружина или я натегнете повече.', 'Too soft: the bike sits low and the wheel hits the rubber stop at the end of its travel. Fit a stiffer spring or preload it more.'),
  low: () => L('Моторът седи ниско: за неравностите остава малко ход. Натегнете пружината повече.', 'The bike sits low: little travel is left for bumps. Preload the spring more.'),
  high: (r) => L(`Твърде твърдо: моторът хлътва само ${fmt(r.sag)} mm и на колелото му остава малко ход, за да се спусне след гърбицата. Сложете по-мека пружина или я отпуснете.`, `Too stiff: the bike sags only ${fmt(r.sag)} mm, so the wheel has little travel left to drop after the hump. Fit a softer spring or slacken it.`),
  slack: () => L('Малко гасене при отскок: пружината изхвърля мотора нагоре и той се люлее още дълго след гърбицата. Затворете винта за отскок.', 'Too little rebound damping: the spring throws the bike up and it goes on bouncing long after the hump. Close the rebound screw.'),
  slow: (r) => L(`Много гасене при отскок: колелото се връща бавно и виси над пътя ${fmt(r.air * 1000)} ms. Отворете винта за отскок.`, `Too much rebound damping: the wheel comes back slowly and hangs over the road for ${fmt(r.air * 1000)} ms. Open the rebound screw.`),
  harsh: () => L('Много гасене при свиване: колелото не успява да се прибере и гърбицата избутва целия мотор нагоре. Отворете винта за свиване.', 'Too much compression damping: the wheel cannot move in fast enough and the hump pushes the whole bike up. Open the compression screw.'),
  knocks: () => L('Колелото удря тампона в края на хода: гасенето при свиване е малко за тази скорост. Затворете винта за свиване.', 'The wheel hits the rubber stop at the end of its travel: too little compression damping for this speed. Close the compression screw.'),
  loose: () => L('Малко гасене при свиване: колелото се прибира твърде лесно и навлиза по-дълбоко в тампона. Затворете винта за свиване.', 'Too little compression damping: the wheel moves in too easily and goes deeper into the rubber stop. Close the compression screw.'),
  hops: (r) => L(`Колелото подскача и стои във въздуха ${fmt(r.air * 1000)} ms: толкова време не държи пътя. Пробвайте по-мека пружина.`, `The wheel hops and stays in the air for ${fmt(r.air * 1000)} ms: that long it has no grip. Try a softer spring.`),
};
const GOOD = L('Добра настройка: гърбицата се поема без удар и люлеенето спира почти веднага.', 'A good setting: the hump is taken without a knock and the bouncing stops almost at once.');

/** Where a plot's own time (s after this wheel met the hump) stands when the motion is at `time`. */
const plotTime = (end: End, time: number): number => time / SLOWER - LEAD - (end === 'rear' ? REAR_LATER : 0);
const curve = (v: Float64Array, every: number, X: (v: number) => number, Y: (v: number) => number): Pt[] => {
  const out: Pt[] = [];
  for (let i = 0; i * every <= SHOWN + 1e-9; i += 2) out.push([X(i * every), Y(v[i])]);
  return out;
};

function plots(end: End, r: Ride): HeatPlot[] {
  const std = standardRide(end);
  const { stroke } = ENDS_DATA[end];
  const along = L('време, s', 'time, s');
  const both = (ctx: CanvasRenderingContext2D, a: ReturnType<typeof axes>, of: 'travel' | 'load', scale: number, time: number): void => {
    line(ctx, curve(std[of], std.every, a.X, (v) => a.Y(v / scale)), GREY, 2);
    line(ctx, curve(r[of], r.every, a.X, (v) => a.Y(v / scale)), GREEN, 2.4);
    const now = plotTime(end, time);
    if (now >= 0 && now <= SHOWN) line(ctx, [[a.X(now), a.y0], [a.X(now), a.y1]], '#ffffff', 1.4);
  };
  const [yours, usual] = [L('вашата', 'yours'), L('стандартна', 'standard')];
  return [
    {
      label: L('Ход', 'Travel'),
      moving: true,
      draw(ctx, w, h, _colour, time) {
        const a = axes(ctx, w, h, L('Ход на колелото над гърбицата', 'Travel of the wheel over the hump'), along, 'mm', [0, SHOWN], [0, 80]);
        ctx.fillStyle = 'rgba(255,90,60,0.16)';
        ctx.fillRect(a.x0, a.Y(stroke), a.x1 - a.x0, a.Y(stroke - STOP.bump) - a.Y(stroke));
        line(ctx, [[a.x0, a.Y(stroke)], [a.x1, a.Y(stroke)]], HOT, 1.5);
        both(ctx, a, 'travel', 1, time);
        legend(ctx, a.x0, [[yours, GREEN], [usual, GREY], [L('гумен тампон', 'rubber stop'), HOT]]);
      },
    },
    {
      label: L('Натиск върху пътя', 'Load on the road'),
      moving: true,
      draw(ctx, w, h, _colour, time) {
        const most = Math.max(...r.load, ...std.load) / 1000;
        const a = axes(ctx, w, h, L('Натиск на гумата върху пътя', 'How hard the tyre presses on the road'), along, 'kN', [0, SHOWN], [0, most]);
        both(ctx, a, 'load', 1000, time);
        legend(ctx, a.x0, [[yours, GREEN], [usual, GREY], [L('0 = във въздуха', '0 = in the air'), 'rgba(0,0,0,0)']]);
      },
    },
  ];
}

function run(v: Record<string, number>, group: string): SetupRun {
  const end = group as End;
  shown = { front: rideOf('front', v), rear: rideOf('rear', v) };
  const r = shown[end];
  const set = setupOf(end, v);
  const rider = v.rider ?? RIDER.kg;
  const c = character(end, set, rider);
  const found = faults(end, set, r, rider).slice(0, 2);
  const warnings: LabWarning[] = found.length ? found.map((f) => ({ level: 'warn', text: SAID[f](r) })) : [{ level: 'ok', text: GOOD }];
  return {
    warnings,
    plots: plots(end, r),
    values: [
      { label: L('Хлътване под тежестта', 'Sag under the weight'), value: `${fmt(r.sag)} mm` },
      { label: L('Най-голям ход', 'Largest travel'), value: `${fmt(r.top)} / ${ENDS_DATA[end].stroke} mm` },
      { label: L('Собствена честота', 'Natural frequency'), value: `${fmt(c.hz, 1)} Hz` },
      { label: L('Гасене ζ: свиване / отскок', 'Damping ratio ζ: in / out'), value: `${fmt(c.compression, 2)} / ${fmt(c.rebound, 2)}` },
      { label: L('Колелото във въздуха', 'Wheel off the road'), value: r.air < 0.0005 ? lt(L('не', 'no')) : `${fmt(r.air * 1000)} ms, ${fmt(r.hop)} mm` },
      { label: L('Най-голям удар към мотора', 'Hardest push on the bike'), value: `${fmt(r.push / (r.mass * G), 1)} × ${lt(L('тежестта', 'the weight'))}` },
    ],
  };
}

export function createSetup(): SetupDef {
  const clicks = (v: number): string => `${v} / ${CLICKS.max}`;
  const params = (end: End): LabParam[] => {
    const range = (key: (typeof KEYS)[number], label: LText, [min, max, step]: [number, number, number], format: (v: number) => string): LabParam => ({ id: `${end}.${key}`, label, kind: 'range', min, max, step, default: STANDARD[end][key], format });
    return [
      range('spring', end === 'front' ? L('Пружини (двете заедно)', 'Springs (both together)') : L('Пружина', 'Spring'), LIMITS[end].spring, (v) => `${fmt(v, end === 'front' ? 1 : 0)} N/mm`),
      range('preload', L('Натягане на пружината', 'Preload'), LIMITS[end].preload, (v) => `${v} mm`),
      range('compression', L('Гасене при свиване', 'Compression damping'), [0, CLICKS.max, 1], clicks),
      range('rebound', L('Гасене при отскок', 'Rebound damping'), [0, CLICKS.max, 1], clicks),
    ];
  };
  const [min, max, step] = RIDER_LIMITS;
  return {
    title: L('Окачване', 'Suspension'),
    intro: L(
      `Моторът минава с ${HUMP.speed} km/h през гърбица, висока ${HUMP.h} mm. Тук всичко е ${SLOWER} пъти по-бавно. Пружината носи тежестта, а винтовете решават колко бързо колелото се свива и се връща.`,
      `The bike rides at ${HUMP.speed} km/h over a hump ${HUMP.h} mm high. Here everything is ${SLOWER} times slower. The spring carries the weight; the screws decide how fast the wheel moves in and comes back.`,
    ),
    note: L(
      `Всяко колело се смята отделно: масата на мотора върху пружината, колелото върху гумата, стъпка по стъпка. Масите, задната пружина и лостовете са от тетрадката. Ходът свършва там, където свършва мястото в модела (${ENDS_DATA.front.stroke} mm отпред, ${ENDS_DATA.rear.stroke} mm отзад); истински мотор има около 120–130 mm. Гасенето, предната гума и тампоните са приети по обичайни стойности. Триенето в уплътненията и люлеенето напред-назад не са включени.`,
      `Each wheel is worked out on its own: the mass of the bike on its spring, the wheel on its tyre, step by step. The masses, the rear spring and the linkage are those of the notebook. The travel ends where the model runs out of room (${ENDS_DATA.front.stroke} mm at the front, ${ENDS_DATA.rear.stroke} mm at the rear); a real bike has about 120–130 mm. The damping, the front tyre and the stops are assumed from usual values. Friction in the seals and the rocking of the bike are left out.`,
    ),
    groups: [
      { id: 'rear', label: L('Отзад', 'Rear'), params: params('rear') },
      { id: 'front', label: L('Отпред', 'Front'), params: params('front') },
    ],
    params: [{ id: 'rider', label: L('Тегло на ездача', 'Rider’s weight'), kind: 'range', min, max, step, default: RIDER.kg, format: (v) => `${v} kg` }],
    presets: [
      { label: L('Стандартна', 'Standard'), values: {} },
      { label: L('Твърде мека', 'Too soft'), values: { 'front.spring': 15, 'rear.spring': 70 } },
      { label: L('Твърде твърда', 'Too stiff'), values: { 'front.spring': 28, 'rear.spring': 130 } },
      { label: L('Малко отскок', 'Little rebound'), values: { 'front.rebound': 1, 'rear.rebound': 1 } },
      { label: L('Много отскок', 'Much rebound'), values: { 'front.rebound': 19, 'rear.rebound': 19 } },
    ],
    motion,
    // (A little behind the middle, so that on a phone the buttons at the right do not hide the rear wheel.)
    view: { dir: [0.12, 0.1, -1], target: [580 * S, 440 * S, 0], zoom: 1.35 },
    run,
  };
}
