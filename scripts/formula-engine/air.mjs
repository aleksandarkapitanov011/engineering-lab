/** The ways of the air and the gas: throttles, trumpets, plenum with its cooler, turbocharger, exhaust, wastegates. */
import { Manifold, add, along, bent, box, cut, disc, hex, hull, layer, pipe, rect, rod, round, slab, smooth, toEngine, turned, yz, axes, discYZ } from './kit.mjs';
import { cutS } from './bottom.mjs';

export default function air(P, b, t) {
  const { of } = b;
  const { TURBO, PIPES } = P;
  const { out, dir3, flangeScrews } = t;
  const SIDES = ['R', 'L'];
  const all = (f) => add(SIDES.map((s) => f(s)));
  const minus3 = (a, c) => a.map((v, i) => v - c[i]);
  /** A place out along a port's line, in the engine's frame. */
  const world = (side, [w, x, d]) => P.bank(side, x, d, w);

  // ----------------------------------------------------------------------------------------------------------- throttles
  const THROTTLE = { r: 22, l: 33, end: 50 };
  function throttles(side) {
    const one = (c) => {
      const base = (l0, l1, r) => Manifold.hull([1, -1].map((s) => bent([out('I', c.x, l0, s * 9), out('I', c.x, l1, s * 9)], r, 32)));
      const tube = (l0, l1, r) => bent([out('I', c.x, l0), out('I', c.x, l1)], r, 48);
      const ears = flangeScrews(c, 'I').map((p) => rod(along(p, dir3('I'), 0.3), along(p, dir3('I'), 6), 6, 6, 20));
      const skin = add(base(4.3, 9, 16.5), Manifold.hull([base(8, 9, 16.4), tube(26, 27, THROTTLE.r + 3)]), tube(26, THROTTLE.end, THROTTLE.r + 3), ears, rod(shift(out('I', c.x, THROTTLE.l), -32), shift(out('I', c.x, THROTTLE.l), 32), 8, 8, 24));
      return cut(skin, base(3, 5, 13.6), Manifold.hull([base(4.2, 5, 13.6), tube(25, 26, THROTTLE.r)]), tube(25, THROTTLE.end + 1, THROTTLE.r), rod(shift(out('I', c.x, THROTTLE.l), -40), shift(out('I', c.x, THROTTLE.l), 40), 4.05, 4.05, 20), flangeScrews(c, 'I').map((p) => rod(p, along(p, dir3('I'), 8), 2.8, 2.8, 10)));
    };
    return toEngine(add(of(side).map(one)), side);
  }
  const shift = ([w, x, d], dx) => [w, x + dx, d];
  const xs = (side) => of(side).map((c) => c.x).sort((p, q) => p - q);
  /** The shaft of a bank with its three butterflies, wide open. */
  function butterflies(side) {
    const u = dir3('I');
    const at = (x) => out('I', x, THROTTLE.l);
    const n = [u[2], 0, -u[0]];
    const flap = (x) => cut(axes(disc(THROTTLE.r - 0.12, 0, 0, 56).extrude(1.8), [0, 1, 0], u, n, along(at(x), n, -0.9)));
    return toEngine(add(rod(at(xs(side)[0] - 38), at(xs(side)[2] + 40), 4, 4, 24), xs(side).flatMap((x) => [flap(x), [-9, 9].map((d) => rod(along(at(x + d), n, 3.4), along(at(x + d), n, 4.6), 2.6, 2.6, 12))])), side);
  }
  const throttleMotor = (side) => {
    const x = xs(side)[2] + 38;
    const at = (d) => out('I', x + d, THROTTLE.l);
    return toEngine(add(rod(at(0), at(8), 12.6, 12.6, 36), rod(at(8), at(36), 11.6, 11.6, 36), rod(at(36), at(40), 10, 8, 36), box([at(0)[0] + 7, x + 12, at(0)[2] - 6], [at(0)[0] + 17, x + 28, at(0)[2] + 5])), side);
  };
  const intakeBolts = (side) => toEngine(add(of(side).flatMap((c) => flangeScrews(c, 'I').map((p) => hex(along(p, dir3('I'), 6), dir3('I'), 8, 5)))), side);

  // -------------------------------------------------------------------------------------------- plenum, trumpets, cooler
  const PL = { x0: -131, x1: 170, z: 132, y0: 248, y1: 322, top: 392, t: 3 };
  const CORE = { x0: -98, x1: 152, z: 108, y0: 331, y1: 367 };
  const flat = (section, y0, y1) => axes(section.extrude(y1 - y0), [1, 0, 0], [0, 0, -1], [0, 1, 0], [0, y0, 0]);
  const plan = (grow = 0, r = 24) => rect(PL.x0 - grow, PL.x1 + grow, -PL.z - grow, PL.z + grow, Math.max(3, r + grow));
  /** The line of a trumpet: from the throttle, bending upright. */
  const trumpetLine = (side, c) => {
    const [a, e] = [world(side, out('I', c.x, THROTTLE.end)), world(side, out('I', c.x, THROTTLE.end - 6))];
    const s = side === 'R' ? 1 : -1;
    return [a, [c.x, a[1] + 16, a[2] - s * 2.4], [c.x, 285, s * 95], [c.x, 304, s * 94.6]].map((p, i) => (i ? p : e && a));
  };
  const trumpets = () => all((s) => add(of(s).map((c) => {
    const line = smooth(trumpetLine(s, c), 7).map((p) => {
      const l = 304 - p[1];
      return [...p, THROTTLE.r + 0.5 + (l < 14 ? 8.5 * (1 - Math.sqrt(1 - ((14 - l) / 14) ** 2)) : 0)];
    });
    const [x, y, z] = trumpetLine(s, c)[3];
    line.push([x, y + 0.5, z, THROTTLE.r + 9.2]);
    const inner = line.map((p) => p.slice());
    inner[inner.length - 1][1] += 1;
    const first = line[0];
    const back = minus3(line[1].slice(0, 3), first.slice(0, 3));
    inner[0] = [...along(first.slice(0, 3), back, -0.2), first[3]];
    return cut(add(bent(line.map((p) => [p[0], p[1], p[2], p[3] + 1.6]), 5, 40), bent([[...first.slice(0, 3)], [...along(first.slice(0, 3), back, 0.7)]], THROTTLE.r + 6, 40)), bent(inner, 5, 40));
  })));
  const flangeXZ = () => {
    const pts = [];
    for (let i = 0; i < 7; i++) pts.push([PL.x0 + 22 + (i * (PL.x1 - PL.x0 - 44)) / 6, PL.z + 6], [PL.x0 + 22 + (i * (PL.x1 - PL.x0 - 44)) / 6, -PL.z - 6]);
    return [...pts, ...[-88, 0, 88].map((z) => [PL.x1 + 6, z]), ...[-40, 40].map((z) => [PL.x0 - 6, z])];
  };
  function plenum() {
    let p = cut(flat(plan(), PL.y0, PL.y1), flat(plan(-PL.t, 24), PL.y0 + 4, PL.y1 + 1));
    p = add(p, flat(plan(3), PL.y1 - 5, PL.y1), flangeXZ().map(([x, z]) => flat(disc(6, x, -z, 20), PL.y1 - 10, PL.y1)), [-1, 1].flatMap((s) => [-60, 0, 60, 120].map((x) => box([x - 1.2, PL.y0 + 6, s > 0 ? PL.z - 1 : -PL.z - 2.4], [x + 1.2, PL.y1 - 4, s > 0 ? PL.z + 2.4 : -PL.z + 1]))));
    return cut(p, SIDES.flatMap((s) => of(s).map((c) => {
      const l = trumpetLine(s, c);
      return bent([along(l[0], minus3(l[1], l[0]), -1.6), l[1]], THROTTLE.r + 6.2, 40);
    })), flangeXZ().map(([x, z]) => flat(disc(2.6, x, -z, 10), PL.y1 - 11, PL.y1 + 1)));
  }
  const INLET = { y: 358, z: 88, r: 27 };
  function lid() {
    let l = cut(flat(plan(), PL.y1 + 0.4, PL.top), flat(plan(-PL.t, 24), PL.y1 - 1, PL.top - 3));
    l = add(l, flat(plan(3), PL.y1 + 0.4, PL.y1 + 5), flangeXZ().map(([x, z]) => flat(disc(6, x, -z, 20), PL.y1 + 0.4, PL.y1 + 8)));
    // The ledge the cooler sits on: air can reach the trumpets only through it.
    l = l.add(cut(flat(plan(-1, 24), CORE.y0 - 4, CORE.y0), flat(rect(CORE.x0 + 4, CORE.x1 - 4, -CORE.z + 10, CORE.z - 10), CORE.y0 - 5, CORE.y0 + 1)));
    // Ribs on the top, the neck for the pipe from the compressor, the seat of the relief valve.
    l = add(l, [-80, -30, 20, 70, 120].map((x) => box([x - 1.4, PL.top - 1, -PL.z + 26], [x + 1.4, PL.top + 2.4, PL.z - 26])), rod([PL.x0 - 14, INLET.y, INLET.z], [PL.x0 + 4, INLET.y, INLET.z], INLET.r + 2.6, INLET.r + 2.6, 40), rod([PL.x1 - 3, 352, -62], [PL.x1 + 8, 352, -62], 17, 17, 32));
    return cut(l, rod([PL.x0 - 15, INLET.y, INLET.z], [PL.x0 + 5, INLET.y, INLET.z], INLET.r, INLET.r, 40), rod([PL.x1 - 5, 352, -62], [PL.x1 + 9, 352, -62], 11, 11, 32), rod([PL.x1 - 5, 349, 62], [PL.x1 + 4, 349, 62], 12.2, 12.2, 32), rod([PL.x1 - 5, 349, 26], [PL.x1 + 4, 349, 26], 12.2, 12.2, 32), flangeXZ().map(([x, z]) => flat(disc(2.8, x, -z, 10), PL.y1, PL.y1 + 9)));
  }
  const lidBolts = () => add(flangeXZ().map(([x, z]) => hex([x, PL.y1 + 8, z], [0, 1, 0], 8, 5)));
  /** The cooler: flat water tubes across the engine, thin fins between them, a tank for the water at either side. */
  function cooler() {
    const n = 15;
    const step = (CORE.x1 - CORE.x0 - 14) / n;
    const at = (i) => CORE.x0 + 7 + step * (i + 0.5);
    const tubes = Array.from({ length: n }, (_, i) => box([at(i) - 1.6, CORE.y0 + 2, -CORE.z + 8], [at(i) + 1.6, CORE.y1 - 2, CORE.z - 8]));
    const tank = (s) => box([CORE.x0, CORE.y0 + 0.3, s > 0 ? CORE.z - 9 : -CORE.z], [CORE.x1, CORE.y1, s > 0 ? CORE.z : -CORE.z + 9]);
    const ends = [box([CORE.x0, CORE.y0 + 0.3, -CORE.z], [CORE.x0 + 3, CORE.y1, CORE.z]), box([CORE.x1 - 3, CORE.y0 + 0.3, -CORE.z], [CORE.x1, CORE.y1, CORE.z])];
    const stub = (z) => pipe([[PL.x1 + 34, 349, z], [PL.x1 + 6, 349, z], [CORE.x1 - 2, 349, z]], 12, 1.6, { n: 24 });
    return add(tubes, tank(1), tank(-1), ends, stub(62), stub(26));
  }
  const coolerFins = () => add(Array.from({ length: 34 }, (_, i) => box([CORE.x0 + 3.2, CORE.y0 + 4, -CORE.z + 12 + i * ((2 * CORE.z - 24) / 33) - 0.35], [CORE.x1 - 3.2, CORE.y1 - 4, -CORE.z + 12 + i * ((2 * CORE.z - 24) / 33) + 0.35])));
  /** Relief valve: lets the pressure out when the driver lifts off. */
  const popOff = () => add(rod([PL.x1 + 8.2, 352, -62], [PL.x1 + 13, 352, -62], 17, 17, 32), rod([PL.x1 + 13, 352, -62], [PL.x1 + 34, 352, -62], 13.5, 13.5, 32), rod([PL.x1 + 34, 352, -62], [PL.x1 + 40, 352, -62], 15, 12, 32), rod([PL.x1 + 22, 352, -62], [PL.x1 + 22, 352, -88], 8, 8, 24), Array.from({ length: 3 }, (_, i) => rod([PL.x1 + 13, 352 + 13.8 * Math.cos(i * 2.09), -62 + 13.8 * Math.sin(i * 2.09)], [PL.x1 + 17, 352 + 13.8 * Math.cos(i * 2.09), -62 + 13.8 * Math.sin(i * 2.09)], 3, 3, 6)));

  // -------------------------------------------------------------------------------------------------------- turbocharger
  const { compressor: C, turbine: H, y: TY } = TURBO;
  const { CWHEEL, TWHEEL, bladeEdge } = P.turbo;
  /** The wheels of the turbocharger module, taken to our size: (r, z) → (r, x). */
  const toC = ([r, z]) => [r * C.k[0], C.x + (z - CWHEEL.back) * C.k[1]];
  const toT = ([r, z]) => [r * H.k[0], H.x + (z - TWHEEL.back) * H.k[1]];
  const wall = (w, to, gap) => Array.from({ length: 13 }, (_, i) => bladeEdge(w, i / 12)).map(to).map(([r, x]) => [r + gap, x]);
  const spin = (pts, n = 64) => round(pts, TY, 0, n);
  /** A place round the shaft: `a` clockwise from the top seen from the front, as everything here turns. */
  const about = (x, R, a) => [x, TY + R * Math.cos(a), -R * Math.sin(a)];
  const DEG = Math.PI / 180;
  const tipC = toC(bladeEdge(CWHEEL, 0));
  /** The compressor's scroll widens with the rotation and leaves upwards on the right. */
  const scrollC = (grow = 0) => {
    const pts = [];
    for (let i = 0; i <= 33; i++) {
      const s = i / 33;
      const r = 7 + 16 * s;
      pts.push([...about(C.x - 1 + r, 67 + r, (-58 + 328 * s) * DEG), r + grow]);
    }
    const [x, , z] = pts[pts.length - 1];
    return [...pts, [x, TY + 22, z, 23.6 + grow], [x + 0.5, TY + 40, z + 0.5, 24.4 + grow]];
  };
  const OUT_C = scrollC().at(-1);
  function compressorHousing() {
    const w = wall(CWHEEL, toC, 0.45);
    const nose = w[w.length - 1];
    let c = add(bent(scrollC(3.6), 5, 28), spin([[0, C.x - 0.8], [76, C.x - 0.8], [76, tipC[1] + 4], [60, tipC[1] + 6], [nose[0] + 5, nose[1] - 4], [nose[0] + 5, nose[1] + 14], [nose[0] + 7.5, nose[1] + 15], [nose[0] + 7.5, nose[1] + 18], [0, nose[1] + 18]]));
    c = add(c, rod(OUT_C.slice(0, 3).map((v, i) => v - [0, 6, 0][i]), OUT_C.slice(0, 3), OUT_C[3] + 4.4, OUT_C[3] + 4.4, 40));
    return cut(c, bent([...scrollC(), along(OUT_C.slice(0, 3), [0, 1, 0], 2).concat(OUT_C[3])], 5, 28), spin([[0, C.x - 2], [70, C.x - 2], [78, C.x + 1], [78, tipC[1]], [55, tipC[1] + 0.4], ...w, [nose[0] + 1.6, nose[1] + 10], [nose[0] + 1.6, nose[1] + 20], [0, nose[1] + 20]]));
  }
  const backPlate = () => {
    const bolts = Array.from({ length: 8 }, (_, i) => about(0, 80, (i * 45 + 22) * DEG));
    return cut(add(spin([[11, C.x - 7], [84, C.x - 7], [84, C.x - 1.2], [54, C.x - 1.2], [54, C.x - 0.8], [11, C.x - 0.8]]), bolts.map(([, y, z]) => hex([C.x - 7, y, z], [-1, 0, 0], 7, 4.5))));
  };
  const CORE_X = [C.x - 7.3, H.x + 11];
  /** Bearing housing between the wheels: oil in from the top, out at the bottom, water round the hot end. */
  function bearingHousing() {
    const [x1, x0] = CORE_X;
    let c = spin([[0, x1], [46, x1], [46, x1 - 6], [34, x1 - 13], [30, x1 - 30], [30, x0 + 34], [36, x0 + 16], [44, x0 + 10], [44, x0], [0, x0]]);
    c = add(c, rod([MIDX, TY, 0], [MIDX, TY + 44, 0], 12, 11, 28), rod([MIDX, TY, 0], [MIDX, TY - 46, 0], 14, 13, 28), rod([x0 + 26, TY, -46], [x0 + 26, TY, 46], 10, 10, 28));
    return cut(
      c,
      spin([[0, x1 + 1], [8.2, x1 + 1], [8.2, x1 - 4], [15.2, x1 - 4], [15.2, x1 - 32], [21, x1 - 34], [21, x0 + 34], [15.2, x0 + 32], [15.2, x0 + 10], [10.4, x0 + 8], [10.4, x0 - 1], [0, x0 - 1]]),
      cut(spin([[24, x0 + 5], [36, x0 + 5], [31, x0 + 15], [26, x0 + 30], [22, x0 + 30]])),
      rod([MIDX, TY + 14, 0], [MIDX, TY + 45, 0], 4, 4, 16),
      rod([MIDX, TY - 14, 0], [MIDX, TY - 47, 0], 8, 8, 24),
      rod([x0 + 26, TY, 26], [x0 + 26, TY, 47], 6, 6, 20),
      rod([x0 + 26, TY, -26], [x0 + 26, TY, -47], 6, 6, 20),
    );
  }
  const MIDX = (CORE_X[0] + CORE_X[1]) / 2;
  const turboShaft = () => spin([[0, H.x + 3], [10, H.x + 3], [10, CORE_X[1] + 6], [6, CORE_X[1] + 8], [6, CORE_X[0] - 3], [4.82, C.x - 4], [4.82, C.x + 38], [0, C.x + 38]], 40);
  const shaftNut = () => add(cut(slab(disc(9, 0, TY, 6), C.x + 36.9, C.x + 43), rod([C.x + 30, TY, 0], [C.x + 50, TY, 0], 4.83, 4.83, 20)));
  /** Two ball bearings in one sleeve that floats in oil. */
  const turboBearings = () => add([CORE_X[0] - 12, CORE_X[1] + 18].map((x) => add(
    spin([[6.05, x - 4], [8.4, x - 4], [8.4, x - 1.6], [7.7, x], [8.4, x + 1.6], [8.4, x + 4], [6.05, x + 4]], 40),
    spin([[12.6, x - 4], [15.05, x - 4], [15.05, x + 4], [12.6, x + 4], [12.6, x + 1.6], [13.2, x], [12.6, x - 1.6]], 40),
    Array.from({ length: 9 }, (_, i) => Manifold.sphere(2.7, 16).translate(about(x, 10.45, (i * 40) * DEG))),
  )));

  const slotT = [toT([0, TWHEEL.back])[1] - 0.3, toT(bladeEdge(TWHEEL, 0))[1] - 0.2];
  const midT = (slotT[0] + slotT[1]) / 2;
  /** Two scrolls side by side, one for each bank: from its inlet each narrows round the wheel. */
  const SCROLL = { R: { x: midT + 17, from: 270 }, L: { x: midT - 17, from: 180 } };
  const scrollT = (side, grow = 0) => {
    const { x, from } = SCROLL[side];
    const pts = [];
    for (let i = 0; i <= 33; i++) {
      const s = i / 33;
      const r = 18.5 - 12.5 * s;
      pts.push([...about(x + (side === 'R' ? -1 : 1) * 4 * s, 56 + r, (from + 330 * s) * DEG), r + grow]);
    }
    const lead = side === 'R' ? [[x, TY - 34, 74.5], [x, TY - 16, 74.5]] : [[x, TY - 74.5, -34], [x, TY - 74.5, -16]];
    return [...lead.map((p, i) => [...p, (i ? 19 : 21) + grow]), ...pts];
  };
  const MOUTH = Object.fromEntries(SIDES.map((s) => [s, scrollT(s)[0]]));
  const END_T = toT([0, TWHEEL.z1])[1] - 18;
  function turbineHousing() {
    const w = wall(TWHEEL, toT, 0.5);
    const low = w[w.length - 1];
    let c = add(SIDES.map((s) => bent(scrollT(s, 4), 5, 28)), spin([[0, CORE_X[1] - 0.4], [60, CORE_X[1] - 0.4], [62, slotT[1] - 12], [low[0] + 6, low[1] - 4], [low[0] + 6, END_T + 6], [low[0] + 11, END_T + 5], [low[0] + 11, END_T], [0, END_T]]));
    c = add(c, SIDES.map((s) => {
      const [p, q] = scrollT(s);
      const d = minus3(q.slice(0, 3), p.slice(0, 3));
      return rod(p.slice(0, 3), along(p.slice(0, 3), d, 0.35), 30, 30, 40);
    }));
    const past = (s) => {
      const l = scrollT(s);
      const d = minus3(l[1].slice(0, 3), l[0].slice(0, 3));
      return [[...along(l[0].slice(0, 3), d, -0.1), l[0][3]], ...l];
    };
    const throat = (s) => {
      const x = SCROLL[s].x;
      const [near, far] = s === 'R' ? [slotT[0], midT + 0.8] : [slotT[1], midT - 0.8];
      const o = s === 'R' ? 1 : -1;
      const pts = [[47, near], [57, near], [65, x + o * 4 - 4 * o], [65, x - o * 9], [57, far], [47, far]];
      return spin(o > 0 ? pts : pts.reverse());
    };
    return cut(c, SIDES.map(past).map((l) => bent(l, 5, 28)), SIDES.map(throat), spin([[0, H.x + 12], [44.3, H.x + 12], [44.3, H.x + 6], [49, H.x + 4], [49, slotT[1]], ...w, [low[0] + 1, low[1] - 8], [low[0] + 1, END_T - 1], [0, END_T - 1]].reverse()));
  }
  const heatShield = () => spin([[12, H.x + 5.4], [42, H.x + 5.4], [42, H.x + 6.4], [12, H.x + 6.4]]);
  const clamps = () => add([[C.x - 4, 86.2, 0], [H.x + 8, 0, 0], [END_T - 1, 0, 0]].slice(1).map(([x], i) => {
    const r = i ? 53 : 61;
    const s = add(cut(spin([[r - 2, x - 6], [r + 3, x - 6], [r + 5, x - 3], [r + 5, x + 3], [r + 3, x + 6], [r - 2, x + 6]]), spin([[0, x - 7], [r + 0.6, x - 7], [r + 0.6, x + 7], [0, x + 7]]), box([x - 8, TY + r - 6, -2.5], [x + 8, TY + r + 9, 2.5])), [-1, 1].map((q) => box([x - 5, TY + r + 2, Math.min(q * 3, q * 7)], [x + 5, TY + r + 14, Math.max(q * 3, q * 7)])), rod([x, TY + r + 9, -15], [x, TY + r + 9, 13], 2.4, 2.4, 14));
    return s;
  }));

  /** Carbon duct from the roll hoop's intake to the compressor. */
  const DUCT_Y = 440;
  const intakeDuct = () => {
    const R = 48;
    const arc = (cx, cy, f0, f1) => Array.from({ length: 11 }, (_, i) => f0 + ((f1 - f0) * i) / 10).map((f) => [cx + R * Math.cos(f * DEG), cy + R * Math.sin(f * DEG), 0]);
    const x0 = C.x + 54;
    const line = [...arc(x0, TY + R, -90, 0), ...arc(x0 + 2 * R, DUCT_Y - R, 180, 90), [-60, DUCT_Y, 0], [60, DUCT_Y, 0], [186, DUCT_Y, 0]];
    return cut(bent(line, 43, 40), bent([[x0 - 1, TY, 0], ...line.slice(0, -1), [187, DUCT_Y, 0]], 41.2, 40));
  };
  /** From the compressor to the lid over the cooler. */
  const chargePipe = () => {
    const o = OUT_C.slice(0, 3);
    return pipe([[...along(o, [0, 1, 0], 0.4), 26], [o[0], o[1] + 12, o[2], 26], [o[0] + 9, o[1] + 34, o[2], 26], [o[0] + 34, o[1] + 40, o[2] - 0.6, 26], [-172, INLET.y + 14, INLET.z, 26.6], [-158, INLET.y + 2, INLET.z, 27], [PL.x0 - 14.4, INLET.y, INLET.z, 27.4]], 26, 1.6, { n: 32, step: 7 });
  };
  /** Silicone sleeves with clamps where the pipes of the air meet. */
  const hoses = () => {
    const ring = (at, d, r, l) => {
      const p = (q) => along(at, d, q);
      return cut(add(rod(p(0), p(l), r + 2.4, r + 2.4, 40), [2.5, l - 6.5].map((q) => rod(p(q), p(q + 4), r + 3.4, r + 3.4, 40))), rod(p(-1), p(l + 1), r, r, 40));
    };
    return add(ring([PL.x0 - 28, INLET.y, INLET.z], [1, 0, 0], INLET.r + 2.7, 26), ring([C.x + 52.3, TY, 0], [1, 0, 0], 43.1, 15));
  };

  // -------------------------------------------------------------------------------------------------------------- exhaust
  const LEVEL = [20, 60, 100];
  const primaries = (side) => {
    const s = side === 'R' ? 1 : -1;
    // From the front: the first cylinder's pipe runs lowest.
    const order = [...of(side)].sort((p, q) => q.x - p.x);
    const pipes = order.map((c, i) => {
      const a = world(side, out('E', c.x, 6.4));
      const e = world(side, out('E', c.x, 22));
      const y = LEVEL[i];
      const run = i === 2 ? [] : [[c.x - 66, y, s * 259], ...(i === 0 ? [[-60, y, s * 260]] : [])];
      const turn = i === 2 ? [[c.x - 18, 95, s * 246], [c.x - 48, 99, s * 256]] : [[c.x - 20, (e[1] + y) / 2 + 8, s * 252]];
      const join = [[-196, y + [4, 2, 0][i], s * 255], [-232, 66 + i * 20, s * (247 - (i === 1 ? -4 : 4))], [-262, 104 + (i - 1) * 9, s * 231]];
      return { pts: [a, e, ...turn, ...run, ...join], c };
    });
    const R = PIPES.primary;
    const solid = add(pipes.map(({ pts }) => bent(smooth(pts, 9), R, 24)));
    const hollow = add(pipes.map(({ pts }) => {
      const l = smooth(pts, 9);
      l[0] = along(l[0], minus3(l[1], l[0]), -0.2);
      return bent(l, R - PIPES.wall, 24);
    }));
    const flanges = toEngine(add(of(side).map((c) => {
      const plate = Manifold.hull([...flangeScrews(c, 'E').map((p) => rod(along(p, dir3('E'), 0.4), along(p, dir3('E'), 6), 7, 7, 20)), bent([out('E', c.x, 6.4), out('E', c.x, 12)], 19.6, 32)]);
      return cut(plate, flangeScrews(c, 'E').map((p) => rod(p, along(p, dir3('E'), 8), 3, 3, 10)));
    })), side);
    const line = collector(side);
    const body = bent(line, 5, 28);
    const inside = bent([along(line[0].slice(0, 3), minus3(line[1].slice(0, 3), line[0].slice(0, 3)), -0.02).concat(line[0][3] - PIPES.wall), ...line.slice(1, -1).map((p) => [...p.slice(0, 3), p[3] - PIPES.wall]), [...along(line.at(-1).slice(0, 3), minus3(line.at(-1).slice(0, 3), line.at(-2).slice(0, 3)), 0.2), line.at(-1)[3] - PIPES.wall]], 5, 28);
    return cut(add(solid, flanges, body, gateStub(side, 17)), hollow, inside, gateStub(side, 14.5, 3));
  };
  /** The pipe of a whole bank up to its inlet of the turbine. */
  const collector = (side) => {
    const s = side === 'R' ? 1 : -1;
    const m = MOUTH[side];
    const way = side === 'R' ? [[-310, 172, 206], [-352, 228, 164], [-392, 258, 108], [m[0] + 7, m[1] - 18, m[2] + 3, 24]] : [[-312, 172, 208], [-360, 222, 176], [-412, 249, 124], [m[0] - 7, m[1] - 1, 54, 24]].map((p) => [p[0], p[1], -p[2], p[3]]);
    return smooth([[-240, 92, s * 243, 30], [-262, 106, s * 232, 29], ...way.map((p) => (p[3] ? p : [...p.slice(0, 3), PIPES.collector])), [m[0], m[1] - (side === 'R' ? 0.4 : 0), m[2] - (side === 'R' ? 0 : 0.4), 23.4]], 9);
  };
  const { GATE } = P;
  const gateStub = (side, r, more = 0) => rod(GATE[side].at, along(GATE[side].at, GATE[side].dir, 34 + more), r, r, 28);
  /** Wastegates: a poppet valve that air pressure on a piston holds shut, and its pipe round the turbine to the tail pipe. */
  const wastegate = (side) => {
    const { at, dir } = GATE[side];
    const p = (l) => along(at, dir, l);
    const s = side === 'R' ? 1 : -1;
    // Over the hinge of the car's upper wishbone, then in to the tail pipe.
    const side2 = [-448, 290, s * 156];
    const from = along(p(47), [-1, 0, 0], 8);
    const body = add(rod(p(34.4), p(58), 21, 21, 36), rod(p(58), p(62), 24, 24, 36), rod(p(62.2), p(80), 23, 23, 36), rod(p(80), p(84), 20, 12, 36), bent(smooth([from, along(from, [-1, 0, 0], 26), side2, [-524, 296, s * 78], [-541, 316, s * 40]], 8), 14.5, 20));
    return cut(body, rod(p(33), p(45), 16.7, 16.7, 32), rod(p(44), p(56), 15, 15, 32), rod(p(55), p(65), 3.1, 3.1, 16), bent([...smooth([from, along(from, [-1, 0, 0], 26), side2, [-524, 296, s * 78], [-541, 316, s * 40]], 8).map((q, i, l) => (i === l.length - 1 ? along(q, minus3(q, l[i - 1]), 0.2) : q))], 13, 20), rod(p(64), p(79), 20.5, 20.5, 32));
  };
  const gateValve = (side) => {
    const { at, dir } = GATE[side];
    return turned([[0, 34.1], [14, 34.1], [16.4, 36.5], [16.4, 39], [6, 41], [3, 45], [3, 66], [20.2, 66], [20.2, 70], [0, 70]], at, dir, 32);
  };
  const tailPipe = () => {
    const x0 = END_T - 0.4;
    const line = [[x0, TY, 0, 46], [-520, TY, 0, 46], [-545, TY, 0, PIPES.tail], [-585, TY - 1, 0, PIPES.tail]];
    const l = smooth(line, 9);
    return cut(add(bent(l, 46, 40), spin([[40, x0], [51, x0], [51, x0 - 5], [46, x0 - 6], [40, x0 - 6]])), bent([[x0 + 1, TY, 0, 44.4], ...l.slice(1, -1).map((p) => [p[0], p[1], p[2], p[3] - 1.6]), [-586, TY - 1, 0, 44.4]], 5, 40), SIDES.map((s) => {
      const k = s === 'R' ? 1 : -1;
      return bent([[-524, 296, k * 78], [-541, 316, k * 40], [-548, 324, k * 25]], 14.7, 20);
    }));
  };
  const exhaustNuts = (side) => toEngine(add(of(side).flatMap((c) => flangeScrews(c, 'E').map((p) => add(rod(along(p, dir3('E'), -10), along(p, dir3('E'), 14), 2.5, 2.5, 10), hex(along(p, dir3('E'), 6), dir3('E'), 8, 5))))), side);

  return { THROTTLE, PL, CORE, INLET, GATE, DUCT_Y, MOUTH, END_T, CORE_X, MIDX, OUT_C, throttles, butterflies, throttleMotor, intakeBolts, trumpets, plenum, lid, lidBolts, cooler, coolerFins, popOff, compressorHousing, backPlate, bearingHousing, turboShaft, shaftNut, turboBearings, turbineHousing, heatShield, clamps, intakeDuct, hoses, chargePipe, primaries, collector, wastegate, gateValve, tailPipe, exhaustNuts, hull, layer, cutS, yz, discYZ };
}
