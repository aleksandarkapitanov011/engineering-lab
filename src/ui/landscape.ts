/**
 * Full-screen landscape for the model on a phone: the app's bars disappear (class `immersive` on <html>),
 * and the screen turns sideways.
 * - Android app (Capacitor): the screen-orientation plugin locks the orientation.
 * - Browser on Android: full screen first (browsers only lock the orientation in full screen), then the lock.
 * - iPhone browser: neither is allowed there; the bars still disappear and the user turns the phone.
 * Leaving full screen in any way (the system back gesture included) restores everything.
 */
import { Capacitor } from '@capacitor/core';

const listeners = new Set<(on: boolean) => void>();
let on = false;

const set = (value: boolean): void => {
  if (on === value) return;
  on = value;
  document.documentElement.classList.toggle('immersive', value);
  listeners.forEach((f) => f(value));
};

document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement && on) void exitLandscape();
});

type LockableOrientation = ScreenOrientation & { lock?: (o: string) => Promise<void> };

export const isLandscapeMode = (): boolean => on;

export function onLandscapeMode(f: (on: boolean) => void): () => void {
  listeners.add(f);
  return () => listeners.delete(f);
}

export async function enterLandscape(): Promise<void> {
  set(true);
  if (Capacitor.isNativePlatform()) {
    try {
      const { ScreenOrientation } = await import('@capacitor/screen-orientation');
      await ScreenOrientation.lock({ orientation: 'landscape' });
    } catch {
      /* the user can still turn the phone */
    }
    return;
  }
  try {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' });
  } catch {
    /* not allowed (iPhone): the bars are hidden anyway */
  }
  try {
    await (screen.orientation as LockableOrientation | undefined)?.lock?.('landscape');
  } catch {
    /* not supported here */
  }
}

export async function exitLandscape(): Promise<void> {
  if (!on) return;
  set(false);
  if (Capacitor.isNativePlatform()) {
    try {
      const { ScreenOrientation } = await import('@capacitor/screen-orientation');
      await ScreenOrientation.unlock();
    } catch {
      /* nothing to undo */
    }
    return;
  }
  try {
    screen.orientation?.unlock?.();
  } catch {
    /* not locked */
  }
  if (document.fullscreenElement) await document.exitFullscreen().catch(() => undefined);
}
