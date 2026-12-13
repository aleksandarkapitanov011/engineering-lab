/**
 * Animated figures of the superbike notebook. Four of them use the real bike (MechanismScene in the light
 * look, parts hidden as each page needs) with handwritten labels and overlays that follow the 3D points:
 * the drive train, the V4 engine with see-through liners and the burning charge, the steering geometry on the
 * real front end, and the load transfer with the bike pitching on its front tyre. The two diagrams (tractive
 * force, power and drag) are SVG. Every number comes from the model (params.ts, engine.ts, gearbox.ts) or
 * from physics.ts.
 */
import * as THREE from 'three';
import type { IllustrationHandle, LText } from '../../core/types';
import { fmt, lt } from '../../i18n';
import { MechanismScene } from '../../three/mechanismScene';
import { animated, arcPath, arrowDefs, label, makeRoot, svg } from '../../ui/illus';
import { figure3d, overlayArrow, type Fig3DContext } from '../../ui/illus3d';
import { CYLS, pinDistance } from './engine';
import { GEARS, IDLER, MAIN, Z_IDLER } from './gearbox';
import { superbike } from './index';
import { CRANK, CS, FORK_OFFSET, FW, F_ROLL, I_TOTAL, PRIMARY, RAKE_DEG, RW, R_ROLL, S, SIXTH, TRAIL, Z_F, Z_R } from './params';
import {
  BORE,
  B_CG,
  CDA,
  C_ROLL,
  G,
  H_CG,
  MASS,
  N_RED,
  PEAK,
  RHO,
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

export const INK = 'var(--nb-ink)';
export const RED = 'var(--nb-red)';
export const PENCIL = 'var(--nb-pencil)';
export const BLUE = '#3c78c8';
export const ORANGE = '#e0782f';
export const deg = Math.PI / 180;

export const L = (bg: string, en: string): LText => ({ bg: bg.replace(/(\d)\.(\d)/g, '$1,$2'), en });
/** Text in the current language. */
export const T = (bg: string, en: string): string => lt(L(bg, en));

type Attrs = Record<string, string | number>;
export const line = (p: Element, x1: number, y1: number, x2: number, y2: number, a: Attrs = {}): SVGLineElement =>
  svg('line', { x1, y1, x2, y2, stroke: INK, 'stroke-width': 1.6, 'stroke-linecap': 'round', ...a }, p);
export const setLine = (el: SVGLineElement, [x1, y1]: [number, number], [x2, y2]: [number, number]): void => {
  el.setAttribute('x1', x1.toFixed(1));
  el.setAttribute('y1', y1.toFixed(1));
  el.setAttribute('x2', x2.toFixed(1));
  el.setAttribute('y2', y2.toFixed(1));
};
export const text = (p: Element, x: number, y: number, t: string, o: Parameters<typeof label>[4] = {}): SVGTextElement =>
  label(p, x, y, t, { color: INK, size: 13, weight: 700, ...o });
const move = (el: SVGElement, x: number, y: number): void => {
  el.setAttribute('x', x.toFixed(1));
  el.setAttribute('y', y.toFixed(1));
};
/** A white halo behind overlay text, so it reads over the 3D picture. */
export const halo = (el: SVGTextElement): SVGTextElement => {
  el.setAttribute('paint-order', 'stroke');
  el.setAttribute('stroke', '#fffdf6');
  el.setAttribute('stroke-width', '3.5');
  el.setAttribute('stroke-linejoin', 'round');
  return el;
};
export const smooth = (x: number): number => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

// ------------------------------------------------------------------ the bike in a figure

/** Model millimetres → scene units. */
export const P = (x: number, y: number, z = 0): THREE.Vector3 => new THREE.Vector3(x * S, y * S, z * S);

/** The bike (light look) with only the `keep` parts shown (all of them when omitted). */
export function bike(c: Fig3DContext, keep?: string[]): MechanismScene {
  const s = new MechanismScene(superbike, c.kit, true, true);
  if (keep) for (const [id, p] of s.parts) p.wrapper.visible = keep.includes(id);
  s.update(0);
  c.scene.add(s.root);
  return s;
}

/** Crank speed of the figures (min⁻¹): slow enough to follow the pistons and the teeth. */
export const RPM = 24;
export const turn = (s: MechanismScene, dt: number, rpm = RPM): void => {
  s.advance(dt, rpm, 1);
  s.update(dt);
};

export const pin = (c: Fig3DContext, at: THREE.Vector3 | (() => THREE.Vector3), t: string, o: Parameters<Fig3DContext['pin']>[2] = {}): SVGTextElement =>
  halo(c.pin(at, t, { color: INK, size: 15, ...o }));

// ------------------------------------------------------------------ Fig. 1 – the drive from the crank to the wheel

/** Pitch radius (mm) of a primary-drive gear (module as gearbox.ts: 60 mm for z₁ + 2 teeth). */
const rPrimary = (z: number): number => ((60 / (PRIMARY.z1 + 2)) * z) / 2;

export function driveFig(host: HTMLElement): IllustrationHandle {
  return figure3d(host, (c) => {
    const s = bike(c, ['crankshaft', 'pistons', 'idler', 'clutch', 'mainshaft', 'countershaft', 'shifter', 'sprocketF', 'chain', 'sprocketR', 'wheelR', 'brakeR']);
    // Engine side (right): the primary drive; chain side (left): sprockets and chain.
    const engine = [
      pin(c, P(CRANK.x + 6, CRANK.y + rPrimary(PRIMARY.z1) + 10, 96), `${T('колянов вал', 'crankshaft')} · z ${PRIMARY.z1}`, { color: BLUE, size: 14 }),
      pin(c, P(IDLER.x, IDLER.y - rPrimary(Z_IDLER) - 14, 96), `${T('междинно', 'idler')} · z ${Z_IDLER}`, { color: BLUE, size: 14 }),
      pin(c, P(MAIN.x - 10, MAIN.y + rPrimary(PRIMARY.z2) + 14, 110), `${T('съединител', 'clutch')} · z ${PRIMARY.z2}`, { color: BLUE, size: 14 }),
      pin(c, P(CS.x - 40, CS.y - 40, 60), `${T('6-та', '6th')} ${SIXTH.z1}/${SIXTH.z2}`, { color: PENCIL, size: 13 }),
    ];
    const chainSide = [
      pin(c, P(CS.x + 10, CS.y + 62, -140), `z ${Z_F}`, { color: ORANGE, size: 15 }),
      pin(c, P(RW.x, RW.y + 130, -140), `z ${Z_R}`, { color: ORANGE, size: 15 }),
      pin(c, P((CS.x + RW.x) / 2, (CS.y + RW.y) / 2 + 92, -140), `${T('верига 520', 'chain 520')} · i = ${fmt(Z_R / Z_F, 2)}`, { color: ORANGE, size: 14 }),
      pin(c, P(RW.x - 120, RW.y + R_ROLL + 40, -140), T('задно колело', 'rear wheel'), { color: PENCIL, size: 13 }),
    ];
    const n = 6000;
    const bottom = halo(text(c.overlay, 392, 272, `${fmt(n)} → ${fmt(n / (PRIMARY.z2 / PRIMARY.z1))} → ${fmt(n / I_TOTAL)} min⁻¹`, { size: 12, anchor: 'end' }));
    halo(text(c.overlay, 392, 290, `${T('в 6-та', 'in 6th')}: v ≈ ${fmt(speedKmh(n, GEARS.length - 1))} km/h,  i = ${fmt(I_TOTAL, 2)}`, { size: 13, anchor: 'end', color: RED }));
    const stage = halo(text(c.overlay, 10, 22, '', { size: 14, anchor: 'start', color: RED }));
    void bottom;

    const views = {
      engine: { target: P(745, 455, 70), dir: new THREE.Vector3(0.32, 0.3, 1).normalize(), r: 24 },
      chain: { target: P(320, 390, -140), dir: new THREE.Vector3(0.12, 0.32, -1).normalize(), r: 70 },
    };
    const CYCLE = 18;
    return (t, dt) => {
      turn(s, dt, 30);
      // 0–7 s the engine side, 9–16 s the chain side, moving round the back in between.
      const u = t % CYCLE;
      const k = u < 7 ? 0 : u < 9 ? smooth((u - 7) / 2) : u < 16 ? 1 : 1 - smooth((u - 16) / 2);
      const target = views.engine.target.clone().lerp(views.chain.target, k);
      const dir = views.engine.dir.clone().lerp(views.chain.dir, k);
      dir.x -= Math.sin(k * Math.PI) * 0.9; // swing round behind the bike, not through it
      dir.normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.12 * Math.sin(t * 0.4));
      c.view(target, dir, views.engine.r + (views.chain.r - views.engine.r) * k);
      engine.forEach((e) => e.setAttribute('opacity', (1 - smooth(k * 3)).toFixed(2)));
      chainSide.forEach((e) => e.setAttribute('opacity', smooth(k * 3 - 2).toFixed(2)));
      stage.textContent = k < 0.5 ? T('1 · първична предавка и скоростна кутия', '1 · primary drive and gearbox') : T('2 · верижна предавка', '2 · chain drive');
    };
  });
}

