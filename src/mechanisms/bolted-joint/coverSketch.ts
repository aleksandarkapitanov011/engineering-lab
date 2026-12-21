/** Hand-drawn sketch of the bolted joint for the notebook cover: two plates, the bolt, the nut and the forces. */
import type { LText } from '../../core/types';
import { fmt, lt } from '../../i18n';
import { SK, sketchPen } from '../common/sketch';
import { PRELOAD, TORQUE } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const { INK, RED, BLUE, ORANGE, PENCIL } = SK;

export function coverSketch(): string {
  const pen = sketchPen();
  const { ink, text } = pen;
  let g = '';
  // Plates in section (hatched blue and orange), the hole open around the bolt.
  const plate = (y: number, pattern: string, delay: number): string => {
    const a = `M30 ${y} H148 V${y + 34} H30 Z`;
    const b = `M172 ${y} H290 V${y + 34} H172 Z`;
    return pen.fill(a, pattern, delay) + pen.fill(b, pattern, delay) + ink(a, INK, 2, delay) + ink(b, INK, 2, delay);
  };
  g += plate(86, 'blue', 0) + plate(120, 'orange2', 1);
  // Bolt: head, washer, shank, thread hatching, washer and nut.
  g += ink('M128 62 H192 V80 H128 Z M134 80 H186 V86 H134 Z', INK, 2.2, 2);
  g += ink('M150 80 V214 M170 80 V214 M150 214 L154 220 H166 L170 214', INK, 2.2, 3);
  for (let y = 162; y < 214; y += 6) g += ink(`M150 ${y} L170 ${y - 4}`, PENCIL, 1.2, 4);
  g += ink('M134 154 H186 V160 H134 Z M128 160 H192 V182 H128 Z', INK, 2.2, 5);
  // Preload arrows (the bolt pulls, the plates press) and the spanner turning the nut.
  g += pen.arrow(160, 46, 160, 22, RED, 2.6, 6) + pen.arrow(160, 196, 160, 234, RED, 2.6, 6);
  g += pen.arrow(250, 70, 250, 84, BLUE, 2.4, 7) + pen.arrow(250, 170, 250, 156, BLUE, 2.4, 7);
  g += pen.spin(160, 171, 54, 14, ORANGE, 8);
  let notes = '';
  notes += text(176, 26, `Fv ≈ ${fmt(PRELOAD / 1000, 0)} kN`, RED, 19, 9, 'start');
  notes += text(222, 204, `T = ${fmt(TORQUE, 0)} N·m`, ORANGE, 18, 10, 'start');
  notes += text(262, 128, lt(L('стягане', 'clamping')), BLUE, 15, 11, 'start', -90);
  notes += text(60, 226, 'M10 – 8.8', INK, 19, 9);
  return pen.svg('0 0 320 244', g, notes, lt(L('Скица на болтовото съединение', 'Sketch of the bolted joint')));
}
