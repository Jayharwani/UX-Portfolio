import { useCallback, useRef, useState } from "react";
import { Hero3D } from "../../hero3d/Hero3D";
import { Film } from "./Film";
import { Hero2D } from "./Hero2D";
import { can3D, introPlayed, wantsIntro } from "./visit";

/* --------------------------------------------------------------------------
   THE COVER.

   "Make it pop." is what every designer has been told, and "by Friday." is
   when it is always due, so the page does exactly that: it opens as a flat
   wireframe, Pinch snaps a claw, and the whole of it pops. The headline is
   made of real balloons, held by a crab with sharp claws.

   What is in this file is what every version of it shares. The stage is held
   still inside a taller section, so that scrolling takes the camera under the
   water before the first project arrives over the top.
   -------------------------------------------------------------------------- */

export function Hero() {
  const surface = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const tagline = useRef<HTMLParagraphElement>(null);
  const [deep, setDeep] = useState(can3D);
  const [intro] = useState(wantsIntro);
  const flatten = useCallback(() => setDeep(false), []);

  return (
    <section className="cx-hero" id="top">
      <div className="cx-surface" ref={surface} />
      {/* the first thing painted is the first frame of the intro: a dotted
          artboard. On any other visit it is the sky and the sea. */}
      <div className="cx-stage" ref={stage} data-hero={deep ? "3d" : "2d"} data-flat={deep && intro ? "" : undefined}>
        <h1 className="cx-sr">Make it pop. By Friday.</h1>
        {deep ? <Hero3D surface={surface} stage={stage} tagline={tagline} intro={intro} onPlay={introPlayed} onFail={flatten} /> : <Hero2D />}
        <div className="cx-deck">
          <p ref={tagline}>
            <span>Product designer who codes. </span>
            <span>
              <span>AI makes it fast. </span>
              <span>I make it make sense.</span>
            </span>
          </p>
          <Film />
        </div>
        <p className="cx-letters cx-below">
          It's Friday. <span>Here's what popped.</span>
        </p>
      </div>
    </section>
  );
}
