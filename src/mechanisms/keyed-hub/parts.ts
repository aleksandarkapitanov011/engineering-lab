/**
 * Parts of the keyed shaft–hub joint: the bearing pedestal with its ball bearing (fixed, world frame), and on the
 * turning shaft body (local +Z = shaft axis = world X): the stepped shaft with its keyway, the parallel key, the
 * V-belt pulley with the keyed bore, the end washer and the end bolt.
 *
 * Intended contacts: the key sits in both keyways (sides tight, 0.3 mm free on top), the hub bore on the shaft,
 * the hub face on the shoulder, the washer on the hub face and the bolt in the tapped hole of the shaft end.
 */
import * as THREE from 'three';
import type { LText, PartBuildContext, PartDef } from '../../core/types';
import { buildWasher } from '../../components3d';
import { ballBearing, circlePath, extrudeCentered, hexBolt, keyedBorePath, merge, revolve, roundedRect, steppedShaft, threadedRod } from '../../three/geom';
import { BEARING, D, END_BOLT, END_WASHER, KEY, PEDESTAL, PULLEY, SHOULDER_D, Z } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const PEDESTAL_COLOR = '#4f6f8f';
const PULLEY_COLOR = '#8d99a6';

/** The pedestal outline in its own plane (u across the shaft, v up), extruded along the shaft. */
function pedestal({ materials }: PartBuildContext) {
  const g = new THREE.Group();
  const { R, width, baseW, baseT, axisH } = PEDESTAL;
  const s = new THREE.Shape();
  s.moveTo(-baseW / 2, -axisH);
  s.lineTo(baseW / 2, -axisH);
  s.lineTo(baseW / 2, -axisH + baseT);
  s.lineTo(R, -axisH + baseT);
  s.lineTo(R, 0);
  s.absarc(0, 0, R, 0, Math.PI, false);
  s.lineTo(-R, -axisH + baseT);
  s.lineTo(-baseW / 2, -axisH + baseT);
  s.lineTo(-baseW / 2, -axisH);
  s.holes.push(circlePath(BEARING.D / 2));
  for (const u of [-55, 55]) s.holes.push(circlePath(6.5, u, -axisH + baseT / 2));
  const geo = extrudeCentered(s, width, { bevel: 1, curveSegments: 48 });
  geo.rotateY(Math.PI / 2);
  g.add(new THREE.Mesh(geo, materials.paint(PEDESTAL_COLOR, 0.25, 0.6)));
  // The inner ring drawn 0.2 mm wider than the shaft, only so that the faces do not flicker in the section view.
  const brg = ballBearing(BEARING.d + 0.2, BEARING.D, BEARING.B, BEARING.balls, BEARING.ballD, { ring: () => materials.steel(), ball: () => materials.steel() });
  brg.rotation.y = Math.PI / 2;
  g.add(brg);
  return g;
}

function shaft({ materials }: PartBuildContext) {
  const r = D / 2;
  const segs = [
    { z0: Z.shaftStart, z1: Z.shoulder0, r },
    { z0: Z.shoulder0, z1: Z.shoulder1, r: SHOULDER_D / 2 },
    { z0: Z.shoulder1, z1: Z.shaftEnd, r },
  ];
  // The keyway is cut on +X; turned to +Y so that it is on top when the shaft stands still (as on the drawings).
  const geo = steppedShaft(segs, 1, { z0: Z.keyway0, z1: Z.keyway1, b: KEY.b, t1: KEY.t1 }).rotateZ(Math.PI / 2);
  return new THREE.Mesh(geo, materials.steel());
}

/** Key B 8 × 7 × 40: a square-ended bar, width along X, height along Y (radial, on top), length along Z. */
function key({ materials }: PartBuildContext) {
  // 0.1 mm narrower than the slot, only so that coincident faces do not flicker in the section view.
  return new THREE.Mesh(extrudeCentered(roundedRect(KEY.b - 0.1, KEY.h - 0.05, 0.4), KEY.L - 0.1, { bevel: 0.3, curveSegments: 4 }), materials.darkSteel());
}

