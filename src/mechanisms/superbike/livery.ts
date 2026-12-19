/**
 * Race livery: stickers laid on the painted bodywork, in colours that go with the red metallic: gloss black,
 * white, a dark anthracite and thin gold pinstripes (the gold of the fork tubes and the shock). An original
 * design with no names, makers' marks or logos, only the race number 7:
 * - each side fairing is "dipped" in black below a line that rises towards the nose, edged with a white and a
 *   gold pinstripe; over it a white blade runs back from the nose to a point, with black slashes over its
 *   front end; low at the back, an anthracite chequer fades into the black. The graphics keep clear of the
 *   opening behind the tank, through which the frame shows;
 * - the belly pan is black, with the pinstripes along its top and the chequer fading towards the back;
 * - a black stripe with gold edges runs over the tank and the tail, where it ends in a point;
 * - a 7 on an angled black board on the nose, and on both sides of the tail.
 *
 * Each sticker is drawn on a canvas and projected onto the part's paint (DecalGeometry): it follows the
 * curves of the panel like a real decal and moves, fades and comes off with its part. It is printed under
 * the clear coat, so the colour panel's paint shows round it. In tests (no DOM) there are none.
 */
import * as THREE from 'three';
import { DecalGeometry } from 'three/examples/jsm/geometries/DecalGeometry.js';
import type { MaterialKit } from '../../three/materials';
import { canvasTexture } from '../../three/decals';
import { S } from './params';

const WHITE = '#f4f4f1';
const BLACK = '#0b0c0e';
const ANTHRACITE = '#2c2f34';
const GOLD = '#c9a03e';

/** px per mm of the canvases: sharp up close, small enough for phones. */
const PX = 2.4;

/**
 * Draws in mm on a canvas of `w × h` mm: `X(f)` turns a distance `f` from the front edge into the canvas x
 * (the right side's sticker is the left one mirrored front to back; its lettering still reads normally).
 */
function sheet(w: number, h: number, draw: (ctx: CanvasRenderingContext2D, X: (f: number) => number, w: number, h: number) => void, mirror = false): THREE.Texture | null {
  return canvasTexture(Math.round(w * PX), Math.round(h * PX), (ctx) => {
    ctx.scale(PX, PX);
    draw(ctx, (f) => (mirror ? w - f : f), w, h);
  });
}

function poly(ctx: CanvasRenderingContext2D, pts: [number, number][]): void {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
}

// ---- Side fairings and belly ---------------------------------------------------------------------------

/** The side sticker covers x 620…1420 mm, y 370…910 mm of the fairing. */
const SIDE = { x0: 1420, x1: 620, y0: 910, y1: 370, z: 175, depth: 210 };
const SW = SIDE.x0 - SIDE.x1;
const SH = SIDE.y0 - SIDE.y1;

/** The top of the black, front to back (bike mm): it rises towards the nose. */
const DIP: [number, number][] = [
  [1440, 700],
  [1330, 668],
  [1200, 640],
  [1080, 620],
  [960, 610],
  [840, 614],
  [700, 619],
  [560, 618],
];
/** The dip line at x (linear between its points). */
function dipAt(x: number): number {
  for (let i = 1; i < DIP.length; i++) {
    const [x0, y0] = DIP[i - 1];
    const [x1, y1] = DIP[i];
    if (x <= x0 && x >= x1) return y0 + ((y1 - y0) * (x0 - x)) / (x0 - x1);
  }
  return x > DIP[0][0] ? DIP[0][1] : DIP[DIP.length - 1][1];
}

type At = (p: [number, number]) => [number, number];

/** A band following the dip line, from `d0` to `d1` mm above it. */
function dipBand(ctx: CanvasRenderingContext2D, at: At, d0: number, d1: number, colour: string): void {
  poly(ctx, [...DIP.map(([x, y]) => at([x, y + d1])), ...DIP.map(([x, y]) => at([x, y + d0])).reverse()]);
  ctx.fillStyle = colour;
  ctx.fill();
}

