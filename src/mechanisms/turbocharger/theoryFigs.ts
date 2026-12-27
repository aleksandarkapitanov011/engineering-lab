/**
 * Animated figures of the turbocharger notebook, drawn with the model itself: the two streams on one shaft, the
 * compressor wheel that turns speed into pressure, the turbine, the wastegate with the boost over the engine speed,
 * the shaft floating in oil, and the forces. Every number comes from params.ts and the shared library.
 */
import * as THREE from 'three';
import type { IllustrationHandle } from '../../core/types';
import { tipSpeed } from '../../core/engineering';
import { svg } from '../../ui/illus';
import { BLUE, card, flowDots, fmt, frame, GREEN, hand, INK, inkPlot, modelFigure, OIL, ORANGE, pathOf, PENCIL, polyPath, PURPLE, ramp, RED, smooth, T, text, toolArrows, V } from '../common/notebook3d';
import { airPath, bypassPath, gasPath } from './flow';
import { turbocharger } from './index';
import { pose } from './motion';
import { analyse, B0, boostAt, BUSH, celsius, CORE, CWHEEL, DEFAULT_CONFIG, GAS, GATE, heatingAt, INLET, LIMIT, SLOWER, THRUST, threshold, TWHEEL } from './params';

const model = () => turbocharger;
const TAU = Math.PI * 2;
const TURNING = ['shaft', 'compressorWheel', 'nut'];
const wave = (t: number, period: number): number => 0.5 - 0.5 * Math.cos((TAU * t) / period);
/** Turns on screen a minute → the speed of the input body (see model.ts). */
const seen = (rpm: number): number => rpm * SLOWER;
const thousands = (rpm: number): string => `${fmt(Math.round(rpm / 1000))} 000 min⁻¹`;

// ------------------------------------------------------------------ 1. Two wheels on one shaft

export function streamsFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, model, (f) => {
    f.keep(TURNING, ['compressorHousing', 'turbineHousing', 'bearingHousing']);
    const air = [220, 40].map((a) => flowDots(f.c.scene, polyPath(airPath(a)), 34, BLUE, 2.6));
    const gas = [90, -90].map((a) => flowDots(f.c.scene, polyPath(gasPath(a)), 34, RED, 2.6));
    f.stage.textContent = T('1 · два потока, един вал', '1 · two streams, one shaft');
    f.pin(V(0, 32, 118), T('въздух', 'air'), { color: BLUE, size: 15 });
    f.leader(V(-85, -101, 34), T('към двигателя', 'to the engine'), -26, 4, { color: BLUE });
    f.leader(V(-49, -92, -54), T('горещ газ', 'hot gas'), -26, 10, { color: RED });
    text(f.c.overlay, 392, 268, T(`+${fmt(100 * (B0.airGain - 1))} % въздух`, `+${fmt(100 * (B0.airGain - 1))} % air`), { size: 17, anchor: 'end', color: GREEN });
    text(f.c.overlay, 392, 286, T(`при +${fmt(B0.boostBar, 1)} bar`, `at +${fmt(B0.boostBar, 1)} bar`), { size: 11, anchor: 'end', color: PENCIL });
    return (t, dt) => {
      f.turn(dt, seen(12));
      for (const go of [...air, ...gas]) go(t, 0.13, 1);
      frame(f, V(-15, -14, -8), V(-1, 0.32, 0.62 + 0.15 * Math.sin(t * 0.3)), 132, 0, 0.04);
    };
  });
}

// ------------------------------------------------------------------ 2. Speed becomes pressure

