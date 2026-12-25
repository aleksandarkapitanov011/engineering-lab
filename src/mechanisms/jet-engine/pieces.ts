/**
 * The engine on its own, piece by piece: the same gas path, shafts, gears and bearings as the engine in the jet
 * (fighter-jet/engine.ts), with what is too fine to show there: every disc, seal, hole, bolt, pipe and unit.
 * Engine frame, mm. The nozzle is in nozzle.ts, the variable vanes in vanes.ts.
 */
import * as THREE from 'three';
import { merge } from '../../three/geom';
import { BEARINGS, FAN, FAN_BLADES, FRONT, GEN_X, HPC, HPC1, PIECES, PUMP_X, SHAFT_Y, TOWER, fanHub, fanTip, hpcHub, hpcTip } from '../fighter-jet/engine';
import type { Piece } from '../fighter-jet/engineLooks';
import { bar, lerp, plate, ring, rod, strut, turn, type P, type V3 } from '../fighter-jet/engineShapes';
import { arc, at, band, block, bolts, cyl, foils, hoop, line, perforated, post, shares, shell, splitBolts } from './shapes';
import { BEAM, ROWS, VARIABLE, caseR, vanesIn } from './vanes';

const steps = (n: number, from = 0, to = 360): number[] => Array.from({ length: n }, (_, i) => from + (i * (to - from)) / n);

// ------------------------------------------------------------------------------------------------------ cold part

export function spinner(): Piece {
  const [R, long, z0] = [128.5, 170, 2652];
  const line = (d: number): P[] => Array.from({ length: 11 }, (_, i): P => [(R - d) * Math.sin((i * Math.PI) / 20), z0 + (long - d) * Math.cos((i * Math.PI) / 20)]);
  // The white spiral: it shows people on the ground that the engine turns.
  const swirl: number[] = [];
  const on = (u: number, w: number): V3 => {
    const v = (0.09 + 0.36 * u + w) * Math.PI;
    const a = u * 2.4 * Math.PI;
    return [(R + 0.5) * Math.sin(v) * Math.sin(a), (R + 0.5) * Math.sin(v) * Math.cos(a), z0 + (long + 0.5) * Math.cos(v)];
  };
  const N = 60;
  for (let i = 0; i < N; i++) {
    const w = (k: number): number => 0.022 * Math.sin((Math.PI * (k + 1)) / (N + 2)) + 0.004;
    const [p, q, r, s] = [on(i / N, -w(i)), on(i / N, w(i)), on((i + 1) / N, w(i + 1)), on((i + 1) / N, -w(i + 1))];
    swirl.push(...p, ...q, ...r, ...p, ...r, ...s);
  }
  const mark = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(swirl, 3));
  mark.computeVertexNormals();
  if (mark.attributes.normal.getZ(3) < 0) {
    for (let i = 0; i < swirl.length; i += 9) for (let k = 0; k < 3; k++) [swirl[i + 3 + k], swirl[i + 6 + k]] = [swirl[i + 6 + k], swirl[i + 3 + k]];
    mark.setAttribute('position', new THREE.Float32BufferAttribute(swirl, 3));
    mark.computeVertexNormals();
  }
  return { casing: [turn([...line(0).reverse(), ...line(6)], 48)], white: [mark] };
}

/** A disc with its rim under a row of blades, and the arm that joins it to the next disc. */
function disc(hub: (z: number) => number, [z0, z1]: P, next: number, o: { bore: number; web: number; arm: P; solid?: boolean }): THREE.BufferGeometry {
  const c = (z0 + z1) / 2;
  const { bore, web, arm } = o;
  const rim: P[] = [[hub(z0) - 14, z0], [hub(z0), z0], [hub(z1), z1], [hub(z1) - arm[0], z1], [hub(next) - arm[0], next], [hub(next) - arm[1], next], [hub(z1) - arm[1], z1]];
  if (o.solid === false) return turn(rim, 64);
  const w = Math.min(12, (z0 - z1) / 2 - 1.5);
  return turn([[bore, c - 12], [bore, c + 12], [bore + 14, c + 12], [bore + 26, c + web], [hub(c) - 28, c + web], [hub(c) - 14, c + w], ...rim, [hub(c) - 16, c - w], [hub(c) - 28, c - web], [bore + 26, c - web], [bore + 14, c - 12]], 64);
}
/** Sharp rings that turn close under the vanes and hold the air back (a labyrinth seal). */
const fins = (hub: (z: number) => number, z0: number, z1: number, low: number, high: number): THREE.BufferGeometry[] =>
  [0.2, 0.5, 0.8].map((f) => {
    const z = lerp(z0, z1, f);
    return turn([[hub(z) - low - 0.6, z - 2], [hub(z) - low - 0.6, z + 2], [hub(z) - high, z + 0.4], [hub(z) - high, z - 0.4]], 64);
  });

