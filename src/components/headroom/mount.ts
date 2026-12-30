import { Acts, last, type Scene } from "./acts";
import { EDGES, STEPS } from "./content";
import { FlatStage } from "./flat";
import { mix, Spring } from "./spring.js";
import type { Stage, StageLike } from "./stage.js";

/* --------------------------------------------------------------------------
   THE SCROLL PICKS THE MOMENT.

   The scroll is the browser's own and is never held, slowed or snapped. All it
   does is say which moment is on. This is also where the 3D arrives. The words
   never wait for it: until it is here the flat shape runs the same springs out
   of sight, and is only seen if the wait gets long or there is no WebGL.
   -------------------------------------------------------------------------- */

export interface Mounted {
  /** the phone is beside the words and not above them */
  wide(): boolean;
  /** the real app is about to take the picture's place */
  start(): void;
  destroy(): void;
}

/** when the words go under the pictures. headroom.css asks the same */
const NARROW = "(max-width: 899px) and (max-aspect-ratio: 3/2), (max-width: 559px)";
/** how long the space for the shape may stay empty */
const PATIENCE = 1500;
const clamp = (v: number) => Math.max(0, Math.min(1, v));

/** asked before three.js is fetched, which would otherwise complain in the console */
function has3D() {
  const gl = document.createElement("canvas").getContext("webgl2");
  gl?.getExtension("WEBGL_lose_context")?.loseContext();
  return !!gl;
}

