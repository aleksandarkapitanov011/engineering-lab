/**
 * Animated figures of the splined joint notebook, drawn with the model itself (the parts of the Model tab): the gear
 * slid onto the splines beside the eight flanks that share the torque, the joint cut open beside the tolerance zones
 * of d, D and B, the fork shifting the gear out of mesh and back with the shaft stopped, the flanks painted by their
 * pressure as the torque grows beside the pressure against the hub length, and the gear rocking in the play of the
 * width B beside the pressure of one key. Every number comes from params.ts.
 */
import * as THREE from 'three';
import type { IllustrationHandle } from '../../core/types';
import { svg } from '../../ui/illus';
import { BLUE, GREEN, INK, ORANGE, PENCIL, RED, T, V, card, fmt, frame, inkPlot, line, pathOf, ramp, text, modelFigure, type ModelFig } from '../common/notebook3d';
import { splinedHub } from './index';
import { COLLAR, GEAR1, HUB_L, HUB_Z, J0, P_ALLOW, SHARE, SPLINE, TOL, TRAVEL, Z } from './params';

const model = () => splinedHub;
const RI = SPLINE.d / 2;
const RO = SPLINE.D / 2;

/** The world point of a part at a point of its own frame (after the scene has been updated). */
function at(f: ModelFig, id: string, p: THREE.Vector3): THREE.Vector3 {
  const o = f.part(id);
  o.updateWorldMatrix(true, false);
  return o.localToWorld(p.clone());
}

/** A point given from the shaft axis (x along it, y up), wherever the scene has lifted the model to stand on its floor. */
const onAxis = (f: ModelFig, x: number, y: number, z = 0): THREE.Vector3 => V(x, y + f.s.root.position.y, z);

/** Slides the gear (and the fork with it, when asked) along the shaft by `off` mm from in mesh towards neutral. */
function shift(f: ModelFig, off: number, fork = false): void {
  f.part('gear').position.z = off;
  if (fork) f.part('fork').position.x = off;
}

/** The outline of a straight-sided spline round (cx, cy) in figure units: tips on `b`, roots on `a`, a tooth on top. */
function splineOutline(cx: number, cy: number, k: number, a: number, b: number, turn = 0): [number, number][] {
  const h = SPLINE.B / 2;
  const step = (2 * Math.PI) / SPLINE.N;
  const out: [number, number][] = [];
  const arc = (r: number, t0: number, t1: number): void => {
    for (let i = 0; i <= 6; i++) {
      const t = t0 + ((t1 - t0) * i) / 6 + turn;
      out.push([cx + k * r * Math.cos(t), cy - k * r * Math.sin(t)]);
    }
  };
  for (let i = 0; i < SPLINE.N; i++) {
    const c = Math.PI / 2 + i * step;
    arc(b, c - Math.asin(h / b), c + Math.asin(h / b));
    arc(a, c + Math.asin(h / a), c + step - Math.asin(h / a));
  }
  return out;
}

/** A flat arrow in the overlay, from (x1, y1) to (x2, y2). */
function arrowPath(x1: number, y1: number, x2: number, y2: number, head = 4): string {
  const a = Math.atan2(y2 - y1, x2 - x1);
  const hx = (s: number): string => (x2 - head * Math.cos(a + s * 0.45)).toFixed(1);
  const hy = (s: number): string => (y2 - head * Math.sin(a + s * 0.45)).toFixed(1);
  return `M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}M${hx(1)} ${hy(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}L${hx(-1)} ${hy(-1)}`;
}

/** Flank pressure at a torque (N·m) and a hub length (mm), from the reference case: p grows with T and falls with L. */
const pAt = (torque: number, L = HUB_L): number => (J0.p * torque * HUB_L) / (J0.T * L);

// ------------------------------------------------------------------ 1. A spline instead of a key

