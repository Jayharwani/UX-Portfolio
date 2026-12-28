import { useLayoutEffect, useRef, useState } from "react";
import { afloat, type Afloat } from "./afloat";
import { playIntro, wantsIntro } from "./intro";
import { Boat } from "./Boat";
import { Film } from "./Film";
import { Letters } from "./Letters";
import { Pinch } from "./Pinch";

/* --------------------------------------------------------------------------
   THE COVER.

   One headline, one boat, one crab, one sea. "Designs it." is the lettering
   and "then ships it." is written on the side of the thing doing it.

   The water is real enough to play with: it follows the cursor, it splashes
   where it is pressed, and scrolling brings it up over everything, headline
   included. The stage is held still for that, by being sticky inside a taller
   section, and the first project arrives over the top of it.
   -------------------------------------------------------------------------- */

/** what Pinch says when poked, in order, then round again */
const LINES = ["Hi, I'm Pinch!", "I walk sideways. That's not a layout bug.", "Two claws. One for design, one for code.", "I'm a little shellfish about spacing.", "Careful. I pinch pixels."];

export function Hero() {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const boat = useRef<HTMLDivElement>(null);
  const sea = useRef<Afloat>(null);
  const [said, setSaid] = useState(0);

  useLayoutEffect(() => {
    if (!stage.current || !canvas.current || !boat.current) return;
    const letters = [...stage.current.querySelectorAll<HTMLElement>(".cx-title .cx-li")];
    const it = afloat({
      stage: stage.current,
      canvas: canvas.current,
      boat: boat.current,
      letters,
      rise: () => window.scrollY / (window.innerHeight * 0.72),
    });
    sea.current = it;
    const end = wantsIntro() ? playIntro(stage.current, it) : undefined;
    return () => {
      end?.();
      it.stop();
    };
  }, []);

  const poke = () => {
    setSaid((n) => n + 1);
    sea.current?.toss(760);
  };

  return (
    <section className="cx-hero" id="top">
      <div className="cx-stage" ref={stage}>
        <div className="cx-sun" aria-hidden="true" />
        <h1 className="cx-letters cx-title">
          <Letters text="Designs it." />
          <span className="cx-sr"> Then ships it.</span>
        </h1>

        <div className="cx-boat" ref={boat}>
          <Boat says="then ships it." sheet>
            <Pinch mouth={said % 2 ? "grin" : "smile"} left={8} right={4} snap={said} />
          </Boat>
          <button type="button" className="cx-poke" onClick={poke} aria-label="Poke Pinch the crab" />
          <p className="cx-bubble cx-hello-bubble" role="status" key={said}>
            {LINES[said % LINES.length]}
          </p>
        </div>

        <canvas className="cx-water" ref={canvas} aria-hidden="true" />

        <div className="cx-deck">
          <p>Product designer who writes the front end.</p>
          <Film />
        </div>
        <p className="cx-letters cx-below">
          Three shipped. <span>One concept.</span>
        </p>
      </div>
    </section>
  );
}
