/**
 * CFD: the air round the bike and its rider. The flow was calculated once (scripts/bake-flow.mjs, a lattice Boltzmann
 * calculation on a graphics card) and is shipped as ratios: u/V and c_p hardly change with the speed for a shape like
 * this, so the forces, the pressures and the speeds of every V come from it by ½ρV².
 */
import type { FlowDef, FlowLegend, FlowOverlay3D, StressPlot } from '../../core/types';
import { fmt, lt } from '../../i18n';
import { FlowOverlay, type FlowLook, type FlowScale } from '../../three/flowOverlay';
import { CP_RANGE, SPEED_RANGE, fromByte, readFlow, type FlowData } from '../../three/flowPack';
import { S } from './params';
import { ETA, PEAK, RHO, V_REV } from './physics';

const L = (bg: string, en: string) => ({ bg, en });
export const FLOW_URL = `${import.meta.env.BASE_URL}models/superbike.flow?v=${__MODELS_VERSION__}`;

/** Dynamic pressure ½ρV² (Pa) at V km/h. */
export const dynamic = (v: number): number => 0.5 * RHO * (v / 3.6) ** 2;
/** Drag (N) and the power it takes (W) for the drag area c·A (m²). */
export const dragAt = (cda: number, v: number): number => dynamic(v) * cda;
export const powerAt = (cda: number, v: number): number => (dragAt(cda, v) * v) / 3.6;

/** The fixed scales: what the last colour means at every speed. */
const FULL = { pressure: 1800, speed: 320 };
/** The scales that follow the speed: c_p and u/V. */
const OWN = { pressure: 1, speed: 1.4 };
/** The film: this many times slower than the wind. */
const SLOWED = 40;

const VIEWS: Record<string, FlowLook> = {
  surface: { body: 'pressure', slice: null, lines: true, wake: false },
  speed: { body: 'plain', slice: 'speed', lines: false, wake: false },
  pressure: { body: 'plain', slice: 'pressure', lines: false, wake: false },
  wake: { body: 'plain', slice: null, lines: false, wake: true },
};

/** Parts of the engine that nobody sees from outside: not drawn, the picture is quicker. */
const INSIDE = ['crankshaft', 'generator', 'pistons', 'valvetrain', 'idler', 'clutch', 'starter', 'mainshaft', 'countershaft', 'shifter'];

let data: FlowData | null = null;
let coming: Promise<void> | null = null;
/** For the tests and the tools: the flow read elsewhere. */
export const useFlow = (d: FlowData | null): void => void (data = d);

const scaleAt = (v: number, fixed: boolean): FlowScale => {
  const cp = fixed ? FULL.pressure / dynamic(v) : OWN.pressure;
  return { cp: [-cp, cp], speed: [0, fixed ? FULL.speed / v : OWN.speed] };
};

function legends(view: string, v: number, fixed: boolean, lines: boolean): FlowLegend[] {
  const look = VIEWS[view];
  const out: FlowLegend[] = [];
  const s = scaleAt(v, fixed);
  const p = s.cp[1] * dynamic(v);
  const pa = (x: number): string => `${x > 0 ? '+' : ''}${fmt(Math.round(x / 10) * 10)}`;
  if (look.body === 'pressure' || look.slice === 'pressure')
    out.push({ title: L('Налягане спрямо околния въздух, Pa', 'Pressure against the air around, Pa'), labels: [pa(-p), pa(-p / 2), '0', pa(p / 2), pa(p)] });
  if (look.slice === 'speed' || look.wake || lines) {
    const top = s.speed[1] * v;
    out.push({ title: L('Скорост на въздуха спрямо мотора, km/h', 'Speed of the air past the bike, km/h'), labels: [0, 0.25, 0.5, 0.75, 1].map((k) => fmt(k * top)) });
  }
  return out;
}

/** The fastest air in the slice (all but the last half percent), as u/V. */
function fastest(d: FlowData): number {
  const count = new Uint32Array(256);
  let all = 0;
  for (let i = 0; i < d.plane.length; i += 4)
    if (d.plane[i + 2] === 255) {
      count[d.plane[i]]++;
      all++;
    }
  let b = 255;
  for (let left = 0.005 * all; b > 0 && (left -= count[b]) > 0; b--);
  return fromByte(b, SPEED_RANGE);
}

