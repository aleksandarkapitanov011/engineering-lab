/**
 * Animated figures of the shrink-fitted gear notebook, drawn with the model itself (the parts of the Model tab): the
 * gear held off its seat beside the tolerance zones of the bore and the shaft, the section painted with the Lamé
 * stresses beside their curves across the radius, the gear seen from the end with the tooth force against the
 * friction round the bore until it slips, the gear heated, slid on and cooled, the gear pressed on cold with the
 * force growing along the seat, and the oil pumped into the seat before the gear is pulled off. Every number comes
 * from params.ts.
 */
import * as THREE from 'three';
import type { IllustrationHandle } from '../../core/types';
import { axialFitForce, boreGrowth, hubStressAt, STEEL_ELASTIC } from '../../core/engineering';
import { svg } from '../../ui/illus';
import { BLUE, GREEN, INK, OIL as OIL_COLOR, ORANGE, PENCIL, RED, T, V, card, flowDots, fmt, frame, inkPlot, line, pathOf, polyPath, ramp, text, modelFigure, type ModelFig } from '../common/notebook3d';
import { pressFit } from './index';
import { D, GEAR, GEAR_STEEL, HEAT_MAX, HUB_D, HUB_L, J0, L_EFF, MU_PRESS, OIL, S_SLIP_REQUIRED, SHAFT_STEEL, UM_PER_MPA, Z, analyse } from './params';
import { failureTorques } from './overload';
import { EDGE_PEAK, fitStressFields } from './stress';
import { KINETIC } from './motion';

const model = () => pressFit;
const R = D / 2;
const RH = HUB_D / 2;

/** The world point of a part at a point of its own frame (after the scene has been updated). */
function at(f: ModelFig, id: string, p: THREE.Vector3): THREE.Vector3 {
  const o = f.part(id);
  o.updateWorldMatrix(true, false);
  return o.localToWorld(p.clone());
}

/** A point given from the shaft axis (x along it, y up), wherever the scene has lifted the model to stand on its floor. */
const onAxis = (f: ModelFig, x: number, y: number, z = 0): THREE.Vector3 => V(x, y + f.s.root.position.y, z);

/** A direction of a part's frame in the world. */
function dirOf(f: ModelFig, id: string, d: THREE.Vector3): THREE.Vector3 {
  return at(f, id, d).sub(at(f, id, V(0, 0, 0))).normalize();
}

/** Slides the gear along the shaft axis (mm, + towards the free end) and turns it on the seat (rad). */
function placeGear(f: ModelFig, off: number, turn = 0): void {
  const g = f.part('gear');
  g.position.z = off;
  g.rotation.z = turn;
}

// ------------------------------------------------------------------ 1. Interference

export function interferenceFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, model, (f) => {
    const ov = f.c.overlay;
    card(ov, 236, 118, 158, 170);
    // The zones on ø50 to scale: the bore H7 from 0 to +25 µm, the shaft s6 from +43 to +59 µm.
    const pl = inkPlot(ov, { x0: 262, x1: 382, y0: 262, y1: 144, xMax: 4, yMax: 70, xTicks: [], yTicks: [0, 25, 43, 59], xLabel: '', yLabel: 'µm', size: 8.5 });
    const zone = (x: number, lo: number, hi: number, fill: string): void => {
      svg('rect', { x: pl.x(x), y: pl.y(hi), width: pl.x(x + 1) - pl.x(x), height: pl.y(lo) - pl.y(hi), fill, opacity: 0.3, stroke: fill, 'stroke-width': 1.4 }, ov);
    };
    zone(0.5, J0.hole.lower, J0.hole.upper, BLUE);
    zone(2.5, J0.shaft.lower, J0.shaft.upper, ORANGE);
    text(ov, pl.x(1), pl.y(0) + 12, T('отвор H7', 'bore H7'), { size: 9.5, color: BLUE });
    text(ov, pl.x(3), pl.y(0) + 12, T('вал s6', 'shaft s6'), { size: 9.5, color: ORANGE });
    text(ov, 315, 134, T('ø50: валът е по-дебел от отвора', 'ø50: the shaft is thicker than the bore'), { size: 9.5 });
    // A bore and a shaft taken at random from the two zones: the interference between them.
    const bore = line(ov, 0, 0, 0, 0, { stroke: BLUE, 'stroke-width': 2.4 });
    const shaftL = line(ov, 0, 0, 0, 0, { stroke: ORANGE, 'stroke-width': 2.4 });
    const gap = line(ov, 0, 0, 0, 0, { stroke: RED, 'stroke-width': 1.4 });
    const dl = text(ov, pl.x(2), 0, '', { size: 11, color: RED });
    const read = text(ov, 12, 270, '', { size: 13, anchor: 'start' });
    text(ov, 12, 288, T(`δ = ${J0.fit.min} … ${J0.fit.max} µm, гладене ${J0.loss.toFixed(1)} µm`, `δ = ${J0.fit.min} … ${J0.fit.max} µm, smoothing ${J0.loss.toFixed(1)} µm`), { size: 10, anchor: 'start', color: PENCIL });
    f.leader(() => at(f, 'gear', V(0, RH - 4, -HUB_L / 2)), T('отвор ø50 H7', 'bore ø50 H7'), 30, -46, { color: BLUE });
    f.leader(() => at(f, 'shaft', V(0, R, -6)), T('седло ø50 s6', 'seat ø50 s6'), -40, -50, { color: ORANGE });
    return (t) => {
      placeGear(f, 78 + 6 * Math.sin(t * 0.6));
      f.turn(0);
      const b = J0.hole.lower + (J0.hole.upper - J0.hole.lower) * (0.5 + 0.5 * Math.sin(t * 0.73));
      const s = J0.shaft.lower + (J0.shaft.upper - J0.shaft.lower) * (0.5 + 0.5 * Math.sin(t * 1.13 + 1));
      bore.setAttribute('x1', pl.x(0.4).toFixed(1));
      bore.setAttribute('x2', pl.x(1.6).toFixed(1));
      bore.setAttribute('y1', pl.y(b).toFixed(1));
      bore.setAttribute('y2', pl.y(b).toFixed(1));
      shaftL.setAttribute('x1', pl.x(2.4).toFixed(1));
      shaftL.setAttribute('x2', pl.x(3.6).toFixed(1));
      shaftL.setAttribute('y1', pl.y(s).toFixed(1));
      shaftL.setAttribute('y2', pl.y(s).toFixed(1));
      gap.setAttribute('x1', pl.x(2).toFixed(1));
      gap.setAttribute('x2', pl.x(2).toFixed(1));
      gap.setAttribute('y1', pl.y(b).toFixed(1));
      gap.setAttribute('y2', pl.y(s).toFixed(1));
      dl.setAttribute('y', (pl.y((b + s) / 2) + 4).toFixed(1));
      dl.textContent = `δ ${fmt(s - b, 0)}`;
      read.textContent = T(`тази двойка: δ = ${fmt(s - b, 0)} µm`, `this pair: δ = ${fmt(s - b, 0)} µm`);
      f.stage.textContent = T('1 · стегнатост: валът е по-голям от отвора', '1 · interference: the shaft is larger than the bore');
      frame(f, onAxis(f, 30, 0, 0), V(0.75, 0.35, 1), 150, 0.3, -0.05);
    };
  });
}

