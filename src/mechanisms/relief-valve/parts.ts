/**
 * Parts of the pressure relief valve. Fixed: the valve block. Static: the sealing ring, the bonnet, the upper spring
 * plate, the adjusting screw and the lock nut. On the kinematic body 'valve' (local +Z = valve axis = world y): the
 * poppet and the spring, both moved by a drive hook through the working cycle (the poppet lifts, the spring is
 * squeezed by as much, its top stays under the plate).
 *
 * Intended contacts: the cone on the seat edge (shut); the spring on the collar of the poppet and under the plate,
 * centred by their spigots (0.3 mm clearance in the coils); the plate guided in the bonnet bore (0.5 mm); the screw
 * on the plate; the bonnet on the sealing ring, the ring on the top of the block; the lock nut on the bonnet top.
 */
import * as THREE from 'three';
import type { LText, PartBuildContext, PartDef } from '../../core/types';
import type { Pt } from '../../core/involute';
import { merge, revolve, ringProfile, threadedRod } from '../../three/geom';
import {
  BLOCK,
  DE,
  DI,
  LOCK_NUT,
  PLATE,
  R,
  SCREW,
  SEAT,
  SHOW_LIFT,
  SPRING,
  V0,
  WIRE,
  Y,
  cycleAt,
  plateTop,
  springTop,
  type Valve,
} from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');
export const BLOCK_COLOR = '#56616b';
export const SPRING_COLOR = '#2f5d93';

/** Turns a geometry built along +Z (a revolve or an extrusion) so that its axis is world +y. */
const upright = (g: THREE.BufferGeometry): THREE.BufferGeometry => g.rotateX(-Math.PI / 2);

/** A slab of the block between y0 and y1: the outline in the x–z plane (shape y = −z) extruded upwards. */
function slab(shape: THREE.Shape, y0: number, y1: number): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(shape, { depth: y1 - y0, bevelEnabled: false, curveSegments: 40 });
  return upright(g).translate(0, y0, 0);
}

/** The block outline in the x–z plane up to x = x1, with the four through holes and a round bore of radius r. */
function boredSquare(r: number, x1 = BLOCK.w / 2): THREE.Shape {
  const h = BLOCK.w / 2;
  const s = new THREE.Shape([new THREE.Vector2(-h, -h), new THREE.Vector2(x1, -h), new THREE.Vector2(x1, h), new THREE.Vector2(-h, h)]);
  addHoles(s);
  const bore = new THREE.Path();
  bore.absarc(0, 0, r, 0, Math.PI * 2, true);
  s.holes.push(bore);
  return s;
}

function addHoles(s: THREE.Shape): void {
  for (const [x, y] of [[1, 1], [-1, 1], [-1, -1], [1, -1]] as const) {
    const p = new THREE.Path();
    p.absarc(x * BLOCK.holeAt, y * BLOCK.holeAt, BLOCK.holeR, 0, Math.PI * 2, true);
    s.holes.push(p);
  }
}

/** The outline up to x = wall with the chamber and the tank port running from it to the wall (a notch). */
function portedSquare(): THREE.Shape {
  const h = BLOCK.w / 2;
  const x1 = BLOCK.wall;
  const w = R.tPort;
  const xc = Math.sqrt(R.chamber * R.chamber - w * w);
  const a = Math.asin(w / R.chamber);
  const s = new THREE.Shape();
  s.moveTo(x1, w);
  s.lineTo(x1, h);
  s.lineTo(-h, h);
  s.lineTo(-h, -h);
  s.lineTo(x1, -h);
  s.lineTo(x1, -w);
  s.lineTo(xc, -w);
  s.absarc(0, 0, R.chamber, -a, a, true);
  s.lineTo(x1, w);
  addHoles(s);
  return s;
}

