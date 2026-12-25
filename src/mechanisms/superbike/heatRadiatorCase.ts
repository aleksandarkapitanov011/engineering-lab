/**
 * The heat section: the water of the engine and the two radiators – a stretch of fast riding, then standing with the
 * engine idling, with or without the fans. The water is one temperature all through the engine (as on the notebook's
 * page about cooling, physicsMore.ts, with the same numbers); in the radiators it cools along its way.
 */
import type { HeatCase, HeatPlot, HeatRun, LText, LabWarning, Vec3 } from '../../core/types';
import { fmt, lt } from '../../i18n';
import { DIM, FONT, INK, type Pt } from './fea';
import { rowAt } from './heatDisc';
import { COOL as BLUE, GREY, HOT, MEAN, axes, legend, line, overBand } from './heatPlots';
import { bars } from './heatSection';
import { S } from './params';
import { PEAK } from './physics';
import { COOL, radiatorUA, thermostat } from './physicsMore';
import { LOWER, MAIN, frame, type Pack } from './radiator';

const L = (bg: string, en: string): LText => ({ bg, en });

export interface WaterRide {
  /** km/h on average, share of full power the engine gives on average, minutes. */
  v: number;
  gas: number;
  ride: number;
  stand: number;
  fan: boolean;
  air: number;
}
/** The pump's flow, l/min at 10 000 min⁻¹; the engine's speed while riding and idling (assumed). */
const PUMP = { flow: 75, riding: 9000, idling: 1400 };
const START = 80;
/** Water between in and out of the radiators should not differ more than this, K. */
const DIFF = 15;
const face = (p: Pack): number => (p.half[0] + p.half[1]) * frame(p).h;
/** Share of the main radiator in the face, and so in the heat and the water. */
export const MAIN_SHARE = face(MAIN) / (face(MAIN) + face(LOWER));

/** Heat into the water (W): what idling gives, and as much as the engine's work besides. */
export const heatIn = (gas: number): number => COOL.idle + gas * PEAK.p;
const flowAt = (n: number): number => (PUMP.flow * n) / 10000 / 60;

export interface WaterHeat {
  ride: WaterRide;
  t: Float64Array;
  /** Water leaving the engine and coming back from the radiators, °C; heat in and out, W; the fans. */
  hot: Float64Array;
  cold: Float64Array;
  into: Float64Array;
  out: Float64Array;
  fan: Uint8Array;
  v: Float64Array;
  parked: number;
  /** The highest temperature if the water could not boil, °C (it stays at the boiling point and gives off steam). */
  peak: number;
}

export function waterHeat(ride: WaterRide, dt = 0.5): WaterHeat {
  const parked = ride.ride * 60;
  const N = Math.round((parked + ride.stand * 60) / dt) + 1;
  const d: WaterHeat = { ride, t: new Float64Array(N), hot: new Float64Array(N), cold: new Float64Array(N), into: new Float64Array(N), out: new Float64Array(N), fan: new Uint8Array(N), v: new Float64Array(N), parked, peak: START };
  let T = START;
  let free = START;
  let fan = false;
  for (let m = 0; m < N; m++) {
    const t = m * dt;
    const riding = t < parked - 1e-9;
    const v = riding ? ride.v : 0;
    fan = ride.fan && (fan ? T > COOL.fanOff : T > COOL.fanOn);
    const Q = riding ? heatIn(ride.gas) : COOL.idle;
    const open = thermostat(T);
    const gives = radiatorUA(v, fan) * open * (T - ride.air);
    const mcp = Math.max(1e-6, flowAt(riding ? PUMP.riding : PUMP.idling) * open) * COOL.cp;
    d.t[m] = t;
    d.hot[m] = T;
    d.cold[m] = open > 0 ? T - Math.min(T - ride.air, gives / mcp) : ride.air + (T - ride.air) * 0.5;
    d.into[m] = Q;
    d.out[m] = gives;
    d.fan[m] = fan ? 1 : 0;
    d.v[m] = v;
    T = Math.min(COOL.boil, T + ((Q - gives) * dt) / COOL.C);
    free += ((Q - radiatorUA(v, fan) * thermostat(free) * (free - ride.air)) * dt) / COOL.C;
    d.peak = Math.max(d.peak, free, T);
  }
  return d;
}

/** The temperature the water settles at while riding so, °C. */
export function settles(v: number, gas: number, air: number, fan = false): number {
  let [lo, hi] = [COOL.open, 400];
  for (let i = 0; i < 50; i++) {
    const T = (lo + hi) / 2;
    if (heatIn(gas) > radiatorUA(v, fan) * thermostat(T) * (T - air)) lo = T;
    else hi = T;
  }
  return lo;
}

