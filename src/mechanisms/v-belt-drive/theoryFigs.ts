/**
 * Animated figures of the V-belt drive notebook, drawn with the drive itself (the parts of the Model tab): a cut
 * through the belts in the grooves of the motor pulley with the forces on the flanks; the drive turning with the
 * Forces tool's strand pulls and the tight and slack strand coloured; the drive beside the bars that choose the
 * number of belts; the deflection test on the long free span (the tight strand: the idler splits the slack one); the fan law with the belts painted by the stress tool;
 * the idle and the active arc on the motor pulley as the power grows; the Mounting tool's misaligned fan shaft seen
 * from above; and the life of the belts against the tension. Every number comes from params.ts.
 */
import * as THREE from 'three';
import type { IllustrationHandle, LabParam, MountingOverlay } from '../../core/types';
import { svg } from '../../ui/illus';
import { BLUE, GREEN, INK, ORANGE, PENCIL, RED, T, V, card, fmt, frame, inkPlot, line, modelFigure, pathOf, text, toolArrows, type ModelFig } from '../common/notebook3d';
import { vBeltDrive } from './index';
import { BELT_Z, BETA1_DEG, D0, D1, D2, FAN, KS, MU, MU_EFF, POWER_KW, R1, SPA } from './params';
import { STRANDS, beltState } from './loads';
import { ALLOWED_DEG, mountedOf } from './mounting';
import { BELT_LIFE, BELT_REQUIRED, fatigueOf } from './fatigue';

const drive = () => vBeltDrive;
const DEG = Math.PI / 180;
/** The drive without the motor, the fan and the base. */
const DRIVE = ['pulley1', 'bush1', 'keyMotor', 'motorShaft', 'belts', 'pulley2', 'bush2', 'keyFan', 'fanShaft', 'idler', 'idlerArm'];
/** Middle of the two pulleys, on the plane of the belts. */
const MID = V(FAN.x / 2, FAN.y / 2, BELT_Z);
const UX = FAN.x / D0.a;
const UY = FAN.y / D0.a;

/** The tool's values: its defaults with some of them changed. */
function valuesOf(params: LabParam[], over: Record<string, number>): Record<string, number> {
  const v: Record<string, number> = {};
  for (const p of params) v[p.id] = Number(p.default);
  return { ...v, ...over };
}

/** The stress tool's belt (and pulley) fields at `power` kW and the tension k·T₀. */
function paint(f: ModelFig, power: number, k: number, parts = ['belts']): void {
  const st = vBeltDrive.stress!;
  const fields = st.evaluate(valuesOf(st.params, { power: Math.max(0.01, power), k }), D0.cfg.rpm, f.s.bodyAngles()).fields;
  f.fields(fields.filter((q) => parts.includes(q.partId)));
}

/** The colours of the other parts while the belts are painted (painting fades every part it is not given). */
const FLAT: [string, [number, number, number]][] = [
  ['pulley1', [0.36, 0.38, 0.42]],
  ['pulley2', [0.36, 0.38, 0.42]],
  ['bush1', [0.72, 0.66, 0.5]],
  ['bush2', [0.72, 0.66, 0.5]],
  ['motorShaft', [0.78, 0.8, 0.83]],
  ['fanShaft', [0.78, 0.8, 0.83]],
  ['keyMotor', [0.45, 0.47, 0.5]],
  ['keyFan', [0.45, 0.47, 0.5]],
  ['idler', [0.36, 0.38, 0.42]],
  ['idlerArm', [0.3, 0.32, 0.35]],
];

/**
 * The belts as the figure draws them: `paint(fn)` colours each point by its (x, y) (the other parts keep flat
 * colours), `bend(fn)` moves each vertex of the belts by the (dx, dy) fn returns and hides the printed marks.
 */
