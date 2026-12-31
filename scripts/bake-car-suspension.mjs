/**
 * Makes the parts of the car suspension from nothing but the numbers in src/mechanisms/car-suspension/sizes.json →
 * public/models/car-suspension.glb. Our own shapes throughout; no model by another author is used.
 *   node scripts/bake-car-suspension.mjs            makes the file
 *   node scripts/bake-car-suspension.mjs --check    looks for parts that run through each other, in every position
 *
 * Every part stands where it does on the car: x outwards, y up, z forwards, mm; the wheel's seat at x = 0. A mesh is
 * called `part.surface`, so that forged skin, machined faces, steel and rubber get materials of their own.
 */
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import { readFileSync, statSync } from 'node:fs';
import { Manifold, add, along, axes, ball, bent, box, cut, disc, hex, hull, pipe, rect, rod, smooth, turned } from './formula-engine/kit.mjs';
import { beam, block, both, cone, drum, less, light, machined, melt, solid, unit, whole } from './car-suspension/kit.mjs';

const D = JSON.parse(readFileSync(new URL('../src/mechanisms/car-suspension/sizes.json', import.meta.url), 'utf8'));
const P = D.points;
const check = process.argv.includes('--check');
const parts = {};
const part = (id, make) => {
  parts[id] = make();
};
const X = [1, 0, 0];
const Y = [0, 1, 0];
const Z = [0, 0, 1];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const between = (a, b) => unit(b.map((v, i) => v - a[i]));
const polar = (r, deg, x = 0) => [x, r * Math.sin((deg * Math.PI) / 180), r * Math.cos((deg * Math.PI) / 180)];
const around = (n, a0 = 0) => Array.from({ length: n }, (_, i) => a0 + (360 * i) / n);
/** The steering axis: through both ball joints. */
const KING = between(P.lowerBall, P.upperBall);
const lowBoss = (h) => along(P.lowerBall, KING, h);
const upBoss = (h) => along(P.upperBall, KING, h);
/** Outlines joined, and one without others. */
const sum2 = (...c) => c.reduce((a, b) => a.add(b));
const cut2 = (a, ...c) => c.reduce((m, b) => m.subtract(b), a);
/** An outline in [across, along the axis] standing on `at`: a plate `t` thick each way along `n`. */
const plate = (section, at, U, V, t0, t1) => axes(section.extrude(t1 - t0), U, V, cross(U, V), along(at, cross(U, V), t0));

/** A bolt from its head at `a` through to `b`; the thread shows as a few rings at the end. */
function bolt(a, b, r, { af = r * 3.1, h = r * 1.25, thread = 0 } = {}) {
  const dir = between(a, b);
  const list = [hex(a, dir.map((v) => -v), af, h), rod(along(a, dir, -0.2), along(b, dir, -r * 0.35), r, r, 20), rod(along(b, dir, -r * 0.35), b, r, r * 0.72, 20)];
  if (thread) list[1] = add(rod(along(a, dir, -0.2), along(b, dir, -thread), r, r, 20), screw(along(b, dir, -thread), dir, r, thread - r * 0.35));
  return add(list);
}
/** Rings that stand for a thread. */
function screw(at, dir, r, l, pitch = 2.4, n = 14) {
  const k = Math.max(1, Math.round(l / pitch));
  const pts = [[0, 0]];
  for (let i = 0; i < k; i++) pts.push([r * 0.86, (i * l) / k], [r, ((i + 0.5) * l) / k]);
  pts.push([r * 0.86, l], [0, l]);
  return turned(pts, at, dir, n);
}
/** A flanged nut standing on `at` along `dir`. */
function nut(at, dir, r, af = r * 3.1, h = r * 1.7) {
  const u = unit(cross(Math.abs(dir[1]) < 0.9 ? Y : X, dir));
  const v = cross(dir, u);
  const six = axes(disc(af / Math.sqrt(3), 0, 0, 6).extrude(h), u, v, dir, at);
  const round = turned([[0, 0], [af * 0.72, 0], [af * 0.72, h * 0.14], [af * 0.6, h * 0.3], [af * 0.6, h * 0.86], [af * 0.5, h], [0, h]], at, dir, 18);
  return cut(add(round.intersect(add(six, rod(at, along(at, dir, h * 0.24), af, af, 24)))), rod(along(at, dir, -1), along(at, dir, h + 1), r * 0.9, r * 0.9, 20));
}
/** Rubber bellows over a ball joint, from radius r0 at `at` to r1 at height h along `dir`. */
const boot = (at, dir, r0, r1, h) => turned([[r1 - 1.5, 0], [r0 - 1, 0], [r0, h * 0.12], [r0 * 0.93, h * 0.28], [r0 * 0.99, h * 0.45], [(r0 + r1) / 2, h * 0.68], [(r0 + r1) / 2 + 1, h * 0.8], [r1, h], [r1 - 1.5, h]], at, dir, 32);
/** Bush: rubber between the bore and a steel sleeve; along z. */
function bush(at, ro, ri, half, sleeve, bore) {
  const p = (z) => [at[0], at[1], at[2] + z];
  return {
    rubber: turned([[ri, -half - 2], [ri + 3, -half - 2.5], [ro - 2.5, -half + 1.5], [ro, -half + 1], [ro, half - 1], [ro - 2.5, half - 1.5], [ri + 3, half + 2.5], [ri, half + 2]], at, Z, 40),
    steel: turned([[bore, -sleeve], [ri, -sleeve], [ri, sleeve], [bore, sleeve]], p(0), Z, 32),
  };
}

