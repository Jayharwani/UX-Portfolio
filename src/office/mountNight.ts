import { gsap } from "gsap";
import { upright } from "../components/comic/frame";
import { setCoat } from "../hero3d/kit";
import type { Made } from "../hero3d/make.worker";
import { near } from "../hero3d/motion";
import { keepPace } from "../hero3d/pace";
import { createRenderer, empty, warm } from "../hero3d/scene";
import { makeCarrying } from "./hand";
import type { Cut } from "./cut.worker";
import { makeNight } from "./night";
import { FIT } from "./plan";

/* --------------------------------------------------------------------------
   PUTTING THE OFFICE ON THE PAGE.

   The scene knows how things move, hand.ts knows what somebody is doing to it,
   and this knows when. It is on gsap's one ticker, and off it whenever the foot
   of the page is out of sight.
   -------------------------------------------------------------------------- */

export interface Options {
  /** the foot of the page. It is told how things stand: data-fit is "no", "near"
   *  or "yes", data-held is there while he is in a hand, and data-ready once he
   *  can be taken */
  root: HTMLElement;
  /** the canvas is put in here */
  host: HTMLElement;
  /** a real button, kept on top of him */
  grab: HTMLButtonElement;
  /** what each team gets, in the order of the rooms */
  gets: HTMLElement[];
  /** the words, which the stars keep out of */
  words: HTMLElement;
  made: Made;
  light: boolean;
  /** he was already in, before the screen was turned round */
  fitted: boolean;
  /** true when the full stop lands, and false when he is taken out again */
  onFit(fits: boolean): void;
  onTurn(): void;
  onLost(): void;
}

const CAP = 1.75;
/** a slow machine gets fewer frames and never slow motion */
const STEP = 1 / 30;
/** old enough for everything to have happened */
const SETTLED = 99;

/** Until the page has been still for a moment. Opening a canvas stops everything
 *  for a fifth of a second, and three times that in the middle of a scroll: so it
 *  waits for one where there is nothing to see stop. */
const STILL = 160;
const stillness = () =>
  new Promise<void>((done) => {
    let [at, since] = [window.scrollY, performance.now()];
    const look = () => {
      if (window.scrollY !== at) [at, since] = [window.scrollY, performance.now()];
      if (performance.now() - since < STILL) return;
      gsap.ticker.remove(look);
      done();
    };
    gsap.ticker.add(look);
  });

