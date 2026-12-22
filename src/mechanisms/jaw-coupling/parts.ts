/**
 * Parts of the jaw coupling drive. Fixed: the base plate, the simplified motor and pump and the guard over the
 * coupling. Three turning bodies (local +Z = shaft axis = world X): the motor with its shaft end, key and hub A; the
 * spider; the pump with its shaft, key and hub B. The jaws of hub A are centred at 90°, 210° and 330°, those of
 * hub B at 30°, 150° and 270°, and the six legs of the spider fill the 24° gaps between them at 0°, 60°, … 300°.
 *
 * Intended contacts: each hub on its shaft (bore H7 on k6) and its key; the legs of the spider against the faces of
 * the jaws on both sides; the motor and the pump feet on the base plate. The jaws of one hub never touch the face of
 * the other (gap s = 3 mm), the spider legs stand 1.5 mm off both hub faces.
 */
import * as THREE from 'three';
import type { LText, PartBuildContext, PartDef } from '../../core/types';
import type { Pt } from '../../core/involute';
import { circlePath, extrudeCentered, hexBolt, keyedBorePath, merge, revolve, roundedRect, steppedShaft } from '../../three/geom';
import {
  AXIS_H,
  BASE,
  BORE,
  COUPLING,
  GUARD,
  J0,
  KEY_MOTOR,
  KEY_PUMP,
  LEG_W,
  MOTOR,
  PUMP,
  SET_SCREW,
  SPIDER,
  X,
  type CouplingJoint,
} from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');
const MOTOR_COLOR = '#5b6a78';
const PUMP_COLOR = '#2f5d8a';
const BASE_COLOR = '#3a3f45';
const GUARD_COLOR = '#e8b23a';
export const SPIDER_COLOR = '#d9542f';
/** How many poles a motor of this speed has (50 Hz). */
const poles = (rpm: number): LText => (rpm > 2000 ? L('Двуполюсен', 'two-pole') : rpm > 1200 ? L('Четириполюсен', 'four-pole') : L('Шестполюсен', 'six-pole'));
const deg = Math.PI / 180;

/** Angles (rad, in the body frame) of the jaw centres of hub A and hub B, and of the spider legs. */
export const JAWS_A = [90, 210, 330].map((a) => a * deg);
export const JAWS_B = [30, 150, 270].map((a) => a * deg);
export const LEGS = [0, 60, 120, 180, 240, 300].map((a) => a * deg);

/** A solid of revolution about the world X axis from an (r, x) profile, shifted so that x = x0 is its origin. */
const lathe = (profile: Pt[], x0: number, segments = 72): THREE.BufferGeometry =>
  revolve(profile.map(([r, z]) => [r, z - x0] as Pt), segments).rotateY(Math.PI / 2);

/** A box from x0..x1, y0..y1, z0..z1 (world, relative to the part origin). */
function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  return new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
}

/** An annular sector (ri…ro, centred at angle a, spanning `span` rad) extruded along Z from z0 to z1. */
function sector(ri: number, ro: number, a: number, span: number, z0: number, z1: number, round = 0.6): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.absarc(0, 0, ro, a - span / 2, a + span / 2, false);
  s.absarc(0, 0, ri, a + span / 2, a - span / 2, true);
  const g = new THREE.ExtrudeGeometry(s, { depth: z1 - z0 - 2 * round, bevelEnabled: round > 0, bevelThickness: round, bevelSize: round * 0.8, bevelOffset: -round * 0.8, bevelSegments: 2, curveSegments: 12 });
  return g.translate(0, 0, z0 + round);
}

// ------------------------------------------------------------------ Fixed parts

const XM = MOTOR.face - MOTOR.shieldL - MOTOR.bodyL / 2;

