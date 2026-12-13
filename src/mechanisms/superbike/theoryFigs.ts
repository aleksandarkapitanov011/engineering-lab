/**
 * Animated figures of the superbike notebook, drawn as SVG in the notebook inks (no 3D: the page opens at once
 * and does not load the bike model). Every number comes from the model (params.ts, engine.ts, gearbox.ts) or
 * from physics.ts.
 */
import type { IllustrationHandle, LText } from '../../core/types';
import { fmt, lt } from '../../i18n';
import { animated, arcPath, arrowDefs, label, makeRoot, svg } from '../../ui/illus';
import { CRANK_R, CYLS, ROD } from './engine';
import { GEARS, Z_IDLER } from './gearbox';
import { F_ROLL, I_TOTAL, PRIMARY, RAKE_DEG, SIXTH, TRAIL, WHEELBASE, Z_F, Z_R } from './params';
import {
  B_CG,
  BORE,
  CDA,
  G,
  RHO,
  H_CG,
  MASS,
  N_RED,
  PEAK,
  STOPPIE_G,
  V_REV,
  WHEELIE_F,
  powerAtWheel,
  powerNeeded,
  speedKmh,
  totalRatio,
  tractive,
  wheelLoads,
} from './physics';

const INK = 'var(--nb-ink)';
const RED = 'var(--nb-red)';
const PENCIL = 'var(--nb-pencil)';
const BLUE = '#3c78c8';
const ORANGE = '#e0782f';
const deg = Math.PI / 180;

const L = (bg: string, en: string): LText => ({ bg: bg.replace(/(\d)\.(\d)/g, '$1,$2'), en });
/** Text in the current language. */
const T = (bg: string, en: string): string => lt(L(bg, en));

type Attrs = Record<string, string | number>;
const line = (p: Element, x1: number, y1: number, x2: number, y2: number, a: Attrs = {}): SVGLineElement =>
  svg('line', { x1, y1, x2, y2, stroke: INK, 'stroke-width': 1.6, 'stroke-linecap': 'round', ...a }, p);
const setLine = (el: SVGLineElement, x1: number, y1: number, x2: number, y2: number): void => {
  el.setAttribute('x1', x1.toFixed(1));
  el.setAttribute('y1', y1.toFixed(1));
  el.setAttribute('x2', x2.toFixed(1));
  el.setAttribute('y2', y2.toFixed(1));
};
const text = (p: Element, x: number, y: number, t: string, o: Parameters<typeof label>[4] = {}): SVGTextElement =>
  label(p, x, y, t, { color: INK, size: 13, weight: 700, ...o });

/** Toothed outline (gear or sprocket) centred on the origin: z teeth on the radius r. */
function toothPath(r: number, z: number, h = Math.min(3, r * 0.14)): string {
  const pts: string[] = [];
  for (let i = 0; i < z; i++) {
    for (const [f, rr] of [
      [0, r - h / 2],
      [0.2, r + h / 2],
      [0.5, r + h / 2],
      [0.7, r - h / 2],
    ] as [number, number][]) {
      const a = ((i + f) / z) * 2 * Math.PI;
      pts.push(`${(rr * Math.cos(a)).toFixed(2)},${(rr * Math.sin(a)).toFixed(2)}`);
    }
  }
  return `M${pts.join('L')}Z`;
}

/** A turning wheel at (x, y): toothed rim, hub and one marked spoke, so its rotation can be followed. */
function wheel(p: Element, x: number, y: number, r: number, z: number, color: string, dashed = false): SVGGElement {
  const outer = svg('g', { transform: `translate(${x} ${y})` }, p);
  const g = svg('g', {}, outer);
  svg('path', { d: toothPath(r, z), fill: dashed ? 'none' : `${color}22`, stroke: color, 'stroke-width': 1.4, 'stroke-dasharray': dashed ? '4 3' : 'none' }, g);
  svg('circle', { r: Math.max(2.5, r * 0.18), fill: 'none', stroke: color, 'stroke-width': 1.4 }, g);
  line(g, 0, 0, r * 0.8, 0, { stroke: color, 'stroke-width': 2.4 });
  return g;
}
const rot = (g: SVGGElement, a: number): void => g.setAttribute('transform', `rotate(${(a / deg).toFixed(2)})`);

// ------------------------------------------------------------------ Fig. 1 – the drive from the crank to the wheel

/** Centre at distance d from (x, y) in the screen direction a (degrees, y down). */
const at = (x: number, y: number, d: number, a: number): [number, number] => [x + d * Math.cos(a * deg), y + d * Math.sin(a * deg)];

