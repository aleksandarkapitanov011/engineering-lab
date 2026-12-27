/**
 * Animated figures of the screw jack notebook, drawn with the jack itself (the parts of the Model tab): the thread
 * as a wedge rolled round the screw while the lever goes round, the load and the hand with the two torques they
 * meet, the efficiency against the lead angle and what a thread that does not lock would do, the nut cut open with
 * the flanks that carry the load, the stress in the screw and the lever at full lift, and the screw as a column whose
 * slenderness grows as it climbs; then the pages of the Model-tab tools: the lever as a beam on the two edges of the
 * hole (forces.ts), the load leaving the screw through the nut (stress.ts). Every number comes from params.ts.
 */
import * as THREE from 'three';
import type { IllustrationHandle } from '../../core/types';
import { columnBuckling, screwEfficiency } from '../../core/engineering';
import { svg } from '../../ui/illus';
import { BLUE, GREEN, INK, ORANGE, PENCIL, RED, T, V, card, fmt, frame, inkPlot, line, modelFigure, pathOf, ramp, setLine, text, toolArrows, type ModelFig } from '../common/notebook3d';
import { jackForces } from './forces';
import { jackFields } from './stress';
import { screwJack as jack } from './index';
import { ARM, CAP, CFG0, CYCLE, D0, E_STEEL, HAND_MAX, LEVER, LIFT, LOAD, NUT, NUT_Z, SCREW, SCREW_STEEL, LEVER_STEEL, TETMAJER_LINE, THREAD, Y, cycleAt, screwJack } from './params';

const model = () => jack;
const TAU = Math.PI * 2;
const NUT_MID = (NUT.y0 + NUT.y1) / 2;
const TWO = screwJack({ ...CFG0, starts: 2 });

/** The world point of a part at a point of its own frame (after the scene has been updated). */
function at(f: ModelFig, id: string, p: THREE.Vector3): THREE.Vector3 {
  const o = f.part(id);
  o.updateWorldMatrix(true, false);
  return o.localToWorld(p.clone());
}

/** Puts the screw at a number of turns up from the bottom (0 … CYCLE.up). */
function pose(f: ModelFig, turns: number): void {
  f.s.inputAngle = TAU * turns;
  f.turn(0);
}

const lift = (f: ModelFig): number => cycleAt(f.s.inputAngle).lift;

/** Which way the end of the lever moves at a turn θ of the screw when raising (about +y). */
const motion = (theta: number): THREE.Vector3 => V(-Math.sin(theta), 0, -Math.cos(theta));
/** +1 while the cycle raises the screw, −1 while it lowers it, 0 in the pauses. */
function sense(angle: number): number {
  const n = angle / TAU;
  const total = 2 * (CYCLE.up + CYCLE.hold);
  const u = ((n % total) + total) % total;
  return u < CYCLE.up ? 1 : u < CYCLE.up + CYCLE.hold ? 0 : u < 2 * CYCLE.up + CYCLE.hold ? -1 : 0;
}

// ------------------------------------------------------------------ 1. The thread is a wedge

