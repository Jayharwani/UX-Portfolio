import earcut from "three/src/extras/lib/earcut.js";
import { TOKENS as T, linear, mix, type RGB } from "./paint";
import { traceField, type Dot, type Field } from "./trace";

/* --------------------------------------------------------------------------
   THE LETTERS, WHICH ARE ROOMS.

   Each is a few straight strokes, thickened by a distance field and then swept
   round with one cross-section: up the outside, over a rounded lip, down the
   inside, across to the back wall. The shell is always paper; the colour
   starts just inside the lip and gets darker the further back it goes, which
   is most of what makes a room feel deep.

   Runs in the worker, so: plain arrays, no three. (Its triangulator is one
   small file with nothing behind it.)
   -------------------------------------------------------------------------- */

export type Key = "J" | "A" | "Y";
export const KEYS: Key[] = ["J", "A", "Y"];
export const DEPTH = 1.8;

interface Letter {
  wide: number;
  tall: number;
  paint: string;
  strokes: Dot[][];
}
const rect = (x0: number, y0: number, x1: number, y1: number): Dot[] => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
];
export const LETTERS: Record<Key, Letter> = {
  J: {
    wide: 3.5,
    tall: 5,
    paint: T.coral,
    strokes: [
      rect(2.05, 0.9, 3.15, 4.65),
      rect(1.2, 3.95, 3.15, 4.65),
      [[0.35, 0.8], [0.8, 0.35], [2.6, 0.35], [3.15, 0.9], [3.15, 1.7], [0.35, 1.7]],
      rect(0.35, 0.8, 0.95, 2.3),
    ],
  },
  A: {
    wide: 4.2,
    tall: 5,
    paint: T.green,
    strokes: [
      [[0.35, 0.35], [1.1, 0.35], [1.6, 4.2], [1.15, 4.65]],
      [[3.1, 0.35], [3.85, 0.35], [3.05, 4.65], [2.6, 4.2]],
      rect(1.15, 4.2, 3.05, 4.65),
      rect(0.95, 1.5, 3.25, 1.9),
    ],
  },
  Y: {
    wide: 4.2,
    tall: 5,
    paint: T.sea,
    strokes: [
      [[0.35, 4.65], [1.2, 4.65], [2.5, 2.5], [1.55, 2]],
      [[3.85, 4.65], [3, 4.65], [1.7, 2.5], [2.65, 2]],
      rect(1.5, 0.35, 2.7, 2.6),
    ],
  },
};

/** Upright, his name is still on one line, and the letters are as wide as ever
 *  and this much taller: a poster's, with strokes no fatter than before. What
 *  moves is where a stroke ends, by this share of it. */
export const GROW = 5;
const MOVES: Record<Key, (y: number) => number> = {
  J: (y) => +(y > 3),
  A: (y) => (y > 3 ? 1 : y > 1.2 ? 0.3 : 0),
  Y: (y) => (y > 3 ? 1 : y > 1.5 ? 0.7 : 0),
};
const POSTER = Object.fromEntries(
  KEYS.map((k) => [k, { ...LETTERS[k], tall: LETTERS[k].tall + GROW, strokes: LETTERS[k].strokes.map((s) => s.map(([x, y]): Dot => [x, y + GROW * MOVES[k](y)])) }]),
) as Record<Key, Letter>;
export const lettersFor = (tall: boolean) => (tall ? POSTER : LETTERS);

/** how far outside the strokes the middle of the shell runs, and half its thickness */
const MIDDLE = 0.265;
const HALF = 0.11;
/** where the back wall starts, inside the room's rounded corners */
const COVE = 0.07;
const FRONT = DEPTH / 2;
const WALL = -DEPTH / 2 + 0.05;

export interface Room {
  position: Float32Array;
  normal: Float32Array;
  color: Float32Array;
  /** rough, metal, coat, glow */
  finish: Uint8Array;
  uv: Float32Array;
  index: Uint32Array;
  /** the back wall: colour, halftone, and shade that deepens toward every edge */
  picture: { data: Uint8Array; width: number; height: number };
}

/** one step round the cross-section: how far out, how far forward, and which
 *  way it faces there */
interface Step {
  o: number;
  z: number;
  no: number;
  nz: number;
  paint: RGB;
}
/** a quarter turn round o, z. `sign` is -1 for a corner you look into */
const bend = (o: number, z: number, r: number, from: number, to: number, n: number, paint: (z: number) => RGB, sign = 1): Step[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = ((from + ((to - from) * i) / n) * Math.PI) / 180;
    const [no, nz] = [Math.cos(a), Math.sin(a)];
    const at = z + nz * r * sign;
    return { o: o + no * r * sign, z: at, no, nz, paint: paint(at) };
  });

function crossSection(paint: string, fine: boolean): { shell: Step[]; lining: Step[] } {
  const paper = linear(T.paper);
  const [lip, back] = [0.085, 0.05];
  const lipSteps = fine ? 6 : 4;
  const shell = [
    ...bend(HALF - back, -FRONT + back, back, -90, 0, 3, () => paper),
    ...bend(HALF - lip, FRONT - lip, lip, 0, 90, lipSteps, () => paper),
    ...bend(-HALF + lip, FRONT - lip, lip, 90, 180, lipSteps, () => paper),
    { o: -HALF, z: FRONT - 0.12, no: -1, nz: 0, paint: paper },
  ];
  const [near, far] = [mix(paint, T.paper, 0.1), mix(paint, T.ink, 0.3)];
  const deep = (z: number) => mix(near, far, Math.max(0, (FRONT - 0.12 - z) / (FRONT - 0.12 - WALL)) ** 1.3);
  const straight = [0, 0.2, 0.42, 0.68].map((t) => {
    const z = FRONT - 0.12 + (WALL + COVE - FRONT + 0.12) * t;
    return { o: -HALF, z, no: -1, nz: 0, paint: deep(z) };
  });
  return { shell, lining: [...straight, ...bend(-HALF - COVE, WALL + COVE, COVE, 180, 90, fine ? 5 : 3, deep, -1)] };
}

