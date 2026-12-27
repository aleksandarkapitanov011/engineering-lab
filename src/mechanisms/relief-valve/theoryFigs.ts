/**
 * Animated figures of the relief valve notebook, drawn with the valve itself (the parts of the Model tab, cut open
 * where the inside matters): the two forces on the poppet as the pressure builds and the oil runs to the tank, the
 * spring squeezed between its plates with its F–s line, the stress in the wire painted on the coils, the adjusting
 * screw turning down with the setting it gives, three springs on three kinds of seating as they are squeezed, and
 * the pressure against the flow. Every number comes from params.ts.
 */
import * as THREE from 'three';
import type { IllustrationHandle } from '../../core/types';
import { springRate } from '../../core/engineering';
import { figure3d } from '../../ui/illus3d';
import {
  BLUE,
  GREEN,
  INK,
  OIL,
  ORANGE,
  PENCIL,
  RED,
  T,
  V,
  card,
  flowDots,
  fmt,
  hand,
  inkPlot,
  line,
  modelFigure,
  pathOf,
  polyPath,
  ramp,
  smooth,
  text,
  type ModelFig,
} from '../common/notebook3d';
import { svg } from '../../ui/illus';
import { reliefValve } from './index';
import { AREA, BAR, CYCLE, PLATE, R, RANGE_BAR, SCREW, SHOW_LIFT, SPRING, V0, Y, cycleAt, flowPoint } from './params';
import { SPRING_COLOR, springGeometry } from './parts';

const valve = () => reliefValve;
const bar = (p: number): number => p / BAR;
const TAU = Math.PI * 2;

/** The spring's coils at another length (geometries are kept, one per half millimetre). */
function springLength(f: ModelFig): (length: number, lift?: number) => void {
  const inner = f.part('spring');
  const mesh = inner.children[0] as THREE.Mesh;
  const cache = new Map<number, THREE.BufferGeometry>();
  return (length, lift = 0) => {
    const key = Math.round(length * 2) / 2;
    let g = cache.get(key);
    if (!g) cache.set(key, (g = springGeometry(key)));
    if (mesh.geometry !== g) {
      mesh.geometry = g;
      for (const ch of mesh.children) (ch as THREE.Mesh).geometry = g;
    }
    inner.position.z = lift;
    inner.scale.z = 1;
  };
}

/** Moves a part that stands still on the Model tab (plate, screw) up or down by dy (mm). */
const shift = (f: ModelFig, id: string, dy: number): void => {
  f.s.parts.get(id)!.content.position.y = dy;
};

/** The way of the oil: up the P drilling, past the seat, round the cone and out through the T port. */
const OIL_PATH = [V(0, Y.bodyBottom, 0), V(0, -1.5, 0), V(6, 3, 0), V(13, Y.tPort, 0), V(30, Y.tPort, 0)];
/** Share of the way that lies below the seat (dots past it are hidden while the valve is shut). */
const SEAT_AT = (Y.seat - Y.bodyBottom - 1.5) / (Y.seat - Y.bodyBottom - 1.5 + 6.4 + 8.1 + 17);

// ------------------------------------------------------------------ 1. Two forces on the poppet