/** Pulley: the hub with the keyed bore (extruded), the web and the rim with two SPZ grooves (revolved). */
function pulley({ materials }: PartBuildContext) {
  const hub = new THREE.Shape();
  hub.absarc(0, 0, PULLEY.hubD / 2, 0, Math.PI * 2, false);
  // 0.1 mm more than the shaft and the key, only so that coincident faces do not flicker in the section view.
  hub.holes.push(keyedBorePath(D / 2 + 0.1, KEY.b + 0.2, KEY.t2 + 0.2));
  const hubGeo = extrudeCentered(hub, PULLEY.hubL, { bevel: 0.8, curveSegments: 64 }).rotateZ(Math.PI / 2);
  // Rim and web, relative to the middle of the hub.
  const R = PULLEY.outerD / 2;
  const ri = PULLEY.rimInnerD / 2;
  const w = PULLEY.rimW / 2;
  const half = PULLEY.grooveTop / 2;
  const bottom = half - PULLEY.grooveDepth * Math.tan(((PULLEY.grooveAngle / 2) * Math.PI) / 180);
  const rb = R - PULLEY.grooveDepth;
  const prof: [number, number][] = [[PULLEY.hubD / 2 - 0.5, -PULLEY.web / 2], [ri, -PULLEY.web / 2], [ri, -w], [R, -w]];
  for (const c of [-PULLEY.groovePitch / 2, PULLEY.groovePitch / 2]) prof.push([R, c - half], [rb, c - bottom], [rb, c + bottom], [R, c + half]);
  prof.push([R, w], [ri, w], [ri, PULLEY.web / 2], [PULLEY.hubD / 2 - 0.5, PULLEY.web / 2]);
  const rim = revolve(prof, 96);
  const geo = merge([hubGeo, rim]);
  return new THREE.Mesh(geo, materials.paint(PULLEY_COLOR, 0.5, 0.4));
}

function endWasher({ materials }: PartBuildContext) {
  return buildWasher({ d: END_WASHER.d, D: END_WASHER.D, length: END_WASHER.t }, materials);
}

/** End bolt along local +Z: head from the washer face outwards, the thread into the shaft. */
function endBolt({ materials }: PartBuildContext) {
  const g = new THREE.Group();
  const steel = materials.steel();
  const head = hexBolt(END_BOLT.s / Math.sqrt(3), END_BOLT.k, { washer: false });
  head.rotateX(Math.PI / 2);
  head.translate(0, 0, END_BOLT.k / 2);
  const rod = threadedRod(END_BOLT.d / 2, END_BOLT.length, END_BOLT.pitch);
  rod.rotateX(Math.PI / 2);
  rod.translate(0, 0, -END_BOLT.length / 2);
  g.add(new THREE.Mesh(head, steel), new THREE.Mesh(rod, steel));
  return g;
}

