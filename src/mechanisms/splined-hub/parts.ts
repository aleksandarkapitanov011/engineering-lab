/**
 * Parts of the splined joint. Fixed, in the world frame: the cast wall of the gearbox with its two ball bearings
 * 6208, the fork rail and the shift fork. On the first shaft body (local +Z = world X): the splined shaft and the end
 * washer with its screw; on a body of its own ('hub', coupled to the shaft) the sliding gear, so that it can slide
 * along the spline; on the second shaft body ('out', at local x = +A) the shaft with its key and retaining ring and the
 * mating gear.
 *
 * Intended contacts: the journals in the bearings, the hub on the spline (its profile drawn 0.1 mm larger on every
 * side so that the faces do not flicker – the real clearances are tens of µm), the fork yoke in the groove of the
 * collar (0.4 mm clear of its bottom, 0.5 mm of each flank), the fork boss on the rail, the rail in the wall, the
 * mating gear on its seat against the shoulder, the teeth of the two gears in mesh.
 */
import * as THREE from 'three';
import type { LText, PartBuildContext, PartDef } from '../../core/types';
import type { Pt } from '../../core/involute';
import { gearOutline, matingPhase } from '../../core/involute';
import { splineShape } from '../../components3d';
import { ballBearing, circlePath, creased, extrudeCentered, hexBolt, keyedBorePath, merge, revolve, ringProfile, roundedRect, shapeFromPoints } from '../../three/geom';
import {
  A,
  BEARING,
  COLLAR,
  FORK,
  GEAR1,
  GEAR2,
  GEAR_STEEL,
  HUB_L,
  HUB_Z,
  J0,
  RAIL,
  SHAFT_STEEL,
  SHOULDER2_D,
  SHOULDER_D,
  SPLINE,
  TOL,
  TRAVEL,
  WALL,
  WASHER,
  Z,
  Z2,
  type SplineJoint,
} from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const WALL_COLOR = '#4f6f8f';
const GEAR1_COLOR = '#8a949e';
const GEAR2_COLOR = '#76808a';
const FORK_COLOR = '#b5603a';
/** The hub's spline drawn 0.1 mm over the shaft's on every side. */
const GAP = 0.1;
const SPEC = { rootD: SPLINE.d, tipD: SPLINE.D, teeth: SPLINE.N, toothWidth: SPLINE.B };
/** The key of the second shaft, 12 × 8 for ø40 (DIN 6885), 20 long. */
const KEY2 = { b: 12, h: 8, t1: 5, t2: 3.3, L: 20 };
/** The fork's x (world) when the gear is in mesh: the middle of the groove. */
export const FORK_X = Z.engaged + HUB_Z.groove;

/** Turns a geometry built along local +Z (an axis of revolution) onto the world X axis. */
const toX = (g: THREE.BufferGeometry): THREE.BufferGeometry => g.rotateY(Math.PI / 2);

/** Round part of the first shaft (r, z): the drive end and the journal ø40, the shoulder ø50; the spline is extruded. */
export function shaftProfile(): Pt[] {
  const r = BEARING.d / 2;
  const rs = SHOULDER_D / 2;
  return [
    [0, Z.driveEnd],
    [r - 1.5, Z.driveEnd],
    [r, Z.driveEnd + 1.5],
    [r, Z.shoulder0],
    [rs - 1, Z.shoulder0],
    [rs, Z.shoulder0 + 1],
    [rs, Z.splineStart],
    [0, Z.splineStart],
  ];
}

function shaft({ materials }: PartBuildContext): THREE.Object3D {
  const len = Z.splineEnd - Z.splineStart;
  // Split every 8 mm along its length, so that the stress view can paint the hand-over of the torque along the hub.
  const spline = extrudeCentered(splineShape({ ...SPEC, length: len }, 0), len, { steps: 14 }).translate(0, 0, (Z.splineStart + Z.splineEnd) / 2);
  return new THREE.Mesh(merge([revolve(shaftProfile(), 64, undefined, 4), creased(spline, 30)]), materials.steel());
}