export function driveFig(host: HTMLElement): IllustrationHandle {
  const root = makeRoot(host);
  const k = 0.6; // px per tooth on the engine gears (radius = k·z)
  const rc = k * PRIMARY.z1;
  const ri = k * Z_IDLER;
  const rk = k * PRIMARY.z2;
  const rm = k * SIXTH.z1;
  const rs = k * SIXTH.z2;
  const rf = 11;
  const rr = (rf * Z_R) / Z_F;
  const C: [number, number] = [352, 74];
  const I = at(C[0], C[1], rc + ri, 160);
  const M = at(I[0], I[1], ri + rk, 180);
  const CS = at(M[0], M[1], rm + rs, 125);
  const W: [number, number] = [86, 196];
  const RT = 66;

  // Rear wheel: tyre, rim and spokes, then the chain on its sprocket.
  const wheelG = svg('g', { transform: `translate(${W[0]} ${W[1]})` }, root);
  svg('circle', { cx: W[0], cy: W[1], r: RT, fill: 'none', stroke: INK, 'stroke-width': 7, opacity: 0.85 }, root);
  svg('circle', { cx: W[0], cy: W[1], r: RT - 9, fill: 'none', stroke: PENCIL, 'stroke-width': 1.2 }, root);
  const spokes = svg('g', {}, wheelG);
  for (let i = 0; i < 3; i++) {
    const a = (i * 120 + 20) * deg;
    line(spokes, 0, 0, (RT - 9) * Math.cos(a), (RT - 9) * Math.sin(a), { stroke: PENCIL, 'stroke-width': 4, opacity: 0.55 });
  }
  const sprR = wheel(root, W[0], W[1], rr, Z_R, ORANGE);
  const sprF = wheel(root, CS[0], CS[1], rf, Z_F, ORANGE);

  // Chain: the two outer tangents between the sprockets, with links running along them.
  const dx = CS[0] - W[0];
  const dy = CS[1] - W[1];
  const d = Math.hypot(dx, dy);
  const th = Math.atan2(dy, dx);
  const al = Math.acos((rr - rf) / d);
  const runs = [-1, 1].map((s) => {
    const a = th + s * al;
    return { a: [W[0] + rr * Math.cos(a), W[1] + rr * Math.sin(a)], b: [CS[0] + rf * Math.cos(a), CS[1] + rf * Math.sin(a)] };
  });
  for (const r of runs) line(root, r.a[0], r.a[1], r.b[0], r.b[1], { stroke: ORANGE, 'stroke-width': 2.2 });
  const links = svg('g', {}, root);
  const PITCH = 8;
  const dots = runs.map((r) => {
    const len = Math.hypot(r.b[0] - r.a[0], r.b[1] - r.a[1]);
    return { r, len, els: Array.from({ length: Math.ceil(len / PITCH) + 1 }, () => svg('circle', { r: 1.8, fill: ORANGE }, links)) };
  });

  // Engine gears: crank, idler, clutch with the 6th-gear pair on the input and output shafts.
  const crank = wheel(root, C[0], C[1], rc, PRIMARY.z1, BLUE);
  const idler = wheel(root, I[0], I[1], ri, Z_IDLER, BLUE);
  const clutch = wheel(root, M[0], M[1], rk, PRIMARY.z2, BLUE);
  const main6 = wheel(root, M[0], M[1], rm, SIXTH.z1, PENCIL, true);
  const cs6 = wheel(root, CS[0], CS[1], rs, SIXTH.z2, PENCIL, true);

  const small = { size: 11, weight: 600, color: PENCIL };
  text(root, C[0], C[1] - rc - 8, T('колянов вал', 'crankshaft'), small);
  text(root, C[0] + 2, C[1] + rc + 15, `z = ${PRIMARY.z1}`, { size: 12, color: BLUE });
  text(root, I[0], I[1] + ri + 15, `${T('междинно', 'idler')} z = ${Z_IDLER}`, { size: 11, color: BLUE });
  text(root, M[0], M[1] - rk - 8, `${T('съединител', 'clutch')} z = ${PRIMARY.z2}`, { size: 11, color: BLUE });
  text(root, CS[0] + 34, CS[1] + 34, `${T('6-та', '6th')}: ${SIXTH.z1}/${SIXTH.z2}`, { size: 11, color: PENCIL, anchor: 'start' });
  text(root, (W[0] + CS[0]) / 2 + 10, Math.min(runs[0].a[1], runs[0].b[1]) - 10, `${T('верига', 'chain')} ${Z_F}/${Z_R}`, { size: 12, color: ORANGE });
  text(root, W[0], W[1] + RT + 18, T('задно колело', 'rear wheel'), small);

  // Readouts at 6000 min⁻¹ in 6th.
  const n = 6000;
  const nMain = n / (PRIMARY.z2 / PRIMARY.z1);
  const nWheel = n / I_TOTAL;
  const vKmh = speedKmh(n, GEARS.length - 1);
  text(root, 392, 270, `${T('двигател', 'engine')} ${fmt(n)} → ${T('съединител', 'clutch')} ${fmt(nMain)} → ${T('колело', 'wheel')} ${fmt(nWheel)} min⁻¹`, { size: 11.5, anchor: 'end' });
  text(root, 392, 290, `${T('в 6-та', 'in 6th')}: v ≈ ${fmt(vKmh)} km/h,  i = ${fmt(I_TOTAL, 2)}`, { size: 13, anchor: 'end', color: RED });

  // Speeds of the figure: the crank half a turn a second, backwards (counter-clockwise on the page).
  const wC = -Math.PI;
  const wI = -wC * (PRIMARY.z1 / Z_IDLER);
  const wM = wC * (PRIMARY.z1 / PRIMARY.z2);
  const wS = -wM * (SIXTH.z1 / SIXTH.z2);
  const wW = wS * (Z_F / Z_R);
  return animated(root, (t) => {
    rot(crank, wC * t);
    rot(idler, wI * t);
    rot(clutch, wM * t);
    rot(main6, wM * t);
    rot(cs6, wS * t);
    rot(sprF, wS * t);
    rot(sprR, wW * t);
    rot(spokes, wW * t);
    // The top run is pulled towards the front sprocket, the bottom run returns.
    const s = (wS * rf * t) % PITCH;
    dots.forEach(({ r, len, els }, j) => {
      const dir = j === 0 ? 1 : -1;
      const ux = (r.b[0] - r.a[0]) / len;
      const uy = (r.b[1] - r.a[1]) / len;
      els.forEach((el, i) => {
        let u = i * PITCH + dir * s;
        u = ((u % (els.length * PITCH)) + els.length * PITCH) % (els.length * PITCH);
        const show = u <= len;
        el.setAttribute('cx', (r.a[0] + ux * u).toFixed(1));
        el.setAttribute('cy', (r.a[1] + uy * u).toFixed(1));
        el.setAttribute('opacity', show ? '1' : '0');
      });
    });
  });
}

