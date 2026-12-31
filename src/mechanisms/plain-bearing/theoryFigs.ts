/**
 * Animated figures of the plain-bearing notebook, drawn with the model itself (the parts of the Model tab): the
 * bearing cut across while the shaft starts and lifts on its oil wedge, beside the journal in its clearance (drawn
 * large) with the film pressure round it; the Sommerfeld number sweeping with the speed along the curve of ε; the
 * housing warming up from cold until the friction heat leaves through its walls; the oil ring turning slower than the
 * shaft and carrying oil up; and the friction against speed, with the mixed friction below the transition speed.
 * Every number comes from params.ts and the engineering library.
 */
import * as THREE from 'three';
import type { IllustrationHandle } from '../../core/types';
import { svg } from '../../ui/illus';
import { bearingAt, filmTable, solveFilm } from '../../core/engineering';
import { BLUE, GREEN, INK, OIL as OIL_INK, ORANGE, PENCIL, RED, T, V, card, flowDots, fmt, frame, inkPlot, line, modelFigure, pathOf, polyPath, ramp, text, type ModelFig } from '../common/notebook3d';
import { plainBearing } from './index';
import { ALPHA, AREA, B, D, HOUSING, J0, LIMITS, RING, RING_DROP, RING_RATIO, RPM } from './params';
import { heatCapacity } from './drawings/assembly';
import { OIL_LITRES } from './parts';

const model = () => plainBearing;
const cfg = J0.cfg;
const T0 = J0.point.T;
/** The bearing at speed n with the oil at the working temperature. */
const at = (n: number, temp = T0) => bearingAt(cfg.load, cfg.width, D, cfg.psi, cfg.vg, Math.max(1, n), temp);
/** A point given from the shaft axis (x along it, y up), wherever the scene has lifted the model to stand on its floor. */
const onAxis = (f: ModelFig, x: number, y: number, z = 0): THREE.Vector3 => V(x, y + f.s.root.position.y, z);
/** Cuts across the shaft through the oil ring (keeps x ≤ 0, seen from +x: the shaft turns anticlockwise). */
const across = (f: ModelFig): void => f.section(true, { normal: V(-1, 0, 0), constant: 0 });

/** The film pressure at mid-width round the journal, MPa, solved for a ladder of speeds (index = θ from the widest gap). */
function pressureLadder(ns: number[]): { n: number; p: number[] }[] {
  return ns.map((n) => {
    const b = at(n);
    const fs = solveFilm(Math.min(0.975, b.film.eps), B / D);
    const nt = fs.field.length / 11;
    return { n, p: Array.from({ length: nt }, (_, i) => (J0.pMean * fs.field[i]) / fs.So) };
  });
}

// ------------------------------------------------------------------ 1. The oil wedge