// ------------------------------------------------------------------ 2. Pressure and the Lamé stresses

export function lameFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, model, (f) => {
    f.section(true);
    f.keep(['pedestal', 'shaft', 'gear', 'oilPlug']);
    // Tresca's equivalent σt − σr at the largest interference: in the hub by Lamé, in the solid shaft p everywhere
    // under the seat. The web and the rim beyond the hub are taken as unloaded (they are not in Lamé’s ring).
    const hubField = (p: [number, number, number]): number => {
      const r = Math.hypot(p[0], p[1]);
      if (r > RH + 0.5) return 0;
      const s = hubStressAt(J0.pMax, D, HUB_D, Math.min(RH, Math.max(R, r)));
      return (s.hoop - s.radial) / GEAR_STEEL.Re;
    };
    const shaftField = (p: [number, number, number]): number => (Math.abs(p[2]) <= HUB_L / 2 && Math.hypot(p[0], p[1]) <= R + 0.5 ? J0.pMax / SHAFT_STEEL.Re : 0);
    f.stress(new Map([['gear', hubField], ['shaft', shaftField]]), 1);
    const ov = f.c.overlay;
    card(ov, 226, 104, 168, 184);
    const pl = inkPlot(ov, { x0: 256, x1: 382, y0: 250, y1: 128, xMax: 45, yMin: -100, yMax: 200, xTicks: [0, 10, 25, 40], yTicks: [-100, 0, 100, 200], xLabel: 'r, mm', yLabel: 'σ, MPa', size: 8 });
    line(ov, pl.x(0), pl.y(0), pl.x(45), pl.y(0), { stroke: PENCIL, 'stroke-width': 1 });
    const hoop = svg('path', { fill: 'none', stroke: RED, 'stroke-width': 2 }, ov);
    const radial = svg('path', { fill: 'none', stroke: BLUE, 'stroke-width': 2 }, ov);
    const shaftLine = svg('path', { fill: 'none', stroke: BLUE, 'stroke-width': 2, 'stroke-dasharray': '4 2' }, ov);
    const hl = text(ov, 0, 0, '', { size: 9, anchor: 'start', color: RED });
    const pLabel = text(ov, pl.x(12), 0, '', { size: 9, color: BLUE });
    text(ov, pl.x(12), pl.y(150), T('вал', 'shaft'), { size: 9, color: PENCIL });
    text(ov, pl.x(34), pl.y(185), T('главина', 'hub'), { size: 9, color: PENCIL });
    line(ov, pl.x(R), pl.y(-100), pl.x(R), pl.y(200), { stroke: PENCIL, 'stroke-width': 0.8, 'stroke-dasharray': '4 2 1 2' });
    text(ov, 310, 276, T(`цвят: σt − σr / Re (${GEAR_STEEL.Re} и ${SHAFT_STEEL.Re})`, `colour: σt − σr / Re (${GEAR_STEEL.Re} and ${SHAFT_STEEL.Re})`), { size: 8.5, color: PENCIL });
    const read = text(ov, 12, 270, '', { size: 13, anchor: 'start' });
    const read2 = text(ov, 12, 288, '', { size: 10, anchor: 'start', color: PENCIL });
    return (t) => {
      f.turn(0);
      // The interference sweeps the whole fit, smallest to largest: the stresses grow with it.
      const u = 0.5 - 0.5 * Math.cos(t * 0.5);
      const eff = J0.effMin + u * (J0.effMax - J0.effMin);
      const p = eff / UM_PER_MPA;
      const hp: [number, number][] = [];
      const rp: [number, number][] = [];
      for (let i = 0; i <= 24; i++) {
        const r = R + ((RH - R) * i) / 24;
        const s = hubStressAt(p, D, HUB_D, r);
        hp.push([pl.x(r), pl.y(s.hoop)]);
        rp.push([pl.x(r), pl.y(s.radial)]);
      }
      hoop.setAttribute('d', pathOf(hp));
      radial.setAttribute('d', pathOf(rp));
      shaftLine.setAttribute('d', pathOf([[pl.x(0), pl.y(-p)], [pl.x(R), pl.y(-p)]]));
      const top = hubStressAt(p, D, HUB_D, R).hoop;
      hl.setAttribute('x', (pl.x(R) + 3).toFixed(1));
      hl.setAttribute('y', (pl.y(top) - 2).toFixed(1));
      hl.textContent = `σt ${fmt(top, 0)}`;
      pLabel.setAttribute('y', (pl.y(-p) - 4).toFixed(1));
      pLabel.textContent = `−p = −${fmt(p, 0)}`;
      read.textContent = T(`δ = ${fmt(eff, 1)} µm → p = ${fmt(p, 1)} MPa`, `δ = ${fmt(eff, 1)} µm → p = ${fmt(p, 1)} MPa`);
      read2.textContent = T(`p = δ / (d·K), ${fmt(UM_PER_MPA, 3)} µm на MPa`, `p = δ / (d·K), ${fmt(UM_PER_MPA, 3)} µm per MPa`);
      f.stage.textContent = T('2 · налягането разпъва главината и стиска вала', '2 · the pressure stretches the hub and squeezes the shaft');
      frame(f, onAxis(f, -15, 45, 0), V(0.3, 0.2, 1), 140, 0.36, 0);
    };
  });
}