/** The motor, simplified: drive-end shield, finned frame, fan cowl, terminal box and the two feet with their bolts. */
function motor({ materials }: PartBuildContext) {
  const g = new THREE.Group();
  const paint = materials.paint(MOTOR_COLOR, 0.3, 0.55);
  const x0 = MOTOR.face;
  const x1 = x0 - MOTOR.shieldL;
  const x2 = x1 - MOTOR.bodyL;
  const x3 = x2 - MOTOR.fanL;
  const R = MOTOR.bodyR;
  const shell: Pt[] = [
    [24.6, x0], [44, x0], [46, x0 - 2], [46, x0 - 10], [60, x0 - 12], [R - 6, x1 + 4], [R, x1], [R, x2], [R - 4, x2 - 2],
    [R - 6, x2 - 4], [R - 6, x3 + 12], [R - 16, x3 + 2], [R - 22, x3], [0, x3], [0, x0 - 50], [24.6, x0 - 50], [24.6, x0],
  ];
  g.add(new THREE.Mesh(lathe(shell, XM, 72), paint));
  // Cooling fins along the frame, none at the bottom where the feet are.
  const fins: THREE.BufferGeometry[] = [];
  for (let i = 0; i < MOTOR.fins; i++) {
    const a = (i / MOTOR.fins) * Math.PI * 2;
    if (Math.abs(Math.sin(a) + 1) < 0.3) continue;
    const f = box(x2 + 4 - XM, x1 - 4 - XM, R - 1, R + MOTOR.finH, -2, 2);
    f.rotateX(a - Math.PI / 2);
    fins.push(f);
  }
  g.add(new THREE.Mesh(merge(fins), paint));
  // Grille rings on the fan cowl.
  const grille: THREE.BufferGeometry[] = [];
  for (const r of [20, 40, 60, 80]) grille.push(new THREE.TorusGeometry(r, 1.6, 6, 48).rotateY(Math.PI / 2).translate(x3 - 0.5 - XM, 0, 0));
  g.add(new THREE.Mesh(merge(grille), materials.darkSteel()));
  // Terminal box on top.
  g.add(new THREE.Mesh(box(-300 - XM + 0, -200 - XM, R - 4, R + 62, -55, 55), paint));
  // Feet: a plate on the base plate under each pair of holes, and a web up into the frame.
  const feet: THREE.BufferGeometry[] = [];
  const bolts: THREE.BufferGeometry[] = [];
  const yb = -AXIS_H;
  for (const xf of [x0 - MOTOR.footC, x0 - MOTOR.footC - MOTOR.footB]) {
    feet.push(box(xf - 24 - XM, xf + 24 - XM, yb, yb + MOTOR.footH, -MOTOR.footA / 2 - 22, MOTOR.footA / 2 + 22));
    feet.push(box(xf - 18 - XM, xf + 18 - XM, yb + MOTOR.footH - 1, -R + 30, -80, 80));
    for (const zs of [-1, 1]) bolts.push(hexBolt(16 / Math.sqrt(3), 6.4, { washer: true }).translate(xf - XM, yb + MOTOR.footH + 3.2, (zs * MOTOR.footA) / 2));
  }
  g.add(new THREE.Mesh(merge(feet), paint), new THREE.Mesh(merge(bolts), materials.steel()));
  return g;
}

const XP = (PUMP.bracket0 + PUMP.casing1) / 2;

