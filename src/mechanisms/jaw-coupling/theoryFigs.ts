/**
 * Animated figures of the jaw coupling notebook, drawn with the coupling itself (the parts of the Model tab): the
 * Model tab's own working cycle (start, run, a shock, stop) cut across the spider and painted by the stress tool;
 * the coupling warming up beside the bars that choose its size; one leg between two jaws as the torque rises to the
 * starting one, the pump hub lagging; the three kinds of misalignment shown on the pump half; and the spider warming
 * up while the allowed vibration torque falls. Every number comes from params.ts.
 */
import * as THREE from 'three';
import type { IllustrationHandle } from '../../core/types';
import { elastomerTemperatureFactor, vibrationFrequencyFactor } from '../../core/engineering';
import { svg } from '../../ui/illus';
import { rainbow } from '../../three/colormap';
import { BLUE, GREEN, INK, ORANGE, PENCIL, RED, T, V, card, fmt, frame, inkPlot, line, modelFigure, pathOf, ramp, text, type ModelFig } from '../common/notebook3d';
import { jawCoupling } from './index';
import { ALLOW, COUPLING, J0, KA_PUMP, POWER_KW, RM, RPM, START_RATIO, TEMP_C } from './params';
import { EXAGGERATION, cycleAt } from './motion';
import { fatigueOf } from './fatigue';

const coupling = () => jawCoupling;
const DEG = 180 / Math.PI;
/** The coupling and its two shafts, without the motor, the pump and the base. */
const COUPLING_PARTS = ['motorShaft', 'keyA', 'hubA', 'spider', 'pumpShaft', 'keyB', 'hubB'];
const PUMP_HALF = ['pumpShaft', 'keyB', 'hubB'];

/** The model's stress fields at `k` times the nominal torque. */
function paint(f: ModelFig, k: number, parts = ['spider', 'hubA', 'hubB']): void {
  const fields = jawCoupling.stress!.evaluate({ power: Math.max(0.01, POWER_KW * k), KA: 1, radial: 0 }, RPM, f.s.bodyAngles()).fields;
  f.fields(fields.filter((q) => parts.includes(q.partId)));
}

/** Twists the pump half by φ (rad, true size) against the motor half, the spider by half of it, drawn ×EXAGGERATION. */
function twist(f: ModelFig, phi: number): void {
  for (const id of PUMP_HALF) f.s.parts.get(id)!.content.rotation.z -= phi * EXAGGERATION;
  f.s.parts.get('spider')!.content.rotation.z -= (phi * EXAGGERATION) / 2;
}

/** The spider coloured by its temperature (20 °C blue … 80 °C red), the rest in its own colours. */
function warm(f: ModelFig, temp: number): void {
  const c = rainbow(Math.min(1, Math.max(0, (temp - 20) / 60)));
  f.s.paintStress(
    new Map<string, (p: [number, number, number]) => [number, number, number]>([
      ['spider', () => c],
      ['hubA', () => [0.62, 0.66, 0.7]],
      ['hubB', () => [0.62, 0.66, 0.7]],
      ['motorShaft', () => [0.75, 0.77, 0.8]],
      ['pumpShaft', () => [0.75, 0.77, 0.8]],
      ['keyA', () => [0.4, 0.42, 0.45]],
      ['keyB', () => [0.4, 0.42, 0.45]],
    ]),
  );
}

// ------------------------------------------------------------------ 1. How the torque goes across

export function torqueFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, coupling, (f) => {
    f.keep(COUPLING_PARTS);
    // Cut across the middle of the spider, looking at it from the pump side.
    f.section(true, { normal: new THREE.Vector3(-1, 0, 0), constant: 0 });
    const motion = jawCoupling.motions![0];
    f.s.playMotion(motion);
    const ov = f.c.overlay;
    card(ov, 262, 200, 132, 92);
    const tRow = text(ov, 328, 220, '', { size: 14 });
    const pRow = text(ov, 328, 240, '', { size: 12, color: RED });
    const phiRow = text(ov, 328, 258, '', { size: 12, color: BLUE });
    text(ov, 328, 276, `${COUPLING.jaws} ${T('носещи крака', 'driving legs')}`, { size: 10, color: PENCIL });
    f.pin(V(0, -COUPLING.D / 2 - 8, 0), T('гърбици A и B, звезда между тях', 'jaws A and B, the spider between'), { size: 12, color: INK });
    let tick = 0;
    return (t, dt) => {
      f.turn(dt);
      const tm = (f.s.motionTime() ?? t) % motion.duration;
      const c = cycleAt(tm);
      if (tick++ % 3 === 0) paint(f, c.torque);
      const Tn = c.torque * J0.T;
      tRow.textContent = `T = ${fmt(Tn, 0)} N·m`;
      pRow.textContent = `p = ${fmt(J0.p * c.torque, 2)} MPa`;
      phiRow.textContent = `φ = ${fmt((Tn / J0.CT) * DEG, 2)}° (×${EXAGGERATION})`;
      f.stage.textContent = tm < 2.5 ? T('пуск', 'start') : tm > 6 && tm < 7.2 ? T('удар!', 'a shock!') : tm > 10 && tm < 12 ? T('спиране', 'stopping') : c.torque > 0 ? T('работа', 'running') : T('покой', 'at rest');
      frame(f, V(0, 0, 0), new THREE.Vector3(1, 0.2 + 0.05 * Math.sin(t * 0.3), 0.28), 52, 0.18, 0.06);
    };
  });
}

