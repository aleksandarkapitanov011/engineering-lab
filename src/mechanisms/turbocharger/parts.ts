/**
 * Parts of the turbocharger, drawn where they stand (shaft along z, compressor in front). Standing still: the three
 * housings, the back plate, the bearings' fixed parts, the clamp, the actuator. Turning: the shaft with the turbine
 * wheel, the compressor wheel, the thrust collar, the nut; the two bushes float and turn slower than the shaft.
 *
 * Intended contacts: every housing on its seat; the snap rings and the sealing rings in their grooves; the collar and
 * the wheel clamped on the shaft; the valve on its seat. The wheels touch nothing, the journals run on oil.
 */
import * as THREE from 'three';
import type { LText, PartBuildContext, PartDef } from '../../core/types';
import type { Pt } from '../../core/involute';
import { creased, hexBolt, merge, revolve, ringProfile, threadedRod } from '../../three/geom';
import { blackSteel, bronze, castAluminium, castIron, gasket, machinedAluminium, nickelAlloy, stainless } from '../common/metals';
import { capScrew, DEG, slab } from '../roots-blower/shapes';
import { shape, type ShapeId } from './glb';
import { BUSH, BUSH_RATIO, CLAMP, COMP, CORE, CWHEEL, GATE, PLATE, SHAFT, SHIELD, THRUST, TWHEEL } from './params';
import { compressorWheel, turbineWheel } from './wheels';

const L = (bg: string, en: string): LText => ({ bg, en });
type V3 = [number, number, number];
type Build = (ctx: PartBuildContext) => THREE.Object3D;

function meshes(list: [THREE.BufferGeometry[], THREE.Material][]): THREE.Group {
  const g = new THREE.Group();
  for (const [geos, m] of list) if (geos.length) g.add(new THREE.Mesh(merge(geos), m));
  return g;
}
const turned = (profile: Pt[], seg = 48): THREE.BufferGeometry => creased(revolve(profile, seg), 34);
const ring = (ri: number, ro: number, z0: number, z1: number, c = 0.3, seg = 48): THREE.BufferGeometry => revolve(ringProfile(ri, ro, z0, z1, c), seg);
/** A part of the file as it is. */
const cast = (id: ShapeId, m: THREE.Material): THREE.Mesh => new THREE.Mesh(shape(id), m);

/** A closed profile of [radius, z] swept round the shaft from a0 to a1 (degrees), closed at both ends. */
function arcSweep(profile: Pt[], a0: number, a1: number, seg = 60): THREE.BufferGeometry {
  const pos: number[] = [];
  const at = ([r, z]: Pt, i: number): V3 => {
    const a = (a0 + ((a1 - a0) * i) / seg) * DEG;
    return [r * Math.cos(a), r * Math.sin(a), z];
  };
  const n = profile.length;
  for (let i = 0; i < seg; i++)
    for (let k = 0; k < n; k++) {
      const [a, b, c, d] = [at(profile[k], i), at(profile[k], i + 1), at(profile[(k + 1) % n], i + 1), at(profile[(k + 1) % n], i)];
      pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    }
  const faces = THREE.ShapeUtils.triangulateShape(profile.map(([r, z]) => new THREE.Vector2(r, z)), []);
  for (const [a, b, c] of faces) pos.push(...at(profile[a], 0), ...at(profile[b], 0), ...at(profile[c], 0), ...at(profile[a], seg), ...at(profile[c], seg), ...at(profile[b], seg));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return creased(g, 30);
}
/** A split ring in a groove, open at angle `at` by `gap` degrees. */
const splitRing = (ri: number, ro: number, z0: number, z1: number, at: number, gap: number): THREE.BufferGeometry => arcSweep([[ri, z0], [ro, z0], [ro, z1], [ri, z1]], at + gap / 2, at + 360 - gap / 2, 48);

/** A round bar between two points. */
function bar(a: V3, b: V3, r: number, seg = 24): THREE.BufferGeometry {
  const [p, q] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
  const d = q.clone().sub(p);
  return new THREE.CylinderGeometry(r, r, d.length(), seg).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate(...p.add(q).multiplyScalar(0.5).toArray());
}

