/* --------------------------------------------------------------------------
   THE FIRST PAGE IS ALREADY THERE.

   While there is a ride it lies on top of the cover, out of sight, and is seen
   through a round window that is the ball: the scene says where that is and how
   big, once a frame, and this cuts the page to it. The page itself never moves,
   so whatever used to be tied to where it is goes by how open the window is.

   Until there is a scene, and again after there was one, it is simply either
   open or shut, by how far down the page somebody is.
   -------------------------------------------------------------------------- */

/** in pixels on the screen, and how open: 0 is shut and 1 is the whole of it */
export interface Hole {
  x: number;
  y: number;
  r: number;
  open: number;
}
type Hear = (open: number) => void;

/** the line round it, in pixels */
const LINE = 7;
const heard = new Set<Hear>();
let page: HTMLElement | null = null;
let ring: HTMLElement | null = null;
/** the way in for a keyboard, for as long as the page is shut */
let door: HTMLElement | null = null;
/** pixels of scroll, from the top to where the first page has the screen */
let long = 0;
let open = 1;
let driven = false;

/** how far down the first page is, or 0 where there is no ride */
export const rideLong = () => long;
export const opened = () => open;
/** hears it now, and whenever it changes */
export function whenOpen(hear: Hear): () => void {
  heard.add(hear);
  hear(open);
  return () => void heard.delete(hear);
}

function show({ x, y, r, open: now }: Hole) {
  if (!page || !ring) return;
  const at = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
  const whole = now >= 1;
  /* hidden, and not only cut away, or a keyboard could get to its links */
  page.style.visibility = now ? "visible" : "hidden";
  if (door) door.style.visibility = now ? "hidden" : "visible";
  page.style.clipPath = whole ? "none" : `circle(${r.toFixed(1)}px at ${at})`;
  page.style.opacity = whole ? "" : Math.min(1, now / 0.05).toFixed(3);
  ring.style.visibility = now && !whole ? "visible" : "hidden";
  ring.style.clipPath = `circle(${(r + LINE * Math.min(1, now / 0.12)).toFixed(1)}px at ${at})`;
  if (now === open) return;
  open = now;
  for (const hear of heard) hear(open);
}

/** from the scene, for as long as there is one */
export function throughHole(hole: Hole) {
  driven = true;
  show(hole);
}
export function noHole() {
  driven = false;
}
/** once a frame. All it does is catch up when nobody else is looking after it */
export function restHole() {
  if (driven || !long) return;
  const now = +(window.scrollY >= long - 2);
  if (now !== open) show({ x: 0, y: 0, r: 0, open: now });
}

/** For as long as it takes to paint it, and with nobody seeing. `play` puts the
 *  page in the pose it has when the window is so far open. What comes back shuts
 *  it again, unless it has been opened in the meantime. Nothing comes back if it
 *  is not shut */
export function rehearse(lay: (page: HTMLElement, ring: HTMLElement, play: Hear) => () => void): (() => void) | null {
  if (!page || !ring || open) return null;
  const lift = lay(page, ring, (half) => heard.forEach((hear) => hear(half)));
  return () => {
    lift();
    if (!page || open) return;
    for (const hear of heard) hear(0);
    show({ x: 0, y: 0, r: 0, open: 0 });
  };
}

export function measureRide(root: HTMLElement) {
  const [cover, stage] = [".cx-hero", ".cx-stage"].map((c) => root.querySelector<HTMLElement>(c)!);
  long = root.hasAttribute("data-ride") ? cover.offsetHeight - stage.offsetHeight : 0;
}
/** with a ride to go on, the first page starts out of sight */
export function setHole(root: HTMLElement): () => void {
  measureRide(root);
  if (!long) return () => {};
  page = root.querySelector<HTMLElement>("#work .cx-card");
  ring = root.querySelector<HTMLElement>(".cx-ring");
  door = root.querySelector<HTMLElement>(".cx-door");
  open = -1;
  restHole();
  return () => {
    page?.removeAttribute("style");
    ring?.removeAttribute("style");
    page = ring = door = null;
    [long, open, driven] = [0, 1, false];
  };
}