// ------------------------------------------------------------------------------------------------------------ Knuckle
part('knuckle', () => {
  const H = D.hub;
  const top = P.upperBall;
  const neck = beam(
    [[-96, 40, -2, 27, 15], [-120, 105, -7, 25, 13.5], [-163, 178, -15, 22, 12], [-197, 245, -25, 19.5, 11.5], [-203, 305, -34, 18, 11.5], [-188, 344, -41, 17, 12], [top[0], top[1] - 30, top[2] + 2, 15, 14]],
    Z, { r: 5, pocket: [6.5, 6], from: 0.2, to: 0.84 },
  );
  const T = P.tieOuter;
  const f = less(
    6,
    melt(
      16,
      drum([0, 0, 0], X, 72, H.back + 4, H.face + 1, 7),
      neck,
      drum(top, KING, 17.5, -46, -14, 4),
      melt(10, drum(P.lowerBall, KING, 21, 25, 62, 5), cone([-92, -62, 4], [-94, -40, 2], 24, 26)),
      // the steering arm
      melt(14, beam([[-92, -30, 48, 19, 15], [-90, -40, 88, 13, 13], [T[0], T[1] + 32, T[2], 12, 12]], Y, { r: 5, pocket: [5.5, 5], from: 0.3, to: 0.72 }), drum(T, Y, 17, 18, 46, 4)),
      // the two ears of the brake calliper
      ...[1, -1].map((s) => melt(14, beam([[-92, 34 * s, -44, 18, 13], [-88, 62 * s, -78, 14, 13], [-85, 75 * s, -100, 13, 13]], X, { r: 5 }), drum([-84, 75 * s, 0], Z, 14.5, -108, -80, 4))),
    ),
    // hollows between the bolts of the bearing
    ...[90, 270].map((a) => drum(polar(62, a, 0), X, 12, H.back - 4, H.back + 9, 4)),
  );
  const forging = solid(f, [-232, -118, -122], [-58, 388, 172], 2.6);
  const taper = (at, dir, r0, r1, l) => turned([[0, 0], [r0, 0], [r1, l], [0, l]], at, dir, 28);
  return machined(
    forging,
    rod([-130, 0, 0], [-40, 0, 0], 43.5, 43.5, 72),
    rod([H.face, 0, 0], [-40, 0, 0], 71.5, 71.5, 64),
    turned([[43, 0], [48, 0], [43, 4]], [H.back - 0.2, 0, 0], X, 64),
    rod([-130, 0, 0], [H.back, 0, 0], 50, 50, 64),
    around(4, 45).map((a) => [rod(polar(H.boltR, a, -130), polar(H.boltR, a, -60), 6.6, 6.6, 20), rod(polar(H.boltR, a, -130), polar(H.boltR, a, H.back), 12.5, 12.5, 28)]),
    // lower ball joint: a blind bore, a slit and a bolt that pinches it
    rod(lowBoss(20), lowBoss(54), 9.2, 9.2, 28),
    rod(lowBoss(15), lowBoss(25.5), 40, 40, 32),
    box([-170, -110, 4.5], [-91, -72, 7.5]),
    rod([-104, -90, -40], [-104, -90, 60], 5.2, 5.2, 18),
    [1, -1].map((s) => rod([-104, -90, 6 + 17.5 * s], [-104, -90, 6 + 50 * s], 10, 10, 24)),
    // upper ball joint, the same upside down
    rod(upBoss(-41), upBoss(-10), 7.2, 7.2, 24),
    rod(upBoss(-14.5), upBoss(-4), 24, 24, 32),
    plate(rect(-60, -9, -44, -10), top, X, KING, -1.4, 1.4),
    rod([top[0] - 13.5, top[1] - 27, -90], [top[0] - 13.5, top[1] - 27, 10], 4.2, 4.2, 18),
    [1, -1].map((s) => rod([top[0] - 13.5, top[1] - 27, top[2] + 3 + 14 * s], [top[0] - 13.5, top[1] - 27, top[2] + 3 + 45 * s], 8.5, 8.5, 24)),
    // track rod end
    taper(along(T, Y, 17), Y, 7.6, 6, 32),
    rod(along(T, Y, 44.5), along(T, Y, 52), 13.5, 13.5, 28),
    rod(along(T, Y, 10), along(T, Y, 19.5), 14.5, 14.5, 28),
    // calliper ears
    [1, -1].map((s) => [rod([-84, 75 * s, -118], [-84, 75 * s, -106], 24, 24, 36), rod([-84, 75 * s, -118], [-84, 75 * s, -74], 5.6, 5.6, 18)]),
    // wheel speed sensor
    rod(polar(40, 118, -96), polar(80, 118, -96), 6.2, 6.2, 20),
  );
});
part('knucklePins', () => ({
  steel: whole(add(
    [1].map(() => bolt([-104, -90, 23.5], [-104, -90, -17], 5, { af: 15, thread: 8 })),
    nut([-104, -90, -11.6], [0, 0, -1], 5, 15, 7),
  )),
  zinc: whole(add(
    bolt([P.upperBall[0] - 13.5, P.upperBall[1] - 27, P.upperBall[2] + 17.1], [P.upperBall[0] - 13.5, P.upperBall[1] - 27, P.upperBall[2] - 21], 4, { af: 13, thread: 8 }),
    nut([P.upperBall[0] - 13.5, P.upperBall[1] - 27, P.upperBall[2] - 11.1], [0, 0, -1], 4, 13, 6),
  )),
}));