export function splineFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, model, (f) => {
    f.keep(['wall', 'shaft', 'gear']);
    const ov = f.c.overlay;
    card(ov, 236, 112, 158, 176);
    // The end view: the hub ring, the shaft's eight splines and the force on the driving flank of each.
    const cx = 315;
    const cy = 208;
    const k = 1.55;
    svg('circle', { cx, cy, r: (COLLAR.D / 2) * k, fill: ORANGE, opacity: 0.18, stroke: ORANGE, 'stroke-width': 1.4 }, ov);
    svg('path', { d: `${pathOf(splineOutline(cx, cy, k, RI, RO))}Z`, fill: BLUE, opacity: 0.25, stroke: BLUE, 'stroke-width': 1.6 }, ov);
    const flanks = Array.from({ length: SPLINE.N }, () => svg('path', { fill: 'none', stroke: RED, 'stroke-width': 1.8, 'stroke-linecap': 'round' }, ov));
    text(ov, 315, 128, T(`сечение: ${SPLINE.N} шлица`, `section: ${SPLINE.N} splines`), { size: 9.5 });
    text(ov, 315, 141, T(`всеки фланг ≈ ${fmt(J0.Fflank / 1000, 1)} kN при T`, `each flank ≈ ${fmt(J0.Fflank / 1000, 1)} kN at T`), { size: 9, color: RED });
    const read = text(ov, 12, 270, '', { size: 13, anchor: 'start' });
    text(ov, 12, 288, T(`p = 2T / (dm·h′·L·z·φ), φ = ${fmt(SHARE, 2)} – не носят всички поравно`, `p = 2T / (dm·h′·L·z·φ), φ = ${fmt(SHARE, 2)} – not all carry alike`), { size: 10, anchor: 'start', color: PENCIL });
    f.leader(() => at(f, 'shaft', V(0, RO, 100)), T(`шлици ${SPLINE.N} × ${SPLINE.d} × ${SPLINE.D}`, `splines ${SPLINE.N} × ${SPLINE.d} × ${SPLINE.D}`), -10, -52, { color: BLUE });
    f.leader(() => at(f, 'gear', V(0, GEAR1.da / 2, 0)), T('главина с шлицов отвор', 'hub with a splined bore'), 18, -36, { color: ORANGE });
    return (t, dt) => {
      // 10 s: the gear waits off the end, slides on, carries the torque while it turns, and slides off again.
      const u = t % 10;
      const off = u < 1.5 ? 90 : u < 4 ? 90 * (1 - ramp(1.5, 4, u)) : u < 8 ? 0 : 90 * ramp(8, 10, u);
      const load = u < 4 ? 0 : u < 5 ? ramp(4, 5, u) : u < 7.5 ? 1 : 1 - ramp(7.5, 8, u);
      shift(f, off);
      f.turn(dt, load > 0.01 ? 30 * load : 0);
      const torque = J0.T * load;
      // The driving flank of every spline, pushed square to it at the mid height, the arrow growing with the torque.
      const step = (2 * Math.PI) / SPLINE.N;
      const rm = (RI + RO) / 2;
      flanks.forEach((el, i) => {
        const c = Math.PI / 2 + i * step;
        const side = c + Math.asin(SPLINE.B / 2 / rm);
        const x = cx + k * rm * Math.cos(side);
        const y = cy - k * rm * Math.sin(side);
        const len = 4 + 16 * load;
        const tx = -Math.sin(side);
        const ty = -Math.cos(side);
        el.setAttribute('d', load > 0.02 ? arrowPath(x + tx * len, y + ty * len, x, y, 4) : '');
      });
      read.textContent = off > 1 ? T('колелото се плъзга по шлиците', 'the gear slides along the splines') : T(`T = ${fmt(torque, 0)} N·m → p = ${fmt(pAt(torque), 1)} MPa`, `T = ${fmt(torque, 0)} N·m → p = ${fmt(pAt(torque), 1)} MPa`);
      f.stage.textContent = T('1 · осем зъба вместо една шпонка', '1 · eight teeth instead of one key');
      frame(f, onAxis(f, 75, 5, 0), V(0.65, 0.45, 1), 120, 0.33, -0.05);
    };
  });
}

// ------------------------------------------------------------------ 2. Centring on d

