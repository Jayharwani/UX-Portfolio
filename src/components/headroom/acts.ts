import { STEPS } from "./content";
import { Figure } from "./figure";
import { iconText, type IconName } from "./icons";
import { Spring } from "./spring.js";
import type { Pose, SliceSpec, StageLike } from "./stage.js";

/* --------------------------------------------------------------------------
   WHAT THE SHAPE AND THE PHONE DO AT EACH MOMENT.

   A moment is only ever told to begin. The springs do the moving, so it looks
   the same however fast somebody scrolls, and one that is cut short goes to the
   next from wherever it had got to. The numbers after a pose are its stiffness
   and damping. They, and the waits, come from the brief's reference page.
   -------------------------------------------------------------------------- */

export type Scene = "ask" | "screens" | "tools";
type Look = "good" | "low" | "short";

const LOOK: Record<Look, { form: [number, number, number]; color: string; ink: string; bg: string; shade: string }> = {
  good: { form: [1, 0, 0], color: "#00613f", ink: "#fff", bg: "#DDF5E6", shade: "#00322052" },
  low: { form: [0, 1, 0], color: "#ffb938", ink: "#2B1D00", bg: "#FFF1D6", shade: "#6B450045" },
  short: { form: [0, 0, 1], color: "#ff8268", ink: "#330600", bg: "#FFE8E2", shade: "#7A1F0A3D" },
};
/** 1,200 is 48 percent of 2,500. The other piece is a little bigger than its 4 percent, or it could not be seen */
const CUT: SliceSpec[] = [{ share: 0.48, color: "#A6F2C6" }, { share: 0.11, color: "#7BD9A9" }];
/** how the phone stands at each step: ry, rx. The first two are its back */
const POSE = [[-Math.PI - 0.28, 0.06], [-Math.PI + 0.24, 0.04], [0.26, 0.05], [-0.24, 0.05], [0.24, 0.07], [-0.26, 0.05], [0.22, 0.06], [-0.2, 0.05]];
/** which of the app's screens is up at each step */
const SCREEN = [1, 1, 1, 2, 4, 5, 6, 7];

type Tag = [icon: IconName, name: string, value: string];
type Phone = Record<"x" | "y" | "k" | "rx" | "ry" | "lx" | "ly" | "z" | "s" | "tilt", Spring>;
const { PI, abs, cos, sin, max, min } = Math;

/** everything a moment writes to */
function parts(root: HTMLElement) {
  const one = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const all = <T extends HTMLElement>(s: string) => [...root.querySelectorAll<T>(s)];
  return {
    beats: all(".beats > div"),
    cta: all<HTMLAnchorElement>(".cta a"),
    facts: one(".facts"),
    left: all(".col.l > div"),
    right: all(".col.r > div"),
    count: one(".count"),
    dots: all<HTMLButtonElement>(".dots button"),
    dev: one(".dev"),
    app: one(".dev .app"),
    sum: one(".dev .s5 .sum"),
    old: one(".old"),
    ten: all(".old .n"),
    screens: one("#screens"),
    tools: one("#tools"),
    slab: one(".slab"),
    shade: one(".shade"),
    tags: one(".tags"),
    cap: one(".num .cap"),
  };
}

export class Acts {
  stage!: StageLike;
  scene: Scene | "" = "";
  /** the width, and the height that is always there. `eye` is how far off the camera is */
  W = 0;
  H = 0;
  eye = 1;
  wide = true;
  /** where the shape is on a narrow screen: how big, and its middle. First with
   *  the buttons under it, and then without them */
  room = [{ d: 0, y: 0 }, { d: 0, y: 0 }];
  /** the size of the phone at the end, where the app is 1 */
  end = 0.8;
  /** the shape is somewhere in front of the phone, and the phone is somewhere on the screen */
  readonly phone = Object.fromEntries(
    Object.entries({ x: 0, y: 0, k: 1, rx: 0, ry: POSE[0][0], lx: 195, ly: 250, z: 70, s: 0.01, tilt: 0 }).map(([k, v]) => [k, new Spring(v, 90, 0.82)]),
  ) as Phone;
  cuts: SliceSpec[] = [];

  private beatNow = -1;
  private stepNow = -1;
  private tight = 0;
  private cap = 22;
  private clocks: number[] = [];
  private number: Figure;
  private at: ReturnType<typeof parts>;

  constructor(root: HTMLElement) {
    this.at = parts(root);
    this.number = new Figure(root.querySelector<HTMLElement>(".num")!, this.later);
  }

