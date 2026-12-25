/**
 * Animated figures of the worm gearbox notebook, drawn with the gearbox itself (the parts of the Model tab): the worm
 * turning the wheel a tooth or two per turn; the lead of the thread for one, two and four starts; the sliding speed
 * and the friction it brings; the efficiency both ways against the lead angle; the load turning the two-start worm
 * back; the three forces on the worm at the mesh; the heat the losses make and the fan that carries it away; and
 * the bronze rim with the contact stress. Every number comes from params.ts and core/engineering/worms.ts.
 */
import * as THREE from 'three';
import type { IllustrationHandle } from '../../core/types';
import { wormEfficiency, wormFriction } from '../../core/engineering';
import { svg } from '../../ui/illus';
import { BLUE, GREEN, INK, ORANGE, PENCIL, RED, T, V, card, flowDots, fmt, frame, inkPlot, line, modelFigure, pathOf, polyPath, text } from '../common/notebook3d';
import { wormGearbox } from './index';
import { A, CFG0, D0, FAN, HOUSING, HOUSING_AREA, K_FAN, K_STILL, OIL_MAX, PAIR, POWER_KW, R1, R2, RPM, WHEEL_B, wormDrive } from './params';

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
