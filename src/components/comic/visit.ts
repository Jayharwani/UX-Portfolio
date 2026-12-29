/* What this visit gets. */

const SEEN = "cx-intro";

/** Every time the page is loaded or refreshed, and not on the way back from a
 *  case study: the script in index.html works that out and leaves the answer on
 *  the page. Not on a link into the middle of it either, and never for somebody
 *  who has asked for less motion. */
export function wantsIntro(): boolean {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  if (window.location.hash || window.scrollY > 40) return false;
  return document.documentElement.hasAttribute("data-intro");
}

/* Somebody who presses something while it is still loading has skipped the
   intro just as surely as somebody who does it half way through. */
const PRESSES = ["click", "keydown", "wheel", "touchmove"] as const;
let early = false;
const press = (e: Event) => {
  if (!(e as KeyboardEvent).metaKey) early = true;
};
export function listenEarly() {
  early = false;
  for (const type of PRESSES) window.addEventListener(type, press, { capture: true, passive: true });
}
/** whether they did. Asked once, when the scene is ready to take over */
export function pressed(): boolean {
  for (const type of PRESSES) window.removeEventListener(type, press, { capture: true });
  return early;
}

export function introPlayed() {
  document.documentElement.removeAttribute("data-intro");
  try {
    sessionStorage.setItem(SEEN, "1");
  } catch {
    /* storage is off, so it plays on the way back as well: no harm done */
  }
}

/** Whether the 3D hero is worth fetching. A browser that says yes here and
 *  then cannot open a fast context gets the still picture, a moment later. */
export function can3D(): boolean {
  const { saveData } = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection ?? {};
  return !saveData && typeof WebGL2RenderingContext !== "undefined" && typeof Worker !== "undefined";
}