// ------------------------------------------------------------------ 2. Choosing the size

export function sizeFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, coupling, (f) => {
    f.keep(COUPLING_PARTS);
    const ov = f.c.overlay;
    card(ov, 6, 150, 388, 144);
    const l = 150;
    const r = 380;
    const tMax = 400;
    const X = (v: number): number => l + (v / tMax) * (r - l);
    for (let v = 0; v <= tMax; v += 100) text(ov, X(v), 290, String(v), { size: 9, color: PENCIL });
    text(ov, r, 162, 'N·m', { size: 9.5, anchor: 'end', color: PENCIL });
    const rows: { name: () => string; v: (St: number) => number; c: string; limit?: number }[] = [
      { name: () => T('T от мощността', 'T from the power'), v: () => J0.T, c: BLUE },
      { name: () => `× KA ${fmt(KA_PUMP, 2)}`, v: () => J0.T * KA_PUMP, c: BLUE },
      { name: () => '× St', v: (St) => J0.T * KA_PUMP * St, c: ORANGE, limit: COUPLING.TKN },
      { name: () => `${T('пуск', 'start')} ×${fmt(START_RATIO, 1)} × St`, v: (St) => J0.Tstart * St, c: RED, limit: COUPLING.TKmax },
    ];
    const bars = rows.map((row, i) => {
      const y = 168 + i * 28;
      const name = text(ov, l - 8, y + 12, row.name(), { size: 10.5, anchor: 'end' });
      const bar = svg('rect', { x: l, y, width: 0, height: 16, fill: row.c, opacity: 0.85, rx: 2 }, ov);
      if (row.limit) {
        line(ov, X(row.limit), y - 3, X(row.limit), y + 19, { stroke: GREEN, 'stroke-width': 2.2 });
        text(ov, X(row.limit) + (row.limit === COUPLING.TKN ? 3 : -3), y - 4, row.limit === COUPLING.TKN ? `T_KN ${COUPLING.TKN}` : `T_Kmax ${COUPLING.TKmax}`, { size: 9, anchor: row.limit === COUPLING.TKN ? 'start' : 'end', color: GREEN });
      }
      const val = text(ov, 0, y + 12, '', { size: 10.5, anchor: 'start' });
      return { row, bar, val, name };
    });
    const head = text(ov, 392, 44, '', { size: 15, anchor: 'end' });
    const sub = text(ov, 392, 62, '', { size: 11, anchor: 'end', color: PENCIL });
    let tick = 0;
    return (t, dt) => {
      f.turn(dt, 12);
      const u = 0.5 - 0.5 * Math.cos((t / 6) * Math.PI);
      const temp = 20 + 60 * u;
      const St = elastomerTemperatureFactor(temp);
      if (tick++ % 4 === 0) warm(f, temp);
      for (const b of bars) {
        const v = b.row.v(St);
        b.bar.setAttribute('width', (X(v) - l).toFixed(1));
        b.bar.setAttribute('fill', b.row.limit && v > b.row.limit ? RED : b.row.c);
        b.val.setAttribute('x', (Math.min(X(v), r - 40) + 4).toFixed(1));
        b.val.textContent = fmt(v, 0);
        if (b.row.limit === COUPLING.TKN) b.name.textContent = `× St ${fmt(St, 2)}`;
      }
      head.textContent = `${fmt(temp, 0)} °C → St = ${fmt(St, 2)}`;
      sub.textContent = T(`моделът: ${TEMP_C} °C`, `the model: ${TEMP_C} °C`);
      f.stage.textContent = T('топлата звезда е по-мека', 'a warm spider is softer');
      frame(f, V(0, 0, 0), new THREE.Vector3(0.6 + 0.08 * Math.sin(t * 0.3), 0.45, 1), 100, 0.15, 0.3);
    };
  });
}

// ------------------------------------------------------------------ 3. Pressure on the legs and twist

