/** the intro, in seconds. The gap between the snap and the stamp is comic
 *  timing: do not shorten it. */
export const TIME = { wipe: [0, 0.6], crew: [0.5, 0.9], snap: 1.2, wave: 1.1, stamp: 2.45, end: 3.2 } as const;

/** how deep everything is before it pops, as a share of its real depth */
export const FLAT = 0.03;

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** how far t has got from a to b, 0 to 1 */
export const span = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));
export const smooth = (x: number) => x * x * x * (x * (x * 6 - 15) + 10);
export const outBack = (x: number, k = 1.9) => {
  const p = clamp01(x) - 1;
  return 1 + (k + 1) * p ** 3 + k * p ** 2;
};

/** Anything that is flat until the circle reaches it. x and y are where the
 *  circle has to get to. */
export interface Thing {
  x: number;
  y: number;
  on: boolean;
  /** when it was reached */
  at: number;
  /** how inflated it is: FLAT, then past 1 and back to it */
  full: number;
}
export const thing = (x = 0, y = 0): Thing => ({ x, y, on: false, at: -9, full: FLAT });

/** what every part of the scene is told, every frame */
export interface Beat {
  t: number;
  dt: number;
  intro: boolean;
  /** the intro's own clock; below zero while a replay is closing the circle */
  clock: number;
}
