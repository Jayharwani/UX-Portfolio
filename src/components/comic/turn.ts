import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { ACTS } from "./acts";
import { measureRide, restHole, rideLong, setHole, whenOpen } from "./porthole";

/* --------------------------------------------------------------------------
   TURNING THE PAGES.

   Every page slides over the one before it, which leans back and lets it. On
   the way in its frames are thrown together from three sides and its title
   drops into place; once it has landed, its first drawing acts itself out.
   All of it is tied to the scroll position rather than set off by it, so
   scrolling up takes it apart in exactly the order it was put together.

   The first page is the odd one out. It does not come up the screen: the ball
   opens and there it is, so its entrance goes by the window in porthole.ts.

   On top of that sits one spring, fed by how fast the page is moving. It bends
   the leading edge of the arriving page and shears the frames, and because it
   is under-damped it wobbles when you stop. That is the only thing here that
   is not a function of where you are.

   Lenis moves the real scroll position and adds no wrapper, so sticky still
   sticks. On touch it stays out of the way.
   -------------------------------------------------------------------------- */

const clamp = gsap.utils.clamp;
let scroller: Lenis | null = null;

const slow = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);
/** and slower, with no hurry in the middle either */
const slower = (t: number) => 0.5 - Math.cos(Math.PI * t) / 2;

/** Down to the work, slowly at both ends, in this many seconds. Whoever touches
 *  anything on the way has it back at once. */
export function travel(seconds: number, focus: boolean) {
  const to = document.getElementById("work")!;
  /* a keyboard carries on from where it has just been sent */
  const there = () => void (focus && to.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true }));
  if (!scroller) {
    to.scrollIntoView();
    return there();
  }
  const stop = () => scroller?.scrollTo(window.scrollY, { immediate: true });
  const take = new AbortController();
  for (const type of ["keydown", "touchstart"]) window.addEventListener(type, stop, { once: true, passive: true, signal: take.signal });
  scroller.scrollTo(to, {
    duration: seconds,
    easing: rideLong() ? slower : slow,
    onComplete: () => {
      take.abort();
      there();
    },
  });
}

/** what the ball does when somebody would rather not watch it */
let leap: (() => void) | null = null;
export const onLeap = (go: typeof leap) => void (leap = go);
/** Straight to the work, for a link: the first page opens out of the ball where
 *  it stands. True if there was a ride to skip */
export function skipRide(focus: boolean): boolean {
  if (!scroller || window.scrollY > rideLong() - 2) return false;
  leap?.();
  scroller.scrollTo("#work", { immediate: true });
  if (!focus) return true;
  const stop = whenOpen((open) => {
    if (!open) return;
    document.querySelector<HTMLElement>("#work h2")!.focus({ preventScroll: true });
    window.setTimeout(() => stop());
  });
  return true;
}

