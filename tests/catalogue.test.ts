import { describe, expect, it } from 'vitest';
import '../src/mechanisms';
import { catalogue, categories, categoriesIn, entriesIn, getCategory, registerEntry, sectionOf } from '../src/core/registry';

describe('catalogue folders', () => {
  it('has the machines folder, the gear drives and the machine element folders, in that order', () => {
    expect(categories().map((c) => c.id)).toEqual(['vehicles', 'gears', 'fasteners', 'shaft-hub', 'shafts', 'bearings', 'couplings', 'belt-chain', 'springs', 'car-parts']);
  });

  it('lists only models that can be opened, and every folder has one', () => {
    for (const e of catalogue()) {
      expect(getCategory(e.category)).toBeDefined();
      expect(e.kind).toBe('mechanism');
    }
    for (const c of categories()) expect(entriesIn(c.id).length).toBeGreaterThanOrEqual(1);
  });

  it('splits the home screen into the complex models and the basics', () => {
    expect(categoriesIn('complex').map((c) => c.id)).toEqual(['vehicles']);
    expect(categoriesIn('basics').map((c) => c.id)).toEqual(['gears', 'fasteners', 'shaft-hub', 'shafts', 'bearings', 'couplings', 'belt-chain', 'springs', 'car-parts']);
    // The track bike is the complex model; every gear drive, the gearbox too, is in the basics.
    expect(entriesIn('vehicles').map((e) => e.id)).toEqual(['superbike', 'fighter-jet', 'formula-car']);
    expect(entriesIn('gears').map((e) => e.id)).toEqual(['spur-gear', 'bevel-gear', 'helical-bevel-gearbox', 'worm-gearbox']);
    expect(entriesIn('fasteners').map((e) => e.id)).toEqual(['bolted-joint', 'screw-jack']);
    expect(entriesIn('shaft-hub').map((e) => e.id)).toEqual(['keyed-hub', 'press-fit', 'splined-hub']);
    expect(entriesIn('shafts').map((e) => e.id)).toEqual(['gear-shaft']);
    expect(entriesIn('bearings').map((e) => e.id)).toEqual(['bearing-unit', 'plain-bearing']);
    expect(entriesIn('couplings').map((e) => e.id)).toEqual(['jaw-coupling']);
    expect(entriesIn('belt-chain').map((e) => e.id)).toEqual(['v-belt-drive', 'chain-drive']);
    expect(entriesIn('springs').map((e) => e.id)).toEqual(['relief-valve']);
    expect(entriesIn('car-parts').map((e) => e.id)).toEqual(['roots-blower', 'turbocharger']);
    expect(sectionOf('gears')).toBe('basics');
  });

  it('refuses an entry in an unknown folder', () => {
    expect(() =>
      registerEntry({ kind: 'teaser', id: 'x-test', category: 'nope', title: { bg: 'x' }, subtitle: { bg: 'x' }, thumbnail: '', pro: false }),
    ).toThrow(/unknown category/);
  });
});
