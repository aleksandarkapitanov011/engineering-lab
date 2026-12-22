/**
 * Assembly drawings of the superbike: each sheet shows one mechanism (or the whole bike) in views of the 3D
 * model itself – orthographic, in true scale, some of them cut open – with position balloons, a parts list,
 * a few main dimensions and the technical requirements. Every balloon and every row of the parts list can be
 * tapped: it opens what that part is and does (from the model's part data, or a note written for the sheet).
 */
import type { DrawingDef, DrawingNote, LText, PartDef } from '../../../core/types';
import { lt } from '../../../i18n';
import { note, sheetEnd, sheetStart, titleBlock } from '../../../ui/svgdraw';
import { requirements } from '../../helical-bevel/drawings/kit';
import { makeParts } from '../parts';
import { S } from '../params';
import { L, N, T, balloon, onView, partsList, viewImage, type ListRow, type SheetView } from './kit';

export const SHEETS = 6;

export interface AsmView extends SheetView {
  /** Name of the view written over it, e.g. "A" or "А–А". */
  label: LText;
  /** Tappable explanation of the view (a key of `notes`). */
  key: string;
  /** Name at the top-left corner of the view instead of over its middle. */
  labelLeft?: boolean;
}

/** A position: a row of the parts list, its balloon at `to` (sheet mm) pointing at `at` (model mm) in view `view`. */
export interface Item {
  /** A part of the model (name, material and note from its data) or a note key of the sheet. */
  part?: string;
  key?: string;
  name?: LText;
  material?: LText | string;
  qty?: number;
  view?: number;
  at?: [number, number, number];
  to?: [number, number];
  /** Column of an automatic balloon: beside the view on this side (by default the nearer one), or at x = colX. */
  side?: -1 | 1;
  colX?: number;
}

export interface AsmDef {
  id: string;
  title: LText;
  name: LText;
  material: LText;
  number: string;
  sheet: number;
  scale: string;
  mass?: string;
  views: AsmView[];
  items: Item[];
  /** Header of the parts list's last column (material by default). */
  lastCol?: LText;
  listX?: number;
  listWidths?: [number, number, number, number];
  /** Dimensions and other marks, drawn over the views. */
  extra?: (views: AsmView[]) => string;
  req: { t: LText; key?: string }[];
  reqX?: number;
  reqY?: number;
  reqW?: number;
  notes: Record<string, DrawingNote>;
}

let PARTS: PartDef[] | null = null;
const partDef = (id: string): PartDef | undefined => (PARTS ??= makeParts()).find((p) => p.id === id);

/** The note of a row: the sheet's own, or the part's name and function from the model. */
function rowNote(it: Item): [string, DrawingNote | null] {
  if (it.key) return [it.key, null];
  const def = partDef(it.part!);
  if (!def) throw new Error(`superbike drawings: no part ${it.part}`);
  const body = (bg: boolean): string => {
    const lang = bg ? 'bg' : 'en';
    return def.meta.func[lang] + (def.meta.dims.length ? ` ${def.meta.dims.map((d) => `${d.label[lang]}: ${d.value}`).join('; ')}.` : '');
  };
  return [`part-${it.part}`, N(def.meta.name, L(body(true), body(false)))];
}

export function assemblySheet(a: AsmDef): DrawingDef {
  const notes: Record<string, DrawingNote> = { ...a.notes };
  // The rows (and the parts' notes) are made on the first render: the parts' data is not needed before.
  let rowsMade: ListRow[] | null = null;
  const makeRows = (): ListRow[] =>
    (rowsMade ??= a.items.map((it) => {
      const [key, n] = rowNote(it);
      if (n && !notes[key]) notes[key] = n;
      const def = it.part ? partDef(it.part) : undefined;
      return { id: key, qty: it.qty ?? 1, name: it.name ?? def!.meta.name, material: it.material ?? def?.meta.material ?? '—' };
    }));
  notes.title = notes.title ?? N(L('Основен надпис', 'Title block'), L('Наименование, номер на чертежа, мащаб и автор, по ISO 7200.', 'Name, drawing number, scale and author, to ISO 7200.'));

  const render = (): string => {
    const rows = makeRows();
    let s = sheetStart();
    // Views of the model.
    for (const v of a.views) {
      s += viewImage(v, S);
      const lx = v.labelLeft ? v.x : v.x + (v.spec.w * v.k) / 2;
      s += note(v.key, T(lx, v.y - 3, v.label, { size: 3.6, cls: 'label', anchor: v.labelLeft ? 'start' : 'middle' }), { x: v.labelLeft ? lx - 2 : lx - 22, y: v.y - 9, w: 44, h: 8 });
    }
    s += a.extra?.(a.views) ?? '';
    // Balloons: where given, or in a column beside their view (left or right, nearer side), in the order of
    // their points from top to bottom so the leaders do not cross.
    const placed = new Map<number, [number, number]>();
    a.views.forEach((v, vi) => {
      const vw = v.spec.w * v.k;
      const vh = v.spec.h * v.k;
      for (const side of [-1, 1] as const) {
        const list = a.items
          .map((it, i) => ({ it, i, p: it.at && !it.to && (it.view ?? 0) === vi ? onView(v, it.at) : null }))
          .filter((e): e is { it: Item; i: number; p: [number, number] } => !!e.p && (e.it.side ?? (e.p[0] < v.x + vw / 2 ? -1 : 1)) === side)
          .sort((p, q) => p.p[1] - q.p[1]);
        const gap = 10;
        const ys: number[] = [];
        for (const e of list) ys.push(Math.max(e.p[1], (ys[ys.length - 1] ?? v.y - gap) + gap));
        const over = (ys[ys.length - 1] ?? 0) - (v.y + vh);
        if (over > 0) for (let j = ys.length - 1, lim = v.y + vh; j >= 0; j--, lim -= gap) ys[j] = Math.min(ys[j], lim);
        const cx = side < 0 ? v.x - 7 : v.x + vw + 7;
        list.forEach((e, j) => placed.set(e.i, [e.it.colX ?? cx, ys[j]]));
      }
    });
    a.items.forEach((it, i) => {
      const to = it.to ?? placed.get(i);
      if (it.at && to) s += balloon(onView(a.views[it.view ?? 0], it.at), to, i + 1, rows[i].id);
    });
    // Parts list on the title block, requirements beside it.
    const pl = partsList(a.listX ?? 230, 251, rows, a.listWidths ?? [10, 70, 10, 90], a.lastCol);
    s += pl.svg;
    s += requirements(a.reqX ?? 26, a.reqY ?? 226, a.req, a.reqW ?? 190);
    s += titleBlock(410, 287, { name: lt(a.name), material: lt(a.material), scale: a.scale, number: a.number, author: 'Mechanical Design', date: '2026', sheet: `${a.sheet}/${SHEETS}`, mass: a.mass });
    return s + sheetEnd();
  };
  return { id: a.id, title: a.title, render, notes };
}