/** The sliding gear: the toothed part and the collar with the fork groove, all with the spline bore. */
function gear1({ materials }: PartBuildContext): THREE.Object3D {
  const bore = () => splineShape({ ...SPEC, length: 1 }, GAP);
  const teeth = shapeFromPoints(gearOutline({ m: GEAR1.m, z: GEAR1.z, alphaDeg: GEAR1.alphaDeg, backlash: 0.1, phase: 0 }));
  teeth.holes.push(bore());
  const disc = (r: number, z0: number, z1: number): THREE.BufferGeometry => {
    const s = new THREE.Shape();
    s.absarc(0, 0, r, 0, Math.PI * 2, false);
    s.holes.push(bore());
    return extrudeCentered(s, z1 - z0, { bevel: 0.5, curveSegments: 72 }).translate(0, 0, (z0 + z1) / 2);
  };
  const g0 = HUB_Z.groove - COLLAR.grooveW / 2;
  const g1 = HUB_Z.groove + COLLAR.grooveW / 2;
  const geo = merge([
    extrudeCentered(teeth, GEAR1.b, { bevel: 0.5 }).translate(0, 0, (HUB_Z.start + HUB_Z.teethEnd) / 2),
    disc(COLLAR.D / 2, HUB_Z.teethEnd, g0),
    disc(COLLAR.grooveD / 2, g0, g1),
    disc(COLLAR.D / 2, g1, HUB_Z.end),
  ]);
  return new THREE.Mesh(creased(geo, 30), materials.paint(GEAR1_COLOR, 0.8, 0.3));
}

/** The end washer ø56 × 5 and its screw M10 (head 16 across flats), seen from the end of the shaft. */
function washer({ materials }: PartBuildContext): THREE.Object3D {
  const plate = revolve(ringProfile(WASHER.screw / 2 + 0.5, WASHER.D / 2, 0, WASHER.t, 0.6), 64);
  const head = hexBolt(16 / Math.sqrt(3), 6.4).rotateX(Math.PI / 2).translate(0, 0, WASHER.t + 3.2);
  return new THREE.Mesh(merge([plate, head]), materials.darkSteel());
}

/** The second shaft with its shoulder, the key in the seat and the retaining ring at the end of the gear. */
function shaft2({ materials }: PartBuildContext): THREE.Object3D {
  const r = BEARING.d / 2;
  const rs = SHOULDER2_D / 2;
  const prof: Pt[] = [
    [0, Z2.driveEnd],
    [r - 1.5, Z2.driveEnd],
    [r, Z2.driveEnd + 1.5],
    [r, Z.shoulder0],
    [rs - 1, Z.shoulder0],
    [rs, Z.shoulder0 + 1],
    [rs, Z2.shoulder1],
    [r, Z2.shoulder1],
    [r, Z2.ring],
    [r - 1, Z2.ring],
    [r - 1, Z2.ring + 1.85],
    [r, Z2.ring + 1.85],
    [r, Z2.end - 1],
    [r - 1, Z2.end],
    [0, Z2.end],
  ];
  const key = extrudeCentered(roundedRect(KEY2.h, KEY2.b, 0.6), KEY2.L, { bevel: 0.4, curveSegments: 4 }).translate(r - KEY2.t1 + KEY2.h / 2, 0, Z2.shoulder1 + 2 + KEY2.L / 2);
  const g = new THREE.Group();
  g.add(new THREE.Mesh(revolve(prof, 64, undefined, 4), materials.steel()));
  g.add(new THREE.Mesh(creased(key, 30), materials.darkSteel()));
  // The retaining ring DIN 471 for ø40 (1.75 thick), in its groove, standing out 3.5 mm.
  const ring = revolve(ringProfile(r - 0.9, r + 3.5, Z2.ring + 0.05, Z2.ring + 1.8, 0.3), 64);
  g.add(new THREE.Mesh(ring, materials.darkSteel()));
  return g;
}

function gear2({ materials }: PartBuildContext): THREE.Object3D {
  const s = shapeFromPoints(gearOutline({ m: GEAR2.m, z: GEAR2.z, alphaDeg: GEAR2.alphaDeg, backlash: 0.1, phase: matingPhase(GEAR2.z) }));
  s.holes.push(keyedBorePath(GEAR2.boreD / 2 + 0.05, KEY2.b + 0.1, KEY2.t2));
  const geo = extrudeCentered(s, GEAR2.b, { bevel: 0.5, curveSegments: 72 }).translate(0, 0, Z2.shoulder1 + GEAR2.b / 2);
  return new THREE.Mesh(creased(geo, 30), materials.paint(GEAR2_COLOR, 0.8, 0.32));
}

