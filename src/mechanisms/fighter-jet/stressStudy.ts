import type { Convergence } from '../superbike/fea';

/**
 * Peak stress (MPa) of each part on its four meshes, worked out once: the two finest would hold up a phone. Load: a turn at
 * load factor 6, a landing at 1.8 m/s with the tyres' drag at half the push, the engine at full speed. Other loads scale them.
 * A test works them out again.
 */
export const STUDY: Record<string, Pick<Convergence, 'elements' | 'peak'>> = {
  spar: { elements: [3552, 7992, 14176, 22160], peak: [406.5, 411.1, 412.6, 413.2] },
  lug: { elements: [1280, 2614, 5958, 12064], peak: [665.8, 717.7, 709.0, 710.9] },
  stabShaft: { elements: [1320, 2604, 5320, 10416], peak: [557.7, 571.2, 579.1, 585.1] },
  leg: { elements: [704, 1584, 3564, 7436], peak: [175.6, 184.5, 184.1, 185.0] },
  torqueLink: { elements: [2772, 6628, 11056, 25888], peak: [270.2, 280.0, 309.4, 316.5] },
  axle: { elements: [368, 840, 1872, 3900], peak: [329.7, 339.6, 343.3, 348.1] },
  jackRod: { elements: [1180, 2480, 4700, 9896], peak: [111.5, 113.2, 114.1, 115.5] },
  fanBlade: { elements: [256, 576, 1296, 2704], peak: [415.2, 407.7, 398.2, 397.5] },
  compressorDisc: { elements: [1080, 2016, 4216, 8256], peak: [471.8, 483.0, 481.3, 486.7] },
  turbineDisc: { elements: [1408, 2760, 5632, 10800], peak: [823.3, 828.2, 827.2, 836.1] },
  mount: { elements: [3424, 7632, 13696, 21280], peak: [440.4, 471.6, 483.6, 489.3] },
  gearTooth: { elements: [864, 1452, 2520, 4662], peak: [123.8, 133.3, 136.8, 143.1] },
};
