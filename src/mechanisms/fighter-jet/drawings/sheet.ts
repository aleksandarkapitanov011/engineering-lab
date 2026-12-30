/**
 * What the jet's assembly sheets share: views of the 3D model drawn in ink, numbered balloons, a parts list, technical
 * requirements and the title block. A row of the list is a part of the model (name, material and note from its own data) or a
 * piece of one, described on the sheet. Tapping a balloon or a row opens what it is. Sheet units are mm.
 */
import type { DrawingDef, DrawingNote, LText, PartDef } from '../../../core/types';
import { lt } from '../../../i18n';
import { f, line, note, sheetEnd, sheetStart, text, titleBlock } from '../../../ui/svgdraw';
import { requirements } from '../../helical-bevel/drawings/kit';
import { L, N, T, angleDim, balloon, onView, partsList, viewImage, type ListRow, type SheetView } from '../../superbike/drawings/kit';
import type { V3 } from '../engineShapes';
import { S } from '../params';
import { makeParts } from '../parts';

export const SHEETS = 6;
export const TITLE_NOTE = N(L('Основен надпис', 'Title block'), L('Наименование, номер на чертежа, мащаб и автор, по ISO 7200.', 'Name, drawing number, scale and author, to ISO 7200.'));

export interface View extends SheetView {
  label: LText;
  /** The note that explains the view. */
  key: string;
}
export interface Item {
  /** A part of the model, or the key of a piece described here by `name`, `material` and `about`. */
  part?: string;
  key?: string;
  name?: LText;
  material?: LText;
  about?: LText;
  qty?: number;
  view?: number;
  /** The point shown (jet's frame) and the middle of the balloon (sheet). */
  at: V3;
  to: [number, number];
}
export interface Sheet {
  id: string;
  title: LText;
  name: LText;
  material: LText;
  number: string;
  sheet: number;
  scale: string;
  views: View[];
  items: Item[];
  list: { x: number; widths: [number, number, number, number] };
  req: { x: number; y: number; w: number; lines: { t: LText; key?: string }[] };
  /** Dimensions, charts and diagrams, drawn over the views. */
  extra?: (views: View[]) => string;
  notes: Record<string, DrawingNote>;
}

let parts: Map<string, PartDef> | null = null;
/** The parts' names and texts, made when a sheet is first drawn. */
export const partOf = (id: string): PartDef => {
  parts ??= new Map(makeParts().map((p) => [p.id, p]));
  const p = parts.get(id);
  if (!p) throw new Error(`fighter jet's drawings: no part ${id}`);
  return p;
};

/** A cross of centre lines, `r` mm each way. */
export const cross = ([x, y]: [number, number], r = 5): string => line(x - r, y, x + r, y, 'center') + line(x, y - r, x, y + r, 'center');
/** A thin dash and two dots: where a moving part comes to stand. */
export const phantom = (pts: [number, number][], closed = false): string =>
  `<path class="thin" style="fill:none;stroke-dasharray:4 1.2 0.8 1.2 0.8 1.2" d="${pts.map(([x, y], i) => `${i ? 'L' : 'M'}${f(x)} ${f(y)}`).join('')}${closed ? 'Z' : ''}"/>`;

/** An angle whose label stands where there is room for it, at (x, y), not in the middle of the arc. */
export const angleAt = (cx: number, cy: number, r: number, a0: number, a1: number, label: string, [x, y]: [number, number]): string =>
  angleDim(cx, cy, r, a0, a1, '') + `<g class="dim">${text(x, y, label, { size: 3.2 })}</g>`;

export interface Axis {
  /** Its two ends on the sheet and the values there. */
  at: [number, number];
  of: [number, number];
  ticks: number[];
}
export const onAxis = ({ at, of }: Axis, v: number): number => at[0] + ((v - of[0]) / (of[1] - of[0])) * (at[1] - at[0]);
/** The frame of a chart: both axes with their ticks and names. `right` puts the vertical one at the right end. */
export function chartAxes(x: Axis, y: Axis, names: [LText, LText], right = false): string {
  const [x0, x1] = x.at;
  const [y0, y1] = y.at;
  const edge = right ? x1 : x0;
  const way = right ? 1 : -1;
  let s = line(x0, y0, x1, y0) + line(edge, y0, edge, y1);
  for (const v of x.ticks) s += line(onAxis(x, v), y0, onAxis(x, v), y0 + 1.5, 'thin') + T(onAxis(x, v), y0 + 5.6, L(`${v}`, `${v}`), { size: 2.3 });
  for (const v of y.ticks) s += line(edge, onAxis(y, v), edge + way * 1.5, onAxis(y, v), 'thin') + T(edge + way * 2.2, onAxis(y, v) + 1.2, L(`${v}`, `${v}`), { size: 2.3, anchor: right ? 'start' : 'end' });
  s += T(edge + (right ? 3 : -3), y1 - 2.4, names[1], { size: 2.4, cls: 'label', anchor: right ? 'end' : 'start' });
  if (names[0].bg) s += T(x1, y0 + 10.4, names[0], { size: 2.4, cls: 'label', anchor: 'end' });
  return s;
}
export const curve = (pts: [number, number][], color: string, dash = '', width = 0.6): string =>
  `<path style="fill:none;stroke:${color};stroke-width:${width}${dash && `;stroke-dasharray:${dash}`}" d="${pts.map(([x, y], i) => `${i ? 'L' : 'M'}${f(x)} ${f(y)}`).join('')}"/>`;
export const RED = '#b5362a';
export const BLUE = '#27548a';

export function assembly(a: Sheet): DrawingDef {
  const notes: Record<string, DrawingNote> = { title: TITLE_NOTE, ...a.notes };
  const row = (it: Item): ListRow => {
    if (it.key) {
      if (it.about) notes[it.key] ??= N(it.name!, it.about);
      return { id: it.key, qty: it.qty ?? 1, name: it.name!, material: it.material! };
    }
    const { meta } = partOf(it.part!);
    const id = `part-${it.part}`;
    const dims = (k: 'bg' | 'en'): string => (meta.dims.length ? ` ${meta.dims.map((d) => `${d.label[k]}: ${d.value}`).join('; ')}.` : '');
    notes[id] ??= N(it.name ?? meta.name, L(meta.func.bg + dims('bg'), meta.func.en + dims('en')));
    return { id, qty: it.qty ?? 1, name: it.name ?? meta.name, material: it.material ?? meta.material };
  };
  const render = (): string => {
    const rows = a.items.map(row);
    let s = sheetStart();
    for (const v of a.views) {
      s += viewImage(v, S);
      s += note(v.key, T(v.x, v.y - 2.5, v.label, { size: 3.3, cls: 'label', anchor: 'start' }), { x: v.x - 2, y: v.y - 8.5, w: 60, h: 8 });
    }
    s += a.extra?.(a.views) ?? '';
    a.items.forEach((it, i) => (s += balloon(onView(a.views[it.view ?? 0], it.at), it.to, i + 1, rows[i].id)));
    s += partsList(a.list.x, 251, rows, a.list.widths).svg;
    s += requirements(a.req.x, a.req.y, a.req.lines, a.req.w);
    s += titleBlock(410, 287, { name: lt(a.name), material: lt(a.material), scale: a.scale, number: a.number, author: 'Mechanical Design', date: '2026', sheet: `${a.sheet}/${SHEETS}` });
    return s + sheetEnd();
  };
  return { id: a.id, title: a.title, render, notes };
}
