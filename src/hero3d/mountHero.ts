import { gsap } from "gsap";
import * as THREE from "three";
import type { Key } from "./letters";
import type { Made } from "./make.worker";
import { TIME, clamp01, near } from "./motion";
import { createRenderer, createScene, type HeroScene, type Thing } from "./scene";

/* --------------------------------------------------------------------------
   PUTTING THE HERO ON THE PAGE.

   Pointer, scroll, resize, loop, dispose. The scene knows how things move;
   this knows when, and what the reader just did. It runs off gsap's one ticker,
   after Lenis, so the dive and the page are never a frame apart, and it is off
   the ticker completely whenever the hero is not on screen.
   -------------------------------------------------------------------------- */

/** what Pinch might have something to say about */
export type Moment = "hello" | "poke" | "night" | "day" | "stop";

interface Options {
  /** the canvas is put in here */
  host: HTMLElement;
  /** hears the pointer, and carries --dive, data-deep and data-room for the
   *  stylesheet */
  stage: HTMLElement;
  /** scrolls out of sight at exactly the point the dive is over */
  surface: HTMLElement;
  /** pinned above the J */
  hello: HTMLElement;
  /** the real buttons, one laid over each thing you can choose */
  spots: Map<Thing, HTMLElement>;
  made: Made;
  light: boolean;
  /** the moment, on performance.now(), after which nothing optional is waited for */
  by: number;
  /** asked at the last moment: somebody may have pressed something by then */
  intro(): boolean;
  onFilm(flying: boolean): void;
  onNight(night: boolean): void;
  onPick(key: Key | null): void;
  onOpen(key: Key, byKeyboard: boolean): void;
  onMoment(m: Moment): void;
  onLost(): void;
}

const CAP = 1.75;
/** how long it takes to fly into a letter */
const FLY = 0.95;
/** slower than this, on average, and the picture gets simpler */
const SLOW = 22;
const SKIPS = ["click", "keydown", "wheel", "touchmove"] as const;

