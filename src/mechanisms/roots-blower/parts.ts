/**
 * Parts of the engine-driven supercharger. Standing still: the casing, its end plates, the gear cover with the snout,
 * the adapter, the scoop with its throttles and the bolts. Turning: the drive rotor with its timing gear, the input shaft
 * and the pulley; the driven rotor with its gear.
 *
 * Intended contacts: the timing gears on their flanks; the bearings on their seats and in their bores; the seals on
 * the shafts; the pins of the input shaft in the drive gear. The two rotors never touch each other or the casing.
 */
import * as THREE from 'three';
import type { LText, PartBuildContext, PartDef } from '../../core/types';
import { cageSpeedRatio, lobeProfile } from '../../core/engineering';
import { gearOutline, type Pt } from '../../core/involute';
import { circlePath, creased, hexBolt, merge, revolve, ringProfile, shapeFromPoints, steppedShaft } from '../../three/geom';
import { anodisedAluminium, blackSteel, castAluminium, gasket, machinedAluminium, polishedAluminium } from '../common/metals';
import { helicalGear } from '../helical-bevel/geometry';
import { A, BRG_FRONT, BRG_REAR, CASE, COVER, DISPLACEMENT, GEAR, HAT, INPUT, PLATE, PULLEY, pulleyPd, ROTOR, SNOUT, X_DRIVE } from './params';
import { scoopSection, scoopShell } from './scoop';
import { arcPts, band, capScrew, DEG, onBoth, plate, rrect, slab, stadium, sweepRound, web } from './shapes';

const L = (bg: string, en: string): LText => ({ bg, en });
type V3 = [number, number, number];

function meshes(list: [THREE.BufferGeometry[], THREE.Material][]): THREE.Group {
  const g = new THREE.Group();
  for (const [geos, m] of list) if (geos.length) g.add(new THREE.Mesh(merge(geos), m));
  return g;
}

const ring = (ri: number, ro: number, z0: number, z1: number, x = 0, c = 0.5, seg = 64): THREE.BufferGeometry => revolve(ringProfile(ri, ro, z0, z1, c), seg).translate(x, 0, 0);
/** A solid turned from a closed profile whose small steps read as one round surface. */
const turned = (profile: Pt[], seg = 44): THREE.BufferGeometry => creased(revolve(profile, seg), 38);
const mirror = (p: Pt[]): Pt[] => p.map(([x, y]) => [-x, y] as Pt).reverse();

// ------------------------------------------------------------------ Casing

const FLANGE_SCREWS: Pt[] = [-72, -36, 0, 36, 72].flatMap((d) => [1, -1].map((s) => [s * (X_DRIVE + CASE.screwR * Math.cos(d * DEG)), CASE.screwR * Math.sin(d * DEG)] as Pt));
/** The ears round the flange screws, from z0 to z1. */
const lugs = (z0: number, z1: number): THREE.BufferGeometry[] => FLANGE_SCREWS.map(([x, y]) => {
  const s = new THREE.Shape();
  s.absarc(x, y, CASE.lugR, 0, 2 * Math.PI, false);
  return slab(s, z0, z1, 1.2, 9);
});

/** The arc of a bore from angle a0 to a1 (degrees), round the axis on side s. */
const boreArc = (s: number, a0: number, a1: number, n: number): Pt[] => arcPts(s * X_DRIVE, 0, CASE.bore, a0, a1, n);
/** Angle where the bore of the drive rotor reaches x, degrees. */
const boreAngle = (x: number): number => Math.acos((x - X_DRIVE) / CASE.bore) / DEG;

/** Right half of the outside of the barrel, from the foot up to the top. */
const barrelSide = (): Pt[] => [[84, -70], [80, -64], ...arcPts(X_DRIVE, 0, CASE.wall, -57, 78, 34), [60, 71]];

/** A rib round one side of the barrel: it runs down into the foot. */
function barrelRib(z: number, s: number): THREE.BufferGeometry {
  const pts: Pt[] = [[80, -69], [CASE.footX - 5, -69], [CASE.footX - 6.5, -60], ...arcPts(X_DRIVE, 0, CASE.ribR, -14, 70, 22), [62, 71], [58, 66], ...arcPts(X_DRIVE, 0, 63, 70, -55, 20)];
  return slab(shapeFromPoints(s > 0 ? pts : mirror(pts)), z - 4, z + 4, 2, 8);
}

