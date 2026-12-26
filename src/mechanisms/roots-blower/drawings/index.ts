/** Technical drawings of the supercharger (A3 sheets, generated as SVG): the assembly in section, the drive rotor and the calculation sheet. */
import type { DrawingDef } from '../../../core/types';
import { assemblyNotes, assemblySvg } from './assembly';
import { calculationNotes, calculationSvg } from './calculation';
import { rotorNotes, rotorSvg } from './rotor';

export const drawings: DrawingDef[] = [
  { id: 'assembly', title: { bg: 'Сглобка', en: 'Assembly' }, render: assemblySvg, notes: assemblyNotes },
  { id: 'rotor', title: { bg: 'Ротор', en: 'Rotor' }, render: rotorSvg, notes: rotorNotes },
  { id: 'calculation', title: { bg: 'Изчисление', en: 'Calculation' }, render: calculationSvg, notes: calculationNotes },
];