/** The outer wall on the +x side, from the seat to the thread, with the round tank port drilled through it. */
function portWall(): THREE.BufferGeometry {
  const h = BLOCK.w / 2;
  const s = new THREE.Shape([new THREE.Vector2(-h, Y.seat), new THREE.Vector2(h, Y.seat), new THREE.Vector2(h, Y.threadBottom), new THREE.Vector2(-h, Y.threadBottom)]);
  const port = new THREE.Path();
  port.absarc(0, Y.tPort, R.tPort, 0, Math.PI * 2, true);
  s.holes.push(port);
  const g = new THREE.ExtrudeGeometry(s, { depth: h - BLOCK.wall, bevelEnabled: false, curveSegments: 40 });
  // Shape x → world −z, shape y → world y, the extrusion → world +x.
  return g.rotateY(Math.PI / 2).translate(BLOCK.wall, 0, 0);
}

/** The valve block: P port, drilling, seat bore, chamber with the T port, thread for the bonnet. */
function buildBlock({ materials }: PartBuildContext): THREE.Object3D {
  const portLo = Y.tPort - R.tPort;
  const portHi = Y.tPort + R.tPort;
  const g = merge([
    slab(boredSquare(R.pPort), Y.bodyBottom, Y.pPortTop),
    slab(boredSquare(R.drill), Y.pPortTop, Y.drillTop),
    slab(boredSquare(R.seat), Y.drillTop, Y.seat),
    slab(boredSquare(R.chamber, BLOCK.wall), Y.seat, portLo),
    slab(portedSquare(), portLo, portHi),
    slab(boredSquare(R.chamber, BLOCK.wall), portHi, Y.threadBottom),
    portWall(),
    slab(boredSquare(R.thread), Y.threadBottom, Y.bodyTop),
  ]);
  return new THREE.Mesh(g, materials.paint(BLOCK_COLOR, 0.6, 0.42));
}

/** The poppet: hardened cone, collar for the spring and the spigot that centres it (local +Z up, z = 0 on the seat). */
function poppetProfile(): Pt[] {
  return [
    [0, Y.poppetTip],
    [R.coneTip, Y.poppetTip],
    [R.cone, Y.coneTop],
    [R.cone, Y.collar0],
    [R.collar - 0.6, Y.collar0],
    [R.collar, Y.collar0 + 0.6],
    [R.collar, Y.collar1],
    [R.spigot, Y.collar1],
    [R.spigot, Y.spigotTop - 0.5],
    [R.spigot - 0.5, Y.spigotTop],
    [0, Y.spigotTop],
  ];
}

function buildPoppet({ materials }: PartBuildContext): THREE.Object3D {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(revolve(poppetProfile(), 48), materials.bearingSteel()));
  return g;
}

/** Height of the wire centreline after `turns` turns: a closed end turn, the active turns, a closed end turn. */
function coilHeight(turns: number, length: number): number {
  const d = SPRING.d;
  const n = SPRING.nActive;
  const pa = (length - 2 * d) / n;
  if (turns <= 1) return d * turns;
  if (turns <= 1 + n) return d + pa * (turns - 1);
  return d + pa * n + d * (turns - 1 - n);
}

/**
 * The helical spring at length `length`, its bottom on z = 0 (local +Z up): a tube along the helix, the two end
 * turns closed and ground flat (the vertices outside 0…length are pressed onto the two end planes).
 */
