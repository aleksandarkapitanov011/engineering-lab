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
 * - a plain white 7 on a black board that tapers with the nose, and the same 7 on both sides of the tail.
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

/** The side sticker covers x 620…1420 mm, y 345…910 mm of the fairing: down past its bottom edge. */
const SIDE = { x0: 1420, x1: 620, y0: 910, y1: 345, z: 175, depth: 210 };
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

/** A black stripe down the middle, edged in gold with a thin white line outside: `len` mm long, `half` mm to each side. */
function stripe(len: number, across: number, half: number, point: boolean): THREE.Texture | null {
  return sheet(len, across, (ctx, _X, w, h) => {
    const mid = h / 2;
    const band = (r0: number, r1: number, colour: string): void => {
      const [z0, z1] = [(r0 * half) / 40, (r1 * half) / 40];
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
      // The stripe ends in a point at the back of the tail, before the hump folds down into the lights.
      ctx.globalCompositeOperation = 'destination-out';
      poly(ctx, [[w - 190, 0], [w, 0], [w, h], [w - 190, h], [w - 45, mid]]);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    }
  });
}

// ---- Race number --------------------------------------------------------------------------------------

/**
 * The race 7, drawn (not set in a font, so it looks the same everywhere): a sharp italic 7 with a chamfered
 * top bar. `h` mm tall, its middle at (cx, cy), leaning by `slant`. The outline in a box 0.74 × 1 of the height,
 * before the slant.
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
function seven(ctx: CanvasRenderingContext2D, cx: number, cy: number, h: number, fill: string, line: string | null, lineW: number, slant: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.transform(1, 0, -slant, 1, 0, 0);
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

/**
 * The nose's board (mm): black, wide at the screen and narrower towards the tip, as the nose itself, with a gold
 * edge. Only the 7 on it, white and as tall as the board allows: it must read from the side of the track.
 */
function noseBoard(w: number, h: number): THREE.Texture | null {
  return sheet(w, h, (ctx) => {
    const edge = (i: number): [number, number][] => [[i, i], [w - i, i], [w - i, h * 0.34], [w * 0.77 - i * 0.6, h - i], [w * 0.23 + i * 0.6, h - i], [i, h * 0.34]];
    poly(ctx, edge(0.5));
    ctx.fillStyle = BLACK;
    ctx.fill();
    poly(ctx, edge(3));
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = GOLD;
    ctx.stroke();
    seven(ctx, w / 2, h / 2, h * 0.76, WHITE, null, 0, 0.14);
  });
}

/** The 7 on the tail, the nose's one straight on the paint: white with a black keyline. */
function tailNumber(w: number, h: number): THREE.Texture | null {
  return sheet(w, h, (ctx) => seven(ctx, w / 2, h / 2, h * 0.88, WHITE, BLACK, 0.09, 0.14));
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
  /**
   * Where the sticker is one plain colour (bike mm): there every face takes it, however steep – there is nothing
   * to smear, and a fold of the panel left bare would show as a red patch in the black.
   */
  plain?: (x: number, y: number) => boolean;
}

const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);
const neg = (v: THREE.Vector3): THREE.Vector3 => v.clone().negate();

/** A sticker on one side of the bike (−1 left, 1 right), drawn front to back (mirrored on the right). */
function onSide(side: -1 | 1, tex: (mirror: boolean) => THREE.Texture | null, box: { x0: number; x1: number; y0: number; y1: number; z: number; depth: number }, plain: (x: number, y: number) => boolean): Sticker {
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
    plain,
  };
}

/** Below the dip line the side is plain black; so is the belly under its pinstripes. */
const sidePlain = (x: number, y: number): boolean => y < dipAt(x);
const bellyPlain = (_x: number, y: number): boolean => y < 380;

