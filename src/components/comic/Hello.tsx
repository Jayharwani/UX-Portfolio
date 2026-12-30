import { useEffect, useRef, useState } from "react";
import { CONTACT, TEAMS } from "../../data/projects";
import { fetchHero, isLight } from "../../hero3d/fetch";
import type { MountedNight } from "../../office/mountNight";
import { Rim } from "./Rim";
import { can3D } from "./visit";

/** each line of a headline is a line of its own */
const HOLE = ["There’s a", "JAY-shaped hole", "in your team."];
const FITS = ["Lights on.", "Perfect fit.", "Your move."];
const lines = (of: string[]) => of.map((line) => <i key={line}>{line} </i>);

/** The other end of the page: an office at night with a hole in it the shape of
 *  his name, and he is outside. Whoever has got this far puts him in. */
export function Hello() {
  const root = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const words = useRef<HTMLDivElement>(null);
  const grab = useRef<HTMLButtonElement>(null);
  const gets = useRef<HTMLUListElement>(null);
  const [fits, setFits] = useState(false);
  const [still, setStill] = useState(false);
  /** how many times the screen has been turned round. Each is another scene, and
   *  he stays where he was */
  const [turns, setTurns] = useState(0);
  const was = useRef(false);

  /* not until somebody is on their way here: the start of the visit has two
     seconds to get the cover up, and this is as much work as that is */
  useEffect(() => {
    let over = false;
    let night: MountedNight | undefined;
    const fail = () => {
      if (over) return;
      over = true;
      night?.dispose();
      setFits(false);
      setStill(true);
    };
    const open = async () => {
      const [{ openOffice }, made] = await fetchHero();
      const { mountNight } = await openOffice();
      if (over) return;
      night = await mountNight({
        root: root.current!,
        host: host.current!,
        words: words.current!,
        grab: grab.current!,
        gets: [...gets.current!.children] as HTMLElement[],
        made,
        light: isLight(),
        fitted: was.current,
        onFit: (now) => setFits((was.current = now)),
        onTurn: () => setTurns((n) => n + 1),
        onLost: fail,
      });
      if (over) night.dispose();
    };
    const eye = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        eye.disconnect();
        if (can3D()) open().catch(fail);
        else fail();
      },
      { rootMargin: "150% 0px" },
    );
    eye.observe(root.current!);
    return () => {
      over = true;
      eye.disconnect();
      night?.dispose();
    };
  }, [turns]);

  return (
    <footer className="cx-turn" id="hello" data-key="hello">
      <div className="cx-card cx-hello" ref={root}>
        <Rim />
        <div className="cx-night" ref={host} aria-hidden="true">
          {still && (
            <picture>
              <source media="(max-aspect-ratio: 1 / 1)" srcSet="/comic/night-tall.webp" />
              <img src="/comic/night-wide.webp" alt="" decoding="async" />
            </picture>
          )}
        </div>
        <div className="cx-ask" ref={words}>
          <h2 aria-live="polite">
            <span className="cx-out">{lines(HOLE)}</span>
            <span className="cx-in">{lines(FITS)}</span>
          </h2>
          <p className="cx-ask-sub">
            <span className="cx-out">
              <span>Open to product design roles.</span> <span>Baltimore, will relocate.</span>
            </span>
            <span className="cx-in">One email makes it official.</span>
          </p>
          <p className="cx-acts">
            <a className="cx-btn cx-btn-sun" href={`mailto:${CONTACT.email}`}>
              Email me
            </a>
            <a className="cx-btn" href={CONTACT.linkedin} target="_blank" rel="noopener noreferrer">
              LinkedIn<span className="cx-sr">, opens in a new tab</span>
            </a>
          </p>
        </div>
        <button className="cx-grab" type="button" ref={grab} aria-label="Put Jay in your team" aria-pressed={fits}>
          <b>Drag me in</b>
        </button>
        <ul className="cx-gets" ref={gets} aria-label="What each team gets">
          {TEAMS.map(([team, gets]) => (
            <li key={team}>
              <b>{team}</b>
              <span>{gets}</span>
            </li>
          ))}
        </ul>
      </div>
    </footer>
  );
}
