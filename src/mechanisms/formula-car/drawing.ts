/** Drawings of the formula car. */
import type { DrawingDef } from '../../core/types';
import { frontSuspension } from './drawings/frontSuspension';
import { general } from './drawings/general';

export const drawings: DrawingDef[] = [general, frontSuspension];
