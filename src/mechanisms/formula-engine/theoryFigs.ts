/** Animated figures of the engine's notebook: on the real model where one has to see it move, graphs where a number grows. */
import * as THREE from 'three';
import type { IllustrationHandle, MotionDef } from '../../core/types';
import { fmt, lt } from '../../i18n';
import { MechanismScene } from '../../three/mechanismScene';
import { animated, label, makeRoot, svg } from '../../ui/illus';
import { figure3d, type Fig3DContext } from '../../ui/illus3d';
import { plot, setLine } from '../common/plot';
import { formulaEngine } from './index';
import { motions, strokeAt } from './motion';
import * as P from './params';
import { CYLINDERS, RPM, S } from './params';
import { ideal, intakeBar, pistonAcceleration, power, torque } from './physics';

const T = (bg: string, en: string): string => lt({ bg, en });
const RED = 'var(--nb-red)';
const BLUE = 'var(--nb-blue, #2f5fa8)';
const G = 9.81;

/** A line of words above a figure of the model. */
function words(c: Fig3DContext, y = 22): SVGTextElement {
  const el = label(c.overlay, 14, y, '', { size: 13, weight: 700, color: RED, anchor: 'start' });
  el.setAttribute('paint-order', 'stroke');
  el.setAttribute('stroke', '#fffdf6');
  el.setAttribute('stroke-width', '3.5');
  return el;
}
/** Parts of the model turned slowly by a crank at `rpm`; `say` gives the words over the picture. */
function turning(host: HTMLElement, parts: string[], frame: [THREE.Vector3Like, THREE.Vector3Like, number], rpm: number, motion: MotionDef | null, say: (t: number, c: Fig3DContext) => string, more?: (c: Fig3DContext) => void): IllustrationHandle {
  return figure3d(host, (c) => {
    const scene = MechanismScene.light(formulaEngine, parts);
    if (motion) scene.playMotion(motion);
    scene.update(0);
    scene.addTo(c.scene);
    c.view(...frame);
    more?.(c);
    const line = words(c);
    return (t, dt) => {
      if (!motion) scene.advance(dt, rpm, 1);
      scene.update(dt);
      line.textContent = say(t, c);
    };
  });
}
const at = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z).multiplyScalar(S);

const NAMES: [string, string][] = [['работен ход', 'power'], ['изпускане', 'exhaust'], ['всмукване', 'intake'], ['сгъстяване', 'compression']];
const RIGHT = ['pistons', 'rings', 'pins', 'rods', 'valves', 'followers', 'plugs', 'camI', 'camE'];
/** The four strokes of the whole engine, slowed down, with the numbers of the cylinders at power. */
export const cycleFig = (host: HTMLElement): IllustrationHandle =>
  turning(host, ['crankshaft', ...['R', 'L'].flatMap((s) => RIGHT.map((n) => n + s))], [at(20, 120, 0), { x: 1, y: 0.3, z: 0.45 }, 275 * S], 0, motions[0], (t) => {
    const theta = (4 * Math.PI * (t % motions[0].duration!)) / motions[0].duration!;
    const burning = CYLINDERS.filter((c) => strokeAt(c, theta).stroke === 0).map((c) => c.n);
    return `${T('цилиндър', 'cylinder')} 1: ${T(...NAMES[strokeAt(CYLINDERS[0], theta).stroke])} · ${T('работят', 'at power')}: ${burning.join(', ')}`;
  });

/** Two valves of cylinder 1 with their cam, follower and air spring. */
export const valveFig = (host: HTMLElement): IllustrationHandle => {
  const slow: MotionDef = {
    ...motions[0],
    id: 'valves',
    duration: 8,
    rigs: [],
    pose: (t, _rig, part) => motions[0].pose(((t || 1e-6) * motions[0].duration!) / 8, () => undefined, part),
  };
  const [x, y, z] = P.bank('R', 100, 245, 8);
  return turning(host, ['camIR', 'camER', 'followersR', 'valvesR', 'springsR', 'followerShaftsR'], [at(x, y, z), { x: 1, y: 0.18, z: 0.2 }, 82 * S], 0, slow, (t) => {
    const theta = (4 * Math.PI * (t % 8)) / 8;
    const [i, e] = (['I', 'E'] as const).map((k) => P.valveLift(CYLINDERS[0], k, theta));
    return `${T('всмукателен', 'intake')} ${fmt(i, 1)} mm · ${T('изпускателен', 'exhaust')} ${fmt(e, 1)} mm`;
  });
};

