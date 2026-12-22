/**
 * Parts of the bearing arrangement. Fixed: the cast housing with its foot and grease nipples, the two end covers
 * with their bolts and the two radial shaft seals. On the turning shaft body (local +Z = shaft axis = world X): the
 * stepped shaft with two keyways, the retaining ring of bearing A, the inner ring of the roller bearing, the spacer
 * sleeve, the keys and the end plate; the helical pinion is its own body coupled to the shaft. In both bearings
 * the outer ring stands still and the balls or rollers run round with the cage at a little under half the shaft
 * speed, as rolling elements do (cageSpeedRatio).
 *
 * Intended contacts: bearing A between the retaining ring and the collar on the shaft, and between cover A and the
 * housing shoulder in the bore; the inner ring of bearing B between the collar and the sleeve, its outer ring
 * between the housing shoulder and cover B; the pinion between the sleeve and the end plate.
 */
import * as THREE from 'three';
import type { LText, PartBuildContext, PartDef } from '../../core/types';
import type { Pt } from '../../core/involute';
import { buildOilSeal, buildRetainingRing, buildWasher, spurProfile } from '../../components3d';
import { ballBearing, circlePath, extrudeCentered, greaseNipple, hexBolt, keyedBorePath, merge, revolve, ringProfile, roundedRect, steppedShaft } from '../../three/geom';
import { cageSpeedRatio } from '../../core/engineering';
import { helicalGear } from '../helical-bevel/geometry';
import {
  BEARING_A,
  BEARING_B,
  CIRCLIP,
  COUPLING_KEY,
  COVER,
  DIA,
  END_PLATE,
  HOUSING,
  PINION,
  PINION_D,
  PINION_KEY,
  SEAL_A,
  SEAL_B,
  SLEEVE,
  SPAN,
  Z,
  J0,
  zFor,
  type UnitJoint,
} from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
/** Cage speeds as shares of the shaft speed: how fast the balls and the rollers run round. */
export const CAGE_A = cageSpeedRatio(BEARING_A.balls.diameter, BEARING_A.balls.pitchDiameter);
export const CAGE_B = cageSpeedRatio(BEARING_B.rollers.diameter, BEARING_B.rollers.pitchDiameter);
const HOUSING_COLOR = '#56708a';
/** World x of the middle of the housing: the fixed parts are placed there and built round it. */
const XH = (HOUSING.z0 + HOUSING.z1) / 2;

/** A solid of revolution about the world X axis from an (r, x) profile, shifted so that x = x0 is its origin. */
const lathe = (profile: Pt[], x0: number, segments = 96): THREE.BufferGeometry =>
  revolve(profile.map(([r, z]) => [r, z - x0] as Pt), segments).rotateY(Math.PI / 2);

// ------------------------------------------------------------------ Housing

function housing({ materials }: PartBuildContext) {
  const g = new THREE.Group();
  const { R, z0, z1, relief, axisH, baseT, baseW, footW } = HOUSING;
  const rb = HOUSING.bore / 2 + 0.1; // the bore 0.2 mm over the outer ring, only against flicker in the section view
  const rr = relief / 2;
  const tube: Pt[] = [
    [rb + 0.5, z0], [R - 1, z0], [R, z0 + 1], [R, z1 - 1], [R - 1, z1], [rb + 0.5, z1], [rb, z1 - 0.5],
    [rb, Z.collar1], [rr, Z.collar1], [rr, Z.collar0], [rb, Z.collar0], [rb, z0 + 0.5], [rb + 0.5, z0],
  ];
  const paint = materials.paint(HOUSING_COLOR, 0.25, 0.6);
  g.add(new THREE.Mesh(lathe(tube, XH, 112), paint));
  // The foot: a web under the tube and a base plate, extruded along the shaft.
  const s = new THREE.Shape();
  const top = -46; // inside the wall of the tube
  s.moveTo(-baseW / 2, -axisH);
  s.lineTo(baseW / 2, -axisH);
  s.lineTo(baseW / 2, -axisH + baseT);
  s.lineTo(footW / 2, -axisH + baseT);
  s.lineTo(footW / 2, top);
  s.lineTo(-footW / 2, top);
  s.lineTo(-footW / 2, -axisH + baseT);
  s.lineTo(-baseW / 2, -axisH + baseT);
  s.lineTo(-baseW / 2, -axisH);
  const foot = extrudeCentered(s, z1 - z0 - 16, { bevel: 1.2, curveSegments: 8 });
  foot.rotateY(Math.PI / 2);
  g.add(new THREE.Mesh(foot, paint));
  // Four foundation bolts M12 on the base, and a grease nipple over each bearing.
  const steel = materials.steel();
  for (const u of [-1, 1])
    for (const v of [-1, 1]) {
      const head = new THREE.Mesh(hexBolt(18 / Math.sqrt(3), 7.5, { washer: true }), steel);
      head.position.set(v * 40, -axisH + baseT + 3.75, u * (baseW / 2 - 18));
      g.add(head);
    }
  for (const x of [Z.bearingA, Z.bearingB]) {
    const n = new THREE.Mesh(greaseNipple(), materials.paint('#c9a646', 0.9, 0.3));
    n.position.set(x - XH, R - 0.5, 0);
    g.add(n);
  }
  return g;
}

