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
import { extrudeCentered, hexBolt, keyedBorePath, merge, revolve, steppedShaft, threadedRod } from '../../three/geom';
import { buildPedestal } from '../common/pedestal';
import { BEARING, D, DEFAULT_CONFIG, END_BOLT, END_WASHER, KEY, PEDESTAL, PULLEY, SHOULDER_D, Z, analyse, type KeyJoint } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const PEDESTAL_COLOR = '#4f6f8f';
const PULLEY_COLOR = { steel: '#8d99a6', castIron: '#6b7480' };
/** Height of the key's middle above the shaft axis (the key part sits on the axis: it turns with the shaft). */
export const KEY_Y = D / 2 - KEY.t1 + KEY.h / 2;

const shaft = (j: KeyJoint) => ({ materials }: PartBuildContext) => {
  const r = D / 2;
  const segs = [
    { z0: Z.shaftStart, z1: Z.shoulder0, r },
    { z0: Z.shoulder0, z1: Z.shoulder1, r: SHOULDER_D / 2 },
    { z0: Z.shoulder1, z1: Z.shaftEnd, r },
  ];
  // The keyway is cut on +X; turned to +Y so that it is on top when the shaft stands still (as on the drawings).
  // Rings every 2.5 mm along the shaft, so that the stress view shows the peaks at the keyway and the shoulder.
  const geo = steppedShaft(segs, 1, { z0: j.keyway.z0, z1: j.keyway.z1, b: KEY.b, t1: KEY.t1 }, 2.5).rotateZ(Math.PI / 2);
  return new THREE.Mesh(geo, materials.steel());
};

/** Plan view of a key (width along x, length along y): form A both ends round, B square, C the outer end round. */
function keyPlan(b: number, L: number, form: 'A' | 'B' | 'C'): THREE.Shape {
  const s = new THREE.Shape();
  const r = b / 2;
  const c = 0.4; // corner radius of the square ends
  const y0 = -L / 2;
  const y1 = L / 2;
  const roundLow = form === 'A';
  const roundHigh = form === 'A' || form === 'C';
  /** A long side in steps of 2 mm (vertices along the key, for the stress view). */
  const side = (x: number, ya: number, yb: number): void => {
    const n = Math.max(1, Math.ceil(Math.abs(yb - ya) / 2));
    for (let k = 1; k <= n; k++) s.lineTo(x, ya + ((yb - ya) * k) / n);
  };
  if (roundLow) {
    s.moveTo(r, y0 + r);
    s.absarc(0, y0 + r, r, 0, -Math.PI, true);
  } else {
    s.moveTo(-r + c, y0);
    s.lineTo(r - c, y0);
    s.quadraticCurveTo(r, y0, r, y0 + c);
  }
  if (roundHigh) {
    side(r, y0 + (roundLow ? r : c), y1 - r);
    s.absarc(0, y1 - r, r, 0, Math.PI, false);
  } else {
    side(r, y0 + (roundLow ? r : c), y1 - c);
    s.quadraticCurveTo(r, y1, r - c, y1);
    s.lineTo(-r + c, y1);
    s.quadraticCurveTo(-r, y1, -r, y1 - c);
  }
  const yTop = y1 - (roundHigh ? r : c);
  if (roundLow) side(-r, yTop, y0 + r);
  else {
    side(-r, yTop, y0 + c);
    s.quadraticCurveTo(-r, y0, -r + c, y0);
  }
  return s;
}

/** The key: width along X, height along Y (radial, on top), length along Z, built about the shaft axis. */
const key = (j: KeyJoint) => ({ materials }: PartBuildContext) => {
  // 0.1 mm narrower than the slot, only so that coincident faces do not flicker in the section view.
  const geo = extrudeCentered(keyPlan(KEY.b - 0.1, j.cfg.L - 0.1, j.cfg.form), KEY.h - 0.05, { bevel: 0.3, curveSegments: 12, steps: 6 });
  geo.rotateX(Math.PI / 2).translate(0, KEY_Y, 0);
  return new THREE.Mesh(geo, materials.darkSteel());
};

/** Pulley: the hub with the keyed bore (extruded), the web and the rim with two SPZ grooves (revolved). */
const pulley = (j: KeyJoint) => ({ materials }: PartBuildContext) => {
  const hub = new THREE.Shape();
  hub.absarc(0, 0, PULLEY.hubD / 2, 0, Math.PI * 2, false);
  // 0.1 mm more than the shaft and the key, only so that coincident faces do not flicker in the section view.
  hub.holes.push(keyedBorePath(D / 2 + 0.1, KEY.b + 0.2, KEY.t2 + 0.2));
  const hubGeo = extrudeCentered(hub, PULLEY.hubL, { bevel: 0.8, curveSegments: 64, steps: 20 }).rotateZ(Math.PI / 2);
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
  return j.cfg.hub === 'steel' ? new THREE.Mesh(geo, materials.paint(PULLEY_COLOR.steel, 0.65, 0.35)) : new THREE.Mesh(geo, materials.paint(PULLEY_COLOR.castIron, 0.4, 0.55));
};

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

export function makeParts(j: KeyJoint): PartDef[] {
  const mid = (j.keyway.z0 + j.keyway.z1) / 2;
  const form = j.cfg.form;
  const steelHub = j.cfg.hub === 'steel';
  return [
    {
      id: 'pedestal',
      fixed: true,
      position: [Z.bearing, 0, 0],
      explode: { offset: [0, -30, 0], order: 5 },
      build: buildPedestal({ ...PEDESTAL, bearing: BEARING, color: PEDESTAL_COLOR }),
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
      build: shaft(j),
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
          { label: L('Шпонков канал', 'Keyway'), value: `${KEY.b} N9 × ${KEY.t1} × ${j.cfg.L} mm` },
        ],
      },
    },
    {
      id: 'key',
      body: 'shaft',
      position: [0, 0, mid],
      explode: { offset: [0, 30, 0], order: 3 },
      build: key(j),
      meta: {
        name: L(`Призматична шпонка ${form} ${KEY.b} × ${KEY.h} × ${j.cfg.L}`, `Parallel key ${form} ${KEY.b} × ${KEY.h} × ${j.cfg.L}`),
        label: L('Шпонка', 'Key'),
        material: L('Стомана C45+C (студено изтеглена)', 'Steel C45+C (cold drawn)'),
        func: L(
          'Предава момента от вала на главината с натиск по страните си. Долната половина е в канала на вала, горната – в канала на главината.',
          'Passes the torque from the shaft to the hub by pressing on its sides. The lower half sits in the shaft’s keyway, the upper half in the hub’s.',
        ),
        dims: [
          { label: L('b × h × L', 'b × h × L'), value: `${KEY.b} × ${KEY.h} × ${j.cfg.L} mm` },
          { label: L('Стандарт', 'Standard'), value: `ISO/R 773, DIN 6885-1 ${form}` },
        ],
      },
    },
    {
      id: 'pulley',
      body: 'hub',
      position: [0, 0, (Z.hub0 + Z.hub1) / 2],
      explode: { offset: [0, 0, 70], order: 2 },
      build: pulley(j),
      meta: {
        name: L('Клиноремъчна шайба SPZ, 2 канала', 'V-belt pulley SPZ, 2 grooves'),
        label: L('Шайба', 'Pulley'),
        material: steelHub ? L('Стомана C45', 'Steel C45') : L('Сив чугун EN-GJL-250', 'Grey cast iron EN-GJL-250'),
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
      body: 'hub',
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
      body: 'hub',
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
}

export const parts: PartDef[] = makeParts(analyse(DEFAULT_CONFIG));