function beltsOf(f: ModelFig) {
  const group = f.part('belts');
  const mesh = group.children.find((o) => (o as THREE.Mesh).isMesh && o.name !== 'marks') as THREE.Mesh;
  const pos = mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
  const base = Float32Array.from(pos.array as Float32Array);
  return {
    paint(fn: (x: number, y: number) => [number, number, number]): void {
      const m = new Map<string, (p: [number, number, number]) => [number, number, number]>(FLAT.map(([id, c]) => [id, () => c]));
      m.set('belts', (p) => fn(p[0], p[1]));
      f.s.paintStress(m);
    },
    bend(fn: (x: number, y: number) => [number, number]): void {
      for (let i = 0; i < pos.count; i++) {
        const [dx, dy] = fn(base[3 * i], base[3 * i + 1]);
        pos.setXY(i, base[3 * i] + dx, base[3 * i + 1] + dy);
      }
      pos.needsUpdate = true;
      mesh.geometry.computeBoundingSphere();
      const marks = group.getObjectByName('marks');
      if (marks) marks.visible = false;
    },
  };
}

type Strand = typeof STRANDS.tight;
/** Where (x, y) lies along a strand (0 … 1) and how far off it, or null when it is not on the free span. */
function onStrand(s: Strand, x: number, y: number): number | null {
  const px = x - s.atMotor[0];
  const py = y - s.atMotor[1];
  const along = (px * s.dir[0] + py * s.dir[1]) / s.length;
  const off = Math.abs(px * -s.dir[1] + py * s.dir[0]);
  return along > 0.02 && along < 0.98 && off < 16 ? along : null;
}

const DARK: [number, number, number] = [0.13, 0.13, 0.14];
const mixC = (a: [number, number, number], b: [number, number, number], k: number): [number, number, number] => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const RED3: [number, number, number] = [0.85, 0.2, 0.15];
const BLUE3: [number, number, number] = [0.22, 0.45, 0.85];
const ORANGE3: [number, number, number] = [0.95, 0.55, 0.12];

// ------------------------------------------------------------------ 1. The wedge

