/** Hand-drawn sketch of the roller chain drive for the notebook cover: the two sprockets as polygons, the tight upper side with its pull, the slack lower side hanging, the turning direction and the ratio. */
import type { LText } from '../../core/types';
import { fmt, lt } from '../../i18n';
import { SK, sketchPen } from '../common/sketch';
import { D0, Z1, Z2 } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const { INK, RED, BLUE, PENCIL } = SK;

/** A sprocket drawn as its pitch polygon of z sides – the way the chain really wraps it – with the hub circle. */
function polygon(cx: number, cy: number, r: number, z: number, phase: number): string {
  let d = '';
  for (let k = 0; k <= z; k++) {
    const a = phase + (k / z) * 2 * Math.PI;
    d += `${k ? 'L' : 'M'}${(cx + r * Math.cos(a)).toFixed(1)} ${(cy + r * Math.sin(a)).toFixed(1)} `;
  }
  return d + 'Z';
}
const circle = (cx: number, cy: number, r: number): string => `M${cx - r} ${cy} a${r} ${r} 0 1 0 ${2 * r} 0 a${r} ${r} 0 1 0 ${-2 * r} 0`;

export function coverSketch(): string {
  const pen = sketchPen();
  const { ink, text } = pen;
  // The small sprocket on the left, the large one up on the right (as in the model), SVG y downwards.
  const s = { x: 70, y: 150, r: 30 };
  const b = { x: 215, y: 105, r: 58 };
  let g = '';
  g += pen.fill(polygon(b.x, b.y, b.r, 18, 0.1), 'blue', 0) + ink(polygon(b.x, b.y, b.r, 18, 0.1), INK, 2.2, 0) + ink(circle(b.x, b.y, 10), INK, 1.6, 0);
  g += pen.fill(polygon(s.x, s.y, s.r, 9, 0.2), 'blue', 1) + ink(polygon(s.x, s.y, s.r, 9, 0.2), INK, 2.2, 1) + ink(circle(s.x, s.y, 7), INK, 1.6, 1);
  // Outer tangents: the upper side is tight (red), the lower one hangs (pencil).
  const d = Math.hypot(b.x - s.x, b.y - s.y);
  const ux = (b.x - s.x) / d;
  const uy = (b.y - s.y) / d;
  const sg = (s.r - b.r) / d;
  const cg = Math.sqrt(1 - sg * sg);
  const n = (side: number): [number, number] => [sg * ux - side * cg * uy, sg * uy + side * cg * ux];
  const T = (c: { x: number; y: number; r: number }, nn: [number, number]): [number, number] => [c.x + c.r * nn[0], c.y + c.r * nn[1]];
  const up = n(1);
  const lo = n(-1);
  const [a1, b1] = [T(s, up), T(b, up)];
  const [a2, b2] = [T(s, lo), T(b, lo)];
  g += ink(`M${a1[0]} ${a1[1]} L${b1[0]} ${b1[1]}`, RED, 3, 2);
  g += ink(`M${a2[0]} ${a2[1]} Q${(a2[0] + b2[0]) / 2} ${(a2[1] + b2[1]) / 2 + 22} ${b2[0]} ${b2[1]}`, PENCIL, 2, 2);
  // The pull of the tight side on the small sprocket, towards the drum.
  g += pen.arrow(a1[0], a1[1], a1[0] + ux * 52, a1[1] + uy * 52, RED, 2.6, 3);
  // Turning direction: anticlockwise on the page.
  const rr = s.r + 12;
  const p0: [number, number] = [s.x + rr * Math.cos(2.4), s.y + rr * Math.sin(2.4)];
  const p1: [number, number] = [s.x + rr * Math.cos(1.0), s.y + rr * Math.sin(1.0)];
  g += ink(`M${p0[0]} ${p0[1]} A${rr} ${rr} 0 0 0 ${p1[0]} ${p1[1]}`, INK, 2, 4);
  g += pen.arrow(s.x + rr * Math.cos(1.25), s.y + rr * Math.sin(1.25), p1[0], p1[1], INK, 2, 4);
  let notes = '';
  notes += text((a1[0] + b1[0]) / 2 - 8, (a1[1] + b1[1]) / 2 - 14, `F = ${fmt(D0.forces.F, 0)} N`, RED, 15, 5, 'middle');
  notes += text((a2[0] + b2[0]) / 2 + 6, (a2[1] + b2[1]) / 2 + 40, lt(L('провисва ~2 %', 'sags ~2 %')), BLUE, 13, 5, 'middle');
  notes += text(s.x, s.y + s.r + 44, `z₁ = ${Z1}`, INK, 14, 6, 'middle');
  notes += text(b.x, b.y - b.r - 12, `z₂ = ${Z2}`, INK, 14, 6, 'middle');
  notes += text(14, 30, `i = ${Z2}/${Z1} = ${fmt(D0.i, 0)}`, INK, 14, 7, 'start');
  notes += text(14, 238, lt(L('опънатият клон е горе', 'the tight side is on top')), RED, 13, 7, 'start');
  return pen.svg('0 0 300 250', g, notes, lt(L('Скица на верижна предавка', 'Sketch of a roller chain drive')));
}