export function balanceFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, valve, (f) => {
    f.section(true);
    const k = 26 / V0.F1; // mm of arrow a newton
    const up = f.arrow(BLUE, 1.8);
    const down = f.arrow(GREEN, 1.8);
    let lift = 0;
    const dots = flowDots(f.c.scene, polyPath(OIL_PATH), 30, OIL, 1.25, () => (lift > 0 ? 1 : SEAT_AT));
    const pA = f.pin(V(3, -26, 0), '', { color: BLUE, anchor: 'start', size: 14 });
    const Fs = f.pin(() => V(3, Y.collar1 + 30 + lift * SHOW_LIFT, 0), '', { color: GREEN, anchor: 'start', size: 14 });
    f.pin(V(-10, -35, 0), 'P', { size: 17 });
    f.pin(V(33, Y.tPort + 2, 0), 'T', { size: 17 });
    f.pin(V(-24, Y.collar1 + 30, 0), T('пружина', 'spring'), { color: PENCIL, size: 13, anchor: 'end' });
    const pText = text(f.c.overlay, 392, 46, '', { size: 20, anchor: 'end', color: INK });
    const state = hand(f.c.overlay, 392, 70, '', { size: 15, anchor: 'end' });
    text(f.c.overlay, 392, 288, `A = ${fmt(AREA, 1)} mm² (ø${SEAT_D()})`, { size: 11, anchor: 'end', color: PENCIL });
    return (t, dt) => {
      f.turn(dt, 8);
      const u = f.s.bodyAngles().valve / TAU;
      const c = cycleAt(u);
      lift = c.lift;
      const ls = lift * SHOW_LIFT;
      const F = V0.F1 + V0.R * lift;
      up.pushing(V(0, Y.poppetTip + ls - 0.6, 0), V(0, 1, 0), c.p * AREA * k);
      down.pushing(V(0, Y.collar1 + ls + 0.4, 0), V(0, -1, 0), F * k);
      dots(t, lift > 0 ? 0.35 * (lift / V0.lift) : 0, 1);
      pA.textContent = `p·A = ${fmt(c.p * AREA)} N`;
      Fs.textContent = `F = ${fmt(F)} N`;
      pText.textContent = `p = ${fmt(bar(c.p), 1)} bar`;
      state.textContent = lift > 0 ? T('отворен → T', 'open → T') : T('затворен', 'shut');
      state.setAttribute('fill', lift > 0 ? ORANGE : GREEN);
      const x = ((u % 1) + 1) % 1;
      f.stage.textContent =
        x < CYCLE.rise
          ? T('налягането расте – p·A < F', 'the pressure builds – p·A < F')
          : x < CYCLE.full
            ? T('p·A = F – конусът се вдига', 'p·A = F – the poppet lifts')
            : x < CYCLE.shut
              ? T('дебитът спада – пружината затваря', 'the flow drops – the spring shuts it')
              : T('затворен – налягането пада', 'shut – the pressure falls');
      const sway = 0.14 * Math.sin(t * 0.35);
      f.c.view(V(12, 34, 0), new THREE.Vector3(0.3 + sway, 0.12, 1), 80);
    };
  });
}
const SEAT_D = (): string => fmt(Math.sqrt((4 * AREA) / Math.PI), 0);

// ------------------------------------------------------------------ 2. The rate and the F–s line

export function rateFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, valve, (f) => {
    f.keep(['poppet', 'spring', 'plate']);
    const setL = springLength(f);
    const sMax = SPRING.L0 - V0.Lc;
    const push = f.arrow(RED, 1.6);
    const ov = f.c.overlay;
    card(ov, 226, 34, 168, 200);
    const pl = inkPlot(ov, { x0: 256, x1: 380, y0: 206, y1: 62, xMax: 36, yMax: 900, xTicks: [0, 10, 20, 30], yTicks: [0, 300, 600, 900], xLabel: 's, mm', yLabel: 'F, N', size: 9 });
    svg('rect', { x: pl.x(sMax - V0.Sa), y: pl.y(900), width: pl.x(sMax) - pl.x(sMax - V0.Sa), height: pl.y(0) - pl.y(900), fill: RED, opacity: 0.12 }, ov);
    line(ov, pl.x(sMax), pl.y(0), pl.x(sMax), pl.y(900), { stroke: RED, 'stroke-width': 1.2, 'stroke-dasharray': '4 3' });
    text(ov, pl.x(sMax) - 2, pl.y(900) + 10, T('блок', 'solid'), { size: 9.5, anchor: 'end', color: RED });
    svg('path', { d: pathOf([[pl.x(0), pl.y(0)], [pl.x(sMax), pl.y(V0.R * sMax)]]), stroke: BLUE, 'stroke-width': 2.6, fill: 'none' }, ov);
    svg('circle', { cx: pl.x(V0.s1), cy: pl.y(V0.F1), r: 4, fill: GREEN }, ov);
    text(ov, pl.x(V0.s1) - 6, pl.y(V0.F1) - 6, `F₁ = ${fmt(V0.F1)} N`, { size: 10, anchor: 'end', color: GREEN });
    const dot = svg('circle', { r: 5, fill: ORANGE, stroke: '#fff', 'stroke-width': 1.5 }, ov);
    text(ov, 266, 82, `R = ${fmt(V0.R, 1)} N/mm`, { size: 12, anchor: 'start', color: BLUE });
    const Lpin = f.pin(() => V(-SPRING.D / 2 - 6, Y.collar1 + Lnow / 2, 0), '', { anchor: 'end', size: 15 });
    const Fpin = f.pin(() => V(4, Y.collar1 + Lnow + PLATE.t + 24, 0), '', { anchor: 'start', size: 14, color: RED });
    let Lnow = SPRING.L0;
    f.stage.textContent = T('2 · коравина: F = R·s', '2 · rate: F = R·s');
    return (t, dt) => {
      f.turn(dt);
      const s = sMax * (0.5 - 0.5 * Math.cos((TAU * t) / 9));
      Lnow = SPRING.L0 - s;
      setL(Lnow);
      shift(f, 'plate', Lnow - V0.L1);
      const F = V0.R * s;
      push.pushing(V(0, Y.collar1 + Lnow + PLATE.t + 0.3, 0), V(0, -1, 0), 6 + F * 0.03);
      Lpin.textContent = `L = ${fmt(Lnow, 1)} mm`;
      Fpin.textContent = `F = ${fmt(F)} N`;
      dot.setAttribute('cx', pl.x(s).toFixed(1));
      dot.setAttribute('cy', pl.y(F).toFixed(1));
      f.c.view(V(44, 40, 0), new THREE.Vector3(0.5 + 0.12 * Math.sin(t * 0.3), 0.32, 1), 64);
    };
  });
}

