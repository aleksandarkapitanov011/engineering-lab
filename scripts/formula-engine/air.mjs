/** The ways of the air and the gas: throttles, trumpets, plenum with its cooler, turbocharger, exhaust, wastegates. */
import { Manifold, add, along, axes, bead, bent, box, clip, cut, disc, discYZ, hex, hoseEnd, hull, layer, lengthOf, marked, onLine, pipe, poly, rect, rod, round, slab, smooth, soft, stretch, toEngine, turned, vband, yz } from './kit.mjs';
import { MARKS, painted, scale } from './heat.mjs';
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
    let p = cut(soft([(g) => plan(g)], flat, PL.y1, PL.y0, 12), soft([(g) => plan(-PL.t + g, 24)], flat, PL.y1 + 1, PL.y0 + 4, 9));
    p = add(p, flat(plan(3), PL.y1 - 5, PL.y1), flangeXZ().map(([x, z]) => flat(disc(6, x, -z, 20), PL.y1 - 10, PL.y1)), [-1, 1].flatMap((s) => [-60, 0, 60, 120].map((x) => Manifold.hull([box([x - 5, PL.y0 + 13, s > 0 ? PL.z - 1 : -PL.z - 0.1], [x + 5, PL.y1 - 4, s > 0 ? PL.z + 0.1 : -PL.z + 1]), box([x - 2, PL.y0 + 16, s > 0 ? PL.z - 1 : -PL.z - 2.6], [x + 2, PL.y1 - 4, s > 0 ? PL.z + 2.6 : -PL.z + 1])]))));
    return cut(p, SIDES.flatMap((s) => of(s).map((c) => {
      const l = trumpetLine(s, c);
      return bent([along(l[0], minus3(l[1], l[0]), -1.6), l[1]], THROTTLE.r + 6.2, 40);
    })), flangeXZ().map(([x, z]) => flat(disc(2.6, x, -z, 10), PL.y1 - 11, PL.y1 + 1)));
  }
  const INLET = { y: 358, z: 88, r: 27 };
  function lid() {
    let l = cut(soft([(g) => plan(g)], flat, PL.y1 + 0.4, PL.top, 13), soft([(g) => plan(-PL.t + g, 24)], flat, PL.y1 - 1, PL.top - 3, 11));
    l = add(l, flat(plan(3), PL.y1 + 0.4, PL.y1 + 5), flangeXZ().map(([x, z]) => flat(disc(6, x, -z, 20), PL.y1 + 0.4, PL.y1 + 8)));
    // The ledge the cooler sits on: air can reach the trumpets only through it.
    l = l.add(cut(flat(plan(-1, 24), CORE.y0 - 4, CORE.y0), flat(rect(CORE.x0 + 4, CORE.x1 - 4, -CORE.z + 10, CORE.z - 10), CORE.y0 - 5, CORE.y0 + 1)));
    // Ribs on the top, the neck for the pipe from the compressor, the seat of the relief valve.
    l = add(l, [-80, -30, 20, 70, 120].flatMap((x) => [1, -1].map((s) => Manifold.hull([48, PL.z - 26].flatMap((z) => [rod([x, PL.top - 1, s * z], [x, PL.top + 0.2, s * z], 6, 5.4, 20), rod([x, PL.top + 0.2, s * z], [x, PL.top + 2.6, s * z], 5.4, 2.6, 20)])))), rod([PL.x0 - 14, INLET.y, INLET.z], [PL.x0 + 4, INLET.y, INLET.z], INLET.r + 2.6, INLET.r + 2.6, 40), rod([PL.x1 - 3, 352, -62], [PL.x1 + 8, 352, -62], 17, 17, 32));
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
  /** A flat fin that stands on the turbocharger's axis plane at the angle `a`: corners (radius, x), `t` thick. */
  const fin = (a, pts, t = 3) => {
    const u = [0, Math.cos(a), -Math.sin(a)];
    const w = [0, Math.sin(a), Math.cos(a)];
    const solid = poly(pts).extrude(t).translate([0, 0, -t / 2]);
    const s = axes(solid, u, [1, 0, 0], w.map((v) => v), [0, TY, 0]);
    return s.volume() > 0 ? s : axes(poly([...pts].reverse()).extrude(t).translate([0, 0, -t / 2]), u, [1, 0, 0], w, [0, TY, 0]);
  };
  const turn = (n, from = 0) => Array.from({ length: n }, (_, i) => ((i * 360) / n + from) * DEG);
  /** The seam that the two halves of the mould leave along a scroll. */
  const seam = (line, out = 0.5) => bent(line.map(([x, y, z, r]) => {
    const R = Math.hypot(y - TY, z);
    return [x, TY + ((y - TY) * (R + r + out - 1)) / R, (z * (R + r + out - 1)) / R, 1.5];
  }), 1.5, 8);
  const PORT_C = { R: [[OUT_C[0], TY + 13, OUT_C[2] + OUT_C[3] + 3], [0, 0, 1]], L: [[C.x + 12, TY - 4, -97], [0, 0, -1]] };
  function compressorHousing() {
    const w = wall(CWHEEL, toC, 0.45);
    const nose = w[w.length - 1];
    const [nr, nx] = nose;
    let c = add(bent(scrollC(3.6), 5, 34), spin([[0, C.x - 0.8], [77, C.x - 0.8], [77, tipC[1] + 3], [70, tipC[1] + 6], [62, tipC[1] + 7], [nr + 9, nx - 6], [nr + 5.5, nx - 1], [nr + 5, nx + 12], [nr + 7.5, nx + 13], [nr + 7.5, nx + 18], [0, nx + 18]], 80));
    // Rim for the V-band, gussets from the inlet to the scroll, the mould's seam, pads for the lines that ask the pressure.
    c = add(c, spin([[70, C.x - 0.8], [84.2, C.x - 0.8], [84.2, C.x + 1.6], [77, C.x + 5], [70, C.x + 5]], 80));
    c = add(c, turn(9, 12).map((a) => fin(a, [[nr + 3, nx + 9], [nr + 3, nx - 16], [68, nx - 16], [66, tipC[1] + 12], [nr + 7, nx + 7]], 3.4)));
    c = add(c, seam(scrollC().slice(0, -2)), SIDES.map((s) => rod(along(PORT_C[s][0], PORT_C[s][1], -5), along(PORT_C[s][0], PORT_C[s][1], 3), 7, 6, 24)));
    c = add(c, rod(along(OUT_C.slice(0, 3), [0, 1, 0], -6), OUT_C.slice(0, 3), OUT_C[3] + 3.6, 31.4, 48), rod(along(OUT_C.slice(0, 3), [0, 1, 0], -2), OUT_C.slice(0, 3), 31.4, 31.4, 48));
    // Two grooves turned into the inlet under the hose.
    c = cut(c, [nx + 3, nx + 7].map((x) => spin([[nr + 4.2, x], [nr + 9, x], [nr + 9, x + 1.6], [nr + 4.2, x + 1.6]])));
    return cut(c, bent([...scrollC(), along(OUT_C.slice(0, 3), [0, 1, 0], 2).concat(OUT_C[3])], 5, 26), spin([[0, C.x - 2], [70, C.x - 2], [78, C.x + 1], [78, tipC[1]], [55, tipC[1] + 0.4], ...w, [nr + 1.6, nx + 10], [nr + 1.6, nx + 20], [0, nx + 20]], 80).intersect(spin([[0, C.x - 5], [70, C.x - 5], [70, nx + 21], [0, nx + 21]], 80)));
  }
  const backPlate = () => {
    let p = spin([[11, C.x - 7], [50, C.x - 7], [54, C.x - 5], [74, C.x - 5], [77, C.x - 6.6], [84.2, C.x - 3.6], [84.2, C.x - 1.2], [54, C.x - 1.2], [54, C.x - 0.8], [11, C.x - 0.8]], 80);
    p = add(p, turn(16, 6).map((a) => fin(a, [[50, C.x - 7], [55, C.x - 8.6], [73, C.x - 7.6], [77, C.x - 5], [50, C.x - 5]], 2.6)));
    return cut(p, turn(8, 15).map((a) => rod(about(C.x - 9, 50, a), about(C.x - 6, 50, a), 1.6, 1.6, 10)));
  };
  const CORE_X = [C.x - 7.3, H.x + 11];
  const WATER_X = CORE_X[1] + 26;
  /** Bearing housing between the wheels: oil in from the top, out at the bottom, water round the hot end. */
  function bearingHousing() {
    const [x1, x0] = CORE_X;
    let c = spin([[0, x1], [48, x1], [48, x1 - 4.5], [45, x1 - 6.5], [36, x1 - 9], [31, x1 - 16], [30, x1 - 30], [30, x0 + 38], [36, x0 + 34], [37, x0 + 28], [37, x0 + 18], [40, x0 + 10], [48, x0 + 6], [49, x0 + 5], [49, x0], [0, x0]], 72);
    c = add(c, rod([MIDX, TY, 0], [MIDX, TY + 40, 0], 13, 11.4, 32), rod([MIDX, TY, 0], [MIDX, TY - 42, 0], 15.4, 14, 32), [1, -1].map((s) => rod([WATER_X, TY, 0], [WATER_X, TY, s * 46], 11, 9.6, 28)));
    // Flanges of the oil lines, each with two screws; gussets to the hot flange and to the cold one.
    const pad = (y0, y1, z, r) => Manifold.hull([rod([MIDX, y0, 0], [MIDX, y1, 0], r, r, 32), ...[-z, z].map((q) => rod([MIDX, y0, q], [MIDX, y1, q], 5.6, 5.6, 20))]);
    c = add(c, pad(TY + 38.5, TY + 44, 17, 11.5), pad(TY - 46, TY - 40, 21, 14.5));
    c = add(c, turn(8, 22.5).map((a) => fin(a, [[30, x0 + 2], [47, x0 + 2], [47, x0 + 6], [37.5, x0 + 22], [30, x0 + 22]], 3)), turn(8, 22.5).map((a) => fin(a, [[28, x1 - 3], [45, x1 - 3], [45, x1 - 6.5], [30.5, x1 - 24], [28, x1 - 24]], 3)));
    // The seat for the sensor that counts the shaft's turns.
    c = add(c, rod(about(x1 - 18, 26, 118 * DEG), about(x1 - 18, 37, 118 * DEG), 7.5, 7, 24));
    return cut(
      c,
      spin([[0, x1 + 1], [8.2, x1 + 1], [8.2, x1 - 4], [15.2, x1 - 4], [15.2, x1 - 32], [21, x1 - 34], [21, x0 + 34], [15.2, x0 + 32], [15.2, x0 + 10], [10.4, x0 + 8], [10.4, x0 - 1], [0, x0 - 1]]),
      cut(spin([[24, x0 + 5], [36, x0 + 5], [31, x0 + 15], [26, x0 + 30], [22, x0 + 30]])),
      rod([MIDX, TY + 14, 0], [MIDX, TY + 45, 0], 4, 4, 16),
      rod([MIDX, TY - 14, 0], [MIDX, TY - 47, 0], 8, 8, 24),
      rod([WATER_X, TY, 26], [WATER_X, TY, 47], 6, 6, 20),
      rod([WATER_X, TY, -26], [WATER_X, TY, -47], 6, 6, 20),
    );
  }
  const MIDX = (CORE_X[0] + CORE_X[1]) / 2;
  /** Screws and the hollow water screws of the bearing housing, plugs in the hot one, the sensor of the turns. */
  const turboBolts = () => add(
    [-17, 17].map((z) => hex([MIDX, TY + 44, z], [0, 1, 0], 6, 4.6)),
    [-21, 21].map((z) => hex([MIDX, TY - 46, z], [0, -1, 0], 6, 4.6)),
    [1, -1].map((s) => cut(add(rod([WATER_X, TY, s * 46.2], [WATER_X, TY, s * 58.4], 5.6, 5.6, 20), hex([WATER_X, TY, s * 58.4], [0, 0, s], 13, 5.5)))),
    turn(4, 45).map((a) => hex(about(slotT[1] - 11, 66, a), [0, Math.cos(a), -Math.sin(a)], 8, 5, true)),
    turn(8, 0).map((a) => hex(about(CORE_X[1] + 5.4, 43.4, a), [1, 0, 0], 6, 4.6)),
  );
  const speedSensor = () => {
    const d = [0, Math.cos(118 * DEG), -Math.sin(118 * DEG)];
    const p = about(CORE_X[0] - 18, 37.1, 118 * DEG);
    return add(rod(p, along(p, d, 4), 7, 7, 6), rod(along(p, d, 4), along(p, d, 14), 4.6, 4.6, 20), rod(along(p, d, 14), along(p, d, 17), 5.6, 5.6, 20), rod(along(p, d, 17), along(p, d, 24), 4.4, 3, 20));
  };
  /** Water of the turbocharger: from the crossing in the V, forward past the oil lines, to a ring under a hollow screw. */
  const waterWay = (s) => smooth([[WATER_X + 9.5, TY, s * 52.3], [WATER_X + 20, TY - 1, s * 56], ...(s > 0 ? [[-350, 318, 70], [-333, 290, 69], [-319, 266, 50], [-300, 240, 28], [-284, 217, 17], [-264, 212.8, 13], [-242, 213, 12], [-205, 221, 14]] : [[-346, 312, -64], [-325, 280, -64], [-316, 260, -50], [-300, 236, -32], [-284, 218, -21], [-264, 213.4, -17], [-242, 213, -16], [-205, 210, -19]]), [-160, s > 0 ? 221 : 212, s * 22], [-100, 192, s * 26], [-62, 176, s * 25], [-46, 164, s * 24], [-45, 153.6, s * 24]], 6);
  const turboWater = () => add([1, -1].map((s) => bent(waterWay(s), 5.2, 18)));
  const turboWaterEnds = () => add([1, -1].map((s) => add(
    hoseEnd(waterWay(s), 5.2, 17), hoseEnd([...waterWay(s)].reverse(), 5.2, 17),
    cut(rod([WATER_X, TY, s * 46.3], [WATER_X, TY, s * 58.3], 9.4, 9.4, 28), rod([WATER_X, TY, s * 46], [WATER_X, TY, s * 59], 5.7, 5.7, 20)),
    rod([WATER_X + 8, TY, s * 52.3], [WATER_X + 10, TY, s * 52.3], 4.6, 4.6, 16),
  )));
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
  const INWARD = Object.fromEntries(SIDES.map((s) => {
    const [p, q] = scrollT(s);
    const d = minus3(q.slice(0, 3), p.slice(0, 3));
    return [s, d.map((v) => v / Math.hypot(...d))];
  }));
  const END_T = toT([0, TWHEEL.z1])[1] - 18;
  function turbineHousing() {
    const w = wall(TWHEEL, toT, 0.5);
    const low = w[w.length - 1];
    let c = add(SIDES.map((s) => bent(scrollT(s, 4), 5, 32)), spin([[0, CORE_X[1] - 0.4], [60, CORE_X[1] - 0.4], [60, CORE_X[1] - 3.4], [63, slotT[1] - 12], [low[0] + 6, low[1] - 4], [low[0] + 6, END_T + 7], [low[0] + 12.6, END_T + 4], [low[0] + 12.6, END_T], [0, END_T]], 72));
    // Gussets on both sides, the seams of the mould, bosses, the flanges where the banks come in.
    c = add(c, turn(8, 10).map((a) => fin(a, [[low[0] + 4, END_T + 8], [low[0] + 12, END_T + 14], [62, midT - 17 - 9], [62, midT - 17], [low[0] + 4, midT - 17]], 4)));
    // Bands cast round the scrolls against cracks, and the saddles that tie the two together.
    const hoops = SIDES.flatMap((s) => { const l = scrollT(s, 4).slice(4); return [3, 9, 15, 21, 27].map((i) => { const q = l[i]; const d = minus3(l[i + 1].slice(0, 3), l[i - 1].slice(0, 3)); const n = d.map((v) => v / Math.hypot(...d)); return [q.slice(0, 3), n, q[3]]; }); });
    c = add(c, hoops.map(([p, n, r]) => turned([[r - 3, -3.4], [r + 0.2, -3], [r + 1.7, -1.4], [r + 1.7, 1.4], [r + 0.2, 3], [r - 3, 3.4]], p, n, 36)));
    c = add(c, SIDES.map((s) => seam(scrollT(s, 4).slice(3), 0.4)), turn(4, 45).map((a) => rod(about(slotT[1] - 11, 52, a), about(slotT[1] - 11, 66, a), 9, 8, 24)));
    c = add(c, SIDES.map((s) => {
      const p = scrollT(s)[0].slice(0, 3);
      return add(rod(p, along(p, INWARD[s], 2.4), 30.2, 30.2, 48), rod(along(p, INWARD[s], 2.4), along(p, INWARD[s], 7), 30.2, 25.4, 48));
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
    return cut(c, SIDES.map(past).map((l) => bent(l, 5, 24)), SIDES.map(throat), spin([[0, H.x + 12], [44.3, H.x + 12], [44.3, H.x + 6], [49, H.x + 4], [49, slotT[1]], ...w, [low[0] + 1, low[1] - 8], [low[0] + 1, END_T - 1], [0, END_T - 1]].reverse()));
  }
  const paintHot = (p) => {
    const R = Math.hypot(p[1] - TY, p[2]);
    // Dark between the two scrolls and down at the shaft, where neither air nor light reaches.
    const between = Math.max(0, 1 - Math.abs(p[0] - midT) / 9) * Math.max(0, Math.min(1, (96 - R) / 26));
    return scale(p, Math.min(0.75, between));
  };
  const heatShield = () => spin([[12, H.x + 5.4], [42, H.x + 5.4], [42, H.x + 6.4], [12, H.x + 6.4]]);
  /** V-bands: compressor, turbine, tail pipe, the two banks at the turbine, charge pipe, wastegates. */
  const bands = () => {
    const shaft = (x, r, a, w) => vband([x, TY, 0], [1, 0, 0], r, [0, Math.cos(a * DEG), -Math.sin(a * DEG)], w);
    return [
      shaft(C.x - 1, 84.4, -18, 6), shaft(END_T, 53.3, -20, 6.2),
      ...SIDES.map((s) => vband(MOUTH[s].slice(0, 3), INWARD[s], 30.4, s === 'R' ? [0.35, 0, 1] : [-0.5, -1, -0.3], 5.4)),
      vband(OUT_C.slice(0, 3), [0, 1, 0], 31.6, [-0.7, 0, 0.7], 5),
      ...SIDES.map((s) => vband(gateAt(s, 34.2), GATE[s].dir, 21.4, [1, 0.2, s === 'R' ? 0.5 : -0.5], 4.6)),
    ];
  };
  const clamps = () => add(bands().map((b) => b.band));
  const clampBolts = () => add(bands().map((b) => b.bolt));

  /** Carbon duct from the roll hoop's intake to the compressor. */
  const DUCT_Y = 440;
  const intakeDuct = () => {
    const R = 48;
    const arc = (cx, cy, f0, f1) => Array.from({ length: 17 }, (_, i) => f0 + ((f1 - f0) * i) / 16).map((f) => [cx + R * Math.cos(f * DEG), cy + R * Math.sin(f * DEG), 0]);
    const x0 = C.x + 54;
    const line = [...arc(x0, TY + R, -90, 0), ...arc(x0 + 2 * R, DUCT_Y - R, 180, 90), [-60, DUCT_Y, 0], [60, DUCT_Y, 0], [186, DUCT_Y, 0]];
    // Lips where it is glued together and where the next piece slips over it.
    const lip = (x, l, h) => rod([x, DUCT_Y, 0], [x + l, DUCT_Y, 0], 43 + h, 43 + h, 56);
    return cut(add(bent(line, 43, 56), lip(-64, 26, 1), lip(176, 10, 1.3), lip(181.5, 3, 2.6)), bent([[x0 - 1, TY, 0], ...line.slice(0, -1), [187, DUCT_Y, 0]], 41.2, 56));
  };
  /** From the compressor to the lid over the cooler. */
  const chargeLine = () => {
    const o = OUT_C.slice(0, 3);
    return smooth([[...along(o, [0, 1, 0], 0.4), 26], [o[0], o[1] + 12, o[2], 26], [o[0] + 9, o[1] + 34, o[2], 26], [o[0] + 34, o[1] + 40, o[2] - 0.6, 26], [-172, INLET.y + 14, INLET.z, 26.6], [-158, INLET.y + 2, INLET.z, 27], [PL.x0 - 14.4, INLET.y, INLET.z, 27.4]], 6);
  };
  const chargePipe = () => {
    const o = OUT_C.slice(0, 3);
    const line = chargeLine();
    const inner = line.map((p) => [...p.slice(0, 3), p[3] - 1.6]);
    inner[0] = [...along(o, [0, 1, 0], -0.4), 24.4];
    inner.push([...along(line.at(-1).slice(0, 3), minus3(line.at(-1).slice(0, 3), line.at(-2).slice(0, 3)), 0.3), 25.8]);
    const flange = add(rod(along(o, [0, 1, 0], 0.4), along(o, [0, 1, 0], 2.4), 31.4, 31.4, 48), rod(along(o, [0, 1, 0], 2.4), along(o, [0, 1, 0], 6), 31.4, 27.4, 48));
    const welds = [7.5, 42, 82].map((s) => onLine(line, s)).map(({ at, dir }) => bead(at.slice(0, 3), dir, at[3], 0.8, 1.8, 48));
    // The probe of the temperature sits in a boss.
    const boss = onLine(line, 62);
    return cut(add(bent(line, 26, 40), flange, welds, rod(boss.at.slice(0, 3), along(boss.at.slice(0, 3), [0, 0.3, 0.95], 31), 8, 7, 24)), bent(inner, 5, 40));
  };
  /** Silicone sleeves where the pipes of the air meet, and their clips. */
  const sleeveAt = [[[PL.x0 - 28, INLET.y, INLET.z], INLET.r + 2.7, 26], [[C.x + 52.3, TY, 0], 43.1, 15]];
  const hoses = () => add(sleeveAt.map(([at, r, l]) => cut(add(rod(at, along(at, [1, 0, 0], l), r + 2.6, r + 2.6, 48), [0, l - 1.6].map((q) => rod(along(at, [1, 0, 0], q), along(at, [1, 0, 0], q + 1.6), r + 3.4, r + 3.4, 48))), rod(along(at, [1, 0, 0], -1), along(at, [1, 0, 0], l + 1), r, r, 48))));
  const hoseClips = () => add(sleeveAt.flatMap(([at, r, l], i) => (i ? [l / 2] : [7, l - 7]).map((q) => clip(along(at, [1, 0, 0], q), [1, 0, 0], r + 2.65, i ? [0, 0.3, -1] : [0, 0.6, 1], 3.6))));

  // -------------------------------------------------------------------------------------------------------------- exhaust
  const LEVEL = [20, 60, 100];
  const primaryLines = (side) => {
    const s = side === 'R' ? 1 : -1;
    // From the front: the first cylinder's pipe runs lowest.
    const order = [...of(side)].sort((p, q) => q.x - p.x);
    return order.map((c, i) => {
      const a = world(side, out('E', c.x, 6.4));
      const e = world(side, out('E', c.x, 22));
      const y = LEVEL[i];
      const run = i === 2 ? [] : [[c.x - 66, y, s * 259], ...(i === 0 ? [[-60, y, s * 260]] : [])];
      const turn = i === 2 ? [[c.x - 18, 95, s * 246], [c.x - 48, 99, s * 256]] : [[c.x - 20, (e[1] + y) / 2 + 8, s * 252]];
      const join = [[-196, y + [4, 2, 0][i], s * 255], [-232, 66 + i * 20, s * (247 - (i === 1 ? -4 : 4))], [-262, 104 + (i - 1) * 9, s * 231]];
      const line = smooth([a, e, ...turn, ...run, ...join], 7);
      return { line, at: [9.5, ...[[0.24, 0.42, 0.63, 0.8], [0.3, 0.56, 0.78], [0.4, 0.68]][i].map((k) => k * lengthOf(line))] };
    });
  };
  const collectorWelds = (side) => {
    const line = collector(side);
    return [26, 0.36 * lengthOf(line), 0.6 * lengthOf(line), 0.8 * lengthOf(line), lengthOf(line) - 11];
  };
  const seams = (line, at, r) => at.map((s) => onLine(line, s)).map(({ at: p, dir }) => [p.slice(0, 3), dir, p[3] ?? r]);
  const primaries = (side) => {
    const R = PIPES.primary;
    const pipes = primaryLines(side);
    const solid = add(pipes.map(({ line, at }) => bent(marked(line, at.flatMap((s) => MARKS.map((m) => s + m))), R, 26)));
    const hollow = add(pipes.map(({ line }) => {
      const l = line.map((p) => p.slice());
      l[0] = along(l[0], minus3(l[1], l[0]), -0.2);
      return bent(l, R - PIPES.wall, 14);
    }));
    const flanges = toEngine(add(of(side).map((c) => {
      const plate = Manifold.hull([...flangeScrews(c, 'E').map((p) => rod(along(p, dir3('E'), 0.4), along(p, dir3('E'), 6), 7, 7, 20)), bent([out('E', c.x, 6.4), out('E', c.x, 12)], 19.6, 32)]);
      return cut(plate, flangeScrews(c, 'E').map((p) => rod(p, along(p, dir3('E'), 8), 3, 3, 10)));
    })), side);
    const line = collector(side);
    const body = bent(marked(line, collectorWelds(side).flatMap((s) => MARKS.map((m) => s + m))), 5, 32);
    const inside = bent([along(line[0].slice(0, 3), minus3(line[1].slice(0, 3), line[0].slice(0, 3)), -0.02).concat(line[0][3] - PIPES.wall), ...line.slice(1, -1).map((p) => [...p.slice(0, 3), p[3] - PIPES.wall]), [...along(line.at(-1).slice(0, 3), minus3(line.at(-1).slice(0, 3), line.at(-2).slice(0, 3)), 0.2), line.at(-1)[3] - PIPES.wall]], 5, 28);
    // Flanges for the V-bands: at the turbine and under the wastegate.
    const m = MOUTH[side].slice(0, 3);
    const back = INWARD[side].map((v) => -v);
    const end = add(rod(along(m, back, 0.4), along(m, back, 2.8), 30.2, 30.2, 48), rod(along(m, back, 2.8), along(m, back, 7), 30.2, 25, 48));
    const gate = add(gateStub(side, 17), rod(gateAt(side, 28), gateAt(side, 31.6), 17, 21.2, 40), rod(gateAt(side, 31.6), gateAt(side, 34), 21.2, 21.2, 40));
    const skin = cut(add(solid, flanges, body, end, gate), hollow, inside, gateStub(side, 14.5, 3));
    // Beads outside only: what would stand inside the pipes is cut away again.
    const beads = [...pipes.flatMap(({ line: l, at }) => seams(l, at, R)), ...seams(line, collectorWelds(side))];
    return cut(add(skin, beads.map(([p, d, r]) => bead(p, d, r, 1.1, 2.1, 38))), hollow, inside);
  };
  const paintPrimaries = (side) => painted([...primaryLines(side).flatMap(({ line, at }) => seams(line, at, PIPES.primary)), ...seams(collector(side), collectorWelds(side))]);
  /** The pipe of a whole bank up to its inlet of the turbine. */
  const collector = (side) => {
    const s = side === 'R' ? 1 : -1;
    const m = MOUTH[side];
    const way = side === 'R' ? [[-310, 172, 206], [-352, 228, 164], [-392, 258, 108], [m[0] + 7, m[1] - 18, m[2] + 3, 24]] : [[-312, 172, 208], [-360, 222, 176], [-412, 249, 124], [m[0] - 7, m[1] - 1, 54, 24]].map((p) => [p[0], p[1], -p[2], p[3]]);
    return smooth([[-240, 92, s * 243, 30], [-262, 106, s * 232, 29], ...way.map((p) => (p[3] ? p : [...p.slice(0, 3), PIPES.collector])), [m[0], m[1] - (side === 'R' ? 0.4 : 0), m[2] - (side === 'R' ? 0 : 0.4), 23.4]], 7);
  };
  const { GATE } = P;
  const gateAt = (side, l) => along(GATE[side].at, GATE[side].dir, l);
  const gateStub = (side, r, more = 0) => rod(GATE[side].at, gateAt(side, 34 + more), r, r, 32);
  /** The way of the gas that goes round the turbine: over the hinge of the car's upper wishbone, then in to the tail pipe. */
  const gateLine = (side) => {
    const s = side === 'R' ? 1 : -1;
    const from = along(gateAt(side, 47), [-1, 0, 0], 8);
    return smooth([from, along(from, [-1, 0, 0], 26), [-448, 290, s * 156], [-524, 296, s * 78], [-541, 316, s * 40]], 6);
  };
  /** Wastegate: a poppet valve that air pressure on a piston holds shut; fins keep the heat of the valve from the piston. */
  const wastegate = (side) => {
    const { at, dir } = GATE[side];
    const t = (pts, n = 56) => turned(pts, at, dir, n);
    const p = (l) => gateAt(side, l);
    const ring = (r, n, from = 0) => {
      const u = [dir[1], -dir[0], 0].map((v) => v / Math.hypot(dir[0], dir[1]));
      const v = [dir[1] * u[2] - dir[2] * u[1], dir[2] * u[0] - dir[0] * u[2], dir[0] * u[1] - dir[1] * u[0]];
      return turn(n, from).map((a) => u.map((c, i) => r * (c * Math.cos(a) + v[i] * Math.sin(a))));
    };
    const body = add(
      t([[0, 34.4], [21.2, 34.4], [21.2, 36.8], [19.4, 40], [20.6, 42], [20.6, 55], [17, 57], [0, 57]]),
      [57.6, 60.6].map((l) => t([[0, l], [22.6, l], [22.6, l + 1.4], [0, l + 1.4]])), t([[0, 55], [16.4, 55], [16.4, 63], [0, 63]]),
      // The can of the piston: two halves crimped together under a ring of screws.
      t([[0, 63], [21, 63], [23.4, 65], [23.4, 68], [26.4, 68.4], [26.4, 73.6], [23.4, 74], [23.4, 78], [20, 82], [9, 84], [0, 84]]),
      rod(along(gateAt(side, 47), [-1, 0, 0], 4), along(gateAt(side, 47), [-1, 0, 0], 23), 16.4, 16.4, 32),
    );
    return { body: cut(body, rod(p(33), p(45), 16.7, 16.7, 32), rod(p(44), p(56), 15, 15, 32), rod(p(55), p(65), 3.1, 3.1, 16), bent([along(gateLine(side)[0], [1, 0, 0], 6), ...gateLine(side).slice(1)], 13, 24), rod(p(64), p(79), 20.5, 20.5, 40)), ring, p, dir };
  };
  const gateBody = (side) => wastegate(side).body;
  const gatePipe = (side) => {
    const line = gateLine(side);
    const own = marked(stretch(line, 15.2, -0.01), gateSeams(side).flatMap((s) => MARKS.map((m) => s - 15.2 + m)));
    const inner = line.map((q, i, l) => (i === l.length - 1 ? along(q, minus3(q, l[i - 1]), 0.2) : q));
    return cut(add(bent(own, 14.5, 28), seams(line, gateSeams(side), 14.5).map(([p, d, r]) => bead(p, d, r, 1, 2, 48))), bent(inner, 13, 24));
  };
  const gateSeams = (side) => [18, ...[0.36, 0.58, 0.8].map((k) => k * lengthOf(gateLine(side)))];
  const paintGate = (side) => painted(seams(gateLine(side), gateSeams(side), 14.5));
  /** Small fittings on the piston's can and on the compressor, and the thin hoses that carry the pressure between them. */
  const gateFitting = (side) => {
    const g = GATE[side];
    const d = [1, 0, 0].map((v, i) => v - g.dir[i] * g.dir[0]);
    const n = d.map((v) => v / Math.hypot(...d));
    return { from: along(gateAt(side, 66.4), n, 23), n };
  };
  const gateHose = (side) => {
    const { from, n } = gateFitting(side);
    const [e, u] = PORT_C[side];
    const s = side === 'R' ? 1 : -1;
    return smooth([along(from, n, 9), along(from, n, 24), ...(side === 'R' ? [[-296, 306, s * 188], [-268, 330, s * 158]] : [[-300, 304, s * 178], [-274, 324, s * 146]]), along(e, u, 26), along(e, u, 12)], 6);
  };
  const gateLines = () => add(SIDES.map((s) => bent(gateHose(s), 3.6, 14)));
  const gateEnds = () => add(SIDES.map((s) => {
    const { from, n } = gateFitting(s);
    const [e, u] = PORT_C[s];
    const b = wastegate(s);
    return add(rod(along(from, n, -0.4), along(from, n, 5), 5, 5, 6), rod(along(from, n, 5), along(from, n, 16), 2.7, 2.7, 14), rod(along(e, u, 3), along(e, u, 8), 5.4, 5.4, 6), rod(along(e, u, 8), along(e, u, 19), 2.7, 2.7, 14), hex(b.p(84), b.dir, 9, 5));
  }));
  const gateBolts = (side) => {
    const b = wastegate(side);
    return add(b.ring(24.9, 8, 22).map((v) => hex(along(b.p(73.6), v, 1), b.dir, 3.4, 2.6, true)));
  };
  const gateValve = (side) => {
    const { at, dir } = GATE[side];
    return turned([[0, 34.1], [14, 34.1], [16.4, 36.5], [16.4, 39], [6, 41], [3, 45], [3, 66], [20.2, 66], [20.2, 70], [0, 70]], at, dir, 32);
  };
  const TAIL_X = [-505, -548];
  const tailPipe = () => {
    const x0 = END_T - 0.4;
    const line = [[x0, TY, 0, 46], [-520, TY, 0, 46], [-545, TY, 0, PIPES.tail], [-585, TY - 1, 0, PIPES.tail]];
    const l = smooth(line, 9);
    const rings = marked(l, TAIL_X.flatMap((x) => MARKS.map((m) => x0 - x + m)));
    const flange = spin([[40, x0], [53, x0], [53, x0 - 2.6], [46.4, x0 - 6], [40, x0 - 6]], 64);
    return cut(add(bent(rings, 46, 56), flange, TAIL_X.map((x) => bead([x, TY, 0], [1, 0, 0], 46, 1.1, 2.2, 96)), rod([-566, TY, 0], [-566, TY + 52, 0], 8, 7.4, 24)), bent([[x0 + 1, TY, 0, 44.4], ...l.slice(1, -1).map((p) => [p[0], p[1], p[2], p[3] - 1.6]), [-586, TY - 1, 0, 44.4]], 5, 48), SIDES.map((s) => {
      const k = s === 'R' ? 1 : -1;
      return bent([[-524, 296, k * 78], [-541, 316, k * 40], [-548, 324, k * 25]], 14.7, 28);
    }));
  };
  const paintTail = painted(TAIL_X.map((x) => [[x, TY, 0], [1, 0, 0], 46]));
  /** Probe of the gas temperature in the tail pipe. */
  const tailProbe = () => add(rod([-566, TY + 52.1, 0], [-566, TY + 59, 0], 6, 6, 6), rod([-566, TY + 59, 0], [-566, TY + 66, 0], 3.4, 3.4, 16));
  const exhaustNuts = (side) => toEngine(add(of(side).flatMap((c) => flangeScrews(c, 'E').map((p) => add(rod(along(p, dir3('E'), -10), along(p, dir3('E'), 14), 2.5, 2.5, 10), hex(along(p, dir3('E'), 6), dir3('E'), 8, 5))))), side);

  return { THROTTLE, PL, CORE, INLET, GATE, DUCT_Y, MOUTH, END_T, CORE_X, MIDX, OUT_C, throttles, butterflies, throttleMotor, intakeBolts, trumpets, plenum, lid, lidBolts, cooler, coolerFins, popOff, compressorHousing, backPlate, bearingHousing, turboShaft, shaftNut, turboBearings, turbineHousing, heatShield, clamps, intakeDuct, hoses, chargePipe, primaries, collector, wastegate: gateBody, gatePipe, gateLines, gateEnds, gateBolts, gateValve, turboBolts, speedSensor, turboWater, turboWaterEnds, clampBolts, hoseClips, tailProbe, paintHot, paintPrimaries, paintGate, paintTail, tailPipe, exhaustNuts, hull, layer, cutS, yz, discYZ };
}
