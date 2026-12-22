/** Hand-drawn sketch of the keyed joint for the notebook cover: the cross-section of shaft, key and hub with the forces. */
import type { LText } from '../../core/types';
import { fmt, lt } from '../../i18n';
import { SK, sketchPen } from '../common/sketch';
import { D, KEY_PRESSURE, TORQUE } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const { INK, RED, BLUE, ORANGE, PENCIL } = SK;
const ring = (cx: number, cy: number, r: number): string => `M${cx - r} ${cy} a${r} ${r} 0 1 0 ${2 * r} 0 a${r} ${r} 0 1 0 ${-2 * r} 0`;

export function coverSketch(): string {
  const pen = sketchPen();
  const { ink, text } = pen;
  let g = '';
  // Hub ring (orange hatch), shaft (blue hatch) and the key on top.
  g += pen.fill(ring(150, 128, 86), 'orange2', 0) + ink(ring(150, 128, 86), INK, 2.2, 0);
  g += pen.fill(ring(150, 128, 48), 'blue', 1) + ink(ring(150, 128, 48), INK, 2.2, 1);
  g += ink('M136 92 H164 V64 H136 Z', INK, 2.4, 2);
  for (let x = 140; x < 164; x += 6) g += ink(`M${x} 90 L${x + 4} 68`, PENCIL, 1.2, 3);
  // Forces on the key's sides and the torque.
  g += pen.arrow(100, 84, 132, 84, RED, 2.6, 4) + pen.arrow(200, 72, 168, 72, BLUE, 2.6, 5);
  g += pen.spin(150, 128, 110, 22, ORANGE, 6);
  let notes = '';
  notes += text(84, 106, 'F', RED, 20, 7, 'middle');
  notes += text(214, 66, 'F', BLUE, 20, 7, 'middle');
  notes += text(150, 232, `T = ${fmt(TORQUE, 0)} N·m`, ORANGE, 18, 8);
  notes += text(232, 132, `ø${D}`, INK, 18, 8, 'start');
  notes += text(150, 26, `p ≈ ${fmt(KEY_PRESSURE, 0)} MPa`, RED, 18, 9);
  return pen.svg('0 0 300 244', g, notes, lt(L('Скица на шпонковото съединение', 'Sketch of the keyed joint')));
}
