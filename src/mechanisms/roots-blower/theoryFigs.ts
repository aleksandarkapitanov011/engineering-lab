/**
 * Animated figures of the supercharger notebook, drawn with the model itself: the way of the air from the scoop to the
 * manifold, the coloured pockets between the lobes and the wall, the timing gears that keep the rotors apart, the
 * pressure at which the supercharger and the engine agree, the heat, and the forces with the power. Every number
 * comes from params.ts and the shared library.
 */
import * as THREE from 'three';
import type { IllustrationHandle } from '../../core/types';
import { boostBalance, isentropicOutletK, lobeOutletK } from '../../core/engineering';
import { svg } from '../../ui/illus';
import { BLUE, card, flowDots, fmt, frame, GREEN, hand, INK, inkPlot, line, modelFigure, ORANGE, pathOf, PENCIL, polyPath, RED, smooth, T, text, toolArrows, V, type Plot } from '../common/notebook3d';
import { COLORS, createCloseUp } from './closeup';
import { COLORS as FORCE } from './forces';
import { rootsBlower } from './index';
import { airInput, analyse, B0, celsius, DEFAULT_CONFIG, GAP, GEAR, INLET, X_DRIVE } from './params';

const model = () => rootsBlower;
const TAU = Math.PI * 2;
const ROTORS = ['rotorDrive', 'rotorDriven'];
const wave = (t: number, period: number): number => 0.5 - 0.5 * Math.cos((TAU * t) / period);

/** Ticks of the pressure axis, tenths of a bar (the other axis has whole numbers). */
function barTicks(root: SVGElement, pl: Plot, yMin: number): void {
  for (const v of [0.2, 0.4, 0.6, 0.8]) text(root, pl.x(v), pl.y(yMin) + 11, fmt(v, 1), { size: 9, weight: 600, color: PENCIL });
}

/** In at the mouth of the scoop, down through a throttle, round the outside of one rotor, out below. */
const airPath = (s: 1 | -1): THREE.Curve<THREE.Vector3> => polyPath([
  V(s * 34, 134, 200), V(s * 34, 134, 92), V(s * 32, 126, 40), V(s * 28, 100, 10),
  ...Array.from({ length: 19 }, (_, i) => {
    const a = ((105 - (210 * i) / 18) * Math.PI) / 180;
    return V(s * (X_DRIVE + 53 * Math.cos(a)), 53 * Math.sin(a), 0);
  }),
  V(s * 28, -90, 0), V(s * 28, -150, 0),
]);

// ------------------------------------------------------------------ 1. The way of the air

export function airFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, model, (f) => {
    f.keep(ROTORS, ['casing', 'adapter', 'scoop', 'throttles']);
    const flows = ([1, -1] as const).map((s) => flowDots(f.c.scene, airPath(s), 30, BLUE, 3.6));
    f.stage.textContent = T('1 · пътят на въздуха', '1 · the way of the air');
    f.pin(V(34, 96, 205), T('въздух отвън', 'air from outside'), { color: BLUE, size: 14 });
    f.pin(V(-120, -165, 0), T('към двигателя', 'to the engine'), { color: RED, size: 14 });
    text(f.c.overlay, 392, 268, T(`+${fmt(100 * (B0.airGain - 1))} % въздух`, `+${fmt(100 * (B0.airGain - 1))} % air`), { size: 17, anchor: 'end', color: GREEN });
    text(f.c.overlay, 392, 286, T(`при ${fmt(B0.boostBar, 2)} bar над атмосферното`, `at ${fmt(B0.boostBar, 2)} bar above the atmosphere`), { size: 11, anchor: 'end', color: PENCIL });
    return (t, dt) => {
      f.turn(dt, 14);
      for (const go of flows) go(t, 0.16, 1);
      frame(f, V(0, 10, 20), V(0.75 + 0.12 * Math.sin(t * 0.3), 0.35, 1), 196, 0.08, 0.04);
    };
  });
}

// ------------------------------------------------------------------ 2. The pockets

export function pocketFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, model, (f) => {
    f.keep(ROTORS, ['casing']);
    const over = createCloseUp(B0).createOverlay();
    f.c.scene.add(over.object);
    f.stage.textContent = T('2 · шест джоба на оборот', '2 · six pockets a turn');
    const rows: [string, string][] = [
      [COLORS.inlet, T('пълни се', 'filling')],
      [COLORS.closed, T('затворен', 'shut')],
      [COLORS.outlet, T('изпразва се', 'emptying')],
    ];
    rows.forEach(([c, n], i) => {
      svg('rect', { x: 12, y: 236 + i * 19, width: 12, height: 12, rx: 3, fill: c }, f.c.overlay);
      text(f.c.overlay, 30, 246 + i * 19, n, { size: 12, anchor: 'start' });
    });
    return (t, dt) => {
      f.turn(dt, 6);
      over.update(f.s.bodyAngles().drive ?? 0);
      frame(f, V(0, 0, 0), V(0.25 + 0.15 * Math.sin(t * 0.3), 0.18, 1), 138, -0.22, 0.02);
    };
  });
}