// ------------------------------------------------------------------ 3. Torque by friction

export function torqueFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, model, (f) => {
    const ov = f.c.overlay;
    card(ov, 236, 178, 158, 110);
    // A gauge of the torque: the duty, the slip of the smallest fit and the margin asked between them.
    const g0 = 250;
    const g1 = 382;
    const tMax = 800;
    const gx = (v: number): number => g0 + ((g1 - g0) * v) / tMax;
    svg('rect', { x: g0, y: 236, width: g1 - g0, height: 12, fill: 'none', stroke: PENCIL, 'stroke-width': 0.8 }, ov);
    const bar = svg('rect', { x: g0, y: 236, width: 0, height: 12, fill: GREEN, opacity: 0.7 }, ov);
    for (const [v, c, lab] of [
      [J0.T, INK, 'T'],
      [S_SLIP_REQUIRED * J0.T, PENCIL, `${S_SLIP_REQUIRED.toFixed(1)}·T`],
      [J0.Tslip, RED, T('приплъзва', 'slips')],
    ] as [number, string, string][]) {
      line(ov, gx(v), 230, gx(v), 254, { stroke: c, 'stroke-width': 1.4 });
      text(ov, gx(v), lab === 'T' ? 226 : lab.includes('·') ? 266 : 226, lab, { size: 8.5, color: c });
    }
    text(ov, 315, 212, T('момент на вала, N·m', 'torque on the shaft, N·m'), { size: 10 });
    const val = text(ov, 315, 282, '', { size: 11 });
    const tooth = f.arrow(RED, 4);
    const grips = Array.from({ length: 8 }, () => f.arrow(BLUE, 2));
    const read = text(ov, 12, 270, '', { size: 13, anchor: 'start' });
    const read2 = text(ov, 12, 288, '', { size: 10, anchor: 'start', color: PENCIL });
    text(ov, 315, 196, T(`зъб: F_t = ${(J0.T / (GEAR.d / 2000) / 1000).toFixed(2)} kN на r ${GEAR.d / 2}`, `tooth: F_t = ${(J0.T / (GEAR.d / 2000) / 1000).toFixed(2)} kN at r ${GEAR.d / 2}`), { size: 9, color: RED });
    let slip = 0;
    let last = 0;
    return (t) => {
      f.turn(0);
      // 12 s: the torque climbs to the duty, holds, climbs to the slip of the smallest fit and past it – the gear
      // turns on the seat – then lets go.
      const u = (t % 12) / 12;
      const torque = u < 0.25 ? J0.T * ramp(0, 0.25, u) : u < 0.4 ? J0.T : u < 0.65 ? J0.T + (1.12 * J0.Tslip - J0.T) * ramp(0.4, 0.65, u) : u < 0.85 ? 1.12 * J0.Tslip : 1.12 * J0.Tslip * (1 - ramp(0.85, 1, u));
      const slipping = torque > J0.Tslip;
      if (u < last) slip = 0;
      last = u;
      if (slipping) slip += 0.012;
      placeGear(f, 0, slip);
      // The tooth force at the top of the pitch circle, square to the radius; the grip of the seat round the bore.
      const k = torque / J0.Tslip;
      const top = at(f, 'shaft', V(0, GEAR.d / 2, GEAR.b / 2));
      const tan = dirOf(f, 'shaft', V(-1, 0, 0));
      tooth.pushing(top, tan, 20 + 30 * Math.min(1.6, torque / J0.T));
      grips.forEach((a, i) => {
        const ang = (i / grips.length) * Math.PI * 2;
        const p = at(f, 'shaft', V(R * Math.cos(ang), R * Math.sin(ang), HUB_L / 2 + 1));
        const d = dirOf(f, 'shaft', V(Math.sin(ang), -Math.cos(ang), 0));
        a.pushing(p, d, slipping ? 4 : 2 + 12 * Math.min(1, k));
      });
      bar.setAttribute('width', (gx(Math.min(tMax, torque)) - g0).toFixed(1));
      bar.setAttribute('fill', slipping ? RED : torque > J0.T * 1.01 ? ORANGE : GREEN);
      val.textContent = `${fmt(torque, 0)} N·m`;
      read.textContent = slipping ? T('колелото се превърта на седлото', 'the gear turns on its seat') : T('триенето по отвора държи', 'the friction round the bore holds');
      read.setAttribute('fill', slipping ? RED : GREEN);
      read2.textContent = T(`T_пр = μ·p·π·d·L·d/2 = ${fmt(J0.Tslip, 0)} N·m (p мин ${fmt(J0.pMin, 1)} MPa)`, `T_slip = μ·p·π·d·L·d/2 = ${fmt(J0.Tslip, 0)} N·m (p min ${fmt(J0.pMin, 1)} MPa)`);
      f.stage.textContent = T('3 · моментът минава само чрез триене', '3 · the torque passes by friction alone');
      frame(f, onAxis(f, 0, 0, 0), V(1, 0.18, 0.3), 135, 0.32, -0.1);
    };
  });
}