// ------------------------------------------------------------------ Bearing housing

const bearingHousing: Build = ({ materials: m }) => cast('bearingHousing', castIron(m));

/** The bush turns by itself at a share of the shaft's speed: a named child for PartDef.spin. */
const bush: Build = ({ materials: m }) => {
  const mesh = cast('bush', bronze(m));
  mesh.name = 'bush';
  mesh.position.z = -BUSH.B / 2;
  const turning = new THREE.Group().add(mesh);
  turning.name = 'float';
  return new THREE.Group().add(turning);
};

const snapRings = (inner: boolean): Build => ({ materials: m }) => {
  const at = inner ? [BUSH.front - BUSH.ring, BUSH.rear + BUSH.B] : [BUSH.front + BUSH.B, BUSH.rear - BUSH.ring];
  return new THREE.Mesh(merge(at.map((z) => splitRing(5.3, BUSH.ringR, z + 0.05, z + BUSH.ring - 0.05, -90, 60))), m.steel());
};

const thrustBearing: Build = ({ materials: m }) => meshes([[[ring(11.4, THRUST.ro, THRUST.z1, PLATE.z0, 0.2)], m.steel()]]).add(cast('thrustBearing', bronze(m)));

const thrustWasher: Build = ({ materials: m }) => {
  const { back, z0, collar: R } = THRUST;
  const b = SHAFT.neck / 2 + 0.02;
  return new THREE.Mesh(turned([[b, back], [R - 0.3, back], [R, back + 0.3], [R, z0], [b, z0], [b, back]]), m.steel());
};
/** The other disc in front of the thrust bearing; its sleeve carries the cold seal and the compressor wheel sits on it. */
const collar: Build = ({ materials: m }) => {
  const b = SHAFT.neck / 2 + 0.02;
  const { z0, z1, front, collar: R } = THRUST;
  const [g0, g1] = [11.4, 12.9]; // groove of the sealing ring
  return new THREE.Mesh(
    turned([[b, z0], [THRUST.bore - 0.2, z0], [THRUST.bore - 0.2, z1 + 0.1], [R, z1 + 0.1], [R, z1 + 1.2], [R - 0.3, z1 + 1.5], [PLATE.bore - 0.1, z1 + 1.5], [PLATE.bore - 0.1, g0], [6.4, g0], [6.4, g1], [PLATE.bore - 0.1, g1], [PLATE.bore - 0.1, front], [b, front], [b, z0]]),
    m.steel(),
  );
};
const coldSeal: Build = ({ materials: m }) => new THREE.Mesh(splitRing(6.6, PLATE.bore - 0.02, 11.5, 12.8, 60, 5), m.darkSteel());
const HOT = { g0: -28, g1: -26.4 };
const hotSeal: Build = ({ materials: m }) => new THREE.Mesh(splitRing(5.7, CORE.sealR - 0.05, HOT.g0 + 0.1, HOT.g1 - 0.1, 60, 5), m.darkSteel());

const backPlate: Build = ({ materials: m }) => meshes([[[ring(PLATE.spigot - 1.45, PLATE.spigot + 0.08, 14.8, 16.4, 0.5, 72)], gasket(m)]]).add(cast('backPlate', machinedAluminium(m)));
const plateScrews: Build = ({ materials: m }) => new THREE.Mesh(merge([45, 135, 225, 315].map((a) => {
  const z = PLATE.recessZ - 0.1;
  const slot = new THREE.CircleGeometry(1.7, 6).translate(0, 0, z + 0.02);
  return merge([turned([[0, 2.5], [2.1, 2.5], [2.5, 2.9], [2.5, z - 2.4], [4.9, z], [0, z]], 24), slot]).translate(PLATE.screwR * Math.cos(a * DEG), PLATE.screwR * Math.sin(a * DEG), 0);
})), blackSteel(m));

// ------------------------------------------------------------------ What turns

