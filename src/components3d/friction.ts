/** Axially clamped friction pairs in mm. Rotors turn about +Z and linings meet flat faces. */
import * as T from 'three';
import { assertInteger, assertPositive } from '../core/engineering';
import { circlePath, extrudeCentered, merge, revolve, ringProfile } from '../three/geom';
import type { MaterialKit } from '../three/materials';

export interface FrictionSpec {
  d: number; D: number; trackD: number; thickness: number; lining: number; gap: number;
}
export interface ClutchSpec extends FrictionSpec { sectors: number; plateWidth: number }
export interface BrakeSpec extends FrictionSpec { holes: number; holeD: number; backing: number }

function track(s: FrictionSpec) {
  const bore = s.d / 2, inner = s.trackD / 2, outer = s.D / 2;
  for (const n of [bore, inner - bore, outer - inner, s.thickness, s.lining, s.gap]) {
    assertPositive('friction dimension or released gap', n);
  }
  return { bore, inner, outer, band: outer - inner, face: s.thickness / 2 };
}

function sector(inner: number, outer: number, halfAngle: number, width: number) {
  const shape = new T.Shape();
  shape.absarc(0, 0, outer, -halfAngle, halfAngle, false);
  shape.absarc(0, 0, inner, halfAngle, -halfAngle, true);
  return extrudeCentered(shape, width, { curveSegments: 12 });
}

/** Grooves divide both friction facings into replaceable sectors. */
export function buildClutchDisc(s: ClutchSpec, kit: MaterialKit) {
  const { bore, inner, outer, band, face } = track(s);
  assertInteger('sectors', s.sectors, 3);
  const group = new T.Group();
  const carrier = revolve(ringProfile(bore, outer, -face, face, 0), 96);
  const edge = band * 0.06;
  assertPositive('outer margin', edge - outer * (1 - Math.cos(Math.PI / 96)));
  const tile = sector(inner + edge, outer - edge, 0.94 * Math.PI / s.sectors, s.lining);
  const tiles: T.BufferGeometry[] = [];
  for (const sign of [-1, 1]) for (let i = 0; i < s.sectors; i++) {
    tiles.push(tile.clone().rotateZ(2 * Math.PI * i / s.sectors).translate(0,0,sign * (face + s.lining / 2)));
  }
  tile.dispose();
  group.add(new T.Mesh(carrier, kit.steel()), new T.Mesh(merge(tiles), kit.paint('#765239', 0.12, 0.76)));
  return group;
}

/** The driven disc floats axially between a fixed flywheel and a travelling pressure plate. */
export function buildDryClutch(s: ClutchSpec, kit: MaterialKit) {
  const { bore, inner, outer, face } = track(s);
  assertPositive('plate width', s.plateWidth);
  const disc = buildClutchDisc(s, kit), group = new T.Group();
  const h = s.plateWidth / 2, centre = face + s.lining + h;
  // Leave the central opening of the pressure plate clear for a release mechanism.
  const c = Math.min(h / 4, (outer - inner) * 0.04);
  const rim = revolve(ringProfile(bore, outer, -h, h, c), 96);
  const seat = revolve([[inner,-h],[outer,-h],[outer,h-c],[outer-c,h],[outer-2*c,h],
    [outer-2*c,h-c],[inner+2*c,h-c],[inner+2*c,h],[inner+c,h],[inner,h-c],[inner,-h]], 96);
  const flywheel = new T.Mesh(rim, kit.darkSteel()), pressure = new T.Mesh(seat, kit.bearingSteel());
  flywheel.name = 'flywheel';
  disc.name = 'disc';
  pressure.name = 'pressure';
  flywheel.position.z = -centre;
  disc.position.z = s.gap;
  pressure.position.z = centre + 2 * s.gap;
  group.add(flywheel, disc, pressure);
  return group;
}

