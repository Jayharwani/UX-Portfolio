/* --------------------------------------------------------------------------
   THE SAME SHAPE WITHOUT 3D.

   It runs the page's springs until three.js is here, is seen if that takes too
   long, and stays if there is no WebGL. It has the same springs and the same
   poses, so the 3D one can take over in the middle of a movement. From the app,
   with the few things added that belong to a page that scrolls.
   -------------------------------------------------------------------------- */
import { edge, HALF, mix, R, Spring, TAU } from "./spring.js";
import type { Pose, Slice, SliceSpec, StageLike } from "./stage.js";

type V3 = [number, number, number];
/** Turns a point the way the 3D stage does: rz first, then ry, then rx. */
function turn([x, y, z]: V3, rx: number, ry: number, rz: number): V3 {
  [x, y] = [x * Math.cos(rz) - y * Math.sin(rz), x * Math.sin(rz) + y * Math.cos(rz)];
  [x, z] = [x * Math.cos(ry) + z * Math.sin(ry), z * Math.cos(ry) - x * Math.sin(ry)];
  return [x, y * Math.cos(rx) - z * Math.sin(rx), y * Math.sin(rx) + z * Math.cos(rx)];
}

// Springs hold linear colour, like three.js, so both stages can share them.
const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toScreen = (c: number) => Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055));
const hex = (c: string) => [1, 3, 5].map((i) => toLinear(parseInt(c.slice(i, i + 2), 16) / 255));
const css = (rgb: number[], k = 1) => `rgb(${rgb.map((c) => toScreen(Math.max(0, Math.min(1, c * k)))).join(",")})`;

const clamp = (n: number) => Math.max(0, Math.min(1, n));
/** Corners are rounded by drawing the outline with a thick line in the same colour. */
const ROUND = 14;

interface FlatSlice extends Slice {
  rgb: number[];
  el: SVGGElement;
}

export class FlatStage implements StageLike {
  p: StageLike["p"];
  slices: FlatSlice[] = [];
  more: Spring[] = [];
  before?: () => void;
  subs: StageLike["subs"] = [];
  oy = 0;
  on = false;
  private gone = false;
  private w = 0;
  private h = 0;
  private last = 0;
  private rest0 = 0;
  private rest1 = TAU;
  private main: SVGGElement;

  constructor(private svg: SVGSVGElement) {
    const start = { x: 0, y: 0, z: 0, s: 0.01, rx: 0, ry: 0, rz: 0, close: 1, cut: 0, w0: 1, w1: 0, w2: 0, tx: 0, ty: 0, r: 0, g: 0, b: 0 };
    this.p = Object.fromEntries(Object.entries(start).map(([k, v]) => [k, new Spring(v, 170, 0.82)])) as StageLike["p"];
    svg.replaceChildren();
    this.main = this.solid();
  }

  /** One group per solid: its side, then its face. */
  private solid(): SVGGElement {
    const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
    g.setAttribute("stroke-linejoin", "round");
    for (let i = 0; i < 2; i++) g.append(document.createElementNS("http://www.w3.org/2000/svg", "path"));
    this.svg.append(g);
    return g;
  }

  color(c: string, now?: boolean) {
    hex(c).forEach((v, i) => {
      const spring = this.p[(["r", "g", "b"] as const)[i]];
      if (now) spring.set(v);
      else spring.to(v, 120, 1);
    });
    this.wake();
  }

  resize(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.wake();
  }

  setSlices(list: SliceSpec[]) {
    while (this.slices.length > list.length) this.slices.pop()!.el.remove();
    let a = TAU / 4 + TAU / 18;
    const total = list.reduce((t, l) => t + l.share, 0);
    list.forEach((l, i) => {
      const s = (this.slices[i] ??= {
        out: new Spring(0, 150, 0.74), lift: new Spring(0, 150, 0.74), dock: new Spring(0, 90, 0.86), size: new Spring(1, 170, 0.8),
        dx: 0, dy: 0, ds: 0.5, a0: 0, a1: 0, rgb: [], el: this.solid(),
      });
      s.rgb = hex(l.color);
      s.a1 = a;
      s.a0 = a -= l.share * TAU;
    });
    this.rest0 = a - (1 - total) * TAU;
    this.rest1 = a;
    this.wake();
  }

  move(pose: Pose, k = 170, z = 0.82) {
    for (const [n, v] of Object.entries(pose)) this.p[n as keyof Pose].to(v, k, z);
    this.wake();
  }
  jump(pose: Pose) {
    for (const [n, v] of Object.entries(pose)) this.p[n as keyof Pose].set(v);
    this.wake();
  }

  wake() {
    if (this.on || this.gone || !this.w) return;
    this.on = true;
    this.last = 0;
    requestAnimationFrame((t) => this.tick(t));
  }

  private tick(t: number) {
    if (this.gone) return;
    const dt = Math.min(0.034, this.last ? (t - this.last) / 1000 : 0.016);
    this.last = t;
    let live = false;
    for (const spring of Object.values(this.p)) live = spring.step(dt) || live;
    for (const s of this.more) live = s.step(dt) || live;
    this.before?.();
    for (const s of this.slices) for (const k of ["out", "lift", "dock", "size"] as const) live = s[k].step(dt) || live;
    this.draw();
    for (const f of this.subs) f();
    if (live) requestAnimationFrame((n) => this.tick(n));
    else this.on = false;
  }