export function wedgeFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, drive, (f) => {
    f.keep(['pulley1', 'bush1', 'keyMotor', 'motorShaft', 'belts']);
    // The model's own cut: the plane through both axes; the cut faces in the parts' own colours.
    f.section(true);
    const flat = (c: [number, number, number]) => () => c;
    f.s.paintStress(
      new Map([
        ['pulley1', flat([0.52, 0.57, 0.64])],
        ['bush1', flat([0.72, 0.66, 0.5])],
        ['belts', flat([0.16, 0.16, 0.18])],
        ['motorShaft', flat([0.78, 0.8, 0.83])],
        ['keyMotor', flat([0.45, 0.47, 0.5])],
      ]),
    );
    const half = (SPA.angle(D1) / 2) * DEG;
    const out = V(-UX, -UY, 0);
    const at = (r: number, z: number): THREE.Vector3 => V(-UX * r, -UY * r, z);
    const q = [f.arrow(ORANGE, 1.1), f.arrow(ORANGE, 1.1)];
    const n = [f.arrow(RED, 0.8), f.arrow(RED, 0.8), f.arrow(RED, 0.8), f.arrow(RED, 0.8)];
    const zs = [BELT_Z - SPA.e / 2, BELT_Z + SPA.e / 2];
    const rMid = R1 - SPA.height / 2 + SPA.datumBelow;
    f.pin(at(R1 + 22, zs[0]), 'Q', { color: ORANGE, size: 15 });
    f.pin(at(rMid + 3, zs[0] - 17), 'N', { color: RED, size: 15 });
    const ov = f.c.overlay;
    card(ov, 248, 30, 146, 164);
    text(ov, 321, 50, T('плосък ремък', 'flat belt'), { size: 11, color: PENCIL });
    text(ov, 321, 68, `μ = ${fmt(MU, 2)}`, { size: 14 });
    text(ov, 321, 92, T('клинов ремък', 'V-belt'), { size: 11, color: PENCIL });
    text(ov, 321, 110, `μ′ = μ / sin ${SPA.angle(D1) / 2}°`, { size: 12 });
    text(ov, 321, 130, `= ${fmt(MU_EFF, 2)}`, { size: 16, color: ORANGE });
    text(ov, 321, 156, T(`×${fmt(1 / Math.sin(half), 1)} повече триене`, `×${fmt(1 / Math.sin(half), 1)} the friction`), { size: 12, color: GREEN });
    text(ov, 321, 174, T('при същото опъване', 'for the same tension'), { size: 10, color: PENCIL });
    text(ov, 14, 286, `N = Q / (2·sin ${SPA.angle(D1) / 2}°) = ${fmt(1 / (2 * Math.sin(half)), 2)}·Q`, { size: 13, anchor: 'start' });
    return (t, dt) => {
      f.turn(dt, 4);
      const k = 0.75 + 0.25 * Math.sin(t * 1.6);
      zs.forEach((z, i) => {
        q[i].set(at(R1 + 20 + 6 * k, z), at(R1 + 3, z));
        for (const side of [-1, 1]) {
          // The flank pushes the belt back out and towards its middle, square to the flank.
          const dir = out.clone().multiplyScalar(Math.sin(half)).add(V(0, 0, -side * Math.cos(half)));
          const foot = at(rMid, z + side * (SPA.bd / 2 - 0.6));
          n[i * 2 + (side > 0 ? 1 : 0)].set(foot.clone().addScaledVector(dir, -(9 + 9 * k)), foot.clone().addScaledVector(dir, -0.8));
        }
      });
      f.stage.textContent = T(`канал ${SPA.angle(D1)}° – клинът се вклинява`, `a ${SPA.angle(D1)}° groove – the wedge jams in`);
      frame(f, at(R1 - 2, BELT_Z), V(-UY - 0.12 * UX, UX - 0.12 * UY, 0.12), 30, 0.3, 0.02);
    };
  });
}

// ------------------------------------------------------------------ 2. Tight and slack side

export function strandsFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, drive, (f) => {
    f.keep(DRIVE, ['motor', 'pillows']);
    const own = beltsOf(f);
    const draw = toolArrows(f, (a) => a.group === 'strands' && a.label !== '', { maxLen: 110, width: 5 });
    const fo = vBeltDrive.forces!;
    const ov = f.c.overlay;
    card(ov, 8, 236, 250, 58);
    const ratio = text(ov, 18, 258, '', { size: 14, anchor: 'start' });
    text(ov, 18, 280, `F₁ / F₂ ≤ e^(μ′β) = ${fmt(D0.euler, 2)}`, { size: 12, anchor: 'start', color: PENCIL });
    let tick = 0;
    return (t, dt) => {
      f.turn(dt, 24);
      const u = 0.5 - 0.5 * Math.cos(((t + 4) / 5) * Math.PI);
      const power = POWER_KW * (0.15 + 0.85 * u);
      const s = beltState(D0, power, 1);
      draw(fo.evaluate(valuesOf(fo.params, { power, k: 1 }), D0.cfg.rpm).arrows);
      if (tick++ % 4 === 0) {
        const kt = Math.min(1, s.F1 / (1.2 * D0.forces.F1));
        const ks = Math.min(1, s.F2 / (1.2 * D0.forces.F1));
        own.paint((x, y) => (onStrand(STRANDS.tight, x, y) !== null ? mixC(DARK, RED3, 0.35 + 0.65 * kt) : onStrand(STRANDS.slack, x, y) !== null ? mixC(DARK, BLUE3, 0.35 + 0.65 * ks) : DARK));
      }
      ratio.textContent = `${fmt(power, 1)} kW: F₁ / F₂ = ${fmt(s.F1, 0)} / ${fmt(s.F2, 0)} = ${fmt(s.F1 / Math.max(1, s.F2), 2)}`;
      f.stage.textContent = T('долу опънат, горе отпуснат', 'tight below, slack above');
      frame(f, MID, V(0.05 * Math.sin(t * 0.3), 0.06, 1), 310, -0.05, 0.12);
    };
  });
}

