import { useCallback, useRef, useState } from "react";
import { Hero3D } from "../../hero3d/Hero3D";
import { ISSUES } from "../../data/issues";
import { HeroStill } from "./HeroStill";
import { toWork } from "./Nav";
import { Signs } from "./Signs";
import { skipRide, travel } from "./turn";
import { can3D, wantsIntro } from "./visit";

/* --------------------------------------------------------------------------
   THE COVER.

   Hi, I'm JAY, and the full stop is the star of it. It opens the page by
   falling off the lens, wakes the three letters, and comes to rest at the end
   of his name with a crab on top. On scroll it rolls off the stage, down a long
   marble run and along "Enough about me", clicks into place as the full stop of
   that, and opens: the first chapter was behind it all along.

   What is in this file is what every version of it shares. The stage is held
   still inside a much taller section, and how far down that you are is where
   the ball is.
   -------------------------------------------------------------------------- */

/** wait: flat lilac, until the scene is built. film: the intro is playing.
 *  ready: it is yours */
type Act = "wait" | "film" | "ready";

/** in seconds: long enough to enjoy all of it, or, with nothing to watch, not */
const DOWN = { "3d": 7, still: 0.9 };

/** `deep` is whether there is a scene to be had, and `onFlat` is told when it
 *  turns out that there is not */
export function Hero({ deep, onFlat }: { deep: boolean; onFlat(): void }) {
  const surface = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [intro] = useState(() => can3D() && wantsIntro());
  const [act, setAct] = useState<Act>(intro ? "wait" : "ready");
  const [night, setNight] = useState(false);
  const flatten = useCallback(() => {
    onFlat();
    setAct("ready");
    setNight(false);
  }, [onFlat]);
  const kind = deep ? "3d" : "still";
  const go = useCallback((byKeyboard = false) => travel(DOWN[kind], byKeyboard), [kind]);

  return (
    <section className="cx-hero" id="top" data-hero={kind}>
      <div className="cx-surface" ref={surface} />
      <div className="cx-stage" ref={stage} data-act={act} data-sky={night ? "night" : "day"}>
        <h1 className="cx-sr">Hi, I’m Jay. Product designer, coder, human.</h1>
        {deep ? <Hero3D surface={surface} stage={stage} intro={intro} night={night} onAct={setAct} onNight={setNight} onGo={go} onFail={flatten} /> : <HeroStill />}
        <Signs onGo={go} />
        {/* The first page is out of a keyboard's reach until the ball opens, so this
            is the next stop, and opens it. In here, where the browser has nothing to
            scroll to: it does that before anybody is told */}
        <a className="cx-sr cx-door" href="#work" onClick={toWork} onFocus={() => skipRide(true)}>
          The first project, {ISSUES[0].title}
        </a>
        <div className="cx-cover" aria-hidden="true" />
        <div className="cx-ring" aria-hidden="true" />
        {/* any press at all skips the intro. This one is for whoever looks for it */}
        <button type="button" className="cx-skip-film" hidden={act === "ready"}>
          Skip
        </button>
      </div>
    </section>
  );
}