export function fanStage(i: number): Piece {
  const [r, s] = FAN[i];
  const rim: P = [r[0] - 3, r[1] + 3];
  const next = i < 3 ? FAN[i + 1][0][0] - 3 : 2146;
  return {
    titanium: [
      foils({ angles: steps(FAN_BLADES[i]), z: r, root: [fanHub(r[0]) - 6, fanHub(r[1]) - 6], tip: [fanTip(r[0]), fanTip(r[1])], lean: [22 + 5 * i, 52], camber: 0.09, thick: 0.085, points: i ? 5 : 6, sections: i ? 5 : 7 }),
    ],
    steel: [
      disc(fanHub, rim, next, { bore: 62, web: 4, arm: [10, 16] }),
      ...fins(fanHub, s[0], Math.max(s[1], 2142), 10, 4.5),
      // The last disc carries the cone that sits on the shaft of the low-pressure turbine.
      ...(i === 3 ? [turn([[45.6, 2156], [45.6, 2192], [60, 2192], [150, 2212], [150, 2203], [62, 2176], [62, 2156]], 48), bolts(132, 2200, 2207.5, shares(16), 4)] : []),
    ],
  };
}
export function fanVanes(i: number): Piece {
  const z = FAN[i][1];
  const foot = (h: number): P[] => [[fanHub(z[0]) - h, z[0] + 1], [fanHub(z[1]) - h, z[1] - 1]];
  return {
    titanium: [
      foils({ angles: shares(30 + 4 * i), z, root: [fanTip(z[0]) + 1, fanTip(z[1]) + 1], tip: [fanHub(z[0]) - 1, fanHub(z[1]) - 1], lean: [-20, -30], camber: -0.1, thick: 0.08, points: 4, sections: 4 }),
      turn([[fanTip(z[0]) - 0.5, z[0] + 3], [fanTip(z[0]) + 2.4, z[0] + 3], [fanTip(z[1]) + 2.4, z[1] - 3], [fanTip(z[1]) - 0.5, z[1] - 3]], 72),
      turn([...foot(3.4), ...foot(-0.6).reverse()], 64),
    ],
  };
}
export function fanCase(): Piece {
  const inner = (z: number): number => fanTip(z) + 2.5;
  const ribs = (z0: number, z1: number): THREE.BufferGeometry[] => steps(24).map((a) => block(a, fanTip((z0 + z1) / 2) + 15.5, (z0 + z1) / 2, 4, 9, z0 - z1));
  return {
    casing: [
      shell([[inner(2700), FRONT], [inner(2141), 2141]], 10, -180, 180, 72),
      ring(372, 398, FRONT - 8, FRONT, 72),
      ring(362, 402, 2139, 2147, 72),
      ...[2530, 2392, 2266].map((z) => ring(365, 383, z - 5, z + 5, 72)),
      ...ribs(2692, 2535),
      ...ribs(2525, 2397),
      ...ribs(2261, 2147),
      // Ports to look at the blades through, closed with a plug.
      ...[2568, 2432, 2300].map((z) => post(135, fanTip(z) + 8, fanTip(z) + 20, z, 11)),
    ],
    bolt: [bolts(389, 2692, FRONT, shares(32), 4.5), ...[2568, 2432, 2300].map((z) => at(new THREE.CylinderGeometry(6, 6, 6, 6).translate(0, fanTip(z) + 23, z), [135]))],
  };
}
export function frame(): Piece {
  const [a, b] = [PIECES.frame(), PIECES.frameCase()];
  return {
    casing: [...a.casing!, ...b.casing!, ...[-45, 45, 135, -135].map((x) => post(x, 388, 401, TOWER, 17))],
    steel: a.steel!,
    bolt: [bolts(395.5, 2130, 2147, shares(40), 4.5), bolts(395.5, 2021, 2038, shares(40), 4.5), ...[-45, 45, 135, -135].map((x) => at(new THREE.CylinderGeometry(8, 8, 6, 6).translate(0, 404, TOWER), [x]))],
    // Oil to and from the front bearings, through the struts.
    bearing: [...line([cyl(135, 402, 2095), cyl(135, 414, 2095), cyl(128, 414, 2060), cyl(120, 414, 2060)], 5, 18), ...line([cyl(180, 388, 2084), cyl(180, 412, 2084), cyl(172, 414, 2060), cyl(160, 414, 2060)], 6, 18)],
  };
}

export function compressorStage(i: number): Piece {
  const [r, s] = HPC[i];
  const next = i < 8 ? HPC[i + 1][0][0] - 0.8 : HPC1;
  const free = i < VARIABLE;
  return {
    [i < 5 ? 'titanium' : 'steel']: [
      foils({ angles: steps(31 + 3 * i), z: r, root: [hpcHub(r[0]) - 5, hpcHub(r[1]) - 5], tip: [hpcTip(r[0]), hpcTip(r[1])], lean: [32, 50], camber: 0.08, thick: 0.1, points: 4, sections: 3 }),
    ],
    [i < 5 ? 'casing' : 'burnt']: [
      // (The first disc is only a rim: the cone of the shaft holds it, and the bearing sits where its web would be.)
      disc(hpcHub, [r[0] - 0.8, r[1] + 0.8], next, { bore: 76, web: 3, arm: free ? [1.5, 7] : [9, 14], solid: i > 0 }),
      ...(free ? [] : fins(hpcHub, s[0], s[1], 9, 5.4)),
    ],
  };
}
/** Half of the compressor's casing with half of the fixed vanes: `up` or down. */
export function compressorCase(up: boolean): Piece {
  const [a0, a1] = up ? [-90, 90] : [90, 270];
  const inner = (z: number): number => hpcTip(z) + 2.5;
  const steel: THREE.BufferGeometry[] = [];
  HPC.forEach(([, z], i) => {
    if (i < VARIABLE) return;
    const foot = (h: number): P[] => [[hpcHub(z[0]) - h, z[0]], [hpcHub(z[1]) - h, z[1]]];
    steel.push(
      foils({ angles: shares(vanesIn(i) / 2, a0, a1), z, root: [hpcTip(z[0]) + 4, hpcTip(z[1]) + 4], tip: [hpcHub(z[0]) - 1, hpcHub(z[1]) - 1], lean: [-22, -28], camber: -0.1, thick: 0.09, points: 3, sections: 2 }),
      shell(foot(4.6), 4.8, a0, a1, 36),
    );
  });
  const holes = ROWS.map((w) => [w.zs + 14, w.zs - 14]);
  const walls: P[] = [[2021, holes[0][0]], [holes[0][1], holes[1][0]], [holes[1][1], holes[2][0]], [holes[2][1], 1437]];
  const y = up ? 1 : -1;
  return {
    casing: [
      ...walls.map(([z0, z1]) => shell([[inner(z0), z0], [inner(z1), z1]], 8, a0, a1, 36)),
      ...ROWS.map((w, i) => perforated(inner, 8, holes[i], w.n / 2, () => 5.4, a0, a1)),
      ...[2021, 1430].map((z, i) => band(inner(z) - (i ? 0 : 0), i ? 268 : 298, z, z + 7 + (i ? 0 : 1), a0, a1, 36)),
      ...[1640, 1560, 1490].map((z) => band(caseR(z) - 1, caseR(z) + 5, z - 3, z + 3, a0, a1, 36)),
      // The flanges along the split.
      ...[-1, 1].map((x) => new THREE.BoxGeometry(18, 6, 572).applyMatrix4(new THREE.Matrix4().makeRotationY(x * Math.atan(36 / 583))).translate(x * (caseR(1729) + 1), 3 * y, 1729)),
    ],
    steel,
    bolt: [
      ...[-1, 1].flatMap((x) => steps(16, 1990, 1470).map((z) => new THREE.CylinderGeometry(3.6, 3.6, 3, 6).translate(x * (caseR(z) + 5), 7.5 * y, z))),
      bolts(293, 2021, 2029, shares(16, a0, a1), 3.6),
    ],
  };
}
export const highShaft = (): Piece => ({
  steel: [
    turn([[66, 1945], [66, 1957], [110, 1961], [171.6, 2004], [171.6, 1994], [112, 1949]], 48),
    turn([[66, 1385], [66, 1400], [207, 1442], [207, 1433]], 48),
    ring(56, 68, 1018, 1992, 48),
    ring(56, 62, 1992, 2018, 48),
    // The nut that holds the front bearing.
    ...[ring(68, 78, 1996, 2006, 6)],
  ],
  gears: PIECES.compressor().gears!,
});
export const lowShaft = (): Piece => ({
  steel: [ring(33, 45, 836, 2600, 48), ring(33, 57, 2600, 2624, 6), ring(45, 52, 2126, 2130.5, 32), ring(45, 51, 933, 945, 48)],
  // Splines: teeth along the shaft that carry the torque into the fan.
  bearing: [ring(45.05, 45.5, 2160, 2190, 48), ...steps(24).map((a) => block(a, 45.6, 2230, 4, 3, 70))],
});