/** The turbocharger without its housings. */
export const turboFig = (host: HTMLElement): IllustrationHandle =>
  turning(host, ['turboShaft', 'compressorWheel', 'turboBearings', 'heatShield'], [at(-350, P.TURBO.y, 0), { x: 0.35, y: 0.3, z: 1 }, 118 * S], 2.4, null, () => `${T('до', 'up to')} ${fmt(P.TURBO.maxRpm)} min⁻¹`, (c) => {
    c.pin(at(-436, P.TURBO.y - 66, 0), T('газ, горещ', 'gas, hot'), { color: '#b4532a' });
    c.pin(at(-262, P.TURBO.y - 72, 0), T('въздух', 'air'), { color: '#2f6fc0' });
  });

/** Crankshaft gear, idler and the rotor of the electric machine. */
export const machineFig = (host: HTMLElement): IllustrationHandle =>
  turning(host, ['crankshaft', 'crankGears', 'machineIdler', 'pinion', 'rotor', 'windings'], [at(130, -10, -90), { x: 0.75, y: 0.45, z: -0.65 }, 190 * S], 9, null, () => T(`машината: ${fmt(P.MACHINE_RATIO, 1)} оборота за един на вала`, `machine: ${fmt(P.MACHINE_RATIO, 1)} turns to one of the shaft`));

/** Ideal share of the heat that becomes work against the compression ratio. */
export function ratioFig(host: HTMLElement): IllustrationHandle {
  const root = makeRoot(host);
  const p = plot(root, { x: 46, y: 30, w: 320, h: 205, x0: 4, x1: 20, y0: 30, y1: 80 }, { xTicks: [4, 8, 12, 16, 20], yTicks: [30, 40, 50, 60, 70, 80], xName: T('степен на сгъстяване', 'compression ratio'), yName: T('най-много работа, %', 'most work, %'), id: 'fe-ratio' });
  const share = (e: number): number => 100 * ideal(e);
  p.line(Array.from({ length: 65 }, (_, i) => [4 + i / 4, share(4 + i / 4)]), BLUE);
  p.dot(10, share(10), 'var(--text-dim)', 4);
  p.text(10, share(10), T('лека кола', 'road car'), { dx: 8, dy: 16 });
  p.dot(P.RATIO, share(P.RATIO), RED, 5);
  p.text(P.RATIO, share(P.RATIO), T('нашият', 'ours'), { dx: -6, dy: -10, color: RED, anchor: 'end' });
  const dot = p.dot(4, share(4), BLUE);
  const text = p.text(4.4, 33, '', { color: BLUE, size: 13 });
  return animated(root, (t) => {
    const e = 12 - 8 * Math.cos((2 * Math.PI * t) / 10);
    dot.setAttribute('cx', p.X(e).toFixed(1));
    dot.setAttribute('cy', p.Y(share(e)).toFixed(1));
    text.textContent = `ε = ${fmt(e, 1)}   η = ${fmt(share(e), 0)} %`;
  });
}

