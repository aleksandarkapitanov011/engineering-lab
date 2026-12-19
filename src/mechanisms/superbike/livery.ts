/**
 * Race livery: stickers laid on the painted bodywork. An original design, no maker's names or logos: a white
 * sweep with black and silver pinstripes rising along each side fairing towards the tank, a fading
 * chequered flag low at the front, the lab's team name, twin stripes over the tank and the tail, and the
 * race number on the nose and both sides of the tail.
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

const NUMBER = '27';
const TEAM = 'ENGINEERING LAB';
const WHITE = '#f4f4f1';
const BLACK = '#0d0e10';
const SILVER = '#a9afb7';
const FONT = '"Arial Black", "Helvetica Neue", Arial, sans-serif';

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

/** Bold italic lettering with a thin keyline, `size` mm tall, centred on (x, y) and turned by `angle`. */
function lettering(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, fill: string, line: string | null, angle = 0, spacing = 0): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.transform(1, 0, -0.18, 1, 0, 0); // italic slant
  ctx.font = `italic 900 ${size}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if ('letterSpacing' in ctx) (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${spacing}px`;
  if (line) {
    ctx.lineJoin = 'round';
    ctx.lineWidth = size * 0.14;
    ctx.strokeStyle = line;
    ctx.strokeText(text, 0, 0);
  }
  ctx.fillStyle = fill;
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

// ---- Side fairings --------------------------------------------------------------------------------------

/** The side sticker covers x 620…1420 mm, y 390…910 mm of the fairing. */
const SIDE = { x0: 1420, x1: 620, y0: 910, y1: 390, z: 175, depth: 210 };
const SW = SIDE.x0 - SIDE.x1;
const SH = SIDE.y0 - SIDE.y1;

/** The sweep's upper edge, front to back, in bike mm (x, y). */
const SWEEP_TOP: [number, number][] = [
  [1405, 642],
  [1250, 700],
  [1100, 762],
  [960, 830],
  [820, 892],
  [650, 912],
];
const SWEEP_LOW: [number, number][] = [
  [1385, 566],
  [1250, 622],
  [1100, 690],
  [960, 762],
  [820, 826],
  [650, 852],
];

function sideSticker(mirror: boolean): THREE.Texture | null {
  return sheet(
    SW,
    SH,
    (ctx, X) => {
      const at = ([x, y]: [number, number], dy = 0): [number, number] => [X(SIDE.x0 - x), SIDE.y0 - (y + dy)];
      // Silver and black pinstripes under the sweep, then the white sweep itself.
      poly(ctx, [...SWEEP_LOW.map((p) => at(p, -14)), ...SWEEP_LOW.map((p) => at(p, -18)).reverse()]);
      ctx.fillStyle = SILVER;
      ctx.fill();
      poly(ctx, [...SWEEP_LOW.map((p) => at(p, 0)), ...SWEEP_LOW.map((p) => at(p, -10)).reverse()]);
      ctx.fillStyle = BLACK;
      ctx.fill();
      poly(ctx, [...SWEEP_TOP.map((p) => at(p)), ...SWEEP_LOW.map((p) => at(p)).reverse()]);
      ctx.fillStyle = WHITE;
      ctx.fill();
      // A black flash cutting into the sweep's front end.
      poly(ctx, [at([1405, 642]), at([1330, 670]), at([1290, 596]), at([1385, 566])]);
      ctx.fillStyle = BLACK;
      ctx.fill();
      // The team name along the sweep, rising with it towards the tank.
      const a = Math.atan2(830 - 700, 1250 - 960);
      const [tx, ty] = at([1105, 726]);
      lettering(ctx, TEAM, tx, ty, 30, BLACK, null, mirror ? a : -a, 1.5);
      // Chequered flag low at the front, fading towards the back.
      const q = 21;
      for (let i = 0; i < 13; i++) {
        for (let j = 0; j < 4; j++) {
          ctx.globalAlpha = Math.max(0, 1 - i / 12) ** 0.9;
          ctx.fillStyle = (i + j) % 2 ? BLACK : WHITE;
          const [cx, cy] = at([1345 - i * q, 556 - j * q]);
          ctx.fillRect(mirror ? cx - q : cx, cy, q, q);
        }
      }
      ctx.globalAlpha = 1;
      // Small team stickers low at the back of the panel.
      const [sx, sy] = at([880, 470]);
      lettering(ctx, 'LAB RACING TEAM', sx, sy, 15, WHITE, null, 0, 1);
      const [nx, ny] = at([880, 446]);
      lettering(ctx, `V4 · 1103 cc · #${NUMBER}`, nx, ny, 10, SILVER, null, 0, 1);
    },
    mirror,
  );
}

// ---- Tank and tail stripes ----------------------------------------------------------------------------