/** A chequer of `q` mm squares, anthracite on black, fading out from x0 towards x1 (bike mm). */
function chequer(ctx: CanvasRenderingContext2D, at: At, mirror: boolean, x0: number, x1: number, y0: number, rows: number, q: number): void {
  const cols = Math.floor(Math.abs(x0 - x1) / q);
  const dir = Math.sign(x1 - x0);
  for (let i = 0; i < cols; i++) {
    ctx.globalAlpha = Math.max(0, 1 - i / (cols - 1)) ** 1.2;
    for (let j = 0; j < rows; j++) {
      if ((i + j) % 2) continue;
      const [cx, cy] = at([x0 + dir * i * q, y0 + (j + 1) * q]);
      ctx.fillStyle = ANTHRACITE;
      // The square runs from its corner towards x1: right on the canvas when that is the canvas's way.
      ctx.fillRect((dir > 0) === mirror ? cx : cx - q, cy, q, q);
    }
  }
  ctx.globalAlpha = 1;
}

function sideSticker(mirror: boolean): THREE.Texture | null {
  return sheet(
    SW,
    SH,
    (ctx, X) => {
      const at: At = ([x, y]) => [X(SIDE.x0 - x), SIDE.y0 - y];
      // Black below the dip line, the chequer fading into it at the back.
      poly(ctx, [...DIP.map(([x, y]) => at([x, y])), at([560, 300]), at([1440, 300])]);
      ctx.fillStyle = BLACK;
      ctx.fill();
      chequer(ctx, at, mirror, 640, 900, 470, 5, 20);
      // White and gold pinstripes along it.
      dipBand(ctx, at, 5, 11, WHITE);
      dipBand(ctx, at, 16, 19, GOLD);
      // The white blade: deep at the nose, running back to a point.
      const blade: [number, number][] = [];
      for (let x = 1440; x >= 1030; x -= 10) {
        const f = (1440 - x) / 410;
        blade.push([x, dipAt(x) + 30 + 78 * (1 - f) ** 1.25]);
      }
      const under: [number, number][] = [];
      for (let x = 1030; x <= 1440; x += 10) under.push([x, dipAt(x) + 28]);
      poly(ctx, [...blade, ...under].map(at));
      ctx.fillStyle = WHITE;
      ctx.fill();
      // A gold line along the blade's top edge.
      ctx.beginPath();
      blade.forEach((p, i) => {
        const [cx, cy] = at([p[0], p[1] + 4]);
        if (i) ctx.lineTo(cx, cy);
        else ctx.moveTo(cx, cy);
      });
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      // Three black slashes over the blade's front, leaning back, each shorter and thinner.
      [
        [1410, 20, 130],
        [1362, 15, 112],
        [1322, 10, 94],
      ].forEach(([x, w, h]) => {
        const y = dipAt(x) + 22;
        const lean = h * 0.45;
        poly(ctx, [at([x, y]), at([x - w, y]), at([x - w - lean, y + h]), at([x - lean, y + h])]);
        ctx.fillStyle = BLACK;
        ctx.fill();
      });
    },
    mirror,
  );
}

/** The belly pan's side: x 440…1200 mm, y 100…460 mm. */
const BELLY = { x0: 1200, x1: 440, y0: 460, y1: 100, z: 100, depth: 230 };

function bellySticker(mirror: boolean): THREE.Texture | null {
  const w = BELLY.x0 - BELLY.x1;
  const h = BELLY.y0 - BELLY.y1;
  return sheet(
    w,
    h,
    (ctx, X) => {
      const at: At = ([x, y]) => [X(BELLY.x0 - x), BELLY.y0 - y];
      ctx.fillStyle = BLACK;
      ctx.fillRect(0, 0, w, h);
      // The pinstripes go on round the bottom of the side fairing (its lower edge is at 380…440 mm).
      const line = (y: number, t: number, colour: string): void => {
        poly(ctx, [at([1200, y + t]), at([440, y + t]), at([440, y]), at([1200, y])]);
        ctx.fillStyle = colour;
        ctx.fill();
      };
      line(392, 5, WHITE);
      line(380, 3, GOLD);
      chequer(ctx, at, mirror, 560, 860, 200, 6, 20);
    },
    mirror,
  );
}

