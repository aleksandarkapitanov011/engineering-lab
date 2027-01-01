/** Drawings of the formula car. */
import type { DrawingDef } from '../../core/types';
import { brakes } from './drawings/brakes';
import { cockpit } from './drawings/cockpit';
import { frontSuspension } from './drawings/frontSuspension';
import { general } from './drawings/general';

export const drawings: DrawingDef[] = [general, frontSuspension, brakes, cockpit];
