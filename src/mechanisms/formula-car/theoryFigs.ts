/** Animated figures of the formula car's notebook, on the real model. */
import * as THREE from 'three';
import type { IllustrationHandle } from '../../core/types';
import { fmt, lt } from '../../i18n';
import { MechanismScene } from '../../three/mechanismScene';
import { animated, label, makeRoot, svg } from '../../ui/illus';
import { figure3d, overlayArrow } from '../../ui/illus3d';
import { poseBrakes } from './brakes';
import { formulaCar } from './index';
import { STOP, dashAt, motions, pressAt, rackAt, speedAt } from './motion';
import { S } from './params';
import { WEIGHT, beltForce, braking, downforce, sideways } from './physics';
import { corner } from './suspension';
import { poseSuspension, type CarPose } from './suspensionParts';

const T = (bg: string, en: string): string => lt({ bg, en });
const COLOURS = { weight: '#8a5a2b', air: '#3c78c8' };

/** From 50 to 300 km/h and back: the weight stays, the downforce grows with the square of the speed. */
export function cornerFig(host: HTMLElement): IllustrationHandle {
  return figure3d(host, (c) => {
    const scene = MechanismScene.light(formulaCar, formulaCar.parts.map((p) => p.id));
    scene.update(0);
    scene.addTo(c.scene);
    c.view({ x: 0, y: 1150 * S, z: 0 }, { x: 0.75, y: 0.24, z: 1 }, 142);
    const arrows = { weight: overlayArrow(c.overlay, COLOURS.weight, 'car-weight'), air: overlayArrow(c.overlay, COLOURS.air, 'car-air') };
    const word = (color: string, anchor: string): SVGTextElement => {
      const el = label(c.overlay, 0, 0, '', { size: 13, weight: 700, color, anchor });
      el.setAttribute('paint-order', 'stroke');
      el.setAttribute('stroke', '#fffdf6');
      el.setAttribute('stroke-width', '3.5');
      return el;
    };
    const words = { weight: word(COLOURS.weight, 'end'), air: word(COLOURS.air, 'start'), speed: word('var(--nb-red)', 'start') };
    const put = (el: SVGTextElement, x: number, y: number, t: string): void => {
      el.setAttribute('x', x.toFixed(1));
      el.setAttribute('y', y.toFixed(1));
      el.textContent = t;
    };
    const kN = (n: number): string => `${fmt(n / 1000, 1)} kN`;
    // The two forces side by side on the middle of the car, to the same scale.
    const at = (x: number): THREE.Vector3 => new THREE.Vector3(x * S, 1000 * S, 0);
    return (t) => {
      const v = 175 - 125 * Math.cos((2 * Math.PI * t) / 12);
      const air = downforce(v);
      const long = (n: number): number => (n / WEIGHT) * 50;
      const [wx, y] = c.project(at(-520));
      const [ax] = c.project(at(120));
      arrows.weight([wx, y - long(WEIGHT)], [wx, y]);
      arrows.air([ax, y - long(air)], [ax, y]);
      put(words.weight, wx - 8, y - long(WEIGHT) + 4, `${T('тегло', 'weight')} ${kN(WEIGHT)}`);
      put(words.air, ax + 8, y - Math.max(long(air), 14) + 4, `${T('въздух', 'air')} ${kN(air)}`);
      put(words.speed, 14, 22, `v = ${fmt(Math.round(v / 10) * 10)} km/h · ${T('в завой до', 'cornering up to')} ${fmt(sideways(v), 1)} g`);
    };
  });
}

/** Some parts of the car, put where `pose` says at each moment, with a line of words above. */
function suspensionFig(host: HTMLElement, parts: string[], frame: [THREE.Vector3Like, THREE.Vector3Like, number], pose: (t: number) => { car: CarPose; words: string }): IllustrationHandle {
  return figure3d(host, (c) => {
    const scene = MechanismScene.light(formulaCar, parts);
    let now = pose(0);
    scene.playMotion({ ...motions[0], id: 'figure', pose: (_, rig, part) => void poseSuspension(now.car, part, rig) });
    scene.update(0);
    scene.addTo(c.scene);
    c.view(...frame);
    const words = label(c.overlay, 14, 22, '', { size: 13, weight: 700, color: 'var(--nb-red)', anchor: 'start' });
    words.setAttribute('paint-order', 'stroke');
    words.setAttribute('stroke', '#fffdf6');
    words.setAttribute('stroke-width', '3.5');
    return (t) => {
      now = pose(t);
      scene.update(0);
      words.textContent = now.words;
    };
  });
}
const both = (id: string): string[] => [`${id}R`, `${id}L`];
const LINKS = ['frontUpperArm', 'frontLowerArm', 'frontPushrod', 'frontRocker', 'frontUpright', 'frontHub', 'trackRod'].flatMap(both);
const still = { R: 0, L: 0 };

