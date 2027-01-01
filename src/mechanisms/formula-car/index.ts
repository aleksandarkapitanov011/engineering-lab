/** Formula car: a single-seater racing car. The bodywork is a detailed model (glb.ts), the wheels are built here (wheels.ts); see docs/formula-car.md. */
import * as THREE from 'three';
import type { Mechanism } from '../../core/types';
import { fmt } from '../../i18n';
import type { MaterialKit } from '../../three/materials';
import { packed } from '../../three/partsPack';
import { formulaEngine } from '../formula-engine';
import { assembly } from './assembly';
import { drawings } from './drawing';
import { loadBay } from './engineBay';
import { CREDIT, FACTORY_BLUE, PAINT, loadCar } from './glb';
import { motions } from './motion';
import { AXLES, R_TYRE, S, type Axle, type Side } from './params';
import { SKIN, WHEEL_PARTS, WINGS, makeParts } from './parts';
import { TOP_SPEED, downforce, kmh, wheelRpm } from './physics';
import { quiz } from './quiz';
import { SHAFT } from './suspensionParts';
import { theory } from './theory';

const L = (bg: string, en: string) => ({ bg, en });

const thumbnail = `<svg viewBox="0 0 120 80" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
  <circle cx="26" cy="54" r="12"/><circle cx="90" cy="54" r="12"/>
  <path d="M10 28 H24 V34 H10 Z M17 34 V46 M38 58 H78 M40 46 C42 34 50 30 58 30 L62 40 H76 L112 56 V60 H102 M62 40 C64 32 72 32 76 40 M24 40 L50 31"/>
</svg>`;

/** Both files the car is built from. */
const load = async (onProgress?: (loaded: number, total: number) => void): Promise<void> => {
  await Promise.all([loadCar(onProgress), loadBay()]);
};

