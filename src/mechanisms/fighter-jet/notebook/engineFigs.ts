/** Figures of the engine and system pages: the right engine and the main leg of the model, drawings where the gas or the oil does the work. */
import * as THREE from 'three';
import type { IllustrationHandle, MotionDef } from '../../../core/types';
import { MechanismScene } from '../../../three/mechanismScene';
import { label, svg } from '../../../ui/illus';
import { BLUE, INK, ORANGE, PENCIL, PURPLE, RED, T, card, flowDots, fmt, frame, line, pathOf, polyPath, ramp, smooth, text } from '../../common/notebook3d';
import { DRY, N2_MAX, REHEAT, engineAt } from '../cycle';
import { engineFrame } from '../engine';
import { fighterJet } from '../index';
import { AT, LANDING, SLOW, gasForce, impact } from '../landing';
import { AIR, motions, narrowed } from '../motion';
import { NARROW, NOZZLE } from '../nozzles';
import { S } from '../params';
import { AIR_BURNT, AIR_EXACT, COOLING, EXIT, METAL, STAGES, STAGE_RATIO, areaRatio, celsius, pressureLeft, rampShock, rampsAt, recovery, surgeRatio, throatOf, useful, workingPoint } from './gas';
import { rad } from './aero';
import { SERVO } from './oil';
import { along, at, dots, fill, graph, headline, mix, over, put, say, sketch, solid, stroke, swing, windowed, type P } from './kit';

const GREEN = '#2f7d4f';

// ---------------------------------------------------------------------------------------------- how the engine pushes

const ENGINE = ['fanR', 'fanCaseR', 'frameR', 'compressorR', 'compressorCaseR', 'combustorR', 'turbineCaseR', 'highTurbineR', 'lowTurbineR', 'exhaustR', 'bypassR', 'afterburnerR', 'nozzleR'];
/** The right engine cut open, with the air through its core (blue, then hot) and round it. */
export const pushFig = (host: HTMLElement): IllustrationHandle =>
  solid(host, (c) => {
    const s = MechanismScene.light(fighterJet, ENGINE);
    s.update(0);
    c.scene.add(s.root);
    const { normal, constant } = fighterJet.section;
    s.setSectionPlane(new THREE.Vector3(...normal), constant);
    s.setSection(true);
    frame(c, at(250, 1700, 868), { x: 0.12, y: 0.16, z: 1 }, 50, 0, 0.04);
    const m = engineFrame('R');
    const path = (pts: P[], side: 1 | -1): THREE.Curve<THREE.Vector3> => polyPath(pts.map(([z, r]) => new THREE.Vector3(0, side * r, z).applyMatrix4(m).multiplyScalar(S)));
    const flows = ([1, -1] as const).flatMap((k) => [
      { f: flowDots(c.scene, path([[3500, 235], [2650, 245], [2150, 270], [2015, 235], [1432, 235], [1330, 235]], k), 16, BLUE, 0.75), v: 0.3 },
      { f: flowDots(c.scene, path([[3500, 330], [2650, 330], [2130, 330], [1900, 345], [700, 345], [380, 330]], k), 16, '#6fa3dd', 0.75), v: 0.32 },
      { f: flowDots(c.scene, path([[1250, 245], [980, 245], [700, 255], [400, 230], [-400, 210], [-1500, 170], [-2500, 170]], k), 24, ORANGE, 0.85), v: 0.55 },
    ]);
    const push = over(c, GREEN);
    const top = headline(c.overlay);
    const [a, b] = [text(c.overlay, 392, 66, '', { anchor: 'end', color: BLUE, size: 12.5 }), text(c.overlay, 8, 66, '', { anchor: 'start', color: ORANGE, size: 12.5 })];
    const sum = text(c.overlay, 200, 262, '', { color: GREEN });
    text(c.overlay, 200, 284, T('тягата е разликата в движението на газа отпред и отзад', 'the thrust is what the gas gains between front and back'), { size: 12, color: PENCIL });
    return (t, dt) => {
      const e = engineAt(N2_MAX * mix(0.75, 1, swing(t, 14)))!;
      s.advance(dt, 26, 1);
      s.update(dt);
      flows.forEach(({ f, v }) => f(t, v * (0.4 + 0.6 * (e.jet / DRY.jet)), 1));
      const len = (e.thrust / DRY.thrust) * 120;
      push([200 - len / 2, 240], [200 + len / 2, 240]);
      say(top, `${T('ротор с високо налягане', 'high-pressure spool')}: ${fmt(Math.round(e.n2 / 100) * 100)} min⁻¹`);
      say(a, `${T('влиза', 'in')} ${fmt(e.st['2'].m, 1)} kg/s`);
      say(b, `${T('излиза с', 'out at')} ${fmt(Math.round(e.jet / 10) * 10)} m/s`);
      say(sum, `${T('тяга', 'thrust')} ${fmt(e.thrust / 1000)} kN`);
    };
  });

