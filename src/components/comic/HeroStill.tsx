import { useLayoutEffect, useRef } from "react";
import { frame, roomOn } from "./frame";

/** how far above the middle of the picture the greeting stands, in units. Upright
 *  its size has nothing to do with that */
const HI = 2.74;

/** The same cover, photographed. For a browser with no fast WebGL, a reader
 *  saving data, or a visit where the real one would have been late. */
export function HeroStill() {
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const stage = root.current!.closest<HTMLElement>(".cx-stage")!;
    const fit = () => {
      const { clientWidth: w, clientHeight: h } = stage;
      const { unit, lift } = frame(w, h, roomOn(stage));
      const air = h / 2 - unit * (lift + HI);
      for (const [name, px] of Object.entries({ unit, lift: lift * unit, air })) stage.style.setProperty(`--${name}`, `${px.toFixed(2)}px`);
    };
    const size = new ResizeObserver(fit);
    size.observe(stage);
    /* the words take up another amount of room in their own lettering */
    size.observe(stage.querySelector(".cx-who")!);
    fit();
    return () => {
      size.disconnect();
      for (const name of ["--unit", "--lift", "--air"]) stage.style.removeProperty(name);
    };
  }, []);
  return (
    <div className="cx-still" ref={root}>
      <picture>
        <source media="(max-aspect-ratio: 1 / 1)" srcSet="/comic/jay-tall.webp" width="1872" height="1872" />
        <img src="/comic/jay-wide.webp" width="4200" height="1090" alt="" decoding="async" />
      </picture>
      <p className="cx-hi" aria-hidden="true">
        Hi, I<i>’</i>m
      </p>
    </div>
  );
}