function casing({ materials: m }: PartBuildContext): THREE.Object3D {
  const { windowX: w, windowZ: zw, half, bar } = CASE;
  const side = barrelSide();
  const cusp = boreAngle(0);
  const closed = shapeFromPoints([...side, ...mirror(side)]);
  closed.holes.push(new THREE.Path([...boreArc(1, cusp, -cusp, 60), ...boreArc(-1, cusp - 180, -180 - cusp, 60).slice(1, -1)].map(([x, y]) => new THREE.Vector2(x, y))));
  // Between the windows the casing is two separate walls round the rotors, with a bar across the inlet.
  const edge = boreAngle(w);
  const wall: Pt[] = [...side, [w, 71], ...boreArc(1, edge, -edge, 60), [w, -70]];
  const across: Pt[] = [[w, 71], [-w, 71], ...boreArc(-1, 180 - edge, 180 - cusp, 14), ...boreArc(1, cusp, edge, 14).slice(1)];
  const window = (z0: number, z1: number): THREE.Path => new THREE.Path(rrect(w, (z1 - z0) / 2, 5).getPoints(6).map((p) => new THREE.Vector2(p.x, p.y + (z0 + z1) / 2)).reverse());
  const foot = rrect(CASE.footX, 91, 12);
  foot.holes.push(window(-zw, zw));
  const top = rrect(63, 88, 8);
  top.holes.push(window(bar, zw), window(-zw, -bar));
  const cast = [
    slab(closed, -half, -zw),
    slab(closed, zw, half),
    slab(shapeFromPoints(wall), -zw, zw),
    slab(shapeFromPoints(mirror(wall)), -zw, zw),
    slab(shapeFromPoints(across), -bar, bar),
    ...[-57, -19, 19, 57].flatMap((z) => [1, -1].map((s) => barrelRib(z, s))),
    band(66, CASE.bandR, half - 12, half, 2.5, 0.6),
    band(66, CASE.bandR, -half, -half + 12, 0.6, 2.5),
    ...lugs(half - 12, half),
    ...lugs(-half, -half + 12),
    plate(foot, CASE.foot, CASE.foot + CASE.footT, 2.5),
    plate(top, 69, CASE.top, 1.6),
  ];
  return meshes([[cast, castAluminium(m)]]);
}

function frontPlate({ materials: m }: PartBuildContext): THREE.Object3D {
  const z = PLATE.front0;
  const R = 64.5;
  return meshes([[[
    band(64, CASE.bandR, z, PLATE.front1, 0.6, 0.6),
    ...lugs(z, PLATE.front1),
    slab(stadium(R, onBoth(14.6)), z, z + 1),
    slab(stadium(R, onBoth(23.5)), z + 1, BRG_FRONT.z0),
    slab(stadium(R, onBoth(BRG_FRONT.D / 2)), BRG_FRONT.z0, PLATE.front1),
  ], machinedAluminium(m)]]);
}

function rearPlate({ materials: m }: PartBuildContext): THREE.Object3D {
  const R = 64.5;
  const z = PLATE.rear1;
  const face = PLATE.rear0;
  const cast = [
    band(64, CASE.bandR, face, z, 3, 0.6),
    ...lugs(face - 2, z),
    slab(stadium(R), face, BRG_REAR.z0),
    // One bore for the bearing and the seal in front of it, open to the chamber: that is where they go in
    slab(stadium(R, onBoth(BRG_REAR.D / 2)), BRG_REAR.z0, z),
  ];
  // Webs from the bearings to the screws, and round caps over the bearings, each on three screws
  const caps: THREE.BufferGeometry[] = [];
  const screws: THREE.BufferGeometry[] = [];
  for (const s of [1, -1]) {
    const x = s * X_DRIVE;
    for (const d of [-72, -36, 0, 36, 72]) cast.push(web([[24, -1], [66, -1], [66, 3], [42, 8], [24, 8]], 7, s > 0 ? d : 180 - d, face, true).translate(x, 0, 0));
    cast.push(turned([[0, face - 8], ...arcPts(31.5, face - 6.5, 1.5, -90, 0, 3), [33, face - 1], [35, face + 1], [0, face + 1]]).translate(x, 0, 0));
    caps.push(turned([[0, face - 13], ...arcPts(27.5, face - 11.5, 1.5, -90, 0, 3), [29, face - 8], [0, face - 8]]).translate(x, 0, 0));
    for (const d of [90, 210, 330]) screws.push(capScrew(5, [x + 22 * Math.cos(d * DEG), 22 * Math.sin(d * DEG), face - 13], [0, 0, -1]));
  }
  cast.push(slab(rrect(20, 4, 2), face - 8, face + 1, 1, 4));
  return meshes([[[...cast, ...caps], castAluminium(m)], [screws, blackSteel(m)]]);
}

// ------------------------------------------------------------------ Rotors and gears

function rotor(hand: 1 | -1, color: string) {
  return ({ materials: m }: PartBuildContext): THREE.Object3D => {
    const lobes = helicalGear(lobeProfile(ROTOR, 16), ROTOR.L, (hand * ROTOR.twist) / ROTOR.L, [circlePath(15)], 26);
    const shaft = steppedShaft([
      { z0: -120.4, z1: -107, r: BRG_REAR.d / 2 },
      { z0: -107, z1: -100, r: 12.5 },
      { z0: -100, z1: 100, r: 15 },
      { z0: 100, z1: BRG_FRONT.z0, r: 14 },
      { z0: BRG_FRONT.z0, z1: 146, r: BRG_FRONT.d / 2 },
      { z0: 146, z1: 157, r: 10 },
    ], 0.8);
    return meshes([[[lobes], anodisedAluminium(m, color)], [[shaft], m.steel()]]);
  };
}

