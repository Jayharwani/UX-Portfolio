import { gsap } from "gsap";
import type { IssueKey } from "../../data/issues";
import type { Photo } from "../../hero3d/photo";
import { opened, rideLong } from "./porthole";

/* --------------------------------------------------------------------------
   THE TOYS FALL INTO THE PAGE.

   A burger tumbles down through the lilac, lands in the first frame of the
   first chapter and is the drawn burger from then on. The other three chapters do the
   same. A toy follows its chapter, so the scroll plays it both ways, and a
   jump from the cover plays it once by itself. The first chapter does not move:
   it opens, and the burger goes by that.

   Until there is a picture of a toy its drawing is simply there, as it always
   was, and so it is for anybody who asked for less motion.
   -------------------------------------------------------------------------- */

interface Landing {
  /** the drawing, which is not there until the toy is */
  art: string;
  /** what the toy is aimed at, if that is not all of it, and which part of
   *  that is the thing itself: left, top, width and height, from 0 to 1 */
  aim?: string;
  part?: [number, number, number, number];
  /** the toy's size when it lands, in widths of what it lands on, and how much
   *  bigger it is when it sets off */
  fit: number;
  big: number;
  /** where its middle goes, in widths: a sieve has a handle on one side */
  aside?: number;
  /** a button is always there to be pressed, so it only feels the bump */
  stays?: boolean;
  /** what is above its page is the cover, which it has no business being over */
  first?: boolean;
}
const LANDINGS: Record<IssueKey, Landing> = {
  healthy: { art: ".cx-burger", part: [0.12, 0.29, 0.76, 0.59], fit: 1.04, big: 2.6, first: true },
  friction: { art: ".cx-sieve-place", fit: 1.5, aside: 0.17, big: 1.6 },
  headroom: { art: ".cx-liar", part: [0.09, 0.285, 0.57, 0.54], fit: 1.06, big: 1.7 },
  bumper: { art: ".cx-pause-row", aim: ".cx-btn-red", fit: 0.6, big: 2.2, stays: true },
};
const { min, max, exp, abs } = Math;

/** Where on the screen the middle of the drawing is when the toy gets there,
 *  and how much scroll the fall takes, both in screens. `deep` is how far down
 *  its chapter the drawing is.
 *
 *  A link stops with the chapter's top at the top of the screen, and a toy must
 *  not be left hanging over the title there: by then it has either landed or,
 *  if its frame is further down than that, not set off. */
function fallOf(deep: number) {
  const below = deep > 0.95;
  return { at: below ? 0.72 : max(0.72, deep), over: below ? min(0.78, deep - 0.72) : 0.78 };
}

export function dropIn(key: IssueKey, { canvas: toy, wide }: Photo): () => void {
  const { art: name, aim, part = [0, 0, 1, 1], fit, big, aside = 0, stays, first } = LANDINGS[key];
  const turn = document.getElementById(key);
  const card = turn?.querySelector<HTMLElement>(".cx-card");
  const art = turn?.querySelector<HTMLElement>(name);
  const frame = art?.closest<HTMLElement>(".cx-panel");
  if (!turn || !card || !art || !frame) return () => {};

  /** how far down the page of its chapter the drawing is */
  let deep = 0;
  const measure = () => {
    deep = frame.offsetHeight * 0.6;
    for (let e: HTMLElement | null = frame; e && e !== turn; e = e.offsetParent as HTMLElement | null) deep += e.offsetTop;
  };
  measure();
  const wanted = () => {
    if (first && rideLong()) return max(0, (opened() - 0.5) / 0.5);
    const { at, over } = fallOf(deep / innerHeight);
    return min(1, max(0, 1 - ((turn.getBoundingClientRect().top + deep) / innerHeight - at) / over));
  };

  /** 0 is off the top of the screen and 1 is landed */
  let q = wanted();
  let landed: boolean | null = null;
  const settle = (down: boolean) => {
    if (down === landed) return;
    if (down && landed === false) art.animate([{ scale: "1.16 0.8" }, { scale: "1" }], { duration: 520, easing: "cubic-bezier(0.2, 2.4, 0.4, 1)" });
    landed = down;
    if (!stays) art.toggleAttribute("data-landed", down);
  };
  const tick = (_: number, delta: number) => {
    const dt = min(delta / 1000, 1 / 30);
    const goal = wanted();
    /* no faster than something that size would fall */
    q += min(2.2 * dt, max(-3 * dt, (goal - q) * (1 - exp(-9 * dt))));
    if (abs(goal - q) < 0.004 || (first && !goal)) q = goal;
    settle(q > 0.985);
    const on = aim ? art.querySelector(aim) : art;
    const show = q > 0 && !landed && !!on;
    toy.toggleAttribute("data-gone", !show);
    if (!show) return;

    const [a, s] = [on.getBoundingClientRect(), card.getBoundingClientRect()];
    const across = a.width * part[2];
    const x = a.left + a.width * part[0] + across / 2 + across * aside;
    const y = a.top + a.height * (part[1] + part[3] / 2);
    const f = q * q;
    const end = (across * fit) / wide;
    /* never so big that it hides the page it is falling down */
    const most = (0.62 * min(innerWidth, innerHeight)) / (across * fit);
    const now = end * (1 + (max(1, min(big, most)) - 1) * (1 - f));
    const middle = s.left + s.width / 2;
    const left = middle + (x - middle) * (0.35 + 0.65 * f);
    const top = -now / 2 + (y + now / 2) * f;
    toy.style.transform = `translate(${(left - s.left).toFixed(1)}px, ${(top - s.top).toFixed(1)}px) translate(-50%, -50%) rotate(${((1 - q) * -38).toFixed(2)}deg) scale(${(now / toy.width).toFixed(4)})`;
  };

  /* everything has been measured, and only now is anything put in the page:
     the other way round the browser has to lay it all out twice */
  toy.className = "cx-toy";
  toy.setAttribute("aria-hidden", "true");
  toy.dataset.gone = "";
  card.append(toy);
  turn.dataset.toy = "";
  if (!stays) art.dataset.lands = "";
  const size = new ResizeObserver(measure);
  size.observe(turn);

  let near = false;
  const eye = new IntersectionObserver(
    ([e]) => {
      if (e.isIntersecting === near) return;
      near = e.isIntersecting;
      /* before anything has been moved in this frame, so that asking where
         things are does not make the browser work it out twice */
      if (near) return void gsap.ticker.add(tick, false, true);
      /* a jump can leave one in the air, with nobody to bring it down */
      gsap.ticker.remove(tick);
      settle((q = wanted()) > 0.985);
      toy.dataset.gone = "";
    },
    { rootMargin: "60% 0px" },
  );
  eye.observe(turn);
  settle(q > 0.985);

  return () => {
    eye.disconnect();
    size.disconnect();
    gsap.ticker.remove(tick);
    toy.remove();
    delete turn.dataset.toy;
    delete art.dataset.lands;
    delete art.dataset.landed;
  };
}