export function compressorFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, model, (f) => {
    const ov = f.c.overlay;
    card(ov, 186, 40, 208, 228);
    const pl = inkPlot(ov, { x0: 220, x1: 378, y0: 238, y1: 66, xMax: 130, yMax: 1.5, xTicks: [0, 40, 80, 120], yTicks: [0, 0.5, 1, 1.5], xLabel: T('вал, хил. min⁻¹', 'shaft, 1000 min⁻¹'), yLabel: 'Δp, bar', size: 9, digits: 0 });
    // (the ticks of the pressure need one digit)
    for (const v of [0.5, 1.5]) svg('rect', { x: 200, y: pl.y(v) - 6, width: 17, height: 12, fill: '#fffdf6' }, ov);
    for (const v of [0.5, 1.5]) text(ov, 216, pl.y(v) + 3.5, fmt(v, 1), { size: 9, weight: 600, color: PENCIL, anchor: 'end' });
    const xs = Array.from({ length: 41 }, (_, i) => (i * LIMIT.rpm) / 40000);
    svg('path', { d: pathOf(xs.map((x): [number, number] => [pl.x(x), pl.y(boostAt(x * 1000))])), stroke: BLUE, 'stroke-width': 2.6, fill: 'none' }, ov);
    const dot = svg('circle', { r: 5, fill: ORANGE, stroke: '#fff', 'stroke-width': 1.5 }, ov);
    const now = hand(ov, 392, 290, '', { size: 14, anchor: 'end' });
    f.keep(['compressorWheel', 'nut'], ['compressorHousing']);
    const flows = [220, 40].map((a) => flowDots(f.c.scene, polyPath(airPath(a)), 34, BLUE, 2.4));
    f.stage.textContent = T('2 · скоростта става налягане', '2 · speed becomes pressure');
    const rim = text(ov, 10, 270, '', { size: 13, anchor: 'start', color: INK });
    const hot = text(ov, 10, 288, '', { size: 13, anchor: 'start', color: RED });
    return (t, dt) => {
      const rpm = 30000 + (LIMIT.rpm - 30000) * wave(t, 11);
      f.turn(dt, seen(4 + rpm / 9000));
      for (const go of flows) go(t, 0.13, 1);
      dot.setAttribute('cx', pl.x(rpm / 1000).toFixed(1));
      dot.setAttribute('cy', pl.y(boostAt(rpm)).toFixed(1));
      const U = tipSpeed(CWHEEL.d2, rpm);
      rim.textContent = T(`ръб: ${fmt(U)} m/s`, `rim: ${fmt(U)} m/s`);
      hot.textContent = T(`въздух: ${fmt(celsius(INLET.K + heatingAt(rpm)))} °C`, `air: ${fmt(celsius(INLET.K + heatingAt(rpm)))} °C`);
      now.textContent = `${thousands(rpm)} → ${fmt(boostAt(rpm), 2)} bar`;
      frame(f, V(0, -8, 30), V(-0.25, 0.28, 1), 172, 0.84, 0);
    };
  });
}

// ------------------------------------------------------------------ 3. The turbine

export function turbineFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, model, (f) => {
    f.keep(['shaft'], ['turbineHousing']);
    const flows = [90, 0, -90].map((a) => flowDots(f.c.scene, polyPath(gasPath(a)), 34, RED, 2.6));
    f.stage.textContent = T('3 · газът върти турбината', '3 · the gas turns the turbine');
    f.leader(V(-49, -84, -54), `${fmt(celsius(GAS.K))} °C · ${fmt(B0.gasBar, 1)} bar`, -30, 6, { color: RED });
    f.pin(V(24, 48, -120), `${fmt(celsius(B0.gasOutK))} °C · ${fmt(GAS.backBar, 1)} bar`, { color: PURPLE, size: 14 });
    f.leader(V(16, 16, -50), T(`${TWHEEL.main} лопатки, ø${TWHEEL.d2}`, `${TWHEEL.main} blades, ø${TWHEEL.d2}`), 62, -72, { color: INK });
    text(f.c.overlay, 392, 286, T(`през вала: ${fmt(B0.powerKw, 1)} kW`, `shaft: ${fmt(B0.powerKw, 1)} kW`), { size: 14, anchor: 'end', color: GREEN });
    return (t, dt) => {
      f.turn(dt, seen(10));
      for (const go of flows) go(t, 0.13, 1);
      frame(f, V(-8, -14, -55), V(-0.55 + 0.12 * Math.sin(t * 0.3), 0.28, -1), 108, 0, 0.02);
    };
  });
}