// ------------------------------------------------------------------ 4. Heating

export function heatFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, model, (f) => {
    const ov = f.c.overlay;
    card(ov, 226, 104, 168, 184);
    const pl = inkPlot(ov, { x0: 254, x1: 382, y0: 250, y1: 128, xMin: 20, xMax: 260, yMax: 130, xTicks: [20, 100, 180, 260], yTicks: [0, 59, 109], xLabel: 'ϑ, °C', yLabel: 'µm', size: 8 });
    const grow = (temp: number): number => boreGrowth(D, temp);
    svg('path', { d: pathOf([[pl.x(20), pl.y(0)], [pl.x(260), pl.y(grow(260))]]), fill: 'none', stroke: RED, 'stroke-width': 2 }, ov);
    line(ov, pl.x(20), pl.y(J0.fit.max), pl.x(260), pl.y(J0.fit.max), { stroke: ORANGE, 'stroke-width': 1, 'stroke-dasharray': '3 3' });
    line(ov, pl.x(20), pl.y(J0.fit.max + D), pl.x(260), pl.y(J0.fit.max + D), { stroke: GREEN, 'stroke-width': 1, 'stroke-dasharray': '3 3' });
    text(ov, pl.x(26), pl.y(J0.fit.max) - 3, T('δ макс', 'δ max'), { size: 8.5, anchor: 'start', color: ORANGE });
    text(ov, pl.x(26), pl.y(J0.fit.max + D) - 3, T('+ хлабина 50 µm', '+ 50 µm play'), { size: 8.5, anchor: 'start', color: GREEN });
    line(ov, pl.x(J0.heat), pl.y(0), pl.x(J0.heat), pl.y(J0.fit.max + D), { stroke: PENCIL, 'stroke-width': 0.8 });
    line(ov, pl.x(HEAT_MAX), pl.y(0), pl.x(HEAT_MAX), pl.y(125), { stroke: RED, 'stroke-width': 0.8, 'stroke-dasharray': '2 2' });
    text(ov, pl.x(HEAT_MAX) - 2, pl.y(125) + 8, `≤ ${HEAT_MAX}`, { size: 8, anchor: 'end', color: RED });
    text(ov, 310, 276, 'Δd = α·d·(ϑ − 20 °C)', { size: 10 });
    const dot = svg('circle', { r: 4, fill: RED, stroke: '#fff', 'stroke-width': 1.2 }, ov);
    const read = text(ov, 12, 270, '', { size: 13, anchor: 'start' });
    const read2 = text(ov, 12, 288, '', { size: 10, anchor: 'start', color: PENCIL });
    let painted = -1;
    const paint = (temp: number): void => {
      const step = Math.round((temp - 20) / 15);
      if (step === painted) return;
      painted = step;
      if (step <= 0) f.stress(null);
      // A thermal picture: the hot gear against the cold shaft and pedestal.
      else f.stress(new Map<string, () => number>([['gear', () => (temp - 20) / (HEAT_MAX - 20)], ['shaft', () => 0], ['pedestal', () => 0]]), 1);
    };
    return (t) => {
      f.turn(0);
      // 14 s: heated off the shaft, slid on with play, cooled on the seat until it grips, held.
      const u = (t % 14) / 14;
      const temp = u < 0.35 ? 20 + (J0.heat - 20) * ramp(0, 0.33, u) : u < 0.55 ? J0.heat : u < 0.88 ? J0.heat - (J0.heat - 20) * ramp(0.55, 0.88, u) : 20;
      const off = u < 0.35 ? 90 : u < 0.55 ? 90 * (1 - ramp(0.37, 0.53, u)) : 0;
      placeGear(f, off);
      paint(temp);
      const g = grow(temp);
      dot.setAttribute('cx', pl.x(temp).toFixed(1));
      dot.setAttribute('cy', pl.y(g).toFixed(1));
      read.textContent =
        u < 0.35
          ? T(`нагрява се: ${fmt(temp, 0)} °C, отвор +${fmt(g, 0)} µm`, `heating: ${fmt(temp, 0)} °C, bore +${fmt(g, 0)} µm`)
          : u < 0.55
            ? T('по-голям от вала – влиза свободно', 'larger than the shaft – slides on freely')
            : u < 0.88
              ? T(`изстива на вала: ${fmt(temp, 0)} °C`, `cooling on the shaft: ${fmt(temp, 0)} °C`)
              : T('студено – стегнато до шийката', 'cold – gripping at the shoulder');
      read.setAttribute('fill', u < 0.55 ? RED : u < 0.88 ? ORANGE : GREEN);
      read2.textContent = T(`α = ${(STEEL_ELASTIC.alpha * 1e6).toFixed(0)}·10⁻⁶ 1/K: ${fmt(J0.fit.max + D, 0)} µm при ${fmt(J0.heat, 0)} °C`, `α = ${(STEEL_ELASTIC.alpha * 1e6).toFixed(0)}·10⁻⁶ 1/K: ${fmt(J0.fit.max + D, 0)} µm at ${fmt(J0.heat, 0)} °C`);
      f.stage.textContent = T('4 · нагрято колело влиза, изстинало стиска', '4 · heated the gear slides on, cooled it grips');
      frame(f, onAxis(f, 35, 5, 0), V(0.7, 0.35, 1), 165, 0.42, -0.05);
    };
  });
}