  private later = (f: () => void, ms: number) => void this.clocks.push(window.setTimeout(f, Spring.still ? 0 : ms));
  /** drops whatever was still about to happen */
  calm() {
    this.clocks.forEach(clearTimeout);
    this.clocks = [];
  }
  /** the next moment is to be begun from nothing, whichever it is */
  forget() {
    this.beatNow = this.stepNow = -1;
  }
  private go(to: Partial<Record<keyof Phone, number>>, k = 120, z = 0.8) {
    for (const [name, v] of Object.entries(to)) this.phone[name as keyof Phone].to(v, k, z);
    this.stage.wake();
  }
  place(x: number, y: number, k: number) {
    for (const [name, v] of Object.entries({ x, y, k })) this.phone[name as keyof Phone].set(v);
  }

  /* ---------- once a frame ---------- */

  /** The phone, and the shape at its point in front of it, turned with it. */
  before = () => {
    const { phone: d, stage } = this;
    const { p, f } = stage;
    /* they turn over only when the grid is there */
    if (f) {
      const ready = f.want && f.open.v > 0.92;
      f.turn.to(ready ? 1 : 0, ready ? 4 : 14, 1);
    }
    const k = d.k.v;
    const a = d.rx.v + p.ty.v * 0.12;
    const b = d.ry.v + p.tx.v * 0.12;
    const [x, y, z] = [(d.lx.v - 195) * k, (d.ly.v - 422) * k, d.z.v * k];
    const [x1, z1] = [x * cos(b) + z * sin(b), z * cos(b) - x * sin(b)];
    this.at.dev.style.transform = `translate3d(${d.x.v}px,${d.y.v}px,0) rotateX(${a}rad) rotateY(${b}rad) scale(${k})`;
    if (this.scene !== "screens") return;
    const near = y * sin(a) + z1 * cos(a);
    p.x.set(d.x.v + x1);
    /* the phone slides with its section and the camera does not, so what is
       nearer to it than the page would slide a little further than the phone */
    p.y.set(d.y.v + y * cos(a) - z1 * sin(a) - (stage.oy * near) / this.eye);
    p.z.set(near);
    p.s.set(cos(b) < 0.1 ? 0.001 : d.s.v * k);
    p.rx.set(-a + d.tilt.v);
    p.ry.set(b);
  };

  /** The number lies on the shape, the shadow under it, the names on its pieces. */
  after = () => {
    const { p, oy, slices } = this.stage;
    const s = p.s.v;
    const k = s / 1.036;
    const y = p.y.v + oy;
    const { style } = this.number.el;
    const cap = Math.round(max(22, min(13 / max(k, 0.01), 32)) * 4) / 4;
    if (cap !== this.cap) this.at.cap.style.fontSize = `${(this.cap = cap)}px`;
    style.transform = `translate3d(${p.x.v}px,${y}px,${p.z.v}px) rotateX(${-p.rx.v - p.ty.v}rad) rotateY(${p.ry.v + p.tx.v}rad) translateZ(${56 * s}px) scale(${max(0.01, k)})`;
    const { shade, tags } = this.at;
    shade.style.transform = `translate(${p.x.v}px,${y + s * (118 + 62 * cos(p.rx.v))}px) scale(${max(0.001, s)})`;
    shade.style.opacity = s > 0.16 ? "1" : "0";
    [...tags.children].forEach((tag, i) => {
      const at = slices[i]?.at;
      if (!at) return;
      /* a name is never smaller than 14px. The small piece cannot hold that when
         the shape is small, so there it goes beside it */
      const bare = tag.classList.contains("bare");
      const beside = i > 0 && !bare && s < 1.02;
      tag.classList.toggle("beside", beside);
      const size = beside ? 1 : max(bare ? 0.5 : 0.78, min(1.2, s / 1.1));
      (tag as HTMLElement).style.transform = `translate(${at[0] + (beside ? 50 * s + 10 : 0)}px,${at[1]}px) scale(${size})`;
    });
  };

  /* ---------- the shape ---------- */

