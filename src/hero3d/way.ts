import * as THREE from "three";
import { clamp01, lerp, smooth, span } from "./motion";

/* --------------------------------------------------------------------------
   THE WAY DOWN: WHERE THE BALL GOES.

   Off the front of the stage, down a gutter on the wall, across, round and back
   through a pipe, and along a sill to a socket. On the wall it is a heading that
   turns smoothly, added up, so there is not a corner anywhere in it. All of it
   hangs on one number, how far the ball has rolled, and so it runs just as well
   backwards.
   -------------------------------------------------------------------------- */

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const { PI, sin, cos, min, max } = Math;
/** how far it is from one point to the next */
const STEP = 0.05;
/** how far the ball sinks into its socket */
const SINK = 0.34;
/** how wide each of the words is, in ems */
export const WIDE = [4.074, 3.103, 1.608];

/** How long each part of it is, the first of them straight down, and how steep the
 *  long slope across. Then the
 *  words on the sill: an em, the space between two of them, and where the first
 *  one stands. Upright there is no room for a line of them, and "Enough" has a
 *  shelf of its own. */
const LINE = {
  wide: { plumb: 1.1, turn: 6.4, dip: 0.17, across: 9, back: 11.4, em: 1.52, gap: 0.46, first: 1.25 },
  tall: { plumb: 3.6, turn: 5.6, dip: 0.24, across: 5.2, back: 10.4, em: 1.4, gap: 0.4, first: 1.05 },
};

export interface Spot {
  at: THREE.Vector3;
  /** away from what it is rolling on */
  up: THREE.Vector3;
}

/** `home` is where the ball stands, `edge` the front of the stage, `r` how big
 *  the ball is */
export function makeWay(tall: boolean, home: THREE.Vector3, edge: number, r: number) {
  const line = LINE[tall ? "tall" : "wide"];
  const { em, gap, first } = line;
  const points: Spot[] = [];
  const put = (x: number, y: number, z: number, up: THREE.Vector3) => void points.push({ at: V(x, y, z), up });

  /* over the floor, and over the edge */
  for (let i = 0; i <= 30; i++) put(home.x, r, lerp(home.z, edge, i / 30), V(0, 1, 0));
  for (let i = 1; i <= 24; i++) {
    const a = ((i / 24) * PI) / 2;
    const k = lerp(r, r + 0.1, i / 24);
    put(home.x, cos(a) * k, edge + sin(a) * k, V(0, cos(a), sin(a)));
  }
  /** the first of them that is on the wall */
  const wall = points.length - 2;

  const onWall = edge + 0.1 + r;
  const lane = edge + 2.35;
  const west = line.dip - PI;
  const long = line.plumb + line.turn + line.across + line.back;
  const pipe = { from: 0, to: 0 };
  let [x, y] = [home.x, 0];
  for (let gone = 0; gone < long; ) {
    const a = smooth(span(gone, line.plumb, line.plumb + line.turn));
    const b = span(gone, long - line.back, long);
    const way = lerp(-PI / 2, west, a) - west * smooth(b);
    x += cos(way) * STEP;
    y += sin(way) * STEP;
    gone += STEP;
    put(x, y, lerp(onWall, lane, smooth(span(b, 0.52, 0.94))), V(0, 0, 1));
    if (b > 0.4 && !pipe.from) pipe.from = points.length - 1;
  }
  pipe.to = points.length - 1;

  /* the sill is exactly under it, and the words are on that */
  const [sill, top] = [x, y - r];
  let next = sill + first;
  const words = WIDE.map((wide, k) => {
    const shelf = tall && !k;
    const word = { x: next, y: top + (shelf ? em * 1.28 : 0), wide: wide * em };
    next = shelf ? next : next + word.wide + gap;
    return word;
  });
  const cup = V(next - gap + r * (tall ? 1.08 : 1.15), top, lane);
  while (x < cup.x) {
    x = min(cup.x, x + STEP);
    const d = clamp01(1 - (cup.x - x) / 0.78);
    put(x, y - SINK * d * d * (3 - 2 * d), lane, V(0, 1, 0));
  }

  /* walk it once: how far each point is, and how far round the ball is by then */
  const at = new Float32Array(points.length);
  const spin = [new THREE.Quaternion()];
  const [axis, step] = [V(), V()];
  for (let i = 1; i < points.length; i++) {
    step.subVectors(points[i].at, points[i - 1].at);
    const d = step.length();
    at[i] = at[i - 1] + d;
    axis.crossVectors(points[i].up, step).normalize();
    spin.push(new THREE.Quaternion().setFromAxisAngle(axis, d / r).multiply(spin[i - 1]));
  }
  const last = points.length - 1;

  return {
    points,
    at,
    wall,
    pipe,
    /** the same, as distances */
    hidden: [at[pipe.from], at[pipe.to]] as const,
    /** all of it */
    long: at[last],
    sill,
    top,
    lane,
    words,
    em,
    cup,
    /** the middle of the sentence, and how wide it is with its full stop */
    middle: (sill + first + cup.x + (tall ? 0.9 : 1.2)) / 2,
    wide: tall ? cup.x - sill - first + 2.2 : cup.x - sill + 2.65,
    /** where the ball is once it has rolled this far, and which way up */
    where(far: number, out: THREE.Vector3, turned?: THREE.Quaternion) {
      let [lo, hi] = [0, last];
      while (hi - lo > 1) {
        const m = (lo + hi) >> 1;
        if (at[m] <= far) lo = m;
        else hi = m;
      }
      const f = clamp01((far - at[lo]) / max(1e-6, at[hi] - at[lo]));
      turned?.slerpQuaternions(spin[lo], spin[hi], f);
      return out.lerpVectors(points[lo].at, points[hi].at, f);
    },
  };
}
export type Way = ReturnType<typeof makeWay>;
