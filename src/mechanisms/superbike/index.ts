/**
 * Superbike: a 90° V4 sports motorcycle, shown with a detailed model (glb.ts). The engine drives the rear wheel
 * through the primary drive (with an idler), the clutch, 6th gear of the gearbox and the chain; the front wheel
 * rolls with it. The fairings come off with one button.
 */
import type { Mechanism } from '../../core/types';
import { fmt } from '../../i18n';
import { CHAIN_COVERS, FAIRINGS, makeParts } from './parts';
import { CRANK, CS, FW, I_FINAL, I_PRIMARY, PRIMARY, RW, R_ROLL, F_ROLL, S, SIXTH, Z_F, Z_R, kmh } from './params';
import { riding, wheelFromCrank } from './riding';
import * as THREE from 'three';
import type { MaterialKit } from '../../three/materials';
import { CREDIT, FACTORY_RED, PAINT, bikePreview, loadBike } from './glb';
import { createForces } from './forces';
import { createStress } from './stress';
import { motions } from './motion';
import type { ForcesDef, StressDef } from '../../core/types';

let forcesDef: ForcesDef | undefined;
let stressDef: StressDef | undefined;
import { chain, driveChain, frontSprocket, rearSprocket } from './chain';
import { chainFin, chainGuard, sprocketCover } from './guards';
import { rearCaliper, swingarmArms } from './swingarm';
import { frontBrakes, frontHub } from './brakes';
import { fork } from './fork';
import { cockpit } from './cockpit';
import { upholster } from './seat';
import { frameArms } from './frameArms';
import { undertailExhaust } from './silencer';
import { radiatorPack } from './radiator';
import { FRONT_TYRE, REAR_TYRE, tyre } from './tyres';
import { IDLER, MAIN, Z_IDLER } from './gearbox';
import { assembly } from './assembly';
import { theory } from './theory';
import { quiz } from './quiz';
import { drawings } from './drawing';

const L = (bg: string, en: string) => ({ bg, en });

const thumbnail = `<svg viewBox="0 0 120 80" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
  <circle cx="24" cy="56" r="16"/><circle cx="96" cy="56" r="15"/>
  <path d="M24 56 L52 50 L66 58 M96 56 L84 26 L76 24 M40 34 C52 24 70 22 84 26 L92 40 L70 46 L46 44 Z M40 34 L20 30"/>
</svg>`;

/**
 * Still picture of the bike (catalogue card, notebook cover): the light build of the outside parts with the
 * chain and its sprockets, instead of the whole scene with the engine's insides and every shader.
 */
const picture = {
  dir: [0.95, 0.42, -1.25] as [number, number, number],
  load: loadBike,
  build: (k: MaterialKit): THREE.Object3D => {
    const g = bikePreview();
    const front = frontSprocket(k);
    front.position.set(CS.x * S, CS.y * S, 0);
    const rear = new THREE.Group().add(rearSprocket(k));
    const links = chain(k);
    driveChain(links, 0);
    rear.add(links, chainGuard(k), chainFin(k), sprocketCover(k));
    rear.position.set(RW.x * S, RW.y * S, 0);
    const hub = frontHub(k); // with the front discs (the model's are left out)
    hub.position.set(FW.x * S, FW.y * S, 0);
    g.add(front, rear, hub, swingarmArms(k), rearCaliper(k), frontBrakes(k), fork(k), cockpit(k), frameArms(k), undertailExhaust(k), radiatorPack(k));
    // The same tyres and seat as in the scene (parts.ts).
    for (const [id, spec, at] of [
      ['wheelR', REAR_TYRE, RW],
      ['wheelF', FRONT_TYRE, FW],
    ] as const) {
      const wheel = g.getObjectByName(id);
      wheel?.children.filter((o) => o.name === `${id}:rubber_tyre`).forEach((o) => o.removeFromParent());
      const t = tyre(k, spec);
      t.position.set(at.x * S, at.y * S, 0);
      g.add(t);
    }
    const seat = g.getObjectByName('seat');
    if (seat) upholster(seat);
    return g;
  },
};