/** Temperature and pressure along the core. */
export const cycleFig = (host: HTMLElement): IllustrationHandle =>
  sketch(host, (root) => {
    const keys = ['2', '13', '3', '4', '45', '5', '6', '7'] as const;
    const xs = [0, 1.3, 2.5, 3.5, 4.2, 4.9, 5.95, 7];
    const out = { t: 273.15 + 15 + 380, p: 101325 };
    const temps = keys.map((k) => celsius(DRY.st[k].t));
    const press = keys.map((k) => DRY.st[k].p / 1000);
    // Out of the nozzle the gas is back at the air's pressure, and cooler by as much as it has gained speed.
    temps[7] = celsius(DRY.st['7'].t * pressureLeft(EXIT.dry) ** (0.33 / 1.33));
    press[7] = out.p / 1000;
    const a = graph(root, { x0: 44, x1: 385, y0: 122, y1: 42, xMax: 7, yMax: 1500, xTicks: [], yTicks: [500, 1000], xLabel: '', yLabel: T('температура, °C', 'temperature, °C') });
    const b = graph(root, { x0: 44, x1: 385, y0: 232, y1: 152, xMax: 7, yMax: 2400, xTicks: [], yTicks: [1000, 2000], xLabel: '', yLabel: T('налягане, kPa', 'pressure, kPa') });
    const ta = xs.map((x, i): P => [a.x(x), a.y(temps[i])]);
    const pb = xs.map((x, i): P => [b.x(x), b.y(press[i])]);
    stroke(root, pathOf(ta), RED, 2.6);
    stroke(root, pathOf(pb), BLUE, 2.6);
    const parts: [number, number, string, string][] = [
      [0, 1.3, T('вентилатор', 'fan'), '#dbe7f6'],
      [1.3, 2.5, T('компресор', 'compressor'), '#c3d8f2'],
      [2.5, 3.5, T('горене', 'burning'), '#ffd2b0'],
      [3.5, 4.9, T('турбини', 'turbines'), '#fbe0c8'],
      [4.9, 5.95, T('смесване', 'mixing'), '#f3ead8'],
      [5.95, 7, T('сопло', 'nozzle'), '#e6e9ee'],
    ];
    for (const [x0, x1, name, color] of parts) {
      svg('rect', { x: a.x(x0), y: 246, width: a.x(x1) - a.x(x0), height: 22, fill: color, stroke: INK, 'stroke-width': 1 }, root);
      label(root, (a.x(x0) + a.x(x1)) / 2, 261, name, { size: 9.3, color: INK, weight: 700 });
    }
    const [p, q, r] = [dots(root, 1, RED, 5)[0], dots(root, 1, BLUE, 5)[0], dots(root, 1, INK, 4)[0]];
    const top = headline(root);
    const low = text(root, 10, 290, '', { anchor: 'start', size: 12.5 });
    const steps = [
      [T('вентилаторът сгъстява всичкия въздух', 'the fan compresses all of the air')],
      [T('компресорът сгъстява въздуха на ядрото', 'the compressor squeezes the air of the core')],
      [T('горивото нагрява, налягането почти не се мени', 'the fuel heats, the pressure hardly changes')],
      [T('газът върти турбините и отдава работа', 'the gas turns the turbines and gives up work')],
      [T('горещият газ се смесва със студения поток', 'the hot gas mixes with the cold stream')],
      [T('соплото превръща налягането в скорост', 'the nozzle turns pressure into speed')],
    ];
    return (t) => {
      const x = 7 * Math.min(1, (t % 16) / 14.5);
      const i = Math.min(6, xs.findIndex((v) => v > x) < 0 ? 6 : xs.findIndex((v) => v > x) - 1);
      const u = (x - xs[i]) / (xs[i + 1] - xs[i]);
      const [T1, p1] = [mix(temps[i], temps[i + 1], u), mix(press[i], press[i + 1], u)];
      put(p, [a.x(x), a.y(T1)]);
      put(q, [b.x(x), b.y(p1)]);
      put(r, [a.x(x), 273]);
      say(top, `${fmt(Math.round(T1 / 5) * 5)} °C · ${fmt(Math.round(p1 / 5) * 5)} kPa`);
      say(low, steps[parts.findIndex(([x0, x1]) => x >= x0 && x <= x1)][0]);
    };
  });

// -------------------------------------------------------------------------------------------- compressor and surge

/** A blade between two rows' edges: its middle line bends, it is thickest in front (on the right). */
const bladeAt = (x: number, y: number, w: number, h: number): string => {
  const b = h * 0.22;
  return `M${x} ${y}Q${x + w * 0.55} ${y + h * 0.5 + b - 5} ${x + w} ${y + h}Q${x + w * 0.62} ${y + h * 0.5 + b + 5} ${x} ${y}Z`;
};
/** Three stages rolled flat: the moving rows throw the air round, the still ones turn it back; the pressure grows by steps. */
export const compressorFig = (host: HTMLElement): IllustrationHandle =>
  sketch(host, (root) => {
    const g = windowed(root, 40, 34, 320, 132);
    const pitch = 33;
    const rows = Array.from({ length: 6 }, (_, i) => {
      const moves = i % 2 === 0;
      const h = moves ? 20 : -20;
      const row = svg('g', {}, g);
      // The air goes from right to left, as in the pictures of the jet.
      for (let k = -2; k < 7; k++) fill(row, bladeAt(322 - i * 50, k * pitch - h / 2 + 50, 26, h), moves ? '#c98b5a' : '#9fb0c4', { stroke: INK, 'stroke-width': 1.1 });
      return { row, moves };
    });
    const spots = dots(g, 28, BLUE, 2.4);
    svg('rect', { x: 40, y: 34, width: 320, height: 132, fill: 'none', stroke: INK, 'stroke-width': 1.2 }, root);
    const top = headline(root);
    text(root, 335, 182, T('върти се', 'turns'), { size: 12, color: '#a5642f' });
    text(root, 262, 182, T('стои', 'stands'), { size: 12, color: '#5f7690' });
    const p = graph(root, { x0: 44, x1: 372, y0: 284, y1: 208, xMax: STAGES + 0.3, yMax: 2300, xTicks: [], yTicks: [1000, 2000], xLabel: '', yLabel: '' });
    label(root, 48, 202, T('налягане след всяко стъпало, kPa', 'pressure after each stage, kPa'), { size: 11, anchor: 'start', color: INK, weight: 700 });
    const bars = Array.from({ length: STAGES }, (_, i) => {
      const v = (DRY.st['13'].p / 1000) * STAGE_RATIO ** (i + 1);
      const el = svg('rect', { x: p.x(i + 0.25), y: p.y(v), width: p.x(0.7) - p.x(0), height: p.y(0) - p.y(v), fill: BLUE, opacity: 0.4 }, root);
      label(root, p.x(i + 0.6), 296, String(i + 1), { size: 10, color: PENCIL, weight: 700 });
      return { el, v };
    });
    // Sideways way of the air: along the blades (which move themselves in the turning rows), and on as it left them in the gaps.
    const [turn, fast] = [6.4, 0.13];
    const carried = (40 * 0.52) / (turn * fast);
    const drift: number[] = [0];
    for (let i = 0; i < 6; i++) drift.push(drift[i] + (i % 2 === 0 ? carried - 20 + 12 : 20));
    const y = (u: number): number => {
      const i = Math.min(5, Math.floor(u));
      return mix(drift[i], drift[i + 1], Math.min(1, u - i));
    };
    return (t) => {
      rows.forEach(({ row, moves }) => moves && row.setAttribute('transform', `translate(0 ${((t * 40) % pitch).toFixed(1)})`));
      spots.forEach((d, i) => {
        const u = (i / spots.length + t * fast) % 1;
        const x = 362 - 326 * u;
        const y0 = 34 + (((i * 53) % 132) + y(u * turn)) % 132;
        put(d, [x, y0]);
      });
      const k = Math.floor((t * 0.9) % (STAGES + 2));
      bars.forEach(({ el }, i) => el.setAttribute('opacity', i === Math.min(k, STAGES - 1) ? '0.95' : '0.4'));
      const j = Math.min(k, STAGES - 1);
      say(top, `${T('стъпало', 'stage')} ${j + 1}: ${fmt(Math.round(bars[j].v / 10) * 10)} kPa  (${T('всяко', 'each')} × ${fmt(STAGE_RATIO, 2)})`);
    };
  });