// ------------------------------------------------------------------ 5. Pressed on cold

export function pressFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, model, (f) => {
    f.keep(['pedestal', 'shaft', 'gear']);
    const ov = f.c.overlay;
    card(ov, 226, 104, 168, 184);
    const kN = (p: number, x: number): number => (x > 0 ? axialFitForce(p, D, x, MU_PRESS) / 1000 : 0);
    const pl = inkPlot(ov, { x0: 254, x1: 382, y0: 250, y1: 128, xMax: 60, yMax: 80, xTicks: [0, 20, 40, 57], yTicks: [0, 20, 40, 60, 80], xLabel: 'x, mm', yLabel: 'F, kN', size: 8 });
    svg('path', { d: `${pathOf([[pl.x(0), pl.y(0)], [pl.x(L_EFF), pl.y(kN(J0.pMax, L_EFF))], [pl.x(L_EFF), pl.y(kN(J0.pMin, L_EFF))]])}Z`, fill: ORANGE, opacity: 0.18 }, ov);
    svg('path', { d: pathOf([[pl.x(0), pl.y(0)], [pl.x(L_EFF), pl.y(kN(J0.pMax, L_EFF))]]), fill: 'none', stroke: RED, 'stroke-width': 2 }, ov);
    svg('path', { d: pathOf([[pl.x(0), pl.y(0)], [pl.x(L_EFF), pl.y(kN(J0.pMin, L_EFF))]]), fill: 'none', stroke: ORANGE, 'stroke-width': 1.4 }, ov);
    text(ov, pl.x(L_EFF) - 2, pl.y(kN(J0.pMax, L_EFF)) - 4, `${fmt(J0.pressForce / 1000, 0)} kN`, { size: 9, anchor: 'end', color: RED });
    text(ov, pl.x(L_EFF) - 2, pl.y(kN(J0.pMin, L_EFF)) + 11, `${fmt(J0.pressForceMin / 1000, 0)}`, { size: 9, anchor: 'end', color: ORANGE });
    text(ov, 310, 276, T(`F = μ·p·π·d·x, μ = ${MU_PRESS.toFixed(2)} с масло`, `F = μ·p·π·d·x, μ = ${MU_PRESS.toFixed(2)} oiled`), { size: 9.5 });
    const dot = svg('circle', { r: 4, fill: RED, stroke: '#fff', 'stroke-width': 1.2 }, ov);
    const ram = f.arrow(RED, 5);
    const read = text(ov, 12, 270, '', { size: 13, anchor: 'start' });
    text(ov, 12, 288, T(`на студено: ${fmt(J0.pressForce / 1000, 0)} kN накрая`, `cold: ${fmt(J0.pressForce / 1000, 0)} kN at the end`), { size: 10, anchor: 'start', color: PENCIL });
    return (t) => {
      f.turn(0);
      // 10 s: the gear is pushed along the seat at the largest interference, the force growing with the length in.
      const u = (t % 10) / 10;
      const travel = HUB_L * ramp(0.1, 0.8, u);
      placeGear(f, HUB_L - travel);
      f.turn(0);
      const x = Math.min(L_EFF, Math.max(0, travel - (HUB_L - L_EFF)));
      const F = kN(J0.pMax, x);
      ram.pushing(at(f, 'gear', V(0, RH - 10, HUB_L / 2 + 1)), dirOf(f, 'shaft', V(0, 0, -1)), 30 + F);
      dot.setAttribute('cx', pl.x(x).toFixed(1));
      dot.setAttribute('cy', pl.y(F).toFixed(1));
      read.textContent = T(`преса: ${fmt(F, 1)} kN при ${fmt(x, 0)} mm навътре`, `press: ${fmt(F, 1)} kN at ${fmt(x, 0)} mm in`);
      f.stage.textContent = T('5 · пресоване на студено', '5 · pressed on cold');
      frame(f, onAxis(f, 30, 10, 0), V(0.6, 0.35, 1), 150, 0.32, -0.05);
    };
  });
}

