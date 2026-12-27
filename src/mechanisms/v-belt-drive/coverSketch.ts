/** Hand-drawn sketch of the V-belt drive for the notebook cover: the two pulleys, the tight and the slack strand with their forces, the turning direction and the arc of contact on the small pulley. */
import type { LText } from '../../core/types';
import { fmt, lt } from '../../i18n';
import { SK, sketchPen } from '../common/sketch';
import { BETA1_DEG, D0 } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const { INK, RED, BLUE, PENCIL } = SK;

const circle = (cx: number, cy: number, r: number): string => `M${cx - r} ${cy} a${r} ${r} 0 1 0 ${2 * r} 0 a${r} ${r} 0 1 0 ${-2 * r} 0`;

export function coverSketch(): string {
  const pen = sketchPen();
  const { ink, text } = pen;
  // The small pulley on the right, the large one up on the left (as in the model), SVG y downwards.
  const m = { x: 200, y: 150, r: 34 };
  const f = { x: 90, y: 88, r: 50 };
  let g = '';
  g += pen.fill(circle(f.x, f.y, f.r), 'blue', 0) + ink(circle(f.x, f.y, f.r), INK, 2.2, 0) + ink(circle(f.x, f.y, 9), INK, 1.6, 0);
  g += pen.fill(circle(m.x, m.y, m.r), 'blue', 1) + ink(circle(m.x, m.y, m.r), INK, 2.2, 1) + ink(circle(m.x, m.y, 7), INK, 1.6, 1);
  // Outer tangents: the lower strand is the tight one (red), the upper one sags (pencil).
  const d = Math.hypot(f.x - m.x, f.y - m.y);
  const ux = (f.x - m.x) / d;
  const uy = (f.y - m.y) / d;
  const sg = (f.r - m.r) / d;
  const cg = Math.sqrt(1 - sg * sg);
  // Normal of a strand; side -1 is the one below the line of centres on paper (larger y).
  const n = (side: number): [number, number] => [-sg * ux - side * cg * uy, -sg * uy + side * cg * ux];
  const T = (c: { x: number; y: number; r: number }, nn: [number, number]): [number, number] => [c.x + c.r * nn[0], c.y + c.r * nn[1]];
  const lo = n(-1);
  const up = n(1);
  const [a1, b1] = [T(m, lo), T(f, lo)];
  const [a2, b2] = [T(m, up), T(f, up)];
  g += ink(`M${a1[0]} ${a1[1]} L${b1[0]} ${b1[1]}`, RED, 3, 2);
  g += ink(`M${a2[0]} ${a2[1]} Q${(a2[0] + b2[0]) / 2 + up[0] * -8} ${(a2[1] + b2[1]) / 2 + up[1] * -8} ${b2[0]} ${b2[1]}`, PENCIL, 2, 2);
  // Forces on the motor pulley: both strands pull it towards the fan, the tight one much harder.
  g += pen.arrow(a1[0], a1[1], a1[0] + ux * 50, a1[1] + uy * 50, RED, 2.6, 3);
  g += pen.arrow(a2[0], a2[1], a2[0] + ux * 24, a2[1] + uy * 24, BLUE, 2.2, 3);
  // Turning direction: anticlockwise, so on the right of the pulley the rim goes up.
  const rr = m.r + 13;
  const p0: [number, number] = [m.x + rr * Math.cos(0.7), m.y + rr * Math.sin(0.7)];
  const p1: [number, number] = [m.x + rr * Math.cos(-0.5), m.y + rr * Math.sin(-0.5)];
  g += ink(`M${p0[0]} ${p0[1]} A${rr} ${rr} 0 0 0 ${p1[0]} ${p1[1]}`, INK, 2, 4);
  g += pen.arrow(m.x + rr * Math.cos(-0.35), m.y + rr * Math.sin(-0.35), p1[0], p1[1], INK, 2, 4);
  let notes = '';
  notes += text((a1[0] + b1[0]) / 2 + 14, (a1[1] + b1[1]) / 2 + 26, `F₁ = ${fmt(D0.forces.F1, 0)} N`, RED, 15, 5, 'middle');
  notes += text((a2[0] + b2[0]) / 2 + 6, (a2[1] + b2[1]) / 2 - 16, `F₂ = ${fmt(D0.forces.F2, 0)} N`, BLUE, 14, 5, 'middle');
  notes += text(m.x + 8, m.y + m.r + 44, `β = ${fmt(BETA1_DEG, 0)}°`, INK, 14, 6, 'middle');
  notes += text(f.x, f.y - f.r - 10, lt(L(`ø${D0.cfg.d2} вентилатор`, `ø${D0.cfg.d2} fan`)), INK, 13, 6, 'middle');
  notes += text(m.x - 6, m.y + m.r + 22, lt(L(`ø${D0.cfg.d1} двигател`, `ø${D0.cfg.d1} motor`)), INK, 13, 6, 'middle');
  notes += text(14, 236, lt(L('опънатият клон е долу', 'the tight strand is below')), RED, 13, 7, 'start');
  return pen.svg('0 0 300 250', g, notes, lt(L('Скица на клиноремъчна предавка', 'Sketch of a V-belt drive')));
}