// ------------------------------------------------------------------ End covers and seals

/**
 * An end cover in (r, x): a flange from the housing face outwards, a spigot into the bore that bears on the outer
 * ring, a pocket for the seal on the outside and a clearance bore round the shaft or sleeve. `side` −1 is cover A
 * (left of the housing), +1 cover B.
 */
function coverProfile(side: -1 | 1, pocketR: number, clearR: number): Pt[] {
  const face = side < 0 ? HOUSING.z0 : HOUSING.z1;
  const ring = side < 0 ? Z.bearingA - BEARING_A.B / 2 : Z.bearingB + BEARING_B.B / 2;
  const out = face + side * COVER.t;
  const pocketIn = out - side * SEAL_A.length;
  const R = HOUSING.R;
  const rb = HOUSING.bore / 2;
  // Drawn for cover A (x grows to the right) and mirrored for B by walking it the other way round.
  const pts: Pt[] = [
    [pocketR, out], [R - 1, out], [R, out - side], [R, face], [rb, face], [rb, ring + side * 0.5], [rb - 0.5, ring],
    [COVER.spigotRi, ring], [COVER.spigotRi, face], [clearR, face], [clearR, pocketIn], [pocketR, pocketIn], [pocketR, out],
  ];
  return side < 0 ? pts : pts.reverse();
}

function coverCentre(side: -1 | 1): number {
  return side < 0 ? HOUSING.z0 - COVER.t / 2 : HOUSING.z1 + COVER.t / 2;
}

const cover = (side: -1 | 1, pocketR: number, clearR: number) => ({ materials }: PartBuildContext) => {
  const g = new THREE.Group();
  const xc = coverCentre(side);
  g.add(new THREE.Mesh(lathe(coverProfile(side, pocketR, clearR), xc, 112), materials.paint(HOUSING_COLOR, 0.25, 0.6)));
  // Bolts M8 (heads only, s = 13, k = 5.3) on the outer face.
  const steel = materials.steel();
  const out = side < 0 ? HOUSING.z0 - COVER.t : HOUSING.z1 + COVER.t;
  for (let i = 0; i < COVER.bolts; i++) {
    const a = Math.PI / 4 + (i * 2 * Math.PI) / COVER.bolts;
    const head = new THREE.Mesh(hexBolt(13 / Math.sqrt(3), 5.3), steel);
    head.rotation.z = side < 0 ? Math.PI / 2 : -Math.PI / 2; // its axis along −x for cover A, +x for cover B
    head.position.set(out + side * 2.65 - xc, (COVER.boltPcd / 2) * Math.sin(a), (COVER.boltPcd / 2) * Math.cos(a));
    g.add(head);
  }
  return g;
};

/** Where the seal sits: in the pocket on the outer side of the cover. */
export const sealX = (side: -1 | 1): number =>
  side < 0 ? HOUSING.z0 - COVER.t + SEAL_A.length / 2 : HOUSING.z1 + COVER.t - SEAL_B.length / 2;

/** A radial shaft seal, its lip (the open side) towards the bearing. */
const seal = (side: -1 | 1, s: { d: number; D: number; length: number }) => ({ materials }: PartBuildContext) => {
  const m = buildOilSeal(s, materials);
  m.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
  return m;
};

// ------------------------------------------------------------------ Shaft and the parts on it

