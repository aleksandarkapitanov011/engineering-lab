/**
 * Loading screen for a mechanism whose model is downloaded first (Mechanism.preload): a rev counter whose
 * needle follows the download (with a little life of its own while it waits), a gear indicator shifting up
 * as it goes, the megabytes so far, and short tips and facts that change every few seconds.
 */
import type { LText, Mechanism } from '../core/types';
import { lt, t } from '../i18n';
import { h } from '../ui/dom';

const TIPS: LText[] = [
  { bg: 'Докоснете детайл, за да видите от какво е направен и за какво служи.', en: 'Tap a part to see what it is made of and what it does.' },
  { bg: '„Разглоби“ раздалечава всички части една от друга.', en: '“Explode” moves every part away from the others.' },
  { bg: 'В „Сглоби“ можете сами да сглобите модела част по част.', en: 'In “Assemble” you can put the model together yourself, part by part.' },
  { bg: '„Разрез“ показва какво има вътре.', en: '“Section” shows what is inside.' },
  { bg: 'Плъзнете с пръст, за да завъртите модела, и с два пръста, за да го приближите.', en: 'Drag to turn the model, pinch to zoom in.' },
];

/** Rev counter: 0…14 ×1000 min⁻¹ over 240°, red from 12. */
const MAX = 14;
const A0 = -210;
const SPAN = 240;
const ang = (v: number): number => ((A0 + (SPAN * v) / MAX) * Math.PI) / 180;
const pt = (v: number, r: number): [number, number] => [100 + r * Math.cos(ang(v)), 100 + r * Math.sin(ang(v))];