export function wedgeFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, model, (f) => {
    f.keep(['base', 'cap', 'shellLower', 'shellUpper', 'shaft', 'ring', 'oil', 'bolts']);
    across(f);
    const ov = f.c.overlay;
    card(ov, 236, 92, 158, 196);
    const cx = 315;
    const cy = 186;
    const R = 50;
    const cDraw = 12;
    const ladder = pressureLadder([40, 100, 250, 500, 1000]);
    svg('circle', { cx, cy, r: R, fill: 'none', stroke: INK, 'stroke-width': 1.8 }, ov);
    // The pressure as a band outside the bore: the outer curve and the bore circle, filled even-odd.
    const press = svg('path', { fill: RED, 'fill-opacity': 0.25, 'fill-rule': 'evenodd', stroke: RED, 'stroke-width': 1.4 }, ov);
    const bore = `M${cx - R} ${cy}a${R} ${R} 0 1 0 ${2 * R} 0a${R} ${R} 0 1 0 ${-2 * R} 0Z`;
    const journal = svg('circle', { r: R - cDraw, fill: BLUE, opacity: 0.18, stroke: BLUE, 'stroke-width': 1.6 }, ov);
    const centres = line(ov, 0, 0, 0, 0, { stroke: PENCIL, 'stroke-width': 1, 'stroke-dasharray': '4 3' });
    line(ov, cx, cy - R - 26, cx, cy - R - 6, { stroke: INK, 'stroke-width': 2 });
    svg('path', { d: `M${cx - 4} ${cy - R - 11}L${cx} ${cy - R - 4}L${cx + 4} ${cy - R - 11}Z`, fill: INK }, ov);
    text(ov, cx + 6, cy - R - 16, 'F', { size: 11, anchor: 'start' });
    text(ov, 315, 106, T('хлабината – преувеличена ×250', 'the clearance – drawn ×250 too large'), { size: 8.5, color: PENCIL });
    const read = text(ov, 12, 270, '', { size: 13, anchor: 'start' });
    const read2 = text(ov, 12, 288, '', { size: 10, anchor: 'start', color: PENCIL });
    const inCard = text(ov, 315, 280, '', { size: 9, color: RED });
    f.leader(() => onAxis(f, 0, -D / 2 - 5, 0), T('долна вложка – носи', 'lower shell – carries'), -14, 44, { color: ORANGE });
    return (t, dt) => {
      // 12 s: at rest on the shell, starting, running at 1000 min⁻¹, stopping.
      const u = t % 12;
      const n = u < 1.5 ? 0 : u < 6 ? RPM * ramp(1.5, 6, u) : u < 10 ? RPM : RPM * (1 - ramp(10, 12, u));
      f.turn(dt, n / 25);
      const b = at(n);
      const eps = n < 1 ? 1 : b.film.eps;
      const beta = n < 1 ? 0 : (b.film.beta * Math.PI) / 180;
      // The journal centre: ε·c from the bore centre, β from the load line in the direction of rotation.
      const a = -Math.PI / 2 + beta;
      const jx = cx + eps * cDraw * Math.cos(a);
      const jy = cy - eps * cDraw * Math.sin(a);
      journal.setAttribute('cx', jx.toFixed(1));
      journal.setAttribute('cy', jy.toFixed(1));
      centres.setAttribute('x1', String(cx));
      centres.setAttribute('y1', String(cy));
      centres.setAttribute('x2', (cx + (R + 8) * Math.cos(a)).toFixed(1));
      centres.setAttribute('y2', (cy - (R + 8) * Math.sin(a)).toFixed(1));
      if (n < 1) press.setAttribute('d', '');
      else {
        const lv = ladder.reduce((p, q) => (Math.abs(Math.log(q.n / Math.max(n, 1))) < Math.abs(Math.log(p.n / Math.max(n, 1))) ? q : p));
        const nt = lv.p.length;
        const pts: [number, number][] = [];
        for (let i = 0; i <= nt; i++) {
          const th = (2 * Math.PI * i) / nt;
          const ang = Math.PI / 2 + beta + th;
          const r = R + 4.5 * lv.p[i % nt];
          pts.push([cx + r * Math.cos(ang), cy - r * Math.sin(ang)]);
        }
        press.setAttribute('d', `${pathOf(pts)}Z${bore}`);
      }
      read.textContent = n < 1
        ? T('в покой: валът лежи на бабита – метал до метал', 'at rest: the shaft lies on the white metal – metal on metal')
        : T(`n = ${fmt(n, 0)} min⁻¹: ε = ${fmt(eps, 2)}, h₀ = ${fmt(b.h0, 1)} µm`, `n = ${fmt(n, 0)} min⁻¹: ε = ${fmt(eps, 2)}, h₀ = ${fmt(b.h0, 1)} µm`);
      read2.textContent = n < 1
        ? T('при пускане бабитът трябва да изтърпи триенето', 'at start the white metal has to bear the rubbing')
        : T('валът влачи маслото в стесняващата се хлабина и се повдига върху него', 'the shaft drags the oil into the narrowing gap and lifts on it');
      inCard.textContent = n < 1 ? '' : T(`натискът в слоя, до ${fmt(J0.pMax, 1)} MPa`, `the pressure in the film, up to ${fmt(J0.pMax, 1)} MPa`);
      f.stage.textContent = T('1 · масленият клин', '1 · the oil wedge');
      frame(f, onAxis(f, 0, -10, 0), V(1, 0.22, 0.12), 150, 0.38, -0.02);
    };
  });
}