export function springGeometry(length: number, radial = 10, perTurn = 40): THREE.BufferGeometry {
  const total = SPRING.nTotal ?? SPRING.nActive + 2;
  const rm = SPRING.D / 2;
  class Helix extends THREE.Curve<THREE.Vector3> {
    constructor() {
      super();
    }
    override getPoint(t: number, target = new THREE.Vector3()): THREE.Vector3 {
      const turns = t * total;
      const a = turns * Math.PI * 2;
      return target.set(rm * Math.cos(a), rm * Math.sin(a), coilHeight(turns, length));
    }
  }
  const curve = new Helix();
  const tube = new THREE.TubeGeometry(curve, Math.round(total * perTurn), SPRING.d / 2, radial, false);
  tube.deleteAttribute('uv');
  const caps = [0, 1].map((t) => {
    const c = new THREE.CircleGeometry(SPRING.d / 2, radial);
    c.deleteAttribute('uv');
    const dir = curve.getTangent(t).multiplyScalar(t === 0 ? -1 : 1);
    c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir));
    c.translate(...curve.getPoint(t).toArray());
    return c;
  });
  const g = merge([tube, ...caps]);
  const pos = g.getAttribute('position');
  for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.min(length, Math.max(0, pos.getZ(i))));
  g.computeVertexNormals();
  return g;
}

function buildSpring(v: Valve) {
  return ({ materials }: PartBuildContext): THREE.Object3D => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(springGeometry(v.L1), materials.paint(SPRING_COLOR, 0.6, 0.35)));
    return g;
  };
}

/** The upper spring plate, from its spigot (bottom) to its top face, local +Z up, z = 0 on the spring. */
function buildPlate({ materials }: PartBuildContext): THREE.Object3D {
  const p: Pt[] = [
    [0, -PLATE.spigot],
    [R.spigot - 0.5, -PLATE.spigot],
    [R.spigot, -PLATE.spigot + 0.5],
    [R.spigot, 0],
    [PLATE.r, 0],
    [PLATE.r, PLATE.t - 0.6],
    [PLATE.r - 0.6, PLATE.t],
    [3, PLATE.t],
    [1.5, PLATE.t - 1.2],
    [0, PLATE.t - 1.2],
  ];
  return new THREE.Mesh(upright(revolve(p, 48)), materials.steel());
}

/** Sealing ring under the hexagon of the bonnet. */
function buildSeal({ materials }: PartBuildContext): THREE.Object3D {
  const g = upright(revolve(ringProfile(R.sealIn, R.sealOut, Y.bodyTop, Y.sealTop, 0.3), 48));
  return new THREE.Mesh(g, materials.paint('#b8733d', 0.8, 0.32));
}

/** A hexagon (across flats af) with a round hole, from y0 to y1, its flats facing ±x. */
function hexRing(af: number, rHole: number, y0: number, y1: number, bevel: number): THREE.BufferGeometry {
  const rc = af / Math.sqrt(3);
  const s = new THREE.Shape();
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3 + Math.PI / 6;
    if (k === 0) s.moveTo(rc * Math.cos(a), rc * Math.sin(a));
    else s.lineTo(rc * Math.cos(a), rc * Math.sin(a));
  }
  s.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, 0, rHole, 0, Math.PI * 2, true);
  s.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(s, {
    depth: y1 - y0 - 2 * bevel,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: 1,
    curveSegments: 40,
  });
  g.deleteAttribute('uv');
  return upright(g).translate(0, y0 + bevel, 0);
}

/** The bonnet: threaded spigot into the block, hexagon, the tube round the spring and the threaded top for the screw. */
function buildBonnet({ materials }: PartBuildContext): THREE.Object3D {
  const ro = R.thread - 0.2;
  const p: Pt[] = [
    [R.bonnetBore, Y.threadBottom],
    [ro - 0.6, Y.threadBottom],
    [ro, Y.threadBottom + 0.6],
    [ro, Y.sealTop],
    [R.bonnet, Y.hexTop],
    [R.bonnet, Y.bonnetTop - 1],
    [R.bonnet - 1, Y.bonnetTop],
    [R.screw + 0.6, Y.bonnetTop],
    [R.screw, Y.bonnetTop - 0.6],
    [R.screw, Y.boreTop],
    [R.bonnetBore, Y.boreTop],
    [R.bonnetBore, Y.threadBottom],
  ];
  const g = merge([upright(revolve(p, 56)), hexRing(R.bonnetAf, ro, Y.sealTop, Y.hexTop, 0.8)]);
  return new THREE.Mesh(g, materials.steel());
}

