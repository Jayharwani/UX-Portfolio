import { gsap } from "gsap";
import * as THREE from "three";
import { clamp01 } from "./motion";
import { createScene } from "./scene";
import type { Forms } from "./shapes";

/* --------------------------------------------------------------------------
   PUTTING THE HERO ON THE PAGE.

   Pointer, scroll, resize, loop, dispose. The scene knows how things move;
   this knows when, and what the reader just did. It runs off gsap's one ticker,
   after Lenis, so the dive and the page are never a frame apart, and it is off
   the ticker completely whenever the hero is not on screen.
   -------------------------------------------------------------------------- */

/** what Pinch might have something to say about */
export type Moment = "hello" | "pop" | "poke" | "again";

interface Options {
  /** the canvas is put in here */
  host: HTMLElement;
  /** hears the pointer, and wears data-flat for as long as the tagline is on
   *  paper rather than on water */
  stage: HTMLElement;
  /** scrolls out of sight at exactly the point the dive is over */
  surface: HTMLElement;
  tagline: HTMLElement;
  forms: Forms;
  light: boolean;
  /** the moment, on performance.now(), after which nothing optional is waited for */
  by: number;
  intro: boolean;
  onMoment(m: Moment): void;
  /** every frame: how deep, and the box Pinch's 2D drawing would be in */
  onFrame(dive: number, box: { x: number; y: number; wide: number }): void;
  onLost(): void;
}

const CAP = 1.75;
/** closer than this and the boat holds still for the pointer */
const NEAR = { x: 2.7, y: 3.1 };
/** and for this long after it was last seen heading his way */
const WAIT = 200;
const IDLE = 4000;

