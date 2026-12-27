/** The cockpit shown on its own. Scene frame, mm: the jet's (x forward, y up, z to the pilot's right), moved by ORIGIN. */
import type { V3 } from '../fighter-jet/engineShapes';

/** Scene units per mm. */
export const S = 0.075;
/** The point of the jet's frame that stands at 0: between the seat and the panel, at the level of the floor. */
export const ORIGIN: V3 = [8300, 1883, 0];
/** A place given in the jet's frame, in scene units. */
export const scene = ([x, y, z]: V3): V3 => [(x - ORIGIN[0]) * S, (y - ORIGIN[1]) * S, (z - ORIGIN[2]) * S];
