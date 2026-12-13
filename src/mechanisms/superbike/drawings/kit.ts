/** Drawing helpers of the superbike sheets: data tables and angle dimensions. Sheet units are mm. */
import type { LText } from '../../../core/types';
import { lt } from '../../../i18n';
import { arrowHead, f, fitSize, line, text, view3d } from '../../../ui/svgdraw';
import { ORTHO_AXES, type OrthoSpec } from '../../../three/orthoAxes';

import { L } from '../../helical-bevel/drawings/kit';
export { L, N, T, hd, vd, nb } from '../../helical-bevel/drawings/kit';

/** A table with a title row, a heading row and data rows; first column left-aligned. */
export function table(x0: number, y0: number, title: LText, widths: number[], data: (LText | string)[][], rh = 6.6): string {
  const w = widths.reduce((a, b) => a + b, 0);
  let o = `<rect class="tb-fill" x="${x0}" y="${y0}" width="${w}" height="${f(rh * (data.length + 1))}"/>`;
  o += `<rect class="tbl-head" x="${x0}" y="${y0}" width="${w}" height="${f(rh * 2)}"/>`;
  o += `<rect class="thick" x="${x0}" y="${y0}" width="${w}" height="${f(rh * (data.length + 1))}"/>`;
  o += text(x0 + w / 2, y0 + rh * 0.73, lt(title), { size: 3, cls: 'label' });
  data.forEach((r, i) => {
    const y = y0 + rh * (i + 1);
    if (i > 1 && i % 2 === 0) o += `<rect class="tbl-band" x="${x0}" y="${f(y)}" width="${w}" height="${rh}"/>`;
    o += line(x0, y, x0 + w, y, i === 1 ? 'thick' : 'thin');
    const name = typeof r[0] === 'string' ? r[0] : lt(r[0]);
    o += text(x0 + 1.2, y + rh * 0.73, name, { anchor: 'start', size: fitSize(name, 2.7, widths[0] - 2.5) });
    let x = x0 + widths[0];
    for (let c = 1; c < widths.length; c++) {
      const v = typeof r[c] === 'string' ? (r[c] as string) : lt(r[c] as LText);
      o += text(x + widths[c] / 2, y + rh * 0.73, v, { size: fitSize(v, 2.7, widths[c] - 2) });
      x += widths[c];
    }
  });
  let x = x0 + widths[0];
  for (let c = 1; c < widths.length; c++) {
    o += line(x, y0 + rh, x, y0 + rh * (data.length + 1), 'thin');
    x += widths[c];
  }
  return o;
}

/** Height of a table made by `table`. */
export const tableH = (rows: number, rh = 6.6): number => rh * (rows + 1);

/** Angle dimension: an arc of radius r about (cx, cy) from a0 to a1 (degrees, SVG: y down), arrows and a label. */
export function angleDim(cx: number, cy: number, r: number, a0: number, a1: number, label: string): string {
  const p = (a: number): [number, number] => [cx + r * Math.cos((a * Math.PI) / 180), cy + r * Math.sin((a * Math.PI) / 180)];
  const [x0, y0] = p(a0);
  const [x1, y1] = p(a1);
  const sweep = a1 > a0 ? 1 : 0;
  let s = `<path class="thin" d="M${f(x0)} ${f(y0)}A${r} ${r} 0 0 ${sweep} ${f(x1)} ${f(y1)}"/>`;
  const t0 = ((a0 + (sweep ? -90 : 90)) * Math.PI) / 180;
  const t1 = ((a1 + (sweep ? 90 : -90)) * Math.PI) / 180;
  s += arrowHead(x0, y0, t0, 3) + arrowHead(x1, y1, t1, 3);
  const [tx, ty] = p((a0 + a1) / 2);
  s += text(tx + (tx > cx ? 1.5 : -1.5), ty - 1.2, label, { size: 3.2, anchor: tx > cx ? 'start' : 'end' });
  return `<g class="dim">${s}</g>`;
}

// ------------------------------------------------------------------ views of the model, balloons, parts list

/** A view of the model on the sheet: its window (model mm) drawn with its top-left corner at (x, y), k sheet mm per mm. */
export interface SheetView {
  x: number;
  y: number;
  k: number;
  spec: OrthoSpec;
}