// ------------------------------------------------------------------------------------------------------ bearings

const RING = 0.26;
/** The outer ring and the cage are named: they turn at their own speeds (PartDef.spin). */
export function bearing(spool: 'low' | 'high', i: number): Record<'inner' | 'outer' | 'cage', Piece> {
  const { r: [r0, r1], z: [z0, z1], balls } = BEARINGS[spool][i];
  const w = RING * (r1 - r0);
  const [m, d, zm] = [(r0 + r1) / 2, (r1 - r0 - 2 * w) / 2, (z0 + z1) / 2];
  const n = Math.floor((2 * Math.PI * m) / (d * 2.5));
  // The groove the balls run in, or the shoulders between which the rollers run.
  const deep = balls ? 0.35 * d : 2.2;
  const reach = Math.min(balls ? Math.sqrt(d * d - (d - deep) ** 2) : (z1 - z0) / 2 - 2.8, (z1 - z0) / 2 - 1);
  const groove = (r: number, out: number): P[] => {
    const N = balls ? 6 : 1;
    const list = Array.from({ length: N + 1 }, (_, k): P => {
      const z = lerp(-reach, reach, k / N);
      return [balls ? r + out * (d - Math.sqrt(Math.max(0, d * d - z * z))) : r, zm + z];
    });
    return balls ? list : [[r + out * deep, zm - reach], ...list, [r + out * deep, zm + reach]];
  };
  const shoulderIn = r0 + w + deep;
  const shoulderOut = r1 - w - deep;
  const cageW = (z1 - z0) / 2 - 1.6;
  const one = balls ? new THREE.SphereGeometry(d, 10, 7).toNonIndexed() : bar(d, zm - reach + 0.4, zm + reach - 0.4, 0, 0, 10);
  return {
    inner: { bearing: [turn([[r0 + 0.2, z0], [shoulderIn, z0], ...groove(r0 + w, 1), [shoulderIn, z1], [r0 + 0.2, z1]], 56)] },
    outer: { bearing: [turn([[r1, z0], [shoulderOut, z0], ...groove(r1 - w, -1), [shoulderOut, z1], [r1, z1]], 56)] },
    cage: {
      bearing: [at(one.translate(0, m, balls ? zm : 0), steps(n))],
      brass: [
        ...[-1, 1].map((s) => ring(m - 2.4, m + 2.4, Math.min(zm + s * cageW, zm + s * (cageW + 1.4)), Math.max(zm + s * cageW, zm + s * (cageW + 1.4)), 48)),
        at(rod([0, m, zm - cageW - 0.5], [0, m, zm + cageW + 0.5], d * 0.13, 6), shares(n)),
      ],
    },
  };
}

// ------------------------------------------------------------------------------------------------------- hot part

/** Round the combustion chamber: 48 shares, a nozzle in every third, an igniter in two. */
const CELLS = shares(48);
export const NOZZLES = CELLS.filter((_, i) => i % 3 === 0);
export const IGNITERS = [-41.25, 41.25];
const isNozzle = (i: number): boolean => i % 3 === 0;
const isIgniter = (i: number): boolean => IGNITERS.some((a) => Math.abs(CELLS[i] - a) < 1);

