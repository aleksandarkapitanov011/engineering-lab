/**
 * Small plots for the panels of the Model tab (canvas, on the dark plot background): `linePlot` – curves in a pair of
 * axes with limits and the working point; `gaugePlot` – one bar for each setting with its good zone and a marker, for
 * the mounting tools. Numbers are written with a decimal comma; the panel turns them for English.
 */
import type { LText, StressPlot } from '../../core/types';
import { lt } from '../../i18n';

const GREY = '#9aa6b2';
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');

export interface LinePlotSpec {
  label: LText;
  x: { min: number; max: number; ticks: number[]; name: LText; decimals?: number };
  y: { max: number; ticks: number[]; name: LText; decimals?: number };
  curves: { f: (x: number) => number; from?: number; to?: number; color: string; name: LText; dashed?: boolean }[];
  /** Limits: a level across the plot or a line up from the x axis. */
  levels?: { y: number; color: string; text: LText }[];
  uprights?: { x: number; color: string; text?: LText }[];
  dots?: { x: number; y: number; color: string; text?: LText }[];
}

export function linePlot(s: LinePlotSpec): StressPlot {
  return {
    label: s.label,
    draw(ctx, w, h) {
      const pad = { l: 42, r: 14, t: 20 + 14 * s.curves.length, b: 34 };
      const X = (v: number): number => pad.l + ((v - s.x.min) / (s.x.max - s.x.min)) * (w - pad.l - pad.r);
      const Y = (v: number): number => h - pad.b - (v / s.y.max) * (h - pad.t - pad.b);
      const path = (pts: [number, number][], color: string, width: number, dash: number[] = []): void => {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.setLineDash(dash);
        ctx.beginPath();
        pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.lineWidth = 1;
      };
      const text = (t: string, x: number, y: number, color: string, align: CanvasTextAlign): void => {
        ctx.fillStyle = color;
        ctx.textAlign = align;
        ctx.fillText(t, x, y);
      };
      ctx.clearRect(0, 0, w, h);
      ctx.font = '11px system-ui, sans-serif';
      for (const v of s.y.ticks) {
        path([[pad.l, Y(v)], [w - pad.r, Y(v)]], 'rgba(154,166,178,0.2)', 1);
        text(nb(v, s.y.decimals), pad.l - 4, Y(v) + 4, GREY, 'right');
      }
      for (const v of s.x.ticks) {
        path([[X(v), h - pad.b], [X(v), h - pad.b + 4]], GREY, 1);
        text(nb(v, s.x.decimals), X(v), h - pad.b + 15, GREY, 'center');
      }
      path([[pad.l, pad.t], [pad.l, h - pad.b], [w - pad.r, h - pad.b]], GREY, 1);
      text(lt(s.y.name), 6, 13, GREY, 'left');
      text(lt(s.x.name), w - pad.r, h - 5, GREY, 'right');
      for (const u of s.uprights ?? []) {
        path([[X(u.x), pad.t], [X(u.x), h - pad.b]], u.color, 1.2, [4, 3]);
        const right = X(u.x) > w * 0.6;
        if (u.text) text(lt(u.text), X(u.x) + (right ? -4 : 4), h - pad.b - 6, u.color, right ? 'right' : 'left');
      }
      ctx.save();
      ctx.beginPath();
      ctx.rect(pad.l, pad.t - 2, w - pad.l - pad.r, h - pad.t - pad.b + 4);
      ctx.clip();
      for (const c of s.curves) {
        const [a, b] = [c.from ?? s.x.min, c.to ?? s.x.max];
        path(Array.from({ length: 81 }, (_, i): [number, number] => {
          const v = a + (i / 80) * (b - a);
          return [X(v), Y(c.f(v))];
        }), c.color, 2.2, c.dashed ? [6, 4] : []);
      }
      ctx.restore();
      s.curves.forEach((c, i) => text(lt(c.name), w - pad.r, 13 + 14 * i, c.color, 'right'));
      for (const l of s.levels ?? []) {
        path([[pad.l, Y(l.y)], [w - pad.r, Y(l.y)]], l.color, 1.2, [5, 4]);
        text(lt(l.text), pad.l + 6, Y(l.y) - 4, l.color, 'left');
      }
      for (const d of s.dots ?? []) {
        const [x, y] = [X(Math.min(s.x.max, d.x)), Y(Math.min(s.y.max, d.y))];
        ctx.fillStyle = d.color;
        ctx.beginPath();
        ctx.arc(x, y, 4.5, 0, 2 * Math.PI);
        ctx.fill();
        const right = x > w * 0.6;
        if (d.text) text(lt(d.text), x + (right ? -8 : 8), y - 6, d.color, right ? 'right' : 'left');
      }
    },
  };
}

