/** Drawings of the bevel gear pair, in sheet order. */
import type { DrawingDef } from '../../../core/types';
import { assemblySheet } from './assembly';
import { pinionSheet } from './pinion';
import { gearSheet } from './gear';

export const drawings: DrawingDef[] = [assemblySheet, pinionSheet, gearSheet];