const shaft: Build = ({ materials: m }) => {
  const r = SHAFT.sealD / 2;
  const [d, n] = [SHAFT.d / 2, SHAFT.neck / 2];
  const bars = [
    turned([[r, SHAFT.seal0], [r, HOT.g0], [5.5, HOT.g0], [5.5, HOT.g1], [r, HOT.g1], [r, SHAFT.seal1], [d, SHAFT.seal1], [d, SHAFT.step - 0.2], [d - 0.2, SHAFT.step], [n, SHAFT.step], [n, SHAFT.thread]]),
    threadedRod(SHAFT.neck / 2, SHAFT.end - SHAFT.thread, 0.5).rotateX(Math.PI / 2).translate(0, 0, (SHAFT.end + SHAFT.thread) / 2),
  ];
  return meshes([[[turbineWheel()], nickelAlloy(m)], [bars, m.steel()]]);
};
const compressor: Build = ({ materials: m }) => new THREE.Mesh(compressorWheel(), machinedAluminium(m));
const nut: Build = ({ materials: m }) => new THREE.Mesh(merge([ring(SHAFT.neck / 2 + 0.05, 5.4, CWHEEL.nose, CWHEEL.nose + 0.8, 0.1, 32), hexBolt(5, 4, { nut: true }).rotateX(Math.PI / 2).translate(0, 0, CWHEEL.nose + 2.8)]), m.darkSteel());

// ------------------------------------------------------------------ Hot side

const heatShield: Build = ({ materials: m }) => {
  const { z0, z1, r, bore, t } = SHIELD;
  return new THREE.Mesh(turned([[bore, z1], [r - 1.5, z1], [r - 0.5, z1 + 0.5], [r, z1 + 1.5], [r, z0], [r - t, z0], [r - t, z1 + 1.8], [r - t - 1, z1 + t], [bore, z1 + t], [bore, z1]], 64), stainless(m));
};
const turbineHousing: Build = ({ materials: m }) => cast('turbineHousing', castIron(m));

/** V-band: a sheet ring whose slanted sides pull the two lips together when its bolt is tightened. */
const clamp: Build = ({ materials: m }) => {
  const zc = -20;
  const [w, h] = [3.8, 5.3];
  const inside: Pt[] = [[33, zc - h], [CORE.lipR + 0.25, zc - w], [CORE.lipR + 0.25, zc + w], [33, zc + h]];
  const outside: Pt[] = [[34, zc + h + 0.9], [CORE.lipR + 1.45, zc + w + 0.6], [CORE.lipR + 1.45, zc - w - 0.6], [34, zc - h - 0.9]];
  const gap = 14;
  const band = arcSweep([...inside, ...outside].reverse(), CLAMP.at + gap / 2, CLAMP.at + 360 - gap / 2, 72);
  // Two loops of sheet round the pins, and the T-bolt between them. Drawn with the gap at the top, then turned.
  const turn = (CLAMP.at - 90) * DEG;
  const loops = [1, -1].map((s) => new THREE.CylinderGeometry(4, 4, 7.4, 28).rotateX(Math.PI / 2).translate(s * 9, 41.2, zc));
  const bolt = new THREE.CylinderGeometry(2.4, 2.4, 31, 20).rotateZ(Math.PI / 2).translate(1.5, 41.2, zc);
  const nutG = hexBolt(4.6, 5, { nut: true }).rotateZ(-Math.PI / 2).translate(14.4, 41.2, zc);
  const head = hexBolt(4.6, 3.4).rotateZ(Math.PI / 2).translate(-14.4, 41.2, zc);
  return meshes([[[band, ...loops.map((g) => g.rotateZ(turn))], stainless(m)], [[bolt, nutG, head].map((g) => g.rotateZ(turn)), m.darkSteel()]]);
};

