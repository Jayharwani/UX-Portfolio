import type { Key } from "../hero3d/letters";

/* --------------------------------------------------------------------------
   THE PLANS OF THE OFFICE.

   Three floors, with the street at 0. Three rooms on the ground, three at the
   top, and in between a floor with nothing in it but a hole the shape of his
   name and its full stop. No three in here: the worker reads it as well.
   -------------------------------------------------------------------------- */

export const WIDE = 12.6;
export const TOP = 10.5;
const GROUND = 0.42;
export const MIDDLE = 3.42;
export const UPPER = 7.44;

/** one room, and where each of them stands: along the top first, which is the
 *  order of the list on the page */
export const ROOM = { wide: 3.62, high: 2.62, deep: 2.3 };
export const ROOMS = [UPPER, GROUND].flatMap((y) => [-4.05, 0, 4.05].map((x) => ({ x, y })));

/** how big his letters are next to the ones on the cover, where each of them
 *  starts, and what they stand on */
export const K = 0.68;
export const AT: Record<Key | "dot", number> = { J: -7.35, A: -3.6, Y: 0.75, dot: 6.3 };
export const BASE = MIDDLE + 0.32;
/** the full stop is this big, and the hole for it a little bigger */
export const STOP = 1.02 * K;
export const SOCKET = { x: AT.dot * K, y: BASE + 1.05 * K, r: 1.1 * K };

/** Seconds after the footer comes into view: the office gets up, the rooms fill,
 *  and he slides in along the street. */
export const ENTER = { house: 0.1, rooms: 0.55, slide: [0.55, 1.75], done: 2.3 } as const;
/** Seconds after he is let go of: he is lined up, he is in, Pinch lets go of the
 *  full stop, and that is in as well. */
export const FIT = { line: 0.5, slot: 0.72, drop: 0.98, stop: 1.92 } as const;