// ------------------------------------------------------------------ the cores

/** The map: across the bike (tank, core, tank) and up; the main radiator's rows, then the lower one's. */
const MAP = { w: 48, main: 24, lower: 16 };
/** How far along its way through a radiator the water is at a place: `u` across (0 left … 1 right), `t` up. The main one goes there in its upper half and back in the lower. */
export const wayMain = (u: number, t: number): number => (t > 0.5 ? u / 2 : 1 - u / 2);
export const wayLower = (u: number): number => u;

function onCore(p: Pack, x: number, y: number, z: number): { t: number; a: number; u: number; core: number } {
  const { up, fwd, h } = frame(p);
  const [dx, dy] = [x - p.bottom.x, y - p.bottom.y];
  const t = (dx * up.x + dy * up.y) / h;
  const half = p.half[0] + (p.half[1] - p.half[0]) * Math.min(1, Math.max(0, t));
  const wide = half + p.tank;
  return { t, a: dx * fwd.x + dy * fwd.y, u: (z + wide) / (2 * wide), core: half / wide };
}
const cell = (v: number, n: number): number => Math.max(0.5, Math.min(n - 0.5, v * n));

const FIELDS: HeatRun['fields'] = [
  {
    partId: 'radiator',
    place: (q: Vec3) => {
      const [x, y, z] = [q[0] / S, q[1] / S, q[2] / S];
      const rows = MAP.main + MAP.lower;
      // The thermostat's housing in the vee is as hot as the water from the engine.
      if (x < 860) return [0.5 / MAP.w, (MAP.main - 0.5) / rows];
      for (const [p, from, n] of [[MAIN, 0, MAP.main], [LOWER, MAP.main, MAP.lower]] as const) {
        const c = onCore(p, x, y, z);
        if (c.t < -0.05 || c.t > 1.05 || c.u < -0.02 || c.u > 1.02 || c.a > p.thick / 2 + 4) continue;
        if (c.a < -p.thick / 2 - 4) {
          // Behind the main one: its two hoses, hot above and cooled below; the fans are plastic.
          if (p !== MAIN || c.a < -62 || c.u > 0.16) continue;
          return [0.5 / MAP.w, (c.t > 0.5 ? n - 0.5 : 0.5) / rows];
        }
        return [cell(c.u, MAP.w) / MAP.w, (from + cell(c.t, n)) / rows];
      }
      return null;
    },
  },
];

/** Temperature after a share `s` of the way from `hot` to `cold` (the difference to the air falls evenly by share). */
export const along = (hot: number, cold: number, air: number, s: number): number => air + (hot - air) * Math.max(1e-6, (cold - air) / Math.max(1e-6, hot - air)) ** s;

function fill(hot: number, cold: number, air: number, out: Float32Array): void {
  for (const [p, from, n] of [[MAIN, 0, MAP.main], [LOWER, MAP.main, MAP.lower]] as const) {
    const core = (p.half[0] + p.half[1]) / 2 / ((p.half[0] + p.half[1]) / 2 + p.tank);
    for (let j = 0; j < n; j++)
      for (let i = 0; i < MAP.w; i++) {
        const u = Math.min(1, Math.max(0, ((2 * (i + 0.5)) / MAP.w - 1) / core / 2 + 0.5));
        out[(from + j) * MAP.w + i] = along(hot, cold, air, p === MAIN ? wayMain(u, (j + 0.5) / n) : wayLower(u));
      }
  }
}