/** Twin stripes either side of the middle: white, keylined in black, `len` mm long. */
function stripes(len: number, across: number, fade: 'none' | 'back'): THREE.Texture | null {
  return sheet(len, across, (ctx, _X, w, h) => {
    const mid = h / 2;
    const band = (z0: number, z1: number, colour: string): void => {
      ctx.fillStyle = colour;
      ctx.fillRect(0, mid + z0, w, z1 - z0);
      ctx.fillRect(0, mid - z1, w, z1 - z0);
    };
    band(3, 45, BLACK);
    band(5, 40, WHITE);
    band(19, 22, BLACK);
    if (fade === 'back') {
      // The stripes end in a slant at the back of the tail.
      ctx.globalCompositeOperation = 'destination-out';
      poly(ctx, [[w - 40, 0], [w, 0], [w, h], [w - 70, h]]);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    }
  });
}

// ---- Race number --------------------------------------------------------------------------------------

/** The number on a white plate with rounded corners (nose) or alone, white with a black keyline (tail). */
function numberPlate(w: number, h: number, plate: boolean): THREE.Texture | null {
  return sheet(w, h, (ctx) => {
    if (plate) {
      ctx.fillStyle = WHITE;
      ctx.beginPath();
      ctx.roundRect(2, 2, w - 4, h - 4, h * 0.28);
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = BLACK;
      ctx.stroke();
      lettering(ctx, NUMBER, w / 2, h / 2 + 1, h * 0.78, BLACK, null);
    } else lettering(ctx, NUMBER, w / 2, h / 2, h * 0.8, WHITE, BLACK);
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
}

const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);
const neg = (v: THREE.Vector3): THREE.Vector3 => v.clone().negate();

function sideStickers(side: -1 | 1): Sticker[] {
  const left = side < 0;
  return [
    {
      tex: () => sideSticker(!left),
      at: [(SIDE.x0 + SIDE.x1) / 2, (SIDE.y0 + SIDE.y1) / 2, side * SIDE.z],
      size: [SW, SH, SIDE.depth],
      dir: left ? neg(Z) : Z,
      u: left ? neg(X) : X,
      minFacing: 0.3,
    },
  ];
}

const STICKERS: Record<string, Sticker[]> = {
  sideL: sideStickers(-1),
  sideR: sideStickers(1),
  tank: [{ tex: () => stripes(640, 96, 'none'), at: [800, 960, 0], size: [640, 96, 200], dir: Y, u: neg(X), minFacing: 0.45 }],
  tail: [
    { tex: () => stripes(400, 96, 'back'), at: [120, 1000, 0], size: [400, 96, 220], dir: Y, u: neg(X), minFacing: 0.45 },
    ...([-1, 1] as const).map((s) => ({ tex: () => numberPlate(130, 82, false), at: [222, 912, s * 130] as [number, number, number], size: [130, 82, 120] as [number, number, number], dir: s < 0 ? neg(Z) : Z, u: s < 0 ? neg(X) : X, minFacing: 0.35 })),
  ],
  nose: [{ tex: () => numberPlate(118, 62, true), at: [1500, 812, 0], size: [118, 62, 220], dir: X, u: neg(Z), minFacing: 0.4 }],
};

/** The painted shell of each part the stickers go on. */
const PAINTED: Record<string, string> = { sideL: 'body_red_paint', sideR: 'body_red_paint', tank: 'body_red_paint.005', tail: 'body_red_paint', nose: 'body_red_paint' };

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
  });
  m.userData.noCap = true;
  return m;
}

/** Leaves out the triangles of a decal that face away from the projector by more than `min` (cosine). */
function facing(geo: THREE.BufferGeometry, dir: THREE.Vector3, min: number): THREE.BufferGeometry {
  const pos = geo.attributes.position;
  const nor = geo.attributes.normal;
  const uv = geo.attributes.uv;
  const keep: number[] = [];
  const n = new THREE.Vector3();
  for (let t = 0; t < pos.count; t += 3) {
    n.set(0, 0, 0);
    for (let j = 0; j < 3; j++) n.add(new THREE.Vector3().fromBufferAttribute(nor, t + j));
    if (n.normalize().dot(dir) >= min) keep.push(t, t + 1, t + 2);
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
    const geo = facing(new DecalGeometry(target, at, new THREE.Euler().setFromRotationMatrix(frame), size), s.dir, s.minFacing ?? 0.3);
    if (!geo.attributes.position.count) continue;
    const m = new THREE.Mesh(geo, stickerMaterial(tex));
    m.name = `${id}:livery`;
    m.renderOrder = 2;
    m.matrixAutoUpdate = false; // the decal is already where the shell is (DecalGeometry works in its frame)
    part.add(m);
  }
  return part;
}
