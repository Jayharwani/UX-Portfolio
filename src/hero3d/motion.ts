import * as THREE from "three";
import type { Key } from "./letters";

/** The intro, in seconds. The ball comes off the lens, and a letter jumps out
 *  of the floor everywhere it lands. Then Jay comes down on a pencil bigger than
 *  he is, writes the greeting with it, and vaults off it onto the J. */
export const TIME = {
  fall: 0.22,
  J: 0.78,
  A: 1.3,
  Y: 1.82,
  dot: 2.38,
  globe: [1.95, 2.45],
  /** out of the sky, hanging on to it */
  drop: 2.5,
  /** Pinch, on the ball */
  land: 2.9,
  /** when the words come in, all but the greeting: Jay writes that */
  words: 2.95,
  write: [3.05, 3.85],
  /** by when the plane has flown the trip */
  flown: 4.3,
  /** he lets go, he lands, he has the pencil, and it has stopped turning */
  vault: 4.16,
  seat: 4.68,
  grab: 5.14,
  still: 5.85,
  end: 6.1,
} as const;

/** The way down, as a share of the scroll it takes: when the ball sets off, when
 *  it drops into its socket, and from when to when it opens into the first
 *  chapter. */
export const DOWN = { go: 0.015, done: 0.77, open: [0.8, 0.995] } as const;

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** how far t has got from a to b, 0 to 1 */
export const span = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));
export const smooth = (x: number) => x * x * x * (x * (x * 6 - 15) + 10);
/** from nothing to its own size, a little too far, and back */
export const pop = (u: number) => (u <= 0 ? 0 : 1 + 2.4 * (u - 1) ** 3 + 1.4 * (u - 1) ** 2);
/** 0 to 1 at one speed, with a soft start and a long soft stop. Read from a table */
const EVEN = Array.from({ length: 401 }, () => 0);
for (let i = 1; i <= 400; i++) {
  const u = (i - 0.5) / 400;
  EVEN[i] = EVEN[i - 1] + smooth(span(u, 0, 0.16)) * (1 - smooth(span(u, 0.6, 1)));
}
export const even = (u: number) => {
  const x = clamp01(u) * 400;
  const i = Math.min(399, Math.floor(x));
  return lerp(EVEN[i], EVEN[i + 1], x - i) / EVEN[400];
};
/** some of the way from here to there, the same at any frame rate */
export const near = (from: number, to: number, rate: number, dt: number) => from + (to - from) * (1 - Math.exp(-rate * dt));
/** 0 to 1, a good deal too far and back again, the way things arrive in cartoons */
export const spring = (t: number, speed = 1) => (t <= 0 ? 0 : 1 - Math.exp(-5.5 * t * speed) * Math.cos(11.5 * t * speed));
/** a knock: a wobble that starts at nothing and dies away */
export const knock = (t: number, freq = 16, fade = 5) => (t < 0 ? 0 : Math.exp(-fade * t) * Math.sin(freq * t));
/** letting go of something stretched: it starts at 1, overshoots, dies away */
export const twang = (t: number, freq = 17, fade = 5.5) => (t < 0 ? 0 : Math.exp(-fade * t) * Math.cos(freq * t));

/** From a, going at va, to b, going at vb, in this many seconds: how one move
 *  is joined to the next without a jolt. `u` is how far through it is */
export const glide = (a: number, va: number, b: number, vb: number, long: number, u: number) => {
  const [u2, u3] = [u * u, u * u * u];
  return a * (2 * u3 - 3 * u2 + 1) + va * long * (u3 - 2 * u2 + u) + b * (3 * u2 - 2 * u3) + vb * long * (u3 - u2);
};

/** One continuous move through timed stops, at full speed through all of them
 *  but the first and the last. */
export function rail(times: readonly number[], stops: THREE.Vector3[]) {
  const last = times.length - 1;
  const speed = stops.map((_, k) => (k === 0 || k === last ? new THREE.Vector3() : stops[k + 1].clone().sub(stops[k - 1]).divideScalar(times[k + 1] - times[k - 1])));
  return (t: number, out: THREE.Vector3) => {
    if (t <= times[0]) return out.copy(stops[0]);
    if (t >= times[last]) return out.copy(stops[last]);
    let i = 0;
    while (t > times[i + 1]) i++;
    const h = times[i + 1] - times[i];
    const s = (t - times[i]) / h;
    const [s2, s3] = [s * s, s * s * s];
    return out
      .copy(stops[i])
      .multiplyScalar(2 * s3 - 3 * s2 + 1)
      .addScaledVector(speed[i], (s3 - 2 * s2 + s) * h)
      .addScaledVector(stops[i + 1], -2 * s3 + 3 * s2)
      .addScaledVector(speed[i + 1], (s3 - s2) * h);
  };
}

/** what a pointer can be on: a letter of his name, or the full stop */
export type Pick = Key | "dot";

/** everything that is true right now */
export interface Now {
  /** seconds since it opened, and since the last frame */
  t: number;
  dt: number;
  intro: boolean;
  /** the intro's own clock */
  clock: number;
  /** 0 in daylight, 1 in the dark, and which one has been asked for */
  night: number;
  wantNight: boolean;
  /** how much of the greeting is written, and how long it is, in pixels */
  wrote: number;
  wide: number;
  /** what is being pointed at */
  pick: Pick | null;
  /** where the pointer is, -1 to 1, eased */
  look: { x: number; y: number };
  /** how far down the hero the reader is, 0 to 1, and how far the ball has rolled
   *  by then, in units */
  dive: number;
  far: number;
  /** 0 to 1: the first chapter is opening straight out of the ball, where it
   *  stands, for somebody who has asked for the work */
  leap: number;
  /** how much of the trip the plane has flown */
  trip: number;
  /** somebody asked for less motion: one still picture, and no acting */
  still: boolean;
}
