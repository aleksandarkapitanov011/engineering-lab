/** The "Download" button of a big model: keeps it on the device, so it opens at once and without a network. */
import type { Mechanism } from '../core/types';
import { t } from '../i18n';
import { bigFiles, bigSize, isKept, keep } from '../three/keep';
import { h } from '../ui/dom';
import { icons } from '../ui/icons';

/** Only where the service worker runs: the published app in a browser, not the native one (its files are local). */
const canKeep = (): boolean =>
  import.meta.env.PROD &&
  'serviceWorker' in navigator &&
  'caches' in window &&
  !(window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.();

/** Downloads under way, by mechanism: the button may be drawn again meanwhile (language, theme, another page). */
const running = new Map<string, { part: number; done: Promise<void>; show: (part: number) => void }>();

/** Null for a mechanism with nothing to download, and where nothing can be kept. */
export function downloadButton(mech: Mechanism): HTMLElement | null {
  if (!canKeep() || !bigFiles(mech).length) return null;
  const icon = h('span', { html: icons.download });
  const label = h('span', { 'aria-live': 'polite' });
  const btn = h('button', { class: 'btn ghost sq download', hidden: true }, icon, label) as HTMLButtonElement;
  const show = (text: string, busy: boolean, part = 0): void => {
    label.textContent = text;
    btn.disabled = busy;
    btn.style.setProperty('--part', String(part));
    btn.hidden = false;
  };
  const idle = (): void => show(`${t('download')} · ${Math.ceil(bigSize(mech) / 1e6)} MB`, false);
  const kept = (): void => {
    icon.innerHTML = icons.check;
    btn.classList.add('kept');
    show(t('downloaded'), true);
  };
  const progress = (part: number): void => show(`${t('downloading')} ${Math.floor(part * 100)}%`, true, part);
  const follow = (job: { part: number; done: Promise<void>; show: (part: number) => void }): void => {
    job.show = progress;
    progress(job.part);
    job.done.then(kept, () => show(t('downloadFailed'), false));
  };
  btn.addEventListener('click', () => {
    const job = { part: 0, done: Promise.resolve(), show: progress };
    job.done = keep(mech, (part) => job.show((job.part = part))).finally(() => running.delete(mech.id));
    running.set(mech.id, job);
    follow(job);
  });
  const job = running.get(mech.id);
  if (job) follow(job);
  else void isKept(mech).then((yes) => (yes ? kept() : idle()), () => undefined);
  return btn;
}
