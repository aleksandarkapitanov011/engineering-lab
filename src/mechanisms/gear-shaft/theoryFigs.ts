/**
 * Animated figures of the gear shaft notebook, drawn with the shaft itself (the parts of the Model tab): the loads
 * of the Forces tool on the turning shaft; the gear sliding along the span with the bending moment diagram drawn
 * under the shaft and the shaft painted by its bending stress; a cut through the gear with the stress tool's colours
 * beside the stress–diameter curve; and the shaft bowing as it runs up through its critical speed. Every number comes
 * from params.ts.
 */
import * as THREE from 'three';
import type { IllustrationHandle } from '../../core/types';
import { shaftBendingStress, shaftTorsionStress, simplySupportedPointLoad, vonMisesBendingTorsion } from '../../core/engineering';
import { svg } from '../../ui/illus';
import { rainbow, scaleValue } from '../../three/colormap';
import { BLUE, GREEN, INK, ORANGE, PENCIL, RED, T, V, card, fmt, frame, hand, inkPlot, line, modelFigure, pathOf, ramp, text, type Arrow3D } from '../common/notebook3d';
import { gearShaft } from './index';
import { A, D_MIN, DIA, F, GEAR_D, N_CRIT, POWER_KW, RPM, SIGMA_ADM, SPAN, TOOTH, TORQUE, Z } from './params';

const shaft = () => gearShaft;
const TAU = Math.PI * 2;
const kN = (n: number): string => `${fmt(n / 1000, 2)} kN`;

/** Diameter of the shaft at x along its axis (mm). */
function diameterAt(x: number): number {
  if (x < Z.step1) return DIA.coupling;
  if (x < Z.collar0) return DIA.bearing;
  if (x < Z.collar1) return DIA.collar;
  if (x < Z.step4) return DIA.seat;
  return DIA.bearing;
}

/** Bending moment (N·m) at x with the force F at a. */
function momentAt(x: number, a: number): number {
  if (x <= 0 || x >= SPAN) return 0;
  const RA = (F * (SPAN - a)) / SPAN;
  const RB = (F * a) / SPAN;
  return (x < a ? RA * x : RB * (SPAN - x)) / 1000;
}

// ------------------------------------------------------------------ 1. The loads on the shaft