// ------------------------------------------------------------------ Fig. 2 – a V pair on one crank pin, firing order

/** Strokes in the 720° cycle, counted from the firing top dead centre. */
const STROKES = [
  { name: L('работен ход', 'power'), color: '#d8452c' },
  { name: L('изпускане', 'exhaust'), color: '#8a7a6a' },
  { name: L('всмукване', 'intake'), color: '#5d93d0' },
  { name: L('сгъстяване', 'compression'), color: '#9a9a9a' },
];
const strokeOf = (theta: number, fire: number): number => {
  const c = ((((theta - fire) / deg) % 720) + 720) % 720;
  return Math.floor(c / 180);
};

export function engineFig(host: HTMLElement): IllustrationHandle {
  const root = makeRoot(host);
  const k = 0.95;
  const O: [number, number] = [200, 168];
  const DECK = 148;
  const COMP = 24;
  // Cylinders 1 and 2 (front and rear bank, the same pin).
  const pair = CYLS.filter((c) => c.pin === 'A');
  const bankAngle = (c: (typeof CYLS)[number]): number => (c.bank === 'F' ? 42 : 132) * deg;
  const pinPhi = 42 * deg;
  const scr = (s: number, along: number, a: number): [number, number] => {
    // s along the bore axis at angle a (maths, y up), `along` across it.
    const ux = Math.cos(a);
    const uy = Math.sin(a);
    return [O[0] + k * (s * ux - along * uy), O[1] - k * (s * uy + along * ux)];
  };
  const R = BORE / 2;
  const cyl = pair.map((c, i) => {
    const a = bankAngle(c);
    const g = svg('g', {}, root);
    // Liner walls and the head.
    for (const side of [-1, 1]) {
      const [x1, y1] = scr(58, side * (R + 3), a);
      const [x2, y2] = scr(DECK, side * (R + 3), a);
      line(g, x1, y1, x2, y2, { 'stroke-width': 2.6 });
    }
    const [h1x, h1y] = scr(DECK, -(R + 3), a);
    const [h2x, h2y] = scr(DECK, R + 3, a);
    line(g, h1x, h1y, h2x, h2y, { 'stroke-width': 3.2 });
    const gas = svg('polygon', { opacity: 0.55 }, g);
    const piston = svg('polygon', { fill: '#c9ccd2', stroke: INK, 'stroke-width': 1.4 }, g);
    const rod = line(g, 0, 0, 0, 0, { stroke: '#6b7480', 'stroke-width': 5 });
    const [tx, ty] = scr(DECK + 20, 0, a);
    text(root, tx, ty, `${T('цил.', 'cyl.')} ${i + 1}`, { size: 13 });
    const stroke = text(root, tx, ty + 15, '', { size: 11.5, weight: 600 });
    return { c, a, gas, piston, rod, stroke };
  });
  // Crank: counterweight disc and the pin.
  const crankG = svg('g', { transform: `translate(${O[0]} ${O[1]})` }, root);
  svg('circle', { r: 36 * k, fill: '#00000010', stroke: INK, 'stroke-width': 1.6 }, crankG);
  const web = svg('path', { d: '', fill: '#b9bec6', stroke: INK, 'stroke-width': 1.2 }, crankG);
  const pin = svg('circle', { r: 7, fill: '#e5e7ea', stroke: INK, 'stroke-width': 1.6 }, root);
  svg('circle', { cx: O[0], cy: O[1], r: 4, fill: INK }, root);
  text(root, O[0], O[1] + 52, `90° V · ${T('обща шийка', 'shared crank pin')}`, { size: 11, color: PENCIL, weight: 600 });

  // Firing diagram of all four cylinders over 720°.
  const X0 = 64;
  const X1 = 388;
  const Y0 = 236;
  const ROW = 11;
  const xOf = (a: number): number => X0 + ((X1 - X0) * a) / 720;
  CYLS.forEach((c, i) => {
    const y = Y0 + i * ROW;
    text(root, X0 - 6, y + 8.5, `${i + 1}`, { size: 10.5, anchor: 'end' });
    svg('rect', { x: X0, y, width: X1 - X0, height: ROW - 3, fill: 'none', stroke: PENCIL, 'stroke-width': 0.8 }, root);
    const f = Math.round(c.fire / deg) % 720;
    for (const [a0, a1] of f + 180 <= 720 ? [[f, f + 180]] : [[f, 720], [0, f + 180 - 720]]) {
      svg('rect', { x: xOf(a0), y, width: xOf(a1) - xOf(a0), height: ROW - 3, fill: STROKES[0].color, opacity: 0.75 }, root);
    }
  });
  for (const a of [0, 180, 360, 540, 720]) text(root, xOf(a), Y0 + 4 * ROW + 10, `${a}°`, { size: 9.5, weight: 600, color: PENCIL });
  text(root, X0 - 6, Y0 - 6, T('работни ходове:', 'power strokes:'), { size: 11, anchor: 'start', weight: 600, color: PENCIL });
  const cursor = line(root, X0, Y0 - 2, X0, Y0 + 4 * ROW - 1, { stroke: INK, 'stroke-width': 2 });

  return animated(root, (t) => {
    const theta = (t * 80 * deg) % (720 * deg);
    const pa = pinPhi + theta;
    const px = O[0] + k * CRANK_R * Math.cos(pa);
    const py = O[1] - k * CRANK_R * Math.sin(pa);
    pin.setAttribute('cx', px.toFixed(1));
    pin.setAttribute('cy', py.toFixed(1));
    // The crank web: a wide counterweight opposite the pin, narrowing to it.
    const w = (a: number, r: number): string => `${(k * r * Math.cos(a)).toFixed(1)},${(-k * r * Math.sin(a)).toFixed(1)}`;
    web.setAttribute('d', `M${w(pa + 1.3, 10)}L${w(pa, CRANK_R + 9)}L${w(pa - 1.3, 10)}L${w(pa + Math.PI - 0.9, 30)}L${w(pa + Math.PI, 32)}L${w(pa + Math.PI + 0.9, 30)}Z`);
    for (const c of cyl) {
      const psi = pa - c.a;
      const s = CRANK_R * Math.cos(psi) + Math.sqrt(ROD * ROD - (CRANK_R * Math.sin(psi)) ** 2);
      const pts = (a0: number, a1: number): string =>
        [scr(a0, -R, c.a), scr(a1, -R, c.a), scr(a1, R, c.a), scr(a0, R, c.a)].map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
      c.piston.setAttribute('points', pts(s - 22, s + COMP));
      c.gas.setAttribute('points', pts(s + COMP, DECK));
      const st = strokeOf(theta, c.c.fire);
      c.gas.setAttribute('fill', STROKES[st].color);
      c.gas.setAttribute('opacity', st === 0 ? (0.85 - 0.5 * ((((theta - c.c.fire) / deg) % 180 + 180) % 180) / 180).toFixed(2) : '0.35');
      c.stroke.textContent = lt(STROKES[st].name);
      c.stroke.setAttribute('fill', st === 0 ? RED : PENCIL);
      const [x, y] = scr(s, 0, c.a);
      setLine(c.rod, px, py, x, y);
    }
    const cx = xOf(theta / deg);
    setLine(cursor, cx, Y0 - 2, cx, Y0 + 4 * ROW - 1);
  });
}

