/**
 * The low-voltage wiring: a box on the lid of the plenum for each bank that fires the coils and opens the injectors, braided
 * looms from it, twisted wires from the looms to every coil, injector and sensor, and the round plugs towards the car.
 * Frame: the engine's, mm; z is mirrored for the left bank where a line says `s *`.
 */
import { Manifold, add, along, bent, box, cut, hex, lengthOf, onLine, rod, smooth, stretch, toEngine } from './kit.mjs';

// (Linear, as vertex colours are.)
const WHITE = [0.72, 0.72, 0.67];
const RED = [0.5, 0.02, 0.02];
const BLUE = [0.02, 0.07, 0.42];
const GREEN = [0.02, 0.2, 0.06];
const YELLOW = [0.76, 0.42, 0.02];
const BLACK = [0.02, 0.02, 0.02];
const GREY = [0.3, 0.3, 0.3];
const unit = (v) => v.map((c) => c / Math.hypot(...v));
const cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];

export default function wiring(P, b, t, a, o) {
  const { of } = b;
  const { PL } = a;
  const BOX = { x0: 0, x1: 120, z0: 46, z1: 104, y0: PL.top + 4.8, y1: PL.top + 24, y: PL.top + 15 };
  const WAY = [30, 60, 90]; // towards the back, the coils, the front
  const EXIT = [62, 90]; // towards the car
  const PLATE = { x: 208, y: 331, z: [100, 122] };

  /** Everything of one side: sleeves, twisted wires, plugs, boots, rings of colour, labels, ties, clips. */
  function loom(side) {
    const s = side === 'R' ? 1 : -1;
    const p = (x, w, d) => P.bank(side, x, d, w);
    const e = (x, y, z) => [x, y, s * z];
    const cs = [...of(side)].sort((m, n) => n.x - m.x);
    const last = cs[2].x;
    const sleeves = {};
    const wires = {};
    const plugs = [];
    const boots = [];
    const rings = [];
    const labels = [];
    const clips = [];
    const sleeve = (id, pts, r) => (sleeves[id] = { line: smooth(pts, 6), r });
    /** Bare wires twisted round each other along a line. */
    const twisted = (id, pts, colors = [WHITE, BLUE], r = 1) => {
      const line = smooth(pts, 4);
      if (lengthOf(line) < 48) return (wires[id] = { line, colors, r });
      // A longer way in a sleeve of its own: only the last bit at the plug is bare.
      wires[id] = { line: stretch(line, 0, 19), colors, r };
      sleeves[id] = { line: stretch(line, 15, lengthOf(line)), r: 2.4 };
      tip(sleeves[id].line, 9, 2.8, 2.75);
      label(id, 14, 8);
      return wires[id];
    };
    /** A joint in shrunk rubber: thick round the loom, thin round what leaves it. */
    const joint = (id, at, l = 11) => {
      const { line, r } = sleeves[id];
      const c = at < 0 ? lengthOf(line) + at : at;
      const part = stretch(line, Math.max(0.5, c - l), Math.min(lengthOf(line) - 0.5, c + l));
      boots.push(bent(part.map((q, i) => [...q.slice(0, 3), r + (i && i < part.length - 1 ? 1.5 : 0.35)]), r, 16));
    };
    /** The first or last bit of a line in rubber, from the radius r0 to r1. */
    const tip = (line, l, r0, r1, end = false) => {
      const part = stretch(end ? [...line].reverse() : line, 0.02, l);
      boots.push(bent(part.map((q, i) => [...q.slice(0, 3), r0 + ((r1 - r0) * i) / (part.length - 1)]), r1, 14));
    };
    /** Small black plug on a sensor, from its end `at` outwards; returns where the wires come out. */
    const small = (at, d, r = 5, l = 9) => {
      const n = unit(d);
      boots.push(rod(at, along(at, n, l), r, r * 0.94, 14), rod(along(at, n, l * 0.35), along(at, n, l * 0.6), r + 0.9, r + 0.9, 14), rod(along(at, n, l), along(at, n, l + 5), r * 0.8, 2.3, 14));
      return along(at, n, l + 3.5);
    };
    /** Round metal plug with a knurled ring and a band in the colour of its place. */
    const round = (at, d, r, color, l = 20) => {
      const n = unit(d);
      const q = (x) => along(at, n, x);
      const u = unit(cross(Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], n));
      const v = cross(n, u);
      const teeth = Array.from({ length: 18 }, (_, i) => (i * Math.PI) / 9).map((k) => u.map((c, j) => (r + 1.9) * (c * Math.cos(k) + v[j] * Math.sin(k))));
      plugs.push(cut(add(rod(q(0), q(l), r, r, 28), rod(q(0.6), q(l * 0.5), r + 1.5, r + 1.5, 36)), teeth.map((k) => rod(along(q(0), k, 1), along(q(l * 0.5 + 1), k, 1), 0.8, 0.8, 6))), rod(q(l), q(l + 6), r * 0.86, r * 0.62, 24));
      rings.push({ solid: cut(rod(q(l * 0.62), q(l * 0.82), r + 0.45, r + 0.45, 28), rod(q(l * 0.6), q(l * 0.84), r - 0.4, r - 0.4, 28)), at: q(l * 0.72), r: r + 2, color });
    };
    const label = (id, at, l = 12) => {
      const { line, r } = sleeves[id];
      labels.push(bent(stretch(line, at, at + l).map((q) => q.slice(0, 3)), r + 0.55, 16));
    };
    const tie = (id, ...where) => where.forEach((at) => {
      const { line, r } = sleeves[id];
      const q = onLine(line, at);
      rings.push({ solid: rod(along(q.at.slice(0, 3), q.dir, -1.3), along(q.at.slice(0, 3), q.dir, 1.3), r + 0.6, r + 0.6, 16), at: q.at, r: r + 2.5, color: GREY });
    });

    // ------------------------------------------------------------------------------ from the box on the lid
    WAY.forEach((x, i) => round(e(x, BOX.y, BOX.z1 + 3.2), [0, 0, s], 8, [YELLOW, RED, BLUE][i], 17));
    EXIT.forEach((z, i) => round(e(BOX.x1 + 3.2, BOX.y, z), [1, 0, 0], 8.4, [GREEN, RED][i], 17));
    const over = (x) => [e(x, BOX.y, 126), e(x, BOX.y - 1, 137), e(x, BOX.y - 11, 149), e(x, BOX.y - 40, 155)];
    // The coils: across the inner cam box into the valley with the plugs.
    const xm = cs[1].x + 62;
    sleeve('coils', [...over(WAY[1]), e(WAY[1], 300, 155.5), e((WAY[1] + xm) / 2, 280, 160), p(xm, -66, 319.5), p(xm, -33, 321), p(xm, -4, 319.6), p(xm, 14, 318.6), p(xm, 24, 318.2)], 4.6);
    // Along the valley, down at the front end and back under the exhaust ports to injectors and knock sensors.
    sleeve('valley', [p(last + 40, 27, 318.6), p(cs[1].x, 27, 318.6), p(cs[0].x, 27, 318.6), p(184, 27.2, 318.4), p(194, 28, 314), p(198, 29.5, 305), p(198, 30, 296)], 5.6);
    sleeve('low', [p(198, 30, 297), p(197, 30, 262), p(196, 30, 215), p(196, 54, 172), p(178, 73, 152), p(160, 74, 151.2), p(cs[0].x, 74, 151), p(cs[1].x, 74, 151), p(last + 10, 74, 151), p(last - 30, 74, 151)], 3.9);
    // To the back: along the inner edge of the cover, to the sensors of the camshafts.
    sleeve('back', [...over(WAY[0]), e(WAY[0], 312, 155.5), e(26, 294, 155), e(8, 278, 153.5), e(-30, 272, 153), e(-100, 272, 153), e(-150, 276.4, 154.5), e(-176, 279.6, 157)], 4.2);
    // To the front: throttles and, on the right, the pressure and the temperature in the plenum and of the oil.
    sleeve('front', [...over(WAY[2]), e(WAY[2], 300, 155.5), e(100, 284, 154.5), e(130, 281, 153.5), e(163, 282, 152), e(184, 284, 145), e(198, 284, 127), e(206, 283, 109)], 3.6);
    // To the plugs of the car.
    sleeve('carA', [e(142, BOX.y, EXIT[0]), e(160, BOX.y, 78), e(182, 398, 108), e(190.5, 380, 118), e(191, 356, 115), e(191, 341, 106), e(195, 333, 101), e(202, PLATE.y, PLATE.z[0])], 4.2);
    sleeve('carB', [e(142, BOX.y, EXIT[1]), e(158, BOX.y, 104), e(175, 398, 121), e(182, 380, 129.5), e(184, 356, 130.5), e(187, 341, 126), e(193, 333, 122.5), e(202, PLATE.y, PLATE.z[1])], 4.2);
    tip(sleeves.coils.line, 9, 5.4, 4.95);
    for (const id of ['back', 'front', 'carA', 'carB']) tip(sleeves[id].line, 10, 5.4, sleeves[id].r + 0.35);
    for (const id of ['carA', 'carB']) tip(sleeves[id].line, 9, 5.2, sleeves[id].r + 0.35, true);

    // ------------------------------------------------------------------------------ the plate with the plugs of the car
    PLATE.z.forEach((z, i) => {
      round(e(PLATE.x + 28, PLATE.y, z), [-1, 0, 0], 9, [GREEN, RED][i], 22);
      plugs.push(rod(e(200, PLATE.y, z), e(PLATE.x, PLATE.y, z), 5.6, 8.6, 24), rod(e(PLATE.x + 2.4, PLATE.y, z), e(PLATE.x + 4.4, PLATE.y, z), 10.6, 10.6, 28), rod(e(PLATE.x - 2, PLATE.y, z), e(PLATE.x, PLATE.y, z), 10.2, 10.2, 6));
    });
    const [y1, z1, tq] = [222 + 128 * 0.42, 148.5 + 1.5 * 0.42, PLATE.x];
    const flat = (pts) => Manifold.hull(pts.map(([y, z, r]) => rod(e(tq, y, z), e(tq + 2.4, y, z), r, r, 24)));
    clips.push(flat([[PLATE.y, 100, 13], [PLATE.y, 122, 13]]), flat([[PLATE.y - 4, 128, 6], [y1 + 14, z1, 6]]), rod(e(tq, y1 + 3, z1), e(tq + 2.4, y1 + 3, z1), 13.5, 13.5, 32));

    // ------------------------------------------------------------------------------ coils, injectors, knock
    const from = (q) => q.slice(0, 3);
    cs.forEach((c, i) => {
      boots.push(toEngine(add(box([-4, c.x + 30.2, 313.4], [10, c.x + 38, 321.6]), box([-2, c.x + 24, 321.8], [8, c.x + 36, 323.4])), side), rod(p(c.x + 38, 3, 317.5), p(c.x + 43, 3, 317.5), 4.2, 2.6, 14));
      twisted(`coil${i}`, [p(c.x + 41.5, 3, 317.5), p(c.x + 46, 5, 318), p(c.x + 49, 12, 318.6), p(c.x + 54, 20, 318.4), p(c.x + 60, 25, 318)].map(from), [WHITE, RED, BLACK]);
      // Injector: its plug stands on the socket of the injector.
      const plug = along(t.jet(c, 43), [0.342, 0, -0.94], 17.2);
      const f = along(plug, [0.342, 0, -0.94], 9);
      boots.push(toEngine(add(rod(plug, f, 6.4, 6.2, 16), rod(along(plug, [0.342, 0, -0.94], 3), along(plug, [0.342, 0, -0.94], 5.4), 7.3, 7.3, 16)), side));
      twisted(`jet${i}`, [p(f[1], f[0] - 0.4, f[2] + 1), p(f[1], f[0] - 2, f[2] - 5), p(c.x - 8, 80, 149.5), p(c.x - 16, 75, 151)], [WHITE, GREEN]);
      const k = small(p(c.x + 19, 64.8, 118), [1, 0, 0], 4.4, 6);
      twisted(`knock${i}`, [k, p(c.x + 34, 65.6, 121), p(c.x + 36, 68, 134), p(c.x + 29, 73, 149)], [WHITE, BLUE]);
    });

    // ------------------------------------------------------------------------------ sensors at the back
    for (const k of ['I', 'E']) {
      const [y, z] = P.camPlace(side, k);
      const [cy, cz] = [y + (k === 'I' ? 22 : -8), Math.abs(z) + (k === 'I' ? 4 : 21)];
      const q = small(e(-222.1, cy, cz), [-1, 0, 0], 5.8, 8);
      twisted(`cam${k}`, k === 'I' ? [q, e(-239, 246, 179), e(-241, 258, 176), e(-230, 270, 168), e(-206, 277, 161), e(-172, 276.4, 156.6)] : [q, e(-240, 162, 246), e(-243, 185, 238), e(-243, 215, 222), e(-242, 246, 195), e(-232, 272, 172), e(-206, 281, 163), e(-172, 277, 156.6)], [WHITE, k === 'I' ? YELLOW : GREEN, BLACK]);
    }
    joint('back', -8, 8);
    // The oxygen in the gas: past the collector in a sleeve against the heat, to the back end of the lower loom.
    const lp = [-262, 106, 232];
    const ld = [-0.35, -0.85, 0.39];
    const lq = along(lp, unit(ld), 58);
    sleeve('oxygen', [e(...lq), e(...along(lp, unit(ld), 70)), e(-288, 38, 258), e(-272, 26, 246), e(-236, 26, 216), e(-190, 40, 186), e(last - 52, 50, 166), e(last - 26, 53.6, 159.2)], 2.5);
    tip(sleeves.oxygen.line, 13, 5.1, 2.9);
    // The pressure of the fuel, at the end of the rail.
    const rail = p(last - 48.2, t.RAIL[0], t.RAIL[2]);
    const rq = small(P.bank(side, last - 48.2, t.RAIL[2], t.RAIL[0]), [-1, 0, 0], 5.6, 8);
    twisted('rail', [rq, along(rq, [-1, -0.6, -s * 0.2], 7), e(last - 64, 50, 200), e(last - 48, 50, 176), e(last - 26, 53.8, 161)], [WHITE, YELLOW, BLACK]);
    void rail;
    joint('low', -7, 6.8);

    // ------------------------------------------------------------------------------ in front
    const motor = [side === 'R' ? 205.2 : 185.2, 232.5, 102];
    const mq = small(e(...motor), [1, 0, 0], 6, 8);
    twisted('throttle', [mq, e(motor[0] + 17, 235, 102.5), e(motor[0] + 20, 246, 104), e(Math.max(motor[0] + 12, 212), 266, 106), e(209, 279, 107), e(205, 283, 110)], [WHITE, RED, BLACK]);
    if (side === 'R') {
      const m1 = small([PL.x1 + 30.1, 272, 40], [1, 0, 0], 5.8, 7);
      twisted('air', [m1, [217, 272, 43], [220, 276, 54], [216, 282, 76], [210, 284, 96], [205, 283.4, 111]], [WHITE, BLUE, BLACK]);
      const m2 = small([PL.x1 + 26.1, 372, 100], [1, 0, 0], 5, 7);
      twisted('heat', [m2, [213, 371, 101], [215, 362, 104], [205, 352, 122], [192, 338, 141], [178, 322, 152], [168, 298, 155], [158, 283, 153]], [WHITE, YELLOW]);
      const m3 = small([220.1, 113, 0], [1, 0, 0], 5.8, 7);
      twisted('oil', [m3, [236, 116, 2], [237, 128, 8], [231, 150, 18], [226, 185, 34], [222, 225, 52], [220, 262, 72], [213, 281, 92], [205, 283.4, 112]], [WHITE, GREEN, BLACK]);
    } else {
      // The turbocharger: how fast it turns, how hot the air leaves it. The flywheel's teeth. The electric machine.
      const tq1 = small([-301.6, 298.8, -54.4], [0, -0.47, -0.88], 4.6, 6);
      twisted('speed', [tq1, [-300, 288, -72], [-290, 280, -84], [-262, 272, -104], [-226, 272, -132], [-196, 279, -150], [-170, 276.4, -156]], [WHITE, RED]);
      const tq2 = small([-233.8, 252.3, -31.8], [0.25, -0.9, -0.36], 4.4, 5);
      twisted('charge', [tq2, [-229, 238, -44], [-222, 240, -62], [-212, 256, -96], [-196, 273, -136], [-170, 275.6, -155]], [WHITE, YELLOW]);
      const tq3 = small([-206.5, -98.1, 0], [0, -1, 0], 4.6, 3);
      twisted('crank', [tq3, [-204, -107, -6], [-192, -103, -22], [-168, -95.6, -60], [-140, -88, -96], [-128, -60, -122], [-128, -20, -132], [-128, 20, -146], [last - 26, 53, -159]], [WHITE, BLUE, BLACK]);
      const tq4 = small([69.5, 54.1, -173.6], [0, 1, 0], 4.8, 4);
      twisted('machine', [tq4, [73, 65, -172], [80, 63, -166], [88, 55, -160]], [WHITE, RED, BLUE]);
      plugs.push(rod([69.5, 40, -173.6], [69.5, 54, -173.6], 6, 6, 20), rod([69.5, 40, -173.6], [69.5, 46.4, -173.6], 8, 8, 6));
    }
    joint('front', -8, 7.6);
    if (side === 'L') {
      // The heat of the gas behind the turbine: high over the hot side, then down behind the plenum.
      const g = small([-561, 394.1, 0], [0, 1, 0], 4.2, 6);
      sleeve('gas', [along(g, [0, 1, 0], -2), [-560, 412, -6], [-550, 421, -30], [-515, 420, -70], [-460, 408, -112], [-400, 388, -132], [-330, 362, -134], [-250, 334, -138], [-205, 306, -146], [-182, 285, -153], [-168, 279, -155.4]], 2.5);
      tip(sleeves.gas.line, 12, 4, 2.9);
      label('gas', 40, 9);
      label('gas', 300, 9);
    }

    // ------------------------------------------------------------------------------ joints, labels, ties, clips
    for (const c of cs) joint('valley', Math.max(9, c.x + 60 < 190 ? c.x + 60 - (last + 40) : 0) || 9, 8);
    joint('valley', xm - (last + 40), 9);
    joint('valley', -4, 9);
    for (const c of cs) for (const x of [c.x - 16, c.x + 29]) {
      const line = sleeves.low.line;
      const at = line.reduce((n, q, i) => (q[1] < 70 && Math.abs(q[0] - x) < Math.abs(line[n][0] - x) ? i : n), line.length - 2);
      joint('low', lengthOf(line.slice(0, at + 1)), 5.4);
    }
    label('coils', 34);
    label('back', 34);
    label('front', 34);
    label('carA', 24, 10);
    label('carB', 24, 10);
    label('valley', cs[1].x + 14 - (last + 40));
    label('valley', cs[0].x + 8 - (last + 40));
    label('back', 200);
    label('low', 190);
    label('oxygen', 60, 9);
    tie('valley', cs[1].x - 8 - (last + 40), cs[1].x + 34 - (last + 40), cs[0].x - 12 - (last + 40));
    tie('back', 145, 175, 240, 262);
    tie('front', 135, 170);
    tie('low', 40, 75, 170, 215, 265);
    tie('coils', 142, 168);
    // Clips that hold the loom in the valley and at the edge of the cover.
    for (const x of [cs[1].x + 48, cs[2].x + 84]) {
      const q = p(x, 27, 318.6);
      clips.push(cut(add(rod(along(q, [1, 0, 0], -4), along(q, [1, 0, 0], 4), 7, 7, 24), toEngine(box([23, x - 4, 307], [31, x + 4, 314]), side)), rod(along(q, [1, 0, 0], -5), along(q, [1, 0, 0], 5), 5.65, 5.65, 24)));
    }
    return { sleeves, wires, plugs, boots, rings, labels, clips };
  }
  const made = {};
  const one = (side) => (made[side] ??= loom(side));

  /** The single wires of a twist: their lines. */
  const strands = ({ line, colors, r }) => {
    const n = colors.length;
    const R = r / Math.sin(Math.PI / n) + 0.03;
    const T = line.map((_, i) => unit(line[Math.min(i + 1, line.length - 1)].map((v, c) => v - line[Math.max(i - 1, 0)][c])));
    let u = unit(cross(Math.abs(T[0][1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], T[0]));
    let along0 = 0;
    const out = colors.map((color) => ({ color, r, line: [] }));
    line.forEach((q, i) => {
      const k = u[0] * T[i][0] + u[1] * T[i][1] + u[2] * T[i][2];
      u = unit(u.map((v, c) => v - k * T[i][c]));
      const w = cross(T[i], u);
      if (i) along0 += Math.hypot(...q.map((v, c) => v - line[i - 1][c]));
      out.forEach((o, j) => {
        const g = (2 * Math.PI * j) / n + (along0 / 26) * 2 * Math.PI;
        o.line.push(q.map((v, c) => v + R * (Math.cos(g) * u[c] + Math.sin(g) * w[c])));
      });
    });
    return out;
  };
  const all = {};
  const singles = (side) => (all[side] ??= Object.values(one(side).wires).flatMap(strands));

  const sleeves = (side) => add(Object.values(one(side).sleeves).map(({ line, r }) => bent(line, r, r < 3 ? 10 : 14)));
  const boots = (side) => add(one(side).boots);
  const plugs = (side) => add(one(side).plugs);
  const labels = (side) => add(one(side).labels);
  const clips = (side) => add(one(side).clips);
  const wires = (side) => add(singles(side).map(({ line, r }) => bent(line, r, 5)), one(side).rings.map((q) => q.solid));
  /** Colour of a place on the wires and the rings: that of the nearest one. */
  const paint = (side) => {
    let bits = null;
    return (q) => {
      bits ??= singles(side).map(({ line, color }) => ({ line, color, lo: [0, 1, 2].map((c) => Math.min(...line.map((v) => v[c])) - 2), hi: [0, 1, 2].map((c) => Math.max(...line.map((v) => v[c])) + 2) }));
      for (const g of one(side).rings) if (Math.hypot(...q.map((v, c) => v - g.at[c])) < g.r) return g.color;
      let best = 1e9;
      let color = WHITE;
      for (const w of bits) {
        if (w.lo.some((v, c) => q[c] < v) || w.hi.some((v, c) => q[c] > v)) continue;
        for (let i = 0; i + 1 < w.line.length; i++) {
          const [m, n] = [w.line[i], w.line[i + 1]];
          const d = n.map((v, c) => v - m[c]);
          const k = Math.max(0, Math.min(1, d.reduce((h, v, c) => h + v * (q[c] - m[c]), 0) / (d.reduce((h, v) => h + v * v, 0) || 1)));
          const l = Math.hypot(...q.map((v, c) => v - m[c] - k * d[c]));
          if (l < best) [best, color] = [l, w.color];
        }
      }
      return color;
    };
  };

  /** The boxes with the drivers of coils and injectors: ribbed aluminium on rubber feet. */
  const drivers = () => add([1, -1].map((s) => {
    const z = (v) => (s > 0 ? v : -v);
    const bx = (x0, x1, y0, y1, z0, z1) => box([x0, y0, Math.min(z(z0), z(z1))], [x1, y1, Math.max(z(z0), z(z1))]);
    const { x0, x1, z0, z1, y0, y1, y } = BOX;
    const corners = [[x0 + 4, z0 + 4], [x1 - 4, z0 + 4], [x0 + 4, z1 - 4], [x1 - 4, z1 - 4]];
    const body = Manifold.hull(corners.map(([x, q]) => add(rod([x, y0, z(q)], [x, y1 - 5.4, z(q)], 4, 4, 20), rod([x, y1 - 5.4, z(q)], [x, y1 - 4, z(q)], 4, 2.8, 20))));
    const fins = Array.from({ length: 11 }, (_, i) => z0 + 7.2 + i * 4.36).map((q) => bx(x0 + 16, x1 - 16, y1 - 5, y1, q - 0.8, q + 0.8));
    const split = cut(bx(x0 - 1, x1 + 1, y0 + 5.4, y0 + 6.2, z0 - 1, z1 + 1), bx(x0 + 0.7, x1 - 0.7, y0 + 5, y0 + 7, z0 + 0.7, z1 - 0.7));
    const seats = [...WAY.map((x) => [[x, y, z(z1 - 2)], [0, 0, s]]), ...EXIT.map((q) => [[x1 - 2, y, z(q)], [1, 0, 0]])].map(([at, d]) => add(rod(at, along(at, d, 5), 9.2, 9.2, 28), rod(at, along(at, d, 2.9), 11, 11, 6)));
    const ears = EARS.map(([x, q]) => (Manifold.hull([rod([x, y0, z(q)], [x, y0 + 4, z(q)], 5, 5, 20), rod([x < 0 ? x + 9 : x - 9, y0, z(q)], [x < 0 ? x + 9 : x - 9, y0 + 4, z(q)], 5, 5, 20)])));
    return add(cut(body, split), fins, seats, ears);
  }));
  const EARS = [[BOX.x0 - 5, BOX.z0 + 6], [BOX.x0 - 5, BOX.z1 - 6], [BOX.x1 + 5, (EXIT[0] + EXIT[1]) / 2]];
  const driverFeet = () => add([1, -1].flatMap((s) => EARS.map(([x, q]) => rod([x, PL.top - 0.4, s * q], [x, BOX.y0 - 0.05, s * q], 5.6, 4.6, 20))));
  const driverBolts = () => add([1, -1].flatMap((s) => [...EARS.map(([x, q]) => hex([x, BOX.y0 + 4.05, s * q], [0, 1, 0], 6, 4)), ...[[8, 8], [112, 8], [8, 50], [112, 50]].map(([x, q]) => hex([BOX.x0 + x, BOX.y1 - 3.95, s * (BOX.z0 + q)], [0, 1, 0], 4.6, 2.4, true))]));
  /** Combs that hold the three looms on the side of the plenum. */
  const combs = () => add([1, -1].map((s) => cut(add(box([18, 303, s > 0 ? 131.6 : -161], [102, 309, s > 0 ? 161 : -131.6]), [40, 80].map((x) => rod([x, 306, s * 131.6], [x, 306, s * 134], 7, 7, 20))), Object.values(one(s > 0 ? 'R' : 'L').sleeves).map(({ line, r }) => bent(line, r + 0.05, 16)))));

  const SIDES = ['R', 'L'];
  /** The lines with their radius, for a check of the room round them. */
  const lines = () => SIDES.flatMap((s) => [...Object.entries(one(s).sleeves).map(([id, q]) => ({ id: `${id}${s}`, line: q.line, r: q.r })), ...Object.entries(one(s).wires).map(([id, q]) => ({ id: `${id}${s}`, line: q.line, r: q.r / Math.sin(Math.PI / q.colors.length) + q.r }))]);
  return { sleeves, boots, plugs, labels, clips, wires, paint, drivers, driverFeet, driverBolts, combs, lines };
}
