import { gsap } from "gsap";

/* --------------------------------------------------------------------------
   WHAT EACH PAGE DOES ONCE IT HAS LANDED.

   One short scene per project, played by the scroll and so played backwards
   by scrolling back. The scenes are the captions acted out: the burger builds
   itself without saying what is in it, the reviews bury Pinch, the balance
   lies and its nose grows, the cart gets away.
   -------------------------------------------------------------------------- */

type Act = (turn: HTMLElement, row: boolean) => void;

/** a timeline over the stretch where `on` is properly in view: on a wide
 *  screen that is while the page is held still, on a phone it is while that
 *  one frame crosses the middle */
function scene(turn: HTMLElement, frame: number, row: boolean) {
  const at = turn.querySelectorAll<HTMLElement>(".cx-panel")[frame];
  return gsap.timeline({
    defaults: { ease: "power2.out", duration: 0.5 },
    scrollTrigger: row
      ? { trigger: turn, start: "top 34%", end: () => `top+=${innerHeight * 0.34} top`, scrub: 0.45 }
      : { trigger: at.parentElement, start: () => `top+=${at.offsetTop} 72%`, end: () => `top+=${at.offsetTop} 14%`, scrub: 0.45 },
  });
}

export const ACTS: Record<string, Act> = {
  healthy(turn, row) {
    const q = gsap.utils.selector(turn);
    const layers = q<SVGGElement>(".cx-layer > g");
    const flag = layers.pop()!;
    const defaults = { duration: 0.5, ease: "bounce.out" };
    const built = gsap.timeline({ paused: true, defaults }).from(q(".cx-layer"), { y: -330, rotate: (i: number) => [0, 9, -12, 8, -9][i % 5], transformOrigin: "50% 50%", stagger: 0.16 });
    /* if the 3D one has landed they are all here already. It opens, as that one
       does, shuts again, and all you learn is on the flag */
    const opened = gsap
      .timeline({ paused: true, defaults })
      .fromTo(layers, { y: 0 }, { y: (i: number) => i * -21, rotate: (i: number) => [0, 2, -3, 5][i], transformOrigin: "50% 50%", ease: "power2.out" })
      .to(layers, { y: 0, rotate: 0, stagger: 0.05 })
      .from(flag, { y: -330, rotate: -9, transformOrigin: "50% 50%" }, "<0.2");
    const lunch = scene(turn, 0, row).to({}, { duration: 1 });
    const eat = () => {
      const p = lunch.progress();
      const brought = turn.hasAttribute("data-toy");
      built.progress(brought ? 1 : p);
      opened.progress(brought ? gsap.utils.clamp(0, 1, (p - 0.3) / 0.6) : 1);
    };
    lunch.eventCallback("onUpdate", eat);
    eat();
    scene(turn, 2, row)
      .from(q(".cx-solo"), { yPercent: 84, ease: "back.out(1.7)" }, 0.1)
      .from(q(".cx-burst"), { scale: 0.2, rotate: -200, opacity: 0, ease: "back.out(2)" }, 0.45);
  },
  friction(turn, row) {
    const q = gsap.utils.selector(turn);
    scene(turn, 0, row)
      .from(q(".cx-buried span"), { y: -420, rotate: (i: number) => (i % 2 ? 60 : -60), ease: "bounce.out", duration: 0.6, stagger: { each: 0.06, from: "end" } }, 0)
      .from(q(".cx-buried .pc"), { yPercent: -46, ease: "power2.in", duration: 0.9 }, 0.1);
    scene(turn, 2, row)
      .from(q(".cx-browser"), { yPercent: 60, rotate: 9, ease: "back.out(1.3)" }, 0)
      .fromTo(q(".cx-finder"), { xPercent: -120, rotate: -14 }, { xPercent: 0, rotate: 0, ease: "power1.inOut", duration: 0.8 }, 0.25);
  },
  headroom(turn, row) {
    const q = gsap.utils.selector(turn);
    scene(turn, 0, row).fromTo(q(".cx-nose"), { scaleX: 0.16 }, { scaleX: 1, ease: "back.out(1.5)", duration: 0.9, transformOrigin: "0% 60%" }, 0.25);
    scene(turn, 2, row).from(q(".cx-phone-solo"), { yPercent: 75, rotate: -8, ease: "back.out(1.3)" }, 0.1);
  },
  bumper(turn, row) {
    const q = gsap.utils.selector(turn);
    scene(turn, 0, row).fromTo(q(".cx-roll"), { xPercent: -105, yPercent: -17 }, { xPercent: 0, yPercent: 0, ease: "power2.in", duration: 1 });
    scene(turn, 2, row)
      .from(q(".cx-plane"), { xPercent: row ? -190 : -120, yPercent: 130, rotate: 24, scale: 0.6, ease: "power1.out", duration: 1 }, 0)
      .from(q(".cx-burst"), { scale: 0.2, rotate: 220, opacity: 0, ease: "back.out(2)" }, 0.6);
  },
  hello(turn) {
    const q = gsap.utils.selector(turn);
    gsap
      .timeline({ scrollTrigger: { trigger: turn, start: "top 60%", end: "top top", scrub: 0.6 } })
      .from(q(".cx-moon"), { yPercent: 230, duration: 1, ease: "power2.out" }, 0)
      .from(q(".cx-hello .cx-l"), { yPercent: 170, rotate: (i: number) => (i % 2 ? 30 : -30), opacity: 0, duration: 0.4, ease: "back.out(2)", stagger: 0.03 }, 0)
      .from(q(".hb-lit"), { fill: "var(--unlit)", duration: 0.05, ease: "none", stagger: 0.05 }, 0.2)
      .from(q(".cx-hello-sub, .cx-hello .cx-acts, .cx-address"), { y: 90, opacity: 0, duration: 0.4, ease: "back.out(1.7)", stagger: 0.08 }, 0.35);
  },
};
