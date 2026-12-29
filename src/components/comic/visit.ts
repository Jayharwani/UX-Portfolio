/* What this visit gets. */

const SEEN = "cx-intro";

/** Once per browser session. Not on a link into the middle of the page, and
 *  never for somebody who has asked for less motion. */
export function wantsIntro(): boolean {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  if (window.location.hash || window.scrollY > 40) return false;
  try {
    return !sessionStorage.getItem(SEEN);
  } catch {
    return true;
  }
}

export function introPlayed() {
  try {
    sessionStorage.setItem(SEEN, "1");
  } catch {
    /* storage is off, so it plays again: no harm done */
  }
}

/** Whether the 3D hero is worth fetching. A browser that says yes here and
 *  then cannot open a fast context still gets the 2D one, a moment later. */
export function can3D(): boolean {
  const { saveData } = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection ?? {};
  return !saveData && typeof WebGL2RenderingContext !== "undefined" && typeof Worker !== "undefined";
}
