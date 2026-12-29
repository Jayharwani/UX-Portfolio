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

/** distance from a point to the nearest edge, squared until the very end */
function edgeDistance(loops: Loop[], x: number, y: number): number {
  let best = 1e18;
  for (const l of loops)
    for (let i = 0, n = l.length; i < n; i += 2) {
      const j = i + 2 === n ? 0 : i + 2;
      const ex = l[j] - l[i];
      const ey = l[j + 1] - l[i + 1];
      const px = x - l[i];
      const py = y - l[i + 1];
      const t = Math.max(0, Math.min(1, (px * ex + py * ey) / (ex * ex + ey * ey || 1)));
      const d = (px - t * ex) ** 2 + (py - t * ey) ** 2;
      if (d < best) best = d;
    }
  return Math.sqrt(best);
}

export function puff(shape: Outline, { step = 6, reach = 40, depth = 26, smooth = 12, middle = [0, 0] }: Air = {}): Form {
  const outer = resample(shape.outer, step);
  const holes = shape.holes.map((h) => resample(h, step));
  const loops = [outer, ...holes];
  const at = loops.flat();
  const edge = at.length / 2;
  const far: number[] = new Array(edge).fill(0);
  const within = (x: number, y: number) => contains(outer, x, y) && !holes.some((h) => contains(h, x, y));

  /* fill the inside with a triangular grid */
  const xs = outer.filter((_, i) => i % 2 === 0);
  const ys = outer.filter((_, i) => i % 2 === 1);
  const [left, right, low, high] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  for (let y = low, row = 0; y <= high; y += step * 0.866, row++)
    for (let x = left + ((row % 2) * step) / 2; x <= right; x += step) {
      if (!within(x, y)) continue;
      const d = edgeDistance(loops, x, y);
      if (d <= step * 0.55) continue;
      at.push(x, y);
      far.push(d);
    }

  const count = far.length;
  const near: number[][] = Array.from({ length: count }, () => []);
  const join = (a: number, b: number) => {
    if (!near[a].includes(b)) near[a].push(b);
  };
  const faces: number[] = [];
  const { triangles } = new Delaunator(at);
  for (let i = 0; i < triangles.length; i += 3) {
    const a = triangles[i];
    const b = triangles[i + 1];
    const c = triangles[i + 2];
    if (!within((at[a * 2] + at[b * 2] + at[c * 2]) / 3, (at[a * 2 + 1] + at[b * 2 + 1] + at[c * 2 + 1]) / 3)) continue;
    faces.push(a, b, c);
    join(a, b), join(a, c), join(b, a), join(b, c), join(c, a), join(c, b);
  }

  /* a round shoulder, then smoothed so the ridge down the middle goes */
  let z = far.map((d, i) => (i < edge ? 0 : depth * Math.sqrt(1 - (1 - Math.min(1, d / reach)) ** 2)));
  for (let n = 0; n < smooth; n++) {
    const was = z;
    z = was.map((v, i) => (i < edge || !near[i].length ? v : v * 0.4 + (near[i].reduce((s, j) => s + was[j], 0) / near[i].length) * 0.6));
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
  return { position, normal: shade(position, index, near, edge, count, back), index: new Uint32Array(index) };
}

/** Normals, then relaxed, so the shading flows like vinyl instead of showing
 *  the mesh. Recomputing them afterwards would undo this. */
function shade(position: Float32Array, index: number[], near: number[][], edge: number, count: number, back: (i: number) => number): Float32Array {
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
      for (const j of near[i]) {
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
