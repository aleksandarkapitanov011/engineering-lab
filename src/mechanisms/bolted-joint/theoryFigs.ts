/**
 * Animated figures of the bolted joint notebook, drawn with the joint itself (the parts of the Model tab, cut open):
 * the nut running along the real thread beside the ISO profile; the nut run on and tightened with the bolt and the
 * plates taking their stress and the torque split into its shares; the model's own working cycle with the load and
 * the joint diagram; the helix of the thread unrolled into an inclined plane; the overload and the fatigue on the
 * joint (common/studyFigs.ts). Every number comes from params.ts.
 */
import * as THREE from 'three';
import type { IllustrationHandle, StressField } from '../../core/types';
import { leadAngle, threadFrictionAngle, tighteningTorqueVdi } from '../../core/engineering';
import { svg } from '../../ui/illus';
import { rainbow } from '../../three/colormap';
import { BLUE, GREEN, INK, ORANGE, PENCIL, RED, T, V, card, fmt, frame, hand, inkPlot, line, modelFigure, pathOf, ramp, setLine, text, type ModelFig } from '../common/notebook3d';
import { boltedJoint } from './index';
import { BOLT, DKM, DEFAULT_CONFIG, MU, NUT, PLATE, THREAD, Y, analyse } from './params';
import { EXAGGERATION, cycleAt } from './motion';

const joint = () => boltedJoint;
const J = analyse(DEFAULT_CONFIG);
const TAU = Math.PI * 2;
const kN = (n: number, d = 1): string => fmt(n / 1000, d);

/** Turns and lifts the nut (it turns with its body on the Model tab; here the figure sets it). */
function nutAt(f: ModelFig, angle: number, lift: number): void {
  const p = f.s.parts.get('nut')!;
  p.content.rotation.z = angle;
  p.content.position.z = lift;
}

/** Stretches the bolt by `stretch` mm below its head (drawn × EXAGGERATION), as the Model tab's motion does. */
function stretchBolt(f: ModelFig, stretch: number): void {
  const c = f.s.parts.get('bolt')!.content;
  const anchor = Y.headUnder;
  const length = anchor - J.g.y.tip;
  const k = 1 + (stretch * EXAGGERATION) / length;
  c.scale.set(1, k, 1);
  c.position.set(0, anchor * (1 - k), 0);
}

/** The model's own stress field at a working load FA (N), every value scaled by `k` (e.g. while tightening). */
function paintAt(f: ModelFig, FA: number, k = 1, parts?: string[]): void {
  const fields: StressField[] = boltedJoint.stress!.evaluate({ FA }, 0, {}).fields.filter((q) => !parts || parts.includes(q.partId));
  f.stress(null);
  f.s.paintStress(
    new Map(
      fields.map((q) => [
        q.partId,
        (p: [number, number, number]) => {
          const u = Math.min(1.12, (k * q.stress(p)) / q.allowable);
          return rainbowOf(u);
        },
      ]),
    ),
  );
}
const rainbowOf = (u: number): [number, number, number] => rainbow(Math.max(0, u));

// ------------------------------------------------------------------ 1. The metric thread