/** The pump, simplified: seal boss, bearing bracket with its foot, the volute casing with its foot and two nozzles. */
function pump({ materials }: PartBuildContext) {
  const g = new THREE.Group();
  const paint = materials.paint(PUMP_COLOR, 0.3, 0.5);
  const rs = 20.5; // clearance round the ø40 shaft
  const body: Pt[] = [
    [rs, PUMP.seal0], [28, PUMP.seal0], [30, PUMP.seal0 + 2], [30, PUMP.bracket0], [PUMP.bracketR - 6, PUMP.bracket0],
    [PUMP.bracketR, PUMP.bracket0 + 6], [PUMP.bracketR, PUMP.bracket1 - 10], [70, PUMP.casing0], [100, PUMP.casing0 + 3],
    [PUMP.casingR, PUMP.casing0 + 16], [PUMP.casingR, PUMP.casing1 - 16], [100, PUMP.casing1 - 3], [PUMP.suctionR, PUMP.casing1],
    [0, PUMP.casing1], [0, PUMP.casing0 + 10], [rs, PUMP.casing0], [rs, PUMP.seal0],
  ];
  g.add(new THREE.Mesh(lathe(body, XP, 72), paint));
  const yb = -AXIS_H;
  // Foot of the bracket and of the casing, and their bolts.
  const feet = [box(120 - XP, 220 - XP, yb, yb + 16, -75, 75), box(140 - XP, 200 - XP, yb + 15, -PUMP.bracketR + 8, -30, 30), box(255 - XP, 290 - XP, yb, -PUMP.casingR + 12, -50, 50)];
  g.add(new THREE.Mesh(merge(feet), paint));
  const bolts: THREE.BufferGeometry[] = [];
  for (const xb of [135, 205]) for (const zs of [-1, 1]) bolts.push(hexBolt(16 / Math.sqrt(3), 6.4, { washer: true }).translate(xb - XP, yb + 16 + 3.2, zs * 58));
  g.add(new THREE.Mesh(merge(bolts), materials.steel()));
  // Suction nozzle along the axis and discharge nozzle upwards at the tip of the volute, each with its flange.
  const xs = PUMP.casing1;
  const suction = lathe([[PUMP.suctionR - 6, xs - 2], [PUMP.suctionR, xs - 2], [PUMP.suctionR, xs + 40], [58, xs + 40], [58, xs + 54], [PUMP.suctionR - 6, xs + 54], [PUMP.suctionR - 6, xs - 2]], XP, 48);
  const dis = revolve([[PUMP.dischargeR - 5, 60], [PUMP.dischargeR, 60], [PUMP.dischargeR, 150], [48, 150], [48, 164], [PUMP.dischargeR - 5, 164], [PUMP.dischargeR - 5, 60]], 48)
    .rotateX(-Math.PI / 2)
    .translate(270 - XP, 0, 60);
  g.add(new THREE.Mesh(merge([suction, dis]), paint));
  return g;
}

/** The base plate: a welded steel plate under both machines. */
function basePlate({ materials }: PartBuildContext) {
  const s = roundedRect(BASE.x1 - BASE.x0, BASE.w, 6);
  const g = extrudeCentered(s, BASE.t, { bevel: 1.5, curveSegments: 4 }).rotateX(Math.PI / 2);
  return new THREE.Mesh(g, materials.paint(BASE_COLOR, 0.4, 0.6));
}

/** The guard over the coupling: an arch of sheet steel down to the base plate, open at both ends for the shafts. */
function guard({ materials }: PartBuildContext) {
  const { R, t } = GUARD;
  const s = new THREE.Shape();
  const yb = -AXIS_H + 0.5;
  s.moveTo(R, yb);
  s.lineTo(R, 0);
  s.absarc(0, 0, R, 0, Math.PI, false);
  s.lineTo(-R, yb);
  s.lineTo(-R + t, yb);
  s.lineTo(-R + t, 0);
  s.absarc(0, 0, R - t, Math.PI, 0, true);
  s.lineTo(R - t, yb);
  s.lineTo(R, yb);
  // The arch in (z, y), extruded along x.
  const geo = extrudeCentered(s, GUARD.x1 - GUARD.x0, { curveSegments: 32 }).rotateY(Math.PI / 2);
  // Flanges on the base plate.
  const flanges = [box(-GUARD.x1 + 10, GUARD.x1 - 10, -AXIS_H, -AXIS_H + 2, R - 1, R + 20), box(-GUARD.x1 + 10, GUARD.x1 - 10, -AXIS_H, -AXIS_H + 2, -R - 20, -R + 1)];
  return new THREE.Mesh(merge([geo, ...flanges]), materials.paint(GUARD_COLOR, 0.25, 0.5));
}

// ------------------------------------------------------------------ Turning parts

