/**
 * The heat section's panel: the time (running or set by hand), the numbers at that moment, the colour scale, the
 * parameters, plots that follow the time, and the checks. The colours on the model come from a small map of
 * temperatures, worked out anew for each moment shown.
 */
import type { HeatCase, HeatDef, HeatField, HeatRun, LabValue, Vec3 } from '../core/types';
import { fmt, lt, t, tr } from '../i18n';
import { inSlices } from '../three/slices';
import { cssColour, legendGradient, rainbow } from '../three/colormap';
import { fromHTML, h } from '../ui/dom';
import { icons } from '../ui/icons';
import { checkRow, paramControls, translateCtx, warningList } from './panelParts';

export interface HeatPanel {
  el: HTMLElement;
  /** Works out the case (the first time) and shows it on the model. */
  open(): void;
  stop(): void;
  /** Moves the time on; true while it runs. */
  tick(dt: number): boolean;
  /** The parts shown, once there is a case, and from where to look at them. */
  fields(): HeatField[] | null;
  dir(): Vec3;
}

const PLOT_H = 260;
/** A whole case runs in about this many seconds. */
const SHOW_IN = 14;

/** The colour scale worked out once, 512 steps. */
const SCALE = Uint8Array.from({ length: 512 * 3 }, (_, i) => Math.round(rainbow(Math.floor(i / 3) / 511)[i % 3] * 255));

