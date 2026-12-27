/**
 * Animated figures of the bearing arrangement notebook, drawn with the arrangement itself (the parts of the Model
 * tab, the housing cut open): the loads of the Forces tool on the shaft with the overhung pinion; the locating ball
 * bearing in close-up, painted by the stress tool, as the axial force grows beside the equivalent-load graph; the
 * two bearings turning with the life against the load; the Model tab's own warm-up cycle with the floating inner
 * ring of the roller bearing; and the life bars as the reliability rises. Every number comes from params.ts.
 */
import * as THREE from 'three';
import type { IllustrationHandle } from '../../core/types';
import { bearingL10h, deepGrooveLoad, reliabilityFactor } from '../../core/engineering';
import { svg } from '../../ui/illus';
import { BLUE, GREEN, INK, ORANGE, PENCIL, RED, T, V, card, fmt, frame, hand, inkPlot, line, modelFigure, pathOf, ramp, text, toolArrows } from '../common/notebook3d';
import { bearingUnit } from './index';
import { ALPHA_STEEL, BEARING_A, BEARING_B, DELTA_T, J0, LIFE_TARGET, POWER_KW, RPM, SPAN } from './params';
import { cycleAt, growthAt } from './motion';
import { fatigueOf } from './fatigue';

const unit = () => bearingUnit;
const kN = (n: number): string => `${fmt(n / 1000, 2)} kN`;
const h100 = (h: number): string => fmt(Math.round(h / 100) * 100);

/** The model's stress fields at a share `k` of the power. */
function fieldsAt(k: number, angles: Record<string, number>) {
  return bearingUnit.stress!.evaluate({ power: Math.max(0.01, POWER_KW * k), KA: 1 }, RPM, angles).fields;
}

// ------------------------------------------------------------------ 1. The loads on the bearings

/** The shaft with its bearings, the housing and its covers ghosted round them. */
const INNER = ['shaft', 'pinion', 'pinionKey', 'couplingKey', 'bearingA', 'bearingB', 'innerB', 'circlip', 'sleeve', 'endPlate'];
const OUTER = ['housing', 'coverA', 'coverB', 'sealA', 'sealB'];

export function loadsFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, unit, (f) => {
    f.keep(INNER, OUTER);
    const draw = toolArrows(f, (a) => a.group === 'bearings' || (a.group === 'pinion' && a.label.startsWith('Fa')), { maxLen: 34 });
    const ov = f.c.overlay;
    card(ov, 228, 36, 166, 84);
    text(ov, 311, 54, `R_B = F·(L + c)/L`, { size: 11, color: BLUE });
    text(ov, 311, 72, `R_A = F·c/L`, { size: 11, color: BLUE });
    text(ov, 311, 92, T(`A носи и осовата Fa = ${kN(J0.Fa)}`, `A also takes the axial Fa = ${kN(J0.Fa)}`), { size: 10, color: ORANGE });
    text(ov, 311, 110, `L = ${fmt(SPAN, 0)} mm · c = ${fmt(J0.cfg.c, 0)} mm`, { size: 10, color: PENCIL });
    f.pin(V(0, 62, 0), T('A – фиксиран', 'A – locating'), { size: 13, color: INK });
    f.pin(V(SPAN, 62, 0), T('B – плаващ', 'B – floating'), { size: 13, color: INK });
    return (t, dt) => {
      const u = (t + 5) % 12;
      const k = u < 3 ? ramp(0, 3, u) : u < 9 ? 1 : 1 - ramp(9, 12, u);
      f.turn(dt, 6 + 10 * k);
      draw(bearingUnit.forces!.evaluate({ power: Math.max(0.01, POWER_KW * k), KA: 1 }, RPM).arrows);
      f.stage.textContent = T('колелото е на конзола', 'the pinion overhangs');
      frame(f, V(80, -10, 0), new THREE.Vector3(0.22 + 0.06 * Math.sin(t * 0.3), 0.42, 1), 125, 0.04, -0.3);
    };
  });
}