// ------------------------------------------------------------------ 3. How many belts

export function beltsFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, drive, (f) => {
    f.keep(DRIVE, ['motor']);
    const ov = f.c.overlay;
    card(ov, 6, 136, 388, 158);
    const l = 150;
    const r = 370;
    const pMax = 12;
    const X = (v: number): number => l + (v / pMax) * (r - l);
    for (let v = 0; v <= pMax; v += 2) text(ov, X(v), 290, String(v), { size: 9, color: PENCIL });
    text(ov, r, 148, 'kW', { size: 9.5, anchor: 'end', color: PENCIL });
    const rows = [
      { name: T('двигател P', 'motor P'), v: POWER_KW, c: BLUE },
      { name: `× Ks ${fmt(KS, 1)} = P_d`, v: D0.Pd, c: ORANGE },
      { name: T(`ремък ø${D1}, таблица`, `belt ø${D1}, table`), v: D0.Pbasic + D0.Padd, c: PENCIL },
      { name: `× c₁ ${fmt(D0.c1, 2)} × c₃ ${fmt(D0.c3, 2)}`, v: D0.Pbelt, c: GREEN },
      { name: T(`${D0.z} ремъка`, `${D0.z} belts`), v: D0.z * D0.Pbelt, c: GREEN },
    ];
    const bars = rows.map((row, i) => {
      const y = 152 + i * 24;
      text(ov, l - 8, y + 11, row.name, { size: 10.5, anchor: 'end' });
      const bar = svg('rect', { x: l, y, width: 0, height: 14, fill: row.c, opacity: 0.85, rx: 2 }, ov);
      const val = text(ov, 0, y + 11, '', { size: 10.5, anchor: 'start' });
      return { row, bar, val };
    });
    line(ov, X(D0.Pd), 146, X(D0.Pd), 276, { stroke: ORANGE, 'stroke-width': 1.6, 'stroke-dasharray': '5 3' });
    const head = text(ov, 392, 44, '', { size: 15, anchor: 'end' });
    let lit = -1;
    return (t, dt) => {
      f.turn(dt, 20);
      const u = Math.min(1, ((t + 4) % 7) / 3);
      for (const b of bars) {
        const v = b.row.v * u;
        b.bar.setAttribute('width', (X(v) - l).toFixed(1));
        b.val.setAttribute('x', (X(v) + 4).toFixed(1));
        b.val.textContent = fmt(v, 2);
      }
      // When the bars are full the belts light up: the share of the design power each carries.
      const on = u >= 1 ? 1 : 0;
      if (on !== lit) {
        lit = on;
        if (on) paint(f, D0.Pd, 1, ['belts']);
        else f.fields(null);
        f.keep(DRIVE, ['motor']);
      }
      head.textContent = `z = ${fmt(D0.Pd, 1)} / ${fmt(D0.Pbelt, 2)} = ${fmt(D0.zExact, 2)} → ${D0.z}`;
      f.stage.textContent = T('колко ремъка', 'how many belts');
      frame(f, MID, V(0.3 + 0.06 * Math.sin(t * 0.3), 0.25, 1), 470, -0.1, 0.36);
    };
  });
}

// ------------------------------------------------------------------ 4. Tension and the deflection test

