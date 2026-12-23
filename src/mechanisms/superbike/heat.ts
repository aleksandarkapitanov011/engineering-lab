/**
 * The heat section of the bike: a front brake disc through one stop or many (the calculation is in heatDisc.ts), its
 * temperatures over time, and the stresses that the uneven heat makes – by the exact solution for a plain ring, and by
 * finite elements round the holes at the worst moment (heatRing.ts).
 */
import type { HeatDef, HeatField, HeatPlot, HeatRun, LText, LabValue, LabWarning, StrengthCheck, Vec3 } from '../../core/types';
import { fmt, lt } from '../../i18n';
import { DISC_HALF, ROTOR } from './brakes';
import { DIM, FONT, INK, contourPlot, niceStep, type Pt } from './fea';
import { DISC_Z } from './glb';
import { STEEL, flash, ringStress, rowAt, solveDisc, yieldAt, type DiscHeat, type Ride } from './heatDisc';
import { heatedSector, prepareSector, worstAtHoles } from './heatRing';
import { S } from './params';
import { ETA, MASS, PEAK, powerNeeded } from './physics';
import { M_DISC } from './physicsMore';
import { nb } from './stressParts';

const L = (bg: string, en: string): LText => ({ bg, en });
const HOT = '#ff5a3c';
const MEAN = '#ffb347';
const COOL = '#3d8bff';
const GREY = 'rgba(232,237,244,0.45)';
/** Sintered pads lose their grip above this, °C (assumed). */
const PAD_LIMIT = 650;
const SHADE = 'rgba(255,90,60,0.13)';

// ------------------------------------------------------------------ plots

