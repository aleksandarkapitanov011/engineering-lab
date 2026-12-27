/** Animated figures of the formula car's notebook, on the real model. */
import * as THREE from 'three';
import type { IllustrationHandle } from '../../core/types';
import { fmt, lt } from '../../i18n';
import { MechanismScene } from '../../three/mechanismScene';
import { label } from '../../ui/illus';
import { figure3d, overlayArrow } from '../../ui/illus3d';
import { formulaCar } from './index';
import { S } from './params';
import { WEIGHT, downforce, sideways } from './physics';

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