/** A shaft end with its keyway on top (+Y). Segments in body z. */
const shaftEnd = (segs: { z0: number; z1: number; r: number }[], key: { z0: number; z1: number; b: number; t1: number }) => ({ materials }: PartBuildContext) =>
  new THREE.Mesh(steppedShaft(segs, 1, key).rotateZ(Math.PI / 2), materials.steel());

/** A parallel key form A (round ends) of b × h × L, sitting in the keyway of a shaft of diameter d. */
const key = (k: { b: number; h: number; t1: number; L: number }, d: number) => ({ materials }: PartBuildContext) => {
  const s = roundedRect(k.b - 0.1, k.L - 0.1, k.b / 2 - 0.06);
  const g = extrudeCentered(s, k.h - 0.05, { bevel: 0.3, curveSegments: 10 }).rotateX(Math.PI / 2);
  return new THREE.Mesh(g.translate(0, d / 2 - k.t1 + k.h / 2, 0), materials.darkSteel());
};

/**
 * A hub: the body with its keyed bore (keyway on top) from −hubL/2 to +hubL/2 in its own frame, three jaws standing
 * on the face at `side` (+1: towards +z, hub A; −1: hub B), and a set screw over the key.
 */
const hub = (bore: number, k: { b: number; t2: number }, side: 1 | -1, jaws: number[]) => ({ materials }: PartBuildContext) => {
  const h = COUPLING.hubL / 2;
  const R = COUPLING.D / 2;
  const s = new THREE.Shape();
  s.absarc(0, 0, R - 0.8, 0, Math.PI * 2, false);
  s.holes.push(keyedBorePath(bore / 2 + 0.05, k.b + 0.1, k.t2 + 0.1));
  const body = extrudeCentered(s, COUPLING.hubL, { bevel: 0.8, curveSegments: 64 }).rotateZ(Math.PI / 2);
  const lj = COUPLING.E - COUPLING.s;
  const span = COUPLING.jawDeg * deg;
  const teeth = jaws.map((a) => (side > 0 ? sector(COUPLING.jawRi, COUPLING.jawRo, a, span, h - 0.5, h + lj) : sector(COUPLING.jawRi, COUPLING.jawRo, a, span, -h - lj, -h + 0.5)));
  const g = new THREE.Group();
  g.add(new THREE.Mesh(merge([body, ...teeth]), materials.steel()));
  // The set screw: a socket head flush with the hub over the key.
  const screw = new THREE.Mesh(new THREE.CylinderGeometry(SET_SCREW.d / 2, SET_SCREW.d / 2, 6, 20).translate(0, R - 2.6, -side * 6), materials.darkSteel());
  const socket = new THREE.Mesh(new THREE.CylinderGeometry(2, 2, 0.6, 6).translate(0, R + 0.35, -side * 6), materials.paint('#1d2024', 0.2, 0.8));
  g.add(screw, socket);
  return g;
};

/** The spider: a ring in the middle and six legs between the jaws, preloaded – the legs fill the gaps. */
const spider = (color: string) => ({ materials }: PartBuildContext) => {
  const span = (LEG_W / ((COUPLING.jawRi + COUPLING.jawRo) / 2)) - 0.004;
  const legs = LEGS.map((a) => sector(COUPLING.jawRi + 0.4, COUPLING.jawRo - 0.4, a, span, X.spider0, X.spider1, 1));
  const ring = new THREE.Shape();
  ring.absarc(0, 0, SPIDER.ringRo + 0.6, 0, Math.PI * 2, false);
  ring.holes.push(circlePath(SPIDER.ringRi));
  const r = extrudeCentered(ring, 16, { bevel: 0.8, curveSegments: 48 });
  return new THREE.Mesh(merge([...legs, r]), materials.paint(color, 0, 0.75));
};

// ------------------------------------------------------------------ Part list