export function centringFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, model, (f) => {
    f.section(true);
    f.keep(['wall', 'shaft', 'gear', 'washer']);
    const ov = f.c.overlay;
    card(ov, 226, 104, 168, 184);
    const pl = inkPlot(ov, { x0: 262, x1: 384, y0: 262, y1: 128, xMax: 6, yMin: -500, yMax: 150, xTicks: [], yTicks: [-400, -200, 0, 100], xLabel: '', yLabel: 'µm', size: 8 });
    line(ov, pl.x(0), pl.y(0), pl.x(6), pl.y(0), { stroke: PENCIL, 'stroke-width': 1 });
    const els = ['d', 'B', 'D'] as const;
    const boxes = els.map((key, i) => {
      const t = TOL[key];
      const box = (x: number, lo: number, hi: number, fill: string): SVGElement =>
        svg('rect', { x: pl.x(x), y: pl.y(hi), width: pl.x(x + 0.8) - pl.x(x), height: Math.max(1.5, pl.y(lo) - pl.y(hi)), fill, opacity: 0.3, stroke: fill, 'stroke-width': 1.4 }, ov);
      const g = [box(2 * i + 0.1, t.hole.lower, t.hole.upper, ORANGE), box(2 * i + 1.1, t.shaft.lower, t.shaft.upper, BLUE)];
      text(ov, pl.x(2 * i + 1), pl.y(100) - 4, key, { size: 11, weight: 700 });
      text(ov, pl.x(2 * i + 1), pl.y(-500) + 2, `${t.hole.name}/${t.shaft.name}`, { size: 8.5, color: PENCIL });
      return g;
    });
    text(ov, 312, 118, T('отвор (оранжево) и вал (синьо)', 'bore (orange) and shaft (blue)'), { size: 9 });
    const read = text(ov, 12, 270, '', { size: 13, anchor: 'start' });
    const read2 = text(ov, 12, 288, '', { size: 10, anchor: 'start', color: PENCIL });
    f.leader(() => at(f, 'gear', V(0, RI, -HUB_Z.end + 6)), T(`d ${SPLINE.d} – центрира`, `d ${SPLINE.d} – centres`), -24, -70, { color: GREEN });
    f.leader(() => at(f, 'gear', V(0, RO, HUB_Z.start + 10)), T(`D ${SPLINE.D} – хлабина`, `D ${SPLINE.D} – a gap`), -30, -40, { color: PENCIL });
    const say: Record<(typeof els)[number], [string, string]> = {
      d: [
        T(`d: H7/f7, ${J0.clearance.d.min} … ${J0.clearance.d.max} µm – колелото ляга тук`, `d: H7/f7, ${J0.clearance.d.min} … ${J0.clearance.d.max} µm – the gear sits here`),
        T('тясна хлабина: държи колелото кръгло на вала', 'a close clearance: it keeps the gear true on the shaft'),
      ],
      B: [
        T(`B: H11/d10, ${J0.clearance.B.min} … ${J0.clearance.B.max} µm – фланговете носят`, `B: H11/d10, ${J0.clearance.B.min} … ${J0.clearance.B.max} µm – the flanks carry`),
        T('хлабина за плъзгане; от нея идва луфтът', 'a clearance to slide; the play comes from it'),
      ],
      D: [
        T(`D: H10/a11, ${J0.clearance.D.min} … ${J0.clearance.D.max} µm – не се допират`, `D: H10/a11, ${J0.clearance.D.min} … ${J0.clearance.D.max} µm – they do not touch`),
        T('широка хлабина: D не центрира и не носи', 'a wide clearance: D neither centres nor carries'),
      ],
    };
    return (t) => {
      f.turn(0);
      const i = Math.floor(t / 3.5) % 3;
      boxes.forEach((g, j) => g.forEach((b) => b.setAttribute('opacity', j === i ? '0.55' : '0.15')));
      read.textContent = say[els[i]][0];
      read2.textContent = say[els[i]][1];
      f.stage.textContent = T('2 · центриране по малкия диаметър d', '2 · centred on the minor diameter d');
      frame(f, onAxis(f, 45, 25, 0), V(0.25, 0.2, 1), 85, 0.36, -0.04);
    };
  });
}

// ------------------------------------------------------------------ 3. Shifting with the shaft stopped