  private project([x, y, z]: V3): [number, number] {
    const eye = this.h / 2 / Math.tan((11 * Math.PI) / 180);
    const k = eye / (eye - z);
    return [this.w / 2 + x * k, this.h / 2 - y * k];
  }

  /** Draws one solid: the outline at a few depths for the side, then the face on top. */
  private paint(el: SVGGElement, outline: [number, number][], place: (v: V3) => V3, scale: number, rgb: number[]) {
    const at = (z: number) => `M${outline.map(([x, y]) => this.project(place([x, y, z])).map((n) => n.toFixed(1)).join(" ")).join("L")}Z`;
    const [side, face] = el.children;
    side.setAttribute("d", [-1, -0.6, -0.2, 0.2, 0.6].map((k) => at(k * HALF * 0.8)).join(""));
    face.setAttribute("d", at(HALF * 0.8));
    for (const [path, colour] of [[side, css(rgb, 0.55)], [face, css(rgb)]] as const) {
      path.setAttribute("fill", colour);
      path.setAttribute("stroke", colour);
      path.setAttribute("stroke-width", String(2 * ROUND * scale));
    }
  }

  draw() {
    const { p } = this;
    const w = [p.w0.v, p.w1.v, p.w2.v];
    const cut = clamp(p.cut.v);
    const close = clamp(p.close.v);
    /** The outline from a0 to a1. A part of the circle also has a corner near the middle. */
    const outline = (a0: number, a1: number, gap: number): [number, number][] => {
      const full = a1 - a0 > TAU - 1e-3;
      const n = Math.max(6, Math.round((a1 - a0) * 26));
      const points: [number, number][] = [];
      const pad = full ? 0 : (gap + ROUND * cut) / (R * 0.8);
      for (let i = 0; i <= n; i++) {
        const a = mix(a0 + pad, a1 - pad, i / n);
        const r = edge(a, w) - ROUND;
        points.push([r * Math.cos(a), r * Math.sin(a)]);
      }
      if (!full) {
        const mid = (a0 + a1) / 2;
        const tip = a1 - a0 < Math.PI ? Math.min(90, (gap + ROUND * cut) / Math.max(0.12, Math.sin((a1 - a0) / 2))) : (gap + ROUND) * cut;
        points.push([tip * Math.cos(mid), tip * Math.sin(mid)]);
      }
      return points;
    };

    const s = Math.max(0.001, p.s.v);
    const [rx, ry, rz] = [p.rx.v + p.ty.v, p.ry.v + p.tx.v, p.rz.v];
    const [mx, my, mz] = [p.x.v - this.w / 2, this.h / 2 - p.y.v - this.oy, p.z.v];
    const open = this.slices.length && close < 0.999;
    const half = ((TAU - (this.rest1 - this.rest0)) / 2) * close;
    this.main.style.display = p.s.v > 0.03 ? "" : "none";
    this.paint(
      this.main,
      open ? outline(this.rest0 - half, this.rest1 + half, 5 * cut * (1 - close)) : outline(0, TAU, 0),
      ([x, y, z]) => {
        const v = turn([x * s, y * s, z * s], rx, ry, rz);
        return [v[0] + mx, v[1] + my, v[2] + mz];
      },
      s,
      [p.r.v, p.g.v, p.b.v]
    );

    for (const q of this.slices) {
      const mid = (q.a0 + q.a1) / 2;
      const k = clamp(q.dock.v);
      const spin = TAU / 4 - mid - rz;
      const angles = [mix(rx, -0.32, k), mix(ry, 0, k), rz + (spin - Math.round(spin / TAU) * TAU) * k] as const;
      const size = mix(p.s.v, q.ds, k) * Math.max(0.001, q.size.v);
      const middle: V3 = [Math.cos(mid) * R * 0.68, Math.sin(mid) * R * 0.68, 0];
      const c = turn(middle.map((n) => n * size) as V3, ...angles);
      const free = turn([Math.cos(mid) * q.out.v * s, Math.sin(mid) * q.out.v * s, q.lift.v * s], rx, ry, rz);
      const pos: V3 = [
        mix(free[0] + mx, q.dx - this.w / 2 - c[0], k),
        mix(free[1] + my, this.h / 2 - q.dy - this.oy - c[1], k),
        mix(free[2] + mz, 40 - c[2], k) + Math.sin(k * Math.PI) * 150,
      ];
      const place = ([x, y, z]: V3): V3 => {
        const v = turn([x * size, y * size, z * size], ...angles);
        return [v[0] + pos[0], v[1] + pos[1], v[2] + pos[2]];
      };
      q.el.style.display = q.size.v > 0.01 ? "" : "none";
      this.paint(q.el, outline(q.a0, q.a1, 5 * cut), place, size, q.rgb);
      q.at = this.project(place(middle));
    }
  }

  dispose() {
    this.gone = true;
    this.svg.replaceChildren();
  }
}