const breathe = () => new Promise<void>((r) => setTimeout(r));
let cut: Promise<Cut> | undefined;
const cutOut = () =>
  (cut ??= new Promise<Cut>((done, fail) => {
    const worker = new Worker(new URL("./cut.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (e: MessageEvent<Cut>) => {
      worker.terminate();
      done(e.data);
    };
    worker.onerror = (e) => {
      worker.terminate();
      cut = undefined;
      fail(e);
    };
    worker.postMessage(0);
  }));

export async function mountNight({ root, host, grab, gets, words, made, light, fitted, onFit, onTurn, onLost }: Options) {
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const tall = upright();
  const shapes = await cutOut();
  await stillness();
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  host.append(canvas);

  const open = async () => {
    const renderer = createRenderer(canvas);
    /* the sky is the page's own */
    renderer.setClearAlpha(0);
    renderer.setPixelRatio(Math.min(devicePixelRatio, CAP));
    const night = await makeNight(renderer, made, shapes, { tall, light, still }, breathe);
    await warm(renderer, night.scene, night.camera, performance.now() + 1500);
    return { renderer, night };
  };
  const { renderer, night } = await open().catch((e) => {
    canvas.remove();
    throw e;
  });

  const { now, carry } = night;
  let [t, fits, ready, placed] = [0, false, false, ""];
  /** from the corner of the page to the corner of the canvas */
  let [left, top] = [0, 0];
  const pace = keepPace((level) => {
    if (level === 1) renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25));
    if (level === 2) night.simpler();
    if (level === 3) setCoat(false);
  });

  /** everything the page is told, and only when it has changed */
  const tell = () => {
    const { is } = carry;
    const { x, y, wide, high } = night.box();
    const at = `translate(${(x + left).toFixed(1)}px, ${(y + top).toFixed(1)}px) scale(${(wide / grab.offsetWidth).toFixed(3)}, ${(high / grab.offsetHeight).toFixed(3)})`;
    if (at !== placed) grab.style.transform = placed = at;
    const all = is.fit >= FIT.stop;
    const state = all ? "yes" : is.held && is.close > 0.24 ? "near" : "no";
    if (root.dataset.fit !== state) root.dataset.fit = state;
    root.toggleAttribute("data-held", is.held);
    const can = now.age > 2.2 && (is.fit < 0 || all);
    if (can !== ready) root.toggleAttribute("data-ready", (ready = can));
    if (all !== fits) onFit((fits = all));
  };
  const hand = makeCarrying({ root, canvas, grab, gets, night, still, onUse: () => (still ? settle() : undefined) });

  const move = (seconds: number) => {
    const n = Math.max(1, Math.ceil(seconds / STEP));
    for (let i = 0; i < n; i++) night.step((t += seconds / n), seconds / n);
  };
  /** all of it at once, for one still picture: long enough for the last of the
   *  paper to have come down */
  function settle() {
    move(7);
    night.draw();
    tell();
  }
  const tick = (_: number, delta: number) => {
    const dt = Math.min(0.25, delta / 1000);
    now.look.x = near(now.look.x, hand.look.x, 4.3, dt);
    now.look.y = near(now.look.y, hand.look.y, 4.3, dt);
    now.hover = hand.over();
    move(dt);
    night.draw();
    tell();
    if (now.age > 3) pace.frame(delta);
  };
  let running = false;
  const run = (go: boolean) => {
    if (go === running || still) return;
    running = go;
    if (go) gsap.ticker.add(tick);
    else gsap.ticker.remove(tick);
  };

  const fit = () => {
    const [wide, high] = [canvas.clientWidth, canvas.clientHeight];
    if (!wide || !high) return;
    const frame = canvas.getBoundingClientRect();
    [left, top] = [host.offsetLeft, host.offsetTop];
    const { right, bottom } = words.getBoundingClientRect();
    const [x1, y1] = [right - frame.left + 24, bottom - frame.top + 24];
    night.fit(wide, high, (x, y) => x > x1 || y > y1);
    /* the button is the size he is on the street, and is stretched from there */
    const { wide: w, high: h } = night.box();
    grab.style.width = `${Math.round(w)}px`;
    grab.style.height = `${Math.round(h)}px`;
    placed = "";
    if (still) settle();
    else if (!running) night.draw();
  };
  const size = new ResizeObserver(() => (upright() === tall ? fit() : onTurn()));
  let onScreen = false;
  const wake = () => run(onScreen && !document.hidden);
  const seen = new IntersectionObserver(
    ([e]) => {
      onScreen = e.isIntersecting;
      wake();
    },
    { rootMargin: "15% 0px" },
  );
  /** half of it is in view: begin */
  const begun = new IntersectionObserver(
    ([e]) => {
      if (!e.isIntersecting) return;
      begun.disconnect();
      now.age = Math.max(now.age, 0);
    },
    { rootMargin: "0px 0px -45% 0px" },
  );
  const lost = (e: Event) => {
    e.preventDefault();
    onLost();
  };

  if (still || fitted) now.age = SETTLED;
  carry.settle(fitted);
  night.step(0, STEP);
  fit();
  tell();
  size.observe(canvas);
  canvas.addEventListener("webglcontextlost", lost);
  if (!still) {
    document.addEventListener("visibilitychange", wake);
    seen.observe(root);
    begun.observe(root);
  }
  host.dataset.up = "";

  return {
    dispose() {
      run(false);
      for (const eye of [size, seen, begun]) eye.disconnect();
      document.removeEventListener("visibilitychange", wake);
      canvas.removeEventListener("webglcontextlost", lost);
      hand.stop();
      for (const name of ["held", "ready", "fit"]) delete root.dataset[name];
      grab.removeAttribute("style");
      delete host.dataset.up;
      empty(night.scene);
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
export type MountedNight = Awaited<ReturnType<typeof mountNight>>;
