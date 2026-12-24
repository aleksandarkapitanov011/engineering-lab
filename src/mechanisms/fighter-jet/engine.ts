/**
 * The jet's engine, built from shapes: a representative two-spool turbofan of the class with a small bypass and an
 * afterburner (four fan stages, nine compressor stages, one high- and one low-pressure turbine stage), not a copy of a
 * particular one. The outside follows the class (docs/fighter-jet.md) and the room in the model; the flow areas agree
 * with the gas cycle (cycle.ts; a test compares them).
 *
 * Engine frame, mm: the origin is on the axis just in front of the nozzle, +z runs forwards along the axis, +y up,
 * +x to the left. The axis slopes down and inwards towards the front, so that the engine clears the wheel bay.
 *
 * The right engine is complete and comes apart. The left one shares the shapes of what can be seen of it.
 */
import * as THREE from 'three';
import type { KinematicBody, PartBuildContext, Vec3 } from '../../core/types';
import { FINISHES, withFinish, type Finish } from '../../three/finish';
import { creased, merge, roundedRect, weld } from '../../three/geom';
import { N1_MAX, N2_MAX } from './cycle';
import { around, bar, blades, gear, holedRing, lerp, loft, pipe, plate, ring, rod, strut, turn, wall, type P } from './engineShapes';
import { ENGINE_Z, S } from './params';

const deg = Math.PI / 180;
/** Where the engine's axis meets the nozzle's (the nozzle itself points straight back), and its two slopes. */
export const PIVOT = { x: -430, y: 1642 };
export const TILT = { down: 4, inwards: 1.5 };
export type Side = 'R' | 'L';

/** The engine frame in the jet's frame, mm. */
export function engineFrame(side: Side): THREE.Matrix4 {
  const s = side === 'R' ? 1 : -1;
  const z = new THREE.Vector3(1, -Math.tan(TILT.down * deg), -s * Math.tan(TILT.inwards * deg)).normalize();
  const x = new THREE.Vector3(0, 1, 0).cross(z).normalize();
  return new THREE.Matrix4().makeBasis(x, z.clone().cross(x), z).setPosition(PIVOT.x, PIVOT.y, s * ENGINE_Z);
}

// ------------------------------------------------------------------------------------------------- the gas path

/** Front of the engine (its fan casing), and the ends of the exhaust. */
export const FRONT = 2700;
/** Fan stages: rotor and stator, from the leading to the trailing edge. */
const FAN: [P, P][] = [[[2650, 2575], [2555, 2505]], [[2490, 2430], [2415, 2370]], [[2355, 2300], [2287, 2245]], [[2232, 2182], [2170, 2132]]];
const FAN_BLADES = [22, 26, 30, 34];
export const fanTip = (z: number): number => lerp(362, 352, (2650 - z) / 520);
export const fanHub = (z: number): number => {
  const t = (2650 - z) / 520;
  return 130 + 66 * t * (1.3 - 0.3 * t);
};
/** Compressor: the stages get shorter as the air gets denser. */
const HPC0 = 2015;
const HPC1 = 1432;
export const hpcTip = (z: number): number => lerp(283, 247, (HPC0 - z) / (HPC0 - HPC1));
export const hpcHub = (z: number): number => lerp(186, 222, (HPC0 - z) / (HPC0 - HPC1));
const HPC: [P, P][] = (() => {
  const out: [P, P][] = [];
  const size = Array.from({ length: 9 }, (_, i) => 80 - 3.8 * i);
  const k = (HPC0 - HPC1) / size.reduce((a, b) => a + b);
  let z = HPC0;
  for (const s of size) {
    const p = s * k;
    out.push([[z, z - 0.46 * p], [z - 0.53 * p, z - 0.93 * p]]);
    z -= p;
  }
  return out;
})();
/** Annuli (hub and tip radius) at the cycle's stations, for the check of the flow's speed. */
export const ANNULI: Record<'2' | '21' | '16' | '3' | '45' | '5' | '6', P> = {
  '2': [fanHub(2650), fanTip(2650)],
  '21': [185, 285],
  '16': [306, 380],
  '3': [hpcHub(HPC1), hpcTip(HPC1)],
  '45': [213, 302],
  '5': [190, 302],
  '6': [0, 366],
};

// ---------------------------------------------------------------------------------------------- the accessory drive

