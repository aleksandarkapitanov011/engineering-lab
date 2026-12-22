/**
 * Plain-data specs shared by the engineering checks (src/core/engineering) and the 3D builders
 * (src/components3d): see docs/engineering-contract.md, section 5. JSON-safe, no THREE types.
 * Units: mm, N, MPa unless the field name says otherwise.
 */
import type { Vec3 } from '../types';

/** Involute cylindrical gear. */
export interface GearSpec {
  /** Normal module, mm. */
  m: number;
  /** Number of teeth (negative is not used: internal gears set `internal`). */
  z: number;
  /** Pressure angle, degrees (20 by default, ISO 53). */
  alphaDeg?: number;
  /** Profile shift coefficient x (0 by default). */
  x?: number;
  /** Face width, mm. */
  b: number;
  /** Helix angle, degrees (0 or absent: spur gear). */
  helixDeg?: number;
  /** Bore diameter, mm. */
  boreD?: number;
  /** Ring gear (teeth on the inside). */
  internal?: boolean;
}

/** One cylindrical step of a stepped shaft, listed from the left end. */
export interface ShaftSegment {
  /** Length of the step, mm. */
  length: number;
  /** Diameter, mm. */
  d: number;
  /** What sits there, e.g. 'bearing', 'seat', 'shoulder'. */
  role?: string;
}

export interface ShaftSpec {
  segments: ShaftSegment[];
}

/** Rolling bearing with its catalogue ratings. */
export interface BearingSpec {
  /** Designation, e.g. '6204'. */
  designation: string;
  /** Bore, outside diameter and width, mm. */
  d: number;
  D: number;
  B: number;
  /** Basic dynamic and static load ratings, N. */
  C: number;
  C0: number;
  kind: 'ball' | 'roller';
  /**
   * Optional rolling-element geometry for a ball bearing, for a 3D builder that draws the balls.
   * Not standardised (ISO 15 fixes only d, D, B): take it from the manufacturer's data for this
   * designation and name that source. Give all four fields or none; bearingGeometryProblems checks them.
   */
  balls?: {
    /** Number of balls. */
    count: number;
    /** Ball diameter Dw, mm. */
    diameter: number;
    /** Pitch circle diameter Dpw (through the ball centres), mm. */
    pitchDiameter: number;
    /** Where the numbers come from, e.g. a catalogue and page. */
    source: string;
  };
}

/** Cylindrical helical compression spring. */
export interface SpringSpec {
  /** Wire diameter, mm. */
  d: number;
  /** Mean coil diameter, mm. */
  D: number;
  /** Active coils. */
  nActive: number;
  /** Total coils (with the closed ends); defaults to nActive + 2. */
  nTotal?: number;
  /** Free length, mm. */
  L0: number;
  /** Shear modulus of the wire, MPa. */
  G: number;
}

/** Metric bolt or screw. */
export interface BoltSpec {
  /** Thread designation, e.g. 'M8' or 'M8x1'. */
  thread: string;
  /** Nominal diameter, mm. */
  d: number;
  /** Thread pitch, mm. */
  pitch: number;
  /** Length under the head, mm. */
  length: number;
  head: 'hex' | 'socket' | 'flange' | 'button';
  /** Property class, e.g. '8.8' (ISO 898-1). */
  grade?: string;
  /**
   * Optional head geometry, mm. For a standard size, boltHead() gives verified values
   * (ISO 4017 hex, ISO 4762 socket); otherwise state where they come from.
   */
  headDims?: BoltHeadDims;
}

/** Head dimensions of a screw, mm (letters as in ISO 4017 / ISO 4762). */
export interface BoltHeadDims {
  /** Head height k (nominal for hex heads, maximum for socket heads). */
  k: number;
  /** Width across flats s of a hex head. */
  s?: number;
  /** Head diameter dk of a round (socket) head, maximum. */
  dk?: number;
  /** Hexagon socket size s (key size), nominal. */
  socketS?: number;
  /** Socket depth t, minimum. */
  socketT?: number;
  /** Where the numbers come from. */
  source: string;
}

/** A hose or pipe run along a path of points. */
export interface HoseSpec {
  /** Path, mm, in the mechanism's frame. */
  points: Vec3[];
  /** Outside diameter, mm. */
  outerD: number;
  /** Smallest allowed bend radius, mm. */
  minBendR?: number;
}
