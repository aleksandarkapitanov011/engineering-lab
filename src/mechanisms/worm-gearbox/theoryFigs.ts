/**
 * Animated figures of the worm gearbox notebook, drawn with the gearbox itself (the parts of the Model tab): the worm
 * turning the wheel a tooth or two per turn; the lead of the thread for one, two and four starts; the sliding speed
 * and the friction it brings; the efficiency both ways against the lead angle; the load turning the two-start worm
 * back; the three forces on the worm at the mesh; the heat the losses make and the fan that carries it away; and
 * the bronze rim with the contact stress; then, from the Model-tab tools, the wheel sliding along its axis with the
 * print of the marking blue on a tooth, the dial indicator on the end of the worm for three gearboxes, and the lives
 * of the bronze, the oil and the bearings against the power. Every number comes from params.ts,
 * core/engineering/worms.ts and the tools (mounting.ts, measure.ts, fatigue.ts).
 */
import * as THREE from 'three';
import type { IllustrationHandle, MountingOverlay } from '../../core/types';
import { wormEfficiency, wormFriction } from '../../core/engineering';
import { svg } from '../../ui/illus';
import { BLUE, GREEN, INK, ORANGE, PENCIL, PURPLE, RED, T, V, card, flowDots, fmt, frame, inkPlot, line, modelFigure, pathOf, polyPath, ramp, text } from '../common/notebook3d';
import { FAILURE_COLORS, NEAR_COLOR, SAFE_COLOR } from '../common/study';
import { wormGearbox } from './index';
import { A, CFG0, D0, FAN, HOUSING, HOUSING_AREA, K_FAN, K_STILL, LIFE_H, OIL_MAX, PAIR, POWER_KW, R1, R2, RPM, WHEEL_B, wormDrive } from './params';
import { L10H_REQUIRED } from './loads';
import { ALLOWED, mountedOf } from './mounting';
import { END_X, PLAY } from './measure';
import { lifeOf } from './fatigue';

const box = () => wormGearbox;
const deg = 180 / Math.PI;
/** The pair without the housing. */
const PAIR_PARTS = ['worm', 'wormBrgIn', 'wormBrgOut', 'wheelShaft', 'wheelBrgB', 'wheelBrgA', 'hubKey', 'hub', 'rim'];
const MESH = V(0, R1, 0);
const STILL = wormDrive({ ...CFG0, fan: false });
const ONE = wormDrive({ ...CFG0, z1: 1, z2: PAIR.z2 / 2 });
const MU0 = wormFriction(0);

/** Whole-number ticks under an x axis whose y ticks need decimals (inkPlot prints both with the same digits). */
function xTicks(ov: SVGSVGElement, pl: { x(v: number): number }, ticks: number[], y0: number): void {
  for (const v of ticks) {
    line(ov, pl.x(v), y0, pl.x(v), y0 + 3, { stroke: PENCIL, 'stroke-width': 0.8 });
    text(ov, pl.x(v), y0 + 11, fmt(v, 0), { size: 8.5, color: PENCIL });
  }
}

// ------------------------------------------------------------------ 1. The worm turns the wheel

export function meshFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, box, (f) => {
    f.keep(PAIR_PARTS);
    f.leader(V(-60, 0, R1), T('червяк z₁ = 2', 'worm z₁ = 2'), -30, 40, { color: BLUE, anchor: 'middle' });
    f.leader(V(70, A + 75, WHEEL_B / 2), T('бронзов венец z₂ = 40', 'bronze rim z₂ = 40'), 46, -18, { color: ORANGE, anchor: 'middle' });
    const ov = f.c.overlay;
    card(ov, 262, 150, 132, 140);
    text(ov, 328, 170, T('1 оборот на червяка', 'one turn of the worm'), { size: 10.5, color: PENCIL });
    text(ov, 328, 188, T('→ колелото: 2 зъба', '→ the wheel: 2 teeth'), { size: 12, color: BLUE });
    text(ov, 328, 216, `i = z₂ / z₁ = ${PAIR.z2} / ${PAIR.z1} = ${PAIR.i}`, { size: 12.5 });
    text(ov, 328, 238, `n₂ = ${RPM} / ${PAIR.i} = ${fmt(D0.n2, 1)}`, { size: 10.5, color: PENCIL });
    text(ov, 328, 262, T('осите – кръстосани', 'the axes cross'), { size: 10, color: PENCIL });
    text(ov, 328, 278, T(`на 90°, a = ${A} mm`, `at 90°, a = ${A} mm`), { size: 10, color: PENCIL });
    return (t, dt) => {
      f.turn(dt, 40);
      f.stage.textContent = T('една предавка – 20 пъти', 'one stage – 20 times');
      frame(f, V(0, 55, 0), V(0.55 + 0.08 * Math.sin(t * 0.3), 0.3, 1), 175, 0.28, -0.08);
    };
  });
}

// ------------------------------------------------------------------ 2. Lead angle and starts

