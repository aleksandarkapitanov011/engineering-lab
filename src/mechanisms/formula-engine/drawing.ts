/** The engine's drawings: general view, two sections, the moving parts, valve timing. */
import type { DrawingDef } from '../../core/types';
import { along } from './drawings/along';
import { cross } from './drawings/cross';
import { general } from './drawings/general';
import { movingParts } from './drawings/moving';
import { timing } from './drawings/timing';

export const drawings: DrawingDef[] = [general, cross, along, movingParts, timing];