  private dress(look: Look, now?: boolean) {
    const { form, color, ink, shade } = LOOK[look];
    const [w0, w1, w2] = form;
    if (now) this.stage.jump({ w0, w1, w2 });
    else this.stage.move({ w0, w1, w2 }, 200, 0.7);
    this.stage.color(color, now);
    this.number.el.style.color = ink;
    this.at.shade.style.setProperty("--shade", shade);
  }
  private slice(list: SliceSpec[]) {
    this.cuts = list;
    this.stage.setSlices(list);
  }
  /** its pieces slide out */
  private open(names: Tag[], out: number, lift: number) {
    const { stage } = this;
    const { tags } = this.at;
    this.slice(CUT);
    stage.slices.forEach((s) => s.size.set(1));
    tags.innerHTML = names.map(([icon, name, value], i) => `<div class="tag ${i ? "mini" : ""} ${name ? "" : "bare"}">${iconText(icon, true)}<span>${name}</span><b>${value}</b></div>`).join("");
    stage.jump({ close: 0 });
    stage.move({ cut: 1 }, 240, 1);
    CUT.forEach((_, i) =>
      this.later(() => {
        const s = this.stage.slices[i];
        s?.out.to(out, 130, 0.66);
        s?.lift.to(lift, 130, 0.66);
        tags.children[i]?.classList.add("on");
        this.stage.wake();
      }, 60 + i * 120),
    );
  }
  /** they go back, and it is whole again */
  private shut(now?: boolean) {
    this.at.tags.innerHTML = "";
    const end = () => {
      this.slice([]);
      this.stage.jump({ close: 1, cut: 0 });
    };
    if (now || !this.stage.slices.length) return end();
    this.stage.slices.forEach((s) => s.size.to(0, 240, 1));
    this.stage.move({ close: 1, cut: 0 }, 50, 1);
    this.later(end, 700);
  }

  /* ---------- the question ---------- */

  /** below the screen, on its back, waiting to come up */
  under() {
    this.stage.jump({ x: this.wide ? this.W * 0.735 : this.W / 2, y: this.H * 0.9, s: 0.2, rx: -1.2, rz: -2.2 });
  }

  beat(n: number) {
    const was = this.beatNow;
    if (n === was) return;
    this.beatNow = n;
    this.calm();
    const { W, H, wide, room, number, stage, at } = this;
    at.beats.forEach((d, i) => d.classList.toggle("on", i === n));
    at.cta.forEach((a) => (a.tabIndex = n ? -1 : 0));
    at.facts.style.opacity = n ? "0" : "1";
    const x = wide ? W * 0.735 : W / 2;
    const free = room[min(n, 1)];
    const y = wide ? H * 0.5 : free.y;
    const s = (wide ? min(H * 0.7, W * 0.4) : free.d) / 334;
    const facing: Pose = { x, y, rx: -0.2, ry: wide ? -0.14 : 0.05 };
    if (n < 2) {
      if (was === 2) this.shut();
      this.dress("good", was < 0);
      stage.move({ ...facing, s: s * (n ? 1.05 : 1) }, 70, 0.74);
      stage.move({ rz: n * 0.7 }, 26, 0.8);
      if (was < 0) number.roll(2500, "in your account", 650);
      else this.later(() => number.show(2500, "in your account"), was === 2 ? 350 : 0);
    } else if (n === 2) {
      if (was < 0) this.dress("good", true);
      number.hide();
      stage.move({ x: x - W * (wide ? 0.02 : 0.045), y, s: s * 0.84, rx: -0.62, ry: 0 }, 60, 0.84);
      stage.move({ rz: 0.2 }, 20, 1);
      this.open([["home", "Rent", "$1,200"], ["receipt_long", "Wifi, phone", "$105"]], 62, 60);
    } else {
      if (was < 0) this.dress("good", true);
      this.shut(was !== 2);
      stage.move({ ...facing, s }, 60, 0.76);
      stage.move({ rz: 0 }, 18, 0.9);
      this.later(() => number.roll(85, "to spend today", 60), was === 2 ? 480 : 0);
    }
  }

  /* ---------- the screens ---------- */

