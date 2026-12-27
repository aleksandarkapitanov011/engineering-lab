/**
 * A cast bearing pedestal with a deep groove ball bearing, for the shaft models of Learn basics: a housing round the
 * bearing on a pillar and a base with two bolt holes. The shaft axis is the world X axis through the origin of the
 * part; the base lies below it.
 */
import * as THREE from 'three';
import type { PartBuildContext } from '../../core/types';
import { ballBearing, circlePath, extrudeCentered, hexBolt } from '../../three/geom';

export interface PedestalSpec {
  /** Radius of the housing round the bearing, its width along the shaft, the base length and thickness, axis height. */
  R: number;
  width: number;
  baseW: number;
  baseT: number;
  axisH: number;
  bearing: { d: number; D: number; B: number; balls: number; ballD: number };
  color: string;
}

export function buildPedestal(spec: PedestalSpec) {
  return ({ materials }: PartBuildContext): THREE.Object3D => {
    const g = new THREE.Group();
    const { R, width, baseW, baseT, axisH, bearing } = spec;
    const s = new THREE.Shape();
    s.moveTo(-baseW / 2, -axisH);
    s.lineTo(baseW / 2, -axisH);
    s.lineTo(baseW / 2, -axisH + baseT);
    s.lineTo(R, -axisH + baseT);
    s.lineTo(R, 0);
    s.absarc(0, 0, R, 0, Math.PI, false);
    s.lineTo(-R, -axisH + baseT);
    s.lineTo(-baseW / 2, -axisH + baseT);
    s.lineTo(-baseW / 2, -axisH);
    s.holes.push(circlePath(bearing.D / 2));
    for (const u of [-1, 1]) s.holes.push(circlePath(6.5, (u * (baseW / 2 + R)) / 2, -axisH + baseT / 2));
    const geo = extrudeCentered(s, width, { bevel: 1, curveSegments: 48 });
    geo.rotateY(Math.PI / 2);
    g.add(new THREE.Mesh(geo, materials.paint(spec.color, 0.25, 0.6)));
    // The inner ring drawn 0.2 mm wider than the shaft, only so that the faces do not flicker in the section view.
    const brg = ballBearing(bearing.d + 0.2, bearing.D, bearing.B, bearing.balls, bearing.ballD, { ring: () => materials.steel(), ball: () => materials.steel() });
    brg.rotation.y = Math.PI / 2;
    g.add(brg);
    return g;
  };
}

/** Size of the split line lugs of a split pedestal: how far they stand out beside the housing, and their height. */
const LUG = { w: 16, h: 12 };

/**
 * The lower half of a split pedestal (plummer block): base, pillar and the bearing seat up to the split line on
 * the shaft axis. The bearing is not part of it: it sits on the shaft and drops into the seat with it.
 */
export function buildSplitPedestalBase(spec: Omit<PedestalSpec, 'bearing'> & { bearingD: number }) {
  return ({ materials }: PartBuildContext): THREE.Object3D => {
    const { R, width, baseW, baseT, axisH, bearingD } = spec;
    const r = bearingD / 2;
    const s = new THREE.Shape();
    s.moveTo(-baseW / 2, -axisH);
    s.lineTo(baseW / 2, -axisH);
    s.lineTo(baseW / 2, -axisH + baseT);
    s.lineTo(R, -axisH + baseT);
    s.lineTo(R, -LUG.h);
    s.lineTo(R + LUG.w, -LUG.h);
    s.lineTo(R + LUG.w, 0);
    s.lineTo(r, 0);
    s.absarc(0, 0, r, 0, Math.PI, true);
    s.lineTo(-R - LUG.w, 0);
    s.lineTo(-R - LUG.w, -LUG.h);
    s.lineTo(-R, -LUG.h);
    s.lineTo(-R, -axisH + baseT);
    s.lineTo(-baseW / 2, -axisH + baseT);
    s.lineTo(-baseW / 2, -axisH);
    for (const u of [-1, 1]) s.holes.push(circlePath(6.5, (u * (baseW / 2 + R)) / 2, -axisH + baseT / 2));
    const mesh = new THREE.Mesh(extrudeCentered(s, width, { bevel: 1, curveSegments: 48 }), materials.paint(spec.color, 0.25, 0.6));
    mesh.rotation.y = Math.PI / 2;
    return mesh;
  };
}

/** The cap of a split pedestal: the upper half of the bearing seat with its lugs and the two cap bolt heads. */
export function buildSplitPedestalCap(spec: Omit<PedestalSpec, 'bearing' | 'baseW' | 'baseT' | 'axisH'> & { bearingD: number }) {
  return ({ materials }: PartBuildContext): THREE.Object3D => {
    const { R, width, bearingD } = spec;
    const r = bearingD / 2;
    const g = new THREE.Group();
    const a = Math.asin(LUG.h / R);
    const s = new THREE.Shape();
    s.moveTo(r, 0);
    s.lineTo(R + LUG.w, 0);
    s.lineTo(R + LUG.w, LUG.h);
    s.lineTo(R * Math.cos(a), LUG.h);
    s.absarc(0, 0, R, a, Math.PI - a, false);
    s.lineTo(-R - LUG.w, LUG.h);
    s.lineTo(-R - LUG.w, 0);
    s.lineTo(-r, 0);
    s.absarc(0, 0, r, Math.PI, 0, true);
    g.add(new THREE.Mesh(extrudeCentered(s, width, { bevel: 1, curveSegments: 48 }), materials.paint(spec.color, 0.25, 0.6)));
    // Cap bolts M10 (heads only, s = 16, k = 6.4) on the lugs.
    const steel = materials.steel();
    for (const u of [-1, 1]) {
      const head = new THREE.Mesh(hexBolt(16 / Math.sqrt(3), 6.4), steel);
      head.position.set(u * (R + LUG.w / 2), LUG.h + 3.2, 0);
      g.add(head);
    }
    g.rotation.y = Math.PI / 2;
    return g;
  };
}

/** Where the cap bolts stand across the shaft, from the axis (for drawings). */
export const capBoltOffset = (R: number): number => R + LUG.w / 2;
export const SPLIT_LUG = LUG;
