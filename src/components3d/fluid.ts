/** Double-acting actuators in mm. The rear chamber starts at z = 0 and the rod extends along +Z. */
import * as T from 'three';
import { annulusArea, assertPositive } from '../core/engineering';
import { circlePath, extrudeCentered, merge, revolve, ringProfile } from '../three/geom';
import type { MaterialKit } from '../three/materials';

export interface CylinderSpec {
  bore: number; rodD: number; stroke: number; wall: number; headWidth: number;
  pistonWidth: number; portD: number; clearance: number; endGap: number;
}

function dimensions(s: CylinderSpec) {
  const { bore, rodD, stroke, wall, headWidth, pistonWidth, portD, clearance, endGap } = s;
  annulusArea(bore, rodD);
  const r = bore / 2, rod = rodD / 2, guide = rod + clearance;
  const portY = (guide + r) / 2;
  for (const n of [rod, stroke, wall, headWidth, pistonWidth, portD, clearance, endGap,
    r - guide - portD, r - 2 * clearance - rod, guide * Math.cos(Math.PI / 96) - rod,
    clearance - r * (1 - Math.cos(Math.PI / 96))]) assertPositive('cylinder dimension or clearance', n);
  return { r, rod, guide, portY, outer: r + wall, length: stroke + pistonWidth + 2 * endGap };
}

/** A clear teaching sleeve exposes both chambers without cutting the piston. */
export function buildCylinderBarrel(s: CylinderSpec, kit: MaterialKit) {
  const { r, outer, length } = dimensions(s);
  return new T.Mesh(revolve(ringProfile(r, outer, 0, length, 0), 96), kit.translucent('#8cbed6', 0.28));
}

/** The chrome rod starts at the piston face. Two wear bands share its translation. */
export function buildCylinderPiston(s: CylinderSpec, kit: MaterialKit) {
  const { r, rod, length } = dimensions(s);
  const { pistonWidth: w, clearance: c, endGap, headWidth } = s;
  const a = r - 2 * c, b = r - c;
  const group = new T.Group();
  const body = revolve([[0,0],[a,0],[a,w],[0,w]], 96);
  const bands = [0.15, 0.7].map(f => revolve(ringProfile(a, b, f * w, (f + 0.15) * w, 0), 96));
  const tip = length + 2 * headWidth - endGap;
  const shaft = revolve([[0,w],[rod,w],[rod,tip],[0,tip]], 96);
  group.add(new T.Mesh(body, kit.steel()), new T.Mesh(merge(bands), kit.paint('#262a32')),
    new T.Mesh(shaft, kit.chrome()));
  return group;
}

function cylinder(s: CylinderSpec, kit: MaterialKit, tieRods: boolean) {
  const { outer, guide, portY, length } = dimensions(s);
  const { wall, headWidth: w, portD } = s;
  const group = new T.Group(), fixed = new T.Group(), moving = buildCylinderPiston(s, kit);
  fixed.name = 'housing';
  moving.name = 'piston';
  fixed.add(buildCylinderBarrel(s, kit));
  const half = outer + wall, corner = outer;
  const heads = [false, true].map(front => {
    const shape = new T.Shape();
    if (tieRods) {
      shape.moveTo(-half, -half);
      shape.lineTo(half, -half);
      shape.lineTo(half, half);
      shape.lineTo(-half, half);
    } else {
      shape.absarc(0, 0, outer + wall / 2, 0, 2 * Math.PI, false);
    }
    shape.holes.push(circlePath(portD / 2, 0, portY));
    if (front) shape.holes.push(circlePath(guide));
    return extrudeCentered(shape, w).translate(0, 0, front ? length + w / 2 : -w / 2);
  });
  fixed.add(new T.Mesh(merge(heads), kit.paint(tieRods ? '#376b90' : '#b46426', 0.55)));
  if (tieRods) {
    // The threaded ends are hidden inside the heads. Model only the exposed shanks.
    const rods: T.BufferGeometry[] = [];
    const radius = Math.min(0.55 * wall, 0.3 * outer);
    for (const x of [-corner, corner]) for (const y of [-corner, corner]) {
      rods.push(revolve([[0,0],[radius,0],[radius,length],[0,length]], 24).translate(x,y,0));
    }
    fixed.add(new T.Mesh(merge(rods), kit.bearingSteel()));
  }
  moving.position.z = s.endGap;
  group.add(fixed, moving);
  return group;
}

export function buildHydraulicCylinder(s: CylinderSpec, kit: MaterialKit) {
  return cylinder(s, kit, false);
}

export function buildPneumaticCylinder(s: CylinderSpec, kit: MaterialKit) {
  return cylinder(s, kit, true);
}
