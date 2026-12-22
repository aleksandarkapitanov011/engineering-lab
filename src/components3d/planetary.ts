/** Internal spur teeth and a drilled carrier plate, centred on +Z in the same frame as the sun gear. */
import * as T from 'three';
import { assertFinite, assertInteger, assertNonNegative, assertPositive, type GearSpec } from '../core/engineering';
import { gearDims, inv, type Pt } from '../core/involute';
import { circlePath, extrudeCentered, shapeFromPoints } from '../three/geom';
import type { MaterialKit } from '../three/materials';

export interface RingGearSpec extends GearSpec {
  internal: true;
  outerD: number;
}

export interface CarrierSpec {
  D: number;
  boreD: number;
  b: number;
  count: number;
  pitchD: number;
  pinD: number;
  reliefD?: number;
}

/** Tooth zero is centred at phase. Backlash removes circumferential thickness at the pitch circle. */
export function ringProfilePoints(spec: RingGearSpec, phase = 0, backlash = 0): Pt[] {
  const { m, z, b, outerD, alphaDeg = 20 } = spec;
  assertInteger('z', z);
  assertPositive('m', m);
  assertPositive('b', b);
  assertFinite('phase', phase);
  assertNonNegative('backlash', backlash);
  if (!spec.internal || (spec.helixDeg ?? 0) !== 0 || (spec.x ?? 0) !== 0 || spec.boreD !== undefined ||
      !(alphaDeg > 0 && alphaDeg < 90)) throw new RangeError('Expected an unshifted internal spur gear without a bore');
  const g = gearDims(m, z, alphaDeg);
  const pitch = g.d / 2, base = g.db / 2, tip = pitch - m, root = pitch + 1.25 * m;
  // Even the chord between adjacent samples of the outside circle must clear the tooth root.
  assertPositive('rim thickness', outerD / 2 * Math.cos(Math.PI / 192) - root);
  if (tip < base) throw new RangeError('Internal tooth tip below the base circle');
  const step = 2 * Math.PI / z;
  // Internal teeth widen toward the root. Sample the involute uniformly in roll angle.
  const roll = (r: number) => Math.sqrt((r / base) ** 2 - 1);
  const start = roll(tip), end = roll(root);
  const half = (t: number) => (g.s - backlash) / g.d + t - Math.atan(t) - inv(g.alpha);
  if (half(start) <= 0 || half(end) >= step / 2) throw new RangeError('Invalid internal tooth thickness');
  const points: Pt[] = [];
  function point(r: number, a: number) {
    points.push([r * Math.cos(a), r * Math.sin(a)]);
  }
  for (let i = 0; i < z; i++) {
    const centre = phase + i * step;
    for (let j = 0; j <= 8; j++) {
      const t = end - (end - start) * j / 8;
      point(base * Math.hypot(1, t), centre - half(t));
    }
    point(tip, centre);
    for (let j = 0; j <= 8; j++) {
      const t = start + (end - start) * j / 8;
      point(base * Math.hypot(1, t), centre + half(t));
    }
    point(root, centre + step / 2);
  }
  return points;
}

export function buildRingGear(spec: RingGearSpec, kit: MaterialKit, phase = 0, backlash = 0) {
  const points = ringProfilePoints(spec, phase, backlash);
  const rim = new T.Shape();
  rim.absarc(0, 0, spec.outerD / 2, 0, 2 * Math.PI, false);
  rim.holes.push(shapeFromPoints(points));
  return new T.Mesh(extrudeCentered(rim, spec.b, { curveSegments: 96 }), kit.steel());
}

/** Share the pin locations with the planet axes. Optional relief holes are halfway between pins. */
export function carrierCentres(spec: CarrierSpec, phase = 0): Pt[] {
  const { count, pitchD, pinD, boreD, D, b, reliefD = 0 } = spec;
  assertInteger('count', count, 2);
  assertFinite('phase', phase);
  assertPositive('b', b);
  assertPositive('pinD', pinD);
  assertPositive('boreD', boreD);
  assertNonNegative('reliefD', reliefD);
  const largest = Math.max(pinD, reliefD);
  assertPositive('inner web', pitchD - largest - boreD);
  assertPositive('outer web', D * Math.cos(Math.PI / 96) - pitchD - largest);
  assertPositive('hole spacing', pitchD * Math.sin(Math.PI / count) - largest);
  if (reliefD) assertPositive('relief spacing', 2 * pitchD * Math.sin(Math.PI / (2 * count)) - pinD - reliefD);
  return Array.from({ length: count }, (_, i) => {
    const a = phase + i * 2 * Math.PI / count;
    return [pitchD * Math.cos(a) / 2, pitchD * Math.sin(a) / 2];
  });
}

export function buildCarrier(spec: CarrierSpec, kit: MaterialKit, phase = 0) {
  const centres = carrierCentres(spec, phase);
  const plate = new T.Shape();
  plate.absarc(0, 0, spec.D / 2, 0, 2 * Math.PI, false);
  plate.holes.push(circlePath(spec.boreD / 2));
  for (const [x, y] of centres) plate.holes.push(circlePath(spec.pinD / 2, x, y));
  if (spec.reliefD) {
    for (const [x, y] of carrierCentres(spec, phase + Math.PI / spec.count)) {
      plate.holes.push(circlePath(spec.reliefD / 2, x, y));
    }
  }
  return new T.Mesh(extrudeCentered(plate, spec.b), kit.paint('#486982', 0.65, 0.34));
}