export function leadFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, box, (f) => {
    f.keep(['worm', 'wormBrgIn', 'wormBrgOut'], ['rim']);
    // The lead: at the mesh the right-hand thread moves p_z toward −x in one turn.
    const lead = f.arrow(RED, 2.2);
    // The whole lead as a thin bar, the arrow filling it as the worm turns.
    f.arrow(PENCIL, 0.8).set(V(PAIR.pz / 2, PAIR.da1 / 2 + 10, 0), V(-PAIR.pz / 2, PAIR.da1 / 2 + 10, 0));
    const y = PAIR.da1 / 2 + 10;
    f.pin(V(0, y + 12, 0), T(`p_z = ${fmt(PAIR.pz, 1)} mm за оборот`, `p_z = ${fmt(PAIR.pz, 1)} mm a turn`), { color: RED, size: 13 });
    const ov = f.c.overlay;
    card(ov, 250, 120, 144, 170);
    text(ov, 322, 140, 'tan γ = z₁ / q', { size: 14 });
    text(ov, 322, 158, T(`q = d₁ / m = ${PAIR.q}`, `q = d₁ / m = ${PAIR.q}`), { size: 10, color: PENCIL });
    const rows: [number, string][] = [
      [1, PENCIL],
      [2, BLUE],
      [4, PENCIL],
    ];
    rows.forEach(([z1, col], i) => {
      const g = Math.atan(z1 / PAIR.q) * deg;
      const eta = wormEfficiency(Math.atan(z1 / PAIR.q), D0.mu).eta;
      text(ov, 262, 186 + 26 * i, `z₁ = ${z1}`, { size: 12, anchor: 'start', color: col });
      text(ov, 384, 186 + 26 * i, `γ ${fmt(g, 1)}°  η ${fmt(eta, 2)}`, { size: 11, anchor: 'end', color: col });
    });
    text(ov, 322, 270, T('повече заходи – по-голям γ', 'more starts – a larger γ'), { size: 9.5, color: GREEN });
    text(ov, 322, 283, T('и по-малко i', 'and a smaller i'), { size: 9.5, color: GREEN });
    return (_t, dt) => {
      f.turn(dt, 20);
      // The arrow grows with the turn of the worm: p_z for a full turn, then starts again.
      const k = ((f.s.bodyAngles().worm ?? 0) / (2 * Math.PI)) % 1;
      const u = k < 0 ? k + 1 : k;
      lead.set(V(PAIR.pz / 2, y, 0), V(PAIR.pz / 2 - u * PAIR.pz, y, 0));
      f.stage.textContent = T('ход на нарезката', 'the lead of the thread');
      frame(f, V(0, 10, 0), V(0.12, 0.25, 1), 125, 0.32, -0.05);
    };
  });
}

// ------------------------------------------------------------------ 3. Sliding and friction

export function slideFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, box, (f) => {
    f.keep(PAIR_PARTS);
    const slide = f.arrow(ORANGE, 2.4);
    f.pin(MESH.clone().add(V(0, 14, 34)), 'v_s', { color: ORANGE, size: 15 });
    const ov = f.c.overlay;
    card(ov, 214, 26, 180, 156);
    const pl = inkPlot(ov, { x0: 240, x1: 380, y0: 156, y1: 50, xMax: 15, yMax: 0.12, xTicks: [], yTicks: [0, 0.04, 0.08, 0.12], xLabel: 'v_s, m/s', yLabel: 'μ', size: 8.5, digits: 2 });
    xTicks(ov, pl, [0, 5, 10, 15], 156);
    const pts: [number, number][] = [];
    for (let i = 0; i <= 60; i++) {
      const v = (15 * i) / 60;
      pts.push([pl.x(v), pl.y(wormFriction(v))]);
    }
    svg('path', { d: pathOf(pts), fill: 'none', stroke: BLUE, 'stroke-width': 2 }, ov);
    const dot = svg('circle', { cx: pl.x(D0.vs), cy: pl.y(D0.mu), r: 4, fill: ORANGE, stroke: '#fff', 'stroke-width': 1.5 }, ov);
    text(ov, pl.x(D0.vs) + 6, pl.y(D0.mu) - 8, `μ = ${fmt(D0.mu, 3)}`, { size: 10, anchor: 'start', color: ORANGE });
    text(ov, pl.x(0) + 6, pl.y(MU0) + 4, T(`покой ${fmt(MU0, 2)}`, `at rest ${fmt(MU0, 2)}`), { size: 9.5, anchor: 'start', color: RED });
    text(ov, 12, 214, T(`v_s = π·d₁·n₁ / cos γ = ${fmt(D0.vs, 2)} m/s`, `v_s = π·d₁·n₁ / cos γ = ${fmt(D0.vs, 2)} m/s`), { size: 12, anchor: 'start' });
    text(ov, 12, 232, T('нарезката се плъзга по зъба – като винт в гайка', 'the thread slides along the tooth – like a screw in a nut'), { size: 10, anchor: 'start', color: PENCIL });
    text(ov, 12, 248, T('по-бързо → по-дебел маслен слой → по-малко μ', 'faster → a thicker oil film → a lower μ'), { size: 10, anchor: 'start', color: GREEN });
    text(ov, 12, 288, T('μ – приблизително, за шлифован червяк по бронз', 'μ – an estimate, a ground worm on bronze'), { size: 8.5, anchor: 'start', color: PENCIL });
    return (t, dt) => {
      f.turn(dt, 30);
      // The sliding at the pitch point: along the thread, mostly round the worm.
      const d = V(0.2, 0, 1).normalize();
      slide.set(MESH.clone().add(V(0, 0, PAIR.da1 / 2 - R1 + 6)).addScaledVector(d, -10), MESH.clone().add(V(0, 0, PAIR.da1 / 2 - R1 + 6)).addScaledVector(d, 30 + 6 * Math.sin(t * 4)));
      dot.setAttribute('r', (4 + 1.2 * Math.sin(t * 3)).toFixed(1));
      f.stage.textContent = T('плъзгане, не търкаляне', 'sliding, not rolling');
      frame(f, V(0, 50, 0), V(1, 0.3, 0.18), 150, 0.3, 0.3);
    };
  });
}

