/** What hangs on the engine: electric machine, oil and water pumps, filter, tank, pipes, sensors, wiring, mounts. */
import { Manifold, add, along, bead, bent, box, clip, cut, disc, discYZ, hex, hoseEnd, hull, hullYZ, layer, pipe, onLine, poly, rect, rod, round, slab, smooth, soft, stretch, toEngine, turned } from './kit.mjs';
import { add2, cutS } from './bottom.mjs';

export default function outside(P, b, t, a) {
  const { of } = b;
  const { MACHINE, PUMPS, MAIN_X, THROW_X, TURBO } = P;
  const SIDES = ['R', 'L'];
  const DEG = Math.PI / 180;
  const ring = (at, r, n, turn = 0) => Array.from({ length: n }, (_, i) => [at[0] + r * Math.cos((i * 2 * Math.PI) / n + turn), at[1] - r * Math.sin((i * 2 * Math.PI) / n + turn)]);

  // ---------------------------------------------------------------------------------------------------- electric machine
  const M = { x0: 34, x1: 187.6, r: 60, stator: [66, 150], teeth: 12, gap: 29.8, rotor: 29 };
  const mr = (pts, n = 72) => round(pts, ...MACHINE, n);
  /** Where the water goes in and out, `r` from the machine's middle. */
  const mw = (x, r) => [x, MACHINE[0] - 0.3 * r, MACHINE[1] - 0.954 * r];
  /** Housing with a jacket of water in its wall, closed at the back; the front plate is a piece of its own. */
  function machineHousing() {
    let h = mr([[0, M.x0], [30, M.x0], [54, M.x0 + 6], [M.r, M.x0 + 12], [M.r, M.x1 - 10], [0, M.x1 - 10]]);
    const lugs = ring(MACHINE, 57, 8, 0.2);
    h = add(h, Array.from({ length: 7 }, (_, i) => mr([[58, 59.4 + 17 * i], [61, 59.4 + 17 * i], [62.4, 60.6 + 17 * i], [62.4, 62.4 + 17 * i], [61, 63.6 + 17 * i], [58, 63.6 + 17 * i]])), slab(discYZ(18, ...MACHINE, 40), M.x0 - 4, M.x0 + 2));
    // Water in and out, the box where the three phases leave.
    h = add(h, [76, 100].map((x) => rod(mw(x, 50), mw(x, 62), 9, 9, 24)), box([128, 34, -206], [174, 58, -168]));
    return cut(
      h,
      mr([[0, M.x0 + 5], [28, M.x0 + 5], [49, M.x0 + 12], [52.5, M.x0 + 16], [52.5, M.x1], [0, M.x1]]),
      mr([[54.3, 68], [57.6, 68], [57.6, 148], [54.3, 148]]),
      [76, 100].map((x) => rod(mw(x, 55), mw(x, 63), 6, 6, 20)),
      box([131, 20, -203], [171, 55, -171]),
      [0, 1, 2].map((i) => rod([168, 50, -197 + i * 10], [175, 50, -197 + i * 10], 4.95, 4.95, 20)),
      rod([M.x0 - 1, ...MACHINE], [M.x0 + 6, ...MACHINE], 15.1, 15.1, 64),
      lugs.map(([y, z]) => rod([M.x1 - 24, y, z], [M.x1, y, z], 2.1, 2.1, 10)),
    );
  }
  const machinePlate = () => cut(mr([[0, M.x1 - 9.9], [52.3, M.x1 - 9.9], [52.3, M.x1 - 9.8], [M.r, M.x1 - 9.8], [M.r, M.x1 - 4], [38, M.x1 - 1], [0, M.x1 - 1]]), rod([M.x1 - 12, ...MACHINE], [M.x1 + 1, ...MACHINE], 15.1, 15.1, 64), ring(MACHINE, 57, 8, 0.2).map(([y, z]) => rod([M.x1 - 12, y, z], [M.x1, y, z], 2.4, 2.4, 10)));
  const machineBolts = () => add(ring(MACHINE, 57, 8, 0.2).map(([y, z]) => hex([M.x1 - 4.4, y, z], [1, 0, 0], 6, 3.6, true)), [[134, -204], [134, -170], [168, -204], [168, -170]].map(([x, z]) => hex([x, 58, z], [0, 1, 0], 5, 3, true)));
  /** Laminated iron with twelve slots open to the rotor. */
  const stator = () => {
    const slots = add2(Array.from({ length: M.teeth }, (_, i) => poly([[M.gap - 1, -1.3], [33, -1.3], [35, -5.4], [46, -8.4], [46, 8.4], [35, 5.4], [33, 1.3], [M.gap - 1, 1.3]]).rotate((i * 360) / M.teeth)));
    return slab(cutS(cutS(disc(52.45, 0, 0, 96), disc(M.gap, 0, 0, 72)), slots).translate([-MACHINE[1], MACHINE[0]]), ...M.stator);
  };
  /** Copper in the slots and the heads of the coils over both ends. */
  const windings = () => {
    const bars = Array.from({ length: M.teeth }, (_, i) => poly([[35.6, -4.4], [45.6, -7.6], [45.6, 7.6], [35.6, 4.4]]).rotate((i * 360) / M.teeth).translate([-MACHINE[1], MACHINE[0]]));
    const head = (x0, x1) => {
      const s = x1 > x0 ? 1 : -1;
      const pts = [[35.6, x0], [45.6, x0], [48.4, x0 + s * 4], [48.4, x1 - s * 3], [45, x1], [37, x1], [34, x1 - s * 4], [34, x0 + s * 4]];
      return mr(s > 0 ? pts : pts.reverse());
    };
    const leads = [140, 150, 160].map((x, i) => bent(smooth([[160, MACHINE[0] + 44, -190 + i * 8], [160, 38, -192 + i * 8], [x, 44, -195 + i * 8], [x + 8, 50, -197 + i * 10], [173.6, 50, -197 + i * 10]], 6), 3, 12));
    return add(bars.map((s) => slab(s, M.stator[0] - 1, M.stator[1] + 1)), head(M.stator[0] - 1, M.stator[0] - 14), head(M.stator[1] + 1, M.stator[1] + 15), leads);
  };
  /** Rotor: magnets under a sleeve on the shaft that carries the pinion. */
  const machineShaft = () => mr([[0, M.x0 + 2], [6.9, M.x0 + 2], [7.5, M.x0 + 3], [7.5, M.x0 + 14], [11, M.x0 + 14], [12, M.stator[0]], [12, M.stator[1]], [11, M.x1 - 14], [7.5, M.x1 - 14], [7.5, 212], [6.6, 213], [0, 213]], 40);
  const magnets = () => slab(add2(Array.from({ length: 4 }, (_, i) => cutS(disc(27, 0, 0, 72), disc(12.02, 0, 0, 48)).intersect(poly([[0, 0], [60, -57], [60, 57]]).rotate(i * 90)))).translate([-MACHINE[1], MACHINE[0]]), ...M.stator);
  const sleeve = () => mr([[27.02, M.stator[0] - 1], [M.rotor, M.stator[0] - 1], [M.rotor, M.stator[1] + 1], [27.02, M.stator[1] + 1]]);
  const balls = (at, x, ri, ro, w, r, n) => add(round([[ri, x - w / 2], [ri + (ro - ri) * 0.3, x - w / 2], [ri + (ro - ri) * 0.3, x + w / 2], [ri, x + w / 2]], ...at, 40), round([[ro - (ro - ri) * 0.3, x - w / 2], [ro, x - w / 2], [ro, x + w / 2], [ro - (ro - ri) * 0.3, x + w / 2]], ...at, 40), ring(at, (ri + ro) / 2, n).map(([y, z]) => Manifold.sphere(r, 14).translate([x, y, z])));
  const machineBearings = () => add([M.x0 + 9 - 6, M.x1 - 6].map((x) => balls(MACHINE, x, 7.52, 15, 6.4, 2.1, 9)));

  // --------------------------------------------------------------------------------------------- oil pumps and water pump
  /** Pockets along the common shaft: four that empty the crankcase and the turbocharger, the last one makes the pressure. */
  const STAGES = [[130, 144], [108, 122], [86, 100], [64, 78], [34, 56]];
  const GEROTOR = { n: 6, e: 2.4, R: 19.6, roller: 6.6, out: 27 };
  const SHAFT_R = 9;
  /** Middle of the outer rotors, a little to the side of the shaft. */
  const OUTER = [PUMPS[0], PUMPS[1] + GEROTOR.e];
  /** The inner rotor: what the seven rounds of the outer one leave free as they roll round it. */
  const innerRotor = () => {
    const { n, e, R, roller } = GEROTOR;
    const path = Array.from({ length: 144 }, (_, i) => (i * 2 * Math.PI) / 144).map((f) => [R * Math.cos(f) - e * Math.cos((n + 1) * f), R * Math.sin(f) - e * Math.sin((n + 1) * f)]);
    return poly(path).offset(-roller - 0.06, 'Round', 2, 48);
  };
  const outerRotor = () => {
    const { n, e, R, roller, out } = GEROTOR;
    const rounds = add2(Array.from({ length: n + 1 }, (_, i) => disc(roller, R * Math.cos((i * 2 * Math.PI) / (n + 1)), R * Math.sin((i * 2 * Math.PI) / (n + 1)), 32)));
    return cutS(disc(out, 0, 0, 72), cutS(disc(R - roller + 2 * e + 0.15, 0, 0, 72), rounds));
  };
  const inners = () => add(STAGES.map(([x0, x1]) => slab(cutS(innerRotor(), disc(SHAFT_R + 0.02, 0, 0, 40)).translate([-PUMPS[1], PUMPS[0]]), x0 + 0.05, x1 - 0.05)));
  const outers = () => add(STAGES.map(([x0, x1]) => slab(outerRotor().translate([-OUTER[1], OUTER[0]]), x0 + 0.05, x1 - 0.05)));
  const pumpShaft = () => cut(round([[0, 28], [8.4, 28], [SHAFT_R, 29], [SHAFT_R, 224], [8.4, 225], [0, 225]], ...PUMPS, 40), rod([20, ...PUMPS], [140, ...PUMPS], 3, 3, 16));
  const VOL = { x0: 149, x1: 166 };
  const suction = [[46, 1], [71, -1], [93, -1], [115, -1], [137, -1]];
  function pumpHousing() {
    let h = add(round([[0, 24], [36, 24], [36, 148], [0, 148]], ...PUMPS, 64), ring(PUMPS, 34, 6, 0.5).map(([y, z]) => rod([24, y, z], [148, y, z], 6.5, 6.5, 20)));
    // Ways in at the bottom (at the top for the pressure stage), and the channel that gathers the oil for the tank.
    h = add(h, suction.map(([x, up]) => rod([x, PUMPS[0] + up * 26, PUMPS[1]], [x, PUMPS[0] + up * 40, PUMPS[1]], 10, 10, 24)), rod([60, 8, 177], [146, 8, 177], 10, 10, 28), rod([100, 8, 177], [100, 8, 194], 10, 10, 24), slab(discYZ(27, -28, 150, 48), 12, 25));
    return cut(
      h,
      STAGES.map(([x0, x1]) => rod([x0, ...OUTER], [x1, ...OUTER], GEROTOR.out + 0.08, GEROTOR.out + 0.08, 72)),
      rod([27, ...PUMPS], [150, ...PUMPS], SHAFT_R + 0.05, SHAFT_R + 0.05, 40),
      suction.map(([x, up]) => rod([x, PUMPS[0] + up * 12, PUMPS[1] - 4], [x, PUMPS[0] + up * 41, PUMPS[1]], 6.6, 6.6, 20)),
      STAGES.slice(0, 4).map(([x0, x1]) => rod([(x0 + x1) / 2, PUMPS[0] + 14, PUMPS[1] + 8], [(x0 + x1) / 2, 8, 177], 5, 5, 16)),
      rod([64, 8, 177], [142, 8, 177], 6.4, 6.4, 24),
      rod([100, 8, 177], [100, 8, 195], 6.6, 6.6, 20),
      // Pressure side: from under the last stage back into the filter.
      rod([45, PUMPS[0] - 16, PUMPS[1] - 8], [11, PUMPS[0] - 15, 150], 5, 5, 16),
    );
  }
  /** Water pump: impeller in a scroll that leads straight to the block, its way in from the front. */
  const VSCROLL = Array.from({ length: 30 }, (_, i) => {
    const f = (-150 + i * 10.3) * DEG;
    const r = 3.5 + (i / 29) * 4.8;
    return [157.5, PUMPS[0] + (33.5 + r) * Math.cos(f), PUMPS[1] - (33.5 + r) * Math.sin(f), r];
  });
  /** In at the block beside the first cylinder. */
  const BLOCK_IN = [Math.max(...of('R').map((c) => c.x)) + 30, ...P.bank('R', 0, 100, 66.4).slice(1)];
  function waterHousing() {
    const last = VSCROLL.at(-1);
    const way = smooth([VSCROLL.at(-2).slice(0, 3).concat(8.3), last, [157.4, last[1] + 12, last[2] - 5, 8.6], [BLOCK_IN[0], BLOCK_IN[1] + 5, BLOCK_IN[2] + 6, 9]], 5);
    const cover = [[0, VOL.x0], [44, VOL.x0], [44, VOL.x1], [36, VOL.x1 + 2], [32, 186], [0, 186]];
    let h = add(round(cover, ...PUMPS, 64), bent(VSCROLL.map((p) => [...p.slice(0, 3), p[3] + 3]), 5, 20), bent(way.map((p) => [...p.slice(0, 3), p[3] + 3]), 5, 24), rod([BLOCK_IN[0], BLOCK_IN[1], BLOCK_IN[2]], along(BLOCK_IN, [0, -Math.SQRT1_2, Math.SQRT1_2], 6), 14, 14, 28));
    const inlet = [[175, PUMPS[0] - 14, PUMPS[1] + 19], [175, PUMPS[0] - 27, PUMPS[1] + 36]];
    h = add(h, rod(...inlet, 12.6, 12.6, 28));
    return cut(
      h.trimByPlane([1, 0, 0], 148.05).trimByPlane([-1, 0, 0], -187.9),
      round([[0, VOL.x0 + 3], [33.6, VOL.x0 + 3], [33.6, 162.4], [24, 165.4], [24, 167], [28, 170], [28, 182], [0, 182]], ...PUMPS, 64),
      round([[30, 155], [38, 155], [38, 160], [30, 160]], ...PUMPS, 48),
      rod([VOL.x0 - 1, ...PUMPS], [VOL.x0 + 4, ...PUMPS], SHAFT_R + 0.05, SHAFT_R + 0.05, 40),
      rod([181, ...PUMPS], [190, ...PUMPS], SHAFT_R + 0.05, SHAFT_R + 0.05, 40),
      bent(VSCROLL, 5, 20),
      bent([...way, along(way.at(-1).slice(0, 3), [0, -0.6, -0.7], 3).concat(9)], 5, 24),
      rod([BLOCK_IN[0], BLOCK_IN[1] + 4, BLOCK_IN[2] + 4], along(BLOCK_IN, [0, 0.7, -0.7], 1), 9, 9, 24),
      rod(inlet[0], along(inlet[1], [0, -0.6, 0.8], 1), 10.6, 10.6, 24),
    );
  }
  const impeller = () => {
    const vane = (i) => bent(Array.from({ length: 9 }, (_, j) => {
      const r = 14 + (j * 18.6) / 8;
      const f = (i * 60 + (j * 62) / 8) * -DEG;
      return [158.4, PUMPS[0] + r * Math.cos(f), PUMPS[1] - r * Math.sin(f)];
    }), 3.4, 10).intersect(round([[13, 155], [33, 155], [33, 161.8], [23.6, 164.6], [13, 164.6]], ...PUMPS, 64));
    return add(cut(round([[SHAFT_R + 0.02, 152.6], [33, 152.6], [33, 155], [20, 156.5], [13.5, 161], [13, 168], [SHAFT_R + 0.02, 168]], ...PUMPS, 56)), Array.from({ length: 6 }, (_, i) => vane(i)));
  };
  const pumpBolts = () => add(ring(PUMPS, 34, 6, 0.5).map(([y, z]) => hex([24, y, z], [-1, 0, 0], 8, 5)));

  // --------------------------------------------------------------------------------------------------------------- filter
  const FIL = [-28, 150];
  const OIL_IN = [MAIN_X[3], 9, 108.2];
  const filterCan = () => add(cut(round([[0, -92], [18, -92], [24, -86], [24, 11.6], [0, 11.6]], ...FIL, 56), round([[0, -88], [16.6, -88], [22, -83], [22, 12], [0, 12]], ...FIL, 56), rod([-80, ...FIL], [-100, ...FIL], 5, 5, 16)), Array.from({ length: 12 }, (_, i) => rod([-78, ...ring(FIL, 24, 12)[i]], [-60, ...ring(FIL, 24, 12)[i]], 1.1, 1.1, 8)));
  /** Folded paper: a star round a core with holes. */
  const filterStar = () => {
    const star = poly(Array.from({ length: 72 }, (_, i) => [(i % 2 ? 19.6 : 11) * Math.cos((i * Math.PI) / 36), (i % 2 ? 19.6 : 11) * Math.sin((i * Math.PI) / 36)]));
    return add(slab(cutS(star, disc(8.4, 0, 0, 32)).translate([-FIL[1], FIL[0]]), -78, 6), round([[7, -81], [20.4, -81], [20.4, -78], [7, -78]], ...FIL, 48), round([[0, 6], [20.4, 6], [20.4, 8.5], [0, 8.5]], ...FIL, 48));
  };

  // ------------------------------------------------------------------------------------------------------------------ oil
  const TANK = { x0: 250, x1: 388, z: 74, y0: -76, y1: 252 };
  const flat = (section, y0, y1) => section.extrude(y1 - y0).transform([1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 0, 0, y0, 0, 1]);
  const footprint = (d) => rect(TANK.x0 + d, TANK.x1 - d, -TANK.z + d, TANK.z - d, 40 - d);
  const FEET = { supply: [250, 70, 58], back: [250, 216, -44], vent: [282, 246, 40] };
  function oilTank() {
    const shape = [(g) => footprint(-g)];
    const mid = (TANK.y0 + TANK.y1) / 2;
    let s = add(soft(shape, flat, mid, TANK.y1, 9), soft(shape, flat, mid, TANK.y0, 12));
    // Swages rolled into the sheet, the weld of the lid with its ripple, the pads of the two straps.
    s = add(s, [-44, -36, 20, 28, 150, 158].map((y) => Manifold.hull([flat(footprint(0.5), y - 2.6, y + 2.6), flat(footprint(-1.3), y - 0.9, y + 0.9)])));
    s = add(s, Array.from({ length: 5 }, (_, i) => flat(footprint(i % 2 ? -1.5 : -1), TANK.y1 - 14 + i * 1.1, TANK.y1 - 12.9 + i * 1.1)));
    s = cut(s, soft([(g) => footprint(3 - g)], flat, mid, TANK.y1 - 4, 7), soft([(g) => footprint(3 - g)], flat, mid, TANK.y0 + 3, 10));
    s = add(s, rod([319, TANK.y1 - 2, 0], [319, TANK.y1 + 5, 0], 31, 30, 48), rod([319, TANK.y1 + 5, 0], [319, TANK.y1 + 10, 0], 27, 27, 40), [FEET.supply, FEET.back].map(([x, y, z]) => rod([x + 12, y, z], [x - 8, y, z], 13, 13, 28)), rod([FEET.vent[0], TANK.y1 - 2, FEET.vent[2]], [FEET.vent[0], TANK.y1 + 12, FEET.vent[2]], 7.5, 7.5, 20), rod([336, TANK.y1 - 2, -40], [336, TANK.y1 + 12, -40], 7.5, 7.5, 20));
    // Two floors with holes calm the oil when the car brakes and corners.
    s = add(s, [-10, 70].map((y) => cut(flat(footprint(2), y, y + 2), [285, 319, 353].flatMap((x) => [-34, 0, 34].map((z) => rod([x, y - 1, z], [x, y + 3, z], 10, 10, 20))))));
    // The swirl pot in which the air leaves the oil.
    s = add(s, cut(flat(cutS(disc(36, 319, 0, 48), disc(34, 319, 0, 48)), 110, 232)));
    return cut(s, [FEET.supply, FEET.back].map(([x, y, z]) => rod([x + 14, y, z], [x - 9, y, z], 10, 10, 24)), [[FEET.vent[0], FEET.vent[2]], [336, -40]].map(([x, z]) => rod([x, TANK.y1 - 6, z], [x, TANK.y1 + 13, z], 5.6, 5.6, 16)), rod([319, TANK.y1 - 6, 0], [319, TANK.y1 + 11, 0], 22, 22, 32));
  }
  /** Cap with a grip milled into its edge and a lever that locks it, as on an aircraft. */
  const tankCap = () => add(cut(turned([[0, 0.1], [28, 0.1], [29.4, 1.4], [29.4, 7], [27.4, 9], [0, 9]], [319, TANK.y1 + 10, 0], [0, 1, 0], 72), Array.from({ length: 24 }, (_, i) => rod([319 + 30.6 * Math.cos(i * 15 * DEG), TANK.y1 + 11.6, 30.6 * Math.sin(i * 15 * DEG)], [319 + 30.6 * Math.cos(i * 15 * DEG), TANK.y1 + 20, 30.6 * Math.sin(i * 15 * DEG)], 2.2, 2.2, 10)), turned([[21, 7.4], [23, 7.4], [23, 10], [21, 10]], [319, TANK.y1 + 10, 0], [0, 1, 0], 64), box([302, TANK.y1 + 17, -5], [336, TANK.y1 + 20, 5])), rod([306, TANK.y1 + 18, -6], [306, TANK.y1 + 18, 6], 2.4, 2.4, 14), Manifold.hull([rod([306, TANK.y1 + 18.4, 0], [306, TANK.y1 + 20.4, 0], 4, 4, 20), rod([334, TANK.y1 + 18.4, 0], [334, TANK.y1 + 20.4, 0], 5, 5, 20)]), tubeDown());
  /** Two straps round the tank with their tension screws, a glass to read the level, the drain. */
  const tankStraps = () => add([-14, 118].map((y) => add(cut(flat(footprint(-2.2), y - 9, y + 9), flat(footprint(-0.1), y - 10, y + 10), box([330, y - 10, 70], [342, y + 10, 80])), [330, 342].map((x) => box([x - (x < 336 ? 3 : 0), y - 9, 73.4], [x + (x < 336 ? 0 : 3), y + 9, 85])), [-5, 5].map((d) => add(rod([324, y + d, 80], [349, y + d, 80], 2, 2, 12), rod([345, y + d, 80], [349, y + d, 80], 3.6, 3.6, 6), rod([323, y + d, 80], [327, y + d, 80], 3.6, 3.6, 6))))), [40, 204].map((y) => add(rod([300, y, 73], [300, y, 79], 6, 6, 6), rod([300, y, 79], [300, y, 90], 6.4, 6.4, 20))), rod([360, TANK.y0 + 0.5, 0], [360, TANK.y0 - 5, 0], 8, 8, 6));
  const levelGlass = () => rod([300, 40, 85], [300, 204, 85], 3.6, 3.6, 16);
  const tubeDown = () => cut(rod([319, TANK.y1 + 11, 0], [319, 240, 0], 21.4, 21.4, 32), rod([319, TANK.y1 + 9, 0], [319, 239, 0], 19, 19, 32));
  const oilLines = (() => {
    const line = (pts, r = 8) => ({ line: smooth(pts, 6), r });
    const x = THROW_X;
    return [
      // From the three rooms of the crank and from the turbocharger to the pumps.
      line([[x[0], -58, 82.5], [x[0] + 2, -61, 100], [131, -73, 130], [137, -78, 150], [137, -68.4, 158]]),
      line([[x[1], -58, 82.5], [x[1] + 6, -66, 102], [50, -76, 112], [90, -80, 126], [112, -80, 146], [115, -68.4, 158]]),
      line([[x[2], -58, 82.5], [x[2] + 8, -64, 100], [-44, -74, 122], [40, -80, 136], [76, -82, 146], [92, -80, 153], [93, -68.4, 158]]),
      line([[a.MIDX, TURBO.y - 47, 0], [a.MIDX + 3, 254, 8], [-318, 236, 34], [-268, 229, 70], [-227, 213, 98], [-222, 188, 112], [-222, 120, 158], [-222, 20, 172], [-214, -44, 169], [-184, -70, 164], [-100, -78, 162], [30, -80, 164], [62, -80, 162], [71, -68.4, 158]]),
      // To the tank, and back from it to the pressure pump.
      line([[100, 8, 194.5], [103, 8, 203], [118, 10, 209], [196, 14, 218], [236, 26, 210], [244, 90, 170], [243, 170, 100], [240, 208, 30], [232, 216, -20], [234, 216, -44], [241.5, 216, -44]], 9),
      line([[241.5, 70, 58], [233, 70, 64], [229, 66, 110], [226, 60, 150], [210, 53, 180], [184, 38, 189], [120, 33, 188], [74, 31, 184], [50, 29, 168], [46, 21, 159], [46, 12.4, 158]], 9.6),
      // From the filter into the block.
      line([[-92.2, ...FIL], [-108, ...FIL], [-128, -22, 142], [-134.5, -4, 130], [OIL_IN[0], 7, 118], [OIL_IN[0], 9, OIL_IN[2]]], 6.6),
      // The turbocharger's own supply, from the gallery in the V.
      line([[-96, 126, 0], [-98, 150, 0], [-120, 196, 0], [-166, 206, 6], [-230, 210, 30], [-296, 214, 56], [-326, 238, 62], [a.MIDX - 2, 290, 57], [a.MIDX, 350, 54], [a.MIDX, 384, 28], [a.MIDX, 386, 6], [a.MIDX, 372.4, 0]], 4),
    ];
  })();
  const hollow = ({ line, r }, wall = 1.5, n = 18) => {
    const past = (p, q) => along(p, q.map((v, i) => v - p[i]), -0.6 / Math.hypot(...q.map((v, i) => v - p[i])));
    const inner = [past(line[0], line[1]), ...line.slice(1, -1), past(line.at(-1), line.at(-2))];
    return cut(bent(line, r, n), bent(inner, r - wall, 10));
  };
  const oil = () => add(oilLines.map((l) => hollow(l)));
  /** Nuts at the ends of the pipes. */
  const unions = () => {
    const nut = (p, d, r = 11, l = 9) => cut(rod(p, along(p, d, l), r, r, 6), rod(along(p, d, -1), along(p, d, l + 1), r * 0.69, r * 0.69, 20));
    return cut(add(
      oilLines.map(({ line, r }) => [hoseEnd(line, r, r > 5 ? 26 : 16), hoseEnd([...line].reverse(), r, r > 5 ? 26 : 16)]),
      THROW_X.map((x) => nut([x, -58, 82.2], [0, -0.1, 0.995])),
      [71, 93, 115, 137].map((x) => nut([x, -68.2, 158], [0, -1, 0])),
      nut([46, 12.4, 158], [0, 1, 0], 14),
      nut([a.MIDX, TURBO.y - 46.4, 0], [0, -1, 0]),
      nut([a.MIDX, TURBO.y + 44.2, 0], [0, 1, 0], 6.4, 7),
      cut(rod([-96, 122, 0], [-96, 136, 0], 7, 7, 6), rod([-96, 126, 0], [-96, 137, 0], 4.1, 4.1, 16)),
      nut([OIL_IN[0], 9, OIL_IN[2] + 0.2], [0, 0, 1], 10),
      nut([-92, ...FIL], [-1, 0, 0], 10),
      nut([100, 8, 194.3], [0, 0, 1], 13),
      nut([241.8, 216, -44], [-1, 0, 0], 13, 6),
      nut([241.8, 70, 58], [-1, 0, 0], 13.8, 6),
    ), oilLines.map(({ line, r }) => bent(line, r, 18)));
  };
  /** Hoses that let the oil mist of the heads out into the tank. */
  const breathers = () => add(SIDES.map((s) => {
    const p = (x, w, d) => P.bank(s, x, d, w);
    const x = b.X.rear + 26;
    const end = s === 'R' ? [[236, 236, 176], [256, 268, 90], [278, 280, 50], [282, 272, 40], [282, TANK.y1 + 2, 40]] : [[236, 236, -176], [262, 268, -96], [322, 284, -46], [336, 274, -40], [336, TANK.y1 + 2, -40]];
    return pipe([p(x, 16, 309), p(x, 16.5, 326), p(x + 8, 24, 337), p(x + 30, 40, 328), p(-60, 44, 323), p(60, 44, 323), p(170, 44, 323), p(198, 44, 322), p(215, 38, 317), ...end], 9.2, 1.5, { n: 16, step: 10 });
  }));

  // ---------------------------------------------------------------------------------------------------------------- water
  const water = () => {
    const line = (pts, r) => pipe(pts, r, 1.5, { n: 20, step: 8 });
    const head = (s, x, d) => P.bank(s, x, d, -30);
    return add(
      SIDES.map((s) => {
        const k = s === 'R' ? 1 : -1;
        return add(line([head(s, 189, 200), head(s, 206, 200), [226, 164, k * 124], [234, 168, k * 146], [236, 172, k * 190], [236, 172, k * 214]], 11), cut(rod(head(s, 188.2, 200), head(s, 192, 200), 17, 17, 28), rod(head(s, 187, 200), head(s, 193, 200), 9.6, 9.6, 20)), ringOf([236, 172, k * 208], [0, 0, k], 11, 12.6, 3));
      }),
      // Cool water from the radiator to the pump.
      line([[175, PUMPS[0] - 27.4, PUMPS[1] + 36.5], [175, PUMPS[0] - 33, PUMPS[1] + 44], [177, -62, 216], [184, -52, 233], [200, -32, 239], [216, -14, 238], [252, -14, 236]], 12.4),
      ringOf([246, -14, 236], [1, 0, 0], 12.4, 14, 3),
      // Out of the electric machine, in from the radiator.
      [76, 100].map((x, i) => {
        return line([mw(x, 62.3), mw(x, 66), ...(i ? [[x + 12, -44, -238], [x + 36, -51, -234], [206, -51, -233]] : [[x + 12, -18, -240], [x + 40, 8, -239], [214, 8, -236], [250, 6, -234]])], 6);
      }),
    );
  };
  /** Clips where the water hoses sit on their necks. */
  const waterClips = () => add(
    SIDES.map((s) => { const k = s === 'R' ? 1 : -1; return [clip([236, 172, k * 199], [0, 0, k], 11.05, [0, 1, 0]), clip([236, 171.4, k * 180], [0, 0.1, k], 11.05, [0, 1, 0])]; }),
    clip([240, -14, 236], [1, 0, 0], 12.45, [0, 1, 0.4]), clip([229, -13.8, 236.6], [1, -0.02, -0.04], 12.45, [0, 1, 0.4]),
  );
  const ringOf = (at, d, ri, ro, l) => cut(rod(at, along(at, d, l), ro, ro, 28), rod(along(at, d, -1), along(at, d, l + 1), ri - 0.3, ri - 0.3, 28));

  // ----------------------------------------------------------------------------------------------------------------- fuel
  /** Low-pressure fuel from the tank to both pumps on the camshafts. */
  const fuelFeed = () => add(SIDES.map((s) => {
    const p = along([P.camAt('I')[1], t.PUMP_X, 360], [-0.6, 0.8, 0], 29);
    const [w, x, d] = p;
    const at = P.bank(s, x, d, w);
    const next = P.bank(s, x + 10, d, w - 7);
    const k = s === 'R' ? 1 : -1;
    return hollow({ line: smooth([at, next, [198, 297, k * 178], [195, 298, k * 130], [195, 298, k * 60], [195, 298, k * 12]], 6), r: 5 }, 1.2, 20);
  }));
  const fuelEnds = () => add(SIDES.map((s) => {
    const p = along([P.camAt('I')[1], t.PUMP_X, 360], [-0.6, 0.8, 0], 29);
    const at = P.bank(s, p[1], p[2], p[0]);
    const next = P.bank(s, p[1] + 10, p[2], p[0] - 7);
    const k = s === 'R' ? 1 : -1;
    const line = smooth([at, next, [198, 297, k * 178], [195, 298, k * 130], [195, 298, k * 60], [195, 298, k * 12]], 6);
    return add(hoseEnd(line, 5, 22), hoseEnd([...line].reverse(), 5, 22), rod(along(at, next.map((v, i) => (v - at[i]) / 12.2), -2), along(at, next.map((v, i) => (v - at[i]) / 12.2), 1), 7.4, 7.4, 6));
  }), rod([195, 298, -12], [195, 298, 12], 6.6, 6.6, 24), box([187, 290, -8], [203, 306, 8]), rod([203, 298, 0], [210, 298, 0], 8.6, 8.6, 6), rod([210, 298, 0], [230, 298, 0], 7, 7, 28), rod([230, 298, 0], [246, 298, 0], 9, 9, 32), rod([236, 298, 0], [241, 298, 0], 10.4, 10.4, 32));

  // -------------------------------------------------------------------------------------------------------------- sensors
  const knockAt = (c) => ({ at: P.bank(c.side, c.x, 118, 61.1), dir: P.bank(c.side, 0, 0, 1).map((v) => v) });
  const sensors = () => {
    const plug = (p, d, l = 12, r = 5) => rod(p, along(p, d, l), r, r, 16);
    const knock = P.CYLINDERS.map((c) => {
      const { at, dir } = knockAt(c);
      return add(rod(at, along(at, dir, 7), 10, 10, 28), hex(along(at, dir, 7), dir, 8, 5), rod(along(at, [1, 0, 0], 6), along(at, [1, 0, 0], 19), 3.6, 3.6, 12).translate(dir.map((v) => v * 3.7)));
    });
    // Reads the teeth of the flywheel, held under the sump.
    const crank = add(rod([-206.5, -64.4, 0], [-206.5, -92, 0], 6, 6, 24), box([-212, -92, -8], [-150, -89, 8]), box([-154.8, -92, -8], [-152.2, -70, 8]), plug([-206.5, -92, 0], [0, -1, 0], 6));
    const cams = SIDES.flatMap((s) => ['I', 'E'].map((k) => {
      const [y, z] = P.camPlace(s, k);
      const [cy, cz] = [y + (k === 'I' ? 22 : -8), z + (s === 'R' ? 1 : -1) * (k === 'I' ? 4 : 21)];
      return add(rod([-196.1, cy, cz], [-212, cy, cz], 7.5, 7.5, 24), rod([-212, cy, cz], [-222, cy, cz], 5, 5, 16));
    }));
    const turbo = add(...[[TURBO.compressor.x + 20, 1]].map(() => {
      const c = [TURBO.compressor.x + 34, TURBO.y - 46.5, -20];
      return add(rod(c, along(c, [0.25, -0.9, -0.36], 20), 5, 5, 20), rod(along(c, [0.25, -0.9, -0.36], 20), along(c, [0.25, -0.9, -0.36], 32), 6.4, 6.4, 6));
    }));
    const { x1 } = a.PL;
    const plenum = add(rod([x1, 272, 40], [x1 + 16, 272, 40], 8, 8, 6), rod([x1 + 16, 272, 40], [x1 + 30, 272, 40], 7, 7, 20), rod([x1, 372, 100], [x1 + 14, 372, 100], 7, 7, 6), rod([x1 + 14, 372, 100], [x1 + 26, 372, 100], 6, 6, 20));
    const lambda = SIDES.map((s) => {
      const p = [-262, 106, (s === 'R' ? 1 : -1) * 232];
      const d = [-0.35, -0.85, (s === 'R' ? 1 : -1) * 0.39];
      return add(rod(along(p, d, 26), along(p, d, 36), 9, 9, 6), rod(along(p, d, 36), along(p, d, 58), 6, 5, 20));
    });
    const rails = SIDES.map((s) => {
      const x = Math.min(...of(s).map((c) => c.x)) - 24;
      const p = P.bank(s, x - 0.1, t.RAIL[2], t.RAIL[0]);
      return add(rod(p, along(p, [-1, 0, 0], 8), 8, 8, 6), rod(along(p, [-1, 0, 0], 8), along(p, [-1, 0, 0], 24), 6.5, 6.5, 20));
    });
    const oilP = add(rod([188, 113, 0], [198, 113, 0], 9, 9, 6), rod([198, 113, 0], [220, 113, 0], 8, 8, 20));
    return add(knock, crank, cams, turbo, plenum, lambda, rails, oilP);
  };
  /** Plugs that close the drillings: the gallery at the back, the water way of the left bank. */
  const blanks = () => {
    const x = Math.max(...of('L').map((c) => c.x)) + 30;
    const p = P.bank('L', x, 100, 66.2);
    return hex(p, P.bank('L', 0, 0, 1), 19, 3);
  };

  // --------------------------------------------------------------------------------------------------------------- wiring
  function harness(side) {
    const p = (x, w, d) => P.bank(side, x, d, w);
    const wire = (pts, r) => bent(smooth(pts, 7), r, 10);
    const cs = [...of(side)].sort((m, n) => n.x - m.x);
    const trunk = wire([p(cs[2].x + 40, 27, 318), p(cs[1].x, 27, 318), p(cs[0].x + 20, 27, 318), p(192, 28, 315), p(198, 34, 300), p(207, 40, 285)], 4.6);
    const coil = cs.map((c) => add(wire([p(c.x + 48, 26, 318), p(c.x + 46, 16, 318), p(c.x + 40, 4, 317.5), p(c.x + 31, 3, 317.5)], 2.4), toEngine(box([-4, c.x + 30.2, 313.4], [10, c.x + 39, 321.6]), side)));
    const down = wire([p(194, 29, 311), p(196, 30, 290), p(196, 30, 262), p(196, 30, 215), p(196, 54, 172), p(178, 73, 152), p(cs[1].x, 74, 151), p(cs[2].x + 10, 74, 151), p(cs[2].x - 24, 74, 151)], 3.6);
    const low = cs.map((c) => {
      const plug = t.jet(c, 43);
      const e = along(plug, [0.342, 0, -0.94], 17.2);
      const f = along(e, [0.342, 0, -0.94], 9);
      return add(toEngine(rod(e, f, 6.4, 6.4, 16), side), wire([p(f[1], f[0], f[2] + 1), p(f[1], f[0] - 2, f[2] - 5), p(c.x - 8, 80, 149), p(c.x - 16, 74, 151)], 1.8), wire([p(c.x + 19, 64.8, 118), p(c.x + 27, 65, 119), p(c.x + 30, 68, 134), p(c.x + 24, 73, 149)], 1.8));
    });
    const clip = [p(cs[1].x + 60, 27, 311), p(cs[2].x + 58, 27, 311)].map((q) => rod(q, along(q, P.bank(side, 0, 1, 0), 2.2), 7, 7, 16));
    // The round plug where the engine's wires meet the car's.
    const end = p(209, 40, 285);
    const socket = add(rod(along(end, [1, 0, 0], -3), along(end, [1, 0, 0], 8), 8, 11, 24), rod(along(end, [1, 0, 0], 8), along(end, [1, 0, 0], 26), 13, 13, 32), rod(along(end, [1, 0, 0], 13), along(end, [1, 0, 0], 20), 15, 15, 32));
    return add(trunk, coil, down, low, clip, socket);
  }
  /** Shrunk sleeves with numbers on the wires, so that nobody plugs them the wrong way round. */
  const loomLabels = (side) => {
    const p = (x, w, d) => P.bank(side, x, d, w);
    const cs = [...of(side)].sort((m, n) => n.x - m.x);
    return add(cs.slice(0, 2).map((c) => rod(p(c.x + 14, 27, 318), p(c.x + 26, 27, 318), 5, 5, 16)), rod(p(cs[1].x - 6, 74, 151), p(cs[1].x + 5, 74, 151), 4, 4, 16));
  };
  /** Three thick cables of the electric machine. */
  const highVoltage = () => add([0, 1, 2].map((i) => {
    const z = -197 + i * 10;
    return add(bent(smooth([[176, 50, z], [190, 50, z], [222, 49, z - 4], [262, 42, z - 6]], 8), 4.4, 16), rod([174.2, 50, z], [182, 50, z], 4.9, 4.9, 6));
  }), cut(add(Manifold.hull([box([252, 32, -209], [280, 48, -177]), box([254, 31, -211], [278, 49, -175])]), [257, 263, 269].map((x) => cut(box([x, 29.8, -212.2], [x + 2.4, 50.2, -173.8]), box([x - 1, 32, -210], [x + 4, 48, -176]))), Manifold.hull([box([256, 49, -199], [272, 51, -187]), box([256, 49, -199], [260, 54, -187])]), Manifold.hull([box([280, 32, -209], [284, 48, -177])])), [0, 1, 2].map((i) => rod([272, 40, -202 + i * 9], [285, 40, -202 + i * 9], 3.2, 3.2, 16))),
  // Collars that seal each cable on both of its ends.
  [0, 1, 2].map((i) => add(rod([182.2, 50, -197 + i * 10], [189, 50, -197 + i * 10], 4.85, 4.7, 20), rod([246, 43.4 - 0.7, -203 + i * 10], [252, 42, -203 + i * 10], 4.9, 4.9, 20))));

  // --------------------------------------------------------------------------------------------------------------- mounts
  const MOUNT = { front: [[-62, 222], [180, 300], [350, 150]], rear: [[-65, 125], [200, 150]] };
  const stud = (x, [y, z], s) => rod([x, y, z * s], [x + (x > 0 ? 24 : -24), y, z * s], 5.9, 5.9, 20);
  function mounts() {
    const x1 = P.FACE;
    const pad = (y, z) => rod([x1 - 10, y, z], [x1, y, z], 17, 17, 32);
    return add([1, -1].map((s) => {
      const side = s > 0 ? 'R' : 'L';
      const at = (x, w, d) => P.bank(side, x, d, w);
      const m = MOUNT.front.map(([y, z]) => [y, z * s]);
      return add(
        // Side: a triangle from the front face of the head.
        pad(...m[1]), rod(at(188.2, 60, 206), [x1 - 5, ...m[1]], 9, 9, 20), rod(at(188.2, 66, 258), [x1 - 5, ...m[1]], 9, 9, 20), hullBox([at(188.1, 58, 206), at(188.1, 66, 258)], 12, 6),
        // Top: from the front face of the head beside the V.
        pad(...m[2]), rod(at(188.2, -52, 262), [x1 - 5, ...m[2]], 9, 9, 20), rod(at(188.2, 0, 262), [x1 - 5, ...m[2]], 8, 8, 20), hullBox([at(188.1, -52, 262), at(188.1, 0, 262)], 12, 6),
      );
    })).trimByPlane([1, 0, 0], 188.05).trimByPlane([-1, 0, 0], -x1);
  }
  const hullBox = (pts, r, l) => Manifold.hull(pts.map((p) => rod(p, along(p, [1, 0, 0], l), r, r, 24)));
  /** Posts from the case of the timing gears back to the gearbox. */
  const rearPosts = () => add([1, -1].flatMap((s) => [
    add(rod([-150, -48, s * 74], [-164, -52, s * 86], 13, 12, 28).trimByPlane([-1, 0, 0], 152.05), rod([-164, -52, s * 86], [-232, -65, s * 125], 10, 10, 24), rod([-240, -65, s * 125], [-228, -65, s * 125], 17, 17, 32)),
    add(rod([-196.1, 200, s * 150], [-240, 200, s * 150], 12, 12, 28), rod([-196.1, 200, s * 150], [-202, 200, s * 150], 18, 18, 32), rod([-240, 200, s * 150], [-232, 200, s * 150], 17, 17, 32)),
  ]));
  const studs = () => add([1, -1].flatMap((s) => [...MOUNT.front.map((m) => stud(P.FACE + 0.1, m, s)), ...MOUNT.rear.map((m) => stud(-P.FACE - 0.1, m, s))]));
  /** Struts that carry the turbocharger on the case of the timing gears. */
  const turboStruts = () => add([1, -1].map((s) => {
    const e = MOUNT.rear[1];
    return add(bent([[a.MIDX + 22, TURBO.y - 24, s * 22], [a.MIDX + 28, TURBO.y - 36, s * 40], [-268, 234, s * 114], [-216, e[0] + 8, s * (e[1] - 8)]], 6, 18), cut(rod([-222, e[0], s * e[1]], [-208, e[0], s * e[1]], 15.5, 15.5, 32), rod([-223, e[0], s * e[1]], [-207, e[0], s * e[1]], 12.05, 12.05, 28)));
  }));
  /** Lug of the front case for the lowest stud of a side. */
  const frontLug = (s) => {
    const from = s > 0 ? [PUMPS[0], PUMPS[1] + 34] : [MACHINE[0], MACHINE[1] - 6];
    return cut(slab(hullYZ([[...from, s > 0 ? 20 : 21], [MOUNT.front[0][0], s * MOUNT.front[0][1], 15]], 32), 214, P.FACE));
  };

  return { M, STAGES, GEROTOR, OUTER, TANK, MOUNT, machineHousing, machinePlate, machineBolts, stator, windings, machineShaft, magnets, sleeve, machineBearings, inners, outers, pumpShaft, pumpHousing, waterHousing, impeller, pumpBolts, filterCan, filterStar, oilTank, tankCap, tankStraps, levelGlass, waterClips, fuelEnds, loomLabels, oil, unions, breathers, water, fuelFeed, sensors, blanks, harness, highVoltage, mounts, rearPosts, studs, turboStruts, frontLug, hull, layer };
}