  step(n: number) {
    const was = this.stepNow;
    if (n === was) return;
    this.stepNow = n;
    this.calm();
    const { at, number, stage } = this;
    for (const side of [at.left, at.right]) side.forEach((d, i) => d.classList.toggle("on", i === n));
    at.dots.forEach((b) => {
      const here = Number(b.dataset.go) === (n === 1 ? 0 : n);
      b.classList.toggle("on", here);
      if (here) b.setAttribute("aria-current", "step");
      else b.removeAttribute("aria-current");
    });
    const [ry, rx] = POSE[n];
    /* a narrow screen has no room for it to turn as far */
    this.go({ ry: this.wide ? ry : ry < -1 ? -PI + (ry + PI) * 0.6 : ry * 0.6, rx }, was < 0 ? 400 : 34, 0.84);
    this.tight = 0;
    if (n !== 4 && n !== 6 && stage.slices.length) this.shut(abs(n - was) > 1);
    at.app.dataset.s = String(SCREEN[n]);
    if (n !== 3) {
      this.flood("good");
      this.dress("good", was < 0);
    }
    if (n < 2) this.oldScreen(n === 1);
    else if (n < 4) {
      this.go({ lx: 195, ly: 256, s: 1.22, z: 80, tilt: -0.12 }, was < 2 ? 46 : 110, 0.74);
      if (n === 3) return;
      if (was < 2) number.roll(85, "to spend today", 420);
      else this.later(() => number.show(85, "to spend today"), was === 4 ? 320 : 0);
      stage.move({ rz: 0 }, 60, 0.8);
    } else if (n === 4 || n === 6) {
      number.hide();
      this.go(n === 4 ? { lx: 195, ly: 168, s: 0.82, z: 74, tilt: -0.42 } : { lx: 195, ly: 132, s: 0.46, z: 60, tilt: -0.42 });
      stage.move({ rz: n === 4 ? 0.15 : 0 }, 60, 0.8);
      this.open([["home", "", ""], ["receipt_long", "", ""]], n === 4 ? 36 : 40, n === 4 ? 20 : 24);
    } else if (n === 5) this.type(was === 4 || was === 6 ? 420 : 60);
    else {
      number.hide();
      this.go({ s: 0.01 }, 240, 1);
    }
  }

  /** The old screen: ten numbers are counted, or nine of them have gone. */
  private oldScreen(fallen: boolean) {
    const { count, old, ten } = this.at;
    this.number.hide();
    this.go({ s: 0.01 }, 200, 1);
    old.classList.toggle("drop", fallen);
    ten.forEach((e, i) => {
      e.classList.remove("marked");
      if (fallen) return;
      this.later(() => {
        e.classList.add("marked");
        count.firstChild!.nodeValue = String(i + 1);
      }, 350 + i * 110);
    });
    if (!fallen) count.firstChild!.nodeValue = "0";
  }

  /** 2, then 4, by itself, and the shape is smaller after each. */
  private type(wait: number) {
    const { app, sum } = this.at;
    const { number, stage } = this;
    this.go({ lx: 195, ly: 168, s: 0.8, z: 80, tilt: -0.14 });
    stage.move({ rz: 0 }, 60, 0.8);
    number.hide();
    this.later(() => number.show(85, "left today"), wait);
    sum.firstChild!.nodeValue = "$0";
    app.querySelectorAll(".hit").forEach((k) => k.classList.remove("hit"));
    ([["2", 2, 83], ["4", 24, 61]] as const).forEach(([key, typed, left], i) =>
      this.later(() => {
        const pressed = app.querySelector(`[data-k="${key}"]`)!;
        pressed.classList.add("hit");
        this.later(() => pressed.classList.remove("hit"), 260);
        sum.firstChild!.nodeValue = `$${typed}`;
        number.show(left, "left today");
        this.go({ s: 0.8 - 0.07 * (i + 1) }, 260, 0.5);
        this.stage.move({ rz: -0.14 * (i + 1) }, 260, 0.6);
      }, 900 + i * 520),
    );
  }

  private flood(look: Look) {
    this.at.app.style.setProperty("--st", LOOK[look].bg);
    this.at.screens.style.setProperty("--bg", look === "good" ? "#F6FBF5" : LOOK[look].bg);
  }
  /** Low, then short, inside one step. `through` is how much of it has gone by. */
  squeeze(through: number) {
    const now = through < 0.5 ? 1 : 2;
    if (now === this.tight) return;
    this.tight = now;
    const look = now === 1 ? "low" : "short";
    this.at.app.dataset.s = String(now + 1);
    this.flood(look);
    this.dress(look);
    this.number.show(now === 1 ? 12 : 205, now === 1 ? "to spend today" : "short");
    this.stage.move({ rz: now * 0.5 }, 60, 0.7);
  }

  /* ---------- the real app ---------- */

  real() {
    const { stage, end } = this;
    const { slab, tools } = this.at;
    const [r, t] = [slab.getBoundingClientRect(), tools.getBoundingClientRect()];
    this.shut(true);
    this.dress("good", true);
    stage.jump({ x: r.left + r.width / 2, y: r.top - t.top + 252 * end, z: 0, rx: -0.2, ry: -0.1, rz: -0.6, s: 0.01 });
    if (slab.querySelector("iframe")) return this.number.hide();
    stage.move({ s: 1.16 * end }, 70, 0.7);
    stage.move({ rz: 0 }, 40, 0.8);
    this.number.roll(85, "to spend today", 300);
  }
  /** makes way for the app */
  leave() {
    this.calm();
    this.number.hide();
    this.stage.move({ s: 0.01 }, 260, 1);
  }
}

export const last = STEPS.length - 1;
