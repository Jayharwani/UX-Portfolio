/* --------------------------------------------------------------------------
   FROM STROKES TO OUTLINES.

   A letter is a distance field: how far is this point from the nearest stroke.
   Every line at a constant distance is a rounded version of the letter, so one
   walk round the field gives the shell, its lip and the room inside it.
   -------------------------------------------------------------------------- */

export type Dot = [x: number, y: number];
interface Shape {
  wide: number;
  tall: number;
  strokes?: Dot[][];
  circle?: [x: number, y: number, r: number];
}
/** a point on the outline and the way out of the letter from there */
export interface Edge {
  x: number;
  y: number;
  nx: number;
  ny: number;
}
export interface Field {
  /** the outline first, then any holes */
  loops: Edge[][];
  /** how far x, y is outside the strokes, read off the grid */
  at(x: number, y: number): number;
}

/** how round the inside corners are, where two strokes meet */
const FILLET = 0.56;
/** odd on purpose: an edge that lands exactly on the grid makes a segment with
 *  no length, and that breaks the triangles later */
const FROM = -0.2137;

/** signed distance to a convex stroke, and the direction it grows in */
function toStroke(p: Dot[], x: number, y: number): [number, number, number] {
  let [best, bx, by, inside] = [1e9, 0, 0, false];
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [ax, ay] = p[j];
    const [ex, ey] = [p[i][0] - ax, p[i][1] - ay];
    const t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey)));
    const [dx, dy] = [x - ax - t * ex, y - ay - t * ey];
    const d = Math.hypot(dx, dy);
    if (d < best) [best, bx, by] = [d, dx, dy];
    if (p[i][1] > y !== ay > y && x < (-ex * (y - p[i][1])) / -ey + p[i][0]) inside = !inside;
  }
  const s = inside ? -best : best;
  return [s, bx / (s || 1), by / (s || 1)];
}

function distance(shape: Shape): (x: number, y: number) => number {
  if (shape.circle) {
    const [cx, cy, r] = shape.circle;
    return (x, y) => Math.hypot(x - cx, y - cy) - r;
  }
  return (x, y) => {
    let [d, nx, ny] = toStroke(shape.strokes![0], x, y);
    for (const stroke of shape.strokes!.slice(1)) {
      const [e, ex, ey] = toStroke(stroke, x, y);
      /* blended only where two edges meet at a corner. Along an edge they share
         it would make a bulge, and between two that face each other, like the
         legs of the A, it would close the gap */
      const along = nx * ex + ny * ey;
      const k = Math.max(1e-6, ((FILLET * (1 - along)) / 2) * Math.min(1, Math.max(0, (along + 0.92) / 0.4)));
      const h = Math.max(0, k - Math.abs(d - e)) / k;
      const t = d < e ? h / 2 : 1 - h / 2;
      d = Math.min(d, e) - (h * h * k) / 4;
      [nx, ny] = [nx + (ex - nx) * t, ny + (ey - ny) * t];
      const l = Math.hypot(nx, ny) || 1;
      [nx, ny] = [nx / l, ny / l];
    }
    return d;
  };
}

/** which sides of a grid square the line comes in and goes out by, for each of
 *  the sixteen ways its corners can be inside: B(ottom), R(ight), T(op), L(eft) */
const CROSS = ["", "BL", "RB", "RL", "TR", "BLTR", "TB", "TL", "LT", "BT", "RBLT", "RT", "LR", "BR", "LB", ""];

export function traceField(shape: Shape, off: number, cell: number): Field {
  const f = distance(shape);
  const nx = Math.ceil((shape.wide + 0.45) / cell);
  const ny = Math.ceil((shape.tall + 0.45) / cell);
  const row = nx + 1;
  const g = new Float32Array(row * (ny + 1));
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) g[j * row + i] = f(i * cell + FROM, j * cell + FROM) - off;

  /* every side of every square has a number: twice its corner, plus one if it
     is an upright */
  const next = new Map<number, number>();
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const c = j * row + i;
      const s = +(g[c] < 0) | (+(g[c + 1] < 0) << 1) | (+(g[c + row + 1] < 0) << 2) | (+(g[c + row] < 0) << 3);
      const side = { B: c * 2, T: (c + row) * 2, L: c * 2 + 1, R: (c + 1) * 2 + 1 };
      for (let k = 0; k < CROSS[s].length; k += 2) next.set(side[CROSS[s][k] as "B"], side[CROSS[s][k + 1] as "B"]);
    }
  const onSide = (id: number): Dot => {
    const c = id >> 1;
    const upright = id & 1;
    const [i, j] = [c % row, Math.floor(c / row)];
    const t = g[c] / (g[c] - g[c + (upright ? row : 1)]);
    return [(i + (upright ? 0 : t)) * cell + FROM, (j + (upright ? t : 0)) * cell + FROM];
  };
  const loops: Edge[][] = [];
  while (next.size) {
    let id: number | undefined = next.keys().next().value;
    const loop: Edge[] = [];
    while (id !== undefined && next.has(id)) {
      loop.push(settle(f, off, onSide(id)));
      const to: number = next.get(id)!;
      next.delete(id);
      id = to;
    }
    if (loop.length > 8) loops.push(thin(loop));
  }
  loops.sort((a, b) => Math.abs(area(b)) - Math.abs(area(a)));

  return {
    loops,
    at(x, y) {
      const u = Math.min(nx - 1e-3, Math.max(0, (x - FROM) / cell));
      const v = Math.min(ny - 1e-3, Math.max(0, (y - FROM) / cell));
      const [i, j] = [u | 0, v | 0];
      const [p, q, c] = [u - i, v - j, j * row + i];
      return (g[c] * (1 - p) + g[c + 1] * p) * (1 - q) + (g[c + row] * (1 - p) + g[c + row + 1] * p) * q + off;
    },
  };
}

/** from where the grid says the line is to where it really is */
function settle(f: (x: number, y: number) => number, off: number, [x, y]: Dot): Edge {
  const e = 0.004;
  let [nx, ny] = [0, 0];
  for (let n = 0; n < 2; n++) {
    [nx, ny] = [f(x + e, y) - f(x - e, y), f(x, y + e) - f(x, y - e)];
    const l = Math.hypot(nx, ny) || 1;
    [nx, ny] = [nx / l, ny / l];
    const d = f(x, y) - off;
    [x, y] = [x - nx * d, y - ny * d];
  }
  return { x, y, nx, ny };
}

/** Keep the corners and let go of the straights. A long side has to face
 *  exactly one way from end to end, or the light bends across a flat wall. */
function thin(loop: Edge[]): Edge[] {
  const n = loop.length;
  const turned = (a: Edge, b: Edge) => Math.acos(Math.min(1, a.nx * b.nx + a.ny * b.ny));
  const start = loop.findIndex((p, i) => turned(p, loop[(i + 1) % n]) > 0.05);
  const out: Edge[] = [];
  for (let i = 0; i < n; ) {
    const from = loop[(start + 1 + i) % n];
    out.push(from);
    let far = i + 1;
    while (far + 1 < n) {
      const to = loop[(start + 2 + far) % n];
      const long = Math.hypot(to.x - from.x, to.y - from.y);
      if (turned(from, to) > (long > 0.12 ? 0.012 : 0.17)) break;
      far++;
    }
    i = far;
  }
  return out;
}

const area = (p: Edge[]) => p.reduce((s, a, i) => s + a.x * p[(i + 1) % p.length].y - p[(i + 1) % p.length].x * a.y, 0) / 2;