export function tensionFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, drive, (f) => {
    f.keep(DRIVE, ['motor']);
    const own = beltsOf(f);
    own.paint(() => DARK);
    const s = STRANDS.tight;
    const midOf = (): THREE.Vector3 => V(s.atMotor[0] + (s.dir[0] * s.length) / 2, s.atMotor[1] + (s.dir[1] * s.length) / 2, BELT_Z);
    const push = f.arrow(ORANGE, 4);
    const ov = f.c.overlay;
    card(ov, 236, 196, 158, 98);
    const force = text(ov, 315, 218, '', { size: 15, color: ORANGE });
    const def = text(ov, 315, 238, '', { size: 13 });
    text(ov, 315, 256, T(`клон ${fmt(D0.span, 0)} mm · ×3`, `span ${fmt(D0.span, 0)} mm · ×3`), { size: 10, color: PENCIL });
    text(ov, 315, 274, T(`вал: ${fmt(D0.forces.shaftMin, 0)} … ${fmt(D0.forces.shaftMax, 0)} N`, `shaft: ${fmt(D0.forces.shaftMin, 0)} … ${fmt(D0.forces.shaftMax, 0)} N`), { size: 11, color: GREEN });
    text(ov, 315, 288, T('T₀ … 1,5·T₀ (нови)', 'T₀ … 1.5·T₀ (new)'), { size: 9, color: PENCIL });
    const F = (D0.testMin + D0.testMax) / 2;
    return (t) => {
      f.turn(0);
      const u = 0.5 - 0.5 * Math.cos(((t + 2) % 4) * (Math.PI / 2));
      const d = D0.deflection * 3 * u;
      own.bend((x, y) => {
        const a = onStrand(s, x, y);
        if (a === null) return [0, 0];
        // Pushed in at the middle of the span: the strand bends to two straight halves.
        const k = d * (1 - Math.abs(2 * a - 1));
        return [-s.n[0] * k, -s.n[1] * k];
      });
      const m = midOf().addScaledVector(V(s.n[0], s.n[1], 0), -d + SPA.height);
      push.set(m.clone().addScaledVector(V(s.n[0], s.n[1], 0), 30 + 50 * u), m);
      force.textContent = `F = ${fmt(F * u, 1)} N`;
      def.textContent = `${T('провисване', 'deflection')} ${fmt(D0.deflection * u, 1)} mm`;
      f.stage.textContent = T('проверка с провисване', 'the deflection test');
      frame(f, MID, V(0.1, 0.12, 1), 300, 0.16, 0.14);
    };
  });
}

// ------------------------------------------------------------------ 5. The fan law

export function fanFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, drive, (f) => {
    f.keep([...DRIVE, 'impeller', 'rings', 'motor', 'pillows'], ['housing']);
    const ov = f.c.overlay;
    card(ov, 226, 30, 168, 150);
    const pl = inkPlot(ov, { x0: 252, x1: 384, y0: 156, y1: 46, xMin: 0.8, xMax: 1.2, yMax: 1.8, xTicks: [0.8, 1, 1.2], yTicks: [0, 1, 1.5], xLabel: 'n₂ / n₂₀', yLabel: 'P / P_motor', size: 9, digits: 1 });
    const pts: [number, number][] = [];
    for (let j = 0; j <= 40; j++) {
      const r = 0.8 + (0.4 * j) / 40;
      pts.push([pl.x(r), pl.y(r ** 3)]);
    }
    svg('path', { d: pathOf(pts), fill: 'none', stroke: INK, 'stroke-width': 2 }, ov);
    line(ov, pl.x(0.8), pl.y(1), pl.x(1.2), pl.y(1), { stroke: RED, 'stroke-width': 1.4, 'stroke-dasharray': '5 4' });
    const dot = svg('circle', { r: 4.5, stroke: '#fff', 'stroke-width': 1.5 }, ov);
    const head = text(ov, 14, 262, '', { size: 15, anchor: 'start' });
    const sub = text(ov, 14, 282, '', { size: 12, anchor: 'start', color: PENCIL });
    return (t, dt) => {
      const r = 1 + 0.15 * Math.sin((t + 2) * 0.8);
      const p = r ** 3;
      f.turn(dt, 22 * r);
      dot.setAttribute('cx', pl.x(r).toFixed(1));
      dot.setAttribute('cy', pl.y(p).toFixed(1));
      dot.setAttribute('fill', p > 1 ? RED : GREEN);
      head.textContent = T(`шайба ø${fmt(D2 / r, 0)} → ${fmt(p * POWER_KW, 1)} kW`, `pulley ø${fmt(D2 / r, 0)} → ${fmt(p * POWER_KW, 1)} kW`);
      head.setAttribute('fill', p > 1 ? RED : INK);
      sub.textContent = `P ~ n³ · ${T('двигател', 'motor')} ${fmt(POWER_KW, 1)} kW`;
      f.stage.textContent = p > 1 ? T('двигателят е претоварен', 'the motor is overloaded') : T('законът на вентилатора', 'the fan law');
      frame(f, V(FAN.x * 0.6, FAN.y * 0.6, -250), V(0.75 + 0.05 * Math.sin(t * 0.3), 0.5, 1), 560, 0.28, 0.06);
    };
  });
}

