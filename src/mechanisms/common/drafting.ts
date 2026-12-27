/**
 * Drawing helpers shared by the machine element sheets of Learn basics (on top of ui/svgdraw.ts): bilingual text,
 * dimensions between two points, technical requirements, position balloons, a parts list and the second hatching
 * for neighbouring parts in a section. Every label goes through `text()`, so it is translated at render time.
 */
import type { DrawingNote, LText } from '../../core/types';
import { lt } from '../../i18n';
import { arrowHead, dim, f, line, note, text, ts, wrapText } from '../../ui/svgdraw';

/** Bilingual text for a sheet, resolved when the sheet is drawn. */
export const T = (bg: string, en: string): string => lt({ bg, en });
export const LT = (bg: string, en: string): LText => ({ bg, en });
/** A tappable note: title and explanation in both languages. */
export const N = (title: LText, body: LText): DrawingNote => ({ title, body });
export const comma = (v: number, d = 1): string => v.toFixed(d).replace('.', ',');

type DimOpts = Parameters<typeof dim>[6];

/** Horizontal dimension between two points at possibly different heights, its line at y = yl. */
export function hd(xa: number, ya: number, xb: number, yb: number, yl: number, label: string, o: DimOpts = {}): string {
  const sa = Math.sign(yl - ya) || 1;
  const sb = Math.sign(yl - yb) || 1;
  const ext = line(xa, ya + 0.8 * sa, xa, yl + 1.8 * sa, 'thin') + line(xb, yb + 0.8 * sb, xb, yl + 1.8 * sb, 'thin');
  const d = dim(xa, yl, xb, yl, 0, label, o);
  return o?.note ? d.replace('<rect class="hit"', `${ext}<rect class="hit"`) : ext + d;
}

/** Vertical dimension between two points, its line at x = xl. */
export function vd(xa: number, ya: number, xb: number, yb: number, xl: number, label: string, o: DimOpts = {}): string {
  const ext =
    line(xa + 0.8 * Math.sign(xl - xa), ya, xl + 1.8 * Math.sign(xl - xa), ya, 'thin') +
    line(xb + 0.8 * Math.sign(xl - xb), yb, xl + 1.8 * Math.sign(xl - xb), yb, 'thin');
  const [y1, y2] = ya > yb ? [ya, yb] : [yb, ya];
  const d = dim(xl, y1, xl, y2, 0, label, o);
  return o?.note ? d.replace('<rect class="hit"', `${ext}<rect class="hit"`) : ext + d;
}

/** Numbered technical requirements; rows with a key open their note. */
export function notesBlock(x: number, y: number, title: string, rows: { t: string; key?: string }[], width = 190): string {
  let s = text(x, y, title, { anchor: 'start', size: 3.4, cls: 'label' });
  const lh = ts(3.1) * 1.3;
  let yy = y + ts(3.4) + 2;
  for (const r of rows) {
    const lines = wrapText(r.t, 3.1, width);
    const y0 = yy;
    const el = lines.map((ln, k) => text(x + (k ? 4 : 0), yy + k * lh, ln, { anchor: 'start', size: 3.1 })).join('');
    s += r.key ? note(r.key, el, { x: x - 1, y: y0 - ts(3.1), w: width + 2, h: lines.length * lh + 1.5 }) : el;
    yy += lines.length * lh + 0.6;
  }
  return s;
}

export const PAPER = '#f7f5ef';

/** Position balloon at (bx, by) with a leader ending in a dot on the part at (px, py). */
export function balloon(pos: number, px: number, py: number, bx: number, by: number, key = `pos${pos}`): string {
  const ang = Math.atan2(py - by, px - bx);
  const r = 4.2;
  const o =
    `<circle cx="${f(px)}" cy="${f(py)}" r="0.7" class="arrow"/>` +
    line(bx + r * Math.cos(ang), by + r * Math.sin(ang), px, py, 'thin') +
    `<circle class="thin" style="fill:${PAPER};stroke-width:0.35" cx="${f(bx)}" cy="${f(by)}" r="${r}"/>` +
    text(bx, by + 1.6, String(pos), { size: 4.4 });
  return note(key, o, { x: bx - 6, y: by - 6, w: 12, h: 12 });
}

export interface BomRow {
  pos: number;
  name: string;
  qty: number;
  spec: string;
}

