import { bent, both, box, egg, fat, less, melt, mould, pair, rod, type At, type Dist } from "./mould";
import type { Form } from "./puff";

/* --------------------------------------------------------------------------
   JAY, AS A TOY. The parts of him that are moulded.

   Each is drawn round the joint it turns on: the head round the bottom of the
   neck, the top round the hips, an arm round the shoulder and pointing up. He is
   four units tall, in the worker.
   -------------------------------------------------------------------------- */

export type Part = "head" | "hair" | "top" | "upper" | "fore" | "fist" | "palm" | "legs" | "shoe" | "sole" | "deck";
export type Figure = Record<Part, Form>;

/** everything above a slope */
const above = (y0: number, up: number): Dist => (_, y, z) => (y0 + up * z - y) / Math.sqrt(1 + up * up);
const slab = (y0: number, y1: number): Dist => (_, y) => Math.max(y0 - y, y - y1);

/* ── the head, whose middle is .8 above the neck ── */
const SKULL = melt(0.3, egg([0, 0.88, 0], [0.73, 0.7, 0.68]), pair(egg([0.17, 0.5, 0.09], [0.36, 0.38, 0.5])));
const HEAD = melt(0.07, melt(0.05, SKULL, pair(egg([0.73, 0.76, -0.03], [0.11, 0.17, 0.12])), egg([0, 0.68, 0.71], [0.085, 0.08, 0.09])), rod([0, -0.1, -0.04], [0, 0.4, -0.04], 0.23));

/** a lock of hair: fat where it starts, and a soft point */
const lock = (a: At, b: At, c: At, d: At, r: number): Dist => bent([[...a, r * 0.9], [...b, r], [...c, r * 0.84], [...d, r * 0.5]], 0.08);
/** short at the sides and the back, close to his head */
const SIDES = both(0.04, less(0.04, fat(0.035, egg([0, 0.9, -0.03], [0.735, 0.715, 0.69])), pair(egg([0.76, 0.74, 0.03], [0.14, 0.2, 0.17]))), above(0.78, 1.02));
/** and all of it on top, up off the forehead and over to one side */
const SWEEP = melt(
  0.07,
  egg([0.02, 1.36, -0.1], [0.6, 0.3, 0.56]),
  lock([-0.46, 1.32, 0.4], [-0.5, 1.52, 0.42], [-0.32, 1.7, 0.36], [0, 1.76, 0.24], 0.15),
  lock([-0.24, 1.35, 0.5], [-0.24, 1.56, 0.58], [0, 1.74, 0.54], [0.36, 1.72, 0.42], 0.16),
  lock([0.02, 1.36, 0.52], [0.08, 1.54, 0.62], [0.36, 1.66, 0.58], [0.66, 1.54, 0.44], 0.16),
  lock([0.3, 1.33, 0.46], [0.42, 1.46, 0.5], [0.62, 1.47, 0.4], [0.76, 1.34, 0.26], 0.13),
  lock([-0.54, 1.28, 0.1], [-0.6, 1.46, 0.06], [-0.42, 1.64, 0], [-0.1, 1.72, -0.08], 0.15),
  lock([0.2, 1.4, 0], [0.34, 1.62, -0.06], [0.54, 1.56, -0.2], [0.66, 1.34, -0.28], 0.17),
  lock([-0.2, 1.4, -0.2], [-0.16, 1.62, -0.32], [-0.06, 1.52, -0.54], [0.06, 1.3, -0.64], 0.18),
);
const HAIR = melt(0.1, SIDES, SWEEP);

/* ── a hooded top, from the hips up ── */
const BODY = melt(0.16, egg([0, 0.3, 0], [0.5, 0.46, 0.37]), egg([0, 0.72, 0], [0.47, 0.5, 0.33]), pair(egg([0.34, 0.93, 0], [0.18, 0.17, 0.2])));
const HOOD = bent([[-0.16, 0.98, 0.32, 0.1], [-0.36, 1.12, 0.14, 0.13], [-0.34, 1.16, -0.18, 0.19], [0, 1.1, -0.36, 0.25], [0.34, 1.16, -0.18, 0.19], [0.36, 1.12, 0.14, 0.13], [0.16, 0.98, 0.32, 0.1]], 0.08);
const TOP = melt(0.035, BODY, HOOD, both(0.05, fat(0.05, BODY), slab(-0.12, 0.03)), both(0.05, fat(0.045, BODY), box([0, 0.27, 0.34], [0.3, 0.16, 0.2], 0.08)));

