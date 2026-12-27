/**
 * Parts of the bolted joint: two steel plates with clearance holes, a hexagon head bolt M10 × 50 with a real
 * helical thread, two washers and the nut. The nut is the only moving part (turned by the spanner); everything
 * else is placed in the world frame (bolt axis = Y, see params.ts).
 *
 * Intended contacts: the thread crests touch the nut bore (the thread is engaged), the washers lie on the plates,
 * the head and the nut lie on the washers.
 */
import * as THREE from 'three';
import type { LText, PartBuildContext, PartDef } from '../../core/types';
import { buildNut, buildWasher } from '../../components3d';
import { circlePath, extrudeCentered, hexBolt, roundedRect, threadedRod } from '../../three/geom';
import { fmt } from '../../i18n';
import { DEFAULT_CONFIG, PLATE, analyse, gradeName, type Geometry, type Joint } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const PLATE_TOP = '#5b8bb8';
const PLATE_BOTTOM = '#8d99a6';

/** A plate lying in XZ, thickness along Y, centred on y = 0, with the clearance hole on the axis. */
function plate(color: string, HOLE_D: number) {
  return ({ materials }: PartBuildContext) => {
    const shape = roundedRect(PLATE.w, PLATE.depth, 4);
    shape.holes.push(circlePath(HOLE_D / 2));
    const g = extrudeCentered(shape, PLATE.t, { bevel: 0.8, curveSegments: 40 });
    g.rotateX(-Math.PI / 2);
    return new THREE.Mesh(g, materials.paint(color, 0.35, 0.5));
  };
}

/** The bolt: hexagon head on the upper washer, plain shank down to the thread, thread to the tip. */
function bolt(G: Geometry) {
  const { bolt: BOLT, y: Y } = G;
  return ({ materials }: PartBuildContext): THREE.Object3D => {
    const g = new THREE.Group();
    const steel = materials.steel();
    const k = BOLT.head.k;
    const head = new THREE.Mesh(hexBolt(BOLT.head.s! / Math.sqrt(3), k, { washer: false }), steel);
    head.position.y = Y.headUnder + k / 2;
    const shankLen = Y.headUnder - Y.threadEnd;
    // Rings along the shank, so that the stress colours of the FEM view can change along it.
    const shank = new THREE.Mesh(new THREE.CylinderGeometry(BOLT.d / 2, BOLT.d / 2, shankLen, 48, Math.ceil(shankLen / 1.5)), steel);
    shank.position.y = Y.headUnder - shankLen / 2;
    const thread = new THREE.Mesh(threadedRod(BOLT.d / 2, BOLT.b, BOLT.pitch), steel);
    thread.position.y = Y.tip + BOLT.b / 2;
    g.add(head, shank, thread);
    return g;
  };
}

function washer(WASHER: Geometry['washer']) {
  return ({ materials }: PartBuildContext): THREE.Object3D => {
    const m = buildWasher({ d: WASHER.d1, D: WASHER.D, length: WASHER.h }, materials);
    m.geometry.rotateX(Math.PI / 2);
    return m;
  };
}

/** Height of the nut’s middle (y), where its body frame sits. */
export const nutY = (G: Geometry): number => (G.y.nutTop + G.y.nutBottom) / 2;