/** Four seconds of both wheels rising together, four of the car rolling. */
export const rockerFig = (host: HTMLElement): IllustrationHandle =>
  suspensionFig(host, [...LINKS, 'frontHeave', 'frontRollBar', 'frontMounts'], [{ x: 1430 * S, y: 440 * S, z: 0 }, { x: 1, y: 0.62, z: 0.28 }, 640 * S], (t) => {
    const roll = Math.floor(t / 4) % 2 === 1;
    const up = 10 * (1 - Math.cos(Math.PI * t));
    const R = roll ? 14 * Math.sin((Math.PI * t) / 2) : up;
    return {
      car: { front: { R, L: roll ? -R : up }, rear: still, rack: 0 },
      words: roll ? T('накланяне: щангата се усуква', 'roll: the anti-roll bar is twisted') : T('двете колела нагоре: общият елемент се свива', 'both wheels up: the heave element is squeezed'),
    };
  });

/** The rack from side to side. */
export const steerFig = (host: HTMLElement): IllustrationHandle =>
  suspensionFig(host, [...LINKS, ...both('frontWheel'), 'steeringRack', 'steeringColumn'], [{ x: 1250 * S, y: 380 * S, z: 0 }, { x: 0.55, y: 1, z: 0.25 }, 1000 * S], (t) => {
    const rack = rackAt(t);
    const angle = (corner('front', 0, rack).steer * 180) / Math.PI;
    return { car: { front: still, rear: still, rack }, words: `${T('рейка', 'rack')} ${fmt(Math.abs(rack))} mm · ${T('колело', 'wheel')} ${fmt(Math.abs(angle), 1)}°` };
  });

/** The right front brake through a stop, with speed, deceleration and pressure. */
export const brakeFig = (host: HTMLElement): IllustrationHandle =>
  figure3d(host, (c) => {
    const motion = motions.find((m) => m.id === 'brake')!;
    const scene = MechanismScene.light(formulaCar, ['Disc', 'Caliper', 'Pads', 'BrakeHose', 'Upright', 'Hub', 'UpperArm', 'LowerArm'].map((n) => `front${n}R`));
    let now = 0;
    scene.playMotion({ ...motion, id: 'figure', pose: (_, rig, part) => motion.pose(now, rig, part) });
    scene.update(0);
    scene.addTo(c.scene);
    c.view({ x: 1450 * S, y: 372 * S, z: 660 * S }, { x: -0.6, y: 0.4, z: 1 }, 245 * S);
    const words = label(c.overlay, 14, 22, '', { size: 13, weight: 700, color: 'var(--nb-red)', anchor: 'start' });
    words.setAttribute('paint-order', 'stroke');
    words.setAttribute('stroke', '#fffdf6');
    words.setAttribute('stroke-width', '3.5');
    return (t) => {
      now = t % motion.duration!;
      scene.update(0);
      const v = STOP.from * speedAt(now);
      const k = pressAt(now);
      const b = braking(v);
      const speed = `v = ${fmt(Math.round(v / 10) * 10)} km/h`;
      words.textContent = k > 0.5 ? `${speed} · ${fmt(b.g, 1)} g · ${T('отпред', 'front')} ${fmt(Math.round(b.bar.front))} bar` : speed;
    };
  });

/** Words in the upper left corner of a figure. */
function corner3d(overlay: SVGSVGElement | SVGGElement): SVGTextElement {
  const words = label(overlay as never, 14, 22, '', { size: 13, weight: 700, color: 'var(--nb-red)', anchor: 'start' });
  words.setAttribute('paint-order', 'stroke');
  words.setAttribute('stroke', '#fffdf6');
  words.setAttribute('stroke-width', '3.5');
  return words;
}
/** The driver's place from the side through a stop: the force the belts carry. */
export const seatFig = (host: HTMLElement): IllustrationHandle =>
  figure3d(host, (c) => {
    const scene = MechanismScene.light(formulaCar, ['seat', 'harness', 'headrest', 'steeringWheel', 'steeringColumn', 'throttlePedal', 'brakePedal', 'masterCylinders', 'heelRest', 'extinguisher', 'cockpitFloor']);
    let k = 0;
    scene.playMotion({ id: 'figure', label: { bg: '', en: '' }, rigs: [], duration: 8, pose: (_, _rig, part) => poseBrakes(k, part) });
    scene.update(0);
    scene.addTo(c.scene);
    c.view({ x: 500 * S, y: 430 * S, z: 0 }, { x: 0.12, y: 0.42, z: 1 }, 830 * S);
    const words = corner3d(c.overlay);
    return (t) => {
      const now = t % 8;
      k = pressAt(now);
      scene.update(0);
      const v = STOP.from * speedAt(now);
      const speed = `v = ${fmt(Math.round(v / 10) * 10)} km/h`;
      words.textContent = k > 0.5 ? `${speed} · ${fmt(braking(v).g, 1)} g · ${T('колани', 'belts')} ${fmt(beltForce(v) / 1000, 1)} kN` : speed;
    };
  });
