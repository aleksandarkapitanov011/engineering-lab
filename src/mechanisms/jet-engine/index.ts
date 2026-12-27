/**
 * The fighter jet's engine shown on its own (docs/fighter-jet.md). It is not in the catalogue: the jet's Model tab opens
 * it with a button (`Mechanism.closer`), and its pack is loaded only then.
 */
import type { Mechanism } from '../../core/types';
import { fmt, lt } from '../../i18n';
import { packed } from '../../three/partsPack';
import { N2_MAX, engineAt, type Cycle } from '../fighter-jet/cycle';
import { SPOOLS, TEETH } from '../fighter-jet/engine';
import { BODIES } from './build';
import { motions } from './motion';
import { S, X_BACK, X_FRONT } from './params';
import { CASINGS, ELECTRICS, OUTSIDE, makeParts } from './parts';

const L = (bg: string, en: string) => ({ bg, en });

/** (Signed: the readout may be asked with the spools turning the other way.) */
const speed = (s: Map<string, number>): number => Math.abs(s.get('high') ?? 0);
/** A figure of the gas cycle at the engine's speed; below idle, where only the starter turns it, `still`. */
const cycle = (show: (c: Cycle) => string, still = () => '–') => (s: Map<string, number>): string => {
  const c = engineAt(speed(s));
  return c ? show(c) : speed(s) > 0 ? still() : '–';
};

export const jetEngine: Mechanism = {
  kind: 'mechanism',
  id: 'jet-engine',
  category: 'vehicles',
  title: L('Двигател на изтребителя', 'The jet’s engine'),
  subtitle: L('Двувалов турбовентилаторен двигател с форсаж', 'Two-spool turbofan with an afterburner'),
  thumbnail: `<svg viewBox="0 0 120 80" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 24 H84 L108 30 V50 L84 56 H12 Z M12 40 H100 M24 26 V54 M34 28 V52 M44 30 V50 M62 26 V54 M70 26 V54"/></svg>`,
  parts: makeParts(),
  preload: packed(() => jetEngine, `${import.meta.env.BASE_URL}models/jet-engine.pack?v=${__MODELS_VERSION__}`, () => Promise.resolve()),
  loadingTips: [
    L('Двата вала са един в друг и се въртят с различни обороти, без нищо да ги свързва освен газът.', 'The two shafts run one inside the other at different speeds, and nothing but the gas links them.'),
    L('Една лопатка на първата турбина дава повече мощност от двигателя на лек автомобил.', 'One blade of the first turbine gives more power than the engine of a car.'),
    L('През двигателя минават 75 kg въздух в секунда – колкото въздухът в стая от 25 m².', 'The engine takes in 75 kg of air a second – as much as a room of 25 m² holds.'),
    L('Горивото охлажда маслото, маслото затопля горивото.', 'The fuel cools the oil, and the oil warms the fuel.'),
  ],
  kinematics: {
    input: 'high',
    output: 'low',
    bodies: BODIES,
    // As in the jet: the gas joins the two spools, not gears; the ratio is the one at full thrust.
    links: [
      { kind: 'internal-gear', from: 'high', to: 'low', ...SPOOLS },
      { kind: 'internal-gear', from: 'high', to: 'tower', zFrom: TEETH.spool, zTo: TEETH.tower },
      { kind: 'external-gear', from: 'tower', to: 'drive', zFrom: TEETH.top, zTo: TEETH.drive },
      { kind: 'external-gear', from: 'drive', to: 'generator', zFrom: TEETH.main, zTo: TEETH.generator },
      { kind: 'external-gear', from: 'drive', to: 'pump', zFrom: TEETH.main, zTo: TEETH.pump },
    ],
  },
  motions,
  // (Three, as on the jet: more would take the model's place on a phone.)
  readouts: [
    { label: L('Тяга', 'Thrust'), value: cycle((c) => `${fmt(c.thrust / 1000, 1)} kN`, () => lt(L('запуск', 'starting'))) },
    { label: L('Газ пред турбината', 'Gas before the turbine'), value: cycle((c) => `${fmt(Math.round((c.st['4'].t - 273) / 5) * 5)} °C`) },
    { label: L('Налягане след компресора', 'Pressure after the compressor'), value: cycle((c) => `${fmt(Math.round(c.st['3'].p / 1e4) * 10)} kPa`) },
  ],
  assembly: { steps: [], parTimeSec: 60 },
  drawings: [],
  theory: [],
  quiz: [],
  camera: {
    target: [((X_BACK + X_FRONT) / 2) * S, 60 * S, 0],
    views: { iso: [0.75, 0.42, 1.0], front: [1, 0.06, 0.0001], top: [0, 1, 0.001], side: [0, 0.05, 1] },
  },
  // The plane through the axis: a section takes away the right half, nearer the camera.
  section: { normal: [0, 0, -1], constant: 0 },
  maxInputRpm: N2_MAX,
  inputDisplay: { label: L('Обороти на ядрото', 'Core speed'), unit: L('min⁻¹', 'min⁻¹'), value: (rpm) => rpm },
  toggles: [
    { id: 'casings', label: L('Корпуси', 'Casings'), parts: CASINGS },
    { id: 'outside', label: L('Агрегати', 'Accessories'), parts: OUTSIDE },
    { id: 'electrics', label: L('Електрика', 'Electrics'), parts: ELECTRICS },
  ],
};