export const combustorCase = (): Piece => ({
  casing: [
    shell([[251, 1429], [298, 1396]], 7, -180, 180, 48),
    perforated(() => 298, 7, [1396, 1380], 48, (i) => (isNozzle(i) ? 6.6 : 0)),
    shell([[298, 1380], [298, 1340]], 7, -180, 180, 48),
    perforated(() => 298, 7, [1340, 1310], 48, (i) => (isIgniter(i) ? 11 : 0)),
    shell([[298, 1310], [298, 1129]], 7, -180, 180, 48),
    ring(252, 268, 1422, 1429, 48),
    ring(298, 319, 1129, 1137, 48),
    ...[1290, 1210].map((z) => ring(304, 311, z - 3, z + 3, 48)),
  ],
  bolt: [bolts(262, 1422, 1437, shares(30), 3.6), bolts(312.5, 1120, 1137, shares(40), 4)],
});
export const diffuser = (): Piece => ({
  casing: [shell([[204, 1429], [170, 1396], [170, 1150], [212, 1127]], 6, -180, 180, 64), ...[1330, 1240].map((z) => ring(164, 171, z - 3, z + 3, 64))],
  steel: [turn([[95.3, 1090], [95.3, 1114], [103, 1114], [171, 1166], [171, 1156], [105, 1100], [103, 1090]], 48), bolts(140, 1129, 1139, shares(20), 3.6)],
});
export function liner(): Piece {
  const outer = (z: number): number => (z > 1352 ? lerp(259, 284, (1373 - z) / 21) : 284);
  const inner = (z: number): number => (z > 1352 ? lerp(204, 186, (1373 - z) / 21) : z > 1215 ? 186 : lerp(186, 219, (1215 - z) / 86));
  const rows = [1352, 1338, 1312, 1290, 1266, 1246, 1224, 1204, 1184, 1164, 1146, 1129];
  const wide = new Set([3, 6]);
  const dome = new THREE.Shape(Array.from({ length: 96 }, (_, i) => new THREE.Vector2(262 * Math.sin((i * Math.PI) / 48), 262 * Math.cos((i * Math.PI) / 48))));
  dome.holes.push(new THREE.Path(Array.from({ length: 96 }, (_, i) => new THREE.Vector2(204 * Math.sin((-i * Math.PI) / 48), 204 * Math.cos((-i * Math.PI) / 48)))));
  const swirl = merge([
    ring(17.6, 22, 1364, 1379, 18),
    ring(10.8, 12.4, 1366, 1378, 18),
    ...steps(9).map((a) => new THREE.BoxGeometry(1.2, 6.2, 11).applyMatrix4(new THREE.Matrix4().makeRotationY(0.7)).translate(0, 15, 1372).rotateZ((-a * Math.PI) / 180)),
  ]);
  return {
    liner: [
      shell([[259, 1373], [284, 1352]], 3, -180, 180, 48),
      perforated(outer, 3, rows, 48, (i, k) => (k === 1 && isIgniter(i) ? 9.5 : (i + k) % 2 ? 0 : wide.has(k) ? 7.5 : 3.6)),
      shell([[inner(1373), 1373], [186, 1352], [186, 1338]], 3, -180, 180, 40),
      perforated(inner, 3, rows.slice(1), 40, (i, k) => ((i + k) % 2 ? 0 : wide.has(k + 1) ? 6.5 : 3.4)),
      plate(dome, NOZZLES.map((a): [number, number, number] => [232 * Math.sin((a * Math.PI) / 180), 232 * Math.cos((a * Math.PI) / 180), 19]), 1370, 1375),
      // Hooks that hold it in the casing.
      ...steps(12, 11.25).map((a) => block(a, 291.9, 1346, 10, 13, 6)),
    ],
    hot: [at(swirl.translate(0, 232, 0), NOZZLES)],
  };
}
export const fuelNozzles = (): Piece => ({
  bearing: [
    hoop(319, 5.5, 1388),
    at(merge([rod([0, 314, 1388], [0, 238, 1388], 4.6, 10), rod([0, 239, 1391], [0, 229, 1384], 6, 10), bar(8.4, 1368, 1386, 0, 232, 14)]), NOZZLES),
    ...line([cyl(26.25, 414, 1388), cyl(26.25, 370, 1388), cyl(26.25, 324, 1388)], 6.5, 8),
  ],
  brass: [at(merge([rod([0, 305.2, 1388], [0, 311, 1388], 11, 12), rod([0, 309, 1388], [0, 315, 1388], 7.6, 6)]), NOZZLES)],
  hole: [at(new THREE.CircleGeometry(4.5, 10).toNonIndexed().rotateX(Math.PI).translate(0, 232, 1367.7), NOZZLES)],
});
export const igniters = (): Piece => ({
  steel: [at(merge([rod([0, 281, 1325], [0, 330, 1325], 6, 12), rod([0, 305.2, 1325], [0, 312, 1325], 14, 6), rod([0, 330, 1325], [0, 398, 1325], 7.5, 12)]), IGNITERS)],
  brass: [at(rod([0, 398, 1325], [0, 410, 1325], 9, 6), IGNITERS)],
});