/** The compressor's map: the engine speeds up along its line; with too much fuel at once it runs into the surge. */
export const surgeFig = (host: HTMLElement): IllustrationHandle =>
  sketch(host, (root) => {
    const p = graph(root, { x0: 44, x1: 385, y0: 262, y1: 50, xMin: 55, xMax: 110, yMax: 9.5, yMin: 1, xTicks: [60, 80, 100], yTicks: [2, 4, 6, 8], xLabel: '', yLabel: T('налягане след / пред компресора', 'pressure after / before the compressor') });
    label(root, 385, 290, T('дебит, %', 'flow, %'), { size: 11, anchor: 'end', color: INK, weight: 700 });
    const on = (f: number, r: number): P => [p.x(100 * f), p.y(r)];
    const limit = Array.from({ length: 24 }, (_, i) => 0.56 + (i / 23) * 0.44).map((f): P => on(f, surgeRatio(f)));
    fill(root, `${pathOf(limit)}L${p.x(100)} 50L${p.x(56)} 50Z`, RED, { opacity: 0.1 });
    stroke(root, pathOf(limit), RED, 2.6);
    const work = Array.from({ length: 13 }, (_, i) => workingPoint(N2_MAX * (0.7 + (0.3 * i) / 12)));
    stroke(root, pathOf(work.map((w) => on(w.flow, w.ratio))), GREEN, 2.6);
    text(root, p.x(64), p.y(8.2), T('помпаж', 'surge'), { color: RED });
    text(root, p.x(88), p.y(3.7), T('работна линия', 'working line'), { color: GREEN, anchor: 'start', size: 12.5 });
    const trail = stroke(root, 'M0 0', INK, 1.4, { 'stroke-dasharray': '3 3' });
    const [spot] = dots(root, 1, INK, 6);
    const top = headline(root);
    const low = text(root, 10, 290, '', { anchor: 'start', size: 12 });
    const start = work[2];
    const edge = 0.8;
    const loop = (q: number): P => {
      // Out over the line, the flow falls back, the pressure drops, the flow comes again.
      const a = 2 * Math.PI * q;
      return on(edge - 0.09 + 0.09 * Math.cos(a), surgeRatio(edge) - 1.1 + 1.1 * Math.cos(a) - 0.7 * Math.sin(a));
    };
    let from = 0;
    let marks: P[] = [];
    return (t) => {
      const u = t % 16;
      let q: P;
      let words: string;
      if (u < 7) {
        const k = 12 * (ramp(0.5, 4.5, u) - ramp(5.5, 7, u)) + 2 * (1 - ramp(0.5, 4.5, u)) + 2 * ramp(5.5, 7, u);
        const i = Math.min(11, Math.floor(k));
        q = on(mix(work[i].flow, work[i + 1].flow, k - i), mix(work[i].ratio, work[i + 1].ratio, k - i));
        words = T('Горивото се добавя плавно: точката върви по линията', 'Fuel is added gently: the point follows the line');
      } else if (u < 9.5) {
        const k = ramp(7.3, 9.5, u);
        q = along([on(start.flow, start.ratio), on(0.79, mix(start.ratio, surgeRatio(edge), 0.6)), on(edge, surgeRatio(edge))], k);
        words = T('Твърде много гориво наведнъж…', 'Too much fuel at once…');
      } else {
        q = loop(((u - 9.5) * 0.75) % 1);
        words = T('Помпаж! Въздухът се връща назад на тласъци', 'Surge! The air runs back in beats');
      }
      if (u < from) marks = [];
      from = u;
      if (u > 7.3) marks.push(q);
      if (marks.length > 220) marks.shift();
      trail.setAttribute('d', marks.length > 1 ? pathOf(marks) : 'M0 0');
      const beat = u > 9.5 ? 3 * Math.sin(u * 40) : 0;
      put(spot, [q[0] + beat, q[1]]);
      say(top, words);
      say(low, T('запасът до червената линия е приет: 25 %', 'the margin to the red line is assumed: 25%'));
    };
  });

// ------------------------------------------------------------------------------------------ burning and the turbine

/** The combustion chamber cut along: a part of the air burns, the rest cools the wall and the gas. */
export const burnFig = (host: HTMLElement): IllustrationHandle =>
  sketch(host, (root) => {
    // The air comes from the right.
    fill(root, 'M385 92L350 92L330 60L60 60L20 84L20 200L60 224L330 224L350 192L385 192Z', '#e9eef5', { stroke: INK, 'stroke-width': 2.2 });
    fill(root, 'M318 116L300 96L70 90L20 106L20 178L70 194L300 188L318 168Z', '#fff4e4', { stroke: INK, 'stroke-width': 2 });
    const flames = [RED, ORANGE, '#f7c948'].map((color, i) => fill(root, 'M0 0', color, { opacity: [0.35, 0.5, 0.85][i] }));
    // Injector.
    stroke(root, 'M340 40L340 142L312 142', INK, 4);
    stroke(root, 'M340 40L340 142L312 142', '#d9a21b', 1.6);
    text(root, 348, 50, T('гориво', 'fuel'), { size: 12, color: '#a87a08', anchor: 'start' });
    for (const x of [255, 200, 145, 90]) for (const y of [94.5 - (300 - x) * 0.012, 189.5 + (300 - x) * 0.012]) line(root, x - 5, y, x + 5, y, { stroke: '#fff4e4', 'stroke-width': 4 });
    // Air: into the flame at the head, and round the liner and in through its holes.
    const paths: { pts: P[]; hot: number }[] = [
      { pts: [[392, 130], [335, 128], [300, 134], [240, 138], [140, 140], [14, 140]], hot: 0.4 },
      { pts: [[392, 156], [335, 156], [300, 150], [240, 146], [140, 144], [14, 146]], hot: 0.4 },
      ...[255, 200, 145, 90].flatMap((x, i) => [
        { pts: [[392, 104], [345, 98], [320, 76], [x + 30, 74], [x, 84], [x - 12, 106 + i * 3], [x - 60, 116], [14, 118]] as P[], hot: 0.72 },
        { pts: [[392, 180], [345, 186], [320, 208], [x + 30, 210], [x, 200], [x - 12, 178 - i * 3], [x - 60, 168], [14, 166]] as P[], hot: 0.72 },
      ]),
    ];
    const all = paths.map(({ pts, hot }) => ({ pts, hot, d: dots(root, 9, BLUE, 2.3) }));
    const top = headline(root);
    const share = AIR_EXACT / AIR_BURNT;
    const lines = [
      [`${T('гори', 'burns')}: ${fmt(AIR_EXACT, 1)} kg ${T('въздух за 1 kg гориво', 'of air for 1 kg of fuel')} (${fmt(100 * share)} %)`, RED],
      [`${T('охлажда и разрежда', 'cools and thins')}: ${fmt(AIR_BURNT - AIR_EXACT, 1)} kg (${fmt(100 * (1 - share))} %)`, BLUE],
    ];
    lines.forEach(([s, color], i) => text(root, 10, 262 + i * 20, s, { anchor: 'start', size: 13, color }));
    return (t) => {
      flames.forEach((f, i) => {
        const long = [190, 150, 95][i] * (1 + 0.06 * Math.sin(t * 9 + i * 2));
        const h = [34, 24, 13][i] * (1 + 0.08 * Math.sin(t * 13 + i));
        f.setAttribute('d', `M310 142C${290} ${142 - h} ${310 - long * 0.5} ${142 - h} ${310 - long} ${142 + 4 * Math.sin(t * 7 + i)}C${310 - long * 0.5} ${142 + h} ${290} ${142 + h} 310 142Z`);
      });
      all.forEach(({ pts, hot, d }, j) =>
        d.forEach((c, i) => {
          const u = (i / d.length + t * 0.16 + j * 0.037) % 1;
          put(c, along(pts, u));
          c.setAttribute('fill', u > hot ? ORANGE : BLUE);
        }),
      );
      say(top, `${fmt(DRY.fuel, 1)} kg/s ${T('гориво', 'of fuel')}:  ${fmt(Math.round(celsius(DRY.st['3'].t) / 5) * 5)} °C → ${fmt(Math.round(celsius(DRY.st['4'].t) / 5) * 5)} °C`);
    };
  });