// ------------------------------------------------------------------ Plot frame shared by figs 3 and 6

interface Plot {
  x(v: number): number;
  y(v: number): number;
}
function plotFrame(root: SVGSVGElement, o: { x0: number; x1: number; y0: number; y1: number; xMax: number; yMax: number; xTicks: number[]; yTicks: number[]; xLabel: string; yLabel: string; yFmt?: (v: number) => string }): Plot {
  const x = (v: number): number => o.x0 + ((o.x1 - o.x0) * v) / o.xMax;
  const y = (v: number): number => o.y0 - ((o.y0 - o.y1) * v) / o.yMax;
  arrowDefs(root, 'sbax', INK);
  line(root, o.x0, o.y0, o.x1 + 8, o.y0, { 'marker-end': 'url(#ah-sbax)' });
  line(root, o.x0, o.y0, o.x0, o.y1 - 8, { 'marker-end': 'url(#ah-sbax)' });
  for (const v of o.xTicks) {
    line(root, x(v), o.y0, x(v), o.y1, { stroke: PENCIL, 'stroke-width': 0.6, 'stroke-dasharray': '2 4' });
    text(root, x(v), o.y0 + 14, fmt(v), { size: 10, weight: 600, color: PENCIL });
  }
  for (const v of o.yTicks) {
    line(root, o.x0, y(v), o.x1, y(v), { stroke: PENCIL, 'stroke-width': 0.6, 'stroke-dasharray': '2 4' });
    text(root, o.x0 - 5, y(v) + 3.5, o.yFmt ? o.yFmt(v) : fmt(v), { size: 10, weight: 600, color: PENCIL, anchor: 'end' });
  }
  text(root, o.x1 + 6, o.y0 - 6, o.xLabel, { size: 11, anchor: 'end' });
  text(root, o.x0 + 6, o.y1 - 2, o.yLabel, { size: 11, anchor: 'start' });
  return { x, y };
}