export function legFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, coupling, (f) => {
    f.keep(COUPLING_PARTS);
    f.section(true, { normal: new THREE.Vector3(-1, 0, 0), constant: 0 });
    const ov = f.c.overlay;
    card(ov, 236, 30, 158, 140);
    const tTop = J0.Tstart * 1.05;
    const pl = inkPlot(ov, { x0: 262, x1: 384, y0: 146, y1: 46, xMax: tTop, yMax: J0.p * START_RATIO * 1.15, xTicks: [0, Math.round(J0.T), Math.round(J0.Tstart)], yTicks: [0, Math.floor(J0.p * START_RATIO)], xLabel: 'T, N·m', yLabel: 'p, MPa', size: 9 });
    svg('path', { d: pathOf([[pl.x(0), pl.y(0)], [pl.x(tTop), pl.y((J0.p * tTop) / J0.T)]]), fill: 'none', stroke: INK, 'stroke-width': 2 }, ov);
    const dot = svg('circle', { r: 4.5, fill: RED, stroke: '#fff', 'stroke-width': 1.5 }, ov);
    card(ov, 6, 238, 266, 64);
    const big = text(ov, 14, 256, '', { size: 15, anchor: 'start' });
    const sub = text(ov, 14, 274, '', { size: 12, anchor: 'start', color: BLUE });
    text(ov, 14, 292, `p = 2·T / (z · r_m · h · l)`, { size: 11, anchor: 'start', color: PENCIL });
    let tick = 0;
    return (t) => {
      const u = (t + 5) % 10;
      // Up to the starting torque and back.
      const k = START_RATIO * (u < 4 ? ramp(0, 4, u) : u < 6 ? 1 : 1 - ramp(6, 10, u));
      f.turn(0);
      twist(f, (k * J0.T) / J0.CT);
      if (tick++ % 3 === 0) paint(f, k);
      const Tn = k * J0.T;
      dot.setAttribute('cx', pl.x(Tn).toFixed(1));
      dot.setAttribute('cy', pl.y(J0.p * k).toFixed(1));
      big.textContent = `T = ${fmt(Tn, 0)} N·m → p = ${fmt(J0.p * k, 2)} MPa`;
      sub.textContent = `φ = T / C_T = ${fmt((Tn / J0.CT) * DEG, 2)}° · ${T('смачкване', 'squeeze')} ${fmt(((Tn / J0.CT) * RM), 2)} mm`;
      f.stage.textContent = k > 1.05 ? T('пускът мачка най-силно', 'the start squeezes hardest') : T('един крак между две гърбици', 'one leg between two jaws');
      frame(f, V(0, RM, 0), new THREE.Vector3(1, 0.08, 0.12), 23, 0.35, 0.36);
    };
  });
}

// ------------------------------------------------------------------ 4. Misalignment

export function misalignFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, coupling, (f) => {
    f.keep(COUPLING_PARTS);
    const half = PUMP_HALF.map((id) => f.s.parts.get(id)!);
    const base = half.map((p) => p.wrapper.position.clone());
    const spider = f.s.parts.get('spider')!;
    const spiderBase = spider.wrapper.position.clone();
    const ov = f.c.overlay;
    card(ov, 236, 214, 158, 78);
    const kind = text(ov, 315, 234, '', { size: 14 });
    const value = text(ov, 315, 254, '', { size: 12, color: RED });
    const allow = text(ov, 315, 272, '', { size: 11, color: GREEN });
    const shown = text(ov, 315, 287, '', { size: 9.5, color: PENCIL });
    const force = f.arrow(RED, 1.2);
    const SHOW = 20;
    // The angle is drawn smaller, or the pump hub would leave the spider.
    const SHOW_ANG = 6;
    return (t, dt) => {
      f.turn(dt, 10);
      const stage = Math.floor((t % 12) / 4);
      const s = Math.sin(((t % 4) / 4) * Math.PI);
      let radial = 0;
      let tilt = 0;
      let axial = 0;
      if (stage === 0) radial = ALLOW.radial * s;
      else if (stage === 1) tilt = ((ALLOW.angularDeg / DEG) * s * SHOW_ANG) / SHOW;
      else axial = ALLOW.axial * s;
      // The pump half moves as one: shifted up (radial), turned about the middle of the spider (angular) or pulled out
      // along the axis (axial); the spider follows halfway.
      half.forEach((p, i) => {
        const z = base[i].z;
        p.wrapper.position.set(base[i].x, base[i].y + radial * SHOW - z * Math.sin(tilt * SHOW), z * Math.cos(tilt * SHOW) + axial * SHOW * 0.4);
        p.wrapper.rotation.x = -tilt * SHOW;
      });
      spider.wrapper.position.set(spiderBase.x, spiderBase.y + (radial * SHOW) / 2, spiderBase.z + (axial * SHOW * 0.4) / 2);
      spider.wrapper.rotation.x = (-tilt * SHOW) / 2;
      const F = J0.grade.Cr * radial;
      force.set(V(30, COUPLING.D / 2 + 26 + F * 0.03, 0), V(30, COUPLING.D / 2 + 4, 0));
      force.group.visible = stage === 0 && F > 10;
      kind.textContent = stage === 0 ? T('радиална', 'radial') : stage === 1 ? T('ъглова', 'angular') : T('осова', 'axial');
      value.textContent = stage === 0 ? `ΔKr = ${fmt(radial, 2)} mm → F = ${fmt(F, 0)} N` : stage === 1 ? `ΔKw = ${fmt(ALLOW.angularDeg * s, 2)}°` : `ΔKa = ${fmt(axial, 2)} mm`;
      shown.textContent = `${T('показано', 'shown')} ×${stage === 1 ? SHOW_ANG : stage === 0 ? SHOW : 8}`;
      allow.textContent = `${T('доп.', 'allowed')} ${stage === 0 ? `${fmt(ALLOW.radial, 2)} mm` : stage === 1 ? `${fmt(ALLOW.angularDeg, 1)}°` : `${fmt(ALLOW.axial, 1)} mm`}`;
      f.stage.textContent = T('трите вида несъосност', 'the three kinds of misalignment');
      frame(f, V(0, 0, 0), new THREE.Vector3(0.15 + 0.05 * Math.sin(t * 0.3), 0.3, 1), 80, 0.08, 0.1);
    };
  });
}