/** Teeth: compressor shaft → tower shaft; tower shaft → drive shaft; drive shaft → generator, → hydraulic pump. */
export const TEETH = { spool: 35, tower: 21, top: 12, drive: 30, main: 30, generator: 38, pump: 42 };
/** Where the tower shaft crosses the axis, how high the gearbox's shafts lie, and the module of its spur gears. */
const TOWER = 2062;
const SHAFT_Y = 505;
const M_SPUR = 4;
const spurR = (z: number): number => (z * M_SPUR) / 2;
const GEN_X = -(spurR(TEETH.main) + spurR(TEETH.generator));
const PUMP_X = spurR(TEETH.main) + spurR(TEETH.pump);
/** The two pairs of bevel gears: pitch radii, and the part of the cone's length that carries teeth. */
const LOW = { spool: 100, tower: 60 };
const HIGH = { top: 26, drive: 65 };
const FACE = 0.217;

// -------------------------------------------------------------------------------------------------------- the pieces

const LOOKS = {
  titanium: [{ color: '#80878d', metalness: 0.9, roughness: 0.32 }, FINISHES.ground],
  steel: [{ color: '#696f75', metalness: 0.9, roughness: 0.36 }, FINISHES.ground],
  casing: [{ color: '#77746d', metalness: 0.8, roughness: 0.42 }, FINISHES.cast],
  hot: [{ color: '#7a5f47', metalness: 0.85, roughness: 0.4 }, FINISHES.gear],
  liner: [{ color: '#96693c', metalness: 0.75, roughness: 0.46 }, FINISHES.gear],
  burnt: [{ color: '#4a4440', metalness: 0.75, roughness: 0.5 }, FINISHES.cast],
  hole: [{ color: '#141416', metalness: 0.1, roughness: 0.9 }, null],
  magnesium: [{ color: '#4b5946', metalness: 0.45, roughness: 0.5 }, FINISHES.cast],
  unit: [{ color: '#33373c', metalness: 0.5, roughness: 0.48 }, FINISHES.cast],
  gears: [{ color: '#a98442', metalness: 0.9, roughness: 0.3 }, FINISHES.gear],
  bearing: [{ color: '#b4b9bd', metalness: 0.95, roughness: 0.18 }, FINISHES.polished],
  duct: [{ color: '#7b8186', metalness: 0.15, roughness: 0.5 }, null],
} satisfies Record<string, [THREE.MeshPhysicalMaterialParameters, Finish | null]>;
type Look = keyof typeof LOOKS;
/** Single sheets: seen from both sides, and no cut face in a section. */
const SHEETS = new Set(['lobes', 'duct', 'collar']);
type Piece = Partial<Record<Look, THREE.BufferGeometry[]>>;

const disc = (bore: number, rim: number, z: number, wide = 11): THREE.BufferGeometry => turn([[bore, z - wide], [rim, z - 4], [rim, z + 4], [bore, z + wide]], 24);
/** Round spots on a cylinder of radius r (holes in a liner), looking outwards or inwards. */
function spots(r: number, z: number, n: number, size: number, phase = 0, outwards = true): THREE.BufferGeometry {
  const g = new THREE.CircleGeometry(size, 6).rotateX(outwards ? -Math.PI / 2 : Math.PI / 2).translate(0, r, z);
  return around(g, n, phase);
}
/** Stations of a gear's own frame on an engine axis: along ±y, tooth 0 towards −z. */
const onTower = (g: THREE.BufferGeometry, y: number, up: boolean): THREE.BufferGeometry =>
  g.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(up ? -1 : 1, 0, 0), new THREE.Vector3(0, up ? 1 : -1, 0)).setPosition(0, y, TOWER));

/** V-shaped gutter behind which the flame of the afterburner holds: its section across, pointing forwards at z. */
const vee = (z: number): P[] => [[0, z], [22, z - 40], [18, z - 42], [0, z - 9], [-18, z - 42], [-22, z - 40]];

