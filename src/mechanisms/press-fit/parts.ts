/**
 * Parts of the shrink-fitted gear: the bearing pedestal with its ball bearing 6210 (fixed, world frame), and on the
 * turning shaft body (local +Z = shaft axis = world X): the stepped shaft with its oil duct, the spur gear shrunk
 * onto its end and the plug that closes the duct. The gear is on a body of its own ('hub', coupled to the shaft),
 * so that a tool can show it slipping on the seat.
 *
 * Intended contacts: the shaft journal in the bearing, the hub bore on the seat over its whole length (the
 * interference itself is not drawn: the bore is drawn 0.1 mm larger so that the faces do not flicker), the hub face
 * on the shoulder, the plug in the tapped end of the duct.
 */
import * as THREE from 'three';
import type { LText, PartBuildContext, PartDef } from '../../core/types';
import type { Pt } from '../../core/involute';
import { spurProfile } from '../../components3d';
import { circlePath, extrudeCentered, merge, revolve, ringProfile, shapeFromPoints, threadedRod } from '../../three/geom';
import { buildPedestal } from '../common/pedestal';
import { BEARING, D, GEAR, GROOVE, HUB_L, J0, OIL, PEDESTAL, SHOULDER_D, Z, type FitJoint } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const PEDESTAL_COLOR = '#4f6f8f';
const GEAR_COLOR = '#7f8a95';

/** Profile of the shaft (r, z), with the groove in the seat and the oil bore from the end. */
export function shaftProfile(): Pt[] {
  const r = D / 2;
  const rs = SHOULDER_D / 2;
  const c = 1.5;
  const g = GROOVE.w / 2;
  const rg = r - GROOVE.depth;
  return [
    [0, Z.shaftStart],
    [r - c, Z.shaftStart],
    [r, Z.shaftStart + c],
    [r, Z.journal1],
    [rs - 1, Z.journal1],
    [rs, Z.journal1 + 1],
    [rs, Z.shoulder1 - 1],
    [rs - 1, Z.shoulder1],
    [r, Z.shoulder1],
    [r, -g],
    [rg, -g],
    [rg, g],
    [r, g],
    // The lead-in chamfer at the end lets the hot hub find the seat.
    [r, Z.shaftEnd - 2],
    [r - 2, Z.shaftEnd],
    [OIL.portD / 2, Z.shaftEnd],
    [OIL.portD / 2, Z.shaftEnd - OIL.portDepth],
    [OIL.axialD / 2, Z.shaftEnd - OIL.portDepth],
    [OIL.axialD / 2, Z.oilBottom],
    [0, Z.oilBottom],
  ];
}

/** The shaft, with rings every 4 mm (for a stress painted on it) and the radial oil hole drawn dark inside it. */
function shaft({ materials }: PartBuildContext): THREE.Object3D {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(revolve(shaftProfile(), 64, undefined, 4), materials.steel()));
  const len = D / 2 - GROOVE.depth - OIL.axialD / 2 + 0.6;
  const hole = new THREE.CylinderGeometry(OIL.radialD / 2, OIL.radialD / 2, len, 16, 1, true);
  hole.translate(0, OIL.axialD / 2 - 0.3 + len / 2, 0);
  const dark = new THREE.MeshStandardMaterial({ color: '#202326', roughness: 0.9, side: THREE.DoubleSide });
  g.add(new THREE.Mesh(hole, dark));
  return g;
}