// ------------------------------------------------------------------ 6. Creep and the active arc

const RUN = beltState(D0, POWER_KW, 1);
/** The power the grip passes at T₀, kW. */
const PEAK_P = (RUN.FuMax * RUN.z * RUN.v) / 1000;

export function creepFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, drive, (f) => {
    f.keep(DRIVE, ['motor']);
    const own = beltsOf(f);
    const angIn = Math.atan2(STRANDS.tight.n[1], STRANDS.tight.n[0]);
    let angOut = Math.atan2(STRANDS.slack.n[1], STRANDS.slack.n[0]);
    while (angOut < angIn) angOut += 2 * Math.PI;
    const beta = angOut - angIn;
    f.leader(V(R1 * Math.cos(angIn + 0.25 * beta) * 1.08, R1 * Math.sin(angIn + 0.25 * beta) * 1.08, BELT_Z), T('покойна дъга', 'idle arc'), 24, 26, { color: PENCIL });
    f.leader(V(R1 * Math.cos(angOut - 0.1) * 1.08, R1 * Math.sin(angOut - 0.1) * 1.08, BELT_Z), T('работна φ', 'active φ'), 34, -10, { color: ORANGE });
    const head = text(f.c.overlay, 14, 282, '', { size: 14, anchor: 'start' });
    const top = Math.min(1.08 * PEAK_P, 15);
    let tick = 0;
    return (t, dt) => {
      f.turn(dt, 10);
      const u = 0.5 - 0.5 * Math.cos(((t + 3) / 6) * Math.PI);
      const power = 0.3 + (top - 0.3) * u;
      const s = beltState(D0, power, 1);
      const phi = Math.min(beta, s.active);
      const slips = s.slipSafety < 1;
      if (tick++ % 3 === 0) {
        const kt = Math.min(1, s.F1 / 700);
        const ks = Math.min(1, s.F2 / 700);
        own.paint((x, y) => {
          if (Math.hypot(x, y) < R1 + 14) {
            let a = Math.atan2(y, x);
            while (a < angIn) a += 2 * Math.PI;
            if (a <= angOut && a >= angOut - phi) return slips ? RED3 : ORANGE3;
            return DARK;
          }
          if (onStrand(STRANDS.tight, x, y) !== null) return mixC(DARK, RED3, 0.3 + 0.7 * kt);
          if (onStrand(STRANDS.slack, x, y) !== null) return mixC(DARK, BLUE3, 0.3 + 0.7 * ks);
          return DARK;
        });
      }
      head.textContent = slips
        ? T(`${fmt(power, 1)} kW: φ запълва ${fmt(BETA1_DEG, 0)}° – приплъзва`, `${fmt(power, 1)} kW: φ fills ${fmt(BETA1_DEG, 0)}° – it slips`)
        : T(`${fmt(power, 1)} kW: φ = ${fmt(phi / DEG, 0)}° от ${fmt(BETA1_DEG, 0)}°`, `${fmt(power, 1)} kW: φ = ${fmt(phi / DEG, 0)}° of ${fmt(BETA1_DEG, 0)}°`);
      head.setAttribute('fill', slips ? RED : INK);
      f.stage.textContent = T('пълзене по малката шайба', 'creep on the small pulley');
      frame(f, V(10, -10, BELT_Z), V(0.75 + 0.05 * Math.sin(t * 0.3), -0.5, 0.75), 135, -0.05, 0.1);
    };
  });
}

