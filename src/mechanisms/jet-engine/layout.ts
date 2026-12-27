/**
 * Where the parts go when the engine is taken apart: rows along the engine. On the axis stand the parts the gas goes
 * through, in its order; above them the casings, higher the units of the gearbox, below them the shafts and bearings.
 */
import type { Vec3 } from '../../core/types';

/** A part in a row: its name, and where it lies on the assembled engine (front and rear end, mm). */
type Item = [id: string, front: number, back: number, gapAfter?: number];
const targets = new Map<string, Vec3>();
/** Puts parts one behind the other from x = `front`, at the height y; returns where the row ends. */
function row(y: number, front: number, items: Item[], gap: number): number {
  let x = front;
  for (const [id, a, b, after] of items) {
    targets.set(id, [x - a, y, 0]);
    x -= a - b + (after ?? gap);
  }
  return x;
}
const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i);

export const AXIS_FRONT = 5150;
const STAGE = [[2015, 1945], [1928, 1870], [1853, 1795], [1782, 1727], [1711, 1660], [1645, 1597], [1583, 1537], [1524, 1481], [1468, 1432]];
const FANS = [[2650, 2487], [2490, 2352], [2355, 2229], [2232, 2156]];
const VANES = [[2556, 2504], [2416, 2369], [2288, 2244], [2171, 2131]];
row(
  0,
  AXIS_FRONT,
  [
    ['noseCone', 2897, 2806, 130],
    ['inletFrame', 2901, 2660, 150],
    ...range(4).flatMap((i): Item[] => [[`fan${i + 1}`, FANS[i][0], FANS[i][1], 90], [`fanVanes${i + 1}`, VANES[i][0], VANES[i][1], 110]]),
    ['frame', 2147, 2021, 150],
    ...range(9).map((i): Item => [`stage${i + 1}`, STAGE[i][0], STAGE[i][1], 75]),
    ['diffuser', 1429, 1090, 110],
    ['liner', 1379, 1129, 130],
    ['highVanes', 1126, 1073],
    ['highTurbine', 1063, 1014],
    ['lowVanes', 1001, 945],
    ['lowTurbine', 931, 885],
    ['rearFrame', 880, 798],
    ['mixer', 800, 700],
    ['cone', 800, 560, 170],
    ['flameholder', 668, 570, 170],
    ['afterburnerLiner', 682, 93, 200],
    ['nozzleInner', 60, -350, 120],
    ['nozzleExit', -330, -845],
  ],
  120,
);
row(
  1050,
  4550,
  [
    ['fanCase', 2700, 2139, 150],
    ['sensors', 2590, 2150, 150],
    ['variableVanes', 1960, 1780, 130],
    ['compressorCaseTop', 2029, 1430, 170],
    ['fuelNozzles', 1395, 1360, 130],
    ['combustorCase', 1429, 1129, 150],
    ['turbineCase', 1128, 880, 330],
    ['sprayBars', 652, 638, 170],
    ['afterburnerCase', 759, 90, 170],
    ['nozzleFrame', 280, 40, 130],
    ['nozzleLinks', 150, -240, 150],
    ['nozzleShroud', 416, 82, 130],
    ['nozzleOuter', 45, -845],
  ],
  150,
);
row(-900, 3500, [['lowShaft', 2624, 836, 200], ['highShaft', 2062, 1018]], 200);
row(-620, 3500, [['bearingFan', 2682, 2664, 250], ['bearingLow1', 2149, 2131, 850], ['bearingHigh1', 1992, 1972, 620], ['bearingHigh2', 1112, 1092, 300], ['bearingLow2', 860, 838]], 200);
// The electrical system: the boxes and sensors at the bottom, the looms on top.
row(
  -2650,
  4100,
  [
    ['harnessFront', 2860, 2070],
    ['aircraftPanel', 2440, 2260],
    ['engineMonitor', 2500, 2270],
    ['speedSensors', 2100, 2070],
    ['powerCables', 2300, 1660],
    ['terminalBlock', 1796, 1644],
    ['fuelMeter', 1429, 1370],
    ['solenoids', 1520, 1380],
    ['junctionBox', 1400, 1180],
    ['fireWire', 1902, 780],
    ['gasThermometers', 850, 826],
    ['flameDetector', 625, 590],
    ['nozzleSensors', 256, 156],
  ],
  110,
);
row(2950, 3500, [['harness', 2200, 250], ['harnessLeft', 2270, 250], ['shakeSensors', 2455, 970]], 150);
targets.set('compressorCaseBottom', [-500, -1100, 0]);
targets.set('bypassTop', [600, 1950, 0]);
targets.set('bypassBottom', [600, -1750, 0]);
// The gearbox and what it drives: up and apart, the units in front of it and behind it.
const UP = 2050;
targets.set('mounts', [2500, -1450, 0]);
targets.set('gearbox', [1300, UP, 0]);
targets.set('towerShaft', [1300, UP - 420, 0]);
targets.set('driveGear', [1000, UP, 0]);
targets.set('generatorGear', [1000, UP, -330]);
targets.set('pumpGear', [1000, UP, 330]);
targets.set('generator', [650, UP, -420]);
targets.set('fuelPump', [650, UP, 0]);
targets.set('hydraulicPump', [650, UP, 420]);
targets.set('starter', [1700, UP, 0]);
targets.set('oilPump', [1700, UP, 330]);
targets.set('breather', [1700, UP, -330]);
targets.set('fuelRegulator', [250, UP + 100, -150]);
targets.set('reheatRegulator', [-250, UP + 100, 0]);
targets.set('reheatPipes', [-2500, 1800, 0]);
targets.set('nozzleLines', [-900, -1550, 0]);
targets.set('antiIcePipe', [900, 2350, -600]);
targets.set('oilTank', [-1300, 1900, 300]);
targets.set('oilCooler', [-1900, 2500, 300]);
targets.set('controlUnit', [-1100, 1950, -300]);
targets.set('ignition', [-1400, 1800, -100]);
targets.set('igniters', [-1250, 1500, 0]);
targets.set('fuelPipes', [-250, 2650, 0]);
targets.set('oilPipes', [-1600, 2350, 300]);
targets.set('bleedPipe', [-1900, 1900, -200]);
targets.set('vaneRings', targets.get('variableVanes')!);
targets.set('vaneJack', [targets.get('variableVanes')![0], 1300, -200]);

/** How far a part goes, mm in the scene's frame. */
export function apart(id: string): Vec3 {
  const t = targets.get(id);
  if (!t) throw new Error(`jet-engine: no place for ${id} in the exploded view`);
  return t;
}
