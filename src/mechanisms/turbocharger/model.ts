/**
 * The turning parts and how the picture follows the numbers. The shaft makes over 100 000 turns a minute: even slowed
 * down as every model is, its blades would only flicker on a screen. So the slider sets the true speed of a body
 * without parts ("shaft"), and the parts belong to a second one that turns SLOWER times slower.
 */
import type { Mechanism } from '../../core/types';
import { SLOWER } from './params';

export const kinematics: Mechanism['kinematics'] = {
  input: 'shaft',
  output: 'rotor',
  bodies: [
    { id: 'shaft', label: { bg: 'Вал (истински обороти)', en: 'Shaft (true speed)' }, origin: [0, 0, 0], axis: [0, 0, -1] },
    { id: 'rotor', label: { bg: 'Вал с двете колела', en: 'Shaft with both wheels' }, origin: [0, 0, 0], axis: [0, 0, -1], arrow: { z: -84, radius: 24 } },
  ],
  links: [{ kind: 'internal-gear', from: 'shaft', to: 'rotor', zFrom: 1, zTo: SLOWER }],
};