/** Parts list over the title block, numbered from the bottom up; each row opens the note `pos<n>`. */
export function bomTable(bx: number, yBottom: number, list: BomRow[], cw = [12, 76, 14, 78]): string {
  const rowH = 6.4;
  const W = cw.reduce((a, b) => a + b, 0);
  const rows = [...list].reverse();
  const hdrY = yBottom - rowH;
  const top = yBottom - rowH * (rows.length + 1);
  let t = `<rect class="tb-fill" x="${bx}" y="${f(top)}" width="${W}" height="${f(rowH * (rows.length + 1))}"/>`;
  t += `<rect class="thick" x="${bx}" y="${f(top)}" width="${W}" height="${f(rowH * (rows.length + 1))}"/>`;
  const cols = [bx, bx + cw[0], bx + cw[0] + cw[1], bx + cw[0] + cw[1] + cw[2]];
  for (const c of cols.slice(1)) t += line(c, top, c, yBottom, 'thin');
  t += line(bx, hdrY, bx + W, hdrY, 'thick');
  const hdr = [T('Поз.', 'Item'), T('Наименование', 'Name'), T('Бр.', 'Qty'), T('Стандарт / материал', 'Standard / material')];
  hdr.forEach((h, i) => (t += text(cols[i] + 1.5, hdrY + 4.4, h, { anchor: 'start', size: 2.6, cls: 'label' })));
  rows.forEach((r, i) => {
    const y = hdrY - rowH * (i + 1);
    let row = line(bx, y, bx + W, y, 'thin');
    row += text(cols[0] + cw[0] / 2, y + 4.5, String(r.pos), { size: 2.9 });
    row += text(cols[1] + 1.5, y + 4.5, r.name, { anchor: 'start', size: 2.8 });
    row += text(cols[2] + cw[2] / 2, y + 4.5, String(r.qty), { size: 2.9 });
    row += text(cols[3] + 1.5, y + 4.5, r.spec, { anchor: 'start', size: 2.8 });
    t += note(`pos${r.pos}`, row, { x: bx, y, w: W, h: rowH });
  });
  t += note('bom', text(bx + W / 2, top - 3, T('СПЕЦИФИКАЦИЯ', 'PARTS LIST'), { size: 3.2, cls: 'label' }), { x: bx + W / 2 - 20, y: top - 8, w: 40, h: 6 });
  return t;
}

/** A small table of rows [name, value] with an optional note key per row. */
export function dataTable(tx: number, ty: number, title: string, rows: [string, string, string?][], cw = [70, 40]): string {
  const rh = 6.6;
  const tw = cw[0] + cw[1];
  const hgt = rh * (rows.length + 1);
  let t = `<rect class="tb-fill" x="${tx}" y="${ty}" width="${tw}" height="${f(hgt)}"/>`;
  t += `<rect class="tbl-head" x="${tx}" y="${ty}" width="${tw}" height="${rh}"/>`;
  t += `<rect class="thick" x="${tx}" y="${ty}" width="${tw}" height="${f(hgt)}"/>`;
  t += text(tx + tw / 2, ty + 4.8, title, { size: 3, cls: 'label' });
  rows.forEach(([name, value, key], i) => {
    const y = ty + rh * (i + 1);
    let r = line(tx, y, tx + tw, y, 'thin');
    r += text(tx + 1.5, y + 4.8, name, { anchor: 'start', size: 2.8 });
    r += text(tx + cw[0] + 1.5, y + 4.8, value, { anchor: 'start', size: 2.8 });
    t += key ? note(key, r, { x: tx, y, w: tw, h: rh }) : r;
  });
  t += line(tx + cw[0], ty + rh, tx + cw[0], ty + hgt, 'thin');
  return t;
}

/** A second and a third hatching (other directions and tints) for neighbouring parts cut by a section. */
export function moreHatches(): string {
  return `<defs><pattern id="hatch2" patternUnits="userSpaceOnUse" width="2.4" height="2.4" patternTransform="rotate(-45)">
    <rect width="2.4" height="2.4" fill="#f3e4cf"/><line x1="0" y1="0" x2="0" y2="2.4" stroke="#1d232b" stroke-width="0.22"/></pattern>
    <pattern id="hatch3" patternUnits="userSpaceOnUse" width="1.5" height="1.5" patternTransform="rotate(45)">
    <rect width="1.5" height="1.5" fill="#e4e7ea"/><line x1="0" y1="0" x2="0" y2="1.5" stroke="#1d232b" stroke-width="0.18"/></pattern></defs>
    <style>.tdraw .hatch2{fill:url(#hatch2);stroke:none}.tdraw .hatch3{fill:url(#hatch3);stroke:none}</style>`;
}

/** Closed path through points. */
export const pd = (pts: [number, number][]): string => pts.map((p, i) => `${i ? 'L' : 'M'}${f(p[0])} ${f(p[1])}`).join('') + 'Z';

export interface Chart {
  X(v: number): number;
  Y(v: number): number;
  s: string;
}

/** Axes with ticks for a small chart on the sheet (mm). */
export function chart(x: number, y: number, w: number, h: number, xr: [number, number], yr: [number, number], xt: number[], yt: number[], xn: string, yn: string): Chart {
  const X = (v: number): number => x + ((v - xr[0]) / (xr[1] - xr[0])) * w;
  const Y = (v: number): number => y + h - ((v - yr[0]) / (yr[1] - yr[0])) * h;
  let s = line(x, y + h, x + w + 4, y + h, 'thick') + arrowHead(x + w + 4, y + h, 0, 3);
  s += line(x, y + h, x, y - 4, 'thick') + arrowHead(x, y - 4, -Math.PI / 2, 3);
  for (const v of xt) s += line(X(v), y + h, X(v), y + h + 1.5, 'thin') + text(X(v), y + h + 5, comma(v, Number.isInteger(v) ? 0 : 1), { size: 2.6 });
  for (const v of yt) s += line(x - 1.5, Y(v), x, Y(v), 'thin') + line(x, Y(v), x + w, Y(v), 'hidden-line') + text(x - 2.5, Y(v) + 1, comma(v, Number.isInteger(v) ? 0 : 1), { size: 2.6, anchor: 'end' });
  s += text(x + w + 4, y + h + 9, xn, { size: 2.9, anchor: 'end' }) + text(x + 2, y - 5, yn, { size: 2.9, anchor: 'start' });
  return { X, Y, s };
}