// ------------------------------------------------------------------ 7. Alignment

export function alignFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, drive, (f) => {
    f.keep(DRIVE, ['pillows']);
    const mo = vBeltDrive.mounting!;
    let overlay: MountingOverlay | null = null;
    let shown = '';
    const ov = f.c.overlay;
    card(ov, 6, 222, 388, 72);
    const head = text(ov, 16, 242, '', { size: 13, anchor: 'start' });
    const bx = 16;
    const bw = 368;
    const scale = 1.4 * ALLOWED_DEG;
    svg('rect', { x: bx, y: 254, width: bw, height: 12, fill: '#e6e8ec' }, ov);
    const offBar = svg('rect', { x: bx, y: 254, width: 0, height: 12 }, ov);
    const angBar = svg('rect', { x: bx, y: 254, width: 0, height: 12 }, ov);
    const lim = bx + (ALLOWED_DEG / scale) * bw;
    line(ov, lim, 250, lim, 270, { stroke: RED, 'stroke-width': 1.8, 'stroke-dasharray': '4 3' });
    text(ov, lim, 284, `${fmt(ALLOWED_DEG, 1)}°`, { size: 11, color: RED });
    text(ov, 384, 284, T('показано ×3', 'shown ×3'), { size: 9.5, anchor: 'end', color: PENCIL });
    return (t, dt) => {
      const u = ((t + 6) % 8) / 8;
      const off = Math.round(20 * Math.min(1, u / 0.4)) / 10;
      const ang = Math.round(30 * Math.min(1, Math.max(0, (u - 0.45) / 0.35))) / 100;
      const key = `${off}/${ang}`;
      if (key !== shown) {
        shown = key;
        const res = mo.evaluate(valuesOf(mo.params, { offset: off, angular: ang, mixed: 0, fitting: 1 }), D0.cfg.rpm);
        f.s.setBodyPose('fan', res.poses.fan ?? null);
        if (overlay) {
          f.c.scene.remove(overlay.object);
          overlay.dispose();
        }
        overlay = res.createOverlay();
        f.c.scene.add(overlay.object);
      }
      f.turn(dt, 8);
      overlay?.update(f.s.bodyAngles().motor ?? 0);
      const m = mountedOf(D0, off, ang, 0, 1);
      const bad = m.use > 1;
      offBar.setAttribute('width', ((m.offsetDeg / scale) * bw).toFixed(1));
      offBar.setAttribute('fill', bad ? RED : GREEN);
      angBar.setAttribute('x', (bx + (m.offsetDeg / scale) * bw).toFixed(1));
      angBar.setAttribute('width', ((m.angularDeg / scale) * bw).toFixed(1));
      angBar.setAttribute('fill', bad ? '#ff8a6a' : '#7fd8a6');
      head.textContent = `Δ = ${fmt(off, 1)} mm (${fmt(m.offsetDeg, 2)}°) + α = ${fmt(ang, 2)}° = ${fmt(m.totalDeg, 2)}°`;
      head.setAttribute('fill', bad ? RED : INK);
      f.stage.textContent = bad ? T('заедно – вече твърде много', 'together – now too much') : T('шайбите отгоре', 'the pulleys from above');
      frame(f, V(FAN.x / 2, FAN.y / 2, BELT_Z - 30), V(0.02, 1, 0.16 + 0.03 * Math.sin(t * 0.3)), 245, 0, 0.1);
    };
  });
}