// ------------------------------------------------------------------ 2. The equivalent load of the ball bearing

export function equivalentFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, unit, (f) => {
    f.keep(['bearingA', 'shaft', 'circlip', 'housing', 'coverA'], []);
    f.section(true);
    const radial = f.arrow(BLUE, 1.6);
    const axial = f.arrow(ORANGE, 1.6);
    const Fr = J0.RA;
    const faMax = 3 * J0.Fa;
    const ov = f.c.overlay;
    card(ov, 222, 30, 172, 152);
    const P = (fa: number): number => deepGrooveLoad(Fr, fa, BEARING_A.C0).P;
    const pl = inkPlot(ov, { x0: 248, x1: 384, y0: 158, y1: 46, xMax: faMax / 1000, yMax: (P(faMax) * 1.15) / 1000, xTicks: [0, 1, 2, 3].map((i) => (i * faMax) / 3000), yTicks: [0, Math.round(P(faMax) / 1000)], xLabel: 'Fa, kN', yLabel: 'P, kN', size: 9, digits: 1 });
    const pts: [number, number][] = [];
    for (let i = 0; i <= 120; i++) {
      const fa = (faMax * i) / 120;
      pts.push([pl.x(fa / 1000), pl.y(P(fa) / 1000)]);
    }
    svg('path', { d: pathOf(pts), fill: 'none', stroke: INK, 'stroke-width': 2 }, ov);
    const eFa = deepGrooveLoad(Fr, J0.Fa, BEARING_A.C0).e * Fr;
    line(ov, pl.x(eFa / 1000), pl.y(0), pl.x(eFa / 1000), pl.y(P(faMax) / 1000), { stroke: PENCIL, 'stroke-width': 1, 'stroke-dasharray': '3 3' });
    text(ov, pl.x(eFa / 1000) + 3, pl.y(P(faMax) / 1000) + 9, 'Fa = e·Fr', { size: 9, anchor: 'start', color: PENCIL });
    svg('circle', { r: 3.5, fill: GREEN, cx: pl.x(J0.Fa / 1000), cy: pl.y(P(J0.Fa) / 1000) }, ov);
    const dot = svg('circle', { r: 4.5, fill: RED, stroke: '#fff', 'stroke-width': 1.5 }, ov);
    const big = text(ov, 14, 252, '', { size: 15, anchor: 'start' });
    const xy = text(ov, 14, 272, '', { size: 12, anchor: 'start', color: PENCIL });
    const note = hand(ov, 14, 292, '', { size: 14, anchor: 'start', color: RED });
    let tick = 0;
    return (t, dt) => {
      const u = (t + 4) % 12;
      const fa = faMax * (u < 7 ? ramp(0, 7, u) : u < 9 ? 1 : 1 - ramp(9, 12, u));
      f.turn(dt, 8);
      if (tick++ % 3 === 0) f.fields(fieldsAt(1, f.s.bodyAngles()).filter((q) => q.partId === 'bearingA'), 0.6 + (0.6 * P(fa)) / P(faMax));
      const r = BEARING_A.D / 2;
      radial.set(V(0, -r - 30, 0), V(0, -r - 4, 0));
      axial.pushing(V(BEARING_A.B / 2 + 2, BEARING_A.d / 2 + 6, 0), V(-1, 0, 0), 4 + (30 * fa) / faMax);
      const d = deepGrooveLoad(Fr, fa, BEARING_A.C0);
      dot.setAttribute('cx', pl.x(fa / 1000).toFixed(1));
      dot.setAttribute('cy', pl.y(d.P / 1000).toFixed(1));
      big.textContent = `Fr = ${kN(Fr)} · Fa = ${kN(fa)} → P = ${kN(d.P)}`;
      xy.textContent = `X = ${fmt(d.X, 2)} · Y = ${fmt(d.Y, 2)} · e = ${fmt(d.e, 2)}`;
      note.textContent = d.Y > 0 ? T('осовата сила вече се брои', 'the axial force now counts') : T('Fa ≤ e·Fr – само Fr', 'Fa ≤ e·Fr – Fr alone');
      f.stage.textContent = T('лагер A – 6208', 'bearing A – 6208');
      frame(f, V(0, 10, 0), new THREE.Vector3(0.55 + 0.08 * Math.sin(t * 0.3), 0.3, 1), 52, 0.4, 0.18);
    };
  });
}