export function waterRun(ride: WaterRide): HeatRun & { heat: WaterHeat } {
  const d = waterHeat(ride);
  const end = d.t.length - 1;
  const most = d.hot.reduce((b, v, m) => (v > d.hot[b] ? m : b), 0);
  const range: Pt = [Math.floor(Math.min(...d.cold) / 10) * 10, Math.ceil(Math.max(d.hot[most], 100) / 10) * 10];
  const one = (a: ArrayLike<number>, time: number): number => rowAt(d, a, 1, time)[0];
  const fanOn = (time: number): boolean => d.fan[Math.min(end, Math.round(time / d.t[1]))] === 1;
  const settled = settles(ride.v, ride.gas, ride.air);
  const boils = d.hot.findIndex((T) => T >= COOL.boil);
  const diff = d.hot.reduce((b, v, m) => (thermostat(v) > 0.05 ? Math.max(b, v - d.cold[m]) : b), 0);
  const fans: [number, number][] = [];
  d.fan.forEach((on, m) => {
    if (on && !d.fan[m - 1]) fans.push([d.t[m], d.t[m]]);
    if (on) fans[fans.length - 1][1] = d.t[m];
  });

  const warnings: LabWarning[] = [];
  if (boils >= 0) warnings.push({ level: 'error', text: L(`Водата завира след ${fmt(d.t[boils] / 60, 1)} мин. Капачката изпуска пара и двигателят трябва да спре.`, `The water boils after ${fmt(d.t[boils] / 60, 1)} min. The cap lets out steam and the engine has to stop.`) });
  else if (d.hot[most] > 110) warnings.push({ level: 'warn', text: L('Над 110 °C повечето двигатели намаляват мощността си, за да се запазят.', 'Above 110 °C most engines cut their power to protect themselves.') });

  const over: HeatPlot = {
    label: L('Във времето', 'Over time'),
    moving: true,
    draw(ctx, w, h, _colour, time) {
      const a = axes(ctx, w, h, L('Температура на водата', 'Temperature of the water'), L('време, min', 'time, min'), '°C', [0, d.t[end] / 60], [0, Math.max(130, range[1])]);
      for (const [p, q] of fans) overBand(ctx, a, p / 60, q / 60);
      const every = Math.max(1, Math.floor(end / 500));
      const curve = (v: Float64Array): Pt[] => Array.from(v).flatMap((T, m): Pt[] => (m % every && m !== end ? [] : [[a.X(d.t[m] / 60), a.Y(T)]]));
      line(ctx, [[a.x0, a.Y(COOL.boil)], [a.x1, a.Y(COOL.boil)]], GREY, 1.4, [4, 3]);
      line(ctx, [[a.X(d.parked / 60), a.y0], [a.X(d.parked / 60), a.y1]], GREY, 1, [2, 3]);
      line(ctx, curve(d.cold), BLUE);
      line(ctx, curve(d.hot), HOT);
      ctx.fillStyle = DIM;
      ctx.font = FONT(10, 600);
      ctx.textAlign = 'right';
      ctx.fillText(lt(L('каране', 'riding')), a.X(d.parked / 60) - 5, a.y1 - 6);
      ctx.textAlign = 'left';
      ctx.fillText(lt(L('на място', 'standing')), a.X(d.parked / 60) + 5, a.y1 - 6);
      line(ctx, [[a.X(time / 60), a.y0], [a.X(time / 60), a.y1]], '#ffffff', 1.4);
      legend(ctx, a.x0, [[L('от двигателя', 'from the engine'), HOT], [L('от радиаторите', 'from the radiators'), BLUE], [L('кипене', 'boiling'), GREY]]);
    },
  };
  const cores: HeatPlot = {
    label: L('Радиаторите', 'The radiators'),
    moving: true,
    draw(ctx, w, h, colour, time) {
      ctx.clearRect(0, 0, w, h);
      const T = new Float32Array(MAP.w * (MAP.main + MAP.lower));
      fill(one(d.hot, time), one(d.cold, time), ride.air, T);
      const k = Math.min((w - 40) / 320, (h - 60) / 270);
      const x0 = (w - 320 * k) / 2;
      const cut = (p: Pack, from: number, n: number, x: number): Pt => {
        const [W, H] = [2 * (p.half[1] + p.tank) * k, frame(p).h * k];
        const y = 30 + (h - 40 - H) / 2;
        for (let j = 0; j < n; j++)
          for (let i = 0; i < MAP.w; i++) {
            ctx.fillStyle = colour((T[(from + j) * MAP.w + i] - range[0]) / (range[1] - range[0]));
            ctx.fillRect(x + (i * W) / MAP.w, y + H - ((j + 1) * H) / n, W / MAP.w + 0.7, H / n + 0.7);
          }
        return [x + W, y];
      };
      cut(MAIN, 0, MAP.main, x0);
      cut(LOWER, MAP.main, MAP.lower, x0 + 240 * k);
      const arrow = (x: number, y: number, len: number): void => {
        const s = Math.sign(len);
        ctx.strokeStyle = 'rgba(10,12,16,0.75)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + len, y);
        ctx.moveTo(x + len - 6 * s, y - 5);
        ctx.lineTo(x + len, y);
        ctx.lineTo(x + len - 6 * s, y + 5);
        ctx.stroke();
      };
      const mid = 30 + (h - 40) / 2;
      const H = frame(MAIN).h * k;
      arrow(x0 + 45 * k, mid - H / 4, 130 * k);
      arrow(x0 + 175 * k, mid + H / 4, -130 * k);
      arrow(x0 + 262 * k, mid, 80 * k);
      ctx.fillStyle = INK;
      ctx.font = FONT(12, 700);
      ctx.textAlign = 'left';
      ctx.fillText(lt(L('Водата през двата радиатора', 'The water through the two radiators')), 12, 18);
      ctx.font = FONT(10, 600);
      ctx.fillText(lt(L('главен', 'main')), x0, mid - H / 2 - 5);
      ctx.fillText(lt(L('долен', 'lower')), x0 + 240 * k, mid - (frame(LOWER).h * k) / 2 - 5);
    },
  };
  const balance: HeatPlot = {
    label: L('Баланс', 'Balance'),
    moving: true,
    draw(ctx, w, h, _colour, time) {
      const [q, out] = [one(d.into, time) / 1000, one(d.out, time) / 1000];
      const most = Math.max(heatIn(ride.gas), ...d.out.filter((_, m) => m % 20 === 0)) / 1000;
      bars(ctx, w, h, L('Топлина във водата и от нея', 'Heat into the water and out of it'), [
        { name: L('от двигателя', 'from the engine'), value: q, colour: HOT },
        { name: L('към въздуха', 'to the air'), value: out, colour: BLUE },
        { name: L('остава и загрява водата', 'stays and warms the water'), value: Math.max(0, q - out), colour: MEAN },
      ], 'kW', most * 1.03);
    },
  };
  const pace: HeatPlot = {
    label: L('Според скоростта', 'By speed'),
    moving: true,
    draw(ctx, w, h) {
      const a = axes(ctx, w, h, L('Докъде се загрява водата при това натоварване', 'Where the water settles at this load'), L('скорост, km/h', 'speed, km/h'), '°C', [20, 280], [60, 180]);
      const pts = (gas: number): Pt[] => Array.from({ length: 66 }, (_, i): Pt => [20 + 4 * i, settles(20 + 4 * i, gas, ride.air)]).filter(([, T]) => T < 180).map(([v, T]) => [a.X(v), a.Y(T)]);
      line(ctx, [[a.x0, a.Y(COOL.boil)], [a.x1, a.Y(COOL.boil)]], GREY, 1.4, [4, 3]);
      line(ctx, pts(ride.gas), HOT);
      if (settled < 180) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(a.X(ride.v), a.Y(settled), 4.5, 0, 2 * Math.PI);
        ctx.fill();
      }
      legend(ctx, a.x0, [[L('вода', 'water'), HOT], [L('кипене', 'boiling'), GREY]]);
    },
  };

  return {
    heat: d,
    duration: d.t[end],
    start: d.t[most],
    range,
    fields: FIELDS,
    map: { w: MAP.w, h: MAP.main + MAP.lower },
    temperatures: (time, out) => fill(one(d.hot, time), one(d.cold, time), ride.air, out),
    now(time) {
      const open = thermostat(one(d.hot, time));
      return [
        { label: L('Вода от двигателя', 'Water from the engine'), value: `${fmt(one(d.hot, time))} °C` },
        { label: L('Вода от радиаторите', 'Water from the radiators'), value: `${fmt(one(d.cold, time))} °C` },
        { label: L('Термостат', 'Thermostat'), value: lt(L(`отворен ${fmt(100 * open)} %`, `${fmt(100 * open)} % open`)) },
        { label: L('Вентилатори', 'Fans'), value: lt(fanOn(time) ? L('работят', 'running') : L('спрени', 'off')) },
      ];
    },
    values: [
      { label: L('Най-гореща', 'Hottest'), value: `${fmt(d.hot[most])} °C, ${fmt(d.t[most] / 60, 1)} min` },
      { label: L('Топлина във водата при карането', 'Heat into the water while riding'), value: `${fmt(heatIn(ride.gas) / 1000)} kW` },
      { label: L('Където се успокоява при карането', 'Where it settles while riding'), value: settled < 390 ? `${fmt(settled)} °C` : '–' },
      { label: L('Радиаторите отдават', 'The radiators give'), value: `${fmt(radiatorUA(ride.v, false))} W/K` },
      { label: L('Радиаторите отдават на място с вентилатори', 'The radiators give standing, fans on'), value: `${fmt(radiatorUA(0, true))} W/K` },
      { label: L('Помпата движи', 'The pump moves'), value: `${fmt(flowAt(PUMP.riding) * 60)} l/min` },
      { label: L('През главния радиатор минават', 'Through the main radiator go'), value: `${fmt(100 * MAIN_SHARE)} %` },
    ],
    warnings,
    plots: [over, cores, balance, pace],
    checks: () => [
      { label: L('Водата не завира', 'The water does not boil'), formula: `T ≤ ${COOL.boil} °C`, stress: d.peak, limit: COOL.boil, unit: '°C', safety: COOL.boil / d.peak, required: 1, note: L('Капачката държи налягане, затова водата с антифриз завира чак при около 125 °C. Над това се показва докъде би стигнала, ако не завираше.', 'The cap holds a pressure, so water with antifreeze boils only at about 125 °C. Above that: how hot it would get if it did not boil.') },
      { label: L('Радиаторите стигат за това каране', 'The radiators are enough for this riding'), formula: `Q ≤ UA·(${COOL.boil} − T₀)`, stress: heatIn(ride.gas) / 1000, limit: (radiatorUA(ride.v, false) * (COOL.boil - ride.air)) / 1000, unit: 'kW', safety: (radiatorUA(ride.v, false) * (COOL.boil - ride.air)) / heatIn(ride.gas), required: 1, note: L('Колкото и дълго да се кара така.', 'However long one rides like this.') },
      { label: L('Помпата стига', 'The pump is enough'), formula: `T₁ − T₂ ≤ ${DIFF} K`, stress: diff, limit: DIFF, unit: 'K', safety: DIFF / Math.max(0.1, diff), required: 1, note: L('При по-голяма разлика едни части на двигателя са много по-горещи от други (прието).', 'With a greater difference some parts of the engine are much hotter than others (assumed).') },
    ],
  };
}