// ---- Tank and tail stripe -----------------------------------------------------------------------------

/** A black stripe down the middle, edged in gold with a thin white line outside: `len` mm long. */
function stripe(len: number, across: number, point: boolean): THREE.Texture | null {
  return sheet(len, across, (ctx, _X, w, h) => {
    const mid = h / 2;
    const band = (z0: number, z1: number, colour: string): void => {
      ctx.fillStyle = colour;
      ctx.fillRect(0, mid - z1, w, z1 - z0);
      if (z0 > 0) ctx.fillRect(0, mid + z0, w, z1 - z0);
      else ctx.fillRect(0, mid, w, z1);
    };
    band(0, 40, WHITE);
    band(0, 37, BLACK);
    band(31, 34, GOLD);
    band(0, 28, BLACK);
    if (point) {
      // The stripe ends in a point at the back of the tail.
      ctx.globalCompositeOperation = 'destination-out';
      poly(ctx, [[w - 110, 0], [w, 0], [w, h], [w - 110, h], [w - 20, mid]]);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    }
  });
}

// ---- Race number --------------------------------------------------------------------------------------

/**
 * The race 7, drawn (not set in a font, so it looks the same everywhere): a sharp italic 7 with a chamfered
 * top bar, its stem split by a slanted cut. `h` mm tall, its middle at (cx, cy). The outline in a box 0.74 × 1
 * of the height, before the slant.
 */
const SEVEN: [number, number][] = [
  [0.08, 0],
  [0.74, 0],
  [0.74, 0.15],
  [0.42, 1],
  [0.13, 1],
  [0.44, 0.215],
  [0, 0.215],
];
function seven(ctx: CanvasRenderingContext2D, cx: number, cy: number, h: number, fill: string, line: string | null, lineW = 0.06): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.transform(1, 0, -0.26, 1, 0, 0); // a racing slant
  const pts = SEVEN.map(([x, y]): [number, number] => [(x - 0.37) * h, (y - 0.5) * h]);
  poly(ctx, pts);
  if (line) {
    ctx.lineJoin = 'miter';
    ctx.lineWidth = h * lineW;
    ctx.strokeStyle = line;
    ctx.stroke();
  }
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
}

/** The cut through the 7's stem (and its shadow): what is under the sticker shows through it. */
function splitSeven(ctx: CanvasRenderingContext2D, cx: number, cy: number, h: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.transform(1, 0, -0.26, 1, 0, 0);
  ctx.globalCompositeOperation = 'destination-out';
  poly(ctx, [
    [-0.36 * h, 0.13 * h],
    [0.36 * h, -0.02 * h],
    [0.36 * h, 0.03 * h],
    [-0.36 * h, 0.18 * h],
  ]);
  ctx.fill();
  ctx.restore();
}

/** Three speed stripes raking back from the leading edge: red, white, red, tapering. */
function speedStripes(ctx: CanvasRenderingContext2D, x: number, y: number, len: number, h: number): void {
  [['#c8102e', 0], [WHITE, 1], ['#c8102e', 2]].forEach(([c, i]) => {
    const t = (i as number) * h * 0.42;
    const l = len * (1 - (i as number) * 0.22);
    poly(ctx, [
      [x + t * 0.55, y + t],
      [x + t * 0.55 + l, y + t],
      [x + t * 0.55 + l - h * 0.55, y + t + h * 0.3],
      [x + t * 0.55 - h * 0.18, y + t + h * 0.3],
    ]);
    ctx.fillStyle = c as string;
    ctx.fill();
  });
}

/**
 * The 7 on a raked black board (nose): a gold edge and a thin red line inside it, speed stripes behind the
 * number, the 7 white with a red keyline over a gold drop shadow, its stem split. On the tail, alone: white with
 * a black keyline over the gold shadow, split the same way.
 */
