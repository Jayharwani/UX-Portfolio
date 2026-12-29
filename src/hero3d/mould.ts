import type { Form } from "./puff";

/* --------------------------------------------------------------------------
   THE MOULD.

   Smooth closed shapes, described by how far away they are. Two shapes can melt
   into one another, or one can be scooped out of the other, and the seam is as
   soft as it is asked to be, which is what vinyl toys look like and what balls
   and boxes stuck together never do.

   Runs in the worker, so: plain arrays, no three.
   -------------------------------------------------------------------------- */

/** how far a point is from a surface, less than nothing inside it */
export type Dist = (x: number, y: number, z: number) => number;
export type At = readonly [x: number, y: number, z: number];

/* (Math.hypot is ten times slower than a square root, and this is asked a
   hundred thousand times) */
const { abs, ceil, max, min, sqrt } = Math;

const soft = (a: number, b: number, k: number) => {
  const h = max(0, k - abs(a - b)) / k;
  return min(a, b) - h * h * k * 0.25;
};
/** all of these as one, running together over a distance of `k` */
export const melt = (k: number, ...all: Dist[]): Dist => (x, y, z) => {
  let d = all[0](x, y, z);
  for (let i = 1; i < all.length; i++) d = soft(d, all[i](x, y, z), k);
  return d;
};
/** what is in both */
export const both = (k: number, a: Dist, b: Dist): Dist => (x, y, z) => -soft(-a(x, y, z), -b(x, y, z), k);
/** the first with the second taken out of it */
export const less = (k: number, a: Dist, b: Dist): Dist => (x, y, z) => -soft(-a(x, y, z), b(x, y, z), k);
/** the same, that much fatter */
export const fat = (by: number, d: Dist): Dist => (x, y, z) => d(x, y, z) - by;
/** and its other half */
export const pair = (d: Dist): Dist => (x, y, z) => d(abs(x), y, z);

export const egg = ([cx, cy, cz]: At, [rx, ry, rz]: At): Dist => (x, y, z) => {
  const a = (x - cx) / rx;
  const b = (y - cy) / ry;
  const c = (z - cz) / rz;
  const k = sqrt(a * a + b * b + c * c);
  return k < 1e-6 ? -min(rx, ry, rz) : (k * (k - 1)) / sqrt((a * a) / (rx * rx) + (b * b) / (ry * ry) + (c * c) / (rz * rz));
};
/** a rod from one point to another, thicker at one end if you like */
export const rod = ([ax, ay, az]: At, [bx, by, bz]: At, ra: number, rb = ra): Dist => {
  const ex = bx - ax;
  const ey = by - ay;
  const ez = bz - az;
  const long = ex * ex + ey * ey + ez * ez || 1;
  return (x, y, z) => {
    const px = x - ax;
    const py = y - ay;
    const pz = z - az;
    const t = max(0, min(1, (px * ex + py * ey + pz * ez) / long));
    const dx = px - t * ex;
    const dy = py - t * ey;
    const dz = pz - t * ez;
    return sqrt(dx * dx + dy * dy + dz * dz) - ra - (rb - ra) * t;
  };
};
/** A bent one, through all of these, with a radius at each. From any way off it
 *  is only the ball that it fits in, which is most of the asking there is. */
export const bent = (stops: readonly (readonly [x: number, y: number, z: number, r: number])[], k = 0.05): Dist => {
  const line = melt(k, ...stops.slice(1).map((s, i) => rod([stops[i][0], stops[i][1], stops[i][2]], [s[0], s[1], s[2]], stops[i][3], s[3])));
  const [cx, cy, cz] = [0, 1, 2].map((i) => stops.reduce((n, s) => n + s[i], 0) / stops.length);
  const round = max(...stops.map((s) => sqrt((s[0] - cx) ** 2 + (s[1] - cy) ** 2 + (s[2] - cz) ** 2) + s[3]));
  return (x, y, z) => {
    const px = x - cx;
    const py = y - cy;
    const pz = z - cz;
    const off = sqrt(px * px + py * py + pz * pz) - round;
    return off > 0.12 ? off : line(x, y, z);
  };
};
export const box = ([cx, cy, cz]: At, [hx, hy, hz]: At, r: number): Dist => (x, y, z) => {
  const a = abs(x - cx) - hx + r;
  const b = abs(y - cy) - hy + r;
  const c = abs(z - cz) - hz + r;
  const [u, v, w] = [max(a, 0), max(b, 0), max(c, 0)];
  return sqrt(u * u + v * v + w * w) + min(max(a, b, c), 0) - r;
};

/** how many cells across a block is: a block that is nowhere near the surface
 *  is asked one question instead of two hundred */