const pathOf = (pts: [number, number][]): string => `M${pts.map(([a, b]) => `${a.toFixed(1)} ${b.toFixed(1)}`).join('L')}`;

// ------------------------------------------------------------------ Fig. 3 – tractive force in every gear

/** Engine speed right after each upshift at the rev limiter. */
const N_SHIFT = 7000;

export function tractionFig(host: HTMLElement): IllustrationHandle {
  const root = makeRoot(host);
  const p = plotFrame(root, {
    x0: 44,
    x1: 382,
    y0: 262,
    y1: 34,
    xMax: 320,
    yMax: 5000,
    xTicks: [100, 200, 300],
    yTicks: [1000, 2000, 3000, 4000, 5000],
    xLabel: 'v, km/h',
    yLabel: 'F, N',
  });
  // Ideal: the whole peak power at every speed (F = P/v).
  const ideal: [number, number][] = [];
  for (let v = 40; v <= 320; v += 4) ideal.push([p.x(v), p.y(Math.min(5000, (PEAK.p * 0.92) / (v / 3.6)))]);
  svg('path', { d: pathOf(ideal), fill: 'none', stroke: PENCIL, 'stroke-width': 1.4, 'stroke-dasharray': '5 4' }, root);
  text(root, p.x(262), p.y((PEAK.p * 0.92) / (262 / 3.6)) - 10, 'P = const', { size: 10.5, color: PENCIL, weight: 600 });
  // Front wheel lifts above this force.
  svg('line', { x1: p.x(0), y1: p.y(WHEELIE_F), x2: p.x(320), y2: p.y(WHEELIE_F), stroke: RED, 'stroke-width': 1.6, 'stroke-dasharray': '7 4' }, root);
  text(root, p.x(318), p.y(WHEELIE_F) - 6, T('предното колело се вдига', 'front wheel lifts'), { size: 11, color: RED, anchor: 'end' });
  const curve = (gk: number): [number, number][] => {
    const pts: [number, number][] = [];
    for (let n = 4000; n <= N_RED; n += 250) pts.push([p.x(speedKmh(n, gk)), p.y(tractive(n, gk))]);
    return pts;
  };
  const curves = GEARS.map((_, gk) => svg('path', { d: pathOf(curve(gk)), fill: 'none', stroke: BLUE, 'stroke-width': 2, opacity: 0.55 }, root));
  GEARS.forEach((_, gk) => {
    const n = 9500;
    text(root, p.x(speedKmh(n, gk)), p.y(tractive(n, gk)) - 7, `${gk + 1}`, { size: 12, color: BLUE });
  });
  const dot = svg('circle', { r: 5.5, fill: RED, stroke: '#fff', 'stroke-width': 1.5 }, root);
  const info = text(root, 380, 52, '', { size: 12.5, anchor: 'end' });
  const info2 = text(root, 380, 68, '', { size: 11.5, anchor: 'end', color: PENCIL, weight: 600 });
  const PER = 1.7;
  return animated(root, (t) => {
    const cyc = t % (PER * GEARS.length + 1);
    const gk = Math.min(GEARS.length - 1, Math.floor(cyc / PER));
    const f = Math.min(1, (cyc - gk * PER) / PER);
    const n0 = gk === 0 ? 4000 : N_SHIFT;
    const n = n0 + (N_RED - n0) * f;
    curves.forEach((c, i) => {
      c.setAttribute('opacity', i === gk ? '1' : '0.4');
      c.setAttribute('stroke-width', i === gk ? '3' : '2');
    });
    dot.setAttribute('cx', p.x(speedKmh(n, gk)).toFixed(1));
    dot.setAttribute('cy', p.y(tractive(n, gk)).toFixed(1));
    info.textContent = `${T('предавка', 'gear')} ${gk + 1} · i = ${fmt(totalRatio(gk), 1)} · ${fmt(speedKmh(n, gk))} km/h`;
    info2.textContent = `F = ${fmt(tractive(n, gk))} N · ${fmt(n)} min⁻¹`;
  });
}

// ------------------------------------------------------------------ Fig. 4 – rake and trail