// ------------------------------------------------------------------ 6. Vibration and temperature

export function vibrationFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, coupling, (f) => {
    f.keep(COUPLING_PARTS);
    const COLD = fatigueOf(J0, 2, ALLOW.radial, 20);
    const s = COLD.spider;
    const TKW = COLD.TKW;
    const top = Math.ceil((1.2 * TKW) / 10) * 10;
    const ov = f.c.overlay;
    card(ov, 196, 30, 198, 160);
    const pl = inkPlot(ov, { x0: 224, x1: 384, y0: 166, y1: 46, xMax: 3, yMax: top, xTicks: [0, 1, 2, 3], yTicks: [0, Math.round(top / 2), top], xLabel: 'lg f, Hz', yLabel: 'T_W, N·m', size: 9 });
    const curve = (St: number): string => {
      const pts: [number, number][] = [];
      for (let k = 0; k <= 60; k++) {
        const lf = (3 * k) / 60;
        pts.push([pl.x(lf), pl.y(Math.min(top, TKW / (St * vibrationFrequencyFactor(10 ** lf))))]);
      }
      return pathOf(pts);
    };
    svg('path', { d: curve(1), fill: 'none', stroke: PENCIL, 'stroke-width': 1.3, 'stroke-dasharray': '5 4' }, ov);
    const hot = svg('path', { d: curve(1), fill: 'none', stroke: BLUE, 'stroke-width': 2.2 }, ov);
    const pump = svg('circle', { r: 4.5, cx: pl.x(Math.log10(s.fPump)), cy: pl.y(s.TW) }, ov);
    const offset = svg('circle', { r: 4.5, cx: pl.x(Math.log10(s.fTurn)), cy: pl.y(s.Te) }, ov);
    text(ov, pl.x(Math.log10(s.fPump)) + 7, pl.y(s.TW) - 7, T('бутална помпа', 'piston pump'), { size: 9, anchor: 'start' });
    text(ov, pl.x(Math.log10(s.fTurn)) - 7, pl.y(s.Te) + 4, T('несъосност', 'offset'), { size: 9, anchor: 'end' });
    const head = text(ov, 14, 262, '', { size: 14, anchor: 'start' });
    const use = text(ov, 14, 282, '', { size: 12, anchor: 'start' });
    let tick = 0;
    return (t, dt) => {
      f.turn(dt, 14);
      const u = 0.5 - 0.5 * Math.cos((t / 5) * Math.PI);
      const temp = 20 + 60 * u;
      const St = elastomerTemperatureFactor(temp);
      if (tick++ % 4 === 0) warm(f, temp);
      hot.setAttribute('d', curve(St));
      const pu = s.usePump * St;
      const ou = s.useOffset * St;
      pump.setAttribute('fill', pu >= 1 ? RED : GREEN);
      offset.setAttribute('fill', ou >= 1 ? RED : GREEN);
      head.textContent = `${fmt(temp, 0)} °C · St = ${fmt(St, 2)}`;
      use.textContent = `${fmt(100 * pu, 0)} % + ${fmt(100 * ou, 0)} % = ${fmt(100 * (pu + ou), 0)} %`;
      use.setAttribute('fill', pu + ou >= 1 ? RED : GREEN);
      f.stage.textContent = T('звездата загрява', 'the spider warms up');
      frame(f, V(0, 0, 0), new THREE.Vector3(0.6 + 0.08 * Math.sin(t * 0.3), 0.45, 1), 96, 0.4, 0.06);
    };
  });
}