function numberBoard(w: number, h: number, board: boolean): THREE.Texture | null {
  return sheet(w, h, (ctx) => {
    if (board) {
      const k = h * 0.42;
      const edge: [number, number][] = [[k + 2, 2], [w - 2, 2], [w - k - 2, h - 2], [2, h - 2]];
      poly(ctx, edge);
      ctx.fillStyle = BLACK;
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = GOLD;
      ctx.stroke();
      // The red line inside the gold one.
      const i = 4.2;
      poly(ctx, [[k + i + 1.4, i], [w - i, i], [w - k - i - 1.4, h - i], [i, h - i]]);
      ctx.lineWidth = 0.9;
      ctx.strokeStyle = '#c8102e';
      ctx.stroke();
      ctx.save();
      poly(ctx, edge);
      ctx.clip();
      speedStripes(ctx, w * 0.1, h * 0.58, w * 0.42, h * 0.2);
      ctx.restore();
      const n = h * 0.8;
      seven(ctx, w / 2 + 2.6 + n * 0.04, h / 2 + n * 0.04, n, GOLD, GOLD, 0.05);
      seven(ctx, w / 2 + 2.6, h / 2, n, WHITE, '#c8102e', 0.05);
      // The cut, filled with the board's black.
      ctx.save();
      ctx.translate(w / 2 + 2.6, h / 2);
      ctx.transform(1, 0, -0.26, 1, 0, 0);
      poly(ctx, [
        [-0.36 * n, 0.13 * n],
        [0.36 * n, -0.02 * n],
        [0.36 * n, 0.03 * n],
        [-0.36 * n, 0.18 * n],
      ]);
      ctx.clip();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = BLACK;
      ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      ctx.restore();
    } else {
      const n = h * 0.9;
      seven(ctx, w / 2 + n * 0.05, h / 2 + n * 0.04, n, GOLD, GOLD, 0.07);
      seven(ctx, w / 2, h / 2, n, WHITE, BLACK, 0.07);
      splitSeven(ctx, w / 2, h / 2, n);
    }
  });
}

// ---- Projection ---------------------------------------------------------------------------------------

/** A sticker: projected along `dir` (towards the viewer), its canvas x along `u`, centred at `at` (mm). */
interface Sticker {
  tex: () => THREE.Texture | null;
  at: [number, number, number];
  size: [number, number, number];
  dir: THREE.Vector3;
  u: THREE.Vector3;
  /** Faces turned further than this from `dir` are left bare (they would only show a smear). */
  minFacing?: number;
  /**
   * Faces turned the other way take it too: some of the model's shells (the belly pan, parts of the side
   * fairings) have their normals turned in. Not over the tank and the tail, where the faces turned away are
   * the undersides, which the sticker must not reach.
   */
  eitherWay?: boolean;
}

const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);
const neg = (v: THREE.Vector3): THREE.Vector3 => v.clone().negate();

