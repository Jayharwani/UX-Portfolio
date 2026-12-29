/* --------------------------------------------------------------------------
   HOW BIG THE COVER'S PICTURE IS.

   The name is between two things that are set in pixels, the row along the top
   and the words under the stage, and how much of the screen those take is
   anybody's guess on a phone held sideways. So they are measured, and the scene
   gets what is left. The camera and the photograph both ask here, which is why
   they are laid out alike.
   -------------------------------------------------------------------------- */

/** in units of the scene: the least that has to be in view, and how far it is
 *  from the middle of that up to the top of everything and down to the edge of
 *  the stage. Upright, Jay is on top, with the greeting next to him. */
const WIDE = { wide: 20.4, high: 10.9, up: 4.3, down: 3.45 };
const TALL = { wide: 9.7, high: 21, up: 9.3, down: 6.06 };
/** and how much air there is under the top row, and over the words */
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
  const tall = stage.clientWidth < stage.clientHeight;
  return {
    head: (film ? film.offsetTop + film.offsetHeight : 0) + AIR,
    foot: (tall ? stage.clientHeight - who.offsetTop : Math.max(...signs.map((s) => s.offsetHeight))) + GAP,
  };
}

/** How many pixels to a unit, and how many units to raise the picture by. */
export function frame(width: number, height: number, { head, foot }: Room) {
  const { wide, high, up, down } = width < height ? TALL : WIDE;
  const unit = Math.min(width / wide, height / high, (height - head - foot) / (up + down));
  const half = height / unit / 2;
  return { unit, lift: Math.max(foot / unit - half + down, Math.min(0, half - up - head / unit)) };
}
