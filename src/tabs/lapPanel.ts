/**
 * The lap section's panel: the ride runs or is set by hand, the track from above, the numbers at that moment, the
 * settings, plots along the lap and what small changes are worth. The model rides along (the scene asks for the time).
 */
import type { HeatPlot, LabValue, LapDef, LapRun } from '../core/types';
import { fmt, lt, t, tr } from '../i18n';
import { cssColour, rainbow } from '../three/colormap';
import { fromHTML, h } from '../ui/dom';
import { icons } from '../ui/icons';
import { paramControls, translateCtx, warningList } from './panelParts';

export interface LapPanel {
  el: HTMLElement;
  open(): void;
  stop(): void;
  /** Moves the time on; true while the bike rides. */
  tick(dt: number): boolean;
  /** Seconds since the start line, and the speed of the input body then (min⁻¹). */
  time(): number;
  rpm(): number;
}

const MAP_H = 210;
const PLOT_H = 260;
const PACES = [1, 2, 5];

export function createLapPanel(def: LapDef, moved: () => void): LapPanel {
  const values: Record<string, number> = Object.fromEntries(def.params.map((p) => [p.id, p.default]));
  let run: LapRun | null = null;
  let time = 0;
  let riding = false;
  let pace = PACES[1];
  let plotIndex = 0;
  let sinceText = 0;
  let sincePlot = 0;
  let plotTakes = 0;
  let timer = 0;
  let later = 0;

  const playBtn = h('button', { class: 'icon-btn lab-step', onclick: () => ride(!riding) });
  const slider = h('input', { type: 'range', min: 0, max: 1, step: 0.01, value: 0, 'aria-label': t('heatTime') }) as HTMLInputElement;
  const clock = h('output', { class: 'lab-out' });
  const paceChips = h('div', { class: 'lab-choice lap-pace', role: 'group', 'aria-label': t('lapPace') });
  const map = h('canvas', { class: 'fem-canvas', role: 'img' }) as HTMLCanvasElement;
  const nowEl = h('dl', { class: 'lab-values heat-now' });
  const warningsEl = h('ul', { class: 'lab-warnings', 'aria-live': 'polite' });
  const valuesEl = h('dl', { class: 'lab-values' });
  const worthEl = h('dl', { class: 'lab-values' });
  const canvas = h('canvas', { class: 'fem-canvas', role: 'img' }) as HTMLCanvasElement;
  const plotChips = h('div', { class: 'lab-choice', role: 'group' });
  const colour = (x: number): string => cssColour(rainbow(Math.min(1, Math.max(0, x))));
  const row = (v: LabValue): HTMLElement[] => [h('dt', null, lt(v.label)), h('dd', null, tr(v.value))];

  const paint = (on: HTMLCanvasElement, plot: HeatPlot, height: number): void => {
    const w = on.clientWidth;
    if (!w) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const [pw, ph] = [Math.round(w * dpr), Math.round(height * dpr)];
    if (on.width !== pw || on.height !== ph) [on.width, on.height] = [pw, ph];
    const ctx = on.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    on.setAttribute('aria-label', lt(plot.label));
    plot.draw(translateCtx(ctx), w, height, colour, time);
  };
  const paintPlots = (): void => {
    if (!run) return;
    paint(map, run.map, MAP_H);
    paint(canvas, run.plots[plotIndex], PLOT_H);
  };
  const showTime = (): void => {
    slider.value = String(time);
    clock.textContent = `${Math.floor(time / 60)}:${fmt(100 + (time % 60), 1).slice(1)}`;
  };
  const show = (): void => {
    if (!run) return;
    showTime();
    nowEl.replaceChildren(...run.now(time).flatMap(row));
    paintPlots();
    moved();
  };
  const ride = (yes: boolean): void => {
    riding = yes && !!run;
    playBtn.replaceChildren(fromHTML(riding ? icons.pause : icons.play));
    playBtn.setAttribute('aria-label', t(riding ? 'lapPause' : 'lapPlay'));
    show();
  };
  const choosePlot = (i: number): void => {
    plotIndex = i;
    plotChips.querySelectorAll('button').forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
    paintPlots();
  };
  const choosePace = (p: number): void => {
    pace = p;
    paceChips.replaceChildren(...PACES.map((k) => h('button', { class: 'chip', 'aria-pressed': String(k === pace), onclick: () => choosePace(k) }, `×${k}`)));
  };

  const calculate = (): void => {
    const was = run;
    const r = (run = def.run({ ...values }));
    // (The same place of the lap, not the same second.)
    time = was ? (time / was.duration) * r.duration : 0;
    slider.max = String(r.duration);
    warningsEl.replaceChildren(...warningList(r.warnings));
    valuesEl.replaceChildren(...r.values.flatMap(row));
    plotChips.replaceChildren(...r.plots.map((p, i) => h('button', { class: 'chip', 'aria-pressed': String(i === plotIndex), onclick: () => choosePlot(i) }, lt(p.label))));
    show();
    // One small change after another, so the page goes on meanwhile.
    window.clearTimeout(later);
    const changes = r.worth()[Symbol.iterator]();
    const rows: HTMLElement[] = [];
    const next = (): void => {
      const one = changes.next();
      if (run !== r) return;
      if (one.done) worthEl.replaceChildren(...rows);
      else {
        rows.push(...row(one.value));
        later = window.setTimeout(next, 30);
      }
    };
    later = window.setTimeout(next, 300);
  };

  slider.addEventListener('input', () => {
    time = Number(slider.value);
    if (riding) ride(false);
    else show();
  });
  choosePace(pace);
  ride(false);

  const el = h(
    'div',
    { class: 'lab lap' },
    h(
      'div',
      { class: 'lab-param' },
      h('div', { class: 'lab-param-head' }, h('span', null, t('heatTime')), clock),
      h('div', { class: 'lab-range heat-time' }, playBtn, slider),
    ),
    paceChips,
    map,
    nowEl,
    h('p', { class: 'lab-hint' }, t('lapSlow').replace('{n}', String(def.slowed))),
    warningsEl,
    h('p', { class: 'lab-intro' }, lt(def.intro)),
    ...paramControls(def.params, values, () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(calculate, 60);
    }).els,
    h('div', { class: 'info-label', style: 'margin-top:12px' }, t('heatPlots')),
    plotChips,
    canvas,
    h('div', { class: 'info-label', style: 'margin-top:12px' }, t('lapValues')),
    valuesEl,
    h('div', { class: 'info-label', style: 'margin-top:12px' }, t('lapWorth')),
    worthEl,
    h('p', { class: 'lab-hint' }, lt(def.note)),
  );

  return {
    el,
    open: calculate,
    stop() {
      window.clearTimeout(later);
      window.clearTimeout(timer);
      if (riding) ride(false);
    },
    tick(dt) {
      if (!riding || !run) return false;
      // Lap after lap.
      time = (time + Math.min(dt, 0.1) * pace) % run.duration;
      sinceText += dt;
      sincePlot += dt;
      if (sinceText > 0.12) {
        sinceText = 0;
        showTime();
        nowEl.replaceChildren(...run.now(time).flatMap(row));
      }
      // (A fifth of the time at most goes into the pictures.)
      if (sincePlot > Math.max(0.05, 5 * plotTakes)) {
        sincePlot = 0;
        const from = performance.now();
        paint(map, run.map, MAP_H);
        if (run.plots[plotIndex].moving) paint(canvas, run.plots[plotIndex], PLOT_H);
        plotTakes = 0.7 * plotTakes + (0.3 * (performance.now() - from)) / 1000;
      }
      return true;
    },
    time: () => time,
    rpm: () => run?.rpm(time) ?? 0,
  };
}
