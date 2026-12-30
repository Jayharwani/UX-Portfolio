export const TAU: number, R: number, HALF: number, BEVEL: number, DOME: number;
export class Spring {
  /** Reduced motion: every spring is at its end at once. */
  static still: boolean;
  constructor(v: number, k?: number, z?: number);
  /** Now, target, speed, stiffness, damping. */
  v: number;
  t: number;
  d: number;
  k: number;
  z: number;
  to(t: number, k?: number, z?: number): this;
  set(v: number): void;
  step(dt: number): boolean;
}
export const mix: (a: number, b: number, t: number) => number;
/** Distance from the centre to the edge, at angle a. */
export const edge: (a: number, w: number[]) => number;