/**
 * The cast wall in the plane x −20 … 0: a plate with the two bearing bosses, the rail bore and a foot. Its shape is
 * drawn in (u, v) = (−world z, world y), the frame the shaft bodies use, and turned onto the world X axis.
 */
function wall({ materials }: PartBuildContext): THREE.Object3D {
  const g = new THREE.Group();
  const paint = materials.paint(WALL_COLOR, 0.25, 0.6);
  const u0 = -WALL.zMax;
  const u1 = -WALL.zMin;
  const s = new THREE.Shape();
  const rc = 18;
  s.moveTo(u0, WALL.yMin + WALL.footT);
  s.lineTo(u1, WALL.yMin + WALL.footT);
  s.lineTo(u1, WALL.yMax - rc);
  s.absarc(u1 - rc, WALL.yMax - rc, rc, 0, Math.PI / 2, false);
  s.lineTo(u0 + rc, WALL.yMax);
  s.absarc(u0 + rc, WALL.yMax - rc, rc, Math.PI / 2, Math.PI, false);
  s.lineTo(u0, WALL.yMin + WALL.footT);
  for (const u of [0, A]) s.holes.push(circlePath(BEARING.D / 2, u, 0));
  s.holes.push(circlePath(RAIL.d / 2, 0, RAIL.y));
  const plate = extrudeCentered(s, WALL.t, { bevel: 1, curveSegments: 48 }).translate(0, 0, -WALL.t / 2);
  const parts = [plate];
  // The bosses round the bearings stand 3 mm out of both faces.
  for (const u of [0, A]) {
    parts.push(revolve(ringProfile(BEARING.D / 2, WALL.boss / 2, -WALL.t / 2 - 3 - WALL.t / 2, WALL.t / 2 + 3 - WALL.t / 2, 1.5), 72).translate(u, 0, 0));
  }
  // The boss of the rail bore.
  parts.push(revolve(ringProfile(RAIL.d / 2, 15, -WALL.t - 6, 6, 1), 40).translate(0, RAIL.y, 0));
  // The foot along the bottom, out to the gear side, with four bolt holes.
  const foot = new THREE.Shape();
  foot.moveTo(u0, -WALL.t);
  foot.lineTo(u1, -WALL.t);
  foot.lineTo(u1, WALL.footW - WALL.t);
  foot.lineTo(u0, WALL.footW - WALL.t);
  foot.lineTo(u0, -WALL.t);
  for (const u of [u0 + 25, u1 - 25]) for (const w of [-8, WALL.footW - WALL.t - 12]) foot.holes.push(circlePath(6.5, u, w));
  // The foot is drawn in (u, z) and stood on its edge: extruded along y.
  parts.push(extrudeCentered(foot, WALL.footT, { bevel: 0.8, curveSegments: 24 }).rotateX(Math.PI / 2).translate(0, WALL.yMin + WALL.footT / 2, 0));
  // Two low ribs between the foot and the plate under the shafts, clear of the teeth above them.
  for (const u of [0, A]) {
    const rib = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(WALL.footW - WALL.t - 2, 0), new THREE.Vector2(0, 16)]);
    parts.push(extrudeCentered(rib, 10, { bevel: 0.5 }).rotateY(-Math.PI / 2).translate(u, WALL.yMin + WALL.footT, 0));
  }
  // Built with +w as world +x: the plate is w −20 … 0, the gears on +w.
  // rotateY(π/2) takes (u, v, w) to world (w, v, −u).
  const geo = merge(parts).rotateY(Math.PI / 2);
  g.add(new THREE.Mesh(geo, paint));
  for (const u of [0, A]) {
    const brg = ballBearing(BEARING.d + 0.2, BEARING.D, BEARING.B, BEARING.balls, BEARING.ballD, { ring: () => materials.steel(), ball: () => materials.steel() });
    brg.rotation.y = Math.PI / 2;
    brg.position.set(Z.bearing, 0, -u);
    g.add(brg);
  }
  return g;
}