// ------------------------------------------------------------------ 2. The Sommerfeld number

export function sommerfeldFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, model, (f) => {
    f.keep(['base', 'cap', 'shellLower', 'shellUpper', 'shaft', 'ring', 'oil', 'bolts', 'seals'], ['cap']);
    const ov = f.c.overlay;
    card(ov, 226, 96, 168, 192);
    const lg = Math.log10;
    const pl = inkPlot(ov, { x0: 256, x1: 380, y0: 250, y1: 124, xMin: -1, xMax: 1.5, yMin: 0, yMax: 1, xTicks: [], yTicks: [0, 0.5, 1], xLabel: 'So', yLabel: 'ε', size: 8, digits: 1 });
    for (const [v, s] of [[-1, '0,1'], [0, '1'], [1, '10']] as [number, string][]) {
      line(ov, pl.x(v), 250, pl.x(v), 124, { stroke: PENCIL, 'stroke-width': 0.5, 'stroke-dasharray': '2 3' });
      text(ov, pl.x(v), 262, T(s, s.replace(',', '.')), { size: 8, color: PENCIL });
    }
    const tab = filmTable(B / D);
    svg('path', { d: pathOf(tab.filter((r) => lg(r.So) <= 1.5 && lg(r.So) >= -1).map((r) => [pl.x(lg(r.So)), pl.y(r.eps)] as [number, number])), fill: 'none', stroke: BLUE, 'stroke-width': 2 }, ov);
    const dot = svg('circle', { r: 4, fill: RED }, ov);
    text(ov, 310, 110, T(`B/D = ${fmt(B / D, 2)}, от уравнението на Рейнолдс`, `B/D = ${fmt(B / D, 2)}, from the Reynolds equation`), { size: 8, color: PENCIL });
    text(ov, 380, 140, T('тежко', 'heavy'), { size: 8, anchor: 'end', color: RED });
    text(ov, 262, 240, T('леко', 'light'), { size: 8, anchor: 'start', color: GREEN });
    const read = text(ov, 12, 270, '', { size: 13, anchor: 'start' });
    const read2 = text(ov, 12, 288, '', { size: 10, anchor: 'start', color: PENCIL });
    return (t, dt) => {
      // 14 s: the speed falls from 1500 to 60 min⁻¹ and climbs back, the oil held at the working temperature.
      const u = (t % 14) / 14;
      const n = 60 * (1500 / 60) ** (0.5 + 0.5 * Math.cos(2 * Math.PI * u));
      f.turn(dt, n / 25);
      const b = at(n);
      dot.setAttribute('cx', pl.x(Math.max(-1, Math.min(1.5, lg(b.So)))).toFixed(1));
      dot.setAttribute('cy', pl.y(b.film.eps).toFixed(1));
      read.textContent = T(`n = ${fmt(n, 0)} min⁻¹ → So = ${fmt(b.So, 2)}, ε = ${fmt(b.film.eps, 2)}`, `n = ${fmt(n, 0)} min⁻¹ → So = ${fmt(b.So, 2)}, ε = ${fmt(b.film.eps, 2)}`);
      read2.textContent = T('So = p̄·ψ² / (η·ω): по-бавно – по-голямо So – валът слиза към вложката', 'So = p̄·ψ² / (η·ω): slower – a larger So – the shaft sinks towards the shell');
      f.stage.textContent = T('2 · едно число за целия лагер', '2 · one number for the whole bearing');
      frame(f, onAxis(f, 0, -10, 0), V(0.8, 0.45, 0.85), 210, 0.33, -0.04);
    };
  });
}

// ------------------------------------------------------------------ 3. The heat balance

/** The bearing warming up from the air temperature: C·dT/dt = P_f(T) − α·A·(T − T_air), every 30 s for 5 h. */
export function warmUp(): { t: number; T: number; h0: number; Pf: number }[] {
  const out: { t: number; T: number; h0: number; Pf: number }[] = [];
  const C = heatCapacity();
  let temp = cfg.ambient;
  for (let s = 0; s <= 5 * 3600; s += 30) {
    const b = at(RPM, temp);
    out.push({ t: s, T: temp, h0: b.h0, Pf: b.Pf });
    temp += (30 * (b.Pf - ALPHA * AREA * (temp - cfg.ambient))) / C;
  }
  return out;
}