export function turnPages(root: HTMLElement): () => void {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return () => {};
  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });

  const lenis = new Lenis({ lerp: 0.115, anchors: true });
  scroller = lenis;
  const raf = (time: number) => lenis.raf(time * 1000);
  lenis.on("scroll", ScrollTrigger.update);
  gsap.ticker.add(raf);
  gsap.ticker.lagSmoothing(0);

  const unset = setHole(root);
  const turns = [...root.querySelectorAll<HTMLElement>(".cx-turn")];
  const cards = turns.map((t) => t.querySelector<HTMLElement>(".cx-card")!);
  /* where each page starts, measured when that can change and never while
     scrolling: asking the browser mid-frame makes it lay the page out again */
  let starts: number[] = [];
  /** how long the first one lies there before it is needed: half the ride */
  const wait = (i: number) => (i ? 0 : rideLong() / 2);
  let spans: number[] = [];
  const tall = new ResizeObserver(() => {
    cards.forEach((c, i) => turns[i].style.setProperty("--tall", `${c.offsetHeight}px`));
    measureRide(root);
    starts = turns.map((turn, i) => turn.getBoundingClientRect().top + window.scrollY + wait(i));
    spans = turns.map((turn, i) => turn.offsetHeight - wait(i));
    ScrollTrigger.refresh();
  });
  cards.forEach((c) => tall.observe(c));
  /* a cover with nothing to watch on the way down is a good deal shorter */
  const cover = root.querySelector(".cx-hero");
  if (cover) tall.observe(cover);

  const mm = gsap.matchMedia(root);
  mm.add({ row: "(min-width: 901px)", column: "(max-width: 900px)" }, (ctx) => {
    const { row } = ctx.conditions as { row: boolean };
    const stops: (() => void)[] = [];
    turns.forEach((turn, i) => {
      const key = turn.dataset.key ?? "";
      const late = i || !rideLong() ? null : () => wait(0);
      if (key !== "hello") {
        const opening = arrive(turn, row, late);
        if (late) stops.push(whenOpen((open) => opening.forEach((t) => t.progress(clamp(0, 1, (open - 0.3) / 0.55)))));
      }
      ACTS[key]?.(turn, row, late);
      const under = cards[i - 1];
      if (!under) return;
      gsap.to(under, {
        scale: 0.88,
        rotate: i % 2 ? -3.5 : 3.5,
        yPercent: -5,
        ease: "none",
        transformOrigin: () => `50% ${under.offsetHeight - innerHeight / 2}px`,
        scrollTrigger: { trigger: turn, start: "top bottom", end: "top top", scrub: true },
      });
    });
    return () => stops.forEach((stop) => stop());
  });

  /* the wobble */
  const rims = cards.map((c) => [...c.querySelectorAll<SVGPathElement>(".cx-rim path")]);
  const strips = cards.map((c) => c.querySelector<HTMLElement>(".cx-strip"));
  const lean = strips.map((s) => s && gsap.quickSetter(s, "skewY", "deg"));
  let bend = 0;
  let pull = 0;
  let rushing = false;
  const wobble = (_: number, delta: number) => {
    restHole();
    const dt = Math.min(delta / 1000, 1 / 30);
    /* read before anything is written, or the browser has to lay the page out to answer */
    const view = window.innerHeight;
    const y = window.scrollY;
    pull += ((clamp(-70, 70, lenis.velocity) - bend) * 190 - pull * 12) * dt;
    bend += pull * dt;
    const quiet = Math.abs(bend) < 0.05 && Math.abs(pull) < 0.5;
    if (quiet === rushing) root.toggleAttribute("data-rush", (rushing = !quiet));
    turns.forEach((_turn, i) => {
      const top = starts[i] - y;
      /* the other way round from how it reads best, so that a page which has not
         been measured yet, and is nowhere, is left alone as well */
      if (!(top <= view + 80 && top >= -spans[i])) return;
      if (!quiet) lean[i]?.(clamp(-3.4, 3.4, bend * 0.07));
      /* and the first one has no edge to bend, if it did not come up the screen */
      if (top < -80 || (!i && rideLong())) return;
      /* bows on the way up the screen, flat by the time it lands */
      const p = clamp(0, 1, top / view);
      const arch = Math.sin(p * Math.PI) * 46 + bend * 1.5 * Math.min(1, p * 5);
      const d = `Q50 ${(60 - clamp(-55, 110, arch) * 2).toFixed(1)} `;
      rims[i][0].setAttribute("d", `M-1 121V60${d}101 60V121Z`);
      rims[i][1].setAttribute("d", `M-2 60${d}102 60`);
    });
  };
  gsap.ticker.add(wobble);

  /* have every picture decoded before its page flies in, not while it does */
  const idle = window.setTimeout(() => root.querySelectorAll("img").forEach((img) => void img.decode().catch(() => {})), 1200);

  /* tabbing back to something on a page that has been covered brings it out */
  const focus = (e: FocusEvent) => {
    const el = e.target as HTMLElement;
    if (!el.matches(":focus-visible")) return;
    if (el.closest(".cx-stage") && window.scrollY > 40) lenis.scrollTo(0, { duration: 0.5 });
    const i = cards.findIndex((c) => c.contains(el));
    if (i < 0) return;
    const top = turns[i].offsetTop + wait(i);
    const most = top + Math.max(0, cards[i].offsetHeight - window.innerHeight);
    if (window.scrollY > most + 60 || window.scrollY < top - 60) lenis.scrollTo(Math.min(most, top + Math.max(0, el.offsetTop - window.innerHeight * 0.6)), { duration: 0.5 });
  };
  root.addEventListener("focusin", focus);

  if (window.location.hash.length > 1) {
    const to = document.getElementById(window.location.hash.slice(1));
    if (to) requestAnimationFrame(() => lenis.scrollTo(to, { immediate: true }));
  }

  return () => {
    window.clearTimeout(idle);
    root.removeEventListener("focusin", focus);
    gsap.ticker.remove(wobble);
    gsap.ticker.remove(raf);
    tall.disconnect();
    mm.revert();
    unset();
    lenis.destroy();
    scroller = null;
  };
}