/** A sticker on one side of the bike (−1 left, 1 right), drawn front to back (mirrored on the right). */
function onSide(side: -1 | 1, tex: (mirror: boolean) => THREE.Texture | null, box: { x0: number; x1: number; y0: number; y1: number; z: number; depth: number }): Sticker {
  const left = side < 0;
  return {
    tex: () => tex(!left),
    at: [(box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2, side * box.z],
    size: [box.x0 - box.x1, box.y0 - box.y1, box.depth],
    dir: left ? neg(Z) : Z,
    u: left ? neg(X) : X,
    // Low: the black and the blade are plain colour, so even steep faces (round the vents) take them cleanly.
    minFacing: 0.1,
    eitherWay: true,
  };
}

const STICKERS: Record<string, Sticker[]> = {
  sideL: [onSide(-1, sideSticker, SIDE)],
  sideR: [onSide(1, sideSticker, SIDE)],
  belly: [onSide(-1, bellySticker, BELLY), onSide(1, bellySticker, BELLY)],
  tank: [{ tex: () => stripe(640, 84, false), at: [800, 960, 0], size: [640, 84, 200], dir: Y, u: neg(X), minFacing: 0.45 }],
  tail: [
    { tex: () => stripe(400, 84, true), at: [120, 1000, 0], size: [400, 84, 220], dir: Y, u: neg(X), minFacing: 0.45 },
    ...([-1, 1] as const).map((s) => ({ tex: () => numberBoard(110, 92, false), at: [222, 912, s * 130] as [number, number, number], size: [110, 92, 120] as [number, number, number], dir: s < 0 ? neg(Z) : Z, u: s < 0 ? neg(X) : X, minFacing: 0.35 })),
  ],
  nose: [{ tex: () => numberBoard(110, 64, true), at: [1500, 812, 0], size: [110, 64, 220], dir: X, u: neg(Z), minFacing: 0.4 }],
};

/** The painted shell of each part the stickers go on. */
const PAINTED: Record<string, string> = { sideL: 'body_red_paint', sideR: 'body_red_paint', belly: 'body_red_paint', tank: 'body_red_paint.005', tail: 'body_red_paint', nose: 'body_red_paint' };

function stickerMaterial(tex: THREE.Texture): THREE.MeshPhysicalMaterial {
  const m = new THREE.MeshPhysicalMaterial({
    name: 'livery',
    map: tex,
    transparent: true,
    metalness: 0.05,
    roughness: 0.34,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
    depthWrite: false,
    // Both faces: some of the model's shells are wound inside out in places.
    side: THREE.DoubleSide,
  });
  m.userData.noCap = true;
  return m;
}

/**
 * Leaves out the triangles of a decal turned further than `min` (cosine) from the projector's direction (or,
 * `eitherWay`, from its line).
 */
function facing(geo: THREE.BufferGeometry, dir: THREE.Vector3, min: number, eitherWay: boolean): THREE.BufferGeometry {
  const pos = geo.attributes.position;
  const nor = geo.attributes.normal;
  const uv = geo.attributes.uv;
  const keep: number[] = [];
  const n = new THREE.Vector3();
  for (let t = 0; t < pos.count; t += 3) {
    n.set(0, 0, 0);
    for (let j = 0; j < 3; j++) n.add(new THREE.Vector3().fromBufferAttribute(nor, t + j));
    const d = n.normalize().dot(dir);
    if ((eitherWay ? Math.abs(d) : d) >= min) keep.push(t, t + 1, t + 2);
  }
  const out = new THREE.BufferGeometry();
  const pick = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, size: number): THREE.BufferAttribute => {
    const arr = new Float32Array(keep.length * size);
    keep.forEach((i, k) => {
      for (let c = 0; c < size; c++) arr[k * size + c] = a.getComponent(i, c);
    });
    return new THREE.BufferAttribute(arr, size);
  };
  out.setAttribute('position', pick(pos, 3));
  out.setAttribute('normal', pick(nor, 3));
  out.setAttribute('uv', pick(uv, 2));
  return out;
}

/**
 * Lays the part's stickers on its paint (the mesh `${id}:${paint}` of a part built by bikePart) and returns
 * the part. The ghost kit of the assembly game and the tests (no canvas) get the bare part.
 */
export function withLivery(id: string, part: THREE.Object3D, k: MaterialKit): THREE.Object3D {
  const list = STICKERS[id];
  if (!list || k.steel() === k.steel()) return part;
  const shell = part.children.find((c) => c.name === `${id}:${PAINTED[id]}`) as THREE.Mesh | undefined;
  if (!shell) return part;
  const target = new THREE.Mesh(shell.geometry);
  target.matrixWorld.copy(shell.matrix);
  for (const s of list) {
    const tex = s.tex();
    if (!tex) continue;
    // Canvas x along u, canvas up along v = dir × u, projected along −dir: the decal frame is (u, v, dir).
    const frame = new THREE.Matrix4().makeBasis(s.u, s.dir.clone().cross(s.u), s.dir);
    const at = new THREE.Vector3(...s.at).multiplyScalar(S);
    const size = new THREE.Vector3(...s.size).multiplyScalar(S);
    const geo = facing(new DecalGeometry(target, at, new THREE.Euler().setFromRotationMatrix(frame), size), s.dir, s.minFacing ?? 0.3, s.eitherWay ?? false);
    if (!geo.attributes.position.count) continue;
    const m = new THREE.Mesh(geo, stickerMaterial(tex));
    m.name = `${id}:livery`;
    m.renderOrder = 2;
    m.matrixAutoUpdate = false; // the decal is already where the shell is (DecalGeometry works in its frame)
    part.add(m);
  }
  return part;
}
