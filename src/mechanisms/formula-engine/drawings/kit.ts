/** What the engine's sheets share: true sections from outlines.json (scripts/draw-engine.mjs), numbered parts, the title block. */
import type { DrawingNote, LText } from '../../../core/types';
import { lt } from '../../../i18n';
import { note, titleBlock } from '../../../ui/svgdraw';
import { pd } from '../../common/drafting';
import { L, N, T, balloon, partsList, type ListRow } from '../../superbike/drawings/kit';
import outlines from '../outlines.json';
import { makeParts } from '../parts';

export type P2 = [number, number];
export type Section = keyof typeof outlines;

/** Hatching by metal: castings, steel, light alloys inside; neighbours never share one. */
const STEEL = /^(crank|main|liners|conrod|rodBolts|wristPin|rings|clips|head(Studs)|camshaft|follower|valves|springs|fuel|rail|injectors|exhaust|gate|wastegate|turbine|heat|shaft|clamps|sumpBolts|.*[bB]olts|.*Nuts|mountStuds|.*Gear|idler|gasket|unions|mounts|rearPosts|turboStruts|machineShaft|sleeve|tailPipe)/;
const LIGHT = /^(piston|camCaps|camCover|guides|seats|rodShells|frontPlate|rearPlate|lid|backPlate|coils|trumpets|cooler|waterHousing|machinePlate|filter|turboBearings|frontCase|pumpHousing|plug)/;
const hatch = (name: string): string => (STEEL.test(name) ? 'hatch3' : LIGHT.test(name) ? 'hatch2' : 'hatch');

/** Everything a section cuts, or only what `show` picks; `at` turns its millimetres into the sheet's. `bare`: outlines on paper, for what is not cut. */
export function section(id: Section, at: (u: number, v: number) => P2, o: { hide?: RegExp; bare?: boolean } = {}): string {
  return Object.entries(outlines[id] as Record<string, number[][]>)
    .filter(([n]) => !o.hide?.test(n))
    .map(([n, loops]) => {
      const d = loops.map((l) => pd(Array.from({ length: l.length / 2 }, (_, i) => at(l[2 * i], l[2 * i + 1])))).join('');
      const pen = `<path class="thick" style="fill:none;stroke-width:0.22" d="${d}"/>`;
      return o.bare ? `<path style="fill:#fcfbf7" d="${d}"/>${pen}` : `<path class="${hatch(n)}" fill-rule="evenodd" d="${d}"/>${pen}`;
    })
    .join('');
}

export interface Item {
  part: string;
  name?: LText;
  qty?: number;
  /** The dot on the part and the number's circle, on the sheet. */
  at: P2;
  to: P2;
}
/** The numbers on the drawing with the list of the parts; a tap on either tells what the part is for. */
export function numbered(items: Item[], notes: Record<string, DrawingNote>, x: number, yBottom: number, widths: [number, number, number, number]): string {
  const parts = new Map(makeParts().map((p) => [p.id, p]));
  const rows: ListRow[] = items.map((it) => {
    const p = parts.get(it.part);
    if (!p) throw new Error(`formula engine: no part ${it.part} for the drawing`);
    const id = `part-${it.part}`;
    notes[id] ??= N(it.name ?? p.meta.name, p.meta.func);
    return { id, qty: it.qty ?? 1, name: it.name ?? p.meta.name, material: p.meta.material };
  });
  return items.map((it, i) => balloon(it.at, it.to, i + 1, rows[i].id)).join('') + partsList(x, yBottom, rows, widths).svg;
}
export const heading = (key: string, x: number, y: number, t: LText): string => note(key, T(x, y, t, { size: 3.6, cls: 'label', anchor: 'start' }), { x: x - 2, y: y - 6, w: 70, h: 8 });
export const TITLE: DrawingNote = N(L('Основен надпис', 'Title block'), L('Наименование, номер на чертежа, мащаб и автор, по ISO 7200.', 'Name, drawing number, scale and author, to ISO 7200.'));
export const title = (name: LText, scale: string, n: number): string => titleBlock(410, 287, { name: lt(name), material: '—', scale, number: `EL-FE-00${n}`, author: 'Mechanical Design', date: '2026', sheet: `${n}/5` });