export function wedgeFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, model, (f) => {
    const ov = f.c.overlay;
    card(ov, 232, 162, 162, 120);
    // The thread rolled out: one turn is a wedge π·d₂ long and P high, drawn to scale.
    const x0 = 248;
    const x1 = 380;
    const y0 = 238;
    const h = ((x1 - x0) * THREAD.P) / (Math.PI * THREAD.d2);
    svg('path', { d: pathOf([[x0, y0], [x1, y0], [x1, y0 - h], [x0, y0]]), fill: BLUE, opacity: 0.18, stroke: BLUE, 'stroke-width': 1.6 }, ov);
    text(ov, (x0 + x1) / 2, y0 + 14, `π·d₂ = ${fmt(Math.PI * THREAD.d2, 1)} mm`, { size: 10, color: PENCIL });
    text(ov, x1 + 2, y0 - h - 4, `P = ${THREAD.P}`, { size: 10, anchor: 'end', color: BLUE });
    text(ov, x0 + 30, y0 - 4, `φ = ${fmt(D0.phi, 2)}°`, { size: 10.5, anchor: 'start', color: RED });
    text(ov, 313, 180, T('една навивка, разгъната', 'one turn, rolled out'), { size: 11 });
    text(ov, 313, 196, 'tan φ = P / (π·d₂)', { size: 11, color: INK });
    const dot = svg('circle', { r: 3.6, fill: ORANGE, stroke: '#fff', 'stroke-width': 1.2 }, ov);
    text(ov, 313, 270, T('бута се по клина – товарът се качва', 'pushed up the wedge – the load climbs'), { size: 9, color: GREEN });
    const push = f.arrow(RED, 5);
    const up = f.arrow(BLUE, 5);
    const hPin = f.pin(() => V(-CAP.cupR - 8, Y.capTop + lift(f) - 14, 0), '', { anchor: 'end', size: 14, color: BLUE });
    const nPin = text(ov, 12, 286, '', { size: 13, anchor: 'start' });
    return (t, dt) => {
      f.turn(dt, 2400);
      const c = cycleAt(f.s.inputAngle);
      const u = (((c.turn / TAU) % 1) + 1) % 1;
      dot.setAttribute('cx', (x0 + u * (x1 - x0)).toFixed(1));
      dot.setAttribute('cy', (y0 - u * h).toFixed(1));
      // The hand pushes the end of the lever round; the cap rises 6 mm a turn.
      const tip = at(f, 'lever', V(LEVER.out - 20, 0, Y.lever));
      const way = sense(f.s.inputAngle);
      push.pushing(tip, motion(c.turn).multiplyScalar(way || 1), way ? 110 : 0.01);
      up.pushing(V(0, Y.capTop + c.lift + 60, 0), V(0, way < 0 ? -1 : 1, 0), way ? 50 : 0.01);
      hPin.textContent = `${fmt(c.lift, 0)} mm`;
      nPin.textContent = T(`${fmt(c.lift / THREAD.P, 1)} оборота · ${THREAD.P} mm на оборот`, `${fmt(c.lift / THREAD.P, 1)} turns · ${THREAD.P} mm a turn`);
      f.stage.textContent = T('1 · резбата е клин, навит на винта', '1 · the thread is a wedge wound round the screw');
      frame(f, V(120, 190, 0), V(0.55 + 0.1 * Math.sin(t * 0.25), 0.5, 1), 320, 0.05, -0.12);
    };
  });
}

// ------------------------------------------------------------------ 2. Load, hand and the two torques