export const highVanes = (): Piece => ({
  hot: [
    foils({ angles: shares(28), z: [1120, 1076], root: [286, 286], tip: [220, 220], lean: [-42, -46], camber: 0.2, thick: 0.24, points: 7, sections: 3 }),
    ring(284, 288, 1073, 1118, 72),
    ring(214, 222, 1073, 1126.5, 72),
  ],
  hole: [at(frontHoles(1120, [228, 240, 252, 264, 276], (r) => lerp(-46, -42, (r - 220) / 66), 44, 1.4), shares(28))],
});
/** Rows of cooling holes in the front edges of blades (dark spots laid on them). */
function frontHoles(z: number, rs: number[], lean: (r: number) => number, long: number, size: number): THREE.BufferGeometry {
  return merge(
    rs.map((r) => {
      const t = -0.5 * long * Math.tan((lean(r) * Math.PI) / 180);
      return new THREE.CircleGeometry(size, 6).toNonIndexed().translate(r * Math.sin(t / r), r * Math.cos(t / r), z + 0.3);
    }),
  );
}
export const highTurbine = (): Piece => ({
  steel: [
    turn([[68.4, 1022], [68.4, 1060], [92, 1060], [118, 1048], [190, 1043], [206, 1058], [206, 1062], [213, 1062], [213, 1015], [206, 1015], [206, 1019], [190, 1032], [118, 1030], [92, 1022]], 64),
    // Labyrinth seals on both faces, and the roots that hold the blades.
    ...[1062, 1015].flatMap((_, i) => [176, 184].map((r) => ring(r, r + 1.4, i ? 1026 : 1042, i ? 1033 : 1051, 64))),
    at(merge([1062, 1014].map((z) => new THREE.BoxGeometry(9, 13, 1.4).translate(0, 206.6, z + 0.5))), steps(46)),
  ],
  bolt: [bolts(104, 1024, 1055, shares(18), 4)],
  hot: [
    foils({ angles: steps(46), z: [1059, 1018], root: [216, 216], tip: [285.5, 285.5], lean: [28, 38], camber: -0.22, thick: 0.22, points: 6, sections: 4 }),
    ring(212, 219.5, 1014, 1063, 72),
  ],
  hole: [at(frontHoles(1059, [228, 240, 252, 264, 276], (r) => lerp(28, 38, (r - 216) / 69.5), 41, 1.2), steps(46))],
});
export const turbineCase = (): Piece => ({
  casing: [
    shell([[288, 1127], [288, 1010], [302.5, 1000], [302.5, 880]], 7, -180, 180, 72),
    ring(294, 319, 1120, 1128.6, 72),
    ring(308, 322, 880, 887, 72),
    ...[1090, 1040, 960, 915].map((z) => ring(z > 1005 ? 294 : 308.5, z > 1005 ? 301 : 315, z - 3, z + 3, 72)),
  ],
  // The ring the blade tips may touch: it wears instead of them.
  brass: [ring(286.4, 288.2, 1013, 1064, 72)],
});
export const lowVanes = (): Piece => ({
  hot: [
    foils({ angles: shares(32), z: [998, 948], root: [301, 301], tip: [212, 194], lean: [-36, -42], camber: 0.18, thick: 0.18, points: 6, sections: 4 }),
    ring(299, 302.5, 945, 999, 72),
    turn([[205, 1001], [213, 1001], [195, 945], [187, 945]], 72),
  ],
  steel: [turn([[58, 966], [58, 984], [66, 984], [66, 978], [200, 978], [200, 968], [66, 968], [66, 966]], 56), bolts(188, 968, 978, shares(20), 3.6)],
});
export const lowTurbine = (): Piece => ({
  steel: [
    turn([[45.2, 890], [45.2, 928], [68, 928], [92, 916], [168, 912], [178, 926], [178, 930], [185, 930], [185, 887], [178, 887], [178, 891], [168, 903], [92, 899], [68, 890]], 64),
    ...[150, 158].map((r) => ring(r, r + 1.4, 911, 921, 64)),
    at(merge([930, 886].map((z) => new THREE.BoxGeometry(8, 12, 1.4).translate(0, 178.6, z + 0.5))), steps(50)),
  ],
  hot: [
    foils({ angles: steps(50), z: [929, 888], root: [188, 188], tip: [298, 298], lean: [22, 34], camber: -0.18, thick: 0.17, points: 5, sections: 5 }),
    ring(184, 191, 885, 931, 72),
    // The blades lean on one another through a band at their tips.
    ring(297, 299.4, 888, 929, 72),
    ...[918, 900].map((z) => ring(299, 301.6, z - 0.7, z + 0.7, 72)),
  ],
});
export const rearFrame = (): Piece => ({
  burnt: [
    shell([[302.5, 879], [302.5, 798]], 5, -180, 180, 72),
    ring(307, 322, 872, 879.6, 72),
    ring(182, 190, 801, 878, 64),
    at(strut(187, 305, 838, 62, 15), shares(10)),
    turn([[75.3, 836], [75.3, 862], [82, 862], [82, 856], [184, 850], [184, 842], [82, 846], [82, 836]], 48),
  ],
  bolt: [bolts(315, 872, 887, shares(36), 3.8), bolts(168, 843, 850, shares(16), 3.6)],
  bearing: line([[0, 88, 868], [0, 130, 871], [0, 172, 868]], 4, 10),
});
export const cone = (): Piece => ({
  burnt: [turn([[0, 560], [30, 563], [62, 575], [112, 620], [158, 680], [180, 740], [190, 800], [184, 800], [174, 742], [152, 685], [107, 627], [58, 582], [28, 570], [0, 567]], 64)],
  bolt: [at(new THREE.CylinderGeometry(3.4, 3.4, 2.4, 6).translate(0, 190.4, 792), shares(24))],
});
/** The mixer: a folded sheet that leads the cold bypass air in between the hot gas. */
export function mixer(): Piece {
  const n = 14 * 10;
  const rows = 8;
  const p: number[] = [];
  const on = (i: number, j: number): V3 => {
    const t = j / (rows - 1);
    const a = (i * 2 * Math.PI) / n;
    const wave = Math.cos(14 * a);
    const r = 305 + t * (24 + 38 * Math.sign(wave) * Math.abs(wave) ** 0.7 * t);
    return [r * Math.sin(a), r * Math.cos(a), lerp(800, 700, t)];
  };
  for (let j = 0; j + 1 < rows; j++) for (let i = 0; i < n; i++) p.push(...on(i, j), ...on(i + 1, j), ...on(i + 1, j + 1), ...on(i, j), ...on(i + 1, j + 1), ...on(i, j + 1));
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.computeVertexNormals();
  return { burnt: [g] };
}

/** Where pipes go through the upper half of the bypass casing: angle, distance along the engine, hole. */
const PORTS: [number, number, number][] = [[BEAM, 1850, 9], [26.25, 1388, 11], [-41.25, 1325, 11], [41.25, 1325, 11], [-56.25, 1534, 19]];
/** The bleed pipe: air from the compressor for the cabin and the wings. */
export const bypassCase = (up: boolean): Piece => {
  const [a0, a1] = up ? [-90, 90] : [90, 270];
  const cells = shares(24, a0, a1);
  const y = up ? 1 : -1;
  const [A, B] = [2029, 760];
  const rows = up ? [...new Set(PORTS.map((p) => p[1]))].sort((a, b) => b - a).map((z): P => [z + 22, z - 22]) : [];
  const walls: THREE.BufferGeometry[] = [];
  let z = A;
  for (const [z0, z1] of [...rows, [B, B] as P]) {
    if (z > z0) walls.push(shell([[380, z], [380, z0]], 8, a0, a1, 24));
    if (z0 > z1) walls.push(perforated(() => 380, 8, [z0, z1], 24, (i) => PORTS.find((p) => Math.abs(p[1] - (z0 + z1) / 2) < 1 && Math.abs(p[0] - cells[i]) < 1)?.[2] ?? 0, a0, a1));
    z = z1;
  }
  const doors = up ? [] : [[135, 1640], [225, 1640], [135, 1250], [225, 1250], [180, 1450]];
  return {
    casing: [
      ...walls,
      ...[A - 8, B].map((e) => band(387, 402, e, e + 8, a0, a1, 24)),
      ...[1950, 1720, 1600, 1460, 1230, 1100, 930].map((e) => band(387, 396, e - 4, e + 4, a0, a1, 24)),
      ...[-1, 1].map((x) => new THREE.BoxGeometry(18, 7, A - B - 17).translate(x * 396, 3.5 * y, (A + B) / 2)),
      ...PORTS.filter(() => up).map(([a, e, r]) => at(ring(r, r + 9, 387, 392, 20).rotateX(-Math.PI / 2).translate(0, 0, e), [a])),
      // Covers over the ports for looking inside.
      ...doors.map(([a, e]) => post(a, 387, 393, e, 44, 28)),
    ],
    bolt: [
      splitBolts(399, 7, up, steps(22, 1995, 775), 4.5),
      ...doors.map(([a, e]) => at(merge(steps(10).map((w) => new THREE.CylinderGeometry(3.4, 3.4, 3, 6).translate(36 * Math.sin((w * Math.PI) / 180), 394.4, e + 36 * Math.cos((w * Math.PI) / 180)))), [a])),
    ],
  };
};

