import { gsap } from "gsap";
import type { WebGLRenderer } from "three";
import { KEYS, type Key } from "./letters";
import type { Made } from "./make.worker";
import { TIME, clamp01, near } from "./motion";
import { keepPace } from "./pace";
import type { Photo } from "./photo";
import { watchPointer } from "./pointer";
import { createRenderer, createScene, type HeroScene, type Thing } from "./scene";

/* --------------------------------------------------------------------------
   PUTTING THE HERO ON THE PAGE.

   Scroll, resize, loop, dispose. The scene knows how things move; this knows
   when, and tells the page about it. It runs off gsap's one ticker,
   after Lenis, so the dive and the page are never a frame apart, and it is off
   the ticker completely whenever the hero is not on screen.
   -------------------------------------------------------------------------- */

/** what Pinch might have something to say about */
export type Moment = "hello" | "poke" | "night" | "day" | "stop";

interface Options {
  /** the canvas is put in here */
  host: HTMLElement;
  /** hears the pointer, and carries --dive, data-deep, data-room and
   *  data-opening for the stylesheet */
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
  /** each of the four toys, once, soon after the intro */
  onPhoto(k: Key, photo: Photo): void;
  onLost(): void;
}

const CAP = 1.75;
/** how long it takes to fly into a letter */
const FLY = 0.95;
const SKIPS = ["click", "keydown", "wheel", "touchmove"] as const;

export async function mountHero({ host, stage, surface, hello, spots, made, light, by, intro, onFilm, onNight, onPick, onOpen, onMoment, onPhoto, onLost }: Options) {
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  host.append(canvas);
  let wide = canvas.clientWidth;
  let high = canvas.clientHeight;
  let renderer: WebGLRenderer;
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
  let pointer: ReturnType<typeof watchPointer> | undefined;
  let flying: boolean | null = null;
  let dark: boolean | null = null;
  let room = "";
  let deep = -1;
  let wrote = -1;
  let writing = false;
  /** 0 to 1 on the way into a letter that was chosen, and how it was chosen */
  let opening = 0;
  let byKeyboard = false;
  let watched = false;
  /** was it, last frame? A skip lands between two of them */
  let playing = false;
  /** the toys that have not had their picture taken, and when to take the next:
   *  one every quarter of a second in which nothing else is going on */
  const shy: Key[] = still ? [] : [...KEYS];
  let calm = 0;
  const pace = keepPace((level) => {
    if (level > 1) return hero.ease(level);
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25));
    hero.fit(wide, high);
  });

  /* ── what the page is told ── */
  const place = () => {
    const [x, y] = hero.greeting();
    hello.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translateY(-100%)`;
    for (const [what, el] of spots) {
      const box = hero.outline(what);
      el.style.transform = `translate3d(${box.x.toFixed(1)}px, ${box.y.toFixed(1)}px, 0)`;
    }
  };
  /** taken with the camera at rest: on the way in they are other sizes */
  const measure = () => {
    const air = hero.air();
    stage.style.setProperty("--air", `${Math.round(air.high)}px`);
    hero.now.wide = hello.offsetWidth / air.unit;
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
    if (now.wrote !== wrote) hello.style.setProperty("--wrote", (wrote = now.wrote).toFixed(3));
    if (now.intro !== writing) stage.toggleAttribute("data-writing", (writing = now.intro));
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
  /** with no loop running, a change is one new picture */
  const redraw = () => {
    settle();
    draw(0);
  };

  /* ── choosing ── */
  const pick = (k: Key | null) => {
    if (k === hero.now.pick) return;
    hero.now.pick = k;
    onPick(k);
    if (still) redraw();
    if (k !== "dot" || watched) return;
    watched = true;
    onMoment("stop");
  };
  const fly = (far: number) => {
    opening = far;
    stage.toggleAttribute("data-opening", far > 0);
  };
  const open = (k: Key, keyed: boolean) => {
    if (still) return onOpen(k, keyed);
    if (opening) return;
    hero.now.into = k;
    fly(1e-4);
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
    hero.now.night = +hero.now.wantNight;
    t += 1;
    redraw();
  };

  const skip = (e: Event) => {
    if (!hero.now.intro || (e as KeyboardEvent).metaKey) return;
    hero.skip();
    pointer?.spend(e);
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
        fly(0);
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
    pointer?.follow(!playing && now.dive < 0.1);
    if (now.dive > 0.1 && !opening) pick(null);
    if (now.intro || now.pick || now.night > 0.01) calm = t + 0.4;
    else if (shy.length && t > calm) {
      calm = t + 0.25;
      const k = shy.shift()!;
      onPhoto(k, hero.photograph(k));
    }
    now.look.x = near(now.look.x, pointer?.look.x ?? 0, 3.7, dt);
    now.look.y = near(now.look.y, pointer?.look.y ?? 0, 3.7, dt);
    draw(dt);
    if (playing && !now.intro) {
      playing = false;
      measure();
      if (down < 0.05) onMoment("hello");
    }
    if (!now.intro) pace.frame(delta);
  };
  const run = (go: boolean) => {
    if (go === running || still) return;
    running = go;
    if (go) return void gsap.ticker.add(tick);
    gsap.ticker.remove(tick);
    /* scrolled away half way in: it is not to carry on when they come back */
    if (opening) fly(0);
    hero.now.into = "J";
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
      for (let i = 2; i <= pace.level(); i++) hero.ease(i);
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

  let gone = false;
  const dispose = () => {
    gone = true;
    gsap.ticker.remove(tick);
    seen.disconnect();
    size.disconnect();
    canvas.removeEventListener("webglcontextlost", lost);
    pointer?.stop();
    for (const type of SKIPS) window.removeEventListener(type, skip, { capture: true });
    document.removeEventListener("visibilitychange", hide);
    stage.style.removeProperty("--dive");
    stage.removeAttribute("data-deep");
    stage.removeAttribute("data-opening");
    stage.removeAttribute("data-writing");
    hero.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
  };

  await hero.ready(by);
  playing = !still && intro();
  if (!playing) {
    hero.skip();
    settle();
    draw(0);
  }
  measure();
  /* the words are another length once they are in their own lettering */
  void document.fonts.load("1em Shrikhand").then(() => gone || measure());

  return {
    start() {
      canvas.addEventListener("webglcontextlost", lost);
      pointer = watchPointer({ stage, canvas, still, scene: () => hero, onPick: pick, onUse: use });
      size.observe(canvas);
      draw(0);
      if (still) return;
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