/** Mounting holes stay inside the unswept centre of the rotor. */
export function buildBrakeRotor(s: BrakeSpec, kit: MaterialKit) {
  const { bore, inner, outer } = track(s), pitchR = (inner + bore) / 2;
  assertInteger('mounting holes', s.holes, 3);
  assertPositive('hole diameter', s.holeD);
  assertPositive('mounting land', inner - bore - s.holeD);
  assertPositive('hole spacing', 2 * pitchR * Math.sin(Math.PI / s.holes) - s.holeD);
  const shape = new T.Shape();
  shape.absarc(0, 0, outer, 0, 2 * Math.PI, false);
  shape.holes.push(circlePath(bore));
  for (let i = 0; i < s.holes; i++) {
    const t = 2 * Math.PI * i / s.holes;
    shape.holes.push(circlePath(s.holeD / 2, pitchR * Math.cos(t), pitchR * Math.sin(t)));
  }
  return new T.Mesh(extrudeCentered(shape, s.thickness), kit.bearingSteel());
}

/** The lining begins at z = 0. The piston seats against the back of the pad. */
export function buildBrakePad(s: BrakeSpec, kit: MaterialKit) {
  const { inner, outer, band } = track(s);
  assertPositive('backing thickness', s.backing);
  assertPositive('track edge', band * 0.08 - outer * (1 - Math.cos(Math.PI / 96)));
  const group = new T.Group(), centre = (inner + outer) / 2;
  const lining = sector(inner + band * 0.08, outer - band * 0.08, 0.48, s.lining);
  const back = sector(inner, outer, 0.51, s.backing);
  const r = 0.18 * band, start = s.lining + s.backing, end = start + s.gap + 0.5 * band;
  const piston = revolve([[0,start],[r,start],[r,end],[0,end]], 48);
  group.add(new T.Mesh(lining.translate(0,0,s.lining / 2), kit.paint('#493e35', 0.1, 0.85)),
    new T.Mesh(back.translate(0,0,s.lining + s.backing / 2), kit.darkSteel()),
    new T.Mesh(piston.translate(centre,0,0), kit.chrome()));
  return group;
}

/** A fixed bridge spans the rim. Each pad has its own piston in a bored jaw. */
export function buildDiscBrake(s: BrakeSpec, kit: MaterialKit) {
  const { inner, outer, band, face } = track(s);
  const rotor = buildBrakeRotor(s, kit), group = new T.Group();
  const front = buildBrakePad(s, kit), rear = buildBrakePad(s, kit);
  front.position.z = face + s.gap;
  rear.position.z = -front.position.z;
  rear.rotation.x = Math.PI;
  const start = front.position.z + s.lining + s.backing + 0.1 * band;
  const depth = 0.6 * band + s.gap, y = 0.35 * outer, x = outer + 0.45 * band;
  const shape = new T.Shape();
  const corner = 0.2 * band;
  shape.moveTo(inner,-y + corner);
  shape.quadraticCurveTo(inner,-y,inner + corner,-y);
  shape.lineTo(x - corner,-y);
  shape.quadraticCurveTo(x,-y,x,-y + corner);
  shape.lineTo(x,y - corner);
  shape.quadraticCurveTo(x,y,x - corner,y);
  shape.lineTo(inner + corner,y);
  shape.quadraticCurveTo(inner,y,inner,y - corner);
  shape.holes.push(circlePath(0.19 * band, (inner + outer) / 2));
  // Keep chord error below the running clearance around the piston.
  const jaw = extrudeCentered(shape, depth, { curveSegments: 32 });
  // Two ribs leave a window for inspecting lining wear from the rim.
  const ribs = [-1, 1].map(sign => new T.BoxGeometry(0.3 * band, 0.35 * y, 2 * start)
    .translate(x - 0.2 * band, sign * 0.57 * y, 0));
  const z = start + depth / 2;
  const caliper = new T.Mesh(merge([jaw.clone().translate(0,0,z), jaw.translate(0,0,-z), ...ribs]),
    kit.paint('#a53528', 0.48, 0.32));
  rotor.name = 'rotor';
  caliper.name = 'caliper';
  front.name = 'front';
  rear.name = 'rear';
  group.add(rotor, caliper, front, rear);
  return group;
}
