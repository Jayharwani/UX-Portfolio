/* The parts of the shape that need no 3D: the springs and the outline. They are
   the app's own (github.com/Jayharwani/safespend, src/shape), as they are. */
export const TAU = Math.PI * 2, R = 160, HALF = 31, BEVEL = 30, DOME = 0.95;

/* Material springs: x'' = -k(x - target) - 2 z sqrt(k) x' */
export class Spring {
  constructor(v, k = 380, z = 0.8) { this.v = this.t = v; this.d = 0; this.k = k; this.z = z; }
  to(t, k, z) { this.t = t; if (k) this.k = k; if (z) this.z = z; return this; }
  set(v) { this.v = this.t = v; this.d = 0; }
  step(dt) {
    if (Spring.still) { this.v = this.t; this.d = 0; return false; }   // reduced motion: no travel, just the end
    for (let i = 0; i < 4; i++) { const h = dt / 4; this.d += (-this.k * (this.v - this.t) - 2 * this.z * Math.sqrt(this.k) * this.d) * h; this.v += this.d * h; }
    if (Math.abs(this.v - this.t) < 1e-3 && Math.abs(this.d) < 1e-2) { this.v = this.t; this.d = 0; return false; }
    return true;
  }
}
export const mix = (a, b, t) => a + (b - a) * t;

/* Edge of the shape. w = how much of [9-sided cookie, 6-sided cookie, 4-sided cookie] */
export const edge = (a, w) => R * (1 + w[0] * 0.042 * Math.cos(9 * a) + w[1] * 0.062 * Math.cos(6 * a) + w[2] * 0.1 * Math.cos(4 * a));