/** The two gears are cut alike; the driven one has a gap where the drive gear has a tooth. */
function timingGear(pins: boolean) {
  return ({ materials: m }: PartBuildContext): THREE.Object3D => {
    const s = shapeFromPoints(gearOutline({ m: GEAR.m, z: GEAR.z, phase: pins ? 0 : Math.PI / GEAR.z, backlash: GEAR.backlash }));
    s.holes.push(circlePath(BRG_FRONT.d / 2));
    if (pins) for (let i = 0; i < INPUT.pins; i++) {
      const a = (2 * Math.PI * i) / INPUT.pins;
      s.holes.push(circlePath(INPUT.pinD / 2, INPUT.pinR * Math.cos(a), INPUT.pinR * Math.sin(a)));
    }
    const z1 = GEAR.z0 + GEAR.b;
    return meshes([
      [[slab(s, GEAR.z0, z1, 0, 20), ring(BRG_FRONT.d / 2, 16.5, BRG_FRONT.z0 + BRG_FRONT.B, GEAR.z0)], m.steel()],
      [[hexBolt(17, 10, { nut: true }).rotateX(Math.PI / 2).translate(0, 0, z1 + 5)], m.darkSteel()],
    ]);
  };
}

/** A ball bearing like the shared one, with fewer facets: there are six and little of them shows. */
const bearing = (b: { d: number; D: number; B: number; n: number; ball: number }) => ({ materials: m }: PartBuildContext): THREE.Object3D => {
  const pitchR = (b.d + b.D) / 4;
  const gap = 0.275 * b.ball;
  const h = b.B / 2;
  const add = (name: string, geometry: THREE.BufferGeometry, material: THREE.Material): THREE.Mesh => Object.assign(new THREE.Mesh(geometry, material), { name });
  const balls = Array.from({ length: b.n }, (_, i) => {
    const a = (2 * Math.PI * i) / b.n;
    return new THREE.SphereGeometry(b.ball / 2, 12, 8).translate(pitchR * Math.cos(a), pitchR * Math.sin(a), 0);
  });
  return new THREE.Group().add(
    // (a hair wider and shorter than its seat: two faces in one place flicker in a section)
    add('inner', revolve(ringProfile(b.d / 2 + 0.1, pitchR - gap, 0.05 - h, h - 0.05, 0.6), 36), m.bearingSteel()),
    add('outer', revolve(ringProfile(pitchR + gap, b.D / 2, -h, h, 0.6), 44), m.bearingSteel()),
    add('balls', merge(balls), m.chrome()),
  );
};

const seal = (ri: number, ro: number, w: number) => ({ materials: m }: PartBuildContext): THREE.Object3D =>
  new THREE.Mesh(revolve([[ri + 0.1, -0.6], [ri + 3, -w / 2], [ro, -w / 2], [ro, w / 2], [ri + 5, w / 2], [ri + 3, 0.8], [ri + 0.1, 0.4], [ri + 0.1, -0.6]], 40), gasket(m));

// ------------------------------------------------------------------ Drive

function gearCover({ materials: m }: PartBuildContext): THREE.Object3D {
  const { R, cavityR, flange1, cavity1, wall1, faceR } = COVER;
  const z0 = PLATE.front1;
  const x = X_DRIVE;
  const boss = (dir: 1 | -1): THREE.BufferGeometry => turned([[0, 57], [12, 57], [12, 62.5], ...arcPts(10.5, 62.5, 1.5, 0, 90, 3), [0, 64]], 32).rotateX(-dir * Math.PI / 2).translate(-22, 0, 150);
  const cast = [
    // Flange, round body and rounded front edge in one sweep, then the flat front wall
    sweepRound([
      [cavityR, z0], [CASE.bandR - 0.6, z0], [CASE.bandR, z0 + 0.6], ...arcPts(CASE.bandR - 2.5, flange1 - 2.5, 2.5, 0, 90, 4), ...arcPts(R + 4, flange1 + 4, 4, 270, 180, 4),
      ...arcPts(faceR, wall1 - (R - faceR), R - faceR, 0, 90, 9), [faceR, cavity1], [cavityR, cavity1], [cavityR, z0],
    ]),
    slab(stadium(faceR + 0.3, [circlePath(22, x)]), cavity1, wall1),
    ...lugs(z0, flange1),
    boss(1),
    boss(-1),
    turned([[0, wall1 - 1], [17, wall1 - 1], [17, wall1 + 1.5], ...arcPts(15.5, wall1 + 1.5, 1.5, 0, 90, 3), [0, wall1 + 3]], 40).translate(-x, 0, 0),
  ];
  // Oil: filler on top, drain below, sight glass on the front
  const plugs = [capScrew(9, [-22, 64, 150], [0, 1, 0]), capScrew(9, [-22, -64, 150], [0, -1, 0])];
  const bezel = turned([[8, wall1 + 3], [13, wall1 + 3], [13, wall1 + 5], ...arcPts(12, wall1 + 5, 1, 0, 90, 2), [9, wall1 + 6], [8, wall1 + 5], [8, wall1 + 3]], 40).translate(-x, 0, 0);
  const glass = new THREE.CircleGeometry(8.2, 32).translate(-x, 0, wall1 + 4.2);
  return meshes([[cast, castAluminium(m)], [[...plugs, bezel], m.steel()], [[glass], m.paint('#b06a12', 0.1, 0.15)]]);
}

