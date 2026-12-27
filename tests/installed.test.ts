/** Putting many parts on or off at once (the Assemble tab opens like this) ends like doing it one by one. */
import { describe, expect, it } from 'vitest';
import { MechanismScene } from '../src/three/mechanismScene';
import { spurGear } from '../src/mechanisms/spur-gear';

describe('setInstalledAll', () => {
  const state = (s: MechanismScene): unknown[] => [...s.parts].map(([id, p]) => [id, p.wrapper.visible, p.wrapper.position.toArray(), p.away, p.awayTarget]);

  it('gives the same scene as setInstalled for each part, and takes unknown names', () => {
    const [one, all] = [new MechanismScene(spurGear), new MechanismScene(spurGear)];
    const ids = [...one.parts.keys()];
    const on = (id: string): boolean => ids.indexOf(id) % 2 === 0;
    for (const id of ids) one.setInstalled(id, on(id));
    all.setInstalledAll([...ids, 'no such part'], on);
    expect(state(all)).toEqual(state(one));
    expect([...all.parts.values()].filter((p) => p.wrapper.visible)).toHaveLength(Math.ceil(ids.length / 2));
  });
});
