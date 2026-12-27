/**
 * The setup tool's panel: ready settings to start from, the verdict in plain words, plots that follow the motion on the
 * model, the main numbers and the settings themselves – one group (e.g. the front) at a time, so it stays short.
 */
import type { LabValue, SetupDef, SetupRun } from '../core/types';
import { lt, tr } from '../i18n';
import { cssColour, rainbow } from '../three/colormap';
import { h } from '../ui/dom';
import { paramControls, translateCtx, warningList } from './panelParts';

export interface SetupPanel {
  el: HTMLElement;
  /** Works the setting out and shows it. */
  open(): void;
  /** The motion on the model is at `time` (s): the plots follow it. */
  tick(dt: number, time: number): void;
}

const PLOT_H = 230;

/** `changed`: a setting was worked out anew, its motion can start. */
export function createSetupPanel(def: SetupDef, changed: () => void): SetupPanel {
  const all = [...def.groups.flatMap((g) => g.params), ...def.params];
  const values = Object.fromEntries(all.map((p) => [p.id, p.default]));
  let group = def.groups[0].id;
  let run: SetupRun | null = null;
  let plotIndex = 0;
  let time = 0;
  let sincePlot = 0;
  let plotTakes = 0;
  let timer = 0;

  const warningsEl = h('ul', { class: 'lab-warnings', 'aria-live': 'polite' });
  const valuesEl = h('dl', { class: 'lab-values' });
  const canvas = h('canvas', { class: 'fem-canvas setup-canvas', role: 'img' }) as HTMLCanvasElement;
  const plotChips = h('div', { class: 'lab-choice', role: 'group' });
  const presetChips = h('div', { class: 'lab-presets', role: 'group' });
  const groupChips = h('div', { class: 'lab-choice setup-groups', role: 'group' });
  const rows = (list: LabValue[]): HTMLElement[] => list.flatMap((v) => [h('dt', null, lt(v.label)), h('dd', null, tr(v.value))]);
  const press = (row: HTMLElement, on: (i: number) => boolean): void => row.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', String(on(i))));

  const drawPlot = (): void => {
    const w = canvas.clientWidth;
    const plot = run?.plots[plotIndex];
    if (!w || !plot) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const [pw, ph] = [Math.round(w * dpr), Math.round(PLOT_H * dpr)];
    if (canvas.width !== pw || canvas.height !== ph) [canvas.width, canvas.height] = [pw, ph];
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    canvas.setAttribute('aria-label', lt(plot.label));
    plot.draw(translateCtx(ctx), w, PLOT_H, (x) => cssColour(rainbow(Math.min(1, Math.max(0, x)))), time);
  };

  const calculate = (): void => {
    run = def.run({ ...values }, group);
    warningsEl.replaceChildren(...warningList(run.warnings));
    valuesEl.replaceChildren(...rows(run.values));
    plotIndex = Math.min(plotIndex, run.plots.length - 1);
    plotChips.replaceChildren(
      ...run.plots.map((p, i) =>
        h('button', { class: 'chip', 'aria-pressed': String(i === plotIndex), onclick: () => ((plotIndex = i), press(plotChips, (k) => k === i), drawPlot()) }, lt(p.label)),
      ),
    );
    press(presetChips, (i) => all.every((p) => values[p.id] === (def.presets[i].values[p.id] ?? p.default)));
    drawPlot();
    changed();
  };
  const soon = (): void => {
    window.clearTimeout(timer);
    timer = window.setTimeout(calculate, 60);
  };

  const controls = def.groups.map((g) => paramControls(g.params, values, soon));
  const shared = paramControls(def.params, values, soon);
  const groupEls = def.groups.map((g, i) => h('div', { hidden: g.id !== group }, ...controls[i].els));
  groupChips.append(
    ...def.groups.map((g, i) =>
      h(
        'button',
        {
          class: 'chip',
          'aria-pressed': String(g.id === group),
          onclick: () => {
            group = g.id;
            press(groupChips, (k) => k === i);
            groupEls.forEach((e, k) => (e.hidden = k !== i));
            calculate();
          },
        },
        lt(g.label),
      ),
    ),
  );
  presetChips.append(
    ...def.presets.map((pr) =>
      h(
        'button',
        {
          class: 'chip',
          'aria-pressed': 'false',
          onclick: () => {
            // (What a preset does not name goes back to its default.)
            for (const p of all) values[p.id] = pr.values[p.id] ?? p.default;
            [...controls, shared].forEach((c) => c.sync());
            calculate();
          },
        },
        lt(pr.label),
      ),
    ),
  );

  const el = h(
    'div',
    { class: 'lab' },
    presetChips,
    groupChips,
    warningsEl,
    canvas,
    plotChips,
    valuesEl,
    ...groupEls,
    ...shared.els,
    h('p', { class: 'lab-intro setup-intro' }, lt(def.intro)),
    h('p', { class: 'lab-hint' }, lt(def.note)),
  );
  return {
    el,
    open: calculate,
    tick(dt, at) {
      time = at;
      sincePlot += dt;
      // (A plot that takes long to draw is drawn less often: it gets a fifth of the time at most.)
      if (!run?.plots[plotIndex]?.moving || sincePlot < Math.max(0.07, 5 * plotTakes)) return;
      sincePlot = 0;
      const from = performance.now();
      drawPlot();
      plotTakes = 0.7 * plotTakes + (0.3 * (performance.now() - from)) / 1000;
    },
  };
}
