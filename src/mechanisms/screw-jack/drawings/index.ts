/**
 * Technical drawings of the screw jack (A3 sheets, generated as SVG): the assembly in a section through the axis,
 * the screw with the detail of its thread profile, and the calculation sheet. Every dimension or symbol with a
 * `note` key opens an explanation in the drawing tab.
 */
import type { DrawingDef } from '../../../core/types';
import { assemblyNotes, assemblySvg } from './assembly';
import { screwNotes, screwSvg } from './screw';
import { calculationNotes, calculationSvg } from './calculation';

export const drawings: DrawingDef[] = [
  { id: 'assembly', title: { bg: 'Сглобка', en: 'Assembly' }, render: assemblySvg, notes: assemblyNotes },
  { id: 'screw', title: { bg: 'Винт', en: 'Screw' }, render: screwSvg, notes: screwNotes },
  { id: 'calculation', title: { bg: 'Изчисление', en: 'Calculation' }, render: calculationSvg, notes: calculationNotes },
];