export function loadsFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, shaft, (f) => {
    f.keep(['shaft', 'gear', 'gearKey', 'couplingKey', 'bearingA', 'bearingB', 'sleeve', 'circlip'], ['pedestalA', 'pedestalB', 'capA', 'capB']);
    const wanted = new Set(['F', 'RA', 'RB', 'T1', 'T2']);
    const arrows = new Map<string, Arrow3D>();
    const colour: Record<string, string> = { F: RED, RA: BLUE, RB: BLUE, T1: '#8a5cd8', T2: '#8a5cd8' };
    for (const id of wanted) arrows.set(id, f.arrow(colour[id], 1.4));
    const pins = {
      F: f.pin(V(A, -4, 0), '', { size: 13, color: RED, dy: 40, anchor: 'start', dx: 6 }),
      RA: f.pin(V(0, -78, 26), '', { size: 13, color: BLUE, dy: 14 }),
      RB: f.pin(V(SPAN, -78, 26), '', { size: 13, color: BLUE, dy: 14 }),
      T: f.pin(V(-70, 26, 0), '', { size: 13, color: '#8a5cd8', dy: -8 }),
    };
    const ov = f.c.overlay;
    card(ov, 236, 36, 158, 78);
    text(ov, 315, 54, `Ft = ${kN(TOOTH.Ft)} · Fr = ${kN(TOOTH.Fr)}`, { size: 10.5 });
    text(ov, 315, 72, `F = √(Ft² + Fr²) = ${kN(F)}`, { size: 11, color: RED });
    const rows = text(ov, 315, 92, '', { size: 11, color: BLUE });
    text(ov, 315, 108, `T = ${fmt(TORQUE, 1)} N·m · ${fmt(POWER_KW, 1)} kW`, { size: 10.5, color: '#8a5cd8' });
    const v = { target: V(32, -16, 0), dir: new THREE.Vector3(0.55, 0.38, 1).normalize() };
    return (t, dt) => {
      const u = (t + 5) % 12;
      const k = u < 3 ? ramp(0, 3, u) : u < 9 ? 1 : 1 - ramp(9, 12, u);
      f.turn(dt, 6 + 10 * k);
      const s = { F: F * k, RA: ((F * (SPAN - A)) / SPAN) * k, RB: ((F * A) / SPAN) * k };
      // The bending force acts at the gear, the reactions at the bearings against it; drawn in the plane of F.
      const dirF = V(0, -TOOTH.Ft, TOOTH.Fr).normalize();
      const len = (n: number): number => 4 + (40 * n) / F;
      const R = GEAR_D / 2;
      arrows.get('F')!.set(V(A, 0, 0).addScaledVector(dirF, -R - 4 - len(s.F)), V(A, 0, 0).addScaledVector(dirF, -R - 4));
      arrows.get('F')!.group.visible = s.F > 20;
      for (const [id, x] of [
        ['RA', 0],
        ['RB', SPAN],
      ] as const) {
        const head = V(x, 0, 0).addScaledVector(dirF, 38);
        arrows.get(id)!.set(head.clone().addScaledVector(dirF, len(s[id])), head);
      }
      // The coupling's torque: forwards on top, backwards underneath.
      const tl = 4 + 14 * k;
      arrows.get('T1')!.set(V(-62, 17, -tl / 2), V(-62, 17, tl / 2));
      arrows.get('T2')!.set(V(-62, -17, tl / 2), V(-62, -17, -tl / 2));
      pins.F.textContent = `F = ${kN(s.F)}`;
      pins.RA.textContent = `R_A = ${kN(s.RA)}`;
      pins.RB.textContent = `R_B = ${kN(s.RB)}`;
      pins.T.textContent = `T = ${fmt(TORQUE * k, 1)} N·m`;
      rows.textContent = `R_A = F·b/L · R_B = F·a/L`;
      f.stage.textContent = T('валът като греда на две опори', 'the shaft as a beam on two supports');
      frame(f, v.target, v.dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.1 * Math.sin(t * 0.3)), 125, 0.1, -0.08);
    };
  });
}

// ------------------------------------------------------------------ 2. The bending moment diagram