// ------------------------------------------------------------------ 4. The threshold and the wastegate

export function gateFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, model, (f) => {
    const ov = f.c.overlay;
    card(ov, 186, 40, 208, 228);
    const pl = inkPlot(ov, { x0: 220, x1: 378, y0: 238, y1: 66, xMin: 1, xMax: 6.5, yMax: 1.5, xTicks: [1, 2, 3, 4, 5, 6], yTicks: [0, 1], xLabel: T('двигател, хил. min⁻¹', 'engine, 1000 min⁻¹'), yLabel: 'Δp, bar', size: 9 });
    const at = (k: number) => analyse({ ...DEFAULT_CONFIG, engineRpm: k * 1000 });
    const from = (threshold(DEFAULT_CONFIG) ?? 2500) / 1000;
    const xs = [...Array.from({ length: 15 }, (_, i) => 1 + ((from - 1) * i) / 14), 6.5];
    svg('path', { d: pathOf(xs.map((x): [number, number] => [pl.x(x), pl.y(at(x).boostBar)])), stroke: BLUE, 'stroke-width': 2.6, fill: 'none' }, ov);
    // Without the valve there is no balance above this speed: more boost, more gas, more boost (straight up in the plot).
    svg('path', { d: pathOf([[pl.x(from), pl.y(1)], [pl.x(from + 0.04), pl.y(1.47)]]), stroke: RED, 'stroke-width': 2.2, 'stroke-dasharray': '4 3', fill: 'none' }, ov);
    text(ov, pl.x(from + 0.25), pl.y(1.36), T('без клапан: разгонва се', 'no valve: runs away'), { size: 10, anchor: 'start', color: RED });
    text(ov, pl.x(6.5), pl.y(0.86), T('клапанът държи', 'the valve holds'), { size: 10, anchor: 'end', color: BLUE });
    const dot = svg('circle', { r: 5, fill: ORANGE, stroke: '#fff', 'stroke-width': 1.5 }, ov);
    const now = hand(ov, 392, 290, '', { size: 14, anchor: 'end' });
    f.keep(['wastegate', 'rod', 'actuator', 'shaft'], ['turbineHousing']);
    const past = flowDots(f.c.scene, polyPath(bypassPath()), 16, RED, 2.6);
    const through = flowDots(f.c.scene, polyPath(gasPath(0)), 34, RED, 2.4);
    f.stage.textContent = T('4 · клапанът пази налягането', '4 · the valve keeps the boost');
    const share = text(ov, 10, 288, '', { size: 13, anchor: 'start', color: RED });
    // The two parts hang on groups of their own, moved as in the app (motion.ts).
    const [valve, rod] = ['wastegate', 'rod'].map((id) => {
      const { wrapper } = f.s.parts.get(id)!;
      const rig = new THREE.Group();
      wrapper.parent!.add(rig);
      return rig.add(wrapper);
    });
    return (t, dt) => {
      const k = 1 + 5.2 * wave(t, 12);
      const b = at(k);
      f.turn(dt, seen(b.rpm / 10000));
      pose(GATE.open * smooth(b.bypass / 0.45), valve, rod);
      past(t, 0.4, b.bypass > 0 ? ramp(0, 0.12, b.bypass) : 0);
      through(t, 0.13, 1);
      dot.setAttribute('cx', pl.x(k).toFixed(1));
      dot.setAttribute('cy', pl.y(b.boostBar).toFixed(1));
      now.textContent = `${fmt(Math.round(k * 20) * 50)} min⁻¹ → ${fmt(b.boostBar, 2)} bar`;
      share.textContent = T(`покрай колелото: ${fmt(100 * b.bypass)} %`, `past the wheel: ${fmt(100 * b.bypass)} %`);
      frame(f, V(-30, -10, -50), V(-1, 0.3, -1.05), 172, 0.84, 0);
    };
  });
}

