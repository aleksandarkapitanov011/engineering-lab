/** Pieces the panels of the Model tab share: parameters, warnings, strength checks, plots. */
import type { LabParam, StrengthCheck } from '../core/types';
import { fmt, lt, t, tr } from '../i18n';
import { h } from '../ui/dom';
import { icons } from '../ui/icons';

/** Canvas plots of the mechanisms write Bulgarian text: translate it on the way to the canvas. */
export function translateCtx(ctx: CanvasRenderingContext2D): CanvasRenderingContext2D {
  const c = ctx as CanvasRenderingContext2D & { __tr?: boolean };
  if (c.__tr) return c;
  const fill = c.fillText.bind(c);
  const stroke = c.strokeText.bind(c);
  c.fillText = (text: string, x: number, y: number, maxWidth?: number) => fill(tr(text), x, y, maxWidth);
  c.strokeText = (text: string, x: number, y: number, maxWidth?: number) => stroke(tr(text), x, y, maxWidth);
  c.__tr = true;
  return c;
}

const WARN_ICON: Record<string, string> = {
  ok: icons.check,
  info: icons.model,
  warn: icons.alert,
  error: icons.alert,
};

export function warningList(items: { level: string; text: { bg: string; en?: string } }[]): HTMLElement[] {
  return items.map((w) =>
    h('li', { class: `lab-warn ${w.level}` }, h('span', { class: 'lab-warn-icon', html: WARN_ICON[w.level] }), h('span', null, lt(w.text))),
  );
}

/** Sliders / choice chips for a list of parameters. `onChange(immediate)` fires on every edit. */
export function paramControls(
  params: LabParam[],
  values: Record<string, number>,
  onChange: (immediate: boolean) => void,
): { els: HTMLElement[]; sync(): void } {
  const outputs = new Map<string, HTMLOutputElement>();
  const inputs = new Map<string, HTMLInputElement>();
  const choiceRows = new Map<string, HTMLElement>();

  const sync = (): void => {
    for (const p of params) {
      const v = values[p.id];
      outputs.get(p.id)!.textContent = tr(p.format ? p.format(v) : String(v));
      const input = inputs.get(p.id);
      if (input) input.value = String(v);
      choiceRows.get(p.id)?.querySelectorAll<HTMLButtonElement>('button').forEach((b) => {
        b.setAttribute('aria-pressed', String(Number(b.dataset.v) === v));
      });
    }
  };
  const set = (id: string, v: number, immediate: boolean): void => {
    values[id] = v;
    sync();
    onChange(immediate);
  };

  const els = params.map((p) => {
    const out = h('output', { class: 'lab-out' }) as HTMLOutputElement;
    outputs.set(p.id, out);
    let control: HTMLElement;
    if (p.kind === 'choice') {
      control = h(
        'div',
        { class: 'lab-choice', role: 'group', 'aria-label': lt(p.label) },
        ...(p.options ?? []).map((o) =>
          h('button', { class: 'chip', 'data-v': o, onclick: () => set(p.id, o, true) }, tr((p.format ? p.format(o) : String(o)).replace(' mm', ''))),
        ),
      );
      choiceRows.set(p.id, control);
    } else {
      const input = h('input', { type: 'range', min: p.min, max: p.max, step: p.step, value: p.default, 'aria-label': lt(p.label) }) as HTMLInputElement;
      input.addEventListener('input', () => set(p.id, Number(input.value), false));
      inputs.set(p.id, input);
      const stepBy = (k: number): void => {
        const step = p.step ?? 1;
        const v = Math.min(p.max ?? Infinity, Math.max(p.min ?? -Infinity, Math.round((values[p.id] + k * step) / step) * step));
        set(p.id, Math.round(v * 1000) / 1000, true);
      };
      control = h(
        'div',
        { class: 'lab-range' },
        h('button', { class: 'icon-btn lab-step', 'aria-label': '−', onclick: () => stepBy(-1) }, '−'),
        input,
        h('button', { class: 'icon-btn lab-step', 'aria-label': '+', onclick: () => stepBy(1) }, '+'),
      );
    }
    return h(
      'div',
      { class: 'lab-param' },
      h('div', { class: 'lab-param-head' }, h('span', null, lt(p.label)), out),
      control,
      p.hint ? h('div', { class: 'lab-hint' }, lt(p.hint)) : null,
    );
  });
  sync();
  return { els, sync };
}

export function checkRow(c: StrengthCheck): HTMLElement {
  const ok = c.safety >= c.required;
  // Bar: the required value sits at 40 % of the track; the bar is capped at 100 %.
  const pct = Math.min(100, (c.safety / c.required) * 40);
  const f = (v: number, d: number): string => fmt(v, d);
  // (Hundredths of a millimetre must not be rounded away.)
  const digits = c.limit < 1 ? 3 : 0;
  return h(
    'li',
    { class: `chk ${ok ? 'ok' : 'bad'}` },
    h('div', { class: 'chk-head' }, h('span', { class: 'chk-label' }, lt(c.label)), h('span', { class: 'chk-s' }, `S = ${f(c.safety, 2)}`)),
    h('div', { class: 'chk-formula' }, tr(c.formula)),
    h(
      'div',
      { class: 'chk-bar', role: 'img', 'aria-label': `S = ${f(c.safety, 2)}, ${t('required')} ${f(c.required, 1)}` },
      h('div', { class: 'chk-fill', style: `width:${pct}%` }),
      h('div', { class: 'chk-req', style: 'left:40%' }),
    ),
    h(
      'div',
      { class: 'chk-nums' },
      `${f(c.stress, digits)} ${c.unit} / ${t('limit')} ${f(c.limit, digits)} ${c.unit} · ${t('required')} S ≥ ${f(c.required, 1)}`,
    ),
    c.note ? h('div', { class: 'lab-hint' }, lt(c.note)) : null,
  );
}