export function heatFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, model, (f) => {
    const ov = f.c.overlay;
    card(ov, 226, 96, 168, 192);
    const pl = inkPlot(ov, { x0: 254, x1: 382, y0: 250, y1: 124, xMax: 5, yMin: 20, yMax: 90, xTicks: [0, 1, 2, 3, 4, 5], yTicks: [30, 50, 70, 90], xLabel: 'h', yLabel: '°C', size: 8 });
    const run = warmUp();
    svg('path', { d: pathOf(run.map((p) => [pl.x(p.t / 3600), pl.y(p.T)] as [number, number])), fill: 'none', stroke: RED, 'stroke-width': 2 }, ov);
    line(ov, pl.x(0), pl.y(LIMITS.TLim), pl.x(5), pl.y(LIMITS.TLim), { stroke: RED, 'stroke-width': 0.8, 'stroke-dasharray': '5 3' });
    text(ov, pl.x(5), pl.y(LIMITS.TLim) - 3, `T_lim ${LIMITS.TLim}`, { size: 8, anchor: 'end', color: RED });
    const dot = svg('circle', { r: 4, fill: RED }, ov);
    text(ov, 310, 110, T('загряване от студено', 'warming up from cold'), { size: 9 });
    const inCard = text(ov, 310, 280, '', { size: 8.5, color: PENCIL });
    const read = text(ov, 12, 270, '', { size: 13, anchor: 'start' });
    const read2 = text(ov, 12, 288, '', { size: 10, anchor: 'start', color: PENCIL });
    let painted = -1;
    return (t, dt) => {
      // 15 s show the first 5 h.
      const u = (t % 15) / 15;
      const i = Math.min(run.length - 1, Math.floor(u * run.length));
      const p = run[i];
      f.turn(dt, 30);
      dot.setAttribute('cx', pl.x(p.t / 3600).toFixed(1));
      dot.setAttribute('cy', pl.y(p.T).toFixed(1));
      // The housing painted by how far it is from the air towards T_lim (repainted every 2 K).
      const step = Math.round(p.T / 2);
      if (step !== painted) {
        painted = step;
        const v = (p.T - cfg.ambient) / (LIMITS.TLim - cfg.ambient);
        f.stress(new Map([['base', () => v], ['cap', () => v]]), 1);
      }
      const out = ALPHA * AREA * (p.T - cfg.ambient);
      read.textContent = T(`${fmt(p.t / 60, 0)} min: T = ${fmt(p.T, 0)} °C, h₀ = ${fmt(p.h0, 1)} µm`, `${fmt(p.t / 60, 0)} min: T = ${fmt(p.T, 0)} °C, h₀ = ${fmt(p.h0, 1)} µm`);
      read2.textContent = T(`триене ${fmt(p.Pf, 0)} W, корпусът отдава ${fmt(out, 0)} W`, `friction ${fmt(p.Pf, 0)} W, the housing gives off ${fmt(out, 0)} W`);
      inCard.textContent = T(`баланс при ${fmt(T0, 0)} °C`, `balance at ${fmt(T0, 0)} °C`);
      f.stage.textContent = T('3 · топлинен баланс', '3 · the heat balance');
      frame(f, onAxis(f, 0, -10, 0), V(0.8, 0.45, 0.85), 220, 0.33, -0.04);
    };
  });
}

// ------------------------------------------------------------------ 4. The oil ring