// ------------------------------------------------------------------ Fig. 2 – the V4 engine

/** Strokes in the 720° cycle, counted from the firing top dead centre. */
export const STROKES = [
  { name: L('работен ход', 'power'), color: '#d8452c' },
  { name: L('изпускане', 'exhaust'), color: '#8a7a6a' },
  { name: L('всмукване', 'intake'), color: '#5d93d0' },
  { name: L('сгъстяване', 'compression'), color: '#9a9a9a' },
];
/** Crank angle (degrees, 0–720) since the cylinder's firing top dead centre. */
export const cycleDeg = (theta: number, fire: number): number => ((((theta - fire) / deg) % 720) + 720) % 720;

export function engineFig(host: HTMLElement): IllustrationHandle {
  return figure3d(host, (c) => {
    const s = bike(c, ['crankshaft', 'pistons', 'valvetrain']);
    const R = BORE / 2;
    const DECK = 148;
    const COMP = 24;
    const origin = P(CRANK.x, CRANK.y);
    const glass = new THREE.MeshStandardMaterial({ color: '#a9c2dc', transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false, roughness: 0.2, metalness: 0 });
    const cyl = CYLS.map((cy, i) => {
      const b = (cy.bank === 'F' ? 42 : 132) * deg;
      const u = new THREE.Vector3(Math.cos(b), Math.sin(b), 0);
      const at = (along: number): THREE.Vector3 => origin.clone().add(new THREE.Vector3(u.x * along * S, u.y * along * S, cy.z * S));
      // See-through liner from the bottom of the bore to the head.
      const liner = new THREE.Mesh(new THREE.CylinderGeometry((R + 2) * S, (R + 2) * S, (DECK - 56) * S, 40, 1, true), glass);
      liner.position.copy(at((DECK + 56) / 2));
      liner.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), u);
      liner.renderOrder = 4;
      // The charge between the crown and the head: coloured by the stroke, bright when it burns.
      const mat = new THREE.MeshBasicMaterial({ color: '#ff7a2a', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
      const charge = new THREE.Mesh(new THREE.CylinderGeometry(R * S * 0.97, R * S * 0.97, 1, 32), mat);
      charge.quaternion.copy(liner.quaternion);
      charge.renderOrder = 5;
      c.scene.add(liner, charge);
      const stroke = pin(c, at(DECK + 30), '', { size: 13 });
      return { cy, at, charge, mat, stroke, n: i + 1 };
    });
    pin(c, P(CRANK.x, CRANK.y - 46, 0), T('колянов вал – 2 шийки под 70°', 'crankshaft – 2 pins 70° apart'), { color: PENCIL, size: 12 });

    // Power strokes of the four cylinders over 720°, with the crank angle running along.
    const X0 = 70;
    const X1 = 390;
    const Y0 = 238;
    const ROW = 11;
    const xOf = (a: number): number => X0 + ((X1 - X0) * a) / 720;
    svg('rect', { x: X0 - 46, y: Y0 - 18, width: X1 - X0 + 52, height: 4 * ROW + 32, rx: 4, fill: '#fffdf6', opacity: 0.88 }, c.overlay);
    CYLS.forEach((cy, i) => {
      const y = Y0 + i * ROW;
      text(c.overlay, X0 - 6, y + 8.5, `${i + 1}`, { size: 10.5, anchor: 'end' });
      svg('rect', { x: X0, y, width: X1 - X0, height: ROW - 3, fill: 'none', stroke: PENCIL, 'stroke-width': 0.8 }, c.overlay);
      const f = Math.round(cy.fire / deg) % 720;
      for (const [a0, a1] of f + 180 <= 720 ? [[f, f + 180]] : [[f, 720], [0, f + 180 - 720]]) {
        svg('rect', { x: xOf(a0), y, width: xOf(a1) - xOf(a0), height: ROW - 3, fill: STROKES[0].color, opacity: 0.8 }, c.overlay);
      }
    });
    for (const a of [0, 180, 360, 540, 720]) text(c.overlay, xOf(a), Y0 + 4 * ROW + 9, `${a}°`, { size: 9.5, weight: 600, color: PENCIL });
    text(c.overlay, X0 - 40, Y0 - 6, T('работни ходове (twin pulse):', 'power strokes (twin pulse):'), { size: 11, anchor: 'start', weight: 600, color: PENCIL });
    const cursor = line(c.overlay, X0, Y0 - 2, X0, Y0 + 4 * ROW - 1, { stroke: INK, 'stroke-width': 2 });

    const target = P(CRANK.x, CRANK.y + 10, 0);
    const dir = new THREE.Vector3(0.62, 0.42, 0.75).normalize();
    return (t, dt) => {
      turn(s, dt, 16);
      const theta = s.inputAngle;
      for (const k of cyl) {
        const crown = pinDistance(k.cy, theta) + COMP;
        const h = Math.max(0.5, DECK - crown);
        k.charge.position.copy(k.at(crown + h / 2));
        k.charge.scale.set(1, h * S, 1);
        const a = cycleDeg(theta, k.cy.fire);
        const st = Math.floor(a / 180);
        k.mat.color.set(STROKES[st].color);
        // Burning: a flash at the spark, fading as the piston goes down; the other strokes faint.
        k.mat.opacity = st === 0 ? 0.95 * (1 - a / 180) ** 1.5 + 0.08 : st === 2 ? 0.22 : st === 3 ? 0.1 + 0.25 * ((a - 540) / 180) ** 2 : 0.12;
        k.mat.blending = st === 0 ? THREE.AdditiveBlending : THREE.NormalBlending;
        k.stroke.textContent = `${k.n}: ${lt(STROKES[st].name)}`;
        k.stroke.setAttribute('fill', st === 0 ? RED : PENCIL);
      }
      const x = xOf(((theta / deg) % 720 + 720) % 720);
      setLine(cursor, [x, Y0 - 2], [x, Y0 + 4 * ROW - 1]);
      c.view(target, dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.22 * Math.sin(t * 0.3)), 35);
    };
  });
}

