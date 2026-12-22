/** Hand-drawn sketch of the jaw coupling for the notebook cover: the two hubs with their jaws seen along the axis, the legs of the spider between them, the torque and the force on one leg. */
import type { LText } from '../../core/types';
import { fmt, lt } from '../../i18n';
import { SK, sketchPen } from '../common/sketch';
import { COUPLING, J0 } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const { INK, RED, BLUE, PENCIL } = SK;

/** Annular sector path about (cx, cy), angles in degrees, SVG y downwards. */
function sector(cx: number, cy: number, ri: number, ro: number, a0: number, a1: number): string {
  const p = (r: number, a: number): string => `${(cx + r * Math.cos((a * Math.PI) / 180)).toFixed(1)} ${(cy + r * Math.sin((a * Math.PI) / 180)).toFixed(1)}`;
  return `M${p(ro, a0)} A${ro} ${ro} 0 0 1 ${p(ro, a1)} L${p(ri, a1)} A${ri} ${ri} 0 0 0 ${p(ri, a0)} Z`;
}

export function coverSketch(): string {
  const pen = sketchPen();
  const { ink, text } = pen;
  const cx = 140;
  const cy = 128;
  const ri = 46;
  const ro = 74;
  const half = COUPLING.jawDeg / 2;
  let g = '';
  g += ink(`M${cx - 30} ${cy} a30 30 0 1 0 60 0 a30 30 0 1 0 -60 0`, INK, 2, 0);
  g += ink(`M${cx - 14} ${cy} a14 14 0 1 0 28 0 a14 14 0 1 0 -28 0`, INK, 1.6, 0);
  for (let i = 0; i < 3; i++) {
    const a = -90 + i * 120;
    const b = -30 + i * 120;
    g += pen.fill(sector(cx, cy, ri, ro, a - half, a + half), 'blue', 1) + ink(sector(cx, cy, ri, ro, a - half, a + half), INK, 2.2, 1);
    g += ink(sector(cx, cy, ri, ro, b - half, b + half), INK, 2.2, 2);
  }
  for (let i = 0; i < 6; i++) {
    const a = -60 + i * 60;
    g += pen.fill(sector(cx, cy, ri + 2, ro - 2, a - 11, a + 11), 'orange2', 3) + ink(sector(cx, cy, ri + 2, ro - 2, a - 11, a + 11), INK, 1.6, 3);
  }
  // The turning torque round the outside and the force of a jaw on the leg in front of it.
  g += pen.arrow(cx - 108, cy - 8, cx - 80, cy + 46, RED, 2.8, 4);
  const a = -60;
  const fx = cx + 60 * Math.cos((a * Math.PI) / 180);
  const fy = cy + 60 * Math.sin((a * Math.PI) / 180);
  g += pen.arrow(fx - 34, fy - 30, fx - 10, fy - 8, BLUE, 2.4, 5);
  g += ink(`M${cx - 96} ${cy} H${cx + 96} M${cx} ${cy - 96} V${cy + 96}`, PENCIL, 1, 6);
  let notes = '';
  notes += text(14, cy + 76, `T = ${fmt(J0.T, 1)} N·m`, RED, 17, 7, 'start');
  notes += text(fx - 30, fy - 36, `F = ${fmt(J0.legF, 0)} N`, BLUE, 15, 7, 'end');
  notes += text(cx + 82, cy + 92, lt(L('звезда', 'spider')), INK, 14, 8, 'end');
  notes += text(20, 30, lt(L('3 + 3 гърбици', '3 + 3 jaws')), INK, 14, 8, 'start');
  return pen.svg('0 0 300 250', g, notes, lt(L('Скица на гърбичен съединител', 'Sketch of a jaw coupling')));
}
