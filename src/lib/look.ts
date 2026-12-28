/* --------------------------------------------------------------------------
   EYES THAT FOLLOW YOU, AND ONLY WHILE YOU CAN SEE THEM.

   Every Pinch on the page registers here. One observer marks the ones on
   screen with data-live, and the stylesheet pauses every other one, so six
   crabs cost what one does. One pointer listener then aims the live ones: each
   gets two numbers from -1 to 1 that the stylesheet turns into a pupil
   offset, so nothing re-renders and only a transform ever changes.

   A touch screen has no pointer to follow and a reader who asked for less
   motion does not want one, so neither starts the listener.
   -------------------------------------------------------------------------- */

const live = new Set<SVGSVGElement>();
let io: IntersectionObserver | null = null;
let frame = 0;
let at = { x: 0, y: 0 };

const aim = () => {
  frame = 0;
  for (const el of live) {
    const r = el.getBoundingClientRect();
    /* the eyes sit in the top fifth of the drawing, not in its middle */
    const dx = at.x - (r.left + r.width / 2);
    const dy = at.y - (r.top + r.height * 0.22);
    const far = Math.hypot(dx, dy) || 1;
    const pull = Math.min(1, far / 160);
    el.style.setProperty("--lx", ((dx / far) * pull).toFixed(3));
    el.style.setProperty("--ly", ((dy / far) * pull).toFixed(3));
  }
};

const move = (e: PointerEvent) => {
  at = { x: e.clientX, y: e.clientY };
  if (!frame) frame = requestAnimationFrame(aim);
};

function start(): IntersectionObserver {
  const mouse = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (mouse && !still) window.addEventListener("pointermove", move, { passive: true });
  return new IntersectionObserver((entries) => {
    for (const e of entries) {
      const el = e.target as SVGSVGElement;
      el.toggleAttribute("data-live", e.isIntersecting);
      if (e.isIntersecting) live.add(el);
      else live.delete(el);
    }
  });
}

export function watch(el: SVGSVGElement): () => void {
  io ??= start();
  io.observe(el);
  return () => {
    io?.unobserve(el);
    live.delete(el);
    if (live.size || document.querySelector(".pc")) return;
    /* the last one has left the page: hand the listener back */
    window.removeEventListener("pointermove", move);
    io?.disconnect();
    io = null;
  };
}