// ------------------------------------------------------------------ 4. Efficiency both ways

/** Curves of η (solid) and η′ (dashed) against γ on a plot, for a friction coefficient. */
function etaCurves(ov: SVGSVGElement, pl: { x(v: number): number; y(v: number): number }, mu: number, col: string, gMax: number): void {
  const fwd: [number, number][] = [];
  const back: [number, number][] = [];
  for (let g = 0.5; g <= gMax; g += 0.5) {
    const r = wormEfficiency(g / deg, mu);
    fwd.push([pl.x(g), pl.y(r.eta)]);
    if (r.etaBack >= 0) back.push([pl.x(g), pl.y(r.etaBack)]);
  }
  svg('path', { d: pathOf(fwd), fill: 'none', stroke: col, 'stroke-width': 2 }, ov);
  if (back.length > 1) svg('path', { d: pathOf(back), fill: 'none', stroke: col, 'stroke-width': 1.6, 'stroke-dasharray': '4 3' }, ov);
}

export function etaFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, box, (f) => {
    f.keep(PAIR_PARTS, ['housing']);
    const ov = f.c.overlay;
    card(ov, 172, 22, 222, 196);
    const gMax = 30;
    const pl = inkPlot(ov, { x0: 200, x1: 382, y0: 190, y1: 46, xMax: gMax, yMax: 1, xTicks: [], yTicks: [0, 0.5, 1], xLabel: 'γ, °', yLabel: 'η, η′', size: 8.5, digits: 1 });
    xTicks(ov, pl, [0, 10, 20, 30], 190);
    etaCurves(ov, pl, D0.mu, BLUE, gMax);
    etaCurves(ov, pl, MU0, RED, gMax);
    for (const z1 of [1, 2, 4]) {
      const g = Math.atan(z1 / PAIR.q) * deg;
      line(ov, pl.x(g), pl.y(0), pl.x(g), pl.y(1), { stroke: PENCIL, 'stroke-width': 0.8, 'stroke-dasharray': '1 2' });
      text(ov, pl.x(g), pl.y(1) - 3, `z₁=${z1}`, { size: 8, color: PENCIL });
    }
    const dot = svg('circle', { cx: pl.x(PAIR.gamma * deg), cy: pl.y(D0.mesh.eta), r: 4, fill: ORANGE, stroke: '#fff', 'stroke-width': 1.5 }, ov);
    text(ov, 380, 120, T(`в ход μ ${fmt(D0.mu, 3)}`, `running μ ${fmt(D0.mu, 3)}`), { size: 9.5, anchor: 'end', color: BLUE });
    text(ov, 380, 162, T(`в покой μ ${fmt(MU0, 2)}`, `at rest μ ${fmt(MU0, 2)}`), { size: 9.5, anchor: 'end', color: RED });
    text(ov, 12, 246, 'η = tan γ / tan(γ + ρ′)', { size: 13, anchor: 'start' });
    text(ov, 12, 264, T('червякът задвижва – плътно', 'the worm drives – solid'), { size: 10, anchor: 'start', color: PENCIL });
    text(ov, 12, 280, T('колелото задвижва – пунктир: η′ = tan(γ − ρ′) / tan γ', 'the wheel drives – dashed: η′ = tan(γ − ρ′) / tan γ'), { size: 10, anchor: 'start', color: PENCIL });
    text(ov, 12, 40, `η = ${fmt(D0.mesh.eta, 2)}`, { size: 16, anchor: 'start', color: ORANGE });
    text(ov, 12, 58, T(`загуби ${fmt(D0.lossW, 0)} W`, `losses ${fmt(D0.lossW, 0)} W`), { size: 10.5, anchor: 'start', color: PENCIL });
    return (t, dt) => {
      f.turn(dt, 30);
      dot.setAttribute('r', (4 + 1.2 * Math.sin(t * 3)).toFixed(1));
      f.stage.textContent = '';
      frame(f, V(0, 60, 0), V(0.5, 0.35, 1), 190, 0.55, 0.25);
    };
  });
}

// ------------------------------------------------------------------ 5. Driven back and self-locking

