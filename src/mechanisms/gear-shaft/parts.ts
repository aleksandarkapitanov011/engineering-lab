/**
 * Parts of the shaft on two bearings: two split pedestals (lower halves fixed, caps on top), and on the turning
 * shaft body (local +Z = shaft axis = world X): the stepped shaft with two keyways, the two ball bearings, the spur
 * gear with its key, the spacer sleeve, the retaining ring and the coupling key.
 *
 * Intended contacts: bearing A against the collar, the gear against the other side of the collar, the sleeve
 * between the gear and bearing B, the retaining ring behind bearing B in its groove; the bearings in the seats of
 * the pedestals. The axial chain: collar → gear → sleeve → bearing B → ring.
 */
import * as THREE from 'three';
import type { LText, PartBuildContext, PartDef } from '../../core/types';
import { buildRetainingRing, buildWasher, spurProfile } from '../../components3d';
import { ballBearing, extrudeCentered, keyedBorePath, roundedRect, shapeFromPoints, steppedShaft } from '../../three/geom';
import { buildSplitPedestalBase, buildSplitPedestalCap } from '../common/pedestal';
import { BEARING, CIRCLIP, COUPLING_KEY, DEFAULT_CONFIG, DIA, GEAR, PEDESTAL, Z, analyse, type ShaftGeometry, type ShaftJoint } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const PEDESTAL_COLOR = '#4f6f8f';
const pedestalSpec = { ...PEDESTAL, bearingD: BEARING.D, color: PEDESTAL_COLOR };

const shaft = (g: ShaftGeometry) => ({ materials }: PartBuildContext) => {
  const segs = [
    { z0: Z.shaftStart, z1: Z.step1, r: DIA.coupling / 2 },
    { z0: Z.step1, z1: Z.collar0, r: DIA.bearing / 2 },
    { z0: Z.collar0, z1: g.gear0, r: g.collar / 2 },
    { z0: g.gear0, z1: Z.step4, r: g.d / 2 },
    { z0: Z.step4, z1: Z.groove0, r: DIA.bearing / 2 },
    { z0: Z.groove0, z1: Z.groove1, r: DIA.groove / 2 },
    { z0: Z.groove1, z1: Z.shaftEnd, r: DIA.bearing / 2 },
  ];
  const keys = [
    { z0: Z.couplingKey0, z1: Z.couplingKey1, b: COUPLING_KEY.b, t1: COUPLING_KEY.t1 },
    { z0: g.gearKey0, z1: g.gearKey1, b: g.gearKey.b, t1: g.gearKey.t1 },
  ];
  // The keyways are cut on +X; turned to +Y so that they are on top when the shaft stands still (as on the drawings).
  // Rings every 4 mm along the shaft, so that the stress view shows the notches at the steps and the keyways.
  return new THREE.Mesh(steppedShaft(segs, 1, keys, 4).rotateZ(Math.PI / 2), materials.steel());
};

/**
 * A parallel key: width along X, height along Y (radial, on top), length along Z. Built at its height y over the
 * shaft axis: the part sits on the axis, since a part of a turning body turns about its own position.
 */
const key = (k: { b: number; h: number; L: number }, y: number) => ({ materials }: PartBuildContext) =>
  // 0.1 mm smaller than the slot, only so that coincident faces do not flicker in the section view.
  new THREE.Mesh(extrudeCentered(roundedRect(k.b - 0.1, k.h - 0.05, 0.4), k.L - 0.1, { bevel: 0.3, curveSegments: 4 }).translate(0, y, 0), materials.darkSteel());

/** Bearing 6207 on the shaft; the inner ring 0.2 mm wider than the seat only against flicker in the section view. */
function bearing({ materials }: PartBuildContext) {
  return ballBearing(BEARING.d + 0.2, BEARING.D, BEARING.B, BEARING.balls, BEARING.ballD, { ring: () => materials.steel(), ball: () => materials.steel() });
}

/** Spur gear m 3, z 27 with a ø40 bore and a keyway, its keyway turned to the top like the shaft's. */
const gear = (g: ShaftGeometry) => ({ materials }: PartBuildContext) => {
  const shape = shapeFromPoints(spurProfile({ m: GEAR.m, z: GEAR.z, b: GEAR.b, alphaDeg: GEAR.alphaDeg }));
  shape.holes.push(keyedBorePath(g.d / 2 + 0.1, g.gearKey.b + 0.2, g.gearKey.t2 + 0.2));
  const geo = extrudeCentered(shape, GEAR.b, { bevel: 0.5, curveSegments: 48 }).rotateZ(Math.PI / 2);
  return new THREE.Mesh(geo, materials.paint('#c59349', 0.8, 0.32));
};

const sleeve = (g: ShaftGeometry) => ({ materials }: PartBuildContext) => buildWasher({ d: g.sleeve.d, D: g.sleeve.D, length: g.sleeve.length }, materials);

function circlip({ materials }: PartBuildContext) {
  const ring = buildRetainingRing({ d: CIRCLIP.d + 0.2, D: CIRCLIP.D, length: CIRCLIP.t, gapRad: 0.5, holeD: 1.8 }, materials);
  ring.rotation.z = -Math.PI / 2;
  return ring;
}

