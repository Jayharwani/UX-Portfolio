import earcut from "three/src/extras/lib/earcut.js";
import type { Loop, Outline } from "./outline";
import type { Form } from "./puff";

/* --------------------------------------------------------------------------
   CARVE.

   A flat outline cut out of something thick, with its front edges rounded off:
   the words the ball comes down, and the cursor in the J. The letters of his
   name are hollow and Pinch is a balloon, and this is the third way to make a
   drawing solid.

   Runs in the worker, so: plain arrays, no three.
   -------------------------------------------------------------------------- */

interface Cut {
  /** how thick it is */
  deep: number;
  /** how round the front edge is */
  round: number;
  /** how far outside the line its sides are */
  grow?: number;
}
/** a point on the line, the way out of the shape there, and the way it faces.
 *  A sharp corner is two of these in the same place */
interface Corner {
  x: number;
  y: number;
  ox: number;
  oy: number;
  nx: number;
  ny: number;
  /** the second half of a sharp one */
  again: boolean;
}
/** closer to straight on than this and it is a curve, not a corner */
const SHARP = 0.8;

const area = (p: number[][]) => p.reduce((s, [x, y], i) => s + x * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * y, 0);

/** round the line with the shape always on the left, y turned the right way up */
function corners(loop: Loop, hole: boolean): Corner[] {
  const p = Array.from({ length: loop.length / 2 }, (_, i) => [loop[i * 2], -loop[i * 2 + 1]]);
  if (area(p) > 0 === hole) p.reverse();
  const way = p.map(([x, y], i) => {
    const [ex, ey] = p[(i + 1) % p.length];
    const long = Math.hypot(ex - x, ey - y) || 1;
    return [(ex - x) / long, (ey - y) / long];
  });
  return p.flatMap(([x, y], i) => {
    const [ax, ay] = way[(i + p.length - 1) % p.length];
    const [bx, by] = way[i];
    const [sx, sy] = [ay + by, -ax - bx];
    const long = Math.hypot(sx, sy) || 1;
    const [nx, ny] = [sx / long, sy / long];
    const far = 1 / Math.max(0.55, long / 2);
    const at = { x, y, ox: nx * far, oy: ny * far };
    if (ax * bx + ay * by > SHARP) return [{ ...at, nx, ny, again: false }];
    return [
      { ...at, nx: ay, ny: -ax, again: false },
      { ...at, nx: by, ny: -bx, again: true },
    ];
  });
}

const STEPS = 3;
export function carve(shapes: Outline[], { deep, round, grow = 0 }: Cut): Form {
  const position: number[] = [];
  const normal: number[] = [];
  const index: number[] = [];
  const front = deep / 2;
  /** round the edge, then straight back */
  const rings = Array.from({ length: STEPS + 1 }, (_, i) => {
    const a = ((1 - i / STEPS) * Math.PI) / 2;
    return { o: grow - round + Math.cos(a) * round, z: front - round + Math.sin(a) * round, out: Math.cos(a), up: Math.sin(a) };
  });
  rings.push({ o: grow, z: -front, out: 1, up: 0 });

  for (const { outer, holes } of shapes) {
    const lines = [corners(outer, false), ...holes.map((h) => corners(h, true))];
    for (const line of lines) {
      const first = position.length / 3;
      const k = rings.length;
      for (const c of line)
        for (const r of rings) {
          position.push(c.x + c.ox * r.o, c.y + c.oy * r.o, r.z);
          normal.push(c.nx * r.out, c.ny * r.out, r.up);
        }
      line.forEach((_, i) => {
        const j = (i + 1) % line.length;
        if (line[j].again) return;
        for (let n = 0; n < k - 1; n++) {
          const [a, b] = [first + i * k + n, first + j * k + n];
          index.push(a + 1, b + 1, a, b + 1, b, a);
        }
      });
    }
    /* the two flat sides */
    for (const [o, z, up] of [[grow - round, front, 1], [grow, -front, -1]]) {
      const first = position.length / 3;
      const flat = lines.map((line) => line.filter((c) => !c.again).flatMap((c) => [c.x + c.ox * o, c.y + c.oy * o]));
      const from = flat.slice(1).map((_, i) => flat.slice(0, i + 1).reduce((s, l) => s + l.length / 2, 0));
      const all = flat.flat();
      for (let i = 0; i < all.length; i += 2) {
        position.push(all[i], all[i + 1], z);
        normal.push(0, 0, up);
      }
      const tri = earcut(all, from);
      for (let i = 0; i < tri.length; i += 3) {
        const [a, b, c] = [tri[i], tri[i + 1], tri[i + 2]];
        const turn = (all[b * 2] - all[a * 2]) * (all[c * 2 + 1] - all[a * 2 + 1]) - (all[c * 2] - all[a * 2]) * (all[b * 2 + 1] - all[a * 2 + 1]);
        index.push(first + a, ...(turn * up > 0 ? [first + b, first + c] : [first + c, first + b]));
      }
    }
  }
  return { position: new Float32Array(position), normal: new Float32Array(normal), index: new Uint32Array(index) };
}

/** a shape drawn with a ruler, and its corners taken off */
export function soften(points: [x: number, y: number][], r: number, turns = 5): Outline {
  const outer = points.flatMap(([x, y], i) => {
    const to = ([a, b]: number[]) => {
      const long = Math.hypot(a - x, b - y);
      const t = Math.min(0.45, r / long);
      return [x + (a - x) * t, y + (b - y) * t];
    };
    const [p, q] = [to(points[(i + points.length - 1) % points.length]), to(points[(i + 1) % points.length])];
    return Array.from({ length: turns + 1 }, (_, n) => {
      const t = n / turns;
      return [0, 1].map((k) => (1 - t) ** 2 * p[k] + 2 * t * (1 - t) * [x, y][k] + t * t * q[k]);
    }).flat();
  });
  return { outer, holes: [] };
}