export function lockFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, box, (f) => {
    f.keep(PAIR_PARTS);
    // The load torque on the output shaft (against the drive, counter-clockwise from the front): a push down at the
    // left of the rim.
    const load = f.arrow(RED, 3);
    const at = V(-R2 - 20, A, WHEEL_B / 2 + 6);
    load.set(at.clone().add(V(0, 70, 0)), at);
    f.pin(at.clone().add(V(-14, 50, 0)), T('товар', 'load'), { color: RED, size: 14, anchor: 'end' });
    const ov = f.c.overlay;
    card(ov, 248, 150, 146, 140);
    text(ov, 321, 168, T('в покой μ ≈ 0,12', 'at rest μ ≈ 0.12'), { size: 10.5, color: PENCIL });
    text(ov, 321, 184, T(`ρ′ = ${fmt(D0.atRest.rho * deg, 1)}°`, `ρ′ = ${fmt(D0.atRest.rho * deg, 1)}°`), { size: 11 });
    text(ov, 258, 210, T(`z₁ = 2: γ ${fmt(PAIR.gamma * deg, 1)}°`, `z₁ = 2: γ ${fmt(PAIR.gamma * deg, 1)}°`), { size: 11, anchor: 'start', color: RED });
    text(ov, 258, 226, T(`η′ = ${fmt(D0.atRest.etaBack, 2)} – връща се`, `η′ = ${fmt(D0.atRest.etaBack, 2)} – runs back`), { size: 10.5, anchor: 'start', color: RED });
    text(ov, 258, 250, T(`z₁ = 1: γ ${fmt(ONE.pair.gamma * deg, 1)}°`, `z₁ = 1: γ ${fmt(ONE.pair.gamma * deg, 1)}°`), { size: 11, anchor: 'start', color: GREEN });
    text(ov, 258, 266, T('γ < ρ′ – стои', 'γ < ρ′ – holds'), { size: 10.5, anchor: 'start', color: GREEN });
    text(ov, 321, 284, T('вибрациите го отпускат', 'vibration releases it'), { size: 9, color: PENCIL });
    return (_t, dt) => {
      // The two-start worm of the model: the load on the wheel turns the whole drive backwards.
      f.turn(dt, -14);
      f.stage.textContent = T('колелото върти червяка', 'the wheel turns the worm');
      frame(f, V(0, 60, 0), V(0.35, 0.25, 1), 185, 0.32, -0.1);
    };
  });
}

// ------------------------------------------------------------------ 6. The forces on the worm

export function forcesFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, box, (f) => {
    f.keep(['worm', 'wormBrgIn', 'wormBrgOut'], ['rim', 'hub']);
    const F = D0.forces;
    const k = 100 / F.Fa1;
    const fa = f.arrow(RED, 3);
    const ft = f.arrow(BLUE, 2.6);
    const fr = f.arrow(GREEN, 2.6);
    // On the worm at the mesh: the axial force from the wheel teeth (+x), the tangential force against its turn (−z),
    // the radial force away from the wheel (−y).
    fa.set(MESH, MESH.clone().add(V(F.Fa1 * k, 0, 0)));
    ft.set(MESH, MESH.clone().add(V(0, 0, -F.Ft1 * k)));
    fr.set(MESH, MESH.clone().add(V(0, -F.Fr * k, 0)));
    f.pin(MESH.clone().add(V(F.Fa1 * k + 8, 10, 0)), `F_a1 ${fmt(F.Fa1 / 1000, 1)} kN`, { color: RED, size: 12 });
    f.pin(MESH.clone().add(V(0, 10, -F.Ft1 * k - 10)), `F_t1 ${fmt(F.Ft1 / 1000, 1)} kN`, { color: BLUE, size: 12 });
    f.pin(MESH.clone().add(V(-6, -F.Fr * k - 12, 0)), `F_r ${fmt(F.Fr / 1000, 1)} kN`, { color: GREEN, size: 12 });
    f.leader(V(135, 0, 0), T('конусни лагери', 'tapered bearings'), 10, 50, { color: PENCIL, anchor: 'middle' });
    const ov = f.c.overlay;
    card(ov, 12, 184, 188, 106);
    text(ov, 22, 202, `F_t1 = 2·T₁ / d₁`, { size: 11.5, anchor: 'start', color: BLUE });
    text(ov, 22, 220, `F_a1 = F_t1 / tan(γ + ρ′)`, { size: 11.5, anchor: 'start', color: RED });
    text(ov, 22, 238, `F_r = F_t2 · tan αₓ`, { size: 11.5, anchor: 'start', color: GREEN });
    text(ov, 22, 260, T(`осовата = ${fmt(F.Fa1 / F.Ft1, 1)} × обиколната`, `axial = ${fmt(F.Fa1 / F.Ft1, 1)} × tangential`), { size: 10, anchor: 'start', color: PENCIL });
    text(ov, 22, 276, T('= обиколната сила на колелото', '= the tangential force of the wheel'), { size: 10, anchor: 'start', color: PENCIL });
    return (t, dt) => {
      f.turn(dt, 20);
      f.stage.textContent = T('силите върху червяка', 'the forces on the worm');
      frame(f, V(20, 10, 0), V(0.75 + 0.1 * Math.sin(t * 0.3), 0.6, 0.85), 140, -0.2, -0.15);
    };
  });
}

// ------------------------------------------------------------------ 7. Heat and the fan