const keyY = (d: number, k: { t1: number; h: number }): number => d / 2 - k.t1 + k.h / 2;

const pedestalMeta = (which: 'A' | 'B'): PartDef['meta'] => ({
  name: L(`Лагерна опора ${which} – долна част`, `Pedestal ${which} – lower half`),
  label: L(`Опора ${which}`, `Pedestal ${which}`),
  material: L('Сив чугун EN-GJL-250', 'Grey cast iron EN-GJL-250'),
  func: L(
    which === 'A'
      ? 'Неподвижна опора: гнездото ø72 държи външния пръстен на лагер A от двете страни, така че валът не може да се мести по оста.'
      : 'Плаваща опора: външният пръстен на лагер B може да се плъзга в гнездото, така че валът свободно се удължава при загряване.',
    which === 'A'
      ? 'The locating support: the ø72 seat holds the outer ring of bearing A on both sides, so the shaft cannot move along its axis.'
      : 'The floating support: the outer ring of bearing B can slide in its seat, so the shaft is free to grow when it warms up.',
  ),
  dims: [
    { label: L('Гнездо', 'Seat'), value: `ø${BEARING.D} H7` },
    { label: L('Височина на оста', 'Axis height'), value: `${PEDESTAL.axisH} mm` },
  ],
});

const capMeta = (which: 'A' | 'B'): PartDef['meta'] => ({
  name: L(`Капак на опора ${which}`, `Cap of pedestal ${which}`),
  label: L(`Капак ${which}`, `Cap ${which}`),
  material: L('Сив чугун EN-GJL-250; болтове M10 – 8.8', 'Grey cast iron EN-GJL-250; bolts M10 – 8.8'),
  func: L(
    'Горната половина на гнездото. Опората е разглобяема, за да се положи сглобеният вал с лагерите отгоре.',
    'The upper half of the seat. The pedestal splits so that the shaft, already fitted with its bearings, can be laid in from above.',
  ),
  dims: [{ label: L('Болтове', 'Bolts'), value: '2 × M10, 40 N·m' }],
});