// ------------------------------------------------------------------ 9. The life of the belts

const LIFE = (k: number, temp = BELT_LIFE.refTemp): number => fatigueOf(D0, POWER_KW, k, temp).belt.hours;
const K_SLIP = (() => {
  let k = 0.75;
  while (k < 1.5 && beltState(D0, POWER_KW, k).slipSafety < 1) k += 0.005;
  return k;
})();

export function lifeFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, drive, (f) => {
    f.keep(DRIVE, ['motor']);
    const ov = f.c.overlay;
    card(ov, 200, 30, 194, 160);
    const lg = (H: number): number => Math.log10(Math.min(1e6, Math.max(10, H)));
    const pl = inkPlot(ov, { x0: 228, x1: 384, y0: 166, y1: 46, xMin: 0.75, xMax: 2, yMin: 1, yMax: 6, xTicks: [1, 1.5, 2], yTicks: [2, 4, 6], xLabel: 'T / T₀', yLabel: 'lg h', size: 9, digits: 1 });
    const curve = (temp: number): string => {
      const pts: [number, number][] = [];
      for (let i = 0; i <= 100; i++) {
        const k = 0.75 + (1.25 * i) / 100;
        pts.push([pl.x(k), pl.y(lg(LIFE(k, temp)))]);
      }
      return pathOf(pts);
    };
    svg('path', { d: curve(50), fill: 'none', stroke: PENCIL, 'stroke-width': 1.3, 'stroke-dasharray': '5 4' }, ov);
    text(ov, pl.x(1.85), pl.y(lg(LIFE(1.85, 50))) + 14, '50 °C', { size: 9, color: PENCIL });
    svg('path', { d: curve(BELT_LIFE.refTemp), fill: 'none', stroke: INK, 'stroke-width': 2 }, ov);
    line(ov, pl.x(0.75), pl.y(lg(BELT_REQUIRED)), pl.x(2), pl.y(lg(BELT_REQUIRED)), { stroke: RED, 'stroke-width': 1.2, 'stroke-dasharray': '5 4' });
    text(ov, pl.x(2) - 2, pl.y(lg(BELT_REQUIRED)) - 4, `${fmt(BELT_REQUIRED, 0)} h`, { size: 9, anchor: 'end', color: RED });
    const dot = svg('circle', { r: 4.5, stroke: '#fff', 'stroke-width': 1.5 }, ov);
    const head = text(ov, 14, 266, '', { size: 15, anchor: 'start' });
    const sub = text(ov, 14, 286, '', { size: 12, anchor: 'start', color: PENCIL });
    let tick = 0;
    return (t, dt) => {
      f.turn(dt, 20);
      const u = 0.5 - 0.5 * Math.cos(((t + 2) / 6) * Math.PI);
      const k = 0.77 + 1.13 * u;
      const H = LIFE(k);
      if (tick++ % 4 === 0) paint(f, POWER_KW, k, ['belts', 'motorShaft', 'fanShaft']);
      const bad = H < BELT_REQUIRED;
      dot.setAttribute('cx', pl.x(k).toFixed(1));
      dot.setAttribute('cy', pl.y(lg(H)).toFixed(1));
      dot.setAttribute('fill', bad ? RED : GREEN);
      head.textContent = `${fmt(k, 2)}·T₀ → ${fmt(H, 0)} h`;
      head.setAttribute('fill', bad ? RED : INK);
      sub.textContent = k < K_SLIP ? T('твърде хлабав: приплъзва и загрява', 'too slack: it slips and heats up') : k > 1.5 ? T('твърде опънат: умора и лагери', 'too tight: fatigue and the bearings') : T('опънат както трябва', 'tensioned right');
      f.stage.textContent = T('животът според опъването', 'the life against the tension');
      frame(f, MID, V(0.35 + 0.05 * Math.sin(t * 0.3), 0.3, 1), 330, 0.32, 0.06);
    };
  });
}

