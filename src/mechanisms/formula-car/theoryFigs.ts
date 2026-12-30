/** Animated figures of the formula car's notebook, on the real model. */
import * as THREE from 'three';
import type { IllustrationHandle } from '../../core/types';
import { fmt, lt } from '../../i18n';
import { MechanismScene } from '../../three/mechanismScene';
import { label } from '../../ui/illus';
import { figure3d, overlayArrow } from '../../ui/illus3d';
import { formulaCar } from './index';
import { motions, rackAt } from './motion';
import { S } from './params';
import { WEIGHT, downforce, sideways } from './physics';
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
