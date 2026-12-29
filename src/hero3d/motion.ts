import * as THREE from "three";
import type { Key } from "./letters";

/** The intro, in seconds. The camera is at one stop after another and never
 *  stands still in between: the first two are the switch and the burger, then
 *  one per letter, and the last is the whole name. */
export const TIME = {
  flip: 0.35,
  stops: [0.5, 1.05, 1.6, 2.15, 2.65, 3.75],
  /** a room lights up as the camera gets there, or nobody would see it */
  lights: { J: 0.45, A: 1.4, Y: 1.95, dot: 2.45 } as Record<Key, number>,
  dawn: [3, 4],
  land: 3.35,
  /** when the words come in, all but the greeting: the pencil writes that */
  words: 3.6,
  write: [3.8, 4.5],
  end: 5,
} as const;

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** how far t has got from a to b, 0 to 1 */
export const span = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));
export const smooth = (x: number) => x * x * x * (x * (x * 6 - 15) + 10);
/** some of the way from here to there, the same at any frame rate */
export const near = (from: number, to: number, rate: number, dt: number) => from + (to - from) * (1 - Math.exp(-rate * dt));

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
  /** how brightly each room is lit */
  power: Record<Key, number>;
  /** how much of the greeting is written, and how long it is, in units */
  wrote: number;
  wide: number;
  /** the letter being pointed at */
  pick: Key | null;
  /** where the pointer is, -1 to 1, eased */
  look: { x: number; y: number };
  /** how far into a letter the camera is, and which */
  dive: number;
  into: Key;
}