// ------------------------------------------------------------------ Plot frame shared by figs 3 and 6

export interface Plot {
  x(v: number): number;
  y(v: number): number;
}
export function plotFrame(
  root: SVGSVGElement,
  o: { x0: number; x1: number; y0: number; y1: number; xMax: number; yMax: number; xTicks: number[]; yTicks: number[]; xLabel: string; yLabel: string },
): Plot {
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
    text(root, o.x0 - 5, y(v) + 3.5, fmt(v), { size: 10, weight: 600, color: PENCIL, anchor: 'end' });
  }
  text(root, o.x1 + 6, o.y0 - 6, o.xLabel, { size: 11, anchor: 'end' });
  text(root, o.x0 + 6, o.y1 - 2, o.yLabel, { size: 11, anchor: 'start' });
  return { x, y };
}

export const pathOf = (pts: [number, number][]): string => `M${pts.map(([a, b]) => `${a.toFixed(1)} ${b.toFixed(1)}`).join('L')}`;

// ------------------------------------------------------------------ Fig. 3 – tractive force in every gear

/** Engine speed right after an upshift at the rev limiter. */
const nAfterShift = (k: number): number => (N_RED * totalRatio(k)) / totalRatio(k - 1);

export function tractionFig(host: HTMLElement): IllustrationHandle {
  const root = makeRoot(host);
  const p = plotFrame(root, {
    x0: 44,
    x1: 382,
    y0: 270,
    y1: 112,
    xMax: 320,
    yMax: 5000,
    xTicks: [100, 200, 300],
    yTicks: [1000, 2000, 3000, 4000, 5000],
    xLabel: 'v, km/h',
    yLabel: 'F, N',
  });
  // The front wheel lifts above this force: hatched band.
  const defs = svg('defs', {}, root);
  const pat = svg('pattern', { id: 'sbhatch', width: 6, height: 6, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, defs);
  line(pat, 0, 0, 0, 6, { stroke: RED, 'stroke-width': 1.2, opacity: 0.35 });
  svg('rect', { x: p.x(0), y: p.y(5000), width: p.x(320) - p.x(0), height: p.y(WHEELIE_F) - p.y(5000), fill: 'url(#sbhatch)' }, root);
  line(root, p.x(0), p.y(WHEELIE_F), p.x(320), p.y(WHEELIE_F), { stroke: RED, 'stroke-width': 1.6, 'stroke-dasharray': '7 4' });
  text(root, p.x(318), p.y(WHEELIE_F) - 6, T('предното колело се вдига', 'front wheel lifts'), { size: 11, color: RED, anchor: 'end' });
  // Ideal: the whole peak power at every speed (F = P/v).
  const ideal: [number, number][] = [];
  for (let v = 60; v <= 320; v += 4) ideal.push([p.x(v), p.y(Math.min(5000, (PEAK.p * 0.92) / (v / 3.6)))]);
  svg('path', { d: pathOf(ideal), fill: 'none', stroke: PENCIL, 'stroke-width': 1.4, 'stroke-dasharray': '5 4' }, root);
  text(root, p.x(300), p.y((PEAK.p * 0.92) / (300 / 3.6)) - 22, 'P = const', { size: 10.5, color: PENCIL, weight: 600 });
  const curve = (gk: number): [number, number][] => {
    const pts: [number, number][] = [];
    for (let n = 4000; n <= N_RED; n += 250) pts.push([p.x(speedKmh(n, gk)), p.y(tractive(n, gk))]);
    return pts;
  };
  const curves = GEARS.map((_, gk) => svg('path', { d: pathOf(curve(gk)), fill: 'none', stroke: BLUE, 'stroke-width': 2, opacity: 0.5 }, root));
  GEARS.forEach((_, gk) => text(root, p.x(speedKmh(9500, gk)), p.y(tractive(9500, gk)) - 7, `${gk + 1}`, { size: 12, color: BLUE }));
  // Shift drops: the engine speed falls along a vertical line at the shift speed.
  const drop = line(root, 0, 0, 0, 0, { stroke: RED, 'stroke-width': 1.4, 'stroke-dasharray': '3 3' });
  const dot = svg('circle', { r: 5.5, fill: RED, stroke: '#fff', 'stroke-width': 1.5 }, root);

  // Rev counter, gear indicator and readouts above the plot.
  const DC = [62, 64];
  const DR = 42;
  const ang = (n: number): number => (-215 + (250 * n) / 15000) ; // degrees on the dial
  svg('circle', { cx: DC[0], cy: DC[1], r: DR + 4, fill: '#1d2128', stroke: INK, 'stroke-width': 1.5 }, root);
  svg('path', { d: arcPath(DC[0], DC[1], DR - 4, ang(13000), ang(15000)), fill: 'none', stroke: '#e0402c', 'stroke-width': 6 }, root);
  for (let n = 0; n <= 15000; n += 1000) {
    const a = ang(n) * deg;
    const big = n % 2000 === 0;
    line(root, DC[0] + (DR - (big ? 10 : 6)) * Math.cos(a), DC[1] + (DR - (big ? 10 : 6)) * Math.sin(a), DC[0] + DR * Math.cos(a), DC[1] + DR * Math.sin(a), { stroke: '#f2f2f2', 'stroke-width': big ? 1.6 : 0.9 });
    if (big) text(root, DC[0] + (DR - 18) * Math.cos(a), DC[1] + (DR - 18) * Math.sin(a) + 3, `${n / 1000}`, { size: 8.5, color: '#f2f2f2', weight: 600 });
  }
  text(root, DC[0], DC[1] + 26, 'min⁻¹ ×1000', { size: 7, color: '#c8c8c8', weight: 600 });
  const needle = line(root, DC[0], DC[1], DC[0], DC[1], { stroke: '#ff6a2a', 'stroke-width': 2.6 });
  svg('circle', { cx: DC[0], cy: DC[1], r: 4, fill: '#ff6a2a' }, root);
  svg('rect', { x: 118, y: 26, width: 44, height: 56, rx: 6, fill: '#1d2128' }, root);
  const gearTxt = text(root, 140, 72, '1', { size: 40, color: '#ffb02e', weight: 800 });
  text(root, 140, 96, T('предавка', 'gear'), { size: 10, color: PENCIL, weight: 600 });
  const info = text(root, 392, 40, '', { size: 15, anchor: 'end' });
  const info2 = text(root, 392, 60, '', { size: 13, anchor: 'end', color: BLUE });
  const info3 = text(root, 392, 78, '', { size: 11.5, anchor: 'end', color: PENCIL, weight: 600 });
  const warn = text(root, 392, 96, '', { size: 11.5, anchor: 'end', color: RED });

  const PER = 1.9;
  return animated(root, (t) => {
    const cyc = t % (PER * GEARS.length + 1.2);
    const gk = Math.min(GEARS.length - 1, Math.floor(cyc / PER));
    const f = Math.min(1, (cyc - gk * PER) / PER);
    const n0 = gk === 0 ? 4000 : nAfterShift(gk);
    // A quick drop at the shift, then the engine pulls up to the red line.
    const n = f < 0.08 && gk > 0 ? N_RED - (N_RED - n0) * smooth(f / 0.08) : n0 + (N_RED - n0) * smooth((f - (gk > 0 ? 0.08 : 0)) / (gk > 0 ? 0.92 : 1));
    curves.forEach((cv, i) => {
      cv.setAttribute('opacity', i === gk ? '1' : '0.35');
      cv.setAttribute('stroke-width', i === gk ? '3' : '2');
    });
    const v = speedKmh(n, gk);
    const F = tractive(n, gk);
    dot.setAttribute('cx', p.x(v).toFixed(1));
    dot.setAttribute('cy', p.y(F).toFixed(1));
    if (gk > 0 && f < 0.12) setLine(drop, [p.x(v), p.y(tractive(N_RED, gk - 1))], [p.x(v), p.y(tractive(n0, gk))]);
    else setLine(drop, [0, 0], [0, 0]);
    const a = ang(n) * deg;
    setLine(needle, [DC[0], DC[1]], [DC[0] + (DR - 6) * Math.cos(a), DC[1] + (DR - 6) * Math.sin(a)]);
    gearTxt.textContent = `${gk + 1}`;
    info.textContent = `${fmt(v)} km/h`;
    info2.textContent = `F = ${fmt(F)} N`;
    info3.textContent = `${fmt(n)} min⁻¹ · i = ${fmt(totalRatio(gk), 1)}`;
    warn.textContent = F > WHEELIE_F ? T('anti-wheelie намалява газта', 'anti-wheelie trims the throttle') : '';
  });
}

// ------------------------------------------------------------------ Fig. 4 – rake and trail on the real front end

export function steeringFig(host: HTMLElement): IllustrationHandle {
  return figure3d(host, (c) => {
    const s = bike(c);
    const e = RAKE_DEG * deg;
    const ux = -Math.sin(e);
    const uy = Math.cos(e);
    const ground = FW.y - F_ROLL;
    const contact = P(FW.x, ground);
    // Steering axis: FORK_OFFSET behind the axle, square to the axis.
    const ax = FW.x - FORK_OFFSET * Math.cos(e);
    const ay = FW.y - FORK_OFFSET * Math.sin(e);
    const tg = (ground - ay) / uy;
    const gx = ax + ux * tg;
    const axisAt = (l: number): THREE.Vector3 => P(ax + ux * l, ay + uy * l);
    const top = 560;

    arrowDefs(c.overlay as SVGSVGElement, 'sbst', RED);
    const groundL = line(c.overlay, 0, 0, 0, 0, { stroke: INK, 'stroke-width': 2 });
    const axisL = line(c.overlay, 0, 0, 0, 0, { stroke: RED, 'stroke-width': 1.6, 'stroke-dasharray': '12 4 2 4' });
    const vert = line(c.overlay, 0, 0, 0, 0, { stroke: PENCIL, 'stroke-width': 1.2, 'stroke-dasharray': '4 4' });
    const arc = svg('path', { fill: 'none', stroke: RED, 'stroke-width': 1.8 }, c.overlay);
    const offL = line(c.overlay, 0, 0, 0, 0, { stroke: BLUE, 'stroke-width': 2 });
    const trailL = line(c.overlay, 0, 0, 0, 0, { stroke: RED, 'stroke-width': 2.2, 'marker-start': 'url(#ah-sbst)', 'marker-end': 'url(#ah-sbst)' });
    const dotC = svg('circle', { r: 3.5, fill: INK }, c.overlay);
    const dotG = svg('circle', { r: 3.5, fill: RED }, c.overlay);
    const angTxt = halo(text(c.overlay, 0, 0, `ε = ${fmt(RAKE_DEG, 1)}°`, { size: 15, color: RED, anchor: 'start' }));
    const trailTxt = halo(text(c.overlay, 0, 0, `t = ${fmt(TRAIL)} mm`, { size: 15, color: RED }));
    const offTxt = halo(text(c.overlay, 0, 0, `e = ${FORK_OFFSET} mm`, { size: 12, color: BLUE, anchor: 'start' }));
    pin(c, axisAt(top + 20), T('ос на кормилото', 'steering axis'), { color: RED, size: 12, anchor: 'end', dx: -6 });

    // Inset: how the trail changes with the rake (same offset and tyre).
    const IX = 262;
    const IY = 40;
    const IW = 112;
    const IH = 70;
    svg('rect', { x: IX - 6, y: IY - 8, width: IW + 14, height: IH + 30, rx: 4, fill: '#fffdf6', opacity: 0.92, stroke: PENCIL, 'stroke-width': 0.8 }, c.overlay);
    const tOf = (eDeg: number): number => (F_ROLL * Math.sin(eDeg * deg) - FORK_OFFSET) / Math.cos(eDeg * deg);
    const ix = (eDeg: number): number => IX + ((eDeg - 18) / 14) * IW;
    const iy = (t: number): number => IY + IH - ((t - 40) / 140) * IH;
    const pts: [number, number][] = [];
    for (let a = 18; a <= 32; a += 0.5) pts.push([ix(a), iy(tOf(a))]);
    svg('path', { d: pathOf(pts), fill: 'none', stroke: RED, 'stroke-width': 1.8 }, c.overlay);
    line(c.overlay, IX, IY + IH, IX + IW, IY + IH, { 'stroke-width': 1 });
    line(c.overlay, IX, IY, IX, IY + IH, { 'stroke-width': 1 });
    text(c.overlay, IX + 4, IY + 4, 't(ε)', { size: 11, anchor: 'start', color: RED });
    for (const a of [20, 25, 30]) text(c.overlay, ix(a), IY + IH + 11, `${a}°`, { size: 8.5, weight: 600, color: PENCIL });
    svg('circle', { cx: ix(RAKE_DEG), cy: iy(TRAIL), r: 3, fill: INK }, c.overlay);
    const iDot = svg('circle', { r: 4, fill: RED, stroke: '#fff', 'stroke-width': 1 }, c.overlay);
    const iTxt = text(c.overlay, IX + IW, IY + 4, '', { size: 10, anchor: 'end', weight: 600 });
    const iNote = text(c.overlay, IX + IW / 2, IY + IH + 21, '', { size: 9.5, weight: 600, color: PENCIL });

    const target = P(FW.x - 40, 400, 0);
    const dir = new THREE.Vector3(0.0, 0.03, 1).normalize();
    return (t, dt) => {
      turn(s, dt, 40);
      c.view(target, dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.12 * Math.sin(t * 0.3)), 96);
      const g0 = c.project(P(FW.x - 520, ground));
      const g1 = c.project(P(FW.x + 420, ground));
      setLine(groundL, g0, g1);
      const G = c.project(P(gx, ground));
      const C = c.project(contact);
      const A = c.project(axisAt(top));
      setLine(axisL, G, A);
      const H = c.project(axisAt(top - 120));
      setLine(vert, H, [H[0], H[1] - 70]);
      const r = 52;
      const aAxis = Math.atan2(A[1] - H[1], A[0] - H[0]) / deg;
      arc.setAttribute('d', arcPath(H[0], H[1], r, aAxis, -90));
      move(angTxt, H[0] + 8, H[1] - r + 4);
      setLine(trailL, [C[0], C[1] + 14], [G[0], G[1] + 14]);
      move(trailTxt, (C[0] + G[0]) / 2, C[1] + 34);
      dotC.setAttribute('cx', C[0].toFixed(1));
      dotC.setAttribute('cy', C[1].toFixed(1));
      dotG.setAttribute('cx', G[0].toFixed(1));
      dotG.setAttribute('cy', G[1].toFixed(1));
      const W = c.project(P(FW.x, FW.y));
      const O = c.project(P(ax, ay));
      setLine(offL, W, O);
      move(offTxt, W[0] + 8, W[1] + 16);
      // Inset sweep.
      const ed = RAKE_DEG + 6 * Math.sin(t * 0.6);
      iDot.setAttribute('cx', ix(ed).toFixed(1));
      iDot.setAttribute('cy', iy(tOf(ed)).toFixed(1));
      iTxt.textContent = `${fmt(ed, 1)}° → ${fmt(tOf(ed))} mm`;
      iNote.textContent = ed > RAKE_DEG + 1 ? T('по-стабилно', 'steadier') : ed < RAKE_DEG - 1 ? T('по-пъргаво', 'quicker') : T('моделът', 'the model');
    };
  });
}