export function shiftFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, model, (f) => {
    const ov = f.c.overlay;
    card(ov, 248, 172, 146, 116);
    // The flank pressure against what is allowed when shifting stopped and under load.
    const x0 = 262;
    const sc = 1.6;
    const bars: [string, number, string][] = [
      [T('в шлиците', 'in the spline'), J0.p, INK],
      [T('позв. на спряло', 'allowed stopped'), P_ALLOW.idle.p, GREEN],
      [T('позв. под товар', 'allowed under load'), P_ALLOW.load.p, RED],
    ];
    bars.forEach(([lab, v, c], i) => {
      const y = 196 + i * 18;
      svg('rect', { x: x0, y, width: v * sc, height: 9, fill: c, opacity: 0.55 }, ov);
      text(ov, x0 + v * sc + 4, y + 8, fmt(v, i === 0 ? 1 : 0), { size: 9, anchor: 'start', color: c });
      text(ov, x0, y - 2, lab, { size: 8, anchor: 'start', color: PENCIL });
    });
    text(ov, 321, 186, 'p, MPa', { size: 9.5 });
    const force = text(ov, 321, 262, '', { size: 9.5 });
    const force2 = text(ov, 321, 276, '', { size: 8.5, color: PENCIL });
    const push = f.arrow(RED, 3);
    const read = text(ov, 12, 270, '', { size: 13, anchor: 'start' });
    const read2 = text(ov, 12, 288, '', { size: 10, anchor: 'start', color: PENCIL });
    f.leader(() => at(f, 'fork', V(0, 60, 0)), T('вилка', 'fork'), -30, -40, { color: RED });
    return (t, dt) => {
      // 14 s: running in mesh, stopping, shifting to neutral, waiting, shifting back, starting again.
      const u = t % 14;
      const rpm = u < 3 ? 40 : u < 4 ? 40 * (1 - ramp(3, 4, u)) : u < 10 ? 0 : u < 11 ? 40 * ramp(10, 11, u) : 40;
      const off = u < 4 ? 0 : u < 6 ? TRAVEL * ramp(4, 6, u) : u < 8 ? TRAVEL : u < 10 ? TRAVEL * (1 - ramp(8, 10, u)) : 0;
      shift(f, off, true);
      f.turn(dt, rpm);
      const moving = (u > 4 && u < 6) || (u > 8 && u < 10);
      const dir = u < 7 ? 1 : -1;
      const tip = at(f, 'fork', V(0, 70, 0));
      push.opacity(moving ? 1 : 0);
      if (moving) push.pushing(tip.clone().add(V(dir * -6, 0, 0)), V(dir, 0, 0), 26);
      const running = rpm > 0.5;
      read.textContent = running
        ? off < 1
          ? T(`зацепено: n₂ = ${fmt(J0.n2, 0)} min⁻¹, T₂ = ${fmt(J0.T2, 0)} N·m`, `in mesh: n₂ = ${fmt(J0.n2, 0)} min⁻¹, T₂ = ${fmt(J0.T2, 0)} N·m`)
          : T('потегля', 'starting')
        : moving
          ? T('вилката мести колелото – валът стои', 'the fork moves the gear – the shaft is stopped')
          : off > 1
            ? T('неутрално: колелото е извън зацепване', 'neutral: the gear is out of mesh')
            : T('спира, преди да превключи', 'it stops before shifting');
      read2.textContent = T(`ход ${TRAVEL} mm; фиксаторът държи двете положения`, `travel ${TRAVEL} mm; the detent holds both positions`);
      force.textContent = T('вилката: на спрял вал ≈ 0', 'fork: when stopped ≈ 0');
      force2.textContent = T(`под товар μ·2T/dm = ${fmt(J0.shiftForce / 1000, 1)} kN`, `under load μ·2T/dm = ${fmt(J0.shiftForce / 1000, 1)} kN`);
      f.stage.textContent = T('3 · превключване само на спрял вал', '3 · shift only with the shaft stopped');
      frame(f, onAxis(f, 50, 10, -60), V(0.9, 0.55, 0.8), 160, 0.3, -0.06);
    };
  });
}

// ------------------------------------------------------------------ 4. The length of the hub

