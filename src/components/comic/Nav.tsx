import { useEffect, useState, type MouseEvent } from "react";
import { Film } from "./Film";
import { upright } from "./frame";
import { rideLong } from "./porthole";
import { skipRide } from "./turn";

/** Nobody who has asked for the work has to sit through a ride first. From
 *  anywhere below the cover it is only a link. */
export const toWork = (e: MouseEvent) => {
  if (!rideLong() || !skipRide(!e.detail)) return;
  e.preventDefault();
  /* or Lenis hears it as well, and takes its own time */
  e.stopPropagation();
};

/** Two places to go and the way back to the top. It tucks away while you are
 *  reading down the page and comes back the moment you turn round, so it is
 *  never parked on top of a frame. */
export function Nav() {
  const [away, setAway] = useState(false);
  /* over the cover it is only words, and needs boxes round them once there is
     something to read underneath. The film goes when the cover's words do, and
     on a phone a thumb moves the page a little without meaning to */
  const [bare, setBare] = useState(true);
  const [top, setTop] = useState(true);

  useEffect(() => {
    let last = window.scrollY;
    const on = () => {
      const y = window.scrollY;
      setBare(y < (rideLong() ? rideLong() * 0.98 : window.innerHeight * 1.45));
      setTop(y < (upright() ? window.innerHeight * 0.085 : 40));
      /* a few pixels of grace, or a thumb resting on the glass flickers it */
      if (Math.abs(y - last) < 8) return;
      setAway(y > last && y > Math.min(120, window.innerHeight * 0.15));
      last = y;
    };
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  return (
    <header className="cx-nav" data-away={away ? "" : undefined} data-bare={bare ? "" : undefined} data-top={top ? "" : undefined}>
      <a className="cx-btn cx-btn-sun" href="#top">
        Jay Harwani
      </a>
      <nav aria-label="Primary">
        <Film />
        <a className="cx-btn" href="#work" onClick={toWork}>
          Work
        </a>
        <a className="cx-btn" href="#hello">
          Say hi
        </a>
      </nav>
    </header>
  );
}