/** A spool: flange with six screws at the cover, a bearing seat at each end, a seal at the nose. */
function snout({ materials: m }: PartBuildContext): THREE.Object3D {
  const { flangeR: R, flange1: f, end, brgA, brgB } = SNOUT;
  const z = COVER.wall1;
  const body = turned([
    [26, z], [R - 0.6, z], [R, z + 0.6], ...arcPts(R - 1.6, f - 1.6, 1.6, 0, 90, 4), ...arcPts(37.5, f + 5, 5, 270, 180, 5), [31.6, 204], [31.6, 228], [32.6, 233], [34.5, 237],
    ...arcPts(32.5, end - 2, 2, 0, 90, 4), [26, end], [26, brgB], [23.5, brgB], [23.5, brgA + 15], [26, brgA + 15], [26, z],
  ], 60);
  const screws = Array.from({ length: 6 }, (_, i) => capScrew(6, [SNOUT.screwR * Math.cos(i * 60 * DEG), SNOUT.screwR * Math.sin(i * 60 * DEG), f], [0, 0, 1]));
  const webs = Array.from({ length: 6 }, (_, i) => web([[29, -1], [45, -1], [45, 1.5], [34, 24], [29, 24]], 5, i * 60 + 30, f));
  return meshes([[[body, ...webs].map((g) => g.translate(X_DRIVE, 0, 0)), machinedAluminium(m)], [screws.map((g) => g.translate(X_DRIVE, 0, 0)), blackSteel(m)]]);
}

function inputShaft({ materials: m }: PartBuildContext): THREE.Object3D {
  const pins = Array.from({ length: INPUT.pins }, (_, i) => {
    const a = (2 * Math.PI * i) / INPUT.pins;
    return revolve([[0, 131], [3.2, 131], [INPUT.pinD / 2 - 0.05, 132], [INPUT.pinD / 2 - 0.05, INPUT.flange0]], 24).translate(INPUT.pinR * Math.cos(a), INPUT.pinR * Math.sin(a), 0);
  });
  return meshes([
    [[steppedShaft([
      { z0: INPUT.flange0, z1: INPUT.flange1, r: INPUT.flangeR },
      { z0: INPUT.flange1, z1: SNOUT.brgA, r: 16 },
      { z0: SNOUT.brgA, z1: PULLEY.z0, r: 12.5 },
      { z0: PULLEY.z0, z1: INPUT.end, r: 11 },
    ], 0.8), ...pins], m.steel()],
  ]);
}

const spacer = ({ materials: m }: PartBuildContext): THREE.Object3D => new THREE.Mesh(ring(12.6, 16, SNOUT.brgA + 15.05, SNOUT.brgB - 0.05, 0, 0.5, 40), m.steel());

/** Outline of a toothed pulley: a round groove for every tooth of the belt. */
function toothedOutline(teeth: number): Pt[] {
  const R = pulleyPd(teeth) / 2 - PULLEY.pld;
  const half = 2.75; // half-width of a groove at the outside
  const pts: Pt[] = [];
  for (let i = 0; i < teeth; i++) {
    const a = (2 * Math.PI * i) / teeth;
    for (let k = 0; k <= 6; k++) {
      const u = -1 + k / 3;
      const r = R - PULLEY.toothH * Math.sqrt(1 - Math.abs(u) ** 2.4);
      const t = a + (u * half) / R;
      pts.push([r * Math.cos(t), r * Math.sin(t)]);
    }
  }
  return pts;
}

const pulley = (teeth: number) => ({ materials: m }: PartBuildContext): THREE.Object3D => {
  const { z0, w } = PULLEY;
  const inner = pulleyPd(teeth) / 2 - PULLEY.pld - PULLEY.toothH - 3.2;
  const web0 = z0 + 15;
  const at = (r: number, i: number, turn = 0): [number, number] => [r * Math.cos((i * 60 + turn) * DEG), r * Math.sin((i * 60 + turn) * DEG)];
  const rim = shapeFromPoints(toothedOutline(teeth));
  rim.holes.push(circlePath(inner));
  const disc = new THREE.Shape();
  disc.absarc(0, 0, inner + 0.5, 0, 2 * Math.PI, false);
  disc.holes.push(circlePath(11));
  for (let i = 0; i < 6; i++) disc.holes.push(circlePath(Math.min(0.42 * (inner - 24), 7), ...at((inner + 24) / 2 + 0.5, i, 30)));
  const hub = turned([[11, z0], [18, z0], [18, web0], [27, web0], [27, web0 + 10], ...arcPts(25.5, web0 + 11, 1.5, 0, 90, 3), [11, web0 + 12.5], [11, z0]], 64);
  const end = web0 + 12.5;
  return meshes([
    [[slab(rim, z0, z0 + w, 0.8, 24), slab(disc, web0, web0 + 9, 0.8, 12), hub], machinedAluminium(m)],
    [[
      ...Array.from({ length: 6 }, (_, i) => capScrew(6, [...at(20, i), end], [0, 0, 1])),
      ring(5, 13, INPUT.end, INPUT.end + 3, 0, 0.5, 32),
      hexBolt(10.4, 7.5, { washer: false }).rotateX(Math.PI / 2).translate(0, 0, INPUT.end + 6.75),
    ], blackSteel(m)],
  ]);
};

// ------------------------------------------------------------------ Inlet