const shaft = (Z: ReturnType<typeof zFor>) => ({ materials }: PartBuildContext) => {
  const segs = [
    { z0: Z.shaftStart, z1: Z.step1, r: DIA.coupling / 2 },
    { z0: Z.step1, z1: Z.step2, r: DIA.seal / 2 },
    { z0: Z.step2, z1: Z.groove0, r: DIA.seat / 2 },
    { z0: Z.groove0, z1: Z.groove1, r: DIA.groove / 2 },
    { z0: Z.groove1, z1: Z.collar0, r: DIA.seat / 2 },
    { z0: Z.collar0, z1: Z.collar1, r: DIA.collar / 2 },
    { z0: Z.collar1, z1: Z.step5, r: DIA.seat / 2 },
    { z0: Z.step5, z1: Z.shaftEnd, r: DIA.end / 2 },
  ];
  const keys = [
    { z0: Z.couplingKey0, z1: Z.couplingKey1, b: COUPLING_KEY.b, t1: COUPLING_KEY.t1 },
    { z0: Z.pinionKey0, z1: Z.pinionKey1, b: PINION_KEY.b, t1: PINION_KEY.t1 },
  ];
  // Keyways cut on +X, turned to +Y so that they are on top at rest (as on the drawings); rings every 4 mm for the stress view.
  return new THREE.Mesh(steppedShaft(segs, 1, keys, 4).rotateZ(Math.PI / 2), materials.steel());
};

/** A parallel key built at its height y over the shaft axis (a part of a turning body turns about its own position). */
const key = (k: { b: number; h: number; L: number }, y: number) => ({ materials }: PartBuildContext) =>
  new THREE.Mesh(extrudeCentered(roundedRect(k.b - 0.1, k.h - 0.05, 0.4), k.L - 0.1, { bevel: 0.3, curveSegments: 4 }).translate(0, y, 0), materials.darkSteel());
const keyY = (d: number, k: { t1: number; h: number }): number => d / 2 - k.t1 + k.h / 2;

/** The deep groove ball bearing 6208; its inner ring 0.2 mm over the seat only against flicker in the section view. */
function bearingA({ materials }: PartBuildContext) {
  const b = BEARING_A;
  return ballBearing(b.d + 0.2, b.D, b.B, b.balls.count, b.balls.diameter, { ring: () => materials.bearingSteel(), ball: () => materials.chrome() });
}

/** Radii of the roller bearing NU 208: the inner raceway, the outer raceway and the inside of the outer ring's lips. */
export const NU = {
  innerTrack: (BEARING_B.rollers.pitchDiameter - BEARING_B.rollers.diameter) / 2,
  outerTrack: (BEARING_B.rollers.pitchDiameter + BEARING_B.rollers.diameter) / 2,
  lip: (BEARING_B.rollers.pitchDiameter + BEARING_B.rollers.diameter) / 2 - 4,
};

/** NU 208 outer ring (two lips that guide the rollers) and the rollers: one unit, it goes into the housing bore. */
function bearingB({ materials }: PartBuildContext) {
  const b = BEARING_B;
  const R = b.D / 2;
  const h = b.B / 2;
  const l = b.rollers.length / 2 + 0.2;
  const ring: Pt[] = [
    [NU.lip + 0.5, -h], [R - 0.6, -h], [R, -h + 0.6], [R, h - 0.6], [R - 0.6, h], [NU.lip + 0.5, h], [NU.lip, h - 0.5],
    [NU.lip, l], [NU.outerTrack, l], [NU.outerTrack, -l], [NU.lip, -l], [NU.lip, -h + 0.5], [NU.lip + 0.5, -h],
  ];
  const g = new THREE.Group();
  const outer = new THREE.Mesh(revolve(ring, 96), materials.bearingSteel());
  outer.name = 'outer';
  const w = b.rollers.diameter / 2;
  const z = b.rollers.length / 2;
  const c = 0.6;
  const one: Pt[] = [[0, -z], [w - c, -z], [w, -z + c], [w, z - c], [w - c, z], [0, z]];
  const rollers = new THREE.Mesh(
    merge(Array.from({ length: b.rollers.count }, (_, i) => {
      const a = (2 * Math.PI * i) / b.rollers.count;
      const p = b.rollers.pitchDiameter / 2;
      return revolve(one, 20).translate(p * Math.cos(a), p * Math.sin(a), 0);
    })),
    materials.chrome(),
  );
  rollers.name = 'rollers';
  g.add(outer, rollers);
  return g;
}

