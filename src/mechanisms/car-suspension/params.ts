/** Dimensions of the suspension: the numbers the parts were made from (sizes.json) and the car it carries. */
import type { WishbonePoints } from '../../core/engineering/wishbones';
import sizes from './sizes.json';

export const POINTS = sizes.points as unknown as WishbonePoints;
export const DISC = sizes.disc;
export const HUB = sizes.hub;
export const SPRING = sizes.spring;
export const DAMPER = sizes.damper;

/** Travel of the wheel from its place at rest, mm: up to the bump stop, down to the end of the damper. */
export const TRAVEL = { bump: 80, droop: -80 };
/** Travel of the steering rack each way, mm. */
export const RACK = sizes.rack;
