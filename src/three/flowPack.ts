/**
 * The air round a model, worked out once (scripts/bake-flow.mjs) and shipped as one small file: the pressure round the
 * surface, a slice along the middle, streamlines, the wake and the body of the rider. All in ratios (u/V and c_p), so
 * that one calculation serves every speed. Lengths are in mm of the model's frame: x forwards, y up, z to the right.
 *
 * The file: 'FLOW', version, length of the header, the header (JSON), then the arrays one after another; gzipped.
 */
import { unzip } from './partsPack';

const MAGIC = 0x574f4c46;
const VERSION = 1;

/** Ranges of the numbers kept in 8 bits. */
export const CP_RANGE = [-2.5, 1.5] as const;
export const SPEED_RANGE = [0, 2] as const;
export const toByte = (v: number, [lo, hi]: readonly [number, number]): number => Math.round(Math.min(1, Math.max(0, (v - lo) / (hi - lo))) * 255);
export const fromByte = (b: number, [lo, hi]: readonly [number, number]): number => lo + (b / 255) * (hi - lo);

/** A regular grid: how many points, the first one (mm) and the step from one to the next (mm; x runs backwards). */
export interface FlowGrid {
  n: [number, number, number];
  from: [number, number, number];
  step: [number, number, number];
}

export interface FlowInfo {
  /** Drag area c·A (m²) from the balance of momentum, and the frontal area A (m²). */
  cda: number;
  area: number;
  /** The calculation: cell size (mm), cells (millions), steps. */
  cell: number;
  cells: number;
  steps: number;
  volume: FlowGrid;
  slice: FlowGrid;
  /** The wake shows behind the body: it fades in from the first x to the second (mm). */
  wakeFrom: [number, number];
  /** Points of each streamline. */
  lines: number[];
}

export interface FlowData extends FlowInfo {
  /** c_p round the body (8 bits, CP_RANGE), x fastest. Inside the body: that of the nearest air. */
  cp: Uint8Array;
  /** The slice z = 0, four bytes a point: speed, c_p, 255 in the air / 128 in the skin of the body / 0 in it, 255. */
  plane: Uint8Array;
  /** Streamlines: x, y, z (mm); speed (8 bits, SPEED_RANGE); how far the free wind gets meanwhile (mm). */
  linePoints: Int16Array;
  lineSpeed: Uint8Array;
  lineTime: Uint16Array;
  /** The wake: where the air has lost most of its energy; the speed there. */
  wake: Int16Array;
  wakeIndex: Uint32Array;
  wakeSpeed: Uint8Array;
  /** The rider. */
  body: Int16Array;
  bodyIndex: Uint32Array;
}

const ARRAYS = {
  cp: Uint8Array,
  plane: Uint8Array,
  linePoints: Int16Array,
  lineSpeed: Uint8Array,
  lineTime: Uint16Array,
  wake: Int16Array,
  wakeIndex: Uint32Array,
  wakeSpeed: Uint8Array,
  body: Int16Array,
  bodyIndex: Uint32Array,
} as const;
type Name = keyof typeof ARRAYS;
const NAMES = Object.keys(ARRAYS) as Name[];

export function writeFlow(data: FlowData): Uint8Array {
  const info: Record<string, unknown> = { ...data, sizes: NAMES.map((n) => data[n].length) };
  for (const n of NAMES) delete info[n];
  const text = new TextEncoder().encode(JSON.stringify(info));
  const pad = (n: number): number => (n + 3) & ~3;
  const out = new Uint8Array(12 + pad(text.length) + NAMES.reduce((a, n) => a + pad(data[n].byteLength), 0));
  out.fill(32, 12, 12 + pad(text.length));
  new Uint32Array(out.buffer, 0, 3).set([MAGIC, VERSION, pad(text.length)]);
  out.set(text, 12);
  let at = 12 + pad(text.length);
  for (const n of NAMES) {
    const a = data[n];
    out.set(new Uint8Array(a.buffer, a.byteOffset, a.byteLength), at);
    at += pad(a.byteLength);
  }
  return out;
}

export async function readFlow(file: ArrayBuffer): Promise<FlowData> {
  const buf = await unzip(file);
  const [magic, version, length] = new Uint32Array(buf, 0, 3);
  if (magic !== MAGIC || version !== VERSION) throw new Error('not a flow file of this version');
  const { sizes, ...info } = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 12, length))) as FlowInfo & { sizes: number[] };
  const out: Record<string, unknown> = { ...info };
  let at = 12 + length;
  NAMES.forEach((n, i) => {
    const a = new ARRAYS[n](buf, at, sizes[i]);
    out[n] = a;
    at += (a.byteLength + 3) & ~3;
  });
  return out as unknown as FlowData;
}