/** NU 208 inner ring: a plain cylinder without lips, so the shaft can slide under the rollers. */
function innerB({ materials }: PartBuildContext) {
  const m = new THREE.Mesh(revolve(ringProfile(BEARING_B.d / 2 + 0.1, NU.innerTrack - 0.05, -BEARING_B.B / 2, BEARING_B.B / 2, 0.6), 96), materials.bearingSteel());
  m.name = 'inner';
  return m;
}

function circlip({ materials }: PartBuildContext) {
  const ring = buildRetainingRing({ d: CIRCLIP.d + 0.2, D: CIRCLIP.D, length: CIRCLIP.t, gapRad: 0.5, holeD: 2 }, materials);
  ring.rotation.z = -Math.PI / 2;
  return ring;
}

const sleeve = (length: number) => ({ materials }: PartBuildContext) => buildWasher({ d: SLEEVE.d, D: SLEEVE.D, length }, materials);

/** A deep groove ball bearing 6208 at B instead of the roller bearing (the lab): outer ring with balls, or the inner ring alone. */
function ballAtB(keep: 'inner' | 'outer') {
  return (ctx: PartBuildContext) => {
    const b = bearingA(ctx);
    if (keep === 'inner') {
      const inner = b.getObjectByName('inner')!;
      inner.removeFromParent();
      return inner;
    }
    b.getObjectByName('inner')?.removeFromParent();
    return b;
  };
}

/** Transverse module and pressure angle of the helical pinion, and the twist of its teeth along the width (rad/mm). */
export const MT = PINION.mn / Math.cos((PINION.beta * Math.PI) / 180);
export const ALPHA_T = (Math.atan(Math.tan((PINION.alphaDeg * Math.PI) / 180) / Math.cos((PINION.beta * Math.PI) / 180)) * 180) / Math.PI;
const TWIST = Math.tan((PINION.beta * Math.PI) / 180) / (PINION_D / 2);

/** The helical pinion with a ø35 bore and a keyway, its keyway turned to the top like the shaft's. */
function pinion({ materials }: PartBuildContext) {
  const outline = spurProfile({ m: MT, z: PINION.z, b: PINION.b, alphaDeg: ALPHA_T });
  const geo = helicalGear(outline, PINION.b, TWIST, [keyedBorePath(DIA.end / 2 + 0.1, PINION_KEY.b + 0.2, PINION_KEY.t2 + 0.2)]).rotateZ(Math.PI / 2);
  return new THREE.Mesh(geo, materials.paint('#c59349', 0.8, 0.32));
}

/** End plate ø50 × 6 and its screw M10 (head s 16, k 6.4) on the shaft end. */
function endPlate({ materials }: PartBuildContext) {
  const g = new THREE.Group();
  const plate = new THREE.Shape();
  plate.absarc(0, 0, END_PLATE.D / 2, 0, Math.PI * 2, false);
  plate.holes.push(circlePath(END_PLATE.screw / 2 + 0.5));
  g.add(new THREE.Mesh(extrudeCentered(plate, END_PLATE.t, { bevel: 0.5, curveSegments: 48 }), materials.steel()));
  const head = new THREE.Mesh(hexBolt(16 / Math.sqrt(3), 6.4), materials.darkSteel());
  head.rotation.x = Math.PI / 2;
  head.position.z = END_PLATE.t / 2 + 3.2;
  g.add(head);
  return g;
}

// ------------------------------------------------------------------ Part list

/** Bearing B when the lab puts a second 6208 there. */
function ballBMeta(j: UnitJoint): PartDef['meta'] {
  return {
    name: L('Сачмен лагер 6208 на място B – външен пръстен със сачмите', 'Ball bearing 6208 at B – outer ring with the balls'),
    label: L('Лагер B', 'Bearing B'),
    material: L('Лагерна стомана 100Cr6', 'Bearing steel 100Cr6'),
    func: L(
      `Сачмите се допират в точка и носят по-малко: под R_B = ${Math.round(j.RB)} N този лагер живее само ${Math.round(j.B.L10h)} h. Освен това не плава – валът няма къде да се удължи.`,
      `Balls touch at a point and carry less: under R_B = ${Math.round(j.RB)} N this bearing lasts only ${Math.round(j.B.L10h)} h. It does not float either – the shaft has nowhere to grow.`,
    ),
    dims: [
      { label: L('d × D × B', 'd × D × B'), value: `${BEARING_A.d} × ${BEARING_A.D} × ${BEARING_A.B} mm` },
      { label: L('C / C0', 'C / C0'), value: `${BEARING_A.C / 1000} / ${BEARING_A.C0 / 1000} kN` },
    ],
  };
}