/* ── hands ── */
const FIST = melt(
  0.035,
  egg([0, 0.15, -0.02], [0.15, 0.14, 0.11]),
  ...[-0.105, -0.035, 0.035, 0.105].map((x) => bent([[x, 0.2, -0.06, 0.045], [x, 0.29, 0.03, 0.047], [x, 0.23, 0.12, 0.046], [x, 0.14, 0.11, 0.04]], 0.02)),
  bent([[0.12, 0.08, 0.03, 0.05], [0.14, 0.13, 0.12, 0.05], [0.05, 0.16, 0.165, 0.045]], 0.03),
);
const PALM = melt(
  0.045,
  egg([0, 0.15, 0], [0.155, 0.17, 0.075]),
  ...[-0.105, -0.035, 0.035, 0.105].map((x, i) => rod([x, 0.22, 0], [x * 1.25, 0.4 + (i % 3 ? 0.05 : 0), 0.03], 0.05, 0.044)),
  bent([[-0.1, 0.08, 0.01, 0.055], [-0.2, 0.17, 0.05, 0.052], [-0.22, 0.27, 0.08, 0.046]], 0.03),
);

/* ── legs, from the board up: knees out and a little bent ── */
const LEGS = melt(0.1, egg([0, 1.02, 0], [0.43, 0.24, 0.33]), pair(bent([[0.2, 0.96, 0, 0.23], [0.4, 0.6, 0.12, 0.2], [0.47, 0.24, 0, 0.175]], 0.1)), pair(rod([0.468, 0.27, 0.005], [0.472, 0.21, 0], 0.195)));
const LAST = rod([0, 0.06, -0.13], [0, 0.06, 0.2], 0.185, 0.2);
const SHOE = both(0.03, melt(0.12, egg([0, 0.13, 0.18], [0.185, 0.14, 0.22]), egg([0, 0.2, -0.1], [0.17, 0.18, 0.2])), slab(0.07, 0.5));
const SOLE = both(0.03, LAST, slab(0, 0.1));

/** a skateboard's deck, turned up at both ends. Its top is at 0 in the middle */
const rise = (x: number) => 0.19 * Math.max(0, Math.min(1, (Math.abs(x) - 0.66) / 0.6)) ** 1.7;
const PLAN = (x: number, y: number, z: number) => rod([-0.86, 0, 0], [0.86, 0, 0], 0.33)(x, y * 0.2, z);
const DECK: Dist = (x, y, z) => both(0.06, PLAN, slab(-0.1, 0))(x, y - rise(x), z) * 0.85;

export function figure(light: boolean): Figure {
  const s = light ? 1.35 : 1;
  return {
    head: mould(HEAD, [-0.95, -0.4, -0.8], [0.95, 1.7, 0.9], 0.085 * s),
    hair: mould(HAIR, [-0.95, 0.1, -0.95], [1.05, 2.05, 0.95], 0.07 * s),
    top: mould(TOP, [-0.75, -0.3, -0.75], [0.75, 1.45, 0.6], 0.07 * s),
    upper: mould(rod([0, 0, 0], [0, 0.56, 0], 0.2, 0.165), [-0.25, -0.25, -0.25], [0.25, 0.8, 0.25], 0.08 * s),
    fore: mould(melt(0.03, rod([0, 0, 0], [0, 0.42, 0], 0.166, 0.15), rod([0, 0.4, 0], [0, 0.45, 0], 0.172)), [-0.25, -0.25, -0.25], [0.25, 0.7, 0.25], 0.07 * s),
    fist: mould(FIST, [-0.25, -0.05, -0.2], [0.25, 0.4, 0.28], 0.04 * s),
    palm: mould(PALM, [-0.35, -0.1, -0.15], [0.25, 0.55, 0.2], 0.042 * s),
    legs: mould(LEGS, [-0.75, -0.05, -0.45], [0.75, 1.35, 0.45], 0.085 * s),
    shoe: mould(SHOE, [-0.25, 0, -0.36], [0.25, 0.46, 0.46], 0.058 * s),
    sole: mould(SOLE, [-0.25, -0.05, -0.4], [0.25, 0.16, 0.46], 0.05 * s),
    deck: mould(DECK, [-1.3, -0.2, -0.42], [1.3, 0.32, 0.42], 0.055 * s),
  };
}