const PIECES = {
  fan: (): Piece => ({
    titanium: [
      ...FAN.map(([r], i) =>
        blades({ n: FAN_BLADES[i], z: r, root: [fanHub(r[0]) - 7, fanHub(r[1]) - 7], tip: [fanTip(r[0]), fanTip(r[1])], lean: [22 + 5 * i, 52], camber: 0.09, thick: 0.09, fine: true, plain: i > 0 }),
      ),
    ],
    steel: [wall([2652, 2560, 2430, 2300, 2178].map((z): P => [fanHub(z) - 16, z]), 12)],
    casing: [turn([[0, 2822], [58, 2790], [104, 2725], [126, 2653], [114, 2653], [94, 2720], [50, 2778], [0, 2808]], 32)],
  }),
  /** Inside the fan's drum. */
  fanDiscs: (): Piece => ({
    steel: [
      ...FAN.map(([r]) => disc(62, fanHub(r[1]) - 10, (r[0] + r[1]) / 2, 13)),
      turn([[45.6, 2156], [45.6, 2192], [60, 2192], [150, 2214], [150, 2204], [62, 2176], [62, 2156]], 32),
    ],
  }),
  fanCase: (): Piece => ({
    casing: [
      wall([[fanTip(2700) + 2.5, FRONT], [fanTip(2132) + 2.5, 2139]], 10, 36),
      ring(372, 398, FRONT - 8, FRONT, 36),
      ring(362, 402, 2139, 2147, 36),
      ...[2530, 2392, 2266].map((z) => ring(370, 383, z - 5, z + 5, 36)),
    ],
    titanium: FAN.map(([, s], i) =>
      blades({ n: 30 + 4 * i, z: s, root: [fanTip(s[0]) + 5, fanTip(s[1]) + 5], tip: [fanHub(s[0]) - 1, fanHub(s[1]) - 1], lean: [-20, -30], camber: -0.1, thick: 0.08 }),
    ),
  }),
  frameCase: (): Piece => ({
    casing: [holedRing(380, 390, 2030, 2138, TOWER, 16, 40), ring(389, 402, 2130, 2138, 36), ring(389, 402, 2030, 2038, 36), strut(389, 408.6, TOWER, 60, 44, 15)],
  }),
  frame: (): Piece => ({
    casing: [
      holedRing(176, 185, 2030, 2138, TOWER, 16),
      holedRing(285, 297, 2030, 2116, TOWER, 16, 40),
      turn([[285, 2116], [297, 2116], [292, 2130]], 40),
      strut(183, 287, TOWER, 60, 40, 15),
      strut(295, 382, TOWER, 60, 44, 15),
      ...[1, 2, 3, 4, 5, 6, 7].flatMap((i) => [strut(183, 287, TOWER, 60, 16), strut(295, 382, TOWER, 60, 18)].map((g) => g.rotateZ((i * Math.PI) / 4))),
    ],
    steel: [
      // What carries the front bearings of the two spools.
      turn([[78.3, 2131], [78.3, 2149], [84, 2149], [84, 2144], [178, 2138], [178, 2132], [84, 2137], [84, 2131]], 32),
      turn([[104.3, 1972], [104.3, 1994], [110, 1996], [177, 2044], [177, 2034], [113, 1986], [113, 1972]], 32),
    ],
  }),
  compressor: (): Piece => ({
    steel: [
      wall([[hpcHub(HPC0) - 14, HPC0 + 1], [hpcHub(HPC1) - 14, HPC1]], 10),
      ...HPC.slice(1).map(([r]) => disc(76, hpcHub(r[0]) - 8, (r[0] + r[1]) / 2)),
      // From the first stage, back round the bearing, to the shaft; and from the last stage.
      turn([[66, 1945], [66, 1957], [110, 1961], [178, 2004], [178, 1994], [112, 1949]], 32),
      turn([[66, 1385], [66, 1400], [206, 1444], [210, 1434]], 32),
      ring(56, 68, 1018, 1992, 32),
      ring(56, 62, 1992, 2018, 32),
    ],
    titanium: HPC.map(([r], i) =>
      blades({ n: 31 + 3 * i, z: r, root: [hpcHub(r[0]) - 6, hpcHub(r[1]) - 6], tip: [hpcTip(r[0]), hpcTip(r[1])], lean: [32, 50], camber: 0.08, thick: 0.1 }),
    ),
    gears: [gear(TEETH.spool, LOW.spool, FACE * LOW.tower, 62, 1 - FACE, 0.05, 1.65).rotateZ(90 * deg).translate(0, 0, TOWER - LOW.tower)],
  }),
  compressorCase: (): Piece => ({
    casing: [wall([[hpcTip(HPC0) + 2.5, 2029], [hpcTip(HPC1) + 2.5, 1430]], 8), ring(290, 298, 2021, 2029), ring(255, 268, 1430, 1437)],
    steel: HPC.map(([, s], i) =>
      blades({ n: 34 + 3 * i, z: s, root: [hpcTip(s[0]) + 4, hpcTip(s[1]) + 4], tip: [hpcHub(s[0]) - 1, hpcHub(s[1]) - 1], lean: [-22, -28], camber: -0.1, thick: 0.09 }),
    ),
  }),
  combustor: (): Piece => ({
    casing: [
      wall([[251, 1429], [298, 1396], [298, 1129]], 7),
      ring(252, 268, 1422, 1429),
      wall([[204, 1429], [170, 1396], [170, 1150], [212, 1127]], 6),
      around(bar(11, 1376, 1400, 0, 310, 8), 16),
    ],
    liner: [
      wall([[259, 1373], [284, 1352], [285, 1129]], 3, 36),
      wall([[204, 1373], [186, 1352], [186, 1215], [219, 1129]], 3, 36),
      ring(204, 262, 1370, 1375, 36),
    ],
    hole: [1325, 1272, 1212].flatMap((z, i) => [spots(287.7, z, 20, 7 + 2 * i, i / 2), spots(283.6, z, 20, 7 + 2 * i, i / 2, false), spots(189.6, z, 18, 6 + 2 * i, i / 2)]),
    steel: [
      around(rod([0, 306, 1388], [0, 226, 1388], 5, 6), 16),
      around(bar(17, 1362, 1384, 0, 233, 8), 16),
      // What carries the rear bearing of the high-pressure spool.
      turn([[95.3, 1090], [95.3, 1114], [103, 1114], [172, 1166], [172, 1156], [105, 1100], [103, 1090]], 32),
    ],
  }),
  turbineCase: (): Piece => ({
    casing: [wall([[288, 1127], [288, 1010], [302.5, 1000], [302.5, 880]], 7), ring(294, 310, 880, 887)],
    hot: [
      blades({ n: 28, z: [1120, 1076], root: [290, 290], tip: [221, 221], lean: [-42, -46], camber: 0.2, thick: 0.2, fine: true, plain: true }),
      ring(214, 222, 1073, 1123),
      blades({ n: 32, z: [998, 948], root: [304, 304], tip: [212, 194], lean: [-36, -42], camber: 0.18, thick: 0.17, fine: true, plain: true }),
      turn([[205, 1001], [213, 1001], [195, 945], [187, 945]]),
      ring(80, 199, 968, 978, 32),
    ],
  }),
  highTurbine: (): Piece => ({
    steel: [turn([[68.4, 1022], [68.4, 1060], [90, 1060], [130, 1046], [212, 1043], [212, 1031], [130, 1030], [90, 1022]], 36), ring(207, 220, 1015, 1062)],
    hot: [blades({ n: 46, z: [1059, 1018], root: [218, 218], tip: [285.5, 285.5], lean: [28, 38], camber: -0.22, thick: 0.2, fine: true, plain: true })],
  }),
  lowTurbine: (): Piece => ({
    steel: [
      turn([[44, 892], [44, 926], [90, 916], [180, 912], [180, 902], [90, 898]], 36),
      ring(176, 190, 886, 931),
    ],
    hot: [blades({ n: 50, z: [929, 888], root: [188, 188], tip: [300, 300], lean: [22, 34], camber: -0.18, thick: 0.16, fine: true, plain: true })],
  }),
  lowShaft: (): Piece => ({ steel: [ring(33, 45, 836, 2600, 32), ring(33, 57, 2600, 2624, 6)] }),
  exhaust: (): Piece => ({
    burnt: [
      wall([[302.5, 879], [302.5, 798]], 5),
      turn([[0, 560], [62, 575], [158, 680], [190, 800], [190, 878], [182, 878], [182, 802], [150, 686], [56, 583], [0, 568]]),
      around(strut(187, 305, 838, 62, 15), 10),
    ],
  }),
  /** What carries the rear bearing of the low-pressure spool. */
  exhaustWeb: (): Piece => ({ burnt: [turn([[75.3, 836], [75.3, 862], [82, 862], [82, 856], [184, 850], [184, 842], [82, 846], [82, 836]], 32)] }),
  lobes: (): Piece => {
    // The mixer: a folded sheet that leads the cold bypass air in between the hot gas.
    const n = 14 * 6;
    const rows = 5;
    const p: number[] = [];
    const at = (i: number, j: number): number[] => {
      const t = j / (rows - 1);
      const a = (i * 2 * Math.PI) / n;
      const r = 305 + t * (24 + 38 * Math.cos(14 * a) * t);
      return [r * Math.sin(a), r * Math.cos(a), lerp(800, 700, t)];
    };
    for (let j = 0; j + 1 < rows; j++)
      for (let i = 0; i < n; i++) p.push(...at(i, j), ...at(i + 1, j), ...at(i + 1, j + 1), ...at(i, j), ...at(i + 1, j + 1), ...at(i, j + 1));
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.computeVertexNormals();
    return { burnt: [g] };
  },
  bypass: (): Piece => ({
    casing: [
      wall([[380, 2029], [380, 760]], 8, 36),
      ring(387, 402, 2021, 2029, 36),
      ring(387, 402, 760, 768, 36),
      ...[1720, 1410, 1100].map((z) => ring(387, 397, z - 5, z + 5, 36)),
      // It opens along two flanges, to reach the compressor and the turbines.
      ...[-1, 1].map((s) => new THREE.BoxGeometry(16, 12, 1240).translate(s * 393, 0, 1394)),
    ],
    bearing: [
      ...[200, 214, 150].map((a, i) => pipe([2010, 1700, 1400, 1100, 790].map((z, j) => [398 * Math.sin((a + (j % 2) * 3) * deg), 398 * Math.cos((a + (j % 2) * 3) * deg), z]), 5 + i, 10, 6)),
    ],
  }),
  afterburner: (): Piece => ({
    burnt: [
      wall([[380, 759], [380, 90]], 8, 36),
      ring(387, 402, 751, 759, 36),
      ring(387, 398, 90, 98, 36),
      ...[470, 280].map((z) => ring(387, 395, z - 5, z + 5, 36)),
      ring(368, 381, 676, 681, 36),
      ring(368, 381, 94, 99, 36),
    ],
    liner: [wall([[366, 682], [366, 93]], 3, 36)],
    hole: [610, 520, 430, 340, 250, 160].map((z, i) => spots(365.6, z, 20, 6, i / 2, false)),
    hot: [
      ...[130, 255].map((r) => turn(vee(612).map(([d, z]): P => [r + d, z]), 28)),
      around(loft([130, 367].map((r) => vee(612).map(([d, z]) => [d, r, z] as [number, number, number]))), 10),
      around(rod([0, 381, 645], [0, 150, 645], 5, 6), 14, 0.5),
    ],
  }),
  gearbox: (): Piece => {
    const [x0, x1, y0, y1] = [GEN_X - 92, PUMP_X + 100, 409, 612];
    const [w, h, cx, cy] = [x1 - x0, y1 - y0, (x0 + x1) / 2, (y0 + y1) / 2];
    const face = (d: number): THREE.Shape => {
      const s = roundedRect(w - 2 * d, h - 2 * d, 40 - d);
      return new THREE.Shape(s.getPoints(4).map((p) => new THREE.Vector2(p.x + cx, p.y + cy)));
    };
    const shafts: [number, number, number][] = [[0, SHAFT_Y, 13.5], [GEN_X, SHAFT_Y, 13.5], [PUMP_X, SHAFT_Y, 13.5]];
    // The shell: two faces, and a band round them that leaves a gap for the tower shaft's plate at the bottom.
    const outer = face(0).getPoints();
    const inner = face(8).getPoints();
    const band: THREE.BufferGeometry[] = [];
    outer.forEach((a, i) => {
      const j = (i + 1) % outer.length;
      const [b, c, d] = [outer[j], inner[j], inner[i]];
      if (Math.abs(a.y - y0) < 1 && Math.abs(b.y - y0) < 1 && Math.abs(a.x - b.x) > 100) return;
      band.push(loft([1963, 2100].map((z) => [a, b, c, d].map((q) => [q.x, q.y, z] as [number, number, number]))));
    });
    const floor = plate(new THREE.Shape([[x0 + 40, 1963], [x1 - 40, 1963], [x1 - 40, 2100], [x0 + 40, 2100]].map(([x, z]) => new THREE.Vector2(x, -z))), [[0, -TOWER, 15]], 0, 8)
      .rotateX(-Math.PI / 2)
      .translate(0, y0, 0);
    const lug = (x: number, z: number): THREE.BufferGeometry => rod([x, 414, z], [x * 0.96, Math.sqrt(393 ** 2 - (x * 0.96) ** 2), z], 9);
    return {
      magnesium: [plate(face(0), shafts, 1955, 1963), plate(face(0), [shafts[0]], 2100, 2108), ...band, floor],
      steel: [lug(-110, 1975), lug(110, 1975), lug(-110, 2085), lug(110, 2085)],
      unit: [
        // Generator, hydraulic pump, fuel pump with its control unit behind; the starter in front.
        bar(74, 1690, 1954.5, GEN_X, SHAFT_Y, 24),
        bar(80, 1935, 1954.5, GEN_X, SHAFT_Y, 24),
        bar(52, 1800, 1954.5, PUMP_X, SHAFT_Y, 20),
        bar(34, 1760, 1802, PUMP_X, SHAFT_Y, 16),
        bar(50, 1790, 1954.5, 0, SHAFT_Y, 20),
        new THREE.BoxGeometry(110, 88, 150).translate(8, SHAFT_Y + 12, 1716),
        bar(58, 2108.5, 2230, 0, SHAFT_Y, 24),
        bar(40, 2228, 2262, 0, SHAFT_Y, 20),
      ],
      bearing: [
        pipe([[8, SHAFT_Y - 30, 1645], [10, 440, 1600], [40, 412, 1500], [70, 398, 1390]], 8, 10),
        pipe([[PUMP_X, SHAFT_Y, 1762], [PUMP_X + 4, SHAFT_Y - 20, 1700], [PUMP_X + 30, 430, 1640], [PUMP_X + 60, 345, 1560]], 7, 10),
      ],
    };
  },
  tower: (): Piece => ({
    gears: [
      onTower(gear(TEETH.tower, LOW.tower, FACE * LOW.spool, 11, 1 - FACE, 0.05).rotateZ(Math.PI / TEETH.tower), LOW.spool, false),
      onTower(gear(TEETH.top, HIGH.top, FACE * HIGH.drive, 9, 1 - FACE, 0.05), SHAFT_Y - HIGH.drive, true),
    ],
    steel: [rod([0, LOW.spool * (1 - FACE) + 1, TOWER], [0, SHAFT_Y - HIGH.drive + 13, TOWER], 11, 14)],
  }),
  drive: (): Piece => ({
    gears: [
      gear(TEETH.drive, HIGH.drive, FACE * HIGH.top, 12, 1 - FACE, 0.05, 2.35).rotateZ((-90 + 180 / TEETH.drive) * deg).translate(0, SHAFT_Y, TOWER - HIGH.top),
      gear(TEETH.main, spurR(TEETH.main), 22, 12).translate(0, SHAFT_Y, 1976),
    ],
    steel: [bar(12, 1955.5, 2107.5, 0, SHAFT_Y, 16)],
  }),
  generatorGear: (): Piece => ({
    gears: [gear(TEETH.generator, spurR(TEETH.generator), 22, 12).rotateZ(Math.PI / TEETH.generator).translate(GEN_X, SHAFT_Y, 1976)],
    steel: [bar(12, 1955.5, 2012, GEN_X, SHAFT_Y, 16)],
  }),
  pumpGear: (): Piece => ({
    gears: [gear(TEETH.pump, spurR(TEETH.pump), 22, 12).rotateZ(Math.PI + Math.PI / TEETH.pump).translate(PUMP_X, SHAFT_Y, 1976)],
    steel: [bar(12, 1955.5, 2012, PUMP_X, SHAFT_Y, 16)],
  }),
  mounts: (): Piece => ({
    // Two pairs of links up to the frames of the fuselage, and the collars they hold the engine by.
    steel: [
      ring(369.5, 392, 2318, 2342, 36),
      ring(388.6, 402, 548, 572, 36),
      ...[-1, 1].flatMap((s) => [rod([s * 200, 350, 2330], [s * 150, 700, 2330], 17, 10), rod([s * 190, 356, 560], [s * 150, 585, 560], 17, 10)]),
    ],
  }),
} satisfies Record<string, () => Piece>;
export type PieceName = keyof typeof PIECES;