export function torqueFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, model, (f) => {
    const ov = f.c.overlay;
    card(ov, 236, 150, 158, 138);
    // The torque of the hand split into the thread and the collar, as a bar.
    const bx = 250;
    const bw = 130;
    const k = bw / D0.Traise;
    svg('rect', { x: bx, y: 196, width: D0.thread.raise * k, height: 16, fill: BLUE, opacity: 0.75 }, ov);
    svg('rect', { x: bx + D0.thread.raise * k, y: 196, width: D0.Tcollar * k, height: 16, fill: ORANGE, opacity: 0.75 }, ov);
    text(ov, 315, 172, `T = ${fmt(D0.Traise, 1)} N·m`, { size: 13 });
    text(ov, bx, 228, T(`резба ${fmt(D0.thread.raise, 1)}`, `thread ${fmt(D0.thread.raise, 1)}`), { size: 10, anchor: 'start', color: BLUE });
    text(ov, bx + bw, 228, T(`пръстен ${fmt(D0.Tcollar, 1)}`, `collar ${fmt(D0.Tcollar, 1)}`), { size: 10, anchor: 'end', color: ORANGE });
    text(ov, 315, 252, T(`ръка: ${fmt(D0.hand, 0)} N на ${ARM} mm`, `hand: ${fmt(D0.hand, 0)} N at ${ARM} mm`), { size: 11, color: RED });
    text(ov, 315, 270, T(`(до ${HAND_MAX} N – по силите на човек)`, `(up to ${HAND_MAX} N – what a man can do)`), { size: 9, color: PENCIL });
    const load = f.arrow(BLUE, 5);
    const hand = f.arrow(RED, 5);
    f.pin(() => V(10, Y.capTop + lift(f) + 66, 0), `F = ${LOAD / 1000} kN`, { anchor: 'start', size: 15, color: BLUE });
    f.leader(() => V(NUT.collarR, NUT.y1, 0), T('триене в резбата', 'friction in the thread'), 110, -20, { color: BLUE });
    f.leader(() => V(CAP.cupR, Y.collar + lift(f) + 2, 0), T('триене под капачката', 'friction under the cap'), 110, -60, { color: ORANGE });
    return (t, dt) => {
      f.turn(dt, 1200);
      const c = cycleAt(f.s.inputAngle);
      load.pushing(V(0, Y.capTop + c.lift + 0.5, 0), V(0, -1, 0), 80);
      const tip = at(f, 'lever', V(LEVER.out - 20, 0, Y.lever));
      hand.pushing(tip, motion(c.turn), 40 + (60 * D0.hand) / HAND_MAX);
      f.stage.textContent = T('2 · моментът: резба + пръстен', '2 · the torque: thread + collar');
      frame(f, V(0, 220, 0), V(0.5 + 0.08 * Math.sin(t * 0.3), 0.45, 1), 240, 0.3, -0.05);
    };
  });
}

// ------------------------------------------------------------------ 3. Self-locking

export function lockingFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, model, (f) => {
    const ov = f.c.overlay;
    card(ov, 222, 26, 172, 160);
    const pl = inkPlot(ov, { x0: 248, x1: 380, y0: 160, y1: 52, xMax: 30, yMax: 100, xTicks: [0, 10, 20, 30], yTicks: [0, 50, 100], xLabel: 'φ, °', yLabel: 'η, %', size: 8.5 });
    svg('rect', { x: pl.x(0), y: pl.y(100), width: pl.x(D0.rho) - pl.x(0), height: pl.y(0) - pl.y(100), fill: GREEN, opacity: 0.14 }, ov);
    line(ov, pl.x(D0.rho), pl.y(0), pl.x(D0.rho), pl.y(100), { stroke: GREEN, 'stroke-width': 1, 'stroke-dasharray': '3 3' });
    text(ov, pl.x(D0.rho) + 3, pl.y(92), `ρ′ = ${fmt(D0.rho, 2)}°`, { size: 9, anchor: 'start', color: GREEN });
    const pts: [number, number][] = [];
    for (let i = 1; i <= 60; i++) {
      const phi = (30 * i) / 60;
      pts.push([pl.x(phi), pl.y(100 * screwEfficiency(phi, D0.rho).eta)]);
    }
    svg('path', { d: pathOf(pts), fill: 'none', stroke: BLUE, 'stroke-width': 2 }, ov);
    const one = svg('circle', { cx: pl.x(D0.phi), cy: pl.y(100 * D0.eff.eta), r: 4, fill: GREEN, stroke: '#fff', 'stroke-width': 1.2 }, ov);
    const two = svg('circle', { cx: pl.x(TWO.phi), cy: pl.y(100 * TWO.eff.eta), r: 4, fill: RED, stroke: '#fff', 'stroke-width': 1.2 }, ov);
    text(ov, pl.x(D0.phi) - 2, pl.y(100 * D0.eff.eta) + 14, T('1 заход', '1 start'), { size: 9, color: GREEN });
    text(ov, pl.x(TWO.phi) + 6, pl.y(100 * TWO.eff.eta) + 4, T('2 захода', '2 starts'), { size: 9, anchor: 'start', color: RED });
    const state = text(ov, 12, 270, '', { size: 14, anchor: 'start' });
    const why = text(ov, 12, 288, '', { size: 10, anchor: 'start', color: PENCIL });
    const load = f.arrow(BLUE, 5);
    // A loop of 16 s: 8 s with the real thread (the hand lets go, the screw stays), 8 s with a thread of two starts
    // (let go, it runs down by itself; drawn on the same screw).
    const top = CYCLE.up * 0.8;
    return (t) => {
      const u = (t % 16) / 16;
      const real = u < 0.5;
      const v = real ? u * 2 : (u - 0.5) * 2;
      const turns = real ? top : top * (1 - Math.min(1, Math.max(0, (v - 0.2) / 0.7)));
      pose(f, turns);
      load.pushing(V(0, Y.capTop + lift(f) + 0.5, 0), V(0, -1, 0), 60);
      one.setAttribute('r', real ? '5.5' : '3.5');
      two.setAttribute('r', real ? '3.5' : '5.5');
      state.textContent = real ? T('ръката пусна – винтът стои', 'the hand lets go – the screw stays') : T('2 захода: пусната – слиза сам', '2 starts: let go – it runs down');
      state.setAttribute('fill', real ? GREEN : RED);
      why.textContent = real ? T(`φ = ${fmt(D0.phi, 2)}° < ρ′ – триенето държи`, `φ = ${fmt(D0.phi, 2)}° < ρ′ – friction holds it`) : T(`φ = ${fmt(TWO.phi, 2)}° > ρ′ – товарът върти винта`, `φ = ${fmt(TWO.phi, 2)}° > ρ′ – the load turns the screw`);
      f.stage.textContent = T('3 · самоспиране: φ < ρ′', '3 · self-locking: φ < ρ′');
      frame(f, V(0, 250, 0), V(0.7, 0.35, 1), 280, 0.4, -0.12);
    };
  });
}