function adapter({ materials: m }: PartBuildContext): THREE.Object3D {
  const { windowX: x, windowZ: z, top } = CASE;
  const frame = (hx: number, hz: number, r: number, y0: number, y1: number, round: number): THREE.BufferGeometry => {
    const s = rrect(hx, hz, r);
    s.holes.push(new THREE.Path(rrect(x, z, 5).getPoints(6).reverse()));
    return plate(s, y0, y1, round);
  };
  const screws = [-66, -22, 22, 66].flatMap((v) => [1, -1].map((s) => capScrew(8, [s * 55, top + 10, v], [0, 1, 0])));
  return meshes([
    [[frame(63, 88, 8, top + 1, top + 10, 1.2), frame(47, 86, 6, top + 9, HAT.floor - 1, 0)], machinedAluminium(m)],
    [[frame(62.4, 87.4, 8, top, top + 1, 0), frame(46.4, 85.4, 6, HAT.floor - 1, HAT.floor, 0)], gasket(m)],
    [screws, blackSteel(m)],
  ]);
}

function scoop({ materials: m }: PartBuildContext): THREE.Object3D {
  // The wall across the mouth with the three throttle bores
  const { throttleX, throttleY, throttleR, throttleZ: z } = HAT;
  const s = shapeFromPoints(scoopSection(z, 3));
  for (const x of throttleX) s.holes.push(circlePath(throttleR, x, throttleY));
  const rims = throttleX.map((x) => turned([[throttleR, z + 4], [throttleR + 3, z + 4], ...arcPts(throttleR + 1.5, z + 7, 1.5, 0, 180, 5), [throttleR, z + 4]], 48).translate(x, throttleY, 0));
  const bushes = [1, -1].map((sx) => turned([[4, 98], [9, 98], [9, 108], [8, 109.5], [4, 109.5], [4, 98]], 28).rotateY((sx * Math.PI) / 2).translate(0, throttleY, z));
  return meshes([
    [[scoopShell()], polishedAluminium(m)],
    [[slab(s, z - 5, z + 5, 0, 22), ...rims, ...bushes], machinedAluminium(m)],
  ]);
}

function throttles({ materials: m }: PartBuildContext): THREE.Object3D {
  const { throttleX, throttleR, open } = HAT;
  const plates = throttleX.map((x) => new THREE.CylinderGeometry(throttleR - 0.25, throttleR - 0.25, 1.6, 64).rotateX(Math.PI / 2).translate(x, 0, 0));
  const spindle = new THREE.CylinderGeometry(3.9, 3.9, 238, 24).rotateZ(Math.PI / 2);
  // Two small screws hold every plate on the flat of the spindle
  const screws = throttleX.flatMap((x) => [-12, 12].map((d) => capScrew(3.5, [x + d, 0, 3.6], [0, 0, 1])));
  const turn = <T extends THREE.BufferGeometry>(g: T): T => g.rotateX(open) as T;
  // The lever: a clamp on the spindle, an arm with holes for the cable, a ball joint at its end
  const arm = new THREE.Shape();
  arm.absarc(0, 0, 9, 0, Math.PI, false);
  arm.absarc(0, -38, 5.5, Math.PI, 2 * Math.PI, false);
  arm.closePath();
  arm.holes.push(circlePath(2.2, 0, -16), circlePath(2.2, 0, -25));
  const lever = slab(arm, -2.5, 2.5, 0.9, 16).rotateY(Math.PI / 2).translate(115, 0, 0);
  const clamp = turned([[3.9, 111], [8, 111], [8, 119], [3.9, 119], [3.9, 111]], 28).rotateY(Math.PI / 2);
  const stop = turned([[3.9, 111], [7.5, 111], [7.5, 117], [3.9, 117], [3.9, 111]], 28).rotateY(-Math.PI / 2);
  const ball = new THREE.SphereGeometry(4, 16, 12).translate(122, -38, 0);
  return meshes([
    [plates.map(turn), anodisedAluminium(m, '#b01a22')],
    [[spindle, ball, stop], m.steel()],
    [[...screws.map(turn), lever, clamp], blackSteel(m)],
  ]);
}

const flangeScrews = (z: number, dir: 1 | -1) => ({ materials: m }: PartBuildContext): THREE.Object3D =>
  new THREE.Mesh(merge(FLANGE_SCREWS.map(([x, y]) => capScrew(8, [x, y, z], [0, 0, dir]))), blackSteel(m));

const footScrews = ({ materials: m }: PartBuildContext): THREE.Object3D =>
  new THREE.Mesh(merge([-76, -38, 0, 38, 76].flatMap((z) => [1, -1].map((s) => capScrew(8, [s * 110, CASE.foot + CASE.footT, z], [0, 1, 0])))), blackSteel(m));

// ------------------------------------------------------------------ The list

type Entry = Omit<PartDef, 'meta' | 'position'> & { position?: V3; name: LText; label: LText; material: LText; func: LText; dims?: PartDef['meta']['dims'] };
const part = ({ name, label, material, func, dims, position, ...p }: Entry): PartDef => ({ position: position ?? [0, 0, 0], ...p, meta: { name, label, material, func, dims: dims ?? [] } });