// ------------------------------------------------------------------ 6. Removal with oil

export function removalFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, model, (f) => {
    f.section(true);
    // The plug is out: the pump's hose is screwed into the tapped end of the duct.
    f.keep(['pedestal', 'shaft', 'gear']);
    const sh = f.part('shaft');
    const duct = polyPath([V(0, 0, Z.shaftEnd + 40), V(0, 0, 0), V(0, R - 1.5, 0)]);
    const pump = flowDots(sh, duct, 26, OIL_COLOR, 1.3);
    const ring: THREE.Vector3[] = [];
    for (let i = 0; i <= 32; i++) {
      const a = Math.PI / 2 + (i / 32) * Math.PI * 2;
      ring.push(V((R - 0.5) * Math.cos(a), (R - 0.5) * Math.sin(a), 0));
    }
    const groove = flowDots(sh, polyPath(ring), 20, OIL_COLOR, 1.1);
    const films = [1, -1].flatMap((y) => [1, -1].map((z) => flowDots(sh, polyPath([V(0, y * (R + 0.4), 0), V(0, y * (R + 0.4), z * (HUB_L / 2 - 1))]), 8, OIL_COLOR, 0.9)));
    const pull = f.arrow(GREEN, 5);
    const ov = f.c.overlay;
    card(ov, 236, 170, 158, 118);
    text(ov, 315, 190, T('масло в седлото', 'oil into the seat'), { size: 11 });
    text(ov, 315, 212, `p_${T('масло', 'oil')} = ${J0.oilPressure} MPa`, { size: 13, color: OIL_COLOR });
    text(ov, 315, 232, T(`> p макс = ${fmt(J0.pMax, 0)} MPa`, `> p max = ${fmt(J0.pMax, 0)} MPa`), { size: 11, color: RED });
    text(ov, 315, 254, T('главината се разширява', 'the hub opens up'), { size: 10, color: PENCIL });
    text(ov, 315, 270, T('и плава на масления филм', 'and floats on the oil film'), { size: 10, color: PENCIL });
    const read = text(ov, 12, 270, '', { size: 13, anchor: 'start' });
    text(ov, 12, 288, T(`канал ø${OIL.axialD} по оста, ø${OIL.radialD} към канала в седлото`, `ø${OIL.axialD} duct on the axis, ø${OIL.radialD} out to the groove in the seat`), { size: 10, anchor: 'start', color: PENCIL });
    f.leader(() => at(f, 'shaft', V(0, 0, Z.shaftEnd - 4)), T('помпа', 'pump'), 26, -40, { color: OIL_COLOR });
    return (t) => {
      // 12 s: the oil fills the duct and the groove, spreads along the seat, the puller draws the gear off.
      const u = (t % 12) / 12;
      const off = 95 * ramp(0.55, 0.85, u);
      placeGear(f, off);
      f.turn(0);
      pump(t, 0.45, u < 0.6 ? 1 : 1 - ramp(0.6, 0.7, u));
      groove(t, 0.3, ramp(0.12, 0.2, u) * (1 - ramp(0.6, 0.7, u)));
      for (const fl of films) fl(t, 0.5, ramp(0.25, 0.35, u) * (1 - ramp(0.55, 0.6, u)));
      pull.pushing(at(f, 'gear', V(0, RH + 12, HUB_L / 2 + 30)), dirOf(f, 'shaft', V(0, 0, 1)), u > 0.45 && u < 0.88 ? 40 : 0.01);
      read.textContent = u < 0.25 ? T('помпата пълни канала', 'the pump fills the duct') : u < 0.55 ? T('маслото разделя отвора от вала', 'the oil parts the bore from the shaft') : T('съемникът го изтегля без задиране', 'the puller draws it off without galling');
      read.setAttribute('fill', u < 0.55 ? OIL_COLOR : GREEN);
      f.stage.textContent = T('6 · демонтаж с масло под налягане', '6 · removal with oil under pressure');
      frame(f, onAxis(f, 10, 25, 0), V(0.2, 0.12, 1), 110, 0.4, -0.05);
    };
  });
}