// --------------------------------------------------------------------------------------------------- Bearing, hub, disc
part('bearing', () => {
  const H = D.hub;
  const flange = Manifold.hull([...around(4, 45).map((a) => rod(polar(H.boltR, a, H.face), polar(H.boltR, a, H.face + 12), 12, 12, 24))]);
  const body = cut(
    add(flange, turned([[36, -92], [42.5, -92], [43.2, -90], [43.2, H.face], [50, H.face + 1], [50, H.face + 12], [45, H.face + 14], [45, -34], [36, -34]], [0, 0, 0], X, 72)),
    rod([-100, 0, 0], [-30, 0, 0], 39.5, 39.5, 64),
    around(4, 45).map((a) => rod(polar(H.boltR, a, -90), polar(H.boltR, a, -50), 5.6, 5.6, 18)),
  );
  return {
    steel: whole(body),
    dark: whole(add(turned([[0, -99], [31, -99], [38, -96], [39.4, -92], [39.4, -88], [37, -88], [35, -95], [0, -97]], [0, 0, 0], X, 56), turned([[29.4, -39], [39.4, -39], [39.4, -34.5], [30, -34.5]], [0, 0, 0], X, 56))),
    ball: whole(add([-46, -78].map((x) => around(15).map((a) => ball(polar(34, a, x), 5.4, 8))))),
    zinc: whole(add(around(4, 45).map((a) => bolt(polar(H.boltR, a, H.back), polar(H.boltR, a, H.face + 11.5), 6, { af: 18 })))),
  };
});
part('hub', () => {
  const H = D.hub;
  const r = H.studPcd / 2;
  const flange = cut(
    turned([[0, -87], [24, -87], [28.5, -86], [28.5, H.x0 - 4], [33, H.x0], [H.flangeR, H.x0 + 2], [H.flangeR, H.x1 - 1], [H.flangeR - 1, H.x1], [38, H.x1], [H.spigotR, H.x1], [H.spigotR, 6], [H.spigotR - 3, 9], [29, 9], [27, 2], [0, 2]], [0, 0, 0], X, 72),
    // scallops between the studs
    around(5, 90 + 36).map((a) => rod(polar(H.flangeR + 14, a, -40), polar(H.flangeR + 14, a, 10), 24, 24, 40)),
  );
  return {
    steel: whole(flange),
    dark: whole(turned([[0, 2.2], [26, 2.2], [28.6, 9], [28.2, 11], [24, 13], [0, 14]], [0, 0, 0], X, 48)),
    zinc: whole(add(around(5, 90).map((a) => add(rod(polar(r, a, H.x0 - 5), polar(r, a, H.x0), 9, 9, 20), rod(polar(r, a, H.x0 - 0.2), polar(r, a, 8), H.studR, H.studR, 20), screw(polar(r, a, 8), X, H.studR, 23), rod(polar(r, a, 30.9), polar(r, a, 34), H.studR * 0.86, H.studR * 0.7, 18))))),
  };
});
part('disc', () => {
  const B = D.disc;
  const H = D.hub;
  const r = H.studPcd / 2;
  const [a, b, t] = [B.x0, B.x1, B.plate];
  const hat = turned([[H.spigotR + 0.4, B.hatFace - B.hatT], [B.hatR - 7, B.hatFace - B.hatT], [B.hatR - 7, b - t], [B.ri, b - t], [B.r - 0.8, b - t], [B.r, b - t + 0.8], [B.r, b - 0.8], [B.r - 0.8, b], [B.ri + 3, b], [B.hatR + 3, b], [B.hatR, b + 3], [B.hatR, B.hatFace - 2], [B.hatR - 2, B.hatFace], [H.spigotR + 0.4, B.hatFace]], [0, 0, 0], X, 96);
  const inner = turned([[B.ri, a + 1], [B.ri + 1, a], [B.r - 0.8, a], [B.r, a + 0.8], [B.r, a + t - 0.8], [B.r - 0.8, a + t], [B.ri, a + t]], [0, 0, 0], X, 96);
  // curved vanes that throw the hot air outwards
  const vane = (deg) => {
    const line = Array.from({ length: 6 }, (_, i) => polar(B.ri + 2 + ((B.r - B.ri - 5) * i) / 5, deg + 13 * (i / 5) ** 1.4));
    return line.slice(1).map((q, i) => {
      const p = line[i];
      const n = unit(cross(X, between(p, q))).map((v) => v * 2.1);
      const corner = (c, s, x) => [x, c[1] + s * n[1], c[2] + s * n[2]];
      return Manifold.hull([p, q].flatMap((c) => [1, -1].flatMap((s) => [a + t - 0.5, b - t + 0.5].map((x) => corner(c, s, x)))));
    });
  };
  const raw = cut(
    add(hat, inner, around(B.vanes).map(vane)),
    around(5, 90).map((g) => rod(polar(r, g, -20), polar(r, g, 5), 7.4, 7.4, 24)),
    rod(polar(r, 126, -20), polar(r, 126, 5), 4.4, 4.4, 18),
  );
  // the swept faces are turned bright, with shallow curved grooves that clean the pads
  const groove = (x, dir, deg) => {
    const line = Array.from({ length: 7 }, (_, i) => polar(B.ri + 9 + (54 * i) / 6, deg + dir * 20 * (i / 6) ** 1.3, x));
    return bent(line, 1.7, 8);
  };
  return machined(
    raw,
    [[b - 0.5, b + 3], [a - 3, a + 0.5]].map(([x0, x1]) => turned([[B.ri + 5, x0], [B.r - 1.5, x0], [B.r - 1.5, x1], [B.ri + 5, x1]], [0, 0, 0], X, 96)),
    around(10).flatMap((g) => [groove(b + 0.2, 1, g), groove(a - 0.2, 1, g + 12)]),
  );
});
part('discScrew', () => ({ zinc: whole(cut(rod(polar(D.hub.studPcd / 2, 126, -12), polar(D.hub.studPcd / 2, 126, -0.4), 4, 7, 24), rod(polar(D.hub.studPcd / 2, 126, -4), polar(D.hub.studPcd / 2, 126, 3), 2.9, 2.9, 6))) }));

// --------------------------------------------------------------------------------------------------------------- Brakes
const PIST = [[36, -131], [-36, -131]];
part('caliper', () => {
  const outer = (p) => Math.hypot(p[1], p[2]) - 186;
  const f = less(
    5,
    melt(
      9,
      both(10, melt(12, block([-99, -92, -190], [16, 92, -109], 9), ...PIST.map(([y, z]) => drum([0, y, z], X, 25, -106, 21, 6))), outer),
      ...[1, -1].map((s) => melt(9, drum([-84, 75 * s, 0], Z, 14, -150, -106.4, 3), block([-96, 58 * s - 14, -140], [-72, 58 * s + 14, -112], 5))),
    ),
    // waist between the pistons, on both flanks
    drum([0, 0, -121], X, 8, -140, -92, 5),
    drum([0, 0, -121], X, 8, 9, 40, 5),
    // a hollow along the back
    ...[-84, 2].map((x) => cone([x, -40, -199], [x, 40, -199], 12)),
  );
  const forging = solid(f, [-112, -100, -192], [28, 100, -98], 3);
  return machined(
    forging,
    turned([[0, D.disc.x0 - 4.5], [D.disc.r + 4, D.disc.x0 - 4.5], [D.disc.r + 4, D.disc.x1 + 4.5], [0, D.disc.x1 + 4.5]], [0, 0, 0], X, 128),
    box([-70, -57, -200], [-6, 57, -90]),
    PIST.map(([y, z]) => rod([-96, y, z], [11, y, z], 19.2, 19.2, 40)),
    [1, -1].map((s) => [rod([-84, 75 * s, -220], [-84, 75 * s, -128], 10.6, 10.6, 28), rod([-84, 75 * s, -140], [-84, 75 * s, -90], 6.4, 6.4, 20), rod([-84, 75 * s, -106.1], [-84, 75 * s, -90], 24, 24, 36)]),
    [30, -30].map((y) => rod([-110, y, -169], [30, y, -169], 3.1, 3.1, 14)),
    rod([-120, 66, -150], [-98.4, 66, -150], 9, 9, 24),
    [8, -92].map((x) => rod([x, 80, -158], [x, 110, -158], 4, 4, 16)),
  );
});
part('pistons', () => ({
  chrome: whole(add(PIST.flatMap(([y, z]) => [[-94, -69.2], [9, -6.8]].map(([a, b]) => cut(rod([a, y, z], [b, y, z], 19, 19, 40), rod([b, y, z], [a + (b - a) * 0.3, y, z], 14, 14, 32)))))),
}));
part('pads', () => {
  const shape = (g) => hull([[-44, 0, 8 - g], [44, 0, 8 - g], [-50, 38, 6 - g], [50, 38, 6 - g]], 16);
  const lay = (s, x0, x1) => axes(s.extrude(x1 - x0), Y, [0, 0, -1], [-1, 0, 0], [x1, 0, -113]);
  const slot = [box([-80, -1.5, -200], [10, 1.5, -90])];
  const pinHoles = [30, -30].map((y) => rod([-110, y, -169], [30, y, -169], 3.2, 3.2, 14));
  const ears = [30, -30].map((y) => disc(9, y, 55, 20));
  const plateOf = (x0, x1) => cut(lay(shape(0), x0, x1).add(add(ears.map((e) => lay(e, x0, x1)))), pinHoles);
  return {
    pad: whole(add(cut(lay(shape(1.5), D.disc.x0 - 11, D.disc.x0 - 0.3), slot), cut(lay(shape(1.5), D.disc.x1 + 0.3, D.disc.x1 + 11), slot))),
    paint: whole(add(plateOf(D.disc.x0 - 16.5, D.disc.x0 - 11), plateOf(D.disc.x1 + 11, D.disc.x1 + 16.5))),
    zinc: whole(add([30, -30].map((y) => add(rod([-104, y, -169], [17, y, -169], 3, 3, 14), rod([15, y, -169], [18.5, y, -169], 4.6, 4.6, 16))))),
    stainless: whole(add(box([-60, -34, -176.6], [-16, 34, -175.2]), [30, -30].map((y) => box([-60, y - 4, -176], [-16, y + 4, -172.2])))),
  };
});
part('caliperBolts', () => ({
  zinc: whole(add([1, -1].map((s) => bolt([-84, 75 * s, -128], [-84, 75 * s, -80], 5.5, { af: 16 })))),
}));
part('caliperFittings', () => ({
  // the pipe that takes the oil across the disc, the two bleed screws
  steel: whole(add(pipe([[-90, -86, -142], [-92, -101, -148], [-78, -104, -163], [-38, -100, -176], [-4, -104, -163], [6, -101, -148], [6, -86, -142]], 2.6, 1, { n: 12, step: 8 }), [[-91.5, -148], [6, -148]].map(([x, z]) => axes(disc(5.6, 0, 0, 6).extrude(9), X, [0, 0, -1], [0, 1, 0], [x, -101, z])))),
  zinc: whole(add([8, -92].map((x) => add(rod([x, 82, -158], [x, 92, -158], 3.9, 3.9, 12), axes(disc(5, 0, 0, 6).extrude(5), X, [0, 0, -1], [0, 1, 0], [x, 92, -158]), rod([x, 97, -158], [x, 101, -158], 2.6, 2.6, 12))))),
  rubber: whole(add([8, -92].map((x) => rod([x, 100, -158], [x, 108, -158], 4.4, 3.4, 14)))),
}));

