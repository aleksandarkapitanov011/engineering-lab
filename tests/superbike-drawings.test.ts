import { describe, expect, it } from 'vitest';
import { GDT_NOTES } from '../src/ui/gdt';
import { superbike } from '../src/mechanisms/superbike';
import { CENTRE, CHAIN, chainLinks, sprocketDims, sprocketOutline, toothForm } from '../src/mechanisms/superbike/sprocketData';
import { Z_R } from '../src/mechanisms/superbike/params';
import { setLang } from '../src/i18n';
import { onView } from '../src/mechanisms/superbike/drawings/kit';

const sheets = superbike.drawings;

describe('superbike: drawings', () => {
  it('has the drive diagram, the general view and the assembly drawings of the mechanisms', () => {
    expect(sheets.map((d) => d.id)).toEqual(['scheme', 'general', 'engine', 'gearbox', 'rear', 'front']);
  });

  it('the views are pen drawings of the model, of parts it has, with see-through parts among them', () => {
    const ids = new Set(superbike.parts.map((p) => p.id));
    for (const d of sheets.slice(1)) {
      const views = [...d.render().matchAll(/data-view3d="([^"]+)"/g)].map((m) => JSON.parse(decodeURIComponent(m[1])).spec);
      expect(views.length).toBeGreaterThanOrEqual(2);
      for (const v of views) {
        expect(v.ink).toBeTruthy();
        expect(v.sheetK).toBeGreaterThan(0);
        for (const id of [...(v.parts ?? []), ...(v.hide ?? []), ...(v.ink.ghost ?? [])]) expect(ids.has(id)).toBe(true);
      }
    }
  });

  it('a balloon for every row of each parts list', () => {
    for (const d of sheets.slice(1)) {
      const svg = d.render();
      const rows = [...svg.matchAll(/<g data-note="([^"]+)"><rect class="hit" x="[^"]+" y="[^"]+" width="\d+" height="6.4"/g)].length;
      const balloons = [...svg.matchAll(/<circle class="hit" cx="[^"]+" cy="[^"]+" r="6.3"/g)].length;
      expect(rows).toBeGreaterThan(3);
      expect(balloons).toBe(rows);
    }
  });

  it('a model point lands on the sheet where the view puts it', () => {
    const v = { x: 10, y: 20, k: 0.2, spec: { dir: 'right' as const, centre: [100, 50, 0] as [number, number, number], w: 400, h: 300 } };
    expect(onView(v, [100, 50, 0])).toEqual([50, 50]);
    expect(onView(v, [200, 100, 0])).toEqual([70, 40]);
    const top = { ...v, spec: { ...v.spec, dir: 'top' as const } };
    // From above the right side of the bike (+z) is at the bottom.
    expect(onView(top, [100, 0, 50])[1]).toBeCloseTo(60, 9);
  });

  for (const lang of ['bg', 'en'] as const) {
    for (const d of sheets) {
      it(`${d.id} (${lang}): renders an A3 sheet and every tappable element has an explanation`, () => {
        setLang(lang);
        const svg = d.render();
        expect(svg.startsWith('<svg')).toBe(true);
        expect(svg).toContain('viewBox="0 0 420 297"');
        expect(svg).not.toMatch(/NaN|undefined|Infinity/);
        const keys = [...svg.matchAll(/data-note="([^"]+)"/g)].map((m) => m[1]);
        expect(keys.length).toBeGreaterThan(5);
        expect([...new Set(keys)].filter((k) => !d.notes[k] && !GDT_NOTES[k])).toEqual([]);
        expect(svg).toContain(`${sheets.indexOf(d) + 1}/6`);
        if (lang === 'en') expect(svg.replace(/<[^>]+>/g, ' ')).not.toMatch(/[Ѐ-ӿ]/);
        setLang('bg');
      });
    }
  }

  it('drawing numbers are unique', () => {
    const nums = sheets.map((d) => [...d.render().matchAll(/EL-SB-\d{3}/g)].pop()![0]);
    expect(new Set(nums).size).toBe(nums.length);
  });

  it('sprocket to ISO 606: d = p/sin(180°/z), da within its limits, tooth outline between root and tip', () => {
    const dm = sprocketDims(Z_R);
    expect(dm.d).toBeCloseTo(207.38, 1);
    expect(dm.da).toBeGreaterThanOrEqual(dm.daMin);
    expect(dm.da).toBeLessThanOrEqual(dm.daMax);
    const tf = toothForm(Z_R);
    for (const [x, y] of sprocketOutline(Z_R)) {
      const r = Math.hypot(x, y);
      expect(r).toBeGreaterThan(dm.d / 2 - tf.ri - 1e-6);
      expect(r).toBeLessThanOrEqual(dm.da / 2 + 1e-6);
    }
    expect(dm.df).toBeCloseTo(dm.d - CHAIN.d1, 9);
  });

  it('chain length: an even number of links whose centre distance is a little more than the model’s', () => {
    const c = chainLinks(CENTRE);
    expect(c.links % 2).toBe(0);
    expect(c.links).toBeGreaterThanOrEqual(c.X);
    expect(c.a).toBeGreaterThan(CENTRE);
    expect(c.a - CENTRE).toBeLessThan(CHAIN.p);
  });
});