// ------------------------------------------------------------------ 3. Stress in the wire

export function stressFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, valve, (f) => {
    f.keep(['spring'], ['poppet', 'plate']);
    const setL = springLength(f);
    const rm = SPRING.D / 2;
    const half = SPRING.d / 2;
    /** Shear at the surface of the wire against the force (MPa): k·τ on the inside of the coil, less outside. */
    const tauAt = (F: number, r: number): number => (V0.tau1 / V0.F1) * F * (1 + (V0.k - 1) * ((rm - r) / half));
    let F = 0;
    let Lnow = SPRING.L0;
    const ov = f.c.overlay;
    card(ov, 248, 182, 146, 108);
    const x0 = 286;
    const w = 96;
    const sc = (v: number): number => (w * v) / 1000;
    const rows: [string, number, string][] = [
      ['τ₁', V0.tau1, BLUE],
      ['τ₁k', V0.tau1k, ORANGE],
      ['τc', V0.tauC, RED],
    ];
    rows.forEach(([n, v, c], i) => {
      const y = 198 + i * 26;
      text(ov, x0 - 6, y + 9, n, { size: 11, anchor: 'end' });
      svg('rect', { x: x0, y, width: sc(v), height: 12, rx: 2, fill: c, opacity: 0.85 }, ov);
      text(ov, x0 + 3, y + 22, `${fmt(v)} MPa`, { size: 9, anchor: 'start', color: PENCIL });
    });
    line(ov, x0 + sc(V0.allow), 190, x0 + sc(V0.allow), 280, { stroke: GREEN, 'stroke-width': 2 });
    text(ov, x0 + sc(V0.allow), 288, `0,5·Rm = ${fmt(V0.allow)}`, { size: 9.5, color: GREEN });
    const live = text(ov, 392, 44, '', { size: 16, anchor: 'end' });
    text(ov, 392, 62, `k = ${fmt(V0.k, 3)}  (w = ${fmt(SPRING.D / SPRING.d, 2)})`, { size: 11, anchor: 'end', color: PENCIL });
    f.pin(() => V(0, Y.collar1 + Lnow * 0.62, -(rm - half)), T('вътре: k·τ', 'inside: k·τ'), { color: RED, size: 14, dy: -4 });
    f.pin(() => V(-(rm + half) - 2, Y.collar1 + Lnow * 0.35, 0), T('вън', 'outside'), { color: BLUE, size: 14, anchor: 'end' });
    f.stage.textContent = T('3 · усукване в телта', '3 · torsion in the wire');
    let frame = 0;
    return (t, dt) => {
      f.turn(dt);
      F = V0.F2 * (0.5 - 0.5 * Math.cos((TAU * t) / 7));
      Lnow = SPRING.L0 - F / V0.R;
      setL(Lnow);
      shift(f, 'plate', Lnow - V0.L1);
      if (frame++ % 2 === 0 || dt === 0) f.stress(new Map([['spring', (p: [number, number, number]) => tauAt(F, Math.hypot(p[0], p[1]))]]), V0.allow);
      live.textContent = `F = ${fmt(F)} N → τ·k = ${fmt(tauAt(F, rm - half))} MPa`;
      f.c.view(V(18, Y.collar1 + 30, 0), new THREE.Vector3(0.35 + 0.15 * Math.sin(t * 0.3), 0.75, 1), 46);
    };
  });
}