// ------------------------------------------------------------------ 5. The shaft floats in oil

export function oilFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, model, (f) => {
    f.keep(['shaft', 'bushRear', 'bushFront', 'thrustWasher', 'collar', 'thrustBearing', 'bearingHousing', 'snapInner', 'snapOuter']);
    f.section(true);
    const z = (at: number): number => at + BUSH.B / 2;
    const ways = [z(BUSH.rear), z(BUSH.front), THRUST.z0 + 1.2].map((at) => polyPath([V(-1, 60, CORE.oilZ), V(-1, 26, CORE.oilZ), V(-1, 6, at), V(-1, -6, at), V(-1, -16, at + (CORE.oilZ - at) * 0.4), V(-1, -30, CORE.oilZ), V(-1, -62, CORE.oilZ)]));
    const flows = ways.map((w) => flowDots(f.c.scene, w, 20, OIL, 1.8));
    f.stage.textContent = T('5 · валът плава в масло', '5 · the shaft floats in oil');
    text(f.c.overlay, 10, 268, T('маслото влиза отгоре', 'the oil comes in on top'), { size: 13, anchor: 'start', color: OIL });
    text(f.c.overlay, 10, 286, T('и изтича само надолу', 'and runs out by itself'), { size: 13, anchor: 'start', color: OIL });
    f.leader(V(0, 6, z(BUSH.rear)), T('плаваща втулка', 'floating bush'), -64, -84, { color: INK });
    f.leader(V(0, 11, THRUST.z0 + 1.2), T('осев лагер', 'thrust bearing'), 34, -66, { color: INK });
    return (t, dt) => {
      f.turn(dt, seen(12));
      for (const go of flows) go(t, 0.22, 1);
      frame(f, V(0, 0, -8), V(-1, 0.1, 0.05 + 0.22 * Math.sin(t * 0.3)), 78, 0, 0);
    };
  });
}

// ------------------------------------------------------------------ 6. The limit

export function limitFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, model, (f) => {
    f.keep(TURNING);
    const forces = model().forces!;
    const draw = toolArrows(f, (a) => a.group === 'spin', { maxLen: 30, width: 2.2, labels: false, ref: 3000 });
    f.stage.textContent = T('6 · какво спира оборотите', '6 · what limits the speed');
    const pull = text(f.c.overlay, 10, 268, '', { size: 14, anchor: 'start', color: ORANGE });
    text(f.c.overlay, 10, 286, T('тегли една лопатка от 0,9 g', 'pulled by one blade of 0.9 g'), { size: 11, anchor: 'start', color: PENCIL });
    const n = text(f.c.overlay, 392, 268, '', { size: 14, anchor: 'end', color: INK });
    const s = text(f.c.overlay, 392, 287, '', { size: 14, anchor: 'end', color: RED });
    return (t, dt) => {
      const gateBar = 0.3 + 1.1 * wave(t, 10);
      const b = analyse({ ...DEFAULT_CONFIG, gateBar });
      f.turn(dt, 0);
      const e = forces.evaluate({ engineRpm: DEFAULT_CONFIG.engineRpm, gateBar }, b.rpm);
      draw(e.arrows);
      pull.textContent = `${fmt(e.arrows.find((a) => a.group === 'spin')!.magnitude)} N`;
      n.textContent = thousands(b.rpm);
      s.textContent = `σ = ${fmt(b.sigma)} MPa`;
      frame(f, V(0, 0, 6), V(0.62 + 0.2 * Math.sin(t * 0.3), 0.3, 1), 66);
    };
  });
}
