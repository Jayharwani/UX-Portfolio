import { useEffect, useRef, useState, type RefObject } from "react";
import { Bubble } from "../components/comic/Bubble";
import { coat } from "../components/comic/coat";
import { dropIn } from "../components/comic/dropins";
import { noHole, rideLong, throughHole } from "../components/comic/porthole";
import { useSpeech } from "../components/comic/speech";
import { onLeap } from "../components/comic/turn";
import { introPlayed, pressed } from "../components/comic/visit";
import { fetchHero, isLight } from "./fetch";
import type { MountedHero } from "./mountHero";
import type { Spot } from "./scene";

/* --------------------------------------------------------------------------
   THE 3D HERO, AS FAR AS REACT IS CONCERNED.

   Everything heavy is behind the import, and the letters are cut out in a
   worker. If the whole of it is not ready in time the visit gets a still
   picture of the same thing: one is never swapped for the other while somebody
   is reading.
   -------------------------------------------------------------------------- */

const READY_BY = 2000;
/** the things on the stage a keyboard can reach, in the order it does */
const SPOTS = ["jay", "switch", "pinch"] as const;

interface Props {
  /** scrolls out of sight when the ride is over, and the loop can stop */
  surface: RefObject<HTMLDivElement | null>;
  stage: RefObject<HTMLDivElement | null>;
  intro: boolean;
  night: boolean;
  onAct(act: "film" | "ready"): void;
  onNight(night: boolean): void;
  onGo(): void;
  onFail(): void;
}

export function Hero3D({ surface, stage, intro, night, onAct, onNight, onGo, onFail }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const hello = useRef<HTMLParagraphElement>(null);
  const spots = useRef(new Map<Spot, HTMLElement>());
  const [up, setUp] = useState(false);
  /** how many times the screen has been turned round: each is another scene, and
   *  only the first of them has an intro */
  const [turns, setTurns] = useState(0);
  const { said, say } = useSpeech();

  useEffect(() => {
    let over = false;
    let hero: MountedHero | undefined;
    /** how to take each fallen toy back out of the page */
    const toys: (() => void)[] = [];
    const tidy = () => {
      hero?.dispose();
      noHole();
      onLeap(null);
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
        signs: [...stage.current!.querySelectorAll<HTMLElement>("[data-sign]")],
        far: stage.current!.querySelector<HTMLElement>("[data-to]")!,
        made,
        light: isLight(),
        by,
        intro: () => intro && !turns && !pressed(),
        travel: rideLong,
        onHole: throughHole,
        onFilm: (flying) => onAct(flying ? "film" : "ready"),
        onNight,
        onGo,
        onMoment: say,
        onPhoto: (key, photo) => toys.push(dropIn(key, photo)),
        onCalm: coat,
        onTurn: () => {
          setUp(false);
          setTurns(turns + 1);
        },
        onLost: fail,
      });
      if (over) return mounted.dispose();
      hero = mounted;
      window.clearTimeout(never);
      if (intro) introPlayed();
      setUp(true);
      onLeap(hero.leap);
      hero.start();
    };
    mount().catch(fail);

    return () => {
      over = true;
      window.clearTimeout(never);
      tidy();
    };
  }, [surface, stage, intro, onAct, onNight, onGo, onFail, say, turns]);

  const names = { jay: "Get Jay to throw the pencil", pinch: "Poke Pinch the crab", switch: night ? "Turn the lights on" : "Turn the lights off" };
  return (
    <>
      <div className="cx-world" ref={host} data-up={up ? "" : undefined} />
      <p className="cx-hi" ref={hello} aria-hidden="true">
        Hi, I<i>’</i>m
      </p>
      <div className="cx-spots" hidden={!up}>
        {SPOTS.map((what) => (
          <button key={what} type="button" className="cx-spot" data-spot={what} aria-label={names[what]} ref={(el) => void (el ? spots.current.set(what, el) : spots.current.delete(what))}>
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