export async function mountHero({ host, stage, surface, hello, spots, made, light, by, intro, onFilm, onNight, onPick, onOpen, onMoment, onLost }: Options) {
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  host.append(canvas);
  let wide = canvas.clientWidth;
  let high = canvas.clientHeight;
  let renderer: THREE.WebGLRenderer;
  let hero: HeroScene;
  try {
    renderer = createRenderer(canvas);
    renderer.setPixelRatio(Math.min(devicePixelRatio, CAP));
    hero = createScene(renderer, made, { width: wide, height: high, light });
  } catch (e) {
    canvas.remove();
    throw e;
  }

  let t = 0;
  let running = false;
  let flying: boolean | null = null;
  let dark: boolean | null = null;
  let room = "";
  let deep = -1;
  let look = { x: 0, y: 0 };
  /** the last pointer move, dealt with once a frame however many there were */
  let pointer: PointerEvent | null = null;
  /** a press that has already been used, to skip the intro */
  let spent: Event | null = null;
  /** 0 to 1 on the way into a letter that was chosen, and how it was chosen */
  let opening = 0;
  let byKeyboard = false;
  let watched = false;
  /** was it, last frame? A skip lands between two of them */
  let playing = false;
  const pace = { time: 0, frames: 0, level: 0, done: false };

  /* ── what the page is told ── */
  const place = () => {
    const [x, y] = hero.toScreen(hero.at.J[0] + 0.6, hero.at.J[1] + 5.2);
    hello.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translateY(-100%)`;
    for (const [what, el] of spots) {
      const box = hero.outline(what);
      el.style.transform = `translate3d(${box.x.toFixed(1)}px, ${box.y.toFixed(1)}px, 0)`;
    }
  };
  /** taken with the camera at rest: on the way in they are other sizes */
  const measure = () => {
    for (const [what, el] of spots) {
      const box = hero.outline(what);
      el.style.width = `${box.wide.toFixed(1)}px`;
      el.style.height = `${box.high.toFixed(1)}px`;
    }
  };
  const tell = () => {
    const { now } = hero;
    const film = now.intro && now.clock < TIME.words;
    if (film !== flying) onFilm((flying = film));
    const night = now.night > 0.42;
    if (night !== dark) onNight((dark = night));
    if (now.dive !== deep) {
      stage.style.setProperty("--dive", (deep = now.dive).toFixed(4));
      stage.toggleAttribute("data-deep", deep > 0);
    }
    if (now.into !== room) stage.dataset.room = room = now.into;
  };
  const draw = (dt: number) => {
    hero.step(t, dt);
    if (hero.now.dive < 0.25) place();
    tell();
    hero.render();
  };
  /** let every spring come to rest, without anybody seeing it */
  const settle = () => {
    for (let i = 0; i < 60; i++) hero.step(t, 1 / 60);
  };

  /* ── choosing ── */
  const pick = (k: Key | null) => {
    if (k === hero.now.pick) return;
    hero.now.pick = k;
    onPick(k);
    if (k !== "dot" || watched) return;
    watched = true;
    onMoment("stop");
  };
  const open = (k: Key, keyed: boolean) => {
    if (still) return onOpen(k, keyed);
    if (opening) return;
    hero.now.into = k;
    opening = 1e-4;
    byKeyboard = keyed;
  };
  const use = (what: Thing, keyed: boolean) => {
    if (what === "switch") {
      const night = (hero.now.wantNight = !hero.now.wantNight);
      onMoment(night ? "night" : "day");
    } else if (what === "pinch") {
      hero.poke(t);
      onMoment("poke");
    } else return open(what, keyed);
    if (!still) return;
    settle();
    t += 1;
    draw(0);
  };

  /* ── the pointer ── */
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const under = (e: MouseEvent) => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
    ray.setFromCamera(ndc, hero.camera);
    return hero.hit(ray.ray);
  };
  /** the words and the film are on top of the scene, and are not part of it */
  const elsewhere = (e: Event) => (e.target as Element).closest("a, button:not([data-spot]), dialog");
  const follow = (e: PointerEvent) => {
    const what = under(e);
    if (e.pointerType === "mouse" || e.pointerType === "pen") look = { x: ndc.x, y: ndc.y };
    pick(what === "switch" ? "J" : what === "pinch" ? "dot" : what);
    canvas.style.cursor = what ? "pointer" : "";
  };
  const move = (e: PointerEvent) => {
    if (e.pointerType !== "touch" && !elsewhere(e)) pointer = e;
  };
  const leave = () => {
    pointer = null;
    look = { x: 0, y: 0 };
    pick(null);
  };
  const click = (e: MouseEvent) => {
    if (e === spent || hero.now.dive > 0.3 || elsewhere(e)) return;
    /* from a keyboard, or a screen reader, there is no position to aim with */
    const spot = (e.target as Element).closest<HTMLElement>("[data-spot]");
    if (spot && !e.detail) return use(spot.dataset.spot as Thing, true);
    const what = under(e);
    if (what) use(what, false);
  };
  const focus = (e: FocusEvent) => {
    const what = (e.target as HTMLElement).dataset.spot as Thing | undefined;
    if (what && (e.target as Element).matches(":focus-visible")) pick(what === "switch" ? "J" : what === "pinch" ? "dot" : what);
  };
  const blur = () => pick(null);
  const skip = (e: Event) => {
    if (!hero.now.intro || (e as KeyboardEvent).metaKey) return;
    hero.skip();
    spent = e;
  };

  /* ── the loop ── */
  const tick = (_: number, delta: number) => {
    const { now } = hero;
    const dt = clamp01((delta / 1000) * 30) / 30;
    t += dt;
    const down = clamp01(window.scrollY / high);
    if (down > 0.01) hero.skip();
    if (opening) {
      opening = Math.min(1, opening + dt / FLY);
      if (opening === 1) {
        opening = 0;
        pick(null);
        /* the screen is one flat colour, so nobody sees the page move. And
           whichever letter it was, the way back up is out through the J */
        onOpen(now.into, byKeyboard);
        if (window.scrollY > high * 0.9) now.into = "J";
        now.dive = 1;
        return;
      }
    } else if (!down) now.into = "J";
    now.dive = Math.max(down, opening);
    if (pointer && !playing && now.dive < 0.1) follow(pointer);
    pointer = null;
    if (now.dive > 0.1 && !opening) pick(null);
    now.look.x = near(now.look.x, look.x, 3.7, dt);
    now.look.y = near(now.look.y, look.y, 3.7, dt);
    draw(dt);
    if (playing && !now.intro) {
      playing = false;
      measure();
      if (down < 0.05) onMoment("hello");
    }
    if (!now.intro && !pace.done) watch(delta);
  };
  /* the first second after the intro says whether this machine can keep up.
     If not the picture gets one step simpler, and is asked again */
  const watch = (delta: number) => {
    pace.time += delta;
    pace.frames++;
    if (pace.time < 1000) return;
    if (pace.time / pace.frames < SLOW || pace.level === 4) return void (pace.done = true);
    pace.time = pace.frames = 0;
    if (++pace.level === 1) {
      renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25));
      hero.fit(wide, high);
    } else hero.ease(pace.level);
  };
  const run = (go: boolean) => {
    if (go === running || still) return;
    running = go;
    if (go) return void gsap.ticker.add(tick);
    gsap.ticker.remove(tick);
    /* whatever is left on screen is what the page is standing on now */
    hero.now.dive = clamp01(window.scrollY / high);
    draw(0);
  };

  /** Turning a phone round is a different picture. Any other change of size
   *  is the same one from a little further off. */
  const resize = () => {
    if (canvas.clientWidth === wide && canvas.clientHeight === high) return;
    [wide, high] = [canvas.clientWidth, canvas.clientHeight];
    if (!wide || !high) return;
    if (wide < high !== hero.tall) {
      const old = hero;
      renderer.setSize(wide, high, false);
      hero = createScene(renderer, made, { width: wide, height: high, light });
      hero.now.wantNight = old.now.wantNight;
      hero.skip();
      settle();
      old.dispose();
      for (let i = 2; i <= pace.level; i++) hero.ease(i);
    } else hero.fit(wide, high);
    draw(0);
    measure();
  };
  /* the canvas is sized in svh, so a phone's address bar never gets here */
  const size = new ResizeObserver(resize);
  let onScreen = true;
  const seen = new IntersectionObserver(([e]) => run((onScreen = e.isIntersecting) && !document.hidden));
  const hide = () => run(onScreen && !document.hidden);
  const lost = (e: Event) => {
    e.preventDefault();
    onLost();
  };

  const dispose = () => {
    gsap.ticker.remove(tick);
    seen.disconnect();
    size.disconnect();
    canvas.removeEventListener("webglcontextlost", lost);
    stage.removeEventListener("click", click);
    stage.removeEventListener("focusin", focus);
    stage.removeEventListener("focusout", blur);
    stage.removeEventListener("pointermove", move);
    stage.removeEventListener("pointerleave", leave);
    for (const type of SKIPS) window.removeEventListener(type, skip, { capture: true });
    document.removeEventListener("visibilitychange", hide);
    stage.style.removeProperty("--dive");
    stage.removeAttribute("data-deep");
    hero.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
  };

  await hero.ready(by);
  playing = !still && intro();
  const plays = playing;
  if (!plays) {
    hero.skip();
    settle();
    draw(0);
    measure();
  }

  return {
    /** false if somebody pressed something while it was loading */
    plays,
    start() {
      canvas.addEventListener("webglcontextlost", lost);
      stage.addEventListener("click", click);
      stage.addEventListener("focusin", focus);
      stage.addEventListener("focusout", blur);
      size.observe(canvas);
      draw(0);
      if (still) return;
      stage.addEventListener("pointermove", move, { passive: true });
      stage.addEventListener("pointerleave", leave);
      /* ahead of everybody, so that one press never does two things */
      for (const type of SKIPS) window.addEventListener(type, skip, { capture: true, passive: true });
      document.addEventListener("visibilitychange", hide);
      seen.observe(surface);
      run(!document.hidden);
    },
    dispose,
  };
}
export type MountedHero = Awaited<ReturnType<typeof mountHero>>;
