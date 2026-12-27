/** Hand-drawn sketch of the shaft for the notebook cover: the shaft on two supports, the gear force, the reactions and the moment triangle. */
import type { LText } from '../../core/types';
import { fmt, lt } from '../../i18n';
import { SK, sketchPen } from '../common/sketch';
import { BEAM, F, TORQUE } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const { INK, RED, BLUE, ORANGE, PENCIL } = SK;

export function coverSketch(): string {
  const pen = sketchPen();
  const { ink, text } = pen;
  let g = '';
  // Shaft, gear and the two supports.
  g += pen.fill('M30 92 H270 V108 H30 Z', 'blue', 0) + ink('M30 92 H270 V108 H30 Z', INK, 2.2, 0);
  g += pen.fill('M98 56 H128 V144 H98 Z', 'orange2', 1) + ink('M98 56 H128 V144 H98 Z', INK, 2.2, 1);
  g += ink('M50 108 L40 128 H60 Z', INK, 2, 2) + ink('M250 108 L240 128 H260 Z', INK, 2, 2);
  for (const x of [40, 240]) g += ink(`M${x - 4} 134 L${x} 128 M${x + 4} 134 L${x + 8} 128 M${x + 12} 134 L${x + 16} 128`, PENCIL, 1.2, 3);
  // Force and reactions.
  g += pen.arrow(113, 14, 113, 52, RED, 2.8, 4);
  g += pen.arrow(50, 172, 50, 140, BLUE, 2.6, 5) + pen.arrow(250, 166, 250, 140, BLUE, 2.6, 5);
  // Moment diagram underneath.
  g += pen.fill('M50 190 L113 232 L250 190 Z', 'orange', 6) + ink('M50 190 L113 232 L250 190 Z', ORANGE, 2.2, 6);
  g += pen.spin(30, 100, 10, 18, ORANGE, 7);
  let notes = '';
  notes += text(126, 30, `F = ${fmt(F / 1000, 1)} kN`, RED, 18, 8, 'start');
  notes += text(66, 168, 'RA', BLUE, 16, 8, 'start');
  notes += text(234, 168, 'RB', BLUE, 16, 8, 'end');
  notes += text(124, 240, `M = ${fmt(BEAM.Mmax, 0)} N·m`, ORANGE, 17, 9, 'start');
  notes += text(150, 74, `T = ${fmt(TORQUE, 0)} N·m`, INK, 16, 9, 'start');
  return pen.svg('0 0 300 250', g, notes, lt(L('Скица на вал на две опори', 'Sketch of a shaft on two bearings')));
}