export function threadFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, joint, (f) => {
    f.keep(['bolt', 'nut']);
    f.section(true);
    const rd = BOLT.d / 2;
    const yAt = -26;
    f.leader(V(-rd, yAt, 0), `d = ${fmt(BOLT.d, 0)} mm`, -46, -26, { color: RED });
    f.leader(V(-THREAD.d2 / 2, yAt - 2.2, 0), `d₂ = ${fmt(THREAD.d2, 3)}`, -46, 0, { color: BLUE });
    f.leader(V(-THREAD.d3 / 2, yAt - 4.4, 0), `d₃ = ${fmt(THREAD.d3, 3)}`, -46, 26, { color: GREEN });
    f.pin(() => V(-NUT.s / 2 - 2, Y.nutBottom + NUT.m / 2 + lift, 0), T('гайка', 'nut'), { size: 13, anchor: 'end', color: PENCIL });
    // The ISO profile on a card (drawn, not to scale).
    const ov = f.c.overlay;
    card(ov, 250, 168, 144, 120);
    const px = 64 / BOLT.pitch; // px a mm along the axis
    const yMaj = 202;
    const depth = ((BOLT.d - THREAD.d3) / 2) * px;
    const prof: [number, number][] = [];
    for (let i = -1; i <= 3; i++) {
      const x = 262 + i * BOLT.pitch * px;
      prof.push([x, yMaj], [x + (BOLT.pitch / 8) * px, yMaj], [x + (BOLT.pitch / 2 - BOLT.pitch / 8) * px, yMaj + depth], [x + (BOLT.pitch / 2 + BOLT.pitch / 8) * px, yMaj + depth]);
    }
    const clip = svg('clipPath', { id: 'bj-prof' }, svg('defs', {}, ov));
    svg('rect', { x: 254, y: 176, width: 136, height: 108 }, clip);
    const g = svg('g', { 'clip-path': 'url(#bj-prof)' }, ov);
    svg('path', { d: `${pathOf(prof)}L392 270L250 270Z`, fill: '#dfe5ee', stroke: INK, 'stroke-width': 1.6 }, g);
    const yPitch = yMaj + depth * ((BOLT.d - THREAD.d2) / (BOLT.d - THREAD.d3));
    line(g, 250, yMaj, 394, yMaj, { stroke: RED, 'stroke-width': 1 });
    line(g, 250, yPitch, 394, yPitch, { stroke: BLUE, 'stroke-width': 1, 'stroke-dasharray': '4 3' });
    line(g, 250, yMaj + depth, 394, yMaj + depth, { stroke: GREEN, 'stroke-width': 1 });
    text(ov, 386, yMaj - 3, 'd', { size: 10, anchor: 'end', color: RED });
    text(ov, 386, yPitch - 3, 'd₂', { size: 10, anchor: 'end', color: BLUE });
    text(ov, 386, yMaj + depth + 11, 'd₃', { size: 10, anchor: 'end', color: GREEN });
    text(ov, 322, 186, `P = ${fmt(BOLT.pitch, 1)} mm · 60°`, { size: 11 });
    const turns = text(ov, 392, 44, '', { size: 15, anchor: 'end' });
    text(ov, 392, 62, `As = ${fmt(J.As, 1)} mm²`, { size: 12, anchor: 'end', color: PENCIL });
    let lift = 0;
    f.stage.textContent = T('един оборот = една стъпка', 'one turn = one pitch');
    return (t, dt) => {
      f.turn(dt);
      // The nut runs down and up again: one turn moves it by one pitch.
      lift = -4 * BOLT.pitch * (0.5 - 0.5 * Math.cos((TAU * t) / 10));
      const angle = (-lift / BOLT.pitch) * TAU;
      nutAt(f, angle, lift);
      turns.textContent = `${fmt(-lift / BOLT.pitch, 2)} ${T('об.', 'turns')} → ${fmt(-lift, 2)} mm`;
      frame(f, V(0, -31, 0), new THREE.Vector3(0.22 + 0.08 * Math.sin(t * 0.3), 0.16, 1), 17, 0.3, 0.05);
    };
  });
}

// ------------------------------------------------------------------ 2. The tightening torque