/** A cooled blade cut open, between the gas and what its metal can stand. */
export const turbineFig = (host: HTMLElement): IllustrationHandle =>
  sketch(host, (root) => {
    // The blade: root, platform, hollow body.
    fill(root, 'M92 262L100 246L92 232L106 214L174 214L188 232L180 246L188 262Z', '#aab2bd', { stroke: INK, 'stroke-width': 2 });
    fill(root, 'M78 202L202 202L202 214L78 214Z', '#bcc4ce', { stroke: INK, 'stroke-width': 2 });
    fill(root, 'M96 202C92 150 94 100 98 58L184 58C188 100 190 150 186 202Z', '#d6a27a', { stroke: INK, 'stroke-width': 2 });
    const tube = 'M176 256L176 78Q176 70 168 70L160 70Q152 70 152 78L152 184Q152 192 144 192L136 192Q128 192 128 184L128 78Q128 70 120 70L116 70Q108 70 108 78L108 190';
    stroke(root, tube, INK, 13);
    stroke(root, tube, '#e8f1fb', 9.5);
    const way: P[] = [[176, 256], [176, 78], [172, 72], [156, 72], [152, 78], [152, 184], [148, 190], [132, 190], [128, 184], [128, 78], [124, 72], [112, 72], [108, 78], [108, 190]];
    const lengths = way.slice(1).map((p, i) => Math.hypot(p[0] - way[i][0], p[1] - way[i][1]));
    const total = lengths.reduce((a, b) => a + b);
    const on = (u: number): P => {
      let d = u * total;
      let i = 0;
      while (i < lengths.length - 1 && d > lengths[i]) d -= lengths[i++];
      return [mix(way[i][0], way[i + 1][0], d / lengths[i]), mix(way[i][1], way[i + 1][1], d / lengths[i])];
    };
    const cold = dots(root, 26, BLUE, 2.4);
    const film = dots(root, 24, '#6fa3dd', 1.8);
    const hot = dots(root, 26, ORANGE, 2.6);
    // Temperatures on a scale.
    const y = (c: number): number => 262 - (c - 400) * 0.19;
    line(root, 252, y(400), 252, y(1500), { 'stroke-width': 1.6 });
    const gas = celsius(DRY.st['4'].t);
    const air = celsius(DRY.st['3'].t);
    const marks: [number, string, string][] = [
      [gas, T('газът', 'the gas'), ORANGE],
      [METAL.melts, T('топи се', 'it melts'), RED],
      [METAL.hot, T('металът', 'the metal'), '#a5642f'],
      [air, T('въздухът вътре', 'air inside'), BLUE],
    ];
    for (const [c, name, color] of marks) {
      line(root, 246, y(c), 258, y(c), { stroke: color, 'stroke-width': 3 });
      text(root, 264, y(c) + 4.5, `${fmt(Math.round(c / 5) * 5)} °C ${name}`, { size: 11.2, anchor: 'start', color });
    }
    const [needle] = dots(root, 1, '#a5642f', 6);
    const top = headline(root);
    const low = text(root, 10, 290, '', { anchor: 'start', size: 12.5 });
    return (t) => {
      const u = t % 14;
      const off = ramp(6, 9, u) - ramp(12, 13.5, u);
      cold.forEach((c, i) => put(c, on((i / cold.length + t * 0.12) % 1), 1 - off));
      film.forEach((c, i) => {
        const q = (i / film.length + t * 0.5) % 1;
        const row = i % 8;
        put(c, [97 - 24 * q, 74 + row * 16 + 5 * q], (1 - q) * (1 - off));
      });
      hot.forEach((c, i) => {
        const q = (i / hot.length + t * 0.35) % 1;
        const row = (i * 5) % 9;
        // Round the blade's edge, from right to left.
        put(c, [230 - 184 * q, 66 + row * 15], q > 0.26 && q < 0.74 ? 0.15 : 0.9);
      });
      const metal = mix(METAL.hot, gas - 40, off);
      put(needle, [252, y(metal)]);
      say(top, off > 0.05 ? T('Ако въздухът спре, лопатката ще се стопи', 'If the air stopped, the blade would melt') : T('Студеният въздух тече през лопатката', 'The cold air flows through the blade'));
      say(low, `${T('метал', 'metal')}: ${fmt(Math.round(metal / 10) * 10)} °C   (${T('за охлаждане', 'for cooling')}: ${fmt(100 * COOLING)} % ${T('от въздуха', 'of the air')})`);
    };
  });

// ------------------------------------------------------------------------------------------ two streams, afterburner