export function radiatorCase(): HeatCase {
  return {
    id: 'radiator',
    label: L('Радиатор и вода', 'Radiator and water'),
    intro: L(
      'Докато моторът се движи, вятърът през радиаторите отнася десетки киловати. Щом спре, остават само вентилаторите. Вижте как термостатът отваря, как водата се нагрява и какво става, ако вентилаторите не работят.',
      'As long as the bike moves, the wind through the radiators carries away tens of kilowatts. Once it stops, only the fans are left. Watch the thermostat open, the water warm up, and what happens if the fans do not work.',
    ),
    note: L(
      'Водата в двигателя се смята с една температура, както на страницата за охлаждането в тетрадката, със същите числа. В радиаторите тя изстива по пътя си: в главния отива надясно горе и се връща наляво долу, в долния минава веднъж. Топлината във водата е приета равна на работата на двигателя, към нея е добавена тази на празен ход. Колко вода движи помпата също е прието.',
      'The water in the engine is taken as one temperature, as on the cooling page of the notebook and with the same numbers. In the radiators it cools on its way: in the main one it goes right in the upper half and back left in the lower, in the lower one it passes once. The heat into the water is assumed equal to the work of the engine, with that of idling added. How much water the pump moves is assumed too.',
    ),
    params: [
      { id: 'v', label: L('Средна скорост', 'Average speed'), kind: 'range', min: 40, max: 260, step: 10, default: 160, format: (v) => `${v} km/h` },
      { id: 'gas', label: L('Средна мощност', 'Average power'), kind: 'range', min: 5, max: 70, step: 5, default: 30, format: (v) => `${v} %`, hint: L('Каква част от пълната мощност дава двигателят средно: на шосе около 10 %, на писта 30–40 %.', 'What share of its full power the engine gives on average: about 10 % on the road, 30–40 % on a track.') },
      { id: 'ride', label: L('Каране', 'Riding'), kind: 'range', min: 1, max: 15, step: 1, default: 5, format: (v) => `${v} min` },
      { id: 'stand', label: L('После на място', 'Then standing'), kind: 'range', min: 1, max: 20, step: 1, default: 8, format: (v) => `${v} min` },
      { id: 'fan', label: L('Вентилатори', 'Fans'), kind: 'choice', options: [1, 0], default: 1, format: (v) => lt(v ? L('Работят', 'Working') : L('Повредени', 'Broken')) },
      { id: 'air', label: L('Въздух', 'Air'), kind: 'range', min: 0, max: 40, step: 5, default: 25, format: (v) => `${v} °C` },
    ],
    dir: [1, 0.12, -0.62],
    run: (v) => waterRun({ v: v.v, gas: v.gas / 100, ride: v.ride, stand: v.stand, fan: v.fan === 1, air: v.air }),
  };
}