export function mount(root: HTMLElement, onFlat: (flat: boolean) => void): Mounted {
  const one = <T extends Element = HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const narrow = matchMedia(NARROW);
  const calmer = matchMedia("(prefers-reduced-motion: reduce)");
  const acts = new Acts(root);
  const [ask, why, screens, tools] = ["#ask", "#why", "#screens", "#tools"].map((s) => one(s));
  const [sky, room, glass, back, beats, people] = [".sky", ".room", ".glass", ".back", ".beats", ".people"].map((s) => one(s));
  const links = [...root.querySelectorAll<HTMLAnchorElement>(".top .mid")];
  /** the height of the screen with a phone's bars hidden, and with them there */
  let [W, V, H] = [0, 0, 0];
  let gone = false;
  let rounded = 1;
  Spring.still = calmer.matches;

  /* ---------- which moment ---------- */

  const read = () => {
    if (gone) return;
    const box = [ask, why, screens, tools].map((e) => e.getBoundingClientRect());
    const [a, w, s, t] = box;
    const { stage } = acts;
    const now: Scene = t.top < H * 0.8 ? "tools" : w.bottom < H * 1.02 ? "screens" : "ask";
    if (now !== acts.scene) {
      acts.scene = now;
      acts.calm();
      acts.forget();
      stage.jump({ z: 0 });
      if (now === "ask") acts.under();
      if (now === "tools") {
        stage.oy = t.top;
        acts.real();
      }
    }
    if (now === "ask") {
      const p = clamp(-a.top / (a.height - V));
      stage.oy = Math.min(0, a.bottom - V);
      acts.beat(p < 0.1 ? 0 : p < 0.38 ? 1 : p < 0.7 ? 2 : 3);
    } else if (now === "screens") {
      const p = clamp(-s.top / (s.height - V)) * EDGES[STEPS.length];
      const n = Math.min(last, EDGES.findLastIndex((e) => p >= e - 1e-4));
      stage.oy = s.top > 0 ? s.top : Math.min(0, s.bottom - V);
      acts.step(n);
      if (n === 3) acts.squeeze((p - EDGES[n]) / STEPS[n].span);
    } else stage.oy = t.top;

    const round = clamp(s.top / 120);
    if (round !== rounded) back.style.setProperty("--rr", String((rounded = round)));
    const { f } = stage;
    if (f) {
      f.oy = w.top;
      if (w.top < H * 1.2 && w.bottom > -H) {
        const g = people.getBoundingClientRect();
        f.x = g.left + g.width / 2;
        f.y = g.top - w.top + g.height / 2;
        f.gap = g.width / 10;
        f.big = (g.width * 0.62) / 334;
        f.open.to(w.top < H * 0.42 ? 1 : 0, 7, 1);
        f.want = w.top < H * 0.2;
      }
    }
    links.forEach((link, i) => {
      const r = box[i + 1];
      const here = r.top < H / 2 && r.bottom > H / 2;
      link.classList.toggle("on", here);
      if (here) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    });
    stage.wake();
  };

  /* ---------- how big ---------- */

  const measure = (again?: boolean) => {
    if (gone) return;
    const size = [document.documentElement.clientWidth, sky.clientHeight, room.clientHeight];
    /* a phone's bars coming and going is not another size */
    if (!again && size[0] === W && size[1] === V && size[2] === H && acts.wide === !narrow.matches) return;
    [W, V, H] = size;
    const wide = !narrow.matches;
    const eye = V / 2 / Math.tan((11 * Math.PI) / 180);
    Object.assign(acts, { W, H, eye, wide });
    acts.stage.resize(W, V);
    glass.style.perspective = back.style.perspective = `${eye}px`;

    const top = beats.offsetTop + beats.offsetHeight;
    acts.room = [H - 96, H - 40].map((end) => ({ d: Math.min(W * 0.84, (end - top) * 0.86), y: mix(top, end, 0.47) }));
    const low = wide && H < 520;
    const k = low ? (H - 76) / 864 : wide ? (H * 0.82) / 844 : Math.min((H * (H < 740 ? 0.47 : 0.53)) / 844, (W - 130) / 390);
    const y = low ? 62 + 432 * k : wide ? H * 0.54 : 88 + 422 * k;
    acts.place(W / 2, y, k);
    screens.style.setProperty("--my", `${y}px`);
    screens.style.setProperty("--ty", `${y + 422 * k + (H < 740 ? 16 : 26)}px`);
    acts.end = wide ? Math.min(0.8, (H * 0.66) / 844) : 0.62;
    one(".slab").style.setProperty("--k", String(acts.end));
    acts.forget();
    if (acts.scene === "tools") {
      acts.stage.oy = tools.getBoundingClientRect().top;
      acts.real();
    }
    read();
  };

  /* ---------- 3D, and what stands in for it ---------- */

  const svg = one<SVGSVGElement>(".flat");
  let canvas: HTMLCanvasElement | null = null;
  const show = (what: "flat" | "3d") => {
    root.dataset.shape = what;
    onFlat(what === "flat");
  };
  /** everything goes over to the other one, in the middle of a movement if need be */
  const hand = (next: StageLike) => {
    const old = acts.stage;
    acts.stage = next;
    next.more.push(...Object.values(acts.phone));
    next.before = acts.before;
    next.subs.push(acts.after);
    if (old) {
      next.setSlices(acts.cuts);
      next.p = old.p;
      next.slices.forEach((s, i) => {
        const { out, lift, dock, size } = old.slices[i];
        Object.assign(s, { out, lift, dock, size });
      });
      next.oy = old.oy;
      old.dispose();
    }
    if (W) next.resize(W, V);
  };

  const lost = (e: Event) => {
    e.preventDefault();
    if (gone) return;
    hand(new FlatStage(svg));
    show("flat");
    read();
  };
  const build = async () => {
    try {
      const { Stage: Solid } = await import("./stage.js");
      if (gone) return;
      const made = document.createElement("canvas");
      const next: Stage = new Solid(made);
      next.field(43);
      /* one that has a colour is another shader, and they are all made now */
      next.f!.m.setColorAt(0, next.f!.a);
      await next.r.compileAsync(next.scene, next.cam);
      if (gone) return next.dispose();
      const waited = !root.dataset.shape;
      canvas = made;
      canvas.addEventListener("webglcontextlost", lost);
      hand(next);
      /* nobody has seen the first moment yet, so it begins now */
      if (waited) acts.scene = "";
      read();
      acts.before();
      next.draw();
      sky.insertBefore(canvas, glass);
      show("3d");
    } catch {
      if (!gone) show("flat");
    }
  };

  /* ---------- starting, and leaving ---------- */

  hand(new FlatStage(svg));
  measure(true);
  void document.fonts.ready.then(() => measure(true));
  const patience = window.setTimeout(() => root.dataset.shape || show("flat"), PATIENCE);
  /* after the words have been on the screen for a frame */
  let frame = requestAnimationFrame(() => (frame = requestAnimationFrame(() => (has3D() ? void build() : show("flat")))));

  const travel = (top: number) => window.scrollTo({ top, behavior: Spring.still ? "auto" : "smooth" });
  const press = (e: MouseEvent) => {
    const from = e.target as Element;
    const dot = from.closest<HTMLElement>("[data-go]");
    if (dot) return travel(screens.offsetTop + ((screens.offsetHeight - V) * (EDGES[Number(dot.dataset.go)] + 0.1)) / EDGES[STEPS.length]);
    const to = from.closest<HTMLAnchorElement>('a[href^="#"]')?.getAttribute("href");
    if (!to || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    travel(one(to).offsetTop + (to === "#screens" ? 60 : 0));
  };
  const lean = (e: PointerEvent) => acts.stage.move({ tx: (e.clientX / W - 0.5) * 0.3, ty: (e.clientY / H - 0.5) * 0.22 }, 60, 0.9);
  const resized = () => measure();
  const quieter = () => (Spring.still = calmer.matches);
  root.addEventListener("click", press);
  window.addEventListener("scroll", read, { passive: true });
  window.addEventListener("resize", resized);
  calmer.addEventListener("change", quieter);
  if (matchMedia("(hover: hover)").matches) window.addEventListener("pointermove", lean, { passive: true });

  return {
    wide: () => acts.wide,
    start: () => acts.leave(),
    destroy() {
      gone = true;
      clearTimeout(patience);
      cancelAnimationFrame(frame);
      acts.calm();
      root.removeEventListener("click", press);
      window.removeEventListener("scroll", read);
      window.removeEventListener("resize", resized);
      window.removeEventListener("pointermove", lean);
      calmer.removeEventListener("change", quieter);
      canvas?.removeEventListener("webglcontextlost", lost);
      acts.stage.dispose();
      canvas?.remove();
      delete root.dataset.shape;
    },
  };
}
