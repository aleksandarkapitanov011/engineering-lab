/**
 * Technical drawings of the shrink-fitted gear (A3 sheets, generated as SVG): the assembly in a section through the
 * axis with the detail of the seat, the gear with the bore that takes the fit, and the calculation sheet. Every
 * dimension or symbol with a `note` key opens an explanation in the drawing tab.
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