// ---------------------------------------------------------------------------------------------------------- Lower arm
part('lowerArm', () => {
  const [F, R, B, K] = [P.lowerFront, P.lowerRear, P.lowerBall, P.damperLow];
  const legs = [
    beam([[B[0] - 8, B[1] - 2, B[2] + 1, 20, 14], [-150, -133, 26, 18, 13.5], [-250, -131, 56, 16, 13.5], [-350, -127, 78, 15, 13.5], [F[0], F[1], F[2], 17, 13]], Z, { r: 5, pocket: [5.5, 8], from: 0.18, to: 0.84 }),
    beam([[B[0] - 8, B[1] - 2, B[2] - 1, 20, 14], [-150, -133, -26, 18, 13.5], [-250, -132, -84, 17, 14], [-350, -129, -143, 17, 14], [R[0], R[1], R[2], 18, 13.5]], Z, { r: 5, pocket: [5.5, 8], from: 0.18, to: 0.84 }),
  ];
  // the web between the legs, under the shock absorber
  const inside = (p) => {
    const zf = 6 + ((-82 - p[0]) / 368) * 84;
    const zr = 6 - ((-82 - p[0]) / 368) * 196;
    return Math.max(p[2] - zf, zr - p[2], -302 - p[0], p[0] + 100, Math.abs(p[1] + 134) - 6);
  };
  const cheek = (s) => melt(12, drum([K[0], K[1], K[2]], [0, 0, s], 19, 19.5, 31, 3), beam([[K[0], K[1] - 4, K[2] + 25 * s, 18, 5.5], [K[0], K[1] - 38, K[2] + 25 * s, 30, 5.5]], X, { r: 3 }));
  const L = P.linkLow;
  const f = less(
    7,
    melt(
      14,
      ...legs,
      inside,
      drum(B, KING, 22, -22, 17, 5),
      drum(F, Z, 25, -19, 19, 3),
      drum(R, Z, 27, -21, 21, 3),
      cheek(1), cheek(-1),
      // the lug of the anti-roll bar's link
      melt(10, drum(L, X, 12, -28, -14, 3), beam([[L[0] - 21, L[1] - 6, L[2], 11, 6.5], [L[0] - 21, L[1] - 40, L[2] - 6, 17, 7]], Z, { r: 3 })),
    ),
    drum([-168, -134, -4], Y, 17, -30, 30, 3),
  );
  const forging = solid(f, [-482, -160, -222], [-54, -64, 122], 2.6);
  return machined(
    forging,
    rod([F[0], F[1], F[2] - 40], [F[0], F[1], F[2] + 40], 21, 21, 40),
    rod([R[0], R[1], R[2] - 40], [R[0], R[1], R[2] + 40], 23, 23, 40),
    [[F, 18.6, 27], [R, 20.6, 29]].flatMap(([q, h, r]) => [1, -1].map((s) => rod([q[0], q[1], q[2] + s * h], [q[0], q[1], q[2] + s * (h + 12)], r, r, 40))),
    turned([[0, -17], [14, -17], [16, -8], [16, 30], [0, 30]], B, KING, 36),
    rod(along(B, KING, 16.6), along(B, KING, 26), 30, 30, 36),
    rod([K[0], K[1], K[2] - 50], [K[0], K[1], K[2] + 50], 7.2, 7.2, 24),
    box([K[0] - 32, K[1] - 27, K[2] - 19], [K[0] + 32, K[1] + 40, K[2] + 19]),
    [1, -1].map((s) => rod([K[0], K[1], K[2] + 30.6 * s], [K[0], K[1], K[2] + 45 * s], 15, 15, 32)),
    rod([L[0] - 40, L[1], L[2]], [L[0], L[1], L[2]], 5.2, 5.2, 18),
    [[-13.9, 0], [-45, -28.4]].map(([a, b]) => rod([L[0] + a, L[1], L[2]], [L[0] + b, L[1], L[2]], 10.5, 10.5, 24)),
  );
});
const joined = (list) => list.reduce((o, g) => { for (const [k, s] of Object.entries(g)) o[k] = o[k] ? add(o[k], s) : s; return o; }, {});
const finish = (o) => Object.fromEntries(Object.entries(o).map(([k, s]) => [k, whole(s)]));
part('lowerBushes', () => finish(joined([bush(P.lowerFront, 20.9, 11.5, 19, 22, 6.4), bush(P.lowerRear, 22.9, 11.5, 21, 24, 6.4)])));
part('lowerBolts', () => ({ zinc: whole(add([[P.lowerFront, 28.2], [P.lowerRear, 30.2]].map(([q, h]) => add(bolt([q[0], q[1], q[2] + h], [q[0], q[1], q[2] - h - 14], 6, { af: 18, thread: 12 }), nut([q[0], q[1], q[2] - h], [0, 0, -1], 6, 18, 10))))) }));
part('lowerBallJoint', () => {
  const B = P.lowerBall;
  return {
    steel: whole(turned([[0, -11], [7.5, -10.7], [11.5, -6.5], [13.2, 0], [11.5, 6.5], [8.6, 10.2], [8.6, 27], [9, 30], [9, 40], [7.6, 41], [7.6, 46], [9, 47], [9, 53], [0, 53]], B, KING, 36)),
    pad: whole(cut(turned([[0, -16.8], [13.8, -16.8], [15.8, -8], [15.8, 9], [0, 9]], B, KING, 36), ball(B, 13.3, 36), rod(B, along(B, KING, 20), 12, 14, 32))),
    rubber: whole(boot(along(B, KING, 9.4), KING, 15.7, 11.4, 16)),
  };
});

