/** Fighter jet: a twin-engine jet shown with a detailed model (glb.ts) and engines built here (engine.ts); see docs/fighter-jet.md. */
import * as THREE from 'three';
import type { Mechanism } from '../../core/types';
import { fmt, lt } from '../../i18n';
import type { MaterialKit } from '../../three/materials';
import { packed } from '../../three/partsPack';
import { jetCockpit } from '../jet-cockpit';
import { jetEngine } from '../jet-engine';
import { assembly } from './assembly';
import { drawings } from './drawing';
import { CREDIT, FACTORY_GREY, PAINT, loadJet } from './glb';
import { N2_MAX, engineAt, type Cycle } from './cycle';
import { ELECTRICS } from './electrics';
import { BODIES, SPOOLS, TEETH, engineFrame } from './engine';
import { createForces } from './forces';
import { createStress } from './stress';
import { motions } from './motion';
import { S } from './params';
import { CANOPY, ENGINE_COVERS, GEAR_DOORS, SKIN, makeParts } from './parts';
import { quiz } from './quiz';
import { AIR_PARTS, FUEL_PARTS, HYDRAULIC_PARTS } from './systems';
import { theory } from './theory';

const L = (bg: string, en: string) => ({ bg, en });

const thumbnail = `<svg viewBox="0 0 120 80" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
  <path d="M8 48 L36 40 C44 32 54 32 60 37 L92 38 L104 14 H112 L108 38 L114 44 L96 50 H48 L30 50 Z M56 44 L84 58 H94 L86 44"/>
  <circle cx="46" cy="63" r="4"/><circle cx="78" cy="65" r="5"/><path d="M46 50 V59 M78 56 V60"/>
</svg>`;

/** The jet from above: the way back from its engine or its cockpit. */
const AIRCRAFT = `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.5 13.6 9 21 15v2l-6.5-1.5.5 3.5 2 1.5h-4L12 19l-1 1.5H7L9 19l.5-3.5L3 17v-2l7.4-6Z"/></svg>`;

/** Still picture of the jet (catalogue card, notebook cover): every part where it stands, what turns on its axis. */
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

/** The plane through the right engine's axis: a section takes away what lies nearer the camera (right, +z). */
const section = (() => {
  const f = engineFrame('R');
  const normal = new THREE.Vector3().setFromMatrixColumn(f, 0);
  return { normal: [normal.x, normal.y, normal.z] as [number, number, number], constant: -normal.dot(new THREE.Vector3().setFromMatrixPosition(f)) * S };
})();

/** (Signed: the readout may be asked with the spools turning the other way.) */
const spool = (s: Map<string, number>): number => Math.abs(s.get('highR') ?? 0);
/** A figure of the gas cycle at the engine's speed; below idle, where only the starter turns it, `still`. */
const cycle = (s: Map<string, number>, show: (c: Cycle) => string, still = '–'): string => {
  const c = engineAt(spool(s));
  return c ? show(c) : still;
};

const parts = makeParts();