export function lengthFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, model, (f) => {
    f.section(true);
    f.keep(['wall', 'shaft', 'gear']);
    const ov = f.c.overlay;
    card(ov, 226, 104, 168, 184);
    const pl = inkPlot(ov, { x0: 256, x1: 382, y0: 250, y1: 132, xMin: 20, xMax: 100, yMax: 80, xTicks: [20, 54, 100], yTicks: [0, 40, 80], xLabel: 'L, mm', yLabel: 'p, MPa', size: 8 });
    line(ov, pl.x(20), pl.y(P_ALLOW.idle.p), pl.x(100), pl.y(P_ALLOW.idle.p), { stroke: GREEN, 'stroke-width': 1.4, 'stroke-dasharray': '5 3' });
    text(ov, pl.x(98), pl.y(P_ALLOW.idle.p) - 4, T(`позв. ${P_ALLOW.idle.p}`, `allowed ${P_ALLOW.idle.p}`), { size: 8.5, anchor: 'end', color: GREEN });
    const curve = svg('path', { fill: 'none', stroke: RED, 'stroke-width': 2 }, ov);
    const dot = svg('circle', { r: 3, fill: RED }, ov);
    const need = text(ov, 310, 278, '', { size: 9, color: PENCIL });
    const read = text(ov, 12, 270, '', { size: 13, anchor: 'start' });
    const read2 = text(ov, 12, 288, '', { size: 10, anchor: 'start', color: PENCIL });
    f.leader(() => at(f, 'gear', V(0, RO, -HUB_Z.end + 8)), T('флангове под натиск', 'flanks under pressure'), -26, -64, { color: RED });
    let painted = -1;
    return (t) => {
      f.turn(0);
      // 12 s: the torque climbs past the allowable, holds, and lets go; the flanks are repainted in steps.
      const u = t % 12;
      const k = u < 8 ? 1.25 * ramp(0, 8, u) : u < 10 ? 1.25 : 1.25 * (1 - ramp(10, 12, u));
      const torque = J0.Tallow * k;
      const p = pAt(torque);
      const level = Math.round(k * 16);
      if (level !== painted) {
        painted = level;
        const q = pAt((J0.Tallow * level) / 16) / P_ALLOW.idle.p;
        const zMid = Z.engaged;
        const shaftField = (pt: [number, number, number]): number => {
          const r = Math.hypot(pt[0], pt[1]);
          return Math.abs(pt[2] - zMid) <= HUB_L / 2 && r >= RI - 0.6 && r <= RO + 0.6 ? q : 0;
        };
        const gearField = (pt: [number, number, number]): number => (Math.hypot(pt[0], pt[1]) <= RO + 1.5 ? q : 0);
        f.stress(new Map([['shaft', shaftField], ['gear', gearField]]), 1);
      }
      const pts: [number, number][] = [];
      for (let L = 20; L <= 100; L += 4) pts.push([pl.x(L), pl.y(Math.min(80, pAt(torque, L)))]);
      curve.setAttribute('d', pathOf(pts));
      dot.setAttribute('cx', pl.x(HUB_L).toFixed(1));
      dot.setAttribute('cy', pl.y(Math.min(80, p)).toFixed(1));
      need.textContent = T(`нужни L ≥ ${fmt((HUB_L * p) / P_ALLOW.idle.p, 0)} mm`, `L needed ≥ ${fmt((HUB_L * p) / P_ALLOW.idle.p, 0)} mm`);
      read.textContent = T(`T = ${fmt(torque, 0)} N·m: p = ${fmt(p, 1)} MPa`, `T = ${fmt(torque, 0)} N·m: p = ${fmt(p, 1)} MPa`);
      read2.textContent = T(`при L = ${HUB_L} mm държи до ${fmt(J0.Tallow, 0)} N·m (на спряло)`, `at L = ${HUB_L} mm it takes up to ${fmt(J0.Tallow, 0)} N·m (stopped)`);
      f.stage.textContent = T('4 · по-дълга главина – по-малък натиск', '4 · a longer hub – a lower pressure');
      frame(f, onAxis(f, 40, 15, 0), V(0.3, 0.25, 1), 125, 0.36, -0.04);
    };
  });
}

