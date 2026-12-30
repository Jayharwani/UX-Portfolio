import type { CSSProperties } from "react";
import { away, BEATS, LIVE, SOURCES } from "./content";
import { FlatGrid } from "./FlatGrid";

/** each word comes up a moment after the one before it */
const Words = ({ text }: { text: string }) =>
  text.split(" ").map((word, k) => [
    k ? " " : "",
    <span key={k} className="w" style={{ "--k": k } as CSSProperties}>
      {word}
    </span>,
  ]);

/** The question and its three answers, and then who gets caught out by it. */
export function Question({ flat }: { flat: boolean }) {
  return (
    <>
      <section id="ask" className="pin" style={{ "--travel": 120 } as CSSProperties}>
        <div className="hold front">
          <div className="room">
            <div className="beats">
              {BEATS.map(([title, line], i) => (
                <div key={title} className={i ? "" : "on"}>
                  {i ? <p className="beat"><Words text={title} /></p> : <h1><Words text={title} /></h1>}
                  <p className="say">{line}</p>
                  {i ? null : (
                    <div className="cta">
                      <a className="btn" href={LIVE} {...away}>Try it live</a>
                      <a className="btn tonal" href="#screens">See the screens</a>
                    </div>
                  )}
                </div>
              ))}
            </div>
            <p className="facts small">
              <span>Headroom, a money app</span>
              <span>Self-started, 2026</span>
              <span>Product design, 3D and build by Jay Harwani</span>
            </p>
          </div>
        </div>
      </section>

      <section id="why">
        <div className="txt">
          <h2>
            Of 100 people charged an overdraft fee, <em>43 did not see it coming.</em>
          </h2>
          <p className="say">These fees passed $12 billion in the US in 2025, and about half of adults say they live paycheck to paycheck.</p>
          <p className="say punch">Banks show the balance. A balance does not know about rent.</p>
          <p className="from">
            Sources: {SOURCES.map(([name, href], i) => [i ? ", " : "", <a key={name} href={href} {...away}>{name}</a>])}
          </p>
        </div>
        <div className="people" role="img" aria-label="100 shapes. 43 of them turn red.">
          {flat ? <FlatGrid /> : null}
        </div>
      </section>
    </>
  );
}
