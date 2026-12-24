/** Fighter jet: a twin-engine jet shown with a detailed model (glb.ts). It rolls on its wheels; see docs/fighter-jet.md. */
import * as THREE from 'three';
import type { Mechanism } from '../../core/types';
import { fmt } from '../../i18n';
import type { MaterialKit } from '../../three/materials';
import { packed } from '../../three/partsPack';
import { assembly } from './assembly';
import { drawings } from './drawing';
import { CREDIT, FACTORY_GREY, PAINT, loadJet } from './glb';
import { ENGINE_Z, MAIN_AXLE, NOSE_AXLE, N_WHEEL, R_MAIN, R_NOSE, S, kmh } from './params';
import { GEAR_DOORS, SKIN, makeParts } from './parts';
import { quiz } from './quiz';
import { theory } from './theory';

const L = (bg: string, en: string) => ({ bg, en });

const thumbnail = `<svg viewBox="0 0 120 80" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
  <path d="M8 48 L36 40 C44 32 54 32 60 37 L92 38 L104 14 H112 L108 38 L114 44 L96 50 H48 L30 50 Z M56 44 L84 58 H94 L86 44"/>
  <circle cx="46" cy="63" r="4"/><circle cx="78" cy="65" r="5"/><path d="M46 50 V59 M78 56 V60"/>
</svg>`;

/** Still picture of the jet (catalogue card, notebook cover): every part where it stands, each wheel on its axle. */
const picture = {
  dir: [1.05, 0.42, 1.0] as [number, number, number],
  load: loadJet,
  build: (k: MaterialKit): THREE.Object3D => {
    const g = new THREE.Group();
    const bodies = new Map(fighterJet.kinematics.bodies.map((b) => [b.id, b]));
    for (const def of fighterJet.parts) {
      const part = def.build({ materials: k });
      const body = def.body ? bodies.get(def.body) : undefined;
      if (body) {
        const axle = new THREE.Group();
        axle.position.set(...body.origin);
        axle.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...body.axis));
        g.add(axle.add(part));
      } else g.add(part);
    }
    return g;
  },
};

const speed = (rpm: number): string => `${fmt(kmh(rpm))} km/h`;

export const fighterJet: Mechanism = {
  kind: 'mechanism',
  id: 'fighter-jet',
  category: 'vehicles',
  title: L('Изтребител', 'Fighter jet'),
  subtitle: L('Двумоторен изтребител: крила, кормила, кабина и колесник', 'Twin-engine jet: wings, control surfaces, cockpit and landing gear'),
  thumbnail,
  parts: makeParts(),
  // The jet comes finished (scripts/bake-model.mjs); loadJet is only for building it again.
  preload: packed(() => fighterJet, `${import.meta.env.BASE_URL}models/fighter-jet.pack?v=${__MODELS_VERSION__}`, loadJet),
  loadingTips: [
    L('Тялото и корените на крилата са една обща форма, която сама дава част от подемната сила.', 'The body and the wing roots are one blended shape that gives part of the lift by itself.'),
    L('Стабилизаторите се въртят цели – няма отделно кормило за височина.', 'The stabilisers turn as a whole – there is no separate elevator.'),
    L('Киловете са два, за да работят и когато носът е високо вдигнат.', 'There are two fins so that they work with the nose raised high, too.'),
    L('При кацане гумите се завъртат от 0 до скоростта на самолета за част от секундата.', 'At touch-down the tyres spin up from 0 to the jet’s speed in a fraction of a second.'),
  ],
  preview: picture,
  cover: picture,
  credit: {
    text: L(`3D модел от ${CREDIT.author}, ${CREDIT.license}, с промени`, `3D model by ${CREDIT.author}, ${CREDIT.license}, modified`),
    href: CREDIT.source,
  },
  kinematics: {
    input: 'wheelR',
    output: 'wheelL',
    // The axes point to the left (−z): turning forwards is then positive.
    bodies: [
      { id: 'wheelR', label: L('Дясно основно колело', 'Right main wheel'), origin: [MAIN_AXLE.x * S, MAIN_AXLE.y * S, MAIN_AXLE.z * S], axis: [0, 0, -1] },
      { id: 'wheelL', label: L('Ляво основно колело', 'Left main wheel'), origin: [MAIN_AXLE.x * S, MAIN_AXLE.y * S, -MAIN_AXLE.z * S], axis: [0, 0, -1] },
      { id: 'noseWheels', label: L('Предни колела', 'Nose wheels'), origin: [NOSE_AXLE.x * S, NOSE_AXLE.y * S, 0], axis: [0, 0, -1] },
    ],
    // All roll on the same ground: the speeds are inversely proportional to the radii.
    links: [
      { kind: 'coupling', from: 'wheelR', to: 'wheelL' },
      { kind: 'internal-gear', from: 'wheelR', to: 'noseWheels', zFrom: R_MAIN, zTo: R_NOSE },
    ],
  },
  readouts: [
    { label: L('Скорост', 'Speed'), value: (s) => speed(s.get('wheelR') ?? 0) },
    { label: L('Основни колела', 'Main wheels'), value: (s) => `${fmt(s.get('wheelR') ?? 0)} min⁻¹` },
    { label: L('Предни колела', 'Nose wheels'), value: (s) => `${fmt(s.get('noseWheels') ?? 0)} min⁻¹` },
  ],
  assembly,
  drawings,
  theory,
  quiz,
  camera: {
    target: [5100 * S, 2100 * S, 0],
    views: { iso: [1.05, 0.42, 1.0], front: [1, 0.08, 0.0001], top: [0, 1, 0.001], side: [0, 0.05, 1] },
  },
  // Cut along the right-hand engine: what lies nearer the camera (right, +z) is taken away.
  section: { normal: [0, 0, -1], constant: ENGINE_Z * S },
  maxInputRpm: N_WHEEL,
  // The slider sets the wheels' speed; the pilot reads the speed on the runway.
  inputDisplay: { label: L('Скорост', 'Speed'), unit: L('km/h', 'km/h'), value: kmh },
  paint: {
    materials: PAINT,
    colors: [
      { name: L('Сив камуфлаж', 'Grey camouflage'), hex: FACTORY_GREY },
      { name: L('Бял', 'White'), hex: '#c4c8cc' },
      { name: L('Графит', 'Graphite'), hex: '#383c42' },
      { name: L('Черен', 'Black'), hex: '#1b1d21' },
      { name: L('Син', 'Blue'), hex: '#2f5fae' },
      { name: L('Морско син', 'Navy'), hex: '#1d3763' },
      { name: L('Зелен', 'Green'), hex: '#4c6343' },
      { name: L('Пясъчен', 'Sand'), hex: '#9c8660' },
      { name: L('Червен', 'Red'), hex: '#b3201c' },
      { name: L('Жълт', 'Yellow'), hex: '#e6b000' },
    ],
  },
  toggles: [
    { id: 'skin', label: L('Обшивка', 'Skin'), parts: SKIN },
    { id: 'gearDoors', label: L('Врати', 'Doors'), parts: GEAR_DOORS },
  ],
};
