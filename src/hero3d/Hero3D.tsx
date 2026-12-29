import { useEffect, useRef, useState, type RefObject } from "react";
import { Bubble } from "../components/comic/Bubble";
import { projectOf, SPOTS, type Letter } from "../components/comic/whose";
import { dropIn } from "../components/comic/dropins";
import { useSpeech } from "../components/comic/speech";
import { introPlayed, pressed } from "../components/comic/visit";
import { jumpTo } from "../components/comic/turn";
import { fetchHero, isLight } from "./fetch";
import type { MountedHero } from "./mountHero";
import type { Thing } from "./scene";

/* --------------------------------------------------------------------------
   THE 3D HERO, AS FAR AS REACT IS CONCERNED.

   Everything heavy is behind the import, and the letters are cut out in a
   worker. If the whole of it is not ready in time the visit gets a still
   picture of the same thing: one is never swapped for the other while somebody
   is reading.
   -------------------------------------------------------------------------- */

const READY_BY = 2000;

interface Props {
  /** scrolls out of sight as the dive ends, which is when the loop can stop */
  surface: RefObject<HTMLDivElement | null>;
  stage: RefObject<HTMLDivElement | null>;
  intro: boolean;
  night: boolean;
  onAct(act: "film" | "ready"): void;
  onNight(night: boolean): void;
  onPick(key: Letter | null): void;
  onFail(): void;
}

export function Hero3D({ surface, stage, intro, night, onAct, onNight, onPick, onFail }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const hello = useRef<HTMLParagraphElement>(null);
  const spots = useRef(new Map<Thing, HTMLElement>());
  const [up, setUp] = useState(false);
  const { said, say } = useSpeech();

  useEffect(() => {
    let over = false;
    let hero: MountedHero | undefined;
    /** how to take each fallen toy back out of the page */
    const toys: (() => void)[] = [];
    const tidy = () => {
      hero?.dispose();
      for (const remove of toys.splice(0)) remove();
    };
    const fail = () => {
      if (over) return;
      over = true;
      tidy();
      onFail();
    };
    const by = performance.now() + READY_BY - 200;
    const never = window.setTimeout(fail, READY_BY);

    const mount = async () => {
      const [{ mountHero }, made] = await fetchHero();
      if (over) return;
      const mounted = await mountHero({
        host: host.current!,
        stage: stage.current!,
        surface: surface.current!,
        hello: hello.current!,
        spots: spots.current,
        made,
        light: isLight(),
        by,
        intro: () => intro && !pressed(),
        onFilm: (flying) => onAct(flying ? "film" : "ready"),
        onNight,
        onPick,
        onOpen: (key, byKeyboard) => jumpTo(projectOf(key).key, byKeyboard),
        onMoment: say,
        onPhoto: (letter, photo) => toys.push(dropIn(letter, photo)),
        onLost: fail,
      });
      if (over) return mounted.dispose();
      hero = mounted;
      window.clearTimeout(never);
      if (intro) introPlayed();
      setUp(true);
      hero.start();
    };
    mount().catch(fail);

    return () => {
      over = true;
      window.clearTimeout(never);
      tidy();
    };
  }, [surface, stage, intro, onAct, onNight, onPick, onFail, say]);

  const name = (what: Thing) => {
    if (what === "pinch") return "Poke Pinch the crab";
    if (what === "switch") return night ? "Turn the lights on" : "Turn the lights off";
    const { title, hook } = projectOf(what);
    return `${title}. ${hook}`;
  };
  return (
    <>
      <div className="cx-world" ref={host} data-up={up ? "" : undefined} />
      <p className="cx-hi" ref={hello} aria-hidden="true">
        Hi, I’m
      </p>
      <div className="cx-spots" hidden={!up}>
        {SPOTS.map((what) => (
          <button key={what} type="button" className="cx-spot" data-spot={what} aria-label={name(what)} ref={(el) => void (el ? spots.current.set(what, el) : spots.current.delete(what))}>
            {what === "pinch" ? <Bubble said={said} /> : null}
          </button>
        ))}
      </div>
      <p className="cx-sr" role="status">
        {said?.line}
      </p>
    </>
  );
}