export function momentFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, shaft, (f) => {
    f.keep(['shaft', 'gear', 'gearKey', 'bearingA', 'bearingB', 'couplingKey'], ['pedestalA', 'pedestalB']);
    const gear = f.s.parts.get('gear')!;
    const key = f.s.parts.get('gearKey')!;
    const gear0 = gear.wrapper.position.z;
    const key0 = key.wrapper.position.z;
    const down = f.arrow(RED, 1.4);
    const ov = f.c.overlay;
    // The diagram hangs under the shaft, in the plane of the view: x along the shaft, M downwards.
    const base = -52;
    const scaleM = 0.05; // ×10 mm of the figure per N·m
    const dia = svg('path', { fill: RED, 'fill-opacity': 0.18, stroke: RED, 'stroke-width': 2 }, ov);
    const axis = line(ov, 0, 0, 0, 0, { stroke: INK, 'stroke-width': 1.2 });
    const peakAt = V(A, base, 0);
    const peak = f.pin(() => peakAt, '', { size: 13, color: RED, dy: 18 });
    const read = text(ov, 392, 44, '', { size: 15, anchor: 'end' });
    const read2 = text(ov, 392, 62, '', { size: 12, anchor: 'end', color: PENCIL });
    f.pin(V(0, base, 0), 'A', { size: 13, color: BLUE, dy: -6, dx: -8 });
    f.pin(V(SPAN, base, 0), 'B', { size: 13, color: BLUE, dy: -6, dx: 8 });
    text(ov, 14, 290, T('по-близо до опора → по-малък момент', 'closer to a support → a smaller moment'), { size: 11, anchor: 'start', color: PENCIL });
    let a = A;
    let tick = 0;
    return (t, dt) => {
      // The gear travels along its seat and back.
      a = 40 + 50 * (0.5 - 0.5 * Math.cos((TAU * t) / 12));
      f.turn(dt, 8);
      // The parts' places along the shaft are their positions in the shaft's frame.
      gear.wrapper.position.z = gear0 + (a - A);
      key.wrapper.position.z = key0 + (a - A);
      if (tick++ % 3 === 0) {
        const aa = a;
        // The shaft by its bending stress (outer fibre, falling to zero at the axis); the gear and key in their own colours.
        const sb = (p: [number, number, number]): number => shaftBendingStress(momentAt(p[2], aa), diameterAt(p[2])) * Math.min(1, Math.hypot(p[0], p[1]) / (diameterAt(p[2]) / 2));
        f.s.paintStress(
          new Map<string, (p: [number, number, number]) => [number, number, number]>([
            ['shaft', (p) => rainbow(scaleValue('utilisation', sb(p), SIGMA_ADM, SIGMA_ADM))],
            ['gear', () => [0.8, 0.6, 0.28]],
            ['gearKey', () => [0.35, 0.37, 0.4]],
          ]),
        );
      }
      down.set(V(a, GEAR_D / 2 + 26, 0), V(a, GEAR_D / 2 + 3, 0));
      const pts: [number, number][] = [];
      for (let x = 0; x <= SPAN; x += 2) pts.push(f.c.project(V(x, base - momentAt(x, a) * scaleM * 10, 0)));
      pts.push(f.c.project(V(a, base - momentAt(a, a) * scaleM * 10, 0)));
      pts.sort((p, q) => p[0] - q[0]);
      const [x0, y0] = f.c.project(V(0, base, 0));
      const [x1, y1] = f.c.project(V(SPAN, base, 0));
      dia.setAttribute('d', `M${x0.toFixed(1)} ${y0.toFixed(1)}${pts.map(([x, y]) => `L${x.toFixed(1)} ${y.toFixed(1)}`).join('')}L${x1.toFixed(1)} ${y1.toFixed(1)}Z`);
      axis.setAttribute('x1', x0.toFixed(1));
      axis.setAttribute('y1', y0.toFixed(1));
      axis.setAttribute('x2', x1.toFixed(1));
      axis.setAttribute('y2', y1.toFixed(1));
      const M = simplySupportedPointLoad(F, a, SPAN).Mmax;
      peak.textContent = `M = ${fmt(M, 1)} N·m`;
      read.textContent = `a = ${fmt(a, 0)} mm`;
      read2.textContent = `M = F·a·b / L`;
      f.stage.textContent = T('моментът следва силата', 'the moment follows the force');
      // The peak label under the gear.
      peakAt.set(a, base - M * scaleM * 10, 0);
      frame(f, V(48, -22, 0), new THREE.Vector3(0.1 + 0.05 * Math.sin(t * 0.3), 0.18, 1), 92, 0.02, 0.02);
    };
  });
}

// ------------------------------------------------------------------ 3. Stress against diameter