/** The gear: the toothed rim (extruded), the web with six holes (extruded) and the hub ø`hubD` (revolved). */
const gear = (hubD: number) => ({ materials }: PartBuildContext): THREE.Object3D => {
  const rim = shapeFromPoints(spurProfile({ m: GEAR.m, z: GEAR.z, b: GEAR.b, alphaDeg: GEAR.alphaDeg }));
  rim.holes.push(circlePath(GEAR.rimInnerD / 2));
  const rimGeo = extrudeCentered(rim, GEAR.b, { bevel: 0.6, curveSegments: 96 });
  const web = new THREE.Shape();
  web.absarc(0, 0, GEAR.rimInnerD / 2 + 0.5, 0, Math.PI * 2, false);
  web.holes.push(circlePath(hubD / 2 - 0.5));
  for (let i = 0; i < GEAR.holes; i++) {
    const a = (i * 2 * Math.PI) / GEAR.holes + Math.PI / GEAR.holes;
    web.holes.push(circlePath(GEAR.holeD / 2, (GEAR.holePcd / 2) * Math.cos(a), (GEAR.holePcd / 2) * Math.sin(a)));
  }
  const webGeo = extrudeCentered(web, GEAR.web, { bevel: 0.6, curveSegments: 48 });
  // The hub: the bore 0.1 mm over the seat, chamfered at the face that goes on first (z = −30).
  const hubGeo = revolve(ringProfile(D / 2 + 0.1, hubD / 2, -HUB_L / 2, HUB_L / 2, 1.2), 96, undefined, 4);
  return new THREE.Mesh(merge([rimGeo, webGeo, hubGeo]), materials.paint(GEAR_COLOR, 0.8, 0.32));
};

/** Screw plug G 1/8 with a hex socket, along local +Z: its outer face flush with the shaft end. */
function oilPlug({ materials }: PartBuildContext): THREE.Object3D {
  const steel = materials.darkSteel();
  const r = OIL.portD / 2 - 0.05;
  const head = 4;
  const face = new THREE.Shape();
  face.absarc(0, 0, r, 0, Math.PI * 2, false);
  const hex = new THREE.Path();
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3;
    const R = OIL.plugHex / Math.sqrt(3);
    if (k === 0) hex.moveTo(R * Math.cos(a), R * Math.sin(a));
    else hex.lineTo(R * Math.cos(a), R * Math.sin(a));
  }
  hex.closePath();
  face.holes.push(hex);
  const top = extrudeCentered(face, head, { bevel: 0.3, curveSegments: 32 }).translate(0, 0, -head / 2);
  const floor = new THREE.CircleGeometry(OIL.plugHex / Math.sqrt(3) + 0.1, 6).translate(0, 0, -head + 0.3);
  const rod = threadedRod(r, OIL.plugL - head, 0.907).rotateX(Math.PI / 2).translate(0, 0, -head - (OIL.plugL - head) / 2);
  return new THREE.Mesh(merge([top, floor, rod]), steel);
}