const coverMeta = (side: -1 | 1): PartDef['meta'] => ({
  name: side < 0 ? L('Капак A с уплътнение', 'Cover A with seal') : L('Капак B с уплътнение', 'Cover B with seal'),
  label: side < 0 ? L('Капак A', 'Cover A') : L('Капак B', 'Cover B'),
  material: L('Сив чугун EN-GJL-250; болтове 4 × M8 – 8.8', 'Grey cast iron EN-GJL-250; bolts 4 × M8 – 8.8'),
  func:
    side < 0
      ? L(
          'Издатината му натиска външния пръстен на лагер A към рамото на корпуса – така лагер A държи вала по оста. Осовата сила на колелото минава през него и болтовете му.',
          'Its spigot presses the outer ring of bearing A against the housing shoulder – that is how bearing A holds the shaft axially. The axial force of the pinion goes through it and its bolts.',
        )
      : L(
          'Държи външния пръстен на ролковия лагер към рамото на корпуса. Плаването е вътре в лагера: вътрешният пръстен се плъзга под ролките.',
          'Holds the outer ring of the roller bearing against the housing shoulder. The float is inside the bearing: the inner ring slides under the rollers.',
        ),
  dims: [
    { label: L('Издатина', 'Spigot'), value: `ø${HOUSING.bore} × ${COVER.spigot} mm` },
    { label: L('Болтове', 'Bolts'), value: '4 × M8, 25 N·m' },
  ],
});