export function makeParts(j: ShaftJoint): PartDef[] {
  const g = j.g;
  const gk = g.gearKey;
  return [

    {
      id: 'pedestalA',
      fixed: true,
      position: [Z.bearingA, 0, 0],
      explode: { offset: [0, -40, 0], order: 11 },
      build: buildSplitPedestalBase(pedestalSpec),
      meta: pedestalMeta('A'),
    },
    {
      id: 'pedestalB',
      fixed: true,
      position: [Z.bearingB, 0, 0],
      explode: { offset: [0, -40, 0], order: 11 },
      build: buildSplitPedestalBase(pedestalSpec),
      meta: pedestalMeta('B'),
    },
    {
      id: 'shaft',
      body: 'shaft',
      position: [0, 0, 0],
      explode: { offset: [0, 60, 0], order: 10 },
      build: shaft(g),
      meta: {
        name: L('Стъпаловиден вал', 'Stepped shaft'),
        label: L('Вал', 'Shaft'),
        material: L('Стомана C45, подобрена', 'Steel C45, quenched and tempered'),
        func: L(
          'Предава момента от съединителя (вляво) към зъбното колело и носи силата на зъбите до двата лагера. Стъпалата дават опора на лагерите и колелото.',
          'Carries the torque from the coupling (left) to the gear and takes the tooth force to the two bearings. Its steps locate the bearings and the gear.',
        ),
        dims: [
          { label: L('Диаметри', 'Diameters'), value: `ø30 / ø35 / ø${g.collar} / ø${g.d} / ø35 mm` },
          { label: L('Дължина', 'Length'), value: `${Z.shaftEnd - Z.shaftStart} mm` },
        ],
      },
    },
    {
      id: 'couplingKey',
      body: 'shaft',
      position: [0, 0, (Z.couplingKey0 + Z.couplingKey1) / 2],
      explode: { offset: [0, 95, 0], order: 0 },
      build: key(COUPLING_KEY, keyY(DIA.coupling, COUPLING_KEY)),
      meta: {
        name: L('Шпонка B 8 × 7 × 32', 'Key B 8 × 7 × 32'),
        label: L('Шпонка на съединителя', 'Coupling key'),
        material: L('Стомана C45+C', 'Steel C45+C'),
        func: L('Предава момента от главината на съединителя на вала.', 'Passes the torque from the coupling hub to the shaft.'),
        dims: [{ label: L('b × h × L', 'b × h × L'), value: `${COUPLING_KEY.b} × ${COUPLING_KEY.h} × ${COUPLING_KEY.L} mm` }],
      },
    },
    {
      id: 'bearingA',
      body: 'shaft',
      position: [0, 0, Z.bearingA],
      explode: { offset: [0, 60, -55], order: 3 },
      build: bearing,
      meta: {
        name: L('Сачмен лагер 6207 (A)', 'Ball bearing 6207 (A)'),
        label: L('Лагер A', 'Bearing A'),
        material: L('Лагерна стомана 100Cr6', 'Bearing steel 100Cr6'),
        func: L(
          `Поема реакцията R_A и осовите сили. Вътрешният пръстен опира в рамото ø${g.collar}.`,
          `Takes the reaction R_A and the axial forces. Its inner ring bears on the ø${g.collar} collar.`,
        ),
        dims: [{ label: L('d × D × B', 'd × D × B'), value: '35 × 72 × 17 mm' }],
      },
    },
    {
      id: 'gearKey',
      body: 'shaft',
      position: [0, 0, (g.gearKey0 + g.gearKey1) / 2],
      explode: { offset: [0, 120, 0], order: 7 },
      build: key(gk, keyY(g.d, gk)),
      meta: {
        name: L(`Шпонка B ${gk.b} × ${gk.h} × ${gk.L}`, `Key B ${gk.b} × ${gk.h} × ${gk.L}`),
        label: L('Шпонка на колелото', 'Gear key'),
        material: L('Стомана C45+C', 'Steel C45+C'),
        func: L('Предава момента от вала на зъбното колело.', 'Passes the torque from the shaft to the gear.'),
        dims: [{ label: L('b × h × L', 'b × h × L'), value: `${gk.b} × ${gk.h} × ${gk.L} mm` }],
      },
    },
    {
      id: 'gear',
      body: 'gear',
      position: [0, 0, j.cfg.a],
      explode: { offset: [0, 60, 40], order: 6 },
      build: gear(g),
      meta: {
        name: L('Цилиндрично зъбно колело m 3, z 27', 'Spur gear m 3, z 27'),
        label: L('Зъбно колело', 'Gear'),
        material: L('Стомана 42CrMo4, подобрена', 'Steel 42CrMo4, quenched and tempered'),
        func: L(
          'Предава момента на съседното колело. Силата на зъбите (тангенциална и радиална) огъва вала между лагерите.',
          'Passes the torque to the mating gear. The tooth force (tangential and radial) bends the shaft between the bearings.',
        ),
        dims: [
          { label: L('Делителен диаметър', 'Pitch diameter'), value: `ø${GEAR.m * GEAR.z} mm` },
          { label: L('Отвор', 'Bore'), value: `ø${g.d} H7, ${gk.b} JS9` },
        ],
      },
    },
    {
      id: 'sleeve',
      body: 'shaft',
      position: [0, 0, (g.gear1 + Z.step4) / 2],
      explode: { offset: [0, 60, 75], order: 5 },
      build: sleeve(g),
      meta: {
        name: L('Дистанционна втулка', 'Spacer sleeve'),
        label: L('Втулка', 'Sleeve'),
        material: L('Стомана S235JR', 'Steel S235JR'),
        func: L(
          'Държи разстоянието между колелото и лагер B и притиска колелото към рамото. Без нея колелото се мести по оста.',
          'Keeps the distance between the gear and bearing B and presses the gear against the collar. Without it the gear walks along the shaft.',
        ),
        dims: [{ label: L('Размери', 'Size'), value: `ø${g.sleeve.D} × ø${g.d} × ${g.sleeve.length} mm` }],
      },
    },
    {
      id: 'bearingB',
      body: 'shaft',
      position: [0, 0, Z.bearingB],
      explode: { offset: [0, 60, 95], order: 4 },
      build: bearing,
      meta: {
        name: L('Сачмен лагер 6207 (B)', 'Ball bearing 6207 (B)'),
        label: L('Лагер B', 'Bearing B'),
        material: L('Лагерна стомана 100Cr6', 'Bearing steel 100Cr6'),
        func: L('Поема реакцията R_B. Външният му пръстен е свободен по оста в гнездото – плаваща опора.', 'Takes the reaction R_B. Its outer ring is free to slide in the seat – the floating support.'),
        dims: [{ label: L('d × D × B', 'd × D × B'), value: '35 × 72 × 17 mm' }],
      },
    },
    {
      id: 'circlip',
      body: 'shaft',
      position: [0, 0, (Z.groove0 + Z.groove1) / 2],
      explode: { offset: [0, 60, 125], order: 2 },
      build: circlip,
      meta: {
        name: L('Осигурителен пръстен DIN 471 – 35 × 1,5', 'Retaining ring DIN 471 – 35 × 1.5'),
        label: L('Пръстен', 'Retaining ring'),
        material: L('Пружинна стомана', 'Spring steel'),
        func: L('Затваря осовата верига: държи лагер B, втулката и колелото към рамото.', 'Closes the axial chain: holds bearing B, the sleeve and the gear against the collar.'),
        dims: [{ label: L('Канал', 'Groove'), value: 'ø33 mm' }],
      },
    },
    {
      id: 'capA',
      position: [Z.bearingA, 0, 0],
      explode: { offset: [0, 140, 0], order: 1 },
      build: buildSplitPedestalCap(pedestalSpec),
      meta: capMeta('A'),
    },
    {
      id: 'capB',
      position: [Z.bearingB, 0, 0],
      explode: { offset: [0, 140, 0], order: 1 },
      build: buildSplitPedestalCap(pedestalSpec),
      meta: capMeta('B'),
    },
  ];
}

export const parts = makeParts(analyse(DEFAULT_CONFIG));
