/**
 * The rider of the air-flow calculation: a mannequin tucked in behind the screen, about 1.78 m tall, in race leathers
 * with a hump and a full-face helmet. The air cannot be calculated without a rider: tucked in, the body is about half
 * of what the wind meets.
 *
 * He is one smooth distance field (capsules that taper, and ellipsoids, blended into each other), turned into a mesh by
 * surface nets. Millimetres, in the bike's frame (x forwards, y up, z to the right). Seated on the model as measured:
 * grips at (1172, 885, ±285), pegs at about (450, 470, ±195), the seat's top at y ≈ 850 round x = 350, the tank's at
 * y ≈ 1010 round x = 850, the screen's edge at (1170, 1130).
 */
type P3 = [number, number, number];
type Shape = (x: number, y: number, z: number) => number;

/** A capsule from a (radius ra) to b (radius rb). */
const bone = (a: P3, b: P3, ra: number, rb: number): Shape => {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const l2 = d[0] ** 2 + d[1] ** 2 + d[2] ** 2;
  return (x, y, z) => {
    const h = Math.min(1, Math.max(0, ((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / l2));
    return Math.hypot(x - a[0] - d[0] * h, y - a[1] - d[1] * h, z - a[2] - d[2] * h) - (ra + (rb - ra) * h);
  };
};
/** An ellipsoid with half axes r, turned by `tilt` (rad) in the plane of the bike. */
const egg = (c: P3, r: P3, tilt = 0): Shape => {
  const cs = Math.cos(tilt);
  const sn = Math.sin(tilt);
  return (x, y, z) => {
    const dx = x - c[0];
    const dy = y - c[1];
    const u = (dx * cs + dy * sn) / r[0];
    const v = (-dx * sn + dy * cs) / r[1];
    const w = (z - c[2]) / r[2];
    const k0 = Math.hypot(u, v, w);
    const k1 = Math.hypot(u / r[0], v / r[1], w / r[2]);
    return k0 < 1e-6 ? -Math.min(...r) : (k0 * (k0 - 1)) / k1;
  };
};
const blend = (a: number, b: number, k: number): number => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - (h * h * k) / 4;
};

/** The right half's limbs; the left ones are their mirror image. */
const HIP: P3 = [330, 925, 92];
const KNEE: P3 = [688, 716, 226];
const ANKLE: P3 = [330, 588, 188];
const SHOULDER: P3 = [795, 1082, 168];
const ELBOW: P3 = [905, 880, 285];
const WRIST: P3 = [1118, 902, 286];

const trunk: [Shape, number][] = [
  [egg([312, 928, 0], [148, 112, 158], 0.35), 40], // hips
  [bone([390, 968, 0], [620, 1045, 0], 112, 126), 90], // waist and back
  [egg([690, 1055, 0], [185, 112, 180], 0.24), 80], // chest
  [egg([655, 1138, 0], [175, 58, 72], 0.2), 60], // the leathers' hump
  [bone([800, 1090, 0], [890, 1115, 0], 74, 70), 40], // neck
];
const limbs: [Shape, number][] = [
  [bone(HIP, [500, 830, 160], 90, 80), 60],
  [bone([500, 830, 160], KNEE, 80, 60), 40],
  [egg([700, 712, 226], [58, 56, 52]), 25], // knee
  [bone(KNEE, [560, 668, 214], 56, 62), 30],
  [bone([560, 668, 214], ANKLE, 62, 42), 40], // calf
  [bone(ANKLE, [330, 522, 188], 42, 38), 20], // heel
  [bone([335, 512, 188], [480, 488, 194], 38, 34), 26], // boot
  [bone([480, 488, 194], [535, 480, 196], 34, 28), 16], // toes on the peg
  [egg(SHOULDER, [78, 70, 72]), 60],
  [bone(SHOULDER, ELBOW, 60, 46), 40],
  [egg([898, 872, 288], [46, 46, 42]), 20], // elbow
  [bone(ELBOW, WRIST, 48, 31), 22],
  [bone([1140, 900, 286], [1172, 895, 286], 34, 36), 14], // cuff
  [bone([1172, 892, 246], [1172, 890, 322], 33, 31), 16], // fingers round the grip
];
/** The helmet stands clear of the shoulders (a small blend only): shell, chin bar, spoiler. */
const helmet: [Shape, number][] = [
  [egg([948, 1172, 0], [152, 134, 122], -0.1), 10],
  [egg([1022, 1116, 0], [86, 70, 84], -0.25), 45],
  [egg([830, 1206, 0], [88, 34, 66], 0.05), 50],
];
/** The visor's groove round the front of the helmet: how deep it is cut at a point of the shell (mm). */
function visor(x: number, y: number, z: number): number {
  const u = x - 948;
  const v = y - (1168 - 0.1 * u);
  const edge = Math.min(1, Math.max(0, (u - 20 - Math.abs(z) * 0.1) / 25)) * Math.min(1, Math.max(0, (46 - Math.abs(v)) / 9));
  return 5 * edge;
}

export function riderDistance(x: number, y: number, z: number): number {
  const az = Math.abs(z);
  let body = 1e9;
  for (const [f, k] of trunk) body = blend(body, f(x, y, z), k);
  let limb = 1e9;
  for (const [f, k] of limbs) limb = blend(limb, f(x, y, az), k);
  body = blend(body, limb, 40);
  let head = 1e9;
  for (const [f, k] of helmet) head = blend(head, f(x, y, z), k);
  return blend(body, head + visor(x, y, z), 10);
}

export interface NetMesh {
  position: Float32Array;
  index: Uint32Array;
}

/** Surface nets of `f` = 0 (inside: negative) on a grid of step h between two corners: one vertex per cell on the surface. */
export function surfaceNets(f: (i: number, j: number, k: number) => number, n: P3, at: (i: number, j: number, k: number) => P3): NetMesh {
  const [nx, ny, nz] = n;
  const val = new Float32Array(nx * ny * nz);
  const id = (i: number, j: number, k: number): number => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) val[id(i, j, k)] = f(i, j, k);
  const vert = new Int32Array(nx * ny * nz).fill(-1);
  const pos: number[] = [];
  const idx: number[] = [];
  const EDGES = [
    [0, 1], [2, 3], [4, 5], [6, 7],
    [0, 2], [1, 3], [4, 6], [5, 7],
    [0, 4], [1, 5], [2, 6], [3, 7],
  ];
  const c = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        let mask = 0;
        for (let q = 0; q < 8; q++) {
          c[q] = val[id(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))];
          if (c[q] < 0) mask |= 1 << q;
        }
        if (mask === 0 || mask === 255) continue;
        let x = 0;
        let y = 0;
        let z = 0;
        let m = 0;
        for (const [a, b] of EDGES) {
          if ((c[a] < 0) === (c[b] < 0)) continue;
          const t = c[a] / (c[a] - c[b]);
          x += (a & 1) + t * ((b & 1) - (a & 1));
          y += ((a >> 1) & 1) + t * (((b >> 1) & 1) - ((a >> 1) & 1));
          z += (a >> 2) + t * ((b >> 2) - (a >> 2));
          m++;
        }
        vert[id(i, j, k)] = pos.length / 3;
        pos.push(...at(i + x / m, j + y / m, k + z / m));
      }
  // A quad for every grid edge that crosses the surface.
  const quad = (a: number, b: number, d: number, e: number, flip: boolean): void => {
    if (a < 0 || b < 0 || d < 0 || e < 0) return;
    if (flip) idx.push(a, d, b, b, d, e);
    else idx.push(a, b, d, b, e, d);
  };
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const v = val[id(i, j, k)] < 0;
        if (v !== val[id(i + 1, j, k)] < 0) quad(vert[id(i, j - 1, k - 1)], vert[id(i, j, k - 1)], vert[id(i, j - 1, k)], vert[id(i, j, k)], !v);
        if (v !== val[id(i, j + 1, k)] < 0) quad(vert[id(i - 1, j, k - 1)], vert[id(i, j, k - 1)], vert[id(i - 1, j, k)], vert[id(i, j, k)], v);
        if (v !== val[id(i, j, k + 1)] < 0) quad(vert[id(i - 1, j - 1, k)], vert[id(i, j - 1, k)], vert[id(i - 1, j, k)], vert[id(i, j, k)], !v);
      }
  return { position: new Float32Array(pos), index: new Uint32Array(idx) };
}

/** The rider's mesh (mm). */
export function riderMesh(h = 9): NetMesh {
  const lo: P3 = [140, 430, -400];
  const n: P3 = [Math.ceil(1130 / h), Math.ceil(960 / h), Math.ceil(800 / h)];
  const at = (i: number, j: number, k: number): P3 => [lo[0] + i * h, lo[1] + j * h, lo[2] + k * h];
  return surfaceNets((i, j, k) => riderDistance(...at(i, j, k)), n, at);
}