/** The core and the stream round it, and how much of the jet's energy moves the aircraft. */
export const bypassFig = (host: HTMLElement): IllustrationHandle =>
  sketch(host, (root) => {
    fill(root, 'M385 44L40 50L20 62L20 118L40 130L385 136Z', '#e4edf8', { stroke: INK, 'stroke-width': 2 });
    fill(root, 'M300 68L120 70L88 76L88 104L120 110L300 112Z', '#f8dfc9', { stroke: INK, 'stroke-width': 2 });
    for (const x of [352, 338, 324]) line(root, x, 48, x, 132, { stroke: '#7d8896', 'stroke-width': 4 });
    text(root, 200, 94, `${T('ядро', 'core')} ${fmt(DRY.st['13'].m - DRY.st['16'].m)} kg/s`, { size: 12.5, color: '#b4561a' });
    text(root, 200, 124, `${T('около него', 'round it')} ${fmt(DRY.st['16'].m)} kg/s`, { size: 12.5, color: BLUE });
    const outer = [53, 61, 131].map((y) => ({ y, d: dots(root, 12, BLUE, 2) }));
    const inner = [80, 101].map((y) => ({ y, d: dots(root, 12, BLUE, 2) }));
    const p = graph(root, { x0: 44, x1: 385, y0: 270, y1: 172, xMin: 250, xMax: 1100, yMax: 100, xTicks: [400, 600, 800, 1000], yTicks: [50, 100], xLabel: '', yLabel: '' });
    label(root, 48, 160, T('полезна част от енергията на струята, %', 'useful part of the energy of the jet, %'), { size: 11, anchor: 'start', color: INK, weight: 700 });
    label(root, 385, 296, T('скорост на струята, m/s', 'speed of the jet, m/s'), { size: 11, anchor: 'end', color: INK, weight: 700 });
    const v = 250;
    stroke(root, pathOf(Array.from({ length: 60 }, (_, i): P => [250 + (i / 59) * 850, 0]).map(([w]): P => [p.x(w), p.y(100 * useful(w, v))])), PURPLE, 2.6);
    const [spot] = dots(root, 1, PURPLE, 6);
    const kinds: [number, string][] = [
      [300, T('голям вентилатор на пътнически самолет', 'the large fan of an airliner')],
      [DRY.jet, T('този двигател без форсаж', 'this engine, afterburner off')],
      [REHEAT.jet, T('с форсаж', 'with the afterburner')],
    ];
    for (const [w] of kinds) svg('circle', { cx: p.x(w), cy: p.y(100 * useful(w, v)), r: 4, fill: '#fffdf6', stroke: PURPLE, 'stroke-width': 2 }, root);
    const top = headline(root, 24);
    return (t) => {
      outer.forEach(({ y, d }, j) => d.forEach((c, i) => {
        const u = (i / d.length + t * 0.2 + j * 0.02) % 1;
        put(c, [388 - 380 * u, y + (u > 0.86 ? (90 - y) * 0.36 * ((u - 0.86) / 0.14) : 0)]);
      }));
      inner.forEach(({ y, d }, j) => d.forEach((c, i) => {
        const u = (i / d.length + t * 0.24 + j * 0.05) % 1;
        put(c, [388 - 380 * u, y]);
        c.setAttribute('fill', u > 0.45 ? ORANGE : BLUE);
      }));
      const k = (t % 12) / 4;
      const i = Math.floor(k);
      const w = mix(kinds[i][0], kinds[(i + 1) % 3][0], ramp(0.8, 1, k - i));
      put(spot, [p.x(w), p.y(100 * useful(w, v))]);
      say(top, `${kinds[i][1]}: ${fmt(100 * useful(kinds[i][0], v))} %`);
    };
  });

/** The nozzle's plates open for the afterburner; what it gives and what it takes. */
export const afterburnerFig = (host: HTMLElement): IllustrationHandle =>
  solid(host, (c) => {
    const s = MechanismScene.light(fighterJet, ['nozzleR', 'afterburnerR', 'exhaustR', 'bypassR']);
    const def = motions.find((m) => m.id === 'nozzles')!;
    s.playMotion(def);
    s.addTo(c.scene);
    s.update(0);
    frame(c, at(-900, 1660, 868), { x: -1, y: 0.2, z: 0.75 }, 27, 0, 0.36);
    // The flame, drawn as soft light deep in the nozzle: brighter in the middle.
    const glow = ([[285, '#ff7a2c'], [190, '#ffb347'], [95, '#fff0b8']] as const).map(([r, color], i) => {
      const disc = new THREE.Mesh(new THREE.CircleGeometry(r * S, 32), new THREE.MeshBasicMaterial({ color, transparent: true, side: THREE.DoubleSide }));
      disc.position.copy(at(-1450 - 12 * i, NOZZLE.y, NOZZLE.z));
      disc.rotation.y = -Math.PI / 2;
      c.scene.add(disc);
      return disc.material;
    });
    card(c.overlay, 6, 196, 388, 98);
    const rows = [
      { name: T('тяга', 'thrust'), dry: DRY.thrust / 1000, wet: REHEAT.thrust / 1000, unit: 'kN', d: 0, color: GREEN },
      { name: T('гориво', 'fuel'), dry: DRY.fuel, wet: REHEAT.fuel, unit: 'kg/s', d: 1, color: '#c88f10' },
      { name: T('струя', 'jet'), dry: DRY.jet, wet: REHEAT.jet, unit: 'm/s', d: 0, color: RED },
    ].map((r, i) => {
      const y = 208 + i * 28;
      text(c.overlay, 14, y + 13, r.name, { anchor: 'start', size: 12.5 });
      svg('rect', { x: 68, y, width: 52, height: 17, fill: r.color, opacity: 0.35 }, c.overlay);
      const bar = svg('rect', { x: 68, y, width: 52, height: 17, fill: r.color, opacity: 0.75 }, c.overlay);
      return { ...r, bar, el: text(c.overlay, 0, y + 13, '', { anchor: 'start', size: 12.5, color: r.color }), y };
    });
    const top = headline(c.overlay);
    return (_t, dt) => {
      s.update(dt);
      const k = 1 - narrowed((s.motionTime() ?? 0) % AIR.nozzle);
      for (const m of glow) m.opacity = 0.85 * k;
      const on = k > 0.5;
      for (const r of rows) {
        const w = (52 * mix(r.dry, r.wet, k)) / r.dry;
        r.bar.setAttribute('width', w.toFixed(1));
        say(r.el, `${fmt(mix(r.dry, r.wet, k), r.d)} ${r.unit}${k > 0.98 ? ` (× ${fmt(r.wet / r.dry, 1)})` : ''}`, 74 + w);
      }
      say(top, `${on ? T('с форсаж', 'afterburner on') : T('без форсаж', 'afterburner off')}: ${T('гърло', 'throat')} ø${fmt(Math.round((throatOf(REHEAT.throat) * (1 - (1 - NARROW) * (1 - k))) / 5) * 5)} mm`);
    };
  });

