import { useLayoutEffect, useRef, useState } from "react";
import { afloat, type Afloat } from "./afloat";
import { Boat } from "./Boat";
import { Bubble } from "./Bubble";
import { Letters } from "./Letters";
import { Pinch } from "./Pinch";
import { useSpeech } from "./speech";

/** The same cover, drawn. For a browser with no WebGL, a reader saving data,
 *  or a visit where the balloons would have been late. The water follows the
 *  cursor, splashes where it is pressed, and comes up over everything on
 *  scroll, headline included. */
export function Hero2D() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const boat = useRef<HTMLDivElement>(null);
  const sea = useRef<Afloat>(null);
  const [pokes, setPokes] = useState(0);
  const { said, say } = useSpeech();

  useLayoutEffect(() => {
    if (!canvas.current || !boat.current) return;
    /* found, not passed down: on the first render a parent's ref is still empty
       when its children's effects run */
    const stage = boat.current.closest<HTMLElement>(".cx-stage")!;
    const it = afloat({
      stage,
      canvas: canvas.current,
      boat: boat.current,
      letters: [...stage.querySelectorAll<HTMLElement>(".cx-title .cx-li")],
      rise: () => window.scrollY / (window.innerHeight * 0.72),
    });
    sea.current = it;
    const hello = window.setTimeout(() => say("hello"), 400);
    return () => {
      window.clearTimeout(hello);
      it.stop();
    };
  }, [say]);

  const poke = () => {
    say("poke");
    setPokes((n) => n + 1);
    sea.current?.toss(760);
  };

  return (
    <>
      <div className="cx-sun" aria-hidden="true" />
      <div className="cx-letters cx-title" aria-hidden="true">
        <Letters text="Make it pop." />
      </div>
      <div className="cx-boat" ref={boat}>
        <Boat says="by Friday.">
          <Pinch mouth={said && !said.line.startsWith("Hi") ? "grin" : "smile"} left={8} right={4} snap={pokes} />
        </Boat>
        <button type="button" className="cx-poke" onClick={poke} aria-label="Poke Pinch the crab" />
        <Bubble said={said} />
      </div>
      <canvas className="cx-water" ref={canvas} aria-hidden="true" />
    </>
  );
}