export const superbike: Mechanism = {
  kind: 'mechanism',
  id: 'superbike',
  featured: true,
  category: 'vehicles',
  title: L('Пистов мотор', 'Track bike'),
  subtitle: L('Пистов мотор V4: рама, окачване, двигател, верига и обтекатели', 'V4 track bike: frame, suspension, engine, chain and fairings'),
  thumbnail,
  parts: makeParts(),
  preload: loadBike,
  loadingTips: [
    L('Двигателят V4 е носещ елемент: предната рама се закрепва направо за него.', 'The V4 engine is a stressed member: the front frame bolts straight to it.'),
    L('Обърнатата (USD) вилка държи дебелата тръба горе, в стягите, където огъването е най-голямо.', 'The upside-down fork keeps the thick tube on top, in the clamps, where the bending is largest.'),
    L('Задната гума е широка 200 mm, предната – 120 mm.', 'The rear tyre is 200 mm wide, the front one 120 mm.'),
    L('Веригата пренася въртенето от предното към задното зъбно колело.', 'The chain carries the drive from the front sprocket to the rear one.'),
    L('Анимацията е забавена 30 пъти, за да се вижда как се движат частите.', 'The animation runs 30 times slower so you can follow the parts.'),
  ],
  preview: picture,
  cover: picture,
  credit: {
    text: L(`3D модел: ${CREDIT.author} (Sketchfab), ${CREDIT.license}, с промени`, `3D model: ${CREDIT.author} (Sketchfab), ${CREDIT.license}, modified`),
    href: CREDIT.authorUrl,
  },
  kinematics: {
    input: 'crank',
    output: 'wheelR',
    bodies: [
      { id: 'crank', label: L('Колянов вал', 'Crankshaft'), origin: [CRANK.x * S, CRANK.y * S, 0], axis: [0, 0, 1] },
      { id: 'idler', label: L('Междинно колело', 'Idler gear'), origin: [IDLER.x * S, IDLER.y * S, 0], axis: [0, 0, 1] },
      { id: 'main', label: L('Първичен вал', 'Input shaft'), origin: [MAIN.x * S, MAIN.y * S, 0], axis: [0, 0, 1] },
      { id: 'cs', label: L('Изходящ вал', 'Output shaft'), origin: [CS.x * S, CS.y * S, 0], axis: [0, 0, 1] },
      { id: 'wheelR', label: L('Задно колело', 'Rear wheel'), origin: [RW.x * S, RW.y * S, 0], axis: [0, 0, 1] },
      { id: 'wheelF', label: L('Предно колело', 'Front wheel'), origin: [FW.x * S, FW.y * S, 0], axis: [0, 0, 1] },
    ],
    links: [
      // Primary drive through an idler (the crank turns backwards), then 6th gear to the output shaft.
      { kind: 'external-gear', from: 'crank', to: 'idler', zFrom: PRIMARY.z1, zTo: Z_IDLER },
      { kind: 'external-gear', from: 'idler', to: 'main', zFrom: Z_IDLER, zTo: PRIMARY.z2 },
      { kind: 'external-gear', from: 'main', to: 'cs', zFrom: SIXTH.z1, zTo: SIXTH.z2 },
      { kind: 'internal-gear', from: 'cs', to: 'wheelR', zFrom: Z_F, zTo: Z_R },
      // Both wheels roll on the road: the speeds are inversely proportional to the radii.
      { kind: 'internal-gear', from: 'wheelR', to: 'wheelF', zFrom: R_ROLL, zTo: F_ROLL },
    ],
  },
  readouts: [
    // The road speed of the drive, ridden in the gear a quick rider would use there (riding.ts).
    { label: L('Двигател', 'Engine'), value: (s) => `${fmt(riding(wheelFromCrank(s.get('crank') ?? 0)).rpm)}` },
    { label: L('Скорост', 'Speed'), value: (s) => `${fmt(riding(wheelFromCrank(s.get('crank') ?? 0)).kmh)} km/h` },
    {
      label: L('Предавка · i общо', 'Gear · i total'),
      value: (s) => {
        const r = riding(wheelFromCrank(s.get('crank') ?? 0));
        return r.gear === 'N' ? 'N' : `${r.gear} · ${fmt(I_PRIMARY * r.ratio * I_FINAL, 2)}`;
      },
    },
  ],
  assembly,
  drawings,
  theory,
  quiz,
  camera: {
    target: [760 * S, 470 * S, 0],
    views: {
      iso: [0.95, 0.42, -1.25],
      front: [1, 0.08, 0.0001],
      top: [0, 1, 0.001],
      side: [0, 0.05, -1],
    },
  },
  // Cut through the right-hand cylinders and their shared crank pin (z = 50 mm): what lies towards the
  // camera (left, −z) is taken away.
  section: { normal: [0, 0, 1], constant: -50 * S },
  maxInputRpm: 14000,
  // The slider sets the crank's speed; the rider reads the road speed it gives.
  inputDisplay: { label: L('Скорост', 'Speed'), unit: L('km/h', 'km/h'), value: (rpm) => kmh(wheelFromCrank(rpm)) },
  motions,
  // Made on first use: its data imports the gearbox, which must not load before this module is done.
  get forces() {
    return (forcesDef ??= createForces());
  },
  get stress() {
    return (stressDef ??= createStress());
  },
  paint: {
    materials: PAINT,
    colors: [
      { name: L('Червен металик', 'Red metallic'), hex: FACTORY_RED },
      { name: L('Бял', 'White'), hex: '#f5f5f5' },
      { name: L('Черен', 'Black'), hex: '#121316' },
      { name: L('Графит', 'Graphite'), hex: '#4a4e55' },
      { name: L('Сребрист', 'Silver'), hex: '#b4b9c0' },
      { name: L('Син', 'Blue'), hex: '#14347a' },
      { name: L('Жълт', 'Yellow'), hex: '#e6b000' },
      { name: L('Оранжев', 'Orange'), hex: '#d4500c' },
      { name: L('Зелен', 'Green'), hex: '#17652f' },
      { name: L('Лилав', 'Purple'), hex: '#4f1a5e' },
    ],
  },
  toggles: [
    { id: 'fairings', label: L('Обтекатели', 'Fairings'), parts: FAIRINGS },
    { id: 'chainCovers', label: L('Капаци', 'Covers'), parts: CHAIN_COVERS },
  ],
};
