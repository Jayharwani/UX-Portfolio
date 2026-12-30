import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { turnPages } from "./comic/turn";
import { Nav, toWork } from "./comic/Nav";
import { Hero } from "./comic/Hero";
import { Page } from "./comic/Page";
import { Hello } from "./comic/Hello";
import { Burst, Panel } from "./comic/Panel";
import { Buried, Burger, Chef, Finder, Liar, Plane, Runaway } from "./comic/Art";
import { SwitchToy } from "./comic/toys/SwitchToy";
import { SiftToy } from "./comic/toys/SiftToy";
import { SnapToy } from "./comic/toys/SnapToy";
import { PauseToy } from "./comic/toys/PauseToy";
import { can3D } from "./comic/visit";
import { ISSUES, type IssueKey } from "../data/issues";
import "../styles/comic.css";
import "../styles/comic-cover.css";
import "../styles/comic-hello.css";

/* --------------------------------------------------------------------------
   THE HOMEPAGE, AS A COMIC.

   A cover, four pages and a back cover. Every project takes something messy
   and gives back one clear thing, which is what a three-frame strip is for:
   here is the mess, here is the thing, here is where it landed. The frame in
   the middle is always a toy, and the toy is always the product's own idea
   made small enough to play with in one tap.

   The words in the frames are the ones in src/data/issues.ts, which are the
   ones on the case studies. The drawings are allowed to be silly because the
   facts are not.
   -------------------------------------------------------------------------- */

const issue = (key: IssueKey) => ISSUES.find((i) => i.key === key)!;
const HEALTHY = issue("healthy");
const FRICTION = issue("friction");
const HEADROOM = issue("headroom");
const BUMPER = issue("bumper");

/* the hero has first call on the connection. React 18 only passes this one on
   in lower case, and its types only know it in camel */
const LATER = { fetchpriority: "low" };

export function HomeComic() {
  useEffect(() => {
    document.title = "Jay Harwani, product designer who codes";
    /* index.html painted the page itself while there was nothing on it */
    document.documentElement.style.background = "";
  }, []);

  const root = useRef<HTMLDivElement>(null);
  /** Whether the cover has a scene, which is known before anything is drawn and
   *  only ever changes to no. For somebody who asked for less motion it stands
   *  still, and there is no ride to make room for */
  const [deep, setDeep] = useState(can3D);
  const flatten = useCallback(() => setDeep(false), []);
  const ride = deep && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  useLayoutEffect(() => (root.current ? turnPages(root.current) : undefined), [ride]);

  return (
    <div className="cx" ref={root} data-ride={ride ? "" : undefined}>
      <a className="cx-skip" href="#work" onClick={toWork}>
        Skip to the work
      </a>
      <Nav />
      <main>
        <Hero deep={deep} onFlat={flatten} />
        <div id="work">
          <Page issue={HEALTHY}>
            <Panel say={HEALTHY.panels[0]} cut="right">
              <Burger />
            </Panel>
            <Panel say={HEALTHY.panels[1]} cut="both" tone="sky">
              <SwitchToy />
            </Panel>
            <Panel say={HEALTHY.panels[2]} cut="left" tone="sun" out={<Chef />}>
              <Burst big="6" small="days" />
            </Panel>
          </Page>

          <Page issue={FRICTION}>
            <Panel say={FRICTION.panels[0]} cut="right" tone="sky">
              <Buried />
            </Panel>
            <Panel say="Shake out the noise and see what is left." cut="both">
              <SiftToy />
            </Panel>
            <Panel say={FRICTION.panels[2].replace("Twenty-five dots lit at the end: the", "What is left: twenty-five")} cut="left" tone="sun" out={<Finder />}>
              <figure className="cx-browser">
                <img src="/comic/friction.webp" width="1100" height="759" decoding="async" {...LATER} alt="Friction's index of twenty-five recurring problems." />
              </figure>
            </Panel>
          </Page>

          <Page issue={HEADROOM}>
            <Panel say={HEADROOM.panels[0]} cut="right" tone="sun" out={<Liar />} />
            <Panel say={HEADROOM.panels[1]} cut="both">
              <SnapToy />
            </Panel>
            <Panel
              say={HEADROOM.panels[2]}
              cut="left"
              tone="sky"
              out={
                <div className="cx-today">
                  <img src="/comic/headroom-shape.webp" width="760" height="748" decoding="async" {...LATER} alt="" />
                </div>
              }
            >
              <div className="cx-phone cx-phone-solo">
                <img src="/comic/headroom.webp" width="640" height="1385" decoding="async" {...LATER} alt="Headroom open on a phone: 85 dollars to spend today, and your bills are covered until payday." />
              </div>
            </Panel>
          </Page>

          <Page issue={BUMPER}>
            <Panel say={BUMPER.panels[0]} cut="right" tone="sky">
              <Runaway />
            </Panel>
            <Panel say={BUMPER.panels[1]} cut="both">
              <PauseToy />
            </Panel>
            <Panel say={BUMPER.panels[2]} cut="left" tone="sun">
              <Plane />
              <Burst big="45%" small="closer" />
            </Panel>
          </Page>
        </div>
      </main>
      <Hello />
    </div>
  );
}
