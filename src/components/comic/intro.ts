import { gsap } from "gsap";
import { FOLDS } from "./Boat";
import type { Afloat } from "./afloat";

/* --------------------------------------------------------------------------
   THE TITLE SEQUENCE.

   A blank sheet. A pencil designs something on it. It folds itself into a
   boat, the sea comes in underneath, and Pinch turns out to be aboard. That is
   "Designs it. Then ships it." acted out before a word of it is on screen, and
   it ends on the hero itself rather than cutting to it: the boat that is
   folded is the boat that is then floating there.

   It never holds anybody up. The first key, press or scroll runs the rest of
   it at five times the speed.
   -------------------------------------------------------------------------- */

const SEEN = "cx-intro";
/** decided once per page load, and spent when it has played */
let wanted: boolean | undefined;

/** Once a visit, and again on a reload. Not on the way back from a case
 *  study, not on a link into the middle of the page, and never for somebody
 *  who has asked for less motion. */
export function wantsIntro(): boolean {
  return (wanted ??= decide());
}

function decide(): boolean {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  if (window.location.hash || window.scrollY > 40) return false;
  const how = (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined)?.type;
  try {
    const seen = sessionStorage.getItem(SEEN);
    sessionStorage.setItem(SEEN, "1");
    return !seen || how === "reload";
  } catch {
    return true;
  }
}

/** where the nib goes while each line is drawn, corner to corner */
const STROKES: [x: number, y: number][][] = [
  [[112, 92], [488, 92]],
  [[146, 128], [282, 128], [282, 234], [146, 234], [146, 128]],
  [[320, 140], [452, 140]],
  [[320, 176], [410, 176]],
  [[330, 208], [428, 214], [414, 236], [318, 230], [330, 208]],
];

export function playIntro(root: HTMLElement, sea: Afloat): () => void {
  let end = () => {};
  /* the context is what puts every inline style back if this is torn down */
  const all = gsap.context(() => void (end = score(root, sea)), root);
  return () => {
    end();
    all.revert();
  };
}