/** `light` is the coarser one a phone gets */
export function buildRoom(key: Key, light: boolean, tall: boolean): Room {
  const letter = lettersFor(tall)[key];
  const field = traceField(letter, MIDDLE, light ? 0.05 : 0.04);
  const at: number[] = [];
  const facing: number[] = [];
  const color: number[] = [];
  const finish: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  const scale = light ? 64 : 96;
  const [across, up] = [letter.wide + 0.5, letter.tall + 0.5];
  /* everything but the back wall reads one white corner of the picture */
  const plain = [2 / (across * scale), 2 / (up * scale)];

  const point = (x: number, y: number, z: number, n: number[], c: RGB, f: number[], picture = false) => {
    at.push(x, y, z);
    facing.push(...n);
    color.push(...c);
    finish.push(...f);
    uv.push(...(picture ? [(x + 0.25) / across, (y + 0.25) / up] : plain));
  };
  /** whichever way round makes it face the way its corners say they face */
  const face = (a: number, b: number, c: number) => {
    const e = (p: number, q: number) => [0, 1, 2].map((k) => at[q * 3 + k] - at[p * 3 + k]);
    const [u, v] = [e(a, b), e(a, c)];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const same = [0, 1, 2].reduce((s, k) => s + n[k] * (facing[a * 3 + k] + facing[b * 3 + k] + facing[c * 3 + k]), 0);
    index.push(a, ...(same < 0 ? [c, b] : [b, c]));
  };

  const { shell, lining } = crossSection(letter.paint, !light);
  const sweep = (steps: Step[], f: number[]) => {
    for (const loop of field.loops) {
      const first = at.length / 3;
      const [n, k] = [loop.length, steps.length];
      for (const { x, y, nx, ny } of loop) for (const s of steps) point(x + nx * s.o, y + ny * s.o, s.z, [nx * s.no, ny * s.no, s.nz], s.paint, f);
      for (let i = 0; i < n; i++)
        for (let j = 0; j < k - 1; j++) {
          const [a, b] = [first + i * k + j, first + ((i + 1) % n) * k + j];
          face(a, b, a + 1);
          face(a + 1, b, b + 1);
        }
    }
  };
  const sheet = (o: number, z: number, nz: number, c: RGB, f: number[], picture: boolean) => {
    const first = at.length / 3;
    const flat = field.loops.map((loop) => loop.flatMap(({ x, y, nx, ny }) => [x + nx * o, y + ny * o]));
    const holes = flat.slice(1).map((_, i) => flat.slice(0, i + 1).reduce((s, l) => s + l.length / 2, 0));
    const all = flat.flat();
    for (let i = 0; i < all.length; i += 2) point(all[i], all[i + 1], z, [0, 0, nz], c, f, picture);
    const tri = earcut(all, holes);
    for (let i = 0; i < tri.length; i += 3) face(first + tri[i], first + tri[i + 1], first + tri[i + 2]);
  };
  sweep(shell, [0.5, 0, 0, 0]);
  sweep(lining, [0.72, 0, 0, 0.17]);
  sheet(-HALF - COVE, WALL, 1, [1, 1, 1], [0.85, 0, 0, 0.22], true);
  sheet(HALF - 0.05, -FRONT, -1, linear(T.paper), [0.5, 0, 0, 0], false);

  return {
    position: new Float32Array(at),
    normal: new Float32Array(facing),
    color: new Float32Array(color),
    finish: Uint8Array.from(finish, (v) => Math.round(v * 255)),
    uv: new Float32Array(uv),
    index: new Uint32Array(index),
    picture: paintWall(field, letter.paint, Math.round(across * scale), Math.round(up * scale), scale),
  };
}

const DOTS = 5.2;
/** Row 0 is the bottom one, which is the way up a texture wants it. */
function paintWall(field: Field, paint: string, width: number, height: number, scale: number) {
  const data = new Uint8Array(width * height * 4);
  const [base, dark, high] = [linear(paint), mix(paint, T.ink, 0.42), mix(paint, T.paper, 0.16)];
  /* the wall is lightest at the top of the letter, so colours only change by row */
  const screen = Uint8Array.from({ length: 4096 }, (_, i) => {
    const v = i / 4095;
    return Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));
  });
  const soft = (DOTS * 1.5) / scale;
  for (let j = 0; j < height; j++) {
    const y = j / scale - 0.25;
    const row = mix(base, high, Math.min(1, Math.max(0, (y - 2.4) / 3)));
    const floor = 0.28 * Math.max(0, 1 - y / 4.6);
    for (let i = 0; i < width; i++) {
      const x = i / scale - 0.25;
      const inside = Math.max(0, MIDDLE - HALF - COVE - field.at(x, y));
      const [p, q] = [(x + y) * DOTS, (x - y) * DOTS];
      const spot = Math.hypot(p - Math.floor(p) - 0.5, q - Math.floor(q) - 0.5);
      const ink = 0.1 * Math.min(1, Math.max(0, (0.2 - spot) / soft + 0.5));
      const shade = Math.min(1, Math.exp(-inside / 0.17) * 0.75 + floor + ink);
      const o = (j * width + i) * 4;
      const corner = i < 4 && j < 4;
      for (let k = 0; k < 3; k++) data[o + k] = corner ? 255 : screen[((row[k] + (dark[k] - row[k]) * shade) * 4095) | 0];
      data[o + 3] = 255;
    }
  }
  return { data, width, height };
}