/** Bearings: the inner ring turns with the shaft, the outer one stands, the balls or rollers go round at their own speed. */
const BEARINGS = {
  low: [{ r: [45, 78] as P, z: [2131, 2149] as P, balls: true }, { r: [45, 75] as P, z: [838, 860] as P, balls: false }],
  high: [{ r: [68, 104] as P, z: [1972, 1992] as P, balls: true }, { r: [68, 95] as P, z: [1092, 1112] as P, balls: false }],
};
const RING = 0.26;
/** Speed of the balls and rollers round the axis, as a part of the shaft's (they roll between the rings). */
export const cageSpeed = ([r0, r1]: P): number => {
  const w = RING * (r1 - r0);
  return (r0 + w) / (r0 + w + r1 - w);
};
function bearing({ r: [r0, r1], z: [z0, z1], balls }: (typeof BEARINGS)['low'][number]): Record<'inner' | 'outer' | 'cage', Piece> {
  const w = RING * (r1 - r0);
  const [mid, d] = [(r0 + r1) / 2, (r1 - r0 - 2 * w) / 2];
  const one = balls ? new THREE.SphereGeometry(d, 8, 5).toNonIndexed() : bar(d, z0 + 3, z1 - 3, 0, 0, 7);
  if (balls) one.translate(0, mid, (z0 + z1) / 2);
  else one.translate(0, mid, 0);
  return { inner: { bearing: [ring(r0 + 0.2, r0 + w, z0, z1, 32)] }, outer: { bearing: [ring(r1 - w, r1, z0, z1, 32)] }, cage: { steel: [around(one, balls ? 13 : 16)] } };
}