const STICKERS: Record<string, Sticker[]> = {
  sideL: [onSide(-1, sideSticker, SIDE, sidePlain)],
  sideR: [onSide(1, sideSticker, SIDE, sidePlain)],
  belly: [onSide(-1, bellySticker, BELLY, bellyPlain), onSide(1, bellySticker, BELLY, bellyPlain)],
  tank: [{ tex: () => stripe(640, 84, 40, false), at: [800, 960, 0], size: [640, 84, 200], dir: Y, u: neg(X), minFacing: 0.45 }],
  tail: [
    // Narrower than the tank's: all on top of the hump, clear of the crease along its sides (31 … 36 mm out).
    { tex: () => stripe(400, 84, 23, true), at: [120, 1000, 0], size: [400, 84, 220], dir: Y, u: neg(X), minFacing: 0.15 },
    ...([-1, 1] as const).map((s) => ({ tex: () => tailNumber(110, 92), at: [222, 912, s * 130] as [number, number, number], size: [110, 92, 120] as [number, number, number], dir: s < 0 ? neg(Z) : Z, u: s < 0 ? neg(X) : X, minFacing: 0.35 })),
  ],
  nose: [{ tex: () => noseBoard(136, 84), at: [1500, 804, 0], size: [136, 84, 220], dir: X, u: neg(Z), minFacing: 0.4 }],
};

/** The painted shells of each part the stickers go on (the side panels have an insert by the vent of their own). */
const SIDE_PAINT = ['body_red_paint', 'body_red_paint.002'];
const PAINTED: Record<string, string[]> = {
  sideL: SIDE_PAINT,
  sideR: SIDE_PAINT,
  belly: ['body_red_paint'],
  tank: ['body_red_paint.005'],
  tail: ['body_red_paint'],
  nose: ['body_red_paint'],
};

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
 * `eitherWay`, from its line), except those wholly in its `plain` area.
 */
function facing(geo: THREE.BufferGeometry, { dir, minFacing: min = 0.3, eitherWay = false, plain }: Sticker): THREE.BufferGeometry {
  const pos = geo.attributes.position;
  const nor = geo.attributes.normal;
  const uv = geo.attributes.uv;
  const keep: number[] = [];
  const n = new THREE.Vector3();
  for (let t = 0; t < pos.count; t += 3) {
    n.set(0, 0, 0);
    for (let j = 0; j < 3; j++) n.add(new THREE.Vector3().fromBufferAttribute(nor, t + j));
    const d = n.normalize().dot(dir);
    const inPlain = plain && [t, t + 1, t + 2].every((i) => plain(pos.getX(i) / S, pos.getY(i) / S));
    if (inPlain || (eitherWay ? Math.abs(d) : d) >= min) keep.push(t, t + 1, t + 2);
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
 * Lays the part's stickers on its paint (the meshes `${id}:${paint}` of a part built by bikePart) and returns
 * the part. The ghost kit of the assembly game and the tests (no canvas) get the bare part.
 */
export function withLivery(id: string, part: THREE.Object3D, k: MaterialKit): THREE.Object3D {
  const list = STICKERS[id];
  if (!list || k.steel() === k.steel()) return part;
  const shells = part.children.filter((c) => PAINTED[id].some((p) => c.name === `${id}:${p}`)) as THREE.Mesh[];
  for (const s of shells.length ? list : []) {
    const tex = s.tex();
    if (!tex) continue;
    const material = stickerMaterial(tex);
    // Canvas x along u, canvas up along v = dir × u, projected along −dir: the decal frame is (u, v, dir).
    const frame = new THREE.Matrix4().makeBasis(s.u, s.dir.clone().cross(s.u), s.dir);
    const at = new THREE.Vector3(...s.at).multiplyScalar(S);
    const size = new THREE.Vector3(...s.size).multiplyScalar(S);
    for (const shell of shells) {
      const target = new THREE.Mesh(shell.geometry);
      target.matrixWorld.copy(shell.matrix);
      const geo = facing(new DecalGeometry(target, at, new THREE.Euler().setFromRotationMatrix(frame), size), s);
      if (!geo.attributes.position.count) continue;
      const m = new THREE.Mesh(geo, material);
      m.name = `${id}:livery`;
      m.renderOrder = 2;
      m.matrixAutoUpdate = false; // the decal is already where the shell is (DecalGeometry works in its frame)
      part.add(m);
    }
  }
  return part;
}
