/**
 * TAB 1 — Модел: animated 3D model, speed control, readouts, exploded view, section, part info,
 * plus optional panels defined by the mechanism:
 *   - parameter lab (regenerates the model live),
 *   - forces & strength check (3D force arrows, safety factors).
 */
import type * as THREE from 'three';
import type { AppContext, TabSpec, TabView } from '../app/context';
import { createLoadingScreen, type LoadingScreen } from '../app/loading';
import type { CloserDef, CloseUpDef, CloseUpOverlay, FlowDef, FlowOverlay3D, FlowState, ForceGroup, ForcesDef, LabDef, LabResult, LabValue, LText, MeasureOverlay, Mechanism, MotionView, MountingDef, MountingOverlay, MountingResult, PaintDef, PartDef, StressDef, StressPlot, StressResult, StudyDef, StudyResult } from '../core/types';
import { solveSpeeds } from '../core/kinematics';
import { fmt, lt, t, tr } from '../i18n';
import { Viewer, webglAvailable } from '../three/viewer';
import { MechanismScene, type StressColour } from '../three/mechanismScene';
import { ForceArrows } from '../three/forceArrows';
import { cssColour, legendGradient, rainbow, scaleValue, type StressMode } from '../three/colormap';
import { h, fromHTML } from '../ui/dom';
import { icons } from '../ui/icons';
import { createSheet } from '../ui/sheet';
import { createCallouts } from '../ui/callouts';
import { enterLandscape, exitLandscape, isLandscapeMode, onLandscapeMode } from '../ui/landscape';
import { createHeatPanel } from './heatPanel';
import { createMeasurePanel } from './measurePanel';
import { createSetupPanel } from './setupPanel';
import { checkRow, paramControls, translateCtx, warningList } from './panelParts';
import { SLOWED_DEFAULT, playback } from '../three/playback';

/** Extra slow motion in the close-up so the contact can be followed by eye. */
const CLOSEUP_SLOWDOWN = 10;
/** A motion that moves the camera takes it round to the next view this slowly (s). */
const VIEW_ROUND = 1.6;
/** Colour (sRGB) of the places of a part that its stress analysis leaves out, and how solid they are drawn. */
const NOT_WORKED_OUT: [number, number, number, number] = [0.45, 0.5, 0.58, 0.16];

export const VISUAL_SCALE = 1 / SLOWED_DEFAULT;

export function partInfo(def: PartDef): HTMLElement {
  const dl = h('dl', { class: 'dims' });
  for (const d of def.meta.dims) dl.append(h('dt', null, lt(d.label)), h('dd', null, tr(d.value)));
  return h(
    'div',
    { class: 'part-info' },
    h('p', { class: 'part-func' }, lt(def.meta.func)),
    h('div', { class: 'info-row' }, h('span', { class: 'info-label' }, t('material')), h('span', null, lt(def.meta.material))),
    h('div', { class: 'info-label' }, t('keyDims')),
    dl,
  );
}

/** Parameter lab panel. Calls `onResult` (debounced while sliding) whenever a value changes. */
function createLabPanel(lab: LabDef, onResult: (r: LabResult, changed: boolean) => void): HTMLElement {
  const values: Record<string, number> = {};
  for (const p of lab.params) values[p.id] = p.default;
  const isDefault = (): boolean => lab.params.every((p) => values[p.id] === p.default);
  const warningsEl = h('ul', { class: 'lab-warnings', 'aria-live': 'polite' });
  const valuesEl = h('dl', { class: 'lab-values' });

  let timer = 0;
  const run = (immediate: boolean): void => {
    window.clearTimeout(timer);
    const go = (): void => {
      const r = lab.evaluate({ ...values });
      warningsEl.replaceChildren(...warningList(r.warnings));
      valuesEl.replaceChildren(...r.values.flatMap((v) => [h('dt', null, lt(v.label)), h('dd', null, tr(v.value))]));
      onResult(r, !isDefault());
    };
    if (immediate) go();
    else timer = window.setTimeout(go, 120);
  };
  const controls = paramControls(lab.params, values, run);

  const presets = h(
    'div',
    { class: 'lab-presets' },
    ...lab.presets.map((pr) =>
      h(
        'button',
        {
          class: 'chip',
          onclick: () => {
            Object.assign(values, pr.values);
            controls.sync();
            run(true);
          },
        },
        lt(pr.label),
      ),
    ),
  );
  const reset = (): void => {
    for (const p of lab.params) values[p.id] = p.default;
    controls.sync();
    run(true);
  };
  return h(
    'div',
    { class: 'lab' },
    h('p', { class: 'lab-intro' }, lt(lab.intro)),
    presets,
    ...controls.els,
    h('div', { class: 'info-label' }, t('labChecks')),
    warningsEl,
    h('div', { class: 'info-label' }, t('labValues')),
    valuesEl,
    h('button', { class: 'btn', style: 'margin-top:14px;width:100%', onclick: reset }, fromHTML(icons.reset), t('labReset')),
  );
}

/** Forces & strength panel. `refresh()` re-evaluates with the current definition and input speed. */
function createForcesPanel(
  getDef: () => ForcesDef | undefined,
  getRpm: () => number,
  onArrows: (r: ReturnType<ForcesDef['evaluate']>['arrows']) => void,
  onGroup: (g: ForceGroup | null) => void,
): { el: HTMLElement; refresh(): void; group(): ForceGroup | null } {
  const first = getDef()!;
  // Arrow groups: one at a time, so the forces of different meshes do not crowd each other.
  const groups = first.groups ?? [];
  let group: ForceGroup | null = groups[0] ?? null;
  const groupBtns = groups.map((g) => {
    const b = h('button', { class: 'chip', 'aria-pressed': String(g === group) }, lt(g.label)) as HTMLButtonElement;
    b.addEventListener('click', () => {
      group = g;
      groupBtns.forEach((x, i) => x.setAttribute('aria-pressed', String(groups[i] === g)));
      refresh();
      onGroup(g);
    });
    return b;
  });
  const groupRow = groups.length ? h('div', { class: 'force-groups', role: 'group' }, ...groupBtns) : null;
  const values: Record<string, number> = {};
  for (const p of first.params) values[p.id] = p.default;
  const rpmEl = h('div', { class: 'lab-hint' });
  const warningsEl = h('ul', { class: 'lab-warnings', 'aria-live': 'polite' });
  const checksEl = h('ul', { class: 'chk-list' });
  const valuesEl = h('dl', { class: 'lab-values' });

  let timer = 0;
  const refresh = (): void => {
    const def = getDef();
    if (!def) return;
    const rpm = getRpm();
    rpmEl.textContent = `${t('inputSpeed')}: n₁ = ${fmt(rpm)} ${t('rpm')}`;
    const r = def.evaluate({ ...values }, rpm);
    warningsEl.replaceChildren(...warningList(r.warnings));
    checksEl.replaceChildren(...r.checks.map(checkRow));
    valuesEl.replaceChildren(...r.values.flatMap((v) => [h('dt', null, lt(v.label)), h('dd', null, tr(v.value))]));
    const own = group ? r.arrows.filter((a) => a.group === group!.id) : [];
    onArrows(group && own.length ? own : r.arrows);
  };
  const controls = paramControls(first.params, values, (immediate) => {
    window.clearTimeout(timer);
    if (immediate) refresh();
    else timer = window.setTimeout(refresh, 60);
  });
  const legend = h(
    'div',
    { class: 'force-legend' },
    ...(first.legend
      ? first.legend.map((l) => h('span', null, h('i', { style: 'background:' + l.color }), lt(l.label)))
      : [
          h('span', null, h('i', { style: 'background:#ff5a3c' }), 'Ft'),
          h('span', null, h('i', { style: 'background:#3c9dff' }), 'Fr'),
          h('span', null, h('i', { style: 'background:#2fbf71' }), t('reactions')),
        ]),
  );
  const el = h(
    'div',
    { class: 'lab' },
    h('p', { class: 'lab-intro' }, lt(first.intro)),
    groupRow,
    ...controls.els,
    rpmEl,
    legend,
    warningsEl,
    h('div', { class: 'info-label' }, t('forcesValues')),
    valuesEl,
    h('div', { class: 'info-label', style: 'margin-top:14px' }, t('forcesChecks')),
    checksEl,
  );
  return { el, refresh, group: () => group };
}

/** Close-up panel: live contact count and facts. */
function createCloseUpPanel(
  getDef: () => CloseUpDef | undefined,
  getRpm: () => number,
): { el: HTMLElement; refresh(): void; setContacts(n: number): void } {
  const first = getDef()!;
  const pairs = h('div', { class: 'cu-pairs' }, h('span', { class: 'cu-pairs-n' }, '–'), h('span', null, first.countLabel ? lt(first.countLabel) : t('cuPairs')));
  const factsEl = h('dl', { class: 'lab-values' });
  const el = h(
    'div',
    { class: 'lab' },
    h('p', { class: 'lab-intro' }, lt(first.intro)),
    pairs,
    h(
      'div',
      { class: 'cu-legend' },
      ...(first.legend
        ? first.legend.map((l) => h('span', null, l.dot ? h('i', { class: 'dot' }) : h('i', { style: 'background:' + l.color }), lt(l.label)))
        : [
            h('span', null, h('i', { style: 'background:#ff7a1a' }), t('cuActive')),
            h('span', null, h('i', { class: 'dot' }), t('cuContact')),
            h('span', null, h('i', { style: 'background:#9aa6b2' }), t('cuBase')),
            h('span', null, h('i', { style: 'background:#fff' }), t('cuPitch')),
          ]),
    ),
    h('div', { class: 'info-label', style: 'margin-top:12px' }, t('cuFacts')),
    factsEl,
  );
  let last = -1;
  return {
    el,
    refresh() {
      const def = getDef();
      if (!def) return;
      factsEl.replaceChildren(...def.facts(getRpm()).flatMap((v) => [h('dt', null, lt(v.label)), h('dd', null, tr(v.value))]));
    },
    setContacts(n) {
      if (n === last) return;
      last = n;
      pairs.querySelector('.cu-pairs-n')!.textContent = String(n);
      pairs.classList.toggle('two', n >= 2);
    },
  };
}