// ----------------------------------------------------------------------------------------------- shapes to parts

/** Finished shapes, once each: both engines and every scene share them. In scene units. */
const made = new Map<string, { look: Look; geometry: THREE.BufferGeometry }[]>();
function shapes(name: string, make: () => Piece): { look: Look; geometry: THREE.BufferGeometry }[] {
  let list = made.get(name);
  if (!list) {
    list = Object.entries(make()).map(([look, geos]) => {
      const all = merge(geos);
      all.deleteAttribute('uv');
      const geometry = weld(creased(all, 34).scale(S, S, S));
      Object.assign(geometry.userData, { smooth: true, keep: true });
      return { look: look as Look, geometry };
    });
    made.set(name, list);
  }
  return list;
}

function meshes(ctx: PartBuildContext, name: string, make: () => Piece): THREE.Mesh[] {
  const steel = ctx.materials.steel();
  const ghost = steel === ctx.materials.steel();
  return shapes(name, make).map(({ look, geometry }) => {
    let mat = steel;
    if (!ghost) {
      const [values, finish] = LOOKS[look];
      const m = new THREE.MeshPhysicalMaterial(values);
      if (SHEETS.has(name.split(':')[0])) {
        m.side = THREE.DoubleSide;
        m.userData.noCap = true;
      }
      mat = finish ? withFinish(m, finish, 1 / S) : m;
    }
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.name = `${name}:${look}`;
    return mesh;
  });
}