/** The balls run at the speed of the cage, the outer ring stands still in its bore. */
const rolling = (b: { d: number; D: number; ball: number }): Record<string, number> => ({ outer: 0, balls: cageSpeedRatio(b.ball, (b.d + b.D) / 2) });

/**
 * The turning bodies have their axis towards the back (−z), so that a positive speed is clockwise seen from the
 * pulley. Their parts are drawn in the directions of the world frame and turned round here.
 */
function facingBack(p: PartDef): PartDef {
  if (!p.body) return p;
  const turn = ([x, y, z]: V3): V3 => [-x || 0, y, -z || 0];
  const build = p.spin
    ? p.build // (a bearing looks the same from both ends)
    : (ctx: PartBuildContext): THREE.Object3D => {
        const inner = p.build(ctx);
        inner.rotation.y = Math.PI;
        return new THREE.Group().add(inner);
      };
  return { ...p, build, position: turn(p.position), approach: p.approach && turn(p.approach), explode: { ...p.explode, offset: turn(p.explode.offset) } };
}

const ALLOY = L('Лята алуминиева сплав', 'Cast aluminium alloy');
const STEEL = L('Легирана стомана', 'Alloy steel');
const nb = (v: number, d: number): [string, string] => [v.toFixed(d).replace('.', ','), v.toFixed(d)];
const [vBg, vEn] = nb(DISPLACEMENT, 2);

