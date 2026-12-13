/** Drawing helpers of the superbike sheets: data tables and angle dimensions. Sheet units are mm. */
import type { LText } from '../../../core/types';
import { lt } from '../../../i18n';
import { arrowHead, f, fitSize, line, text } from '../../../ui/svgdraw';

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