const L = (bg: string, en: string) => ({ bg, en });
const vec = (v: THREE.Vector3): Vec3 => [v.x, v.y, v.z];
/** Turning parts: which way their axis runs in the engine frame and where it passes. */
const AXES: Record<string, { at: P; up?: boolean }> = { low: { at: [0, 0] }, high: { at: [0, 0] }, tower: { at: [0, 0], up: true }, drive: { at: [0, SHAFT_Y] }, generator: { at: [GEN_X, SHAFT_Y] }, pump: { at: [PUMP_X, SHAFT_Y] } };
const body = (id: string, side: Side, bg: string, en: string): KinematicBody => {
  const f = engineFrame(side);
  const { at, up } = AXES[id];
  const axis = new THREE.Vector3(0, up ? 1 : 0, up ? 0 : 1).transformDirection(f);
  const origin = new THREE.Vector3(at[0], at[1], up ? TOWER : 0).applyMatrix4(f).multiplyScalar(S);
  return { id: `${id}${side}`, label: L(bg, en), origin: vec(origin), axis: vec(axis) };
};
export const BODIES: KinematicBody[] = [
  body('high', 'R', 'Ротор с високо налягане', 'High-pressure spool'),
  body('low', 'R', 'Ротор с ниско налягане', 'Low-pressure spool'),
  body('tower', 'R', 'Вертикален вал', 'Tower shaft'),
  body('drive', 'R', 'Вал на кутията с агрегатите', 'Drive shaft of the gearbox'),
  body('generator', 'R', 'Генератор', 'Generator'),
  body('pump', 'R', 'Хидравлична помпа', 'Hydraulic pump'),
  body('low', 'L', 'Ротор с ниско налягане, ляв двигател', 'Low-pressure spool, left engine'),
];
/** The low-pressure spool's speed over the high-pressure one's, at full thrust (cycle.ts has it at every other). */
export const SPOOLS = { zFrom: N1_MAX, zTo: N2_MAX };