// ------------------------------------------------------------------ 4. The nut

export function nutFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, model, (f) => {
    f.section(true);
    f.keep(['body', 'nut', 'screw', 'nutScrew']);
    pose(f, 6);
    // The load goes from each flank of the screw into the nut: z equal arrows (the formula's assumption).
    const arrows = Array.from({ length: NUT_Z }, () => f.arrow(ORANGE, 1.2));
    const ov = f.c.overlay;
    card(ov, 250, 160, 144, 128);
    text(ov, 322, 182, 'p = F / (z·π·d₂·H₁)', { size: 12 });
    text(ov, 322, 204, `z = ${NUT_Z}, H₁ = ${THREAD.H1} mm`, { size: 10.5, color: PENCIL });
    text(ov, 322, 228, `p = ${fmt(D0.pNut, 2)} MPa`, { size: 15, color: ORANGE });
    text(ov, 322, 248, T(`бронз: до ${10} MPa`, `bronze: up to ${10} MPa`), { size: 10, color: GREEN });
    text(ov, 322, 272, T(`H = ${NUT.y1 - NUT.y0} mm = ${NUT_Z}·P`, `H = ${NUT.y1 - NUT.y0} mm = ${NUT_Z}·P`), { size: 10, color: PENCIL });
    f.leader(V(-NUT.collarR + 4, NUT.y1 - 4, 0), T('гайка CuSn12', 'nut CuSn12'), -40, -30);
    f.leader(V(-THREAD.d3 / 2 + 2, NUT.y0 - 20, 0), T('винт C45', 'screw C45'), -60, 20);
    return (t) => {
      const s = 0.5 + 0.5 * Math.sin(t * 2.2);
      for (let i = 0; i < NUT_Z; i++) {
        const y = NUT.y0 + THREAD.P * (i + 0.75);
        arrows[i].pushing(V(THREAD.d2 / 2 + 1.5, y, 0.5), V(0, -1, 0), 5 + 4 * s);
      }
      f.stage.textContent = T('4 · гайката носи товара с всички навивки', '4 · the nut carries the load on all its threads');
      frame(f, V(0, NUT_MID, 0), V(0.18, 0.1, 1), 62, 0.3, 0);
    };
  });
}