export function makeParts(j: FitJoint = J0): PartDef[] {
  const fit = `ø${D} H7/${j.cfg.zone}6`;
  return [
    {
      id: 'pedestal',
      fixed: true,
      position: [Z.bearing, 0, 0],
      explode: { offset: [0, -60, 0], order: 4 },
      build: buildPedestal({ ...PEDESTAL, bearing: BEARING, color: PEDESTAL_COLOR }),
      meta: {
        name: L('Лагерна опора с лагер 6210', 'Bearing pedestal with bearing 6210'),
        label: L('Лагерна опора', 'Pedestal'),
        material: L('Сив чугун EN-GJL-250; лагерна стомана', 'Grey cast iron EN-GJL-250; bearing steel'),
        func: L(
          'Носи вала до колелото. Сачменият лагер 6210 (50 × 90 × 20) поема силата от зъбите. Вторият лагер и двигателят са извън картината.',
          'Carries the shaft next to the gear. The ball bearing 6210 (50 × 90 × 20) takes the force from the teeth. The second bearing and the motor are out of the picture.',
        ),
        dims: [
          { label: L('Лагер', 'Bearing'), value: '6210 – 50 × 90 × 20 mm' },
          { label: L('Височина на оста', 'Axis height'), value: `${PEDESTAL.axisH} mm` },
        ],
      },
    },
    {
      id: 'shaft',
      body: 'shaft',
      position: [0, 0, 0],
      explode: { offset: [0, 0, 70], order: 3 },
      approach: [0, 0, 200],
      build: shaft,
      meta: {
        name: L(`Вал ø${D} s6 с маслен канал`, `Shaft ø${D} s6 with an oil duct`),
        label: L('Вал', 'Shaft'),
        material: L('Стомана C45, подобрена; седлото шлифовано', 'Steel C45, quenched and tempered; the seat ground'),
        func: L(
          `Предава момента на колелото само с триене – без шпонка. Седлото ø${D} е с ${j.shaft.lower} … ${j.shaft.upper} µm по-голямо от номинала; раменото ø${SHOULDER_D} определя мястото на колелото. През канала в челото се подава масло за демонтаж.`,
          `Passes the torque to the gear by friction alone – no key. The ø${D} seat is ${j.shaft.lower} … ${j.shaft.upper} µm over the nominal size; the ø${SHOULDER_D} shoulder sets where the gear sits. Oil for taking the gear off goes in through the duct in the end.`,
        ),
        dims: [
          { label: L('Седло', 'Seat'), value: `ø${D} ${j.cfg.zone}6 (+${j.shaft.lower} / +${j.shaft.upper} µm)` },
          { label: L('Маслен канал', 'Oil duct'), value: `ø${OIL.axialD} / ø${OIL.radialD}, G 1/8` },
        ],
      },
    },
    {
      id: 'gear',
      body: 'hub',
      position: [0, 0, 0],
      explode: { offset: [0, 0, 200], order: 2 },
      approach: [0, 0, 130],
      build: gear(j.cfg.hubD),
      meta: {
        name: L(`Цилиндрично зъбно колело m ${GEAR.m}, z ${GEAR.z}`, `Spur gear m ${GEAR.m}, z ${GEAR.z}`),
        label: L('Зъбно колело', 'Gear'),
        material: L('Стомана 42CrMo4, подобрена', 'Steel 42CrMo4, quenched and tempered'),
        func: L(
          `Набито е горещо на вала със сглобка ${fit}: нагрято до около ${Math.round(j.heat / 10) * 10} °C, отворът му пораства и колелото се надява свободно; изстинало, стяга вала с ${Math.round(j.pMin)} … ${Math.round(j.pMax)} MPa.`,
          `Shrunk onto the shaft with the fit ${fit}: heated to about ${Math.round(j.heat / 10) * 10} °C its bore grows and it slides on freely; cooled down, it grips the shaft with ${Math.round(j.pMin)} … ${Math.round(j.pMax)} MPa.`,
        ),
        dims: [
          { label: L('Делителен диаметър', 'Pitch diameter'), value: `ø${GEAR.d} mm, b ${GEAR.b}` },
          { label: L('Главина / отвор', 'Hub / bore'), value: `ø${j.cfg.hubD} × ${HUB_L}, ø${D} H7 (0 / +${j.hole.upper} µm)` },
        ],
      },
    },
    {
      id: 'oilPlug',
      body: 'shaft',
      position: [0, 0, Z.shaftEnd],
      explode: { offset: [0, 0, 260], order: 1 },
      approach: [0, 0, 40],
      build: oilPlug,
      meta: {
        name: L('Тапа G 1/8 с вътрешен шестостен', 'Screw plug G 1/8 with a hex socket'),
        label: L('Тапа', 'Plug'),
        material: L('Стомана 5.8, с уплътнителен лак', 'Steel 5.8, with a sealing compound'),
        func: L(
          `Затваря масления канал в работа. При демонтаж се развива и на нейно място се завива маслената помпа – маслото с около ${j.oilPressure} MPa раздува главината и тя се изплъзва.`,
          `Closes the oil duct in service. To take the gear off it is unscrewed and the oil pump is screwed in instead – oil at about ${j.oilPressure} MPa swells the hub and it slides off.`,
        ),
        dims: [{ label: L('Резба', 'Thread'), value: `G 1/8, ${OIL.plugL} mm, SW ${OIL.plugHex}` }],
      },
    },
  ];
}

export const parts: PartDef[] = makeParts();
