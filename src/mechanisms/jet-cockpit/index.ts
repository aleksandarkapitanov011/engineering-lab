/**
 * The fighter jet's cockpit shown on its own (docs/fighter-jet.md). Like the engine it is not in the catalogue: a button
 * of the jet's Model tab opens it (`Mechanism.closer`), and its pack is loaded only then.
 */
import type { Mechanism } from '../../core/types';
import { packed } from '../../three/partsPack';
import { cabin } from './glb';
import { motions } from './motion';
import { S, scene } from './params';
import { CANOPY, SEAT, makeParts } from './parts';

const L = (bg: string, en: string) => ({ bg, en });

export const jetCockpit: Mechanism = {
  kind: 'mechanism',
  id: 'jet-cockpit',
  category: 'vehicles',
  title: L('Кабина на изтребителя', 'The jet’s cockpit'),
  subtitle: L('Табло, кресло, управление и стъкла', 'Panel, seat, controls and glass'),
  thumbnail: `<svg viewBox="0 0 120 80" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 50 C22 22 58 14 82 26 L112 50 V66 H8 Z M82 26 L78 50 M8 50 H112 M30 50 L36 30 H46 L50 58 H64"/></svg>`,
  parts: makeParts(),
  preload: packed(() => jetCockpit, `${import.meta.env.BASE_URL}models/jet-cockpit.pack?v=${__MODELS_VERSION__}`, cabin.load),
  loadingTips: [
    L('Най-важните бутони са на двата лоста, за да управлява пилотът, без да пуска ръцете си.', 'The most important buttons are on the stick and the throttle, so that the pilot never has to let go.'),
    L('Въздухът в кабината се поддържа по-гъст от въздуха навън, но не колкото на земята.', 'The air in the cockpit is kept thicker than that outside, but not as thick as on the ground.'),
    L('Креслото спасява пилота дори от спрял на пистата самолет.', 'The seat saves the pilot even from a jet standing on the runway.'),
  ],
  // Nothing turns here: with no speed to set, the Model tab leaves the slider out.
  kinematics: { input: 'cockpit', output: 'cockpit', bodies: [{ id: 'cockpit', label: L('Кабина', 'Cockpit'), axis: [1, 0, 0], origin: [0, 0, 0] }], links: [] },
  maxInputRpm: 0,
  motions,
  readouts: [],
  assembly: { steps: [], parTimeSec: 60 },
  drawings: [],
  theory: [],
  quiz: [],
  camera: {
    target: scene([8300, 2430, 0]),
    views: { iso: [-0.7, 0.95, 0.62], front: [1, 0.15, 0.0001], top: [0, 1, 0.001], side: [0, 0.05, 1] },
  },
  // The middle plane: a section takes away the right half, nearer the camera.
  section: { normal: [0, 0, -1], constant: 0.02 * S },
  toggles: [
    { id: 'skin', label: L('Обшивка', 'Skin'), parts: ['skin'] },
    { id: 'canopy', label: L('Стъкла', 'Canopy'), parts: CANOPY },
    { id: 'seat', label: L('Кресло и ремъци', 'Seat'), parts: SEAT },
  ],
};
