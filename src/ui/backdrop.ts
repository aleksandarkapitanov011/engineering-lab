/**
 * The background of the menus: a dark "space" with soft coloured nebula light that drifts very slowly,
 * a faint star field, a technical drawing that changes every minute (cross-fade between two layers) and a
 * few glints that flash now and then, like light catching a polished edge.
 * Everything that moves is a transform or opacity animation of its own layer, so it runs on the
 * compositor and costs the phone almost nothing; the drawings themselves are static SVG.
 */
import { h } from './dom';
import { hashSeed, rng, techArtFor } from './techArt';

const CHANGE_MS = 60_000;
const GLINTS = 8;
const GLINT_INKS = ['#9fe7f5', '#c3bdff', '#ffd59a', '#ffffff', '#f2b3ee'];

let starSvg: string | null = null;

/** A fixed, seeded field of small stars (some tinted), drawn once and reused. */
function stars(): string {
  if (starSvg) return starSvg;
  const rand = rng(20261206);
  const dots: string[] = [];
  for (let i = 0; i < 170; i++) {
    const big = rand() < 0.08;
    const tint = rand() < 0.2 ? GLINT_INKS[Math.floor(rand() * GLINT_INKS.length)] : '#ffffff';
    dots.push(
      `<circle cx="${(rand() * 1600).toFixed(0)}" cy="${(rand() * 1000).toFixed(0)}" r="${(big ? 1.3 + rand() : 0.4 + rand() * 0.7).toFixed(2)}" fill="${tint}" fill-opacity="${(big ? 0.55 : 0.15 + rand() * 0.35).toFixed(2)}"/>`,
    );
  }
  starSvg = `<svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">${dots.join('')}</svg>`;
  return starSvg;
}

/** Puts the glints at new places (they move with each new drawing). */
function placeGlints(box: HTMLElement, seed: number): void {
  const rand = rng(seed);
  box.replaceChildren(
    ...Array.from({ length: GLINTS }, () => {
      const size = 14 + rand() * 22;
      return h('span', {
        class: 'glint',
        style:
          `left:${(6 + rand() * 88).toFixed(1)}%;top:${(4 + rand() * 70).toFixed(1)}%;` +
          `--s:${size.toFixed(0)}px;--t:${(7 + rand() * 7).toFixed(1)}s;--d:${(-rand() * 12).toFixed(1)}s;` +
          `--c:${GLINT_INKS[Math.floor(rand() * GLINT_INKS.length)]}`,
      });
    }),
  );
}

/** The background for a screen (`name` picks its own set of drawings). */
export function createBackdrop(name: string): HTMLElement {
  // A new drawing every minute, also between visits: start from the current minute.
  let variation = Math.floor(Date.now() / CHANGE_MS) % 997;
  const layers = [h('div', { class: 'art-layer on', html: techArtFor(name, variation) }), h('div', { class: 'art-layer' })];
  const glints = h('div', { class: 'glints' });
  placeGlints(glints, hashSeed(`${name}#${variation}`));
  const el = h(
    'div',
    { class: 'art-bg', 'aria-hidden': 'true' },
    h('div', { class: 'nebula' }),
    h('div', { class: 'stars', html: stars() }),
    ...layers,
    glints,
    h('div', { class: 'sweep' }),
  );

  let front = 0;
  const timer = window.setInterval(() => {
    if (!el.isConnected) {
      window.clearInterval(timer); // the screen was left
      return;
    }
    if (document.hidden) return;
    variation++;
    const back = 1 - front;
    layers[back].innerHTML = techArtFor(name, variation);
    // Let the new drawing be laid out first, then cross-fade.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        layers[back].classList.add('on');
        layers[front].classList.remove('on');
        front = back;
        placeGlints(glints, hashSeed(`${name}#${variation}`));
      }),
    );
  }, CHANGE_MS);
  return el;
}
