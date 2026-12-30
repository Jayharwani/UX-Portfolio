import { carve } from "../hero3d/carve";
import { KEYS, LETTERS, type Key } from "../hero3d/letters";
import type { Outline } from "../hero3d/outline";
import type { Form } from "../hero3d/puff";
import { traceField } from "../hero3d/trace";
import { AT, BASE, K, ROOM, ROOMS, SOCKET, TOP, WIDE } from "./plan";

/* The front of the office with its holes, and the letters that fit them. Cut from
   the same strokes as the ones on the cover, and off to one side: it is a tenth of
   a second of arithmetic, in the middle of somebody's scrolling. */

export type Cut = Record<Key, Form> & { front: Form };
type Line = [x: number, y: number][];

/** how far out from the strokes the edge of a letter is, how much smaller he is
 *  than that, and how much bigger his hole: an exact fit flickers */
const EDGE = 0.35;
const [LESS, MORE] = [0.02, 0.07];
const ROUND = 0.1;
const LIP = 0.07;

/** carve reads a drawing, in which y goes down */
const drawn = (line: Line) => line.flatMap(([x, y]) => [x, -y]);
const letter = (k: Key, off: number): Line[] => traceField(LETTERS[k], off, 0.05).loops.map((loop) => loop.map(({ x, y }) => [x, y]));
const arc = (x: number, y: number, r: number, from: number, n: number): Line =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = ((from + i / n) * Math.PI) / 2;
    return [x + Math.cos(a) * r, y + Math.sin(a) * r];
  });
/** a box with round corners, from its bottom left one */
const box = (x: number, y: number, w: number, h: number, r: number): Line => [
  ...arc(x + w - r, y + r, r, 3, 6),
  ...arc(x + w - r, y + h - r, r, 0, 6),
  ...arc(x + r, y + h - r, r, 1, 6),
  ...arc(x + r, y + r, r, 2, 6),
];

function front(): Form {
  const there = (k: Key, line: Line): Line => line.map(([x, y]) => [(x + AT[k]) * K, y * K + BASE]);
  /* a hole is cut a lip too wide, and the lip fills it in again */
  const lip = LIP / K;
  const holes = ROOMS.map(({ x, y }) => box(x - ROOM.wide / 2 - LIP, y - LIP, ROOM.wide + LIP * 2, ROOM.high + LIP * 2, 0.36));
  for (const k of KEYS) holes.push(there(k, letter(k, EDGE + MORE + lip)[0]));
  holes.push([0, 1, 2, 3].flatMap((a) => arc(SOCKET.x, SOCKET.y, SOCKET.r + LIP, a, 10).slice(1)));
  /* and the middle of the A is an island in its own hole */
  const island = there("A", letter("A", EDGE + MORE + lip)[1]);
  const slab: Outline[] = [
    { outer: drawn(box(-WIDE / 2 + LIP, LIP, WIDE - LIP * 2, TOP - LIP * 2, 0.4)), holes: holes.map(drawn) },
    { outer: drawn(island), holes: [] },
  ];
  return carve(slab, { deep: 0.64, round: LIP, grow: LIP });
}
const piece = (k: Key): Form => {
  const [outer, ...holes] = letter(k, EDGE - LESS - ROUND).map(drawn);
  return carve([{ outer, holes }], { deep: 1.8, round: ROUND, grow: ROUND });
};

self.onmessage = () => {
  const cut: Cut = { front: front(), J: piece("J"), A: piece("A"), Y: piece("Y") };
  self.postMessage(cut, { transfer: Object.values(cut).flatMap((f) => [f.position, f.normal, f.index].map((a) => a.buffer as ArrayBuffer)) });
};