/** The engine frame as seen from a turning body (or from the jet), scene units. */
function placing(side: Side, bodyId?: string): THREE.Matrix4 {
  const f = engineFrame(side);
  f.setPosition(new THREE.Vector3().setFromMatrixPosition(f).multiplyScalar(S));
  const b = bodyId && BODIES.find((x) => x.id === bodyId);
  if (!b) return f;
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...b.axis));
  return new THREE.Matrix4().compose(new THREE.Vector3(...b.origin), q, new THREE.Vector3(1, 1, 1)).invert().multiply(f);
}

/** A part made of the named pieces, in the jet's frame or on a turning body. */
export function enginePart(ctx: PartBuildContext, side: Side, names: PieceName[], bodyId?: string): THREE.Group {
  const g = new THREE.Group();
  placing(side, bodyId).decompose(g.position, g.quaternion, g.scale);
  for (const n of names) g.add(...meshes(ctx, n, PIECES[n]));
  if (names.includes('afterburner')) g.add(...collar(ctx, side));
  return new THREE.Group().add(g);
}

/** The bearings of a spool, on its body: `outer…` and `cage…` turn at their own speeds (PartDef.spin). */
export function bearings(ctx: PartBuildContext, spool: 'low' | 'high'): THREE.Group {
  const root = new THREE.Group();
  const place = placing('R', `${spool}R`);
  BEARINGS[spool].forEach((b, i) => {
    for (const k of ['inner', 'outer', 'cage'] as const) {
      const g = new THREE.Group();
      g.name = `${k}${i}`;
      const inside = new THREE.Group();
      place.decompose(inside.position, inside.quaternion, inside.scale);
      inside.add(...meshes(ctx, `bearing-${spool}${i}-${k}`, () => bearing(b)[k]));
      root.add(g.add(inside));
    }
  });
  return root;
}
export const bearingSpin = (spool: 'low' | 'high'): Record<string, number> =>
  Object.fromEntries(BEARINGS[spool].flatMap((b, i) => [[`outer${i}`, 0], [`cage${i}`, cageSpeed(b.r)]]));