// ------------------------------------------------------------------ 5. Stress in the screw and the lever

export function strengthFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, model, (f) => {
    pose(f, CYCLE.up);
    const up = CYCLE.up * THREAD.P;
    const r3 = THREAD.d3 / 2;
    // The screw (the frame of the body 'screw': z up from the floor, the lift included): compression and torsion
    // between the nut and the head, growing through the nut as the threads hand the load over; the lever: bending
    // from the hand to the head.
    const screwField = (p: [number, number, number]): number => {
      const z = p[2];
      const share = z < NUT.y0 ? 0 : z < NUT.y1 ? (z - NUT.y0) / (NUT.y1 - NUT.y0) : 1;
      if (z > Y.head0 + up) return 0.4 * D0.sigma;
      const r = Math.min(r3, Math.hypot(p[0], p[1]));
      return share * Math.hypot(D0.sigma, Math.sqrt(3) * D0.tau * (r / r3));
    };
    const leverField = (p: [number, number, number]): number => {
      const x = p[0];
      if (x < SCREW.headR) return 0;
      return D0.sigmaLever * Math.max(0, (ARM - x) / (ARM - SCREW.headR)) * Math.min(1, Math.abs(p[1]) / LEVER.r);
    };
    f.stress(new Map([['screw', screwField], ['lever', leverField]]), LEVER_STEEL.Re);
    const ov = f.c.overlay;
    card(ov, 236, 150, 158, 138);
    text(ov, 315, 170, T('винт (над гайката)', 'screw (above the nut)'), { size: 11 });
    text(ov, 315, 188, `σ = ${fmt(D0.sigma, 0)}, τ = ${fmt(D0.tau, 0)} MPa`, { size: 10, color: PENCIL });
    text(ov, 315, 206, `σv = ${fmt(D0.sigmaV, 0)} MPa · S = ${fmt(D0.S, 1)}`, { size: 11, color: BLUE });
    text(ov, 315, 232, T('лост (при главата)', 'lever (at the head)'), { size: 11 });
    text(ov, 315, 250, `σ = ${fmt(D0.sigmaLever, 0)} MPa · S = ${fmt(D0.Slever, 2)}`, { size: 11, color: ORANGE });
    text(ov, 315, 274, T(`цвят: σ / ${LEVER_STEEL.Re} MPa`, `colour: σ / ${LEVER_STEEL.Re} MPa`), { size: 9, color: PENCIL });
    f.pin(V(-40, Y.head0 + up - 60, 0), `C45 · Re ${SCREW_STEEL.Re}`, { anchor: 'end', size: 12, color: PENCIL });
    return (t) => {
      f.stage.textContent = T('5 · натиск и усукване във винта, огъване в лоста', '5 · compression and torsion in the screw, bending in the lever');
      frame(f, V(170, 320, 0), V(0.35 + 0.25 * Math.sin(t * 0.25), 0.55, 1), 300, 0.15, -0.1);
    };
  });
}

// ------------------------------------------------------------------ 6. The screw as a column