/** c_p on the upper outline of the bike and the rider in the slice: [x (mm), c_p], from the nose back. */
export function outline(d: FlowData): [number, number][] {
  const [w, h] = d.slice.n;
  const out: [number, number][] = [];
  for (let i = 0; i < w; i++) {
    let j = h - 1;
    while (j >= 0 && d.plane[4 * (i + w * j) + 2] === 255) j--;
    if (j < 0) continue;
    out.push([d.slice.from[0] + i * d.slice.step[0], fromByte(d.plane[4 * (i + w * Math.min(h - 1, j + 2)) + 1], CP_RANGE)]);
  }
  return out;
}

// ------------------------------------------------------------------ plots

const INK = '#e8edf4';
const DIM = '#93a0b0';
const BLUE = '#3d8bff';
const RED = '#ff6b57';
const FONT = (px: number, w = 500): string => `${w} ${px}px system-ui, sans-serif`;

interface Axes {
  X(v: number): number;
  Y(v: number): number;
}
function axes(ctx: CanvasRenderingContext2D, box: [number, number, number, number], x: [number, number, number], y: [number, number, number], xLabel: string, left: boolean, colour: string, grid = true): Axes {
  const [x0, y0, x1, y1] = box;
  const X = (v: number): number => x0 + ((v - x[0]) / (x[1] - x[0])) * (x1 - x0);
  const Y = (v: number): number => y1 - ((v - y[0]) / (y[1] - y[0])) * (y1 - y0);
  ctx.lineWidth = 1;
  ctx.font = FONT(10);
  ctx.textBaseline = 'middle';
  for (let v = y[0]; v <= y[1] + 1e-9; v += y[2]) {
    if (grid) {
      ctx.strokeStyle = 'rgba(232,237,244,0.12)';
      ctx.beginPath();
      ctx.moveTo(x0, Y(v));
      ctx.lineTo(x1, Y(v));
      ctx.stroke();
    }
    ctx.fillStyle = colour;
    ctx.textAlign = left ? 'right' : 'left';
    ctx.fillText(fmt(v), left ? x0 - 5 : x1 + 5, Y(v));
  }
  ctx.textBaseline = 'alphabetic';
  if (grid) {
    ctx.textAlign = 'center';
    ctx.fillStyle = DIM;
    for (let v = x[0]; v <= x[1] + 1e-9; v += x[2]) ctx.fillText(fmt(v), X(v), y1 + 14);
    ctx.fillStyle = INK;
    ctx.font = FONT(10, 600);
    ctx.fillText(xLabel, (x0 + x1) / 2, y1 + 30);
  }
  return { X, Y };
}
const curve = (ctx: CanvasRenderingContext2D, a: Axes, pts: [number, number][], colour: string): void => {
  ctx.strokeStyle = colour;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(a.X(x), a.Y(y)) : ctx.moveTo(a.X(x), a.Y(y))));
  ctx.stroke();
};
/** A step of 1, 2 or 5 · 10ⁿ that gives about `n` divisions. */
function step(size: number, n: number): number {
  const raw = size / n;
  const p = 10 ** Math.floor(Math.log10(raw));
  return p * ([1, 2, 5, 10].find((k) => k * p >= raw * 0.999) ?? 10);
}

function dragPlot(cda: number, v: number): StressPlot {
  return {
    label: L('Сила и мощност', 'Force and power'),
    draw(ctx, w, h) {
      ctx.clearRect(0, 0, w, h);
      const top = 300;
      const box: [number, number, number, number] = [44, 40, w - 40, h - 42];
      const speeds = Array.from({ length: 61 }, (_, i) => (i / 60) * top);
      const nMax = dragAt(cda, top);
      const kMax = powerAt(cda, top) / 1000;
      const nStep = step(nMax, 4);
      const kStep = step(kMax, 4);
      const rows = Math.ceil(Math.max(nMax / nStep, kMax / kStep) - 1e-9);
      const a = axes(ctx, box, [0, top, 50], [0, rows * nStep, nStep], lt(L('скорост, km/h', 'speed, km/h')), true, BLUE);
      const b = axes(ctx, box, [0, top, 50], [0, rows * kStep, kStep], '', false, RED, false);
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = 'rgba(232,237,244,0.5)';
      ctx.beginPath();
      ctx.moveTo(a.X(v), box[1]);
      ctx.lineTo(a.X(v), box[3]);
      ctx.stroke();
      ctx.setLineDash([]);
      curve(ctx, a, speeds.map((s) => [s, dragAt(cda, s)]), BLUE);
      curve(ctx, b, speeds.map((s) => [s, powerAt(cda, s) / 1000]), RED);
      for (const [ax, y, c] of [[a, dragAt(cda, v), BLUE], [b, powerAt(cda, v) / 1000, RED]] as const) {
        ctx.fillStyle = c;
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(ax.X(v), ax.Y(y), 5, 0, 7);
        ctx.fill();
        ctx.stroke();
      }
      ctx.font = FONT(12, 700);
      ctx.textAlign = 'left';
      ctx.fillStyle = BLUE;
      ctx.fillText(lt(L('съпротивление, N', 'drag, N')), 10, 20);
      ctx.textAlign = 'right';
      ctx.fillStyle = RED;
      ctx.fillText(lt(L('мощност, kW', 'power, kW')), w - 10, 20);
    },
  };
}