/** The valve of the wastegate on its arm, the pin through the wall and the lever outside, about the pin's axis. */
const wastegate: Build = ({ materials: m }) => {
  const { x, y, z, d, valve: [vx, vy], valveR, valveT, face, leverX, pinY } = GATE;
  const [dy, dz] = [vy - y, face - z]; // from the axis to the seat
  const disc = turned([[0, -valveT], [valveR - 0.8, -valveT], [valveR, -valveT + 0.8], [valveR, -0.02], [0, -0.02]]).translate(vx, dy, dz);
  const stem = bar([vx, dy, dz - valveT + 0.2], [vx, dy, dz - valveT - 4.2], 2.6);
  const cap = turned([[0, -9.2], [3.6, -9.2], [4.2, -8.6], [4.2, -7.6], [0, -7.6]], 24).translate(vx, dy, dz + 0.4);
  // The arm: a plate from the eye round the pin up to the stem.
  const a = Math.atan2(dz - valveT - 2 + 0, dy);
  const len = Math.hypot(dy, dz - valveT - 2);
  const s = new THREE.Shape();
  s.absarc(0, 0, 5, Math.PI / 2, 1.5 * Math.PI, false);
  s.absarc(len, 0, 2.2, -Math.PI / 2, Math.PI / 2, false);
  s.closePath();
  const arm = slab(s, -4, 4, 0.8, 10).applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, Math.cos(a), Math.sin(a)), new THREE.Vector3(0, -Math.sin(a), Math.cos(a)), new THREE.Vector3(1, 0, 0))).translate(vx, 0, 0);
  const pin = bar([leverX[0] - 0.8, 0, 0], [vx + 5, 0, 0], d / 2 - 0.1, 28);
  // The lever outside, drawn in (y, z) and stood up across x.
  const l = new THREE.Shape();
  l.absarc(0, 0, 6, Math.PI, 2 * Math.PI, false);
  l.absarc(0, pinY - y, 4.2, 0, Math.PI, false);
  l.closePath();
  const lever = slab(l, leverX[0], leverX[1], 0.4, 14).applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0)));
  const small = bar([leverX[0] + 0.5, pinY - y, 0], [-83.4, pinY - y, 0], 1.95, 20);
  const g = meshes([[[disc, stem, cap, arm], nickelAlloy(m)], [[pin, lever, small], m.darkSteel()]]);
  void x;
  return g;
};

// ------------------------------------------------------------------ Cold side and control

const compressorHousing: Build = ({ materials: m }) => cast('compressorHousing', castAluminium(m));

/** Six bolts from behind; two of them also hold the bracket of the actuator. */
const housingBolts: Build = ({ materials: m }) => new THREE.Mesh(merge(COMP.ears.map(([x, y], i) => {
  const z = i < 2 ? BRACKET_Z : PLATE.z0;
  return merge([capScrew(5, [x, y, z], [0, 0, -1]), bar([x, y, z - 0.5], [x, y, PLATE.face + COMP.bolt.deep - 1.5], 2.45, 16)]);
})), blackSteel(m));
const BRACKET_Z = 8.1;

const actuator: Build = ({ materials: m }) => new THREE.Group().add(cast('bracket', m.steel()), cast('canister', stainless(m)));

/** The rod, about the axis of its eye: it runs to the canister, a little askew. */
const rod: Build = ({ materials: m }) => {
  const dy = GATE.rodY - GATE.pinY;
  const dz = GATE.rodZ - GATE.z;
  const at = (f: number): V3 => [0, dy * f, dz * f];
  const eye = new THREE.Shape();
  eye.absarc(0, 0, 4.4, 0, 2 * Math.PI, false);
  eye.holes.push(new THREE.Path().absarc(0, 0, 2.05, 0, 2 * Math.PI, true));
  const head = slab(eye, -1.9, 1.9, 0.4, 14).rotateY(Math.PI / 2);
  return meshes([
    [[bar(at(0.036), at(1), 1.7, 18)], m.steel()],
    [[head, bar(at(0.035), at(0.4), 2.2, 18), bar(at(0.4), at(0.425), 3.1, 6)], m.darkSteel()],
  ]);
};