/** A sheet between rings of equally many points in the jet's frame, mm. */
function sheet(rings: THREE.Vector3[][]): THREE.BufferGeometry {
  const p: number[] = [];
  for (let k = 0; k + 1 < rings.length; k++)
    for (let i = 0; i < rings[k].length; i++) {
      const j = (i + 1) % rings[k].length;
      for (const v of [rings[k][i], rings[k][j], rings[k + 1][j], rings[k][i], rings[k + 1][j], rings[k + 1][i]]) p.push(v.x, v.y, v.z);
    }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.computeVertexNormals();
  return g;
}
const circle = (n: number, at: (a: number) => THREE.Vector3): THREE.Vector3[] => Array.from({ length: n }, (_, i) => at((i * 2 * Math.PI) / n));

/** The bend between the sloping afterburner and the nozzle, which points straight back. */
function collar(ctx: PartBuildContext, side: Side): THREE.Mesh[] {
  const s = side === 'R' ? 1 : -1;
  const f = engineFrame(side);
  const back = f.clone().invert();
  const from = circle(40, (a) => new THREE.Vector3(-s * 390 * Math.sin(a), 390 * Math.cos(a), 92).applyMatrix4(f));
  const to = circle(40, (a) => new THREE.Vector3(-379, PIVOT.y + 402 * Math.cos(a), s * (ENGINE_Z + 402 * Math.sin(a))));
  return meshes(ctx, `collar:${side}`, () => ({ burnt: [sheet([from, to]).applyMatrix4(back)] }));
}

/** The air duct from the intake's round end to the fan: it swings under the wheel bay. */
export const DUCT_END = { x: 4431, y: 1422, z: 710, r: 297 };
export function duct(ctx: PartBuildContext, side: Side): THREE.Group {
  const s = side === 'R' ? 1 : -1;
  const f = engineFrame(side);
  const n = 32;
  const smooth = (t: number): number => t * t * (3 - 2 * t);
  const start = new THREE.Vector3(0, 0, FRONT + 2).applyMatrix4(f);
  const across = new THREE.Vector3(0, 1, 0).transformDirection(f);
  const rows = Array.from({ length: 13 }, (_, k) => {
    const t = k / 12;
    const dip = 34 * Math.sin(Math.PI * Math.min(1, t)) ** 2;
    const c = new THREE.Vector3(lerp(start.x, DUCT_END.x, t), lerp(start.y, DUCT_END.y, smooth(t)) - dip, s * lerp(Math.abs(start.z), DUCT_END.z, smooth(Math.min(1, t / 0.7))));
    const r = lerp(fanTip(FRONT) + 3, DUCT_END.r, smooth(Math.min(1, t / 0.62)));
    // The first ring lies in the engine's front face, the last one in the slanting end of the intake.
    const fade = Math.max(0, 1 - 3 * t);
    return circle(n, (a) => {
      const [h, w] = [r * Math.cos(a), r * Math.sin(a)];
      const lean = lerp(0, 0.047 * w, smooth(t)) + fade * (h * across.x + w * Math.tan(TILT.inwards * deg));
      return new THREE.Vector3(c.x + lean, c.y + h, c.z + s * w);
    });
  });
  const g = new THREE.Group();
  g.add(...meshes(ctx, `duct:${side}`, () => ({ duct: [sheet(rows)] })));
  return g;
}