/** The fork rail ø16, ground, with a detent notch for each of the two positions of the fork. */
function rail({ materials }: PartBuildContext): THREE.Object3D {
  const r = RAIL.d / 2;
  const z0 = -WALL.t - 6;
  const prof: Pt[] = [[0, z0], [r, z0]];
  for (const x of [FORK_X, FORK_X + TRAVEL].map((v) => v + FORK.bossL / 2 - 6)) {
    prof.push([r, x - RAIL.notch], [r - RAIL.notch * 0.6, x], [r, x + RAIL.notch]);
  }
  prof.push([r, RAIL.x1 - 1], [r - 1, RAIL.x1], [0, RAIL.x1]);
  return new THREE.Mesh(toX(revolve(prof, 40)).translate(0, RAIL.y, 0), materials.steel());
}

/** The shift fork: a boss on the rail with the detent plug on top, an arm and the half ring in the groove. */
function fork({ materials }: PartBuildContext): THREE.Object3D {
  const yoke = new THREE.Shape();
  yoke.absarc(0, 0, FORK.yokeR1, 0, Math.PI, false);
  yoke.lineTo(-FORK.yokeR0, 0);
  yoke.absarc(0, 0, FORK.yokeR0, Math.PI, 0, true);
  yoke.lineTo(FORK.yokeR1, 0);
  // The arm from inside the yoke up into the wall of the boss, short of its bore.
  const a0 = FORK.yokeR1 - 6;
  const a1 = RAIL.y - RAIL.d / 2 - 3;
  const arm = roundedRect(FORK.armW, a1 - a0, 2);
  const parts = [
    extrudeCentered(yoke, FORK.yokeT, { bevel: 0.6, curveSegments: 48 }),
    extrudeCentered(arm, FORK.yokeT, { bevel: 0.6 }).translate(0, (a0 + a1) / 2, 0),
  ];
  // Built in (u, y), then turned like the wall.
  const plate = merge(parts).rotateY(Math.PI / 2);
  const boss = toX(revolve(ringProfile(RAIL.d / 2 + 0.05, FORK.bossD / 2, -FORK.bossL / 2, FORK.bossL / 2, 1), 48)).translate(0, RAIL.y, 0);
  // The detent: a ball and spring under a screw plug on top of the boss, over the notches of the rail.
  const plug = hexBolt(5, 6, { washer: false }).translate(FORK.bossL / 2 - 6, RAIL.y + FORK.bossD / 2 + 2, 0);
  const g = new THREE.Group();
  g.add(new THREE.Mesh(merge([plate, boss]), materials.paint(FORK_COLOR, 0.3, 0.5)));
  g.add(new THREE.Mesh(plug, materials.darkSteel()));
  return g;
}