// ------------------------------------------------------------------ 4. The setting with the screw

export function settingFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, valve, (f) => {
    f.section(true);
    const setL = springLength(f);
    const screw = f.part('screw');
    const ov = f.c.overlay;
    card(ov, 228, 92, 166, 150);
    const nMax = 25;
    const pl = inkPlot(ov, { x0: 254, x1: 380, y0: 220, y1: 112, xMax: nMax, yMax: 180, xTicks: [0, 10, 20], yTicks: [0, 60, 120, 180], xLabel: T('обороти', 'turns'), yLabel: 'p, bar', size: 9 });
    svg('rect', { x: pl.x(0), y: pl.y(RANGE_BAR[1]), width: pl.x(nMax) - pl.x(0), height: pl.y(RANGE_BAR[0]) - pl.y(RANGE_BAR[1]), fill: GREEN, opacity: 0.12 }, ov);
    const limit = (p: number, c: string, name: string): void => {
      line(ov, pl.x(0), pl.y(p), pl.x(nMax), pl.y(p), { stroke: c, 'stroke-width': 1.1, 'stroke-dasharray': '4 3' });
      text(ov, pl.x(nMax), pl.y(p) - 3, name, { size: 8.5, anchor: 'end', color: c });
    };
    limit(bar(V0.pSolid), RED, T('блок', 'solid'));
    limit(V0.pGapLimit, ORANGE, 'Sa');
    const nSolid = bar(V0.pSolid) / V0.barPerTurn;
    svg('path', { d: pathOf([[pl.x(0), pl.y(0)], [pl.x(nSolid), pl.y(bar(V0.pSolid))]]), stroke: BLUE, 'stroke-width': 2.4, fill: 'none' }, ov);
    const dot = svg('circle', { r: 4.5, fill: ORANGE, stroke: '#fff', 'stroke-width': 1.5 }, ov);
    const pText = text(ov, 392, 46, '', { size: 20, anchor: 'end' });
    const nText = text(ov, 392, 68, '', { size: 12, anchor: 'end', color: PENCIL });
    text(ov, 378, 204, `${fmt(V0.barPerTurn, 1)} bar ${T('на оборот', 'a turn')}`, { size: 10, anchor: 'end', color: BLUE });
    f.pin(() => V(SCREW.d / 2 + 3, screwTop - 8, 0), `M${SCREW.d}×${fmt(SCREW.pitch, 1)}`, { anchor: 'start', size: 13 });
    f.pin(V(-R.bonnetAf / 2 - 2, Y.bonnetTop + 4, 0), T('контрагайка', 'lock nut'), { anchor: 'end', size: 12, color: PENCIL });
    let screwTop = 0;
    f.stage.textContent = T('4 · настройка с винта', '4 · setting with the screw');
    return (t, dt) => {
      f.turn(dt);
      const k = 0.5 - 0.5 * Math.cos((TAU * t) / 11);
      const p = RANGE_BAR[0] + (RANGE_BAR[1] - RANGE_BAR[0]) * k;
      const s = (p * BAR * AREA) / V0.R;
      const Lnow = SPRING.L0 - s;
      const dy = Lnow - V0.L1;
      setL(Lnow);
      shift(f, 'plate', dy);
      shift(f, 'screw', dy);
      screw.rotation.y = (dy / SCREW.pitch) * TAU;
      screwTop = Y.collar1 + Lnow + PLATE.t + SCREW.length;
      const n = s / SCREW.pitch;
      dot.setAttribute('cx', pl.x(n).toFixed(1));
      dot.setAttribute('cy', pl.y(p).toFixed(1));
      pText.textContent = `p = ${fmt(p)} bar`;
      nText.textContent = `${T('винтът е завит', 'screw in')} ${fmt(n, 1)} ${T('об.', 'turns')} · s = ${fmt(s, 1)} mm`;
      f.c.view(V(44, 42, 0), new THREE.Vector3(0.26 + 0.1 * Math.sin(t * 0.3), 0.14, 1), 82);
    };
  });
}

