/** Shaft hardware and joints in mm. Parts are centred on Z unless a mounting face is specified. */
import * as T from 'three';
import { assertPositive, type BoltHeadDims, type BoltSpec } from '../core/engineering';
import { circlePath, extrudeCentered, keyedBorePath, merge, revolve, ringProfile, shapeFromPoints } from '../three/geom';
import type { MaterialKit } from '../three/materials';

export interface SleeveSpec { d: number; D: number; length: number }
export interface PinSpec { d: number; length: number }
export interface KeySpec { width: number; height: number; length: number }

function dimensions(...values: number[]) {
  for (const n of values) assertPositive('dimension or wall thickness', n);
}

function sleeve({ d, D, length }: SleeveSpec) {
  dimensions(d, D - d, length);
  const c = Math.min(0.5, (D - d) / 8, length / 5);
  return revolve(ringProfile(d / 2, D / 2, -length / 2, length / 2, c), 96);
}

export function buildWasher(spec: SleeveSpec, kit: MaterialKit) {
  return new T.Mesh(sleeve(spec), kit.steel());
}

export function buildBushing(spec: SleeveSpec & { flange?: { D: number; thickness: number } }, kit: MaterialKit) {
  const { d, D, length, flange } = spec;
  if (!flange) return new T.Mesh(sleeve(spec), kit.paint('#bb884a', 0.78, 0.34));
  dimensions(d, D - d, flange.D - D, flange.thickness, length - flange.thickness);
  // Length includes the flange. A single continuous bore avoids a seam on the running surface.
  const a = d / 2, b = D / 2, f = flange.D / 2, z = length / 2, shoulder = z - flange.thickness;
  const c = Math.min(0.4, (b - a) / 3, (f - b) / 3, flange.thickness / 3, (length - flange.thickness) / 3);
  const geometry = revolve([[a+c,-z],[b-c,-z],[b,-z+c],[b,shoulder],[f-c,shoulder],[f,shoulder+c],
    [f,z-c],[f-c,z],[a+c,z],[a,z-c],[a,-z+c],[a+c,-z]], 96);
  return new T.Mesh(geometry, kit.paint('#bb884a', 0.78, 0.34));
}

export function buildPin({ d, length }: PinSpec, kit: MaterialKit) {
  dimensions(d, length);
  const c = Math.min(d / 10, length / 5, 0.8), r = d / 2, z = length / 2;
  return new T.Mesh(revolve([[0,-z],[r-c,-z],[r,-z+c],[r,z-c],[r-c,z],[0,z]], 96), kit.bearingSteel());
}

/** Parallel key with rounded ends. Height is radial (+X), width tangential (Y). */
export function buildKey({ width, height, length }: KeySpec, kit: MaterialKit) {
  dimensions(width, height, length - width);
  const r = width / 2, end = (length - width) / 2;
  const shape = new T.Shape();
  shape.absarc(end, 0, r, -Math.PI / 2, Math.PI / 2, false);
  shape.absarc(-end, 0, r, Math.PI / 2, 1.5 * Math.PI, false);
  const g = extrudeCentered(shape, height, { curveSegments: 12, bevel: Math.min(0.2, height / 5, r / 5) });
  return new T.Mesh(g.rotateY(Math.PI / 2), kit.darkSteel());
}

/** A rigid sleeve coupling with a through keyway shared by the two shaft ends. */
export function buildCoupling(spec: SleeveSpec & { keyWidth: number; keyDepth: number }, kit: MaterialKit) {
  const { d, D, length, keyWidth, keyDepth } = spec;
  dimensions(d - keyWidth, length, keyWidth, keyDepth, D - Math.hypot(d + 2 * keyDepth, keyWidth));
  const body = new T.Shape();
  body.absarc(0, 0, D / 2, 0, Math.PI * 2, false);
  body.holes.push(keyedBorePath(d / 2, keyWidth, keyDepth));
  return new T.Mesh(extrudeCentered(body, length), kit.steel());
}

