/** Roller bearings, radial lip seals and matching straight-sided spline profiles in mm, axis +Z. */
import * as T from 'three';
import { assertInteger, assertPositive, type BearingSpec } from '../core/engineering';
import type { Pt } from '../core/involute';
import { extrudeCentered, merge, revolve, ringProfile, shapeFromPoints } from '../three/geom';
import type { MaterialKit } from '../three/materials';
import type { SleeveSpec } from './hardware';

export interface RollerSpec extends BearingSpec {
  kind: 'roller';
  rollers: { count: number; diameter: number; length: number; pitchDiameter: number; clearance: number };
}

function check(...sizes: number[]) {
  for (const n of sizes) assertPositive('dimension or clearance', n);
}

/** Diametral running clearance is shared by the two races. Named groups allow separate rotation. */
export function buildRollerBearing(spec: RollerSpec, kit: MaterialKit) {
  const { d, D, B, rollers } = spec;
  const { count, diameter: w, length, pitchDiameter: p, clearance } = rollers;
  assertInteger('roller count', count, 3);
  check(d, w, length, clearance, B - length, p - w - clearance - d, D - p - w - clearance,
    p * Math.sin(Math.PI / count) - w);
  if (spec.kind !== 'roller' || spec.balls) throw new RangeError('Expected cylindrical rollers');
  const group = new T.Group();
  function race(name: string, a: number, b: number) {
    const c = Math.min((b - a) / 8, B / 8, 0.4);
    const mesh = new T.Mesh(revolve(ringProfile(a / 2, b / 2, -B / 2, B / 2, c), 128), kit.bearingSteel());
    mesh.name = name;
    group.add(mesh);
  }
  const outerTrack = (p + w + clearance) / 2;
  // The inside of the outer ring is a polygon. Its flats must clear the rollers at every phase.
  check(outerTrack * Math.cos(Math.PI / 128) - (p + w) / 2);
  race('inner', d, p - w - clearance);
  race('outer', p + w + clearance, D);
  const elements = new T.Mesh(merge(Array.from({ length: count }, (_, i) => {
    const angle = 2 * Math.PI * i / count;
    const r = w / 2, z = length / 2, c = Math.min(w, length) / 12;
    return revolve([[0,-z],[r-c,-z],[r,-z+c],[r,z-c],[r-c,z],[0,z]], 16)
      .translate(p * Math.cos(angle) / 2, p * Math.sin(angle) / 2, 0);
  })), kit.chrome());
  elements.name = 'rollers';
  group.add(elements);
  return group;
}

/** Long slender rollers in a two-race needle bearing. */
export function buildNeedleBearing(spec: RollerSpec, kit: MaterialKit) {
  if (spec.rollers.length < 3 * spec.rollers.diameter) throw new RangeError('Expected slender needles');
  return buildRollerBearing(spec, kit);
}

/** The lip is shown in its installed shape. The open side faces +Z. */
export function buildOilSeal({ d, D, length }: SleeveSpec, kit: MaterialKit) {
  check(d, D - d, length);
  const a = d / 2, b = D / 2, w = b - a, z = length / 2;
  const profile: Pt[] = [[a,0],[a+0.28*w,-z],[b-0.08*w,-z],[b,-0.85*z],[b,0.9*z],
    [b-0.08*w,z],[b-0.25*w,z],[b-0.25*w,-0.5*z],[a+0.45*w,-0.5*z],
    [a+0.26*w,0.12*z],[a+0.32*w,0.66*z],[a+0.16*w,0.66*z],[a,0]];
  return new T.Mesh(revolve(profile, 96), kit.paint('#303039', 0.05, 0.63));
}

export interface SplineSpec {
  rootD: number;
  tipD: number;
  teeth: number;
  toothWidth: number;
  length: number;
}

/** Parallel flanks, circular lands. A hub receives radial and lateral clearance on each side. */
export function splineShape(spec: SplineSpec, gap: number) {
  const { rootD, tipD, teeth, toothWidth, length } = spec;
  assertInteger('teeth', teeth, 3);
  check(rootD - toothWidth, tipD - rootD, toothWidth, length);
  const a = rootD / 2 + gap, b = tipD / 2 + gap, half = toothWidth / 2 + gap;
  const step = 2 * Math.PI / teeth;
  check(a * Math.sin(step / 2) - half);
  const points: Pt[] = [];
  function arc(radius: number, from: number, to: number) {
    const n = Math.ceil((to - from) * 32);
    for (let i = 0; i <= n; i++) {
      const t = from + (to - from) * i / n;
      points.push([radius * Math.cos(t), radius * Math.sin(t)]);
    }
  }
  const inner = Math.asin(half / a), outer = Math.asin(half / b);
  for (let i = 0; i < teeth; i++) {
    arc(b, i * step - outer, i * step + outer);
    arc(a, i * step + inner, (i + 1) * step - inner);
  }
  return shapeFromPoints(points);
}

export function buildSplinedShaft(spec: SplineSpec, kit: MaterialKit) {
  return new T.Mesh(extrudeCentered(splineShape(spec, 0), spec.length), kit.steel());
}

export function buildSplinedHub(spec: SplineSpec & { D: number; gap: number }, kit: MaterialKit) {
  check(spec.gap - (spec.tipD / 2 + spec.gap) * (1 - Math.cos(1 / 64)),
    spec.D * Math.cos(Math.PI / 96) - spec.tipD - 2 * spec.gap);
  const shape = new T.Shape();
  shape.absarc(0, 0, spec.D / 2, 0, Math.PI * 2, false);
  shape.holes.push(splineShape(spec, spec.gap));
  return new T.Mesh(extrudeCentered(shape, spec.length), kit.darkSteel());
}
