/** Hand-drawn sketch of the shrink-fitted gear for the notebook cover: half a section through the shaft and the gear, the pressure on the seat, the oil duct and the heat that put it on. */
import type { LText } from '../../core/types';
import { fmt, lt } from '../../i18n';
import { SK, sketchPen } from '../common/sketch';
import { D, J0 } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const { INK, RED, BLUE, PENCIL } = SK;

export function coverSketch(): string {
  const pen = sketchPen();
  const { ink, text } = pen;
  let g = '';
  // The shaft (journal, shoulder, seat) on its axis at y = 140.
  const shaft = 'M30 118 H100 V114 H150 V118 H206 V162 H150 V166 H100 V162 H30 Z';
  g += pen.fill(shaft, 'grey', 0);
  g += ink(shaft, INK, 2.2, 0);
  g += ink('M18 140 H222', PENCIL, 1, 0);
  // The gear cut through its axis: hub, web and rim, above and below.
  const top = 'M150 118 V102 H171 V73 H159 V56 H195 V73 H184 V102 H204 V118 Z';
  const bottom = 'M150 162 V178 H171 V207 H159 V224 H195 V207 H184 V178 H204 V162 Z';
  g += pen.fill(top, 'orange', 1) + pen.fill(bottom, 'orange2', 1);
  g += ink(top, INK, 2.2, 1) + ink(bottom, INK, 2.2, 1);
  // The pressure of the hub on the seat.
  for (const x of [160, 172, 184, 196]) g += pen.arrow(x, 104, x, 116, RED, 1.8, 2) + pen.arrow(x, 176, x, 164, RED, 1.8, 2);
  // The oil duct: along the axis from the end, then out to the seat.
  g += ink('M206 140 H177 V119', BLUE, 1.6, 3);
  // Heat rising off the gear.
  for (const x of [168, 182, 196]) g += ink(`M${x} 48 q4 -6 0 -12 q-4 -6 0 -12`, RED, 1.4, 4);
  let notes = '';
  notes += text(28, 108, `ø${D} H7/s6`, INK, 15, 5, 'start');
  notes += text(28, 194, `δ = ${J0.fit.min}…${J0.fit.max} µm`, INK, 13, 6, 'start');
  notes += text(28, 214, `p = ${fmt(J0.pMin, 0)}…${fmt(J0.pMax, 0)} MPa`, RED, 13, 6, 'start');
  notes += text(214, 30, `ϑ ≈ ${fmt(J0.heat, 0)} °C`, RED, 14, 7, 'start');
  notes += text(290, 120, `T = ${fmt(J0.T, 0)} N·m`, INK, 13, 8, 'end');
  notes += text(290, 140, `T_${lt(L('пр', 'slip'))} = ${fmt(J0.Tslip, 0)}`, INK, 13, 8, 'end');
  notes += text(290, 172, lt(L('масло', 'oil')), BLUE, 12, 8, 'end');
  return pen.svg('0 0 300 250', g, notes, lt(L('Скица на горещо набито колело', 'Sketch of a shrink-fitted gear')));
}