/** The parts; `pulleyZ`: teeth of the pulley (the lab offers others). */
export function makeParts(pulleyZ = PULLEY.z): PartDef[] {
  const mid = (b: { B: number; z0: number }): V3 => [0, 0, b.z0 + b.B / 2];
  const list: PartDef[] = [
    part({
      id: 'casing', fixed: true, build: casing, explode: { offset: [0, 0, 0], order: 0 },
      name: L('Корпус с двата отвора за роторите', 'Casing with the two rotor bores'), label: L('Корпус', 'Casing'), material: ALLOY,
      func: L('Обгръща роторите с хлабина под две десети. Въздухът влиза през прозореца отгоре и излиза през прозореца отдолу; напречните ребра го правят здрав и отвеждат топлината.', 'Wraps the rotors with a gap below two tenths of a millimetre. The air comes in through the window on top and leaves through the one below; the ribs across it make it stiff and carry the heat away.'),
      dims: [{ label: L('Отвори', 'Bores'), value: `2 × ø${(2 * CASE.bore).toFixed(1)}` }],
    }),
    part({
      id: 'rearPlate', fixed: true, build: rearPlate, explode: { offset: [0, 0, -190], order: 2 }, approach: [0, 0, -80],
      name: L('Задна плоча', 'Rear end plate'), label: L('Задна плоча', 'Rear plate'), material: ALLOY,
      func: L('Затваря камерата отзад и носи задните лагери на двата ротора.', 'Closes the chamber at the back and carries the rear bearings of both rotors.'),
    }),
    part({
      id: 'frontPlate', build: frontPlate, explode: { offset: [0, 0, 130], order: 2 }, approach: [0, 0, 80],
      name: L('Предна плоча', 'Front end plate'), label: L('Предна плоча', 'Front plate'), material: ALLOY,
      func: L('Отделя камерата с въздуха от маслото на зъбните колела и носи предните лагери.', 'Keeps the air chamber apart from the oil of the gears and carries the front bearings.'),
    }),
    part({
      id: 'gearCover', build: gearCover, explode: { offset: [0, 0, 390], order: 6 }, approach: [0, 0, 110],
      name: L('Капак на зъбните колела', 'Gear cover'), label: L('Капак', 'Gear cover'), material: ALLOY,
      func: L('Затваря зъбните колела в масло. Отгоре се налива, отдолу се източва, а кръглото прозорче показва нивото.', 'Closes the gears in oil: filled at the top, drained below, with a round glass that shows the level.'),
    }),
    part({
      id: 'snout', build: snout, explode: { offset: [0, 0, 470], order: 8 }, approach: [0, 0, 110],
      name: L('Носач на входящия вал с шест винта', 'Snout with its six screws'), label: L('Носач', 'Snout'), material: L('Алуминий, обработен', 'Machined aluminium'),
      func: L('Носи двата лагера на входящия вал и изнася шайбата напред, в равнината на ремъка.', 'Carries the two bearings of the input shaft and brings the pulley forward into the plane of the belt.'),
    }),
  ];
  for (const s of [1, -1] as const) {
    const drive = s === 1;
    const id = drive ? 'Drive' : 'Driven';
    const body = drive ? 'drive' : 'driven';
    const bg = drive ? 'водещия' : 'водимия';
    const en = drive ? 'drive' : 'driven';
    const side = s * 120;
    list.push(
      part({
        id: `rotor${id}`, body, build: rotor(s, drive ? '#b3bbc2' : '#a39f98'), explode: { offset: [side, 0, 0], order: 1 }, approach: [0, 0, 220],
        name: drive ? L('Водещ ротор с вал', 'Drive rotor with its shaft') : L('Водим ротор с вал', 'Driven rotor with its shaft'), label: drive ? L('Водещ ротор', 'Drive rotor') : L('Водим ротор', 'Driven rotor'),
        material: L('Алуминиева сплав върху стоманен вал', 'Aluminium alloy on a steel shaft'),
        func: L(`Трите усукани гърбици пренасят въздуха по външната стена, отгоре надолу. Двата ротора заедно местят ${vBg} l за оборот.`, `Its three twisted lobes carry the air round the outer wall from top to bottom. The two rotors together move ${vEn} l per turn.`),
        dims: [{ label: L('Гърбици × дължина', 'Lobes × length'), value: `${ROTOR.lobes} × ${ROTOR.L} mm` }, { label: L('Усукване', 'Twist'), value: `${Math.round(ROTOR.twist / DEG)}°` }],
      }),
      part({
        id: `gear${id}`, body, build: timingGear(drive), explode: { offset: [side, 0, 200], order: 4 }, approach: [0, 0, 60],
        name: L(`Синхронизиращо зъбно колело на ${bg} ротор`, `Timing gear of the ${en} rotor`), label: drive ? L('Колело на водещия', 'Drive gear') : L('Колело на водимия', 'Driven gear'), material: L('Цементована стомана', 'Case-hardened steel'),
        func: L('Двете колела са еднакви: роторите се въртят с еднаква скорост в обратни посоки и гърбиците никога не се допират.', 'The two gears are equal: the rotors turn at the same speed in opposite directions and the lobes never touch.'),
        dims: [{ label: L('m × z', 'm × z'), value: `${GEAR.m} × ${GEAR.z}` }, { label: L('Междуосово разстояние', 'Centre distance'), value: `${A} mm` }],
      }),
      part({
        id: `bearingFront${id}`, body, position: mid(BRG_FRONT), build: bearing(BRG_FRONT), spin: rolling(BRG_FRONT), explode: { offset: [side, 0, 75], order: 3 }, approach: [0, 0, 60],
        name: L(`Преден лагер на ${bg} ротор 6205`, `Front bearing of the ${en} rotor 6205`), label: L('Лагер 6205', 'Bearing 6205'), material: L('Лагерна стомана', 'Bearing steel'),
        func: L('Държи ротора на място и по радиус, и по дължина.', 'Holds the rotor both across and along its axis.'),
        dims: [{ label: L('d × D × B', 'd × D × B'), value: `${BRG_FRONT.d} × ${BRG_FRONT.D} × ${BRG_FRONT.B}` }],
      }),
      part({
        id: `bearingRear${id}`, fixed: true, body, position: mid(BRG_REAR), build: bearing(BRG_REAR), spin: rolling(BRG_REAR), explode: { offset: [side, 0, -75], order: 3 }, approach: [0, 0, -60],
        name: L(`Заден лагер на ${bg} ротор 6204`, `Rear bearing of the ${en} rotor 6204`), label: L('Лагер 6204', 'Bearing 6204'), material: L('Лагерна стомана', 'Bearing steel'),
        func: L('Носи задния край на ротора; може да се плъзга в отвора си, когато роторът се удължи от топлината.', 'Carries the rear end of the rotor; it can slide in its bore when the rotor grows with the heat.'),
        dims: [{ label: L('d × D × B', 'd × D × B'), value: `${BRG_REAR.d} × ${BRG_REAR.D} × ${BRG_REAR.B}` }],
      }),
      part({
        id: `sealFront${id}`, position: [s * X_DRIVE, 0, CASE.half + 4], build: seal(14, 23.5, 6), explode: { offset: [side, 0, 45], order: 3 }, approach: [0, 0, 60],
        name: L(`Предно уплътнение на ${bg} ротор`, `Front seal of the ${en} rotor`), label: L('Уплътнение', 'Seal'), material: L('Гума FKM', 'FKM rubber'),
        func: L('Не пуска маслото от зъбните колела при въздуха.', 'Keeps the oil of the gears out of the air.'),
      }),
      part({
        id: `sealRear${id}`, fixed: true, position: [s * X_DRIVE, 0, -CASE.half - 3.5], build: seal(12.5, 23.5, 5), explode: { offset: [side, 0, -45], order: 3 }, approach: [0, 0, -60],
        name: L(`Задно уплътнение на ${bg} ротор`, `Rear seal of the ${en} rotor`), label: L('Уплътнение', 'Seal'), material: L('Гума FKM', 'FKM rubber'),
        func: L('Пази греста в задния лагер от налягането в камерата.', 'Protects the grease of the rear bearing from the pressure in the chamber.'),
      }),
    );
  }
  list.push(
    part({
      id: 'inputShaft', body: 'drive', build: inputShaft, explode: { offset: [0, 0, 235], order: 5 }, approach: [0, 0, 120],
      name: L('Входящ вал с три щифта', 'Input shaft with three pins'), label: L('Входящ вал', 'Input shaft'), material: STEEL,
      func: L('Трите му щифта влизат в зъбното колело и въртят водещия ротор.', 'Its three pins enter the gear and turn the drive rotor.'),
    }),
    ...[SNOUT.brgA, SNOUT.brgB].map((z, i) => part({
      id: `bearingSnout${i + 1}`, body: 'drive', position: [0, 0, z + BRG_FRONT.B / 2], build: bearing(BRG_FRONT), spin: rolling(BRG_FRONT), explode: { offset: [0, 0, i ? 520 : 415], order: i ? 9 : 7 }, approach: [0, 0, 100],
      name: i ? L('Преден лагер в носача 6205', 'Front snout bearing 6205') : L('Заден лагер в носача 6205', 'Rear snout bearing 6205'), label: L('Лагер 6205', 'Bearing 6205'), material: L('Лагерна стомана', 'Bearing steel'),
      func: L('Поема опъна на ремъка заедно с другия лагер в носача.', 'Takes the pull of the belt together with the other bearing in the snout.'),
    })),
    part({
      id: 'spacer', body: 'drive', build: spacer, explode: { offset: [0, 0, 428], order: 7 }, approach: [0, 0, 100],
      name: L('Дистанционна втулка', 'Spacer sleeve'), label: L('Втулка', 'Spacer'), material: STEEL,
      func: L('Държи двата лагера на входящия вал на точно разстояние.', 'Keeps the two bearings of the input shaft at the right distance.'),
    }),
    part({
      id: 'sealSnout', position: [X_DRIVE, 0, SNOUT.seal + 3.5], build: seal(12.5, 26, 7), explode: { offset: [0, 0, 545], order: 9 }, approach: [0, 0, 60],
      name: L('Уплътнение в носача', 'Snout seal'), label: L('Уплътнение', 'Seal'), material: L('Гума FKM', 'FKM rubber'),
      func: L('Затваря маслото в носача откъм шайбата.', 'Closes the oil in the snout at the pulley end.'),
    }),
    part({
      id: 'pulley', body: 'drive', build: pulley(pulleyZ), explode: { offset: [0, 0, 570], order: 9 }, approach: [0, 0, 80],
      name: L('Зъбна ремъчна шайба', 'Toothed belt pulley'), label: L('Шайба', 'Pulley'), material: L('Алуминий, обработен', 'Machined aluminium'),
      func: L('Ремъкът от коляновия вал я върти. По-малка шайба значи по-бързи ротори и повече въздух.', 'The belt from the crankshaft turns it. A smaller pulley means faster rotors and more air.'),
      dims: [{ label: L('Зъби', 'Teeth'), value: `${pulleyZ}` }, { label: L('Стъпка', 'Pitch'), value: `${PULLEY.pitch} mm` }],
    }),
    part({
      id: 'adapter', build: adapter, explode: { offset: [0, 70, 0], order: 3 }, approach: [0, 60, 0],
      name: L('Междинна рамка с болтове', 'Adapter frame with its bolts'), label: L('Рамка', 'Adapter'), material: ALLOY,
      func: L('Свързва въздухозаборника с входния прозорец на корпуса.', 'Joins the scoop to the inlet window of the casing.'),
    }),
    part({
      id: 'scoop', build: scoop, explode: { offset: [0, 150, 0], order: 4 }, approach: [0, 90, 0],
      name: L('Въздухозаборник с три дроселни отвора', 'Scoop with three throttle bores'), label: L('Въздухозаборник', 'Scoop'), material: L('Лят алуминий, полиран', 'Cast aluminium, polished'),
      func: L('Хваща въздуха отпред и го завърта надолу към роторите.', 'Takes the air from the front and turns it down to the rotors.'),
    }),
    part({
      id: 'throttles', position: [0, HAT.throttleY, HAT.throttleZ], build: throttles, explode: { offset: [0, 150, 90], order: 5 }, approach: [0, 0, 80],
      name: L('Три дроселни клапи на общ вал', 'Three throttle plates on one spindle'), label: L('Дроселни клапи', 'Throttles'), material: L('Анодиран алуминий и стомана', 'Anodised aluminium and steel'),
      func: L('Педалът ги отваря заедно и определя колко въздух влиза.', 'The pedal opens them together and sets how much air comes in.'),
    }),
    part({
      id: 'boltsFront', build: flangeScrews(COVER.flange1, 1), explode: { offset: [0, 0, 425], order: 7 }, approach: [0, 0, 60],
      name: L('Предни болтове M8', 'Front bolts M8'), label: L('Болтове M8', 'Bolts M8'), material: L('Стомана 8.8', 'Steel 8.8'),
      func: L('Стягат капака и предната плоча към корпуса.', 'Clamp the cover and the front plate to the casing.'),
    }),
    part({
      id: 'boltsRear', fixed: true, build: flangeScrews(PLATE.rear0 - 2, -1), explode: { offset: [0, 0, -240], order: 3 }, approach: [0, 0, -60],
      name: L('Задни болтове M8', 'Rear bolts M8'), label: L('Болтове M8', 'Bolts M8'), material: L('Стомана 8.8', 'Steel 8.8'),
      func: L('Стягат задната плоча към корпуса.', 'Clamp the rear plate to the casing.'),
    }),
    part({
      id: 'boltsFoot', build: footScrews, explode: { offset: [0, 40, 0], order: 1 }, approach: [0, 60, 0],
      name: L('Болтове към двигателя M8', 'Bolts to the engine M8'), label: L('Болтове M8', 'Bolts M8'), material: L('Стомана 8.8', 'Steel 8.8'),
      func: L('Закрепват компресора върху всмукателния колектор на двигателя.', 'Hold the supercharger on the intake manifold of the engine.'),
    }),
  );
  return list.map(facingBack);
}