const keyMeta = (side: 'motor' | 'pump', k: { b: number; h: number; L: number }, p: number): PartDef['meta'] => ({
  name: L(`Шпонка A ${k.b} × ${k.h} × ${k.L}`, `Key A ${k.b} × ${k.h} × ${k.L}`),
  label: side === 'motor' ? L('Шпонка на двигателя', 'Motor key') : L('Шпонка на помпата', 'Pump key'),
  material: L('Стомана C45+C', 'Steel C45+C'),
  func: L(
    `Предава момента от вала на главината. Натискът по страната ѝ в главината е ${nb(p, 1)} MPa – далеч под 100 MPa.`,
    `Passes the torque from the shaft to the hub. The pressure on its side in the hub is ${p.toFixed(1)} MPa – far below 100 MPa.`,
  ),
  dims: [{ label: L('b × h × L', 'b × h × L'), value: `${k.b} × ${k.h} × ${k.L} mm` }],
});

const hubMeta = (side: 'A' | 'B', j: CouplingJoint): PartDef['meta'] => ({
  name: side === 'A' ? L('Главина A с гърбици – към двигателя', 'Hub A with jaws – motor side') : L('Главина B с гърбици – към помпата', 'Hub B with jaws – pump side'),
  label: side === 'A' ? L('Главина A', 'Hub A') : L('Главина B', 'Hub B'),
  material: L('Стомана C45', 'Steel C45'),
  func:
    side === 'A'
      ? L(
          `Седи на вала на двигателя ø${BORE.motor} с шпонка и винт M8 отгоре. Трите ѝ гърбици бутат трите крака на звездата пред тях: всеки с ${nb(j.legF, 0)} N при ${nb(j.T, 1)} N·m.`,
          `Sits on the ø${BORE.motor} motor shaft with a key and an M8 set screw on top. Its three jaws push the three spider legs in front of them: ${j.legF.toFixed(0)} N each at ${j.T.toFixed(1)} N·m.`,
        )
      : L(
          `Седи на вала на помпата ø${BORE.pump}. Гърбиците ѝ поемат момента от другата страна на краката – между двете главини няма метален допир.`,
          `Sits on the ø${BORE.pump} pump shaft. Its jaws take the torque from the other side of the legs – there is no metal contact between the two hubs.`,
        ),
  dims: [
    { label: L('Отвор', 'Bore'), value: `ø${side === 'A' ? BORE.motor : BORE.pump} H7` },
    { label: L('D × дължина', 'D × length'), value: `ø${COUPLING.D} × ${COUPLING.hubL} mm` },
    { label: L('Гърбици', 'Jaws'), value: `3 × ${COUPLING.jawDeg}°` },
  ],
});

