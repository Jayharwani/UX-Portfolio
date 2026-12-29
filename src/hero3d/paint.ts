/* --------------------------------------------------------------------------
   COLOUR, WITHOUT THREE.

   The letters are painted in a worker, which must not load three, so colours
   are three plain numbers here, in linear light: what a lamp multiplies.
   -------------------------------------------------------------------------- */

/** The .cx tokens from comic.css. scripts/check-tokens.mjs fails if the two
 *  ever disagree. Everything in the hero is one of these or a mix of two. */
export const TOKENS = {
  ink: "#141833",
  inkSoft: "#565e9c",
  paper: "#fffdf7",
  sun: "#ffc93c",
  sunPale: "#ffe08a",
  sunDeep: "#f3a92b",
  blue: "#3e74ff",
  red: "#ff5d3d",
  green: "#5fd48a",
  lilac: "#c9a7ff",
  coral: "#ff9478",
  orange: "#ffab40",
  brown: "#8a4b32",
  glass: "#c4f0ff",
  sea: "#2fbccb",
  night: "#1b2152",
};

export type RGB = [r: number, g: number, b: number];
export type Paint = string | RGB;

export const linear = (p: Paint): RGB =>
  typeof p === "string"
    ? ([1, 3, 5].map((i) => {
        const v = parseInt(p.slice(i, i + 2), 16) / 255;
        return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
      }) as RGB)
    : p;
export const mix = (a: Paint, b: Paint, t: number): RGB => {
  const to = linear(b);
  return linear(a).map((v, i) => v + (to[i] - v) * t) as RGB;
};

/** What a surface is like to touch, one number each: how rough, how much of a
 *  metal, how much lacquer over the top, and how much light of its own. They
 *  travel with every vertex, so one shader can draw every toy there is. */
export interface Finish {
  paint: RGB;
  rough: number;
  metal: number;
  coat: number;
  glow: number;
}
/** Light bounces about in a small room. A little of a thing's own colour, all
 *  the way round it, is what keeps its far side from going black at night. */
const BOUNCE = 0.045;
/** matte: shells, walls, the patty */
export const clay = (paint: Paint, more: Partial<Finish> = {}): Finish => ({ paint: linear(paint), rough: 0.62, metal: 0, coat: 0, glow: BOUNCE, ...more });
/** lacquered: Pinch, buttons, coins, tiles */
export const gloss = (paint: Paint, more: Partial<Finish> = {}): Finish => clay(paint, { rough: 0.28, coat: 1, ...more });