// ------------------------------------------------------------------ 7. What gives way first

export function ladderFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, model, (f) => {
    f.section(true);
    f.keep(['pedestal', 'shaft', 'gear', 'oilPlug']);
    const fail = failureTorques(J0);
    const ov = f.c.overlay;
    card(ov, 228, 150, 166, 138);
    // A gauge of the torque with the four rungs of the ladder.
    const g0 = 242;
    const g1 = 382;
    const tMax = 4600;
    const gx = (v: number): number => g0 + ((g1 - g0) * v) / tMax;
    svg('rect', { x: g0, y: 196, width: g1 - g0, height: 12, fill: 'none', stroke: PENCIL, 'stroke-width': 0.8 }, ov);
    const bar = svg('rect', { x: g0, y: 196, width: 0, height: 12, fill: GREEN, opacity: 0.7 }, ov);
    const rungs: [number, string, string][] = [
      [fail.slipMin, BLUE, T('δ мин', 'δ min')],
      [fail.slipMax, BLUE, T('δ макс', 'δ max')],
      [fail.shaft, ORANGE, T('вал', 'shaft')],
      [fail.tooth, RED, T('зъб', 'tooth')],
    ];
    rungs.forEach(([v, c, lab], i) => {
      line(ov, gx(v), 190, gx(v), 214, { stroke: c, 'stroke-width': 1.4 });
      text(ov, gx(v), i % 2 ? 226 : 186, lab, { size: 8.5, color: c });
    });
    text(ov, 311, 168, T('момент, N·m – кое поддава', 'torque, N·m – what gives way'), { size: 10 });
    text(ov, 236, 246, T(`превърта: ${fmt(fail.slipMin, 0)} … ${fmt(fail.slipMax, 0)}`, `slips: ${fmt(fail.slipMin, 0)} … ${fmt(fail.slipMax, 0)}`), { size: 9, anchor: 'start', color: BLUE });
    text(ov, 236, 262, T(`вал при лагера: ${fmt(fail.shaft, 0)}`, `shaft at the bearing: ${fmt(fail.shaft, 0)}`), { size: 9, anchor: 'start', color: ORANGE });
    text(ov, 236, 278, T(`зъбът се чупи: ${fmt(fail.tooth, 0)}`, `a tooth breaks: ${fmt(fail.tooth, 0)}`), { size: 9, anchor: 'start', color: RED });
    const read = text(ov, 12, 270, '', { size: 13, anchor: 'start' });
    const read2 = text(ov, 12, 288, '', { size: 10, anchor: 'start', color: PENCIL });
    let painted = '';
    let slip = 0;
    let last = 0;
    return (t) => {
      f.turn(0);
      // 16 s: the loosest pair (0–8 s), then the tightest (8–16 s). The torque climbs until the pair slips; then it
      // falls to the sliding friction and stays there – the rungs above are never reached.
      const u = (t % 16) / 8;
      const tight = u >= 1;
      const w = u % 1;
      const cap = tight ? fail.slipMax : fail.slipMin;
      if (u < last) slip = 0;
      if (tight && last < 1) slip = 0;
      last = u;
      const climb = cap * ramp(0, 0.5, w);
      const slipping = w >= 0.5 && w < 0.85;
      const torque = w < 0.5 ? climb : w < 0.85 ? KINETIC * cap : KINETIC * cap * (1 - ramp(0.85, 1, w));
      if (slipping) slip += 0.01;
      placeGear(f, 0, slip);
      // The paint follows the torque in steps (the seat keeps the pressure of its pair, the shaft and the tooth grow).
      const key = `${tight}-${Math.round((torque / cap) * 8)}`;
      if (key !== painted) {
        painted = key;
        const j = analyse({ ...J0.cfg, KA: Math.max(1e-3, torque / J0.T) });
        f.fields(fitStressFields(j, tight ? j.pMax : j.pMin), 1);
      }
      bar.setAttribute('width', (gx(Math.min(tMax, torque)) - g0).toFixed(1));
      bar.setAttribute('fill', slipping ? BLUE : GREEN);
      const pair = tight ? T(`най-здравата двойка, δ ${J0.fit.max} µm`, `the tightest pair, δ ${J0.fit.max} µm`) : T(`най-хлабавата двойка, δ ${J0.fit.min} µm`, `the loosest pair, δ ${J0.fit.min} µm`);
      read.textContent = slipping ? T(`превърта при ${fmt(cap, 0)} N·m`, `slips at ${fmt(cap, 0)} N·m`) : `${fmt(torque, 0)} N·m`;
      read.setAttribute('fill', slipping ? BLUE : INK);
      read2.textContent = slipping ? T(`${pair}: зъбът е на ${fmt((100 * cap) / fail.tooth, 0)} % от счупването`, `${pair}: the tooth is at ${fmt((100 * cap) / fail.tooth, 0)} % of breaking`) : pair;
      f.stage.textContent = T('7 · кое поддава първо', '7 · what gives way first');
      frame(f, onAxis(f, -30, 30, 0), V(0.3, 0.2, 1), 150, 0.34, -0.06);
    };
  });
}

