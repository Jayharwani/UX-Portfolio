import type { CSSProperties } from "react";
import { AppScreen } from "./AppScreen";
import { STEPS, TRAVEL } from "./content";
import { OldScreen } from "./OldScreen";

/** One phone, with the old app on its back and the app of today on its face. */
export function Screens() {
  return (
    <section id="screens" className="pin" aria-label="The screens" style={{ "--travel": TRAVEL } as CSSProperties}>
      <div className="hold back" aria-hidden="true">
        <div className="dev">
          {[-9, -6, -3, 0, 3, 6, 9].map((z) => (
            <i key={z} className="rim" style={{ transform: `translateZ(${z}px)` }} />
          ))}
          <div className="face old"><OldScreen /></div>
          <div className="face new"><AppScreen /></div>
        </div>
      </div>
      <div className="hold front">
        <div className="room">
          <div className="col l">
            {STEPS.map((s) => (
              <div key={s.title}>
                <span className="name">{s.name}</span>
                <h3>{s.title}</h3>
                <p>{s.what}</p>
                {s.why ? <p className="m">{s.why}</p> : null}
              </div>
            ))}
          </div>
          {/* the same words as the paragraph above, which is the one that is read out */}
          <div className="col r" aria-hidden="true">
            {STEPS.map((s, i) => (
              <div key={s.title}>
                {s.count ? <p className="count">{i}</p> : <span className="name">Why it matters</span>}
                <p className="say">{s.count ?? s.why}</p>
              </div>
            ))}
          </div>
          <div className="dots">
            {STEPS.map((s, i) => (i === 1 ? null : <button key={s.title} type="button" data-go={i} aria-label={s.title}><i /></button>))}
          </div>
        </div>
      </div>
    </section>
  );
}
