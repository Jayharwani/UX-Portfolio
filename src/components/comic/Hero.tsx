import { useCallback, useRef, useState } from "react";
import { Hero3D } from "../../hero3d/Hero3D";
import { HeroStill } from "./HeroStill";
import { Signs } from "./Signs";
import { travel } from "./turn";
import { can3D, wantsIntro } from "./visit";

/* --------------------------------------------------------------------------
   THE COVER.

   Hi, I'm JAY, and the full stop is the star of it. It opens the page by
   falling off the lens, wakes the three letters, and comes to rest at the end
   of his name with a crab on top. On scroll it goes down three steps, over
   "Enough about me", and lands on the lens again: the screen is lilac, and so
   is the first chapter.

   What is in this file is what every version of it shares. The stage is held
   still inside a much taller section, and how far down that you are is where
   the ball is.
   -------------------------------------------------------------------------- */

/** wait: flat lilac, until the scene is built. film: the intro is playing.
 *  ready: it is yours */
type Act = "wait" | "film" | "ready";

/** long enough to watch all of it, or, with nothing to watch, not */
const DOWN = { "3d": 3.4, still: 0.9 };

export function Hero() {
  const surface = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [deep, setDeep] = useState(can3D);
  const [intro] = useState(() => can3D() && wantsIntro());
  const [act, setAct] = useState<Act>(intro ? "wait" : "ready");
  const [night, setNight] = useState(false);
  const flatten = useCallback(() => {
    setDeep(false);
    setAct("ready");
    setNight(false);
  }, []);
  const kind = deep ? "3d" : "still";
  const go = useCallback((byKeyboard = false) => travel("work", DOWN[kind], byKeyboard), [kind]);

  return (
    <section className="cx-hero" id="top" data-hero={kind}>
      <div className="cx-surface" ref={surface} />
      <div className="cx-stage" ref={stage} data-act={act} data-sky={night ? "night" : "day"}>
        <h1 className="cx-sr">Hi, I’m Jay. Product designer, coder, human.</h1>
        {deep ? <Hero3D surface={surface} stage={stage} intro={intro} night={night} onAct={setAct} onNight={setNight} onGo={go} onFail={flatten} /> : <HeroStill />}
        <Signs onGo={go} />
        <div className="cx-cover" aria-hidden="true" />
        {/* any press at all skips the intro. This one is for whoever looks for it */}
        <button type="button" className="cx-skip-film" hidden={act === "ready"}>
          Skip
        </button>
      </div>
    </section>
  );
}
