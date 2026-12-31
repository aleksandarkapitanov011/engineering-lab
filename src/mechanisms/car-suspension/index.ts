/** Suspension of a car's front wheel: double wishbones, coil-over, disc brake, steering. Data module only. */
import type { LText, Mechanism } from '../../core/types';
import { loadSuspension } from './glb';
import { motions } from './motion';
import { POINTS } from './params';
import { makeParts } from './parts';

const L = (bg: string, en: string): LText => ({ bg, en });
export const carSuspension: Mechanism = {
  kind: 'mechanism',
  id: 'car-suspension',
  category: 'car-parts',
  title: L('Предно окачване', 'Front suspension'),
  subtitle: L('Два носача, шенкел, амортисьор с пружина, спирачка и кормилна щанга', 'Two arms, knuckle, coil-over, brake and track rod'),
  thumbnail: '',
  parts: makeParts(),
  preload: loadSuspension,
  kinematics: { input: 'wheel', output: 'wheel', bodies: [{ id: 'wheel', label: L('Колело', 'Wheel'), origin: [0, 0, 0], axis: [1, 0, 0] }], links: [] },
  motions,
  readouts: [],
  assembly: { steps: [], parTimeSec: 600 },
  drawings: [],
  theory: [],
  quiz: [],
  camera: { target: [-230, 170, -20], views: { iso: [1, 0.32, 0.95], front: [0, 0.02, 1], top: [0, 1, 0.001], side: [1, 0.02, 0] } },
  section: { normal: [0, 0, -1], constant: 0 },
  // (the slider shows the speed of the car on the road)
  maxInputRpm: 950,
  inputDisplay: { label: L('Скорост на колата', 'Speed of the car'), unit: L('km/h', 'km/h'), value: (rpm) => rpm * 60 * 2 * Math.PI * POINTS.tyreR * 1e-6 },
};