// ---------------------------------------------------------------------------------------------------------- Upper arm
part('upperArm', () => {
  const [F, R, B] = [P.upperFront, P.upperRear, P.upperBall];
  const legs = [
    beam([[B[0] - 6, B[1] + 3, B[2] + 3, 14, 11], [-200, 389, -10, 13, 11], [-258, 383, 40, 12, 11], [-328, 370, 66, 11.5, 11], [F[0], F[1], F[2], 13, 11]], Z, { r: 4.5, pocket: [4.5, 6.5], from: 0.16, to: 0.86 }),
    beam([[B[0] - 6, B[1] + 3, B[2] - 3, 14, 11], [-200, 388, -77, 13, 11], [-258, 381, -122, 12, 11], [-328, 366, -150, 11.5, 11], [R[0], R[1], R[2], 13, 11]], Z, { r: 4.5, pocket: [4.5, 6.5], from: 0.16, to: 0.86 }),
  ];
  const f = melt(12, ...legs, melt(8, beam([[-196, 390, -80, 9, 6], [-206, 390, -44, 9, 6], [-196, 390, -8, 9, 6]], X, { r: 3 })), drum(B, KING, 20, -8, 17, 4), drum(F, Z, 18, -16, 16, 3), drum(R, Z, 18, -16, 16, 3));
  const forging = solid(f, [-444, 322, -186], [-132, 412, 96], 2.4);
  return machined(
    forging,
    [F, R].flatMap((q) => [rod([q[0], q[1], q[2] - 40], [q[0], q[1], q[2] + 40], 14.5, 14.5, 36), ...[1, -1].map((s) => rod([q[0], q[1], q[2] + 15.6 * s], [q[0], q[1], q[2] + 28 * s], 20, 20, 36))]),
    turned([[0, -20], [13, -20], [13, 8], [11, 13], [0, 13]], B, KING, 32),
    rod(along(B, KING, -20), along(B, KING, -7.4), 26, 26, 32),
    rod(along(B, KING, 16.4), along(B, KING, 26), 14, 14, 32),
  );
});
part('upperBushes', () => finish(joined([P.upperFront, P.upperRear].map((q) => bush(q, 14.4, 8.5, 16, 19, 5.3)))));
part('upperBolts', () => ({ zinc: whole(add([P.upperFront, P.upperRear].map((q) => add(bolt([q[0], q[1], q[2] + 25.3], [q[0], q[1], q[2] - 37], 5, { af: 15, thread: 10 }), nut([q[0], q[1], q[2] - 25.3], [0, 0, -1], 5, 15, 8))))) }));
part('upperBallJoint', () => {
  const B = P.upperBall;
  const down = KING.map((v) => -v);
  return {
    steel: whole(turned([[0, -9], [6, -8.7], [9.4, -5.5], [10.8, 0], [9.4, 5.5], [6.8, 8.6], [6.8, 19], [7.1, 21], [7.1, 25], [6, 26], [6, 30], [7.1, 31], [7.1, 39.5], [0, 39.5]], B, down, 32)),
    pad: whole(cut(turned([[0, -12.6], [10.8, -12.6], [12.8, -7.6], [12.8, 6.6], [0, 6.6]], B, down, 32), ball(B, 10.9, 32), rod(B, along(B, down, 16), 10, 12, 28))),
    rubber: whole(boot(along(B, down, 6.8), down, 12.8, 8.8, 7.6)),
  };
});