/** The adjusting screw M16×1.5 with a hexagon socket on top; bottom end at y = 0 (on the plate). */
function buildScrew({ materials }: PartBuildContext): THREE.Object3D {
  const top = 6;
  const rod = threadedRod(R.screw, SCREW.length - top, SCREW.pitch).translate(0, (SCREW.length - top) / 2, 0);
  const ring = new THREE.Shape();
  ring.absarc(0, 0, R.screw * 0.9, 0, Math.PI * 2, false);
  const hex = new THREE.Path();
  const rc = SCREW.socket / Math.sqrt(3);
  for (let k = 0; k <= 6; k++) {
    const a = (k * Math.PI) / 3;
    if (k === 0) hex.moveTo(rc * Math.cos(a), rc * Math.sin(a));
    else hex.lineTo(rc * Math.cos(a), rc * Math.sin(a));
  }
  ring.holes.push(hex);
  const cap = new THREE.ExtrudeGeometry(ring, { depth: top, bevelEnabled: false, curveSegments: 40 });
  cap.deleteAttribute('uv');
  const g = merge([rod, upright(cap).translate(0, SCREW.length - top, 0)]);
  return new THREE.Mesh(g, materials.darkSteel());
}

function buildNut({ materials }: PartBuildContext): THREE.Object3D {
  return new THREE.Mesh(hexRing(LOCK_NUT.af, R.screw - 0.4, 0, LOCK_NUT.h, 0.7), materials.steel());
}

/** Moves the poppet and the spring through the working cycle (one turn of the model's input = one cycle). */
const poppetDrive = (obj: THREE.Object3D, angle: number): void => {
  obj.position.z = cycleAt(angle / (Math.PI * 2)).lift * SHOW_LIFT;
};

export function springDrive(v: Valve) {
  return (obj: THREE.Object3D, angle: number): void => {
    const lift = cycleAt(angle / (Math.PI * 2), v).lift * SHOW_LIFT;
    obj.position.z = lift;
    obj.scale.z = (v.L1 - lift) / v.L1;
  };
}

