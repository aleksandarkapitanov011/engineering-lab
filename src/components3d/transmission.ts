/** Flat belt and roller chain drives in the XY plane with shaft centres on +X. */
import * as T from 'three';
import { assertInteger, assertPositive, sprocketPitchDiameter } from '../core/engineering';
import type { Pt } from '../core/involute';
import { circlePath, extrudeCentered, merge, revolve, ringProfile, shapeFromPoints } from '../three/geom';
import type { MaterialKit } from '../three/materials';

function check(...sizes: number[]) {
  for (const n of sizes) assertPositive('drive dimension or clearance', n);
}

export interface PulleySpec { d: number; D: number; width: number; flange: number }

export function buildPulley({ d, D, width, flange }: PulleySpec, kit: MaterialKit) {
  check(d, D - d, width, flange);
  const a = d / 2, b = D / 2, c = b + flange, w = width / 2, f = w + flange;
  return new T.Mesh(revolve([[a,-f],[c,-f],[c,-w],[b,-w],[b,w],[c,w],[c,f],[a,f],[a,-f]], 96), kit.steel());
}

export interface BeltSpec { left: PulleySpec; right: PulleySpec; centres: number; width: number; thickness: number }

export function buildBelt({ left, right, centres, width, thickness }: BeltSpec, kit: MaterialKit) {
  const a = left.D / 2, b = right.D / 2;
  check(width, thickness, centres - a - b - left.flange - right.flange);
  for (const p of [left, right]) check(p.d, p.D - p.d, p.width - width, p.flange);
  const phi = Math.acos((a - b) / centres);
  // Offset both tangents equally so even the longest facet stays outside its pulley.
  const gap = Math.max(a, b) * (1 / Math.cos(Math.PI / 96) - 1) + 0.02;
  function loop(offset: number) {
    const points: Pt[] = [];
    function arc(x: number, radius: number, start: number, end: number) {
      const steps = Math.ceil(48 * (end - start) / Math.PI);
      for (let i = 0; i <= steps; i++) {
        const t = start + (end - start) * i / steps;
        points.push([x + (radius + offset) * Math.cos(t), (radius + offset) * Math.sin(t)]);
      }
    }
    arc(0, a, phi, 2 * Math.PI - phi);
    arc(centres, b, -phi, phi);
    return shapeFromPoints(points);
  }
  const shape = loop(gap + thickness);
  shape.holes.push(loop(gap));
  return new T.Mesh(extrudeCentered(shape, width), kit.paint('#282a2d', 0, 0.85));
}

export interface SprocketSpec { pitch: number; teeth: number; rollerD: number; d: number; width: number }

function wheel({ pitch, teeth, rollerD, d, width }: SprocketSpec) {
  assertInteger('teeth', teeth, 8);
  const radius = sprocketPitchDiameter(pitch, teeth) / 2;
  const seat = rollerD / 2 + pitch * 0.015;
  check(d, width, rollerD, 0.7 * pitch - rollerD, (radius - seat) * Math.cos(Math.PI / teeth) - d / 2);
  return { radius, seat };
}

/** A rounded roller pocket at +Y sets the angular datum for both wheels. */
export function buildSprocket(spec: SprocketSpec, kit: MaterialKit) {
  const { radius, seat } = wheel(spec);
  const step = 2 * Math.PI / spec.teeth, points: Pt[] = [];
  for (let i = 0; i < spec.teeth; i++) {
    const t = Math.PI / 2 + i * step;
    for (let j = 0; j <= 10; j++) {
      const u = t - Math.PI / 2 - j * Math.PI / 10;
      points.push([radius * Math.cos(t) + seat * Math.cos(u), radius * Math.sin(t) + seat * Math.sin(u)]);
    }
    for (const f of [0.42, 0.58]) {
      const tip = radius + 0.22 * spec.pitch;
      points.push([tip * Math.cos(t + f * step), tip * Math.sin(t + f * step)]);
    }
  }
  const shape = shapeFromPoints(points);
  shape.holes.push(circlePath(spec.d / 2));
  return new T.Mesh(extrudeCentered(shape, spec.width), kit.steel());
}

export interface ChainSpec {
  sprocket: SprocketSpec; spanLinks: number; pinD: number; innerWidth: number; plateThickness: number;
}

/** Integer straight spans and two half turns give an exact closed pitch polygon. */
export function chainStations({ sprocket, spanLinks }: ChainSpec): Pt[] {
  const { radius: r } = wheel(sprocket), { pitch, teeth } = sprocket;
  assertInteger('span links', spanLinks, 1);
  if (teeth % 2) throw new RangeError('Half turns require even tooth counts');
  const a = spanLinks * pitch;
  check(a - 2 * (r + 0.22 * pitch));
  const points: Pt[] = [];
  for (const sign of [1, -1]) {
    const x = sign === 1 ? 0 : a;
    for (let i = 0; i < spanLinks; i++) points.push([x + sign * i * pitch, sign * r]);
    for (let i = 0; i < teeth / 2; i++) {
      const angle = 2 * Math.PI * i / teeth;
      points.push([a - x + sign * r * Math.sin(angle), sign * r * Math.cos(angle)]);
    }
  }
  return points;
}

export function buildChain(spec: ChainSpec, kit: MaterialKit) {
  const stations = chainStations(spec);
  const { pinD, sprocket: { rollerD, pitch, width }, innerWidth, plateThickness: t } = spec;
  check(pinD, rollerD - pinD, innerWidth - width, t);
  const h = innerWidth / 2, r = pinD / 2, end = 0.4 * pitch;
  const plate = new T.Shape();
  plate.absarc(0, 0, end, Math.PI / 2, 1.5 * Math.PI, false);
  plate.absarc(pitch, 0, end, -Math.PI / 2, Math.PI / 2, false);
  // The plate turns relative to the pin. Its polygonal bore must clear every pin phase.
  const bore = r / Math.cos(Math.PI / 16);
  plate.holes.push(circlePath(bore), circlePath(bore, pitch));
  const side = extrudeCentered(plate, t, { curveSegments: 8 });
  const roller = revolve(ringProfile(r, rollerD / 2, -h, h, 0), 16);
  const pin = new T.CylinderGeometry(r, r, innerWidth + 4.4 * t, 16).rotateX(Math.PI / 2);
  const plates: T.BufferGeometry[] = [], pins: T.BufferGeometry[] = [], rollers: T.BufferGeometry[] = [];
  stations.forEach(([x, y], i) => {
    const [u, v] = stations[(i + 1) % stations.length];
    const angle = Math.atan2(v - y, u - x);
    for (const sign of [-1, 1]) {
      plates.push(side.clone().rotateZ(angle).translate(x, y, sign * (h + (i % 2 + 0.5) * t)));
    }
    pins.push(pin.clone().translate(x, y, 0));
    rollers.push(roller.clone().translate(x, y, 0));
  });
  for (const g of [side, roller, pin]) g.dispose();
  const group = new T.Group();
  group.add(new T.Mesh(merge(plates), kit.darkSteel()), new T.Mesh(merge(pins), kit.chrome()),
    new T.Mesh(merge(rollers), kit.bearingSteel()));
  return group;
}