/** The gas through a throat: slower than sound before it, exactly as fast in it, faster behind it. */
export const nozzleFig = (host: HTMLElement): IllustrationHandle =>
  sketch(host, (root) => {
    const walls = [0, 1].map(() => fill(root, 'M0 0', '#cfd5dd', { stroke: INK, 'stroke-width': 2 }));
    const spots = [-0.7, -0.35, 0, 0.35, 0.7].map((q) => ({ q, d: dots(root, 14, ORANGE, 2.5) }));
    const waist = line(root, 0, 0, 0, 0, { stroke: RED, 'stroke-width': 1.6, 'stroke-dasharray': '5 4' });
    const top = headline(root);
    const names = [0, 1, 2].map(() => text(root, 0, 0, '', { size: 13 }));
    const p = graph(root, { x0: 44, x1: 385, y0: 282, y1: 206, xMax: 1, yMax: 310, xTicks: [], yTicks: [100, 200, 300], xLabel: '', yLabel: '' });
    label(root, 48, 200, T('налягане, kPa', 'pressure, kPa'), { size: 11, anchor: 'start', color: INK, weight: 700 });
    const curve = stroke(root, 'M0 0', BLUE, 2.6);
    line(root, p.x(0), p.y(101.3), p.x(1), p.y(101.3), { stroke: PENCIL, 'stroke-dasharray': '4 4' });
    label(root, 382, p.y(101.3) + 12, T('въздухът отвън', 'the air outside'), { size: 10.5, anchor: 'end', color: PENCIL, weight: 700 });
    // u: 0 at the inlet, WAIST in the throat, 1 at the exit; the gas goes from right to left.
    const WAIST = 0.6;
    const N = 60;
    const X = (u: number): number => 385 - u * 341;
    let phase = 0;
    return (t, dt) => {
      const k = ramp(3, 5, t % 12) - ramp(9, 11, t % 12);
      const exit = mix(EXIT.dry, EXIT.reheat, k);
      const throat = mix(throatOf(DRY.throat), throatOf(REHEAT.throat), k);
      const inlet = mix(0.33, 0.62, k);
      const mach = (u: number): number => (u < WAIST ? mix(inlet, 1, smooth(u / WAIST) ** 1.2) : mix(1, exit, smooth((u - WAIST) / (1 - WAIST) / 1.6) / smooth(1 / 1.6)));
      const half = (u: number): number => (throat / 2) * 0.17 * Math.sqrt(areaRatio(mach(u)));
      const us = Array.from({ length: N + 1 }, (_, i) => i / N);
      walls.forEach((w, s) => {
        const sign = s ? 1 : -1;
        w.setAttribute('d', `${pathOf(us.map((u): P => [X(u), 108 + sign * half(u)]))}L${X(1)} ${108 + sign * 74}L${X(0)} ${108 + sign * 74}Z`);
      });
      const h = half(WAIST);
      for (const [a, v] of Object.entries({ x1: X(WAIST), y1: 108 - h, x2: X(WAIST), y2: 108 + h })) waist.setAttribute(a, v.toFixed(1));
      // Dots equally far apart in time: they spread out as the gas speeds up (the speed goes nearly with the Mach number).
      const when = [0];
      for (let i = 1; i <= N; i++) when.push(when[i - 1] + 1 / mach((i - 0.5) / N));
      phase = (phase + dt * mix(0.24, 0.3, k)) % 1;
      const count = spots[0].d.length;
      const places = spots[0].d.map((_, i) => {
        const w = (((i + phase * count) % count) / count) * when[N];
        const j = Math.min(N, Math.max(1, when.findIndex((v) => v >= w)));
        return (j - 1 + (w - when[j - 1]) / (when[j] - when[j - 1])) / N;
      });
      for (const { q, d } of spots) d.forEach((c, i) => put(c, [X(places[i]), 108 + q * half(places[i])]));
      const total = mix(DRY.st['7'].p, REHEAT.st['7'].p, k) / 1000;
      curve.setAttribute('d', pathOf(us.map((u): P => [p.x(1 - u), p.y(total * pressureLeft(mach(u)))])));
      say(names[0], `M ${fmt(inlet, 1)}`, X(0.1), 112);
      say(names[1], 'M 1', X(WAIST), 112);
      say(names[2], `M ${fmt(exit, 1)}`, X(0.93), 112);
      say(top, `${k > 0.5 ? T('с форсаж', 'afterburner on') : T('без форсаж', 'afterburner off')}: ${T('гърло', 'throat')} ø${fmt(Math.round(throat / 5) * 5)} mm, ${T('струя', 'jet')} ${fmt(Math.round(mix(DRY.jet, REHEAT.jet, k) / 10) * 10)} m/s`);
    };
  });