/** The crank mechanism beside the acceleration of its piston. */
export function crankFig(host: HTMLElement): IllustrationHandle {
  const root = makeRoot(host);
  const peak = pistonAcceleration(RPM.best, P.ROD) / G;
  const lambda = P.CRANK_R / P.ROD;
  const a = (deg: number): number => {
    const r = (deg * Math.PI) / 180;
    return (-peak * (Math.cos(r) + lambda * Math.cos(2 * r))) / (1 + lambda);
  };
  const p = plot(root, { x: 172, y: 34, w: 200, h: 200, x0: 0, x1: 360, y0: -4500, y1: 4500 }, { xTicks: [0, 90, 180, 270, 360], yTicks: [-4000, -2000, 0, 2000, 4000], xName: T('ъгъл на вала, °', 'crank angle, °'), yName: T('ускорение, g', 'acceleration, g'), id: 'fe-crank' });
  p.line(Array.from({ length: 121 }, (_, i) => [3 * i, a(3 * i)]), BLUE);
  const dot = p.dot(0, a(0), RED, 5);
  // The mechanism at 1.25 : 1.
  const [cx, cy, k] = [66, 220, 1.2];
  const wall = { stroke: 'var(--text)', 'stroke-width': 2 };
  svg('line', { x1: cx - 26, y1: 30, x2: cx - 26, y2: 106, ...wall }, root);
  svg('line', { x1: cx + 26, y1: 30, x2: cx + 26, y2: 106, ...wall }, root);
  svg('circle', { cx, cy, r: P.CRANK_R * k, fill: 'none', stroke: 'var(--line)', 'stroke-width': 1.5, 'stroke-dasharray': '4 4' }, root);
  const rod = svg('line', { stroke: BLUE, 'stroke-width': 6, 'stroke-linecap': 'round' }, root);
  const crank = svg('line', { stroke: 'var(--text)', 'stroke-width': 7, 'stroke-linecap': 'round' }, root);
  const piston = svg('rect', { width: 50, height: 26, rx: 3, x: cx - 25, fill: 'var(--surface-2, #e8e2d2)', ...wall }, root);
  svg('circle', { cx, cy, r: 5, fill: 'var(--text)' }, root);
  const force = svg('line', { stroke: RED, 'stroke-width': 3, 'marker-end': 'url(#ah-fe-crank)' }, root);
  return animated(root, (t) => {
    const deg = (t * 60) % 360;
    const r = (deg * Math.PI) / 180;
    const [x, y] = [cx + P.CRANK_R * k * Math.sin(r), cy - P.CRANK_R * k * Math.cos(r)];
    const top = cy - k * (P.CRANK_R * Math.cos(r) + Math.sqrt(P.ROD ** 2 - (P.CRANK_R * Math.sin(r)) ** 2));
    setLine(crank, cx, cy, x, y);
    setLine(rod, x, y, cx, top);
    piston.setAttribute('y', (top - 14).toFixed(1));
    const long = -a(deg) / 100;
    setLine(force, cx + 40, top, cx + 40, top + (Math.abs(long) < 6 ? 6 * Math.sign(long || 1) : long));
    dot.setAttribute('cx', p.X(deg).toFixed(1));
    dot.setAttribute('cy', p.Y(a(deg)).toFixed(1));
  });
}

/** Power and torque of the engine alone against its speed; the bend is where the fuel limit levels off. */
export function fuelFig(host: HTMLElement): IllustrationHandle {
  const root = makeRoot(host);
  const p = plot(root, { x: 46, y: 30, w: 320, h: 205, x0: 4, x1: 13, y0: 0, y1: 600 }, { xTicks: [4, 6, 8, 10, 12], yTicks: [0, 100, 200, 300, 400, 500, 600], xName: T('обороти, хиляди min⁻¹', 'speed, thousands min⁻¹'), yName: 'kW · N·m', id: 'fe-fuel' });
  const speeds = Array.from({ length: 86 }, (_, i) => 4000 + 100 * i);
  p.line(speeds.map((n) => [n / 1000, power(n)]), RED);
  p.line(speeds.map((n) => [n / 1000, torque(n)]), BLUE);
  const best = RPM.best / 1000;
  p.line([[best, 0], [best, 560]], 'var(--text-dim)', { width: 1.5, dash: '5 4' });
  p.text(best, 578, `${fmt(RPM.best)}`, { anchor: 'middle', size: 12 });
  p.text(4.3, torque(4300), T('въртящ момент', 'torque'), { color: BLUE, dy: -10 });
  p.text(6.6, power(6600), T('мощност', 'power'), { color: RED, dy: 26, dx: 8 });
  const [one, two] = [p.dot(4, power(4000), RED), p.dot(4, torque(4000), BLUE)];
  const text = p.text(4.3, 40, '', { size: 12.5 });
  return animated(root, (t) => {
    const n = 8250 - 4250 * Math.cos((2 * Math.PI * t) / 12);
    for (const [d, v] of [[one, power(n)], [two, torque(n)]] as const) {
      d.setAttribute('cx', p.X(n / 1000).toFixed(1));
      d.setAttribute('cy', p.Y(v).toFixed(1));
    }
    text.textContent = `${fmt(Math.round(n / 100) * 100)} min⁻¹: ${fmt(Math.round(power(n)))} kW, ${fmt(Math.round(torque(n)))} N·m, ${fmt(intakeBar(n), 1)} bar`;
  });
}