export function steeringFig(host: HTMLElement): IllustrationHandle {
  const root = makeRoot(host);
  arrowDefs(root, 'sbst', RED);
  const k = 0.3;
  const R = F_ROLL;
  const e0 = RAKE_DEG * deg;
  /** Fork offset that gives the model's trail at its rake. */
  const OFF = R * Math.sin(e0) - TRAIL * Math.cos(e0);
  const P: [number, number] = [190, 258]; // tyre contact
  const Cx = P[0];
  const Cy = P[1] - R * k;
  line(root, 14, P[1], 392, P[1], { 'stroke-width': 2 });
  for (let x = 20; x < 392; x += 12) line(root, x, P[1] + 1, x - 7, P[1] + 8, { stroke: PENCIL, 'stroke-width': 0.8 });
  svg('circle', { cx: Cx, cy: Cy, r: R * k - 3, fill: 'none', stroke: INK, 'stroke-width': 6, opacity: 0.85 }, root);
  svg('circle', { cx: Cx, cy: Cy, r: R * k - 12, fill: 'none', stroke: PENCIL, 'stroke-width': 1.2 }, root);
  svg('circle', { cx: Cx, cy: Cy, r: 165 * k, fill: 'none', stroke: PENCIL, 'stroke-width': 2.4, opacity: 0.6 }, root);
  svg('circle', { cx: Cx, cy: Cy, r: 4, fill: INK }, root);
  svg('circle', { cx: P[0], cy: P[1], r: 3.5, fill: INK }, root);
  // Vertical through the steering head and the fork, both drawn per frame.
  const axis = line(root, 0, 0, 0, 0, { stroke: RED, 'stroke-width': 1.4, 'stroke-dasharray': '12 4 2 4' });
  const vert = line(root, 0, 0, 0, 0, { stroke: PENCIL, 'stroke-width': 1, 'stroke-dasharray': '4 4' });
  const leg = line(root, 0, 0, 0, 0, { stroke: '#b8962e', 'stroke-width': 9, opacity: 0.85 });
  const clamp = line(root, 0, 0, 0, 0, { stroke: '#2a2e35', 'stroke-width': 7 });
  const head = line(root, 0, 0, 0, 0, { stroke: INK, 'stroke-width': 12 });
  const angArc = svg('path', { fill: 'none', stroke: RED, 'stroke-width': 1.6 }, root);
  const angTxt = text(root, 0, 0, '', { size: 14, color: RED, anchor: 'start' });
  const trailLine = line(root, 0, 0, 0, 0, { stroke: RED, 'stroke-width': 2, 'marker-start': 'url(#ah-sbst)', 'marker-end': 'url(#ah-sbst)' });
  const trailTxt = text(root, 0, 0, '', { size: 14, color: RED, anchor: 'start' });
  const offLine = line(root, 0, 0, 0, 0, { stroke: BLUE, 'stroke-width': 1.4 });
  text(root, Cx + 10, Cy + 16, `e = ${fmt(OFF)} mm`, { size: 11, color: BLUE, anchor: 'start' });
  const note = text(root, 392, 22, '', { size: 11.5, anchor: 'end', color: PENCIL, weight: 600 });
  text(root, P[0] - 8, P[1] + 28, T('допир', 'contact'), { size: 11, color: PENCIL, weight: 600, anchor: 'end' });

  return animated(root, (t) => {
    const e = (RAKE_DEG + 4.5 * Math.sin(t * 0.7)) * deg;
    const trail = (R * Math.sin(e) - OFF) / Math.cos(e);
    // Steering axis in mm from the contact point (x forward, y up): it passes OFF behind the wheel centre.
    const ux = -Math.sin(e);
    const uy = Math.cos(e);
    const nx = Math.cos(e);
    const ny = Math.sin(e);
    const ax = -OFF * nx;
    const ay = R - OFF * ny;
    const toS = (x: number, y: number): [number, number] => [P[0] + x * k, P[1] - y * k];
    const g = toS(trail, 0);
    const top = toS(ax + ux * 560, ay + uy * 560);
    setLine(axis, g[0], g[1], top[0], top[1]);
    // Fork leg from the axle, parallel to the axis (OFF in front of it), up to the steering head.
    const f0 = toS(0, R);
    const f1 = toS(ux * 430, R + uy * 430);
    setLine(leg, f0[0], f0[1], f1[0], f1[1]);
    const h0 = toS(ax + ux * 450, ay + uy * 450);
    const h1 = toS(ax + ux * 530, ay + uy * 530);
    setLine(head, h0[0], h0[1], h1[0], h1[1]);
    // Lower clamp: from the top of the leg across to the steering stem (the offset).
    const c0 = toS(ax + ux * 430, ay + uy * 430);
    setLine(clamp, f1[0], f1[1], c0[0], c0[1]);
    // Rake between the vertical and the axis, at the head.
    setLine(vert, h0[0], h0[1], h0[0], h0[1] - 70);
    const r = 48;
    angArc.setAttribute('d', arcPath(h0[0], h0[1], r, -90 - e / deg, -90));
    angTxt.setAttribute('x', (h0[0] + 10).toFixed(1));
    angTxt.setAttribute('y', (h0[1] - 34).toFixed(1));
    angTxt.textContent = `ε = ${fmt(e / deg, 1)}°`;
    // Trail on the ground between the contact and the axis.
    setLine(trailLine, P[0], P[1] + 12, g[0], g[1] + 12);
    trailTxt.setAttribute('x', (g[0] + 8).toFixed(1));
    trailTxt.setAttribute('y', (P[1] + 28).toFixed(1));
    trailTxt.textContent = `t = ${fmt(trail)} mm`;
    // Offset: perpendicular from the wheel centre to the axis.
    const o1 = toS(ax, ay);
    setLine(offLine, Cx, Cy, o1[0], o1[1]);
    note.textContent = e > e0 + 1 * deg ? T('по-стабилно, по-тежко в завой', 'steadier, slower to turn') : e < e0 - 1 * deg ? T('по-пъргаво, по-нервно', 'quicker, more nervous') : T('като на модела', 'as on the model');
  });
}