export function ringFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, model, (f) => {
    f.keep(['base', 'cap', 'shellLower', 'shellUpper', 'shaft', 'ring', 'oil'], ['cap']);
    across(f);
    const ov = f.c.overlay;
    card(ov, 248, 96, 146, 138);
    const rm = RING.innerD / 2 + RING.section / 2;
    // Oil carried on the ring: dots round its middle, just in front of the cut.
    const pts = Array.from({ length: 49 }, (_, i) => {
      const a = (2 * Math.PI * i) / 48;
      return V(0.5, -RING_DROP + rm * Math.sin(a), rm * Math.cos(a));
    });
    const dots = flowDots(f.s.root, polyPath(pts), 18, OIL_INK, 2.2);
    const nRing = RPM * RING_RATIO;
    const dip = HOUSING.oilY - (-RING_DROP - RING.innerD / 2 - RING.section);
    text(ov, 321, 112, T('пръстенът', 'the ring'), { size: 10 });
    text(ov, 258, 132, T(`вал ${fmt(RPM, 0)} min⁻¹`, `shaft ${fmt(RPM, 0)} min⁻¹`), { size: 9, anchor: 'start' });
    text(ov, 258, 148, T(`пръстен ≈ ${fmt(nRing, 0)} min⁻¹`, `ring ≈ ${fmt(nRing, 0)} min⁻¹`), { size: 9, anchor: 'start', color: ORANGE });
    text(ov, 258, 168, T(`слоят тегли ${fmt(J0.point.Q, 2)} l/min`, `the film draws ${fmt(J0.point.Q, 2)} l/min`), { size: 9, anchor: 'start', color: OIL_INK });
    text(ov, 258, 184, T(`${fmt(100 * J0.point.film.sideShare, 0)} % изтича встрани`, `${fmt(100 * J0.point.film.sideShare, 0)} % leaves at the sides`), { size: 9, anchor: 'start', color: PENCIL });
    text(ov, 258, 200, T('и пада обратно във ваната', 'and falls back into the sump'), { size: 9, anchor: 'start', color: PENCIL });
    text(ov, 258, 220, T('без помпа, без тръби', 'no pump, no pipes'), { size: 9, anchor: 'start', color: GREEN });
    f.leader(() => onAxis(f, -6, -RING_DROP - rm, 0), T('гребе от маслото', 'scoops from the oil'), -40, -12, { color: OIL_INK });
    f.leader(() => onAxis(f, -6, D / 2 + 2, 0), T('оставя го на вала', 'leaves it on the shaft'), -60, -30, { color: OIL_INK });
    const read = text(ov, 12, 270, '', { size: 13, anchor: 'start' });
    const read2 = text(ov, 12, 288, '', { size: 10, anchor: 'start', color: PENCIL });
    return (t, dt) => {
      const u = t % 12;
      const k = u < 1 ? 0 : u < 4 ? ramp(1, 4, u) : u < 10 ? 1 : 1 - ramp(10, 12, u);
      f.turn(dt, 40 * k);
      dots(t, (40 * k * RING_RATIO) / 60, k);
      read.textContent = T(`пръстенът се плъзга по вала: ≈ ${fmt(RING_RATIO, 2)} от оборотите`, `the ring slips on the shaft: about ${fmt(RING_RATIO, 2)} of its speed`);
      read2.textContent = T(`в маслото е потопен ${fmt(dip, 0)} mm; ваната – около ${fmt(OIL_LITRES, 1)} l`, `it dips ${fmt(dip, 0)} mm into the oil; the sump holds about ${fmt(OIL_LITRES, 1)} l`);
      f.stage.textContent = T('4 · масленият пръстен', '4 · the oil ring');
      frame(f, onAxis(f, 0, -20, 0), V(1, 0.2, 0.15), 150, 0.3, -0.02);
    };
  });
}

// ------------------------------------------------------------------ 5. Mixed friction at low speed