const HOSE: V3[] = [[-17.5, -61.5, 59.5], [-23.3, -52, 59.5], [-29.5, -42, 59.6], [-35.1, -32, 59.2], [-40, -22, 58.4], [-46, -12, 57.7], [-53, -4.5, 57.8], [-60.6, 1, 57.9]];
const hose: Build = ({ materials: m }) => {
  const curve = new THREE.CatmullRomCurve3(HOSE.map((p) => new THREE.Vector3(...p)));
  const [along, around] = [40, 14];
  const tube = new THREE.TubeGeometry(curve, along, 2.8, around, false).toNonIndexed();
  // (closed at both ends, or a section would show it empty)
  const q = new THREE.TubeGeometry(curve, along, 2.8, around, false).attributes.position;
  const at = (i: number, k: number): number[] => [q.getX(i * (around + 1) + (k % around)), q.getY(i * (around + 1) + (k % around)), q.getZ(i * (around + 1) + (k % around))];
  const caps: number[] = [];
  for (let k = 1; k < around - 1; k++) caps.push(...at(0, 0), ...at(0, k), ...at(0, k + 1), ...at(along, 0), ...at(along, k + 1), ...at(along, k));
  const lids = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(caps, 3));
  const ends = [0, 1].map((t) => bar(curve.getPointAt(t ? 0.94 : 0.03).toArray() as V3, curve.getPointAt(t ? 0.98 : 0.07).toArray() as V3, 3.3, 20));
  return meshes([[[tube, lids], gasket(m)], [ends, m.steel()]]).add(cast('nipple', m.paint('#b8944a', 0.9, 0.3)));
};

// ------------------------------------------------------------------ The list

type Entry = Omit<PartDef, 'meta' | 'position'> & { position?: V3; name: LText; label: LText; material: LText; func: LText; dims?: PartDef['meta']['dims'] };
const part = ({ name, label, material, func, dims, position, ...p }: Entry): PartDef => ({ position: position ?? [0, 0, 0], ...p, meta: { name, label, material, func, dims: dims ?? [] } });

/** The turning body has its axis towards the back (−z), so that a positive speed is clockwise seen from the front. */
function facingBack(p: PartDef): PartDef {
  if (!p.body) return p;
  const turn = ([x, y, z]: V3): V3 => [-x || 0, y, -z || 0];
  const build = p.spin
    ? p.build // (a bush looks the same from both ends)
    : (ctx: PartBuildContext): THREE.Object3D => {
        const inner = p.build(ctx);
        inner.rotation.y = Math.PI;
        return new THREE.Group().add(inner);
      };
  return { ...p, build, position: turn(p.position), approach: p.approach && turn(p.approach), explode: { ...p.explode, offset: turn(p.explode.offset) } };
}

const IRON = L('Топлоустойчив чугун', 'Heat-resistant cast iron');
const ALLOY = L('Лята алуминиева сплав', 'Cast aluminium alloy');
const STEEL = L('Легирана стомана', 'Alloy steel');
const BRONZE = L('Лагерен бронз', 'Bearing bronze');