export function buildORing({ d, section }: { d: number; section: number }, kit: MaterialKit) {
  dimensions(d, section);
  return new T.Mesh(new T.TorusGeometry((d + section) / 2, section / 2, 16, 96), kit.paint('#292d32', 0, 0.72));
}

/** Split retaining ring with a gap centred on +X and two plier holes. */
export function buildRetainingRing(spec: SleeveSpec & { gapRad: number; holeD: number }, kit: MaterialKit) {
  const { d, D, length, gapRad, holeD } = spec;
  dimensions(d, length, gapRad, Math.PI - gapRad, holeD, (D - d) / 2 - holeD);
  const shape = new T.Shape(), a = gapRad / 2, r = (d + D) / 4;
  shape.absarc(0, 0, D / 2, a, 2 * Math.PI - a, false);
  shape.absarc(0, 0, d / 2, -a, a - 2 * Math.PI, true);
  const angle = a + Math.asin(holeD / (2 * r)) * 1.5;
  dimensions(Math.PI - angle - Math.asin(holeD / (2 * r)));
  for (const side of [-1, 1]) shape.holes.push(circlePath(holeD / 2, r * Math.cos(angle), side * r * Math.sin(angle)));
  return new T.Mesh(extrudeCentered(shape, length), kit.darkSteel());
}

function hexagon(s: number) {
  return shapeFromPoints(Array.from({ length: 6 }, (_, i) => {
    const angle = i * Math.PI / 3, r = s / Math.sqrt(3);
    return [r * Math.cos(angle), r * Math.sin(angle)];
  }));
}

/** Smooth bore represents the thread envelope. Use the actual clearance diameter of the teaching fit. */
export function buildNut({ d, s, height }: { d: number; s: number; height: number }, kit: MaterialKit) {
  dimensions(d, s - d, height);
  const shape = hexagon(s);
  shape.holes.push(circlePath(d / 2));
  const c = Math.min(0.5, height / 5, (s - d) / 8);
  return new T.Mesh(extrudeCentered(shape, height, { bevel: c }), kit.steel());
}

/** Threaded ends use their nominal diameter, separated by a reduced plain shank. */
export function buildStud(spec: PinSpec & { shankD: number; endLengths: [number, number] }, kit: MaterialKit) {
  const { d, length, shankD, endLengths: [left, right] } = spec;
  dimensions(shankD, d - shankD, left, right, length - left - right);
  const z = length / 2, r = d / 2, s = shankD / 2, c = Math.min(left, right, d) / 8;
  return new T.Mesh(revolve([[0,-z],[r-c,-z],[r,-z+c],[r,left-z],[s,left-z],[s,z-right],
    [r,z-right],[r,z-c],[r-c,z],[0,z]], 64), kit.steel());
}

/** The underside of the head is z = 0. The socket stops above the shank. */
export function socketGeometry(spec: BoltSpec, h: BoltHeadDims) {
  const k = h.k, t = h.socketT!, r = h.dk! / 2;
  const outer = new T.Shape();
  outer.absarc(0, 0, r, 0, Math.PI * 2, false);
  outer.holes.push(hexagon(h.socketS!));
  const rim = extrudeCentered(outer, t).translate(0, 0, k - t / 2);
  const base = revolve([[0,-spec.length],[spec.d / 2,-spec.length],[spec.d / 2,0],[r,0],[r,k-t]], 96);
  // Omit the bottom of the extrusion. It would leave a hidden partition across the head.
  const normals = rim.getAttribute('normal');
  const indices = [];
  for (let i = 0; i < normals.count; i++) if (normals.getZ(i) > -0.99) indices.push(i);
  rim.setIndex(indices);
  const floor = new T.ShapeGeometry(hexagon(h.socketS!)).translate(0, 0, k - t);
  return merge([base, rim, floor]);
}