// ------------------------------------------------------------------ Fig. 5 – load transfer when braking

export function brakingFig(host: HTMLElement): IllustrationHandle {
  const root = makeRoot(host);
  for (const [id, c] of [['sbw', INK], ['sbr', RED], ['sbb', BLUE]] as const) arrowDefs(root, id, c);
  const k = 0.17;
  const GY = 262;
  const RW = 54;
  const rear: [number, number] = [74, GY];
  const front: [number, number] = [74 + WHEELBASE * k, GY];
  const cg: [number, number] = [rear[0] + B_CG * k, GY - H_CG * k];
  line(root, 10, GY, 392, GY, { 'stroke-width': 2 });
  for (const w of [rear, front]) {
    svg('circle', { cx: w[0], cy: w[1] - RW, r: RW - 4, fill: 'none', stroke: INK, 'stroke-width': 7, opacity: 0.85 }, root);
    svg('circle', { cx: w[0], cy: w[1] - RW, r: 4, fill: INK }, root);
  }
  // A plain outline of the bike: swingarm, engine, tank and seat, fork.
  const outline = `M${rear[0]} ${GY - RW}L${rear[0] + 92} ${GY - RW - 26}L${cg[0] + 52} ${GY - RW - 32}L${front[0] - 40} ${GY - 150}L${front[0]} ${GY - RW}`;
  svg('path', { d: outline, fill: 'none', stroke: PENCIL, 'stroke-width': 3, 'stroke-linejoin': 'round' }, root);
  svg('path', { d: `M${rear[0] + 6} ${GY - 128}L${rear[0] + 74} ${GY - 118}L${cg[0] + 10} ${GY - 150}L${front[0] - 46} ${GY - 160}L${front[0] - 22} ${GY - 182}`, fill: 'none', stroke: PENCIL, 'stroke-width': 3, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, root);
  // Centre of gravity mark.
  svg('circle', { cx: cg[0], cy: cg[1], r: 7, fill: '#fff', stroke: INK, 'stroke-width': 1.6 }, root);
  svg('path', { d: `M${cg[0]} ${cg[1] - 7}A7 7 0 0 1 ${cg[0] + 7} ${cg[1]}L${cg[0]} ${cg[1]}Z M${cg[0]} ${cg[1] + 7}A7 7 0 0 1 ${cg[0] - 7} ${cg[1]}L${cg[0]} ${cg[1]}Z`, fill: INK }, root);
  text(root, cg[0] - 12, cg[1] + 4, T('ЦТ', 'CG'), { size: 12, anchor: 'end' });
  const SC = 0.024; // px per N
  const W = MASS * G;
  line(root, cg[0], cg[1] + 9, cg[0], cg[1] + 9 + W * SC, { 'stroke-width': 2.6, 'marker-end': 'url(#ah-sbw)' });
  text(root, cg[0] + 8, cg[1] + 9 + W * SC - 4, 'm·g', { size: 12, anchor: 'start' });
  const inertia = line(root, 0, 0, 0, 0, { stroke: RED, 'stroke-width': 3, 'marker-end': 'url(#ah-sbr)' });
  const inTxt = text(root, 0, 0, '', { size: 12, color: RED, anchor: 'start' });
  const nf = line(root, 0, 0, 0, 0, { stroke: BLUE, 'stroke-width': 3.2, 'marker-end': 'url(#ah-sbb)' });
  const nr = line(root, 0, 0, 0, 0, { stroke: BLUE, 'stroke-width': 3.2, 'marker-end': 'url(#ah-sbb)' });
  const nfTxt = text(root, front[0] + 10, 0, '', { size: 12, color: BLUE, anchor: 'start' });
  const nrTxt = text(root, rear[0] + 10, 0, '', { size: 12, color: BLUE, anchor: 'start' });
  const head = text(root, 392, 22, '', { size: 13, anchor: 'end' });
  const warn = text(root, 392, 40, '', { size: 12, anchor: 'end', color: RED });
  // h and L.
  line(root, cg[0] + 30, cg[1], cg[0] + 30, GY, { stroke: PENCIL, 'stroke-width': 1, 'stroke-dasharray': '3 3' });
  text(root, cg[0] + 34, (cg[1] + GY) / 2 + 20, 'h', { size: 12, color: PENCIL, anchor: 'start' });
  text(root, (rear[0] + front[0]) / 2, GY + 22, `L = ${fmt(WHEELBASE)} mm`, { size: 11, color: PENCIL, weight: 600 });

  const A_MAX = 0.98 * STOPPIE_G;
  return animated(root, (t) => {
    const a = (A_MAX * (1 - Math.cos(t * 0.9))) / 2;
    const l = wheelLoads(-a);
    setLine(inertia, cg[0] + 9, cg[1], cg[0] + 9 + MASS * G * a * SC, cg[1]);
    inTxt.setAttribute('x', (cg[0] + 14 + MASS * G * a * SC).toFixed(1));
    inTxt.setAttribute('y', (cg[1] - 8).toFixed(1));
    inTxt.textContent = a > 0.08 ? 'm·a' : '';
    setLine(nf, front[0], GY + 0, front[0], GY - Math.max(0, l.front) * SC);
    setLine(nr, rear[0], GY + 0, rear[0], GY - Math.max(0.1, l.rear) * SC);
    nfTxt.setAttribute('y', (GY - l.front * SC + 12).toFixed(1));
    nrTxt.setAttribute('y', (GY - Math.max(0, l.rear) * SC + 12).toFixed(1));
    nfTxt.textContent = `N₁ = ${fmt(l.front / 1000, 2)} kN`;
    nrTxt.textContent = `N₂ = ${fmt(Math.max(0, l.rear) / 1000, 2)} kN`;
    head.textContent = `a = ${fmt(a, 2)} g · ΔN = ${fmt(Math.abs(l.transfer) / 1000, 2)} kN`;
    warn.textContent = l.rear < 0.2 * W ? T('задното колело олеква!', 'the rear wheel goes light!') : '';
  });
}

// ------------------------------------------------------------------ Fig. 6 – power needed and power available

export function aeroFig(host: HTMLElement): IllustrationHandle {
  const root = makeRoot(host);
  const P_MAX = 200;
  const p = plotFrame(root, {
    x0: 44,
    x1: 382,
    y0: 262,
    y1: 34,
    xMax: 340,
    yMax: P_MAX,
    xTicks: [100, 200, 300],
    yTicks: [50, 100, 150, 200],
    xLabel: 'v, km/h',
    yLabel: 'P, kW',
  });
  const need: [number, number][] = [];
  for (let v = 0; v <= 340; v += 4) need.push([p.x(v), p.y(Math.min(P_MAX + 10, powerNeeded(v) / 1000))]);
  svg('path', { d: pathOf(need), fill: 'none', stroke: INK, 'stroke-width': 2.4 }, root);
  text(root, p.x(262), p.y(powerNeeded(250) / 1000) + 16, T('нужна', 'needed'), { size: 11.5, anchor: 'start' });
  const have: [number, number][] = [];
  for (let v = speedKmh(4000, GEARS.length - 1) + 0.5; v <= V_REV; v += 2) have.push([p.x(v), p.y(powerAtWheel(v, GEARS.length - 1) / 1000)]);
  svg('path', { d: pathOf(have), fill: 'none', stroke: BLUE, 'stroke-width': 2.4 }, root);
  text(root, p.x(150), p.y(powerAtWheel(150, GEARS.length - 1) / 1000) - 10, T('налична в 6-та', 'available in 6th'), { size: 11.5, color: BLUE });
  line(root, p.x(V_REV), p.y(0), p.x(V_REV), p.y(P_MAX), { stroke: RED, 'stroke-width': 1.4, 'stroke-dasharray': '6 4' });
  text(root, p.x(V_REV) - 4, p.y(P_MAX) + 12, `${fmt(N_RED)} min⁻¹`, { size: 10.5, color: RED, anchor: 'end' });
  const dot = svg('circle', { r: 5.5, fill: RED, stroke: '#fff', 'stroke-width': 1.5 }, root);
  const info = text(root, p.x(8), 56, '', { size: 12.5, anchor: 'start' });
  const info2 = text(root, p.x(8), 72, '', { size: 11.5, anchor: 'start', color: PENCIL, weight: 600 });
  text(root, p.x(8), 88, `c·A = ${fmt(CDA, 2)} m²`, { size: 11, anchor: 'start', color: PENCIL, weight: 600 });
  return animated(root, (t) => {
    const v = 40 + (V_REV - 40) * ((1 - Math.cos(t * 0.5)) / 2);
    const pw = powerNeeded(v) / 1000;
    dot.setAttribute('cx', p.x(v).toFixed(1));
    dot.setAttribute('cy', p.y(pw).toFixed(1));
    info.textContent = `${fmt(v)} km/h → ${fmt(pw)} kW`;
    const s = v / 3.6;
    info2.textContent = `${T('въздух', 'air')}: F = ½·ρ·c·A·v² = ${fmt(0.5 * RHO * CDA * s * s)} N`;
  });
}