export function heatFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, box, (f) => {
    f.keep(null);
    // The air the fan blows along the housing, over the fins.
    const zf = HOUSING.z1 + 10;
    const air = [-50, 0, 50, 100].map((y) =>
      flowDots(f.c.scene, polyPath([V(FAN.x1, y * 0.5, zf - 30), V(HOUSING.x1 + 4, y, zf), V(0, y + 10, zf), V(HOUSING.x0 - 10, y + 20, zf)]), 7, BLUE, 2.2),
    );
    const ov = f.c.overlay;
    card(ov, 250, 22, 144, 176);
    card(ov, 6, 216, 276, 80);
    // Bars of the oil temperature with and without the fan, against the limit.
    const y0 = 170;
    const sc = 120 / 130;
    const bar = (x: number, temp: number, col: string, name: string): void => {
      svg('rect', { x, y: y0 - temp * sc, width: 34, height: temp * sc, fill: col, 'fill-opacity': 0.75 }, ov);
      text(ov, x + 17, y0 - temp * sc - 4, `${fmt(temp, 0)} °C`, { size: 10.5, color: col });
      text(ov, x + 17, y0 + 12, name, { size: 9, color: PENCIL });
    };
    bar(270, D0.oil, BLUE, T('вентилатор', 'fan'));
    bar(334, STILL.oil, RED, T('без', 'without'));
    line(ov, 262, y0 - OIL_MAX * sc, 386, y0 - OIL_MAX * sc, { stroke: RED, 'stroke-width': 1, 'stroke-dasharray': '4 2' });
    text(ov, 386, y0 - OIL_MAX * sc - 3, `${OIL_MAX} °C`, { size: 8.5, anchor: 'end', color: RED });
    line(ov, 262, y0, 386, y0, { stroke: INK, 'stroke-width': 1 });
    text(ov, 12, 232, T(`загуби ${fmt(D0.lossW, 0)} W = ${fmt(100 * (1 - D0.eta), 0)} % от ${fmt(POWER_KW, 1)} kW`, `losses ${fmt(D0.lossW, 0)} W = ${fmt(100 * (1 - D0.eta), 0)} % of ${fmt(POWER_KW, 1)} kW`), { size: 12, anchor: 'start' });
    text(ov, 12, 250, 'ϑ = 20 + P_loss / (k·A)', { size: 12, anchor: 'start' });
    text(ov, 12, 268, T(`A = ${fmt(HOUSING_AREA, 2)} m²; k = ${K_STILL} → ${K_FAN} W/m²K с вентилатора`, `A = ${fmt(HOUSING_AREA, 2)} m²; k = ${K_STILL} → ${K_FAN} W/m²K with the fan`), { size: 10, anchor: 'start', color: PENCIL });
    text(ov, 12, 286, T('k – приблизително; ребрата увеличават A', 'k – an estimate; the fins add to A'), { size: 9, anchor: 'start', color: PENCIL });
    return (t, dt) => {
      f.turn(dt, 120);
      for (const a of air) a(t, 0.35, 1);
      f.stage.textContent = T('топлината отива във въздуха', 'the heat goes into the air');
      frame(f, V(20, 60, 0), V(0.75, 0.35, 1), 270, 0.3, 0.1);
    };
  });
}

// ------------------------------------------------------------------ 8. The bronze rim

export function bronzeFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, box, (f) => {
    f.keep(PAIR_PARTS);
    f.section(true);
    // The rim: bronze on the hardened steel worm, the contact stress at the mesh.
    const glow = new THREE.Mesh(new THREE.SphereGeometry(9, 18, 12), new THREE.MeshBasicMaterial({ color: '#e0782f', transparent: true, opacity: 0.55, depthTest: false }));
    glow.renderOrder = 28;
    glow.position.copy(MESH);
    f.c.scene.add(glow);
    f.leader(V(85, A + 40, 0), T('венец CuSn12Ni2', 'rim CuSn12Ni2'), 50, 8, { color: ORANGE, anchor: 'middle' });
    f.leader(V(-70, -R1, 0), T('червяк 16MnCr5, цементиран', 'worm 16MnCr5, case-hardened'), 20, 30, { color: BLUE, anchor: 'middle' });
    const ov = f.c.overlay;
    card(ov, 250, 160, 144, 130);
    text(ov, 322, 180, T('контактно налягане', 'contact stress'), { size: 10.5, color: PENCIL });
    text(ov, 322, 200, `σ_H = ${fmt(D0.sigmaH, 0)} MPa`, { size: 13, color: ORANGE });
    text(ov, 322, 220, T(`допустимо ${fmt(D0.sigmaHG, 0)} MPa`, `allowed ${fmt(D0.sigmaHG, 0)} MPa`), { size: 11, color: GREEN });
    text(ov, 322, 240, `S_H = ${fmt(D0.SH, 2)}`, { size: 12 });
    text(ov, 322, 262, T('мек бронз по твърда стомана:', 'soft bronze on hard steel:'), { size: 9, color: PENCIL });
    text(ov, 322, 276, T('не залепва при плъзгане', 'does not seize when sliding'), { size: 9, color: PENCIL });
    return (t, dt) => {
      f.turn(dt, 20);
      (glow.material as THREE.MeshBasicMaterial).opacity = 0.4 + 0.25 * Math.sin(t * 3);
      f.stage.textContent = T('бронз и стомана', 'bronze and steel');
      frame(f, V(0, 50, 0), V(0.02, 0.05, 1), 150, 0.35, -0.05);
    };
  });
}

