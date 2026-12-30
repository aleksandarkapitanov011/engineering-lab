/** Engine of the formula car: a turbocharged V6 with an electric machine, opened from the car or from the catalogue; see docs/formula-engine.md. */
import type { Mechanism } from '../../core/types';
import { fmt } from '../../i18n';
import { packed } from '../../three/partsPack';
import { assembly } from './assembly';
import { BODIES, LINKS } from './build';
import { drawings } from './drawing';
import { loadEngine } from './glb';
import { motions } from './motion';
import { RPM, S } from './params';
import { AIR, COVERS, LINES, makeParts } from './parts';
import { intakeBar, power, torque } from './physics';
import { enginePreview } from './preview';
import { quiz } from './quiz';
import { theory } from './theory';

const L = (bg: string, en: string) => ({ bg, en });
const rpm = (s: Map<string, number>): number => Math.abs(s.get('crank') ?? 0);

export const formulaEngine: Mechanism = {
  kind: 'mechanism',
  id: 'formula-engine',
  category: 'vehicles',
  title: L('Двигател на болида', 'Formula car engine'),
  subtitle: L('Шест цилиндъра във V, турбокомпресор и електрическа машина', 'Six cylinders in a V, a turbocharger and an electric machine'),
  thumbnail: `<svg viewBox="0 0 120 80" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M42 56 24 38 38 24 60 46 82 24 96 38 78 56 74 68H46Z"/><circle cx="60" cy="56" r="7"/><path d="M31 31 38 38M89 31 82 38M48 28H72V16H48Z"/><path d="M24 38 14 46M96 38 106 46"/></svg>`,
  parts: makeParts(),
  // The engine comes finished (scripts/bake-model.mjs); loadEngine is only for building it again.
  preload: packed(() => formulaEngine, `${import.meta.env.BASE_URL}models/formula-engine.pack?v=${__MODELS_VERSION__}`, loadEngine),
  loadingTips: [
    L('Шестте цилиндъра заедно са 1.6 литра – колкото на малка семейна кола.', 'The six cylinders together hold 1.6 litres – as much as in a small family car.'),
    L('При 12 000 оборота всеки цилиндър работи по 100 пъти в секунда.', 'At 12,000 revolutions each cylinder fires 100 times a second.'),
    L('Двигателят няма рама: той самият държи задната част на колата.', 'The engine has no frame: it carries the back of the car itself.'),
    L('Клапаните се затварят от сгъстен въздух, а не от стоманени пружини.', 'The valves are shut by compressed air, not by steel springs.'),
  ],
  preview: enginePreview,
  cover: enginePreview,
  kinematics: { input: 'crank', output: 'camIR', bodies: BODIES, links: LINKS },
  // (Three, as on the car: more would take the model's place on a phone.)
  readouts: [
    { label: L('Мощност', 'Power'), value: (s) => `${fmt(Math.round(power(rpm(s)) / 5) * 5)} kW` },
    { label: L('Въртящ момент', 'Torque'), value: (s) => `${fmt(Math.round(torque(rpm(s)) / 5) * 5)} N·m` },
    { label: L('Налягане на въздуха', 'Intake pressure'), value: (s) => `${fmt(intakeBar(rpm(s)), 1)} bar` },
  ],
  motions,
  assembly,
  drawings,
  theory,
  quiz,
  camera: {
    target: [-40 * S, 150 * S, 0],
    views: { iso: [0.9, 0.42, 1], front: [1, 0.06, 0.0001], top: [0, 1, 0.001], side: [0, 0.05, 1] },
  },
  // Cut along the crankshaft: the right half, nearer the camera, is taken away.
  section: { normal: [0, 0, -1], constant: 0 },
  maxInputRpm: RPM.max,
  inputDisplay: { label: L('Обороти на двигателя', 'Engine speed'), unit: L('min⁻¹', 'min⁻¹'), value: (v) => v },
  toggles: [
    { id: 'air', label: L('Въздух', 'Air'), parts: AIR },
    { id: 'covers', label: L('Капаци', 'Covers'), parts: COVERS },
    { id: 'lines', label: L('Тръби', 'Lines'), parts: LINES },
  ],
};
