import type { Forms } from "./shapes";

let made: Promise<Forms> | undefined;

/** Blown up once per page load, off the main thread, and kept, so coming back
 *  from a case study does not do it again. */
export function loadForms(light: boolean): Promise<Forms> {
  return (made ??= new Promise((done, fail) => {
    const worker = new Worker(new URL("./puff.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (e: MessageEvent<Forms>) => {
      worker.terminate();
      done(e.data);
    };
    worker.onerror = (e) => {
      worker.terminate();
      made = undefined;
      fail(e);
    };
    worker.postMessage({ light });
  }));
}