export function bucklingFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, model, (f) => {
    const ov = f.c.overlay;
    card(ov, 218, 26, 176, 168);
    const pl = inkPlot(ov, { x0: 246, x1: 380, y0: 166, y1: 50, xMin: 40, xMax: 140, yMax: 400, xTicks: [40, 60, 89, 120, 140], yTicks: [0, 100, 200, 300, 400], xLabel: 'λ', yLabel: 'σ_k, MPa', size: 8 });
    const sk = (lambda: number): number => columnBuckling((lambda * THREAD.d3) / 8, THREAD.d3, 2, E_STEEL, TETMAJER_LINE).sigmaK;
    const pts: [number, number][] = [];
    for (let i = 0; i <= 50; i++) {
      const l = 40 + 2 * i;
      pts.push([pl.x(l), pl.y(sk(l))]);
    }
    svg('path', { d: pathOf(pts), fill: 'none', stroke: BLUE, 'stroke-width': 2 }, ov);
    line(ov, pl.x(40), pl.y(D0.sigma), pl.x(140), pl.y(D0.sigma), { stroke: RED, 'stroke-width': 1.2, 'stroke-dasharray': '4 3' });
    text(ov, pl.x(138), pl.y(D0.sigma) - 4, `σ = ${fmt(D0.sigma, 0)}`, { size: 9, anchor: 'end', color: RED });
    text(ov, pl.x(64), pl.y(330), T('Тетмайер', 'Tetmajer'), { size: 9, anchor: 'start', color: BLUE });
    text(ov, pl.x(104), pl.y(250), T('Ойлер', 'Euler'), { size: 9, anchor: 'start', color: BLUE });
    const dot = svg('circle', { r: 4.5, fill: ORANGE, stroke: '#fff', 'stroke-width': 1.2 }, ov);
    const read = text(ov, 12, 270, '', { size: 13, anchor: 'start' });
    const read2 = text(ov, 12, 288, '', { size: 10.5, anchor: 'start', color: PENCIL });
    const span = f.arrow(PENCIL, 1.6);
    const Lpin = f.pin(() => V(-CAP.cupR - 10, NUT_MID + 0.3 * (Y.capTop + lift(f) - NUT_MID), 0), '', { anchor: 'end', size: 14 });
    const load = f.arrow(BLUE, 5);
    return (t, dt) => {
      f.turn(dt, 3600);
      const h = lift(f);
      const free = Y.capTop + h - NUT_MID;
      const c = columnBuckling(free, THREAD.d3, 2, E_STEEL, TETMAJER_LINE);
      span.set(V(-CAP.cupR - 4, NUT_MID, 0), V(-CAP.cupR - 4, Y.capTop + h, 0));
      load.pushing(V(0, Y.capTop + h + 0.5, 0), V(0, -1, 0), 50);
      Lpin.textContent = `L = ${fmt(free, 0)}`;
      dot.setAttribute('cx', pl.x(c.lambda).toFixed(1));
      dot.setAttribute('cy', pl.y(c.sigmaK).toFixed(1));
      read.textContent = `L_k = 2·L = ${fmt(2 * free, 0)} mm · λ = ${fmt(c.lambda, 0)}`;
      read2.textContent = T(`σ_k = ${fmt(c.sigmaK, 0)} MPa · сигурност ${fmt(c.sigmaK / D0.sigma, 1)}`, `σ_k = ${fmt(c.sigmaK, 0)} MPa · safety ${fmt(c.sigmaK / D0.sigma, 1)}`);
      f.stage.textContent = T('6 · колкото по-високо, толкова по-строен', '6 · the higher, the more slender');
      frame(f, V(0, 260, 0), V(0.75, 0.3, 1), 260, 0.4, 0.05);
      void t;
    };
  });
}

// ------------------------------------------------------------------ 7. The lever is a beam

/** A small ink arrow on the overlay from (x, y0) to (x, y1). */
function inkArrow(ov: SVGSVGElement, x: number, y0: number, y1: number, color: string): void {
  const s = Math.sign(y1 - y0);
  line(ov, x, y0, x, y1 - 4 * s, { stroke: color, 'stroke-width': 2 });
  svg('path', { d: pathOf([[x - 4, y1 - 7 * s], [x, y1], [x + 4, y1 - 7 * s]]), fill: color, stroke: color, 'stroke-width': 1 }, ov);
}

