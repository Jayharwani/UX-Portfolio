/* --------------------------------------------------------------------------
   HOW BIG THE COVER'S PICTURE IS.

   The name is between two things that are set in pixels, the row along the top
   and the words under the stage, and how much of the screen those take is
   anybody's guess on a phone held sideways. So they are measured, and the scene
   gets what is left. The camera and the photograph both ask here, which is why
   they are laid out alike.
   -------------------------------------------------------------------------- */

/** Is the screen taller than it is wide? The stylesheet asks the same thing in
 *  the same words, so the two can never disagree. */
export const upright = () => window.matchMedia("(max-aspect-ratio: 1 / 1)").matches;

/** in units of the scene: the least that has to be in view, and how far it is
 *  from the middle of that up to the top of everything and down to the edge of
 *  the stage. The width has the pencil in it, on the far side of Jay, and
 *  upright the height has the greeting. */
const WIDE = { wide: 18.8, high: 10.9, up: 4.3, down: 3.45 };
const TALL = { wide: 16, high: 14, up: 6.5, down: 6.9 };
/** and the same while Jay is turning over above it, which takes more room */
const FLIP = { wide: { wide: 18.8, high: 13, up: 8.35, down: 3.45 }, tall: { wide: 16, high: 14, up: 11.5, down: 6.9 } };
/** and this is how much air there is under the top row, and over the words */
const AIR = 14;
const GAP = 8;

/** what the page keeps for itself, in pixels: along the top, and at the foot */
export interface Room {
  head: number;
  foot: number;
}

export function roomOn(stage: HTMLElement): Room {
  const film = document.querySelector<HTMLElement>(".cx-film");
  const who = stage.querySelector<HTMLElement>(".cx-who")!;
  const signs = [...who.children] as HTMLElement[];
  return {
    head: (film ? film.offsetTop + film.offsetHeight : 0) + AIR,
    foot: (upright() ? stage.clientHeight - who.offsetTop : Math.max(...signs.map((s) => s.offsetHeight))) + GAP,
  };
}

/** How many pixels to a unit, and how many units to raise the picture by. In
 *  the air he may go past the top row when there is nothing in the middle of it,
 *  and upright there is. */
export function frame(width: number, height: number, { head: row, foot }: Room, flip = false) {
  const tall = upright();
  const { wide, high, up, down } = flip ? FLIP[tall ? "tall" : "wide"] : tall ? TALL : WIDE;
  const head = flip && !tall ? 0 : row;
  const left = height - head - foot;
  const unit = Math.min(width / wide, height / high, left / (up + down));
  const half = height / unit / 2;
  const top = half - up - head / unit;
  /* upright there is room to spare, and it is shared out above and below */
  return { unit, lift: tall ? top - (left / unit - up - down) * 0.56 : Math.max(foot / unit - half + down, Math.min(0, top)) };
}