/** Sheet point of a model point (mm) in a view. */
export function onView(v: SheetView, p: [number, number, number]): [number, number] {
  const a = ORTHO_AXES[v.spec.dir];
  const d = [p[0] - v.spec.centre[0], p[1] - v.spec.centre[1], p[2] - v.spec.centre[2]];
  const u = d[0] * a.right[0] + d[1] * a.right[1] + d[2] * a.right[2];
  const w = d[0] * a.up[0] + d[1] * a.up[1] + d[2] * a.up[2];
  return [v.x + (u + v.spec.w / 2) * v.k, v.y + (v.spec.h / 2 - w) * v.k];
}

/** The view's picture: the model rendered by the drawing tab. */
export const viewImage = (v: SheetView, S: number): string => view3d(v.x, v.y, v.k, v.spec, S);

/** Position balloon (ISO 6433): a dot on the part, a thin leader and the number in a circle. */
export function balloon(p: [number, number], b: [number, number], n: number, key?: string): string {
  const r = 4.3;
  const d = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1;
  const ex = b[0] - ((b[0] - p[0]) / d) * r;
  const ey = b[1] - ((b[1] - p[1]) / d) * r;
  let s = `<circle cx="${f(p[0])}" cy="${f(p[1])}" r="0.9" style="fill:#1d232b"/>` + line(p[0], p[1], ex, ey, 'thin');
  s += `<circle class="thin" cx="${f(b[0])}" cy="${f(b[1])}" r="${r}" style="fill:#fff"/>` + text(b[0], b[1] + 1.6, `${n}`, { size: 3.4, cls: 'label' });
  return key ? `<g data-note="${key}"><circle class="hit" cx="${f(b[0])}" cy="${f(b[1])}" r="${r + 2}"/>${s}</g>` : s;
}

export interface ListRow {
  id: string;
  qty: number;
  name: LText;
  material: LText | string;
}

/** Parts list (ISO 7573) standing on y = yBottom: position, name, quantity, material; every row tappable (its part's note). */
export function partsList(x: number, yBottom: number, rows: ListRow[], widths: [number, number, number, number] = [10, 60, 9, 49], last: LText = L('Материал', 'Material')): { svg: string; h: number } {
  const rh = 6.4;
  const w = widths.reduce((a, b) => a + b, 0);
  const h = rh * (rows.length + 2);
  const y0 = yBottom - h;
  let s = `<rect class="tb-fill" x="${f(x)}" y="${f(y0)}" width="${w}" height="${f(h)}"/>`;
  s += `<rect class="tbl-head" x="${f(x)}" y="${f(y0)}" width="${w}" height="${rh}"/>`;
  s += text(x + w / 2, y0 + rh * 0.72, lt(L('СПЕЦИФИКАЦИЯ', 'PARTS LIST')), { size: 3, cls: 'label' });
  const head = [lt(L('Поз.', 'Item')), lt(L('Наименование', 'Name')), lt(L('Бр.', 'Qty')), lt(last)];
  const cols = (yy: number, cells: string[], cls?: string): string => {
    let o = '';
    let cx = x;
    cells.forEach((c, i) => {
      const anchor = i === 1 || i === 3 ? 'start' : 'middle';
      const tx = anchor === 'start' ? cx + 1.2 : cx + widths[i] / 2;
      o += text(tx, yy + rh * 0.72, c, { size: fitSize(c, 2.7, widths[i] - 2.4), anchor, cls });
      cx += widths[i];
    });
    return o;
  };
  s += line(x, y0 + rh, x + w, y0 + rh, 'thin') + cols(y0 + rh, head, 'label');
  rows.forEach((r, i) => {
    const yy = y0 + rh * (i + 2);
    const cells = [`${i + 1}`, lt(r.name), `${r.qty}`, typeof r.material === 'string' ? r.material : lt(r.material)];
    s += `<g data-note="${r.id}"><rect class="hit" x="${f(x)}" y="${f(yy)}" width="${w}" height="${rh}"/>${line(x, yy, x + w, yy, i === 0 ? 'thick' : 'thin')}${cols(yy, cells)}</g>`;
  });
  let cx = x;
  for (let i = 0; i < widths.length - 1; i++) {
    cx += widths[i];
    s += line(cx, y0 + rh, cx, yBottom, 'thin');
  }
  s += `<rect class="thick" x="${f(x)}" y="${f(y0)}" width="${w}" height="${f(h)}" style="fill:none"/>`;
  return { svg: s, h };
}