// ---------------------------------------------------------------------------------------- Spring and shock absorber
const LOW = P.damperLow;
const E = between(P.damperLow, P.damperTop);
const LEN = Math.hypot(...P.damperTop.map((v, i) => v - P.damperLow[i]));
const s = (v) => along(LOW, E, v);
/** Outwards and square to the shock absorber. */
const OUT = cross(E, Z);
const S = D.spring;
part('damper', () => {
  const r = D.damper.tubeR;
  const thread = [[22, 214]];
  for (let y = 224; y <= 352; y += 4.5) thread.push([r - 0.2, y], [r + 1.6, y + 1.8], [r + 1.6, y + 2.7]);
  const body = add(
    cut(rod([LOW[0], LOW[1], LOW[2] - 17], [LOW[0], LOW[1], LOW[2] + 17], 21, 21, 44), rod([LOW[0], LOW[1], LOW[2] - 30], [LOW[0], LOW[1], LOW[2] + 30], 15, 15, 36)),
    turned([[0, 18.5], [15, 18.5], [18, 24], [r - 1, 34], [r, 38], [r, 214], [0, 214]], LOW, E, 44),
  );
  const sleeve = turned([[0, 212], [r + 0.4, 212], ...thread.slice(1), [r, 356], [r, 389], [r - 2, 393], [0, 393]], LOW, E, 26);
  const collar = (a, b, R) => cut(turned([[r - 1, a], [R - 1.2, a], [R, a + 1.2], [R, b - 1.2], [R - 1.2, b], [r - 1, b]], LOW, E, 48), around(8).map((d) => { const [c, n] = [Math.cos((d * Math.PI) / 180), Math.sin((d * Math.PI) / 180)]; const o = OUT.map((v, i) => v * c + Z[i] * n); return rod(along(along(LOW, E, a - 1), o, R + 1), along(along(LOW, E, b + 1), o, R + 1), 4, 4, 12); }));
  const seat = turned([[r - 1, 318], [44, 318], [55, 326.5], [56, 328], [56, 330], [38.2, 330], [37.6, 337], [r - 1, 337]], LOW, E, 56);
  const eye = bush(LOW, 14.9, 10, 15, 18.4, 7.3);
  return {
    dark: whole(cut(body, rod(s(60), s(260), 22.5, 22.5, 40))),
    zinc: whole(cut(sleeve, rod(s(200), s(384), 22.5, 22.5, 40), rod(s(380), s(400), 11.3, 11.3, 28))),
    anodised: whole(add(collar(302, 312, 38), collar(313, 319, 38), seat)),
    rubber: whole(eye.rubber),
    steel: whole(eye.steel),
  };
});
part('damperRod', () => {
  const r = D.damper.rodR;
  return {
    chrome: whole(turned([[0, 238], [r, 238], [r, 546.5], [7, 547.5], [7, 586], [0, 586]], LOW, E, 32)),
    dark: whole(turned([[0, 226], [21, 226], [22.4, 228], [22.4, 238], [21, 240], [0, 240]], LOW, E, 36)),
    foam: whole(turned([[r + 0.4, 484], [17, 484], [21, 490], [18.5, 498], [23, 505], [20, 513], [25, 521], [25, 543], [r + 0.4, 543]], LOW, E, 36)),
    zinc: whole(add(nut(s(580), E, 6.9, 22, 10), rod(s(585), s(594), 6.6, 6.2, 20))),
  };
});
part('spring', () => {
  const [R, w, n] = [S.D / 2, S.d / 2, S.turns];
  const [a, b] = [S.s0 + w - 0.5, S.s1 - w + 0.5];
  // closed ends: three quarters of a turn lie nearly flat, then the spring opens
  const end = 0.8;
  const total = n + 2 * end;
  const flat = S.d + 0.6;
  const p = (b - a - 2 * end * flat) / n;
  const height = (t) => (t < end ? t * flat : t < end + n ? end * flat + (t - end) * p : end * flat + n * p + (t - end - n) * flat);
  const line = [];
  const k = 32;
  for (let i = 0; i <= Math.ceil(total * k); i++) {
    const t = Math.min(total, i / k);
    const g = t * 2 * Math.PI;
    const h = (height(t - 0.12) + height(t) + height(t + 0.12)) / 3;
    line.push(s(a + (t < 0.12 || t > total - 0.12 ? height(t) : h)).map((v, j) => v + R * (OUT[j] * Math.cos(g) + Z[j] * Math.sin(g))));
  }
  const wire = bent(line, w, 14);
  // the ends are ground flat
  return { spring: whole(cut(wire, rod(s(S.s0 - 20), s(S.s0), 90, 90, 24), rod(s(S.s1), s(S.s1 + 20), 90, 90, 24)), 0.02) };
});
part('topMount', () => ({
  dark: whole(cut(turned([[8, 548], [57, 548], [58, 550], [58, 552.5], [46, 555], [40, 562], [40, 570], [60, 570], [60, 575], [8, 575]], LOW, E, 56), around(3, 60).map((d) => { const o = OUT.map((v, i) => v * Math.cos((d * Math.PI) / 180) + Z[i] * Math.sin((d * Math.PI) / 180)); return rod(along(s(560), o, 50), along(s(580), o, 50), 3.6, 3.6, 14); }))),
  rubber: whole(add(turned([[30, 545], [57, 545], [57, 548.2], [30, 548.2]], LOW, E, 56), turned([[8.2, 574.5], [27, 574.5], [25, 580], [8.2, 580]], LOW, E, 40))),
  zinc: whole(add(around(3, 60).map((d) => { const o = OUT.map((v, i) => v * Math.cos((d * Math.PI) / 180) + Z[i] * Math.sin((d * Math.PI) / 180)); return add(rod(along(s(567), o, 50), along(s(602), o, 50), 4, 4, 16), rod(along(s(566), o, 50), along(s(570), o, 50), 7, 7, 18), nut(along(s(583.2), o, 50), E, 4, 13, 7)); }))),
}));
part('damperBolt', () => ({ zinc: whole(add(bolt([LOW[0], LOW[1], LOW[2] + 30.8], [LOW[0], LOW[1], LOW[2] - 47], 7, { af: 21, thread: 14 }), nut([LOW[0], LOW[1], LOW[2] - 30.8], [0, 0, -1], 7, 21, 11))) }));

// ------------------------------------------------------------------------------------------------------------ Steering
part('tieRod', () => {
  const [T, I] = [P.tieOuter, P.tieInner];
  const d = between(T, I);
  const l = Math.hypot(...T.map((v, i) => v - I[i]));
  const housing = cut(add(turned([[0, -14.5], [12, -14.5], [15, -12], [15.5, 0], [14.5, 10], [0, 10]], T, Y, 32), rod(along(T, d, 8), along(T, d, 52), 10.5, 9.5, 24), rod(along(T, d, 50), along(T, d, 62), 9.5, 9.5, 24)), ball(T, 11.3, 28), rod(T, along(T, Y, 20), 10, 11.5, 28));
  return {
    dark: whole(housing),
    steel: whole(add(turned([[0, -10], [6, -9.3], [9.5, -5.5], [11, 0], [9.5, 5.5], [6.2, 9], [6.2, 17], [7.5, 17.4], [6, 48.5], [0, 48.5]], T, Y, 28), rod(along(T, Y, 48), along(T, Y, 58), 5, 5, 18), nut(along(T, Y, 44.6), Y, 5.2, 16, 9))),
    zinc: whole(add(screw(along(T, d, 60), d, 6.6, 50, 2.5, 16), nut(along(T, d, 63), d, 6.4, 20, 9), rod(along(T, d, 109), along(T, d, l - 9), 7.6, 7.6, 24), ball(I, 10, 24))),
    rubber: whole(boot(along(T, Y, 9.6), Y, 14.6, 9, 9.4)),
  };
});
const RACK = { y: P.tieInner[1], z: P.tieInner[2], end: -468, r: 24 };
part('rackBar', () => {
  const at = [0, RACK.y, RACK.z];
  return { steel: whole(cut(turned([[0, -572], [12.5, -572], [12.5, -458], [13, -457], [13.4, -434], [12.6, -432], [0, -432]], at, X, 32), ball(P.tieInner, 10.2, 24), rod(P.tieInner, along(P.tieInner, X, 12), 8.4, 12, 24), Array.from({ length: 1 }, (_, i) => axes(hull([[-1.5, 0, 0.4], [1.5, 0, 0.4], [-3.2, 6, 0.4], [3.2, 6, 0.4]], 6).extrude(40), X, Y, Z, [-565 - 8 * i, RACK.y + 9.5, RACK.z - 20])))) };
});
part('rack', () => {
  const at = [0, RACK.y, RACK.z];
  const tube = turned([[0, -652], [20, -652], [22, -650], [22, -500], [RACK.r, -499], [RACK.r, -478], [22, -477], [22, RACK.end], [19.5, RACK.end], [19.5, -540], [13.2, -544], [13.2, -646], [0, -646]], at, X, 40);
  return {
    cast: whole(tube),
    zinc: whole(add([-488].map((x) => add([1, -1].map((q) => add(bolt([x, RACK.y + 8, RACK.z + 33 * q], [x, -106, RACK.z + 33 * q], 4, { af: 13 })))))),),
    paint: whole(cut(axes(cut2(sum2(disc(28.5, 0, 0, 40), rect(-42, 42, -22, 5.5, 3)), disc(24.1, 0, 0, 40), rect(-24.1, 24.1, -40, 0)).extrude(16), [0, 0, 1], Y, [-1, 0, 0], [-480, RACK.y, RACK.z]), [1, -1].map((q) => rod([-488, 0, RACK.z + 33 * q], [-488, -120, RACK.z + 33 * q], 4.4, 4.4, 16)))),
  };
});
/** Drawn between the rack's housing and a groove on the rod; the app stretches it along x with the rack. */
part('bellows', () => {
  const pts = [[21.8, 0], [24, 0], [24, 8], [22, 9]];
  for (let i = 0; i < 9; i++) pts.push([23 - i * 0.35, 12 + i * 9], [18 - i * 0.3, 16.5 + i * 9]);
  pts.push([9.4, 94], [9.4, 102], [7.8, 102], [7.8, 93]);
  for (let i = 8; i >= 0; i--) pts.push([16.6 - i * 0.3, 16.5 + i * 9], [21.5 - i * 0.35, 12 + i * 9]);
  return { rubber: whole(turned(pts, [RACK.end - 8, RACK.y, RACK.z], X, 26), 0.08) };
});