export async function mountHero({ host, stage, surface, tagline, forms, light, by, intro, onMoment, onFrame, onLost }: Options) {
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  host.append(canvas);
  let wide = canvas.clientWidth;
  let high = canvas.clientHeight;
  let hero: ReturnType<typeof createScene>;
  try {
    hero = createScene(canvas, forms, { width: wide, height: high, dpr: Math.min(devicePixelRatio, CAP), light });
  } catch (e) {
    canvas.remove();
    throw e;
  }
  const { st } = hero;

  let t = intro ? 0 : 4;
  let running = false;
  let replayed = false;
  /** was it, last frame? A skip lands between two of them */
  let playing = intro;
  let look = { x: 0, y: 0 };
  let moved = 0;
  let coming = -WAIT;
  /** the last pointer move, dealt with once a frame however many there were */
  let pointer: PointerEvent | null = null;
  /** a click that has already been used, to skip the intro */
  let spent: Event | null = null;
  let mark = { x: 0, y: 0 };
  const pace = { time: 0, frames: 0, done: false };

  const measure = () => {
    const [a, b] = [stage.getBoundingClientRect(), tagline.getBoundingClientRect()];
    mark = { x: b.left - a.left + b.width / 2, y: b.top - a.top + b.height / 2 };
  };
  const draw = (dt: number) => {
    hero.step(t, dt);
    stage.toggleAttribute("data-flat", !hero.covered(mark.x, mark.y));
    onFrame(st.dive, hero.crewBox());
    hero.render();
  };

  /* ── the pointer ── */
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const hit = new THREE.Vector3();
  const wall = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const aim = (e: MouseEvent) => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
    ray.setFromCamera(ndc, hero.camera);
    ray.ray.intersectPlane(wall, hit);
  };
  const letterAt = () => {
    const up = hero.letters.filter((l) => l.group.visible);
    const exact = up.find((l) => ray.intersectObject(l.group, true).length);
    if (exact) return exact;
    /* a finger is not that exact: the gap inside an M is still the M, and the
       full stop is worth twelve pixels in every direction */
    const least = (12 * hero.layout.viewHeight) / high;
    return up.find((l) => Math.abs(hit.x - l.at3.x) < Math.max(l.wide / 2, least) && Math.abs(hit.y - l.at3.y) < Math.max(l.tall / 2, least));
  };
  const pinchAt = () => ray.intersectObject(hero.pinch, true).length > 0;
  const sail = (x: number) => {
    /* upright, the boat is nearly as wide as the screen and has less room */
    const most = hero.layout.viewWidth * (hero.layout.portrait ? 0.13 : 0.27);
    st.goal = Math.min(most, Math.max(-most, x));
  };
  const follow = (e: PointerEvent) => {
    aim(e);
    look = { x: ndc.x, y: ndc.y };
    if ((hit.x - st.pointer.x) * (st.x - hit.x) > 0) coming = performance.now();
    st.pointer.set(hit.x, hit.y);
    canvas.style.cursor = letterAt() || pinchAt() ? "pointer" : "";
  };
  /** It sails to wherever the pointer is on the water, unless the pointer is on
   *  its way to him. He is there to be poked, so he stops and waits. */
  const steer = () => {
    const { x, y } = st.pointer;
    if (st.intro || x > 90) return;
    const near = Math.abs(x - st.x) < NEAR.x && y < NEAR.y;
    st.hold = near || performance.now() - coming < WAIT;
    if (!st.hold && y < 3.2) sail(x);
  };
  const leave = () => {
    pointer = null;
    st.hold = false;
    look = { x: 0, y: 0 };
    st.pointer.set(99, 99);
  };
  const move = (e: PointerEvent) => {
    /* the film opens inside the stage, and is none of the boat's business */
    if (e.pointerType === "touch" || (e.target as Element).closest("dialog")) return;
    moved = performance.now();
    pointer = e;
  };

  const poke = () => {
    if (!still) hero.poke(t);
    onMoment("poke");
  };
  const click = (e: MouseEvent) => {
    const target = e.target as Element;
    const crab = target.closest(".cx-poke");
    if (e === spent || st.dive > 0.3 || (!crab && target.closest("a, button, dialog"))) return;
    /* from a keyboard there is no position to aim with */
    if (still || (crab && !e.detail)) return crab ? poke() : undefined;
    aim(e);
    const letter = letterAt();
    if (letter?.char === ".") {
      replayed = hero.replay() || replayed;
      pace.done = true;
    } else if (letter) {
      if (hero.pop(letter, t)) onMoment("pop");
    } else if (crab || pinchAt()) poke();
    else if (hit.y < 1) {
      moved = performance.now();
      st.hold = false;
      sail(hit.x);
    }
  };
  const skip = (e: Event) => {
    if (!st.intro) return;
    hero.skip();
    spent = e;
  };

  /* ── the loop ── */
  const tick = (_: number, delta: number) => {
    const dt = clamp01(delta / 1000 / (1 / 30)) / 30;
    t += dt;
    st.dive = clamp01(window.scrollY / high);
    if (st.dive > 0.01) hero.skip();
    if (pointer) follow(pointer);
    pointer = null;
    steer();
    /* left alone, it goes back to its best composition */
    if (performance.now() - moved > IDLE) {
      sail(0);
      leave();
    }
    const ease = 1 - Math.exp(-dt * 4.4);
    st.look.x += (look.x - st.look.x) * ease;
    st.look.y += (look.y - st.look.y) * ease;
    draw(dt);
    if (playing && !st.intro) settled();
    playing = st.intro;
    if (!st.intro && !pace.done) watch(delta);
  };
  let greeted = !intro;
  const settled = () => {
    if (st.dive < 0.05 && (replayed || !greeted)) onMoment(replayed ? "again" : "hello");
    greeted = true;
    replayed = false;
  };
  /* the first second after the intro says whether this machine can keep up */
  const watch = (delta: number) => {
    pace.time += delta;
    pace.frames++;
    if (pace.time < 1000) return;
    pace.done = true;
    if (pace.time / pace.frames > 24) hero.resize(wide, high, 1);
  };
  const run = (go: boolean) => {
    if (go === running || still) return;
    running = go;
    if (go) gsap.ticker.add(tick);
    else {
      gsap.ticker.remove(tick);
      /* whatever is left on screen is what the page is standing on now */
      st.dive = clamp01(window.scrollY / high);
      draw(0);
    }
  };

  let onScreen = true;
  const seen = new IntersectionObserver(([e]) => run((onScreen = e.isIntersecting) && !document.hidden));
  const hide = () => run(onScreen && !document.hidden);
  /* the canvas is sized in svh, so a phone's address bar never gets here */
  const size = new ResizeObserver(() => {
    if (canvas.clientWidth === wide && canvas.clientHeight === high) return;
    [wide, high] = [canvas.clientWidth, canvas.clientHeight];
    if (!wide || !high) return;
    hero.resize(wide, high);
    measure();
    draw(0);
  });
  const lost = (e: Event) => {
    e.preventDefault();
    onLost();
  };

  await hero.ready(by);
  if (!intro) hero.skip();
  measure();
  draw(0);

  return {
    start() {
      size.observe(canvas);
      canvas.addEventListener("webglcontextlost", lost);
      stage.addEventListener("click", click);
      if (still) return;
      stage.addEventListener("pointermove", move, { passive: true });
      stage.addEventListener("pointerleave", leave);
      /* ahead of everybody, so that one press never does two things */
      for (const type of ["click", "keydown", "wheel", "touchmove"]) window.addEventListener(type, skip, { capture: true, passive: true });
      document.addEventListener("visibilitychange", hide);
      seen.observe(surface);
      run(!document.hidden);
    },
    dispose() {
      gsap.ticker.remove(tick);
      seen.disconnect();
      size.disconnect();
      canvas.removeEventListener("webglcontextlost", lost);
      stage.removeEventListener("click", click);
      stage.removeEventListener("pointermove", move);
      stage.removeEventListener("pointerleave", leave);
      for (const type of ["click", "keydown", "wheel", "touchmove"]) window.removeEventListener(type, skip, { capture: true });
      document.removeEventListener("visibilitychange", hide);
      hero.dispose();
      canvas.remove();
    },
  };
}
export type MountedHero = Awaited<ReturnType<typeof mountHero>>;
