import { useCallback, useRef, useState } from "react";
import { Hero3D } from "../../hero3d/Hero3D";
import { Film } from "./Film";
import { HeroStill } from "./HeroStill";
import { projectOf, type Letter } from "./whose";
import { can3D, wantsIntro } from "./visit";

/* --------------------------------------------------------------------------
   THE COVER.

   His name is a house, and the work lives in it. Three hollow letters and a
   full stop stand on a studio floor, each one a room in the colour of a
   project, with a toy in it that explains the project. It is the introduction
   and the table of contents at once.

   What is in this file is what every version of it shares. The stage is held
   still inside a taller section, so that scrolling flies the camera into the J,
   and the first page is the colour of the room it ends up in.
   -------------------------------------------------------------------------- */

/** wait: nothing yet. late: still nothing, so the words are here first.
 *  film: the intro is flying. ready: it is yours */
type Act = "wait" | "late" | "film" | "ready";

export function Hero() {
  const surface = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [deep, setDeep] = useState(can3D);
  const [intro] = useState(() => can3D() && wantsIntro());
  const [act, setAct] = useState<Act>(intro ? "wait" : "ready");
  const [night, setNight] = useState(intro);
  const [picked, setPicked] = useState<Letter | null>(null);
  const flatten = useCallback(() => {
    setDeep(false);
    setAct("ready");
    setNight(false);
    setPicked(null);
  }, []);
  const project = picked && projectOf(picked);

  return (
    <section className="cx-hero" id="top">
      <div className="cx-surface" ref={surface} />
      <div className="cx-stage" ref={stage} data-hero={deep ? "3d" : "still"} data-act={act} data-sky={night ? "night" : "day"}>
        <h1 className="cx-sr">Hi, I’m Jay. Product designer who codes.</h1>
        {deep ? <Hero3D surface={surface} stage={stage} intro={intro} night={night} onAct={setAct} onNight={setNight} onPick={setPicked} onFail={flatten} /> : <HeroStill stage={stage} />}
        <p className="cx-late" aria-hidden="true">
          Hi, I’m Jay
        </p>
        <div className="cx-deck">
          <p className="cx-about cx-ui" key={picked}>
            {project ? (
              <>
                <b>{project.title}</b>
                {project.hook}
              </>
            ) : (
              <>
                <span>Product designer who codes. </span>
                <span>
                  <span>AI makes it fast. </span>
                  <span>I make it make sense.</span>
                </span>
              </>
            )}
          </p>
          <p className="cx-pick cx-ui" data-off={picked ? "" : undefined}>
            <span>Pick a letter.</span> <span>Each one is a project.</span>
          </p>
          <div className="cx-ui">
            <Film />
          </div>
        </div>
        {/* any press at all skips the intro. This one is for whoever looks for it */}
        <button type="button" className="cx-skip-film" hidden={act === "ready"}>
          Skip
        </button>
        <div className="cx-room" aria-hidden="true" />
      </div>
    </section>
  );
}
