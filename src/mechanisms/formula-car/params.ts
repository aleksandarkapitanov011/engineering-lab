/**
 * Main dimensions of the formula car (mm): x forward, y up, z to the driver's right; the ground is y = 0, x = 0 lies
 * under the cockpit. The bodywork's are measured on the 3D model (scripts/compress-formula.mjs); rims and tyre widths are
 * those published for the class, see docs/formula-car.md.
 */

/** Scene units per mm. */
export const S = 0.06;

export type Axle = 'front' | 'rear';
export type Side = 'R' | 'L';

/** Height of the axles; the car stands on its tyres, so this is their rolling radius too. */
export const R_TYRE = 342.1;
/** Middle of each axle's wheels: along the car and from its middle plane. */
export const AXLES: Record<Axle, { x: number; z: number }> = { front: { x: 1470.5, z: 759 }, rear: { x: -1848.8, z: 726 } };
export const WHEELBASE = AXLES.front.x - AXLES.rear.x;

/** Rims: seat of the tyre (diameter 462.6), lip (496), overall width, width of the seat; `tread`: width of the tyre's tread. */
export const RIM = { seat: 231.3, lip: 248 };
export const WHEELS: Record<Axle, { width: number; mount: number; tread: number }> = {
  front: { width: 334, mount: 315, tread: 280 },
  rear: { width: 420, mount: 401.3, tread: 375 },
};

/** Ends of the car: rear wing, front wing; top of the camera; over the wheels. */
export const X_TAIL = -2635;
export const X_NOSE = 2639;
export const LENGTH = X_NOSE - X_TAIL;
export const HEIGHT = 1102;
export const WIDTH = 2 * (AXLES.rear.z + WHEELS.rear.width / 2);
/** The underside of the plank. */
export const CLEARANCE = 55;
