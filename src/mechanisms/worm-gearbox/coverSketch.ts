/** Hand-drawn sketch of the worm gearbox for the notebook cover: the bronze wheel above the worm, the thread in its teeth, the two speeds, the axial force of the worm and the ratio. */
import type { LText } from '../../core/types';
import { fmt, lt } from '../../i18n';
import { SK, sketchPen } from '../common/sketch';
import { D0 } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const { INK, RED, BLUE, ORANGE } = SK;

const circle = (cx: number, cy: number, r: number): string => `M${cx - r} ${cy} a${r} ${r} 0 1 0 ${2 * r} 0 a${r} ${r} 0 1 0 ${-2 * r} 0`;

/** The wheel as a toothed outline: z small trapezoids round the root circle. */
function wheel(cx: number, cy: number, r: number, z: number): string {
  let d = '';
  const h = 7;
  for (let k = 0; k < z; k++) {
    const a0 = (k / z) * 2 * Math.PI;
    const step = (2 * Math.PI) / z;
    const pts: [number, number][] = [
      [r, a0],
      [r + h, a0 + step * 0.18],
      [r + h, a0 + step * 0.45],
      [r, a0 + step * 0.63],
    ];
    pts.forEach(([rr, a], i) => {
      d += `${!k && !i ? 'M' : 'L'}${(cx + rr * Math.cos(a)).toFixed(1)} ${(cy + rr * Math.sin(a)).toFixed(1)} `;
    });
  }
  return d + 'Z';
}

export function coverSketch(): string {
  const pen = sketchPen();
  const { ink, text } = pen;
  const P = D0.pair;
  // The wheel up in the middle, the worm under it (as in the model: worm under, dipping in the oil), SVG y downwards.
  const w = { x: 150, y: 92, r: 62 };
  const worm = { x0: 38, x1: 262, y: 182, r: 18 };
  let g = '';
  g += pen.fill(wheel(w.x, w.y, w.r, 28), 'orange', 0) + ink(wheel(w.x, w.y, w.r, 28), INK, 2, 0);
  g += ink(circle(w.x, w.y, 22), INK, 1.6, 0) + ink(circle(w.x, w.y, 9), INK, 1.6, 0);
  // The worm: the shaft, the threaded length and its slanted thread.
  const body = `M${worm.x0} ${worm.y - 9} H${worm.x1} V${worm.y + 9} H${worm.x0} Z`;
  const thread = `M95 ${worm.y - worm.r} H205 V${worm.y + worm.r} H95 Z`;
  g += ink(body, INK, 1.8, 1) + pen.fill(thread, 'blue', 1) + ink(thread, INK, 2.2, 1);
  for (let x = 100; x <= 196; x += 16) g += ink(`M${x} ${worm.y + worm.r} L${x + 10} ${worm.y - worm.r}`, INK, 1.6, 2);
  g += ink(`M${worm.x0 - 10} ${worm.y} H${worm.x1 + 10}`, BLUE, 1.2, 2);
  // n₁ round the worm axis (seen from the side: an ellipse at the motor end), n₂ round the wheel.
  g += pen.spin(worm.x0 + 14, worm.y, 10, 26, INK, 3);
  g += pen.spin(w.x, w.y, w.r + 18, w.r + 18, INK, 3, true);
  // The axial force on the worm along its axis (towards the fan end, as in the model), equal to the circumferential
  // force of the wheel.
  g += pen.arrow(150, worm.y + worm.r + 12, 222, worm.y + worm.r + 12, RED, 2.8, 4);
  let notes = '';
  notes += text(worm.x0 + 4, worm.y - 34, `n₁ = ${fmt(D0.cfg.rpm, 0)}`, INK, 14, 5, 'start');
  notes += text(w.x + w.r + 8, 22, `n₂ = ${fmt(D0.n2, 1)}`, INK, 14, 5, 'start');
  notes += text(210, worm.y + worm.r + 34, `Fₐ₁ = ${fmt(D0.forces.Fa1 / 1000, 1)} kN`, RED, 15, 5, 'middle');
  notes += text(w.x, w.y - 34, `z₂ = ${P.z2}`, INK, 14, 6, 'middle');
  notes += text(250, worm.y - 26, `z₁ = ${P.z1}`, INK, 14, 6, 'middle');
  notes += text(14, 30, `i = ${P.z2}/${P.z1} = ${fmt(P.i, 0)}`, INK, 14, 7, 'start');
  notes += text(14, 54, `η = ${fmt(D0.eta, 2)}`, ORANGE, 14, 7, 'start');
  notes += text(14, 238, lt(L('1 − η → топлина', '1 − η → heat')), ORANGE, 13, 7, 'start');
  return pen.svg('0 0 300 250', g, notes, lt(L('Скица на червячен редуктор', 'Sketch of a worm gearbox')));
}
