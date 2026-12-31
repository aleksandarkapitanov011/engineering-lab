/** The cylinder of a stabiliser in numbers. Assumed: the pressure of the circuit (usual for the class) and the piston; the rod is the model's. */
import { RODS } from '../surfaces';

const PISTON = 60;
const ROD = 2 * RODS.stabRod.r;
/** Pressure, MPa; area that the oil pushes on, cm²; force, kN. */
export const SERVO = (() => {
  const pressure = 21;
  const area = ((Math.PI / 4) * (PISTON ** 2 - ROD ** 2)) / 100;
  return { piston: PISTON, rod: ROD, pressure, area, force: (pressure * area) / 10 };
})();