// ------------------------------------------------------------------ 9. The contact print

/** The print of the marking blue on a flank drawn in `fl`: the same rounded parallelogram the Mounting tool draws. */
function printPath(m: ReturnType<typeof mountedOf>, fl: { x: number; y: number; w: number; h: number }): string {
  const X = (z: number): number => fl.x + (Math.min(0.5, Math.max(-0.5, z)) + 0.5) * fl.w;
  const Y = (u: number): number => fl.y + (0.5 - Math.min(0.5, Math.max(-0.5, u))) * fl.h;
  const pts: [number, number][] = [];
  for (let i = 0; i <= 40; i++) {
    const a = (i / 40) * 2 * Math.PI;
    const su = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.4;
    const sv = Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.4;
    const hh = m.hc + (sv * m.height) / 2;
    pts.push([X(m.zc + (su * m.width) / 2 + m.skew * (hh - m.hc)), Y(hh)]);
  }
  return `${pathOf(pts)}Z`;
}

export function printFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, box, (f) => {
    f.keep(['worm', 'wormBrgIn', 'wormBrgOut', 'rim', 'hub', 'hubKey']);
    const mo = wormGearbox.mounting!;
    let overlay: MountingOverlay | null = null;
    let shown = -1;
    const ov = f.c.overlay;
    card(ov, 214, 156, 180, 138);
    const fl = { x: 230, y: 190, w: 150, h: 66 };
    text(ov, 304, 176, T(`синя боя по зъба, b₂ = ${fmt(PAIR.b2, 0)} mm`, `marking blue on a tooth, b₂ = ${fmt(PAIR.b2, 0)} mm`), { size: 9.5, color: PENCIL });
    svg('rect', { x: fl.x, y: fl.y, width: fl.w, height: fl.h, fill: '#e8cfa4', stroke: ORANGE, 'stroke-width': 1.2 }, ov);
    const print = svg('path', { d: '', 'fill-opacity': 0.8 }, ov);
    text(ov, fl.x, fl.y + fl.h + 13, T('← влизане', '← entering'), { size: 9, anchor: 'start', color: PENCIL });
    text(ov, fl.x + fl.w, fl.y + fl.h + 13, T('излизане →', 'leaving →'), { size: 9, anchor: 'end', color: PENCIL });
    const head = text(ov, 12, 48, '', { size: 14, anchor: 'start' });
    const sub = text(ov, 12, 66, '', { size: 10.5, anchor: 'start', color: PENCIL });
    text(ov, 12, 270, T(`допуск ±${fmt(ALLOWED.shift, 2)} mm по оста на колелото`, `limit ±${fmt(ALLOWED.shift, 2)} mm along the wheel axis`), { size: 10, anchor: 'start', color: PENCIL });
    text(ov, 12, 286, T('(оценка по DIN 3974, клас 7)', '(estimated after DIN 3974, quality 7)'), { size: 9, anchor: 'start', color: PENCIL });
    return (t, dt) => {
      // Right, then the wheel slides 0.15 mm along its axis, holds, and comes back.
      const u = (t % 10) / 10;
      const shift = Math.round(15 * ramp(0.15, 0.45, u) * (1 - ramp(0.72, 0.95, u))) / 100;
      if (shift !== shown) {
        shown = shift;
        const res = mo.evaluate({ shift, centre: 0, angle: 0, play: 0.03, breather: 1 }, RPM);
        for (const [id, pose] of Object.entries(res.poses)) f.s.setBodyPose(id, pose);
        if (overlay) {
          f.c.scene.remove(overlay.object);
          overlay.dispose();
        }
        overlay = res.createOverlay();
        f.c.scene.add(overlay.object);
      }
      f.turn(dt, 8);
      overlay?.update(f.s.bodyAngles().worm ?? 0);
      const m = mountedOf(D0, shift, 0, 0, 0.03, 1);
      const bad = m.use > 1;
      print.setAttribute('d', printPath(m, fl));
      print.setAttribute('fill', bad ? RED : BLUE);
      head.textContent = T(`Δz = ${fmt(shift, 2)} mm → ${fmt(100 * m.use, 0)} % от допуска`, `Δz = ${fmt(shift, 2)} mm → ${fmt(100 * m.use, 0)} % of the limit`);
      head.setAttribute('fill', bad ? RED : INK);
      sub.textContent = bad ? T('отпечатъкът бяга към страната на влизане', 'the print runs off to the entering side') : T('отпечатъкът е към страната на излизане', 'the print lies towards the leaving side');
      f.stage.textContent = bad ? T('колелото не е на място', 'the wheel is off its place') : T('колелото е на място', 'the wheel in its place');
      frame(f, V(0, 70, 0), V(0.75, 0.3, 0.6), 205, 0.22, -0.02);
    };
  });
}

// ------------------------------------------------------------------ 10. The end play of the worm

