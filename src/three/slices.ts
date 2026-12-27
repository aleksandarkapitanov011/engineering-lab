/**
 * Long work in short pieces: a phone that prepares a model for half a second in one go does not scroll, turn a page
 * or answer a tap meanwhile. Between the pieces the browser gets its turn.
 */
export const breathe = (): Promise<void> =>
  new Promise((done) => {
    // (Timers that follow one another are held back by the browser; messages are not.)
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => {
      port1.close();
      done();
    };
    port2.postMessage(null);
  });

/** Does `each` for every item, with a pause after every `ms` of work; stops when `alive` says the result is not needed. */
export async function inSlices<T>(items: Iterable<T>, each: (item: T) => void, alive: () => boolean = () => true, ms = 12): Promise<void> {
  let since = performance.now();
  for (const item of items) {
    if (performance.now() - since >= ms) {
      await breathe();
      since = performance.now();
    }
    if (!alive()) return;
    each(item);
  }
}
