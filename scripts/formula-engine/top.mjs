/** The top end: heads with their ports and water jackets, valves, followers, camshafts, covers, the timing gears and their cases. */
import { Manifold, add, along, bent, box, cut, disc, discYZ, hex, hull, hullYZ, layer, mirrored, poly, profile, rect, ridge, ridgeOn, rod, round, slab, smooth, soft, toEngine, turned, yz } from './kit.mjs';
import { add2, cutS } from './bottom.mjs';
import { chamber } from './pieces.mjs';

export default function top(P, b) {
  const { X, of, studs, waterHoles } = b;
  const { DECK, FRONT, TIMING, VALVE, CENTRE } = P;
  /** Plane between head and cam cover, through the camshafts. */
  const JOINT = (P.camAt('I')[0] + P.camAt('E')[0]) / 2;
  const FLOOR = 239;
  const SIDES = ['R', 'L'];
  const KINDS = ['I', 'E'];
  /** A place on a valve's stem line in the bank's frame [w, x, d]. */
  const on = (c, k, s, l) => {
    const [d, w] = P.onValve(k, l);
    return [w, c.x + s * VALVE[k].x, d];
  };
  const { PLUG_W } = P;
  /** Where the ports leave the head: [d, w] and the direction [d, w]. */
  const EXIT = { I: { at: [218, -68], dir: [Math.cos((55 * Math.PI) / 180), -Math.sin((55 * Math.PI) / 180)] }, E: { at: [217, 74], dir: [0.5, Math.sqrt(0.75)] } };
  const out = (k, x, l, spread = 0) => [EXIT[k].at[1] + EXIT[k].dir[1] * l, x + spread, EXIT[k].at[0] + EXIT[k].dir[0] * l];
  /** Fuel injector [P: in the middle plane of the cylinder, outboard, 70° to its axis]: its tip [w, d] and direction. */
  const INJECT = { tip: [37, 171.4], dir: [Math.sin((70 * Math.PI) / 180), Math.cos((70 * Math.PI) / 180)] };
  const jet = (c, l) => [INJECT.tip[0] + INJECT.dir[0] * l, c.x, INJECT.tip[1] + INJECT.dir[1] * l];
  const THROAT = { I: 14.3, E: 11.9 };

  /** The way of the air or the gas through the head, `grow` mm wider all round. */
  function port(c, k, grow = 0) {
    const r = THROAT[k] + grow;
    const narrow = k === 'I' ? 13 : 11;
    return add([1, -1].map((s) => {
      const e = k === 'I' ? 9 : 7.5;
      const pts = smooth([[...on(c, k, s, 2), r], [...on(c, k, s, 14), r], [...on(c, k, s, 24), narrow + 0.5 + grow], [...out(k, c.x, -16, s * (e + 1.5)), narrow + grow], [...out(k, c.x, 9, s * e), narrow + 0.6 + grow]], 5);
      return bent(pts, r, 28);
    }), Manifold.hull([[1, -1].map((s) => bent([out(k, c.x, -9, s * 7), out(k, c.x, 9, s * 7)], narrow - 0.5 + grow, 24))].flat()));
  }
  const PISTON_L = 66; // the air spring's piston on the stem, from the valve's face
  const SPRING_R = 12.4;

  /** Room milled into the head for the flanges and pipes on its ports, and round the injectors. */
  const milled = (c) => {
    const row = (k, l0, l1, r) => Manifold.hull([1, -1].map((s) => bent([out(k, c.x, l0, s * 25.5), out(k, c.x, l1, s * 25.5)], r, 20)));
    const slot = (k, l0, l1, r, half) => Manifold.hull([1, -1].map((s) => bent([out(k, c.x, l0, s * half), out(k, c.x, l1, s * half)], r, 32)));
    return [Manifold.hull([row('E', 6, 14, 7.6), slot('E', 6, 14, 20.4, 0.5)]), row('E', 6, 40, 7.4), slot('E', 6, 45, 20.4, 9), row('I', 4, 16, 6.4), slot('I', 4, 12, 17, 9), bent([[...out('I', c.x, 9), 23.5], [...out('I', c.x, 26), 26], [...out('I', c.x, 50), 26]], 21, 40), rod(jet(c, 32), jet(c, 70), 10, 10, 28)];
  };

  function head(side) {
    const cs = of(side);
    const [x0, x1] = [X.rear, X.front];
    let h = profile([[DECK + 0.5, -57], [DECK + 0.5, 58], [186, 62], [204, 74], [232, 78], [244, 84], [JOINT, 84], [JOINT, -72], [240, -72], [226, -64], [204, -64], [190, -57]], x0, x1);
    // Pads for the exhaust and intake flanges, the bosses of the injectors, ribs between the cylinders.
    const pad = (c, k, l0, l1, r) => Manifold.hull([1, -1].map((s) => bent([out(k, c.x, l0, s * 9), out(k, c.x, l1, s * 9)], r, 28)));
    h = add(h, cs.map((c) => [pad(c, 'E', -24, 6, 19), pad(c, 'I', -24, 4, 19), rod(jet(c, 10), jet(c, 30), 11, 11, 28)]), [-1, 0, 1, 2].map((i) => box([-60, cs.map((c) => c.x).sort((p, q) => p - q)[1] - 53 + i * 101 - 53, DECK + 0.5], [76, cs.map((c) => c.x).sort((p, q) => p - q)[1] - 53 + i * 101 - 48, 236])).filter((s) => s.boundingBox().min[1] > x0 && s.boundingBox().max[1] < x1));
    // A rib along either side under the cover, pads with plugs of the oil drillings between the ports.
    h = add(h, [[84, 1], [-72, -1]].map(([w, s]) => Manifold.hull([box([Math.min(w - s, w), x0, 252], [Math.max(w - s, w), x1, 260]), box([Math.min(w, w + s * 2.4), x0, 255], [Math.max(w, w + s * 2.4), x1, 257.4])])), [1, 2].map((i) => cs.map((c) => c.x).sort((p, q) => p - q)[i] - 50.5).map((x) => rod([70, x + 12, 240], [85.5, x + 12, 240], 8, 7, 24)));
    // The tray of the valve gear, with a bridge over each cylinder that carries the camshafts.
    const tray = layer(rect(-66, 78, x0 + 6, x1 - 6, 4), FLOOR, JOINT + 1);
    const bridges = cs.map((c) => box([-68, c.x - 7, FLOOR - 1], [80, c.x + 7, JOINT]));
    const sleeves = cs.flatMap((c) => KINDS.flatMap((k) => [1, -1].map((s) => rod(on(c, k, s, 44), on(c, k, s, 71), SPRING_R + 2.4, SPRING_R + 2.4, 32))));
    h = add(cut(h, tray), bridges, cs.map((c) => layer(disc(14.5, PLUG_W, c.x, 40), 200, JOINT)), sleeves);
    // Shafts of the followers rest in the bridges and the end walls.
    const shafts = KINDS.map((k) => rod([P.pivotAt(k)[1], x0 - 1, P.pivotAt(k)[0]], [P.pivotAt(k)[1], x1 - 5, P.pivotAt(k)[0]], P.FOLLOWER.shaft + 0.03, P.FOLLOWER.shaft + 0.03, 32));
    const cams = KINDS.map((k) => rod([P.camAt(k)[1], x0 - 1, P.camAt(k)[0]], [P.camAt(k)[1], x1 - 5, P.camAt(k)[0]], 12.05, 12.05, 48));
    // Water round the chambers, the ports and the plugs.
    const water = cut(
      layer(rect(-46, 52, x0 + 8, x1 - 8, 6), DECK + 9, 214),
      cs.flatMap((c) => [port(c, 'I', 4), port(c, 'E', 4), chamber(P, 6.5).translate([0, c.x, 0]), layer(disc(15, PLUG_W, c.x, 40), 170, 220), rod(jet(c, -8), jet(c, 40), 11, 11, 28), KINDS.flatMap((k) => [1, -1].flatMap((s) => [rod(on(c, k, s, 16), on(c, k, s, 50), 8, 8, 24), rod(on(c, k, s, 40), on(c, k, s, 72), SPRING_R + 5, SPRING_R + 5, 24)]))]),
      studs(side).map(([w, x]) => layer(disc(9, w, x, 24), 170, 220)),
    );
    return toEngine(
      cut(
        h,
        cs.flatMap(milled),
        layer(rect(-200, 200, x0 - 20, x1 + 20), 100, DECK + 0.51),
        water,
        waterHoles(side).map(([w, x]) => rod([w, x, DECK], [w * 0.92, x, DECK + 12], 2.6, 2.6, 12)),
        // The way out of the water, at the front on the side of the V.
        rod([-30, x1 - 12, 200], [-30, x1 + 1, 200], 8, 8, 24),
        cs.flatMap((c) => [
          chamber(P).translate([0, c.x, 0]),
          port(c, 'I'),
          port(c, 'E'),
          // The plug: a thread into the chamber, its seat, the well of the coil.
          layer(disc(5.1, PLUG_W, c.x, 24), 170, 200),
          layer(disc(8.8, PLUG_W, c.x, 24), 188, 210),
          layer(disc(11.6, PLUG_W, c.x, 32), 208, JOINT + 2),
          rod(jet(c, -4), jet(c, 12), 3.1, 3.1, 20),
          rod(jet(c, 11.5), jet(c, 60), 7.1, 7.1, 28),
          KINDS.flatMap((k) => [1, -1].flatMap((s) => [
            rod(on(c, k, s, -8), on(c, k, s, 6.05), VALVE[k].r + 1.55, VALVE[k].r + 1.55, 40),
            rod(on(c, k, s, 10), on(c, k, s, 52), 4.55, 4.55, 20),
            rod(on(c, k, s, 48), on(c, k, s, 80), SPRING_R + 0.02, SPRING_R + 0.02, 40),
          ])),
        ]),
        shafts,
        cams,
        studs(side).map(([w, x]) => layer(disc(4.8, w, x, 16), DECK, 260)),
        // Room for the followers' rings.
        cs.flatMap((c) => KINDS.flatMap((k) => [1, -1].map((s) => rod([P.pivotAt(k)[1], c.x + s * VALVE[k].x - 6.4, P.pivotAt(k)[0]], [P.pivotAt(k)[1], c.x + s * VALVE[k].x + 6.4, P.pivotAt(k)[0]], 9.1, 9.1, 32)))),
        // Threads for the flanges.
        cs.flatMap((c) => KINDS.flatMap((k) => flangeScrews(c, k).map((p) => rod(along(p, dir3(k), -12), along(p, dir3(k), 1), 2.6, 2.6, 10)))),
      ),
      side,
    );
  }
  const dir3 = (k) => [EXIT[k].dir[1], 0, EXIT[k].dir[0]];
  /** Screws of the flanges on the ports, on the flange's face. */
  const flangeScrews = (c, k) => {
    const l = k === 'E' ? 6 : 4;
    const up = [EXIT[k].dir[0], 0, -EXIT[k].dir[1]].map((v) => v * (k === 'E' ? 1 : -1));
    return [[25.5, 0], [-25.5, 0]].map(([dx, dy]) => [0, 1, 2].map((i) => out(k, c.x + dx, l)[i] + up[i] * dy));
  };

  // ------------------------------------------------------------------------------------------ valves and what is on them
  /** Seats and guides pressed into a head. */
  const seats = (side) =>
    toEngine(
      add(of(side).flatMap((c) => KINDS.flatMap((k) => [1, -1].map((s) => {
        const { r } = VALVE[k];
        const t = THROAT[k];
        // The valve's cone lies on the ring's: 45°, 1.5 mm wide.
        return turned([[t, 0.95 + r - t], [r + 0.05, 0.95], [r + 0.4, 0.2], [r + 1.5, 0.2], [r + 1.5, 6], [t, 6]], on(c, k, s, 0), minus3(on(c, k, s, 1), on(c, k, s, 0)), 36);
      })))),
      side,
    );
  const guides = (side) => toEngine(add(of(side).flatMap((c) => KINDS.flatMap((k) => [1, -1].map((s) => cut(rod(on(c, k, s, 20), on(c, k, s, 47.9), 4.5, 4.5, 20), rod(on(c, k, s, 19), on(c, k, s, 49), P.STEM_R + 0.04, P.STEM_R + 0.04, 20)))))), side);
  /** The two valves of a kind in one cylinder with the pistons of their air springs, as they stand shut, for the cylinder at x = 0. */
  function valves(k) {
    const { r } = VALVE[k];
    const L = P.VALVE_L;
    const seat = THROAT[k];
    const profile2 = [[0, 0], [r - 0.3, 0], [r, 0.4], [r, 0.9], [seat, 0.9 + (r - seat)], [seat * 0.62, 5.2], [seat * 0.36, 9], [P.STEM_R, 15], [P.STEM_R, L - 7], [P.STEM_R - 0.6, L - 6.4], [P.STEM_R - 0.6, L - 5], [P.STEM_R, L - 4.4], [P.STEM_R, L - 0.4], [P.STEM_R - 0.4, L], [0, L]];
    return toEngine(add([1, -1].map((s) => turned(profile2, on({ x: 0 }, k, s, 0), minus3(on({ x: 0 }, k, s, 1), on({ x: 0 }, k, s, 0)), 40))), 'R');
  }
  /** Pistons of the air springs with their seals, held on the stems by cotters. */
  function springPistons(k) {
    const L = P.VALVE_L;
    const p = [[P.STEM_R + 0.02, PISTON_L - 1], [6, PISTON_L - 1], [7, PISTON_L + 1.4], [SPRING_R - 0.05, PISTON_L + 1.4], [SPRING_R - 0.05, PISTON_L + 2.4], [SPRING_R - 1.4, PISTON_L + 2.4], [SPRING_R - 1.4, PISTON_L + 4], [SPRING_R - 0.05, PISTON_L + 4], [SPRING_R - 0.05, PISTON_L + 5], [7, PISTON_L + 5.4], [6.2, L - 3.4], [P.STEM_R + 0.02, L - 3.4]];
    return toEngine(add([1, -1].map((s) => turned(p, on({ x: 0 }, k, s, 0), minus3(on({ x: 0 }, k, s, 1), on({ x: 0 }, k, s, 0)), 40))), 'R');
  }
  /** Two finger followers, shut, for the cylinder at x = 0: a ring round the shaft, the arm, the pads under the cam and over the stem. */
  function followers(k) {
    const [p, q] = [P.pivotAt(k), P.padWhen(k, 0)];
    // (Between shaft and pads the arm keeps below the line that joins them: the closing side of the lobe comes down there.)
    const up = [P.camAt(k)[0] - q[0], P.camAt(k)[1] - q[1]].map((v) => v / (P.CAM_BASE + P.FOLLOWER.pad));
    const low = (t, h) => mixP(p, q, t).map((v, i) => v - up[i] * h);
    const [a, b2, c2] = [low(0.46, 1.9), low(0.7, 2.9), low(0.9, 1.5)];
    const s2 = add2([hull([[p[0], p[1], 8.6], [...a, 4.6]], 32), hull([[...a, 4.6], [...b2, 4.9]], 32), hull([[...b2, 4.9], [...c2, 3.6]], 32), hull([[q[0], q[1], P.FOLLOWER.pad - 0.03]], 48)]);
    const bore = disc(P.FOLLOWER.shaft + 0.04, ...p, 32);
    const light = hull([[...a, 2.2], [...b2, 2.2]], 16);
    const wide = profileOf2(s2.subtract(bore), -5.6, 5.6);
    const f = cut(wide, profileOf2(light, -9, 9));
    return toEngine(add([1, -1].map((s) => f.translate([0, s * VALVE[k].x, 0]))), 'R');
  }
  const mid = (a, c) => mixP(a, c, 0.5);
  const mixP = (a, c, t) => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t];
  const followerShafts = (side) => toEngine(add(KINDS.map((k) => cut(rod([P.pivotAt(k)[1], X.rear + 1, P.pivotAt(k)[0]], [P.pivotAt(k)[1], X.front - 6, P.pivotAt(k)[0]], P.FOLLOWER.shaft, P.FOLLOWER.shaft, 32), rod([P.pivotAt(k)[1], X.rear, P.pivotAt(k)[0]], [P.pivotAt(k)[1], X.front - 12, P.pivotAt(k)[0]], 2.6, 2.6, 16)))), side);

  /** A camshaft with its lobes as they stand with the crank at 0, its gear apart (`gear`). */
  function camshaft(side, k) {
    const at = P.camAt(k);
    const outline = P.camOutline(side, k);
    const lobes = of(side).flatMap((c) => {
      const t = P.camTurn(c, k, 0);
      const pts = outline.map(([d, w]) => [d * Math.cos(t) - w * Math.sin(t), d * Math.sin(t) + w * Math.cos(t)]);
      return [1, -1].map((s) => profileOf2(poly(pts).translate(at), c.x + s * VALVE[k].x - 6, c.x + s * VALVE[k].x + 6));
    });
    const line = (r, a, e, n = 48) => rod([at[1], a, at[0]], [at[1], e, at[0]], r, r, n);
    const cs = of(side);
    let s = add(line(10, X.rear - 24, X.front - 12), lobes, cs.map((c) => line(12, c.x - 7.2, c.x + 7.2)), line(12, X.rear - 1, X.rear + 11));
    if (k === 'I') s = add(s, pumpLobe(at));
    return toEngine(cut(s, line(6, X.rear - 40, X.front - 18, 32), cs.map((c) => rod([at[1], c.x, at[0]], [at[1] + 14, c.x, at[0]], 1.4, 1.4, 10))), side);
  }
  const PUMP_X = 168;
  /** Three rounded corners that push the fuel pump's plunger three times a turn. */
  const pumpLobe = (at) => profileOf2(hull([0, 1, 2].map((i) => [at[0] + 6.2 * Math.cos((i * 2 * Math.PI) / 3), at[1] + 6.2 * Math.sin((i * 2 * Math.PI) / 3), 10.6]), 40), PUMP_X - 6, PUMP_X + 6);
  const profileOf2 = (section, x0, x1) => section.extrude(x1 - x0).transform([0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, x0, 0, 1]);

  /** Caps over the camshafts: one bridge for both on each cylinder, one at the back. */
  const camCaps = (side) => {
    const bridge = (x0, x1) => cut(profile([[JOINT + 0.05, -62], [JOINT + 11, -56], [JOINT + 19, -44], [JOINT + 19, -27], [JOINT + 9.5, -21.5], [JOINT + 7, -20], [JOINT + 7, 19], [JOINT + 19, 30], [JOINT + 19, 54], [JOINT + 11, 66], [JOINT + 0.05, 72]], x0, x1), KINDS.map((k) => rod([P.camAt(k)[1], x0 - 1, P.camAt(k)[0]], [P.camAt(k)[1], x1 + 1, P.camAt(k)[0]], 12.05, 12.05, 48)));
    return toEngine(cut(add(of(side).map((c) => bridge(c.x - 7, c.x + 7)), bridge(X.rear + 5.2, X.rear + 11)), of(side).map((c) => layer(disc(16.4, PLUG_W, c.x, 40), 250, 320))), side);
  };
  const capBolts = (side) => toEngine(add(of(side).flatMap((c) => [[-52.5, JOINT + 13], [-18.6, JOINT + 7], [24.4, JOINT + 7], [62.5, JOINT + 11.5]].map(([w, d]) => hex([w, c.x, d], [0, 0, 1], 7, 6)))), side);

  // ----------------------------------------------------------------------------------------------------------- cam cover
  const ROOFLINE = [[JOINT, 86], [292, 85], [304, 72], [311, 56], [311, 30], [300, 17], [299, -9], [310, -18], [312, -44], [304, -61], [292, -72], [JOINT, -74]];
  function camCover(side) {
    const cs = of(side);
    const sharp = poly(ROOFLINE);
    const shell = sharp.offset(-6, 'Round', 2, 40).offset(10, 'Round', 2, 40).offset(-4, 'Round', 2, 40).add(rect(JOINT, JOINT + 12, -74, 86));
    let c = cut(profileOf2(shell, X.rear, X.front), profileOf2(sharp.offset(-3.4, 'Round', 2, 16).add(rect(JOINT - 5, JOINT + 4, -70.6, 82.6)), X.rear + 4, X.front - 4));
    // The flange with its screws, the wells of the coils, ribs over the camshafts, the seat of the fuel pump.
    c = add(c, layer(cutS(rect(-77, 89, X.rear, X.front, 5), rect(-70, 82, X.rear + 5, X.front - 5, 5)), JOINT, JOINT + 6), cs.map((k) => layer(cutS(disc(16, PLUG_W, k.x, 40), disc(12.4, PLUG_W, k.x, 40)), JOINT + 1, 305)), cs.map((k) => Manifold.hull([layer(disc(6.6, PLUG_W, k.x - 21, 20), 296, 305.9), layer(disc(9, PLUG_W, k.x - 20, 20), 290, 291)])), coverScrews(cs).map(([w, x]) => layer(disc(6.4, w, x, 20), JOINT, JOINT + 8)));
    c = add(c, cs.flatMap((k) => [-47, 47].map((dx) => cut(profileOf2(shell.offset(2.5, 'Round', 2, 24), Math.min(X.front - 5, Math.max(X.rear + 2, k.x + dx)) - 2, Math.min(X.front - 5, Math.max(X.rear + 2, k.x + dx)) + 2), layer(rect(-120, 120, -400, 400), 0, JOINT + 8), profileOf2(shell.offset(-1, 'Round', 2, 16), -400, 400)))));
    c = c.add(cut(Manifold.hull([layer(disc(17.6, P.camAt('I')[1], PUMP_X, 40), 312, 318), layer(disc(21, P.camAt('I')[1], PUMP_X, 40), JOINT + 24, 306)]), rod([P.camAt('I')[1], X.rear, P.camAt('I')[0]], [P.camAt('I')[1], X.front, P.camAt('I')[0]], 26.4, 26.4, 48)));
    // Along each cam box: a rib on the crown and ribs down the flanks to every screw; from well to well along the valley.
    const [xa, xb] = [X.rear + 6, X.front - 6];
    const wells = [xa - 30, ...cs.map((k) => k.x).sort((p, q) => p - q), xb + 30];
    c = add(c, wells.slice(1).map((x, i) => [wells[i] + 26, x - 26]).filter(([p, q]) => q - p > 12).flatMap(([p, q]) => [ridgeOn([-2, Math.max(xa, p)], [-2, Math.min(xb, q)], 298, 303.4, 4)]));
    c = add(c, coverScrews(cs).map(([w, x]) => cut(profileOf2(shell.offset(3.2, 'Round', 2, 24).intersect(w > 0 ? rect(JOINT, 340, 58, 120) : rect(JOINT, 340, -120, -48)), x - 2.2, x + 2.2), layer(rect(-120, 120, -400, 400), 0, JOINT + 5), profileOf2(sharp.offset(-1.5, 'Round', 2, 16), -400, 400), layer(disc(6.4, w, x, 20), JOINT, 340))));
    // Cast pads for the part's number, one on each cam box.
    c = add(c, [[43, 311, 11], [-31, 311.6, 9]].map(([w, d, h]) => layer(rect(w - h, w + h, cs[1].x - 26, cs[1].x + 26, 3), d - 3, d + 1.1)));
    return toEngine(
      cut(
        c,
        cs.map((k) => layer(disc(12.4, PLUG_W, k.x, 40), JOINT - 1, 330)),
        layer(disc(11, P.camAt('I')[1], PUMP_X, 32), JOINT + 20, 330),
        KINDS.map((k) => rod([P.camAt(k)[1], X.rear - 1, P.camAt(k)[0]], [P.camAt(k)[1], X.rear + 8, P.camAt(k)[0]], 12.3, 12.3, 40)),
        coverScrews(cs).map(([w, x]) => layer(disc(2.8, w, x, 10), JOINT - 1, JOINT + 12)),
        // The breather at the back.
        rod([16, X.rear + 26, 290], [16, X.rear + 26, 320], 6, 6, 20),
      ),
      side,
    );
  }
  const coverScrews = (cs) => {
    const xs = [X.rear + 9, ...cs.flatMap((c) => [c.x - 25, c.x + 25]), X.front - 9].filter((x, i, all) => all.every((y, j) => j >= i || Math.abs(x - y) > 20));
    return xs.flatMap((x) => [[-79, x], [91, x]]);
  };
  const coverBolts = (side) => toEngine(add(coverScrews(of(side)).map(([w, x]) => hex([w, x, JOINT + 8], [0, 0, 1], 8, 5.5)), breather()), side);
  const breather = () => cut(rod([16, X.rear + 26, 296], [16, X.rear + 26, 318], 7.6, 7.6, 24), rod([16, X.rear + 26, 295], [16, X.rear + 26, 319], 5.6, 5.6, 24));

  // ----------------------------------------------------------------------------------------------- gears, seen from the front
  const { gearOutline } = P.involute;
  /** Phase (rad, against the clock from the viewer's right) of a gear that meshes with another one. */
  const mesh = (a, z1, phase1, bC, z2) => {
    const d = Math.atan2(bC[0] - a[0], -(bC[1] - a[1]));
    return d + Math.PI - (Math.PI - (d - phase1) * z1) / z2;
  };
  /** A gear at [y, z] between two x; holes lighten its web. */
  function gear(m, z, at, [x0, x1], phase, bore, { web = 0, holes = 0 } = {}) {
    const pts = gearOutline({ m, z, phase, backlash: 0.16, flankSegments: 3, tipSegments: 1, rootSegments: 1 });
    const r = (m * z) / 2;
    let g = slab(poly(pts).subtract(disc(bore, 0, 0, 40)).translate([-at[1], at[0]]), x0, x1);
    if (web) {
      const ring = cutS(disc(r - 3.2 * m, -at[1], at[0], 64), disc(bore + 5, -at[1], at[0], 40));
      g = cut(g, slab(ring, x0 - 1, x0 + web), slab(ring, x1 - web, x1 + 1));
    }
    if (holes) {
      const mid = (r - 3.2 * m + bore + 5) / 2;
      const rh = Math.min((r - 3.2 * m - bore - 5) / 2 - 1.5, (mid * Math.PI) / holes - 2.5);
      g = cut(g, Array.from({ length: holes }, (_, i) => [at[0] + mid * Math.sin((i * 2 * Math.PI) / holes), at[1] - mid * Math.cos((i * 2 * Math.PI) / holes)]).map(([y, z2]) => rod([x0 - 1, y, z2], [x1 + 1, y, z2], rh, rh, 32)));
    }
    return g;
  }
  const T = TIMING;
  const O = [0, 0];
  const phases = (() => {
    const crank = 0;
    const centre = mesh(O, T.crank, crank, CENTRE, T.centre);
    const f = { crank, centre, small: centre };
    for (const s of SIDES) {
      const i = P.idlerPlace(s);
      f[`idler${s}`] = mesh(CENTRE, T.small, f.small, i, T.idler);
      f[`camI${s}`] = mesh(i, T.idler, f[`idler${s}`], P.camPlace(s, 'I'), T.cam);
      f[`camE${s}`] = mesh(P.camPlace(s, 'I'), T.cam, f[`camI${s}`], P.camPlace(s, 'E'), T.cam);
    }
    f.machineIdler = mesh(O, FRONT.machine.crank, 0, P.MACHINE_IDLER, FRONT.machine.idler);
    f.machine = mesh(P.MACHINE_IDLER, FRONT.machine.idler, f.machineIdler, P.MACHINE, FRONT.machine.pinion);
    f.pumpIdler = mesh(O, FRONT.pumps.crank, 0, P.PUMP_IDLER, FRONT.pumps.idler);
    f.pumps = mesh(P.PUMP_IDLER, FRONT.pumps.idler, f.pumpIdler, P.PUMPS, FRONT.pumps.gear);
    return f;
  })();
  const crankGears = () => add(gear(T.m, T.crank, O, T.a, phases.crank, P.MAIN.r + 0.02), gear(FRONT.m, FRONT.machine.crank, O, FRONT.machine.x, 0, 20.02, { web: 4, holes: 8 }), gear(FRONT.m, FRONT.pumps.crank, O, FRONT.pumps.x, 0, 20.02));
  const nut = () => cut(add(slab(disc(26, 0, 0, 6), 224, 233), round([[14, 222.5], [27, 222.5], [27, 224.5], [14, 224.5]])), rod([220, 0, 0], [240, 0, 0], 14, 14, 32));
  const centreGear = () => add(gear(T.m, T.centre, CENTRE, T.a, phases.centre, 13, { web: 3.5, holes: 6 }), gear(T.m, T.small, CENTRE, T.b, phases.small, 13), cut(rod([-177, ...CENTRE], [-171, ...CENTRE], 20, 20, 32), rod([-180, ...CENTRE], [-170, ...CENTRE], 13, 13, 32)));
  const idler = (s) => gear(T.m, T.idler, P.idlerPlace(s), T.b, phases[`idler${s}`], 13, { web: 4, holes: 7 });
  const camGear = (s, k) => cut(gear(T.m, T.cam, P.camPlace(s, k), T.b, phases[`cam${k}${s}`], 10.02, { web: 3, holes: 5 }), rod([T.b[0] - 1, ...P.camPlace(s, k)], [T.b[0] + 4, ...P.camPlace(s, k)], 12, 12, 32));
  const machineIdler = () => gear(FRONT.m, FRONT.machine.idler, P.MACHINE_IDLER, FRONT.machine.x, phases.machineIdler, 13, { web: 3.5, holes: 5 });
  const pinion = () => gear(FRONT.m, FRONT.machine.pinion, P.MACHINE, FRONT.machine.x, phases.machine, 7.5);
  const pumpIdler = () => gear(FRONT.m, FRONT.pumps.idler, P.PUMP_IDLER, FRONT.pumps.x, phases.pumpIdler, 13, { web: 2.5, holes: 5 });
  const pumpGear = () => gear(FRONT.m, FRONT.pumps.gear, P.PUMPS, FRONT.pumps.x, phases.pumps, 9, { web: 2.5, holes: 6 });
  /** Needle bearings and pins of the gears that turn on a fixed axle; screws of the cam gears. */
  const axle = ([y, z], x0, x1) => add(cut(rod([x0, y, z], [x1, y, z], 9, 9, 32), rod([x0 - 1, y, z], [x1 + 1, y, z], 4, 4, 20)));
  const needles = ([y, z], x0, x1) => add(Array.from({ length: 16 }, (_, i) => [y + 11 * Math.cos((i * Math.PI) / 8), z + 11 * Math.sin((i * Math.PI) / 8)]).map(([a, c]) => rod([x0 + 1, a, c], [x1 - 1, a, c], 1.95, 1.95, 10)));
  const rearAxles = () => add(axle(CENTRE, -194, -152), SIDES.map((s) => axle(P.idlerPlace(s), -194, -152)));
  const rearNeedles = () => add(needles(CENTRE, T.b[0], T.a[1]), SIDES.map((s) => needles(P.idlerPlace(s), ...T.b)));
  const frontAxles = () => add(axle(P.MACHINE_IDLER, 188, 226), axle(P.PUMP_IDLER, 209.4, 226));
  const frontNeedles = () => add(needles(P.MACHINE_IDLER, ...FRONT.machine.x), needles(P.PUMP_IDLER, ...FRONT.pumps.x));
  const camGearBolts = (side) => add(KINDS.map((k) => {
    const [y, z] = P.camPlace(side, k);
    return add(hex([T.b[0] + 3.9, y, z], [-1, 0, 0], 14, 5), rod([T.b[0] + 4, y, z], [T.b[1] - 20 + 14, y, z], 5.9, 5.9, 16));
  }));

  // ------------------------------------------------------------------------------------------------- cases of the gears
  const rearList = () => {
    const [i, cI, cE] = [P.idlerPlace('R'), P.camPlace('R', 'I'), P.camPlace('R', 'E')];
    const right = [[[...i, 77], [...cI, 43.5]], [[...cI, 43.5], [...cE, 43.5]], [[...CENTRE, 65], [0, 0, 51]], [[...CENTRE, 65], [...i, 60]]];
    const flip = (l) => l.map(([y, z, r]) => [y, -z, r]);
    return [...right, ...right.slice(0, 2).map(flip), flip(right[3])];
  };
  const rearRooms = () => add2(rearList().map((c) => hullYZ(c, 56)));
  /** Skin of a case over its rooms, 4 mm thick, the outer edge rounded like a casting. */
  const skinOf = (list, x0, x1) => soft(list.map((c) => (g) => hullYZ(c.map(([y, z, r]) => [y, z, r + 4 + g]), 56)), slab, x0, x1, 7);
  const REAR = [-196, -152];
  const rearScrews = () => {
    const [i, cI, cE] = [P.idlerPlace('R'), P.camPlace('R', 'I'), P.camPlace('R', 'E')];
    const at = ([y, z], r, a) => [y + r * Math.sin((a * Math.PI) / 180), z + r * Math.cos((a * Math.PI) / 180)];
    const right = [at(cE, 50.5, 80), at(cE, 50.5, 20), at(cE, 50.5, -40), at(cE, 50.5, -100), at(cI, 50.5, 100), at(cI, 50.5, 160), at(i, 84, -45), at(CENTRE, 72, -35), at(O, 58, -50)];
    return [...right, ...right.map(([y, z]) => [y, -z])];
  };
  /** Both cases open towards the block: a thin plate that carries the axles stands behind the gears, the case over them. */
  const [REAR_JOINT, FRONT_JOINT] = [-155, 192];
  const before = (solid, x) => solid.trimByPlane([1, 0, 0], x);
  const behind = (solid, x) => solid.trimByPlane([-1, 0, 0], -x);
  const rearPlate = () => before(rearWhole(), REAR_JOINT);
  const rearCase = () => behind(rearWhole(), REAR_JOINT);
  const frontPlate = () => behind(frontWhole([]), FRONT_JOINT);
  const frontCase = (lugs) => before(frontWhole(lugs), FRONT_JOINT);
  function rearWhole() {
    const room = rearRooms();
    const skin = room.offset(4, 'Round', 2, 24);
    let c = cut(skinOf(rearList(), REAR[1], REAR[0]), slab(room, REAR[0] + 4, REAR[1] - 3));
    c = add(c, rearScrews().map(([y, z]) => rod([REAR[0] + 6, y, z], [REAR[1], y, z], 6.2, 6.2, 20)), slab(skin.offset(3, 'Round', 2, 24).subtract(room), REAR[1] - 5, REAR[1]));
    c = cut(c, slab(room.offset(-0.01), REAR[0] + 4, REAR[1] - 3));
    // Bosses of the axles, the seal round the crank, webs between them on the outside.
    c = add(c, [CENTRE, P.idlerPlace('R'), P.idlerPlace('L')].map(([y, z]) => add(rod([REAR[0] - 3.9, y, z], [REAR[0] + 5, y, z], 12.5, 15, 40), rod([REAR[1] - 3, y, z], [REAR[1], y, z], 15, 15, 32))), round([[47.5, REAR[0] - 2], [53, REAR[0] - 2], [53, REAR[0] + 4], [47.5, REAR[0] + 4]]));
    c = add(c, SIDES.flatMap((s) => [[CENTRE, P.idlerPlace(s)], [P.idlerPlace(s), P.camPlace(s, 'I')], [P.idlerPlace(s), P.camPlace(s, 'E')], [P.camPlace(s, 'I'), P.camPlace(s, 'E')]].map(([a, d]) => ridge(a, d, REAR[0], REAR[0] - 3.6, 5))));
    // More ribs from every axle to the screws round the edge, covers over the ends of the camshafts.
    const mid = (a, d, t) => a.map((v, i) => v + (d[i] - v) * t);
    c = add(c, SIDES.flatMap((s) => {
      const [i, cI, cE] = [P.idlerPlace(s), P.camPlace(s, 'I'), P.camPlace(s, 'E')];
      const edge = (o, r, a) => [o[0] + r * Math.sin((a * Math.PI) / 180), o[1] + (s === 'R' ? 1 : -1) * r * Math.cos((a * Math.PI) / 180)];
      return [
        ...[-45, -12, 100].map((a) => [mid(i, edge(i, 74, a), 0.22), edge(i, 74, a)]),
        ...[100, 160, 45].map((a) => [edge(cI, 24, a), edge(cI, 40, a)]),
        ...[80, 20, -40, -100].map((a) => [edge(cE, 24, a), edge(cE, 40, a)]),
      ].map(([a, d]) => ridge(a, d, REAR[0], REAR[0] - 3, 3.6));
    }));
    c = add(c, SIDES.flatMap((s) => KINDS.map((k) => { const [y, z] = P.camPlace(s, k); return turned([[0, 0], [25, 0], [25, 3], [22, 4.6], [19, 4.6], [17, 3.4], [0, 3.4]], [REAR[0] + 0.5, y, z], [-1, 0, 0], 48); })), ridge([CENTRE[0] - 15, 0], [56, 0], REAR[0], REAR[0] - 3, 4.4));
    return cut(
      c,
      rod([REAR[0] - 5, 0, 0], [REAR[1] + 1, 0, 0], 23, 23, 48),
      rod([REAR[0] - 5, 0, 0], [REAR[0] + 5, 0, 0], 47.5, 47.5, 72),
      rearScrews().map(([y, z]) => rod([REAR[0] - 5, y, z], [REAR[0] + 6, y, z], 6.5, 6.5, 20)),
      [CENTRE, P.idlerPlace('R'), P.idlerPlace('L')].map(([y, z]) => rod([REAR[0] + 2, y, z], [REAR[1] + 1, y, z], 9, 9, 24)),
      SIDES.flatMap((s) => KINDS.map((k) => rod([REAR[1] - 5, ...P.camPlace(s, k)], [REAR[1] + 1, ...P.camPlace(s, k)], 12.4, 12.4, 32))),
      rearScrews().map(([y, z]) => rod([REAR[0], y, z], [REAR[1] + 1, y, z], 3.1, 3.1, 12)),
    );
  }
  const rearCaseBolts = () => add(rearScrews().map(([y, z]) => hex([REAR[0] + 6, y, z], [-1, 0, 0], 9, 6.5)), [CENTRE, P.idlerPlace('R'), P.idlerPlace('L')].map(([y, z]) => hex([REAR[0] - 3.9, y, z], [-1, 0, 0], 13, 5)), SIDES.flatMap((s) => KINDS.flatMap((k) => { const [y, z] = P.camPlace(s, k); return [45, 135, 225, 315].map((a) => [y + 20.5 * Math.sin((a * Math.PI) / 180), z + 20.5 * Math.cos((a * Math.PI) / 180)]).map(([q, w]) => hex([REAR[0] - 4.1, q, w], [-1, 0, 0], 4.4, 2.6, true)); })));

  const FC = [188, 228];
  const frontList = () => {
    const [mi, m, pi, p] = [P.MACHINE_IDLER, P.MACHINE, P.PUMP_IDLER, P.PUMPS];
    return [[[0, 0, 77]], [[...mi, 50], [...m, 21]], [[0, 0, 60], [...mi, 50]], [[...pi, 45], [...p, 55]], [[0, 0, 45], [...pi, 45]]];
  };
  const frontRooms = () => add2(frontList().map((c) => hullYZ(c, 64)));
  const frontScrews = () => {
    const [mi, m, p] = [P.MACHINE_IDLER, P.MACHINE, P.PUMPS];
    const at = ([y, z], r, a) => [y + r * Math.sin((a * Math.PI) / 180), z + r * Math.cos((a * Math.PI) / 180)];
    return [at(O, 82, 60), at(O, 82, 100), at(O, 82, 130), at(mi, 57.5, 110), at(m, 28.5, 120), at(m, 28.5, 180), at(m, 28.5, -120), at(mi, 57.5, -100), at(O, 82, -135), at(O, 82, -90), at(O, 82, -50), at(p, 62, -100), at(p, 62, -45), at(p, 62, 5), at(p, 62, 55), at(p, 62, 100)];
  };
  function frontWhole(lugs) {
    const room = frontRooms();
    const skin = room.offset(4, 'Round', 2, 24);
    let c = cut(skinOf(frontList(), ...FC), slab(room, FC[0] + 4, FC[1] - 4), cut(slab(skin, FC[1] - 0.001, FC[1]), slab(skin, FC[0], FC[1] + 1)));
    c = add(c, frontScrews().map(([y, z]) => rod([FC[0], y, z], [FC[1] - 6, y, z], 6.2, 6.2, 20)));
    c = add(c, lugs);
    c = cut(c, slab(room.offset(-0.01), FC[0] + 4, FC[1] - 4));
    c = add(c, [P.MACHINE_IDLER, P.PUMP_IDLER].map(([y, z]) => rod([FC[1] - 4, y, z], [FC[1] + 4, y, z], 15, 12.5, 40)), rod([FC[0], ...P.MACHINE_IDLER], [FC[0] + 5, ...P.MACHINE_IDLER], 13, 13, 32), rod([FC[1] - 5, ...P.PUMPS], [FC[1] + 4, ...P.PUMPS], 17, 14.5, 40), rod([FC[1] - 1, ...P.MACHINE], [FC[1] + 4, ...P.MACHINE], 15, 13, 40), round([[29, FC[1] - 4], [36, FC[1] - 4], [36, FC[1] + 7], [30, FC[1] + 11], [0, FC[1] + 11], [0, FC[1] + 8], [29, FC[1] + 8]]));
    c = add(c, [[O, P.MACHINE_IDLER], [P.MACHINE_IDLER, P.MACHINE], [O, P.PUMPS]].map(([a, d]) => ridge(a, d, FC[1], FC[1] + 3.8, 5)), Array.from({ length: 12 }, (_, i) => (i * Math.PI) / 6).map((a) => ridge([35 * Math.sin(a), 35 * Math.cos(a)], [73 * Math.sin(a), 73 * Math.cos(a)], FC[1], FC[1] + 3.2, 3.8)));
    // Round every axle: ribs to the edge; a ring that ties the ribs of the crank together.
    const rays = ([y, z], r0, r1, n, from) => Array.from({ length: n }, (_, i) => (from + (i * 360) / n) * (Math.PI / 180)).map((a) => ridge([y + r0 * Math.sin(a), z + r0 * Math.cos(a)], [y + r1 * Math.sin(a), z + r1 * Math.cos(a)], FC[1], FC[1] + 3, 3.4));
    c = add(c, rays(P.MACHINE_IDLER, 14, 45, 6, 30), rays(P.PUMPS, 16, 50, 8, 22), round([[54, FC[1] - 1], [57.4, FC[1] - 1], [56.6, FC[1] + 2.6], [54.8, FC[1] + 2.6]], 0, 0, 72), rod([FC[1] - 1, 0, 0], [FC[1] + 3, 0, 0], 39, 37, 56));
    return cut(
      c,
      rod([FC[0] - 1, 0, 0], [FC[0] + 6, 0, 0], 23, 23, 48),
      rod([FC[1] - 6, 0, 0], [FC[1] + 8, 0, 0], 28.9, 28.9, 48),
      rod([FC[0] - 1, ...P.MACHINE_IDLER], [FC[1] - 1, ...P.MACHINE_IDLER], 9, 9, 24),
      rod([210, ...P.PUMP_IDLER], [FC[1] - 1, ...P.PUMP_IDLER], 9, 9, 24),
      frontScrews().map(([y, z]) => rod([FC[1] - 6, y, z], [FC[1] + 5, y, z], 6.5, 6.5, 20)),
      rod([FC[0] - 1, ...P.MACHINE], [FC[1] - 1, ...P.MACHINE], 11, 11, 32),
      rod([FC[0] - 1, ...P.PUMPS], [FC[1] + 1, ...P.PUMPS], 13, 13, 32),
      frontScrews().map(([y, z]) => rod([FC[0] - 1, y, z], [FC[1], y, z], 3.1, 3.1, 12)),
    );
  }
  const frontCaseBolts = () => add(frontScrews().map(([y, z]) => hex([FC[1] - 6, y, z], [1, 0, 0], 9, 6.5)), [P.MACHINE_IDLER, P.PUMP_IDLER, P.PUMPS].map(([y, z]) => hex([FC[1] + 4, y, z], [1, 0, 0], 13, 5)));

  // --------------------------------------------------------------------------------------------- plugs, coils, injectors
  const plugMetal = (side) => toEngine(add(of(side).map((c) => add(turned([[2.2, 175], [5, 176.6], [5, 188.2], [7.8, 188.2], [7.8, 197], [4, 197], [4, 178], [2.2, 177]], [PLUG_W, c.x, 0], [0, 0, 1], 32), turned([[0, 172.6], [3, 172.9], [4.1, 175], [4.1, 178], [0, 178]], [PLUG_W, c.x, 0], [0, 0, 1], 24), layer(disc(8.6, PLUG_W, c.x, 6), 197, 204)))), side);
  const plugCeramic = (side) => toEngine(add(of(side).map((c) => turned([[0, 178.2], [3.8, 178.2], [3.8, 204], [5.2, 204.2], [5.2, 214], [4.4, 220], [4, 226], [0, 226]], [PLUG_W, c.x, 0], [0, 0, 1], 24))), side);
  const coilBolts = (side) => toEngine(add(of(side).map((c) => hex([PLUG_W, c.x - 21, 310.4], [0, 0, 1], 7, 4.6))), side);
  /** Coil on its plug: the stem, the head with ribs, an ear for the screw, the socket for the wires with its latch. */
  const coilExtra = (c) => add(cut(Manifold.hull([layer(disc(12, PLUG_W, c.x - 4, 32), 306, 310.4), layer(disc(6.4, PLUG_W, c.x - 21, 24), 306, 310.4)]), layer(disc(2.6, PLUG_W, c.x - 21, 16), 305, 311)), [315, 319, 323].map((d) => layer(disc(17.4 - (d - 311) * 0.12, PLUG_W, c.x, 36), d, d + 1.4)), layer(rect(PLUG_W - 5.6, PLUG_W + 5.6, c.x + 28, c.x + 30.1, 1), 311.4, 323.6), layer(rect(PLUG_W - 2, PLUG_W + 2, c.x + 16, c.x + 28, 0.6), 322.8, 325));
  const coils = (side) => toEngine(add(of(side).map((c) => add(coilExtra(c), cut(turned([[0, 219], [8.4, 219], [9.4, 222], [9.4, 298], [11.8, 299], [11.8, 306], [17.5, 306], [17.5, 311], [15.5, 326], [0, 326]], [PLUG_W, c.x, 0], [0, 0, 1], 32), layer(disc(5.4, PLUG_W, c.x, 24), 210, 227)), box([PLUG_W - 7, c.x + 8, 312], [PLUG_W + 7, c.x + 30, 323])))), side);
  const injectors = (side) => toEngine(add(of(side).map((c) => add(turned([[0, 0], [2.4, 0], [3, 0.8], [3, 11.6], [6.9, 12.6], [6.9, 33], [9.6, 33], [9.6, 52], [6, 54], [6, 66], [0, 66]], jet(c, 0), minus3(jet(c, 1), jet(c, 0)), 28), rod(jet(c, 43), along(jet(c, 43), [0.342, 0, -0.94], 17), 5.6, 5.6, 16)))), side);
  /** The rail of a bank: fuel at 350 bar for three injectors. */
  const RAIL = jet({ x: 0 }, 74);
  const rail = (side) => {
    const xs = of(side).map((c) => c.x).sort((p, q) => p - q);
    const at = (x) => [RAIL[0], x, RAIL[2]];
    return toEngine(cut(add(rod(at(xs[0] - 24), at(xs[2] + 34), 8.5, 8.5, 28), xs.map((x) => rod(jet({ x }, 60), jet({ x }, 74), 9.4, 9.4, 24)), xs.map((x) => rod(jet({ x: x + 14 }, 74), along(jet({ x: x + 14 }, 74), [-0.5, 0, 0.87], 14), 5.5, 5.5, 16))), rod(at(xs[0] - 19), at(xs[2] + 35), 4, 4, 20), xs.map((x) => rod(jet({ x }, 58), jet({ x }, 74), 6.05, 6.05, 24))), side);
  };
  /** High-pressure pump over the front end of the intake camshaft [P: only a camshaft may drive it]. */
  const pumpAt = (d) => [P.camAt('I')[1], PUMP_X, d];
  const fuelPump = (side) => toEngine(add(cut(turned([[0, 319], [17, 319], [17, 325], [13.5, 326], [13.5, 346], [18, 347], [19, 349], [19, 371], [17, 374], [0, 374]], pumpAt(0), [0, 0, 1], 40), turned([[0, 318], [4, 318], [4, 362], [0, 362]], pumpAt(0), [0, 0, 1], 24)), rod(along(pumpAt(360), [0.3, 0.95, 0], 14), along(pumpAt(360), [0.3, 0.95, 0], 30), 5.5, 5.5, 20), rod(along(pumpAt(360), [-0.6, 0.8, 0], 14), along(pumpAt(360), [-0.6, 0.8, 0], 30), 6.5, 6.5, 20)), side);
  /** Its plunger with a roller on the cam's corners, as it stands at the crank angle 0. */
  const plunger = (side) => toEngine(add(rod(pumpAt(P.camAt('I')[0] + 29), pumpAt(356), 3.9, 3.9, 24), cut(rod(pumpAt(P.camAt('I')[0] + 18.4), pumpAt(P.camAt('I')[0] + 34), 10.6, 10.6, 32), box([P.camAt('I')[1] - 11, PUMP_X - 5, P.camAt('I')[0] + 14], [P.camAt('I')[1] + 11, PUMP_X + 5, P.camAt('I')[0] + 31])), rod([P.camAt('I')[1], PUMP_X - 4.7, P.camAt('I')[0] + 23.4], [P.camAt('I')[1], PUMP_X + 4.7, P.camAt('I')[0] + 23.4], 6.6, 6.6, 28)), side);
  /** Steel pipe from the pump to the rail. */
  const fuelPipe = (side) => {
    const from = along(pumpAt(360), [0.3, 0.95, 0], 29);
    const x = Math.max(...of(side).map((c) => c.x)) + 33;
    const line = [from, along(from, [0.3, 0.95, 0], 9), [30, 207, 352], [84, 204, 322], [104, 203, 270], [112, 200, 215], [RAIL[0], x + 14, RAIL[2]], [RAIL[0], x, RAIL[2]]];
    return toEngine(add(bent(smooth(line, 7), 3.4, 12), rod(along(from, [0.3, 0.95, 0], -2), along(from, [0.3, 0.95, 0], 8), 6.6, 6.6, 6), rod([RAIL[0], x, RAIL[2]], [RAIL[0], x + 9, RAIL[2]], 6.6, 6.6, 6)), side);
  };

  return { JOINT, EXIT, INJECT, REAR, FC, PUMP_X, RAIL, PLUG_W, out, jet, phases, flangeScrews, dir3, head, seats, guides, valves, springPistons, followers, followerShafts, camshaft, camCaps, capBolts, camCover, coverBolts, crankGears, nut, centreGear, idler, camGear, machineIdler, pinion, pumpIdler, pumpGear, rearAxles, rearNeedles, frontAxles, frontNeedles, camGearBolts, rearPlate, rearCase, rearCaseBolts, frontPlate, frontCase, frontCaseBolts, plugMetal, plugCeramic, coils, coilBolts, injectors, rail, fuelPump, plunger, fuelPipe, mirrored, yz };
}
const minus3 = (a, b) => a.map((v, i) => v - b[i]);