export function makeParts(j: CouplingJoint = J0): PartDef[] {
  return [
    {
      id: 'base',
      position: [(BASE.x0 + BASE.x1) / 2, -AXIS_H - BASE.t / 2, 0],
      fixed: true,
      explode: { offset: [0, -60, 0], order: 0 },
      build: basePlate,
      meta: {
        name: L('Основна плоча', 'Base plate'),
        label: L('Основа', 'Base'),
        material: L('Стомана S235, заварена и обработена', 'Steel S235, welded and machined'),
        func: L(
          'Носи двигателя и помпата на обща равнина. Опорните ѝ площадки са обработени, за да може двете оси да се изравнят с подложки под краката.',
          'Carries the motor and the pump on one plane. Its pads are machined so that the two axes can be lined up with shims under the feet.',
        ),
        dims: [{ label: L('Дължина × ширина', 'Length × width'), value: `${BASE.x1 - BASE.x0} × ${BASE.w} mm` }],
      },
    },
    {
      id: 'motor',
      position: [XM, 0, 0],
      fixed: true,
      explode: { offset: [-260, 0, 0], order: 1 },
      build: motor,
      meta: {
        name: L('Асинхронен електродвигател (опростен)', 'Induction motor (simplified)'),
        label: L('Двигател', 'Motor'),
        material: L('Корпус от чугун или алуминий, IEC габарит 132', 'Cast iron or aluminium frame, IEC frame 132'),
        func: L(
          `${poles(j.cfg.rpm).bg} двигател ${nb(j.cfg.power, 1)} kW при ${j.cfg.rpm} min⁻¹: дава T = ${nb(j.T, 1)} N·m, а при пускане около ${nb(j.Tstart, 0)} N·m.`,
          `A ${poles(j.cfg.rpm).en} motor of ${j.cfg.power.toFixed(1)} kW at ${j.cfg.rpm} min⁻¹: it gives T = ${j.T.toFixed(1)} N·m, and about ${j.Tstart.toFixed(0)} N·m when it starts.`,
        ),
        dims: [
          { label: L('Височина на оста', 'Shaft height'), value: `${AXIS_H} mm` },
          { label: L('Крака A × B', 'Feet A × B'), value: `${MOTOR.footA} × ${MOTOR.footB} mm` },
        ],
      },
    },
    {
      id: 'pump',
      position: [XP, 0, 0],
      fixed: true,
      explode: { offset: [260, 0, 0], order: 1 },
      build: pump,
      meta: {
        name: L('Центробежна помпа (опростена)', 'Centrifugal pump (simplified)'),
        label: L('Помпа', 'Pump'),
        material: L('Чугунен спирален корпус и лагерен носач', 'Cast iron volute casing and bearing bracket'),
        func: L(
          'Засмуква по оста и изтласква нагоре. Моментът ѝ расте плавно с оборотите – лек режим за съединителя (KA = 1,25).',
          'Draws in along the axis and delivers upwards. Its torque rises smoothly with the speed – an easy duty for the coupling (KA = 1.25).',
        ),
        dims: [{ label: L('Вал', 'Shaft'), value: `ø${BORE.pump} k6` }],
      },
    },
    {
      id: 'motorShaft',
      body: 'motor',
      position: [0, 0, 0],
      fixed: true,
      explode: { offset: [0, 0, -260], order: 1 },
      build: shaftEnd(
        [{ z0: X.motorShoulder - 45, z1: X.motorShoulder, r: 24 }, { z0: X.motorShoulder, z1: X.motorShaftEnd, r: BORE.motor / 2 }],
        { z0: X.keyA - KEY_MOTOR.L / 2, z1: X.keyA + KEY_MOTOR.L / 2, b: KEY_MOTOR.b, t1: KEY_MOTOR.t1 },
      ),
      meta: {
        name: L('Вал на двигателя ø38 × 80', 'Motor shaft end ø38 × 80'),
        label: L('Вал на двигателя', 'Motor shaft'),
        material: L('Стомана C45', 'Steel C45'),
        func: L('Краят на ротора, стандартен за габарит 132: ø38 k6 с шпонков канал.', 'The end of the rotor, standard for frame 132: ø38 k6 with a keyway.'),
        dims: [{ label: L('Диаметър', 'Diameter'), value: `ø${BORE.motor} k6` }],
      },
    },
    {
      id: 'keyA',
      body: 'motor',
      position: [0, 0, X.keyA],
      explode: { offset: [0, 70, 0], order: 3 },
      approach: [0, 50, 0],
      build: key(KEY_MOTOR, BORE.motor),
      meta: keyMeta('motor', KEY_MOTOR, j.keyMotorP),
    },
    {
      id: 'hubA',
      body: 'motor',
      position: [0, 0, (X.hubA0 + X.hubA1) / 2],
      explode: { offset: [0, 150, -20], order: 4 },
      approach: [0, 0, 110],
      build: hub(BORE.motor, KEY_MOTOR, 1, JAWS_A),
      meta: hubMeta('A', j),
    },
    {
      id: 'spider',
      body: 'spider',
      position: [0, 0, 0],
      explode: { offset: [0, 210, 0], order: 5 },
      approach: [0, 0, 90],
      build: spider(j.grade.color),
      meta: {
        name: L(`Еластична звезда, полиуретан ${j.cfg.shore} Shore A`, `Elastic spider, polyurethane ${j.cfg.shore} Shore A`),
        label: L('Звезда', 'Spider'),
        material: L(`Полиуретан ${j.cfg.shore} Shore A`, `Polyurethane ${j.cfg.shore} Shore A`),
        func: L(
          `Шестте крака стоят между гърбиците; в едната посока натиск поемат трите. При ${nb(j.T, 1)} N·m натискът по тях е ${nb(j.p, 2)} MPa и звездата се усуква с ${nb((j.twist * 180) / Math.PI, 2)}°. Гаси ударите и позволява малка несъосност.`,
          `The six legs stand between the jaws; in one direction three of them take the pressure. At ${j.T.toFixed(1)} N·m the pressure on them is ${j.p.toFixed(2)} MPa and the spider twists by ${((j.twist * 180) / Math.PI).toFixed(2)}°. It damps shocks and allows a small misalignment.`,
        ),
        dims: [
          { label: L('Крака', 'Legs'), value: '6' },
          { label: L('Твърдост', 'Hardness'), value: `${j.cfg.shore} Shore A` },
        ],
      },
    },
    {
      id: 'pumpShaft',
      body: 'pump',
      position: [0, 0, 0],
      fixed: true,
      explode: { offset: [0, 0, 260], order: 1 },
      build: shaftEnd(
        [{ z0: X.pumpShaftEnd, z1: X.pumpStep, r: BORE.pump / 2 }, { z0: X.pumpStep, z1: PUMP.bracket1, r: 20 }],
        { z0: X.keyB - KEY_PUMP.L / 2, z1: X.keyB + KEY_PUMP.L / 2, b: KEY_PUMP.b, t1: KEY_PUMP.t1 },
      ),
      meta: {
        name: L('Вал на помпата ø32', 'Pump shaft ø32'),
        label: L('Вал на помпата', 'Pump shaft'),
        material: L('Неръждаема стомана 1.4021', 'Stainless steel 1.4021'),
        func: L('Върти работното колело на помпата; лагерите му са в лагерния носач.', 'Turns the impeller of the pump; its bearings are in the bearing bracket.'),
        dims: [{ label: L('Диаметър', 'Diameter'), value: `ø${BORE.pump} k6` }],
      },
    },
    {
      id: 'keyB',
      body: 'pump',
      position: [0, 0, X.keyB],
      explode: { offset: [0, 70, 0], order: 3 },
      approach: [0, 50, 0],
      build: key(KEY_PUMP, BORE.pump),
      meta: keyMeta('pump', KEY_PUMP, j.keyPumpP),
    },
    {
      id: 'hubB',
      body: 'pump',
      position: [0, 0, (X.hubB0 + X.hubB1) / 2],
      explode: { offset: [0, 150, 20], order: 4 },
      approach: [0, 0, -110],
      build: hub(BORE.pump, KEY_PUMP, -1, JAWS_B),
      meta: hubMeta('B', j),
    },
    {
      id: 'guard',
      position: [0, 0, 0],
      explode: { offset: [0, 240, 0], order: 6 },
      approach: [0, 200, 0],
      build: guard,
      meta: {
        name: L('Предпазител на съединителя', 'Coupling guard'),
        label: L('Предпазител', 'Guard'),
        material: L('Ламарина 1,5 mm, жълта боя', 'Sheet steel 1.5 mm, yellow paint'),
        func: L(
          `Въртящите се части трябва да са покрити (EN ISO 14120): гърбиците минават с ${nb(j.v, 1)} m/s. Свалянето му става само при спрян и заключен двигател.`,
          `Turning parts must be covered (EN ISO 14120): the jaws pass at ${j.v.toFixed(1)} m/s. It comes off only with the motor stopped and locked out.`,
        ),
        dims: [{ label: L('Дължина', 'Length'), value: `${GUARD.x1 - GUARD.x0} mm` }],
      },
    },
  ];
}