function outlinePlot(d: FlowData, v: number): StressPlot {
  return {
    label: L('Налягане отпред назад', 'Pressure from front to back'),
    draw(ctx, w, h, colour) {
      ctx.clearRect(0, 0, w, h);
      const q = dynamic(v);
      const pts = outline(d).map(([x, c]): [number, number] => [(1770 - x) / 1000, c * q]);
      const lo = Math.min(0, ...pts.map((p) => p[1]));
      const hi = Math.max(0, ...pts.map((p) => p[1]));
      const st = step(hi - lo, 4);
      const box: [number, number, number, number] = [52, 40, w - 14, h - 42];
      const y: [number, number, number] = [Math.floor(lo / st) * st, Math.ceil(hi / st) * st, st];
      const end = Math.ceil(10 * Math.max(...pts.map((p) => p[0]))) / 10;
      const a = axes(ctx, box, [0, end, 0.5], y, lt(L('разстояние от носа назад, m', 'distance back from the nose, m')), true, DIM);
      ctx.lineWidth = 2.6;
      const lim = 1;
      for (let i = 1; i < pts.length; i++) {
        ctx.strokeStyle = colour((pts[i][1] / q + lim) / (2 * lim));
        ctx.beginPath();
        ctx.moveTo(a.X(pts[i - 1][0]), a.Y(pts[i - 1][1]));
        ctx.lineTo(a.X(pts[i][0]), a.Y(pts[i][1]));
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(232,237,244,0.6)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(box[0], a.Y(0));
      ctx.lineTo(box[2], a.Y(0));
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.font = FONT(12, 700);
      ctx.textAlign = 'left';
      ctx.fillText(lt(L('Налягане по горния контур, Pa', 'Pressure along the upper outline, Pa')), 10, 20);
    },
  };
}

// ------------------------------------------------------------------ the section

export function createFlow(): FlowDef {
  return {
    title: L('Въздух около мотора – CFD', 'Air round the bike – CFD'),
    intro: L(
      'Изчислен въздушен поток около мотора с приведен състезател. Плъзнете скоростта: налягането расте с квадрата ѝ, а мощността, която въздухът отнема – с куба.',
      'The calculated flow of air round the bike with a rider tucked in. Move the speed: the pressure grows with its square, and the power the air takes with its cube.',
    ),
    note: () => {
      const d = data;
      if (!d) return L('', '');
      const [c, n, cells] = [fmt(d.cell), fmt(d.steps), fmt(d.cells, 1)];
      return L(
        `Как е смятано: метод на Болцман върху решетка (LBM) с модел за турбулентността, ${cells} млн. кубчета по ${c} mm, ${n} стъпки; пътят се движи, колелата се въртят. Сметнато е веднъж и се мащабира по скоростта: за такова тяло картината почти не зависи от нея. Опростено: радиаторът е плътен, състезателят е манекен, а детайли под ${c} mm се губят. Числата са ориентировъчни, не са от аеродинамичен тунел.`,
        `How it was calculated: the lattice Boltzmann method (LBM) with a turbulence model, ${cells} million cubes of ${c} mm, ${n} steps; the road moves and the wheels turn. It was calculated once and is scaled with the speed: for a body like this the picture hardly depends on it. Simplified: the radiator is solid, the rider is a mannequin, and details below ${c} mm are lost. The numbers are a guide, not wind tunnel results.`,
      );
    },
    speed: { id: 'v', label: L('Скорост', 'Speed'), kind: 'range', min: 50, max: 300, step: 5, default: 200, format: (v) => `${fmt(v)} km/h` },
    views: [
      {
        id: 'surface',
        label: L('Налягане по мотора', 'Pressure on the bike'),
        hint: L('Червено: въздухът спира и натиска (нос, гума, каска). Синьо: ускорява се и засмуква.', 'Red: the air stops and pushes (nose, tyre, helmet). Blue: it speeds up and sucks.'),
        camera: { dir: [0.8, 0.38, 1], target: [560 * S, 640 * S, 0], radius: 1020 * S },
      },
      {
        id: 'speed',
        label: L('Скорост – срез', 'Speed – slice'),
        hint: L('Срез по средата. Зад мотора въздухът е бавен – тук е следата, която го дърпа назад.', 'A slice along the middle. Behind the bike the air is slow – the wake, which pulls it back.'),
        camera: { dir: [0.16, 0.12, 1], target: [350 * S, 760 * S, 0], radius: 1180 * S },
      },
      {
        id: 'pressure',
        label: L('Налягане – срез', 'Pressure – slice'),
        hint: L('Високо налягане пред носа и предното колело, ниско над каската и зад мотора.', 'High pressure ahead of the nose and the front wheel, low over the helmet and behind the bike.'),
        camera: { dir: [0.16, 0.12, 1], target: [350 * S, 760 * S, 0], radius: 1180 * S },
      },
      {
        id: 'wake',
        label: L('Следа зад мотора', 'Wake'),
        hint: L('Обемът, в който въздухът е загубил повече от половината си енергия. Колкото е по-малък, толкова по-малко е съпротивлението.', 'The volume where the air has lost more than half of its energy. The smaller it is, the lower the drag.'),
        camera: { dir: [-0.55, 0.42, 1], target: [150 * S, 640 * S, 0], radius: 1250 * S },
      },
    ],
    lines: (view) => VIEWS[view].lines,
    file: FLOW_URL,
    load: () =>
      (coming ??= (async () => {
        if (data) return;
        const res = await fetch(FLOW_URL);
        if (!res.ok) throw new Error(`${FLOW_URL}: ${res.status}`);
        data = await readFlow(await res.arrayBuffer());
      })().catch((e: unknown) => {
        coming = null; // (the next opening tries again)
        throw e;
      })),
    evaluate({ speed: v, view, fixed, lines }) {
      const d = data!;
      const drag = dragAt(d.cda, v);
      const power = powerAt(d.cda, v);
      const top = PEAK.p * ETA;
      return {
        legends: legends(view, v, fixed, lines),
        values: [
          { label: L('Съпротивление на въздуха', 'Air drag'), value: `${fmt(drag)} N` },
          { label: L('Мощност само за въздуха', 'Power for the air alone'), value: `${fmt(power / 1000, 1)} kW (${fmt(power / 735.5)} ${lt(L('к.с.', 'hp'))})` },
          { label: L('Дял от мощността на колелото', 'Share of the power at the wheel'), value: `${fmt((100 * power) / top)} %` },
          { label: L('Налягане, където въздухът спира', 'Pressure where the air stops'), value: `${fmt(dynamic(v))} Pa` },
          { label: L('Най-бърз въздух в среза', 'Fastest air in the slice'), value: `${fmt(fastest(d) * v)} km/h` },
          { label: L('Челна площ A', 'Frontal area A'), value: `${fmt(d.area, 2)} m²` },
          { label: L('Коефициент c', 'Coefficient c'), value: fmt(d.cda / d.area, 2) },
          { label: L('c·A', 'c·A'), value: `${fmt(d.cda, 2)} m²` },
        ],
        warnings: v > V_REV ? [{ level: 'info', text: L(`Моторът стига около ${fmt(V_REV)} km/h – тук скоростта е по-висока.`, `The bike reaches about ${fmt(V_REV)} km/h – the speed here is higher.`) }] : [],
        plots: [dragPlot(d.cda, v), outlinePlot(d, v)],
      };
    },
    createOverlay(): FlowOverlay3D {
      const o = new FlowOverlay(data!, S);
      let speed = 200;
      return {
        object: o.object,
        skin: o.skin,
        hidden: INSIDE,
        set({ speed: v, view, fixed, lines }) {
          speed = v;
          o.setLook({ ...VIEWS[view], lines });
          o.setScale(scaleAt(v, fixed));
        },
        place: (p) => o.place(p),
        update: (dt) => o.advance((dt * speed * 1000) / 3.6 / SLOWED),
        dispose: () => o.dispose(),
      };
    },
    slowed: SLOWED,
  };
}
