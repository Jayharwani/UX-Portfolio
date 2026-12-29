import type { Made } from "./make.worker";

/* Getting the hero here in time. The code and the letters are both asked for
   the moment the homepage is, alongside it rather than after it, and both are
   kept, so coming back from a case study asks for neither again. */

/** a phone gets a coarser mesh, fewer tiles and a smaller shadow */
export const isLight = () => Math.min(window.screen.width, window.screen.height) < 600;

function make(light: boolean): Promise<Made> {
  return new Promise((done, fail) => {
    const worker = new Worker(new URL("./make.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (e: MessageEvent<Made>) => {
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

const get = () => Promise.all([import("./mountHero"), make(isLight())]);
let got: ReturnType<typeof get> | undefined;

export function fetchHero() {
  if (!got) {
    got = get();
    /* whoever is waiting hears about it; the next visit tries again */
    got.catch(() => (got = undefined));
  }
  return got;
}
