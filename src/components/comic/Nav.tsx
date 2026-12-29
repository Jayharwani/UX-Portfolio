import { useEffect, useState } from "react";

/** Two places to go and the way back to the top. It tucks away while you are
 *  reading down the page and comes back the moment you turn round, so it is
 *  never parked on top of a frame. */
export function Nav() {
  const [away, setAway] = useState(false);
  /* over the cover it is three words; it only needs boxes round them once
     there is something underneath */
  const [bare, setBare] = useState(true);

  useEffect(() => {
    let last = window.scrollY;
    const on = () => {
      const y = window.scrollY;
      setBare(y < 60);
      /* a few pixels of grace, or a thumb resting on the glass flickers it */
      if (Math.abs(y - last) < 8) return;
      setAway(y > last && y > Math.min(120, window.innerHeight * 0.15));
      last = y;
    };
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  return (
    <header className="cx-nav" data-away={away ? "" : undefined} data-bare={bare ? "" : undefined}>
      <a className="cx-btn cx-btn-sun" href="#top">
        Jay Harwani
      </a>
      <nav aria-label="Primary">
        <a className="cx-btn" href="#work">
          Work
        </a>
        <a className="cx-btn" href="#hello">
          Say hi
        </a>
      </nav>
    </header>
  );
}
