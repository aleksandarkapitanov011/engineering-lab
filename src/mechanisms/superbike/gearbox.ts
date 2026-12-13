/**
 * Primary drive, clutch and six-speed gearbox of the V4, behind the crankshaft.
 *
 * The crankshaft turns backwards (against the wheels), so the primary drive goes crank → idler → clutch: the
 * input (main) shaft then turns forwards, and the output shaft (countershaft, front sprocket) backwards again,
 * as the chain needs. The six gear pairs are always in mesh (constant mesh): the gears of the main shaft turn
 * with it, those on the countershaft each at their own speed; the one in gear (6th, shown) is locked to the
 * countershaft by the dogs of a sliding gear, which the selector forks move along the shafts.
 *
 * Every gear is put in step with its mate once, at angle 0 (a tooth on the line of centres meets a gap); the
 * gear ratios then keep them in step. Built in mm in the frame of each shaft and shown at the scale S.
 */
import * as THREE from 'three';
import type { MaterialKit } from '../../three/materials';
import { revolve } from '../../three/geom';
import { gear, mergeList } from './engine';
import { CRANK, CS, PRIMARY, S, SIXTH } from './params';

/**
 * Distance between the shafts. The output shaft sits close to the back wall of the model's crankcase (x ≈ 616
 * there), which limits its biggest gear (1st) to a tip radius of 34 mm, and so the distance.
 */
const SHAFTS = 44;
/** Centre of the round clutch cover on the right of the model's crankcase. */
const COVER = { x: 709, y: 410 };
/** Input (main) shaft with the clutch: in front of the output shaft, towards the middle of the clutch cover. */
export const MAIN = (() => {
  const a = Math.atan2(COVER.y - CS.y, COVER.x - CS.x);
  return { x: CS.x + SHAFTS * Math.cos(a), y: CS.y + SHAFTS * Math.sin(a) };
})();

/** Teeth of the idler of the primary drive (big enough to bridge the crank gear and the clutch gear). */
export const Z_IDLER = 42;
/** Module of the primary drive: the crank gear (31 teeth) has a tip radius of 30 mm. */
const M_PRIMARY = 60 / (PRIMARY.z1 + 2);
const pitch = (z: number, m: number): number => (z * m) / 2;

/** The idler sits where it meshes with both the crank gear and the clutch gear (law of cosines). */
export const IDLER = (() => {
  const a = pitch(PRIMARY.z1, M_PRIMARY) + pitch(Z_IDLER, M_PRIMARY);
  const b = pitch(Z_IDLER, M_PRIMARY) + pitch(PRIMARY.z2, M_PRIMARY);
  const d = Math.hypot(MAIN.x - CRANK.x, MAIN.y - CRANK.y);
  const base = Math.atan2(MAIN.y - CRANK.y, MAIN.x - CRANK.x);
  const c = (a * a + d * d - b * b) / (2 * a * d);
  if (Math.abs(c) > 1) throw new Error('Superbike: the idler cannot reach both the crank gear and the clutch gear');
  const phi = base + Math.acos(c); // the lower of the two places
  return { x: CRANK.x + a * Math.cos(phi), y: CRANK.y + a * Math.sin(phi) };
})();

/**
 * The gear pairs (main shaft / countershaft teeth), 1st to 6th, and where each sits along the shafts (from the
 * right, under the clutch, to the left, by the sprocket).
 */
export const GEARS = [
  { z1: 14, z2: 38, at: 70 },
  { z1: 17, z2: 36, at: 52 },
  { z1: 19, z2: 33, at: 34 },
  { z1: 21, z2: 32, at: 16 },
  { z1: 22, z2: 30, at: -2 },
  { z1: SIXTH.z1, z2: SIXTH.z2, at: -20 },
];
const WIDTH = 12;
const R_MAIN = 8;
const R_CS = 10;
/** Every pair has its own module, so that it fits the distance between the shafts exactly. */
const moduleOf = (z1: number, z2: number): number => (2 * SHAFTS) / (z1 + z2);

/** Speed of each countershaft gear as a multiple of the countershaft (which turns with 6th gear). */
export const COUNTER_SPIN: Record<string, number> = Object.fromEntries(
  GEARS.slice(0, 5).map((g, i) => [`cs-gear-${i + 1}`, g.z1 / g.z2 / (SIXTH.z1 / SIXTH.z2)]),
);