export function makeParts(j: SplineJoint = J0): PartDef[] {
  const spline = `${SPLINE.N} × ${SPLINE.d} × ${SPLINE.D}`;
  const fit = `d ${TOL.d.hole.name}/${TOL.d.shaft.name}`;
  return [
    {
      id: 'wall',
      fixed: true,
      position: [0, 0, 0],
      explode: { offset: [-80, 0, 0], order: 7 },
      build: wall,
      meta: {
        name: L('Стена на скоростна кутия с два лагера 6208', 'Gearbox wall with two bearings 6208'),
        label: L('Стена', 'Wall'),
        material: L('Сив чугун EN-GJL-250; лагерна стомана', 'Grey cast iron EN-GJL-250; bearing steel'),
        func: L(
          `Носи двата вала на разстояние a = ${A} mm и щангата на вилката. Сачмените лагери 6208 (40 × 80 × 18) поемат силите от зъбите; другите лагери и капакът на кутията са извън картината.`,
          `Holds the two shafts at the centre distance a = ${A} mm and the rail of the fork. The ball bearings 6208 (40 × 80 × 18) take the forces from the teeth; the other bearings and the cover of the box are out of the picture.`,
        ),
        dims: [
          { label: L('Междуосие', 'Centre distance'), value: `a = ${A} mm` },
          { label: L('Лагери', 'Bearings'), value: '2 × 6208 – 40 × 80 × 18 mm' },
        ],
      },
    },
    {
      id: 'shaft',
      body: 'shaft',
      position: [0, 0, 0],
      explode: { offset: [0, 0, -110], order: 5 },
      approach: [0, 0, 220],
      build: shaft,
      meta: {
        name: L(`Шлицов вал ${spline} (ISO 14)`, `Splined shaft ${spline} (ISO 14)`),
        label: L('Шлицов вал', 'Splined shaft'),
        material: L(`Стомана ${SHAFT_STEEL.name}, шлиците индукционно закалени`, `Steel ${SHAFT_STEEL.name}, the splines induction hardened`),
        func: L(
          `Предава ${Math.round(j.T)} N·m на колелото през ${SPLINE.N} зъба наведнъж. Центрира го по малкия диаметър d ${SPLINE.d} f7, а по дължината му колелото се плъзга на ${TRAVEL} mm между зацепено и неутрално.`,
          `Passes ${Math.round(j.T)} N·m to the gear through ${SPLINE.N} teeth at once. It centres the gear on the minor diameter d ${SPLINE.d} f7, and along it the gear slides ${TRAVEL} mm between in mesh and neutral.`,
        ),
        dims: [
          { label: L('Шлици', 'Spline'), value: `${spline}, B ${SPLINE.B} – d f7, D a11, B d10` },
          { label: L('Шийка / рамо', 'Journal / shoulder'), value: `ø${BEARING.d} / ø${SHOULDER_D}` },
        ],
      },
    },
    {
      id: 'gear',
      body: 'hub',
      position: [0, 0, Z.engaged],
      explode: { offset: [0, 0, 150], order: 3 },
      approach: [0, 0, 130],
      build: gear1,
      meta: {
        name: L(`Плъзгащо се колело m ${GEAR1.m}, z ${GEAR1.z} с шлицов отвор`, `Sliding gear m ${GEAR1.m}, z ${GEAR1.z} with a splined bore`),
        label: L('Плъзгащо се колело', 'Sliding gear'),
        material: L(`Стомана ${GEAR_STEEL.name}, циментирана и закалена; отворът протеглен, d шлифован`, `Steel ${GEAR_STEEL.name}, case-hardened; the bore broached, d ground`),
        func: L(
          `Седи на шлиците със сглобка ${fit} и се плъзга по тях с вилката в канала на яката. Флангът на всеки зъб се натиска с около ${Math.round(j.p)} MPa – затова се превключва само при спрял вал.`,
          `Sits on the spline with the fit ${fit} and slides along it with the fork in the groove of its collar. Every flank is pressed with about ${Math.round(j.p)} MPa – that is why it is shifted only with the shaft stopped.`,
        ),
        dims: [
          { label: L('Делителен диаметър', 'Pitch diameter'), value: `ø${GEAR1.d} mm, b ${GEAR1.b}` },
          { label: L('Главина / яка / канал', 'Hub / collar / groove'), value: `${HUB_L} mm / ø${COLLAR.D} / ${COLLAR.grooveW} × ø${COLLAR.grooveD}` },
        ],
      },
    },
    {
      id: 'washer',
      body: 'shaft',
      position: [0, 0, Z.splineEnd],
      explode: { offset: [0, 0, 220], order: 1 },
      approach: [0, 0, 60],
      build: washer,
      meta: {
        name: L(`Челна шайба ø${WASHER.D} с винт M${WASHER.screw}`, `End washer ø${WASHER.D} with a screw M${WASHER.screw}`),
        label: L('Челна шайба', 'End washer'),
        material: L('Стомана C45; винт 8.8 с лепило за резби', 'Steel C45; screw 8.8 with thread-locker'),
        func: L(
          'Ограничава хода на колелото в края на шлиците: каквото и да стане с вилката, колелото не може да излезе от вала.',
          'Ends the travel of the gear at the end of the spline: whatever happens to the fork, the gear cannot come off the shaft.',
        ),
        dims: [{ label: L('Шайба / винт', 'Washer / screw'), value: `ø${WASHER.D} × ${WASHER.t}, M${WASHER.screw} × 25` }],
      },
    },
    {
      id: 'shaft2',
      body: 'out',
      position: [0, 0, 0],
      explode: { offset: [0, 0, -100], order: 6 },
      approach: [0, 0, 200],
      build: shaft2,
      meta: {
        name: L('Изходящ вал ø40 със шпонка 12 × 8', 'Output shaft ø40 with a key 12 × 8'),
        label: L('Изходящ вал', 'Output shaft'),
        material: L('Стомана C45+QT; призматична шпонка C45; пръстен DIN 471', 'Steel C45+QT; parallel key C45; ring DIN 471'),
        func: L(
          `Върти се с ${Math.round(j.n2)} min⁻¹ и предава ${Math.round(j.T2)} N·m нататък. Колелото на него не се мести – за него стига шпонка.`,
          `Turns at ${Math.round(j.n2)} min⁻¹ and passes ${Math.round(j.T2)} N·m on. Its gear does not move – a key is enough for it.`,
        ),
        dims: [{ label: L('Седло / шпонка', 'Seat / key'), value: `ø${GEAR2.boreD} k6 / 12 × 8 × ${KEY2.L}` }],
      },
    },
    {
      id: 'gear2',
      body: 'out',
      position: [0, 0, 0],
      explode: { offset: [0, 0, 120], order: 4 },
      approach: [0, 0, 100],
      build: gear2,
      meta: {
        name: L(`Цилиндрично колело m ${GEAR2.m}, z ${GEAR2.z}`, `Spur gear m ${GEAR2.m}, z ${GEAR2.z}`),
        label: L('Насрещно колело', 'Mating gear'),
        material: L('Стомана 42CrMo4+QT, зъбите индукционно закалени', 'Steel 42CrMo4+QT, the teeth induction hardened'),
        func: L(
          `Зацепва се с плъзгащото се колело, когато вилката е до стената. Предавателно число i = ${GEAR2.z}/${GEAR1.z} = ${(GEAR2.z / GEAR1.z).toFixed(2).replace('.', ',')}.`,
          `Meshes with the sliding gear when the fork is next to the wall. Ratio i = ${GEAR2.z}/${GEAR1.z} = ${(GEAR2.z / GEAR1.z).toFixed(2)}.`,
        ),
        dims: [{ label: L('Делителен диаметър', 'Pitch diameter'), value: `ø${GEAR2.d} mm, b ${GEAR2.b}` }],
      },
    },
    {
      id: 'rail',
      position: [0, 0, 0],
      explode: { offset: [160, 0, 0], order: 2 },
      build: rail,
      meta: {
        name: L(`Щанга на вилката ø${RAIL.d}`, `Fork rail ø${RAIL.d}`),
        label: L('Щанга', 'Rail'),
        material: L('Стомана C45, шлифована', 'Steel C45, ground'),
        func: L(
          'Води вилката успоредно на вала. Двата пръстеновидни жлеба са фиксаторите на двете положения – в тях попада сачмата на вилката.',
          'Guides the fork parallel to the shaft. The two ring notches are the detents of the two positions – the ball of the fork drops into them.',
        ),
        dims: [{ label: L('Диаметър / ход', 'Diameter / travel'), value: `ø${RAIL.d} h7, ${TRAVEL} mm` }],
      },
    },
    {
      id: 'fork',
      position: [FORK_X, 0, 0],
      explode: { offset: [0, 90, 0], order: 2 },
      build: fork,
      meta: {
        name: L('Превключваща вилка с фиксатор', 'Shift fork with a detent'),
        label: L('Вилка', 'Fork'),
        material: L('Сферографитен чугун EN-GJS-500-7', 'Ductile iron EN-GJS-500-7'),
        func: L(
          `Местейки се по щангата, плъзга колелото по шлиците. Полупръстенът ѝ е в канала на яката с по 0,5 mm хлабина отстрани – не опира, докато колелото се върти.`,
          `Moving along the rail, it slides the gear along the spline. Its half ring sits in the groove of the collar with 0.5 mm clear on each side – it does not rub while the gear turns.`,
        ),
        dims: [{ label: L('Полупръстен / канал', 'Half ring / groove'), value: `${FORK.yokeT} / ${COLLAR.grooveW} mm` }],
      },
    },
  ];
}

export const parts: PartDef[] = makeParts();