export function createHeatPanel(def: HeatDef, on: { angles(): Record<string, number>; parts(): void; chosen(): void; map(w: number, h: number, colours: Uint8Array): void }): HeatPanel {
  let shown: HeatCase = def.cases[0];
  /** What was set in each case stays when another one is looked at. */
  const settings = new Map(def.cases.map((c) => [c, Object.fromEntries(c.params.map((p) => [p.id, p.default]))]));
  let run: HeatRun | null = null;
  let painted: HeatField[] | null = null;
  let time = 0;
  let running = false;
  let pace = 1;
  let plotIndex = 0;
  let sinceText = 0;
  let sincePlot = 0;
  let sinceMark = 0;
  let plotTakes = 0;
  let timer = 0;
  let later = 0;
  const ready = new Set(def.cases.filter((c) => !c.prepare));
  const preparing = new Map<HeatCase, Promise<void>>();
  /** The part of the work that is done once, in short pieces: the page stays alive meanwhile. */
  const prepared = (c: HeatCase): Promise<void> => {
    let p = preparing.get(c);
    if (!p) preparing.set(c, (p = inSlices(c.prepare?.() ?? [], () => undefined, undefined, 8).then(() => void ready.add(c))));
    return p;
  };

  const playBtn = h('button', { class: 'icon-btn lab-step', onclick: () => setRunning(!running) });
  const slider = h('input', { type: 'range', min: 0, max: 1, step: 0.01, value: 0, 'aria-label': t('heatTime') }) as HTMLInputElement;
  const clock = h('output', { class: 'lab-out' });
  const paceEl = h('span', { class: 'heat-pace' });
  const nowEl = h('dl', { class: 'lab-values heat-now' });
  const labels = h('div', { class: 'fem-legend-labels' });
  const warningsEl = h('ul', { class: 'lab-warnings', 'aria-live': 'polite' });
  const checksEl = h('ul', { class: 'chk-list' });
  const valuesEl = h('dl', { class: 'lab-values' });
  const canvas = h('canvas', { class: 'fem-canvas', role: 'img' }) as HTMLCanvasElement;
  const plotChips = h('div', { class: 'lab-choice', role: 'group' });
  const colour = (x: number): string => cssColour(rainbow(Math.min(1, Math.max(0, x))));
  const rows = (list: LabValue[]): HTMLElement[] => list.flatMap((v) => [h('dt', null, lt(v.label)), h('dd', null, tr(v.value))]);

  const setRunning = (yes: boolean): void => {
    if (yes && run && time >= run.duration - 1e-6) time = 0;
    running = yes && !!run;
    playBtn.replaceChildren(fromHTML(running ? icons.pause : icons.play));
    playBtn.setAttribute('aria-label', t(running ? 'heatPause' : 'heatPlay'));
    show(true);
  };

  const drawPlot = (): void => {
    if (!run) return;
    const w = canvas.clientWidth;
    if (!w) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const [pw, ph] = [Math.round(w * dpr), Math.round(PLOT_H * dpr)];
    if (canvas.width !== pw || canvas.height !== ph) [canvas.width, canvas.height] = [pw, ph];
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const plot = run.plots[plotIndex];
    if (!plot.moving && !ready.has(shown)) {
      ctx.clearRect(0, 0, w, PLOT_H);
      void prepared(shown).then(drawPlot);
      return;
    }
    canvas.setAttribute('aria-label', lt(plot.label));
    plot.draw(translateCtx(ctx), w, PLOT_H, colour, time);
  };

  let temperatures = new Float32Array(0);
  let colours = new Uint8Array(0);
  /** The moment on the model; with `all` the numbers and the plot too. */
  const show = (all: boolean): void => {
    if (!run) return;
    const { w, h: rowsN } = run.map;
    if (temperatures.length !== w * rowsN) [temperatures, colours] = [new Float32Array(w * rowsN), new Uint8Array(4 * w * rowsN)];
    run.temperatures(time, temperatures);
    const [lo, hi] = run.range;
    for (let i = 0; i < temperatures.length; i++) {
      const c = 3 * Math.round(511 * Math.min(1, Math.max(0, (temperatures[i] - lo) / (hi - lo))));
      colours[4 * i] = SCALE[c];
      colours[4 * i + 1] = SCALE[c + 1];
      colours[4 * i + 2] = SCALE[c + 2];
      colours[4 * i + 3] = 255;
    }
    on.map(w, rowsN, colours);
    if (!all) return;
    mark();
    nowEl.replaceChildren(...rows(run.now(time)));
    drawPlot();
  };
  /** The slider and the clock: every change has the page laid out again, so not in every frame. */
  const mark = (): void => {
    if (!run) return;
    slider.value = String(time);
    clock.textContent = run.duration > 180 ? `${Math.floor(time / 60)}:${String(Math.floor(time % 60)).padStart(2, '0')} min` : `${fmt(time, 1)} s`;
  };

  const choosePlot = (i: number): void => {
    plotIndex = i;
    plotChips.querySelectorAll('button').forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
    // (The chip lights up first: a plot may have to work something out.)
    requestAnimationFrame(() => window.setTimeout(drawPlot));
  };

  const calculate = (): void => {
    const was = run;
    const c = shown;
    run = c.run({ ...settings.get(c)! }, on.angles());
    const r = run;
    time = running && was ? Math.min(time, r.duration) : r.start;
    pace = [1, 2, 5, 10, 20, 50, 100].find((k) => r.duration / k <= SHOW_IN) ?? 100;
    slider.max = String(r.duration);
    paceEl.textContent = pace > 1 ? `×${pace}` : '';
    labels.replaceChildren(...[0, 0.5, 1].map((x) => h('span', null, `${fmt(r.range[0] + x * (r.range[1] - r.range[0]))} °C`)));
    warningsEl.replaceChildren(...warningList(r.warnings));
    valuesEl.replaceChildren(...rows(r.values));
    plotChips.replaceChildren(...r.plots.map((p, i) => h('button', { class: 'chip', 'aria-pressed': String(i === plotIndex), onclick: () => choosePlot(i) }, lt(p.label))));
    if (painted !== r.fields) {
      painted = r.fields;
      on.parts();
    }
    show(true);
    // The checks take longer: after the rest is on the screen.
    window.clearTimeout(later);
    later = window.setTimeout(async () => {
      await prepared(c);
      if (run === r) checksEl.replaceChildren(...r.checks().map(checkRow));
    }, 120);
  };

  const introEl = h('p', { class: 'lab-intro' });
  const noteEl = h('p', { class: 'lab-hint' });
  const paramsEl = h('div', { class: 'heat-params' });
  const caseChips = h('div', { class: 'lab-choice heat-cases', role: 'group' });
  const chooseCase = (c: HeatCase): void => {
    shown = c;
    plotIndex = 0;
    if (running) setRunning(false);
    caseChips.replaceChildren(...def.cases.map((q) => h('button', { class: 'chip', 'aria-pressed': String(q === c), onclick: () => q !== shown && (chooseCase(q), changed()) }, lt(q.label))));
    introEl.textContent = lt(c.intro);
    noteEl.textContent = lt(c.note);
    checksEl.replaceChildren();
    paramsEl.replaceChildren(
      ...paramControls(c.params, settings.get(c)!, () => {
        window.clearTimeout(timer);
        timer = window.setTimeout(calculate, 60);
      }).els,
    );
  };
  /** Another part was chosen: the button lights up first, then the calculation. */
  const changed = (): void => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      calculate();
      on.chosen();
    }, 30);
  };
  slider.addEventListener('input', () => {
    time = Number(slider.value);
    if (running) setRunning(false);
    else show(true);
  });
  setRunning(false);
  chooseCase(shown);

  const el = h(
    'div',
    { class: 'lab' },
    def.cases.length > 1 ? caseChips : null,
    introEl,
    h(
      'div',
      { class: 'lab-param' },
      h('div', { class: 'lab-param-head' }, h('span', null, t('heatTime'), ' ', paceEl), clock),
      h('div', { class: 'lab-range heat-time' }, playBtn, slider),
    ),
    h('div', { class: 'info-label' }, t('heatNow')),
    nowEl,
    h('div', { class: 'fem-legend flow-legend' }, h('p', { class: 'lab-hint' }, t('heatScale')), h('div', { class: 'fem-legend-bar', style: `background:${legendGradient()}` }), labels),
    warningsEl,
    paramsEl,
    h('div', { class: 'info-label', style: 'margin-top:12px' }, t('heatPlots')),
    plotChips,
    canvas,
    h('div', { class: 'info-label', style: 'margin-top:12px' }, t('heatChecks')),
    checksEl,
    h('div', { class: 'info-label', style: 'margin-top:12px' }, t('heatValues')),
    valuesEl,
    noteEl,
  );

  return {
    el,
    open() {
      // (Worked out anew: the parts may stand elsewhere than the last time.)
      const at = run && time;
      painted = null;
      calculate();
      if (at !== null) {
        time = Math.min(at, run!.duration);
        show(true);
      }
    },
    stop() {
      if (running) setRunning(false);
    },
    tick(dt) {
      if (!running || !run) return false;
      time = Math.min(run.duration, time + Math.min(dt, 0.1) * pace);
      sinceText += dt;
      sincePlot += dt;
      sinceMark += dt;
      if (time >= run.duration) {
        setRunning(false);
        return false;
      }
      show(false);
      if (sinceMark > 0.07) {
        sinceMark = 0;
        mark();
      }
      if (sinceText > 0.15) {
        sinceText = 0;
        nowEl.replaceChildren(...rows(run.now(time)));
      }
      // (A plot that takes long to draw is drawn less often: it gets a fifth of the time at most.)
      if (sincePlot > Math.max(0.07, 5 * plotTakes) && run.plots[plotIndex].moving) {
        sincePlot = 0;
        const from = performance.now();
        drawPlot();
        plotTakes = 0.7 * plotTakes + (0.3 * (performance.now() - from)) / 1000;
      }
      return true;
    },
    fields: () => run?.fields ?? null,
    dir: () => shown.dir,
  };
}
