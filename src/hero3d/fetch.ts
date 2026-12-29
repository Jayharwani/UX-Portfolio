import type { Half, Letters, Made, Rest } from "./make.worker";

/* Getting the hero here in time. The code and the letters are both asked for
   the moment the homepage is, alongside it rather than after it, and both are
   kept, so coming back from a case study asks for neither again. */

/** a phone gets a coarser mesh, fewer tiles and a smaller shadow */
export const isLight = () => Math.min(window.screen.width, window.screen.height) < 600;

function half<T>(which: Half, light: boolean): Promise<T> {
  return new Promise((done, fail) => {
    const worker = new Worker(new URL("./make.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (e: MessageEvent<T>) => {
      worker.terminate();
      done(e.data);
    };
    worker.onerror = (e) => {
      worker.terminate();
      fail(e);
    };
    worker.postMessage({ light, half: which });
  });
}
const make = async (light: boolean): Promise<Made> => {
  const [letters, rest] = await Promise.all([half<Letters>("letters", light), half<Rest>("rest", light)]);
  return { ...letters, ...rest };
};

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
