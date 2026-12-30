import { upright } from "../components/comic/frame";
import type { Half, Letters, Made, Rest } from "./make.worker";

/* Getting the hero here in time. The code and the letters are both asked for
   the moment the homepage is, alongside it rather than after it, and both are
   kept, so coming back from a case study asks for neither again. Only a phone
   that has been turned round needs other letters. */

/** a phone gets a coarser mesh, fewer tiles and a smaller shadow */
export const isLight = () => Math.min(window.screen.width, window.screen.height) < 600;

function half<T>(which: Half, light: boolean, tall: boolean): Promise<T> {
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
    worker.postMessage({ light, tall, half: which });
  });
}
const make = async (light: boolean, tall: boolean): Promise<Made> => {
  const [letters, rest] = await Promise.all([half<Letters>("letters", light, tall), half<Rest>("rest", light, tall)]);
  return { ...letters, ...rest, tall };
};

const get = (tall: boolean) => Promise.all([import("./mountHero"), make(isLight(), tall)]);
let got: ReturnType<typeof get> | undefined;
let gotTall = false;

export function fetchHero() {
  const tall = upright();
  if (!got || tall !== gotTall) {
    got = get((gotTall = tall));
    /* whoever is waiting hears about it; the next visit tries again */
    got.catch(() => (got = undefined));
  }
  return got;
}
