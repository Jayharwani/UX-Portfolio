import { gsap } from "gsap";
import { createSea } from "../../lib/sea";

/* --------------------------------------------------------------------------
   WHAT FLOATS ON IT.

   Puts a boat, and optionally some lettering, on a sea and keeps them there.
   The boat sits at whatever height the water is underneath it and leans with
   the slope, so nothing about its rocking is animated: it is where the wave
   puts it. Lettering stands where it was set until the water gets to it, then
   floats off, and drops back into place when the water goes down again.

   Three things move the water: the cursor, a press, and `rise`, which is how
   far the reader has scrolled. Everything runs off gsap's one ticker, and only
   while the scene is on screen.
   -------------------------------------------------------------------------- */

/** how far down the boat its waterline is, as a share of its width */
const DRAUGHT = 0.555;

type Parts = {
  stage: HTMLElement;
  canvas: HTMLCanvasElement;
  boat: HTMLElement;
  letters?: HTMLElement[];
  /** 0 with the sea at rest, 1 with it over the top of the stage */
  rise?: () => number;
};
type Letter = { el: HTMLElement; box: HTMLElement; x: number; foot: number; tall: number; y: number; v: number; r: number };

const clamp = (n: number, lo: number, hi: number) => Math.min(Math.max(n, lo), hi);
const ease = (p: number) => p * p * (3 - 2 * p);

export type Afloat = ReturnType<typeof afloat>;

