/** Teaching rigs in mm. Shafts turn around +Z in a vertical support plate, with Y up. */
import { pitchDiameter, centreDistance, type GearSpec, type ShaftSpec } from '../../core/engineering';
import { matingPhase } from '../../core/involute';
import { spurProfile } from '../../components3d';

export type Drive = { type: 'single-shaft'; diameter: number } |
  { type: 'gear-pair'; driver: number; driven: number };

export function design(spec: Drive) {
  const pair = spec.type === 'gear-pair';
  if (pair ? [spec.driver, spec.driven].some(z => !Number.isInteger(z) || z < 18 || z > 48)
    : !(spec.type === 'single-shaft' && spec.diameter >= 40 && spec.diameter <= 120)) {
    throw new RangeError('Choose 18–48 teeth or a 40–120 mm disc');
  }
  const m = 2, bore = 20, width = 16, backlash = 0.08;
  const span = pair ? centreDistance(m, spec.driver, spec.driven) : 0;
  const plate = { width: span + 62, height: 62, depth: 20, z: -35, bore: bore + 0.2 };
  const shaft: ShaftSpec = { segments: [{ length: 110, d: bore }] };
  const axes = (pair ? [spec.driver, spec.driven] : [0]).map((z, i) => {
    const gear: GearSpec = { m, z, boreD: bore, b: width };
    const phase = i ? matingPhase(z) : 0;
    const profile = pair ? spurProfile(gear, phase, backlash) : undefined;
    return { x: i * span, gear, phase, profile, D: pair ? pitchDiameter(m, z) : spec.diameter };
  });
  return { axes, shaft, plate, bore, width, span, backlash };
}