export function stressFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, shaft, (f) => {
    f.keep(['shaft', 'gear', 'gearKey', 'sleeve', 'bearingB', 'circlip']);
    f.section(true, { normal: new THREE.Vector3(-1, 0, 0), constant: A });
    const ov = f.c.overlay;
    card(ov, 226, 30, 168, 160);
    const M = simplySupportedPointLoad(F, A, SPAN).Mmax;
    const sv = (d: number): number => vonMisesBendingTorsion(shaftBendingStress(M, d), shaftTorsionStress(TORQUE, d));
    const pl = inkPlot(ov, { x0: 254, x1: 384, y0: 166, y1: 46, xMin: 25, xMax: 55, yMax: 120, xTicks: [25, 40, 55], yTicks: [0, 60, 120], xLabel: 'd, mm', yLabel: 'σv, MPa', size: 9 });
    const pts: [number, number][] = [];
    for (let d = 25; d <= 55; d += 0.5) pts.push([pl.x(d), pl.y(Math.min(120, sv(d)))]);
    svg('path', { d: pathOf(pts), fill: 'none', stroke: INK, 'stroke-width': 2 }, ov);
    line(ov, pl.x(25), pl.y(SIGMA_ADM), pl.x(55), pl.y(SIGMA_ADM), { stroke: GREEN, 'stroke-width': 1.4, 'stroke-dasharray': '5 3' });
    text(ov, pl.x(55) - 2, pl.y(SIGMA_ADM) - 3, `σ_${T('доп', 'adm')} = ${fmt(SIGMA_ADM, 0)}`, { size: 9, anchor: 'end', color: GREEN });
    line(ov, pl.x(D_MIN), pl.y(0), pl.x(D_MIN), pl.y(SIGMA_ADM), { stroke: ORANGE, 'stroke-width': 1.2, 'stroke-dasharray': '3 3' });
    text(ov, pl.x(D_MIN) + 2, pl.y(0) - 4, `d_min ${fmt(D_MIN, 1)}`, { size: 9, anchor: 'start', color: ORANGE });
    const dot = svg('circle', { r: 4.5, fill: RED, stroke: '#fff', 'stroke-width': 1.5, cx: pl.x(DIA.seat), cy: pl.y(sv(DIA.seat)) }, ov);
    void dot;
    const row1 = text(ov, 14, 256, '', { size: 14, anchor: 'start' });
    text(ov, 14, 274, `σb = ${fmt(shaftBendingStress(M, DIA.seat), 1)} MPa · τ = ${fmt(shaftTorsionStress(TORQUE, DIA.seat), 1)} MPa`, { size: 11, anchor: 'start', color: PENCIL });
    text(ov, 14, 290, T('най-напрегнато е по повърхността', 'the surface is the most stressed'), { size: 11, anchor: 'start', color: RED });
    f.leader(V(A, DIA.seat / 2, 0), `ø${fmt(DIA.seat, 0)}`, -30, -30, { color: INK });
    let tick = 0;
    return (t, dt) => {
      f.turn(dt, 6);
      if (tick++ % 3 === 0) f.fields(gearShaft.stress!.evaluate({ power: POWER_KW, KA: 1 }, RPM, f.s.bodyAngles()).fields.filter((q) => q.partId === 'shaft' || q.partId === 'gear'));
      row1.textContent = `σv = ${fmt(sv(DIA.seat), 1)} MPa ≤ ${fmt(SIGMA_ADM, 0)} MPa`;
      f.stage.textContent = T('разрез под колелото', 'a cut under the gear');
      frame(f, V(A, 0, 0), new THREE.Vector3(1, 0.18 + 0.04 * Math.sin(t * 0.3), 0.22), 50, 0.36, 0.1);
    };
  });
}

// ------------------------------------------------------------------ 4. The critical speed