export function leverFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, model, (f) => {
    pose(f, 0);
    const full = jackForces(D0, 1);
    const draw = toolArrows(f, (a) => a.group === 'lever', { maxLen: 70, width: 2.4, ref: full.R1, labels: false });
    const ov = f.c.overlay;
    // The lever drawn as a beam: the far edge, the near edge and the hand, with its bending moment under it.
    card(ov, 6, 186, 388, 108);
    const a = CFG0.arm;
    const r = SCREW.headR;
    const X = (x: number): number => 40 + ((x + r) / (a + r)) * 330;
    const yb = 222;
    svg('rect', { x: X(-r), y: yb - 3, width: X(a) - X(-r), height: 6, rx: 3, fill: '#c9ced6', stroke: INK, 'stroke-width': 1 }, ov);
    svg('rect', { x: X(-r), y: yb - 8, width: X(r) - X(-r), height: 16, fill: 'none', stroke: PENCIL, 'stroke-width': 1, 'stroke-dasharray': '3 2' }, ov);
    inkArrow(ov, X(-r), yb - 28, yb - 5, ORANGE);
    inkArrow(ov, X(r), yb + 26, yb + 5, ORANGE);
    inkArrow(ov, X(a) - 4, yb - 28, yb - 5, GREEN);
    const mPts: [number, number][] = [[X(-r), yb + 34], [X(r), yb + 64], [X(a), yb + 34]];
    svg('path', { d: `${pathOf(mPts)}Z`, fill: ORANGE, opacity: 0.22, stroke: ORANGE, 'stroke-width': 1.2 }, ov);
    line(ov, X(-r), yb + 34, X(a), yb + 34, { stroke: PENCIL, 'stroke-width': 1 });
    const r2 = text(ov, X(-r) + 7, yb - 20, '', { size: 10.5, anchor: 'start', color: ORANGE });
    const r1 = text(ov, X(r) + 6, yb + 22, '', { size: 10.5, anchor: 'start', color: ORANGE });
    const fh = text(ov, X(a) - 10, yb - 18, '', { size: 10.5, anchor: 'end', color: GREEN });
    const mm = text(ov, X(r) + 10, yb + 60, '', { size: 10.5, anchor: 'start', color: ORANGE });
    text(ov, X(r) + 5, yb - 7, T(`отвор ø${2 * r}`, `hole ø${2 * r}`), { size: 9, anchor: 'start', color: PENCIL });
    text(ov, (X(r) + X(a)) / 2 + 20, yb - 7, `a = ${a} mm`, { size: 9, color: PENCIL });
    text(ov, 386, 288, 'M = F_h·(a − r)', { size: 10, anchor: 'end', color: INK });
    f.pin(() => at(f, 'lever', V(LEVER.out - 20, 0, Y.lever)), 'F_h', { size: 13, color: GREEN, anchor: 'start', dx: 6 });
    let tick = 0;
    return (t) => {
      f.turn(0);
      // The load swells to the rating and back: the hand and the two edges follow it.
      const u = (t + 3) % 12;
      const k = u < 5 ? ramp(0, 5, u) : u < 9 ? 1 : 1 - ramp(9, 12, u);
      const load = 5 + 25 * k;
      const j = screwJack({ ...CFG0, load: 1000 * load });
      const q = jackForces(j, 1);
      if (tick++ % 2 === 0) draw(jack.forces!.evaluate({ load, sense: 1 }, 0).arrows);
      r2.textContent = `R₂ = ${fmt(q.R2, 0)} N`;
      r1.textContent = `R₁ = ${fmt(q.R1, 0)} N`;
      fh.textContent = `F_h = ${fmt(q.hand, 0)} N`;
      mm.textContent = T(`M = ${fmt(j.Mlever, 0)} N·m при главата`, `M = ${fmt(j.Mlever, 0)} N·m at the head`);
      f.stage.textContent = T(`7 · ${fmt(load, 0)} kN: ръбовете носят ${fmt(q.R1 / q.hand, 0)} пъти ръката`, `7 · ${fmt(load, 0)} kN: the edges carry ${fmt(q.R1 / q.hand, 0)} times the hand`);
      frame(f, V(250, Y.lever, 0), V(0.2 + 0.04 * Math.sin(t * 0.3), 1, 0.7), 300, 0, 0.28);
    };
  });
}

// ------------------------------------------------------------------ 8. The path of the load through the screw