export interface Gauge {
  label: LText;
  max: number;
  value: number;
  /** What the marker says, e.g. “5 N·m”. */
  text: LText;
  /** From left to right, each up to `to`; the last one ends at `max`. */
  zones: { to: number; kind: 'ok' | 'warn' | 'bad'; name: LText }[];
}
export const GAUGE_COLORS = { ok: '#2fbf71', warn: '#ffb020', bad: '#ff4d4d' };

/** The zone a value falls in. */
export const zoneOf = (g: Gauge): Gauge['zones'][number] => g.zones.find((z) => g.value <= z.to + 1e-9) ?? g.zones[g.zones.length - 1];

export function gaugePlot(label: LText, gauges: Gauge[]): StressPlot {
  return {
    label,
    draw(ctx, w, h) {
      ctx.clearRect(0, 0, w, h);
      ctx.font = '11px system-ui, sans-serif';
      const [x0, x1] = [12, w - 12];
      const row = h / gauges.length;
      gauges.forEach((g, i) => {
        const y = i * row + row * 0.52;
        const X = (v: number): number => x0 + (Math.min(v, g.max) / g.max) * (x1 - x0);
        const now = zoneOf(g);
        ctx.textAlign = 'left';
        ctx.fillStyle = '#cfd6dd';
        ctx.fillText(lt(g.label), x0, y - 16);
        ctx.textAlign = 'right';
        ctx.fillStyle = GAUGE_COLORS[now.kind];
        ctx.fillText(lt(g.text), x1, y - 16);
        let from = 0;
        for (const z of g.zones) {
          const to = Math.min(z.to, g.max);
          ctx.globalAlpha = z === now ? 0.9 : 0.3;
          ctx.fillStyle = GAUGE_COLORS[z.kind];
          ctx.fillRect(X(from) + 1, y - 5, Math.max(1, X(to) - X(from) - 2), 10);
          ctx.globalAlpha = 1;
          // (a name only where it fits under its zone, or for the zone the marker is in)
          const name = lt(z.name);
          const half = ctx.measureText(name).width / 2;
          const mid = (X(from) + X(to)) / 2;
          if (z === now || 2 * half < X(to) - X(from) - 4) {
            const at = Math.min(x1 - half, Math.max(x0 + half, mid));
            const clash = z !== now && ((): boolean => {
              const a = g.zones[g.zones.indexOf(now) - 1]?.to ?? 0;
              const m = (X(a) + X(Math.min(now.to, g.max))) / 2;
              const n = ctx.measureText(lt(now.name)).width / 2;
              return Math.abs(Math.min(x1 - n, Math.max(x0 + n, m)) - at) < half + n + 6;
            })();
            if (!clash) {
              ctx.textAlign = 'center';
              ctx.fillStyle = z === now ? GAUGE_COLORS[z.kind] : GREY;
              ctx.fillText(name, at, y + 20);
            }
          }
          from = to;
        }
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(X(g.value), y - 3);
        ctx.lineTo(X(g.value) - 5, y - 11);
        ctx.lineTo(X(g.value) + 5, y - 11);
        ctx.fill();
        ctx.fillRect(X(g.value) - 1, y - 6, 2, 12);
      });
    },
  };
}