export function endPlayFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, box, (f) => {
    f.keep(['worm', 'wormBrgOut', 'capOut', 'fan'], ['housing']);
    const ind = wormGearbox.measure!.createOverlay();
    f.c.scene.add(ind.object);
    const ov = f.c.overlay;
    card(ov, 12, 196, 230, 98);
    // The scale of the play, 0 to 0.15 mm, with the band aimed at.
    const sx = { x0: 24, x1: 230, y: 226 };
    const top = 0.15;
    const X = (s: number): number => sx.x0 + (Math.min(s, top) / top) * (sx.x1 - sx.x0);
    line(ov, sx.x0, sx.y, sx.x1, sx.y, { 'stroke-width': 1.2 });
    svg('rect', { x: X(PLAY.min), y: sx.y - 6, width: X(PLAY.max) - X(PLAY.min), height: 12, fill: GREEN, 'fill-opacity': 0.35 }, ov);
    for (const s of [0, 0.05, 0.1, 0.15]) {
      line(ov, X(s), sx.y - 3, X(s), sx.y + 3, { stroke: PENCIL, 'stroke-width': 0.8 });
      text(ov, X(s), sx.y + 14, fmt(s, 2), { size: 8.5, color: PENCIL });
    }
    text(ov, sx.x1, sx.y - 10, 'mm', { size: 9, anchor: 'end', color: PENCIL });
    text(ov, X((PLAY.min + PLAY.max) / 2), sx.y - 10, `${fmt(PLAY.min, 2)}–${fmt(PLAY.max, 2)}`, { size: 9, color: GREEN });
    const dot = svg('circle', { cx: X(0), cy: sx.y, r: 4.5, stroke: '#fff', 'stroke-width': 1.4 }, ov);
    const verdict = text(ov, 24, 260, '', { size: 12, anchor: 'start' });
    const dead = text(ov, 24, 280, '', { size: 10, anchor: 'start', color: PENCIL });
    const big = text(ov, 388, 48, '', { size: 20, anchor: 'end' });
    text(ov, 388, 66, T('индикатор 0,01 mm', 'dial indicator 0.01 mm'), { size: 10, anchor: 'end', color: PENCIL });
    // Three gearboxes: set right, without play, loose. Each: pushed in, pulled out, read, let go.
    const CASES = [0.03, 0, 0.12];
    return (t, dt) => {
      const k = Math.floor(t / 5) % CASES.length;
      const actual = CASES[k];
      const u = (t % 5) / 5;
      const reading = actual * ramp(0.15, 0.45, u) * (1 - ramp(0.82, 0.97, u));
      f.turn(dt, 0);
      ind.update(f.s.bodyAngles(), reading, actual);
      const v = actual < PLAY.min ? 'tight' : actual > PLAY.max ? 'loose' : 'ok';
      const col = v === 'ok' ? GREEN : RED;
      dot.setAttribute('cx', X(reading).toFixed(1));
      dot.setAttribute('fill', col);
      big.textContent = `${fmt(reading, 2)} mm`;
      verdict.textContent =
        v === 'ok'
          ? T(`${fmt(actual, 2)} mm – годно`, `${fmt(actual, 2)} mm – good`)
          : v === 'tight'
            ? T('без хлабина – подложка под капака', 'no play – a shim under the cap')
            : T(`${fmt(actual, 2)} mm – подложки навън`, `${fmt(actual, 2)} mm – shims out`);
      verdict.setAttribute('fill', col);
      dead.textContent = T(`мъртъв ход на изхода s / r₂ = ${fmt(((actual / R2) * 180) / Math.PI, 3)}°`, `dead travel at the output s / r₂ = ${fmt(((actual / R2) * 180) / Math.PI, 3)}°`);
      f.stage.textContent = T('червякът – навън и навътре', 'the worm pushed out and in');
      frame(f, V(END_X + 10, -10, 0), V(0.35, 0.3, 1), 120, -0.2, 0.18);
    };
  });
}

// ------------------------------------------------------------------ 12. What sets the life

const hexRgb = (h: string): [number, number, number] => {
  const n = parseInt(h.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};
/** Hours to three significant figures. */
const sig3 = (H: number): number => {
  const p = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(H, 1))) - 2);
  return Math.round(H / p) * p;
};
const colorOf = (ratio: number): string => (ratio < 0.5 ? FAILURE_COLORS.fracture : ratio < 1 ? NEAR_COLOR : SAFE_COLOR);

