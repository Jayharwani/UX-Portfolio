import { useEffect, useRef } from "react";
import { CONTACT, CREDITS } from "../../data/projects";
import { afloat } from "./afloat";
import { Boat } from "./Boat";
import { Harbour } from "./Harbour";
import { Letters } from "./Letters";
import { Pinch } from "./Pinch";
import { Bottle } from "./Held";
import { Rim } from "./Rim";

/** Where the boat was going. Same sea, after dark, with a harbour on the far
 *  side of it and some of the lights on. Pinch has brought the post. */
export function Hello() {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const boat = useRef<HTMLDivElement>(null);

  /* not until somebody is on their way here: the sea is work, and the start of
     the visit has two seconds to get the cover up */
  useEffect(() => {
    const parts = { stage: stage.current!, canvas: canvas.current!, boat: boat.current! };
    let stop: (() => void) | undefined;
    const eye = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        eye.disconnect();
        stop = afloat(parts).stop;
      },
      { rootMargin: "150% 0px" },
    );
    eye.observe(parts.stage);
    return () => {
      eye.disconnect();
      stop?.();
    };
  }, []);

  return (
    <footer className="cx-turn" id="hello" data-key="hello">
      <div className="cx-card cx-hello">
        <Rim />
        <div className="cx-hello-copy">
          <h2 className="cx-letters cx-h2">
            <Letters text={"Let\u2019s build something."} />
          </h2>
          <p className="cx-hello-sub">Open to product design roles. Pinch checks the post.</p>
          <p className="cx-acts">
            <a className="cx-btn cx-btn-sun cx-btn-big" href={`mailto:${CONTACT.email}`}>
              Email me
            </a>
            <a className="cx-btn cx-btn-big" href={CONTACT.linkedin} target="_blank" rel="noopener noreferrer">
              LinkedIn<span className="cx-sr">, opens in a new tab</span>
            </a>
          </p>
          <p className="cx-address">{CONTACT.email}</p>
        </div>

        <div className="cx-hello-scene" ref={stage} aria-hidden="true">
          <div className="cx-moon" />
          <Harbour />
          <div className="cx-boat" ref={boat}>
            <Boat>
              <Pinch mouth="grin" left={6} right={-2} holdRight={<Bottle />} />
            </Boat>
          </div>
          <canvas className="cx-water" ref={canvas} />
        </div>

        <dl className="cx-credits">
          {CREDITS.map(([role, value]) => (
            <div key={role}>
              <dt>{role}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </footer>
  );
}