// ------------------------------------------------------------------ helpers

const zCyl = (r: number, z0: number, z1: number, x = 0, y = 0, seg = 28): THREE.BufferGeometry =>
  new THREE.CylinderGeometry(r, r, z1 - z0, seg).rotateX(Math.PI / 2).translate(x, y, (z0 + z1) / 2);
const ring = (r0: number, r1: number, z0: number, z1: number, seg = 40): THREE.BufferGeometry =>
  revolve([[r0, z0], [r1, z0], [r1, z1], [r0, z1], [r0, z0]], seg);
const mesh = (g: THREE.BufferGeometry, m: THREE.Material, name = ''): THREE.Mesh => {
  const o = new THREE.Mesh(g, m);
  o.name = name;
  return o;
};
const scaledGroup = (...children: THREE.Object3D[]): THREE.Group => {
  const g = new THREE.Group();
  g.scale.setScalar(S);
  g.add(...children);
  return g;
};
const named = (name: string, ...children: THREE.Object3D[]): THREE.Group => {
  const g = new THREE.Group();
  g.name = name;
  g.add(...children);
  return g;
};

/** Spur gear of module m: tip and root radii from the module, a bore for its shaft, turned by `phase`. */
const spur = (z: number, m: number, z0: number, z1: number, bore: number, phase = 0): THREE.BufferGeometry =>
  gear(z, pitch(z, m) + m, 2.25 * m, z0, z1, bore).rotateZ(phase);

// The outline of `gear`: a tooth is centred 0.325 of a pitch after its start, a gap 0.825.
const TOOTH = 0.325;
const GAP = 0.825;
/**
 * Turn of gear 2 that meshes with gear 1 (turned by r1), gear 2 lying in direction psi from gear 1: the gap
 * of gear 2 on the line of centres meets the tooth of gear 1 there.
 */
const meshPhase = (z1: number, r1: number, z2: number, psi: number): number =>
  psi + Math.PI - (GAP * 2 * Math.PI) / z2 - (r1 + (TOOTH * 2 * Math.PI) / z1 - psi) * (z1 / z2);

const dir = (a: { x: number; y: number }, b: { x: number; y: number }): number => Math.atan2(b.y - a.y, b.x - a.x);
const PHASE_IDLER = meshPhase(PRIMARY.z1, 0, Z_IDLER, dir(CRANK, IDLER));
const PHASE_CLUTCH = meshPhase(Z_IDLER, PHASE_IDLER, PRIMARY.z2, dir(IDLER, MAIN));
const PSI_SHAFTS = dir(MAIN, CS);

/** Selector-fork grooves (in the gaps between gears): on the main shaft and on the countershaft. */
const FORKS = [
  { shaft: 'main' as const, at: 25 },
  { shaft: 'cs' as const, at: 61 },
  { shaft: 'cs' as const, at: -11 },
];
/** Radius of the groove of a collar (the fork runs in it) and of the collar itself. */
const GROOVE = { main: 11.5, cs: 13.5 };
/** A grooved collar between two gears, for a fork. */
const collar = (shaft: 'main' | 'cs', at: number): THREE.BufferGeometry => {
  const r0 = shaft === 'main' ? R_MAIN : R_CS;
  const g = GROOVE[shaft];
  const r1 = g + 3.5;
  return revolve([[r0, at - 2.8], [r1, at - 2.8], [r1, at - 1.4], [g, at - 1.4], [g, at + 1.4], [r1, at + 1.4], [r1, at + 2.8], [r0, at + 2.8]], 36);
};

/** The primary drive runs just outside the crank webs, the clutch basket outboard of its gear, under the cover. */
const PRIMARY_Z0 = 82;
const PRIMARY_Z1 = 90;
const COVER_Z = 135;

// ------------------------------------------------------------------ parts

/** Idler of the primary drive: between the crank gear and the clutch gear. */
export function idler(k: MaterialKit): THREE.Group {
  return scaledGroup(
    mesh(spur(Z_IDLER, M_PRIMARY, PRIMARY_Z0, PRIMARY_Z1, 8, PHASE_IDLER), k.darkSteel()),
    mesh(zCyl(8, PRIMARY_Z0, PRIMARY_Z1 + 4), k.bearingSteel()),
    mesh(ring(8, 13, PRIMARY_Z1, PRIMARY_Z1 + 4), k.chrome()),
  );
}

