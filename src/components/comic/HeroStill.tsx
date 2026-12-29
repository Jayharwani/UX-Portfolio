import { useEffect, type RefObject } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { LETTERS, projectOf } from "./whose";

/** The same cover, photographed. For a browser with no fast WebGL, a reader
 *  saving data, or a visit where the real one would have been late. Scrolling
 *  still goes in through the J: the picture is enlarged towards it. */
export function HeroStill({ stage }: { stage: RefObject<HTMLDivElement | null> }) {
  useEffect(() => {
    const el = stage.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    gsap.registerPlugin(ScrollTrigger);
    const dive = ScrollTrigger.create({ start: 0, end: () => el.offsetHeight, onUpdate: ({ progress }) => el.style.setProperty("--dive", progress.toFixed(4)) });
    return () => {
      dive.kill();
      el.style.removeProperty("--dive");
    };
  }, [stage]);

  return (
    <div className="cx-still">
      <picture>
        <source media="(max-aspect-ratio: 1 / 1)" srcSet="/comic/jay-tall.webp" width="960" height="1550" />
        <img src="/comic/jay-wide.webp" width="1740" height="980" alt="" decoding="async" />
      </picture>
      <p className="cx-hi" aria-hidden="true">
        Hi, I’m
      </p>
      {LETTERS.map((letter) => {
        const { key, title, hook } = projectOf(letter);
        return <a key={letter} href={`#${key}`} data-letter={letter} aria-label={`${title}. ${hook}`} />;
      })}
    </div>
  );
}
