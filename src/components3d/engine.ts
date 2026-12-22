/** Single-throw crank train and eccentric valve drive in mm, with +Y travel and +Z shafts. */
import * as T from 'three';
import { circlePath, extrudeCentered, merge, revolve } from '../three/geom';
import type { MaterialKit } from '../three/materials';
import { assertPositive } from '../core/engineering';
import type { Pt } from '../core/involute';

function check(...sizes: number[]) {
  for (const n of sizes) assertPositive('engine dimension or clearance', n);
}

function turned(profile: Pt[]) {
  return revolve(profile, 64).rotateX(-Math.PI / 2);
}

export interface PistonSpec { D: number; pinBore: number; rodGap: number }

/** Wrist centre at the origin. A cutaway skirt exposes the two pin bosses. */
export function buildPiston({ D, pinBore, rodGap }: PistonSpec, kit: MaterialKit) {
  const r = D / 2, b = 0.45 * r, h = 0.52 * r, z = 0.84 * r;
  check(pinBore, 2 * b - pinBore, rodGap, 2 * z - rodGap);
  const crown: Pt[] = [[0,h],[r,h]];
  const rings: T.BufferGeometry[] = [];
  for (const fraction of [0.64, 0.76, 0.88]) {
    const y = r * fraction, top = y + 0.055 * r, root = 0.94 * r;
    crown.push([r,y],[root,y],[root,top],[r,top]);
    rings.push(turned([[root,y],[1.006*r,y],[1.006*r,top],[root,top],[root,y]]));
  }
  crown.push([r,0.98*r],[0.98*r,r],[0,r]);
  const boss = new T.Shape();
  boss.absarc(0, 0, b, Math.PI, 2 * Math.PI, false);
  boss.lineTo(b,h);
  boss.lineTo(-b,h);
  boss.holes.push(circlePath(pinBore / 2));
  // Stagger the bore facets to avoid coincident planes on the separate rod and boss walls.
  const ear = extrudeCentered(boss, z - rodGap / 2, { curveSegments: 40 });
  const offset = (z + rodGap / 2) / 2;
  const body = merge([turned(crown), ear.clone().translate(0,0,-offset), ear.translate(0,0,offset)]);
  const group = new T.Group();
  group.add(new T.Mesh(body, kit.steel()), new T.Mesh(merge(rings), kit.darkSteel()));
  return group;
}

export interface RodSpec { length: number; bigBore: number; smallBore: number; width: number }

/** Length is the distance between bore centres. The local origin follows the crankpin. */
export function buildConnectingRod({ length, bigBore, smallBore, width }: RodSpec, kit: MaterialKit) {
  const a = 0.75 * bigBore, b = 0.75 * smallBore;
  check(bigBore, smallBore, width, length - a - b);
  const shape = new T.Shape();
  shape.absarc(0, 0, a, 2 * Math.PI / 3, 7 * Math.PI / 3, false);
  shape.absarc(0, length, b, -Math.PI / 3, 4 * Math.PI / 3, false);
  shape.holes.push(circlePath(bigBore / 2), circlePath(smallBore / 2, 0, length));
  return new T.Mesh(extrudeCentered(shape, width, { curveSegments: 32 }), kit.steel());
}

export interface CrankSpec {
  throwR: number; pinD: number; journalD: number; journalLength: number; webWidth: number; rodGap: number;
}

function journal(radius: number, start: number, end: number) {
  return revolve([[0,start],[radius,start],[radius,end],[0,end]], 64);
}

export function buildCrankshaft(spec: CrankSpec, kit: MaterialKit) {
  const { throwR, pinD, journalD, journalLength, webWidth, rodGap } = spec;
  check(throwR, pinD, journalD, journalLength, webWidth, rodGap);
  const a = Math.max(pinD, journalD) * 0.7, h = rodGap / 2, face = h + webWidth;
  const web = new T.Shape();
  web.absarc(0, 0, a, Math.PI, 2 * Math.PI, false);
  web.absarc(0, throwR, a, 0, Math.PI, false);
  const parts = [journal(pinD / 2, -h, h).translate(0,throwR,0)];
  for (const sign of [-1, 1]) {
    parts.push(extrudeCentered(web, webWidth).translate(0,0,sign * (h + webWidth / 2)),
      journal(journalD / 2, -journalLength / 2, journalLength / 2).translate(0,0,sign * (face + journalLength / 2)));
  }
  return new T.Mesh(merge(parts), kit.bearingSteel());
}

export interface ValveSpec { headD: number; stemD: number; length: number; tappetD: number }

/** Measure from the combustion face to the flat top of the follower. */
export function buildValve({ headD, stemD, length, tappetD }: ValveSpec, kit: MaterialKit) {
  const r = headD / 2, s = stemD / 2, t = tappetD / 2;
  check(s, r - s, t - s, length - r - s);
  return new T.Mesh(turned([[0,0],[0.92*r,0],[r,0.08*r],[r,0.16*r],[s,r],
    [s,length-s],[t,length-s],[t,length],[0,length]]), kit.steel());
}

export interface CamSpec { journalD: number; length: number; lobeD: number; width: number; lift: number }

/** A circular eccentric gives harmonic lift, with maximum opening at zero angle. */
export function buildCamshaft({ journalD, length, lobeD, width, lift }: CamSpec, kit: MaterialKit) {
  check(journalD, length - width, width, lift, lobeD - lift - journalD);
  const h = width / 2, r = journalD / 2;
  return new T.Mesh(merge([journal(r, -length / 2, -h), journal(r, h, length / 2),
    journal(lobeD / 2, -h, h).translate(0,-lift / 2,0)]), kit.bearingSteel());
}