/** Round the afterburner: a spray bar in every third of 48 shares, an igniter in one more. */
const isBar = (i: number): boolean => i % 3 === 0;
const AB_IGNITER = 19;
export const afterburnerCase = (): Piece => ({
  burnt: [
    shell([[380, 759], [380, 662]], 8, -180, 180, 48),
    perforated(() => 380, 8, [662, 628], 48, (i) => (isBar(i) ? 7 : i === AB_IGNITER ? 10 : 0)),
    shell([[380, 628], [380, 90]], 8, -180, 180, 48),
    ring(387, 402, 751, 759.6, 72),
    ring(387, 395, 90, 98, 72),
    ...[470, 350, 280].map((z) => ring(387, 395, z - 4, z + 4, 72)),
    ...steps(16, 11.25).map((a) => block(a, 390, 410, 5, 6, 112)),
  ],
  bolt: [bolts(395.5, 751, 768, shares(40), 4.5)],
});
export const afterburnerLiner = (): Piece => ({
  liner: [
    perforated(() => 366, 3, [682, 608, 566, 524, 482, 440, 398, 356, 314, 272, 230, 188, 146, 93], 48, (i, k) => (k ? ((i + k) % 2 ? 0 : 6) : isBar(i) ? 7 : i === AB_IGNITER ? 10 : 0)),
    ...[676, 95].map((z) => ring(368, 380.2, z, z + 4, 64)),
    ...[587, 503, 419, 335, 251, 167].map((z) => ring(368, 371.5, z - 3, z + 3, 64)),
  ],
});
const vee = (z: number): P[] => [[0, z], [22, z - 40], [18, z - 42], [0, z - 9], [-18, z - 42], [-22, z - 40]];
export const flameholder = (): Piece => ({
  hot: [
    ...[130, 255].map((r) => turn(vee(612).map(([d, z]): P => [r + d, z]), 64)),
    ...shares(10).map((a) => at(gutter(), [a])),
    // Links to the liner's front end.
    ...steps(8, -165, 195).map((a) => at(rod([0, 255, 606], [0, 364, 668], 4, 8), [a])),
  ],
});
const gutter = (): THREE.BufferGeometry => {
  const loop = (r: number): V3[] => vee(612).map(([d, z]): V3 => [d, r, z]);
  const [a, b] = [loop(130), loop(365.6)];
  const g = new THREE.BufferGeometry();
  const p: number[] = [];
  const n = a.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    p.push(...a[i], ...a[j], ...b[j], ...a[i], ...b[j], ...b[i]);
  }
  const caps = [[0, 1, 2], [0, 2, 3], [0, 3, 4], [0, 4, 5]];
  for (const [i, j, k] of caps) p.push(...a[i], ...a[k], ...a[j], ...b[i], ...b[j], ...b[k]);
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  // Outwards, whichever way the outline runs.
  let volume = 0;
  const [u, v, w] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < p.length; i += 9) volume += u.fromArray(p, i).dot(v.fromArray(p, i + 3).cross(w.fromArray(p, i + 6)));
  if (volume < 0) for (let i = 0; i < p.length; i += 9) for (let k = 0; k < 3; k++) [p[i + 3 + k], p[i + 6 + k]] = [p[i + 6 + k], p[i + 3 + k]];
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.computeVertexNormals();
  return g;
};
export const sprayBars = (): Piece => ({
  bearing: [
    hoop(402, 7, 645, 72),
    at(rod([0, 396, 645], [0, 152, 645], 4.6, 10), CELLS.filter((_, i) => isBar(i))),
  ],
  brass: [at(merge([rod([0, 388.2, 645], [0, 393, 645], 12, 12), rod([0, 392, 645], [0, 397, 645], 8, 6)]), CELLS.filter((_, i) => isBar(i)))],
  hole: [at(merge([180, 220, 260, 300, 340].map((r) => new THREE.CircleGeometry(1.7, 6).toNonIndexed().rotateX(Math.PI).translate(0, r, 640.1))), CELLS.filter((_, i) => isBar(i)))],
  steel: [at(merge([rod([0, 388.2, 645], [0, 432, 645], 11, 12), rod([0, 389, 645], [0, 300, 645], 7, 12)]), [CELLS[AB_IGNITER]])],
});

// ---------------------------------------------------------------------------------------- gearbox, units and pipes