/** Input shaft: the six gears of the main shaft, the fork collar, the bearings. */
export function mainShaft(k: MaterialKit): THREE.Group {
  const gears = GEARS.map((g) => spur(g.z1, moduleOf(g.z1, g.z2), g.at - WIDTH / 2, g.at + WIDTH / 2, R_MAIN));
  const collars = FORKS.filter((f) => f.shaft === 'main').map((f) => collar('main', f.at));
  return scaledGroup(
    mesh(mergeList(gears), k.darkSteel()),
    mesh(mergeList([zCyl(R_MAIN, -34, COVER_Z - 1), ...collars]), k.steel()),
    mesh(mergeList([ring(R_MAIN, 17, -34, -28), ring(R_MAIN, 17, 76.5, 81)]), k.chrome()),
  );
}

/**
 * Output shaft (countershaft): 6th gear and the fork collars turn with it; the other gears turn on it at
 * their own speeds (`COUNTER_SPIN`), each meshing with its gear on the main shaft.
 */
export function countershaft(k: MaterialKit): THREE.Group {
  const steel = k.darkSteel();
  const free = GEARS.slice(0, 5).map((g, i) =>
    named(`cs-gear-${i + 1}`, mesh(spur(g.z2, moduleOf(g.z1, g.z2), g.at - WIDTH / 2, g.at + WIDTH / 2, R_CS, meshPhase(g.z1, 0, g.z2, PSI_SHAFTS)), steel)),
  );
  const sixth = GEARS[5];
  const fixed = spur(sixth.z2, moduleOf(sixth.z1, sixth.z2), sixth.at - WIDTH / 2, sixth.at + WIDTH / 2, R_CS, meshPhase(sixth.z1, 0, sixth.z2, PSI_SHAFTS));
  const collars = FORKS.filter((f) => f.shaft === 'cs').map((f) => collar('cs', f.at));
  return scaledGroup(
    ...free,
    mesh(fixed, steel),
    mesh(mergeList([zCyl(R_CS, -76, 81), ...collars]), k.steel()),
    mesh(mergeList([ring(R_CS, 21, -62, -54), ring(R_CS, 19, 76.5, 81)]), k.chrome()),
  );
}

/**
 * Clutch on the right end of the input shaft: its gear (from the idler) inboard, the basket on the outer face
 * of the gear with the plates inside, the pressure plate and its bolts outermost, under the round cover.
 */
const BASKET_R = 40;
/** The plate pack as the model draws it (mm): eight friction plates and seven steel plates, 3.6 mm apart. */
export const CLUTCH_PACK = {
  back: PRIMARY_Z1,
  front: COVER_Z - 7,
  friction: 8,
  rIn: 22,
  rOut: BASKET_R - 3.2,
  steelIn: 17,
  steelOut: BASKET_R - 6,
  step: 3.6,
};
export function clutch(k: MaterialKit): THREE.Group {
  const back = PRIMARY_Z1;
  const front = COVER_Z - 7;
  const basket = mergeList([
    ring(14, BASKET_R, back, back + 3),
    // Open drum: twelve fingers, the tabs of the friction plates run in the slots between them.
    ...Array.from({ length: 12 }, (_, i) => {
      const a0 = (i / 12) * Math.PI * 2;
      const s = new THREE.Shape();
      const n = 4;
      for (let j = 0; j <= n; j++) {
        const a = a0 + (j / n) * (Math.PI / 9);
        if (j === 0) s.moveTo(BASKET_R * Math.cos(a), BASKET_R * Math.sin(a));
        else s.lineTo(BASKET_R * Math.cos(a), BASKET_R * Math.sin(a));
      }
      for (let j = n; j >= 0; j--) {
        const a = a0 + (j / n) * (Math.PI / 9);
        s.lineTo((BASKET_R - 3) * Math.cos(a), (BASKET_R - 3) * Math.sin(a));
      }
      s.closePath();
      return new THREE.ExtrudeGeometry(s, { depth: front - back - 3, bevelEnabled: false }).translate(0, 0, back + 3);
    }),
  ]);
  const friction: THREE.BufferGeometry[] = [];
  const plates: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 8; i++) {
    const z = back + 5 + i * 3.6;
    friction.push(ring(22, BASKET_R - 3.2, z, z + 2));
    if (i < 7) plates.push(ring(17, BASKET_R - 6, z + 2, z + 3.6));
  }
  const bolts = Array.from({ length: 6 }, (_, i) => {
    const a = (i / 6) * Math.PI * 2;
    return zCyl(3.5, front + 3.5, COVER_Z, 22 * Math.cos(a), 22 * Math.sin(a), 6);
  });
  return scaledGroup(
    mesh(spur(PRIMARY.z2, M_PRIMARY, PRIMARY_Z0, PRIMARY_Z1, 14, PHASE_CLUTCH), k.darkSteel()),
    mesh(basket, k.paint('#9aa0a7', 0.85, 0.32)),
    mesh(mergeList(friction), k.paint('#6b4a2e', 0.1, 0.85)),
    mesh(mergeList(plates), k.steel()),
    // Inner hub on the shaft splines and the pressure plate.
    mesh(mergeList([ring(R_MAIN, 16, back + 3, front), ring(R_MAIN, BASKET_R - 5, front, front + 3.5)]), k.paint('#b9bec5', 0.85, 0.28)),
    mesh(mergeList(bolts), k.chrome()),
  );
}