/** Title, number, frames and buttons, as the page comes up the screen. With
 *  `late` it does not, and what this returns is for somebody else to play. `late`
 *  is how much further on everything below the first screen of it is */
function arrive(turn: HTMLElement, row: boolean, late: (() => number) | null): gsap.core.Animation[] {
  const q = gsap.utils.selector(turn);
  const title = { trigger: turn, start: row ? "top 88%" : "top 80%", end: row ? "top 12%" : "top 22%", scrub: 0.5 };
  const head = gsap
    .timeline(late ? { paused: true } : { scrollTrigger: title })
    .from(q(".cx-no"), { xPercent: -260, rotate: -540, duration: 0.6, ease: "power2.out" }, 0)
    .from(q(".cx-h2 .cx-l"), { yPercent: 190, rotate: (i: number) => (i % 2 ? 38 : -38), opacity: 0, duration: 0.5, ease: "back.out(2)", stagger: 0.05 }, 0.05)
    .from(q(".cx-head-say > *"), { x: 160, opacity: 0, duration: 0.5, ease: "power3.out", stagger: 0.12 }, 0.35);

  const frames = q(".cx-panel");
  const thrown = [
    { x: "-62vw", y: 60, rotate: -20 },
    { x: 0, y: "62vh", rotate: 7, scale: 0.72 },
    { x: "62vw", y: 60, rotate: 20 },
  ];
  if (row) {
    const strip = gsap
      .timeline(late ? { paused: true } : { scrollTrigger: { trigger: turn, start: "top 74%", end: "top top", scrub: 0.55 } })
      .from(frames[0], { ...thrown[0], duration: 0.7, ease: "back.out(1.1)" }, 0)
      .from(frames[2], { ...thrown[2], duration: 0.7, ease: "back.out(1.1)" }, 0.1)
      .from(frames[1], { ...thrown[1], duration: 0.7, ease: "back.out(1.4)" }, 0.24)
      /* the row and not the buttons: a button has its own transition on
         transform, and two owners of one property is one too many */
      .from(q(".cx-acts"), { y: 170, duration: 0.4, ease: "back.out(1.8)" }, 0.6);
    return [head, strip];
  }
  const each = frames.map((frame, i) => {
    /* the first is there as soon as the window is */
    const mine = late && !i;
    const down = () => frame.offsetTop + (late?.() ?? 0);
    return gsap.from(frame, { xPercent: i % 2 ? 70 : -70, rotate: i % 2 ? 13 : -13, y: 70, ease: "back.out(1.2)", ...(mine ? { paused: true } : { scrollTrigger: { trigger: frame.parentElement, start: () => `top+=${down()} 98%`, end: () => `top+=${down()} 58%`, scrub: 0.5 } }) });
  });
  return [head, each[0]];
}