export function pathFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, model, (f) => {
    f.section(true);
    f.keep(['body', 'nut', 'nutScrew', 'screw', 'cap', 'capScrew', 'stopWasher', 'stopScrew']);
    const ov = f.c.overlay;
    card(ov, 250, 26, 144, 236);
    const zMin = NUT.y0 - 50;
    const zMax = Y.collar + LIFT + 10;
    const pl = inkPlot(ov, { x0: 278, x1: 380, y0: 240, y1: 44, xMax: 100, yMin: zMin, yMax: zMax, xTicks: [0, 50, 100], yTicks: [], xLabel: 'σv, MPa', yLabel: 'z', size: 8.5 });
    const band = svg('rect', { x: pl.x(0), width: pl.x(100) - pl.x(0), fill: ORANGE, opacity: 0.14 }, ov);
    band.setAttribute('y', pl.y(NUT.y1).toFixed(1));
    band.setAttribute('height', (pl.y(NUT.y0) - pl.y(NUT.y1)).toFixed(1));
    text(ov, pl.x(98), pl.y((NUT.y0 + NUT.y1) / 2) + 3, T('гайка', 'nut'), { size: 9, anchor: 'end', color: ORANGE });
    const curve = svg('path', { fill: 'none', stroke: BLUE, 'stroke-width': 2.2 }, ov);
    const headMark = line(ov, 0, 0, 0, 0, { stroke: PENCIL, 'stroke-width': 1, 'stroke-dasharray': '3 2' });
    const headText = text(ov, pl.x(98), 0, T('глава', 'head'), { size: 9, anchor: 'end', color: PENCIL });
    text(ov, pl.x(D0.sigmaV) + 3, pl.y(zMax) + 12, `${fmt(D0.sigmaV, 0)}`, { size: 9, anchor: 'start', color: BLUE });
    const big = text(ov, 12, 270, '', { size: 13, anchor: 'start' });
    const small = text(ov, 12, 288, '', { size: 10, anchor: 'start', color: PENCIL });
    const load = f.arrow(BLUE, 5);
    let tick = 0;
    return (t, dt) => {
      // Up the whole lift in 9 s, a hold, and down again.
      const u = t % 14;
      const k = u < 9 ? ramp(0, 9, u) : u < 11 ? 1 : 1 - ramp(11, 14, u);
      pose(f, CYCLE.up * k);
      const h = lift(f);
      const m = jackFields(D0, h);
      if (tick++ % 3 === 0 || dt === 0) f.fields(jack.stress!.evaluate({ load: LOAD / 1000 }, 0, f.s.bodyAngles()).fields.filter((q) => q.partId !== 'lever'));
      const pts: [number, number][] = [];
      for (let i = 0; i <= 60; i++) {
        const z = zMin + ((m.head0 - 0.5 - zMin) * i) / 60;
        pts.push([pl.x(m.screwAt(z, THREAD.d3 / 2).sv), pl.y(z)]);
      }
      curve.setAttribute('d', pathOf(pts));
      setLine(headMark, [pl.x(0), pl.y(m.head0)], [pl.x(100), pl.y(m.head0)]);
      headText.setAttribute('y', (pl.y(m.head0) - 3).toFixed(1));
      load.pushing(V(0, Y.capTop + h + 0.5, 0), V(0, -1, 0), 60);
      big.textContent = T(`над гайката: σv = ${fmt(D0.sigmaV, 0)} MPa по ${fmt(m.head0 - NUT.y1, 0)} mm`, `above the nut: σv = ${fmt(D0.sigmaV, 0)} MPa over ${fmt(m.head0 - NUT.y1, 0)} mm`);
      small.textContent = T('в гайката навивките го предават – под нея нищо', 'in the nut the threads hand it over – nothing below it');
      f.stage.textContent = T('8 · товарът излиза от винта през гайката', '8 · the load leaves the screw through the nut');
      frame(f, V(0, 330, 0), V(0.22, 0.12, 1), 270, 0.42, -0.06);
    };
  });
}