/** Ramps in the roof of an intake: a few weak shocks in place of a single strong one. */
export const intakeFig = (host: HTMLElement): IllustrationHandle =>
  sketch(host, (root) => {
    const roof = fill(root, 'M0 0', '#cfd5dd', { stroke: INK, 'stroke-width': 2 });
    const lip = fill(root, 'M0 0', '#cfd5dd', { stroke: INK, 'stroke-width': 2 });
    const shocks = [0, 1, 2].map((i) => line(root, 0, 0, 0, 0, { stroke: RED, 'stroke-width': i === 2 ? 3.4 : 2.4 }));
    const spots = [0, 1, 2, 3].map(() => dots(root, 12, BLUE, 2.3));
    const names = [0, 1, 2, 3].map(() => text(root, 0, 0, '', { size: 12.5 }));
    const top = headline(root);
    const p = graph(root, { x0: 44, x1: 385, y0: 282, y1: 206, xMin: 1, xMax: 2.25, yMin: 60, yMax: 100, xTicks: [1, 1.5, 2], yTicks: [60, 80, 100], xLabel: '', yLabel: '', digits: 1 });
    label(root, 48, 198, T('запазено налягане, %', 'pressure kept, %'), { size: 11, anchor: 'start', color: INK, weight: 700 });
    label(root, 385, 276, 'M', { size: 12, anchor: 'end', color: INK, weight: 700 });
    const ms = Array.from({ length: 43 }, (_, i) => 1.001 + i * 0.0285);
    stroke(root, pathOf(ms.map((m): P => [p.x(m), p.y(100 * recovery(m, []))])), PENCIL, 2, { 'stroke-dasharray': '5 4' });
    stroke(root, pathOf(ms.map((m): P => [p.x(m), p.y(100 * recovery(m, rampsAt(m).filter((r) => r > 0.05)))])), GREEN, 2.6);
    text(root, p.x(1.93), p.y(68), T('една вълна', 'one shock'), { size: 11.5, color: PENCIL, anchor: 'end' });
    text(root, p.x(1.98), p.y(96.5), T('три вълни', 'three shocks'), { size: 11.5, color: GREEN, anchor: 'start' });
    const [a, b] = [dots(root, 1, PENCIL, 4.5)[0], dots(root, 1, GREEN, 5)[0]];
    return (t) => {
      const m = mix(1.45, 2.1, swing(t, 14));
      const [r1, r2] = rampsAt(m);
      const s1 = rampShock(m, r1)!;
      const s2 = rampShock(s1.m2, r2)!;
      // The air comes from the right; the roof bends down twice.
      const [x1, y1] = [318, 62];
      const x2 = 226;
      const y2 = y1 + (x1 - x2) * Math.tan(r1 * rad);
      const x3 = 150;
      const y3 = y2 + (x2 - x3) * Math.tan((r1 + r2) * rad);
      roof.setAttribute('d', `M${x1} ${y1}L${x2} ${y2.toFixed(1)}L${x3} ${y3.toFixed(1)}L20 ${(y3 - 4).toFixed(1)}L20 44L${x1} 44Z`);
      const lipY = 168;
      // The first shock runs from the front corner down to the lip's height.
      const down = (x: number, y: number, deg: number, to: number): P => [x - (to - y) / Math.tan(deg * rad), to];
      const e1 = down(x1, y1, s1.angle, lipY);
      const e2 = down(x2, y2, s2.angle + r1, lipY);
      const x4 = Math.min(e1[0], e2[0], x3) - 6;
      lip.setAttribute('d', `M${x4 + 8} ${lipY}L20 ${lipY + 3}L20 ${lipY + 14}Z`);
      const set = (l: SVGLineElement, p1: P, p2: P): void => {
        for (const [k, v] of Object.entries({ x1: p1[0], y1: p1[1], x2: p2[0], y2: p2[1] })) l.setAttribute(k, v.toFixed(1));
      };
      set(shocks[0], [x1, y1], e1);
      set(shocks[1], [x2, y2], e2);
      set(shocks[2], [x4, y3 - 1], [x4, lipY]);
      const wall = (x: number): number => (x > x1 ? y1 : x > x2 ? y1 + (x1 - x) * Math.tan(r1 * rad) : x > x3 ? y2 + (x2 - x) * Math.tan((r1 + r2) * rad) : y3 - 2);
      spots.forEach((row, j) =>
        row.forEach((c, i) => {
          // Quicker before the last shock, slow behind it.
          const u = (i / row.length + t * 0.22) % 1;
          const cut = 0.62;
          const x = u < cut ? 398 + (x4 - 398) * (u / cut) : x4 + (18 - x4) * ((u - cut) / (1 - cut));
          const f = (j + 0.6) / 4.3;
          put(c, [x, mix(Math.max(wall(x), y1), lipY, f)]);
        }),
      );
      const last = recovery(m, [r1, r2]);
      say(names[0], `M ${fmt(m, 1)}`, 372, 122);
      say(names[1], fmt(s1.m2, 1), 252, 152);
      say(names[2], fmt(s2.m2, 1), x4 + 26, 158);
      say(names[3], '< 1', x4 - 30, 140);
      put(a, [p.x(m), p.y(100 * recovery(m, []))]);
      put(b, [p.x(m), p.y(100 * last)]);
      say(top, `M ${fmt(m, 1)}: ${T('с рампи', 'with ramps')} ${fmt(100 * last)} %, ${T('без тях', 'without')} ${fmt(100 * recovery(m, []))} %`);
    };
  });

// ------------------------------------------------------------------------------------------------------- the systems