export const fighterJet: Mechanism = {
  kind: 'mechanism',
  id: 'fighter-jet',
  category: 'vehicles',
  title: L('Изтребител', 'Fighter jet'),
  subtitle: L('Двумоторен изтребител: двигатели, крила, кормила, кабина и колесник', 'Twin-engine jet: engines, wings, control surfaces, cockpit and landing gear'),
  thumbnail,
  parts,
  // The jet comes finished (scripts/bake-model.mjs); loadJet is only for building it again.
  preload: packed(() => fighterJet, `${import.meta.env.BASE_URL}models/fighter-jet.pack?v=${__MODELS_VERSION__}`, loadJet),
  loadingTips: [
    L('Тялото и корените на крилата са една обща форма, която сама дава част от подемната сила.', 'The body and the wing roots are one blended shape that gives part of the lift by itself.'),
    L('Стабилизаторите се въртят цели – няма отделно кормило за височина.', 'The stabilisers turn as a whole – there is no separate elevator.'),
    L('Киловете са два, за да работят и когато носът е високо вдигнат.', 'There are two fins so that they work with the nose raised high, too.'),
    L('Газът пред турбината е около 1400 °C – над точката на топене на лопатките, затова те се охлаждат отвътре.', 'The gas before the turbine is at about 1400 °C – above the melting point of the blades, so they are cooled from inside.'),
    L('При кацане гумите се завъртат от 0 до скоростта на самолета за част от секундата.', 'At touch-down the tyres spin up from 0 to the jet’s speed in a fraction of a second.'),
  ],
  preview: picture,
  cover: picture,
  credit: {
    text: L(`3D модел от ${CREDIT.author}, ${CREDIT.license}, с промени`, `3D model by ${CREDIT.author}, ${CREDIT.license}, modified`),
    href: CREDIT.source,
  },
  kinematics: {
    input: 'highR',
    output: 'highR',
    bodies: BODIES,
    // The two spools of an engine are not joined: the gas holds them at speeds that go together. The ratio is the one at
    // full thrust; at part thrust the low-pressure spool falls further behind, and the readout gives its true speed.
    links: [
      { kind: 'internal-gear', from: 'highR', to: 'lowR', ...SPOOLS },
      { kind: 'coupling', from: 'lowR', to: 'lowL' },
      { kind: 'internal-gear', from: 'highR', to: 'towerR', zFrom: TEETH.spool, zTo: TEETH.tower },
      { kind: 'external-gear', from: 'towerR', to: 'driveR', zFrom: TEETH.top, zTo: TEETH.drive },
      { kind: 'external-gear', from: 'driveR', to: 'generatorR', zFrom: TEETH.main, zTo: TEETH.generator },
      { kind: 'external-gear', from: 'driveR', to: 'pumpR', zFrom: TEETH.main, zTo: TEETH.pump },
    ],
  },
  motions,
  readouts: [
    { label: L('Ротор с ниско налягане', 'Low-pressure spool'), value: (s) => cycle(s, (c) => `${fmt(Math.round(c.n1 / 10) * 10)} min⁻¹`) },
    { label: L('Тяга на един двигател', 'Thrust of one engine'), value: (s) => cycle(s, (c) => `${fmt(c.thrust / 1000, 1)} kN`, spool(s) > 0 ? lt(L('запуск', 'starting')) : '0 kN') },
    { label: L('Газ пред турбината', 'Gas before the turbine'), value: (s) => cycle(s, (c) => `${fmt(Math.round((c.st['4'].t - 273) / 5) * 5)} °C`) },
  ],
  forces: createForces(parts.map((p) => p.id)),
  stress: createStress(),
  assembly,
  drawings,
  theory,
  quiz,
  camera: {
    target: [5100 * S, 2100 * S, 0],
    views: { iso: [1.05, 0.42, 1.0], front: [1, 0.08, 0.0001], top: [0, 1, 0.001], side: [0, 0.05, 1] },
  },
  section,
  maxInputRpm: N2_MAX,
  inputDisplay: { label: L('Ротор с високо налягане', 'High-pressure spool'), unit: L('min⁻¹', 'min⁻¹'), value: (rpm) => rpm },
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
  closer: [
    {
      mechanism: jetEngine,
      label: L('Двигател', 'Engine'),
      back: L('Самолет', 'Aircraft'),
      startRpm: 14000,
      // A fan seen from the front.
      icon: `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.2"/><path d="M12 9.8C11 7 12 5 14.5 3.6M13.9 10.9c2-2.2 4.2-2.3 6.6-1M14 13.1c3 .3 4.2 2.1 4.5 4.8M12 14.2c1 2.8 0 4.8-2.5 6.2M10.1 13.1c-2 2.2-4.2 2.3-6.6 1M10 10.9C7 10.6 5.8 8.8 5.5 6.1"/></svg>`,
      backIcon: AIRCRAFT,
    },
    {
      mechanism: jetCockpit,
      label: L('Кабина', 'Cockpit'),
      back: L('Самолет', 'Aircraft'),
      // The glass over the pilot, seen from the side.
      icon: `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 15C5 8.5 9 6 13 6s6.5 3.5 8.5 9ZM2.5 15v3.5h19V15M14.5 6.2 13 15M7 15l1-3.5h2l.8 3.5"/></svg>`,
      backIcon: AIRCRAFT,
    },
  ],
  toggles: [
    { id: 'skin', label: L('Обшивка', 'Skin'), parts: SKIN },
    { id: 'canopy', label: L('Стъкла', 'Canopy'), parts: CANOPY },
    { id: 'engineCovers', label: L('Корпуси', 'Casings'), parts: ENGINE_COVERS },
    { id: 'electrics', label: L('Електрика', 'Electrics'), parts: ELECTRICS },
    { id: 'fuel', label: L('Гориво', 'Fuel'), parts: FUEL_PARTS },
    { id: 'hydraulics', label: L('Хидравлика', 'Hydraulics'), parts: HYDRAULIC_PARTS },
    { id: 'air', label: L('Въздух', 'Air'), parts: AIR_PARTS },
    { id: 'gearDoors', label: L('Врати', 'Doors'), parts: GEAR_DOORS },
  ],
};