// ------------------------------------------------------------------ 3. The timing gears

export function timingFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, model, (f) => {
    const gears = ['gearDrive', 'gearDriven'];
    f.keep([...ROTORS, ...gears]);
    f.stage.textContent = T('3 · роторите не се допират', '3 · the rotors never touch');
    f.leader(V(0, 0, 100), T(`хлабина ${fmt(GAP, 1)} mm`, `gap ${fmt(GAP, 1)} mm`), -62, 96, { color: RED });
    f.leader(V(X_DRIVE, 30, GEAR.z0 + GEAR.b), T(`2 × ${GEAR.z} зъба`, `2 × ${GEAR.z} teeth`), 26, -92, { color: BLUE });
    return (t, dt) => {
      // The gears come off now and then so that the lobes show.
      const off = smooth((Math.sin(t * 0.5) - 0.1) / 0.5);
      for (const id of gears) f.part(id).position.z = -70 * off;
      f.turn(dt, 7);
      frame(f, V(0, 0, 70), V(0.55 + 0.1 * Math.sin(t * 0.3), 0.3, 1), 150);
    };
  });
}

// ------------------------------------------------------------------ 4. Where the supercharger and the engine agree

export function boostFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, model, (f) => {
    const q = airInput(DEFAULT_CONFIG);
    const at = (bar: number) => boostBalance(q, 1 + bar / q.inletBar);
    const ov = f.c.overlay;
    card(ov, 176, 40, 218, 228);
    const pl = inkPlot(ov, { x0: 212, x1: 378, y0: 238, y1: 66, xMax: 1, yMin: 8, yMax: 18, xTicks: [], yTicks: [8, 10, 12, 14, 16, 18], xLabel: 'Δp, bar', yLabel: T('въздух, m³/min', 'air, m³/min'), size: 9 });
    barTicks(ov, pl, 8);
    const xs = Array.from({ length: 41 }, (_, i) => i / 40);
    const curve = (k: 'supply' | 'demand', c: string): void => {
      svg('path', { d: pathOf(xs.map((x) => [pl.x(x), pl.y(at(x)[k] / 1000)])), stroke: c, 'stroke-width': 2.6, fill: 'none' }, ov);
    };
    curve('supply', BLUE);
    curve('demand', RED);
    text(ov, pl.x(0.05), pl.y(17.1), T('подава компресорът', 'the supercharger gives'), { size: 10, anchor: 'start', color: BLUE });
    text(ov, pl.x(1), pl.y(9.1), T('поглъща двигателят', 'the engine takes'), { size: 10, anchor: 'end', color: RED });
    const a = svg('circle', { r: 4.5, fill: BLUE }, ov);
    const b = svg('circle', { r: 4.5, fill: RED }, ov);
    const link = line(ov, 0, 0, 0, 0, { stroke: ORANGE, 'stroke-width': 2, 'stroke-dasharray': '3 3' });
    const now = hand(ov, 385, 290, '', { size: 15, anchor: 'end' });
    f.keep([...ROTORS, 'pulley', 'inputShaft', 'gearDrive', 'gearDriven'], ['casing', 'scoop']);
    f.stage.textContent = T('4 · откъде идва налягането', '4 · where the pressure comes from');
    return (t, dt) => {
      f.turn(dt, 12);
      const p = B0.boostBar * smooth(Math.min(1, (t % 8) / 5));
      const s = at(p);
      const x = pl.x(p).toFixed(1);
      for (const [el, v] of [[a, s.supply], [b, s.demand]] as const) {
        el.setAttribute('cx', x);
        el.setAttribute('cy', pl.y(v / 1000).toFixed(1));
      }
      link.setAttribute('x1', x);
      link.setAttribute('x2', x);
      link.setAttribute('y1', pl.y(s.supply / 1000).toFixed(1));
      link.setAttribute('y2', pl.y(s.demand / 1000).toFixed(1));
      now.textContent = p > B0.boostBar * 0.995 ? T(`равновесие: ${fmt(p, 2)} bar`, `balance: ${fmt(p, 2)} bar`) : T(`Δp = ${fmt(p, 2)} bar, расте`, `Δp = ${fmt(p, 2)} bar, rising`);
      frame(f, V(10, 25, 90), V(1, 0.35, 0.75), 345, 0.74, -0.02);
    };
  });
}

// ------------------------------------------------------------------ 5. The heat