export function stribeckFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, model, (f) => {
    f.keep(['base', 'cap', 'shellLower', 'shellUpper', 'shaft', 'ring', 'oil', 'bolts'], ['cap']);
    const ov = f.c.overlay;
    card(ov, 226, 96, 168, 192);
    const nMax = 1600;
    const pl = inkPlot(ov, { x0: 254, x1: 382, y0: 250, y1: 124, xMax: nMax, yMax: 10, xTicks: [0, 800, 1600], yTicks: [0, 5, 10], xLabel: 'n', yLabel: 'μ·1000', size: 8 });
    const ntr = J0.nTransition;
    svg('rect', { x: pl.x(0), y: pl.y(10), width: pl.x(ntr) - pl.x(0), height: pl.y(0) - pl.y(10), fill: RED, opacity: 0.1 }, ov);
    text(ov, pl.x(ntr / 2), pl.y(7.5), T('смесено', 'mixed'), { size: 8, color: RED });
    const ns = Array.from({ length: 40 }, (_, i) => ntr + ((nMax - ntr) * i) / 39);
    svg('path', { d: pathOf(ns.map((n) => [pl.x(n), pl.y(1000 * at(n).mu)] as [number, number])), fill: 'none', stroke: BLUE, 'stroke-width': 2 }, ov);
    // Below the transition the hydrodynamic curve no longer holds: the friction climbs towards the dry value (schematic).
    const mu0 = 1000 * at(ntr).mu;
    /** μ·1000 below n_tr: schematic, climbing off the chart towards about 0.1 at rest (estimated). */
    const mixedMu = (n: number): number => Math.min(10, mu0 + (10 - mu0) * ((ntr - n) / (0.7 * ntr)) ** 2);
    const ms = Array.from({ length: 16 }, (_, i) => ntr * (1 - (0.7 * i) / 15));
    svg('path', { d: pathOf(ms.map((n) => [pl.x(n), pl.y(mixedMu(n))] as [number, number])), fill: 'none', stroke: RED, 'stroke-width': 1.6, 'stroke-dasharray': '5 3' }, ov);
    text(ov, pl.x(0) + 3, pl.y(10) - 4, T('→ ≈ 0,1 в покой', '→ about 0.1 at rest'), { size: 7.5, anchor: 'start', color: RED });
    text(ov, 310, 110, T(`триене при ${fmt(T0, 0)} °C`, `friction at ${fmt(T0, 0)} °C`), { size: 9 });
    text(ov, pl.x(ntr) + 3, pl.y(9.2), `n_tr ${fmt(ntr, 0)}`, { size: 8, anchor: 'start', color: RED });
    line(ov, pl.x(ntr), pl.y(0), pl.x(ntr), pl.y(10), { stroke: RED, 'stroke-width': 0.8 });
    text(ov, 310, 280, T('червеното – схематично', 'the red line – schematic'), { size: 8, color: PENCIL });
    const dot = svg('circle', { r: 4, fill: INK }, ov);
    const read = text(ov, 12, 270, '', { size: 13, anchor: 'start' });
    const read2 = text(ov, 12, 288, '', { size: 10, anchor: 'start', color: PENCIL });
    return (t, dt) => {
      // 12 s: the speed climbs from 0 to 1500 and falls back.
      const u = t % 12;
      const n = 1500 * (u < 6 ? ramp(0, 6, u) : 1 - ramp(6, 12, u));
      f.turn(dt, n / 25);
      const b = at(n);
      const mixed = n < ntr;
      const mu = mixed ? mixedMu(n) : 1000 * b.mu;
      dot.setAttribute('cx', pl.x(n).toFixed(1));
      dot.setAttribute('cy', pl.y(Math.min(10, mu)).toFixed(1));
      dot.setAttribute('fill', mixed ? RED : INK);
      read.textContent = mixed
        ? T(`n = ${fmt(n, 0)}: h₀ ${fmt(b.h0, 1)} < ${LIMITS.hLim} µm – върховете се допират`, `n = ${fmt(n, 0)}: h₀ ${fmt(b.h0, 1)} < ${LIMITS.hLim} µm – the peaks touch`)
        : T(`n = ${fmt(n, 0)}: течно триене, μ = ${fmt(b.mu, 4)}`, `n = ${fmt(n, 0)}: fluid friction, μ = ${fmt(b.mu, 4)}`);
      read2.textContent = T('всяко пускане и спиране минава през смесеното триене', 'every start and stop passes through mixed friction');
      f.stage.textContent = T('5 · пускане и смесено триене', '5 · starting and mixed friction');
      frame(f, onAxis(f, 0, -10, 0), V(0.8, 0.45, 0.85), 220, 0.33, -0.04);
    };
  });
}
