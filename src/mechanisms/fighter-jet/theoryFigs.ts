/** Animated figures of the fighter jet's notebook, on the real model with the landing gear left out. */
import * as THREE from 'three';
import type { IllustrationHandle } from '../../core/types';
import { fmt, lt } from '../../i18n';
import { MechanismScene } from '../../three/mechanismScene';
import { label } from '../../ui/illus';
import { figure3d, overlayArrow } from '../../ui/illus3d';
import { fighterJet } from './index';
import { S } from './params';
import { WEIGHT, level } from './physics';

const T = (bg: string, en: string): string => lt({ bg, en });
const GEAR = /^(nose(Leg|Wheels|Doors|Bay)|main(Leg|Door)|wheel|bay|lights)/;
const COLOURS = { lift: '#2f7d4f', weight: '#8a5a2b', thrust: '#d4500c', drag: '#3c78c8' };

/** Level flight from 300 to 900 km/h and back: the nose goes down as the speed grows, lift and weight stay equal. */
export function forcesFig(host: HTMLElement): IllustrationHandle {
  return figure3d(host, (c) => {
    const scene = MechanismScene.light(fighterJet, fighterJet.parts.map((p) => p.id).filter((id) => !GEAR.test(id)));
    scene.update(0);
    // The jet turns about its centre of gravity.
    const cg = new THREE.Vector3(3400 * S, 1900 * S, 0);
    const jet = new THREE.Group();
    const inner = new THREE.Group();
    scene.addTo(c.scene);
    jet.position.copy(cg);
    inner.position.copy(cg).negate();
    inner.add(scene.root);
    jet.add(inner);
    c.scene.add(jet);
    c.view({ x: 5150 * S, y: 1900 * S, z: 0 }, { x: 0.2, y: 0.12, z: 1 }, 168);

    const arrows = Object.fromEntries(Object.entries(COLOURS).map(([k, color]) => [k, overlayArrow(c.overlay, color, `jet-${k}`)]));
    const word = (color: string, anchor: string): SVGTextElement => {
      const el = label(c.overlay, 0, 0, '', { size: 13, weight: 700, color, anchor });
      el.setAttribute('paint-order', 'stroke');
      el.setAttribute('stroke', '#fffdf6');
      el.setAttribute('stroke-width', '3.5');
      return el;
    };
    const words = { lift: word(COLOURS.lift, 'start'), weight: word(COLOURS.weight, 'start'), thrust: word(COLOURS.thrust, 'end'), drag: word(COLOURS.drag, 'start') };
    const speed = word('var(--nb-red)', 'start');
    speed.setAttribute('x', '10');
    speed.setAttribute('y', '22');
    const put = (el: SVGTextElement, x: number, y: number, t: string): void => {
      el.setAttribute('x', x.toFixed(1));
      el.setAttribute('y', y.toFixed(1));
      el.textContent = t;
    };
    const kN = (n: number): string => `${fmt(n / 1000)} kN`;
    return (t) => {
      const v = 600 - 300 * Math.cos((2 * Math.PI * t) / 14);
      const f = level(v);
      // Slender wing with leading-edge extensions: about 0.055 of c_L per degree.
      const angle = f.cl / 0.055;
      jet.rotation.z = THREE.MathUtils.degToRad(angle);
      jet.updateMatrixWorld(true);
      const [x, y] = c.project(cg);
      const up = 92;
      // Ahead of the nose and behind the tail, equally long: the thrust is as large as the drag.
      const along = (f.drag / WEIGHT) * 260;
      arrows.lift([x, y - 14], [x, y - 14 - up]);
      arrows.weight([x, y + 14], [x, y + 14 + up]);
      arrows.thrust([330, y], [330 + along, y]);
      arrows.drag([70, y], [70 - along, y]);
      put(words.lift, x + 8, y - up - 4, `${T('подемна сила', 'lift')} ${kN(WEIGHT)}`);
      put(words.weight, x + 8, y + up + 16, `${T('тежест', 'weight')} ${kN(WEIGHT)}`);
      put(words.thrust, 394, y + 22, `${T('тяга', 'thrust')} ${kN(f.drag)}`);
      put(words.drag, 6, y + 22, `${T('съпротивление', 'drag')} ${kN(f.drag)}`);
      speed.textContent = `v = ${fmt(Math.round(v / 10) * 10)} km/h   c_L = ${fmt(f.cl, 2)}   α ≈ ${fmt(angle)}°`;
    };
  });
}
