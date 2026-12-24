/** The rhythm of a running animation on phones (src/three/pace.ts). */
import { describe, expect, it } from 'vitest';
import { FAST_GAP, Pace, STEADY_GAP, shadowGap } from '../src/three/pace';

const run = (pace: Pace, gaps: number[], n: number): void => {
  for (let i = 0; i < n; i++) pace.drawn(gaps[i % gaps.length]);
};

describe('pace', () => {
  it('what goes on for long runs at 30 frames a second, the studio view and short movements at 60 while the phone keeps up', () => {
    const pace = new Pace();
    expect(pace.gap(false)).toBe(STEADY_GAP);
    pace.restart();
    run(pace, [16.7], 600);
    expect(pace.gap(true)).toBe(FAST_GAP);
  });

  it('a phone that misses frames goes to a steady 30; the first frames are not judged', () => {
    const pace = new Pace();
    pace.restart();
    run(pace, [50], 30);
    expect(pace.gap(true)).toBe(FAST_GAP);
    run(pace, [16.7, 33.4], 60);
    expect(pace.gap(true)).toBe(STEADY_GAP);
  });

  it('phones renew the shadow less often than they draw', () => {
    expect(shadowGap(true, true)).toBeGreaterThan(STEADY_GAP);
    expect(shadowGap(true, false)).toBe(0);
  });
});