// ------------------------------------------------------------------ 3. Life against load

export function lifeFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, unit, (f) => {
    f.keep(INNER, OUTER);
    const ov = f.c.overlay;
    card(ov, 222, 30, 172, 152);
    // Life against the load as a share of each bearing's own load in the model, on a log scale.
    const kMax = 2.5;
    const lg = (h: number): number => Math.log10(Math.max(100, Math.min(1e6, h)));
    const pl = inkPlot(ov, { x0: 250, x1: 384, y0: 158, y1: 46, xMin: 0.5, xMax: kMax, yMin: 2, yMax: 6, xTicks: [0.5, 1, 1.5, 2, 2.5], yTicks: [2, 3, 4, 5, 6], xLabel: T('товар ×', 'load ×'), yLabel: 'lg L10h', size: 9, digits: 1 });
    const life = (C: number, P: number, kind: 'ball' | 'roller'): number => bearingL10h(C, P, kind, RPM);
    const curves: [string, number, number, 'ball' | 'roller'][] = [
      [BLUE, BEARING_A.C, J0.A.P, 'ball'],
      [GREEN, BEARING_B.C, J0.B.P, 'roller'],
    ];
    for (const [color, C, P0, kind] of curves) {
      const pts: [number, number][] = [];
      for (let k = 0.5; k <= kMax + 1e-9; k += 0.02) pts.push([pl.x(k), pl.y(lg(life(C, P0 * k, kind)))]);
      svg('path', { d: pathOf(pts), fill: 'none', stroke: color, 'stroke-width': 2 }, ov);
    }
    line(ov, pl.x(0.5), pl.y(lg(LIFE_TARGET)), pl.x(kMax), pl.y(lg(LIFE_TARGET)), { stroke: RED, 'stroke-width': 1.3, 'stroke-dasharray': '5 3' });
    text(ov, pl.x(kMax) - 2, pl.y(lg(LIFE_TARGET)) - 3, `${T('цел', 'target')} ${fmt(LIFE_TARGET, 0)} h`, { size: 9, anchor: 'end', color: RED });
    const dots = curves.map(([color]) => svg('circle', { r: 4.5, fill: color, stroke: '#fff', 'stroke-width': 1.5 }, ov));
    const rowA = text(ov, 14, 258, '', { size: 13, anchor: 'start', color: BLUE });
    const rowB = text(ov, 14, 276, '', { size: 13, anchor: 'start', color: GREEN });
    text(ov, 14, 293, T('двойно товар → ~10 пъти по-кратък живот', 'twice the load → about a tenth of the life'), { size: 11, anchor: 'start', color: PENCIL });
    f.pin(V(0, 50, 0), 'A · 6208', { size: 12, color: BLUE });
    f.pin(V(SPAN, 50, 0), 'B · NU 208', { size: 12, color: GREEN });
    let tick = 0;
    return (t, dt) => {
      const k = 1.5 - Math.cos((t * Math.PI * 2) / 12);
      f.turn(dt, 10);
      const LA = life(BEARING_A.C, J0.A.P * k, 'ball');
      const LB = life(BEARING_B.C, J0.B.P * k, 'roller');
      if (tick++ % 4 === 0) {
        // Each bearing in green while it reaches the target life, in red when it does not.
        const ok = (h: number): [number, number, number] => (h >= LIFE_TARGET ? [0.18, 0.6, 0.35] : [0.82, 0.23, 0.17]);
        f.s.paintStress(
          new Map<string, (p: [number, number, number]) => [number, number, number]>([
            ['bearingA', () => ok(LA)],
            ['bearingB', () => ok(LB)],
            ['innerB', () => ok(LB)],
            ['shaft', () => [0.72, 0.74, 0.77]],
            ['pinion', () => [0.8, 0.6, 0.28]],
          ]),
        );
      }
      dots[0].setAttribute('cx', pl.x(k).toFixed(1));
      dots[0].setAttribute('cy', pl.y(lg(LA)).toFixed(1));
      dots[1].setAttribute('cx', pl.x(k).toFixed(1));
      dots[1].setAttribute('cy', pl.y(lg(LB)).toFixed(1));
      rowA.textContent = `A: P = ${kN(J0.A.P * k)} → L10h = ${h100(LA)} h`;
      rowB.textContent = `B: P = ${kN(J0.B.P * k)} → L10h = ${h100(LB)} h`;
      f.stage.textContent = `${T('товар', 'load')} × ${fmt(k, 2)}`;
      frame(f, V(64, -4, 0), new THREE.Vector3(0.2 + 0.06 * Math.sin(t * 0.3), 0.5, 1), 132, 0.3, -0.08);
    };
  });
}