/** Stress panel: loads, colour scale, FE mesh plot, element checks. */
function createStressPanel(
  getDef: () => StressDef | undefined,
  getRpm: () => number,
  getAngles: () => Record<string, number>,
  onResult: (r: StressResult, mode: StressMode, maxStress: number) => void,
): { el: HTMLElement; refresh(): void } {
  const first = getDef()!;
  const values: Record<string, number> = {};
  for (const p of first.params) values[p.id] = p.default;
  let mode: StressMode = 'utilisation';
  let plotIndex = 0;
  let last: { r: StressResult; max: number } | null = null;
  let timer = 0;
  let pictures = 0;

  const warningsEl = h('ul', { class: 'lab-warnings', 'aria-live': 'polite' });
  const checksEl = h('ul', { class: 'chk-list' });
  const valuesEl = h('dl', { class: 'lab-values' });
  const legendLabels = h('div', { class: 'fem-legend-labels' });
  const legend = h(
    'div',
    { class: 'fem-legend' },
    h('div', { class: 'fem-legend-bar', style: `background:${legendGradient()}` }, h('span', { class: 'fem-legend-over', title: t('stressOver') })),
    legendLabels,
  );
  const canvas = h('canvas', { class: 'fem-canvas', role: 'img' }) as HTMLCanvasElement;
  const plotChips = h('div', { class: 'lab-choice', role: 'group' });
  const modeChips = h('div', { class: 'lab-choice', role: 'group' });
  const modeDefs: [StressMode, Parameters<typeof t>[0]][] = [
    ['utilisation', 'stressUtil'],
    ['absolute', 'stressAbs'],
  ];
  for (const [id, label] of modeDefs) {
    modeChips.append(
      h('button', { class: 'chip', 'data-mode': id, onclick: () => { mode = id; render(); } }, t(label)),
    );
  }

  const colourFn = (t: number): string => cssColour(rainbow(t));

  const drawPlot = (): void => {
    if (!last || !last.r.plots.length) return;
    const w = canvas.clientWidth;
    if (w === 0) {
      requestAnimationFrame(drawPlot);
      return;
    }
    const hgt = 260;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(hgt * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    last.r.plots[plotIndex].draw(translateCtx(ctx), w, hgt, colourFn);
  };

  const render = (): void => {
    if (!last) return;
    modeChips.querySelectorAll<HTMLButtonElement>('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
    legendLabels.replaceChildren(
      ...(mode === 'utilisation'
        ? [h('span', null, '0'), h('span', null, '50 %'), h('span', null, t('stressAllow100'))]
        : [h('span', null, '0'), h('span', null, `${fmt(last.max / 2)}`), h('span', null, `${fmt(last.max)} MPa`)]),
    );
    // The numbers are there at once; the colours on the model and the plot (thousands of elements) take their time,
    // each in a turn of its own.
    window.clearTimeout(pictures);
    pictures = window.setTimeout(() => {
      if (last) onResult(last.r, mode, last.max);
      pictures = window.setTimeout(() => requestAnimationFrame(drawPlot), 30);
    });
  };

  const refresh = (): void => {
    const def = getDef();
    if (!def) return;
    const r = def.evaluate({ ...values }, getRpm(), getAngles());
    const max = Math.max(1e-9, ...r.checks.map((c) => c.stress));
    last = { r, max };
    // (Another part may have fewer plots.)
    plotIndex = Math.max(0, Math.min(plotIndex, r.plots.length - 1));
    warningsEl.replaceChildren(...warningList(r.warnings));
    checksEl.replaceChildren(...r.checks.map(checkRow));
    valuesEl.replaceChildren(...r.values.flatMap((v) => [h('dt', null, lt(v.label)), h('dd', null, tr(v.value))]));
    plotChips.replaceChildren(
      ...r.plots.map((p, i) =>
        h('button', { class: 'chip', 'aria-pressed': String(i === plotIndex), onclick: () => { plotIndex = i; plotChips.querySelectorAll('button').forEach((b, k) => b.setAttribute('aria-pressed', String(k === i))); drawPlot(); } }, lt(p.label)),
      ),
    );
    render();
  };
  const controls = paramControls(first.params, values, (immediate) => {
    window.clearTimeout(timer);
    // (The choice lights up first; a part shown for the first time may take a moment to work out.)
    if (immediate) requestAnimationFrame(() => (timer = window.setTimeout(refresh)));
    else timer = window.setTimeout(refresh, 80);
  });

  const el = h(
    'div',
    { class: 'lab' },
    h('p', { class: 'lab-intro' }, lt(first.intro)),
    ...controls.els,
    h('div', { class: 'info-label', style: 'margin-top:10px' }, t('stressScale')),
    modeChips,
    legend,
    warningsEl,
    h('div', { class: 'info-label', style: 'margin-top:12px' }, first.plotsTitle ? lt(first.plotsTitle) : t('stressPlot')),
    plotChips,
    canvas,
    h('p', { class: 'lab-hint' }, first.note ? lt(first.note) : t('stressPlotNote')),
    h('div', { class: 'info-label', style: 'margin-top:12px' }, t('stressChecks')),
    checksEl,
    h('div', { class: 'info-label', style: 'margin-top:12px' }, t('stressValues')),
    valuesEl,
  );
  return { el, refresh };
}

/** sRGB triple (0…1) of a CSS hex colour such as '#ff5a3c'. */
function hexRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.replace('#', ''), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/** Panel of an extra study (overload, fatigue): parameters, warnings, plots, checks and numbers. */
function createStudyPanel(
  getDef: () => StudyDef | undefined,
  getRpm: () => number,
  onResult: (r: StudyResult) => void,
): { el: HTMLElement; refresh(): void } {
  const values: Record<string, number> = {};
  let plotIndex = 0;
  let last: StudyResult | null = null;
  let timer = 0;
  /** Parameters and presets of the study shown: rebuilt when another configuration brings other ranges. */
  let shown = '';
  const introEl = h('p', { class: 'lab-intro' });
  const controlsEl = h('div');
  const plotsTitleEl = h('div', { class: 'info-label', style: 'margin-top:12px' });
  const noteEl = h('p', { class: 'lab-hint' });
  const warningsEl = h('ul', { class: 'lab-warnings', 'aria-live': 'polite' });
  const checksEl = h('ul', { class: 'chk-list' });
  const valuesEl = h('dl', { class: 'lab-values' });
  const canvas = h('canvas', { class: 'fem-canvas', role: 'img' }) as HTMLCanvasElement;
  const plotChips = h('div', { class: 'lab-choice', role: 'group' });
  const colourFn = (v: number): string => cssColour(rainbow(v));

  const drawPlot = (): void => {
    if (!last || !last.plots.length) return;
    const w = canvas.clientWidth;
    if (w === 0) {
      requestAnimationFrame(drawPlot);
      return;
    }
    const hgt = 260;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(hgt * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    last.plots[Math.min(plotIndex, last.plots.length - 1)].draw(translateCtx(ctx), w, hgt, colourFn);
  };

  /** Shows the parameters, presets and texts of `def`, back at its defaults. */
  const build = (def: StudyDef): void => {
    for (const k of Object.keys(values)) delete values[k];
    for (const p of def.params) values[p.id] = p.default;
    const controls = paramControls(def.params, values, (immediate) => {
      window.clearTimeout(timer);
      if (immediate) refresh();
      else timer = window.setTimeout(refresh, 60);
    });
    const presets = def.presets?.length
      ? h(
          'div',
          { class: 'lab-presets' },
          ...def.presets.map((pr) =>
            h('button', { class: 'chip', onclick: () => { Object.assign(values, pr.values); controls.sync(); refresh(); } }, lt(pr.label)),
          ),
        )
      : null;
    introEl.textContent = lt(def.intro);
    controlsEl.replaceChildren(...[presets, ...controls.els].filter((x): x is HTMLElement => !!x));
    plotsTitleEl.textContent = def.plotsTitle ? lt(def.plotsTitle) : t('studyPlots');
    noteEl.textContent = def.note ? lt(def.note) : '';
    noteEl.hidden = !def.note;
  };
  const signature = (def: StudyDef): string =>
    JSON.stringify([def.params.map((p) => [p.id, p.min, p.max, p.step, p.default, p.options]), def.presets?.map((pr) => pr.values)]);

  const refresh = (): void => {
    const def = getDef();
    if (!def) return;
    const sig = signature(def);
    if (sig !== shown) {
      shown = sig;
      build(def);
    }
    const r = def.evaluate({ ...values }, getRpm());
    last = r;
    warningsEl.replaceChildren(...warningList(r.warnings));
    checksEl.replaceChildren(...r.checks.map(checkRow));
    checksHead.hidden = !r.checks.length;
    valuesEl.replaceChildren(...r.values.flatMap((v) => [h('dt', null, lt(v.label)), h('dd', null, tr(v.value))]));
    plotChips.hidden = r.plots.length < 2;
    plotChips.replaceChildren(
      ...r.plots.map((p, i) =>
        h('button', { class: 'chip', 'aria-pressed': String(i === plotIndex), onclick: () => { plotIndex = i; plotChips.querySelectorAll('button').forEach((b, k) => b.setAttribute('aria-pressed', String(k === i))); drawPlot(); } }, lt(p.label)),
      ),
    );
    drawPlot();
    onResult(r);
  };
  const checksHead = h('div', { class: 'info-label', style: 'margin-top:12px' }, t('studyChecks'));
  const el = h(
    'div',
    { class: 'lab' },
    introEl,
    controlsEl,
    warningsEl,
    plotsTitleEl,
    plotChips,
    canvas,
    noteEl,
    checksHead,
    checksEl,
    h('div', { class: 'info-label', style: 'margin-top:12px' }, t('studyValues')),
    valuesEl,
  );
  const first = getDef();
  if (first) {
    shown = signature(first);
    build(first);
  }
  return { el, refresh };
}

/** Flow panel (CFD): the speed, what is shown, the colour scales, numbers and plots. */
function createFlowPanel(def: FlowDef, onChange: (s: FlowState, moved: boolean) => void): { el: HTMLElement; open(): Promise<boolean>; state: FlowState } {
  const values: Record<string, number> = { [def.speed.id]: def.speed.default };
  const state: FlowState = { speed: def.speed.default, view: def.views[0].id, fixed: true, lines: def.lines(def.views[0].id) };
  let plotIndex = 0;
  let ready = false;
  const chips = (list: [string, string][], pick: (id: string) => void): HTMLElement =>
    h('div', { class: 'lab-choice', role: 'group' }, ...list.map(([id, label]) => h('button', { class: 'chip', 'data-id': id, onclick: () => pick(id) }, label)));
  const press = (group: HTMLElement, id: string): void => group.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === id)));

  const status = h('p', { class: 'lab-hint', 'aria-live': 'polite' }, t('flowLoading'));
  const hintEl = h('p', { class: 'lab-hint' });
  const slowEl = h('p', { class: 'lab-hint' }, t('flowSlow').replace('{n}', String(def.slowed)));
  const legendsEl = h('div');
  const warningsEl = h('ul', { class: 'lab-warnings', 'aria-live': 'polite' });
  const valuesEl = h('dl', { class: 'lab-values' });
  const noteEl = h('p', { class: 'lab-hint' });
  /** The two main numbers, right under the speed. */
  const mainEl = h('dl', { class: 'lab-values' });
  const canvas = h('canvas', { class: 'fem-canvas', role: 'img' }) as HTMLCanvasElement;
  const viewChips = chips(def.views.map((v) => [v.id, lt(v.label)]), (id) => {
    state.view = id;
    state.lines = def.lines(id);
    refresh(true);
  });
  const linesChip = h('button', { class: 'chip', onclick: () => ((state.lines = !state.lines), refresh()) }, t('flowLines'));
  viewChips.append(linesChip);
  const scaleChips = chips([['fixed', t('flowFixed')], ['follow', t('flowFollow')]], (id) => {
    state.fixed = id === 'fixed';
    refresh();
  });
  const plotChips = h('div', { class: 'lab-choice', role: 'group' });
  let plots: StressPlot[] = [];
  const drawPlot = (): void => {
    const w = canvas.clientWidth;
    if (!plots.length || !canvas.isConnected) return;
    if (w === 0) return void requestAnimationFrame(drawPlot);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(260 * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    plots[plotIndex].draw(ctx, w, 260, (v) => cssColour(rainbow(v)));
  };
  const refresh = (moved = false): void => {
    press(viewChips, state.view);
    linesChip.setAttribute('aria-pressed', String(state.lines));
    press(scaleChips, state.fixed ? 'fixed' : 'follow');
    slowEl.hidden = !state.lines;
    const view = def.views.find((v) => v.id === state.view)!;
    hintEl.textContent = view.hint ? lt(view.hint) : '';
    if (!ready) return;
    const r = def.evaluate(state);
    legendsEl.replaceChildren(
      ...r.legends.map((l) =>
        h(
          'div',
          { class: 'fem-legend flow-legend' },
          h('div', { class: 'lab-hint' }, lt(l.title)),
          h('div', { class: 'fem-legend-bar', style: `background:${legendGradient()}` }),
          h('div', { class: 'fem-legend-labels' }, ...l.labels.map((s) => h('span', null, s))),
        ),
      ),
    );
    warningsEl.replaceChildren(...warningList(r.warnings));
    // (These texts come in the current language already.)
    const rows = (list: LabValue[]): HTMLElement[] => list.flatMap((v) => [h('dt', null, lt(v.label)), h('dd', null, v.value)]);
    mainEl.replaceChildren(...rows(r.values.slice(0, 2)));
    valuesEl.replaceChildren(...rows(r.values.slice(2)));
    plots = r.plots;
    plotChips.replaceChildren(
      ...plots.map((p, i) =>
        h('button', { class: 'chip', 'data-id': String(i), 'aria-pressed': String(i === plotIndex), onclick: () => ((plotIndex = i), press(plotChips, String(i)), drawPlot()) }, lt(p.label)),
      ),
    );
    drawPlot();
    onChange(state, moved);
  };
  const controls = paramControls([def.speed], values, () => {
    state.speed = values[def.speed.id];
    refresh();
  });
  const results = h(
    'div',
    { hidden: true },
    legendsEl,
    h('div', { class: 'info-label', style: 'margin-top:10px' }, t('flowScale')),
    scaleChips,
    warningsEl,
    h('div', { class: 'info-label', style: 'margin-top:12px' }, t('flowValues')),
    valuesEl,
    h('div', { class: 'info-label', style: 'margin-top:12px' }, t('flowPlots')),
    plotChips,
    canvas,
    noteEl,
  );
  const el = h('div', { class: 'lab' }, ...controls.els, mainEl, viewChips, hintEl, slowEl, status, results, h('p', { class: 'lab-intro' }, lt(def.intro)));
  return {
    el,
    state,
    async open() {
      refresh();
      if (!ready) {
        status.hidden = false;
        status.textContent = t('flowLoading');
        try {
          await def.load();
        } catch (e) {
          console.warn(e);
          status.textContent = t('flowError');
          return false;
        }
        ready = true;
        results.hidden = false;
        noteEl.textContent = lt(def.note());
      }
      status.hidden = true;
      refresh(true);
      return true;
    },
  };
}

type PaintFinish = 'gloss' | 'metallic' | 'matte';
/** How each finish sets the paint (gloss: the model's own clear-coated paint). */
const FINISH: Record<Exclude<PaintFinish, 'gloss'>, { metalness: number; roughness: number; clearcoat: number; clearcoatRoughness: number }> = {
  metallic: { metalness: 0.78, roughness: 0.26, clearcoat: 1, clearcoatRoughness: 0.04 },
  matte: { metalness: 0.05, roughness: 0.64, clearcoat: 0.12, clearcoatRoughness: 0.7 },
};

/**
 * Colour panel: the paint now on the bike, preset colours as paint swatches, the finish (gloss, metallic,
 * matte) and a free colour by picker or hex code. It repaints every material the mechanism names in
 * `paint`; the choice is remembered and applied to every scene built afterwards.
 */
function createColorPanel(paint: PaintDef, mechId: string, getScene: () => MechanismScene | null, onChange: () => void): { el: HTMLElement; apply: (scene: MechanismScene) => void } {
  const key = `paint:${mechId}`;
  const read = (k: string): string | null => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  };
  const write = (k: string, v: string): void => {
    try {
      localStorage.setItem(k, v);
    } catch {
      /* private mode: the choice lasts until the page is left */
    }
  };
  const factory = paint.colors[0].hex;
  let colour = read(key) ?? factory;
  let finish = (read(`${key}:finish`) as PaintFinish | null) ?? 'gloss';
  const names = new Set(paint.materials);

  const apply = (scene: MechanismScene): void => {
    for (const p of scene.parts.values()) {
      for (const m of p.meshes) {
        const mat = m.material as THREE.MeshPhysicalMaterial;
        if (!names.has(mat.name) || !mat.color) continue;
        mat.color.set(colour);
        const base = (mat.userData.paintBase ??= { metalness: mat.metalness, roughness: mat.roughness, clearcoat: mat.clearcoat, clearcoatRoughness: mat.clearcoatRoughness });
        Object.assign(mat, finish === 'gloss' ? base : FINISH[finish]);
      }
    }
  };

  const nameOf = (hex: string): string => {
    const c = paint.colors.find((p) => p.hex.toLowerCase() === hex.toLowerCase());
    return c ? lt(c.name) : t('customColor');
  };

  // Header: the paint on the bike now.
  const curSwatch = h('span', { class: 'paint-swatch paint-current' });
  const curName = h('span', { class: 'paint-name' });
  const curCode = h('span', { class: 'paint-code' });
  const head = h('div', { class: 'paint-head' }, curSwatch, h('div', { class: 'paint-head-text' }, curName, curCode));

  // Preset swatches.
  const tiles = paint.colors.map((c) =>
    h(
      'button',
      { class: 'paint-tile', type: 'button', 'aria-label': lt(c.name), onclick: () => choose(c.hex) },
      h('span', { class: 'paint-swatch', style: `--paint: ${c.hex}` }),
      h('span', { class: 'paint-tile-name' }, lt(c.name)),
    ),
  );
  const grid = h('div', { class: 'paint-grid', role: 'group', 'aria-label': t('colorPresets') }, ...tiles);

  // Finish.
  const finishes: PaintFinish[] = ['gloss', 'metallic', 'matte'];
  const finishLabel: Record<PaintFinish, string> = { gloss: t('finishGloss'), metallic: t('finishMetallic'), matte: t('finishMatte') };
  const finishBtns = finishes.map((f) => h('button', { class: 'paint-seg-btn', type: 'button', onclick: () => setFinish(f) }, finishLabel[f]));
  const seg = h('div', { class: 'paint-seg', role: 'group', 'aria-label': t('colorFinish') }, ...finishBtns);

  // Custom colour: picker behind a swatch, and the hex code.
  const picker = h('input', { type: 'color', class: 'paint-picker', 'aria-label': t('customColor') }) as HTMLInputElement;
  const pickSwatch = h('label', { class: 'paint-swatch paint-pick' }, picker);
  const hex = h('input', { type: 'text', class: 'paint-hex', maxlength: 7, spellcheck: 'false', autocomplete: 'off', 'aria-label': 'HEX' }) as HTMLInputElement;
  picker.addEventListener('input', () => choose(picker.value));
  hex.addEventListener('change', () => {
    const v = hex.value.trim().replace(/^#?/, '#');
    if (/^#[0-9a-f]{6}$/i.test(v)) choose(v.toLowerCase());
    else hex.value = colour.toUpperCase();
  });
  const reset = h('button', { class: 'paint-reset', type: 'button', onclick: () => (setFinish('gloss'), choose(factory)) }, t('colorReset'));
  const custom = h('div', { class: 'paint-custom' }, pickSwatch, hex, reset);

  const el = h(
    'div',
    { class: 'paint' },
    head,
    h('div', { class: 'paint-section' }, h('div', { class: 'info-label' }, t('colorPresets')), grid),
    h('div', { class: 'paint-section' }, h('div', { class: 'info-label' }, t('colorFinish')), seg),
    h('div', { class: 'paint-section' }, h('div', { class: 'info-label' }, t('customColor')), custom),
  );

  const show = (): void => {
    el.dataset.finish = finish;
    curSwatch.style.setProperty('--paint', colour);
    pickSwatch.style.setProperty('--paint', colour);
    curName.textContent = nameOf(colour);
    curCode.textContent = `${colour.toUpperCase()} · ${finishLabel[finish]}`;
    paint.colors.forEach((c, i) => tiles[i].setAttribute('aria-pressed', String(c.hex.toLowerCase() === colour.toLowerCase())));
    finishes.forEach((f, i) => finishBtns[i].setAttribute('aria-pressed', String(f === finish)));
    picker.value = colour;
    hex.value = colour.toUpperCase();
  };
  const update = (): void => {
    show();
    const scene = getScene();
    if (scene) apply(scene);
    onChange();
  };
  const choose = (c: string): void => {
    colour = c;
    write(key, c);
    update();
  };
  const setFinish = (f: PaintFinish): void => {
    finish = f;
    write(`${key}:finish`, f);
    update();
  };
  show();
  return { el, apply };
}

/** Mounting-error panel: presets, sliders, contact pattern plot, warnings and values. */
function createMountPanel(
  getDef: () => MountingDef | undefined,
  getRpm: () => number,
  onResult: (r: MountingResult) => void,
): { el: HTMLElement; refresh(): void } {
  const first = getDef()!;
  const values: Record<string, number> = {};
  for (const p of first.params) values[p.id] = p.default;
  const warningsEl = h('ul', { class: 'lab-warnings', 'aria-live': 'polite' });
  const valuesEl = h('dl', { class: 'lab-values' });
  const canvas = h('canvas', { class: 'fem-canvas mount-canvas', role: 'img', 'aria-label': t('mountPattern') }) as HTMLCanvasElement;
  let last: MountingResult | null = null;
  let timer = 0;

  const draw = (): void => {
    if (!last) return;
    const w = canvas.clientWidth;
    if (w === 0) {
      requestAnimationFrame(draw);
      return;
    }
    const hgt = 230;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(hgt * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    last.plot.draw(translateCtx(ctx), w, hgt, (v) => cssColour(rainbow(v)));
  };

  const refresh = (): void => {
    const def = getDef();
    if (!def) return;
    const r = def.evaluate({ ...values }, getRpm());
    last = r;
    warningsEl.replaceChildren(...warningList(r.warnings));
    valuesEl.replaceChildren(...r.values.flatMap((v) => [h('dt', null, lt(v.label)), h('dd', null, tr(v.value))]));
    draw();
    onResult(r);
  };
  const controls = paramControls(first.params, values, (immediate) => {
    window.clearTimeout(timer);
    if (immediate) refresh();
    else timer = window.setTimeout(refresh, 40);
  });
  const presets = h(
    'div',
    { class: 'lab-presets' },
    ...first.presets.map((pr) =>
      h(
        'button',
        {
          class: 'chip',
          onclick: () => {
            Object.assign(values, pr.values);
            controls.sync();
            refresh();
          },
        },
        lt(pr.label),
      ),
    ),
  );
  const legend = first.patternLegend
    ? h('div', { class: 'mount-legend' }, h('div', { class: 'cu-legend' }, ...first.patternLegend.map((l) => h('span', null, h('i', { style: 'background:' + l.color }), lt(l.label)))))
    : h(
        'div',
        { class: 'mount-legend' },
        h('div', { class: 'fem-legend-bar', style: 'background:' + legendGradient() }),
        h('div', { class: 'fem-legend-labels' }, h('span', null, '0'), h('span', null, t('mountMean')), h('span', null, '2× ' + t('mountMean'))),
        h(
          'div',
          { class: 'cu-legend' },
          h('span', null, h('i', { style: 'background:#ff2d55' }), t('mountInterference')),
          h('span', null, h('i', { style: 'background:#38c6ff' }), t('mountBacklash')),
          h('span', null, h('i', { style: 'background:#d9e0e8;opacity:.5' }), t('mountNoContact')),
        ),
      );
  const el = h(
    'div',
    { class: 'lab' },
    h('p', { class: 'lab-intro' }, lt(first.intro)),
    presets,
    ...controls.els,
    warningsEl,
    h('div', { class: 'info-label', style: 'margin-top:12px' }, first.patternTitle ? lt(first.patternTitle) : t('mountPattern')),
    canvas,
    legend,
    h('p', { class: 'lab-hint' }, first.patternNote ? lt(first.patternNote) : t('mountPatternNote')),
    h('div', { class: 'info-label', style: 'margin-top:12px' }, t('labValues')),
    valuesEl,
  );
  return { el, refresh };
}

type Panel = 'none' | 'part' | 'lab' | 'forces' | 'closeup' | 'stress' | 'mount' | 'measure' | 'flow' | 'heat' | 'setup' | 'overload' | 'fatigue' | 'color';

/** The extra studies: one panel kind, two buttons. */
type StudyPanel = 'overload' | 'fatigue';
const isStudy = (p: Panel): p is StudyPanel => p === 'overload' || p === 'fatigue';

/** Panels that show a static state: the animation is paused while they are open. */
const isStaticPanel = (p: Panel): boolean => p === 'stress' || p === 'measure' || p === 'flow' || p === 'heat';
/** Panels that zoom in on the working zone. */
const isZoomed = (p: Panel): boolean => p === 'closeup' || p === 'mount' || p === 'measure' || isStudy(p);

/** The way from a machine to the detailed model of one of its assemblies, or back (Mechanism.closer). */
interface Passage {
  label: LText;
  icon: string;
  go(): void;
}
/** `release` frees the 3D scene and nothing else: the next activate() builds it again as it was left. */
type ModelView = TabView & { release(): void };

/** The Model tab. A mechanism with detailed models of its assemblies has a view for each; one is alive at a time. */
function createModelTab(base: Mechanism, ctx: AppContext): TabView {
  if (!base.closer?.length) return createModelView(base, ctx);
  const el = h('section', null);
  const loaded = new Set<CloserDef>(); // the assemblies whose models are here
  let active = false;
  let screen: LoadingScreen | null = null;
  const details = new Map<CloserDef, ModelView>();
  const whole = createModelView(base, ctx, base.closer.map((c) => ({ label: c.label, icon: c.icon, go: () => open(c) })));
  whole.el.classList.add('tab-panel');
  el.append(whole.el);
  let shown = whole;

  function show(view: ModelView): void {
    screen?.el.remove();
    screen = null;
    shown = view;
    for (const v of [whole, ...details.values()]) v.el.hidden = v !== view;
    if (active) view.activate();
  }
  function open(closer: CloserDef): void {
    if (screen) return;
    const part = closer.mechanism;
    whole.release();
    whole.el.hidden = true;
    let view = details.get(closer);
    if (!view) {
      view = createModelView(part, ctx, [{ label: closer.back, icon: closer.backIcon, go: back }], closer.startRpm);
      view.el.classList.add('tab-panel');
      view.el.hidden = true;
      el.append(view.el);
      details.set(closer, view);
    }
    const detail = view;
    if (loaded.has(closer) || !part.preload) return show(detail);
    const s = createLoadingScreen(part);
    screen = s;
    s.el.classList.add('tab-panel');
    el.append(s.el);
    part.preload((done, total) => s.progress(done, total)).then(
      () => {
        loaded.add(closer);
        s.finish(() => {
          if (screen === s) show(detail);
        });
      },
      () => {
        if (screen === s) show(whole);
      },
    );
  }
  function back(): void {
    shown.release();
    show(whole);
  }
  return {
    el,
    activate() {
      active = true;
      if (!screen) shown.activate();
    },
    deactivate() {
      active = false;
      if (!screen) shown.deactivate();
    },
    dispose() {
      screen = null;
      whole.dispose();
      for (const v of details.values()) v.dispose();
    },
  };
}

function createModelView(base: Mechanism, ctx: AppContext, passages: Passage[] = [], startRpm?: number): ModelView {
  const viewport = h('div', { class: 'viewport' });
  const el = h('section', { class: 'model-tab' }, viewport);
  const sheet = createSheet(el);

  // State survives deactivate/activate (the WebGL resources do not).
  let mech = base; // the lab may replace it with a regenerated variant
  // Slider step: 50 min⁻¹ for the fast machines, a finer round step for the slow ones (a bolt turns at a few dozen
  // min⁻¹), so that the slider always has enough positions. The start speed sits on a step, where the thumb can be.
  const rpmStep = base.maxInputRpm >= 1000 ? 50 : ([1, 2, 5, 10, 20].filter((s) => s <= base.maxInputRpm / 40).pop() ?? 1);
  let rpm = startRpm ?? Math.round(base.maxInputRpm / 3 / rpmStep) * rpmStep;
  let playing = true;
  let exploded = false;
  /** Cinematic: the studio look (reflections, soft shadows, glow) as a showcase; otherwise the light view. */
  let cinematic = false;
  let section = false;
  let labels = false;
  let selected: string | null = null;
  let inputAngle = 0;
  let panel: Panel = 'none';
  let lastArrows: ReturnType<ForcesDef['evaluate']>['arrows'] = [];

  let viewer: Viewer | null = null;
  let scene: MechanismScene | null = null;
  let arrows: ForceArrows | null = null;
  let radius = 100;
  const cleanups: (() => void)[] = [];

  // ----- Controls -----
  // The views: one segmented bar; the chosen view stays marked until the model is turned by hand.
  const viewBtns = h('div', { class: 'chip-row view-seg', role: 'toolbar' });
  const viewDefs: [keyof Mechanism['camera']['views'], Parameters<typeof t>[0]][] = [
    ['iso', 'viewIso'],
    ['front', 'viewFront'],
    ['top', 'viewTop'],
    ['side', 'viewSide'],
  ];
  /** The parts the stress panel shows. */
  let stressShown = '';
  /** What the camera frames: the model, or all its spread-out parts while exploded. */
  const framing = (): { target: [number, number, number]; radius: number } => {
    if (exploded && scene) {
      const sp = scene.explodedSphere();
      return { target: [sp.center.x, sp.center.y, sp.center.z], radius: sp.radius * 1.05 };
    }
    return { target: mech.camera.target, radius };
  };
  const markView = (key: string | null): void =>
    viewBtns.querySelectorAll<HTMLElement>('.chip').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === key)));
  for (const [key, label] of viewDefs) {
    viewBtns.append(
      h(
        'button',
        {
          class: 'chip',
          'data-view': key,
          'aria-pressed': String(key === 'iso'),
          onclick: () => {
            const f = framing();
            viewer?.viewFrom(mech.camera.views[key], f.target, f.radius);
            markView(key);
          },
        },
        t(label),
      ),
    );
  }

  const toolBtn = (icon: string, label: string, badge = false): HTMLButtonElement =>
    h('button', { class: 'tool-btn', 'aria-pressed': 'false' }, fromHTML(icon), h('span', null, label), badge ? h('span', { class: 'tool-badge', hidden: true }) : null);
  const explodeBtn = toolBtn(icons.explode, t('explode'));
  const sectionBtn = toolBtn(icons.section, t('section'));
  const labelsBtn = toolBtn(icons.tag, t('labels'));
  const labBtn = base.lab ? toolBtn(icons.sliders, t('lab'), true) : null;
  const forcesBtn = base.forces ? toolBtn(icons.forces, t('forces')) : null;
  const closeUpBtn = base.closeUp ? toolBtn(icons.mesh, base.closeUp.button ? lt(base.closeUp.button) : t('closeUp')) : null;
  const stressBtn = base.stress ? toolBtn(icons.stress, t('stress')) : null;
  const flowBtn = base.flow ? toolBtn(icons.flow, t('flow')) : null;
  const heatBtn = base.heat ? toolBtn(icons.heat, t('heat')) : null;
  const setupBtn = base.setup ? toolBtn(icons.spring, lt(base.setup.title)) : null;
  const mountBtn = base.mounting ? toolBtn(icons.mount, base.mounting.button ? lt(base.mounting.button) : t('mount')) : null;
  const measureBtn = base.measure ? toolBtn(icons.caliper, t('measure')) : null;
  const overloadBtn = base.overload ? toolBtn(icons.overload, t('overload')) : null;
  const fatigueBtn = base.fatigue ? toolBtn(icons.fatigue, t('fatigue')) : null;
  const colorBtn = base.paint ? toolBtn(icons.palette, t('color')) : null;
  // Part toggles (e.g. the fairings): shown → see-through → off → shown.
  type ToggleState = 'shown' | 'ghost' | 'hidden';
  const toggleStates = new Map<string, ToggleState>();
  const toggleBtns = (base.toggles ?? []).map((tg) => {
    const b = toolBtn(icons.layers, lt(tg.label));
    const caption = b.querySelector('span')!;
    toggleStates.set(tg.id, 'shown');
    b.addEventListener('click', () => {
      const next: ToggleState = { shown: 'ghost', ghost: 'hidden', hidden: 'shown' }[toggleStates.get(tg.id) ?? 'shown'] as ToggleState;
      toggleStates.set(tg.id, next);
      b.setAttribute('aria-pressed', String(next !== 'shown'));
      caption.textContent = next === 'shown' ? lt(tg.label) : `${lt(tg.label)}: ${t(next === 'ghost' ? 'toggleGhost' : 'toggleOff')}`;
      scene?.setPartsState(tg.parts, next);
      anchorsAt = 0;
      viewer?.requestRender();
    });
    return b;
  });
  // Motions (e.g. the suspension over a bump): one plays at a time, looping, until its button is pressed again.
  let motionId: string | null = null;
  /** The view a motion last sent the camera to; 'hand': the reader has turned the model, so it leaves the camera alone. */
  let motionView: MotionView | 'hand' | null = null;
  const motionBtns = (base.motions ?? []).map((mo) => {
    const b = toolBtn((icons as Record<string, string>)[mo.icon ?? 'bump'] ?? icons.bump, lt(mo.label));
    b.dataset.motion = mo.id;
    b.addEventListener('click', () => {
      if (panel === 'setup') sheet.close(); // (it plays a motion of its own)
      motionId = motionId === mo.id ? null : mo.id;
      applyMotion();
    });
    return b;
  });
  const applyMotion = (): void => {
    const def = (mech.motions ?? []).find((mo) => mo.id === motionId) ?? null;
    for (const b of motionBtns) b.setAttribute('aria-pressed', String(b.dataset.motion === motionId));
    scene?.playMotion(panel === 'setup' ? (mech.setup?.motion ?? null) : def);
    hint.textContent = def?.caption ? lt(def.caption) : t('tapHint');
    hint.classList.toggle('wrap', !!def);
    if (def?.view && viewer) {
      updateInsets();
      viewer.viewFrom(def.view.dir, def.view.target, def.view.radius, true);
      markView(null);
    }
    // A motion that led the camera leaves it close up: back to the whole model from the same side.
    if (!def && motionView && motionView !== 'hand') updateInsets(true);
    motionView = null;
    updateReadouts(); // (a motion may have changed them; at rest they are the slider's again)
    viewer?.requestRender();
  };
  const applyToggles = (): void => {
    for (const tg of mech.toggles ?? []) {
      const st = toggleStates.get(tg.id) ?? 'shown';
      if (st !== 'shown') scene?.setPartsState(tg.parts, st);
    }
  };
  // Two groups: what you see (parts, exploded, labels, section) and the analyses.
  const analysis = [labBtn, setupBtn, forcesBtn, closeUpBtn, stressBtn, flowBtn, heatBtn, mountBtn, measureBtn, overloadBtn, fatigueBtn, colorBtn].filter((b): b is HTMLButtonElement => !!b);
  const toolList = h(
    'div',
    { class: 'tool-rail' },
    h('div', { class: 'rail-head' }, t('railView')),
    ...toggleBtns,
    explodeBtn,
    labelsBtn,
    sectionBtn,
    ...motionBtns,
    analysis.length ? h('div', { class: 'rail-head' }, t('railAnalysis')) : null,
    ...analysis,
  );
  // On a phone the tools fold under one button, so they do not cover the model.
  const toolIcon = h('span', { class: 'tool-toggle-icon', html: icons.tools });
  const toolBadge = h('span', { class: 'tool-badge', hidden: true });
  const toolToggle = h('button', { class: 'tool-btn tool-toggle', 'aria-expanded': 'false' }, toolIcon, h('span', null, t('tools')), toolBadge);
  // Phones: full screen, turned sideways, without the app's bars (more room for the model).
  const fsIcon = h('span', { class: 'tool-toggle-icon', html: icons.expand });
  const fsLabel = h('span', null, t('fullscreen'));
  const fsBtn = h('button', { class: 'tool-btn fs-btn' }, fsIcon, fsLabel);
  fsBtn.addEventListener('click', () => void (isLandscapeMode() ? exitLandscape() : enterLandscape()));
  // Cinematic: the model in the studio, turning slowly, with only "Explode" and "Exit" on screen.
  const cineBtn = h('button', { class: 'tool-btn cine-btn', 'aria-pressed': 'false' }, h('span', { class: 'tool-toggle-icon', html: icons.film }), h('span', null, t('cinematic')));
  // Other views of the machine: one of its assemblies alone, or the whole machine again.
  const passBtns = passages.map((p) => h('button', { class: 'tool-btn cine-btn', onclick: p.go }, h('span', { class: 'tool-toggle-icon', html: p.icon }), h('span', null, lt(p.label))));
  const cineExplode = h('button', { class: 'cine-chip', 'aria-pressed': 'false' }, fromHTML(icons.explode), h('span', null, t('explode')));
  const cineExit = h('button', { class: 'cine-chip' }, fromHTML(icons.close), h('span', null, t('cineExit')));
  const cineBar = h('div', { class: 'cine-bar' }, cineExplode, cineExit);
  const cineBusy = h('div', { class: 'cine-busy', hidden: true }, h('span', { class: 'cine-busy-dot' }), h('span', null, t('cinematic')));
  const toolCol = h('div', { class: 'tool-col' }, toolToggle, fsBtn, cineBtn, ...passBtns, toolList);
  const setToolMenu = (on: boolean): void => {
    toolCol.classList.toggle('menu-open', on);
    toolToggle.setAttribute('aria-expanded', String(on));
    toolIcon.innerHTML = on ? icons.close : icons.tools;
  };
  toolToggle.addEventListener('click', () => setToolMenu(!toolCol.classList.contains('menu-open')));
  toolList.addEventListener('click', (e) => {
    if ((e.target as Element).closest('.tool-btn')) setToolMenu(false);
  });
  // A touch anywhere else puts the list away.
  el.addEventListener('pointerdown', (e) => {
    if (toolCol.classList.contains('menu-open') && !toolCol.contains(e.target as Node)) setToolMenu(false);
  });
  // The toggle shows a dot while any tool is switched on.
  new MutationObserver(() => {
    toolBadge.hidden = !toolList.querySelector('.tool-btn[aria-pressed="true"]');
  }).observe(toolList, { subtree: true, attributes: true, attributeFilter: ['aria-pressed'] });
  let measureOverlay: MeasureOverlay | null = null;
  let playingBeforeStress = true;
  /** Static views; the forces view too when the model's forces stand on its home pose (e.g. a key on a turning shaft). */
  const isStatic = (p: Panel): boolean => isStaticPanel(p) || (p === 'forces' && !!base.forces?.still);
  let overlay: CloseUpOverlay | null = null;
  let mountOverlay: MountingOverlay | null = null;
  let flowOverlay: FlowOverlay3D | null = null;
  let mountResult: MountingResult | null = null;

  const playBtn = h('button', { class: 'play-btn', 'aria-label': t('pause') });
  const slider = h('input', {
    type: 'range',
    min: '0',
    max: String(base.maxInputRpm),
    step: String(rpmStep),
    value: String(rpm),
    'aria-label': base.inputDisplay ? lt(base.inputDisplay.label) : t('inputSpeed'),
  }) as HTMLInputElement;
  const rpmLabel = h('output', { class: 'rpm-value' });
  // Slowed down (to follow the parts) or at the real speed: a click on the note under the slider.
  const speedNote = h('button', { class: 'speed-note speed-mode', type: 'button' });
  const showSpeedMode = (): void => {
    const real = playback.slowed === 1;
    speedNote.textContent = real ? t('visualReal') : t('visualSlowed');
    speedNote.title = real ? t('visualToSlow') : t('visualToReal');
    speedNote.setAttribute('aria-pressed', String(real));
  };
  speedNote.addEventListener('click', () => {
    playback.slowed = playback.slowed === 1 ? SLOWED_DEFAULT : 1;
    showSpeedMode();
    viewer?.requestRender();
  });
  showSpeedMode();
  const readouts = h('div', { class: 'readouts' });
  let readoutEls: { r: Mechanism['readouts'][number]; v: HTMLElement; icon: HTMLElement }[] = [];
  const buildReadouts = (): void => {
    readouts.replaceChildren();
    readoutEls = mech.readouts.map((r) => {
      const v = h('span', { class: 'ro-value' });
      const icon = h('span', { class: 'ro-icon' });
      readouts.append(h('div', { class: 'readout' }, h('span', { class: 'ro-label' }, lt(r.label)), h('span', { class: 'ro-main' }, v, icon)));
      return { r, v, icon };
    });
  };
  buildReadouts();

  const controlPanel = h(
    'div',
    { class: 'control-panel' },
    h(
      'div',
      { class: 'speed-row' },
      playBtn,
      h(
        'div',
        { class: 'speed-col' },
        h(
          'div',
          { class: 'speed-head' },
          h('span', null, base.inputDisplay ? lt(base.inputDisplay.label) : t('inputSpeed')),
          h('span', { class: 'speed-val' }, rpmLabel, h('span', { class: 'speed-unit' }, base.inputDisplay ? lt(base.inputDisplay.unit) : t('rpm'))),
        ),
        slider,
        speedNote,
      ),
    ),
    readouts,
  );
  // An assembly in which nothing turns (a cockpit) has no speed to set.
  controlPanel.hidden = base.maxInputRpm === 0;

  const hint = h('div', { class: 'tap-hint' }, t('tapHint'));
  // Callout labels: the name of every part with an arrow to it (option in the tools).
  const callouts = createCallouts((id) => select(id === selected ? null : id));
  let anchors: ReturnType<MechanismScene['visibleAnchors']> = [];
  // Label groups, as with the forces: one per shaft (with everything on it), the fixed parts, all.
  let labelGroup = '';
  const labelGroups = (): { id: string; label: string; parts: string[] | null }[] => {
    const out: { id: string; label: string; parts: string[] | null }[] = [];
    for (const b of mech.kinematics.bodies) {
      const ps = mech.parts.filter((p) => p.body === b.id).map((p) => p.id);
      if (ps.length) out.push({ id: b.id, label: lt(b.label), parts: ps });
    }
    const fixed = mech.parts.filter((p) => !p.body);
    if (fixed.length) out.push({ id: '_fixed', label: fixed.length > 4 ? t('labelsFixed') : fixed.map((p) => lt(p.meta.label ?? p.meta.name)).join(' + '), parts: fixed.map((p) => p.id) });
    out.push({ id: 'all', label: t('labelsAll'), parts: null });
    return out;
  };
  const groupRow = h('div', { class: 'chip-row label-groups', role: 'group', hidden: true });
  const currentGroup = () => {
    const gs = labelGroups();
    return gs.find((g) => g.id === labelGroup) ?? gs[0];
  };
  const renderGroups = (): void => {
    const cur = currentGroup();
    groupRow.replaceChildren(
      ...labelGroups().map((g) =>
        h(
          'button',
          {
            class: 'chip',
            'aria-pressed': String(g.id === cur.id),
            onclick: () => {
              labelGroup = g.id;
              anchorsAt = 0;
              renderGroups();
            },
          },
          g.label,
        ),
      ),
    );
  };
  const sameIds = (a: string[] | null, b: string[] | null): boolean => (a === null || b === null ? a === b : a.length === b.length && a.every((x) => b.includes(x)));
  let anchorsAt = 0;
  let anchorsFor: MechanismScene | null = null;
  const updateCallouts = (): void => {
    const s = scene;
    const v = viewer;
    const show = !!labels && !!s && !!v && (panel === 'none' || panel === 'part' || panel === 'lab');
    groupRow.hidden = !show;
    // The chosen group stays clear, the rest fades (not while a part is selected: that has its own look).
    if (s && !selected && (panel === 'none' || panel === 'part' || panel === 'lab')) {
      const want = show ? currentGroup().parts : null;
      if (!sameIds(s.focused(), want)) {
        s.focus(want);
        v?.requestRender();
      }
    }
    if (!show || !s || !v) {
      callouts.hide();
      return;
    }
    const only = currentGroup().parts;
    const r = el.getBoundingClientRect();
    // Which parts can be seen (and where) is found a few times a second; the labels follow every frame.
    const now = performance.now();
    if (now - anchorsAt > 220 || anchorsFor !== s) {
      anchors = s.visibleAnchors(v.renderer, v.camera, only);
      anchorsAt = now;
      anchorsFor = s;
    }
    const items = anchors.flatMap(({ id, local }) => {
      const at = s.anchorWorld(id, local);
      const def = mech.parts.find((q) => q.id === id);
      if (!at || !def) return [];
      const p = v.project(at);
      return [{ id, text: lt(def.meta.label ?? def.meta.name), x: p.x - r.left, y: p.y - r.top }];
    });
    const rail = toolCol.getBoundingClientRect();
    const covered = sheet.isOpen() ? sheet.el.getBoundingClientRect().top - r.top : r.height - controlPanel.offsetHeight;
    const bottom = Math.min(r.height, covered) - 10;
    // Right column: at the screen edge under the tools when there is room (phone: one small button),
    // otherwise next to the tool column (wide screens: a tall rail of buttons).
    const top = Math.max(60, groupRow.getBoundingClientRect().bottom - r.top + 8); // under the group chips
    const railBottom = rail.bottom - r.top + 8;
    const edge = rail.height < 120 && bottom - railBottom >= Math.ceil(items.length / 2) * 24;
    callouts.update(
      items,
      { left: 8, right: edge ? r.width - 8 : Math.min(r.width, rail.left - r.left) - 8, top, bottom, rightTop: edge ? Math.max(top, railBottom) : top },
      selected,
    );
  };
  el.append(callouts.el, h('div', { class: 'overlay-top' }, viewBtns, groupRow), toolCol, hint, controlPanel, cineBar, cineBusy);
  // The tap hint floats just above the speed panel, whose height depends on the number of readouts.
  new ResizeObserver(() => el.style.setProperty('--panel-h', `${controlPanel.offsetHeight}px`)).observe(controlPanel);
  el.appendChild(sheet.el); // keep the sheet on top of the panel
  // Collapsing the sheet hides the speed panel too and lets the model fill the freed space
  // (close-up views keep their zoom, the forces view keeps room for the arrows).
  let sheetMin = false;
  sheet.onResize(() => {
    const min = sheet.isOpen() && sheet.isCollapsed();
    el.classList.toggle('sheet-min', min);
    if (min === sheetMin) return; // opening refits on its own
    sheetMin = min;
    if (!sheet.isOpen()) return; // closing has its own handler
    // Forces: keep the view of the chosen group (refitted to the new free space).
    if (panel === 'forces' && forcesPanel) showForceGroup(forcesPanel.group());
    else updateInsets(!isZoomed(panel), undefined, 1);
  });

  let readoutClock = 0;
  const updateReadouts = (): void => {
    const speeds = solveSpeeds(mech.kinematics, playing ? rpm : 0);
    const shown = solveSpeeds(mech.kinematics, rpm);
    const display = mech.inputDisplay ?? base.inputDisplay;
    rpmLabel.textContent = fmt(display ? Math.round(display.value(rpm)) : rpm);
    // The filled part of the speed track.
    slider.style.setProperty('--p', `${((rpm / (Number(slider.max) || 1)) * 100).toFixed(1)}%`);
    for (const { r, v, icon } of readoutEls) {
      v.textContent = r.value(speeds);
      const s = r.sign?.(shown) ?? 0;
      icon.innerHTML = s > 0 ? icons.ccw : s < 0 ? icons.cw : '';
      icon.title = s > 0 ? t('rotCcw') : s < 0 ? t('rotCw') : '';
    }
    playBtn.innerHTML = playing ? icons.pause : icons.play;
    playBtn.setAttribute('aria-label', playing ? t('pause') : t('play'));
    scene?.setArrows(rpm > 0 && !exploded && (panel === 'none' || panel === 'part' || panel === 'lab'), shown);
    viewer?.requestRender();
  };

  /** Keeps the model centred in the space left above whatever covers the bottom of the view. */
  const updateInsets = (refit = false, dir?: [number, number, number], zoomOut = 1): void => {
    if (!viewer) return;
    const bottom = sheet.isOpen() ? sheet.el.offsetHeight : controlPanel.offsetHeight;
    // Room for the view chips at the top (slimmer on a phone held sideways).
    viewer.setInsets(window.innerHeight <= 500 ? 42 : 64, bottom + 16);
    if (refit) {
      const f = framing();
      viewer.viewFrom(dir ?? viewer.viewDirection(), f.target, f.radius * zoomOut, true);
    }
  };

  /** Creates (or recreates after a lab change) the close-up overlay in the scene. */
  const syncOverlay = (): void => {
    overlay?.dispose();
    overlay = null;
    if (panel !== 'closeup' || !viewer || !mech.closeUp) return;
    overlay = mech.closeUp.createOverlay();
    viewer.scene.add(overlay.object);
    viewer.requestRender();
  };

  /** Applies (or clears) the mounting error: shifted / tilted body poses and the contact overlay. */
  const syncMount = (): void => {
    mountOverlay?.dispose();
    mountOverlay = null;
    const s = scene;
    if (!s) return;
    const bodies = mech.kinematics.bodies.map((b) => b.id);
    if (panel !== 'mount' || !mountResult || !viewer) {
      for (const id of bodies) s.setBodyPose(id, null);
      viewer?.requestRender();
      return;
    }
    for (const id of bodies) s.setBodyPose(id, mountResult.poses[id] ?? null);
    mountOverlay = mountResult.createOverlay();
    viewer.scene.add(mountOverlay.object);
    mountOverlay.update(s.inputAngle);
    viewer.requestRender();
  };

  /** Shows (or takes away) the air round the model, on the scene as it is now. */
  const syncFlow = (): void => {
    if (flowOverlay) scene?.wear(null);
    flowOverlay?.dispose();
    flowOverlay = null;
    if (panel !== 'flow' || !viewer || !scene || !flowReady) return;
    flowOverlay = mech.flow!.createOverlay();
    flowOverlay.set(flowPanel!.state);
    viewer.scene.add(flowOverlay.object);
    scene.wear(flowOverlay.skin, flowOverlay.hidden);
    flowOverlay.place(scene.root.position);
    viewer.requestRender();
  };
  let flowReady = false;
  const showFlowView = (): void => {
    const cam = base.flow?.views.find((v) => v.id === flowPanel?.state.view)?.camera;
    if (!viewer || panel !== 'flow' || !cam) return;
    updateInsets();
    viewer.viewFrom(cam.dir, cam.target, cam.radius, true);
    markView(null);
  };

  /** Creates / removes the measuring instrument and keeps it in step with the panel. */
  const syncMeasure = (): void => {
    const want = panel === 'measure' && !!viewer && !!mech.measure;
    if (!want) {
      measureOverlay?.dispose();
      measureOverlay = null;
      return;
    }
    if (!measureOverlay) {
      measureOverlay = mech.measure!.createOverlay();
      viewer!.scene.add(measureOverlay.object);
    }
    updateMeasure();
  };
  const updateMeasure = (): void => {
    if (!measureOverlay || !scene || !measurePanel) return;
    const st = measurePanel.state();
    measureOverlay.update(scene.bodyAngles(), st.reading, st.actual);
    viewer?.requestRender();
  };

  const setPanel = (p: Panel): void => {
    const was = panel;
    panel = p;
    labBtn?.setAttribute('aria-pressed', String(p === 'lab'));
    forcesBtn?.setAttribute('aria-pressed', String(p === 'forces'));
    closeUpBtn?.setAttribute('aria-pressed', String(p === 'closeup'));
    stressBtn?.setAttribute('aria-pressed', String(p === 'stress'));
    flowBtn?.setAttribute('aria-pressed', String(p === 'flow'));
    heatBtn?.setAttribute('aria-pressed', String(p === 'heat'));
    setupBtn?.setAttribute('aria-pressed', String(p === 'setup'));
    mountBtn?.setAttribute('aria-pressed', String(p === 'mount'));
    measureBtn?.setAttribute('aria-pressed', String(p === 'measure'));
    overloadBtn?.setAttribute('aria-pressed', String(p === 'overload'));
    fatigueBtn?.setAttribute('aria-pressed', String(p === 'fatigue'));
    // Static views: rotating would move the loaded tooth away from its colours / the part from the gauge.
    playBtn.disabled = isStatic(p);
    playBtn.title = isStatic(p) ? t('stressPaused') : '';
    if ((was === 'stress' || isStudy(was)) && p !== was) void scene?.paintStress(null);
    if (was === 'flow' && p !== 'flow') syncFlow();
    if (was === 'heat' && p !== 'heat') {
      heatPanel?.stop();
      void scene?.paintHeat(null);
    }
    if (was === 'setup' && p !== 'setup') applyMotion();
    if (isStatic(was) && !isStatic(p)) {
      playing = playingBeforeStress;
      viewer?.requestRender();
    }
    hint.classList.toggle('hidden', p !== 'none');
    if (arrows) arrows.group.visible = p === 'forces';
    if (isZoomed(was) && !isZoomed(p)) {
      if (viewer) viewer.controls.minDistance = 60;
      // A part selection applies its own highlight, which already resets every material.
      if (p !== 'part') scene?.focus(null);
    }
    if (p === 'closeup') scene?.focus(mech.closeUp?.focusParts ?? null);
    if (p === 'mount') scene?.focus(mech.mounting?.focusParts ?? null);
    if (p === 'measure') scene?.focus(mech.measure?.focusParts ?? null);
    syncOverlay();
    if (was === 'mount' || p === 'mount') syncMount();
    syncMeasure();
    updateReadouts();
  };

  // ----- Panels -----
  const forcesPanel = base.forces
    ? createForcesPanel(
        () => mech.forces,
        () => rpm,
        (a) => {
          lastArrows = a;
          arrows?.set(a, mech.forces?.arrowScale);
          viewer?.requestRender();
        },
        (g) => showForceGroup(g),
      )
    : null;

  const closeUpPanel = base.closeUp
    ? createCloseUpPanel(() => mech.closeUp, () => rpm)
    : null;

  const stressPanel = base.stress
    ? createStressPanel(
        () => mech.stress,
        () => rpm,
        () => scene?.bodyAngles() ?? {},
        (r, mode, max) => {
          if (panel !== 'stress' || !scene) return;
          const fields = new Map<string, StressColour>();
          for (const f of r.fields) fields.set(f.partId, (p) => {
            const s = f.stress(p);
            // (Exactly 0 where nothing is worked out: grey and see-through, not the blue of a low stress.)
            return s > 0 || !max ? rainbow(scaleValue(mode, s, f.allowable, max)) : NOT_WORKED_OUT;
          });
          // Another part chosen in the panel: closer to it, from where the camera looks.
          const shown = r.fields.map((f) => f.partId);
          const chosen = [...shown, ...r.checks.map((c) => c.label.en)].join();
          if (stressShown && stressShown !== chosen && viewer) {
            const s = scene.fieldSphere(new Map(r.fields.map((f) => [f.partId, f.stress]))) ?? scene.boundingSphere(shown);
            viewer.viewFrom(viewer.viewDirection(), [s.center.x, s.center.y, s.center.z], s.radius * 1.15, true);
          }
          stressShown = chosen;
          const painted = scene.paintStress(fields);
          void viewer?.warmUp(); // (the first time: the few shaders of this look, in the background)
          void painted.then((done) => done && viewer?.requestRender());
        },
      )
    : null;

  const heatPanel = base.heat
    ? createHeatPanel(base.heat, {
        angles: () => scene?.bodyAngles() ?? {},
        parts: () => paintHeat(),
        chosen: () => showHeatView(),
        map: (w, h, colours) => {
          scene?.setHeatMap(w, h, colours);
          viewer?.requestRender();
        },
      })
    : null;
  /** The parts of the heat section in their colours, and the camera on them. */
  const paintHeat = (): void => {
    const fields = heatPanel?.fields();
    if (panel !== 'heat' || !scene || !fields) return;
    void scene.paintHeat(new Map(fields.map((f) => [f.partId, f.place]))).then((done) => done && viewer?.requestRender());
    void viewer?.warmUp();
  };
  const showHeatView = (): void => {
    const fields = heatPanel?.fields();
    if (!viewer || !scene || panel !== 'heat' || !heatPanel || !fields) return;
    updateInsets();
    const s = scene.fieldSphere(new Map(fields.map((f) => [f.partId, (p) => (f.place(p) ? 1 : 0)])));
    if (s) viewer.viewFrom(heatPanel.dir(), [s.center.x, s.center.y, s.center.z], s.radius * 1.15, true);
    markView(null);
  };

  const flowPanel = base.flow
    ? createFlowPanel(base.flow, (state, moved) => {
        if (panel !== 'flow') return;
        flowOverlay?.set(state);
        viewer?.requestRender();
        if (moved) window.setTimeout(showFlowView, 60);
      })
    : null;

  const setupPanel = base.setup ? createSetupPanel(base.setup, () => panel === 'setup' && applyMotion()) : null; // (what was set is shown from the start)

  const mountPanel = base.mounting
    ? createMountPanel(
        () => mech.mounting,
        () => rpm,
        (r) => {
          mountResult = r;
          if (panel === 'mount') syncMount();
        },
      )
    : null;

  /** Colours the parts a study marks (the rest fades); none: the model's own look. */
  const paintStudy = (p: StudyPanel, r: StudyResult): void => {
    if (panel !== p || !scene) return;
    if (!r.marks?.length) void scene.paintStress(null);
    else {
      const fields = new Map<string, (q: [number, number, number]) => [number, number, number]>();
      for (const m of r.marks) {
        const c = hexRgb(m.color);
        fields.set(m.partId, () => c);
      }
      void scene.paintStress(fields).then((done) => done && viewer?.requestRender());
    }
    viewer?.requestRender();
  };
  const overloadPanel = base.overload ? createStudyPanel(() => mech.overload, () => rpm, (r) => paintStudy('overload', r)) : null;
  const fatiguePanel = base.fatigue ? createStudyPanel(() => mech.fatigue, () => rpm, (r) => paintStudy('fatigue', r)) : null;
  const studyOf = (p: StudyPanel) => (p === 'overload' ? { def: mech.overload, baseDef: base.overload, ui: overloadPanel } : { def: mech.fatigue, baseDef: base.fatigue, ui: fatiguePanel });

  const measurePanel = base.measure ? createMeasurePanel(base.id, () => mech.measure, () => updateMeasure()) : null;

  const colorPanel = base.paint ? createColorPanel(base.paint, base.id, () => scene, () => viewer?.requestRender()) : null;

  const labPanel = base.lab
    ? createLabPanel(base.lab, (r, changed) => {
        mech = changed ? r.mechanism : base;
        labBtn!.querySelector<HTMLElement>('.tool-badge')!.hidden = !changed;
        buildReadouts();
        buildScene(false);
      })
    : null;

  const select = (id: string | null): void => {
    selected = id;
    if (id) {
      const def = mech.parts.find((p) => p.id === id);
      if (!def) return;
      // Switch panels first: leaving the stress view restores the materials, then highlight.
      setPanel('part');
      scene?.highlight(id);
      sheet.open(lt(def.meta.name), partInfo(def));
    } else {
      scene?.highlight(null);
      if (panel === 'part') sheet.close();
    }
    viewer?.requestRender();
  };

  const clearSelection = (): void => {
    if (!selected) return;
    selected = null;
    scene?.highlight(null);
  };

  const openLab = (): void => {
    if (!base.lab || !labPanel) return;
    clearSelection();
    setPanel('lab');
    sheet.open(lt(base.lab.title), labPanel, { kicker: lt(base.title) });
    window.setTimeout(() => updateInsets(true), 300);
  };

  /** Focus and camera of a force group (or the whole model). */
  function showForceGroup(g: ForceGroup | null): void {
    if (panel !== 'forces') return;
    scene?.focus(g?.focus ?? null);
    viewer?.requestRender();
    window.setTimeout(() => {
      if (!viewer || panel !== 'forces') return;
      if (g?.view) {
        updateInsets();
        viewer.viewFrom(g.view.dir, g.view.target, g.view.radius, true);
      } else {
        // Forces act in the gear plane: look at it almost head-on; arrows reach beyond the model.
        updateInsets(true, [0.32, 0.28, 1], 1.45);
      }
    }, 300);
  }

  const openForces = (): void => {
    if (!base.forces || !forcesPanel) return;
    clearSelection();
    if (base.forces.still) {
      // The arrows stand on the home pose: stop the model there.
      if (!isStatic(panel)) playingBeforeStress = playing;
      playing = false;
      if (scene) scene.inputAngle = 0;
      viewer?.requestRender();
    }
    setPanel('forces');
    forcesPanel.refresh();
    sheet.open(lt(base.forces.title), forcesPanel.el, { kicker: lt(base.title) });
    showForceGroup(forcesPanel.group());
  };

  const openCloseUp = (): void => {
    if (!base.closeUp || !closeUpPanel) return;
    clearSelection();
    setPanel('closeup');
    closeUpPanel.refresh();
    sheet.open(lt(base.closeUp.title), closeUpPanel.el, { kicker: lt(base.title) });
    if (viewer) viewer.controls.minDistance = 8;
    window.setTimeout(() => {
      const cu = mech.closeUp;
      if (!viewer || !cu || panel !== 'closeup') return;
      updateInsets();
      viewer.viewFrom(cu.camera.dir, cu.camera.target, cu.camera.radius, true);
    }, 300);
  };

  const openMount = (): void => {
    if (!base.mounting || !mountPanel) return;
    clearSelection();
    setPanel('mount');
    sheet.open(lt(base.mounting.title), mountPanel.el, { kicker: lt(base.title) });
    mountPanel.refresh();
    if (viewer) viewer.controls.minDistance = 4;
    window.setTimeout(() => {
      const md = mech.mounting;
      if (!viewer || !md || panel !== 'mount') return;
      updateInsets();
      viewer.viewFrom(md.camera.dir, md.camera.target, md.camera.radius, true);
    }, 300);
  };

  const openMeasure = (): void => {
    if (!base.measure || !measurePanel) return;
    clearSelection();
    if (!isStatic(panel)) playingBeforeStress = playing;
    playing = false; // the part must stand still under the gauge
    setPanel('measure');
    sheet.open(lt(base.measure.title), measurePanel.el, { kicker: lt(base.title) });
    if (viewer) viewer.controls.minDistance = 8;
    window.setTimeout(() => {
      const md = mech.measure;
      if (!viewer || !md || panel !== 'measure') return;
      updateInsets();
      viewer.viewFrom(md.camera.dir, md.camera.target, md.camera.radius, true);
    }, 300);
  };

  const openStress = (): void => {
    if (!base.stress || !stressPanel) return;
    clearSelection();
    if (!isStatic(panel)) playingBeforeStress = playing;
    playing = false; // static analysis
    stressShown = '';
    setPanel('stress');
    sheet.open(lt(base.stress.title), stressPanel.el, { kicker: lt(base.title) });
    // The panel is on its way before the calculation starts.
    requestAnimationFrame(() => window.setTimeout(() => panel === 'stress' && stressPanel.refresh()));
    window.setTimeout(() => updateInsets(true, mech.camera.views.iso), 300);
  };

  const openStudy = (p: StudyPanel): void => {
    const { baseDef, ui } = studyOf(p);
    if (!baseDef || !ui) return;
    clearSelection();
    setPanel(p);
    sheet.open(lt(baseDef.title), ui.el, { kicker: lt(base.title) });
    if (baseDef.section && !section) sectionBtn.click();
    ui.refresh();
    if (viewer) viewer.controls.minDistance = 8;
    window.setTimeout(() => {
      const def = studyOf(p).def;
      if (!viewer || panel !== p) return;
      if (def?.view) {
        updateInsets();
        viewer.viewFrom(def.view.dir, def.view.target, def.view.radius, true);
      } else updateInsets(true, mech.camera.views.iso);
    }, 300);
  };

  const openFlow = (): void => {
    if (!base.flow || !flowPanel) return;
    clearSelection();
    if (!isStatic(panel)) playingBeforeStress = playing;
    playing = false; // the calculation is for the bike as it stands
    if (exploded) explodeBtn.click();
    if (section) sectionBtn.click();
    if (motionId) {
      motionId = null;
      applyMotion();
    }
    setPanel('flow');
    sheet.open(lt(base.flow.title), flowPanel.el, { kicker: lt(base.title) });
    void flowPanel.open().then((ok) => {
      flowReady ||= ok;
      if (ok && panel === 'flow') syncFlow();
    });
    window.setTimeout(showFlowView, 300);
  };

  const openHeat = (): void => {
    if (!base.heat || !heatPanel) return;
    clearSelection();
    if (!isStatic(panel)) playingBeforeStress = playing;
    playing = false; // the wheel stands still; the time of the section runs
    setPanel('heat');
    sheet.open(lt(base.heat.title), heatPanel.el, { kicker: lt(base.title) });
    // The panel is on its way before the calculation starts.
    requestAnimationFrame(() => window.setTimeout(() => panel === 'heat' && heatPanel.open()));
    window.setTimeout(showHeatView, 300);
  };

  const openSetup = (): void => {
    if (!base.setup || !setupPanel) return;
    clearSelection();
    if (exploded) explodeBtn.click(); // the parts move together: they must be in their places
    motionId = null;
    setPanel('setup');
    sheet.open(lt(base.setup.title), setupPanel.el, { kicker: lt(base.title) });
    // The panel is on its way before the calculation starts; the motion shows its result.
    requestAnimationFrame(() =>
      window.setTimeout(() => {
        if (panel !== 'setup') return;
        setupPanel.open();
      }),
    );
    window.setTimeout(() => {
      if (panel !== 'setup') return;
      updateInsets();
      const { dir, target, zoom } = base.setup!.view;
      viewer?.viewFrom(dir, target, framing().radius / zoom);
      markView(null);
    }, 300);
  };

  const openColor = (): void => {
    clearSelection();
    setPanel('color');
    if (colorPanel) sheet.open(t('color'), colorPanel.el, { kicker: lt(base.title) });
    window.setTimeout(() => updateInsets(true, mech.camera.views.iso), 300);
  };

  labBtn?.addEventListener('click', () => (panel === 'lab' ? sheet.close() : openLab()));
  stressBtn?.addEventListener('click', () => (panel === 'stress' ? sheet.close() : openStress()));
  flowBtn?.addEventListener('click', () => (panel === 'flow' ? sheet.close() : openFlow()));
  heatBtn?.addEventListener('click', () => (panel === 'heat' ? sheet.close() : openHeat()));
  setupBtn?.addEventListener('click', () => (panel === 'setup' ? sheet.close() : openSetup()));
  closeUpBtn?.addEventListener('click', () => (panel === 'closeup' ? sheet.close() : openCloseUp()));
  mountBtn?.addEventListener('click', () => (panel === 'mount' ? sheet.close() : openMount()));
  measureBtn?.addEventListener('click', () => (panel === 'measure' ? sheet.close() : openMeasure()));
  forcesBtn?.addEventListener('click', () => (panel === 'forces' ? sheet.close() : openForces()));
  overloadBtn?.addEventListener('click', () => (panel === 'overload' ? sheet.close() : openStudy('overload')));
  fatigueBtn?.addEventListener('click', () => (panel === 'fatigue' ? sheet.close() : openStudy('fatigue')));
  colorBtn?.addEventListener('click', () => (panel === 'color' ? sheet.close() : openColor()));

  sheet.onClose(() => {
    const was = panel;
    setPanel('none');
    clearSelection();
    viewer?.requestRender();
    if (isZoomed(was)) updateInsets(true, mech.camera.views.iso);
    else updateInsets(was === 'lab' || was === 'forces' || was === 'stress' || was === 'flow' || was === 'heat' || was === 'setup' || isStudy(was), was === 'flow' || was === 'heat' || was === 'setup' ? mech.camera.views.iso : undefined);
  });

  playBtn.addEventListener('click', () => {
    playing = !playing;
    updateReadouts();
  });
  slider.addEventListener('input', () => {
    rpm = Number(slider.value);
    updateReadouts();
    if (panel === 'forces') forcesPanel?.refresh();
    if (panel === 'closeup') closeUpPanel?.refresh();
    if (panel === 'stress') stressPanel?.refresh();
    if (panel === 'mount') mountPanel?.refresh();
    if (isStudy(panel)) studyOf(panel).ui?.refresh();
  });
  /** Into or out of the Cinematic mode: the same parts, copied with the studio (or light) materials. */
  const setCinematic = (on: boolean): void => {
    if (on === cinematic || !viewer) return;
    cinematic = on;
    el.classList.toggle('cine', on);
    cineBtn.setAttribute('aria-pressed', String(on));
    setToolMenu(false);
    if (on && selected) select(null);
    if (on && panel !== 'none') sheet.close(); // (it would lie over the buttons of the showcase)
    cineBusy.hidden = false;
    // Let the "busy" note show before the rebuild takes the main thread.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (!viewer) return;
        if (cinematic !== on) return;
        viewer.setStudio(on);
        viewer.controls.autoRotate = on;
        viewer.controls.autoRotateSpeed = 0.6;
        buildScene(false);
        updateInsets(true);
        // The note stays until the new look's shaders are ready.
        void viewer.warmUp().then(() => {
          if (cinematic === on) cineBusy.hidden = true;
        });
      }),
    );
  };
  cineBtn.addEventListener('click', () => setCinematic(!cinematic));
  cineExit.addEventListener('click', () => setCinematic(false));
  cineExplode.addEventListener('click', () => explodeBtn.click());

  explodeBtn.addEventListener('click', () => {
    exploded = !exploded;
    explodeBtn.setAttribute('aria-pressed', String(exploded));
    cineExplode.setAttribute('aria-pressed', String(exploded));
    scene?.setExploded(exploded);
    updateReadouts(); // rotation arrows: hidden while apart
    // Zoom out to the spread-out parts (and back in when they come together).
    if (scene && viewer && !isZoomed(panel) && panel !== 'forces') {
      const f = framing();
      viewer.viewFrom(viewer.viewDirection(), f.target, f.radius);
    }
    viewer?.requestRender();
  });
  labelsBtn.addEventListener('click', () => {
    labels = !labels;
    labelsBtn.setAttribute('aria-pressed', String(labels));
    if (labels) renderGroups();
    anchorsAt = 0;
    hint.hidden = labels;
    updateCallouts();
  });
  sectionBtn.addEventListener('click', () => {
    section = !section;
    sectionBtn.setAttribute('aria-pressed', String(section));
    scene?.setSection(section);
    viewer?.requestRender();
  });

  // ----- Scene (re)building -----
  function buildScene(fit: boolean): void {
    if (!viewer) return;
    if (scene) {
      inputAngle = scene.inputAngle;
      scene.dispose();
    }
    scene = cinematic ? MechanismScene.studio(mech) : MechanismScene.light(mech);
    {
      // Printed labels and engraved plates would glow under the studio key light: tone them down.
      scene.root.traverse((o) => {
        const mat = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
        if (mat?.map && mat.transparent && o.renderOrder === 3) mat.color.setScalar(0.85);
      });
    }
    colorPanel?.apply(scene);
    scene.inputAngle = inputAngle;
    scene.addTo(viewer.scene);
    // Development only: lets the scene be inspected from the browser console.
    if (import.meta.env.DEV) (window as unknown as { __lab?: object }).__lab = { viewer, scene };
    const sphere = scene.boundingSphere();
    const newRadius = sphere.radius * 0.95;
    viewer.setFloor(scene.minY(), 900, [sphere.center.x, 0, sphere.center.z]);
    const bigChange = newRadius > radius * 1.2 || newRadius < radius * 0.75;
    radius = newRadius;
    viewer.aimStudio(mech.camera.views.iso, radius);
    if (fit) {
      viewer.viewFrom(mech.camera.views.iso, mech.camera.target, radius, false);
      markView('iso');
    }
    else viewer.viewFrom(viewer.viewDirection(), mech.camera.target, radius, bigChange);
    scene.setExploded(exploded);
    scene.setSection(section);
    applyToggles();
    if (motionId || panel === 'setup') applyMotion();
    if (selected && mech.parts.some((p) => p.id === selected)) scene.highlight(selected);
    else selected = null;
    if (panel === 'forces') forcesPanel?.refresh();
    if (panel === 'stress') stressPanel?.refresh();
    if (isStudy(panel)) studyOf(panel).ui?.refresh();
    if (panel === 'flow') syncFlow();
    if (panel === 'heat') heatPanel?.open();
    if (panel === 'measure') {
      scene.focus(mech.measure?.focusParts ?? null);
      measureOverlay?.dispose();
      measureOverlay = null;
      measurePanel?.restart();
      syncMeasure();
      const md = mech.measure;
      if (md) viewer.viewFrom(md.camera.dir, md.camera.target, md.camera.radius, true);
    }
    if (panel === 'mount') {
      scene.focus(mech.mounting?.focusParts ?? null);
      mountPanel?.refresh();
      const md = mech.mounting;
      if (md) viewer.viewFrom(md.camera.dir, md.camera.target, md.camera.radius, true);
    }
    if (panel === 'closeup') {
      scene.focus(mech.closeUp?.focusParts ?? null);
      syncOverlay();
      closeUpPanel?.refresh();
      const cu = mech.closeUp;
      if (cu) viewer.viewFrom(cu.camera.dir, cu.camera.target, cu.camera.radius, true);
    }
    updateReadouts();
    viewer.requestRender();
  }

  return {
    el,
    activate() {
      if (viewer) {
        viewer.resume();
        return;
      }
      if (!webglAvailable()) {
        viewport.replaceChildren(h('p', { class: 'webgl-error' }, t('webglError')));
        return;
      }
      viewer = Viewer.take(viewport, ctx.theme());
      // The light view by default; the studio look (spotlight, soft shadows, glow) only in the Cinematic mode.
      viewer.setStudio(cinematic);
      viewer.controls.autoRotate = cinematic;
      arrows = new ForceArrows();
      viewer.scene.add(arrows.group);
      arrows.set(lastArrows, mech.forces?.arrowScale);
      arrows.group.visible = panel === 'forces';
      updateInsets();
      buildScene(true);
      void viewer.warmUp();
      syncOverlay();
      syncMount();
      syncMeasure();
      if (panel === 'closeup' || panel === 'measure') viewer.controls.minDistance = 8;
      if (panel === 'mount') viewer.controls.minDistance = 4;
      const v = viewer;
      cleanups.push(
        v.addFrameHandler((dt) => {
          const s = scene;
          if (!s) return false;
          const slow = panel === 'closeup' || panel === 'mount' ? CLOSEUP_SLOWDOWN : 1;
          if (playing && rpm > 0) s.advance(dt, rpm, 1 / playback.slowed / slow);
          const anim = s.update(dt);
          // A motion may change what the readouts show (e.g. another gear): refresh them now and then.
          if (s.motionPlaying()) {
            const mo = (mech.motions ?? []).find((x) => x.id === motionId);
            const mt = s.motionTime();
            if (mo?.captionAt && mt !== null) {
              const text = lt(mo.captionAt(mt));
              if (hint.textContent !== text) hint.textContent = text;
            }
            const look = mt === null || motionView === 'hand' ? undefined : mo?.viewAt?.(mt);
            if (look && look !== motionView) {
              motionView = look;
              updateInsets();
              v.viewFrom(look.dir, look.target, look.radius, true, VIEW_ROUND);
              markView(null);
            }
            readoutClock += dt;
            if (readoutClock > 0.25) {
              readoutClock = 0;
              updateReadouts();
            }
          }
          // The arrows are in model coordinates: they follow the model when it is lifted onto its floor.
          if (arrows) arrows.group.position.copy(s.root.position);
          if (overlay) closeUpPanel?.setContacts(overlay.update(s.inputAngle).contacts);
          mountOverlay?.update(s.inputAngle);
          flowOverlay?.place(s.root.position);
          const blowing = flowOverlay?.update(dt) ?? false;
          const warming = panel === 'heat' && !!heatPanel?.tick(dt);
          if (panel === 'setup') setupPanel?.tick(dt, s.motionTime() ?? 0);
          updateCallouts();
          // (While parts are being mounted the next one pulses all the time.)
          v.brisk = (anim && panel !== 'mount') || warming;
          return anim || blowing || warming || (playing && rpm > 0);
        }),
        (() => {
          // Turning the model by hand leaves the named view.
          const leave = (): void => {
            markView(null);
            if (motionView) {
              motionView = 'hand';
              v.stopTurning();
            }
          };
          v.controls.addEventListener('start', leave);
          return () => v.controls.removeEventListener('start', leave);
        })(),
        v.onTap((e) => {
          const s = scene;
          if (!s) return;
          // Taps go through the clear cover and the faded housing to the parts inside.
          const id = s.pickPart(v.raycast(e.clientX, e.clientY, s.pickables()));
          if (id) select(id === selected ? null : id);
          else if (panel === 'part' || panel === 'none') select(null);
        }),
        ctx.onThemeChange((th) => v.setTheme(th)),
        onLandscapeMode((on) => {
          fsIcon.innerHTML = on ? icons.close : icons.expand;
          fsLabel.textContent = t(on ? 'exitFullscreen' : 'fullscreen');
          setToolMenu(false);
          // The bars come and go and the screen turns: frame the model again once the layout has settled.
          window.setTimeout(() => updateInsets(!isZoomed(panel)), 350);
        }),
      );
      updateReadouts();
    },
    deactivate() {
      callouts.hide();
      void exitLandscape();
      // A loaded model (big, with many shaders) stays ready while the mechanism is open: switching back to
      // the Model tab is then instant instead of building the scene and compiling it all again.
      if (mech.preload && viewer) {
        viewer.pause();
        return;
      }
      teardown();
    },
    dispose() {
      void exitLandscape();
      teardown();
      sheet.close();
    },
    release: teardown,
  };

  function teardown(): void {
    cleanups.splice(0).forEach((f) => f());
    if (scene) inputAngle = scene.inputAngle;
    scene?.dispose();
    arrows?.dispose();
    overlay?.dispose();
    overlay = null;
    mountOverlay?.dispose();
    mountOverlay = null;
    measureOverlay?.dispose();
    measureOverlay = null;
    flowOverlay?.dispose();
    flowOverlay = null;
    viewer?.dispose();
    scene = null;
    arrows = null;
    viewer = null;
  }
}

export const modelTab: TabSpec = {
  id: 'model',
  label: 'tabModel',
  icon: 'model',
  create: createModelTab,
};
