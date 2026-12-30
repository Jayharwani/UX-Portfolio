import { frame, roomOn, upright } from "../components/comic/frame";
import { gsap } from "gsap";
import type { WebGLRenderer } from "three";
import type { Made } from "./make.worker";
import { DOWN, TIME, clamp01, near, span, type Pick } from "./motion";
import { keepPace } from "./pace";
import type { Photo } from "./photo";
import { watchPointer } from "./pointer";
import { createRenderer, createScene, type HeroScene, type Spot, type Thing } from "./scene";
import { TOYS, type ToyOf } from "./toys";

/* --------------------------------------------------------------------------
   PUTTING THE HERO ON THE PAGE.

   Scroll, resize, loop, dispose. The scene knows how things move; this knows
   when, and tells the page about it. It runs off gsap's one ticker,
   after Lenis, so the ball and the page are never a frame apart, and it is off
   the ticker completely whenever the hero is not on screen.
   -------------------------------------------------------------------------- */

/** what Pinch might have something to say about */
export type Moment = "hello" | "poke" | "night" | "day" | "push";

interface Options {
  /** the canvas is put in here */
  host: HTMLElement;
  /** hears the pointer, and carries what the stylesheet needs: --cover is the
   *  flat colour over all of it, and --gone how far the words have faded */
  stage: HTMLElement;
  /** scrolls out of sight at exactly the point the ball is on the lens */
  surface: HTMLElement;
  /** pinned above the J */
  hello: HTMLElement;
  /** the real buttons, laid over the switch, Pinch and Jay */
  spots: Map<Spot, HTMLElement>;
  /** what it says on the front of the stage, one under each thing */
  signs: HTMLElement[];
  /** the number that counts up as the plane flies. It says where to stop */
  far: HTMLElement;
  made: Made;
  light: boolean;
  /** the moment, on performance.now(), after which nothing optional is waited for */
  by: number;
  /** asked at the last moment: somebody may have pressed something by then */
  intro(): boolean;
  onFilm(flying: boolean): void;
  onNight(night: boolean): void;
  /** the ball has been pushed: down we go */
  onGo(): void;
  onMoment(m: Moment): void;
  /** each of the chapters' toys, once, soon after the intro */
  onPhoto(k: ToyOf, photo: Photo): void;
  /** the screen has been turned round, and this is the other one's scene */
  onTurn(): void;
  onLost(): void;
}

const CAP = 1.75;
/** how many screens of scroll the way down takes */
const SCREENS = 1.6;
/** The words are off the stage before the ball is. Upright they are all there
 *  until this far down, and then they go by themselves: a thumb nudges a page all
 *  the time, and half faded words only look broken. */
const FADED = 0.07;
const NUDGE = 0.053;
/** a letter that was tapped lets go by itself, after this long */
const TAPPED = 2.6;
const SKIPS = ["click", "keydown", "wheel", "touchmove"] as const;

