import { describe, expect, it } from 'vitest';
import '../src/mechanisms';
import { catalogue, categories, categoriesIn, entriesIn, getCategory, registerEntry, sectionOf } from '../src/core/registry';

describe('catalogue folders', () => {
  it('has the machines folder and the folders of the five fields, in that order', () => {
    expect(categories().map((c) => c.id)).toEqual(['vehicles', 'gears', 'mechanisms', 'fluids', 'motors', 'structures']);
  });

  it('splits the home screen into the complex models and the basics', () => {
    expect(categoriesIn('complex').map((c) => c.id)).toEqual(['vehicles']);
    expect(categoriesIn('basics').map((c) => c.id)).toEqual(['gears', 'mechanisms', 'fluids', 'motors', 'structures']);
    // The track bike and the other whole machines are complex models; every gear drive is in the basics.
    const machines = entriesIn('vehicles').map((e) => e.id);
    for (const id of ['superbike', 'car-engine', 'jet-engine', 'airplane', 'f1-car', 'ev-drive']) expect(machines).toContain(id);
    for (const e of catalogue()) if (/gear/.test(e.id) && e.id !== 'manual-gearbox') expect(sectionOf(e.category)).toBe('basics');
  });

  it('every entry sits in a known folder and every folder has entries', () => {
    for (const e of catalogue()) expect(getCategory(e.category)).toBeDefined();
    // Every folder shows at least six models (built or planned).
    for (const c of categories()) expect(entriesIn(c.id).length).toBeGreaterThanOrEqual(6);
  });

  it('the spur gear pair is a gear drive; the helical-bevel gearbox is a mechanism', () => {
    expect(entriesIn('gears').map((e) => e.id)).toContain('spur-gear');
    const mech = entriesIn('mechanisms').map((e) => e.id);
    expect(mech).toContain('helical-bevel-gearbox');
    expect(mech).toContain('planetary');
  });

  it('refuses an entry in an unknown folder', () => {
    expect(() =>
      registerEntry({ kind: 'teaser', id: 'x-test', category: 'nope', title: { bg: 'x' }, subtitle: { bg: 'x' }, thumbnail: '', pro: false }),
    ).toThrow(/unknown category/);
  });
});
