/** The turning bodies of the supercharger and how they are linked. */
import type { Mechanism } from '../../core/types';
import { GEAR, X_DRIVE } from './params';

export const kinematics: Mechanism['kinematics'] = {
  input: 'drive',
  output: 'driven',
  bodies: [
    { id: 'drive', label: { bg: 'Водещ ротор', en: 'Drive rotor' }, origin: [X_DRIVE, 0, 0], axis: [0, 0, -1], arrow: { z: -315, radius: 40 } },
    { id: 'driven', label: { bg: 'Водим ротор', en: 'Driven rotor' }, origin: [-X_DRIVE, 0, 0], axis: [0, 0, -1] },
  ],
  links: [{ kind: 'external-gear', from: 'drive', to: 'driven', zFrom: GEAR.z, zTo: GEAR.z }],
};