export async function mountHero({ host, stage, surface, hello, spots, signs, far, made, light, by, intro, onFilm, onNight, onGo, onMoment, onPhoto, onTurn, onLost }: Options) {
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  host.append(canvas);
  let wide = canvas.clientWidth;
  let high = canvas.clientHeight;
  let room = roomOn(stage);
  let renderer: WebGLRenderer;
  let hero: HeroScene;
  try {
    renderer = createRenderer(canvas);
    renderer.setPixelRatio(Math.min(devicePixelRatio, CAP));
    hero = createScene(renderer, made, { width: wide, height: high, room, light, still });
  } catch (e) {
    canvas.remove();
    throw e;
  }

  let t = 0;
  let running = false;
  let pointer: ReturnType<typeof watchPointer> | undefined;
  let flying: boolean | null = null;
  let dark: boolean | null = null;
  let gone = -1;
  let cover = -1;
  let wrote = -1;
  let shown = "";
  const trip = Number(far.dataset.to);
  /** Written into, and not replaced: a new piece of text would have the
   *  browser go over every style on the page, sixty times a second */
  const count = far.firstChild as Text;
  /** half of how much room each sign takes up */
  let halves: number[] = [];
  let letGo = 0;
  let watched = false;
  /** was it, last frame? A skip lands between two of them */
  let playing = false;
  /** the chapters' toys that have not had their picture taken, and when to take
   *  the next step of that: only while nothing else is going on */
  const shy = still ? [] : (Object.keys(TOYS) as ToyOf[]);
  let calm = 0;
  const pace = keepPace((level) => {
    if (level > 1) return hero.ease(level);
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25));
    hero.fit(wide, high, room);
  });

  /* ── what the page is told ── */
  const place = () => {
    const [x, y] = hero.greeting();
    hello.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translateY(-100%)`;
    for (const [what, el] of spots) {
      const box = hero.outline(what);
      el.style.transform = `translate3d(${box.x.toFixed(1)}px, ${box.y.toFixed(1)}px, 0)`;
    }
    /* upright they are a list, and the stylesheet's business */
    signs.forEach((el, i) => {
      if (hero.tall) return void (el.style.transform = "");
      const [sx, sy] = hero.sign(el.dataset.sign as Pick);
      const at = Math.min(wide - halves[i], Math.max(halves[i], sx));
      el.style.transform = `translate3d(${at.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translateX(-50%)`;
    });
  };
  /** taken with the camera at rest: on the way in they are other sizes */
  const measure = () => {
    stage.style.setProperty("--air", `${Math.round(hero.air())}px`);
    const { unit, lift } = frame(wide, high, room);
    stage.style.setProperty("--unit", `${unit.toFixed(2)}px`);
    stage.style.setProperty("--lift", `${(unit * lift).toFixed(2)}px`);
    hero.now.wide = hello.offsetWidth;
    halves = signs.map((el) => el.offsetWidth / 2 + 20);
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
    const night = now.night > 0.42 && now.dive < 0.1;
    if (night !== dark) onNight((dark = night));
    const goal = +(now.dive > NUDGE);
    const faded = !hero.tall ? span(now.dive, 0, FADED) : Math.abs(goal - gone) < 0.02 ? goal : near(Math.max(0, gone), goal, 16, now.dt);
    if (faded !== gone) {
      stage.style.setProperty("--gone", (gone = faded).toFixed(4));
      stage.toggleAttribute("data-gone", gone === 1);
    }
    /* the ball is as big as the screen at both ends, and what is over it then
       is the exact colour of the first chapter */
    const over = now.intro ? 1 - span(now.clock, 0.02, 0.16) : span(now.dive, DOWN.lens - 0.003, DOWN.lens + 0.015);
    if (over !== cover) stage.style.setProperty("--cover", (cover = over).toFixed(3));
    if (now.wrote !== wrote) hello.style.setProperty("--wrote", (wrote = now.wrote).toFixed(3));
    const km = Math.round(now.trip * trip).toLocaleString("en-US");
    if (km !== shown) count.data = shown = km;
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
  const pick = (what: Pick | null) => {
    if (what === hero.now.pick) return;
    hero.now.pick = what;
    if (still) redraw();
    if (what !== "dot" || watched) return;
    watched = true;
    onMoment("push");
  };
  const use = (what: Thing, { touch }: { touch: boolean }) => {
    if (what === "dot") return onGo();
    if (what === "switch") {
      const night = (hero.now.wantNight = !hero.now.wantNight);
      onMoment(night ? "night" : "day");
    } else if (what === "pinch") {
      hero.poke(t);
      onMoment("poke");
    } else if (what === "jay") {
      if (!still) {
        hero.play();
        hero.poke(t);
      }
    } else if (!still) {
      hero.press(what);
      /* a finger cannot hover, so a tap is all of it */
      if (touch) {
        pick(what);
        letGo = t + TAPPED;
      }
    }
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
  /** The scroll is already smoothed, by Lenis or by the finger. Smoothing it
   *  again here would leave the ball behind the page it is on. */
  const depth = () => clamp01(window.scrollY / (high * SCREENS));
  const tick = (_: number, delta: number) => {
    const { now } = hero;
    const dt = clamp01((delta / 1000) * 30) / 30;
    t += dt;
    const down = depth();
    if (down > 0.004) hero.skip();
    now.dive = down;
    pointer?.follow(!playing && !down);
    if (down || (letGo && t > letGo)) {
      letGo = 0;
      pick(null);
    }
    if (now.intro || now.pick || down || now.night > 0.01) calm = t + 0.4;
    else if (shy.length && t > calm) {
      calm = t + 0.2;
      const photo = hero.photograph(shy[0]);
      if (photo) onPhoto(shy.shift()!, photo);
    }
    now.look.x = near(now.look.x, down ? 0 : (pointer?.look.x ?? 0), 3.7, dt);
    now.look.y = near(now.look.y, down ? 0 : (pointer?.look.y ?? 0), 3.7, dt);
    draw(dt);
    if (playing && !now.intro) {
      playing = false;
      measure();
      if (!down) onMoment("hello");
    }
    if (!now.intro) pace.frame(delta);
  };
  const run = (go: boolean) => {
    if (go === running || still) return;
    running = go;
    if (go) return void gsap.ticker.add(tick);
    gsap.ticker.remove(tick);
    /* whatever is left on screen is what the page is standing on now */
    hero.now.dive = depth();
    draw(0);
  };

  /** Turning a phone round is a different picture, with other letters. Any other
   *  change of size is the same one from a little further off. */
  const resize = () => {
    if (upright() !== hero.tall) return onTurn();
    if (canvas.clientWidth === wide && canvas.clientHeight === high) return;
    [wide, high] = [canvas.clientWidth, canvas.clientHeight];
    if (!wide || !high) return;
    room = roomOn(stage);
    hero.fit(wide, high, room);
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

  let over = false;
  const dispose = () => {
    over = true;
    gsap.ticker.remove(tick);
    seen.disconnect();
    size.disconnect();
    canvas.removeEventListener("webglcontextlost", lost);
    pointer?.stop();
    for (const type of SKIPS) window.removeEventListener(type, skip, { capture: true });
    document.removeEventListener("visibilitychange", hide);
    for (const name of ["--gone", "--cover", "--air", "--unit", "--lift"]) stage.style.removeProperty(name);
    stage.removeAttribute("data-gone");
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
  /* the words are another size once they are in their own lettering */
  void Promise.all(["Shrikhand", "'Baloo Bhai 2'"].map((face) => document.fonts.load(`600 1em ${face}`))).then(() => {
    if (over) return;
    const { head, foot } = roomOn(stage);
    if (head !== room.head || foot !== room.foot) {
      hero.fit(wide, high, (room = { head, foot }));
      draw(0);
    }
    measure();
  });

  return {
    start() {
      canvas.addEventListener("webglcontextlost", lost);
      pointer = watchPointer({ stage, canvas, still, scene: () => hero, onPick: pick, onUse: use, onMeet: () => hero.play() });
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
