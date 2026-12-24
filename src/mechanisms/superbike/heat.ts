/** The heat section of the bike: the parts that get hot, each with its own calculation (heat*Case.ts). */
import type { HeatDef } from '../../core/types';
import { cylinderCase } from './heatCylinderCase';
import { discCase } from './heatDiscCase';
import { exhaustCase } from './heatExhaustCase';
import { pistonCase } from './heatPistonCase';
import { radiatorCase } from './heatRadiatorCase';
import { tyreCase } from './heatTyreCase';

export function createHeat(): HeatDef {
  return {
    title: { bg: 'Топлина', en: 'Heat' },
    cases: [discCase(), pistonCase(), cylinderCase(), exhaustCase(), radiatorCase(), tyreCase()],
  };
}