function dial(): string {
  const arc = (v0: number, v1: number, r: number): string => {
    const [x0, y0] = pt(v0, r);
    const [x1, y1] = pt(v1, r);
    const large = ((v1 - v0) / MAX) * SPAN > 180 ? 1 : 0;
    return `M${x0.toFixed(2)} ${y0.toFixed(2)}A${r} ${r} 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
  };
  let ticks = '';
  for (let i = 0; i <= MAX * 2; i++) {
    const v = i / 2;
    const major = i % 2 === 0;
    const [x0, y0] = pt(v, major ? 70 : 74);
    const [x1, y1] = pt(v, 80);
    ticks += `<line class="ld-tick${v >= 12 ? ' red' : ''}${major ? ' major' : ''}" x1="${x0.toFixed(2)}" y1="${y0.toFixed(2)}" x2="${x1.toFixed(2)}" y2="${y1.toFixed(2)}"/>`;
    if (major) {
      const [tx, ty] = pt(v, 58);
      ticks += `<text class="ld-num${v >= 12 ? ' red' : ''}" x="${tx.toFixed(2)}" y="${(ty + 3.5).toFixed(2)}">${v}</text>`;
    }
  }
  return `<svg class="ld-dial" viewBox="0 0 200 176" aria-hidden="true">
    <path class="ld-track" d="${arc(0, MAX, 88)}"/>
    <path class="ld-fill" d="${arc(0, MAX, 88)}" pathLength="1"/>
    <path class="ld-redline" d="${arc(12, MAX, 80)}"/>
    ${ticks}
    <text class="ld-unit" x="100" y="170">×1000 min⁻¹</text>
    <g class="ld-needle"><path d="M-6 0 L0 -84 L6 0 Z" transform="translate(100 100)"/></g>
    <circle class="ld-hub" cx="100" cy="100" r="9"/>
  </svg>`;
}

export interface LoadingScreen {
  el: HTMLElement;
  /** Bytes so far and in all (0 when unknown). */
  progress(loaded: number, total: number): void;
  /** The download is done: the needle runs up to the limiter, then `then` runs. */
  finish(then: () => void): void;
  /** The download failed: stop the animation and show the message and a way back. */
  fail(message: string, back: HTMLElement): void;
}

export function createLoadingScreen(mech: Mechanism): LoadingScreen {
  const percent = h('span', { class: 'ld-pct' }, '0');
  const gear = h('span', { class: 'ld-gear' }, 'N');
  const bytes = h('span', { class: 'ld-bytes' }, '');
  const status = h('p', { class: 'ld-status' }, t('loadingModel'));
  const tip = h('p', { class: 'ld-tip' }, '');
  const dialBox = h('div', { class: 'ld-dial-box' });
  dialBox.innerHTML = dial();
  dialBox.append(h('div', { class: 'ld-readout' }, h('span', { class: 'ld-gear-box' }, gear), h('span', { class: 'ld-pct-box' }, percent, h('small', null, '%'))));
  const bar = h('div', { class: 'ld-bar' }, h('i', null));
  const el = h(
    'div',
    { class: 'home loading-model', role: 'status', 'aria-live': 'polite' },
    h('div', { class: 'ld-name' }, lt(mech.title)),
    dialBox,
    bar,
    h('div', { class: 'ld-row' }, status, bytes),
    tip,
  );

  const needle = dialBox.querySelector<SVGGElement>('.ld-needle')!;
  const fill = dialBox.querySelector<SVGPathElement>('.ld-fill')!;
  const barFill = bar.firstElementChild as HTMLElement;
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

  // Tips: the mechanism's own facts first, then how to use the app; a new one every few seconds.
  const tips = [...(mech.loadingTips ?? []), ...TIPS];
  let tipAt = 0;
  const showTip = (): void => {
    tip.classList.remove('in');
    window.setTimeout(() => {
      tip.textContent = lt(tips[tipAt++ % tips.length]);
      tip.classList.add('in');
    }, reduced ? 0 : 260);
  };
  showTip();
  const tipTimer = window.setInterval(showTip, 4200);

  let real = 0; // download fraction, when the size is known
  let total = 0;
  let done: (() => void) | null = null;
  let shown = 0; // needle position, 0…1
  let vel = 0;
  const t0 = performance.now();
  let last = t0;
  let raf = 0;
  const MB = (b: number): string => (b / 1048576).toFixed(1);

  const frame = (now: number): void => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const time = (now - t0) / 1000;
    // Without a size the needle creeps up on its own (never quite to the end); with one it follows it.
    const guess = 0.9 * (1 - Math.exp(-time / 3));
    let target = done ? 1 : Math.max(real * 0.95, total ? 0 : guess);
    // A rider blipping the throttle while waiting: small revs on top, fading out near the end.
    if (!done && !reduced) target += (0.035 + 0.02 * Math.sin(time * 1.7)) * Math.max(0, Math.sin(time * 5.3)) * (1 - shown);
    // A sprung needle: quick, with a little overshoot.
    const k = done ? 120 : 60;
    vel += (k * (target - shown) - 2 * Math.sqrt(k) * 0.75 * vel) * dt;
    shown = Math.min(1.02, Math.max(0, shown + vel * dt));
    const v = Math.min(1, shown);
    needle.style.transform = `rotate(${(SPAN * v + A0 + 90).toFixed(2)}deg)`;
    fill.style.strokeDashoffset = String(1 - v);
    barFill.style.transform = `scaleX(${v.toFixed(4)})`;
    const pct = Math.round(Math.min(done ? 100 : 99, (total ? real : v) * 100));
    percent.textContent = String(pct);
    gear.textContent = v < 0.04 ? 'N' : String(Math.min(6, 1 + Math.floor(v * 6)));
    dialBox.classList.toggle('red', v > 12 / MAX);
    if (done && shown >= 0.995) {
      const then = done;
      done = null;
      stop();
      // Let the full dial show for a moment before the heavy scene build takes the main thread.
      window.setTimeout(then, reduced ? 0 : 220);
      return;
    }
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);

  function stop(): void {
    cancelAnimationFrame(raf);
    window.clearInterval(tipTimer);
  }

  return {
    el,
    progress(loaded, all) {
      total = all > 0 ? all : 0;
      real = total ? Math.min(1, loaded / total) : 0;
      bytes.textContent = total ? `${MB(Math.min(loaded, total))} / ${MB(total)} MB` : `${MB(loaded)} MB`;
    },
    finish(then) {
      status.textContent = t('loadingScene');
      done = then;
    },
    fail(message, back) {
      stop();
      el.classList.add('failed');
      status.textContent = message;
      tip.replaceWith(back);
    },
  };
}