/** The steering wheel as the driver sees it, changing up. */
export const wheelFig = (host: HTMLElement): IllustrationHandle =>
  figure3d(host, (c) => {
    const motion = motions.find((m) => m.id === 'gears')!;
    const scene = MechanismScene.light(formulaCar, ['steeringWheel', 'steeringColumn']);
    let now = 0;
    scene.playMotion({ ...motion, id: 'figure', pose: (_, rig, part) => motion.pose(now, rig, part) });
    scene.update(0);
    scene.addTo(c.scene);
    c.view({ x: 440 * S, y: 612 * S, z: 0 }, { x: -1, y: 0.3, z: 0.35 }, 165 * S);
    const words = corner3d(c.overlay);
    return (t) => {
      now = (t % motion.duration) + 0.001;
      scene.update(0);
      const d = dashAt(now);
      words.textContent = `${T('предавка', 'gear')} ${d.gear} · ${fmt(Math.round(d.speed / 5) * 5)} km/h`;
    };
  });

/** Who slows the rear wheels at each speed: the electric machine below, the discs above it. */
export function shareFig(host: HTMLElement): IllustrationHandle {
  const root = makeRoot(host);
  const [x0, x1, y0, y1] = [52, 384, 246, 34];
  const [v0, v1, top] = [50, 300, 3000];
  const x = (v: number): number => x0 + ((v - v0) / (v1 - v0)) * (x1 - x0);
  const y = (m: number): number => y0 - (m / top) * (y0 - y1);
  const speeds = Array.from({ length: 101 }, (_, i) => v0 + (i / 100) * (v1 - v0));
  const curve = (f: (v: number) => number): string => speeds.map((v) => `${x(v).toFixed(1)} ${y(f(v)).toFixed(1)}`).join('L');
  const need = (v: number): number => braking(v).torque.rear;
  const machine = (v: number): number => braking(v).machine;
  const back = [...speeds].reverse().map((v) => `${x(v).toFixed(1)} ${y(machine(v)).toFixed(1)}`).join('L');
  svg('path', { d: `M${x0} ${y0}L${curve(machine)}L${x1} ${y0}Z`, fill: '#3c78c8', opacity: 0.28 }, root);
  svg('path', { d: `M${curve(need)}L${back}Z`, fill: '#d9662b', opacity: 0.26 }, root);
  for (const [f, stroke] of [[need, '#c4501c'], [machine, '#3c78c8']] as const) svg('path', { d: `M${curve(f)}`, fill: 'none', stroke, 'stroke-width': 2.4 }, root);
  svg('path', { d: `M${x0} ${y1 - 8}V${y0}H${x1 + 6}`, fill: 'none', stroke: 'var(--text)', 'stroke-width': 1.4 }, root);
  for (const v of [50, 100, 150, 200, 250, 300]) {
    svg('path', { d: `M${x(v)} ${y0}v4`, stroke: 'var(--text)' }, root);
    label(root, x(v), y0 + 17, `${v}`, { size: 12 });
  }
  for (const m of [1000, 2000, 3000]) {
    svg('path', { d: `M${x0} ${y(m)}h-4`, stroke: 'var(--text)' }, root);
    label(root, x0 - 7, y(m) + 4, fmt(m), { size: 12, anchor: 'end' });
  }
  label(root, x1, y0 + 34, T('скорост, km/h', 'speed, km/h'), { size: 12, anchor: 'end' });
  label(root, x0 - 40, y1 - 16, T('момент, N·m', 'torque, N·m'), { size: 12, anchor: 'start' });
  label(root, x(232), y(1230), T('дискове', 'discs'), { size: 14, weight: 700, color: '#a8400f' });
  label(root, x(150), y(500), T('електрическа машина', 'electric machine'), { size: 14, weight: 700, color: '#285fa8' });
  const bar = svg('path', { stroke: 'var(--nb-red)', 'stroke-width': 1.6, 'stroke-dasharray': '4 3' }, root);
  const words = label(root, x0 + 12, y1 - 1, '', { size: 13, weight: 700, color: 'var(--nb-red)', anchor: 'start' });
  return animated(root, (t) => {
    // Down from the highest speed, a short rest, again.
    const k = Math.min(1, (t % 7) / 5.5);
    const v = v1 - (v1 - v0 - 20) * k;
    const b = braking(v);
    bar.setAttribute('d', `M${x(v).toFixed(1)} ${y0}V${y(b.torque.rear).toFixed(1)}`);
    words.textContent = `${fmt(Math.round(v / 10) * 10)} km/h: ${T('машината дава', 'the machine gives')} ${fmt(Math.round((100 * b.machine) / b.torque.rear))}%`;
  });
}