export function heatFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, model, (f) => {
    const ov = f.c.overlay;
    card(ov, 176, 40, 218, 228);
    const pl = inkPlot(ov, { x0: 212, x1: 378, y0: 238, y1: 66, xMax: 1, yMin: 0, yMax: 125, xTicks: [], yTicks: [0, 25, 50, 75, 100, 125], xLabel: 'Δp, bar', yLabel: T('въздух, °C', 'air, °C'), size: 9 });
    barTicks(ov, pl, 0);
    const pr = (bar: number): number => 1 + bar / INLET.bar;
    const lobe = (bar: number): number => celsius(lobeOutletK(INLET.K, pr(bar), B0.etaV));
    const ideal = (bar: number): number => celsius(isentropicOutletK(INLET.K, pr(bar)));
    const xs = Array.from({ length: 31 }, (_, i) => i / 30);
    svg('path', { d: pathOf(xs.map((x) => [pl.x(x), pl.y(lobe(x))])), stroke: RED, 'stroke-width': 2.6, fill: 'none' }, ov);
    svg('path', { d: pathOf(xs.map((x) => [pl.x(x), pl.y(ideal(x))])), stroke: GREEN, 'stroke-width': 2.6, fill: 'none' }, ov);
    text(ov, pl.x(0.06), pl.y(108), T('този компресор', 'this supercharger'), { size: 10.5, anchor: 'start', color: RED });
    text(ov, pl.x(1), pl.y(40), T('идеално сгъстяване', 'perfect compression'), { size: 10.5, anchor: 'end', color: GREEN });
    const dot = svg('circle', { r: 5, fill: ORANGE, stroke: '#fff', 'stroke-width': 1.5 }, ov);
    const now = hand(ov, 385, 290, '', { size: 15, anchor: 'end' });
    f.keep(ROTORS, ['casing']);
    const cold = flowDots(f.c.scene, polyPath([V(-60, 130, 0), V(-60, 70, 0)]), 6, BLUE, 4);
    const cold2 = flowDots(f.c.scene, polyPath([V(60, 130, 0), V(60, 70, 0)]), 6, BLUE, 4);
    const hot = flowDots(f.c.scene, polyPath([V(-40, -70, 0), V(-40, -140, 0)]), 7, RED, 4);
    const hot2 = flowDots(f.c.scene, polyPath([V(40, -70, 0), V(40, -140, 0)]), 7, RED, 4);
    f.pin(V(0, 145, 0), `${fmt(celsius(INLET.K))} °C`, { color: BLUE, size: 15 });
    const out = f.pin(V(0, -182, 0), '', { color: RED, size: 15 });
    f.stage.textContent = T('5 · защо въздухът излиза топъл', '5 · why the air comes out warm');
    return (t, dt) => {
      f.turn(dt, 14);
      for (const go of [cold, cold2, hot, hot2]) go(t, 0.7, 1);
      const p = wave(t, 10);
      dot.setAttribute('cx', pl.x(p).toFixed(1));
      dot.setAttribute('cy', pl.y(lobe(p)).toFixed(1));
      out.textContent = `${fmt(lobe(p))} °C`;
      now.textContent = T(`Δp = ${fmt(p, 2)} bar → ${fmt(lobe(p))} °C`, `Δp = ${fmt(p, 2)} bar → ${fmt(lobe(p))} °C`);
      frame(f, V(0, 0, 0), V(0.35, 0.25, 1), 250, 0.72, 0);
    };
  });
}

// ------------------------------------------------------------------ 6. Forces and power

export function powerFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, model, (f) => {
    f.keep([...ROTORS, 'inputShaft', 'pulley', 'gearDrive', 'gearDriven'], ['casing', 'snout']);
    const forces = model().forces!;
    const draw = toolArrows(f, (a) => a.group === 'pressure' || (a.group === 'belt' && a.color === FORCE.belt), { maxLen: 84, width: 4.4, ref: B0.Fbelt, labels: false });
    f.stage.textContent = T('6 · сили и мощност', '6 · forces and power');
    const under = text(f.c.overlay, 10, 268, '', { size: 13, anchor: 'start', color: FORCE.pressure });
    const belt = text(f.c.overlay, 10, 287, '', { size: 13, anchor: 'start', color: BLUE });
    const n = text(f.c.overlay, 392, 250, '', { size: 13, anchor: 'end', color: INK });
    const p = text(f.c.overlay, 392, 270, '', { size: 18, anchor: 'end', color: RED });
    text(f.c.overlay, 392, 287, T('от коляновия вал', 'from the crankshaft'), { size: 11, anchor: 'end', color: PENCIL });
    return (t, dt) => {
      const rpm = 1500 + 3500 * wave(t, 9);
      const b = analyse({ ...DEFAULT_CONFIG, engineRpm: rpm });
      f.turn(dt, rpm / 400);
      draw(forces.evaluate({ engineRpm: rpm, beltPull: DEFAULT_CONFIG.beltPull }, b.n).arrows);
      n.textContent = T(`двигател ${fmt(Math.round(rpm / 50) * 50)} min⁻¹`, `engine ${fmt(Math.round(rpm / 50) * 50)} min⁻¹`);
      under.textContent = T(`под всеки ротор: ${fmt(b.Fp)} N`, `under each rotor: ${fmt(b.Fp)} N`);
      belt.textContent = T(`ремък: ${fmt(b.Fbelt)} N`, `belt: ${fmt(b.Fbelt)} N`);
      p.textContent = `P = ${fmt(b.shaftKw, 1)} kW`;
      frame(f, V(10, -5, 90), V(1, 0.3, 0.9), 205);
    };
  });
}