// ------------------------------------------------------------------------------------------------------- Anti-roll bar
part('antiRollBar', () => {
  const T = P.linkTop;
  const x = T[0] - 21;
  const eye = cut(add(plate(hull([[0, 0, 13], [-34, -3, 10]], 28), [x, T[1], T[2]], Z, Y, -4.5, 4.5), Manifold.hull([plate(disc(10, -30, -2.6, 24), [x, T[1], T[2]], Z, Y, -4.5, 4.5), rod([x, 39.5, -186], [x, 39.2, -189], 11.5, 11.5, 24)])), rod([x - 20, T[1], T[2]], [x + 20, T[1], T[2]], 5.2, 5.2, 18));
  return { paint: whole(add(eye, bent(smooth([[x, 39.4, -186], [x - 1, 36.5, -215], [x - 7, 33, -243], [x - 22, 30.8, -262], [x - 48, 30, -270], [x - 80, 30, -270], [-640, 30, -270]], 8), 11.5, 20))) };
});
part('dropLink', () => {
  const [A, B] = [P.linkLow, P.linkTop];
  const cup = (q) => add(rod([q[0] - 7, q[1], q[2]], [q[0] + 8, q[1], q[2]], 11.5, 11.5, 28), rod([q[0] + 8, q[1], q[2]], [q[0] + 10, q[1], q[2]], 11.5, 9, 28));
  const stud = (q) => add(rod([q[0] - 6, q[1], q[2]], [q[0] - 12, q[1], q[2]], 6, 5.6, 20), rod([q[0] - 12, q[1], q[2]], [q[0] - 14, q[1], q[2]], 9, 9, 20), rod([q[0] - 14, q[1], q[2]], [q[0] - 40, q[1], q[2]], 5, 5, 18));
  return {
    dark: whole(add(cup(A), cup(B), rod(along(A, Y, 9), along(B, Y, -9), 5.5, 5.5, 20))),
    rubber: whole(add([A, B].map((q) => turned([[0, 6.9], [10.6, 6.9], [10.8, 8.4], [8.6, 10.8], [7.6, 12], [0, 12]], q, [-1, 0, 0], 26)))),
    zinc: whole(add(stud(A), stud(B), nut([A[0] - 28.5, A[1], A[2]], [-1, 0, 0], 5, 15, 8), nut([B[0] - 25.6, B[1], B[2]], [-1, 0, 0], 5, 15, 8))),
  };
});

