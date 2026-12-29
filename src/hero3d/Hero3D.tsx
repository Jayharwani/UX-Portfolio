import { useEffect, useRef, useState, type RefObject } from "react";
import { Bubble } from "../components/comic/Bubble";
import { useSpeech } from "../components/comic/speech";
import type { MountedHero } from "./mountHero";

/* --------------------------------------------------------------------------
   THE 3D HERO, AS FAR AS REACT IS CONCERNED.

   Everything heavy is behind the import, and the balloons are blown up in a
   worker. If the whole of it is not ready in time the visit gets the 2D hero
   instead: one is never swapped for the other while somebody is reading.
   -------------------------------------------------------------------------- */

const READY_BY = 1200;
const BUBBLES = Array.from({ length: 12 }, (_, i) => ({
  left: `${((i * 61.8) % 100).toFixed(1)}%`,
  width: 8 + ((i * 7) % 13) * 2,
  animationDuration: `${(5.4 + ((i * 5) % 7)).toFixed(1)}s, ${3 + (i % 3)}s`,
  animationDelay: `${(-i * 1.7).toFixed(1)}s`,
}));

interface Props {
  stage: RefObject<HTMLDivElement | null>;
  tagline: RefObject<HTMLParagraphElement | null>;
  intro: boolean;
  /** called when the intro starts, so that it is only ever played once */
  onPlay(): void;
  onFail(): void;
}

export function Hero3D({ stage, tagline, intro, onPlay, onFail }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const surface = useRef<HTMLDivElement>(null);
  const crew = useRef<HTMLDivElement>(null);
  const bubbles = useRef<HTMLDivElement>(null);
  const [up, setUp] = useState(false);
  const { said, say } = useSpeech();

  useEffect(() => {
    let over = false;
    let hero: MountedHero | undefined;
    const fail = () => {
      if (over) return;
      over = true;
      hero?.dispose();
      onFail();
    };
    const late = window.setTimeout(fail, READY_BY);

    const mount = async () => {
      const light = Math.min(window.screen.width, window.screen.height) < 600;
      const [{ mountHero }, { loadForms }] = await Promise.all([import("./mountHero"), import("./forms")]);
      const forms = await loadForms(light);
      if (over) return;
      let width = 0;
      const made = await mountHero({
        host: host.current!,
        stage: stage.current!,
        surface: surface.current!,
        tagline: tagline.current!,
        forms,
        light,
        intro,
        onMoment: say,
        onLost: fail,
        onFrame(dive, { x, y, wide }) {
          const box = crew.current!.style;
          if (Math.abs(wide - width) > 0.5) box.width = `${(width = wide)}px`;
          box.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
          bubbles.current!.style.opacity = Math.min(1, Math.max(0, (dive - 0.5) * 2.5)).toFixed(3);
        },
      });
      if (over) return made.dispose();
      hero = made;
      window.clearTimeout(late);
      if (intro) onPlay();
      setUp(true);
      hero.start();
    };
    mount().catch(fail);

    return () => {
      over = true;
      window.clearTimeout(late);
      hero?.dispose();
    };
  }, [stage, tagline, intro, onPlay, onFail, say]);

  return (
    <>
      <div className="cx-surface" ref={surface} />
      <div className="cx-world" ref={host} data-up={up ? "" : undefined} data-fade={intro ? undefined : ""} />
      <div className="cx-bubbles" ref={bubbles} aria-hidden="true">
        {BUBBLES.map((b, i) => (
          <i key={i} style={b} />
        ))}
      </div>
      <div className="cx-boat" ref={crew} hidden={!up}>
        <button type="button" className="cx-poke" aria-label="Poke Pinch the crab" />
        <Bubble said={said} />
      </div>
    </>
  );
}