/** Pump, valve and cylinder: the stick only moves the small slide, the oil does the work. */
export const oilFig = (host: HTMLElement): IllustrationHandle =>
  sketch(host, (root) => {
    const pipe = (d: string, color: string): SVGPathElement => {
      stroke(root, d, INK, 9);
      return stroke(root, d, color, 6);
    };
    const A = 'M62 150L62 92L176 92';
    const B = 'M176 118L104 118L104 208L62 208L62 186';
    pipe(A, RED);
    pipe(B, BLUE);
    const left = pipe('M196 128L196 176L176 176L176 196', RED);
    const right = pipe('M232 128L232 176L300 176L300 196', BLUE);
    // Pump.
    svg('circle', { cx: 62, cy: 168, r: 23, fill: '#fffdf6', stroke: INK, 'stroke-width': 2.4 }, root);
    const wheel = svg('g', {}, root);
    fill(wheel, 'M62 150L74 172L50 172Z', INK);
    text(root, 62, 232, T('помпа', 'pump'), { size: 12.5 });
    // Valve and its slide.
    svg('rect', { x: 164, y: 82, width: 104, height: 46, fill: '#e9edf3', stroke: INK, 'stroke-width': 2.2 }, root);
    svg('rect', { x: 170, y: 96, width: 92, height: 18, fill: '#fffdf6', stroke: INK, 'stroke-width': 1.2 }, root);
    const slide = svg('g', {}, root);
    for (const x of [178, 208, 238]) svg('rect', { x, y: 97, width: 16, height: 16, fill: '#8693a4' }, slide);
    line(slide, 178, 105, 304, 105, { stroke: '#5d6877', 'stroke-width': 4 });
    text(root, 216, 74, T('разпределител', 'valve'), { size: 12.5 });
    text(root, 312, 98, T('лостът', 'the stick'), { size: 12, anchor: 'start', color: PENCIL });
    // Cylinder, piston and the stabiliser on its shaft.
    svg('rect', { x: 164, y: 196, width: 148, height: 40, fill: '#e9edf3', stroke: INK, 'stroke-width': 2.4 }, root);
    const [c1, c2] = [svg('rect', { x: 166, y: 198, height: 36, width: 10, fill: RED, opacity: 0.55 }, root), svg('rect', { x: 166, y: 198, height: 36, width: 10, fill: BLUE, opacity: 0.45 }, root)];
    const piston = svg('g', {}, root);
    svg('rect', { x: -6, y: 198, width: 12, height: 36, fill: '#6d7886' }, piston);
    line(piston, 0, 216, 130, 216, { stroke: '#8d97a5', 'stroke-width': 8 });
    const lever = line(root, 0, 0, 0, 0, { stroke: '#5d6877', 'stroke-width': 6 });
    const tail = fill(root, 'M0 0', '#b9c2cd', { stroke: INK, 'stroke-width': 1.8 });
    svg('circle', { cx: 372, cy: 176, r: 5, fill: INK }, root);
    const spots = [dots(root, 9, '#fffdf6', 1.8), dots(root, 9, '#fffdf6', 1.8)];
    const pathsOf = (d: string): P[] => d.slice(1).split('L').map((q) => q.split(' ').map(Number) as P);
    const [pa, pb] = [pathsOf(A), pathsOf(B)];
    const top = headline(root);
    text(root, 10, 266, `${fmt(SERVO.pressure)} MPa · ${fmt(SERVO.area, 1)} cm² = ${fmt(SERVO.force)} kN`, { anchor: 'start', color: RED, size: 14 });
    text(root, 10, 287, T('Пилотът мести само плунжера в разпределителя.', 'The pilot only shifts the slide in the valve.'), { anchor: 'start', size: 12, color: PENCIL });
    let way = 0;
    return (t, dt) => {
      const u = t % 10;
      const push = (ramp(1, 1.6, u) - ramp(3.6, 4.2, u)) - (ramp(5.6, 6.2, u) - ramp(8.2, 8.8, u));
      way = u < 1 ? 0 : Math.min(1, Math.max(0, way + dt * 0.48 * push));
      slide.setAttribute('transform', `translate(${(14 * push).toFixed(1)} 0)`);
      const x = 225 + 35 * way;
      piston.setAttribute('transform', `translate(${x.toFixed(1)} 0)`);
      const flows = Math.abs(push) > 0.2;
      const [near, far] = push >= 0 ? [RED, BLUE] : [BLUE, RED];
      c1.setAttribute('width', (x - 172).toFixed(1));
      c2.setAttribute('x', (x + 6).toFixed(1));
      c2.setAttribute('width', (310 - x - 6).toFixed(1));
      c1.setAttribute('fill', near);
      c2.setAttribute('fill', far);
      left.setAttribute('stroke', near);
      right.setAttribute('stroke', far);
      wheel.setAttribute('transform', `rotate(${((t * 200) % 360).toFixed(0)} 62 168)`);
      // The rod's end turns the lever below the shaft; the tail lies above it.
      const q = Math.asin((x + 130 - 372) / 40);
      const [ex, ey] = [372 + 40 * Math.sin(q), 176 + 40 * Math.cos(q)];
      for (const [k, v] of Object.entries({ x1: 372, y1: 176, x2: ex, y2: ey })) lever.setAttribute(k, v.toFixed(1));
      const turn = ([a, b]: P): P => [372 + a * Math.cos(-q) - b * Math.sin(-q), 176 + a * Math.sin(-q) + b * Math.cos(-q)];
      tail.setAttribute('d', `${pathOf(([[22, -4], [-2, -9], [-46, 0], [-2, 7], [22, 4]] as P[]).map(turn))}Z`);
      spots.forEach((row, j) => row.forEach((c, i) => put(c, along(j ? pb : pa, (i / 9 + (flows ? t * 0.3 : 0)) % 1))));
      say(top, flows ? (push > 0 ? T('Маслото бута буталото надясно', 'The oil pushes the piston to the right') : T('Плунжерът е на другата страна: буталото се връща', 'The slide is on the other side: the piston comes back')) : T('Плунжерът затваря пътя: кормилото стои на място', 'The slide shuts the way: the surface holds still'));
    };
  });

/** The right main leg at touch-down (the model's motion), its force beside it. */
export const strutFig = (host: HTMLElement): IllustrationHandle =>
  solid(host, (c) => {
    const s = MechanismScene.light(fighterJet, ['mainLegR', 'wheelR']);
    const landing = motions.find((m) => m.id === 'landing')!;
    const [from, long] = [AT.touch - 0.7, 3.2];
    const def: MotionDef = { ...landing, id: 'touch', duration: long, pose: (t, rig, part) => landing.pose(from + t, rig, part) };
    s.playMotion(def);
    s.addTo(c.scene);
    s.update(0);
    frame(c, at(2900, 1050, 1661), { x: 0.75, y: 0.1, z: 1 }, 23, 0.42, 0);
    card(c.overlay, 192, 32, 204, 200);
    const seconds = 0.6;
    const p = graph(c.overlay, { x0: 222, x1: 386, y0: 208, y1: 62, xMax: 1000 * seconds, yMax: 120, xTicks: [200, 400, 600], yTicks: [50, 100], xLabel: '', yLabel: '' });
    label(c.overlay, 226, 48, T('сила в крака, kN', 'force in the leg, kN'), { size: 11, anchor: 'start', color: INK, weight: 700 });
    label(c.overlay, 390, 229, 't, ms', { size: 11, anchor: 'end', color: INK, weight: 700 });
    const n = Math.round(seconds / 0.005);
    stroke(c.overlay, pathOf(impact.slice(0, n + 1).map((q, i): P => [p.x(5 * i), p.y(q.force / 1000)])), RED, 2.6);
    stroke(c.overlay, pathOf(impact.slice(0, n + 1).map((q, i): P => [p.x(5 * i), p.y(gasForce(q.s) / 1000)])), BLUE, 2, { 'stroke-dasharray': '5 4' });
    text(c.overlay, p.x(130), p.y(103), T('газ и масло', 'gas and oil'), { size: 11.5, color: RED, anchor: 'start' });
    text(c.overlay, p.x(250), p.y(84), T('само газът', 'the gas alone'), { size: 11.5, color: BLUE, anchor: 'start' });
    const [spot] = dots(c.overlay, 1, INK, 5);
    const top = headline(c.overlay);
    const rows = [0, 1].map((i) => text(c.overlay, 196, 256 + 20 * i, '', { anchor: 'start', size: 12.5 }));
    return (_t, dt) => {
      s.update(dt);
      const now = Math.max(0, (from + (s.motionTime() ?? 0) - AT.touch) * SLOW);
      const q = impact[Math.min(impact.length - 1, Math.round(now / 0.005))];
      const inIt = now > 0;
      put(spot, [p.x(1000 * Math.min(seconds, now)), p.y(q.force / 1000)], inIt && now <= seconds ? 1 : 0);
      say(top, inIt ? `${T('след', 'after')} ${fmt(now, 2)} s  (${T('два пъти по-бавно', 'at half speed')})` : `${T('слиза с', 'sinks at')} ${fmt(LANDING.sink, 1)} m/s`);
      say(rows[0], `${T('свиване', 'pressed in')} ${fmt(inIt ? 1000 * q.s : 0)} mm`);
      say(rows[1], `${T('сила', 'force')} ${fmt(inIt ? q.force / 1000 : 0)} kN`);
    };
  });
