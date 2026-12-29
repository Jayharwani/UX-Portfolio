import Delaunator from "delaunator";
import { contains, type Loop, type Outline } from "./outline";

/* --------------------------------------------------------------------------
   PUFF.

   Inflates a flat outline into a smooth closed balloon. This is every rounded
   thing in the hero: the letters, the clouds, Pinch's shell and his claws.

   It is plain arithmetic on plain arrays, with no three in it, because it runs
   in a worker: most of a second of work on a laptop, and a second copy of
   three would weigh more than the hero does.
   -------------------------------------------------------------------------- */

export interface Form {
  position: Float32Array;
  normal: Float32Array;
  index: Uint32Array;
}
export interface Air {
  /** how fine the mesh is */
  step?: number;
  /** how far in from the edge the curve keeps rising */
  reach?: number;
  /** half the thickness at the middle */
  depth?: number;
  smooth?: number;
  /** the point of the drawing that ends up at 0, 0 */
  middle?: [number, number];
}

function resample(loop: Loop, gap: number): Loop {
  const out: Loop = [];
  for (let i = 0; i < loop.length; i += 2) {
    const j = (i + 2) % loop.length;
    const dx = loop[j] - loop[i];
    const dy = loop[j + 1] - loop[i + 1];
    const long = Math.hypot(dx, dy);
    if (long < 1e-6) continue;
    const n = Math.max(1, Math.round(long / gap));
    for (let k = 0; k < n; k++) out.push(loop[i] + (dx * k) / n, loop[i + 1] + (dy * k) / n);
  }
  return out;
}

/** distance from a point to the nearest edge. `long` is the longest edge there
 *  is, which rules most of them out without the division. */
function edgeDistance(loops: Loop[], long: number, x: number, y: number): number {
  let best = 1e18;
  let near = 1e9;
  for (const l of loops)
    for (let i = 0, n = l.length; i < n; i += 2) {
      const px = x - l[i];
      const py = y - l[i + 1];
      if (px * px + py * py > near * near) continue;
      const j = i + 2 === n ? 0 : i + 2;
      const ex = l[j] - l[i];
      const ey = l[j + 1] - l[i + 1];
      const t = Math.max(0, Math.min(1, (px * ex + py * ey) / (ex * ex + ey * ey || 1)));
      const d = (px - t * ex) ** 2 + (py - t * ey) ** 2;
      if (d >= best) continue;
      best = d;
      near = Math.sqrt(d) + long;
    }
  return Math.sqrt(best);
}

/** where a horizontal line goes in and out of the shape, left to right */
function crossings(loops: Loop[], y: number): number[] {
  const at: number[] = [];
  for (const l of loops)
    for (let i = 0, j = l.length - 2; i < l.length; j = i, i += 2)
      if (l[i + 1] > y !== l[j + 1] > y) at.push(((l[j] - l[i]) * (y - l[i + 1])) / (l[j + 1] - l[i + 1]) + l[i]);
  return at.sort((a, b) => a - b);
}

/** who is joined to whom: the neighbours of i are to[from[i]] up to from[i + 1] */
interface Joins {
  from: Uint32Array;
  to: Uint32Array;
}

/** The triangles that are inside the shape, and what they join up. */
function mesh(at: number[], edge: number, within: (x: number, y: number) => boolean): { faces: number[]; joins: Joins } {
  const { triangles, halfedges } = new Delaunator(at);
  const count = at.length / 2;
  const keep = new Uint8Array(triangles.length / 3);
  const faces: number[] = [];
  for (let i = 0; i < triangles.length; i += 3) {
    const [a, b, c] = [triangles[i], triangles[i + 1], triangles[i + 2]];
    /* only one strung between three points of the outline can be outside it */
    if (a < edge && b < edge && c < edge && !within((at[a * 2] + at[b * 2] + at[c * 2]) / 3, (at[a * 2 + 1] + at[b * 2 + 1] + at[c * 2 + 1]) / 3)) continue;
    keep[i / 3] = 1;
    faces.push(a, b, c);
  }
  const from = new Uint32Array(count + 1);
  const pairs: number[] = [];
  for (let e = 0; e < triangles.length; e++) {
    if (!keep[(e / 3) | 0]) continue;
    const a = triangles[e];
    const b = triangles[e % 3 === 2 ? e - 2 : e + 1];
    pairs.push(a, b);
    const twin = halfedges[e];
    if (twin < 0 || !keep[(twin / 3) | 0]) pairs.push(b, a);
  }
  for (let i = 0; i < pairs.length; i += 2) from[pairs[i] + 1]++;
  for (let i = 0; i < count; i++) from[i + 1] += from[i];
  const next = from.slice();
  const to = new Uint32Array(pairs.length / 2);
  for (let i = 0; i < pairs.length; i += 2) to[next[pairs[i]]++] = pairs[i + 1];
  return { faces, joins: { from, to } };
}