type Ctx = CanvasRenderingContext2D;
interface Axes {
  X(v: number): number;
  Y(v: number): number;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

/** Title, grid and axes of a plot. */
function axes(ctx: Ctx, w: number, h: number, title: LText, along: LText, up: string, [a, b]: Pt, [lo, hi]: Pt, right = 14): Axes {
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = INK;
  ctx.font = FONT(12, 700);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(lt(title), 12, 18);
  const [x0, x1, y0, y1] = [48, w - right, 48, h - 38];
  const step = niceStep(hi - lo, 5);
  const [v0, v1] = [Math.floor(lo / step + 1e-9) * step, Math.ceil(hi / step - 1e-9) * step];
  const X = (v: number): number => x0 + ((v - a) / (b - a)) * (x1 - x0);
  const Y = (v: number): number => y1 - ((v - v0) / (v1 - v0)) * (y1 - y0);
  ctx.lineWidth = 1;
  ctx.font = FONT(10, 500);
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let v = v0; v <= v1 + 1e-9; v += step) {
    ctx.strokeStyle = Math.abs(v) < 1e-9 ? DIM : 'rgba(232,237,244,0.12)';
    ctx.beginPath();
    ctx.moveTo(x0, Y(v));
    ctx.lineTo(x1, Y(v));
    ctx.stroke();
    ctx.fillStyle = DIM;
    ctx.fillText(fmt(Math.abs(v) < 1e-9 ? 0 : v), x0 - 5, Y(v));
  }
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'center';
  const xs = niceStep(b - a, 5);
  for (let v = Math.ceil(a / xs - 1e-9) * xs; v <= b + 1e-9; v += xs) ctx.fillText(fmt(Math.abs(v) < 1e-9 ? 0 : v), X(v), y1 + 14);
  ctx.fillStyle = INK;
  ctx.font = FONT(10, 600);
  ctx.fillText(lt(along), (x0 + x1) / 2, h - 8);
  ctx.save();
  ctx.translate(11, (y0 + y1) / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText(up, 0, 0);
  ctx.restore();
  ctx.textAlign = 'left';
  return { X, Y, x0, x1, y0, y1 };
}

function line(ctx: Ctx, pts: Pt[], colour: string, width = 2, dash: number[] = []): void {
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.setLineDash(dash);
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
  ctx.setLineDash([]);
}

function legend(ctx: Ctx, x: number, items: [LText, string][]): void {
  ctx.font = FONT(10, 600);
  ctx.textAlign = 'left';
  for (const [label, colour] of items) {
    ctx.fillStyle = colour;
    ctx.fillRect(x, 30, 10, 4);
    ctx.fillStyle = INK;
    ctx.fillText(lt(label), x + 14, 36);
    x += 24 + ctx.measureText(lt(label)).width;
  }
}

/** The ring the numbers "under the pads" are read at: the middle of the pads' path. */
const PATH = Math.round(((ROTOR.pad.rIn + ROTOR.pad.rOut) / 2 - ROTOR.rIn) / ((ROTOR.rOut - ROTOR.rIn) / 49));
const ALONG = L('радиус, mm', 'radius, mm');

/** Temperatures over the whole ride; the brakings shaded, the speed dashed (its own scale, on the right). */
function overTime(d: DiscHeat, top: number): HeatPlot {
  const nr = d.grid.nr;
  const end = d.t[d.t.length - 1];
  const fast = Math.max(...d.v);
  return {
    label: L('Във времето', 'Over time'),
    moving: true,
    draw(ctx, w, h, _colour, time) {
      const { X, Y, x0, x1, y0, y1 } = axes(ctx, w, h, L('Температура при спиранията', 'Temperature through the brakings'), L('време, s', 'time, s'), '°C', [0, end], [0, top], 40);
      ctx.fillStyle = SHADE;
      for (const [a, b] of d.brakings) ctx.fillRect(X(a), y0, Math.max(1, X(b) - X(a)), y1 - y0);
      const V = (v: number): number => y1 - (v / (fast * 1.15)) * (y1 - y0);
      const every = Math.max(1, Math.floor(d.t.length / 700));
      const curve = (of: (m: number) => number): Pt[] => {
        const pts: Pt[] = [];
        for (let m = 0; m < d.t.length; m++) if (m % every === 0 || m === d.hottest.i || m === d.t.length - 1) pts.push([X(d.t[m]), of(m)]);
        return pts;
      };
      line(ctx, curve((m) => V(d.v[m])), GREY, 1.2, [4, 3]);
      line(ctx, curve((m) => Y(d.mean[m * nr])), COOL);
      line(ctx, curve((m) => Y(d.face[m * nr + PATH])), HOT);
      ctx.fillStyle = DIM;
      ctx.font = FONT(10, 500);
      ctx.fillText(fmt(fast), x1 + 5, V(fast) + 3);
      ctx.fillText('0', x1 + 5, y1 + 3);
      ctx.fillText('km/h', x1 + 5, y0 - 4);
      line(ctx, [[X(time), y0], [X(time), y1]], '#ffffff', 1.4);
      legend(ctx, x0, [[L('под накладките', 'under the pads'), HOT], [L('вътрешен ръб', 'inner edge'), COOL], [L('скорост', 'speed'), GREY]]);
    },
  };
}

/** From the inner edge to the outer one, now. */
function acrossRing(d: DiscHeat, top: number): HeatPlot {
  const { r, nr } = d.grid;
  return {
    label: L('По радиуса', 'Across the ring'),
    moving: true,
    draw(ctx, w, h, _colour, time) {
      const { X, Y, x0, y0, y1 } = axes(ctx, w, h, L('Температура от вътрешния до външния ръб', 'Temperature from the inner to the outer edge'), ALONG, '°C', [ROTOR.rIn, ROTOR.rOut], [0, top]);
      ctx.fillStyle = SHADE;
      ctx.fillRect(X(ROTOR.pad.rIn), y0, X(ROTOR.pad.rOut) - X(ROTOR.pad.rIn), y1 - y0);
      const row = (table: Float32Array): Pt[] => rowAt(d, table, nr, time).map((T, i): Pt => [X(r[i]), Y(T)]);
      line(ctx, row(d.mean), MEAN);
      line(ctx, row(d.face), HOT);
      legend(ctx, x0, [[L('повърхност', 'face'), HOT], [L('средно в дебелината', 'mean over the thickness'), MEAN]]);
    },
  };
}

/** The ring cut open, its thickness drawn four times larger, between the two pads. */
function sectionPlot(d: DiscHeat, range: Pt): HeatPlot {
  const { nr, nz } = d.grid;
  const BIG = 4;
  return {
    label: L('Разрез', 'Section'),
    moving: true,
    draw(ctx, w, h, colour, time) {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = INK;
      ctx.font = FONT(12, 700);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(lt(L('Разрез на пръстена (дебелината е увеличена ×4)', 'The ring cut open (its thickness drawn ×4)')), 12, 18);
      const { rIn, rOut } = ROTOR;
      const k = Math.min((w - 48) / (rOut - rIn), (h - 120) / (2 * DISC_HALF * BIG + 16));
      const x0 = (w - k * (rOut - rIn)) / 2;
      const X = (r: number): number => x0 + (r - rIn) * k;
      const mid = h / 2 + 2;
      const half = DISC_HALF * BIG * k;
      const row = rowAt(d, d.layers, nr * nz, time);
      const power = rowAt(d, d.power, 1, time)[0];
      const [dx, dy] = [((rOut - rIn) / nr) * k, half / nz];
      for (let i = 0; i < nr; i++)
        for (let j = 0; j < nz; j++) {
          ctx.fillStyle = colour((row[i * nz + j] - range[0]) / (range[1] - range[0]));
          for (const y of [mid - (j + 1) * dy, mid + j * dy]) ctx.fillRect(x0 + i * dx, y, dx + 0.6, dy + 0.6);
        }
      // The pads: against the disc while braking, a little off it otherwise.
      const off = power > 0 ? 0 : 5;
      ctx.fillStyle = '#6d747e';
      const [a, b] = [X(ROTOR.pad.rIn), X(ROTOR.pad.rOut)];
      ctx.fillRect(a, mid - half - off - 8 * k * 0.5, b - a, 8 * k * 0.5);
      ctx.fillRect(a, mid + half + off, b - a, 8 * k * 0.5);
      ctx.fillStyle = DIM;
      ctx.font = FONT(10, 600);
      ctx.textAlign = 'center';
      ctx.fillText(lt(L('накладка', 'pad')), (a + b) / 2, mid - half - off - 8 * k * 0.5 - 6);
      ctx.fillText(lt(L('накладка', 'pad')), (a + b) / 2, mid + half + off + 8 * k * 0.5 + 13);
      ctx.font = FONT(10, 500);
      ctx.textAlign = 'left';
      ctx.fillText(lt(L('← към оста', '← towards the axle')), 12, h - 10);
      ctx.textAlign = 'right';
      ctx.fillText(lt(L('външен ръб →', 'outer edge →')), w - 12, h - 10);
      ctx.textAlign = 'left';
    },
  };
}

/** Hoop stress from edge to edge, now, between what the steel can bear at its temperature. */
function hoopPlot(d: DiscHeat): HeatPlot {
  const { r, nr } = d.grid;
  return {
    label: L('Напрежение', 'Stress'),
    moving: true,
    draw(ctx, w, h, _colour, time) {
      const { X, Y, x0 } = axes(ctx, w, h, L('Напрежение по обиколката от нагряването', 'Stress round the ring from the heating'), ALONG, 'σ, MPa', [ROTOR.rIn, ROTOR.rOut], [-600, 600]);
      const T = rowAt(d, d.mean, nr, time);
      for (const s of [1, -1]) line(ctx, T.map((t, i): Pt => [X(r[i]), Y(s * yieldAt(t))]), GREY, 1.4, [4, 3]);
      const { hoop } = ringStress(r, T, d.ride.air);
      line(ctx, hoop.map((v, i): Pt => [X(r[i]), Y(Math.max(-600, Math.min(600, v)))]), HOT);
      legend(ctx, x0, [[L('опън + / натиск −', 'tension + / compression −'), HOT], [L('граница на провлачване', 'yield strength'), GREY]]);
    },
  };
}

// ------------------------------------------------------------------ the hardest moment

/** The moment (index) and ring where the ring, taken without its holes, comes closest to yielding, and the stress there. */
export function worstPlain(d: DiscHeat): { i: number; ring: number; stress: number; limit: number } {
  const { r, nr } = d.grid;
  const worst = { i: 0, ring: 0, stress: 0, limit: yieldAt(d.ride.air) };
  for (let m = 1; m < d.t.length; m++) {
    const T = d.mean.subarray(m * nr, (m + 1) * nr);
    const { hoop, radial } = ringStress(r, T, d.ride.air);
    for (let i = 0; i < nr; i++) {
      // At the face the metal is hotter still than in the middle of the thickness, and is held back by it.
      const extra = (STEEL.E * STEEL.alpha * (d.face[m * nr + i] - T[i])) / (1 - STEEL.nu);
      const [a, b] = [hoop[i] - extra, radial[i] - extra];
      const s = Math.sqrt(a * a - a * b + b * b);
      const limit = yieldAt(d.face[m * nr + i]);
      if (s / limit > worst.stress / worst.limit) Object.assign(worst, { i: m, ring: i, stress: s, limit });
    }
  }
  return worst;
}

// ------------------------------------------------------------------ the section

const FIELDS: HeatField[] = [
  {
    partId: 'wheelF',
    place: (p: Vec3) => {
      const r = Math.hypot(p[0], p[1]) / S;
      if (Math.abs(Math.abs(p[2] / S) - DISC_Z) > DISC_HALF + 0.6 || r < ROTOR.rIn - 0.5 || r > ROTOR.rOut + 1) return null;
      return [Math.min(1, Math.max(0, (r - ROTOR.rIn) / (ROTOR.rOut - ROTOR.rIn))), 0.5];
    },
  },
];

/** Seconds the bike needs from one speed to another with the engine at its best all the time (∞: it cannot). */
export function timeToRegain(from: number, to: number): number {
  let t = 0;
  for (let v = from + 0.5; v < to; v++) {
    const spare = PEAK.p * ETA - powerNeeded(v);
    if (spare <= 0) return Infinity;
    // (From low speeds the grip, not the power, sets the pace: no more than 1 g.)
    t += Math.max((MASS * (v / 3.6)) / spare, 1 / 9.81) / 3.6;
  }
  return t;
}

const kJ = (J: number): string => `${fmt(J / 1000)} kJ`;
const C = (T: number): string => `${fmt(T)} °C`;

export function discRun(ride: Ride): HeatRun & { heat: DiscHeat } {
  const d = solveDisc(ride);
  const { nr, r } = d.grid;
  const end = d.t.length - 1;
  const step = d.hottest.T > 500 ? 100 : 50;
  const range: Pt = [Math.floor(ride.air / 10) * 10, Math.ceil(d.hottest.T / step) * step];
  let sector: ReturnType<typeof heatedSector> | null = null;
  const heated = (): ReturnType<typeof heatedSector> => {
    if (sector) return sector;
    const m = worstAtHoles(d);
    return (sector = heatedSector(r, d.mean.subarray(m * nr, (m + 1) * nr), ride.air));
  };

  const warnings: LabWarning[] = [];
  if (d.hottest.T > PAD_LIMIT)
    warnings.push({ level: 'warn', text: L(`Над ${PAD_LIMIT} °C накладките губят триене и дискът омеква. На писта тогава се слагат по-дебели дискове и въздуховоди.`, `Above ${PAD_LIMIT} °C the pads lose their grip and the disc softens. On a track that calls for thicker discs and air ducts.`) });
  const needs = timeToRegain(ride.to, ride.from);
  if (ride.stops > 1 && needs > ride.gap)
    warnings.push({
      level: 'warn',
      text: Number.isFinite(needs)
        ? L(`Моторът не може да стигне отново ${ride.from} km/h за ${ride.gap} s: трябват му поне ${Math.ceil(needs)} s. Дискът се нагрява повече, отколкото е възможно.`, `The bike cannot be back at ${ride.from} km/h in ${ride.gap} s: it needs at least ${Math.ceil(needs)} s. The disc heats up more than is possible.`)
        : L(`Моторът няма мощност за ${ride.from} km/h.`, `The bike has not the power for ${ride.from} km/h.`),
    });

  const hot = rowAt(d, d.mean, nr, d.t[d.hottest.i]);
  const once = d.into[d.t.findIndex((t) => t >= d.brakings[0][1] - 1e-9)];
  const values: LabValue[] = [
    { label: L('Най-горещо', 'Hottest'), value: `${C(d.hottest.T)}, ${fmt(d.t[d.hottest.i], 1)} s` },
    { label: L('Топлина в един диск за едно спиране', 'Heat into one disc in one stop'), value: kJ(once) },
    { label: L('Същата топлина, разнесена по целия пръстен', 'The same heat spread over the whole ring'), value: `+${fmt(once / (M_DISC * STEEL.cp))} °C` },
    { label: L('Кратък скок под самите накладки', 'Short jump right under the pads'), value: `+${fmt(flash(ride.from / 3.6, ride.g))} °C` },
    { label: L('Дискът нараства в диаметър с', 'The disc grows in diameter by'), value: `${fmt(2 * ringStress(r, hot, ride.air).growth, 2)} mm` },
    { label: L('Отдадена на въздуха топлина до края', 'Heat given to the air by the end'), value: `${kJ(d.out[end])} (${fmt((100 * d.out[end]) / d.into[end])} %)` },
    { label: L('Маса на пръстена', 'Mass of the ring'), value: `${fmt(M_DISC, 2)} kg` },
    { label: L('Стомана', 'Steel'), value: `k = ${STEEL.k} W/(m·K), c = ${STEEL.cp} J/(kg·K), α = ${nb(STEEL.alpha * 1e6, 1)}·10⁻⁶ 1/K` },
  ];

  // (The forces on the cuts are drawn at every node: left out, the picture is about the holes.)
  const around = contourPlot(L('Около дупките', 'Round the holes'), () => ({ sol: heated().sol, scale: 1, arrows: [], title: L('Най-тежкият момент, FEM: σ по фон Мизес', 'The hardest moment, FEM: von Mises σ') }));

  return {
    heat: d,
    duration: d.t[end],
    start: d.t[d.hottest.i],
    range,
    fields: FIELDS,
    map: { w: nr, h: 1 },
    temperatures: (time, out) => out.set(rowAt(d, d.face, nr, time)),
    now(time) {
      const v = rowAt(d, d.v, 1, time)[0];
      const P = rowAt(d, d.power, 1, time)[0];
      return [
        { label: L('Под накладките', 'Under the pads'), value: C(rowAt(d, d.face, nr, time)[PATH]) },
        { label: L('Вътрешен ръб', 'Inner edge'), value: C(rowAt(d, d.mean, nr, time)[0]) },
        { label: L('Скорост', 'Speed'), value: `${fmt(v)} km/h` },
        { label: L('Топлина в диска', 'Heat into the disc'), value: `${fmt(P / 1000)} kW` },
      ];
    },
    values,
    warnings,
    plots: [overTime(d, range[1]), acrossRing(d, range[1]), sectionPlot(d, range), hoopPlot(d), { ...around, moving: false }],
    checks(): StrengthCheck[] {
      const plain = worstPlain(d);
      const { sol, T } = heated();
      const cold = yieldAt(ride.air);
      const { tri } = sol.mesh;
      let hole = { s: 0, limit: 2 * cold };
      sol.fem.vm.forEach((s, e) => {
        if (!sol.far[e]) return;
        const limit = cold + yieldAt((T[tri[3 * e]] + T[tri[3 * e + 1]] + T[tri[3 * e + 2]]) / 3);
        if (s / limit > hole.s / hole.limit) hole = { s, limit };
      });
      return [
        {
          label: L('Температура на триене', 'Friction temperature'),
          formula: `T_max ≤ ${PAD_LIMIT} °C`,
          stress: d.hottest.T,
          limit: PAD_LIMIT,
          unit: '°C',
          safety: PAD_LIMIT / d.hottest.T,
          required: 1,
          note: L('Докъде държат триенето си синтерованите накладки (прието).', 'As far as sintered pads keep their grip (assumed).'),
        },
        {
          label: L('Остава ли пръстенът равен', 'Does the ring stay flat'),
          formula: 'σ_vM ≤ Rp0,2(T)',
          stress: plain.stress,
          limit: plain.limit,
          unit: 'MPa',
          safety: plain.limit / plain.stress,
          required: 1,
          note: L(`Горещият път на накладките иска да се разшири, а студените ръбове не му дават. Най-тежко е на радиус ${fmt(r[plain.ring])} mm, ${fmt(d.t[plain.i], 1)} s.`, `The hot path of the pads wants to grow and the cold edges hold it back. Hardest at the radius ${fmt(r[plain.ring])} mm, ${fmt(d.t[plain.i], 1)} s.`),
        },
        {
          label: L('Ръб на дупките', 'Edge of the holes'),
          formula: 'σ_vM ≤ Rp0,2 + Rp0,2(T)',
          stress: hole.s,
          limit: hole.limit,
          unit: 'MPa',
          safety: hole.limit / hole.s,
          required: 1,
          note: L('До дупка напрежението е до три пъти по-голямо. Над тази граница металът тече при всяко спиране и между дупките тръгват пукнатини.', 'Beside a hole the stress is up to three times higher. Above this limit the metal yields at every stop and cracks start between the holes.'),
        },
      ];
    },
  };
}

export function createHeat(): HeatDef {
  return {
    title: L('Топлина – преден спирачен диск', 'Heat – front brake disc'),
    intro: L(
      'При спиране движението на мотора става топлина, почти цялата в двата предни диска. Пуснете времето и вижте как дискът се нагрява под накладките и изстива след това.',
      'Braking turns the motion of the bike into heat, nearly all of it in the two front discs. Let the time run and watch the disc warm up under the pads and cool down again.',
    ),
    note: L(
      'Дискът се върти бързо, затова е еднакво топъл по обиколката: смята се разрез на пръстена, 49 × 5 клетки на половината дебелина, стъпка по стъпка във времето. Въздухът охлажда според скоростта (формула на Лимперт), дискът и излъчва. Свойствата на стоманата и накладките са приети и не се менят с температурата, затова над 600 °C истинските стойности са малко по-ниски. Топлината към алуминиевия носач не е включена.',
      'The disc turns fast, so it is equally warm all the way round: a section of the ring is worked out, 49 × 5 cells over half its thickness, step by step in time. The air cools it according to the speed (Limpert’s formula) and the disc radiates. The properties of the steel and the pads are assumed and do not change with the temperature, so above 600 °C the true values are a little lower. The heat into the aluminium carrier is left out.',
    ),
    params: [
      { id: 'from', label: L('Спира от', 'Brakes from'), kind: 'range', min: 100, max: 300, step: 10, default: 250, format: (v) => `${v} km/h` },
      { id: 'to', label: L('До', 'Down to'), kind: 'range', min: 0, max: 200, step: 10, default: 80, format: (v) => `${v} km/h` },
      { id: 'g', label: L('Спирачно забавяне', 'Braking deceleration'), kind: 'range', min: 0.4, max: 1.1, step: 0.05, default: 1, format: (v) => `${nb(v, 2)} g` },
      { id: 'stops', label: L('Брой спирания едно след друго', 'Brakings one after another'), kind: 'range', min: 1, max: 10, step: 1, default: 1, format: (v) => String(v) },
      { id: 'gap', label: L('Време между спиранията', 'Time between them'), kind: 'range', min: 5, max: 60, step: 5, default: 20, format: (v) => `${v} s`, hint: L('През него моторът пак набира скорост, а дисковете изстиват.', 'Meanwhile the bike picks up speed again and the discs cool.') },
      { id: 'air', label: L('Въздух', 'Air'), kind: 'range', min: 0, max: 40, step: 5, default: 25, format: (v) => `${v} °C` },
    ],
    dir: [0.6, 0.25, -1],
    prepare: prepareSector,
    run(v) {
      const to = Math.min(v.to, v.from - 20);
      const r = discRun({ from: v.from, to, g: v.g, stops: v.stops, gap: v.gap, air: v.air });
      if (to < v.to) r.warnings.unshift({ level: 'info', text: L(`Спира се поне с 20 km/h: сметнато е до ${to} km/h.`, `A braking takes off at least 20 km/h: worked out down to ${to} km/h.`) });
      return r;
    },
  };
}