// ------------------------------------------------------------------ Fig. 5 – load transfer when braking

export function brakingFig(host: HTMLElement): IllustrationHandle {
  return figure3d(host, (c) => {
    const s = bike(c);
    const groundY = RW.y - R_ROLL;
    const front = P(FW.x, FW.y - F_ROLL);
    // The bike pitches about its front contact patch: put it in a pivot there.
    const pivot = new THREE.Group();
    pivot.position.copy(front);
    s.root.position.copy(front).multiplyScalar(-1);
    c.scene.remove(s.root);
    pivot.add(s.root);
    c.scene.add(pivot);
    const mark = (x: number, y: number): THREE.Object3D => {
      const o = new THREE.Object3D();
      o.position.copy(P(x, y));
      s.root.add(o);
      return o;
    };
    const cgM = mark(RW.x + B_CG, groundY + H_CG);
    const rearM = mark(RW.x, groundY);
    const frontM = mark(FW.x, FW.y - F_ROLL);
    const wp = (o: THREE.Object3D): [number, number] => c.project(o.getWorldPosition(new THREE.Vector3()));

    const ov = c.overlay;
    const groundL = line(ov, 0, 0, 0, 0, { stroke: INK, 'stroke-width': 2 });
    const aW = overlayArrow(ov, INK, 'sbw');
    const aI = overlayArrow(ov, RED, 'sbi');
    const aF = overlayArrow(ov, BLUE, 'sbf');
    const aR = overlayArrow(ov, BLUE, 'sbr');
    const cgDot = svg('g', {}, ov);
    svg('circle', { r: 7, fill: '#fff', stroke: INK, 'stroke-width': 1.6 }, cgDot);
    svg('path', { d: 'M0 -7A7 7 0 0 1 7 0L0 0Z M0 7A7 7 0 0 1 -7 0L0 0Z', fill: INK }, cgDot);
    const cgTxt = halo(text(ov, 0, 0, T('ЦТ', 'CG'), { size: 13, anchor: 'end' }));
    const wTxt = halo(text(ov, 0, 0, 'm·g', { size: 13, anchor: 'start' }));
    const iTxt = halo(text(ov, 0, 0, 'm·a', { size: 13, color: RED, anchor: 'start' }));
    const fTxt = halo(text(ov, 0, 0, '', { size: 13, color: BLUE, anchor: 'start' }));
    const rTxt = halo(text(ov, 0, 0, '', { size: 13, color: BLUE, anchor: 'start' }));
    const head = halo(text(ov, 392, 24, '', { size: 14, anchor: 'end' }));
    const share = halo(text(ov, 392, 42, '', { size: 12, anchor: 'end', color: BLUE }));
    const warn = halo(text(ov, 392, 60, '', { size: 12.5, anchor: 'end', color: RED }));
    // Front / rear share bar.
    const BX = 12;
    const BY = 16;
    const BW = 120;
    svg('rect', { x: BX, y: BY, width: BW, height: 10, fill: '#fffdf6', stroke: PENCIL, 'stroke-width': 0.8 }, ov);
    const barF = svg('rect', { x: BX, y: BY, width: 0, height: 10, fill: BLUE, opacity: 0.8 }, ov);
    text(ov, BX, BY + 22, T('задно', 'rear'), { size: 10, anchor: 'start', color: PENCIL, weight: 600 });
    text(ov, BX + BW, BY + 22, T('предно', 'front'), { size: 10, anchor: 'end', color: PENCIL, weight: 600 });

    const W = MASS * G;
    const SC = 0.02; // px per N
    const A_MAX = 0.97 * STOPPIE_G;
    const target = P(720, 520, 0);
    const dir = new THREE.Vector3(0.04, 0.1, 1).normalize();
    const PER = 9;
    return (t, dt) => {
      // Ride in, brake harder and harder up to the stoppie limit, let go.
      const u = (t % PER) / PER;
      const a = A_MAX * (u < 0.15 ? 0 : u < 0.7 ? smooth((u - 0.15) / 0.55) : u < 0.82 ? 1 : 1 - smooth((u - 0.82) / 0.18));
      const rpm = 120 * (1 - 0.75 * (u < 0.15 ? 0 : smooth((u - 0.15) / 0.67)));
      turn(s, dt, rpm);
      // Fork dive and the rear rising as it unloads (exaggerated, so it can be seen).
      pivot.rotation.z = -(2.6 * deg) * (a / STOPPIE_G) ** 1.4;
      pivot.updateMatrixWorld(true);
      c.view(target, dir, 168);
      setLine(groundL, c.project(P(-500, groundY)), c.project(P(2000, groundY)));
      const l = wheelLoads(-a);
      const cg = wp(cgM);
      const rr = wp(rearM);
      const ff = wp(frontM);
      cgDot.setAttribute('transform', `translate(${cg[0].toFixed(1)} ${cg[1].toFixed(1)})`);
      move(cgTxt, cg[0] - 10, cg[1] - 8);
      aW([cg[0], cg[1] + 9], [cg[0], cg[1] + 9 + W * SC]);
      move(wTxt, cg[0] + 6, cg[1] + 9 + W * SC - 2);
      const li = MASS * G * a * SC;
      aI([cg[0] + 9, cg[1]], [cg[0] + 9 + Math.max(0.5, li), cg[1]]);
      move(iTxt, cg[0] + 14 + li, cg[1] - 8);
      iTxt.setAttribute('opacity', a > 0.08 ? '1' : '0');
      aF([ff[0], ff[1]], [ff[0], ff[1] - Math.max(0.5, l.front * SC)]);
      aR([rr[0], rr[1]], [rr[0], rr[1] - Math.max(0.5, l.rear * SC)]);
      move(fTxt, ff[0] + 8, ff[1] - l.front * SC + 10);
      move(rTxt, rr[0] + 8, rr[1] - Math.max(0, l.rear) * SC + 10);
      fTxt.textContent = `N₁ = ${fmt(l.front / 1000, 2)} kN`;
      rTxt.textContent = `N₂ = ${fmt(Math.max(0, l.rear) / 1000, 2)} kN`;
      head.textContent = `a = ${fmt(a, 2)} g · ΔN = ${fmt(Math.abs(l.transfer) / 1000, 2)} kN`;
      share.textContent = `${T('предно', 'front')} ${fmt((l.front / W) * 100)}% · ${T('задно', 'rear')} ${fmt((Math.max(0, l.rear) / W) * 100)}%`;
      barF.setAttribute('x', (BX + BW * (1 - l.front / W)).toFixed(1));
      barF.setAttribute('width', (BW * (l.front / W)).toFixed(1));
      warn.textContent = l.rear < 0.2 * W ? T('задното колело олеква!', 'the rear wheel goes light!') : '';
    };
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
  const air = (v: number): number => (0.5 * RHO * CDA * (v / 3.6) ** 3) / 1000;
  const roll = (v: number): number => (C_ROLL * MASS * G * (v / 3.6)) / 1000;
  // Stacked: rolling resistance at the bottom, air drag on top of it.
  const vs: number[] = [];
  for (let v = 0; v <= 340; v += 4) if (roll(v) + air(v) <= P_MAX + 12) vs.push(v);
  const vEnd = vs[vs.length - 1];
  const rollPts = vs.map((v) => [p.x(v), p.y(roll(v))] as [number, number]);
  const needPts = vs.map((v) => [p.x(v), p.y(roll(v) + air(v))] as [number, number]);
  svg('path', { d: `${pathOf(needPts)}L${[...rollPts].reverse().map(([a, b]) => `${a.toFixed(1)} ${b.toFixed(1)}`).join('L')}Z`, fill: BLUE, opacity: 0.16 }, root);
  svg('path', { d: `${pathOf(rollPts)}L${p.x(vEnd)} ${p.y(0)}L${p.x(0)} ${p.y(0)}Z`, fill: PENCIL, opacity: 0.25 }, root);
  svg('path', { d: pathOf(needPts), fill: 'none', stroke: INK, 'stroke-width': 2.4 }, root);
  text(root, p.x(266), p.y(28), T('въздух', 'air'), { size: 11, color: BLUE, anchor: 'start' });
  text(root, p.x(170), p.y(0) - 4, T('гуми', 'tyres'), { size: 9.5, color: PENCIL, anchor: 'start', weight: 600 });
  const have: [number, number][] = [];
  for (let v = speedKmh(4000, GEARS.length - 1) + 0.5; v <= V_REV; v += 2) have.push([p.x(v), p.y(powerAtWheel(v, GEARS.length - 1) / 1000)]);
  svg('path', { d: pathOf(have), fill: 'none', stroke: ORANGE, 'stroke-width': 2.6 }, root);
  text(root, p.x(150), p.y(powerAtWheel(150, GEARS.length - 1) / 1000) - 10, T('налична в 6-та', 'available in 6th'), { size: 11.5, color: ORANGE });
  line(root, p.x(V_REV), p.y(0), p.x(V_REV), p.y(P_MAX), { stroke: RED, 'stroke-width': 1.4, 'stroke-dasharray': '6 4' });
  text(root, p.x(V_REV) - 4, p.y(P_MAX) + 12, `${fmt(N_RED)} min⁻¹`, { size: 10.5, color: RED, anchor: 'end' });
  // Top speed at the rev limiter: what is left over is the reserve.
  svg('circle', { cx: p.x(V_REV), cy: p.y(powerNeeded(V_REV) / 1000), r: 4, fill: RED }, root);
  text(root, p.x(V_REV) - 8, p.y(powerNeeded(V_REV) / 1000) - 10, `v max ≈ ${fmt(V_REV)} km/h`, { size: 11, color: RED, anchor: 'end' });

  const cursor = line(root, 0, 0, 0, 0, { stroke: INK, 'stroke-width': 1, 'stroke-dasharray': '2 3' });
  const dot = svg('circle', { r: 5.5, fill: RED, stroke: '#fff', 'stroke-width': 1.5 }, root);
  const info = text(root, p.x(8), 52, '', { size: 14, anchor: 'start' });
  const info2 = text(root, p.x(8), 70, '', { size: 11.5, anchor: 'start', color: BLUE, weight: 600 });
  const info3 = text(root, p.x(8), 86, '', { size: 11.5, anchor: 'start', color: PENCIL, weight: 600 });
  text(root, p.x(8), 102, `c·A = ${fmt(CDA, 2)} m²`, { size: 11, anchor: 'start', color: PENCIL, weight: 600 });
  return animated(root, (t) => {
    const v = 40 + (V_REV - 40) * ((1 - Math.cos(t * 0.5)) / 2);
    const pw = powerNeeded(v) / 1000;
    dot.setAttribute('cx', p.x(v).toFixed(1));
    dot.setAttribute('cy', p.y(pw).toFixed(1));
    setLine(cursor, [p.x(v), p.y(0)], [p.x(v), p.y(pw)]);
    info.textContent = `${fmt(v)} km/h → ${fmt(pw)} kW`;
    const s = v / 3.6;
    info2.textContent = `${T('въздух', 'air')} ${fmt(air(v), 1)} kW · F = ${fmt(0.5 * RHO * CDA * s * s)} N`;
    info3.textContent = `${T('гуми', 'tyres')} ${fmt(roll(v), 1)} kW`;
  });
}