// ------------------------------------------------------------------ 4. Locating and floating bearing

export function floatFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, unit, (f) => {
    f.keep(INNER, OUTER);
    const motion = bearingUnit.motions![0];
    f.s.playMotion(motion);
    const push = f.arrow(RED, 1.3);
    const ov = f.c.overlay;
    card(ov, 236, 214, 158, 78);
    const dTrow = text(ov, 315, 234, '', { size: 13 });
    const dLrow = text(ov, 315, 254, '', { size: 13, color: RED });
    text(ov, 315, 272, `ΔL = α·L·ΔT · α = ${fmt(ALPHA_STEEL * 1e6, 1)}·10⁻⁶ /K`, { size: 9.5, color: PENCIL });
    text(ov, 315, 286, T(`NU 208 позволява ±${fmt(BEARING_B.axialPlay, 1)} mm`, `the NU 208 allows ±${fmt(BEARING_B.axialPlay, 1)} mm`), { size: 9.5, color: GREEN });
    f.leader(V(0, 44, 0), T('A държи вала по оста', 'A holds the shaft axially'), 14, -40, { color: BLUE, anchor: 'start' });
    f.leader(V(SPAN, 44, 0), T('B: пръстенът се плъзга', 'B: the ring slides'), -10, -16, { color: GREEN, anchor: 'end' });
    return (t, dt) => {
      f.turn(dt);
      const tm = f.s.motionTime() ?? t;
      const c = cycleAt(tm % motion.duration);
      const g = growthAt(c.dT);
      // The growth pushes outwards from A towards B.
      push.set(V(SPAN + 12, 30, 0), V(SPAN + 14 + 2000 * g, 30, 0));
      dTrow.textContent = `ΔT = ${fmt(c.dT, 0)} K`;
      dLrow.textContent = `ΔL = ${fmt(g * 1000, 0)} µm (×100)`;
      f.stage.textContent = c.dT < 1 ? T('студено', 'cold') : c.dT < DELTA_T - 0.5 ? T('загрява', 'warming up') : T('топло – валът е по-дълъг', 'warm – the shaft is longer');
      frame(f, V(52, 0, 0), new THREE.Vector3(0.12 + 0.05 * Math.sin(t * 0.3), 0.55, 1), 112, 0.1, 0.08);
    };
  });
}

// ------------------------------------------------------------------ 6. Reliability