// ------------------------------------------------------------------ 5. Buckling and the seating of the ends

export function buckleFig(host: HTMLElement): IllustrationHandle {
  return figure3d(host, (c) => {
    const kinds = [
      { x: -46, nu: 0.5, sK: V0.buckleGuided, name: T('водени', 'guided'), color: GREEN },
      { x: 0, nu: 1, sK: V0.buckleBalls, name: T('на сфери', 'on balls'), color: BLUE },
      { x: 46, nu: 2, sK: V0.buckleFree, name: T('единият свободен', 'one end free'), color: RED },
    ];
    const cache = new Map<number, THREE.BufferGeometry>();
    const base = (len: number): THREE.BufferGeometry => {
      const key = Math.round(len * 2) / 2;
      let g = cache.get(key);
      if (!g) cache.set(key, (g = springGeometry(key, 8, 32)));
      return g;
    };
    const mat = c.kit.paint(SPRING_COLOR, 0.55, 0.35);
    const steel = c.kit.steel();
    const plateGeo = new THREE.CylinderGeometry(17, 17, 3, 40);
    const spigotGeo = new THREE.CylinderGeometry(R.spigot, R.spigot, 5, 32);
    const ball = new THREE.SphereGeometry(3.2, 20, 14);
    const items = kinds.map((k) => {
      const geo = base(SPRING.L0).clone();
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.x = -Math.PI / 2;
      const g = new THREE.Group();
      g.position.x = k.x;
      g.add(mesh);
      const bottom = new THREE.Mesh(plateGeo, steel);
      bottom.position.y = -1.5;
      const top = new THREE.Group();
      const topPlate = new THREE.Mesh(plateGeo, steel);
      topPlate.position.y = 1.5;
      top.add(topPlate);
      g.add(bottom, top);
      if (k.nu === 0.5) {
        const s0 = new THREE.Mesh(spigotGeo, steel);
        s0.position.y = 2.5;
        const s1 = new THREE.Mesh(spigotGeo, steel);
        s1.position.y = -2.5;
        g.add(s0);
        top.add(s1);
      } else if (k.nu === 1) {
        const b0 = new THREE.Mesh(ball, steel);
        b0.position.y = -6;
        const b1 = new THREE.Mesh(ball, steel);
        b1.position.y = 6;
        bottom.position.y = -1.5;
        g.add(b0);
        top.add(b1);
      }
      c.scene.add(g);
      return { k, geo, mesh, top, g };
    });
    const ov = c.overlay;
    kinds.forEach((k, i) => {
      const xs = 72 + i * 128;
      text(ov, xs, 256, k.name, { size: 12.5, color: INK });
      text(ov, xs, 272, `ν = ${fmt(k.nu, 1)}`, { size: 12, color: PENCIL });
      text(ov, xs, 290, Number.isFinite(k.sK) ? `s_K = ${fmt(k.sK, 1)} mm` : T('не се изкълчва', 'does not buckle'), { size: 12.5, color: k.color });
    });
    const sText = text(ov, 200, 46, '', { size: 17 });
    hand(ov, 10, 22, T('5 · изкълчване и опиране на краищата', '5 · buckling and the seating of the ends'), { size: 15, anchor: 'start', color: RED });
    const shape = (nu: number, u: number): number => (nu === 1 ? Math.sin(Math.PI * u) : nu === 2 ? 1 - Math.cos((Math.PI * u) / 2) : 0);
    return (t) => {
      const s = V0.s1 * smooth(0.5 - 0.5 * Math.cos((TAU * t) / 8));
      const len = SPRING.L0 - s;
      const src = base(len).getAttribute('position');
      for (const it of items) {
        const bow = Number.isFinite(it.k.sK) ? Math.min(13, Math.max(0, (s - it.k.sK) * 1.1)) : 0;
        const pos = it.geo.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i < src.count; i++) {
          const z = src.getZ(i);
          pos.setXYZ(i, src.getX(i) + bow * shape(it.k.nu, z / len), src.getY(i), z);
        }
        pos.needsUpdate = true;
        it.geo.computeVertexNormals();
        const lean = it.k.nu === 2 ? Math.atan((bow * Math.PI) / (2 * len)) : 0;
        it.top.position.set(it.k.nu === 2 ? bow : 0, len + (it.k.nu === 1 ? 6 : 0), 0);
        it.top.rotation.z = -lean;
      }
      sText.textContent = `s = ${fmt(s, 1)} mm`;
      c.view(V(0, 36, 0), new THREE.Vector3(0.12 * Math.sin(t * 0.3), 0.22, 1), 68);
    };
  });
}

