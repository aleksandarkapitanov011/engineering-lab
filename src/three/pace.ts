/**
 * When a phone draws the next frame of a running animation. Even steps look smoother than more, uneven ones: a frame
 * that comes after one refresh of the screen and the next one after two or three is seen as a stutter. So the studio
 * view runs at 60 frames a second only while the phone really keeps up, and at a steady 30 otherwise.
 */
/** Shortest time between two frames, ms: a little under 1/60 and 1/30 s, since the refreshes come a bit unevenly. */
export const FAST_GAP = 14;
export const STEADY_GAP = 30;
/** A frame that missed its refresh at 60 a second. */
const MISSED = 25;
const SETTLE = 30;
const WINDOW = 60;
/** More missed frames than this in a window: too much for 60 a second. */
const ALLOWED = 7;

export class Pace {
  private quick = true;
  private seen = 0;
  private missed = 0;

  /** The shortest time to the next frame. The light view always runs at 30: it is on for long, and saves the battery. */
  gap(studio: boolean): number {
    return studio && this.quick ? FAST_GAP : STEADY_GAP;
  }

  /** The studio view has just opened (or changed its quality): the first frames are not judged. */
  restart(): void {
    this.seen = -SETTLE;
    this.missed = 0;
  }

  /** The time between two frames of the studio view that were drawn one after another. */
  drawn(ms: number): void {
    if (!this.quick || ++this.seen <= 0) return;
    if (ms > MISSED) this.missed++;
    if (this.missed > ALLOWED) this.quick = false;
    else if (this.seen >= WINDOW) this.seen = this.missed = 0;
  }
}

/**
 * Shortest time between two shadow maps while parts move, ms: the shadow is the whole model drawn once more, and the
 * slowly turning parts barely change it. Only a computer's studio view renews it with every frame.
 */
export const shadowGap = (studio: boolean, mobile: boolean): number => (mobile ? 95 : studio ? 0 : 48);
