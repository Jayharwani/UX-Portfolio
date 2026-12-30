import { frame, roomOn, upright } from "../components/comic/frame";
import { gsap } from "gsap";
import type { WebGLRenderer } from "three";
import { setCoat } from "./kit";
import type { Made } from "./make.worker";
import { TIME, clamp01, near, span, type Pick } from "./motion";
import { keepPace } from "./pace";
import type { Photo } from "./photo";
import { watchPointer } from "./pointer";
import { makeRoll } from "./roll";
import { createRenderer, createScene, type HeroScene, type Spot, type Thing } from "./scene";
import type { Studio, ToyOf } from "./toys";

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
  /** as long as the whole way down: once it is out of sight there is nothing left
   *  to draw */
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
  /** how many pixels of scroll the whole way down takes */
  travel(): number;
  /** where the first chapter is showing, whenever that changes */
  onHole(hole: HeroScene["hole"]): void;
  /** the ball has been pushed: down we go */
  onGo(): void;
  onMoment(m: Moment): void;
  /** each of the chapters' toys, once, soon after the intro */
  onPhoto(k: ToyOf, photo: Photo): void;
  /** nothing is going on: true if the page had something of its own to do */
  onCalm(): boolean;
  /** the screen has been turned round, and this is the other one's scene */
  onTurn(): void;
  onLost(): void;
}

const CAP = 1.75;
/** The words are off the stage before the ball is. Upright they are all there
 *  until this far down, and then they go by themselves: a thumb nudges a page all
 *  the time, and half faded words only look broken. */
const FADED = 0.05;
const NUDGE = 0.028;
/** how long the first chapter takes to open for somebody who asked for the work */
const LEAP = 1.15;
/** a letter that was tapped lets go by itself, after this long */
const TAPPED = 2.6;
const SKIPS = ["click", "keydown", "wheel", "touchmove"] as const;

export async function mountHero({ host, stage, surface, hello, spots, signs, far, made, light, by, intro, travel, onHole, onFilm, onNight, onGo, onMoment, onPhoto, onCalm, onTurn, onLost }: Options) {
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
    setCoat(true);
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
  let open = -1;
  /** seconds since somebody asked for the work */
  let leapt = -1;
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
  /** Where the chapters' toys have their pictures taken, and when to take the next
   *  step of that: only while nothing else is going on, and not sent for until
   *  the first time that is so */
  let studio: Studio | "sent for" | null = null;
  let calm = 0;
  /** returns how many seconds to leave it for */
  const develop = () => {
    if (!studio) {
      studio = "sent for";
      import("./toys").then(
        ({ openStudio }) => void (over || (studio = openStudio(renderer, hero.scene, hero.fine))),
        () => {},
      );
    }
    if (onCalm()) return 0.1;
    const cut = studio !== "sent for" && studio();
    if (cut) onPhoto(cut.key, cut.photo);
    return 0.2;
  };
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
    /* the ball fills the screen to begin with, and what is over it then is its
       exact colour */
    const over = now.intro ? 1 - span(now.clock, 0.02, 0.16) : 0;
    if (over !== cover) stage.style.setProperty("--cover", (cover = over).toFixed(3));
    if (now.wrote !== wrote) hello.style.setProperty("--wrote", (wrote = now.wrote).toFixed(3));
    const km = Math.round(now.trip * trip).toLocaleString("en-US");
    if (km !== shown) count.data = shown = km;
    /* it moves for as long as it is neither shut nor all the way open */
    const { hole } = hero;
    if (hole.open !== open || (open > 0 && open < 1)) onHole(hole);
    open = hole.open;
  };
  const draw = (dt: number) => {
    hero.step(t, dt);
    if (hero.now.dive < 0.1) place();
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
  const goal = () => (still ? 0 : clamp01(window.scrollY / travel()));
  const roll = makeRoll(goal());
  hero.now.dive = roll.at;
  const tick = (_: number, delta: number) => {
    const { now } = hero;
    const dt = clamp01((delta / 1000) * 30) / 30;
    t += dt;
    const to = goal();
    if (to > 0.004) hero.skip();
    /* in real time: a slow machine shows fewer frames, not a slower ride */
    const real = Math.min(0.12, delta / 1000);
    if (leapt >= 0) {
      leapt += real;
      now.leap = Math.min(1, leapt / LEAP);
      if (now.leap === 1) {
        [now.leap, leapt] = [0, -1];
        roll.jump(1);
      }
    } else roll.step(to, window.scrollY > travel() * 1.02, real);
    const been = now.dive;
    const down = (now.dive = leapt >= 0 ? 0 : roll.at);
    /* the first chapter is over all of it, and nobody would see it */
    if (down === 1 && been === 1 && open === 1) return;
    pointer?.follow(!playing && !down);
    if (to || (letGo && t > letGo)) {
      letGo = 0;
      pick(null);
    }
    if (now.intro || now.pick || to || down || now.night > 0.01) calm = t + 0.4;
    else if (t > calm) {
      calm = t + develop();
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
    [hero.now.leap, leapt] = [0, -1];
    roll.jump(goal());
    hero.now.dive = roll.at;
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
    /** Straight to the work. The first chapter opens out of the ball where it
     *  stands, or if that is on its way already it hurries up. The page has to be
     *  sent there in the same breath */
    leap() {
      if (still) return;
      hero.skip();
      if (roll.at > 0.05) roll.hurry();
      else leapt = 0;
    },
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
/** The other end of the page, made of the same toys. Sent for from here, so that it
 *  arrives without another copy of any of this, and the cover does not have to
 *  come in two pieces. */
export const openOffice = () => import("../office/mountNight");
export type MountedHero = Awaited<ReturnType<typeof mountHero>>;