export function makeParts(): PartDef[] {
  const bushes = [
    { id: 'bushRear', z: BUSH.rear, out: -22, bg: 'Задна', en: 'Rear', side: L('Стои откъм турбината.', 'It sits at the turbine end.') },
    { id: 'bushFront', z: BUSH.front, out: 24, bg: 'Предна', en: 'Front', side: L('Стои откъм компресора.', 'It sits at the compressor end.') },
  ].map((b) => part({
    id: b.id, body: 'rotor', position: [0, 0, b.z + BUSH.B / 2], build: bush, spin: { float: BUSH_RATIO }, castShadow: false, explode: { offset: [0, 0, b.out], order: 3 }, approach: [0, 0, b.out < 0 ? -50 : 50],
    name: L(`${b.bg} плаваща втулка`, `${b.en} floating bush`), label: L('Втулка', 'Bush'), material: BRONZE,
    func: L(`Плава между два маслени слоя – един откъм вала и един откъм корпуса – и сама се върти по-бавно от вала. ${b.side.bg}`, `Floats between two films of oil, one at the shaft and one at the housing, and turns by itself slower than the shaft. ${b.side.en}`),
    dims: [{ label: L('d × D × B', 'd × D × B'), value: `${BUSH.d} × ${BUSH.D} × ${BUSH.B}` }],
  }));
  const list: PartDef[] = [
    part({
      id: 'bearingHousing', fixed: true, build: bearingHousing, explode: { offset: [0, 0, 0], order: 0 },
      name: L('Лагерен корпус', 'Bearing housing'), label: L('Лагерен корпус', 'Bearing housing'), material: L('Чугун', 'Cast iron'),
      func: L('Носи лагерите на вала. Маслото влиза отгоре под налягане и изтича надолу само; през двата отвора отстрани минава охлаждаща вода.', 'Carries the bearings of the shaft. Oil comes in on top under pressure and runs out below by itself; cooling water passes through the two ports at the sides.'),
    }),
    ...([true, false] as const).map((inner) => part({
      id: inner ? 'snapInner' : 'snapOuter', build: snapRings(inner), castShadow: false, explode: { offset: inner ? [0, 50, 0] : [0, 50, 24], order: inner ? 4 : 3 }, approach: [0, 0, 50],
      name: inner ? L('Вътрешни осигурителни пръстени', 'Inner snap rings') : L('Външни осигурителни пръстени', 'Outer snap rings'), label: L('Пръстени', 'Snap rings'), material: L('Пружинна стомана', 'Spring steel'),
      func: inner
        ? L('Стоят в канали в отвора и спират двете втулки откъм средата.', 'Sit in grooves of the bore and stop the two bushes towards the middle.')
        : L('Спират двете втулки откъм колелата. Така всяка втулка е затворена между два пръстена и не може да се плъзне по вала.', 'Stop the two bushes towards the wheels. So each bush is shut in between two rings and cannot slide along the shaft.'),
    })),
    ...bushes,
    part({
      id: 'hotSeal', build: hotSeal, castShadow: false, explode: { offset: [0, 0, -23], order: 4 }, approach: [0, 0, -40],
      name: L('Уплътнителен пръстен при турбината', 'Sealing ring at the turbine'), label: L('Уплътнение', 'Seal'), material: L('Топлоустойчива стомана', 'Heat-resistant steel'),
      func: L('Стои неподвижен в корпуса, а каналът на вала се върти около него. Не пуска газа при маслото и маслото в турбината.', 'Stands still in the housing while the groove of the shaft turns round it. Keeps the gas out of the oil and the oil out of the turbine.'),
    }),
    part({
      id: 'heatShield', build: heatShield, castShadow: false, explode: { offset: [0, 0, -34], order: 4 }, approach: [0, 0, -40],
      name: L('Топлинен щит', 'Heat shield'), label: L('Топлинен щит', 'Heat shield'), material: L('Неръждаема ламарина', 'Stainless sheet'),
      func: L('Тънка чашка, която пази лагерите и маслото от топлината на турбинното колело.', 'A thin cup that keeps the heat of the turbine wheel away from the bearings and the oil.'),
    }),
    part({
      id: 'shaft', body: 'rotor', build: shaft, explode: { offset: [0, 0, -122], order: 5 }, approach: [0, 0, -110],
      name: L('Вал с турбинно колело', 'Shaft with the turbine wheel'), label: L('Вал с турбина', 'Turbine and shaft'), material: L('Никелова сплав, заварена към стоманен вал', 'Nickel alloy welded to a steel shaft'),
      func: L('Горещият газ удря лопатките, минава между тях и ги завърта; валът предава мощността на компресорното колело.', 'The hot gas meets the blades, passes between them and turns them; the shaft takes the power to the compressor wheel.'),
      dims: [{ label: L('Колело', 'Wheel'), value: `ø${TWHEEL.d2}` }, { label: L('Лопатки', 'Blades'), value: `${TWHEEL.main}` }, { label: L('Вал', 'Shaft'), value: `ø${SHAFT.d}` }],
    }),
    part({
      id: 'thrustWasher', body: 'rotor', build: thrustWasher, castShadow: false, explode: { offset: [0, 0, 30], order: 4 }, approach: [0, 0, 60],
      name: L('Опорна шайба на осевия лагер', 'Thrust washer'), label: L('Опорна шайба', 'Thrust washer'), material: STEEL,
      func: L('Опира в стъпалото на вала и се върти с него. Осевият лагер я спира, когато силата тегли вала напред.', 'Rests against the step of the shaft and turns with it. The thrust bearing stops it when the force pulls the shaft forwards.'),
    }),
    part({
      id: 'thrustBearing', build: thrustBearing, castShadow: false, explode: { offset: [0, 0, 39], order: 3 }, approach: [0, 0, 50],
      name: L('Осев лагер', 'Thrust bearing'), label: L('Осев лагер', 'Thrust bearing'), material: BRONZE,
      func: L('Неподвижна плочка с маслени канали. Поема силата, с която двете колела теглят вала надлъжно.', 'A fixed plate with oil grooves. Takes the force with which the two wheels pull the shaft along its axis.'),
      dims: [{ label: L('Дебелина', 'Thickness'), value: `${(THRUST.z1 - THRUST.z0).toFixed(1)} mm` }],
    }),
    part({
      id: 'collar', body: 'rotor', build: collar, castShadow: false, explode: { offset: [0, 0, 51], order: 4 }, approach: [0, 0, 60],
      name: L('Опорна втулка', 'Thrust collar'), label: L('Опорна втулка', 'Thrust collar'), material: STEEL,
      func: L('Върти се с вала. Дискът ѝ опира в осевия лагер отпред, а в канала ѝ стои уплътнителният пръстен.', 'Turns with the shaft. Its disc meets the thrust bearing from the front, and its groove holds the sealing ring.'),
    }),
    part({
      id: 'backPlate', build: backPlate, explode: { offset: [0, 0, 69], order: 2 }, approach: [0, 0, 70],
      name: L('Задна плоча на компресора', 'Compressor back plate'), label: L('Задна плоча', 'Back plate'), material: L('Алуминий, обработен', 'Machined aluminium'),
      func: L('Затваря корпуса на компресора отзад. Гуменият пръстен в канала ѝ не пуска сгъстения въздух навън.', 'Closes the compressor housing from behind. The rubber ring in its groove keeps the compressed air in.'),
    }),
    part({
      id: 'coldSeal', build: coldSeal, castShadow: false, explode: { offset: [0, 0, 58], order: 3 }, approach: [0, 0, 40],
      name: L('Уплътнителен пръстен при компресора', 'Sealing ring at the compressor'), label: L('Уплътнение', 'Seal'), material: STEEL,
      func: L('Не пуска маслото от лагерите във въздуха към двигателя.', 'Keeps the oil of the bearings out of the air for the engine.'),
    }),
    part({
      id: 'plateScrews', build: plateScrews, castShadow: false, explode: { offset: [0, 0, 90], order: 2 }, approach: [0, 0, 40],
      name: L('Винтове на задната плоча M5', 'Screws of the back plate M5'), label: L('Винтове M5', 'Screws M5'), material: L('Стомана 10.9', 'Steel 10.9'),
      func: L('Стягат плочата към лагерния корпус. Главите им са скрити, за да не пречат на колелото.', 'Clamp the plate to the bearing housing. Their heads are sunk so that they clear the wheel.'),
    }),
    part({
      id: 'compressorWheel', body: 'rotor', build: compressor, explode: { offset: [0, 0, 98], order: 5 }, approach: [0, 0, 80],
      name: L('Компресорно колело', 'Compressor wheel'), label: L('Компресорно колело', 'Compressor wheel'), material: L('Фрезован алуминий', 'Milled aluminium'),
      func: L('Засмуква въздуха по оста и го изхвърля встрани с голяма скорост. Късите лопатки между дългите правят място на входа.', 'Draws the air in along the axis and throws it outwards at high speed. The short blades between the long ones leave room at the inlet.'),
      dims: [{ label: L('Колело', 'Wheel'), value: `ø${CWHEEL.d2}` }, { label: L('Лопатки', 'Blades'), value: `${CWHEEL.main} + ${CWHEEL.split}` }],
    }),
    part({
      id: 'nut', body: 'rotor', build: nut, explode: { offset: [0, 0, 120], order: 6 }, approach: [0, 0, 60],
      name: L('Гайка на вала', 'Shaft nut'), label: L('Гайка', 'Nut'), material: STEEL,
      func: L('Притиска колелото и опорната втулка към вала; въртящият момент се предава само с триене. Резбата е лява, за да не се развива.', 'Clamps the wheel and the collar to the shaft; the torque passes by friction alone. The thread is left-handed so that it does not work loose.'),
    }),
    part({
      id: 'turbineHousing', build: turbineHousing, explode: { offset: [0, 0, -175], order: 4 }, approach: [0, 0, -120],
      name: L('Корпус на турбината', 'Turbine housing'), label: L('Турбинен корпус', 'Turbine housing'), material: IRON,
      func: L('Охлювът се стеснява и води отработилия газ равномерно около цялото колело. Кръглият отвор до изхода е за клапана, който пуска излишния газ покрай колелото.', 'The scroll narrows and brings the exhaust gas evenly to the whole wheel. The round port by the outlet belongs to the valve that lets spare gas past the wheel.'),
    }),
    part({
      id: 'clamp', build: clamp, explode: { offset: [60, 60, -50], order: 3 }, approach: [60, 60, 0],
      name: L('Скоба с V-профил', 'V-band clamp'), label: L('Скоба', 'Clamp'), material: L('Неръждаема стомана', 'Stainless steel'),
      func: L('Наклонените ѝ стени събират двата ръба, когато болтът се стегне. Преди стягането корпусът може да се завърти в нужното положение.', 'Its slanted sides draw the two lips together when the bolt is tightened. Until then the housing can be turned to the position the car needs.'),
    }),
    part({
      id: 'compressorHousing', build: compressorHousing, explode: { offset: [0, 0, 170], order: 5 }, approach: [0, 0, 120],
      name: L('Корпус на компресора', 'Compressor housing'), label: L('Компресорен корпус', 'Compressor housing'), material: ALLOY,
      func: L('Охлювът се разширява: въздухът се забавя в него и скоростта му става налягане. Хлабината до лопатките е 0,3 mm.', 'The scroll widens: the air slows down in it and its speed turns into pressure. The gap to the blades is 0.3 mm.'),
    }),
    part({
      id: 'actuator', build: actuator, explode: { offset: [-70, 0, 70], order: 4 }, approach: [-60, 0, 0],
      name: L('Задвижка на клапана', 'Wastegate actuator'), label: L('Задвижка', 'Actuator'), material: L('Стоманена ламарина', 'Sheet steel'),
      func: L('Вътре има мембрана с пружина. Когато налягането надвие пружината, пръчката излиза и отваря клапана.', 'Holds a diaphragm with a spring. When the pressure beats the spring, the rod moves out and opens the valve.'),
    }),
    part({
      id: 'housingBolts', build: housingBolts, explode: { offset: [0, 0, 40], order: 2 }, approach: [0, 0, -40],
      name: L('Болтове на компресорния корпус M5', 'Bolts of the compressor housing M5'), label: L('Болтове M5', 'Bolts M5'), material: L('Стомана 8.8', 'Steel 8.8'),
      func: L('Стягат корпуса към задната плоча; два от тях държат и задвижката.', 'Clamp the housing to the back plate; two of them hold the actuator as well.'),
    }),
    part({
      id: 'wastegate', position: [0, GATE.y, GATE.z], build: wastegate, explode: { offset: [0, 0, -240], order: 5 }, approach: [0, 0, -60],
      name: L('Предпазен клапан (wastegate)', 'Wastegate valve'), label: L('Клапан', 'Wastegate'), material: IRON,
      func: L('Отворен, той пуска част от газа право към изхода. Така турбината не се развърта безкрайно и налягането остава колкото е зададено.', 'Open, it lets part of the gas straight to the outlet. So the turbine does not run away and the boost stays where it is set.'),
    }),
    part({
      id: 'rod', position: [GATE.rodX, GATE.pinY, GATE.z], build: rod, explode: { offset: [-70, 0, -40], order: 5 }, approach: [-50, 0, 0],
      name: L('Пръчка на задвижката', 'Actuator rod'), label: L('Пръчка', 'Rod'), material: STEEL,
      func: L('Свързва мембраната с лоста на клапана. Дължината ѝ се настройва с резбата.', 'Joins the diaphragm to the lever of the valve. Its length is set by the thread.'),
    }),
    part({
      id: 'hose', build: hose, explode: { offset: [-40, -40, 190], order: 6 }, approach: [0, -30, 50],
      name: L('Маркуч за управляващото налягане', 'Control pressure hose'), label: L('Маркуч', 'Hose'), material: L('Гума', 'Rubber'),
      func: L('Носи налягането от изхода на компресора до мембраната.', 'Takes the pressure at the compressor’s outlet to the diaphragm.'),
    }),
  ];
  return list.map(facingBack);
}