/** Still picture of the car (catalogue card, notebook cover): every part where it stands, the wheels on their axles. */
const picture = {
  dir: [1.0, 0.42, 0.95] as [number, number, number],
  load,
  build: (k: MaterialKit): THREE.Object3D => {
    const g = new THREE.Group();
    const bodies = new Map(formulaCar.kinematics.bodies.map((b) => [b.id, b]));
    for (const def of formulaCar.parts) {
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

/** A wheel; its axis points to the left (−z), so that turning forwards is positive. */
const body = (axle: Axle, side: Side, bg: string, en: string): Mechanism['kinematics']['bodies'][number] => ({
  id: `${axle}Wheel${side}`,
  label: L(bg, en),
  origin: [AXLES[axle].x * S, R_TYRE * S, (side === 'R' ? 1 : -1) * AXLES[axle].z * S],
  axis: [0, 0, -1],
});
/** A drive shaft, between its two joints; its axis points to the left too. */
const shaft = (side: Side): Mechanism['kinematics']['bodies'][number] => {
  const [i, o] = SHAFT.map((p) => new THREE.Vector3(...p));
  const s = side === 'R' ? 1 : -1;
  const d = i.clone().sub(o).normalize();
  return {
    id: `driveShaft${side}`,
    label: side === 'R' ? L('Дясна полуоска', 'Right drive shaft') : L('Лява полуоска', 'Left drive shaft'),
    origin: [((i.x + o.x) / 2) * S, ((i.y + o.y) / 2) * S, ((s * (i.z + o.z)) / 2) * S],
    axis: [s * d.x, s * d.y, d.z],
  };
};
const wheelSpeed = (s: Map<string, number>): number => s.get('rearWheelR') ?? 0;

export const formulaCar: Mechanism = {
  kind: 'mechanism',
  id: 'formula-car',
  category: 'vehicles',
  title: L('Болид', 'Formula car'),
  subtitle: L('Едноместна състезателна кола: крила, дъно, носещо тяло и колела', 'Single-seater racing car: wings, floor, survival cell and wheels'),
  thumbnail,
  parts: makeParts(),
  // The car comes finished (scripts/bake-model.mjs); the two 3D files are only for building it again.
  preload: packed(() => formulaCar, `${import.meta.env.BASE_URL}models/formula-car.pack?v=${__MODELS_VERSION__}`, load),
  loadingTips: [
    L('При около 220 km/h въздухът притиска болида толкова, колкото собственото му тегло.', 'At about 220 km/h the air presses the car down as hard as its own weight.'),
    L('Най-ниската част на болида е дървена дъска: по нея личи дали колата е карана твърде ниско.', 'The lowest part of the car is a wooden plank: it shows whether the car ran too low.'),
    L('Гумите за сухо време нямат шарки: колкото по-голяма площ допира пътя, толкова по-добре.', 'Tyres for dry weather have no pattern: the more of them touches the road, the better.'),
    L('Всяко колело се държи с една-единствена гайка.', 'Each wheel is held by one single nut.'),
    L('Болидът има само два педала: съединителят е перо зад волана.', 'The car has only two pedals: the clutch is a paddle behind the steering wheel.'),
  ],
  preview: picture,
  cover: picture,
  credit: {
    text: L(`3D модел на корпуса от ${CREDIT.author}, ${CREDIT.license}, с промени`, `3D model of the bodywork by ${CREDIT.author}, ${CREDIT.license}, modified`),
    href: CREDIT.source,
  },
  kinematics: {
    input: 'rearWheelR',
    output: 'frontWheelR',
    bodies: [
      body('rear', 'R', 'Дясно задно колело', 'Right rear wheel'),
      body('rear', 'L', 'Ляво задно колело', 'Left rear wheel'),
      body('front', 'R', 'Дясно предно колело', 'Right front wheel'),
      body('front', 'L', 'Ляво предно колело', 'Left front wheel'),
      shaft('R'),
      shaft('L'),
    ],
    // All roll on the same road and are equally large.
    links: [
      { kind: 'coupling', from: 'rearWheelR', to: 'rearWheelL' },
      { kind: 'coupling', from: 'rearWheelR', to: 'frontWheelR' },
      { kind: 'coupling', from: 'frontWheelR', to: 'frontWheelL' },
      { kind: 'coupling', from: 'rearWheelR', to: 'driveShaftR' },
      { kind: 'coupling', from: 'rearWheelL', to: 'driveShaftL' },
    ],
  },
  readouts: [
    { label: L('Скорост', 'Speed'), value: (s) => `${fmt(kmh(wheelSpeed(s)))} km/h` },
    { label: L('Колела', 'Wheels'), value: (s) => `${fmt(wheelSpeed(s))} min⁻¹` },
    { label: L('Притискаща сила', 'Downforce'), value: (s) => `${fmt(downforce(kmh(wheelSpeed(s))) / 1000, 1)} kN` },
  ],
  motions,
  assembly,
  drawings,
  theory,
  quiz,
  camera: {
    target: [0, 420 * S, 0],
    views: { iso: [1.0, 0.42, 0.95], front: [1, 0.08, 0.0001], top: [0, 1, 0.001], side: [0, 0.05, 1] },
  },
  // Cut along the middle: what lies nearer the camera (right, +z) is taken away.
  section: { normal: [0, 0, -1], constant: 0 },
  maxInputRpm: Math.round(wheelRpm(TOP_SPEED)),
  // The slider turns the wheels; the driver reads the speed on the road.
  inputDisplay: { label: L('Скорост', 'Speed'), unit: L('km/h', 'km/h'), value: kmh },
  paint: {
    materials: PAINT,
    colors: [
      { name: L('Син', 'Blue'), hex: FACTORY_BLUE },
      { name: L('Червен', 'Red'), hex: '#a81614' },
      { name: L('Бял', 'White'), hex: '#e4e6e8' },
      { name: L('Сребрист', 'Silver'), hex: '#a9aeb5' },
      { name: L('Графит', 'Graphite'), hex: '#383c42' },
      { name: L('Черен', 'Black'), hex: '#141518' },
      { name: L('Зелен', 'Green'), hex: '#145c3c' },
      { name: L('Жълт', 'Yellow'), hex: '#e6b000' },
      { name: L('Оранжев', 'Orange'), hex: '#d4500c' },
      { name: L('Лилав', 'Purple'), hex: '#4f1a5e' },
    ],
  },
  closer: [
    {
      mechanism: formulaEngine,
      label: L('Двигател', 'Engine'),
      back: L('Болид', 'Car'),
      startRpm: 4200,
      // Two cylinders in a V over the crankshaft.
      icon: `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10 16 3.5 9.5 8 5l4 4 4-4 4.5 4.5L14 16"/><circle cx="12" cy="17.5" r="3.2"/><path d="M6 7l4.2 4.2M18 7l-4.2 4.2"/></svg>`,
      backIcon: `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="5.5" cy="16" r="2.7"/><circle cx="17.5" cy="16" r="2.7"/><path d="M2 8v4h3l5-3.5h2.5l1.5 3h3l5 3V17h-1.8M8.2 16.5h6.6"/></svg>`,
    },
  ],
  toggles: [
    { id: 'skin', label: L('Обшивка', 'Bodywork'), parts: SKIN },
    { id: 'wings', label: L('Крила', 'Wings'), parts: WINGS },
    { id: 'wheels', label: L('Колела', 'Wheels'), parts: WHEEL_PARTS },
  ],
};