function score(root: HTMLElement, sea: Afloat): () => void {
  const q = gsap.utils.selector(root);
  const [sheet, flap] = q<SVGPolygonElement>(".cx-paper");
  const wires = q<SVGPathElement>(".cx-wire path");
  const nib = q(".cx-nib");
  const card = q(".cx-sheet");
  const { state } = sea;

  Object.assign(state, { tide: 0, held: true, heldR: -16, heldY: -500 });
  const middle = sea.middle();
  gsap.set(q(".cx-hull"), { autoAlpha: 0 });
  gsap.set(q(".cx-crew-in"), { yPercent: 92, autoAlpha: 0 });
  gsap.set(q(".cx-sun"), { scale: 0 });
  gsap.set(q(".cx-title .cx-l"), { yPercent: -160, rotate: (i: number) => (i % 2 ? 24 : -24), autoAlpha: 0 });
  gsap.set(q(".cx-deck > *"), { y: 130 });
  gsap.set(wires, { strokeDasharray: "1 1", strokeDashoffset: 1 });
  gsap.set(nib, { x: 700, y: -260, rotate: 40 });
  gsap.set(card, { autoAlpha: 1, transformOrigin: "50% 50%", scale: 1.45 });
  root.dataset.intro = "";

  const tl = gsap.timeline({ onComplete: () => void (wanted = false) });

  /* one sheet of paper */
  tl.to(state, { heldY: middle, heldR: 2, duration: 0.62, ease: "back.out(1.5)" })
    .to(state, { heldR: -2, duration: 0.5, ease: "sine.inOut" }, ">-0.1")

    /* designs it */
    .to(nib, { x: 112, y: 92, rotate: 0, duration: 0.3, ease: "power3.out" }, 0.42);
  STROKES.forEach((stops, i) => {
    const long = [0.15, 0.24, 0.08, 0.07, 0.16][i];
    const at = i ? ">" : ">-0.02";
    if (i) tl.to(nib, { x: stops[0][0], y: stops[0][1], duration: 0.05, ease: "none" }, at);
    const legs = stops.slice(1);
    tl.to(wires[i], { strokeDashoffset: 0, duration: long, ease: "none" }, i ? ">" : at);
    legs.forEach(([x, y], n) => tl.to(nib, { x, y, duration: long / legs.length, ease: "none" }, n ? ">" : "<"));
  });
  tl.to(wires[4], { fill: "var(--red)", duration: 0.08 })
    .to(nib, { x: 760, y: -420, rotate: 200, duration: 0.5, ease: "power2.in" }, "<")

    /* one, two, three folds */
    .addLabel("fold", ">-0.3")
    .to(q(".cx-wire"), { autoAlpha: 0, duration: 0.1 }, "fold");
  (["half", "hat", "boat"] as const).forEach((step, i) => {
    const at = `fold+=${i * 0.26}`;
    const size = [1.4, 1.25, 1][i];
    tl.to(sheet, { attr: { points: FOLDS[step][0] }, duration: 0.2, ease: "power3.inOut" }, at)
      .to(flap, { attr: { points: FOLDS[step][1] }, duration: 0.2, ease: "power3.inOut" }, at)
      .fromTo(card, { scaleX: size * 1.14, scaleY: size * 0.85 }, { scaleX: size, scaleY: size, duration: 0.34, ease: "elastic.out(1.1, 0.5)", immediateRender: false }, `fold+=${i * 0.26 + 0.12}`)
      .to(state, { heldR: [5, -6, 0][i], duration: 0.2, ease: "power2.out" }, at);
  });

  /* then ships it */
  tl.addLabel("sail", ">-0.12")
    .to(state, { tide: 1, duration: 0.95, ease: "power2.out" }, "sail")
    .add(() => sea.toss(980), "sail+=0.02")
    .to(sheet, { attr: { points: "200,262 300,262 300,262 400,262 400,320 200,320" }, duration: 0.16 }, "sail+=0.5")
    .set(q(".cx-hull, .cx-crew-in"), { autoAlpha: 1 }, "sail+=0.66")
    .set(card, { autoAlpha: 0 }, "sail+=0.66")
    .from(q(".cx-hull-says"), { scale: 1.9, autoAlpha: 0, transformOrigin: "50% 50%", duration: 0.28, ease: "back.out(2.4)" }, "sail+=0.68")

    /* two eyes over the side, then all of it */
    .to(q(".cx-crew-in"), { yPercent: 42, duration: 0.24, ease: "power2.out" }, "sail+=0.78")
    .to(q(".cx-crew-in"), { yPercent: 0, duration: 0.6, ease: "back.out(2.6)" }, "sail+=1.24")
    .add(() => sea.toss(420), "sail+=1.26")
    .to(q(".cx-sun"), { scale: 1, duration: 0.8, ease: "back.out(1.5)" }, "sail+=1.2")

    /* and the name of the thing */
    .to(q(".cx-title .cx-l"), { yPercent: 0, rotate: 0, duration: 0.7, ease: "bounce.out", stagger: 0.045 }, "sail+=1.3")
    .to(q(".cx-title .cx-l"), { autoAlpha: 1, duration: 0.05, stagger: 0.045 }, "sail+=1.3")
    .to(q(".cx-deck > *"), { y: 0, duration: 0.5, ease: "back.out(1.6)", stagger: 0.08 }, "sail+=1.75")
    .add(() => delete root.dataset.intro, "sail+=2.1");

  const hurry = () => tl.timeScale(5);
  const calls = ["wheel", "touchmove", "pointerdown", "keydown"] as const;
  for (const c of calls) window.addEventListener(c, hurry, { passive: true });
  return () => {
    for (const c of calls) window.removeEventListener(c, hurry);
    delete root.dataset.intro;
  };
}