export function afloat({ stage, canvas, boat, letters = [], rise }: Parts) {
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const sea = createSea(canvas);
  const set: Letter[] = letters.map((el) => ({ el, box: el.parentElement!, x: 0, foot: 0, tall: 0, y: 0, v: 0, r: 0 }));
  /** tide: 0 with no sea at all, 1 with it in. held: the boat is in the air
   *  and somebody else is saying where */
  const state = { tide: 1, held: false, heldY: 0, heldR: 0 };
  let w = 0;
  let h = 0;
  let wide = 0;
  let rest = 0;
  const b = { x: 0, vx: 0, y: 0, vy: 0, r: 0, vr: 0, air: false, aim: 0 };
  let last = { x: 0, y: 0, t: 0 };

  const level = () => {
    const up = rise ? ease(clamp(rise(), 0, 1)) : 0;
    return rest + (-110 - rest) * up + (1 - state.tide) * (h - rest + 90);
  };

  const place = () => {
    boat.style.transform = `translate3d(${(b.x - wide / 2).toFixed(2)}px, ${(b.y - wide * DRAUGHT).toFixed(2)}px, 0) rotate(${b.r.toFixed(3)}deg)`;
  };

  const measure = () => {
    w = stage.clientWidth;
    h = stage.clientHeight;
    wide = boat.offsetWidth;
    rest = h * (1 - parseFloat(getComputedStyle(stage).getPropertyValue("--sea-h")) / 100);
    sea.resize(w, h);
    sea.level = level();
    for (const l of set) {
      const line = l.box.offsetParent as HTMLElement;
      l.x = line.offsetLeft + l.box.offsetLeft + l.box.offsetWidth / 2;
      l.tall = l.box.offsetHeight;
      l.foot = line.offsetTop + l.box.offsetTop + l.tall * 0.84;
    }
    b.x = w / 2 + b.aim;
    if (!b.air && !state.held) b.y = sea.surface(b.x);
    if (still) sea.draw();
    place();
  };

  const float = (dt: number) => {
    const goal = w / 2 + b.aim;
    b.vx += ((goal - b.x) * 5.5 - b.vx * 3.6) * dt;
    b.x += b.vx * dt;
    const arm = wide * 0.3;
    const under = (sea.surface(b.x - arm) + sea.surface(b.x) + sea.surface(b.x + arm)) / 3;
    if (b.air) {
      b.vy += 2600 * dt;
      b.y += b.vy * dt;
      if (b.vy > 0 && b.y > under) {
        b.air = false;
        sea.splash(b.x, clamp(b.vy * 0.75, 200, 900), 12, wide * 0.32);
        b.vy *= 0.35;
      }
    } else {
      b.vy += ((under - b.y) * 120 - b.vy * 11) * dt;
      b.y += b.vy * dt;
    }
    /* moving stirs the water, and the bow lifts the way it is going */
    if (Math.abs(b.vx) > 40 && !b.air) sea.push(b.x + Math.sign(b.vx) * wide * 0.42, Math.abs(b.vx) * 0.14, 40);
    const lean = (Math.atan2(sea.surface(b.x + arm) - sea.surface(b.x - arm), arm * 2) * 180) / Math.PI - b.vx * 0.012;
    b.vr += ((lean - b.r) * 60 - b.vr * 7) * dt;
    b.r += b.vr * dt;
  };

  const spell = (dt: number, time: number) => {
    set.forEach((l, i) => {
      const goal = Math.min(0, sea.surface(l.x) + l.tall * 0.24 - l.foot);
      l.v += ((goal - l.y) * 95 - l.v * 9.5) * dt;
      l.y += l.v * dt;
      const loose = clamp(-goal / 60, 0, 1);
      l.r += (loose * Math.sin(time * 1.5 + i * 1.9) * 13 - l.r) * Math.min(1, dt * 7);
      l.el.style.transform = Math.abs(l.y) + Math.abs(l.r) < 0.05 ? "" : `translate3d(0, ${l.y.toFixed(2)}px, 0) rotate(${l.r.toFixed(2)}deg)`;
    });
  };

  const tick = (time: number, delta: number) => {
    const dt = Math.min(delta / 1000, 1 / 30);
    const was = sea.level;
    sea.level = level();
    /* water that is moving bodily is never flat */
    const rush = clamp(Math.abs(sea.level - was), 0, 40);
    if (rush > 0.6) sea.push(((time * 0.71) % 1) * w, rush * clamp(w / 240, 2.2, 6), 90);
    sea.step(dt);
    if (state.held) {
      b.y = state.heldY;
      b.r = state.heldR;
      b.vy = 0;
    } else float(dt);
    place();
    spell(dt, time);
    sea.draw();
  };

  const move = (e: PointerEvent) => {
    const box = stage.getBoundingClientRect();
    const x = e.clientX - box.left;
    const y = e.clientY - box.top;
    if (e.pointerType === "mouse") b.aim = clamp((x / w - 0.5) * 0.5, -0.24, 0.24) * w;
    const near = Math.abs(y - sea.surface(x)) < 80 && e.timeStamp - last.t < 120;
    if (near) sea.push(x, clamp((last.y - y) * 9 + Math.abs(x - last.x) * 2.4, -300, 300), 44);
    last = { x, y, t: e.timeStamp };
  };
  const press = (e: PointerEvent) => {
    const box = stage.getBoundingClientRect();
    const x = e.clientX - box.left;
    if (e.clientY - box.top < sea.surface(x) - 20) return;
    sea.splash(x, 420, 7, 26);
    if (e.pointerType !== "mouse") b.aim = clamp(x / w - 0.5, -0.16, 0.16) * w;
  };
  const hop = (e: Event) => {
    const l = set.find((it) => it.el === e.currentTarget);
    if (l && l.y > -4) l.v -= 520;
  };

  const size = new ResizeObserver(measure);
  size.observe(stage);
  void document.fonts?.ready.then(measure);
  measure();

  let on = false;
  const run = (go: boolean) => {
    if (go === on || still) return;
    on = go;
    if (go) gsap.ticker.add(tick);
    else gsap.ticker.remove(tick);
  };
  const io = new IntersectionObserver(([e]) => run(e.isIntersecting));
  io.observe(stage);
  if (!still) {
    stage.addEventListener("pointermove", move, { passive: true });
    stage.addEventListener("pointerdown", press, { passive: true });
    for (const l of set) l.el.addEventListener("pointerenter", hop);
  }

  return {
    state,
    middle: () => h / 2 + wide * (DRAUGHT - 0.333),
    /** throws the boat upwards; it comes down on its own and splashes */
    toss(power: number) {
      if (still || b.air) return;
      state.held = false;
      b.air = true;
      b.vy = -power;
    },
    stop() {
      run(false);
      io.disconnect();
      size.disconnect();
      stage.removeEventListener("pointermove", move);
      stage.removeEventListener("pointerdown", press);
      for (const l of set) l.el.removeEventListener("pointerenter", hop);
    },
  };
}
