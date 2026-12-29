import type { Forms } from "./shapes";

/* Getting the hero here in time. The code and the balloons are both asked for
   the moment the homepage is, alongside it rather than after it, and both are
   kept, so coming back from a case study asks for neither again. */

/** a phone gets a coarser mesh and a smaller sea */
export const isLight = () => Math.min(window.screen.width, window.screen.height) < 600;

function blowUp(light: boolean): Promise<Forms> {
  return new Promise((done, fail) => {
    const worker = new Worker(new URL("./puff.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (e: MessageEvent<Forms>) => {
      worker.terminate();
      done(e.data);
    };
    worker.onerror = (e) => {
      worker.terminate();
      fail(e);
    };
    worker.postMessage({ light });
  });
}

const get = () => Promise.all([import("./mountHero"), blowUp(isLight())]);
let got: ReturnType<typeof get> | undefined;

export function fetchHero() {
  if (!got) {
    got = get();
    /* whoever is waiting hears about it; the next visit tries again */
    got.catch(() => (got = undefined));
  }
  return got;
}
