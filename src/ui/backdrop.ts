/**
 * The background of the menus: an engineering drawing sheet in one faint ink (see blueprint.ts) that changes
 * every minute with a slow cross-fade between two layers. Nothing else moves, so it costs the phone nothing
 * while scrolling; the sheets are static SVG, drawn in the screen's proportions.
 */
import { h } from './dom';
import { blueprintFor } from './blueprint';

const CHANGE_MS = 60_000;

/** Sheet size in drawing units: 1600 across on a wide screen, 1000 across on a tall one, the screen's shape. */
function sheetSize(): [number, number] {
  const vw = Math.max(1, window.innerWidth);
  const vh = Math.max(1, window.innerHeight);
  if (vw >= vh) return [1600, Math.round(Math.min(1300, Math.max(800, (1600 * vh) / vw)))];
  return [1000, Math.round(Math.min(2300, Math.max(1100, (1000 * vh) / vw)))];
}

/** The background for a screen (`name` picks its own set of sheets). */
export function createBackdrop(name: string): HTMLElement {
  // A new sheet every minute, also between visits: start from the current minute.
  let variation = Math.floor(Date.now() / CHANGE_MS) % 997;
  const sheet = (): string => blueprintFor(name, variation, ...sheetSize());
  const layers = [h('div', { class: 'art-layer on', html: sheet() }), h('div', { class: 'art-layer' })];
  const el = h('div', { class: 'art-bg', 'aria-hidden': 'true' }, ...layers);

  let front = 0;
  const timer = window.setInterval(() => {
    if (!el.isConnected) {
      window.clearInterval(timer); // the screen was left
      return;
    }
    if (document.hidden) return;
    variation++;
    const back = 1 - front;
    layers[back].innerHTML = sheet();
    // Let the new sheet be laid out first, then cross-fade.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        layers[back].classList.add('on');
        layers[front].classList.remove('on');
        front = back;
      }),
    );
  }, CHANGE_MS);
  return el;
}
