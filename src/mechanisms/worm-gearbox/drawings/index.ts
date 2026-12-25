/**
 * Technical drawings of the worm gearbox (A3 sheets, generated as SVG): the assembly – the front view without the
 * cover and the section through the wheel axis, with the parts list; the bronze rim with its throat, the teeth and the
 * mesh in the mid-plane; and the design sheet with the efficiency against the lead angle. Every dimension or symbol
 * with a `note` key opens an explanation in the drawing tab.
 */
import type { DrawingDef } from '../../../core/types';
import { assemblyNotes, assemblySvg } from './assembly';
import { rimNotes, rimSvg } from './rim';
import { designNotes, designSvg } from './design';

export const drawings: DrawingDef[] = [
  { id: 'assembly', title: { bg: 'Сглобка', en: 'Assembly' }, render: assemblySvg, notes: assemblyNotes },
  { id: 'rim', title: { bg: 'Венец', en: 'Wheel rim' }, render: rimSvg, notes: rimNotes },
  { id: 'design', title: { bg: 'Изчисление', en: 'Design' }, render: designSvg, notes: designNotes },
];