export const parts: PartDef[] = [
  {
    id: 'pedestal',
    fixed: true,
    position: [Z.bearing, 0, 0],
    explode: { offset: [0, -30, 0], order: 5 },
    build: pedestal,
    meta: {
      name: L('Лагерна опора с лагер 6206', 'Bearing pedestal with bearing 6206'),
      label: L('Лагерна опора', 'Pedestal'),
      material: L('Сив чугун EN-GJL-250; лагерна стомана', 'Grey cast iron EN-GJL-250; bearing steel'),
      func: L(
        'Носи вала. Сачменият лагер 6206 (30 × 62 × 16) поема радиалната сила от ремъка и позволява на вала да се върти.',
        'Carries the shaft. The ball bearing 6206 (30 × 62 × 16) takes the radial force from the belt and lets the shaft turn.',
      ),
      dims: [
        { label: L('Лагер', 'Bearing'), value: '6206 – 30 × 62 × 16 mm' },
        { label: L('Височина на оста', 'Axis height'), value: `${PEDESTAL.axisH} mm` },
      ],
    },
  },
  {
    id: 'shaft',
    body: 'shaft',
    position: [0, 0, 0],
    explode: { offset: [0, 0, -40], order: 4 },
    build: shaft,
    meta: {
      name: L('Вал ø30 с шпонков канал', 'Shaft ø30 with a keyway'),
      label: L('Вал', 'Shaft'),
      material: L('Стомана C45, подобрена', 'Steel C45, quenched and tempered'),
      func: L(
        'Предава въртящия момент от ремъчната шайба. В канала му (8 × 4 mm) лежи шпонката, а раменото ø38 определя мястото на главината.',
        'Carries the torque from the pulley. Its keyway (8 × 4 mm) holds the key, and the ø38 shoulder sets where the hub sits.',
      ),
      dims: [
        { label: L('Диаметър', 'Diameter'), value: 'ø30 k6' },
        { label: L('Шпонков канал', 'Keyway'), value: `${KEY.b} N9 × ${KEY.t1} × ${Z.keyway1 - Z.keyway0} mm` },
      ],
    },
  },
  {
    id: 'key',
    body: 'shaft',
    position: [0, D / 2 - KEY.t1 + KEY.h / 2, (Z.keyway0 + Z.keyway1) / 2],
    explode: { offset: [0, 30, 0], order: 3 },
    build: key,
    meta: {
      name: L('Призматична шпонка B 8 × 7 × 40', 'Parallel key B 8 × 7 × 40'),
      label: L('Шпонка', 'Key'),
      material: L('Стомана C45+C (студено изтеглена)', 'Steel C45+C (cold drawn)'),
      func: L(
        'Предава момента от вала на главината с натиск по страните си. Долната половина е в канала на вала, горната – в канала на главината.',
        'Passes the torque from the shaft to the hub by pressing on its sides. The lower half sits in the shaft’s keyway, the upper half in the hub’s.',
      ),
      dims: [
        { label: L('b × h × L', 'b × h × L'), value: `${KEY.b} × ${KEY.h} × ${KEY.L} mm` },
        { label: L('Стандарт', 'Standard'), value: 'ISO/R 773, DIN 6885-1 B' },
      ],
    },
  },
  {
    id: 'pulley',
    body: 'shaft',
    position: [0, 0, (Z.hub0 + Z.hub1) / 2],
    explode: { offset: [0, 0, 70], order: 2 },
    build: pulley,
    meta: {
      name: L('Клиноремъчна шайба SPZ, 2 канала', 'V-belt pulley SPZ, 2 grooves'),
      label: L('Шайба', 'Pulley'),
      material: L('Сив чугун EN-GJL-250', 'Grey cast iron EN-GJL-250'),
      func: L(
        'Ремъците я въртят и тя дава момента на вала през шпонката. Главината ø55 × 50 има отвор ø30 H7 с канал за шпонката.',
        'The belts turn it and it gives the torque to the shaft through the key. The ø55 × 50 hub has a ø30 H7 bore with a keyway.',
      ),
      dims: [
        { label: L('Външен диаметър', 'Outer diameter'), value: `ø${PULLEY.outerD} mm` },
        { label: L('Отвор', 'Bore'), value: `ø30 H7, ${KEY.b} JS9 × ${KEY.t2}` },
      ],
    },
  },
  {
    id: 'endWasher',
    body: 'shaft',
    position: [0, 0, (Z.washer0 + Z.washer1) / 2],
    explode: { offset: [0, 0, 100], order: 1 },
    build: endWasher,
    meta: {
      name: L('Челна шайба ø45 × 6', 'End washer ø45 × 6'),
      label: L('Челна шайба', 'End washer'),
      material: L('Стомана S235JR', 'Steel S235JR'),
      func: L(
        'Притиска главината към раменото на вала. Валът свършва 2 mm по-рано от главината, за да натиска шайбата само главината.',
        'Presses the hub against the shaft shoulder. The shaft ends 2 mm short of the hub so that the washer presses only on the hub.',
      ),
      dims: [{ label: L('Размери', 'Size'), value: `ø${END_WASHER.D} × ${END_WASHER.t} mm, ø${END_WASHER.d}` }],
    },
  },
  {
    id: 'endBolt',
    body: 'shaft',
    position: [0, 0, Z.washer1],
    explode: { offset: [0, 0, 125], order: 0 },
    build: endBolt,
    meta: {
      name: L('Болт ISO 4017 – M8 × 20 – 8.8', 'Bolt ISO 4017 – M8 × 20 – 8.8'),
      label: L('Болт', 'Bolt'),
      material: L('Стомана, клас на якост 8.8', 'Steel, property class 8.8'),
      func: L(
        'Завива се в резбован отвор в челото на вала и стяга челната шайба. Шпонката не държи главината по оста – това прави болтът.',
        'Screws into a tapped hole in the shaft end and clamps the end washer. The key does not hold the hub axially – the bolt does.',
      ),
      dims: [{ label: L('Момент', 'Torque'), value: '25 N·m' }],
    },
  },
];