export function torqueFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, joint, (f) => {
    f.section(true);
    const c0 = cycleAt(J, 1.5);
    const ov = f.c.overlay;
    card(ov, 224, 30, 170, 168);
    const Tq = (F: number, mu: number): number => (F > 0 ? tighteningTorqueVdi(F, BOLT.pitch, THREAD.d2, mu, mu, DKM) : 0);
    const pl = inkPlot(ov, { x0: 252, x1: 380, y0: 172, y1: 52, xMax: 30, yMax: 70, xTicks: [0, 10, 20, 30], yTicks: [0, 35, 70], xLabel: 'Fv, kN', yLabel: 'T, N·m', size: 9 });
    const lines: [number, string][] = [
      [0.08, GREEN],
      [MU, BLUE],
      [0.16, ORANGE],
    ];
    for (const [mu, color] of lines) {
      svg('path', { d: pathOf([[pl.x(0), pl.y(0)], [pl.x(30), pl.y(Tq(30000, mu))]]), stroke: color, 'stroke-width': mu === MU ? 2.4 : 1.5, fill: 'none' }, ov);
      text(ov, Math.min(pl.x(30), pl.x((70 / Tq(30000, mu)) * 30)) - 2, Math.max(pl.y(70) + 9, pl.y(Tq(30000, mu)) - 4), `μ ${fmt(mu, 2)}`, { size: 9, anchor: 'end', color });
    }
    const dot = svg('circle', { r: 4.5, fill: RED, stroke: '#fff', 'stroke-width': 1.5 }, ov);
    // The shares of the torque.
    const sum = 0.16 * BOLT.pitch + 0.58 * MU * THREAD.d2 + (MU * DKM) / 2;
    const shares: [number, string, string][] = [
      [(0.16 * BOLT.pitch) / sum, RED, T('опъва', 'stretch')],
      [(0.58 * MU * THREAD.d2) / sum, BLUE, T('резба', 'thread')],
      [(MU * DKM) / 2 / sum, GREEN, T('под гайката', 'under nut')],
    ];
    card(ov, 224, 206, 170, 66);
    let x = 232;
    shares.forEach(([sh, color, name], i) => {
      const w = 154 * sh;
      svg('rect', { x, y: 216, width: w, height: 14, fill: color, opacity: 0.85 }, ov);
      text(ov, 232 + i * 56, 248, `${fmt(sh * 100, 0)} %`, { size: 10, anchor: 'start', color });
      text(ov, 232 + i * 56, 262, name, { size: 9, anchor: 'start', color });
      x += w;
    });
    // A curved arrow round the nut while it turns.
    const arc = svg('path', { fill: 'none', stroke: RED, 'stroke-width': 2.6, 'stroke-linecap': 'round' }, ov);
    const head = svg('path', { fill: RED }, ov);
    const big = text(ov, 14, 270, '', { size: 16, anchor: 'start' });
    const small = text(ov, 14, 288, '', { size: 12, anchor: 'start', color: PENCIL });
    return (t, dt) => {
      f.turn(dt);
      const u = t % 12;
      // Run on (0–4 s), tighten (4–7 s), hold, let go.
      const run = u < 4 ? -9 * (1 - ramp(0, 4, u)) : 0;
      const k = u < 4 ? 0 : u < 7 ? ramp(4, 7, u) : u < 10.5 ? 1 : 1 - ramp(10.5, 12, u);
      nutAt(f, (-run / BOLT.pitch) * TAU + c0.theta * k * 8, run);
      stretchBolt(f, (J.preload * k) / J.cBolt);
      if (Math.round(u * 20) % 3 === 0) paintAt(f, 0, k, ['bolt', 'nut', 'plateTop', 'plateBottom', 'washerTop', 'washerBottom']);
      const F = J.preload * k;
      dot.setAttribute('cx', pl.x(F / 1000).toFixed(1));
      dot.setAttribute('cy', pl.y(Tq(F, MU)).toFixed(1));
      big.textContent = `T = ${fmt(Tq(F, MU), 1)} N·m → Fv = ${kN(F)} kN`;
      small.textContent = u < 4 ? T('гайката се навива свободно', 'the nut runs on freely') : u < 10.5 ? T('след допира: болтът се опъва (×100)', 'after contact: the bolt stretches (×100)') : T('развиване', 'undoing');
      f.stage.textContent = u < 4 ? T('навиване', 'running on') : u < 7 ? T('затягане', 'tightening') : u < 10.5 ? `Fv = ${kN(J.preload)} kN` : T('разхлабване', 'loosening');
      frame(f, V(0, -18, 0), new THREE.Vector3(0.4 + 0.1 * Math.sin(t * 0.3), 0.3, 1), 50, 0.5, 0.08);
      // The arc in the figure: points round the nut, projected.
      const on = u >= 3.5 && u < 10.5;
      arc.setAttribute('opacity', on ? '1' : '0');
      head.setAttribute('opacity', on ? '1' : '0');
      if (on) {
        const r = NUT.s * 0.82;
        const yN = Y.nutBottom - 2;
        const pts: [number, number][] = [];
        for (let i = 0; i <= 24; i++) {
          const a = -0.6 + (i / 24) * 3.6;
          pts.push(f.c.project(V(r * Math.cos(a), yN, -r * Math.sin(a))));
        }
        arc.setAttribute('d', pathOf(pts));
        const [a, b] = [pts[pts.length - 2], pts[pts.length - 1]];
        const dx = b[0] - a[0];
        const dy = b[1] - a[1];
        const l = Math.hypot(dx, dy) || 1;
        const ux = dx / l;
        const uy = dy / l;
        head.setAttribute('d', `M${b[0] + ux * 8} ${b[1] + uy * 8}L${b[0] - uy * 5} ${b[1] + ux * 5}L${b[0] + uy * 5} ${b[1] - ux * 5}Z`);
      }
    };
  });
}