export function livesFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, box, (f) => {
    f.keep(PAIR_PARTS);
    // The lives every 0.25 kW from 0.5 to 11 kW, with the fan, and the oil without it.
    const P0 = 0.5;
    const DP = 0.25;
    const table = Array.from({ length: 43 }, (_, i) => {
      const p = P0 + i * DP;
      const w = lifeOf(D0, p, true);
      return { p, pitting: w.pitting, oil: w.oil, oilT: w.dd.oil, bearings: w.bearings, still: lifeOf(D0, p, false).oil };
    });
    const at = (p: number) => {
      const x = Math.min(table.length - 1.001, Math.max(0, (p - P0) / DP));
      const i = Math.floor(x);
      const k = x - i;
      const a = table[i];
      const b = table[i + 1];
      const lg = (u: number, v: number): number => 10 ** (Math.log10(u) * (1 - k) + Math.log10(v) * k);
      return { pitting: lg(a.pitting, b.pitting), oil: lg(a.oil, b.oil), oilT: a.oilT + (b.oilT - a.oilT) * k, bearings: lg(a.bearings, b.bearings) };
    };
    const ov = f.c.overlay;
    card(ov, 198, 22, 196, 184);
    const lgH = (H: number): number => Math.log10(Math.min(1e7, Math.max(100, H)));
    const pl = inkPlot(ov, { x0: 228, x1: 382, y0: 180, y1: 46, xMin: 0, xMax: 11, yMin: 2, yMax: 7, xTicks: [], yTicks: [2, 3, 4, 5, 6, 7], xLabel: 'P, kW', yLabel: 'lg h', size: 8.5 });
    xTicks(ov, pl, [0, 5, 10], 180);
    const curve = (life: (r: (typeof table)[number]) => number, col: string, dash = ''): void => {
      svg('path', { d: pathOf(table.map((r) => [pl.x(r.p), pl.y(lgH(life(r)))])), fill: 'none', stroke: col, 'stroke-width': dash ? 1.4 : 2.2, 'stroke-dasharray': dash }, ov);
    };
    curve((r) => r.pitting, ORANGE);
    curve((r) => r.oil, PURPLE);
    curve((r) => r.still, PURPLE, '4 3');
    curve((r) => r.bearings, BLUE);
    line(ov, pl.x(0), pl.y(lgH(LIFE_H)), pl.x(11), pl.y(lgH(LIFE_H)), { stroke: ORANGE, 'stroke-width': 0.8, 'stroke-dasharray': '2 3' });
    line(ov, pl.x(0), pl.y(lgH(L10H_REQUIRED)), pl.x(11), pl.y(lgH(L10H_REQUIRED)), { stroke: BLUE, 'stroke-width': 0.8, 'stroke-dasharray': '2 3' });
    line(ov, pl.x(POWER_KW), pl.y(2), pl.x(POWER_KW), pl.y(7), { stroke: PENCIL, 'stroke-width': 0.8, 'stroke-dasharray': '3 3' });
    text(ov, pl.x(1.2), pl.y(6.6), T('бронз', 'bronze'), { size: 9, anchor: 'start', color: ORANGE });
    text(ov, pl.x(7.4), pl.y(4.6), T('лагери', 'bearings'), { size: 9, anchor: 'start', color: BLUE });
    text(ov, pl.x(1.2), pl.y(4.75), T('масло', 'oil'), { size: 9, anchor: 'start', color: PURPLE });
    text(ov, pl.x(1.2), pl.y(2.45), T('масло без вентилатор', 'oil without the fan'), { size: 8.5, anchor: 'start', color: PURPLE });
    const dot = svg('circle', { r: 4.5, stroke: '#fff', 'stroke-width': 1.4 }, ov);
    const head = text(ov, 12, 48, '', { size: 15, anchor: 'start' });
    const rows = [ORANGE, PURPLE, BLUE].map((c, i) => text(ov, 12, 232 + 20 * i, '', { size: 11, anchor: 'start', color: c }));
    let sig = '';
    return (t, dt) => {
      f.turn(dt, 20);
      const u = 0.5 - 0.5 * Math.cos(((t + 2) / 7) * Math.PI);
      const p = 1.5 + 8 * u;
      const l = at(p);
      const H = Math.min(l.pitting, l.bearings);
      const rBronze = l.pitting / LIFE_H;
      const rBrg = l.bearings / L10H_REQUIRED;
      dot.setAttribute('cx', pl.x(p).toFixed(1));
      dot.setAttribute('cy', pl.y(lgH(H)).toFixed(1));
      dot.setAttribute('fill', colorOf(Math.min(rBronze, rBrg)));
      head.textContent = `P = ${fmt(p, 1)} kW`;
      rows[0].textContent = T(`бронзът: ${fmt(sig3(l.pitting), 0)} h до ямките`, `the bronze: ${fmt(sig3(l.pitting), 0)} h to pitting`);
      rows[1].textContent = T(`маслото: ${fmt(l.oilT, 0)} °C → ${fmt(sig3(l.oil), 0)} h`, `the oil: ${fmt(l.oilT, 0)} °C → ${fmt(sig3(l.oil), 0)} h`);
      rows[2].textContent = T(`лагерите на червяка: ${fmt(sig3(l.bearings), 0)} h`, `the worm bearings: ${fmt(sig3(l.bearings), 0)} h`);
      // The rim and the worm bearings in the colour of their own life against what is asked of it.
      const now = `${colorOf(rBronze)}${colorOf(rBrg)}`;
      if (now !== sig) {
        sig = now;
        const cb = hexRgb(colorOf(rBronze));
        const cw = hexRgb(colorOf(rBrg));
        f.s.paintStress(new Map([['rim', () => cb], ['wormBrgIn', () => cw], ['wormBrgOut', () => cw]]));
      }
      f.stage.textContent = T('бронзът, маслото и лагерите', 'the bronze, the oil and the bearings');
      frame(f, V(0, 60, 0), V(0.5, 0.35, 1), 200, 0.52, 0.12);
    };
  });
}