/** The parts of a joint (the model: M10 – 8.8; the lab: any configuration). */
export function makeParts(j: Joint): PartDef[] {
  const { bolt: BOLT, nut: NUT, washer: WASHER, hole: HOLE_D, y: Y } = j.g;
  const M = BOLT.thread;
  const name = `${M} × ${BOLT.length} – ${gradeName(j.cfg.grade)}`;
  const n = (v: number, d = 0): string => fmt(v, d);
  const kN = n(j.preload / 1000, 0);
  const Nm = n(j.cfg.torque, 0);
  return [
    {
      id: 'plateBottom',
      fixed: true,
      position: [0, (Y.joint + Y.plateBottom) / 2, 0],
      explode: { offset: [0, -20, 0], order: 4 },
      build: plate(PLATE_BOTTOM, HOLE_D),
      meta: {
        name: L('Долна плоча', 'Lower plate'),
        material: L('Стомана S235JR', 'Steel S235JR'),
        func: L(
          'Едната от двете стегнати части. Болтът я притиска към горната плоча и триенето между тях предава напречните сили.',
          'One of the two clamped parts. The bolt presses it against the upper plate, and the friction between them carries the shear forces.',
        ),
        dims: [
          { label: L('Размери', 'Size'), value: `${PLATE.w} × ${PLATE.depth} × ${PLATE.t} mm` },
          { label: L('Отвор', 'Hole'), value: `ø${HOLE_D} mm (ISO 273, medium)` },
        ],
      },
    },
    {
      id: 'plateTop',
      position: [0, (Y.plateTop + Y.joint) / 2, 0],
      explode: { offset: [0, 28, 0], order: 3 },
      build: plate(PLATE_TOP, HOLE_D),
      meta: {
        name: L('Горна плоча', 'Upper plate'),
        material: L('Стомана S235JR', 'Steel S235JR'),
        func: L(
          `Втората стегната част. Отворът е по-голям от болта (ø${n(HOLE_D, 1)} за ${M}), затова центрирането идва от плочите, а не от болта.`,
          `The second clamped part. The hole is larger than the bolt (ø${n(HOLE_D, 1)} for ${M}), so the bolt does not locate the plates.`,
        ),
        dims: [
          { label: L('Размери', 'Size'), value: `${PLATE.w} × ${PLATE.depth} × ${PLATE.t} mm` },
          { label: L('Отвор', 'Hole'), value: `ø${HOLE_D} mm (ISO 273, medium)` },
        ],
      },
    },
    {
      id: 'washerTop',
      position: [0, Y.plateTop + WASHER.h / 2, 0],
      explode: { offset: [0, 42, 0], order: 1 },
      build: washer(WASHER),
      meta: {
        name: L('Шайба под главата', 'Washer under the head'),
        label: L('Шайба 1', 'Washer 1'),
        material: L('Стомана, 200 HV', 'Steel, 200 HV'),
        func: L(
          'Разпределя натиска на главата върху по-голяма площ и дава гладка, твърда опора, по която главата се плъзга при затягане.',
          'Spreads the pressure of the head over a larger area and gives a smooth, hard face for the head to slide on when tightened.',
        ),
        dims: [{ label: L('ISO 7089', 'ISO 7089'), value: `${WASHER.d1} × ${WASHER.D} × ${WASHER.h} mm` }],
      },
    },
    {
      id: 'bolt',
      position: [0, 0, 0],
      explode: { offset: [0, 90, 0], order: 2 },
      build: bolt(j.g),
      meta: {
        name: L(`Болт ${name}`, `Bolt ${name}`),
        label: L('Болт', 'Bolt'),
        material: L(
          `Стомана, клас на якост ${gradeName(j.cfg.grade)} (Rm = ${j.strength.Rm} MPa, Re = ${j.strength.Re} MPa)`,
          `Steel, property class ${gradeName(j.cfg.grade)} (Rm = ${j.strength.Rm} MPa, Re = ${j.strength.Re} MPa)`,
        ),
        func: L(
          `Опънат като много твърда пружина, болтът стяга плочите с предварителна сила около ${kN} kN. Резбата е само в долната част (b = ${BOLT.b} mm), а гладкото стебло е в съединението.`,
          `Stretched like a very stiff spring, the bolt clamps the plates with a preload of about ${kN} kN. Only the lower part is threaded (b = ${BOLT.b} mm); the plain shank sits in the joint.`,
        ),
        dims: [
          { label: L('Резба', 'Thread'), value: `${M} × ${BOLT.pitch} (ISO 261)` },
          { label: L('Глава', 'Head'), value: `s = ${BOLT.head.s} mm, k = ${BOLT.head.k} mm` },
          { label: L('Дължина', 'Length'), value: `l = ${BOLT.length} mm, b = ${BOLT.b} mm` },
        ],
      },
    },
    {
      id: 'washerBottom',
      position: [0, Y.plateBottom - WASHER.h / 2, 0],
      explode: { offset: [0, -30, 0], order: 1 },
      build: washer(WASHER),
      meta: {
        name: L('Шайба под гайката', 'Washer under the nut'),
        label: L('Шайба 2', 'Washer 2'),
        material: L('Стомана, 200 HV', 'Steel, 200 HV'),
        func: L(
          'Гайката се върти при затягане: без шайба тя би драла плочата и би се слягала, а предварителната сила би намаляла.',
          'The nut turns when tightened: without a washer it would score the plate and settle into it, and the preload would drop.',
        ),
        dims: [{ label: L('ISO 7089', 'ISO 7089'), value: `${WASHER.d1} × ${WASHER.D} × ${WASHER.h} mm` }],
      },
    },
    {
      id: 'nut',
      body: 'nut',
      position: [0, 0, nutY(j.g)],
      explode: { offset: [0, 0, -45], order: 0 },
      build: ({ materials }) => buildNut({ d: BOLT.d, s: NUT.s, height: NUT.m }, materials),
      meta: {
        name: L(`Гайка ${M} – 8`, `Nut ${M} – 8`),
        label: L('Гайка', 'Nut'),
        material: L('Стомана, клас 8', 'Steel, property class 8'),
        func: L(
          `Завива се по резбата на болта. С ключа ѝ се дава моментът на затягане (около ${Nm} N·m), а резбата го превръща в осова сила.`,
          `Screws onto the bolt’s thread. The spanner gives it the tightening torque (about ${Nm} N·m) and the thread turns that into an axial force.`,
        ),
        dims: [
          { label: L('ISO 4032', 'ISO 4032'), value: `s = ${NUT.s} mm, m = ${NUT.m} mm` },
          { label: L('Резба', 'Thread'), value: `${M} – 6H` },
        ],
      },
    },
  ];
}

export const parts: PartDef[] = makeParts(analyse(DEFAULT_CONFIG));