// ------------------------------------------------------------------ 3. The joint diagram

export function diagramFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, joint, (f) => {
    f.section(true);
    f.s.playMotion(boltedJoint.motions![0]);
    const ups = [f.arrow(RED, 1.5), f.arrow(RED, 1.5)];
    const downs = [f.arrow(RED, 1.5), f.arrow(RED, 1.5)];
    const ov = f.c.overlay;
    card(ov, 222, 30, 172, 186);
    // Bolt and plates as springs: the plates are stiffer, their line steeper.
    const fB = J.preload / J.cBolt;
    const fP = J.preload / J.cPlates;
    const xMax = (fB + fP) * 1.25;
    const fMax = J.preload * 1.9;
    const pl = inkPlot(ov, { x0: 240, x1: 382, y0: 196, y1: 50, xMax, yMax: fMax, xTicks: [], yTicks: [], xLabel: 'Δl', yLabel: 'F', size: 9 });
    svg('path', { d: pathOf([[pl.x(0), pl.y(0)], [pl.x(fMax / J.cBolt), pl.y(fMax)]]), stroke: BLUE, 'stroke-width': 2.4, fill: 'none' }, ov);
    svg('path', { d: pathOf([[pl.x(fB + fP), pl.y(0)], [pl.x(fB + fP - fMax / J.cPlates), pl.y(fMax)]]), stroke: GREEN, 'stroke-width': 2.4, fill: 'none' }, ov);
    text(ov, pl.x(fMax / J.cBolt) - 4, pl.y(fMax) + 12, T('болт', 'bolt'), { size: 9.5, anchor: 'end', color: BLUE });
    text(ov, pl.x(fB + fP - (fMax * 0.8) / J.cPlates) + 4, pl.y(fMax * 0.8), T('плочи', 'plates'), { size: 9.5, anchor: 'start', color: GREEN });
    line(ov, pl.x(fB), pl.y(J.preload), pl.x(0), pl.y(J.preload), { stroke: PENCIL, 'stroke-width': 0.8, 'stroke-dasharray': '3 3' });
    text(ov, pl.x(0) + 3, pl.y(J.preload) - 3, 'Fv', { size: 9.5, anchor: 'start', color: PENCIL });
    const fa = line(ov, 0, 0, 0, 0, { stroke: RED, 'stroke-width': 3 });
    const bDot = svg('circle', { r: 4, fill: BLUE, stroke: '#fff', 'stroke-width': 1.2 }, ov);
    const pDot = svg('circle', { r: 4, fill: GREEN, stroke: '#fff', 'stroke-width': 1.2 }, ov);
    const rows = [text(ov, 14, 252, '', { size: 13, anchor: 'start', color: RED }), text(ov, 14, 270, '', { size: 13, anchor: 'start', color: BLUE }), text(ov, 14, 288, '', { size: 13, anchor: 'start', color: GREEN })];
    const note = hand(ov, 392, 244, '', { size: 14, anchor: 'end', color: RED });
    return (t, dt) => {
      f.turn(dt);
      const c = cycleAt(J, f.s.motionTime() ?? 0);
      const gap = c.gap * EXAGGERATION;
      const len = 3 + c.FA * 0.00045;
      for (const [i, a] of ups.entries()) a.set(V(i ? 40 : -40, 0.5, 0), V(i ? 40 : -40, 0.5 + len, 0));
      for (const [i, a] of downs.entries()) a.set(V(i ? 40 : -40, -2 * PLATE.t - gap - 0.5, 0), V(i ? 40 : -40, -2 * PLATE.t - gap - 0.5 - len, 0));
      // The state on the diagram: the bolt at FS on its line, the plates at FK on theirs, FA between them.
      const xB = c.FS / J.cBolt;
      bDot.setAttribute('cx', pl.x(xB).toFixed(1));
      bDot.setAttribute('cy', pl.y(c.FS).toFixed(1));
      const xP = c.Fv > 0 ? (c.Fv / J.cBolt) * 1 + c.Fv / J.cPlates - c.FK / J.cPlates : 0;
      pDot.setAttribute('cx', pl.x(Math.min(xMax, xP + (fB + fP) - (c.Fv / J.cBolt + c.Fv / J.cPlates))).toFixed(1));
      pDot.setAttribute('cy', pl.y(c.FK).toFixed(1));
      setLine(fa, [pl.x(xB), pl.y(c.FK)], [pl.x(xB), pl.y(c.FS)]);
      fa.setAttribute('opacity', c.FA > 100 ? '1' : '0');
      rows[0].textContent = `FA = ${kN(c.FA)} kN`;
      rows[1].textContent = `${T('болт', 'bolt')} FS = ${kN(c.FS)} kN`;
      rows[2].textContent = `${T('плочи', 'plates')} FK = ${kN(c.FK)} kN`;
      note.textContent = c.gap > 0 ? T('плочите се разделиха!', 'the plates have parted!') : c.FA > 100 ? T('болтът поема само Φ·FA', 'the bolt takes only Φ·FA') : '';
      f.stage.textContent = c.FA > 100 ? T('работна сила', 'working load') : c.Fv > 0 ? T('стегнато', 'clamped') : T('разхлабено', 'loose');
      frame(f, V(0, -16, 0), new THREE.Vector3(0.3 + 0.08 * Math.sin(t * 0.3), 0.18, 1), 64, 0.5, 0.12);
    };
  });
}

