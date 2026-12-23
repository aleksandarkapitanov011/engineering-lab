/**
 * Technical drawings of the roller chain drive (A3 sheets, generated as SVG): the drive seen along the shafts with the
 * centre distance, the arc of contact, the sag and the parts list; the small sprocket with its teeth, its section and
 * a seat at 4:1; and the design sheet from the power to the chain, with the rating curves. Every dimension or symbol
 * with a `note` key opens an explanation in the drawing tab.
 */
import type { DrawingDef } from '../../../core/types';
import { assemblyNotes, assemblySvg } from './assembly';
import { sprocketNotes, sprocketSvg } from './sprocket';
import { designNotes, designSvg } from './design';

export const drawings: DrawingDef[] = [
  { id: 'assembly', title: { bg: 'Сглобка', en: 'Assembly' }, render: assemblySvg, notes: assemblyNotes },
  { id: 'sprocket', title: { bg: 'Колело', en: 'Sprocket' }, render: sprocketSvg, notes: sprocketNotes },
  { id: 'design', title: { bg: 'Изчисление', en: 'Design' }, render: designSvg, notes: designNotes },
];