// ------------------------------------------------------------------ 8. The thickness and the edge of the hub

export function hubFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, model, (f) => {
    f.section(true);
    f.keep(['pedestal', 'shaft', 'gear', 'oilPlug']);
    f.fields(fitStressFields(J0, J0.pMax), 1);
    const ov = f.c.overlay;
    card(ov, 226, 104, 168, 184);
    const pl = inkPlot(ov, { x0: 256, x1: 382, y0: 250, y1: 128, xMin: 60, xMax: 95, yMax: 250, xTicks: [65, 75, 85, 95], yTicks: [0, 75, 150, 230], xLabel: T('D главина, mm', 'D hub, mm'), yLabel: 'MPa', size: 8 });
    const Ds = Array.from({ length: 31 }, (_, i) => 65 + i);
    const curve = (fn: (D: number) => number, color: string, dash = ''): void => {
      svg('path', { d: pathOf(Ds.map((x) => [pl.x(x), pl.y(fn(x))])), fill: 'none', stroke: color, 'stroke-width': 2, 'stroke-dasharray': dash }, ov);
    };
    const at85 = (hubD: number) => analyse({ ...J0.cfg, hubD });
    curve((x) => at85(x).hub.tresca, ORANGE);
    curve((x) => at85(x).pMax, BLUE);
    curve((x) => at85(x).hub.hoopOutside, RED, '4 2');
    text(ov, pl.x(94), pl.y(at85(95).hub.tresca) + 12, 'σt − σr', { size: 8.5, anchor: 'end', color: ORANGE });
    text(ov, pl.x(94), pl.y(at85(95).pMax) - 5, 'p', { size: 9, anchor: 'end', color: BLUE });
    text(ov, pl.x(66), pl.y(at85(65).hub.hoopOutside) - 5, T('σt отвън', 'σt outside'), { size: 8.5, anchor: 'start', color: RED });
    const mark = line(ov, 0, pl.y(0), 0, pl.y(250), { stroke: PENCIL, 'stroke-width': 0.8, 'stroke-dasharray': '2 2' });
    text(ov, 310, 278, T('δ макс; σt − σr = δ·E / d', 'δ max; σt − σr = δ·E / d'), { size: 8.5, color: PENCIL });
    const read = text(ov, 12, 270, '', { size: 13, anchor: 'start' });
    const read2 = text(ov, 12, 288, '', { size: 10, anchor: 'start', color: PENCIL });
    f.leader(() => at(f, 'shaft', V(0, R, -HUB_L / 2)), T(`ръб: ≈ ${fmt(EDGE_PEAK, 1)}·p, фретинг`, `edge: ≈ ${fmt(EDGE_PEAK, 1)}·p, fretting`), -12, -62, { color: RED });
    f.leader(() => at(f, 'shaft', V(0, R, HUB_L / 2)), T('ръб', 'edge'), -14, -78, { color: RED });
    return (t) => {
      f.turn(0);
      // The hub diameter sweeps 65 … 95 mm on the plot; the model stays the ø85 hub of the design.
      const hubD = 80 - 15 * Math.cos(t * 0.45);
      const a = at85(hubD);
      mark.setAttribute('x1', pl.x(hubD).toFixed(1));
      mark.setAttribute('x2', pl.x(hubD).toFixed(1));
      read.textContent = T(`ø${fmt(hubD, 0)}: T_пр ${fmt(a.Tslip, 0)} N·m`, `ø${fmt(hubD, 0)}: T_slip ${fmt(a.Tslip, 0)} N·m`);
      read.setAttribute('fill', a.Sslip < S_SLIP_REQUIRED ? RED : INK);
      read2.textContent = T(`p ${fmt(a.pMin, 1)} … ${fmt(a.pMax, 1)} MPa; σt − σr ${fmt(a.hub.tresca, 0)} – същото`, `p ${fmt(a.pMin, 1)} … ${fmt(a.pMax, 1)} MPa; σt − σr ${fmt(a.hub.tresca, 0)} – the same`);
      f.stage.textContent = T('8 · дебелина и ръб на главината', '8 · the thickness and the edge of the hub');
      frame(f, onAxis(f, -15, 40, 0), V(0.3, 0.2, 1), 140, 0.36, -0.05);
    };
  });
}