// ------------------------------------------------------------------------------------------ The body's side of the joints
part('frame', () => {
  // a hollow section with rounded corners
  const tube = (x0, x1, y0, y1, z0, z1, axis) => {
    const [lo, hi] = [[x0, y0, z0], [x1, y1, z1]];
    const [i, j] = [(axis + 1) % 3, (axis + 2) % 3];
    const dir = (k) => [0, 1, 2].map((q) => (q === k ? 1 : 0));
    const at = dir(axis).map((v) => v * lo[axis]);
    return axes(cut2(rect(lo[i], hi[i], lo[j], hi[j], 7), rect(lo[i] + 3, hi[i] - 3, lo[j] + 3, hi[j] - 3, 4)).extrude(hi[axis] - lo[axis]), dir(i), dir(j), dir(axis), at);
  };
  const [F, R, U, V] = [P.lowerFront, P.lowerRear, P.upperFront, P.upperRear];
  // an ear for a bush, seen along z: round at the bolt, square at the tube
  const ear = (q, r, x, y0, y1, z0, z1, hole) => cut((hull([[q[0], q[1], r], [x + 4, y0 + 4, 4], [x + 4, y1 - 4, 4]], 28)).extrude(z1 - z0).translate([0, 0, z0]), rod([q[0], q[1], z0 - 1], [q[0], q[1], z1 + 1], hole, hole, 20));
  const pair = (q, r, x, y0, y1, h, hole) => [ear(q, r, x, y0, y1, q[2] + h, q[2] + h + 6, hole), ear(q, r, x, y0, y1, q[2] - h - 6, q[2] - h, hole)];
  const post = (z) => tube(-505, -471, -101, 480, z - 17, z + 17, 1);
  const topAt = s(577);
  const topPlate = plate(hull([[0, 0, 66], ...[[-150, 92], [-150, -138]].map(([u, w]) => [u, w + 0, 16])], 40), topAt, OUT, Z, -6.2, 1.8);
  const upTo = (z) => Manifold.hull([box([-505, 470, z - 17], [-471, 480, z + 17]), plate(rect(-172, -140, z + 25 - 17, z + 25 + 17), topAt, OUT, Z, -1, 0.5)]);
  const gusset = (z) => Manifold.hull([box([-472, 440, z - 2], [-471, 444, z + 2]), plate(rect(-140, -139, z + 23, z + 27), topAt, OUT, Z, -1, 0), plate(rect(-72, -70, z + 23, z + 27), topAt, OUT, Z, -1, 0)]);
  const welded = add(
    tube(-522, -482, -150, -100, -236, 166, 2),
    axes(rect(-522, -482, -150, -100, 7).extrude(3), X, Y, Z, [0, 0, 163.2]), axes(rect(-522, -482, -150, -100, 7).extrude(3), X, Y, Z, [0, 0, -236.2]),
    pair(F, 20, -486, -148, -104, 22.2, 6.6), pair(R, 21, -486, -149, -102, 24.2, 6.6),
    post(70), post(-160),
    pair(U, 15, -475, 328, 374, 19.2, 5.5), pair(V, 15, -475, 321, 367, 19.2, 5.5),
    upTo(70), upTo(-160), gusset(70), gusset(-160), topPlate,
    tube(-500, -476, 180, 206, -146, 56, 2),
    // arm and saddle of the anti-roll bar
    tube(-503, -473, 15, 45, -240, -174, 2), box([-520, -8, -250], [-456, 68, -238]),
  );
  return {
    paint: whole(cut(
      welded,
      rod(s(560), s(600), 31, 31, 48),
      around(3, 60).map((d) => { const o = OUT.map((v, i) => v * Math.cos((d * Math.PI) / 180) + Z[i] * Math.sin((d * Math.PI) / 180)); return rod(along(s(560), o, 50), along(s(600), o, 50), 4.6, 4.6, 16); }),
      [1, -1].map((q) => rod([-488, 30 + 28 * q, -260], [-488, 30 + 28 * q, -230], 4.4, 4.4, 16)),
    )),
  };
});
part('barClamp', () => ({
  rubber: whole(cut(axes(sum2(disc(18.5, 0, 0, 36), rect(-18.5, 18.5, 0, 20)).extrude(30), Y, Z, X, [-503, 30, -270]), rod([-560, 30, -270], [-400, 30, -270], 11.6, 11.6, 28))),
  steel: whole(cut(axes(sum2(cut2(sum2(disc(21.8, 0, 0, 40), rect(-21.8, 21.8, 0, 19.5)), disc(18.6, 0, 0, 40), rect(-18.6, 18.6, 0, 30)), rect(20, 40, 16.4, 19.8), rect(-40, -20, 16.4, 19.8)).extrude(24), Y, Z, X, [-500, 30, -270]), [1, -1].map((q) => rod([-488, 30 + 28 * q, -260], [-488, 30 + 28 * q, -230], 4.4, 4.4, 16)))),
  zinc: whole(add([1, -1].map((q) => bolt([-488, 30 + 28 * q, -253.8], [-488, 30 + 28 * q, -226], 4, { af: 13 })))),
}));

// ------------------------------------------------------------------------------------------------------- Brake hose ends
part('lines', () => {
  const [C, B] = [D.hose.clip, D.hose.body];
  const CLIP = unit([-14, 30, 20]);
  // along the knuckle: the brake hose and the cable of the wheel speed sensor, held by a clip on the neck
  const hose = smooth([[-108, 66, -150], [-122, 78, -146], [-142, 108, -128], [-168, 152, -92], C], 9);
  const cable = smooth([polar(82, 118, -96), polar(97, 119, -100), [-120, 104, -72], [-146, 140, -60], [C[0] + 6, C[1] - 13, C[2]]], 9);
  return {
    rubber: whole(add(bent(hose, 5, 12), bent(cable, 2.6, 10))),
    zinc: whole(add(rod([-109, 66, -150], [-98.6, 66, -150], 8, 8, 20), hex([-109, 66, -150], [-1, 0, 0], 12, 6), bent([C, [C[0] - 8, C[1] + 4.6, C[2] - 11.6]], 6.6, 14))),
    dark: whole(add(rod(polar(52, 118, -96), polar(73, 118, -96), 6, 6, 18), rod(polar(72.6, 118, -96), polar(84, 118, -96), 8, 6.5, 18))),
    // a clip on the back of the neck holds both
    steel: whole(cut(Manifold.hull([rod(along(C, CLIP, -5), along(C, CLIP, 5), 8.5, 8.5, 20), rod(along([C[0] + 6, C[1] - 13, C[2]], CLIP, -5), along([C[0] + 6, C[1] - 13, C[2]], CLIP, 5), 6, 6, 18), box([C[0] - 2, C[1] - 12, C[2] + 9], [C[0] + 12, C[1] + 2, C[2] + 22])]), rod(along(C, CLIP, -9), along(C, CLIP, 9), 5, 5, 16))),
    bracket: whole(add(box([B[0] - 1, B[1] - 14, B[2] - 5], [B[0] + 16, B[1] - 10, B[2] + 27]), nut([B[0] + 8, B[1] - 10, B[2] + 3], Y, 5, 14, 7), rod([B[0] + 8, B[1] - 34, B[2] + 3], [B[0] + 8, B[1] - 4, B[2] + 3], 4, 4, 14))),
  };
});

// ------------------------------------------------------------------------------------------------------------- Clearances
if (check) {
  const { clearances } = await import('./car-suspension/check.mjs');
  clearances(parts, D);
  process.exit();
}

// ------------------------------------------------------------------------------------------------------------- Output
const doc = new Document();
const buffer = doc.createBuffer();
const scene = doc.createScene();
let sum = 0;
const names = { rough: 'forged', cut: 'cut' };
for (const [id, list] of Object.entries(parts)) {
  const made = [];
  for (const [surface, spec] of Object.entries(list)) {
    if (surface === 'solid') continue;
    const m = light(spec);
    if (!m.index.length) continue;
    const accessor = (type, array) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
    const prim = doc.createPrimitive().setAttribute('POSITION', accessor('VEC3', m.position)).setAttribute('NORMAL', accessor('VEC3', m.normal)).setIndices(accessor('SCALAR', m.index));
    const name = `${id}-${names[surface] ?? surface}`;
    scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim)));
    made.push(`${surface} ${m.index.length / 3}`);
    sum += m.index.length / 3;
  }
  console.log(`${id}: ${made.join(', ')}${list.solid ? ` · bodies ${list.solid.decompose().length}, ${(list.solid.volume() / 1000).toFixed(0)} cm³` : ''}`);
}
const out = 'public/models/car-suspension.glb';
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'high', quantizePosition: 14, quantizeNormal: 8 }));
await io.write(out, doc);
console.log(`${out}: ${sum} triangles, ${(statSync(out).size / 1024).toFixed(0)} KB`);
