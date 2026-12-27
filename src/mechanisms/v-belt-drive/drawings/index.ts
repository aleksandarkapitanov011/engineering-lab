/**
 * Technical drawings of the V-belt drive (A3 sheets, generated as SVG): the drive seen along the shafts with the
 * centre distance, the arcs of contact, the strands and the parts list; the small pulley in half-section with the
 * SPA groove and the taper bore; and the design sheet from the power to the number of belts and the tension. Every
 * dimension or symbol with a `note` key opens an explanation in the drawing tab.
 */
import type { DrawingDef } from '../../../core/types';
import { assemblyNotes, assemblySvg } from './assembly';
import { pulleyNotes, pulleySvg } from './pulley';
import { designNotes, designSvg } from './design';

export const drawings: DrawingDef[] = [
  { id: 'assembly', title: { bg: 'Сглобка', en: 'Assembly' }, render: assemblySvg, notes: assemblyNotes },
  { id: 'pulley', title: { bg: 'Шайба', en: 'Pulley' }, render: pulleySvg, notes: pulleyNotes },
  { id: 'design', title: { bg: 'Изчисление', en: 'Design' }, render: designSvg, notes: designNotes },
];