export function makeParts(v: Valve = V0): PartDef[] {
  const top = plateTop(v);
  return [
    {
      id: 'body',
      position: [0, 0, 0],
      fixed: true,
      explode: { offset: [0, 0, 0], order: 0 },
      build: buildBlock,
      meta: {
        name: L('Корпус (блок)', 'Valve block'),
        label: L('Корпус', 'Block'),
        material: L('Стомана C45 (или сферографитен чугун), фосфатирана', 'Steel C45 (or ductile iron), phosphated'),
        func: L(
          `Носи седлото ø${SEAT.d} и двата отвора: P отдолу (от помпата) и T встрани (към резервоара). Четирите отвора ø${2 * BLOCK.holeR} са за болтовете към агрегата.`,
          `Carries the ø${SEAT.d} seat and the two ports: P from underneath (from the pump) and T on the side (to the tank). The four ø${2 * BLOCK.holeR} holes take the bolts to the power unit.`,
        ),
        dims: [
          { label: L('Размери', 'Size'), value: `${BLOCK.w} × ${BLOCK.w} × ${Y.bodyTop - Y.bodyBottom} mm` },
          { label: L('Седло', 'Seat'), value: `ø${SEAT.d} mm, A = ${(v.F1 / v.pSet).toFixed(1)} mm²` },
        ],
      },
    },
    {
      id: 'poppet',
      body: 'valve',
      position: [0, 0, 0],
      explode: { offset: [0, 0, 40], order: 7 },
      build: buildPoppet,
      drive: poppetDrive,
      meta: {
        name: L('Конус (затвор)', 'Poppet'),
        label: L('Конус', 'Poppet'),
        material: L('Стомана 100Cr6, закалена 60 HRC, шлифована', 'Steel 100Cr6, hardened to 60 HRC, ground'),
        func: L(
          `Конус 90° върху острия ръб на седлото. Налягането натиска площта A отдолу, пружината – яката отгоре. Над ${v.cfg.setBar} bar се вдига с ${nb(v.lift, 2)} mm и пропуска ${v.cfg.flow} l/min (в модела ходът е показан ${SHOW_LIFT} пъти по-голям).`,
          `A 90° cone on the sharp edge of the seat. The pressure pushes on area A from below, the spring on the collar from above. Above ${v.cfg.setBar} bar it lifts ${v.lift.toFixed(2)} mm and passes ${v.cfg.flow} L/min (the model shows the lift ${SHOW_LIFT} times larger).`,
        ),
        dims: [
          { label: L('Конус', 'Cone'), value: `${2 * SEAT.halfAngle}°` },
          { label: L('Яка / шийка', 'Collar / spigot'), value: `ø${2 * R.collar} / ø${(2 * R.spigot).toFixed(1)} mm` },
        ],
      },
    },
    {
      id: 'spring',
      body: 'valve',
      position: [0, 0, Y.collar1],
      explode: { offset: [0, 0, 60], order: 6 },
      build: buildSpring(v),
      drive: springDrive(v),
      meta: {
        name: L('Винтова натискна пружина', 'Helical compression spring'),
        label: L('Пружина', 'Spring'),
        material: L(`Пружинна тел EN 10270-1 – ${WIRE.grade}, ø${WIRE.d}, Rm ≥ ${WIRE.Rm} MPa`, `Spring wire EN 10270-1 – ${WIRE.grade}, ø${WIRE.d}, Rm ≥ ${WIRE.Rm} MPa`),
        func: L(
          `Държи конуса на седлото с F₁ = ${nb(v.F1, 0)} N. Коравина R = ${nb(v.R, 1)} N/mm; сгъстена е с ${nb(v.s1, 1)} mm от L₀ = ${SPRING.L0} до L₁ = ${nb(v.L1, 1)} mm. Двете крайни навивки са затворени и шлифовани – пружината стои право.`,
          `Holds the poppet on its seat with F₁ = ${v.F1.toFixed(0)} N. Rate R = ${v.R.toFixed(1)} N/mm; squeezed ${v.s1.toFixed(1)} mm from L₀ = ${SPRING.L0} to L₁ = ${v.L1.toFixed(1)} mm. The two end coils are closed and ground – the spring stands square.`,
        ),
        dims: [
          { label: L('d × D', 'd × D'), value: `${SPRING.d} × ${SPRING.D} mm (De ${DE}, Di ${DI})` },
          { label: L('Навивки работни / общо', 'Coils active / in all'), value: `${SPRING.nActive} / ${SPRING.nTotal}` },
          { label: L('L₀ / L₁ / Lc', 'L₀ / L₁ / Lc'), value: `${SPRING.L0} / ${(v.L1).toFixed(1)} / ${v.Lc} mm` },
        ],
      },
    },
    {
      id: 'plate',
      position: [0, springTop(v), 0],
      explode: { offset: [0, 80, 0], order: 5 },
      build: buildPlate,
      meta: {
        name: L('Горна опорна шайба', 'Upper spring plate'),
        label: L('Шайба', 'Plate'),
        material: L('Стомана C45', 'Steel C45'),
        func: L(
          'Предава силата на регулиращия винт към пружината. Води се в отвора на капака и държи горния край на пружината перпендикулярен на оста – затова пружината не може да изкълчи.',
          'Passes the force of the adjusting screw to the spring. It is guided in the bore of the bonnet and keeps the top of the spring square to the axis – that is why the spring cannot buckle.',
        ),
        dims: [{ label: L('Диаметър', 'Diameter'), value: `ø${2 * PLATE.r} mm` }],
      },
    },
    {
      id: 'seal',
      position: [0, 0, 0],
      explode: { offset: [0, 125, 0], order: 4 },
      build: buildSeal,
      meta: {
        name: L('Уплътнителен пръстен', 'Sealing ring'),
        label: L('Уплътнение', 'Seal'),
        material: L('Мед, отгрята', 'Copper, annealed'),
        func: L(
          'Уплътнява резбата на капака: маслото в камерата е под налягането на резервоара, но при отваряне има удари.',
          'Seals the thread of the bonnet: the oil in the chamber is at tank pressure, but there are surges when the valve opens.',
        ),
        dims: [{ label: L('Размер', 'Size'), value: `ø${(2 * R.sealIn).toFixed(1)} × ø${2 * R.sealOut} × ${(Y.sealTop - Y.bodyTop).toFixed(1)} mm` }],
      },
    },
    {
      id: 'bonnet',
      position: [0, 0, 0],
      explode: { offset: [0, 140, 0], order: 3 },
      build: buildBonnet,
      meta: {
        name: L('Капак (корпус на пружината)', 'Bonnet (spring housing)'),
        label: L('Капак', 'Bonnet'),
        material: L('Стомана C45, поцинкована', 'Steel C45, zinc plated'),
        func: L(
          'Завива се в блока с резба M36×1,5 и носи пружината. Отгоре има резба M16×1,5 за регулиращия винт.',
          'Screws into the block with an M36×1.5 thread and houses the spring. At the top it has an M16×1.5 thread for the adjusting screw.',
        ),
        dims: [
          { label: L('Шестостен (ключ)', 'Hexagon across flats'), value: `${R.bonnetAf} mm` },
          { label: L('Отвор за пружината', 'Spring bore'), value: `ø${2 * R.bonnetBore} mm` },
        ],
      },
    },
    {
      id: 'screw',
      position: [0, top, 0],
      explode: { offset: [0, 190, 0], order: 2 },
      build: buildScrew,
      meta: {
        name: L('Регулиращ винт', 'Adjusting screw'),
        label: L('Винт', 'Screw'),
        material: L('Стомана 10.9, чернена', 'Steel 10.9, black oxide'),
        func: L(
          `Натиска шайбата и с нея пружината. Един оборот = ${SCREW.pitch} mm = ${nb(v.R * SCREW.pitch, 0)} N = ${nb((v.R * SCREW.pitch) / (v.F1 / v.cfg.setBar), 1)} bar. Завива се с шестостенен ключ ${SCREW.socket}.`,
          `Presses on the plate and through it on the spring. One turn = ${SCREW.pitch} mm = ${(v.R * SCREW.pitch).toFixed(0)} N = ${((v.R * SCREW.pitch) / (v.F1 / v.cfg.setBar)).toFixed(1)} bar. Turned with an ${SCREW.socket} mm hex key.`,
        ),
        dims: [{ label: L('Резба', 'Thread'), value: `M${SCREW.d}×${(SCREW.pitch).toFixed(1)} × ${SCREW.length}` }],
      },
    },
    {
      id: 'nut',
      position: [0, Y.bonnetTop, 0],
      explode: { offset: [0, 225, 0], order: 1 },
      build: buildNut,
      meta: {
        name: L('Контрагайка', 'Lock nut'),
        label: L('Контрагайка', 'Lock nut'),
        material: L('Стомана, клас 8, поцинкована', 'Steel, class 8, zinc plated'),
        func: L(
          'Затегната към капака, тя опъва резбата на винта и я заклинва: вибрациите на агрегата не могат да развият настройката.',
          'Tightened against the bonnet, it loads the thread of the screw and locks it: the vibration of the power unit cannot turn the setting.',
        ),
        dims: [{ label: L('Резба / ключ / височина', 'Thread / across flats / height'), value: `M${SCREW.d}×${(SCREW.pitch).toFixed(1)} / ${LOCK_NUT.af} / ${LOCK_NUT.h} mm` }],
      },
    },
  ];
}