const BLOCK = 5;

/** The surface of a shape inside a box, in cells `step` across. One point to a
 *  cell, moved onto the surface and lit by the shape itself, so it is smooth
 *  however few of them there are. */
export function mould(d: Dist, [x0, y0, z0]: At, [x1, y1, z1]: At, step: number): Form {
  const cells = [x1 - x0, y1 - y0, z1 - z0].map((w) => ceil(w / step / BLOCK) * BLOCK);
  const [nx, ny, nz] = cells.map((n) => n + 1);
  const along = [1, nx, nx * ny];
  const value = new Float32Array(nx * ny * nz).fill(NaN);
  const point = new Int32Array(nx * ny * nz).fill(-1);
  const reach = BLOCK * step * 0.87 * 1.35;
  const close: At[] = [];
  for (let k = 0; k < nz - 1; k += BLOCK)
    for (let j = 0; j < ny - 1; j += BLOCK)
      for (let i = 0; i < nx - 1; i += BLOCK) {
        const half = BLOCK / 2;
        if (abs(d(x0 + (i + half) * step, y0 + (j + half) * step, z0 + (k + half) * step)) > reach) continue;
        close.push([i, j, k]);
        for (let c = k; c <= k + BLOCK; c++)
          for (let b = j; b <= j + BLOCK; b++)
            for (let a = i; a <= i + BLOCK; a++) {
              const n = a + b * nx + c * nx * ny;
              if (value[n] !== value[n]) value[n] = d(x0 + a * step, y0 + b * step, z0 + c * step);
            }
      }

  const position: number[] = [];
  const normal: number[] = [];
  const inside = (each: (i: number, j: number, k: number, n: number) => void) => {
    for (const [i, j, k] of close) for (let c = k; c < k + BLOCK; c++) for (let b = j; b < j + BLOCK; b++) for (let a = i; a < i + BLOCK; a++) each(a, b, c, a + b * nx + c * nx * ny);
  };
  inside((i, j, k, n) => {
    /* the middle of everywhere the surface crosses an edge of this cell */
    let [x, y, z, hits] = [0, 0, 0, 0];
    for (let axis = 0; axis < 3; axis++)
      for (let side = 0; side < 4; side++) {
        const at = [0, 0, 0];
        at[(axis + 1) % 3] = side & 1;
        at[(axis + 2) % 3] = side >> 1;
        const from = n + at[0] + at[1] * along[1] + at[2] * along[2];
        const [v, w] = [value[from], value[from + along[axis]]];
        if (v < 0 === w < 0) continue;
        at[axis] = v / (v - w);
        x += at[0];
        y += at[1];
        z += at[2];
        hits++;
      }
    if (!hits) return;
    [x, y, z] = [x0 + (i + x / hits) * step, y0 + (j + y / hits) * step, z0 + (k + z / hits) * step];
    const h = step * 0.4;
    const a = d(x + h, y - h, z - h);
    const b = d(x - h, y - h, z + h);
    const c = d(x - h, y + h, z - h);
    const e = d(x + h, y + h, z + h);
    const gx = a - b - c + e;
    const gy = c + e - a - b;
    const gz = b + e - a - c;
    const long = sqrt(gx * gx + gy * gy + gz * gz) || 1;
    const off = max(-step, min(step, (a + b + c + e) / 4));
    point[n] = position.length / 3;
    position.push(x - (gx / long) * off, y - (gy / long) * off, z - (gz / long) * off);
    normal.push(gx / long, gy / long, gz / long);
  });

  const index: number[] = [];
  const apart = (p: number, q: number) => (position[p * 3] - position[q * 3]) ** 2 + (position[p * 3 + 1] - position[q * 3 + 1]) ** 2 + (position[p * 3 + 2] - position[q * 3 + 2]) ** 2;
  inside((i, j, k, n) => {
    const at = [i, j, k];
    const out = value[n] >= 0;
    for (let axis = 0; axis < 3; axis++) {
      if (out === value[n + along[axis]] >= 0) continue;
      const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
      if (!at[u] || !at[v]) continue;
      const ring = [point[n], point[n - along[u]], point[n - along[u] - along[v]], point[n - along[v]]];
      if (ring.some((p) => p < 0)) continue;
      const [p, q, r, s] = out ? [ring[0], ring[3], ring[2], ring[1]] : ring;
      if (apart(p, r) < apart(q, s)) index.push(p, q, r, p, r, s);
      else index.push(p, q, s, q, r, s);
    }
  });
  return { position: new Float32Array(position), normal: new Float32Array(normal), index: new Uint32Array(index) };
}