export const gearbox = (): Piece => {
  const old = PIECES.gearbox();
  const [x0, x1, y0, y1] = [GEN_X - 92, PUMP_X + 100, 409, 612];
  const edge: P[] = [];
  for (const x of steps(9, x0 + 40, x1 - 20)) edge.push([x, y1 - 9], [x, y0 + 9]);
  for (const y of [470, 510, 550]) edge.push([x0 + 9, y], [x1 - 9, y]);
  return {
    magnesium: [
      ...old.magnesium!,
      // Bosses of the shafts, and ribs between them.
      ...[GEN_X, PUMP_X].map((x) => ring(14, 30, 2107.5, 2113, 24).translate(x, SHAFT_Y, 0)),
      ...[-52, 60].flatMap((x) => [new THREE.BoxGeometry(6, 150, 8).translate(x, SHAFT_Y, 2111)]),
      new THREE.BoxGeometry(150, 6, 8).translate(PUMP_X - 8, SHAFT_Y + 60, 2111),
    ],
    steel: old.steel!,
    bolt: edge.map(([x, y]) => new THREE.CylinderGeometry(4.5, 4.5, 4, 6).rotateX(Math.PI / 2).translate(x, y, 2110)),
  };
};
/** A cylinder with flanges and rounded ends along the engine: the shape of most units. */
const can = (x: number, y: number, profile: P[], seg = 32): THREE.BufferGeometry => turn([[0, profile[0][1]], ...profile, [0, profile[profile.length - 1][1]]], seg).translate(x, y, 0);
const ringBolts = (x: number, y: number, r: number, z0: number, z1: number, n: number, size = 4): THREE.BufferGeometry => bolts(r, z0, z1, shares(n), size).translate(x, y, 0);
export const generator = (): Piece => ({
  unit: [
    can(GEN_X, SHAFT_Y, [[40, 1682], [66, 1690], [72, 1700], [72, 1928], [80, 1932], [80, 1954.4]]),
    ...steps(14, 1716, 1916).map((z) => ring(71, 76, z, z + 5, 32).translate(GEN_X, SHAFT_Y, 0)),
    new THREE.BoxGeometry(56, 30, 90).translate(GEN_X, SHAFT_Y + 84, 1800),
  ],
  brass: [-16, 0, 16].map((x) => new THREE.CylinderGeometry(4, 4, 12, 8).translate(GEN_X + x, SHAFT_Y + 104, 1800)),
  bolt: [ringBolts(GEN_X, SHAFT_Y, 76, 1932, 1932, 8)],
});
export const hydraulicPump = (): Piece => ({
  casing: [
    can(PUMP_X, SHAFT_Y, [[30, 1768], [38, 1776], [38, 1806], [54, 1816], [54, 1900], [46, 1910], [46, 1936], [62, 1940], [62, 1954.4]]),
    new THREE.BoxGeometry(46, 42, 60).translate(PUMP_X + 34, SHAFT_Y + 38, 1856),
    rod([PUMP_X, SHAFT_Y - 50, 1846], [PUMP_X, SHAFT_Y - 72, 1846], 15, 16),
  ],
  brass: [rod([PUMP_X + 56, SHAFT_Y + 38, 1868], [PUMP_X + 74, SHAFT_Y + 38, 1868], 10, 6), rod([PUMP_X, SHAFT_Y - 70, 1846], [PUMP_X, SHAFT_Y - 82, 1846], 17, 6)],
  bolt: [ringBolts(PUMP_X, SHAFT_Y, 54, 1940, 1940, 6)],
});
export const fuelPump = (): Piece => ({
  unit: [
    can(0, SHAFT_Y, [[45, 1791], [45, 1932], [55, 1936], [55, 1954.4]]),
    new THREE.BoxGeometry(112, 90, 150).translate(8, SHAFT_Y + 12, 1716),
    ...[-28, 0, 28].map((x) => rod([8 + x, SHAFT_Y + 56, 1716], [8 + x, SHAFT_Y + 72, 1716], 10, 16)),
    ...[1670, 1690, 1742, 1762].map((z) => new THREE.BoxGeometry(116, 94, 5).translate(8, SHAFT_Y + 12, z)),
  ],
  brass: [rod([8, SHAFT_Y - 30, 1641], [8, SHAFT_Y - 30, 1629], 11, 6), rod([-30, SHAFT_Y - 10, 1641], [-30, SHAFT_Y - 10, 1629], 11, 6), rod([42, SHAFT_Y - 10, 1641], [42, SHAFT_Y - 10, 1629], 11, 6)],
  bolt: [ringBolts(0, SHAFT_Y, 50, 1936, 1936, 6, 3.4), ...[-28, 0, 28].map((x) => new THREE.CylinderGeometry(6, 6, 5, 6).translate(8 + x, SHAFT_Y + 74, 1716))],
});
export const starter = (): Piece => ({
  unit: [can(0, SHAFT_Y, [[62, 2108.6], [62, 2116], [54, 2120], [54, 2160], [60, 2168], [60, 2216], [48, 2236], [30, 2246]]), ...steps(12).map((a) => new THREE.BoxGeometry(5, 5, 46).translate(0, 61, 2192).rotateZ((a * Math.PI) / 180).translate(0, SHAFT_Y, 0))],
  burnt: [rod([0, SHAFT_Y + 40, 2140], [0, SHAFT_Y + 96, 2140], 17, 20), ring(17, 24, 0, 6, 20).rotateX(-Math.PI / 2).translate(0, SHAFT_Y + 90, 2140)],
  bolt: [ringBolts(0, SHAFT_Y, 58, 2116, 2116, 8)],
});
export const oilPump = (): Piece => ({
  casing: [
    can(PUMP_X, SHAFT_Y, [[46, 2113.2], [46, 2122], [38, 2126], [38, 2172], [28, 2180]]),
    rod([PUMP_X, SHAFT_Y - 30, 2150], [PUMP_X, SHAFT_Y - 88, 2150], 17, 20),
    rod([PUMP_X + 30, SHAFT_Y, 2150], [PUMP_X + 50, SHAFT_Y, 2150], 9, 14),
  ],
  brass: [rod([PUMP_X, SHAFT_Y - 88, 2150], [PUMP_X, SHAFT_Y - 98, 2150], 19, 6)],
  bolt: [ringBolts(PUMP_X, SHAFT_Y, 42, 2122, 2122, 6)],
});
const TANK: P = [1600, 1940];
export const oilTank = (): Piece => ({
  casing: [
    arc([[404, TANK[0] + 8], [404, TANK[1] - 8], [412, TANK[1]], [462, TANK[1]], [478, TANK[1] - 16], [478, TANK[0] + 16], [462, TANK[0]], [412, TANK[0]]], 40, 82, 18),
    ...[1650, 1890].flatMap((z) => [48, 74].map((a) => band(388, 405, z - 12, z + 12, a - 4, a + 4, 3))),
    post(46, 476, 494, 1850, 20, 24),
  ],
  steel: [1680, 1860].map((z) => band(477, 481, z - 9, z + 9, 39.6, 82.4, 18)),
  brass: [post(46, 494, 502, 1850, 24, 8)],
  white: [band(478.2, 479, 1725, 1815, 66, 68, 2)],
});
/** Fuel cools the oil here, and the filter beside it keeps the oil clean. */
const COOLER: { a: number; r: number }[] = [{ a: 113, r: 34 }, { a: 128, r: 27 }];
export const oilCooler = (): Piece => {
  const along = (a: number, profile: P[]): THREE.BufferGeometry => can(cyl(a, 440, 0)[0], cyl(a, 440, 0)[1], profile, 28);
  return {
    casing: [
      along(COOLER[0].a, [[20, 1492], [34, 1504], [34, 1796], [20, 1808]]),
      ...[1530, 1770].map((z) => ring(33, 38, z - 5, z + 5, 28).translate(...cyl(COOLER[0].a, 440, 0))),
      ...[1560, 1740].flatMap((z) => COOLER.map(({ a }) => block(a, 402, z, 22, 28, 16))),
    ],
    unit: [along(COOLER[1].a, [[16, 1552], [27, 1562], [27, 1730], [30, 1732], [30, 1752], [14, 1758]])],
    brass: [...COOLER.map(({ a }) => at(rod([0, 440, a < 120 ? 1807 : 1757], [0, 440, a < 120 ? 1820 : 1770], 11, 6), [a]))],
    bearing: line([cyl(128, 440, 1770), cyl(127, 440, 1800), cyl(121, 446, 1846), cyl(114, 440, 1836), cyl(113, 440, 1820)], 6, 24),
  };
};
export const controlUnit = (): Piece => ({
  unit: [
    arc([[402, 2204], [402, 2496], [406, 2500], [448, 2500], [452, 2496], [452, 2204], [448, 2200], [406, 2200]], -88, -48, 16),
    ...steps(9, -84, -48).map((a) => band(451.5, 458, 2215, 2485, a, a + 1.2, 1)),
  ],
  casing: [-82.5, -52.5].flatMap((a) => [2230, 2460].map((z) => band(fanTip(z) + 12, 403, z - 9, z + 9, a - 2, a + 2, 2))),
  brass: [-80, -72, -64, -56].map((a) => at(rod([0, 428, 2200], [0, 428, 2188], 10, 12), [a])),
});
export const ignition = (): Piece => ({
  unit: [arc([[402, 1200], [402, 1290], [440, 1290], [440, 1200]], -62, -49, 6)],
  casing: [1215, 1275].map((z) => band(388, 403, z - 6, z + 6, -60, -51, 3)),
  brass: [-59, -52].map((a) => at(rod([0, 420, 1290], [0, 420, 1300], 7, 10), [a])),
  cable: [
    ...line([cyl(-52, 420, 1300), cyl(-49, 424, 1318), cyl(-44, 428, 1325), cyl(-41.25, 420, 1325), cyl(-41.25, 410, 1325)], 4, 20, false),
    ...line([cyl(-59, 420, 1300), cyl(-56, 436, 1340), cyl(-40, 442, 1352), cyl(-15, 436, 1350), cyl(15, 436, 1348), cyl(34, 434, 1335), cyl(41.25, 424, 1325), cyl(41.25, 410, 1325)], 4, 46, false),
  ],
});
export const fuelPipes = (): Piece => ({
  bearing: [
    // To the combustion chamber, and to the afterburner.
    ...line([[42, SHAFT_Y - 10, 1629], [48, 455, 1585], cyl(10, 426, 1530), cyl(20, 418, 1440), cyl(25.5, 420, 1398), cyl(26.25, 415, 1388)], 6.5, 34),
    ...line([[8, SHAFT_Y - 30, 1629], [2, 448, 1580], cyl(-3, 420, 1520), cyl(-4, 417, 1300), cyl(-4, 416, 1000), cyl(-4, 417, 760), cyl(-3.75, 417, 670), cyl(-3.75, 409, 645)], 8, 56),
    // Fuel under pressure moves the jack of the variable vanes.
    ...line([[-30, SHAFT_Y - 10, 1629], [-48, 446, 1600], cyl(-13, 412, 1632), cyl(-19, 404, 1720), cyl(-25, 404, 1805), cyl(BEAM, 398, 1850), cyl(BEAM, 366, 1850)], 4.5, 40),
  ],
  steel: [1480, 1180, 900].map((z) => block(-4, 402.5, z, 20, 31, 9)),
});
export const oilPipes = (): Piece => ({
  bearing: [
    ...line([cyl(60, 440, 1940), cyl(58, 440, 1975), cyl(50, 446, 2060), [282, 420, 2126], [PUMP_X + 80, 485, 2150], [PUMP_X + 50, SHAFT_Y, 2150]], 7, 40),
    ...line([[PUMP_X, SHAFT_Y - 98, 2150], cyl(24, 424, 2178), cyl(50, 420, 2180), cyl(90, 422, 2170), cyl(108, 424, 2060), cyl(113, 440, 1900), cyl(113, 440, 1820)], 7, 54),
    ...line([cyl(113, 440, 1492), cyl(111, 440, 1470), cyl(98, 440, 1465), cyl(84, 440, 1480), cyl(74, 440, 1560), cyl(72, 440, 1600)], 7, 36),
  ],
});
export const bleedPipe = (): Piece => ({
  burnt: [
    ...line([cyl(-56.25, caseR(1534) + 0.4, 1534), cyl(-56.25, 340, 1534), cyl(-56.25, 400, 1534), cyl(-60, 436, 1531), cyl(-69, 444, 1490), cyl(-75, 444, 1420), cyl(-76, 444, 1320), cyl(-76, 444, 1190)], 15, 44, false),
    at(ring(15, 25, 1184, 1191, 24).translate(0, 444, 0), [-76]),
    at(ring(14, 24, 0, 6, 24).rotateX(-Math.PI / 2).translate(0, caseR(1534) + 0.4, 1534), [-56.25]),
  ],
  steel: [block(-75.6, 409.5, 1390, 26, 45, 9), block(-76, 409.5, 1250, 26, 45, 9)],
});
export const harness = (): Piece => {
  const path: V3[] = [cyl(-80, 428, 2188), cyl(-81, 428, 2150), cyl(-83, 414, 2070), cyl(-83, 413, 1900), cyl(-83, 412, 1500), cyl(-83, 412, 1100), cyl(-83, 414, 760), cyl(-83, 417, 645), cyl(-83, 413, 540), cyl(-86, 412, 330), cyl(-88.5, 412, 262)];
  return {
    cable: [
      ...line(path, 6, 80, false),
      ...line([cyl(-64, 428, 2188), cyl(-64, 428, 2140), cyl(-63, 414, 2070), cyl(-64, 408, 1950), cyl(-64, 407, 1600), cyl(-63, 407, 1400), cyl(-60, 414, 1330), cyl(-55.5, 420, 1291)], 4, 50, false),
      ...line([cyl(-56, 428, 2188), cyl(-54, 428, 2140), cyl(-50, 430, 2060), cyl(-44, 455, 1990), [GEN_X - 95, 500, 1930], [GEN_X - 84, 590, 1850], [GEN_X - 40, 612, 1806], [GEN_X - 16, 612, 1800]], 4, 50, false),
      ...line([cyl(-72, 428, 2188), cyl(-73, 428, 2168), cyl(-76, 420, 2170), cyl(-100, 416, 2180), cyl(-125, 414, 2185), cyl(-150, 404, 2200), cyl(-152, 395, 2266), cyl(-152, 385, 2290), cyl(-152, 376, 2298)], 4, 44, false),
    ],
    steel: [...[1960, 1660, 1200, 980].map((z) => block(-83, 400, z, 16, 24, 8)), ...[1960, 1660].map((z) => block(-64, 397, z, 12, 18, 8))],
    brass: [at(rod([0, 366, 2298], [0, 378, 2298], 9, 6), [-152])],
  };
};
export const mounts = (): Piece => PIECES.mounts();
export const { tower: towerShaft, drive: driveGear, generatorGear, pumpGear } = PIECES;