export function puff(shape: Outline, { step = 6, reach = 40, depth = 26, smooth = 12, middle = [0, 0] }: Air = {}): Form {
  const loops = [shape.outer, ...shape.holes].map((l) => resample(l, step));
  const [outer, ...holes] = loops;
  const at = loops.flat();
  const edge = at.length / 2;
  const far: number[] = new Array(edge).fill(0);
  let [left, right, low, high] = [1e9, -1e9, 1e9, -1e9];
  for (let i = 0; i < outer.length; i += 2) {
    left = Math.min(left, outer[i]);
    right = Math.max(right, outer[i]);
    low = Math.min(low, outer[i + 1]);
    high = Math.max(high, outer[i + 1]);
  }

  /* fill the inside with a triangular grid */
  for (let y = low, row = 0; y <= high; y += step * 0.866, row++) {
    const cut = crossings(loops, y);
    for (let x = left + ((row % 2) * step) / 2, n = 0; x <= right; x += step) {
      while (n < cut.length && cut[n] <= x) n++;
      if (n % 2 === 0) continue;
      const d = edgeDistance(loops, step * 1.6, x, y);
      if (d <= step * 0.55) continue;
      at.push(x, y);
      far.push(d);
    }
  }
  const count = far.length;
  const { faces, joins } = mesh(at, edge, (x, y) => contains(outer, x, y) && !holes.some((h) => contains(h, x, y)));
  const { from, to } = joins;

  /* a round shoulder, then smoothed so the ridge down the middle goes */
  let z = Float64Array.from(far, (d, i) => (i < edge ? 0 : depth * Math.sqrt(1 - (1 - Math.min(1, d / reach)) ** 2)));
  let was = new Float64Array(count);
  for (let n = 0; n < smooth; n++) {
    [z, was] = [was, z];
    z.set(was);
    for (let i = edge; i < count; i++) {
      const many = from[i + 1] - from[i];
      if (!many) continue;
      let sum = 0;
      for (let k = from[i]; k < from[i + 1]; k++) sum += was[to[k]];
      z[i] = was[i] * 0.4 + (sum / many) * 0.6;
    }
  }

  /* the front, then a mirrored back that shares the edge. A drawing has y
     pointing down and the world has it pointing up, so y turns over here. */
  const total = count * 2 - edge;
  const position = new Float32Array(total * 3);
  const back = (i: number) => (i < edge ? i : count + i - edge);
  for (let i = 0; i < count; i++) {
    const x = at[i * 2] - middle[0];
    const y = middle[1] - at[i * 2 + 1];
    position.set([x, y, z[i]], i * 3);
    if (i >= edge) position.set([x, y, -z[i]], back(i) * 3);
  }
  const index: number[] = [];
  for (let i = 0; i < faces.length; i += 3) {
    const [a, b, c] = [faces[i], faces[i + 1], faces[i + 2]];
    const area = (at[b * 2] - at[a * 2]) * (at[c * 2 + 1] - at[a * 2 + 1]) - (at[c * 2] - at[a * 2]) * (at[b * 2 + 1] - at[a * 2 + 1]);
    if (Math.abs(area) < 1e-6) continue;
    const [p, q, r] = area < 0 ? [a, b, c] : [a, c, b];
    index.push(p, q, r, back(p), back(r), back(q));
  }
  return { position, normal: shade(position, index, joins, edge, count, back), index: new Uint32Array(index) };
}

/** Normals, then relaxed, so the shading flows like vinyl instead of showing
 *  the mesh. Recomputing them afterwards would undo this. */
function shade(position: Float32Array, index: number[], { from, to }: Joins, edge: number, count: number, back: (i: number) => number): Float32Array {
  const normal = new Float32Array(position.length);
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [index[i] * 3, index[i + 1] * 3, index[i + 2] * 3];
    const [ux, uy, uz] = [position[c] - position[b], position[c + 1] - position[b + 1], position[c + 2] - position[b + 2]];
    const [vx, vy, vz] = [position[a] - position[b], position[a + 1] - position[b + 1], position[a + 2] - position[b + 2]];
    const [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    for (const k of [a, b, c]) {
      normal[k] += nx;
      normal[k + 1] += ny;
      normal[k + 2] += nz;
    }
  }
  const unit = (k: number, x: number, y: number, z: number) => {
    let l = Math.hypot(x, y, z);
    /* a flat corner on the rim: front and back cancel out, so say it faces us */
    if (l < 1e-3) [x, y, z, l] = [0, 0, 1, 1];
    normal[k] = x / l;
    normal[k + 1] = y / l;
    normal[k + 2] = z / l;
  };
  for (let k = 0; k < normal.length; k += 3) unit(k, normal[k], normal[k + 1], normal[k + 2]);
  for (let n = 0; n < 6; n++) {
    const was = normal.slice();
    for (let i = edge; i < count; i++) {
      let x = 0;
      let y = 0;
      let z = 0;
      for (let k = from[i]; k < from[i + 1]; k++) {
        const j = to[k];
        x += was[j * 3];
        y += was[j * 3 + 1];
        z += j < edge ? Math.abs(was[j * 3 + 2]) + 0.15 : was[j * 3 + 2];
      }
      unit(i * 3, x, y, z);
      const k = back(i) * 3;
      normal[k] = normal[i * 3];
      normal[k + 1] = normal[i * 3 + 1];
      normal[k + 2] = -normal[i * 3 + 2];
    }
  }
  return normal;
}
