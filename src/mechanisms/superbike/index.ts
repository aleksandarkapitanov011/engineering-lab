/**
 * Superbike: a 1000 cm³ four-cylinder sports motorcycle with twin-spar aluminium frame, USD fork, monoshock,
 * chain final drive and full fairings (that come off with one button). The engine drives the rear wheel at the
 * true ratios of the primary drive, 6th gear and the chain; the front wheel rolls with it.
 */
import type { Mechanism } from '../../core/types';
import { fmt } from '../../i18n';
import { FAIRINGS, makeParts } from './parts';
import { CRANK, CS, FW, I_TOTAL, PRIMARY, RW, R_TYRE, F_TYRE, S, SIXTH, Z_F, Z_R, kmh } from './params';
import { assembly } from './assembly';
import { theory } from './theory';
import { quiz } from './quiz';
import { drawings } from './drawing';

const L = (bg: string, en: string) => ({ bg, en });

const thumbnail = `<svg viewBox="0 0 120 80" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
  <circle cx="24" cy="56" r="16"/><circle cx="96" cy="56" r="15"/>
  <path d="M24 56 L52 50 L66 58 M96 56 L84 26 L76 24 M40 34 C52 24 70 22 84 26 L92 40 L70 46 L46 44 Z M40 34 L20 30"/>
</svg>`;

export const superbike: Mechanism = {
  kind: 'mechanism',
  id: 'superbike',
  category: 'vehicles',
  title: L('Супербайк', 'Superbike'),
  subtitle: L('Спортен мотор 1000 cm³: рама, окачване, двигател, верига и обтекатели', '1000 cm³ sports bike: frame, suspension, engine, chain and fairings'),
  thumbnail,
  parts: makeParts(),
  kinematics: {
    input: 'crank',
    output: 'wheelR',
    bodies: [
      { id: 'crank', label: L('Колянов вал', 'Crankshaft'), origin: [CRANK.x * S, CRANK.y * S, 0], axis: [0, 0, 1] },
      { id: 'cs', label: L('Изходящ вал', 'Output shaft'), origin: [CS.x * S, CS.y * S, 0], axis: [0, 0, 1] },
      { id: 'wheelR', label: L('Задно колело', 'Rear wheel'), origin: [RW.x * S, RW.y * S, 0], axis: [0, 0, 1] },
      { id: 'wheelF', label: L('Предно колело', 'Front wheel'), origin: [FW.x * S, FW.y * S, 0], axis: [0, 0, 1] },
    ],
    links: [
      // Primary drive and 6th gear in one step; the crank turns backwards (counter-rotating crank).
      { kind: 'external-gear', from: 'crank', to: 'cs', zFrom: PRIMARY.z1 * SIXTH.z1, zTo: PRIMARY.z2 * SIXTH.z2 },
      { kind: 'internal-gear', from: 'cs', to: 'wheelR', zFrom: Z_F, zTo: Z_R },
      // Both wheels roll on the road: the speeds are inversely proportional to the radii.
      { kind: 'internal-gear', from: 'wheelR', to: 'wheelF', zFrom: R_TYRE, zTo: F_TYRE },
    ],
  },
  readouts: [
    { label: L('Двигател', 'Engine'), value: (s) => `${fmt(Math.abs(s.get('crank') ?? 0))}` },
    { label: L('Скорост (6-та)', 'Speed (6th)'), value: (s) => `${fmt(kmh(s.get('wheelR') ?? 0))} km/h` },
    { label: L('i общо', 'i total'), value: () => fmt(I_TOTAL, 2) },
  ],
  assembly,
  drawings,
  theory,
  quiz,
  camera: {
    target: [760 * S, 470 * S, 0],
    views: {
      iso: [0.95, 0.42, -1.25],
      front: [1, 0.08, 0.0001],
      top: [0, 1, 0.001],
      side: [0, 0.05, -1],
    },
  },
  // Cut along the middle: the half towards the camera (left, −z) is taken away.
  section: { normal: [0, 0, 1], constant: 0 },
  maxInputRpm: 14000,
  toggles: [{ id: 'fairings', label: L('Обтекатели', 'Fairings'), parts: FAIRINGS }],
};
