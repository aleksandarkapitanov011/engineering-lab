/**
 * Small graph kit for the notebook pages of the machine element lessons: a pair of axes with ticks and names,
 * curves, points and labels in plot coordinates. Draws into the SVG of ui/illus.ts (text through `label`, so it
 * is translated and gets English decimals).
 */
import { arrowDefs, label, svg } from '../../ui/illus';

export interface PlotBox {
  /** Screen box of the plotting area (SVG units). */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Ranges in plot units. */
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

export interface Plot {
  g: SVGGElement;
  /** Plot coordinates → screen. */
  X(v: number): number;
  Y(v: number): number;
  line(pts: [number, number][], color: string, o?: { width?: number; dash?: string; parent?: Element }): SVGPathElement;
  dot(x: number, y: number, color: string, r?: number): SVGCircleElement;
  text(x: number, y: number, s: string, o?: { color?: string; size?: number; anchor?: string; dx?: number; dy?: number }): SVGTextElement;
}

/** Number on a tick: decimal comma (the English view turns it into a point). */
export const tickText = (v: number): string => (Number.isInteger(v) ? String(v) : String(v).replace('.', ','));

/**
 * Axes with arrows, ticks at `xTicks` / `yTicks` and the axis names (`xName` under the end of the x axis,
 * `yName` beside the top of the y axis).
 */
export function plot(root: SVGSVGElement, box: PlotBox, o: { xTicks: number[]; yTicks: number[]; xName: string; yName: string; id: string }): Plot {
  const g = svg('g', {}, root);
  arrowDefs(root, o.id, 'var(--text)');
  const X = (v: number): number => box.x + ((v - box.x0) / (box.x1 - box.x0)) * box.w;
  const Y = (v: number): number => box.y + box.h - ((v - box.y0) / (box.y1 - box.y0)) * box.h;
  const axis = { stroke: 'var(--text)', 'stroke-width': 1.6, 'marker-end': `url(#ah-${o.id})` };
  for (const v of o.yTicks) {
    svg('line', { x1: box.x, y1: Y(v), x2: box.x + box.w, y2: Y(v), stroke: 'var(--line)', 'stroke-width': 1 }, g);
    label(g, box.x - 6, Y(v) + 4, tickText(v), { size: 11, anchor: 'end', color: 'var(--text-dim)' });
  }
  for (const v of o.xTicks) {
    svg('line', { x1: X(v), y1: box.y, x2: X(v), y2: box.y + box.h, stroke: 'var(--line)', 'stroke-width': 1 }, g);
    label(g, X(v), box.y + box.h + 15, tickText(v), { size: 11, color: 'var(--text-dim)' });
  }
  svg('line', { x1: box.x, y1: box.y + box.h, x2: box.x + box.w + 12, y2: box.y + box.h, ...axis }, g);
  svg('line', { x1: box.x, y1: box.y + box.h, x2: box.x, y2: box.y - 12, ...axis }, g);
  label(g, box.x + box.w + 10, box.y + box.h + 30, o.xName, { size: 12, anchor: 'end', weight: 600 });
  label(g, box.x + 6, box.y - 4, o.yName, { size: 12, anchor: 'start', weight: 600 });
  return {
    g,
    X,
    Y,
    line(pts, color, lo = {}) {
      const d = pts.map(([px, py], i) => `${i ? 'L' : 'M'}${X(px).toFixed(1)} ${Y(py).toFixed(1)}`).join('');
      return svg(
        'path',
        { d, fill: 'none', stroke: color, 'stroke-width': lo.width ?? 2.5, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', ...(lo.dash ? { 'stroke-dasharray': lo.dash } : {}) },
        lo.parent ?? g,
      );
    },
    dot(px, py, color, r = 4.5) {
      return svg('circle', { cx: X(px), cy: Y(py), r, fill: color, stroke: 'var(--surface)', 'stroke-width': 1.5 }, g);
    },
    text(px, py, s, to = {}) {
      return label(g, X(px) + (to.dx ?? 0), Y(py) + (to.dy ?? 0), s, { size: to.size ?? 12, anchor: to.anchor ?? 'start', color: to.color });
    },
  };
}

/** Sets the end points of an SVG line. */
export function setLine(el: SVGLineElement, x1: number, y1: number, x2: number, y2: number): void {
  el.setAttribute('x1', x1.toFixed(1));
  el.setAttribute('y1', y1.toFixed(1));
  el.setAttribute('x2', x2.toFixed(1));
  el.setAttribute('y2', y2.toFixed(1));
}
