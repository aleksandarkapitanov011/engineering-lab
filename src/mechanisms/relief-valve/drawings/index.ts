/**
 * Technical drawings of the relief valve (A3 sheets, generated as SVG): the assembly in a lengthwise section, the
 * spring with its force–length diagram and data, and the calculation sheet. Every dimension or symbol with a `note`
 * key opens an explanation in the drawing tab.
 */
import type { DrawingDef } from '../../../core/types';
import { assemblyNotes, assemblySvg } from './assembly';
import { springNotes, springSvg } from './spring';
import { calculationNotes, calculationSvg } from './calculation';

export const drawings: DrawingDef[] = [
  { id: 'assembly', title: { bg: 'Сглобка', en: 'Assembly' }, render: assemblySvg, notes: assemblyNotes },
  { id: 'spring', title: { bg: 'Пружина', en: 'Spring' }, render: springSvg, notes: springNotes },
  { id: 'calculation', title: { bg: 'Изчисление', en: 'Calculation' }, render: calculationSvg, notes: calculationNotes },
];
