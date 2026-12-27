/** What the plots of the heat section share: axes, curves, the legend over them. */
import type { LText } from '../../core/types';
import { fmt, lt } from '../../i18n';
import { DIM, FONT, INK, niceStep, type Pt } from './fea';

export const HOT = '#ff5a3c';
export const MEAN = '#ffb347';
export const COOL = '#3d8bff';
export const GREEN = '#4fd18b';
export const GREY = 'rgba(232,237,244,0.45)';
export const SHADE = 'rgba(255,90,60,0.13)';

export type Ctx = CanvasRenderingContext2D;
export interface Axes {
  X(v: number): number;
  Y(v: number): number;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

/** Title, grid and axes of a plot. */
export function axes(ctx: Ctx, w: number, h: number, title: LText, along: LText, up: string, [a, b]: Pt, [lo, hi]: Pt, right = 14): Axes {
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = INK;
  ctx.font = FONT(12, 700);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(lt(title), 12, 18);
  const [x0, x1, y0, y1] = [48, w - right, 48, h - 38];
  const step = niceStep(hi - lo, 5);
  const [v0, v1] = [Math.floor(lo / step + 1e-9) * step, Math.ceil(hi / step - 1e-9) * step];
  const X = (v: number): number => x0 + ((v - a) / (b - a)) * (x1 - x0);
  // (Steps smaller than one keep their decimals.)
  const digits = (s: number): number => (s >= 1 ? 0 : s >= 0.095 ? 1 : 2);
  const Y = (v: number): number => y1 - ((v - v0) / (v1 - v0)) * (y1 - y0);
  ctx.lineWidth = 1;
  ctx.font = FONT(10, 500);
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let v = v0; v <= v1 + 1e-9; v += step) {
    ctx.strokeStyle = Math.abs(v) < 1e-9 ? DIM : 'rgba(232,237,244,0.12)';
    ctx.beginPath();
    ctx.moveTo(x0, Y(v));
    ctx.lineTo(x1, Y(v));
    ctx.stroke();
    ctx.fillStyle = DIM;
    ctx.fillText(fmt(Math.abs(v) < 1e-9 ? 0 : v, digits(step)), x0 - 5, Y(v));
  }
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'center';
  const xs = niceStep(b - a, 5);
  for (let v = Math.ceil(a / xs - 1e-9) * xs; v <= b + 1e-9; v += xs) ctx.fillText(fmt(Math.abs(v) < 1e-9 ? 0 : v, digits(xs)), X(v), y1 + 14);
  ctx.fillStyle = INK;
  ctx.font = FONT(10, 600);
  ctx.fillText(lt(along), (x0 + x1) / 2, h - 8);
  ctx.save();
  ctx.translate(11, (y0 + y1) / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText(up, 0, 0);
  ctx.restore();
  ctx.textAlign = 'left';
  return { X, Y, x0, x1, y0, y1 };
}

export function line(ctx: Ctx, pts: Pt[], colour: string, width = 2, dash: number[] = []): void {
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.setLineDash(dash);
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
  ctx.setLineDash([]);
}

export function legend(ctx: Ctx, x: number, items: [LText, string][]): void {
  ctx.font = FONT(10, 600);
  ctx.textAlign = 'left';
  for (const [label, colour] of items) {
    ctx.fillStyle = colour;
    ctx.fillRect(x, 30, 10, 4);
    ctx.fillStyle = INK;
    ctx.fillText(lt(label), x + 14, 36);
    x += 24 + ctx.measureText(lt(label)).width;
  }
}

/** A stretch of time shaded: the throttle is open, the brakes are on. */
export function overBand(ctx: Ctx, a: Axes, from: number, to: number): void {
  ctx.fillStyle = SHADE;
  ctx.fillRect(a.X(from), a.y0, Math.max(1, a.X(to) - a.X(from)), a.y1 - a.y0);
}