// ------------------------------------------------------------------ 6. Pressure against the flow

export function characteristicFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, valve, (f) => {
    f.section(true);
    const poppet = f.part('poppet');
    const spring = f.part('spring');
    let lift = 0;
    const dots = flowDots(f.c.scene, polyPath(OIL_PATH), 30, OIL, 1.25, () => (lift > 0 ? 1 : SEAT_AT));
    const qMax = 35;
    const R2 = springRate({ ...SPRING, d: 4.5 });
    const ov = f.c.overlay;
    card(ov, 226, 84, 168, 156);
    const pl = inkPlot(ov, { x0: 256, x1: 380, y0: 218, y1: 104, xMax: qMax, yMin: 99.5, yMax: 103, xTicks: [0, 10, 20, 30], yTicks: [100, 101, 102, 103], xLabel: 'Q, l/min', yLabel: 'p, bar', size: 9 });
    const curve = (rate: number): string => {
      const pts: [number, number][] = [];
      for (let q = 0; q <= qMax; q += 1) pts.push([pl.x(q), pl.y(bar(flowPoint(q, V0.F1, rate).p))]);
      return pathOf(pts);
    };
    svg('path', { d: curve(R2), stroke: ORANGE, 'stroke-width': 1.8, 'stroke-dasharray': '5 3', fill: 'none' }, ov);
    svg('path', { d: curve(V0.R), stroke: BLUE, 'stroke-width': 2.4, fill: 'none' }, ov);
    text(ov, 380, 116, `d = 4,5: R = ${fmt(R2, 1)}`, { size: 9, anchor: 'end', color: ORANGE });
    line(ov, pl.x(30), pl.y(99.5), pl.x(30), pl.y(bar(V0.pFull)), { stroke: PENCIL, 'stroke-dasharray': '3 3', 'stroke-width': 0.8 });
    const dot = svg('circle', { r: 4.5, fill: ORANGE, stroke: '#fff', 'stroke-width': 1.5 }, ov);
    const qText = text(ov, 392, 266, '', { size: 15, anchor: 'end' });
    const hText = text(ov, 392, 286, '', { size: 12, anchor: 'end', color: PENCIL });
    f.pin(V(-10, -35, 0), 'P', { size: 17 });
    f.pin(V(33, Y.tPort + 2, 0), 'T', { size: 17 });
    f.pin(V(-26, Y.seat + 2, 0), `h ×${SHOW_LIFT}`, { size: 12, color: PENCIL, anchor: 'end' });
    f.stage.textContent = T('6 · характеристика p–Q', '6 · the p–Q characteristic');
    return (t, dt) => {
      f.turn(dt);
      const q = qMax * ramp(0, 1, 0.5 - 0.5 * Math.cos((TAU * t) / 10));
      const fp = flowPoint(q, V0.F1, V0.R);
      lift = q > 0.05 ? fp.lift : 0;
      const ls = lift * SHOW_LIFT;
      poppet.position.z = ls;
      spring.position.z = ls;
      spring.scale.z = (V0.L1 - ls) / V0.L1;
      dots(t, 0.012 * q, 1);
      dot.setAttribute('cx', pl.x(q).toFixed(1));
      dot.setAttribute('cy', pl.y(bar(fp.p)).toFixed(1));
      qText.textContent = `Q = ${fmt(q)} l/min → p = ${fmt(bar(fp.p), 2)} bar`;
      hText.textContent = `h = ${fmt(lift, 3)} mm`;
      f.c.view(V(30, 18, 0), new THREE.Vector3(0.32 + 0.1 * Math.sin(t * 0.3), 0.1, 1), 62);
    };
  });
}
