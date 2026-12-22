/**
 * Pictures of a model that is still loading, on their way to the graphics card: the pack reader (partsPack.ts) hands
 * over each one it has decoded, and the viewer made ahead (viewer.ts) uploads it while the rest comes.
 */
import type * as THREE from 'three';

let waiting: THREE.Texture[] = [];
let taker: ((t: THREE.Texture) => void) | null = null;

export function pictureReady(t: THREE.Texture): void {
  if (taker) taker(t);
  else waiting.push(t);
}

/** `take` hears of every picture, first of those that came before it; null when nobody listens any more. */
export function onPicture(take: ((t: THREE.Texture) => void) | null): void {
  taker = take;
  const before = waiting;
  waiting = [];
  if (take) before.forEach(take);
}