// ------------------------------------------------------------------ 4. Why the nut holds: the unrolled thread

export function lockingFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, joint, (f) => {
    f.keep(['bolt'], ['nut']);
    const phi = leadAngle(BOLT.pitch, THREAD.d2);
    const rho = threadFrictionAngle(MU);
    const r2 = THREAD.d2 / 2 + 0.05;
    const y0 = J.g.y.tip + 3;
    const turns = 3;
    const helix = (a: number): THREE.Vector3 => V(r2 * Math.cos(a), y0 + (BOLT.pitch * a) / TAU, -r2 * Math.sin(a));
    const pts = Array.from({ length: 241 }, (_, i) => helix((i / 240) * turns * TAU));
    const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 480, 0.17, 8, false), new THREE.MeshBasicMaterial({ color: BLUE }));
    f.c.scene.add(tube);
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.55, 16, 12), new THREE.MeshBasicMaterial({ color: '#d23b2c' }));
    f.c.scene.add(bead);
    // The unrolled turn on a card: base π·d₂, rise P (angles true).
    const ov = f.c.overlay;
    card(ov, 196, 172, 198, 116);
    const x0 = 210;
    const x1 = 384;
    const yb = 262;
    const run = x1 - x0;
    const rise = run * Math.tan((phi * Math.PI) / 180);
    const riseRho = run * Math.tan((rho * Math.PI) / 180);
    line(ov, x0, yb, x1, yb, { 'stroke-width': 1.2 });
    svg('path', { d: `M${x0} ${yb}L${x1} ${yb - rise}L${x1} ${yb}Z`, fill: BLUE, 'fill-opacity': 0.15, stroke: BLUE, 'stroke-width': 2 }, ov);
    line(ov, x0, yb, x1, yb - riseRho, { stroke: RED, 'stroke-width': 1.5, 'stroke-dasharray': '5 3' });
    text(ov, x1 - 2, yb - riseRho - 4, `ρ′ = ${fmt(rho, 1)}°`, { size: 10, anchor: 'end', color: RED });
    text(ov, x1 - 2, yb + 12, `π·d₂ = ${fmt(Math.PI * THREAD.d2, 1)} mm`, { size: 9.5, anchor: 'end', color: PENCIL });
    text(ov, x0 + 44, yb - 4, `φ = ${fmt(phi, 1)}°`, { size: 10, anchor: 'start', color: BLUE });
    text(ov, x1 + 2, yb - rise / 2 + 3, 'P', { size: 9.5, anchor: 'start', color: BLUE });
    text(ov, 204, 186, T('една обиколка, разгъната', 'one turn, unrolled'), { size: 10.5, anchor: 'start' });
    const block = svg('rect', { width: 16, height: 9, fill: '#d23b2c', rx: 1.5 }, ov);
    const verdict = f.stage;
    text(ov, 392, 52, `φ < ρ′ → ${T('самозаключваща', 'self-locking')}`, { size: 12, anchor: 'end', color: GREEN });
    let shake = 0;
    return (t, dt) => {
      f.turn(dt);
      const u = t % 14;
      // Up the helix (tightening), rest (holds by itself), then vibration: it creeps back.
      const k = u < 5 ? ramp(0, 5, u) : u < 8 ? 1 : 1 - 0.35 * ramp(8, 13, u) - 0.65 * ramp(13, 14, u);
      shake = u >= 8 && u < 13 ? Math.sin(u * 60) * 0.6 : 0;
      const a = 0.15 * TAU + k * 2.2 * TAU;
      bead.position.copy(helix(a)).add(V(shake * 0.4, 0, 0));
      const along = (a - 0.15 * TAU) / (2.2 * TAU);
      const bx = x0 + 8 + along * (run - 30);
      const by = yb - (bx - x0) * Math.tan((phi * Math.PI) / 180);
      block.setAttribute('x', (bx - 8 + shake * 3).toFixed(1));
      block.setAttribute('y', (by - 9).toFixed(1));
      block.setAttribute('transform', `rotate(${(-phi).toFixed(2)} ${bx.toFixed(1)} ${by.toFixed(1)})`);
      verdict.textContent = u < 5 ? T('затягане – нагоре по наклона', 'tightening – up the slope') : u < 8 ? T('държи само', 'it holds by itself') : T('вибрации: триенето изчезва за миг', 'vibration: friction vanishes for an instant');
      verdict.setAttribute('fill', u < 8 ? INK : RED);
      frame(f, V(0, y0 + 4, 0), new THREE.Vector3(0.5 + 0.15 * Math.sin(t * 0.3), 0.32, 1), 11, 0.35, 0.2);
    };
  });
}