export function reliabilityFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, unit, (f) => {
    f.keep(INNER, OUTER);
    const model = fatigueOf(J0, J0.cfg.power, 90);
    const ov = f.c.overlay;
    card(ov, 6, 190, 388, 104);
    const l = 66;
    const r = 386;
    const hMax = 70000;
    const X = (h: number): number => l + (Math.min(h, hMax) / hMax) * (r - l);
    for (let v = 0; v <= hMax; v += 10000) text(ov, X(v), 290, fmt(v / 1000), { size: 9, color: PENCIL });
    text(ov, r, 204, T('живот, 1000 h', 'life, 1000 h'), { size: 9.5, anchor: 'end', color: PENCIL });
    line(ov, X(LIFE_TARGET), 200, X(LIFE_TARGET), 280, { stroke: RED, 'stroke-width': 1.3, 'stroke-dasharray': '5 3' });
    text(ov, X(LIFE_TARGET) + 3, 204, `${T('цел', 'target')} ${fmt(LIFE_TARGET, 0)} h`, { size: 9.5, anchor: 'start', color: RED });
    const rows = model.bearings.map((b, i) => {
      const y = 212 + i * 34;
      text(ov, l - 8, y + 12, b.name, { size: 15, anchor: 'end' });
      text(ov, l - 8, y + 24, b.kind === 'ball' ? '6208' : 'NU 208', { size: 8.5, anchor: 'end', color: PENCIL });
      svg('rect', { x: l, y, width: X(b.L10h) - l, height: 24, fill: 'none', stroke: PENCIL, 'stroke-width': 1.1, 'stroke-dasharray': '4 3' }, ov);
      const bar = svg('rect', { x: l, y, width: 0, height: 24, fill: BLUE, opacity: 0.85, rx: 2 }, ov);
      const val = text(ov, 0, y + 16, '', { size: 11, anchor: 'start' });
      return { b, bar, val };
    });
    const head = text(ov, 392, 44, '', { size: 15, anchor: 'end' });
    const sub = text(ov, 392, 62, '', { size: 11, anchor: 'end', color: PENCIL });
    f.pin(V(0, 50, 0), 'A', { size: 14, color: INK });
    f.pin(V(SPAN, 50, 0), 'B', { size: 14, color: INK });
    let tick = 0;
    return (t, dt) => {
      f.turn(dt, 10);
      const u = 0.5 - 0.5 * Math.cos((t / 6) * Math.PI);
      const R = 90 + 9 * u;
      const a1 = reliabilityFactor(R);
      head.textContent = `${T('надеждност', 'reliability')} ${fmt(R, 1)} %`;
      sub.textContent = `a1 = ${fmt(a1, 2)} → Ln = a1 · L10`;
      const lives = rows.map((row) => a1 * row.b.L10h);
      rows.forEach((row, i) => {
        const w = X(lives[i]) - l;
        row.bar.setAttribute('width', w.toFixed(1));
        row.bar.setAttribute('fill', lives[i] >= LIFE_TARGET ? GREEN : RED);
        row.val.setAttribute('x', (Math.max(X(lives[i]), X(row.b.L10h)) + 5).toFixed(1));
        row.val.textContent = `${h100(lives[i])} h`;
      });
      if (tick++ % 4 === 0) {
        const c = (h: number): [number, number, number] => (h >= LIFE_TARGET ? [0.18, 0.6, 0.35] : [0.82, 0.23, 0.17]);
        f.s.paintStress(
          new Map<string, (p: [number, number, number]) => [number, number, number]>([
            ['bearingA', () => c(lives[0])],
            ['bearingB', () => c(lives[1])],
            ['innerB', () => c(lives[1])],
            ['shaft', () => [0.72, 0.74, 0.77]],
            ['pinion', () => [0.8, 0.6, 0.28]],
          ]),
        );
      }
      f.stage.textContent = T('колко лагера ще доживеят', 'how many bearings live that long');
      frame(f, V(70, 0, 0), new THREE.Vector3(0.2 + 0.05 * Math.sin(t * 0.3), 0.5, 1), 112, 0.02, 0.3);
    };
  });
}