/** Shift drum (turned by the gear pedal), the fork rod and the three selector forks. Static, in mm. */
const ROD = { x: 690, y: 375 };
const DRUM = { x: 700, y: 338 };
const R_DRUM = 18;
export function shifter(k: MaterialKit): THREE.Group {
  const forks: THREE.BufferGeometry[] = [];
  const pins: THREE.BufferGeometry[] = [];
  const toDrum = dir(ROD, DRUM);
  const pl = Math.hypot(DRUM.x - ROD.x, DRUM.y - ROD.y) - (R_DRUM - 4);
  for (const f of FORKS) {
    const c = f.shaft === 'main' ? MAIN : CS;
    const g = GROOVE[f.shaft];
    const toward = dir(c, ROD);
    // Fork: a half ring in the collar groove, an arm to its boss on the rod.
    const s = new THREE.Shape();
    const n = 14;
    const half = (80 * Math.PI) / 180;
    for (let j = 0; j <= n; j++) {
      const a = toward - half + (j / n) * 2 * half;
      if (j === 0) s.moveTo(c.x + (g + 7) * Math.cos(a), c.y + (g + 7) * Math.sin(a));
      else s.lineTo(c.x + (g + 7) * Math.cos(a), c.y + (g + 7) * Math.sin(a));
    }
    for (let j = n; j >= 0; j--) {
      const a = toward - half + (j / n) * 2 * half;
      s.lineTo(c.x + (g + 0.3) * Math.cos(a), c.y + (g + 0.3) * Math.sin(a));
    }
    s.closePath();
    forks.push(new THREE.ExtrudeGeometry(s, { depth: 2.6, bevelEnabled: false }).translate(0, 0, f.at - 1.3));
    const from = g + 4;
    const len = Math.hypot(ROD.x - c.x, ROD.y - c.y) - from;
    forks.push(
      new THREE.BoxGeometry(len, 7, 2.6).translate(from + len / 2, 0, 0).rotateZ(toward).translate(c.x, c.y, f.at),
      zCyl(7, f.at - 5, f.at + 5, ROD.x, ROD.y, 20),
    );
    // Pin from the boss into the groove of the drum.
    pins.push(new THREE.CylinderGeometry(2.4, 2.4, pl, 10).rotateZ(-Math.PI / 2).translate(pl / 2, 0, 0).rotateZ(toDrum).translate(ROD.x, ROD.y, f.at));
  }
  // Drum: three grooves that wind round it (shown as rings), and the star of the gear-change detent.
  const drum = mergeList([zCyl(R_DRUM, -45, 72, DRUM.x, DRUM.y, 32), gear(6, 24, 7, 72, 77, 0).translate(DRUM.x, DRUM.y, 0)]);
  const grooves = FORKS.map((f) => ring(R_DRUM, R_DRUM + 0.6, f.at - 2, f.at + 2, 32).translate(DRUM.x, DRUM.y, 0));
  return scaledGroup(
    mesh(mergeList(forks), k.paint('#b8935a', 0.9, 0.3)),
    mesh(mergeList([zCyl(5, -40, 72, ROD.x, ROD.y, 16), ...pins]), k.bearingSteel()),
    mesh(drum, k.steel()),
    mesh(mergeList(grooves), k.darkSteel()),
  );
}