export function makeParts(j: UnitJoint): PartDef[] {
  const Z = zFor(j.cfg.c);
  const ball = j.cfg.bearingB === 'ball';
  return [
    {
      id: 'housing',
      fixed: true,
      position: [XH, 0, 0],
      explode: { offset: [0, -50, 0], order: 12 },
      build: housing,
      meta: {
        name: L('Лагерен корпус', 'Bearing housing'),
        label: L('Корпус', 'Housing'),
        material: L('Сив чугун EN-GJL-250', 'Grey cast iron EN-GJL-250'),
        func: L(
          'Държи двата лагера на една ос. Отворите ø80 H7 са обработени с едно установяване, за да са съосни; рамената между тях са упорите на външните пръстени.',
          'Holds the two bearings on one axis. The ø80 H7 bores are machined in one setting so that they line up; the shoulders between them stop the outer rings.',
        ),
        dims: [
          { label: L('Отвори', 'Bores'), value: `ø${HOUSING.bore} H7` },
          { label: L('Височина на оста', 'Axis height'), value: `${HOUSING.axisH} mm` },
        ],
      },
    },
    {
      id: 'bearingB',
      body: 'shaft',
      spin: ball ? { outer: 0, balls: CAGE_A } : { outer: 0, rollers: CAGE_B },
      position: [0, 0, Z.bearingB],
      explode: { offset: [0, 0, 150], order: 9 },
      build: ball ? ballAtB('outer') : bearingB,
      meta: ball ? ballBMeta(j) : {
        name: L('Ролков лагер NU 208 – външен пръстен с ролките (B)', 'Roller bearing NU 208 – outer ring with rollers (B)'),
        label: L('Лагер B', 'Bearing B'),
        material: L('Лагерна стомана 100Cr6', 'Bearing steel 100Cr6'),
        func: L(
          `Плаващата опора. Носи най-голямата реакция R_B = ${Math.round(j.RB)} N – ролките се допират по линия и носят почти двойно повече от сачмите. Бордовете на външния пръстен водят ролките.`,
          `The floating support. It carries the largest reaction R_B = ${Math.round(j.RB)} N – rollers touch along a line and carry nearly twice as much as balls. The lips of the outer ring guide the rollers.`,
        ),
        dims: [
          { label: L('d × D × B', 'd × D × B'), value: `${BEARING_B.d} × ${BEARING_B.D} × ${BEARING_B.B} mm` },
          { label: L('C / C0', 'C / C0'), value: `${BEARING_B.C / 1000} / ${BEARING_B.C0 / 1000} kN` },
        ],
      },
    },
    {
      id: 'coverB',
      position: [coverCentre(1), 0, 0],
      explode: { offset: [190, 0, 0], order: 8 },
      build: cover(1, SEAL_B.D / 2, SEAL_B.d / 2 + 0.8),
      meta: coverMeta(1),
    },
    {
      id: 'sealB',
      position: [sealX(1), 0, 0],
      explode: { offset: [230, 0, 0], order: 7 },
      build: seal(1, SEAL_B),
      meta: {
        name: L(`Радиално уплътнение ${SEAL_B.d} × ${SEAL_B.D} × ${SEAL_B.length}`, `Radial shaft seal ${SEAL_B.d} × ${SEAL_B.D} × ${SEAL_B.length}`),
        label: L('Уплътнение B', 'Seal B'),
        material: L('NBR с пружина, метален пръстен', 'NBR with a garter spring, metal case'),
        func: L('Пази грестта вътре и праха навън. Устната му лежи върху втулката, не върху вала – износената втулка се сменя евтино.', 'Keeps the grease in and the dirt out. Its lip runs on the sleeve, not on the shaft – a worn sleeve is cheap to replace.'),
        dims: [{ label: L('Размер', 'Size'), value: `${SEAL_B.d} × ${SEAL_B.D} × ${SEAL_B.length} mm` }],
      },
    },
    {
      id: 'shaft',
      body: 'shaft',
      position: [0, 0, 0],
      explode: { offset: [0, 90, 0], order: 11 },
      build: shaft(Z),
      meta: {
        name: L('Стъпаловиден вал', 'Stepped shaft'),
        label: L('Вал', 'Shaft'),
        material: L('Стомана C45, подобрена', 'Steel C45, quenched and tempered'),
        func: L(
          'Предава момента от съединителя (вляво) към зъбното колело (вдясно, на конзола). Рамото ø48 е упорът на двата вътрешни пръстена.',
          'Passes the torque from the coupling (left) to the pinion (right, on the overhang). The ø48 collar is the stop of both inner rings.',
        ),
        dims: [
          { label: L('Лагерни шийки', 'Bearing seats'), value: `ø${DIA.seat} k5` },
          { label: L('Дължина', 'Length'), value: `${Z.shaftEnd - Z.shaftStart} mm` },
        ],
      },
    },
    {
      id: 'innerB',
      body: 'shaft',
      position: [0, 0, Z.bearingB],
      explode: { offset: [0, 90, 110], order: 6 },
      build: ball ? ballAtB('inner') : innerB,
      meta: ball ? {
        name: L('Вътрешен пръстен на 6208 (B)', 'Inner ring of the 6208 (B)'),
        label: L('Вътрешен пръстен B', 'Inner ring B'),
        material: L('Лагерна стомана 100Cr6', 'Bearing steel 100Cr6'),
        func: L(
          'Има канал за сачмите, така че лагерът не позволява на вала да се плъзга: двете опори стават неподвижни и топлинното удължение натоварва лагерите по оста.',
          'It has a groove for the balls, so the bearing does not let the shaft slide: both supports become locating ones and the thermal growth loads the bearings axially.',
        ),
        dims: [{ label: L('Сглобка', 'Fit'), value: `ø${BEARING_A.d} k5` }],
      } : {
        name: L('Вътрешен пръстен на NU 208', 'Inner ring of the NU 208'),
        label: L('Вътрешен пръстен B', 'Inner ring B'),
        material: L('Лагерна стомана 100Cr6', 'Bearing steel 100Cr6'),
        func: L(
          'Гладък цилиндър без бордове: валът с него се плъзга под ролките, когато се удължи при загряване. Затова лагерът е разглобяем и пръстенът се монтира отделно.',
          'A plain cylinder without lips: the shaft slides with it under the rollers when it grows as it warms. That is why the bearing comes apart and this ring is fitted on its own.',
        ),
        dims: [{ label: L('Сглобка', 'Fit'), value: `ø${BEARING_B.d} k5` }],
      },
    },
    {
      id: 'bearingA',
      body: 'shaft',
      spin: { outer: 0, balls: CAGE_A },
      position: [0, 0, Z.bearingA],
      explode: { offset: [0, 90, -140], order: 5 },
      build: bearingA,
      meta: {
        name: L('Сачмен лагер 6208 (A)', 'Ball bearing 6208 (A)'),
        label: L('Лагер A', 'Bearing A'),
        material: L('Лагерна стомана 100Cr6', 'Bearing steel 100Cr6'),
        func: L(
          `Неподвижната опора: двата му пръстена са хванати от двете страни, така че той държи вала по оста и носи цялата осова сила F_a = ${Math.round(j.Fa)} N заедно с реакцията R_A = ${Math.round(j.RA)} N.`,
          `The locating support: both its rings are held on both sides, so it holds the shaft axially and carries the whole axial force F_a = ${Math.round(j.Fa)} N together with the reaction R_A = ${Math.round(j.RA)} N.`,
        ),
        dims: [
          { label: L('d × D × B', 'd × D × B'), value: `${BEARING_A.d} × ${BEARING_A.D} × ${BEARING_A.B} mm` },
          { label: L('C / C0', 'C / C0'), value: `${BEARING_A.C / 1000} / ${BEARING_A.C0 / 1000} kN` },
        ],
      },
    },
    {
      id: 'circlip',
      body: 'shaft',
      position: [0, 0, (Z.groove0 + Z.groove1) / 2],
      explode: { offset: [0, 90, -175], order: 4 },
      build: circlip,
      meta: {
        name: L('Осигурителен пръстен DIN 471 – 40 × 1,75', 'Retaining ring DIN 471 – 40 × 1.75'),
        label: L('Пръстен', 'Retaining ring'),
        material: L('Пружинна стомана', 'Spring steel'),
        func: L(
          'Държи вътрешния пръстен на лагер A към рамото. Осовата сила сочи към рамото, но при обратно въртене тя се обръща – тогава я носи пръстенът.',
          'Holds the inner ring of bearing A against the collar. The axial force points at the collar, but it turns round when the shaft runs backwards – then the ring carries it.',
        ),
        dims: [{ label: L('Канал', 'Groove'), value: `ø${DIA.groove} × 1,85 mm` }],
      },
    },
    {
      id: 'coverA',
      position: [coverCentre(-1), 0, 0],
      explode: { offset: [-170, 0, 0], order: 3 },
      build: cover(-1, SEAL_A.D / 2, SEAL_A.d / 2 + 0.8),
      meta: coverMeta(-1),
    },
    {
      id: 'sealA',
      position: [sealX(-1), 0, 0],
      explode: { offset: [-205, 0, 0], order: 2 },
      build: seal(-1, SEAL_A),
      meta: {
        name: L(`Радиално уплътнение ${SEAL_A.d} × ${SEAL_A.D} × ${SEAL_A.length}`, `Radial shaft seal ${SEAL_A.d} × ${SEAL_A.D} × ${SEAL_A.length}`),
        label: L('Уплътнение A', 'Seal A'),
        material: L('NBR с пружина, метален пръстен', 'NBR with a garter spring, metal case'),
        func: L('Устната му, притисната от пружината, лежи върху шийката ø35 и не пуска грестта навън.', 'Its lip, pressed by the spring, runs on the ø35 journal and keeps the grease in.'),
        dims: [{ label: L('Размер', 'Size'), value: `${SEAL_A.d} × ${SEAL_A.D} × ${SEAL_A.length} mm` }],
      },
    },
    {
      id: 'couplingKey',
      body: 'shaft',
      position: [0, 0, (Z.couplingKey0 + Z.couplingKey1) / 2],
      explode: { offset: [0, 130, -40], order: 1 },
      build: key(COUPLING_KEY, keyY(DIA.coupling, COUPLING_KEY)),
      meta: {
        name: L(`Шпонка B ${COUPLING_KEY.b} × ${COUPLING_KEY.h} × ${COUPLING_KEY.L}`, `Key B ${COUPLING_KEY.b} × ${COUPLING_KEY.h} × ${COUPLING_KEY.L}`),
        label: L('Шпонка на съединителя', 'Coupling key'),
        material: L('Стомана C45+C', 'Steel C45+C'),
        func: L('Предава момента от главината на съединителя на вала.', 'Passes the torque from the coupling hub to the shaft.'),
        dims: [{ label: L('b × h × L', 'b × h × L'), value: `${COUPLING_KEY.b} × ${COUPLING_KEY.h} × ${COUPLING_KEY.L} mm` }],
      },
    },
    {
      id: 'sleeve',
      body: 'shaft',
      position: [0, 0, (Z.step5 + Z.sleeve1) / 2],
      explode: { offset: [0, 90, 150], order: 5 },
      build: sleeve(Z.sleeve1 - Z.step5),
      meta: {
        name: L('Дистанционна втулка', 'Spacer sleeve'),
        label: L('Втулка', 'Sleeve'),
        material: L('Стомана C45, закалена и шлифована', 'Steel C45, hardened and ground'),
        func: L(
          'Държи вътрешния пръстен на лагер B към рамото и колелото на място. По нея лежи уплътнението на капак B.',
          'Holds the inner ring of bearing B against the collar and the pinion in place. The seal of cover B runs on it.',
        ),
        dims: [{ label: L('Размери', 'Size'), value: `ø${SLEEVE.D} × ø${DIA.end} × ${Z.sleeve1 - Z.step5} mm` }],
      },
    },
    {
      id: 'pinionKey',
      body: 'shaft',
      position: [0, 0, (Z.pinionKey0 + Z.pinionKey1) / 2],
      explode: { offset: [0, 150, 160], order: 3 },
      build: key(PINION_KEY, keyY(DIA.end, PINION_KEY)),
      meta: {
        name: L(`Шпонка B ${PINION_KEY.b} × ${PINION_KEY.h} × ${PINION_KEY.L}`, `Key B ${PINION_KEY.b} × ${PINION_KEY.h} × ${PINION_KEY.L}`),
        label: L('Шпонка на колелото', 'Pinion key'),
        material: L('Стомана C45+C', 'Steel C45+C'),
        func: L('Предава момента от вала на зъбното колело.', 'Passes the torque from the shaft to the pinion.'),
        dims: [{ label: L('b × h × L', 'b × h × L'), value: `${PINION_KEY.b} × ${PINION_KEY.h} × ${PINION_KEY.L} mm` }],
      },
    },
    {
      id: 'pinion',
      body: 'pinion',
      position: [0, 0, Z.pinion],
      explode: { offset: [0, 90, 200], order: 2 },
      build: pinion,
      meta: {
        name: L(`Косозъбо колело mn ${PINION.mn}, z ${PINION.z}, β ${PINION.beta}°`, `Helical pinion mn ${PINION.mn}, z ${PINION.z}, β ${PINION.beta}°`),
        label: L('Зъбно колело', 'Pinion'),
        material: L('Стомана 18CrNiMo7-6, циментирана', 'Steel 18CrNiMo7-6, case hardened'),
        func: L(
          `Косите зъби дават освен тангенциалната и радиалната сила и осова F_a = Ft · tan β = ${Math.round(j.Fa)} N. Колелото е на конзола – затова лагер B носи повече от цялата сила на зъбите.`,
          `Helical teeth give an axial force F_a = Ft · tan β = ${Math.round(j.Fa)} N besides the tangential and the radial one. The pinion is overhung – that is why bearing B carries more than the whole tooth force.`,
        ),
        dims: [
          { label: L('Делителен диаметър', 'Pitch diameter'), value: `ø${PINION_D.toFixed(1)} mm` },
          { label: L('Отвор', 'Bore'), value: `ø${DIA.end} H7, ${PINION_KEY.b} JS9` },
        ],
      },
    },
    {
      id: 'endPlate',
      body: 'shaft',
      position: [0, 0, Z.pinion1 + END_PLATE.t / 2],
      explode: { offset: [0, 90, 240], order: 1 },
      build: endPlate,
      meta: {
        name: L('Притискаща шайба с болт M10', 'End plate with an M10 screw'),
        label: L('Шайба', 'End plate'),
        material: L('Стомана S355; болт 8.8', 'Steel S355; screw 8.8'),
        func: L(
          'Затваря осовата верига на вала: притиска колелото, втулката и вътрешния пръстен на лагер B към рамото. Краят на вала е 0,5 mm по-къс от колелото, за да притиска шайбата колелото, а не вала.',
          'Closes the axial chain on the shaft: presses the pinion, the sleeve and the inner ring of bearing B against the collar. The shaft end is 0.5 mm short of the pinion face so that the plate clamps the pinion, not the shaft.',
        ),
        dims: [{ label: L('Болт', 'Screw'), value: 'M10 × 25, 49 N·m' }],
      },
    },
  ];
}

export const parts = makeParts(J0);
/** For the drawings and tests: the span the fixed parts cover along the shaft. */
export const HOUSING_SPAN = { x0: HOUSING.z0 - COVER.t, x1: HOUSING.z1 + COVER.t, span: SPAN };
