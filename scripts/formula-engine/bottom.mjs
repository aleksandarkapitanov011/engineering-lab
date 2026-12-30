/** The bottom end: cylinder block, sump, liners, bearings, crankshaft, con rods, pistons, their screws. */
import { Manifold, add, along, axes, box, cut, disc, discYZ, hex, hull, hullYZ, layer, poly, profile, profileOf, rect, rod, round, slab, toEngine, tubeOf, turned, yz } from './kit.mjs';

export default function bottom(P) {
  const { BORE, COMP, COUNTER_R, CRANKPIN, CRANK_R, CYLINDERS, DECK, LINER, MAIN, MAIN_X, PIN_AT, PIN_R, PISTON_R, ROD, SQUISH, THROW_X, clock } = P;
  const CASE_R = 79;
  const X = { rear: -152, front: 188 };
  const of = (side) => CYLINDERS.filter((c) => c.side === side);
  /** Head studs of a bank: four round each cylinder, shared by neighbours. */
  const studs = (side) => {
    const xs = of(side).map((c) => c.x).sort((a, b) => a - b);
    return [xs[0] - 50.5, xs[0] + 50.5, xs[1] + 50.5, xs[2] + 50.5].map((x) => Math.min(X.front - 9.5, Math.max(X.rear + 9.5, x))).flatMap((x) => [-42, 42].map((w) => [w, x]));
  };
  /** Water passes from the block to the head through these, six round each bore: [w, x]. */
  const waterHoles = (side) => of(side).flatMap((c) => [-28, 0, 28].flatMap((a) => [1, -1].map((s) => [s * 48.6 * Math.cos((a * Math.PI) / 180), c.x + 48.6 * Math.sin((a * Math.PI) / 180)])));

  /** One bank of the block in its own frame, bores and water jacket cut. */
  const PLUG = { w: 0, d: 126 };
  function cylinders(side) {
    const cs = of(side);
    const outline = add2([hull([[-44, X.rear + 12, 12], [44, X.rear + 12, 12], [-44, X.front - 12, 12], [44, X.front - 12, 12]]), ...cs.map((c) => disc(56, 0, c.x, 72).intersect(rect(-60, 60, X.rear, X.front)))]);
    let b = layer(outline, 78, DECK);
    // Ribs down the sides at the studs, a lip under the head.
    b = b.add(layer(outline.offset(2.5, 'Round', 2, 24).intersect(rect(-80, 80, X.rear, X.front)), DECK - 9, DECK));
    b = add(b, studs(side).map(([w, x]) => layer(disc(7.5, Math.sign(w) * 51.5, x, 24).intersect(rect(-62, 62, X.rear, X.front)), 88, DECK)));
    // Ribs along the sides as well; a panel set back in the front face, with ribs across it and the seat of a core plug.
    b = add(b, [101, 122].map((d) => Manifold.hull([layer(outline.offset(0.6, 'Round', 2, 24).intersect(rect(-80, 80, X.rear, X.front)), d - 2.6, d + 2.6), layer(outline.offset(2.6, 'Round', 2, 24).intersect(rect(-80, 80, X.rear, X.front)), d - 1, d + 1)]).intersect(layer(outline.offset(2.6, 'Round', 2, 24).intersect(rect(-80, 80, X.rear, X.front)), d - 3, d + 3))));
    const panel = cutS(rect(94, 158, -41, 41, 8), add2([disc(17, PLUG.d, PLUG.w, 40), ...[[0, 90], [45, 135], [135, 45], [90, 0]].map(([a]) => rect(-90, 90, -2, 2).rotate(a).translate([PLUG.d, PLUG.w]))]));
    b = cut(b, profileOf(panel, X.front - 2, X.front + 1), rod([PLUG.w, X.front - 3, PLUG.d], [PLUG.w, X.front + 1, PLUG.d], 13, 13, 40));
    const jacket = add2(cs.map((c) => cutS(disc(51, 0, c.x, 64), disc(46, 0, c.x, 64)))).subtract(rect(-60, 60, X.rear - 1, X.rear + 5)).subtract(rect(-60, 60, X.front - 5, X.front + 1));
    // Flats for the knock sensors on the outside of each cylinder, the way in for the water at the front.
    b = add(b, cs.map((c) => rod([53, c.x, 118], [61, c.x, 118], 9)), rod([50, cs[0].x + 30, 100], [66, cs[0].x + 30, 100], 13));
    b = cut(
      b,
      cs.map((c) => layer(disc(LINER.r, 0, c.x, 72), 60, DECK + 1)),
      layer(jacket, 98, 158),
      waterHoles(side).map(([w, x]) => rod([w, x, 150], [w, x, DECK + 1], 2.6, 2.6, 12)),
      studs(side).map(([w, x]) => rod([w, x, 96], [w, x, DECK + 1], 4.6, 4.6, 16)),
      rod([44, cs[0].x + 30, 100], [67, cs[0].x + 30, 100], 9),
      cs.map((c) => rod([57, c.x, 118], [62, c.x, 118], 3, 3, 12)),
    );
    return toEngine(b, side);
  }

  const CROSS = [68, -45];
  const half = [[0, 98], [15, 98], [24, 103], [103.2, 24]];
  const roomFor = (side) => add(of(side).map((c) => toEngine(layer(disc(LINER.r, 0, c.x, 72), 30, DECK), side)));
  const bulkheads = (up) => MAIN_X.map((x, i) => {
    const [a, b] = [i === 3 ? X.rear : x - 10.2, i === 0 ? X.front : x + 10.2];
    const s = discYZ(CASE_R + 2, 0, 0, 72).intersect(rect(-100, 100, up ? 0 : -100, up ? 100 : 0));
    return slab(s, a, b);
  });
  const bearings = () => add(rod([X.rear - 1, 0, 0], [X.front + 1, 0, 0], 24.9, 24.9, 64));

  function block() {
    const shell = cut(slab(yz([...half, ...half.map(([y, z]) => [y, -z]).reverse()]), X.rear, X.front), slab(discYZ(CASE_R, 0, 0, 72), X.rear - 1, X.front + 1));
    let b = add(shell, cut(add(bulkheads(true)), roomFor('R'), roomFor('L')), cylinders('R'), cylinders('L'));
    b = cut(b, roomFor('R'), roomFor('L'));
    // The rooms of the bores end over the crankcase: give the bulkheads back what a bore's room took from them.
    b = add(b, cut(add(bulkheads(true)), slab(cutS(discYZ(140, 0, 0, 72), discYZ(74, 0, 0, 72)), -300, 300)));
    // Main oil gallery along the bottom of the V, drilled down to every main bearing.
    b = b.add(rod([X.rear, 113, 0], [X.front, 113, 0], 14, 14, 32));
    b = add(b, [X.rear + 20, 0, X.front - 20].map((x) => box([x - 4, 100, -24], [x + 4, 112, 24])));
    // Water crosses from bank to bank over the gallery; pressure oil comes in at the rear main bearing, on the right.
    b = add(b, CROSS.map((x) => rod([x, 141, -64], [x, 141, 64], 12, 12, 28)), rod([MAIN_X[3], 9, 90], [MAIN_X[3], 9, 108], 11, 11, 24).trimByPlane([0, 1, 0], 0));
    return cut(
      b,
      bearings(),
      rod([X.rear - 1, 113, 0], [X.front + 1, 113, 0], 7.5, 7.5, 24),
      CROSS.map((x) => rod([x, 141, -70], [x, 141, 70], 8.5, 8.5, 24)),
      rod([MAIN_X[3], 9, 109], [MAIN_X[3], 9, 20], 4, 4, 16),
      MAIN_X.map((x) => rod([x, 113, 0], [x, 20, 0], 2.2, 2.2, 12)),
      MAIN_X.flatMap((x) => [-1, 1].map((s) => rod([x, -1, s * 37], [x, 48, s * 37], 5, 5, 16))),
    );
  }

  function sump() {
    const o = [[0, 98], [-12, 98], [-58, 82], [-88, 56]];
    let b = cut(slab(yz([...o, ...o.map(([y, z]) => [y, -z]).reverse()]), X.rear, X.front), slab(discYZ(CASE_R, 0, 0, 72), X.rear - 1, X.front + 1));
    b = add(b, bulkheads(false));
    // Ribs across the bottom, the flange round the joint.
    b = add(b, THROW_X.map((x) => box([x - 2, -92, -52], [x + 2, -80, 52])), [1, -1].map((s) => box([X.rear, -9, Math.min(s * 94, s * 107)], [X.front, 0, Math.max(s * 94, s * 107)])));
    return cut(
      b,
      bearings(),
      MAIN_X.flatMap((x) => [-1, 1].flatMap((s) => [rod([x, -95, s * 37], [x, 1, s * 37], 5.3, 5.3, 16), rod([x, -95, s * 37], [x, -70, s * 37], 9.5, 9.5, 24)])),
      // Each crank room has its own way out for the oil, to a scavenge pump on the right.
      THROW_X.map((x) => rod([x, -58, 40], [x, -58, 92], 9, 9, 24)),
      [1, -1].flatMap((s) => flange().map((x) => rod([x, -10, s * 102], [x, 1, s * 102], 2.6, 2.6, 12))),
    );
  }
  const flange = () => Array.from({ length: 9 }, (_, i) => X.rear + 10 + (i * (X.front - X.rear - 20)) / 8);

  const liners = (side) => add(of(side).map((c) => toEngine(cut(layer(disc(LINER.r, 0, c.x, 72), LINER.end, DECK), layer(disc(BORE / 2, 0, c.x, 72), LINER.end - 1, DECK + 1)), side)));
  const shells = () => add(MAIN_X.map((x) => cut(round([[MAIN.r + 0.08, x - 9.5], [24.85, x - 9.5], [24.85, x + 9.5], [MAIN.r + 0.08, x + 9.5]], 0, 0, 72), box([x - 12, -0.15, -30], [x + 12, 0.15, 30]), round([[22, x - 2], [23.4, x - 2], [23.4, x + 2], [22, x + 2]]))));

  // ------------------------------------------------------------------------------------------------------ crankshaft
  function crankshaft() {
    const pin = (i, r, x0, x1) => {
      const [y, z] = clock(PIN_AT[i]).map((v) => v * CRANK_R);
      return rod([x0, y, z], [x1, y, z], r, r, 64);
    };
    const web = (i, x0, x1) => {
      const a = PIN_AT[i];
      const [y, z] = clock(a).map((v) => v * CRANK_R);
      const arc = Array.from({ length: 25 }, (_, n) => clock(a + Math.PI + ((n - 12) / 12) * ((74 * Math.PI) / 180)).map((v) => v * COUNTER_R));
      const lobe = hullYZ([[y, z, 26], [0, 0, 27.5]], 48);
      const heavy = yz([...arc, clock(a + Math.PI / 2).map((v) => v * 24), clock(a - Math.PI / 2).map((v) => v * 24)]);
      const plate = slab(heavy.add(lobe), x0, x1);
      // Edges of the counterweight fall away, so it cuts the oil mist with less drag.
      return plate.intersect(round([[0, x0], [COUNTER_R - 4, x0], [COUNTER_R, x0 + 5], [COUNTER_R, x1 - 5], [COUNTER_R - 4, x1], [0, x1]], 0, 0, 72));
    };
    const h = CRANKPIN.w / 2;
    let c = add(
      THROW_X.flatMap((x, i) => [web(i, x - 39.2, x - h), web(i, x + h, x + 39.2), pin(i, CRANKPIN.r, x - h - 1, x + h + 1), pin(i, CRANKPIN.r + 2.5, x - h, x - h + 0.7), pin(i, CRANKPIN.r + 2.5, x + h - 0.7, x + h)]),
      // Nose with its spline and thread, main journals, the flange for the flywheel at the back.
      round([[0, -206], [17, -206], [17, -201], [46, -201], [47, -200], [47, -194], [MAIN.r, -194], [MAIN.r, 180], [20, 181], [20, 224], [14, 224], [14, 234], [13, 235], [0, 235]], 0, 0, 72),
    );
    // Cut the plain shaft out between the webs of each throw.
    c = cut(c, THROW_X.map((x, i) => cut(rod([x - h, 0, 0], [x + h, 0, 0], 30, 30, 48), pin(i, CRANKPIN.r, x - h - 2, x + h + 2), pin(i, CRANKPIN.r + 2.5, x - h, x - h + 0.7), pin(i, CRANKPIN.r + 2.5, x + h - 0.7, x + h))));
    return cut(
      c,
      THROW_X.map((x, i) => pin(i, 7, x - 45, x + 45)),
      // Oil: from each main journal through the web into the pin, and out under each rod.
      THROW_X.flatMap((x, i) => {
        const [y, z] = clock(PIN_AT[i]).map((v) => v * (CRANK_R + CRANKPIN.r + 1));
        const main = MAIN_X[i];
        return [rod([main, ...clock(PIN_AT[i] + Math.PI).map((v) => v * 23)], [x + 24, ...clock(PIN_AT[i]).map((v) => v * CRANK_R)], 2, 2, 12), ...[-10, 10].map((d) => rod([x + d, 0, 0], [x + d, y, z], 1.6, 1.6, 12))];
      }),
      Array.from({ length: 8 }, (_, i) => clock((i * Math.PI) / 4).map((v) => v * 36)).map(([y, z]) => rod([-207, y, z], [-193, y, z], 3.6, 3.6, 16)),
      THROW_X.flatMap((x, i) => heavyPlugs(i).map(([y, z]) => rod([x - 45, y, z], [x + 45, y, z], 8, 8, 32))),
    );
  }
  /** Plugs of heavy metal in the counterweights, as far out as they fit: [y, z]. */
  const heavyPlugs = (i) => [-46, -15.5, 15.5, 46].map((a) => clock(PIN_AT[i] + Math.PI + (a * Math.PI) / 180).map((v) => v * 57));
  const plugs = () => add(THROW_X.flatMap((x, i) => heavyPlugs(i).flatMap(([y, z]) => [-1, 1].map((s) => rod([x + s * 20.4, y, z], [x + s * 39, y, z], 7.95, 7.95, 32)))));

  // --------------------------------------------------- con rod: origin on the crank pin, y towards the piston, x along
  /** An outline [x across, y] of the rod's swing plane, solid along the crank. */
  const flat = (section, x0, x1) => axes(section.extrude(x1 - x0), [0, 0, -1], [0, 1, 0], [1, 0, 0], [x0, 0, 0]);
  const B = 9.5;
  function conrod() {
    const shank = poly([[-13, 18], [13, 18], [8.6, 46], [7.2, ROD - 8], [-7.2, ROD - 8], [-8.6, 46]]);
    let r = add(
      flat(hull([[-26, 11, 9], [26, 11, 9], [-26, -13, 9], [26, -13, 9], [0, 0, 30]]), -B, B),
      flat(shank, -8.5, 8.5),
      flat(hull([[-17, 20, 6], [17, 20, 6], [0, 44, 9]]), -8.5, 8.5),
      flat(disc(13.6, 0, ROD, 48), -B, B),
    );
    const pocket = poly([[-5.6, 40], [5.6, 40], [3.9, ROD - 17], [-3.9, ROD - 17]]).offset(1.4, 'Round', 2, 16);
    r = cut(
      r,
      flat(disc(CRANKPIN.r + 2, 0, 0, 64), -20, 20),
      flat(disc(PIN_R + 1.2, 0, ROD, 48), -20, 20),
      [[-20, -3.9], [3.9, 20]].map(([a, b]) => flat(pocket, a, b)),
      // The joint of the cap, the seats of its two screws.
      flat(rect(-40, 40, -0.12, 0.12), -20, 20),
      [-28, 28].flatMap((x) => [rod([0, -30, x], [0, 14, x], 4.2, 4.2, 16), rod([0, -24, x], [0, -17, x], 7.2, 7.2, 24)]),
    );
    return r;
  }
  const rodShells = () => add(cut(flat(cutS(disc(CRANKPIN.r + 2, 0, 0, 64), disc(CRANKPIN.r + 0.06, 0, 0, 64)), -B + 0.4, B - 0.4), box([-20, -0.12, -40], [20, 0.12, 40])), flat(cutS(disc(PIN_R + 1.2, 0, ROD, 48), disc(PIN_R + 0.03, 0, ROD, 48)), -B, B));
  const rodBolts = () => add([-28, 28].map((x) => add(rod([0, -17, x], [0, 13, x], 4, 4, 16), rod([0, -24.5, x], [0, -17, x], 6.6, 6.6, 12))));

  // ------------------------------------------------------- piston: X = w (outboard), Y = along the crank, Z = up the bore
  /** Roof of the combustion chamber over the piston's edge plane, let down by `gap`: what may rise into it. */
  const dome = (gap) => {
    const up = COMP + SQUISH;
    const pts = [[up + P.roof('I', -39.9) - gap, -39.9], [up + P.RIDGE.h - gap, P.RIDGE.w], [up + P.roof('E', 39.9) - gap, 39.9], [5, 39.9], [5, -39.9]];
    return profile(pts, -41, 41).intersect(layer(disc(38.6, 0, 0, 72), COMP - 1, COMP + 20));
  };
  /** Room for the valves' heads where they come near the crown. */
  const pockets = () => add(['I', 'E'].flatMap((k) => [-1, 1].map((s) => {
    const v = P.VALVE[k];
    const at = P.onValve(k, -1.6);
    const out = P.onValve(k, 40);
    const up = COMP + SQUISH - DECK;
    return rod([at[1], s * v.x, at[0] + up], [out[1], s * v.x, out[0] + up], v.r + 1.2, v.r + 1.2, 40);
  })));
  /** A bowl under the tip of the plug, where its jets of flame start. */
  const bowl = () => turned([[0, COMP + SQUISH + 3], [4, COMP + SQUISH + 3.4], [6.6, COMP + SQUISH + 6], [7.4, COMP + 20], [0, COMP + 20]], [P.PLUG_W, 0, 0], [0, 0, 1], 32);
  const crown = (gap) => cut(add(layer(disc(PISTON_R, 0, 0, 72), 0, COMP), dome(gap)), pockets(), bowl());
  /** Volume (cm³) the crown takes over the plane of its edge. */
  const over = (gap) => crown(gap).intersect(layer(rect(-50, 50, -50, 50), COMP, COMP + 30)).volume() / 1000 - (Math.PI * PISTON_R ** 2 * COMP) / 1000 + crown(gap).intersect(layer(rect(-50, 50, -50, 50), 0, COMP)).volume() / 1000;
  const GROOVES = [[16.6, 15.4], [12.6, 11.4], [8.8, 6.8]];
  function piston(gap) {
    const skirt = layer(cutS(disc(PISTON_R - 0.1, 0, 0, 72), disc(PISTON_R - 4.2, 0, 0, 72)), -14, 6).intersect(add([1, -1].map((s) => layer(poly([[0, 0], [s * 60, -34], [s * 60, 34]]), -14, 7))));
    let p = add(crown(gap), skirt);
    // Hollow under the crown; bosses for the pin, ribs from them to the skirts.
    p = cut(p, turned([[0, -1], [33, -1], [33, 5.4], [31.4, 7.5], [21, 14.4], [0, 14.4]], [0, 0, 0], [0, 0, 1], 72));
    const boss = [1, -1].map((s) => axes(hull([[0, 0, 13.4], [-11, 14, 3], [11, 14, 3]]).extrude(13.5), [1, 0, 0], [0, 0, 1], [0, -1, 0], [0, s > 0 ? 25.5 : -12, 0]));
    const walls = [1, -1].flatMap((s) => [1, -1].map((q) => layer(poly(s * q > 0 ? [[s * 8, q * 14], [s * 38, q * 19], [s * 38, q * 23.5], [s * 8, q * 19]] : [[s * 8, q * 19], [s * 38, q * 23.5], [s * 38, q * 19], [s * 8, q * 14]]), -11, 14.6)));
    p = add(p, add(...boss, ...walls).intersect(layer(disc(PISTON_R - 1, 0, 0, 72), -14, 15)));
    p = cut(
      p,
      GROOVES.map(([a, b]) => layer(cutS(disc(45, 0, 0, 72), disc(36.2, 0, 0, 72)), b, a)),
      rod([0, -50, 0], [0, 50, 0], PIN_R + 0.02, PIN_R + 0.02, 48),
      // Oil from the lower groove runs back inside.
      Array.from({ length: 10 }, (_, i) => (i * Math.PI) / 5 + 0.3).map((a) => rod([30 * Math.cos(a), 30 * Math.sin(a), 7.8], [38 * Math.cos(a), 38 * Math.sin(a), 7.8], 0.9, 0.9, 8)),
    );
    // From the bank's order of axes into [x along the crank, y up, z outboard].
    return axes(p, [0, 0, 1], [1, 0, 0], [0, 1, 0]);
  }
  const rings = () => {
    const ring = ([a, b], w, turn) => {
      const s = cutS(disc(BORE / 2 - 0.03, 0, 0, 72), disc(BORE / 2 - w, 0, 0, 72)).subtract(rect(20, 60, -0.35, 0.35).rotate(turn));
      return axes(layer(s, b + 0.06, a - 0.06), [0, 0, 1], [1, 0, 0], [0, 1, 0]);
    };
    const [one, two, [a, b]] = GROOVES;
    return add(ring(one, 2.8, 20), ring(two, 2.8, 200), ring([a, a - 0.65], 2.6, 80), ring([b + 0.65, b], 2.6, 140), ring([a - 0.6, b + 0.6], 3.4, 250));
  };
  const wristPin = () => cut(turned([[4.2, -25.5], [PIN_R - 0.6, -25.5], [PIN_R, -24.9], [PIN_R, 24.9], [PIN_R - 0.6, 25.5], [4.2, 25.5]], [0, 0, 0], [1, 0, 0], 48));
  const clips = () => add([1, -1].map((s) => cut(turned([[8.2, s * 26.1 - 0.5], [PIN_R + 0.7, s * 26.1 - 0.5], [PIN_R + 0.7, s * 26.1 + 0.5], [8.2, s * 26.1 + 0.5]], [0, 0, 0], [1, 0, 0], 40), box([s * 26 - 2, -12, -2], [s * 26 + 2, -7, 2]))));

  /** Oil jets under each piston, fed from the gallery. */
  const jets = () => add(CYLINDERS.map((c) => {
    const s = c.side === 'R' ? 1 : -1;
    const foot = MAIN_X.reduce((a, b) => (Math.abs(b - c.x) < Math.abs(a - c.x) ? b : a));
    const x0 = foot + Math.sign(c.x - foot) * 10;
    const x1 = x0 + Math.sign(c.x - foot) * 9;
    return add(rod([x0 - Math.sign(c.x - foot), 73.5, s * 8], [x1, 73.5, s * 8], 2.6, 2.6, 12), rod([x1 - Math.sign(c.x - foot) * 2, 73.5, s * 8], [x1, 77.5, s * 13.5], 1.4, 1.4, 10));
  }));

  /** Screws of the main bearings and round the sump, studs of the heads. */
  const mainBolts = () => add(MAIN_X.flatMap((x) => [-1, 1].map((s) => add(rod([x, -72, s * 37], [x, 46, s * 37], 4.9, 4.9, 16), hex([x, -70, s * 37], [0, -1, 0], 13, 10)))));
  const sumpBolts = () => add([1, -1].flatMap((s) => flange().map((x) => hex([x, -9, s * 102], [0, -1, 0], 8, 5))));
  const headStuds = (side) => toEngine(add(studs(side).map(([w, x]) => add(rod([w, x, 98], [w, x, 252], 4.4, 4.4, 16), rod([w, x, 240], [w, x, 242], 7.5, 7.5, 20), layer(CrossHex(12), 242, 250).translate([w, x, 0])))), side);
  const CrossHex = (af) => disc(af / Math.sqrt(3), 0, 0, 6);
  const gasket = (side) => toEngine(cut(layer(rect(-54, 54, X.rear, X.front, 6), DECK + 0.02, DECK + 0.5), of(side).map((c) => layer(disc(BORE / 2 + 0.6, 0, c.x, 72), DECK - 1, DECK + 2)), [...studs(side).map((p) => [...p, 5]), ...waterHoles(side).map((p) => [...p, 2.6])].map(([w, x, r]) => layer(disc(r, w, x, 16), DECK - 1, DECK + 2))), side);

  /** Flywheel with its teeth for the sensor, and the drum of the clutch's drive to the gearbox. */
  const flywheel = () => {
    const teeth = add2(Array.from({ length: 58 }, (_, i) => rect(59, 63.5, -1.5, 1.5).rotate((i * 360) / 60)));
    let f = add(round([[17.05, -214], [52, -214], [55, -212], [60, -212], [60, -201.2], [17.05, -201.2]], 0, 0, 96), slab(teeth, -210, -203));
    f = add(f, round([[12, -238], [19, -238], [19, -214], [12, -214]]));
    return cut(f, Array.from({ length: 8 }, (_, i) => clock((i * Math.PI) / 4).map((v) => v * 36)).map(([y, z]) => rod([-216, y, z], [-200, y, z], 3.8, 3.8, 16)), Array.from({ length: 16 }, (_, i) => clock((i * Math.PI) / 8).map((v) => v * 18.6)).map(([y, z]) => box([-239, y - 1.2, z - 1.2], [-216, y + 1.2, z + 1.2])));
  };
  const flywheelBolts = () => add(Array.from({ length: 8 }, (_, i) => clock((i * Math.PI) / 4).map((v) => v * 36)).map(([y, z]) => add(rod([-215, y, z], [-195, y, z], 3.5, 3.5, 12), hex([-214, y, z], [-1, 0, 0], 11, 6))));

  /** Pressed cups that close the holes of the sand cores in the front of the block. */
  const corePlugs = () => add(['R', 'L'].map((s) => toEngine(turned([[0, 0.02], [12.9, 0.02], [12.9, 3], [11.2, 3], [10.6, 1.4], [0, 1.4]], [PLUG.w, X.front - 3, PLUG.d], [0, 1, 0], 40), s)));

  return { X, corePlugs, of, studs, waterHoles, crown, over, block, sump, liners, shells, crankshaft, plugs, conrod, rodShells, rodBolts, piston, rings, wristPin, clips, jets, mainBolts, sumpBolts, headStuds, gasket, flywheel, flywheelBolts, tubeOf, along };
}
/** Union and difference of outlines. */
export function add2(list) {
  return list.slice(1).reduce((a, b) => a.add(b), list[0]);
}
export const cutS = (a, b) => a.subtract(b);
void Manifold;
