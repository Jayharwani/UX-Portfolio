import { ScrollTrigger } from "gsap/ScrollTrigger";
import { rehearse } from "./porthole";

/* --------------------------------------------------------------------------
   THE FIRST COAT.

   The first time a browser paints something it has to work out how, and that
   stops everything, the scene as well. For the first page it came to more than a
   second on a phone, in the very moment the ball opens.

   So while the cover is resting and nobody has touched anything, the page is
   laid over it a piece at a time, for a few frames each, and so faint that it
   is not there. After that it has all been painted once.
   -------------------------------------------------------------------------- */

/** not nothing, or it would not be painted, and too little for a screen to show */
const FAINT = "0.004";
/** milliseconds */
const LONG = 60;
/** how open the window is meanwhile, for the pieces: they are all there and still
 *  on their way in. The page is painted as it is when that starts */
const HALF = 0.42;

/** The frames first, because they are most of the work, and somebody may not wait
 *  for the rest. Small things before what they are in, and last of all the page */
const pieces = (page: HTMLElement) => [
  ...[...page.querySelectorAll<HTMLElement>(".cx-panel")].flatMap((frame) => [...[...frame.querySelectorAll<HTMLElement>(".cx-cell, .cx-cell > *, .cx-switch > *")].reverse(), frame]),
  ...page.querySelectorAll<HTMLElement>(".cx-rim, .cx-page-head > *, .cx-acts"),
  page,
];
let next = 0;

/** The next piece. False when all of them have been done */
export function coat(): boolean {
  if (next < 0) return false;
  const dry = rehearse((page, ring, play) => {
    const piece = pieces(page)[next];
    const whole = piece === page;
    next = whole ? -1 : next + 1;
    play(whole ? 0 : HALF);
    const pin = page.parentElement!;
    const strip = page.querySelector<HTMLElement>(".cx-strip")!;
    const stood = strip.style.transform;
    pin.style.translate = `0 ${((whole ? 0 : innerHeight * 0.16) - piece.getBoundingClientRect().top).toFixed(0)}px`;
    /* it leans when the page is moving, and that is painted another way */
    strip.style.transform = "skewY(1.5deg)";
    page.inert = true;
    page.style.opacity = ring.style.opacity = FAINT;
    page.style.clipPath = ring.style.clipPath = `circle(${whole ? 30 : 90}% at 50% 50%)`;
    piece.style.visibility = "visible";
    if (whole) ring.style.visibility = "visible";
    return () => {
      page.inert = false;
      strip.style.transform = stood;
      pin.style.translate = piece.style.visibility = ring.style.opacity = "";
    };
  });
  if (!dry) return false;
  /* and at once, if the page is about to be measured: it is not in its place */
  const end = () => {
    window.clearTimeout(timer);
    ScrollTrigger.removeEventListener("refreshInit", end);
    dry();
  };
  const timer = window.setTimeout(end, next < 0 ? LONG * 3 : LONG);
  ScrollTrigger.addEventListener("refreshInit", end);
  return true;
}
