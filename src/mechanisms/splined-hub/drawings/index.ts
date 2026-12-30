/**
 * Technical drawings of the splined joint (A3 sheets, generated as SVG): the assembly in a section through the splined
 * shaft with the cross-section of the spline, the sliding gear with its splined bore, and the calculation sheet.
 * Every dimension or symbol with a `note` key opens an explanation in the drawing tab.
 */
import type { DrawingDef } from '../../../core/types';
import { assemblyNotes, assemblySvg } from './assembly';
import { gearNotes, gearSvg } from './gear';
import { calculationNotes, calculationSvg } from './calculation';

export const drawings: DrawingDef[] = [
  { id: 'assembly', title: { bg: 'Сглобка', en: 'Assembly' }, render: assemblySvg, notes: assemblyNotes },
  { id: 'gear', title: { bg: 'Колело', en: 'Gear' }, render: gearSvg, notes: gearNotes },
  { id: 'calculation', title: { bg: 'Изчисление', en: 'Calculation' }, render: calculationSvg, notes: calculationNotes },
];
