/** Reusable machine elements in mm, centred on local +Z. Materials always come from the caller. */
import * as T from 'three';
import { socketGeometry } from './hardware';
export { buildWasher, buildNut, buildStud, buildKey, buildPin, buildBushing, buildCoupling, buildORing, buildRetainingRing,
  type SleeveSpec, type KeySpec, type PinSpec } from './hardware';
import { gearDims, gearOutline, type Pt } from '../core/involute';
import {
  assertPositive, bearingGeometryProblems, boltHead, boltHeadProblems, minBendRadius,
  type BearingSpec, type BoltSpec, type GearSpec, type HoseSpec, type ShaftSpec, type SpringSpec,
} from '../core/engineering';
import { circlePath, extrudeCentered, merge, revolve, ringProfile, shapeFromPoints } from '../three/geom';
import type { MaterialKit } from '../three/materials';

function positive(...values: number[]) {
  for (const n of values) assertPositive('dimension', n);
}

export function buildShaft({ segments }: ShaftSpec, kit: MaterialKit) {
  if (!segments.length) throw new RangeError('Empty shaft');
  let z = -segments.reduce((sum, s) => sum + s.length, 0) / 2;
  const profile: Pt[] = [[0, z]];
  for (const s of segments) {
    positive(s.length, s.d);
    profile.push([s.d / 2, z]);
    z += s.length;
    profile.push([s.d / 2, z]);
  }
  profile.push([0, z]);
  return new T.Mesh(revolve(profile, 96), kit.steel());
}

export function buildDisc(D: number, bore: number, b: number, kit: MaterialKit) {
  positive(D - bore, bore, b);
  return new T.Mesh(revolve(ringProfile(bore / 2, D / 2, -b / 2, b / 2, 0), 96), kit.darkSteel());
}

/** The STEP exporter and the screen use exactly the same sampled tooth flanks. */
export function spurProfile(spec: GearSpec, phase = 0, backlash = 0) {
  const { m, z, b, alphaDeg = 20, x = 0, boreD = 0 } = spec;
  positive(m, z, b, alphaDeg, 90 - alphaDeg, gearDims(m, z, alphaDeg, x).df - boreD);
  if (!Number.isInteger(z) || z < 4 || spec.internal || (spec.helixDeg ?? 0) !== 0 ||
      !(boreD >= 0 && backlash >= 0 && backlash < gearDims(m, z, alphaDeg, x).s) || !Number.isFinite(phase)) {
    throw new RangeError('Expected an external spur gear with a valid bore and backlash');
  }
  return gearOutline({ ...spec, phase, backlash });
}

export function buildGear(spec: GearSpec, kit: MaterialKit, phase = 0, backlash = 0) {
  const shape = shapeFromPoints(spurProfile(spec, phase, backlash));
  if (spec.boreD) shape.holes.push(circlePath(spec.boreD / 2));
  return new T.Mesh(extrudeCentered(shape, spec.b), kit.paint('#c59349', 0.8, 0.32));
}

/** Simplified radial bearing with cylindrical tracks. Ball data must be supplied by the designer. */
export function buildBearing(spec: BearingSpec, kit: MaterialKit) {
  const { d, D, B, balls } = spec;
  positive(d, D - d, B);
  if (!balls || bearingGeometryProblems(spec).length) throw new RangeError('Invalid ball set');
  const { pitchDiameter: p, diameter: w, count } = balls;
  positive(p - w - d, D - p - w);
  const ring = (a: number, b: number) => revolve(ringProfile(a / 2, b / 2, -B / 2, B / 2, 0), 64);
  const group = new T.Group();
  group.add(new T.Mesh(merge([ring(d, p - w), ring(p + w, D)]), kit.bearingSteel()));
  group.add(new T.Mesh(merge(Array.from({ length: count }, (_, i) => {
    const a = i * 2 * Math.PI / count;
    return new T.SphereGeometry(w / 2, 20, 12).translate(p * Math.cos(a) / 2, p * Math.sin(a) / 2, 0);
  })), kit.chrome()));
  return group;
}

/** Hex or socket head on the positive end. The thread is represented by its nominal envelope. */
export function buildBolt(spec: BoltSpec, kit: MaterialKit) {
  positive(spec.d, spec.length, spec.pitch);
  if (spec.head !== 'hex' && spec.head !== 'socket') throw new RangeError('Expected hex or socket head');
  const h = spec.headDims ?? boltHead(spec.thread, spec.head);
  if (boltHeadProblems({ ...spec, headDims: h }).length) throw new RangeError('Invalid bolt head');
  if (spec.head === 'socket') return new T.Mesh(socketGeometry(spec, h), kit.steel());
  const r = h.s! / Math.sqrt(3);
  const head = new T.CylinderGeometry(r, r, h.k, 6).rotateX(Math.PI / 2).translate(0, 0, h.k / 2);
  const rod = new T.CylinderGeometry(spec.d / 2, spec.d / 2, spec.length, 32)
    .rotateX(Math.PI / 2).translate(0, 0, -spec.length / 2);
  return new T.Mesh(merge([head, rod]), kit.steel());
}

/** Uniform pitch including the end turns, with free length measured over the wire. */
export function buildSpring(spec: SpringSpec, kit: MaterialKit) {
  const { D, d, L0, nActive, nTotal = nActive + 2 } = spec;
  positive(D - d, d, nActive, nTotal, (L0 - d) / nTotal - d);
  if (nTotal < nActive) throw new RangeError('Invalid turn count');
  const steps = Math.ceil(32 * nTotal);
  const path = new T.CatmullRomCurve3(Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps, a = t * nTotal * 2 * Math.PI;
    return new T.Vector3(D * Math.cos(a) / 2, D * Math.sin(a) / 2, (t - 0.5) * (L0 - d));
  }));
  return new T.Mesh(new T.TubeGeometry(path, steps, d / 2, 12), kit.darkSteel());
}

/** Open ends connect to fittings. The bend check applies to the specified stations. */
export function buildHose({ points, outerD, minBendR = 0 }: HoseSpec, kit: MaterialKit) {
  positive(outerD);
  const path = points.map(p => new T.Vector3(...p));
  if (path.length < 2 || !Number.isFinite(minBendR) || minBendR < 0 ||
      path.some((v, i) => !Number.isFinite(v.length()) || (i && v.equals(path[i - 1]))) ||
      minBendRadius(points) < Math.max(minBendR, outerD / 2)) throw new RangeError('Invalid hose route');
  return new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(path), 12 * path.length, outerD / 2, 12), kit.darkSteel());
}

export { buildRingGear, buildCarrier, carrierCentres, ringProfilePoints, type CarrierSpec, type RingGearSpec } from './planetary';
export { buildRollerBearing, buildNeedleBearing, buildOilSeal, buildSplinedHub, buildSplinedShaft, splineShape,
  type RollerSpec, type SplineSpec } from './runningGear';
export { buildPulley, buildBelt, buildSprocket, buildChain, chainStations,
  type PulleySpec, type BeltSpec, type SprocketSpec, type ChainSpec } from './transmission';
export { buildPiston, buildConnectingRod, buildCrankshaft, buildCamshaft, buildValve,
  type PistonSpec, type RodSpec, type CrankSpec, type ValveSpec, type CamSpec } from './engine';
export { buildCylinderBarrel, buildCylinderPiston, buildHydraulicCylinder, buildPneumaticCylinder,
  type CylinderSpec } from './fluid';
export { buildClutchDisc, buildDryClutch, buildBrakeRotor, buildBrakePad, buildDiscBrake,
  type FrictionSpec, type ClutchSpec, type BrakeSpec } from './friction';