export function criticalFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, shaft, (f) => {
    f.keep(['shaft', 'gear', 'gearKey', 'bearingA', 'bearingB', 'sleeve', 'circlip', 'couplingKey'], ['pedestalA', 'pedestalB']);
    // The shaft's own geometry, bent between the bearings (a half sine, along the shaft's own +y, so it whirls with it).
    const meshes: { mesh: THREE.Mesh; base: Float32Array }[] = [];
    f.part('shaft').traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.geometry = m.geometry.clone();
      meshes.push({ mesh: m, base: (m.geometry.attributes.position.array as Float32Array).slice() });
    });
    const bend = (amp: number): void => {
      for (const { mesh, base } of meshes) {
        const pos = mesh.geometry.attributes.position;
        const arr = pos.array as Float32Array;
        for (let i = 0; i < arr.length; i += 3) {
          const z = base[i + 2];
          arr[i + 1] = base[i + 1] + (z > 0 && z < SPAN ? amp * Math.sin((Math.PI * z) / SPAN) : 0);
        }
        pos.needsUpdate = true;
        mesh.geometry.computeBoundingSphere();
      }
    };
    const followers = ['gear', 'gearKey', 'sleeve'].map((id) => f.s.parts.get(id)!);
    const ov = f.c.overlay;
    card(ov, 226, 30, 168, 150);
    const pl = inkPlot(ov, { x0: 252, x1: 384, y0: 156, y1: 46, xMax: 2, yMax: 6, xTicks: [0, 1, 2], yTicks: [0, 3, 6], xLabel: 'n / n_cr', yLabel: 'y / y₀', size: 9 });
    // A lightly damped shaft (ζ = 0,06), as on the notebook page.
    const zeta = 0.06;
    const amp = (r: number): number => 1 / Math.sqrt((1 - r * r) ** 2 + (2 * zeta * r) ** 2);
    const pts: [number, number][] = [];
    for (let r = 0; r <= 2; r += 0.01) pts.push([pl.x(r), pl.y(Math.min(6, amp(r)))]);
    svg('path', { d: pathOf(pts), fill: 'none', stroke: INK, 'stroke-width': 2 }, ov);
    line(ov, pl.x(1), pl.y(0), pl.x(1), pl.y(6), { stroke: RED, 'stroke-width': 1.2, 'stroke-dasharray': '4 3' });
    // The safe bands: below 0,75 and above 1,3 of the critical speed.
    for (const r of [0.75, 1.3]) line(ov, pl.x(r), pl.y(0), pl.x(r), pl.y(6), { stroke: GREEN, 'stroke-width': 1, 'stroke-dasharray': '3 3' });
    const model = RPM / N_CRIT;
    svg('circle', { r: 3.5, fill: GREEN, cx: pl.x(model), cy: pl.y(amp(model)) }, ov);
    text(ov, pl.x(model) + 4, pl.y(amp(model)) - 6, T('моделът', 'the model'), { size: 9, anchor: 'start', color: GREEN });
    const dot = svg('circle', { r: 4.5, fill: RED, stroke: '#fff', 'stroke-width': 1.5 }, ov);
    const big = text(ov, 14, 256, '', { size: 15, anchor: 'start' });
    text(ov, 14, 274, `n_cr = ${fmt(N_CRIT, 0)} min⁻¹ · n = ${fmt(RPM, 0)} min⁻¹`, { size: 11, anchor: 'start', color: PENCIL });
    const note = hand(ov, 14, 292, '', { size: 14, anchor: 'start', color: RED });
    return (t, dt) => {
      const u = (t + 6) % 14;
      // Up through the critical speed and back down; held just above it for a moment.
      const r = u < 7 ? 1.7 * ramp(0, 7, u) : u < 9 ? 1.7 : 1.7 * (1 - ramp(9, 14, u));
      f.turn(dt, 10 + 30 * r);
      const y = Math.min(6, amp(r));
      const shown = Math.min(9, 1.5 * y * (r > 0.02 ? 1 : 0));
      bend(shown);
      // The gear and its neighbours ride on the bent shaft.
      const ang = f.s.bodyAngles().shaft ?? 0;
      for (const p of followers) {
        const z = p.wrapper.position.z;
        const d = shown * Math.sin((Math.PI * z) / SPAN);
        p.content.position.x = -Math.sin(ang) * d;
        p.content.position.y = Math.cos(ang) * d;
      }
      dot.setAttribute('cx', pl.x(r).toFixed(1));
      dot.setAttribute('cy', pl.y(y).toFixed(1));
      big.textContent = `n = ${fmt(r, 2)} · n_cr`;
      note.textContent = r > 0.75 && r < 1.3 ? T('резонанс – минава се бързо!', 'resonance – pass it quickly!') : r >= 1.3 ? T('над критичните – отново спокойно', 'above the critical speed – calm again') : '';
      f.stage.textContent = T('провисването е преувеличено', 'the sag is exaggerated');
      frame(f, V(40, -6, 0), new THREE.Vector3(0.2 + 0.05 * Math.sin(t * 0.3), 0.32, 1), 112, 0.02, -0.24);
    };
  });
}