// ------------------------------------------------------------------ 5. Spline against key, and the play

export function keyFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, model, (f) => {
    f.keep(['shaft', 'gear']);
    const ov = f.c.overlay;
    card(ov, 236, 150, 158, 138);
    const x0 = 250;
    const sc = 0.72;
    const rows: [string, number, string][] = [
      [T(`шлици ${SPLINE.N} × ${SPLINE.d} × ${SPLINE.D}`, `spline ${SPLINE.N} × ${SPLINE.d} × ${SPLINE.D}`), J0.p, BLUE],
      [T(`една шпонка ${J0.key.b} × ${J0.key.h}`, `one key ${J0.key.b} × ${J0.key.h}`), J0.keyP, RED],
    ];
    rows.forEach(([lab, v, c], i) => {
      const y = 186 + i * 26;
      svg('rect', { x: x0, y, width: v * sc, height: 10, fill: c, opacity: 0.55 }, ov);
      text(ov, x0 + Math.min(v * sc, 112) + 4, y + 9, fmt(v, 0), { size: 9.5, anchor: 'start', color: c });
      text(ov, x0, y - 3, lab, { size: 8.5, anchor: 'start', color: PENCIL });
    });
    line(ov, x0 + P_ALLOW.idle.p * sc, 176, x0 + P_ALLOW.idle.p * sc, 228, { stroke: GREEN, 'stroke-width': 1.2, 'stroke-dasharray': '4 2' });
    text(ov, x0 + P_ALLOW.idle.p * sc, 240, T(`позв. ${P_ALLOW.idle.p}`, `allowed ${P_ALLOW.idle.p}`), { size: 8.5, color: GREEN });
    text(ov, 315, 166, T('натиск, MPa – същата главина', 'pressure, MPa – the same hub'), { size: 9.5 });
    text(ov, 315, 262, T(`луфт от B: ${fmt((J0.play.min * 180) / Math.PI, 2)} … ${fmt((J0.play.max * 180) / Math.PI, 2)}°`, `play from B: ${fmt((J0.play.min * 180) / Math.PI, 2)} … ${fmt((J0.play.max * 180) / Math.PI, 2)}°`), { size: 9 });
    text(ov, 315, 276, T(`на ø${GEAR1.d}: + ${fmt(J0.backlashAdd.min, 2)} … ${fmt(J0.backlashAdd.max, 2)} mm`, `on ø${GEAR1.d}: + ${fmt(J0.backlashAdd.min, 2)} … ${fmt(J0.backlashAdd.max, 2)} mm`), { size: 9, color: PENCIL });
    const read = text(ov, 12, 270, '', { size: 13, anchor: 'start' });
    text(ov, 12, 288, T(`шпонка: p = 2T / (d·(h − t₁)·l) – ${fmt(J0.keyP / J0.p, 0)} пъти повече`, `key: p = 2T / (d·(h − t₁)·l) – ${fmt(J0.keyP / J0.p, 0)} times as much`), { size: 10, anchor: 'start', color: PENCIL });
    f.leader(() => at(f, 'gear', V(0, GEAR1.da / 2, HUB_Z.start)), T('люлее се в хлабината B (×20)', 'rocks in the play of B (×20)'), 46, -14, { color: RED });
    return (t) => {
      f.turn(0);
      // The gear turned back and forth on the shaft by the largest play, twenty times enlarged.
      const swing = Math.sin(t * 1.6);
      f.part('gear').rotation.z = 20 * J0.play.max * swing;
      read.textContent = T(`${SPLINE.N} фланга делят момента: ${fmt(J0.p, 1)} срещу ${fmt(J0.keyP, 0)} MPa`, `${SPLINE.N} flanks share the torque: ${fmt(J0.p, 1)} against ${fmt(J0.keyP, 0)} MPa`);
      f.stage.textContent = T('5 · шлици или шпонка; луфтът', '5 · spline or key; the play');
      frame(f, onAxis(f, Z.engaged, 0, 0), V(1, 0.3, 0.5), 115, 0.4, -0.04);
    };
  });
}

